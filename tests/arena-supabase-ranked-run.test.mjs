import test from 'node:test';
import assert from 'node:assert/strict';
import {createSupabaseRankedRun,STATUS_WINDOW_MS,STATUS_MAX_CHECKS,COMMUNITY_BOARD_LABEL} from '../js/ccg-c64/arena/client/arena-supabase-ranked-run.mjs';
const CROSS='c64-crossfire-sierra-online',TRUST='community-unverified';
const FINAL={kind:'sierra-crt-local-final-candidate',score:260,stableFrames:25,verified:false,eligibleForSubmission:false};
const consent={publishName:'Pilot',consent:true};
const receipt=(status,updated=false)=>({status,verification:TRUST,publicRankingUpdated:updated});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {resolve,promise};};
const flush=()=>new Promise(r=>setImmediate(r));
function setup(overrides={}){let time=100000;const calls=[],states=[],boards=[];const t={enabled:true,start:async()=>{calls.push(['start']);return receipt('started');},finish:async(...a)=>{calls.push(['finish',...a]);return receipt('recorded',true);},cancel:async()=>{calls.push(['cancel']);return true;},status:async()=>{calls.push(['status']);return receipt('recorded');},board:async(n)=>{calls.push(['board',n]);return [{displayName:'Pilot',score:260}];},close:()=>calls.push(['close'])};const args={enabled:true,gameKey:CROSS,transport:t,coldBoot:()=>{calls.push(['boot']);return true;},onStatus:s=>states.push(s),onBoard:b=>boards.push(b),now:()=>time,...overrides};return {args,t,run:createSupabaseRankedRun(args),calls,states,boards,advance:n=>time+=n};}
async function start(x){assert.equal(await x.run.start(consent),true);}
function frame(x,i=0,mask=0,ready=true){assert.equal(x.run.recordFrame({index:i,mask,canonical:true,ready}),true);assert.equal(x.run.afterFrame({index:i,ran:true}),true);}
async function complete(x,i=0){return x.run.complete(FINAL,{frameIndex:i,terminalObserved:true});}
test('default off and Dropzone not armed',()=>{const x=setup();assert.equal(createSupabaseRankedRun({...x.args,enabled:false}),null);assert.equal(createSupabaseRankedRun({...x.args,gameKey:'c64-dropzone'}),null);});
test('consent and valid server start before boot',async()=>{const x=setup();assert.equal(await x.run.start({consent:false}),false);assert.equal(x.calls.length,0);await start(x);assert.deepEqual(x.calls.map(c=>c[0]),['start','boot']);});
test('old verified-mode receipt does not boot',async()=>{const x=setup();x.t.start=async()=>({status:'started',reviewRequired:true});assert.equal(await x.run.start(consent),false);assert.equal(x.calls.some(c=>c[0]==='boot'),false);});
test('stale start cancels and never boots',async()=>{const x=setup(),d=deferred();x.t.start=()=>d.promise;const p=x.run.start(consent);x.run.invalidate();d.resolve(receipt('started'));assert.equal(await p,false);assert.equal(x.calls.some(c=>c[0]==='boot'),false);assert.equal(x.calls.filter(c=>c[0]==='cancel').length,1);});
test('failed boot cancels and leaves local-only',async()=>{const x=setup({coldBoot:()=>false});assert.equal(await x.run.start(consent),false);await flush();assert.equal(x.run.phase,'local-only');assert.equal(x.calls.filter(c=>c[0]==='cancel').length,1);});
test('immediate recorded receipt refreshes exactly ten; no trace or rank prediction',async()=>{const x=setup();await start(x);frame(x);assert.deepEqual(await complete(x),{status:'recorded',localScore:260,verification:TRUST});assert.equal(x.calls.find(c=>c[0]==='finish').length,2);assert.deepEqual(x.calls.at(-1),['board',10]);assert.equal(x.boards.length,1);assert.equal(await x.run.checkStatus(),null);assert.match(COMMUNITY_BOARD_LABEL,/not independently verified/);});
test('not-ranked refreshes the board; automatic rejection is terminal without publication',async()=>{for(const s of ['not-ranked','rejected','review-required']){const x=setup();x.t.finish=async()=>receipt(s);await start(x);frame(x);const expected=s==='review-required'?'rejected':s;assert.equal((await complete(x)).status,expected);assert.equal(x.run.phase,expected);assert.equal(x.boards.length,s==='not-ranked'?1:0);assert.equal(await x.run.checkStatus(),null);assert.equal(await complete(x),null);}});
test('no optimistic publication on malformed or old verified reply',async()=>{for(const r of [receipt('recorded',false),receipt('approved'),{status:'recorded',publicRankingUpdated:true}]){const x=setup();x.t.finish=async()=>r;await start(x);frame(x);assert.equal(await complete(x),null);assert.equal(x.run.phase,'submission-unknown');assert.equal(x.boards.length,0);}});
test('ambiguous submission recovers via explicit status only',async()=>{const x=setup();x.t.finish=async()=>{x.calls.push(['finish']);throw Error('network');};await start(x);frame(x);assert.equal(await complete(x),null);assert.equal(await complete(x),null);assert.equal(x.calls.filter(c=>c[0]==='finish').length,1);await flush();assert.equal(x.calls.filter(c=>c[0]==='status').length,0);assert.equal((await x.run.checkStatus()).status,'recorded');assert.equal(x.boards.length,1);});
test('frame gaps, duplicated frames and wrong machine refuse',async()=>{for(const opts of [{index:2,mask:0,canonical:true,ready:true},{index:0,mask:0,canonical:true,ready:true},{index:1,mask:0,canonical:false,ready:true}]){const x=setup();await start(x);frame(x);assert.equal(x.run.recordFrame(opts),false);await flush();assert.equal(x.run.phase,'local-only');}});
test('invalid masks and pre-ready input refuse',async()=>{for(const mask of [3,12,32,-1,1.5,16]){const x=setup();await start(x);assert.equal(x.run.recordFrame({index:0,mask,canonical:true,ready:false}),false);}});
test('readiness regression refused',async()=>{const x=setup();await start(x);frame(x);assert.equal(x.run.recordFrame({index:1,mask:0,canonical:true,ready:false}),false);});
test('no replay block or six-minute limit in community mode',async()=>{const x=setup();await start(x);for(let i=0;i<19000;i++)frame(x,i,i%2);assert.equal(x.run.recordedFrames,19000);assert.equal((await complete(x,18999)).status,'recorded');assert.equal(x.calls.find(c=>c[0]==='finish').length,2);});
test('terminal requires exact confirmed actual frame, ready and stable 25',async()=>{for(const [f,opts] of [[FINAL,{frameIndex:1,terminalObserved:true}],[FINAL,{frameIndex:0,terminalObserved:false}],[{...FINAL,stableFrames:26},{frameIndex:0,terminalObserved:true}],[{...FINAL,verified:true},{frameIndex:0,terminalObserved:true}]]){const x=setup();await start(x);frame(x);assert.equal(await x.run.complete(f,opts),null);assert.equal(x.calls.filter(c=>c[0]==='finish').length,0);}});
test('missing post-frame or failed machine frame invalidates',async()=>{const x=setup();await start(x);assert.equal(x.run.recordFrame({index:0,mask:0,canonical:true,ready:true}),true);assert.equal(await complete(x),null);const y=setup();await start(y);y.run.recordFrame({index:0,mask:0,canonical:true,ready:true});assert.equal(y.run.afterFrame({index:0,ran:false}),false);});
test('one finish while in flight, snapshot local score',async()=>{const x=setup(),d=deferred();x.t.finish=(...a)=>{x.calls.push(['finish',...a]);return d.promise;};await start(x);frame(x);const f={...FINAL};const p=x.run.complete(f,{frameIndex:0,terminalObserved:true});f.score=999999;assert.equal(await complete(x),null);assert.equal(x.calls.find(c=>c[0]==='finish')[1].score,260);d.resolve(receipt('recorded',true));assert.equal((await p).localScore,260);});
test('logout suppresses stale finish and board',async()=>{const x=setup(),d=deferred();x.t.finish=()=>d.promise;await start(x);frame(x);const p=complete(x);x.run.close();d.resolve(receipt('recorded',true));assert.equal(await p,null);assert.equal(x.boards.length,0);});
test('logout suppresses late board response',async()=>{const x=setup(),d=deferred();x.t.board=()=>d.promise;await start(x);frame(x);const p=complete(x);await flush();x.run.close();d.resolve([{displayName:'Pilot',score:260}]);assert.equal(await p,null);assert.equal(x.boards.length,0);});
test('unknown explicit reads remain bounded and stop at one hour',async()=>{const x=setup();x.t.finish=async()=>null;x.t.status=async()=>{x.calls.push(['status']);return null;};await start(x);frame(x);await complete(x);for(let i=0;i<720;i++){await x.run.checkStatus();await x.run.checkStatus();x.advance(5000);}assert.equal(x.calls.filter(c=>c[0]==='status').length,70);assert.ok(x.calls.filter(c=>c[0]==='status').length<=STATUS_MAX_CHECKS);await x.run.checkStatus();assert.equal(x.run.phase,'status-window-ended');assert.equal(STATUS_WINDOW_MS,3600000);});
test('unknown receipt expiry is not recorded',async()=>{const x=setup();x.t.finish=async()=>null;x.t.status=async()=>receipt('expired');await start(x);frame(x);await complete(x);assert.equal((await x.run.checkStatus()).status,'expired');assert.equal(x.boards.length,0);});

