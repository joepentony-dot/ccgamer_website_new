"""Private real-runtime local-folder and synthetic controller polling qualification.

No original game data is hosted, captured or uploaded; physical hardware and
completion of an escape are separate manual acceptance checks.
"""
import argparse
import importlib.util
import subprocess
import tempfile
import time
from pathlib import Path
from urllib.parse import urlsplit

REPO = Path(__file__).resolve().parents[2]
# Reuse the manual gameplay probe's existing fail-closed isolation evidence.
# No second implementation with a weaker request, popup or socket boundary.
spec = importlib.util.spec_from_file_location(
    "colditz_gameplay", Path(__file__).with_name("colditz-private-gameplay-probe.py"))
gameplay = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gameplay)
audio_diagnostics = gameplay.audio_diagnostics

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


def attach_local_folder_evidence(ctx, page, origin):
    evidence = gameplay.SessionEvidence()
    evidence.attach(ctx, page, origin, browser_local_folder=True)
    return evidence


def verify_browser_package(page):
    receipt = page.evaluate(PACKAGE_READBACK_JS)
    if receipt != {"size": GUARDED_PACKAGE_SIZE, "sha": GUARDED_PACKAGE_SHA}:
        raise RuntimeError("Private browser package differs from the exact guarded receipt")
    return receipt


