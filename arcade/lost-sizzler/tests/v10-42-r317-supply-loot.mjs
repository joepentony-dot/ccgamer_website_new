import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const PGR=window.CCGProgression,seen=new Set();
for(let floor=1;floor<=15;floor++)for(let i=0;i<80;i++){
 const r={seed:"r317-"+i,floor},pool=PGR.portableSupplyPool(r),loot=PGR.portableLootForFloor(r,"ground");
 if(floor<3){assert.equal(loot,null);continue}
 assert.ok(pool.includes(loot.kind));assert.equal(loot.qty,1);assert.equal(PGR.portableLootForFloor(r,"ground").kind,loot.kind);seen.add(loot.kind);
}
assert.equal(seen.size,7);
for(const r of [{floor:7,daily:true},{floor:7,specialMode:"horde"},{floor:7,tutorial:true}])assert.equal(PGR.portableLootForFloor(r,"ground"),null);
let chestSupplies=0;
for(let i=0;i<300;i++){
 const r={floor:8,seed:"chest-"+i},chest={id:"chest1",depth:2};
 const roll=()=>.65,loot=PGR.lootForChest(chest,r,roll);
 if(PGR.portableSupply(loot.kind))chestSupplies++;
 assert.equal(PGR.lootForChest({...chest,weightBridgeReward:true},r,roll).kind,"ammo");
 assert.equal(PGR.lootForChest(chest,r,()=>.99).kind,"artefact");
}
assert.ok(chestSupplies>50&&chestSupplies<150);
const g=read("game-play.js"),w=read("v10-42-r1-stability.js"),a=g.indexOf("function chestScoreReward("),b=g.indexOf("function tryChest(",a),c=w.indexOf("  try{\n    if(typeof applyLoot"),d=w.indexOf("  function isDossierVisible()",c),e=w.indexOf("function chestLootName("),f=w.indexOf("function chestPlayerStillActive(",e);
// Extract the same feedback generation and invalidation dependencies as
// the actual R1 wrapper so atomic supply refusal/retry remains exercised.
const h=w.indexOf("  let activeChestConfirmation="),hEnd=w.indexOf("\n",h),gStart=w.indexOf("  function stopChestConfirmationGuard("),gEnd=w.indexOf("  function chestToastOwner(",gStart);
assert.ok(a>=0&&b>a&&c>=0&&d>c&&e>=0&&f>e&&h>=0&&hEnd>h&&gStart>=0&&gEnd>gStart);
const make=new Function("PGR",`const host={doors:[],revision:0},run={stats:{chests:0}},performance={now:()=>100},window={},S={sfx(){}},P={},timers=[],diagnostics={chestLootRecoveries:0},appliedChestLoot=new WeakSet(),CARRIED_CHEST_LOOT=new Set(["potion","torch","teleport","banishment","artefact"]);let score=0,shake=0,mode="playing",applied=0;const safeNumber=n=>Number(n)||0,showToast=()=>{},floatText=()=>{},floatPickupText=()=>{},chestPlayerStillActive=()=>true,guardChestConfirmation=()=>{};let applyLoot=()=>{applied++};const setTimeout=f=>timers.push(f); `+g.slice(a,b)+w.slice(h,hEnd)+w.slice(e,f)+w.slice(gStart,gEnd)+w.slice(c,d)+`return {openChest,run,flush:()=>{while(timers.length)timers.shift()()},state:()=>({score,applied,recoveries:diagnostics.chestLootRecoveries})}`);
for(const kind of seen){
 const api=make(PGR),p={inventorySlots:5,inventoryCapacityVersion:2,inventory:[],bronzeKeys:1},cap=PGR.inventoryCapacity(p);
 p.inventory=Array.from({length:cap},(_,i)=>({kind:"wearable",name:"gear"+i,qty:1}));
 const chest={active:true,locked:true,loot:{kind,qty:1,name:PGR.portableSupply(kind).name}};
 assert.equal(api.openChest(p,chest),false);assert.equal(chest.active,true);assert.equal(p.bronzeKeys,1);assert.equal(api.state().score,0);
 p.inventory.pop();assert.equal(api.openChest(p,chest),true);assert.equal(p.bronzeKeys,0);assert.equal(PGR.inventoryKindCount(p,kind),1);
 api.flush();assert.equal(api.state().applied,0);assert.equal(api.state().recoveries,0);assert.equal(api.openChest(p,chest),true);assert.equal(PGR.inventoryKindCount(p,kind),1);
}
const src=read("game-local-runtime.js"),i=src.indexOf("function floorItemNeedsSlot("),j=src.indexOf("function resourcePickupBlock(",i);
const check=new Function("PGR","r297AutoTorchPickup",src.slice(i,j)+"return {floorItemNeedsSlot,inventoryFullForPickup}")(PGR,()=>false);
const full={inventorySlots:5,inventoryCapacityVersion:2,inventory:Array.from({length:5},()=>({kind:"wearable",qty:1}))};
for(const kind of seen){assert.equal(check.floorItemNeedsSlot({kind}),true);assert.equal(check.inventoryFullForPickup({kind},full),true);assert.equal(check.inventoryFullForPickup({kind:"loot",loot:{kind}},full),true)}
assert.ok(read("v10-42-r115-floor-trials.js").includes("r317PlaceSupplies(worldState,resolved,runState)"));
console.log("R317 seeded supply pool, protected loot, atomic chest and full-pack pickup PASS",chestSupplies);
