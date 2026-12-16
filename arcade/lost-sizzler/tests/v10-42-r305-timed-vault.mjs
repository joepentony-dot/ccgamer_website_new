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

 // R336: actual reward and claim owners; fixed prizes remain compatible.
const prizeStart=src.indexOf("  function r336VaultReward("),prizeEnd=src.indexOf("  function r305InstallVault(",prizeStart);
const claimSrc=read("game-play.js"),claimStart=claimSrc.indexOf("function r310ClaimAdventureCache("),claimEnd=claimSrc.indexOf("function openChest(",claimStart);
const tickStart=src.indexOf("  function r305VaultTick("),tickEnd=src.indexOf("  // R308:",tickStart);
assert.ok(prizeStart>=0&&prizeEnd>prizeStart&&claimStart>=0&&claimEnd>claimStart&&tickStart>=0&&tickEnd>tickStart);
const varied=new Function("PGR",src.slice(prizeStart,prizeEnd)+src.slice(tickStart,tickEnd)+claimSrc.slice(claimStart,claimEnd)+";return {reward:r336VaultReward,tick:r305VaultTick,claim:r310ClaimAdventureCache}")(P);
const kinds=new Set();
for(let seed=0;seed<30;seed++){
 const run={seed:"r336-"+seed,floor:11,gold:8},loot=varied.reward(run);
 assert.deepEqual(varied.reward({...run}),loot);kinds.add(loot.kind);
 assert.ok(loot.kind==="potion"?loot.qty===2:P.portableSupplyPool(run).includes(loot.kind)&&loot.qty===1);
 const cache={id:"cache",active:true,r305VaultCache:true,r336VariedVault:true,loot};
 const p={inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
 const cap=P.inventoryCapacity(p);p.inventory=Array.from({length:cap},(_,i)=>({kind:"wearable",name:"gear"+i,qty:1}));
 const before=JSON.stringify(p.inventory);
 assert.equal(varied.claim(p,cache,P),false);assert.equal(JSON.stringify(p.inventory),before);
 p.inventory.pop();assert.equal(varied.claim(p,cache,P),true);
 assert.equal(P.inventoryKindCount(p,loot.kind),loot.qty);
}
assert.ok(kinds.size>=4);
for(const [remaining,opened,bonus,special] of [[10000,true,3,false],[9999,true,0,false],[0,false,0,false],[10000,true,0,true]]){
 const run={seed:"bonus",floor:11,gold:8,...(special?{specialMode:"test"}:{})};
 const cache={id:"c",opened,active:true},h={r305Vault:{phase:"running",cacheId:"c",remaining,limit:20000,fastBonus:3,bonusAwarded:0},chests:[cache]};
 assert.equal(varied.tick(h,1,run),opened?"won":"expired");
 assert.equal(run.gold,8+bonus);assert.equal(h.r305Vault.bonusAwarded,bonus);
 assert.equal(varied.tick(h,1,run),null);assert.equal(run.gold,8+bonus);
}
console.log("R336 varied vault rewards, inventory refusal and speed bonus PASS",kinds.size);
