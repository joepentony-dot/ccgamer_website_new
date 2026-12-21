import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {createHash} from "node:crypto";
import {createRequire} from "node:module";
import {blobSha} from "./patch-game-renderer.mjs";
import {outfitFromPlayer,actorState,GEAR_NAMES,SLOTS,renderFrame,frameKey} from "./player-frame-art.mjs";
import {createPlayerFrameRuntime} from "./player-frame-runtime.mjs";
const {createCanvas}=createRequire(import.meta.url)("@napi-rs/canvas");
const base="arcade/lost-sizzler/js",root=process.argv[2],staged=process.argv[3],read=(dir,name)=>fs.readFileSync(path.join(dir,base,name),"utf8");
const source=Object.fromEntries(Object.entries({"config.js":"a7320d81817b56468aa970cf48025bcc1d7d9a0b","progression.js":"e642c31ac7099c8316ea0c465d9d6d24bb26c88e","game-local-runtime.js":"3276f8944cffe4b3cf1059f29f8900d1b9d6bdac","v10-42-r80-wearable-equipment.js":"015fb4c2863c6c05dc195dac80dbaafee483bfd1"}).map(([name,sha])=>{const s=read(root,name);assert.equal(blobSha(s),sha,name+" must match exact source");return[name,s]}));
function setup(wearable){
  const notices=[],document={body:{dataset:{}},querySelector:()=>({}),getElementById:()=>null};
  const window={};const context=vm.createContext({window,document,console,run:{floor:5,alert:0},S:{sfx(){}},showToast:(...args)=>notices.push(args),sync(){},renderInventoryPanel(){},renderLoadout(){},localStorage:{getItem:()=>null,setItem(){}}});
  vm.runInContext(source["config.js"],context);
  vm.runInContext(source["progression.js"],context);
  context.C=window.CCG_CONFIG;context.PGR=window.CCGProgression;
  vm.runInContext(wearable,context);
  const local=source["game-local-runtime.js"];
  // Actual auto-ignite and reserve utility functions. Only unrelated DOM/audio/network functions are faked.
  const a=local.indexOf("function r297IgniteCollectedTorch("),b=local.indexOf("function floorItemNeedsSlot(",a);
  const c=local.indexOf("function useUtility("),end=local.indexOf("\n",c),l=local.indexOf("function applyLoot("),m=local.indexOf("function pickupXP(",l);
  assert.ok(a>=0&&b>a&&c>=0&&end>c&&l>=0&&m>l);
  vm.runInContext(local.slice(a,b)+"\n"+local.slice(c,end)+"\n"+local.slice(l,m),context);
  return {context,gear:window.CCGLostSizzlerV142R80WearableEquipment,PGR:window.CCGProgression,notices,C:window.CCG_CONFIG};
}
const original=setup(source["v10-42-r80-wearable-equipment.js"]),patched=setup(read(staged,"v10-42-r80-wearable-equipment.js"));
const {gear,PGR,context,C}=patched,rarity=PGR.RARITY,tier=["COMMON","RARE","SUPERIOR","ENCHANTED","LEGENDARY"];
const make=(slot,i)=>({kind:"wearable",slot,rarity:rarity[i],name:GEAR_NAMES[slot][i].startsWith(tier[i]+" ")?GEAR_NAMES[slot][i]:tier[i]+" "+GEAR_NAMES[slot][i],...gear.effectValues(slot,rarity[i])});
assert.equal(original.gear.gearArt(make("feet",2)).id,"feet-1","actual old code must reproduce shorter match");
assert.equal(gear.gearArt(make("feet",2)).id,"feet-2");
for(const slot of SLOTS)for(let i=0;i<5;i++){
  const item=make(slot,i),wanted=slot+"-"+i;
  assert.equal(gear.gearArt(item).id,wanted);
  assert.equal(gear.gearArt({...item,name:GEAR_NAMES[slot][i]}).id,wanted);
  assert.equal(gear.gearArt({...item,slot:undefined}).id,wanted,"legacy inferred slots");
  assert.ok(gear.gearSVG(item).includes('data-gear-art="'+wanted+'"'));
  assert.equal(outfitFromPlayer({wearables:{[slot]:item}})[slot],i);
}
const runtime=createPlayerFrameRuntime({createCanvas:()=>createCanvas(64,64),schedule:null});
const cv=createCanvas(90,90),ctx=cv.getContext("2d"),pose={state:"idle",frame:0};
const p={id:"P1",name:"Tester",x:2,y:2,rx:2,ry:2,inventory:[],inventorySlots:5,inventoryCapacityVersion:2,magicSacks:0,wearables:{},health:8,maxHealth:8,mana:20,maxMana:240,armor:0,dir:{x:1,y:0},scavenger:0,moveMultiplier:1,torchMs:0,firearmUnlocked:false,meleeWeapon:{id:"archive-sword"}};
const draw=player=>{ctx.clearRect(0,0,90,90);const before=JSON.stringify(player);const result=runtime.draw(ctx,player,{cx:45,cy:45,tile:42,pose,now:20000,still:true});assert.ok(result);assert.equal(JSON.stringify(player),before);return{key:result.key,pixels:createHash("sha256").update(ctx.getImageData(0,0,90,90).data).digest("hex")}};
const baseline=draw(p);let prev=baseline,transitions=0;
context.applyLoot({kind:"armour",amount:2},p);assert.equal(p.armor,2);
const ordinary=draw(p);assert.notEqual(ordinary.pixels,baseline.pixels);
assert.equal(ordinary.key.split("|").at(-1),"1");
p.armor=0;assert.equal(draw(p).pixels,baseline.pixels);transitions+=2;
for(const slot of SLOTS){
  const item=make(slot,2);assert.equal(PGR.inventoryAdd(p,item),true);
  const index=p.inventory.findIndex(r=>r.name===item.name);assert.ok(index>=0);
  assert.equal(draw(p).pixels,prev.pixels,"carried not worn");
  assert.equal(gear.equipWearable(p,index),true);
  assert.equal(p.inventory.some(r=>r.name===item.name),false);assert.equal(outfitFromPlayer(p)[slot],2);
  const now=draw(p);assert.notEqual(now.pixels,prev.pixels,"actual equipment changed sprite");prev=now;transitions++;
}
const equipped=prev;assert.ok(PGR.wearableTorchBonus(p)>0);
const size=p.inventory.length,expected=C.player.torchMs+PGR.wearableTorchBonus(p);context.r297IgniteCollectedTorch(p);
assert.equal(p.torchMs,expected);assert.equal(p.inventory.length,size);const lit=draw(p);assert.notEqual(lit.pixels,equipped.pixels);transitions++;
context.r297IgniteCollectedTorch(p);assert.equal(p.torchMs,expected*2);assert.equal(draw(p).pixels,lit.pixels,"same lit sprite, extended timer only");
p.torchMs=0;assert.equal(draw(p).pixels,equipped.pixels);transitions++;
assert.equal(PGR.inventoryAdd(p,{kind:"torch",name:"Flaming Torch",qty:1}),true);
assert.equal(draw(p).pixels,equipped.pixels,"carried torch not drawn before ignition");
context.useUtility(p);assert.equal(p.torchMs,expected);assert.equal(PGR.inventoryKindCount(p,"torch"),0);assert.equal(draw(p).pixels,lit.pixels);transitions++;
const checkpoint=PGR.makeCheckpoint({floor:5},p,null,100,"solo");
const restored=JSON.parse(JSON.stringify(checkpoint.player));
assert.equal(draw(restored).pixels,lit.pixels,"actual checkpoint serialization retains fitted gear and torch");
p.armor=0;assert.equal(draw(p).pixels,lit.pixels,"durability is not clothing");
const beforeRemove=draw(p);assert.equal(gear.unequipWearable(p,"feet"),true);assert.equal(outfitFromPlayer(p).feet,-1);const removed=draw(p);assert.notEqual(removed.pixels,beforeRemove.pixels);transitions++;
const recovered=p.inventory.findIndex(x=>x.name===make("feet",2).name);assert.ok(recovered>=0);assert.equal(gear.equipWearable(p,recovered),true);assert.equal(draw(p).pixels,beforeRemove.pixels);transitions++;
// Fill the backpack using the actual progression owner; rejected removal must not alter accepted fitted gear.
for(let i=0;i<5;i++)assert.equal(PGR.inventoryAdd(p,{kind:"wearable",slot:"head",name:"Spare "+i,rarity:"COMMON",qty:1}),true);
assert.equal(gear.unequipWearable(p,"body"),false);assert.equal(draw(p).pixels,beforeRemove.pixels);
assert.equal(runtime.diagnostics().failures,0);
console.log(JSON.stringify({gearIdentities:25,iconVariantChecks:100,oldVaultRunnerBoots:"feet-1",corrected:"feet-2",actualEquipTorchAndUnequipTransitions:transitions,ordinaryArmourPickup:true,carriedVsWorn:true,autoTorchAndReservedUse:true,realCheckpointSerialization:true,fullInventoryRejectionPreserved:true,scope:"actual source owners with isolated DOM/audio/network harness + native Skia canvas; not a browser campaign"},null,2));
