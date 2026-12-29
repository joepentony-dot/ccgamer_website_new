import assert from "node:assert/strict";
import fs from "node:fs";

const read=relative=>fs.readFileSync(new URL(`../${relative}`,import.meta.url),"utf8");
const core=read("js/game-core.js");
const r71=read("js/v10-42-r71-equipment-inventory.js");
const r80=read("js/v10-42-r80-wearable-equipment.js");
const r55=read("js/v10-41-r55-final-playtest-cleanup.js");
const landing=read("js/v10-41-landing-notification-polish.js");
const bootstrap=read("js/v10-42-bootstrap.js");
const firstVisual=read("css/v10-42-startup-first-visual.css");
const gameCss=read("css/game.css");

assert.match(core,/function renderInventoryHudIfChanged\(player,useKeys\)/,"R93 must own quick inventory rendering behind a state-change boundary");
assert.match(core,/quickSlotsRenderSignature!==inventorySignature/,"quick slots must not rebuild on every sync tick");
assert.match(core,/itemShortcutsRenderSignature!==shortcutSignature/,"right-side item shortcuts must not rebuild on every sync tick");

const syncBody=core.slice(core.indexOf("function sync(){"),core.indexOf("function updateQuests(){"));
assert.ok(!/UI\.quickSlots\.innerHTML=/.test(syncBody),"sync() must not directly replace quick-slot DOM every frame");
assert.ok(!/UI\.itemShortcuts\.innerHTML=/.test(syncBody),"sync() must not directly replace shortcut DOM every frame");

