import {createControllerSlots} from './controller-slots.mjs';
import {createInputOwnership,createNeutralGate} from './input-ownership.mjs';
// Detached held-key boundary: consumes one snapshot, emits first-down/last-up
// edges. Menu actions, remap capture, action pulses and actual dispatch are
// intentionally left to the existing runtime owner in the integration pass.
export function createControllerInputBoundary({mapHeld,neutral}={}) {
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
