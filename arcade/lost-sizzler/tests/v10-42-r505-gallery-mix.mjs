import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const window={};
for(const name of ["config.js","world.js","progression.js","systems.js"]){
  new Function("window",readFileSync(new URL("../js/"+name,import.meta.url),"utf8"))(window);
}
const {CCGProgression:P,CCGWorld:W,CCGSystems:S}=window;
const initial={12:["arrows","crusher","aegisLattice","runeMine"],13:["arrows","echoSeal","arcRune","counterweight"],14:["arrows","flameJet","gasVent","siphonGrate"],15:["arrows","gloomPrism","arcRune","runeMine"]};
const alternatives={12:["runeMine","counterweight","siphonGrate"],13:["counterweight","crusher","runeMine"],14:["siphonGrate","counterweight","echoSeal"],15:["runeMine","flameJet","aegisLattice"]};
function generate(seed,floor,kind="new"){
  const run=P.makeRun({seed,daily:kind==="daily"});
  run.floor=floor;
  if(kind==="legacy")delete run.r505GalleryMix;
  if(kind==="reload"){
    const saved=JSON.parse(JSON.stringify(P.makeCheckpoint(run,null,null,0)));
    assert.equal(saved.run.r505GalleryMix,1);
    Object.assign(run,saved.run);
  }
  const world=W.generate(P.floorSeed(run));world.floor=floor;
  const host=W.createHostState(world);S.decorate(world,host,run);
  return {run,world,host};
}
const types=x=>x.host.hazardRooms.map(h=>h.type);
let changes=0;
const seen=new Map();
for(let i=0;i<8;i++)for(let floor=12;floor<=15;floor++){
  const seed="R505-VARIETY-"+i, label=seed+" floor "+floor;
  const legacy=generate(seed,floor,"legacy"), current=generate(seed,floor);
  const expected=initial[floor].slice();
  expected[3]=alternatives[floor][W.hashString(seed+"-R505-GALLERY-F"+floor)%3];
  assert.deepEqual(types(legacy),initial[floor],label+" old save schedule");
  assert.deepEqual(types(current),expected,label+" deterministic schedule");
  assert.equal(current.host.hazardRooms.length,4,label+" gallery budget");
  assert.equal(new Set(current.host.hazardRooms.map(h=>h.roomId)).size,4,label+" distinct rooms");
  const doors=new Set(current.host.doors.map(d=>d.x+","+d.y));
  assert.ok(current.host.hazardRooms.every(h=>h.cells.length&&h.cells.every(c=>!doors.has(c.x+","+c.y)&&current.world.map[c.y]?.[c.x]===0)),label+" legal gallery cells");
  assert.equal(current.host.sigilRoomId,legacy.host.sigilRoomId,label+" sigil chamber");
  assert.equal(current.host.objective.type,legacy.host.objective.type,label+" objective");
  if(expected[3]!==initial[floor][3])changes++;
  if(!seen.has(floor))seen.set(floor,new Set());
  seen.get(floor).add(expected[3]);
  if(i===0){
    const reload=generate(seed,floor,"reload"), daily=generate(seed,floor,"daily");
    assert.deepEqual(reload.host.hazardRooms,current.host.hazardRooms,label+" checkpoint regeneration");
    assert.deepEqual(daily.host.hazardRooms,legacy.host.hazardRooms,label+" daily layout preserved");
  }
}
assert.ok(changes>0);
for(const kinds of seen.values())assert.ok(kinds.size>=2);
console.log("R505 deterministic late-gallery mixes, saved and daily compatibility PASS");
