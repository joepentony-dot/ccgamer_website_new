import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {createControllerActionRuntime} from './controller-action-runtime.mjs';
import {createGameplayDispatch} from './controller-gameplay-dispatch.mjs';
import {createExternalPort} from './controller-r219-external-port.mjs';
import {createKeyboardPort,createMovementWatchdogPort,createKeyboardShortcuts} from './controller-r219-keyboard-port.mjs';
const pad=(pressed=false)=>({index:0,id:'standard fixture',mapping:'standard',connected:true,axes:[0,0],buttons:Array.from({length:17},(_,i)=>({pressed:i===0&&pressed,value:i===0&&pressed?1:0}))});
function fixture(shortcuts=null,actions={}){
 const runtime=createControllerActionRuntime(),input=new Set(),attacks=[],deferred=[],held=new WeakMap();let mode='playing';let p1={dir:{x:0,y:1}},p2={dir:{x:1,y:0}};
 // Actual game-play.js R219 d1/d2 direction predicates.
 function d1(){const l=input.has("ArrowLeft")||input.has("KeyA"),r=input.has("ArrowRight")||input.has("KeyD"),u=input.has("ArrowUp")||input.has("KeyW"),d=input.has("ArrowDown")||input.has("KeyS");const x=(r?1:0)-(l?1:0),y=(d?1:0)-(u?1:0);return x||y?{x,y}:null}
 function d2(){const l=input.has("KeyJ"),r=input.has("KeyL"),u=input.has("KeyI"),d=input.has("KeyK");const x=(r?1:0)-(l?1:0),y=(d?1:0)-(u?1:0);return x||y?{x,y}:null}
 const isPlaying=()=>mode==='playing',direction=s=>s?d2():d1();
 const dispatch=createGameplayDispatch({runtime,input,mode:()=>mode,player:s=>s?p2:p1,direction,setAttackHeldInput:(p,value)=>held.set(p,value),queueAttack:(p,d)=>attacks.push([p,d]),actions});
 const externalPort=createExternalPort({runtime,dispatch,isPlaying}),keyboard=createKeyboardPort({externalPort,dispatch,isPlaying,defer:fn=>deferred.push(fn),shortcuts}),watchdog=createMovementWatchdogPort({runtime,input,isPlaying,direction});
 function reset(options){dispatch.clear();externalPort.reset();keyboard.reset(options);}
 return {runtime,input,keyboard,watchdog,externalPort,dispatch,attacks,held:()=>Boolean(held.get(p1)),down:(code,extra={})=>keyboard.down({code,isTrusted:true,repeat:false,...extra}),up:code=>keyboard.up({code}),flush:()=>{for(const fn of deferred.splice(0))fn()},reset,mode:m=>mode=m,pad:pressed=>dispatch.apply(runtime.sample([pad(pressed)],{context:mode})),d1,d2};
}
test('trusted initial FIRE queues one attack, arms only after deferred callback',()=>{const f=fixture();assert(f.down('Space').fresh);assert.equal(f.attacks.length,1);assert.equal(f.held(),false);f.flush();assert(f.held());f.down('Space',{repeat:true});assert.equal(f.attacks.length,1);f.up('Space');assert(!f.held());});
test('quick keyboard release retains queued single attack but not held attack',()=>{const f=fixture();f.down('Space');f.up('Space');f.flush();assert.equal(f.attacks.length,1);assert(!f.held());assert(!f.input.has('Space'));});
test('synthetic keyboard pulse and repeat retain initial cadence',()=>{const f=fixture();f.down('Space',{isTrusted:false});f.flush();assert(!f.held());assert.equal(f.attacks.length,1);f.down('Space',{isTrusted:false,repeat:true});assert(f.held());assert.equal(f.attacks.length,1);});
test('touch joins a synthetic keyboard pulse without duplicate attack',()=>{const f=fixture();f.down('Space',{isTrusted:false});f.externalPort.replaceExternal('touch:1',['Space']);assert(f.held());f.up('Space');assert(f.held());assert.equal(f.attacks.length,1);f.externalPort.releaseExternal('touch:1');assert(!f.held());});
test('pad joins keyboard pulse without duplicate attack and remains armed after keyup',()=>{const f=fixture();f.pad(false);f.down('Space',{isTrusted:false});f.pad(true);assert(f.held());f.up('Space');assert(f.held());assert.equal(f.attacks.length,1);f.pad(false);assert(!f.held());});
test('keyboard enters alongside pad hold without cancelling or queuing a second shot',()=>{const f=fixture();f.pad(false);f.pad(true);f.down('Space');f.flush();f.pad(false);assert(f.held());assert.equal(f.attacks.length,1);f.up('Space');assert(!f.held());});
test('reset invalidates pending callback, blocks held key until released',()=>{const f=fixture();f.down('Space');f.reset();f.flush();assert(!f.held());assert(!f.down('Space',{repeat:true}).accepted);assert(!f.down('Space').accepted);f.up('Space');assert(f.down('Space').fresh);assert.equal(f.attacks.length,2);});
test('focus loss reset permits new physical press but rejects repeat',()=>{const f=fixture();f.down('KeyD');f.reset({requireRelease:false});assert(!f.down('KeyD',{repeat:true}).accepted);assert(f.down('KeyD').fresh);assert.deepEqual(f.d1(),{x:1,y:0});});
test('menu blocks fresh gameplay input; late release cannot clear capture',()=>{const f=fixture();f.down('KeyD');f.reset();f.mode('inventory');assert(!f.down('KeyW').accepted);f.up('KeyD');assert.equal(f.input.size,0);});
test('movement repeat does not produce fresh double-tap gesture',()=>{const f=fixture();assert(f.down('KeyW').fresh);assert(!f.down('KeyW',{repeat:true}).fresh);f.up('KeyW');assert(f.down('KeyW').fresh);assert(!f.down('Tab').handled);});
test('keyboard aliases and touch direction ownership release independently',()=>{const f=fixture();f.down('KeyW');f.down('ArrowUp');f.externalPort.replaceExternal('touch:3',['KeyW']);f.up('KeyW');f.up('ArrowUp');assert.deepEqual(f.d1(),{x:0,y:-1});f.externalPort.releaseExternal('touch:3');assert.equal(f.d1(),null);});
test('watchdog restores only managed, currently broker-owned movement',()=>{const f=fixture();f.down('KeyW');f.down('Space');f.input.delete('KeyW');f.input.delete('Space');assert.equal(f.watchdog.reassert(),1);assert(f.input.has('KeyW'));assert(!f.input.has('Space'));f.reset();assert.equal(f.watchdog.reassert(),0);});
test('watchdog derives combined direction and stops for opposing inputs',()=>{const f=fixture();f.down('KeyW');f.externalPort.replaceExternal('touch:1',['KeyD']);assert.deepEqual(f.watchdog.intent(0),{code:'broker:1,-1',dir:{x:1,y:-1}});f.down('KeyS');f.down('KeyA');assert.equal(f.watchdog.intent(0),null);});
test('watchdog ignores unrelated raw input and is inactive in menus',()=>{const f=fixture();f.input.add('KeyD');assert.equal(f.watchdog.intent(0),null);f.down('KeyI');assert.deepEqual(f.watchdog.intent(1),{code:'broker:0,-1',dir:{x:0,y:-1}});f.mode('paused');assert.equal(f.watchdog.intent(1),null);assert.equal(f.watchdog.reassert(),0);});
test('stale deferred keyboard callback cannot arm a later synthetic attack',()=>{const f=fixture();f.down('Space');f.up('Space');f.down('Space',{isTrusted:false});f.flush();assert.equal(f.attacks.length,2);assert(!f.held());});
test('trusted keyboard release before callback leaves newly joined touch FIRE active',()=>{const f=fixture();f.down('Space');f.externalPort.replaceExternal('touch:7',['Space']);f.up('Space');f.flush();assert(f.held());assert.equal(f.attacks.length,1);f.externalPort.releaseExternal('touch:7');assert(!f.held());});

