import {arenaScoreProfile} from '../js/ccg-c64/arena/client/arena-score-profiles.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaSupabaseTransport,openArenaHostedPilot} from '../js/ccg-c64/arena/client/arena-supabase-transport.mjs';
const SITE='https://www.cheekycommodoregamer.co.uk',SOURCE='https://lcslgxpgmttaexsorxik.supabase.co';
const id='11111111-1111-4111-8111-111111111111',sid='22222222-2222-4222-8222-222222222222',aid='33333333-3333-4333-8333-333333333333',nonce='a'.repeat(64);
const jwt=v=>'e30.'+Buffer.from(JSON.stringify(v)).toString('base64url')+'.fixture';
const session=(s=sid,u=id)=>({user:{id:u},access_token:jwt({sub:u,session_id:s,role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+600})});
const cross={gameKey:'c64-crossfire-sierra-online',catalogId:'owner-crt-more-crossfiresierraonline-0c60e852f438',mediaSha256:'0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab',mediaBytes:65728,finalKind:'sierra-crt-local-final-candidate',minScore:0,maxScore:999999,maxFrames:120};
const drop={gameKey:'c64-dropzone',catalogId:'owner-crt-more-dropzone',mediaSha256:'0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7',mediaBytes:82144,finalKind:'dropzone-crt-local-final-candidate',minScore:1,maxScore:9999999,maxFrames:100};
const started=()=>({status:'started',attemptId:aid,nonce,expiresAt:new Date(Date.now()+3600000).toISOString(),verification:'community-unverified',publicRankingUpdated:false});
const result=(status='recorded',updated=status==='recorded')=>({status,attemptId:aid,verification:'community-unverified',publicRankingUpdated:updated});
const final=(p=cross)=>({kind:p.finalKind,score:260,stableFrames:25,verified:false,eligibleForSubmission:false});
const trace={version:1,blocks:[[100,0],[200,16]]};const consent={consent:true,publishName:'Pilot'};
const json=v=>new Response(JSON.stringify(v),{headers:{'content-type':'application/json'}});
function setup(options={}){let current=session(),calls=[],replies=[];const win={location:{origin:SITE},CCG_SUPABASE_URL:SOURCE,CCG_SUPABASE_ANON_KEY:jwt({role:'anon',ref:'lcslgxpgmttaexsorxik'})};const args={enabled:true,win,profile:cross,client:{auth:{getSession:async()=>({data:{session:current}})}},fetchImpl:async(url,init)=>{calls.push({url,init,body:JSON.parse(init.body)});const r=replies.shift();return typeof r==='function'?r():json(r??null);},...options};return{args,t:createArenaSupabaseTransport(args),calls,replies,set:s=>current=s};}
async function start(x){x.replies.push(started());assert.equal((await x.t.start(consent)).status,'started');}
async function finish(x,status='recorded'){x.replies.push(result(status));assert.equal((await x.t.finish(final())).status,status);}
test('default-off, wrong origin and project, wrong profile, privileged key refused',()=>{const {args}=setup();for(const overrides of [{enabled:false},{profile:{...cross,mediaBytes:1}},{win:{...args.win,location:{origin:'https://wrong.invalid'}}},{win:{...args.win,CCG_SUPABASE_URL:'https://wrong.invalid'}},{win:{...args.win,CCG_SUPABASE_ANON_KEY:jwt({role:'service_role',ref:'lcslgxpgmttaexsorxik'})}},{win:{...args.win,CCG_SUPABASE_ANON_KEY:'sb_secret_fixture'}}])assert.equal(createArenaSupabaseTransport({...args,...overrides}),null);});
test('explicit consent and all-time scope required',async()=>{const x=setup();for(const v of [{},{...consent,consent:false},{...consent,publishName:'x@y'},{...consent,board:'challenge'},{...consent,publishName:' x'}])assert.equal(await x.t.start(v),null);assert.equal(x.calls.length,0);});
test('start uses existing token, exact RPC, no cookies and does not expose receipt',async()=>{const x=setup();await start(x);const c=x.calls[0];assert.equal(c.url,SOURCE+'/rest/v1/rpc/ccg_arena_top5_attempt');assert.equal(c.init.credentials,'omit');assert.equal(c.init.redirect,'error');assert.ok(c.init.headers.Authorization.startsWith('Bearer '));assert.equal(c.body.p_request.publishName,'Pilot');assert.equal(c.body.p_game_key,cross.gameKey);assert.equal(await x.t.start(consent),null);});
test('guest cannot start, no anonymous fallback',async()=>{const x=setup();x.set(null);assert.equal(await x.t.start(consent),null);assert.equal(x.calls.length,0);});
test('finish before start refused',async()=>{const x=setup();assert.equal(await x.t.finish(final()),null);assert.equal(x.calls.length,0);});
test('invalid start reply rejected',async()=>{const x=setup();x.replies.push({...started(),publicRankingUpdated:true});assert.equal(await x.t.start(consent),null);assert.equal(x.t.phase,'unavailable');});
test('new session same user closes transport before another request',async()=>{const x=setup();await start(x);x.set(session(aid));assert.equal(await x.t.finish(final()),null);assert.equal(x.t.phase,'closed');assert.equal(x.calls.length,1);});
test('logout closes explicitly and suppresses future traffic',async()=>{const x=setup();await start(x);x.t.close();assert.equal(await x.t.finish(final()),null);assert.equal(await x.t.board(),null);assert.equal(x.calls.length,1);});
test('cancel sends exact receipt once',async()=>{const x=setup();await start(x);x.replies.push({status:'cancelled',publicRankingUpdated:false});assert.equal(await x.t.cancel(),true);assert.equal(await x.t.cancel(),false);assert.equal(x.calls[1].body.p_request.action,'cancel');});
test('board is anonymous and approved projection only',async()=>{const x=setup();const row={displayName:'Pilot',score:260,achievedAt:new Date().toISOString()};x.replies.push([row]);assert.deepEqual(await x.t.board(),[row]);assert.equal(x.calls[0].url,SOURCE+'/rest/v1/rpc/ccg_arena_top5_board');assert.equal(x.calls[0].init.headers.Authorization,'Bearer '+x.args.win.CCG_SUPABASE_ANON_KEY);x.replies.push([{...row,member_id:id}]);assert.equal(await x.t.board(),null);x.replies.push([row,{...row,score:300}]);assert.equal(await x.t.board(),null);});
test('oversized and non-JSON response refused',async()=>{for(const response of [()=>new Response('x'.repeat(5000),{headers:{'content-type':'application/json'}}),()=>new Response('{}',{headers:{'content-type':'text/html'}})]){const x=setup();x.replies.push(response);assert.equal(await x.t.start(consent),null);}});
test('concurrent board does not consume start intent',async()=>{const x=setup();let release;x.replies.push(()=>new Promise(r=>release=r));const b=x.t.board();assert.equal(await x.t.start(consent),null);release(json([]));await b;await start(x);});

