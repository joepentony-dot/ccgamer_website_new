"""Numeric private diagnostics for the pinned Boxedwine AudioWorklet.

The processor counts rendered and starved frames in the *output* quantum;
the producer queue counts input-rate frames. Do not confuse these units.
No audio is recorded, and a numerical pass is not an audible acceptance.
Latency components are endpoint estimates, not an end-to-end measurement.
"""
import math

MAX_JS_SAFE_INTEGER = 2**53 - 1


def safe_js_integer(value):
    # Match Number.isSafeInteger at the Python receipt boundary. Python can
    # represent arbitrarily large integers; the browser counter cannot.
    return type(value) is int and -MAX_JS_SAFE_INTEGER <= value <= MAX_JS_SAFE_INTEGER


def valid_input_rate(value):
    return safe_js_integer(value) and value > 0


def latency_components(snapshot, devices):
    """Expose the existing pinned worklet's numeric latency components.

    The browser's base/output estimates and the per-device input-ring
    duration describe different stages. Do not add them into a physical
    latency figure or confuse target/cumulative-maximum with a current
    queue depth. The worklet's separate queuedMs read can race consumption;
    derive duration from one queuedFrames reading and the guest input rate.
    """

    def nonnegative(value):
        # Reject booleans, nonfinite/malformed values and integers outside
        # the representable browser numeric receipt range.
        if type(value) is int:
            return value if safe_js_integer(value) and value >= 0 else None
        if type(value) is float and math.isfinite(value) and value >= 0:
            return value
        return None

    result = {
        "browserBaseLatencyMs": nonnegative(snapshot.get("baseLatencyMs")),
        "browserOutputLatencyMs": nonnegative(snapshot.get("outputLatencyMs")),
        "devices": [],
    }
    for row in devices:
        rate = nonnegative(row.get("inputRate"))
        # Runtime rates and ring frame counts are integer values; do not
        # invent a queue duration for a malformed or unavailable device.
        rate = rate if valid_input_rate(rate) else None
        frames = row.get("queuedFrames")
        ready = row.get("ready") if type(row.get("ready")) is bool else None
        closing = row.get("closing") if type(row.get("closing")) is bool else None
        active = ready is True and closing is False and rate is not None
        duration = (round(frames * 1000 / rate, 3)
                    if active and type(frames) is int and nonnegative(frames) is not None
                    else None)
        result["devices"].append({
            "id": row["id"], "inputRate": rate, "ready": ready, "closing": closing,
            "queuedDurationMs": duration,
            "targetQueueMs": nonnegative(row.get("targetQueueMs")) if active else None,
            "cumulativeMaxQueuedMs": nonnegative(row.get("maxQueuedMs")) if active else None,
        })
    return result


def summarise(snapshot):
    if not isinstance(snapshot, dict) or snapshot.get("backend") != "audio-worklet":
        raise ValueError("Expected the actual AudioWorklet backend")
    if snapshot.get("failed") or snapshot.get("state") != "running":
        raise ValueError("AudioWorklet is not running")
    output_rate = snapshot.get("sampleRate")
    if type(output_rate) not in (int, float) or not 8000 <= output_rate <= 192000:
        raise ValueError("Invalid hardware output sample rate")
    devices, identities = [], set()
    rows = snapshot.get("devices")
    if not isinstance(rows, list):
        raise ValueError("Invalid audio device list")
    for device in rows:
        if not isinstance(device, dict):
            raise ValueError("Invalid audio device")
        identity = device.get("id")
        if not (safe_js_integer(identity) or type(identity) is str and identity) or identity in identities:
            raise ValueError("Missing or duplicate audio device id")
        identities.add(identity)
        for key in ("renderedFrames", "starvedFrames", "starvationEpisodes", "nonzeroSamples", "queueFailures"):
            value = device.get(key)
            if not safe_js_integer(value) or value < 0:
                raise ValueError("Invalid device counter: " + key)
        if device["starvedFrames"] > device["renderedFrames"]:
            raise ValueError("Starved output frames exceed rendered output frames")
        devices.append(dict(device, renderedSeconds=round(device["renderedFrames"]/output_rate, 3),
                            starvedOutputMs=round(device["starvedFrames"]*1000/output_rate, 3)))
    if not devices:
        raise ValueError("No actual audio device")
    return {"outputRate": output_rate, "devices": devices,
            "latencyComponents": latency_components(snapshot, devices)}


def compare_samples(previous, current):
    """Report output underruns between observations; any reset is explicit."""
    first = summarise(previous)
    second = summarise(current)
    a, b = {d["id"]: d for d in first["devices"]}, {d["id"]: d for d in second["devices"]}
    # Preserve the two independent component observations even if a device
    # resets. No delta, sum or continuity assertion for the latency fields.
    latency = {"start": first["latencyComponents"], "end": second["latencyComponents"]}
    def reset(reason):
        return {"deviceReset": True, "reason": reason, "latencyComponentSnapshots": latency}
    if first["outputRate"] != second["outputRate"] or a.keys() != b.keys():
        return reset("output rate or device identity changed")
    # Cumulative output-frame arithmetic can be reported on its own, but
    # two equally malformed input clocks do not establish that the same
    # device/rate persisted across the interval.
    if any(not valid_input_rate(row.get("inputRate"))
           for row in (*a.values(), *b.values())):
        return reset("invalid or unavailable input rate")
    if any(a[i].get("inputRate") != b[i].get("inputRate") for i in a):
        return reset("input rate changed")
    keys = ("renderedFrames", "starvedFrames", "starvationEpisodes", "nonzeroSamples", "queueFailures")
    deltas = {i: {k: b[i][k]-a[i][k] for k in keys} for i in a}
    if any(v < 0 for row in deltas.values() for v in row.values()):
        return reset("counter decreased")
    if any(row["starvedFrames"] > row["renderedFrames"] for row in deltas.values()):
        return reset("inconsistent output-frame delta")
    for row in deltas.values():
        # A running context with no output advancement is not a clean interval.
        row["outputAdvanced"] = row["renderedFrames"] > 0
        row["renderedSeconds"] = round(row["renderedFrames"]/second["outputRate"], 3)
        row["starvedOutputMs"] = round(row["starvedFrames"]*1000/second["outputRate"], 3)
    return {"deviceReset": False, "devices": deltas, "latencyComponentSnapshots": latency,
            "allDevicesAdvanced": all(row["outputAdvanced"] for row in deltas.values()),
            # Sum over devices, not elapsed interruption wall time if devices overlap.
            "starvedOutputMs": round(sum(d["starvedFrames"] for d in deltas.values())*1000/second["outputRate"], 3)}


