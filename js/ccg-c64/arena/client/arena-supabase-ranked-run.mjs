import {ARENA_BOARD_CAPACITY} from '../arena-board-capacity.mjs';
import {readArenaRateLimit} from './arena-rate-limit.mjs';
/** Staged community leaderboard lifecycle. Existing Crossfire and explicitly admitted Dropzone hosts.
 * Local frame sequencing prevents accidental invalid runs, not deliberate cheating.
 * No trace recorder, replay payload or independent processor; optional bounded status-only recovery.
 */
import {admittedArenaRunProfile} from './arena-score-profiles.mjs?ccg_rev=20261216_registry_v1';
const TRUST='community-unverified';

export const STATUS_WINDOW_MS=3600000,STATUS_MAX_CHECKS=72;
export const COMMUNITY_BOARD_LABEL='Community Top 10 — scores not independently verified';
function statusInterval(elapsed){return elapsed<30000?5000:elapsed<120000?15000:60000;}
const TERMINAL=new Set(['recorded','not-ranked','rejected','review-required','expired','cancelled','busy-cancelled','zero-score']);
const validFinal=(f,p)=>f?.kind===p.kind&&f.verified===false&&f.eligibleForSubmission===false&&Number.isInteger(f.score)&&f.score>=p.min&&f.score<=p.max&&f.stableFrames===25;
const maskOK=m=>Number.isInteger(m)&&m>=0&&m<=31&&(m&3)!==3&&(m&12)!==12;
export function createSupabaseRankedRun({enabled=false,gameKey,dropzoneAdmission=false,paradroidAdmission=false,aztecAdmission=false,transport,coldBoot,prepareStart=coldBoot,onStatus=()=>{},refreshCurrent=()=>true,beginBoardRead=()=>undefined,onBoard=()=>{},onResult=()=>{},now=()=>Date.now(),autoRecover=false,schedule=(fn,ms)=>setTimeout(fn,ms),unschedule=id=>clearTimeout(id)}={}){
 const registered=admittedArenaRunProfile(gameKey,{dropzoneAdmission,paradroidAdmission,aztecAdmission});
 const profile=registered&&{kind:registered.finalKind,min:registered.minScore,max:registered.maxScore};
 if(enabled!==true||!profile||transport?.enabled!==true||typeof prepareStart!=='function'||!['start','finish','cancel','status','board','close'].every(k=>typeof transport[k]==='function'))return null;
 // Only receipt polling needs a relative clock. A system clock correction
 // must not strand an uncertain finish or extend the one-hour deadline.
 const checkClock=['c64-dropzone','c64-paradroid'].includes(gameKey)&&typeof globalThis.performance?.now==='function'
  ?()=>globalThis.performance.now():now;
 let pollTick=0;
 function beginPollingWindow(){pollStartedAt=now();pollTick=checkClock();}
 const elapsedAt=t=>Math.max(t-pollTick,now()-pollStartedAt);
 let state='idle',invalid=false,closed=false,started=false,finishing=false,score=null,checking=false,checks=0,pollStartedAt=0,lastCheck=-Infinity,confirmed=0,frames=0,readySeen=false,busyRecovery=false,zeroRecovery=false;
 let displayName=null,observedScore=null,submittedScore=null,receiptStatus=null,boardScore=null,boardChecked=false,statusTimer=null;
 let startPending=false,cleanupPending=false,transportClosed=false;
 const diagnostic=()=>Object.freeze({gameKey,observedScore,submittedScore,receiptStatus,boardScore,boardChecked});
 const reportResult=()=>{try{onResult(diagnostic());}catch{}};
 function stopStatusTimer(){if(statusTimer!==null){unschedule(statusTimer);statusTimer=null;}}
 function queueStatus(){
  if(autoRecover!==true||closed||invalid||checking||state!=='submission-unknown'||statusTimer!==null)return;
  const t=checkClock(),elapsed=elapsedAt(t);
  if(!Number.isFinite(elapsed)||elapsed<0)return;
  const remaining=STATUS_WINDOW_MS-elapsed;
  const delay=remaining<=0||checks>=STATUS_MAX_CHECKS?0:Math.min(remaining,Math.max(0,statusInterval(elapsed)-(t-lastCheck),Number.isFinite(lastCheck)?0:5000));
  statusTimer=schedule(()=>{statusTimer=null;void checkStatus().finally(queueStatus);},delay);
  statusTimer?.unref?.();
 }
 const notify=(phase,extra={})=>{if(closed&&phase!=='closed')return;state=phase;if(phase!=='submission-unknown')stopStatusTimer();try{onStatus(Object.freeze({phase,verification:TRUST,...extra}));}catch{}if(phase==='submission-unknown')queueStatus();};
 const stopTransport=()=>{if(transportClosed)return;transportClosed=true;try{transport.close();}catch{}};
 // Cancel a known unfinished session-bound receipt once, never an ambiguous finish.
 async function cancelStarted(){
  if(cleanupPending)return;
  if(started&&!finishing){
   started=false;cleanupPending=true;
   try{await transport.cancel();}catch{}finally{cleanupPending=false;stopTransport();}
  }else stopTransport();
 }
 function invalidate(reason='session-invalidated'){
  if(closed||invalid||finishing||TERMINAL.has(state))return false;
  invalid=true;const awaiting=state==='starting';notify('local-only',{reason});
  if(!awaiting)void cancelStarted();return true;
 }
 function close(){
  if(closed)return;closed=true;invalid=true;stopStatusTimer();
  // Pending admission may already have committed. Wait for its definitive
  // acknowledgement, but never cancel/retry an in-flight finish.
  if(!startPending&&!cleanupPending){if(started&&!finishing)void cancelStarted();else stopTransport();}
  notify('closed');
 }
 async function start({publishName,consent=false}={}){
  if(closed||invalid||state!=='idle'||consent!==true)return false;
  displayName=publishName;
  notify('starting');if(closed||invalid){stopTransport();return false;}
  let ack;startPending=true;
  try{ack=await transport.start({publishName,consent,board:'alltime',challengeSlug:null});}catch{}finally{startPending=false;}
  started=ack?.status==='started'&&ack.verification===TRUST&&ack.publicRankingUpdated===false;
  if(started&&!invalid&&!closed&&transport.hasConsent?.()===false)invalidate('consent-withdrawn');
  if(!started||invalid||closed){if(started)await cancelStarted();else stopTransport();if(!closed&&!invalid){const rate=readArenaRateLimit(ack);notify('local-only',rate?{reason:'rate-limited',retryAfterSeconds:rate.retryAfterSeconds}:{reason:'admission-failed'});}return false;}
  notify('booting');if(closed||invalid)return false;
  let ok=false;try{ok=await prepareStart()===true;}catch{}
  if(closed||invalid)return false;
  if(!ok){invalidate('boot-failed');return false;}
  notify('running');return !closed&&!invalid;
 }
 function recordFrame({index,mask,canonical=false,ready=false}={}){
  if(closed||invalid||!['booting','running'].includes(state))return false;
  if(canonical!==true||typeof ready!=='boolean'||(readySeen&&!ready)||(!ready&&mask!==0)||!maskOK(mask)||!Number.isSafeInteger(index)||index!==frames||index!==confirmed){invalidate('frame-sequence-invalid');return false;}
  readySeen ||= ready;frames++;return true;
 }
 function afterFrame({index,ran=false}={}){
  if(closed||invalid||!['booting','running'].includes(state))return false;
  if(ran!==true||index!==confirmed||frames!==confirmed+1){invalidate('frame-execution-invalid');return false;}
  confirmed++;return true;
 }
 function applyReceipt(r,fromStatus){
  if(closed||!r||r.verification!==TRUST||!TERMINAL.has(r.status)||r.publicRankingUpdated!==(fromStatus?false:r.status==='recorded'))return false;
  if(!fromStatus&&!['recorded','not-ranked','rejected','review-required'].includes(r.status))return false;
  if(zeroRecovery&&!['cancelled','expired'].includes(r.status))return false;
  receiptStatus=busyRecovery&&!zeroRecovery&&r.status==='cancelled'?'busy-cancelled':r.status==='review-required'?'rejected':r.status;reportResult();
  notify(zeroRecovery&&r.status==='cancelled'?'zero-score':receiptStatus,{localScore:score});return !closed;
 }
 // Hosts may let already accepted, read-only work drain across a replay.
 let pendingRefresh=null;
 function refreshResults(){
  pendingRefresh=readResults().finally(()=>{pendingRefresh=null;});
  return pendingRefresh;
 }
 async function readResults(){
  // Let an immediately available board close the run before starting a private read.
  // A pending board can overlap the best read. Both check closure before publishing.
  const board=refreshBoard();
  await Promise.resolve();
  await Promise.all([board,refreshPersonalBest()]);
 }
 async function refreshBoard(){
  if(closed)return;
  try{
   // A finish or status reply may outlive the selected cabinet. Preserve
   // its receipt, but only open reads for a view that can still use them.
   if(!refreshCurrent())return;
   const order=beginBoardRead();
   const rows=await transport.board(ARENA_BOARD_CAPACITY);
   if(!closed&&Array.isArray(rows)){boardChecked=true;const own=rows.find(row=>row.displayName===displayName);boardScore=Number.isSafeInteger(own?.score)?own.score:null;reportResult();if(!closed)onBoard(rows,order);}
  }catch{}
 }
 // Do not infer a private best from a public name or from the submitted score.
 async function refreshPersonalBest(){
  if(closed||typeof transport.personalBest!=='function')return;
  try{
   if(!refreshCurrent())return;
   const best=await transport.personalBest();
   if(closed||!['recorded','not-ranked'].includes(state)||!Number.isSafeInteger(best?.score)||best.score<score||best.score>profile.max||!Number.isFinite(Date.parse(best.achievedAt)))return;
   // Report separately from the diagnostic object, which is mounted in DOM.
   onStatus(Object.freeze({phase:state,verification:TRUST,localScore:score,personalBest:best.score}));
  }catch{}
 }
 // A missing or replaced session permanently destroys this transport's
 // receipt. Keep the outcome unknown, but do not lock the next game behind
 // a poll that can never run. An open transport still recovers by status only.
 function endClosedWait(){
  if(closed||!['c64-dropzone','c64-paradroid'].includes(gameKey)||transport.phase!=='closed')return false;
  notify('status-window-ended',{localScore:score});
  stopTransport();
  return true;
 }
 function unknown(extra={}){
  receiptStatus='submission-unknown';reportResult();
  if(!endClosedWait())notify('submission-unknown',{localScore:score,...extra});
  return null;
 }
 async function recoverBusy(){
  // Every finish retry was explicitly rejected; cancel once with the same
  // nonce, never submit the score again. Ambiguous cancellation keeps status.
  let cancelled=false;try{cancelled=await (zeroRecovery?transport.cancel({recover:true}):transport.cancel())===true;}catch{}
  if(closed)return null;
  if(cancelled){started=false;receiptStatus=zeroRecovery?'cancelled':'busy-cancelled';reportResult();notify(zeroRecovery?'zero-score':'busy-cancelled',{localScore:score});if(closed)return null;return Object.freeze({status:'cancelled',localScore:score,verification:TRUST});}
  return unknown({busyRecovery:true,zeroRecovery});
 }
 // A confirmed zero-point loss in any admitted game is a settled cancellation, never a finish.
 async function completeZero({frameIndex,terminalObserved=false,stableFrames}={}){
  if(closed||invalid||state!=='running'||finishing)return null;
  if(terminalObserved!==true||stableFrames!==25||!readySeen||frames<1||confirmed!==frames||frameIndex!==confirmed-1){invalidate('terminal-evidence-invalid');return null;}
  score=0;observedScore=0;finishing=true;zeroRecovery=true;busyRecovery=true;beginPollingWindow();reportResult();
  notify('settling-zero',{localScore:0});
  if(closed)return null;
  return await recoverBusy();
 }
 async function complete(final,{frameIndex,terminalObserved=false}={}){
  if(closed||invalid||state!=='running'||finishing)return null;
  observedScore=Number.isSafeInteger(final?.score)?final.score:null;reportResult();
  if(closed||invalid||state!=='running'||finishing)return null;
  if(terminalObserved!==true||!validFinal(final,profile)||!readySeen||frames<1||confirmed!==frames||frameIndex!==confirmed-1){invalidate('terminal-evidence-invalid');return null;}
  if(final.score===0)return completeZero({frameIndex,terminalObserved,stableFrames:final.stableFrames});
  if(transport.hasConsent?.()===false){invalidate('consent-withdrawn');return null;}
  const candidate=Object.freeze({kind:profile.kind,score:final.score,stableFrames:25,verified:false,eligibleForSubmission:false});
  score=candidate.score;finishing=true;beginPollingWindow();notify('submitting',{localScore:score});
  if(closed)return null;
  submittedScore=candidate.score;reportResult();
  if(closed)return null;
  let r;try{r=await transport.finish(candidate);}catch{}
  if(closed)return null;
  // This local phase is possible only before dispatch or after a definitive
  // busy refusal. Unknown replies still go through status-only recovery.
  if(r===null&&transport.phase==='finish-withheld'){
   submittedScore=null;finishing=false;reportResult();
   invalidate('consent-withdrawn');return null;
  }
  if(r?.status==='busy'&&r.verification===TRUST&&r.publicRankingUpdated===false){busyRecovery=true;return await recoverBusy();}
  if(!applyReceipt(r,false))return closed?null:unknown();
  if(['recorded','not-ranked'].includes(r.status)){await refreshResults();}
  return closed?null:Object.freeze({status:r.status==='review-required'?'rejected':r.status,localScore:score,verification:TRUST});
 }
 async function checkStatus(){
  if(closed||checking||state!=='submission-unknown')return null;
  const t=checkClock(),elapsed=elapsedAt(t);
  if(!Number.isFinite(t)||!Number.isFinite(elapsed)||elapsed<0)return null;
  if(elapsed>=STATUS_WINDOW_MS||checks>=STATUS_MAX_CHECKS){notify('status-window-ended',{localScore:score});stopTransport();return null;}
  if(t-lastCheck<statusInterval(elapsed))return null;
  checks++;lastCheck=t;checking=true;
  try{
   const r=await transport.status();if(closed)return null;
   if(busyRecovery&&r?.status==='started'&&r.verification===TRUST&&r.publicRankingUpdated===false)return await recoverBusy();
   if(!applyReceipt(r,true))return null;
   if(['recorded','not-ranked'].includes(r.status)){await refreshResults();}
   return closed?null:Object.freeze({status:r.status==='review-required'?'rejected':r.status,localScore:score,verification:TRUST});
  }catch{return null;}finally{
   checking=false;
   if(state==='submission-unknown'&&!endClosedWait())queueStatus();
  }
 }
 return Object.freeze({get phase(){return state;},get pendingRefresh(){return pendingRefresh;},get recordedFrames(){return frames;},get resultDiagnostic(){return diagnostic();},start,recordFrame,afterFrame,complete,completeZero,checkStatus,invalidate,close});
}
