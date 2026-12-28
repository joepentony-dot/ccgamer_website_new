import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import {fileURLToPath} from "node:url";

const here=path.dirname(fileURLToPath(import.meta.url));
const gameDir=path.resolve(here,"..");
const read=relative=>fs.readFileSync(path.join(gameDir,relative),"utf8");

const systems=read("js/systems.js");
const stage6=read("js/v10-42-stage6-zone-gameplay.js");
const play=read("js/game-play.js");
const render=read("js/game-render.js");

assert.match(systems,/host\.traps=\[\];/,"R67 base floor generation must leave ordinary procedural traps empty");
assert.doesNotMatch(systems,/kind:i%3===0\?"fire":i%3===1\?"spike":"shock"/,"R67 must not procedurally scatter ordinary FIRE/SPIKE/SHOCK traps");
// R485/R486 expands the dedicated gallery roster; R478 assigns only safe,
// unique rooms instead of forcing compact maps to meet the budget at any cost.
const galleryStart=systems.indexOf("  function r298ArrowCells("),galleryEnd=systems.indexOf("  function r347HazardGroup(",galleryStart);
const plannerStart=systems.indexOf("  function r297BladeBankCell("),plannerEnd=systems.indexOf("  function installDedicatedHazardRooms(",plannerStart);
assert(galleryStart>=0&&galleryEnd>galleryStart&&plannerStart>=0&&plannerEnd>plannerStart);
const {plan,schedule}=new Function(systems.slice(galleryStart,galleryEnd)+systems.slice(plannerStart,plannerEnd)+"return {plan:r478PlanHazardRooms,schedule:r486GalleryTypes}")();
const legacy=["blade","embers","arrows"],expanded=["crusher","gasVent","arcRune","counterweight","runeMine","siphonGrate"];
const roster=[
  ["embers"],["arrows"],["blade","embers"],["embers","arrows"],
  ["arrows","counterweight"],["blade","runeMine"],["arrows","siphonGrate"],
  ["blade","arrows","crusher"],["embers","arrows","gasVent"],["blade","arrows","arcRune"],
  ["arrows","counterweight","siphonGrate"],["arrows","crusher","gasVent","runeMine"],
  ["arrows","blade","arcRune","counterweight"],["arrows","embers","gasVent","siphonGrate"],
  ["arrows","crusher","arcRune","runeMine"]
];
const seen=new Set(),rooms=Array.from({length:4},(_,id)=>({id,x:2+id*18,y:2,w:12,h:10}));
const map=Array.from({length:16},()=>Array(72).fill(1));
for(const room of rooms)for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++)map[y][x]=0;
for(let floor=1;floor<=15;floor++){
  const count=floor>=12?4:floor>=8?3:floor>=3?2:1;
  const expected=roster[floor-1];
  if(floor>=5)assert.deepEqual(schedule(floor,count),expected,"authored floor gallery schedule");
  const placements=plan({map},floor,count,rooms.map(room=>({room})),[],floor>=5?schedule(floor,count):null);
  assert.equal(placements.length,count,"compatible rooms must meet the floor hazard budget");
  assert.deepEqual(placements.map(q=>q.type),expected);
  assert.equal(new Set(placements.map(q=>q.room.id)).size,count,"each gallery must own a unique room");
  for(const q of placements){seen.add(q.type);assert(q.cells.length>0);assert(q.cells.every(c=>map[c.y]?.[c.x]===0));}
  if(floor>=8)assert(expected.includes("arrows"),"late floors retain directional crossbow galleries");
}
assert.deepEqual([...seen].sort(),[...legacy,...expanded].sort());
const compact=plan({map},12,4,rooms.slice(0,1).map(room=>({room})),rooms.slice(1),schedule(12,4));
assert.equal(compact.length,4,"compatible emergency rooms must preserve the budget");
assert.equal(new Set(compact.map(q=>q.room.id)).size,4);
assert.deepEqual(plan({map:map.map(row=>row.map(()=>1))},12,4,rooms.map(room=>({room})),[],schedule(12,4)),[],"no unsafe forced room when no layout exists");
// Retain the legacy roster contract above, and qualify the actual R492 production schedule separately.
const schedule492=new Function(systems.slice(galleryStart,galleryEnd)+systems.slice(plannerStart,plannerEnd)+"return r492GalleryTypes")();
const roster492=roster.map(row=>row.slice());
roster492[11][2]="aegisLattice";roster492[12][1]="echoSeal";roster492[13][1]="flameJet";roster492[14][1]="gloomPrism";
const seen492=new Set();
for(let floor=1;floor<=15;floor++){
  const count=floor>=12?4:floor>=8?3:floor>=3?2:1;
  const expected=roster492[floor-1];
  if(floor>=5)assert.deepEqual(schedule492(floor,count),expected,"R492 authored floor gallery schedule");
  const placements=plan({map},floor,count,rooms.map(room=>({room})),[],floor>=5?schedule492(floor,count):null);
  assert.equal(placements.length,count,"R492 must retain the floor hazard budget");
  assert.deepEqual(placements.map(q=>q.type),expected);
  assert.equal(new Set(placements.map(q=>q.room.id)).size,count);
  for(const q of placements){seen492.add(q.type);assert(q.cells.length>0);assert(q.cells.every(c=>map[c.y]?.[c.x]===0));}
  if(floor>=8)assert(expected.includes("arrows"),"R492 must retain directional crossbows");
}
assert.deepEqual([...seen492].sort(),[...legacy,...expanded,"aegisLattice","echoSeal","flameJet","gloomPrism"].sort());
const compact492=plan({map},12,4,rooms.slice(0,1).map(room=>({room})),rooms.slice(1),schedule492(12,4));
assert.equal(compact492.length,4,"R492 compatible emergency rooms retain the budget");
assert.equal(new Set(compact492.map(q=>q.room.id)).size,4);
assert.deepEqual(plan({map:map.map(row=>row.map(()=>1))},12,4,rooms.map(room=>({room})),[],schedule492(12,4)),[],"R492 must not force an unsafe gallery");
const safeProductionPlanner=/const intended=floor>=5\?r492GalleryTypes\(floor,count,run\):null;\s*const placements=r478PlanHazardRooms\(world,floor,count,choices,emergency,intended,blocked\);/;
assert.match(systems,safeProductionPlanner,"production installation must use the safe planner with the run-aware R505 schedule");
assert.doesNotMatch(systems.replace("r492GalleryTypes(floor,count,run):null;","r492GalleryTypes(floor,count):null;"),safeProductionPlanner,"dropping campaign state must fail");
assert.doesNotMatch(systems.replace("const intended=floor>=5?r492GalleryTypes(floor,count,run):null;","const intended=floor>=5?r486GalleryTypes(floor,count):null;"),safeProductionPlanner,"stale scheduler must fail");
assert.doesNotMatch(systems.replace("const placements=r478PlanHazardRooms(world,floor,count,choices,emergency,intended,blocked);","const placements=r478PlanHazardRooms(world,floor,count,choices,emergency,intended,null);"),safeProductionPlanner,"dropping blocked cells must fail");
assert.match(systems,/const hazard=\{r298ArrowMechanism:mechanism\.length>0,id:primary\?[^\n]+roomId:room\.id,type,cells,groups,[^\n]+\};\s*host\.hazardRooms\.push\(hazard\);room\.dedicatedHazard=true;room\.hazardType=type/,"normal and emergency galleries must be owned by marked hazard rooms");
assert.match(systems,/R67 intentionally does not restore ordinary FIRE\/SPIKE\/SHOCK traps/,"the base decorator must document the retired ordinary-trap boundary");
assert.match(stage6,/hostState\.traps=\[\];[\s\S]*ensureDedicatedHazard\(worldState,hostState,runState,profile,seed\)/,"Stage 6 must clear ordinary traps and then preserve/restore only a dedicated hazard room");
assert.doesNotMatch(stage6,/reconcileTrapFamilies\(hostState,seed,worldState,\{\.\.\.profile,floor\}\);/,"Stage 6 must not invoke the legacy ordinary trap-family restoration path");
assert.match(stage6,/function ensureDedicatedHazard\([\s\S]*SYS\.r490EnsureSafeEmergencyGallery\(worldState,hostState,floorOf\(runState\),"stage6"\)/,"Stage 6 must delegate emergency placement to the shared safe gallery owner");
const context=vm.createContext({window:{CCG_CONFIG:{},CCGProgression:{},CCGWorld:{roomAt:(w,x,y)=>w.rooms.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id??-1}}});
vm.runInContext(systems,context);
const ensure=context.window.CCGSystems.r490EnsureSafeEmergencyGallery;
const emergencyFixture=()=>{
  const rooms=[{id:0,x:2,y:2,w:6,h:6,depth:0},{id:1,x:12,y:2,w:8,h:8,depth:3},{id:2,x:24,y:2,w:6,h:6,depth:4}];
  const map=Array.from({length:16},()=>Array(35).fill(1));
  for(const r of rooms)for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)map[y][x]=0;
  for(let x=8;x<=24;x++)map[5][x]=0;
  return {world:{rooms,map,startRoomId:0,exitRoomId:2},host:{hazardRooms:[],doors:[{x:12,y:5}],items:[{x:16,y:6}]}};
};
{
  const {world,host}=emergencyFixture();
  assert.equal(ensure(world,host,1),true);
  const [hazard]=host.hazardRooms,[q]=hazard.cells;
  assert.equal(hazard.roomId,1);assert.equal(hazard.r490SafeEmergencyGallery,true);
  assert.ok(Math.abs(q.x-12)+Math.abs(q.y-5)>2);
  assert.ok(Math.max(Math.abs(q.x-16),Math.abs(q.y-6))>1);
  assert.equal(world.rooms[1].dedicatedHazard,true);
  assert.equal(ensure(world,host,1),false,'must not duplicate an existing gallery');
}
for(const reason of ['shallow','sanctuary','roomless-only','blocked','cleansed']){
  const {world,host}=emergencyFixture();
  if(reason==='shallow')world.rooms[1].depth=2;
  if(reason==='sanctuary')world.rooms[1].sanctuary=true;
  if(reason==='roomless-only')world.rooms.splice(1,1);
  if(reason==='blocked')for(let y=2;y<=10;y++)for(let x=12;x<=20;x++)host.items.push({x,y});
  if(reason==='cleansed')host.hazardRooms.push({v142WardenCleansed:true,cells:[]});
  assert.equal(ensure(world,host,1),false,reason+' must not force an unsafe gallery');
  assert.equal(host.hazardRooms.some(h=>h.cells.length>0),false);
}
assert.match(systems,/function hazardCellState\(hazard,x,y,elapsed=0\)/,"dedicated hazards must use the canonical warning/active phase resolver");
assert.match(render,/function drawDedicatedHazards\(\)[\s\S]*SYS\.hazardCellState\(hazard,cell\.x,cell\.y,elapsed\)/,"dedicated hazard presentation must use the same canonical warning/active phase resolver");

