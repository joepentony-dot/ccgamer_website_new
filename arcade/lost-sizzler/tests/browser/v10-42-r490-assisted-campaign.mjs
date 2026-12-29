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
// Continuous local campaign owner acceptance. Deliberate test assistance:
 // reposition only the player on validated cells; damage through real combat owner;
 // accelerate timed owners, open ordinary unlocked doors through real door owner.
 // Does NOT claim natural route completion or normal difficulty balance.
const rows=[],seed=process.env.CCG_CAMPAIGN_SEED||"R490-native-all-floors-desktop";
const context=await browser.newContext({viewport:{width:1560,height:800}});
try{
 await context.route("https://*.supabase.co/**",r=>r.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
 await context.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
 const page=await context.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e.stack||e)));
 await page.goto(origin+"/arcade/lost-sizzler/",{waitUntil:"domcontentloaded"});
 await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&window.CCGLostSizzlerV142Bootstrap?.ready,null,{timeout:90000});
 await page.locator("#solo-btn").click({noWaitAfter:true});
 await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&document.body.dataset.tutorialActive!=="true",null,{timeout:20000});
 assert.equal(await page.evaluate(s=>Boolean(beginRun({seed:s})),seed),true);
 for(let floor=1;floor<=15;floor++){
  await page.waitForFunction(f=>run?.floor===f&&Boolean(host&&world&&p1),floor,{timeout:20000});
  await page.waitForTimeout(230);
  const row=await page.evaluate(async floor=>{
   const require=(condition,message)=>{if(!condition)throw Error("F"+floor+": "+message)};
   const wait=ms=>new Promise(r=>setTimeout(r,ms));
   const dirs=[[1,0],[-1,0],[0,1],[0,-1]],d=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
   const closeModal=()=>{for(let n=0;n<100;n++){
    if(mode==="dossier")hideNamedDossier();else if(mode==="saveprompt")closeSavePrompt();else if(mode==="levelup"){const b=UI.levelChoices.querySelector("button");require(b,"level choice missing");b.click()}else break;
   }require(mode==="playing","unexpected mode "+mode)};
   closeModal();const originalSeed=run.seed,entry={x:p1.x,y:p1.y},startKeys=[...(run.v142ClaimedDomains||[])];
   const checks=[],assist={positions:0,damageCalls:0,timedMs:0,openedDoors:0};
   const walk=q=>q&&world.map[q.y]?.[q.x]===0&&r417PlayerWalkable(world.map,q.x,q.y,host)&&!W.doorAt(host,q.x,q.y)&&!W.generatorAt(host,q.x,q.y)&&!r417NpcAt(host,q.x,q.y)&&!(host.enemies||[]).some(e=>e.alive&&e.x===q.x&&e.y===q.y)&&!W.chestAt(host,q.x,q.y);
   const around=q=>dirs.map(([dx,dy])=>({x:q.x+dx,y:q.y+dy})).filter(walk);
   const roomCell=(id)=>{const r=world.rooms[id];require(r,"missing room "+id);const qs=[];for(let y=r.y+1;y<r.y+r.h;y++)for(let x=r.x+1;x<r.x+r.w;x++)if(walk({x,y}))qs.push({x,y});const c={x:Math.floor(r.x+r.w/2),y:Math.floor(r.y+r.h/2)};return qs.sort((a,b)=>d(a,c)-d(b,c))[0]};
   const place=q=>{require(walk(q),"fixture not walkable "+JSON.stringify(q));p1.x=q.x;p1.y=q.y;p1.rx=q.x;p1.ry=q.y;assist.positions++;reveal(p1);markRoomVisit(p1)};
   const step=q=>{closeModal();
    // A boss reinforcement can legitimately move onto a pickup/exit tile.
    // Clear the actual actor by the existing combat owner, then require the
    // same real adjacent movement and collection; never move through it.
    for(let n=0;n<8;n++){const blocker=host.enemies.find(e=>e.alive&&e.x===q.x&&e.y===q.y);if(!blocker)break;kill(blocker)}
    require(!host.enemies.some(e=>e.alive&&e.x===q.x&&e.y===q.y),"live enemy still blocks movement target");
    const from=around(q)[0];require(from,"no legal approach "+JSON.stringify(q));place(from);movePlayer(p1,q.x-from.x,q.y-from.y);require(p1.x===q.x&&p1.y===q.y,"actual movement failed "+JSON.stringify({target:q,from,actual:{x:p1.x,y:p1.y},mode,stun:p1.hitStunMs,door:W.doorAt(host,q.x,q.y),chest:W.chestAt(host,q.x,q.y),enemy:host.enemies.filter(e=>e.alive&&e.x===q.x&&e.y===q.y).map(e=>({id:e.id,kind:e.kind})),npc:r417NpcAt(host,q.x,q.y),walk:r417PlayerWalkable(world.map,q.x,q.y,host)}))};
   const kill=e=>{require(e?.alive,"missing live enemy");const near=around(e)[0]||roomCell(W.roomAt(world,e.x,e.y));require(near,"cannot set combat fixture");place(near);
    for(let n=0;n<60&&e.alive;n++){damageEnemy(e,Math.max(2,Math.ceil((e.maxHp||e.hp||10)/6)),e.weakness||"physical",p1);assist.damageCalls++;closeModal();if(host.r114BossFight?.bossId===e.id)updateBossFight(0)}
    require(!e.alive,"enemy survived controlled damage "+e.id)};
   const collect=i=>{require(i?.active,"missing active item");step(i);require(!i.active,"pickup did not collect "+i.id);closeModal()};
   const challenge=floorChallengeSpec()?.challenge;
   require(run.floor===floor&&window.CCGLostSizzlerModeRuntime.detect()==="dungeon-solo","wrong entry ownership");
   require(!host.exitOpen,"exit open before objective");
   // Genuine entry move; no fixture relocation for this check.
   const entryNext=around(entry)[0];require(entryNext,"no legal entry movement");movePlayer(p1,entryNext.x-entry.x,entryNext.y-entry.y);require(p1.x===entryNext.x&&p1.y===entryNext.y,"entry move failed");checks.push("entry movement");
   if(challenge==="survey"||challenge==="surveyTimed"||host.objective.type==="explore_guardian"){
    for(const room of world.rooms.filter(r=>!r.optional)){const q=roomCell(room.id);if(q)place(q)}
    const pct=Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100);
    require(pct>=70,"survey actual reveal only "+pct);checks.push("survey "+pct+"%");
   }
   if(host.bloodClue&&!host.bloodClue.seen&&challenge==="bloodClue"){const q=around(host.bloodClue)[0];place(q);triggerBloodClue(p1);require(host.bloodClue.seen&&run.torchClueSeen,"clue failed");checks.push("blood clue");}
   if(challenge==="memory5"||challenge==="memory7"){
    const z=host.memoryPuzzle;require(z?.activator,"memory puzzle absent");step(z.activator);updateMemoryPuzzle(z.sequence.length*760+420);require(z.phase==="input","memory replay failed");
    for(const ix of z.sequence){const tile=z.tiles.find(t=>t.index===ix);step(tile);closeModal()}
    require(z.solved,"memory sequence failed");checks.push("memory "+z.sequence.length+" pads");
   }
   if(challenge==="torch4"){const z=host.sequenceTorchPuzzle;require(z&&run.torchSequence?.length===4,"torch/clue ledger missing");for(const direction of run.torchSequence){step(z.torches.find(t=>t.dir===direction));closeModal()}require(z.solved,"torch sequence failed");checks.push("four torches");}
   if(challenge==="horde"){
    const z=host.skeletonHorde;require(z,"horde absent");for(const e of host.enemies.filter(e=>e.alive&&e.skeleton&&e.skeletonHordeId===z.id))kill(e);require(z.cleared,"horde uncleared");checks.push("horde cleared");
   }
   if(challenge==="goblin"){const g=host.enemies.find(e=>e.alive&&e.treasureGoblin);kill(g);require(g.treasureGoblinDefeated,"goblin escaped");checks.push("goblin");}
   if(challenge==="timed"||challenge==="rescueTimed"||challenge==="surveyTimed"||host.floorTrial?.kind==="timed-lockdown"){const t=host.timedRooms.find(t=>!t.cleared);require(t,"timed chamber absent");place(roomCell(t.roomId));triggerTimed(p1);require(t.triggered,"timed entry failed");for(let n=0;n<750;n++){updateTimed(40);if(n===374)require(!t.cleared,"timer cleared early")}assist.timedMs+=30000;require(t.cleared,"timer failed: "+JSON.stringify({left:t.timeLeft,triggered:t.triggered,room:t.roomId,playerRoom:W.roomAt(world,p1.x,p1.y)}));closeModal();checks.push("timed chamber simulated 30s");}
   if(challenge==="bridge"){
    const b=host.weightBridge;require(b?.bridgeTiles?.length,"bridge absent");
    // Drop through the gameplay owner, not by erasing inventory.
    const room=world.rooms[b.roomId],q=roomCell(room.id);place(q);
    for(let n=0;p1.inventory?.length&&n<100;n++){const r=roomCell(room.id);const spots=[];for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(walk({x,y})&&!host.items.some(i=>i.active&&i.x===x&&i.y===y)&&!SYS.lootForbiddenCells(host).has(x+","+y))spots.push({x,y});require(spots.length,"no safe drop cell");place(spots[0]);dropInventorySlot(p1,0);}
    require(PGR.inventoryCount(p1)===0,"bridge empty inventory prerequisite");
    const side=b.entranceSide,tiles=b.bridgeTiles,xs=tiles.map(q=>q.x),ys=tiles.map(q=>q.y);
    require(!weightBridgeBlocks(p1,tiles[0].x,tiles[0].y),"bridge refused empty player");
    const far={x:side==="west"?Math.max(...xs)+1:side==="east"?Math.min(...xs)-1:tiles[0].x,y:side==="north"?Math.max(...ys)+1:side==="south"?Math.min(...ys)-1:tiles[0].y};
    place(far);triggerWeightBridge(p1);require(b.collapsed&&b.crossed,"bridge did not collapse");
    const s=host.switches.find(s=>s.id===b.switchId);require(activateSwitch(s,p1,true)&&b.rebuilt,"bridge shot callback failed");const thief=host.enemies.find(e=>e.id===b.thiefId);kill(thief);require(b.thiefDefeated,"thief defeat not recorded");checks.push("bridge crossing/shot callback/thief");
   }
   // Additional authored floor trials are separate gates from the featured quest.
   const trial=host.floorTrial;
   if(trial?.kind==="tape-relays"){for(const node of trial.nodes)step(node);checks.push("four archive seals");}
   if(trial?.kind==="crypt-braziers"){
    const torch=host.items.find(i=>i.active&&i.kind==="torch"&&i.r115TrialSupply);require(torch,"trial torch missing");collect(torch);
    if(!(p1.torchMs>0))useUtility(p1);require(p1.torchMs>0,"torch not lit");
    for(const node of trial.nodes)step(node);require(trial.nodes.every(n=>n.lit),"braziers not lit");checks.push("ten crypt braziers");
   }
   if(trial?.kind==="coolant-valves"||trial?.kind==="crt-sequence"){
    const order=trial.kind==="crt-sequence"?trial.sequence:trial.nodes.map(n=>n.index);
    for(const ix of order){const node=trial.nodes.find(n=>n.index===ix),sw=host.switches.find(s=>s.id===node.switchId||s.r115TrialNode===node.id||s.x===node.x&&s.y===node.y);require(sw,"trial switch unavailable");place(around(sw)[0]);require(activateSwitch(sw,p1,true),"shot callback refused trial node "+ix);}
    checks.push(trial.kind+" shot callbacks");
   }
   if(trial?.kind==="high-score-hunt"){for(const id of trial.enemyIds){const e=host.enemies.find(e=>e.id===id);require(e,"trial actor missing "+id+" candidates "+JSON.stringify(host.enemies.filter(e=>e.r115TrialTarget).map(e=>({id:e.id,alive:e.alive}))));if(e.alive)kill(e)}checks.push("marked oathbreakers");}
   if(host.objective.type==="rescue"){
    const r=host.rescue;require(r,"scout absent");place(around(r)[0]);triggerRescue(p1);require(r.following,"scout did not follow");
    const ids=new Set();for(const door of host.doors.filter(d=>d.type==="room"&&!d.locked&&!d.open)){const id=door.groupId||door.id;if(ids.has(id))continue;ids.add(id);beginDoorOpening(door,1);assist.openedDoors++}
    // Some ordinary doors are already opening with their normal animation
    // delay. Poll the real door owner until all unlocked room leaves open.
    // Never force the open flag or shortcut any locked door.
    const doorDeadline=performance.now()+2500;
    do{await wait(20);updateDoors()}while(host.doors.some(d=>d.type==="room"&&!d.locked&&d.opening)&&performance.now()<doorDeadline);
    require(!host.doors.some(d=>d.type==="room"&&!d.locked&&!d.open),"ordinary unlocked room-door opening did not settle");
    const cells=[];for(const id of world.sanctuaryRooms||[]){const room=world.rooms[id];for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(walk({x,y}))cells.push({x,y})}cells.sort((a,b)=>d(a,r)-d(b,r));const target=cells.find(q=>SYS.pathStep(world,host,r,q,true));require(target,"no scout route to sanctuary "+JSON.stringify({scout:{x:r.x,y:r.y},candidates:cells.length,locked:host.doors.filter(q=>q.type==="room"&&(!q.open||q.locked)).map(q=>({id:q.id,room:q.roomId,locked:q.locked,open:q.open,opening:q.opening}))}));place(target);
    for(let n=0;n<500&&!r.rescued;n++)updateRescue();require(r.rescued,"scout escort failed at "+JSON.stringify(r));checks.push("scout escorted by actual path owner");
   }
   if(host.objective.type==="generators"){for(const g of host.generators.filter(g=>g.alive)){place(around(g)[0]);for(let n=0;n<50&&g.alive;n++){damageGenerator(g,Math.max(2,Math.ceil(g.maxHp||g.hp||10)),p1);assist.damageCalls++;closeModal()}require(!g.alive,"generator survived")}checks.push("generators "+host.generators.length);}
   if(host.objective.type==="keys"){const guardian=host.enemies.find(e=>e.alive&&e.keyGuardian);kill(guardian);const key=host.items.find(i=>i.active&&i.kind==="key");collect(key);require((run.v142ClaimedDomains||[]).length===startKeys.length+1,"campaign key ledger did not advance");checks.push("domain key");}
   const fight=host.r114BossFight;
   if(fight&&!fight.cleared){place(roomCell(fight.roomId));require(triggerBossFight(p1),"boss failed to trigger");kill(host.enemies.find(e=>e.id===fight.bossId));updateBossFight(0);require(fight.cleared,"boss gate uncleared");checks.push("boss completed");}
   if(host.guardian?.alive){kill(host.guardian);checks.push("guardian defeated")}
   updateFloorObjective();
   if(floor===15){require((run.v142ClaimedDomains||[]).length===3,"final campaign keys missing");require(host.objective.complete,"final base objective incomplete");place(roomCell(host.sigilRoomId));triggerSigilRoom(p1);for(const e of SYS.sigilDefendersAlive(host))if(e.alive)kill(e);updateFloorObjective();const sigil=host.items.find(i=>i.active&&i.kind==="exitSigil");collect(sigil);updateFloorObjective();checks.push("awakened sigil");}
   require(floorChallengeComplete(floorChallengeSpec(),Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100)),"featured challenge incomplete "+challenge);
   require(host.exitOpen&&host.objective.complete,"exit remains sealed "+JSON.stringify({objective:host.objective,keys:host.keysCollected,challenge,trial:host.floorTrial,guardian:host.guardian?.alive,explore:PGR.roomCompletion(explored.get(p1.id)||new Set(),world)}));
   const before={keys:[...(run.v142ClaimedDomains||[])],xp:run.bankedXP,score,level:p1.level,challenge};
   // Exit is triggered only by the real movement owner. No call to floorComplete.
   step(world.exit);require(mode==="floorcomplete"&&run.floorComplete,"real exit movement did not clear floor");
   require(run.seed===originalSeed,"seed changed");
   return{floor,seed:run.seed,checks,assist,before,after:{active:run.floorComplete,bankedXP:run.bankedXP,score,level:p1.level,deepest:run.deepest,keys:[...(run.v142ClaimedDomains||[])]}};
  },floor);
  rows.push(row);console.log("CLEAR "+JSON.stringify(row));
  assert.equal(row.floor,floor);assert.equal(row.seed,seed);assert.equal(row.after.deepest,floor);
  if(floor<15)await page.locator("#"+await page.evaluate(()=>UI.descend.id)).click();
  else await page.locator("#"+await page.evaluate(()=>UI.extract.id)).click();
 }
 await page.waitForFunction(()=>mode==="ended"&&run.campaignComplete===true,null,{timeout:15000});
 const end=await page.evaluate(()=>({floor:run.floor,deepest:run.deepest,seed:run.seed,complete:run.campaignComplete,title:UI.endTitle.textContent,keys:run.v142ClaimedDomains,score,bankedXP:run.bankedXP}));
 assert.equal(end.floor,15);assert.equal(end.deepest,15);assert.equal(end.keys.length,3);assert.equal(end.complete,true);assert.deepEqual(errors,[]);assert.equal(rows.length,15);
 const badges=await page.evaluate(()=>Object.keys(window.CCGLostSizzlerAchievementsV129.state.earned));
 console.log("BADGES",badges);
 for(const key of ["FIRST_RUN","FLOOR_1","FLOOR_2","FLOOR_3","FLOOR_4","FLOOR_5","FLOOR_EXIT","OBJECTIVE_VARIETY","CITADEL_PLATINUM","SOLO_CHAMPION"]){
   assert.ok(badges.includes("LS_"+key),"Missing campaign achievement "+key);
 }
 console.log("ASSISTED CAMPAIGN COMPLETE "+JSON.stringify(end));
}finally{await context.close();await browser.close();for(const s of sockets)s.destroy();await new Promise(r=>server.close(r))}
