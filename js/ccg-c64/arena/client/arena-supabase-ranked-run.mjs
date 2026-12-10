/** Staged community leaderboard lifecycle. Existing Crossfire and explicitly admitted Dropzone hosts.
 * Local frame sequencing prevents accidental invalid runs, not deliberate cheating.
 * No trace recorder, replay payload, independent processor, or automatic polling.
 */
const CROSS='c64-crossfire-sierra-online',DROP='c64-dropzone',TRUST='community-unverified';
const PROFILES=Object.freeze({[CROSS]:Object.freeze({kind:'sierra-crt-local-final-candidate',min:0,max:999999}),[DROP]:Object.freeze({kind:'dropzone-crt-local-final-candidate',min:1,max:9999999})});
export const STATUS_WINDOW_MS=3600000,STATUS_MAX_CHECKS=72;
export const COMMUNITY_BOARD_LABEL='Community Top 5 — scores not independently verified';
function statusInterval(elapsed){return elapsed<30000?5000:elapsed<120000?15000:60000;}
const TERMINAL=new Set(['recorded','not-ranked','review-required','expired','cancelled','busy-cancelled']);
const validFinal=(f,p)=>f?.kind===p.kind&&f.verified===false&&f.eligibleForSubmission===false&&Number.isInteger(f.score)&&f.score>=p.min&&f.score<=p.max&&f.stableFrames===25;
const maskOK=m=>Number.isInteger(m)&&m>=0&&m<=31&&(m&3)!==3&&(m&12)!==12;
export function createSupabaseRankedRun({enabled=false,gameKey,dropzoneAdmission=false,transport,coldBoot,prepareStart=coldBoot,onStatus=()=>{},onBoard=()=>{},now=()=>Date.now()}={}){
 const profile=gameKey===CROSS?PROFILES[CROSS]:gameKey===DROP&&dropzoneAdmission===true?PROFILES[DROP]:null;
 if(enabled!==true||!profile||transport?.enabled!==true||typeof prepareStart!=='function'||!['start','finish','cancel','status','board','close'].every(k=>typeof transport[k]==='function'))return null;
 let state='idle',invalid=false,closed=false,started=false,finishing=false,score=null,checking=false,checks=0,pollStartedAt=0,lastCheck=-Infinity,confirmed=0,frames=0,readySeen=false,busyRecovery=false;
 const notify=(phase,extra={})=>{state=phase;try{onStatus(Object.freeze({phase,verification:TRUST,...extra}));}catch{}};
 const stopTransport=()=>{try{transport.close();}catch{}};
 async function cancelStarted(){if(started&&!finishing){started=false;try{await transport.cancel();}catch{}}stopTransport();}
 function invalidate(){
  if(closed||invalid||finishing||TERMINAL.has(state))return false;
  invalid=true;const awaiting=state==='starting';notify('local-only');
  if(!awaiting)void cancelStarted();return true;
 }
 function close(){if(closed)return;closed=true;invalid=true;stopTransport();notify('closed');}
 async function start({publishName,consent=false}={}){
  if(closed||invalid||state!=='idle'||consent!==true)return false;
  notify('starting');if(closed||invalid){stopTransport();return false;}let ack;try{ack=await transport.start({publishName,consent,board:'alltime',challengeSlug:null});}catch{}
  if(closed)return false;
  started=ack?.status==='started'&&ack.verification===TRUST&&ack.publicRankingUpdated===false;
  if(!started||invalid){if(started)await cancelStarted();else stopTransport();if(!closed&&!invalid)notify('local-only');return false;}
  notify('booting');if(closed||invalid)return false;
  let ok=false;try{ok=await prepareStart()===true;}catch{}
  if(closed||invalid)return false;
  if(!ok){invalidate();return false;}
  notify('running');return !closed&&!invalid;
 }
 function recordFrame({index,mask,canonical=false,ready=false}={}){
  if(closed||invalid||!['booting','running'].includes(state))return false;
  if(canonical!==true||typeof ready!=='boolean'||(readySeen&&!ready)||(!ready&&mask!==0)||!maskOK(mask)||!Number.isSafeInteger(index)||index!==frames||index!==confirmed){invalidate();return false;}
  readySeen ||= ready;frames++;return true;
 }
 function afterFrame({index,ran=false}={}){
  if(closed||invalid||!['booting','running'].includes(state))return false;
  if(ran!==true||index!==confirmed||frames!==confirmed+1){invalidate();return false;}
  confirmed++;return true;
 }
 function applyReceipt(r,fromStatus){
  if(closed||!r||r.verification!==TRUST||!TERMINAL.has(r.status)||r.publicRankingUpdated!==(fromStatus?false:r.status==='recorded'))return false;
  if(!fromStatus&&!['recorded','not-ranked','review-required'].includes(r.status))return false;
  notify(busyRecovery&&r.status==='cancelled'?'busy-cancelled':r.status,{localScore:score});return true;
 }
 async function refreshBoard(){
  if(closed)return;
  try{const rows=await transport.board(5);if(!closed&&Array.isArray(rows))onBoard(rows);}catch{}
 }
 async function recoverBusy(){
  // Every finish retry was explicitly rejected; cancel once with the same
  // nonce, never submit the score again. Ambiguous cancellation keeps status.
  let cancelled=false;try{cancelled=await transport.cancel()===true;}catch{}
  if(closed)return null;
  if(cancelled){started=false;notify('busy-cancelled',{localScore:score});return Object.freeze({status:'cancelled',localScore:score,verification:TRUST});}
  notify('submission-unknown',{localScore:score,busyRecovery:true});return null;
 }
 async function complete(final,{frameIndex,terminalObserved=false}={}){
  if(closed||invalid||state!=='running'||finishing)return null;
  if(terminalObserved!==true||!validFinal(final,profile)||!readySeen||frames<1||confirmed!==frames||frameIndex!==confirmed-1){invalidate();return null;}
  const candidate=Object.freeze({kind:profile.kind,score:final.score,stableFrames:25,verified:false,eligibleForSubmission:false});
  score=candidate.score;finishing=true;pollStartedAt=now();notify('submitting',{localScore:score});
  if(closed)return null;
  let r;try{r=await transport.finish(candidate);}catch{}
  if(closed)return null;
  if(r?.status==='busy'&&r.verification===TRUST&&r.publicRankingUpdated===false){busyRecovery=true;return await recoverBusy();}
  if(!applyReceipt(r,false)){notify('submission-unknown',{localScore:score});return null;}
  if(r.status==='recorded')await refreshBoard();
  return closed?null:Object.freeze({status:r.status,localScore:score,verification:TRUST});
 }
 async function checkStatus(){
  if(closed||checking||state!=='submission-unknown')return null;
  const t=now(),elapsed=t-pollStartedAt;
  if(!Number.isFinite(t)||!Number.isFinite(pollStartedAt)||elapsed<0)return null;
  if(elapsed>=STATUS_WINDOW_MS||checks>=STATUS_MAX_CHECKS){notify('status-window-ended',{localScore:score});stopTransport();return null;}
  if(t-lastCheck<statusInterval(elapsed))return null;
  checks++;lastCheck=t;checking=true;
  try{
   const r=await transport.status();if(closed)return null;
   if(busyRecovery&&r?.status==='started'&&r.verification===TRUST&&r.publicRankingUpdated===false)return await recoverBusy();
   if(!applyReceipt(r,true))return null;
   if(r.status==='recorded')await refreshBoard();
   return closed?null:Object.freeze({status:r.status,localScore:score,verification:TRUST});
  }catch{return null;}finally{checking=false;}
 }
 return Object.freeze({get phase(){return state;},get recordedFrames(){return frames;},start,recordFrame,afterFrame,complete,checkStatus,invalidate,close});
}
