import test from 'node:test';
import {createArenaParticipation} from '../js/ccg-c64/arena/client/arena-participation.mjs';
const runChecks=async(create)=>{
 const checks=[];const assert=(v,m)=>{if(!v)throw Error(m);checks.push(m);};
 const storage=new Map(),events=new Map();let id="a",profile={id:"a",display_name:"Alice"},invalidations=0;
 const client={auth:{getSession:async()=>({data:{session:id?{user:{id}}:null}})}};
 const win={ccgSupabase:{getClient:async()=>client},ccgCommunityAuth:{getProfile:()=>profile},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},addEventListener:(k,f)=>events.set(k,f),removeEventListener:(k,f)=>{if(events.get(k)===f)events.delete(k);}};
 const make=()=>create({win,onInvalidate:()=>invalidations++});
 let p=make();await p.refresh();assert(p.getState().mode==="local","no default public consent");
 assert(p.setEnabled(true)&&p.getState().mode==="ranked","explicit opt in");
 p.dispose();p=make();await p.refresh();assert(p.getState().mode==="ranked","preference survives remount");
 id="b";profile={id:"b",display_name:"Bob"};await p.refresh();assert(p.getState().mode==="local"&&p.getState().displayName==="Bob","account scoped preference");
 profile={id:"a",display_name:"Alice"};await p.refresh();assert(p.getState().mode==="checking","stale profile rejected");
 id="a";await p.refresh();assert(p.getState().mode==="ranked","original member preference recovered");
 assert(p.setEnabled(false)&&p.getState().mode==="local","opt out immediate");
 await p.refresh();assert(p.getState().consent===false,"opt out persisted");
 id=null;await p.refresh();assert(p.getState().mode==="guest","guest local play");
 assert(!p.setEnabled(true),"guest cannot opt in");
 assert(invalidations>=4,"identity changes invalidate");
 p.dispose();assert(events.size===0,"listeners removed");
 return checks;
};
test('account-bound participation preference',async()=>{await runChecks(createArenaParticipation);});

import assert from 'node:assert/strict';
for(const change of ['none','opt out','storage event','other member event','sign out','switch member','rename']){
 test('transient session lookup hides consent and handles '+change,async t=>{
  const key='ccg.arena.participation.v1.a';
  const preferences=new Map([[key,'yes']]);
  let id='a',name='Alpha',unavailable=false,invalidated=0;
  const win=Object.assign(new EventTarget(),{
   localStorage:{getItem:k=>preferences.get(k)},
   ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>unavailable?
    {error:new Error('temporary lookup failure')}:{data:{session:id?{user:{id}}:null}}}})},
   ccgCommunityAuth:{getProfileReady:async()=>({id,display_name:name})}
  });
  const p=createArenaParticipation({win,onInvalidate:()=>invalidated++});
  t.after(()=>p.dispose());
  await p.refresh();assert.equal(p.getState().mode,'ranked');
  unavailable=true;
  assert.equal(await p.refresh(),false);
  assert.deepEqual(p.getState(),{mode:'checking'});
  assert.equal(p.setEnabled(true),false);
  assert.equal(invalidated,0);
  if(change==='storage event'||change==='opt out')preferences.delete(key);
  if(change.endsWith('event')){
   const own=change==='storage event';
   win.dispatchEvent(Object.assign(new Event('storage'),{key:own?key:'ccg.arena.participation.v1.b'}));
   assert.equal(invalidated,Number(own));
  }
  if(change==='sign out')id=null;
  if(change==='switch member'){id='b';name='Bravo';}
  if(change==='rename')name='Updated';
  unavailable=false;
  await p.refresh();
  const state=p.getState();
  assert.equal(invalidated,Number(!['none','other member event'].includes(change)));
  assert.equal(state.mode,id===null?'guest':preferences.has(key)&&id==='a'?'ranked':'local');
  if(id)assert.equal(state.displayName,name);
  else assert.deepEqual(state,{mode:'guest'});
 });
}

