import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P}=box.window;
const make=(run,floor)=>{run.floor=floor;const world=W.generate(P.floorSeed(run));world.floor=floor;const h=W.createHostState(world);S.decorate(world,h,run);return {world,h}};
let placed=0;
for(let i=0;i<24;i++){
 const run=P.makeRun({seed:"r305-vault-"+i});let count=0;
 for(const floor of [5,7,9,11,12,14]){
  const {h,world}=make(run,floor),v=h.r305Vault;if(!v)continue;
  count++;placed++;
  const pad=h.switches.find(x=>x.id===v.padId),cache=h.chests.find(x=>x.id===v.cacheId);
  assert.ok(pad.roomId!==cache.roomId&&pad.active&&!cache.active);
  assert.ok(v.routeSteps>=12&&v.routeSteps<=26);
  assert.equal(v.phase,"ready");assert.equal(run.r305VaultFloor,floor);
  assert.equal(v.limit,15000+v.routeSteps*700);
  assert.ok(W.playerWalkable(world.map,pad.x,pad.y,h)&&W.playerWalkable(world.map,cache.x,cache.y,h));
  const replay=make(JSON.parse(JSON.stringify(run)),floor).h;
  assert.equal(JSON.stringify(replay.r305Vault),JSON.stringify(v));
  assert.equal(JSON.stringify(replay.switches.find(x=>x.id===v.padId)),JSON.stringify(pad));
  assert.equal(JSON.stringify(replay.chests.find(x=>x.id===v.cacheId)),JSON.stringify(cache));
 }
 assert.ok(count<=1);
}
assert.ok(placed>=20);
const src=read("v10-42-r115-floor-trials.js"),i=src.indexOf("  function r305VaultStart("),j=src.indexOf("  const baseDecorate=",i);
assert.ok(i>=0&&j>i);
const api=new Function(src.slice(i,j)+"return {start:r305VaultStart,tick:r305VaultTick,guidance:r305VaultGuidance}")();
for(const win of [true,false]){
 const sw={id:"pad",x:1,y:1,active:true,r305VaultPad:true},cache={id:"cache",x:5,y:7,active:false},host={r305Vault:{phase:"ready",padId:"pad",cacheId:"cache",limit:20000},chests:[cache]},act=s=>{s.active=false;s.toggled=true;return true};
 assert.equal(api.start(host,sw,{x:1,y:1},true,act),false);
 assert.equal(api.start(host,sw,{x:2,y:1},false,act),false);
 assert.equal(api.start(host,sw,{x:1,y:1},false,act),true);
 assert.equal(cache.active,true);assert.equal(api.guidance(host,{x:1,y:1}),"SOUTH-EAST");
 assert.equal(api.start(host,sw,{x:1,y:1},false,act),false);
 assert.equal(api.tick(host,19999),null);assert.equal(host.r305Vault.remaining,1);
 if(win)cache.opened=true;
 assert.equal(api.tick(host,1),win?"won":"expired");
 if(!win)assert.equal(cache.active,false);
 assert.equal(api.tick(host,1000),null);
}
console.log("R305 optional timed vault placement, one-per-campaign, save regeneration, expiry and success PASS",placed);
