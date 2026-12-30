// Private rehearsal only: translate an explicitly selected standard-mapped
// Gamepad snapshot into distinct movement and inventory keyboard controls.
// Never loaded on CCG production. No game data or network access.
(() => {
  const keys = Object.freeze({
    Numpad8: ['8',104,3], Numpad2: ['2',98,3],
    Numpad4: ['4',100,3], Numpad6: ['6',102,3], Numpad5: ['5',101,3],
    ArrowUp: ['ArrowUp',38,0], ArrowDown: ['ArrowDown',40,0],
    ArrowLeft: ['ArrowLeft',37,0], ArrowRight: ['ArrowRight',39,0],
    Space: [' ',32,0], F9: ['F9',120,0], F10: ['F10',121,0],
    F1: ['F1',112,0], F2: ['F2',113,0], F3: ['F3',114,0], F4: ['F4',115,0], F5: ['F5',116,0],
    Escape: ['Escape',27,0]
  });
  // The verified Web keypad patch maps KP_2/4/5/6/8 onto their original
  // top-row SDL digit scancodes. Native top-row keys are therefore also
  // competing owners of these guest actions, even though the bridge emits
  // only Numpad codes. Track each physical code separately so releasing
  // one spelling cannot clear a still-held key of the other spelling.
  const nativeDigitAliases = new Set(['Digit2','Digit4','Digit5','Digit6','Digit8']);
  const active = new Set();
  const bridgeEvents = new WeakSet();
  // Keyboard and the controller ultimately share one guest keyboard. They
  // must not both own a mapped key (SDL cannot tell which source released it).
  const keyboardHeld = new Set();
  let prisoner = null, index = null, timer = null, lastLeft = false, lastRight = false, shoulderKey = null, status = null;
  let waitingNeutral = false, session = 0, surface = null;
  let prisonerSurface = null, prisonerObserver = null;
  let fullscreen = null, inputEpoch = 0;
  let surfaceObserver = null, watchedSurfaceNodes = new Set();
  // Inventory pickup/drop and left/right selection are edge actions. Retain
  // independent per-axis chord state; 0=neutral, 1/2=one side, 3=locked until
  // both buttons are observed released. Do not infer edges between polls.
  const dpadState = [0, 0];
  // Escape and F5 cross guest menu/pause boundaries. Null=armed,
  // 8/9=the selected transition button held, -1=await complete neutral.
  // Never carry movement or actions across either boundary. Do not guess
  // whether the guest is paused or the menu is open.
  let transitionButton = null;
  const engageThreshold = 0.55, releaseThreshold = 0.35;
  // Do not continue sending a held action across a long scheduler stall.
  // A foreground 25ms poll can tolerate ordinary jitter; after 250ms
  // without a poll the physical state was not observed for too long.
  const maxPollGapMs = 250;
  // Access can be unavailable even when the API exists (for example,
  // Chromium's gamepad Permissions Policy can throw SecurityError). Treat
  // enumeration as a separate capability boundary, not as a missing pad.
  class ControllerAccessError extends Error {}
  class ControllerSelectionChangedError extends Error {}
  function readGamepads() {
    try {
      if (typeof navigator.getGamepads !== 'function') throw Error();
      const pads = navigator.getGamepads();
      if (!pads || !Number.isSafeInteger(pads.length) || pads.length < 0) throw Error();
      return pads;
    } catch {
      // Never surface browser-specific exception text to the game or logs.
      throw new ControllerAccessError('Controller API unavailable');
    }
  }
  function accessUnavailable() {
    stop();
    if (status) status.textContent = 'Controller API unavailable; enable again when accessible';
  }
  function validPad(pad) {
    return pad?.mapping === 'standard' && pad.connected === true &&
      Number.isInteger(pad.index) && pad.index >= 0 && typeof pad.id === 'string' &&
      pad.axes?.length >= 2 && [pad.axes[0],pad.axes[1]].every(a => Number.isFinite(a) && Math.abs(a) <= 1) &&
      pad.buttons?.length >= 16 && Array.from(pad.buttons).every(b => typeof b?.pressed === 'boolean');
  }
  function neutralPad(pad) {
    return !Array.from(pad.buttons).some(b => b.pressed) &&
      Math.abs(pad.axes[0]) <= releaseThreshold && Math.abs(pad.axes[1]) <= releaseThreshold;
  }
  function activeStatus() {
    return prisoner === null ? 'Controller active; select current prisoner' : 'Controller active';
  }
  function watchPrisonerSurface(selectedSurface) {
    // Selection outlives an explicit Disable, but neither detachment nor
    // a native hidden-attribute handoff (even if reversed before Enable).
    // Track only the selected surface's ancestry while the assertion is
    // retained. Unrelated host controls may change freely. The live input
    // observer remains responsible for releasing any active guest keys.
    const nodes = new Set();
    const interrupted = records => records.some(record => record.type === 'attributes'
      ? record.attributeName === 'hidden' && nodes.has(record.target)
      : Array.from(record.removedNodes).some(node => nodes.has(node)));
    const observer = new MutationObserver(records => {
      if (observer === prisonerObserver?.observer && interrupted(records))
        setPrisoner(null);
    });
    try {
      // Each target is observed once. Watching the node's own children and
      // hidden attribute together avoids overwriting an existing subscription.
      for (let node = selectedSurface; node; node = node.parentNode) {
        if (node.parentNode) nodes.add(node);
        observer.observe(node, node.nodeType === 1
          ? {childList:true, attributes:true, attributeFilter:['hidden']}
          : {childList:true});
      }
    } catch (error) {
      observer.disconnect();
      throw error;
    }
    return {observer, interrupted};
  }
  function checkPrisonerSurface() {
    // Enable can occur in the same task as a detach/restore or hide/show,
    // before observer delivery. Never reuse a selection across that break.
    if (prisonerObserver?.interrupted(prisonerObserver.observer.takeRecords()))
      setPrisoner(null);
  }
  function setPrisoner(value) {
    // A selection is an assertion about one observed game surface, not a
    // portable setting. In particular, a new canvas after polling stopped
    // must not inherit the previous guest's displayed nation.
    prisonerObserver?.observer.disconnect();
    prisonerObserver = null;
    let selectedSurface = Number.isInteger(value) && value >= 0 && value <= 3
      ? findSurface() : null;
    if (selectedSurface) {
      try { prisonerObserver = watchPrisonerSurface(selectedSurface); }
      catch { selectedSurface = null; }
    }
    prisoner = selectedSurface ? value : null;
    prisonerSurface = selectedSurface;
    if (prisoner === null) shoulderKey = null;
    const sync = document.querySelector('select[aria-label="Current prisoner (for shoulder cycling)"]');
    if (sync) sync.value = prisoner === null ? "" : String(prisoner);
    if (status && timer !== null && !waitingNeutral) status.textContent = activeStatus();
  }
  function findSurface() {
    const canvas = document.querySelector('.emscripten_border canvas:not([style*="display: none"])');
    if (!canvas?.isConnected || typeof canvas.checkVisibility !== 'function') return null;
    // A connected element can still be hidden by CSS on itself or its
    // ancestors (including opacity/content-visibility), or have no drawn
    // area. The pinned browser supports these visibility checks; an
    // unavailable check cannot safely establish the input target.
    try {
      const full = document.fullscreenElement;
      if (full && full !== canvas && !full.contains(canvas)) return null;
      if (!canvas.checkVisibility({checkOpacity:true, opacityProperty:true,
                                   checkVisibilityCSS:true, visibilityProperty:true,
                                   contentVisibilityAuto:true})) return null;
      const {x,y,width,height} = canvas.getBoundingClientRect();
      const viewport = window.visualViewport;
      if (!viewport) return null;
      const {width:vw,height:vh,offsetLeft:vx,offsetTop:vy} = viewport;
      if (![x,y,width,height,vx,vy,vw,vh].every(Number.isFinite) ||
          width <= 0 || height <= 0 || vw <= 0 || vh <= 0) return null;
      // A positive CSS box may be entirely outside the visible viewport,
      // especially after scrolling or mobile pinch/pan. Check geometric
      // overlap using the same existing rectangle read on each input guard.
      // This is not proof of unclipped or unobscured guest pixels.
      if (Math.min(x+width,vx+vw) <= Math.max(x,vx) ||
          Math.min(y+height,vy+vh) <= Math.max(y,vy)) return null;
      return canvas;
    } catch { return null; }
  }
  function emit(code, down) {
    const [key,keyCode,location] = keys[code];
    // SDL/Emscripten consumes DOM keyCode and location, not key text alone.
    const event = () => {
      const e = new KeyboardEvent(down ? 'keydown' : 'keyup',
        {key, code, keyCode, which:keyCode, location, bubbles:true, cancelable:true, repeat:false});
      bridgeEvents.add(e);
      return e;
    };
    // Release on the surface that owned keydown, never on a replacement.
    // Detached targets no longer bubble to document/window; deliver keyup
    // separately to the old target and document for those listeners.
    const target = surface;
    if (!target) return;
    const detached = !target.isConnected;
    target.dispatchEvent(event());
    if (!down && detached) document.dispatchEvent(event());
  }
  function release() {
    for (const code of active) {
      active.delete(code);
      emit(code, false);
    }
    lastLeft = lastRight = false;
    shoulderKey = null;
    dpadState.fill(0);
    transitionButton = null;
  }
  function interruptedSurface(records) {
    return records.some(record => record.type === 'attributes'
      ? record.attributeName === 'hidden' && watchedSurfaceNodes.has(record.target)
      : Array.from(record.removedNodes).some(node => watchedSurfaceNodes.has(node)));
  }
  function surfaceChanged() {
    stop();
    setPrisoner(null); // A changed runtime surface has no verified nation baseline.
    if (status) status.textContent = 'Controller off; game surface changed — enable again';
    return false;
  }
  function checkSurface() {
    // A node may have been removed and restored, or its native hidden
    // attribute toggled on and off, during one synchronous guest listener.
    // Drain both handoff records before dispatching further edges, rather
    // than trusting the now-visible endpoint or waiting for the microtask.
    if (surfaceObserver && interruptedSurface(surfaceObserver.takeRecords()))
      return surfaceChanged();
    return surface && findSurface() === surface ? true : surfaceChanged();
  }
  function watchSurface(selectedSession) {
    if (typeof MutationObserver !== 'function') throw Error('Game surface observation unavailable');
    const observer = new MutationObserver(records => {
      if (selectedSession === session && observer === surfaceObserver && interruptedSurface(records))
        surfaceChanged();
    });
    surfaceObserver = observer;
    // Observe only the bound surface and its ancestry. A native hidden
    // attribute change is an explicit presentation interruption, even if
    // reversed before the next poll. Do not disarm for routine class/style
    // updates, unrelated host controls, or canvas drawing; current CSS
    // visibility and viewport overlap remain checked separately per edge.
    // Register each target once so attribute and child-list subscriptions
    // cannot replace one another on the same ancestor.
    for (let node = surface; node; node = node.parentNode) {
      if (node.parentNode) watchedSurfaceNodes.add(node);
      observer.observe(node, node.nodeType === 1
        ? {childList:true, attributes:true, attributeFilter:['hidden']}
        : {childList:true});
    }
  }
  // Fullscreen can change without window blur or a host-control click. A
  // new presentation must never inherit held movement/inventory actions.
  // Retain the explicitly selected pad only when the same game surface is
  // still visible: its Enable button may be outside the fullscreen element.
  function resetForFullscreen() {
    if (timer === null) return;
    ++inputEpoch;
    fullscreen = document.fullscreenElement ?? null;
    if (!checkSurface()) return;
    const selectedSession = session;
    waitingNeutral = true;
    release();
    if (selectedSession !== session || !checkSurface()) return;
    if (status) status.textContent = 'Release controller buttons to start';
  }
  function checkPollAge(sampledAt, now = performance.now()) {
    if (Number.isFinite(now) && Number.isFinite(sampledAt) &&
        now >= sampledAt && now - sampledAt <= maxPollGapMs) return true;
    stop();
    if (status) status.textContent = 'Controller off; polling interrupted — enable again';
    return false;
  }
  function checkDispatch(stepSession, stepEpoch, sampledAt) {
    if (stepSession !== session || stepEpoch !== inputEpoch || !checkSurface()) return false;
    // A previous edge's synchronous listener may change document focus or
    // visibility before the lifecycle event (or next polling interval) is
    // delivered. Recheck current state before every remaining edge. Release
    // held guest keys immediately and require a fresh explicit Enable.
    if (document.hidden || !document.hasFocus()) {
      stopForLifecycle();
      if (status) status.textContent = 'Controller off; focus or visibility lost — enable again';
      return false;
    }
    // A synchronous guest listener may take longer than the poll gap
    // limit. Do not emit the remaining planned keys from that stale
    // snapshot before the next interval gets a chance to stop us.
    if (!checkPollAge(sampledAt)) return false;
    // A transition may update fullscreenElement before its event arrives.
    if (timer !== null && (document.fullscreenElement ?? null) !== fullscreen) {
      resetForFullscreen(); return false;
    }
    return true;
  }
  function step(pad, sampledAt = performance.now()) {
    if (!validPad(pad) || document.hidden || !document.hasFocus()) {
      release(); return [];
    }
    checkPrisonerSurface();
    // Direct step is an explicit private test hook. Live polling binds the
    // current surface once on activation instead of following replacements.
    if (!surface && timer === null) {
      surface = findSurface();
      if (prisonerSurface !== surface) setPrisoner(null);
    }
    if (!checkSurface()) return [];
    if (transitionButton === null) {
      // A simultaneous fresh menu/pause chord preserves the existing
      // Escape priority. A later chord cannot replace a held transition.
      if (pad.buttons[9].pressed) transitionButton = 9;
      else if (pad.buttons[8].pressed) transitionButton = 8;
    } else if (transitionButton >= 0 && !pad.buttons[transitionButton].pressed) {
      transitionButton = -1;
    }
    if (transitionButton === -1 && neutralPad(pad)) transitionButton = null;
    // While gated, the desired set contains at most the chosen transition.
    // Release-before-press dispatch clears prior gameplay keys first.
    // Require a fully neutral snapshot before further actions or a new toggle.
    const button = n => transitionButton !== null ? n === transitionButton : pad.buttons[n].pressed;
    const axis = n => transitionButton !== null ? 0 : pad.axes[n];
    const desired = new Set();
    // Left stick is movement; D-pad is inventory/actions; never conflate them.
    // Hysteresis prevents repeated SDL key edges when a stick jitters around
    // the engage threshold. A reversal releases the old direction first.
    for (const [code,value] of [['Numpad4',-axis(0)],['Numpad6',axis(0)],
                               ['Numpad8',-axis(1)],['Numpad2',axis(1)]]) {
      if (value > (active.has(code) ? releaseThreshold : engageThreshold)) desired.add(code);
    }
    for (const [b, code] of [[0,'Numpad5'],[1,'Space'],[2,'F10'],[3,'F9'],[8,'F5'],[9,'Escape']]) {
      if (button(b)) desired.add(code);
    }
    // A chord or direct opposite swap releases the old inventory key and
    // locks that pair until neutral. Releasing only one side of a chord
    // must not accidentally drop/pick up an item or cycle the inventory.
    // The other D-pad axis and analog movement remain independent.
    for (const [i, first, second, firstKey, secondKey] of [
      [0, 12, 13, 'ArrowUp', 'ArrowDown'], [1, 14, 15, 'ArrowLeft', 'ArrowRight']
    ]) {
      const mask = (button(first) ? 1 : 0) | (button(second) ? 2 : 0);
      const previous = dpadState[i];
      if (mask === 0) dpadState[i] = 0;
      else if (mask === 3 || previous === 3 || (previous !== 0 && previous !== mask))
        dpadState[i] = 3;
      else {
        dpadState[i] = mask;
        desired.add(mask === 1 ? firstKey : secondKey);
      }
    }
    // The original menu may load a save with a different current nation.
    // No private guest-memory inspection or guessed initial prisoner.
    if (button(9) && !active.has('Escape')) setPrisoner(null);
    const left = button(4), right = button(5);
    // A poll may see right-only followed directly by left-only (or vice
    // versa), without observing the neutral/chord in between. Release the
    // old selection immediately without accepting the new one. Only a
    // genuinely observed neutral snapshot can re-arm shoulder selection.
    if (left !== lastLeft || right !== lastRight) shoulderKey = null;
    if (prisoner !== null && !button(9) && left !== right && !lastLeft && !lastRight) {
      // Plan the edge without advancing the displayed prisoner. A preceding
      // release/movement dispatch may synchronously disarm this session.
      // Commit the translated selection only when we reach its keydown.
      shoulderKey = 'F' + ((prisoner + (right && !lastRight ? 1 : 3)) % 4 + 1);
    }
    // A conflicting chord releases any prior selection; require both buttons
    // to return to neutral before another prisoner switch can begin.
    if (left === right || button(9)) shoulderKey = null;
    if (shoulderKey) desired.add(shoulderKey);
    lastLeft = left; lastRight = right;
    const stepSession = session, stepEpoch = inputEpoch;
    if (!checkDispatch(stepSession, stepEpoch, sampledAt)) return [];
    for (const code of active) if (!desired.has(code)) {
      active.delete(code);
      emit(code,false);
      if (!checkDispatch(stepSession, stepEpoch, sampledAt)) return [];
    }
    for (const code of desired) if (!active.has(code)) {
      // This describes the selection edge sent, not guest acceptance. Do
      // not advance the baseline for an edge skipped by earlier handoff.
      if (/^F[1-4]$/.test(code)) setPrisoner(Number(code[1]) - 1);
      active.add(code);
      emit(code,true);
      if (!checkDispatch(stepSession, stepEpoch, sampledAt)) return [];
    }
    return [...active];
  }
  function stop() {
    if (timer !== null) clearInterval(timer);
    ++session;
    timer = null; index = null; waitingNeutral = false; fullscreen = null;
    surfaceObserver?.disconnect(); surfaceObserver = null; watchedSurfaceNodes.clear();
    release(); surface = null;
    if (status) status.textContent = 'Controller off';
  }
  function start(selectedIndex, expectedId) {
    if (!navigator.userActivation?.isActive || !Number.isInteger(selectedIndex) || selectedIndex < 0) {
      throw Error('Controller requires explicit user activation and selected index');
    }
    stop();
    if (keyboardHeld.size) throw Error('Release gameplay keyboard keys before enabling controller');
    const pads = readGamepads();
    const selected = pads[selectedIndex];
    // The Enable UI selected the sole standard pad from an earlier
    // snapshot. Do not transfer that explicit choice to a different
    // reported identity in the same slot, or silently choose among
    // multiple standard pads if the roster changed during activation.
    // The direct private start(index) test hook still selects by index.
    if (expectedId !== undefined && (!validPad(selected) ||
        selected.index !== selectedIndex || selected.id !== expectedId ||
        Array.from(pads).filter(validPad).length !== 1)) {
      throw new ControllerSelectionChangedError('Controller selection changed');
    }
    if (!validPad(selected) || selected.index !== selectedIndex) throw Error('Selected standard controller is unavailable');
    checkPrisonerSurface();
    surface = findSurface();
    if (prisonerSurface !== surface) setPrisoner(null);
    if (!surface) throw Error('Game surface unavailable');
    index = selectedIndex; waitingNeutral = true; fullscreen = document.fullscreenElement ?? null;
    const selectedId = selected.id, selectedSession = session;
    try { watchSurface(selectedSession); }
    catch (error) { stop(); throw error; }
    if (status) status.textContent = 'Release controller buttons to start';
    let lastPoll = performance.now();
    timer = setInterval(() => {
      // Ignore a callback queued by an earlier, already stopped activation.
      if (selectedSession !== session) return;
      try {
        const now = performance.now();
        if (!checkPollAge(lastPoll, now)) return;
        lastPoll = now;
        const pad = readGamepads()[selectedIndex];
        if (!validPad(pad) || pad.index !== selectedIndex || pad.id !== selectedId ||
            document.hidden || !document.hasFocus()) { stop(); return; }
        if (!checkSurface() || !checkPollAge(now)) return;
        if ((document.fullscreenElement ?? null) !== fullscreen) {
          resetForFullscreen(); return;
        }
        if (waitingNeutral) {
          if (!neutralPad(pad)) return;
          waitingNeutral = false;
          if (status) status.textContent = activeStatus();
        }
        step(pad, now);
      } catch (error) {
        if (error instanceof ControllerAccessError) accessUnavailable();
        else stop();
      }
    }, 25);
  }
  // Stop polling on focus loss; require an explicit new activation rather than
  // reviving a previously held button when focus returns.
  function stopForLifecycle() {
    stop();
    // Key releases may take place off-document. A new explicit activation
    // is required; do not permanently retain an unobservable keyboard state.
    keyboardHeld.clear();
  }
  addEventListener('blur', stopForLifecycle);
  // Lifecycle changes can suspend timers without a blur event. Never carry
  // active guest input through a frozen document or a back/forward restore.
  addEventListener('pagehide', stopForLifecycle);
  document.addEventListener('freeze', stopForLifecycle);
  document.addEventListener('fullscreenchange', resetForFullscreen);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopForLifecycle(); });
  // Same-document runtime controls (fullscreen, file picker, settings,
  // prisoner selector, etc.) do not necessarily blur the window. Stop
  // emitting gamepad edges before a trusted pointer or keyboard-focus
  // interaction with those controls. A normal canvas click is not a handoff.
  // The next explicit Enable still requires an observed neutral snapshot.
  function hostControlTarget(target) {
    return target?.closest?.('button,input,select,textarea,label,a[href],[contenteditable]:not([contenteditable="false"]),[role="button"],[role="combobox"]');
  }
  function hostControlTakeover(e) {
    if (timer === null || !e.isTrusted || e.target === surface) return;
    if (!hostControlTarget(e.target)) return;
    stop();
    if (status) status.textContent = 'Controller off; host control in use — enable again';
  }
  addEventListener('pointerdown', hostControlTakeover, true);
  addEventListener('focusin', hostControlTakeover, true);
  function keyboardTakeover(e) {
    // Browser-generated keyboard events (including real Playwright input)
    // are trusted; our own dispatched controller events are not. Observe only
    // mapped gameplay keys, not arbitrary text typed into the page.
    if (!e.isTrusted || (!Object.hasOwn(keys, e.code) && !nativeDigitAliases.has(e.code))) return;
    if (e.type === 'keydown') keyboardHeld.add(e.code);
    else keyboardHeld.delete(e.code);
    // The capture listener releases synthetic keys BEFORE this native edge
    // reaches the guest. Never cancel the physical keyboard event itself.
    // An orphan trusted keyup can arrive after a refocus, so disarm on it too.
    if (timer !== null) {
      stop();
      if (status) status.textContent = 'Controller off; keyboard in use — enable again';
    }
  }
  addEventListener('keyup', keyboardTakeover, true);
  addEventListener('keydown', e => {
    keyboardTakeover(e);
    // The polling bridge updates its own selection when it emits a planned
    // shoulder or menu edge. Other synthetic selection/menu events are
    // ambiguous: the guest may still consume them, so don't guess the
    // resulting nation or continue an active controller session.
    if (bridgeEvents.has(e)) return;
    if (!e.isTrusted) {
      if (e.code === 'Escape' || /^F[1-4]$/.test(e.code)) {
        if (timer !== null) stop();
        setPrisoner(null);
        if (status) status.textContent = 'Controller off; unverified selection input — resync and enable again';
      }
      return;
    }
    if (e.code === 'Escape') setPrisoner(null);
    else if (/^F[1-4]$/.test(e.code)) {
      // A trusted function key aimed at host UI, a modified/browser shortcut,
      // a repeat without a fresh selection edge, or a missing game surface
      // is ambiguous: SDL might receive it, or might not. Require explicit
      // resync rather than guessing. Do not suppress the physical key.
      if (hostControlTarget(e.target) || e.ctrlKey || e.altKey || e.metaKey ||
          e.shiftKey || (e.repeat && prisoner !== Number(e.code[1]) - 1) ||
          e.defaultPrevented || document.hidden ||
          !document.hasFocus() || !findSurface()) {
        setPrisoner(null);
      } else {
        setPrisoner(Number(e.code[1]) - 1);
      }
    }
  }, true);
  // A replacement with the same public id can reuse an index. A connect
  // event for the active slot also invalidates its prior explicit activation.
  for (const event of ['gamepadconnected','gamepaddisconnected']) {
    addEventListener(event, e => { if (e.gamepad.index === index) stop(); });
  }
  function mount() {
    if (status) return;
    const container = document.getElementById('controls');
    if (!container) throw Error('Missing private runtime controls');
    const sync = document.createElement('select');
    sync.setAttribute('aria-label', 'Current prisoner (for shoulder cycling)');
    const placeholder = document.createElement('option');
    placeholder.value = ''; placeholder.textContent = 'Select current prisoner'; sync.append(placeholder);
    for (const [i,name] of ['British','French','American','Polish'].entries()) {
      const option = document.createElement('option'); option.value = String(i); option.textContent = name; sync.append(option);
    }
    sync.value = prisoner === null ? '' : String(prisoner);
    sync.addEventListener('change', () => {
      // The selector is an explicit assertion of the current guest nation,
      // not a guest selection action. Release any old held selection first;
      // prevent the next poll from acting on a changed baseline mid-press.
      const value = sync.value;
      const wasActive = timer !== null;
      if (wasActive) stop();
      setPrisoner(value === '' ? null : Number(value));
      // A trusted focus/pointer event may already have stopped polling
      // before this change event. The resync status must remain accurate.
      status.textContent = 'Controller off; prisoner resynced — enable again';
    });
    const enable = document.createElement('button');
    const disable = document.createElement('button');
    status = document.createElement('span');
    enable.textContent = 'Enable controller';
    disable.textContent = 'Disable controller';
    status.textContent = 'Controller off';
    status.setAttribute('role','status');
    enable.addEventListener('click', () => {
      // The initial enumeration is inside the same fail-closed boundary as
      // the second snapshot during start and later polls. A policy-denied
      // browser must not leave held keys, an uncaught page error or a
      // misleading no-device status. Recovery still requires explicit Enable
      // and a freshly observed neutral snapshot.
      try {
        const pads = Array.from(readGamepads()).filter(validPad);
        if (pads.length !== 1) {
          stop();
          status.textContent = pads.length ? 'Connect only one standard controller' : 'No standard controller detected';
          return;
        }
        // A dropdown value left from the prior game surface is not a fresh
        // explicit selection. Only its change handler or a valid selection
        // input can establish a new baseline; start verifies the surface.
        start(pads[0].index, pads[0].id);
      } catch (error) {
        if (error instanceof ControllerAccessError) accessUnavailable();
        else if (error instanceof ControllerSelectionChangedError) {
          stop();
          status.textContent = 'Controller selection changed; enable again';
        } else {
          stop();
          status.textContent = keyboardHeld.size
            ? 'Release gameplay keyboard keys, then enable controller again'
            : 'Selected controller unavailable; try again';
        }
      } finally { enable.blur(); }
    });
    disable.addEventListener('click', stop);
    container.append(sync,enable,disable,status);
  }
  // Exposed only by explicit Playwright init script, never by production host.
  window.ccgPrivateController = Object.freeze({start, stop, release, step, mount});
})();
