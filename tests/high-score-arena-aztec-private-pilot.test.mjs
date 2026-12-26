// Staged private Aztec admission only. Real transport and gate, inert network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaSupabaseTransport,openArenaHostedPilot} from '../js/ccg-c64/arena/client/arena-supabase-transport.mjs';
import {ARENA_SCORE_PROFILES} from '../js/ccg-c64/arena/client/arena-score-profiles.mjs';
const gameKey='c64-aztec-challenge',profile=ARENA_SCORE_PROFILES[gameKey];
const SITE='https://www.cheekycommodoregamer.co.uk',SOURCE='https://lcslgxpgmttaexsorxik.supabase.co';
const id='11111111-1111-4111-8111-111111111111',sid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
function makeFixture(){
 const token='e30.'+Buffer.from(JSON.stringify({sub:id,session_id:sid,role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fake';
 let session={user:{id},access_token:token},allowed=true,revoked=0,checks=0;const calls=[];
 const win=Object.assign(new EventTarget(),{
  location:{origin:SITE,pathname:'/emulator/c64/',search:'?arena-pilot=1'},
  CCG_SUPABASE_URL:SOURCE,CCG_SUPABASE_ANON_KEY:'sb_publishable_inert_test',
  CCG_ARENA_TOP5_ENABLED:true,CCG_ARENA_TOP5_AZTEC_ENABLED:false,CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED:true,
  ccgSupabase:{getClient:async()=>{checks++;return {auth:{getSession:async()=>({data:{session}})}}}},
  setInterval:()=>1,clearInterval:()=>{}
 });
 const reply=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}});
 async function fetchImpl(url,init){
  const rpc=url.replace(SOURCE+'/rest/v1/rpc/','');
  assert.equal(url,SOURCE+'/rest/v1/rpc/'+rpc);
  assert.equal(init.headers.Authorization,'Bearer '+token);
  assert.equal(init.credentials,'omit');const body=JSON.parse(init.body);assert.equal(body.p_game_key,gameKey);
  calls.push(rpc);
  if(rpc==='ccg_arena_top5_pilot_admitted')return reply(allowed);
  if(rpc==='ccg_arena_top5_board'){assert.equal(body.p_limit,10);return reply([{displayName:'Fixture Pilot',score:6450,achievedAt:'2026-12-21T11:00:00Z'}]);}
  if(rpc==='ccg_arena_top5_personal_best')return reply({score:6450,achievedAt:'2026-12-21T11:00:00Z'});
  assert.fail('Unexpected RPC '+rpc);
 }
 return {win,calls,fetchImpl,get checks(){return checks;},get revoked(){return revoked;},
  setAllowed:v=>allowed=v,logout(){session=null;win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_OUT'}}));},
  open:(extra={})=>openArenaHostedPilot({win,gameKey,fetchImpl,aztecPilotAdmission:true,onRevoked:()=>revoked++,...extra})};
}
test('Aztec pilot is independently default-off, requires explicit release flag, exact origin and query and dedicated admission',async()=>{
 for(const mutate of [
  f=>f.win.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED=false,
  f=>f.win.CCG_ARENA_TOP5_ENABLED=false,
  f=>f.win.CCG_ARENA_TOP5_AZTEC_ENABLED=true,
  f=>f.win.location.search='?arena-pilot=1&arena-pilot=1',
  f=>f.win.location.search='',
  f=>f.win.location.pathname='/other/',
  f=>f.win.location.origin='https://preview.invalid'
 ]){
  const f=makeFixture();mutate(f);assert.equal(await f.open(),null);assert.equal(f.checks,0);assert.deepEqual(f.calls,[]);
 }
 const f=makeFixture();assert.equal(await f.open({aztecPilotAdmission:false}),null);assert.equal(f.checks,0);
 f.win.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED=false;
 assert.equal(createArenaSupabaseTransport({enabled:true,win:f.win,profile,aztecAdmission:true,pilotSession:{id,sid},fetchImpl:f.fetchImpl}),null);
});
test('server denial and guest never load a private Aztec board',async()=>{
 const f=makeFixture();f.setAllowed(false);assert.equal(await f.open(),null);assert.deepEqual(f.calls,['ccg_arena_top5_pilot_admitted']);
 const g=makeFixture();g.logout();assert.equal(await g.open(),null);assert.deepEqual(g.calls,[]);
});
test('admitted Aztec pilot authenticates board and personal best; expiry closes all handles',async()=>{
 const f=makeFixture(),pilot=await f.open();assert(pilot?.active);
 const t=pilot.makeTransport();assert(t?.enabled);
 assert.deepEqual(await t.board(),[{displayName:'Fixture Pilot',score:6450,achievedAt:'2026-12-21T11:00:00Z'}]);
 assert.deepEqual(await t.personalBest({expectedMemberId:id}),{score:6450,achievedAt:'2026-12-21T11:00:00Z'});
 f.setAllowed(false);assert.equal(await pilot.recheck(),false);assert.equal(pilot.active,false);
 assert.equal(t.enabled,false);assert.equal(await t.board(),null);assert.equal(pilot.makeTransport(),null);assert.equal(f.revoked,1);
});
test('sign-out immediately removes restricted Aztec transport without fallback',async()=>{
 const f=makeFixture(),pilot=await f.open(),t=pilot.makeTransport();f.logout();
 assert.equal(pilot.active,false);assert.equal(t.enabled,false);assert.equal(await t.personalBest(),null);assert.equal(f.revoked,1);
});
