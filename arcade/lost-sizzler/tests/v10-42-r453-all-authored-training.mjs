import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=n=>fs.readFileSync(new URL('../js/'+n,import.meta.url),'utf8');
const core=read('game-core.js'),systems=read('systems.js'),play=read('game-play.js');
const C={worldHeight:64,worldWidth:64,enemy:{lineOfSightRange:10},stalker:{name:'Count Loadula',banishHpBase:8,banishPromptDistance:8,startFloor:2,enabled:true,moveMs:850,spawnDelayMs:90000,drainDistance:6,nearDistance:18,drainPerSecond:10,hitDamage:3}};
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
 assert.ok(ctx.r413InstallInstructor(w,h,run,spawn),id+' trainer');
 const npc=h.r413Instructor;
 assert.equal(Math.abs(npc.x-spawn.x)+Math.abs(npc.y-spawn.y),1,id+' trainer adjacency');
 assert.ok(!ctx.SYS.lootForbiddenCells(h).has(k(npc)),id+' trainer safety');
 if(id==='death-stalker'||id==='count-loadula'){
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
vm.runInContext(slice(play,'updateStalker','updateBanishment'),ctx);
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
