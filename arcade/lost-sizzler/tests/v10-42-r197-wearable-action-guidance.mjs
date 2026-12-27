import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const source=fs.readFileSync(new URL("../js/v10-42-r80-wearable-equipment.js",import.meta.url),"utf8");

const cut=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start);return s.slice(start,end)};
const effects=cut(source,"  function r345GearIcon(","  function makeWearable(");
const selection=cut(source,"  function wearableSlot(","  function equipBestForSlot(");
const comparison=cut(source,"  function wearableComparison(","  if(typeof itemInfoDetails");
const render=cut(source,"  function equipmentPractice(","  if(typeof renderInventoryPanel");
const core=fs.readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8");
const practiceGuard=cut(core,"function r493EquipmentPracticeStatus(","function noteTrainingGear(")+cut(core,"function r492TrainingHudMode(","function sync(");
const events=[],buttons=[];
const strip={innerHTML:"",querySelectorAll:()=>[]},board={insertAdjacentElement(){}};
const loadout={querySelector:s=>s===".r71-equipment-board"?board:s==="#r80-wearable-strip"?strip:null};
const actions={querySelector:()=>null,prepend:b=>buttons.push(b)};
const slotNode={querySelector:s=>s===".slot-actions"?actions:null};
const player={wearables:{head:{kind:"wearable",slot:"head",name:"RARE HELM",gearTier:"RARE",armourBonus:1},body:null,hands:null,feet:null,trinket:null},inventory:[{kind:"wearable",slot:"head",name:'ENCHANTED <VISOR> & "RUNE"',gearTier:"ENCHANTED",armourBonus:3,sightBonus:1},{kind:"wearable",slot:"feet",name:"ENCHANTED BOOTS",gearTier:"ENCHANTED",armourBonus:3,moveFactor:.95}]};
const escHtml=s=>String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const context={run:{tutorialSandbox:false},host:{},world:{},SLOT_ORDER:["head","body","hands","feet","trinket"],SLOT_LABELS:{head:"HEAD",body:"BODY",hands:"HANDS",feet:"FEET",trinket:"TRINKET"},gearTierFor:()=>({name:"COMMON"}),wearables:p=>p.wearables,currentPlayer:()=>player,escHtml,document:{getElementById:id=>id==="inventory-loadout"?loadout:id==="inventory-list"?{querySelectorAll:()=>[slotNode,slotNode]}:null,createElement:()=>({dataset:{},setAttribute(k,v){this[k]=v},addEventListener(k,v){events.push([k,v])}})},equipBestForSlot(){},equipWearable(){},unequipWearable(){}};
vm.createContext(context);vm.runInContext([effects,selection,comparison,practiceGuard,render].join("\n"),context);
const before=JSON.stringify(player);
const head=context.wearableActionDescription(player,player.inventory[0]),feet=context.wearableActionDescription(player,player.inventory[1]);
for(const needle of ["HEAD SLOT","CURRENT: RARE HELM","ARMOUR CAP +1","NEW: ENCHANTED","ARMOUR CAP +3","+1 SIGHT","ACTION: UPGRADE"])assert.ok(head.includes(needle));
for(const needle of ["FEET SLOT","CURRENT: EMPTY","5% FASTER MOVEMENT","ACTION: EQUIP"])assert.ok(feet.includes(needle));
assert.equal(context.wearableActionDescription(player,{kind:"wearable",name:"UNKNOWN"}),"Equipment slot unavailable — inspect this item");
context.renderLoadout();context.decorateInventory();
assert.ok(strip.innerHTML.includes("SWAP BEST"));
assert.ok(strip.innerHTML.includes("EQUIP BEST"));
assert.ok(strip.innerHTML.includes(escHtml(head)));
assert.ok(strip.innerHTML.includes(escHtml(feet)));
assert.ok(!strip.innerHTML.includes("<VISOR>"));
assert.equal(buttons.length,2);
assert.equal(buttons[0].textContent,"UPGRADE");
assert.equal(buttons[1].textContent,"EQUIP");
assert.equal(buttons[0].title,head);
assert.ok(buttons[0]["aria-label"].includes(head));
assert.equal(buttons[1].title,feet);
assert.ok(buttons[1]["aria-label"].includes(feet));
assert.equal(events.length,2);
assert.equal(JSON.stringify(player),before);
assert.equal(context.bestCarriedForSlot(player,"head").index,0);
assert.equal(context.bestCarriedForSlot(player,"feet").index,1);
console.log("PASS R197 equipment action comparison and accessible candidate details");

