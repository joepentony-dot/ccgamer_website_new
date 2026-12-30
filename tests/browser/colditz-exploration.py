"""Real Chromium regression of the preparation UI, never an emulator gameplay test.

Public CI uses harmless synthetic inputs and a deliberately stubbed positive
package result. A separate, opt-in local integration can use the owner's original
folder (COLDITZ_ORIGINAL_FOLDER); do not put that folder on hosted CI.
"""
import base64
import functools
import hashlib
import http.server
import io
import os
import tempfile
import threading
import time
import zipfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2] / "games/ccg-games/colditz-exploration"
FIXED_SHA = "79daf9e6ac587615ea4f3d073877cfb53e5af2363cb7c0295723f890e023a29a"
FIXED_EXE = "COLDITZ_ALL_ITEMS_FIXED.EXE"
FIXED_PACKAGE_SHA = "6476ac0b0b327c196f04b6cd0de5481464306ecaa1aa7fe0c1d8555de39a172b"
GUARDED_PACKAGE_SHA = "bd8dee937f2dab2b2280cde4d90f35d1c2fd0f95046268c9c1dfd494d5a38c0a"
PACKAGE_SIZE = 1707445


class LocalHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript"}

    def log_message(self, *_args):
        pass


def fixture_zip():
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        archive.writestr("fixture.txt", b"synthetic UI regression, not game data")
    return buf.getvalue()


def wait_for_receipt(page, predicate, timeout_ms=30000):
    """Read an explicit test-owned receipt without CSP-sensitive page-side eval.

    Playwright 1.55's wait_for_function runs a string eval again from its
    scheduled callback. The initial evaluation can work while a subsequent
    animation frame fails on the draft's unchanged script-src 'self' policy.
    Each direct page.evaluate is a separate owner-thread observation. Do not
    relax CSP, shorten the File read, retry exceptions, or fabricate success.
    """
    deadline = time.monotonic() + timeout_ms / 1000
    while True:
        if page.evaluate(predicate) is True:
            return
        remaining_ms = (deadline - time.monotonic()) * 1000
        if remaining_ms <= 0:
            raise AssertionError("Controlled preparation receipt not observed: " + predicate)
        page.wait_for_timeout(min(25, remaining_ms))


