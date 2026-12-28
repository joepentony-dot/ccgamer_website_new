import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const source=read("game-local-runtime.js"),i=source.indexOf("function r297AutoTorchPickup("),j=source.indexOf("function floorItemCarryCandidate(",i);
assert.ok(i>=0&&j>i);
const box={window:{},Math,Date,console};vm.createContext(box);
for(const name of ["config.js","progression.js"])vm.runInContext(read(name),box);
const P=box.window.CCGProgression;
const C={player:{torchMs:56000}},run={alert:0},document={body:{dataset:{}}},p={torchMs:0,torchBonusMs:1000};
let effects=0,checks=0;
const api=new Function("C","run","document","S","showToast","PGR",source.slice(i,j)+"return {r297AutoTorchPickup,r297IgniteCollectedTorch,floorItemNeedsSlot}")(C,run,document,{sfx(){effects++}},()=>{},P);
const ok=(v,m)=>{assert.ok(v,m);checks++};
for(const item of [{kind:"torch"},{kind:"loot",loot:{kind:"torch"}}]){
 ok(api.r297AutoTorchPickup(item),"ordinary torch");
 ok(!api.floorItemNeedsSlot(item),"no backpack slot");
}
for(const item of [{kind:"torch",r115TrialSupply:true},{kind:"carried",carriedItem:{kind:"torch"}},{kind:"loot",loot:{kind:"torch",r115TrialSupply:true}},{kind:"potion"}]){
 ok(!api.r297AutoTorchPickup(item),"preserve manual reserves");
 ok(api.floorItemNeedsSlot(item),"normal capacity applies");
}
document.body.dataset.tutorialActive="true";ok(!api.r297AutoTorchPickup({kind:"torch"})&&api.floorItemNeedsSlot({kind:"torch"}),"tutorial Q preserved");delete document.body.dataset.tutorialActive;
api.r297IgniteCollectedTorch(p);ok(p.torchMs===57000&&run.alert===10&&effects===1,"first light");
p.torchMs=12345;api.r297IgniteCollectedTorch(p);ok(p.torchMs===69345&&run.alert===20&&effects===2,"full extension");
run.alert=98;api.r297IgniteCollectedTorch(p);ok(run.alert===100,"alert cap");
// Exercise the actual chest preflight with the same runtime torch predicate.
const stability=read("v10-42-r1-stability.js");
const ci=stability.indexOf("function chestInventoryCanTake("),cj=stability.indexOf("function chestPlayerStillActive(",ci);
assert.ok(ci>=0&&cj>ci);
let capacityChecks=0,hasCapacity=false;
const canTake=new Function("CARRIED_CHEST_LOOT","PGR","r297AutoTorchPickup",stability.slice(ci,cj)+"return chestInventoryCanTake")(
 new Set(["potion","torch","teleport","banishment","artefact"]),
 {portableSupply:P.portableSupply,inventoryCanAdd(){capacityChecks++;return hasCapacity}},api.r297AutoTorchPickup);
ok(canTake(p,{kind:"torch"})&&capacityChecks===0,"ordinary torch chest bypasses full backpack");
ok(!canTake(p,{kind:"torch",r115TrialSupply:true})&&capacityChecks===1,"reserve chest still blocked");
document.body.dataset.tutorialActive="true";
ok(!canTake(p,{kind:"torch"})&&capacityChecks===2,"tutorial chest still blocked");
hasCapacity=true;
ok(canTake(p,{kind:"torch"})&&capacityChecks===3,"tutorial torch can be carried");
delete document.body.dataset.tutorialActive;
hasCapacity=false;
ok(!canTake(p,{kind:"potion"})&&capacityChecks===4,"other carried loot still blocked");
ok(canTake(p,{kind:"armour"})&&capacityChecks===4,"non-carried loot unaffected");
// R488 base capacities measured against all sack tiers and each main consumable.
for(let tier=0;tier<=3;tier++){
 const player={magicSacks:tier,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
 for(const [kind,base] of [["potion",10],["torch",5],["teleport",10],["mapReveal",2],["banishment",1]]){
  const limit=kind==="banishment"?1:base+tier;ok(P.stackLimit({kind},player)===limit,"stack limit "+kind);
 }
 for(const [kind,base] of [["potion",10],["torch",5],["teleport",10]]){
  const limit=base+tier;
  player.inventory=Array.from({length:4},(_,n)=>({kind:"spare"+n,qty:1}));
  player.inventory.push({kind,qty:limit-1});
  ok(P.inventoryCanAdd(player,{kind,qty:1}),"remaining capacity "+kind);
  ok(!P.inventoryCanAdd(player,{kind,qty:2}),"reject multi-quantity overflow "+kind);
  ok(!P.inventoryAdd(player,{kind,qty:2}),"atomic failed add "+kind);
  ok(P.inventoryKindCount(player,kind)===limit-1,"failed add preserves quantity "+kind);
  ok(P.inventoryAdd(player,{kind,qty:1}),"merge into full bag "+kind);
  ok(!P.inventoryCanAdd(player,{kind,qty:1}),"full stack "+kind);
  ok(P.inventoryKindCount(player,kind)===limit,"full stack quantity "+kind);
  const oldLimit=kind==="torch"?3:5,oldPack={...player,inventory:[{kind,qty:oldLimit},{kind,qty:oldLimit},{kind,qty:1}]};
  const restored=JSON.parse(JSON.stringify(oldPack));P.compactInventory(restored);
  ok(P.inventoryKindCount(restored,kind)===oldLimit*2+1,"legacy save quantity preservation "+kind);
  ok(restored.inventory.length===Math.ceil((oldLimit*2+1)/limit),"legacy save compacts into new limits "+kind);
  ok(restored.inventory.every(x=>x.qty<=limit),"never exceeds revised limit "+kind);
 }
 ok(!P.inventoryCanAdd(player,{kind:"banishment",qty:2}),"single charge");
}
console.log("R297 auto-torch and inventory capacity PASS",checks);
