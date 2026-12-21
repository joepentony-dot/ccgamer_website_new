"""Executable synthetic regressions for private browser scheduling evidence."""
import importlib.util
import json
from pathlib import Path
import subprocess
import os
import threading
import unittest

SPEC = importlib.util.spec_from_file_location(
    "probe", Path(__file__).resolve().parent / "browser/colditz-private-performance-probe.py")
PROBE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROBE)

GAMEPLAY_SPEC = importlib.util.spec_from_file_location(
    "gameplay_probe", Path(__file__).resolve().parent / "browser/colditz-private-gameplay-probe.py")
GAMEPLAY = importlib.util.module_from_spec(GAMEPLAY_SPEC)
GAMEPLAY_SPEC.loader.exec_module(GAMEPLAY)


class ManualOperatorWait(unittest.TestCase):
    def test_wait_pumps_on_owner_thread_and_preserves_explicit_input(self):
        owner = threading.get_ident()
        ready, completed = threading.Event(), threading.Event()
        calls = []

        class Page:
            def is_closed(self):
                self.assert_owner()
                return False

            def assert_owner(self):
                if threading.get_ident() != owner:
                    raise AssertionError("Browser access left the owning thread")

            def wait_for_timeout(self, milliseconds):
                self.assert_owner()
                calls.append(milliseconds)
                ready.set()
                completed.wait(0.1)

        def reader(prompt):
            try:
                self.assertNotEqual(threading.get_ident(), owner)
                self.assertEqual(prompt, "explicit checkpoint prompt")
                self.assertTrue(ready.wait(2), "No browser dispatcher pump during operator wait")
                return "  private-next.sav  "
            finally:
                completed.set()

        self.assertEqual(GAMEPLAY.wait_for_operator(Page(), "explicit checkpoint prompt", reader),
                         "  private-next.sav  ")
        self.assertTrue(calls)
        self.assertTrue(all(value == 100 for value in calls))

    def test_stdin_failure_is_not_an_operator_confirmation(self):
        attempted = threading.Event()

        class Page:
            def is_closed(self):
                return False

            def wait_for_timeout(self, _):
                attempted.wait(0.1)

        def reader(_):
            attempted.set()
            raise EOFError("No operator input")

        with self.assertRaisesRegex(EOFError, "No operator input"):
            GAMEPLAY.wait_for_operator(Page(), "prompt", reader)

    def test_page_closed_does_not_approve_a_pending_command(self):
        released = threading.Event()

        class Page:
            closed = False

            def is_closed(self):
                return self.closed

            def wait_for_timeout(self, _):
                self.closed = True
                released.set()

        def reader(_):
            released.wait(1)
            return ""  # Even a concurrent Enter must not approve a closed page.

        with self.assertRaisesRegex(RuntimeError, "page closed"):
            GAMEPLAY.wait_for_operator(Page(), "prompt", reader)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_dispatcher_services_routes_during_manual_wait(self):
        from playwright.sync_api import sync_playwright
        origin = "http://127.0.0.1:9876"
        observed = []
        finished, waiting = threading.Event(), threading.Event()
        owner = threading.get_ident()
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            try:
                page = browser.new_page()
                def guard(route):
                    self.assertEqual(threading.get_ident(), owner)
                    url = route.request.url
                    if url == origin + "/":
                        route.fulfill(content_type="text/html", body='<title>synthetic dispatcher</title><link rel=icon href="data:,">')
                        return
                    self.assertTrue(waiting.is_set(), "Route must run during the simulated operator wait")
                    if GAMEPLAY.request_allowed(url, route.request.method, origin, True):
                        observed.append(("allow", url))
                        route.fulfill(content_type="text/plain", body="local-only synthetic fixture")
                    else:
                        observed.append(("deny", url))
                        route.abort()
                    if len(observed) == 2:
                        finished.set()
                page.route("**/*", guard)
                page.goto(origin + "/")
                # A normal browser timer initiates requests after the terminal
                # wait starts. Both are intercepted, no actual network used.
                page.evaluate("""() => {
                  setTimeout(async () => {
                    const ok = await fetch('/probe').then(response => response.text());
                    const denied = await fetch('/ccg-colditz-private.zip').then(() => false, () => true);
                    window.fixtureResult = {ok, denied};
                  }, 250);
                }""")
                def reader(_):
                    waiting.set()
                    self.assertTrue(finished.wait(5), "Browser events stalled during terminal wait")
                    return "continue"
                self.assertEqual(GAMEPLAY.wait_for_operator(page, "synthetic prompt", reader), "continue")
                page.wait_for_function("window.fixtureResult !== undefined")
                self.assertEqual(page.evaluate("window.fixtureResult"), {
                    "ok": "local-only synthetic fixture", "denied": True})
                self.assertEqual(observed, [("allow", origin + "/probe"),
                                           ("deny", origin + "/ccg-colditz-private.zip")])
            finally:
                browser.close()

