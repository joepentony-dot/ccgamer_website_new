import {arenaScoreProfile} from '../js/ccg-c64/arena/client/arena-score-profiles.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHostedAcceptanceEvidence,hostedAcceptanceUrl,GAMES} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
const origin='https://www.cheekycommodoregamer.co.uk',root='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_',game=GAMES.crossfire,trust='community-unverified';
const id='33333333-3333-4333-8333-333333333333',nonce='a'.repeat(64),name='PRIVATE_TEST_NAME',date='2026-12-16T00:00:00Z';
const counters=new WeakMap();const id2='44444444-4444-4444-8444-444444444444';
function startBody(gameKey){
 const {catalogId,mediaBytes,mediaSha256}=arenaScoreProfile(gameKey);
 return {action:'start',gameKey,catalogId,mediaBytes,mediaSha256,rulesVersion:1,board:'alltime',publishName:name};
}
function finishBody(gameKey,attemptId,score,token=nonce){
 const {catalogId,mediaSha256,finalKind}=arenaScoreProfile(gameKey);
 return {action:'finish',attemptId,nonce:token,score,diagnostic:{kind:finalKind,gameId:catalogId,mediaSha256,score,stableGameOverFrames:25,trust:'unverified-client-session'}};
}
function call(e,rpc,body,response,httpStatus=200,requestOrder=null){
 const prior=counters.get(e)||0,order=prior+2;counters.set(e,order);
 return e.observe({origin,url:root+rpc,method:'POST',body:{p_game_key:game,...body},response,httpStatus,requestOrder:requestOrder??order-1,responseOrder:order});
}
function start(e,overrides={}){return call(e,'attempt',{p_request:startBody(game)},{status:'started',verification:trust,attemptId:id,nonce,expiresAt:date,publicRankingUpdated:false,...overrides});}
function finish(e,status='recorded',attemptId=id,token=nonce){return call(e,'attempt',{p_request:finishBody(game,attemptId,280,token)},{status,verification:trust,attemptId,publicRankingUpdated:status==='recorded'});}
const row=(displayName,score)=>({displayName,score,achievedAt:date});
const board=(e,rows,order=null)=>call(e,'board',{p_limit:5},rows,200,order);
const best=(e,score,order=null)=>call(e,'personal_best',{}, {score,achievedAt:date},200,order);
test('matching accepted receipt, own public row and private best confirm refresh without exporting sensitive fields',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 board(e,[row('Other',280)]);assert.equal(e.snapshot().boardConfirmed,false);
 board(e,[row(name,280)]);best(e,280);
 const r=e.snapshot();assert.equal(r.receiptAndRefreshConfirmed,true);assert.equal(r.accepted.score,280);assert.equal(r.confirmedRuns,1);
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE_|33333333|aaaaaaaa/);
 best(e,280);assert.equal(e.snapshot().confirmedRuns,1);
});
test('not-ranked requires consistent public ranking evidence and private best',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e,'not-ranked');
 board(e,[]);best(e,280);assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 board(e,[row(name,300)]);best(e,200);assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 best(e,300);assert.equal(e.snapshot().receiptAndRefreshConfirmed,true);
});
test('not-ranked can remain outside a full top five',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e,'not-ranked');
 board(e,[500,450,400,350,300].map((v,i)=>row('Other '+i,v)));best(e,280);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,true);
});
test('Top 10 acceptance can verify an own score in tenth place, without treating five rows as a full board',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e);
 const others=[900,850,800,750,700,650,600,550,500].map((score,i)=>row('Other '+i,score));
 const topTen=(rows)=>call(e,'board',{p_limit:10},rows);
 topTen(others.slice(0,5));best(e,280);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 topTen([...others,row(name,280)]);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,true);
 assert.equal(e.snapshot().confirmedRuns,1);
});
test('Top 10 exclusion requires the tenth score to cover the retained best',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e,'not-ranked');
 const others=[900,850,800,750,700,650,600,550,500].map((score,i)=>row('Other '+i,score));
 const topTen=(rows)=>call(e,'board',{p_limit:10},rows);
 topTen(others.slice(0,5));best(e,280);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 topTen([...others,row('Other tenth',279)]);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 topTen([...others,row('Other tenth',280)]);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,true);
});

