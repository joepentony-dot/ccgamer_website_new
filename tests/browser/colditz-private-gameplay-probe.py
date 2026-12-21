"""Explicit private developer probe; not part of public CI and not a gameplay pass.

Use only a lawfully held original folder and independently verified runtime.
No files are uploaded or screenshots saved. Explicit manual local checkpoint
export is optional. The compatibility probe is deliberately diagnostic, not
installed in the CCG page or loopback host.
"""
import argparse
import io
import importlib.util
from pathlib import Path
import subprocess
import queue
import threading
from urllib.parse import urlsplit

REPO = Path(__file__).resolve().parents[2]
PRIVATE_APP = "ccg-colditz-private.zip"
# Filename is consistent with other private Colditz probes (hyphenated).
save_spec = importlib.util.spec_from_file_location("colditz_save_transfer", Path(__file__).with_name("colditz-private-save-transfer.py"))
save_transfer = importlib.util.module_from_spec(save_spec)
save_spec.loader.exec_module(save_transfer)
audio_spec = importlib.util.spec_from_file_location("colditz_audio_diagnostics", Path(__file__).with_name("colditz_audio_diagnostics.py"))
audio_diagnostics = importlib.util.module_from_spec(audio_spec)
audio_spec.loader.exec_module(audio_diagnostics)


def private_host_command(args):
    if bool(args.preload_generated_save) != bool(args.save_sha256):
        raise ValueError("Provide both the private generated save and its independently recorded SHA-256")
    if args.sample_host_performance and not args.manual:
        raise ValueError("Host performance requires a private headed gameplay session")
    if args.preload_generated_save and not args.manual:
        raise ValueError("Save transfer requires a private headed manual qualification")
    if getattr(args, "export_generated_save", None) and (not args.manual or not args.browser_local_folder):
        raise ValueError("Checkpoint export requires private manual browser-local-folder qualification")
    if args.experimental_drop_guard and not args.experimental_audio:
        raise ValueError("Drop guard trial requires explicit experimental audio mode")
    if args.browser_local_folder:
        # This exact existing candidate always applies the opt-in guard and
        # pinned audio worklet. Do not silently switch the package variant.
        if not args.experimental_drop_guard or not args.experimental_audio:
            raise ValueError("Browser-local folder mode requires explicit audio and drop guard opt-in")
        return ["node", str(REPO / "scripts/colditz-runtime-host.mjs"),
                "--reviewed-runtime-browser-folder-rehearsal", str(args.runtime), str(args.manifest)]
    return ["node", str(REPO / "scripts/colditz-runtime-host.mjs"),
            ("--reviewed-runtime-drop-guard-rehearsal" if args.experimental_drop_guard else
             "--reviewed-runtime-audio-rehearsal" if args.experimental_audio else
             "--reviewed-runtime-rehearsal"), str(args.original), str(args.runtime), str(args.manifest)]


def request_allowed(url, method, origin, browser_local_folder):
    # For the browser-local route, not even a same-origin application ZIP
    # fetch is permitted. The only app bytes come from the folder picker.
    if not url.startswith(origin + "/"):
        return False
    if browser_local_folder:
        return method == "GET" and PRIVATE_APP not in urlsplit(url).path
    return method in ("GET", "HEAD")


def wait_for_operator(page, prompt, reader=input):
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
        try:
            success, value = result.get_nowait()
        except queue.Empty:
            continue
        # The result has been published, so joining cannot wait on stdin.
        worker.join()
        if not success:
            raise value
        return value


