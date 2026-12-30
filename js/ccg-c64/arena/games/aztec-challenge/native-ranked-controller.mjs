/** Unmounted Aztec native controller candidate. Explicit admission and exact-media
 * fresh-machine verification are required; never qualify a continuation.
 * Guest play and post-attempt native continuation are never held by the gate.
 */
import {createAztecRankedObserverCandidate,isAztecFreshScorecard} from './ranked-observer.mjs?ccg_rev=20261226_aztec_owner_d64_local_v2';
import {createObservedArenaHost} from '../../client/arena-observed-host.mjs?ccg_rev=20261229_community_arena_v1';
import {createArenaNativeStartGate} from '../../client/arena-native-start-gate.mjs';
import {createArenaNativeFireGate} from '../../client/arena-native-fire-gate.mjs';

export function createAztecNativeControllerCandidate({
 enabled=false,aztecAdmission=false,mediaVerified=false,freshMachine=false,win,
 getParticipation,isCurrent=()=>true,onStatus=()=>{},onBoard=()=>{},onResult=()=>{},
 onStartStatus=()=>{},fetchImpl,makeTransport
}={}){
 if(enabled!==true||aztecAdmission!==true||typeof getParticipation!=='function')return null;
 const observer=createAztecRankedObserverCandidate({mediaVerified,freshMachine});
 if(!observer)return null;
 let disposed=false,freshVisible=false,fireGate;
 const current=()=>!disposed&&isCurrent();
 const host=createObservedArenaHost({enabled:true,aztecAdmission:true,gameKey:'c64-aztec-challenge',win,
  observer,isCurrent:current,onStatus,onBoard,onResult,fetchImpl,makeTransport});
 if(!host)return null;
 const settling=()=>['submitting','settling-zero','submission-unknown'].includes(host.phase);
 const local=()=>['guest','local'].includes(getParticipation()?.mode);
 const atBoundary=()=>current()&&freshVisible&&observer.canArm&&!settling();
 const gate=createArenaNativeStartGate({getParticipation,isCurrent:current,canStart:atBoundary,
  reserve:member=>host.reserve(member.displayName),
  startNative:({ranked})=>{
   if(!ranked||!fireGate.begin())return false;
   if(!host.arm()){fireGate.cancel();return false;}
   return true;
  },onStatus:onStartStatus});
 fireGate=createArenaNativeFireGate({atBoundary,interceptBoundary:()=>current()&&freshVisible&&
  observer.phase==='waiting'&&!local(),requestStart:()=>{void gate.requestStart();},
  // Never treat a FIRE held before the initial ready card as a new attempt.
  queueHeldOnEntry:false});
 function invalidate(){
  gate.invalidate();fireGate.cancel();freshVisible=false;
  if(!settling())host.invalidate();
  observer.reset();
 }
 function participationChanged(){
  gate.invalidate();fireGate.cancel();
  if(!settling())host.invalidate();
  observer.reset();
 }
 return Object.freeze({
  filterNativeFire(byte){
   if(!current())return byte;
   // A local start must never become ranked even if the player signs in
   // before the next emulator frame or the launch animation finishes.
   if(freshVisible&&observer.phase==='waiting'&&local()&&(byte&16)===0){
    gate.invalidate();fireGate.cancel();host.invalidate();observer.abandonLocal();
   }
   if(observer.phase==='invalid'||observer.phase==='completed'||local())fireGate.cancel();
   return fireGate.filter(byte);
  },
  observe({ram,screenBase,vic,meta}={}){
   if(!current())return null;
   // An idle callback after a settled first failure cannot invalidate the
   // already-observed final or its in-flight receipt. Before completion it
   // still cancels the attempt and refuses interrupted evidence.
   if(meta?.ran!==true){if(observer.phase!=='completed')invalidate();return null;}
   fireGate.afterFrame(true);
   const sample={ram,screenBase,vic,ran:true};
   freshVisible=isAztecFreshScorecard(sample);
   return host.observe(sample,meta);
  },
  invalidate,participationChanged,readBoard:host.readBoard,checkStatus:host.checkStatus,
  get phase(){return host.phase;},get observerPhase(){return observer.phase;},
  get canArm(){return atBoundary();},
  dispose(){if(disposed)return;disposed=true;gate.dispose();fireGate.dispose();host.dispose();}
 });
}
