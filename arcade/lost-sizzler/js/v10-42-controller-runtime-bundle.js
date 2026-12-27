/* Generated from fourteen controller modules. Source identity 893bca7cd8c3a6e6f81439439b35aaced2d1d4eccc1f21b2802df7badbe8d45d */
(()=>{
"use strict";
const build="893bca7cd8c3a6e6f81439439b35aaced2d1d4eccc1f21b2802df7badbe8d45d";
const key="CCGDungeonControllerRuntime";
if(Object.prototype.hasOwnProperty.call(globalThis,key)){if(globalThis[key]?.build===build)return;throw Error("Incompatible controller runtime already loaded");}
const modules=Object.create(null);
modules["controller-profiles"]=(()=>{
/* Detached DC-PAD prototype. No production input, save or DOM ownership. */
const DEADZONE_PRESETS=Object.freeze([.25,.28,.35,.45,.55]);
const DEFAULT_DEADZONE=.28;
const STORAGE_KEY='ccg-dungeon-controller-profiles-v1';
const VERSION=1, MAX_PROFILES=32, MAX_BYTES=65536;
const RESERVED=new Set([12,13,14,15]); // existing fixed D-pad owner
const DEFAULTS=[Object.freeze({fire:0,dash:5,potion:2,utility:1,teleport:3,door:4,banish:6,inventory:8,pause:9}),Object.freeze({fire:0,dash:5,potion:2,inventory:8,pause:9})];
function descriptor(slot,pad){
  if(![0,1].includes(slot)||!pad||!Number.isInteger(pad.buttons?.length)||pad.buttons.length<0||pad.buttons.length>256||!Number.isInteger(pad.axes?.length)||pad.axes.length>64)return null;
  const id=String(pad.id||''),mapping=String(pad.mapping||'');
  if(id.length>512||mapping.length>64)return null;
  return {slot,id,mapping,buttons:pad.buttons.length,axes:pad.axes.length};
}
function validDescriptor(d){return d&&[0,1].includes(d.slot)&&typeof d.id==='string'&&d.id.length<=512&&typeof d.mapping==='string'&&d.mapping.length<=64&&Number.isInteger(d.buttons)&&d.buttons>=0&&d.buttons<=256&&Number.isInteger(d.axes)&&d.axes>=0&&d.axes<=64;}
function identity(d){return JSON.stringify([d.slot,d.id,d.mapping,d.buttons,d.axes]);}
function defaults(d){return Object.fromEntries(Object.entries(DEFAULTS[d.slot]).map(([a,b])=>[a,b<d.buttons?b:null]));}
function validated(d,proposal){
  if(!proposal||typeof proposal!=='object'||Array.isArray(proposal))return null;
  const keys=Object.keys(DEFAULTS[d.slot]),seen=new Set(),out={};
  if(Object.keys(proposal).length!==keys.length)return null;
  for(const action of keys){
    if(!Object.hasOwn(proposal,action))return null;
    const b=proposal[action];
    if(b!==null&&(!Number.isInteger(b)||b<0||b>=d.buttons||RESERVED.has(b)||seen.has(b)))return null;
    if(b!==null)seen.add(b);out[action]=b;
  }
  return out;
}
function createControllerProfiles(storage){
  const profiles=new Map();let loadStatus='empty';
  try{
    const raw=storage?.getItem(STORAGE_KEY);
    if(raw!=null){
      if(typeof raw!=='string'||raw.length>MAX_BYTES)throw Error('size');
      const record=JSON.parse(raw);
      if(record?.version!==VERSION||!Array.isArray(record.profiles)||record.profiles.length>MAX_PROFILES)throw Error('schema');
      const pending=new Map();
      for(const row of record.profiles){
        if(!validDescriptor(row?.device))throw Error('device');
        const d=row.device,k=identity(d),map=validated(d,row.bindings);
        if(!map||pending.has(k)|| (row.deadzone!==undefined&&!DEADZONE_PRESETS.includes(row.deadzone)))throw Error('bindings');
        pending.set(k,{device:{slot:d.slot,id:d.id,mapping:d.mapping,buttons:d.buttons,axes:d.axes},bindings:map,deadzone:row.deadzone??DEFAULT_DEADZONE});
      }
      for(const [k,v] of pending)profiles.set(k,v);
      loadStatus='loaded';
    }
  }catch(_){loadStatus='unavailable-or-invalid';}
  function persist(next){
    try{
      if(!storage||typeof storage.setItem!=='function')return false;
      const raw=JSON.stringify({version:VERSION,profiles:[...next.values()]});
      if(raw.length>MAX_BYTES)return false;
      storage.setItem(STORAGE_KEY,raw);return true;
    }catch(_){return false;}
  }
  function get(slot,pad){const d=descriptor(slot,pad);return d?{...(profiles.get(identity(d))?.bindings||defaults(d))}:null;}
  function set(slot,pad,proposal){
    const d=descriptor(slot,pad),map=d&&validated(d,proposal);if(!map)return{ok:false,persisted:false,reason:'invalid'};
    const k=identity(d);if(!profiles.has(k)&&profiles.size>=MAX_PROFILES)return{ok:false,persisted:false,reason:'profile-limit'};
    const next=new Map(profiles),row={device:d,bindings:map,deadzone:profiles.get(k)?.deadzone??DEFAULT_DEADZONE};next.set(k,row);
    const persisted=persist(next);profiles.set(k,row);
    return{ok:true,persisted,reason:persisted?'saved':'session-only'};
  }
  function getDeadzone(slot,pad){const d=descriptor(slot,pad);return d?(profiles.get(identity(d))?.deadzone??DEFAULT_DEADZONE):null;}
  function setDeadzone(slot,pad,value){
    const d=descriptor(slot,pad);if(!d||!DEADZONE_PRESETS.includes(value))return{ok:false,persisted:false,reason:'invalid'};
    const k=identity(d);if(!profiles.has(k)&&profiles.size>=MAX_PROFILES)return{ok:false,persisted:false,reason:'profile-limit'};
    const row={device:d,bindings:get(slot,pad),deadzone:value},next=new Map(profiles);next.set(k,row);
    const persisted=persist(next);profiles.set(k,row);return{ok:true,persisted,reason:persisted?'saved':'session-only'};
  }
  function reset(slot,pad){
    const d=descriptor(slot,pad);if(!d)return{ok:false,persisted:false,reason:'invalid'};
    const k=identity(d),next=new Map(profiles);next.delete(k);
    const persisted=persist(next);profiles.delete(k);
    return{ok:true,persisted,reason:persisted?'saved':'session-only'};
  }
  return Object.freeze({get,set,getDeadzone,setDeadzone,reset,loadStatus,get count(){return profiles.size;}});
}

return Object.freeze({DEADZONE_PRESETS,DEFAULT_DEADZONE,STORAGE_KEY,createControllerProfiles});
})();
modules["controller-capture"]=(()=>{
/* Detached DC-PAD capture transaction. No DOM, game actions or save ownership. */
const reserved=new Set([12,13,14,15]);
const pressed=b=>Boolean(b&&(b.pressed||Number(b.value)>.55));
const neutral=p=>!Array.from(p.buttons||[]).some(pressed)&&Array.from(p.axes||[]).every(a=>Number.isFinite(a)&&Math.abs(a)<.28);
const identity=p=>p&&p.connected!==false?JSON.stringify([p.index,String(p.id||''),String(p.mapping||''),p.buttons?.length,p.axes?.length]):null;
function createCapture(profiles){
  let session=null;
  function status(){return session?{phase:session.phase,action:session.action,button:session.button??null,conflict:session.conflict??null,reason:session.reason??null}: {phase:'idle'};}
  function begin(slot,pad,action){
    const bindings=profiles.get(slot,pad),id=identity(pad);
    if(!id||!bindings||!Object.hasOwn(bindings,action))return false;
    session={slot,id,action,base:bindings,phase:'release'};return true;
  }
  function same(pad){return session&&identity(pad)===session.id;}
  function fail(reason){session.phase='cancelled';session.reason=reason;return status();}
  function poll(pad){
    if(!session||!['release','capture','retry-release'].includes(session.phase))return status();
    if(!same(pad))return fail('device-changed');
    if(session.phase!=='capture'){
      if(neutral(pad)){session.phase='capture';session.reason=null;}return status();
    }
    const down=Array.from(pad.buttons||[],(b,i)=>pressed(b)?i:-1).filter(i=>i>=0);
    if(!down.length)return status();
    if(down.length!==1||reserved.has(down[0])||!Array.from(pad.axes||[]).every(a=>Number.isFinite(a)&&Math.abs(a)<.28)){
      session.phase='retry-release';session.reason='choose-one-action-button';return status();
    }
    session.button=down[0];session.conflict=Object.keys(session.base).find(a=>a!==session.action&&session.base[a]===session.button)??null;
    session.phase=session.conflict?'conflict':'review';return status();
  }
  function unassign(){if(!session||!['release','capture','retry-release','review','conflict'].includes(session.phase))return false;session.button=null;session.conflict=null;session.phase='review';return true;}
  function acceptSwap(){if(session?.phase!=='conflict')return false;session.phase='review';return true;}
  function apply(pad){
    if(session?.phase!=='review')return{ok:false,reason:'not-reviewed'};
    if(!same(pad)){fail('device-changed');return{ok:false,reason:'device-changed'};}
    if(!neutral(pad))return{ok:false,reason:'release-controls'};
    const live=profiles.get(session.slot,pad);
    if(!live||Object.keys(session.base).some(a=>live[a]!==session.base[a])){fail('profile-changed');return{ok:false,reason:'profile-changed'};}
    const next={...session.base,[session.action]:session.button};
    if(session.conflict)next[session.conflict]=session.base[session.action];
    const result=profiles.set(session.slot,pad,next);
    if(result.ok){session.phase='applied';session.reason=result.reason;}
    return result;
  }
  function cancel(){if(session){session.phase='cancelled';session.reason='user-cancelled';}return status();}
  return Object.freeze({begin,poll,unassign,acceptSwap,apply,cancel,status});
}

return Object.freeze({createCapture});
})();
modules["controller-slots"]=(()=>{
// Detached DC-PAD slot-routing prototype. No DOM, polling or gameplay ownership.
// The caller must release source-specific held inputs on identity/context change,
// and apply the neutral-rearm gate before dispatching any mapped action.
function padIdentity(pad) {
  if (!pad || pad.connected === false || !Number.isSafeInteger(pad.index) || pad.index < 0) return null;
  return JSON.stringify([pad.index, String(pad.id ?? ''), String(pad.mapping ?? ''), pad.axes?.length ?? 0, pad.buttons?.length ?? 0]);
}
function createControllerSlots() {
  const slots = [null, null];
  const previous = [null, null];
  function snapshot(pads) {
    const candidates = new Map();
    const duplicates = new Set();
    for (const pad of Array.from(pads ?? [])) {
      const key = padIdentity(pad);
      if (key === null) continue;
      // Ambiguous browser snapshot: do not deliver input from that index.
      if (candidates.has(pad.index)) duplicates.add(pad.index);
      else candidates.set(pad.index, { key, pad });
    }
    for (const index of duplicates) candidates.delete(index);
    return [...candidates.values()].sort((a, b) => a.pad.index - b.pad.index);
  }
  function sample(pads, { split = false, active = true } = {}) {
    const connected = snapshot(pads);
    // Reserve identities before assigning unused slots. A disconnected slot is
    // still reserved; a different controller cannot silently inherit its player.
    for (let slot = 0; slot < slots.length; slot++) {
      if (slots[slot] !== null) continue;
      const candidate = connected.find(entry => !slots.includes(entry.key));
      if (candidate) slots[slot] = candidate.key;
    }
    const result = slots.map((key, slot) => {
      const pad = active && (slot === 0 || split) ? connected.find(entry => entry.key === key)?.pad ?? null : null;
      const current = padIdentity(pad);
      const changed = previous[slot] !== current;
      const release = previous[slot] !== null && changed;
      previous[slot] = current;
      return { slot, key, pad, changed, release };
    });
    return result;
  }
  function assign(slot, pad, { allow = false } = {}) {
    if (!allow || !Number.isInteger(slot) || slot < 0 || slot > 1) return false;
    const key = padIdentity(pad);
    if (key === null || slots[1 - slot] === key) return false;
    slots[slot] = key;
    // Keep previous identity until sample() emits the required release.
    return true;
  }
  function swap({ allow = false } = {}) {
    if (!allow) return false;
    [slots[0], slots[1]] = [slots[1], slots[0]];
    return true;
  }
  function clear({ allow = false } = {}) {
    if (!allow) return false;
    slots.fill(null);
    return true;
  }
  return { sample, assign, swap, clear, reserved: () => [...slots] };
}

return Object.freeze({padIdentity,createControllerSlots});
})();
modules["input-ownership"]=(()=>{
// Detached input-source broker. The runtime must dispatch these transitions via
// its existing simulation owner; never dispatch a second synthetic attack.
function createInputOwnership() {
  const bySource = new Map(), byCode = new Map();
  const valid = v => typeof v === 'string' && v.length > 0;
  function replace(source, desired) {
    if (!valid(source) || !Array.isArray(desired) || !desired.every(valid)) throw new TypeError('Invalid source or keys');
    const next = new Set(desired), before = bySource.get(source) ?? new Set(), changes = [];
    // Update atomically before the caller handles edges (direction changes).
    for (const code of before) if (!next.has(code)) {
      const owners = byCode.get(code); owners.delete(source);
      if (!owners.size) { byCode.delete(code); changes.push({code, down:false}); }
    }
    for (const code of next) if (!before.has(code)) {
      let owners = byCode.get(code);
      if (!owners) { owners = new Set(); byCode.set(code, owners); changes.push({code, down:true}); }
      owners.add(source);
    }
    if (next.size) bySource.set(source,next); else bySource.delete(source);
    return changes;
  }
  function set(source, code, down) {
    if (!valid(code) || typeof down !== 'boolean') throw new TypeError('Invalid key transition');
    const next = new Set(bySource.get(source)); if (down) next.add(code); else next.delete(code);
    return replace(source,[...next]);
  }
  function clear() {
    const changes = [...byCode.keys()].map(code=>({code,down:false}));
    byCode.clear(); bySource.clear(); return changes;
  }
  return {replace,set,release:source=>replace(source,[]),clear,held:code=>byCode.has(code),keys:()=>[...byCode.keys()],sources:code=>[...(byCode.get(code)??[])]};
}
// Standard Gamepad API only: extra nonstandard axes must be calibrated, not
// guessed. Resting triggers are buttons in the standard mapping.
function standardNeutral(pad) {
  if (!pad || pad.connected===false || pad.mapping !== 'standard' || !pad.axes || !pad.buttons || pad.axes.length<2 || pad.buttons.length<1) return false;
  return Array.from(pad.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<.20) && Array.from(pad.buttons).every(b=>b && b.pressed===false && Number.isFinite(b.value)&&b.value>=0&&b.value<.25);
}
// Call each animation frame, including menus, and on disconnect/blur. A neutral
// frame arms the next frame; it never emits input itself. Identity is supplied
// by the slot router. Nonstandard devices require an explicit calibrated test.
function createNeutralGate(neutral=standardNeutral) {
  let identity=null, armed=false;
  function reset(){identity=null;armed=false;}
  function sample({key,context,pad,active=true}) {
    if (!active||!pad||pad.connected===false||key==null){reset();return false;}
    const next=JSON.stringify([key,context]);
    if(next!==identity){identity=next;armed=false;}
    if(!armed){if(neutral(pad))armed=true;return false;}
    return true;
  }
  return {sample,reset};
}

return Object.freeze({createInputOwnership,standardNeutral,createNeutralGate});
})();
modules["controller-input-boundary"]=(()=>{
const {createControllerSlots}=modules["controller-slots"];
const {createInputOwnership,createNeutralGate}=modules["input-ownership"];
// Detached held-key boundary: consumes one snapshot, emits first-down/last-up
// edges. Menu actions, remap capture, action pulses and actual dispatch are
// intentionally left to the existing runtime owner in the integration pass.
function createControllerInputBoundary({mapHeld,neutral}={}) {
  if(typeof mapHeld!=='function')throw new TypeError('A validated held-action mapper is required');
  const slots=createControllerSlots(),input=createInputOwnership();
  const gates=[createNeutralGate(neutral),createNeutralGate(neutral)];
  const source=slot=>`pad:${slot}`;
  let previousContext=null;
  function releasePad(slot){gates[slot].reset();return input.release(source(slot));}
  function sample(pads,{split=false,active=true,context='playing'}={}){
    const changes=[];
    const contextKey=JSON.stringify([context,split]);
    const contextChanged=previousContext!==contextKey;
    previousContext=contextKey;
    for(const entry of slots.sample(pads,{split,active})){
      const {slot,pad,key,changed}=entry;
      if(changed||contextChanged||!active)changes.push(...releasePad(slot));
      const ready=gates[slot].sample({key,context:contextKey,pad,active:active&&context==='playing'});
      if(!ready){changes.push(...input.release(source(slot)));continue;}
      // Never allow an invalid mapper result to leave stale controller keys.
      try{changes.push(...input.replace(source(slot),mapHeld(pad,slot)));}
      catch(_){changes.push(...releasePad(slot));}
    }
    return changes;
  }
  function deviceEvent(index){
    const changes=[];
    // A same-model hotplug may retain the exact browser identity. Rearm its
    // reserved slot explicitly; keep other player and keyboard/touch inputs.
    for(const [slot,key] of slots.reserved().entries()){
      if(key!==null&&JSON.parse(key)[0]===index)changes.push(...releasePad(slot));
    }
    return changes;
  }
  function clear(){gates.forEach(g=>g.reset());previousContext=null;return input.clear();}
  function externalSet(sourceId,code,down){if(typeof sourceId!=='string'||sourceId.startsWith('pad:'))throw new TypeError('Reserved controller source');return input.set(sourceId,code,down);}
  return {sample,deviceEvent,clear,externalSet,externalRelease(id){if(typeof id!=='string'||id.startsWith('pad:'))throw new TypeError('Reserved controller source');return input.release(id);},held:input.held,keys:input.keys,padOwns(slot,code){return input.sources(code).includes(source(slot));},assign:slots.assign,swap:slots.swap,reserved:slots.reserved};
}

return Object.freeze({createControllerInputBoundary});
})();
modules["controller-action-runtime"]=(()=>{
/* Detached integration: profiles, capture, stable player slots, held keys and
 * one-shot actions. No timers, DOM, Gamepad polling or game-state mutation.
 * Caller supplies one snapshot and dispatches returned edges through ONE owner.
 */
const {createControllerProfiles,DEFAULT_DEADZONE}=modules["controller-profiles"];
const {createCapture}=modules["controller-capture"];
const {createControllerInputBoundary}=modules["controller-input-boundary"];
const {standardNeutral}=modules["input-ownership"];
const {padIdentity}=modules["controller-slots"];
const DEADZONE=DEFAULT_DEADZONE;
const MOVES=[['KeyA','KeyD','KeyW','KeyS'],['KeyJ','KeyL','KeyI','KeyK']];
const ACTIONS=[{fire:'Space',dash:'ShiftLeft',potion:'KeyE',utility:'KeyQ',teleport:'KeyR',door:'KeyC',banish:'KeyB',inventory:'Tab',pause:'KeyP'},{fire:'Enter',dash:'ControlRight',potion:'KeyO',inventory:'Tab',pause:'KeyP'}];
const pressed=b=>Boolean(b&&(b.pressed||b.value>.55));
function validatePad(p){return p?.mapping==='standard'&&p.connected!==false&&p.axes?.length>=2&&p.buttons?.length>=1&&Array.from(p.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<=1)&&Array.from(p.buttons).every(b=>b&&typeof b.pressed==='boolean'&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1);}
function axis(v,deadzone){return Math.abs(v)>=deadzone?Math.sign(v):0;}
function direction(v,negative,positive,deadzone){return negative||positive?Number(positive)-Number(negative):axis(v,deadzone);}
function createControllerActionRuntime({storage}={}){
  const profiles=createControllerProfiles(storage),capture=createCapture(profiles);
  const states=[null,null];let visited=new Set(),pulses=[],captureBarrier=false,captureSlot=null;
  function mapHeld(pad,slot){
    if(!validatePad(pad))throw Error('invalid or nonstandard controller snapshot');
    const bindings=profiles.get(slot,pad);if(!bindings)throw Error('invalid profile');
    const deadzone=profiles.getDeadzone(slot,pad);const signature=JSON.stringify([bindings,deadzone]);let state=states[slot];
    if(!state){state={signature,blocked:false,prior:new Set()};states[slot]=state;}
    if(state.signature!==signature){state.signature=signature;state.blocked=true;state.prior.clear();}
    visited.add(slot);
    if(state.blocked){if(standardNeutral(pad))state.blocked=false;return [];}
    const b=pad.buttons, [left,right,up,down]=MOVES[slot], held=[];
    const x=direction(pad.axes[0],pressed(b[14]),pressed(b[15]),deadzone),y=direction(pad.axes[1],pressed(b[12]),pressed(b[13]),deadzone);
    if(x<0)held.push(left);if(x>0)held.push(right);if(y<0)held.push(up);if(y>0)held.push(down);
    const current=new Set();
    for(const [action,button] of Object.entries(bindings)){
      if(button===null||!pressed(b[button]))continue;
      if(action==='fire'){held.push(ACTIONS[slot].fire);continue;}
      current.add(action);
      if(!state.prior.has(action))pulses.push({slot,action,code:ACTIONS[slot][action]});
    }
    state.prior=current;return held;
  }
  const boundary=createControllerInputBoundary({mapHeld});
  const captureActive=()=>!['idle','cancelled','applied'].includes(capture.status().phase);
  function sample(pads,options={}){
    visited=new Set();pulses=[];
    const inhibit=captureActive()||captureBarrier;captureBarrier=false;
    const keys=boundary.sample(pads,{...options,active:options.active!==false&&!inhibit});
    for(let slot=0;slot<2;slot++)if(!visited.has(slot))states[slot]=null;
    // Shared actions are global, not separate player commands. A single frame
    // may request pause or inventory once; pause wins if both are requested.
    // The runtime dispatcher must still honour actual mode transitions.
    const global=pulses.find(p=>p.action==='pause')||pulses.find(p=>p.action==='inventory');
    const personal=pulses.filter(p=>p.action!=='pause'&&p.action!=='inventory');
    return {keys,pulses:global?[global,...personal]:personal};
  }
  function deviceEvent(index){
    for(const [slot,key] of boundary.reserved().entries())if(key!==null&&JSON.parse(key)[0]===index){states[slot]=null;if(captureSlot===slot&&captureActive())capture.cancel();}
    return boundary.deviceEvent(index);
  }
  function beginCapture(slot,pad,action){
    if(captureActive()||boundary.reserved()[slot]!==padIdentity(pad)||!validatePad(pad))return false;
    if(!capture.begin(slot,pad,action))return false;
    captureSlot=slot;captureBarrier=true;return true;
  }
  function captureDeviceValid(pad){return validatePad(pad)&&boundary.reserved()[captureSlot]===padIdentity(pad);}
  return Object.freeze({sample,deviceEvent,clear(){states.fill(null);captureBarrier=true;if(captureActive())capture.cancel();return boundary.clear();},
    getProfile:profiles.get,setProfile:profiles.set,getDeadzone:profiles.getDeadzone,setDeadzone:profiles.setDeadzone,resetProfile:profiles.reset,profileLoadStatus:profiles.loadStatus,
    beginCapture,captureStatus:capture.status,pollCapture(pad){if(!captureDeviceValid(pad))return capture.cancel();return capture.poll(pad);},
    acceptSwap:capture.acceptSwap,unassign:capture.unassign,applyCapture(pad){if(!captureDeviceValid(pad)){capture.cancel();return{ok:false,reason:'device-changed'};}return capture.apply(pad);},cancelCapture:capture.cancel,
    externalSet:boundary.externalSet,externalRelease:boundary.externalRelease,held:boundary.held,keys:boundary.keys,padAttackHeld(slot){return boundary.padOwns(slot,ACTIONS[slot]?.fire);},
    assign(slot,pad,options){if(captureActive())return false;return boundary.assign(slot,pad,options);},swap(options){if(captureActive())return false;return boundary.swap(options);},reserved:boundary.reserved});
}

return Object.freeze({DEADZONE,createControllerActionRuntime});
})();
modules["controller-settings-navigation"]=(()=>{
/* Consume the host's existing snapshot; never start a second poller.
 * Fixed menu controls are deliberately independent of gameplay remapping.
 * Activate on release, not press: saving a binding requires neutral input.
 */
const {standardNeutral}=modules["input-ownership"];
const {padIdentity}=modules["controller-slots"];
function createSettingsNavigation(){
  let contextKey=null,armed=false,pending=null,lastDirection=null;
  function reset(){contextKey=null;armed=false;pending=null;lastDirection=null;}
  function sample(pad,{context='',enabled=true}={}){
    const id=padIdentity(pad);
    if(!enabled||!id||pad.mapping!=='standard'||!pad.connected||pad.axes?.length<2||!pad.buttons?.length||!Array.from(pad.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<=1)||!Array.from(pad.buttons).every(b=>b&&typeof b.pressed==='boolean'&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1)){reset();return null;}
    const key=JSON.stringify([id,context]);
    if(key!==contextKey){reset();contextKey=key;}
    if(!armed){if(standardNeutral(pad))armed=true;return null;}
    const pressed=i=>!!pad.buttons[i]&&(pad.buttons[i].pressed||pad.buttons[i].value>.55);
    const buttons=Array.from(pad.buttons,(b,i)=>pressed(i)?i:-1).filter(i=>i>=0);
    const x=(pressed(14)||pressed(15))?Number(pressed(15))-Number(pressed(14)):Math.abs(pad.axes[0])>=.6?Math.sign(pad.axes[0]):0;
    const y=(pressed(12)||pressed(13))?Number(pressed(13))-Number(pressed(12)):Math.abs(pad.axes[1])>=.6?Math.sign(pad.axes[1]):0;
    if(pending){
      const b=pending==='confirm'?0:1;
      if(standardNeutral(pad)){const action=pending;pending=null;return action;}
      if(buttons.some(i=>i!==b)||!pressed(b)||!Array.from(pad.axes).every(v=>Math.abs(v)<.20)){pending=null;armed=false;}
      return null;
    }
    if(buttons.length===1&&(buttons[0]===0||buttons[0]===1)&&Array.from(pad.axes).every(v=>Math.abs(v)<.20)){pending=buttons[0]===0?'confirm':'back';lastDirection=null;return null;}
    if(buttons.some(i=>i<12||i>15)||(x&&y)){armed=false;lastDirection=null;return null;}
    const direction=y<0?'up':y>0?'down':x<0?'left':x>0?'right':null;
    if(direction===lastDirection)return null;
    lastDirection=direction;return direction;
  }
  return Object.freeze({sample,reset});
}

return Object.freeze({createSettingsNavigation});
})();
modules["controller-settings"]=(()=>{
/* Detached UI for the existing single-snapshot controller action runtime.
 * No independent Gamepad polling or gameplay dispatch. The host MUST suspend
 * keyboard/touch/gameplay actions while isOpen() is true, and route onRelease
 * edges through its single input owner. Call update(pads) after runtime.sample.
 */
const {padIdentity}=modules["controller-slots"];
const {createSettingsNavigation}=modules["controller-settings-navigation"];
const {DEADZONE_PRESETS}=modules["controller-profiles"];
const names={fire:'Attack / fire',dash:'Dash',potion:'Use potion',utility:'Use utility item',teleport:'Teleport',door:'Close door',banish:'Banishment',inventory:'Inventory',pause:'Pause'};
const labels=['South (A / Cross)','East (B / Circle)','West (X / Square)','North (Y / Triangle)','Left shoulder','Right shoulder','Left trigger','Right trigger','View / Select','Menu / Start','Left stick press','Right stick press'];
const label=n=>n===null?'Unassigned':labels[n]??`Button ${n+1}`;
const activePhase=s=>!['idle','cancelled','applied'].includes(s.phase);
function createControllerSettings({runtime,document:doc=globalThis.document,onRelease,onModalChange,singlePlayer=false,keyboardShortcuts=null}={}){
  if(!runtime||!doc||typeof onRelease!=='function'||typeof onModalChange!=='function')throw new TypeError('Controller settings needs a runtime and host release/modal callbacks');
  let pads=[],slot=0,open=false,lastSignature='',notice='',confirmReset=false;
  const navigation=createSettingsNavigation();
  const clearNavigation=()=>navigation.reset();
  const onVisibility=()=>{if(doc.hidden)clearNavigation();};
  doc.defaultView?.addEventListener('blur',clearNavigation);doc.addEventListener('visibilitychange',onVisibility);
  const el=(tag,text,attrs={})=>{const node=doc.createElement(tag);if(text!=null)node.textContent=text;for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);return node;};
  const dialog=el('dialog',null,{'aria-labelledby':'ccg-pad-settings-title',class:'ccg-pad-settings'});
  const title=el('h2',singlePlayer?'Controls & keymap':'Controller settings',{id:'ccg-pad-settings-title',...(singlePlayer?{tabindex:'-1'}:{})});
  const intro=el('p',singlePlayer?'Configure your controller or open Keyboard shortcuts below. D-pad / stick moves; A / Cross selects and B / Circle goes back.':'Choose a player and change an action. Movement stays on the left stick or D-pad. In this menu, move with the D-pad or left stick, release A / Cross to select, and release B / Circle to go back. Use left or right on the player selector.');
  const selector=el('select',null,{'aria-label':'Player'});for(const i of singlePlayer?[0]:[0,1])selector.append(el('option',`Player ${i+1}`,{value:String(i)}));if(singlePlayer)selector.hidden=true;
  const device=el('p',null,{class:'ccg-pad-device'});
  const list=el('div',null,{class:'ccg-pad-bindings'});
  const deadzone=el('select',null,{'aria-label':'Movement deadzone'});for(const value of DEADZONE_PRESETS)deadzone.append(el('option',`${Math.round(value*100)}%${value===.28?' (default)':''}`,{value:String(value)}));
  const deadzoneRow=el('label','Analogue movement deadzone ');deadzoneRow.append(deadzone);
  const status=el('p',null,{role:'status','aria-live':'polite',class:'ccg-pad-status'});
  const controls=el('div',null,{class:'ccg-pad-buttons'});
  const footer=el('div',null,{class:'ccg-pad-buttons'});
  const button=(text,fn)=>{const b=el('button',text,{type:'button'});b.addEventListener('click',fn);return b;};
  const closeButton=button('Done',()=>close());
  const reset=button('Restore defaults',()=>{confirmReset=true;notice='';render(true);});
  footer.append(reset,closeButton);
  dialog.append(title,intro,selector,device,list,deadzoneRow,status,controls);
  if(keyboardShortcuts){
    const details=el('details',null,{class:'ccg-keyboard-shortcuts'}),summary=el('summary','Keyboard shortcuts');
    const help=el('p','Default keys always work, including during lessons. Assign optional extra gameplay keys below; touch controls are unchanged.');
    const keyList=el('div',null,{class:'ccg-pad-bindings'}),feedback=el('p',null,{role:'status','aria-live':'polite'});
    function renderKeys(){
      keyList.replaceChildren();
      for(const [action,defaultKey] of keyboardShortcuts.actions){
        const row=el('label',null,{class:'ccg-pad-binding'});row.append(el('span',action+' · '+defaultKey));
        const select=el('select',null,{'aria-label':'Extra key for '+action});
        select.append(el('option','None',{value:''}));
        const current=keyboardShortcuts.get(action);
        for(const key of keyboardShortcuts.keys){
          const option=el('option',key.slice(3),{value:key});option.disabled=key!==current&&keyboardShortcuts.isAssigned(key);select.append(option);
        }
        select.value=current||'';
        select.addEventListener('change',()=>{const result=keyboardShortcuts.set(action,select.value);feedback.textContent=result.ok?(result.persisted?'Extra key saved.':'Extra key changed for this session.'):'Key already assigned.';renderKeys();Array.from(keyList.querySelectorAll('select')).find(node=>node.getAttribute('aria-label')==='Extra key for '+action)?.focus({preventScroll:true});});
        row.append(select);keyList.append(row);
      }
    }
    const clear=button('Clear extra keys',()=>{const result=keyboardShortcuts.clear();feedback.textContent=result.persisted?'Extra keys cleared.':'Extra keys cleared for this session.';renderKeys();});
    details.append(summary,help,keyList,feedback,clear);dialog.append(details);renderKeys();
  }
  dialog.append(footer);doc.body.append(dialog);
  const selected=()=>{const key=runtime.reserved()[slot];const matches=pads.filter(p=>padIdentity(p)===key&&p&&p.connected!==false);return key!==null&&matches.length===1&&pads.filter(p=>p?.index===matches[0].index).length===1?matches[0]:null;};
  const supported=p=>p?.mapping==='standard'&&p.axes?.length>=2&&p.buttons?.length>=1&&Array.from(p.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<=1)&&Array.from(p.buttons).every(b=>b&&typeof b.pressed==='boolean'&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1);
  const refresh=()=>render(true);
  function render(force=false){
    if(!open)return;
    const p=selected(),usable=supported(p),bindings=usable?runtime.getProfile(slot,p):null,s=runtime.captureStatus(),capturing=activePhase(s);
    const sig=JSON.stringify([slot,padIdentity(p),usable,bindings,usable?runtime.getDeadzone(slot,p):null,s,notice,confirmReset]);if(!force&&sig===lastSignature)return;lastSignature=sig;
    // Keep focus on an equivalent action after a state update when possible.
    const previous=doc.activeElement?.dataset?.focusKey;
    device.textContent=p?`${p.id||'Controller'}${usable?'':' — standard mapping unavailable'}`:singlePlayer?'No controller detected. Connect a controller and press a button to activate it.':'No controller assigned to this player.';
    if(singlePlayer){deadzoneRow.hidden=!usable;reset.hidden=!usable;}
    deadzone.disabled=!usable||capturing||confirmReset;deadzone.value=String(usable?runtime.getDeadzone(slot,p):.28);selector.disabled=capturing||confirmReset;reset.disabled=!usable||capturing||confirmReset;
    list.replaceChildren();controls.replaceChildren();
    if(bindings)for(const [action,n] of Object.entries(bindings)){
      const row=el('div',null,{class:'ccg-pad-binding'});row.append(el('span',names[action]??action));
      const b=button(label(n),()=>{notice='';if(runtime.beginCapture(slot,selected(),action))refresh();else{notice='Cannot start capture for this controller.';refresh();}});b.dataset.focusKey=action;b.setAttribute('aria-label',`Change ${names[action]??action}: ${label(n)}`);b.disabled=capturing||confirmReset;row.append(b);list.append(row);
    }
    let message=notice||(!usable?(singlePlayer?(p?'This device cannot be safely remapped with the browser’s controller profile. Existing compatible controls remain available.':'Controller remapping requires a detected standard-mapped controller. You can still use touch or configure keyboard shortcuts below.'):'Connect a standard-mapped controller to configure this player.'):'Choose an action to change its button.');
    if(capturing){
      const action=names[s.action]??s.action;
      const add=(text,fn,key)=>{const b=button(text,fn);b.dataset.focusKey=key;controls.append(b);};
      if(s.phase==='release'||s.phase==='retry-release')message=s.phase==='retry-release'?'Release controls. Use one action button, not the D-pad or a combination.':`Release all buttons and sticks before changing ${action}.`;
      if(s.phase==='capture')message=`Press one action button for ${action}.`;
      if(s.phase==='conflict'){message=`${label(s.button)} is assigned to ${names[s.conflict]??s.conflict}. Swap assignments?`;add('Swap assignments',()=>{runtime.acceptSwap();refresh();},'swap');}
      if(s.phase==='review'){message=`${action}: ${label(s.button)}. Release controls, then save.`;add('Save assignment',()=>{const result=runtime.applyCapture(selected());notice=result.ok?(result.persisted?'Assignment saved.':'Assignment changed for this session only.'):(result.reason==='release-controls'?'Release all controls before saving.':`Assignment not saved: ${result.reason}.`);refresh();},'save');}
      if(s.phase!=='review')add('Unassign action',()=>{runtime.unassign();refresh();},'unassign');
      add('Cancel change',()=>{runtime.cancelCapture();notice='Assignment unchanged.';refresh();},'cancel');
    }else if(confirmReset){message='Restore default action buttons and movement deadzone for this player and controller?';controls.append(button('Confirm reset',()=>{const result=runtime.resetProfile(slot,selected());confirmReset=false;notice=result.ok?(result.persisted?'Default assignments restored.':'Defaults restored for this session only.'):'Could not restore defaults.';refresh();}),button('Keep assignments',()=>{confirmReset=false;refresh();}));}
    if(s.phase==='review'&&notice)message=notice;
    status.textContent=message;
    const equivalent=previous&&Array.from(dialog.querySelectorAll('[data-focus-key]')).find(b=>b.dataset.focusKey===previous&&!b.disabled);
    if(equivalent)equivalent.focus({preventScroll:true});else if(capturing&&!dialog.contains(doc.activeElement))controls.querySelector('button')?.focus({preventScroll:true});
  }
  function update(snapshot){
    pads=Array.from(snapshot??[]).filter(Boolean);if(!open)return;
    const s=runtime.captureStatus();if(activePhase(s)){runtime.pollCapture(selected());if(runtime.captureStatus().phase==='cancelled')notice='Controller changed or disconnected; assignment cancelled.';}render();
    const phase=runtime.captureStatus().phase;
    // P1 normally owns settings navigation; P2 may operate the UI when P1 is absent.
    // This never changes either player's gameplay reservation.
    const menuPad=runtime.reserved().map(key=>{const matches=pads.filter(p=>padIdentity(p)===key&&p?.connected!==false);return key!==null&&matches.length===1&&pads.filter(p=>p.index===matches[0].index).length===1?matches[0]:null;}).find(Boolean);
    const command=navigation.sample(menuPad,{context:JSON.stringify([slot,phase,confirmReset]),enabled:!doc.hidden&&!['release','capture','retry-release'].includes(phase)});
    if(!command)return;
    if(command==='back'){
      if(activePhase(runtime.captureStatus())){runtime.cancelCapture();notice='Assignment unchanged.';render(true);}
      else if(confirmReset){confirmReset=false;render(true);}else close();return;
    }
    const available=Array.from(dialog.querySelectorAll('button:not([disabled]),select:not([disabled]),summary')).filter(node=>node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden');
    if(!available.length)return;
    const focused=doc.activeElement;
    if(command==='confirm'){if(available.includes(focused)&&['BUTTON','SUMMARY'].includes(focused.tagName))focused.click();return;}
    if(focused?.tagName==='SELECT'&&(command==='left'||command==='right')){
      const index=focused.selectedIndex;focused.selectedIndex=(index+(command==='left'?-1:1)+focused.options.length)%focused.options.length;
      focused.dispatchEvent(new doc.defaultView.Event('change',{bubbles:true}));return;
    }
    const index=available.indexOf(focused),step=command==='up'||command==='left'?-1:1;
    const next=available[index<0?(step>0?0:available.length-1):(index+step+available.length)%available.length];
    next.focus({preventScroll:true});next.scrollIntoView({block:'nearest'});
  }
  function show(){if(open)return false;clearNavigation();open=true;notice='';confirmReset=false;lastSignature='';onModalChange(true);onRelease(runtime.clear());try{dialog.showModal();render(true);(singlePlayer?title:selector).focus();return true;}catch(error){open=false;onModalChange(false);throw error;}}
  function close(){if(!open)return false;clearNavigation();runtime.cancelCapture();onRelease(runtime.clear());open=false;confirmReset=false;dialog.close();onModalChange(false);return true;}
  deadzone.addEventListener('change',()=>{if(deadzone.disabled)return;const result=runtime.setDeadzone(slot,selected(),Number(deadzone.value));notice=result.ok?(result.persisted?'Movement deadzone saved.':'Movement deadzone changed for this session only.'):'Could not change movement deadzone.';refresh();});
  selector.addEventListener('change',()=>{runtime.cancelCapture();slot=Number(selector.value);notice='';confirmReset=false;refresh();});
  dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
  // Also recover if host code closes the native dialog directly.
  dialog.addEventListener('close',()=>{if(open&&!dialog.open)close();});
  return Object.freeze({show,close,update,isOpen:()=>open,element:dialog,destroy(){close();doc.defaultView?.removeEventListener('blur',clearNavigation);doc.removeEventListener('visibilitychange',onVisibility);dialog.remove();}});
}

return Object.freeze({createControllerSettings});
})();
modules["controller-gameplay-dispatch"]=(()=>{
/* Candidate port to the existing R216 game simulation. No polling, synthetic
 * keyboard events, movement steps or immediate attacks. Host must migrate all
 * producers of these gameplay keys to the same source broker before enabling.
 */
const movement=[['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'],['KeyJ','KeyL','KeyI','KeyK']];
const fire=[['Space','Numpad0'],['Enter']];
const allowed=new Set([...movement.flat(),...fire.flat()]);
const personal=new Set(['dash','potion','utility','teleport','door','banish']);
function createGameplayDispatch({runtime,input,mode,player,direction,setAttackHeldInput,queueAttack,actions}){
  if(!runtime?.clear||!input?.add||!input?.delete||!input?.has||typeof mode!=='function'||typeof player!=='function'||typeof direction!=='function'||typeof setAttackHeldInput!=='function'||typeof queueAttack!=='function')throw TypeError('Missing R216 gameplay port');
  const owned=new Set();let previous=[null,null],armed=[false,false],attackGeneration=[0,0];
  const held=slot=>fire[slot].some(code=>owned.has(code));
  function clear(){
    // Release only the keys owned by the migrated broker; unrelated shortcuts
    // remain with their established owner. No buffered attack is created here.
    runtime.clear();
    for(const code of owned)input.delete(code);
    owned.clear();
    for(let slot=0;slot<2;slot++){
      const old=previous[slot],current=player(slot);
      if(old)setAttackHeldInput(old,false);
      if(current&&current!==old)setAttackHeldInput(current,false);
    }
    previous=[null,null];armed=[false,false];attackGeneration=attackGeneration.map(n=>n+1);
  }
  function apply(frame){
    if(mode()!=='playing'){clear();return {handled:false,reason:'not-playing'};}
    const players=[player(0),player(1)];
    // A player replacement/death transition must not inherit the old held
    // keys. The host must supply the next neutral snapshot before rearming.
    if(previous.some((p,i)=>p&&p!==players[i])){clear();return {handled:false,reason:'player-changed'};}
    previous=players;
    const keys=frame?.keys??[],pulses=frame?.pulses??[];
    if(!Array.isArray(keys)||!Array.isArray(pulses)||keys.some(e=>!e||typeof e.code!=='string'||typeof e.down!=='boolean')||pulses.some(p=>!p||!Number.isInteger(p.slot)||p.slot<0||p.slot>1||typeof p.action!=='string')){clear();return {handled:false,reason:'invalid-frame'};}
    // Pause/inventory wins the frame; do not queue FIRE or use a potion when
    // this same snapshot enters a menu. No speculative synthetic key presses.
    const global=pulses.find(p=>p.action==='pause')||pulses.find(p=>p.action==='inventory');
    if(global){clear();actions[global.action]?.();return {handled:true,global:global.action};}
    const before=[held(0),held(1)];
    for(const edge of keys){
      if(!allowed.has(edge.code))continue;
      if(edge.down){owned.add(edge.code);input.add(edge.code);}
      else{owned.delete(edge.code);input.delete(edge.code);}
    }
    // Direction is derived from the canonical R216 d1()/d2() after all
    // edges. That handles diagonals and opposing directions consistently.
    for(let slot=0;slot<2;slot++){
      const p=players[slot];if(!p)continue;
      const d=direction(slot);if(d&&(d.x||d.y))p.dir=d;
      const down=held(slot);
      if(down!==before[slot]){
        attackGeneration[slot]++;
        armed[slot]=down&&frame.attackPolicy!=='initial-keyboard';
        setAttackHeldInput(p,armed[slot]);
        if(down)queueAttack(p,d||p.dir);
      }
      if(down&&!armed[slot]&&runtime.padAttackHeld?.(slot))armHeldAttack(slot);
    }
    // Use the real action functions, not the legacy direct gamepad poller.
    for(const pulse of pulses){
      if(mode()!=='playing'){clear();break;}
      if(!personal.has(pulse.action))continue;
      const p=player(pulse.slot);if(!p||p!==players[pulse.slot]){clear();break;}
      if(pulse.slot===1&&!['dash','potion'].includes(pulse.action))continue;
      actions[pulse.action]?.(p,direction(pulse.slot)||p.dir);
    }
    if(mode()!=='playing')clear();
    return {handled:true};
  }
  // Tutorial touch FIRE is a tap, not a sustained attack. Use the same
  // aggregate ownership check as keyboard/pad edges before invoking the
  // existing game attack function. Do not create a held key or timer.
  function pulseAttack(slot){
    if(!Number.isInteger(slot)||slot<0||slot>1||mode()!=='playing'||held(slot))return false;
    const p=player(slot);if(!p||previous[slot]&&previous[slot]!==p)return false;
    const d=direction(slot);if(d&&(d.x||d.y))p.dir=d;
    return queueAttack(p,d||p.dir)!==false;
  }
  function armHeldAttack(slot,token){
    if(token!==undefined&&token!==attackGeneration[slot])return false;
    const p=player(slot);if(mode()!=='playing'||!p||previous[slot]!==p||!held(slot))return false;
    if(!armed[slot]){armed[slot]=true;setAttackHeldInput(p,true);}return true;
  }
  return Object.freeze({apply,clear,pulseAttack,armHeldAttack,heldAttackToken:slot=>attackGeneration[slot]});
}

return Object.freeze({createGameplayDispatch});
})();
modules["controller-r219-external-port"]=(()=>{
/* Host-side bridge for real R219 keyboard/touch producers. The existing
 * runtime remains the sole broker. No polling, synthetic events or game loop. */
function createExternalPort({runtime,dispatch,isPlaying}){
  if(!runtime?.externalSet||!runtime?.externalRelease||!dispatch?.apply||typeof isPlaying!=='function')throw new TypeError('Missing canonical input owner');
  const sources=new Map();
  const allowed=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyL','KeyI','KeyK','Space','Numpad0','Enter']);
  function replaceExternal(source,desired,{attackPolicy}={}){
    if(typeof source!=='string'||!source||source.startsWith('pad:')||!Array.isArray(desired)||desired.some(k=>!allowed.has(k)))throw new TypeError('Invalid external input');
    const next=new Set(desired);
    // The host context predicate can atomically reset all ports on a mode/run
    // transition. Read the source ledger only after that lifecycle barrier.
    if(!isPlaying()&&next.size)return false;
    const previous=sources.get(source)||new Set();
    const edges=[];
    for(const code of previous)if(!next.has(code))edges.push(...runtime.externalSet(source,code,false));
    for(const code of next)if(!previous.has(code))edges.push(...runtime.externalSet(source,code,true));
    if(next.size)sources.set(source,next);else sources.delete(source);
    if(isPlaying()&&edges.length&&dispatch.apply({keys:edges,pulses:[],...(attackPolicy==='initial-keyboard'?{attackPolicy}:{})})?.handled===false){sources.clear();return false;}
    // A touch FIRE joining a keyboard pulse may produce no aggregate edge.
    // It must nevertheless arm held attack without queuing a second shot.
    if(isPlaying()&&attackPolicy!=='initial-keyboard'){
      for(const code of next)if(!previous.has(code)&&['Space','Numpad0','Enter'].includes(code))dispatch.armHeldAttack?.(code==='Enter'?1:0);
    }
    return true;
  }
  function releaseExternal(source){return replaceExternal(source,[]);}
  // The host MUST invoke reset alongside canonical dispatch.clear, before
  // entering a settings capture or changing player/run context. Do not call
  // dispatch.clear during a settings capture from a late pointer release.
  function reset(){sources.clear();}
  return Object.freeze({replaceExternal,releaseExternal,reset});
}

return Object.freeze({createExternalPort});
})();
modules["controller-r219-keyboard-port"]=(()=>{
/* R219 canonical keyboard producer. Invoke only after existing menu/editable
 * handling. The host must clear the dispatcher and reset all source ports at
 * lifecycle boundaries, BEFORE accepting another gameplay event. */
const moveCodes=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyL','KeyI','KeyK']);
const attackCodes=new Set(['Space','Numpad0','Enter']);
// Optional additional keys, never replacing documented defaults or acquiring
// ownership of native menu/navigation keys. A rejected storage record is inert.
const shortcutActions=Object.freeze({
 'Move up':['W / ↑','KeyW'], 'Move down':['S / ↓','KeyS'],
 'Move left':['A / ←','KeyA'], 'Move right':['D / →','KeyD'],
 'Fire':['Space / Num 0','Space'], 'Dash':['Left Shift','dash'],
 'Potion':['E','potion'], 'Utility / torch':['Q','utility'],
 'Warp':['R','teleport'], 'Door':['C','door'], 'Banish':['B','banish'],
 'Inventory':['Tab','inventory'], 'Pause':['P / Esc','pause']
});
// G is the existing Gambler interaction key, including its capture-phase owner.
const extraKeys=Object.freeze(['KeyH','KeyN','KeyU','KeyV','KeyY','KeyZ']);
function createKeyboardShortcuts(storage){
 const key='ccg-dungeon-keyboard-shortcuts-v1';let values={};
 try{const raw=storage?.getItem(key);if(raw&&raw.length<=2048){const record=JSON.parse(raw),entries=Object.entries(record?.bindings||{});
  if(record.version===1&&entries.every(([a,k])=>Object.hasOwn(shortcutActions,a)&&extraKeys.includes(k))&&new Set(entries.map(e=>e[1])).size===entries.length)values=Object.fromEntries(entries);
 }}catch(_){}
 function persist(){try{if(!storage?.setItem)return false;storage.setItem(key,JSON.stringify({version:1,bindings:values}));return true;}catch(_){return false;}}
 function set(action,code){if(!Object.hasOwn(shortcutActions,action)||(code&&(!extraKeys.includes(code)||Object.entries(values).some(([a,k])=>a!==action&&k===code))))return {ok:false,persisted:false};
  if(code)values[action]=code;else delete values[action];return {ok:true,persisted:persist()};}
 return Object.freeze({actions:Object.freeze(Object.entries(shortcutActions).map(([a,[key]])=>Object.freeze([a,key]))),keys:extraKeys,get:a=>values[a]||'',isAssigned:k=>Object.values(values).includes(k),
  resolve:code=>{const action=Object.keys(values).find(a=>values[a]===code);return action?shortcutActions[action][1]:null;},set,clear(){values={};return {ok:true,persisted:persist()};}});
}
function createKeyboardPort({externalPort,dispatch,isPlaying,defer=(fn)=>setTimeout(fn,0),shortcuts=null}){
 if(!externalPort?.replaceExternal||!externalPort?.releaseExternal||!dispatch?.armHeldAttack||!dispatch?.heldAttackToken||typeof isPlaying!=='function'||typeof defer!=='function')throw new TypeError('Missing keyboard input owner');
 const held=new Set(),blocked=new Set();let epoch=0;
 const resolve=code=>shortcuts?.resolve(code)||code;
 const manages=code=>moveCodes.has(code)||attackCodes.has(code)||Boolean(shortcuts?.resolve(code));
 const source=code=>`keyboard:${code}`;
 function down(event){
  const physical=event?.code;if(!manages(physical))return {handled:false};
  const code=resolve(physical);
  if(!isPlaying()||blocked.has(physical))return {handled:true,accepted:false,fresh:false};
  const fire=attackCodes.has(code),slot=code==='Enter'?1:0;
  if(held.has(physical)){
   if(event.repeat&&fire)dispatch.armHeldAttack(slot);
   return {handled:true,accepted:true,fresh:false};
  }
  if(event.repeat)return {handled:true,accepted:false,fresh:false};
  if(!moveCodes.has(code)&&!fire){
   // One-shot extra shortcut. The existing dispatcher owns action and mode changes.
   held.add(physical);const result=dispatch.apply({keys:[],pulses:[{slot:0,action:code}]});
   return {handled:true,accepted:result?.handled!==false,fresh:true};
  }
  const accepted=externalPort.replaceExternal(source(physical),[code],{attackPolicy:fire?'initial-keyboard':undefined});
  if(!accepted)return {handled:true,accepted:false,fresh:false};
  held.add(physical);
  if(fire&&event.isTrusted){const token=epoch,attackToken=dispatch.heldAttackToken(slot);defer(()=>{if(token===epoch&&isPlaying())dispatch.armHeldAttack(slot,attackToken);});}
  return {handled:true,accepted:true,fresh:true,movement:moveCodes.has(code),...(shortcuts?.resolve(physical)?{movementCode:code}:{})};
 }
 function up(event){const code=event?.code;if(!manages(code)&&!held.has(code)&&!blocked.has(code))return false;blocked.delete(code);if(held.delete(code))externalPort.releaseExternal(source(code));return true;}
 function reset({requireRelease=true}={}){
  epoch++;if(requireRelease){for(const code of held)blocked.add(code);}else blocked.clear();held.clear();
 }
 return Object.freeze({manages,down,up,reset});
}
/* R30 watchdog retains its existing recovery owner and cadence. Reassert only
 * currently broker-owned movement (not a second capture/held-key store).
 * The caller MUST reset broker ownership on intentional canonical clears. */
function createMovementWatchdogPort({runtime,input,isPlaying,direction}){
 if(!runtime?.keys||!input?.add||!input?.has||typeof isPlaying!=='function'||typeof direction!=='function')throw new TypeError('Missing watchdog input owner');
 function reassert(){if(!isPlaying())return 0;let count=0;for(const code of runtime.keys())if(moveCodes.has(code)&&!input.has(code)){input.add(code);count++;}return count;}
 function intent(slot){if(!isPlaying()||!Number.isInteger(slot)||slot<0||slot>1)return null;
  const codes=slot===1?['KeyJ','KeyL','KeyI','KeyK']:['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
  if(!runtime.keys().some(code=>codes.includes(code)&&input.has(code)))return null;
  const dir=direction(slot);if(!dir||!(dir.x||dir.y))return null;
  const x=Math.sign(dir.x),y=Math.sign(dir.y);if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  return {code:`broker:${x},${y}`,dir:{x,y}};
 }
 return Object.freeze({reassert,intent});
}

return Object.freeze({createKeyboardShortcuts,createKeyboardPort,createMovementWatchdogPort});
})();
modules["controller-r220-legacy-bridge"]=(()=>{
/* Fixed legacy R49 mappings, routed through the same held-key broker as
 * keyboard, touch and configurable standard pads. No polling or synthetic
 * events. Slots are assigned by the shared runtime, not by filtered index. */
const {padIdentity}=modules["controller-slots"];
const moves=[['KeyA','KeyD','KeyW','KeyS'],['KeyJ','KeyL','KeyI','KeyK']];
const bindings=[[ [5,'dash','ShiftLeft'],[2,'potion','KeyE'],[1,'utility','KeyQ'],[3,'teleport','KeyR'],[4,'door','KeyC'],[6,'banish','KeyB'] ],[[5,'dash','ControlRight'],[2,'potion','KeyO']]];
const pressed=b=>Boolean(b&&(b.pressed||Number(b.value)>.55));
const finiteAxis=n=>Number.isFinite(n)&&Math.abs(n)<=1;
const neutral=p=>[0,1].every(i=>p.axes?.[i]===undefined||(finiteAxis(p.axes[i])&&Math.abs(p.axes[i])<.20))&&[0,1,2,3,4,5,6,8,9,12,13,14,15].every(i=>!p.buttons?.[i]||(!p.buttons[i].pressed&&Number.isFinite(Number(p.buttons[i].value??0))&&Number(p.buttons[i].value??0)>=0&&Number(p.buttons[i].value??0)<.25));
function createLegacyPadBridge(runtime){
 const slots=[null,null],source=i=>`legacy-controller:${i}`;
 const release=(i)=>{slots[i]=null;return runtime.externalRelease(source(i));};
 function sample(pads,{active,split}={}){
  const keys=[],pulses=[],attackSlots=[];
  const all=Array.from(pads??[]).filter(Boolean);
  for(const [i,key] of runtime.reserved().entries()){
   const matches=all.filter(p=>padIdentity(p)===key&&key!==null);
   const p=matches.length===1&&all.filter(x=>x.index===matches[0].index).length===1?matches[0]:null;
   if(!active||(!split&&i===1)||!p||p.mapping==='standard'){keys.push(...release(i));continue;}
   if(!slots[i]||slots[i].key!==key){keys.push(...release(i));slots[i]={key,armed:false,held:new Set(),prior:new Set()};}
   const state=slots[i];
   if(!state.armed){if(neutral(p))state.armed=true;continue;}
   if([0,1].some(j=>p.axes?.[j]!==undefined&&!finiteAxis(p.axes[j]))){keys.push(...release(i));continue;}
   const b=p.buttons||[],x=Number(p.axes?.[0])||0,y=Number(p.axes?.[1])||0,[left,right,up,down]=moves[i],held=new Set();
   if(x<=-.28||pressed(b[14]))held.add(left);if(x>=.28||pressed(b[15]))held.add(right);
   if(y<=-.28||pressed(b[12]))held.add(up);if(y>=.28||pressed(b[13]))held.add(down);
   if(pressed(b[0])){held.add(i?'Enter':'Space');attackSlots.push(i);}
   for(const code of state.held)if(!held.has(code))keys.push(...runtime.externalSet(source(i),code,false));
   for(const code of held)if(!state.held.has(code))keys.push(...runtime.externalSet(source(i),code,true));
   state.held=held;
   const current=new Set();
   for(const [button,action,code] of [...bindings[i],[8,'inventory','Tab'],[9,'pause','KeyP']])if(pressed(b[button])){current.add(action);if(!state.prior.has(action))pulses.push({slot:i,action,code});}
   state.prior=current;
  }
  return {keys,pulses,attackSlots};
 }
 function deviceEvent(index){const keys=[];for(let i=0;i<2;i++)if(slots[i]&&JSON.parse(slots[i].key)[0]===index)keys.push(...release(i));return keys;}
 return Object.freeze({sample,deviceEvent,reset(){slots.fill(null);}});
}

return Object.freeze({createLegacyPadBridge});
})();
modules["controller-r219-host"]=(()=>{
/* Cumulative R220 lifecycle owner. The existing R49 tick must supply exactly
 * one snapshot; this module never polls, schedules frames or installs global
 * listeners. Do not activate until all canonical input producers/clears and
 * the R49 legacy/menu routes have been migrated together. */
const {createControllerActionRuntime}=modules["controller-action-runtime"];
const {createGameplayDispatch}=modules["controller-gameplay-dispatch"];
const {createExternalPort}=modules["controller-r219-external-port"];
const {createKeyboardPort,createMovementWatchdogPort,createKeyboardShortcuts}=modules["controller-r219-keyboard-port"];
const {createControllerSettings}=modules["controller-settings"];
const {createLegacyPadBridge}=modules["controller-r220-legacy-bridge"];
function createControllerHost({storage,document,mode,player,direction,input,setAttackHeldInput,queueAttack,actions,eligible,split=()=>false,context=()=>null,defer,settingsFactory=createControllerSettings,onModalChange=()=>{},legacyRouting=false,inputBlocked=()=>false,singlePlayerSettings=false}={}){
 if(typeof eligible!=='function'||typeof split!=='function'||typeof context!=='function'||typeof onModalChange!=='function'||typeof inputBlocked!=='function')throw new TypeError('Missing canonical host context');
 const runtime=createControllerActionRuntime({storage});
 const legacy=legacyRouting?createLegacyPadBridge(runtime):null;
 let modal=false,suspended=false,destroyed=false,previous=null,resetting=false,settings,externalPort,keyboardPort,inputEpoch=0;
 const rawAllowed=()=>!destroyed&&!modal&&!suspended&&eligible()&&!inputBlocked()&&mode()==='playing'&&Boolean(player(0));
 const readContext=()=>[mode(),eligible(),modal?false:inputBlocked(),split(),context(),player(0),player(1),modal,suspended];
 const dispatch=createGameplayDispatch({runtime,input,mode:()=>rawAllowed()?'playing':'inactive',player,direction,setAttackHeldInput,queueAttack,actions});
 function reset({requireRelease=true}={}){
  if(resetting)return;resetting=true;inputEpoch++;
  try{dispatch.clear();legacy?.reset();externalPort?.reset();keyboardPort?.reset({requireRelease});previous=readContext();}finally{resetting=false;}
 }
 function sync(){const next=readContext();if(previous&&next.some((v,i)=>v!==previous[i]))reset();previous=readContext();return rawAllowed();}
 function apply(frame){const result=dispatch.apply(frame);if(!result.handled){reset();return result;}sync();return result;}
 const guardedDispatch={apply,armHeldAttack:dispatch.armHeldAttack,heldAttackToken:dispatch.heldAttackToken};
 externalPort=createExternalPort({runtime,dispatch:guardedDispatch,isPlaying:sync});
 const keyboardShortcuts=singlePlayerSettings?createKeyboardShortcuts(storage):null;
 keyboardPort=createKeyboardPort({externalPort,dispatch:guardedDispatch,isPlaying:sync,defer,shortcuts:keyboardShortcuts});
 const watchdogPort=createMovementWatchdogPort({runtime,input,isPlaying:sync,direction});
 settings=settingsFactory({runtime,document,singlePlayer:singlePlayerSettings,keyboardShortcuts,onRelease:()=>{/* settings clears runtime after host transition; no duplicate dispatch */},onModalChange(open){modal=Boolean(open);reset();onModalChange(modal);sync();}});
 previous=readContext();
 function frame(pads){
  if(destroyed)return {handled:false,modal:false};
  const active=sync(),snapshot=Array.from(pads??[]).filter(Boolean);
  // The R49 caller must retain its fixed menu and nonstandard recovery path.
  // Only standard devices enter the new gameplay profile engine.
  const standard=snapshot.filter(p=>p.mapping==='standard');
  const options={active,split:split(),context:active?'playing':modal?'settings':'inactive'};
  // A legacy device reserves its real slot but cannot enter the standard
  // profile mapper or capture. Both routes contribute to one dispatch frame.
  const result=runtime.sample(legacy?snapshot:standard,options);
  const fixed=legacy?.sample(snapshot,options);
  if(fixed){result.keys.push(...fixed.keys);result.pulses.push(...fixed.pulses);}
  if(active){const applied=apply(result);if(applied.handled&&!applied.global&&sync())for(const i of fixed?.attackSlots??[])dispatch.armHeldAttack(i);}
  if(!suspended)settings.update(singlePlayerSettings?snapshot:standard);
  return {handled:active,modal:modal||settings.isOpen(),reserved:runtime.reserved()};
 }
 // Guard tutorial taps with the same epoch/context and held-attack owner.
 // The caller must supply the epoch captured on pointerdown.
 function pulseAttack(slot,epoch){if(!sync()||epoch!==inputEpoch)return false;const handled=dispatch.pulseAttack(slot);sync();return handled;}
 function deviceEvent(index){if(destroyed)return;const active=sync();const keys=runtime.deviceEvent(index);if(legacy)keys.push(...legacy.deviceEvent(index));if(active&&keys.length)apply({keys,pulses:[]});}
 function suspend(){if(destroyed)return;suspended=true;reset({requireRelease:false});}
 function resume(){if(destroyed||!suspended)return;suspended=false;reset({requireRelease:false});}
 function destroy(){if(destroyed)return;destroyed=true;reset({requireRelease:false});settings.destroy();}
 return Object.freeze({runtime,externalPort,keyboardPort,watchdogPort,settings,frame,pulseAttack,deviceEvent,reset,suspend,resume,destroy,isGameplayInputAllowed:sync,inputEpoch:()=>{sync();return inputEpoch;},ownsGameplayContext:()=>eligible(),isSettingsOpen:()=>modal||settings.isOpen(),isSuspended:()=>suspended||destroyed});
}

return Object.freeze({createControllerHost});
})();
modules["controller-r220-game-install"]=(()=>{
/* Live-game bridge for the canonical R219 game. Install only from the ordered
 * protected loader after all R220 producers and the R49 poller are migrated.
 * No new polling loop, permission changes, gameplay simulation or global Set patches. */
const {createControllerHost}=modules["controller-r219-host"];
const EDITABLE="input,textarea,select,[contenteditable='true'],[contenteditable='']";
function installGameController({window:win,document:doc,input,storage,mode,player,direction,runIdentity,eligible,split,setAttackHeldInput,queueAttack,actions,settingsFactory,singlePlayerSettings=false}={}){
 if(win?.CCGDungeonControllerHost)throw new Error('Controller host already installed');
 if(!doc||!input?.clear||!input?.add||!input?.delete||!input?.has||typeof runIdentity!=='function'||typeof eligible!=='function')throw new TypeError('Missing canonical game owner');
 const launchers=['controller-settings-menu-btn','controller-settings-pause-btn'].map(id=>doc.getElementById(id));
 if(launchers.some(b=>!b))throw new Error('Both controller settings launchers are required');
 const priorClear=Object.getOwnPropertyDescriptor(input,'clear'),rawClear=input.clear.bind(input);
 const brokerInput={add:input.add.bind(input),delete:input.delete.bind(input),has:input.has.bind(input)};
 let controller,opener=null,resetting=false,disposed=false;
 // The original input object remains a Set. All intentional game clear paths
 // (pause, shops, world transitions, inventory, etc.) go through this instance
 // boundary. The broker uses raw per-key operations, avoiding recursion.
 function clearInput(){
  if(resetting)return rawClear();resetting=true;
  try{if(controller&&!controller.isSettingsOpen())controller.reset();}finally{rawClear();resetting=false;}
 }
 function onModalChange(open){
  if(open){rawClear();return;}
  rawClear();const button=opener;opener=null;
  if(button?.isConnected&&!button.disabled&&button.getClientRects().length)button.focus({preventScroll:true});
 }
 function blocked(){const el=doc.activeElement;return Boolean(el?.matches?.(EDITABLE)||el?.closest?.(EDITABLE));}
 controller=createControllerHost({storage,document:doc,input:brokerInput,mode,player,direction,context:runIdentity,eligible,split,setAttackHeldInput,queueAttack,actions,inputBlocked:blocked,legacyRouting:true,settingsFactory,onModalChange,singlePlayerSettings});
 const dialog=controller.settings.element;
 if(!dialog){controller.destroy();throw new Error('Missing controller settings dialog');}
 function open(event){
  const button=event.currentTarget,menu=button===launchers[0];
  if(disposed||controller.isSuspended()||controller.isSettingsOpen()||!(menu?mode()==='menu':mode()==='paused'))return;
  // Native dialog remains in the current fullscreen tree, without exiting
  // fullscreen or resuming the paused dungeon behind it.
  const root=doc.fullscreenElement||doc.body;
  if(dialog.parentElement!==root)root.append(dialog);
  opener=button;
  try{if(!controller.settings.show())opener=null;}catch(error){opener=null;win.console?.warn?.('[Dungeon] Controller settings unavailable',error);}
 }
 // Native keyboard interactions stay inside the dialog. The global capture
 // resume owner is separately guarded by the exact game-main transform.
 const shield=event=>{if(event.type==='keyup')controller.keyboardPort.up(event);event.stopPropagation();};
 const onFullscreen=()=>{if(controller.isSettingsOpen()&&mode()==='paused'&&!doc.fullscreenElement)controller.settings.close();};
 function destroy(){
  if(disposed)return;disposed=true;
  for(const button of launchers){button.removeEventListener('click',open);button.disabled=true;}
  dialog.removeEventListener('keydown',shield);dialog.removeEventListener('keyup',shield);
  doc.removeEventListener('fullscreenchange',onFullscreen);
  try{controller.destroy();}finally{
   if(input.clear===clearInput){if(priorClear)Object.defineProperty(input,'clear',priorClear);else delete input.clear;}
  }
 }
 const api=Object.freeze({...controller,destroy});
 try{
  Object.defineProperty(input,'clear',{configurable:true,writable:true,value:clearInput});
  dialog.addEventListener('keydown',shield);dialog.addEventListener('keyup',shield);
  doc.addEventListener('fullscreenchange',onFullscreen);
  for(const button of launchers)button.addEventListener('click',open);
  Object.defineProperty(win,'CCGDungeonControllerHost',{value:api,writable:false,configurable:false});
  for(const button of launchers){button.disabled=false;if(singlePlayerSettings)button.textContent="Controls & Keymap";}
 }catch(error){destroy();throw error;}
 return api;
}

return Object.freeze({installGameController});
})();
const api=Object.freeze({build,createControllerActionRuntime:modules["controller-action-runtime"].createControllerActionRuntime,createControllerSettings:modules["controller-settings"].createControllerSettings,createGameplayDispatch:modules["controller-gameplay-dispatch"].createGameplayDispatch,createExternalPort:modules["controller-r219-external-port"].createExternalPort,createKeyboardPort:modules["controller-r219-keyboard-port"].createKeyboardPort,createMovementWatchdogPort:modules["controller-r219-keyboard-port"].createMovementWatchdogPort,createControllerHost:modules["controller-r219-host"].createControllerHost,installGameController:modules["controller-r220-game-install"].installGameController,modules:Object.freeze(modules)});
Object.defineProperty(globalThis,key,{value:api,writable:false,configurable:false});
})();
