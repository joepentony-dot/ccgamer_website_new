/** Staged Aztec ranked presentation, using the existing shared Arena UI.
 * Must be explicitly admitted with exact verified media and a fresh machine.
 * Never attach a receipt to a later local continuation.
 */
import {createAztecNativeControllerCandidate} from './native-ranked-controller.mjs?ccg_rev=20261229_community_arena_v1';
import {createArenaParticipation} from '../../client/arena-participation.mjs?ccg_rev=20261229_community_arena_v1';
import {createArenaSupabaseTransport} from '../../client/arena-supabase-transport.mjs?ccg_rev=20261229_community_arena_v1';
import {arenaRateLimitMessage} from '../../client/arena-rate-limit.mjs';
import {createArenaAutomaticEntryPanel} from '../../view/arena-entry-panel.mjs?ccg_rev=20261229_community_arena_v1';
import {createArenaBoardRefresh} from '../../view/arena-board-refresh.mjs';
import {normaliseArenaBoard,renderArenaCompactRows} from '../../view/arena-board.mjs';

const gameKey='c64-aztec-challenge';
const expected={community:true,gameKey,board:'alltime',challengeSlug:null,maxScore:99999999};
const words={starting:'PREPARING AUTOMATIC SCORE',running:'AUTOMATIC SCORE ACTIVE',submitting:'RECORDING SCORE',
 'settling-zero':'ZERO SCORE · NOT RANKED','zero-score':'ZERO SCORE · NOT RANKED',
 recorded:'SCORE ACCEPTED','not-ranked':'SCORE ACCEPTED · TOP 10 UNCHANGED',
 'submission-unknown':'CHECKING SCORE RECEIPT','local-only':'LOCAL PLAY ONLY',
 rejected:'SCORE NOT ACCEPTED',expired:'SCORE RECEIPT EXPIRED',cancelled:'SCORE NOT SAVED',
 'busy-cancelled':'SCORE NOT SAVED','status-window-ended':'SCORE NOT CONFIRMED'};

export function mountAztecRankedCabinetCandidate({doc,stage,board,phoneBoard,lowerBoard,phonePanel,
 aztecAdmission=false,mediaVerified=false,freshMachine=false,getMachine,isCurrent=()=>true,
 makeController=createAztecNativeControllerCandidate,makeTransport=createArenaSupabaseTransport,fetchImpl,pilot=false}={}){
 const win=doc?.defaultView;
 if(aztecAdmission!==true||mediaVerified!==true||freshMachine!==true||typeof getMachine!=='function'||
  !stage||!board||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk'||!isCurrent())return null;
 const machine=getMachine();if(!machine)return null;
 let disposed=false,controller=null,entry=null,refresh=null,phase='idle',receiptScore=null,
     firstFailure=null,rateLimitWords=null,controlsInTouchPanel=false;
 const current=()=>!disposed&&isCurrent()&&getMachine()===machine;
 // Both board refresh and personal-best lookup use explicit Aztec admission.
 const transport=opts=>makeTransport({...opts,aztecAdmission:true,...(fetchImpl?{fetchImpl}:{})});
 const participation=createArenaParticipation({win,onChange:()=>entry?.paint(),onInvalidate:()=>controller?.participationChanged()});
 function showRows(rows){
  if(!current())return;
  const model=normaliseArenaBoard({ok:true,gameKey,board:'alltime',status:Array.isArray(rows)?'available':'unavailable',
   records:Array.isArray(rows)?rows.map(r=>({playerName:r.displayName,score:r.score})):[]},expected);
  for(const target of [board,phoneBoard,lowerBoard].filter(Boolean))
   renderArenaCompactRows(doc,target,model,{full:target!==board,privateBoard:pilot===true});
 }
 function status(s,text,score,personalBest){
  if(!current())return;
  phase=s;
  if(['starting','local-only','closed'].includes(s))receiptScore=null;
  if(Number.isSafeInteger(score)&&score>=0)receiptScore=score;
  entry?.status(s,text??words[s]??'LOCAL PLAY ONLY',score,personalBest);
 }
 controller=makeController({enabled:true,aztecAdmission,mediaVerified,freshMachine,win,isCurrent:current,
  getParticipation:()=>participation.getState(),makeTransport:pilot?transport:opts=>participation.makeTransport(opts,transport),onBoard:showRows,
  onResult:d=>{if(current())stage.setAttribute('data-ccg-arena-result',JSON.stringify(d));},
  onStatus:s=>{if(s.phase!=='local-only'||s.reason)rateLimitWords=s.phase==='local-only'&&s.reason==='rate-limited'?arenaRateLimitMessage(s.retryAfterSeconds):null;
   // The receipt can be running while the cartridge is still on its card.
   const waiting=s.phase==='running'&&controller?.observerPhase!=='running';
   status(s.phase,waiting?'HOLD FIRE TO START THE GAME':rateLimitWords??words[s.phase],s.localScore,s.personalBest);},
  onStartStatus:s=>{
   if(s==='preparing')rateLimitWords=null;
   if(s==='not-ready'||s==='start-failed')status('local-only',rateLimitWords??'SCORE SERVICE NOT READY · RETRY FIRE OR TURN AUTOMATIC LEADERBOARDS OFF FOR LOCAL PLAY');
  }});
 if(!controller){participation.dispose();return null;}
 entry=createArenaAutomaticEntryPanel({doc,stage,game:'Aztec Challenge',gameKey,win,participation,makeBestTransport:transport,
  startHint:'Select one player, then press FIRE. Your ranked game ends at the first challenge where all five lives are lost. Reload the game from the library for another ranked attempt.',
  checkStatus:()=>void controller.checkStatus()});
 refresh=createArenaBoardRefresh({doc,read:controller.readBoard,isCurrent:current,automatic:true});
 const wrapper=doc.createElement('div');wrapper.className='ccg-future-ranked-refresh';wrapper.append(refresh.button);
 stage.insertAdjacentElement('afterend',wrapper);
 function syncMobileVisibility(immersive){
  const next=Boolean(immersive&&phonePanel);if(disposed||next===controlsInTouchPanel)return;
  controlsInTouchPanel=next;if(next)phonePanel.append(wrapper);else stage.insertAdjacentElement('afterend',wrapper);
  entry.placeInTouchPanel(next?phonePanel:null);
 }
 showRows(null);void controller.readBoard();void entry.refreshMember();
 function scoreNoteForFirstFailure(final){
  // Match the exact retained first-failure object, not a repeated numeric score.
  if(!current()||!final||final!==firstFailure||controller.observerPhase!=='completed'||receiptScore!==final.score)return null;
  return words[phase]??null;
 }
 return Object.freeze({filterNativeFire:byte=>current()?controller.filterNativeFire(byte):byte,
  scoreNote:o=>current()&&o&&controller.observerPhase==='running'&&phase==='running'?'AUTOMATIC SCORING ACTIVE':null,
  scoreNoteForFirstFailure,syncMobileVisibility,observe(frame){
   if(!current())return null;
   const wasArmed=controller.observerPhase==='armed';
   const result=controller.observe(frame);
   if(wasArmed&&controller.observerPhase==='running'&&phase==='running')status('running');
   const final=frame.firstFailure;
   if(final&&!firstFailure){firstFailure=final;entry.finish(final.score);}
   entry.sync(controller.canArm,controller.observerPhase==='running');
   return result;
  },dispose(){
   if(disposed)return;disposed=true;controller.dispose();participation.dispose();entry.dispose();refresh.dispose();wrapper.remove();
   stage.removeAttribute('data-ccg-arena-result');
  }});
}
