import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P}=box.window;
const make=(run,floor)=>{run.floor=floor;const world=W.generate(P.floorSeed(run));world.floor=floor;const h=W.createHostState(world);S.decorate(world,h,run);return {world,h}};
let placed=0;
for(let i=0;i<20;i++){
 const run=P.makeRun({seed:"r307-merchant-"+i});let count=0;
 for(const floor of [6,10,12,13,15]){
  const {h,world}=make(run,floor),m=h.r307Merchant;if(!m)continue;
  count++;placed++;
  assert.ok(m.distance>=8&&m.distance<=28);
  assert.ok(world.sanctuaryRooms.includes(m.targetRoomId));
  assert.ok(W.playerWalkable(world.map,m.x,m.y,h));
  assert.equal(JSON.stringify(make(JSON.parse(JSON.stringify(run)),floor).h.r307Merchant),JSON.stringify(m));
 }
 assert.ok(count<=1);
}
assert.ok(placed>=16);
const src=read("v10-42-r115-floor-trials.js"),i=src.indexOf("  function r307Recruit("),j=src.indexOf("  const baseDecorate=",i);
assert.ok(i>=0&&j>i);
const api=new Function(src.slice(i,j)+"return {recruit:r307Recruit,tick:r307EscortTick}")();
const h={r307Merchant:{x:0,y:0,phase:"waiting",reward:5}},r={gold:8},p={x:1,y:0,health:5},adapter={inSanctuary:(w,x,y)=>x>=3,roomAt:(w,x,y)=>x>=3?1:0,pathStep:(w,h,m)=>({x:m.x+1,y:m.y}),walkable:()=>true,goldBalance:r=>r.gold};
assert.equal(api.recruit(h,{x:2,y:0,health:5}),false);
assert.equal(api.recruit(h,p),true);assert.equal(api.recruit(h,p),false);
p.x=4;assert.equal(api.tick({},h,r,[p],16,adapter),null);assert.equal(h.r307Merchant.x,1);
assert.equal(api.tick({},h,r,[p],100,adapter),null);assert.equal(h.r307Merchant.x,1);
assert.equal(api.tick({},h,r,[p],180,adapter),null);assert.equal(h.r307Merchant.x,2);
assert.equal(api.tick({},h,r,[p],280,adapter),"rescued");assert.equal(r.gold,13);
assert.equal(api.tick({},h,r,[p],280,adapter),null);assert.equal(r.gold,13);
console.log("R307 merchant escort placement, progress and single Gold reward PASS",placed);
