import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const P=window.CCGProgression;
for(const kind of ["repairKit","ammoPouch"]){
 const p={health:5,armor:0,mana:20,maxMana:100,inventory:[],magicSacks:0},run={gold:20,score:500,floor:3},shop={goldPurchases:0};
 assert.equal(P.stackLimit({kind},p),3);
 for(let i=0;i<3;i++)assert.equal(P.buyPortableSupply(run,p,shop,kind).price,i+2);
 assert.equal(run.gold,11);assert.equal(run.score,500);assert.equal(p.inventory.length,1);assert.equal(p.inventory[0].qty,3);
 const key=kind==="repairKit"?"armor":"mana",cap=kind==="repairKit"?P.armourCap(p):p.maxMana;
 p[key]=cap;assert.equal(P.usePortableSupply(p,0),null);assert.equal(p.inventory[0].qty,3);
 p[key]=cap-2;assert.equal(P.usePortableSupply(p,0).amount,2);assert.equal(p[key],cap);assert.equal(p.inventory[0].qty,2);
 p.health=0;assert.equal(P.usePortableSupply(p,0),null);p.health=5;
 const q=P.merchantQuote(p,0,1);assert.equal(P.merchantSell(run,p,q).proceeds,1);assert.equal(run.gold,12);assert.equal(P.merchantSell(run,p,q),null);
 p.magicSacks=3;assert.equal(P.stackLimit({kind},p),6);
 const capSlots=P.inventoryCapacity(p);p.inventory=Array.from({length:capSlots},(_,i)=>({kind:"wearable",name:"gear"+i,qty:1}));
 const before=JSON.stringify(p.inventory),gold=run.gold,purchases=shop.goldPurchases;
 assert.equal(P.buyPortableSupply(run,p,shop,kind),null);assert.equal(JSON.stringify(p.inventory),before);assert.equal(run.gold,gold);assert.equal(shop.goldPurchases,purchases);
 p.inventory=[];run.gold=0;assert.equal(P.buyPortableSupply(run,p,shop,kind),null);assert.equal(p.inventory.length,0);
}
const core=read("game-core.js"),runtime=read("game-local-runtime.js"),render=read("game-render.js");
assert.ok(core.includes("PGR.buyPortableSupply(run,p1,activeShop,id)"));assert.ok(core.includes("Boolean(PGR.portableSupply(it.kind))"));assert.ok(core.includes("PGR.portableMerchantProfile(run,activeShop).stock.map"),"R319 merchant profile owns supply availability");
for(const kind of ["repairKit","ammoPouch"]){
 const desk={id:"r313-entrance",shopType:"entrance"};
 for(const floor of [1,2]){
  const run={floor,gold:20,score:500},player={health:5,inventory:[]};
  assert.equal(P.portableMerchantStock(run,desk,kind),null,"early floors must not expose portable supplies");
  assert.equal(P.buyPortableSupply(run,player,desk,kind),null,"early floor direct purchase must be refused");
  assert.equal(run.gold,20);assert.equal(player.inventory.length,0);
 }
 for(let floor=3;floor<=15;floor++)assert.equal(P.portableMerchantStock({floor},desk,kind).remaining,null,"regular supplies available from floor 3");
}
assert.ok(runtime.includes("PGR.usePortableSupply(p,index)"));assert.ok(runtime.includes("carriedItem:{...it}"));assert.ok(render.includes('k==="repairKit"||k==="ammoPouch"'));
console.log("R313 portable supplies purchase, stack, use, resale and integration wiring PASS");
