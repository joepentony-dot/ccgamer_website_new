import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const coreSource=fs.readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8");
const purposeSource=fs.readFileSync(new URL("../js/v10-42-warden-purpose-overhaul.js",import.meta.url),"utf8");
const source=fs.readFileSync(new URL("../js/v10-42-warden-charge-routes.js",import.meta.url),"utf8");
const progressionSource=fs.readFileSync(new URL("../js/progression.js",import.meta.url),"utf8");
let tick=null;
const toasts=[];
const player={inventory:[],banishmentEssence:0,forceFull:false};
const run={floor:2,stats:{},v142SealFragments:0,v142WardenFloors:{}};
let host={generators:[{id:"g2",alive:true}],arenas:[],shrines:[]};
const trackedText=value=>({value,writes:0,get textContent(){return this.value},set textContent(text){this.value=String(text);this.writes++}});
const UI={quickSpecials:trackedText("WARD BREAK 0")};
const progression={
  firstInventory(p,kind){return (p.inventory||[]).findIndex(item=>item?.kind===kind)},
  inventoryCanAdd(p){return !p.forceFull},
  inventoryAdd(p,item){if(p.forceFull)return false;p.inventory=p.inventory||[];p.inventory.push({...item});return true}
};
const context={
  console,window:{},run,host,p1:player,mode:"playing",UI,
  S:{sfx:()=>{}},showToast:(title,text,tone,duration)=>toasts.push({title,text,tone,duration}),broadcastWorld:()=>{},sync:()=>{},
  setInterval:fn=>(tick=fn,1),clearInterval:()=>{},addEventListener:()=>{}
};
context.window.CCG_CONFIG={maxFloors:5};
context.window.CCGProgression=progression;
vm.createContext(context);
vm.runInContext(source,context,{filename:"v10-42-warden-charge-routes.js"});

const api=context.window.CCGLostSizzlerV142WardenChargeRoutes;
assert.ok(api,"Warden charge route API should install");
assert.equal(api.routeStatus(2,run),"WARD ROUTE: DESTROY GENERATOR","Floor 2 should advertise the generator route before completion");
assert.equal(player.inventory.length,0,"A live Floor 2 generator must not award a field charge");

context.host.generators[0].alive=false;
tick();
assert.equal(player.inventory.length,1,"Destroying a Floor 2 generator should award one field-ready charge");
assert.equal(player.inventory[0].kind,"banishment","The field reward should use the existing banishment inventory kind");
assert.equal(run.v142WardChargeRoutes["2"].delivered,true,"Floor 2 route delivery should persist in run state");
assert.equal(run.v142WardChargeRoutes["2"].rewardType,"charge","Floor 2 should record charge delivery");
assert.equal(run.stats.wardChargeRoutesUnlocked,1,"Unlock statistics should increment once");
assert.match(UI.quickSpecials.textContent,/CAPACITOR CORE → CHARGE EARNED/,"HUD should show the completed Floor 2 field route");

tick();
assert.equal(player.inventory.length,1,"Repeated route scans must not duplicate a delivered charge");
assert.equal(run.stats.wardChargeRoutesUnlocked,1,"Repeated scans must not duplicate unlock statistics");

context.host={generators:[{id:"rebuilt-g2",alive:false}],arenas:[],shrines:[]};
tick();
assert.equal(player.inventory.length,1,"Rebuilding the host on the same floor must not duplicate the persisted route reward");
assert.equal(run.stats.wardChargeRoutesUnlocked,1,"A same-floor host rebuild must preserve one unlock record");

run.floor=3;
// R180: Solo explicitly removes arenas. An old synthetic cleared-arena
// fixture must NOT unlock a reward the player cannot genuinely earn.
context.host={generators:[],arenas:[{id:"legacy-arena",cleared:true}],memoryPuzzle:{solved:false},shrines:[]};
tick();
assert.equal(api.conditionMet(3,context.host,run),false,"Cleared retired arena cannot unlock Floor 3");
assert.equal(run.v142WardChargeRoutes["3"].unlocked,false,"The unsolved Memory Vault must not issue a field charge");
assert.match(api.routeStatus(3,run),/SOLVE MEMORY VAULT/,"Floor 3 HUD must advertise the real playable objective");
assert.match(api.routes[3].objective,/five-pad Memory Vault/,"Floor 3 reward description must match generated puzzle");
context.host.arenas=[];
context.host.memoryPuzzle.solved=true;
tick();
assert.equal(player.inventory.length,1,"An already-carried charge should prevent a second free charge stack");
assert.equal(player.banishmentEssence,1,"Solving the Floor 3 Memory Vault should convert the earned charge to +1 Essence");
assert.equal(run.v142WardChargeRoutes["3"].rewardType,"essence","Floor 3 should persist the conversion reward type");
assert.equal(run.v142WardChargeRoutes["3"].routeId,"memory-vault","New Floor 3 route identity must represent the reachable puzzle");
assert.match(api.routeStatus(3,run),/MEMORY VAULT → \+1 ESSENCE/,"Floor 3 HUD should show actual Memory Vault conversion");

