/** Dropzone community mode: admit a receipt BEFORE a natural zero-score start.
 * No synthetic input, replay, external worker or polling. Exact CRT checked by mount.
 */
import {createArenaSupabaseTransport} from './arena-supabase-transport.mjs?ccg_rev=20261229_community_arena_v1';
import {createSupabaseRankedRun,COMMUNITY_BOARD_LABEL} from './arena-supabase-ranked-run.mjs?ccg_rev=20261229_community_arena_v1';
import {createArenaBoardReader} from './arena-board-reader.mjs?ccg_rev=20261229_community_arena_v1';
export {COMMUNITY_BOARD_LABEL};
const GAME='c64-dropzone';
import {arenaScoreProfile} from './arena-score-profiles.mjs?ccg_rev=20261216_registry_v1';
const PROFILE=arenaScoreProfile(GAME);
const WAIT_MS=90000,MAX_NATIVE_START_FRAMES=150;
const idle=u=>u?.phase==='inactive'&&u.score===null||u?.phase==='completed'&&Number.isInteger(u.score)&&u.score>=0&&u.score<=PROFILE.maxScore;
const active=u=>u?.phase==='active'&&Number.isInteger(u.score)&&u.score>=0&&u.score<=PROFILE.maxScore;
const validTerminal=u=>['terminal','completed'].includes(u?.phase)&&Number.isInteger(u.score)&&u.score>=0&&u.score<=PROFILE.maxScore;
const locked=new Set(['starting','booting','running','submitting','settling-zero','submission-unknown']);
export function createDropzoneTop5Host({enabled=false,win,fetchImpl,isCurrent=()=>true,onStatus=()=>{},onBoard=()=>{},onResult=()=>{},onDiagnostic=()=>{},captureBest,now=()=>Date.now(),makeTransport=createArenaSupabaseTransport,makeRun=createSupabaseRankedRun}={}){
 if(enabled!==true||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk')return null;
 let disposed=false,run=null,activeTransport=null,epoch=0,index=0,latest=null,armedAt=null,armedFrames=0,inGame=false,lastScore=0,boardReader=null,maxTerminalFrames=0;
 const current=()=>!disposed&&isCurrent();
 const make=()=>makeTransport({enabled:true,win,profile:PROFILE,fetchImpl,refreshCurrent:current});
 boardReader=createArenaBoardReader({openTransport:make,isCurrent:current,onBoard});
 const canArm=()=>current()&&idle(latest)&&!locked.has(run?.phase);
 function snapshot(reason){
  return Object.freeze({reason,observedFrames:index,lastScore,maxTerminalFrames,hudPhase:latest?.phase??'unknown'});
 }
 function diagnose(){
  if(!current()||!run||!['starting','booting','running'].includes(run.phase))return null;
  return snapshot(!inGame?'waiting-for-fresh-game':maxTerminalFrames>0?'terminal-match-not-confirmed':'no-terminal-match-observed');
 }
 function invalidate(reason='manual-or-lifecycle'){
  boardReader.discardPrevious();
  retire(reason,false);
 }
 function retire(reason,replay){
  const old=run,wasActive=old&&(['starting','booting','running'].includes(old.phase)||(old.phase==='local-only'&&inGame));
  const lifecycle=reason==='manual-or-lifecycle'||reason==='managed-teardown';
  const diagnostic=wasActive&&reason!=='zero-score-completed'?snapshot(lifecycle&&inGame?(maxTerminalFrames>0?'terminal-match-not-confirmed-on-exit':'no-terminal-match-observed-on-exit'):reason):null;
  // Local evidence must survive even when the mount is no longer current.
  if(diagnostic){try{onDiagnostic(diagnostic);}catch{}}
  epoch++;run=null;activeTransport=null;armedAt=null;armedFrames=0;inGame=false;index=0;lastScore=0;maxTerminalFrames=0;
  if(!old)return;
  const retained=replay&&boardReader.retainPrevious(old);
  if(!retained&&!old.invalidate())old.close();
  if(current())onStatus({phase:'local-only',...(diagnostic?{diagnostic}:reason==='zero-score-completed'?{localScore:0}:{})});
 }
 function readBoard(){return boardReader.read();}
 async function start(publishName){
  if(!canArm())return false;
  retire('replay',true);
  const e=epoch,t=make();if(!t)return false;
  let acceptBest;
  const next=makeRun({enabled:true,gameKey:GAME,dropzoneAdmission:true,transport:t,now,autoRecover:true,refreshCurrent:current,
   prepareStart:()=>{if(!current()||e!==epoch||!idle(latest))return false;armedAt=now();return Number.isFinite(armedAt);},
   onStatus:s=>{
    if(!current())return;
    if(e===epoch)onStatus(s.phase==='running'&&!inGame?{...s,phase:'armed'}:s);
    else if(boardReader.isPrevious(next)&&Number.isSafeInteger(s.personalBest))acceptBest?.(s.personalBest);
   },
   onResult:diagnostic=>{if(current()&&e===epoch)onResult(diagnostic);},
   beginBoardRead:()=>{acceptBest=captureBest?.();return boardReader.beginRead();},
   onBoard:(rows,order)=>{if(current()&&(e===epoch||boardReader.isPrevious(next)))boardReader.publish(rows,order);}
  });
  if(!next){t.close();return false;}run=next;activeTransport=t;
  return await next.start({publishName,consent:true});
 }
 async function reserve(publishName){
  const expectedEpoch=epoch+1;
  const ok=await start(publishName);
  const admitted=run,rev=epoch;
  if(!ok||rev!==expectedEpoch||!admitted||admitted.phase!=='running'||inGame)return null;
  return Object.freeze({ready:true,cancel(){if(run===admitted&&epoch===rev)invalidate('native-start-cancelled');}});
 }
 function observe(update,meta,stableFrames){
  if(!current())return false;
  const previous=latest;latest=update;
  if(!run||!['starting','booting','running'].includes(run.phase))return false;
  if(meta?.ran!==true){invalidate('frame-not-run');return false;}
  if(run.phase==='starting'||run.phase==='booting'){
   // A start before the admission acknowledgement can never be adopted later.
   if(!idle(update))invalidate('game-started-before-receipt');return false;
  }
  if(!inGame){
   const elapsed=now()-armedAt;
   if(armedAt===null||!Number.isFinite(elapsed)||elapsed<0||elapsed>=WAIT_MS){invalidate('start-window-expired');return false;}
   if(idle(update)){
    // After a definitive receipt acknowledgement, the original title FIRE
    // reaches a zero HUD in roughly 15–16 native frames. A missing native
    // start must cancel its known receipt, not monopolise the account.
    if(++armedFrames>=MAX_NATIVE_START_FRAMES)invalidate('native-start-not-observed');
    return false;
   }
   if(!idle(previous)||!active(update)||update.score!==0){invalidate('fresh-zero-not-observed');return false;}
   inGame=true;lastScore=0;onStatus({phase:'running',verification:'community-unverified'});
  }
  if(!active(update)&&!validTerminal(update)){invalidate('hud-lost-before-confirmed-game-over');return false;}
  if(update.score<lastScore){invalidate('score-decreased-before-confirmed-game-over');return false;}
  if(update.phase==='completed'&&update.justCompleted!==true){invalidate('unexpected-repeated-completion');return false;}
  if(Number.isInteger(stableFrames)&&stableFrames>=0&&stableFrames<=100)maxTerminalFrames=Math.max(maxTerminalFrames,stableFrames);
  lastScore=update.score;
  if(!run.recordFrame({index,mask:meta.mask,canonical:true,ready:true})||!run.afterFrame({index,ran:true})){invalidate('frame-or-input-validation-failed');return false;}
  const completedIndex=index++;
  if(update.justCompleted===true){
   if(update.phase!=='completed'||stableFrames!==25){invalidate('terminal-confirmation-invalid');return false;}
   // A genuine zero-point loss ends the attempt without publishing a score.
   if(update.score===0)return run.completeZero({frameIndex:completedIndex,terminalObserved:true,stableFrames});
   const final={kind:PROFILE.finalKind,score:update.score,stableFrames,verified:false,eligibleForSubmission:false};
   return run.complete(final,{frameIndex:completedIndex,terminalObserved:true});
  }
  return true;
 }
 function dispose(){if(disposed)return;disposed=true;invalidate('managed-teardown');boardReader.dispose();win.removeEventListener?.('ccg:auth-changed',authChanged);}
 function authChanged(e){if(run&&activeTransport?.repeatsSignIn?.(e))return;if(e?.detail?.event!=='TOKEN_REFRESHED'||e.detail.session!==undefined)invalidate('membership-session-changed');}
 win.addEventListener?.('ccg:auth-changed',authChanged);
 return Object.freeze({start,reserve,observe,readBoard,invalidate,discardPrevious:boardReader.discardPrevious,dispose,diagnose,checkStatus:()=>run?.checkStatus(),get canArm(){return canArm();},get phase(){return run?.phase==='running'&&!inGame?'armed':run?.phase??'idle';}});
}
