import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const code = readFileSync(new URL('./browser/colditz-controller-probe.js', import.meta.url), 'utf8');
function fixture({synced=true}={}) {
  const element = () => ({value:"",textContent:"",listeners:new Map(),children:[],
    setAttribute(){}, append(...children){this.children.push(...children)},
    addEventListener(type,fn){this.listeners.set(type,fn)}, blur(){}});
  const sync = element(), controls = element();
  const events = [], targets = [], callbacks = new Map(), documentCallbacks = new Map();
  let onEdge = () => {};
  const observers = [];
  const wrapper = {parentNode:null,nodeType:1};
  const surface = name => ({parentNode:wrapper,nodeType:1,isConnected:true,visible:true,x:0,y:0,width:300,height:150,
    checkVisibility(options){
      assert.equal(options.checkOpacity,true);
      assert.equal(options.checkVisibilityCSS,true);
      assert.equal(options.contentVisibilityAuto,true);
      return this.visible;
    },
    getBoundingClientRect(){return {x:this.x,y:this.y,width:this.width,height:this.height}},
    dispatchEvent:e=>{events.push(e); targets.push(name); callbacks.get(e.type)?.(e); onEdge(e)}});
  const originalSurface = surface('original');
  let currentSurface = originalSurface;
  let focused = true, visible = true, activated = false, canceled = 0, poll, currentPad, clock = 0, fullscreen = null, accessError = null, additionalPad = undefined;
  const document = {
    nodeType:9,
    get hidden(){return !visible;}, get fullscreenElement(){return fullscreen;}, hasFocus:()=>focused,
    addEventListener:(type,fn)=>documentCallbacks.set(type,fn),
    getElementById:id=>id==='controls' ? controls : null,
    createElement:tag=>tag==='select' ? sync : element(),
    querySelector:selector=>selector.startsWith("select") ? sync : currentSurface,
    dispatchEvent:e=>{events.push(e); targets.push('document')}
  };
  const window = {visualViewport:{width:390,height:844,offsetLeft:0,offsetTop:0}};
  vm.runInNewContext(code, {
    window, document, navigator:{userActivation:{get isActive(){return activated;}},getGamepads:()=>{if(typeof accessError==="function") accessError();else if(accessError) throw accessError;return [currentPad, additionalPad];}},
    addEventListener:(type,fn)=>callbacks.set(type,fn),
    KeyboardEvent:class{constructor(type,options){Object.assign(this,{type},options);}},
    MutationObserver:class{
      constructor(callback){this.callback=callback;this.records=[];this.parents=new Set();this.options=new Map();observers.push(this);}
      observe(parent,options){
        assert.equal(options.childList,true);
        if(options.attributes){
          assert.equal(parent.nodeType,1);
          assert.deepEqual(Array.from(options.attributeFilter),['hidden']);
        }else assert.deepEqual({...options},{childList:true});
        this.parents.add(parent);this.options.set(parent,options);
      }
      takeRecords(){return this.records.splice(0);}
      disconnect(){this.parents.clear();this.options.clear();this.records=[];}
    },
    performance:{now:()=>clock}, setInterval:fn=>{poll=fn;return 123;}, clearInterval:()=>canceled++
  });
  wrapper.parentNode=document;
  function trustedKey(code, options={}) {
    callbacks.get('keydown')({type:'keydown',code,isTrusted:true,...options});
    callbacks.get('keyup')({type:'keyup',code,isTrusted:true,...options});
  }
  if (synced) trustedKey('F1');
  const pad=(x=0,y=0,pressed=[])=>({index:0,id:'synthetic standard fixture',connected:true,mapping:'standard',axes:[x,y,0,0],
    buttons:Array.from({length:17},(_,i)=>({pressed:pressed.includes(i)}))});
  currentPad=pad();
  return {bridge:window.ccgPrivateController,sync,controls,events,targets,callbacks,documentCallbacks,pad,trustedKey,
    originalSurface, wrapper, observers, viewport:window.visualViewport,
    removeRecord:(parent,node)=>{for(const observer of observers)
      if(observer.options.get(parent)?.childList) observer.records.push({type:'childList',removedNodes:[node]});},
    attributeRecord:(target,attributeName)=>{for(const observer of observers){
      const options=observer.options.get(target);
      if(options?.attributes && (!options.attributeFilter || options.attributeFilter.includes(attributeName)))
        observer.records.push({type:'attributes',target,attributeName,removedNodes:[]});
    }},
    deliverRecords:()=>{for(const observer of observers)
      if(observer.records.length) observer.callback(observer.takeRecords());},
    surface, setSurface:s=>{currentSurface=s;}, setFullscreen:v=>{fullscreen=v;}, setOnEdge:fn=>{onEdge=fn;},
    advance:ms=>clock+=ms, focus:v=>focused=v,visible:v=>visible=v,userActivation:v=>activated=v,canceled:()=>canceled,setPad:p=>{currentPad=p;},denyAccess:error=>{accessError=error;},setAdditionalPad:p=>{additionalPad=p;},callback:()=>poll,poll:p=>{currentPad=p;poll();}};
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

test('all standard controller buttons map to distinct controls; opposite D-pad input is neutral',()=>{
  const f=fixture();
  for(const [button,key] of [[0,'Numpad5'],[1,'Space'],[2,'F10'],[3,'F9'],[8,'F5'],[9,'Escape'],[12,'ArrowUp'],[13,'ArrowDown'],[14,'ArrowLeft'],[15,'ArrowRight']]) {
    f.bridge.step(f.pad(0,0,[button]));assert.equal(f.events.at(-1).code,key);
    f.bridge.step(f.pad());assert.equal(f.events.at(-1).type,'keyup');
  }
  f.trustedKey('F1');
  const count=f.events.length;
  f.bridge.step(f.pad(0,0,[12,13,14,15]));assert.equal(f.events.length,count);
  f.bridge.step(f.pad(0,0,[4,5]));assert.equal(f.events.length,count);
  f.bridge.step(f.pad(0,0,[5]));assert.equal(f.events.length,count);
  f.bridge.step(f.pad());f.bridge.step(f.pad(0,0,[5]));assert.equal(f.events.at(-1).code,'F2');
});
test('polling waits for neutral after explicit activation and stops on a disappeared controller',()=>{
  const f=fixture();f.userActivation(true);f.bridge.start(0);
  f.poll(f.pad(0.9,0,[15]));assert.equal(f.events.length,0);
  f.poll(f.pad());assert.equal(f.events.length,0);
  f.poll(f.pad(0,0,[15]));assert.equal(f.events.at(-1).code,'ArrowRight');
  f.poll(undefined);assert.equal(f.canceled(),1);assert.equal(f.events.at(-1).type,'keyup');
});

test('shoulder selection updates displayed prisoner independently of SDL keyboard propagation',()=>{
  const f=fixture();
  f.bridge.step(f.pad(0,0,[5])); assert.equal(f.sync.value,'1');
  f.bridge.step(f.pad()); f.bridge.step(f.pad(0,0,[5])); assert.equal(f.sync.value,'2');
  f.trustedKey('F4'); assert.equal(f.sync.value,'3');
  f.bridge.step(f.pad()); f.bridge.step(f.pad(0,0,[5])); assert.equal(f.sync.value,'0');
});

test('unknown or possibly loaded prisoner never cycles on a guessed shoulder baseline',()=>{
  const f=fixture({synced:false});
  f.bridge.step(f.pad(0,0,[5]));assert.equal(f.events.length,0);
  f.bridge.step(f.pad(0.8));assert.equal(f.events.at(-1).code,'Numpad6');
  f.bridge.step(f.pad());f.trustedKey('F3');
  f.bridge.step(f.pad(0,0,[5]));assert.equal(f.events.at(-1).code,'F4');
  f.bridge.step(f.pad());f.bridge.step(f.pad(0,0,[9]));assert.equal(f.sync.value,'');
  f.bridge.step(f.pad());const n=f.events.length;f.bridge.step(f.pad(0,0,[4]));assert.equal(f.events.length,n);
  f.bridge.step(f.pad());f.trustedKey('F2');
  f.bridge.step(f.pad(0,0,[4]));assert.equal(f.events.at(-1).code,'F1');
});


test('opposing shoulders immediately release previous prisoner selection and require neutral',()=>{
  const f=fixture();
  f.bridge.step(f.pad(0,0,[5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','F2']]);
  f.bridge.step(f.pad(0,0,[4,5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','F2'],['keyup','F2']]);
  f.bridge.step(f.pad(0,0,[4]));
  assert.equal(f.events.length,2);
  f.bridge.step(f.pad()); f.bridge.step(f.pad(0,0,[4]));
  assert.equal(f.events.at(-1).code,'F1'); assert.equal(f.events.at(-1).type,'keydown');
  f.bridge.step(f.pad(0,0,[4,9]));
  assert.ok(f.events.some(e=>e.type==='keyup'&&e.code==='F1'));
  assert.equal(f.sync.value,'');
  f.bridge.step(f.pad(0,0,[4]));
  assert.equal(f.events.filter(e=>e.type==='keydown'&&e.code.startsWith('F')).length,2);
});

test('left stick hysteresis avoids threshold chatter and releases before reversal',()=>{
  const f=fixture();
  for (const x of [0.54,0.56,0.53,0.58,0.36,0.35,0.50,0.56,-0.56,0]) f.bridge.step(f.pad(x));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6'],
    ['keydown','Numpad6'],['keyup','Numpad6'],
    ['keydown','Numpad4'],['keyup','Numpad4']]);
});

test('same-slot device replacement cannot inherit held inputs or activation',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0.8));
  f.poll({...f.pad(0,0,[15]),id:'different device'});
  assert.equal(f.canceled(),1);
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Numpad6'],['keyup','Numpad6']]);
  f.bridge.start(0);
  f.poll({...f.pad(0,0,[15]),id:'different device'});
  assert.equal(f.events.length,2);
  f.poll({...f.pad(),id:'different device'});
  f.poll({...f.pad(0,0,[15]),id:'different device'});
  assert.equal(f.events.at(-1).code,'ArrowRight');
});

test('connection event for reused index stops active polling even with identical device id',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0,0,[15]));
  f.callbacks.get('gamepadconnected')({gamepad:{index:1}}); assert.equal(f.canceled(),0);
  f.callbacks.get('gamepadconnected')({gamepad:{index:0}});
  assert.equal(f.canceled(),1); assert.equal(f.events.at(-1).type,'keyup');
});

