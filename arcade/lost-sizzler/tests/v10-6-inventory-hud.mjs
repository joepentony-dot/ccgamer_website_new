import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const source=fs.readFileSync(fileURLToPath(new URL('../js/v10-6-inventory-hud-fix.js',import.meta.url)),'utf8');
const coreSource=fs.readFileSync(fileURLToPath(new URL('../js/game-core.js',import.meta.url)),'utf8');

const classList={add(){},toggle(){}};
const target={innerHTML:'',dataset:{}};
const commands={classList,innerHTML:''};
const title={textContent:''},tag={textContent:''};
const head={querySelector(selector){return selector==='h3'?title:selector==='span'?tag:null}};
const dock={classList,querySelector(selector){return selector==='.shortcut-dock-head'?head:selector==='.command-grid'?commands:null}};
const controls={dataset:{},innerHTML:''};
const hubHead={textContent:''};
const keyHandlers=[];
const usedSlots=[];
const toasts=[];
let syncCalls=0;

const player={
  bronzeKeys:1,
  banishmentEssence:2,
  torchMs:0,
  inventorySlots:3,
  inventory:[
    {kind:'potion',name:'Restoration Potion',qty:2},
    {kind:'torch',name:'Flaming Torch',qty:1},
    {kind:'artefact',name:'Rare Artefact',qty:3}
  ]
};

const context={
  console,
  window:{CCGLostSizzlerV142ProceduralOverhaul:{essenceCost:()=>3}},
  mode:'playing',
  document:{
    body:{dataset:{runActive:'true'}},
    getElementById(id){return id==='item-shortcuts'?target:null},
    querySelector(selector){
      if(selector==='.shortcut-dock')return dock;
      if(selector==='#menu .keys-help')return controls;
      if(selector==='.hub-inventory-head b')return hubHead;
      return null;
    },
    querySelectorAll(){return[]},
    createElement(){throw new Error('quick keyring DOM is intentionally omitted from this focused unit test')}
  },
  C:{keyTarget:3},
  PGR:{
    inventoryKindCount(p,kind){return (p.inventory||[]).filter(item=>item.kind===kind).reduce((sum,item)=>sum+Math.max(1,Number(item.qty)||1),0)},
    inventoryCapacity(p){return p.inventorySlots},
    inventoryLabel(item){return item?.name||item?.kind||'EMPTY'}
  },
  p1:player,
  host:{objective:{type:'keys'},keysCollected:1,exitSigilCollected:true},
  itemIconSVG(kind){return `<i data-kind="${kind}"></i>`},
  useInventorySlot(_player,index){usedSlots.push(index)},
  showToast(titleText,text,tone){toasts.push({titleText,text,tone})},
  sync(){syncCalls++},
  addEventListener(type,handler,capture){if(type==='keydown')keyHandlers.push({handler,capture})},
  setInterval(){return 1}
};

vm.createContext(context);
vm.runInContext(source,context,{filename:'v10-6-inventory-hud-fix.js'});