tick();
assert.equal(player.banishmentEssence,1,"Repeated scans must not duplicate converted Essence");

run.floor=4;
context.host={generators:[],arenas:[],shrines:[{id:"shrine4",active:false}]};
player.inventory=[];
player.forceFull=true;
tick();
assert.equal(run.v142WardChargeRoutes["4"].unlocked,true,"Invoking a Floor 4 shrine should unlock the Ashen Catalyst route");
assert.equal(run.v142WardChargeRoutes["4"].pending,true,"A full inventory should reserve the earned Floor 4 charge");
assert.equal(run.v142WardChargeRoutes["4"].delivered,false,"A full inventory must not mark the reserved reward delivered");
assert.equal(player.inventory.length,0,"A full inventory should not lose or force-add the field charge");
assert.match(api.routeStatus(4,run),/ASHEN CATALYST READY/,"HUD should show that a reserved field reward is ready");

run.v142WardenFloors["4"]={resolved:true};
tick();
assert.equal(run.v142WardChargeRoutes["4"].resolvedWarningShown,true,"A reserved reward should remain tracked even if the floor Warden is cleansed first");

run.floor=5;
run.v142SealFragments=5;
context.host={generators:[],arenas:[],shrines:[]};
tick();
assert.equal(run.v142WardChargeRoutes["4"].pending,true,"A full-inventory Floor 4 reward should stay reserved after descending");
assert.equal(run.v142WardChargeRoutes["4"].delivered,false,"Descending must not silently discard or mark the reserved reward delivered");
assert.equal(api.reservedStatus(run,5),"RESERVED F4","Later-floor HUD should identify a carried pending route reward");
assert.match(UI.quickSpecials.textContent,/RESERVED F4/,"Later-floor quick status should expose the carried reservation");
assert.equal(api.conditionMet(5,context.host,run),false,"Five Seal Fragments must not unlock the Floor 5 Seal Forge");
assert.equal(run.v142WardChargeRoutes["5"].delivered,false,"Floor 5 should not deliver before Ward Temper is active");
assert.equal(api.routeStatus(5,run),"WARD ROUTE: SEALS 5/6","Floor 5 HUD should show Seal progress before the forge unlocks");

player.forceFull=false;
tick();
assert.equal(player.inventory.length,1,"Freeing an inventory slot on a later floor should automatically deliver the reserved Floor 4 charge");
assert.equal(run.v142WardChargeRoutes["4"].delivered,true,"Cross-floor delayed delivery should persist in run state");
assert.equal(run.v142WardChargeRoutes["4"].pending,false,"Cross-floor delayed delivery should clear the reservation");
assert.equal(api.reservedStatus(run,5),"","Delivered prior-floor rewards should disappear from reserved status");

run.v142SealFragments=6;
tick();
assert.equal(api.conditionMet(5,context.host,run),true,"Six Seal Fragments should unlock the Floor 5 Seal Forge");
assert.equal(player.inventory.length,1,"The Seal Forge should not stockpile a second free charge when a carried charge already exists");
assert.equal(player.banishmentEssence,2,"The Seal Forge should convert to +1 Essence when a carried charge already exists, without spending banked Essence");
assert.equal(run.v142WardChargeRoutes["5"].rewardType,"essence","Floor 5 should persist the converted reward type when a charge is already carried");
assert.match(api.routes[5].objective,/Floor 5 carrying at least 6 Seal Fragments/,"Floor 5 route copy should match its actual trigger");