import {arenaScoreProfile} from '../js/ccg-c64/arena/client/arena-score-profiles.mjs';
for(const change of ['same session','opt out','opt out and back in','rename','dispose']){
 test('only unchanged participation allows a pending start retry after busy / '+change,async t=>{
  const id='11111111-1111-4111-8111-111111111111',sid='22222222-2222-4222-8222-222222222222';
  const source='https://lcslgxpgmttaexsorxik.supabase.co';
  const claims={sub:id,session_id:sid,role:'authenticated',aud:'authenticated',iss:source+'/auth/v1',exp:Math.floor(Date.now()/1000)+600};
  const session={user:{id},access_token:'e30.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.fixture'};
  let name='Fixture Player',preference='yes';
  const win=Object.assign(new EventTarget(),{
   location:{origin:'https://www.cheekycommodoregamer.co.uk'},
   CCG_SUPABASE_URL:source,CCG_SUPABASE_ANON_KEY:'sb_publishable_fixture',
   localStorage:{getItem:()=>preference,setItem:(_,v)=>{preference=v;}},
   ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session}})}})},
   ccgCommunityAuth:{getProfile:()=>({id,display_name:name})}
  });
  const p=createArenaParticipation({win});
  t.after(()=>p.dispose());assert(await p.refresh());
  const seen=[];
  const options={enabled:true,win,profile:arenaScoreProfile('c64-crossfire-sierra-online'),fetchImpl:async(_,init)=>{
   seen.push(JSON.parse(init.body).p_request.action);
   if(seen.length===1){
    if(change==='opt out')preference='no';
    if(change==='opt out and back in'){p.setEnabled(false);p.setEnabled(true);}
    if(change==='rename')name='New Name';
    if(change==='dispose')p.dispose();
    if(change==='rename'||change==='same session')await p.refresh();
    return Response.json({status:'busy'});
   }
   return Response.json({status:'rejected'});
  }};
  const transport=p.makeTransport(options);
  t.after(()=>transport.close());
  assert.equal(await transport.start({publishName:'Other Name',consent:true}),null);
  assert.deepEqual(seen,[]);
  const result=await transport.start({publishName:name,consent:true});
  assert.equal(result,null);
  assert.deepEqual(seen,change==='same session'?['start','start']:['start']);
  assert(!JSON.stringify(p.getState()).includes(sid));
 });
}

const flushRetry=()=>new Promise(resolve=>setImmediate(resolve));
for(const stalled of ['client','session','profile','confirmation']){
 test('membership retry / replaces stalled '+stalled+' only after ten seconds',async t=>{
  t.mock.timers.enable({apis:['Date'],now:100000});
  const wait=Promise.withResolvers();
  let clients=0,sessions=0,profiles=0;
  const answer={data:{session:{user:{id:'a'}}}},profile={id:'a',display_name:'Fixture'};
  const client={auth:{getSession:async()=>{
   sessions++;
   if(stalled==='session'&&sessions===1||stalled==='confirmation'&&sessions===2)return wait.promise;
   return answer;
  }}};
  const win={ccgSupabase:{getClient:async()=>++clients===1&&stalled==='client'?wait.promise:client},
   ccgCommunityAuth:{getProfileReady:async()=>++profiles===1&&stalled==='profile'?wait.promise:profile},
   localStorage:{getItem:()=>'yes'}};
  const p=createArenaParticipation({win});
  t.after(()=>p.dispose());
  const first=p.refresh();await flushRetry();
  t.mock.timers.tick(9999);p.retryMembership();await flushRetry();
  assert.equal(clients,1);assert.equal(p.getState().mode,'checking');
  t.mock.timers.tick(1);p.retryMembership();p.retryMembership();await flushRetry();
  assert.equal(clients,2);assert.equal(p.getState().mode,'ranked');
  const counts=[clients,sessions,profiles];
  wait.resolve(stalled==='client'?client:stalled==='profile'?profile:{data:{session:null}});
  assert.equal(await first,false);
  p.retryMembership();await flushRetry();
  assert.deepEqual([clients,sessions,profiles],counts);
  assert.equal(p.getState().mode,'ranked');
 });
}
test('membership retry / throttle errors and discard a late reply after sign-out',async t=>{
 t.mock.timers.enable({apis:['Date'],now:100000});
 let reads=0;
 const wait=Promise.withResolvers();
 const win=Object.assign(new EventTarget(),{ccgSupabase:{getClient:async()=>({auth:{
  getSession:async()=>++reads===1?{error:Error('offline')}:reads===2?wait.promise:{data:{session:null}}
 }})}});
 const p=createArenaParticipation({win});t.after(()=>p.dispose());
 p.retryMembership();await flushRetry();
 p.retryMembership();await flushRetry();assert.equal(reads,1);
 t.mock.timers.tick(1000);p.retryMembership();await flushRetry();assert.equal(reads,2);
 win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_OUT'}}));
 await flushRetry();assert.equal(p.getState().mode,'guest');
 wait.resolve({data:{session:{user:{id:'a'}}}});await flushRetry();
 assert.equal(p.getState().mode,'guest');
 p.dispose();t.mock.timers.tick(10000);p.retryMembership();await flushRetry();assert.equal(reads,3);
});

