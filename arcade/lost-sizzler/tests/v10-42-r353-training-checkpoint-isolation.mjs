import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");

function verify(main,prog,assert){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)};
 const api=new Function("localStorage",
  'const window={},checkpointStorageKey="checkpoint",inventoryCapacity=()=>5,compactInventory=()=>{};'+
  cut(prog,"  function isTrainingSandbox(","  function bankFloor(")+
  cut(prog,"  function checkpointClone(","  function dossierKey(")+
  "return {makeCheckpoint,saveCheckpointData,loadCheckpoint,clearCheckpoint,window}"
 )(localStorage);
 const campaign=api.makeCheckpoint({floor:7},{inventory:[]},null,100,"solo");
 assert(api.saveCheckpointData(campaign));
 const before=storage.get("checkpoint");
 const practice=api.makeCheckpoint({floor:7,tutorialSandbox:true},{inventory:[]},null,999,"solo");
 assert(!api.saveCheckpointData(practice));assert(storage.get("checkpoint")===before);
 api.window.CCGLostSizzlerOnboardingV120={state:{active:true}};
 assert(!api.clearCheckpoint());assert(storage.get("checkpoint")===before);
 api.window.CCGLostSizzlerOnboardingV120.state.active=false;
 storage.set("checkpoint",JSON.stringify(practice));assert(api.loadCheckpoint()===null);
 storage.set("checkpoint",before);assert(api.loadCheckpoint().run.floor===7);
 const wrapper=cut(main,"function installFloorCheckpointContinuity(){","function hideStaticPanels(");
 const owners=new Function("PGR", 
 'let run={floor:1,tutorialSandbox:true},p1={inventory:[]},p2=null,score=200,playMode="solo",floorEntryCheckpoint={old:true},mode="playing";'+
 'let captureFloorEntryCheckpoint,saveFloorCheckpoint,offerFloorSave,resumeSavedRun,updateSavedRunButton,beginRun=()=>true;'+
 'const UI={savePanel:{}};const window={},$=()=>null;'+
 wrapper+
 'return {capture:()=>captureFloorEntryCheckpoint(),save:()=>saveFloorCheckpoint(),offer:()=>offerFloorSave(),entry:()=>floorEntryCheckpoint,set:r=>run=r};'
 )(api);
 assert(owners.capture()===null);assert(owners.entry()===null);assert(owners.save()===false);assert(owners.offer()===false);assert(storage.get("checkpoint")===before);
 owners.set({floor:1});assert(owners.capture().floor===1);
}
verify(read("game-main.js"),read("progression.js"),assert);
console.log("R353 training checkpoint storage and final owner isolation PASS");