test('Crossfire zero final cancels the existing receipt rather than publishing zero',async()=>{
 const x=setup(),d=deferred();x.t.cancel=()=>{x.calls.push(['cancel']);return d.promise;};
 await start(x);frame(x);const p=x.run.complete({...FINAL,score:0},{frameIndex:0,terminalObserved:true});
 assert.equal(x.run.phase,'settling-zero');assert.equal(x.calls.filter(c=>c[0]==='finish').length,0);
 assert.equal(await x.run.complete({...FINAL,score:0},{frameIndex:0,terminalObserved:true}),null);
 d.resolve(true);assert.equal((await p).status,'cancelled');assert.equal(x.run.phase,'zero-score');
 assert.equal(x.calls.filter(c=>c[0]==='cancel').length,1);assert.equal(x.boards.length,0);
});

test('lost rejection reply settles via status only, without publication or owner action',async()=>{for(const s of ['rejected','review-required']){const x=setup();x.t.finish=async()=>null;x.t.status=async()=>receipt(s);await start(x);frame(x);assert.equal(await complete(x),null);assert.equal((await x.run.checkStatus()).status,'rejected');assert.equal(x.run.phase,'rejected');assert.equal(x.run.resultDiagnostic.receiptStatus,'rejected');assert.equal(x.boards.length,0);assert.equal(await x.run.checkStatus(),null);}});