test('publishable key board sends no member bearer',async()=>{const original=setup();const x=setup({win:{...original.args.win,CCG_SUPABASE_ANON_KEY:'sb_publishable_fixture'}});x.replies.push([]);assert.deepEqual(await x.t.board(),[]);assert.equal(x.calls[0].init.headers.Authorization,undefined);});
test('missing existing session after start closes private receipt',async()=>{const x=setup();await start(x);x.set(null);assert.equal(await x.t.finish(final()),null);assert.equal(x.t.phase,'closed');assert.equal(x.calls.length,1);});
test('exact eight-field start and no trace in finish',async()=>{const x=setup();await start(x);assert.equal(Object.keys(x.calls[0].body.p_request).length,8);assert.equal(await x.t.finish(final(),trace),null);for(const f of [{...final(),verified:true},{...final(),stableFrames:26},{...final(),score:1000000}])assert.equal(await x.t.finish(f),null);await finish(x);assert.equal(Object.keys(x.calls[1].body.p_request).length,5);assert.equal(x.calls[1].body.p_request.replayTrace,undefined);assert.equal(await x.t.finish(final()),null);assert.equal(await x.t.status(),null);});
test('not-ranked and both threshold rejection wire formats settle automatically',async()=>{for(const status of ['not-ranked','rejected','review-required']){const x=setup();await start(x);x.replies.push(result(status));const expected=status==='review-required'?'rejected':status;assert.equal((await x.t.finish(final())).status,expected);assert.equal(await x.t.status(),null);assert.equal(x.t.phase,expected);assert.equal(await x.t.finish(final()),null);assert.equal(x.calls.length,2);}});
test('ambiguous finish can recover only via explicit receipt status',async()=>{const x=setup();await start(x);x.replies.push(()=>{throw Error('network')});assert.equal(await x.t.finish(final()),null);assert.equal(x.t.phase,'unknown');assert.equal(await x.t.finish(final()),null);x.replies.push(result('recorded',false));assert.deepEqual(await x.t.status(),{status:'recorded',verification:'community-unverified',publicRankingUpdated:false});assert.equal(await x.t.status(),null);assert.equal(x.calls.length,3);});
test('wrong attempt, replay approval or inconsistent publication reply refused',async()=>{for(const r of [{...result(),attemptId:sid},{...result(),verification:'independently-verified'},{...result(),publicRankingUpdated:false},result('approved',true)]){const x=setup();await start(x);x.replies.push(r);assert.equal(await x.t.finish(final()),null);assert.equal(x.t.phase,'unknown');}});
test('only explicit busy is retried, bounded to three',async()=>{const x=setup();x.replies.push({status:'busy'},{status:'busy'},started());assert.equal((await x.t.start(consent)).status,'started');assert.equal(x.calls.length,3);x.replies.push({status:'busy'},result());assert.equal((await x.t.finish(final())).status,'recorded');assert.equal(x.calls.length,5);assert.deepEqual(x.calls[3].body,x.calls[4].body);});
test('busy exhaustion does not retry indefinitely',async()=>{const x=setup();x.replies.push({status:'busy'},{status:'busy'},{status:'busy'},started());assert.equal(await x.t.start(consent),null);assert.equal(x.calls.length,3);});
test('ambiguous start is never retried',async()=>{const x=setup();x.replies.push(()=>{throw Error('network')},started());assert.equal(await x.t.start(consent),null);assert.equal(x.calls.length,1);});
test('public board accepts ten but cannot request or accept eleven',async()=>{const x=setup();assert.equal(await x.t.board(11),null);assert.equal(x.calls.length,0);const row={displayName:'Pilot',score:260,achievedAt:new Date().toISOString()};x.replies.push(Array(11).fill(row));assert.equal(await x.t.board(),null);assert.equal(x.calls[0].body.p_limit,10);});
test('Dropzone transport exact profile only; server off by default',async()=>{const x=setup({profile:drop});x.replies.push(null);assert.equal(await x.t.start(consent),null);assert.equal(x.calls[0].body.p_game_key,drop.gameKey);});

test('actual lifecycle with actual top-five transport: start, finish, fresh board only',async()=>{
 const {createSupabaseRankedRun}=await import('../js/ccg-c64/arena/client/arena-supabase-ranked-run.mjs');
 const x=setup();const boards=[];const row={displayName:'Pilot',score:260,achievedAt:new Date().toISOString()};
 const run=createSupabaseRankedRun({enabled:true,gameKey:cross.gameKey,transport:x.t,coldBoot:()=>x.calls.length===1,onBoard:rows=>boards.push(rows)});
 x.replies.push(started(),result(),[row]);assert.equal(await run.start(consent),true);
 assert.equal(run.recordFrame({index:0,mask:0,canonical:true,ready:true}),true);assert.equal(run.afterFrame({index:0,ran:true}),true);
 assert.equal((await run.complete(final(),{frameIndex:0,terminalObserved:true})).status,'recorded');
 assert.deepEqual(x.calls.map(c=>c.body.p_request?.action??c.url.split('/').at(-1)),['start','finish','ccg_arena_top5_board','ccg_arena_top5_personal_best']);assert.deepEqual(boards,[[row]]);assert.ok(JSON.stringify(x.calls[1].body).length<1024);
});