def run(args):
    from PIL import Image
    from playwright.sync_api import sync_playwright, expect
    perf_spec = importlib.util.spec_from_file_location("colditz_performance", Path(__file__).with_name("colditz-private-performance-probe.py"))
    perf_probe = importlib.util.module_from_spec(perf_spec)
    perf_spec.loader.exec_module(perf_probe)
    command = private_host_command(args)
    if args.export_generated_save:
        save_transfer.validate_export_target(args.export_generated_save, REPO)
    save_bytes = (save_transfer.verify_generated_save(args.preload_generated_save, args.save_sha256)
                  if args.preload_generated_save else None)
    host = subprocess.Popen(command, stdout=subprocess.PIPE, text=True)
    try:
        url = next((line.strip() for line in host.stdout if line.startswith("http://127.0.0.1:")), None)
        if not url:
            raise RuntimeError("Private runtime failed to start")
        parsed = urlsplit(url)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=not args.manual, executable_path=str(args.chromium))
            ctx = browser.new_context(service_workers="block", viewport={"width": 1024, "height": 768})
            try:
                if args.experimental_gl:
                    ctx.add_init_script(path=Path(__file__).with_name("colditz-legacy-gl-probe.js"))
                if args.experimental_audio:
                    ctx.add_init_script(path=Path(__file__).with_name("colditz-audio-worklet-probe.js"))
                if args.experimental_controller:
                    ctx.add_init_script(path=Path(__file__).with_name("colditz-controller-probe.js"))
                page = ctx.new_page()
                logs, external, errors = [], [], []
                page.on("console", lambda event: logs.append(event.text))
                page.on("pageerror", lambda error: errors.append(str(error)))

                def guard(route):
                    if request_allowed(route.request.url, route.request.method, origin, args.browser_local_folder):
                        route.continue_()
                    else:
                        external.append(route.request.url)
                        route.abort()
                ctx.route("**/*", guard)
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
                for marker in ("Use Storage mode: MEMORY", "Use Root FS storage mode: MEMORY",
                               "networking disabled"):
                    assert any(marker in line for line in logs), marker
                assert not external and not errors
                assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                if save_bytes is not None:
                    print("Private generated save preloaded:", save_transfer.preload_first_slot(page, save_bytes, args.save_sha256))
                    print("Preload only; use the original game's ordinary Load menu to resume and verify the checkpoint.")
                start.click()
                # Ignore pre-game boot/loader frames. Wait for Wine to report
                # the actual guest window before checking its pixel output.
                for _ in range(120):
                    if any("Showing Window" in l for l in logs) and any("Colditz Escape 1.3.144" in l for l in logs):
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
                extrema = []
                for _ in range(args.samples):
                    page.wait_for_timeout(5000)
                    frame = page.locator(".emscripten_border")
                    pixels = Image.open(io.BytesIO(frame.screenshot(timeout=30000))).convert("RGB")
                    # Ignore the canvas border and focus outline.
                    pixels = pixels.crop((4, 4, pixels.width - 4, pixels.height - 4))
                    extrema.append(pixels.getextrema())
                audio_before = None
                audio_token = None
                if args.experimental_audio:
                    # Read numeric diagnostics only, no game files or game state.
                    try:
                        audio_token = audio_diagnostics.start_monitor(page)
                        audio_before = audio_diagnostics.observe(page)
                        print("Audio diagnostics (output-frame units):", audio_diagnostics.summarise(audio_before["audio"]))
                    except Exception as exc:
                        print("Audio diagnostics unavailable:", type(exc).__name__)
                    print("Verified same-origin worklet loaded:", any("CCG verified same-origin AudioWorklet loaded" in l for l in logs))
                    print("Worklet fallback messages:", sum("AudioWorklet unavailable" in l for l in logs))
                exact_game = any("Colditz Escape 1.3.144" in line for line in logs)
                black = all(channel == (0, 0) for sample in extrema for channel in sample)
                print("Original Windows executable reported game version:", exact_game)
                print("Sample RGB ranges:", extrema)
                print("All sampled game frames entirely black:", black)
                print("Texture type errors:", sum("texImage2D: invalid type" in l for l in logs))
                print("Framebuffer copy errors:", sum("Invalid copy texture format combination" in l for l in logs))
                print("Audio underrun messages:", sum("starving for" in l for l in logs))
                print("Disallowed requests attempted / JavaScript exceptions:", len(external), len(errors))
                assert not external and not errors
                assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                assert exact_game, "No confirmation of actual game process"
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
                        wait_for_operator(page, "Enter actual gameplay first, then press Enter here to measure browser scheduling and viewport sizing (not guest FPS): ")
                        try:
                            print("Host browser samples (complete intervals only are comparable):",
                                  perf_probe.sample_host_performance(page))
                        except Exception as exc:
                            print("Host scheduling qualification unavailable:", type(exc).__name__, str(exc))
                            print("Exit fullscreen if active; continue manual gameplay/save qualification.")
                        print("These samples measure browser scheduling, not actual guest FPS or input/audio latency.")
                    if args.export_generated_save:
                        target = args.export_generated_save
                        previous_sha = args.save_sha256
                        while target:
                            wait_for_operator(page, "Use the original game to Save to slot 1 and finish saving, then press Enter here to preserve a NEW private checkpoint: ")
                            assert not external and not errors
                            assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                            receipt = None
                            data = None
                            try:
                                data, sha = save_transfer.read_first_slot(page, previous_sha)
                            except Exception as exc:
                                print("Private export read failed:", type(exc).__name__, str(exc))
                            # Recheck before writing a local checkpoint. Never
                            # save through a session that violated isolation.
                            assert not external and not errors
                            assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                            if data is not None:
                                try:
                                    receipt = save_transfer.preserve_checkpoint(target, data, sha, REPO)
                                except (OSError, ValueError) as exc:
                                    print("Private export preservation failed:", type(exc).__name__, str(exc))
                                finally:
                                    data = None
                            if receipt:
                                previous_sha = receipt["sha"]
                                print("Private original-slot snapshot preserved:", receipt)
                                print("Record genuine HUD/ordinary Load separately; this is not a gameplay or victory pass.")
                                if audio_token is not None:
                                    # Existing checkpoint boundary, no extra
                                    # interaction with the guest or save bytes.
                                    try:
                                        current = audio_diagnostics.observe(page)
                                        print("Checkpoint audio/scheduling observation:",
                                              audio_diagnostics.timed_report(audio_before, current))
                                        audio_before = current
                                    except Exception as exc:
                                        print("Checkpoint audio diagnostics unavailable:", type(exc).__name__)
                                next_target = wait_for_operator(page, "Enter a NEW private .sav path to preserve another checkpoint after further gameplay, or Enter to finish export: ").strip()
                                if not next_target:
                                    break
                                target = Path(next_target)
                                continue
                            retry = wait_for_operator(page, "Keep the game open: Enter to retry, a NEW private .sav path to change target, or 'skip' to finish without export: ").strip()
                            if retry == "skip":
                                break
                            if retry:
                                target = Path(retry)
                    wait_for_operator(page, "When finished, press Enter in this terminal to close the private session: ")
                    if args.experimental_audio:
                        try:
                            audio_after = audio_diagnostics.observe(page)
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
                        print("Total guest starvation warnings:", sum("starving for" in l for l in logs))
                        print("Numeric counters do not establish continuous audible playback or physical latency.")
                    assert not external and not errors
                    assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                    print("End-of-session safety: no disallowed requests, exceptions or IndexedDB. "
                          "Visual acceptance must be recorded separately.")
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
    parser.add_argument("--experimental-audio", action="store_true")
    parser.add_argument("--experimental-drop-guard", action="store_true", help="Opt-in exact private no-slot inventory-preservation candidate; previous fixed package remains default")
    parser.add_argument("--browser-local-folder", action="store_true", help="Use the isolated local-folder picker; no app bytes in the server (requires explicit audio and drop guard opt-in)")
    parser.add_argument("--experimental-controller", action="store_true", help="Opt-in private standard-gamepad bridge controls")
    parser.add_argument("--preload-generated-save", type=Path, help="Private exact first-slot save from your own isolated session; only before Start")
    parser.add_argument("--export-generated-save", type=Path, help="Explicit new .sav path in existing private 0700 directory outside repository; manual original-game first-slot Save only")
    parser.add_argument("--save-sha256", help="Independently recorded SHA-256 of that generated save")
    parser.add_argument("--sample-host-performance", action="store_true", help="Manual actual gameplay: measure desktop/mobile browser scheduling and sizing, not guest FPS")
    parser.add_argument("--manual", action="store_true", help="Keep a headed local Chromium session open for manual testing; requires a desktop browser, not headless shell")
    parser.add_argument("--samples", type=int, default=8, choices=range(4, 13))
    raise SystemExit(run(parser.parse_args()))