test('malformed or wrong-index snapshots fail closed and stale timers cannot restart controls',()=>{
  const f=fixture(); f.userActivation(true); f.setPad(undefined);
  assert.throws(()=>f.bridge.start(0),/unavailable/);
  f.setPad(f.pad()); f.bridge.start(0); const old=f.callback();
  f.poll(f.pad()); f.poll(f.pad(0.8));
  f.poll({...f.pad(0.8),axes:[NaN,0]});
  assert.equal(f.events.at(-1).type,'keyup');
  f.setPad(f.pad()); f.bridge.start(0); f.poll(f.pad());
  const n=f.events.length;
  f.setPad(f.pad(0.8)); old(); assert.equal(f.events.length,n);
  f.poll({...f.pad(0.8),index:1}); assert.equal(f.events.length,n);
  assert.equal(f.canceled(),2);
});

test('long scheduler gap releases any held movement and inventory and requires neutral reactivation',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0);
  f.advance(25); f.poll(f.pad());
  f.advance(25); f.poll(f.pad(0.8,0,[15]));
  assert.equal(f.events.length,2);
  f.advance(250); f.poll(f.pad(0.8,0,[15]));
  assert.equal(f.events.length,2); // strict upper bound, no repeated keydown
  f.advance(251); f.poll(f.pad(-0.8,0,[14]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],
    ['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.equal(f.canceled(),1);
  f.advance(25); f.poll(f.pad(-0.8,0,[14])); // stale interval
  assert.equal(f.events.length,4);
  f.bridge.start(0);
  f.advance(25); f.poll(f.pad(-0.8,0,[14])); // held button cannot re-arm
  assert.equal(f.events.length,4);
  f.advance(25); f.poll(f.pad());
  f.advance(25); f.poll(f.pad(-0.8));
  assert.equal(f.events.at(-1).code,'Numpad4');
  assert.equal(f.events.at(-1).type,'keydown');
  f.advance(-1); f.poll(f.pad(-0.8)); // invalid backward clock
  assert.equal(f.events.at(-1).type,'keyup');
  assert.equal(f.canceled(),2);
});
test('pagehide and freeze release active keys and invalidate scheduled callbacks',()=>{
  const f=fixture(); f.userActivation(true);
  for(const [handler,event] of [[f.callbacks,'pagehide'],[f.documentCallbacks,'freeze']]) {
    f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
    const old=f.callback();
    handler.get(event)();
    assert.equal(f.events.at(-1).type,'keyup'); assert.equal(f.events.at(-1).code.startsWith('F'),true);
    const n=f.events.length;
    f.setPad(f.pad(0.9)); old(); assert.equal(f.events.length,n);
  }
  assert.equal(f.canceled(),2);
});