test('mixed board skips only invalid names while retaining strict order and projection',async()=>{
 const x=setup(),when=new Date().toISOString(),a={displayName:'Café 玩家',score:300,achievedAt:when},b={displayName:'🎮'.repeat(64),score:100,achievedAt:when},bad={displayName:'x@y',score:200,achievedAt:when};
 x.replies.push([a,bad,b]);assert.deepEqual(await x.t.board(),[a,b]);
 x.replies.push([a,{...bad,score:400},b]);assert.equal(await x.t.board(),null);
 x.replies.push([a,{...bad,member_id:id},b]);assert.equal(await x.t.board(),null);
});
test('shared deterministic name contract counts code points',async()=>{
 const {validArenaCommunityName:valid}=await import('../js/ccg-c64/arena/arena-community-name.mjs');
 for(const [n,expected] of [['Café 玩家',true],['🎮'.repeat(64),true],['🎮'.repeat(65),false],[' Pilot',false],['Pilot\u00a0',false],['x\u200by',false],['x@y',false],['x\u202ey',false]])assert.equal(valid(n),expected,n);
});
test('definitive finish busy permits cancellation, not a second score claim',async()=>{
 const x=setup();await start(x);x.replies.push({status:'busy'},{status:'busy'},{status:'busy'});
 assert.deepEqual(await x.t.finish(final()),{status:'busy',verification:'community-unverified',publicRankingUpdated:false});
 assert.equal(x.t.phase,'busy');assert.equal(await x.t.finish(final()),null);
 x.replies.push({status:'cancelled',publicRankingUpdated:false});assert.equal(await x.t.cancel(),true);
 assert.deepEqual(x.calls.map(c=>c.body.p_request.action),['start','finish','finish','finish','cancel']);
});
test('ambiguous cancellation after definitive finish busy retains receipt and permits bounded status recovery',async()=>{
 const {createSupabaseRankedRun}=await import('../js/ccg-c64/arena/client/arena-supabase-ranked-run.mjs');
 const x=setup(),phases=[];const run=createSupabaseRankedRun({enabled:true,gameKey:cross.gameKey,transport:x.t,coldBoot:()=>true,onStatus:s=>phases.push(s.phase)});
 x.replies.push(started(),{status:'busy'},{status:'busy'},{status:'busy'},()=>{throw Error('lost cancel reply')});
 assert(await run.start(consent));assert(run.recordFrame({index:0,mask:0,canonical:true,ready:true}));assert(run.afterFrame({index:0,ran:true}));
 assert.equal(await run.complete(final(),{frameIndex:0,terminalObserved:true}),null);assert.equal(run.phase,'submission-unknown');
 x.replies.push(result('started',false),{status:'cancelled',publicRankingUpdated:false});
 assert.equal((await run.checkStatus()).status,'cancelled');assert.equal(run.phase,'busy-cancelled');
 assert.deepEqual(x.calls.map(c=>c.body.p_request.action),['start','finish','finish','finish','cancel','status','cancel']);
});
test('ambiguous finish cannot be cancelled even after authoritative started status',async()=>{
 const x=setup();await start(x);x.replies.push(()=>{throw Error('network')});assert.equal(await x.t.finish(final()),null);
 x.replies.push(result('started',false));assert.equal(await x.t.status(),null);assert.equal(await x.t.cancel(),false);assert.equal(await x.t.finish(final()),null);assert.equal(x.calls.length,3);
});

test('ambiguous threshold rejection settles through receipt status without another finish',async()=>{for(const status of ['rejected','review-required']){const x=setup();await start(x);x.replies.push(()=>{throw Error('lost reply')});assert.equal(await x.t.finish(final()),null);x.replies.push(result(status,false));assert.deepEqual(await x.t.status(),{status:'rejected',verification:'community-unverified',publicRankingUpdated:false});assert.equal(x.t.phase,'rejected');assert.equal(await x.t.finish(final()),null);assert.equal(await x.t.status(),null);assert.equal(x.calls.length,3);}});

test('private best RPC uses member bearer and exact game-only request',async()=>{const x=setup();await start(x);await finish(x);const b={score:450,achievedAt:'2026-12-16T12:00:00Z'};x.replies.push(b);assert.deepEqual(await x.t.personalBest(),b);const c=x.calls.at(-1);assert.equal(c.url,SOURCE+'/rest/v1/rpc/ccg_arena_top5_personal_best');assert.deepEqual(c.body,{p_game_key:cross.gameKey});assert.ok(c.init.headers.Authorization.startsWith('Bearer '));x.replies.push({...b,member_id:id});assert.equal(await x.t.personalBest(),null);x.set(null);assert.equal(await x.t.personalBest(),null);assert.equal(x.t.phase,'closed');});

test('pre-play private best requires expected member before sending any request',async()=>{
 const x=setup(),other='44444444-4444-4444-8444-444444444444',best={score:450,achievedAt:'2026-12-16T12:00:00Z'};
 x.set(session(sid,other));x.replies.push(best);
 assert.equal(await x.t.personalBest({expectedMemberId:id}),null);
 assert.equal(x.calls.length,0);
 assert.deepEqual(await x.t.personalBest({expectedMemberId:other}),best);
 assert.equal(x.calls.length,1);
 assert.deepEqual(x.calls[0].body,{p_game_key:cross.gameKey});
 assert.equal(JSON.parse(Buffer.from(x.calls[0].init.headers.Authorization.split('.')[1],'base64url')).sub,other);
 x.set(null);assert.equal(await x.t.personalBest({expectedMemberId:other}),null);
 assert.equal(x.calls.length,1);
});