test('standalone emulator uses the existing member session and only the current display name',async t=>{
 const source='https://lcslgxpgmttaexsorxik.supabase.co';
 const id='11111111-1111-4111-8111-111111111111';
 let sid='22222222-2222-4222-8222-222222222222',signed=true;
 function session(){
  const v={sub:id,session_id:sid,role:'authenticated',aud:'authenticated',iss:source+'/auth/v1',exp:Math.floor(Date.now()/1000)+600};
  return signed?{user:{id},access_token:'e30.'+Buffer.from(JSON.stringify(v)).toString('base64url')+'.fixture'}:null;
 }
 let row={id,display_name:'Test Member'},error=null,rotate=false;
 const calls=[],store=new Map();
 const client={auth:{getSession:async()=>({data:{session:session()}})},from(table){
  return {select:cols=>({eq:(key,uid)=>({maybeSingle:async()=>{
   calls.push([table,cols,key,uid]);
   if(rotate)sid='33333333-3333-4333-8333-333333333333';
   return {data:row,error};
  }})})};
 }};
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},CCG_SUPABASE_URL:source,
  ccgSupabase:{getClient:async()=>client},localStorage:{getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)}};
 const p=createArenaParticipation({win});t.after(()=>p.dispose());
 await p.refresh();
 assert.deepEqual(calls,[['profiles','id,display_name','id',id]]);
 assert.equal(p.getState().mode,'local');assert.equal(p.getState().displayName,'Test Member');
 assert.equal(store.size,0);assert.equal(p.setEnabled(true),true);
 await p.refresh();assert.equal(p.getState().mode,'ranked');
 rotate=true;await p.refresh();assert.equal(p.getState().mode,'checking');
 rotate=false;error={message:'unavailable'};await p.refresh();assert.equal(p.getState().mode,'checking');
 error=null;row={id:'other',display_name:'Another'};await p.refresh();assert.equal(p.getState().mode,'checking');
 row=null;await p.refresh();assert.equal(p.getState().mode,'checking');
 const count=calls.length;
 win.ccgCommunityAuth={getProfile:()=>null};await p.refresh();assert.equal(p.getState().mode,'checking');
 delete win.ccgCommunityAuth;win.location.origin='https://example.invalid';
 await p.refresh();assert.equal(p.getState().mode,'checking');
 win.location.origin='https://www.cheekycommodoregamer.co.uk';signed=false;
 await p.refresh();assert.equal(p.getState().mode,'guest');assert.equal(calls.length,count);
});