assert.match(target.innerHTML,/CARRIED ITEMS/);
assert.match(target.innerHTML,/RESTORATION POTION/);
assert.match(target.innerHTML,/×2/,'potion quantity is visible in the tactical inventory');
assert.match(target.innerHTML,/primary-item-key">E<\/kbd>/,'potion keeps its dedicated E shortcut');
assert.match(target.innerHTML,/number-item-key[^>]*>1<\/kbd>/,'potion also shows its exact Quick Inventory slot number');
assert.match(target.innerHTML,/FLAMING TORCH/);
assert.match(target.innerHTML,/primary-item-key">Q<\/kbd>/);
assert.doesNotMatch(target.innerHTML,/TELEPORT SPELL/,'zero-count items must not clutter the live summary');
assert.doesNotMatch(target.innerHTML,/BANISHMENT FLASK/,'zero-count items must not clutter the live summary');
assert.match(target.innerHTML,/BRONZE KEY/);
assert.match(target.innerHTML,/BRONZE KEYS/);
assert.match(target.innerHTML,/primary-item-key">AUTO<\/kbd>/);
assert.match(target.innerHTML,/data-kind="bronze"/,'bronze key has a graphical icon');
assert.match(target.innerHTML,/EXIT SIGIL/);
assert.match(target.innerHTML,/BANISHMENT ESSENCE/);
assert.match(target.innerHTML,/2\/3/);
assert.equal(title.textContent,'KEYS & ITEMS');
assert.equal(tag.textContent,'LIVE');
assert.match(commands.innerHTML,/1–8/);
assert.match(commands.innerHTML,/QUICK SLOT/);
assert.match(controls.innerHTML,/E POTION/);
assert.match(controls.innerHTML,/Q TORCH/);
assert.match(controls.innerHTML,/1–8 QUICK SLOT/);
assert.doesNotMatch(controls.innerHTML,/PLAYER 2|2P ONLY|IJKL|R-CTRL/,'retired multiplayer controls must not return');
assert.equal(hubHead.textContent,'QUICK INVENTORY · KEYS 1-3');

assert.equal(keyHandlers.length,1,'one numbered Quick Inventory keyboard handler is installed');
const keydown=keyHandlers[0].handler;
const eventFor=code=>({code,repeat:false,ctrlKey:false,altKey:false,metaKey:false,shiftKey:false,target:{tagName:'BODY'},preventDefault(){this.prevented=true},stopImmediatePropagation(){this.stopped=true}});
const slot1=eventFor('Digit1');keydown(slot1);
assert.deepEqual(usedSlots,[0],'number 1 activates the exact first inventory slot');
assert.equal(slot1.prevented,true);
assert.equal(slot1.stopped,true);

const slot3=eventFor('Digit3');keydown(slot3);
assert.deepEqual(usedSlots,[0],'trade-only artefacts are not consumed by a number key');
assert.match(toasts.at(-1).text,/cannot be activated/i);

assert.match(source,/QUICK_USE=new Set\(\["potion","torch","teleport","banishment","mapReveal"\]\)/,'Cartographer\'s Eye must be a numbered quick-use item');
assert.match(coreSource,/\["potion","torch","teleport","banishment","mapReveal"\]\.includes\(it\.kind\)/,'TAB inventory must render USE for Cartographer\'s Eye');
player.inventory[2]={kind:'mapReveal',name:"Cartographer's Eye",qty:1};
const mapSlot=eventFor('Digit3');keydown(mapSlot);
assert.deepEqual(usedSlots,[0,2],"Cartographer's Eye must activate through its numbered Quick Inventory slot");
assert.equal(mapSlot.prevented,true);
assert.equal(mapSlot.stopped,true);

context.sync();
assert.match(target.innerHTML,/CARTOGRAPHER&#39;S EYE/,'live carried-items panel must show Cartographer\'s Eye');
assert.match(target.innerHTML,/number-item-key[^>]*>3<\/kbd>/,'Cartographer\'s Eye must show its exact numbered quick-slot key');
assert.equal(syncCalls,1,'the existing sync function remains intact');

// R219: expanded quick belt uses the same single keyboard owner.
player.inventorySlots=5;
const lockedSeven=eventFor('Digit7');keydown(lockedSeven);
assert.match(toasts.at(-1).text,/not unlocked/i);
assert.deepEqual(usedSlots,[0,2],'locked seventh slot cannot consume an item');
player.inventorySlots=8;
player.inventory=Array.from({length:8},(_,i)=>({kind:'potion',name:'Restoration Potion',qty:1}));
const seven=eventFor('Digit7');keydown(seven);
const eight=eventFor('Numpad8');keydown(eight);
assert.deepEqual(usedSlots,[0,2,6,7],'both expanded positions activate exact indexes');
assert.equal(seven.stopped,true);
assert.equal(eight.prevented,true);
const repeat=eventFor('Digit8');repeat.repeat=true;keydown(repeat);
const edit=eventFor('Digit8');edit.target={tagName:'INPUT'};keydown(edit);
context.mode='inventory';keydown(eventFor('Digit8'));context.mode='playing';
assert.deepEqual(usedSlots,[0,2,6,7],'repeat, form and modal input cannot consume extra items');
context.window.CCGLostSizzlerInventoryHudV106.render();
assert.equal(hubHead.textContent,'QUICK INVENTORY · KEYS 1-8');

console.log('Lost Sizzler live inventory and numbered Quick Inventory regression checks passed.');