test('pilot transport requires exact eligible profile, member and session; normal boards remain anonymous',async()=>{
 const x=setup({profile:drop,pilotSession:{id,sid}});
 assert.equal(await x.t.pilotAdmitted(),false); // null RPC response, no entitlement
 x.replies.push(true);assert.equal(await x.t.pilotAdmitted(),true);
 x.replies.push([{displayName:'Pilot',score:280,achievedAt:new Date().toISOString()}]);
 assert.equal((await x.t.board())[0].score,280);
 assert.equal(x.calls.at(-1).init.headers.Authorization,'Bearer '+(await x.args.client.auth.getSession()).data.session.access_token);
 assert.equal(x.calls.at(-1).body.p_game_key,drop.gameKey);
 const before=x.calls.length;x.set(session(aid));
 assert.equal(await x.t.board(),null);assert.equal(x.t.phase,'closed');assert.equal(x.calls.length,before);
 assert.equal(createArenaSupabaseTransport({...x.args,profile:cross}),null);
 const normal=setup();assert.equal(await normal.t.pilotAdmitted(),false);assert.equal(normal.calls.length,0);
});
function pilotFixture({search='?arena-pilot=1',allowed=true,enabled=true,publicFlag=false,changeAfterCheck=false,initialAuthEvents=[],gameKey=drop.gameKey}={}){
 const x=setup({profile:drop});let listener=null,focus=null,tick=null,revoked=0,calls=0,closed=0,activeSession=session(),permit=allowed,selected=true,boardReply=null;
 const win={...x.args.win,location:{origin:SITE,pathname:'/emulator/c64/',search},CCG_ARENA_TOP5_ENABLED:enabled,CCG_ARENA_TOP5_DROPZONE_ENABLED:publicFlag,
  ccgSupabase:{getClient:async()=>{for(const [event,session] of initialAuthEvents)listener?.({detail:{event,session}});return {auth:{getSession:async()=>({data:{session:activeSession}})}};}},
  addEventListener:(n,fn)=>{if(n==='ccg:auth-changed')listener=fn;if(n==='focus')focus=fn;},
  removeEventListener:(n,fn)=>{if(n==='ccg:auth-changed'&&listener===fn)listener=null;if(n==='focus'&&focus===fn)focus=null;},
  setInterval:(fn,ms)=>{assert.equal(ms,30000);tick=fn;return 1;},clearInterval:n=>{assert.equal(n,1);tick=null;}};
 const makeTransport=args=>{calls++;assert.equal(args.pilotSession.id,id);assert.equal(args.pilotSession.sid,sid);assert.equal(args.profile.gameKey,gameKey);return {enabled:true,phase:'idle',pilotAdmitted:async()=>{if(changeAfterCheck)activeSession=session(aid);return permit;},board:async()=>await boardReply,close:()=>{closed++;}};};
 return {open:()=>openArenaHostedPilot({win,gameKey,makeTransport,isCurrent:()=>selected,onRevoked:()=>{revoked++;}}),fire:(event,session)=>listener?.({detail:{event,session}}),setPermit:v=>{permit=v;},setSelected:v=>{selected=v;},setBoard:v=>{boardReply=v;},focus:()=>focus?.(),tick:()=>tick?.(),timers:()=>({focus:Boolean(focus),interval:Boolean(tick)}),stats:()=>({calls,closed,revoked,listening:Boolean(listener)})};
}
test('pilot entry requires explicit URL and exact disabled game; rejects false or stale server entitlement',async()=>{
 for(const options of [{search:''},{search:'?arena-pilot=1&arena-pilot=1'},{enabled:false},{publicFlag:true},{gameKey:cross.gameKey}]){
  const x=pilotFixture(options);assert.equal(await x.open(),null);assert.equal(x.stats().calls,0);
 }
 for(const options of [{allowed:false},{changeAfterCheck:true}]){
  const x=pilotFixture(options);assert.equal(await x.open(),null);assert.deepEqual(x.stats(),{calls:1,closed:1,revoked:0,listening:false});
 }
});
test('admitted pilot stays bound to initial session and revokes all transports on auth change',async()=>{
 const x=pilotFixture(),gate=await x.open();assert.ok(gate?.active);
 assert.equal(x.stats().calls,1);
 const t=gate.makeTransport();assert.equal(t.enabled,true);
 x.fire('TOKEN_REFRESHED');assert.equal(gate.active,true);
 x.fire('SIGNED_OUT');assert.equal(gate.active,false);assert.equal(t.enabled,false);assert.equal(gate.makeTransport(),null);
 assert.deepEqual(x.stats(),{calls:2,closed:2,revoked:1,listening:false});
 gate.dispose();assert.equal(x.stats().closed,2);
});

test('pilot entitlement expiry revokes private transport exactly once and removes listeners',async()=>{
 const x=pilotFixture(),gate=await x.open();assert.deepEqual(x.timers(),{focus:true,interval:true});
 const t=gate.makeTransport();x.setPermit(false);assert.equal(await gate.recheck(),false);
 assert.equal(gate.active,false);assert.equal(t.enabled,false);
 t.close();gate.dispose();assert.deepEqual(x.stats(),{calls:3,closed:3,revoked:1,listening:false});
 assert.deepEqual(x.timers(),{focus:false,interval:false});
});
test('pilot ignores late private board response after logout or cabinet departure',async()=>{
 for(const cause of ['logout','departure']){
  const x=pilotFixture(),gate=await x.open(),t=gate.makeTransport();
  let resolve;x.setBoard(new Promise(r=>{resolve=r;}));const pending=t.board(5);
  if(cause==='logout')x.fire('SIGNED_OUT');else x.setSelected(false);
  resolve([{displayName:'Private Pilot',score:280}]);assert.equal(await pending,null);
  assert.equal(t.enabled,false);gate.dispose();assert.equal(x.stats().closed,2);
 }
});
test('pilot failed focus recheck revokes access without a second scheduled request',async()=>{
 const x=pilotFixture(),gate=await x.open();x.setPermit(false);
 assert.equal(await x.focus(),false);assert.equal(gate.active,false);assert.equal(x.tick(),undefined);
 assert.deepEqual(x.stats(),{calls:2,closed:2,revoked:1,listening:false});
});


test('pilot retains only the same authenticated sign-in and revokes every open handle on identity loss',async()=>{
 for(const changed of [session(aid),session(sid,aid),null,{user:{id},access_token:'bad'}]){
  const x=pilotFixture(),gate=await x.open(),t=gate.makeTransport();
  x.fire('SIGNED_IN',session());
  assert.equal(gate.active,true);assert.equal(t.enabled,true);
  x.fire('SIGNED_IN',changed);
  assert.equal(gate.active,false);assert.equal(t.enabled,false);assert.equal(x.stats().revoked,1);
 }
});

test('pilot token renewal preserves only the bound session and closes private handles on replacement',async()=>{
 for(const replacement of [session(aid),session(sid,aid),null,{user:{id},access_token:'invalid'}]){
  const x=pilotFixture(),gate=await x.open(),t=gate.makeTransport();
  x.fire('TOKEN_REFRESHED',session());
  assert.equal(t.enabled,true);assert.equal(gate.active,true);
  x.fire('TOKEN_REFRESHED',replacement);
  assert.equal(t.enabled,false);assert.equal(gate.active,false);
  assert.equal(x.stats().revoked,1);assert.equal(gate.makeTransport(),null);
 }
});

test('initial hydration for the already signed-in pilot is not a logout',async()=>{
 for(const event of ['INITIAL_SESSION','SIGNED_IN','TOKEN_REFRESHED']){
  const x=pilotFixture({initialAuthEvents:[[event,session()]]}),gate=await x.open();
  assert.ok(gate?.active,event);assert.equal(x.stats().calls,1);
  gate.dispose();
 }
});
test('pre-admission hydration never permits guest, session replacement or a logout',async()=>{
 for(const initialAuthEvents of [
  [['INITIAL_SESSION',null]], [['INITIAL_SESSION',session(aid)]],
  [['INITIAL_SESSION',session()],['SIGNED_IN',session(aid)]],
  [['INITIAL_SESSION',session()],['SIGNED_OUT',null]]
 ]){
  const x=pilotFixture({initialAuthEvents});assert.equal(await x.open(),null);
  assert.equal(x.stats().calls,0);assert.equal(x.stats().listening,false);
 }
});