assert.ok(!/observer\.observe\(inventory/.test(r71),"R71 must not own a second inventory visibility observer");
assert.ok(!/visibilityObserver\.observe\(inventoryPanel/.test(r80),"R80 must not own a second inventory visibility observer");
assert.match(r71,/renderInventoryPanel=function r71RenderInventoryPanel/,"R71 must still compose through the canonical inventory render boundary");
assert.match(r80,/renderInventoryPanel=function r80RenderInventory/,"R80 must still compose through the canonical inventory render boundary");

assert.match(r55,/function markMenu\(\)\{[\s\S]*compatibility no-op/,"legacy R55 menu repair must be retained only as a no-op");
assert.match(r55,/function tick\(\)\{repairHordeAuthority\(\)\}/,"R55 timer must no longer mutate menu presentation");
assert.ok(!bootstrap.includes("R55FinalPlaytestCleanup?.markMenu"),"ordered bootstrap must not replay legacy R55 menu presentation");

assert.doesNotMatch(landing,/data-ccg-legacy-menu-polish|ensureModeLabels|modeObserver/,"legacy landing menu presentation owner must be removed rather than merely hidden");
assert.ok(!/state\.modeObserver=new MutationObserver/.test(landing),"legacy landing module must not observe/rebuild menu tiers");
assert.doesNotMatch(gameCss,/\.mode-solo\{[^}]*background:#ffd85a!important/,"legacy solid Solo fill must not remain in base CSS");
assert.doesNotMatch(gameCss,/#tutorial-zone-btn\{[^}]*background:#103542!important/,"legacy solid Tutorial fill must not remain in base CSS");
assert.doesNotMatch(gameCss,/\.save-resume\{[^}]*background:#241336!important/,"Continue must not fall back to the generic solid button fill");
assert.match(gameCss,/\.mode-solo\{[^}]*background:linear-gradient/,"base CSS must paint the final Solo blend immediately");
assert.match(gameCss,/#tutorial-zone-btn\{[^}]*background:linear-gradient/,"base CSS must paint the final Tutorial blend immediately");
assert.match(gameCss,/\.save-resume\{[^}]*background:linear-gradient/,"base CSS must paint the final Continue blend immediately");

for(const id of ["solo-btn","tutorial-zone-btn","continue-save-btn"]){
  const re=new RegExp(`html body\\[data-run-active="false"\\] #menu #${id}\\{[\\s\\S]*?background:linear-gradient`);
  assert.match(firstVisual,re,`${id} must have its final blended colour in blocking CSS before first paint`);
}

// Execute the actual three keyring writers in their canonical wrapper order.
// Minimal adapters supply game state, not replacement UI or ownership logic.
const campaign=read("js/v10-42-five-depth-campaign.js"),warden=read("js/v10-42-warden-domain-progression.js");
const baseLine=syncBody.match(/if\(UI\.quickKeyring\)[^\n]*?;/)?.[0];
const campaignLine=campaign.match(/^      sync=function\(\.\.\.args\)\{[^\n]+$/m)?.[0];
const wardenLine=warden.match(/^  if\(baseSync\)sync=function\(\.\.\.a\)\{[^\n]+$/m)?.[0];
assert.ok(baseLine&&campaignLine&&wardenLine,"all keyring writers must be present");
const readoutLines=["keys","room","mission"].map(key=>syncBody.match(new RegExp("(?:r492WriteHudText\\(UI\\."+key+",|UI\\."+key+"\\.textContent=)[^;]+;"))?.[0]);
assert.ok(readoutLines.every(Boolean),"actual base readout writes must be present");
const begin=core.indexOf("function r492HudText("),end=core.indexOf("function sync(){",begin);
const helper=begin<0?"":core.slice(begin,end);
const make=new Function("UI","run","host","enabled",helper+`
 const C={keyTarget:3},CFG={keyTarget:3,maxFloors:15},p1={};
 const currentRun=()=>run,currentHost=()=>host,currentPlayer=()=>p1,ensureInterimExit=()=>{},globalKeyCount=r=>r.keys.length,floorNumber=r=>r.floor,floorConfig=()=>({}),claimedDomains=r=>r.keys,isSigilPractice=r=>r.trainingChamber==="sigil-basics";
 const H=()=>host,fs=()=>run.warden,seals=()=>run.seals,MAX_SEALS=10;
 const explored=new Map(),world={},PGR={floorInfo:()=>({name:"DUNGEON"})},SYS={objectiveText:()=>run.objective},SYSTEMS=SYS,window={CCGProgression:{roomCompletion:()=>0}},explore=0;
 let sync=()=>{const trainingText=run.tutorialSandbox?"TRAINING · Activate shrine":null;${baseLine}${readoutLines.join("")}return "base receipt"};
 if(enabled.campaign){const baseSync=sync;${campaignLine}}
 if(enabled.warden){const baseSync=sync;${wardenLine}}
 return ()=>sync();
`);
const node={value:"",writes:0,get textContent(){return this.value},set textContent(value){this.writes++;this.value=String(value)}};
const tracked=()=>({value:"",writes:0,get textContent(){return this.value},set textContent(value){this.writes++;this.value=String(value)}});
const UI={quickKeyring:node,keys:tracked(),room:tracked(),mission:tracked()},run={floor:2,keys:["iron"],seals:1,warden:{resolved:false},objective:"Find the gate"},host={keysCollected:1,exitSigilCollected:false,objective:{type:"rooms",complete:false}};
const invoke=make(UI,run,host,{campaign:true,warden:true});
assert.equal(invoke(),"base receipt");
assert.equal(node.value,"CAMPAIGN KEYS 1/3 • IRON • SEALS 1/10");const stable=node.writes;
const readoutSteady=[UI.keys.writes,UI.room.writes,UI.mission.writes];
assert.deepEqual([UI.keys.value,UI.room.value,UI.mission.value],["1/3","F2/15","Find the gate"]);
for(let i=0;i<25;i++)invoke();
assert.equal(node.writes,stable,"unchanged final keyring must not receive intermediate text writes");
assert.deepEqual([UI.keys.writes,UI.room.writes,UI.mission.writes],readoutSteady,"unchanged campaign objective readouts must never republish intermediate text");
run.objective="Gate open";invoke();assert.equal(UI.mission.value,"Gate open");assert.equal(UI.mission.writes,readoutSteady[2]+1);
run.tutorialSandbox=true;invoke();assert.equal(UI.mission.value,"TRAINING · Activate shrine");const trainingWrites=UI.mission.writes;invoke();assert.equal(UI.mission.writes,trainingWrites);
run.trainingChamber="combat-basics";invoke();assert.equal(UI.mission.value,"Gate open","composed campaign HUD overrides stale explicit lesson metadata");delete run.trainingChamber;delete run.tutorialSandbox;invoke();assert.equal(UI.mission.value,"Gate open");
run.keys.push("bone");run.seals=2;run.warden.resolved=true;
assert.equal(invoke(),"base receipt");assert.equal(node.writes,stable+1,"one combined keyring change per sync");
assert.equal(node.value,"CAMPAIGN KEYS 2/3 • IRON · BONE • SEALS 2/10 • CACHE FRAGMENT UNCLAIMED");
run.warden.cacheFragmentAwarded=true;run.floor=15;host.exitSigilCollected=true;invoke();
assert.equal(node.value,"CAMPAIGN KEYS 2/3 • IRON · BONE • SIGIL • SEALS 2/10");
node.value="EXTERNAL EDIT";invoke();assert.equal(node.value,"CAMPAIGN KEYS 2/3 • IRON · BONE • SIGIL • SEALS 2/10");
for(const enabled of [{},{campaign:true},{warden:true}]){
 const call=make(UI,run,host,enabled);call();const initial=node.writes;call();
 assert.equal(node.writes,initial,"partial bootstrap has a stable fallback");
 const expected=enabled.campaign?"CAMPAIGN KEYS 2/3 • IRON · BONE • SIGIL":enabled.warden?"MAIN 1/3 • SIGIL 1 • SEALS 2/10":"MAIN 1/3 • SIGIL 1";
 assert.equal(node.value,expected);
}
assert.equal(node.r492HudStage,undefined,"no transaction retained after sync");
const txn=new Function(helper+"return {withKeyring:r492WithHudText,write:r492WriteHudText}")();
const beforeFailure=node.value,writesBeforeFailure=node.writes;
assert.throws(()=>txn.withKeyring(node,()=>{txn.write(node,"PARTIAL");throw Error("interrupted sync")}),/interrupted sync/);
assert.equal(node.value,beforeFailure);assert.equal(node.writes,writesBeforeFailure);assert.equal(node.r492HudStage,undefined,"failed sync does not leave staged text or ownership");
const beforeKeys=UI.keys.value,beforeKeysWrites=UI.keys.writes;
assert.throws(()=>txn.withKeyring([node,UI.keys],()=>{txn.write(node,"INTERMEDIATE");txn.write(UI.keys,"PARTIAL");throw Error("multi-readout failure")}),/multi-readout failure/);
assert.equal(node.value,beforeFailure);assert.equal(UI.keys.value,beforeKeys);assert.equal(UI.keys.writes,beforeKeysWrites);assert.equal(UI.keys.r492HudStage,undefined);



// Execute the actual whole base sync, with real text/attribute assignments,
// controlled gameplay state, and counting element adapters. No mock renderer.
const wholeSync=core.slice(core.indexOf("function sync(){"),core.indexOf("function floorChallengeSpec(){"));
const actualTrainingObjective=core.slice(core.indexOf("function trainingObjective("),core.indexOf("// Base, campaign, and Warden owners"));
const attrs=new Map(),attrsWrites={count:0},fixedGold=tracked(),statusFields=["health","p2","mana","score","kills","time","alert","bronze","bronzeHub","quickPotion","quickLevel","quickXpText","quickXpNext","quickLevelUp","quickUtility","net","sound"];
const statusUI=Object.fromEntries([...statusFields,"keys","room","mission","weapon","power","quickKeyring","quickSpecials","loadout","list","quickXpFill"].map(key=>[key,tracked()]));
statusUI.net.classList={remove(){}};
statusUI.quickLevelUp.classList={toggle(){}};
statusUI.quickLevelUp.getAttribute=k=>attrs.get(k)??null;
statusUI.quickLevelUp.setAttribute=(k,v)=>{attrsWrites.count++;attrs.set(k,v)};
statusUI.quickXpFill.style={};
const statsPlayer={id:"P1",health:8,maxHealth:10,armor:2,mana:12,maxMana:60,level:2,xp:30,totalXp:100,bronzeKeys:1,pendingLevels:1,torchMs:2000,inventory:[{kind:"potion"}]};
const statsRun={floor:2,elapsed:10000,alert:0,gold:42,score:17,stats:{kills:3}};
const statsHost={keysCollected:1,objective:{type:"keys"},exitSigilCollected:false};
const preferences={sound:true},state={cap:5,score:17,world:{},trainingCompletions:0};
// Exercise the same guided/individual ownership and doorway instructions as sync.
const courseHud=core.slice(core.indexOf("const R491_TRAINING_ORDER="),core.indexOf("let r491Course=null;"))+
 core.slice(core.indexOf("function r491CourseOwnsRun("),core.indexOf("async function r491SkipCourse("))+
 core.slice(core.indexOf("function r504CourseExitText("),core.indexOf("function r491ScheduleTrainingCompletion("));
const syncStats=new Function("UI","p1","run","host","goldNode","preferences","state",courseHud+actualTrainingObjective+helper+wholeSync+`
 const PGR={roomCompletion:()=>0,merchantGoldBalance:r=>r.gold,floorLevelCap:()=>state.cap,xpNeed:()=>100,inventoryKindCount:(p,kind)=>p.inventory.filter(i=>i.kind===kind).length,floorInfo:()=>({name:"TEST FLOOR"})};
 const SYS={objectiveText:()=>"Find gate"},C={keyTarget:3},explored=new Map(),world=state.world,baseWeapon=()=>({name:"Pulse",power:2}),pad=n=>String(n).padStart(6,"0"),formatRunTime=ms=>String(Math.floor(ms/1000)),pendingLevelCount=p=>p.pendingLevels,renderInventoryHudIfChanged=()=>{},r491ScheduleTrainingCompletion=()=>{state.trainingCompletions++},esc=s=>s,inventoryText=()=>"",updateQuests=()=>{};
 const $=()=>goldNode,document={documentElement:null,querySelector:()=>null},S={isEnabled:()=>preferences.sound},window={};let score=state.score;
 let r491Course=null;return ()=>{score=state.score;r491Course=state.course??null;sync()};
`)(statusUI,statsPlayer,statsRun,statsHost,fixedGold,preferences,state);
syncStats();
assert.equal(statusUI.health.value,"8/10");assert.equal(statusUI.p2.value,"2");assert.equal(statusUI.mana.value,"12/60");
assert.equal(statusUI.mission.value,"TEST FLOOR — Find gate");
// The campaign HUD is the same owner used by the portrait/mobile mission rail.
// Stale lesson metadata must never supersede a real procedural world.
statsRun.tutorialSandbox=true;statsRun.trainingChamber="combat-basics";syncStats();
assert.equal(statusUI.mission.value,"TEST FLOOR — Find gate","normal world with stale training flags still shows the floor objective");
statsHost.trainingFixture={id:"combat-basics",spawn:{x:1,y:1},itemIds:[],complete:true};syncStats();
assert.equal(statusUI.mission.value,"TEST FLOOR — Find gate");
assert.equal(state.trainingCompletions,0,"a stale completed lesson cannot schedule a campaign return");
state.world.r413Training=true;delete statsHost.trainingFixture;syncStats();
assert.equal(statusUI.mission.value,"TRAINING UNAVAILABLE · Return to menu to retry","a genuine authored chamber with a missing fixture still offers recovery");
statsHost.trainingFixture={id:"other-lesson",complete:true};syncStats();
assert.equal(statusUI.mission.value,"TRAINING UNAVAILABLE · Return to menu to retry","a substituted fixture cannot drive a different lesson");
assert.equal(state.trainingCompletions,0);
statsHost.trainingFixture={id:"combat-basics",spawn:{x:1,y:1},itemIds:["a"],collectedIds:[],moved:false,defeated:false,complete:false};statsPlayer.x=1;statsPlayer.y=1;syncStats();
assert.match(statusUI.mission.value,/COMBAT PRACTICE · Move 0\/1/);
const practiceWrites=statusUI.mission.writes;syncStats();assert.equal(statusUI.mission.writes,practiceWrites);
statsHost.trainingFixture.complete=true;syncStats();
assert.match(statusUI.mission.value,/TRAINING COMPLETE/);assert.equal(state.trainingCompletions,1);
state.course={index:0};syncStats();
assert.match(statusUI.mission.value,/Move onto clear ground/);
statsHost.r504CourseExit={x:4,y:3};syncStats();
assert.equal(statusUI.mission.value,"LESSON 1/21 COMPLETE · Walk through the new doorway (3 east, 2 south)");
state.course={index:1};syncStats();
assert.match(statusUI.mission.value,/TRAINING COMPLETE/,"a different course cannot supply directions");
delete state.course;delete statsHost.r504CourseExit;
delete statsHost.trainingFixture;delete state.world.r413Training;delete statsRun.tutorialSandbox;delete statsRun.trainingChamber;syncStats();
assert.equal(statusUI.mission.value,"TEST FLOOR — Find gate","return to ordinary gameplay restores the campaign objective");
assert.equal(statusUI.score.value,"000017");assert.equal(fixedGold.value,"42");assert.equal(statusUI.bronze.value,"BRONZE 1");
assert.equal(statusUI.quickLevelUp.value,"LEVEL-UP AVAILABLE");assert.equal(attrs.get("aria-label"),"Choose your unused level-up");
const statusWrites=()=>[...statusFields.map(k=>statusUI[k].writes),fixedGold.writes,attrsWrites.count];
const beforeStatus=statusWrites();for(let i=0;i<25;i++)syncStats();
assert.deepEqual(statusWrites(),beforeStatus,"steady base stats and live-region level-up label must not be rewritten");
statsPlayer.health=7;statsPlayer.mana=11;statsRun.gold=44;statsRun.elapsed=11000;statsPlayer.pendingLevels=2;statsPlayer.bronzeKeys=2;statsPlayer.inventory.push({kind:"potion"});preferences.sound=false;
syncStats();
assert.equal(statusUI.health.value,"7/10");assert.equal(statusUI.mana.value,"11/60");assert.equal(fixedGold.value,"44");assert.equal(statusUI.score.value,"000017");assert.equal(statusUI.time.value,"11");
assert.equal(statusUI.quickPotion.value,"2 HELD");assert.equal(statusUI.bronzeHub.value,"BRONZE ×2");assert.equal(statusUI.sound.value,"SOUND OFF");
assert.equal(statusUI.quickLevelUp.value,"2 LEVEL-UPS AVAILABLE");assert.equal(attrs.get("aria-label"),"Choose one of 2 unused level-ups");
const afterStatus=statusWrites();syncStats();assert.deepEqual(statusWrites(),afterStatus);
statsPlayer.level=5;syncStats();assert.match(statusUI.quickXpText.value,/CAP REACHED/);assert.match(statusUI.quickXpNext.value,/NO XP IS BANKED/);
statsRun.floor=3;state.cap=6;syncStats();assert.equal(statusUI.quickXpText.value,"EARNED XP 100");assert.match(statusUI.quickXpNext.value,/70 TO NEXT/);
statusUI.health.value="stale";attrs.set("aria-label","stale");syncStats();assert.equal(statusUI.health.value,"7/10");assert.equal(attrs.get("aria-label"),"Choose one of 2 unused level-ups");

// The foundation's installed sync owner also refreshes the same Gold node.
// Execute its real helper after the actual base sync, not just the base writer.
const foundation=read("js/dungeon-progression-foundation.js");
const goldStart=foundation.indexOf("  function ensureGoldHud(){");
const goldEnd=foundation.indexOf("  function textReplacementPairs(){",goldStart);
assert.ok(goldStart>=0&&goldEnd>goldStart);
const goldBalanceLine=foundation.match(/^  function goldBalance\(runState\)\{[^\n]+$/m)?.[0];
assert.ok(goldBalanceLine);
const goldAdapter=new Function("node","run",`
  const nonNegativeInt=value=>Math.max(0,Math.floor(Number(value)||0));
  const currentRun=()=>run,document={getElementById:id=>id==="hud-gold"?node:null};
  ${goldBalanceLine}
  ${foundation.slice(goldStart,goldEnd)}
  return syncGoldHud;
`)(fixedGold,statsRun);
const composedGoldSync=()=>{syncStats();goldAdapter()};
composedGoldSync();
const goldSteady=fixedGold.writes;
for(let i=0;i<25;i++)composedGoldSync();
assert.equal(fixedGold.writes,goldSteady,"foundation must not replace unchanged Gold after base sync");
statsRun.gold+=3;composedGoldSync();
assert.equal(fixedGold.value,String(statsRun.gold));
assert.equal(fixedGold.writes,goldSteady+1,"actual balance change publishes once across both owners");
fixedGold.value="stale";composedGoldSync();
assert.equal(fixedGold.value,String(statsRun.gold));
assert.equal(fixedGold.writes,goldSteady+2,"stale external Gold readout is repaired once");

console.log("Dungeon Carnage R93 UI single-owner flicker and staged keyring contract passed.");