test('mismatched receipt, nonce, wrong game, wrong origin and unsuccessful response cannot qualify',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');finish(e);start(e);finish(e,'recorded','wrong');finish(e,'recorded',id,'b'.repeat(64));
 board(e,[]);best(e,999);assert.equal(e.snapshot().accepted,null);
 call(e,'attempt',{p_game_key:GAMES.dropzone,p_request:{action:'finish'}},{status:'recorded'});
 e.observe({origin:'https://example.invalid',url:root+'attempt',method:'POST',body:{p_game_key:game},response:{},httpStatus:200});
 call(e,'attempt',{p_request:{action:'finish'}},null,401);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);assert.equal(e.snapshot().failures,4);
});
test('pre-settlement requests arriving late cannot qualify a new receipt',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e);
 board(e,[row(name,280)],3);best(e,280,3);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 board(e,[row(name,280)]);best(e,280);assert.equal(e.snapshot().confirmedRuns,1);
 start(e,{attemptId:id2});finish(e,'not-ranked',id2);board(e,[row(name,280)],7);best(e,280,7);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);assert.equal(e.snapshot().confirmedRuns,1);
 board(e,[row(name,280)]);best(e,280);assert.equal(e.snapshot().confirmedRuns,2);
});
test('malformed receipts, malformed boards and inherited game keys fail closed',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e,{nonce:'wrong'});finish(e);assert.equal(e.snapshot().accepted,null);
 start(e);finish(e);board(e,[{displayName:name,score:280}]);best(e,280);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 assert.throws(()=>createHostedAcceptanceEvidence('toString'));
});

test('hosted URL autoloads the exact registered CRT and only requests a pilot for disabled games',()=>{
 for(const game of Object.keys(GAMES)){
  const u=new URL(hostedAcceptanceUrl(game)),profile=arenaScoreProfile(GAMES[game]);
  assert.equal(u.origin,origin);assert.equal(u.pathname,'/emulator/c64/');
  assert.equal(u.searchParams.get('game'),profile.catalogId);
  assert.equal(u.searchParams.get('autoplay'),'1');
  assert.equal(u.searchParams.get('arena-pilot'),game==='crossfire'?null:'1');
  assert.deepEqual([...u.searchParams.keys()],game==='crossfire'?['game','autoplay']:['game','autoplay','arena-pilot']);
  assert(!u.searchParams.has('start'));assert(!u.searchParams.has('scores'));
 }
 assert.throws(()=>hostedAcceptanceUrl('aztec'));assert.throws(()=>hostedAcceptanceUrl('constructor'));
});
test('lost finish reply requires matching terminal status and fresh reads',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);
 call(e,'attempt',{p_request:finishBody(game,id,280)},null,0);
 board(e,[row(name,280)]);best(e,280);assert.equal(e.snapshot().accepted,null);
 const status=(attemptId=id,token=nonce,requestOrder=null)=>call(e,'attempt',{p_request:{action:'status',attemptId,nonce:token}},{status:'recorded',verification:trust,attemptId,publicRankingUpdated:false},200,requestOrder);
 status(id,'b'.repeat(64));status(id,nonce,3);assert.equal(e.snapshot().accepted,null);
 status();assert.equal(e.snapshot().accepted.score,280);assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 board(e,[row(name,280)]);best(e,280);assert.equal(e.snapshot().confirmedRuns,1);
});
test('status without observed finish and repeated receipt ID cannot create another accepted run',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);
 call(e,'attempt',{p_request:{action:'status',attemptId:id,nonce}},{status:'recorded',verification:trust,attemptId:id,publicRankingUpdated:false});
 assert.equal(e.snapshot().accepted,null);finish(e);board(e,[row(name,280)]);best(e,280);
 start(e);finish(e);board(e,[row(name,280)]);best(e,280);assert.equal(e.snapshot().confirmedRuns,1);assert.equal(e.snapshot().attempts,1);
});

