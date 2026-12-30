import {crossDoor} from "./helpers/course-door.mjs";
// R491 assisted native course qualification: use real objective, damage, inventory,
// puzzle, cache and exit owners; controlled player repositioning and simulated ticks.
// Never set an objective, lesson completion, course index or reward flag directly.
// R504: objectives remain assisted, but every intermediate exit is traversed
// using legal cardinal movement and a real keyboard-controlled final crossing.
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
await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
try{
 await page.goto(origin+"/arcade/lost-sizzler/",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(document.getElementById("training-combat-btn")),null,{timeout:90000});

 const order=await page.evaluate(()=>Array.from(R491_TRAINING_ORDER));assert.equal(order.length,21);
 await page.click("#tutorial-zone-btn");
 for(const [index,id] of order.entries()){
     const expectsDialogue=index===0||id==="equipment-basics";
     await page.waitForFunction(({id,expectsDialogue})=>run?.trainingChamber===id&&mode===(expectsDialogue?"questdialogue":"playing"),{id,expectsDialogue},{timeout:20000});
     assert.equal(await page.evaluate(()=>r491Course?.index),index,id+" course index");
     if(index>0)assert.ok(await page.evaluate(()=>Boolean(world.r504CourseArrival&&host.doors.some(d=>d.id==="training-course-arrival"&&d.open&&!d.locked))),id+" aligned arrival");
     assert.equal(await page.evaluate(()=>Boolean(host.r504CourseExit)),false,id+" premature exit");
     if(expectsDialogue){await page.waitForSelector("#r491-training-dialogue");await page.click("#r491-training-dialogue button")}
     if(id==="count-loadula")assert.deepEqual(await page.evaluate(()=>[C.stalker.name,trainingChamberPlan("count-loadula").title]),["Count Veyr","COUNT VEYR TRAINING"]);
     if(id==="death-stalker"||id==="count-loadula")assert.ok(await page.evaluate(()=>p1.firearmUnlocked===true&&p1.weapon?.id==="pulse"&&p1.mana>0&&PGR.inventoryKindCount(p1,"banishment")===1),id+" initial ranged loadout");
     const results=await page.evaluate(id=>{
       const f=host.trainingFixture;
       const go=q=>{if(!q||world.map[q.y]?.[q.x]!==0)throw Error("invalid assisted position "+JSON.stringify(q));p1.x=p1.rx=q.x;p1.y=p1.ry=q.y;};
       const adjacent=q=>[[1,0],[-1,0],[0,1],[0,-1]].map(([x,y])=>({x:q.x+x,y:q.y+y})).find(t=>W.playerWalkable(world.map,t.x,t.y,host));
       const pickup=i=>{if(!i?.active)return;go(i);if(applyItem(i,p1)!==false){i.active=false;noteTrainingPickup(run,host,i,p1)}};
       const kill=e=>{if(!e)return;for(let i=0;i<8&&e.alive;i++)damageEnemy(e,Math.max(1,e.hp),"physical",p1)};
       const hazardSafe=q=>{const hazard=host.hazardRooms.find(h=>h.id===f.hazardId);for(let i=0;i<150&&SYS.hazardCellState(hazard,q.x,q.y,host.floorElapsed).active;i++)updateAlert(100);go(q);sync()};
       go(f.spawn);
       if(id==="combat-basics"){const room=world.rooms[f.roomId];go({x:room.x+2,y:room.y+2});sync();kill(host.enemies.find(e=>e.id===f.enemyId));for(const i of host.items.filter(i=>f.itemIds.includes(i.id)))pickup(i);fire1=0;executeAuthoritativeFire(p1,{x:1,y:0},"native-assisted");}
       else if(id==="equipment-basics")return {ui:"equipment"};
       else if(id==="merchant-basics"){openShop(host.shops[0],p1);return {ui:"merchant"}}
       else if(id==="trap-basics"||id==="crossbow-basics"){for(const q of f.crossings||[f.crossing])hazardSafe(q);for(const i of host.items.filter(i=>f.itemIds.includes(i.id)))pickup(i)}
       else if(id==="boulder-basics"){const b=host.boulderTrap;go(b.start);triggerBoulder(p1);if(!b.triggered)throw Error("boulder did not trigger in lane");go(f.escape);for(let i=0;i<30&&b.active;i++)updateBoulder(500)}
       else if(id==="wind-basics"){go(host.spiderNest.corridorCells[0]);triggerHauntedCorridor(p1);for(const i of host.items.filter(i=>f.itemIds.includes(i.id)))pickup(i)}
       else if(id==="memory-basics"){const z=host.memoryPuzzle;go(z.activator);triggerMemoryPuzzle(p1,true);updateMemoryPuzzle(z.sequence.length*760+500);for(const n of z.sequence){go(z.activator);updateMemoryPuzzle(1);go(z.tiles.find(t=>t.index===n));triggerMemoryPuzzle(p1,true)}}
       else if(id==="torch-basics"){const z=host.sequenceTorchPuzzle;for(const dir of z.sequence){go(z.torches.find(t=>t.dir===dir));triggerSequenceTorch(p1,true)}}
       else if(id==="bridge-basics"){const b=host.weightBridge;dropInventorySlot(p1,PGR.firstInventory(p1,"potion"));const tiles=b.bridgeTiles.slice().sort((a,b)=>a.x-b.x);for(const t of tiles){if(weightBridgeBlocks(p1,t.x,t.y))throw Error("bridge blocked");go(t);triggerWeightBridge(p1)}go(f.landing);triggerWeightBridge(p1);const sw=host.switches.find(s=>s.bridgeId===b.id||s.id===b.switchId)||host.switches[0];activateSwitch(sw,p1,true);kill(host.enemies.find(e=>e.id===b.thiefId));for(const i of host.items.filter(i=>i.active&&i.carriedItem?.kind==="potion"))pickup(i)}
       else if(id==="quest-basics"){const npc=host.r349Questgiver;go(adjacent(npc));r349QuestgiverInteraction(p1);return{ui:"quest"}}
       else if(id==="secret-basics"){const d=host.doors.find(d=>d.id===f.doorId);go(adjacent(d));tryDoor(p1,d.x,d.y);return{ui:"secret"}}
       else if(id==="sanctuary-basics"){go(f.target);usePotion(p1)}
       else if(id==="rescue-basics"){
         const r=host.rescue;if(f.route.length<13)throw Error("escort route too short");go(f.spawn);triggerRescue(p1);if(!r.following)throw Error("scout did not join");
         for(const q of f.route.slice(0,-2).reverse()){movePlayer(p1,q.x-p1.x,q.y-p1.y);if(p1.x!==q.x||p1.y!==q.y)throw Error("escort route blocked");updateRescue()}
         const refuge=world.rooms.find(r=>r.sanctuary),dest={x:refuge.x+3,y:refuge.y+3};
         // Move deeper into the refuge so the following Scout can itself cross the boundary.
         for(let i=0;i<30&&(p1.x!==dest.x||p1.y!==dest.y);i++){const next=SYS.pathStep(world,host,p1,dest,true);if(!next)throw Error("refuge path blocked");movePlayer(p1,next.x-p1.x,next.y-p1.y);updateRescue()}
         for(let i=0;i<50&&!r.rescued;i++)updateRescue();
         if(!r.rescued||!SYS.inSanctuary(world,r.x,r.y))throw Error("scout did not reach sanctuary");
       }
       else if(id==="recovery-basics"){go(f.target);for(let i=0;i<80&&mode==="playing";i++){updateAlert(100);updateDedicatedHazards(100)}return{ui:"recovery",fixture:f,mode}}
       else if(id==="alchemy-basics"){
         if(p1.banishmentEssence!==0||host.shrines.length!==f.essenceCost)throw Error("Earn practice Essence from empty");
         for(const shrine of host.shrines){go(shrine);triggerShrine(p1)}
         return {ui:"alchemy"};
       }
       else if(id==="death-stalker"||id==="count-loadula"){let e=id==="count-loadula"?host.stalker:host.enemies.find(e=>e.id===f.wardenId);go(adjacent(e));activateBanishment(p1);if(id==="death-stalker")kill(e);else{
         const dir={x:e.x-p1.x,y:e.y-p1.y},before=e.hp;
         if(!e.v142WardBroken||!window.CCGLostSizzlerMeleeAmmoV125.meleeAttack(p1,dir)||e.hp>=before)throw Error("Count failed to take a direct sword hit");
         const hp=e.hp;fire1=0;
         if(!(e.stunMs>0)||!firePlayer(p1,dir))throw Error("Expected a shot during movement stun");
         stepProjectiles();
         if(e.hp>=hp||bullets.some(b=>b.owner===p1.id&&b.ttl>0))throw Error("Count missed a point-blank shot during stun");
         for(let i=0;i<8&&e.awake;i++)hitStalker({x:e.x,y:e.y,power:e.hp,owner:p1.id});
       }}
       else if(id==="guardian-basics"){if(host.guardian.maxHp!==8)throw Error("Unexpected practice HP "+host.guardian.maxHp);kill(host.guardian)}
       else if(id==="exit-basics"){if(host.guardian.maxHp!==6)throw Error("Unexpected exit HP "+host.guardian.maxHp);kill(host.guardian);updateFloorObjective();go(world.exit);floorComplete("test")}
       else if(id==="sigil-basics"){triggerSigilRoom(p1);for(const e of host.enemies.filter(e=>e.sigilDefender))kill(e);updateFloorObjective();const item=host.items.find(i=>i.kind==="exitSigil"&&i.active);if(item)pickup(item);updateFloorObjective();go(world.exit);floorComplete("test")}
       sync();return{fixture:f,mode}
     },id);
     if(results.ui==="equipment"){
       await page.locator(".r493-equipment-coach .r493-practice-next").click();
       await page.waitForFunction(()=>host?.trainingFixture?.complete&&Boolean(host.r504CourseExit),null,{timeout:20000});
     }else if(results.ui==="merchant"){
       await page.locator('[data-merchant-tab="sell"]').click();await page.locator('.r345-sell-action').first().click();
       await page.evaluate(()=>{buyShopItem("potion");buyShopItem("magicSack");closeShop()});
     }else if(results.ui==="quest"){
       await page.evaluate(()=>r418Dialogue.buttons[0].click());
       await page.waitForTimeout(650);await page.evaluate(()=>{const s=host.shrines.find(s=>s.id===host.trainingFixture.shrineId);p1.x=p1.rx=s.x;p1.y=p1.ry=s.y;triggerShrine(p1);const n=host.r349Questgiver;p1.x=p1.rx=n.x-1;p1.y=p1.ry=n.y;r349QuestgiverInteraction(p1);r418Dialogue.buttons[0].click();sync()});
     }else if(results.ui==="alchemy"){
       await page.waitForFunction(()=>p1.banishmentEssence===host.trainingFixture.essenceCost,null,{timeout:5000});
       await page.evaluate(()=>{openShop(host.shops[0],p1);buyShopItem("banishment");closeShop()});
     }else if(results.ui==="secret"){
       await page.waitForTimeout(1600);await page.evaluate(()=>{requestAnimationFrame(()=>{});updateDoors();const c=host.chests.find(c=>c.id===host.trainingFixture.chestId);const key=host.items.find(i=>i.id===host.trainingFixture.bronzeId);
         if(!c.locked||!key?.active||p1.bronzeKeys)throw Error("missing locked training chest");
         p1.x=p1.rx=c.x-1;p1.y=p1.ry=c.y;tryChest(p1,c.x,c.y);
         if(!c.locked||c.opened)throw Error("opened without key");
         p1.x=p1.rx=key.x;p1.y=p1.ry=key.y;requestCollect(key,p1);
         if(p1.bronzeKeys!==1)throw Error("key unavailable");
         p1.x=p1.rx=c.x-1;tryChest(p1,c.x,c.y);
         if(p1.bronzeKeys!==0||c.locked)throw Error("key was not spent exactly once");sync()});
     }else if(results.ui==="recovery"){await page.waitForFunction(()=>mode==="respawning",null,{timeout:10000});await page.evaluate(()=>finishPendingDeathRespawn({playerId:"P1"}));await page.evaluate(()=>{const cache=host.deathCaches.find(c=>c.id===host.trainingFixture.cacheId);p1.x=p1.rx=cache.x;p1.y=p1.ry=cache.y;triggerDeathCache(p1);sync()})}
     if(await page.evaluate(()=>mode==="levelup"))await page.click("#level-up-later");
     await page.evaluate(()=>sync());
     const final=await page.evaluate(()=>({id:run?.trainingChamber,mode,fixture:host?.trainingFixture,mission:UI.mission.textContent}));
     assert.ok(final.fixture?.complete||final.mode==="menu",JSON.stringify(final));
     console.log("ASSISTED NATIVE OBJECTIVE PASS",id);
     if(index+1<order.length){
       await page.waitForFunction(()=>mode==="playing"&&Boolean(host?.r504CourseExit),null,{timeout:20000});
       // A completed objective must not advance by timer or menu reset.
       await page.waitForTimeout(1900);
       assert.equal(await page.evaluate(()=>run?.trainingChamber),id,id+" waits for physical crossing");
       assert.ok(await page.evaluate(()=>host.r504CourseExit?.r505Path?.length>=2),id+" has a visible arrow route");
       await crossDoor(page,order[index+1],index+1);
       console.log("NATIVE KEYBOARD THRESHOLD PASS",id,"->",order[index+1]);
     }
     else await page.waitForFunction(()=>mode==="menu"&&!run&&Boolean(document.getElementById("ccg-tutorial-complete-banner")),null,{timeout:20000});
 }
 assert.equal(await page.evaluate(()=>localStorage.getItem("ccg-lost-sizzler-tutorial-complete-v1")),"true");
 const unlocked=await page.evaluate(()=>Object.keys(window.CCGLostSizzlerAchievementsV129.state.earned));
 assert.deepEqual(unlocked,["LS_TUTORIAL_GRADUATE"],"Graduation must unlock once and practice must not unlock campaign badges");
 assert.deepEqual(errors,[]);console.log("ASSISTED NATIVE GUIDED COURSE 21/21 PASS; 20 physical keyboard thresholds; complete banner and first-run completion flag verified; zero page errors");
}finally{await context.close();await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
