import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const PGR=window.CCGProgression;
const src=read("game-play.js"),i=src.indexOf("function chestScoreReward("),j=src.indexOf("function tryChest(",i);
assert.ok(i>=0&&j>i);
const make=new Function("PGR",`const host={doors:[],revision:0},run={stats:{chests:0}},performance={now:()=>100},window={},S={sfx(){}},P={},timers=[],toasts=[];let score=0,shake=0,mode="playing",applied=0;const showToast=(...a)=>toasts.push(a),floatText=()=>{},floatPickupText=()=>{},applyLoot=()=>{applied++},setTimeout=f=>timers.push(f); `+src.slice(i,j)+`return {openChest,host,run,toasts,flush:()=>{while(timers.length)timers.shift()()},state:()=>({score,applied})}`);
const total=(p,k)=>p.inventory.filter(x=>x.kind===k).reduce((n,x)=>n+x.qty,0);
for(const [flag,kind,qty] of [["r305VaultCache","potion",2],["r309RuneCache","mapReveal",1]]){
 const api=make(PGR),p={inventorySlots:5,inventoryCapacityVersion:2,inventory:[],bronzeKeys:0};
 const cap=PGR.inventoryCapacity(p),limit=PGR.stackLimit({kind},p);
 p.inventory=[{kind,qty:limit-qty+1},...Array.from({length:cap-1},(_,i)=>({kind:"wearable",name:"gear"+i,qty:1}))];
 const chest={active:true,locked:false,depth:6,[flag]:true,loot:{kind,qty,name:"Adventure reward",rarity:"GOLD MEDAL"}};
 const prior=JSON.stringify(p.inventory);
 assert.equal(api.openChest(p,chest),false);assert.equal(JSON.stringify(p.inventory),prior);assert.equal(chest.active,true);assert.equal(chest.opened,undefined);assert.equal(api.state().score,0);assert.equal(api.run.stats.chests,0);
 p.inventory.pop();const before=total(p,kind);
 assert.equal(api.openChest(p,chest),true);assert.equal(total(p,kind),before+qty);assert.equal(chest.active,false);assert.equal(chest.opened,true);assert.equal(api.run.stats.chests,1);assert.ok(api.state().score>0);
 const earned=api.state().score;api.flush();assert.equal(api.state().applied,0);assert.equal(total(p,kind),before+qty);
 assert.equal(api.openChest(p,chest),true);assert.equal(api.state().score,earned);assert.equal(total(p,kind),before+qty);
}
const api=make(PGR),p={inventory:[],bronzeKeys:0},normal={active:true,locked:false,loot:{kind:"ammo",amount:40,name:"Ammo"}};
assert.equal(api.openChest(p,normal),true);api.flush();assert.equal(api.state().applied,1);
console.log("R310 atomic adventure rewards, full bag retry and single chest score PASS");
