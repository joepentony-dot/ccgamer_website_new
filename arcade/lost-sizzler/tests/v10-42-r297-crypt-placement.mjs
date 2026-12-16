import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const box={window:{},console,Math,Date};vm.createContext(box);
for(const name of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(name),box,{filename:name});
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=box.window;
let checked=0;
for(let i=0;i<24;i++){
 const run=PGR.makeRun({seed:"r297-crypt-placement-"+i});run.floor=7;
 const world=W.generate(PGR.floorSeed(run)),host=W.createHostState(world);SYS.decorate(world,host,run);
 const t=host.floorTrial;assert.equal(t?.nodes?.length,10,"all ten objectives seed "+i);
 const hazards=new Set([...(host.traps||[]),...(host.hazardRooms||[]).flatMap(h=>h.cells||[])].map(o=>o.x+","+o.y));
 for(const n of t.nodes){
  assert.ok(!hazards.has(n.x+","+n.y));assert.ok(!host.hazardRooms.some(h=>h.roomId===n.roomId));
  assert.ok(W.walkable(world.map,n.x,n.y,host));
  assert.ok(!world.wallLights.some(l=>l.roomId===n.roomId));
  checked++;
 }
}
console.log("R297 actual base-generator crypt placement PASS",checked);
