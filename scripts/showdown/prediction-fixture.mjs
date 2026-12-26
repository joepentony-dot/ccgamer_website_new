// Private synthetic rehearsal. No accounts, YouTube identities, stakes or badge writes.
// Predictions are distinct from votes: a match pick cannot influence the outcome.
const fail=message=>{throw new Error(message);};
const fixture=s=>{
  if(s?.synthetic!==true||!s.state||!Number.isSafeInteger(s.clock)||s.clock<0)fail('Synthetic session required');
  return s.state;
};
const match=(s,id)=>fixture(s).matches.find(m=>m.id===id)||fail('Unknown match');
const profileId=p=>typeof p==='string'&&/^demo-fan-[1-9][0-9]{0,2}$/.test(p);
export function placePrediction(records,session,{profile,matchId,choice}){
  const m=match(session,matchId);
  if(!profileId(profile)||!['A','B'].includes(choice))fail('Invalid fixture prediction');
  if(m.result||m.attempts.length||!m.slots.every(Boolean))fail('Predictions close when voting first opens');
  const tournamentId=session.state.id;
  if(records.some(r=>r.tournamentId===tournamentId&&r.matchId===matchId&&r.profile===profile))fail('Prediction already recorded');
  return [...records,{synthetic:true,profile,tournamentId,matchId,round:m.round,choice,entrant:m.slots[choice==='A'?0:1],placedAt:session.clock,status:'pending'}];
}
// Reconcile with the existing engine result once it is decided; a tie is neither
// a loss nor a second scoring opportunity. Only the original prediction survives.
export function reconcilePredictions(records,session){
  const state=fixture(session);
  return records.map(r=>{
    if(r.tournamentId!==state.id||r.status!=='pending')return r;
    const m=match(session,r.matchId),a=m.attempts[0];
    if(!m.result)return r;
    if(!a||r.placedAt>a.openedAt||m.slots[r.choice==='A'?0:1]!==r.entrant)fail('Prediction identity mismatch');
    return {...r,status:m.result.winner===r.entrant?'correct':'incorrect'};
  });
}
// Explicitly abandoned synthetic fixtures cannot award points from pending picks.
export function abandonPredictions(records,session){
  const reconciled=reconcilePredictions(records,session);
  return reconciled.map(r=>r.tournamentId===session.state.id&&r.status==='pending'?{...r,status:'void'}:r);
}
export function predictionStats(records,profile){
  if(!profileId(profile))fail('Unknown fixture profile');
  const own=records.filter(r=>r.profile===profile);
  const count=status=>own.filter(r=>r.status===status).length;
  const correct=count('correct'),incorrect=count('incorrect'),settled=correct+incorrect;
  return {correct,incorrect,pending:count('pending'),void:count('void'),settled,points:correct,accuracy: settled?Math.round(100*correct/settled):null};
}
// No badge keys are reserved or awarded here. This is a preview of milestones for
// the existing account-backed CCG achievement owner to evaluate, not a new ledger.
export function milestonePreviews(records,profile,session){
  const state=fixture(session),stats=predictionStats(records,profile),intents=[];
  const add=(milestone,label,scope)=>intents.push({synthetic:true,awardEnabled:false,source:'showdown',milestone,label,scope});
  if(stats.correct>=1)add('first-correct','First correct prediction','lifetime');
  if(stats.correct>=5)add('five-correct','Five correct predictions','lifetime');
  const own=records.filter(r=>r.profile===profile&&r.tournamentId===state.id);
  for(let round=1;round<=state.rounds;round++){
    const group=state.matches.filter(m=>m.id!=='THIRD'&&m.round===round);
    if(group.length>1&&group.every(m=>m.result&&own.some(r=>r.matchId===m.id&&r.status==='correct'&&r.entrant===m.result.winner)))
      add('perfect-round','Perfect round '+round,state.id+':R'+round);
  }
  if(state.matches.every(m=>m.result&&own.some(r=>r.matchId===m.id&&r.status==='correct'&&r.entrant===m.result.winner)))
    add('perfect-tournament','Perfect tournament',state.id);
  return intents;
}
export function predictionView(records,session,profile,matchId){
  const m=match(session,matchId);
  if(!profileId(profile))fail('Unknown fixture profile');
  const pick=records.find(r=>r.tournamentId===session.state.id&&r.matchId===matchId&&r.profile===profile);
  return {canPick:!pick&&!m.result&&!m.attempts.length&&m.slots.every(Boolean),pick:pick?{choice:pick.choice,status:pick.status}:null,stats:predictionStats(records,profile),milestones:milestonePreviews(records,profile,session)};
}
