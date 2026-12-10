/** Existing verified Sierra observer + community leaderboard integration.
 * Default off. No replay, new auth client, external processor or timer polling.
 */
import {createArenaSupabaseTransport} from './arena-supabase-transport.mjs?ccg_rev=20261210_top5_v2';
import {createSupabaseRankedRun,COMMUNITY_BOARD_LABEL} from './arena-supabase-ranked-run.mjs?ccg_rev=20261210_top5_v3';
const GAME='c64-crossfire-sierra-online';
const PROFILE=Object.freeze({gameKey:GAME,catalogId:'owner-crt-more-crossfiresierraonline-0c60e852f438',mediaSha256:'0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab',mediaBytes:65728,finalKind:'sierra-crt-local-final-candidate',minScore:0,maxScore:999999,maxFrames:120});
const active=new Set(['starting','booting','running']);
export {COMMUNITY_BOARD_LABEL};
export function createArenaTop5Host({enabled=false,win,fetchImpl,observer,isCurrent=()=>true,prepareStart,onAbortStart=()=>{},onStatus=()=>{},onBoard=()=>{},makeTransport=createArenaSupabaseTransport,makeRun=createSupabaseRankedRun}={}){
 if(enabled!==true||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk'||typeof prepareStart!=='function'||!observer)return null;
 let disposed=false,run=null,epoch=0,index=0,boardTransport=null,boardBusy=false,boardRevision=0;
 const current=()=>!disposed&&isCurrent();
 const create=()=>makeTransport({enabled:true,win,profile:PROFILE,fetchImpl});
 function invalidate(){
  epoch++;const old=run;run=null;
  if(old){
   // Stop an already armed automatic F1 before its next emulated tick.
   // Invalidating the score receipt must not leave a delayed ranked key press.
   try{onAbortStart();}catch{}
   if(!old.invalidate())old.close();
   if(current())onStatus({phase:'local-only'});
  }
 }
 async function readBoard(){if(!current()||boardBusy)return;boardBusy=true;const rev=epoch,bv=boardRevision;try{boardTransport=create();const rows=await boardTransport?.board(5);if(current()&&rev===epoch&&bv===boardRevision&&Array.isArray(rows)){boardRevision++;onBoard(rows);}}finally{boardTransport?.close();boardTransport=null;boardBusy=false;}}
 async function start(publishName){
  if(!current()||active.has(run?.phase)||['submitting','submission-unknown'].includes(run?.phase)||!observer.sawGameOver||!['attract','completed','invalid'].includes(observer.phase))return false;
  invalidate();const rev=epoch;const transport=create();if(!transport)return false;index=0;
  // Community mode starts from the existing verified cartridge's observed
  // GAME OVER screen. No independent cold-boot proof is claimed.
  const next=makeRun({enabled:true,gameKey:GAME,transport,prepareStart:async()=>current()&&rev===epoch&&await prepareStart()===true,onStatus:s=>{if(current()&&rev===epoch){if(s.phase==='local-only'){try{onAbortStart();}catch{}}onStatus(s);}},onBoard:rows=>{if(current()&&rev===epoch){boardRevision++;onBoard(rows);}}});
  if(!next){transport.close();return false;}run=next;
  return await next.start({publishName,consent:true});
 }
 function frame(meta){if(!current()||!['booting','running'].includes(run?.phase))return false;
  if(meta?.ran!==true){invalidate();return false;}
  if(!run.recordFrame({index,mask:meta.mask,canonical:true,ready:observer.phase==='running'}))return false;
  if(!run.afterFrame({index,ran:true}))return false;index++;return true;
 }
 function complete(final){if(current()&&run?.phase==='running'&&index>0)return run.complete(final,{frameIndex:index-1,terminalObserved:true});return null;}
 function dispose(){if(disposed)return;disposed=true;invalidate();boardTransport?.close();win.removeEventListener?.('ccg:auth-changed',authChanged);}
 function authChanged(e){if(e?.detail?.event==='TOKEN_REFRESHED')return;invalidate();}
 win.addEventListener?.('ccg:auth-changed',authChanged);
 return Object.freeze({start,readBoard,frame,complete,invalidate,dispose,checkStatus:()=>run?.checkStatus(),get phase(){return run?.phase??'idle';}});
}