test('trusted gameplay keyboard takes over held controller input before native delivery',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8,0,[15]));
  const stale=f.callback();
  // Synthetic controller events do not disarm the bridge.
  f.callbacks.get('keydown')({type:'keydown',code:'ArrowRight',isTrusted:false});
  assert.equal(f.canceled(),0);
  // Unrelated typing is not tracked.
  f.callbacks.get('keydown')({type:'keydown',code:'KeyA',isTrusted:true});
  assert.equal(f.canceled(),0);
  const keyboard={type:'keydown',code:'Numpad6',isTrusted:true};
  f.callbacks.get('keydown')(keyboard);
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],
    ['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.equal(f.canceled(),1);
  assert.throws(()=>f.bridge.start(0),/Release gameplay keyboard keys/);
  const n=f.events.length;
  f.setPad(f.pad(-0.8)); stale();
  assert.equal(f.events.length,n);
  f.callbacks.get('keyup')({type:'keyup',code:'Numpad6',isTrusted:false});
  assert.throws(()=>f.bridge.start(0),/Release gameplay keyboard keys/);
  f.callbacks.get('keyup')({type:'keyup',code:'Numpad6',isTrusted:true});
  f.bridge.start(0);
  f.poll(f.pad(-0.8)); assert.equal(f.events.length,n);
  f.poll(f.pad()); f.poll(f.pad(-0.8));
  assert.equal(f.events.at(-1).code,'Numpad4');
  assert.equal(f.events.at(-1).type,'keydown');
});

test('trusted prisoner/menu keys keep sync but hand controller ownership to keyboard',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0,0,[5])); assert.equal(f.sync.value,'1');
  f.callbacks.get('keydown')({type:'keydown',code:'F4',isTrusted:true});
  assert.equal(f.events.at(-1).code,'F2'); assert.equal(f.events.at(-1).type,'keyup');
  assert.equal(f.sync.value,'3'); assert.equal(f.canceled(),1);
  f.callbacks.get('keyup')({type:'keyup',code:'F4',isTrusted:true});
  f.bridge.start(0); f.poll(f.pad());
  f.callbacks.get('keyup')({type:'keyup',code:'ArrowRight',isTrusted:true}); // orphan after focus change
  assert.equal(f.canceled(),2);
  f.callbacks.get('keydown')({type:'keydown',code:'Escape',isTrusted:true});
  assert.equal(f.sync.value,'');
  assert.throws(()=>f.bridge.start(0),/Release gameplay keyboard keys/);
  f.callbacks.get('blur')();
  f.setPad(f.pad()); f.bridge.start(0); f.poll(f.pad());
  assert.equal(f.sync.value,'');
});

test('direct opposing shoulder swaps release old selection without cycling until observed neutral',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'1');
  f.poll(f.pad(0,0,[4])); // right released and left pressed between polls
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','F2'],['keyup','F2']]);
  f.poll(f.pad(0,0,[5])); f.poll(f.pad(0,0,[4]));
  assert.equal(f.sync.value,'1'); assert.equal(f.events.length,2);
  f.poll(f.pad()); f.poll(f.pad(0,0,[4]));
  assert.equal(f.sync.value,'0'); assert.equal(f.events.at(-1).code,'F1');
  f.poll(f.pad(0,0,[5])); // reverse direction also releases
  assert.deepEqual(f.events.slice(2).map(e=>[e.type,e.code]),[['keydown','F1'],['keyup','F1']]);
  f.poll(f.pad(0,0,[5])); assert.equal(f.events.length,4);
  f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'1'); assert.equal(f.events.at(-1).type,'keydown');
});


test('explicit prisoner selector change releases held controls, disarms and requires neutral before resuming',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0.8,0,[5]));
  assert.equal(f.sync.value,'1');
  f.sync.value='2'; f.sync.listeners.get('change')();
  assert.equal(f.sync.value,'2'); assert.equal(f.canceled(),1);
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','F2'],['keyup','Numpad6'],['keyup','F2']]);
  assert.equal(f.controls.children.at(-1).textContent,'Controller off; prisoner resynced — enable again');
  f.poll(f.pad(0.8,0,[5]));
  assert.equal(f.events.length,4);
  f.bridge.start(0); f.poll(f.pad(0.8,0,[5]));
  assert.equal(f.events.length,4);
  f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'3'); assert.equal(f.events.at(-1).code,'F4');
  f.poll(f.pad()); assert.equal(f.events.at(-1).type,'keyup');
});