def run_page(browser, origin, folder, width, success=False, stub=False, oversized=None, interrupt=False, silent_reset=False):
    context = browser.new_context(viewport={"width": width, "height": 900},
                                  accept_downloads=True, service_workers="block")
    # Observe revocation independently of CSP (fetch would be blocked anyway).
    context.add_init_script("""
        window.__revokedPilotUrls = [];
        const originalRevoke = URL.revokeObjectURL.bind(URL);
        URL.revokeObjectURL = url => {
          window.__revokedPilotUrls.push(url);
          originalRevoke(url);
        };
    """)
    page = context.new_page()
    errors, external = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    allowed = {"", "/", "/pilot.mjs", "/package.mjs", "/manifest.mjs", "/favicon.ico"}

    def guard(route):
        url = urlsplit(route.request.url)
        if route.request.url.startswith(origin) and url.path in allowed:
            if stub and url.path == "/package.mjs":
                # This is an explicit UI-only test double, not a game package.
                payload = base64.b64encode(fixture_zip()).decode()
                route.fulfill(content_type="text/javascript", body=f"""
                    export async function prepareFolder(files, {{signal}} = {{}}) {{
                      if (files.length !== 1 || !files[0].name.endsWith('.txt'))
                        throw Error('Synthetic test input required');
                      await files[0].arrayBuffer();
                      signal?.throwIfAborted();
                      return [];
                    }}
                    export function createZip() {{
                      return new Blob([Uint8Array.from(atob('{payload}'),
                        c => c.charCodeAt(0))], {{type:'application/zip'}});
                    }}
                """)
                return
            route.continue_()
        else:
            external.append(route.request.url)
            route.abort()

    context.route("**/*", guard)
    try:
        page.goto(origin)
        expect(page.get_by_role("heading", name="Escape from Colditz – Exploration Edition")).to_be_visible()
        expect(page.get_by_role("button", name="Play on CCG (not qualified)")).to_be_disabled()
        assert page.locator("a[href*='exebrowser']").count() == 0, "No unreviewed third-party emulator handoff"
        expect(page.locator("#build")).to_be_disabled()
        expect(page.locator("#download")).to_be_hidden()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "horizontal overflow"

        if oversized is not None:
            # Real Chromium directory selection: reject the count before
            # processing any known or unrelated files, then allow retry.
            page.locator("#folder").set_input_files(str(oversized))
            expect(page.locator("#build")).to_be_enabled()
            page.locator("#build").click()
            expect(page.locator("#status")).to_contain_text("Select just the clean")
            expect(page.locator("#download")).to_be_hidden()
            expect(page.locator("#folder")).to_be_enabled()
        if interrupt or silent_reset:
            assert success
            # Real directory selection/File read (including the actual 48-file
            # original folder only when explicitly enabled locally). Dispatch
            # controlled lifecycle events, not a claimed OS/browser freeze.
            page.evaluate("""() => {
                const originalRead = File.prototype.arrayBuffer;
                window.draftReadCount = 0;
                File.prototype.arrayBuffer = async function() {
                    const ordinal = ++window.draftReadCount;
                    const bytes = await originalRead.call(this);
                    if (ordinal !== 1) return bytes;
                    await new Promise(resolve => setTimeout(resolve, 100));
                    await new Promise(resolve => {window.releaseDraftRead = resolve;});
                    window.finishedDraftRead = true;
                    return bytes;
                };
            }""")
            page.locator("#folder").set_input_files(str(folder))
            page.locator("#build").click()
            wait_for_receipt(page, "() => typeof window.releaseDraftRead === 'function'")
            if silent_reset:
                # Clearing a native file input programmatically is silent:
                # no change event can cancel the prior asynchronous read.
                page.evaluate("""() => {
                    document.getElementById('folder').value='';
                    window.releaseDraftRead();
                }""")
            else:
                page.evaluate("""() => {
                    document.dispatchEvent(new Event('freeze'));
                    document.dispatchEvent(new Event('resume'));
                    window.releaseDraftRead();
                }""")
            wait_for_receipt(page, "() => window.finishedDraftRead === true")
            expect(page.locator("#status")).to_contain_text(
                "selection changed" if silent_reset else "Choose the original game folder again", timeout=3000)
            expect(page.locator("#folder")).to_be_enabled()
            expect(page.locator("#build")).to_be_disabled()
            expect(page.locator("#download")).to_be_hidden()
            assert page.locator("#folder").evaluate("node => node.files.length") == 0
            assert page.locator("#download").get_attribute("href") is None
            # Allow a bounded observation after the released File read. The
            # abandoned transaction must not read a second original file or
            # produce a stale ZIP. The subsequent explicit selection is fresh.
            page.wait_for_timeout(150)
            assert page.evaluate("window.draftReadCount") == 1
        page.locator("#folder").set_input_files(str(folder))
        expect(page.locator("#build")).to_be_enabled()
        page.locator("#build").click()

        if success:
            expect(page.locator("#status")).to_contain_text("Verified package ready")
            expect(page.locator("#download")).to_be_visible()
            with page.expect_download() as download:
                page.locator("#download").click()
            with zipfile.ZipFile(download.value.path()) as archive:
                assert archive.testzip() is None
                if stub:
                    assert archive.namelist() == ["fixture.txt"]
                    assert archive.read("fixture.txt") == b"synthetic UI regression, not game data"
                else:
                    package_path = download.value.path()
                    assert package_path.stat().st_size == PACKAGE_SIZE
                    assert hashlib.sha256(package_path.read_bytes()).hexdigest() == FIXED_PACKAGE_SHA
                    assert len(archive.namelist()) == 48
                    assert "COLDITZ.EXE" not in archive.namelist()
                    assert hashlib.sha256(archive.read(FIXED_EXE)).hexdigest() == FIXED_SHA
                    if interrupt or silent_reset:
                        assert page.evaluate("window.draftReadCount") == 49

            # Completed output must also be revoked on interruption.
            if interrupt:
                old_url = page.locator("#download").get_attribute("href")
                page.evaluate("document.dispatchEvent(new Event('freeze'))")
                expect(page.locator("#folder")).to_be_disabled()
                expect(page.locator("#download")).to_be_hidden()
                assert page.locator("#download").get_attribute("href") is None
                assert page.evaluate("url => window.__revokedPilotUrls.includes(url)", old_url)
                page.evaluate("document.dispatchEvent(new Event('resume'))")
                expect(page.locator("#folder")).to_be_enabled()
                expect(page.locator("#build")).to_be_disabled()
                page.locator("#folder").set_input_files(str(folder))
                page.locator("#build").click()
                expect(page.locator("#download")).to_be_visible()
            if silent_reset:
                # Native input reset emits no event, including after package
                # generation. Activation must cancel the stale download.
                old_url = page.locator("#download").get_attribute("href")
                assert page.evaluate("""() => {
                    document.getElementById('folder').value='';
                    return !document.getElementById('download').dispatchEvent(
                        new MouseEvent('click', {bubbles:true,cancelable:true}));
                }""")
                expect(page.locator("#download")).to_be_hidden()
                expect(page.locator("#status")).to_contain_text("selection changed")
                expect(page.locator("#build")).to_be_disabled()
                assert page.evaluate("url => window.__revokedPilotUrls.includes(url)", old_url)
                page.locator("#folder").set_input_files(str(folder))
                page.locator("#build").click()
                expect(page.locator("#download")).to_be_visible()
            # Selecting another folder must invalidate the old download.
            old_url = page.locator("#download").get_attribute("href")
            with tempfile.TemporaryDirectory() as other:
                Path(other, "other.txt").write_text("new local selection")
                page.locator("#folder").set_input_files(other)
                expect(page.locator("#download")).to_be_hidden()
                assert page.locator("#download").get_attribute("href") is None
                assert page.evaluate("url => window.__revokedPilotUrls.includes(url)", old_url)
        else:
            expect(page.locator("#status")).to_contain_text("Missing original game files")
            expect(page.locator("#download")).to_be_hidden()
        expect(page.locator("#build")).to_be_enabled()
        expect(page.locator("#folder")).to_be_enabled()
        expect(page.get_by_role("button", name="Play on CCG (not qualified)")).to_be_disabled()
        assert page.locator("a[href*='exebrowser']").count() == 0, "No unreviewed third-party emulator handoff"
        assert not errors, errors
        assert not external, f"Unexpected network requests: {external}"
        assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
        assert page.evaluate("localStorage.length === 0 && sessionStorage.length === 0")
    finally:
        context.close()