test('ten ordered scores, including ranks six through ten, are retained',async()=>{
 const x=setup(),when=new Date().toISOString();
 const rows=Array.from({length:10},(_,i)=>({displayName:'Pilot '+(i+1),score:500-i*10,achievedAt:when}));
 x.replies.push(rows);assert.deepEqual(await x.t.board(),rows);assert.equal(x.calls[0].body.p_limit,10);
 x.replies.push(rows.slice(0,5));assert.deepEqual(await x.t.board(),rows.slice(0,5)); // old server still compatible
 x.replies.push([...rows.slice(0,9),{...rows[9],member_id:id}]);assert.equal(await x.t.board(),null);
});

// Actual transport + scoped pilot (only the server replies are mocked).
async function actualPilot(profile=drop){
 let authListener=null,selected=true;
 const x=setup({profile});
 const win={...x.args.win,location:{origin:SITE,pathname:'/emulator/c64/',search:'?arena-pilot=1'},
  CCG_ARENA_TOP5_ENABLED:true,CCG_ARENA_TOP5_DROPZONE_ENABLED:false,CCG_ARENA_TOP5_PARADROID_ENABLED:false,
  ccgSupabase:{getClient:async()=>x.args.client},
  addEventListener(n,fn){if(n==='ccg:auth-changed')authListener=fn;},
  removeEventListener(n,fn){if(n==='ccg:auth-changed'&&authListener===fn)authListener=null;},
  setInterval(){return 1;},clearInterval(){}};
 x.replies.push(true);
 const gate=await openArenaHostedPilot({win,gameKey:profile.gameKey,fetchImpl:x.args.fetchImpl,isCurrent:()=>selected});
 assert(gate?.active);
 return {...x,gate,t:gate.makeTransport(),change(event,next){x.set(next);authListener?.({detail:{event,session:next}});},depart(){selected=false;gate.dispose({cancelUnfinished:true});},logout(){x.set(null);authListener?.({detail:{event:'SIGNED_OUT'}});},actions:()=>x.calls.map(c=>c.body.p_request?.action??'admission'),listening:()=>Boolean(authListener)};
}
const flush=()=>new Promise(r=>setImmediate(r));
test('orderly private cabinet switch cancels a known unfinished start exactly once',async()=>{
 const x=await actualPilot();x.replies.push(started());assert.equal((await x.t.start(consent)).status,'started');
 x.replies.push({status:'cancelled',publicRankingUpdated:false});x.depart();x.t.close();await flush();
 assert.deepEqual(x.actions(),['admission','start','cancel']);assert.equal(x.gate.active,false);
 assert.equal(x.listening(),false);assert.equal(await x.t.start(consent),null);
});
test('late start acknowledgement after a cabinet switch is never returned to UI and is cancelled',async()=>{
 const x=await actualPilot();let release;
 x.replies.push(()=>new Promise(r=>{release=r;}),{status:'cancelled',publicRankingUpdated:false});
 const pending=x.t.start(consent);await flush();x.depart();x.t.close();
 release(json(started()));assert.equal(await pending,null);await flush();
 assert.deepEqual(x.actions(),['admission','start','cancel']);assert.equal(x.listening(),false);
});
test('logout during orderly teardown closes late receipt without cancellation',async()=>{
 const x=await actualPilot();let release;
 x.replies.push(()=>new Promise(r=>{release=r;}));
 const pending=x.t.start(consent);await flush();x.depart();x.logout();
 release(json(started()));assert.equal(await pending,null);await flush();
 assert.deepEqual(x.actions(),['admission','start']);assert.equal(x.listening(),false);
});
test('orderly teardown never cancels an ambiguous submitted score',async()=>{
 const x=await actualPilot();x.replies.push(started(),()=>{throw Error('lost finish response')});
 assert.equal((await x.t.start(consent)).status,'started');assert.equal(await x.t.finish(final(drop)),null);
 assert.equal(x.t.phase,'unknown');x.depart();await flush();
 assert.deepEqual(x.actions(),['admission','start','finish']);assert.equal(x.listening(),false);
});
test('orderly teardown allows existing nonce cancellation to complete once',async()=>{
 const x=await actualPilot();x.replies.push(started());assert.equal((await x.t.start(consent)).status,'started');
 let release;x.replies.push(()=>new Promise(r=>{release=r;}));
 const pending=x.t.cancel();await flush();x.depart();x.t.close();
 release(json({status:'cancelled',publicRankingUpdated:false}));await pending;await flush();
 assert.deepEqual(x.actions(),['admission','start','cancel']);assert.equal(x.listening(),false);
});

test('bounded rate-limit reply is a definitive start refusal with no receipt or retry',async()=>{
 const good={status:'rate-limited',retryAfterSeconds:301,publicRankingUpdated:false};
 const x=setup();x.replies.push(good,started());assert.deepEqual(await x.t.start(consent),good);
 assert.equal(x.t.phase,'unavailable');assert.equal(await x.t.start(consent),null);assert.equal(await x.t.cancel(),false);assert.equal(await x.t.finish(final()),null);assert.equal(x.calls.length,1);
 for(const reply of [{...good,retryAfterSeconds:0},{...good,retryAfterSeconds:3601},{...good,retryAfterSeconds:1.1},{...good,retryAfterSeconds:'5'},{...good,attemptId:aid},{...good,publicRankingUpdated:true}]){
  const y=setup();y.replies.push(reply,started());assert.equal(await y.t.start(consent),null);assert.equal(y.calls.length,1);
 }
});