test('accepted off-board score reads the private server best, not a public-name match',async()=>{
 const x=setup();x.t.finish=async()=>receipt('not-ranked');x.t.board=async()=>[];x.t.personalBest=async()=>({score:450,achievedAt:'2026-12-16T12:00:00Z'});await start(x);frame(x);assert.equal((await complete(x)).status,'not-ranked');assert.equal(x.states.at(-1).personalBest,450);assert.equal(x.run.resultDiagnostic.personalBest,undefined);
});
test('unavailable or invalid private best never fabricates a confirmed score',async()=>{
 for(const b of [null,{score:1,achievedAt:'2026-12-16T12:00:00Z'},{score:450,achievedAt:'invalid'}]){const x=setup();x.t.finish=async()=>receipt('not-ranked');x.t.personalBest=async()=>b;await start(x);frame(x);assert.equal((await complete(x)).status,'not-ranked');assert.equal(x.states.at(-1).personalBest,undefined);}
});
test('rejected score never requests private best',async()=>{const x=setup();let reads=0;x.t.finish=async()=>receipt('rejected');x.t.personalBest=async()=>{reads++;return null};await start(x);frame(x);await complete(x);assert.equal(reads,0);});

test('close of unfinished run cancels one known receipt before closing transport for all admitted games',async()=>{
 for(const gameKey of [CROSS,'c64-dropzone','c64-paradroid']){
  const x=setup({gameKey,dropzoneAdmission:true,paradroidAdmission:true}),d=deferred();
  x.t.cancel=()=>{x.calls.push(['cancel']);return d.promise;};
  await start(x);x.run.close();x.run.close();
  assert.equal(x.run.phase,'closed');assert.deepEqual(x.calls.map(c=>c[0]),['start','boot','cancel']);
  assert.equal(x.run.recordFrame({index:0,mask:0,canonical:true,ready:true}),false);
  d.resolve(true);await flush();
  assert.deepEqual(x.calls.map(c=>c[0]),['start','boot','cancel','close']);
 }
});
test('close during admission waits for definitive receipt, cancels it, never boots',async()=>{
 const x=setup(),d=deferred();x.t.start=()=>{x.calls.push(['start']);return d.promise;};
 const p=x.run.start(consent);x.run.close();
 assert.equal(x.run.phase,'closed');assert.deepEqual(x.calls.map(c=>c[0]),['start']);
 d.resolve(receipt('started'));assert.equal(await p,false);
 assert.deepEqual(x.calls.map(c=>c[0]),['start','cancel','close']);
 assert.equal(x.run.phase,'closed');
});
test('close during ambiguous admission never invents or retries a receipt',async()=>{
 const x=setup(),d=deferred();x.t.start=()=>{x.calls.push(['start']);return d.promise;};
 const p=x.run.start(consent);x.run.close();d.resolve(null);assert.equal(await p,false);
 assert.deepEqual(x.calls.map(c=>c[0]),['start','close']);
});
test('invalidate then close during cancellation cannot abort known-receipt cleanup',async()=>{
 const x=setup(),d=deferred();x.t.cancel=()=>{x.calls.push(['cancel']);return d.promise;};
 await start(x);x.run.invalidate();x.run.close();
 assert.deepEqual(x.calls.map(c=>c[0]),['start','boot','cancel']);
 d.resolve(false);await flush();assert.deepEqual(x.calls.map(c=>c[0]),['start','boot','cancel','close']);
});
test('close during asynchronous finish never cancels or resubmits possible accepted score',async()=>{
 const x=setup(),d=deferred();x.t.finish=()=>{x.calls.push(['finish']);return d.promise;};
 await start(x);frame(x);const p=complete(x);x.run.close();d.resolve(receipt('recorded',true));
 assert.equal(await p,null);assert.deepEqual(x.calls.map(c=>c[0]),['start','boot','finish','close']);
 assert.equal(x.boards.length,0);assert.equal(await x.run.checkStatus(),null);
});

