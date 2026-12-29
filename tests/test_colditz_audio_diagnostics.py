import importlib.util
import os
from pathlib import Path
import unittest
from colditz_native_browser import launch_native_chromium
spec = importlib.util.spec_from_file_location("diag", Path(__file__).parent / "browser/colditz_audio_diagnostics.py")
diag = importlib.util.module_from_spec(spec)
spec.loader.exec_module(diag)


def snapshot(rendered=44100, starved=0, episodes=0, id=1):
    return {"backend":"audio-worklet", "state":"running", "failed":False, "sampleRate":44100,
            "devices":[{"id":id, "inputRate":11025, "ready":True, "closing":False,
                        "renderedFrames":rendered, "starvedFrames":starved,
                        "starvationEpisodes":episodes, "nonzeroSamples":400, "queueFailures":0}]}


class AudioDiagnosticTests(unittest.TestCase):
    def test_output_clock_not_input_clock(self):
        summary = diag.summarise(snapshot(rendered=26040576, starved=3396, episodes=7))
        d = summary["devices"][0]
        self.assertEqual(d["starvedOutputMs"], 77.007)
        self.assertAlmostEqual(d["renderedSeconds"], 590.489, places=2)

    def test_latency_components_keep_queue_input_clock_and_browser_estimates_separate(self):
        # Match the pinned upstream snapshot contract. queuedMs is a
        # separate atomic read and can disagree as the worklet consumes data.
        first = dict(snapshot(), baseLatencyMs=10.25, outputLatencyMs=25.5)
        first["devices"][0].update(ready=True, closing=False, queuedFrames=2205,
                                   queuedMs=190, targetQueueMs=30, maxQueuedMs=249.89)
        components = diag.summarise(first)["latencyComponents"]
        self.assertEqual(components, {
            "browserBaseLatencyMs": 10.25, "browserOutputLatencyMs": 25.5,
            "devices": [{"id": 1, "inputRate": 11025, "ready": True, "closing": False,
                         "queuedDurationMs": 200, "targetQueueMs": 30,
                         "cumulativeMaxQueuedMs": 249.89}]})
        second = dict(snapshot(rendered=88200, starved=441), baseLatencyMs=11, outputLatencyMs=0)
        second["devices"][0].update(ready=True, closing=False, queuedFrames=1102,
                                    targetQueueMs=30, maxQueuedMs=249.89)
        report = diag.timed_report(observation(1000, first), observation(2000, second))
        endpoints = report["audio"]["latencyComponentSnapshots"]
        self.assertEqual(endpoints["start"], components)
        self.assertEqual(endpoints["end"]["devices"][0]["queuedDurationMs"], 99.955)
        self.assertEqual(endpoints["end"]["browserOutputLatencyMs"], 0)
        self.assertEqual(report["audio"]["starvedOutputMs"], 10)
        self.assertNotIn("totalLatencyMs", endpoints)

    def test_latency_components_do_not_invent_missing_or_invalid_observations(self):
        first = dict(snapshot(), baseLatencyMs=float("nan"), outputLatencyMs=True)
        first["devices"][0].update(ready=True, closing=False, queuedFrames=-1,
                                   maxQueuedMs=float("inf"), targetQueueMs=-2)
        out = diag.summarise(first)["latencyComponents"]
        self.assertIsNone(out["browserBaseLatencyMs"])
        self.assertIsNone(out["browserOutputLatencyMs"])
        self.assertIsNone(out["devices"][0]["queuedDurationMs"])
        self.assertIsNone(out["devices"][0]["targetQueueMs"])
        self.assertIsNone(out["devices"][0]["cumulativeMaxQueuedMs"])
        for changes in ({"ready":False}, {"closing":True}, {"inputRate":0},
                        {"inputRate":True}, {"queuedFrames":False}):
            with self.subTest(changes=changes):
                candidate = snapshot()
                candidate["devices"][0].update(
                    {"ready":True, "closing":False, "queuedFrames":0, **changes})
                self.assertIsNone(diag.summarise(candidate)["latencyComponents"]["devices"][0]["queuedDurationMs"])
        candidate = snapshot()
        candidate["devices"][0].update(ready=True, closing=False, queuedFrames=0)
        self.assertEqual(diag.summarise(candidate)["latencyComponents"]["devices"][0]["queuedDurationMs"], 0)
        missing_state = snapshot()
        missing_state["devices"][0].pop("ready")
        missing_state["devices"][0].pop("closing")
        missing_state["devices"][0]["queuedFrames"] = 0
        self.assertIsNone(diag.summarise(missing_state)["latencyComponents"]["devices"][0]["queuedDurationMs"])
        self.assertFalse(diag.report_interval(first, dict(first,state="suspended"))["available"])

    def test_latency_component_snapshots_survive_device_reset_without_implying_continuity(self):
        first = dict(snapshot(), baseLatencyMs=10)
        second = dict(snapshot(rendered=100, id=2), baseLatencyMs=30)
        result = diag.compare_samples(first, second)
        self.assertTrue(result["deviceReset"])
        self.assertEqual(result["latencyComponentSnapshots"]["start"]["browserBaseLatencyMs"],10)
        self.assertEqual(result["latencyComponentSnapshots"]["end"]["browserBaseLatencyMs"],30)
        self.assertNotIn("devices", result)

    def test_delta_and_reset_reported_not_hidden(self):
        a = snapshot()
        b = snapshot(rendered=88200,starved=441,episodes=1)
        self.assertEqual(diag.compare_samples(a,b)["starvedOutputMs"], 10)
        self.assertTrue(diag.compare_samples(b,a)["deviceReset"])
        self.assertTrue(diag.compare_samples(a,snapshot(id=2))["deviceReset"])

    def test_reject_invalid_or_fallback(self):
        for candidate in (None, dict(snapshot(), backend="fallback"), dict(snapshot(), failed=True),
                          snapshot(rendered=1,starved=20), dict(snapshot(), devices=[])):
            with self.assertRaises(ValueError):
                diag.summarise(candidate)

    def test_duplicate_missing_ids_and_invalid_counters_rejected(self):
        original = snapshot()
        device = original["devices"][0]
        for bad in (dict(original, devices=[device,device]),
                    dict(original, devices=[dict(device,id=None)]),
                    dict(original, devices=[dict(device,renderedFrames=True)]),
                    dict(original, devices=[None]),
                    dict(original, devices=None)):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                diag.summarise(bad)

    def test_unsafe_browser_number_is_not_a_valid_endpoint_counter_or_identity(self):
        # The browser receipt is JSON from JS Number counters. Integer-looking
        # numbers outside the exact JS range must not produce precise deltas.
        for field in ("id", "renderedFrames", "starvedFrames", "starvationEpisodes",
                      "nonzeroSamples", "queueFailures"):
            with self.subTest(field=field):
                bad = snapshot(rendered=2**53-1)
                bad["devices"][0][field] = 2**53
                self.assertFalse(diag.report_interval(snapshot(), bad)["available"])
        good = snapshot(rendered=2**53-1, id=2**53-1)
        self.assertEqual(diag.summarise(good)["devices"][0]["renderedFrames"], 2**53-1)

    def test_unqualified_input_clock_cannot_support_coherent_endpoint_deltas(self):
        for rate in (None, True, 0, -1, 11025.5, 2**53, "11025"):
            with self.subTest(rate=rate):
                first = snapshot()
                last = snapshot(rendered=88200)
                for point in (first, last):
                    point["devices"][0]["inputRate"] = rate
                # A cumulative output-clock reading is still useful; queue
                # depth is unknown, and comparing invalid input clocks is not.
                self.assertIsNone(diag.summarise(first)["latencyComponents"]["devices"][0]["inputRate"])
                interval = diag.compare_samples(first, last)
                self.assertTrue(interval["deviceReset"])
                self.assertNotIn("devices", interval)
                self.assertTrue(diag.timed_report(observation(1000, first),
                    observation(2000, last))["deviceEndpointObservationGap"])
        # Even one unqualified input clock among otherwise valid devices
        # is an incomplete interval; do not report the other as all devices.
        first, last = snapshot(), snapshot(rendered=88200)
        first["devices"].append(dict(first["devices"][0], id=2))
        last["devices"].append(dict(last["devices"][0], id=2))
        del last["devices"][1]["inputRate"]
        self.assertTrue(diag.compare_samples(first, last)["deviceReset"])
        self.assertTrue(diag.timed_report(observation(1000, first),
            observation(2000, last))["deviceEndpointObservationGap"])
        # Equal validated integer rates still support exact output-frame deltas.
        self.assertTrue(diag.compare_samples(snapshot(), snapshot(rendered=88200))["allDevicesAdvanced"])

    def test_rate_change_and_impossible_delta_require_discontinuous_report(self):
        prior = snapshot(rendered=44100)
        changed = snapshot(rendered=88200)
        changed["devices"][0]["inputRate"] = 22050
        self.assertTrue(diag.compare_samples(prior,changed)["deviceReset"])
        self.assertTrue(diag.compare_samples(prior,snapshot(rendered=44101,starved=2))["deviceReset"])

    def test_interval_reports_per_device_output_and_no_progress(self):
        end = snapshot(rendered=88200,starved=441)
        report = diag.report_interval(snapshot(),end)
        self.assertTrue(report["available"])
        self.assertTrue(report["allDevicesAdvanced"])
        self.assertEqual(report["devices"][1]["renderedSeconds"],1)
        self.assertEqual(report["devices"][1]["starvedOutputMs"],10)
        self.assertFalse(diag.report_interval(end,end)["allDevicesAdvanced"])
        self.assertFalse(diag.report_interval(end,None)["available"])
        self.assertFalse(diag.report_interval(end,dict(end,state="suspended"))["available"])


def observation(t=1000, audio=None, **kwargs):
    return dict({"token":"first", "before":t, "after":t+2,
                 "hostBeforeNs":t*1_000_000, "hostAfterNs":(t+10)*1_000_000,
                 "visibility":"visible", "visibilityChanges":0,
                 "lifecycleChanges":0, "lifecycleSuspended":False,
                 "longTasks":{"count":1,"totalMs":55,"maxMs":55},
                 "audio":snapshot() if audio is None else audio}, **kwargs)


