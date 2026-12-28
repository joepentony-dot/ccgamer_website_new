"""Real browser preflight of a byte-verified official runtime, without any game data."""
import functools
import http.server
import os
import importlib.util
import tempfile
import sys
import threading
from pathlib import Path
from urllib.parse import urlencode, urlsplit

# Share acquisition's exact upstream byte identity and bounded local snapshots.
# Importing this module for the local HTTP fixture does not require Playwright.
_ACQUIRE_PATH = Path(__file__).resolve().parents[2] / "scripts/colditz-acquire-boxedwine.py"
_ACQUIRE_SPEC = importlib.util.spec_from_file_location("colditz_preflight_acquire", _ACQUIRE_PATH)
ACQUIRE = importlib.util.module_from_spec(_ACQUIRE_SPEC)
_ACQUIRE_SPEC.loader.exec_module(ACQUIRE)


def runtime_file_specs():
    identity = ACQUIRE.validate_identity(ACQUIRE.pinned_identity_receipt())
    return {**identity["runtime"], "fsfs.js": ACQUIRE.AUX,
            ACQUIRE.ROOT_NAME: ACQUIRE.ROOT}


def stage_runtime(runtime, destination):
    """Stage only the exact official pinned runtime, not arbitrary sibling files."""
    specs = runtime_file_specs()
    for name, spec in specs.items():
        ACQUIRE.copy_verified(runtime / name, destination / name, spec)
    return frozenset(specs)

CSP = ("default-src 'none'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; "
       "style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; connect-src 'self'; "
       "img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; "
       "frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".wasm": "application/wasm"}

    def __init__(self, *args, allowed_names, launch_path, **kwargs):
        self.allowed_paths = frozenset("/" + name for name in allowed_names)
        self.launch_path = launch_path
        super().__init__(*args, **kwargs)

    def send_head(self):
        # SimpleHTTPRequestHandler otherwise serves any file below the input
        # directory, including symlink targets or a mistakenly colocated save.
        # Only a raw exact staged filename may reach its file handler.
        path = self.path.split("?", 1)[0]
        if path not in self.allowed_paths:
            self.send_error(404)
            return None
        if path == "/boxedwine.html" and self.path != self.launch_path:
            self.send_error(403)
            return None
        return super().send_head()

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
    # Never expose a listener over the selected input directory. Every served
    # byte comes from a fresh, private snapshot of the previously pinned files.
    # A missing member/mismatch/symlink fails before any listener or browser.
    with tempfile.TemporaryDirectory(prefix="ccg-runtime-preflight-") as temp:
        staged = Path(temp)
        names = stage_runtime(runtime, staged)
        run_verified_bootstrap(staged, names)


def run_verified_bootstrap(runtime, names):
    from playwright.sync_api import sync_playwright, expect

    query = urlencode({"root": ACQUIRE.ROOT_NAME, "p": "notepad.exe",
                       "auto": "false", "storage": "memory", "rootfs": "memory",
                       "network": "off", "jit-record": "false", "wine-override": "nomono"})
    launch_path = "/boxedwine.html?" + query
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0),
                                              functools.partial(Handler, directory=str(runtime),
                                                                allowed_names=names, launch_path=launch_path))
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    origin = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            chrome = os.environ.get("COLDITZ_CHROMIUM")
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
                page.goto(origin + launch_path, timeout=90000)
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
