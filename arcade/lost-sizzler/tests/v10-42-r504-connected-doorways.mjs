import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const slice=(src,a,b)=>src.slice(src.indexOf("function "+a+"("),src.indexOf("function "+b+"("));
const window={};
for(const file of ["config.js","world.js","progression.js","systems.js"])new Function("window",read(file))(window);
const {CCG_CONFIG:C,CCGWorld:W,CCGProgression:PGR,CCGSystems:SYS}=window;
const core=read("game-core.js"),local=read("game-local-runtime.js");
const actual=new Function("window","C","W","PGR","SYS",slice(core,"trainingChamberPlan","r413InstructorInteraction")+";return {r413TrainingLayout,r413InstallInstructor,r504PlanCourseDoorway,r504OpenCourseDoorway,prepareTrainingCombat,prepareTrainingEquipment,prepareTrainingMerchant,prepareTrainingTrap,prepareTrainingRescue,prepareTrainingWarden,prepareTrainingAlchemy,prepareTrainingRecovery,prepareTrainingSanctuary,prepareTrainingExit,prepareTrainingSigil}")(window,C,W,PGR,SYS);
const ids={"combat-basics":"prepareTrainingCombat","equipment-basics":"prepareTrainingEquipment","merchant-basics":"prepareTrainingMerchant","trap-basics":"prepareTrainingTrap","rescue-basics":"prepareTrainingRescue","death-stalker":"prepareTrainingWarden","count-loadula":"prepareTrainingWarden","alchemy-basics":"prepareTrainingAlchemy","memory-basics":"prepareTrainingPuzzle","torch-basics":"prepareTrainingPuzzle","bridge-basics":"prepareTrainingBridge","crossbow-basics":"prepareTrainingHazard","boulder-basics":"prepareTrainingHazard","wind-basics":"prepareTrainingWind","quest-basics":"prepareTrainingQuest","secret-basics":"prepareTrainingSecret","recovery-basics":"prepareTrainingRecovery","guardian-basics":"prepareTrainingGuardian","sanctuary-basics":"prepareTrainingSanctuary","exit-basics":"prepareTrainingExit","sigil-basics":"prepareTrainingSigil"};
for(const [id,fn] of Object.entries(ids)){
  const run={floor:1,tutorialSandbox:true,trainingChamber:id,difficulty:"ARCADE"};
  const {world:w,host:h}=actual.r413TrainingLayout("r504-doorway",run);
  const spawn=(actual[fn]||SYS[fn])(w,h,run);
  assert.ok(spawn,id);assert.ok(actual.r413InstallInstructor(w,h,run,spawn),id);
  const f=h.trainingFixture,p={id:"P1",...(f.goal||f.escape||spawn)},before=JSON.stringify(w.map);
  assert.equal(actual.r504PlanCourseDoorway(w,h,run,p),null,id+" sealed before completion");
  // Topology-only test: the existing browser course must earn the objective.
  f.complete=true;
  assert.equal(actual.r504PlanCourseDoorway(w,h,{...run,tutorialSandbox:false},p),null);
  const plan=actual.r504PlanCourseDoorway(w,h,run,p);assert.ok(plan,id);assert.equal(JSON.stringify(w.map),before);
  let last=p;for(const q of plan.route){assert.equal(Math.abs(q.x-last.x)+Math.abs(q.y-last.y),1);assert.ok(W.playerWalkable(w.map,q.x,q.y,h));last=q}
  assert.deepEqual({x:last.x,y:last.y},plan.approach);
  const out=actual.r504OpenCourseDoorway(w,h,run,p,1);assert.ok(out,id);
  assert.equal(w.map[out.y][out.x],0);assert.equal(w.map[out.door.y][out.door.x],0);
  assert.equal(w.map[out.y+out.direction.y][out.x+out.direction.x],1);
  const count=h.doors.length;assert.equal(actual.r504OpenCourseDoorway(w,h,run,p,1),out);assert.equal(h.doors.length,count);
  assert.equal(actual.r504OpenCourseDoorway(w,h,run,p,2),null);
  const old=JSON.parse(before);let diff=0;
  for(let y=0;y<w.map.length;y++)for(let x=0;x<w.map[y].length;x++)if(old[y][x]!==w.map[y][x])diff++;
  assert.equal(diff,2,id+" only two corridor cells modified");
}
// A solid merchant or Sanctuary resident is not a traversable route to a course exit.
for(const actor of ["shop","trader","resident","legacyResident"]){
 const w={r413Training:true,map:Array.from({length:9},()=>Array(9).fill(1))};
 for(let x=2;x<=4;x++)w.map[4][x]=0;
 const npc={x:3,y:4,active:true},h={trainingFixture:{id:"merchant-basics",complete:true},doors:[],shops:[]};
 if(actor==="shop")h.shops=[npc];else if(actor==="trader")h.trader=npc;else if(actor==="resident")h.r414Residents=[npc];else h.r383Resident=npc;
 const run={tutorialSandbox:true,trainingChamber:"merchant-basics"},p={id:"P1",x:2,y:4};
 const plan=actual.r504PlanCourseDoorway(w,h,run,p);
 assert.ok(plan,actor+" alternate exit");
 assert.ok(![plan.approach,...plan.route].some(q=>q.x===npc.x&&q.y===npc.y),actor+" must not be part of the course exit route");
}
const warp=new Function(slice(local,"r504TrainingWarpBlocked","useTeleport")+";return r504TrainingWarpBlocked")();
for(const id of Object.keys(ids)){
  const r={tutorialSandbox:true,trainingChamber:id},w={r413Training:true},h={trainingFixture:{id}},p={id:"P1"};
  assert.equal(warp(r,w,h,p),true);
  assert.equal(warp({...r,tutorialSandbox:false},w,h,p),false);
  assert.equal(warp(r,w,{trainingFixture:{id:"wrong"}},p),false);
  assert.equal(warp(r,w,h,{id:"P2"}),false);
}
const owner=new Function("run","world","host","PGR","S","showToast","teleportBlockedByChallenge","r297CryptTeleportTarget","burst","ring","P","reveal","updateRoomMessage","sync",slice(local,"r504TrainingWarpBlocked","useMapReveal")+";return useTeleport");
for(const sandbox of [true,false]){
  const p={id:"P1",x:4,y:14,rx:4,ry:14,inventory:[{kind:"teleport"}]},r={tutorialSandbox:sandbox,trainingChamber:"trap-basics"},w={r413Training:true},h={trainingFixture:{id:"trap-basics"}};
  let consumed=0;
  const use=owner(r,w,h,{firstInventory:()=>0,inventoryRemove:()=>{consumed++;return p.inventory.shift()}},{sfx(){}},()=>{},()=>false,()=>({x:8,y:8}),()=>{},()=>{},{purple:"purple",cyan:"cyan"},()=>{},()=>{},()=>{});
  assert.equal(use(p),!sandbox);assert.equal(consumed,sandbox?0:1);assert.deepEqual([p.x,p.y],sandbox?[4,14]:[8,8]);
}
console.log("R504 connected threshold topology: 21 authored fixtures; 90 Warp guard/owner assertions PASS");
