#!/usr/bin/env python3
"""Rendered checks of real homepage artwork and CCG Games return link.

Use the repository HTML/CSS/asset rather than a replacement fixture.
Block scripts and external services to prove the links and artwork work
without hydration; this is not a production-network or Lighthouse audit.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import os
import shutil
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
OUT = os.environ.get("CCG_SUPPORT_REPORT")
LINKS = [
    "https://ko-fi.com/cheekycommodoregamer",
    "https://www.patreon.com/CheekyCommodoreGamer",
    "https://www.youtube.com/@CheekyCommodoreGamer",
    "/support.html",
]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

def mode(page, value):
    page.evaluate("""value => {
      for (const el of [document.documentElement, document.body]) {
        el.dataset.mode = value;
        el.dataset.ccgMode = value;
      }
    }""", value)

def check(browser, origin, width, colour):
    ctx = browser.new_context(viewport={"width": width, "height": 900}, reduced_motion="reduce", service_workers="block")
    ctx.route("**/*", lambda route: route.continue_() if route.request.url.startswith(origin + "/") and route.request.resource_type != "script" else route.abort())
    p = ctx.new_page()
    try:
        p.goto(origin + "/home.html", wait_until="domcontentloaded")
        mode(p, colour)
        panel = p.locator(".home-support-art")
        panel.scroll_into_view_if_needed()
        art = panel.locator(".home-support-art__image")
        assert art.is_visible(), (width, colour, "missing artwork")
        assert art.evaluate("async img => {await img.decode(); return img.naturalWidth === 2172 && img.naturalHeight === 724;}"), "wrong artwork"
        canvas = panel.locator(".home-support-art__canvas")
        box = canvas.bounding_box()
        assert box["width"] >= 120 and box["height"] >= 40
        active = panel.locator("a:visible")
        assert active.count() == 4, (width, colour, "duplicate or missing visible support links")
        assert [active.nth(i).get_attribute("href") for i in range(4)] == LINKS
        assert active.first.get_attribute("data-ccg-revenue-link") == "ko-fi-beer"
        assert active.first.get_attribute("target") == "_blank"
        assert set(active.first.get_attribute("rel").split()) == {"noopener", "noreferrer"}
        if width <= 700:
            assert abs(box["width"] / box["height"] - 658 / 440) < .08
            assert canvas.evaluate("n => getComputedStyle(n).overflow") == "hidden"
            assert panel.locator(".home-support-art__heading").is_visible()
            assert panel.locator(".home-support-art__hotspot:visible").count() == 0
            for a in active.all():
                r = a.bounding_box()
                assert r["width"] >= 44 and r["height"] >= 44, (width, colour, r)
                a.focus()
                assert a.evaluate("n => n === document.activeElement")
            assert panel.evaluate("n => n.scrollWidth <= n.clientWidth + 2")
        else:
            assert abs(box["width"] / box["height"] - 3) < .08
            assert panel.locator(".home-support-art__mobile:visible").count() == 0
        if OUT:
            panel.screenshot(path=str(Path(OUT) / f"{width}-{colour}-support.png"), animations="disabled")
        p.goto(origin + "/games/ccg-games/", wait_until="domcontentloaded")
        mode(p, colour)
        home = p.get_by_role("link", name="Home", exact=True).and_(p.locator(".ccg-games-hub__home-link"))
        assert home.count() == 1 and home.is_visible(), (width, colour, "no direct Home link")
        assert home.get_attribute("href") == "/home.html"
        box = home.bounding_box()
        hero = p.locator(".ccg-games-hub__hero").bounding_box()
        assert box["width"] >= 44 and box["height"] >= 44 and box["y"] + box["height"] <= hero["y"]
        home.focus()
        assert home.evaluate("n => n === document.activeElement")
        if OUT:
            home.scroll_into_view_if_needed()
            p.screenshot(path=str(Path(OUT) / f"{width}-{colour}-games.png"), animations="disabled")
        home.click()
        p.wait_for_url(origin + "/home.html")
        print(f"PASS {width}px {colour}: original artwork, four real support links and top Home navigation")
    finally:
        ctx.close()

def main():
    if OUT:
        Path(OUT).mkdir(parents=True, exist_ok=True)
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(ROOT)))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        origin = f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as pw:
            exe = os.environ.get("CHROME_BIN") or shutil.which("google-chrome") or shutil.which("chromium")
            browser = pw.chromium.launch(executable_path=exe, args=["--no-sandbox", "--disable-dev-shm-usage"])
            try:
                for width in (320, 390, 430, 600, 1440):
                    for colour in ("c64", "amiga"):
                        check(browser, origin, width, colour)
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()

if __name__ == "__main__":
    main()