for(const outcome of ['recorded','not-ranked']){
 for(const first of ['board','personalBest']){
  for(const close of [false,true]){
   test(outcome+' concurrent reads, '+first+' first, '+(close?'teardown':'success'),async()=>{
    const x=setup();
    await start(x);
    await finish(x,outcome);
    let release;
    const gate=new Promise(resolve=>{release=resolve;});
    const best={score:930,achievedAt:'2026-12-26T10:00:00Z'};
    const second=first==='board'?'personalBest':'board';
    for(const key of [first,second])x.replies.push(async()=>{await gate;return json(key==='board'?[]:best);});
    const a=x.t[first]();
    await new Promise(resolve=>setImmediate(resolve));
    const b=x.t[second]();
    await new Promise(resolve=>setImmediate(resolve));
    const reads=x.calls.slice(2);
    try{
     assert.equal(reads.length,2);
     assert.notEqual(reads[0].init.signal,reads[1].init.signal);
     assert.equal(reads.find(c=>c.url.endsWith('_board')).init.headers.Authorization,'Bearer '+x.args.win.CCG_SUPABASE_ANON_KEY);
     assert.equal(reads.find(c=>c.url.endsWith('_personal_best')).init.headers.Authorization,'Bearer '+(await x.args.client.auth.getSession()).data.session.access_token);
     assert.equal(await x.t.board(),null);
     assert.equal(await x.t.personalBest(),null);
     assert.equal(await x.t.finish(final()),null);
     assert.equal(x.calls.length,4);
     if(close)x.t.close();
     assert(reads.every(c=>c.init.signal.aborted===close));
    }finally{release();}
    assert.deepEqual(await Promise.all([a,b]),[first,second].map(key=>close?null:key==='board'?[]:best));
    x.t.close();
   });
  }
 }
}

// Injected responses deliberately ignore abort so a late completion really reaches the transport.
for(const gameKey of ['c64-dropzone','c64-paradroid']){
 const profile=arenaScoreProfile(gameKey);
 const secondId='44444444-4444-4444-8444-444444444444';
 const nextReceipt={attemptId:secondId,nonce:'b'.repeat(64)};
 const best=score=>({score,achievedAt:'2026-12-26T10:00:00Z'});
 const row=score=>[{displayName:'Pilot',...best(score)}];
 async function settle(x,score,outcome,receipt){
  x.replies.push({...started(),...receipt},{...result(outcome),attemptId:receipt.attemptId});
  assert.equal((await x.t.start(consent)).status,'started');
  const candidate={...final(profile),score};
  assert.equal((await x.t.finish(candidate)).status,outcome);
  assert.equal(await x.t.finish(candidate),null);
  const request=x.calls.at(-1).body.p_request;
  assert.equal(request.attemptId,receipt.attemptId);
  assert.equal(request.nonce,receipt.nonce);
  assert.equal(request.diagnostic.kind,profile.finalKind);
  assert.equal(request.score,score);
 }
 async function holdReads(x,first){
  let release;
  const wait=new Promise(resolve=>{release=resolve;});
  const keys=first==='board'?['board','personalBest']:['personalBest','board'];
  const values=keys.map(key=>key==='board'?row(175):best(175));
  const pending=[];
  for(const [index,key] of keys.entries()){
   x.replies.push(async()=>{await wait;return json(values[index]);});
   pending.push(x.t[key]());
   await flush();
  }
  const reads=x.calls.slice(3);
  assert.equal(reads.length,2);
  assert.notEqual(reads[0].init.signal,reads[1].init.signal);
  const token=(await x.args.client.auth.getSession()).data.session.access_token;
  for(const read of reads){
   assert.equal(read.init.headers.Authorization,'Bearer '+token);
   assert.equal(read.body.p_game_key,gameKey);
  }
  assert.equal(await x.t.board(),null);
  assert.equal(await x.t.personalBest(),null);
  assert.equal(x.calls.length,5);
  return {release,values,reads,pending:Promise.all(pending)};
 }
 for(const outcome of ['recorded','not-ranked'])for(const first of ['board','personalBest']){
  for(const event of ['SIGNED_IN','TOKEN_REFRESHED']){
   for(const [label,next,keep] of [['same session',session(),true],['new session',session(aid),false],['different account',session(sid,aid),false],['missing session',null,false]]){
    test([gameKey,'pending refresh',outcome,first,event,label].join(' '),async t=>{
     const x=await actualPilot(profile);
     t.after(()=>x.depart());
     await settle(x,175,outcome,{attemptId:aid,nonce});
     const pair=await holdReads(x,first);
     try{
      x.change(event,next);
      assert.equal(x.gate.active,keep);
      assert(pair.reads.every(r=>r.init.signal.aborted===!keep));
     }finally{pair.release();}
     assert.deepEqual(await pair.pending,keep?pair.values:[null,null]);
     assert.equal(x.calls.length,5);
    });
   }
  }
  for(const timing of ['before','after']){
   test([gameKey,'old replies settle',timing,'replacement refresh',first,outcome].join(' '),async t=>{
    const x=await actualPilot(profile);
    t.after(()=>x.depart());
    await settle(x,175,outcome,{attemptId:aid,nonce});
    const pair=await holdReads(x,first);
    t.after(pair.release);
    x.t.close();
    assert(pair.reads.every(r=>r.init.signal.aborted));
    x.t=x.gate.makeTransport();
    await settle(x,420,'recorded',nextReceipt);
    const drain=async()=>{pair.release();assert.deepEqual(await pair.pending,[null,null]);};
    if(timing==='before')await drain();
    x.replies.push(row(420),best(420));
    assert.deepEqual(await x.t.board(),row(420));
    assert.deepEqual(await x.t.personalBest({expectedMemberId:id}),best(420));
    if(timing==='after')await drain();
    assert.equal(x.calls.length,9);
    assert.equal(x.actions().filter(a=>a==='finish').length,2);
   });
  }
 }
 test(gameKey+' prior finish cannot settle a new receipt or cause resubmission',async t=>{
  const x=await actualPilot(profile);
  t.after(()=>x.depart());
  await settle(x,175,'recorded',{attemptId:aid,nonce});
  x.t.close();
  x.t=x.gate.makeTransport();
  x.replies.push({...started(),...nextReceipt},result('recorded'));
  assert.equal((await x.t.start(consent)).status,'started');
  assert.equal(await x.t.finish(final(profile)),null);
  assert.equal(x.t.phase,'unknown');
  assert.equal(await x.t.finish(final(profile)),null);
  assert.equal(await x.t.cancel(),false);
  x.replies.push({...result('recorded',false),attemptId:secondId});
  assert.equal((await x.t.status()).status,'recorded');
  assert.deepEqual(x.calls.at(-1).body.p_request,{action:'status',...nextReceipt});
  assert.deepEqual(x.actions(),['admission','start','finish','start','finish','status']);
 });
}