def report_interval(previous, current):
    """A missing or stopped sample never looks like a zero-starvation interval."""
    try:
        return {"available": True, **compare_samples(previous, current)}
    except ValueError as exc:
        return {"available": False, "reason": str(exc)}


# Private probe only: observe numeric browser scheduling facts next to the
# existing runtime counters. No sample data, game state, storage or network.
START_MONITOR = """token => {
  if (globalThis.ccgPrivateAudioObservation) throw Error('Audio observer already active');
  let visibilityChanges = 0, lifecycleChanges = 0;
  let pageHidden = false, frozen = false;
  let count = 0, totalMs = 0, maxMs = 0, observer = null;
  // A running snapshot at both ends can hide a suspended/failed backend in
  // between. Observe at a low rate; do not retain audio or guest state.
  const pollPeriodMs = 1000, lateGapMs = 2000;
  let active = true, lastPollMs = null;
  const polls = {count:0, running:0, notRunning:0, unavailable:0,
    lateGaps:0, invalidClock:0, maxGapMs:0};
  // Context state alone can stay "running" while output counters stall or
  // devices are reset and then catch up between manual observations. Retain
  // only the preceding numeric counter snapshot, never PCM or guest data.
  const devicePolls = {baseline:0, advanced:0, stalled:0, discontinuous:0, unavailable:0};
  // Endpoint delta counters can look clean after a device resets and catches
  // up. Preserve observed fault-bearing coherent poll pairs, even if the
  // device later disappears. These count observations, not acoustic glitches,
  // devices, frame totals or elapsed interruption time.
  const faultPolls = {starvationPairs:0, queueFailurePairs:0};
  // Whole-session totals alone cannot tell whether observed output faults
  // accumulated across an ordinary poll or a late browser timer gap. Keep
  // fault-bearing AND total coherent pairs in separate timing bins. A late
  // interval is longer exposure, not proof that host scheduling caused an
  // audible dropout; do not calculate a risk rate from these counts.
  const timingBin = () => ({pairs:0, starvationPairs:0, queueFailurePairs:0});
  const faultTimingPolls = {regular:timingBin(), late:timingBin(), unknown:timingBin()};
  // The operator switches between terminal and game while saving or
  // observing. A visible document need not have keyboard focus. Capture
  // only numeric focus context; do not suspend, activate or alter audio.
  const faultFocusPolls = {focused:timingBin(), unfocused:timingBin(),
    transitionOrUnknown:timingBin()};
  const focusObservable = typeof globalThis.addEventListener === 'function' &&
    typeof globalThis.removeEventListener === 'function';
  let focusEvents = 0, focusObservedChanges = 0, lastFocus, priorFocus = null;
  const focusChanged = () => { if (active) focusEvents++; };
  function focusReceipt() {
    let focused = null;
    try {
      const observed = focusObservable ? document.hasFocus?.() : null;
      if (typeof observed === 'boolean') focused = observed;
    } catch (_) { /* Unavailable is distinct from unfocused. */ }
    // Manual observations can expose an intervening state even without a
    // delivered event. Include transitions to/from unavailable evidence.
    if (lastFocus !== undefined && lastFocus !== focused) focusObservedChanges++;
    lastFocus = focused;
    return {focused, events:focusEvents, observedChanges:focusObservedChanges};
  }
  function inspectFaultFocus(pair, current) {
    const stable = priorFocus && current.focused !== null &&
      current.focused === priorFocus.focused && current.events === priorFocus.events &&
      current.observedChanges === priorFocus.observedChanges;
    const counts = faultFocusPolls[stable
      ? current.focused ? 'focused' : 'unfocused' : 'transitionOrUnknown'];
    counts.pairs++;
    if (pair.starvation) counts.starvationPairs++;
    if (pair.queueFailure) counts.queueFailurePairs++;
  }
  function inspectFaultTiming(pair, now) {
    const elapsed = now === null || priorPollMs === null ? null : now-priorPollMs;
    const bin = elapsed === null || !Number.isFinite(elapsed) || elapsed < pollPeriodMs/2
      ? 'unknown' : elapsed > lateGapMs ? 'late' : 'regular';
    const counts = faultTimingPolls[bin];
    counts.pairs++;
    if (pair.starvation) counts.starvationPairs++;
    if (pair.queueFailure) counts.queueFailurePairs++;
  }
  // An increment of one output frame counts as advancement, but it is
  // nowhere near a full second of normal rendering. Counter catch-up can
  // conceal that pattern in a whole-interval ratio. Keep coarse, numeric
  // observations of coherent periodic pairs (not measured acoustic lag).
  const cadencePolls = {measuredPairs:0, unavailablePairs:0,
    belowHalfRatePairs:0, aboveOneAndHalfRatePairs:0};
  // A replenished queue at both manual endpoints can conceal a transient
  // low input reserve. Observe bounded numeric queue depth at the existing
  // periodic poll only; the two clocks and separate queuedMs read must not
  // be mixed. 10ms is a diagnostic bin, not an acceptance threshold.
  const queueLowMs = 10;
  const queuePolls = {measuredPolls:0, unavailablePolls:0,
    emptyPolls:0, lowReservePolls:0, lowReserveThresholdMs:queueLowMs};
  let priorPollMs = null;
  const counterKeys = ['renderedFrames','starvedFrames','starvationEpisodes','nonzeroSamples','queueFailures'];
  let priorDevices = null, lastObservedDevices = null;
  let manualCounterBreaks = 0;
  function clearDeviceBaseline() {
    priorDevices = lastObservedDevices = null;
    priorPollMs = null;
    priorFocus = null;
  }
  // The pinned snapshot's ready flag is !!device.node; closing can be true
  // while a device is still draining and its counters advance. Running
  // context/output counters alone do not establish active device coverage.
  function activeDevices(audio) {
    return Array.isArray(audio?.devices) && audio.devices.length > 0 &&
      audio.devices.every(device => device?.ready === true && device.closing === false);
  }
  function captureDeviceCounters(audio) {
    let current = null;
    if (!pageHidden && !frozen && document.visibilityState === 'visible' &&
        audio?.backend === 'audio-worklet' && audio.state === 'running' && !audio.failed &&
        Number.isFinite(audio.sampleRate) && audio.sampleRate >= 8000 && audio.sampleRate <= 192000 &&
        activeDevices(audio)) {
      const devices = new Map();
      for (const device of audio.devices) {
        const id = device?.id;
        if (!(Number.isSafeInteger(id) || (typeof id === 'string' && id.length)) ||
            devices.has(id) || !Number.isSafeInteger(device.inputRate) || device.inputRate <= 0 ||
            !counterKeys.every(k => Number.isSafeInteger(device[k]) && device[k] >= 0) ||
            device.starvedFrames > device.renderedFrames) {
          devices.clear();
          break;
        }
        devices.set(id, {inputRate:device.inputRate,
          ...Object.fromEntries(counterKeys.map(k=>[k,device[k]]))});
      }
      if (devices.size) current = {rate:audio.sampleRate, devices};
    }
    return current;
  }
  // Use the same strict identity/rate/counter continuity test for timer
  // observations and manual reads. A manual read does not count as a poll.
  function compareDeviceCounters(previous, current) {
    if (current.rate !== previous.rate || previous.devices.size !== current.devices.size)
      return {outcome:'discontinuous'};
    let outcome = 'advanced', starvation = false, queueFailure = false;
    for (const [id, device] of current.devices) {
      const before = previous.devices.get(id);
      if (!before || before.inputRate !== device.inputRate ||
          counterKeys.some(k=>device[k] < before[k]) ||
          device.starvedFrames - before.starvedFrames > device.renderedFrames - before.renderedFrames)
        return {outcome:'discontinuous'};
      if (device.renderedFrames === before.renderedFrames) outcome = 'stalled';
      starvation ||= device.starvedFrames > before.starvedFrames ||
                    device.starvationEpisodes > before.starvationEpisodes;
      queueFailure ||= device.queueFailures > before.queueFailures;
    }
    return {outcome, starvation, queueFailure};
  }
  function inspectCadence(previous, current, now) {
    const elapsed = now === null || priorPollMs === null ? null : now-priorPollMs;
    // An ordinary nominal one-second poll is the intended unit. Very
    // short, late, or invalid observations cannot support this comparison.
    if (elapsed === null || !Number.isFinite(elapsed) || elapsed < pollPeriodMs/2 || elapsed > lateGapMs) {
      cadencePolls.unavailablePairs++;
      return;
    }
    const expectedFrames = elapsed * current.rate / 1000;
    let low = false, high = false;
    for (const [id, device] of current.devices) {
      const rendered = device.renderedFrames - previous.devices.get(id).renderedFrames;
      low ||= rendered < expectedFrames * .5;
      high ||= rendered > expectedFrames * 1.5;
    }
    cadencePolls.measuredPairs++;
    if (low) cadencePolls.belowHalfRatePairs++;
    if (high) cadencePolls.aboveOneAndHalfRatePairs++;
  }
  function inspectDeviceCounters(audio, now, focus) {
    const current = captureDeviceCounters(audio);
    let outcome = 'unavailable';
    if (current) {
      // A counter can reset after a good manual observation yet catch up to
      // the preceding timer value. Do not interpret that as one coherent pair.
      const latest = lastObservedDevices && compareDeviceCounters(lastObservedDevices,current);
      if (latest?.outcome === 'discontinuous') outcome = 'discontinuous';
      else if (!priorDevices) outcome = 'baseline';
      else {
        const pair = compareDeviceCounters(priorDevices,current);
        outcome = pair.outcome;
        if (outcome === 'advanced' || outcome === 'stalled') {
          if (pair.starvation) faultPolls.starvationPairs++;
          if (pair.queueFailure) faultPolls.queueFailurePairs++;
          inspectFaultTiming(pair,now);
          inspectFaultFocus(pair,focus);
          inspectCadence(priorDevices,current,now);
        }
      }
    }
    devicePolls[outcome]++;
    priorDevices = lastObservedDevices = current;
    priorPollMs = current ? now : null;
    priorFocus = current ? focus : null;
    return current;
  }
  function inspectQueueDepth(audio, current, now) {
    // Each poll measures all active devices or marks the receipt unavailable.
    // An empty ring is just an observed queue state, not a rendered underrun.
    if (!current || now === null || !audio.devices.every(device =>
        Number.isSafeInteger(device.inputRate) && device.inputRate > 0 &&
        Number.isSafeInteger(device.queuedFrames) && device.queuedFrames >= 0)) {
      queuePolls.unavailablePolls++;
      return;
    }
    queuePolls.measuredPolls++;
    if (audio.devices.some(device => device.queuedFrames === 0)) queuePolls.emptyPolls++;
    if (audio.devices.some(device => device.queuedFrames / device.inputRate <= queueLowMs / 1000))
      queuePolls.lowReservePolls++;
  }
  function inspectManualDeviceCounters(audio) {
    // A new periodic baseline is required after a manual break. Repeated
    // manual reads while unarmed must not create or count another pair.
    if (!priorDevices) return;
    const current = captureDeviceCounters(audio);
    if (lastObservedDevices && (!current ||
        compareDeviceCounters(lastObservedDevices,current).outcome === 'discontinuous')) {
      // Record an actual observed gap even before another timer tick, but
      // do not fabricate periodic observations or count a stale fault pair.
      manualCounterBreaks++;
      clearDeviceBaseline();
      return;
    }
    lastObservedDevices = current;
  }
  // The pinned Boxedwine source attaches its actual AudioContext at
  // Module.boxedwineAudio.context. Listen to native statechange events as
  // well as polling the snapshots: suspend/resume can recover within one
  // second and leave both endpoint counters apparently clean. Never
  // create, resume, suspend or inspect PCM from the observed context.
  const contextCounts = {attachments:0, detachments:0, stateEvents:0, nonRunningEvents:0};
  const contextStates = new Set(['running','suspended','interrupted','closed']);
  let context = null, stateListener = null;
  function currentAudioContext() {
    try {
      const candidate = typeof Module === 'undefined' ? null : Module.boxedwineAudio?.context;
      return candidate && contextStates.has(candidate.state) &&
        typeof candidate.addEventListener === 'function' &&
        typeof candidate.removeEventListener === 'function' ? candidate : null;
    } catch (_) { return null; }
  }
  function detachContext() {
    if (!context) return;
    const old = context, listener = stateListener;
    // Invalidate before removal, so an already queued obsolete callback
    // cannot attribute a state event to the replacement or stopped monitor.
    context = null;
    stateListener = null;
    contextCounts.detachments++;
    clearDeviceBaseline();
    old.removeEventListener('statechange', listener);
  }
  function refreshContext() {
    const candidate = currentAudioContext();
    if (candidate === context) return;
    detachContext();
    if (!candidate) return;
    const listener = () => {
      if (!active || context !== candidate || stateListener !== listener ||
          currentAudioContext() !== candidate) return;
      // The event signals a transition, not necessarily its earlier state:
      // delivery may lag recovery. Record non-running only when observed.
      contextCounts.stateEvents++;
      clearDeviceBaseline(); // do not bridge an observed state transition
      if (candidate.state !== 'running') contextCounts.nonRunningEvents++;
    };
    try { candidate.addEventListener('statechange', listener); }
    catch (_) { return; }
    context = candidate;
    stateListener = listener;
    contextCounts.attachments++;
    clearDeviceBaseline();
  }
  function contextReceipt() {
    refreshContext();
    return {...contextCounts, attached:context!==null,
      state:context?.state ?? null};
  }
  function captureAudio() {
    try {
      return {audio:typeof Module === 'undefined' ? null : Module.boxedwineAudio?.snapshot?.() ?? null,
        audioSnapshotFailed:false};
    } catch (_) { return {audio:null, audioSnapshotFailed:true}; }
  }
  function poll() {
    if (!active) return;
    polls.count++;
    refreshContext();
    const now = performance.now();
    if (!Number.isFinite(now) || now < 0 || (lastPollMs !== null && now < lastPollMs)) {
      polls.invalidClock++;
      lastPollMs = null;
    } else {
      if (lastPollMs !== null) {
        const gap = now - lastPollMs;
        polls.maxGapMs = Math.max(polls.maxGapMs, gap);
        if (gap > lateGapMs) polls.lateGaps++;
      }
      lastPollMs = now;
    }
    const {audio, audioSnapshotFailed} = captureAudio();
    if (audioSnapshotFailed || !audio || audio.backend !== 'audio-worklet' ||
        typeof audio.state !== 'string') polls.unavailable++;
    else if (audio.failed || audio.state !== 'running') polls.notRunning++;
    else polls.running++;
    const current = inspectDeviceCounters(audio, lastPollMs, focusReceipt());
    inspectQueueDepth(audio, current, lastPollMs);
  }
  // Page lifecycle interruptions can occur between two successful periodic
  // polls and need not change visibility. Never bridge a counter pair over
  // such an interruption, even if the worklet seems to have caught up.
  const changed = () => {
    if (!active) return;
    visibilityChanges++;
    clearDeviceBaseline();
  };
  function lifecycle(update) {
    if (!active) return;
    update();
    lifecycleChanges++;
    clearDeviceBaseline();
  }
  const pagehide = () => lifecycle(() => { pageHidden = true; });
  const pageshow = () => lifecycle(() => { pageHidden = false; });
  const freeze = () => lifecycle(() => { frozen = true; });
  const resume = () => lifecycle(() => { frozen = false; });
  const collect = entries => {
    for (const entry of entries) {
      if (!Number.isFinite(entry.duration) || entry.duration < 0) continue;
      count++; totalMs += entry.duration; maxMs = Math.max(maxMs, entry.duration);
    }
  };
  if (globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')) {
    try {
      observer = new PerformanceObserver(list => collect(list.getEntries()));
      observer.observe({type:'longtask'});
    } catch (_) {
      observer?.disconnect();
      observer = null;
    }
  }
  document.addEventListener('visibilitychange', changed);
  document.addEventListener('freeze', freeze);
  document.addEventListener('resume', resume);
  globalThis.addEventListener?.('pagehide', pagehide);
  globalThis.addEventListener?.('pageshow', pageshow);
  if (focusObservable) {
    globalThis.addEventListener('focus', focusChanged);
    globalThis.addEventListener('blur', focusChanged);
  }
  poll();
  const timer = setInterval(poll, pollPeriodMs);
  globalThis.ccgPrivateAudioObservation = {
    token,
    sample() {
      if (observer) collect(observer.takeRecords());
      const before = performance.now();
      const contextEvents = contextReceipt();
      const {audio, audioSnapshotFailed} = captureAudio();
      // A manual read is also evidence of a break, even between timer
      // ticks. Do not manufacture a fault pair across that observation.
      inspectManualDeviceCounters(audio);
      const windowFocus = focusReceipt();
      const after = performance.now();
      return {token, before, after, visibility:document.visibilityState, windowFocus,
        visibilityChanges, lifecycleChanges, lifecycleSuspended:pageHidden || frozen,
        longTasks:observer ? {count,totalMs,maxMs} : null, audio, audioSnapshotFailed,
        backendPolls:{...polls, lastPollMs, pollPeriodMs, lateGapMs},
        deviceCounterPolls:{...devicePolls}, deviceFaultPolls:{...faultPolls},
        deviceFaultTimingPolls:Object.fromEntries(Object.entries(faultTimingPolls)
          .map(([name,counts])=>[name,{...counts}])),
        deviceFaultFocusPolls:Object.fromEntries(Object.entries(faultFocusPolls)
          .map(([name,counts])=>[name,{...counts}])),
        deviceCadencePolls:{...cadencePolls}, deviceQueuePolls:{...queuePolls},
        manualCounterBreaks, contextEvents};
    },
    stop() {
      active = false;
      clearInterval(timer);
      detachContext();
      observer?.disconnect();
      document.removeEventListener('visibilitychange', changed);
      document.removeEventListener('freeze', freeze);
      document.removeEventListener('resume', resume);
      globalThis.removeEventListener?.('pagehide', pagehide);
      globalThis.removeEventListener?.('pageshow', pageshow);
      if (focusObservable) {
        globalThis.removeEventListener('focus', focusChanged);
        globalThis.removeEventListener('blur', focusChanged);
      }
      delete globalThis.ccgPrivateAudioObservation;
    }
  };
}"""