class PrivateSessionEvidence(unittest.TestCase):
    def test_only_known_marker_counts_are_retained(self):
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        for _ in range(1000):
            evidence.console(SimpleNamespace(text="private text starving for"))
        evidence.console(SimpleNamespace(text="Showing Window Colditz Escape 1.3.144"))
        self.assertEqual(evidence.markers["starving for"], 1000)
        self.assertEqual(evidence.markers["Showing Window"], 1)
        self.assertEqual(evidence.markers["Colditz Escape 1.3.144"], 1)
        self.assertNotIn("private text", repr(vars(evidence)))
        self.assertEqual(len(evidence.markers), len(evidence.MARKERS))
        evidence.assert_clean()

    def test_boundary_rechecks_failure_dispatched_while_checking_storage(self):
        evidence = GAMEPLAY.SessionEvidence()
        class Page:
            def evaluate(self, source):
                self.source = source
                evidence.fail("request-failed")
                return 0
        with self.assertRaisesRegex(RuntimeError, "request-failed"):
            evidence.verify_boundary(Page())

    def test_storage_and_every_browser_failure_remain_terminal(self):
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        with self.assertRaisesRegex(RuntimeError, "IndexedDB"):
            evidence.verify_boundary(SimpleNamespace(evaluate=lambda _: 1))
        for reason in evidence.FAILURE_TYPES:
            with self.subTest(reason=reason):
                evidence = GAMEPLAY.SessionEvidence()
                evidence.fail(reason)
                with self.assertRaisesRegex(RuntimeError, reason):
                    evidence.assert_clean()
        evidence = GAMEPLAY.SessionEvidence()
        evidence.response(SimpleNamespace(status=206))
        evidence.assert_clean()
        evidence.response(SimpleNamespace(status=302))
        with self.assertRaisesRegex(RuntimeError, "http-status"):
            evidence.assert_clean()

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_transport_failures_abort_operator_wait(self):
        from playwright.sync_api import sync_playwright
        from unittest.mock import patch
        from playwright.sync_api import Route
        origin = "http://127.0.0.1:9876"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            try:
                cases = (
                    ("http-status", "fetch('/bad')"),
                    ("request-failed", "fetch('/abort').catch(()=>{})"),
                    ("disallowed", "fetch('/ccg-colditz-private.zip').catch(()=>{})"),
                    ("websocket", "new WebSocket(location.origin.replace('http:', 'ws:') + '/guest')"),
                )
                for case, action in cases:
                    with self.subTest(case=case):
                        ctx = browser.new_context(service_workers="block")
                        released = threading.Event()
                        try:
                            def transport(route):
                                if route.request.url == origin + "/bad":
                                    route.fulfill(status=503, body="synthetic failure")
                                elif route.request.url == origin + "/abort":
                                    route.abort()
                                else:
                                    route.fulfill(content_type="text/html", body='<title>synthetic session</title><link rel=icon href="data:,">')
                            # Real Playwright interception and browser events;
                            # replace permitted HTTP transport with an older
                            # route so not a single network socket is needed.
                            ctx.route("**/*", transport)
                            page = ctx.new_page()
                            evidence = GAMEPLAY.SessionEvidence()
                            with patch.object(Route, "continue_", lambda route: route.fallback()):
                                evidence.attach(ctx, page, origin, True)
                                page.goto(origin, timeout=5000)
                                evidence.verify_boundary(page)
                                page.evaluate("() => setTimeout(() => {" + action + "}, 250)")
                                def reader(_):
                                    released.wait(5)
                                    return "must not approve"
                                with self.assertRaisesRegex(RuntimeError, case):
                                    GAMEPLAY.wait_for_operator(page, "synthetic private wait", reader, evidence=evidence)
                                self.assertGreater(evidence.failures[case], 0)
                                with self.assertRaises(RuntimeError):
                                    evidence.verify_boundary(page)
                        finally:
                            released.set()
                            ctx.close()
            finally:
                browser.close()


