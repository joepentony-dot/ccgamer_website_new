/** Staged Paradroid native input/receipt controller. Not mounted or publicly enabled.
 * Caller must verify the exact CRT before constructing this adapter.
 * Local score reader remains the cabinet's single source of frame observations.
 */
import {createParadroidRunObserver,classifyParadroidBoundary,isParadroidBriefingScreen} from './ranked-observer.mjs?ccg_rev=20261220_rate_limit_v4';
import {createObservedArenaHost} from '../../client/arena-observed-host.mjs?ccg_rev=20261229_community_arena_v1';
import {createArenaNativeStartGate} from '../../client/arena-native-start-gate.mjs';
import {createArenaNativeFireGate} from '../../client/arena-native-fire-gate.mjs?ccg_rev=20261220_rate_limit_v4';
export function createParadroidNativeController({enabled=false,mediaVerified=false,win,getParticipation,isCurrent=()=>true,onStatus=()=>{},onBoard=()=>{},onResult=()=>{},onStartStatus=()=>{},captureBest,makeTransport}={}){
 if(enabled!==true||mediaVerified!==true||typeof getParticipation!=='function')return null;
 const observer=createParadroidRunObserver();
 let disposed=false,fireGate=null,nativeGate=null,briefingVisible=false,displayBoundary=null;
 const current=()=>!disposed&&isCurrent();
 const report=s=>{if(current())onStatus(s);};
 const host=createObservedArenaHost({enabled:true,paradroidAdmission:true,gameKey:'c64-paradroid',win,observer,isCurrent:current,onStatus:report,onBoard,onResult,captureBest,makeTransport});
 if(!host)return null;
 const settling=()=>['submitting','settling-zero','submission-unknown'].includes(host.phase);
 const atBoundary=()=>current()&&observer.canArm;
 nativeGate=createArenaNativeStartGate({getParticipation,isCurrent:current,
  canStart:()=>atBoundary()&&!settling(),
  reserve:member=>host.reserve(member.displayName),
  startNative:({ranked})=>{
   // Reserve first; begin pulse while briefing is still ready. Arming
   // changes observer.canArm, so do not reverse this synchronous order.
   if(!fireGate.begin())return false;
   if(ranked&&!host.arm()){fireGate.cancel();return false;}
   return true;
  },
  onStatus:onStartStatus});
 fireGate=createArenaNativeFireGate({atBoundary,interceptBoundary:()=>current()&&briefingVisible,requestStart:()=>{void nativeGate.requestStart();}});
 function invalidate(){
  nativeGate.invalidate();fireGate.cancel();briefingVisible=false;displayBoundary=null;host.invalidate();observer.reset();
 }
 function participationChanged(){
  nativeGate.invalidate();fireGate.cancel();
  if(settling())host.discardPrevious();
  else{host.invalidate();observer.reset();}
 }
 return Object.freeze({
  filterNativeFire(byte){return fireGate.filter(byte);},
  observe({observation,ram,screenBase,vic,meta}={}){
   if(!current())return null;
   if(meta?.ran!==true){invalidate();return null;}
   fireGate.afterFrame(true);
   briefingVisible=isParadroidBriefingScreen(ram,screenBase,vic);
   const o=classifyParadroidBoundary(observation,ram,screenBase,vic);
   displayBoundary=o?.boundary??null;
   return host.observe(o,meta);
  },
  invalidate,participationChanged,readBoard:host.readBoard,checkStatus:host.checkStatus,
  get phase(){return host.phase;},get observerPhase(){return observer.phase;},get displayBoundary(){return displayBoundary;},get canArm(){return atBoundary()&&!settling();},
  dispose(){if(disposed)return;disposed=true;nativeGate.dispose();fireGate.dispose();host.dispose();}
 });
}
