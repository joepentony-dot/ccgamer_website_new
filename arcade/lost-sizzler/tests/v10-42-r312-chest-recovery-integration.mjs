import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const PGR=window.CCGProgression,g=read("game-play.js"),w=read("v10-42-r1-stability.js");
const a=g.indexOf("function chestScoreReward("),b=g.indexOf("function tryChest(",a),c=w.indexOf("  try{\n    if(typeof applyLoot"),d=w.indexOf("  function isDossierVisible()",c),e=w.indexOf("function chestLootName("),f=w.indexOf("function chestPlayerStillActive(",e);
assert.ok(a>=0&&b>a&&c>=0&&d>c&&e>=0&&f>e);
const make=new Function("PGR",`const host={doors:[],revision:0},run={stats:{chests:0}},performance={now:()=>100},window={},S={sfx(){}},P={},timers=[],diagnostics={chestLootRecoveries:0},appliedChestLoot=new WeakSet(),CARRIED_CHEST_LOOT=new Set(["potion","torch","teleport","banishment","artefact"]);let score=0,shake=0,mode="playing",applied=0,confirmations=0;const safeNumber=n=>Number(n)||0,showToast=()=>{},floatText=()=>{},floatPickupText=()=>{},chestPlayerStillActive=()=>true,guardChestConfirmation=()=>{confirmations++};let applyLoot=(loot,p)=>{applied++;if(loot.kind==="potion"||loot.kind==="mapReveal")PGR.inventoryAdd(p,{kind:loot.kind,qty:1})};const setTimeout=f=>timers.push(f); `+g.slice(a,b)+w.slice(e,f)+w.slice(c,d)+`return {openChest,run,flush:()=>{while(timers.length)timers.shift()()},setMode:m=>mode=m,state:()=>({score,applied,confirmations,recoveries:diagnostics.chestLootRecoveries})}`);
const total=(p,k)=>p.inventory.filter(x=>x.kind===k).reduce((n,x)=>n+x.qty,0);
for(const [flag,kind,qty] of [["r305VaultCache","potion",2],["r309RuneCache","mapReveal",1]]){
 const api=make(PGR),p={inventory:[],bronzeKeys:0},chest={active:true,locked:false,[flag]:true,loot:{kind,qty,name:"Adventure prize"}};
 assert.equal(api.openChest(p,chest),true);assert.equal(total(p,kind),qty);assert.equal(chest.r312AdventureLootDelivered,true);
 api.flush();assert.equal(total(p,kind),qty);assert.equal(api.state().recoveries,0);assert.equal(api.state().applied,0);assert.equal(api.state().confirmations,1);
 assert.equal(api.openChest(p,chest),true);api.flush();assert.equal(total(p,kind),qty);assert.equal(api.run.stats.chests,1);
}
for(const mode of ["playing","paused"]){
 const api=make(PGR),p={inventory:[],bronzeKeys:0},chest={active:true,locked:false,loot:{kind:"potion",qty:1,name:"Potion"}};
 assert.equal(api.openChest(p,chest),true);api.setMode(mode);api.flush();assert.equal(total(p,"potion"),1);assert.equal(api.state().applied,1);assert.equal(api.state().recoveries,mode==="paused"?1:0);assert.equal(api.state().confirmations,1);
}
console.log("R312 real base chest + R1 recovery owner: exact adventure quantities and ordinary recovery PASS");
