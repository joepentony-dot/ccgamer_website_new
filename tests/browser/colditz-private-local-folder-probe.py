"""Private real-runtime local-folder and synthetic controller polling qualification.

No original game data is hosted, captured or uploaded; physical hardware and
completion of an escape are separate manual acceptance checks.
"""
import argparse
import subprocess
import tempfile
import time
import colditz_audio_diagnostics as audio_diagnostics
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect

REPO = Path(__file__).resolve().parents[2]
PRIVATE_APP = "ccg-colditz-private.zip"


def run(args):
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
                logs, requests, rejected, errors, failed = [], [], [], [], []
                page.on("console", lambda event: logs.append(event.text))
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.on("requestfailed", lambda request: failed.append(request.url))
                def guard(route):
                    request = route.request
                    requests.append(request.url)
                    if not request.url.startswith(origin + "/") or request.method != "GET" or PRIVATE_APP in urlsplit(request.url).path:
                        rejected.append(request.url)
                        route.abort()
                    else:
                        route.continue_()
                ctx.route("**/*", guard)
                page.goto(url, timeout=90000)
                picker = page.locator("#ccg-local-folder")
                status = page.locator("#ccg-local-status")
                start = page.locator("#startbtn")
                expect(picker).to_be_enabled(timeout=240000)
                assert not start.is_visible() or not start.is_enabled()
                with tempfile.TemporaryDirectory() as path:
                    Path(path, "wrong.txt").write_text("Synthetic negative fixture only")
                    picker.set_input_files(path)
                    expect(status).to_contain_text("Folder rejected", timeout=30000)
                    expect(picker).to_be_enabled()
                assert not start.is_visible() or not start.is_enabled()
                print("Unrelated folder rejected; Start gated.", flush=True)
                picker.set_input_files(str(args.original))
                expect(status).to_contain_text("Verified local files", timeout=120000)
                expect(start).to_be_enabled(timeout=240000)
                expect(start).to_be_visible(timeout=240000)
                # The original application archive is never even requested.
                assert not rejected and not errors and not failed
                assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                for marker in ("Use Storage mode: MEMORY", "Use Root FS storage mode: MEMORY", "networking disabled"):
                    assert any(marker in line for line in logs), marker
                # Read-only check of the exact in-memory archive; no saved copy,
                # no filesystem writes and no application payload in the host.
                import hashlib
                payload = page.evaluate("""()=>Array.from(FS.readFile('/ccg-colditz-private.zip'))""")
                import io, zipfile
                with zipfile.ZipFile(io.BytesIO(bytes(payload))) as archive:
                    assert len(archive.namelist()) == 48 and archive.testzip() is None
                    executable = archive.read("COLDITZ_ALL_ITEMS_FIXED.EXE")
                    assert hashlib.sha256(executable).hexdigest() == "fe072f8e2e6e2731d3ded12a0db56ead58826fe5573f9fe172d9a79ddcdaf951"
                del payload
                print("Actual browser-prepared 48-entry archive and exact guarded EXE verified; no application download/upload.", flush=True)
                start.click()
                for _ in range(150):
                    if any("Showing Window" in log for log in logs) and any("Colditz Escape 1.3.144" in log for log in logs):
                        break
                    page.wait_for_timeout(1000)
                else:
                    raise RuntimeError("Actual guest window did not start")
                page.locator(".emscripten_border").click()
                page.wait_for_timeout(2000)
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
                print("Actual polling: held-stick arm gate, unknown/menu selection gated, keyboard takeover and explicit re-enable, F1 sync, four shoulder selections, no repeated selection, same-slot replacement stops and explicitly re-arms, disconnect stops.", flush=True)
                page.wait_for_timeout(3000)
                snapshot = page.evaluate("()=>Module.boxedwineAudio?.snapshot() ?? null")
                print("Audio (output-frame units):", audio_diagnostics.summarise(snapshot), flush=True)
                # Optional isolated measurement. Keep raw cumulative starvation
                # counters and report resets, never hide an interrupted stream.
                if args.audio_seconds:
                    page.evaluate("""()=>{window.ccgLongTasks=[];if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
                        const observer=new PerformanceObserver(list=>{for(const entry of list.getEntries()){
                            window.ccgLongTasks.push({start:entry.startTime,duration:entry.duration});
                            if(window.ccgLongTasks.length>1024)window.ccgLongTasks.shift();
                        }});observer.observe({type:'longtask'});}}""")
                    started=time.monotonic()
                    previous=snapshot
                    while time.monotonic()-started < args.audio_seconds:
                        page.wait_for_timeout(min(5000, max(1,int(1000*(args.audio_seconds-(time.monotonic()-started))))))
                        current = page.evaluate("()=>Module.boxedwineAudio?.snapshot() ?? null")
                        delta = audio_diagnostics.report_interval(previous,current)
                        if (not delta["available"] or delta.get("deviceReset") or
                                not delta.get("allDevicesAdvanced") or delta.get("starvedOutputMs",0) or
                                any(d["queueFailures"] for d in delta.get("devices",{}).values())):
                            print("Audio observation", round(time.monotonic()-started,2), delta, flush=True)
                        previous=current
                    print("End audio:", audio_diagnostics.summarise(previous), flush=True)
                    print("Observed browser long tasks:", page.evaluate("""()=>({count:ccgLongTasks.length,
                        maxMs:Math.max(0,...ccgLongTasks.map(x=>x.duration))})"""), flush=True)
                    print("This is numerical output evidence, not physical audible qualification.", flush=True)
                print("Guest starvation warnings:", sum("starving for" in line for line in logs), flush=True)
                assert not rejected and not errors and not failed
                assert page.evaluate("async () => (await indexedDB.databases()).length") == 0
                print("Safety: zero rejected/external/app-archive requests, failed requests, page exceptions, IndexedDB.", flush=True)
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
