/** Shared native-start admission. Game-specific adapters must intercept input before it reaches the emulator. Reserve only; no native start before acknowledgement. */
export function createArenaNativeStartGate({getParticipation,canStart,reserve,startNative,isCurrent=()=>true,onStatus=()=>{}}){
 if(![getParticipation,canStart,reserve,startNative].every(f=>typeof f==="function"))throw new TypeError("Arena start adapter required");
 let disposed=false,epoch=0,pending=false;
 const current=()=>!disposed&&isCurrent();
 const result=status=>Object.freeze({status});
 function report(status){if(current()){try{onStatus(status);}catch{}}return result(status);}
 function snapshot(){
  const p=getParticipation();
  if(p?.mode==="ranked"&&typeof p.memberId==="string"&&p.memberId&&typeof p.displayName==="string"&&p.displayName&&p.consent===true)
   return {mode:"ranked",memberId:p.memberId,displayName:p.displayName};
  if(p?.mode==="guest"||p?.mode==="local")return {mode:p.mode};
  return {mode:"checking"};
 }
 function same(a,b){return a.mode===b.mode&&a.memberId===b.memberId&&a.displayName===b.displayName;}
 async function cancel(ticket){try{await ticket?.cancel?.();}catch{}}
 async function requestStart(){
  if(!current())return result("inactive");
  if(pending||!canStart())return report("busy");
  const initial=snapshot();
  if(initial.mode==="checking")return report("membership-not-ready");
  const generation=epoch;pending=true;
  let ticket=null,started=false;
  try{
   if(initial.mode==="ranked"){
    report("preparing");
    ticket=await reserve(Object.freeze({...initial}));
    if(!current()||generation!==epoch||!same(initial,snapshot()))return result("cancelled");
    if(ticket?.ready!==true||typeof ticket.cancel!=="function")return report("not-ready");
   }
   if(!current()||generation!==epoch||!same(initial,snapshot())||!canStart())return result("cancelled");
   // Synchronous adapter handoff: the physical start is held by the caller
   // until this boundary. Never adopt a run that already started locally.
   if(startNative({ranked:initial.mode==="ranked",ticket})!==true)return report("start-failed");
   started=true;return report(initial.mode==="ranked"?"ranked-started":"local-started");
  }catch{return report("start-failed");}
  finally{if(!started&&ticket)await cancel(ticket);pending=false;}
 }
 return Object.freeze({requestStart,invalidate(){epoch++;},dispose(){disposed=true;epoch++;},get pending(){return pending;}});
}
