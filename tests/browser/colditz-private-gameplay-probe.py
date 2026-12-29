"""Explicit private developer probe; not part of public CI and not a gameplay pass.

Use only a lawfully held original folder and independently verified runtime.
No files are uploaded or screenshots saved. Explicit manual local checkpoint
export is optional. The compatibility probe is deliberately diagnostic, not
installed in the CCG page or loopback host.
"""
import argparse
from contextlib import contextmanager
import io
import hashlib
import importlib.util
from pathlib import Path
import subprocess
import queue
import threading
import time
from urllib.parse import urlsplit

REPO = Path(__file__).resolve().parents[2]
PRIVATE_APP = "ccg-colditz-private.zip"
# Independent exact guarded ZIP receipt (previous genuine 48-entry/CRC check
# and exact original-folder package verification). No game bytes in this file.
GUARDED_PACKAGE_SIZE = 1707445
GUARDED_PACKAGE_SHA = "bd8dee937f2dab2b2280cde4d90f35d1c2fd0f95046268c9c1dfd494d5a38c0a"
PACKAGE_READBACK_JS = """async () => {
    const path = '/ccg-colditz-private.zip';
    const size = 1707445;
    const info = FS.lstat(path);
    if (!FS.isFile(info.mode) || info.size !== size)
      throw Error('Unexpected private package size/type');
    // Bound the read independently of the stat. Return only a size/digest
    // receipt across DevTools, never the original application byte array.
    const bytes = new Uint8Array(size + 1);
    const stream = FS.open(path, 0);
    let count;
    try { count = FS.read(stream, bytes, 0, bytes.length, 0); }
    finally { FS.close(stream); }
    if (count !== size) throw Error('Private package read length mismatch');
    const hash = await crypto.subtle.digest('SHA-256', bytes.subarray(0, size));
    return {size: count, sha: Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2,'0')).join('')};
}"""

# The private launch uses an ephemeral browser context and a memory-only
# guest filesystem. A clean IndexedDB count alone cannot establish that the
# observed document did not use other browser stores. Return counts only,
# never storage names, keys, values or contents. These are boundary samples,
# not continuous surveillance or proof that transient writes did not occur.
STORAGE_TYPES = ("IndexedDB", "localStorage", "sessionStorage", "CacheStorage")
STORAGE_READBACK_JS = """async () => {
    const [databases, cacheNames] = await Promise.all([indexedDB.databases(), caches.keys()]);
    return {IndexedDB: databases.length, localStorage: localStorage.length,
            sessionStorage: sessionStorage.length, CacheStorage: cacheNames.length};
}"""

# Private headed qualification shows an enabled Start control while asynchronous
# package/storage and optional original-save checks are still running. Block
# Start-button click activation until the common verified path arms exactly one
# trusted click. This is an accidental-start interlock, not a sandbox against
# arbitrary script or direct guest API calls; the pinned runtime's auto=false
# and transport/package/document boundaries remain mandatory.
START_INTERLOCK_JS = """(() => {
    let armedElement = null, armedOnce = false, consumed = false;
    window.addEventListener('click', event => {
      const target = event.composedPath().find(node => node?.id === 'startbtn');
      if (!target) return;
      if (target === armedElement && target === document.getElementById('startbtn') &&
          target.isConnected && !target.disabled && !target.hidden &&
          event.isTrusted && !consumed) {
        consumed = true;
        armedElement = null;
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    }, true);
    globalThis.ccgPrivateStartInterlock = Object.freeze({
      arm() {
        const start = document.getElementById('startbtn');
        if (armedOnce || consumed || !start?.isConnected || start.disabled ||
            start.hidden || !start.getClientRects().length) return false;
        armedOnce = true;
        armedElement = start;
        return true;
      },
      finish() {
        armedElement = null;
        return consumed;
      }
    });
})();"""
ARM_START_JS = "() => globalThis.ccgPrivateStartInterlock?.arm() === true"
FINISH_START_JS = "() => globalThis.ccgPrivateStartInterlock?.finish() === true"

START_MARKERS = ("Use Storage mode: MEMORY", "Use Root FS storage mode: MEMORY",
                 "networking disabled")
# Filename is consistent with other private Colditz probes (hyphenated).
save_spec = importlib.util.spec_from_file_location("colditz_save_transfer", Path(__file__).with_name("colditz-private-save-transfer.py"))
save_transfer = importlib.util.module_from_spec(save_spec)
save_spec.loader.exec_module(save_transfer)
audio_spec = importlib.util.spec_from_file_location("colditz_audio_diagnostics", Path(__file__).with_name("colditz_audio_diagnostics.py"))
audio_diagnostics = importlib.util.module_from_spec(audio_spec)
audio_spec.loader.exec_module(audio_diagnostics)


def recorded_backup_manifest(selection):
    """Use the existing pinned 220ms manifest for this optional backup session."""
    recorded = REPO / "docs/ai-work/colditz-boxedwine-164-keypad-audio220-candidate.json"
    expected = recorded.read_bytes()
    with Path(selection).open("rb") as stream:
        if stream.read(len(expected) + 1) != expected:
            raise ValueError("Resumption backup requires the exact recorded 220ms runtime manifest")
    return recorded


