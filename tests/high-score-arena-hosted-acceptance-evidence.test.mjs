import test from 'node:test';
import assert from 'node:assert/strict';
import {createHostedAcceptanceEvidence,GAMES} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
const origin='https://www.cheekycommodoregamer.co.uk',root='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_',game=GAMES.crossfire,trust='community-unverified';
const call=(e,rpc,body,response,httpStatus=200)=>e.observe({origin,url:root+rpc,method:'POST',body:{p_game_key:game,...body},response,httpStatus});
function start(e){return call(e,'attempt',{p_request:{action:'start',gameKey:game,publishName:'PRIVATE_TEST_NAME'}},{status:'started',verification:trust,attemptId:'PRIVATE_RECEIPT',nonce:'PRIVATE_NONCE'});}
function finish(e,status='recorded',id='PRIVATE_RECEIPT'){return call(e,'attempt',{p_request:{action:'finish',attemptId:id,score:280}},{status,verification:trust,attemptId:id,publicRankingUpdated:status==='recorded'});}
test('matching accepted receipt, own public row and private best confirm refresh without exporting sensitive fields',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 call(e,'board',{},[{displayName:'Other',score:280}]);assert.equal(e.snapshot().boardConfirmed,false);
 call(e,'board',{},[{displayName:'PRIVATE_TEST_NAME',score:280}]);
 call(e,'personal_best',{}, {score:300,achievedAt:'2026-12-16T00:00:00Z'});
 const r=e.snapshot();assert.equal(r.receiptAndRefreshConfirmed,true);assert.equal(r.accepted.score,280);
 assert.doesNotMatch(JSON.stringify(r),/PRIVATE_/);
});
test('not-ranked is accepted without demanding a top-five entry, but requires private best',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e,'not-ranked');
 call(e,'board',{},[]);call(e,'personal_best',{}, {score:200,achievedAt:'2026-12-16T00:00:00Z'});
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 call(e,'personal_best',{}, {score:280,achievedAt:'2026-12-16T00:00:00Z'});
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,true);
});
test('mismatched receipt, wrong game, wrong origin and unsuccessful response cannot qualify',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');finish(e);start(e);finish(e,'recorded','wrong');
 call(e,'board',{},[]);call(e,'personal_best',{}, {score:999,achievedAt:'2026-12-16T00:00:00Z'});
 assert.equal(e.snapshot().accepted,null);
 call(e,'attempt',{p_game_key:GAMES.dropzone,p_request:{action:'finish'}},{status:'recorded'});
 e.observe({origin:'https://example.invalid',url:root+'attempt',method:'POST',body:{p_game_key:game},response:{},httpStatus:200});
 call(e,'attempt',{p_request:{action:'finish'}},null,401);
 assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 assert.equal(e.snapshot().failures,3);
});
