import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const source=read("game-local-runtime.js"),i=source.indexOf("function r297AutoTorchPickup("),j=source.indexOf("function floorItemCarryCandidate(",i);
assert.ok(i>=0&&j>i);
const C={player:{torchMs:56000}},run={alert:0},document={body:{dataset:{}}},p={torchMs:0,torchBonusMs:1000};
let effects=0,checks=0;
const api=new Function("C","run","document","S","showToast",source.slice(i,j)+"return {r297AutoTorchPickup,r297IgniteCollectedTorch,floorItemNeedsSlot}")(C,run,document,{sfx(){effects++}},()=>{});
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
const box={window:{},Math,Date,console};vm.createContext(box);
for(const name of ["config.js","progression.js"])vm.runInContext(read(name),box);
const P=box.window.CCGProgression;
for(let tier=0;tier<=3;tier++){
 const player={magicSacks:tier,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
 for(const [kind,base] of [["potion",5],["torch",3],["teleport",5],["mapReveal",2],["banishment",1]]){
  const limit=kind==="banishment"?1:base+tier;ok(P.stackLimit({kind},player)===limit,"stack limit "+kind);
 }
 for(let n=0;n<4;n++)player.inventory.push({kind:"spare"+n,qty:1});
 player.inventory.push({kind:"potion",qty:4+tier});
 ok(P.inventoryCanAdd(player,{kind:"potion",qty:1}),"remaining capacity");
 ok(!P.inventoryCanAdd(player,{kind:"potion",qty:2}),"reject multi-quantity overflow");
 ok(P.inventoryAdd(player,{kind:"potion",qty:1}),"merge into full bag");
 ok(!P.inventoryCanAdd(player,{kind:"potion",qty:1}),"full stack");
 ok(!P.inventoryCanAdd(player,{kind:"banishment",qty:2}),"single charge");
}
console.log("R297 auto-torch and inventory capacity PASS",checks);
