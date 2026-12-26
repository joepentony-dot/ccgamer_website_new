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
delete run.tutorialSandbox;invoke();assert.equal(UI.mission.value,"Gate open");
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


console.log("Dungeon Carnage R93 UI single-owner flicker and staged keyring contract passed.");