def private_host_command(args):
    if bool(args.preload_generated_save) != bool(args.save_sha256):
        raise ValueError("Provide both the private generated save and its independently recorded SHA-256")
    if (args.sample_host_performance or getattr(args, "sample_fullscreen_performance", False)) and not args.manual:
        raise ValueError("Host performance requires a private headed gameplay session")
    if args.preload_generated_save and not args.manual:
        raise ValueError("Save transfer requires a private headed manual qualification")
    if getattr(args, "export_generated_save", None) and (not args.manual or not args.browser_local_folder):
        raise ValueError("Checkpoint export requires private manual browser-local-folder qualification")
    manifest = args.manifest
    if getattr(args, "offer_resumption_backup", False):
        if not getattr(args, "export_generated_save", None):
            raise ValueError("Resumption backup requires explicit manual checkpoint export")
        # The private host receives the same fixed manifest as the existing
        # portable backup tool, not a separately selectable candidate.
        manifest = recorded_backup_manifest(manifest)
    if args.experimental_drop_guard and not args.experimental_audio:
        raise ValueError("Drop guard trial requires explicit experimental audio mode")
    if args.browser_local_folder:
        # This exact existing candidate always applies the opt-in guard and
        # pinned audio worklet. Do not silently switch the package variant.
        if not args.experimental_drop_guard or not args.experimental_audio:
            raise ValueError("Browser-local folder mode requires explicit audio and drop guard opt-in")
        return ["node", str(REPO / "scripts/colditz-runtime-host.mjs"),
                "--reviewed-runtime-browser-folder-rehearsal", str(args.runtime), str(manifest)]
    return ["node", str(REPO / "scripts/colditz-runtime-host.mjs"),
            ("--reviewed-runtime-drop-guard-rehearsal" if args.experimental_drop_guard else
             "--reviewed-runtime-audio-rehearsal" if args.experimental_audio else
             "--reviewed-runtime-rehearsal"), str(args.original), str(args.runtime), str(manifest)]


@contextmanager
def private_runtime_host(command, *, startup_timeout=120, shutdown_timeout=10):
    """Bound loopback host readiness and always reap our own child process.

    Only the first listening URL leaves the stdout reader; do not retain
    subsequent host output or allow a full pipe to stall the local rehearsal.
    The browser still checks the exact document and all isolation boundaries.
    """
    host = subprocess.Popen(command, stdout=subprocess.PIPE, text=True)
    ready = queue.Queue(maxsize=1)

    def drain():
        reported = False
        try:
            for line in host.stdout:
                if not reported and line.startswith("http://127.0.0.1:"):
                    ready.put(line.strip())
                    reported = True
        except (OSError, UnicodeError):
            pass
        finally:
            if not reported:
                ready.put(None)

    reader = threading.Thread(target=drain, daemon=True, name="colditz-local-host-output")
    try:
        reader.start()
        try:
            url = ready.get(timeout=startup_timeout)
        except queue.Empty:
            raise RuntimeError("Private runtime startup timed out before a listening URL") from None
        if not url or host.poll() is not None:
            raise RuntimeError("Private runtime exited before a usable listening URL")
        yield url
    finally:
        # The host is the child we launched, not an existing user's process.
        # Reap even if it exited early, or kill only this child if it cannot
        # finish its normal signal handler within the shutdown budget.
        if host.poll() is None:
            host.terminate()
        try:
            host.wait(timeout=shutdown_timeout)
        except subprocess.TimeoutExpired:
            host.kill()
            host.wait(timeout=shutdown_timeout)
        if reader.ident is not None:
            reader.join(timeout=shutdown_timeout)
            if reader.is_alive():
                raise RuntimeError("Private runtime output did not close after shutdown")
        host.stdout.close()


@contextmanager
def private_browser(playwright, *, headless, executable_path):
    """Own one browser, before the caller prepares private files or a host."""
    try:
        browser = playwright.chromium.launch(
            headless=headless, executable_path=executable_path)
    except Exception:
        print("Selected Chromium could not launch; private runtime host was not "
              "started and no generated-save bytes were read. Restore a usable "
              "local Chromium executable before retrying.", flush=True)
        raise
    try:
        yield browser
    finally:
        browser.close()


@contextmanager
def private_browser_host_session(playwright, args, command):
    """Establish the selected browser before reading saves or starting a host.

    Keep the browser owned even if save validation, local host startup or
    context construction then fails. The local-folder probe shares this same
    browser ownership boundary without needing any save preparation.
    """
    with private_browser(playwright, headless=not args.manual,
                         executable_path=str(args.chromium)) as browser:
        prepared_export = (save_transfer.prepare_export_target(args.export_generated_save, REPO)
                           if args.export_generated_save else None)
        save_bytes = (save_transfer.verify_generated_save(args.preload_generated_save, args.save_sha256)
                      if args.preload_generated_save else None)
        with private_runtime_host(command) as url:
            yield browser, url, prepared_export, save_bytes


def request_allowed(url, method, origin, browser_local_folder):
    # For the browser-local route, not even a same-origin application ZIP
    # fetch is permitted. The only app bytes come from the folder picker.
    if not url.startswith(origin + "/"):
        return False
    if browser_local_folder:
        return method == "GET" and PRIVATE_APP not in urlsplit(url).path
    return method in ("GET", "HEAD")


class PendingPrivateTransport(RuntimeError):
    """A response body has not completed; no terminal violation observed yet."""


