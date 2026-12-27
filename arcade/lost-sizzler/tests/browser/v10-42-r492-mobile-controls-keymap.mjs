import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";
const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".ogg":"audio/ogg",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://localhost").pathname),file=path.resolve(repo,"."+(pathname.endsWith("/")?pathname+"index.html":pathname));
    if(!file.startsWith(repo+path.sep)){res.writeHead(403).end();return}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end();return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"}).end(data)});
  }catch(error){res.writeHead(500).end(String(error))}
});
server.on("connection",s=>{sockets.add(s);s.on("close",()=>sockets.delete(s))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});


// Mobile regression for the reported non-functional controller/keymap panel,
// duplicate-player selector and training warning in a regular campaign.
// Actual touch and keyboard events; standards-mapped Gamepad API snapshots
// are simulated, not a physical controller or native Android picker test.
try{
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:412,height:915}]){
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{
   const pad={index:0,id:"CCG mobile standard test pad",mapping:"standard",connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,touched:false,value:0}))};
   window.__ccgMobilePad={active:false,pad};
   Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>window.__ccgMobilePad.active?[pad]:[]});
   localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");
   localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true");
  });
  const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
  const tap=async locator=>{await locator.scrollIntoViewIfNeeded();await locator.tap()};
  const dialog=page.locator("dialog.ccg-pad-settings"),fire=dialog.locator('[data-focus-key="fire"]'),key=dialog.getByLabel("Extra key for Move up",{exact:true});
  const ready=()=>page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGDungeonControllerHost),null,{timeout:90000});
  const open=async()=>{await tap(page.locator("#controller-settings-menu-btn"));await dialog.waitFor({state:"visible"})};
  const fit=async()=>{const a=await dialog.evaluate(d=>{const b=d.getBoundingClientRect();return{width:innerWidth,height:innerHeight,left:b.left,right:b.right,top:b.top,bottom:b.bottom,scrollWidth:d.scrollWidth,clientWidth:d.clientWidth,playerVisible:!!d.querySelector('select[aria-label="Player"]')?.getClientRects().length}});assert.ok(a.left>=-1&&a.right<=a.width+1&&a.top>=-1&&a.bottom<=a.height+1&&a.scrollWidth<=a.clientWidth+1,JSON.stringify(a));assert.equal(a.playerVisible,false)};
  const done=async()=>{await tap(dialog.getByRole("button",{name:"Done",exact:true}));await dialog.waitFor({state:"hidden"})};
  const padButton=(i,pressed)=>page.evaluate(({i,pressed})=>Object.assign(window.__ccgMobilePad.pad.buttons[i],{pressed,touched:pressed,value:pressed?1:0}),{i,pressed});
  const activate=async()=>{await page.evaluate(()=>{window.__ccgMobilePad.active=true});await page.waitForFunction(()=>window.CCGDungeonControllerHost.runtime.reserved()[0]!==null,null,{timeout:15000})};
  const phase=p=>page.waitForFunction(p=>window.CCGDungeonControllerHost.runtime.captureStatus().phase===p,p,{timeout:15000});
  const settle=()=>page.evaluate(()=>new Promise(resolve=>{let frames=4;const step=()=>--frames<=0?resolve():requestAnimationFrame(step);requestAnimationFrame(step)}));
  try{
   await page.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});await ready();
   assert.equal(await page.locator("#controller-settings-menu-btn").innerText(),"Controls & Keymap");
   assert.equal(await page.locator("#controller-settings-pause-btn").textContent(),"Controls & Keymap");
   await open();await fit();
   assert.match(await dialog.locator(".ccg-pad-status").innerText(),/requires a detected standard-mapped controller/i);
   assert.equal(await dialog.getByLabel("Movement deadzone").isVisible(),false);
   await tap(dialog.locator("summary"));await key.selectOption("KeyN");
   assert.equal(await key.inputValue(),"KeyN");
   assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("ccg-dungeon-keyboard-shortcuts-v1")).bindings["Move up"]),"KeyN");await fit();await done();
   console.log("NO PAD + MOBILE TOUCH KEYMAP PASS",viewport);
   await activate();await open();await fit();await fire.waitFor({state:"visible",timeout:15000});assert.match(await fire.innerText(),/South/);
   await tap(fire);await phase("capture");await padButton(7,true);await phase("review");await padButton(7,false);await settle();
   await tap(dialog.getByRole("button",{name:"Save assignment",exact:true}));
   await page.waitForFunction(()=>window.CCGDungeonControllerHost.runtime.getProfile(0,window.__ccgMobilePad.pad)?.fire===7,null,{timeout:15000});
   await dialog.getByLabel("Movement deadzone").selectOption("0.45");
   assert.equal(await page.evaluate(()=>window.CCGDungeonControllerHost.runtime.getDeadzone(0,window.__ccgMobilePad.pad)),.45);
   await done();console.log("STANDARD PAD CAPTURE, FIRE REMAP, DEADZONE PASS",viewport);
   await tap(page.locator("#tutorial-zone-btn"));await page.waitForSelector("#r491-training-dialogue");await tap(page.getByRole("button",{name:"Begin practice",exact:true}));await page.waitForFunction(()=>mode==="playing");
   const pos=await page.evaluate(()=>({x:p1.x,y:p1.y}));await page.keyboard.down("n");
   try{await page.waitForFunction(pos=>mode==="playing"&&p1.y<pos.y&&p1.x===pos.x,pos,{timeout:15000})}finally{await page.keyboard.up("n")}
   await padButton(0,true);await settle();assert.equal(await page.evaluate(()=>input.has("Space")),false);
   await padButton(0,false);await settle();await padButton(7,true);await page.waitForFunction(()=>input.has("Space")&&window.CCGDungeonControllerHost.runtime.padAttackHeld(0),null,{timeout:15000});
   await padButton(7,false);await page.waitForFunction(()=>!input.has("Space"),null,{timeout:15000});
   console.log("ACTUAL LESSON KEY AND PAD FIRE PASS",viewport);
   await page.evaluate(()=>quitToMenu());await page.reload({waitUntil:"domcontentloaded"});await ready();await activate();await open();await fit();
   await fire.waitFor({state:"visible",timeout:15000});assert.match(await fire.innerText(),/Right trigger/);
   assert.equal(await dialog.getByLabel("Movement deadzone").inputValue(),"0.45");
   if(!await dialog.locator("details.ccg-keyboard-shortcuts").evaluate(d=>d.open))await tap(dialog.locator("summary"));
   assert.equal(await key.inputValue(),"KeyN");
   await tap(fire);await phase("capture");await page.evaluate(()=>{window.__ccgMobilePad.active=false});await phase("cancelled");
   assert.ok(await page.evaluate(()=>JSON.parse(localStorage.getItem("ccg-dungeon-controller-profiles-v1")).profiles.some(p=>p.bindings.fire===7&&p.deadzone===.45)));
   await done();console.log("RELOAD PERSISTENCE AND DISCONNECT SAFE CANCEL PASS",viewport);
   await tap(page.locator("#solo-btn"));await page.waitForFunction(()=>mode==="playing"&&run&&!run.tutorialSandbox,null,{timeout:20000});
   const mission=await page.evaluate(()=>{sync();return{authored:world.r413Training===true,tutorial:run.tutorialSandbox===true,text:UI.mission.textContent}});
   assert.equal(mission.authored,false);assert.equal(mission.tutorial,false);assert.doesNotMatch(mission.text,/TRAINING UNAVAILABLE|TRAINING COMPLETE/i);assert.match(mission.text,/Threshold/i);
   assert.deepEqual(errors,[]);console.log("REAL CAMPAIGN NO TRAINING STATUS PASS",viewport,mission.text);
  }finally{await context.close()}
 }
}finally{await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