test('synchronous session teardown during score diagnostics cannot submit after close',async()=>{
 for(const stage of ['observed','submitted']){
  let x;x=setup({onResult:d=>{if(stage==='observed'?d.observedScore===260:d.submittedScore===260)x.run.close();}});
  await start(x);frame(x);assert.equal(await complete(x),null);
  assert.equal(x.run.phase,'closed');assert.equal(x.calls.filter(c=>c[0]==='finish').length,0);assert.equal(x.boards.length,0);
 }
});
test('synchronous session teardown on accepted receipt never restores closed phase or refreshes board',async()=>{
 let x;x=setup({onResult:d=>{if(d.receiptStatus==='recorded')x.run.close();}});
 await start(x);frame(x);assert.equal(await complete(x),null);assert.equal(x.run.phase,'closed');
 assert.equal(x.states.at(-1).phase,'closed');assert.equal(x.boards.length,0);assert.equal(x.calls.filter(c=>c[0]==='finish').length,1);
});

test('closing from board diagnostics suppresses stale board publication and private best read',async()=>{
 let x,reads=0;x=setup({onResult:d=>{if(d.boardChecked)x.run.close();}});
 x.t.personalBest=async()=>{reads++;return {score:260,achievedAt:'2026-12-16T12:00:00Z'};};
 await start(x);frame(x);assert.equal(await complete(x),null);assert.equal(x.run.phase,'closed');assert.equal(x.boards.length,0);assert.equal(reads,0);
});
test('closing from receipt diagnostic preserves authoritative outcome without another unknown diagnostic',async()=>{
 let x;const reported=[];x=setup({onResult:d=>{reported.push(d.receiptStatus);if(d.receiptStatus==='recorded')x.run.close();}});
 await start(x);frame(x);assert.equal(await complete(x),null);assert.equal(x.run.resultDiagnostic.receiptStatus,'recorded');assert.equal(reported.includes('submission-unknown'),false);assert.equal(x.run.phase,'closed');
});

 test('local-only diagnostics distinguish admission, boot and frame failures',async()=>{const a=setup();a.t.start=async()=>null;assert.equal(await a.run.start(consent),false);assert.equal(a.states.at(-1).reason,'admission-failed');const b=setup({coldBoot:()=>false});assert.equal(await b.run.start(consent),false);assert.equal(b.states.at(-1).reason,'boot-failed');const c=setup();await start(c);assert.equal(c.run.recordFrame({index:2,mask:0,canonical:true,ready:true}),false);assert.equal(c.states.at(-1).reason,'frame-sequence-invalid');});