class SessionEvidence:
    """Bounded numeric evidence for an isolated private gameplay session.

    Do not retain raw console messages, request URLs or exception text: a long
    session can emit many guest audio warnings. The evidence is fail-closed
    once browser transport, isolation or execution has failed.
    """
    MARKERS = (
        "Use Storage mode: MEMORY", "Use Root FS storage mode: MEMORY",
        "networking disabled", "Showing Window", "Colditz Escape 1.3.144",
        "CCG verified same-origin AudioWorklet loaded", "AudioWorklet unavailable",
        "texImage2D: invalid type", "Invalid copy texture format combination",
        "starving for",
    )
    FAILURE_TYPES = ("disallowed", "request-failed", "http-status", "javascript",
                     "popup", "crash", "websocket", "navigation", "page-closed", "storage", "cookie",
                     "transport-lifecycle")

    def __init__(self):
        self.markers = dict.fromkeys(self.MARKERS, 0)
        self.failures = dict.fromkeys(self.FAILURE_TYPES, 0)
        self._document_boundary = None
        self._cookie_boundary = None
        self._cookie_response_checks = 0
        self._pending_http_requests = 0

    def console(self, event):
        for marker in self.markers:
            if marker in event.text:
                self.markers[marker] += 1

    def fail(self, reason):
        self.failures[reason] += 1

    def response(self, response):
        # No redirects or HTTP errors are expected from the immutable
        # loopback server. Partial range responses (206) are legitimate.
        if not 200 <= response.status < 300:
            self.fail("http-status")
        # No cookies are required by the pinned loopback runtime. Even an
        # expiring Set-Cookie can be absent at the next jar observation.
        # Examine presence only, not header text, and never retain values.
        self._cookie_response_checks += 1
        try:
            if response.header_value("set-cookie") is not None:
                self.fail("cookie")
        except Exception:
            self.fail("cookie")
        finally:
            self._cookie_response_checks -= 1

    def request_started(self, _request):
        # Retain only a numeric lifecycle balance, not Request objects, URLs,
        # response bodies, or private launch capability. A response event means
        # headers arrived; only requestfinished confirms the body completed.
        self._pending_http_requests += 1

    def request_ended(self, _request, *, failed=False):
        if failed:
            self.fail("request-failed")
        if self._pending_http_requests <= 0:
            self.fail("transport-lifecycle")
        else:
            self._pending_http_requests -= 1

    def assert_transport_complete(self):
        self.assert_clean()
        # A completed body does not establish that our asynchronous
        # response-header inspection has returned. Playwright's synchronous
        # metadata RPC can dispatch other events while it waits. Apply this
        # same fail-closed check at every completed transport boundary,
        # including the final check after arming the trusted Start click.
        if self._cookie_response_checks:
            self.fail("cookie")
            raise RuntimeError("Private browser cookie response observation incomplete")
        if self._pending_http_requests:
            raise PendingPrivateTransport("Private session HTTP requests still in flight; no completed boundary verified")

    def wait_for_transport(self, page):
        # Give ordinary loopback asset/range requests a bounded chance to
        # finish; pump Playwright on the owning thread. No sleep or hidden
        # retries when transport is already complete. A late body failure
        # remains terminal even if the request count returns to zero.
        deadline = time.monotonic() + 3
        while self._pending_http_requests:
            self.assert_clean()
            remaining = deadline - time.monotonic()
            if remaining <= 0:
                break
            page.wait_for_timeout(min(50, remaining * 1000))
        self.assert_transport_complete()

    def assert_clean(self):
        failed = {k: v for k, v in self.failures.items() if v}
        if failed:
            raise RuntimeError(f"Private session browser evidence failed: {failed}")

    def verify_boundary(self, page):
        self.assert_clean()
        self.wait_for_transport(page)
        if self._document_boundary is not None:
            self._document_boundary(page)
        try:
            receipt = page.evaluate(STORAGE_READBACK_JS)
        except Exception:
            self.fail("storage")
            raise RuntimeError("Private browser storage observation unavailable") from None
        if (not isinstance(receipt, dict) or set(receipt) != set(STORAGE_TYPES) or
                any(type(receipt[name]) is not int or receipt[name] < 0 for name in STORAGE_TYPES)):
            self.fail("storage")
            raise RuntimeError("Invalid private browser storage observation")
        occupied = [name for name in STORAGE_TYPES if receipt[name] != 0]
        if occupied:
            # A later empty snapshot cannot erase an observed violation.
            self.fail("storage")
            raise RuntimeError("Private session unexpectedly used browser storage: " + ", ".join(occupied))
        if self._cookie_boundary is not None:
            self._cookie_boundary()
        # Browser events may arrive while the async storage checks dispatch.
        self.assert_clean()
        if self._document_boundary is not None:
            self._document_boundary(page)
        # A new request can start while browser storage/cookie observations
        # dispatch callbacks. Do not preserve or certify a checkpoint across
        # an incomplete body or unresolved cookie metadata; the earlier
        # bounded wait is not a stale pass.
        self.assert_transport_complete()

    def attach(self, ctx, page, launch_url, browser_local_folder):
        # One new blank page, one exact immutable launch document. Same-origin
        # HTTP alone cannot distinguish a replacement/reloaded guest from the
        # originally observed session. Do not keep raw observed URLs or log
        # the private launch capability: retain only its exact digest.
        if self._document_boundary is not None or page.url != "about:blank":
            raise ValueError("Private evidence must attach once to a fresh blank page")
        parsed = urlsplit(launch_url)
        if (parsed.scheme != "http" or parsed.hostname != "127.0.0.1" or
                not parsed.port or parsed.username or parsed.password or parsed.fragment):
            raise ValueError("Expected an exact private loopback launch document")
        origin = f"{parsed.scheme}://{parsed.netloc}"
        expected = hashlib.sha256(launch_url.encode("utf-8")).digest()
        requested = False
        committed = False

        def matches(url):
            return hashlib.sha256(url.encode("utf-8")).digest() == expected

        def document_boundary(candidate):
            if candidate is not page or not committed or not matches(candidate.url):
                self.fail("navigation")
            self.assert_clean()

        self._document_boundary = document_boundary

        def cookie_boundary():
            # document.cookie cannot see HttpOnly or path-scoped cookies.
            # Inspect the whole ephemeral context, not just the launch URL.
            # Playwright returns cookie records transiently; keep only the
            # empty/nonempty result and never log or retain records/values.
            try:
                jar = ctx.cookies()
            except Exception:
                self.fail("cookie")
                raise RuntimeError("Private browser cookie observation unavailable") from None
            if not isinstance(jar, list) or jar:
                self.fail("cookie")
                raise RuntimeError("Private browser cookie jar is occupied or unobservable")

        self._cookie_boundary = cookie_boundary

        def navigated(frame):
            nonlocal committed
            # The runtime has no permitted subframe or second navigation.
            # Includes observed same-document changes and same-URL reloads.
            if frame != page.main_frame or not requested or committed or not matches(frame.url):
                self.fail("navigation")
            else:
                committed = True

        page.on("framenavigated", navigated)
        page.on("close", lambda _: self.fail("page-closed"))
        page.on("console", self.console)
        page.on("pageerror", lambda _: self.fail("javascript"))
        page.on("crash", lambda _: self.fail("crash"))
        ctx.on("request", self.request_started)
        ctx.on("requestfinished", self.request_ended)
        ctx.on("requestfailed", lambda request: self.request_ended(request, failed=True))
        ctx.on("response", self.response)
        ctx.on("page", lambda _: self.fail("popup"))

        def guard(route):
            nonlocal requested
            request = route.request
            if request.is_navigation_request():
                if requested or request.method != "GET" or not matches(request.url):
                    self.fail("navigation")
                    route.abort()
                    return
                requested = True
            if not request_allowed(request.url, request.method, origin, browser_local_folder):
                self.fail("disallowed")
                route.abort()
                return
            # Preserve classification of inherently disallowed requests
            # above, but once any violation is observed the rehearsal is
            # terminal. Do not keep forwarding otherwise permitted HTTP
            # requests while the owner reaches its next evidence boundary.
            if any(self.failures.values()):
                route.abort()
                return
            try:
                # Check actual request header presence plus the context jar
                # before allowing transport. The browser may attach cookies
                # after the last sampled boundary; fail closed rather than
                # attempting to strip them or continue an altered request.
                header_present = request.header_value("cookie") is not None
            except Exception:
                self.fail("cookie")
                route.abort()
                return
            if header_present:
                self.fail("cookie")
                route.abort()
                return
            # Playwright's synchronous metadata APIs dispatch browser
            # events while waiting; another violation may have arrived.
            if any(self.failures.values()):
                route.abort()
                return
            try:
                cookie_boundary()
            except RuntimeError:
                route.abort()
                return
            # The whole-context cookie observation can also yield to
            # event callbacks. Recheck immediately before transport.
            if any(self.failures.values()):
                route.abort()
                return
            route.continue_()

        def reject_socket(socket):
            # route_web_socket does not connect upstream until explicitly
            # requested. No guest networking is required in this rehearsal.
            self.fail("websocket")
            # Returning without connect_to_server leaves a mocked socket.
            # Closing synchronously in this callback can deadlock before the
            # route handshake finishes; the failed evidence closes the entire
            # private context on the owning thread instead.

        ctx.route("**/*", guard)
        ctx.route_web_socket("**/*", reject_socket)


