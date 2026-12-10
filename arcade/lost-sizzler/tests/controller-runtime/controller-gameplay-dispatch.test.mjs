import test from 'node:test';import assert from 'node:assert/strict';
import {createControllerActionRuntime} from './controller-action-runtime.mjs';
import {createGameplayDispatch} from './controller-gameplay-dispatch.mjs';
const pad=(index=0,pressed=[],axes=[0,0])=>({index,id:`pad${index}`,mapping:'standard',connected:true,axes,buttons:Array.from({length:16},(_,i)=>({pressed:pressed.includes(i),value:pressed.includes(i)?1:0}))});
function fixture(){
 const input=new Set(),runtime=createControllerActionRuntime(),events=[];
 let current='playing',p1={id:'P1',dir:{x:1,y:0}},p2={id:'P2',dir:{x:0,y:1}};
 // Exact direction and held-attack functions from game-play.js R216
 // blob d0fd4daa43c5ba5ba54b625df349c8fc3e4279c0.
 function d1(){const l=input.has("ArrowLeft")||input.has("KeyA"),r=input.has("ArrowRight")||input.has("KeyD"),u=input.has("ArrowUp")||input.has("KeyW"),d=input.has("ArrowDown")||input.has("KeyS");const x=(r?1:0)-(l?1:0),y=(d?1:0)-(u?1:0);return x||y?{x,y}:null}
 function d2(){const l=input.has("KeyJ"),r=input.has("KeyL"),u=input.has("KeyI"),d=input.has("KeyK");const x=(r?1:0)-(l?1:0),y=(d?1:0)-(u?1:0);return x||y?{x,y}:null}
 const attackHeldInputs=new WeakMap();
 function setAttackHeldInput(p,held){if(!p)return false;attackHeldInputs.set(p,Boolean(held));return Boolean(held)}
 function isAttackHeldInput(p){return Boolean(p&&attackHeldInputs.get(p))}
 const port=createGameplayDispatch({runtime,input,mode:()=>current,player:s=>s?p2:p1,direction:s=>s?d2():d1(),setAttackHeldInput,queueAttack:(p,d)=>events.push(['queue',p.id,d]),actions:{pause(){events.push(['pause']);current='paused'},inventory(){events.push(['inventory']);current='inventory'},dash(p,d){events.push(['dash',p.id,d])},potion(p){events.push(['potion',p.id])},utility(p){events.push(['utility',p.id])},teleport(p){events.push(['teleport',p.id])},door(p){events.push(['door',p.id])},banish(p){events.push(['banish',p.id])}}});
 const sample=(pads,split=false)=>port.apply(runtime.sample(pads,{split,context:current,active:current==='playing'}));
 const key=(source,code,down)=>port.apply({keys:runtime.externalSet(source,code,down),pulses:[]});
 return {input,runtime,events,port,sample,key,d1,d2,p1:()=>p1,p2:()=>p2,held:isAttackHeldInput,setMode:m=>{current=m},replaceP1:()=>{p1={id:'newP1',dir:{x:1,y:0}}}};
}
test('real R216 d2 accepts remapped P2 movement without moving P1',()=>{const f=fixture();f.sample([pad(),pad(1)],true);f.sample([pad(),pad(1,[],[-1,1])],true);assert.equal(f.d1(),null);assert.deepEqual(f.d2(),{x:-1,y:1});assert.deepEqual(f.p2().dir,{x:-1,y:1});assert(f.input.has('KeyJ')&&f.input.has('KeyK'));assert(!f.input.has('ArrowLeft'));});
test('P1 diagonal queued attack uses complete direction, no direct attack',()=>{const f=fixture();f.sample([pad()]);f.sample([pad(0,[0,5],[1,-1])]);assert.deepEqual(f.events,[['queue','P1',{x:1,y:-1}],['dash','P1',{x:1,y:-1}]]);assert(f.held(f.p1()));f.sample([pad(0,[0,5],[1,-1])]);assert.equal(f.events.length,2);});
test('P2 direction, fire and dash route to P2',()=>{const f=fixture();f.sample([pad(),pad(1)],true);f.sample([pad(),pad(1,[0,5],[1,0])],true);assert.deepEqual(f.events,[['queue','P2',{x:1,y:0}],['dash','P2',{x:1,y:0}]]);assert(!f.held(f.p1()));assert(f.held(f.p2()));});
test('keyboard and pad FIRE share one attack intent and preserve final release',()=>{const f=fixture();f.sample([pad()]);f.key('keyboard','Space',true);f.sample([pad(0,[0])]);f.key('keyboard','Space',false);assert(f.held(f.p1()));assert(f.input.has('Space'));assert.equal(f.events.length,1);f.sample([pad()]);assert(!f.held(f.p1()));assert(!f.input.has('Space'));});
test('Space and Numpad0 aliases coalesce, release only last',()=>{const f=fixture();f.key('keyboard','Numpad0',true);f.key('keyboard','Space',true);assert.equal(f.events.length,1);f.key('keyboard','Space',false);assert(f.held(f.p1()));f.key('keyboard','Numpad0',false);assert(!f.held(f.p1()));});
test('pad disconnect keeps independent keyboard fire and movement',()=>{const f=fixture();f.sample([pad()]);f.key('keyboard','Space',true);f.key('keyboard','KeyD',true);f.sample([pad(0,[0],[1,0])]);f.sample([]);assert(f.held(f.p1()));assert.deepEqual(f.d1(),{x:1,y:0});assert.equal(f.events.length,1);});
test('pause preempts simultaneous fire, movement and potion',()=>{const f=fixture();f.sample([pad()]);f.sample([pad(0,[0,2,9],[1,0])]);assert.deepEqual(f.events,[['pause']]);assert.equal(f.input.size,0);assert(!f.held(f.p1()));});
test('inventory preempts simultaneous fire and utility',()=>{const f=fixture();f.sample([pad()]);f.sample([pad(0,[0,1,8])]);assert.deepEqual(f.events,[['inventory']]);assert.equal(f.input.size,0);});
test('leave playing clears broker and does not re-fire held pad on resume',()=>{const f=fixture();f.sample([pad()]);f.sample([pad(0,[0])]);f.setMode('paused');f.sample([pad(0,[0])]);assert(!f.held(f.p1()));f.setMode('playing');f.sample([pad(0,[0])]);assert.equal(f.events.length,1);f.sample([pad()]);f.sample([pad(0,[0])]);assert.equal(f.events.length,2);});
test('player replacement drops old attack hold and requires neutral',()=>{const f=fixture();f.sample([pad()]);f.sample([pad(0,[0])]);const old=f.p1();f.replaceP1();f.sample([pad(0,[0])]);assert(!f.held(old));assert(!f.held(f.p1()));assert.equal(f.input.size,0);f.sample([pad(0,[0])]);assert.equal(f.events.length,1);f.sample([pad()]);f.sample([pad(0,[0])]);assert.equal(f.events.length,2);});
test('unrelated input survives managed clear',()=>{const f=fixture();f.input.add('KeyF');f.key('keyboard','Space',true);f.port.clear();assert.deepEqual([...f.input],['KeyF']);});
test('malformed frame drops existing managed input safely',()=>{const f=fixture();f.key('keyboard','Space',true);assert.equal(f.port.apply({keys:[{code:'Space',down:'false'}],pulses:[]}).reason,'invalid-frame');assert(!f.input.has('Space'));assert(!f.held(f.p1()));});
test('legacy utility and dash remain separate through real action port',()=>{const f=fixture();f.sample([pad()]);f.sample([pad(0,[1])]);f.sample([pad()]);f.sample([pad(0,[5])]);assert.deepEqual(f.events,[['utility','P1'],['dash','P1',{x:1,y:0}]]);});
