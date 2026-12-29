import test from 'node:test';
import assert from 'node:assert/strict';
import {createDropzoneTop5Host} from '../js/ccg-c64/arena/client/arena-top5-dropzone-host.mjs';
const TRUST='community-unverified';
const receipt=(status,updated=false)=>({status,verification:TRUST,publicRankingUpdated:updated});
const idle={phase:'inactive',score:null}, completed={phase:'completed',score:280,justCompleted:false}, zero={phase:'active',score:0};
const meta={ran:true,mask:0};
function setup(options={}){let time=100000,calls=[],events=[],listeners={};const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener:(k,f)=>listeners[k]=f,removeEventListener:k=>delete listeners[k]};const makeTransport=({profile})=>{assert.equal(profile.gameKey,'c64-dropzone');return {enabled:true,start:async()=>{calls.push('start');return receipt('started')},finish:async f=>{calls.push(['finish',f]);return receipt('recorded',true)},cancel:async()=>{calls.push('cancel');return true},status:async()=>receipt('recorded'),board:async n=>{calls.push(['board',n]);return [{displayName:'Pilot',score:280}]},close:()=>calls.push('close'),...options.transport}};const h=createDropzoneTop5Host({enabled:true,win,makeTransport,now:()=>time,onStatus:s=>events.push(s.phase),onBoard:b=>events.push(b),...options.host});return {h,win,events,calls,listeners,advance:n=>time+=n,tick:(u,m=meta,n=0)=>h.observe(u,m,n)};}
async function arm(x,u=idle){x.tick(u);assert.equal(x.h.canArm,true);assert.equal(await x.h.start('Pilot'),true);assert.equal(x.h.phase,'armed');}
function finish(x,score=280,stable=25){x.tick(zero);x.tick({phase:'active',score}, {ran:true,mask:16});for(let i=1;i<25;i++)x.tick({phase:'terminal',score},meta,i);return x.tick({phase:'completed',score,justCompleted:true},meta,stable);}
test('default off, wrong origin, unknown and midgame cannot arm',async()=>{assert.equal(setup({host:{enabled:false}}).h,null);assert.equal(setup({host:{win:{location:{origin:'https://other.example'}}}}).h,null);const x=setup();assert.equal(await x.h.start('Pilot'),false);x.tick(zero);assert.equal(await x.h.start('Pilot'),false);assert.deepEqual(x.calls,[]);});
test('receipt before natural fresh zero, genuine terminal event, seven-digit score',async()=>{const x=setup();await arm(x,completed);assert.deepEqual(x.calls,['start']);assert.equal((await finish(x,1234567)).status,'recorded');const final=x.calls.find(Array.isArray)[1];assert.equal(final.kind,'dropzone-crt-local-final-candidate');assert.equal(final.score,1234567);assert.equal(final.stableFrames,25);assert.deepEqual(x.calls.at(-1),['board',10]);assert.equal(x.h.phase,'recorded');x.tick({phase:'completed',score:1234567});assert.equal(x.calls.filter(c=>Array.isArray(c)&&c[0]==='finish').length,1);});
test('active transition during delayed admission cancels receipt, never adopts run',async()=>{let resolve;const x=setup({transport:{start:()=>new Promise(r=>resolve=r)}});x.tick(idle);const p=x.h.start('Pilot');x.tick(zero);resolve(receipt('started'));assert.equal(await p,false);assert.ok(x.calls.includes('cancel'));assert.equal(x.h.phase,'idle');assert.ok(!x.calls.some(Array.isArray));});
test('nonzero first score and terminal without fresh start refuse',async()=>{for(const u of [{phase:'active',score:10},{phase:'terminal',score:280}]){const x=setup();await arm(x);assert.equal(x.tick(u),false);assert.ok(x.calls.includes('cancel'));assert.equal(x.h.phase,'idle');}});
test('zero-to-positive score then reset invalidates',async()=>{const x=setup();await arm(x);x.tick(zero);x.tick({phase:'active',score:10});assert.equal(x.tick(zero),false);assert.ok(x.calls.includes('cancel'));});
test('failed frame and inactive transition invalidate',async()=>{for(const [u,m] of [[zero,{ran:false,mask:0}],[idle,meta]]){const x=setup();await arm(x);x.tick(zero);assert.equal(x.tick(u,m),false);assert.ok(x.calls.includes('cancel'));}});
test('wrong stable frame count refuses final',async()=>{const x=setup();await arm(x);assert.equal(await finish(x,280,24),false);assert.ok(x.calls.includes('cancel'));assert.ok(!x.calls.some(Array.isArray));});
test('arm deadline is bounded without timers',async()=>{const x=setup();await arm(x);x.advance(90000);assert.equal(x.tick(zero),false);assert.ok(x.calls.includes('cancel'));});
test('logout while armed cancels, token refresh preserves',async()=>{const x=setup();await arm(x);x.listeners['ccg:auth-changed']({detail:{event:'TOKEN_REFRESHED'}});assert.equal(x.h.phase,'armed');x.listeners['ccg:auth-changed']({detail:{event:'SIGNED_OUT'}});assert.equal(x.h.phase,'idle');assert.ok(x.calls.includes('cancel'));});
test('guest board public read and denied start no finish',async()=>{const x=setup({transport:{start:async()=>null}});await x.h.readBoard();assert.deepEqual(x.calls,[['board',10],'close']);x.tick(idle);assert.equal(await x.h.start('Pilot'),false);x.tick(zero);assert.equal(x.h.phase,'local-only');});
test('unknown finish recovers via explicit status, no second finish',async()=>{let finishes=0;const x=setup({transport:{finish:async()=>{finishes++;return null}}});await arm(x);assert.equal(await finish(x),null);assert.equal(x.h.phase,'submission-unknown');assert.equal((await x.h.checkStatus()).status,'recorded');assert.equal(finishes,1);});
test('dispose fences late board and unregisters auth',async()=>{
 let resolve,requestStarted;const inFlight=new Promise(r=>requestStarted=r);
 const x=setup({transport:{board:()=>new Promise(r=>{resolve=r;requestStarted();})}});
 const p=x.h.readBoard();await inFlight;
 x.h.dispose();resolve([{displayName:'Late',score:1}]);
 assert.equal(await p,false);assert.equal(x.events.length,0);
 assert.equal(x.calls.filter(c=>c==='close').length,1);
 assert.equal(x.listeners['ccg:auth-changed'],undefined);
});
test('dispose before deferred board request opens prevents network activity',async()=>{
 let opened=0;const x=setup({transport:{board:async()=>{opened++;return [];}}});
 const p=x.h.readBoard();x.h.dispose();
 assert.equal(await p,false);assert.equal(opened,0);assert.deepEqual(x.calls,[]);
 assert.equal(x.events.length,0);assert.equal(x.listeners['ccg:auth-changed'],undefined);
});