READ_MONITOR = """() => globalThis.ccgPrivateAudioObservation?.sample() ?? null"""
STOP_MONITOR = """token => {
  const monitor = globalThis.ccgPrivateAudioObservation;
  if (monitor?.token === token) monitor.stop();
}"""


def start_monitor(page):
    import uuid
    token = uuid.uuid4().hex
    page.evaluate(START_MONITOR, token)
    return token


def observe(page, *, guest_warning_count=None):
    import time
    # The existing SessionEvidence console callback runs on the Playwright
    # owner thread. Console delivery can occur during evaluate, so bracket
    # the counter with two host reads rather than pretending the browser
    # snapshot and console counter have one exact shared clock.
    guest_before = guest_warning_count() if guest_warning_count is not None else None
    begin = time.monotonic_ns()
    sample = page.evaluate(READ_MONITOR)
    end = time.monotonic_ns()
    guest_after = guest_warning_count() if guest_warning_count is not None else None
    if not isinstance(sample, dict):
        raise ValueError("Private audio observer unavailable")
    receipt = dict(sample, hostBeforeNs=begin, hostAfterNs=end)
    # This is a host-owned count; never accept a browser-supplied value.
    receipt.pop("guestWarningCount", None)
    if guest_warning_count is not None:
        receipt["guestWarningCount"] = {"before": guest_before, "after": guest_after}
    return receipt


