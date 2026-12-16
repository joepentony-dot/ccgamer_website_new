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
  const v=h.r328Station,rows=h.switches.filter(q=>q.r328Station),med=rows.find(q=>q.r328Station==="medical"),ammo=rows.find(q=>q.r328Station==="ammo"),armour=rows.find(q=>q.r328Station==="armour");
  assert.equal(rows.length,3);assert.equal(Math.abs(med.x-ammo.x),2);assert.equal(med.y,ammo.y);assert.equal(armour.x,med.x+1);assert.equal(armour.y,med.y+1);
  for(const q of rows){assert(W.playerWalkable(w.map,q.x,q.y,h));assert(!h.traps.some(i=>i.x===q.x&&i.y===q.y));assert(!h.items.some(i=>i.active&&i.x===q.x&&i.y===q.y));assert(!h.enemies.some(i=>i.alive&&i.x===q.x&&i.y===q.y));assert(!h.chests.some(i=>i.x===q.x&&i.y===q.y));}
  const p={x:med.x,y:med.y,health:10,maxHealth:10,mana:5,maxMana:40,armor:12,inventory:[{kind:"potion"}]};
  const initial=JSON.stringify(p.inventory),gold=r.gold;
  assert.equal(T.claimStation(h,p,med,true),null);assert.equal(T.claimStation(h,p,med).full,true);assert.equal(v.phase,"ready");
  p.x=armour.x;p.y=armour.y;assert.equal(T.claimStation(h,p,armour).full,true);assert.equal(v.phase,"ready");
  if(seed%3===0){p.armor=10;assert.equal(T.claimStation(h,p,armour).amount,2);assert.equal(p.armor,12);}
  else if(seed%3===1){p.x=ammo.x;p.y=ammo.y;assert.equal(T.claimStation(h,p,ammo).amount,35);assert.equal(p.mana,40);}
  else{p.x=med.x;p.y=med.y;p.health=2;assert.equal(T.claimStation(h,p,med).amount,5);assert.equal(p.health,7);}
  assert.equal(v.phase,"claimed");assert(rows.every(q=>!q.active));assert.equal(T.claimStation(h,p,med),null);
  assert.equal(JSON.stringify(p.inventory),initial);assert.equal(r.gold,gold);
 }
 assert.equal(campaign,1);
}
assert.equal(placed,12);
console.log("R328 field station generated and claimed",placed);

 // R338: isolated claim validation including upgraded gear and malformed stations.
const src=read("v10-42-r115-floor-trials.js"),start=src.indexOf("  function r328ClaimStation("),end=src.indexOf("  const baseDecorate=",start);
assert.ok(start>=0&&end>start);
const claim=new Function("PGR","C",src.slice(start,end)+"return r328ClaimStation")(P,box.window.CCG_CONFIG);
const fixture=(options=["medical","ammo","armour"])=>{const h={r328Station:{id:"s",phase:"ready",options},switches:options.map((k,i)=>({id:"s-"+k,r328Station:k,x:i,y:0,active:true})),revision:0};return h};
for(const [armor,bonus,amount] of [[0,0,4],[11,0,1],[12,0,0],[14,5,3],[17,5,0]]){
 const h=fixture(),p={health:8,maxHealth:8,armor,wearables:{body:{armourBonus:bonus}},mana:2,maxMana:30,x:2,y:0,inventory:[]},sw=h.switches[2];
 assert.equal(claim(h,p,sw,true),null);assert.equal(claim(h,{...p,x:1},sw),null);
 const result=claim(h,p,sw);assert.equal(result.amount,amount);assert.equal(p.armor,armor+amount);
 assert.equal(h.revision,amount?1:0);assert.equal(h.r328Station.phase,amount?"claimed":"ready");
 assert.equal(h.switches.every(q=>q.active),!amount);assert.equal(p.inventory.length,0);
 if(amount)assert.equal(claim(h,p,sw),null);
}
for(const bad of ["duplicate","missing","mismatch","invalid-options"]){
 const h=fixture(),p={health:5,armor:0,x:2,y:0},sw=h.switches[2];
 if(bad==="duplicate")h.switches[1]={...h.switches[0]};
 if(bad==="missing")h.switches.shift();
 if(bad==="mismatch")h.switches[0].r328Station="ammo";
 if(bad==="invalid-options")h.r328Station.options=["medical","ammo","ammo"];
 assert.equal(claim(h,p,sw),null);assert.equal(p.armor,0);
}
const legacy=fixture(["medical","ammo"]);delete legacy.r328Station.options;
assert.equal(claim(legacy,{health:1,maxHealth:8,x:0,y:0},legacy.switches[0]).amount,5);
console.log("R338 armour bench and legacy station safety passed");