class InitialGuestAudioObservationTests(unittest.TestCase):
    """Exercise the actual manual probe's sampling orchestration without a guest."""
    @classmethod
    def setUpClass(cls):
        gameplay_spec = importlib.util.spec_from_file_location(
            "gameplay_audio", Path(__file__).parent / "browser/colditz-private-gameplay-probe.py")
        cls.gameplay = importlib.util.module_from_spec(gameplay_spec)
        gameplay_spec.loader.exec_module(cls.gameplay)

    def sample(self, outcomes, *, enabled=True, start_error=None):
        from unittest.mock import patch
        from types import SimpleNamespace
        trace, messages = [], []
        page = SimpleNamespace(wait_for_timeout=lambda ms: trace.append(("wait",ms)))
        evidence = self.gameplay.SessionEvidence()
        def start(_page):
            trace.append("start")
            if start_error:
                raise start_error
            return "first"
        def observe(_page, *, guest_warning_count):
            trace.append("observe")
            self.assertEqual(guest_warning_count(),0)
            outcome = outcomes.pop(0)
            if isinstance(outcome, Exception):
                raise outcome
            return outcome
        def frame(_page):
            trace.append("frame")
            return ((1,2),(3,4),(5,6))
        with patch.object(self.gameplay.audio_diagnostics,"start_monitor",start), \
             patch.object(self.gameplay.audio_diagnostics,"observe",observe), \
             patch("builtins.print",side_effect=lambda *args: messages.append(args)):
            result = self.gameplay.sample_initial_guest_frames(
                page,evidence,samples=2,experimental_audio=enabled,read_frame=frame)
        return result,trace,messages

    def test_monitor_brackets_render_sampling_and_reports_actual_delta(self):
        before=observation(1000)
        after=observation(11000,snapshot(rendered=482100,starved=441))
        (frames, token, baseline), trace, messages = self.sample([before,after])
        self.assertEqual(trace,["start","observe",("wait",5000),"frame",
                                ("wait",5000),"frame","observe"])
        self.assertEqual(len(frames),2)
        self.assertEqual(token,"first")
        self.assertIs(baseline,after)
        interval = next(args[1] for args in messages if "Initial frame-sampling audio" in args[0])
        self.assertTrue(interval["timingAvailable"])
        self.assertEqual(interval["audio"]["starvedOutputMs"],10)
        self.assertEqual(interval["audio"]["devices"][1]["renderedFrames"],438000)

    def test_incomplete_initial_read_recovers_baseline_without_claiming_interval(self):
        after=observation(11000)
        (_,token,baseline),trace,messages = self.sample([ValueError("not ready"),after])
        self.assertEqual(token,"first")
        self.assertIs(baseline,after)
        interval=next(args[1] for args in messages if "Initial frame-sampling audio" in args[0])
        self.assertFalse(interval["timingAvailable"])
        self.assertEqual(interval["reason"],"missing observation")
        self.assertEqual(trace.count("observe"),2)
        # A failed ending observation must not turn a pre-interval snapshot
        # into a claimed post-sampling baseline.
        (_,token,baseline),trace,_=self.sample([observation(1000),ValueError("unavailable")])
        self.assertEqual(token,"first")
        self.assertIsNone(baseline)
        self.assertEqual(trace.count("frame"),2)

    def test_diagnostic_failure_does_not_swallow_terminal_browser_evidence(self):
        from unittest.mock import patch
        from types import SimpleNamespace
        trace=[]
        evidence=self.gameplay.SessionEvidence()
        page=SimpleNamespace(wait_for_timeout=lambda ms:trace.append("wait"))
        def observe(*args, **kwargs):
            evidence.fail("navigation")
            raise ValueError("diagnostic unavailable")
        with patch.object(self.gameplay.audio_diagnostics,"start_monitor",return_value="first"), \
             patch.object(self.gameplay.audio_diagnostics,"observe",observe), \
             patch("builtins.print"):
            with self.assertRaisesRegex(RuntimeError,"navigation"):
                self.gameplay.sample_initial_guest_frames(page,evidence,samples=2,
                    experimental_audio=True,read_frame=lambda page:trace.append("frame"))
        self.assertEqual(trace,[])

    def test_no_audio_activation_or_failed_monitor_never_changes_frame_loop(self):
        for enabled,error in [(False,None),(True,ValueError("no observer"))]:
            with self.subTest(enabled=enabled):
                (frames,token,baseline),trace,_=self.sample([],enabled=enabled,start_error=error)
                self.assertEqual(len(frames),2)
                self.assertIsNone(token)
                self.assertIsNone(baseline)
                self.assertNotIn("observe",trace)
                self.assertEqual(trace.count("start"),int(enabled))
                self.assertEqual(trace.count("frame"),2)


class GuestWarningTimingTests(unittest.TestCase):
    def test_observe_brackets_guest_console_counter_without_extra_browser_calls(self):
        count = 4
        calls = []
        class Page:
            def evaluate(self, expression):
                nonlocal count
                calls.append(expression)
                count += 3  # A console event can dispatch during the async read.
                return {"token": "same", "audio": snapshot(),
                        "guestWarningCount": {"before": 99, "after": 99}}
        receipt = diag.observe(Page(), guest_warning_count=lambda: count)
        self.assertEqual(calls, [diag.READ_MONITOR])
        self.assertEqual(receipt["guestWarningCount"], {"before": 4, "after": 7})
        self.assertIsNone(diag.observe(Page()).get("guestWarningCount"))

    def test_distinguish_guest_warnings_from_worklet_starvation(self):
        first = observation(1000, guestWarningCount={"before": 4, "after": 7})
        second = observation(2000, snapshot(rendered=88200),
                             guestWarningCount={"before": 9, "after": 12})
        report = diag.timed_report(first, second)
        self.assertEqual(report["audio"]["starvedOutputMs"], 0)
        self.assertEqual(report["guestWarnings"], {
            "observedDeltaBounds": [2, 8], "definitelyObserved": True,
            "possiblyObserved": True, "exact": False})
        # Guest-side warnings do not establish an audible dropout, and a
        # worklet underrun can occur with no additional guest log marker.
        first = observation(1000, guestWarningCount={"before": 6, "after": 6})
        second = observation(2000, snapshot(rendered=88200, starved=441),
                             guestWarningCount={"before": 6, "after": 6})
        report = diag.timed_report(first, second)
        self.assertEqual(report["audio"]["starvedOutputMs"], 10)
        self.assertEqual(report["guestWarnings"], {
            "observedDeltaBounds": [0, 0], "definitelyObserved": False,
            "possiblyObserved": False, "exact": True})

    def test_missing_invalid_or_reset_warning_counter_is_unavailable(self):
        first = observation(1000, guestWarningCount={"before": 4, "after": 7})
        for bad in (None, {}, {"before": 7, "after": 6},
                    {"before": 6, "after": 8}, {"before": True, "after": 8},
                    {"before": 7, "after": -1}, {"before": 7.0, "after": 8}):
            with self.subTest(bad=bad):
                self.assertIsNone(diag.timed_report(
                    first, observation(2000, guestWarningCount=bad))["guestWarnings"])
        uncertain = diag.timed_report(first, observation(2000,
            guestWarningCount={"before": 7, "after": 7}))["guestWarnings"]
        self.assertFalse(uncertain["definitelyObserved"])
        self.assertTrue(uncertain["possiblyObserved"])

