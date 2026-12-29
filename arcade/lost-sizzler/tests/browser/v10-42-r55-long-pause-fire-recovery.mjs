import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".wav":"audio/wav",".mp3":"audio/mpeg",".ogg":"audio/ogg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const url=new URL(req.url,"http://local");
    const pathname=decodeURIComponent(url.pathname);
    const relative=pathname.endsWith("/")?`${pathname}index.html`:pathname;
    const file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}
    fs.readFile(file,(error,data)=>{
      if(error){res.writeHead(404,{connection:"close"}).end("not found");return}
      res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});
      res.end(data);
    });
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

try{
  const context=await browser.newContext({viewport:{width:1280,height:800}});
  await context.route("https://*.supabase.co/**",route=>route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  await context.addInitScript(()=>{
    try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}
    window.__ccgFullscreenActive=false;
    Object.defineProperty(document,"fullscreenElement",{configurable:true,get(){return window.__ccgFullscreenActive?document.documentElement:null}});
    HTMLElement.prototype.requestFullscreen=function(){window.__ccgFullscreenActive=true;queueMicrotask(()=>document.dispatchEvent(new Event("fullscreenchange")));return Promise.resolve()};
    document.exitFullscreen=function(){window.__ccgFullscreenActive=false;queueMicrotask(()=>document.dispatchEvent(new Event("fullscreenchange")));return Promise.resolve()};
  });
  const page=await context.newPage();
  page.setDefaultTimeout(60000);
  const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));

  await page.goto(`${origin}/arcade/lost-sizzler/?r55-long-pause-fire=1`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.CCGLostSizzlerV142Bootstrap?.ready===true||window.CCGLostSizzlerV142Bootstrap?.failed===true,null,{timeout:90000});
  const boot=await page.evaluate(()=>({ready:CCGLostSizzlerV142Bootstrap?.ready===true,failed:CCGLostSizzlerV142Bootstrap?.failed===true,error:String(CCGLostSizzlerV142Bootstrap?.error||"")}));
  assert.equal(boot.failed,false,`ordered bootstrap failed: ${boot.error}`);
  assert.equal(boot.ready,true,"ordered bootstrap must complete");
  assert.equal(await page.evaluate(()=>Boolean(window.CCGLostSizzlerV142R20LiveRegressionStability)),true,"R20 FIRE recovery owner must be loaded");

  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&Boolean(p1)&&Boolean(host),null,{timeout:30000});
  await page.evaluate(()=>{
    host.enemies=[];enemyBullets.length=0;hazards.length=0;bullets.length=0;
    p1.firearmUnlocked=true;p1.weapon=baseWeapon();p1.mana=80;p1.maxMana=Math.max(80,Number(p1.maxMana)||0);
    p1.hitStunMs=0;p1.controlLocked=false;p1.controlsLocked=false;
    fire1=0;fireBuffer1=0;projectileCD=0;input.clear();
  });

  const initialMana=await page.evaluate(()=>Number(p1.mana));
  await page.keyboard.press("Space");
  await page.waitForFunction(before=>Number(p1.mana)<before,initialMana,{timeout:4000});

  await page.keyboard.press("KeyP");
  await page.waitForFunction(()=>mode==="paused");
  await page.waitForTimeout(2200);
  await page.evaluate(()=>{fire1=1700;fireBuffer1=650;projectileCD=400});
  await page.keyboard.press("KeyP");
  await page.waitForFunction(()=>mode==="playing"&&Boolean(window.__CCG_PAUSE_ATTACK_LAST_RESET__?.at),null,{timeout:4000});

  const keyboardBefore=await page.evaluate(()=>{
    bullets.length=0;input.clear();
    return{
      mana:Number(p1.mana),fire1:Number(fire1),buffer:Number(fireBuffer1),projectileCD:Number(projectileCD),
      lastReset:{...window.__CCG_PAUSE_ATTACK_LAST_RESET__},
      authoritative:Boolean(window.CCGLostSizzlerV142R58AuthoritativeFireCore?.gameplayOwnership),
      legacyFireOwnership:Boolean(window.CCGLostSizzlerV142R20LiveRegressionStability?.fireOwnership)
    };
  });
  assert.equal(keyboardBefore.fire1,0,"pause resume must clear stale FIRE cooldown before gameplay resumes");
  assert.equal(keyboardBefore.buffer,0,"pause resume must clear stale FIRE buffer before gameplay resumes");
  assert.equal(keyboardBefore.projectileCD,0,"pause resume must clear stale projectile cadence before gameplay resumes");
  assert.equal(keyboardBefore.authoritative,true,"R58 core must own post-pause FIRE");
  assert.equal(keyboardBefore.legacyFireOwnership,false,"R20 compatibility support must not own post-pause FIRE");
  await page.keyboard.press("Space");
  await page.waitForFunction(before=>Number(p1.mana)<before.mana,keyboardBefore,{timeout:4000});
  const keyboardAfter=await page.evaluate(()=>({
    mana:Number(p1.mana),
    fire1:Number(fire1),buffer:Number(fireBuffer1),projectileCD:Number(projectileCD)
  }));
  assert.equal(keyboardBefore.mana-keyboardAfter.mana,1,"first keyboard FIRE after a long pause must recover and consume exactly one round");

  await page.waitForTimeout(500);
  const followBefore=await page.evaluate(()=>{bullets.length=0;return Number(p1.mana)});
  await page.keyboard.press("Space");
  await page.waitForFunction(before=>Number(p1.mana)<before,followBefore,{timeout:4000});
  const followAfter=await page.evaluate(()=>({mana:Number(p1.mana)}));
  assert.equal(followBefore-followAfter.mana,1,"the next keyboard tap must return to normal one-shot cadence");

  await page.keyboard.press("KeyP");
  await page.waitForFunction(()=>mode==="paused");
  await page.waitForTimeout(2200);
  await page.evaluate(()=>{fire1=1600;fireBuffer1=600;projectileCD=420});
  await page.click("#resume-btn");
  await page.waitForFunction(()=>mode==="playing"&&Boolean(window.__CCG_PAUSE_ATTACK_LAST_RESET__?.at),null,{timeout:4000});

  // R217: hardware input is owned by R49, not the retired direct poller.
  // Exercise the real Gamepad API adapter and buffered simulation in browser frames.
  const pad=await page.evaluate(async()=>{
    bullets.length=0;input.clear();
    const before={mana:Number(p1.mana),fire1:Number(fire1),buffer:Number(fireBuffer1),projectileCD:Number(projectileCD)};
    const api=window.CCGLostSizzlerV141R49GamepadInput;
    const controller=window.CCGDungeonControllerHost;if(!controller?.ownsGameplayContext()||api.state.r220SharedHost!==true)throw Error("R220 shared input owner unavailable");
    const buttons=Array.from({length:17},()=>({pressed:false,value:0,touched:false}));
    const mock={index:0,id:"R55 standard joystick fixture",mapping:"standard",connected:true,axes:[0,0,0,0],buttons};
    const descriptor=Object.getOwnPropertyDescriptor(navigator,"getGamepads");
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const waitShot=async(mana)=>{
      let frames=0;
      while(Number(p1.mana)===mana&&frames<8){await frame();frames++}
      return frames
    };
    let reads=0;
    Object.defineProperty(navigator,"getGamepads",{configurable:true,value:()=>{reads++;return [mock]}});
    try{
      // A RAF callback is not proof that the R49 polling callback has
      // already consumed the neutral fixture. A resume/input.clear reset
      // consumes one capture-barrier poll, then the neutral gate arms on
      // the next completed poll. Track both real polling and its epoch;
      // never bypass the controller's deliberate neutral-rearm boundary.
      let epoch=controller.inputEpoch(),baseFrames=api.state.frames,baseReads=reads,neutralFrames=0;
      while(neutralFrames<8){
        await frame();neutralFrames++;
        const nextEpoch=controller.inputEpoch();
        if(nextEpoch!==epoch){epoch=nextEpoch;baseFrames=api.state.frames;baseReads=reads;}
        if(api.state.frames-baseFrames>=2&&reads-baseReads>=2&&controller.isGameplayInputAllowed())break;
      }
      const neutralPolls=api.state.frames-baseFrames,neutralReads=reads-baseReads;
      if(neutralPolls<2||neutralReads<2||!controller.isGameplayInputAllowed())throw Error("R55 neutral poll handoff did not settle: "+JSON.stringify({neutralFrames,neutralPolls,neutralReads,epoch,reserved:controller.runtime.reserved(),suspended:controller.isSuspended(),mode}));
      const expectedIdentity=JSON.stringify([mock.index,mock.id,mock.mapping,mock.axes.length,mock.buttons.length]);
      if(controller.runtime.reserved()[0]!==expectedIdentity)throw Error("R55 neutral fixture did not reserve P1: "+JSON.stringify(controller.runtime.reserved()));
      const neutral=!input.has("Space")&&!controller.runtime.padAttackHeld(0);
      buttons[0]={pressed:true,value:1,touched:true};
      const firstFrames=await waitShot(before.mana);
      const afterFirst=Number(p1.mana);
      const held=input.has("Space")&&controller.runtime.padAttackHeld(0);
      const cooldownAfterFirst=Number(fire1);
      const clock=window.CCGLostSizzlerV141R59LiveRegressionFixes;
      const trace=window.CCGLostSizzlerV142R58AuthoritativeFireCore;
      const cadenceSample=()=>({at:performance.now(),mana:Number(p1.mana),cooldown:Number(fire1),buffer:Number(fireBuffer1),acceptedFrames:clock?.state?.acceptedFrames,soloFrames:clock?.state?.soloFrames,soloLastElapsed:clock?.state?.soloLastElapsed,soloLastSteps:clock?.state?.soloLastSteps,trace:trace?.trace?.slice(-12)});
      const firstSample=cadenceSample();
      // Preserve the original eight repeated input samples, without letting
      // the retired direct owner execute another shot outside the simulation.
      // Exercise the same shared snapshot consumer called by the real R49 RAF,
      // synchronously inside the cooldown so simulation time cannot advance.
      for(let i=0;i<8;i++)controller.frame([mock]);
      const afterRepeatedSamples=Number(p1.mana);
      const repeatedSample=cadenceSample();
      // Exercise a real authoritative simulation update strictly inside
      // the remaining cooldown. RAF may catch up multiple 45ms substeps.
      // A deterministic sub-cooldown step preserves the original assertion
      // rather than allowing an arbitrary additional shot on a slow runner.
      const subCooldownStep=Math.min(45,cooldownAfterFirst/2);
      if(subCooldownStep>0)clock.runSoloUpdates(subCooldownStep);
      const afterHeld=Number(p1.mana);
      const heldSample=cadenceSample();
      fire1=0;fireBuffer1=0;projectileCD=0;bullets.length=0;
      const repeatFrames=await waitShot(afterHeld);
      const afterCooldown=Number(p1.mana);
      buttons[0]={pressed:false,value:0,touched:false};
      await frame();await frame();
      const released=!input.has("Space")&&!controller.runtime.padAttackHeld(0);
      return{before,afterFirst,afterHeld,afterCooldown,afterRepeatedSamples,cooldownAfterFirst,firstFrames,repeatFrames,neutral,held,released,reads,neutralFrames,neutralPolls,neutralReads,firstSample,repeatedSample,heldSample,subCooldownStep};
    }finally{
      buttons[0]={pressed:false,value:0,touched:false};
      api.releaseAll();
      if(descriptor)Object.defineProperty(navigator,"getGamepads",descriptor);
      else delete navigator.getGamepads;
    }
  });
  console.log("R55 controller cadence evidence",JSON.stringify(pad));
  assert.equal(pad.before.fire1,0,"Continue-button resume must clear stale joystick FIRE cooldown");
  assert.equal(pad.before.buffer,0,"Continue-button resume must clear stale joystick FIRE buffer");
  assert.equal(pad.before.projectileCD,0,"Continue-button resume must clear stale projectile cadence");
  assert.equal(pad.before.mana-pad.afterFirst,1,"first joystick FIRE after a long pause must recover immediately");
  assert.ok(pad.subCooldownStep>0&&pad.subCooldownStep<pad.cooldownAfterFirst,"controlled simulation must advance strictly within cooldown");
  assert.ok(pad.heldSample.cooldown>0&&pad.heldSample.cooldown<pad.cooldownAfterFirst,"actual simulation must pay down but not expire the cooldown");
  assert.equal(pad.afterHeld,pad.afterFirst,"holding joystick FIRE during cooldown must not bypass weapon cadence");
  assert.equal(pad.afterHeld-pad.afterCooldown,1,"held joystick FIRE may repeat once the normal cooldown becomes ready");
  assert.equal(pad.neutral,true,"connected neutral joystick must not hold FIRE");
  assert.equal(pad.held,true,"managed joystick FIRE must hold canonical Space input");
  assert.ok(pad.neutralPolls>=2&&pad.neutralReads>=2&&pad.neutralFrames<=8,"two completed neutral R49 polls must precede the tested press");
  assert.ok(pad.reads>0,"real adapter must poll the injected Gamepad API");
  assert.ok(pad.firstFrames<=8&&pad.repeatFrames<=8,"joystick FIRE must respond within eight browser frames");
  assert.ok(pad.cooldownAfterFirst>0,"the first shot must establish normal weapon cadence");
  assert.equal(pad.afterRepeatedSamples,pad.afterFirst,"eight repeated held snapshots must not fire outside the simulation");
  assert.equal(pad.released,true,"neutral joystick must release canonical FIRE input");

  assert.deepEqual(errors,[],`R55 long-pause FIRE regression produced page errors: ${JSON.stringify(errors,null,2)}`);
  console.log("Dungeon Carnage R55 long-pause keyboard and joystick FIRE recovery passed in Chromium.");
  await context.close();
}finally{
  await browser.close().catch(()=>{});
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(()=>resolve()));
}