def verify_browser_package(page):
    receipt = page.evaluate(PACKAGE_READBACK_JS)
    if (not isinstance(receipt, dict) or type(receipt.get("size")) is not int or
            receipt != {"size": GUARDED_PACKAGE_SIZE, "sha": GUARDED_PACKAGE_SHA}):
        raise RuntimeError("Private browser package differs from the exact guarded receipt")
    return receipt


def start_verified_guest(page, start, evidence, browser_local_folder, preload=None):
    """Check the same private package and isolation gates on both launch paths.

    The verified digest identifies the in-browser ZIP, not native guest
    execution. The older local server archive mode has separate host-side
    package verification and must not be mistaken for the guarded variant.
    """
    evidence.verify_boundary(page)
    for marker in START_MARKERS:
        if not evidence.markers[marker]:
            raise RuntimeError("Missing runtime marker: " + marker)
    receipt = None
    if browser_local_folder:
        receipt = verify_browser_package(page)
        evidence.verify_boundary(page)
    if preload is not None:
        # Never import a genuine save against an unverified browser package.
        preload()
        evidence.verify_boundary(page)
        if browser_local_folder:
            # Recheck after the asynchronous save preloader, before Start.
            receipt = verify_browser_package(page)
            evidence.verify_boundary(page)
    # Both launch entrypoints install the capturing interlock at document
    # initialization, before the runtime can display its Start control.
    # Never arm during an async hash or save preload. Disarm even on failure;
    # a successful click call is not proof its event reached the interlock.
    consumed = False
    try:
        if page.evaluate(ARM_START_JS) is not True:
            raise RuntimeError("Private Start activation interlock unavailable")
        evidence.assert_transport_complete()
        start.click()
    finally:
        consumed = page.evaluate(FINISH_START_JS) is True
    evidence.assert_clean()
    if not consumed:
        raise RuntimeError("Private Start activation was not observed")
    return receipt