# Actual browser-side program, fake scheduling clock/DOM only.
HARNESS = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {source,scenario}=JSON.parse(readFileSync(0,'utf8'));
let now=0, id=0, tasks=[], listeners=new Map(), disconnected=0;
const schedule=(fn,at)=>{tasks.push({id:++id,fn,at});return id};
const cancel=i=>{tasks=tasks.filter(t=>t.id!==i)};
const events={
  addEventListener:(name,cb)=>listeners.set(name,cb),
  removeEventListener:(name,cb)=>{if(listeners.get(name)===cb)listeners.delete(name)}
};
let canvasWidth=320, focused=true;
let canvas={width:scenario==='zero-backing'?0:640,height:480,
  getBoundingClientRect:()=>({x:0,y:0,width:canvasWidth,height:240})};
const border={getBoundingClientRect:()=>({x:0,y:0,width:320,height:240}),
  querySelector:()=>scenario==='missing-canvas'?null:canvas};
const document={...events,visibilityState:scenario==='hidden'?'hidden':'visible',
  fullscreenElement:scenario==='starts-fullscreen'?{}:null,hasFocus:()=>focused,
  querySelector:selector=>scenario==='missing'||selector==='canvas#canvas'?null:border,
  documentElement:{scrollWidth:1024,scrollHeight:768}};
Object.assign(globalThis,{document,window:events,innerWidth:1024,innerHeight:768,devicePixelRatio:1,
  performance:{now:()=>now},setTimeout:(fn,delay)=>schedule(fn,now+delay),clearTimeout:cancel,
  requestAnimationFrame:fn=>schedule(()=>fn(scenario==='bad-clock'?0:now),
    now+(scenario==='stall'?10000:scenario==='slow'?100:20)),cancelAnimationFrame:cancel});