test('aborted genuine-start run exposes bounded failure reason and terminal evidence without claiming score',async()=>{
 const reports=[],x=setup({host:{onStatus:s=>reports.push(s)}});await arm(x);x.tick(zero);x.tick({phase:'active',score:930});
 for(let i=1;i<=12;i++)x.tick({phase:'terminal',score:930},meta,i);
 x.tick({phase:'active',score:930},meta,0);x.tick(idle);
 const d=reports.at(-1).diagnostic;
 assert.equal(d.reason,'hud-lost-before-confirmed-game-over');assert.equal(d.maxTerminalFrames,12);assert.equal(d.lastScore,930);
 assert.equal(d.hudPhase,'inactive');assert(x.calls.includes('cancel'));assert(!x.calls.some(c=>Array.isArray(c)&&c[0]==='finish'));
 assert.deepEqual(Object.keys(d).sort(),['hudPhase','lastScore','maxTerminalFrames','observedFrames','reason'].sort());
});

test('contradictory joystick input cancels with diagnostic and never submits',async()=>{
 const reports=[],x=setup({host:{onStatus:s=>reports.push(s)}});await arm(x);x.tick(zero);x.tick({phase:'active',score:930},{ran:true,mask:3});
 assert.equal(reports.at(-1).diagnostic.reason,'frame-or-input-validation-failed');assert(x.calls.includes('cancel'));assert(!x.calls.some(c=>Array.isArray(c)&&c[0]==='finish'));
});

test('partial terminal streak remains diagnosable without cancelling until managed teardown',async()=>{
 const reports=[],x=setup({host:{onDiagnostic:d=>reports.push(d)}});await arm(x);x.tick(zero);x.tick({phase:'active',score:930});
 for(let i=1;i<=12;i++)x.tick({phase:'terminal',score:930},meta,i);
 for(let i=0;i<80;i++)x.tick({phase:'active',score:930},meta,0);
 const d=x.h.diagnose();assert.equal(d.reason,'terminal-match-not-confirmed');assert.equal(d.maxTerminalFrames,12);assert.equal(d.lastScore,930);
 assert.equal(x.h.phase,'running');assert(!x.calls.includes('cancel'));assert.equal(reports.length,0);
 x.h.dispose();assert.equal(reports.length,1);assert.equal(reports[0].reason,'terminal-match-not-confirmed-on-exit');assert.equal(reports[0].maxTerminalFrames,12);
 assert(x.calls.includes('cancel'));assert(!x.calls.some(c=>Array.isArray(c)&&c[0]==='finish'));
});

for(const when of ['before receipt','after board dispatch','before recovered receipt']){
 test('Dropzone leaves cabinet / '+when,async t=>{
  let active=true;
  const calls=[],reply=Promise.withResolvers();
  const x=setup({host:{isCurrent:()=>active},transport:{
   async finish(){calls.push('finish');return when==='before recovered receipt'?null:reply.promise;},
   async status(){calls.push('status');return reply.promise;},
   async board(limit){calls.push('board-'+limit);active=false;return [];},
   async personalBest(){calls.push('best');return null;}
  }});
  t.after(()=>x.h.dispose());
  await arm(x);
  let pending=finish(x);
  if(when==='before recovered receipt'){
   await pending;assert.equal(x.h.phase,'submission-unknown');
   pending=x.h.checkStatus();
  }
  if(when!=='after board dispatch')active=false;
  reply.resolve(receipt('recorded',when!=='before recovered receipt'));
  assert.equal((await pending).status,'recorded');
  assert.deepEqual(calls,when==='before recovered receipt'?['finish','status']:
   when==='after board dispatch'?['finish','board-10']:['finish']);
  assert.equal(x.events.some(Array.isArray),false);
 });
}
