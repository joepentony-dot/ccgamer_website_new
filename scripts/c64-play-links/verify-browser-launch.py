"""Verify changed direct-play targets using the real emulator and local media."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from html import unescape
import json
import os
from pathlib import Path
import subprocess
from threading import Thread
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


class SiteHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cross-Origin-Opener-Policy", "same-origin")
        self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
        super().end_headers()

    def log_message(self, *_):
        pass


def routes(root, ref=None):
    if ref:
        result = subprocess.run(
            ["git", "show", f"{ref}:play-links.json"],
            cwd=root, check=True, capture_output=True, text=True
        )
        text = result.stdout
    else:
        text = (root / "play-links.json").read_text()
    return {item["slug"]: item for item in json.loads(text)["routes"]}


def verify_launch(browser, origin, route):
    slug = route["slug"]
    context = browser.new_context(service_workers="block")
    try:
        context.route("**/*", lambda request: request.continue_()
                      if urlparse(request.request.url).netloc == urlparse(origin).netloc
                      else request.abort())
        page = context.new_page()
        response = page.goto(origin + f"/games/{slug}/", wait_until="domcontentloaded")
        assert response and response.ok, f"{slug}: canonical page missing"
        button = page.locator('[data-ccg-play-in-emulator="true"]')
        expect(button).to_have_count(1)
        expect(button).to_have_attribute("href", unescape(route["target"]))
        # Visit the real short route and require the real emulator to report a
        # successful mount; an HTTP response or query string alone is insufficient.
        page.goto(origin + f"/play/{slug}/", wait_until="domcontentloaded")
        page.wait_for_url(origin + unescape(route["target"]))
        status = page.locator("[data-online-library-status]")
        expect(status).to_have_text("GAME STARTED", timeout=35000)
        print(f"{slug}: canonical button, short route and real emulator launch passed")
    finally:
        context.close()


def main():
    parser = argparse.ArgumentParser()
    targets = parser.add_mutually_exclusive_group(required=True)
    targets.add_argument("--base")
    targets.add_argument("--slug", action="append")
    args = parser.parse_args()
    root = Path(__file__).resolve().parents[2]
    current = routes(root)
    if args.slug:
        candidates = [current[slug] for slug in args.slug]
    else:
        previous = routes(root, args.base)
        candidates = [route for slug, route in current.items()
                      if route.get("target", "").startswith("/emulator/c64/") and
                      route["target"] != previous.get(slug, {}).get("target")]
    if not candidates:
        print("No new or changed direct-play emulator targets.")
        return
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SiteHandler, directory=root))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(
                executable_path=os.environ.get("CCG_CHROMIUM") or None, headless=True
            )
            for candidate in candidates:
                verify_launch(browser, f"http://127.0.0.1:{server.server_port}", candidate)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