function sequenceRun(e,key,i,score,pb,publicScore=pb){
 const attemptId=id.slice(0,-1)+i,p_game_key=GAMES[key];
 const send=(rpc,body,result)=>call(e,rpc,{p_game_key,...body},result);
 send('attempt',{p_request:startBody(p_game_key)},{status:'started',verification:trust,attemptId,nonce,expiresAt:date,publicRankingUpdated:false});
 const updated=score===publicScore;
 send('attempt',{p_request:finishBody(p_game_key,attemptId,score)},{status:updated?'recorded':'not-ranked',verification:trust,attemptId,publicRankingUpdated:updated});
 send('board',{p_limit:5},[row(name,publicScore)]);
 return send('personal_best',{}, {score:pb,achievedAt:date});
}
for(const key of Object.keys(GAMES)){
 test(key+' requires observed best replacement and lower-score retention on adjacent receipts',()=>{
  const e=createHostedAcceptanceEvidence(key);
  sequenceRun(e,key,1,930,930);
  const lower=sequenceRun(e,key,2,280,930);
  assert.equal(lower.consecutiveRuns,2);assert.equal(lower.lowerScoreRetained,true);assert.equal(lower.bestReplaced,false);
  const higher=sequenceRun(e,key,3,1250,1250);
  assert.equal(higher.consecutiveRuns,3);assert.equal(higher.bestReplaced,true);assert.equal(higher.lowerScoreRetained,true);
  assert.doesNotMatch(JSON.stringify(higher),/PRIVATE_|33333333|aaaaaaaa/);
 });
 test(key+' rejects a regressed best and breaks the sequence after incomplete evidence',()=>{
  const e=createHostedAcceptanceEvidence(key);
  sequenceRun(e,key,1,930,930);
  const stale=sequenceRun(e,key,2,280,280,930);
  assert.equal(stale.receiptAndRefreshConfirmed,false);
  const next=sequenceRun(e,key,3,1250,1250);
  assert.equal(next.confirmedRuns,2);assert.equal(next.consecutiveRuns,1);
  assert.equal(next.bestReplaced,false);assert.equal(next.lowerScoreRetained,false);
 });
}
test('a cancelled start between receipts breaks continuity and zero cannot qualify',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');
 sequenceRun(e,'crossfire',1,930,930);
 start(e,{attemptId:id2});
 call(e,'attempt',{p_request:{action:'cancel',attemptId:id2,nonce}},{status:'cancelled',publicRankingUpdated:false});
 assert.equal(sequenceRun(e,'crossfire',2,1250,1250).consecutiveRuns,1);
 assert.equal(sequenceRun(e,'crossfire',3,0,1250).receiptAndRefreshConfirmed,false);
});

test('a start requested before the prior best arrived cannot extend a confirmed sequence',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');
 start(e);finish(e);board(e,[row(name,280)]);best(e,280);
 call(e,'attempt',{p_request:startBody(game)},
  {status:'started',verification:trust,attemptId:id2,nonce,expiresAt:date,publicRankingUpdated:false},200,7);
 finish(e,'not-ranked',id2);board(e,[row(name,280)]);best(e,280);
 assert.equal(e.snapshot().confirmedRuns,2);
 assert.equal(e.snapshot().consecutiveRuns,1);
});

test('an unreadable admission response interrupts consecutive receipt evidence',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');
 sequenceRun(e,'crossfire',1,930,930);
 call(e,'attempt',{p_request:startBody(game)},null);
 const next=sequenceRun(e,'crossfire',2,1250,1250);
 assert.equal(next.consecutiveRuns,1);assert.equal(next.bestReplaced,false);
});

