import importlib.util
import os
from pathlib import Path
import unittest
spec = importlib.util.spec_from_file_location("diag", Path(__file__).parent / "browser/colditz_audio_diagnostics.py")
diag = importlib.util.module_from_spec(spec)
spec.loader.exec_module(diag)


def snapshot(rendered=44100, starved=0, episodes=0, id=1):
    return {"backend":"audio-worklet", "state":"running", "failed":False, "sampleRate":44100,
            "devices":[{"id":id, "inputRate":11025, "renderedFrames":rendered, "starvedFrames":starved,
                        "starvationEpisodes":episodes, "nonzeroSamples":400, "queueFailures":0}]}


class AudioDiagnosticTests(unittest.TestCase):
    def test_output_clock_not_input_clock(self):
        summary = diag.summarise(snapshot(rendered=26040576, starved=3396, episodes=7))
        d = summary["devices"][0]
        self.assertEqual(d["starvedOutputMs"], 77.007)
        self.assertAlmostEqual(d["renderedSeconds"], 590.489, places=2)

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
                 "longTasks":{"count":1,"totalMs":55,"maxMs":55},
                 "audio":snapshot() if audio is None else audio}, **kwargs)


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
    def test_actual_browser_long_task_observation(self):
        # Real PerformanceObserver and scheduler; synthetic numeric runtime
        # snapshot only, no audio playback, hardware, game or guest.
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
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
            browser = pw.chromium.launch(headless=True)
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
