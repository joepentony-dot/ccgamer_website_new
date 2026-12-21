// Cold original-cartridge seventh-stage first-failure qualification with inert in-process RPC.
// Replays captured ordinary joystick inputs. No snapshots, writes or game-state injection.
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
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
import {ARENA_SCORE_PROFILES} from '../../js/ccg-c64/arena/client/arena-score-profiles.mjs';
const root=resolve(import.meta.dirname,'../..'), hash=x=>createHash('sha256').update(x).digest('hex');
const digest='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const catalogue=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));
assert.equal(catalogue.ownerRedistributionAttested,true);
assert.deepEqual(catalogue.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,digest,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),digest);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
const prefix=JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-level3-native-input.json'),'utf8'));
assert.equal(prefix.mediaSha256,digest);assert.equal(prefix.artifactId,17071722043);assert.equal(prefix.expected.frame,13787);assert.equal(prefix.inputs.length,175);
for(const [i,e] of prefix.inputs.entries()){
 assert(Number.isInteger(e.frame)&&e.frame>=1&&e.frame<=prefix.expected.frame);
 assert([0,1,2,4,8,16].includes(e.mask));if(i)assert(e.frame>prefix.inputs[i-1].frame);
}
assert.equal(prefix.inputs.at(-1).mask,0);
function readRoute(file,digest,frames,count){
 const bytes=readFileSync(resolve(root,'tests/fixtures',file));assert.equal(hash(bytes),digest);
 const blocks=bytes.toString('utf8').trim().split(/\r?\n/).map(line=>{
  assert(/^\d+ \d+$/.test(line));const [n,mask]=line.split(' ').map(Number);
  assert(n>=1&&mask>=0&&mask<=31&&(mask&3)!==3&&(mask&12)!==12);return {n,mask};
 });
 assert.equal(blocks.length,count);assert.equal(blocks.reduce((sum,x)=>sum+x.n,0),frames);return blocks;
}
const route=readRoute('aztec-hopaztec-clear.txt','d63801a6d79eb24c07f75f6ad296e12a89f162e3b636029827840cf257ea4761',10671,158);
const tail=readRoute('aztec-stage7-first-native-input.txt','4f7bd69b1035790f0a94e33da86b487094723d898b59bc92d36a0bb7e9776923',4703,477);
const masks=[0];let cursor=0,mask=0;
for(let frame=1;frame<=prefix.expected.frame;frame++){
 if(prefix.inputs[cursor]?.frame===frame)mask=prefix.inputs[cursor++].mask;
 masks.push(mask);
}
for(const block of [...route,...tail])for(let i=0;i<block.n;i++)masks.push(block.mask);
assert.equal(masks.length,29162);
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

const boundary=createAztecFirstGauntletBoundary();
let lastPhase=null,lastBoundary=null,events=[],nativeEvents=[],armedAt=null,readyAt=null,lastDeaths=0;
const stageSevenLosses=[];
for(let frame=1;frame<masks.length;frame++){
 const mask=masks[frame];
 if(frame===950||frame===958)m.cia1.setKey(...KEY_MAP.F1,frame===950);
 let filtered=controller.filterNativeFire(255^mask);
 if(frame===1000){
  assert(mask&16);assert.equal(filtered,255,'physical FIRE withheld until acknowledged');
  for(let n=0;n<100&&!statuses.includes('ranked-started');n++)await new Promise(resolve=>setImmediate(resolve));
  assert(statuses.includes('ranked-started'));assert.equal(controller.observerPhase,'armed');
  filtered=controller.filterNativeFire(255^mask);armedAt=frame;
 }
 assert.equal(filtered,255^mask,`input changed at frame ${frame}`);
 m.joyPort1=255;m.joyPort2=filtered;assert.equal(m.runFrame(),true);
 if(frame<940)continue;
 const ram=m.mem.ram,r=m.vic2.regs,screenBase=(m.cia2.vicBank+(((r[0x18]>>>4)&15)*1024))&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
 const sample={ram,screenBase,vic,frame,ran:true};
 assert.notEqual(ram[8],2);
 if(frame<26932)assert.notEqual(ram[2],5,`earlier fifth loss at ${frame}`);
 if(ram[3]===55&&ram[2]!==lastDeaths&&ram[2]>0)stageSevenLosses.push([frame,ram[2]]);
 lastDeaths=ram[2];
 const nativeEvent=boundary.observe(sample);
 if(boundary.phase!==lastBoundary){lastBoundary=boundary.phase;console.log('Native boundary',frame,lastBoundary);}
 assert.notEqual(boundary.phase,'invalid',`boundary failed at ${frame}`);
 if(nativeEvent){nativeEvents.push(nativeEvent);console.log('Native final',JSON.stringify(nativeEvent));}
 const event=controller.observe({ram,screenBase,vic,meta:{ran:true,mask:255^filtered}});
 if(controller.canArm&&readyAt===null){readyAt=frame;console.log('Native controller ready',frame);}
 if(controller.observerPhase!==lastPhase){lastPhase=controller.observerPhase;console.log('Native state',frame,lastPhase);}
 assert.notEqual(controller.observerPhase,'invalid',`controller failed at ${frame}`);
 if(frame<29040){
  assert.equal(boundary.final,null);assert(!db.calls.some(x=>x.body.p_request?.action==='finish'));
 }
 if(frame===13787)assert.equal(hash(ram),prefix.expected.ramSha256);
 if(frame===24458)assert.equal(hash(ram),'8e4ad6972b676229f92b10a724174ac1bffe2626dccc309d5be6dfbf319191fc');
 if(frame===26958)assert.deepEqual(boundary.piranhaClear,{kind:'aztec-piranha-clear-evidence',level:7,phase:1,score:6440,deaths:0,frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 if(event){
  const result=await event;assert.equal(frame,29040);assert.equal(result.status,'recorded');events.push(result);
  console.log('Simulated receipt for native stage-seven first final',frame,JSON.stringify(result));
 }
 if(frame>=29040)assert.equal(controller.canArm,false);
 if(frame===29161){
  assert.deepEqual(readAztecLocalScore(ram,screenBase,vic),{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:6450,level:7,phase:1}]});
  assert.equal(hash(ram),'890ec638524c6e0f43ff7bf1b99ca5e0e20c1602368edf67acab21981896217a');
 }
}
assert.deepEqual(stageSevenLosses,[[27582,1],[27905,2],[28331,3],[28688,4],[29011,5]]);
assert.deepEqual(nativeEvents,[{kind:'aztec-seventh-challenge-evidence',score:6450,stableFrames:25,frame:29040,verified:false,eligibleForSubmission:false}]);
assert(readyAt<armedAt);assert.equal(controller.observerPhase,'completed');assert.equal(db.best,6450);assert.equal(events.length,1);
assert.deepEqual(results.at(-1),{gameKey:aztec,observedScore:6450,submittedScore:6450,receiptStatus:'recorded',boardScore:6450,boardChecked:true});
assert.deepEqual(db.calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action),['start','finish']);
controller.dispose();
console.log('Verified cold first-attempt seven-stage native controller and simulated authenticated leaderboard',JSON.stringify({readyAt,armedAt,final:6450,finalFrame:29040,events:events.length,network:false}));
