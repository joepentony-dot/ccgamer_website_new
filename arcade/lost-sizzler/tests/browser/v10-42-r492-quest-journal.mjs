// R491 assisted native course qualification: use real objective, damage, inventory,
// puzzle, cache and exit owners; controlled player repositioning and simulated ticks.
// Never set an objective, lesson completion, course index or reward flag directly.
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

async function launchQuestPractice(page){
 const toggle=page.locator("#training-grounds-toggle");
 await toggle.waitFor({state:"visible"});
 if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.click();
 // Use the real launch gesture for fullscreen and audio. A reload must still fail.
 const origin=await page.evaluate(()=>performance.timeOrigin);
 await page.locator("#training-quest-btn").click();
 await page.waitForSelector("#r491-training-dialogue");
 const started=await page.evaluate(()=>({
   origin:performance.timeOrigin,chamber:run?.trainingChamber,sandbox:run?.tutorialSandbox,
   training:world?.r413Training,active:document.body.dataset.runActive
 }));
 assert.deepEqual(started,{origin,chamber:"quest-basics",sandbox:true,training:true,active:"true"});
}

async function checkTouchPause(screen){
 // At 320x568 the Pause hit point can also land on Restart Training in the
 // newly opened panel. Exercise a real tap, including its compatibility click.
 const fire=screen.locator('#v104-touch-controls [data-action="fire"]');
 const pause=screen.locator('#v104-touch-controls [data-action="pause"]');
 const resume=screen.locator("#resume-btn");
 const ammo=await screen.evaluate(()=>p1.mana);
 await fire.tap();
 await screen.waitForFunction(n=>p1.mana===n-1,ammo,{timeout:2500});
 const lesson=await screen.evaluateHandle(()=>run);
 try{
   await pause.tap();
   await resume.waitFor({state:"visible",timeout:5000});
   await screen.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
   assert.ok(await screen.evaluate(original=>mode==="paused"&&run===original,lesson),
     "One PAUSE tap must leave the original lesson paused");
   await screen.setViewportSize({width:568,height:320});
   await screen.waitForFunction(()=>innerWidth===568&&innerHeight===320);
   await resume.tap();
   await screen.waitForFunction(()=>mode==="playing",null,{timeout:5000});
   assert.ok(await screen.evaluate(original=>run===original,lesson));
   assert.equal(await screen.evaluate(()=>p1.mana),ammo-1,"Rotation and Continue must not spend ammo");
   await fire.tap();
   await screen.waitForFunction(n=>p1.mana===n-2,ammo,{timeout:2500});
   console.log("Touch PAUSE, rotation, Continue and first FIRE in the same lesson PASS");
 }finally{await lesson.dispose()}
}

async function checkLandscapeHud(screen){
 await screen.waitForFunction(()=>window.__ccgDungeonCamera?.zoom===1.44,null,{timeout:5000});
 const result=await screen.evaluate(()=>{
   const before={score,gold:run.gold};
   try{
     score=1234567;run.gold=321;sync();
     const ids=["health","p2","mana","weapon","score","gold"];
     const cells=ids.map(id=>document.getElementById("hud-"+id).parentElement);
     const visible=cells.every((cell,i)=>{
       const r=cell.getBoundingClientRect(),label=cell.querySelector("span"),value=cell.querySelector("b");
       const top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
       return cell.contains(top)&&r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1&&
         r.top>=document.getElementById("game").getBoundingClientRect().bottom-1&&
         (!i||r.left>=cells[i-1].getBoundingClientRect().right-1)&&
         [label,value].every(n=>n.offsetHeight>0&&n.scrollWidth<=n.clientWidth+1&&n.getBoundingClientRect().bottom<=r.bottom+1);
     });
     return {visible,score:UI.score.innerText,gold:document.getElementById("hud-gold").innerText};
   }finally{score=before.score;run.gold=before.gold;sync()}
 });
 assert.deepEqual(result,{visible:true,score:"1234567",gold:"321"});
 console.log("Landscape camera and six live HUD cells PASS",screen.viewportSize());
}

// Compare the batched exploration rays to ordinary sight on the same tiles.
async function checkTorchSight(screen){
 const result=await screen.evaluate(()=>{
   const map=Array.from({length:49},()=>Array(49).fill(0)),eye={x:24,y:24};
   const door={x:26,y:24,open:false,locked:false},crate={x:28,y:24};
   const h={doors:[door],blockingDecor:[crate]},corridor=[];
   map[22][24]=1;
   let checked=0;
   for(const change of [()=>{},()=>{door.open=true},()=>{h.blockingDecor=[]},()=>{door.locked=true}]){
     change();
     const batch=A.explorationBlockers(h);
     for(let x=0;x<49;x++)for(let y=0;y<49;y++){
       const expected=A.lineOfSight(map,eye,{x,y},22.5,h);
       if(A.lineOfSight(map,eye,{x,y},22.5,h,batch)!==expected)throw Error("Torch sight mismatch "+[x,y]);
       checked++;
     }
     corridor.push(A.lineOfSight(map,eye,{x:31,y:24},22.5,h,batch));
   }
   return {checked,corridor};
 });
 assert.deepEqual(result,{checked:9604,corridor:[false,false,true,false]});
 console.log("Torch rays, door changes and destroyed crate PASS",result.checked);
}

// Use an assisted campaign fixture. The real objective, exit, banking, Stay
// and Descend owners must carry this player from the Threshold to floor two.
async function checkCampaignPortal(screen,underfoot){
 // The narrow device rotated to 568×320 in checkTouchPause. Select the
 // storage scenario by the original test case, independent of orientation.
 const recover=underfoot;
 const unavailable=!recover;
 const direction=await screen.evaluate(()=>{
   quitToMenu();
   localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");
   if(!beginRun({seed:"R514-Threshold-portal"}))throw Error("Campaign did not start");
   // Check the installed Solo combat and pickup handlers on this same
   // campaign before setting up the locked portal. No second run required.
   if(innerWidth>innerHeight){
     const foe=host.enemies.find(e=>e.alive&&!e.follower&&!e.guardian&&!e.passiveNpc&&!e.lostAdventurer&&!e.gildedElf&&!e.champion&&!e.r302ShieldCharges&&!isDeathStalkerEnemy(e));
     if(!foe)throw Error("Missing ordinary enemy on portal seed");
     const count=host.items.length;
     damageEnemy(foe,10000,"energy",p1);
     const drops=host.items.slice(count).filter(i=>i.active&&i.v141SoloEnemyAmmo);
     if(foe.alive||drops.length!==1||drops[0].ammoRounds!==10)throw Error("Expected one ten-round Solo drop");
     const pack=drops[0];
     p1.x=p1.rx=pack.x;p1.y=p1.ry=pack.y;
     p1.mana=p1.maxMana-2;
     if(requestCollect(pack,p1)||!pack.active)throw Error("A nearly full player should leave the pack");
     p1.mana=p1.maxMana-10;
     if(!requestCollect(pack,p1)||pack.active||p1.mana!==p1.maxMana)throw Error("Solo drop did not refill ten rounds");
   }
   const {x,y}=world.exit,seen=explored.get(p1.id);
   for(const r of world.rooms)seen.add(Math.floor(r.x+r.w/2)+","+Math.floor(r.y+r.h/2));
   // Keep the guardian alive for the locked gate test. Remove distractions.
   for(const e of host.enemies){e.dossierSeen=true;if(e!==host.guardian)e.alive=false}
   host.guardian.moveCooldown=30000;host.guardian.dossierSeen=true;
   const [dx,dy,dir]=[[0,1,"down"],[1,0,"right"],[-1,0,"left"],[0,-1,"up"]].find(([a,b])=>r417PlayerWalkable(world.map,x-a,y-b,host));
   p1.x=p1.rx=x-dx;p1.y=p1.ry=y-dy;p1.invuln=10000;
   updateFloorObjective();sync();
   if(host.exitOpen||!host.guardian?.alive)throw Error("Expected a sealed exit");
   return dir;
 });
 // A first encounter queued during generation can pause the campaign.
 await screen.evaluate(()=>new Promise(resolve=>setTimeout(resolve,0)));
 for(let i=0;i<5&&await screen.evaluate(()=>mode==="dossier");i++){
   await screen.locator("#named-dossier-close-top").tap({timeout:3000});
   await screen.evaluate(()=>new Promise(resolve=>setTimeout(resolve,0)));
 }
 const step=()=>screen.locator('#v104-touch-controls [data-dir="'+direction+'"]').tap({timeout:5000});
 if(underfoot){
   await step();
   await screen.waitForFunction(()=>p1.x===world.exit.x&&p1.y===world.exit.y);
   assert.equal(await screen.evaluate(()=>mode==="playing"&&!host.exitOpen&&!run.floorComplete),true);
 }
 // Model a library that became unreadable mid-run. Banking still owes the
 // player a title, and must leave the original bytes available for recovery.
 await screen.evaluate(()=>{
   localStorage.setItem("ccg-quest-collection",'{"legacy":true}');
   run.floorGames.push("Portal regression");
 });
 await screen.evaluate(()=>{host.guardian.hp=0;host.guardian.alive=false});
 await screen.waitForFunction(()=>host.exitOpen||mode==="dossier",null,{timeout:5000});
 if(await screen.evaluate(()=>mode==="dossier"))await screen.locator("#named-dossier-close-top").tap();
 await screen.waitForFunction(()=>host.exitOpen,null,{timeout:5000});
 if(!underfoot)await step();
 const choice=screen.locator("#descend-btn");
 await choice.waitFor({state:"visible",timeout:5000});
 const reachable=()=>screen.evaluate(()=>[UI.descend,UI.stay].every(button=>{
   const r=button.getBoundingClientRect();
   return r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&r.height>=44&&
     button.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2));
 }));
 await screen.waitForFunction(()=>mode==="floorcomplete"&&run.floorComplete);
 await screen.evaluate(()=>Promise.all(UI.floorComplete.getAnimations({subtree:true}).filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{}))));
 assert.ok(await reachable(),"Both portal choices must be reachable without scrolling");
 const bank=await screen.evaluate(()=>[run.stats.floors,run.bankedXP]);
 assert.equal(bank[0],1);
 assert.match(await screen.locator("#floor-summary").innerText(),/Could not update the collection/);
 await screen.locator("#stay-floor-btn").tap();
 const exit=screen.locator('#v104-touch-controls [data-action="door"][data-exit]');
 await exit.waitFor({state:"visible",timeout:4000});
 await screen.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
 assert.equal(await screen.evaluate(()=>mode==="playing"&&run.floor===1),true);
 if(recover){
   assert.deepEqual(await screen.evaluate(()=>[run.collectionSavePending,localStorage.getItem("ccg-quest-collection")]),[true,'{"legacy":true}']);
   // Simulate storage becoming readable while the player stays on this floor.
   await screen.evaluate(()=>localStorage.setItem("ccg-quest-collection",JSON.stringify(["Existing title"])));
 }
 await exit.tap();
 await choice.waitFor({state:"visible",timeout:4000});
 assert.deepEqual(await screen.evaluate(()=>[run.stats.floors,run.bankedXP]),bank,"Reopening must not bank twice");
 if(recover){
   const saved=await screen.evaluate(()=>({pending:!!run.collectionSavePending,titles:JSON.parse(localStorage.getItem("ccg-quest-collection"))}));
   assert.equal(saved.pending,false);
   assert.doesNotMatch(await screen.locator("#floor-summary").innerText(),/Could not update the collection/);
   assert.ok(saved.titles.includes("Existing title"));
   assert.equal(saved.titles.filter(t=>t==="Portal regression").length,1);
 }
 await choice.tap();
 await screen.waitForFunction(()=>run.floor===2&&!run.floorComplete&&UI.floorComplete.classList.contains("hidden"),null,{timeout:6000});
 assert.match(await screen.evaluate(()=>PGR.floorInfo(run).name),/ironforge depths/i);
 if(unavailable)assert.deepEqual(await screen.evaluate(()=>[
   localStorage.getItem("ccg-quest-collection"),run.bankedGames.filter(g=>g==="Portal regression").length,run.stats.floors
 ]),['{"legacy":true}',1,1]);
 console.log("Threshold to Ironforge Depths, Stay, EXIT and single bank PASS",screen.viewportSize(),{underfoot,recover,unavailable});
}

