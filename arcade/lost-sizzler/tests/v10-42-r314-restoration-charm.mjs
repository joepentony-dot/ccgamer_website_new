import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const P=window.CCGProgression,p={health:2,maxHealth:12,armor:0,mana:0,maxMana:50,inventory:[]},r={floor:5,gold:20,score:123},shop={goldPurchases:0};
assert.equal(P.buyPortableSupply(r,p,shop,"greaterPotion").price,2);
assert.equal(P.usePortableSupply(p,0).amount,8);assert.equal(p.health,10);
assert.equal(P.buyPortableSupply(r,p,shop,"greaterPotion").price,3);
assert.equal(P.usePortableSupply(p,0).amount,2);assert.equal(p.health,12);
assert.equal(P.buyPortableSupply(r,p,shop,"greaterPotion").price,4);
assert.equal(P.usePortableSupply(p,0),null);assert.equal(p.inventory[0].qty,1);
assert.equal(P.buyPortableSupply(r,p,shop,"guardianCharm").price,5);
assert.equal(P.buyPortableSupply(r,p,shop,"guardianCharm").price,6);
assert.equal(r.gold,0);assert.equal(r.score,123);
assert.equal(P.usePortableSupply(p,1).amount,1);assert.equal(p.r314GuardianCharm,true);assert.equal(p.inventory[1].qty,1);
assert.equal(P.usePortableSupply(p,1),null);
for(const [n,f,s,e] of [[0,false,"orc",false],[2,true,"friendly",false],[3,false,"floor trap",true],[3,false,"Death Stalker",false],[3,false,"Count Loadula",false],[3,false,"rolling boulder",false],[3,false,"lava",false]]){
 assert.equal(P.absorbGuardianCharm(p,n,f,s,e),false);assert.equal(p.r314GuardianCharm,true);
}
assert.equal(P.absorbGuardianCharm(p,2,false,"shield knight",false),true);assert.equal(p.r314GuardianCharm,false);
assert.equal(P.absorbGuardianCharm(p,2,false,"shield knight",false),false);
assert.equal(P.usePortableSupply(p,1).amount,1);assert.equal(P.inventoryKindCount(p,"guardianCharm"),0);
assert.equal(P.stackLimit({kind:"greaterPotion"},p),2);p.magicSacks=3;assert.equal(P.stackLimit({kind:"guardianCharm"},p),5);
assert.ok(read("game-play.js").includes("PGR.absorbGuardianCharm(p,n,friendly,damageSource,environmentDamage)"));
assert.ok(read("game-core.js").includes("GUARDIAN CHARM"));
console.log("R314 greater restoration and one-hit charm PASS");
