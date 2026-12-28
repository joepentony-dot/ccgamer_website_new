import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=n=>fs.readFileSync(new URL('../js/'+n,import.meta.url),'utf8');
const core=read('game-core.js'),systems=read('systems.js'),play=read('game-play.js');
const C={tile:42,worldHeight:64,worldWidth:64,enemy:{lineOfSightRange:10},stalker:{name:'Count Loadula',banishHpBase:8,banishPromptDistance:8,startFloor:2,enabled:true,moveMs:850,spawnDelayMs:90000,drainDistance:6,nearDistance:18,drainPerSecond:10,hitDamage:3}};
const walk=(map,x,y,h)=>map[y]?.[x]===0&&!(h?.doors||[]).some(d=>d.x===x&&d.y===y&&(d.locked||!d.open));
const W={hashString:()=>12134,roomAt:(w,x,y)=>w.rooms.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id??-1,playerWalkable:walk,walkable:walk,sameRoom:(w,a,b)=>a.x===b.x};
const PGR={roomCompletion:(seen,w)=>w.rooms.filter(r=>!r.optional&&seen.has(Math.floor(r.x+r.w/2)+','+Math.floor(r.y+r.h/2))).length/Math.max(1,w.rooms.filter(r=>!r.optional).length),difficulty:()=>({stalker:1})};
const ctx=vm.createContext({window:{CCG_CONFIG:C,CCGWorld:W,CCGProgression:PGR},W,C,PGR});
if(process.env.CCG_BASELINE){
  for(const file of ['config.js','world.js','progression.js'])vm.runInContext(fs.readFileSync(process.env.CCG_BASELINE+'/'+file,'utf8'),ctx);
  ctx.C=ctx.window.CCG_CONFIG;ctx.W=ctx.window.CCGWorld;ctx.PGR=ctx.window.CCGProgression;
}
vm.runInContext(systems,ctx);ctx.SYS=ctx.window.CCGSystems;
const slice=(src,a,b)=>src.slice(src.indexOf('function '+a+'('),src.indexOf('function '+b+'('));
vm.runInContext(slice(core,'trainingChamberPlan','r413InstructorInteraction'),ctx);
vm.runInContext(slice(play,'triggerSigilRoom','puzzleFloorCells')+slice(play,'reconcileClearedSigilLockdown','updateFloorObjective'),ctx);
Object.assign(ctx,{S:{sfx(){}},showToast(){},r423LocalLootCell:q=>q,beginDoorOpening:d=>{d.opening=true},});
vm.runInContext(slice(core,'baseWeapon','makePlayer')+slice(play,'restrictTrainingEnemies','update')+slice(play,'triggerBoulder','updateBoulder'),ctx);
const ids={
 'combat-basics':'prepareTrainingCombat','equipment-basics':'prepareTrainingEquipment','merchant-basics':'prepareTrainingMerchant','trap-basics':'prepareTrainingTrap','rescue-basics':'prepareTrainingRescue','death-stalker':'prepareTrainingWarden','count-loadula':'prepareTrainingWarden','alchemy-basics':'prepareTrainingAlchemy','memory-basics':'prepareTrainingPuzzle','torch-basics':'prepareTrainingPuzzle','bridge-basics':'prepareTrainingBridge','crossbow-basics':'prepareTrainingHazard','boulder-basics':'prepareTrainingHazard','wind-basics':'prepareTrainingWind','quest-basics':'prepareTrainingQuest','secret-basics':'prepareTrainingSecret','recovery-basics':'prepareTrainingRecovery','guardian-basics':'prepareTrainingGuardian','sanctuary-basics':'prepareTrainingSanctuary','exit-basics':'prepareTrainingExit','sigil-basics':'prepareTrainingSigil'};
