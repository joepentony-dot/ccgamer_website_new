import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P,CCGLostSizzlerV142R115FloorTrials:T}=box.window;
let placed=0;
for(let seed=0;seed<12;seed++){
 const r=P.makeRun({seed:"r328-station-"+seed});let campaign=0;
 for(let f=3;f<=15;f++){
  r.floor=f;const w=W.generate(P.floorSeed(r));w.floor=f;const h=W.createHostState(w);S.decorate(w,h,r);
  if(!h.r328Station)continue;placed++;campaign++;
  assert([5,8,12,14].includes(f));
  const v=h.r328Station,rows=h.switches.filter(q=>q.r328Station),med=rows.find(q=>q.r328Station==="medical"),ammo=rows.find(q=>q.r328Station==="ammo");
  assert.equal(rows.length,2);assert.equal(Math.abs(med.x-ammo.x),2);assert.equal(med.y,ammo.y);
  for(const q of rows){assert(W.playerWalkable(w.map,q.x,q.y,h));assert(!h.traps.some(i=>i.x===q.x&&i.y===q.y));assert(!h.items.some(i=>i.active&&i.x===q.x&&i.y===q.y));assert(!h.enemies.some(i=>i.alive&&i.x===q.x&&i.y===q.y));assert(!h.chests.some(i=>i.x===q.x&&i.y===q.y));}
  const p={x:med.x,y:med.y,health:10,maxHealth:10,mana:5,maxMana:40,inventory:[{kind:"potion"}]};
  const initial=JSON.stringify(p.inventory),gold=r.gold;
  assert.equal(T.claimStation(h,p,med,true),null);assert.equal(T.claimStation(h,p,med).full,true);assert.equal(v.phase,"ready");
  if(seed%2){p.x=ammo.x;p.y=ammo.y;assert.equal(T.claimStation(h,p,ammo).amount,35);assert.equal(p.mana,40);}
  else{p.health=2;assert.equal(T.claimStation(h,p,med).amount,5);assert.equal(p.health,7);}
  assert.equal(v.phase,"claimed");assert(rows.every(q=>!q.active));assert.equal(T.claimStation(h,p,med),null);
  assert.equal(JSON.stringify(p.inventory),initial);assert.equal(r.gold,gold);
 }
 assert.equal(campaign,1);
}
assert.equal(placed,12);
console.log("R328 field station generated and claimed",placed);