test('canvas replacement disarms controller and releases only its original connected surface',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
  const next=f.surface('replacement'); f.setSurface(next);
  f.poll(f.pad(-0.8,0,[14]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.deepEqual(f.targets,['original','original','original','original']);
  assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
  assert.match(f.controls.children.at(-1).textContent,/surface changed/);
  f.poll(f.pad(-0.8)); assert.equal(f.events.length,4);
  f.bridge.start(0); f.poll(f.pad(-0.8)); assert.equal(f.events.length,4);
  f.poll(f.pad()); f.poll(f.pad(-0.8));
  assert.equal(f.events.at(-1).code,'Numpad4'); assert.equal(f.targets.at(-1),'replacement');
});
test('disappeared detached canvas releases its own listeners and document listeners without routing to a replacement',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0,0,[15]));
  f.originalSurface.isConnected=false; f.setSurface(null);
  f.poll(f.pad(0,0,[15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','ArrowRight'],['keyup','ArrowRight'],['keyup','ArrowRight']]);
  assert.deepEqual(f.targets,['original','original','document']);
  assert.equal(f.canceled(),1);
  assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  const count=f.events.length; f.poll(f.pad(-0.8)); assert.equal(f.events.length,count);
});

test('surface replacement during one synchronous keydown cannot deliver later keys to either surface',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.setOnEdge(e=>{
    if(e.type==='keydown') f.setSurface(f.surface('replacement'));
  });
  f.poll(f.pad(0.8,0,[15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.deepEqual(f.targets,['original','original']);
  assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
});

test('connected but CSS-hidden game surface releases held keys; revealing does not restore activation',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0.8,0,[5]));
  f.originalSurface.visible=false;
  f.poll(f.pad(0.8,0,[5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','F2'],['keyup','Numpad6'],['keyup','F2']]);
  assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
  assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  f.originalSurface.visible=true;
  f.poll(f.pad(0.8)); assert.equal(f.events.length,4);
  f.bridge.start(0); f.poll(f.pad(0.8)); assert.equal(f.events.length,4);
  f.poll(f.pad()); f.poll(f.pad(0.8));
  assert.equal(f.events.at(-1).type,'keydown');
  assert.equal(f.events.at(-1).code,'Numpad6');
});

test('zero-size or unverifiable canvas cannot acquire controller ownership',()=>{
  const f=fixture(); f.userActivation(true);
  f.originalSurface.width=0;
  assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  f.originalSurface.width=300; f.originalSurface.height=0;
  assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  f.originalSurface.height=150; f.originalSurface.checkVisibility=undefined;
  assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  assert.equal(f.events.length,0);
});

test('surface hidden during a synchronous movement keydown cannot receive further inventory edges',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.setOnEdge(e=>{if(e.type==='keydown') f.originalSurface.visible=false;});
  f.poll(f.pad(0.8,0,[15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
});

test('inventory D-pad conflicts cannot turn releasing one button into an unintended pickup, drop or cycle',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0,0,[12,14])); // pickup and cycle left
  f.poll(f.pad(0,0,[12,13,14])); // opposing pickup/drop, horizontal unchanged
  f.poll(f.pad(0,0,[13,14])); // release pickup; drop must remain gated
  f.poll(f.pad(0,0,[13,15])); // direct left/right swap without observed neutral
  f.poll(f.pad(0,0,[13,15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','ArrowUp'],['keydown','ArrowLeft'],
    ['keyup','ArrowUp'],['keyup','ArrowLeft']]);
  // Axes re-arm independently, with a genuinely neutral snapshot per pair.
  f.poll(f.pad(0,0,[15])); // vertical neutral, horizontal still locked
  f.poll(f.pad(0,0,[13,15]));
  assert.equal(f.events.at(-1).code,'ArrowDown');
  assert.equal(f.events.at(-1).type,'keydown');
  f.poll(f.pad(0,0,[13])); // horizontal neutral only
  f.poll(f.pad(0,0,[13,15]));
  assert.equal(f.events.at(-1).code,'ArrowRight');
  assert.equal(f.events.at(-1).type,'keydown');
  f.poll(f.pad());
  assert.deepEqual(f.events.slice(-2).map(e=>[e.type,e.code]),
    [['keyup','ArrowDown'],['keyup','ArrowRight']]);
});

test('initial opposing inventory chord and interrupted polling require release before a new action',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0,0,[12,13])); f.poll(f.pad(0,0,[13]));
  assert.equal(f.events.length,0);
  f.poll(undefined);
  f.setPad(f.pad(0,0,[13])); f.bridge.start(0);
  f.poll(f.pad(0,0,[13])); assert.equal(f.events.length,0);
  f.poll(f.pad()); f.poll(f.pad(0,0,[13]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','ArrowDown']]);
  f.poll(f.pad(0,0,[12])); // direct swap releases Drop, does not Pick up
  f.poll(f.pad(0,0,[12]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','ArrowDown'],['keyup','ArrowDown']]);
  f.poll(f.pad()); f.poll(f.pad(0,0,[12]));
  assert.equal(f.events.at(-1).code,'ArrowUp');
});

test('menu transition releases held gameplay inputs before Escape and suppresses simultaneous actions',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8,0,[15,5])); // movement, inventory and a prisoner selection
  f.poll(f.pad(0.8,0,[15,5,9,0,13])); // menu plus use/drop: only menu allowed
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keydown','F2'],
    ['keyup','Numpad6'],['keyup','ArrowRight'],['keyup','F2'],
    ['keydown','Escape']]);
  assert.equal(f.sync.value,'');
  f.poll(f.pad(-0.8,0,[9,0,13]));
  assert.equal(f.events.length,7);
  f.poll(f.pad(-0.8,0,[0,13]));
  assert.deepEqual(f.events.slice(7).map(e=>[e.type,e.code]),[['keyup','Escape']]);
  f.poll(f.pad(-0.8,0,[0,13,9])); // another menu press without complete neutral
  f.poll(f.pad(0.45,0,[])); // outside release threshold, still not neutral
  f.poll(f.pad(0,0,[0,13]));
  assert.equal(f.events.length,8);
  f.poll(f.pad(0.3,0,[])); // observed neutral: normal menu navigation possible
  f.poll(f.pad(0,0,[13]));
  assert.deepEqual(f.events.slice(8).map(e=>[e.type,e.code]),[['keydown','ArrowDown']]);
  f.poll(f.pad());
  assert.equal(f.events.at(-1).type,'keyup');
});

test('fresh menu chord cannot execute a gameplay edge and disconnect requires a new neutral activation',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8,0.8,[0,1,2,3,4,8,9,12,14]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Escape']]);
  f.poll(undefined);
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Escape'],['keyup','Escape']]);
  f.setPad(f.pad(0,0,[9,13])); f.bridge.start(0);
  f.poll(f.pad(0,0,[9,13]));
  f.poll(f.pad(0,0,[13]));
  assert.equal(f.events.length,2);
  f.poll(f.pad()); f.poll(f.pad(0,0,[9]));
  assert.deepEqual(f.events.slice(2).map(e=>[e.type,e.code]),[['keydown','Escape']]);
  f.poll(f.pad());
  f.poll(f.pad(0,0,[9]));
  assert.deepEqual(f.events.slice(3).map(e=>[e.type,e.code]),
    [['keyup','Escape'],['keydown','Escape']]);
});

test('pause toggle releases gameplay and inventory before F5; held controls cannot cross pause/resume',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8,0,[15]));
  f.poll(f.pad(0.8,0,[8,15,0,13,5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],
    ['keyup','Numpad6'],['keyup','ArrowRight'],['keydown','F5']]);
  assert.equal(f.sync.value,'0'); // F5 does not infer a new prisoner.
  f.poll(f.pad(-0.8,0,[8,9,13]));
  f.poll(f.pad(-0.8,0,[9,13])); // Pause released; menu/drop remain blocked.
  f.poll(f.pad(0,0,[8,13])); // No observed neutral, no second pause.
  assert.deepEqual(f.events.slice(5).map(e=>[e.type,e.code]),[['keyup','F5']]);
  f.poll(f.pad());
  f.poll(f.pad(0,0,[8])); f.poll(f.pad()); // intentionally resume
  f.poll(f.pad(0,0,[13])); f.poll(f.pad());
  assert.deepEqual(f.events.slice(6).map(e=>[e.type,e.code]),[
    ['keydown','F5'],['keyup','F5'],['keydown','ArrowDown'],['keyup','ArrowDown']]);
});

test('fresh pause chord emits only F5 and interrupted activation cannot toggle or act until neutral',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8,-0.8,[0,1,2,3,5,8,12,15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','F5']]);
  f.poll(undefined);
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','F5'],['keyup','F5']]);
  f.setPad(f.pad(0,0,[8,13])); f.bridge.start(0);
  f.poll(f.pad(0,0,[8,13])); f.poll(f.pad(0,0,[13]));
  assert.equal(f.events.length,2);
  f.poll(f.pad()); f.poll(f.pad(0,0,[8,9,13])); // fresh menu wins over pause
  assert.deepEqual(f.events.slice(2).map(e=>[e.type,e.code]),[['keydown','Escape']]);
});

test('trusted host-control pointer and focus interactions release held gamepad actions before UI use',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
  const stale=f.callback(), hostControl={closest:()=>hostControl};
  // A game canvas click and an untrusted synthetic UI event must not disarm.
  f.callbacks.get('pointerdown')?.({isTrusted:true,target:f.originalSurface});
  f.callbacks.get('focusin')?.({isTrusted:false,target:hostControl});
  assert.equal(f.canceled(),0);
  f.callbacks.get('pointerdown')?.({isTrusted:true,target:hostControl});
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.equal(f.canceled(),1);
  assert.match(f.controls.children.at(-1).textContent,/host control/);
  f.setPad(f.pad(0.8,0,[15])); stale();
  assert.equal(f.events.length,4);
  f.bridge.start(0); f.poll(f.pad(0.8,0,[15])); // still held: no edge
  assert.equal(f.events.length,4);
  f.poll(f.pad()); f.poll(f.pad(0,0,[13]));
  f.callbacks.get('focusin')?.({isTrusted:true,target:hostControl});
  assert.deepEqual(f.events.slice(4).map(e=>[e.type,e.code]),[
    ['keydown','ArrowDown'],['keyup','ArrowDown']]);
  assert.equal(f.canceled(),2);
});