for(const [key,p_game_key] of Object.entries(GAMES)){
 test(key+' rejects mismatched media, rules and finish diagnostics',()=>{
  for(const edit of [{mediaBytes:1},{mediaSha256:'0'.repeat(64)},{catalogId:'other'},{rulesVersion:2},{board:'weekly'}]){
   const e=createHostedAcceptanceEvidence(key);
   call(e,'attempt',{p_game_key,p_request:{...startBody(p_game_key),...edit}},
    {status:'started',verification:trust,attemptId:id,nonce,expiresAt:date,publicRankingUpdated:false});
   assert.equal(e.snapshot().attempts,0);
  }
  for(const edit of [null,{score:281},{stableGameOverFrames:24},{kind:'other'},{gameId:'other'},{mediaSha256:'0'.repeat(64)},{trust:'verified'}]){
   const e=createHostedAcceptanceEvidence(key);
   call(e,'attempt',{p_game_key,p_request:startBody(p_game_key)},
    {status:'started',verification:trust,attemptId:id,nonce,expiresAt:date,publicRankingUpdated:false});
   assert.equal(e.snapshot().attempts,1);
   const p_request=finishBody(p_game_key,id,280);
   if(edit)Object.assign(p_request.diagnostic,edit);else delete p_request.diagnostic;
   call(e,'attempt',{p_game_key,p_request},{status:'recorded',verification:trust,attemptId:id,publicRankingUpdated:true});
   assert.equal(e.snapshot().accepted,null);
  }
 });
}

for(const key of Object.keys(GAMES)){
 test(key+' rejects a lower public row after an observed best even when private best survives',()=>{
  for(const stale of [280,500]){
   const e=createHostedAcceptanceEvidence(key);
   sequenceRun(e,key,1,930,930);
   const lower=sequenceRun(e,key,2,280,930,stale);
   assert.equal(lower.personalBestConfirmed,true);
   assert.equal(lower.boardConfirmed,false);
   assert.equal(lower.lowerScoreRetained,false);
   assert.equal(lower.confirmedRuns,1);
  }
 });
 test(key+' requires the fifth row to exclude the retained best, not just the latest score',()=>{
  const e=createHostedAcceptanceEvidence(key);
  sequenceRun(e,key,1,930,930);
  sequenceRun(e,key,2,280,930,500);
  const refresh=cutoff=>call(e,'board',{p_game_key:GAMES[key],p_limit:5},
   [1500,1300,1200,1100,cutoff].map((score,i)=>row('Other '+i,score)));
  assert.equal(refresh(900).receiptAndRefreshConfirmed,false);
  const valid=refresh(950);
  assert.equal(valid.receiptAndRefreshConfirmed,true);
  assert.equal(valid.lowerScoreRetained,true);
  assert.equal(valid.consecutiveRuns,2);
 });
}

test('malformed refreshes clear prior board evidence and permit a clean retry',()=>{
 for(const invalid of [[null],[row(name,280),row('B',250),row('C',200),row('D',150),null],
  null,{},Array.from({length:6},()=>row(name,280))]){
  const e=createHostedAcceptanceEvidence('crossfire');
  start(e);finish(e);
  assert.equal(board(e,[row(name,280)]).boardConfirmed,true);
  assert.equal(board(e,invalid).boardConfirmed,false);
  assert.equal(best(e,280).receiptAndRefreshConfirmed,false);
  const retry=board(e,[row(name,280)]);
  assert.equal(retry.receiptAndRefreshConfirmed,true);
  assert.equal(retry.confirmedRuns,1);
 }
});

 test('failed post-receipt refresh invalidates evidence and recovery never double counts',()=>{
  const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e);board(e,[row(name,280)]);best(e,280);
  assert.equal(call(e,'board',{p_limit:5},null,503).receiptAndRefreshConfirmed,false);
  assert.equal(board(e,[row(name,280)]).receiptAndRefreshConfirmed,true);
  assert.equal(call(e,'personal_best',{},null,401).receiptAndRefreshConfirmed,false);
  assert.equal(best(e,280).receiptAndRefreshConfirmed,true);
  assert.equal(e.snapshot().confirmedRuns,1);
 });
 test('first retained best must agree with public row or cutoff in either refresh order',()=>{
  for(const reverse of [false,true]){
   const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e,'not-ranked');
   const b=()=>board(e,[row(name,500)]),p=()=>best(e,930);
   if(reverse){p();b();}else{b();p();}
   assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
   assert.equal(board(e,[900,800,700,600,500].map((v,i)=>row('Other '+i,v))).receiptAndRefreshConfirmed,false);
   assert.equal(board(e,[row(name,930)]).receiptAndRefreshConfirmed,true);
  }
 });

