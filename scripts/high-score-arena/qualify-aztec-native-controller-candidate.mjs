// Native original-cartridge input gate qualification with inert in-process RPC.
// No live network, production receipt, account, or data is accessed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecNativeControllerCandidate} from '../../js/ccg-c64/arena/games/aztec-challenge/native-ranked-controller.mjs';
import {ARENA_SCORE_PROFILES} from '../../js/ccg-c64/arena/client/arena-score-profiles.mjs';
const root=resolve(import.meta.dirname,'../..'), hash=x=>createHash('sha256').update(x).digest('hex');
const digest='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const catalogue=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));
assert.equal(catalogue.ownerRedistributionAttested,true);
assert.deepEqual(catalogue.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,digest,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),digest);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
const fixture=JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-300-first-failure-native-input.json'),'utf8'));
assert.deepEqual(fixture.expectedOutcome,{kind:'single-first-failure',score:300,frame:8279,finalRamSha256:'d483e2446fea866e5f9b0912d8c0f8cc01135bd0cfbf690cccf0caba219e1ebc',minimumContinuedScore:310});
assert.equal(fixture.frames,10000);assert.equal(fixture.observeFrom,940);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
const aztec='c64-aztec-challenge';
const aztecProfile=ARENA_SCORE_PROFILES[aztec];
const SOURCE='https://lcslgxpgmttaexsorxik.supabase.co',SITE='https://www.cheekycommodoregamer.co.uk';
function fakeAuthenticatedArena(){
 const id='11111111-1111-4111-8111-111111111111',sid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const token='e30.'+Buffer.from(JSON.stringify({sub:id,session_id:sid,role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fake';
 let session={user:{id},access_token:token},best=0,receipt=0,active=null;const calls=[];
 const when='2026-12-21T11:00:00Z',trust='community-unverified';
 const win={location:{origin:SITE,pathname:'/emulator/c64/',search:''},CCG_SUPABASE_URL:SOURCE,CCG_SUPABASE_ANON_KEY:'sb_publishable_inert_fixture',ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session}})}})}};
 const reply=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}});
 async function fetchImpl(url,init){
  // All operations are simulated locally; reject unknown URLs and any unexpected auth.
  const rpc=url.replace(SOURCE+'/rest/v1/rpc/','');assert.equal(url,SOURCE+'/rest/v1/rpc/'+rpc);
  const body=JSON.parse(init.body);assert.equal(body.p_game_key,aztec);assert.equal(init.credentials,'omit');calls.push({rpc,body});
  if(rpc==='ccg_arena_top5_board'){assert.equal(body.p_limit,10);return reply(best?[{displayName:'Fixture Pilot',score:best,achievedAt:when}]:[]);}
  assert.equal(init.headers.Authorization,'Bearer '+token);
  if(rpc==='ccg_arena_top5_personal_best')return reply({score:best,achievedAt:when});
  assert.equal(rpc,'ccg_arena_top5_attempt');
  const p=body.p_request;
  if(p.action==='start'){
   assert.equal(p.gameKey,aztec);assert.equal(p.catalogId,aztecProfile.catalogId);assert.equal(p.mediaSha256,aztecProfile.mediaSha256);assert.equal(p.mediaBytes,65728);assert.equal(active,null);
   active={attemptId:'bbbbbbbb-bbbb-4bbb-8bbb-'+String(++receipt).padStart(12,'0'),nonce:'a'.repeat(64)};
   return reply({status:'started',...active,expiresAt:new Date(Date.now()+600000).toISOString(),verification:trust,publicRankingUpdated:false});
  }
  assert.equal(p.attemptId,active.attemptId);assert.equal(p.nonce,active.nonce);
  if(p.action==='cancel'){active=null;return reply({status:'cancelled',publicRankingUpdated:false});}
  assert.equal(p.action,'finish');assert.equal(p.diagnostic.kind,'aztec-crt-local-final-candidate');assert.equal(p.diagnostic.score,p.score);assert.equal(p.diagnostic.stableGameOverFrames,25);assert.equal(p.diagnostic.trust,'unverified-client-session');
  const updated=p.score>best;best=Math.max(best,p.score);const attemptId=active.attemptId;active=null;return reply({status:updated?'recorded':'not-ranked',attemptId,verification:trust,publicRankingUpdated:updated});
 }
 return {win,fetchImpl,calls,get best(){return best;},logout(){session=null;}};
}