assert.equal(api.routeStatus(1,run),"WARD ROUTE: ALCHEMIST","Floor 1 should remain the baseline Alchemist route");
assert.equal(api.unlockRoute(1,context.host,run),false,"Floor 1 baseline should not manufacture a free field-route unlock");
assert.equal(api.deliverRoute(1,player,run),false,"Floor 1 baseline should never deliver a free route reward");
assert.match(progressionSource,/if\(original\.kind==="banishment"\)[\s\S]{0,420}name:"Ward-Break Charge"[\s\S]{0,260}qty:1/,"legacy duplicate/oversized Ward-Break stacks must normalise to one carried charge");
// Exercise the current inventory owner, independently of its implementation syntax.
const wardInventoryWindow={CCG_CONFIG:{loot:{rarities:["COMMON","UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"]},player:{inventorySlots:12,startingInventorySlots:6}}};
new Function("window",progressionSource)(wardInventoryWindow);
const wardInventory=wardInventoryWindow.CCGProgression;
for(const tier of [0,1,2,3,99]){
 const held={magicSacks:tier,inventory:[{kind:"banishment",qty:1}]};
 const empty={magicSacks:tier,inventory:[]};
 assert.equal(wardInventory.inventoryCanAdd(held,{kind:"banishment",qty:1}),false,"second Ward-Break Charge must be rejected even with spare slots");
 assert.equal(wardInventory.inventoryAdd(held,{kind:"banishment",qty:1}),false);
 assert.equal(held.inventory[0].qty,1);
 assert.equal(wardInventory.inventoryCanAdd(empty,{kind:"banishment",qty:2}),false,"oversized charge request must be rejected");
 assert.equal(wardInventory.inventoryCanAdd(empty,{kind:"banishment",qty:1}),true);
 assert.equal(wardInventory.inventoryAdd(empty,{kind:"banishment",qty:1}),true);
 assert.equal(wardInventory.inventoryCanAdd(empty,{kind:"banishment",qty:1}),false);
}
assert.match(progressionSource,/if\(item\?\.kind==="banishment"\)\{if\(player\.inventory\.some\(x=>x\?\.kind==="banishment"\)/,"inventory insertion must reject duplicate Ward-Break Charges regardless of Magic Sack tier");

assert.ok(toasts.some(row=>/INVENTORY FULL/.test(row.title)),"Inventory-full reservation should give explicit player feedback");
// R172: a carried charge plus a full Essence Vessel must not overfill the
// Vessel, mark a one-time route reward consumed, or lose it on save/Continue.
context.window.CCGLostSizzlerV142ProceduralOverhaul={essenceCost:()=>3};
context.run={floor:4,stats:{},v142SealFragments:0,v142WardenFloors:{}};
context.host={generators:[],arenas:[],shrines:[{id:"shrine4-full-vessel",active:false}]};
player.forceFull=false;
player.inventory=[{kind:"banishment",name:"Ward-Break Charge",qty:1}];
player.banishmentEssence=3;
const beforeFullVesselWarnings=toasts.length;
tick();
assert.equal(player.banishmentEssence,3,"Full Vessel must never be credited beyond its 3-Essence capacity");
assert.equal(context.run.v142WardChargeRoutes["4"].pending,true,"Earned charge route remains reserved when both stores are full");
assert.equal(context.run.v142WardChargeRoutes["4"].delivered,false,"Undelivered reward cannot be permanently claimed");
assert.equal(context.run.v142WardChargeRoutes["4"].rewardType,null,"Reserved reward retains no misleading delivered kind");
assert.ok(toasts.slice(beforeFullVesselWarnings).some(x=>/REWARD RESERVED/.test(x.title)),"Player must receive one reservation notice");
const afterFullVesselWarning=toasts.length;
tick();
assert.equal(toasts.length,afterFullVesselWarning,"Quarter-second scans must not flood repeated full-Vessel notices");
assert.equal(player.banishmentEssence,3);
context.run=JSON.parse(JSON.stringify(context.run));
tick();
assert.equal(context.run.v142WardChargeRoutes["4"].pending,true,"Reserved reward survives JSON restoration");
assert.equal(context.run.v142WardChargeRoutes["4"].delivered,false);
player.inventory=[];
tick();
assert.equal(player.inventory.length,1,"Spending the prior charge must deliver one reserved charge automatically");
assert.equal(player.inventory[0].kind,"banishment");
assert.equal(player.banishmentEssence,3,"Delayed delivery cannot consume, overfill or rewrite stored Essence");
assert.equal(context.run.v142WardChargeRoutes["4"].delivered,true);
assert.equal(context.run.v142WardChargeRoutes["4"].pending,false);
tick();
assert.equal(player.inventory.length,1,"Repeated scans must not duplicate delivered reserved rewards");

// If one Vessel space exists while a charge remains carried, the actual
// +1 Essence conversion is still immediate and strictly capacity-bounded.
context.run={floor:3,stats:{},v142SealFragments:0,v142WardenFloors:{}};
context.host={generators:[],arenas:[],memoryPuzzle:{solved:true},shrines:[]};
player.inventory=[{kind:"banishment",qty:1}];
player.banishmentEssence=2;
tick();
assert.equal(player.banishmentEssence,3,"A carried charge may convert a route into the last available Essence");
assert.equal(context.run.v142WardChargeRoutes["3"].delivered,true);
assert.equal(context.run.v142WardChargeRoutes["3"].rewardType,"essence");
tick();
assert.equal(player.banishmentEssence,3,"No conversion may be repeated after delivery");


// Timed route maintenance must not replace a steady HUD or misread a route-only
// readout as an active effect. An authored practice run owns its own lesson.
const steady=UI.quickSpecials.writes;
for(let i=0;i<25;i++)tick();
assert.equal(UI.quickSpecials.writes,steady,"25 unchanged route scans must not write text");
UI.quickSpecials.textContent="WARD ROUTE: STALE";
tick();assert.equal(UI.quickSpecials.textContent,"WARD ROUTE: MEMORY VAULT → +1 ESSENCE","replace an old route at the start of the readout, do not append");
const practice={floor:4,tutorialSandbox:true,trainingChamber:"quest-basics",stats:{},v142WardChargeRoutes:{"2":{floor:2,unlocked:true,pending:true,delivered:false}}};
context.run=practice;context.host={shrines:[{active:false}]};player.inventory=[];player.banishmentEssence=0;
UI.quickSpecials.textContent="TORCH 20s • WARD ROUTE: STALE • RESERVED F2";
const savedPractice=JSON.stringify(practice),practiceToasts=toasts.length;
tick();assert.equal(UI.quickSpecials.textContent,"TORCH 20s","practice shows actual effects without campaign route or reservation");
assert.equal(JSON.stringify(practice),savedPractice,"practice cannot consume stale campaign route records or initialise new ones");
assert.equal(player.inventory.length,0);assert.equal(player.banishmentEssence,0);assert.equal(toasts.length,practiceToasts);
assert.equal(api.unlockRoute(4,context.host,practice),false);
assert.equal(api.deliverRoute(2,player,practice),false);
assert.equal(api.deliverPendingRoutes(player,practice),0);
assert.equal(JSON.stringify(practice),savedPractice);

// Execute actual base assignment, actual Warden purpose sync decorator and
// complete charge route owner in installed order, supplying controlled state.
const helperStart=coreSource.indexOf("function r492HudText("),helperEnd=coreSource.indexOf("function sync(){",helperStart);
const coreWrite=coreSource.match(/(?:UI\.quickSpecials\.textContent=|r492WriteHudText\(UI\.quickSpecials,)badges\.join\(" · "\)\|\|"NO ACTIVE BUFFS"\)?/)?.[0];
const purposeStart=purposeSource.indexOf("  if(baseSync){"),purposeEnd=purposeSource.indexOf("  if(baseTriggerTimed)",purposeStart);
assert.ok(helperStart>=0&&helperEnd>helperStart&&coreWrite&&purposeEnd>purposeStart);
const hud=trackedText(""),fixturePlayer={inventory:[{kind:"banishment"}]},fixtureRun={floor:2,stats:{}},fixture={window:{CCG_CONFIG:{maxFloors:15},CCGProgression:progression},UI:{quickSpecials:hud},run:fixtureRun,host:{generators:[{alive:true}]},p1:fixturePlayer,mode:"playing",console,clearInterval(){},addEventListener(){},setInterval(){return 1}};
let badges=["BANISH ×1","TORCH 20s"];
fixture.getBadges=()=>badges;
vm.createContext(fixture);
vm.runInContext(coreSource.slice(helperStart,helperEnd)+`
 function sync(){const badges=getBadges();${coreWrite};return "base receipt"}
 const PROG={inventoryKindCount:p=>p.inventory.length},currentPlayer=()=>p1,banishmentStateV142=()=>null;
 (function(){const baseSync=sync;${purposeSource.slice(purposeStart,purposeEnd)}})();
`,fixture);
vm.runInContext(source,fixture);
assert.equal(fixture.sync(),"base receipt");
assert.equal(hud.value,"WARD BREAK ×1 · TORCH 20s • WARD ROUTE: DESTROY GENERATOR");
const syncWrites=hud.writes;
for(let i=0;i<25;i++)fixture.sync();
assert.equal(hud.writes,syncWrites,"cooperating HUD writers publish no unchanged intermediate text");
badges=["BANISH ×1","TORCH 19s"];fixture.sync();
assert.equal(hud.writes,syncWrites+1);assert.match(hud.value,/TORCH 19s/);
fixtureRun.tutorialSandbox=true;fixtureRun.trainingChamber="death-stalker";fixture.sync();
assert.equal(hud.value,"WARD BREAK ×1 · TORCH 19s","authored Warden lesson retains its real charge and active buffs");
assert.equal(hud.r492HudStage,undefined);

console.log("PASS v10-42 Warden charge routes contract");
