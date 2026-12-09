/* Fixed legacy R49 mappings, routed through the same held-key broker as
 * keyboard, touch and configurable standard pads. No polling or synthetic
 * events. Slots are assigned by the shared runtime, not by filtered index. */
import {padIdentity} from './controller-slots.mjs';
const moves=[['KeyA','KeyD','KeyW','KeyS'],['KeyJ','KeyL','KeyI','KeyK']];
const bindings=[[ [5,'dash','ShiftLeft'],[2,'potion','KeyE'],[1,'utility','KeyQ'],[3,'teleport','KeyR'],[4,'door','KeyC'],[6,'banish','KeyB'] ],[[5,'dash','ControlRight'],[2,'potion','KeyO']]];
const pressed=b=>Boolean(b&&(b.pressed||Number(b.value)>.55));
const finiteAxis=n=>Number.isFinite(n)&&Math.abs(n)<=1;
const neutral=p=>[0,1].every(i=>p.axes?.[i]===undefined||(finiteAxis(p.axes[i])&&Math.abs(p.axes[i])<.20))&&[0,1,2,3,4,5,6,8,9,12,13,14,15].every(i=>!p.buttons?.[i]||(!p.buttons[i].pressed&&Number.isFinite(Number(p.buttons[i].value??0))&&Number(p.buttons[i].value??0)>=0&&Number(p.buttons[i].value??0)<.25));
export function createLegacyPadBridge(runtime){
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
