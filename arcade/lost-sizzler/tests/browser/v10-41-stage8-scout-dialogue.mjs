import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const dialoguePath=path.join(repo,"arcade/lost-sizzler/js/v10-41-stage8-npc-dialogue.js");
const dialogueSource=fs.readFileSync(dialoguePath,"utf8");
assert.doesNotMatch(dialogueSource,/\bsetInterval\s*\(/,"Stage 8 dialogue must not install a polling interval");
assert.doesNotMatch(dialogueSource,/\bsetTimeout\s*\(/,"Stage 8 dialogue must not add a recurring or delayed proximity scanner");
assert.doesNotMatch(dialogueSource,/\brequestAnimationFrame\s*\(/,"Stage 8 dialogue must not add a frame owner");
assert.doesNotMatch(dialogueSource,/window\.(?:update|movePlayer|hurtPlayer)\s*=/,"Stage 8 dialogue must not replace protected gameplay owners");
assert.doesNotMatch(dialogueSource,/mode\s*=\s*["']dialogue["']/,"Stage 8 dialogue must not add a dialogue gameplay mode");

const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".ogg":"audio/ogg",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname),relative=pathname.endsWith("/")?`${pathname}index.html`:pathname,file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end("not found");return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data)});
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

try{
  const context=await browser.newContext({viewport:{width:1600,height:900}});
  // This contract exercises the returning player's campaign, not first-run training.
  await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
  const page=await context.newPage();
  page.setDefaultTimeout(45000);
  const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));
  await page.goto(`${origin}/arcade/lost-sizzler/`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerStage8NpcDialogue)&&Boolean(window.CCGLostSizzlerModeRuntime)&&Boolean(document.getElementById("solo-btn")),null,{timeout:90000});
  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&typeof mode!=="undefined"&&mode==="playing"&&window.CCGLostSizzlerModeRuntime?.detect?.()==="dungeon-solo");
  await page.waitForFunction(()=>Boolean(host)&&Boolean(p1)&&typeof triggerRescue==="function"&&typeof movePlayer==="function",null,{timeout:15000});

  const first=await page.evaluate(async()=>{
    const api=window.CCGLostSizzlerStage8NpcDialogue;
    const markerDepth=(source,marker)=>{
      const seen=new Set();let current=source,depth=0;
      while(typeof current==="function"&&!seen.has(current)){
        if(current[marker])depth++;
        seen.add(current);current=current.__ccgOriginal;
      }
      return depth;
    };
    const sourceBelowMarker=(source,marker)=>{
      const seen=new Set();let current=source;
      while(typeof current==="function"&&!seen.has(current)){
        seen.add(current);
        if(current[marker])return typeof current.__ccgOriginal==="function"?current.__ccgOriginal:null;
        current=current.__ccgOriginal;
      }
      return null;
    };
    const hasMarker=(source,marker)=>markerDepth(source,marker)>0;
    const ownerName=source=>typeof source==="function"?(source.name||"<anonymous>"):String(typeof source);
    const descriptor=Object.getOwnPropertyDescriptor(window,"triggerRescue");
    const assignmentGateSupported=Boolean(descriptor?.configurable&&!descriptor?.get&&!descriptor?.set);
    const ownerBeforeInjection=window.triggerRescue;
    const canonical=sourceBelowMarker(ownerBeforeInjection,"__ccgStage8NpcDialogue");
    if(typeof canonical!=="function")throw new Error("focused regression must locate the canonical rescue source beneath the Stage 8 wrapper");
    if(markerDepth(ownerBeforeInjection,"__ccgStage8NpcDialogue")!==1)throw new Error("pre-injection Scout rescue ownership must contain exactly one Stage 8 wrapper");
    const lateCanonicalOwner=function stage8LateCanonicalRescueOwner(){return canonical.apply(this,arguments)};
    lateCanonicalOwner.__ccgOriginal=canonical;
    const reAdoptionsBefore=api.state.reAdoptions;
    window.triggerRescue=lateCanonicalOwner;
    const ownerAfterInjection=window.triggerRescue;
    const immediateReAdopted=hasMarker(window.triggerRescue,"__ccgStage8NpcDialogue")&&window.triggerRescue!==lateCanonicalOwner;
    if(!assignmentGateSupported&&markerDepth(ownerAfterInjection,"__ccgStage8NpcDialogue")!==0)throw new Error("non-configurable writable triggerRescue must allow the focused regression to reproduce a genuine late Stage 8 ownership loss");
    host.rescue={id:"stage8-browser-scout",x:Number(p1.x)+1,y:Number(p1.y),rescued:false,following:false,found:false};
    const before=api.state.presentations;
    triggerRescue(p1);
    await new Promise(resolve=>requestAnimationFrame(()=>resolve()));
    const eventReAdopted=hasMarker(window.triggerRescue,"__ccgStage8NpcDialogue")&&window.triggerRescue!==lateCanonicalOwner;
    return{controller:window.CCGLostSizzlerModeRuntime.detect(),descriptorConfigurable:Boolean(descriptor?.configurable),descriptorWritable:Boolean(descriptor?.writable),descriptorAccessor:Boolean(descriptor?.get||descriptor?.set),descriptorGetter:ownerName(descriptor?.get),descriptorSetter:ownerName(descriptor?.set),assignmentGateSupported,assignmentGate:Boolean(api.state.assignmentGate),scoutEventObserver:Boolean(api.state.scoutEventObserver),reAdoptionsBefore,reAdoptionsAfter:api.state.reAdoptions,ownerBeforeInjection:ownerName(ownerBeforeInjection),canonicalOwner:ownerName(canonical),ownerAfterInjection:ownerName(ownerAfterInjection),ownerAfterEvent:ownerName(window.triggerRescue),immediateReAdopted,eventReAdopted,installed:hasMarker(triggerRescue,"__ccgStage8NpcDialogue"),rescueDialogueDepth:markerDepth(triggerRescue,"__ccgStage8NpcDialogue"),toastBridgeDepth:markerDepth(showToast,"__ccgStage8ScoutToastBridge"),following:Boolean(host.rescue.following),found:Boolean(host.rescue.found),rescued:Boolean(host.rescue.rescued),presented:api.state.presentations-before,last:{...api.state.last},toastTitle:document.getElementById("pickup-title")?.textContent||"",toastText:document.getElementById("pickup-text")?.textContent||"",queued:(Array.isArray(toastQueue)?toastQueue:[]).map(entry=>({title:String(entry?.title||""),text:String(entry?.text||"")})),voiceKey:api.lines.scout.trapped.voiceKey};
  });
  console.log("Stage 8 Scout first-contact diagnostics",JSON.stringify(first));
  assert.equal(first.controller,"dungeon-solo","Scout dialogue regression must run under the Solo Dungeon controller");
  assert.equal(first.assignmentGate,first.assignmentGateSupported,"Stage 8 must use an assignment gate only when the canonical triggerRescue descriptor can legally support one");
  assert.equal(first.scoutEventObserver,true,"Stage 8 must maintain an event-driven rendered Scout notification observer without polling");
  if(first.assignmentGateSupported)assert.equal(first.immediateReAdopted,true,"a writable configurable triggerRescue owner must be composed immediately without polling");
  assert.equal(first.eventReAdopted,true,"after a genuine late canonical triggerRescue replacement removes Stage 8 ancestry, the rendered Scout-found event must re-adopt Stage 8 without polling");
  assert.equal(first.installed,true,"Stage 8 must remain present in the Scout rescue ownership ancestry after the first canonical Scout interaction");
  assert.equal(first.rescueDialogueDepth,1,"Stage 8 must not self-nest its Scout rescue dialogue wrapper ancestry");
  assert.equal(first.toastBridgeDepth,1,"Stage 8 must not self-nest its Scout notification bridge ancestry");
  assert.equal(first.following,true,"first Scout contact must preserve the canonical following transition");
  assert.equal(first.found,true,"first Scout contact must preserve the canonical found state");
  assert.equal(first.rescued,false,"finding the Scout must not mark the rescue complete");
  assert.equal(first.presented,1,"first Scout contact must present exactly one Stage 8 dialogue line");
  assert.equal(first.last.key,"scout.trapped","first Scout contact must use the trapped/found dialogue state");
  const scoutNotificationTitles=[first.toastTitle,...first.queued.map(entry=>entry.title)].join(" | ");
  const scoutNotificationText=[first.toastText,...first.queued.map(entry=>entry.text)].join(" | ");
  assert.match(scoutNotificationTitles,/CCG SCOUT/i,"Scout dialogue must use the existing notification surface, immediately or through the established toast queue");
  assert.match(scoutNotificationText,/found me/i,"the supplied first Scout line must remain available through the existing non-blocking notification queue");
  assert.equal(first.voiceKey,"npc.scout.found","Scout text must carry a stable optional local-voice key for later expansion");
  assert.match(first.last.text,/Escort objective: guide the Scout himself into a permanently lit Sanctuary/,"first Scout encounter must explain the actual rescue target");
  assert.match(first.last.text,/Arriving there alone does not finish the rescue/,"Scout help must explain that player-only arrival is insufficient");
  const guidance=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerStage8NpcDialogue;
    const saved={revision:host.revision,inventory:JSON.stringify(p1.inventory),score:run.score,found:host.rescue.found,following:host.rescue.following,rescued:host.rescue.rescued};
    const far={...host.rescue,following:true,found:true,rescued:false,x:Number(p1.x)+7,y:Number(p1.y)};
    const near={...far,x:Number(p1.x)+1};
    const out={
      far:api.lineForScout(far,"following",p1),
      near:api.lineForScout(near,"following",p1),
      safe:api.lineForScout({...far,rescued:true,following:false},"rescued",p1),
      original:api.lines.scout.trapped.text,
      voice:api.lines.scout.following.voiceKey
    };
    out.noMutation=saved.revision===host.revision&&saved.inventory===JSON.stringify(p1.inventory)&&saved.score===run.score
      &&saved.found===host.rescue.found&&saved.following===host.rescue.following&&saved.rescued===host.rescue.rescued;
    return out;
  });
  assert.match(guidance.far.subtitle,/Scout is 7 tiles away.*Wait for him to catch up/,"distant Scout must show actual tile distance");
  assert.match(guidance.near.subtitle,/Keep the Scout nearby/,"near Scout must indicate the remaining Sanctuary goal");
  assert.match(guidance.safe.subtitle,/Escort complete: the Scout has reached/,"rescued Scout must acknowledge completed escort");
  assert.equal(guidance.original,"Thank God you found me.","source-recorded first Scout phrase remains unchanged");
  assert.equal(guidance.far.text,"I’ll follow you.","source-recorded following voice text remains unchanged");
  assert.equal(guidance.voice,"npc.scout.following","recorded Scout clip key remains unchanged");
  assert.equal(guidance.noMutation,true,"Scout advice must not modify score, saves or rescue state");
  // R158 Codex P2: prove actual notification reachability and event cooldown.
  const laggingUI=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerStage8NpcDialogue,r=host.rescue;
    const saved={x:r.x,y:r.y,following:r.following,rescued:r.rescued,found:r.found};
    const before={revision:host.revision,inventory:JSON.stringify(p1.inventory),score:run.score,shown:api.state.scoutEscortHints};
    try{
      r.x=p1.x+7;r.y=p1.y;r.following=true;r.rescued=false;r.found=true;
      const first=api.presentScoutEscortHint(p1,r,7),afterFirst=api.state.scoutEscortHints;
      const second=api.presentScoutEscortHint(p1,r,7);
      const visible=String(document.getElementById("pickup-text")?.textContent||"");
      const queued=(Array.isArray(toastQueue)?toastQueue:[]).map(t=>String(t?.text||"")).join(" | ");
      return{first,second,delta:afterFirst-before.shown,finalDelta:api.state.scoutEscortHints-before.shown,
        surface:visible+" | "+queued,last:{...api.state.last},
        unchanged:before.revision===host.revision&&before.inventory===JSON.stringify(p1.inventory)&&before.score===run.score};
    }finally{
      r.x=saved.x;r.y=saved.y;r.following=saved.following;r.rescued=saved.rescued;r.found=saved.found;
    }
  });
  assert.equal(laggingUI.first,true,"far Scout must reach the actual notification owner");
  assert.equal(laggingUI.second,false,"repeated simulation updates must not flood the subtitle rail");
  assert.equal(laggingUI.delta,1,"first distant hint must present exactly once");
  assert.equal(laggingUI.finalDelta,1,"repeat within the cooldown must not add another notice");
  assert.match(laggingUI.surface,/Scout is 7 tiles away/,"visible or queued notification must contain actual separation");
  assert.match(laggingUI.last.text,/Scout is 7 tiles away/,"Stage8 last presentation must reflect actual distance");
  assert.equal(laggingUI.last.voiceKey,"npc.scout.following","recorded Scout key must remain unchanged");
  assert.equal(laggingUI.unchanged,true,"subtitle must never change game score, inventory or revision");

  const following=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerStage8NpcDialogue,r=host.rescue;
    r.rescued=false;r.following=true;r.found=true;r.x=p1.x;r.y=p1.y;
    const before=api.state.presentations,shown=api.presentScout(p1,{force:true,stateKey:"following"});
    return{shown,presented:api.state.presentations-before,last:{...api.state.last},following:Boolean(r.following),rescued:Boolean(r.rescued)};
  });
  assert.equal(following.shown,true,"a nearby following Scout must be able to speak from the reusable dialogue surface");
  assert.equal(following.presented,1,"forced focused regression interaction must present one following line");
  assert.equal(following.last.key,"scout.following","following interaction must use the following dialogue state");
  assert.match(following.last.text,/Keep the Scout nearby/,"real following state should provide escort guidance");
  assert.equal(following.following,true,"dialogue must not alter the canonical following state");
  assert.equal(following.rescued,false,"following dialogue must not complete the rescue");

  const rescued=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerStage8NpcDialogue,r=host.rescue;
    r.x=p1.x;r.y=p1.y;r.rescued=true;r.following=false;r.found=true;
    const before=api.state.presentations;triggerRescue(p1);
    return{presented:api.state.presentations-before,last:{...api.state.last},following:Boolean(r.following),rescued:Boolean(r.rescued)};
  });
  assert.equal(rescued.presented,1,"a rescued Scout encountered nearby must acknowledge the safe state");
  assert.equal(rescued.last.key,"scout.rescued","post-rescue interaction must use the safe dialogue state");
  assert.match(rescued.last.text,/Escort complete: the Scout has reached/,"rescued Scout must report completed Sanctuary escort");
  assert.equal(rescued.following,false,"post-rescue dialogue must not restart following");
  assert.equal(rescued.rescued,true,"post-rescue dialogue must preserve canonical completion state");

  const isolated=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerStage8NpcDialogue,r=host.rescue,before=api.state.presentations,previous=document.body.dataset.specialMode;
    document.body.dataset.specialMode="horde-survivor";
    const shown=api.presentScout(p1,{force:true,stateKey:"rescued"});
    if(previous===undefined)delete document.body.dataset.specialMode;else document.body.dataset.specialMode=previous;
    return{shown,presented:api.state.presentations-before,controller:window.CCGLostSizzlerModeRuntime.detect()};
  });
  assert.equal(isolated.shown,false,"Solo NPC dialogue must no-op while a special-mode boundary is active");
  assert.equal(isolated.presented,0,"special-mode isolation must not emit a Scout line");
  assert.equal(isolated.controller,"dungeon-solo","the isolation probe must not mutate the actual mode controller");

  const movement=await page.evaluate(()=>{
    host.rescue=null;p1.hitStunMs=0;
    const dirs=[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}];
    for(const dir of dirs){
      const nx=p1.x+dir.x,ny=p1.y+dir.y;
      if(!W.walkable(world.map,nx,ny,host))continue;
      if(W.doorAt?.(host,nx,ny)||W.chestAt?.(host,nx,ny))continue;
      if((host.enemies||[]).some(enemy=>enemy?.alive&&enemy.x===nx&&enemy.y===ny))continue;
      if((host.shops||[]).some(shop=>shop?.active&&shop.x===nx&&shop.y===ny))continue;
      const before={x:p1.x,y:p1.y};movePlayer(p1,dir.x,dir.y);
      if(p1.x!==before.x||p1.y!==before.y)return{moved:true,before,after:{x:p1.x,y:p1.y},mode:String(mode),controller:window.CCGLostSizzlerModeRuntime.detect()};
    }
    return{moved:false,mode:String(mode),controller:window.CCGLostSizzlerModeRuntime.detect()};
  });
  assert.equal(movement.moved,true,"normal Solo movement must remain responsive immediately after dialogue interactions");
  assert.equal(movement.mode,"playing","dialogue must never replace the normal playing mode");
  assert.equal(movement.controller,"dungeon-solo","dialogue must not disturb the Solo controller");
  assert.deepEqual(errors,[],`Stage 8 Scout dialogue browser regression must not raise page errors: ${errors.join("\n")}`);
  console.log("Stage 8 Scout dialogue regression passed");
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(resolve));
}