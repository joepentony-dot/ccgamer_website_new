"""Executable synthetic regressions for private browser scheduling evidence."""
import importlib.util
import json
from pathlib import Path
import subprocess
import os
import threading
import sys
import tempfile
import time
import unittest
from colditz_native_browser import launch_native_chromium

SPEC = importlib.util.spec_from_file_location(
    "probe", Path(__file__).resolve().parent / "browser/colditz-private-performance-probe.py")
PROBE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROBE)

GAMEPLAY_SPEC = importlib.util.spec_from_file_location(
    "gameplay_probe", Path(__file__).resolve().parent / "browser/colditz-private-gameplay-probe.py")
GAMEPLAY = importlib.util.module_from_spec(GAMEPLAY_SPEC)
GAMEPLAY_SPEC.loader.exec_module(GAMEPLAY)


class PreparationReceiptWait(unittest.TestCase):
    # The CSP browser fixture must read its test-owned numeric/boolean
    # receipts directly on the Playwright owner thread, not use a page-side
    # string-eval polling loop. The actual native fixture also delays a File
    # read to exercise the false-to-true transition.
    @staticmethod
    def probe():
        spec = importlib.util.spec_from_file_location(
            "preparation", Path(__file__).parent / "browser/colditz-exploration.py")
        module = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(module)
        return module

    def test_receipt_wait_observes_explicit_true_after_false(self):
        probe = self.probe()
        class Page:
            def __init__(self):
                self.results = iter([False, False, True])
                self.waits = []
            def evaluate(self, predicate):
                if predicate != "() => window.fixtureReady === true":
                    raise AssertionError("Unexpected receipt predicate")
                return next(self.results)
            def wait_for_timeout(self, ms):
                self.waits.append(ms)
            def wait_for_function(self, *_args, **_kwargs):
                raise AssertionError("Page-side eval poll must not be used")
        page = Page()
        probe.wait_for_receipt(page, "() => window.fixtureReady === true")
        self.assertEqual(page.waits, [25, 25])

    def test_receipt_wait_has_bounded_timeout_and_propagates_browser_failure(self):
        probe = self.probe()
        class Page:
            def evaluate(self, predicate):
                return False
            def wait_for_timeout(self, ms):
                raise AssertionError("Already exhausted timeout must not wait")
        with self.assertRaisesRegex(AssertionError, "receipt not observed"):
            probe.wait_for_receipt(Page(), "() => false", timeout_ms=0)
        class Failed(Page):
            def evaluate(self, predicate):
                raise RuntimeError("Browser closed")
        with self.assertRaisesRegex(RuntimeError, "Browser closed"):
            probe.wait_for_receipt(Failed(), "() => false")

class PrivateRuntimeHostLifecycle(unittest.TestCase):
    # Real local child processes, but only synthetic text and no HTTP server,
    # runtime, original game assets, or browser launch.
    def tracked_launch(self, code, *, timeout=3, shutdown=2):
        from unittest.mock import patch
        real_popen = subprocess.Popen
        children = []
        def record(*args, **kwargs):
            child = real_popen(*args, **kwargs)
            children.append(child)
            return child
        context = GAMEPLAY.private_runtime_host(
            [sys.executable, "-u", "-c", code],
            startup_timeout=timeout, shutdown_timeout=shutdown)
        return patch.object(GAMEPLAY.subprocess, "Popen", record), context, children

    def assert_reaped(self, children):
        self.assertEqual(len(children), 1)
        self.assertIsNotNone(children[0].poll())
        self.assertTrue(children[0].stdout.closed)

    def test_no_listening_url_times_out_and_child_is_reaped(self):
        patcher, context, children = self.tracked_launch(
            "import time; print('starting synthetic host'); time.sleep(30)", timeout=0.25)
        started = time.monotonic()
        with patcher, self.assertRaisesRegex(RuntimeError, "startup timed out"):
            with context:
                self.fail("A stalled startup was accepted")
        self.assertLess(time.monotonic()-started, 5)
        self.assert_reaped(children)

    def test_early_exit_has_no_usable_startup_and_is_reaped(self):
        patcher, context, children = self.tracked_launch("print('no synthetic URL'); raise SystemExit(4)")
        with patcher, self.assertRaisesRegex(RuntimeError, "exited before"):
            with context:
                self.fail("An exited startup was accepted")
        self.assert_reaped(children)
        self.assertEqual(children[0].returncode, 4)

    def test_output_is_drained_during_session_and_exception_reaps_child(self):
        with tempfile.TemporaryDirectory() as folder:
            sentinel = Path(folder, "drained")
            code = ("import pathlib,time; print('http://127.0.0.1:9876/synthetic'); "
                    "[print('x'*4096) for _ in range(512)]; "
                    f"pathlib.Path({str(sentinel)!r}).touch(); time.sleep(30)")
            patcher, context, children = self.tracked_launch(code)
            with patcher, self.assertRaisesRegex(ValueError, "synthetic browser failure"):
                with context as url:
                    self.assertEqual(url, "http://127.0.0.1:9876/synthetic")
                    until = time.monotonic()+3
                    while not sentinel.exists() and time.monotonic()<until:
                        time.sleep(0.01)
                    self.assertTrue(sentinel.is_file(), "Child stalled on its stdout pipe")
                    raise ValueError("synthetic browser failure")
            self.assert_reaped(children)

    @unittest.skipUnless(os.name == "posix", "POSIX signal handling")
    def test_unresponsive_shutdown_kills_only_owned_child_and_reaps(self):
        import signal
        code = ("import signal,time; signal.signal(signal.SIGTERM,signal.SIG_IGN); "
                "print('http://127.0.0.1:9876/synthetic'); time.sleep(30)")
        patcher, context, children = self.tracked_launch(code, shutdown=0.25)
        with patcher, context as url:
            self.assertTrue(url.startswith("http://127.0.0.1:"))
        self.assert_reaped(children)
        self.assertEqual(children[0].returncode, -signal.SIGKILL)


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
            browser = launch_native_chromium(playwright)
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