def wait_for_operator(page, prompt, reader=input, *, evidence=None):
    """Keep the sync Playwright dispatcher alive during manual terminal waits.

    Only stdin runs on the worker. All browser calls, including interception
    callbacks, stay on the owning thread. No synthetic inputs or guest writes
    are issued here. A closed page or stdin failure ends the rehearsal rather
    than implicitly approving a checkpoint.
    """
    result = queue.Queue(maxsize=1)

    def read():
        try:
            result.put((True, reader(prompt)))
        except BaseException as exc:
            result.put((False, exc))

    # If the page closes or Ctrl+C interrupts the owning thread, the terminal
    # read may still be blocked; the daemon cannot hold the process open.
    # Never start a second reader on error: the caller exits the rehearsal.
    if evidence is not None:
        evidence.assert_clean()
    worker = threading.Thread(target=read, daemon=True, name="colditz-operator-input")
    worker.start()
    while True:
        if page.is_closed():
            raise RuntimeError("Private gameplay page closed while waiting for operator")
        # A blocking input() on this thread starves Playwright's dispatcher;
        # wait_for_timeout yields to it, including route/console/error events.
        page.wait_for_timeout(100)
        if page.is_closed():
            raise RuntimeError("Private gameplay page closed while waiting for operator")
        if evidence is not None:
            evidence.assert_clean()
        try:
            success, value = result.get_nowait()
        except queue.Empty:
            continue
        # The result has been published, so joining cannot wait on stdin.
        worker.join()
        if not success:
            raise value
        return value


def select_export_target(value, operator):
    """Validate a new explicit target before another gameplay/save interval."""
    while value:
        try:
            return save_transfer.prepare_export_target(Path(value), REPO)
        except (OSError, ValueError) as exc:
            print("Private checkpoint destination rejected:", type(exc).__name__, str(exc))
            value = operator("Enter a valid NEW private .sav path, or Enter to finish export: ").strip()
    return None


def await_checkpoint_boundary(verify_boundary, operator, *, already_preserved=False):
    """Allow a manual retry of an incomplete body, never a failed boundary.

    In particular a slow same-origin runtime range/body must not force the
    operator to discard the running guest or its already verified immutable
    checkpoint. The existing operator wait pumps browser events and asserts
    clean evidence; a late transport failure is still terminal. Each retry
    reruns the *whole* boundary (not just the numeric pending-request check).
    Before preservation nothing is read or written until that boundary
    completes. After a completed local write, only the receipt is withheld;
    the valid selected file is never deleted or re-written.
    """
    while True:
        try:
            verify_boundary()
            return True
        except PendingPrivateTransport:
            action = ("without qualifying the already-preserved local file"
                      if already_preserved else "without preserving this checkpoint")
            if operator("Private HTTP response still incomplete. Keep the guest open; "
                        "Enter to recheck the full checkpoint boundary, or 'skip' to finish export "
                        + action + ": ").strip() == "skip":
                return False


def preserve_verified_snapshot(prepared, data, sha, operator, verify_boundary, *,
                               on_preserved=None, dispatch=lambda operation: operation()):
    """Retry the same verified immutable snapshot; never ask for another guest Save.

    The bytes stay in local process memory only until success or explicit skip.
    Every write attempt still checks current browser isolation and the selected
    private destination. No retry can silently accept a replaced directory.
    Keep browser dispatch alive during the selected local sync, and do not
    hand off its receipt until the completed transport/isolation boundary
    is observed again. A failed boundary never deletes an already-linked file.
    """
    linked = None
    identity_reported = False
    while prepared is not None:
        if not await_checkpoint_boundary(verify_boundary, operator):
            return None
        if not identity_reported:
            # A terminal browser interruption can leave an intact local file
            # while withholding its post-write qualification receipt. Preserve
            # the independent, immutable snapshot identity BEFORE any disk
            # dispatch, so the operator can locate/verify that file later.
            # This is local terminal metadata only: no filename, save bytes,
            # durable-file assertion, gameplay acceptance or upload.
            save_transfer._require_verified_snapshot(data, sha)
            print(f"Private snapshot identity: {len(data)} bytes, SHA-256 {sha} "
                  "(not a durable-file or gameplay receipt). "
                  "Keep this identity for private recovery if preservation is interrupted.",
                  flush=True)
            identity_reported = True
        def attempt_local_preservation():
            try:
                if linked is not None:
                    receipt = save_transfer.confirm_linked_checkpoint(
                        prepared[0], data, sha, REPO, prepared=prepared, linked=linked)
                else:
                    receipt = save_transfer.preserve_checkpoint(
                        prepared[0], data, sha, REPO, prepared=prepared)
                return receipt, None
            except (OSError, ValueError) as exc:
                # Only local write/confirmation failures are retryable.
                return None, exc

        # Dispatch failures are terminal, even if the worker linked a valid
        # file. Do not catch them as retryable filesystem errors.
        try:
            receipt, error = dispatch(attempt_local_preservation)
        except BaseException:
            print("Private checkpoint operation interrupted; the selected file may already exist. "
                  "Do not overwrite it; no new browser qualification receipt issued.")
            raise
        if error is None:
            # A disk sync can finish while a browser request, page closure or
            # isolation failure is being delivered. Check the whole browser
            # boundary before issuing a receipt or offering a backup.
            try:
                qualified = await_checkpoint_boundary(
                    verify_boundary, operator, already_preserved=True)
            except BaseException:
                print("Local checkpoint preserved; browser-boundary qualification failed. "
                      "Keep the selected file; no new qualification receipt issued.")
                raise
            if not qualified:
                print("Local checkpoint preserved; browser-boundary qualification incomplete. "
                      "Keep the selected file; no new qualification receipt issued.")
                return None
            if on_preserved is not None:
                on_preserved(prepared[0], receipt)
            return receipt
        if isinstance(error, save_transfer.UnverifiedLinkedCheckpoint):
            linked = error.linked
        print("Private export preservation failed:", type(error).__name__, str(error))
        action = ("verify the already-linked checkpoint without creating another file"
                  if linked is not None else "retry the same destination")
        retry = operator(f"Verified snapshot retained in memory. Enter to {action}, "
                         "a NEW private .sav path to change target, or 'skip' to discard this pending snapshot: ").strip()
        if retry == "skip":
            return None
        if retry:
            prepared = select_export_target(retry, operator)
            linked = None
    return None


