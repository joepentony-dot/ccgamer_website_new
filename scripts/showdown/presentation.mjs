// A private, synthetic-only projection for the local design rehearsal.
// Production projection must separately qualify publication and data-use policy.
import {podium,createTournament,openMatch,openWebsiteFixtureMatch,expectedPreparedSettlement} from './engine.mjs';
import {catalogueIndex} from './media-rights.mjs';
const fail = message => {throw new Error(message);};
export const roundName=(round,total)=>round===total?'Grand final':round===total-1?'Semi-finals':round===total-2?'Quarter-finals':'Round of '+2**(total-round+1);
export function projectFixture(state, entrants, {synthetic=false, now}={}){
  if(synthetic!==true||!Number.isSafeInteger(now)||now<0)fail('Synthetic rehearsal only');
  return projectBracket(state,entrants,now);
}
function projectBracket(state,entrants,now){
  if(![16,32,64].includes(state?.entrants?.length)||!Array.isArray(entrants))fail('Invalid bracket');
  const map=new Map();
  for(const e of entrants){
    if(typeof e?.key!=='string'||typeof e.title!=='string'||!e.title.trim()||map.has(e.key))fail('Ambiguous entrant');
    map.set(e.key,{key:e.key,title:e.title,system:String(e.system??'')});
  }
  if(state.entrants.some(k=>!map.has(k)))fail('Missing entrant metadata');
  const groups=Array.from({length:state.rounds},(_,i)=>({id:'R'+(i+1),name:roundName(i+1,state.rounds),cards:[]}));
  const third={id:'THIRD',name:'Third-place playoff',cards:[]};
  for(const m of state.matches){
    const a=m.attempts.at(-1), decided=!!m.result;
    const status=decided?'decided':a?.status==='tie'?'rematch':a?.status==='open'?(now>=a.deadline?'awaiting':'voting'):m.slots.every(Boolean)?'ready':'pending';
    const card={id:m.id,status,attempt:a?.number??0,deadline:status==='voting'||status==='awaiting'?a.deadline:null,
      slots:m.slots.map((key,i)=>({choice:i?'B':'A',title:key?map.get(key)?.title??fail('Unknown entrant'):'To be decided',
        system:key?map.get(key).system:'',winner:decided&&m.result.winner===key,
        source:m.sources[i]??null,votes:decided||status==='rematch'?a.counts?.[i?'B':'A']??null:null}))};
    (m.id==='THIRD'?third:groups[m.round-1]).cards.push(card);
  }
  const p=podium(state);
  return {size:state.entrants.length, completed:state.matches.filter(m=>m.result).length,total:state.matches.length,
    groups:[...groups,third],podium:p?Object.fromEntries(Object.entries(p).map(([role,key])=>[role,map.get(key).title])):null};
}

// Server-side read model candidate. Receipts must come from the future verified
// existing publication owner; this function does NOT establish their authority.
// Never use request/client-provided release events, and never expose the private state.
export function projectHubDraft({state,catalogue,releaseEvents,now}){
  if(!Number.isSafeInteger(now)||now<0||state?.version!==1||state.voteSource!==undefined||
     typeof state.id!=='string'||!/^[-a-z0-9]{1,100}$/.test(state.id)||!Array.isArray(state.matches)||
     !Array.isArray(releaseEvents)||releaseEvents.length>4096)fail('Invalid hub draft inputs');
  const index=catalogueIndex(catalogue);
  if(!Array.isArray(state.entrants)||state.entrants.some(k=>!index.has(k)))fail('Canonical catalogue required');
  const shadow=replayReleaseEvents(state,releaseEvents,now);
  const result=projectBracket(shadow,state.entrants.map(k=>index.get(k)),now);
  return {mode:'private-public-hub-draft',tournamentId:state.id,genre:state.genre,revision:releaseEvents.length,
    publishEnabled:false,releaseQualified:false, ...result};
}

// Shared private release replay. Authority is established by the caller's transaction store.
export function replayReleaseEvents(state,releaseEvents,now){
  if(!Number.isSafeInteger(now)||now<0||!Array.isArray(releaseEvents)||releaseEvents.length>4096||
     ![undefined,'website-fixture'].includes(state?.voteSource))fail('Invalid release replay');
  let shadow=createTournament({id:state.id,genre:state.genre,entrants:state.entrants,hours:state.hours});
  if(state.voteSource==='website-fixture')shadow={...shadow,voteSource:state.voteSource};
  if(state.matches.length!==shadow.matches.length||state.rounds!==shadow.rounds||
     shadow.matches.some(s=>{const m=state.matches.find(x=>x.id===s.id);return !m||m.round!==s.round||
       JSON.stringify(m.sources)!==JSON.stringify(s.sources)||!Array.isArray(m.attempts)||!Array.isArray(m.slots)||m.slots.length!==2;}))fail('Invalid internal bracket topology');
  let latest=-1;
  for(const e of releaseEvents){
    if(!e||typeof e!=='object'||Object.keys(e).length!==4||!['matchId','attempt','action','releasedAt'].every(k=>Object.hasOwn(e,k))||
       !Number.isSafeInteger(e.attempt)||e.attempt<1||!['open','reveal'].includes(e.action)||
       !Number.isSafeInteger(e.releasedAt)||e.releasedAt<0||e.releasedAt<latest||e.releasedAt>now)fail('Invalid release event');
    latest=e.releasedAt;
    const m=state.matches.find(x=>x.id===e.matchId),p=shadow.matches.find(x=>x.id===e.matchId),a=m?.attempts[e.attempt-1];
    if(!p||!a||a.number!==e.attempt)fail('Unbound release event');
    if(e.action==='open'){
      if(e.attempt!==p.attempts.length+1||e.releasedAt<a.openedAt||JSON.stringify(p.slots)!==JSON.stringify(m.slots))fail('Unrevealed dependency or stale opening');
      shadow=state.voteSource==='website-fixture'?openWebsiteFixtureMatch(shadow,e.matchId,{openedAt:a.openedAt}):openMatch(shadow,e.matchId,{openedAt:a.openedAt,videoIds:a.videoIds});
      if(shadow.matches.find(x=>x.id===e.matchId).attempts.at(-1).deadline!==a.deadline)fail('Opening deadline mismatch');
    }else{
      const visible=p.attempts.at(-1);
      if(!visible||visible.number!==e.attempt||visible.status!=='open'||!['tie','decided'].includes(a.status)||
         e.releasedAt<a.closedAt||!Number.isSafeInteger(a.closedAt))fail('Unbound or premature result release');
      const next=expectedPreparedSettlement(shadow,e.matchId,{now:a.closedAt,counts:a.counts});
      const q=next.matches.find(x=>x.id===e.matchId);
      if(q.attempts.at(-1).status!==a.status||(a.status==='decided'&&JSON.stringify(q.result)!==JSON.stringify(m.result)))fail('Result mismatch');
      shadow=next;
    }
  }
  return shadow;
}
