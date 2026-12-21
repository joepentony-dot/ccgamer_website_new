"""Real browser preflight of a byte-verified official runtime, without any game data."""
import functools
import http.server
import os
import shutil
import sys
import threading
from pathlib import Path
from urllib.parse import urlencode, urlsplit

from playwright.sync_api import sync_playwright, expect

CSP = ("default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; "
       "style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self'; "
       "img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; "
       "frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        self.send_header("Cross-Origin-Resource-Policy", "same-origin")
        self.send_header("Content-Security-Policy", CSP)
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)
        return None

    def log_message(self, *_args):
        pass


def main(runtime):
    # CI receives only runtime files verified by the acquisition script, not any
    # original game binaries or game data. This is a generic boot prerequisite.
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0),
                                              functools.partial(Handler, directory=str(runtime)))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f"http://127.0.0.1:{server.server_port}"
    query = urlencode({"root": "TinyCore15Wine11.0-web.zip", "p": "notepad.exe",
                       "auto": "false", "storage": "memory", "rootfs": "memory",
                       "network": "off", "jit-record": "false", "wine-override": "nomono"})
    try:
        with sync_playwright() as playwright:
            chrome = os.environ.get("COLDITZ_CHROMIUM") or shutil.which("google-chrome")
            browser = playwright.chromium.launch(headless=True, **({"executable_path": chrome} if chrome else {}))
            context = browser.new_context(service_workers="block")
            page = context.new_page()
            logs, external, errors = [], [], []
            page.on("console", lambda event: logs.append(event.text))
            page.on("pageerror", lambda error: errors.append(str(error)))

            def guard(route):
                parsed = urlsplit(route.request.url)
                if parsed.scheme in ("http", "https") and not route.request.url.startswith(origin + "/"):
                    external.append(route.request.url)
                    route.abort()
                else:
                    route.continue_()
            context.route("**/*", guard)
            try:
                page.goto(origin + "/boxedwine.html?" + query, timeout=90000)
                start = page.locator("#startbtn")
                expect(start).to_be_visible(timeout=240000)
                expect(start).to_be_enabled(timeout=240000)
                for marker in ("Use Storage mode: MEMORY", "Use Root FS storage mode: MEMORY", "networking disabled"):
                    assert any(marker in line for line in logs), f"Missing runtime safety marker: {marker}"
                assert not any("Use Storage mode: INDEXED_DB" in line or "Use Root FS storage mode: INDEXED_DB" in line for line in logs)
                assert not external, external
                assert not errors, errors
                assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                print("REAL browser runtime bootstrap passed: memory-only stores, networking disabled, no external requests or IndexedDB.")
                print("Generic Start control ready. This is not Colditz gameplay qualification.")
            finally:
                context.close()
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join()


if __name__ == "__main__":
    main(Path(sys.argv[1]).resolve())
