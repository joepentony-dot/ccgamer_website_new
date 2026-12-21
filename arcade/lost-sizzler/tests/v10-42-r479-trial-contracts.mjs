import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const play=read("game-play.js"),trialSource=read("v10-42-r115-floor-trials.js");
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
const box={window:{},Math,Date,console,performance,score:0,S:{sfx(){}},showToast(){},updateQuests(){},movementTriggers(){},reveal(){},explored:new Map()};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js","v10-42-r94-enemy-identity.js"])vm.runInContext(read(n),box);
vm.runInContext(section(play,"function activateSwitch(","function triggerSwitch("),box);
vm.runInContext(trialSource,box);
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR,CCGLostSizzlerV142R115FloorTrials:T}=box.window;
const wearable=read("v10-42-r80-wearable-equipment.js"),effectSource=section(wearable,"  function rarityIndex(","  function escHtml(")+section(wearable,"  function gearTierFor(","  function r345GearIcon(");
box.window.CCGLostSizzlerV142R80WearableEquipment={effectValues:new Function("PGR",effectSource+"return effectValues")(PGR)};
const api=new Function("window","PGR","W",section(play,"function r349ContractSpec(","function triggerTrader(")+`
let run,host,world;const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),updateQuests=()=>{},sync=()=>{},S={sfx(){}};
return {catalogue:r382ContractCatalogue,offer:r350ContractOffer,progress:r349ContractProgress,targets:r382ContractTargets,set:(w,h,r)=>{world=w;host=h;run=r},plan:p=>r418ContractPlan(p,{npc:host.r349Questgiver,kind:"quest"}),commit:(p,q)=>r418CommitContract(p,{npc:host.r349Questgiver,kind:"quest"},q)};
`)(box.window,PGR,{roomAt:()=>0});
const escort=new Function(section(trialSource,"  function r307Recruit(","  const baseDecorate=")+"return {recruit:r307Recruit,tick:r307EscortTick}")();
const cases={6:"relicSeals",7:"cryptBraziers",11:"forgeValves",13:"oathbreakers",14:"mirrorSeals"},added=[...Object.values(cases),"merchantEscort"],clone=x=>JSON.parse(JSON.stringify(x));
const only=(stat,h,w)=>api.offer(8,h,w,api.catalogue(8).filter(q=>q.stat!==stat),w.startRoomId);
const counts={},natural=new Set(),seen=new Set();
assert.equal(api.catalogue(8).length,26);assert.equal(new Set(api.catalogue(8).map(q=>q.stat)).size,26);
assert.equal(box.window.CCGDungeonEnemyIdentity.label({championName:"HIGH-SCORE WARDEN ALPHA"}),"Ashen Inquisitor");
for(const stat of added)assert.equal(only(stat,{}, {rooms:[],startRoomId:0}),null);
for(let seed=0;seed<2;seed++)for(const floor of [6,7,10,11,12,13,14,15]){
 const run=PGR.makeRun({difficulty:"ARCADE",seed:"R477-campaign-"+seed});run.floor=floor;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);SYS.decorate(w,h,run);
 if([7,11,14].includes(floor)&&h.floorTrial){
   const kind=floor===7?"torch":"ammo",supplies=h.items.filter(q=>q.r115TrialSupply&&q.kind===kind),forbidden=SYS.lootForbiddenCells(h);
   assert.equal(supplies.length,floor===7?4:2);assert.equal(new Set(supplies.map(q=>q.x+","+q.y)).size,supplies.length);
   assert(supplies.every(q=>!forbidden.has(q.x+","+q.y)&&!h.floorTrial.nodes.some(n=>n.x===q.x&&n.y===q.y)));
 }
 const history=[];for(let i=0;i<4;i++){const q=api.offer(floor,h,w,history,w.startRoomId);if(!q)break;history.push(q);natural.add(q.stat)}
 for(const stat of [cases[floor],"merchantEscort"].filter(Boolean)){
  const q=only(stat,h,w);if(!q)continue;
  counts[stat]=(counts[stat]||0)+1;assert.equal(api.progress(run,q,h),0);
  if(seen.has(stat))continue;seen.add(stat);
  const live=clone(h),r=clone(run),t=live.floorTrial;
  // Isolate selection of the specific generated encounter without creating
  // replacement objectives. Other available contracts are marked as history.
  const prior=api.catalogue(floor).filter(x=>x.stat!==stat);
  r.r382ContractHistory={[String(floor)]:prior};
  live.r349Questgiver={id:"quest-test",x:2,y:2};live.revision=0;
  const p={id:"player",x:1,y:2,health:5,inventory:[],inventorySlots:5,inventoryCapacityVersion:2,torchMs:0};
  api.set(w,live,r);Object.assign(box,{world:w,host:live,run:r,p1:p});
  const preview=api.plan(p);assert.equal(preview.action,"accept");assert.equal(preview.quest.stat,stat);
  assert(api.commit(p,preview));const accepted=r.r349Contracts[String(floor)];
  assert(!api.commit(p,preview));assert.equal(api.progress({stats:{[stat]:999}},accepted,live),0);
  const invalid=clone(live);
  if(stat==="merchantEscort")delete invalid.r307Merchant;
  else if(stat==="oathbreakers")invalid.enemies=invalid.enemies.filter(e=>e.id!==t.enemyIds[0]);
  else if(stat==="cryptBraziers")invalid.floorTrial.nodes.pop();
  else invalid.switches=invalid.switches.filter(sw=>sw.id!==t.nodes[0].id);
  assert.equal(only(stat,invalid,w),null,"missing target "+stat);
  if(stat==="merchantEscort"){
    const m=live.r307Merchant;assert.equal(only(stat,live,{rooms:[]}),null,"no sanctuary");
    p.x=m.x;p.y=m.y;assert(escort.recruit(live,p));assert.equal(only(stat,live,w),null);
    assert.equal(api.progress(r,accepted,live),0);
    const gold=r.gold;p.x=m.targetX;p.y=m.targetY;m.x=m.targetX;m.y=m.targetY;
    const adapter={inSanctuary:SYS.inSanctuary,roomAt:W.roomAt,pathStep:SYS.pathStep,walkable:W.playerWalkable,goldBalance:PGR.merchantGoldBalance};
    assert.equal(escort.tick(w,live,r,[p],300,adapter),"rescued");assert.equal(r.gold,gold+5);
    assert.equal(escort.tick(w,live,r,[p],300,adapter),null);
  }else if(stat==="oathbreakers"){
    for(const [i,id] of t.enemyIds.entries()){
      const e=live.enemies.find(e=>e.id===id);assert(!e.sigilDefender&&!e.bridgeThief&&e.r115TrialTarget);
      e.alive=false;T.trialProgress(live);assert.equal(api.progress(r,accepted,live),i+1);
    }
  }else if(stat==="cryptBraziers"){
    const forbidden=SYS.lootForbiddenCells(live);
    for(const [i,n] of t.nodes.entries()){
      assert(!forbidden.has(n.x+","+n.y));p.x=n.x;p.y=n.y;p.torchMs=0;
      box.movementTriggers(p);assert.equal(api.progress(r,accepted,live),i,"unlit torch");
      p.torchMs=60000;box.movementTriggers(p);assert.equal(api.progress(r,accepted,live),i+1);
    }
  }else{
    const forbidden=SYS.lootForbiddenCells(live),rows=t.nodes.map(n=>live.switches.find(sw=>sw.id===n.id));
    assert(rows.every(sw=>!forbidden.has(sw.x+","+sw.y)&&W.playerWalkable(w.map,sw.x,sw.y,live)));
    const order=stat==="mirrorSeals"?t.sequence:rows.map((_,i)=>i),shot=stat!=="relicSeals";
    if(shot){assert.equal(box.activateSwitch(rows[order[0]],p,false),false);assert.equal(api.progress(r,accepted,live),0);}
    if(stat==="mirrorSeals"){
      assert(box.activateSwitch(rows[order[0]],p,true));assert.equal(api.progress(r,accepted,live),1);
      assert.equal(box.activateSwitch(rows[order[2]],p,true),false);assert.equal(api.progress(r,accepted,live),0,"wrong sequence resets real progress");
    }
    for(const [i,index] of order.entries()){assert(box.activateSwitch(rows[index],p,shot));assert.equal(api.progress(r,accepted,live),i+1);}
  }
  assert.equal(api.progress(r,accepted,live),accepted.goal);
  assert.equal(api.progress(r,clone(accepted),clone(live)),accepted.goal);
  assert.equal(only(stat,live,w),null,"completed target");
  p.x=1;p.y=2;const gold=r.gold;p.inventory=Array.from({length:5},(_,i)=>({kind:"wearable",slot:"head",name:"Existing "+i,qty:1}));
  assert.equal(api.plan(p).action,"claim");assert(!api.commit(p,api.plan(p)));assert.equal(r.gold,gold);
  p.inventory=[];assert(api.commit(p,api.plan(p)));assert.equal(r.gold,gold+accepted.gold);assert.equal(p.inventory[0].name,accepted.reward.name);
  assert(!api.commit(p,api.plan(p)));
 }
}
assert.equal(seen.size,added.length,"Every new type must appear and complete in real generated layouts: "+[...seen]);
assert.equal(added.filter(s=>natural.has(s)).length,added.length,"Each new contract must enter natural selection");
console.log("R479 six generated trial/escort contracts, real gameplay owners, wrong sequence reset, safe locations, reward transactions PASS",{counts,natural:[...natural]});
