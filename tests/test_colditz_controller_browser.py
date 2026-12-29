"""Actual browser event-order fixture; no game, runtime, or physical controller."""
import os
from pathlib import Path
import unittest
from colditz_native_browser import launch_native_chromium


class NativeBrowserLaunchBoundary(unittest.TestCase):
    def test_local_override_is_explicit_and_hosted_default_is_pinned(self):
        from unittest.mock import Mock, patch
        for environment, expected in (
            ({}, {"headless": True}),
            ({"COLDITZ_CHROMIUM": "/private/chromium"},
             {"headless": True, "executable_path": "/private/chromium"}),
            ({"COLDITZ_CHROMIUM": "/private/chromium", "GITHUB_ACTIONS": "true"},
             {"headless": True}),
        ):
            with self.subTest(environment=environment), patch.dict(os.environ, environment, clear=True):
                playwright = Mock()
                self.assertIs(launch_native_chromium(playwright), playwright.chromium.launch.return_value)
                playwright.chromium.launch.assert_called_once_with(**expected)


@unittest.skipUnless(os.environ.get("COLDITZ_NATIVE_CONTROLLER_FIXTURE"),
                     "optional synthetic Chromium qualification")
class ControllerBrowserFixture(unittest.TestCase):
    def test_native_top_row_digit_handoff_and_neutral_rearm(self):
        # Real DOM keyboard edges and timer, synthetic standard pad only.
        # The pinned Web guest maps keypad and top-row digits to the same
        # SDL scancodes; never let both sources own those actions.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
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
                    addEventListener(type,e=>{if(['Numpad6','Digit6','Digit5'].includes(e.code))
                      edges.push([e.type,e.code,e.isTrusted,e.defaultPrevented]);});
                  ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===1")
                page.keyboard.down("6")
                expect(status).to_have_text("Controller off; keyboard in use — enable again")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6",False,False], ["keyup","Numpad6",False,False],
                    ["keydown","Digit6",True,False]])
                page.keyboard.down("5")
                page.keyboard.up("6")
                enable.click()
                expect(status).to_have_text("Release gameplay keyboard keys, then enable controller again")
                page.keyboard.up("5")
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),6)
                page.evaluate("() => testPad.axes[0]=0")
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===7")
                page.evaluate("() => testPad.axes[0]=0")
                page.wait_for_function("edges.length===8")
                self.assertEqual(page.evaluate("edges.slice(3)"), [
                    ["keydown","Digit5",True,False], ["keyup","Digit6",True,False],
                    ["keyup","Digit5",True,False], ["keydown","Numpad6",False,False],
                    ["keyup","Numpad6",False,False]])
                self.assertEqual(errors,[])
            finally:
                browser.close()

    def test_trusted_keyboard_handoff_and_neutral_rearm(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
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


    def test_direct_shoulder_swap_and_explicit_selector_resync(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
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
                  window.polls=0;
                  Object.defineProperty(navigator,'getGamepads',{value:()=>{polls++;return [testPad]}});
                  window.edges=[];
                  window.shoulders=(l,r)=>{testPad.buttons[4].pressed=l;testPad.buttons[5].pressed=r};
                  for(const type of ['keydown','keyup'])
                    addEventListener(type,e=>{if(/^F[1-4]$/.test(e.code))
                      edges.push([e.type,e.code,e.isTrusted]);});
                  ccgPrivateController.mount();
                }""")
                sync = page.get_by_role("combobox", name="Current prisoner (for shoulder cycling)")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                sync.select_option("0")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("() => shoulders(false,true)")
                page.wait_for_function("edges.length===1")
                expect(sync).to_have_value("1")
                page.evaluate("() => shoulders(true,false)")
                page.wait_for_function("edges.length===2")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","F2",False], ["keyup","F2",False]])
                expect(sync).to_have_value("1")
                neutral_poll = page.evaluate("() => {shoulders(false,false);return polls}")
                page.wait_for_function("(before) => polls > before", arg=neutral_poll)
                page.evaluate("() => shoulders(true,false)")
                page.wait_for_function("edges.length===3")
                expect(sync).to_have_value("0")
                # Changing the displayed baseline cannot leave the old F1 held.
                sync.select_option("2")
                expect(status).to_have_text("Controller off; prisoner resynced — enable again")
                expect(sync).to_have_value("2")
                self.assertEqual(page.evaluate("edges.slice(2)"), [
                    ["keydown","F1",False], ["keyup","F1",False]])
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),4)
                page.evaluate("() => shoulders(false,false)")
                expect(status).to_have_text("Controller active")
                page.evaluate("() => shoulders(false,true)")
                page.wait_for_function("edges.length===5")
                expect(sync).to_have_value("3")
                page.evaluate("() => shoulders(false,false)")
                page.wait_for_function("edges.length===6")
                self.assertEqual(page.evaluate("edges.slice(4)"), [
                    ["keydown","F4",False], ["keyup","F4",False]])
                self.assertEqual(errors,[])
            finally:
                browser.close()



    def test_detached_surface_disarms_and_releases_old_and_document_listeners(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<div class="emscripten_border"><canvas id="original"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                    window.edges=[];
                    const record=(place,e)=>{if(e.code==='ArrowRight')
                      edges.push([place,e.type,e.target.id||'document']);};
                    document.querySelector('#original').addEventListener('keydown',e=>record('old',e));
                    document.querySelector('#original').addEventListener('keyup',e=>record('old',e));
                    document.addEventListener('keydown',e=>record('document',e));
                    document.addEventListener('keyup',e=>record('document',e));
                    window.replaceCanvas=()=>{
                      const old=document.querySelector('#original'), next=document.createElement('canvas');
                      next.id='replacement';
                      next.addEventListener('keydown',e=>record('new',e));
                      next.addEventListener('keyup',e=>record('new',e));
                      old.replaceWith(next);
                    };
                    ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===2")
                page.evaluate("replaceCanvas()")
                expect(status).to_contain_text("game surface changed")
                self.assertEqual(page.evaluate("edges"), [
                    ["old","keydown","original"], ["document","keydown","original"],
                    ["old","keyup","original"], ["document","keyup","document"]])
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),4)
                page.evaluate("() => testPad.buttons[15].pressed=false")
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===6")
                page.evaluate("() => testPad.buttons[15].pressed=false")
                page.wait_for_function("edges.length===8")
                self.assertEqual(page.evaluate("edges.slice(4)"), [
                    ["new","keydown","replacement"], ["document","keydown","replacement"],
                    ["new","keyup","replacement"], ["document","keyup","replacement"]])
                self.assertEqual(errors,[])
            finally:
                browser.close()

    def test_connected_hidden_surface_disarms_and_requires_visible_neutral_rearm(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<style>.concealed{visibility:hidden} .transparent{opacity:0}</style>'
                                 '<div id="controls"></div>'
                                 '<div class="emscripten_border" id="border"><canvas id="game"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                    window.edges=[];
                    for(const type of ['keydown','keyup']) document.addEventListener(type,e=>{
                      if(e.code==='ArrowRight') edges.push([e.type,e.target.id]);
                    });
                    ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===1")
                # Keep the canvas connected and hide via an ancestor class;
                # inline style matching and isConnected alone miss this.
                page.evaluate("() => document.querySelector('#border').classList.add('concealed')")
                expect(status).to_contain_text("game surface changed")
                self.assertEqual(page.evaluate("edges"), [["keydown","game"],["keyup","game"]])
                self.assertTrue(page.evaluate("() => document.querySelector('#game').isConnected"))
                enable.click()
                expect(status).to_contain_text("Selected controller unavailable")
                page.evaluate("() => document.querySelector('#border').classList.replace('concealed','transparent')")
                enable.click()
                expect(status).to_contain_text("Selected controller unavailable")
                page.evaluate("() => {document.querySelector('#border').classList.remove('transparent');"
                              "document.querySelector('#game').style.width='0px'}")
                enable.click()
                expect(status).to_contain_text("Selected controller unavailable")
                page.evaluate("() => document.querySelector('#game').style.width=''")
                # Revealing does not resume the old poll. The held button
                # cannot generate another action until explicitly rearmed.
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),2)
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),2)
                page.evaluate("() => testPad.buttons[15].pressed=false")
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===3")
                page.evaluate("() => testPad.buttons[15].pressed=false")
                page.wait_for_function("edges.length===4")
                self.assertEqual(page.evaluate("edges.slice(2)"), [["keydown","game"],["keyup","game"]])
                self.assertEqual(errors,[])
            finally:
                browser.close()


    def test_transient_native_hidden_handoff_releases_held_keys_before_next_poll(self):
        # Native attribute mutations and timer/listener ordering. Synthetic
        # standard-pad snapshots only: no guest, original assets or hardware.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div><div id="unrelated"></div>'
                                 '<div class="emscripten_border" id="border"><canvas id="game"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                    window.edges=[];
                    const game=document.querySelector('#game');
                    for(const type of ['keydown','keyup'])
                      game.addEventListener(type,e=>edges.push([e.type,e.code]));
                    window.hideRestore=node=>{node.hidden=true;node.hidden=false;};
                    ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                sync = page.get_by_label("Current prisoner (for shoulder cycling)")
                sync.select_option("0")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===1")
                # Unrelated host changes and ordinary visible style/class
                # mutations must not disarm a valid held input.
                page.evaluate("""() => {
                  hideRestore(document.querySelector('#unrelated'));
                  document.querySelector('#border').classList.add('cosmetic');
                  document.querySelector('#game').style.backgroundColor='black';
                }""")
                page.wait_for_timeout(100)
                expect(status).to_have_text("Controller active")
                self.assertEqual(page.evaluate("edges.length"), 1)
                # Mutation observation, not the next polling endpoint, must
                # release movement even though the ancestor is already visible.
                page.evaluate("hideRestore(document.querySelector('#border'))")
                expect(status).to_contain_text("game surface changed")
                expect(sync).to_have_value("")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6"],["keyup","Numpad6"]])
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"), 2)
                page.evaluate("testPad.axes[0]=0")
                expect(status).to_contain_text("Controller active")
                # A synchronous gameplay listener temporarily hides its own
                # canvas; the pending native record must suppress inventory
                # and shoulder edges in the very same gamepad poll.
                page.evaluate("""() => {
                  const game=document.querySelector('#game');
                  game.addEventListener('keydown',e=>{
                    if(e.code==='Numpad6') hideRestore(game);
                  },{once:true});
                  testPad.axes[0]=0.8;testPad.buttons[15].pressed=true;
                }""")
                expect(status).to_contain_text("game surface changed")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6"],["keyup","Numpad6"],
                    ["keydown","Numpad6"],["keyup","Numpad6"]])
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_offscreen_canvas_releases_and_requires_neutral_rearm(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page(viewport={"width":390,"height":844})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<div class="emscripten_border"><canvas id="game" '
                                 'style="position:absolute;left:390px;top:160px"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                  window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                  Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                  window.edges=[];
                  for(const type of ['keydown','keyup']) document.addEventListener(type,e=>{
                    if(e.code==='Numpad6') edges.push([e.type,e.target.id]);
                  });
                  ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                self.assertTrue(page.evaluate("game.checkVisibility()"))
                enable.click()
                expect(status).to_contain_text("Selected controller unavailable")
                page.evaluate("game.style.left='389px'")
                enable.click()
                expect(status).to_contain_text("Controller active")
                page.evaluate("testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===1")
                page.evaluate("game.style.top='844px'")
                expect(status).to_contain_text("game surface changed")
                self.assertEqual(page.evaluate("edges"), [["keydown","game"],["keyup","game"]])
                page.evaluate("game.style.top='160px'")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),2)
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),2)
                page.evaluate("testPad.axes[0]=0")
                expect(status).to_contain_text("Controller active")
                page.evaluate("testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===3")
                page.evaluate("testPad.axes[0]=0")
                page.wait_for_function("edges.length===4")
                self.assertEqual(page.evaluate("edges.slice(2)"), [["keydown","game"],["keyup","game"]])
                self.assertEqual(errors,[])
            finally:
                browser.close()

    def test_inventory_conflicts_require_neutral_per_axis(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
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
                  window.polls=0;
                  Object.defineProperty(navigator,'getGamepads',{value:()=>{polls++;return [testPad]}});
                  window.edges=[];
                  for(const type of ['keydown','keyup'])
                    addEventListener(type,e=>{if(/^Arrow/.test(e.code))
                      edges.push([e.type,e.code,e.isTrusted]);});
                  ccgPrivateController.mount();
                }""")
                page.get_by_role("button", name="Enable controller").click()
                expect(page.get_by_role("status")).to_contain_text("Controller active")

                def snapshot(buttons):
                    before = page.evaluate("""buttons => {
                      for (const n of [12,13,14,15]) testPad.buttons[n].pressed=buttons.includes(n);
                      return polls;
                    }""", buttons)
                    page.wait_for_function("before => polls > before", arg=before)

                snapshot([12,14])
                snapshot([12,13,14])
                snapshot([13,14])
                snapshot([13,15])
                snapshot([13,15])
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","ArrowUp",False], ["keydown","ArrowLeft",False],
                    ["keyup","ArrowUp",False], ["keyup","ArrowLeft",False]])
                # A neutral vertical pair re-arms independently, while the
                # still held horizontal pair remains locked.
                snapshot([15])
                snapshot([13,15])
                self.assertEqual(page.evaluate("edges.at(-1)"), ["keydown","ArrowDown",False])
                snapshot([13])
                snapshot([13,15])
                self.assertEqual(page.evaluate("edges.at(-1)"), ["keydown","ArrowRight",False])
                snapshot([])
                self.assertEqual(page.evaluate("edges.slice(4)"), [
                    ["keydown","ArrowDown",False], ["keydown","ArrowRight",False],
                    ["keyup","ArrowDown",False], ["keyup","ArrowRight",False]])
                self.assertEqual(errors,[])
            finally:
                browser.close()


    def test_menu_transition_has_exclusive_edge_and_requires_complete_neutral(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<div class="emscripten_border"><canvas tabindex="0"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate('''() => {
                  window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                  window.polls=0;
                  Object.defineProperty(navigator,'getGamepads',{value:()=>{polls++;return [testPad]}});
                  window.edges=[];
                  for (const type of ['keydown','keyup'])
                    addEventListener(type,e=>edges.push([e.type,e.code,e.isTrusted]));
                  ccgPrivateController.mount();
                }''')
                page.get_by_role("button", name="Enable controller").click()
                expect(page.get_by_role("status")).to_contain_text("Controller active")

                def snapshot(buttons, x=0):
                    before = page.evaluate('''({buttons,x}) => {
                      testPad.buttons.forEach((button,n)=>button.pressed=buttons.includes(n));
                      testPad.axes[0]=x;
                      return polls;
                    }''', {"buttons": buttons, "x": x})
                    page.wait_for_function("before => polls > before", arg=before)

                snapshot([15], 0.8)
                snapshot([15,9,0,13], 0.8)
                snapshot([9,0,13], -0.8)
                snapshot([0,13], -0.8)
                snapshot([9,13], -0.8)
                snapshot([], 0.45)
                snapshot([13])
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6",False], ["keydown","ArrowRight",False],
                    ["keyup","Numpad6",False], ["keyup","ArrowRight",False],
                    ["keydown","Escape",False], ["keyup","Escape",False]])
                snapshot([], 0.3)
                snapshot([13])
                snapshot([])
                snapshot([9])
                snapshot([])
                self.assertEqual(page.evaluate("edges.slice(6)"), [
                    ["keydown","ArrowDown",False], ["keyup","ArrowDown",False],
                    ["keydown","Escape",False], ["keyup","Escape",False]])
                # F5 pause/resume is also an exclusive transition. Start from
                # an active gameplay gesture and exercise the real polling
                # event order, then try to cross directly into Escape/drop.
                snapshot([15], 0.8)
                snapshot([15,8,0,13], 0.8)
                snapshot([8,9,13], -0.8)
                snapshot([9,13], -0.8)
                snapshot([8,13])
                self.assertEqual(page.evaluate("edges.slice(10)"), [
                    ["keydown","Numpad6",False], ["keydown","ArrowRight",False],
                    ["keyup","Numpad6",False], ["keyup","ArrowRight",False],
                    ["keydown","F5",False], ["keyup","F5",False]])
                snapshot([])
                snapshot([8])
                snapshot([])
                snapshot([13])
                snapshot([])
                self.assertEqual(page.evaluate("edges.slice(16)"), [
                    ["keydown","F5",False], ["keyup","F5",False],
                    ["keydown","ArrowDown",False], ["keyup","ArrowDown",False]])
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_host_control_handoff_releases_before_click_or_focus_and_requires_neutral(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<button id="settings">Runtime settings</button>'
                                 '<input id="filename" aria-label="Local filename">'
                                 '<div class="emscripten_border"><canvas id="game" tabindex="0"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                  window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                  Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                  window.edges=[];
                  for (const type of ['keydown','keyup'])
                    addEventListener(type,e=>edges.push([e.type,e.code,e.isTrusted]));
                  document.querySelector('#settings').addEventListener('pointerdown',()=>edges.push(['settings pointer']));
                  document.querySelector('#filename').addEventListener('focusin',()=>edges.push(['filename focus']));
                  ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_contain_text("Controller active")
                page.evaluate("() => {testPad.axes[0]=0.8;testPad.buttons[15].pressed=true}")
                page.wait_for_function("edges.length===2")
                page.locator('#game').click()
                expect(status).to_contain_text("Controller active")
                page.get_by_role("button", name="Runtime settings").click()
                expect(status).to_contain_text("host control in use")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6",False], ["keydown","ArrowRight",False],
                    ["keyup","Numpad6",False], ["keyup","ArrowRight",False], ["settings pointer"]])
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),5)
                page.evaluate("() => {testPad.axes[0]=0;testPad.buttons[15].pressed=false}")
                expect(status).to_contain_text("Controller active")
                page.evaluate("() => testPad.buttons[13].pressed=true")
                page.wait_for_function("edges.length===6")
                # Programmatic focus in this synthetic fixture produces the same
                # trusted browser focus event as keyboard traversal of host UI.
                page.get_by_role("textbox", name="Local filename").focus()
                expect(status).to_contain_text("host control in use")
                self.assertEqual(page.evaluate("edges.slice(5)"), [
                    ["keydown","ArrowDown",False], ["keyup","ArrowDown",False], ["filename focus"]])
                self.assertEqual(errors, [])
            finally:
                browser.close()


    def test_interrupted_shoulder_selection_does_not_advance_prisoner(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<button id="settings">Runtime settings</button>'
                                 '<div class="emscripten_border"><canvas tabindex="0"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                  window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                  Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                  window.edges=[];
                  for (const type of ['keydown','keyup'])
                    addEventListener(type,e=>edges.push([e.type,e.code,e.isTrusted]));
                  // A synchronous host handoff on the old movement release
                  // must abort the pending F2 on the same controller poll.
                  document.querySelector('canvas').addEventListener('keyup',e=>{
                    if(e.code==='Numpad6') document.querySelector('#settings').focus();
                  },{once:true});
                  ccgPrivateController.mount();
                }""")
                sync = page.get_by_label("Current prisoner (for shoulder cycling)")
                sync.select_option("0")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_contain_text("Controller active")
                page.evaluate("() => testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===1")
                page.evaluate("() => {testPad.axes[0]=0;testPad.buttons[5].pressed=true}")
                expect(status).to_contain_text("host control in use")
                expect(sync).to_have_value("0")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6",False], ["keyup","Numpad6",False]])
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.evaluate("() => testPad.buttons[5].pressed=false")
                expect(status).to_contain_text("Controller active")
                page.evaluate("() => testPad.buttons[5].pressed=true")
                expect(sync).to_have_value("1")
                page.wait_for_function("edges.length===3")
                page.evaluate("() => testPad.buttons[5].pressed=false")
                page.wait_for_function("edges.length===4")
                self.assertEqual(page.evaluate("edges.slice(2)"), [
                    ["keydown","F2",False], ["keyup","F2",False]])
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_transient_surface_detachment_disarms_controller_before_more_edges(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div><div id="unrelated"></div>'
                                 '<div class="emscripten_border"><canvas id="game"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                    window.edges=[];
                    const game=document.querySelector('#game');
                    for(const type of ['keydown','keyup'])
                      game.addEventListener(type,e=>edges.push([e.type,e.code]));
                    window.detachRestore=(node)=>{const parent=node.parentNode;
                      node.remove();parent.append(node);};
                    ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                sync = page.get_by_label("Current prisoner (for shoulder cycling)")
                sync.select_option("0")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===1")
                page.evaluate("detachRestore(document.querySelector('#unrelated'))")
                page.wait_for_timeout(100)
                expect(status).to_have_text("Controller active")
                page.evaluate("detachRestore(document.querySelector('.emscripten_border'))")
                expect(status).to_contain_text("game surface changed")
                expect(sync).to_have_value("")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6"],["keyup","Numpad6"]])
                # Reconnected surface is not an implicit reactivation.
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.evaluate("testPad.axes[0]=0")
                expect(status).to_contain_text("Controller active")
                page.evaluate("""() => {
                  const game=document.querySelector('#game');
                  game.addEventListener('keydown',e=>{
                    if(e.code==='Numpad6') detachRestore(game);
                  },{once:true});
                  testPad.axes[0]=0.8;testPad.buttons[15].pressed=true;
                }""")
                expect(status).to_contain_text("game surface changed")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6"],["keyup","Numpad6"],
                    ["keydown","Numpad6"],["keyup","Numpad6"]])
                self.assertEqual(errors, [])
            finally:
                browser.close()


    def test_prisoner_baseline_invalidates_unowned_scripted_keys_and_ambiguous_host_input(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div><input id="filename">'
                                 '<div class="emscripten_border"><canvas id="game" tabindex="0"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                  window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                  Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                  window.edges=[];
                  for(const type of ['keydown','keyup'])
                    addEventListener(type,e=>{if(/^F[1-4]$/.test(e.code))
                      edges.push([e.type,e.code,e.isTrusted]);});
                  ccgPrivateController.mount();
                }""")
                sync = page.get_by_label("Current prisoner (for shoulder cycling)")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                canvas = page.locator("#game")
                canvas.focus()
                page.keyboard.press("F2")
                expect(sync).to_have_value("1")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("""() => {
                  for (const code of ['F4','Escape'])
                    document.querySelector('#game').dispatchEvent(new KeyboardEvent('keydown',
                      {key:code,code,bubbles:true,cancelable:true}));
                }""")
                expect(sync).to_have_value("")
                expect(status).to_contain_text("unverified selection input")
                canvas.focus()
                page.keyboard.press("F2")
                expect(sync).to_have_value("1")
                page.locator("#filename").focus()
                page.keyboard.press("F4")
                expect(sync).to_have_value("")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => {edges.length=0;testPad.buttons[5].pressed=true}")
                page.wait_for_timeout(150)
                self.assertEqual(page.evaluate("edges"), [])
                page.evaluate("() => testPad.buttons[5].pressed=false")
                page.wait_for_timeout(100)
                canvas.focus()
                page.keyboard.press("F3")
                expect(sync).to_have_value("2")
                expect(status).to_have_text("Controller off; keyboard in use — enable again")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("() => {edges.length=0;testPad.buttons[5].pressed=true}")
                expect(sync).to_have_value("3")
                page.evaluate("() => testPad.buttons[5].pressed=false")
                page.wait_for_function("edges.length===2")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","F4",False], ["keyup","F4",False]])
                self.assertEqual(errors, [])
            finally:
                browser.close()


    def test_fullscreen_presentation_handoff_with_synthetic_document_state(self):
        # Actual DOM, browser timers and event delivery, but the fullscreen
        # property/event and pad are test fixtures, not native fullscreen or hardware.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div><div class="emscripten_border" id="border">'
                                 '<canvas id="game"></canvas></div><div id="unrelated"></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                    window.fixtureFullscreen=null;
                    Object.defineProperty(document,'fullscreenElement',{get:()=>fixtureFullscreen});
                    window.edges=[];
                    for(const type of ['keydown','keyup']) document.addEventListener(type,e=>{
                      if(e.code==='ArrowRight') edges.push([e.type,e.target.id]);
                    });
                    ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===1")
                page.evaluate("""() => {fixtureFullscreen=document.querySelector('#border');
                    document.dispatchEvent(new Event('fullscreenchange'));}""")
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges"), [["keydown","game"],["keyup","game"]])
                page.evaluate("() => testPad.buttons[15].pressed=false")
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===3")
                # The property change alone must be noticed before a delayed event.
                page.evaluate("() => fixtureFullscreen=null")
                expect(status).to_have_text("Release controller buttons to start")
                self.assertEqual(page.evaluate("edges.slice(2)"), [["keydown","game"],["keyup","game"]])
                page.evaluate("() => testPad.buttons[15].pressed=false")
                expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===5")
                page.evaluate("""() => {fixtureFullscreen=document.querySelector('#unrelated');
                    document.dispatchEvent(new Event('fullscreenchange'));}""")
                expect(status).to_contain_text("game surface changed")
                self.assertEqual(page.evaluate("edges.slice(4)"), [["keydown","game"],["keyup","game"]])
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_native_fullscreen_canvas_enter_exit_releases_then_rearms(self):
        # Browser-owned Fullscreen API and trusted fullscreenchange events;
        # the pad is still synthetic and there is no guest runtime or audio.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<div class="emscripten_border" id="border">'
                                 '<canvas id="game" tabindex="0" width="320" height="200"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                    window.edges=[]; window.fullEvents=[];
                    const canvas=document.querySelector('#game'), border=document.querySelector('#border');
                    document.addEventListener('fullscreenchange',e =>
                      fullEvents.push([e.isTrusted,document.fullscreenElement?.id ?? null]));
                    for(const type of ['keydown','keyup']) document.addEventListener(type,e=>{
                      if(e.code==='ArrowRight') edges.push([e.type,e.target.id,e.isTrusted]);
                    });
                    canvas.addEventListener('click',async e=>{
                      if(!e.isTrusted)return;
                      if(document.fullscreenElement)await document.exitFullscreen();
                      else await border.requestFullscreen();
                    });
                    ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                canvas = page.locator("#game")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                # Both transitions are browser-owned and initiated by a
                # trusted canvas click, not a synthetic fullscreen property.
                for transition, target in enumerate(("border", None), start=1):
                    page.evaluate("() => testPad.buttons[15].pressed=true")
                    page.wait_for_function("n=>edges.length===n",arg=2*transition-1)
                    canvas.click()
                    page.wait_for_function("n=>fullEvents.length===n",arg=transition)
                    self.assertEqual(page.evaluate("fullEvents.at(-1)"),[True,target])
                    self.assertEqual(page.evaluate("document.fullscreenElement?.id ?? null"),target)
                    expect(status).to_have_text("Release controller buttons to start")
                    page.wait_for_timeout(100)
                    self.assertEqual(page.evaluate("edges.slice(-2)"), [
                        ["keydown","game",False],["keyup","game",False]])
                    self.assertEqual(page.evaluate("edges.length"),2*transition)
                    page.evaluate("() => testPad.buttons[15].pressed=false")
                    expect(status).to_have_text("Controller active; select current prisoner")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===5")
                page.evaluate("() => testPad.buttons[15].pressed=false")
                page.wait_for_function("edges.length===6")
                self.assertEqual(page.evaluate("edges"),[
                    ["keydown","game",False],["keyup","game",False]]*3)
                self.assertEqual(errors,[])
            finally:
                browser.close()

    def test_inactive_surface_replacement_requires_new_prisoner_assertion(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<div class="emscripten_border"><canvas id="game" tabindex="0"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                  window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                    axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                  Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                  window.edges=[];
                  for(const type of ['keydown','keyup'])
                    addEventListener(type,e=>{if(/^F[1-4]$/.test(e.code)&&!e.isTrusted)
                      edges.push([e.type,e.code]);});
                  ccgPrivateController.mount();
                }""")
                sync = page.get_by_label("Current prisoner (for shoulder cycling)")
                enable = page.get_by_role("button", name="Enable controller")
                disable = page.get_by_role("button", name="Disable controller")
                status = page.get_by_role("status")
                page.locator("#game").focus()
                page.keyboard.press("F2")
                expect(sync).to_have_value("1")
                enable.click()
                expect(status).to_have_text("Controller active")
                disable.click()
                expect(status).to_have_text("Controller off")
                page.evaluate("""() => {
                  const old = document.querySelector('#game');
                  const replacement = old.cloneNode();
                  old.replaceWith(replacement);
                }""")
                enable.click()
                expect(status).to_have_text("Controller active; select current prisoner")
                expect(sync).to_have_value("")
                page.evaluate("() => testPad.buttons[5].pressed=true")
                page.wait_for_timeout(200)
                self.assertEqual(page.evaluate("edges"), [])
                page.evaluate("() => testPad.buttons[5].pressed=false")
                page.wait_for_timeout(100)
                # Explicit resync on the replacement surface, not the old
                # dropdown state, is sufficient for subsequent cycling.
                sync.select_option("2")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("() => testPad.buttons[5].pressed=true")
                expect(sync).to_have_value("3")
                page.evaluate("() => testPad.buttons[5].pressed=false")
                page.wait_for_function("edges.length===2")
                self.assertEqual(page.evaluate("edges"), [["keydown","F4"], ["keyup","F4"]])
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_inactive_surface_handoff_invalidates_selection_before_next_enable(self):
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div><div id="unrelated"></div>'
                                 '<div class="emscripten_border"><canvas id="game"></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                      axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                    window.edges=[];
                    for(const type of ['keydown','keyup'])
                      addEventListener(type,e=>{if(/^F[1-4]$/.test(e.code)&&!e.isTrusted)
                        edges.push([e.type,e.code]);});
                    window.detachRestore=node=>{
                      const parent=node.parentNode;node.remove();parent.append(node);
                    };
                    window.hideRestore=node=>{node.hidden=true;node.hidden=false;};
                    ccgPrivateController.mount();
                }""")
                sync = page.get_by_label("Current prisoner (for shoulder cycling)")
                enable = page.get_by_role("button", name="Enable controller")
                disable = page.get_by_role("button", name="Disable controller")
                status = page.get_by_role("status")
                for operation, selector, immediate in [
                    ("detachRestore", "#game", False), ("detachRestore", ".emscripten_border", True),
                    ("hideRestore", "#game", False), ("hideRestore", ".emscripten_border", True),
                    ("hideRestore", "#game", True), ("hideRestore", ".emscripten_border", False),
                ]:
                    sync.select_option("1")
                    enable.click()
                    expect(status).to_have_text("Controller active")
                    disable.click()
                    page.evaluate("operation=>window[operation](document.querySelector('#unrelated'))", operation)
                    expect(sync).to_have_value("1")
                    if immediate:
                        # Run in the trusted Enable click capture phase, before
                        # its ordinary handler; no delay between the surface handoff
                        # and activation. Node covers an explicitly queued record.
                        page.evaluate("""([operation,selector])=>{
                          const button=[...document.querySelectorAll('button')]
                            .find(b=>b.textContent==='Enable controller');
                          button.addEventListener('click',()=>window[operation](
                            document.querySelector(selector)),{capture:true,once:true});
                        }""", [operation,selector])
                    else:
                        page.evaluate("([operation,selector])=>window[operation](document.querySelector(selector))",
                                      [operation,selector])
                        expect(sync).to_have_value("")
                    enable.click()
                    expect(status).to_have_text("Controller active; select current prisoner")
                    expect(sync).to_have_value("")
                    prior = page.evaluate("edges.length")
                    page.evaluate("testPad.buttons[5].pressed=true")
                    page.wait_for_timeout(150)
                    self.assertEqual(page.evaluate("edges.length"), prior)
                    page.evaluate("testPad.buttons[5].pressed=false")
                    page.wait_for_timeout(100)
                    disable.click()
                sync.select_option("2")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("testPad.buttons[5].pressed=true")
                expect(sync).to_have_value("3")
                page.evaluate("testPad.buttons[5].pressed=false")
                page.wait_for_function("edges.length===2")
                self.assertEqual(page.evaluate("edges"), [["keydown","F4"],["keyup","F4"]])
                self.assertEqual(errors,[])
            finally:
                browser.close()


    def test_native_permissions_policy_denial_contained_at_enable(self):
        # Actual Chromium Permissions Policy rejects getGamepads, rather than
        # an invented physical device failure or original-runtime test.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                url = "http://127.0.0.1:17384/controller-policy-fixture"
                page.route("**/*", lambda route: route.fulfill(
                    status=200, content_type="text/html",
                    body="""<iframe allow="gamepad 'none'" srcdoc='<div id="controls"></div>
                    <div class="emscripten_border"><canvas></canvas></div>'></iframe>""")
                    if route.request.url == url else route.abort())
                page.goto(url)
                frame = page.frame_locator("iframe")
                child = page.frames[-1]
                self.assertEqual(child.evaluate("""() => {
                    try { navigator.getGamepads(); return null; }
                    catch (error) { return error.name; }
                }"""), "SecurityError")
                child.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                child.evaluate("ccgPrivateController.mount()")
                frame.get_by_role("button", name="Enable controller").click()
                expect(frame.get_by_role("status")).to_contain_text("Controller API unavailable")
                self.assertEqual(errors, [])
            finally:
                browser.close()

    def test_browser_polling_api_exception_releases_and_neutral_rearms(self):
        # Actual timer and DOM keyboard edges; the temporarily denied API
        # and standard Gamepad snapshots are explicitly synthetic.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                page = browser.new_page()
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                page.set_content('<div id="controls"></div>'
                                 '<div class="emscripten_border"><canvas></canvas></div>')
                page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                page.evaluate("""() => {
                    window.denied=false;
                    window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                        axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                    Object.defineProperty(navigator,'getGamepads',{value:()=>{
                        if (denied) throw new DOMException('Unavailable','SecurityError');
                        return [testPad];
                    }});
                    window.edges=[];
                    for(const type of ['keydown','keyup'])
                        addEventListener(type,e=>edges.push([e.type,e.code]));
                    ccgPrivateController.mount();
                }""")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_contain_text("Controller active")
                page.evaluate("testPad.axes[0]=0.8")
                page.wait_for_function("edges.length===1")
                page.evaluate("denied=true")
                expect(status).to_contain_text("Controller API unavailable")
                self.assertEqual(page.evaluate("edges"), [["keydown","Numpad6"],["keyup","Numpad6"]])
                page.evaluate("denied=false")
                page.wait_for_timeout(150)
                self.assertEqual(page.evaluate("edges.length"),2)
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),2)
                page.evaluate("testPad.axes[0]=0")
                expect(status).to_contain_text("Controller active")
                page.evaluate("testPad.axes[0]=-0.8")
                page.wait_for_function("edges.length===3")
                self.assertEqual(page.evaluate("edges.at(-1)"),["keydown","Numpad4"])
                self.assertEqual(errors,[])
            finally:
                browser.close()


    def test_activation_snapshot_identity_and_single_controller_are_rechecked(self):
        # Real browser Enable click/timer/DOM keyboard edges, synthetic
        # standard-pad snapshots that change between activation reads.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                for scenario in ("replacement", "additional"):
                    with self.subTest(scenario=scenario):
                        page = browser.new_page()
                        errors = []
                        page.on("pageerror", lambda error: errors.append(str(error)))
                        page.set_content('<div id="controls"></div>'
                                         '<div class="emscripten_border"><canvas></canvas></div>')
                        page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                        page.evaluate("""(scenario) => {
                            const pad=(index,id)=>({index,id,connected:true,mapping:'standard',
                                axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))});
                            window.reads=0;
                            window.first=pad(0,'first fixture');
                            window.other=pad(scenario==='replacement'?0:1,'other fixture');
                            window.snapshots=[first];
                            Object.defineProperty(navigator,'getGamepads',{value:()=>{
                                if (++reads===2)
                                    snapshots=scenario==='replacement'?[other]:[first,other];
                                return snapshots;
                            }});
                            window.edges=[];
                            for(const type of ['keydown','keyup'])
                                addEventListener(type,e=>edges.push([e.type,e.code]));
                            ccgPrivateController.mount();
                        }""", scenario)
                        enable = page.get_by_role("button", name="Enable controller")
                        status = page.get_by_role("status")
                        enable.click()
                        expect(status).to_contain_text("Controller selection changed", timeout=1000)
                        page.evaluate("snapshots[0].axes[0]=0.8")
                        page.wait_for_timeout(120)
                        self.assertEqual(page.evaluate("reads"), 2)
                        self.assertEqual(page.evaluate("edges"), [])
                        # Explicitly choose the now-sole pad again, with no
                        # inherited movement from either disputed snapshot.
                        page.evaluate("snapshots=[snapshots[0]]")
                        enable.click()
                        expect(status).to_have_text("Release controller buttons to start")
                        page.wait_for_timeout(100)
                        self.assertEqual(page.evaluate("edges"), [])
                        page.evaluate("snapshots[0].axes[0]=0")
                        expect(status).to_contain_text("Controller active")
                        page.evaluate("snapshots[0].axes[0]=-0.8")
                        page.wait_for_function("edges.length===1")
                        self.assertEqual(page.evaluate("edges"), [["keydown", "Numpad4"]])
                        self.assertEqual(errors, [])
                        page.close()
            finally:
                browser.close()

    def test_slow_synchronous_dispatch_disarms_before_stale_action_edges(self):
        # Real browser timer and DOM event delivery. The device snapshots and
        # busy listener are synthetic; this is not physical/guest latency.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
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
                  window.delay=true;
                  for (const type of ['keydown','keyup']) addEventListener(type,e=>{
                    edges.push([e.type,e.code,e.isTrusted]);
                    if(delay && e.type==='keydown' && e.code==='Numpad6'){
                      delay=false;
                      const until=performance.now()+310;
                      while(performance.now()<until){}
                    }
                  });
                  ccgPrivateController.mount();
                }""")
                sync = page.get_by_role("combobox", name="Current prisoner (for shoulder cycling)")
                sync.select_option("0")
                enable = page.get_by_role("button", name="Enable controller")
                status = page.get_by_role("status")
                enable.click()
                expect(status).to_have_text("Controller active")
                page.evaluate("""() => {
                  testPad.axes[0]=0.8; testPad.buttons[15].pressed=true;
                  testPad.buttons[5].pressed=true;
                }""")
                expect(status).to_have_text("Controller off; polling interrupted — enable again")
                self.assertEqual(page.evaluate("edges"), [
                    ["keydown","Numpad6",False], ["keyup","Numpad6",False]])
                expect(sync).to_have_value("0")
                page.wait_for_timeout(120)
                self.assertEqual(page.evaluate("edges.length"),2)
                enable.click()
                expect(status).to_have_text("Release controller buttons to start")
                page.wait_for_timeout(100)
                self.assertEqual(page.evaluate("edges.length"),2)
                page.evaluate("""() => {
                  testPad.axes[0]=0; testPad.buttons[15].pressed=false;
                  testPad.buttons[5].pressed=false;
                }""")
                expect(status).to_have_text("Controller active")
                page.evaluate("() => testPad.buttons[15].pressed=true")
                page.wait_for_function("edges.length===3")
                self.assertEqual(page.evaluate("edges.at(-1)"),["keydown","ArrowRight",False])
                self.assertEqual(errors,[])
            finally:
                browser.close()


    def test_document_state_change_during_key_dispatch_disarms_before_next_edge(self):
        # Real browser polling and event delivery with controlled document
        # state, not an assertion about physical focus timing or a real pad.
        from playwright.sync_api import sync_playwright, expect
        with sync_playwright() as pw:
            browser = launch_native_chromium(pw)
            try:
                for scenario in ("focus", "visibility"):
                    with self.subTest(scenario=scenario):
                        page = browser.new_page()
                        errors = []
                        page.on("pageerror", lambda error: errors.append(str(error)))
                        page.set_content('<div id="controls"></div>'
                                         '<div class="emscripten_border"><canvas tabindex="0"></canvas></div>')
                        page.add_script_tag(path=Path(__file__).parent / "browser/colditz-controller-probe.js")
                        page.evaluate("""scenario => {
                          window.testPad={index:0,id:'synthetic fixture',connected:true,mapping:'standard',
                            axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false}))};
                          Object.defineProperty(navigator,'getGamepads',{value:()=>[testPad]});
                          window.interrupted=false;
                          if(scenario==='focus')
                            Object.defineProperty(document,'hasFocus',{value:()=>!interrupted});
                          else
                            Object.defineProperty(document,'hidden',{get:()=>interrupted});
                          window.edges=[];
                          for(const type of ['keydown','keyup']) addEventListener(type,e=>{
                            edges.push([e.type,e.code,e.isTrusted]);
                            if(e.type==='keydown' && e.code==='Numpad6') interrupted=true;
                          });
                          ccgPrivateController.mount();
                        }""", scenario)
                        sync = page.get_by_role("combobox", name="Current prisoner (for shoulder cycling)")
                        sync.select_option("0")
                        enable = page.get_by_role("button", name="Enable controller")
                        status = page.get_by_role("status")
                        enable.click()
                        expect(status).to_have_text("Controller active")
                        page.evaluate("""() => {
                          testPad.axes[0]=0.8; testPad.buttons[15].pressed=true;
                          testPad.buttons[5].pressed=true;
                        }""")
                        expect(status).to_have_text("Controller off; focus or visibility lost — enable again")
                        self.assertEqual(page.evaluate("edges"), [
                            ["keydown","Numpad6",False], ["keyup","Numpad6",False]])
                        expect(sync).to_have_value("0")
                        # Focus/visibility restoration alone is not activation.
                        page.evaluate("interrupted=false")
                        page.wait_for_timeout(100)
                        self.assertEqual(page.evaluate("edges.length"), 2)
                        enable.click()
                        expect(status).to_have_text("Release controller buttons to start")
                        page.wait_for_timeout(100)
                        self.assertEqual(page.evaluate("edges.length"), 2)
                        page.evaluate("""() => {
                          testPad.axes[0]=0; testPad.buttons[15].pressed=false;
                          testPad.buttons[5].pressed=false;
                        }""")
                        expect(status).to_have_text("Controller active")
                        page.evaluate("testPad.buttons[15].pressed=true")
                        page.wait_for_function("edges.length===3")
                        self.assertEqual(page.evaluate("edges.at(-1)"), ["keydown","ArrowRight",False])
                        self.assertEqual(errors, [])
                        page.close()
            finally:
                browser.close()


if __name__ == "__main__":
    unittest.main()