const db=fakeAuthenticatedArena(),statuses=[],results=[];
const controller=createAztecNativeControllerCandidate({enabled:true,aztecAdmission:true,mediaVerified:true,freshMachine:true,
 win:db.win,fetchImpl:db.fetchImpl,getParticipation:()=>({mode:'ranked',memberId:'11111111-1111-4111-8111-111111111111',displayName:'Fixture Pilot',consent:true}),
 onStartStatus:s=>statuses.push(s),onResult:r=>results.push(r)});
assert(controller);

let lastKeys=new Set(),lastPhase=null,events=[],laterMax=0,armedAt=null,readyAt=null;
for(let frame=1;frame<=fixture.frames;frame++){
 let mask=0;const keys=new Set();
 for(const a of fixture.inputs){if(frame<a.frame||frame>=a.frame+a.hold)continue;if(a.key)keys.add(a.key);else{assert.equal(a.port,2);mask|=a.mask;}}
 assert((mask&3)!==3&&(mask&12)!==12);for(const key of lastKeys)if(!keys.has(key))m.cia1.setKey(...KEY_MAP[key],false);
 for(const key of keys)if(!lastKeys.has(key))m.cia1.setKey(...KEY_MAP[key],true);lastKeys=keys;
 let filtered=controller.filterNativeFire(255^mask);
 if(frame===1000){
  assert(mask&16);assert.equal(filtered,255,'physical FIRE withheld until acknowledged');
  for(let n=0;n<100&&!statuses.includes('ranked-started');n++)await new Promise(resolve=>setImmediate(resolve));
  assert(statuses.includes('ranked-started'));assert.equal(controller.observerPhase,'armed');
  filtered=controller.filterNativeFire(255^mask);assert.equal(filtered,255^mask);armedAt=frame;
 }
 m.joyPort1=255;m.joyPort2=filtered;assert.equal(m.runFrame(),true);
 if(frame<fixture.observeFrom)continue;
 const ram=m.mem.ram,r=m.vic2.regs,screenBase=(m.cia2.vicBank+(((r[0x18]>>>4)&15)*1024))&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
 const event=controller.observe({ram,screenBase,vic,meta:{ran:true,mask:255^filtered}});
 if(controller.canArm&&readyAt===null){readyAt=frame;console.log('Native controller ready',frame);}
 if(controller.observerPhase!==lastPhase){lastPhase=controller.observerPhase;console.log('Native state',frame,lastPhase);}
 assert.notEqual(controller.observerPhase,'invalid');
 if(event){const result=await event;assert.equal(frame,8279);assert.equal(hash(ram),fixture.expectedOutcome.finalRamSha256);
  assert.equal(result.status,'recorded');events.push(result);console.log('Simulated receipt for native first final',frame,JSON.stringify(result));}
 if(frame>8279){const score=readAztecLocalScore(ram,screenBase,vic);laterMax=Math.max(laterMax,score?.players?.[0]?.score??0);assert.equal(controller.canArm,false);}
}
assert(readyAt<armedAt);assert.equal(controller.observerPhase,'completed');assert.equal(db.best,300);
assert.equal(events.length,1);
// Result callbacks are progressive diagnostics, not additional submissions.
assert.deepEqual(results.at(-1),{gameKey:aztec,observedScore:300,submittedScore:300,receiptStatus:'recorded',boardScore:300,boardChecked:true});
assert(laterMax>=310);
assert.deepEqual(db.calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action),['start','finish']);
controller.dispose();
console.log('Verified native FIRE, 300-point local simulated receipt, and native continuation',JSON.stringify({readyAt,armedAt,laterMax,events:events.length,network:false}));