test('rate-limit start failure retains bounded retry reason without boot or cancel',async()=>{
 const x=setup();x.t.start=async()=>{x.calls.push(['start']);return {status:'rate-limited',retryAfterSeconds:301,publicRankingUpdated:false};};
 assert.equal(await x.run.start(consent),false);assert.deepEqual(x.calls.map(c=>c[0]),['start','close']);assert.equal(x.states.at(-1).phase,'local-only');assert.equal(x.states.at(-1).reason,'rate-limited');assert.equal(x.states.at(-1).retryAfterSeconds,301);
});
for(const [gameKey,kind] of [[CROSS,FINAL.kind],['c64-dropzone','dropzone-crt-local-final-candidate'],['c64-paradroid','paradroid-crt-local-final-candidate']]){
 test(gameKey+' ignores a late private best after teardown and retains the next attempt result',async()=>{
  const opts={gameKey,dropzoneAdmission:true,paradroidAdmission:true};
  const old=setup(opts),next=setup(opts),pending=deferred();
  const achievedAt='2026-12-20T10:00:00Z';
  const settle=(x,score)=>x.run.complete({...FINAL,kind,score},{frameIndex:0,terminalObserved:true});
  let reads=0;
  old.t.personalBest=()=>{reads++;return pending.promise;};
  await start(old);frame(old);
  const first=settle(old,260);
  await flush();
  assert.equal(reads,1);
  assert.equal(old.boards.length,1);
  old.run.close();
  const count=old.states.length;
  next.t.board=async()=>[{displayName:'Pilot',score:930}];
  next.t.personalBest=async()=>({score:930,achievedAt});
  await start(next);frame(next);
  assert.equal((await settle(next,930)).status,'recorded');
  pending.resolve({score:3630,achievedAt});
  assert.equal(await first,null);
  assert.equal(old.states.length,count);
  assert.equal(old.states.at(-1).phase,'closed');
  assert.equal(old.states.some(s=>s.personalBest!==undefined),false);
  assert.equal(next.states.at(-1).personalBest,930);
  assert.equal(next.boards[0][0].score,930);
  for(const x of [old,next])assert.equal(x.calls.filter(c=>c[0]==='finish').length,1);
 });
}
for(const [gameKey,kind] of [[CROSS,FINAL.kind],['c64-dropzone','dropzone-crt-local-final-candidate'],['c64-paradroid','paradroid-crt-local-final-candidate']]){
for(const outcome of ['recorded','not-ranked'])test(gameKey+' slow board '+outcome,async()=>{
 const x=setup({gameKey,dropzoneAdmission:true,paradroidAdmission:true}),d=deferred();
 x.t.board=()=>d.promise;x.t.finish=async()=>receipt(outcome,outcome==='recorded');
 x.t.personalBest=async()=>({score:930,achievedAt:'2026-12-26T10:00:00Z'});
 await start(x);frame(x);
 const done=x.run.complete({...FINAL,kind},{frameIndex:0,terminalObserved:true});
 await flush();assert.equal(x.states.at(-1).personalBest,930);assert.equal(x.boards.length,0);
 d.resolve([]);await done;assert.equal(x.boards.length,1);x.run.close();
});}
for(const [gameKey,kind] of [[CROSS,FINAL.kind],['c64-dropzone','dropzone-crt-local-final-candidate'],['c64-paradroid','paradroid-crt-local-final-candidate']]){
 for(const outcome of ['recorded','not-ranked','closed','rejected'])test(gameKey+' lost confirmation '+outcome,async()=>{
 const x=setup({gameKey,dropzoneAdmission:true,paradroidAdmission:true}),pending=deferred();
 let finishes=0,checks=0,reads=0;
 x.t.finish=async()=>{finishes++;throw Error('lost reply')};
 x.t.status=()=>{checks++;return pending.promise};
 x.t.personalBest=async()=>{reads++;return {score:930,achievedAt:'2026-12-26T10:00:00Z'}};
 await start(x);frame(x);
 const submit=()=>x.run.complete({...FINAL,kind},{frameIndex:0,terminalObserved:true});
 assert.equal(await submit(),null);assert.equal(x.run.phase,'submission-unknown');
 const first=x.run.checkStatus();assert.equal(await x.run.checkStatus(),null);assert.equal(await submit(),null);
 if(outcome==='closed')x.run.close();
 pending.resolve(receipt(outcome==='closed'?'recorded':outcome));
 const result=await first;
 assert.equal(result?.status,outcome==='closed'?undefined:outcome);
 assert.equal(checks,1);assert.equal(finishes,1);
 const visible=['recorded','not-ranked'].includes(outcome);
 assert.equal(x.boards.length,+visible);assert.equal(reads,+visible);
 assert.equal(x.states.at(-1).personalBest,visible?930:undefined);
 assert.equal(await x.run.checkStatus(),null);x.run.close();
 });
}

