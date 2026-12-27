/* Cumulative R220 lifecycle owner. The existing R49 tick must supply exactly
 * one snapshot; this module never polls, schedules frames or installs global
 * listeners. Do not activate until all canonical input producers/clears and
 * the R49 legacy/menu routes have been migrated together. */
import {createControllerActionRuntime} from './controller-action-runtime.mjs';
import {createGameplayDispatch} from './controller-gameplay-dispatch.mjs';
import {createExternalPort} from './controller-r219-external-port.mjs';
import {createKeyboardPort,createMovementWatchdogPort,createKeyboardShortcuts} from './controller-r219-keyboard-port.mjs';
import {createControllerSettings} from './controller-settings.mjs';
import {createLegacyPadBridge} from './controller-r220-legacy-bridge.mjs';
export function createControllerHost({storage,document,mode,player,direction,input,setAttackHeldInput,queueAttack,actions,eligible,split=()=>false,context=()=>null,defer,settingsFactory=createControllerSettings,onModalChange=()=>{},legacyRouting=false,inputBlocked=()=>false,singlePlayerSettings=false}={}){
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