test('a start requested while prior refresh is invalid cannot extend continuity after recovery',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');
 start(e);finish(e);board(e,[row(name,280)]);best(e,280); // confirmed at response 8
 call(e,'board',{p_limit:5},null,503); // failure at response 10
 // Start requested at 11, but its reply arrives after a fresh board at 13.
 const recovered=e.observe({origin,url:root+'board',method:'POST',body:{p_game_key:game,p_limit:5},response:[row(name,280)],httpStatus:200,requestOrder:12,responseOrder:13});
 assert.equal(recovered.receiptAndRefreshConfirmed,true);
 assert.equal(recovered.confirmedRuns,1);
 counters.set(e,13);
 call(e,'attempt',{p_request:startBody(game)},{status:'started',verification:trust,attemptId:id2,nonce,expiresAt:date,publicRankingUpdated:false},200,11);
 finish(e,'not-ranked',id2);board(e,[row(name,280)]);best(e,280);
 assert.equal(e.snapshot().confirmedRuns,2);
 assert.equal(e.snapshot().consecutiveRuns,1);
});
test('a later start after recovered refresh can extend continuity without double counting',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');
 start(e);finish(e);board(e,[row(name,280)]);best(e,280);
 call(e,'personal_best',{},null,503);
 assert.equal(best(e,280).confirmedRuns,1);
 start(e,{attemptId:id2});finish(e,'not-ranked',id2);board(e,[row(name,280)]);best(e,280);
 assert.equal(e.snapshot().confirmedRuns,2);
 assert.equal(e.snapshot().consecutiveRuns,2);
});

for(const [key,p_game_key] of Object.entries(GAMES)){
 for(const [rpc,p_limit] of [['board',5],['board',10],['personal_best',null]]){
  test(key+' ignores superseded '+rpc+(p_limit||'')+' replies in both directions',()=>{
   const e=createHostedAcceptanceEvidence(key);
   assert.equal(sequenceRun(e,key,1,930,930).receiptAndRefreshConfirmed,true);
   const body=rpc==='board'?{p_game_key,p_limit}:{p_game_key};
   const good=rpc==='board'?[row(name,930)]:{score:930,achievedAt:date};
   // Requests 9 and 10 overlap. The newer failure arrives first.
   counters.set(e,9);
   assert.equal(call(e,rpc,body,null,503,10).receiptAndRefreshConfirmed,false);
   assert.equal(call(e,rpc,body,good,200,9).receiptAndRefreshConfirmed,false);
   // Requests 14 and 15 overlap. The newer success arrives first.
   counters.set(e,14);
   assert.equal(call(e,rpc,body,good,200,15).receiptAndRefreshConfirmed,true);
   const result=call(e,rpc,body,null,503,14);
   assert.equal(result.receiptAndRefreshConfirmed,true);
   assert.equal(result.confirmedRuns,1);
   assert.equal(result.failures,2);
   assert.equal(sequenceRun(e,key,2,1250,1250).bestReplaced,true);
  });
 }
}

for(const key of ['dropzone','paradroid']){
 test(key+' distinguishes missing, refused and failed pilot checks without claiming a start',()=>{
  const e=createHostedAcceptanceEvidence(key),body={p_game_key:GAMES[key]};
  const check=(response,status=200,order)=>call(e,'pilot_admitted',body,response,status,order);
  assert.equal(e.snapshot().pilotCheck,'unobserved');
  assert.equal(call(e,'pilot_admitted',{},true).pilotCheck,'unobserved');
  assert.equal(check(false).pilotCheck,'denied');
  assert.equal(check(true,503).pilotCheck,'unavailable');
  assert.equal(check({name}).pilotCheck,'unavailable');
  assert.equal(check(true).pilotCheck,'admitted');
  const result=check(false,200,8);
  assert.equal(result.pilotCheck,'admitted');
  assert.equal(result.attempts,0);
  assert.equal(result.receiptAndRefreshConfirmed,false);
  assert.doesNotMatch(JSON.stringify(result),/PRIVATE_TEST_NAME/);
  assert.equal(check(false).pilotCheck,'denied');
 });
}

