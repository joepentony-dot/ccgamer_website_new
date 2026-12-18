import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:S,CCGProgression:P}=box.window;
const sets={stone:[6,9,11,13,15],station:[5,8,12,14]},counts={stone:new Set(),station:new Set()};
for(let i=0;i<24;i++){
 const r=P.makeRun({seed:"r330-rotation-"+i}),found={stone:0,station:0};
 for(let f=3;f<=15;f++){
  r.floor=f;const w=W.generate(P.floorSeed(r));w.floor=f;const h=W.createHostState(w);S.decorate(w,h,r);
  for(const [key,v] of [["stone",h.r321Stone],["station",h.r328Station]])if(v){
   found[key]++;counts[key].add(f);assert(sets[key].includes(f));
   assert(f>=sets[key][P.portableSupplyHash(String(r.seed)+"|encounter-floor|"+key)%sets[key].length]);
   const recorded=key==="stone"?r.r321StoneFloor:r.r328StationFloor;assert.equal(recorded,f);
   const saved=JSON.parse(JSON.stringify(r)),w2=W.generate(P.floorSeed(saved));w2.floor=f;const h2=W.createHostState(w2);S.decorate(w2,h2,saved);
   const restored=key==="stone"?h2.r321Stone:h2.r328Station;
   assert(restored);assert.equal(JSON.stringify(restored),JSON.stringify(v));
  }
 }
 assert.equal(found.stone,1);assert.equal(found.station,1);
}
assert.equal(counts.stone.size,5);assert.equal(counts.station.size,4);
console.log("R330 seeded optional encounter spread and checkpoint regeneration PASS");