async function checkTouchWardBreak(screen){
 await screen.evaluate(()=>quitToMenu());
 const toggle=screen.locator("#training-grounds-toggle");
 await toggle.waitFor({state:"visible"});
 if(await toggle.getAttribute("aria-expanded")!=="true")await toggle.tap();
 await screen.locator("#training-death-stalker-btn").tap();
 await screen.getByRole("button",{name:"Begin practice",exact:true}).tap();
 await screen.waitForFunction(()=>mode==="playing"&&run.trainingChamber==="death-stalker");
 if(screen.viewportSize().width===320){
   await screen.waitForFunction(()=>window.__ccgDungeonCamera?.zoom===1.6);
   await checkTouchPause(screen);
 }
 await checkLandscapeHud(screen);
 // Independent lessons open in the briefing annex. Move to the authored practice
 // spawn. The real line of sight, charge, Warden and touch input own the result.
 await screen.evaluate(()=>{
   const {x,y}=host.trainingFixture.spawn;
   p1.x=p1.rx=x;p1.y=p1.ry=y;
   sync();
 });
 await screen.waitForFunction(()=>banishmentState(p1).ready);
 const prompt=screen.locator(".mission .touch-ward-prompt");
 await prompt.waitFor({state:"visible"});
 assert.match(await prompt.innerText(),/tap banish/i);
 assert.equal(await screen.locator("#banish-alert").isVisible(),false);
 const banish=screen.locator('#v104-touch-controls [data-action="banish"]');
 const bounds=await banish.evaluate(button=>{
   const b=button.getBoundingClientRect(),p=document.querySelector(".touch-ward-prompt").getBoundingClientRect();
   return {clear:p.bottom<=b.top,inside:b.left>=0&&b.right<=innerWidth&&b.top>=0&&b.bottom<=innerHeight,
     reachable:button.contains(document.elementFromPoint(b.left+b.width/2,b.top+b.height/2))};
 });
 assert.deepEqual(bounds,{clear:true,inside:true,reachable:true});
 const charges=await screen.evaluate(()=>PGR.inventoryKindCount(p1,"banishment"));
 await banish.tap();
 await screen.waitForFunction(()=>host.enemies.some(e=>e.id===host.trainingFixture.wardenId&&e.v142WardBroken));
 assert.equal(await screen.evaluate(()=>PGR.inventoryKindCount(p1,"banishment")),charges-1);
 await prompt.waitFor({state:"hidden"});
 await screen.locator("#mission-text").waitFor({state:"visible"});
 assert.match(await screen.locator("#mission-text").innerText(),/finish the fight/i);
}

// Authored narration must remain readable when generic mobile inventory
// typography is active. Fresh touch contexts exercise short and wide screens;
// the main quest-journal context is never resized mid-run.
async function assertSpeaker(page,selector,role){
 const face=page.locator(selector+" canvas.r510-portrait");
 await face.waitFor({state:"visible"});
 assert.equal(await face.evaluate((portrait,role)=>{
   const frame=r381NpcCanvas(role,false,0);
   const pixels=portrait.getContext("2d").getImageData(0,0,20,20).data;
   const source=frame.getContext("2d").getImageData(2,0,20,20).data;
   const box=portrait.getBoundingClientRect(),panel=portrait.closest(".panel");
   return !frame.isConnected&&portrait.getAttribute("aria-hidden")==="true"&&pixels.some(Boolean)&&pixels.every((v,i)=>v===source[i])&&
     box.width>=44&&Math.abs(box.width-box.height)<1&&panel.scrollWidth<=panel.clientWidth+1;
 },role),true,"visible speaker matches "+role+" without moving the sprite or widening the dialogue");
}