def clean_storage_receipt():
    return {"IndexedDB": 0, "localStorage": 0, "sessionStorage": 0, "CacheStorage": 0}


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
                return clean_storage_receipt()
        with self.assertRaisesRegex(RuntimeError, "request-failed"):
            evidence.verify_boundary(Page())

    def test_storage_and_every_browser_failure_remain_terminal(self):
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        with self.assertRaisesRegex(RuntimeError, "IndexedDB"):
            evidence.verify_boundary(SimpleNamespace(evaluate=lambda _: {**clean_storage_receipt(), "IndexedDB": 1}))
        for reason in evidence.FAILURE_TYPES:
            with self.subTest(reason=reason):
                evidence = GAMEPLAY.SessionEvidence()
                evidence.fail(reason)
                with self.assertRaisesRegex(RuntimeError, reason):
                    evidence.assert_clean()
        evidence = GAMEPLAY.SessionEvidence()
        evidence.response(SimpleNamespace(status=206, header_value=lambda _: None))
        evidence.assert_clean()
        evidence.response(SimpleNamespace(status=302, header_value=lambda _: None))
        with self.assertRaisesRegex(RuntimeError, "http-status"):
            evidence.assert_clean()

    def test_executable_storage_boundary_detects_each_store_without_reading_values(self):
        harness = r"""
import {readFileSync} from 'node:fs';
const {source,store}=JSON.parse(readFileSync(0,'utf8'));
const count=name=>Number(store===name);
globalThis.indexedDB={databases:async()=>Array(count('IndexedDB')).fill({name:'must-not-return'})};
globalThis.caches={keys:async()=>Array(count('CacheStorage')).fill('must-not-return')};
for(const name of ['localStorage','sessionStorage'])
  Object.defineProperty(globalThis,name,{value:{length:count(name),getItem(){throw Error('must not read')}}});
console.log(JSON.stringify(await eval('('+source+')')()));
"""
        for store in (None, "IndexedDB", "localStorage", "sessionStorage", "CacheStorage"):
            with self.subTest(store=store):
                class Page:
                    def evaluate(self, source):
                        result = subprocess.run(["node", "--input-type=module", "-e", harness],
                            input=json.dumps({"source": source, "store": store}),
                            capture_output=True, text=True, check=True, timeout=10)
                        self.receipt = json.loads(result.stdout)
                        return self.receipt
                page = Page()
                evidence = GAMEPLAY.SessionEvidence()
                if store is None:
                    evidence.verify_boundary(page)
                else:
                    with self.assertRaises(RuntimeError):
                        evidence.verify_boundary(page)
                self.assertNotIn("must-not-return", repr(page.receipt))

    def test_detected_non_guest_browser_storage_latches_failure(self):
        from types import SimpleNamespace
        for store in ("IndexedDB", "localStorage", "sessionStorage", "CacheStorage"):
            with self.subTest(store=store):
                evidence = GAMEPLAY.SessionEvidence()
                receipt = {"IndexedDB": 0, "localStorage": 0, "sessionStorage": 0, "CacheStorage": 0}
                receipt[store] = 1
                page = SimpleNamespace(evaluate=lambda _: dict(receipt))
                with self.assertRaisesRegex(RuntimeError, store):
                    evidence.verify_boundary(page)
                receipt[store] = 0
                with self.assertRaisesRegex(RuntimeError, "storage"):
                    evidence.verify_boundary(page)

    def test_missing_or_malformed_storage_receipt_fails_closed(self):
        from types import SimpleNamespace
        clean = {"IndexedDB": 0, "localStorage": 0, "sessionStorage": 0, "CacheStorage": 0}
        for result in (None, 0, {"IndexedDB": 0}, {**clean, "CacheStorage": False},
                       {**clean, "localStorage": -1}, {**clean, "sessionStorage": 0.0},
                       {**clean, "unexpected": 0}):
            with self.subTest(result=result):
                evidence = GAMEPLAY.SessionEvidence()
                with self.assertRaises(RuntimeError):
                    evidence.verify_boundary(SimpleNamespace(evaluate=lambda _: result))
                with self.assertRaisesRegex(RuntimeError, "storage"):
                    evidence.assert_clean()

    def test_storage_observation_unavailable_is_terminal_and_sanitized(self):
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        def unavailable(_):
            raise ValueError("synthetic private storage details")
        with self.assertRaisesRegex(RuntimeError, "storage observation unavailable") as failed:
            evidence.verify_boundary(SimpleNamespace(evaluate=unavailable))
        self.assertNotIn("private storage details", str(failed.exception))
        with self.assertRaisesRegex(RuntimeError, "storage"):
            evidence.assert_clean()

    def test_transport_boundary_rechecks_new_request_during_storage_and_latches_failure(self):
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        def storage(_):
            evidence.request_started(object())
            return clean_storage_receipt()
        with self.assertRaisesRegex(RuntimeError, "HTTP requests still in flight"):
            evidence.verify_boundary(SimpleNamespace(evaluate=storage))
        evidence.assert_clean()
        evidence.request_ended(object(), failed=True)
        self.assertEqual(evidence._pending_http_requests, 0)
        with self.assertRaisesRegex(RuntimeError, "request-failed"):
            evidence.verify_boundary(SimpleNamespace(evaluate=lambda _: clean_storage_receipt()))

    def test_transport_wait_pumps_completion_and_counts_unbalanced_events_as_failure(self):
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        calls = []
        evidence.request_started(object())
        def pump(ms):
            self.assertGreater(ms, 0)
            self.assertLessEqual(ms, 50)
            calls.append(ms)
            evidence.request_ended(object())
        page = SimpleNamespace(evaluate=lambda _: clean_storage_receipt(), wait_for_timeout=pump)
        evidence.verify_boundary(page)
        self.assertEqual(len(calls), 1)
        evidence.verify_boundary(page)
        self.assertEqual(len(calls), 1)
        evidence.request_ended(object())
        with self.assertRaisesRegex(RuntimeError, "transport-lifecycle"):
            evidence.verify_boundary(page)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_checkpoint_boundary_requires_completed_response_bodies(self):
        # Actual Chromium receives HTTP 200 headers but the body is still
        # in flight. The old boundary only looked at status and cookies;
        # a failed/truncated late body could cross a checkpoint receipt.
        from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
        from playwright.sync_api import sync_playwright

        release = threading.Event()
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                if self.path == "/slow":
                    self.send_header("Content-Length", "8")
                    self.end_headers()
                    self.wfile.write(b"part")
                    self.wfile.flush()
                    if release.wait(10):
                        self.wfile.write(b"done")
                    return
                self.end_headers()
                self.wfile.write(b'<title>synthetic session</title><link rel=icon href="data:,">')
            def log_message(self, *args):
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            launch = f"http://127.0.0.1:{server.server_port}/private/boxedwine.html"
            try:
                with sync_playwright() as pw:
                    browser = launch_native_chromium(pw)
                    try:
                        ctx = browser.new_context(service_workers="block")
                        try:
                            page = ctx.new_page()
                            evidence = GAMEPLAY.SessionEvidence()
                            evidence.attach(ctx, page, launch, True)
                            page.goto(launch)
                            evidence.verify_boundary(page)
                            # Resolve on response headers, not body completion.
                            self.assertTrue(page.evaluate("""async () => {
                                const response = await fetch('/slow');
                                window.fixtureBody = response.text();
                                return response.ok;
                            }"""))
                            with self.assertRaisesRegex(RuntimeError, "HTTP requests still in flight"):
                                evidence.verify_boundary(page)
                            evidence.assert_clean()  # incomplete is not a violation yet
                            release.set()
                            self.assertEqual(page.evaluate("fixtureBody"), "partdone")
                            evidence.verify_boundary(page)
                        finally:
                            release.set()
                            ctx.close()
                    finally:
                        browser.close()
            finally:
                release.set()
                server.shutdown()
                thread.join(timeout=5)

    def test_private_cookie_evidence_rejects_occupied_or_unavailable_context(self):
        from types import SimpleNamespace
        launch = "http://127.0.0.1:9876/private/boxedwine.html?storage=memory"
        for scenario in ("occupied", "unavailable", "malformed"):
            with self.subTest(scenario=scenario):
                events, routes = {}, {}
                frame = SimpleNamespace(url="about:blank")
                page = SimpleNamespace(url="about:blank", main_frame=frame,
                    on=lambda name, handler: events.__setitem__(name, handler),
                    evaluate=lambda _: clean_storage_receipt())
                jar = []
                def cookies():
                    if scenario == "unavailable" and jar:
                        raise ValueError("private-cookie-value")
                    if scenario == "malformed" and jar:
                        return None
                    return jar
                ctx = SimpleNamespace(on=lambda *_: None, cookies=cookies,
                    route=lambda pattern, handler: routes.__setitem__(pattern, handler),
                    route_web_socket=lambda *_: None)
                evidence = GAMEPLAY.SessionEvidence()
                evidence.attach(ctx, page, launch, True)
                routes["**/*"](SimpleNamespace(
                    request=SimpleNamespace(url=launch, method="GET",
                        is_navigation_request=lambda: True, header_value=lambda _: None),
                    continue_=lambda: None, abort=lambda: self.fail("Clean launch rejected")))
                page.url = frame.url = launch
                events["framenavigated"](frame)
                evidence.verify_boundary(page)
                jar.append({"name": "private-cookie-name", "value": "private-cookie-value"})
                with self.assertRaisesRegex(RuntimeError, "cookie") as caught:
                    evidence.verify_boundary(page)
                self.assertNotIn("private-cookie-value", str(caught.exception))
                self.assertNotIn("private-cookie-name", repr(vars(evidence)))
                jar.clear()
                with self.assertRaisesRegex(RuntimeError, "cookie"):
                    evidence.verify_boundary(page)

    def test_cookie_response_evidence_latches_even_without_retained_cookie(self):
        from types import SimpleNamespace
        for value in ("fixture=synthetic; Max-Age=0", ""):
            evidence = GAMEPLAY.SessionEvidence()
            evidence.response(SimpleNamespace(status=200, header_value=lambda _: value))
            with self.assertRaisesRegex(RuntimeError, "cookie") as caught:
                evidence.assert_clean()
            self.assertNotIn("synthetic", str(caught.exception))

    def test_cookie_header_metadata_unavailable_or_pending_is_not_clean(self):
        from types import SimpleNamespace
        for scenario in ("unavailable", "pending"):
            with self.subTest(scenario=scenario):
                evidence = GAMEPLAY.SessionEvidence()
                def header(_):
                    if scenario == "unavailable":
                        raise ValueError("private-header-value")
                    with self.assertRaisesRegex(RuntimeError, "cookie"):
                        evidence.verify_boundary(SimpleNamespace(evaluate=lambda _: clean_storage_receipt()))
                    return None
                evidence.response(SimpleNamespace(status=200, header_value=header))
                with self.assertRaisesRegex(RuntimeError, "cookie") as caught:
                    evidence.assert_clean()
                self.assertNotIn("private-header-value", str(caught.exception))
                self.assertEqual(evidence._cookie_response_checks, 0)

    def test_transport_completion_requires_resolved_response_cookie_metadata(self):
        # Playwright's synchronous response.header_value() can dispatch
        # requestfinished and another owner-thread boundary while waiting.
        # All bodies may be complete, but no clean receipt is available
        # until the response's forbidden-header observation has completed.
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        evidence.request_started(object())
        observations = []
        def header(_):
            evidence.request_ended(object())
            # Do not assert inside the header callback: the real response
            # handler deliberately catches exceptions from this RPC.
            observations.append(evidence._pending_http_requests)
            try:
                evidence.assert_transport_complete()
            except RuntimeError as error:
                observations.append(str(error))
            else:
                observations.append("accepted")
            return None
        evidence.response(SimpleNamespace(status=200, header_value=header))
        self.assertEqual(observations[0], 0)
        self.assertIn("cookie", observations[1])
        self.assertEqual(evidence._cookie_response_checks, 0)
        with self.assertRaisesRegex(RuntimeError, "cookie"):
            evidence.assert_clean()

    def test_boundary_rejects_cookie_observation_opened_after_storage_checks(self):
        from types import SimpleNamespace
        evidence = GAMEPLAY.SessionEvidence()
        calls = []
        def document(_):
            calls.append("document")
            if len(calls) == 2:
                # Models a response callback still inside its header RPC
                # after the first cookie check and final document sample.
                evidence._cookie_response_checks += 1
        evidence._document_boundary = document
        with self.assertRaisesRegex(RuntimeError, "cookie"):
            evidence.verify_boundary(SimpleNamespace(evaluate=lambda _: clean_storage_receipt()))
        self.assertEqual(calls, ["document", "document"])
        evidence._cookie_response_checks = 0
        with self.assertRaisesRegex(RuntimeError, "cookie"):
            evidence.assert_clean()

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_private_cookie_and_transport_boundary(self):
        from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
        from playwright.sync_api import sync_playwright

        reached = []
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                reached.append(self.path)
                self.send_response(200)
                self.send_header("Content-Type", "text/html")
                if self.path == "/set-cookie":
                    # Deliberately expire immediately: endpoint jar sampling
                    # alone would miss this header.
                    self.send_header("Set-Cookie", "fixture=synthetic; Max-Age=0; Path=/")
                self.end_headers()
                self.wfile.write(b'<title>synthetic session</title><link rel=icon href="data:,">')
            def log_message(self, *args):
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            origin = f"http://127.0.0.1:{server.server_port}"
            launch = origin + "/private/boxedwine.html"
            try:
                with sync_playwright() as pw:
                    browser = launch_native_chromium(pw)
                    try:
                        for scenario in ("hidden-cookie", "cookie-request", "set-cookie"):
                            with self.subTest(scenario=scenario):
                                ctx = browser.new_context(service_workers="block")
                                try:
                                    reached.clear()
                                    page = ctx.new_page()
                                    evidence = GAMEPLAY.SessionEvidence()
                                    evidence.attach(ctx, page, launch, True)
                                    page.goto(launch, timeout=5000)
                                    evidence.verify_boundary(page)
                                    if scenario == "hidden-cookie":
                                        ctx.add_cookies([{"name":"fixture", "value":"synthetic",
                                            "domain":"127.0.0.1", "path":"/hidden", "httpOnly":True}])
                                        self.assertEqual(page.evaluate("document.cookie"), "")
                                        with self.assertRaisesRegex(RuntimeError, "cookie"):
                                            evidence.verify_boundary(page)
                                    elif scenario == "cookie-request":
                                        ctx.add_cookies([{"name":"fixture", "value":"synthetic",
                                            "domain":"127.0.0.1", "path":"/", "httpOnly":True}])
                                        # Real loopback: a rejected cookie-bearing
                                        # request must not reach the server.
                                        self.assertFalse(page.evaluate("() => fetch('/probe').then(()=>true,()=>false)"))
                                        self.assertNotIn("/probe", reached)
                                    else:
                                        page.evaluate("() => fetch('/set-cookie').then(r=>r.text())")
                                        self.assertIn("/set-cookie", reached)
                                        self.assertEqual(len(ctx.cookies()), 0)
                                        # Let the real response observer finish
                                        # dispatching its asynchronous metadata.
                                        page.wait_for_timeout(100)
                                    ctx.clear_cookies()
                                    with self.assertRaisesRegex(RuntimeError, "cookie") as caught:
                                        evidence.verify_boundary(page)
                                    self.assertNotIn("synthetic", str(caught.exception))
                                finally:
                                    ctx.close()
                    finally:
                        browser.close()
            finally:
                server.shutdown()
                thread.join(timeout=5)

    def test_private_transport_cannot_continue_after_latched_failure(self):
        from types import SimpleNamespace
        launch = "http://127.0.0.1:9876/private/boxedwine.html"
        for scenario in (*GAMEPLAY.SessionEvidence.FAILURE_TYPES,
                         "during-header-observation", "during-jar-observation"):
            with self.subTest(scenario=scenario):
                events, routes, actions = {}, {}, []
                evidence = GAMEPLAY.SessionEvidence()
                frame = SimpleNamespace(url="about:blank")
                page = SimpleNamespace(url="about:blank", main_frame=frame,
                    on=lambda name, handler: events.__setitem__(name, handler),
                    evaluate=lambda _: clean_storage_receipt())
                interrupt = False
                def cookies():
                    if interrupt and scenario == "during-jar-observation":
                        evidence.fail("popup")
                    return []
                ctx = SimpleNamespace(on=lambda *_: None, cookies=cookies,
                    route=lambda pattern, handler: routes.__setitem__(pattern, handler),
                    route_web_socket=lambda *_: None)
                evidence.attach(ctx, page, launch, True)
                def header(_):
                    if interrupt and scenario == "during-header-observation":
                        evidence.fail("javascript")
                    return None
                def request(url, navigation=False):
                    routes["**/*"](SimpleNamespace(
                        request=SimpleNamespace(url=url, method="GET",
                            is_navigation_request=lambda: navigation, header_value=header),
                        continue_=lambda: actions.append("allow"),
                        abort=lambda: actions.append("deny")))
                request(launch, True)
                page.url = frame.url = launch
                events["framenavigated"](frame)
                evidence.verify_boundary(page)
                request(launch + ".js")
                self.assertEqual(actions, ["allow", "allow"])
                if scenario in GAMEPLAY.SessionEvidence.FAILURE_TYPES:
                    evidence.fail(scenario)
                interrupt = True
                request(launch + ".wasm")
                self.assertEqual(actions[-1], "deny")
                interrupt = False
                request(launch + ".css")
                self.assertEqual(actions, ["allow", "allow", "deny", "deny"])
                with self.assertRaises(RuntimeError):
                    evidence.verify_boundary(page)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_failed_session_blocks_further_loopback_requests(self):
        from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
        from playwright.sync_api import sync_playwright

        reached = []
        class Handler(BaseHTTPRequestHandler):
            def do_GET(self):
                reached.append(self.path)
                self.send_response(503 if self.path == "/bad" else 200)
                self.send_header("Content-Type", "text/html")
                if self.path == "/expire-cookie":
                    self.send_header("Set-Cookie", "fixture=synthetic; Max-Age=0; Path=/")
                self.end_headers()
                self.wfile.write(b'<title>synthetic session</title><link rel=icon href="data:,">')
            def log_message(self, *args):
                pass

        with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            launch = f"http://127.0.0.1:{server.server_port}/private/boxedwine.html"
            try:
                with sync_playwright() as pw:
                    browser = launch_native_chromium(pw)
                    try:
                        for path, reason in (("/bad", "http-status"), ("/expire-cookie", "cookie")):
                            with self.subTest(reason=reason):
                                ctx = browser.new_context(service_workers="block")
                                try:
                                    reached.clear()
                                    page = ctx.new_page()
                                    evidence = GAMEPLAY.SessionEvidence()
                                    evidence.attach(ctx, page, launch, True)
                                    page.goto(launch)
                                    evidence.verify_boundary(page)
                                    self.assertTrue(page.evaluate("() => fetch('/before').then(r=>r.ok)"))
                                    self.assertIn("/before", reached)
                                    page.evaluate("(path) => fetch(path).then(r=>r.text())", path)
                                    page.wait_for_timeout(100)
                                    self.assertIn(path, reached)
                                    self.assertGreater(evidence.failures[reason], 0)
                                    self.assertEqual(ctx.cookies(), [])
                                    self.assertFalse(page.evaluate("() => fetch('/after').then(()=>true,()=>false)"))
                                    self.assertNotIn("/after", reached)
                                    with self.assertRaisesRegex(RuntimeError, reason):
                                        evidence.verify_boundary(page)
                                finally:
                                    ctx.close()
                    finally:
                        browser.close()
            finally:
                server.shutdown()
                thread.join(timeout=5)

    def test_private_document_navigation_is_single_use_and_exact(self):
        from types import SimpleNamespace
        launch = "http://127.0.0.1:9876/private/boxedwine.html?storage=memory"
        for scenario in ("correct", "wrong-initial-url", "reload", "same-document",
                         "other-document", "child-frame", "missing-commit",
                         "boundary-url-changed", "close"):
            with self.subTest(scenario=scenario):
                events, routes, actions = {}, {}, []
                frame = SimpleNamespace(url="about:blank")
                page = SimpleNamespace(url="about:blank", main_frame=frame,
                    on=lambda name, handler: events.__setitem__(name, handler),
                    evaluate=lambda _: clean_storage_receipt())
                ctx = SimpleNamespace(on=lambda *_: None, cookies=lambda: [],
                    route=lambda pattern, handler: routes.__setitem__(pattern, handler),
                    route_web_socket=lambda *_: None)
                evidence = GAMEPLAY.SessionEvidence()
                evidence.attach(ctx, page, launch, True)
                def request(url, navigation=True):
                    routes["**/*"](SimpleNamespace(
                        request=SimpleNamespace(url=url, method="GET",
                            is_navigation_request=lambda: navigation, header_value=lambda _: None),
                        continue_=lambda: actions.append("allow"),
                        abort=lambda: actions.append("deny")))
                def commit(url, target=frame):
                    target.url = url
                    if target is frame:
                        page.url = url
                    events["framenavigated"](target)
                if scenario == "wrong-initial-url":
                    request(launch + "&extra=1")
                    self.assertEqual(actions, ["deny"])
                else:
                    request(launch)
                    self.assertEqual(actions, ["allow"])
                    if scenario != "missing-commit":
                        commit(launch)
                        evidence.verify_boundary(page)
                        request("http://127.0.0.1:9876/private/runtime.js", False)
                        self.assertEqual(actions[-1], "allow")
                    if scenario == "reload":
                        request(launch)
                        self.assertEqual(actions[-1], "deny")
                    elif scenario == "same-document":
                        commit(launch + "#changed")
                    elif scenario == "other-document":
                        commit("about:blank")
                    elif scenario == "child-frame":
                        commit("about:blank", SimpleNamespace())
                    elif scenario == "boundary-url-changed":
                        page.url = launch + "#unobserved"
                    elif scenario == "close":
                        events["close"](page)
                if scenario == "correct":
                    evidence.verify_boundary(page)
                else:
                    with self.assertRaisesRegex(RuntimeError, "navigation|document|closed"):
                        evidence.verify_boundary(page)
                    # Returning to the launch URL cannot recover a failed session.
                    page.url = launch
                    with self.assertRaises(RuntimeError):
                        evidence.verify_boundary(page)

    def test_document_change_during_storage_read_is_terminal(self):
        from types import SimpleNamespace
        launch = "http://127.0.0.1:9876/private/boxedwine.html?storage=memory"
        events, routes = {}, {}
        frame = SimpleNamespace(url="about:blank")
        page = SimpleNamespace(url="about:blank", main_frame=frame,
            on=lambda name, handler: events.__setitem__(name, handler))
        ctx = SimpleNamespace(on=lambda *_: None, cookies=lambda: [],
            route=lambda pattern, handler: routes.__setitem__(pattern, handler),
            route_web_socket=lambda *_: None)
        evidence = GAMEPLAY.SessionEvidence()
        evidence.attach(ctx, page, launch, True)
        routes["**/*"](SimpleNamespace(
            request=SimpleNamespace(url=launch, method="GET", is_navigation_request=lambda: True, header_value=lambda _: None),
            continue_=lambda: None, abort=lambda: self.fail("Exact launch rejected")))
        frame.url = page.url = launch
        events["framenavigated"](frame)
        def evaluate(_):
            # Reload/replacement can dispatch while the storage promise resolves.
            events["framenavigated"](frame)
            return clean_storage_receipt()
        page.evaluate = evaluate
        with self.assertRaisesRegex(RuntimeError, "navigation"):
            evidence.verify_boundary(page)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_private_boundary_detects_browser_stores(self):
        from playwright.sync_api import sync_playwright
        from playwright.sync_api import Route
        from unittest.mock import patch
        origin = "http://127.0.0.1:9876"
        scenarios = (
            ("IndexedDB", """() => new Promise((resolve,reject)=>{
                const req=indexedDB.open('synthetic-only');
                req.onsuccess=()=>{req.result.close();resolve()};
                req.onerror=reject;
            })"""),
            ("localStorage", "() => localStorage.setItem('synthetic-only','fixture')"),
            ("sessionStorage", "() => sessionStorage.setItem('synthetic-only','fixture')"),
            ("CacheStorage", "async () => { await caches.open('synthetic-only'); }"),
        )
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                for store, script in scenarios:
                    with self.subTest(store=store):
                        ctx = browser.new_context(service_workers="block")
                        try:
                            ctx.route("**/*", lambda route: route.fulfill(
                                content_type="text/html", body='<title>synthetic</title><link rel=icon href="data:,">'))
                            page = ctx.new_page()
                            evidence = GAMEPLAY.SessionEvidence()
                            with patch.object(Route, "continue_", lambda route: route.fallback()):
                                evidence.attach(ctx, page, origin + "/", True)
                                page.goto(origin + "/", timeout=5000)
                                evidence.verify_boundary(page)
                                page.evaluate(script)
                                with self.assertRaisesRegex(RuntimeError, store):
                                    evidence.verify_boundary(page)
                                self.assertEqual(evidence.failures["storage"], 1)
                                with self.assertRaisesRegex(RuntimeError, "storage"):
                                    evidence.verify_boundary(page)
                        finally:
                            ctx.close()
            finally:
                browser.close()

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_transport_failures_abort_operator_wait(self):
        from playwright.sync_api import sync_playwright
        from unittest.mock import patch
        from playwright.sync_api import Route
        origin = "http://127.0.0.1:9876"
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                cases = (
                    ("http-status", "fetch('/bad')"),
                    ("request-failed", "fetch('/abort').catch(()=>{})"),
                    ("disallowed", "fetch('/ccg-colditz-private.zip').catch(()=>{})"),
                    ("websocket", "new WebSocket(location.origin.replace('http:', 'ws:') + '/guest')"),
                    ("navigation", "location.reload()"),
                    ("navigation", "location.hash = '#new-document-state'"),
                    ("navigation", "location.assign('about:blank')"),
                    ("navigation", "location.assign('/other-document')"),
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
                                evidence.attach(ctx, page, origin + "/", True)
                                page.goto(origin + "/", timeout=5000)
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



class PrivateLocalFolderReadback(unittest.TestCase):
    def setUp(self):
        spec = importlib.util.spec_from_file_location(
            "local_folder", Path(__file__).resolve().parent / "browser/colditz-private-local-folder-probe.py")
        self.probe = importlib.util.module_from_spec(spec)
        # Also permit loading the preceding direct CLI probe as a module.
        import sys
        from unittest.mock import patch
        with patch.object(sys, "path", [str(Path(spec.origin).parent), *sys.path]):
            spec.loader.exec_module(self.probe)

    def test_private_local_folder_uses_full_isolation_boundary(self):
        from types import SimpleNamespace
        handlers, routes, sockets = {}, {}, {}
        page = SimpleNamespace(
            url="about:blank", main_frame=SimpleNamespace(url="about:blank"),
            on=lambda event, callback: handlers.__setitem__(("page", event), callback),
            evaluate=lambda _: clean_storage_receipt())
        ctx = SimpleNamespace(
            cookies=lambda: [],
            on=lambda event, callback: handlers.__setitem__(("context", event), callback),
            route=lambda pattern, callback: routes.__setitem__(pattern, callback),
            route_web_socket=lambda pattern, callback: sockets.__setitem__(pattern, callback))
        origin = "http://127.0.0.1:9876"
        launch = origin + "/private/boxedwine.html?storage=memory"
        evidence = self.probe.attach_local_folder_evidence(ctx, page, launch)
        actions = []
        routes["**/*"](SimpleNamespace(
            request=SimpleNamespace(url=launch, method="GET", is_navigation_request=lambda: True, header_value=lambda _: None),
            continue_=lambda: actions.append("allow"), abort=lambda: self.fail("Launch rejected")))
        page.url = page.main_frame.url = launch
        handlers[("page", "framenavigated")](page.main_frame)
        evidence.verify_boundary(page)
        for path, method, expected in (
            ("/runtime.js", "GET", "allow"),
            ("/ccg-colditz-private.zip", "GET", "deny"),
            ("/runtime.js", "POST", "deny"),
        ):
            routes["**/*"](SimpleNamespace(
                request=SimpleNamespace(url=origin + path, method=method, is_navigation_request=lambda: False, header_value=lambda _: None),
                continue_=lambda: actions.append("allow"),
                abort=lambda: actions.append("deny")))
            self.assertEqual(actions[-1], expected)
        handlers[("context", "response")](SimpleNamespace(status=503, header_value=lambda _: None))
        handlers[("context", "page")](object())
        handlers[("page", "crash")](object())
        sockets["**/*"](object())
        self.assertEqual(evidence.failures["disallowed"], 2)
        for reason in ("http-status", "popup", "crash", "websocket"):
            self.assertEqual(evidence.failures[reason], 1)
        with self.assertRaisesRegex(RuntimeError, "http-status"):
            evidence.verify_boundary(page)

    def test_readback_only_accepts_exact_numeric_digest_receipt(self):
        from types import SimpleNamespace
        valid = {"size": self.probe.GUARDED_PACKAGE_SIZE,
                 "sha": self.probe.GUARDED_PACKAGE_SHA}
        self.assertEqual(self.probe.verify_browser_package(
            SimpleNamespace(evaluate=lambda _: dict(valid))), valid)
        for result in (
            {"size": valid["size"] - 1, "sha": valid["sha"]},
            {"size": valid["size"], "sha": "0" * 64},
            {**valid, "size": float(valid["size"])},
            {**valid, "bytes": [0]},
            None, [],
        ):
            with self.subTest(result=result), self.assertRaisesRegex(RuntimeError, "package"):
                self.probe.verify_browser_package(SimpleNamespace(evaluate=lambda _: result))

    def test_shared_start_rejects_missing_markers_and_unsafe_package_before_save(self):
        from types import SimpleNamespace
        events = []
        start = SimpleNamespace(click=lambda: events.append("start"))
        evidence = GAMEPLAY.SessionEvidence()
        valid = {"size": self.probe.GUARDED_PACKAGE_SIZE,
                 "sha": self.probe.GUARDED_PACKAGE_SHA}
        result = {**valid, "sha": "0" * 64}
        page = SimpleNamespace(evaluate=lambda source: (
            events.append("storage") or clean_storage_receipt() if "indexedDB" in source else
            events.append("digest") or result))
        preload = lambda: events.append("preload")
        with self.assertRaisesRegex(RuntimeError, "marker"):
            GAMEPLAY.start_verified_guest(page, start, evidence, True, preload)
        self.assertEqual(events, ["storage"])
        for marker in GAMEPLAY.START_MARKERS:
            evidence.markers[marker] = 1
        events.clear()
        with self.assertRaisesRegex(RuntimeError, "package"):
            GAMEPLAY.start_verified_guest(page, start, evidence, True, preload)
        self.assertEqual(events, ["storage", "digest"])

    def test_shared_start_rechecks_package_and_isolation_after_preload(self):
        from types import SimpleNamespace
        valid = {"size": self.probe.GUARDED_PACKAGE_SIZE,
                 "sha": self.probe.GUARDED_PACKAGE_SHA}
        for scenario in ("valid", "package-changed", "transport-failed", "digest-transport-failed", "preload-failed"):
            with self.subTest(scenario=scenario):
                events = []
                evidence = GAMEPLAY.SessionEvidence()
                for marker in GAMEPLAY.START_MARKERS:
                    evidence.markers[marker] = 1
                def evaluate(source):
                    if "indexedDB" in source:
                        events.append("storage")
                        return clean_storage_receipt()
                    if source == GAMEPLAY.ARM_START_JS:
                        events.append("arm")
                        return True
                    if source == GAMEPLAY.FINISH_START_JS:
                        events.append("finish")
                        return True
                    events.append("digest")
                    if scenario == "digest-transport-failed":
                        evidence.fail("request-failed")
                    if scenario == "package-changed" and "preload" in events:
                        return {**valid, "sha": "0" * 64}
                    return valid
                def preload():
                    events.append("preload")
                    if scenario == "transport-failed":
                        evidence.fail("websocket")
                    if scenario == "preload-failed":
                        raise ValueError("private save preload failed")
                page = SimpleNamespace(evaluate=evaluate)
                start = SimpleNamespace(click=lambda: events.append("start"))
                if scenario == "valid":
                    self.assertEqual(GAMEPLAY.start_verified_guest(page, start, evidence, True, preload), valid)
                    self.assertEqual(events, ["storage", "digest", "storage", "preload",
                                              "storage", "digest", "storage", "arm", "start", "finish"])
                else:
                    with self.assertRaises((ValueError, RuntimeError)):
                        GAMEPLAY.start_verified_guest(page, start, evidence, True, preload)
                    self.assertNotIn("start", events)
                    if scenario == "digest-transport-failed":
                        self.assertNotIn("preload", events)

    def test_shared_start_preserves_legacy_variant_and_no_save_path(self):
        from types import SimpleNamespace
        valid = {"size": self.probe.GUARDED_PACKAGE_SIZE, "sha": self.probe.GUARDED_PACKAGE_SHA}
        for browser_local in (False, True):
            with self.subTest(browser_local=browser_local):
                events = []
                evidence = GAMEPLAY.SessionEvidence()
                for marker in GAMEPLAY.START_MARKERS:
                    evidence.markers[marker] = 1
                def evaluate(source):
                    if "indexedDB" in source:
                        events.append("storage")
                        return clean_storage_receipt()
                    if source == GAMEPLAY.ARM_START_JS:
                        events.append("arm")
                        return True
                    if source == GAMEPLAY.FINISH_START_JS:
                        events.append("finish")
                        return True
                    events.append("digest")
                    return valid
                receipt = GAMEPLAY.start_verified_guest(SimpleNamespace(evaluate=evaluate),
                    SimpleNamespace(click=lambda: events.append("start")), evidence, browser_local)
                self.assertEqual(receipt, valid if browser_local else None)
                self.assertEqual(events, ["storage", "digest", "storage", "arm", "start", "finish"]
                                 if browser_local else ["storage", "arm", "start", "finish"])

    def test_shared_start_requires_one_consumed_guarded_activation(self):
        from types import SimpleNamespace
        for scenario in ("valid", "guard-absent", "not-consumed", "interrupted-click",
                         "evidence-failed-while-arming", "request-started-while-arming"):
            with self.subTest(scenario=scenario):
                events = []
                evidence = GAMEPLAY.SessionEvidence()
                for marker in GAMEPLAY.START_MARKERS:
                    evidence.markers[marker] = 1

                def evaluate(source):
                    if "indexedDB" in source:
                        return clean_storage_receipt()
                    if source == GAMEPLAY.ARM_START_JS:
                        events.append("arm")
                        if scenario == "evidence-failed-while-arming":
                            evidence.fail("navigation")
                        if scenario == "request-started-while-arming":
                            evidence.request_started(object())
                        return scenario != "guard-absent"
                    if source == GAMEPLAY.FINISH_START_JS:
                        events.append("finish")
                        return scenario == "valid"
                    self.fail("Unexpected browser expression")

                def click():
                    events.append("click")
                    if scenario == "interrupted-click":
                        raise RuntimeError("synthetic click interruption")

                page = SimpleNamespace(evaluate=evaluate)
                start = SimpleNamespace(click=click)
                if scenario == "valid":
                    GAMEPLAY.start_verified_guest(page, start, evidence, False)
                    self.assertEqual(events, ["arm", "click", "finish"])
                else:
                    with self.assertRaises(RuntimeError):
                        GAMEPLAY.start_verified_guest(page, start, evidence, False)
                    self.assertEqual(events, ["arm", "finish"] if scenario in
                                     ("guard-absent", "evidence-failed-while-arming", "request-started-while-arming")
                                     else ["arm", "click", "finish"])

    def test_shared_start_rejects_unresolved_cookie_metadata_while_arming(self):
        from types import SimpleNamespace
        for browser_local in (False, True):
            with self.subTest(browser_local=browser_local):
                events = []
                evidence = GAMEPLAY.SessionEvidence()
                for marker in GAMEPLAY.START_MARKERS:
                    evidence.markers[marker] = 1
                def evaluate(source):
                    if "indexedDB" in source:
                        return clean_storage_receipt()
                    if source == GAMEPLAY.PACKAGE_READBACK_JS:
                        return {"size": self.probe.GUARDED_PACKAGE_SIZE,
                                "sha": self.probe.GUARDED_PACKAGE_SHA}
                    if source == GAMEPLAY.ARM_START_JS:
                        events.append("arm")
                        # The body completed but its header inspection RPC
                        # has not returned. Do not deliver a trusted Start.
                        evidence._cookie_response_checks += 1
                        return True
                    if source == GAMEPLAY.FINISH_START_JS:
                        events.append("finish")
                        return "start" in events
                    self.fail("Unexpected browser expression")
                with self.assertRaisesRegex(RuntimeError, "cookie"):
                    GAMEPLAY.start_verified_guest(SimpleNamespace(evaluate=evaluate),
                        SimpleNamespace(click=lambda: events.append("start")), evidence, browser_local)
                self.assertEqual(events, ["arm", "finish"])
                evidence._cookie_response_checks = 0
                with self.assertRaisesRegex(RuntimeError, "cookie"):
                    evidence.assert_clean()

    def test_executable_start_interlock_blocks_early_duplicate_and_replaced_activation(self):
        harness = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {source,arm,finish}=JSON.parse(readFileSync(0,'utf8'));
let current={id:'startbtn',isConnected:true,disabled:false,hidden:false,
  getClientRects:()=>[{}]}, listener;
globalThis.window={addEventListener(type,callback,capture) {
  assert.equal(type,'click');assert.equal(capture,true);listener=callback;
}};
globalThis.document={getElementById:id=>id==='startbtn'?current:null};
eval(source);
function click(target=current,trusted=true) {
  let cancelled=false,stop=false;
  listener({composedPath:()=>[target],isTrusted:trusted,
    preventDefault:()=>cancelled=true,stopImmediatePropagation:()=>stop=true});
  assert.equal(cancelled,stop);
  return !cancelled;
}
assert.equal(click(),false,'manual Start before verification');
assert.equal(click({id:'unrelated'}),true,'other controls unaffected');
assert.equal(eval('('+arm+')')(),true);
assert.equal(click(current,false),false,'untrusted scripted activation');
const prior=current;
current={...prior};
assert.equal(click(current),false,'replacement Start is not authorized');
current=prior;
assert.equal(click(),true,'single trusted verified activation');
assert.equal(click(),false,'duplicate blocked');
assert.equal(eval('('+finish+')')(),true);
assert.equal(eval('('+arm+')')(),false,'spent guard cannot rearm');
assert.equal(click(),false);
// New synthetic document: failure before the click disarms permanently.
eval(source);
assert.equal(eval('('+arm+')')(),true);
assert.equal(eval('('+finish+')')(),false);
assert.equal(click(),false,'interrupted activation leaves no armed click');
assert.equal(eval('('+arm+')')(),false);
"""
        subprocess.run(["node", "--input-type=module", "-e", harness],
                       input=json.dumps({"source": GAMEPLAY.START_INTERLOCK_JS,
                                         "arm": GAMEPLAY.ARM_START_JS,
                                         "finish": GAMEPLAY.FINISH_START_JS}),
                       text=True, check=True, capture_output=True, timeout=15)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_start_interlock_preserves_only_verified_trusted_click(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                ctx = browser.new_context(service_workers="block")
                try:
                    ctx.add_init_script(GAMEPLAY.START_INTERLOCK_JS)
                    page = ctx.new_page()
                    page.goto("data:text/html,<button id=startbtn>Start</button><button id=other>Other</button>")
                    page.evaluate("""() => {
                        window.starts=0; window.others=0;
                        document.getElementById('startbtn').onclick=()=>window.starts++;
                        document.getElementById('other').onclick=()=>window.others++;
                    }""")
                    start = page.locator("#startbtn")
                    start.click()
                    page.locator("#other").click()
                    self.assertEqual(page.evaluate("window.starts"), 0)
                    self.assertEqual(page.evaluate("window.others"), 1)
                    self.assertTrue(page.evaluate(GAMEPLAY.ARM_START_JS))
                    page.evaluate("document.getElementById('startbtn').click()")
                    self.assertEqual(page.evaluate("window.starts"), 0)
                    start.click()
                    self.assertTrue(page.evaluate(GAMEPLAY.FINISH_START_JS))
                    start.click()
                    self.assertEqual(page.evaluate("window.starts"), 1)
                finally:
                    ctx.close()
            finally:
                browser.close()

    def test_readback_executes_bounded_browser_hash_and_never_returns_archive(self):
        # Execute the exact JS from the real probe in Node, with a synthetic FS.
        # A positive digest is separately checked against the genuine local
        # original in the opt-in test below.
        harness = r"""
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
const {source,size,scenario}=JSON.parse(readFileSync(0,'utf8'));
const crypto=webcrypto;
const data = new Uint8Array(size); data[size-1]=83;
let opened=0,closed=0;
globalThis.FS={
  lstat(path){assert.equal(path,'/ccg-colditz-private.zip');
    return {mode:scenario==='wrong-type'?2:1,size:scenario==='wrong-size'?size+1:size};},
  isFile:mode=>mode===1,
  open(path,flags){assert.equal(path,'/ccg-colditz-private.zip');assert.equal(flags,0);
    opened++;return {}},
  read(stream,bytes,offset,length,position){assert.equal(offset,0);assert.equal(position,0);assert.equal(length,size+1);
    bytes.set(data);return scenario==='short'?size-1:scenario==='grown'?size+1:size},
  close(){closed++}
};
try {
  const receipt=await eval('('+source+')')();
  assert.equal(scenario,'valid');assert.deepEqual(Object.keys(receipt).sort(),['sha','size']);
  assert.equal(receipt.size,size);assert.match(receipt.sha,/^[a-f0-9]{64}$/);
  assert.equal(receipt.sha,Buffer.from(await webcrypto.subtle.digest('SHA-256',data)).toString('hex'));
} catch(error) {
  assert.notEqual(scenario,'valid'); assert.match(error.message,/package/);
}
assert.equal(opened,closed);
assert.equal(opened, ['wrong-type','wrong-size'].includes(scenario)?0:1);
"""
        for scenario in ("valid", "wrong-type", "wrong-size", "short", "grown"):
            with self.subTest(scenario=scenario):
                subprocess.run(["node", "--input-type=module", "-e", harness],
                    input=json.dumps({"source": self.probe.PACKAGE_READBACK_JS,
                                      "size": self.probe.GUARDED_PACKAGE_SIZE, "scenario": scenario}),
                    text=True, check=True, capture_output=True, timeout=15)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_private_folder_readback_and_http_rejection(self):
        from hashlib import sha256
        from playwright.sync_api import sync_playwright, Route
        from unittest.mock import patch
        origin = "http://127.0.0.1:9876"
        size = self.probe.GUARDED_PACKAGE_SIZE
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                ctx = browser.new_context(service_workers="block")
                try:
                    def transport(route):
                        if route.request.url == origin + "/bad":
                            route.fulfill(status=503, body="synthetic failure")
                        else:
                            route.fulfill(content_type="text/html",
                                          body='<title>synthetic readback</title><link rel=icon href="data:,">')
                    ctx.route("**/*", transport)
                    page = ctx.new_page()
                    with patch.object(Route, "continue_", lambda route: route.fallback()):
                        evidence = self.probe.attach_local_folder_evidence(ctx, page, origin + "/")
                        page.goto(origin + "/", timeout=5000)
                        evidence.verify_boundary(page)
                        page.evaluate("""size => {
                          const data = new Uint8Array(size); data[size-1] = 83;
                          globalThis.FS = {
                            lstat: () => ({mode:1,size}), isFile: mode => mode===1,
                            open: () => ({}), read: (stream,bytes) => {bytes.set(data); return size},
                            close: () => {}
                          };
                        }""", size)
                        # Only synthetic bytes in this native browser fixture.
                        receipt = page.evaluate(self.probe.PACKAGE_READBACK_JS)
                        self.assertEqual(receipt, {"size": size, "sha": sha256(bytes(size-1)+b"S").hexdigest()})
                        with self.assertRaisesRegex(RuntimeError, "package"):
                            self.probe.verify_browser_package(page)
                        # The browser holds real synthetic bytes, not the pinned
                        # guarded ZIP. Its digest must stop both save preload and
                        # Start through the exact shared manual/qualification gate.
                        page.evaluate("""() => {
                          const button = document.createElement('button');
                          button.id = 'synthetic-start'; button.textContent = 'Synthetic Start';
                          window.syntheticStarts = 0;
                          button.addEventListener('click', () => window.syntheticStarts++);
                          document.body.append(button);
                        }""")
                        for marker in self.probe.gameplay.START_MARKERS:
                            evidence.markers[marker] = 1
                        with self.assertRaisesRegex(RuntimeError, "package"):
                            self.probe.gameplay.start_verified_guest(page,
                                page.locator("#synthetic-start"), evidence, True,
                                lambda: self.fail("Wrong package reached save preload"))
                        self.assertEqual(page.evaluate("window.syntheticStarts"), 0)
                        page.evaluate("() => fetch('/bad').then(response => response.text())")
                        with self.assertRaisesRegex(RuntimeError, "http-status"):
                            evidence.verify_boundary(page)
                finally:
                    ctx.close()
            finally:
                browser.close()

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional Chromium fixture")
    def test_native_private_save_wire_round_trip(self):
        # Native Playwright serialization and browser crypto, synthetic first
        # slot only. This is not the original runtime or a real game Save/Load.
        from hashlib import sha256
        from playwright.sync_api import sync_playwright
        data = bytes(i % 256 for i in range(GAMEPLAY.save_transfer.SIZE))
        digest = sha256(data).hexdigest()
        origin = "http://127.0.0.1:9876"
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                ctx = browser.new_context(service_workers="block")
                try:
                    ctx.route("**/*", lambda route: route.fulfill(content_type="text/html",
                        body='<button id="startbtn">Start</button><link rel="icon" href="data:,">'))
                    page = ctx.new_page()
                    page.goto(origin + "/", timeout=5000)
                    page.evaluate("""() => {
                      globalThis.ROOT = '/root/app/ccg-colditz-private.zip';
                      globalThis.isRunning = false;
                      globalThis.awaitingStart = false;
                      const slot = ROOT + '/home/username/.wine/drive_c/files/colditz_01.sav';
                      let contents = null, writes = 0, inode = 41, stamp = 1000;
                      let slotNode = {mode:1,id:inode};
                      globalThis.syntheticReplaceWhileHashing = (kind) => {
                        const digest = crypto.subtle.digest.bind(crypto.subtle);
                        crypto.subtle.digest = async (...args) => {
                          const result = await digest(...args);
                          crypto.subtle.digest = digest;
                          if (kind === 'replace') { inode++; slotNode = {mode:1,id:inode}; }
                          else stamp++;
                          return result;
                        };
                      };
                      globalThis.syntheticWrites = () => writes;
                      globalThis.FS = {
                        analyzePath: name => ({exists:name === slot && contents !== null}),
                        mkdirTree: () => {},
                        writeFile: (name, data, options) => {
                          if (name !== slot || contents !== null || options.flags !== 193)
                            throw Error('unexpected synthetic write');
                          contents = data.slice(); writes++;
                        },
                        readFile: name => contents.slice(),
                        lstat: name => ({mode:1,size:contents.length,dev:1,ino:inode,
                          mtime:new Date(stamp),ctime:new Date(stamp)}),
                        isFile: mode => mode === 1,
                        open: () => ({node:slotNode}),
                        read: (stream,buffer) => {buffer.set(contents); return contents.length},
                        close: () => {}
                      };
                    }""")
                    # The runtime has not made Start ready, even if the
                    # synthetic button looks enabled. No guest write is allowed.
                    with self.assertRaisesRegex(Exception, "before Start"):
                        GAMEPLAY.save_transfer.preload_first_slot(page, data, digest)
                    self.assertEqual(page.evaluate("syntheticWrites()"), 0)
                    page.evaluate("awaitingStart=true")
                    # The driver must never receive mutable backing storage,
                    # even while the native Start boundary is otherwise ready.
                    for mutable in (bytearray(data), memoryview(data)):
                        with self.assertRaisesRegex(ValueError, "immutable exact bytes"):
                            GAMEPLAY.save_transfer.preload_first_slot(page, mutable, digest)
                        self.assertEqual(page.evaluate("syntheticWrites()"), 0)
                    receipt = GAMEPLAY.save_transfer.preload_first_slot(page, data, digest)
                    self.assertEqual(receipt, {"slot":"colditz_01.sav","size":len(data),"sha":digest})
                    with self.assertRaisesRegex(Exception, "overwrite"):
                        GAMEPLAY.save_transfer.preload_first_slot(page, data, digest)
                    self.assertEqual(page.evaluate("syntheticWrites()"), 1)
                    # Loading/failed startup may disable or hide Start
                    # without ever accepting it. Neither proves launch.
                    page.evaluate("document.getElementById('startbtn').disabled = true")
                    with self.assertRaisesRegex(Exception, "completed Start"):
                        GAMEPLAY.save_transfer.read_first_slot(page)
                    page.evaluate("document.getElementById('startbtn').hidden = true")
                    with self.assertRaisesRegex(Exception, "completed Start"):
                        GAMEPLAY.save_transfer.read_first_slot(page)
                    page.evaluate("() => {isRunning=true; awaitingStart=false}")
                    for kind in ("replace", "rewrite"):
                        page.evaluate("kind => syntheticReplaceWhileHashing(kind)", kind)
                        with self.assertRaisesRegex(Exception, "Save changed"):
                            GAMEPLAY.save_transfer.read_first_slot(page)
                        self.assertEqual(page.evaluate("syntheticWrites()"), 1)
                    self.assertEqual(GAMEPLAY.save_transfer.read_first_slot(page), (data,digest))
                    with self.assertRaisesRegex(ValueError, "imported checkpoint"):
                        GAMEPLAY.save_transfer.read_first_slot(page, digest)
                    self.assertEqual(page.evaluate("syntheticWrites()"), 1)
                finally:
                    ctx.close()
            finally:
                browser.close()

    @unittest.skipUnless(os.environ.get("COLDITZ_ORIGINAL_FOLDER"), "optional private original folder")
    def test_genuine_local_package_receipt_matches_independent_pin(self):
        # Local only: no ZIP leaves Node, and no original file enters a fixture
        # or hosted test. The fake FS presents the already verified host package.
        harness = r"""
import {buildLocalGamePackage} from './scripts/colditz-runtime-host.mjs';
import {webcrypto} from 'node:crypto';
import {readFileSync} from 'node:fs';
const source=readFileSync(0,'utf8');
const archive=await buildLocalGamePackage(process.env.COLDITZ_ORIGINAL_FOLDER,{experimentalDropGuard:true});
const crypto=webcrypto;
globalThis.FS={
  lstat:()=>({mode:1,size:archive.length}),isFile:mode=>mode===1,
  open:()=>({}),read:(stream,bytes)=>{bytes.set(archive);return archive.length;},close:()=>{}
};
process.stdout.write(JSON.stringify(await eval('('+source+')')()));
"""
        result = subprocess.run(["node", "--input-type=module", "-e", harness],
            cwd=self.probe.REPO, input=self.probe.PACKAGE_READBACK_JS, text=True,
            capture_output=True, check=True, timeout=30)
        from types import SimpleNamespace
        self.assertEqual(self.probe.verify_browser_package(
            SimpleNamespace(evaluate=lambda _: json.loads(result.stdout))),
            {"size": 1707445, "sha": "bd8dee937f2dab2b2280cde4d90f35d1c2fd0f95046268c9c1dfd494d5a38c0a"})

# Actual browser-side program, fake scheduling clock/DOM only.
HARNESS = r"""
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {source,scenario,fullscreen}=JSON.parse(readFileSync(0,'utf8'));
let now=0, id=0, tasks=[], listeners=new Map(), visualListeners=new Map(), disconnected=0;
const schedule=(fn,at)=>{tasks.push({id:++id,fn,at});return id};
const cancel=i=>{tasks=tasks.filter(t=>t.id!==i)};
const events={
  addEventListener:(name,cb)=>listeners.set(name,cb),
  removeEventListener:(name,cb)=>{if(listeners.get(name)===cb)listeners.delete(name)}
};
const visualViewport={width:scenario==='visual-zoom-stable'?512:1024,height:768,offsetLeft:0,offsetTop:0,pageLeft:0,pageTop:0,
  scale:scenario==='visual-invalid'?0:scenario==='visual-zoom-stable'?2:1,
  addEventListener:(name,cb)=>visualListeners.set(name,cb),
  removeEventListener:(name,cb)=>{if(visualListeners.get(name)===cb)visualListeners.delete(name)}};
if(scenario!=='visual-missing')events.visualViewport=visualViewport;
let canvasWidth=320, focused=true, canvasVisible=scenario!=='css-hidden';
let geometryUnavailable=scenario==='geometry-read-initial';
let canvasX=scenario==='canvas-offscreen-left'?-320:scenario==='canvas-partially-visible'?-160:0;
let canvasY=scenario==='canvas-offscreen-bottom'?768:scenario==='canvas-partially-visible'?-120:0;
if(scenario==='visual-panned-off-canvas'){
  visualViewport.width=512;visualViewport.scale=2;
  visualViewport.offsetLeft=400;visualViewport.pageLeft=400;
}
let canvas={nodeType:1,isConnected:true,
  checkVisibility:scenario==='visibility-api-missing'?undefined:options=>{
    assert.equal(options.checkOpacity,true);assert.equal(options.checkVisibilityCSS,true);
    assert.equal(options.contentVisibilityAuto,true);
    if(scenario==='visibility-api-error')throw Error('unavailable');
    return canvasVisible;
  },width:scenario==='zero-backing'?0:640,height:480,
  getBoundingClientRect:()=>{
    if(geometryUnavailable)throw Error('synthetic geometry read failure');
    return {x:canvasX,y:canvasY,width:canvasWidth,height:240};
  }};
const border={nodeType:1,getBoundingClientRect:()=>({x:0,y:0,width:320,height:240}),
  querySelector:()=>scenario==='missing-canvas'?null:canvas};
const fullTarget={contains:element=>element===canvas};
const otherTarget={contains:()=>false};
const fullscreenScenarios=['full-stable','full-exit','full-replaced','full-blurred','full-backing','full-css-hidden'];
if(scenario==='full-css-hidden')canvasVisible=false;
if(['full-blurred','windowed-blurred'].includes(scenario))focused=false;
const document={...events,visibilityState:scenario==='hidden'?'hidden':'visible',
  fullscreenElement:scenario==='full-unrelated'?otherTarget:
    (fullscreenScenarios.includes(scenario) || (fullscreen===true && scenario.startsWith('geometry-read-')))?fullTarget:
    scenario==='starts-fullscreen'?{}:null,hasFocus:()=>focused,
  querySelector:selector=>scenario==='missing'||selector==='canvas#canvas'?null:border,
  documentElement:{nodeType:1,scrollWidth:1024,scrollHeight:768}};
const body={nodeType:1,parentNode:document.documentElement};
document.documentElement.parentNode=document;
border.parentNode=body;
canvas.parentNode=border;
const unrelated={nodeType:1,parentNode:body};
const surfaceRecords=[];
const surfaceObservers=[];
function recordRemoval(target, node, pending=false){
  for(const observer of surfaceObservers){
    if(!observer.targets.get(target)?.childList)continue;
    const record={type:'childList',removedNodes:[node],addedNodes:[]};
    if(pending)surfaceRecords.push(record);
    else observer.cb([record]);
  }
}
function recordPresentation(node,pending=false){
  for(const observer of surfaceObservers){
    if(!observer.targets.get(node)?.attributes)continue;
    const record={type:'attributes',target:node,attributeName:'style'};
    if(pending)surfaceRecords.push(record);
    else observer.cb([record]);
  }
}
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
    constructor(cb){this.cb=cb;this.targets=new Map();this.backing=false}
    observe(target,options){
      if(options.attributes && options.attributeFilter.includes('width')){
        assert.equal(target,canvas);assert.deepEqual(options.attributeFilter,['width','height']);
        this.backing=true;backingCallback=this.cb;
      } else {
        assert(options.childList || options.attributes);assert(!options.subtree,'only direct ancestor child lists/attributes');
        if(!this.targets.size)surfaceObservers.push(this);
        this.targets.set(target,options);
      }
    }
    takeRecords(){return this.backing?(scenario==='pending-backing'?[{}]:[]):surfaceRecords.splice(0)}
    disconnect(){geometryDisconnected++}
  };
}
globalThis.PerformanceObserver=class {
  static supportedEntryTypes=scenario==='unsupported'?[]:['longtask'];
  observe(){}
  takeRecords(){return scenario==='slow'?[{duration:101}]:[]}
  disconnect(){disconnected++}
};
const resultPromise=eval('('+source+')')(fullscreen);
if(scenario==='full-exit')schedule(()=>{document.fullscreenElement=null;listeners.get('fullscreenchange')?.()},100);
if(scenario==='full-replaced')schedule(()=>{document.fullscreenElement={...fullTarget}},100);
if(scenario==='full-backing')schedule(()=>{backingCallback?.()},100);
if(scenario==='visibility')schedule(()=>{document.visibilityState='hidden';listeners.get('visibilitychange')()},100);
if(scenario==='resize')schedule(()=>listeners.get('resize')(),100);
if(scenario==='fullscreen')schedule(()=>{document.fullscreenElement={};listeners.get('fullscreenchange')()},100);
if(scenario==='focus')schedule(()=>{focused=false;listeners.get('blur')()},100);
if(scenario==='pagehide')schedule(()=>listeners.get('pagehide')?.(),100);
if(scenario==='freeze')schedule(()=>listeners.get('freeze')?.(),100);
if(scenario==='canvas-resize')schedule(()=>{canvasWidth=100;geometryCallback()},100);
if(scenario==='geometry-read-observer')schedule(()=>{geometryUnavailable=true;geometryCallback()},100);
if(scenario==='geometry-read-endpoint')schedule(()=>{geometryUnavailable=true},5900);
if(scenario==='backing-mutation')schedule(()=>{backingCallback()},100);
// The original node and geometry are restored before the observer callback.
if(scenario==='canvas-detached')schedule(()=>recordRemoval(border,canvas),100);
if(scenario==='ancestor-detached')schedule(()=>recordRemoval(document.documentElement,body),100);
if(scenario==='pending-detachment')schedule(()=>recordRemoval(body,border,true),100);
if(scenario==='unrelated-detached')schedule(()=>recordRemoval(body,unrelated),100);
if(scenario==='css-later-hidden')schedule(()=>{canvasVisible=false},100);
if(scenario==='presentation-transient')schedule(()=>recordPresentation(canvas),100);
if(scenario==='ancestor-presentation')schedule(()=>recordPresentation(body),100);
if(scenario==='pending-presentation')schedule(()=>recordPresentation(border,true),100);
if(scenario==='unrelated-presentation')schedule(()=>recordPresentation(unrelated),100);
if(scenario==='canvas-replaced')schedule(()=>{canvas={...canvas}},100);
if(scenario==='dpr-changed')schedule(()=>{devicePixelRatio=2},100);
if(scenario==='scroll-changed')schedule(()=>{document.documentElement.scrollWidth=1280},100);
if(scenario==='visual-resize')schedule(()=>{
  visualViewport.width=512;visualViewport.scale=2;
  visualListeners.get('resize')?.();
},100);
if(scenario==='visual-transient-resize')schedule(()=>{
  visualViewport.width=512;visualViewport.scale=2;
  visualViewport.width=1024;visualViewport.scale=1;
  visualListeners.get('resize')?.();
},100);
if(scenario==='visual-transient-scroll')schedule(()=>{
  visualViewport.offsetLeft=25;visualViewport.pageLeft=25;
  visualViewport.offsetLeft=0;visualViewport.pageLeft=0;
  visualListeners.get('scroll')?.();
},100);
if(scenario==='visual-endpoint')schedule(()=>{visualViewport.scale=2;visualViewport.width=512},100);
if(scenario==='visual-replaced')schedule(()=>{events.visualViewport={...visualViewport}},100);
if(scenario==='document-scroll')schedule(()=>listeners.get('scroll')?.(),100);
while(tasks.length){tasks.sort((a,b)=>a.at-b.at);const t=tasks.shift();now=t.at;t.fn()}
const result=await resultPromise;
assert.equal(listeners.size,0);
assert.equal(visualListeners.size,0);
assert.equal(tasks.length,0);
const rejectedInitial=['canvas-visibility-unavailable','canvas-not-visible','windowed-not-focused','visual-viewport-unavailable','canvas-outside-visual-viewport','geometry-observation-unavailable'].includes(result.reason) && result.rafCallbacks===0;
assert.equal(disconnected,['hidden','missing','missing-canvas','zero-backing','unsupported','starts-fullscreen','no-geometry-observers','full-unrelated','full-blurred','full-missing'].includes(scenario) || rejectedInitial?0:1);
assert.equal(geometryDisconnected,['hidden','missing','missing-canvas','zero-backing','starts-fullscreen','no-geometry-observers','full-unrelated','full-blurred','full-missing'].includes(scenario) || rejectedInitial?0:2+surfaceObservers.length);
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
    def sample(self, scenario, fullscreen=False):
        result = subprocess.run(["node", "--input-type=module", "-e", HARNESS],
            input=json.dumps({"source":PROBE.SAMPLE,"scenario":scenario,"fullscreen":fullscreen}),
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

    def test_default_playwright_none_argument_keeps_ordinary_windowed_mode(self):
        # Python Playwright serializes an omitted optional argument as null.
        # The original no-argument controlled-size call must remain windowed.
        sample = self.sample("normal", fullscreen=None)
        self.assertTrue(sample["complete"], sample)
        self.assertFalse(sample["before"]["fullscreen"])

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

    def test_geometry_read_failure_is_incomplete_and_cleans_up(self):
        for scenario in ("geometry-read-initial", "geometry-read-observer", "geometry-read-endpoint"):
            for fullscreen in (False, True):
                with self.subTest(scenario=scenario, fullscreen=fullscreen):
                    result = self.sample(scenario, fullscreen=fullscreen)
                    self.assertFalse(result["complete"], result)
                    self.assertEqual(result["reason"], "geometry-observation-unavailable")
                    self.assertIsNone(result["after"])
                    if scenario == "geometry-read-initial":
                        self.assertIsNone(result["before"])
                        self.assertEqual(result["rafCallbacks"], 0)
                    else:
                        self.assertEqual(result["before"]["fullscreen"], fullscreen)
                        self.assertGreater(result["rafCallbacks"], 0)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_failed_geometry_sample_resolves_and_permits_fresh_measurement(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                page = browser.new_page(viewport={"width": 900, "height": 600})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div class="emscripten_border"><canvas width="640" height="480"></canvas></div>')
                # Real browser scheduling, synthetic geometry failure only.
                # Fail at the endpoint without changing the game or surface.
                result = page.evaluate("""async source => {
                    const canvas = document.querySelector('canvas');
                    const original = canvas.getBoundingClientRect;
                    const start = performance.now();
                    canvas.getBoundingClientRect = function(){
                      if(performance.now()-start > 5500) throw Error('fixture geometry unavailable');
                      return original.call(this);
                    };
                    let timer;
                    try {
                      return await Promise.race([
                        eval('('+source+')')(false),
                        new Promise(resolve=>{timer=setTimeout(()=>resolve({complete:false,reason:'fixture-unresolved'}),9500)})
                      ]);
                    } finally { clearTimeout(timer); delete canvas.getBoundingClientRect; }
                }""", PROBE.SAMPLE)
                self.assertEqual(result["reason"], "geometry-observation-unavailable", result)
                self.assertFalse(result["complete"])
                self.assertIsNone(result["after"])
                # A fresh unaffected sample can still finish normally in the
                # same browser document; no reload, input or resize.
                stable = page.evaluate(PROBE.SAMPLE, False)
                self.assertTrue(stable["complete"], stable)
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_visual_viewport_is_part_of_stable_geometry(self):
        for scenario, reason in (
            ("visual-missing", "visual-viewport-unavailable"),
            ("visual-invalid", "visual-viewport-unavailable"),
            ("visual-resize", "visual-viewport-resized"),
            ("visual-transient-resize", "visual-viewport-resized"),
            ("visual-transient-scroll", "visual-viewport-scrolled"),
            ("document-scroll", "document-scrolled"),
            ("visual-endpoint", "geometry-or-visibility-changed"),
            ("visual-replaced", "geometry-or-visibility-changed"),
        ):
            with self.subTest(scenario=scenario):
                result = self.sample(scenario)
                self.assertFalse(result["complete"], result)
                self.assertEqual(result["reason"], reason)
                if scenario in ("visual-transient-resize", "visual-transient-scroll", "document-scroll"):
                    self.assertEqual(result["before"], result["after"])
        for scenario, width, scale in (("normal", 1024, 1), ("visual-zoom-stable", 512, 2)):
            with self.subTest(scenario=scenario):
                stable = self.sample(scenario)
                self.assertTrue(stable["complete"], stable)
                self.assertEqual(stable["before"]["visualViewport"], [width,768,0,0,0,0,scale])
                self.assertEqual(stable["before"]["visualViewport"], stable["after"]["visualViewport"])

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_mobile_page_scale_interrupts_stable_sample(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                context = browser.new_context(viewport={"width":390,"height":844},
                                              is_mobile=True, has_touch=True)
                page = context.new_page()
                page.set_content("""<meta name="viewport" content="width=device-width,initial-scale=1">
                    <style>body{margin:0}</style>
                    <div class="emscripten_border"><canvas width="320" height="240"></canvas></div>""")
                cdp = context.new_cdp_session(page)
                # Let the real mobile-emulated browser settle; no game or
                # physical touchscreen is involved. CDP changes page scale
                # without changing the layout viewport or canvas backing.
                page.wait_for_timeout(350)
                before = page.evaluate("() => [innerWidth,innerHeight,devicePixelRatio,visualViewport.scale]")
                self.assertEqual(before[-1], 1)
                page.evaluate("(source) => { window.fixtureSample=eval('('+source+')')(); }", PROBE.SAMPLE)
                page.wait_for_timeout(250)
                cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor":1.5})
                page.wait_for_function("visualViewport.scale > 1")
                after = page.evaluate("() => [innerWidth,innerHeight,devicePixelRatio,visualViewport.scale]")
                self.assertEqual(before[:3], after[:3])
                sample = page.evaluate("window.fixtureSample")
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], "visual-viewport-resized")
                self.assertEqual(sample["before"]["viewport"], sample["after"]["viewport"])
                self.assertEqual(sample["before"]["backingSize"], sample["after"]["backingSize"])
                self.assertNotEqual(sample["before"]["visualViewport"], sample["after"]["visualViewport"])
                page.wait_for_timeout(350)
                zoomed = page.evaluate(PROBE.SAMPLE)
                self.assertTrue(zoomed["complete"], zoomed)
                self.assertGreater(zoomed["before"]["visualViewport"][-1], 1)
                cdp.send("Emulation.setPageScaleFactor", {"pageScaleFactor":1})
                page.wait_for_function("visualViewport.scale === 1")
                page.wait_for_timeout(350)
                self.assertTrue(page.evaluate(PROBE.SAMPLE)["complete"])
            finally:
                browser.close()

    def test_unfocused_window_and_page_lifecycle_interruptions_are_not_complete(self):
        for scenario, reason in (
            ("windowed-blurred", "windowed-not-focused"),
            ("pagehide", "page-hidden-by-lifecycle"),
            ("freeze", "page-frozen"),
        ):
            with self.subTest(scenario=scenario):
                sample = self.sample(scenario)
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], reason)
                self.assertEqual(sample["before"], sample["after"])

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_synthetic_lifecycle_and_initial_focus_guard(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                page = browser.new_page(viewport={"width":1024,"height":768})
                page.set_content('<div class="emscripten_border"><canvas width="640" height="480"></canvas></div>')
                # Explicit synthetic focus state: not physical browser focus.
                page.evaluate("() => { document.hasFocus = () => false; }")
                sample = page.evaluate(PROBE.SAMPLE)
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], "windowed-not-focused")
                self.assertEqual(sample["rafCallbacks"], 0)
                page.evaluate("() => { delete document.hasFocus; }")
                for event, reason in (("pagehide", "page-hidden-by-lifecycle"),
                                      ("freeze", "page-frozen")):
                    with self.subTest(event=event):
                        page.evaluate("""event => setTimeout(() => {
                            (event === 'pagehide' ? window : document).dispatchEvent(new Event(event));
                        },250)""", event)
                        sample = page.evaluate(PROBE.SAMPLE)
                        self.assertFalse(sample["complete"], sample)
                        self.assertEqual(sample["reason"], reason)
                        self.assertEqual(sample["before"], sample["after"])
                self.assertTrue(page.evaluate(PROBE.SAMPLE)["complete"])
            finally:
                browser.close()

    def test_transient_surface_detachment_invalidates_restored_geometry(self):
        for scenario in ("canvas-detached", "ancestor-detached", "pending-detachment"):
            with self.subTest(scenario=scenario):
                sample = self.sample(scenario)
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], "canvas-surface-detached")
                self.assertEqual(sample["before"], sample["after"])

    def test_unrelated_child_removal_does_not_interrupt_surface_sample(self):
        sample = self.sample("unrelated-detached")
        self.assertTrue(sample["complete"], sample)

    def test_canvas_css_visibility_is_required_even_with_unchanged_rectangles(self):
        for scenario, reason, fullscreen in (
            ("css-hidden", "canvas-not-visible", False),
            ("full-css-hidden", "canvas-not-visible", True),
            ("css-later-hidden", "canvas-not-visible", False),
            ("visibility-api-missing", "canvas-visibility-unavailable", False),
            ("visibility-api-error", "canvas-visibility-unavailable", False),
        ):
            with self.subTest(scenario=scenario):
                sample = self.sample(scenario, fullscreen=fullscreen)
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], reason)
                self.assertEqual(sample["before"]["canvasRect"], sample["after"]["canvasRect"])

    def test_stable_sample_requires_positive_visual_viewport_overlap(self):
        for scenario in ("canvas-offscreen-left", "canvas-offscreen-bottom", "visual-panned-off-canvas"):
            with self.subTest(scenario=scenario):
                sample = self.sample(scenario)
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], "canvas-outside-visual-viewport")
                self.assertEqual(sample["rafCallbacks"], 0)
                self.assertTrue(sample["before"]["canvasVisible"])
                self.assertEqual(sample["before"]["canvasViewportOverlap"], [0,0])
        # A partly cropped game still supports a scheduling sample; report
        # the actual rectangle intersection rather than claiming full view.
        sample=self.sample("canvas-partially-visible")
        self.assertTrue(sample["complete"],sample)
        self.assertEqual(sample["before"]["canvasViewportOverlap"],[160,120])
        self.assertEqual(sample["after"]["canvasViewportOverlap"],[160,120])
        normal=self.sample("normal")
        self.assertEqual(normal["before"]["canvasViewportOverlap"],[320,240])

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_offscreen_and_partially_cropped_canvas_geometry(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                page = browser.new_page(viewport={"width":390,"height":844})
                def install(left,top):
                    page.set_content(f"""<style>body{{margin:0}}
                      .emscripten_border{{position:fixed;left:{left}px;top:{top}px;width:320px;height:240px}}
                      canvas{{display:block;width:320px;height:240px}}</style>
                      <div class="emscripten_border"><canvas width="640" height="480"></canvas></div>""")
                # Native checkVisibility says true here although no area of
                # the canvas is inside the mobile-width visual viewport.
                for left,top in ((-320,0),(0,844)):
                    with self.subTest(left=left,top=top):
                        install(left,top)
                        sample=page.evaluate(PROBE.SAMPLE)
                        self.assertTrue(sample["before"]["canvasVisible"],sample)
                        self.assertFalse(sample["complete"],sample)
                        self.assertEqual(sample["reason"],"canvas-outside-visual-viewport")
                        self.assertEqual(sample["rafCallbacks"],0)
                        self.assertEqual(sample["before"]["canvasViewportOverlap"],[0,0])
                install(-160,-120)
                sample=page.evaluate(PROBE.SAMPLE)
                self.assertTrue(sample["complete"],sample)
                self.assertEqual(sample["before"]["canvasViewportOverlap"],[160,120])
                self.assertEqual(sample["after"]["canvasViewportOverlap"],[160,120])
            finally:
                browser.close()

    def test_surface_presentation_changes_invalidate_restored_geometry(self):
        for scenario in ("presentation-transient", "ancestor-presentation", "pending-presentation"):
            with self.subTest(scenario=scenario):
                sample = self.sample(scenario)
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], "canvas-presentation-changed")
                self.assertEqual(sample["before"], sample["after"])
        self.assertTrue(self.sample("unrelated-presentation")["complete"])

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_canvas_css_visibility_and_transient_presentation(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                page = browser.new_page(viewport={"width":1024,"height":768})
                # Keep one fixed, non-scrolling document across all cases.
                # Repeated set_content() can leave a queued viewport resize
                # from the preceding document, masking the presentation
                # event that this fixture is intended to test.
                page.set_content("""<!doctype html><style>
                    html,body{margin:0;overflow:hidden}
                    .emscripten_border,canvas{display:block;width:640px;height:480px}
                    </style><div id="wrapper"><div class="emscripten_border">
                    <canvas width="640" height="480"></canvas></div>
                    <div id="unrelated"></div></div>""")
                def settle():
                    # Drain initial rendering/resize delivery BEFORE the
                    # actual measurement, with a bounded real-frame wait.
                    # No resize listener is suppressed during SAMPLE.
                    viewport = page.evaluate("""() => new Promise((resolve,reject) => {
                        const timer=setTimeout(()=>reject(Error('fixture layout did not settle')),2000);
                        requestAnimationFrame(()=>requestAnimationFrame(()=>{
                            clearTimeout(timer);
                            resolve([innerWidth,innerHeight,visualViewport.width,visualViewport.height]);
                        }));
                    })""")
                    self.assertEqual(viewport, [1024,768,1024,768])

                for css in ("opacity:0", "visibility:hidden"):
                    with self.subTest(css=css):
                        page.evaluate("css => document.querySelector('#wrapper').style.cssText=css", css)
                        settle()
                        sample = page.evaluate(PROBE.SAMPLE)
                        self.assertFalse(sample["complete"], sample)
                        self.assertEqual(sample["reason"], "canvas-not-visible")
                        self.assertGreater(sample["before"]["canvasRect"][2], 0)
                page.evaluate("() => document.querySelector('#wrapper').style.cssText=''")
                settle()

                def sampled_mutation(selector, transient):
                    # Register the real SAMPLE and the stimulus in the SAME
                    # evaluation. The sampler's first rAF is queued before
                    # the mutation rAF, so automation/IPC delay cannot fire
                    # the mutation before the sampler's observers exist.
                    receipt = page.evaluate("""async ({source,selector,transient}) => {
                        const node=document.querySelector(selector);
                        const pending=eval('('+source+')')(false);
                        const applied=await new Promise((resolve,reject)=>{
                            const timer=setTimeout(()=>reject(Error('fixture mutation frame not delivered')),2000);
                            requestAnimationFrame(()=>{
                                clearTimeout(timer);
                                node.style.opacity='0';
                                if(transient)node.style.opacity='1';
                                resolve(node.style.opacity);
                            });
                        });
                        return {sample:await pending,applied};
                    }""", {"source": PROBE.SAMPLE, "selector": selector, "transient": transient})
                    self.assertEqual(receipt["applied"], "1" if transient else "0")
                    return receipt["sample"]

                sample = sampled_mutation("#wrapper", True)
                self.assertFalse(sample["complete"], sample)
                self.assertEqual(sample["reason"], "canvas-presentation-changed", sample)
                self.assertGreater(sample["rafCallbacks"], 0, sample)
                self.assertEqual(sample["before"], sample["after"])
                settle()
                unrelated = sampled_mutation("#unrelated", False)
                self.assertTrue(unrelated["complete"], unrelated)
            finally:
                browser.close()

    def test_fullscreen_stable_interval_requires_actual_canvas_target(self):
        sample = self.sample("full-stable", fullscreen=True)
        self.assertTrue(sample["complete"], sample)
        self.assertTrue(sample["before"]["fullscreen"])
        self.assertTrue(sample["after"]["fullscreen"])
        self.assertEqual(sample["observedSpanMs"], 6000)
        for scenario, reason in (("full-missing", "fullscreen-inactive"),
                                 ("full-unrelated", "fullscreen-canvas-outside"),
                                 ("full-blurred", "fullscreen-not-focused")):
            with self.subTest(scenario=scenario):
                sample = self.sample(scenario, fullscreen=True)
                self.assertFalse(sample["complete"])
                self.assertEqual(sample["reason"], reason)

    def test_fullscreen_measurement_invalidates_exit_replacement_and_backing_mutation(self):
        for scenario, reason in (("full-exit", "fullscreen-changed"),
                                 ("full-replaced", "geometry-or-visibility-changed"),
                                 ("full-backing", "canvas-backing-changed")):
            with self.subTest(scenario=scenario):
                sample = self.sample(scenario, fullscreen=True)
                self.assertFalse(sample["complete"])
                self.assertEqual(sample["reason"], reason)

    def test_manual_fullscreen_observation_never_requests_resize_or_fullscreen(self):
        from unittest.mock import patch
        from playwright.sync_api import Error
        class Page:
            def __init__(self):
                self.fullscreen = False
                self.calls = []
                self.clock = 0
                self.pending = None
                self.sample_failure = False
                self.state_failure = False
            def evaluate(self, expression, mode=None):
                if expression == PROBE.SAMPLE:
                    self.calls.append(("sample", mode))
                    if self.sample_failure:
                        self.sample_failure = False
                        raise Error("controlled diagnostic unavailable")
                    return {"complete": self.fullscreen == mode}
                if expression != "() => !!document.fullscreenElement":
                    raise AssertionError("Unexpected browser action")
                self.calls.append(("state", self.fullscreen))
                if self.state_failure:
                    self.state_failure = False
                    raise Error("controlled delayed DOM observation unavailable")
                return self.fullscreen
            def wait_for_function(self, *_args, **_kwargs):
                raise Error("Refused to evaluate a string as JavaScript under CSP")
            def wait_for_timeout(self, milliseconds):
                self.calls.append(("wait", milliseconds))
                self.clock += milliseconds / 1000
                if self.pending is not None:
                    self.fullscreen, self.pending = self.pending, None

        page = Page()
        boundaries = []
        def operator(prompt):
            self.assertIn("browser", prompt)
            # The user has not acted at the first observation. Exercise the
            # delayed transition, not just the already-true poll fast path.
            page.pending = not page.fullscreen
        with patch("time.monotonic", lambda: page.clock):
            result = PROBE.sample_manual_fullscreen(page, operator, lambda: boundaries.append(page.fullscreen))
        self.assertEqual(result, {"fullscreen": {"complete": True}, "windowed": {"complete": True}})
        self.assertEqual(page.calls, [("state", False), ("state", False), ("wait", 100),
                                     ("state", True), ("wait", 1000), ("sample", True),
                                     ("state", True), ("wait", 100), ("state", False),
                                     ("wait", 1000), ("sample", False)])
        self.assertEqual(boundaries, [False, True, True, False, False])

        page = Page()
        def reject_after_entry():
            if page.fullscreen:
                raise RuntimeError("fixture isolation failure")
        with patch("time.monotonic", lambda: page.clock), self.assertRaisesRegex(RuntimeError, "isolation failure"):
            PROBE.sample_manual_fullscreen(page, operator, reject_after_entry)
        self.assertNotIn(("sample", True), page.calls)

        page = Page()
        prompts = []
        # No actual entry was observed; ordinary windowed state must not
        # be advertised as a returned-windowed transition.
        with patch("time.monotonic", lambda: page.clock):
            result = PROBE.sample_manual_fullscreen(page, prompts.append, lambda: None)
        self.assertEqual(result["fullscreen"], {"complete": False, "reason": "fullscreen-entry-timeout"})
        self.assertEqual(result["windowed"], {"complete": False, "reason": "transition-not-observed"})
        self.assertEqual(len(prompts), 1)
        self.assertNotIn(("sample", False), page.calls)
        self.assertLessEqual(page.clock, 30.001)

        page = Page()
        def enter_only(_):
            page.fullscreen = True
        with patch("time.monotonic", lambda: page.clock):
            result = PROBE.sample_manual_fullscreen(page, enter_only, lambda: None)
        self.assertTrue(result["fullscreen"]["complete"])
        self.assertEqual(result["windowed"], {"complete": False, "reason": "fullscreen-exit-timeout"})
        page.fullscreen = True
        result = PROBE.sample_manual_fullscreen(page, lambda _: self.fail("unexpected prompt"), lambda: None)
        self.assertEqual(result["fullscreen"], {"complete": False, "reason": "already-fullscreen-at-start"})
        self.assertEqual(result["windowed"], {"complete": False, "reason": "transition-not-observed"})

        page = Page()
        page.sample_failure = True
        with patch("time.monotonic", lambda: page.clock):
            result = PROBE.sample_manual_fullscreen(page, operator, lambda: None)
        self.assertEqual(result["fullscreen"], {"complete": False, "reason": "fullscreen-sample-unavailable"})
        self.assertTrue(result["windowed"]["complete"])

        page = Page()
        def unavailable(prompt):
            page.state_failure = True
        with patch("time.monotonic", lambda: page.clock):
            result = PROBE.sample_manual_fullscreen(page, unavailable, lambda: None)
        self.assertEqual(result["fullscreen"], {"complete": False, "reason": "fullscreen-observation-unavailable"})
        self.assertEqual(result["windowed"], {"complete": False, "reason": "transition-not-observed"})

        page = Page()
        page.sample_failure = True
        def reject_after_sample_failure():
            if ("sample", True) in page.calls:
                raise RuntimeError("fixture post-error isolation failure")
        with patch("time.monotonic", lambda: page.clock), self.assertRaisesRegex(RuntimeError, "post-error isolation failure"):
            PROBE.sample_manual_fullscreen(page, operator, reject_after_sample_failure)

    def test_fullscreen_cli_requires_headed_manual_session(self):
        from types import SimpleNamespace
        args = SimpleNamespace(manual=False, sample_host_performance=False,
            sample_fullscreen_performance=True, preload_generated_save=None, save_sha256=None)
        with self.assertRaisesRegex(ValueError, "private headed"):
            GAMEPLAY.private_host_command(args)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_manual_fullscreen_geometry_and_exit(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                page = browser.new_page(viewport={"width": 900, "height": 600})
                # Same script policy as the private runtime, with no general
                # eval permission. Delay both real browser transitions so the
                # actual manual observer must wait after a false first read.
                page.set_content("""<meta http-equiv="Content-Security-Policy"
                  content="default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'">
                  <button id="enter">Fullscreen</button>
                  <div class="emscripten_border"><canvas id="canvas" width="640" height="480"></canvas>
                  <button id="exit">Exit</button></div>
                  <style>.emscripten_border:fullscreen {display:grid;place-items:center}
                  canvas {display:block;max-width:100%;max-height:100%;object-fit:contain}</style>
                  <script>
                    window.fixtureEvalBlocked=false;
                    try {window.eval('1')} catch {window.fixtureEvalBlocked=true}
                    document.querySelector('#enter').onclick=()=>setTimeout(
                      ()=>document.querySelector('.emscripten_border').requestFullscreen(), 500);
                    document.querySelector('#exit').onclick=()=>setTimeout(
                      ()=>document.exitFullscreen(), 500);
                  </script>""")
                self.assertTrue(page.evaluate("() => window.fixtureEvalBlocked"))
                prompts = []
                def operator(prompt):
                    prompts.append(prompt)
                    page.click("#enter" if len(prompts) == 1 else "#exit")
                result = PROBE.sample_manual_fullscreen(page, operator, lambda: None)
                self.assertEqual(len(prompts), 2)
                sample = result["fullscreen"]
                self.assertTrue(sample["complete"], sample)
                self.assertTrue(sample["before"]["fullscreen"])
                self.assertTrue(sample["after"]["fullscreen"])
                self.assertEqual(sample["before"]["backingSize"], [640,480])
                sample = result["windowed"]
                self.assertTrue(sample["complete"], sample)
                self.assertFalse(sample["before"]["fullscreen"])
                self.assertFalse(sample["after"]["fullscreen"])
                self.assertEqual(page.viewport_size, {"width":900,"height":600})
            finally:
                browser.close()

    def test_observer_absence_explicitly_reported(self):
        sample=self.sample("no-geometry-observers")
        self.assertFalse(sample["complete"])
        self.assertEqual(sample["reason"],"geometry-observers-unavailable")
        self.assertFalse(sample["geometryObserversSupported"])

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_transient_canvas_backing_resize_invalidates_sample(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser=launch_native_chromium(playwright)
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

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_transient_surface_detachment_invalidates_sample(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                page = browser.new_page(viewport={"width":1024,"height":768})
                for selector in ("canvas", "#wrapper"):
                    with self.subTest(selector=selector):
                        page.set_content('<div id="wrapper"><div class="emscripten_border"><canvas id="canvas" width="640" height="480"></canvas></div></div>')
                        page.evaluate("""selector => setTimeout(() => {
                          const node=document.querySelector(selector);
                          const parent=node.parentNode, next=node.nextSibling;
                          node.remove(); parent.insertBefore(node,next);
                        },250)""", selector)
                        sample = page.evaluate(PROBE.SAMPLE)
                        self.assertFalse(sample["complete"], sample)
                        self.assertEqual(sample["reason"], "canvas-surface-detached")
                        self.assertEqual(sample["before"]["canvasRect"], sample["after"]["canvasRect"])
            finally:
                browser.close()

    def test_manual_desktop_mobile_waits_for_foreground_and_rechecks_isolation(self):
        from unittest.mock import patch
        class ManualPage(FakePage):
            def __init__(self, focus_after=0.3, lose_after_sample=False, fullscreen=False, failure=None):
                super().__init__({"complete": True, "reason": "complete"}, fullscreen=fullscreen, failure=failure)
                self.clock = 0
                self.focus_after = focus_after
                self.lose_after_sample = lose_after_sample
                self.samples = 0
                self.timeline = []
            def evaluate(self, expression):
                if expression == PROBE.WINDOWED_FOREGROUND_JS:
                    self.timeline.append("observe")
                    return {"visible": True, "focused": self.clock >= self.focus_after and
                            not (self.lose_after_sample and self.samples), "fullscreen": self.fullscreen}
                if expression == PROBE.SAMPLE:
                    self.samples += 1
                    self.timeline.append("sample")
                return super().evaluate(expression)
            def set_viewport_size(self, size):
                self.timeline.append(("resize", self.clock, size))
                super().set_viewport_size(size)
            def wait_for_timeout(self, ms):
                self.clock += ms / 1000
                super().wait_for_timeout(ms)

        page = ManualPage()
        with patch("time.monotonic", lambda: page.clock):
            receipt = PROBE.sample_manual_host_performance(page, lambda: page.timeline.append("boundary"))
        self.assertTrue(receipt["available"])
        self.assertEqual(len(receipt["samples"]), 3)
        self.assertEqual(page.timeline[0], "boundary")
        self.assertEqual(page.timeline[-1], "boundary")
        self.assertTrue(all(row[1] >= 0.3 for row in page.timeline if isinstance(row, tuple)))
        self.assertEqual(page.viewport_size, {"width": 900, "height": 600})

        page = ManualPage(focus_after=100)
        with patch("time.monotonic", lambda: page.clock):
            receipt = PROBE.sample_manual_host_performance(page, lambda: page.timeline.append("boundary"))
        self.assertEqual(receipt, {"available": False, "reason": "windowed-focus-timeout", "samples": []})
        self.assertEqual(page.sizes, [])
        self.assertEqual(page.samples, 0)
        self.assertLessEqual(page.clock, 30.001)
        self.assertEqual(page.timeline.count("boundary"), 2)

        page = ManualPage(fullscreen=True)
        with patch("time.monotonic", lambda: page.clock):
            receipt = PROBE.sample_manual_host_performance(page, lambda: None)
        self.assertEqual(receipt["reason"], "fullscreen-active")
        self.assertEqual(page.sizes, [])

        page = ManualPage(lose_after_sample=True)
        with patch("time.monotonic", lambda: page.clock):
            receipt = PROBE.sample_manual_host_performance(page, lambda: None)
        self.assertTrue(receipt["available"])
        self.assertEqual(receipt["samples"][0]["complete"], True)
        self.assertEqual(receipt["samples"][1]["reason"], "windowed-focus-lost")
        self.assertEqual(page.sizes, [{"width": 1024, "height": 768}, {"width": 900, "height": 600}])

        for failure in (None, RuntimeError("private diagnostic details")):
            page = ManualPage(failure=failure)
            def verify():
                if page.samples:
                    raise RuntimeError("terminal isolation failure")
            with patch("time.monotonic", lambda: page.clock), self.assertRaisesRegex(RuntimeError, "terminal isolation failure"):
                PROBE.sample_manual_host_performance(page, verify)
            self.assertEqual(page.viewport_size, {"width": 900, "height": 600})

        page = ManualPage(failure=RuntimeError("private diagnostic details"))
        with patch("time.monotonic", lambda: page.clock):
            receipt = PROBE.sample_manual_host_performance(page, lambda: page.timeline.append("boundary"))
        self.assertEqual(receipt, {"available": False, "reason": "host-sample-unavailable", "samples": []})
        self.assertEqual(page.timeline[-1], "boundary")
        self.assertNotIn("private diagnostic details", repr(receipt))

    def test_interrupted_mobile_resize_offers_windowed_restoration(self):
        class Interrupted(FakePage):
            def __init__(self):
                super().__init__({"complete": True, "reason": "complete"})
                self.timeline = []
            def evaluate(self, expression):
                if expression == PROBE.WINDOWED_FOREGROUND_JS:
                    return {"visible": True, "focused": True, "fullscreen": self.fullscreen}
                return super().evaluate(expression)
            def set_viewport_size(self, size):
                self.assert_windowed()
                self.timeline.append(("resize", size))
                super().set_viewport_size(size)
            def assert_windowed(self):
                if self.fullscreen:
                    raise AssertionError("Never resize a fullscreen page")
            def wait_for_timeout(self, _):
                if self.viewport_size == {"width": 390, "height": 844}:
                    self.fullscreen = True

        for outcome in ("restore", "skip", "still-fullscreen", "unknown", "isolation-failed"):
            with self.subTest(outcome=outcome):
                page = Interrupted()
                def operator(prompt):
                    self.assertIn("original windowed viewport", prompt)
                    self.assertTrue(page.fullscreen)
                    self.assertEqual(page.viewport_size, {"width": 390, "height": 844})
                    page.timeline.append("operator")
                    if outcome == "skip":
                        return "skip"
                    if outcome != "still-fullscreen":
                        page.fullscreen = False
                    if outcome == "unknown":
                        page.evaluate = lambda _: None
                    return ""
                def verify():
                    page.timeline.append("boundary")
                    if outcome == "isolation-failed" and "operator" in page.timeline:
                        raise RuntimeError("terminal isolation failure")
                if outcome == "isolation-failed":
                    with self.assertRaisesRegex(RuntimeError, "terminal isolation failure"):
                        PROBE.sample_manual_host_performance(page, verify, operator=operator)
                    self.assertEqual(page.viewport_size, {"width": 390, "height": 844})
                    continue
                receipt = PROBE.sample_manual_host_performance(page, verify, operator=operator)
                self.assertFalse(receipt["samples"][-1]["complete"])
                self.assertEqual(receipt["samples"][-1]["reason"], "fullscreen-active")
                self.assertEqual(page.timeline[-1], "boundary")
                if outcome == "restore":
                    self.assertEqual(receipt["viewportRestoration"], "restored")
                    self.assertEqual(page.viewport_size, {"width": 900, "height": 600})
                    self.assertEqual(page.sizes[-1], {"width": 900, "height": 600})
                    self.assertGreater(page.timeline.index(("resize", {"width": 900, "height": 600})),
                                       page.timeline.index("operator"))
                else:
                    self.assertEqual(receipt["viewportRestoration"],
                                     {"skip": "declined", "still-fullscreen": "fullscreen-active",
                                      "unknown": "fullscreen-observation-unavailable"}[outcome])
                    self.assertEqual(page.viewport_size, {"width": 390, "height": 844})
                    self.assertEqual(len(page.sizes), 2)

        page = Interrupted()
        receipt = PROBE.sample_manual_host_performance(page, lambda: None)
        self.assertEqual(receipt["viewportRestoration"], "operator-required")
        self.assertEqual(page.viewport_size, {"width": 390, "height": 844})

    def test_interrupted_viewport_restoration_requires_exact_readback(self):
        original = {"width": 900, "height": 600}
        mobile = {"width": 390, "height": 844}
        for scenario in ("already-restored", "resize-no-effect", "resize-failure", "fullscreen-reentered"):
            with self.subTest(scenario=scenario):
                page = FakePage({})
                page.viewport_size = original if scenario == "already-restored" else mobile
                def attempt(size):
                    page.sizes.append(size)
                    if scenario == "resize-failure":
                        raise RuntimeError("private browser detail")
                    if scenario == "fullscreen-reentered":
                        page.viewport_size = size
                        page.fullscreen = True
                page.set_viewport_size = attempt
                status = PROBE.restore_interrupted_windowed_viewport(
                    page, original, lambda _: "", lambda: None)
                self.assertEqual(status, {
                    "already-restored": "restored",
                    "resize-no-effect": "windowed-restoration-unconfirmed",
                    "resize-failure": "windowed-restoration-unavailable",
                    "fullscreen-reentered": "windowed-restoration-unconfirmed",
                }[scenario])
                self.assertEqual(len(page.sizes), 0 if scenario == "already-restored" else 1)

    @unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_PERF_FIXTURE"), "optional synthetic Chromium qualification")
    def test_native_restore_mobile_viewport_after_operator_fullscreen_exit(self):
        from playwright.sync_api import sync_playwright
        with sync_playwright() as playwright:
            browser = launch_native_chromium(playwright)
            try:
                original = {"width": 900, "height": 600}
                mobile = {"width": 390, "height": 844}
                page = browser.new_page(viewport=original)
                page.set_content("""<button id="enter">Fullscreen</button>
                  <div class="emscripten_border"><canvas width="640" height="480"></canvas>
                  <button id="exit">Exit</button></div>
                  <script>
                    document.querySelector('#enter').onclick=()=>document.querySelector('.emscripten_border').requestFullscreen();
                    document.querySelector('#exit').onclick=()=>document.exitFullscreen();
                  </script>""")
                page.set_viewport_size(mobile)
                page.click("#enter")
                page.wait_for_function("() => !!document.fullscreenElement")
                self.assertEqual(page.viewport_size, mobile)
                def operator(_):
                    self.assertTrue(page.evaluate("() => !!document.fullscreenElement"))
                    page.click("#exit")
                    page.wait_for_function("() => !document.fullscreenElement")
                    return ""
                self.assertEqual(PROBE.restore_interrupted_windowed_viewport(
                    page, original, operator, lambda: None), "restored")
                self.assertFalse(page.evaluate("() => !!document.fullscreenElement"))
                self.assertEqual(page.viewport_size, original)
            finally:
                browser.close()

    def test_manual_windowed_state_observation_cannot_implicitly_activate_sampling(self):
        from unittest.mock import patch
        from playwright.sync_api import Error
        for state in (None, {}, {"visible": True, "focused": 1, "fullscreen": False},
                      {"visible": True, "focused": True, "fullscreen": False, "extra": False},
                      Error("private browser detail")):
            with self.subTest(state=type(state).__name__):
                calls = []
                class Page:
                    def evaluate(self, expression):
                        self.assert_expression(expression)
                        calls.append("observe")
                        if isinstance(state, Exception):
                            raise state
                        return state
                    def assert_expression(self, expression):
                        if expression != PROBE.WINDOWED_FOREGROUND_JS:
                            raise AssertionError("Unexpected browser evaluation")
                    def set_viewport_size(self, _):
                        raise AssertionError("An unqualified state cannot resize")
                with patch("time.monotonic", return_value=0):
                    result = PROBE.sample_manual_host_performance(Page(), lambda: calls.append("boundary"))
                self.assertEqual(result, {"available": False, "reason": "windowed-focus-observation-unavailable", "samples": []})
                self.assertEqual(calls, ["boundary", "observe", "boundary"])

        class Unopened:
            def evaluate(self, _):
                raise AssertionError("Never observe after terminal preflight")
        def terminal():
            raise RuntimeError("isolation rejected")
        with self.assertRaisesRegex(RuntimeError, "isolation rejected"):
            PROBE.sample_manual_host_performance(Unopened(), terminal)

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
            browser = launch_native_chromium(playwright)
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
