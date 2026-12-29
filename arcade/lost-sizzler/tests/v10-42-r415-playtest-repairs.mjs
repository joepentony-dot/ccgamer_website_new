import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js"])vm.runInContext(read(n),box);
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:P,CCG_CONFIG:C}=box.window;
const core=read("game-core.js"),play=read("game-play.js"),render=read("game-render.js");
let rooms=0,first=0,decor=0,ceramics=0;
const retired=new Set(["terminal","console","driveBench","tapeStack","slotRack","speaker","lightBar","reactor","coil","cable","pipe"]);
for(let i=0;i<24;i++){
 const run=P.makeRun({seed:"R414-resident-"+i});run.floor=1+i%4;
 const world=W.generate(P.floorSeed(run));world.floor=run.floor;
 const h=W.createHostState(world);SYS.decorate(world,h,run);
 SYS.prepareSanctuaryPads(world,h);SYS.prepareSanctuaryResident(world,h,run);
 const expected=world.sanctuaryRooms.filter(id=>id!==world.exitRoomId&&!world.rooms[id].dangerous&&!world.rooms[id].dedicatedHazard);
 assert.equal(h.r414Residents.length,expected.length);
 assert.equal(new Set(h.r414Residents.map(n=>n.contractKey)).size,expected.length);
 for(const id of expected){
  const npc=h.r414Residents.find(n=>n.roomId===id);
  assert.ok(npc?.active&&W.playerWalkable(world.map,npc.x,npc.y,h)&&SYS.isPermanentLit(world,npc.x,npc.y));
  rooms++;if(run.floor===1)first++;
 }
 for(const d of world.decor){assert.ok(!retired.has(d.type));decor++;}
 const room=world.rooms.find(q=>!q.optional&&!q.sanctuary&&!q.dedicatedHazard&&!q.dangerous&&q.id!==world.startRoomId&&q.id!==world.exitRoomId);
 if(room){
  const prop={id:"pot",kind:"burial-urn",x:room.x+2,y:room.y+2,hp:1,destroyed:false};
  h.v142BreakableInteractions={rooms:[{roomId:room.id,props:new Map([["pot",prop]])}]};
  W.placeWoodenObjectives(world,h);
  if(!prop.v293UnplacedWood){ceramics++;assert.ok(W.woodenObjectiveAt(h,prop.x,prop.y));assert.ok(!W.walkable(world.map,prop.x,prop.y,h));prop.destroyed=true;assert.equal(W.woodenObjectiveAt(h,prop.x,prop.y),null);}
 }
 for(const flag of ["tutorialSandbox","daily","specialMode","tutorial"]){SYS.prepareSanctuaryResident(world,h,{...run,[flag]:true});assert.equal(h.r414Residents.length,0);}
}
assert.ok(rooms>=24&&first>0&&ceramics>0);
const start=core.indexOf("function trainingChamberPlan("),end=core.indexOf("function startWorld(",start);
const training=new Function("C","W","SYS",core.slice(start,end)+"return {r413TrainingLayout,r413InstallInstructor,prepareTrainingCombat,prepareTrainingEquipment,prepareTrainingMerchant,prepareTrainingTrap,prepareTrainingAlchemy,prepareTrainingRecovery};")(C,W,SYS);
for(const [id,fn,counts] of [
 ["combat-basics","prepareTrainingCombat",[1,4,0,0]],["equipment-basics","prepareTrainingEquipment",[0,0,0,0]],
 ["merchant-basics","prepareTrainingMerchant",[0,0,1,0]],["trap-basics","prepareTrainingTrap",[0,1,0,1]],
 ["alchemy-basics","prepareTrainingAlchemy",[0,0,1,0]],["recovery-basics","prepareTrainingRecovery",[0,0,0,1]],
 ["guardian-basics","prepareTrainingGuardian",[1,0,0,0]]
]){
 const run={tutorialSandbox:true,trainingChamber:id,floor:1};
 const a=training.r413TrainingLayout("R413-"+id,run),spawn=(training[fn]||SYS[fn])(a.world,a.host,run);
 assert.ok(spawn&&training.r413InstallInstructor(a.world,a.host,run,spawn));
 assert.equal(a.world.rooms.length,2);
 const blade=id==="trap-basics";
 assert.equal(a.world.map.flat().filter(x=>x===0).length,blade?143:161,id);
 if(blade){
   // Three banks seal six bypass tiles each. Keep all nine crossings and both waiting strips open.
   const cells=a.host.hazardRooms[0].cells;
   assert.equal(cells.length,9);
   for(let y=10;y<=18;y++)for(let x=10;x<=22;x++){
     const bank=[13,16,19].includes(x),lane=y>=13&&y<=15;
     assert.equal(a.world.map[y][x],bank&&!lane?1:0,`blade layout ${x},${y}`);
     assert.equal(cells.some(q=>q.x===x&&q.y===y),bank&&lane,`blade coverage ${x},${y}`);
   }
 }
 assert.notEqual(a.world.startRoomId,a.host.trainingFixture.roomId);
 assert.equal(JSON.stringify([a.host.enemies.length,a.host.items.length,a.host.shops.length,a.host.hazardRooms.length]),JSON.stringify(counts));
 assert.equal(a.host.floorElapsed,0);assert.ok(W.playerWalkable(a.world.map,spawn.x,spawn.y,a.host));
 const npc=a.host.r413Instructor,start=a.world.start;
 assert.notEqual(npc.x,start.x);assert.notEqual(npc.y,start.y);
 assert.equal(Math.abs(npc.x-start.x)+Math.abs(npc.y-start.y),3);
 for(const [dx,dy] of [[0,-1],[0,1],[-1,0],[1,0]]){
   assert.ok(W.playerWalkable(a.world.map,start.x+dx,start.y+dy,a.host));
   assert.ok(npc.x!==start.x+dx||npc.y!==start.y+dy);
 }
}
assert.equal(training.r413TrainingLayout("campaign",{tutorialSandbox:false,trainingChamber:"combat-basics"}),null);
const i=play.indexOf("function r349ContractSpec("),j=play.indexOf("function triggerTrader(",i);
const wearable=read("v10-42-r80-wearable-equipment.js");
const effectSource=wearable.slice(wearable.indexOf("  function rarityIndex("),wearable.indexOf("  function escHtml("))+wearable.slice(wearable.indexOf("  function gearTierFor("),wearable.indexOf("  function r345GearIcon("));
const effectValues=new Function("PGR",effectSource+"return effectValues")(P);
const rewardWindow={CCGLostSizzlerV142R80WearableEquipment:{effectValues}};
const contract=new Function("PGR","window",play.slice(i,j)+
 `let run={floor:1,stats:{kills:0,chests:0,rooms:0},gold:0},mode="playing";
 const residents=[{id:"a",contractKey:"1",contractFloor:2,x:4,y:4,active:true},{id:"b",contractKey:"1:3",contractFloor:3,x:8,y:8,active:true}];
 const host={revision:1,r414Residents:residents,enemies:Array.from({length:15},()=>({alive:true,hp:2})),chests:Array.from({length:8},()=>({active:true})),arenas:[{id:"arena",cleared:false}],memoryPuzzle:{id:"memory",solved:false},enteredRoomIds:[]},world={startRoomId:0,rooms:[]},W={roomAt:()=>1},p={x:4,y:3,inventory:[],inventorySlots:5,inventoryCapacityVersion:2},md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),showToast=()=>{};
 let faults=new Set(),effects=[];
 const effect=name=>{effects.push(name);if(faults.has(name))throw Error("synthetic "+name+" failure")};
 const updateQuests=()=>effect("quests"),sync=()=>effect("sync"),S={sfx(){effect("audio")}},r492NotifyQuestComplete=()=>effect("banner"),r492RefreshQuestCompletionClaim=(q,owner,floor)=>{if(owner!==run||floor!==run.floor||!q.claimed)throw Error("payment must precede refresh");effect("settled notice")};
 let target={npc:residents[0],kind:"resident"};
 return {run,p,host,select:n=>{target={npc:residents[n],kind:"resident"}},preview:()=>r418ContractPlan(p,target),commit:q=>r418CommitContract(p,target,q),rewardHint:q=>r492RewardClaimHint(p,q),faults:names=>{faults=new Set(names);effects=[]},effects:()=>effects.slice()};`)(P,rewardWindow);
