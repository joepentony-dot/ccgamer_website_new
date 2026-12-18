import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P}=box.window;
const player={health:10,maxHealth:10,mana:20,maxMana:30,armor:0,inventorySlots:5,inventoryCapacityVersion:2,magicSacks:1,inventory:[{kind:"repairKit",qty:2},{kind:"greaterPotion",qty:1}]};
const original=JSON.stringify(player);
assert.equal(P.inventoryOverview(player).free,3);
assert.equal(P.inventoryOverview(player).used,2);
assert.equal(P.inventoryStackDisplay(player,player.inventory[0]).limit,4);
assert.equal(P.inventoryStackDisplay(player,player.inventory[0]).fill,50);
assert.equal(P.portableSupplyStatus(player,player.inventory[0]),"READY");
assert.equal(P.portableSupplyStatus(player,player.inventory[1]),"RESOURCE FULL");
assert.equal(P.portableSupplyStatus(player,{kind:"explorerCompass"}),"CHECK ROUTE");
assert.equal(JSON.stringify(player),original);
player.r315SmokeMs=100;assert.equal(P.portableSupplyStatus(player,{kind:"smokeBomb"}),"ALREADY ACTIVE");
let floors=0,placed=0,skipped=0;const kinds=new Set();
for(let seed=0;seed<8;seed++){
 const run=P.makeRun({seed:"r318-supply-"+seed});
 for(let floor=3;floor<=15;floor++){
  run.floor=floor;const w=W.generate(P.floorSeed(run));w.floor=floor;const h=W.createHostState(w);S.decorate(w,h,run);
  const items=h.items.filter(i=>i.r317Supply);floors++;
  assert.ok(items.length<=(floor>=7?2:1));if(!items.length)skipped++;
  for(const i of items){
   placed++;kinds.add(i.kind);const room=w.rooms.find(q=>q.id===W.roomAt(w,i.x,i.y));
   assert.ok(P.portableSupplyPool(run).includes(i.kind));
   assert.ok(W.playerWalkable(w.map,i.x,i.y,h));
   assert.ok(room&&!room.optional&&!room.sanctuary&&!room.sigilRoom);
   assert.ok(!h.items.some(q=>q!==i&&q.active&&q.x===i.x&&q.y===i.y));
   assert.ok(!h.traps.some(q=>q.x===i.x&&q.y===i.y));
  }
 }
}
assert.equal(floors,104);assert.equal(kinds.size,7);assert.ok(placed>100);
console.log("R318 pack queries and generated-floor placements PASS",floors,placed,skipped);
