import test from 'node:test';
import assert from 'node:assert/strict';
import {createHostedAcceptanceEvidence,GAMES} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
const origin='https://www.cheekycommodoregamer.co.uk',root='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_',game=GAMES.crossfire,trust='community-unverified';
const id='33333333-3333-4333-8333-333333333333',nonce='a'.repeat(64),name='PRIVATE_TEST_NAME',date='2026-12-16T00:00:00Z';
const counters=new WeakMap();
function call(e,rpc,body,response,httpStatus=200,requestOrder=null){
 const prior=counters.get(e)||0,order=prior+2;counters.set(e,order);
 return e.observe({origin,url:root+rpc,method:'POST',body:{p_game_key:game,...body},response,httpStatus,requestOrder:requestOrder??order-1,responseOrder:order});
}
function start(e,overrides={}){return call(e,'attempt',{p_request:{action:'start',gameKey:game,publishName:name}},{status:'started',verification:trust,attemptId:id,nonce,expiresAt:date,publicRankingUpdated:false,...overrides});}
function finish(e,status='recorded',attemptId=id,token=nonce){return call(e,'attempt',{p_request:{action:'finish',attemptId,nonce:token,score:280}},{status,verification:trust,attemptId,publicRankingUpdated:status==='recorded'});}
const row=(displayName,score)=>({displayName,score,achievedAt:date});
const board=(e,rows,order=null)=>call(e,'board',{p_limit:5},rows,200,order);
const best=(e,score,order=null)=>call(e,'personal_best',{}, {score,achievedAt:date},200,order);
test('matching accepted receipt, own public row and private best confirm refresh without exporting sensitive fields',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 board(e,[row('Other',280)]);assert.equal(e.snapshot().boardConfirmed,false);
 board(e,[row(name,280)]);best(e,300);
 const r=e.snapshot();assert.equal(r.receiptAndRefreshConfirmed,true);assert.equal(r.accepted.score,280);assert.equal(r.confirmedRuns,1);
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE_|33333333|aaaaaaaa/);
 best(e,300);assert.equal(e.snapshot().confirmedRuns,1);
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
 start(e);finish(e,'not-ranked');board(e,[row(name,280)],7);best(e,280,7);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);assert.equal(e.snapshot().confirmedRuns,1);
 board(e,[row(name,280)]);best(e,280);assert.equal(e.snapshot().confirmedRuns,2);
});
test('malformed receipts, malformed boards and inherited game keys fail closed',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e,{nonce:'wrong'});finish(e);assert.equal(e.snapshot().accepted,null);
 start(e);finish(e);board(e,[{displayName:name,score:280}]);best(e,280);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 assert.throws(()=>createHostedAcceptanceEvidence('toString'));
});