test('host interaction before first neutral snapshot invalidates activation without sending any key',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  const control={closest:()=>control};
  f.callbacks.get('focusin')?.({isTrusted:true,target:control});
  const before=f.events.length;
  f.poll(f.pad()); f.poll(f.pad(0.8,0,[13]));
  assert.equal(f.canceled(),1);
  assert.equal(f.events.length,before);
  assert.equal(f.sync.value,'0');
});

test('host handoff during prior release cannot advance displayed prisoner without a selection keydown',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0.8));
  const control={closest:()=>control};
  f.setOnEdge(e=>{
    if(e.type==='keyup' && e.code==='Numpad6')
      f.callbacks.get('focusin')({isTrusted:true,target:control});
  });
  f.poll(f.pad(0,0,[5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.canceled(),1);
  assert.equal(f.sync.value,'0'); // F2 never reached the guest surface.
  f.setOnEdge(()=>{});
  f.bridge.start(0); f.poll(f.pad(0,0,[5])); f.poll(f.pad());
  f.poll(f.pad(0,0,[5]));
  assert.equal(f.events.at(-1).code,'F2'); // no skipped prisoner.
  assert.equal(f.sync.value,'1');
});

test('lifecycle interruption during first movement edge cannot commit an undelivered shoulder selection',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.setOnEdge(e=>{
    if(e.type==='keydown' && e.code==='Numpad6') f.callbacks.get('blur')();
  });
  f.poll(f.pad(0.8,0,[5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.canceled(),1);
  assert.equal(f.sync.value,'0');
  f.setOnEdge(()=>{});
  f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.events.at(-1).code,'F2');
});

test('transient canvas or ancestor detachment stops held input even when endpoint surface is identical',()=>{
  for(const detachAncestor of [false,true]){
    const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
    f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
    // Same canvas is already restored before the observer callback/poll.
    const node=detachAncestor?f.wrapper:f.originalSurface;
    f.removeRecord(node.parentNode,node);
    f.deliverRecords();
    assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
      ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
    assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
    assert.match(f.controls.children.at(-1).textContent,/surface changed/);
    f.bridge.start(0); f.poll(f.pad(0.8,0,[15])); assert.equal(f.events.length,4);
    f.poll(f.pad()); f.poll(f.pad(0.8)); assert.equal(f.events.at(-1).code,'Numpad6');
  }
});
test('transient hidden attribute on game canvas or ancestor releases controller even if visible again',()=>{
  for(const useAncestor of [false,true]){
    const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
    f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
    // A native hidden toggled on then off before the next 25ms poll:
    // the endpoint is still visible, so only delivery of mutation evidence
    // can prevent a held movement or inventory action crossing the handoff.
    const target=useAncestor?f.wrapper:f.originalSurface;
    f.attributeRecord(target,'hidden'); f.attributeRecord(target,'hidden');
    f.deliverRecords();
    assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
      ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
    assert.equal(f.canceled(),1);
    assert.equal(f.sync.value,'');
    assert.match(f.controls.children.at(-1).textContent,/surface changed/);
    f.bridge.start(0); f.poll(f.pad(0.8,0,[15])); assert.equal(f.events.length,4);
    f.poll(f.pad()); f.poll(f.pad(0.8)); assert.equal(f.events.at(-1).code,'Numpad6');
  }
});
test('pending hidden attribute handoff within one keydown prevents remaining stale edges',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.setOnEdge(e=>{
    if(e.type==='keydown'){
      f.attributeRecord(f.wrapper,'hidden'); f.attributeRecord(f.wrapper,'hidden');
    }
  });
  f.poll(f.pad(0.8,0,[5,15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
});
test('unrelated hidden changes and ordinary style/class changes do not disarm active input',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8));
  f.attributeRecord({},'hidden');
  f.attributeRecord(f.wrapper,'class'); f.attributeRecord(f.originalSurface,'style');
  f.deliverRecords();
  assert.equal(f.canceled(),0); assert.equal(f.events.length,1);
  f.poll(f.pad()); assert.equal(f.events.at(-1).type,'keyup');
});
test('pending surface removal during dispatch prevents later inventory/prisoner keydowns',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.setOnEdge(e=>{
    if(e.type==='keydown') f.removeRecord(f.wrapper,f.originalSurface);
  });
  f.poll(f.pad(0.8,0,[5,15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
});
test('unrelated child removal and stale disconnected observer cannot disarm a new activation',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8));
  f.removeRecord(f.wrapper,{});
  f.deliverRecords();
  assert.equal(f.canceled(),0); assert.equal(f.events.length,1);
  const old=f.observers.at(-1); // active input observer, not the retained selection observer
  f.bridge.stop(); f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(-0.8));
  assert.equal(old.parents.size,0);
  old.callback([{removedNodes:[f.originalSurface]}]);
  assert.equal(f.canceled(),1); assert.equal(f.events.at(-1).code,'Numpad4');
  assert.equal(f.events.at(-1).type,'keydown');
});

test('unowned synthetic prisoner/menu events invalidate the baseline and stop active polling',()=>{
  const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0,0,[5])); // own event still updates exactly once
  assert.equal(f.sync.value,'1');
  assert.equal(f.canceled(),0);
  f.callbacks.get('keydown')({type:'keydown',code:'F4',isTrusted:false});
  assert.equal(f.sync.value,'');
  assert.equal(f.canceled(),1);
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','F2'],['keyup','F2']]);
  f.trustedKey('F1');
  f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'1');
  f.poll(f.pad());
  f.poll(f.pad(0,0,[9])); // bridge-generated Escape invalidates without stopping.
  assert.equal(f.sync.value,'');
  assert.equal(f.canceled(),1);
  f.trustedKey('F1');
  f.bridge.start(0); f.poll(f.pad());
  f.callbacks.get('keydown')({type:'keydown',code:'Escape',isTrusted:false});
  assert.equal(f.sync.value,'');
  assert.equal(f.canceled(),3);
});

test('ambiguous trusted selection cannot become a new shoulder baseline',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  const host={closest:()=>({})};
  for(const invalid of [{target:host},{ctrlKey:true},{altKey:true},{metaKey:true},{shiftKey:true},
                        {repeat:true},{defaultPrevented:true}]) {
    f.trustedKey('F1');
    assert.equal(f.sync.value,'0');
    f.trustedKey('F4',invalid);
    assert.equal(f.sync.value,'');
    f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
    assert.equal(f.events.length,0);
    f.bridge.stop();
  }
  f.trustedKey('F2'); assert.equal(f.sync.value,'1');
  f.trustedKey('F2',{repeat:true}); assert.equal(f.sync.value,'1');
  f.originalSurface.visible=false;
  f.trustedKey('F4'); assert.equal(f.sync.value,'');
  f.originalSurface.visible=true;
  f.focus(false); f.trustedKey('F3'); assert.equal(f.sync.value,'');
  f.focus(true);
  f.trustedKey('F3'); assert.equal(f.sync.value,'2');
  f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.events.at(-1).code,'F4');
});