assert.match(play,/function updateActiveTrapContacts\(source="simulation"\)/,"r58 must expose one global floor-trap contact-cycle owner");
assert.match(play,/function updateActiveTrapContacts\(source="simulation"\)[\s\S]*rearmInactiveTrapContacts\(\)/,"the global cycle must rearm completed/inactive contacts before checking active occupancy");
assert.match(play,/authoritativeDamagePlayer\(p,1,false,`\$\{String\(t\.kind\|\|"floor"\)\} trap`\)/,"validated floor-trap damage must remain exactly one canonical damage unit");
assert.match(play,/const damageSource=String\(source\|\|"enemy"\),trapDamage=\/trap\/i\.test\(damageSource\),environmentDamage=[\s\S]*if\(!trapDamage&&p\.armor>0\)/,"floor-trap HEALTH damage must bypass armour without consuming it while ordinary damage retains armour");
assert.match(play,/const healthLost=afterHealth<beforeHealth,deathRecorded=afterDeaths>beforeDeaths,verified=\(healthLost\|\|deathRecorded\)&&\/trap\/i\.test\(damageSource\)/,"trap verification must require real HEALTH loss or a canonical death transition");
assert.match(play,/if\(!verified\)\{p\.invuln=beforeInvuln;authoritativeTrapState\.damageRetries\+\+;return false\}[\s\S]*trapCycleHits\.set\(key,cycle\)/,"an active contact may latch only after verified HEALTH/death while failed contacts restore prior invulnerability and remain retryable");
assert.match(play,/if\(trapCycleHits\.get\(key\)===cycle\)\{authoritativeTrapState\.trapContactBlocks\+\+;return false\}/,"the same player/trap active cycle must not double-hit and must remain observable in canonical diagnostics");
assert.match(play,/trapCycleId\(t,now\)!==cycle[\s\S]*trapCycleHits\.delete\(key\)/,"the next mathematical trap cycle must rearm even if no inactive frame was sampled");

assert.match(play,/updateActiveTrapContacts\("simulation-post"\);/,"every live gameplay simulation frame must check occupied floor traps through the authoritative post-encounter r58 core");
assert.doesNotMatch(play,/t\.kind==="shock"[\s\S]{0,120}(?:hurtPlayer|damageValidatedTrapContact)/,"shock traps must not use a separate damage rule");
assert.doesNotMatch(play,/t\.kind==="spike"[\s\S]{0,120}(?:hurtPlayer|damageValidatedTrapContact)/,"spike traps must not use a separate damage rule");
assert.doesNotMatch(play,/t\.kind==="fire"[\s\S]{0,120}(?:hurtPlayer|damageValidatedTrapContact)/,"fire traps must not use a separate damage rule");

console.log("C64 Dungeon Carnage R67 dedicated-hazard-only activation contract passed.");