class TimedDiagnosticTests(unittest.TestCase):
    def test_clock_bounds_and_per_device_output_coverage(self):
        first = observation()
        second = observation(2000, snapshot(rendered=66150,starved=441),
                             longTasks={"count":2,"totalMs":155,"maxMs":100})
        result = diag.timed_report(first, second)
        self.assertTrue(result["timingAvailable"])
        self.assertEqual(result["browserElapsedBoundsMs"],[998,1002])
        self.assertEqual(result["hostElapsedBoundsMs"],[990,1010])
        self.assertEqual(result["sampleRoundTripMs"],10)
        self.assertEqual(result["audio"]["devices"][1]["renderedVsElapsedRatio"],.5)
        self.assertEqual(result["audio"]["devices"][1]["renderedMinusElapsedMs"],-500)
        self.assertEqual(result["audio"]["starvedOutputMs"],10)
        self.assertEqual(result["longTasks"],dict(observedCount=1,observedDurationMs=100,cumulativeMaxMs=100))
        self.assertTrue(result["visibleAtBothWithoutObservedChanges"])

    def test_visibility_and_unavailable_long_tasks_are_not_clean_samples(self):
        result = diag.timed_report(observation(),observation(2000, longTasks=None,visibilityChanges=2))
        self.assertFalse(result["visibleAtBothWithoutObservedChanges"])
        self.assertEqual(result["visibilityChanges"],2)
        self.assertIsNone(result["longTasks"])
        self.assertFalse(result["audio"]["allDevicesAdvanced"])
        self.assertEqual(result["audio"]["devices"][1]["renderedVsElapsedRatio"],0)
        self.assertFalse(diag.timed_report(observation(visibility="hidden"),observation(2000))["visibleAtBothWithoutObservedChanges"])

    def test_discontinuous_and_suspended_samples_are_explicit(self):
        first = observation()
        for second in (None, observation(999), observation(2000,token="new"),
                       observation(2000,hostBeforeNs=1), observation(2000,after=float("nan"))):
            with self.subTest(second=second):
                self.assertFalse(diag.timed_report(first,second)["timingAvailable"])
        reset = diag.timed_report(first, observation(2000,snapshot(id=2)))
        self.assertTrue(reset["audio"]["deviceReset"])
        suspended = diag.timed_report(first, observation(2000,dict(snapshot(),state="suspended")))
        self.assertTrue(suspended["timingAvailable"])
        self.assertFalse(suspended["audio"]["available"])

    def test_backend_poll_delta_distinguishes_transient_failure_and_missing_coverage(self):
        def polls(count, running, not_running=0, unavailable=0, **extra):
            return dict({"count":count,"running":running,"notRunning":not_running,
                         "unavailable":unavailable,"lateGaps":0,"invalidClock":0,
                         "maxGapMs":1000,"lastPollMs":1000,"pollPeriodMs":1000,"lateGapMs":2000}, **extra)
        first = observation(1000,backendPolls=polls(1,1))
        second = observation(5000,snapshot(rendered=220500),
                             backendPolls=polls(5,3,1,1,lastPollMs=5000))
        report = diag.timed_report(first,second)
        self.assertTrue(report["audio"]["available"]) # endpoint audio is running
        self.assertEqual(report["backendPolls"]["count"],4)
        self.assertEqual(report["backendPolls"]["notRunning"],1)
        self.assertEqual(report["backendPolls"]["unavailable"],1)
        self.assertTrue(report["backendPolls"]["observedBackendProblem"])
        self.assertFalse(report["backendPolls"]["observationGap"])
        stale = diag.timed_report(first,observation(5000,backendPolls=polls(1,1)))
        self.assertTrue(stale["backendPolls"]["observationGap"])
        late = diag.timed_report(first,observation(5000,backendPolls=polls(2,2,lastPollMs=5000,lateGaps=1,maxGapMs=4000)))
        self.assertTrue(late["backendPolls"]["observationGap"])
        for bad in (None,polls(5,5,1),polls(0,0),polls(2,2,lastPollMs=6000),
                    polls(2,1,0,1,lateGaps=3),polls(2,0,2)):
            self.assertIsNone(diag.timed_report(first,observation(5000,backendPolls=bad))["backendPolls"])

    def test_lifecycle_and_visibility_interruptions_are_explicit_coverage_gaps(self):
        def polls(count, last):
            return dict(count=count, running=count, notRunning=0, unavailable=0,
                        lateGaps=0, invalidClock=0, maxGapMs=1000,
                        lastPollMs=last, pollPeriodMs=1000, lateGapMs=2000)
        def counters(advanced):
            return dict(baseline=1, advanced=advanced, stalled=0,
                        discontinuous=0, unavailable=0)
        first = observation(1000, backendPolls=polls(1,1000),
                            deviceCounterPolls=counters(0),
                            deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0))
        second = observation(4000, snapshot(rendered=176400),
                             backendPolls=polls(4,4000), deviceCounterPolls=counters(3),
                             deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0))
        clean = diag.timed_report(first,second)
        self.assertFalse(clean["foregroundObservationGap"])
        self.assertTrue(clean["deviceCounterPolls"]["allObservedPairsAdvanced"])
        for changed in (dict(second,lifecycleChanges=2),
                        dict(second,lifecycleSuspended=True),
                        dict(second,visibilityChanges=2),
                        dict(second,lifecycleChanges=None),
                        dict(second,lifecycleSuspended=0)):
            with self.subTest(changed=changed):
                result = diag.timed_report(first,changed)
                self.assertTrue(result["timingAvailable"])
                self.assertTrue(result["audio"]["available"])
                self.assertTrue(result["foregroundObservationGap"])
                self.assertTrue(result["backendPolls"]["observationGap"])
                self.assertFalse(result["deviceCounterPolls"]["allObservedPairsAdvanced"])
                self.assertTrue(result["deviceFaultPolls"]["observationGap"])
        self.assertTrue(diag.timed_report(dict(first,lifecycleSuspended=True),
                                         second)["foregroundObservationGap"])
        self.assertTrue(diag.timed_report(dict(first,lifecycleChanges=2),
                                         dict(second,lifecycleChanges=1))["foregroundObservationGap"])
        self.assertEqual(diag.timed_report(first,dict(second,lifecycleChanges=2))["lifecycleChanges"],2)
        self.assertIsNone(diag.timed_report(first,dict(second,lifecycleChanges=None))["lifecycleChanges"])

    def test_executable_page_lifecycle_resets_poll_baseline_and_cleans_up(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null,time=0,audio=first;
const events=new Map(), docEvents=new Map();
globalThis.addEventListener=(n,f)=>events.set(n,f);
globalThis.removeEventListener=(n,f)=>{if(events.get(n)===f)events.delete(n)};
globalThis.document={visibilityState:'visible',
 addEventListener:(n,f)=>docEvents.set(n,f),
 removeEventListener:(n,f)=>{if(docEvents.get(n)===f)docEvents.delete(n)}};
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'),sample=eval('('+read+')'),end=eval('('+stop+')');
const poll=()=>{time+=1000;audio.devices[0].renderedFrames+=44100;timer()};
begin('a');
assert.equal(sample().lifecycleChanges,0);
assert.equal(sample().lifecycleSuspended,false);
docEvents.get('freeze')();
assert.equal(sample().lifecycleSuspended,true);
events.get('pagehide')();
docEvents.get('resume')();
assert.equal(sample().lifecycleSuspended,true); // page still hidden
events.get('pageshow')();
assert.equal(sample().lifecycleSuspended,false);
assert.equal(sample().lifecycleChanges,4);
audio.devices[0].starvedFrames=1;audio.devices[0].starvationEpisodes=1;
poll(); // do not attribute this delta across an unobserved lifecycle break
assert.equal(sample().deviceCounterPolls.baseline,2);
assert.equal(sample().deviceFaultPolls.starvationPairs,0);
poll();assert.equal(sample().deviceCounterPolls.advanced,1);
docEvents.get('visibilitychange')();poll();
assert.equal(sample().deviceCounterPolls.baseline,3);
const stale=events.get('pagehide');
end('a');assert.equal(events.size,0);assert.equal(docEvents.size,0);
stale();assert.equal(sample(),null);
begin('b');assert.equal(sample().lifecycleChanges,0);assert.equal(sample().lifecycleSuspended,false);end('b');
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_counter_poll_report_does_not_hide_intermediate_stall_or_reset(self):
        def backend(count, last):
            return dict(count=count, running=count, notRunning=0, unavailable=0,
                        lateGaps=0, invalidClock=0, maxGapMs=1000,
                        lastPollMs=last, pollPeriodMs=1000, lateGapMs=2000)
        def counters(**kwargs):
            return dict(dict(baseline=1, advanced=0, stalled=0,
                             discontinuous=0, unavailable=0), **kwargs)
        first = observation(1000, backendPolls=backend(1,1000),
                            deviceCounterPolls=counters())
        second = observation(5000,snapshot(rendered=220500),
                             backendPolls=backend(5,5000),
                             deviceCounterPolls=counters(advanced=2, stalled=1, discontinuous=1))
        report = diag.timed_report(first, second)
        self.assertFalse(report["audio"]["deviceReset"])  # endpoints alone appear continuous
        self.assertEqual(report["deviceCounterPolls"]["stalled"],1)
        self.assertEqual(report["deviceCounterPolls"]["discontinuous"],1)
        self.assertTrue(report["deviceCounterPolls"]["observedCounterProblem"])
        self.assertFalse(report["deviceCounterPolls"]["allObservedPairsAdvanced"])
        clean = diag.timed_report(first, dict(second, deviceCounterPolls=counters(advanced=4)))
        self.assertTrue(clean["deviceCounterPolls"]["allObservedPairsAdvanced"])
        missing = diag.timed_report(first, dict(second, deviceCounterPolls=counters(baseline=2, unavailable=3)))
        self.assertTrue(missing["deviceCounterPolls"]["observationGap"])
        self.assertFalse(missing["deviceCounterPolls"]["allObservedPairsAdvanced"])
        for invalid in (None,counters(advanced=5),counters(advanced=3,stalled=True),
                        counters(baseline=0,advanced=5)):
            self.assertIsNone(diag.timed_report(first,dict(second,deviceCounterPolls=invalid))["deviceCounterPolls"])
        # An interval that includes delayed polling cannot claim continuous
        # observations simply because its valid counter pairs all advanced.
        late = dict(second, backendPolls=dict(backend(5,5000),lateGaps=1,maxGapMs=3000),
                    deviceCounterPolls=counters(advanced=4))
        late_report = diag.timed_report(first,late)["deviceCounterPolls"]
        self.assertTrue(late_report["observationGap"])
        self.assertFalse(late_report["allObservedPairsAdvanced"])

    def test_inactive_or_unknown_endpoint_is_not_clean_device_coverage(self):
        def backend(count, last):
            return dict(count=count, running=count, notRunning=0, unavailable=0,
                        lateGaps=0, invalidClock=0, maxGapMs=1000,
                        lastPollMs=last, pollPeriodMs=1000, lateGapMs=2000)
        def counters(advanced):
            return dict(baseline=1, advanced=advanced, stalled=0,
                        discontinuous=0, unavailable=0)
        faults = dict(starvationPairs=0, queueFailurePairs=0)
        first = observation(1000, backendPolls=backend(1,1000),
                            deviceCounterPolls=counters(0), deviceFaultPolls=faults)
        second = observation(4000, snapshot(rendered=176400),
                             backendPolls=backend(4,4000), deviceCounterPolls=counters(3),
                             deviceFaultPolls=faults)
        self.assertTrue(diag.timed_report(first,second)["deviceCounterPolls"]["allObservedPairsAdvanced"])
        # An inactive/unknown endpoint can fall after the final periodic poll.
        # Preserve arithmetic endpoint counters, but not a clean coverage claim.
        for field, value in (("ready",False),("closing",True),("ready",None),
                             ("closing",None),("ready",1),("closing",0)):
            for endpoint in ("start", "end"):
                with self.subTest(field=field,value=value,endpoint=endpoint):
                    bad = snapshot(rendered=44100 if endpoint == "start" else 176400)
                    if value is None:
                        del bad["devices"][0][field]
                    else:
                        bad["devices"][0][field] = value
                    a = dict(first,audio=bad) if endpoint == "start" else first
                    b = dict(second,audio=bad) if endpoint == "end" else second
                    report = diag.timed_report(a,b)
                    self.assertTrue(report["audio"]["available"])
                    self.assertFalse(report["audio"]["deviceReset"])
                    self.assertEqual(report["audio"]["devices"][1]["renderedFrames"],132300)
                    self.assertFalse(report["deviceCounterPolls"]["allObservedPairsAdvanced"])
                    self.assertTrue(report["deviceCounterPolls"]["observationGap"])
                    self.assertTrue(report["deviceFaultPolls"]["observationGap"])
                    self.assertTrue(report["deviceEndpointObservationGap"])
        # A second device with stale readiness must not be hidden by the first.
        a = snapshot()
        b = snapshot(rendered=176400)
        a["devices"].append(dict(a["devices"][0],id=2))
        b["devices"].append(dict(b["devices"][0],id=2,closing=True))
        self.assertTrue(diag.timed_report(dict(first,audio=a),dict(second,audio=b))
                        ["deviceEndpointObservationGap"])
        clean = diag.timed_report(first,second)
        self.assertFalse(clean["deviceEndpointObservationGap"])
        self.assertFalse(clean["deviceFaultPolls"]["observationGap"])

    def test_executable_device_readiness_break_requires_new_baseline(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null,time=1000,audio=first;
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'),sample=eval('('+read+')'),end=eval('('+stop+')');
const poll=()=>{time+=1000;for(const d of audio.devices)d.renderedFrames+=44100;timer()};
begin('a');poll();
assert.equal(sample().deviceCounterPolls.advanced,1);
for (const [field,value] of [['closing',true],['ready',false],['ready',undefined],
                              ['closing',undefined],['ready',1],['closing',0]]) {
  const before=sample().deviceCounterPolls, faults=sample().deviceFaultPolls;
  const device=audio.devices[0]; device[field]=value;
  device.starvedFrames++;device.starvationEpisodes++;device.queueFailures++;
  poll(); // output can advance during a closing or otherwise unqualified state
  assert.equal(sample().deviceCounterPolls.unavailable,before.unavailable+1);
  assert.equal(sample().deviceCounterPolls.advanced,before.advanced);
  assert.deepEqual(sample().deviceFaultPolls,faults);
  device.ready=true;device.closing=false;poll();
  assert.equal(sample().deviceCounterPolls.baseline,before.baseline+1);
  assert.deepEqual(sample().deviceFaultPolls,faults);
  poll();assert.equal(sample().deviceCounterPolls.advanced,before.advanced+1);
}
// All devices are required, including a second, inactive device.
audio.devices.push({...audio.devices[0],id:2,closing:true});
const before=sample().deviceCounterPolls;poll();
assert.equal(sample().deviceCounterPolls.unavailable,before.unavailable+1);
audio.devices[1].closing=false;poll();
assert.equal(sample().deviceCounterPolls.baseline,before.baseline+1);
poll();assert.equal(sample().deviceCounterPolls.advanced,before.advanced+1);
// A manual observation between timer ticks must also break the baseline.
const preManual=sample().deviceCounterPolls, preFaults=sample().deviceFaultPolls;
audio.devices[0].closing=true;
sample();
audio.devices[0].closing=false; audio.devices[0].starvedFrames++;
poll();
assert.equal(sample().deviceCounterPolls.baseline,preManual.baseline+1);
assert.equal(sample().deviceCounterPolls.advanced,preManual.advanced);
assert.deepEqual(sample().deviceFaultPolls,preFaults);
end('a');assert.equal(sample(),null);
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_executable_malformed_input_clock_never_contributes_to_periodic_pairs(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null,time=1000,audio=structuredClone(first);
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'),sample=eval('('+read+')'),end=eval('('+stop+')');
const poll=()=>{time+=1000;audio.devices[0].renderedFrames+=44100;timer()};
begin('clock');poll();
for (const rate of [11025.5, Number.MAX_SAFE_INTEGER+1, null, true, 0, -1, '11025']) {
  const before=sample(), device=audio.devices[0];
  device.inputRate=rate;
  device.starvedFrames++;
  poll();poll();
  const bad=sample();
  assert.equal(bad.deviceCounterPolls.unavailable,before.deviceCounterPolls.unavailable+2);
  assert.equal(bad.deviceCounterPolls.advanced,before.deviceCounterPolls.advanced);
  assert.deepEqual(bad.deviceFaultPolls,before.deviceFaultPolls);
  device.inputRate=11025;poll();
  assert.equal(sample().deviceCounterPolls.baseline,before.deviceCounterPolls.baseline+1);
  poll();assert.equal(sample().deviceCounterPolls.advanced,before.deviceCounterPolls.advanced+1);
}
end('clock');assert.equal(sample(),null);
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_manual_backend_and_counter_breaks_cannot_bridge_timer_pairs(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null,time=1000,audio=structuredClone(first);
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'),sample=eval('('+read+')'),end=eval('('+stop+')');
const poll=()=>{time+=1000;timer()};
for(const interrupt of [
  a=>{a.state='suspended'}, a=>{a.failed=true},
  a=>{a.backend='fallback'}, a=>{a.sampleRate=48000},
  a=>{a.devices[0].inputRate=22050}, a=>{a.devices[0].id=2},
  a=>{a.devices[0].renderedFrames=0}, a=>{a.devices[0].queueFailures=-1},
  a=>{a.devices.push({...a.devices[0]})}
]) {
  audio=structuredClone(first);
  begin('a');
  const before=sample();
  interrupt(audio); sample(); sample();
  audio=structuredClone(first); audio.devices[0].renderedFrames+=44100;
  audio.devices[0].starvedFrames+=10;
  poll();
  const recovered=sample();
  assert.equal(recovered.deviceCounterPolls.baseline,before.deviceCounterPolls.baseline+1);
  assert.equal(recovered.deviceCounterPolls.advanced,before.deviceCounterPolls.advanced);
  assert.deepEqual(recovered.deviceFaultPolls,before.deviceFaultPolls);
  assert.equal(recovered.manualCounterBreaks,1);
  audio.devices[0].renderedFrames+=44100; poll();
  assert.equal(sample().deviceCounterPolls.advanced,1);
  assert.equal(sample().manualCounterBreaks,1);
  end('a');
}
// A manual counter increase can expose a later reset that is invisible
// relative to the older periodic value. It is not a coherent fault pair.
audio=structuredClone(first); begin('b');
audio.devices[0].renderedFrames+=88200; sample();
audio.devices[0].renderedFrames-=44100; audio.devices[0].starvedFrames+=10;
poll();
assert.equal(sample().deviceCounterPolls.discontinuous,1);
assert.equal(sample().deviceCounterPolls.advanced,0);
assert.equal(sample().deviceFaultPolls.starvationPairs,0);
end('b');
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_manual_break_receipt_invalidates_prior_clean_poll_coverage(self):
        def backend(count, last):
            return dict(count=count,running=count,notRunning=0,unavailable=0,
                        lateGaps=0,invalidClock=0,maxGapMs=1000,
                        lastPollMs=last,pollPeriodMs=1000,lateGapMs=2000)
        def counters(advanced):
            return dict(baseline=1, advanced=advanced, stalled=0,
                        discontinuous=0, unavailable=0)
        faults = dict(starvationPairs=0,queueFailurePairs=0)
        a = observation(1000, backendPolls=backend(1,1000),
                        deviceCounterPolls=counters(0), deviceFaultPolls=faults,
                        manualCounterBreaks=0)
        b = observation(4000,snapshot(rendered=176400),
                        backendPolls=backend(4,4000),deviceCounterPolls=counters(3),
                        deviceFaultPolls=faults,manualCounterBreaks=1)
        report = diag.timed_report(a,b)
        self.assertEqual(report["manualCounterBreaks"],1)
        self.assertTrue(report["deviceCounterPolls"]["observationGap"])
        self.assertFalse(report["deviceCounterPolls"]["allObservedPairsAdvanced"])
        self.assertTrue(report["deviceFaultPolls"]["observationGap"])
        self.assertTrue(diag.timed_report(a,dict(b,manualCounterBreaks=0))
                        ["deviceCounterPolls"]["allObservedPairsAdvanced"])
        for invalid in (True,-1,None):
            self.assertIsNone(diag.timed_report(a,dict(b,manualCounterBreaks=invalid))
                              ["manualCounterBreaks"])

    def test_fault_polls_are_retained_when_endpoint_counters_recover(self):
        def counters(baseline=1, advanced=0, stalled=0, discontinuous=0, unavailable=0):
            return dict(baseline=baseline, advanced=advanced, stalled=stalled,
                        discontinuous=discontinuous, unavailable=unavailable)
        def backend(count, last):
            return dict(count=count,running=count,notRunning=0,unavailable=0,
                        lateGaps=0,invalidClock=0,maxGapMs=1000,
                        lastPollMs=last,pollPeriodMs=1000,lateGapMs=2000)
        first = observation(1000, backendPolls=backend(1,1000),
                            deviceCounterPolls=counters(),
                            deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0))
        second = observation(5000,snapshot(rendered=220500),
                             backendPolls=backend(5,5000),
                             deviceCounterPolls=counters(advanced=2,stalled=1,discontinuous=1),
                             deviceFaultPolls=dict(starvationPairs=1,queueFailurePairs=2))
        result = diag.timed_report(first,second)
        self.assertEqual(result["audio"]["starvedOutputMs"],0)
        self.assertEqual(result["audio"]["devices"][1]["queueFailures"],0)
        faults = result["deviceFaultPolls"]
        self.assertEqual(faults["starvationPairs"],1)
        self.assertEqual(faults["queueFailurePairs"],2)
        self.assertTrue(faults["observedStarvation"])
        self.assertTrue(faults["observedQueueFailure"])
        self.assertTrue(faults["observationGap"])  # reset prevents continuous coverage
        clean = dict(second,deviceCounterPolls=counters(advanced=4),
                     deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0))
        clean_result = diag.timed_report(first,clean)["deviceFaultPolls"]
        self.assertFalse(clean_result["observationGap"])
        self.assertFalse(clean_result["observedStarvation"])
        self.assertFalse(clean_result["observedQueueFailure"])
        for bad in (None,dict(starvationPairs=4,queueFailurePairs=0),
                    dict(starvationPairs=True,queueFailurePairs=0),
                    dict(starvationPairs=0,queueFailurePairs=-1)):
            self.assertIsNone(diag.timed_report(first,dict(second,deviceFaultPolls=bad))["deviceFaultPolls"])

    def test_focus_context_is_independent_of_audio_and_missing_receipts_stay_unknown(self):
        def backend(count, last):
            return dict(count=count, running=count, notRunning=0, unavailable=0,
                        lateGaps=0, invalidClock=0, maxGapMs=1000,
                        lastPollMs=last, pollPeriodMs=1000, lateGapMs=2000)
        def counters(advanced):
            return dict(baseline=1, advanced=advanced, stalled=0, discontinuous=0, unavailable=0)
        def bins(focused=(0,0,0), unfocused=(0,0,0), uncertain=(0,0,0)):
            return {k:dict(zip(("pairs","starvationPairs","queueFailurePairs"),v))
                    for k,v in zip(("focused","unfocused","transitionOrUnknown"),(focused,unfocused,uncertain))}
        first = observation(1000, backendPolls=backend(1,1000), deviceCounterPolls=counters(0),
                            deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0),
                            windowFocus=dict(focused=True, events=0, observedChanges=0),
                            deviceFaultFocusPolls=bins())
        last = observation(5000,snapshot(rendered=220500, starved=2),
                           backendPolls=backend(5,5000), deviceCounterPolls=counters(4),
                           deviceFaultPolls=dict(starvationPairs=2,queueFailurePairs=1),
                           windowFocus=dict(focused=True, events=2, observedChanges=2),
                           deviceFaultFocusPolls=bins((1,0,0),(1,1,0),(2,1,1)))
        result = diag.timed_report(first,last)
        self.assertEqual(result["windowFocus"], dict(startFocused=True,endFocused=True,
                         observedEvents=2, observedChanges=2, focusContextGap=True))
        self.assertEqual(result["deviceFaultFocusPolls"]["unfocused"]["starvationPairs"],1)
        self.assertEqual(result["deviceFaultFocusPolls"]["transitionOrUnknown"]["pairs"],2)
        self.assertTrue(result["deviceFaultFocusPolls"]["focusContextGap"])
        # Audio observations remain meaningful even if the window loses focus.
        self.assertTrue(result["audio"]["available"])
        self.assertFalse(result["foregroundObservationGap"])
        self.assertTrue(result["deviceCounterPolls"]["allObservedPairsAdvanced"])
        for bad in (None, bins((2,0,0),(1,1,0),(2,1,1)),
                    bins((1,0,0),(1,2,0),(2,0,1)), bins((1,False,0),(1,1,0),(2,1,1))):
            self.assertIsNone(diag.timed_report(first,dict(last,deviceFaultFocusPolls=bad))
                              ["deviceFaultFocusPolls"])
        for bad in (None, dict(focused=1,events=2,observedChanges=2),
                    dict(focused=True,events=-1,observedChanges=2),
                    dict(focused=True,events=2,observedChanges=True)):
            self.assertIsNone(diag.timed_report(first,dict(last,windowFocus=bad))["windowFocus"])
        self.assertIsNone(diag.timed_report(dict(first,windowFocus=None),last)["windowFocus"])
        self.assertIsNone(diag.timed_report(first,dict(last,deviceFaultFocusPolls=None))
                          ["deviceFaultFocusPolls"])
        stable = dict(last,windowFocus=dict(focused=True,events=0,observedChanges=0),
                      deviceFaultFocusPolls=bins((4,2,1)))
        self.assertFalse(diag.timed_report(first,stable)["windowFocus"]["focusContextGap"])
        self.assertFalse(diag.timed_report(first,stable)["deviceFaultFocusPolls"]["focusContextGap"])
        # A context transition after the last worklet poll is still a gap,
        # even while focus is stable and every sampled counter advanced.
        context = dict(attached=True, state="running", attachments=1, detachments=0,
                       stateEvents=0, nonRunningEvents=0)
        context_break = dict(context,stateEvents=2,nonRunningEvents=1)
        report = diag.timed_report(dict(first,contextEvents=context),
                                   dict(stable,contextEvents=context_break))
        self.assertTrue(report["deviceFaultFocusPolls"]["focusContextGap"])
        self.assertFalse(report["windowFocus"]["focusContextGap"])
        self.assertIsNone(diag.timed_report(first,dict(stable,windowFocus=dict(
            focused=False,events=0,observedChanges=0)))["windowFocus"])

    def test_executable_focus_fault_context_preserves_transition_pairs_and_cleans_up(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null,time=1000,focused=true;
const events=new Map();
globalThis.addEventListener=(n,f)=>events.set(n,f);
globalThis.removeEventListener=(n,f)=>{if(events.get(n)===f)events.delete(n)};
globalThis.document={visibilityState:'visible',hasFocus:()=>focused,addEventListener(){},removeEventListener(){}};
globalThis.setInterval=fn=>{timer=fn;return 42};globalThis.clearInterval=()=>{timer=null};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>first}};
const begin=eval('('+start+')'),sample=eval('('+read+')'),end=eval('('+stop+')');
const d=first.devices[0];
const poll=(starve=false,fail=false)=>{
  time+=1000;d.renderedFrames+=44100;
  if(starve){d.starvedFrames++;d.starvationEpisodes++}
  if(fail)d.queueFailures++;
  timer();
};
begin('focus');
assert.deepEqual(sample().windowFocus,{focused:true,events:0,observedChanges:0});
poll();
focused=false;events.get('blur')();poll(true);
poll(true,true);
focused=true;events.get('focus')();poll(false,true);
// A blur/focus that occurs entirely between sampler ticks is not "focused".
focused=false;events.get('blur')();focused=true;events.get('focus')();poll(true);
// A manual endpoint read of an otherwise unobserved focus change also
// prevents an apparently stable focused pair.
focused=false;sample();focused=true;poll();
poll();
assert.deepEqual(sample().deviceFaultFocusPolls,{
 focused:{pairs:2,starvationPairs:0,queueFailurePairs:0},
 unfocused:{pairs:1,starvationPairs:1,queueFailurePairs:1},
 transitionOrUnknown:{pairs:4,starvationPairs:2,queueFailurePairs:1}
});
assert.equal(sample().windowFocus.events,4);
assert.equal(sample().windowFocus.observedChanges,4);
const before=sample().deviceFaultFocusPolls;
sample();sample();assert.deepEqual(sample().deviceFaultFocusPolls,before);
focused=null;poll(true);assert.equal(sample().deviceFaultFocusPolls.transitionOrUnknown.pairs,5);
assert.equal(sample().windowFocus.focused,null);
const stale=events.get('blur');
end('focus');assert.equal(events.size,0);stale();assert.equal(sample(),null);
begin('fresh');assert.equal(sample().windowFocus.events,0);end('fresh');
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_fault_timing_classifies_coherent_pairs_and_retains_uncertain_coverage(self):
        def backend(count, last, late=0):
            return dict(count=count,running=count,notRunning=0,unavailable=0,
                        lateGaps=late,invalidClock=0,maxGapMs=3000 if late else 1000,
                        lastPollMs=last,pollPeriodMs=1000,lateGapMs=2000)
        def counters(advanced):
            return dict(baseline=1,advanced=advanced,stalled=0,discontinuous=0,unavailable=0)
        def bins(regular=(0,0,0),late=(0,0,0),unknown=(0,0,0)):
            return {name:dict(zip(("pairs","starvationPairs","queueFailurePairs"),values))
                    for name,values in zip(("regular","late","unknown"),(regular,late,unknown))}
        first = observation(1000,backendPolls=backend(1,1000),
                            deviceCounterPolls=counters(0),
                            deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0),
                            deviceFaultTimingPolls=bins())
        second = observation(5300,snapshot(rendered=220500,starved=20),
                             backendPolls=backend(4,5300,1),deviceCounterPolls=counters(3),
                             deviceFaultPolls=dict(starvationPairs=2,queueFailurePairs=2),
                             deviceFaultTimingPolls=bins((1,1,0),(1,1,1),(1,0,1)))
        report = diag.timed_report(first,second)["deviceFaultTimingPolls"]
        self.assertEqual(report["regular"],dict(pairs=1,starvationPairs=1,queueFailurePairs=0))
        self.assertEqual(report["late"],dict(pairs=1,starvationPairs=1,queueFailurePairs=1))
        self.assertEqual(report["unknown"],dict(pairs=1,starvationPairs=0,queueFailurePairs=1))
        self.assertTrue(report["observationGap"])
        # Historical, inconsistent, malformed or regressing receipts cannot
        # be mistaken for zero late/regular starvation.
        for bad in (None, bins((2,1,0),(1,1,1),(1,0,1)),
                    bins((1,2,0),(1,0,1),(1,0,1)),
                    bins((1,1,0),(1,0,1),(1,0,1)),
                    bins((1,True,0),(1,1,1),(1,0,1))):
            self.assertIsNone(diag.timed_report(first,dict(second,deviceFaultTimingPolls=bad))
                              ["deviceFaultTimingPolls"])
        self.assertIsNone(diag.timed_report(dict(first,deviceFaultTimingPolls=None),second)
                          ["deviceFaultTimingPolls"])
        self.assertIsNone(diag.timed_report(first,dict(second,backendPolls=backend(4,5300)))
                          ["deviceFaultTimingPolls"]) # impossible late-bin receipt
        regular = dict(second,backendPolls=backend(4,5300),
                       deviceFaultTimingPolls=bins((3,2,2)))
        self.assertFalse(diag.timed_report(first,regular)["deviceFaultTimingPolls"]["observationGap"])
        self.assertTrue(diag.timed_report(first,dict(regular,lifecycleChanges=1))
                        ["deviceFaultTimingPolls"]["observationGap"])

    def test_executable_fault_timing_distinguishes_late_and_normal_poll_pairs(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null,time=1000,audio=first;
globalThis.setInterval=fn=>{timer=fn;return 42};globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener(){},removeEventListener(){}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'),sample=eval('('+read+')'),end=eval('('+stop+')');
const d=audio.devices[0];
const poll=(t,starve=false,fail=false)=>{
  time=t;d.renderedFrames+=44100;
  if(starve){d.starvedFrames++;d.starvationEpisodes++}
  if(fail)d.queueFailures++;
  timer();
};
begin('a');
poll(2000,true,false);            // normal timer gap, real counter increase
poll(5001,true,true);             // late gap, different fault-bearing pair
poll(5100,false,true);            // too short for normal/late classification
poll(6100,false,false);           // normal, no fault, denominator matters
sample();sample();                // manual reads must never fabricate a pair
const timing=sample().deviceFaultTimingPolls;
assert.deepEqual(timing,{
 regular:{pairs:2,starvationPairs:1,queueFailurePairs:0},
 late:{pairs:1,starvationPairs:1,queueFailurePairs:1},
 unknown:{pairs:1,starvationPairs:0,queueFailurePairs:1}
});
// Reset/replace is not a coherent pair, and cannot erase the measured bins.
d.renderedFrames=1;d.starvedFrames=0;d.starvationEpisodes=0;d.queueFailures=0;
time=7100;timer();
assert.deepEqual(sample().deviceFaultTimingPolls,timing);
poll(8100,false,false);
assert.equal(sample().deviceFaultTimingPolls.regular.pairs,3);
// An invalid timer clock and its next recovery pair retain fault counts
// but cannot pretend the elapsed interval is known.
poll(8000,true,false);
poll(9100,true,false);
assert.deepEqual(sample().deviceFaultTimingPolls.unknown,
 {pairs:3,starvationPairs:2,queueFailurePairs:1});
end('a');
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_executable_fault_polls_survive_reset_and_do_not_double_count(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null, time=0, audio=first;
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'), sample=eval('('+read+')'), end=eval('('+stop+')');
const poll=()=>{time+=1000;timer()};
begin('a');
assert.deepEqual(sample().deviceFaultPolls,{starvationPairs:0,queueFailurePairs:0});
const device=audio.devices[0];
device.renderedFrames+=44100;
device.starvedFrames=8; device.starvationEpisodes=1; device.queueFailures=1;
poll();
assert.deepEqual(sample().deviceFaultPolls,{starvationPairs:1,queueFailurePairs:1});
// The same cumulative fault counters are not a second observation of a delta.
poll(); sample(); sample();
assert.deepEqual(sample().deviceFaultPolls,{starvationPairs:1,queueFailurePairs:1});
// Queue failures may advance even while rendered output has stalled.
device.queueFailures++;
poll();
assert.deepEqual(sample().deviceFaultPolls,{starvationPairs:1,queueFailurePairs:2});
// A reset cannot erase the history, nor manufacture a new counted fault.
device.renderedFrames=10;device.starvedFrames=0;device.starvationEpisodes=0;device.queueFailures=0;
poll();
assert.equal(sample().deviceCounterPolls.discontinuous,1);
device.renderedFrames=220500;
poll();
assert.deepEqual(sample().deviceFaultPolls,{starvationPairs:1,queueFailurePairs:2});
// Reject a whole inconsistent pair, including a fault on a different device.
audio.devices.push({...device,id:2}); poll();
device.renderedFrames+=44100; device.starvedFrames++; device.starvationEpisodes++;
audio.devices[1].renderedFrames=0; poll();
assert.deepEqual(sample().deviceFaultPolls,{starvationPairs:1,queueFailurePairs:2});
// Both devices advancing with new faults still count as one pair, not two.
for(const d of audio.devices){d.renderedFrames+=44100;d.starvedFrames++;d.starvationEpisodes++;d.queueFailures++}
poll();
assert.deepEqual(sample().deviceFaultPolls,{starvationPairs:2,queueFailurePairs:3});
end('a');
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_executable_device_counter_poll_observes_transient_discontinuity(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null, time=0, audio=first;
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'), sample=eval('('+read+')'), end=eval('('+stop+')');
const poll=()=>{time+=1000;timer()};
begin('a');
assert.deepEqual(sample().deviceCounterPolls,{baseline:1,advanced:0,stalled:0,discontinuous:0,unavailable:0});
poll(); // identical counter while the context says running
assert.equal(sample().deviceCounterPolls.stalled,1);
audio.devices[0].renderedFrames=88200;
poll(); // mutate same object, observation must retain a copy
assert.equal(sample().deviceCounterPolls.advanced,1);
audio.devices[0].renderedFrames=10;
poll(); // reset is visible even though context stayed running
assert.equal(sample().deviceCounterPolls.discontinuous,1);
audio.devices[0].renderedFrames=220500;
poll();
assert.equal(sample().deviceCounterPolls.advanced,2);
audio.devices.push({...audio.devices[0]});
poll(); // duplicate device ids rejected, resets baseline
assert.equal(sample().deviceCounterPolls.unavailable,1);
audio.devices.pop();
poll(); // cannot bridge unavailable observation
assert.equal(sample().deviceCounterPolls.baseline,2);
audio.devices[0].inputRate=22050;
poll();
assert.equal(sample().deviceCounterPolls.discontinuous,2);
audio.devices[0].starvedFrames=1; // no rendered advance, impossible interval delta
poll();
assert.equal(sample().deviceCounterPolls.discontinuous,3);
audio.devices[0].renderedFrames+=44100;
poll();
assert.deepEqual(sample().deviceCounterPolls,{baseline:2,advanced:3,stalled:1,discontinuous:3,unavailable:1});
assert.equal(sample().backendPolls.count,10);
audio.devices.push({...audio.devices[0],id:2});
poll(); // device set change is a discontinuity
assert.equal(sample().deviceCounterPolls.discontinuous,4);
audio.devices[0].renderedFrames+=44100;
poll(); // one moving device does not conceal a stalled second device
assert.equal(sample().deviceCounterPolls.stalled,2);
audio.sampleRate=48000;
poll();
assert.equal(sample().deviceCounterPolls.discontinuous,5);
audio.state='suspended';
poll();
assert.equal(sample().deviceCounterPolls.unavailable,2);
audio.state='running';
poll();
assert.equal(sample().deviceCounterPolls.baseline,3);
end('a'); assert.equal(sample(),null);
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_periodic_cadence_keeps_slow_then_burst_evidence(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null, time=1000, audio=first;
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'), sample=eval('('+read+')'), end=eval('('+stop+')');
const poll=(ms,frames)=>{time+=ms;audio.devices[0].renderedFrames+=frames;timer()};
begin('cadence');
const firstReceipt=structuredClone(sample());
poll(1000,1); // nonzero, but almost no observed output over a full second
poll(1000,88199); // catch up: overall two-second endpoint ratio is exactly 1
const secondReceipt=structuredClone(sample());
assert.deepEqual(secondReceipt.deviceCadencePolls,
  {measuredPairs:2,unavailablePairs:0,belowHalfRatePairs:1,aboveOneAndHalfRatePairs:1});
assert.equal(secondReceipt.deviceCounterPolls.advanced,2);
poll(2500,110250); // late interval cannot support cadence evidence
poll(0,1); // no elapsed time
poll(100,4410); // too short for this coarse periodic observation
assert.equal(sample().deviceCadencePolls.unavailablePairs,3);
const lateReceipt=structuredClone(sample());
audio.devices[0].renderedFrames=10;poll(1000,0); // counter reset: no coherent pair
assert.equal(sample().deviceCadencePolls.measuredPairs,2);
end('cadence');
console.log(JSON.stringify([firstReceipt,secondReceipt,lateReceipt]));
"""
        result=subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)
        first, second, late=json.loads(result.stdout)
        for receipt in (first,second,late):
            receipt.update(hostBeforeNs=receipt["before"]*1_000_000,
                           hostAfterNs=receipt["after"]*1_000_000)
        report=diag.timed_report(first,second)
        self.assertEqual(report["audio"]["devices"][1]["renderedVsElapsedRatio"],1)
        self.assertEqual(report["deviceCadencePolls"],{
            "measuredPairs":2,"unavailablePairs":0,"belowHalfRatePairs":1,
            "aboveOneAndHalfRatePairs":1,"observationGap":False})
        missing=diag.timed_report(second,late)["deviceCadencePolls"]
        self.assertEqual(missing,{"measuredPairs":0,"unavailablePairs":3,
            "belowHalfRatePairs":0,"aboveOneAndHalfRatePairs":0,"observationGap":True})
        for invalid in (None, {"measuredPairs":3,"unavailablePairs":0,
                              "belowHalfRatePairs":1,"aboveOneAndHalfRatePairs":1},
                        {"measuredPairs":2,"unavailablePairs":0,
                         "belowHalfRatePairs":3,"aboveOneAndHalfRatePairs":1}):
            self.assertIsNone(diag.timed_report(first,
                dict(second,deviceCadencePolls=invalid))["deviceCadencePolls"])

    def test_periodic_queue_depth_retains_empty_and_low_reserve_between_endpoints(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null, time=1000, audio=first;
globalThis.setInterval=fn=>{timer=fn;return 42};
globalThis.clearInterval=()=>{timer=null};
globalThis.document={visibilityState:'visible',addEventListener:()=>{},removeEventListener:()=>{}};
globalThis.performance={now:()=>time};
globalThis.Module={boxedwineAudio:{snapshot:()=>audio}};
const begin=eval('('+start+')'), sample=eval('('+read+')'), end=eval('('+stop+')');
const device=audio.devices[0];
const poll=(frames)=>{time+=1000;device.renderedFrames+=44100;device.queuedFrames=frames;timer()};
device.queuedFrames=2205; device.queuedMs=0; // conflicting parallel field is NOT used
begin('reserve');
const a=structuredClone(sample());
poll(0);
poll(110); // ~9.98ms at 11025Hz, not 2.49ms at output rate
poll(111); // ~10.07ms: no longer low
poll(2205);
const b=structuredClone(sample());
assert.equal(b.deviceQueuePolls.measuredPolls,5);
assert.equal(b.deviceQueuePolls.emptyPolls,1);
assert.equal(b.deviceQueuePolls.lowReservePolls,2);
poll(-1); // invalid queue bytes must not be interpreted as zero
device.closing=true;poll(0);
device.closing=false;poll(2205);
const c=structuredClone(sample());
end('reserve');
console.log(JSON.stringify([a,b,c]));
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)
        a,b,c=json.loads(result.stdout)
        for receipt in (a,b,c):
            receipt.update(hostBeforeNs=receipt["before"]*1_000_000,
                           hostAfterNs=receipt["after"]*1_000_000)
        report=diag.timed_report(a,b)
        self.assertEqual(report["audio"]["starvedOutputMs"],0)
        for endpoint in report["audio"]["latencyComponentSnapshots"].values():
            self.assertEqual(endpoint["devices"][0]["queuedDurationMs"],200)
        self.assertEqual(report["deviceQueuePolls"],{
            "measuredPolls":4,"unavailablePolls":0,"emptyPolls":1,
            "lowReservePolls":2,"lowReserveThresholdMs":10,"observationGap":False})
        self.assertEqual(diag.timed_report(b,c)["deviceQueuePolls"],{
            "measuredPolls":1,"unavailablePolls":2,"emptyPolls":0,
            "lowReservePolls":0,"lowReserveThresholdMs":10,"observationGap":True})
        for invalid in (None, dict(b["deviceQueuePolls"],emptyPolls=3),
                        dict(b["deviceQueuePolls"],measuredPolls=9),
                        dict(b["deviceQueuePolls"],lowReserveThresholdMs=20)):
            self.assertIsNone(diag.timed_report(a,dict(b,deviceQueuePolls=invalid))["deviceQueuePolls"])

    def test_context_events_survive_running_endpoints_and_reject_missing_coverage(self):
        def context(attached=True, attachments=1, detachments=0, events=0, nonrunning=0, state="running"):
            return dict(attached=attached, attachments=attachments, detachments=detachments,
                        stateEvents=events, nonRunningEvents=nonrunning, state=state)
        first = observation(1000, contextEvents=context())
        second = observation(2000, snapshot(rendered=88200),
                             contextEvents=context(events=2, nonrunning=1))
        report = diag.timed_report(first, second)
        self.assertFalse(report["audio"]["deviceReset"])
        self.assertEqual(report["audio"]["starvedOutputMs"], 0)
        self.assertEqual(report["contextEvents"]["observedStateEvents"], 2)
        self.assertTrue(report["contextEvents"]["observedNonRunningState"])
        self.assertTrue(report["contextEvents"]["observedStateTransition"])
        self.assertFalse(report["contextEvents"]["observationGap"])
        # A transition after the last poll must invalidate the otherwise
        # advancing periodic evidence, without discarding endpoint counts.
        def polls(count, last):
            return dict(count=count,running=count,notRunning=0,unavailable=0,
                        lateGaps=0,invalidClock=0,maxGapMs=1000,lastPollMs=last,
                        pollPeriodMs=1000,lateGapMs=2000)
        def counters(count):
            return dict(baseline=1,advanced=count-1,stalled=0,discontinuous=0,unavailable=0)
        a = dict(first,backendPolls=polls(1,1000),deviceCounterPolls=counters(1),
                 deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0))
        b = dict(second,backendPolls=polls(2,2000),deviceCounterPolls=counters(2),
                 deviceFaultPolls=dict(starvationPairs=0,queueFailurePairs=0))
        report = diag.timed_report(a,b)
        self.assertFalse(report["deviceCounterPolls"]["allObservedPairsAdvanced"])
        self.assertTrue(report["deviceCounterPolls"]["observationGap"])
        self.assertTrue(report["deviceFaultPolls"]["observationGap"])
        clear = diag.timed_report(a,dict(b,contextEvents=context()))
        self.assertTrue(clear["deviceCounterPolls"]["allObservedPairsAdvanced"])
        # An event may be delivered after the context has already recovered.
        report = diag.timed_report(first, dict(second, contextEvents=context(events=1)))
        self.assertTrue(report["contextEvents"]["observedStateTransition"])
        self.assertFalse(report["contextEvents"]["observedNonRunningState"])
        # Replacement or delayed attachment cannot establish coverage of the old context.
        replaced = diag.timed_report(first, dict(second, contextEvents=context(attachments=2, detachments=1)))
        self.assertTrue(replaced["contextEvents"]["observationGap"])
        self.assertTrue(replaced["contextEvents"]["contextChanged"])
        absent = context(attached=False, attachments=0, state=None)
        self.assertTrue(diag.timed_report(dict(first, contextEvents=absent), second)["contextEvents"]["observationGap"])
        self.assertTrue(diag.timed_report(first,dict(second,lifecycleChanges=1))["contextEvents"]["observationGap"])
        for bad in (None, context(events=1,nonrunning=2),context(attachments=0),context(state=None)):
            self.assertIsNone(diag.timed_report(first,dict(second,contextEvents=bad))["contextEvents"])

    def test_executable_context_listener_catches_between_poll_events_and_detaches(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,first}=JSON.parse(readFileSync(0,'utf8'));
let timer=null,time=1000;
class Context {
  constructor(){this.state='running';this.listeners=new Set()}
  addEventListener(type,fn){assert.equal(type,'statechange');this.listeners.add(fn)}
  removeEventListener(type,fn){assert.equal(type,'statechange');this.listeners.delete(fn)}
  transition(state){this.state=state;for(const fn of this.listeners)fn()}
}
globalThis.document={visibilityState:'visible',addEventListener(){},removeEventListener(){}};
globalThis.setInterval=fn=>{timer=fn;return 42};globalThis.clearInterval=()=>{timer=null};
globalThis.performance={now:()=>time};
const a=new Context(),b=new Context();
globalThis.Module={boxedwineAudio:{context:a,snapshot:()=>first}};
const begin=eval('('+start+')'), sample=eval('('+read+')'), end=eval('('+stop+')');
begin('a');
const before=sample();
assert.equal(before.contextEvents.attached,true);
assert.equal(before.contextEvents.attachments,1);
assert.equal(a.listeners.size,1);
// No periodic callback; both endpoint snapshots still report running.
a.transition('suspended');a.transition('running');
const after=sample();
assert.equal(after.backendPolls.count,before.backendPolls.count);
assert.equal(after.contextEvents.stateEvents,2);
assert.equal(after.contextEvents.nonRunningEvents,1);
time+=1000;first.devices[0].renderedFrames+=44100;timer();
assert.equal(sample().deviceCounterPolls.baseline,2); // no counter bridge across event
const stale=[...a.listeners][0];
Module.boxedwineAudio.context=b;
assert.equal(sample().contextEvents.attachments,2);
assert.equal(sample().contextEvents.detachments,1);
assert.equal(a.listeners.size,0);assert.equal(b.listeners.size,1);
stale();assert.equal(sample().contextEvents.stateEvents,2);
b.transition('closed');assert.equal(sample().contextEvents.nonRunningEvents,2);
delete Module.boxedwineAudio.context;
assert.equal(sample().contextEvents.attached,false);
assert.equal(sample().contextEvents.detachments,2);
assert.equal(b.listeners.size,0);
Module.boxedwineAudio.context=a;time+=1000;timer();
assert.equal(sample().contextEvents.attachments,3);
end('a');
assert.equal(a.listeners.size,0);assert.equal(sample(),null);
assert.equal(timer,null);
"""
        result = subprocess.run(["node","--input-type=module","-e",harness],
            input=json.dumps(dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,
                                  stop=diag.STOP_MONITOR,first=snapshot())),
            text=True,capture_output=True)
        self.assertEqual(result.returncode,0,result.stderr)

    def test_executable_browser_observer_lifecycle(self):
        import json
        import subprocess
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {start,read,stop,support}=JSON.parse(readFileSync(0,'utf8'));
let listeners=new Map(), disconnected=0, queued=[], time=10;
let timer=null, lastCallback=null;
globalThis.setInterval=(fn,ms)=>{assert.equal(ms,1000);assert.equal(timer,null);lastCallback=fn;timer=fn;return 42};
globalThis.clearInterval=id=>{assert.equal(id,42);timer=null};
globalThis.document={visibilityState:'visible',
  addEventListener:(n,f)=>listeners.set(n,f),
  removeEventListener:(n,f)=>{if(listeners.get(n)===f)listeners.delete(n);}};
globalThis.performance={now:()=>++time};
globalThis.Module={boxedwineAudio:{snapshot:()=>({backend:'audio-worklet',state:'running'})}};
globalThis.PerformanceObserver=class{
  static supportedEntryTypes=support?['longtask']:[];
  constructor(cb){this.cb=cb}
  observe(){}
  takeRecords(){const result=queued;queued=[];return result}
  disconnect(){disconnected++}
};
const begin=eval('('+start+')'), sample=eval('('+read+')'), end=eval('('+stop+')');
begin('a'); assert.throws(()=>begin('b'),/already active/);
assert.deepEqual(sample().audio,{backend:'audio-worklet',state:'running'});
assert.equal(sample().backendPolls.count,1); // manual snapshots do not increment poll counts
assert.equal(sample().backendPolls.running,1);
time+=1000; Module.boxedwineAudio.snapshot=()=>({backend:'audio-worklet',state:'suspended'});timer();
time+=3000; Module.boxedwineAudio.snapshot=()=>{throw Error('unavailable')};timer();
time+=1000; Module.boxedwineAudio.snapshot=()=>({backend:'audio-worklet',state:'running'});timer();
const p=sample().backendPolls;
assert.equal(p.count,4);assert.equal(p.running,2);assert.equal(p.notRunning,1);
assert.equal(p.unavailable,1);assert.equal(p.lateGaps,1);assert.equal(p.maxGapMs,3001);
assert.equal(sample().longTasks?.count??null,support?0:null);
queued=[{duration:85},{duration:70}];
document.visibilityState='hidden'; listeners.get('visibilitychange')();
document.visibilityState='visible'; listeners.get('visibilitychange')();
const s=sample(); assert.equal(s.visibilityChanges,2);
assert.deepEqual(s.longTasks,support?{count:2,totalMs:155,maxMs:85}:null);
assert.deepEqual(sample().longTasks,s.longTasks); // drained records are not counted twice
Module.boxedwineAudio.snapshot=()=>{throw Error('unavailable')};
assert.equal(sample().audio,null); assert.equal(sample().audioSnapshotFailed,true);
end('wrong'); assert.notEqual(sample(),null);
end('a'); assert.equal(sample(),null); assert.equal(listeners.size,0); assert.equal(timer,null);
lastCallback(); // stale queued timer is inert
assert.equal(disconnected,support?1:0);
begin('new'); assert.equal(sample().visibilityChanges,0); assert.equal(sample().backendPolls.count,1); end('new');
"""
        for support in (True, False):
            subprocess.run(["node","--input-type=module","-e",harness],input=json.dumps(
                dict(start=diag.START_MONITOR,read=diag.READ_MONITOR,stop=diag.STOP_MONITOR,support=support)),
                text=True,check=True,capture_output=True)


@unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_AUDIO_FIXTURE"),
                     "optional synthetic Chromium qualification")
class AudioBrowserFixture(unittest.TestCase):
    def test_browser_console_warning_receipt_distinct_from_numeric_output(self):
        # Real console delivery and observer lifecycle; synthetic log marker
        # and numeric counters only, no audio, runtime, or game files.
        from playwright.sync_api import sync_playwright
        gameplay_spec = importlib.util.spec_from_file_location(
            "gameplay_warning_fixture",
            Path(__file__).parent / "browser/colditz-private-gameplay-probe.py")
        gameplay = importlib.util.module_from_spec(gameplay_spec)
        gameplay_spec.loader.exec_module(gameplay)
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                evidence = gameplay.SessionEvidence()
                page.on("console", evidence.console)
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                }""", snapshot())
                token = diag.start_monitor(page)
                try:
                    warning_count = lambda: evidence.markers["starving for"]
                    first = diag.observe(page, guest_warning_count=warning_count)
                    with page.expect_console_message() as _:
                        page.evaluate("""sample => {
                            window.testAudio=sample;
                            console.log('synthetic fixture starving for a buffer');
                        }""", snapshot(rendered=88200))
                    page.wait_for_timeout(25)
                    second = diag.observe(page, guest_warning_count=warning_count)
                    report = diag.timed_report(first, second)
                    self.assertEqual(report["guestWarnings"]["observedDeltaBounds"], [1, 1])
                    self.assertEqual(report["audio"]["starvedOutputMs"], 0)
                    self.assertTrue(report["guestWarnings"]["definitelyObserved"])
                finally:
                    diag.stop_monitor(page, token)
            finally:
                browser.close()

    def test_native_audio_context_latency_estimates_and_synthetic_queue_are_separate(self):
        # A real browser AudioContext with no audio sources or PCM. The
        # queue and output counters below are synthetic, as no pinned guest
        # runtime is required or accepted by this browser-only fixture.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                page.set_content("<button>Activate context</button>")
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    document.querySelector('button').addEventListener('click', async () => {
                        window.testContext=new AudioContext();
                        window.Module={boxedwineAudio:{context:testContext,
                            snapshot:()=>({...testAudio,state:testContext.state,
                                sampleRate:testContext.sampleRate,
                                baseLatencyMs:testContext.baseLatency*1000,
                                outputLatencyMs:testContext.outputLatency*1000})}};
                        await testContext.resume();
                    });
                }""", snapshot())
                page.get_by_role("button").click()
                page.wait_for_function("window.testContext?.state === 'running'")
                token = diag.start_monitor(page)
                try:
                    page.evaluate("""() => Object.assign(testAudio.devices[0],
                        {ready:true,closing:false,queuedFrames:2425,
                         queuedMs:150,targetQueueMs:30,maxQueuedMs:249.89})""")
                    first = diag.observe(page)
                    page.wait_for_timeout(40)
                    page.evaluate("""() => {
                        testAudio.devices[0].queuedFrames=1102;
                        testAudio.devices[0].renderedFrames+=44100;
                    }""")
                    second = diag.observe(page)
                    endpoints = diag.timed_report(first, second)["audio"]["latencyComponentSnapshots"]
                    self.assertEqual(endpoints["start"]["devices"][0]["queuedDurationMs"],219.955)
                    self.assertEqual(endpoints["end"]["devices"][0]["queuedDurationMs"],99.955)
                    import math
                    for label, receipt in (("start",first),("end",second)):
                        for field, browser_field in (("browserBaseLatencyMs","baseLatencyMs"),
                                                     ("browserOutputLatencyMs","outputLatencyMs")):
                            value = receipt["audio"].get(browser_field)
                            expected = value if (type(value) in (int,float) and
                                                 math.isfinite(value) and value >= 0) else None
                            self.assertEqual(endpoints[label][field], expected)
                    self.assertNotIn("totalLatencyMs", endpoints)
                finally:
                    diag.stop_monitor(page,token)
                    page.evaluate("testContext.close()")
            finally:
                browser.close()

    def test_real_audio_context_state_events_detect_suspend_and_resume(self):
        # Actual Chromium AudioContext lifecycle, with no source nodes, audio
        # recording, game or physical listening. Numeric counters are synthetic.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                page.set_content("<button>Activate context</button>")
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    document.querySelector('button').addEventListener('click', async () => {
                        window.testContext = new AudioContext();
                        window.Module={boxedwineAudio:{context:testContext,
                            snapshot:()=>({...testAudio,state:testContext.state})}};
                        await testContext.resume();
                    });
                }""", snapshot())
                page.get_by_role("button").click()
                page.wait_for_function("window.testContext?.state === 'running'")
                token = diag.start_monitor(page)
                try:
                    first = diag.observe(page)
                    self.assertTrue(first["contextEvents"]["attached"])
                    page.evaluate("async () => {await testContext.suspend()}")
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().contextEvents.nonRunningEvents > n",
                        arg=first["contextEvents"]["nonRunningEvents"])
                    page.evaluate("async () => {await testContext.resume(); testAudio.devices[0].renderedFrames += 44100}")
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().contextEvents.stateEvents >= n+2",
                        arg=first["contextEvents"]["stateEvents"])
                    second = diag.observe(page)
                    report = diag.timed_report(first, second)
                    self.assertEqual(first["audio"]["state"], "running")
                    self.assertEqual(second["audio"]["state"], "running")
                    self.assertTrue(report["contextEvents"]["observedNonRunningState"])
                    self.assertTrue(report["contextEvents"]["observedStateTransition"])
                    self.assertGreaterEqual(report["contextEvents"]["observedStateEvents"],2)
                    self.assertEqual(report["audio"]["starvedOutputMs"],0)
                finally:
                    diag.stop_monitor(page,token)
                    page.evaluate("testContext.close()")
                self.assertIsNone(page.evaluate(diag.READ_MONITOR))
            finally:
                browser.close()

    def test_native_focus_events_contextualise_fault_without_hiding_counter_delta(self):
        # Actual browser listeners/timer with a controlled synthetic focus
        # handoff and numeric audio counter fixture, not hardware acceptance.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                    window.testFocused=true;
                    document.hasFocus=()=>testFocused;
                }""",snapshot())
                token = diag.start_monitor(page)
                try:
                    before = diag.observe(page)
                    page.evaluate("""() => {
                        window.testFocused=false;
                        window.dispatchEvent(new Event('blur'));
                        window.testFocused=true;
                        window.dispatchEvent(new Event('focus'));
                        testAudio.devices[0].renderedFrames+=44100;
                        testAudio.devices[0].starvedFrames++;
                        testAudio.devices[0].starvationEpisodes++;
                    }""")
                    page.wait_for_function("""() =>
                        ccgPrivateAudioObservation.sample().deviceFaultFocusPolls
                          .transitionOrUnknown.starvationPairs >= 1""")
                    after = diag.observe(page)
                    report = diag.timed_report(before,after)
                    self.assertGreaterEqual(report["windowFocus"]["observedEvents"],2)
                    self.assertTrue(report["windowFocus"]["focusContextGap"])
                    self.assertGreaterEqual(report["deviceFaultFocusPolls"]
                                            ["transitionOrUnknown"]["starvationPairs"],1)
                    self.assertTrue(report["audio"]["available"])
                    self.assertEqual(report["audio"]["devices"][1]["starvedFrames"],1)
                finally:
                    diag.stop_monitor(page,token)
                self.assertIsNone(page.evaluate(diag.READ_MONITOR))
            finally:
                browser.close()

    def test_actual_browser_lifecycle_break_does_not_look_like_clean_audio_coverage(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                }""",snapshot())
                token = diag.start_monitor(page)
                try:
                    before = diag.observe(page)
                    page.evaluate("""sample => {
                        document.dispatchEvent(new Event('freeze'));
                        window.dispatchEvent(new Event('pagehide'));
                        document.dispatchEvent(new Event('resume'));
                        window.dispatchEvent(new Event('pageshow'));
                        window.testAudio=sample;
                    }""",snapshot(rendered=88200))
                    page.wait_for_function("() => ccgPrivateAudioObservation.sample().backendPolls.count >= 2")
                    after = diag.observe(page)
                    report = diag.timed_report(before,after)
                    self.assertEqual(report["lifecycleChanges"],4)
                    self.assertTrue(report["foregroundObservationGap"])
                    self.assertTrue(report["backendPolls"]["observationGap"])
                    self.assertEqual(report["deviceCounterPolls"]["baseline"],1)
                    self.assertFalse(report["deviceCounterPolls"]["allObservedPairsAdvanced"])
                    self.assertTrue(report["audio"]["available"])
                    page.evaluate("() => {testAudio.devices[0].renderedFrames += 44100}")
                    page.wait_for_function("() => ccgPrivateAudioObservation.sample().deviceCounterPolls.advanced >= 1")
                    stable = diag.timed_report(after,diag.observe(page))
                    self.assertFalse(stable["foregroundObservationGap"])
                    self.assertTrue(stable["deviceCounterPolls"]["allObservedPairsAdvanced"])
                finally:
                    diag.stop_monitor(page,token)
                self.assertIsNone(page.evaluate(diag.READ_MONITOR))
            finally:
                browser.close()

    def test_actual_browser_long_task_observation(self):
        # Real PerformanceObserver and scheduler; synthetic numeric runtime
        # snapshot only, no audio playback, hardware, game or guest.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                # A real navigated document, entirely fulfilled by Playwright.
                # DevTools evaluate tasks on about:blank are not a reliable
                # positive control for the Long Tasks reporting API.
                url = "http://127.0.0.1:17384/audio-fixture"
                page.route("**/*", lambda route: route.fulfill(
                    status=200, content_type="text/html",
                    body="<main>Private diagnostics test</main>")
                    if route.request.url == url else route.abort())
                page.goto(url)
                page.evaluate("""sample => {
                  window.testAudio=sample;
                  window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                }""", snapshot())
                token = diag.start_monitor(page)
                try:
                    before = diag.observe(page)
                    self.assertIsNotNone(before["longTasks"])
                    # Intentionally occupy a real browser timer task, not the
                    # DevTools script evaluation task. Wait for the task and
                    # asynchronous Long Tasks delivery, without relaxing the
                    # positive assertion or retrying the workload.
                    page.evaluate("""sample => {
                      setTimeout(() => {
                        const until=performance.now()+85;
                        while(performance.now()<until) {}
                        window.testAudio=sample;
                      }, 0);
                    }""", snapshot(rendered=44110,starved=10))
                    page.wait_for_function("testAudio.devices[0].renderedFrames === 44110", timeout=5000)
                    page.wait_for_function(
                        "count => ccgPrivateAudioObservation.sample().longTasks.count > count",
                        arg=before["longTasks"]["count"], timeout=5000)
                    after = diag.observe(page)
                    result = diag.timed_report(before,after)
                    self.assertTrue(result["timingAvailable"])
                    self.assertGreaterEqual(result["longTasks"]["observedCount"],1)
                    self.assertGreaterEqual(result["longTasks"]["observedDurationMs"],50)
                    self.assertEqual(result["audio"]["devices"][1]["renderedFrames"],10)
                    self.assertEqual(result["audio"]["devices"][1]["starvedFrames"],10)
                finally:
                    diag.stop_monitor(page,token)
                self.assertIsNone(page.evaluate(diag.READ_MONITOR))
            finally:
                browser.close()


    def test_actual_browser_detects_intermediate_backend_interruption(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                url = "http://127.0.0.1:17384/backend-fixture"
                page.route("**/*", lambda route: route.fulfill(status=200,
                           content_type="text/html",body="<main>Numeric backend fixture</main>")
                           if route.request.url == url else route.abort())
                page.goto(url)
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                }""",snapshot())
                token = diag.start_monitor(page)
                try:
                    before = diag.observe(page)
                    page.evaluate("() => {testAudio.state='suspended'}")
                    page.wait_for_function("() => ccgPrivateAudioObservation.sample().backendPolls.notRunning >= 1",timeout=5000)
                    page.evaluate("sample => {window.testAudio=sample}",snapshot(rendered=88200))
                    page.wait_for_function("() => ccgPrivateAudioObservation.sample().backendPolls.running >= 2",timeout=5000)
                    result = diag.timed_report(before,diag.observe(page))
                    self.assertTrue(result["audio"]["available"])
                    self.assertTrue(result["backendPolls"]["observedBackendProblem"])
                    self.assertGreaterEqual(result["backendPolls"]["notRunning"],1)
                    self.assertGreaterEqual(result["backendPolls"]["running"],1)
                finally:
                    diag.stop_monitor(page,token)
                self.assertIsNone(page.evaluate(diag.READ_MONITOR))
            finally:
                browser.close()

    def test_native_manual_backend_break_before_periodic_poll(self):
        # Native Chromium timer; synthetic numeric backend, no game or PCM.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                }""",snapshot())
                token = diag.start_monitor(page)
                try:
                    before = diag.observe(page)
                    # Same task: the periodic timer cannot observe the
                    # failed state before it returns to running.
                    page.evaluate("""() => {
                        testAudio.failed=true;
                        ccgPrivateAudioObservation.sample();
                        testAudio.failed=false;
                        testAudio.devices[0].renderedFrames+=44100;
                        testAudio.devices[0].starvedFrames+=10;
                    }""")
                    page.wait_for_function("n => ccgPrivateAudioObservation.sample().backendPolls.count > n",
                                           arg=before["backendPolls"]["count"])
                    after = diag.observe(page)
                    report = diag.timed_report(before,after)
                    self.assertEqual(report["deviceCounterPolls"]["baseline"],1)
                    self.assertFalse(report["deviceCounterPolls"]["allObservedPairsAdvanced"])
                    self.assertEqual(report["deviceFaultPolls"]["starvationPairs"],0)
                    self.assertEqual(after["manualCounterBreaks"],1)
                    # The endpoint starved frame delta is still available.
                    self.assertEqual(report["audio"]["devices"][1]["starvedFrames"],10)
                finally:
                    diag.stop_monitor(page,token)
            finally:
                browser.close()

    def test_actual_browser_observes_closing_device_despite_advancing_counters(self):
        # Native browser timers with synthetic counters and readiness only.
        # No guest playback or physical audio claim.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                }""", snapshot())
                token = diag.start_monitor(page)
                try:
                    first = diag.observe(page)
                    page.evaluate("""() => {
                        testAudio.devices[0].closing=true;
                        testAudio.devices[0].renderedFrames+=44100;
                        testAudio.devices[0].starvedFrames+=1;
                    }""")
                    # Wait for the next actual poll, not an unavailable-counter
                    # condition that would merely timeout on the old source.
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().backendPolls.count > n",
                        arg=first["backendPolls"]["count"],timeout=5000)
                    closing = diag.observe(page)
                    self.assertGreater(closing["deviceCounterPolls"]["unavailable"],
                                       first["deviceCounterPolls"]["unavailable"])
                    self.assertEqual(closing["deviceFaultPolls"],first["deviceFaultPolls"])
                    self.assertTrue(diag.timed_report(first,closing)["deviceEndpointObservationGap"])
                    page.evaluate("""() => {
                        testAudio.devices[0].closing=false;
                        testAudio.devices[0].renderedFrames+=44100;
                    }""")
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().backendPolls.count > n",
                        arg=closing["backendPolls"]["count"],timeout=5000)
                    recovered = diag.observe(page)
                    self.assertGreater(recovered["deviceCounterPolls"]["baseline"],
                                       closing["deviceCounterPolls"]["baseline"])
                    page.evaluate("() => testAudio.devices[0].renderedFrames+=44100")
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().deviceCounterPolls.advanced > n",
                        arg=recovered["deviceCounterPolls"]["advanced"],timeout=5000)
                    final = diag.observe(page)
                    report = diag.timed_report(first,final)
                    self.assertTrue(report["audio"]["available"])
                    self.assertFalse(report["deviceEndpointObservationGap"])
                    self.assertTrue(report["deviceCounterPolls"]["observationGap"])
                    self.assertFalse(report["deviceCounterPolls"]["allObservedPairsAdvanced"])
                    self.assertEqual(report["deviceFaultPolls"]["starvationPairs"],0)
                finally:
                    diag.stop_monitor(page,token)
                self.assertIsNone(page.evaluate(diag.READ_MONITOR))
            finally:
                browser.close()

    def test_native_cadence_detects_slow_then_catch_up(self):
        # Real Chromium timer; only synthetic numeric worklet counters.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser=launch_native_chromium(pw)
            try:
                page=browser.new_page()
                page.set_content("<main>Private cadence fixture</main>")
                page.evaluate("""initial => {
                    window.testAudio=initial;
                    window.Module={boxedwineAudio:{snapshot:()=>testAudio}};
                }""",snapshot())
                page.evaluate("() => testAudio.devices[0].queuedFrames=2205")
                token=diag.start_monitor(page)
                try:
                    before=diag.observe(page)
                    page.evaluate("() => {testAudio.devices[0].renderedFrames += 1; testAudio.devices[0].queuedFrames=0}")
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().deviceCounterPolls.advanced > n",
                        arg=before["deviceCounterPolls"]["advanced"],timeout=5000)
                    slow=diag.observe(page)
                    self.assertEqual(slow["deviceCadencePolls"]["belowHalfRatePairs"],1)
                    page.evaluate("() => {testAudio.devices[0].renderedFrames += 132300; testAudio.devices[0].queuedFrames=2205}")
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().deviceCounterPolls.advanced > n",
                        arg=slow["deviceCounterPolls"]["advanced"],timeout=5000)
                    report=diag.timed_report(before,diag.observe(page))
                    self.assertEqual(report["deviceCadencePolls"]["measuredPairs"],2)
                    self.assertEqual(report["deviceCadencePolls"]["belowHalfRatePairs"],1)
                    self.assertEqual(report["deviceCadencePolls"]["aboveOneAndHalfRatePairs"],1)
                    self.assertEqual(report["deviceQueuePolls"]["measuredPolls"],2)
                    self.assertEqual(report["deviceQueuePolls"]["emptyPolls"],1)
                    self.assertEqual(report["deviceQueuePolls"]["lowReservePolls"],1)
                    self.assertEqual(report["deviceCounterPolls"]["stalled"],0)
                    self.assertEqual(report["audio"]["starvedOutputMs"],0)
                finally:
                    diag.stop_monitor(page,token)
            finally:
                browser.close()

    def test_actual_browser_observes_stalled_then_reset_output_counters(self):
        # Native scheduler with synthetic numeric snapshots, not PCM playback.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                url = "http://127.0.0.1:17384/device-counter-fixture"
                page.route("**/*", lambda route: route.fulfill(
                    status=200, content_type="text/html",
                    body="<main>Device counter fixture</main>")
                    if route.request.url == url else route.abort())
                page.goto(url)
                page.evaluate("""sample => {
                    window.testAudio=sample;
                    window.resetSeen=false;
                    window.Module={boxedwineAudio:{snapshot:()=>{
                        if (testAudio.devices[0].renderedFrames===10) window.resetSeen=true;
                        return testAudio;
                    }}};
                }""", snapshot())
                token = diag.start_monitor(page)
                try:
                    before = diag.observe(page)
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().deviceCounterPolls.stalled > n",
                        arg=before["deviceCounterPolls"]["stalled"], timeout=5000)
                    # The fault is visible at a periodic observation, but a
                    # subsequent reset/catch-up hides it in endpoint deltas.
                    fault = snapshot(rendered=88200,starved=240,episodes=1)
                    fault["devices"][0]["queueFailures"] = 1
                    page.evaluate("sample => {window.testAudio=sample}", fault)
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().deviceFaultPolls.starvationPairs > n",
                        arg=before["deviceFaultPolls"]["starvationPairs"],timeout=5000)
                    page.evaluate("sample => {window.testAudio=sample}", snapshot(rendered=10))
                    # Wait for the native timer's snapshot without manually
                    # sampling the reset itself: manual reads now deliberately
                    # invalidate the previous periodic baseline.
                    page.wait_for_function("() => window.resetSeen", timeout=5000)
                    after_reset = diag.observe(page)
                    self.assertGreater(after_reset["deviceCounterPolls"]["discontinuous"],
                                       before["deviceCounterPolls"]["discontinuous"])
                    page.evaluate("sample => {window.testAudio=sample}", snapshot(rendered=220500))
                    page.wait_for_function(
                        "n => ccgPrivateAudioObservation.sample().deviceCounterPolls.advanced > n",
                        arg=after_reset["deviceCounterPolls"]["advanced"], timeout=5000)
                    result = diag.timed_report(before, diag.observe(page))
                    self.assertTrue(result["audio"]["available"])
                    self.assertFalse(result["audio"]["deviceReset"])
                    self.assertFalse(result["backendPolls"]["observedBackendProblem"])
                    self.assertTrue(result["deviceCounterPolls"]["observedCounterProblem"])
                    self.assertGreaterEqual(result["deviceCounterPolls"]["stalled"],1)
                    self.assertGreaterEqual(result["deviceCounterPolls"]["discontinuous"],1)
                    self.assertGreaterEqual(result["deviceCounterPolls"]["advanced"],1)
                    self.assertFalse(result["deviceCounterPolls"]["allObservedPairsAdvanced"])
                    self.assertEqual(result["audio"]["starvedOutputMs"],0)
                    self.assertEqual(result["audio"]["devices"][1]["queueFailures"],0)
                    self.assertEqual(result["deviceFaultPolls"]["starvationPairs"],1)
                    self.assertEqual(result["deviceFaultPolls"]["queueFailurePairs"],1)
                    self.assertTrue(result["deviceFaultPolls"]["observedStarvation"])
                    self.assertTrue(result["deviceFaultPolls"]["observedQueueFailure"])
                    self.assertTrue(result["deviceFaultPolls"]["observationGap"])
                finally:
                    diag.stop_monitor(page,token)
                self.assertIsNone(page.evaluate(diag.READ_MONITOR))
            finally:
                browser.close()
