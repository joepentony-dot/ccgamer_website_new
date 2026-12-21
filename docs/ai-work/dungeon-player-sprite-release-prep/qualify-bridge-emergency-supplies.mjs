import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {blobSha} from './patch-game-renderer.mjs';
import {patchBridgeEmergencySupplies} from './prepare-bridge-emergency-supplies.mjs';
const [input,stage]=process.argv.slice(2);
const read=(dir,n)=>fs.readFileSync(path.join(dir,n),'utf8');
const old=read(input,'game-play.js'),next=read(stage,'game-play.js'),local=read(input,'game-local-runtime.js'),evolve=read(input,'v10-42-r47-firearm-evolution.js');
assert.equal(blobSha(evolve),'c9c46f26c343c6e06c9e9aba62b481626f88cb35');
assert.equal(next,patchBridgeEmergencySupplies(old));
function slice(s,start,end){const a=s.indexOf('function '+start+'('),b=s.indexOf('function '+end+'(',a+1);assert(a>=0&&b>a);return s.slice(a,b)}
function fixture(source,count,weapon=false,ammo=0){
 const box={console,performance,queueMicrotask(){},addEventListener(){},dispatchEvent(){},CustomEvent:class{},document:{body:{dataset:{}},addEventListener(){}},localStorage:{getItem(){return null},setItem(){}},renderInventoryPanel(){},showToast(){},ring(){},burst(){},floatPickupText(){},sync(){},updateQuests(){},awardXP(p,x){p.xp=(p.xp||0)+x},S:{sfx(){}},P:{gold:'gold',cyan:'cyan',white:'white'},stats:{weapons:0},p2:null};
 box.window=box;const ctx=vm.createContext(box);
 for(const n of ['config.js','progression.js','world.js'])vm.runInContext(read(input,n),ctx,{filename:n});
 vm.runInContext(read(stage,'systems.js'),ctx);
 const C=box.CCG_CONFIG,W=box.CCGWorld,SYS=box.CCGSystems,PGR=box.CCGProgression;
 const run=PGR.makeRun({seed:'bridge-test'});run.floor=7;
 const map=Array.from({length:C.worldHeight},()=>Array(C.worldWidth).fill(1));
 for(let x=2;x<=8;x++)map[3][x]=0;
 const p={id:'P1',x:2,y:3,health:10,maxMana:100,mana:ammo,firearmUnlocked:weapon,weapon:weapon?{id:'pulse',evolutionTier:1}:null,weaponEvolutionTier:weapon?1:0,inventory:[]};
 const bridge={collapsed:true,bridgeTiles:[{x:8,y:3}],pitTiles:[],switchPos:{x:7,y:3}};
 const host={items:[],doors:[],enemies:[],blockingDecor:[],weightBridge:bridge,spiderNest:{corridorCells:Array.from({length:4-count},(_,i)=>({x:3+i,y:3}))},switches:[{x:7,y:3,active:true}],revision:0};
 // Keep switch cell reserved even when traversable; last bridge tile impassable.
 Object.assign(box,{C,W,SYS,PGR,run,host,world:{map,rooms:[{id:0,x:1,y:1,w:9,h:4,depth:1}]},p1:p,localPlayers:()=>[p],findLocal:id=>id===p.id?p:null});
 vm.runInContext(slice(local,'bridgeThiefRecoveryCells','recoverBridgeThiefStash')+slice(local,'resolvedPickupWeapon','storeConsumable')+slice(local,'equipWeapon','applyLoot')+slice(local,'pickupXP','usePotion')+slice(source,'ensureBridgeSwitchAmmo','restoreWeightBridgeAfterRespawn'),ctx);
 vm.runInContext(evolve,ctx);box.CCGLostSizzlerV142R47FirearmEvolution.install();
 return {box,p,host,bridge,SYS};
}
{
 const {box,p,host,bridge}=fixture(old,0);box.ensureBridgeSwitchAmmo(p,bridge);assert.equal(host.items.length,2);assert(host.items.every(i=>i.x===p.x&&i.y===p.y));console.log('RED: old zero-safe-cell fallback stacks both supplies on player');
}
let cases=0;
for(const [count,w,a] of [[0,false,0],[1,false,0],[2,false,0],[0,true,0],[0,false,20],[2,true,20],[2,true,0],[2,false,20]]){
 const {box,p,host,bridge,SYS}=fixture(next,count,w,a);
 const needs=Number(!w)+Number(a===0);
 const avail=box.bridgeThiefRecoveryCells(p,{...bridge,thiefRecoveryOrigin:bridge.switchPos}).filter(q=>q.x!==7||q.y!==3);
 assert.equal(avail.length,count);
 const result=box.ensureBridgeSwitchAmmo(p,bridge);
 assert.equal(result,needs>0);
 assert.equal(host.items.length,Math.min(avail.length,needs));
 assert.equal(new Set(host.items.map(i=>i.x+','+i.y)).size,host.items.length);
 for(const i of host.items){assert(i.id.startsWith('bridge-emergency-'+i.kind+'-'));assert(!SYS.lootForbiddenCells(host,bridge).has(i.x+','+i.y));assert(i.x!==p.x||i.y!==p.y)}
 // Collect remaining real floor supplies using same actual pickup owner.
 for(const item of host.items)box.onCollected({item,collector:p.id});
 assert.equal(p.firearmUnlocked,true);assert(p.weapon);assert(p.mana>0);
 assert.equal(p.xp||0,(!w?5:0)+(a===0?3:0));
 assert.equal(host.revision,needs?1:0);
 cases++;
}
console.log('GREEN:',cases,'native bridge scenarios; actual recovery, shared footprint, pickup owner and firearm evolution; side effects stubbed');
