import test from 'node:test';
import assert from 'node:assert/strict';
import {createHostedAcceptanceEvidence,hostedAcceptanceUrl,GAMES,readHostedAcceptanceReply} from '../scripts/high-score-arena/hosted-acceptance-evidence.mjs';
const origin='https://www.cheekycommodoregamer.co.uk',root='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/ccg_arena_top5_',game=GAMES.crossfire,trust='community-unverified';
const id='33333333-3333-4333-8333-333333333333',nonce='a'.repeat(64),name='PRIVATE_TEST_NAME',date='2026-12-16T00:00:00Z';
const counters=new WeakMap();const id2='44444444-4444-4444-8444-444444444444';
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
 call(e,'attempt',{p_request:{action:'finish',attemptId:id,nonce,score:280}},null,0);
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

function lowerRun(e){start(e);finish(e);board(e,[row(name,280)]);best(e,300);start(e,{attemptId:id2});finish(e,'not-ranked',id2);board(e,[row(name,300)]);best(e,300);}
function reload(e,type='reload',url=hostedAcceptanceUrl('crossfire')){const n=(counters.get(e)||0)+2;counters.set(e,n);return e.markReload({url,navigationType:type,order:n});}
test('two distinct accepted receipts prove lower score and unchanged best only with matching prior best',()=>{const e=createHostedAcceptanceEvidence('crossfire');lowerRun(e);assert.equal(e.snapshot().confirmedRuns,2);assert.equal(e.snapshot().lowerThanPriorBestConfirmed,true);assert.equal(e.snapshot().reloadConfirmed,false);const x=createHostedAcceptanceEvidence('crossfire');start(x);finish(x);board(x,[row(name,280)]);best(x,280);start(x,{attemptId:id2});finish(x,'not-ranked',id2);board(x,[row(name,280)]);best(x,280);assert.equal(x.snapshot().lowerThanPriorBestConfirmed,false);});
test('reload requires exact page and navigation type and fresh board plus unchanged personal best',()=>{const e=createHostedAcceptanceEvidence('crossfire');lowerRun(e);reload(e,'navigate');board(e,[row(name,300)]);best(e,300);assert.equal(e.snapshot().reloadConfirmed,false);reload(e,'reload',origin+'/other');assert.equal(e.snapshot().reloadConfirmed,false);reload(e);board(e,[row(name,300)],3);best(e,300,3);assert.equal(e.snapshot().reloadConfirmed,false);board(e,[row(name,300)]);best(e,301);assert.equal(e.snapshot().reloadConfirmed,false);best(e,300);assert.equal(e.snapshot().reloadConfirmed,true);});
test('reload before second confirmation or with a changed best timestamp never qualifies',()=>{const e=createHostedAcceptanceEvidence('crossfire');start(e);finish(e);board(e,[row(name,280)]);best(e,300);reload(e);assert.equal(e.snapshot().reloadConfirmed,false);const x=createHostedAcceptanceEvidence('crossfire');lowerRun(x);reload(x);board(x,[row(name,300)]);call(x,'personal_best',{}, {score:300,achievedAt:'2026-12-17T00:00:00Z'});assert.equal(x.snapshot().reloadConfirmed,false);});

function fakeReply(body,headers={'content-type':'application/json'}){return {headers:()=>headers,body:async()=>{if(body instanceof Error)throw body;return {length:body.length,toString:()=>body};}};}
test('bounded hosted reply reader handles valid JSON, malformed JSON, failed body reads and rejected content',async()=>{
 assert.deepEqual(await readHostedAcceptanceReply(fakeReply('{"status":"recorded"}'),200),{status:'recorded'});
 for(const response of [fakeReply('{'),fakeReply(new Error('lost body')),fakeReply(' '.repeat(8193)),fakeReply('{}',{'content-type':'text/html'}),fakeReply('{}',{'content-type':'application/json','content-length':'8193'})])assert.equal(await readHostedAcceptanceReply(response,200),null);
 assert.equal(await readHostedAcceptanceReply(fakeReply('{}'),503),null);
});
test('unreadable successful finish reply can recover only through matching status and fresh reads',async()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);
 const data=await readHostedAcceptanceReply(fakeReply(new Error('body unavailable')),200);
 call(e,'attempt',{p_request:{action:'finish',attemptId:id,nonce,score:280}},data,200);
 assert.equal(e.snapshot().accepted,null);assert.equal(e.snapshot().receiptAndRefreshConfirmed,false);
 call(e,'attempt',{p_request:{action:'status',attemptId:id,nonce}},{status:'recorded',verification:trust,attemptId:id,publicRankingUpdated:false});
 board(e,[row(name,280)]);best(e,280);assert.equal(e.snapshot().confirmedRuns,1);
});

test('zero-point Crossfire finish cannot count as accepted hosted evidence, directly or by status',()=>{
 for(const direct of [true,false]){
  const e=createHostedAcceptanceEvidence('crossfire');start(e);
  call(e,'attempt',{p_request:{action:'finish',attemptId:id,nonce,score:0}},direct?{status:'recorded',verification:trust,attemptId:id,publicRankingUpdated:true}:null,direct?200:0);
  call(e,'attempt',{p_request:{action:'status',attemptId:id,nonce}},{status:'recorded',verification:trust,attemptId:id,publicRankingUpdated:false});
  board(e,[row(name,0)]);best(e,0);assert.equal(e.snapshot().accepted,null);assert.equal(e.snapshot().confirmedRuns,0);
 }
});
test('zero-score cancellation does not prevent a later distinct positive run from qualifying',()=>{
 const e=createHostedAcceptanceEvidence('crossfire');start(e);
 call(e,'attempt',{p_request:{action:'cancel',attemptId:id,nonce}},{status:'cancelled',publicRankingUpdated:false});
 assert.equal(e.snapshot().confirmedRuns,0);start(e,{attemptId:id2});finish(e,'recorded',id2);board(e,[row(name,280)]);best(e,280);
 assert.equal(e.snapshot().attempts,2);assert.equal(e.snapshot().confirmedRuns,1);assert.equal(e.snapshot().accepted.score,280);
});