def run(args):
    from playwright.sync_api import sync_playwright, expect

    host = subprocess.Popen(
        ["node", str(REPO / "scripts/colditz-runtime-host.mjs"),
         "--reviewed-runtime-browser-folder-rehearsal", str(args.runtime),
         str(args.manifest)], stdout=subprocess.PIPE, text=True)
    try:
        url = next((line.strip() for line in host.stdout if line.startswith("http://127.0.0.1:")), None)
        assert url, "Private host unavailable"
        parsed = urlsplit(url)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        with sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=str(args.chromium) if args.chromium else None, headless=True)
            ctx = browser.new_context(service_workers="block", viewport={"width": 1024, "height": 768})
            try:
                for probe in ("colditz-legacy-gl-probe.js", "colditz-audio-worklet-probe.js", "colditz-controller-probe.js"):
                    ctx.add_init_script(path=Path(__file__).with_name(probe))
                page = ctx.new_page()
                evidence = attach_local_folder_evidence(ctx, page, origin)
                page.goto(url, timeout=90000)
                picker = page.locator("#ccg-local-folder")
                status = page.locator("#ccg-local-status")
                start = page.locator("#startbtn")
                expect(picker).to_be_enabled(timeout=240000)
                assert not start.is_visible() or not start.is_enabled()
                evidence.verify_boundary(page)
                with tempfile.TemporaryDirectory() as path:
                    Path(path, "wrong.txt").write_text("Synthetic negative fixture only")
                    picker.set_input_files(path)
                    expect(status).to_contain_text("Folder rejected", timeout=30000)
                    expect(picker).to_be_enabled()
                assert not start.is_visible() or not start.is_enabled()
                evidence.verify_boundary(page)
                print("Unrelated folder rejected; Start gated.", flush=True)
                picker.set_input_files(str(args.original))
                expect(status).to_contain_text("Verified local files", timeout=120000)
                expect(start).to_be_enabled(timeout=240000)
                expect(start).to_be_visible(timeout=240000)
                # Verify both the shared transport boundary and exact original
                # archive in the browser virtual FS before issuing Start.
                evidence.verify_boundary(page)
                for marker in ("Use Storage mode: MEMORY", "Use Root FS storage mode: MEMORY", "networking disabled"):
                    if not evidence.markers[marker]:
                        raise RuntimeError("Missing runtime marker: " + marker)
                receipt = verify_browser_package(page)
                evidence.verify_boundary(page)
                print("Actual browser-prepared archive matches exact prior guarded 48-entry/CRC-verified package:",
                      receipt, flush=True)
                start.click()
                for _ in range(150):
                    evidence.assert_clean()
                    if evidence.markers["Showing Window"] and evidence.markers["Colditz Escape 1.3.144"]:
                        break
                    page.wait_for_timeout(1000)
                else:
                    raise RuntimeError("Actual guest window did not start")
                page.locator(".emscripten_border").click()
                page.wait_for_timeout(2000)
                evidence.verify_boundary(page)
                print("Actual Windows guest window started.", flush=True)
                # Synthetic standard-mapped snapshot, actual polling timer and user
                # gesture, actual game keyboard event delivery. Not a hardware test.
                page.evaluate("""()=>{window.testPad={index:0,id:'synthetic standard fixture',mapping:'standard',connected:true,
                    axes:[0.9,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.testPad]});
                    ccgPrivateController.mount();}""")
                page.get_by_role("button", name="Enable controller").click()
                controller_status = page.locator("#controls [role=status]")
                expect(controller_status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(350)
                expect(controller_status).to_have_text("Release controller buttons to start")
                page.evaluate("()=>window.testPad.axes[0]=0")
                expect(controller_status).to_have_text("Controller active; select current prisoner")
                page.keyboard.press("Escape")
                expect(controller_status).to_have_text("Controller off; keyboard in use — enable again")
                page.wait_for_timeout(700)
                page.keyboard.press("Space")
                page.wait_for_timeout(700)
                page.keyboard.press("Space")
                page.wait_for_timeout(700)
                sync = page.get_by_label("Current prisoner (for shoulder cycling)")
                # Initial/loaded current nation is unknown: no guessed shoulder
                # cycling until an explicit keyboard selection. The original
                # guest handles F1; select state follows the actual input.
                expect(sync).to_have_value("")
                page.get_by_role("button", name="Enable controller").click()
                expect(controller_status).to_have_text("Controller active; select current prisoner")
                page.evaluate("()=>window.testPad.buttons[5].pressed=true")
                page.wait_for_timeout(350)
                expect(sync).to_have_value("")
                page.evaluate("()=>window.testPad.buttons[5].pressed=false")
                page.wait_for_timeout(250)
                page.keyboard.down("F1")
                page.wait_for_timeout(200)
                page.keyboard.up("F1")
                expect(sync).to_have_value("0")
                expect(controller_status).to_have_text("Controller off; keyboard in use — enable again")
                page.get_by_role("button", name="Enable controller").click()
                expect(controller_status).to_have_text("Controller active")
                for expected in ("1", "2", "3", "0"):
                    page.evaluate("()=>window.testPad.buttons[5].pressed=true")
                    expect(sync).to_have_value(expected)
                    page.wait_for_timeout(300)
                    expect(sync).to_have_value(expected)
                    page.evaluate("()=>window.testPad.buttons[5].pressed=false")
                    page.wait_for_timeout(250)
                # A menu can change the guest's current nation via Load.
                # Keep movement available, but refuse blind next-prisoner input.
                page.evaluate("()=>window.testPad.buttons[9].pressed=true")
                expect(sync).to_have_value("")
                expect(controller_status).to_have_text("Controller active; select current prisoner")
                page.evaluate("()=>window.testPad.buttons[9].pressed=false")
                page.wait_for_timeout(250)
                page.evaluate("()=>window.testPad.buttons[5].pressed=true")
                page.wait_for_timeout(350)
                expect(sync).to_have_value("")
                page.evaluate("()=>window.testPad.buttons[5].pressed=false")
                page.wait_for_timeout(250)
                # Exercise the actual polling bridge during controller identity
                # change. A different pad in the same slot must stop it, even
                # if the synthetic replacement already holds a direction.
                page.evaluate("()=>window.testPad.axes[0]=0.9")
                page.wait_for_timeout(500)
                page.evaluate("""()=>{window.testPad={...window.testPad,id:'replacement fixture',
                    axes:[-0.9,0,0,0]}}""")
                expect(controller_status).to_have_text("Controller off")
                page.get_by_role("button", name="Enable controller").click()
                expect(controller_status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(350)
                expect(controller_status).to_have_text("Release controller buttons to start")
                page.evaluate("()=>window.testPad.axes[0]=0")
                expect(controller_status).to_contain_text("Controller active")
                page.evaluate("()=>window.testPad.axes[0]=0.9")
                page.wait_for_timeout(500)
                page.evaluate("()=>window.testPad=null")
                expect(controller_status).to_have_text("Controller off")
                evidence.verify_boundary(page)
                print("Actual polling: held-stick arm gate, unknown/menu selection gated, keyboard takeover and explicit re-enable, F1 sync, four shoulder selections, no repeated selection, same-slot replacement stops and explicitly re-arms, disconnect stops.", flush=True)
                page.wait_for_timeout(3000)
                token = audio_diagnostics.start_monitor(page)
                try:
                    snapshot = audio_diagnostics.observe(page)
                    print("Audio (output-frame units):", audio_diagnostics.summarise(snapshot["audio"]), flush=True)
                    # Report all bounded observations, including no-output, device
                    # resets, visibility changes and unsupported Long Tasks.
                    if args.audio_seconds:
                        started = time.monotonic()
                        previous = snapshot
                        while time.monotonic()-started < args.audio_seconds:
                            page.wait_for_timeout(min(5000, max(1,int(1000*(args.audio_seconds-(time.monotonic()-started))))))
                            evidence.assert_clean()
                            current = audio_diagnostics.observe(page)
                            print("Audio/scheduling observation", round(time.monotonic()-started,2),
                                  audio_diagnostics.timed_report(previous,current), flush=True)
                            previous = current
                        print("End audio:", audio_diagnostics.summarise(previous["audio"]), flush=True)
                        print("Numerical output/scheduling observations, not physical audible or latency qualification.", flush=True)
                finally:
                    audio_diagnostics.stop_monitor(page, token)
                print("Guest starvation warnings:", evidence.markers["starving for"], flush=True)
                evidence.verify_boundary(page)
                print("Safety: no observed rejected/external/app-archive requests, transport/HTTP/JavaScript failures,"
                      " popups, crashes, WebSocket attempts or IndexedDB.", flush=True)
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
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--audio-seconds", type=int, default=0)
    args = parser.parse_args()
    if not 0 <= args.audio_seconds <= 900:
        parser.error("audio sample must be between 0 and 900 seconds")
    run(args)
