import {arenaRateLimitMessage} from '../../client/arena-rate-limit.mjs';
/** Default-off verified Paradroid cabinet bridge. Shared ranked lifecycle, no new transport. */
import {createParadroidNativeController} from './native-ranked-controller.mjs?ccg_rev=20261228_arena_refresh_v1';
import {createArenaParticipation} from '../../client/arena-participation.mjs?ccg_rev=20261228_arena_refresh_v1';
import {createArenaAutomaticEntryPanel} from '../../view/arena-entry-panel.mjs?ccg_rev=20261228_arena_refresh_v1';
import {createArenaBoardRefresh} from '../../view/arena-board-refresh.mjs?ccg_rev=20261220_rate_limit_v4';
import {normaliseArenaBoard,renderArenaCompactRows} from '../../view/arena-board.mjs?ccg_rev=20261220_rate_limit_v4';
const expected={community:true,gameKey:'c64-paradroid',board:'alltime',challengeSlug:null,maxScore:9999999};
export function mountParadroidRankedCabinet({doc,stage,board,phoneBoard,lowerBoard,phonePanel,mediaVerified=false,isCurrent=()=>true,makeController=createParadroidNativeController,makeTransport,pilot=false}={}){
 const win=doc?.defaultView;
 if(mediaVerified!==true||!stage||!board||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk'||!isCurrent())return null;
 let disposed=false,controller=null,entry=null,refresh=null,playing=false,lastTerminal=false,receiptPhase='idle',receiptScore=null,receiptCurrent=false,currentObservation=null,rateLimitWords=null;
 const current=()=>!disposed&&isCurrent();
 const participation=createArenaParticipation({win,onChange:()=>entry?.paint(),onInvalidate:()=>controller?.participationChanged()});
 const status=(phase,words,score,personalBest)=>{if(!current())return;receiptPhase=phase;if(phase==='starting'||phase==='local-only'||phase==='closed'){receiptScore=null;receiptCurrent=false;}if(phase==='submitting'||phase==='settling-zero')receiptCurrent=true;if(Number.isSafeInteger(score)&&score>=0)receiptScore=score;entry?.status(phase,words,score,personalBest);};
 const phaseWords={starting:'PREPARING AUTOMATIC SCORE',running:'AUTOMATIC SCORE ACTIVE',submitting:'RECORDING SCORE','settling-zero':'ZERO SCORE · GETTING NEXT GAME READY','zero-score':'ZERO SCORE · NOT RANKED',recorded:'SCORE ACCEPTED · SEE TOP 10','not-ranked':'SCORE RECEIVED · DID NOT IMPROVE TOP 10','submission-unknown':'CHECKING SCORE RECEIPT AUTOMATICALLY','local-only':'LOCAL PLAY ONLY',cancelled:'LOCAL PLAY ONLY',expired:'SCORE RECEIPT EXPIRED',rejected:'SCORE NOT ACCEPTED · AUTOMATIC CHECK','review-required':'SCORE NOT ACCEPTED · AUTOMATIC CHECK'};
 function showRows(rows){
  if(!current())return;
  const model=normaliseArenaBoard({ok:true,gameKey:expected.gameKey,board:'alltime',status:Array.isArray(rows)?'available':'unavailable',records:Array.isArray(rows)?rows.map(r=>({playerName:r.displayName,score:r.score})):[]},expected);
  for(const target of [board,phoneBoard,lowerBoard].filter(Boolean))
   renderArenaCompactRows(doc,target,model,{privateBoard:pilot,full:target!==board});
 }
 controller=makeController({enabled:true,mediaVerified,win,isCurrent:current,getParticipation:()=>participation.getState(),makeTransport:pilot?makeTransport:opts=>participation.makeTransport(opts,makeTransport),onBoard:showRows,onResult:d=>{if(current())stage.setAttribute('data-ccg-arena-result',JSON.stringify(d));},onStatus:s=>{if(s.phase!=='local-only'||s.reason)rateLimitWords=s.phase==='local-only'&&s.reason==='rate-limited'?arenaRateLimitMessage(s.retryAfterSeconds):null;status(s.phase,rateLimitWords??phaseWords[s.phase]??'LOCAL PLAY ONLY',s.localScore,s.personalBest);},onStartStatus:s=>{if(s==='preparing')rateLimitWords=null;if(s==='not-ready'||s==='start-failed')status('local-only',rateLimitWords??'SCORE SERVICE NOT READY · RETRY FIRE OR TURN AUTOMATIC LEADERBOARDS OFF FOR LOCAL PLAY');if(s==='local-started'){rateLimitWords=null;status('local-only','LOCAL PLAY · SCORE NOT SUBMITTED');}}});
 if(!controller){participation.dispose();return null;}
 entry=createArenaAutomaticEntryPanel({doc,stage,game:'Paradroid',gameKey:expected.gameKey,win,participation,...(makeTransport?{makeBestTransport:makeTransport}:{}),startHint:'Press FIRE at the briefing.',checkStatus:()=>void controller.checkStatus()});
 refresh=createArenaBoardRefresh({doc,read:controller.readBoard,isCurrent:current,automatic:true});
 const wrapper=doc.createElement('div');wrapper.className='ccg-future-ranked-refresh';wrapper.append(refresh.button);stage.insertAdjacentElement('afterend',wrapper);
 // The same controls move into the on-demand touch panel; no second
 // refresh button, participation panel or leaderboard request is created.
 let controlsInTouchPanel=false;
 function syncMobileVisibility(immersive){
  const next=Boolean(immersive&&phonePanel);
  if(disposed||next===controlsInTouchPanel)return;
  controlsInTouchPanel=next;
  if(next)phonePanel.append(wrapper);
  else stage.insertAdjacentElement('afterend',wrapper);
  entry.placeInTouchPanel(next?phonePanel:null);
 }
 showRows(null);
 void controller.readBoard();void entry.refreshMember();
 // Only describe the receipt belonging to the currently displayed final.
 // The entry panel independently retains any previous-game receipt notice.
 function scoreNote(o){
  if(!current()||!o)return null;
  if(controller.observerPhase==='running'&&receiptPhase==='running'&&!o.terminalDisplayStable)return 'AUTOMATIC SCORING ACTIVE';
  if(!isReceiptFinal(o))return null;
  return {submitting:'SUBMITTING SCORE',recorded:'SCORE ACCEPTED', 'not-ranked':'SCORE RECEIVED · TOP 10 UNCHANGED','settling-zero':'SETTLING ZERO SCORE','zero-score':'ZERO SCORE · NOT RANKED','submission-unknown':'CHECKING SCORE RECEIPT',rejected:'SCORE NOT ACCEPTED','review-required':'SCORE NOT ACCEPTED',expired:'SCORE RECEIPT EXPIRED','busy-cancelled':'SCORE NOT SAVED',cancelled:'SCORE NOT SAVED','status-window-ended':'SCORE NOT CONFIRMED'}[receiptPhase]??null;
 }
 // The original initials/rank screen changes the secondary message but
 // keeps the exact paired GAME OVER heading and final score. Carry the
 // already-qualified receipt through that display only; never attach
 // it to an unrelated later run with the same numeric score.
 function isReceiptFinal(o){
  return Boolean(current()&&o&&receiptCurrent&&controller.observerPhase==='completed'&&receiptScore===o.score&&
   (o.terminalDisplayStable||(o===currentObservation&&['terminal','game-over-other'].includes(controller.displayBoundary))));
 }
 return Object.freeze({filterNativeFire:controller.filterNativeFire,scoreNote,isReceiptFinal,syncMobileVisibility,observe(frame){
  if(!current())return null;
  const result=controller.observe(frame),o=frame.observation;
  playing=controller.observerPhase==='running';
  // Once a terminal display is left, a delayed previous-game receipt
  // must never label a later local game with the same numeric score.
  currentObservation=o;
  const gameOver=Boolean(o?.terminalDisplayStable||isReceiptFinal(o));
  if(lastTerminal&&!gameOver)receiptCurrent=false;
  if(o?.terminalDisplayStable&&!lastTerminal){playing=false;entry.finish(o.score);}
  lastTerminal=gameOver;
  entry.sync(controller.canArm,playing);
  return result;
 },dispose(){if(disposed)return;disposed=true;controller.dispose();participation.dispose();entry.dispose();refresh.dispose();wrapper.remove();}});
}
