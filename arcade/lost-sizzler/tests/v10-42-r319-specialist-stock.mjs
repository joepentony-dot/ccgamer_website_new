import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const P=window.CCGProgression,all=new Set();
for(let seed=0;seed<24;seed++)for(let floor=1;floor<=15;floor++){
 const run={seed:"r319-"+seed,floor},entrance={id:"entrance-"+floor,shopType:"entrance"},hidden={id:"hidden",shopType:"hidden"},pool=P.portableSupplyPool(run);
 for(const shop of [entrance,hidden]){
  const a=P.portableMerchantProfile(run,shop),b=P.portableMerchantProfile(run,shop);
  assert.equal(JSON.stringify(a),JSON.stringify(b));
  assert.ok(a.stock.every(q=>pool.includes(q.id)));assert.equal(new Set(a.stock.map(q=>q.id)).size,a.stock.length);
  for(const q of a.stock)all.add(q.id);
 }
 if(floor>=3){assert.equal(P.portableMerchantStock(run,entrance,"repairKit").limit,null);assert.equal(P.portableMerchantStock(run,entrance,"ammoPouch").limit,null)}
 if(floor>=7){assert.ok(P.portableMerchantProfile(run,hidden).stock.some(q=>!P.portableMerchantProfile(run,entrance).stock.some(x=>x.id===q.id)));assert.equal(P.portableMerchantStock(run,hidden,floor%2===0?"explorerCompass":"guardianCharm").limit,2)}
}
assert.equal(all.size,7);
const run={seed:"r319-stock",floor:9,gold:30,score:500},shop={id:"hidden",shopType:"hidden",stage7Service:"artefact"},p={health:5,inventory:[]};
assert.equal(P.buyPortableSupply(run,p,shop,"guardianCharm").price,2);
assert.equal(P.buyPortableSupply(run,p,shop,"guardianCharm").price,3);
assert.equal(P.portableMerchantStock(run,shop,"guardianCharm").remaining,0);
const before=JSON.stringify({run,shop,p});
assert.equal(P.buyPortableSupply(run,p,shop,"guardianCharm"),null);assert.equal(JSON.stringify({run,shop,p}),before);
assert.equal(P.portableMerchantStock(run,JSON.parse(JSON.stringify(shop)),"guardianCharm").remaining,0);
assert.equal(P.portableMerchantStock(run,{id:"other",shopType:"hidden",stage7Service:"artefact"},"guardianCharm").remaining,2);
assert.equal(run.score,500);
assert.equal(P.portableMerchantProfile(run,{v142Alchemist:true}).stock.length,0);
assert.equal(P.portableMerchantProfile({...run,daily:true},shop).stock.length,0);
const empty={health:5,inventorySlots:5,inventoryCapacityVersion:2,inventory:Array.from({length:5},()=>({kind:"wearable",qty:1}))};
const fresh={id:"other",shopType:"hidden",stage7Service:"artefact"};
assert.equal(P.buyPortableSupply(run,empty,fresh,"guardianCharm"),null);
assert.equal(P.portableMerchantStock(run,fresh,"guardianCharm").remaining,2);
assert.equal(fresh.goldPurchases,undefined);
assert.ok(read("game-core.js").includes("PGR.portableMerchantProfile(run,activeShop).stock.map"));
console.log("R319 stable specialist stock, depletion, protected purchases PASS");