for(const [key,p_game_key] of Object.entries(GAMES)){
 test(key+' separates an unfinished start, cancellation and lost finish reply',()=>{
  const e=createHostedAcceptanceEvidence(key);
  const send=(p_request,response,status)=>call(e,'attempt',{p_game_key,p_request},response,status);
  const admit=attemptId=>send(startBody(p_game_key),{status:'started',verification:trust,attemptId,nonce,expiresAt:date,publicRankingUpdated:false});
  assert.equal(e.snapshot().attemptOutcome,'unobserved');
  assert.equal(send(startBody(p_game_key),null,503).attemptOutcome,'start-unconfirmed');
  assert.equal(admit(id).attemptOutcome,'started');
  const cancel=attemptId=>send({action:'cancel',attemptId,nonce},{status:'cancelled',publicRankingUpdated:false});
  assert.equal(cancel(id2).attemptOutcome,'started');
  assert.equal(cancel(id).attemptOutcome,'cancelled');
  assert.equal(e.snapshot().accepted,null);
  assert.equal(admit(id2).attemptOutcome,'started');
  assert.equal(send(finishBody(p_game_key,id2,175),null,503).attemptOutcome,'finish-unconfirmed');
  const recovered=send({action:'status',attemptId:id2,nonce},{status:'recorded',verification:trust,attemptId:id2,publicRankingUpdated:false});
  assert.equal(recovered.attemptOutcome,'recorded');
  assert.equal(recovered.receiptAndRefreshConfirmed,false);
  assert.doesNotMatch(JSON.stringify(recovered),/PRIVATE_TEST_NAME|44444444|aaaaaaaa/);
 });
}

for(const [key,p_game_key] of Object.entries(GAMES)){
 for(const status of [200,503]){
  test(key+' keeps the newer attempt when an older start returns '+status,()=>{
   const e=createHostedAcceptanceEvidence(key);
   counters.set(e,1); // First request is still in flight.
   const body={p_game_key,p_request:startBody(p_game_key)};
   const started=attemptId=>({status:'started',verification:trust,attemptId,nonce,expiresAt:date,publicRankingUpdated:false});
   call(e,'attempt',body,started(id2),200,2);
   call(e,'attempt',body,status===200?started(id):null,status,1);
   const receipt=attemptId=>call(e,'attempt',{p_game_key,p_request:finishBody(p_game_key,attemptId,930)},
    {status:'recorded',verification:trust,attemptId,publicRankingUpdated:true});
   assert.equal(receipt(id).accepted,null);
   assert.equal(receipt(id2).accepted?.score,930);
   call(e,'board',{p_game_key,p_limit:10},[row(name,930)]);
   const result=call(e,'personal_best',{p_game_key},{score:930,achievedAt:date});
   assert.equal(result.receiptAndRefreshConfirmed,true);
   assert.equal(result.confirmedRuns,1);
   assert.equal(result.failures,status===503?2:1); // Includes the mismatched finish.
  });
 }
}