def run_private_picker(browser, origin, wrong_folder, success_folder, stub=False, oversized=None, interrupt=False, reselect=False, silent_reset=False):
    """Isolated browser-local picker transaction, without a Wine/game runtime."""
    context = browser.new_context(service_workers="block")
    page = context.new_page()
    errors, rejected = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    scripts = ROOT.parents[2] / "scripts"
    # ROOT is .../games/ccg-games/colditz-exploration.
    paths = {
        "/ccg-local-folder.mjs": scripts / "colditz-browser-local-folder.mjs",
        "/package.mjs": ROOT / "package.mjs",
        "/manifest.mjs": ROOT / "manifest.mjs",
        "/drop-guard.mjs": scripts / "colditz-drop-guard.mjs",
    }

    def guard(route):
        url = urlsplit(route.request.url)
        if (not route.request.url.startswith(origin) or
                route.request.method != "GET" or url.query):
            rejected.append(route.request.url)
            route.abort()
            return
        if url.path == "/private-picker-fixture":
            route.fulfill(content_type="text/html", body="""<!doctype html>
                <title>Private picker test fixture</title>
                <input id="ccg-local-folder" type="file" webkitdirectory multiple disabled>
                <p id="ccg-local-status" role="status"></p>""")
        elif url.path == "/favicon.ico":
            route.fulfill(status=204, body="")
        elif url.path in paths:
            source = paths[url.path].read_text()
            if url.path == "/drop-guard.mjs":
                source = source.replace("../games/ccg-games/colditz-exploration/package.mjs", "./package.mjs")
            if stub and url.path == "/package.mjs":
                # Synthetic positive handoff ONLY; the real exact-package
                # rejection and optional original-file path run separately.
                source = """export const fixedName='synthetic';
                    export async function prepareFolder(files) {
                        if (files.length!==1 || files[0].name!=='fixture.txt')
                            throw Error('Synthetic fixture required');
                        return [{path:fixedName,bytes:new Uint8Array(await files[0].arrayBuffer())}];
                    }
                    export function createZip(entries) {return new Blob([entries[0].bytes]);}"""
            elif stub and url.path == "/drop-guard.mjs":
                source = "export async function guardFullDrop(bytes){return bytes;}"
            route.fulfill(content_type="text/javascript", body=source)
        else:
            rejected.append(route.request.url)
            route.abort()

    context.route("**/*", guard)
    try:
        page.goto(origin + "private-picker-fixture")
        page.evaluate("""async () => {
            const picker = await import('./ccg-local-folder.mjs');
            window.pickerHandoffs = 0;
            window.pickerError = null;
            picker.prepareBrowserLocalApp().then(async bytes => {
                window.pickerHandoffs++;
                const digest = await crypto.subtle.digest('SHA-256',bytes);
                window.pickerReceipt = {size:bytes.length,
                    sha:[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('')};
            }, error => {window.pickerError = error.message;});
        }""")
        picker = page.locator("#ccg-local-folder")
        status = page.locator("#ccg-local-status")
        expect(picker).to_be_enabled()
        if oversized is not None:
            picker.set_input_files(str(oversized))
            expect(status).to_contain_text("Folder rejected")
            expect(picker).to_be_enabled()
            assert page.evaluate("document.getElementById('ccg-local-folder').files.length") == 0
            assert page.evaluate("window.pickerHandoffs") == 0
            # Distinguish the following rejection from the previous status.
            status.evaluate("node => node.textContent='Ready for retry'")
        picker.set_input_files(str(wrong_folder))
        expect(status).to_contain_text("Folder rejected")
        expect(picker).to_be_enabled()
        assert page.evaluate("document.getElementById('ccg-local-folder').files.length") == 0
        assert page.evaluate("window.pickerHandoffs") == 0
        if interrupt or reselect or silent_reset:
            assert success_folder is not None
            # Controlled lifecycle events in native Chromium, not an assertion
            # that the browser actually entered its frozen process state.
            page.evaluate("""() => {
                const originalRead = File.prototype.arrayBuffer;
                window.fixtureReadCount = 0;
                File.prototype.arrayBuffer = async function() {
                    const ordinal = ++window.fixtureReadCount;
                    const bytes = await originalRead.call(this);
                    if (ordinal !== 1) return bytes;
                    await new Promise(resolve => setTimeout(resolve, 100));
                    await new Promise(resolve => {window.releaseFixtureRead = resolve;});
                    window.finishedFixtureRead = true;
                    return bytes;
                };
            }""")
            picker.set_input_files(str(success_folder))
            wait_for_receipt(page, "() => typeof window.releaseFixtureRead === 'function'")
            if reselect or silent_reset:
                # A second native file selection can be delivered while the
                # old File read is pending. Exercise it in the real browser,
                # without claiming this is a physical picker interaction.
                if silent_reset:
                    picker.evaluate("node => node.value=''")
                else:
                    picker.set_input_files(str(wrong_folder))
                page.evaluate("window.releaseFixtureRead()")
                wait_for_receipt(page, "() => window.finishedFixtureRead === true")
                expect(status).to_contain_text("selection changed", timeout=3000)
                expect(picker).to_be_enabled()
                assert picker.evaluate("node => node.files.length") == 0
                assert page.evaluate("window.pickerHandoffs") == 0
                assert page.evaluate("window.fixtureReadCount") == 1
                picker.set_input_files(str(success_folder))
                expect(status).to_contain_text("Verified local files", timeout=30000)
                wait_for_receipt(page, "() => !!window.pickerReceipt")
                expected = ({"size": (success_folder / "fixture.txt").stat().st_size,
                             "sha": hashlib.sha256((success_folder / "fixture.txt").read_bytes()).hexdigest()}
                            if stub else {"size": PACKAGE_SIZE, "sha": GUARDED_PACKAGE_SHA})
                assert page.evaluate("window.pickerReceipt") == expected
                assert page.evaluate("window.pickerHandoffs") == 1
                assert page.evaluate("window.fixtureReadCount") == (2 if stub else 49)
                expect(picker).to_be_disabled()
                assert picker.evaluate("node => node.files.length") == 0
            else:
                page.evaluate("""() => {
                    document.dispatchEvent(new Event('freeze'));
                    document.dispatchEvent(new Event('resume'));
                    window.releaseFixtureRead();
                }""")
                wait_for_receipt(page, "() => window.finishedFixtureRead === true")
                wait_for_receipt(page, "() => typeof window.pickerError === 'string'")
                assert "interrupted" in page.evaluate("window.pickerError").lower()
                assert page.evaluate("window.pickerHandoffs") == 0
                expect(status).to_contain_text("interrupted")
                expect(picker).to_be_disabled()
                assert picker.evaluate("node => node.files.length") == 0
                page.wait_for_timeout(150)
                assert page.evaluate("window.fixtureReadCount") == 1
                # Even a stale native input event after resume must not restart
                # this already-rejected one-shot runtime initialization.
                picker.evaluate("node => node.disabled=false")
                picker.set_input_files(str(success_folder))
                page.wait_for_timeout(150)
                assert page.evaluate("window.fixtureReadCount") == 1
                assert page.evaluate("window.pickerHandoffs") == 0
        elif success_folder is not None:
            picker.set_input_files(str(success_folder))
            expect(status).to_contain_text("Verified local files", timeout=30000)
            expect(picker).to_be_disabled()
            wait_for_receipt(page, "() => !!window.pickerReceipt")
            receipt = page.evaluate("window.pickerReceipt")
            if stub:
                data = (success_folder / "fixture.txt").read_bytes()
                assert receipt == {"size":len(data),"sha":hashlib.sha256(data).hexdigest()}
            else:
                # Genuine folder only in explicit local runs. Only the
                # numeric size and hash leave the browser, not ZIP contents.
                assert receipt == {"size":PACKAGE_SIZE,"sha":GUARDED_PACKAGE_SHA}
            assert page.evaluate("document.getElementById('ccg-local-folder').files.length") == 0
            # Simulate a stale UI change even if the input is re-enabled.
            picker.evaluate("node => node.disabled=false")
            picker.set_input_files(str(wrong_folder))
            assert page.evaluate("window.pickerHandoffs") == 1
            expect(status).to_contain_text("Verified local files")
        assert not errors, errors
        assert not rejected, rejected
        assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
        assert page.evaluate("localStorage.length === 0 && sessionStorage.length === 0")
    finally:
        context.close()