test('fullscreen transition releases held actions and waits for neutral on the same game surface',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
  f.setFullscreen(f.originalSurface);
  f.documentCallbacks.get('fullscreenchange')?.();
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.equal(f.canceled(),0); // controls may be outside fullscreen; retain explicit activation
  assert.equal(f.sync.value,'0');
  assert.match(f.controls.children.at(-1).textContent,/Release controller/);
  f.poll(f.pad(0.8,0,[15])); assert.equal(f.events.length,4);
  f.poll(f.pad()); f.poll(f.pad(-0.8));
  assert.equal(f.events.at(-1).code,'Numpad4');
  f.setFullscreen(null); f.poll(f.pad(-0.8)); // property changed before the event arrives
  assert.deepEqual(f.events.slice(4).map(e=>[e.type,e.code]),[['keydown','Numpad4'],['keyup','Numpad4']]);
  f.poll(f.pad(-0.8)); assert.equal(f.events.length,6);
  f.poll(f.pad()); f.poll(f.pad(0,0,[12])); assert.equal(f.events.at(-1).code,'ArrowUp');
});

test('fullscreen unrelated to the game disarms; an in-dispatch transition aborts remaining edges',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.setOnEdge(e=>{
    if(e.type==='keydown' && e.code==='Numpad6') {
      f.setFullscreen(f.originalSurface);
      f.documentCallbacks.get('fullscreenchange')?.();
    }
  });
  f.poll(f.pad(0.8,0,[15,5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.sync.value,'0'); // no undelivered F2 selection
  f.setOnEdge(()=>{}); f.poll(f.pad()); f.poll(f.pad(0,0,[15]));
  f.setFullscreen({contains:()=>false}); f.documentCallbacks.get('fullscreenchange')?.();
  assert.deepEqual(f.events.slice(2).map(e=>[e.type,e.code]),[['keydown','ArrowRight'],['keyup','ArrowRight']]);
  assert.equal(f.canceled(),1); assert.equal(f.sync.value,'');
  assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  f.setFullscreen(null); f.bridge.start(0); f.poll(f.pad(0,0,[15])); assert.equal(f.events.length,4);
  f.poll(f.pad()); f.poll(f.pad(0,0,[15])); assert.equal(f.events.at(-1).type,'keydown');
});

test('inactive controller cannot inherit a prisoner selection from a replacement game surface',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true); f.bridge.start(0);
  f.poll(f.pad()); f.poll(f.pad(0,0,[5])); f.poll(f.pad());
  assert.equal(f.sync.value,'1');
  f.bridge.stop();
  f.setSurface(f.surface('replacement'));
  const n=f.events.length;
  // Use actual Enable handler: it must not convert a stale dropdown into
  // a new operator assertion for the replacement canvas.
  f.controls.children[1].listeners.get('click')();
  f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'');
  assert.equal(f.events.length,n);
  assert.equal(f.controls.children.at(-1).textContent,'Controller active; select current prisoner');
  f.poll(f.pad()); f.poll(f.pad(0.8)); // movement is still available
  assert.equal(f.events.at(-1).code,'Numpad6');
  assert.equal(f.targets.at(-1),'replacement');
  f.poll(f.pad());
  f.trustedKey('F3'); // explicit selection on the replacement canvas
  f.controls.children[1].listeners.get('click')();
  f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'3');
  assert.equal(f.events.at(-1).code,'F4');
  assert.equal(f.targets.at(-1),'replacement');
});

test('inactive selection remains valid on the same surface, but not on a missing one',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  f.bridge.start(0); f.poll(f.pad()); f.bridge.stop();
  f.controls.children[1].listeners.get('click')();
  f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'1');
  f.bridge.stop();
  f.setSurface(null);
  f.sync.value='2'; f.sync.listeners.get('change')();
  assert.equal(f.sync.value,'');
  f.setSurface(f.surface('replacement'));
  f.controls.children[1].listeners.get('click')();
  f.poll(f.pad()); const n=f.events.length;
  f.poll(f.pad(0,0,[5])); assert.equal(f.events.length,n);
  // A deliberate selector assertion on the currently visible replacement
  // may establish a new baseline while the controller is off.
  f.sync.value='2'; f.sync.listeners.get('change')();
  f.controls.children[1].listeners.get('click')();
  f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
  assert.equal(f.sync.value,'3');
  assert.equal(f.events.at(-1).code,'F4');
});

test('inactive same-node or ancestor detachment invalidates the selection before reactivation',()=>{
  for(const boundary of ['canvas','ancestor']) {
    for(const deliver of [false,true]) {
      const f=fixture(); f.bridge.mount(); f.userActivation(true);
      f.bridge.start(0); f.poll(f.pad()); f.bridge.stop();
      assert.equal(f.sync.value,'0');
      const node=boundary==='canvas'?f.originalSurface:f.wrapper;
      // Removed and restored between activations: current node identity,
      // visibility and geometry are identical. Test both queued records
      // and normal observer delivery before the next Enable.
      f.removeRecord(node.parentNode,node);
      if(deliver) f.deliverRecords();
      f.controls.children[1].listeners.get('click')();
      f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
      assert.equal(f.sync.value,'');
      assert.equal(f.events.length,0);
      f.poll(f.pad()); f.poll(f.pad(0.8));
      assert.equal(f.events.at(-1).code,'Numpad6');
      f.poll(f.pad());
      f.trustedKey('F3');
      f.controls.children[1].listeners.get('click')();
      f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
      assert.equal(f.sync.value,'3');
      assert.equal(f.events.at(-1).code,'F4');
    }
  }
});

test('inactive native hidden handoff invalidates selection even if the same surface is restored',()=>{
  for(const boundary of ['canvas','ancestor']) {
    for(const deliver of [false,true]) {
      const f=fixture(); f.bridge.mount(); f.userActivation(true);
      f.bridge.start(0); f.poll(f.pad()); f.bridge.stop();
      assert.equal(f.sync.value,'0');
      // A hidden/unhidden host control outside the game ancestry must not
      // invalidate the current prisoner assertion.
      f.attributeRecord({},'hidden'); f.deliverRecords();
      assert.equal(f.sync.value,'0');
      const node=boundary==='canvas'?f.originalSurface:f.wrapper;
      f.attributeRecord(node,'hidden'); f.attributeRecord(node,'hidden');
      if(deliver) { f.deliverRecords(); assert.equal(f.sync.value,''); }
      f.controls.children[1].listeners.get('click')();
      f.poll(f.pad()); f.poll(f.pad(0,0,[5]));
      assert.equal(f.sync.value,'');
      assert.deepEqual(f.events,[]);
      // Movement remains available with no guessed nation. Explicitly
      // resyncing with the visible guest is sufficient to re-enable cycling.
      f.poll(f.pad()); f.poll(f.pad(0.8)); f.poll(f.pad());
      assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
        ['keydown','Numpad6'],['keyup','Numpad6']]);
      f.trustedKey('F3');
      f.controls.children[1].listeners.get('click')();
      f.poll(f.pad()); f.poll(f.pad(0,0,[5])); f.poll(f.pad());
      assert.equal(f.sync.value,'3');
      assert.deepEqual(f.events.slice(-2).map(e=>[e.type,e.code]),[
        ['keydown','F4'],['keyup','F4']]);
    }
  }
});

