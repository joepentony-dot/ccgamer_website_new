import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".ogg":"audio/ogg",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname),relative=pathname.endsWith("/")?`${pathname}index.html`:pathname,file=path.resolve(repo,`.${relative}`);if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end("not found");return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data)})}catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

try{
  const context=await browser.newContext({viewport:{width:1600,height:900}});
  // Match the established R55 normal-Solo pause fixture: the first-run
  // tutorial is qualified separately, not part of the pause-boundary test.
  await context.addInitScript(()=>{
    try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}
    window.__ccgFullscreenActive=false;
    Object.defineProperty(document,"fullscreenElement",{configurable:true,get(){return window.__ccgFullscreenActive?document.documentElement:null}});
    HTMLElement.prototype.requestFullscreen=function(){window.__ccgFullscreenActive=true;queueMicrotask(()=>document.dispatchEvent(new Event("fullscreenchange")));return Promise.resolve()};
    document.exitFullscreen=function(){window.__ccgFullscreenActive=false;queueMicrotask(()=>document.dispatchEvent(new Event("fullscreenchange")));return Promise.resolve()};
  });
  const page=await context.newPage();page.setDefaultTimeout(45000);const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));
  await page.goto(`${origin}/arcade/lost-sizzler/`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&window.CCGLostSizzlerV142Bootstrap?.ready===true&&Boolean(window.CCGLostSizzlerV141R49GamepadInput),null,{timeout:90000});

  const menu=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerV141R49GamepadInput,button=document.getElementById("solo-btn");button.focus();
    const buttons=Array.from({length:16},()=>({pressed:false,value:0}));buttons[0]={pressed:true,value:1};api.processSnapshot(0,{connected:true,axes:[0,0],buttons},performance.now());
    buttons[0]={pressed:false,value:0};api.processSnapshot(0,{connected:true,axes:[0,0],buttons},performance.now()+20);
    return{clicks:api.state.menuClicks,marker:document.body.dataset.v141R49Gamepad}
  });
  assert.equal(menu.marker,"true","r49 must publish its runtime marker");
  assert.ok(menu.clicks>=1,"controller A must activate a focused menu action");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&typeof p1!=="undefined"&&Boolean(p1));

  const ownership=await page.evaluate(()=>{
    const descriptor=Object.getOwnPropertyDescriptor(navigator,"getGamepads");
    let reads=0;
    const pad={index:0,id:"R217 ownership fixture",mapping:"standard",connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===0||i===1,value:i===0||i===1?1:0}))};
    Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>{reads++;return [pad]}});
    try{updateGamepad();return {reads,adapter:typeof window.CCGLostSizzlerV141R49GamepadInput?.processSnapshot==="function"}}
    finally{if(descriptor)Object.defineProperty(navigator,"getGamepads",descriptor);else delete navigator.getGamepads}
  });
  assert.equal(ownership.adapter,true,"managed adapter available in actual game");
  assert.equal(ownership.reads,0,"direct gameplay poller must not read hardware while managed adapter owns actions");

  const solo=await page.evaluate(async()=>{
    const api=window.CCGLostSizzlerV141R49GamepadInput,controller=window.CCGDungeonControllerHost,blank=()=>Array.from({length:17},()=>({pressed:false,value:0,touched:false}));
    assertRuntime();
    function assertRuntime(){if(!controller?.ownsGameplayContext()||api.state.r220SharedHost!==true)throw Error("R220 shared input owner unavailable")}
    const directions=[
      {label:"right",axes:[1,0],code:"KeyD",dx:1,dy:0},
      {label:"left",axes:[-1,0],code:"KeyA",dx:-1,dy:0},
      {label:"down",axes:[0,1],code:"KeyS",dx:0,dy:1},
      {label:"up",axes:[0,-1],code:"KeyW",dx:0,dy:-1}
    ];
    const start={x:Number(p1.x),y:Number(p1.y)};
    const direction=directions.find(d=>{
      const x=start.x+d.dx,y=start.y+d.dy;
      return Boolean(
        W?.walkable?.(world.map,x,y,host)&&
        !(host?.enemies||[]).some(e=>e?.alive&&Number(e.x)===x&&Number(e.y)===y)&&
        !(host?.chests||[]).some(ch=>ch?.active&&Number(ch.x)===x&&Number(ch.y)===y)
      );
    })||directions[0];
    const buttons=blank(),pad={index:0,id:"R220 shared context acceptance",mapping:"standard",connected:true,axes:[0,0,0,0],buttons};
    const descriptor=Object.getOwnPropertyDescriptor(navigator,"getGamepads"),frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const frames=async(n=4)=>{for(let i=0;i<n;i++)await frame()};
    let pads=[pad],attackEvents=0,p2Events=0;
    const onIntent=e=>{if(e.detail?.p2)p2Events++;else attackEvents++};
    window.addEventListener("ccg:attack-intent",onIntent);
    Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>pads});
    try{
      const game=document.getElementById("game");game?.focus({preventScroll:true});
      await frames();pad.axes=[...direction.axes,0,0];await frames();
      const held=input.has(direction.code)&&controller.runtime.keys().includes(direction.code);
      for(let i=0;i<15&&Number(p1.x)===start.x&&Number(p1.y)===start.y;i++)await new Promise(resolve=>setTimeout(resolve,40));
      pad.axes=[0,0,0,0];await frames();
      const released=!input.has(direction.code)&&!controller.runtime.keys().includes(direction.code),end={x:Number(p1.x),y:Number(p1.y)};
      buttons[0]={pressed:true,value:1,touched:true};await frames();
      const attackHeld=input.has("Space")&&controller.runtime.padAttackHeld(0);
      buttons[0]={pressed:false,value:0,touched:false};await frames();
      const attackReleased=!input.has("Space")&&!controller.runtime.padAttackHeld(0),firstPlayerEvents=attackEvents;
      const secondPad={index:1,id:"R220 ignored Solo controller",mapping:"standard",connected:true,axes:[0,0,0,0],buttons:blank()};
      pads=[pad,secondPad];await frames();secondPad.axes=[1,0,0,0];secondPad.buttons[0]={pressed:true,value:1,touched:true};await frames();
      const second=["KeyI","KeyJ","KeyK","KeyL","Enter"].some(code=>input.has(code)||controller.runtime.keys().includes(code));
      if(attackEvents!==firstPlayerEvents)throw Error("ignored Solo pad issued a P1 attack");
      return{start,end,direction,held,released,attackHeld,attackReleased,attackEvents,second,p2Events};
    }finally{
      pad.axes=[0,0,0,0];buttons[0]={pressed:false,value:0,touched:false};pads=[pad];await frames();window.removeEventListener("ccg:attack-intent",onIntent);
      if(descriptor)Object.defineProperty(navigator,"getGamepads",descriptor);else delete navigator.getGamepads;
    }
  });
  assert.equal(solo.held,true,`P1 stick-${solo.direction.label} must enter canonical ${solo.direction.code} input`);
  assert.equal(solo.released,true,`neutral stick must release canonical ${solo.direction.code} input`);
  assert.notDeepEqual(solo.end,solo.start,"P1 must move through the real gameplay loop from controller input");
  assert.equal(solo.attackHeld,true,"P1 A must enter canonical Space attack input");
  assert.equal(solo.attackReleased,true,"releasing A must release Space");
  assert.ok(solo.attackEvents>=1,"P1 A must emit a real canonical attack intent");
  assert.equal(solo.second,false,"Pad 2 must be ignored during single-player gameplay");
  assert.equal(solo.p2Events,0,"ignored Pad 2 must not synthesize gameplay input");

  // R218: persist one standard Gamepad API fixture across real browser frames.
  // Do not call the retired direct polling path or manually switch game mode.
  await page.evaluate(()=>{
    // Isolate input-transition behaviour from unrelated combat/death.
    // The preceding R49 movement assertion still runs on the original world.
    host.enemies=[];enemyBullets.length=0;hazards.length=0;
    p1.hitStunMs=0;
    const game=document.getElementById("game");
    if(game){game.setAttribute("tabindex","0");game.focus({preventScroll:true})}
    const descriptor=Object.getOwnPropertyDescriptor(navigator,"getGamepads");
    const pad={index:0,id:"R220 shared context acceptance",mapping:"standard",connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0,touched:false}))};
    const api=window.CCGLostSizzlerV141R49GamepadInput;
    api.releaseAll();
    Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>[pad]});
    window.__r218PadFixture={pad,descriptor};
  });
  const padButton=async(i,on)=>page.evaluate(({i,on})=>{
    window.__r218PadFixture.pad.buttons[i]={pressed:on,value:on?1:0,touched:on};
  },{i,on});
  const frames=async(count=3)=>page.evaluate(async count=>{for(let i=0;i<count;i++)await new Promise(resolve=>requestAnimationFrame(resolve))},count);
  try{
    await frames();
    await padButton(0,true);
    await page.waitForFunction(()=>input.has("Space")&&window.CCGDungeonControllerHost.runtime.padAttackHeld(0));
    const clicksBefore=await page.evaluate(()=>window.CCGLostSizzlerV141R49GamepadInput.state.menuClicks);
    assert.equal(await page.evaluate(()=>mode),"playing","normal Solo must be playing before the pause key");
    await page.keyboard.press("KeyP");
    try{await page.waitForFunction(()=>mode==="paused",null,{timeout:8000})}
    catch(error){
      console.error("R218 pause context",JSON.stringify(await page.evaluate(()=>({
        mode,runActive:document.body.dataset.runActive,
        tutorial:window.CCGLostSizzlerOnboardingV120?.state?.active===true,
        focus:document.activeElement?.id||document.activeElement?.tagName,
        held:input.has("Space"),pausedPanel:document.getElementById("pause-panel")?.className,
        visiblePanels:[...document.querySelectorAll(".overlay:not(.hidden)")].map(node=>node.id)
      }))));
      throw error
    }
    await page.evaluate(()=>document.getElementById("resume-btn")?.focus());
    await frames();
    const paused=await page.evaluate(()=>({mode,held:input.has("Space"),clicks:window.CCGLostSizzlerV141R49GamepadInput.state.menuClicks}));
    assert.equal(paused.mode,"paused","held FIRE must not resume the paused run");
    assert.equal(paused.held,false,"pause must release FIRE");
    assert.equal(paused.clicks,clicksBefore,"held FIRE must not activate a pause control");
    await padButton(0,false);await frames();
    await padButton(0,true);
    await page.waitForFunction(()=>mode==="playing");
    await frames();
    assert.equal(await page.evaluate(()=>input.has("Space")||window.CCGDungeonControllerHost.runtime.padAttackHeld(0)),false,"held resume confirmation must not become FIRE");
    await padButton(0,false);await frames();
    await padButton(0,true);
    await page.waitForFunction(()=>input.has("Space")&&window.CCGDungeonControllerHost.runtime.padAttackHeld(0));
    await padButton(0,false);await frames();
    assert.equal(await page.evaluate(()=>input.has("Space")),false,"fresh FIRE release must clear the canonical key");

    await page.evaluate(()=>{window.__r218PadFixture.pad.axes=[1,0,0,0]});
    await page.waitForFunction(()=>input.has("KeyD"));
    await page.keyboard.press("Tab");
    await page.waitForFunction(()=>mode==="inventory");
    await frames();
    assert.equal(await page.evaluate(()=>input.has("KeyD")),false,"inventory must release held direction");
    await page.keyboard.press("Escape");
    await page.waitForFunction(()=>mode==="playing");
    await frames();
    assert.equal(await page.evaluate(()=>input.has("KeyD")),false,"held direction must not move on inventory return");
    await page.evaluate(()=>{window.__r218PadFixture.pad.axes=[0,0,0,0]});await frames();
    await page.evaluate(()=>{window.__r218PadFixture.pad.axes=[1,0,0,0]});
    await page.waitForFunction(()=>input.has("KeyD"));
    await page.evaluate(()=>{window.__r218PadFixture.pad.axes=[0,0,0,0]});await frames();
    assert.equal(await page.evaluate(()=>input.has("KeyD")),false,"fresh movement releases normally");

    // R220 real settings UI, same live game/poller and persistent profile.
    await page.keyboard.press("KeyP");await page.waitForFunction(()=>mode==="paused");
    await page.locator("#controller-settings-pause-btn").click();
    const dialog=page.locator("dialog.ccg-pad-settings");await dialog.waitFor({state:"visible"});
    await page.waitForFunction(()=>document.querySelector('dialog.ccg-pad-settings [data-focus-key="fire"]')?.disabled===false);
    assert.equal(await page.evaluate(()=>mode),"paused","opening controller settings must not resume the game");
    await dialog.locator('[data-focus-key="fire"]').click();await page.waitForFunction(()=>window.CCGDungeonControllerHost.runtime.captureStatus().phase==="capture");
    await padButton(7,true);await page.waitForFunction(()=>window.CCGDungeonControllerHost.runtime.captureStatus().phase==="review");
    await padButton(7,false);await frames();await dialog.getByRole("button",{name:"Save assignment"}).click();
    await page.waitForFunction(()=>window.CCGDungeonControllerHost.runtime.getProfile(0,window.__r218PadFixture.pad).fire===7);
    await dialog.getByLabel("Movement deadzone").selectOption("0.45");
    assert.equal(await page.evaluate(()=>window.CCGDungeonControllerHost.runtime.getDeadzone(0,window.__r218PadFixture.pad)),.45);
    const savedProfile=await page.evaluate(()=>JSON.parse(localStorage.getItem("ccg-dungeon-controller-profiles-v1")));
    assert.ok(savedProfile?.profiles?.some(row=>row.bindings.fire===7&&row.deadzone===.45),"controller changes must persist in real browser storage");
    await dialog.getByRole("button",{name:"Done"}).click();await dialog.waitFor({state:"hidden"});
    assert.equal(await page.evaluate(()=>mode),"paused","closing controller settings must preserve pause");
    await page.locator("#resume-btn").click();await page.waitForFunction(()=>mode==="playing");await frames();
    await padButton(0,true);await frames();assert.equal(await page.evaluate(()=>input.has("Space")),false,"old FIRE binding must not attack after remap");
    await padButton(0,false);await frames();await padButton(7,true);await page.waitForFunction(()=>input.has("Space")&&window.CCGDungeonControllerHost.runtime.padAttackHeld(0));
    await padButton(7,false);await frames();assert.equal(await page.evaluate(()=>input.has("Space")),false,"remapped FIRE must release");
    console.log("R220 real pause settings, remapped FIRE and persistent deadzone passed");
  }finally{
    await page.evaluate(()=>{
      const fixture=window.__r218PadFixture;
      window.CCGLostSizzlerV141R49GamepadInput.releaseAll();
      if(fixture?.descriptor)Object.defineProperty(navigator,"getGamepads",fixture.descriptor);
      else delete navigator.getGamepads;
      delete window.__r218PadFixture;
    });
  }
  console.log("R218 real pause/resume/inventory controller transition regression passed");

  await page.evaluate(async()=>{await quitToMenu()});
  await page.waitForFunction(()=>String(mode)==="menu");
  const retiredSplit=await page.evaluate(()=>{
    const button=document.getElementById("split-btn");
    if(!button)return{exists:false,visible:false};
    const style=getComputedStyle(button),rect=button.getBoundingClientRect();
    return{exists:true,visible:style.display!=="none"&&style.visibility!=="hidden"&&rect.width>1&&rect.height>1}
  });
  assert.equal(retiredSplit.exists,false,"R107 must keep the retired Split Screen control physically absent from the public menu");
  assert.equal(retiredSplit.visible,false,"an absent retired Split Screen control cannot occupy the public menu");
  assert.deepEqual(errors,[],`r49 browser test must not raise page errors: ${errors.join("\n")}`);
  console.log("Lost Sizzler V10.41 r49 menu and Solo controller input passed; retired Split Screen remains absent in R107.");
  await context.close();
}finally{
  await browser.close().catch(()=>{});for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(()=>resolve()));
}