async function verifyCompetition(core,prog){
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const storage=new Map(),localStorage={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const api=new Function("localStorage",'const window={},C={maxFloors:15},localDailyKey=()=>"test";'+cut(prog,"  function isTrainingSandbox(","  function bankFloor(")+cut(prog,"  function dailyResultKey(","  const checkpointStorageKey=")+"return {recordDailyResult,claimDailyAttempt,window}")(localStorage);
 assert.equal(api.recordDailyResult({daily:true,tutorialSandbox:true},999,{level:1}),null);assert.equal(storage.size,0);
 api.window.CCGLostSizzlerOnboardingV120={state:{active:true}};
 assert.equal(api.recordDailyResult({daily:true},999,{level:1}),null);assert.equal(api.claimDailyAttempt(),false);assert.equal(storage.size,0);
 api.window.CCGLostSizzlerOnboardingV120.state={tutorialRequested:true};assert.equal(api.claimDailyAttempt(),false);
 api.window.CCGLostSizzlerOnboardingV120.state={};assert(api.claimDailyAttempt());assert(!api.claimDailyAttempt());
 assert.equal(api.recordDailyResult({daily:true},100,{level:1}).score,100);
 assert.equal(api.recordDailyResult({daily:true,tutorialSandbox:true},900,{level:1}),null);assert.equal(JSON.parse(storage.get("ccg-daily-result-test")).score,100);
 const lines=core.split("\n").filter(l=>/^function weeklyResultPayload\(|^async function submitWeeklyResultOnce\(/.test(l));assert.equal(lines.length,2);
 const weekly=new Function('let run={daily:true,tutorialSandbox:true},score=100,p1={level:1},calls=0;const window={CCGWeeklyChallenge:{finish:()=>++calls}};'+lines.join("\n")+"return {submit:submitWeeklyResultOnce,run:()=>run,set:r=>run=r,window,calls:()=>calls}")();
 assert.equal(await weekly.submit(),null);assert(!weekly.run().weeklySubmitted);weekly.set({daily:true});
 weekly.window.CCGLostSizzlerOnboardingV120={state:{active:true}};assert.equal(await weekly.submit(),null);assert.equal(weekly.calls(),0);
 weekly.window.CCGLostSizzlerOnboardingV120.state={};assert.equal(await weekly.submit(),1);assert.equal(await weekly.submit(),null);assert.equal(weekly.calls(),1);
}
await verifyCompetition(read("game-core.js"),read("progression.js"));
console.log("R354 practice daily and weekly isolation PASS");


function verifyCombatFixture(core){
 const a=core.indexOf("function trainingChamberPlan("),b=core.indexOf("function startWorld(",a);assert(a>=0&&b>a);
 const W={roomAt:(w,x,y)=>w.rooms.find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id??-1,playerWalkable:(m,x,y)=>m[y]?.[x]===0};
 const api=new Function("W",core.slice(a,b)+"return {trainingChamberPlan,prepareTrainingCombat}")(W);
 const make=()=>({world:{rooms:[{id:0,x:1,y:1,w:10,h:5,depth:0},{id:1,x:15,y:1,w:10,h:5,depth:1}],startRoomId:0,exitRoomId:1,map:Array.from({length:10},()=>Array(30).fill(0))},host:{enemies:[{id:"e0",kind:"scout",alive:true,x:18,y:3,hp:2}],items:["health","ammo","torch"].map((kind,i)=>({id:"p"+i,kind,active:true,x:20+i,y:4})),hazardRooms:[],revision:1}});
 assert.equal(api.trainingChamberPlan("unknown"),null);assert.equal(api.trainingChamberPlan("combat-basics").seed,"CCG-TRAINING-COMBAT-01");
 let {world,host}=make(),before=JSON.stringify(host);assert.equal(api.prepareTrainingCombat(world,host,{trainingChamber:"combat-basics"}),null);assert.equal(JSON.stringify(host),before);
 const run={tutorialSandbox:true,trainingChamber:"combat-basics"};
 let spawn=api.prepareTrainingCombat(world,host,run);assert.deepEqual(spawn,{x:2,y:2});assert.equal(host.enemies[0].x,6);assert.equal(host.enemies[0].hp,2);assert(host.items.every((it,i)=>it.x===3+i));assert.equal(host.revision,2);assert.equal(host.trainingFixture.enemyId,"e0");assert.equal(host.trainingFixture.itemIds.length,3);
 ({world,host}=make());world.sanctuaryRooms=[0];before=JSON.stringify(host);assert.equal(api.prepareTrainingCombat(world,host,run),null);assert.equal(JSON.stringify(host),before);
 ({world,host}=make());host.hazardRooms=[{cells:[{x:2,y:2}]}];spawn=api.prepareTrainingCombat(world,host,run);assert(spawn.x!==2||spawn.y!==2);assert(!host.items.some(it=>it.x===2&&it.y===2));
 ({world,host}=make());host.items.pop();before=JSON.stringify(host);assert.equal(api.prepareTrainingCombat(world,host,run),null);assert.equal(JSON.stringify(host),before);
 ({world,host}=make());world.map[2][2]=1;spawn=api.prepareTrainingCombat(world,host,run);assert(spawn.x!==2||spawn.y!==2);
}
verifyCombatFixture(read("game-core.js"));
console.log("R355 explicit combat practice fixture PASS");


async function verifyTrainingLaunchAndGeneratedWorld(read,assert){
 const core=read("game-core.js");
 const start=core.indexOf("let trainingLaunchPending=false;"),end=core.indexOf("function inventoryText(",start);assert(start>=0&&end>start);
 const api=new Function('let mode="menu",calls=[],allowed=true;const window={CCGLostSizzlerV142Bootstrap:{ready:true},CCGLostSizzlerOnboardingV120:{state:{forceTutorial:false,choiceAccepted:false}}},trainingChamberPlan=id=>id==="combat-basics"?{}:null,S={start:()=>{calls.push("audio");return Promise.resolve(true)}},requestPlayFullscreen=()=>{calls.push("fullscreen");return Promise.resolve(allowed)},beginRun=opts=>{calls.push(opts.trainingChamber);mode="playing";return true};'+core.slice(start,end)+'return {start:startTrainingChamber,calls,window,setMode:v=>mode=v,setAllowed:v=>allowed=v}')();
 assert.equal(await api.start("bad"),false);assert.equal(api.calls.length,0);api.window.CCGLostSizzlerV142Bootstrap.ready=false;assert.equal(await api.start("combat-basics"),false);
 api.window.CCGLostSizzlerV142Bootstrap.ready=true;api.setAllowed(false);assert.equal(await api.start("combat-basics"),false);assert.equal(api.calls.join(","),"audio,fullscreen");assert.equal(api.window.CCGLostSizzlerOnboardingV120.state.choiceAccepted,false);
 api.setAllowed(true);api.calls.length=0;const a=api.start("combat-basics"),d=api.start("combat-basics");assert.equal(await d,false);assert.equal(await a,true);assert.equal(api.calls.join(","),"audio,fullscreen,combat-basics");assert.equal(await api.start("combat-basics"),false);api.setMode("menu");api.window.CCGLostSizzlerOnboardingV120.state.active=true;assert.equal(await api.start("combat-basics"),false);api.window.CCGLostSizzlerOnboardingV120.state.active=false;assert.equal(await api.start("combat-basics"),true);
 const i=core.indexOf("function trainingChamberPlan("),j=core.indexOf("function startWorld(",i);assert(i>=0&&j>i);
 const real=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld;\n"+core.slice(i,j)+"\nreturn {W,PGR:window.CCGProgression,SYS:window.CCGSystems,prepareTrainingCombat}")({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const run=real.PGR.makeRun({difficulty,seed:"CCG-TRAINING-COMBAT-01"});run.tutorialSandbox=true;run.trainingChamber="combat-basics";
  const world=real.W.generate(real.PGR.floorSeed(run));world.floor=run.floor;const host=real.W.createHostState(world);real.SYS.decorate(world,host,run);real.W.reconcileSolidFurniture(world,host);real.W.placeWoodenObjectives(world,host);
  const pos=real.prepareTrainingCombat(world,host,run);assert(pos);const fixture=host.trainingFixture;assert.equal(fixture.itemIds.length,3);assert(real.W.playerWalkable(world.map,pos.x,pos.y,host));assert(!real.SYS.inSanctuary(world,pos.x,pos.y));assert.equal(host.enemies.find(e=>e.id===fixture.enemyId).kind,"scout");
  for(const id of fixture.itemIds){const it=host.items.find(v=>v.id===id);assert(it.active);assert(real.W.playerWalkable(world.map,it.x,it.y,host))}
 }
 assert(read("v10-23-tutorial-guidance.js").includes('button.id="training-combat-btn"'));
 assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("combat-basics")'));
}

await verifyTrainingLaunchAndGeneratedWorld(read,assert);
console.log("R356 protected practice launch and generated worlds PASS");


async function verifyPracticeProgressAndRestart(){
 const core=read("game-core.js"),main=read("game-main.js"),local=read("game-local-runtime.js");
 const a=core.indexOf("function noteTrainingPickup("),b=core.indexOf("function sync(){",a);assert(a>=0&&b>a);
 const api=new Function(core.slice(a,b)+"return {noteTrainingPickup,noteTrainingDefeat,trainingObjective}")();
 const run={tutorialSandbox:true,trainingChamber:"combat-basics"},h={trainingFixture:{spawn:{x:1,y:1},enemyId:"e",itemIds:["a","b","c"],collectedIds:[]}},p={id:"P1",x:1,y:1};
 assert.equal(api.trainingObjective({},h,p),null);assert(api.trainingObjective(run,h,p).includes("Move 0/1"));assert(!api.noteTrainingPickup(run,h,{id:"a"},{id:"P2"}));assert(!api.noteTrainingPickup(run,h,{id:"other"},p));assert(api.noteTrainingPickup(run,h,{id:"a"},p));assert(!api.noteTrainingPickup(run,h,{id:"a"},p));assert(!api.noteTrainingDefeat(run,h,{id:"e",alive:true},p));assert(!api.noteTrainingDefeat(run,h,{id:"other",alive:false},p));assert(api.noteTrainingDefeat(run,h,{id:"e",alive:false},p));assert(api.noteTrainingPickup(run,h,{id:"b"},p));assert(api.noteTrainingPickup(run,h,{id:"c"},p));assert(!h.trainingFixture.complete);p.x=2;assert(api.trainingObjective(run,h,p).startsWith("TRAINING COMPLETE"));assert(h.trainingFixture.complete);assert(api.trainingObjective(run,h,p).startsWith("TRAINING COMPLETE"));
 const c=main.indexOf("function syncTrainingRestartButton("),d=main.indexOf("function showRulebook(",c);assert(c>=0&&d>c);
 const hudModeStart=core.indexOf("function r492TrainingHudMode("),hudModeEnd=core.indexOf("function sync(){",hudModeStart);assert(hudModeStart>=0&&hudModeEnd>hudModeStart);
 const rapi=new Function(core.slice(hudModeStart,hudModeEnd)+'let run={tutorialSandbox:true,trainingChamber:"combat-basics"},world={r413Training:true},mode="paused",calls=[],allowed=true,r491Course=null;const R491_TRAINING_ORDER=["combat-basics"],window={};const document={fullscreenElement:null},trainingChamberPlan=x=>x==="combat-basics"?{}:null,requestPlayFullscreen=()=>Promise.resolve(allowed),quitToMenu=async()=>{calls.push("quit");run=null;mode="menu"},beginRun=o=>{calls.push(o.trainingChamber);mode="playing";return true},settlePauseAttackCadence=()=>calls.push("settle"),focusGameplayKeyboard=()=>calls.push("focus");'+main.slice(c,d)+'return {restart:restartTrainingChamber,calls,set:(r,m,w={r413Training:true})=>{run=r;mode=m;world=w},allow:v=>allowed=v}')();
 rapi.allow(false);assert.equal(await rapi.restart(),false);assert.equal(rapi.calls.length,0);rapi.allow(true);const aa=rapi.restart(),bb=rapi.restart();assert.equal(await bb,false);assert.equal(await aa,true);assert.equal(rapi.calls.join(","),"quit,combat-basics,settle,focus");rapi.set({floor:1},"paused");assert.equal(await rapi.restart(),false);rapi.set({floor:1,tutorialSandbox:true,trainingChamber:"combat-basics"},"paused",{});assert.equal(await rapi.restart(),false);assert.equal(rapi.calls.join(","),"quit,combat-basics,settle,focus","stale metadata in a procedural room cannot restart or discard a campaign");
 assert(local.includes("noteTrainingDefeat(run,host,e,attacker)"));assert(local.includes("noteTrainingPickup(run,host,i,p)"));assert(core.includes("r492WriteHudText(UI.mission,trainingText||"));
}
await verifyPracticeProgressAndRestart();
console.log("R357 practice completion and restart PASS");


function verifyEquipmentPractice(read,assert){
 const core=read("game-core.js"),gear=read("v10-42-r80-wearable-equipment.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const kit=cut(gear,"  function gearTierFor(","  function r345GearIcon(")+cut(gear,"  function makeTrainingKit(","  function qualifiesForDrop(");
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,rarityIndex=r=>Math.max(0,PGR.RARITY.indexOf(r));"+kit+"\nwindow.CCGLostSizzlerV142R80WearableEquipment={makeTrainingKit};"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+"\nreturn {W,PGR,SYS:window.CCGSystems,trainingChamberPlan,prepareTrainingEquipment,seedTrainingEquipment,noteTrainingGear,noteTrainingPotion,trainingObjective,makeTrainingKit}")({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("equipment-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingEquipment(world,host,run);assert(pos);assert(api.SYS.inSanctuary(world,pos.x,pos.y));assert(api.W.playerWalkable(world.map,pos.x,pos.y,host));
  const p={id:"P1",inventory:[],inventorySlots:5,inventoryCapacityVersion:2};assert(api.seedTrainingEquipment(p,run,host));assert.equal(p.inventory.length,1);assert.equal(api.PGR.inventoryKindCount(p,"potion"),0);
  const [rare,superior]=api.makeTrainingKit();assert.equal(rare.armourBonus,2);assert.equal(superior.armourBonus,3);
  assert.match(api.trainingObjective(run,host,p),/0\/1.*Equip Jacket/);
  assert(!api.noteTrainingGear(run,host,p,"equip",rare),"a click alone cannot complete practice");
  assert(!api.noteTrainingGear(run,host,p,"equip",superior));assert(!host.trainingFixture.complete);
  p.wearables={body:rare};
  assert(!api.noteTrainingGear({...run,tutorialSandbox:false},host,p,"equip",rare));
  assert(!api.noteTrainingGear(run,host,{...p,id:"P2"},"equip",rare));
  assert(!api.noteTrainingGear(run,host,p,"unequip",rare));
  assert(api.noteTrainingGear(run,host,p,"equip",rare));assert(host.trainingFixture.complete);
  assert(!api.noteTrainingGear(run,host,p,"equip",rare));assert.match(api.trainingObjective(run,host,p),/^TRAINING COMPLETE.*1\/1/);
  assert(!host.trainingFixture.potionUsed);
 }
 assert(gear.includes('noteTrainingGear(run,host,player,"equip",next,old)'));
 assert(gear.includes('noteTrainingGear(run,host,player,"unequip",old)'));
 assert(read("game-local-runtime.js").includes("noteTrainingPotion(run,host,p)"));
 assert(read("v10-23-tutorial-guidance.js").includes('equipment.id="training-equipment-btn"'));
 assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("equipment-basics")'));
}
verifyEquipmentPractice(read,assert);
console.log("R358 equipment practice generation and objective ledger PASS");


function verifyMerchantPracticeAndHookIsolation(read,assert){
 const core=read("game-core.js"),local=read("game-local-runtime.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(core,"function r297MerchantUsesGold(","function r297RenderMerchantTabs(")+cut(core,"function shopScorePrice(","function renderShop(")+cut(core,"function buyShopItem(","function itemInfoDetails(")+`
 let run,host,p1,activeShop,score=42;const document={body:{dataset:{}}},S={sfx(){}},showToast=()=>{},renderShop=()=>{},sync=()=>{};
 return {W,PGR,SYS:window.CCGSystems,trainingChamberPlan,prepareTrainingMerchant,seedTrainingMerchant,noteTrainingMerchant,trainingObjective,buyShopItem,set:(r,h,p,s)=>{run=r;host=h;p1=p;activeShop=s},score:()=>score}`)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("merchant-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingMerchant(world,host,run);assert(pos);const shop=host.shops.find(s=>s.id===host.trainingFixture.shopId);assert(shop&&api.SYS.inSanctuary(world,shop.x,shop.y));assert(api.W.playerWalkable(world.map,pos.x,pos.y,host));
  const p={id:"P1",inventory:[],inventorySlots:5,inventoryCapacityVersion:2,magicSacks:0};assert(api.seedTrainingMerchant(p,run,host));assert.equal(api.PGR.stackLimit({kind:"potion"},p),10);assert.equal(run.gold,12);assert(!api.noteTrainingMerchant(run,host,shop,"buy","magicSack"));
  const q=api.PGR.merchantQuote(p,0,1),sold=api.PGR.merchantSell(run,p,q);assert(sold?.proceeds===1&&run.gold===13);assert(!api.PGR.merchantSell(run,p,q));assert(api.noteTrainingMerchant(run,host,shop,"sell",sold.kind,sold.quantity));
  api.set(run,host,p,shop);assert(api.buyShopItem("potion"));assert.equal(run.gold,11);assert.equal(host.trainingFixture.merchantStage,2);assert(api.buyShopItem("magicSack"));assert.equal(run.gold,1);assert.equal(host.trainingFixture.merchantStage,3);assert.equal(api.score(),42);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));assert.equal(p.magicSacks,1);assert.equal(api.PGR.stackLimit({kind:"potion"},p),11);
 }
 for(const [hook,guard] of [
  ["noteTrainingDefeat","if(run?.tutorialSandbox&&host?.trainingFixture)noteTrainingDefeat(run,host,e,attacker);"],
  ["noteTrainingPickup","if(applied!==false&&run?.tutorialSandbox&&host?.trainingFixture)noteTrainingPickup(run,host,i,p);"],
  ["noteTrainingPotion","if(run?.tutorialSandbox&&host?.trainingFixture)noteTrainingPotion(run,host,p);"]
 ]){
  assert(local.includes(guard));
  const f=new Function("run","host","e","attacker","i","p","applied",guard+"return true");
  assert(f({}, {}, {}, {}, {}, {},true));assert(f({tutorialSandbox:true},{}, {}, {}, {}, {},true));
  let called=0;const g=new Function("run","host","e","attacker","i","p","applied",hook,guard+"return true");
  g({tutorialSandbox:true},{trainingFixture:{}},{},{},{},{},true,()=>called++);assert.equal(called,1);
  if(hook==="noteTrainingPickup"){g({tutorialSandbox:true},{trainingFixture:{}},{},{},{},{},false,()=>called++);assert.equal(called,1)}
 }
 assert(read("v10-23-tutorial-guidance.js").includes('merchant.id="training-merchant-btn"'));
 assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("merchant-basics")'));
}
verifyMerchantPracticeAndHookIsolation(read,assert);
console.log("R359 merchant practice transactions and campaign hook isolation PASS");


function verifyBladePractice(read,assert){
 const core=read("game-core.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+"return {W,PGR,SYS,trainingChamberPlan,prepareTrainingTrap,trainingObjective,noteTrainingPickup}")({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("trap-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingTrap(world,host,run);assert(pos);const f=host.trainingFixture,h=host.hazardRooms.find(h=>h.id===f.hazardId);
  assert.equal(h.type,"blade");assert(api.W.playerWalkable(world.map,pos.x,pos.y,host));assert(!api.SYS.inSanctuary(world,pos.x,pos.y));
  assert(api.SYS.hazardCellState(h,f.crossing.x,f.crossing.y,0).warning);assert(api.SYS.hazardCellState(h,f.crossing.x,f.crossing.y,800).active);assert(!api.SYS.hazardCellState(h,f.crossing.x,f.crossing.y,1600).active);
  const p={id:"P1",...pos,health:10,maxHealth:10};assert(api.trainingObjective(run,host,p).includes("Cross"));Object.assign(p,f.crossing);host.floorElapsed=800;api.trainingObjective(run,host,p);assert(!f.crossed);
  host.floorElapsed=1600;api.trainingObjective(run,host,p);assert(f.crossed);Object.assign(p,f.goal);assert(api.noteTrainingPickup(run,host,{id:f.itemIds[0]},p));assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));
  // A fresh attempt that takes damage must fail even if health is restored.
  const world2=api.W.generate(api.PGR.floorSeed(run));world2.floor=1;const host2=api.W.createHostState(world2);api.SYS.decorate(world2,host2,run);api.W.reconcileSolidFurniture(world2,host2);api.W.placeWoodenObjectives(world2,host2);
  const pos2=api.prepareTrainingTrap(world2,host2,run);assert(pos2);const damaged={id:"P1",...pos2,health:9,maxHealth:10};assert(api.trainingObjective(run,host2,damaged).includes("Damage taken"));damaged.health=10;assert(api.trainingObjective(run,host2,damaged).includes("Damage taken"));
 }
 assert(core.includes("old1?preservePlayer(old1,world.start.x,world.start.y):makePlayer"));
 assert(read("v10-23-tutorial-guidance.js").includes('traps.id="training-traps-btn"'));
 assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("trap-basics")'));
}
verifyBladePractice(read,assert);
console.log("R360 blade training timing, damage latch and campaign entrance contract PASS");


function verifyRescuePractice(read,assert){
 const core=read("game-core.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems;let world;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(play,"function r348LeaveScoutAtDeathCache(","function triggerArena(")+`
 let run,host,p1,mode="playing";const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),showToast=()=>{},setTimeout=()=>{};
 return {W,PGR,SYS,trainingChamberPlan,prepareTrainingRescue,trainingObjective,r348LeaveScoutAtDeathCache,triggerRescue,set:(w,r,h,p)=>{world=w;run=r;host=h;p1=p}}`)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("rescue-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingRescue(world,host,run);assert(pos);const f=host.trainingFixture,r=host.rescue,p={id:"P1",...pos};api.set(world,run,host,p);
  assert(!api.SYS.inSanctuary(world,r.x,r.y));assert(api.SYS.inSanctuary(world,f.target.x,f.target.y));assert.equal(Math.abs(pos.x-r.x)+Math.abs(pos.y-r.y),1);assert(f.route.length>=5);assert(f.route.every(p=>api.W.playerWalkable(world.map,p.x,p.y,host)));assert(api.SYS.pathStep(world,host,r,f.target,true));
  assert(api.trainingObjective(run,host,p).includes("Approach"));api.triggerRescue(p);assert(r.following);assert(api.trainingObjective(run,host,p).includes("Escort"));
  assert(api.r348LeaveScoutAtDeathCache(host,pos));assert(!r.following&&!r.rescued);assert(api.trainingObjective(run,host,p).includes("death box"));
  api.triggerRescue(p);assert(r.following&&!r.r348WaitingAtDeath);
  let steps=0;while(!api.SYS.inSanctuary(world,r.x,r.y)&&steps++<30){const next=api.SYS.pathStep(world,host,r,f.target,true);assert(next);Object.assign(r,next)}
  assert(api.SYS.inSanctuary(world,r.x,r.y));assert(!api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));r.rescued=true;r.following=false;assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));
 }
 const guide=read("v10-23-tutorial-guidance.js");
 assert(guide.includes('toggle.id="training-grounds-toggle"'));assert(guide.includes('panel.id="training-grounds-chambers"'));assert(guide.includes('panel.appendChild(node)'));assert(guide.includes('rescue.id="training-rescue-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("rescue-basics")'));
}
verifyRescuePractice(read,assert);
console.log("R361 actual scout recovery, sanctuary route and chamber selection PASS");


function verifyWardenPractice(read,assert){
 const core=read("game-core.js"),ward=read("v10-42-warden-purpose-overhaul.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js","ai.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG,A=window.CCGAI;"+cut(core,"function baseWeapon(","function makePlayer(")+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+`
 let run,host,world,p1,score=0,mode="playing";
 const performance={now:()=>1000},setInterval=()=>1,clearInterval=()=>{},addEventListener=()=>{},S={sfx(){},setStalkerNear(){}},showToast=()=>{},awardXP=(p,n)=>{p.totalXp=(p.totalXp||0)+n},localPlayers=()=>[p1],findLocal=()=>p1;
 let isDeathStalkerEnemy=e=>Boolean(e?.deathStalker&&e?.voidStalker),damageEnemy=(e,power)=>{if(!isDeathStalkerEnemy(e)){e.hp-=power;if(e.hp<=0){e.hp=0;e.alive=false;run.stats.kills++}}},hitStalker=()=>true,banishmentState,permanentlyBanish,activateBanishment,useBanishment;
 `+ward+`
 return {W,PGR,SYS,C,A,trainingChamberPlan,prepareTrainingWarden,seedTrainingWarden,trainingObjective,activate:p=>activateBanishment(p),state:p=>banishmentState(p),damage:(e,power)=>damageEnemy(e,power,"energy",p1),hit:b=>hitStalker(b),set:(w,r,h,p)=>{world=w;run=r;host=h;p1=p;score=0}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const chamber of ["death-stalker","count-loadula"])for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan(chamber),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingWarden(world,host,run);assert(pos);const f=host.trainingFixture,t=f.wardenType==="count"?host.stalker:host.enemies.find(e=>e.id===f.wardenId);
  assert(t.id===f.wardenId);assert(api.A.lineOfSight(world.map,pos,t,8,host));assert.equal(Math.abs(pos.x-t.x)+Math.abs(pos.y-t.y),4);assert(!api.SYS.inSanctuary(world,t.x,t.y));
  const p={id:"P1",...pos,inventory:[],inventorySlots:5,inventoryCapacityVersion:2,maxHealth:12,maxMana:100,level:1};assert(api.seedTrainingWarden(p,run,host));assert.equal(p.weapon.id,"pulse");assert.equal(p.firearmUnlocked,true);assert.equal(p.mana,p.maxMana);assert(p.mana>=p.weapon.ammo);api.set(world,run,host,p);
  assert.equal(api.PGR.inventoryKindCount(p,"banishment"),1);assert(api.trainingObjective(run,host,p).includes("Charge"));assert(api.state(p).nearest===t);
  assert(api.activate(p));assert.equal(api.PGR.inventoryKindCount(p,"banishment"),0);assert(t.v142WardBroken&&t.hp>0&&!t.v142WardenDefeated);assert(api.trainingObjective(run,host,p).includes("Finish"));assert(!api.activate(p));
  if(f.wardenType==="count"){for(let i=0;i<100&&t.awake;i++)api.hit({x:t.x,y:t.y,power:8,owner:"P1"})}else{for(let i=0;i<100&&t.alive;i++)api.damage(t,8)}
  assert(t.v142WardenDefeated&&t.v142WardState==="defeated");assert(f.wardenType==="count"?!t.awake:!t.alive);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));assert.equal(run.stats.wardenKills,1);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('death.id="training-death-stalker-btn"'));assert(read("v10-23-tutorial-guidance.js").includes('count.id="training-count-loadula-btn"'));
}
verifyWardenPractice(read,assert);
console.log("R362 generated Warden practices and real charge/defeat wrapper PASS");


function verifyAlchemyPractice(read,assert){
 const core=read("game-core.js"),stable=read("v10-42-artefact-shop-stability.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+`
 let run,host,p1,activeShop,score=42;
 const S={sfx(){}},showToast=()=>{},broadcastWorld=()=>{},sync=()=>{},setInterval=()=>1,clearInterval=()=>{},setTimeout=()=>{},addEventListener=()=>{},queueMicrotask=()=>{};
 let buyShopItem=()=>false,renderShop=()=>{};
 window.CCGDungeonProgressionFoundation={ready:true};
 `+stable+`
 return {W,PGR,SYS,C,trainingChamberPlan,prepareTrainingAlchemy,seedTrainingAlchemy,trainingObjective,set:(r,h,p,s)=>{run=r;host=h;p1=p;activeShop=s},trade:()=>buyShopItem("banishment"),score:()=>score};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("alchemy-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingAlchemy(world,host,run);assert(pos);const f=host.trainingFixture,shop=host.shops.find(s=>s.id===f.shopId);assert(shop.v142Alchemist);assert(api.SYS.inSanctuary(world,pos.x,pos.y));
  const p={id:"P1",...pos,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};assert(api.seedTrainingAlchemy(p,run,host));assert.equal(p.banishmentEssence,f.essenceCost);assert.equal(api.PGR.inventoryKindCount(p,"banishment"),0);
  api.set(run,host,p,shop);const gold=run.gold;assert(api.trainingObjective(run,host,p).includes("Distil"));
  p.banishmentEssence--;assert(!api.trade());assert(!f.distilled);p.banishmentEssence++;
  assert(api.trade());assert.equal(p.banishmentEssence,0);assert.equal(api.PGR.inventoryKindCount(p,"banishment"),1);assert(f.distilled);assert(run.gold===gold&&api.score()===42);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));
  p.banishmentEssence=f.essenceCost;assert(!api.trade());assert.equal(p.banishmentEssence,f.essenceCost);assert.equal(api.PGR.inventoryKindCount(p,"banishment"),1);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('alchemy.id="training-alchemy-btn"'));
 assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("alchemy-basics")'));
}
verifyAlchemyPractice(read,assert);
console.log("R363 native alchemist practice and transaction isolation PASS");


function verifyPuzzlePractice(read,assert){
 const core=read("game-core.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(play,"function startMemoryPuzzle(","function weightBridgeCell(")+`
 let world,host,run,p1,score=0;const localPlayers=()=>[p1],S={sfx(){}},P={cyan:"cyan",gold:"gold"},showToast=()=>{},floatText=()=>{},awardXP=()=>{},beginDoorOpening=()=>{},spawnPuzzleAmbush=()=>0;
 return {W,PGR,SYS,trainingChamberPlan,trainingObjective,triggerMemoryPuzzle,updateMemoryPuzzle,triggerSequenceTorch,set:(w,h,r,p)=>{world=w;host=h;run=r;p1=p;score=0},score:()=>score};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const chamber of ["memory-basics","torch-basics"])for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan(chamber),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.SYS.prepareTrainingPuzzle(world,host,run);assert(pos);const f=host.trainingFixture,z=chamber==="memory-basics"?host.memoryPuzzle:host.sequenceTorchPuzzle,chest=host.chests.find(c=>c.id===f.chestId);const p={id:"P1",...pos,health:10};api.set(world,host,run,p);
  assert(!chest.active);assert(!api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));
  if(chamber==="memory-basics"){
   assert.equal(z.sequence.length,5);Object.assign(p,z.activator);api.triggerMemoryPuzzle(p,true);assert.equal(z.phase,"show");api.updateMemoryPuzzle(z.sequence.length*760+420);assert.equal(z.phase,"input");
   Object.assign(p,z.tiles[z.sequence[1]]);api.triggerMemoryPuzzle(p,true);assert.equal(z.failures,1);assert.equal(z.phase,"idle");assert(!chest.active);
   Object.assign(p,pos);api.updateMemoryPuzzle(0);Object.assign(p,z.activator);api.triggerMemoryPuzzle(p,true);api.updateMemoryPuzzle(z.sequence.length*760+420);
   for(const index of z.sequence){Object.assign(p,z.tiles[index]);api.triggerMemoryPuzzle(p,true)}assert(z.solved);assert.equal(api.score(),500);
  }else{
   Object.assign(p,z.torches.find(t=>t.dir==="N"));assert(!api.triggerSequenceTorch(p,false));assert.equal(z.progress,0);
   Object.assign(p,z.torches.find(t=>t.dir==="E"));assert(!api.triggerSequenceTorch(p,true));assert.equal(z.failures,1);assert.equal(z.progress,0);assert(!chest.active);
   for(const dir of z.sequence){Object.assign(p,z.torches.find(t=>t.dir===dir));assert(api.triggerSequenceTorch(p,true))}assert(z.solved);assert.equal(api.score(),650);
  }
  assert(chest.active);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));
 }
 const guide=read("v10-23-tutorial-guidance.js"),bootstrap=read("v10-42-bootstrap.js");
 assert(guide.includes('memory.id="training-memory-btn"'));assert(guide.includes('torch.id="training-torch-btn"'));assert(bootstrap.includes('startTrainingChamber("memory-basics")'));assert(bootstrap.includes('startTrainingChamber("torch-basics")'));
}
verifyPuzzlePractice(read,assert);
console.log("R364 native puzzle replay, failure/reset and reward completion PASS");


function verifyBridgePractice(read,assert){
 const core=read("game-core.js"),play=read("game-play.js"),local=read("game-local-runtime.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(play,"function weightBridgeCell(","function bossFightState(")+cut(play,"function activateSwitch(","function triggerSwitch(")+cut(local,"function recoverBridgeThiefStash(","const r302ImpactOrigins=")+`
 let world,host,run,p1,score=0,shake=0;const localPlayers=()=>[p1],S={sfx(){}},P={red:"red",gold:"gold"},showToast=()=>{},floatText=()=>{},burst=()=>{},ring=()=>{},updateQuests=()=>{},performance={now:()=>2000};
 const puzzleFloorCells=()=>[],bridgeThiefRecoveryCells=()=>[];
 return {W,PGR,SYS,trainingChamberPlan,seedTrainingBridge,trainingObjective,r497BridgePotionReserved,r497BridgePracticeStatus,weightBridgeBlocks,triggerWeightBridge,activateSwitch,recoverBridgeThiefStash,set:(w,h,r,p)=>{world=w;host=h;run=r;p1=p;score=0},score:()=>score};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("bridge-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.SYS.prepareTrainingBridge(world,host,run);assert(pos);const f=host.trainingFixture,b=host.weightBridge,p={id:"P1",...pos,inventory:[],inventorySlots:5,inventoryCapacityVersion:2,maxHealth:12,maxMana:100,weapon:{id:"pulse"}};api.set(world,host,run,p);
  assert(api.seedTrainingBridge(p,run,host));assert.match(api.trainingObjective(run,host,p),/0\/5.*Drop/);
  const authored={...world,r413Training:true},potion=p.inventory[0];
  assert(api.r497BridgePotionReserved(run,authored,host,p,potion));assert(!api.r497BridgePotionReserved(run,world,host,p,potion));assert(!api.r497BridgePotionReserved({...run,tutorialSandbox:false},authored,host,p,potion));assert(!api.r497BridgePotionReserved(run,authored,{...host,weightBridge:null},p,potion));assert(!api.r497BridgePotionReserved(run,authored,host,{...p,id:"P2"},potion));assert(!api.r497BridgePotionReserved(run,authored,host,p,{kind:"torch"}));assert(api.weightBridgeBlocks(p,b.bridgeTiles[0].x,b.bridgeTiles[0].y));assert(api.weightBridgeBlocks(p,b.pitTiles[0].x,b.pitTiles[0].y));
  const item=api.PGR.inventoryRemove(p,0);host.items.push({id:"dropped-training-potion",...pos,kind:"potion",active:true,carriedItem:item});assert.match(api.trainingObjective(run,host,p),/1\/5.*Cross/);assert(!api.weightBridgeBlocks(p,b.bridgeTiles[0].x,b.bridgeTiles[0].y));Object.assign(p,f.landing);api.triggerWeightBridge(p);
  assert(b.crossed&&b.collapsed);assert.equal(b.stolenItems.length,1);assert.equal(api.score(),500);assert(api.weightBridgeBlocks(p,b.bridgeTiles[0].x,b.bridgeTiles[0].y));assert.match(api.trainingObjective(run,host,p),/2\/5.*Shoot/);
  const sw=host.switches.find(s=>s.id===b.switchId);assert(!api.activateSwitch(sw,p,false));assert(api.activateSwitch(sw,p,true));assert(b.rebuilt&&!b.collapsed);assert(!api.weightBridgeBlocks(p,b.bridgeTiles[0].x,b.bridgeTiles[0].y));
  const thief=host.enemies.find(e=>e.id===b.thiefId);assert(thief);assert.match(api.trainingObjective(run,host,p),/3\/5.*Thief/);thief.alive=false;api.recoverBridgeThiefStash(thief,p);
  assert(b.thiefDefeated&&b.stolenItems.length===0);assert.equal(api.PGR.inventoryKindCount(p,"potion"),1);assert.equal(api.score(),1250);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));assert.equal(api.r497BridgePracticeStatus(f,b,p).completed,5);assert(!api.r497BridgePotionReserved(run,authored,host,p,p.inventory[0]));assert(!api.recoverBridgeThiefStash(thief,p));assert.equal(api.score(),1250);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('bridge.id="training-bridge-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("bridge-basics")'));
}
verifyBridgePractice(read,assert);
console.log("R365 native weight bridge, switch and inventory recovery PASS");


function verifyWindPractice(read,assert){
 const core=read("game-core.js"),play=read("game-play.js"),local=read("game-local-runtime.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const wi=play.indexOf("function triggerHauntedCorridor("),wj=play.indexOf("\nfunction ",wi+1);assert(wi>=0&&wj>wi);
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+play.slice(wi,wj)+cut(local,"function r297AutoTorchPickup(","function floorItemCarryCandidate(")+`
 let host,run;const particles=[],S={sfx(){},windWhistle(){}},P={cyan:"cyan"},showToast=()=>{},floatText=()=>{};
 return {W,PGR,SYS,trainingChamberPlan,trainingObjective,noteTrainingPickup,triggerHauntedCorridor,r297AutoTorchPickup,r297IgniteCollectedTorch,r496WindPracticePending,r496WindPracticePickupBlock,set:(h,r)=>{host=h;run=r}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("wind-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.SYS.prepareTrainingWind(world,host,run);assert(pos);const f=host.trainingFixture,p={id:"P1",...pos,torchMs:56000,inventory:[{kind:"torch",qty:1}]};api.set(host,run);
  assert.equal(host.spiderNest.corridorCells.length,4);assert(api.trainingObjective(run,host,p).includes("Enter"));api.triggerHauntedCorridor(p);assert.equal(p.torchMs,56000);
  const authored={...world,r413Training:true},replacement=host.items.find(it=>it.id===f.itemIds[0]);
  assert.equal(api.r496WindPracticePending(run,world,host,p),null,"generated or stale campaign world must not protect the demonstration flame");
  assert.equal(api.r496WindPracticePickupBlock(run,world,host,p,replacement),null);
  assert.equal(api.r496WindPracticePending(run,authored,host,p),f);
  assert.equal(api.r496WindPracticePickupBlock(run,authored,host,p,replacement).title,"WIND PRACTICE");
  assert.equal(api.r496WindPracticePickupBlock(run,authored,host,p,{id:"unrelated-torch"}),null);
  assert.equal(api.r496WindPracticePending(run,authored,host,{...p,id:"P2"}),null);
  Object.assign(p,host.spiderNest.corridorCells[0]);api.triggerHauntedCorridor(p);assert.equal(p.torchMs,0);assert.equal(api.PGR.inventoryKindCount(p,"torch"),1);assert(api.trainingObjective(run,host,p).includes("Collect"));
  assert.equal(api.r496WindPracticePending(run,authored,host,p),null);assert.equal(api.r496WindPracticePickupBlock(run,authored,host,p,replacement),null);
  Object.assign(p,f.goal);const torch=host.items.find(it=>it.id===f.itemIds[0]);assert(api.r297AutoTorchPickup(torch));api.noteTrainingPickup(run,host,torch,p);assert(!api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));api.r297IgniteCollectedTorch(p);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));assert.equal(api.PGR.inventoryKindCount(p,"torch"),1);
  Object.assign(p,host.spiderNest.corridorCells[0]);api.triggerHauntedCorridor(p);assert(p.torchMs>0);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('wind.id="training-wind-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("wind-basics")'));
}
verifyWindPractice(read,assert);
console.log("Native wind corridor, extinguish and relight training PASS");


function verifyQuestPractice(read,assert){
 const core=read("game-core.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const si=play.indexOf("function triggerShrine("),sj=play.indexOf("\nfunction ",si+1);assert(si>=0&&sj>si);
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(play,"function r349ContractSpec(","function triggerTrader(")+play.slice(si,sj)+`
 let world,host,run,mode="playing";const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),S={sfx(){}},showToast=()=>{},updateQuests=()=>{},sync=()=>{};
 return {W,PGR,SYS,trainingChamberPlan,r413TrainingLayout,trainingObjective,triggerShrine,plan:p=>r418ContractPlan(p,{npc:host.r349Questgiver,kind:"quest"}),commit:(p,q)=>r418CommitContract(p,{npc:host.r349Questgiver,kind:"quest"},q),set:(w,h,r)=>{world=w;host=h;run=r}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("quest-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const {world,host}=api.r413TrainingLayout(api.PGR.floorSeed(run),run);assert.equal(world.rooms.length,1);assert.equal(host.enemies.length,0);
  const pos=api.SYS.prepareTrainingQuest(world,host,run);assert(pos);const f=host.trainingFixture,p={id:"P1",...pos,health:10,maxHealth:12,mana:100,maxMana:100,armor:0};api.set(world,host,run);const gold=run.gold;
  assert(api.trainingObjective(run,host,p).includes("Accept Quest"));assert.equal(api.plan(p),null);assert(!run.r349Contracts);
  const npc=host.r349Questgiver;Object.assign(p,npc);assert.equal(api.plan(p),null,"Solid NPC tile is not an interaction position");
  Object.assign(p,{x:npc.x-1,y:npc.y});const offer=api.plan(p);assert.equal(offer.action,"accept");assert(!run.r349Contracts,"Preview/decline never accepts");
  assert(api.commit(p,offer));const q=run.r349Contracts["1"];assert(q.name==="SISTER ROWAN"&&q.stat==="shrines");assert(!q.claimed);
  assert(!api.commit(p,api.plan(p)));assert.equal(run.gold,gold);run.stats.shrines++;assert.equal(api.plan(p).action,"progress");assert(!api.commit(p,api.plan(p)));assert(!q.claimed);run.stats.shrines--;
  const shrine=host.shrines.find(s=>s.id===f.shrineId);Object.assign(p,shrine);api.triggerShrine(p);assert(!shrine.active);assert(api.trainingObjective(run,host,p).includes("Claim Reward"));assert.equal(api.plan(p),null);assert(!q.claimed);
  Object.assign(p,{x:npc.x-1,y:npc.y});assert.equal(api.plan(p).action,"claim");assert(api.commit(p,api.plan(p)));assert(q.claimed);assert.equal(run.gold,gold+q.gold);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));assert(!api.commit(p,api.plan(p)));assert.equal(run.gold,gold+q.gold);
  const campaign=api.PGR.makeRun({difficulty,seed:plan.seed});api.set(world,host,campaign);assert.equal(api.plan(p),null);assert(!campaign.r349Contracts);
 }
 assert(read("game-render.js").includes('run.trainingChamber==="quest-basics"'));assert(read("v10-23-tutorial-guidance.js").includes('quest.id="training-quest-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("quest-basics")'));
}
verifyQuestPractice(read,assert);
console.log("R368 native Quest Hall contract acceptance, shrine and reward PASS");


function verifySecretPractice(read,assert){
 const core=read("game-core.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(play,"function beginDoorOpening(","function diagonalClear(")+`
 let world,host,run,mode="playing",score=0,shake=0,now=1000;const stats={secrets:0,doors:0},S={sfx(){}},P={gold:"gold",pink:"pink",cyan:"cyan"},showToast=()=>{},updateQuests=()=>{},floatText=()=>{},floatPickupText=()=>{},applyLoot=()=>{},setTimeout=()=>{},performance={now:()=>now};
 return {W,PGR,SYS,trainingChamberPlan,trainingObjective,tryDoor,updateDoors,tryChest,stats,score:()=>score,advance:()=>{now+=1200},set:(w,h,r)=>{world=w;host=h;run=r;score=0;stats.secrets=0}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("secret-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.SYS.prepareTrainingSecret(world,host,run);assert(pos,"native passage missing for "+difficulty);const f=host.trainingFixture,p={id:"P1",...pos,bronzeKeys:0,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};api.set(world,host,run);
  const door=host.doors.find(d=>d.id===f.doorId),chest=host.chests.find(c=>c.id===f.chestId);assert(door.hidden&&door.locked&&door.cracked&&door.secretPassage);assert(chest.active&&!chest.locked);
  assert(api.trainingObjective(run,host,p).includes("cracked wall"));assert(!api.tryDoor(p,door.x,door.y));assert(!door.hidden&&!door.locked&&door.opening);assert.equal(run.stats.secrets,1);assert.equal(api.stats.secrets,1);
  assert(!api.tryDoor(p,door.x,door.y));assert.equal(run.stats.secrets,1);assert(api.trainingObjective(run,host,p).includes("Wait"));api.advance();api.updateDoors();assert(door.open&&!door.opening);assert(api.tryDoor(p,door.x,door.y));assert(api.trainingObjective(run,host,p).includes("open the chest"));
  const vec={east:[1,0],west:[-1,0],south:[0,1],north:[0,-1]}[door.side];Object.assign(p,{x:chest.x-vec[0],y:chest.y-vec[1]});assert(api.tryChest(p,chest.x,chest.y));assert(chest.opened&&!chest.active);assert.equal(run.stats.chests,1);assert(api.score()>0);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));const score=api.score();api.tryChest(p,chest.x,chest.y);assert.equal(api.score(),score);assert.equal(p.bronzeKeys,0);
  const campaign=api.PGR.makeRun({difficulty,seed:plan.seed});assert.equal(api.SYS.prepareTrainingSecret(world,host,campaign),null);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('secret.id="training-secret-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("secret-basics")'));
}
verifySecretPractice(read,assert);
console.log("R369 native secret passage discovery, opening and chest claim PASS");


function verifyRecoveryPractice(read,assert){
 const core=read("game-core.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(play,"function releaseSealedDeathRoom(","const runtimeDeathRecovery=")+cut(play,"function r348LeaveScoutAtDeathCache(","function triggerRescue(")+cut(play,"function triggerDeathCache(","\nfunction ")+`
 let world,host,run,p1,p2,mode="playing",score=200,shake=0,damageFlash=0,fire1=0,fire2=0,fireBuffer1=0,fireBuffer2=0;
 const events=[],input=new Set(),explored=new Map(),S={sfx(){},isEnabled:()=>true},P={gold:"gold",cyan:"cyan",red:"red"},performance={now:()=>1000};
 function addEventListener(){}
 const showToast=()=>{},sync=()=>{},floatText=()=>{},burst=()=>{},ring=()=>{},say=()=>{},queueLevelChoice=()=>{},focusGameplayKeyboard=()=>{},offerFloorSave=()=>{},restoreWeightBridgeAfterRespawn=()=>false,dispatchEvent=e=>events.push(e),CustomEvent=class{constructor(type,opts){this.type=type;this.detail=opts.detail}},endRun=()=>{mode="ended"},setTimeout=()=>{};
 return {W,PGR,SYS,trainingChamberPlan,prepareTrainingRecovery,seedTrainingRecovery,trainingObjective,authoritativeDamagePlayer,finishPendingDeathRespawn,triggerDeathCache,score:()=>score,mode:()=>mode,set:(w,h,r,p)=>{world=w;host=h;run=r;p1=p;mode="playing";score=200;pendingDeathConfirmation=null;events.length=0}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")},removeItem:()=>{throw Error("unexpected campaign deletion")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("recovery-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingRecovery(world,host,run);assert(pos,"recovery fixture missing "+difficulty);const f=host.trainingFixture,p={id:"P1",name:"Training",...pos,health:12,maxHealth:12,mana:100,maxMana:100,level:1,xp:0,totalXp:0,armor:0,inventory:[],inventorySlots:5,inventoryCapacityVersion:2,skills:[],pendingLevels:0};api.set(world,host,run,p);
  assert(api.seedTrainingRecovery(p,run,host));assert.equal(p.health,1);assert.equal(p.totalXp,600);assert.equal(api.PGR.inventoryKindCount(p,"potion"),1);
  const hazard=host.hazardRooms.find(h=>h.id===f.hazardId);assert(api.SYS.hazardCellState(hazard,f.target.x,f.target.y,800).active);assert(!api.SYS.hazardCellState(hazard,pos.x,pos.y,800).active);assert(api.trainingObjective(run,host,p).includes("Stand"));
  Object.assign(p,f.target);api.authoritativeDamagePlayer(p,1,false,"TRAINING RECOVERY EMBERS trap");assert.equal(api.mode(),"respawning");assert.equal(run.stats.deaths,1);assert.equal(api.score(),100);assert(p.totalXp<600);assert.equal(p.inventory.length,0);assert.equal(p.x,world.start.x);assert.equal(p.y,world.start.y);
  const cache=host.deathCaches.find(c=>c.id===f.cacheId);assert(cache?.active&&cache.score===100&&cache.xp>0);assert(api.trainingObjective(run,host,p).includes("Confirm"));assert(!api.finishPendingDeathRespawn({playerId:"P2"}));assert(api.finishPendingDeathRespawn({playerId:"P1"}));assert.equal(api.mode(),"playing");assert(api.trainingObjective(run,host,p).includes("Return"));
  api.triggerDeathCache(p);assert(cache.active);Object.assign(p,f.target);api.triggerDeathCache(p);assert(!cache.active);assert.equal(api.score(),200);assert.equal(p.totalXp,600);assert.equal(api.PGR.inventoryKindCount(p,"potion"),1);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));api.triggerDeathCache(p);assert.equal(api.score(),200);assert.equal(run.stats.deathCachesRecovered,1);
  const campaign=api.PGR.makeRun({difficulty,seed:plan.seed});assert.equal(api.prepareTrainingRecovery(world,host,campaign),null);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('recovery.id="training-recovery-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("recovery-basics")'));assert(play.includes('if(!run.tutorialSandbox)PGR.clearCheckpoint()'));
}
verifyRecoveryPractice(read,assert);
console.log("R370 native death, confirmation and cache recovery PASS");


function verifyGuardianPractice(read,assert){
 const core=read("game-core.js"),local=read("game-local-runtime.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const weapon=core.match(/function baseWeapon\(\)\{[^\n]+\}/)?.[0];assert(weapon);
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+weapon+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(local,"function elementalDamage(","\nfunction ")+cut(local,"const r302ImpactOrigins=","function r290FurnitureBurst(")+`
 let world,host,run,p1,score=0;const explored=new Map(),stats={elites:0},S={sfx(){}},P={gold:"gold",cyan:"cyan",red:"red",blue:"blue",white:"white",purple:"purple",orange:"orange",pink:"pink"},performance={now:()=>1000};
 const isDeathStalkerEnemy=e=>Boolean(e.deathStalker),showToast=()=>{},floatText=()=>{},burst=()=>{},ring=()=>{},knockEnemyAway=()=>{},recordEnemyDefeat=()=>{},onFX=()=>{},updateQuests=()=>{},awardXP=(p,xp,reason)=>PGR.gainXP(p,run,xp,reason);
 return {W,PGR,SYS,trainingChamberPlan,seedTrainingGuardian,trainingObjective,noteTrainingDefeat,damageEnemy,score:()=>score,set:(w,h,r,p)=>{world=w;host=h;run=r;p1=p;score=0}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("guardian-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const native=host.guardian,pos=api.SYS.prepareTrainingGuardian(world,host,run);assert(pos,"native Guardian fixture missing "+difficulty);const f=host.trainingFixture,e=host.guardian,p={id:"P1",...pos,health:1,maxHealth:12,mana:0,maxMana:100,level:1,xp:0,totalXp:0,inventory:[],inventorySlots:5,inventoryCapacityVersion:2,skills:[],pendingLevels:0};api.set(world,host,run,p);
  assert(e===native&&e.guardian&&e.kind==="guardian"&&host.enemies.includes(e));assert.equal(e.maxHp,20);assert.equal(e.weakness,"fire");assert(api.seedTrainingGuardian(p,run,host));assert(p.firearmUnlocked&&p.weapon.id==="pulse");assert.equal(p.health,p.maxHealth);assert.equal(p.mana,p.maxMana);assert.equal(api.PGR.inventoryKindCount(p,"potion"),1);
  assert(!api.noteTrainingDefeat(run,host,{id:"other",alive:false},p));assert(!api.noteTrainingDefeat(run,host,e,p));assert(api.trainingObjective(run,host,p).includes("HP 20/20"));
  api.damageEnemy(e,2,"energy",p);assert.equal(e.hp,18);assert(api.trainingObjective(run,host,p).includes("HP 18/20"));api.damageEnemy(e,2,"fire",p);assert.equal(e.hp,14);assert(!f.complete);
  api.damageEnemy(e,14,"energy",p);assert(!e.alive&&e.hp===0&&f.defeated);assert.equal(api.score(),900);assert.equal(run.stats.kills,1);assert.equal(p.totalXp,100);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));api.damageEnemy(e,10,"energy",p);assert.equal(api.score(),900);assert.equal(run.stats.kills,1);
  const campaign=api.PGR.makeRun({difficulty,seed:plan.seed});assert.equal(api.SYS.prepareTrainingGuardian(world,host,campaign),null);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('guardian.id="training-guardian-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("guardian-basics")'));
}
verifyGuardianPractice(read,assert);
console.log("R371 native Guardian identity, elemental damage and defeat ledger PASS");


function verifySanctuaryPractice(read,assert){
 const core=read("game-core.js"),local=read("game-local-runtime.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(local,"function usePotion(","\nfunction ")+cut(play,"function hurtPlayer(","const canonicalPlayerDamage=")+`
 let world,host,run;const S={sfx(){}},showToast=()=>{},sync=()=>{};
 return {W,PGR,SYS,trainingChamberPlan,prepareTrainingSanctuary,seedTrainingSanctuary,trainingObjective,noteTrainingPotion,usePotion,hurtPlayer,set:(w,h,r)=>{world=w;host=h;host.worldRef=w;run=r}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("sanctuary-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);api.set(world,host,run);
  const pos=api.prepareTrainingSanctuary(world,host,run);assert(pos,"sanctuary route unavailable "+difficulty);const f=host.trainingFixture,p={id:"P1",...pos,maxHealth:12,health:12,maxMana:100,mana:20,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
  assert(api.seedTrainingSanctuary(p,run,host));assert.equal(p.health,8);assert(!api.SYS.inSanctuary(world,p.x,p.y));assert(api.trainingObjective(run,host,p).includes("Enter"));assert(!api.noteTrainingPotion(run,host,p));assert(!f.complete);
  for(let i=f.route.length-1;i>=0;i--){const q=f.route[i];assert(api.W.playerWalkable(world.map,q.x,q.y,host));if(i>0){const next=f.route[i-1];assert.equal(Math.abs(q.x-next.x)+Math.abs(q.y-next.y),1)}Object.assign(p,q)}
  assert(api.SYS.inSanctuary(world,p.x,p.y));assert((world.wallLights||[]).some(l=>l.roomId===f.roomId&&l.permanent));assert(api.trainingObjective(run,host,p).includes("Use"));assert.equal(api.hurtPlayer(p,3,false,"enemy"),false);assert.equal(p.health,8);
  api.usePotion(p);assert.equal(p.health,12);assert.equal(api.PGR.inventoryKindCount(p,"potion"),0);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));
  const campaign=api.PGR.makeRun({difficulty,seed:plan.seed});assert.equal(api.prepareTrainingSanctuary(world,host,campaign),null);
 }
 assert(read("v10-23-tutorial-guidance.js").includes('sanctuary.id="training-sanctuary-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("sanctuary-basics")'));
}
verifySanctuaryPractice(read,assert);
console.log("R372 native Sanctuary refuge, immunity and potion recovery PASS");


function verifyExitPractice(read,assert){
 const core=read("game-core.js"),campaign=read("v10-42-five-depth-campaign.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js","ai.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(core,"function floorComplete(","\nfunction ")+cut(campaign,"    function isSigilPractice(","    function noteProgressionRecovery(")+`
 let world,host,run,p1,mode="playing",wins=0;const input=new Set(),S={sfx(k){if(k==="win")wins++}},showToast=()=>{},sync=()=>{},CFG=C,floorNumber=r=>Number(r.floor),bankClearedFloorProgress=()=>{throw Error("campaign bank called")};
 return {W,PGR,SYS,trainingChamberPlan,prepareTrainingExit,seedTrainingExitMap,trainingObjective,noteTrainingDefeat,completeTrainingExit,ensureInterimExit,floorComplete,wins:()=>wins,set:(w,h,r,p)=>{world=w;host=h;run=r;p1=p;wins=0}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("exit-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  const pos=api.prepareTrainingExit(world,host,run);assert(pos,"exit lane missing "+difficulty);const f=host.trainingFixture,p={id:"P1",name:"Training",...pos};api.set(world,host,run,p);const seen=new Map();assert(api.seedTrainingExitMap(world,host,run,p,seen));const pct=Math.round(api.PGR.roomCompletion(seen.get(p.id),world)*100);assert(pct>=70);
  api.SYS.updateObjective(host,run,pct);assert(!api.ensureInterimExit(host,run));assert(!host.exitOpen&&!host.objective.complete);assert(api.trainingObjective(run,host,p).includes("defeat"));
  Object.assign(p,world.exit);api.floorComplete(p.name);assert(!f.complete);assert.equal(api.wins(),0);
  host.guardian.alive=false;host.guardian.hp=0;assert(api.noteTrainingDefeat(run,host,host.guardian,p));api.SYS.updateObjective(host,run,pct);assert(api.ensureInterimExit(host,run));assert(host.exitOpen&&host.objective.complete&&!host.exitSigilCollected);assert(api.trainingObjective(run,host,p).includes("unlocked stairs"));
  Object.assign(p,pos);api.floorComplete(p.name);assert(!f.complete);Object.assign(p,world.exit);api.floorComplete(p.name);assert(f.complete);assert.equal(api.wins(),1);assert(api.trainingObjective(run,host,p).startsWith("TRAINING COMPLETE"));assert(!run.floorComplete);assert.equal(run.floor,1);api.floorComplete(p.name);assert.equal(api.wins(),1);
  const normal=api.PGR.makeRun({difficulty,seed:plan.seed});assert.equal(api.prepareTrainingExit(world,host,normal),null);
 }
 assert(campaign.includes('if(UI?.mission&&(!runState.tutorialSandbox||(runState.trainingChamber&&typeof r492TrainingHudMode==="function"&&!r492TrainingHudMode(runState,world))))'));assert(play.includes('if(host.exitOpen){floorComplete(p.name);return}'));assert(read("v10-23-tutorial-guidance.js").includes('exit.id="training-exit-btn"'));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("exit-basics")'));
}
verifyExitPractice(read,assert);
console.log("R373 Threshold exit gate, real campaign stairs authorization and isolated completion PASS");


function verifySigilPractice(read,assert){
 const core=read("game-core.js"),campaign=read("v10-42-five-depth-campaign.js"),local=read("game-local-runtime.js"),play=read("game-play.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(core,"function trainingChamberPlan(","function startWorld(")+cut(core,"function noteTrainingPickup(","function sync(){")+cut(core,"function floorComplete(","\nfunction ")+cut(campaign,"    function isSigilPractice(","    function noteProgressionRecovery(")+cut(local,"function elementalDamage(","\nfunction ")+cut(local,"const r302ImpactOrigins=","function r290FurnitureBurst(")+cut(play,"function triggerSigilRoom(","function spawnPuzzleAmbush(")+cut(play,"function r417NpcAt(","function r417BumpNpc(")+cut(play,"function r422ForbiddenLootCell(","function bossRewardCell(")+cut(play,"function reconcileClearedSigilLockdown(","\nfunction ")+cut(local,"function onCollectRequest(","\nfunction ")+`
 let world,host,run,p1,mode="playing",score=0,wins=0;const input=new Set(),explored=new Map(),stats={elites:0},S={sfx(k){if(k==="win")wins++}},P={gold:"gold",cyan:"cyan",red:"red",blue:"blue",white:"white",purple:"purple",orange:"orange",pink:"pink"},performance={now:()=>1000},CFG=C,floorNumber=r=>Number(r.floor);
 const isDeathStalkerEnemy=e=>Boolean(e.deathStalker),showToast=()=>{},sync=()=>{},floatText=()=>{},burst=()=>{},ring=()=>{},knockEnemyAway=()=>{},recordEnemyDefeat=()=>{},onFX=()=>{},updateQuests=()=>{},awardXP=(p,xp,reason)=>PGR.gainXP(p,run,xp,reason),beginDoorOpening=d=>{d.open=true;d.opening=false},localPlayers=()=>[p1],findLocal=id=>id===p1.id?p1:null,resourcePickupBlock=()=>false,inventoryFullForPickup=()=>false,bankClearedFloorProgress=()=>{throw Error("campaign bank called")},onCollected=ev=>noteTrainingPickup(run,host,ev.item,p1);
 return {W,PGR,SYS,trainingChamberPlan,prepareTrainingSigil,seedTrainingExitMap,trainingObjective,completeTrainingExit,ensureInterimExit,triggerSigilRoom,damageEnemy,onCollectRequest,floorComplete,wins:()=>wins,set:(w,h,r,p)=>{world=w;host=h;run=r;p1=p;wins=0;explored.clear()},explored};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"]){
  const plan=api.trainingChamberPlan("sigil-basics"),run=api.PGR.makeRun({difficulty,seed:plan.seed});run.tutorialSandbox=true;run.trainingChamber=plan.id;
  const world=api.W.generate(api.PGR.floorSeed(run));world.floor=1;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);
  assert(api.SYS.sigilDefendersAlive(host).includes(host.sigilWarden));assert.equal(api.SYS.sigilDefendersAlive(host).length,4);
  const pos=api.prepareTrainingSigil(world,host,run);assert(pos,"Sigil route missing "+difficulty);const f=host.trainingFixture,p={id:"P1",name:"Training",...pos,level:1,xp:0,totalXp:0,skills:[],inventory:[],pendingLevels:0};api.set(world,host,run,p);assert(api.seedTrainingExitMap(world,host,run,p,api.explored));const pct=Math.round(api.PGR.roomCompletion(api.explored.get(p.id),world)*100);api.SYS.updateObjective(host,run,pct);
  assert(host.objective.complete&&!host.exitOpen);assert(!api.ensureInterimExit(host,run));assert(!host.exitSigilCollected);
  // Base native lock and defenders; additional named ambush not exercised here.
  host.sigilNamedAmbushSpawned=true;api.triggerSigilRoom(p);assert(host.sigilLockdown);assert(host.doors.filter(d=>d.sigilGate).every(d=>d.locked&&!d.open));
  const enemies=api.SYS.sigilDefendersAlive(host);for(const e of enemies.slice(0,-1))api.damageEnemy(e,100,"energy",p);assert.equal(api.SYS.sigilDefendersAlive(host).length,1);assert(!host.sigilResolved&&!host.exitSigilDropped&&!host.exitOpen);
  api.damageEnemy(enemies.at(-1),100,"energy",p);assert(host.sigilResolved&&!host.sigilLockdown&&host.exitSigilDropped);assert(host.doors.filter(d=>d.sigilGate).every(d=>!d.locked));const drops=host.items.filter(q=>q.active&&q.kind==="exitSigil");assert.equal(drops.length,1);assert(!host.exitOpen);
  p.x=drops[0].x;p.y=drops[0].y;api.onCollectRequest({itemId:drops[0].id,collector:p.id});assert(f.sigilCollected&&host.exitSigilCollected&&host.exitOpen,"native pickup must release exit "+difficulty);assert(api.trainingObjective(run,host,p).includes("unlocked exit"));api.floorComplete(p.name);assert(!f.complete);
  Object.assign(p,world.exit);api.floorComplete(p.name);assert(f.complete);assert.equal(api.wins(),1);assert(!run.floorComplete);assert.equal(run.floor,1);api.floorComplete(p.name);assert.equal(api.wins(),1);
  const normal=api.PGR.makeRun({difficulty,seed:plan.seed});assert.equal(api.prepareTrainingSigil(world,host,normal),null);assert(api.ensureInterimExit(host,normal));
 }
 assert(campaign.includes("!isSigilPractice(runState))disableInterimSigil"));assert(read("v10-42-bootstrap.js").includes('startTrainingChamber("sigil-basics")'));
}
verifySigilPractice(read,assert);
console.log("R374 native Sigil lockdown, defenders, drop, collection and escape PASS");


function verifySanctuaryRegeneration(read,assert){
 const play=read("game-play.js"),render=read("game-render.js"),core=read("game-core.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,C=window.CCG_CONFIG;"+cut(play,"function updateSanctuaryRecovery(","function updateLastResortHealth(")+`
 let world,host,run;const S={sfx(){}},floatText=()=>{},P={green:"green"};
 return {W,PGR,SYS,updateSanctuaryRecovery,set:(w,h,r)=>{world=w;host=h;run=r}};
 `)({}, {getItem:()=>null,setItem:()=>{throw Error("unexpected storage write")}});
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"])for(const floor of [1,5,10,15]){
  const run=api.PGR.makeRun({difficulty,seed:"CCG-TRAINING-COMBAT-01"});run.floor=floor;const world=api.W.generate(api.PGR.floorSeed(run));world.floor=floor;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);api.set(world,host,run);
  const pads=api.SYS.prepareSanctuaryPads(world,host);assert(pads.length>0);assert.equal(pads.length,world.sanctuaryRooms.length);const original=JSON.stringify(pads);assert.equal(JSON.stringify(api.SYS.prepareSanctuaryPads(world,host)),original);
  for(const pad of pads){
    assert(api.SYS.inSanctuary(world,pad.x,pad.y));assert(api.W.playerWalkable(world.map,pad.x,pad.y,host));assert(api.SYS.isPermanentLit(world,pad.x,pad.y));assert(!(host.hazardRooms||[]).some(h=>h.cells.some(q=>q.x===pad.x&&q.y===pad.y)));
    const p={id:"P1",x:pad.x,y:pad.y,health:3,maxHealth:8};assert(api.updateSanctuaryRecovery(p,2999));assert.equal(p.health,3);api.updateSanctuaryRecovery(p,1);assert.equal(p.health,4);api.updateSanctuaryRecovery(p,1500);p.x=world.start.x;p.y=world.start.y;assert(!api.updateSanctuaryRecovery(p,1500));assert.equal(p.health,4);p.x=pad.x;p.y=pad.y;api.updateSanctuaryRecovery(p,2999);assert.equal(p.health,4);api.updateSanctuaryRecovery(p,1);assert.equal(p.health,5);api.updateSanctuaryRecovery(p,100000);assert.equal(p.health,8);assert.equal(p.sanctuaryHealMs,0);p.health=0;api.updateSanctuaryRecovery(p,6000);assert.equal(p.health,0);
    run.tutorialSandbox=true;host.trainingFixture={id:"sanctuary-basics",roomId:pad.roomId};p.health=4;api.updateSanctuaryRecovery(p,3000);assert(host.trainingFixture.entered&&host.trainingFixture.padHealed);delete host.trainingFixture;run.tutorialSandbox=false;
  }
 }
 assert(core.includes("SYS.prepareSanctuaryPads(world,host)"));assert(play.includes("if(updateSanctuaryRecovery(p,dt))p.healthRegenMs=0"));assert(render.includes("drawSanctuaryPads();drawWindyCorridor()"));
}
verifySanctuaryRegeneration(read,assert);
console.log("R375 Sanctuary healing tiles, elapsed time, reset, cap and training PASS");


function verifyR381NpcArt(render,play,assert){
 const a=render.indexOf("const R381_NPC_DESIGNS="),b=render.indexOf("function drawMerchantNpc(",a);assert(a>=0&&b>a);
 const ops=[],images=[],stack=[],ctx={imageSmoothingEnabled:true,shadowBlur:3,save(){stack.push([this.imageSmoothingEnabled,this.shadowBlur])},restore(){[this.imageSmoothingEnabled,this.shadowBlur]=stack.pop()},beginPath(){},ellipse(){},fill(){},translate(...x){ops.push(x)},scale(...x){ops.push(x)},drawImage(...x){ops.push(x)}};
 const document={createElement(){const image={count:0,getContext(){return {fillRect(){image.count++}}}};images.push(image);return image}};
 const api=new Function("ctx","document","C","performance","r295NpcPose",render.slice(a,b)+"return {designs:R381_NPC_DESIGNS,quest:R381_QUEST_ART,cell:r381NpcCell,draw:r381DrawNpc}")(ctx,document,{tile:42},{now:()=>1000},(t,r,w)=>({moving:w,frame:1,flip:false,bob:0}));
 const ids=new Set(),silhouettes=new Set(),hash=c=>Array.from(c.pixels).join(",");
 for(const role of Object.keys(api.designs)){
  const base=api.cell(role,false,0);ids.add(hash(base));silhouettes.add(Array.from(base.pixels,v=>v>0?1:0).join(""));
  for(const moving of [false,true])for(let f=0;f<4;f++){
   const c=api.cell(role,moving,f);assert.equal(c.pixels.length,768);assert(c.pixels.filter(v=>v>0).length>160);assert(c.pixels.every(v=>v<c.colours.length));assert.equal(hash(c),hash(api.cell(role,moving,f)));
  }
  assert(hash(api.cell(role,true,1))!==hash(api.cell(role,true,3)));
  const actor=Object.freeze({id:role,x:2,y:3}),before=JSON.stringify(actor);ops.length=0;
  assert(api.draw(actor,{x:10,y:20},"gold",role,role==="scout"));assert.equal(stack.length,0);assert.equal(ctx.imageSmoothingEnabled,true);assert.equal(ctx.shadowBlur,3);assert.equal(JSON.stringify(actor),before);
  const image=ops.at(-1)[0],count=images.length;assert(api.draw(actor,{x:10,y:20},"gold",role,role==="scout"));assert.equal(ops.at(-1)[0],image);assert.equal(images.length,count);
 }
 assert.equal(ids.size,13);assert.equal(silhouettes.size,13);assert.equal(api.cell("__proto__",false,0),null);
 const c=play.indexOf("function r349ContractSpec("),d=play.indexOf("// Offer only contracts",c);assert(c>=0&&d>c);
 const spec=new Function(play.slice(c,d)+"return r349ContractSpec")();
 for(let floor=2;floor<=15;floor++)assert(Object.hasOwn(api.designs,api.quest[spec(floor).name]));
 assert(render.includes("r381DrawNpc(questNpc,s,P.gold,R381_QUEST_ART[spec.name]||spec.role)"));
}
verifyR381NpcArt(read("game-render.js"),read("game-play.js"),assert);
console.log("R381 NPC identity, pixel cells, caching and named contract coverage PASS");


function verifyR382Contracts(read,assert){
 const play=read("game-play.js"),a=play.indexOf("function r349ContractSpec("),b=play.indexOf("function triggerTrader(",a);assert(a>=0&&b>a);
 const window={},api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems;"+play.slice(a,b)+`
 let world,host,run,mode="playing";const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),showToast=()=>{},updateQuests=()=>{},sync=()=>{},S={sfx(){}};
 return {W,PGR,SYS,catalogue:r382ContractCatalogue,offer:r350ContractOffer,progress:r349ContractProgress,targets:r382ContractTargets,plan:p=>r418ContractPlan(p,{npc:host.r349Questgiver,kind:"quest"}),commit:(p,q)=>r418CommitContract(p,{npc:host.r349Questgiver,kind:"quest"},q),depart:r418RecordQuestDeparture,recordRoom:r351RecordContractRoom,set:(w,h,r)=>{world=w;host=h;run=r}};
 `)(window,{getItem:()=>null,setItem:()=>{throw Error("unexpected write")}});
 const wearable=read("v10-42-r80-wearable-equipment.js"),effectSource=wearable.slice(wearable.indexOf("  function rarityIndex("),wearable.indexOf("  function escHtml("))+wearable.slice(wearable.indexOf("  function gearTierFor("),wearable.indexOf("  function r345GearIcon("));
 window.CCGLostSizzlerV142R80WearableEquipment={effectValues:new Function("PGR",effectSource+"return effectValues")(api.PGR)};
 // R492 adds two contracts; require every earlier contract and both additions.
 const expectedStats=["wardens","arena","rescue","memory","torches","bridge","timed","champions","generators","shrines","secrets","nest","horde","boulder","expedition","runes","stone","brake","sluice","relicSeals","cryptBraziers","forgeValves","oathbreakers","mirrorSeals","merchantEscort","rooms","prismSurvey","twilightHunt"].sort();
 const titles=new Set(),names=new Set();for(let floor=2;floor<=8;floor++){const rows=api.catalogue(floor);assert.equal(rows.length,expectedStats.length);assert.deepEqual(rows.map(row=>row.stat).sort(),expectedStats);for(const row of rows){titles.add(row.title);names.add(row.name);assert(row.goal>0&&row.gold>0)}}
 assert.equal(titles.size,expectedStats.length);assert.equal(names.size,7);
 let offers=0;const offered=new Set();
 for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"])for(let floor=2;floor<=15;floor++){
   const run=api.PGR.makeRun({difficulty,seed:"R382-encounters-"+difficulty+"-"+floor});run.floor=floor;const world=api.W.generate(api.PGR.floorSeed(run));world.floor=floor;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);
   const first=api.offer(floor,host,world);if(!first)continue;offers++;offered.add(first.title);assert.equal(first.name,api.catalogue(floor)[0].name);
   const second=api.offer(floor,host,world,[first]);if(second){offers++;offered.add(second.title);assert(second.title!==first.title&&second.stat!==first.stat&&second.name===first.name)}
 }
 assert(offers>=56);assert(offered.size>=7,"Generated actual offer variety: "+[...offered].join(", "));
 // Independently exercise every authored contract, not just the first two
 // choices a particular deterministic floor offers.
 const fixture={sigilRoomId:2,enemies:[{id:"guard",alive:true,sigilDefender:true},{id:"champ",alive:true,champion:true}],arenas:[{id:"arena",cleared:false}],timedRooms:[{id:"timed",cleared:false}],memoryPuzzle:{id:"memory",solved:false},sequenceTorchPuzzle:{id:"torch",solved:false},weightBridge:{id:"bridge",thiefDefeated:false},rescue:{id:"rescue",rescued:false},generators:[{id:"gen",alive:true}],shrines:[{id:"shrine",active:true}],doors:[{id:"secret",type:"secret",hidden:true,locked:true}],enteredRoomIds:[0]};
 const layout={startRoomId:0,rooms:Array.from({length:8},(_,id)=>({id}))},history=[];
 for(let n=0;n<12;n++){const q=api.offer(2,fixture,layout,history,0);assert(q&&q.reward&&q.goal>0);assert(q.encounterTargets?.length>=q.goal||q.roomTargets?.length>=q.goal);history.push(q);}
 assert.equal(new Set(history.map(q=>q.stat)).size,12);assert.equal(api.offer(2,fixture,layout,history,0),null);
 // Native ledger transaction and actual state transitions, without campaign progression.
 const floor=5,run=api.PGR.makeRun({difficulty:"ARCADE",seed:"R382-QUEST-TEST"});run.floor=floor;const world={startRoomId:0,rooms:[{id:0,x:0,y:0,w:10,h:10}],roomMap:Array.from({length:10},()=>Array(10).fill(0))};
 const host={r349Questgiver:{x:3,y:3},shrines:[{id:"a",active:true}],sequenceTorchPuzzle:{id:"torch",solved:false},enemies:[],enteredRoomIds:[0]};
 api.set(world,host,run);const p={x:2,y:3,inventory:[],inventorySlots:5,inventoryCapacityVersion:2},gold=run.gold;const offer=api.plan(p);assert.equal(offer.action,"accept");assert(!run.r349Contracts);assert(api.commit(p,offer));
 const first=run.r349Contracts["5"];assert.equal(first.stat,"torches");run.stats.torches++;assert(!api.commit(p,api.plan(p)));host.sequenceTorchPuzzle.solved=true;assert(api.commit(p,api.plan(p)));assert(first.claimed);assert.equal(run.gold,gold+first.gold);
 assert(!api.commit(p,api.plan(p)));assert.equal(run.r349Contracts["5"],first);p.x=6;api.depart(p);assert(first.r382Departed);p.x=2;assert(api.commit(p,api.plan(p)));const second=run.r349Contracts["5"];assert.equal(second.stat,"shrines");assert.equal(run.r382ContractHistory["5"][0].title,first.title);assert.equal(api.progress(run,second,host),0);assert(!api.commit(p,api.plan(p)));assert(!second.claimed);
 host.shrines=[{id:"wrong",active:false}];assert.equal(api.progress(run,second,host),0);host.shrines=[{id:"a",active:false}];assert.equal(api.progress(run,second,host),1);assert(api.commit(p,api.plan(p)));assert(second.claimed);assert.equal(run.gold,gold+first.gold+second.gold);
 p.x=6;api.depart(p);p.x=2;assert(!api.commit(p,api.plan(p)));assert.equal(run.r349Contracts["5"],second);assert.equal(run.gold,gold+first.gold+second.gold);
 const saved=JSON.parse(JSON.stringify(run));assert.equal(api.progress(saved,saved.r349Contracts["5"],{}),1);
 for(const stat of ["arena","timed","rescue","memory","torches","bridge"]){const h={arenas:[{id:"a",cleared:false}],timedRooms:[{id:"t",cleared:false}],rescue:{rescued:false},memoryPuzzle:{solved:false},sequenceTorchPuzzle:{solved:false},weightBridge:{thiefDefeated:false}};const ids=api.targets(h,stat).map(q=>q.id),q={stat,goal:1,encounterTargets:ids};assert.equal(api.progress(run,q,h),0);h.arenas[0].cleared=h.timedRooms[0].cleared=h.rescue.rescued=h.memoryPuzzle.solved=h.sequenceTorchPuzzle.solved=h.weightBridge.thiefDefeated=true;assert.equal(api.progress(run,q,h),1)}
 return {offers,distinctOffered:offered.size};
}
console.log("R382 contract catalogue, real encounter flags, follow-up ledger and one-time rewards PASS",verifyR382Contracts(read,assert));


function verifyR383Residents(read,assert){
 const play=read("game-play.js"),a=play.indexOf("function r349ContractSpec("),b=play.indexOf("function triggerTrader(",a);assert(a>=0&&b>a);
 const window={},api=new Function("window","localStorage",["config.js","world.js","progression.js","systems.js"].map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems;"+play.slice(a,b)+`
 let world,host,run,mode="playing";const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),showToast=()=>{},updateQuests=()=>{},sync=()=>{},S={sfx(){}};
 return {W,PGR,SYS,spec:r349ContractSpec,plan:(p,npc,kind)=>r418ContractPlan(p,{npc,kind}),commit:(p,npc,kind,q)=>r418CommitContract(p,{npc,kind},q),record:r351RecordContractRoom,progress:r349ContractProgress,set:(w,h,r)=>{world=w;host=h;run=r}};
 `)(window,{getItem:()=>null,setItem:()=>{throw Error("unexpected write")}});
 const wearable=read("v10-42-r80-wearable-equipment.js"),effectSource=wearable.slice(wearable.indexOf("  function rarityIndex("),wearable.indexOf("  function escHtml("))+wearable.slice(wearable.indexOf("  function gearTierFor("),wearable.indexOf("  function r345GearIcon("));
 window.CCGLostSizzlerV142R80WearableEquipment={effectValues:new Function("PGR",effectSource+"return effectValues")(api.PGR)};
 let placements=0,total=0;
 for(const seed of ["CCG-TRAINING-COMBAT-01","R383-RESIDENT-02"])for(const difficulty of ["CASUAL","ARCADE","SIZZLER","GOLD MEDAL"])for(let floor=2;floor<=15;floor++){
   const run=api.PGR.makeRun({difficulty,seed});run.floor=floor;const world=api.W.generate(api.PGR.floorSeed(run));world.floor=floor;const host=api.W.createHostState(world);api.SYS.decorate(world,host,run);api.W.reconcileSolidFurniture(world,host);api.W.placeWoodenObjectives(world,host);api.SYS.prepareSanctuaryPads(world,host);total++;
   const resident=api.SYS.prepareSanctuaryResident(world,host,run);if(!resident)continue;placements++;
   const eligible=world.sanctuaryRooms.filter(id=>id!==world.exitRoomId&&!world.rooms[id].dangerous&&!world.rooms[id].dedicatedHazard);
   assert.equal(host.r414Residents.length,eligible.length);assert.equal(new Set(host.r414Residents.map(n=>n.contractKey)).size,eligible.length);
   for(const npc of host.r414Residents){assert(api.SYS.inSanctuary(world,npc.x,npc.y));assert(api.SYS.isPermanentLit(world,npc.x,npc.y));assert(api.W.playerWalkable(world.map,npc.x,npc.y,host));assert(npc.roomId!==world.exitRoomId);assert((world.sanctuaryPads||[]).every(p=>p.x!==npc.x||p.y!==npc.y));}
   assert(api.spec(floor).name!==api.spec(resident.contractFloor).name);
   const first=JSON.stringify(resident);assert.equal(JSON.stringify(api.SYS.prepareSanctuaryResident(world,host,run)),first);
   run.tutorialSandbox=true;assert.equal(api.SYS.prepareSanctuaryResident(world,host,run),null);
 }
 assert(placements>=total*.75,"resident coverage "+placements+"/"+total);
 const run=api.PGR.makeRun({difficulty:"ARCADE",seed:"R383-LEDGER"});run.floor=5;
 const world={startRoomId:0,rooms:[{id:0,x:0,y:0,w:5,h:5},{id:1,x:6,y:0,w:5,h:5}],roomMap:[]};
 const host={r349Questgiver:{x:2,y:2},r383Resident:{id:"sanctuary-resident-5",active:true,x:8,y:2,contractFloor:2},shrines:[{id:"s",active:true}],arenas:[{id:"a",cleared:false}],enemies:Array.from({length:9},(_,i)=>({id:"e"+i,alive:true,hp:3})),enteredRoomIds:[0,1]};api.set(world,host,run);
 const p={x:1,y:2,inventory:[],inventorySlots:5,inventoryCapacityVersion:2},gold=run.gold,entrance=host.r349Questgiver,npc=host.r383Resident;
 const interaction=(n,k)=>api.plan(p,n,k),commit=(n,k)=>api.commit(p,n,k,interaction(n,k));
 assert(commit(entrance,"quest"));const q=run.r349Contracts["5"];assert.equal(q.stat,"shrines");assert.equal(interaction(npc,"resident"),null);
 p.x=7;assert(commit(npc,"resident"));const other=run.r383ResidentContracts["5"];assert.equal(other.stat,"arena");assert(other.name!==q.name);assert(!other.claimed);
 run.stats.kills+=999;assert.equal(interaction(entrance,"quest"),null);assert(!q.claimed);assert(!commit(npc,"resident"));p.x=1;assert.equal(interaction(npc,"resident"),null);
 host.shrines[0].active=false;assert(commit(entrance,"quest"));assert(q.claimed);p.x=7;host.arenas[0].cleared=true;assert(commit(npc,"resident"));assert(other.claimed);assert.equal(run.gold,gold+q.gold+other.gold);assert(!commit(npc,"resident"));assert.equal(run.gold,gold+q.gold+other.gold);
 const saved=JSON.parse(JSON.stringify(run));assert.equal(api.progress(saved,saved.r383ResidentContracts["5"],{}),other.goal);
 run.r349Contracts["5"]={stat:"rooms",goal:2,roomTargets:[2,3],visitedRoomTargets:[]};run.r383ResidentContracts["5"]={stat:"rooms",goal:2,roomTargets:[3,4],visitedRoomTargets:[]};assert(api.record(run,3));assert(!api.record(run,3));assert.equal(api.progress(run,run.r349Contracts["5"]),1);assert.equal(api.progress(run,run.r383ResidentContracts["5"]),1);
 assert(read("game-core.js").includes("SYS.prepareSanctuaryResident(world,host,run)"));assert(read("game-render.js").includes("for(const resident of host.r414Residents"));
 return {placements,total};
}
console.log("R383 sanctuary resident placement and independent ledger PASS",verifyR383Residents(read,assert));

/* R387: exercise both installed survival owners, not just base runtime hooks. */
function verifyInstalledTrainingPotion(read,assert){
 const source=read("v10-25-melee-ammo-balance.js"),core=read("game-core.js");
 const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert(i>=0&&j>i);return s.slice(i,j)};
 const window={};for(const name of ["config.js","progression.js"])new Function("window",read(name))(window);
 const api=new Function("PGR",cut(source,"  function installSurvival(","\n  function ")+cut(core,"function noteTrainingPotion(","function noteTrainingMerchant(")+cut(core,"function r492TrainingHudMode(","function sync(")+`
 let run={tutorialSandbox:true},host={trainingFixture:{id:"equipment-basics"}},delegated=0,refreshes=0;
 const installed={survival:false},S={sfx(){}},showToast=()=>{},sync=()=>{},renderInventoryPanel=()=>refreshes++;
 let usePotion=()=>{},useInventorySlot=()=>delegated++,hurtPlayer=()=>{};
 installSurvival();
 return {hotkey:p=>usePotion(p),slot:(p,i)=>useInventorySlot(p,i),state:(r,h)=>{run=r;host=h},counts:()=>[delegated,refreshes]};
 `)(window.CCGProgression);
 for(const method of ["hotkey","slot"]){
   const fixture={id:"equipment-basics"},p={id:"P1",health:2,maxHealth:20,mana:3,potionBonus:1,wearables:{trinket:{potionBonus:3}},inventory:[{kind:"potion",qty:2}]};
   api.state({tutorialSandbox:true},{trainingFixture:fixture});
   api[method](p,0);assert.equal(p.health,10);assert.equal(p.mana,3);assert.equal(p.inventory[0].qty,1);assert.equal(fixture.potionUsed,true);
   fixture.potionUsed=false;p.health=18;api[method](p,0);assert.equal(p.health,20);assert.equal(p.mana,3);assert.equal(p.inventory.length,0);assert.equal(fixture.potionUsed,true);
   fixture.potionUsed=false;api[method](p,0);assert.equal(fixture.potionUsed,false);
   p.inventory=[{kind:"potion",qty:1}];p.health=2;api.state({}, {trainingFixture:fixture});api[method](p,0);assert.equal(p.health,10);assert.equal(fixture.potionUsed,false);
   p.inventory=[{kind:"potion",qty:1}];p.id="P2";api.state({tutorialSandbox:true},{trainingFixture:fixture});api[method](p,0);assert.equal(fixture.potionUsed,false);
 }
 const practiceRun={tutorialSandbox:true,trainingChamber:"merchant-basics"},practiceHost={worldRef:{r413Training:true},trainingFixture:{id:"merchant-basics",merchantStage:0}};
 const potionPlayer={id:"P1",health:2,maxHealth:20,inventory:[{kind:"potion",qty:2}]};
 api.state(practiceRun,practiceHost);api.hotkey(potionPlayer,0);
 assert.equal(potionPlayer.inventory[0].qty,1);
 const health=potionPlayer.health;
 api.hotkey(potionPlayer,0);api.slot(potionPlayer,0);
 assert.equal(potionPlayer.health,health);assert.equal(potionPlayer.inventory[0].qty,1);
 practiceHost.worldRef.r413Training=false;api.slot(potionPlayer,0);assert.equal(potionPlayer.inventory.length,0,"ordinary campaign is not restricted by stale practice flags");
 const before=api.counts()[0];api.slot({inventory:[{kind:"torch"}]},0);assert.equal(api.counts()[0],before+1);
}
verifyInstalledTrainingPotion(read,assert);
console.log("R387 installed survival potion training and equipment bonuses PASS");

// R477: exercise the eight additional encounter contracts in this existing native qualification.
await import("./v10-42-r477-encounter-contracts.mjs");

// R479: six real authored trial/escort contracts join native qualification.
await import("./v10-42-r479-trial-contracts.mjs");

// R480: native roster, warning attacks, torchlight response and artwork.
await import("./v10-42-r480-enemy-species.mjs");

// R481: actual leap, bite and cloud species and original native art cells.
await import("./v10-42-r481-enemy-species.mjs");

// R482: dormant mimic, bounded hound scent, vulnerable shellback and art.
await import("./v10-42-r482-enemy-species.mjs");
await import("./v10-42-r483-enemy-species.mjs");
await import("./v10-42-r484-enemy-species.mjs");
await import("./v10-42-r485-new-galleries.mjs");
await import("./v10-42-r486-triggered-galleries.mjs");

// R487: actual native quest dialogue and R49 frame ownership regression.
await import("./v10-42-r487-dialogue-controller-owner.mjs");

// R492: new gameplay contracts run inside the existing native qualification.
await import("./v10-42-r492-hazard-feedback.mjs");
await import("./v10-42-r492-late-gallery-mechanisms.mjs");
await import("./v10-42-r492-gloom-prism.mjs");
await import("./v10-42-r492-prism-survey.mjs");
await import("./v10-42-r492-aegis-lattice.mjs");

await import("./v10-42-r492-late-room-events.mjs");

await import("./v10-42-r492-living-timed-trials.mjs");

await import("./v10-42-r492-generator-spawn-reservations.mjs");

// R492: optional Iron Bellkeeper miniboss uses the final safe placement and damage owners.
await import("./v10-42-r492-iron-bellkeeper.mjs");

// R492: second optional miniboss, with mobile pursuit, fixed thrust and recovery.
await import("./v10-42-r492-ashen-duelist.mjs");


// Guided-course menu regression: optional replay has its own responsive
// section, and no long lesson card is a peer of the primary mode cards.
{
 const guide=read("v10-23-tutorial-guidance.js"),core=read("game-core.js");
 assert(guide.includes('row.insertAdjacentElement("afterend",section)'));
 assert(guide.includes('section.appendChild(toggle)'));assert(guide.includes('section.appendChild(panel)'));
 assert(guide.includes('grid-template-columns:minmax(0,1fr)'));
 const order=JSON.parse(core.match(/const R491_TRAINING_ORDER=Object.freeze\((\[[^\]]+\])\)/)[1]);
 const replayOrder=[...guide.match(/const lessons=\[\[button,[^\n]+/)[0].matchAll(/\[(\w+),"/g)].map(x=>x[1]);
 assert.deepEqual(replayOrder,["button","equipment","merchant","traps","crossbow","boulder","wind","memory","torch","bridge","quest","secret","sanctuary","rescue","recovery","alchemy","death","count","guardian","exit","sigil"]);
 assert.equal(replayOrder.length,order.length);
 // Execute the exact course entry and menu-return functions against isolated
 // state. Exiting an authored chapter retains its session index; leaving a
 // normal campaign never changes it.
 const main=read("game-main.js"),start=core.indexOf("const R491_TRAINING_ORDER="),end=core.indexOf("async function r491SkipCourse",start);
 const q=main.indexOf("async function quitToMenu()"),qe=main.indexOf("// R357:",q);
 const hudOwnerStart=core.indexOf("function r492TrainingHudMode("),hudOwnerEnd=core.indexOf("function sync(){",hudOwnerStart);assert(hudOwnerStart>=0&&hudOwnerEnd>hudOwnerStart);
 const course=new Function(core.slice(start,end)+core.slice(hudOwnerStart,hudOwnerEnd)+
 'let mode="menu",run=null,world=null,trainingLaunchPending=false;const opened=[];const node={classList:{add(){},remove(){}}};const UI={pause:node,floorComplete:node,levelUp:node,end:node,menu:node};const document={getElementById:()=>null};const S={setStalkerNear(){},startMusic(){}};const hideStaticPanels=()=>{},closeInventoryForMenu=()=>{},clearAbandonedRun=()=>{run=null;world=null},setRunPresentation=()=>{},refreshCollection=()=>{},syncFullscreenState=()=>{};async function startTrainingChamber(chamber){opened.push(chamber);run={tutorialSandbox:true,trainingChamber:chamber};world={r413Training:true};mode="playing";return true;}'+
 main.slice(q,qe)+'return {start:r491StartCourse,quit:quitToMenu,opened,index:i=>{r491Course.index=i;run.trainingChamber=R491_TRAINING_ORDER[i]},resume:()=>r491CourseRetryIndex,campaign:()=>{mode="playing";run={floor:4};world={};},stale:()=>{mode="playing";r491Course={index:3};run={floor:4,tutorialSandbox:true,trainingChamber:R491_TRAINING_ORDER[3]};world={};}}')();
 assert(await course.start());course.index(7);await course.quit();assert.equal(course.resume(),7);
 course.campaign();await course.quit();assert.equal(course.resume(),7);
 course.stale();await course.quit();assert.equal(course.resume(),7,"procedural world with retained tutorial flags cannot overwrite the authentic retry point");
 assert(await course.start());assert.equal(course.opened[1],order[7]);
 console.log("R492 guided tutorial replay containment and session resume isolation PASS");
}
