import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const PGR=window.CCGProgression,g=read("game-play.js"),w=read("v10-42-r1-stability.js");
const a=g.indexOf("function chestScoreReward("),b=g.indexOf("function tryChest(",a),c=w.indexOf("  try{\n    if(typeof applyLoot"),d=w.indexOf("  function isDossierVisible()",c),e=w.indexOf("function chestLootName("),f=w.indexOf("function chestPlayerStillActive(",e);
// This harness evaluates the actual R1 chest wrapper in isolation. Include
// its real feedback generation state and invalidation helper, not a stale
// dependency list that predates held-chest notification ownership.
const h=w.indexOf("  let activeChestConfirmation="),i=w.indexOf("\n",h),j=w.indexOf("  function stopChestConfirmationGuard("),k=w.indexOf("  function chestToastOwner(",j);
assert.ok(a>=0&&b>a&&c>=0&&d>c&&e>=0&&f>e&&h>=0&&i>h&&j>=0&&k>j);
const make=new Function("PGR",`const host={doors:[],revision:0},run={stats:{chests:0}},performance={now:()=>100},window={},S={sfx(){}},P={},timers=[],notices=[],diagnostics={chestLootRecoveries:0},appliedChestLoot=new WeakSet(),CARRIED_CHEST_LOOT=new Set(["potion","torch","teleport","banishment","artefact"]);let score=0,shake=0,mode="playing",applied=0,confirmations=0;const safeNumber=n=>Number(n)||0,showToast=(...args)=>notices.push(args),floatText=()=>{},floatPickupText=()=>{},chestPlayerStillActive=()=>true,guardChestConfirmation=()=>{confirmations++};let applyLoot=(loot,p)=>{applied++;if(loot.kind==="potion"||loot.kind==="mapReveal")PGR.inventoryAdd(p,{kind:loot.kind,qty:1})};const setTimeout=f=>timers.push(f); `+g.slice(a,b)+w.slice(h,i)+w.slice(e,f)+w.slice(j,k)+w.slice(c,d)+`return {openChest,run,notices,flushOne:()=>timers.shift()?.(),flush:()=>{while(timers.length)timers.shift()()},setMode:m=>mode=m,state:()=>({score,applied,confirmations,recoveries:diagnostics.chestLootRecoveries})}`);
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
// A later inventory-full chest must not be overwritten by the earlier
// ordinary chest's delayed feedback callback; all reward quantities stay exact.
{
 const api=make(PGR),p={id:"p1",inventory:[],inventorySlots:5,inventoryCapacityVersion:2,bronzeKeys:1},first={id:"first",active:true,locked:false,loot:{kind:"potion",qty:1,name:"Potion"}};
 assert.equal(api.openChest(p,first),true);api.flushOne();assert.equal(total(p,"potion"),1);
 while(p.inventory.length<PGR.inventoryCapacity(p))p.inventory.push({kind:"torch",name:"Reserve "+p.inventory.length,qty:PGR.stackLimit({kind:"torch"},p)});
 const held={id:"next",active:true,locked:true,loot:{kind:"teleport",qty:1,name:"Warp"}};
 assert.equal(api.openChest(p,held),false);assert.equal(held.active,true);assert.equal(p.bronzeKeys,1);
 assert.ok(api.notices.some(row=>/INVENTORY FULL/.test(row[0])&&row[4]?.retain&&row[4]?.queueIfRetained));
 api.flush();assert.equal(api.state().confirmations,0);assert.equal(total(p,"potion"),1);
 assert.equal(api.state().recoveries,0);assert.equal(total(p,"teleport"),0);
}
console.log("R312 real base chest + R1 recovery owner: exact adventure quantities, ordinary recovery and stale-feedback suppression PASS");
