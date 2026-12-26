import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const read=p=>fs.readFileSync(path.join(root,p),"utf8");

const source=read("js/v10-42-r80-wearable-equipment.js");
const core=read("js/game-core.js");
const proceduralOverhaul=read("js/v10-42-procedural-overhaul.js");
const css=read("css/v10-42-r80-wearable-equipment.css");
const bootstrap=read("js/v10-42-bootstrap.js");
const version=JSON.parse(read("version.json"));

assert.match(version.build,/^V10\.42 r\d+$/,"feature contract requires the current V10.42 release family");
assert.match(version.cacheToken,/^\d{8}r\d+$/,"feature contract requires a valid current release cache token");

assert.match(bootstrap,/v10-42-r71-equipment-inventory\.js[\s\S]*v10-42-r80-wearable-equipment\.js[\s\S]*v10-42-r72-map-death-feedback\.js/,"R80 wearables must load after the R71 inventory owner and before later presentation modules");
assert.match(source,/const SLOT_ORDER=\["head","body","hands","feet","trinket"\]/,"wearables must expose all five requested RPG slots");
assert.match(source,/function gearTierFor/,"wearables must map the existing loot rarity stream into RPG armour tiers");
assert.match(source,/armourBonus:3,enchanted:true/,"Enchanted gear retains +3 armour cap");
assert.match(source,/name:"LEGENDARY",armourBonus:4,enchanted:true/,"Legendary gear gains a distinct tier");
assert.match(core,/id==="armour"\)\{const before=p1\.armor\|\|0,cap=PGR\.armourCap\?\.\(p1\)\|\|12;p1\.armor=Math\.min\(cap,before\+3\)/,"shop Armour Repair must respect wearable-derived armour capacity instead of hard-coding 12");
assert.match(core,/up to your current armour limit/,"shop Armour Repair copy must describe the wearable-aware current cap");
assert.match(read("js/progression.js"),/Armour Repair[\s\S]{0,180}Math\.min\(armourCap\(p\),p\.armor\+2\)/,"level-up Armour Repair must respect wearable-derived armour capacity");
assert.doesNotMatch(read("js/progression.js"),/Armour Repair[\s\S]{0,180}Math\.min\(12,p\.armor\+2\)/,"level-up Armour Repair must not clamp wearable users to the base armour cap");
assert.match(proceduralOverhaul,/statId==="endurance"[\s\S]{0,180}PROG\.armourCap\?\.\(player\)/,"Endurance armour gain must respect wearable-derived capacity.");
assert.match(proceduralOverhaul,/player\.sigilWard[\s\S]{0,180}PROG\.armourCap\?\.\(player\)/,"Sigil WARD repair must respect wearable-derived capacity.");
assert.doesNotMatch(proceduralOverhaul,/statId==="endurance"[\s\S]{0,180}Math\.min\(12/,"Endurance must not retain the obsolete base armour clamp.");
assert.doesNotMatch(proceduralOverhaul,/player\.sigilWard[\s\S]{0,180}player\.armor<12/,"Sigil WARD must not stop at the obsolete base armour cap.");
assert.match(source,/torchBonusMs:\[3000,6000,9000,12000,18000\]/,"progressive headgear perks must exist from Common through Legendary");
assert.match(source,/PGR\.createDeathCache=function r114CreateDeathCacheWithWearables/,"death cache creation must strip equipped wearables into the cache");
assert.match(source,/const cache=baseCreateDeathCache\(player,runState,x,y,\.\.\.args\),equipped=stripWearablesForDeath\(player\)/,"death cache must snapshot carried items and armour before equipped gear is stripped");


assert.match(source,/function equipWearable/,"wearables must have one equip transaction");
assert.match(source,/function unequipWearable/,"wearables must support explicit unequip");
assert.match(source,/PGR\.inventoryRemove\(player,index\)/,"equipping must remove the carried item from inventory");
assert.match(source,/PGR\.inventoryAdd\(player,old\)/,"swapping must return the old equipped item to inventory");
assert.match(source,/if\(slot==="head"\)return\{\.\.\.base,sightBonus:/,"generated Enchanted Head wearables must preserve tier armour and emit the sightBonus field consumed by sight/equipment UI");
assert.match(source,/if\(slot==="hands"\)return\{\.\.\.base,scavengerBonus:/,"generated Enchanted Hands wearables must preserve tier armour and emit the scavengerBonus field consumed by ammo/equipment logic");
assert.match(source,/PGR\.effectiveSight=function r80WearableSight/,"Head equipment must affect the canonical sight calculation");
assert.match(source,/player\.scavenger=Math\.max\(0,Number\(player\.scavenger\|\|0\)-old\+next\)/,"Hands equipment must compose with existing Scavenger progression rather than replacing it");
assert.match(source,/player\._v105Base\.moveMultiplier=nextBase/,"Feet equipment must update the V10.5 temporary-effect base when boots change during an active movement effect");
assert.match(source,/player\.moveMultiplier=Math\.max\(\.1,nextBase\*activeScale\)/,"Feet equipment must preserve the currently active temporary movement scale while updating its base");
assert.match(source,/renderInventoryPanel=function r80RenderInventory/,"R80 wearable decoration must compose through the canonical inventory render boundary");
assert.doesNotMatch(source,/visibilityObserver|new MutationObserver/,"R80 must not restore a second inventory visibility observer");
assert.match(source,/wrapped renderInventoryPanel call above is the only wearable[\s\S]*duplicate loadout rebuild/,"R80 must document the single-owner inventory boundary that prevents duplicate open-time redraws");
assert.match(source,/preservePlayer=function r80PreserveWearables/,"equipped clothing must survive floor transitions");
assert.match(source,/openChest=function r80OpenChestWearableBonus/,"chests must be capable of producing real wearable loot");
assert.match(source,/WEARABLE GEAR — INVENTORY FULL/,"full inventory must drop the wearable beside the chest instead of deleting it");
assert.match(source,/Boolean\(chest\.v142WardenCache\)/,"Warden Cache bonus gear must key off the real cache flag rather than ID wording alone");
assert.doesNotMatch(source,/ZZAP! (?:VISOR|GAUNTLETS|BOOTS)/,"user-facing top-tier wearable names must use the reconciled LEGENDARY RPG terminology");
assert.match(source,/item\?\.carriedItem\?\.kind==="wearable"/,"a dropped wearable must retain its real item identity when collected");
assert.match(source,/return item\.carriedItem\.name\|\|"WEARABLE GEAR"/,"wearable floor pickup text must use the gear name rather than generic armour copy");
assert.match(source,/data-r80-equip/,"carried wearables must expose an EQUIP action");
assert.match(source,/data-r80-unequip/,"equipped wearables must expose an UNEQUIP action");
assert.match(source,/function wearableComparison/,"wearable INFO must compare the candidate with the currently equipped item");
assert.match(source,/CURRENT: .*NEW:/s,"wearable comparison must expose current and replacement gear before equipping");
assert.match(css,/\.r80-wearable-strip/,"R80 must render a dedicated wearable loadout strip");
assert.match(css,/\.r80-preview-head/,"equipped Head gear must be represented on the character preview");
assert.match(css,/\.r80-preview-hands/,"equipped Hands gear must be represented on the character preview");
assert.match(css,/\.r80-preview-feet/,"equipped Feet gear must be represented on the character preview");
assert.match(css,/\.r80-preview-body/,"Body gear must be visible on the character portrait");
assert.match(css,/\.r80-preview-trinket/,"Trinket must be visible on the character portrait");
assert.match(css,/grid-template-columns:repeat\(5,minmax\(0,1fr\)\)/,"desktop loadout must show five slots");
assert.match(css,/@media\(max-width:820px\)[\s\S]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,"mobile loadout must stay compact");
assert.match(source,/function drawLiveWearables/,"R80 must render genuine wearable accents on the live dungeon player");
assert.match(source,/drawPlayerEquipmentOverlay=function r80DrawPlayerEquipmentOverlay/,"live wearables must extend the established player equipment overlay rather than replace the player renderer");
assert.match(source,/if\(body\)[\s\S]*if\(trinket\)[\s\S]*if\(head\)[\s\S]*if\(hands\)[\s\S]*if\(feet\)/,"live overlay must represent five genuine wearable slots");

const inventoryAdd=(player,item)=>{
  player.inventory=player.inventory||[];
  if(player.inventory.length>=6)return false;
  player.inventory.push({...item});
  return true;
};
const inventoryRemove=(player,index)=>{
  player.inventory=player.inventory||[];
  if(index<0||index>=player.inventory.length)return null;
  return player.inventory.splice(index,1)[0];
};
const context={
  console,
  performance:{now:()=>1000},
  Math,
  Date,
  setTimeout,
  clearTimeout,
  run:{floor:3},
  host:{items:[],revision:0},
  // Placement owner is independently exercised with actual source in R438.
  r434PlaceGuaranteedLoot(origin,player,item){context.host.items.push({...item,...origin});context.host.revision++;return true;},
  openChest(player,chest){chest.active=false;return true},
  window:{
    CCGProgression:{
      RARITY:["COMMON","UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"],
      effectiveSight:()=>5,
      inventoryAdd,
      inventoryRemove,
      inventoryCanAdd:player=>(player.inventory||[]).length<6,
      createDeathCache(player){
        const inventory=(player.inventory||[]).map(item=>({...item})),armour=Math.max(0,Number(player.armor||0));
        player.inventory=[];player.armor=0;
        return{inventory,armour,active:inventory.length>0||armour>0}
      }
    }
  },
  document:{
    querySelector:()=>null,
    createElement:()=>({rel:"",href:"",dataset:{}}),
    head:{appendChild:()=>{}},
    getElementById:()=>null
  }
};
context.window.window=context.window;
vm.createContext(context);
vm.runInContext(source,context,{filename:"v10-42-r80-wearable-equipment.js"});
const api=context.window.CCGLostSizzlerV142R80WearableEquipment;
assert.ok(api,"R80 API must initialise");

const allSlots=new Set(Array.from({length:150},(_,i)=>api.makeWearable({id:"r156-five-slots-"+i,depth:8}).slot));
assert.equal([...allSlots].sort().join(","),[...api.slots].sort().join(","),"deterministic chest loot must offer all five wearable slots");
const generated=api.makeWearable({id:"arena-chest-test",depth:5});
assert.equal(generated.kind,"wearable");
assert.ok(["head","body","hands","feet","trinket"].includes(generated.slot));
assert.ok(generated.name);
assert.ok(api.effectText(generated).length>3);

assert.equal(JSON.stringify(api.gearTierFor("UNCOMMON")),JSON.stringify({name:"RARE",armourBonus:1,enchanted:false}),"Rare wearable tier must retain +1 armour-cap semantics");
assert.equal(JSON.stringify(api.gearTierFor("SIZZLER")),JSON.stringify({name:"SUPERIOR",armourBonus:2,enchanted:false}),"Superior wearable tier must retain +2 armour-cap semantics");
assert.equal(JSON.stringify(api.gearTierFor("GOLD MEDAL")),JSON.stringify({name:"ENCHANTED",armourBonus:3,enchanted:true}),"Enchanted wearable tier must retain +3 armour-cap semantics");
const enchantedHead=api.makeWearable({id:"enchanted-head-search",depth:12},{rpgStats:{luck:10}});
assert.ok(["COMMON","RARE","SUPERIOR","ENCHANTED","LEGENDARY"].includes(enchantedHead.gearTier));
if(enchantedHead.gearTier==="ENCHANTED")assert.ok(/SIGHT|AMMO PICKUPS|FASTER MOVEMENT|ARMOUR CAP \+4/.test(api.effectText(enchantedHead)),"Enchanted wearables must add a secondary slot bonus");

const lowLuck={rpgStats:{luck:5}};
const highLuck={rpgStats:{luck:10}};
const lowLuckGear=api.makeWearable({id:"luck-test-0",depth:1},lowLuck);
const highLuckGear=api.makeWearable({id:"luck-test-0",depth:1},highLuck);
assert.ok(context.window.CCGProgression.RARITY.indexOf(highLuckGear.rarity)>context.window.CCGProgression.RARITY.indexOf(lowLuckGear.rarity),"higher Luck must be able to promote the same deterministic wearable roll");
assert.equal(api.qualifiesForDrop({id:"drop-luck-0",depth:1},lowLuck),false,"baseline Luck should not force the selected ordinary chest to drop gear");
assert.equal(api.qualifiesForDrop({id:"drop-luck-0",depth:1},highLuck),true,"higher Luck must be able to turn the same deterministic ordinary chest roll into a wearable drop");

// R156: retain old three-slot saves, apply the new real Body/Trinket gear,
// preserve the head bonus, and recover all equipped items from the death cache.
const previousSave={inventory:[],wearables:{head:{kind:"wearable",slot:"head",name:"SAVED HOOD"},hands:null,feet:null}};
const expanded=api.wearables(previousSave);
assert.equal(expanded.head.name,"SAVED HOOD");
assert.equal(expanded.body,null);
assert.equal(expanded.trinket,null);
const bodyGear={kind:"wearable",slot:"body",name:"ENCHANTED WARDEN PLATE",rarity:"GOLD MEDAL",gearTier:"ENCHANTED",armourBonus:4};
const trinketGear={kind:"wearable",slot:"trinket",name:"ENCHANTED WARDEN AMULET",rarity:"GOLD MEDAL",gearTier:"ENCHANTED",armourBonus:3,sightBonus:1};
const allGear={inventory:[bodyGear,trinketGear],wearables:{head:{kind:"wearable",slot:"head",name:"SAVED VISOR",sightBonus:1},hands:null,feet:null}};
assert.equal(api.equipWearable(allGear,0),true);
assert.equal(api.equipWearable(allGear,0),true);
assert.equal(allGear.wearables.body.name,bodyGear.name);
assert.equal(allGear.wearables.trinket.name,trinketGear.name);
assert.equal(context.window.CCGProgression.effectiveSight(allGear,context.run),7,"Head and Trinket sight bonuses must compose exactly once");
assert.equal(api.wearableSlot({kind:"wearable",name:"ARCHIVE CUIRASS"}),"body","legacy Body naming must restore a lost slot");
assert.equal(api.wearableSlot({kind:"wearable",name:"ARCHIVE TALISMAN"}),"trinket","legacy Trinket naming must restore a lost slot");
assert.equal(api.wearableSlot({kind:"torch",name:"TORCH RELIC"}),null,"ordinary consumables cannot become wearables");
const fiveDeath=context.window.CCGProgression.createDeathCache(allGear,context.run,2,2);
assert.equal(allGear.wearables.body,null);
assert.equal(allGear.wearables.trinket,null);
assert.equal(fiveDeath.inventory.filter(item=>item.deathEquippedSlot==="body").length,1);
assert.equal(fiveDeath.inventory.filter(item=>item.deathEquippedSlot==="trinket").length,1);
const player={
  inventory:[{kind:"wearable",slot:"hands",name:"TEST GLOVES",rarity:"SIZZLER",scavengerBonus:.16}],
  scavenger:.2,
  moveMultiplier:.95
};
assert.equal(api.equipWearable(player,0),true);
assert.equal(player.wearables.hands.name,"TEST GLOVES");
assert.equal(Number(player.scavenger.toFixed(2)),.36);
assert.equal(player.inventory.length,0);

player.inventory.push({kind:"wearable",slot:"hands",name:"BETTER GLOVES",rarity:"GOLD MEDAL",scavengerBonus:.20});
assert.equal(api.equipWearable(player,0),true);
assert.equal(player.wearables.hands.name,"BETTER GLOVES");
assert.equal(Number(player.scavenger.toFixed(2)),.40);
assert.equal(player.inventory.length,1);
assert.equal(player.inventory[0].name,"TEST GLOVES");

player.inventory.push({kind:"wearable",slot:"feet",name:"RUNNER BOOTS",rarity:"SIZZLER",moveFactor:.95});
assert.equal(api.equipWearable(player,1),true);
assert.equal(Number(player.moveMultiplier.toFixed(4)),.9025,"boots must multiply the existing Quick Feet-style movement bonus");

const tempPlayer={
  inventory:[{kind:"wearable",slot:"feet",name:"TURBO RUNNER BOOTS",rarity:"SIZZLER",moveFactor:.95}],
  moveMultiplier:.76,
  _v105Base:{moveMultiplier:1,dashDamage:0},
  v142R80FeetFactor:1
};
assert.equal(api.equipWearable(tempPlayer,0),true);
assert.equal(Number(tempPlayer._v105Base.moveMultiplier.toFixed(4)),.95,"equipping boots during a V10.5 movement effect must move the effect owner's baseline to the equipped value");
assert.equal(Number(tempPlayer.moveMultiplier.toFixed(4)),.722,"equipping boots during a V10.5 movement effect must preserve the active temporary movement scale");
assert.equal(api.unequipWearable(tempPlayer,"feet"),true);
assert.equal(Number(tempPlayer._v105Base.moveMultiplier.toFixed(4)),1,"unequipping boots during a V10.5 movement effect must restore the effect owner's pre-gear baseline");
assert.equal(Number(tempPlayer.moveMultiplier.toFixed(4)),.76,"unequipping boots during a V10.5 movement effect must preserve the active temporary movement scale without permanent slowdown");

player.inventory.push({kind:"wearable",slot:"head",name:"TORCHFINDER",rarity:"SIZZLER",sightBonus:1});
assert.equal(api.equipWearable(player,1),true);
assert.equal(context.window.CCGProgression.effectiveSight(player,context.run),6);

assert.equal(api.unequipWearable(player,"hands"),true);
assert.equal(player.wearables.hands,null);
assert.equal(Number(player.scavenger.toFixed(2)),.20,"unequipping gloves must restore the pre-gear Scavenger value");

player.armor=9;
const deathCache=context.window.CCGProgression.createDeathCache(player,{floor:4},12,8);
assert.equal(player.armor,0,"death must strip current armour protection");
assert.equal(player.inventory.length,0,"death must move all carried inventory into the cache");
assert.equal(player.wearables.head,null,"death must remove equipped Head gear");
assert.equal(player.wearables.feet,null,"death must remove equipped Feet gear");
assert.ok(deathCache.inventory.some(item=>item.kind==="wearable"&&item.deathEquippedSlot==="head"),"death cache must contain equipped Head gear");
assert.ok(deathCache.inventory.some(item=>item.kind==="wearable"&&item.deathEquippedSlot==="feet"),"death cache must contain equipped Feet gear");
assert.equal(deathCache.armour,9,"death cache must retain the armour protection snapshot");

// R390: inspect the actual fitted pixel geometry, not obsolete generic draw calls.
const fitted=(slot,rarity)=>api.wornLayer({kind:"wearable",slot,rarity},slot,{x:0,y:1},0);
const points=layer=>layer.flatMap(p=>Array.from({length:p.w},(_,x)=>[p.x+x,p.y]));
for(const rarity of context.window.CCGProgression.RARITY){
  const head=points(fitted("head",rarity)),hands=points(fitted("hands",rarity)),feet=points(fitted("feet",rarity));
  assert.ok(head.length>35&&head.every(([x,y])=>x>=-11&&x<11&&y>=-20&&y<=-6),"Head art must occupy the fitted skull region");
  assert.ok(head.some(([x])=>x<0)&&head.some(([x])=>x>=0),"Head art spans both sides");
  assert.ok(hands.filter(([x])=>x<0).length>10&&hands.filter(([x])=>x>0).length>10,"Both hands receive visible fitted art");
  assert.ok(feet.filter(([x])=>x<0).length>10&&feet.filter(([x])=>x>0).length>10&&feet.every(([,y])=>y>=9&&y<19),"Both feet receive visible fitted art");
}
assert.match(source,/title.textContent="CCG EXPLORER"/,"Avoid clipped long character title");
assert.match(css,/r80-has-head/,"Preview must hide competing older head overlay");

// Owner screenshot 14 Oct: carried Enchanted/Superior Torchfinder Helm must
// replace worn Superior Torchfinder Helm even if older save omitted 'slot'.
const oldHelmet={kind:"wearable",slot:"head",name:"SUPERIOR TORCHFINDER HELM",rarity:"SIZZLER",gearTier:"SUPERIOR",armourBonus:2};
const legacyUpgrade={kind:"wearable",name:"ENCHANTED SUPERIOR TORCHFINDER HELM",rarity:"GOLD MEDAL",gearTier:"ENCHANTED",armourBonus:3,sightBonus:1};
const upgradePlayer={inventory:[{kind:"torch",name:"TORCH"},legacyUpgrade],wearables:{head:{...oldHelmet},hands:null,feet:null}};
assert.equal(api.wearableSlot(legacyUpgrade),"head","recognised legacy helmet names recover their head slot");
assert.equal(api.equipmentSwapLabel(oldHelmet,legacyUpgrade),"UPGRADE","stronger helmet must be labelled an upgrade");
assert.equal(api.equipWearable(upgradePlayer,1),true,"owner's enchanted Torchfinder helm must replace current helmet");
assert.equal(upgradePlayer.wearables.head.name,legacyUpgrade.name);
assert.equal(upgradePlayer.wearables.head.slot,"head","slot metadata must be repaired and retained for saves");
assert.equal(upgradePlayer.inventory.length,2,"swap may not delete carried torch or old head gear");
assert.equal(upgradePlayer.inventory[0].kind,"torch");
assert.equal(upgradePlayer.inventory[1].name,oldHelmet.name,"former helmet must return to inventory");
assert.equal(context.window.CCGProgression.effectiveSight(upgradePlayer,context.run),6,"upgraded helmet sight bonus must be active");

// No free spare space is required: removing the candidate opens exactly one
// slot for the replaced item, including with capacity-constrained inventory.
const fullPack={inventory:[{...legacyUpgrade},...Array.from({length:5},(_,i)=>({kind:"potion",name:`FILLER ${i}`}))],wearables:{head:{...oldHelmet},hands:null,feet:null}};
assert.equal(api.equipWearable(fullPack,0),true,"a full inventory must support one-for-one wearable replacement");
assert.equal(fullPack.inventory.length,6,"full-pack swap preserves item count");
assert.equal(fullPack.inventory.filter(x=>x.name===oldHelmet.name).length,1);
assert.equal(fullPack.inventory.filter(x=>x.kind==="potion").length,5);

// R147: the loadout itself must provide a keyboard/pointer-operable route
// to equip or replace the best matching carried item without guessing which
// inventory button controls the Head, Hands or Feet slot.
assert.match(source,/data-r80-equip-slot/,"matching loadout slots must offer a direct Equip/Swap action");
assert.match(source,/aria-label=.*candidate\.item\.name/,"direct slot action must identify the exact selected item");
assert.match(source,/equipBestForSlot\(player,String\(button\.dataset\.r80EquipSlot/,"loadout button must use the real equip transaction");
assert.match(css,/\.r80-wearable-actions>button:focus-visible/,"slot actions must retain visible keyboard focus");
const chosenPlayer={
  inventory:[
    {kind:"wearable",slot:"head",name:"COMMON HOOD",rarity:"COMMON",armourBonus:0},
    {kind:"torch",name:"TORCH"},
    {kind:"wearable",slot:"hands",name:"RARE GLOVES",rarity:"UNCOMMON",armourBonus:1},
    {...legacyUpgrade},
    {kind:"wearable",slot:"head",name:"SUPERIOR HELM",rarity:"SIZZLER",armourBonus:2}
  ],
  wearables:{head:{...oldHelmet},hands:null,feet:null}
};
assert.equal(api.bestCarriedForSlot(chosenPlayer,"head").index,3,"direct slot action chooses strongest matching wearable, not the first unrelated item");
assert.equal(api.bestCarriedForSlot(chosenPlayer,"hands").index,2,"different slots cannot select Head equipment");
assert.equal(api.bestCarriedForSlot(chosenPlayer,"body"),null,"no Body wearable must not select unrelated gear");
assert.equal(api.equipBestForSlot(chosenPlayer,"head"),true,"loadout swap must use the real transactional equip owner");
assert.equal(chosenPlayer.wearables.head.name,legacyUpgrade.name);
assert.equal(chosenPlayer.inventory.filter(item=>item.name===oldHelmet.name).length,1,"replaced gear returns to inventory exactly once");
assert.equal(chosenPlayer.inventory.filter(item=>item.name==="COMMON HOOD").length,1);
assert.equal(api.equipBestForSlot(chosenPlayer,"hands"),true,"a second slot equips independently");
assert.equal(chosenPlayer.wearables.hands.name,"RARE GLOVES");
assert.equal(api.equipBestForSlot(chosenPlayer,"feet"),false,"empty matching slot must not consume an unrelated item");

// An inventoryCanAdd preflight is not a committed transaction: if the real
// inventoryAdd subsequently rejects, the equipped item and bonuses survive.
const unequipReject={
  inventory:[{kind:"torch",name:"TORCH"}],
  scavenger:.35,v142R80HandsBonus:.15,
  wearables:{head:null,hands:{kind:"wearable",slot:"hands",name:"SAVED GLOVES",scavengerBonus:.15},feet:null}
};
const originalCanAdd=context.window.CCGProgression.inventoryCanAdd;
const originalAdd=context.window.CCGProgression.inventoryAdd;
context.window.CCGProgression.inventoryCanAdd=()=>true;
context.window.CCGProgression.inventoryAdd=()=>false;
assert.equal(api.unequipWearable(unequipReject,"hands"),false,"rejected unequip must not drop the worn item");
assert.equal(unequipReject.wearables.hands.name,"SAVED GLOVES");
assert.equal(unequipReject.inventory.length,1);
assert.equal(unequipReject.scavenger,.35,"rejected unequip must not remove equipped bonuses");
context.window.CCGProgression.inventoryCanAdd=originalCanAdd;
context.window.CCGProgression.inventoryAdd=originalAdd;

// If the returned equipped item cannot be stored, the transaction must
// restore the candidate and preserve both old equipment and active perks.
const rejectPlayer={inventory:[{...legacyUpgrade}],wearables:{head:{...oldHelmet},hands:null,feet:null}};
const addOriginal=context.window.CCGProgression.inventoryAdd;
context.window.CCGProgression.inventoryAdd=()=>false;
assert.equal(api.equipWearable(rejectPlayer,0),false,"blocked swap must report failure");
assert.equal(rejectPlayer.inventory[0].name,legacyUpgrade.name,"failed swap must not consume enchanted helmet");
assert.equal(rejectPlayer.wearables.head.name,oldHelmet.name,"failed swap must not remove worn helmet");
context.window.CCGProgression.inventoryAdd=addOriginal;

const unrelatedTorch={kind:"torch",name:"ENCHANTED TORCH"};
const invalidWearable={kind:"wearable",name:"ANCIENT UNSPECIFIED ITEM"};
assert.equal(api.wearableSlot(unrelatedTorch),null,"torch consumables must never become wearable headgear");
assert.equal(api.wearableSlot(invalidWearable),null);
const invalidPlayer={inventory:[invalidWearable]};
assert.equal(api.equipWearable(invalidPlayer,0),false,"unrecognised wearable must not be discarded");
assert.equal(invalidPlayer.inventory.length,1);
assert.match(source,/button.textContent=equipmentSwapLabel/,"equipment panel must indicate UPGRADE or REPLACE");
assert.match(source,/The original equipped item could not be returned to your inventory/,"inventory failure must be explained");
console.log("Dungeon R80 genuine wearable equipment contract passed.");

 // Auto-equip uses the real wrapped chest owner; only empty matching slots
 // may bypass the backpack. A duplicate open must not deliver a second item.
context.run.floor=9;
const autoFixtures=new Map();
for(let i=0;i<150&&autoFixtures.size<5;i++){
  const chest={id:"auto-equip-"+i,depth:8,x:2,y:3,active:true,v142WardenCache:true};
  const item=api.makeWearable(chest,{});
  if(!autoFixtures.has(item.slot))autoFixtures.set(item.slot,chest);
}
assert.equal(autoFixtures.size,5);
for(const [slot,template] of autoFixtures){
  const chest={...template};
  const pack=Array.from({length:6},(_,i)=>({kind:"potion",name:"FILLER "+i}));
  const player={inventory:pack.map(x=>({...x})),scavenger:.2,moveMultiplier:.76,_v105Base:{moveMultiplier:1},armor:7};
  const item=api.makeWearable(chest,player),drops=api.state.drops,equips=api.state.equips;
  const worldCount=context.host.items.length;
  context.openChest(player,chest);
  context.openChest(player,chest);
  assert.equal(player.wearables[slot].name,item.name);
  assert.equal(JSON.stringify(player.inventory),JSON.stringify(pack));
  assert.equal(context.host.items.length,worldCount);
  assert.equal(api.state.drops,drops+1);
  assert.equal(api.state.equips,equips+1);
  assert.equal(player.armor,7,"auto-equip must not refill armour protection");
  assert.equal(Number(player.scavenger.toFixed(4)),Number((.2+(slot==="hands"?(item.scavengerBonus||0):0)).toFixed(4)));
  assert.equal(Number(player.moveMultiplier.toFixed(4)),Number((.76*(slot==="feet"?(item.moveFactor||1):1)).toFixed(4)));
  assert.equal(Number(player._v105Base.moveMultiplier.toFixed(4)),slot==="feet"?(item.moveFactor||1):1);
  assert.equal(context.window.CCGProgression.effectiveSight(player),5+(item.sightBonus||0));
  const cache=context.window.CCGProgression.createDeathCache(player,context.run,2,3);
  assert.equal(cache.inventory.filter(x=>x.deathEquippedSlot===slot&&x.name===item.name).length,1);
  assert.equal(player.wearables[slot],null);
  assert.equal(Number(player.scavenger.toFixed(4)),.2);
  assert.equal(Number(player.moveMultiplier.toFixed(4)),.76);
  assert.equal(Number(player._v105Base.moveMultiplier.toFixed(4)),1);
  // Occupied equipment must remain untouched, with overflow recoverable.
  for(const full of [false,true]){
    const otherChest={...template};
    const existing={...item,name:"EXISTING "+slot};
    const other={inventory:full?pack.map(x=>({...x})):[],wearables:{[slot]:existing}};
    const before=context.host.items.length;
    context.openChest(other,otherChest);
    context.openChest(other,otherChest);
    assert.equal(other.wearables[slot].name,existing.name);
    assert.equal(other.inventory.length,full?6:1);
    assert.equal(context.host.items.length,before+(full?1:0));
    if(full)assert.equal(context.host.items.at(-1).carriedItem.name,item.name);
    else assert.equal(other.inventory[0].name,item.name);
  }
}
context.run.floor=3;
console.log("Dungeon R80 automatic empty-slot chest equipment regression passed.");


function verifyR377Equipment(source,progression,config,local,assert){
 const window={},PGR=new Function("window",config+"\n"+progression+"\nreturn window.CCGProgression")(window);
 const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return source.slice(i,j)};
 const SLOT_ORDER=["head","body","hands","feet","trinket"];
 const api=new Function("PGR","SLOT_ORDER",cut("  function rarityIndex(","  function escHtml(")+cut("  function gearTierFor(","  function r345GearIcon(")+cut("  function wearableSlot(","  function equipBestForSlot(")+"\nreturn {effectValues,gearTierFor,equipmentSwapLabel,equipmentDeltas,equipmentDeltaText,bestCarriedForSlot}")(PGR,SLOT_ORDER);
 const rarity=["COMMON","UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"];
 for(const slot of SLOT_ORDER){
   const items=rarity.map(r=>({kind:"wearable",slot,rarity:r,...api.effectValues(slot,r)}));
   assert.equal(items[4].gearTier,"LEGENDARY");
   for(let i=1;i<items.length;i++){assert.equal(api.equipmentSwapLabel(items[i-1],items[i]),"UPGRADE");assert.ok(api.equipmentDeltas(items[i-1],items[i]).every(n=>n>=0));assert.equal(api.equipmentSwapLabel(items[i],items[i-1]),"DOWNGRADE")}
   assert.equal(api.equipmentSwapLabel(items[0],items[0]),"REPLACE");
 }
 const p={wearables:{head:{kind:"wearable",slot:"head",armourBonus:4,torchBonusMs:18000},body:{kind:"wearable",slot:"body",armourBonus:5},trinket:{kind:"wearable",slot:"trinket",potionBonus:3}},inventory:[]};
 assert.equal(PGR.armourCap(p),21);assert.equal(PGR.wearableTorchBonus(p),18000);assert.equal(PGR.wearablePotionBonus(p),3);
 const candidate={kind:"wearable",slot:"head",armourBonus:5,torchBonusMs:6000,sightBonus:1};
 assert.equal(api.equipmentSwapLabel(p.wearables.head,candidate,p),"TRADE-OFF");assert.ok(api.equipmentDeltaText(p.wearables.head,candidate,p).includes("-12s TORCH DURATION"));assert.equal(api.equipmentDeltas(p.wearables.head,candidate,p)[0],0);
 const saved=JSON.parse(JSON.stringify(p));assert.equal(PGR.wearablePotionBonus(saved),3);assert.equal(PGR.wearableTorchBonus(saved),18000);
 delete saved.wearables.trinket;delete saved.wearables.head;assert.equal(PGR.wearablePotionBonus(saved),0);assert.equal(PGR.wearableTorchBonus(saved),0);
 assert.equal(PGR.wearablePotionBonus({wearables:{trinket:{potionBonus:999}}}),3);assert.equal(PGR.wearableTorchBonus({wearables:{head:{torchBonusMs:999999}}}),18000);
 const c=(start,end)=>{const i=local.indexOf(start),j=local.indexOf(end,i+start.length);assert.ok(i>=0&&j>i);return local.slice(i,j)};
 const actions=new Function("PGR","C",c("function usePotion(","\nfunction ")+c("function useUtility(","\nfunction ")+"\nconst S={sfx(){}},run={alert:0},host={},sync=()=>{},showToast=()=>{};return {usePotion,useUtility}")(PGR,window.CCG_CONFIG);
 const user={id:"P1",health:1,maxHealth:20,mana:0,maxMana:100,potionBonus:1,torchBonusMs:6000,inventorySlots:6,inventoryCapacityVersion:2,inventory:[{kind:"potion",qty:1},{kind:"torch",qty:1}],wearables:p.wearables};
 actions.usePotion(user);assert.equal(user.health,9);assert.equal(user.potionBonus,1);
 actions.useUtility(user);assert.equal(user.torchMs,window.CCG_CONFIG.player.torchMs+24000);assert.equal(user.torchBonusMs,6000);
 assert.ok(local.includes("Number(p.torchBonusMs||0)+(PGR.wearableTorchBonus?.(p)||0)"));
}

verifyR377Equipment(source,read("js/progression.js"),read("js/config.js"),read("js/game-local-runtime.js"),assert);
console.log("PASS R377 slot/tier bonuses, effective comparisons, old saves and real consumable owners");


function verifyR378WornArt(source,assert){
 const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return source.slice(i,j)};
 const slots=["head","body","hands","feet","trinket"],rarities=["COMMON","UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"];
 const api=new Function("SLOT_ORDER",cut("  function r345GearIcon(","  function makeWearable(")+cut("  function wearableSlot(","  function equipBestForSlot(")+cut("  function r378WornPixels(","  if(typeof drawPlayerEquipmentOverlay")+"\nreturn {r378WornLayer,r378PreviewSVG}")(slots);
 const signatures=new Set(),faces=[{x:0,y:1},{x:0,y:-1},{x:1,y:0},{x:-1,y:0}];
 for(const slot of slots)for(const rarity of rarities){
  const item={kind:"wearable",slot,rarity},snapshot=JSON.stringify(item),front=api.r378WornLayer(item,slot,faces[0],0);
  assert.ok(front.length>0);signatures.add(JSON.stringify(front));assert.equal(api.r378WornLayer({...item},slot,faces[0],0),front);
  for(const d of faces)for(const step of [-2,0,2]){
   const layer=api.r378WornLayer(item,slot,d,step);
   assert.ok(layer.every(p=>p.x>=-15&&p.x+p.w<=15&&p.y>=-20&&p.y+p.h<=20&&/^#[0-9a-f]{6}$/i.test(p.col)));
   if(slot==="trinket"&&d.y<0)assert.equal(layer.length,0);
  }
  if(slot==="hands"||slot==="feet")assert.notEqual(JSON.stringify(api.r378WornLayer(item,slot,faces[0],-2)),JSON.stringify(api.r378WornLayer(item,slot,faces[0],2)));
  if(slot==="head"&&rarity!=="GOLD MEDAL")assert.notEqual(JSON.stringify(front),JSON.stringify(api.r378WornLayer(item,slot,faces[1],0)));
  const svg=api.r378PreviewSVG({[slot]:item});assert.ok(svg.includes('viewBox="-21 -21 42 42"'));assert.equal((svg.match(/<rect /g)||[]).length,front.length);
  assert.equal(JSON.stringify(item),snapshot);
 }
 assert.equal(signatures.size,25);assert.equal(api.r378PreviewSVG({}),"");
 assert.equal(api.r378WornLayer({kind:"torch"},"head",faces[0]).length,0);
}
verifyR378WornArt(source,assert);
console.log("PASS R378 fitted wearable layers, pose variants and shared preview");
