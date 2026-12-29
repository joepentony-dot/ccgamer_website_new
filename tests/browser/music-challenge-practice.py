#!/usr/bin/env python3
"""Native browser release check for the exact static, default-off practice page."""
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlsplit
import shutil

from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[2] / "music-challenge"
FILES = {"index.html", "practice.css", "practice.mjs", "engine.mjs", "fixture-signals.mjs", "release-config.mjs"}
TYPES = {".html": "text/html", ".css": "text/css", ".mjs": "text/javascript"}
PREFIX = "/music-challenge/"


def asset(path):
    if not path.startswith(PREFIX):
        return None
    name = path[len(PREFIX):] or "index.html"
    return ROOT / name if name in FILES else None


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        file = asset(urlsplit(self.path).path)
        if file is None:
            self.send_error(404)
            return
        body = file.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", TYPES[file.suffix])
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


def play(page, width, origin, unavailable=False):
    errors, unexpected = [], []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("request", lambda request: unexpected.append(request.url)
            if not request.url.startswith(origin + PREFIX) or request.method != "GET" else None)
    if unavailable:
        page.add_init_script("window.AudioContext = class { constructor() { throw Error('No audio available'); } };")
    else:
        page.add_init_script("""window.__ccgOscillators = 0;
            const original = OscillatorNode.prototype.start;
            OscillatorNode.prototype.start = function (...args) {
                window.__ccgOscillators++; return original.apply(this, args);
            };""")
    page.goto(origin + PREFIX)
    expect(page.locator("#practice")).to_be_visible()
    expect(page.locator("#availability")).to_be_hidden()
    if width == 390:
        page.get_by_role("radio", name="Guess the Composer").check()
        expect(page.locator("#samples button").first).to_contain_text("Nova Circuit")
    elif width == 1280:
        page.get_by_role("radio", name="Name That Year").check()
        expect(page.locator("#samples button").first).to_contain_text("1985")
    page.get_by_role("button", name="Start challenge").click()
    expect(page.get_by_role("radio", name="Guess the Game")).to_be_disabled()
    expect(page.get_by_role("radio", name="Guess the Composer")).to_be_disabled()
    expect(page.get_by_role("radio", name="Name That Year")).to_be_disabled()
    if unavailable:
        expect(page.locator("#status")).to_contain_text("Audio unavailable")
    else:
        page.wait_for_function("window.__ccgOscillators > 0")
    for index in range(5):
        expect(page.locator("#round")).to_have_text(f"Round {index + 1} / 5")
        page.get_by_role("button", name="Show text cue").click()
        expect(page.locator("#status")).to_contain_text("Text cue:")
        count = int(page.locator("#status").inner_text().split(": ")[1].split()[0])
        title = page.locator("#samples button").nth(count - 1).inner_text().split(" — ")[0]
        page.locator("#answers").get_by_role("button", name=title, exact=True).click()
        expect(page.locator("#status")).to_contain_text("Correct!")
        page.get_by_role("button", name="See result" if index == 4 else "Next round").click()
    expect(page.locator("#status")).to_contain_text("No score submitted")
    assert int(page.locator("#score").inner_text().split()[1]) >= 500
    expect(page.get_by_role("radio", name="Guess the Game")).to_be_enabled()
    if width == 390:
        page.get_by_role("radio", name="Guess the Game").check()
        expect(page.locator("#samples button").first).to_contain_text("Orbit Rescue")
    page.get_by_role("button", name="Play again").click()
    expect(page.locator("#score")).to_have_text("Score 0")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), f"Overflow at {width}px"
    assert not errors, errors
    assert not unexpected, unexpected
    assert not page.context.cookies(), "Practice must not create cookies"
    print(f"{width}px five-round practice, restart, {'text-only fallback' if unavailable else 'native WebAudio oscillator start'}, no network writes/overflow PASS")


def check_locked_origin(browser):
    # Fulfil canonical-origin requests locally: do not contact the real site or deploy.
    page = browser.new_page(viewport={"width": 390, "height": 850})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def route_local(route):
        url = urlsplit(route.request.url)
        file = asset(url.path) if url.netloc == "www.cheekycommodoregamer.co.uk" else None
        if file is None:
            route.abort()
        else:
            route.fulfill(body=file.read_bytes(), status=200, content_type=TYPES[file.suffix])

    page.route("**/*", route_local)
    page.goto("https://www.cheekycommodoregamer.co.uk/music-challenge/?unlock=true")
    page.wait_for_load_state("networkidle")
    expect(page.locator("#availability")).to_be_visible()
    expect(page.locator("#practice")).to_be_hidden()
    assert not errors, errors
    page.close()
    print("Canonical HTTPS origin remains default-off even with unlock query PASS")


def main():
    binary = shutil.which("google-chrome") or shutil.which("chromium")
    assert binary, "System Chromium unavailable"
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    worker = Thread(target=server.serve_forever, daemon=True)
    worker.start()
    origin = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=binary, headless=True, args=["--no-sandbox"])
            try:
                for width in (320, 390, 1280):
                    page = browser.new_page(viewport={"width": width, "height": 850})
                    try:
                        play(page, width, origin, unavailable=width == 320)
                    finally:
                        page.close()
                check_locked_origin(browser)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        worker.join()


if __name__ == "__main__":
    main()