async function assertBriefingTypography(page,mobile){
 const size=page.viewportSize(),panel=page.locator("#r491-training-dialogue .panel");
 await panel.waitFor({state:"visible"});
 if(mobile){
   // Replay the actual installed R51 animation, sampling even its first frame.
   // Reduced-motion users have no animation; their static geometry is checked too.
   const frames=await panel.evaluate(async p=>{
     p.style.animation="none";void p.offsetWidth;p.style.removeProperty("animation");
     void getComputedStyle(p).transform;await new Promise(r=>requestAnimationFrame(r));
     const animation=p.getAnimations().find(a=>a.animationName==="r51PanelIn");
     const sample=()=>{const r=p.getBoundingClientRect();return{transform:getComputedStyle(p).transform,top:r.top,bottom:r.bottom,left:r.left,right:r.right,buttons:[...p.querySelectorAll(":scope > button")].map(b=>b.getBoundingClientRect().height)}};
     if(!animation)return[sample()];
     animation.pause();
     try{return [0,80,160].map(ms=>{animation.currentTime=ms;return sample()})}
     finally{animation.finish()}
   });
   for(const frame of frames)assert.ok(frame.transform==="none"&&frame.top>=-1&&frame.bottom<=size.height+1&&frame.left>=-1&&frame.right<=size.width+1&&frame.buttons.every(h=>h>=45.9),"mobile opening geometry "+JSON.stringify(frame));
 }
 // Let the real R51 entry animation finish; the first frame can have
 // unscaled geometry immediately before the CSS animation starts.
 await panel.evaluate(async p=>{
   void getComputedStyle(p).transform;
   await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
   await Promise.all(p.getAnimations().filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));
 });
 await page.waitForFunction(()=>{
   const p=document.querySelector("#r491-training-dialogue .panel");
   return getComputedStyle(p).transform==="none"&&Array.from(p.querySelectorAll("button")).every(b=>Math.abs(b.getBoundingClientRect().height-b.offsetHeight)<0.15);
 });
 const layout=await panel.evaluate(p=>{
   const rect=p.getBoundingClientRect(),speech=p.querySelector(":scope > p:first-of-type"),hint=p.querySelector(":scope > p:not(:first-of-type)");
   const style=getComputedStyle(speech),bounds=node=>{const b=node.getBoundingClientRect();return{left:b.left,right:b.right,height:b.height}};
   const touch=document.body.classList.contains("v104-touch-device");
   return{touch,viewport:[innerWidth,innerHeight],mode,main:parseFloat(style.fontSize),line:parseFloat(style.lineHeight),hint:hint?parseFloat(getComputedStyle(hint).fontSize):null,panel:{left:rect.left,top:rect.top,right:rect.right,bottom:rect.bottom,overflowX:p.scrollWidth-p.clientWidth},buttons:[...p.querySelectorAll(":scope > button")].map(b=>({...bounds(b),font:parseFloat(getComputedStyle(b).fontSize),minHeight:parseFloat(getComputedStyle(b).minHeight)}))};
 });
 const msg=JSON.stringify(layout);
 assert.equal(layout.mode,"questdialogue",msg);
 assert.deepEqual(layout.viewport,[size.width,size.height],msg);
 if(mobile)assert.equal(layout.touch,true,msg);
 assert.ok(layout.main>=16&&layout.line/layout.main>=1.54,"briefing narration too small "+msg);
 if(layout.hint!==null)assert.ok(layout.hint>=14,msg);
 assert.ok(layout.panel.left>=-1&&layout.panel.top>=-1&&layout.panel.right<=size.width+1&&layout.panel.bottom<=size.height+1&&layout.panel.overflowX<=1,msg);
 assert.ok(layout.buttons.length>0&&layout.buttons.every(b=>b.font>=16&&b.minHeight>=46&&b.height>=45.9&&b.left>=layout.panel.left-1&&b.right<=layout.panel.right+1),msg);
 for(const button of await panel.locator(":scope > button").all()){
   await button.scrollIntoViewIfNeeded();
   const visible=await button.evaluate(el=>{const bounds=el.getBoundingClientRect(),p=el.closest(".panel").getBoundingClientRect();return bounds.top>=Math.max(0,p.top)-1&&bounds.bottom<=Math.min(innerHeight,p.bottom)+1;});
   assert.equal(visible,true,"briefing controls reachable "+msg);
 }
 await panel.evaluate(p=>{p.scrollTop=0});
 console.log("authored training speech and reachable controls PASS",size,layout.main);
}

