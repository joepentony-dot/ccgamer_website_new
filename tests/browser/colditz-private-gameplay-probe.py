"""Explicit private developer probe; not part of public CI and not a gameplay pass.

Use only a lawfully held original folder and independently verified runtime.
No files are uploaded or screenshots saved. The optional compatibility probe
is deliberately diagnostic, not installed in the CCG page or loopback host.
"""
import argparse
import io
from pathlib import Path
import subprocess
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import sync_playwright, expect

REPO = Path(__file__).resolve().parents[2]


def run(args):
    host = subprocess.Popen(
        ["node", str(REPO / "scripts/colditz-runtime-host.mjs"),
         "--reviewed-runtime-rehearsal", str(args.original),
         str(args.runtime), str(args.manifest)], stdout=subprocess.PIPE, text=True)
    try:
        url = next((line.strip() for line in host.stdout if line.startswith("http://127.0.0.1:")), None)
        if not url:
            raise RuntimeError("Private runtime failed to start")
        parsed = urlsplit(url)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True, executable_path=str(args.chromium))
            ctx = browser.new_context(service_workers="block", viewport={"width": 1024, "height": 768})
            try:
                if args.experimental_gl:
                    ctx.add_init_script(path=Path(__file__).with_name("colditz-legacy-gl-probe.js"))
                page = ctx.new_page()
                logs, external, errors = [], [], []
                page.on("console", lambda event: logs.append(event.text))
                page.on("pageerror", lambda error: errors.append(str(error)))

                def guard(route):
                    if route.request.url.startswith(origin + "/"):
                        route.continue_()
                    else:
                        external.append(route.request.url)
                        route.abort()
                ctx.route("**/*", guard)
                page.goto(url, timeout=90000)
                start = page.locator("#startbtn")
                expect(start).to_be_visible(timeout=240000)
                expect(start).to_be_enabled(timeout=240000)
                for marker in ("Use Storage mode: MEMORY", "Use Root FS storage mode: MEMORY",
                               "networking disabled"):
                    assert any(marker in line for line in logs), marker
                assert not external and not errors
                assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                start.click()
                # Ignore pre-game boot/loader frames. Wait for Wine to report
                # the actual guest window before checking its pixel output.
                for _ in range(120):
                    if any("Showing Window" in l for l in logs) and any("Colditz Escape 1.3.144" in l for l in logs):
                        break
                    page.wait_for_timeout(1000)
                else:
                    raise RuntimeError("Actual game window did not appear")
                extrema = []
                for _ in range(args.samples):
                    page.wait_for_timeout(5000)
                    frame = page.locator(".emscripten_border")
                    pixels = Image.open(io.BytesIO(frame.screenshot(timeout=30000))).convert("RGB")
                    # Ignore the canvas border and focus outline.
                    pixels = pixels.crop((4, 4, pixels.width - 4, pixels.height - 4))
                    extrema.append(pixels.getextrema())
                exact_game = any("Colditz Escape 1.3.144" in line for line in logs)
                black = all(channel == (0, 0) for sample in extrema for channel in sample)
                print("Original Windows executable reported game version:", exact_game)
                print("Sample RGB ranges:", extrema)
                print("All sampled game frames entirely black:", black)
                print("Texture type errors:", sum("texImage2D: invalid type" in l for l in logs))
                print("Framebuffer copy errors:", sum("Invalid copy texture format combination" in l for l in logs))
                print("Audio underrun messages:", sum("starving for" in l for l in logs))
                print("External requests attempted / JavaScript exceptions:", len(external), len(errors))
                assert not external and not errors
                assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                assert exact_game, "No confirmation of actual game process"
                if black:
                    print("BLOCKED: no rendered gameplay. No acceptance pass.")
                    return 2
                print("Non-black output detected; manual gameplay, controls, inventory and audio qualification still required.")
                return 3
            finally:
                ctx.close()
                browser.close()
    finally:
        host.terminate()
        host.wait(timeout=10)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--original", required=True, type=Path)
    parser.add_argument("--runtime", required=True, type=Path)
    parser.add_argument("--manifest", required=True, type=Path)
    parser.add_argument("--chromium", required=True, type=Path)
    parser.add_argument("--experimental-gl", action="store_true")
    parser.add_argument("--samples", type=int, default=8, choices=range(4, 13))
    raise SystemExit(run(parser.parse_args()))
