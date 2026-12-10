/** Dropzone community mode: admit a receipt BEFORE a natural zero-score start.
 * No synthetic input, replay, external worker or polling. Exact CRT checked by mount.
 */
import {createArenaSupabaseTransport} from './arena-supabase-transport.mjs?ccg_rev=20261210_top5_v2';
import {createSupabaseRankedRun,COMMUNITY_BOARD_LABEL} from './arena-supabase-ranked-run.mjs?ccg_rev=20261210_top5_v3';
export {COMMUNITY_BOARD_LABEL};
const GAME='c64-dropzone';
const PROFILE=Object.freeze({gameKey:GAME,catalogId:'owner-crt-more-dropzone',mediaSha256:'0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7',mediaBytes:82144,finalKind:'dropzone-crt-local-final-candidate',minScore:1,maxScore:9999999,maxFrames:100});
const WAIT_MS=90000;
const idle=u=>u?.phase==='inactive'&&u.score===null||u?.phase==='completed'&&Number.isInteger(u.score)&&u.score>0;
const active=u=>u?.phase==='active'&&Number.isInteger(u.score)&&u.score>=0&&u.score<=PROFILE.maxScore;
const validTerminal=u=>['terminal','completed'].includes(u?.phase)&&Number.isInteger(u.score)&&u.score>=0&&u.score<=PROFILE.maxScore;
const locked=new Set(['starting','booting','running','submitting','submission-unknown']);
export function createDropzoneTop5Host({enabled=false,win,fetchImpl,isCurrent=()=>true,onStatus=()=>{},onBoard=()=>{},now=()=>Date.now(),makeTransport=createArenaSupabaseTransport,makeRun=createSupabaseRankedRun}={}){
 if(enabled!==true||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk')return null;
 let disposed=false,run=null,epoch=0,index=0,latest=null,armedAt=null,inGame=false,lastScore=0,boardBusy=false,boardTransport=null,boardRevision=0;
 const current=()=>!disposed&&isCurrent();
 const make=()=>makeTransport({enabled:true,win,profile:PROFILE,fetchImpl});
 const canArm=()=>current()&&idle(latest)&&!locked.has(run?.phase);
 function invalidate(){epoch++;const old=run;run=null;armedAt=null;inGame=false;index=0;lastScore=0;if(old){if(!old.invalidate())old.close();if(current())onStatus({phase:'local-only'});}}
 async function readBoard(){if(!current()||boardBusy)return;boardBusy=true;const e=epoch,b=boardRevision;try{boardTransport=make();const rows=await boardTransport?.board(5);if(current()&&e===epoch&&b===boardRevision&&Array.isArray(rows)){boardRevision++;onBoard(rows);}}catch{}finally{boardTransport?.close();boardTransport=null;boardBusy=false;}}
 async function start(publishName){
  if(!canArm())return false;invalidate();const e=epoch;const t=make();if(!t)return false;
  const next=makeRun({enabled:true,gameKey:GAME,dropzoneAdmission:true,transport:t,now,
   prepareStart:()=>{if(!current()||e!==epoch||!idle(latest))return false;armedAt=now();return Number.isFinite(armedAt);},
   onStatus:s=>{if(current()&&e===epoch)onStatus(s.phase==='running'&&!inGame?{...s,phase:'armed'}:s);},
   onBoard:rows=>{if(current()&&e===epoch){boardRevision++;onBoard(rows);}}});
  if(!next){t.close();return false;}run=next;
  return await next.start({publishName,consent:true});
 }
 function observe(update,meta,stableFrames){
  if(!current())return false;
  const previous=latest;latest=update;
  if(!run||!['starting','booting','running'].includes(run.phase))return false;
  if(meta?.ran!==true){invalidate();return false;}
  if(run.phase==='starting'||run.phase==='booting'){
   // A start before the admission acknowledgement can never be adopted later.
   if(!idle(update))invalidate();return false;
  }
  if(!inGame){
   const elapsed=now()-armedAt;
   if(armedAt===null||!Number.isFinite(elapsed)||elapsed<0||elapsed>=WAIT_MS){invalidate();return false;}
   if(idle(update))return false;
   if(!idle(previous)||!active(update)||update.score!==0){invalidate();return false;}
   inGame=true;lastScore=0;onStatus({phase:'running',verification:'community-unverified'});
  }
  if((!active(update)&&!validTerminal(update))||update.score<lastScore||update.phase==='completed'&&update.justCompleted!==true){invalidate();return false;}
  lastScore=update.score;
  if(!run.recordFrame({index,mask:meta.mask,canonical:true,ready:true})||!run.afterFrame({index,ran:true})){invalidate();return false;}
  const completedIndex=index++;
  if(update.justCompleted===true){
   if(update.phase!=='completed'||stableFrames!==25||update.score<1){invalidate();return false;}
   const final={kind:PROFILE.finalKind,score:update.score,stableFrames,verified:false,eligibleForSubmission:false};
   return run.complete(final,{frameIndex:completedIndex,terminalObserved:true});
  }
  return true;
 }
 function dispose(){if(disposed)return;disposed=true;invalidate();boardTransport?.close();win.removeEventListener?.('ccg:auth-changed',authChanged);}
 function authChanged(e){if(e?.detail?.event!=='TOKEN_REFRESHED')invalidate();}
 win.addEventListener?.('ccg:auth-changed',authChanged);
 return Object.freeze({start,observe,readBoard,invalidate,dispose,checkStatus:()=>run?.checkStatus(),get canArm(){return canArm();},get phase(){return run?.phase==='running'&&!inGame?'armed':run?.phase??'idle';}});
}
