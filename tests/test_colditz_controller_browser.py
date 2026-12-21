"""Actual browser event-order fixture; no game, runtime, or physical controller."""
import os
from pathlib import Path
import unittest


@unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_CONTROLLER_FIXTURE"),
                     "optional synthetic Chromium qualification")
class ControllerBrowserFixture(unittest.TestCase):
    def test_trusted_keyboard_handoff_and_neutral_rearm(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<div class="emscripten_border"><canvas tabindex="0"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                  window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                  Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                  window.edges=[];
                  for(const type of ['keydown','keyup'])
                    addEventListener(type,e=>{if(e.code==='ArrowRight')
                      edges.push([e.type,e.code,e.isTrusted]);});
                  ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===1")
                page.keyboard.down("ArrowRight")
                expect(status).to_have_text("Controller off; keyboard in use — enable again")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","ArrowRight",False], ["keyup","ArrowRight",False],
                    ["keydown","ArrowRight",True]])
                # Physical key still down: explicit activation cannot overlap.
                enable.click()
                expect(status).to_have_text("Release gameplay keyboard keys, then enable controller again")
                page.keyboard.up("ArrowRight")
                self.assertEqual(page.evaluate("edges.at(-1)"), ["keyup","ArrowRight",True])
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(150)
                self.assertEqual(page.evaluate("edges.length"),4)
                page.evaluate("() => testPad.buttons[15].pressed=false")
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===5")
                self.assertEqual(page.evaluate("edges.at(-1)"),["keydown","ArrowRight",False])
                page.evaluate("() => testPad.buttons[15].pressed=false")
                page.wait_for_function("edges.length===6")
                self.assertEqual(page.evaluate("edges.at(-1)"),["keyup","ArrowRight",False])
                self.assertEqual(errors,[])
            finally:
                browser.close()


if __name__ == "__main__":
    unittest.main()