import {freshLoadUrl} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
for(const [key,slug] of Object.entries({aztec:'aztec-challenge',dropzone:'dropzone',paradroid:'paradroid'})){
 test(key+' requires a manual LOAD',()=>assert.equal(freshLoadUrl(key),origin+'/emulator/c64/?game=owner-crt-more-'+slug+'&arena-pilot=1'));
}
test('manual links do not expand the observer or accept injected parameters',()=>{
 for(const bad of ['constructor','crossfire','dropzone&autoplay=1',['aztec'],null])assert.throws(()=>freshLoadUrl(bad));
 assert.throws(()=>createHostedAcceptanceEvidence('aztec'));
});
for(const key of ['crossfire','dropzone','paradroid'])for(const conflict of [true,false])
test(key+' lost finish retries, conflicting scores '+conflict,()=>{
 const e=createHostedAcceptanceEvidence(key),p_game_key=GAMES[key];
 const send=(p_request,response,http=200)=>call(e,'attempt',{p_game_key,p_request},response,http);
 const begin=attemptId=>send(startBody(p_game_key),{status:'started',verification:trust,attemptId,nonce,expiresAt:date,publicRankingUpdated:false});
 begin(id);
 for(const score of [280,conflict?290:280,280])send(finishBody(p_game_key,id,score),null,503);
 const result=send({action:'status',attemptId:id,nonce},{status:'recorded',verification:trust,attemptId:id,publicRankingUpdated:false});
 assert.equal(result.accepted?.score,conflict?undefined:280);
 begin(id2);
 assert.equal(send(finishBody(p_game_key,id2,300),{status:'recorded',verification:trust,attemptId:id2,publicRankingUpdated:true}).accepted.score,300);
});
for(const key of Object.keys(GAMES))for(const conflict of [true,false])
test(key+' delayed first reply with competing finish '+conflict,()=>{
 const e=createHostedAcceptanceEvidence(key),p_game_key=GAMES[key];
 call(e,'attempt',{p_game_key,p_request:startBody(p_game_key)},{status:'started',verification:trust,attemptId:id,nonce,expiresAt:date,publicRankingUpdated:false});
 const req=(score,requestOrder)=>({origin,url:root+'attempt',method:'POST',body:{p_game_key,p_request:finishBody(p_game_key,id,score)},requestOrder});
 const slow=req(280,3),fast=req(conflict?290:280,4);
 e.noteFinishRequest(slow);e.noteFinishRequest(fast);
 const response={status:'recorded',attemptId:id,verification:trust,publicRankingUpdated:true};
 e.observe({...fast,response,httpStatus:200,responseOrder:5});
 e.observe({...slow,response:null,httpStatus:503,responseOrder:6});
 assert.equal(e.snapshot().accepted?.score,conflict?undefined:280);
 assert.ok(!JSON.stringify(e.snapshot()).includes(nonce));
});

// A lower or equal finish must not silently replace the established PB date.
for(const key of Object.keys(GAMES))for(const score of [280,930])
test(key+' rejects a rewritten retained best timestamp after score '+score,()=>{
 const e=createHostedAcceptanceEvidence(key),p_game_key=GAMES[key];
 sequenceRun(e,key,1,930,930);
 const send=(rpc,body,result)=>call(e,rpc,{p_game_key,...body},result);
 send('attempt',{p_request:startBody(p_game_key)},{status:'started',verification:trust,attemptId:id2,nonce,expiresAt:date,publicRankingUpdated:false});
 send('attempt',{p_request:finishBody(p_game_key,id2,score)},{status:'not-ranked',verification:trust,attemptId:id2,publicRankingUpdated:false});
 send('board',{p_limit:10},[row(name,930)]);
 const wrong=send('personal_best',{}, {score:930,achievedAt:'2026-12-17T00:00:00Z'});
 assert.equal(wrong.receiptAndRefreshConfirmed,false);
 assert.equal(wrong.confirmedRuns,1);
 assert.equal(wrong.lowerScoreRetained,false);
 // Equivalent ISO offset represents the same UTC instant.
 const corrected=send('personal_best',{}, {score:930,achievedAt:'2026-12-16T01:00:00+01:00'});
 assert.equal(corrected.receiptAndRefreshConfirmed,true);
 assert.equal(corrected.confirmedRuns,2);
 assert.equal(corrected.lowerScoreRetained,score<930);
});

import {publicAcceptanceUrl} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
test('public observation uses the exact manual cartridges without private admission or invented results',()=>{
 for(const key of ['dropzone','paradroid']){
  assert.equal(publicAcceptanceUrl(key),origin+'/emulator/c64/?game=owner-crt-more-'+key);
  const e=createHostedAcceptanceEvidence(key,{publicAccess:true});
  const r=e.observe({origin,url:root+'pilot_admitted',method:'POST',body:{p_game_key:GAMES[key]},response:true,httpStatus:200,requestOrder:1,responseOrder:2});
  assert.equal(r.pilotCheck,'not-required');
  assert.equal(r.receiptAndRefreshConfirmed,false);
  assert.equal(r.confirmedRuns,0);
 }
 assert.equal(publicAcceptanceUrl('crossfire'),hostedAcceptanceUrl('crossfire'));
 for(const key of ['aztec','uridium','constructor'])assert.throws(()=>publicAcceptanceUrl(key));
});