function stallRead(x){
 return ()=>new Promise((_,reject)=>{
  const {signal}=x.calls.at(-1).init;
  signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
 });
}
for(const gameKey of ['c64-dropzone','c64-paradroid']){
 const profile=arenaScoreProfile(gameKey);
 const best={score:930,achievedAt:'2026-12-28T12:00:00Z'};
 const rows=[{displayName:'Pilot',...best}];
 const options={profile,paradroidAdmission:gameKey==='c64-paradroid'};
 async function accepted(x,outcome='recorded'){
  await start(x);x.replies.push(result(outcome));
  assert.equal((await x.t.finish(final(profile))).status,outcome);
 }
 for(const kind of ['board','personalBest','both']){
  test(gameKey+' settled timeout / '+kind,async t=>{
   t.mock.timers.enable({apis:['setTimeout']});
   const x=setup(options);t.after(()=>x.t.close());
   await accepted(x,kind==='personalBest'?'not-ranked':'recorded');
   x.replies.push(kind==='personalBest'?rows:stallRead(x),kind==='board'?best:stallRead(x));
   const board=x.t.board(),personal=x.t.personalBest();await flush();
   assert.equal(x.calls.length,4);
   if(kind!=='personalBest')x.replies.push(rows);
   if(kind!=='board')x.replies.push(best);
   t.mock.timers.tick(9999);await flush();assert.equal(x.calls.length,4);
   t.mock.timers.tick(1);await flush();
   assert.deepEqual(await Promise.all([board,personal]),[rows,best]);
   assert.equal(x.calls.length,kind==='both'?6:5);
   assert.deepEqual(x.calls.map(c=>c.body.p_request?.action).filter(Boolean),['start','finish']);
   for(const r of x.calls.slice(4)){
    const original=x.calls.slice(2,4).find(c=>c.url===r.url);
    assert.deepEqual(r.body,original.body);
    assert.equal(r.init.headers.Authorization,original.init.headers.Authorization);
    assert(original.init.signal.aborted);assert(!r.init.signal.aborted);
   }
  });
 }
 for(const reason of ['teardown','another session','consent withdrawn','second timeout','malformed','network error']){
  test(gameKey+' settled timeout guard / '+reason,async t=>{
   t.mock.timers.enable({apis:['setTimeout']});
   let consent=true;
   const x=setup({...options,consentCurrent:()=>consent});t.after(()=>x.t.close());
   await accepted(x);
   const failure=reason==='malformed'?{score:930}:reason==='network error'?()=>Promise.reject(Error('offline')):stallRead(x);
   x.replies.push(failure,reason==='second timeout'?stallRead(x):best);
   const read=x.t.personalBest();await flush();
   if(reason==='teardown')x.t.close();
   if(reason==='another session')x.set(session(aid));
   if(reason==='consent withdrawn')consent=false;
   t.mock.timers.tick(10000);await flush();
   t.mock.timers.tick(10000);await flush();
   assert.equal(await read,null);
   assert.equal(x.calls.length,reason==='second timeout'?4:3);
  });
 }
 test(gameKey+' settled timeout guard / ambiguous finish',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const x=setup(options);t.after(()=>x.t.close());
  await start(x);x.replies.push(stallRead(x),result());
  const pending=x.t.finish(final(profile));await flush();t.mock.timers.tick(10000);
  assert.equal(await pending,null);assert.equal(x.t.phase,'unknown');
  assert.deepEqual(x.calls.map(c=>c.body.p_request.action),['start','finish']);
 });
}

for(const gameKey of ['c64-dropzone','c64-paradroid']){
 const profile=arenaScoreProfile(gameKey);
 for(const guard of ['session','view','consent during auth','lost view after dispatch']){
  test(gameKey+' settled timeout / board recovery checks '+guard,async t=>{
   t.mock.timers.enable({apis:['setTimeout']});
   let active=true,enabled=true;
   const x=setup({profile,paradroidAdmission:true,refreshCurrent:()=>active,consentCurrent:()=>enabled});
   t.after(()=>x.t.close());
   await start(x);x.replies.push(result());
   assert.equal((await x.t.finish(final(profile))).status,'recorded');
   const wait=Promise.withResolvers();
   x.replies.push(stallRead(x),()=>wait.promise);
   const pending=x.t.board();await flush();
   if(guard==='session')x.set(session(aid));
   if(guard==='view')active=false;
   if(guard==='consent during auth')x.args.client.auth.getSession=async()=>{
    enabled=false;return {data:{session:session()}};
   };
   t.mock.timers.tick(10000);await flush();
   active=false;wait.resolve(json([]));
   assert.equal(await pending,null);
   assert.equal(x.calls.length,guard==='lost view after dispatch'?4:3);
  });
 }
 test(gameKey+' settled timeout / scoped read remains bound to original session',async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const x=await actualPilot(profile);t.after(()=>x.depart());
  await start(x);x.replies.push(result());
  assert.equal((await x.t.finish(final(profile))).status,'recorded');
  x.replies.push(stallRead(x),[]);
  const pending=x.t.board();await flush();
  t.mock.timers.tick(10000);
  assert.deepEqual(await pending,[]);
  assert.equal(x.calls.length,5);
  const token=(await x.args.client.auth.getSession()).data.session.access_token;
  assert(x.calls.slice(3).every(c=>c.init.headers.Authorization==='Bearer '+token));
 });
}
for(const mode of ['guest board','opening best','Crossfire settlement']){
 test('settled timeout excludes '+mode,async t=>{
  t.mock.timers.enable({apis:['setTimeout']});
  const x=setup({profile:mode==='Crossfire settlement'?cross:drop});t.after(()=>x.t.close());
  if(mode==='Crossfire settlement'){await start(x);await finish(x);}
  if(mode==='guest board')x.set(null);
  const before=x.calls.length;
  x.replies.push(stallRead(x),[]);
  const pending=mode==='opening best'?x.t.personalBest():x.t.board();
  await flush();t.mock.timers.tick(10000);
  assert.equal(await pending,null);assert.equal(x.calls.length,before+1);
 });
}

for(const gameKey of ['c64-dropzone','c64-paradroid']){
 test(gameKey+' switch during private result authentication stops dispatch',async t=>{
  const profile=arenaScoreProfile(gameKey);
  let current=true;
  const x=setup({profile,paradroidAdmission:true,refreshCurrent:()=>current});
  t.after(()=>x.t.close());
  await start(x);x.replies.push(result());
  assert.equal((await x.t.finish(final(profile))).status,'recorded');
  const getSession=x.args.client.auth.getSession;
  x.args.client.auth.getSession=async()=>{
   const answer=await getSession();current=false;return answer;
  };
  x.replies.push({score:260,achievedAt:'2026-12-28T00:00:00Z'});
  assert.equal(await x.t.personalBest(),null);
  assert.equal(current,false);
  assert.deepEqual(x.calls.map(c=>c.body.p_request?.action),['start','finish']);
  assert.equal(x.t.phase,'recorded');
 });
}

