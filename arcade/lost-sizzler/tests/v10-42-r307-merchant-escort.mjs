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
  assert.equal(W.roomAt(world,m.targetX,m.targetY),m.targetRoomId);
  assert.ok(S.inSanctuary(world,m.targetX,m.targetY)&&W.playerWalkable(world.map,m.targetX,m.targetY,h));
  assert.ok(W.playerWalkable(world.map,m.x,m.y,h));
  assert.equal(JSON.stringify(make(JSON.parse(JSON.stringify(run)),floor).h.r307Merchant),JSON.stringify(m));
  m.phase="following";const hint=box.window.CCGLostSizzlerV142R115FloorTrials.escortGuidance(world,h,{x:m.x,y:m.y,health:5},100);
  assert.ok(/^SANCTUARY — (?:OPEN DOOR )?(?:NORTH|EAST|SOUTH|WEST) · \d+ STEPS$/.test(hint),hint);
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

const first=src.indexOf("  function r342EscortGuidance("),last=src.indexOf("  function r307Recruit(",first);
assert.ok(first>=0&&last>first);
const guidance=new Function("SYS","W",src.slice(first,last)+"return r342EscortGuidance")({inSanctuary:(w,x,y)=>x>=8},{roomAt:(w,x)=>x>=8?1:0});
const mh={r307Merchant:{phase:"following",x:2,y:3,targetX:8,targetY:3}},calls=[];
const route=(w,h,p,t)=>{calls.push(t);return "EAST · 6 STEPS"};
const f=(x,y=3)=>({x,y,health:5});
assert.equal(guidance({},mh,f(3),100,route),"SANCTUARY — EAST · 6 STEPS");
assert.equal(JSON.stringify(calls.pop()),JSON.stringify({x:8,y:3}));
assert.equal(guidance({},mh,f(6),100,route),"MERCHANT BEHIND — EAST · 6 STEPS");
assert.equal(calls.pop(),mh.r307Merchant);
mh.r307Merchant.x=7;assert.equal(guidance({},mh,f(8),100,route),"WAIT FOR MERCHANT");
mh.r307Merchant.x=8;assert.equal(guidance({},mh,f(9),100,route),"ESCORT — SAFE");
mh.r307Merchant.x=2;assert.equal(guidance({},mh,f(3),100,()=>"ROUTE BLOCKED"),"ESCORT — FIND ANOTHER SANCTUARY");
mh.r307Merchant.targetX=undefined;assert.equal(guidance({},mh,f(3),100,route),"ESCORT — FIND A SANCTUARY");
mh.r307Merchant.phase="rescued";assert.equal(guidance({},mh,f(3),100,route),"");
console.log("R342 merchant escort route guidance and separated leader recovery PASS");
