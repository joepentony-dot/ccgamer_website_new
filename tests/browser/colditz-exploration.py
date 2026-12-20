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
import zipfile
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2] / "games/ccg-games/colditz-exploration"
FIXED_SHA = "79daf9e6ac587615ea4f3d073877cfb53e5af2363cb7c0295723f890e023a29a"
FIXED_EXE = "COLDITZ_ALL_ITEMS_FIXED.EXE"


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


def run_page(browser, origin, folder, width, success=False, stub=False):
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
                    export async function prepareFolder(files) {{
                      if (files.length !== 1 || !files[0].name.endsWith('.txt'))
                        throw Error('Synthetic test input required');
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
                    assert len(archive.namelist()) == 48
                    assert "COLDITZ.EXE" not in archive.namelist()
                    assert hashlib.sha256(archive.read(FIXED_EXE)).hexdigest() == FIXED_SHA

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
                    run_page(browser, origin, fixture, width)
                    print(f"{width}px: real verifier rejects unrelated directory", flush=True)
                    run_page(browser, origin, fixture, width, success=True, stub=True)
                    print(f"{width}px: synthetic UI download/reselection verified (not gameplay)", flush=True)
                    if original := os.environ.get("COLDITZ_ORIGINAL_FOLDER"):
                        run_page(browser, origin, Path(original).resolve(), width, success=True)
                        print(f"{width}px: actual local game ZIP verified (not gameplay)", flush=True)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


if __name__ == "__main__":
    main()