const k=q=>q.x+','+q.y;
for(const [id,fn] of Object.entries(ids)){
 const run={floor:1,tutorialSandbox:true,trainingChamber:id,difficulty:'ARCADE'};
 assert.ok(ctx.trainingChamberPlan(id),id);
 const authored=ctx.r413TrainingLayout('test',run);assert.ok(authored,id);const {world:w,host:h}=authored;
 assert.ok(w.rooms.length<=2,id+' room bound');assert.equal(h.generators.length,0);
 const spawn=(ctx[fn]||ctx.SYS[fn])(w,h,run);
 assert.ok(spawn,id+' fixture');assert.equal(h.trainingFixture.id,id);
 if(id==="memory-basics"){
  vm.runInContext(slice(read("game-render.js"),"cameraClampFor","camFor"),ctx);
  const mem=h.memoryPuzzle,size=ctx.C.tile,points=[...mem.tiles,mem.activator];
  assert.equal(mem.sequence[0],0);
  for(const [width,height] of [[640,360],[720,405],[768,432],[1280,720]]){
   const v={w:width,h:height};
   for(const phase of ["idle","show","input"]){
    const sample={...mem,phase};
    for(const q of [...points,{x:mem.activator.x+1,y:mem.activator.y}]){
     const target=ctx.memoryPuzzleOverviewTarget(sample,{rx:q.x,ry:q.y},v);
     assert.equal(target.followPlayer,false,"training board must stay framed through reset");
     const cam=ctx.cameraClampFor(target.x,target.y,v);
     for(const t of points){
      const x=t.x*size-cam.x,y=t.y*size-cam.y;
      assert.ok(x>=0&&x+size<=width&&y>=0&&y+size<=height,"complete memory pad or rune visible");
     }
    }
   }
  }
  const player={rx:mem.activator.x,ry:mem.activator.y};
  assert.equal(ctx.memoryPuzzleOverviewTarget({...mem,id:"campaign"},player,{w:640,h:360}).followPlayer,true);
  assert.equal(ctx.memoryPuzzleOverviewTarget(mem,{rx:mem.activator.x,ry:mem.activator.y+6},{w:640,h:360}).followPlayer,true);
 }
 assert.ok(ctx.r413InstallInstructor(w,h,run,spawn),id+' trainer');
 const npc=h.r413Instructor;
 // The automatic introduction needs no physical bump, but every instructor
 // remains reachable for a deliberate adjacent reminder. No initial cardinal
 // movement (including a held direction) can collide with the instructor.
 assert.notEqual(npc.x,w.start.x,id+' vertical starting lane');
 assert.notEqual(npc.y,w.start.y,id+' horizontal starting lane');
 assert.equal(Math.abs(npc.x-w.start.x)+Math.abs(npc.y-w.start.y),3,id+' nearby instructor');
 for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
   const x=w.start.x+dx,y=w.start.y+dy;
   assert.ok(ctx.W.playerWalkable(w.map,x,y,h),id+' initial movement free');
   assert.ok(![npc,h.r349Questgiver].filter(Boolean).some(n=>n.x===x&&n.y===y),id+' no initial NPC collision');
 }
 assert.ok(ctx.W.playerWalkable(w.map,npc.x+1,npc.y,h),id+' reminder accessible from adjacent tile');
 assert.ok(!ctx.SYS.lootForbiddenCells(h).has(k(npc)),id+' trainer safety');
 assert.notEqual(w.startRoomId,h.trainingFixture.roomId,id+' independent briefing room');
 assert.equal(npc.roomId,w.startRoomId);
 assert.ok(w.edges.some(e=>e.a===w.startRoomId&&e.b===ctx.W.roomAt(w,spawn.x,spawn.y)),id+' connected ingress');
 if(id==='trap-basics'){
   const f=h.trainingFixture,bank=h.hazardRooms.find(q=>q.id===f.hazardId);
   assert.equal(f.crossings.length,3);assert.equal(bank.cells.length,9);
   const player={id:"P1",health:8,maxHealth:8,...spawn};
   const visit=(q,t)=>{Object.assign(player,q);h.floorElapsed=t;return ctx.trainingTrapObjective(run,h,player)};
   assert.match(visit(f.crossings[2],1600),/0\/4/,"out-of-order bank cannot advance");
   assert.match(visit(f.crossings[0],800),/WAIT/);assert.equal(f.banksCleared,0);
   for(const [i,q] of f.crossings.entries()){
     const cells=bank.cells.filter(c=>c.x===q.x);
     assert.equal(cells.length,3);
     assert.ok(cells.every(c=>c.group===i%2));
     assert.ok(!bank.cells.some(c=>c.x===q.x-1||c.x===q.x+1),"bare stone either side");
     const side=cells.find(c=>c.y!==q.y);
     visit(side,1600);visit(q,1600);
     assert.equal(f.banksCleared,i+1,"outer blade counts once");
     assert.equal(f.complete,false);
   }
   assert.match(visit(f.goal,1600),/Reach the torch/);
   f.collectedIds.push(f.itemIds[0]);
   assert.match(visit(f.goal,1600),/TRAINING COMPLETE/);
 }
 if(id==='rescue-basics'){
   const route=h.trainingFixture.route;
   assert.ok(route.length>=13,'Scout must travel at least twelve cells');
   assert.ok(ctx.SYS.inSanctuary(w,route[0].x,route[0].y));
   assert.ok(route.slice(1).every((q,i)=>walk(w.map,q.x,q.y,h)&&Math.abs(q.x-route[i].x)+Math.abs(q.y-route[i].y)===1&&!ctx.SYS.inSanctuary(w,q.x,q.y)));
 }
 if(id==='trap-basics'||id==='crossbow-basics'){
   const f=h.trainingFixture,hazard=h.hazardRooms.find(o=>o.id===f.hazardId);
   // Even if the player ignores every instruction there is no walking path
   // around any single strip. Keep a valid ordinary path when it is safe.
   const reaches=blocked=>{
     const seen=new Set(blocked.map(k)),queue=[w.start];
     for(const q of queue){
       if(k(q)===k(f.goal))return true;
       for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
         const pos={x:q.x+dx,y:q.y+dy};
         if(!seen.has(k(pos))&&walk(w.map,pos.x,pos.y,h)){seen.add(k(pos));queue.push(pos)}
       }
     }
     return false;
   };
   assert.ok(reaches([]));
   for(const q of f.crossings)assert.equal(reaches(hazard.cells.filter(c=>id==='trap-basics'?c.x===q.x:c.y===q.y)),false,id+' bypass');
 }
 if(id==='boulder-basics'){
   Object.assign(ctx,{world:w,host:h,run,md:(p,q)=>Math.abs(p.x-q.x)+Math.abs(p.y-q.y)});
   ctx.triggerBoulder({x:spawn.x-1,y:spawn.y});assert.equal(h.boulderTrap.triggered,false);
   ctx.triggerBoulder(spawn);assert.equal(h.boulderTrap.triggered,true);
 }
 {
   const intruder={id:'unrelated',alive:true},roster=h.enemies.slice(),testHost={...h,enemies:[...roster,intruder],trainingEnemyIds:new Set(roster.map(e=>e.id))};
   ctx.restrictTrainingEnemies({...run,tutorialSandbox:false},w,testHost);
   assert.equal(testHost.enemies.at(-1),intruder);
   if(id==='bridge-basics'){
     const thief={id:'training-thief',bridgeThief:true};testHost.weightBridge={thiefId:thief.id};testHost.enemies.push(thief);roster.push(thief);
   }
   ctx.restrictTrainingEnemies(run,w,testHost);
   assert.deepEqual(testHost.enemies,[...roster]);
 }
 if(id==='death-stalker'||id==='count-loadula'){
   const learner={maxMana:120,maxHealth:8,inventory:[]};
   const original=ctx.PGR.inventoryAdd;
   ctx.PGR.inventoryAdd=(p,it)=>Boolean(p.inventory.push(it));
   try{
     assert.equal(ctx.seedTrainingWarden(learner,run,h),true);
     assert.equal(learner.weapon.id,'pulse');assert.equal(learner.firearmUnlocked,true);
     assert.equal(learner.mana,120);assert.equal(learner.inventory[0].kind,'banishment');
   }finally{ctx.PGR.inventoryAdd=original}
   const count=id==='count-loadula',target=count?h.stalker:h.enemies[0];assert.ok(target);
   assert.equal(h.enemies.length,count?0:1);assert.equal(Boolean(h.stalker),count);
   assert.equal(target.v142WardState,'sealed');assert.equal(target.v142WardBroken,false);
   assert.equal(Math.abs(target.x-spawn.x)+Math.abs(target.y-spawn.y),4);
   assert.equal(ctx.trainingWardenObjective(run,h,{id:'P1'}).includes('Use Ward-Break Charge'),true);
   target.v142WardBroken=true;assert.ok(ctx.trainingWardenObjective(run,h,{id:'P1'}).includes('Finish the fight'));
   target.v142WardenDefeated=true;target.v142WardState='defeated';target.alive=false;target.awake=false;
   assert.ok(ctx.trainingWardenObjective(run,h,{id:'P1'}).includes('TRAINING COMPLETE'));
 }
 if(id==='exit-basics'||id==='sigil-basics'){
   const player={id:'P1',...spawn},seen=new Map();
   assert.ok(ctx.seedTrainingExitMap(w,h,run,player,seen));
   assert.equal(ctx.PGR.roomCompletion(seen.get('P1'),w),1);
   assert.equal(h.exitOpen,false);
   if(id==='exit-basics'){
     assert.equal(h.exitSigilCollected,true);assert.equal(h.enemies.length,1);
     assert.equal(ctx.SYS.updateObjective(h,run,100),false);
     h.guardian.alive=false;h.trainingFixture.defeated=true;
     assert.equal(ctx.SYS.updateObjective(h,run,100),true);
   }else{
     assert.equal(h.exitSigilCollected,false);assert.equal(h.enemies.length,2);
     ctx.SYS.updateObjective(h,run,100);assert.equal(h.objective.complete,true);
     Object.assign(ctx,{world:w,host:h,run});
     ctx.triggerSigilRoom(player);assert.equal(h.sigilLockdown,true);assert.equal(h.enemies.length,2);
     assert.equal(ctx.reconcileClearedSigilLockdown(),false);
     h.enemies[0].alive=false;assert.equal(ctx.reconcileClearedSigilLockdown(),false);
     h.enemies[1].alive=false;assert.equal(ctx.reconcileClearedSigilLockdown(),true);
     assert.equal(h.items.filter(i=>i.kind==='exitSigil').length,1);assert.equal(h.sigilResolved,true);assert.equal(h.doors[0].locked,false);
     assert.equal(ctx.reconcileClearedSigilLockdown(),false);
     h.exitSigilCollected=true;h.trainingFixture.sigilCollected=true;
     assert.equal(ctx.SYS.updateObjective(h,run,100),true);
   }
   assert.equal(ctx.completeTrainingExit(run,h,w,player),false);
   Object.assign(player,w.exit);assert.equal(ctx.completeTrainingExit(run,h,w,player),true);assert.equal(ctx.completeTrainingExit(run,h,w,player),false);
 }
 assert.equal(ctx.r413TrainingLayout('test',{...run,tutorialSandbox:false}),null);
}
// The real Count tick must move at Floor 1 only in its authored lesson.
vm.runInContext(slice(play,'r491InBriefing','updateBanishment'),ctx);
const run={floor:1,tutorialSandbox:true,trainingChamber:'count-loadula',difficulty:'ARCADE',floorXP:100};
const {world:w,host:h}=ctx.r413TrainingLayout('count',run);
const spawn=ctx.prepareTrainingWarden(w,h,run);
const player={id:'P1',...spawn,health:10,totalXp:100,xp:100};
const old={x:h.stalker.x,y:h.stalker.y};
const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
Object.assign(ctx,{world:w,host:h,run,score:100,md,localPlayers:()=>[player],A:{lineOfSight:()=>true},P:{red:"red"},S:{sfx(){},setStalkerNear(){}},floatText(){},hurtPlayer(){},logEvent(){},performance:{now:()=>0}});
h.stalker.moveCooldown=0;
ctx.updateStalker(1000);
assert.ok(md(h.stalker,player)<md(old,player),'Floor 1 Count actually moves in the lesson');
Object.assign(h.stalker,old,{moveCooldown:0});
ctx.run={...run,tutorialSandbox:false};ctx.updateStalker(1000);
assert.deepEqual({x:h.stalker.x,y:h.stalker.y},old,'Floor 1 Count remains gated outside practice');
assert.ok(play.includes('!practiceCount&&run.floor<C.stalker.startFloor'));
assert.equal(Object.keys(ids).length,21);
console.log('R453 all 21 authored fixture constructors, trainer safety, ward status and exit/Sigil transitions PASS');

