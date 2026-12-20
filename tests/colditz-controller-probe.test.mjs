import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const code = readFileSync(new URL('./browser/colditz-controller-probe.js', import.meta.url), 'utf8');
function fixture() {
  const events = [], callbacks = new Map(), documentCallbacks = new Map();
  let focused = true, visible = true, activated = false, canceled = 0;
  const document = {
    get hidden(){return !visible;}, hasFocus:()=>focused,
    addEventListener:(type,fn)=>documentCallbacks.set(type,fn),
    querySelector:()=>({dispatchEvent:e=>events.push(e)})
  };
  const window = {};
  vm.runInNewContext(code, {
    window, document, navigator:{userActivation:{get isActive(){return activated;}}},
    addEventListener:(type,fn)=>callbacks.set(type,fn),
    KeyboardEvent:class{constructor(type,options){Object.assign(this,{type},options);}},
    setInterval:()=>123, clearInterval:()=>canceled++
  });
  const pad=(x=0,y=0,pressed=[])=>({connected:true,mapping:'standard',axes:[x,y,0,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i)}))});
  return {bridge:window.ccgPrivateController,events,callbacks,documentCallbacks,pad,
    focus:v=>focused=v,visible:v=>visible=v,userActivation:v=>activated=v,canceled:()=>canceled};
}
test('distinct analog movement and inventory D-pad; no repeat while held',()=>{
  const f=fixture();
  f.bridge.step(f.pad(0.8,-0.8,[15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code,e.keyCode,e.location]),[
    ['keydown','Numpad6',102,3],['keydown','Numpad8',104,3],['keydown','ArrowRight',39,0]]);
  f.bridge.step(f.pad(0.8,-0.8,[15]));
  assert.equal(f.events.length,3);
  f.bridge.step(f.pad());
  assert.deepEqual(f.events.slice(3).map(e=>[e.type,e.code]),[
    ['keyup','Numpad6'],['keyup','Numpad8'],['keyup','ArrowRight']]);
});
test('nonstandard, disconnected, or obscured controller releases active input',()=>{
  const f=fixture(); f.bridge.step(f.pad(-0.8));
  f.bridge.step({...f.pad(-0.8),mapping:'unknown'});
  assert.equal(f.events.at(-1).type,'keyup');
  f.bridge.step(f.pad(0,0.8));f.focus(false);f.bridge.step(f.pad(0,0.8));
  assert.equal(f.events.at(-1).type,'keyup');
  f.focus(true);f.bridge.step(f.pad(0,0,[0]));f.bridge.step({...f.pad(),connected:false});
  assert.equal(f.events.at(-1).code,'Numpad5');assert.equal(f.events.at(-1).type,'keyup');
});
test('shoulders select one prisoner per press; use/action has distinct digit key',()=>{
  const f=fixture(); f.bridge.step(f.pad(0,0,[5,0]));
  assert.deepEqual(f.events.filter(e=>e.type==='keydown').map(e=>e.code),['Numpad5','F2']);
  f.bridge.step(f.pad(0,0,[5,0]));assert.equal(f.events.length,2);
  f.bridge.step(f.pad());f.bridge.step(f.pad(0,0,[5]));
  assert.equal(f.events.at(-1).code,'F3');
  f.bridge.step(f.pad());f.bridge.step(f.pad(0,0,[4]));
  assert.equal(f.events.at(-1).code,'F2');
});
test('polling requires user gesture; blur or hidden page stops polling and releases keys',()=>{
  const f=fixture();assert.throws(()=>f.bridge.start(0),/explicit user activation/);
  f.userActivation(true);f.bridge.start(0);f.bridge.step(f.pad(0.8));
  f.callbacks.get('blur')();assert.equal(f.canceled(),1);
  assert.equal(f.events.at(-1).type,'keyup');
  f.bridge.start(0);f.bridge.step(f.pad(0,0,[15]));
  f.visible(false);f.documentCallbacks.get('visibilitychange')();
  assert.equal(f.canceled(),2);assert.equal(f.events.at(-1).type,'keyup');
});
