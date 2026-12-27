import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createControllerHost} from "./controller-runtime/controller-r219-host.mjs";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const read=file=>fs.readFileSync(path.join(root,file),"utf8");
const source=read("js/v10-41-r31-solo-dungeon-regressions.js");
const loader=read("js/v10-41-r30-buglog.js");

assert.match(loader,/v10-41-r31-solo-dungeon-regressions\.js/,"r30 tail must load the r31 Solo Dungeon regression layer");
assert.match(loader,/data-ccg-r31-solo-dungeon/,"r31 Solo Dungeon loader must be deduplicated");
assert.match(source,/dungeon-solo/,"r31 fixes must remain scoped to the Solo Dungeon controller");
assert.match(source,/new Set\(\["horde-survivor","sizzler-saboteurs"\]\)/,"Solo isolation must reject only the two authoritative special-mode controller IDs");
assert.match(source,/\["dungeon-online","horde-solo","horde-online","spy-online","split-screen"\]\.includes\(detected\)/,"Solo fallback detection must explicitly reject every non-Solo controller");

for(const id of ["shop-score","shop-artefacts","shop-next-price","hud-score"])assert.match(source,new RegExp(id),`shop/HUD refresh must own ${id}`);
assert.match(source,/addEventListener\("click",onShopClick,true\)/,"shop refresh must observe purchase clicks before the core handler replaces the button DOM");
assert.match(source,/removeEventListener\("click",onShopClick,true\)/,"shop capture listener cleanup must use the same capture phase");
assert.match(source,/queueMicrotask\(\(\)=>refreshShopWallet\(\)\)/,"shop wallet refresh must commit after the purchase handler finishes");