def stop_monitor(page, token):
    page.evaluate(STOP_MONITOR, token)


def timed_report(previous, current):
    """Pair counter deltas with clock/visibility and observed host contention.

    Worklet counters may arrive asynchronously; ratios are diagnostic, not
    proof of continuous output or a physical audio/input latency measurement.
    Long tasks are attributed when observed (not a causal alignment).
    """
    import math

    def number(value):
        return type(value) in (int, float) and math.isfinite(value) and value >= 0

    if not isinstance(previous, dict) or not isinstance(current, dict):
        return {"timingAvailable": False, "reason": "missing observation"}
    if not previous.get("token") or previous["token"] != current.get("token"):
        return {"timingAvailable": False, "reason": "observer changed"}
    for point in (previous, current):
        if (not all(number(point.get(k)) for k in ("before", "after", "hostBeforeNs", "hostAfterNs"))
                or point["before"] > point["after"] or point["hostBeforeNs"] > point["hostAfterNs"]
                or type(point.get("visibilityChanges")) is not int or point["visibilityChanges"] < 0
                or point.get("visibility") not in ("visible", "hidden")):
            return {"timingAvailable": False, "reason": "invalid observation"}
    if (current["before"] <= previous["after"] or current["hostBeforeNs"] < previous["hostAfterNs"]
            or current["visibilityChanges"] < previous["visibilityChanges"]):
        return {"timingAvailable": False, "reason": "clock or observer discontinuity"}

    # The exact instant of the runtime sample is bracketed by browser before/
    # after; host call latency is a separate observation, not audio latency.
    elapsed_min = current["before"] - previous["after"]
    elapsed_max = current["after"] - previous["before"]
    elapsed = (elapsed_min + elapsed_max) / 2
    visibility_changes = current["visibilityChanges"] - previous["visibilityChanges"]
    visible = (not visibility_changes and
               previous["visibility"] == current["visibility"] == "visible")
    # Historical receipts without lifecycle evidence can still describe the
    # endpoint counter delta, but cannot establish uninterrupted observation.
    lifecycle_valid = (all(type(point.get("lifecycleChanges")) is int and
                           point["lifecycleChanges"] >= 0 and
                           type(point.get("lifecycleSuspended")) is bool
                           for point in (previous, current)) and
                       current["lifecycleChanges"] >= previous["lifecycleChanges"])
    lifecycle_changes = (current["lifecycleChanges"] - previous["lifecycleChanges"]
                         if lifecycle_valid else None)
    foreground_gap = (not visible or not lifecycle_valid or bool(lifecycle_changes) or
                      previous.get("lifecycleSuspended") is True or
                      current.get("lifecycleSuspended") is True)
    result = {
        "timingAvailable": True,
        "browserElapsedMs": round(elapsed, 3),
        "browserElapsedBoundsMs": [round(elapsed_min, 3), round(elapsed_max, 3)],
        "hostElapsedBoundsMs": [
            round((current["hostBeforeNs"] - previous["hostAfterNs"]) / 1e6, 3),
            round((current["hostAfterNs"] - previous["hostBeforeNs"]) / 1e6, 3)],
        "sampleRoundTripMs": round((current["hostAfterNs"] - current["hostBeforeNs"]) / 1e6, 3),
        "visibilityChanges": visibility_changes,
        "visibleAtBothWithoutObservedChanges": visible,
        "lifecycleChanges": lifecycle_changes,
        "foregroundObservationGap": foreground_gap,
        "longTasks": None,
        "backendPolls": None,
        "deviceCounterPolls": None,
        "deviceFaultPolls": None,
        "deviceFaultTimingPolls": None,
        "windowFocus": None,
        "deviceFaultFocusPolls": None,
        "deviceCadencePolls": None,
        "deviceQueuePolls": None,
        "manualCounterBreaks": None,
        "contextEvents": None,
        "guestWarnings": None,
        "audio": report_interval(previous.get("audio"), current.get("audio")),
        "audioSnapshotFailureObserved": bool(previous.get("audioSnapshotFailed") or current.get("audioSnapshotFailed"))
    }
    # An endpoint read is distinct from a timer poll: a closing or
    # not-yet-ready device can be observed after the last successful poll.
    # Keep bounded numeric endpoint deltas, but never promote their
    # arithmetic advancement into verified active-device coverage.
    audio = result["audio"]
    endpoints = audio.get("latencyComponentSnapshots", {})
    result["deviceEndpointObservationGap"] = (
        not audio.get("available") or bool(audio.get("deviceReset")) or
        not all(
            endpoint.get("devices") and all(
                device["ready"] is True and device["closing"] is False
                for device in endpoint["devices"])
            for endpoint in (endpoints.get("start", {}), endpoints.get("end", {}))
        ))
    a, b = previous.get("longTasks"), current.get("longTasks")
    if all(isinstance(row, dict) and type(row.get("count")) is int and row["count"] >= 0
           and number(row.get("totalMs")) and number(row.get("maxMs"))
           and row["maxMs"] <= row["totalMs"] for row in (a, b)):
        if all(b[k] >= a[k] for k in ("count", "totalMs", "maxMs")):
            result["longTasks"] = {"observedCount": b["count"] - a["count"],
                                   "observedDurationMs": round(b["totalMs"] - a["totalMs"], 3),
                                   "cumulativeMaxMs": round(b["maxMs"], 3)}
    # Count only periodic observations between snapshots, not the endpoint
    # reads. A zero-sample interval and gaps are explicit missing coverage.
    # Even frequent successful polls cannot exclude sub-period interruptions.
    a, b = previous.get("backendPolls"), current.get("backendPolls")
    kset = ("count", "running", "notRunning", "unavailable", "lateGaps", "invalidClock")
    def valid_polls(row, point):
        return (isinstance(row, dict) and
                all(type(row.get(k)) is int and row[k] >= 0 for k in kset) and
                row["count"] == row["running"] + row["notRunning"] + row["unavailable"] and
                row["lateGaps"] <= row["count"] and row["invalidClock"] <= row["count"] and
                number(row.get("maxGapMs")) and row.get("pollPeriodMs") == 1000 and
                row.get("lateGapMs") == 2000 and
                (row.get("lastPollMs") is None or
                 (number(row["lastPollMs"]) and row["lastPollMs"] <= point["before"])))
    if valid_polls(a, previous) and valid_polls(b, current) and all(b[k] >= a[k] for k in kset) and b["maxGapMs"] >= a["maxGapMs"]:
        delta = {k:b[k]-a[k] for k in kset}
        if (delta["count"] == delta["running"] + delta["notRunning"] + delta["unavailable"] and
                delta["lateGaps"] <= delta["count"] and delta["invalidClock"] <= delta["count"] and
                (a["lastPollMs"] is None or b["lastPollMs"] is None or b["lastPollMs"] >= a["lastPollMs"])):
            age = None if b["lastPollMs"] is None else current["before"] - b["lastPollMs"]
            result["backendPolls"] = {**delta, "pollPeriodMs":1000, "lateGapMs":2000,
                "lastPollAgeMs":None if age is None else round(age, 3),
                "cumulativeMaxGapMs":round(b["maxGapMs"], 3),
                "observedBackendProblem":bool(delta["notRunning"] or delta["unavailable"]),
                "observationGap":(foreground_gap or not delta["count"] or
                                  bool(delta["lateGaps"] or delta["invalidClock"]) or
                                  age is None or age > 2000)}
    # Manual snapshots can expose a backend/device break between ticks.
    # This cumulative event count is independent of the periodic outcomes.
    ma, mb = previous.get("manualCounterBreaks"), current.get("manualCounterBreaks")
    if type(ma) is int and type(mb) is int and 0 <= ma <= mb:
        result["manualCounterBreaks"] = mb - ma
    manual_gap = (bool(result["manualCounterBreaks"]) or
                  (("manualCounterBreaks" in previous or "manualCounterBreaks" in current) and
                   result["manualCounterBreaks"] is None))
    # These are sampled counter transitions, not acoustic interruptions.
    # Validate each cumulative receipt against the corresponding periodic
    # backend count; malformed or older receipts remain unavailable.
    ca, cb = previous.get("deviceCounterPolls"), current.get("deviceCounterPolls")
    counter_outcomes = ("baseline", "advanced", "stalled", "discontinuous", "unavailable")

    def valid_counter_polls(row, backend):
        return (isinstance(row, dict) and isinstance(backend, dict) and
                all(type(row.get(k)) is int and row[k] >= 0 for k in counter_outcomes) and
                sum(row[k] for k in counter_outcomes) == backend["count"] and
                sum(row[k] for k in counter_outcomes if k != "unavailable") <= backend["running"])

    backend_delta = result["backendPolls"]
    if (backend_delta is not None and valid_counter_polls(ca, a) and valid_counter_polls(cb, b)
            and all(cb[k] >= ca[k] for k in counter_outcomes)):
        delta = {k: cb[k] - ca[k] for k in counter_outcomes}
        if (sum(delta.values()) == backend_delta["count"] and
                sum(delta[k] for k in counter_outcomes if k != "unavailable") <= backend_delta["running"]):
            pairs = delta["advanced"] + delta["stalled"] + delta["discontinuous"]
            gap = (backend_delta["observationGap"] or result["deviceEndpointObservationGap"] or manual_gap
                   or bool(delta["unavailable"] or delta["baseline"]) or not pairs)
            problem = bool(delta["stalled"] or delta["discontinuous"])
            result["deviceCounterPolls"] = {**delta, "observedPairs": pairs,
                "observedCounterProblem": problem, "observationGap": gap,
                "allObservedPairsAdvanced": not gap and not problem}
    # Count valid fault-bearing poll pairs, separately from endpoint frame/queue
    # deltas. The first pair may span the first manual observation, and polling
    # is asynchronous: these counts identify observed evidence, not exact
    # timing, a number of distinct glitches, or a continuous acoustic verdict.
    fa, fb = previous.get("deviceFaultPolls"), current.get("deviceFaultPolls")
    fault_keys = ("starvationPairs", "queueFailurePairs")

    def valid_fault_polls(row, counters):
        return (isinstance(row, dict) and
                all(type(row.get(k)) is int and
                    0 <= row[k] <= counters["advanced"] + counters["stalled"]
                    for k in fault_keys))

    counter_delta = result["deviceCounterPolls"]
    if (counter_delta is not None and valid_fault_polls(fa, ca) and
            valid_fault_polls(fb, cb) and all(fb[k] >= fa[k] for k in fault_keys)):
        delta = {k: fb[k] - fa[k] for k in fault_keys}
        if all(v <= counter_delta["advanced"] + counter_delta["stalled"] for v in delta.values()):
            result["deviceFaultPolls"] = {
                **delta,
                "observedStarvation": bool(delta["starvationPairs"]),
                "observedQueueFailure": bool(delta["queueFailurePairs"]),
                "observationGap": (counter_delta["observationGap"] or
                                   bool(counter_delta["discontinuous"]))}
    # Split the exact coherent fault-bearing pair totals by observed timer
    # interval. Every pair (including clean pairs) belongs to one bin.
    # The first pair can cross a manual endpoint, and fault increments
    # arrive asynchronously. These bins describe observed intervals, not
    # exact event alignment, causal attribution or equal-length exposures.
    ta, tb = previous.get("deviceFaultTimingPolls"), current.get("deviceFaultTimingPolls")
    timing_bins = ("regular", "late", "unknown")
    timing_keys = ("pairs", *fault_keys)

    def valid_fault_timing(row, counters, faults, backend):
        return (isinstance(row, dict) and set(row) == set(timing_bins) and
                all(isinstance(row[name], dict) and set(row[name]) == set(timing_keys) and
                    all(type(row[name][k]) is int and row[name][k] >= 0 for k in timing_keys) and
                    all(row[name][k] <= row[name]["pairs"] for k in fault_keys)
                    for name in timing_bins) and
                row["late"]["pairs"] <= backend["lateGaps"] and
                sum(row[name]["pairs"] for name in timing_bins) ==
                counters["advanced"] + counters["stalled"] and
                all(sum(row[name][k] for name in timing_bins) == faults[k] for k in fault_keys))

    fault_delta = result["deviceFaultPolls"]
    if (fault_delta is not None and valid_fault_timing(ta, ca, fa, a) and
            valid_fault_timing(tb, cb, fb, b) and
            all(tb[name][k] >= ta[name][k] for name in timing_bins for k in timing_keys)):
        delta = {name: {k: tb[name][k] - ta[name][k] for k in timing_keys}
                 for name in timing_bins}
        if valid_fault_timing(delta, counter_delta, fault_delta, backend_delta):
            result["deviceFaultTimingPolls"] = {
                **delta, "regularGapMs": [500, 2000], "lateGapOverMs": 2000,
                "observationGap": fault_delta["observationGap"] or bool(delta["unknown"]["pairs"])}
    # Focus is independent contextual evidence. Audio may run while another
    # window is focused. Keep arithmetic and existing visibility/lifecycle
    # coverage unchanged; classify only observed worklet fault-bearing
    # pairs, not cause, duration, acoustic glitches or physical latency.
    wa, wb = previous.get("windowFocus"), current.get("windowFocus")
    focus_keys = ("events", "observedChanges")

    def valid_focus(row):
        return (isinstance(row, dict) and set(row) == {"focused", *focus_keys} and
                (row["focused"] is None or type(row["focused"]) is bool) and
                all(safe_js_integer(row[k]) and row[k] >= 0 for k in focus_keys))

    if valid_focus(wa) and valid_focus(wb) and all(wb[k] >= wa[k] for k in focus_keys):
        changes = {k: wb[k] - wa[k] for k in focus_keys}
        # The monitor reads focus at each endpoint. A different endpoint
        # state with no observed change is an inconsistent receipt.
        if wa["focused"] == wb["focused"] or changes["observedChanges"]:
            result["windowFocus"] = {
                "startFocused": wa["focused"], "endFocused": wb["focused"],
                "observedEvents": changes["events"],
                "observedChanges": changes["observedChanges"],
                "focusContextGap": (foreground_gap or wa["focused"] is None or
                                    wb["focused"] is None or bool(any(changes.values())))}
    fsa, fsb = previous.get("deviceFaultFocusPolls"), current.get("deviceFaultFocusPolls")
    focus_bins = ("focused", "unfocused", "transitionOrUnknown")

    def valid_fault_focus(row, counters, faults):
        return (isinstance(row, dict) and set(row) == set(focus_bins) and
                all(isinstance(row[name], dict) and set(row[name]) == set(timing_keys) and
                    all(safe_js_integer(row[name][k]) and row[name][k] >= 0 for k in timing_keys) and
                    all(row[name][k] <= row[name]["pairs"] for k in fault_keys)
                    for name in focus_bins) and
                sum(row[name]["pairs"] for name in focus_bins) ==
                counters["advanced"] + counters["stalled"] and
                all(sum(row[name][k] for name in focus_bins) == faults[k] for k in fault_keys))

    if (result["windowFocus"] is not None and fault_delta is not None and
            valid_fault_focus(fsa, ca, fa) and valid_fault_focus(fsb, cb, fb) and
            all(fsb[name][k] >= fsa[name][k] for name in focus_bins for k in timing_keys)):
        delta = {name: {k: fsb[name][k] - fsa[name][k] for k in timing_keys}
                 for name in focus_bins}
        if valid_fault_focus(delta, counter_delta, fault_delta):
            result["deviceFaultFocusPolls"] = {**delta,
                "focusContextGap": (result["windowFocus"]["focusContextGap"] or
                    fault_delta["observationGap"] or bool(delta["transitionOrUnknown"]["pairs"]))}
    # A positive counter delta is not necessarily close to real-time
    # advancement. These deliberately coarse (<0.5x and >1.5x) pair counts
    # describe observed counter cadence; a pair can hit both bins across
    # different devices. Never infer acoustic dropout or a physical latency
    # measurement. Require exact coherence with the periodic counter groups.
    pa, pb = previous.get("deviceCadencePolls"), current.get("deviceCadencePolls")
    cadence_keys = ("measuredPairs", "unavailablePairs",
                    "belowHalfRatePairs", "aboveOneAndHalfRatePairs")

    def valid_cadence(row, counters):
        return (isinstance(row, dict) and
                all(type(row.get(k)) is int and row[k] >= 0 for k in cadence_keys) and
                row["measuredPairs"] + row["unavailablePairs"] ==
                counters["advanced"] + counters["stalled"] and
                row["belowHalfRatePairs"] <= row["measuredPairs"] and
                row["aboveOneAndHalfRatePairs"] <= row["measuredPairs"])

    if (counter_delta is not None and valid_cadence(pa, ca) and valid_cadence(pb, cb)
            and all(pb[k] >= pa[k] for k in cadence_keys)):
        delta = {k: pb[k] - pa[k] for k in cadence_keys}
        if valid_cadence(delta, counter_delta):
            result["deviceCadencePolls"] = {
                **delta, "observationGap": (counter_delta["observationGap"] or
                    bool(counter_delta["discontinuous"] or delta["unavailablePairs"]) or
                    not delta["measuredPairs"])}
    # Low queue reserve is measured on the guest INPUT frames clock. A
    # poll counts once even if several devices are low/empty. These are
    # observations, not the durations of starvation or physical latency.
    # Missing/older/malformed receipts cannot imply a clean queue interval.
    qa, qb = previous.get("deviceQueuePolls"), current.get("deviceQueuePolls")
    queue_keys = ("measuredPolls", "unavailablePolls", "emptyPolls", "lowReservePolls")

    def valid_queue_polls(row, backend, counters):
        return (isinstance(row, dict) and row.get("lowReserveThresholdMs") == 10 and
                all(type(row.get(k)) is int and row[k] >= 0 for k in queue_keys) and
                row["measuredPolls"] + row["unavailablePolls"] == backend["count"] and
                row["measuredPolls"] <= backend["running"] and
                row["measuredPolls"] <= backend["count"] - counters["unavailable"] and
                row["emptyPolls"] <= row["lowReservePolls"] <= row["measuredPolls"])

    if (counter_delta is not None and valid_queue_polls(qa, a, ca) and
            valid_queue_polls(qb, b, cb) and all(qb[k] >= qa[k] for k in queue_keys)):
        delta = {k: qb[k] - qa[k] for k in queue_keys}
        delta["lowReserveThresholdMs"] = 10
        if valid_queue_polls(delta, backend_delta, counter_delta):
            result["deviceQueuePolls"] = {**delta,
                "observationGap": (counter_delta["observationGap"] or
                    bool(counter_delta["discontinuous"] or delta["unavailablePolls"]) or
                    not delta["measuredPolls"])}
    # The event listener has its own evidence coverage, independent of
    # periodic counter polls. Count delivered events without claiming the
    # duration or precise state history; a queued event may arrive late.
    # A replacement, late attachment, lifecycle break or missing listener
    # makes continuity unknown, never a clean audio interval.
    ea, eb = previous.get("contextEvents"), current.get("contextEvents")
    event_keys = ("attachments", "detachments", "stateEvents", "nonRunningEvents")
    states = ("running", "suspended", "interrupted", "closed")

    def valid_context(row):
        return (isinstance(row, dict) and type(row.get("attached")) is bool and
                all(type(row.get(k)) is int and row[k] >= 0 for k in event_keys) and
                row["attachments"] - row["detachments"] == int(row["attached"]) and
                row["nonRunningEvents"] <= row["stateEvents"] and
                (row.get("state") in states if row["attached"] else row.get("state") is None))

    if valid_context(ea) and valid_context(eb) and all(eb[k] >= ea[k] for k in event_keys):
        delta = {k: eb[k] - ea[k] for k in event_keys}
        if delta["nonRunningEvents"] <= delta["stateEvents"]:
            changed = bool(delta["attachments"] or delta["detachments"])
            result["contextEvents"] = {
                "observedStateEvents": delta["stateEvents"],
                "observedNonRunningEvents": delta["nonRunningEvents"],
                "observedStateTransition": bool(delta["stateEvents"]),
                "observedNonRunningState": bool(delta["nonRunningEvents"] or
                    any(row["attached"] and row["state"] != "running" for row in (ea, eb))),
                "contextChanged": changed,
                "observationGap": foreground_gap or changed or not (ea["attached"] and eb["attached"]),
                "startState": ea["state"], "endState": eb["state"]}
            # A delivered transition or context replacement can fall after
            # the last periodic poll in the interval. Do not label that
            # interval uninterrupted merely because earlier pairs advanced.
            if changed or delta["stateEvents"] or result["contextEvents"]["observedNonRunningState"]:
                if result["deviceCounterPolls"] is not None:
                    result["deviceCounterPolls"]["observationGap"] = True
                    result["deviceCounterPolls"]["allObservedPairsAdvanced"] = False
                if result["deviceFaultPolls"] is not None:
                    result["deviceFaultPolls"]["observationGap"] = True
                if result["deviceFaultTimingPolls"] is not None:
                    result["deviceFaultTimingPolls"]["observationGap"] = True
                if result["deviceFaultFocusPolls"] is not None:
                    result["deviceFaultFocusPolls"]["focusContextGap"] = True
                if result["deviceCadencePolls"] is not None:
                    result["deviceCadencePolls"]["observationGap"] = True
                if result["deviceQueuePolls"] is not None:
                    result["deviceQueuePolls"]["observationGap"] = True
    # These are host-observed log-marker increments, not the time or
    # duration of a guest starvation event. Allow delivery while either
    # observation is in progress; missing/reset/malformed counts stay unknown.
    ga, gb = previous.get("guestWarningCount"), current.get("guestWarningCount")
    if all(isinstance(row, dict) and set(row) == {"before", "after"} and
           all(type(row[k]) is int and row[k] >= 0 for k in ("before", "after"))
           and row["before"] <= row["after"] for row in (ga, gb)):
        if ga["after"] <= gb["before"]:
            lower = gb["before"] - ga["after"]
            upper = gb["after"] - ga["before"]
            result["guestWarnings"] = {
                "observedDeltaBounds": [lower, upper],
                "definitelyObserved": lower > 0,
                "possiblyObserved": upper > 0,
                "exact": lower == upper}
    audio = result["audio"]
    if audio.get("available") and not audio.get("deviceReset"):
        rate = current["audio"]["sampleRate"]
        for row in audio["devices"].values():
            rendered_ms = row["renderedFrames"] * 1000 / rate
            row["renderedVsElapsedRatio"] = round(rendered_ms / elapsed, 4)
            row["renderedMinusElapsedMs"] = round(rendered_ms - elapsed, 3)
    return result