def main():
    handler = functools.partial(LocalHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f"http://127.0.0.1:{server.server_port}/"
    try:
        with tempfile.TemporaryDirectory() as directory, sync_playwright() as p:
            fixture = Path(directory, "synthetic")
            fixture.mkdir()
            (fixture / "fixture.txt").write_text("not game data")
            oversized = Path(directory, "oversized")
            oversized.mkdir()
            for i in range(501):
                (oversized / f"fixture-{i}.txt").write_text("synthetic")
            # Use Playwright's pinned headless Chromium by default. New system
            # Chrome versions can hang at CDP directory selection with this
            # Playwright version. Local exact test binaries remain opt-in.
            executable = os.environ.get("COLDITZ_CHROMIUM")
            launch = {"headless": True}
            if executable:
                launch["executable_path"] = executable
            browser = p.chromium.launch(**launch)
            try:
                for width in (390, 1440):
                    run_page(browser, origin, fixture, width, oversized=oversized)
                    print(f"{width}px: real verifier rejects oversized and unrelated directories", flush=True)
                    run_page(browser, origin, fixture, width, success=True, stub=True)
                    print(f"{width}px: synthetic UI download/reselection verified (not gameplay)", flush=True)
                    if original := os.environ.get("COLDITZ_ORIGINAL_FOLDER"):
                        run_page(browser, origin, Path(original).resolve(), width, success=True, oversized=oversized)
                        print(f"{width}px: actual local game ZIP verified (not gameplay)", flush=True)
                run_page(browser, origin, fixture, 390, success=True, stub=True, interrupt=True)
                print("Draft picker: controlled native freeze/resume revokes stale read and completed ZIP", flush=True)
                run_page(browser, origin, fixture, 390, success=True, stub=True, silent_reset=True)
                print("Draft picker: silent native reset rejects stale synthetic read and download", flush=True)
                wrong = Path(directory, "wrong")
                wrong.mkdir()
                (wrong / "unrelated.txt").write_text("synthetic negative folder")
                run_private_picker(browser, origin, wrong, None, oversized=oversized)
                print("Private picker: actual verifier rejects oversized and unrelated native folders", flush=True)
                run_private_picker(browser, origin, wrong, fixture, stub=True)
                print("Private picker: synthetic native folder retry and terminal handoff verified (not gameplay)", flush=True)
                run_private_picker(browser, origin, wrong, fixture, stub=True, interrupt=True)
                print("Private picker: controlled native freeze/resume rejects in-flight synthetic handoff", flush=True)
                run_private_picker(browser, origin, wrong, fixture, stub=True, reselect=True)
                print("Private picker: native reselection discards older synthetic package and permits fresh retry", flush=True)
                run_private_picker(browser, origin, wrong, fixture, stub=True, silent_reset=True)
                print("Private picker: silent native reset rejects stale synthetic handoff", flush=True)
                if original := os.environ.get("COLDITZ_ORIGINAL_FOLDER"):
                    original = Path(original).resolve()
                    run_page(browser, origin, original, 390, success=True, interrupt=True)
                    print("Draft picker: genuine local File read interrupted; fresh selection recreates exact approved ZIP", flush=True)
                    run_private_picker(browser, origin, wrong, original, interrupt=True)
                    print("Private picker: genuine local File read interrupted; no stale handoff or further file read", flush=True)
                    run_private_picker(browser, origin, wrong, original, oversized=oversized)
                    print("Private picker: fresh genuine local folder retry and exact guarded handoff verified (not gameplay)", flush=True)
                    run_private_picker(browser, origin, wrong, original, reselect=True)
                    print("Private picker: genuine File read superseded; fresh original selection verified exact guarded package", flush=True)
                    run_page(browser, origin, original, 390, success=True, silent_reset=True)
                    print("Draft picker: silent native FileList reset stops reads; exact fresh package verified", flush=True)
                    run_private_picker(browser, origin, wrong, original, silent_reset=True)
                    print("Private picker: silent native FileList reset stops reads; exact fresh guarded package verified", flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


if __name__ == "__main__":
    main()