test('unrelated inactive DOM removal does not invalidate selection; obsolete observer cannot clear a fresh assertion',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  f.bridge.start(0); f.poll(f.pad()); f.bridge.stop();
  f.removeRecord(f.wrapper,{}); f.deliverRecords();
  f.controls.children[1].listeners.get('click')(); f.poll(f.pad());
  f.poll(f.pad(0,0,[5])); assert.equal(f.sync.value,'1');
  f.bridge.stop();
  const previousObservers=[...f.observers];
  f.trustedKey('F3'); assert.equal(f.sync.value,'2');
  for(const observer of previousObservers)
    observer.callback([{removedNodes:[f.originalSurface]}]);
  assert.equal(f.sync.value,'2');
  f.controls.children[1].listeners.get('click')(); f.poll(f.pad());
  f.poll(f.pad(0,0,[5])); assert.equal(f.sync.value,'3');
});


test('controller API denial during Enable is contained and a new neutral activation can recover',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  const enable=f.controls.children[1].listeners.get('click');
  const status=f.controls.children.at(-1);
  f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
  const stale=f.callback();
  // Native Permissions Policy can make getGamepads throw SecurityError.
  f.denyAccess(new Error('disallowed by permissions policy'));
  assert.doesNotThrow(enable);
  assert.match(status.textContent,/Controller API unavailable/);
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
  f.denyAccess(null);
  f.setPad(f.pad(0.8,0,[15])); stale(); assert.equal(f.events.length,4);
  enable(); f.poll(f.pad(0.8,0,[15])); assert.equal(f.events.length,4);
  assert.match(status.textContent,/Release controller buttons/);
  f.poll(f.pad()); f.poll(f.pad(0.8)); assert.equal(f.events.at(-1).code,'Numpad6');
  assert.equal(f.events.at(-1).type,'keydown');
});

test('controller API denial during polling releases the old keys and explicitly reports interruption',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
  const stale=f.callback();
  f.denyAccess(new Error('disallowed by permissions policy')); stale();
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.match(f.controls.children.at(-1).textContent,/Controller API unavailable/);
  f.denyAccess(null); f.setPad(f.pad(0.8)); stale(); assert.equal(f.events.length,4);
});


test('an access failure during the second activation snapshot remains distinct from no detected pad',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  const enable=f.controls.children[1].listeners.get('click'), status=f.controls.children.at(-1);
  let reads=0; f.denyAccess(()=>{if(++reads===2) throw Error('permission revoked');});
  enable(); assert.equal(reads,2);
  assert.match(status.textContent,/Controller API unavailable/);
  assert.equal(f.events.length,0); assert.equal(f.callback(),undefined);
  f.denyAccess(null); f.setPad(undefined); enable();
  assert.equal(status.textContent,'No standard controller detected');
  f.setPad(f.pad()); enable(); f.poll(f.pad()); f.poll(f.pad(0,0,[15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','ArrowRight']]);
});


test('Enable rejects a different controller in the same slot between the two activation reads',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  const enable=f.controls.children[1].listeners.get('click'), status=f.controls.children.at(-1);
  const replacement={...f.pad(),id:'replacement synthetic fixture'};
  let reads=0;
  f.denyAccess(()=>{if(++reads===2) f.setPad(replacement);});
  enable();
  assert.equal(reads,2);
  assert.match(status.textContent,/Controller selection changed/);
  assert.equal(f.callback(),undefined);
  assert.deepEqual(f.events,[]);
  // A new click and genuinely neutral snapshot permit explicit use.
  f.denyAccess(null);
  f.setPad({...replacement,axes:[0.8,0,0,0]}); enable();
  f.poll({...replacement,axes:[0.8,0,0,0]});
  assert.equal(f.events.length,0);
  f.poll(replacement);
  f.poll({...replacement,axes:[0.8,0,0,0]});
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Numpad6']]);
});

test('Enable rejects an additional standard controller appearing before the second activation read',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  const enable=f.controls.children[1].listeners.get('click'), status=f.controls.children.at(-1);
  let reads=0; f.denyAccess(()=>{if(++reads===2)
    f.setAdditionalPad({...f.pad(),index:1,id:'additional synthetic fixture'});
  });
  enable();
  assert.equal(reads,2);
  assert.match(status.textContent,/Controller selection changed/);
  assert.equal(f.callback(),undefined);
  assert.equal(f.events.length,0);
  f.denyAccess(null); enable();
  assert.equal(status.textContent,'Connect only one standard controller');
  f.setAdditionalPad(undefined); enable();
  f.poll(f.pad()); f.poll(f.pad(0,0,[15]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','ArrowRight']]);
});

test('a long synchronous keydown does not deliver later inventory or prisoner edges from the stale poll',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  f.bridge.start(0); f.poll(f.pad());
  f.setOnEdge(e=>{if(e.type==='keydown' && e.code==='Numpad6') f.advance(251);});
  f.poll(f.pad(0.8,0,[15,5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.sync.value,'0'); // no selection key was sent
  assert.equal(f.canceled(),1);
  assert.match(f.controls.children.at(-1).textContent,/polling interrupted/);
  f.setOnEdge(()=>{});
  const stale = f.callback();
  stale(); assert.equal(f.events.length,2);
  f.bridge.start(0);
  f.poll(f.pad(0.8,0,[15,5])); assert.equal(f.events.length,2);
  f.poll(f.pad()); f.poll(f.pad(0,0,[15,5]));
  assert.deepEqual(f.events.slice(2).map(e=>[e.type,e.code]),[
    ['keydown','ArrowRight'],['keydown','F2']]);
});

test('a delayed release cannot send a new opposite-direction or action edge from the stale poll',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8,0,[15]));
  f.setOnEdge(e=>{if(e.type==='keyup' && e.code==='Numpad6') f.advance(251);});
  f.poll(f.pad(-0.8,0,[13]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],
    ['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.equal(f.canceled(),1);
  assert.match(f.controls.children.at(-1).textContent,/polling interrupted/);
});

test('a slow enumeration never arms or sends an already stale gamepad snapshot',()=>{
  for(const arm of [false,true]){
    const f=fixture(); f.bridge.mount(); f.userActivation(true);
    f.bridge.start(0);
    if(!arm) f.poll(f.pad());
    f.denyAccess(()=>f.advance(251));
    f.poll(arm ? f.pad() : f.pad(0.8,0,[15,5]));
    assert.deepEqual(f.events,[]);
    assert.equal(f.canceled(),1);
    assert.match(f.controls.children.at(-1).textContent,/polling interrupted/);
    f.denyAccess(null);
    f.poll(f.pad(0.8)); assert.equal(f.events.length,0);
  }
});

test('ordinary synchronous dispatch below the interruption threshold preserves mappings',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  f.bridge.start(0); f.poll(f.pad());
  f.setOnEdge(e=>{if(e.type==='keydown') f.advance(5);});
  f.poll(f.pad(0.8,0,[15,5]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keydown','F2']]);
  assert.equal(f.canceled(),0);
});

test('controller refuses offscreen input and requires explicit neutral rearm after viewport panning',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  const original=f.originalSurface;
  original.x=390; // exactly touches the right viewport edge
  assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  original.x=-299; // one CSS pixel is geometrically visible
  f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0.8));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Numpad6']]);
  f.viewport.offsetLeft=1;
  f.poll(f.pad(0.8));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.match(f.controls.children.at(-1).textContent,/surface changed/);
  f.viewport.offsetLeft=0;
  f.bridge.start(0); f.poll(f.pad(0.8)); assert.equal(f.events.length,2);
  f.poll(f.pad()); f.poll(f.pad(0.8));
  assert.equal(f.events.at(-1).type,'keydown');
});
test('controller refuses invalid visual-viewport geometry and no-overlap on either axis',()=>{
  const f=fixture(); f.userActivation(true);
  for(const change of [
    {offsetLeft:NaN},{width:0},{height:Infinity},{offsetTop:150},{offsetLeft:300}
  ]) {
    Object.assign(f.viewport,{width:390,height:844,offsetLeft:0,offsetTop:0},change);
    assert.throws(()=>f.bridge.start(0),/surface unavailable/);
  }
});

