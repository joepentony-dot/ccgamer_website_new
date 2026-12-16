/** Default-off verified Paradroid cabinet bridge. Shared ranked lifecycle, no new transport. */
import {createParadroidNativeController} from './native-ranked-controller.mjs';
import {createArenaParticipation} from '../../client/arena-participation.mjs';
import {createArenaAutomaticEntryPanel} from '../../view/arena-entry-panel.mjs?ccg_rev=20261216_auto_entry_v2';
import {createArenaBoardRefresh} from '../../view/arena-board-refresh.mjs?ccg_rev=20261216_shared_refresh_v1';
import {normaliseArenaBoard} from '../../view/arena-board.mjs?ccg_rev=20261211_arena_terminal_v9';
const expected={community:true,gameKey:'c64-paradroid',board:'alltime',challengeSlug:null,maxScore:9999999};
export function mountParadroidRankedCabinet({doc,stage,board,phoneBoard,mediaVerified=false,isCurrent=()=>true,makeController=createParadroidNativeController}={}){
 const win=doc?.defaultView;
 if(mediaVerified!==true||!stage||!board||win?.location?.origin!=='https://www.cheekycommodoregamer.co.uk'||!isCurrent())return null;
 let disposed=false,controller=null,entry=null,refresh=null,playing=false,lastTerminal=false;
 const current=()=>!disposed&&isCurrent();
 const participation=createArenaParticipation({win,onChange:()=>entry?.paint(),onInvalidate:()=>controller?.participationChanged()});
 const status=(phase,words,score)=>{if(current())entry?.status(phase,words,score);};
 const phaseWords={starting:'PREPARING AUTOMATIC SCORE',running:'AUTOMATIC SCORE ACTIVE',submitting:'RECORDING SCORE','settling-zero':'ZERO SCORE · GETTING NEXT GAME READY','zero-score':'ZERO SCORE · NOT RANKED',recorded:'SCORE ACCEPTED · SEE TOP FIVE','not-ranked':'SCORE RECEIVED · DID NOT IMPROVE TOP FIVE','submission-unknown':'CHECKING SCORE RECEIPT AUTOMATICALLY','local-only':'LOCAL PLAY ONLY',cancelled:'LOCAL PLAY ONLY',expired:'SCORE RECEIPT EXPIRED','review-required':'SCORE NOT RECORDED · CONTACT ADMIN'};
 function showRows(rows){
  if(!current())return;
  const model=normaliseArenaBoard({ok:true,gameKey:expected.gameKey,board:'alltime',status:Array.isArray(rows)?'available':'unavailable',records:Array.isArray(rows)?rows.map(r=>({playerName:r.displayName,score:r.score})):[]},expected);
  for(const target of [board,phoneBoard].filter(Boolean)){
   const title=doc.createElement('strong');title.textContent='COMMUNITY TOP 5';
   const list=doc.createElement('ol');list.className='ccg-future-ranked-rows';
   for(let i=0;i<5;i++){const row=doc.createElement('li'),name=doc.createElement('span'),points=doc.createElement('b');name.textContent='#'+(i+1)+' '+(model.rows[i]?.name??'—');points.textContent=model.rows[i]?.score.toLocaleString('en-GB')??'—';row.append(name,points);list.append(row);}
   const note=doc.createElement('small');note.textContent=model.status==='unavailable'?'LEADERBOARD UNAVAILABLE':model.status==='empty'?'AWAITING FIRST SCORE':'COMMUNITY SCORES';
   target.replaceChildren(title,list,note);
  }
 }
 controller=makeController({enabled:true,mediaVerified,win,isCurrent:current,getParticipation:()=>participation.getState(),onBoard:showRows,onResult:d=>{if(current())stage.setAttribute('data-ccg-arena-result',JSON.stringify(d));},onStatus:s=>status(s.phase,phaseWords[s.phase]??'LOCAL PLAY ONLY',s.localScore),onStartStatus:s=>{if(s==='not-ready'||s==='start-failed')status('local-only','SCORE SERVICE NOT READY · PRESS FIRE TO RETRY');}});
 if(!controller){participation.dispose();return null;}
 entry=createArenaAutomaticEntryPanel({doc,stage,game:'Paradroid',win,participation,startHint:'Press FIRE at the briefing.',checkStatus:()=>void controller.checkStatus()});
 refresh=createArenaBoardRefresh({doc,read:controller.readBoard,isCurrent:current,automatic:true});
 const wrapper=doc.createElement('div');wrapper.className='ccg-future-ranked-refresh';wrapper.append(refresh.button);stage.insertAdjacentElement('afterend',wrapper);
 showRows(null);
 void controller.readBoard();void entry.refreshMember();
 return Object.freeze({filterNativeFire:controller.filterNativeFire,observe(frame){
  if(!current())return null;
  const result=controller.observe(frame),o=frame.observation;
  if(controller.observerPhase==='running')playing=true;
  if(o?.terminalDisplayStable&&!lastTerminal){playing=false;entry.finish(o.score);}
  lastTerminal=Boolean(o?.terminalDisplayStable);
  entry.sync(controller.canArm,playing);
  return result;
 },dispose(){if(disposed)return;disposed=true;controller.dispose();participation.dispose();entry.dispose();refresh.dispose();wrapper.remove();}});
}
