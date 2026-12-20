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

test('hosted URL selects explicit pilot entry only for disabled eligible games',()=>{
 assert.equal(hostedAcceptanceUrl('crossfire'),origin+'/emulator/c64/');
 for(const game of ['dropzone','paradroid'])assert.equal(hostedAcceptanceUrl(game),origin+'/emulator/c64/?arena-pilot=1');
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