test('solo extra shortcuts validate and persist independently of controller and campaign data',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,v)},s=createKeyboardShortcuts(storage);
 assert.equal(s.set('Move up','KeyG').ok,false);assert.equal(s.set('Move up','KeyN').persisted,true);
 assert.equal(s.set('Fire','KeyN').ok,false);assert.equal(s.set('Fire','KeyW').ok,false);assert.equal(s.set('unknown','KeyH').ok,false);
 assert.equal(s.set('Fire','KeyH').ok,true);assert.equal(createKeyboardShortcuts(storage).resolve('KeyH'),'Space');
 assert.equal(data.size,1);assert.equal(s.clear().persisted,true);assert.equal(createKeyboardShortcuts(storage).resolve('KeyH'),null);
 data.set('ccg-dungeon-keyboard-shortcuts-v1',JSON.stringify({version:1,bindings:{Fire:'KeyW'}}));assert.equal(createKeyboardShortcuts(storage).resolve('KeyW'),null);
 data.set('ccg-dungeon-keyboard-shortcuts-v1',JSON.stringify({version:1,bindings:{Fire:'KeyG'}}));assert.equal(createKeyboardShortcuts(storage).resolve('KeyG'),null);
});
test('configured aliases share physical-source ownership and release independently from default keyboard and touch',()=>{
 const s=createKeyboardShortcuts();s.set('Move up','KeyN');s.set('Fire','KeyH');const f=fixture(s);
 assert.equal(f.down('KeyN').movementCode,'KeyW');f.down('KeyW');f.up('KeyN');assert.equal(f.input.has('KeyW'),true);f.up('KeyW');assert.equal(f.input.has('KeyW'),false);
 f.down('KeyH');f.down('Space');assert.equal(f.attacks.length,1);f.up('KeyH');assert.equal(f.input.has('Space'),true);f.up('Space');f.flush();assert.equal(f.held(),false);
 f.down('KeyN');f.reset();assert.equal(f.down('KeyN').accepted,false);f.up('KeyN');assert.equal(f.down('KeyN').accepted,true);f.up('KeyN');
});
test('extra action key invokes the real dispatcher once per physical press and never in a modal',()=>{
 const s=createKeyboardShortcuts();s.set('Dash','KeyH');let dash=0;const f=fixture(s,{dash:()=>dash++});
 assert.equal(f.down('KeyH').accepted,true);f.down('KeyH',{repeat:true});assert.equal(dash,1);
 f.up('KeyH');f.down('KeyH');assert.equal(dash,2);f.up('KeyH');f.mode('paused');assert.equal(f.down('KeyH').accepted,false);assert.equal(dash,2);
});

// Reject future direct key-code owners colliding with the advertised extras.
test('extra keys are unclaimed by the shipped game modules',()=>{
 const s=createKeyboardShortcuts(),dir=new URL('../../js/',import.meta.url);
 for(const code of s.keys){
  const claim=new RegExp('\\b'+code+'\\b');
  for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.js')&&n!=='v10-42-controller-runtime-bundle.js')){
   assert.equal(claim.test(fs.readFileSync(new URL(name,dir),'utf8')),false,code+' already claimed in '+name);
  }
 }
 assert.equal(s.keys.includes('KeyG'),false);
 assert.match(fs.readFileSync(new URL('v10-41-gambler-devroom.js',dir),'utf8'),/event\.code==="KeyG"/);
});
