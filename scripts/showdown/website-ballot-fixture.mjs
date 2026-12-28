// Alternative SOURCE REHEARSAL ONLY. Not an enabled voting mode, route,
// production auth service or separate tournament engine. No real accounts,
// API data, public results, durable storage or network transport.
import {createTournament,openWebsiteFixtureMatch,expectedPreparedSettlement} from './engine.mjs';
const fail=m=>{throw new Error(m);};
const fixtureMember=x=>typeof x==='string'&&/^demo-member-[1-9][0-9]{0,5}$/.test(x);
const validClock=x=>Number.isSafeInteger(x)&&x>=0;
const exact=(x,fields)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===fields.length&&fields.every(f=>Object.hasOwn(x,f));
export function createWebsiteBallotFixture({id,entrants,genre='arcade',hours=48,clock,resolveMember}={}){
 if(!/^fixture-[a-z0-9-]{1,80}$/.test(id)||!Array.isArray(entrants)||!entrants.every(k=>/^demo:[0-9]+$/.test(k))||
   typeof clock!=='function'||typeof resolveMember!=='function')fail('Synthetic website ballot dependencies required');
 let state={...createTournament({id,genre,entrants,hours}),voteSource:'website-fixture'};
 const ballots=new Map();
 let lastObservedClock=-1;
 const now=()=>{
  const t=clock();if(!validClock(t))fail('Invalid fixture clock');
  // An observed deadline cannot be reopened by a wall-clock rollback.
  // Fail closed until the clock catches up; never move the watermark backwards.
  if(t<lastObservedClock)fail('Fixture clock moved backwards');
  lastObservedClock=t;return t;
 };
 const match=id=>state.matches.find(m=>m.id===id)||fail('Unknown match');
 const key=(id,attempt)=>JSON.stringify([id,attempt]);
 function open(matchId){
  state=openWebsiteFixtureMatch(state,matchId,{openedAt:now()});
  const a=match(matchId).attempts.at(-1);ballots.set(key(matchId,a.number),new Map());
  return {matchId,attempt:a.number,deadline:a.deadline,synthetic:true};
 }
 async function cast(input){
  // No account supplied by client, no timestamp, counts or alternate source.
  if(!exact(input,['sessionToken','matchId','attempt','choice'])||typeof input.sessionToken!=='string'||input.sessionToken.length<1||input.sessionToken.length>256||
    !Number.isSafeInteger(input.attempt)||input.attempt<1||!['A','B'].includes(input.choice))fail('Invalid fixture ballot');
  const {sessionToken,matchId,attempt,choice}=input;
  const member=await resolveMember(sessionToken);
  if(!fixtureMember(member?.memberId)||member.active!==true||member.synthetic!==true)fail('Existing active fixture member required');
  // Re-read after async auth. No await between this check and insert; a single
  // local rehearsal instance only. Production needs existing DB transaction.
  const a=match(matchId).attempts.at(-1),at=now();
  if(!a||a.number!==attempt||a.status!=='open'||at<a.openedAt||at>=a.deadline)fail('Ballot window closed or stale');
  const list=ballots.get(key(matchId,attempt));if(!list)fail('No authoritative fixture ballot set');
  const before=list.get(member.memberId);
  if(before!==undefined){
   if(before!==choice)fail('One immutable vote per member per attempt');
   return {status:'already-recorded',matchId,attempt,choice,synthetic:true};
  }
  list.set(member.memberId,choice);
  return {status:'recorded',matchId,attempt,choice,synthetic:true};
 }
 function settle(matchId){
  const m=match(matchId),a=m.attempts.at(-1),at=now();
  if(!a||a.status!=='open'||at<a.deadline)fail('Fixture settlement not ready');
  const list=ballots.get(key(matchId,a.number));if(!list)fail('Missing fixture ballot set');
  const counts={A:0,B:0};for(const choice of list.values())counts[choice]++;
  state=expectedPreparedSettlement(state,matchId,{now:at,counts});
  // No individual ballot/member ID retained after local counting.
  ballots.delete(key(matchId,a.number));
  return result(matchId);
 }
 function result(matchId){
  const m=match(matchId),a=m.attempts.at(-1),status=m.result?'decided':a?.status==='tie'?'rematch':a?.status==='open'?(now()>=a.deadline?'awaiting':'voting'):m.slots.every(Boolean)?'ready':'pending';
  return {synthetic:true,source:'website-fixture',matchId,status,attempt:a?.number??0,deadline:status==='voting'||status==='awaiting'?a.deadline:null,counts:['decided','rematch'].includes(status)?structuredClone(a.counts):null,winner:m.result?.winner??null};
 }
 return Object.freeze({open,cast,settle,result,snapshot:()=>structuredClone(state)});
}