def dispatch_private_disk_operation(page, evidence, operation, *, label):
    """Run only an explicit bounded local checkpoint or backup operation off-thread.

    Keep interception/console dispatch and terminal checks alive while a
    checkpoint or runtime ZIP is copied, hashed and synced. Even when the
    browser closes or a terminal boundary fails, join the selected filesystem
    operation before unwinding: no orphan writer, no receipt or retry on a
    failed browser boundary. An already linked private file is left intact.
    """
    result = queue.Queue(maxsize=1)

    def copy():
        try:
            result.put((True, operation()))
        except BaseException as exc:
            result.put((False, exc))

    def check():
        if page.is_closed():
            raise RuntimeError(f"Private gameplay page closed during {label}")
        evidence.assert_clean()

    check()
    worker = threading.Thread(target=copy, name="colditz-private-disk-operation")
    worker.start()
    try:
        while True:
            # Pump at least once even for a fast copy. Only the owner thread
            # ever calls Playwright; the worker has only the local operation.
            page.wait_for_timeout(100)
            check()
            try:
                success, value = result.get_nowait()
            except queue.Empty:
                continue
            if not success:
                raise value
            return value
    finally:
        worker.join()


def offer_resumption_backup(runtime, checkpoint, receipt, operator, verify_boundary, backup, *, dispatch):
    """Offer a full private continuation bundle after a verified local Save.

    The operator selects each new durable ZIP. The existing acquisition
    helper independently verifies all eight pins and refuses replacement.
    A missing or failed backup does not invalidate the preserved save.
    """
    while True:
        target = operator("Optional portable backup: enter a NEW private durable .zip path "
                          "for this checkpoint and the exact runtime, or Enter to skip: ").strip()
        if not target:
            return False
        if not await_checkpoint_boundary(verify_boundary, operator):
            return False
        def attempt_local_backup():
            try:
                result = backup(runtime, checkpoint, receipt["sha"], Path(target))
                return result.get("allPinsLocated") is True
            except Exception as exc:
                # Only local filesystem failures are optional. Browser
                # dispatch/terminal failures must stay outside this catch.
                print("Private portable backup failed:", type(exc).__name__)
                return False

        verified = dispatch(attempt_local_backup)
        # Local copying has no guest interaction. Recheck the browser before
        # continuing to the next gameplay interval, even after failure.
        if not await_checkpoint_boundary(verify_boundary, operator):
            print("Private backup browser-boundary recheck incomplete; no new qualification claimed.")
            return False
        if verified:
            print("Exact portable private resumption backup verified (seven runtime files and the preserved save).")
            return True
        print("Private backup not verified; the existing checkpoint is unchanged. "
              "If a previous link left an existing ZIP, separately use the explicit "
              "--confirm-recorded-resumption-backup command with the selected ZIP and "
              "independently recorded save digest; never overwrite it. "
              "Select a different new private target or skip.")


def load_resumption_backup():
    spec = importlib.util.spec_from_file_location(
        "colditz_runtime_backup", REPO / "scripts/colditz-acquire-boxedwine.py")
    acquisition = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(acquisition)
    return acquisition.backup_recorded_resumption


def sample_initial_guest_frames(page, evidence, *, samples, experimental_audio, read_frame):
    """Bracket the existing post-activation frame checks with one audio monitor.

    This measures the early rendered window only, not pre-activation startup,
    uninterrupted sound, actual guest FPS, or the cost of the screenshot
    workload on physical hardware. A failed optional observation never
    supplies a substitute endpoint or hides terminal browser evidence.
    """
    token = initial = audio_before = None

    def observe():
        return audio_diagnostics.observe(
            page, guest_warning_count=lambda: evidence.markers["starving for"])

    if experimental_audio:
        try:
            token = audio_diagnostics.start_monitor(page)
        except Exception as exc:
            print("Audio monitor unavailable:", type(exc).__name__)
        evidence.assert_clean()
        if token is not None:
            try:
                initial = observe()
            except Exception as exc:
                print("Initial audio observation unavailable:", type(exc).__name__)
            evidence.assert_clean()

    extrema = []
    for _ in range(samples):
        page.wait_for_timeout(5000)
        extrema.append(read_frame(page))
        evidence.assert_clean()

    if token is not None:
        try:
            audio_before = observe()
        except Exception as exc:
            print("Post-frame audio observation unavailable:", type(exc).__name__)
        evidence.assert_clean()
        # Missing or not-yet-running endpoints are explicitly unavailable;
        # later samples can still use a newly observed post-frame baseline.
        try:
            print("Initial frame-sampling audio (after explicit activation):",
                  audio_diagnostics.timed_report(initial, audio_before))
        except Exception as exc:
            print("Initial frame-sampling audio interval unavailable:", type(exc).__name__)
        if audio_before is not None:
            try:
                print("Audio diagnostics (output-frame units):",
                      audio_diagnostics.summarise(audio_before["audio"]))
            except Exception as exc:
                print("Post-frame cumulative audio unavailable:", type(exc).__name__)
    return extrema, token, audio_before