let geometryCallback, backingCallback, geometryDisconnected=0;
if(scenario!=='no-geometry-observers'){
  globalThis.ResizeObserver=class{
    constructor(cb){geometryCallback=cb}
    observe(){schedule(()=>geometryCallback(),1)}
    disconnect(){geometryDisconnected++}
  };
  globalThis.MutationObserver=class{
    constructor(cb){backingCallback=cb}
    observe(target,options){assert.equal(target,canvas);assert.deepEqual(options.attributeFilter,['width','height'])}
    takeRecords(){return scenario==='pending-backing'?[{}]:[]}
    disconnect(){geometryDisconnected++}
  };
}
globalThis.PerformanceObserver=class {
  static supportedEntryTypes=scenario==='unsupported'?[]:['longtask'];
  observe(){}
  takeRecords(){return scenario==='slow'?[{duration:101}]:[]}
  disconnect(){disconnected++}
};
const resultPromise=eval('('+source+')')();
if(scenario==='visibility')schedule(()=>{document.visibilityState='hidden';listeners.get('visibilitychange')()},100);
if(scenario==='resize')schedule(()=>listeners.get('resize')(),100);
if(scenario==='fullscreen')schedule(()=>{document.fullscreenElement={};listeners.get('fullscreenchange')()},100);
if(scenario==='focus')schedule(()=>{focused=false;listeners.get('blur')()},100);
if(scenario==='canvas-resize')schedule(()=>{canvasWidth=100;geometryCallback()},100);
if(scenario==='backing-mutation')schedule(()=>{backingCallback()},100);
if(scenario==='canvas-replaced')schedule(()=>{canvas={...canvas}},100);
if(scenario==='dpr-changed')schedule(()=>{devicePixelRatio=2},100);
if(scenario==='scroll-changed')schedule(()=>{document.documentElement.scrollWidth=1280},100);
while(tasks.length){tasks.sort((a,b)=>a.at-b.at);const t=tasks.shift();now=t.at;t.fn()}
const result=await resultPromise;
assert.equal(listeners.size,0);
assert.equal(tasks.length,0);
assert.equal(disconnected,['hidden','missing','missing-canvas','zero-backing','unsupported','starts-fullscreen','no-geometry-observers'].includes(scenario)?0:1);
assert.equal(geometryDisconnected,['hidden','missing','missing-canvas','zero-backing','starts-fullscreen','no-geometry-observers'].includes(scenario)?0:2);
console.log(JSON.stringify(result));
"""


class FakePage:
    def __init__(self, result, fullscreen=False, failure=None, enter_on_wait=False, enter_after_sample=False):
        self.viewport_size = {"width": 900, "height": 600}
        self.result = result
        self.fullscreen = fullscreen
        self.failure = failure
        self.enter_on_wait = enter_on_wait
        self.enter_after_sample = enter_after_sample
        self.sizes = []
    def evaluate(self, expression):
        if expression != PROBE.SAMPLE:
            return self.fullscreen
        if self.failure:
            raise self.failure
        result = dict(self.result)
        result["before"] = {"viewport": [self.viewport_size["width"], self.viewport_size["height"]]}
        if self.fullscreen:
            # The executable JS harness separately covers this start-state
            # detection; model a fullscreen viewport's different dimensions.
            result.update(complete=False, reason="fullscreen-active")
            result["before"]["viewport"] = [1920, 1080]
        elif self.enter_after_sample:
            self.fullscreen = True
        return result
    def set_viewport_size(self, size):
        self.viewport_size = size
        self.sizes.append(size)
    def wait_for_timeout(self, _):
        if self.enter_on_wait:
            self.fullscreen = True
    def is_closed(self):
        return False


class PerformanceEvidence(unittest.TestCase):
    def sample(self, scenario):
        result = subprocess.run(["node", "--input-type=module", "-e", HARNESS],
            input=json.dumps({"source":PROBE.SAMPLE,"scenario":scenario}),
            capture_output=True,text=True,check=True,timeout=10)
        return json.loads(result.stdout)

    def test_normal_rate_uses_intervals_and_observed_span(self):
        s = self.sample("normal")
        self.assertTrue(s["complete"])
        self.assertEqual(s["observedSpanMs"], 6000)
        self.assertEqual(s["rafCallbacks"], 301)
        self.assertEqual(s["rafRateHz"], 50)
        self.assertEqual(s["medianMs"],20)
        self.assertEqual(s["firstCallbackDelayMs"],20)
        self.assertEqual(s["longTasks"],0)
        self.assertTrue(s["longTaskSupported"])
        self.assertEqual(s["before"]["backingSize"],[640,480])
        self.assertEqual(s["before"]["canvasRect"],[0,0,320,240])
        self.assertTrue(s["geometryObserversSupported"])

    def test_slow_scheduling_reports_long_gaps(self):
        s = self.sample("slow")
        self.assertTrue(s["complete"])
        self.assertEqual(s["gapsOver50Ms"],60)
        self.assertEqual(s["p95Ms"],100)
        self.assertEqual(s["longTasks"],1)
        self.assertEqual(s["longestTaskMs"],101)

    def test_missing_long_tasks_api_is_not_zero(self):
        s = self.sample("unsupported")
        self.assertTrue(s["complete"])
        self.assertFalse(s["longTaskSupported"])
        self.assertIsNone(s["longTasks"])
        self.assertIsNone(s["longestTaskMs"])

    def test_interrupted_or_missing_samples_are_incomplete(self):
        for scenario, reason in (
            ("stall","frame-watchdog"),("hidden","not-visible"),
            ("missing","canvas-unavailable"),("visibility","visibility-changed"),
            ("resize","viewport-resized"),("fullscreen","fullscreen-changed"),
            ("starts-fullscreen","fullscreen-active"),
            ("bad-clock","invalid-frame-clock")):
            with self.subTest(scenario=scenario):
                result = self.sample(scenario)
                self.assertFalse(result["complete"])
                self.assertEqual(result["reason"],reason)

    def test_canvas_and_focus_changes_are_not_complete_samples(self):
        for scenario,reason in (
            ("missing-canvas","canvas-unavailable"),("zero-backing","canvas-unavailable"),
            ("focus","focus-changed"),("canvas-resize","canvas-geometry-changed"),
            ("backing-mutation","canvas-backing-changed"),("pending-backing","canvas-backing-changed"),
            ("canvas-replaced","geometry-or-visibility-changed"),
            ("dpr-changed","geometry-or-visibility-changed"),
            ("scroll-changed","geometry-or-visibility-changed")):
            with self.subTest(scenario=scenario):
                sample=self.sample(scenario)
                self.assertFalse(sample["complete"])
                self.assertEqual(sample["reason"],reason)

    def test_observer_absence_explicitly_reported(self):
        sample=self.sample("no-geometry-observers")
        self.assertFalse(sample["complete"])
        self.assertEqual(sample["reason"],"geometry-observers-unavailable")
        self.assertFalse(sample["geometryObserversSupported"])

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_transient_canvas_backing_resize_invalidates_sample(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser=playwright.chromium.launch(headless=True)
            try:
                page=browser.new_page(viewport={"width":1024,"height":768})
                page.set_content('<div class="emscripten_border"><canvas id="canvas" width="640" height="480"></canvas></div>')
                # Resize then restore within the same JS turn. Endpoint-only
                # comparisons could not detect the invalidated drawing surface.
                page.evaluate("""() => setTimeout(() => {
                  const canvas=document.querySelector('canvas');
                  canvas.width=320; canvas.width=640;
                },250)""")
                sample=page.evaluate(PROBE.SAMPLE)
                self.assertTrue(sample["geometryObserversSupported"])
                self.assertFalse(sample["complete"])
                self.assertEqual(sample["reason"],"canvas-backing-changed")
                self.assertEqual(sample["before"]["backingSize"],sample["after"]["backingSize"])
            finally:
                browser.close()

    def test_desktop_mobile_desktop_and_restore(self):
        page = FakePage({"complete":True,"reason":"complete"})
        result = PROBE.sample_host_performance(page)
        self.assertEqual(len(result),3)
        self.assertEqual(page.sizes,[{"width":1024,"height":768},{"width":390,"height":844},
            {"width":1024,"height":768},{"width":900,"height":600}])

    def test_stop_on_incomplete_and_restore_on_error(self):
        page = FakePage({"complete":False,"reason":"frame-watchdog"})
        self.assertEqual(len(PROBE.sample_host_performance(page)),1)
        self.assertEqual(page.viewport_size,{"width":900,"height":600})
        page = FakePage({},failure=RuntimeError("fixture blocked"))
        with self.assertRaises(RuntimeError):
            PROBE.sample_host_performance(page)
        self.assertEqual(page.viewport_size,{"width":900,"height":600})

    def test_fullscreen_during_settling_preserves_reason_and_stops_resizing(self):
        page = FakePage({"complete":True,"reason":"complete"}, enter_on_wait=True)
        result = PROBE.sample_host_performance(page)
        self.assertEqual(len(result),1)
        self.assertFalse(result[0]["complete"])
        self.assertEqual(result[0]["reason"],"fullscreen-active")
        # The fullscreen viewport is different, but the interruption is the
        # primary reason; no further resize or restore while fullscreen.
        self.assertEqual(page.sizes,[{"width":1024,"height":768}])

    def test_fullscreen_between_complete_sample_and_next_resize(self):
        page = FakePage({"complete":True,"reason":"complete"}, enter_after_sample=True)
        with self.assertRaisesRegex(ValueError, "Fullscreen entered before the next"):
            PROBE.sample_host_performance(page)
        self.assertEqual(page.sizes,[{"width":1024,"height":768}])

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_chromium_synthetic_geometry(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            try:
                page = browser.new_page(viewport={"width":900,"height":600})
                page.set_content("""<style>body{margin:0}.emscripten_border{width:min(640px,100vw)}
                  canvas{display:block;width:100%;height:auto}</style>
                  <div class="emscripten_border"><canvas id="canvas" width="640" height="480"></canvas></div>""")
                result = PROBE.sample_host_performance(page)
                self.assertEqual(len(result),3,result)
                for sample in result:
                    self.assertTrue(sample["complete"],sample)
                    self.assertGreater(sample["rafRateHz"],0)
                    self.assertEqual(sample["before"]["backingSize"],[640,480])
                    self.assertEqual(sample["after"]["scrollSize"][0],sample["after"]["viewport"][0])
                self.assertEqual(page.viewport_size,{"width":900,"height":600})
            finally:
                browser.close()

    def test_do_not_resize_fullscreen_or_uncontrolled_viewport(self):
        page = FakePage({},fullscreen=True)
        with self.assertRaises(ValueError):
            PROBE.sample_host_performance(page)
        self.assertEqual(page.sizes,[])
        page = FakePage({})
        page.viewport_size = None
        with self.assertRaises(ValueError):
            PROBE.sample_host_performance(page)
        self.assertEqual(page.sizes,[])


if __name__ == "__main__":
    unittest.main()