assert.match(source,/ownedSystemState\?\.\(name\)/,"r31 must retain mode-owned source inspection compatibility");
assert.match(source,/const source=window\.openChest/,"chest repair must compose around the current live openChest owner chain");
assert.match(source,/ensureOwnedSystemGates\?\.\(\)/,"chest repair must reassert the six-mode interaction gate");
assert.match(source,/Number\(delay\)===500/,"r31 must target the legacy delayed chest delivery narrowly");
assert.match(source,/sourceText\.includes\("floatPickupText"\).*sourceText\.includes\("applyLoot"\)/,"only the known chest loot callback may be accelerated");
assert.match(source,/floatText\(chest\.x,chest\.y,text/,"chest reward feedback must appear at the opened chest");
assert.match(source,/rewardText=\[scoreReward\?`\+\$\{scoreReward\.toLocaleString\(\)\} SCORE`.*xpReward\?`\+\$\{xpReward\} XP`/s,"chest feedback must preserve the exact score and XP awards");
assert.match(source,/chestImmediateDeliveries/,"immediate chest deliveries must be observable for regression testing");

assert.match(source,/avatarImages\.set\("CPU Cook",avatarImages\.get\("CPU"\)\)/,"CPU Cook must retain the configured CPU portrait");
assert.match(source,/function isCpuCookFollower\(follower\)/,"named CPU recognition must use an explicit identity predicate");
assert.match(source,/name==="CPU"\|\|name==="CPU COOK"\|\|initials==="CPU"\|\|music==="cpu"/,"CPU identity must survive name/presentation changes");
assert.match(source,/name:"CPU Cook",initials:"CPU"/,"the configured CPU follower must be presented as CPU Cook");
assert.match(source,/_v141R31NamedCpuCook=true/,"named CPU Cook normalisation must be explicit and testable");
assert.match(source,/function genericCookDisplayName\(enemy\).*"Kitchen Cook"/s,"ordinary cook enemies must have an identity distinct from CPU Cook");
assert.match(source,/__ccgV141R31CpuCookRenderFix/,"the Solo renderer must install the generic-cook identity correction once");
assert.match(source,/baseLabel\.call\(this,"Kitchen Cook"/,"generic cook labels must no longer impersonate CPU Cook");

assert.match(source,/fire1=0;fireBuffer1=0/,"Solo resume must clear stale attack cooldown and buffer state");
assert.match(source,/p1\.hitStunMs=0/,"Solo resume must clear stale hit-stun");
assert.match(source,/p1\.controlLocked=false/,"Solo resume must clear a stale singular control lock");
assert.match(source,/p1\.controlsLocked=false/,"Solo resume must clear a stale plural control lock");
assert.match(source,/event\.code!=="Space"/,"post-resume attack recovery must be limited to the attack key");
assert.match(source,/addEventListener\("keydown",onPostResumeAttack,true\)/,"post-resume attack recovery must see the key at capture phase");
assert.match(source,/POST_RESUME_ATTACK_GRACE_MS=2600/,"post-resume attack rearm must be a bounded grace period");
assert.match(source,/function recoverSoloDisplay\(reason="panel close"\)/,"Solo panel return must expose a dedicated display recovery boundary");
assert.match(source,/resizeGameCanvas\(\)/,"display recovery must restore the canvas dimensions");
assert.match(source,/if\(typeof render==="function"\)render\(\)/,"display recovery must paint a live frame immediately");
assert.match(source,/requestAnimationFrame\(draw\)/,"display recovery must also repaint on the next browser frame");
assert.match(source,/\["resume-btn","inventory-close","inventory-close-top","item-info-close","named-dossier-close","named-dossier-close-top","shop-close"\]/,"display recovery must cover Pause, inventory, item information, dossier and shop returns");
assert.match(source,/addEventListener\("keydown",onPanelReturnKey,true\)/,"Escape and Tab panel returns must enter the same recovery boundary");

assert.match(source,/ccg-v141-r31-solo-dungeon-style/,"Solo score visibility correction must be installed as a late isolated style");
assert.match(source,/body\[data-mode-controller="dungeon-solo"\].*#hud-score/s,"score HUD visibility rules must be scoped to Solo Dungeon");
for(const forbidden of ["window.update=","window.update =","update=function","update = function"]){
  assert.ok(!source.includes(forbidden),`r31 must not acquire shared update ownership: ${forbidden}`);
}

// Execute the real R31 scheduled recovery around the real canonical R220
// host. A modal transition must release its old inputs, while the delayed
// display repaint cannot cancel a fresh press accepted after that transition.
{
  let mode="playing",owned=true,visible=false,legacyClears=0,draws=0,focuses=0;
  const input=new Set(),player={dir:{x:1,y:0}},timers=[],microtasks=[];
  const rawClear=input.clear.bind(input);
  const host=createControllerHost({
    input:{add:input.add.bind(input),delete:input.delete.bind(input),has:input.has.bind(input)},
    eligible:()=>owned,mode:()=>mode,player:slot=>slot===0?player:null,
    direction:()=>player.dir,context:()=>1,setAttackHeldInput(){},queueAttack(){},
    settingsFactory:()=>({isOpen:()=>false,update(){},destroy(){}})
  });
  input.clear=()=>{legacyClears++;if(owned)host.reset();rawClear()};
  const win={CCGDungeonControllerHost:host},document={body:{dataset:{runActive:"true"}},getElementById:()=>({classList:{contains:()=>!visible},focus(){focuses++}})};
  const start=source.indexOf("  function visiblePanel("),end=source.indexOf("  function onPanelReturn(",start);
  assert.ok(start>=0&&end>start);
  const recovery=new Function("window","document","input","queueMicrotask","setTimeout","requestAnimationFrame","render","getMode","setMode",    'const state={displayFrames:0,displayRecoveries:0},dungeonSolo=()=>true,cameras=new Map(),canvas={width:320,height:240};let last=0,mode=getMode();'+source.slice(start,end)+    'return {schedule(reason){mode=getMode();scheduleDisplayRecovery(reason)},recover(){mode=getMode();return recoverSoloDisplay()},sync(){setMode(mode)}};'
  )(win,document,input,fn=>microtasks.push(fn),(fn,delay)=>timers.push({fn,delay}),()=>{},()=>{draws++},()=>mode,v=>{mode=v});
  const down=code=>host.keyboardPort.down({code,repeat:false,isTrusted:true});
  assert.ok(down("ArrowRight").accepted);
  mode="inventory";visible=true;assert.equal(host.isGameplayInputAllowed(),false);assert.equal(input.size,0);
  mode="playing";visible=false;recovery.schedule("inventory-close-top");
  microtasks.shift()();assert.ok(!down("ArrowRight").accepted,"previously held key still requires physical release");
  host.keyboardPort.up({code:"ArrowRight"});
  assert.ok(down("ArrowLeft").accepted);
  assert.ok(host.externalPort.replaceExternal("touch:2",["KeyW"]));
  const epoch=host.inputEpoch();
  timers.find(t=>t.delay===80).fn();
  assert.equal(host.inputEpoch(),epoch,"display-only retry must not reset input epoch");
  assert.equal(input.has("ArrowLeft"),true);assert.equal(input.has("KeyW"),true);
  assert.ok(host.runtime.keys().includes("ArrowLeft"));assert.ok(host.runtime.keys().includes("KeyW"));
  assert.equal(legacyClears,0);assert.ok(draws>=2);assert.ok(focuses>=2);
  host.keyboardPort.up({code:"ArrowLeft"});host.externalPort.releaseExternal("touch:2");assert.equal(input.size,0);
  owned=false;input.add("ArrowDown");recovery.recover();assert.equal(legacyClears,1);assert.equal(input.size,0);
}

console.log("Lost Sizzler r31 Solo Dungeon shop, chest, CPU Cook, pause-combat and score-HUD contracts passed.");
