import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P,CCGLostSizzlerV142R115FloorTrials:T}=box.window;
const eligible=[7,9,10,12,13,15],byFloor={};let installed=0;
for(let seed=0;seed<16;seed++){
 const run=P.makeRun({seed:"r403-generated-"+seed});let count=0;
 for(const f of eligible){
  run.floor=f;const w=W.generate(P.floorSeed(run));w.floor=f;const h=W.createHostState(w);S.decorate(w,h,run);
  if(!h.r403Salvage)continue;
  count++;installed++;byFloor[f]=(byFloor[f]||0)+1;
  const v=h.r403Salvage,rows=h.switches.filter(q=>q.r403Salvage);
  assert.equal(rows.length,2);assert.equal(v.options.length,2);assert.notEqual(v.options[0],v.options[1]);
  assert.ok(rows.every(q=>q.roomId===v.roomId&&W.playerWalkable(w.map,q.x,q.y,h)));
  assert.equal(Math.abs(rows[0].x-rows[1].x)+Math.abs(rows[0].y-rows[1].y),2);
  assert.ok(rows[0].x===rows[1].x||rows[0].y===rows[1].y);
  assert.ok(!w.rooms[v.roomId].sanctuary&&!w.rooms[v.roomId].optional);
  for(const q of rows){
   assert.ok(!h.hazardRooms?.some(hz=>hz.cells?.some(c=>c.x===q.x&&c.y===q.y)));
   assert.ok(![...(h.items||[]),...(h.chests||[]),...(h.traps||[]),...(h.doors||[]),...(h.blockingDecor||[])].some(c=>c.x===q.x&&c.y===q.y));
  }
  const saved=JSON.stringify(run),regen=JSON.parse(saved),w2=W.generate(P.floorSeed(regen));w2.floor=f;const h2=W.createHostState(w2);S.decorate(w2,h2,regen);
  assert.equal(JSON.stringify(h2.r403Salvage),JSON.stringify(v));
  assert.equal(JSON.stringify(h2.switches.filter(q=>q.r403Salvage)),JSON.stringify(rows));
  const objective=JSON.stringify(h.objective),gold=run.gold,score=run.score,sw=rows[0],p={x:sw.x,y:sw.y,health:5,inventorySlots:5,inventoryCapacityVersion:2,inventory:Array.from({length:5},(_,i)=>({kind:"wearable",slot:"head",name:"Test helmet "+i,qty:1}))};
  assert.equal(T.claimSalvage(h,p,sw,true),null);
  assert.equal(T.claimSalvage(h,p,{...sw}),null);
  assert.equal(T.claimSalvage(h,p,sw).full,true);
  assert.equal(v.phase,"ready");assert.ok(rows.every(q=>q.active));assert.equal(p.inventory.length,5);
  p.inventory.pop();assert.equal(T.claimSalvage(h,p,sw).kind,sw.r403Salvage);assert.equal(P.inventoryKindCount(p,sw.r403Salvage),1);
  assert.equal(v.phase,"claimed");assert.ok(rows.every(q=>!q.active));assert.equal(T.claimSalvage(h,p,rows[1]),null);
  assert.equal(JSON.stringify(h.objective),objective);assert.equal(run.gold,gold);assert.equal(run.score,score);
 }
 assert.ok(count<=1);
}
assert.ok(installed>=12);assert.ok(Object.keys(byFloor).length>=3);
console.log("R403 real generated-world salvage and canonical inventory PASS",installed,JSON.stringify(byFloor));
