import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const core=fs.readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8");
const progressionSource=fs.readFileSync(new URL("../js/progression.js",import.meta.url),"utf8");

const cut=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start);assert.ok(start>=0&&end>start);return s.slice(start,end)};
const progression=cut(progressionSource,"  function magicSackTier(","  function compactInventory(");
const details=cut(core,"function itemInfoDetails(","function showItemInfo(");
const help=cut(core,"function itemHelp(","function itemIconSVG(");
const context={p1:null,PGR:{inventoryLabel:it=>it.kind,inventoryCapacity:()=>6},inventoryVisualKind:it=>it.kind,C:{stalker:{banishPromptDistance:8},player:{torchRadius:5,torchMs:30000,inventorySlots:12}}};
vm.createContext(context);
vm.runInContext(progression+"\n"+help+"\n"+details+"\nPGR.stackLimit=stackLimit;",context);
for(const [sacks,t,p,m] of [[0,5,10,2],[1,6,11,3],[2,7,12,4],[3,8,13,5],[-2,5,10,2],[99,8,13,5]]){
  context.p1={magicSacks:sacks,inventory:[{kind:"torch",qty:1},{kind:"potion",qty:2}]};
  const before=JSON.stringify(context.p1);
  const torch=context.itemInfoDetails(context.p1.inventory[0]),potion=context.itemInfoDetails(context.p1.inventory[1]);
  assert.ok(torch.why.includes("Current stack limit: "+t+" per slot."));
  assert.ok(torch.why.includes("Q is always Torch"));
  assert.ok(potion.why.includes("current stack limit is "+p+" per slot."));
  assert.ok(potion.why.includes("Press E"));
  const teleport=context.itemInfoDetails({kind:"teleport"}),map=context.itemInfoDetails({kind:"mapReveal"});
  assert.ok(teleport.why.includes("current stack limit is "+p+" per slot."));
  assert.ok(teleport.why.includes("outside sealed challenge rooms"));
  assert.ok(map.why.includes("current stack limit is "+m+" per slot."));
  assert.ok(map.why.includes("Use from TAB"));
  assert.equal(JSON.stringify(context.p1),before);
}
assert.equal(context.itemInfoDetails(null).kind,"empty");
assert.ok(context.itemHelp("magicSack").includes("potions, torches, Teleport Spells and Cartographer\x27s Eyes"));
assert.ok(!context.itemHelp("magicSack").includes("every stackable"));
assert.ok(context.itemHelp("potion").includes("one potion per stack"));
assert.ok(context.itemHelp("potion").includes("Base stack is 10"));
assert.ok(context.itemHelp("torch").includes("Base stack is 5"));
assert.ok(context.itemHelp("torch").includes("Found torches ignite automatically"));
assert.ok(context.itemHelp("teleport").includes("Up to 10 Warps")&&context.itemHelp("teleport").includes("maximum 13"));
assert.ok(context.itemInfoDetails({kind:"banishment"}).why.includes("flashing B prompt"));
assert.ok(context.itemInfoDetails({kind:"artefact"}).why.includes("Score cannot buy it"));
// Both entry routes must describe the actual starting/max slots and base stacks.
const configWindow={};
vm.runInNewContext(fs.readFileSync(new URL("../js/config.js",import.meta.url),"utf8"),{window:configWindow});
const {startingInventorySlots,inventorySlots}=configWindow.CCG_CONFIG.player;
const noSacks={magicSacks:0};
const basePotion=context.PGR.stackLimit({kind:"potion"},noSacks);
const baseWarp=context.PGR.stackLimit({kind:"teleport"},noSacks);
const baseTorch=context.PGR.stackLimit({kind:"torch"},noSacks);
for(const route of ["../index.html","../../c64-dungeon-carnage/index.html"]){
  const html=fs.readFileSync(new URL(route,import.meta.url),"utf8");
  assert.ok(html.includes(`<strong>${startingInventorySlots}–${inventorySlots} SLOTS</strong>`),route+" slot card follows canonical capacity");
  assert.ok(html.includes(`Base stack limits: ${basePotion} Restoration Potions, ${baseWarp} Warp/Teleport Spells and ${baseTorch} stored torches.`),route+" fallback guidance follows canonical base limits");
  assert.doesNotMatch(html,/Torches stack to one and Potions to three/);
}
console.log("PASS R196 live inventory help follows canonical Magic Sack stack limits");
