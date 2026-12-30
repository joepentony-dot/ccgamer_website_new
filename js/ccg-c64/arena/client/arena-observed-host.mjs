/** Shared observed-game host. Adapters require explicit, game-specific admission. Aztec candidate is not mounted. */
import {admittedArenaRunProfile} from './arena-score-profiles.mjs?ccg_rev=20261216_registry_v1';
import {createArenaSupabaseTransport} from './arena-supabase-transport.mjs?ccg_rev=20261229_community_arena_v1';
import {createSupabaseRankedRun} from './arena-supabase-ranked-run.mjs?ccg_rev=20261229_community_arena_v1';
import {createArenaBoardReader} from './arena-board-reader.mjs?ccg_rev=20261229_community_arena_v1';
export function createObservedArenaHost({enabled=false,paradroidAdmission=false,aztecAdmission=false,gameKey,win,observer,isCurrent=()=>true,fetchImpl,onStatus=()=>{},onBoard=()=>{},onResult=()=>{},captureBest,makeTransport=createArenaSupabaseTransport,makeRun=createSupabaseRankedRun}={}){
 const profile=admittedArenaRunProfile(gameKey,{paradroidAdmission,aztecAdmission});
 if(enabled!==true||!['c64-paradroid','c64-aztec-challenge'].includes(gameKey)||!profile||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk'||!observer)return null;
 let disposed=false,epoch=0,run=null,activeTransport=null,index=0,nativeArmed=false;
 const current=()=>!disposed&&isCurrent();
 const transport=()=>makeTransport({enabled:true,win,profile,fetchImpl,paradroidAdmission,aztecAdmission,refreshCurrent:current});
 const reader=createArenaBoardReader({openTransport:transport,isCurrent:current,onBoard});
 const locked=()=>['starting','booting','running','submitting','settling-zero','submission-unknown'].includes(run?.phase);
 const ready=()=>current()&&observer.canArm===true&&!locked();
 const {discardPrevious}=reader;
 function retire(replay){
  epoch++;const old=run;run=null;activeTransport=null;index=0;nativeArmed=false;
  if(!replay)discardPrevious();
  if(!old)return;
  const retained=replay&&gameKey==='c64-paradroid'&&reader.retainPrevious(old);
  if(!retained&&!old.invalidate())old.close();
  if(current())onStatus({phase:'local-only'});
 }
 function invalidate(){retire(false);}
 async function reserve(publishName){
  if(!ready())return null;
  retire(true);const rev=epoch,t=transport();if(!t)return null;
  let acceptBest;
  const next=makeRun({enabled:true,gameKey,paradroidAdmission,aztecAdmission,transport:t,autoRecover:true,refreshCurrent:current,prepareStart:()=>current()&&rev===epoch&&observer.canArm===true,
   onStatus:s=>{
    if(!current())return;
    if(rev===epoch)onStatus(s);
    else if(reader.isPrevious(next)&&Number.isSafeInteger(s.personalBest))acceptBest?.(s.personalBest);
   },
   beginBoardRead:()=>{acceptBest=captureBest?.();return reader.beginRead();},
   onBoard:(rows,order)=>{if(current()&&(rev===epoch||reader.isPrevious(next)))reader.publish(rows,order);},
   onResult:d=>{if(current()&&rev===epoch)onResult(d);}});
  if(!next){t.close();return null;}
  run=next;activeTransport=t;
  const ok=await next.start({publishName,consent:true});
  if(!ok||!current()||epoch!==rev||run!==next)return null;
  if(!observer.canArm){invalidate();return null;}
  return Object.freeze({ready:true,cancel(){if(epoch===rev&&run===next)invalidate();}});
 }
 function arm(){if(!current()||run?.phase!=='running'||nativeArmed)return false;if(observer.arm()!==true){invalidate();return false;}nativeArmed=true;return true;}
 function observe(o,meta){
  if(!current())return null;
  const final=observer.observe(o,meta?.ran===true);
  // A pending reservation belongs to one uninterrupted ready screen.
  // A later briefing cannot restore an earlier press, even at the same score.
  if(!nativeArmed&&!observer.canArm&&(run?.phase==='starting'||run?.phase==='booting')){
   invalidate();return null;
  }
  if(observer.phase==='invalid'&&['starting','booting','running'].includes(run?.phase)){invalidate();return null;}
  if(run?.phase!=='running')return final;
  if(!nativeArmed){if(!observer.canArm)invalidate();return null;}
  if(!['running','completed'].includes(observer.phase))return final;
  if(!run.recordFrame({index,mask:meta.mask,canonical:true,ready:true})||!run.afterFrame({index,ran:true})){invalidate();return null;}
  const completedIndex=index++;
  if(final)return run.complete(final,{frameIndex:completedIndex,terminalObserved:true});
  if(observer.phase==='completed')return run.completeZero({frameIndex:completedIndex,terminalObserved:true,stableFrames:25});
  return null;
 }
 function authChanged(e){if(run&&activeTransport?.repeatsSignIn?.(e))return;if(e?.detail?.event==='TOKEN_REFRESHED'&&e.detail.session===undefined)return;invalidate();observer.reset();}
 win.addEventListener?.('ccg:auth-changed',authChanged);
 return Object.freeze({reserve,arm,observe,readBoard:reader.read,invalidate,discardPrevious,checkStatus:()=>run?.checkStatus(),get canArm(){return ready();},get phase(){return run?.phase??'idle';},dispose(){if(disposed)return;disposed=true;invalidate();observer.reset();reader.dispose();win.removeEventListener?.('ccg:auth-changed',authChanged);}});
}
