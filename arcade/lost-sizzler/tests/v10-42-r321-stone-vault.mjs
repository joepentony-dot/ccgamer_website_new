import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P,CCGLostSizzlerV142R115FloorTrials:T}=box.window;
let placed=0;
for(let seed=0;seed<16;seed++){
 const run=P.makeRun({seed:"r321-stone-"+seed});let count=0;
 for(const floor of [6,9,11,13,15]){
  run.floor=floor;const w=W.generate(P.floorSeed(run));w.floor=floor;const h=W.createHostState(w);S.decorate(w,h,run);
  const v=h.r321Stone;if(!v)continue;placed++;count++;
  const cache=h.chests.find(q=>q.id===v.cacheId),reset=h.switches.find(q=>q.id===v.resetId),p={x:v.block.x-1,y:v.block.y,health:10};
  assert.ok(cache&&!cache.active&&reset.active&&P.portableSupply(cache.loot.kind));
  assert.equal(W.playerWalkable(w.map,v.block.x,v.block.y,h),false);
  assert.equal(T.pushStone(w,h,p,1,0,[p,{...v.track[1],health:5}]),false);
  assert.equal(v.moves,0);assert.equal(T.pushStone(w,h,p,1,0,[p]),"moved");assert.equal(v.moves,1);
  const rp={x:reset.x,y:reset.y,health:10};
  assert.equal(T.resetStone(w,h,rp,reset,true,[rp]),false);
  assert.equal(T.resetStone(w,h,rp,reset,false,[rp,{...v.track[0],health:5}]),false);
  assert.equal(T.resetStone(w,h,rp,reset,false,[rp]),true);assert.equal(v.moves,0);
  assert.equal(T.pushStone(w,h,p,1,0,[p]),"moved");
  p.x=v.block.x;p.y=v.block.y-1;
  assert.equal(T.pushStone(w,h,p,0,1,[p]),"solved");assert.equal(cache.active,true);
  assert.equal(reset.active,false);assert.equal(T.resetStone(w,h,rp,reset,false,[rp]),false);
  assert.equal(W.playerWalkable(w.map,v.plate.x,v.plate.y,h),false);
  p.x=v.block.x;p.y=v.block.y-1;assert.equal(T.pushStone(w,h,p,0,1,[p]),false);
 }
 assert.ok(count<=1);
}
assert.ok(placed>=8);
assert.ok(read("game-play.js").includes("pushStone?.(world,host,p,dx,dy,localPlayers())"));
assert.ok(read("game-render.js").includes("r321DrawStoneVault();"));
console.log("R321 generated stone vault, collision, reset, solution and reward PASS",placed);
