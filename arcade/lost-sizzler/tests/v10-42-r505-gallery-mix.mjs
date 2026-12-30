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
  if(kind==="r510")delete run.r511MawMix;
  if(kind==="r505")delete run.r507AlarmMix;
  if(kind==="r514")delete run.r517GravewheelMix;
  if(kind==="reload"){
    const saved=JSON.parse(JSON.stringify(P.makeCheckpoint(run,null,null,0)));
    assert.equal(saved.run.r505GalleryMix,1);
    assert.equal(saved.run.r507AlarmMix,1);
    assert.equal(saved.run.r511MawMix,1);
    assert.equal(saved.run.r517GravewheelMix,1);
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
  if(floor===13){
    const previous=generate(seed,floor,"r514");
    assert.deepEqual(types(previous),expected,label+" R514 save schedule");
    if((W.hashString(seed+"-R517-GRAVEWHEEL-F13")>>>12)%4===0){
      expected[3]="gravewheel";
      const reload=generate(seed,floor,"reload"),daily=generate(seed,floor,"daily");
      assert.deepEqual(reload.host.hazardRooms,current.host.hazardRooms,label+" Gravewheel checkpoint");
      assert.deepEqual(daily.host.hazardRooms,legacy.host.hazardRooms,label+" daily floor 13");
      const wheel=current.host.hazardRooms[3],forbidden=S.lootForbiddenCells(current.host);
      assert.equal(wheel.title,"GRAVEWHEEL CHAMBER");
      assert.equal(wheel.cells.length,wheel.groups*4);
      assert.ok(wheel.cells.every(c=>c.r485Length===4&&forbidden.has(c.x+","+c.y)));
    }else assert.deepEqual(current.host.hazardRooms,previous.host.hazardRooms,label+" R514 layout retained");
  }
  if(floor===14){
    const previous=generate(seed,floor,"r505");
    assert.deepEqual(types(previous),expected,label+" R505 save schedule");
    // These two fixtures exercise the new alarm option. All other rolls stay identical.
    if(i===0||i===4)expected[3]="alarmConduit";
    else assert.deepEqual(current.host.hazardRooms,previous.host.hazardRooms,label+" retained layout");
  }
  if(floor===15){
    const previous=generate(seed,floor,"r510");
    assert.deepEqual(types(previous),expected,label+" R510 save schedule");
    if(i===5){
      expected[3]="ironMaw";
      const reload=generate(seed,floor,"reload"),daily=generate(seed,floor,"daily");
      assert.deepEqual(reload.host.hazardRooms,current.host.hazardRooms,label+" jaw checkpoint");
      assert.deepEqual(daily.host.hazardRooms,legacy.host.hazardRooms,label+" daily floor 15");
      const maw=current.host.hazardRooms[3],forbidden=S.lootForbiddenCells(current.host);
      assert.equal(maw.title,"IRON MAW GALLERY");
      assert.equal(maw.cells.length,maw.groups*3);
      assert.ok(maw.cells.every(c=>c.r485Length===3&&forbidden.has(c.x+","+c.y)));
    }else assert.deepEqual(current.host.hazardRooms,previous.host.hazardRooms,label+" R510 layout retained");
  }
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
  if(expected[3]==="alarmConduit"){
    const alarm=current.host.hazardRooms[3];
    assert.equal(alarm.title,"ALARM CONDUIT GALLERY");
    assert.equal(alarm.period,3700);
    assert.ok(alarm.cells.every(c=>c.r485Length===3&&S.lootForbiddenCells(current.host).has(c.x+","+c.y)));
  }
  if(i===0){
    const reload=generate(seed,floor,"reload"), daily=generate(seed,floor,"daily");
    assert.deepEqual(reload.host.hazardRooms,current.host.hazardRooms,label+" checkpoint regeneration");
    assert.deepEqual(daily.host.hazardRooms,legacy.host.hazardRooms,label+" daily layout preserved");
  }
}
assert.ok(changes>0);
assert.ok(seen.get(13).has("gravewheel"),"new Floor 13 rollout exercised");
for(const kinds of seen.values())assert.ok(kinds.size>=2);
console.log("R505 deterministic late-gallery mixes, saved and daily compatibility PASS");