def run(args):
    from PIL import Image
    from playwright.sync_api import sync_playwright, expect
    perf_spec = importlib.util.spec_from_file_location("colditz_performance", Path(__file__).with_name("colditz-private-performance-probe.py"))
    perf_probe = importlib.util.module_from_spec(perf_spec)
    perf_spec.loader.exec_module(perf_probe)
    command = private_host_command(args)
    backup = load_resumption_backup() if getattr(args, "offer_resumption_backup", False) else None
    with sync_playwright() as p:
        with private_browser_host_session(p, args, command) as (browser, url, prepared_export, save_bytes):
            ctx = browser.new_context(service_workers="block", viewport={"width": 1024, "height": 768})
            try:
                ctx.add_init_script(START_INTERLOCK_JS)
                if args.experimental_gl:
                    ctx.add_init_script(path=Path(__file__).with_name("colditz-legacy-gl-probe.js"))
                if args.experimental_audio:
                    ctx.add_init_script(path=Path(__file__).with_name("colditz-audio-worklet-probe.js"))
                if args.experimental_controller:
                    ctx.add_init_script(path=Path(__file__).with_name("colditz-controller-probe.js"))
                page = ctx.new_page()
                evidence = SessionEvidence()
                evidence.attach(ctx, page, url, args.browser_local_folder)

                def operator(prompt):
                    return wait_for_operator(page, prompt, evidence=evidence)

                page.goto(url, timeout=90000)
                start = page.locator("#startbtn")
                if args.browser_local_folder:
                    picker = page.locator("#ccg-local-folder")
                    expect(picker).to_be_enabled(timeout=240000)
                    assert not start.is_visible() or not start.is_enabled()
                    picker.set_input_files(str(args.original))
                    expect(page.locator("#ccg-local-status")).to_contain_text("Verified local files", timeout=120000)
                expect(start).to_be_visible(timeout=240000)
                expect(start).to_be_enabled(timeout=240000)
                def preload():
                    print("Private generated save preloaded:", save_transfer.preload_first_slot(page, save_bytes, args.save_sha256))
                    print("Preload only; use the original game's ordinary Load menu to resume and verify the checkpoint.")

                receipt = start_verified_guest(page, start, evidence, args.browser_local_folder,
                                               preload if save_bytes is not None else None)
                if receipt is not None:
                    print("Exact guarded browser-local package verified before Start:", receipt)
                # Ignore pre-game boot/loader frames. Wait for Wine to report
                # the actual guest window before checking its pixel output.
                for _ in range(120):
                    evidence.assert_clean()
                    if evidence.markers["Showing Window"] and evidence.markers["Colditz Escape 1.3.144"]:
                        break
                    page.wait_for_timeout(1000)
                else:
                    raise RuntimeError("Actual game window did not appear")
                if args.experimental_controller:
                    # Mount only after the real guest window appears.
                    page.evaluate("() => ccgPrivateController.mount()")
                if args.experimental_audio:
                    # Real second user activation after the guest window opens.
                    # This also gives the guest focus, without changing game data.
                    page.locator(".emscripten_border").click(timeout=30000)
                def read_frame(page):
                    frame = page.locator(".emscripten_border")
                    pixels = Image.open(io.BytesIO(frame.screenshot(timeout=30000))).convert("RGB")
                    # Ignore the canvas border and focus outline.
                    pixels = pixels.crop((4, 4, pixels.width - 4, pixels.height - 4))
                    return pixels.getextrema()

                extrema, audio_token, audio_before = sample_initial_guest_frames(
                    page, evidence, samples=args.samples, experimental_audio=args.experimental_audio,
                    read_frame=read_frame)
                if args.experimental_audio:
                    print("Verified same-origin worklet loaded:", bool(evidence.markers["CCG verified same-origin AudioWorklet loaded"]))
                    print("Worklet fallback messages:", evidence.markers["AudioWorklet unavailable"])
                exact_game = bool(evidence.markers["Colditz Escape 1.3.144"])
                black = all(channel == (0, 0) for sample in extrema for channel in sample)
                print("Original Windows executable reported game version:", exact_game)
                print("Sample RGB ranges:", extrema)
                print("All sampled game frames entirely black:", black)
                print("Texture type errors:", evidence.markers["texImage2D: invalid type"])
                print("Framebuffer copy errors:", evidence.markers["Invalid copy texture format combination"])
                print("Audio underrun messages:", evidence.markers["starving for"])
                print("Browser session failure counts:", evidence.failures)
                evidence.verify_boundary(page)
                if not exact_game:
                    raise RuntimeError("No confirmation of actual game process")
                if black:
                    print("BLOCKED: no rendered gameplay. No acceptance pass.")
                    return 2
                print("Non-black output detected; manual gameplay, controls, inventory and audio qualification still required.")
                if args.manual:
                    print("Private manual session: press Space to start; F1–F4 select prisoners; "
                          "Left/Right cycle items. Check all 14 quantities per prisoner, "
                          "hold/release stability, numpad movement and audio. "
                          "No screenshots are collected; save export is explicit and local only.")
                    if args.sample_host_performance:
                        operator("Enter actual gameplay first, then press Enter here and return focus to the windowed browser within 30 seconds for host sizing measurements (not guest FPS). Keep the browser focused until the samples finish: ")
                        result = perf_probe.sample_manual_host_performance(
                            page, lambda: evidence.verify_boundary(page), operator=operator)
                        print("Host browser samples (complete intervals only are comparable):", result)
                        if not result["available"]:
                            print("Exit fullscreen if active; continue manual gameplay/save qualification.")
                        if result.get("viewportRestoration") not in (None, "restored"):
                            print("Original controlled viewport not confirmed restored; "
                                  "continue manual play/save without a host-sizing acceptance claim.")
                        print("These samples measure browser scheduling, not actual guest FPS or input/audio latency.")
                    if args.sample_fullscreen_performance:
                        # Explicit manual fullscreen only; this never clicks the
                        # game or changes a native fullscreen viewport.
                        result = perf_probe.sample_manual_fullscreen(
                            page, operator, lambda: evidence.verify_boundary(page))
                        print("Fullscreen and returned-windowed host scheduling observations:", result)
                        print("Incomplete intervals are not comparable; visual game, controller and audio acceptance remain manual.")
                    if prepared_export is not None:
                        saved_target = None

                        def remember_preserved(path, _receipt):
                            nonlocal saved_target
                            saved_target = path

                        target = prepared_export
                        previous_sha = args.save_sha256
                        while target is not None:
                            operator("Use the original game to Save to slot 1 and finish saving, then press Enter here to preserve a NEW private checkpoint: ")
                            if not await_checkpoint_boundary(lambda: evidence.verify_boundary(page), operator):
                                break
                            try:
                                data, sha = save_transfer.read_first_slot(page, previous_sha)
                            except Exception as exc:
                                print("Private export read failed:", type(exc).__name__, str(exc))
                                retry = operator("Keep the game open: Enter to retry the guest Save/read, or 'skip' to finish export: ").strip()
                                if retry == "skip":
                                    break
                                continue
                            try:
                                receipt = preserve_verified_snapshot(
                                    target, data, sha, operator, lambda: evidence.verify_boundary(page),
                                    on_preserved=remember_preserved if backup is not None else None,
                                    dispatch=lambda work: dispatch_private_disk_operation(
                                        page, evidence, work, label="private checkpoint"))
                            finally:
                                # Do not retain private bytes beyond this export attempt.
                                data = None
                            if not receipt:
                                break
                            previous_sha = receipt["sha"]
                            print("Private original-slot snapshot preserved:", receipt)
                            print("Record genuine HUD/ordinary Load separately; this is not a gameplay or victory pass.")
                            if backup is not None:
                                # The immutable in-memory snapshot has already
                                # been dropped; re-read only the verified local
                                # file via the bounded portable backup helper.
                                offer_resumption_backup(
                                    args.runtime, saved_target, receipt, operator,
                                    lambda: evidence.verify_boundary(page), backup,
                                    dispatch=lambda work: dispatch_private_disk_operation(
                                        page, evidence, work, label="private backup"))
                                saved_target = None
                            if audio_token is not None:
                                # Existing checkpoint boundary, no extra
                                # interaction with the guest or save bytes.
                                try:
                                    current = audio_diagnostics.observe(
                                        page, guest_warning_count=lambda: evidence.markers["starving for"])
                                    print("Checkpoint audio/scheduling observation:",
                                          audio_diagnostics.timed_report(audio_before, current))
                                    audio_before = current
                                except Exception as exc:
                                    print("Checkpoint audio diagnostics unavailable:", type(exc).__name__, str(exc))
                            next_target = operator("Enter a NEW private .sav path to preserve another checkpoint after further gameplay, or Enter to finish export: ").strip()
                            target = select_export_target(next_target, operator)
                    operator("When finished, press Enter in this terminal to close the private session: ")
                    if args.experimental_audio:
                        try:
                            audio_after = audio_diagnostics.observe(
                                page, guest_warning_count=lambda: evidence.markers["starving for"])
                            print("End-of-session audio/scheduling observation:",
                                  audio_diagnostics.timed_report(audio_before, audio_after))
                            print("End-of-session cumulative audio:", audio_diagnostics.summarise(audio_after["audio"]))
                        except Exception as exc:
                            print("End-of-session audio qualification unavailable:", type(exc).__name__)
                        if audio_token is not None:
                            try:
                                audio_diagnostics.stop_monitor(page, audio_token)
                            except Exception as exc:
                                print("Audio observer cleanup unavailable:", type(exc).__name__)
                        print("Total guest starvation warnings:", evidence.markers["starving for"])
                        print("Numeric counters do not establish continuous audible playback or physical latency.")
                    evidence.verify_boundary(page)
                    print("End-of-session safety: no observed browser transport/document-continuity/isolation/JavaScript failures or cookie use (headers/occupied context) or occupied IndexedDB/localStorage/sessionStorage/CacheStorage at sampled boundaries. "
                          "Visual acceptance must be recorded separately.")
                return 3
            finally:
                ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--original", required=True, type=Path)
    parser.add_argument("--runtime", required=True, type=Path)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--chromium", required=True, type=Path)
    parser.add_argument("--experimental-gl", action="store_true")
    parser.add_argument("--experimental-audio", action="store_true")
    parser.add_argument("--experimental-drop-guard", action="store_true", help="Opt-in exact private no-slot inventory-preservation candidate; previous fixed package remains default")
    parser.add_argument("--browser-local-folder", action="store_true", help="Use the isolated local-folder picker; no app bytes in the server (requires explicit audio and drop guard opt-in)")
    parser.add_argument("--experimental-controller", action="store_true", help="Opt-in private standard-gamepad bridge controls")
    parser.add_argument("--preload-generated-save", type=Path, help="Private exact first-slot save from your own isolated session; only before Start")
    parser.add_argument("--export-generated-save", type=Path, help="Explicit new .sav path in existing private 0700 directory outside repository; manual original-game first-slot Save only")
    parser.add_argument("--offer-resumption-backup", action="store_true",
                        help="After each verified local manual export, offer a new private portable ZIP using the exact recorded runtime; no upload")
    parser.add_argument("--save-sha256", help="Independently recorded SHA-256 of that generated save")
    parser.add_argument("--sample-host-performance", action="store_true", help="Manual actual gameplay: measure desktop/mobile browser scheduling and sizing, not guest FPS")
    parser.add_argument("--sample-fullscreen-performance", action="store_true", help="Manual native fullscreen and return-to-windowed host scheduling; never resizes or synthesises fullscreen")
    parser.add_argument("--manual", action="store_true", help="Keep a headed local Chromium session open for manual testing; requires a desktop browser, not headless shell")
    parser.add_argument("--samples", type=int, default=8, choices=range(4, 13))
    raise SystemExit(run(parser.parse_args()))
