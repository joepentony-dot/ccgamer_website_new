import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const source=read("game-play.js"),a=source.indexOf("function r349ContractSpec("),b=source.indexOf("function triggerTrader(",a);
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r115-floor-trials.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR,CCGLostSizzlerV142R115FloorTrials:T}=box.window;
const wearable=read("v10-42-r80-wearable-equipment.js"),effectSource=wearable.slice(wearable.indexOf("  function rarityIndex("),wearable.indexOf("  function escHtml("))+wearable.slice(wearable.indexOf("  function gearTierFor("),wearable.indexOf("  function r345GearIcon("));
box.window.CCGLostSizzlerV142R80WearableEquipment={effectValues:new Function("PGR",effectSource+"return effectValues")(PGR)};
const api=new Function("window","PGR","W",source.slice(a,b)+`
let run,host,world;const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),updateQuests=()=>{},sync=()=>{},S={sfx(){}};
return {catalogue:r382ContractCatalogue,offer:r350ContractOffer,targets:r382ContractTargets,progress:r349ContractProgress,reward:r419RewardItem,
 set:(w,h,r)=>{world=w;host=h;run=r},plan:p=>r418ContractPlan(p,{npc:host.r349Questgiver,kind:"quest"}),commit:(p,q)=>r418CommitContract(p,{npc:host.r349Questgiver,kind:"quest"},q)};
`)(box.window,PGR,{roomAt:()=>0});
const trial=read("v10-42-r115-floor-trials.js"),actions=new Function(trial.slice(trial.indexOf("  const r300ExpeditionClues="),trial.indexOf("  const baseDecorate="))+"return {read:r300ReadExpedition,move:r309RuneMove,press:r309PressRune}")();
const added=["nest","horde","boulder","expedition","runes","stone","brake","sluice"],layout={startRoomId:0,rooms:[]},r={stats:{}};
const only=(stat,host,w=layout)=>api.offer(8,host,w,api.catalogue(8).filter(q=>q.stat!==stat),w.startRoomId);
const clone=host=>JSON.parse(JSON.stringify(host));
function fixture(stat){
 const id=stat+"-fixture";
 if(stat==="nest"||stat==="horde"){
  const field=stat==="nest"?"spiderNest":"skeletonHorde",key=stat==="nest"?"spiderNestId":"skeletonHordeId";
  return {[field]:{id,roomId:1,enemyIds:["first","second"],cleared:false},enemies:["first","second"].map(id2=>({id:id2,[key]:id,alive:true}))};
 }
 if(stat==="boulder")return {boulderTrap:{id,roomId:1,start:{x:0,y:0},end:{x:0,y:5},triggered:false,cleared:false}};
 if(stat==="expedition")return {switches:[0,1,2].map(i=>({id:id+i,r300Expedition:true,r300Index:i,r300CacheId:id+"-cache",x:i,y:1,active:true,toggled:false})),chests:[{id:id+"-cache",r300ExpeditionCache:true,active:false}]};
 if(stat==="runes")return {r309Runes:{id,phase:"ready",bits:3,moves:0,cacheId:id+"-cache"},switches:[0,1,2,3].map(i=>({id:id+"-"+i,x:i,y:1,r309Rune:true,r309RuneIndex:i,active:true})),chests:[{id:id+"-cache",r309RuneCache:true,active:false}]};
 if(stat==="stone")return {r321Stone:{id,phase:"ready",track:[{x:2,y:2},{x:3,y:2},{x:3,y:3}],block:{x:2,y:2},plate:{x:3,y:3},resetId:id+"-reset",cacheId:id+"-cache"},switches:[{id:id+"-reset",r321Reset:true,active:true}],chests:[{id:id+"-cache",r321StoneCache:true,active:false}]};
 if(stat==="brake")return {r341Brake:{id,phase:"ready",roomId:1,hazardId:"gallery"},switches:[{id,x:1,y:1,r341Brake:true,hazardId:"gallery",active:true}],hazardRooms:[{id:"gallery",roomId:1,type:"arrows",r298ArrowMechanism:true}]};
 return {r405Sluice:{id,phase:"ready",levels:[4,1,1],moves:0,loot:"potion"},switches:[0,1,2,3].map(i=>({id:id+"-"+i,x:i,y:1,r405Sluice:i,active:i<3}))};
}
function complete(stat,h,quest,w){
 const before=api.progress(r,quest,h);assert.equal(before,0);
 if(stat==="nest"||stat==="horde"){
  const z=h.spiderNest||h.skeletonHorde;
  h.enemies.find(e=>e.id===z.enemyIds[0]).alive=false;
  assert.equal(api.progress(r,quest,h),0);
  for(const e of h.enemies)if(z.enemyIds.includes(e.id))e.alive=false;
  z.cleared=true;
 }else if(stat==="boulder"){
  h.boulderTrap.triggered=true;h.boulderTrap.active=true;
  assert.equal(api.progress(r,quest,h),0);h.boulderTrap.active=false;h.boulderTrap.cleared=true;
 }else if(stat==="expedition"){
  const rows=h.switches.filter(q=>q.r300Expedition);
  for(const [i,sw] of rows.entries()){
   assert(actions.read(h,sw,sw,false,s=>{s.active=false;s.toggled=true;return true}));
   assert.equal(api.progress(r,quest,h),i+1);
  }
  assert(h.chests.find(q=>q.r300ExpeditionCache).active);
 }else if(stat==="runes"){
  const v=h.r309Runes,rows=h.switches.filter(q=>q.r309Rune),seq=[{bits:v.bits,path:[]}],seen=new Set([v.bits]);
  let sol;for(let k=0;k<seq.length;k++){const x=seq[k];if(x.bits===15){sol=x;break}for(let j=0;j<4;j++){const bits=actions.move(x.bits,j);if(!seen.has(bits)){seen.add(bits);seq.push({bits,path:[...x.path,j]})}}}
  assert(sol);for(const i of sol.path){const sw=rows.find(q=>q.r309RuneIndex===i);assert(actions.press(h,sw,sw,false))}
 }else if(stat==="stone"){
  const v=h.r321Stone; if(w){
   for(const next of v.track.slice(1)){const dx=next.x-v.block.x,dy=next.y-v.block.y,p={x:v.block.x-dx,y:v.block.y-dy,health:5};assert(T.pushStone(w,h,p,dx,dy,[p]));}
  }else{v.block={...v.plate};v.phase="solved"}
 }else if(stat==="brake"){
  const sw=h.switches.find(q=>q.r341Brake);assert(T.useBrake(h,{x:sw.x,y:sw.y,health:5},sw));
 }else{
  const v=h.r405Sluice,q=[{levels:[...v.levels],path:[]}],seen=new Set([v.levels.join()]);let sol;
  for(const cur of q){if(cur.levels.every(n=>n===2)){sol=cur;break}for(let i=0;i<3;i++)if(cur.levels[i]){const next=[...cur.levels];next[i]--;next[(i+1)%3]++;if(!seen.has(next.join())){seen.add(next.join());q.push({levels:next,path:[...cur.path,i]})}}}
  assert(sol);for(const i of sol.path){const sw=h.switches.find(q=>q.id===v.id+"-"+i);assert(T.useSluice(h,{x:sw.x,y:sw.y,health:5},sw))}
 }
 assert.equal(api.progress(r,quest,h),quest.goal,stat+" actual completion");
 assert.equal(api.progress(r,clone(quest),clone(h)),quest.goal,stat+" JSON round trip");
 assert.equal(only(stat,h,w||layout),null,stat+" completed encounter must not reoffer");
}
assert.equal(api.catalogue(8).length,28);
assert.equal(new Set(api.catalogue(8).map(q=>q.title)).size,28);
for(const stat of added){
 assert.equal(only(stat,{}),null,stat+" absent");
 const h=fixture(stat),q=only(stat,h);
 assert(q&&q.stat===stat&&q.encounterTargets.length===q.goal,stat);
 assert(api.reward(q)?.kind==="wearable");
 assert.equal(api.progress({stats:{[stat]:9999}},q,h),0);
 const invalid=clone(h);
 if(stat==="nest"||stat==="horde")invalid.enemies.pop();
 else if(stat==="boulder")invalid.boulderTrap.end={x:5,y:5};
 else if(stat==="expedition"||stat==="runes"||stat==="stone")invalid.chests=[];
 else if(stat==="brake")invalid.hazardRooms=[];
 else invalid.switches.pop();
 assert.equal(only(stat,invalid),null,stat+" broken layout");
 const changed=clone(h);
 if(stat==="nest"||stat==="horde"){const row=changed.spiderNest||changed.skeletonHorde;row.id="different";for(const en of changed.enemies)en[stat==="nest"?"spiderNestId":"skeletonHordeId"]="different"}
 else if(stat==="expedition")changed.switches.forEach(sw=>sw.id+="wrong");
 else if(stat==="boulder")changed.boulderTrap.id="different";
 else {const row=changed.r309Runes||changed.r321Stone||changed.r341Brake||changed.r405Sluice;row.id="different"}
 assert.equal(api.progress(r,q,changed),0,stat+" wrong target");
 complete(stat,h,q);
 // Exercise the actual deliberate accept/claim owner for each new type.
 const live=fixture(stat);live.r349Questgiver={id:"npc",x:2,y:2};live.revision=0;
 const run=PGR.makeRun({difficulty:"ARCADE",seed:"R477-transaction-"+stat});run.floor=8;
 const player={x:1,y:2,health:5,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
 api.set(layout,live,run);
 const preview=api.plan(player);assert.equal(preview.action,"accept");assert.equal(preview.quest.stat,stat);assert(!run.r349Contracts);
 assert(api.commit(player,preview));const accepted=run.r349Contracts["8"],gold=run.gold;
 assert(!api.commit(player,preview));assert.equal(api.plan(player).action,"progress");
 complete(stat,live,accepted);
 player.inventory=Array.from({length:5},(_,i)=>({kind:"wearable",slot:"head",name:"Existing "+i,qty:1}));
 assert.equal(api.plan(player).action,"claim");assert(!api.commit(player,api.plan(player)));assert.equal(run.gold,gold);assert(!accepted.claimed);
 player.inventory=[];assert(api.commit(player,api.plan(player)));assert.equal(run.gold,gold+accepted.gold);assert.equal(player.inventory[0].name,accepted.reward.name);
 assert(!api.commit(player,api.plan(player)));assert.equal(run.gold,gold+accepted.gold);
}
const activeBoulder=fixture("boulder");activeBoulder.boulderTrap.triggered=true;activeBoulder.boulderTrap.active=true;assert.equal(only("boulder",activeBoulder),null);
const partial=fixture("expedition");partial.switches[0].active=false;partial.switches[0].toggled=true;assert.equal(only("expedition",partial),null);
const staleChampions={enemies:[{id:"sigil",champion:true,sigilDefender:true,alive:true},{id:"thief",champion:true,bridgeThief:true,alive:true},{id:"trial",champion:true,r115TrialTarget:true,alive:true}]};assert.equal(only("champions",staleChampions),null);
// Old saves that accepted the previous broad champion eligibility still
// resolve their exact target rather than becoming impossible.
const oldQuest={stat:"champions",goal:1,encounterTargets:["sigil"]};
staleChampions.enemies[0].alive=false;assert.equal(api.progress(r,oldQuest,staleChampions),1);
const two={...fixture("horde"),...fixture("boulder")};
assert.equal(api.offer(2,two,layout,[],0).stat,"boulder");
assert.equal(api.offer(2,two,layout,[],0,["boulder"]).stat,"horde");
assert.equal(api.offer(2,fixture("boulder"),layout,[],0,["boulder"]).stat,"boulder");
// Generated floors use the actual wrapped decorator, not hand-made encounter flags.
const seen=new Set(),counts={},natural=new Set();let generated=0;
for(let seed=0;seed<2;seed++)for(let floor=2;floor<=15;floor++){
 const run=PGR.makeRun({difficulty:"ARCADE",seed:"R477-campaign-"+seed});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);SYS.decorate(w,h,run);
 generated++;
 const history=[];for(let i=0;i<4;i++){const q=api.offer(floor,h,w,history,w.startRoomId);if(!q)break;history.push(q);natural.add(q.stat);}
 for(const stat of added){const q=only(stat,h,w);if(!q)continue;
  counts[stat]=(counts[stat]||0)+1;
  assert.equal(api.progress(run,q,h),0);
  if(seen.has(stat))continue;seen.add(stat);
  complete(stat,clone(h),q,w);
 }
}
assert.equal(seen.size,added.length,"All eight new types must appear in the real sampled encounters");
assert.equal([...natural].filter(x=>added.includes(x)).length,added.length,"All eight new contracts must surface naturally");
console.log("R477 new encounter-bound contracts PASS",{catalogue:28,fixtures:added.length,generated,counts,natural:[...natural]});

 // R492: a paired species hunt is a floor-local, exact-ID optional contract.
 {
  const stat="twilightHunt",floor=12,prior=api.catalogue(floor).filter(q=>q.stat!==stat);
  const offer=(h,w=layout,f=floor,reach)=>api.offer(f,h,w,prior,w.startRoomId,[],reach);
  const actor=(id,kind,more={})=>({id,kind,x:4,y:4,roomId:1,alive:true,...more});
  const h={enemies:[actor("e1","frostWeaver"),actor("e2","frostWeaver"),actor("e3","lanternRevenant"),actor("e4","lanternRevenant",{champion:true}),actor("e5","lanternRevenant",{r115TrialTarget:true})]};
  const q=offer(h);assert(q&&q.stat===stat);assert.equal(q.goal,2);assert.equal(q.encounterTargets.join(","),"e1,e3");assert.equal(q.targetHints.join(","),"Frost Weaver,Lantern Revenant");
  assert.equal(offer(h,layout,11),null);assert.equal(offer(h,layout,13),null);
  assert.equal(offer({enemies:h.enemies.filter(e=>e.kind==="frostWeaver")}),null);
  assert.equal(offer({enemies:h.enemies.filter(e=>e.id!=="e3")}),null);
  assert.equal(offer({enemies:[...h.enemies,actor("e3","guard")]}),null);
  assert.equal(offer({...h,sigilDefenderIds:["e3"]}),null,"legacy Sigil defender roster must exclude mandatory target");
  assert.equal(offer(h,layout,12,new Set()),null);
  assert.equal(api.progress({stats:{twilightHunt:999}},q,h),0);
  h.enemies[1].alive=false;assert.equal(api.progress(r,q,h),0);
  h.enemies[0].alive=false;assert.equal(api.progress(r,q,h),1);
  h.enemies[2].alive=false;assert.equal(api.progress(r,q,h),2);
  assert.equal(api.progress(r,clone(q),clone(h)),2);assert.equal(offer(h),null);
  const live={enemies:[actor("e1","frostWeaver"),actor("e3","lanternRevenant")],r349Questgiver:{id:"npc",x:2,y:2},revision:0};
  const run=PGR.makeRun({difficulty:"ARCADE",seed:"R492-twilight-claim"});run.floor=12;
  const player={x:1,y:2,health:5,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
  api.set(layout,live,run);const preview=api.plan(player);assert.equal(preview.quest.stat,stat);assert(api.commit(player,preview));
  const accepted=run.r349Contracts["12"],gold=run.gold;assert(!api.commit(player,preview));
  live.enemies.forEach(e=>e.alive=false);assert.equal(api.plan(player).action,"claim");
  player.inventory=Array.from({length:5},(_,i)=>({kind:"wearable",slot:"head",name:"Existing "+i,qty:1}));
  assert(!api.commit(player,api.plan(player)));assert.equal(run.gold,gold);assert(!accepted.claimed);
  player.inventory=[];assert(api.commit(player,api.plan(player)));assert.equal(run.gold,gold+9);
  assert.equal(player.inventory[0].name,"Twilight Hunter Circlet");assert(!api.commit(player,api.plan(player)));
  assert.equal(run.gold,gold+9);
  let available=0,natural=0;
  for(let seed=0;seed<12;seed++){
    const rr=PGR.makeRun({difficulty:"ARCADE",seed:"R492-twilight-"+seed});rr.floor=12;
    const w=W.generate(PGR.floorSeed(rr));w.floor=12;const hh=W.createHostState(w);SYS.decorate(w,hh,rr);
    const pair=offer(hh,w);if(!pair)continue;available++;
    const targets=pair.encounterTargets.map(id=>hh.enemies.find(e=>e.id===id));
    assert.equal(targets.map(e=>e.kind).join(","),"frostWeaver,lanternRevenant");
    assert(targets.every(e=>e.alive&&!SYS.inSanctuary(w,e.x,e.y)));
    assert.equal(api.progress(rr,pair,hh),0);
    if(api.offer(12,hh,w,[],w.startRoomId)?.stat===stat)natural++;
  }
  assert(available>0,"paired hunt available on generated floor");
  assert(natural>0,"paired hunt surfaces naturally");
  console.log("R492 Twilight Hunters PASS",{available,natural,seeds:12});
 }