// Compose actual lesson constructors, production beginRun/startTrainingChamber,
// and both installed V10.20 wrappers. Stub only the unrelated presentation,
// persistence, and world-start tail; use the actual preparation chain.
const onboarding=read('v10-20-onboarding-safety.js');
const cleanupStart=onboarding.indexOf('  const depth=id=>'),cleanupEnd=onboarding.indexOf('  function ensureTutorialPanel()',cleanupStart);
const wrapperStart=onboarding.indexOf('  function afterRunStarted()'),wrapperEnd=onboarding.indexOf('  function actionChainHasMarker(',wrapperStart);
const practiceLine=core.split('\n').find(line=>line.includes('const practiceSpawn=!preserve?'));
assert.ok(cleanupStart>=0&&cleanupEnd>cleanupStart&&wrapperStart>=0&&wrapperEnd>wrapperStart&&practiceLine);
Object.assign(ctx,{console,window:ctx.window,UI:{menu:{classList:{add(){}}}},S:{start:async()=>true,sfx(){},startMusic(){}},
  setRunPresentation(){},say(){},sync(){},showToast(){},requestPlayFullscreen:async()=>true,
  PGR:{...ctx.PGR,makeRun:({difficulty,seed})=>({floor:1,difficulty,seed}),chooseFloorModifier:()=>null,floorSeed:r=>r.seed||'campaign'},
  mode:'menu',score:0,won:false,playMode:'solo',floorEntryCheckpoint:null,world:null,host:null,run:null,p1:null,explored:new Map()});
