/* Detached integration: profiles, capture, stable player slots, held keys and
 * one-shot actions. No timers, DOM, Gamepad polling or game-state mutation.
 * Caller supplies one snapshot and dispatches returned edges through ONE owner.
 */
import {createControllerProfiles,DEFAULT_DEADZONE} from './controller-profiles.mjs';
import {createCapture} from './controller-capture.mjs';
import {createControllerInputBoundary} from './controller-input-boundary.mjs';
import {standardNeutral} from './input-ownership.mjs';
import {padIdentity} from './controller-slots.mjs';
export const DEADZONE=DEFAULT_DEADZONE;
const MOVES=[['KeyA','KeyD','KeyW','KeyS'],['KeyJ','KeyL','KeyI','KeyK']];
const ACTIONS=[{fire:'Space',dash:'ShiftLeft',potion:'KeyE',utility:'KeyQ',teleport:'KeyR',door:'KeyC',banish:'KeyB',inventory:'Tab',pause:'KeyP'},{fire:'Enter',dash:'ControlRight',potion:'KeyO',inventory:'Tab',pause:'KeyP'}];
const pressed=b=>Boolean(b&&(b.pressed||b.value>.55));
function validatePad(p){return p?.mapping==='standard'&&p.connected!==false&&p.axes?.length>=2&&p.buttons?.length>=1&&Array.from(p.axes).every(v=>Number.isFinite(v)&&Math.abs(v)<=1)&&Array.from(p.buttons).every(b=>b&&typeof b.pressed==='boolean'&&Number.isFinite(b.value)&&b.value>=0&&b.value<=1);}
function axis(v,deadzone){return Math.abs(v)>=deadzone?Math.sign(v):0;}
function direction(v,negative,positive,deadzone){return negative||positive?Number(positive)-Number(negative):axis(v,deadzone);}
export function createControllerActionRuntime({storage}={}){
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