for(const gameKey of ['c64-dropzone','c64-paradroid','c64-crossfire-sierra-online']){
 const profile=arenaScoreProfile(gameKey);
 for(const mode of ['client','session','closed','just in time']){
  test(gameKey+' auth deadline / start / '+mode,async t=>{
   t.mock.timers.enable({apis:['setTimeout']});
   const client=Promise.withResolvers(),lookup=Promise.withResolvers();
   let lookups=0,settled=false;
   const shared={auth:{getSession(){lookups++;return lookup.promise;}}};
   const x=setup({profile,paradroidAdmission:true,client:null});
   x.args.win.ccgSupabase={getClient:()=>client.promise};
   t.after(()=>x.t.close());
   x.replies.push(started());
   const pending=x.t.start(consent).then(value=>{settled=true;return value;});
   t.mock.timers.tick(9000);
   if(mode!=='client')client.resolve(shared);
   await flush();
   assert.equal(lookups,mode==='client'?0:1);
   t.mock.timers.tick(999);await flush();
   assert.equal(settled,false);assert.equal(x.calls.length,0);
   if(mode==='just in time'){
    lookup.resolve({data:{session:session()}});
    assert.equal((await pending).status,'started');
    assert.equal(x.calls.length,1);return;
   }
   if(mode==='closed')x.t.close();else t.mock.timers.tick(1);
   await flush();
   const finishedBeforeLateReply=settled;
   client.resolve(shared);
   if(mode==='closed')lookup.reject(Error('late session failure'));
   else lookup.resolve({data:{session:session()}});
   await flush();
   assert.equal(finishedBeforeLateReply,true,'must finish without the auth reply');
   assert.equal(await pending,null);
   assert.equal(lookups,mode==='client'?0:1);
   assert.equal(x.t.phase,mode==='closed'?'closed':'unavailable');
   assert.equal(x.calls.length,0);
  });
 }
 if(gameKey===cross.gameKey)continue;
 for(const mode of ['finish','personal best']){
  test(gameKey+' auth deadline / '+mode+' cannot dispatch late or replay',async t=>{
   t.mock.timers.enable({apis:['setTimeout']});
   const x=setup({profile,paradroidAdmission:true});
   t.after(()=>x.t.close());
   await start(x);
   if(mode==='personal best'){
    x.replies.push(result());
    assert.equal((await x.t.finish(final(profile))).status,'recorded');
   }
   const read=x.args.client.auth.getSession,gate=Promise.withResolvers();
   let lookups=0;
   x.args.client.auth.getSession=()=>{lookups++;return gate.promise;};
   const pending=mode==='finish'?x.t.finish(final(profile)):x.t.personalBest();
   t.mock.timers.tick(10000);await flush();
   assert.equal(await Promise.race([pending,'pending']),null);
   gate.resolve(await read());await flush();
   assert.equal(lookups,1);
   x.args.client.auth.getSession=read;
   if(mode==='finish'){
    assert.equal(x.t.phase,'unknown');
    assert.equal(await x.t.finish(final(profile)),null);
    assert.equal(await x.t.cancel(),false);
    x.replies.push(result('started',false));
    await x.t.status();
    assert.deepEqual(x.calls.map(c=>c.body.p_request.action),['start','status']);
   }else{
    assert.equal(x.t.phase,'recorded');
    assert.equal(x.calls.length,2);
    x.replies.push({score:260,achievedAt:'2026-12-28T00:00:00Z'});
    assert.equal((await x.t.personalBest()).score,260);
   }
  });
 }
}

for(const gameKey of ['c64-dropzone','c64-paradroid']){
 for(const point of ['finish','status','zero','lost reply']){
  test(gameKey+' receipt recovery / '+point+' / only a permanently closed transport ends the wait early',async t=>{
   const {createSupabaseRankedRun}=await import('../js/ccg-c64/arena/client/arena-supabase-ranked-run.mjs');
   const profile=arenaScoreProfile(gameKey);
   const x=setup({profile,paradroidAdmission:true});
   const timers=new Set(),events=[];
   const run=createSupabaseRankedRun({enabled:true,gameKey,transport:x.t,dropzoneAdmission:true,
    paradroidAdmission:true,autoRecover:true,prepareStart:()=>true,onStatus:s=>events.push(s),
    schedule:fn=>{timers.add(fn);return fn;},unschedule:fn=>timers.delete(fn)});
   t.after(()=>run.close());
   x.replies.push(started());
   assert.equal(await run.start(consent),true);
   assert.equal(run.recordFrame({index:0,mask:0,canonical:true,ready:true}),true);
   assert.equal(run.afterFrame({index:0,ran:true}),true);
   const end={frameIndex:0,terminalObserved:true,stableFrames:25};
   if(point==='zero'||point==='finish')x.set(null);
   else x.replies.push(()=>{throw Error('reply lost');});
   if(point==='zero')await run.completeZero(end);
   else await run.complete(final(profile),end);
   if(point==='status'||point==='lost reply'){
    assert.equal(run.phase,'submission-unknown');
    assert.equal(timers.size,1);
    if(point==='status')x.set(session(aid));
    else x.replies.push(result('recorded',false),[],{score:260,achievedAt:'2026-12-30T00:00:00Z'});
    await run.checkStatus();
   }
   if(point==='lost reply'){
    assert.equal(run.phase,'recorded');
    assert.deepEqual(x.calls.flatMap(c=>c.body.p_request?[c.body.p_request.action]:[]),['start','finish','status']);
   }else{
    assert.equal(x.t.phase,'closed');
    assert.equal(run.phase,'status-window-ended');
    assert.equal(events.at(-1).localScore,point==='zero'?0:260);
    assert.equal(run.resultDiagnostic.receiptStatus,'submission-unknown');
    x.set(session());
    assert.equal(await run.checkStatus(),null);
    assert.deepEqual(x.calls.map(c=>c.body.p_request.action),point==='status'?['start','finish']:['start']);
   }
   assert.equal(timers.size,0);
  });
 }
}