const offerA=contract.preview();
assert.equal(offerA.action,"accept");assert.equal(contract.run.r383ResidentContracts,undefined);assert.equal(contract.run.gold,0);
contract.p.x=8;contract.p.y=7;contract.select(1);assert.equal(contract.commit(offerA),false);
const offerB=contract.preview();assert.equal(offerB.action,"accept");assert.equal(contract.commit(offerB),true);
assert.equal(contract.commit(offerB),false);
contract.p.x=4;contract.p.y=3;contract.select(0);assert.equal(contract.commit(contract.preview()),true);
const ledger=contract.run.r383ResidentContracts,a=ledger["1"],b=ledger["1:3"];
assert.ok(a&&b&&a.stat!==b.stat&&a.npcId!==b.npcId);
assert.equal(contract.preview().action,"progress");assert.equal(contract.commit(contract.preview()),false);
contract.run.stats[a.stat]=99;contract.run.stats[b.stat]=99;
assert.equal(contract.preview().action,"progress","global counters cannot settle a targeted contract");
contract.host.arenas[0].cleared=true;contract.host.memoryPuzzle.solved=true;
contract.select(1);contract.p.x=8;contract.p.y=7;
const claimB=contract.preview();assert.equal(claimB.action,"claim");assert.equal(contract.run.gold,0);
assert.ok(claimB.quest.reward);
// A legacy full pack has eight actual carried items and pre-migration six
// slots. A refused quest claim may not compact/migrate the real player.
contract.p.inventorySlots=6;delete contract.p.inventoryCapacityVersion;
contract.p.inventory=Array.from({length:8},(_,n)=>({kind:"wearable",slot:"head",name:"Existing "+n,qty:1}));
const fullPack=contract.p.inventory,fullSave=JSON.stringify(contract.p);
assert.equal(contract.commit(claimB),false);assert.equal(contract.run.gold,0);assert.equal(b.claimed,false);
assert.equal(JSON.stringify(contract.p),fullSave,"failed full-pack claim must not mutate actual inventory or capacity version");
assert.equal(contract.p.inventory,fullPack,"failed claim must not replace carried item identities");
assert.match(contract.rewardHint(b),/Free one inventory slot/);
assert.equal(JSON.stringify(contract.p),fullSave,"read-only reward hint must not migrate real player");
assert.equal(contract.rewardHint({gold:7}),"","gold-only quest needs no slot");
assert.match(contract.rewardHint({...b,reward:{...b.reward,slot:"bad-slot"}}),/Reward item is temporarily unavailable/);
contract.p.inventory=[];assert.equal(contract.rewardHint(b),"");
// Fault-inject a presentation error after actual inventory addition. The
// accepted quest, equipment and Gold form one settlement; UI failures must
// not allow a stale claim receipt to pay twice or prevent a successful close.
contract.faults(["banner","audio","quests","sync"]);
let claimedReceipt,firstError;
try{claimedReceipt=contract.commit(claimB)}catch(error){firstError=error}
const emitted=contract.effects();
contract.faults([]);
const replay=contract.commit(claimB);
assert.equal(contract.p.inventory.length,1,"retry after presentation failure must never duplicate awarded equipment");
assert.equal(firstError,undefined,"committed reward returns success even if all presentation effects fail");
assert.equal(claimedReceipt,true);assert.equal(replay,false);assert.equal(contract.run.gold,b.gold);
assert.equal(b.claimed,true);assert.equal(b.r492Completed,true);assert.equal(b.r492Progress,b.goal);
assert.deepEqual(emitted,["banner","audio","quests","sync"],"each advisory effect still receives an attempt");
assert.equal(contract.p.inventory[0].name,b.reward.name);
assert.equal(contract.preview().action,"done");
contract.select(0);contract.p.x=4;contract.p.y=3;
a.r492Completed=true;a.r492Progress=a.goal;
contract.faults(["settled notice"]);
assert.equal(contract.commit(contract.preview()),true);assert.equal(contract.run.gold,a.gold+b.gold);assert.equal(contract.p.inventory.length,2);
assert.deepEqual(contract.effects(),["settled notice","audio","quests","sync"],"already announced reward refreshes its existing notice, not a new completion");
contract.faults([]);
assert.equal(contract.commit(contract.preview()),false);
assert.equal(contract.preview().action,"done");
contract.p.x=10;assert.equal(contract.preview(),null);
console.log("R418 explicit contract acceptance and idempotent reward checks PASS");
assert.match(render,/for\(const resident of host\.r414Residents/);
assert.match(play,/r413InstructorInteraction\(p\);r418RecordQuestDeparture\(p\)/);
// A room transition can publish the run, world and host flags in any order.
// Exercise the installed function's guard and the normal campaign countdown.
{
 const from=play.indexOf("function updateRoomEvents(dt)"),to=play.indexOf("function processAchievements()",from);
 assert.ok(from>=0&&to>from);
 const step=new Function("run","world","host","dt",play.slice(from,to)+"\nupdateRoomEvents(dt);");
 for(let mask=0;mask<8;mask++){
  const sampleRun=mask&1?{tutorialSandbox:true}:{};
  const sampleWorld=mask&2?{r413Training:true}:{};
  const sampleHost={nextEvent:500,...(mask&4?{trainingFixture:{id:"trap-basics"}}:{})};
  step(sampleRun,sampleWorld,sampleHost,16);
  assert.equal(sampleHost.nextEvent,mask?500:484,"training event clock, flag mask "+mask);
 }
}
const lo=core.indexOf("function r415LevelCard("),hi=core.indexOf("function showNextLevelChoice(",lo);
const ui=new Function(core.slice(lo,hi)+"return {card:r415LevelCard,art:r415LevelArt}")();
for(const id of ["might","vitality","agility","endurance","luck","arcana"])for(const value of [5,6,9,10,15]){
 const card=ui.card({rpgStats:{[id]:value}},{id:"v142-stat-"+id,name:id,desc:"full"});
 assert.equal(card.change,value+" → "+(value+1));assert.ok(card.benefit&&ui.art(card.art).startsWith("<svg"));
}
assert.ok(ui.card({rpgStats:{vitality:9}},{id:"v142-stat-vitality"}).milestone);
assert.match(core,/PGR\.applySkill\(p,s\.id\)/);
assert.match(read("v10-42-procedural-overhaul.js"),/POINTS?[^\n]*AVAILABLE|POINTS"\} AVAILABLE/);
assert.match(read("v10-42-r9-breakable-presentation-director.js"),/prop\.destroyed&&\/\(\?:\^\|\[-_\]\)\(\?:pot\|urn\|vase\)/);
console.log("R412–R415 authored practice, fantasy scenery, Sanctuary resident and level card checks PASS",rooms,first,decor,ceramics);
// R416: NPC markers must not enter the large label renderer.
const markerStart=render.indexOf("function merchantInteractionLabel("),markerEnd=render.indexOf("// R286:",markerStart);
assert.ok(markerStart>=0&&markerEnd>markerStart);
// R510: exercise real paint commands. No arc/text method is supplied to
// the in-world renderer, even when the active speaker is directly above us.
const markerCalls=[],markerCtx={save(){markerCalls.push("save")},restore(){markerCalls.push("restore")},fillRect(...args){markerCalls.push(args)}};
const camera={x:0,y:0,w:640,h:360},hero={x:3,y:5},distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const markerFactory=new Function("C","ctx","mode","md","focus","view",render.slice(markerStart,markerEnd)+"return {merchantInteractionLabel,r416NpcMarker,r510DrawDirections}");
for(const tile of [28,42,64]){
 const marker=markerFactory({tile},markerCtx,"playing",distance,hero,camera);
 assert.equal(marker.merchantInteractionLabel({}),"$");
 assert.equal(marker.merchantInteractionLabel({v142Alchemist:true}),"A");
 for(const [glyph,verb] of [["!","Quest"],["?","Reward"],["…","Progress"],["i","Talk"],["$","Trade"],["A","Brew"]]){
   const hints=[];
   markerCalls.length=0;
   marker.r416NpcMarker({x:10,y:30},"#fff",glyph,{x:3,y:4},hints);
   assert.equal(markerCalls.shift(),"save");assert.equal(markerCalls.pop(),"restore");assert.ok(markerCalls.length>=8);
   for(const [x,y,w,h] of markerCalls){
     assert.ok(y>=30+tile*.6&&y+h<=30+tile&&x>=10&&x+w<=10+tile);
     assert.ok(x+w<=10+tile*.4||x>=10+tile*.6);
   }
   assert.deepEqual(hints.map(h=>h.arrow+h.verb),["↑"+verb]);
 }
 const hints=[];
 for(const [x,y] of [[3,6],[4,5],[2,5],[3,7],[4,4]])marker.r416NpcMarker({x:10,y:30},"#fff","i",{x,y},hints);
 assert.deepEqual(hints.map(h=>h.arrow),["↓","→","←"]);
 markerFactory({tile},markerCtx,"questdialogue",distance,hero,camera).r416NpcMarker({x:10,y:30},"#fff","i",{x:3,y:4},hints);
 marker.r416NpcMarker({x:641,y:30},"#fff","i",{x:3,y:4},hints);
 assert.equal(hints.length,3);
}
assert.ok(!render.includes("CONTRACT ACTIVE")&&!render.includes("ALCHEMIST — STEP ON"));
assert.ok(!render.includes('label(r.following?"SCOUT FOLLOWING":"TRAPPED SCOUT"'));
assert.match(render,/md\(questNpc,focus\)<=2[^\n]*r416NpcMarker/);
assert.match(render,/md\(resident,focus\)<=2[^\n]*r416NpcMarker/);
assert.match(render,/md\(t,focus\)<=2\)r416NpcMarker/);
console.log("R416/R510 boot-level NPC cues and adjacent directions PASS");
// R417: solid stationary NPCs, adjacent shop entry and movement guard.
const npcStart=play.indexOf("function r417NpcAt("),npcEnd=play.indexOf("\nfunction ",play.indexOf("function diagonalClear(",npcStart)+10);
const moveStart=play.indexOf("function movePlayer("),moveEnd=play.indexOf("function dashPlayer(",moveStart);
assert.ok(npcStart>=0&&npcEnd>npcStart&&moveStart>=0&&moveEnd>moveStart);
const prismStart=play.indexOf("function r492PrismSurveyTargets("),prismEnd=play.indexOf("function r382ContractTargets(",prismStart);
const residentStart=play.indexOf("function r414FloorResidentContracts("),residentEnd=play.indexOf("// R418: pure preview",residentStart);
assert.ok(prismStart>=0&&prismEnd>prismStart&&residentStart>=0&&residentEnd>residentStart);
const npcTest=new Function("SYS",play.slice(npcStart,npcEnd)+"\n"+play.slice(prismStart,prismEnd)+"\n"+play.slice(residentStart,residentEnd)+"\n"+play.slice(moveStart,moveEnd)+`
 let mode="playing",opens=0,spoken=0,rescued=0,steps=0;const run={floor:1,elapsed:0};
 const host={shops:[{x:2,y:1,active:true}],r349Questgiver:{x:3,y:1},r413Instructor:{x:4,y:1,active:true},r414Residents:[{x:5,y:1,active:true}],rescue:{x:6,y:1},items:[],enemies:[]};
 const world={map:[],exit:{x:99,y:99}},W={playerWalkable:()=>true,tunnelDestination:()=>null,generatorAt:()=>null},S={sfx(){}},P={cyan:"cyan",green:"green"},p2=null,p={x:1,y:1,health:8,torchMs:30000};
 const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),openShop=()=>{opens++;mode="shop";return true},showToast=()=>{spoken++},triggerRescue=()=>{rescued++};
 const weightBridgeBlocks=()=>false,tryDoor=()=>true,tryChest=()=>true,updateRoomMessage=()=>{},reveal=()=>{},movementTriggers=()=>{steps++},trailBetween=()=>{};
 return {host,p,walk:(x,y)=>r417PlayerWalkable([],x,y,host),bump:(x,y,dash)=>r417BumpNpc(p,r417NpcAt(host,x,y),dash),move:(dx,dy,dash)=>movePlayer(p,dx,dy,dash),resume:()=>{mode="playing"},counts:()=>[opens,spoken,rescued,steps]};`)(SYS);
for(let x=2;x<=6;x++)assert.equal(npcTest.walk(x,1),false);
assert.equal(npcTest.walk(1,1),true);
npcTest.move(1,0);assert.equal(npcTest.p.x,1);assert.equal(npcTest.counts()[0],1);
npcTest.resume();npcTest.move(1,0,true);assert.equal(npcTest.p.x,1);assert.equal(npcTest.counts()[0],1);
npcTest.move(1,1);assert.equal(npcTest.p.x,1);assert.equal(npcTest.p.y,1);
assert.equal(npcTest.bump(4,1,false),false);
npcTest.move(0,1);assert.equal(npcTest.p.y,2);assert.equal(npcTest.counts()[3],1);assert.equal(npcTest.p.torchMs,30000,"ordinary lit movement preserves torch time");
npcTest.host.rescue.following=true;assert.equal(npcTest.walk(6,1),true);
npcTest.host.shops[0].active=false;assert.equal(npcTest.walk(2,1),true);
console.log("R417 solid NPC movement checks PASS");
// R418 popup integration using real owners with a minimal DOM/controller adapter.
const dialogue=new Function("PGR","window",play.slice(i,j)+`
let run={floor:2,stats:{kills:0},gold:0},mode="playing",fireBuffer1=1,fireBuffer2=1;
const npc={id:"a",x:2,y:1},host={revision:1,r349Questgiver:npc,enemies:Array.from({length:12},()=>({alive:true,hp:1})),arenas:[{id:"arena",cleared:false}],enteredRoomIds:[]},world={startRoomId:0,rooms:[]},W={roomAt:()=>1},p={x:1,y:1,inventory:[],inventorySlots:5,inventoryCapacityVersion:2},target={npc,kind:"quest"},md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
let time=1,pad=null;const performance={now:()=>time},input={clear(){}},focusGameplayKeyboard=()=>{},sync=()=>{},updateQuests=()=>{},showToast=()=>{},S={sfx(){}},gamepadDirection=()=>pad;
const document={activeElement:null,createElement(tag){return {tag,children:[],style:{},append(el){this.children.push(el)},setAttribute(){},focus(){document.activeElement=this},click(){this.onclick?.()},remove(){this.removed=true}}},body:{append(){}}};
const UI={shop:{parentElement:document.body}};
return {run,host,p,open:()=>r418OpenDialogue(p,target),dialog:()=>r418Dialogue,mode:()=>mode,focus:()=>document.activeElement,tick:()=>{time+=500},key:code=>r418DialogueKey({code,stopImmediatePropagation(){},preventDefault(){}}),pad:value=>{pad=value;r418DialoguePad()}};
`)(P,rewardWindow);
assert.ok(dialogue.open());assert.equal(dialogue.mode(),"questdialogue");
assert.equal(dialogue.focus().textContent,"DECLINE");assert.equal(dialogue.run.r349Contracts,undefined);
dialogue.key("Escape");assert.equal(dialogue.mode(),"playing");assert.equal(dialogue.run.r349Contracts,undefined);
dialogue.tick();assert.ok(dialogue.open());dialogue.key("ArrowLeft");assert.equal(dialogue.focus().textContent,"ACCEPT QUEST");
dialogue.key("Enter");assert.ok(dialogue.run.r349Contracts["2"]&&!dialogue.run.r349Contracts["2"].claimed);
dialogue.host.arenas[0].cleared=true;dialogue.tick();
dialogue.p.inventory=Array.from({length:5},(_,n)=>({kind:"wearable",slot:"head",name:"Full "+n,qty:1}));
const fullDialoguePack=JSON.stringify(dialogue.p);
assert.ok(dialogue.open());assert.equal(dialogue.dialog().buttons[0].textContent,"CLAIM REWARD");
const allCopy=node=>[node.textContent||"",...(node.children||[]).map(allCopy)].join(" ");
assert.match(allCopy(dialogue.dialog().panel),/Free one inventory slot/,"earned reward capacity is explained before claim");
dialogue.dialog().buttons[0].click();
assert.equal(dialogue.mode(),"questdialogue");assert.equal(dialogue.run.gold,0);assert.equal(JSON.stringify(dialogue.p),fullDialoguePack);
assert.match(allCopy(dialogue.dialog().panel),/Free one inventory slot/,"failed claim gives actionable recovery");
dialogue.key("Escape");dialogue.p.inventory=[];dialogue.tick();
assert.ok(dialogue.open());assert.doesNotMatch(allCopy(dialogue.dialog().panel),/Free one inventory slot/);
const held={x:0,y:0,gp:{buttons:[{pressed:true}]}},neutral={x:0,y:0,gp:{buttons:[]}},left={x:-1,y:0,gp:{buttons:[]}};
dialogue.pad(held);assert.equal(dialogue.run.gold,0);
dialogue.pad(neutral);dialogue.pad(left);dialogue.pad(neutral);dialogue.pad(held);
assert.ok(dialogue.run.gold===7&&dialogue.mode()==="playing");assert.equal(dialogue.p.inventory[0].name,"Pitwarden Grips");
console.log("R418 popup keyboard and controller adapter checks PASS");
// Exercise real popup, pause, quit and practice-restart owners together, not
// just the normal dialogue close. Fullscreen exit invokes openPauseMenu;
// normal resume must restore the dialogue, whereas abandoning must erase it.
const mainOwner=read("game-main.js");
const abandonStart=mainOwner.indexOf("function hideStaticPanels("),abandonEnd=mainOwner.indexOf("function showRulebook(",abandonStart);
const pauseStart=render.indexOf('let pauseReturnMode="playing";'),pauseEnd=render.indexOf("async function toggleFullscreen(",pauseStart);
assert.ok(abandonStart>=0&&abandonEnd>abandonStart&&pauseStart>=0&&pauseEnd>pauseStart);
// Include the actual course and authored-world ownership predicates. The
// prior isolated fixture predated these helpers and represented practice as
// a procedural world, so it stopped the canonical regression loop.
const courseOwnerStart=core.indexOf("function r491CourseOwnsRun("),courseOwnerEnd=core.indexOf("// Explicitly skipping",courseOwnerStart);
const trainingOwnerStart=core.indexOf("function r492TrainingHudMode("),trainingOwnerEnd=core.indexOf("function sync(){",trainingOwnerStart);
assert.ok(courseOwnerStart>=0&&courseOwnerEnd>courseOwnerStart&&trainingOwnerStart>=0&&trainingOwnerEnd>trainingOwnerStart);
const abandonFixture=new Function("PGR","window",play.slice(i,j)+"\n"+mainOwner.slice(abandonStart,abandonEnd)+"\n"+render.slice(pauseStart,pauseEnd)+"\n"+core.slice(courseOwnerStart,courseOwnerEnd)+"\n"+core.slice(trainingOwnerStart,trainingOwnerEnd)+
`
let mode="playing",run=null,host=null,world=null,p1=null,p2=null,score=0,won=false,floorEntryCheckpoint=null,savePromptReason="",pendingBanishmentReward=null,activeShop=null;
let fireBuffer1=0,fireBuffer2=0,enemyCD=0,projectileCD=0,sendCD=0,worldCD=0,surroundCD=0,specialCD=0,move1=0,move2=0,fire1=0,fire2=0,toastTimer=0,lowHealthCD=0,inventoryReminderMs=0,lastAmbientMessage="",shake=0,damageFlash=0;
const bullets=[],enemyBullets=[],particles=[],rings=[],floaters=[],hazards=[],levelQueue=[],toastQueue=[],pendingItems=new Map(),questDone=new Set(),remote=new Map(),enemyVisuals=new Map(),cameras=new Map(),explored=new Map(),campStates=new Map(),roomVisits=new Map(),playerTrails=new Map(),stats={},canvas={width:16,height:16},ctx={clearRect(){},fillRect(){}},P={black:"#000"};
let r491Course=null,r491CourseRetryIndex=null;const R491_TRAINING_ORDER=["quest-basics"];
const r505UpgradeButton=()=>{};
let target=null,time=1,focusCalls=0,syncCalls=0,active=true,started=0,fullscreenAccepted=true;
const input=new Set(),md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),W={roomAt:()=>1},S={sfx(){},setMusicLevel(){},setStalkerNear(){},setNamedEnemy(){},startMusic(){}},
performance={now:()=>time},focusGameplayKeyboard=()=>{focusCalls++},sync=()=>{syncCalls++},updateQuests=()=>{},showToast=()=>{},gamepadDirection=()=>null;
const docBody={children:[],append(el){el.parentElement=this;this.children.push(el)}};
const document={body:docBody,activeElement:null,fullscreenElement:null,getElementById:()=>null,createElement(tag){return {tag,children:[],style:{},append(el){el.parentElement=this;this.children.push(el)},setAttribute(){},focus(){document.activeElement=this},click(){this.onclick?.()},remove(){const rows=this.parentElement?.children;if(rows){const at=rows.indexOf(this);if(at>=0)rows.splice(at,1)}this.removed=true}}}};
const panel=()=>{const classes=new Set(["hidden"]);return {classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)}}};
const UI=Object.fromEntries(["rulebook","support","shop","savePanel","artefactChoice","inventory","pause","floorComplete","levelUp","end","menu"].map(id=>[id,panel()]));UI.shop.parentElement=docBody;
const $=()=>null,hideItemInfo=()=>{},hideNamedDossier=()=>{},setRunPresentation=v=>{active=v},refreshCollection=()=>{},syncFullscreenState=()=>{},settlePauseAttackCadence=()=>{};
const trainingChamberPlan=id=>id==="quest-basics"?{id}:null,requestPlayFullscreen=async()=>fullscreenAccepted;
function beginRun(options={}){
 const npc={id:"questgiver-"+started,x:2,y:1};
 run={floor:options.trainingChamber?1:2,stats:{kills:0},gold:0,tutorialSandbox:Boolean(options.trainingChamber),trainingChamber:options.trainingChamber};
 host={revision:1,r349Questgiver:npc,enemies:Array.from({length:12},()=>({alive:true,hp:1})),arenas:[{id:"arena",cleared:false}],enteredRoomIds:[]};
 if(options.trainingChamber==="quest-basics"){host.trainingFixture={id:"quest-basics",npcId:npc.id,shrineId:"practice-shrine"};host.shrines=[{id:"practice-shrine",active:true}]}
 world={startRoomId:0,rooms:[],r413Training:options.trainingChamber==="quest-basics"};p1={x:1,y:1,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};target={npc,kind:"quest"};
 mode="playing";active=true;started++;return true;
}
return {begin:beginRun,open:()=>r418OpenDialogue(p1,target),pause:openPauseMenu,resume:closePauseMenu,quit:quitToMenu,restart:restartTrainingChamber,close:r418CloseDialogue,
 snapshot:()=>({mode,run,p1,host,course:r491Course,retry:r491CourseRetryIndex,dialogue:r418Dialogue,reopen:r418DialogueReopen,panels:docBody.children.length,active,focusCalls,syncCalls,started}),
 ownCourse:()=>{r491Course={index:0}},setFullscreenAccepted:v=>{fullscreenAccepted=v},tick:()=>{time+=500}};
`)(P,rewardWindow);
assert.ok(abandonFixture.begin());
assert.ok(abandonFixture.open());
const originalDialogue=abandonFixture.snapshot().dialogue,oldAccept=originalDialogue.buttons[0],oldRun=abandonFixture.snapshot().run;
assert.ok(abandonFixture.pause());assert.equal(abandonFixture.snapshot().mode,"paused");
assert.ok(abandonFixture.resume());assert.equal(abandonFixture.snapshot().mode,"questdialogue");assert.equal(abandonFixture.snapshot().dialogue,originalDialogue);
assert.ok(abandonFixture.pause());
const beforeQuit=abandonFixture.snapshot();
await abandonFixture.quit();
const afterQuit=abandonFixture.snapshot();
assert.equal(afterQuit.mode,"menu");assert.equal(afterQuit.run,null);assert.equal(afterQuit.host,null);assert.equal(afterQuit.p1,null);
assert.equal(afterQuit.dialogue,null);assert.equal(afterQuit.reopen,null);assert.equal(afterQuit.panels,0);assert.equal(afterQuit.active,false);
assert.equal(afterQuit.focusCalls,beforeQuit.focusCalls);assert.equal(afterQuit.syncCalls,beforeQuit.syncCalls);
assert.equal(originalDialogue.panel.removed,true);
oldAccept.click();assert.equal(oldRun.r349Contracts,undefined,"detached accept button cannot commit an abandoned contract");
assert.ok(abandonFixture.begin({trainingChamber:"quest-basics"}));
abandonFixture.ownCourse();
assert.ok(abandonFixture.open());const practiceDialogue=abandonFixture.snapshot().dialogue,practiceRun=abandonFixture.snapshot().run;
assert.ok(abandonFixture.pause());
abandonFixture.setFullscreenAccepted(false);
assert.equal(await abandonFixture.restart(),false);
assert.equal(abandonFixture.snapshot().dialogue,practiceDialogue,"denied fullscreen must preserve the paused practice");
abandonFixture.setFullscreenAccepted(true);
assert.equal(await abandonFixture.restart(),true);
const freshPractice=abandonFixture.snapshot();
assert.equal(freshPractice.mode,"playing");assert.notEqual(freshPractice.run,practiceRun);
assert.equal(freshPractice.run.trainingChamber,"quest-basics");assert.equal(freshPractice.course.index,0);assert.equal(freshPractice.retry,null);assert.equal(freshPractice.dialogue,null);assert.equal(freshPractice.reopen,null);assert.equal(freshPractice.panels,0);
assert.equal(practiceDialogue.panel.removed,true);practiceDialogue.buttons[0].click();assert.equal(practiceRun.r349Contracts,undefined);
assert.ok(abandonFixture.open(),"restarted practice must be able to open a fresh quest");
assert.ok(abandonFixture.close());assert.ok(abandonFixture.snapshot().reopen,"ordinary close retains its short repeat guard");
await abandonFixture.quit();assert.equal(abandonFixture.snapshot().reopen,null,"abandonment must also clear the repeat guard");assert.equal(abandonFixture.snapshot().retry,0,"authored guided course must retain its session retry point");
await abandonFixture.quit();assert.equal(abandonFixture.snapshot().panels,0,"cleanup must be idempotent");
console.log("R487 actual quest dialogue pause/resume, abandoned campaign and practice-restart cleanup PASS");


// R419 actual catalogue/target/reward contracts across procedural floor states.
const quests=new Function("window",play.slice(i,j)+"return {offer:r350ContractOffer,progress:r349ContractProgress,targets:r382ContractTargets,reward:r419RewardItem,catalogue:r382ContractCatalogue,record:r351RecordContractRoom}")(rewardWindow);
const qrun={floor:2,stats:{kills:100,chests:100,champions:100},r349Contracts:{}};
const voidHost={enemies:[{id:"ordinary",alive:true,hp:1}],chests:[{id:"ordinaryChest",active:true}],enteredRoomIds:[]};
assert.equal(quests.offer(2,voidHost,{rooms:[]}),null);
const h={arenas:[{id:"cleared",cleared:true},{id:"live",cleared:false}],enemies:[{id:"old",champion:true,alive:false},{id:"real",champion:true,alive:true},{id:"other",champion:true,alive:true}],enteredRoomIds:[]};
const aq=quests.offer(2,h,{rooms:[]});assert.equal(aq.stat,"arena");assert.deepEqual(aq.encounterTargets,["live"]);assert.equal(quests.progress(qrun,aq,h),0);
h.arenas.push({id:"unrelated",cleared:true});assert.equal(quests.progress(qrun,aq,h),0);h.arenas[1].cleared=true;assert.equal(quests.progress(qrun,aq,h),1);
const cq=quests.offer(4,h,{rooms:[]},[aq]);assert.equal(cq.stat,"champions");assert.deepEqual(cq.encounterTargets,["real"]);h.enemies[2].alive=false;assert.equal(quests.progress(qrun,cq,h),0);h.enemies[1].alive=false;assert.equal(quests.progress(qrun,cq,h),1);
const secret={id:"hidden",type:"secret",hidden:true,locked:true},sq=quests.offer(7,{doors:[secret]},{rooms:[]});
assert.equal(sq.stat,"secrets");assert.equal(quests.progress(qrun,sq,{doors:[secret]}),0);secret.hidden=false;secret.locked=false;assert.equal(quests.progress(qrun,sq,{doors:[secret]}),1);
const legacy={stat:"kills",goal:5,baseline:95,claimed:false};assert.equal(quests.progress(qrun,legacy,{}),5);
const saved=JSON.parse(JSON.stringify(aq));assert.equal(quests.progress(qrun,saved,h),1);
const unique=new Set();let offers=0;
for(let floor=1;floor<=15;floor++)for(let seed=0;seed<3;seed++){
 const r=P.makeRun({seed:"R419-"+floor+"-"+seed});r.floor=floor;
 const w=W.generate(P.floorSeed(r));w.floor=floor;const host=W.createHostState(w);SYS.decorate(w,host,r);
 const history=[];
 for(let count=0;count<4;count++){
  const q=quests.offer(Math.max(2,floor),host,w,history,w.startRoomId);
  if(!q)break;
  assert.ok(!["kills","chests"].includes(q.stat));
  assert.ok(q.encounterTargets?.length>=q.goal||q.roomTargets?.length>=q.goal);
  assert.ok(quests.reward(q).kind==="wearable"&&quests.reward(q).gearTier);
  assert.ok(!history.some(old=>old.stat===q.stat));history.push(q);unique.add(q.title);offers++;
 }
}
assert.ok(offers>=90&&unique.size>=7);
console.log("R419 generated floor contract availability / exact target and reward checks PASS",offers,unique.size);

// R429: canonical forbidden footprint includes the entire hazard lane.
const localRuntime=read("game-local-runtime.js");
const hazardHost={doors:[{x:2,y:2,open:true}],traps:[{x:3,y:2,active:false}],
 hazardRooms:[{cells:[{x:4,y:2},{x:5,y:2}]}],
 boulderTrap:{start:{x:2,y:4},end:{x:6,y:4},x:4,y:4,cleared:true},
 weightBridge:{pitTiles:[{x:2,y:6}],bridgeTiles:[{x:3,y:6}]},
 items:[],chests:[],enemies:[],shops:[]};
const forbidden=SYS.lootForbiddenCells(hazardHost);
for(const k of ["2,2","3,2","4,2","5,2","2,4","3,4","4,4","5,4","6,4","2,6","3,6"])assert.ok(forbidden.has(k),k);
assert.ok(!forbidden.has("4,5"));
hazardHost.weightBridge.rebuilt=true;
assert.ok(!SYS.lootForbiddenCells(hazardHost).has("3,6"));
assert.ok(SYS.lootForbiddenCells(hazardHost).has("2,6"));
const a0=play.indexOf("function r422ForbiddenLootCell("),a1=play.indexOf("function bossRewardCell(",a0);
const d0=localRuntime.indexOf("function dropInventorySlot("),d1=localRuntime.indexOf("\nfunction ",d0+10);
const testDrop=new Function("SYS","host",play.slice(npcStart,play.indexOf("function r417BumpNpc(",npcStart))+play.slice(a0,a1)+localRuntime.slice(d0,d1<0?undefined:d1)+`
 const world={map:Array.from({length:9},()=>Array(9).fill(0))},W={roomAt:()=>0,playerWalkable:(map,x,y)=>map[y]?.[x]===0};
 const p={x:4,y:4,inventory:[{kind:"potion",name:"Potion",qty:1}]};
 const PGR={inventoryRemove:(p,index)=>p.inventory.splice(index,1)[0],inventoryLabel:i=>i.name};
 const showToast=()=>{},sync=()=>{},renderInventoryPanel=()=>{};
 return {world,p,drop:()=>dropInventorySlot(p,0),cell:o=>r423LocalLootCell(o)};
`)(SYS,hazardHost);
assert.deepEqual(testDrop.cell({x:4,y:4}),{x:4,y:3});
testDrop.drop();assert.equal(testDrop.p.inventory.length,0);
assert.equal(hazardHost.items.length,1);assert.deepEqual([hazardHost.items[0].x,hazardHost.items[0].y],[4,3]);
testDrop.p.inventory=[{kind:"potion",qty:1}];hazardHost.traps.push({x:4,y:5});
testDrop.drop();assert.equal(testDrop.p.inventory.length,1);assert.equal(hazardHost.items.length,1);
// Actual R87 bridge flood-fill must exclude traps, open doors and complete boulder lanes.
const b0=localRuntime.indexOf("function bridgeThiefRecoveryCells("),b1=localRuntime.indexOf("function recoverBridgeThiefStash(",b0);
const recovery=new Function("SYS","host",localRuntime.slice(b0,b1)+`
 const world={map:Array.from({length:9},()=>Array(9).fill(0))};
 const W={playerWalkable:(m,x,y)=>m[y]?.[x]===0};const localPlayers=()=>[];
 return ()=>bridgeThiefRecoveryCells({x:1,y:1},host.weightBridge);
`)(SYS,hazardHost);
for(const q of recovery())assert.ok(!SYS.lootForbiddenCells(hazardHost).has(q.x+","+q.y));
assert.ok(recovery().some(q=>q.x===3&&q.y===6));
console.log("R429 full hazard footprint, bridge recovery and non-destructive inventory drop checks PASS");
