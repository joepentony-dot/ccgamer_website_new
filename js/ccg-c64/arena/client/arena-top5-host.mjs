/** Existing verified Sierra observer + community leaderboard integration.
 * Default off. No replay, new auth client, external processor or timer polling.
 */
import {createArenaSupabaseTransport} from './arena-supabase-transport.mjs?ccg_rev=20261229_community_arena_v1';
import {createSupabaseRankedRun,COMMUNITY_BOARD_LABEL} from './arena-supabase-ranked-run.mjs?ccg_rev=20261229_community_arena_v1';
const GAME='c64-crossfire-sierra-online';
import {arenaScoreProfile} from './arena-score-profiles.mjs?ccg_rev=20261216_registry_v1';
const PROFILE=arenaScoreProfile(GAME);
const active=new Set(['starting','booting','running']);
import {createArenaBoardReader} from './arena-board-reader.mjs?ccg_rev=20261229_community_arena_v1';
export {COMMUNITY_BOARD_LABEL};
export function createArenaTop5Host({enabled=false,win,fetchImpl,observer,isCurrent=()=>true,prepareStart,onAbortStart=()=>{},onStatus=()=>{},onBoard=()=>{},onResult=()=>{},makeTransport=createArenaSupabaseTransport,makeRun=createSupabaseRankedRun}={}){
 if(enabled!==true||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk'||typeof prepareStart!=='function'||!observer)return null;
 let disposed=false,run=null,activeTransport=null,epoch=0,index=0,boardReader=null;
 const current=()=>!disposed&&isCurrent();
 const create=()=>makeTransport({enabled:true,win,profile:PROFILE,fetchImpl});
 boardReader=createArenaBoardReader({openTransport:create,isCurrent:current,onBoard});
 function invalidate(){
  epoch++;const old=run;run=null;activeTransport=null;
  if(old){
   // Stop an already armed automatic F1 before its next emulated tick.
   // Invalidating the score receipt must not leave a delayed ranked key press.
   try{onAbortStart();}catch{}
   if(!old.invalidate())old.close();
   if(current())onStatus({phase:'local-only'});
  }
 }
 function readBoard(){return boardReader.read();}
 async function start(publishName,prepare=prepareStart){
  if(!current()||active.has(run?.phase)||['submitting','settling-zero','submission-unknown'].includes(run?.phase)||!observer.sawGameOver||!['attract','completed','invalid'].includes(observer.phase))return false;
  invalidate();const rev=epoch;const transport=create();if(!transport)return false;index=0;
  // Community mode starts from the existing verified cartridge's observed
  // GAME OVER screen. No independent cold-boot proof is claimed.
  const next=makeRun({enabled:true,gameKey:GAME,transport,autoRecover:true,prepareStart:async()=>current()&&rev===epoch&&await prepare()===true,onStatus:s=>{if(current()&&rev===epoch){if(s.phase==='local-only'){try{onAbortStart();}catch{}}onStatus(s);}},onResult:diagnostic=>{if(current()&&rev===epoch)onResult(diagnostic);},beginBoardRead:boardReader.beginRead,onBoard:(rows,order)=>{if(current()&&rev===epoch){boardReader.publish(rows,order);}}});
  if(!next){transport.close();return false;}run=next;activeTransport=transport;
  return await next.start({publishName,consent:true});
 }
 async function reserve(publishName){
  const expectedEpoch=epoch+1;
  const ok=await start(publishName,()=>true);
  const admitted=run,rev=epoch;
  if(!ok||rev!==expectedEpoch||!admitted||admitted.phase!=='running')return null;
  return Object.freeze({ready:true,cancel(){if(run===admitted&&epoch===rev)invalidate();}});
 }
 function frame(meta){if(!current()||!['booting','running'].includes(run?.phase))return false;
  if(meta?.ran!==true){invalidate();return false;}
  if(!run.recordFrame({index,mask:meta.mask,canonical:true,ready:observer.phase==='running'}))return false;
  if(!run.afterFrame({index,ran:true}))return false;index++;return true;
 }
 function complete(final){if(current()&&run?.phase==='running'&&index>0)return run.complete(final,{frameIndex:index-1,terminalObserved:true});return null;}
 function dispose(){if(disposed)return;disposed=true;invalidate();boardReader.dispose();win.removeEventListener?.('ccg:auth-changed',authChanged);}
 function authChanged(e){if(run&&activeTransport?.repeatsSignIn?.(e))return;if(e?.detail?.event==='TOKEN_REFRESHED'&&e.detail.session===undefined)return;invalidate();}
 win.addEventListener?.('ccg:auth-changed',authChanged);
 return Object.freeze({start,reserve,readBoard,frame,complete,invalidate,dispose,checkStatus:()=>run?.checkStatus(),get phase(){return run?.phase??'idle';}});
}