// Exercise the real guarded helper and actual loadout renderer with stale campaign
// metadata, then an authored practice lesson, including the guided weaker garment.
player.inventory.push(
  {kind:"wearable",slot:"body",name:"Rare Scavenger Jacket",gearTier:"RARE",armourBonus:1,trainingGearId:"rare-body"},
  {kind:"wearable",slot:"body",name:"Superior Archive Cuirass",gearTier:"SUPERIOR",armourBonus:3,trainingGearId:"superior-body"}
);
context.run={tutorialSandbox:true,trainingChamber:"equipment-basics"};
context.host={trainingFixture:{id:"equipment-basics",gearStage:0}};
context.world={r413Training:false};
assert.equal(context.equipmentPractice(),null);
context.renderLoadout();
assert.ok(!strip.innerHTML.includes("EQUIP JACKET"));
assert.ok(strip.innerHTML.includes("Superior Archive Cuirass"));
context.world={r413Training:true};
assert.equal(context.equipmentPractice().completed,0);
context.renderLoadout();
assert.ok(strip.innerHTML.includes("EQUIP JACKET"));
assert.ok(strip.innerHTML.includes("Rare Scavenger Jacket"));
assert.equal(context.guidedBodyCandidate(player,context.equipmentPractice()).index,2);
context.host.trainingFixture.gearStage=1;
player.wearables.body=player.inventory[2];
context.renderLoadout();
assert.ok(strip.innerHTML.includes("SWAP TO CUIRASS"));
assert.equal(context.guidedBodyCandidate(player,context.equipmentPractice()).index,3);
context.host.trainingFixture.gearStage=2;
player.wearables.body=player.inventory[3];
context.renderLoadout();
assert.ok(strip.innerHTML.includes('data-r80-unequip="body"'));
assert.ok(!strip.innerHTML.includes('data-r80-equip-slot="body"'));
assert.equal(context.equipmentPractice().completed,2);
console.log("PASS R493 authored lesson loadout guidance and stale campaign metadata isolation");


function verifyPixelEquipmentArt(source,assert){
 const start=source.indexOf("  function r345GearIcon("),end=source.indexOf("  function makeWearable(",start),s2=source.indexOf("  function wearableSlot("),e2=source.indexOf("  function equipBestForSlot(",s2);
 const slots=["head","body","hands","feet","trinket"],rarities=["COMMON","UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"];
 const api=new Function("SLOT_ORDER",source.slice(start,end)+source.slice(s2,e2)+";return {r376GearArt,r376GearSVG,r376PaintGear,r345GearIcon}") (slots);
 const signatures=new Set(),silhouettes=new Set();
 for(const slot of slots)for(let i=0;i<rarities.length;i++){
   const item={kind:"wearable",slot,rarity:rarities[i]},before=JSON.stringify(item),spec=api.r376GearArt(item);
   assert.equal(spec.id,slot+"-"+i);assert.ok(spec.runs.length>=10);assert.equal(api.r376GearArt({...item}),spec);
   assert.ok(spec.runs.every(p=>p.x>=0&&p.y>=0&&p.x+p.w<=12&&p.y<12&&/^#[0-9a-f]{6}$/i.test(p.col)));
   signatures.add(JSON.stringify(spec.runs));silhouettes.add(JSON.stringify(spec.runs.map(({x,y,w})=>({x,y,w}))));
   const svg=api.r376GearSVG(item);assert.ok(svg.includes('data-gear-art="'+spec.id+'"'));assert.ok(svg.includes('shape-rendering="crispEdges"'));assert.equal(api.r345GearIcon(slot,item),svg);
   const painted=[];let depth=0;const ctx={save(){depth++},restore(){depth--},fillRect(x,y,w,h){painted.push({x,y,w,h,col:this.fillStyle})}};
   assert.ok(api.r376PaintGear(ctx,item,30));assert.equal(depth,0);assert.equal(painted.length,spec.runs.length);assert.equal(JSON.stringify(item),before);
 }
 assert.equal(signatures.size,25);assert.equal(silhouettes.size,25);assert.equal(api.r376GearSVG({kind:"torch",slot:"head"}),"");assert.equal(api.r376GearSVG({kind:"wearable",slot:"__proto__"}),"");assert.ok(!api.r345GearIcon("head").includes("data-gear-art"));
}
verifyPixelEquipmentArt(source,assert);
console.log("PASS R376 individual wearable pixel artwork and shared SVG/canvas geometry");