for(const [gameKey,kind] of [['c64-dropzone','dropzone-crt-local-final-candidate'],['c64-paradroid','paradroid-crt-local-final-candidate']]){
 for(const event of ['sleep','rollback']){
  test(gameKey+' receipt timing bounds / '+event,async t=>{
   let elapsed=0;
   t.mock.method(performance,'now',()=>elapsed);
   const x=setup({gameKey,dropzoneAdmission:true,paradroidAdmission:true});
   const polls=[];
   x.t.finish=async()=>{x.calls.push(['finish']);return null;};
   x.t.status=async()=>{polls.push(elapsed);return null;};
   await start(x);frame(x);
   await x.run.complete({...FINAL,kind},{frameIndex:0,terminalObserved:true});
   if(event==='sleep'){
    x.advance(STATUS_WINDOW_MS);
    await x.run.checkStatus();
    assert.deepEqual(polls,[]);
   }else{
    x.advance(-7200000);
    for(elapsed=0;elapsed<=STATUS_WINDOW_MS;elapsed+=1000){
     await x.run.checkStatus();
     await x.run.checkStatus();
    }
    assert.deepEqual(polls.slice(0,8),[0,5000,10000,15000,20000,25000,40000,55000]);
    assert.equal(polls.length,70);
    assert(polls.length<=STATUS_MAX_CHECKS);
    for(let i=1;i<polls.length;i++){
     const gap=polls[i]<30000?5000:polls[i]<120000?15000:60000;
     assert(polls[i]-polls[i-1]>=gap);
    }
   }
   assert.equal(x.run.phase,'status-window-ended');
   assert.equal(x.boards.length,0);
   assert.deepEqual(x.calls.filter(([k])=>['finish','cancel','close'].includes(k)),[['finish'],['close']]);
  });
 }
}