test('focus or visibility loss during one dispatch releases that key before any further gameplay edges',()=>{
  for(const lose of [f=>f.focus(false),f=>f.visible(false)]){
    const f=fixture(); f.bridge.mount(); f.userActivation(true);
    f.bridge.start(0); f.poll(f.pad());
    f.setOnEdge(e=>{if(e.type==='keydown' && e.code==='Numpad6') lose(f);});
    // Change document state synchronously but defer the lifecycle notification:
    // the remainder of this poll must not send action/selection edges.
    f.poll(f.pad(0.8,0,[15,5]));
    assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
      ['keydown','Numpad6'],['keyup','Numpad6']]);
    assert.equal(f.canceled(),1);
    assert.match(f.controls.children.at(-1).textContent,/focus or visibility lost/);
    assert.equal(f.sync.value,'0');
    f.setOnEdge(()=>{}); f.focus(true); f.visible(true);
    f.poll(f.pad(0.8,0,[15,5])); assert.equal(f.events.length,2);
    f.bridge.start(0); f.poll(f.pad(0.8)); assert.equal(f.events.length,2);
    f.poll(f.pad()); f.poll(f.pad(0,0,[15]));
    assert.equal(f.events.at(-1).code,'ArrowRight');
    assert.equal(f.events.at(-1).type,'keydown');
  }
});

test('document focus lost during release cancels the rest of an analog reversal and inventory action',()=>{
  const f=fixture(); f.bridge.mount(); f.userActivation(true);
  f.bridge.start(0); f.poll(f.pad()); f.poll(f.pad(0.8,0,[15]));
  f.setOnEdge(e=>{if(e.type==='keyup' && e.code==='Numpad6') f.focus(false);});
  f.poll(f.pad(-0.8,0,[13]));
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keydown','ArrowRight'],['keyup','Numpad6'],['keyup','ArrowRight']]);
  assert.equal(f.canceled(),1);
  assert.match(f.controls.children.at(-1).textContent,/focus or visibility lost/);
});

test('original top-row movement and action keys relinquish controller ownership before native input',()=>{
  // The exact Web runtime maps KP_2/4/5/6/8 onto SDL digit scancodes.
  // Both physical keyboard spellings therefore reach the same guest keys.
  for (const [digit,padState] of [
    [2,f=>f.pad(0,0.8)],[4,f=>f.pad(-0.8)],[5,f=>f.pad(0,0,[0])],
    [6,f=>f.pad(0.8)],[8,f=>f.pad(0,-0.8)]
  ]) {
    const f=fixture(); f.userActivation(true); f.bridge.start(0); f.poll(f.pad());
    f.poll(padState(f)); const stale=f.callback(), code='Digit'+digit;
    assert.deepEqual(f.events.map(e=>[e.type,e.code]),[['keydown','Numpad'+digit]]);
    // An untrusted alias does not acquire keyboard ownership.
    f.callbacks.get('keydown')({type:'keydown',code,isTrusted:false});
    assert.equal(f.canceled(),0);
    f.callbacks.get('keydown')({type:'keydown',code,isTrusted:true});
    assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
      ['keydown','Numpad'+digit],['keyup','Numpad'+digit]]);
    assert.equal(f.canceled(),1);
    assert.throws(()=>f.bridge.start(0),/Release gameplay keyboard keys/);
    stale(); assert.equal(f.events.length,2);
    f.callbacks.get('keyup')({type:'keyup',code,isTrusted:false});
    assert.throws(()=>f.bridge.start(0),/Release gameplay keyboard keys/);
    f.callbacks.get('keyup')({type:'keyup',code,isTrusted:true});
    f.bridge.start(0);
    f.poll(padState(f)); assert.equal(f.events.length,2);
    f.poll(f.pad()); f.poll(padState(f));
    assert.deepEqual(f.events.at(-1).code,'Numpad'+digit);
    assert.equal(f.events.at(-1).type,'keydown');
  }
});

test('top-row and keypad holds are tracked separately and orphan native digit release disarms',()=>{
  const f=fixture(); f.userActivation(true);
  const native=(type,code)=>f.callbacks.get(type)({type,code,isTrusted:true});
  native('keydown','Digit6'); native('keydown','Numpad6');
  assert.throws(()=>f.bridge.start(0),/Release gameplay keyboard keys/);
  native('keyup','Numpad6');
  assert.throws(()=>f.bridge.start(0),/Release gameplay keyboard keys/);
  native('keyup','Digit6'); f.bridge.start(0); f.poll(f.pad());
  f.poll(f.pad(0.8));
  native('keyup','Digit1'); assert.equal(f.events.length,1); // not a bound digit
  native('keyup','Digit6'); // orphan release after an unobserved physical hold
  assert.deepEqual(f.events.map(e=>[e.type,e.code]),[
    ['keydown','Numpad6'],['keyup','Numpad6']]);
  assert.equal(f.canceled(),1);
});
