import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P,CCGLostSizzlerV142R115FloorTrials:T}=box.window;
let installed=0;
for(let seed=0;seed<16;seed++){
 const run=P.makeRun({seed:"r341-brake-"+seed});let count=0;
 for(let f=6;f<=15;f++){
  run.floor=f;const w=W.generate(P.floorSeed(run));w.floor=f;const h=W.createHostState(w);S.decorate(w,h,run);
  if(!h.r341Brake)continue;installed++;count++;
  const v=h.r341Brake,sw=h.switches.find(q=>q.id===v.id),hz=h.hazardRooms.find(q=>q.id===v.hazardId),other=h.hazardRooms.find(q=>q!==hz),p={x:sw.x,y:sw.y,health:5};
  assert.ok(hz.r298ArrowMechanism&&hz.type==="arrows");assert.ok(W.playerWalkable(w.map,sw.x,sw.y,h));assert.ok(!h.hazardRooms.some(q=>q.cells.some(c=>c.x===sw.x&&c.y===sw.y)));
  assert.equal(T.useBrake(h,p,sw,true),false);assert.equal(T.useBrake(h,{...p,x:p.x+1},sw),false);
  assert.equal(T.useBrake(h,p,{...sw}),false);assert.equal(T.useBrake(h,p,sw),true);
  assert.equal(hz.r341Disabled,true);assert.equal(sw.active,false);assert.equal(v.phase,"disabled");assert.equal(T.useBrake(h,p,sw),false);
  if(other)assert.equal(other.r341Disabled,undefined);
  for(const c of hz.cells.slice(0,5))for(const elapsed of [0,800,1200,4500]){const state=S.hazardCellState(hz,c.x,c.y,elapsed);assert.equal(state.active,false);assert.equal(state.warning,false);assert.equal(state.firing,false)}
 }
 assert.ok(count<=1);
}
assert.ok(installed>=8);
const play=read("game-play.js"),i=play.indexOf("function r298SweptArrowCycle("),j=play.indexOf("function updateDedicatedHazards(",i);
assert.ok(i>=0&&j>i);
const sweep=new Function(play.slice(i,j)+"return r298SweptArrowCycle")();
const hz={type:"arrows",r298ArrowMechanism:true,period:2050,warningMs:780,activeMs:560,phase:0,cells:[{x:0,y:2,group:0,direction:1,laneStart:0,laneEnd:3}]};
assert.equal(sweep(hz,0,2,779,800),0);assert.equal(sweep({...hz,r341Disabled:true},0,2,779,800),null);
console.log("R341 seeded crossbow brake, single mechanism ownership, no swept contact after disarm PASS",installed);