const mobile=process.env.CCG_MOBILE==="1";const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile,deviceScaleFactor:1});
const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
try{
 await page.goto(origin+(mobile?"/arcade/c64-dungeon-carnage/":"/arcade/lost-sizzler/"),{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(document.getElementById("training-combat-btn")),null,{timeout:90000});
 // Reproduce the reported portrait menu regression on the real public route.
 const menuState=await page.evaluate(()=>{
   const grid=document.querySelector("#menu .game-mode-buttons"),section=document.querySelector("#training-replay-section"),toggle=document.querySelector("#training-grounds-toggle"),panel=document.querySelector("#training-grounds-chambers");
   return {primary:[...grid.querySelectorAll(":scope > button")].map(b=>b.id),contained:section.parentElement===grid.parentElement&&section.previousElementSibling===grid&&section.contains(toggle)&&section.contains(panel),collapsed:panel.classList.contains("hidden"),expanded:toggle.getAttribute("aria-expanded")};
 });
 assert.deepEqual(menuState,{primary:["continue-save-btn","solo-btn","tutorial-zone-btn"],contained:true,collapsed:true,expanded:"false"});
 await page.locator("#training-grounds-toggle").click();
 const replayLayout=await page.evaluate(()=>{
   const panel=document.querySelector("#training-grounds-chambers"),toggle=document.querySelector("#training-grounds-toggle"),section=document.querySelector("#training-replay-section"),b=section.getBoundingClientRect(),nodes=[toggle,panel,...panel.querySelectorAll("button")];
   const menuPanel=section.closest(".panel"),grid=document.querySelector("#menu .game-mode-buttons"),frame=menuPanel.getBoundingClientRect();
   const bounds=n=>{const r=n.getBoundingClientRect();return {id:n.id,left:r.left,right:r.right,width:r.width,scrollWidth:n.scrollWidth,clientWidth:n.clientWidth}};
   const replayNodes=nodes.map(bounds),primaryNodes=[grid,...grid.querySelectorAll(":scope > button")].filter(n=>n.getClientRects().length).map(bounds);
   const inside=(n,r)=>n.width>0&&n.left>=r.left-1&&n.right<=r.right+1&&n.scrollWidth<=n.clientWidth+1;
   return {expanded:toggle.getAttribute("aria-expanded"),count:panel.querySelectorAll("button").length,first:panel.firstElementChild.id,last:panel.lastElementChild.id,fits:replayNodes.every(n=>inside(n,b)),menuFits:[bounds(section),...primaryNodes].every(n=>inside(n,frame)),horizontalOverflow:menuPanel.scrollWidth-menuPanel.clientWidth,menuFrame:{left:frame.left,right:frame.right},replayNodes,primaryNodes,pseudo:getComputedStyle(toggle,"::before").content,columns:getComputedStyle(panel).gridTemplateColumns.split(" ").length};
 });
 assert.equal(replayLayout.expanded,"true");assert.equal(replayLayout.count,21);assert.equal(replayLayout.first,"training-combat-btn");assert.equal(replayLayout.last,"training-sigil-btn");
 assert.equal(replayLayout.fits,true,JSON.stringify(replayLayout));assert.equal(replayLayout.menuFits,true,JSON.stringify(replayLayout));assert.ok(replayLayout.horizontalOverflow<=1,JSON.stringify(replayLayout));
 assert.equal(replayLayout.pseudo,"none");if(mobile)assert.equal(replayLayout.columns,1);
 await page.locator("#training-grounds-toggle").click();
 // Keyboard shortcuts remain usable without a connected controller, and the
 // solo game must never show a second-player selector.
 await page.locator("#controller-settings-menu-btn").click();
 await page.waitForSelector("dialog.ccg-pad-settings[open]");
 assert.equal(await page.getByLabel("Player",{exact:true}).isVisible(),false);
 await page.locator("dialog.ccg-pad-settings summary").click();
 await page.getByLabel("Extra key for Move up",{exact:true}).selectOption("KeyN");
 assert.equal(await page.getByLabel("Extra key for Move up",{exact:true}).inputValue(),"KeyN");
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem("ccg-dungeon-keyboard-shortcuts-v1")).bindings["Move up"]),"KeyN");
 await page.getByRole("button",{name:"Done",exact:true}).click();
 console.log("primary menu, bounded optional lesson replay and controller-independent keyboard settings PASS (desktop/portrait)");
 const manifest=JSON.parse(fs.readFileSync(path.join(repo,"arcade/lost-sizzler/version.json"),"utf8"));
 const identity=await page.evaluate(()=>({
  build:window.CCGLostSizzlerV142Bootstrap?.build,
  cache:window.CCGLostSizzlerV142Bootstrap?.cache,
  bodyBuild:document.body.dataset.v142Build,
  metaBuild:document.querySelector('meta[name="ccg-lost-sizzler-build"]')?.content,
  metaCache:document.querySelector('meta[name="ccg-lost-sizzler-cache"]')?.content,
  ordered:[...document.querySelectorAll("script[data-ccg-v142-ordered]")].map(e=>new URL(e.src).searchParams.get("v"))
 }));
 assert.equal(identity.build,manifest.build,"live ordered bootstrap build must match release manifest");
 assert.equal(identity.cache,manifest.cacheToken,"live ordered bootstrap cache must match release manifest");
 assert.equal(identity.bodyBuild,manifest.build);
 assert.equal(identity.metaBuild,manifest.build);
 assert.equal(identity.metaCache,manifest.cacheToken);
 assert.ok(identity.ordered.length>0&&identity.ordered.every(v=>v===manifest.cacheToken),"all ordered modules must use the current release token");
 console.log("native public route, ordered modules and manifest cache parity PASS");
 const isolation=await page.evaluate(()=>{
   const forbidden=[{daily:true},{specialMode:"horde-survivor"},{tutorial:true},{tutorialSandbox:true,trainingChamber:"combat-basics"}];
   return forbidden.map(flags=>{
     const r={floor:5,...flags};for(const key of ["r349Contracts","r383ResidentContracts","r382ContractHistory","r492WithdrawnContracts"])Object.defineProperty(r,key,{get(){throw Error("isolated ledger read "+key)}});
     const h={enteredRoomIds:[]},w={map:[[0]],rooms:[]};
     return [r492CurrentContracts(r).length,r492JournalContracts(r).length,r492ContractHudRows(r,h).length,r492QuestGivers(r,h,w,{exploredCells:new Set()}).length,r492QuestMapMarkers(r,h,w,new Set(),()=>{throw Error("isolated preview")}).length];
   });
 });
 assert.deepEqual(isolation,Array.from({length:4},()=>[0,0,0,0,0]));
 // Exact map owner: an entered room with a blocked centre still receives a
 // known approximate pin, but never an undiscovered or disconnected cell.
 const roomAnchors=await page.evaluate(()=>{
   const w={rooms:[{id:0,x:0,y:0,w:6,h:6},{id:1,x:8,y:0,w:6,h:6}],start:{x:1,y:1},startRoomId:0,map:Array.from({length:8},()=>Array(16).fill(0))};
   const h={r349Questgiver:{id:"giver",active:true,x:2,y:2},enteredRoomIds:[0,1],generators:[{id:"target",x:12,y:4,roomId:1,alive:true}]};
   const r={floor:5,stats:{},r349Contracts:{5:{stat:"generators",goal:1,encounterTargets:["target"],r492Giver:{id:"giver"}}}};
   w.map[3][11]=1;
   const explored=new Set(["11,3","10,3"]);
   return {known:r492QuestMapMarkers(r,h,w,explored),unknown:r492QuestMapMarkers(r,{...h,enteredRoomIds:[0]},w,explored),hidden:r492QuestMapMarkers(r,h,w,new Set(["11,3"]))};
 });
 assert.deepEqual(roomAnchors,{known:[{x:10,y:3,kind:"target-room"}],unknown:[],hidden:[]});
 // Actual progression and wearable owners, isolated preview only: no live
 // contract/reward flags are manufactured. Gold-only rewards remain slotless.
 const rewardCapacity=await page.evaluate(()=>{
   const quest={title:"Capacity fixture",gold:7,reward:{slot:"hands",rarity:"UNCOMMON",name:"Fixture gloves"}};
   const full={inventorySlots:6,inventory:Array.from({length:8},(_,n)=>({kind:"wearable",slot:"head",name:"Existing "+n,qty:1}))};
   const snapshot=JSON.stringify(full),fullHint=r492RewardClaimHint(full,quest);
   const intact=JSON.stringify(full)===snapshot,free={...full,inventory:full.inventory.slice(0,-1)};
   return {fullHint,intact,freeHint:r492RewardClaimHint(free,quest),goldHint:r492RewardClaimHint(full,{gold:7}),badHint:r492RewardClaimHint(full,{...quest,reward:{...quest.reward,slot:"invalid"}})};
 });
 assert.match(rewardCapacity.fullHint,/Free one inventory slot/);assert.equal(rewardCapacity.intact,true);
 assert.equal(rewardCapacity.freeHint,"");assert.equal(rewardCapacity.goldHint,"");assert.match(rewardCapacity.badHint,/temporarily unavailable/);



 // Live offer catalogue: completed and malformed encounter fixtures cannot
 // become an offer even when all other opportunities are exhausted.
 const eligibility=await page.evaluate(()=>{
   const room={id:0,x:0,y:0,w:8,h:8},other={id:1,x:10,y:0,w:8,h:8},w={rooms:[room,other],startRoomId:0,graph:[[{to:1}],[{to:0}]]},e={id:"s",alive:true,skeletonHordeId:"h",roomId:1},h={enteredRoomIds:[0,1],enemies:[e],skeletonHorde:{id:"h",roomId:1,enemyIds:["s"],cleared:false}};
   const offer=()=>r350ContractOffer(2,h,w,[],0);
   const valid=offer()?.stat;
   w.graph=[[],[]];const disconnected=offer();
   // An actual carved annex remains eligible even if its late connection
   // is absent from the generator's original graph.
   w.start={x:1,y:1};w.map=Array.from({length:9},()=>Array(19).fill(1));for(let x=0;x<19;x++)w.map[1][x]=0;
   const lateConnected=offer()?.stat;w.map[1][9]=1;const physicalDisconnected=offer();delete w.map;delete w.start;w.graph=[[{to:1}],[{to:0}]];
   e.alive=false;h.skeletonHorde.cleared=true;const cleared=offer();
   h.skeletonHorde.cleared=false;const inconsistent=offer();
   e.alive=true;h.skeletonHorde.enemyIds=["missing"];const missing=offer();
   h.skeletonHorde.enemyIds=["s"];const reserved=r350ContractOffer(2,h,w,[{title:"Break the Bone Horde",stat:"horde"}],0);
   return {valid,lateConnected,physicalDisconnected,disconnected,cleared,inconsistent,missing,reserved}
 });
 assert.equal(eligibility.valid,"horde");assert.equal(eligibility.lateConnected,"horde");for(const key of ["physicalDisconnected","disconnected","cleared","inconsistent","missing","reserved"])assert.equal(eligibility[key],null,key);
 console.log("live catalogue rejects completed, missing, disconnected, inconsistent and reserved horde targets");
 const targetCells=await page.evaluate(()=>{
   const w={rooms:[{id:0,x:0,y:0,w:8,h:6}],startRoomId:0,start:{x:1,y:1},map:Array.from({length:8},()=>Array(10).fill(1))};
   for(let x=1;x<=6;x++)w.map[1][x]=0;w.map[5][6]=0;
   const history=r382ContractCatalogue(2).filter(q=>q.stat!=="generators");
   const isolated={id:"isolated",x:6,y:5,roomId:0,alive:true},approach={id:"approach",x:6,y:2,roomId:0,alive:true};
   const offer=generators=>r350ContractOffer(2,{generators},w,history,0)?.encounterTargets??null;
   const accepted={stat:"generators",encounterTargets:["isolated"],goal:1};
   return {isolated:offer([isolated]),approach:offer([approach]),unavailable:r492ContractUnavailable({stats:{}},accepted,{generators:[isolated]},w)};
 });
 assert.deepEqual(targetCells,{isolated:null,approach:["approach"],unavailable:true},"physical target approach, not nominal room reachability, owns optional quest eligibility");
 await launchQuestPractice(page);
 // Check real authored dialogue without disturbing the keymap/movement context.
 await assertBriefingTypography(page,mobile);
 await assertSpeaker(page,"#r491-training-dialogue","garrick");
 await page.click("#r491-training-dialogue button");
 // Real keyboard event uses the canonical gameplay broker; releasing the
 // configured extra key must release its movement rather than leave it held.
 const lessonStart=await page.evaluate(()=>({x:p1.x,y:p1.y}));
 await page.keyboard.down("n");
 try{
   assert.equal(await page.evaluate(()=>input.has("KeyW")),true);
   await page.waitForFunction(start=>mode==="playing"&&p1.y<start.y&&p1.x===start.x,lessonStart,{timeout:5000});
   assert.equal(await page.locator("#r491-training-dialogue").count(),0,"movement must not immediately reopen the briefing");
 }finally{await page.keyboard.up("n")}
 assert.equal(await page.evaluate(()=>input.has("KeyW")),false);
 // The instructor remains solid and a deliberate adjacent bump still opens
 // the reminder; merely walking in the free starting lane does not.
 await page.evaluate(()=>{const n=host.r413Instructor;p1.x=p1.rx=n.x+1;p1.y=p1.ry=n.y;});
 await page.keyboard.down("a");
 try{await page.waitForSelector("#r491-training-dialogue",{timeout:5000})}finally{await page.keyboard.up("a")}
 await page.click("#r491-training-dialogue button");

 const practiceMission=await page.evaluate(()=>{
   const fixture=host.trainingFixture;
   sync();const ready=UI.mission.textContent;
   try{delete host.trainingFixture;sync();return {ready,missing:UI.mission.textContent,authored:world.r413Training===true}}
   finally{host.trainingFixture=fixture;sync()}
 });
 assert.equal(practiceMission.authored,true);assert.match(practiceMission.ready,/QUEST PRACTICE/);assert.equal(practiceMission.missing,"TRAINING UNAVAILABLE · Return to menu to retry");
 // Actual native practice HUD should not display unrelated Warden work
 // or replace unchanged nodes on repeated synchronous quest updates.
 const steadyHud=await page.evaluate(()=>{
   updateQuests();const questNode=UI.quests,first=questNode.firstElementChild,html=questNode.innerHTML;
   const observer=new MutationObserver(()=>{});observer.observe(questNode,{childList:true,subtree:true});
   try{
     for(let i=0;i<10;i++)updateQuests();
     return {sameFirst:first===questNode.firstElementChild,sameHtml:html===questNode.innerHTML,mutations:observer.takeRecords().length,warden:Boolean(questNode.querySelector("[data-v142-warden-contract]"))};
   }finally{observer.disconnect()}
 });
 assert.deepEqual(steadyHud,{sameFirst:true,sameHtml:true,mutations:0,warden:false});
 // Native composed keyring retains its final text node through repeated
 // syncs; base/campaign/Warden intermediate variants never reach the DOM.
 const steadyKeyring=await page.evaluate(()=>{
   sync();const node=UI.quickKeyring,first=node.firstChild,before=node.textContent;
   const observer=new MutationObserver(()=>{});observer.observe(node,{childList:true,characterData:true,subtree:true});
   try{for(let i=0;i<10;i++)sync();return {sameNode:node.firstChild===first,sameText:node.textContent===before,mutations:observer.takeRecords().length,stageReleased:node.r492HudStage===undefined}}
   finally{observer.disconnect()}
 });
 assert.deepEqual(steadyKeyring,{sameNode:true,sameText:true,mutations:0,stageReleased:true});
 const stableReadouts=await page.evaluate(()=>{
   sync();const nodes=[UI.keys,UI.room,UI.mission,UI.quickSpecials,UI.weapon,UI.power,UI.health,UI.p2,UI.mana,UI.score,UI.kills,UI.time,UI.alert,UI.bronze,UI.bronzeHub,UI.quickPotion,UI.quickLevel,UI.quickXpText,UI.quickXpNext,UI.quickLevelUp,UI.quickUtility,UI.net,UI.sound,document.getElementById("hud-gold")].filter(Boolean),before=nodes.map(n=>[n.firstChild,n.textContent,n.title]),observers=nodes.map(n=>{const o=new MutationObserver(()=>{});o.observe(n,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:["title","aria-label"]});return o});
   try{
     for(let i=0;i<10;i++)sync();
     const changed=nodes.map((n,i)=>({id:n.id||n.className||String(i),mutations:observers[i].takeRecords().length,stable:n.firstChild===before[i][0]&&n.textContent===before[i][1]&&n.title===before[i][2]}));
     return {stable:changed.every(row=>row.stable),mutations:changed.reduce((count,row)=>count+row.mutations,0),stagesReleased:nodes.every(n=>n.r492HudStage===undefined),changed:changed.filter(row=>!row.stable||row.mutations>0)}
   }
   finally{for(const o of observers)o.disconnect()}
 });
 assert.deepEqual(stableReadouts,{stable:true,mutations:0,stagesReleased:true,changed:[]});
 assert.doesNotMatch(await page.evaluate(()=>UI.quickSpecials.textContent),/WARD ROUTE:|RESERVED F[0-9]/,"authored quest practice must not advertise campaign field routes");
 async function journal(){
   await page.evaluate(()=>toggleInventory());await page.waitForSelector("#inventory-panel:not(.hidden)");
   const button=page.locator("#r492-quest-journal-toggle");await button.waitFor();
   if(await button.getAttribute("aria-expanded")==="false")await button.click();
   return page.locator("#r492-quest-journal-body")
 }
 let j=await journal();
 const toggle=page.locator("#r492-quest-journal-toggle");
 async function journalGeometry(){
   return page.evaluate(()=>{
     const panel=document.querySelector("#inventory-panel .inventory-panel"),rect=e=>{const b=e.getBoundingClientRect();return {top:b.top,bottom:b.bottom,height:b.height,width:b.width,visible:e.getClientRects().length>0}};
     return {view:panel.dataset.r492JournalView,panel:rect(panel),header:rect(panel.querySelector(".mobile-panel-head")),toggle:rect(panel.querySelector("#r492-quest-journal-toggle")),reader:rect(panel.querySelector("#r492-quest-journal-body")),notice:rect(panel.querySelector("#inventory-mobile-notice")),equipment:rect(panel.querySelector(".r71-inventory-layout")),footer:rect(panel.querySelector(".inventory-footer-actions")),returnButton:rect(panel.querySelector("#inventory-close-top"))};
   });
 }
 function assertJournalView(g){
   assert.equal(g.view,"journal");assert.equal(g.equipment.visible,false,"equipment controls are excluded from expanded journal focus");
   assert.equal(g.notice.visible,false);assert.ok(g.reader.height>100&&g.reader.width>100,"reader has real independent viewport");
   assert.ok(g.toggle.bottom<=g.reader.top+2&&g.reader.bottom<=g.panel.bottom+2,"journal reader fits below its toggle within inventory");
   assert.ok(g.returnButton.visible&&g.returnButton.bottom<=g.panel.bottom+2,"persistent Back to Game remains available");
 }
 assertJournalView(await journalGeometry());
 assert.match(await toggle.innerText(),/BACK TO EQUIPMENT & INVENTORY/);
 const beforeInput=await page.evaluate(()=>({x:p1.x,y:p1.y,mana:p1.mana,mode}));
 await toggle.focus();await page.keyboard.press("Space");await page.waitForFunction(()=>document.getElementById("r492-quest-journal-body").hidden);
 assert.equal(await toggle.getAttribute("aria-expanded"),"false");
 const equipmentGeometry=await journalGeometry();
 assert.equal(equipmentGeometry.view,"inventory");assert.ok(equipmentGeometry.notice.visible&&equipmentGeometry.equipment.visible);
 assert.ok(equipmentGeometry.header.bottom<=equipmentGeometry.toggle.top+2&&equipmentGeometry.toggle.bottom<=equipmentGeometry.notice.top+2&&equipmentGeometry.notice.bottom<=equipmentGeometry.equipment.top+2,"header, journal toggle, notice and equipment occupy ordered distinct rows");
 if(!mobile)assert.ok(equipmentGeometry.equipment.height>100&&equipmentGeometry.footer.bottom<=equipmentGeometry.panel.bottom+2,"desktop inventory is not clipped by implicit rows");
 await page.keyboard.press("Space");await page.waitForFunction(()=>!document.getElementById("r492-quest-journal-body").hidden);
 assert.equal(await toggle.getAttribute("aria-expanded"),"true");
 assertJournalView(await journalGeometry());
 assert.equal(await j.getAttribute("role"),"region");assert.equal(await j.getAttribute("tabindex"),"0");
 await j.focus();
 if(await j.evaluate(e=>e.scrollHeight>e.clientHeight+2)){
   await page.keyboard.press("End");await page.waitForFunction(()=>document.getElementById("r492-quest-journal-body").scrollTop>0);
   await page.keyboard.press("Home");await page.waitForFunction(()=>document.getElementById("r492-quest-journal-body").scrollTop===0);
 }
 assert.deepEqual(await page.evaluate(()=>({x:p1.x,y:p1.y,mana:p1.mana,mode})),beforeInput,"journal keyboard controls do not move/fire");
 // Real R49 menu adapter, controlled Gamepad API samples. The journal
 // reader is focusable with vertical navigation and horizontal scrolling
 // cannot activate a background inventory action or gameplay attack.
 const padJournal=await page.evaluate(()=>{
   const api=window.CCGLostSizzlerV141R49GamepadInput,section=document.getElementById("r492-quest-journal"),button=section.querySelector("button"),body=section.querySelector("#r492-quest-journal-body");
   const pad={connected:true,axes:[0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
   let t=performance.now()+250;
   function step(indices=[]){pad.buttons.forEach((b,i)=>{b.pressed=indices.includes(i);b.value=b.pressed?1:0});api.processSnapshot(0,pad,t+=240)}
   const outside=document.createElement("button");outside.textContent="fixture outside inventory";outside.style.cssText="position:fixed;top:0;left:0";let outsideClicks=0;outside.onclick=()=>outsideClicks++;document.body.append(outside);outside.focus();
   try{
     step();step();step([0]);const focusedInside=document.getElementById("inventory-panel").contains(document.activeElement),expanded=!body.hidden;
     step();button.focus();step([13]);const focusedReader=document.activeElement===body;
     body.scrollTop=0;const max=Math.max(0,body.scrollHeight-body.clientHeight);
     step();step([15]);const right=body.scrollTop;
     step();step([14]);const left=body.scrollTop;
     const clicksBefore=api.state.menuClicks;step();step([0]);const noReaderAction=api.state.menuClicks===clicksBefore;
     step();
     return {outsideClicks,focusedInside,expanded,focusedReader,max,right,left,noReaderAction,mode,x:p1.x,y:p1.y,mana:p1.mana}
   }finally{outside.remove();body.scrollTop=0;button.focus({preventScroll:true})}
 });
 assert.equal(padJournal.outsideClicks,0);assert.equal(padJournal.focusedInside,true);assert.equal(padJournal.expanded,true);
 assert.equal(padJournal.focusedReader,true);assert.equal(padJournal.noReaderAction,true);
 if(padJournal.max>0)assert.ok(padJournal.right>padJournal.left,"horizontal navigation scrolls the focused journal");
 assert.deepEqual({x:padJournal.x,y:padJournal.y,mana:padJournal.mana,mode:padJournal.mode},beforeInput,"controller journal controls do not move/fire or close inventory");
 console.log("native scoped controller journal navigation and read-only focus PASS");

 const previewCosts=await page.evaluate(()=>{const body=document.getElementById("r492-quest-journal-body"),originalPlan=r418ContractPlan,originalReachable=r492ReachableRooms,originalHistory=r492JournalContracts,wasHidden=body.hidden;let previews=0,scans=0,historyReads=0;try{r418ContractPlan=(...args)=>{previews++;return originalPlan(...args)};r492ReachableRooms=(...args)=>{scans++;return originalReachable(...args)};r492JournalContracts=(...args)=>{historyReads++;return originalHistory(...args)};body.hidden=true;r492RenderQuestJournal();const closed={previews,scans,historyReads};body.hidden=false;r492RenderQuestJournal();return {closed,opened:{previews:previews-closed.previews,scans:scans-closed.scans,historyReads:historyReads-closed.historyReads}}}finally{r418ContractPlan=originalPlan;r492ReachableRooms=originalReachable;r492JournalContracts=originalHistory;body.hidden=wasHidden;r492RenderQuestJournal()}});
 assert.deepEqual(previewCosts.closed,{previews:0,scans:0,historyReads:0},"collapsed journal never computes offers or historical journal rows");assert.equal(previewCosts.opened.historyReads,1,"expanded journal constructs historical rows once");assert.ok(previewCosts.opened.previews>0);assert.equal(previewCosts.opened.scans,1,"expanded journal shares one fresh topology scan");
 assert.match(await j.innerText(),/SISTER ROWAN/i);assert.match(await j.innerText(),/No quests accepted/i);assert.match(await j.innerText(),/Available: Forgotten Blessings/i);
 assert.equal(await page.evaluate(()=>r492QuestNpcCue(run,host,host.r349Questgiver,"quest")),"!","authored shrine supplies the exact confirmed world cue");
 await page.evaluate(()=>toggleInventory());
 // The actual authored offer and departure path do not read campaign history.
 const practiceIsolation=await page.evaluate(()=>{
   const names=["r382ContractHistory","r383ResidentContracts","r492WithdrawnContracts","r349Contracts"];
   const descriptors=names.map(key=>[key,Object.getOwnPropertyDescriptor(run,key)]);
   const restore=()=>{for(const [key,desc] of descriptors){if(desc)Object.defineProperty(run,key,desc);else delete run[key]}};
   const forbid=key=>({configurable:true,get(){throw Error("practice read "+key)}});
   const target={npc:host.r349Questgiver,kind:"quest"},gold=run.gold;
   try{
     for(const key of names.slice(0,3))Object.defineProperty(run,key,forbid(key));
     const offer=r418ContractPlan(p1,target,{journal:true});
     Object.defineProperty(run,"r349Contracts",forbid("departure ledger"));r418RecordQuestDeparture(p1);
     Object.defineProperty(run,"r349Contracts",{configurable:true,writable:true,value:{[run.floor]:{stat:"generators",goal:1,claimed:false,title:"Foreign contract"}}});
     return {offer:offer?.action,rejected:r418ContractPlan(p1,target,{journal:true})===null,hud:trainingObjective(run,host,p1),goldStable:gold===run.gold};
   }finally{restore()}
 });
 assert.equal(practiceIsolation.offer,"accept");assert.equal(practiceIsolation.rejected,true);assert.match(practiceIsolation.hud,/restart this lesson/i);assert.equal(practiceIsolation.goldStable,true);
 // Native shrine refuses to consume an unaccepted training quest.
 await page.evaluate(()=>{const s=host.shrines[0];p1.x=p1.rx=s.x;p1.y=p1.ry=s.y;triggerShrine(p1)});
 assert.equal(await page.evaluate(()=>host.shrines[0].active),true);
 await page.evaluate(()=>{const n=host.r349Questgiver;p1.x=p1.rx=n.x-1;p1.y=p1.ry=n.y;r349QuestgiverInteraction(p1)});
 await assertSpeaker(page,"#r418-quest-dialogue","rowan");
 await page.getByRole("button",{name:"ACCEPT QUEST",exact:true}).click();
 j=await journal();assert.match(await j.innerText(),/marks at a questgiver’s feet/);assert.match(await j.innerText(),/Forgotten Blessings/i);assert.match(await j.innerText(),/IN PROGRESS/);assert.match(await j.innerText(),/0\/1/);assert.match(await j.innerText(),/1 target remaining/);assert.equal(await j.locator('[data-quest-status="active"]').filter({hasText:"Forgotten Blessings"}).count(),1);
 // Controlled missing-owner incident on the actual accepted contract.
 // The inventory pauses the game. No quest completion or reward is forged.
 const ownerBefore=await page.evaluate(()=>{const n=host.r349Questgiver,gold=run.gold,active=n.active;n.active=false;r492RenderQuestJournal();return {gold,active}});
 assert.equal(await j.locator('[data-quest-status="giver-missing"]').filter({hasText:"Forgotten Blessings"}).count(),1);
 assert.equal(await page.evaluate(()=>r492QuestNpcCue(run,host,host.r349Questgiver,"quest")),null,"inactive owner never emits a world cue");
 assert.match(await j.innerText(),/QUESTGIVER UNAVAILABLE/);
 assert.match(await j.innerText(),/Restart this practice lesson/);
 assert.equal(await j.locator("[data-orphan-withdraw]").count(),0,"authored training never offers withdrawal");
 assert.doesNotMatch(await j.innerText(),/QUEST COMPLETE — CLAIM REWARD/);
 assert.equal(await page.evaluate(()=>run.gold),ownerBefore.gold);
 await page.evaluate(active=>{host.r349Questgiver.active=active;r492RenderQuestJournal()},ownerBefore.active);
 assert.equal(await j.locator('[data-quest-status="active"]').filter({hasText:"Forgotten Blessings"}).count(),1);
 // Simulate loss of the exact authored shrine while inventory pauses the game.
 // Restore the original active state before ordinary lesson progression.
 const targetSnapshot=await page.evaluate(()=>{
   const shrine=host.shrines.find(s=>s.id===host.trainingFixture.shrineId);
   const original=shrine.active,ledger=JSON.stringify(run.r349Contracts),gold=run.gold,stats=run.stats.shrines;
   run.stats.shrines=stats+1;
   shrine.active=false;r492RenderQuestJournal();
   return {original,ledger,gold,stats,hud:trainingObjective(run,host,p1),action:r418ContractPlan(p1,{npc:host.r349Questgiver,kind:"quest"},{journal:true})?.action};
 });
 assert.equal(targetSnapshot.action,"unavailable");assert.match(targetSnapshot.hud,/Shrine unavailable/);
 const unavailablePractice=j.locator('[data-quest-status="unavailable"]').filter({hasText:"Forgotten Blessings"});
 assert.equal(await unavailablePractice.count(),1);
 assert.match(await unavailablePractice.innerText(),/Restart this practice lesson/);
 assert.match(await j.innerText(),/Practice target unavailable — restart this lesson/);
 assert.doesNotMatch(await unavailablePractice.innerText(),/withdraw|continue the campaign/i);
 assert.equal(await j.locator("[data-orphan-withdraw]").count(),0);
 assert.deepEqual(await page.evaluate(()=>({ledger:JSON.stringify(run.r349Contracts),gold:run.gold})),{ledger:targetSnapshot.ledger,gold:targetSnapshot.gold});
 await page.evaluate(({original,stats})=>{host.shrines.find(s=>s.id===host.trainingFixture.shrineId).active=original;run.stats.shrines=stats;r492RenderQuestJournal()},targetSnapshot);
 assert.equal(await j.locator('[data-quest-status="active"]').filter({hasText:"Forgotten Blessings"}).count(),1);
 await page.evaluate(()=>toggleInventory());
 // Existing map owner pauses the real training runtime and takes one
 // explored-only quest snapshot; it must clear on closing the map.
 const mapOpened=await page.evaluate(()=>{const owner=window.CCGLostSizzlerSoloFullMapV141;const expected=r492QuestMapMarkers(run,host,world,explored.get(p1.id)||new Set(),(target,reachable)=>r418ContractPlan(p1,target,{journal:true,reachable}));return {expected,opened:owner.open(),actual:owner.state.questMarkers,mode}});
 assert.equal(mapOpened.opened,true);assert.equal(mapOpened.mode,"fullmap");assert.deepEqual(mapOpened.actual,mapOpened.expected);
 await page.waitForSelector("#ccg-solo-full-map:not(.hidden)");
 for(const kind of ["target","reward","offer"]){const present=mapOpened.actual.some(m=>m.kind===kind||kind==="target"&&m.kind==="target-room");assert.equal(await page.locator('[data-quest-map-kind="'+kind+'"]').isVisible(),present,kind+" legend follows actual marker types")}
 assert.match(await page.locator("#ccg-solo-full-map-canvas").getAttribute("aria-label"),/Full explored dungeon map/);
 await page.locator("#ccg-solo-full-map-close").click();
 assert.deepEqual(await page.evaluate(()=>({mode,markers:window.CCGLostSizzlerSoloFullMapV141.state.questMarkers})),{mode:"playing",markers:[]});
 await page.evaluate(()=>{const s=host.shrines[0];p1.x=p1.rx=s.x;p1.y=p1.ry=s.y;triggerShrine(p1);sync()});
 assert.equal(await page.evaluate(()=>run.r349Contracts[String(run.floor)].r492PracticeActivated),true);
 assert.equal(await page.evaluate(()=>r492QuestNpcCue(run,host,host.r349Questgiver,"quest")),"?","earned reward cue belongs to original giver");
 await page.waitForSelector("#r492-quest-complete");const banner=page.locator("#r492-quest-complete");
 assert.match(await banner.innerText(),/QUEST COMPLETE/);assert.ok(parseFloat(await banner.locator("strong").evaluate(e=>getComputedStyle(e).fontSize))>=26);
 await page.evaluate(()=>{sync();sync()});assert.equal(await banner.locator(".r492-quest-complete-copy>div").filter({hasText:"Forgotten Blessings"}).count(),1);
 j=await journal();assert.match(await j.innerText(),/QUEST COMPLETE — CLAIM REWARD/);assert.doesNotMatch(await j.locator('[data-quest-status="ready"]').filter({hasText:"Forgotten Blessings"}).innerText(),/target remaining/);assert.match(await j.innerText(),/1\/1/);assert.match(await j.innerText(),/3 Gold/);assert.equal(await j.locator('[data-quest-status="ready"]').filter({hasText:"Forgotten Blessings"}).count(),1);assert.match(await j.innerText(),/before leaving the floor/i);
 // Older authored records lack a saved giver binding. The lesson fixture
 // still owns the claim; replacing its NPC must not lose earned progress.
 const oldOwner=await page.evaluate(()=>{
   const n=host.r349Questgiver,id=n.id,q=run.r349Contracts[String(run.floor)],binding=q.r492Giver,gold=run.gold;
   try{
     delete q.r492Giver;n.id=id+"-legacy-replacement";
     const row={floor:run.floor,key:String(run.floor),quest:q,kind:"Questgiver"};
     const state=r492JournalEntryState(run,host,world,row);
     const pins=r492QuestMapMarkers(run,host,world,explored.get(p1.id)||new Set());
     return {state:state.status,progress:state.progress,hint:state.hint,rewardPins:pins.filter(x=>x.kind==="reward").length,goldStable:gold===run.gold};
   }finally{n.id=id;q.r492Giver=binding}
 });
 assert.equal(oldOwner.state,"giver-missing");assert.equal(oldOwner.progress,1);assert.match(oldOwner.hint,/restart this practice lesson/i);assert.equal(oldOwner.rewardPins,0);assert.equal(oldOwner.goldStable,true);
 // Even with an earned reward, a substituted NPC cannot open a claim.
 // Restore the exact owner synchronously, before any subsequent gameplay tick.
 await page.evaluate(()=>toggleInventory());await page.waitForTimeout(500);
 const wrongOwner=await page.evaluate(()=>{const n=host.r349Questgiver,id=n.id,gold=run.gold;p1.x=p1.rx=n.x-1;p1.y=p1.ry=n.y;try{n.id=id+"-wrong-owner";return {cue:r492QuestNpcCue(run,host,n,"quest"),opened:r349QuestgiverInteraction(p1),before:gold,after:run.gold,dialogue:Boolean(r418Dialogue)}}finally{n.id=id}});
 assert.deepEqual(wrongOwner,{cue:null,opened:false,before:wrongOwner.before,after:wrongOwner.before,dialogue:false});
 await page.evaluate(()=>{const n=host.r349Questgiver;p1.x=p1.rx=n.x-1;p1.y=p1.ry=n.y;r349QuestgiverInteraction(p1)});
 await page.getByRole("button",{name:"CLAIM REWARD",exact:true}).click();
 await page.waitForFunction(()=>mode==="menu",null,{timeout:10000});
 // A new run on the same floor must not inherit the completed journal.
 await launchQuestPractice(page);
 await page.click("#r491-training-dialogue button");
 await page.evaluate(()=>toggleInventory());await page.waitForSelector("#inventory-panel:not(.hidden)");
 assert.equal(await toggle.getAttribute("aria-expanded"),"false");
 assert.equal(await j.innerHTML(),"");
 await toggle.click();assert.match(await j.innerText(),/No quests accepted/i);
 assert.doesNotMatch(await j.innerText(),/QUEST COMPLETE — CLAIM REWARD/);
 // Controlled progression to a generated campaign floor. No objective,
 // reward or ledger is forged; an actual eligible offer must be accepted.
 await page.evaluate(()=>quitToMenu());
 // Individual practice does not complete onboarding. Explicitly model an
 // already-onboarded campaign player, without granting course completion.
 const campaignLaunch=await page.evaluate(()=>{
   const api=window.CCGLostSizzlerOnboardingV120,seenBefore=api.isTutorialSeen(),completeBefore=api.isTutorialComplete();
   localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");
   const started=beginRun({seed:"r491-orphan-journal-native"});
   return {started,seenBefore,completeBefore,completeAfter:api.isTutorialComplete(),mode,seed:run?.seed,sandbox:Boolean(run?.tutorialSandbox)};
 });
 assert.deepEqual(campaignLaunch,{started:true,seenBefore:false,completeBefore:false,completeAfter:false,mode:"playing",seed:"r491-orphan-journal-native",sandbox:false},"practice must not complete onboarding; the seeded campaign must really start");
 // Desktop and portrait both use the actual mission node. A campaign with
 // accidentally retained lesson metadata must never show a training error
 // or an available restart-practice action.
 const missionIsolation=await page.evaluate(()=>{
   sync();const normal=UI.mission.textContent,authored=world.r413Training===true;
   const snapshot={floor:run.floor,score,gold:run.gold,health:p1.health},lessonKeys=["tutorialSandbox","trainingChamber"],old=lessonKeys.map(key=>[key,Object.getOwnPropertyDescriptor(run,key)]);
   try{
     UI.mission.textContent="TRAINING UNAVAILABLE · Return to menu to retry";sync();const recovered=UI.mission.textContent;
     run.tutorialSandbox=true;run.trainingChamber="combat-basics";sync();
     const stale=UI.mission.textContent,restart=document.getElementById("training-restart-btn"),restartHidden=!restart||restart.classList.contains("hidden")&&restart.disabled;
     return {normal,recovered,stale,authored,restartHidden,unchanged:JSON.stringify(snapshot)===JSON.stringify({floor:run.floor,score,gold:run.gold,health:p1.health})};
   }finally{for(const [key,descriptor] of old){if(descriptor)Object.defineProperty(run,key,descriptor);else delete run[key]}sync()}
 });
 assert.equal(missionIsolation.authored,false);assert.ok(missionIsolation.normal);assert.doesNotMatch(missionIsolation.normal,/TRAINING|PRACTICE/i);
 assert.equal(missionIsolation.recovered,missionIsolation.normal);assert.doesNotMatch(missionIsolation.stale,/TRAINING|PRACTICE/i);
 assert.equal(missionIsolation.stale,missionIsolation.normal,"stale metadata retains the exact current campaign objective");
 assert.equal(missionIsolation.restartHidden,true);assert.equal(missionIsolation.unchanged,true);
 console.log("native campaign/training mission and practice-action isolation PASS");
 const campaignSearch=await page.evaluate(()=>{
   const trace=[];
   for(let floor=2;floor<=5;floor++){
     run.floor=floor;run.modifier=PGR.chooseFloorModifier(run);
     startWorld(PGR.floorSeed(run),false,true,false);
     const npc=host.r349Questgiver;if(!npc){trace.push({floor,reason:"missing giver"});continue;}
     const cell=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:npc.x+dx,y:npc.y+dy})).find(q=>W.playerWalkable(world.map,q.x,q.y,host));
     if(!cell){trace.push({floor,reason:"no walkable approach",npc:npc.id});continue;}
     p1.x=p1.rx=cell.x;p1.y=p1.ry=cell.y;
     const plan=r418ContractPlan(p1,{npc,kind:"quest"});
     if(plan?.action!=="accept"||!r349QuestgiverInteraction(p1)){trace.push({floor,reason:"no accepted offer or dialogue",action:plan?.action,npc:npc.id,mode});continue;}
     const item=r419RewardItem(plan.quest);
     const copy=document.querySelector("#r418-quest-dialogue .shop-wallet").textContent;
     return {tier:item?.gearTier,legacy:item?.rarity,copy,offer:{floor,title:plan.quest.title,stat:plan.quest.stat,gold:run.gold,cue:r492QuestNpcCue(run,host,npc,"quest")},trace};
   }
   return {offer:null,trace};
 });
 const campaignOffer=campaignSearch.offer;
 assert.ok(campaignOffer,"generated campaign must offer an eligible actual quest: "+JSON.stringify(campaignSearch.trace));
 if(campaignSearch.tier){
   assert.ok(campaignSearch.copy.includes(" · "+campaignSearch.tier+" · "));
   if(campaignSearch.tier!==campaignSearch.legacy)assert.ok(!campaignSearch.copy.includes(" · "+campaignSearch.legacy+" · "));
 }
 assert.equal(campaignOffer.cue,"i","world proximity prompts conversation; the map/journal provide precise offer eligibility");
 await page.getByRole("button",{name:"ACCEPT QUEST",exact:true}).click();
 j=await journal();
 const campaignCard=j.locator('[data-quest-status="active"]').filter({hasText:campaignOffer.title});
 await campaignCard.waitFor();
 // A discovered NPC is listed, but a deliberately concealed tile cannot
 // expose its directory location or remove the existing accepted ledger.
 const giverId=await page.evaluate(()=>{reveal(p1);markRoomVisit(p1);r492RenderQuestJournal();return String(host.r349Questgiver.id)});
 const directoryHasGiver=()=>j.locator("[data-quest-giver-id]").evaluateAll((rows,id)=>rows.some(row=>row.dataset.questGiverId===id),giverId);
 assert.equal(await directoryHasGiver(),true);
 // A replacement retains its own directory identity, without claiming the
 // original NPC's ledger or advertising a quest offer. Restore immediately.
 const ownerSwap=await page.evaluate(()=>{
   const npc=host.r349Questgiver,id=npc.id,gold=run.gold,current=run.r349Contracts[String(run.floor)];npc.id=id+"-replacement";
   try{
     r492RenderQuestJournal();
     const row=[...document.querySelectorAll("[data-quest-giver-id]")].find(e=>e.dataset.questGiverId===npc.id);
     return {text:row?.textContent,ledgerSame:current===run.r349Contracts[String(run.floor)],goldStable:gold===run.gold,cue:r492QuestNpcCue(run,host,npc,"quest")};
   }finally{npc.id=id;r492RenderQuestJournal()}
 });
 assert.match(ownerSwap.text,/different questgiver/);assert.equal(ownerSwap.ledgerSame,true);assert.equal(ownerSwap.goldStable,true);assert.equal(ownerSwap.cue,null);
 await page.evaluate(()=>{const n=host.r349Questgiver;explored.get(p1.id).delete(n.x+","+n.y);r492RenderQuestJournal()});
 assert.equal(await directoryHasGiver(),false,"journal cannot disclose a concealed giver tile");
 assert.equal(await campaignCard.count(),1,"concealment never removes accepted quest history");
 await page.evaluate(()=>{reveal(p1);r492RenderQuestJournal()});
 assert.equal(await directoryHasGiver(),true);
 const snapshot=await page.evaluate(()=>{
   const npc=host.r349Questgiver,active=npc.active;
   npc.active=false;r492RenderQuestJournal();
   return {active,gold:run.gold,inventory:JSON.stringify(p1.inventory),revision:host.revision};
 });
 const missing=j.locator('[data-quest-status="giver-missing"]').filter({hasText:campaignOffer.title});
 const withdraw=missing.getByRole("button",{name:"Withdraw quest (no reward)"});
 await withdraw.waitFor();
 // Recovery after render must invalidate the captured withdrawal action.
 await page.evaluate(active=>{host.r349Questgiver.active=active},snapshot.active);
 await withdraw.click();
 assert.equal(await campaignCard.count(),1,"recovered giver cannot lose the contract");
 assert.equal(await page.evaluate(()=>host.revision),snapshot.revision);
 await page.evaluate(()=>{host.r349Questgiver.active=false;r492RenderQuestJournal()});
 await withdraw.focus();await page.keyboard.press("Space");
 const archived=j.locator('[data-quest-status="withdrawn"]').filter({hasText:campaignOffer.title});
 await archived.waitFor();
 assert.match(await archived.innerText(),/No reward earned/);
 assert.deepEqual(await page.evaluate(()=>({gold:run.gold,inventory:JSON.stringify(p1.inventory),active:run.r349Contracts?.[String(run.floor)]??null,archive:run.r492WithdrawnContracts?.[String(run.floor)]?.length,mode,focus:document.activeElement?.id})),{gold:snapshot.gold,inventory:snapshot.inventory,active:null,archive:1,mode:"inventory",focus:"r492-quest-journal-body"});
 await page.evaluate(()=>{host.r349Questgiver.active=true;r492RenderQuestJournal()});
 const next=await page.evaluate(()=>{const plan=r418ContractPlan(p1,{npc:host.r349Questgiver,kind:"quest"},{journal:true});return {action:plan?.action,stat:plan?.quest?.stat}});
 assert.notEqual(next?.stat,campaignOffer.stat,"withdrawn quest cannot be reissued");
 console.log("native generated campaign missing-owner recovery, stale click, keyboard withdrawal, no reward, archive and replacement guard PASS");

 // R492 actual installed startWorld owner, including later zone decorators.
 // Controlled contact is not a natural movement or full campaign playthrough.
 assert.equal(await page.evaluate(()=>{quitToMenu();return beginRun({seed:"R492-installed-gallery-browser"})}),true);
 const galleryResults=await page.evaluate(()=>{
   const result=[];
   for(const [floor,type] of [[12,"aegisLattice"],[13,"echoSeal"],[14,"flameJet"],[15,"gloomPrism"]]){
     run.floor=floor;run.modifier=PGR.chooseFloorModifier(run);
     startWorld(PGR.floorSeed(run),false,true,false);
     const h=host.hazardRooms.find(q=>q.type===type);
     if(!h){result.push({floor,type,missing:true});continue}
     const forbidden=SYS.lootForbiddenCells(host);
     const row={floor,type,cells:h.cells.length,legal:h.cells.every(q=>world.map[q.y]?.[q.x]===0&&W.roomAt(world,q.x,q.y)===h.roomId&&!SYS.inSanctuary(world,q.x,q.y)&&forbidden.has(q.x+","+q.y))};
     if(type==="aegisLattice"||type==="gloomPrism"){
       let contact=null;
       for(let t=0;t<h.period*2&&!contact;t+=10)for(const cell of h.cells){
         if(SYS.hazardCellState(h,cell.x,cell.y,t).active){contact={cell,t};break}
       }
       if(contact){
         p1.x=p1.rx=contact.cell.x;p1.y=p1.ry=contact.cell.y;
         p1.armor=5;p1.torchMs=20000;host.floorElapsed=contact.t;
         const health=p1.health,gear=JSON.stringify(p1.wearables),items=JSON.stringify(p1.inventory);
         updateDedicatedHazards(16);
         const first=[p1.armor,p1.torchMs];
         updateDedicatedHazards(16);
         row.contact={first,repeat:[p1.armor,p1.torchMs],healthStable:p1.health===health,gearStable:JSON.stringify(p1.wearables)===gear,itemsStable:JSON.stringify(p1.inventory)===items};
       }
     }
     result.push(row);
   }
   return result;
 });
 assert.equal(galleryResults.length,4);
 for(const row of galleryResults){
   assert.ok(!row.missing&&row.cells>0&&row.legal,"installed gallery placement "+JSON.stringify(row));
   if(row.type==="aegisLattice"||row.type==="gloomPrism"){
     const expected=row.type==="aegisLattice"?[3,20000]:[5,12000];
     assert.deepEqual(row.contact?.first,expected,row.type+" real contact");
     assert.deepEqual(row.contact?.repeat,expected,row.type+" no duplicate drain");
     assert.ok(row.contact.healthStable&&row.contact.gearStable&&row.contact.itemsStable,row.type+" protection invariants");
   }
 }
 console.log("R492 native installed late-floor gallery generation and controlled actual resource-contact regression PASS",galleryResults);

 assert.deepEqual(errors,[]);console.log("native quest journal, NPC directory, pre-accept shrine guard, progress, large single completion banner, reward and automatic menu return PASS");
 // Exercise the guided (two-button) opening and the longest authored lesson
 // in fresh touch contexts at narrow, typical and wide/landscape sizes.
 if(mobile){
   await page.evaluate(()=>quitToMenu());
   for(const viewport of [{width:320,height:568},{width:360,height:640},{width:390,height:844},{width:412,height:915},{width:844,height:390}]){
     const device=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:1});
     const screen=await device.newPage(),deviceErrors=[];
     screen.on("pageerror",e=>deviceErrors.push(String(e.stack||e)));
     await device.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
     try{
       await screen.goto(origin+"/arcade/c64-dungeon-carnage/",{waitUntil:"domcontentloaded"});
       await screen.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(document.getElementById("training-combat-btn")),null,{timeout:90000});
       await screen.locator("#touch-landscape-tip").waitFor({state:"attached"});
       assert.equal(await screen.locator("#touch-landscape-tip").isVisible(),viewport.height>viewport.width);
       await screen.locator("#tutorial-zone-btn").click();
       await screen.waitForSelector("#r491-training-dialogue");
       assert.equal(await screen.locator("#r491-course-skip").isVisible(),true);
       await assertBriefingTypography(screen,true);
       await screen.getByRole("button",{name:"Begin practice",exact:true}).click();
       await screen.waitForFunction(()=>mode==="playing");
       await screen.evaluate(()=>quitToMenu());
       const longest=await screen.evaluate(()=>Array.from(R491_TRAINING_ORDER).filter(id=>id!=="combat-basics").sort((a,b)=>trainingChamberPlan(b).copy.length-trainingChamberPlan(a).copy.length)[0]);
       assert.equal(await screen.evaluate(id=>startTrainingChamber(id),longest),true);
       await assertBriefingTypography(screen,true);
       await screen.getByRole("button",{name:"Begin practice",exact:true}).click();
       await screen.waitForFunction(()=>mode==="playing");
       if(viewport.width>viewport.height||viewport.width===320){
         await checkTouchWardBreak(screen);
         if(viewport.width===844)await checkTorchSight(screen);
         await checkCampaignPortal(screen,viewport.width===320);
       }
       assert.deepEqual(deviceErrors,[]);
     }finally{await device.close()}
   }
 }
}finally{await context.close();await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
