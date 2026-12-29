import {crossDoor} from "./helpers/course-door.mjs";
// R490 full browser integration contract; run against the complete guarded successor.
// Local tests can optionally select a preinstalled native Chromium executable.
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

const context=await browser.newContext({viewport:{width:1280,height:800}});
const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
await context.addInitScript(()=>{
 const Native=window.AudioContext||window.webkitAudioContext;
 if(Native){window.__r491TestAudioContexts=[];class TrackedContext extends Native{constructor(...args){super(...args);window.__r491TestAudioContexts.push(this)}}window.AudioContext=TrackedContext;if(window.webkitAudioContext)window.webkitAudioContext=TrackedContext}
 localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
try{
 await page.goto(origin+"/arcade/lost-sizzler/",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(document.getElementById("training-combat-btn")),null,{timeout:90000});
 await page.click("#training-grounds-toggle");await page.click("#training-combat-btn");
 await page.waitForSelector("#r491-training-dialogue",{timeout:30000});
 const initial=await page.evaluate(()=>({mode,player:{x:p1.x,y:p1.y},enemy:{x:host.enemies[0].x,y:host.enemies[0].y},start:world.startRoomId,arena:host.trainingFixture.roomId,items:host.items.map(i=>i.kind),roster:host.enemies.map(e=>({id:e.id,kind:e.kind,x:e.x,y:e.y,alive:e.alive})),font:getComputedStyle(document.querySelector("#r491-training-dialogue p")).fontSize}));
 console.log("briefing "+JSON.stringify(initial));assert.equal(initial.mode,"questdialogue");assert.notEqual(initial.start,initial.arena);assert.ok(initial.items.includes("weapon"));assert.ok(parseFloat(initial.font)>=16);
 await page.waitForTimeout(700);assert.deepEqual(await page.evaluate(()=>({x:host.enemies[0].x,y:host.enemies[0].y})),initial.enemy);
 await page.click("#r491-training-dialogue button");
 await page.waitForFunction(()=>mode==="playing");
 assert.equal(await page.evaluate(()=>{updateCamping(p1,61000);return hazards.length}),0);
 // Use a real early movement input and measure the time to the authoritative tile change.
 await page.waitForTimeout(300);const t0=Date.now();await page.keyboard.down("ArrowRight");await page.waitForFunction(x=>p1.x>x,initial.player.x,{timeout:4000});await page.keyboard.up("ArrowRight");
 console.log("movement input to actual tile observed ms",Date.now()-t0);
 assert.equal(await page.evaluate(()=>host.enemies.length),1,"only authored scout");
 // Traverse the authored corridor through the real movement owner.
 await page.evaluate(()=>{const edge=world.edges.find(e=>e.a===world.startRoomId);const y=edge.path[0].y;for(let i=0;i<12&&p1.y!==y;i++)movePlayer(p1,0,Math.sign(y-p1.y));for(let i=0;i<12&&p1.x<12;i++)movePlayer(p1,1,0);sync()});
 assert.equal(await page.evaluate(()=>W.roomAt(world,p1.x,p1.y)),initial.arena);
 // Diagnostic assistance: interact with the real gameplay pickup and damage owners,
 // rather than marking lesson completion, to isolate individual practice completion.
 await page.evaluate(()=>{const e=host.enemies.find(e=>e.id===host.trainingFixture.enemyId);damageEnemy(e,e.hp,"physical",p1);for(const item of host.items.filter(i=>host.trainingFixture.itemIds.includes(i.id))){if(!item.active)continue;if(applyItem(item,p1)!==false){item.active=false;noteTrainingPickup(run,host,item,p1)}}});
 if(await page.evaluate(()=>mode==="levelup"))await page.click("#level-up-later");
 await page.evaluate(()=>{fire1=0;executeAuthoritativeFire(p1,{x:1,y:0},"training-test");sync()});
 await page.waitForSelector("#r491-training-complete",{timeout:12000});
 await page.waitForFunction(()=>mode==="menu"&&!run,null,{timeout:10000});
 assert.ok((await page.locator("#menu-note").textContent()).includes("completed"));
 console.log("individual lesson completed and returned to menu");
 await page.click("#tutorial-zone-btn");await page.waitForSelector("#r491-training-dialogue",{timeout:15000});
 assert.equal(await page.evaluate(()=>r491Course?.index),0);
 await page.click("#r491-training-dialogue button");
 await page.evaluate(()=>openPauseMenu());await page.waitForSelector("#training-restart-btn");
 await page.click("#training-restart-btn");await page.waitForSelector("#r491-training-dialogue");
 assert.equal(await page.evaluate(()=>r491Course?.index),0,"restart retains guided course");
 await page.click("#r491-training-dialogue button");await page.evaluate(()=>{const edge=world.edges.find(e=>e.a===world.startRoomId);const y=edge.path[0].y;if(p1.x===4)movePlayer(p1,1,0);for(let i=0;i<12&&p1.y!==y;i++)movePlayer(p1,0,Math.sign(y-p1.y));for(let i=0;i<12&&p1.x<12;i++)movePlayer(p1,1,0);const e=host.enemies.find(e=>e.id===host.trainingFixture.enemyId);damageEnemy(e,e.hp,"physical",p1);for(const item of host.items.filter(i=>host.trainingFixture.itemIds.includes(i.id))){if(!item.active)continue;if(applyItem(item,p1)!==false){item.active=false;noteTrainingPickup(run,host,item,p1)}};sync();});
 if(await page.evaluate(()=>mode==="levelup"))await page.click("#level-up-later");
 await page.evaluate(()=>{fire1=0;executeAuthoritativeFire(p1,{x:1,y:0},"training-test");sync()});
 await crossDoor(page,"equipment-basics",1);
 await page.waitForFunction(()=>run?.trainingChamber==="equipment-basics"&&mode==="questdialogue",null,{timeout:15000});
 assert.equal(await page.evaluate(()=>r491Course?.index),1);
 console.log("sequential tutorial advanced through the door to lesson 2");
 // Native level modal: retain user audio preference for both choices.
 await page.click("#r491-training-dialogue button");
 await page.waitForFunction(()=>mode==="inventory");
 await page.click("#inventory-close-top");await page.waitForFunction(()=>mode==="playing");
 await page.evaluate(()=>{p1.pendingLevels=1;p1.level=2;queueLevelChoice(p1)});
 await page.waitForSelector("#level-up:not(.hidden)");const enabled=await page.evaluate(()=>S.isEnabled());
 const audio=()=>page.evaluate(()=>({music:window.CCGLostSizzlerPlaylistAudio.getState(),contexts:(window.__r491TestAudioContexts||[]).map(c=>({state:c.state,time:c.currentTime}))}));
 await page.waitForFunction(()=>window.__r491TestAudioContexts?.some(c=>c.state==="running"),null,{timeout:10000});
 const audioBefore=await audio();
 await page.click("#level-up-later");assert.equal(await page.evaluate(()=>S.isEnabled()),enabled);
 await page.waitForTimeout(500);const audioAfter=await audio();
 assert.ok(audioAfter.contexts.some((c,i)=>c.state==="running"&&c.time>(audioBefore.contexts[i]?.time||0)),"Web Audio clock progresses after level-up");
 console.log("native AudioContext resumed and time advanced",audioBefore.contexts,audioAfter.contexts);
 const activeMusic=Object.values(audioAfter.music.slots).find(s=>s.active);
 assert.ok(activeMusic?.readyState>=2&&!activeMusic.paused&&!activeMusic.muted&&activeMusic.volume>0&&activeMusic.time>0,"native playlist playing after level-up");
 console.log("playlist status",activeMusic);
 await page.evaluate(()=>reopenPendingLevelChoice(p1));
 await page.waitForSelector("#level-up:not(.hidden)");await page.locator("#level-up .r415-stat-card").first().click();
 await page.waitForTimeout(300);assert.ok(await page.evaluate(()=>S.isEnabled()&&window.__r491TestAudioContexts.some(c=>c.state==="running")));
 await page.evaluate(()=>{p1.pendingLevels=1;queueLevelChoice(p1)});await page.waitForSelector("#level-up:not(.hidden)");await page.click("#level-up-later");
 await page.evaluate(()=>{if(S.isEnabled())S.toggle();reopenPendingLevelChoice(p1)});
 await page.waitForSelector("#level-up:not(.hidden)");await page.click("#level-up-later");assert.equal(await page.evaluate(()=>S.isEnabled()),false);
 console.log("level-up dismissal preserves enabled and disabled sound preference");
 await page.evaluate(()=>quitToMenu());
 await page.click("#training-grounds-toggle").catch(()=>{});if(!await page.locator("#training-merchant-btn").isVisible())await page.click("#training-grounds-toggle");
 await page.click("#training-merchant-btn");await page.waitForSelector("#r491-training-dialogue");await page.click("#r491-training-dialogue button");
 const entry=await page.evaluate(()=>{openShop(host.shops[0],p1);return{gold:run.gold,score}});
 const early=await page.evaluate(()=>({bought:buyShopItem("potion"),gold:run.gold,score}));
 assert.deepEqual(early,{...entry,bought:false},"the instructor requires a sale before buying");
 await page.locator('#shop-panel [data-merchant-tab="sell"]').click();
 await page.locator('#shop-panel .r345-sell-action').first().click();
 await page.waitForFunction(()=>host.trainingFixture.merchantStage===1);
 await page.locator('#shop-panel [data-merchant-tab="buy"]').click();
 const before=await page.evaluate(()=>({gold:run.gold,score,price:r297MerchantGoldPrice(activeShop)}));
 assert.ok(before.gold>entry.gold);assert.equal(before.score,entry.score);
 const result=await page.evaluate(()=>({bought:buyShopItem("potion"),gold:run.gold,score,wallet:UI.shopScore.textContent}));
 assert.equal(result.bought,true);assert.equal(result.gold,before.gold-before.price);assert.equal(result.score,before.score);assert.equal(result.wallet,String(result.gold));
 console.log("merchant spends only Gold",before,result);
 await page.evaluate(()=>quitToMenu());
 const all=await page.evaluate(()=>Array.from(R491_TRAINING_ORDER));
 for(const id of all){
   assert.equal(await page.evaluate(id=>startTrainingChamber(id),id),true,id+" launch");
   await page.waitForSelector("#r491-training-dialogue",{timeout:15000});
   const briefing=await page.evaluate(()=>({fixture:host.trainingFixture?.id,room:W.roomAt(world,p1.x,p1.y),start:world.startRoomId,briefing:world.r491BriefingRoomId,practice:host.trainingFixture?.roomId,npc:host.r413Instructor?.roomId,enemy:JSON.stringify(host.enemies.map(e=>[e.id,e.x,e.y,e.hp])),stalker:JSON.stringify(host.stalker),edges:world.edges.filter(e=>e.a===world.startRoomId).length}));
   assert.equal(briefing.fixture,id);assert.equal(briefing.room,briefing.briefing);assert.equal(briefing.npc,briefing.briefing);assert.notEqual(briefing.briefing,briefing.practice);assert.equal(briefing.edges,1);
   await page.click("#r491-training-dialogue button");
   if(id==="equipment-basics"){
     await page.waitForFunction(()=>mode==="inventory");
     await page.click("#inventory-close-top");await page.waitForFunction(()=>mode==="playing");
   }
   const safe=await page.evaluate(()=>{const enemy=JSON.stringify(host.enemies.map(e=>[e.id,e.x,e.y,e.hp])),stalker=JSON.stringify(host.stalker);const hp=p1.health;hostEnemyStep(1000);updateStalker(1000);hurtPlayer(p1,1,false,"enemy");return {health:p1.health===hp,enemy:JSON.stringify(host.enemies.map(e=>[e.id,e.x,e.y,e.hp]))===enemy,stalker:JSON.stringify(host.stalker)===stalker,unsafe:hazards.length,failed:host.trainingFixture.failed}});
   assert.equal(safe.health,true,id+" briefing immune to incoming damage");assert.equal(safe.enemy,true,id+" enemies held during briefing");assert.equal(safe.stalker,true,id+" Count held during briefing");assert.equal(safe.unsafe,0,id);assert.notEqual(safe.failed,true,id);
   console.log("native briefing launch and safety PASS",id);
   await page.evaluate(()=>quitToMenu());
 }
 // A real tutorial deep link must be consumed once its owned course starts.
 // Test both exit paths using the actual UI, without enabling the legacy overlay.
 for(const exit of ["skip","quit"]){
   await page.goto(origin+"/arcade/lost-sizzler/?mode=tutorial&deep-link-check="+exit+"#training",{waitUntil:"domcontentloaded"});
   await page.waitForFunction(()=>document.getElementById("r491-training-dialogue")||
     document.getElementById("ccg-tutorial-deeplink-gate")?.isConnected,null,{timeout:90000});
   if(await page.locator("#ccg-tutorial-deeplink-gate").isVisible())await page.locator("[data-start-tutorial]").click();
   await page.waitForFunction(()=>mode==="questdialogue"&&r491CourseOwnsRun()&&r491Course.index===0,null,{timeout:30000});
   assert.equal(await page.evaluate(()=>window.CCGLostSizzlerTutorialDeepLink.state.activated),true,"owned guided launch must consume deep link");
   const url=new URL(page.url());
   assert.equal(url.searchParams.has("mode"),false,"only tutorial launch parameter removed");
   assert.equal(url.searchParams.get("deep-link-check"),exit);
   assert.equal(url.hash,"#training");
   assert.notEqual(await page.evaluate(()=>document.body.dataset.tutorialActive),"true","retired overlay stays inactive");
   if(exit==="skip")await page.locator("#r491-course-skip").click();
   else{
     await page.locator("#r491-training-dialogue button").first().click();
     await page.keyboard.press("KeyP");
     await page.waitForFunction(()=>mode==="paused");
     await page.locator("#pause-quit-btn").click();
   }
   await page.waitForFunction(()=>mode==="menu"&&!run,null,{timeout:10000});
   await page.waitForTimeout(5500);
   assert.equal(await page.locator("#menu").isVisible(),true,"deep link must not hide the returned menu");
   assert.equal(await page.locator("#ccg-tutorial-deeplink-gate").count(),0,"no resurrected deep link gate");
   assert.equal(await page.evaluate(()=>window.CCGLostSizzlerTutorialDeepLink.state.timer),0,"no stale relaunch interval");
   await page.click("#solo-btn");
   await page.waitForFunction(()=>mode==="playing"&&run&&!run.tutorialSandbox,null,{timeout:30000});
   await page.evaluate(()=>quitToMenu());
 }
 assert.deepEqual(errors,[]);
}finally{await context.close();await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