vm.runInContext(`
  var state={choiceAccepted:false,forceTutorial:false,tutorialRequested:false,active:false,welcomeForRun:false,installed:{begin:false,startWorld:false}};
  window.CCGLostSizzlerOnboardingV120={state};
  window.CCGLostSizzlerV142Bootstrap={ready:true};
  var timers=[],notices=[],preparedSnapshot=null,fixtureBeforeBegin=null;
  function setTimeout(fn){timers.push(fn);return timers.length}
  function readFlag(){return true}
  var SEEN='seen';
  function showChoice(){throw Error('unexpected old tutorial prompt')}
  function announceWelcome(){notices.push('welcome')}
  function activateTutorial(){notices.push('legacy tutorial')}
  function snapshot(){return JSON.stringify({enemies:host.enemies.map(e=>[e.id,e.alive]),hazards:host.hazardRooms.map(h=>h.id),boulder:host.boulderTrap||null,traps:host.traps.map(t=>[t.id,t.active]),fixture:host.trainingFixture?.id||null,instructor:host.r413Instructor?.id||null,rooms:world.rooms.map(r=>[r.id,Boolean(r.dedicatedHazard),Boolean(r.dangerous)])})}
  function startWorld(seed,_modePlaceholder=false,preserve=false,checkpointRestore=false){
    const authored=r413TrainingLayout(seed,run);
    if(authored){
      world=authored.world;host=authored.host;
      ${practiceLine}
      if(!practiceSpawn||!r413InstallInstructor(world,host,run,practiceSpawn))throw Error('invalid training fixture');
      p1={id:'P1',...world.start,health:10};
      explored=new Map();if(['exit-basics','sigil-basics'].includes(run.trainingChamber))seedTrainingExitMap(world,host,run,p1,explored);
    }else{
      world={rooms:[{id:0,x:0,y:0,w:12,h:12,depth:0,dedicatedHazard:true,dangerous:true}],startRoomId:0};
      host={enemies:[{id:'campaign-guardian',x:2,y:2,alive:true,guardian:true},{id:'campaign-scout',x:3,y:3,alive:true}],hazardRooms:[{id:'campaign-hazard',roomId:0}],traps:[{id:'campaign-trap',roomId:0,active:true}],boulderTrap:{roomId:0},generators:[],chests:[{roomId:0,mimicChest:true,mimicDormant:true}],revision:0};
    }
    preparedSnapshot=snapshot();
    return true;
  }
`+slice(core,'beginRun','inventoryText')+'\n'+onboarding.slice(cleanupStart,cleanupEnd)+onboarding.slice(wrapperStart,wrapperEnd)+'\ninstallWorld();installBegin();',ctx);
const blocked=[];
for(const id of Object.keys(ids)){
  ctx.mode='menu';ctx.timers.length=0;ctx.notices.length=0;
  assert.equal(await ctx.startTrainingChamber(id),true,id+' composed launch');
  const before=JSON.parse(ctx.preparedSnapshot),after=JSON.parse(ctx.snapshot());
  // The Sigil launch legitimately seals its chamber; compare authored
  // actors/mechanisms/ownership, not that intentional objective transition.
  for(const key of ['enemies','hazards','boulder','traps','fixture','instructor'])
    if(JSON.stringify(before[key])!==JSON.stringify(after[key]))blocked.push(id+': '+key);
  if(ctx.notices.length!==0||ctx.timers.length!==0)blocked.push(id+': legacy onboarding was queued');
  assert.equal(ctx.host.trainingFixture.id,id);
  ctx.timers.splice(0).forEach(fn=>fn());
  for(const key of ['enemies','hazards','boulder','traps','fixture','instructor'])
    if(JSON.stringify(before[key])!==JSON.stringify(JSON.parse(ctx.snapshot())[key]))blocked.push(id+': deferred '+key);
}
assert.deepEqual(blocked,[],'authored training must survive both installed onboarding wrappers and their deferred callbacks');
// The standard campaign and the original first-time tutorial still receive
// ordinary opening safeguards. Delayed campaign cleanup must not mutate a
// newly entered authored practice room.
ctx.mode='menu';ctx.timers.length=0;ctx.notices.length=0;
assert.equal(ctx.beginRun(),true);
assert.deepEqual(Array.from(ctx.host.enemies,e=>e.id),['campaign-scout']);
assert.equal(ctx.host.hazardRooms.length,0);assert.equal(ctx.host.boulderTrap,null);assert.equal(ctx.host.traps[0].active,false);
assert.deepEqual(Array.from(ctx.notices),['welcome']);assert.equal(ctx.timers.length,2);
ctx.timers.splice(0).forEach(fn=>fn());assert.equal(ctx.host.chests[0].mimicChest,false);
ctx.mode='menu';ctx.timers.length=0;ctx.notices.length=0;ctx.state.tutorialRequested=true;
assert.equal(ctx.beginRun(),true);assert.equal(ctx.host.enemies.length,1);
ctx.timers.splice(0).forEach(fn=>fn());assert.ok(ctx.notices.includes('legacy tutorial'));
ctx.state.tutorialRequested=false;
ctx.mode='menu';ctx.timers.length=0;ctx.notices.length=0;assert.equal(ctx.beginRun(),true);
const stale=ctx.timers.splice(0);ctx.mode='menu';assert.equal(await ctx.startTrainingChamber('recovery-basics'),true);
const sentinel={roomId:0,mimicChest:true,mimicDormant:true};ctx.host.chests.push(sentinel);
stale.forEach(fn=>fn());assert.equal(sentinel.mimicChest,true,'queued campaign cleanup must not alter authored practice');
console.log('R487 all 21 authored launches preserve lesson ownership through V10.20 world/begin wrappers; ordinary and legacy tutorial safety retained');
