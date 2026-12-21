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
import {mountAztecRankedCabinetCandidate} from '../../js/ccg-c64/arena/games/aztec-challenge/ranked-cabinet.mjs';
import {openArenaHostedPilot} from '../../js/ccg-c64/arena/client/arena-supabase-transport.mjs';
import {mountFutureCabinet} from '../../js/ccg-c64/arena/view/future-cabinet.mjs';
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
 let session={user:{id},access_token:token},best=process.argv.includes("--lower")?6450:0,receipt=0,active=null;const calls=[];
 const when='2026-12-21T11:00:00Z',trust='community-unverified';
 const win=Object.assign(new EventTarget(),{location:{origin:SITE,pathname:'/emulator/c64/',search:''},CCG_SUPABASE_URL:SOURCE,CCG_SUPABASE_ANON_KEY:'sb_publishable_inert_fixture',ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session}})}})}});
 win.localStorage={getItem:key=>key.endsWith(id)?'yes':null};
 win.ccgCommunityAuth={getProfileReady:async()=>({id,display_name:'Fixture Pilot'})};
 const reply=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}});
 async function fetchImpl(url,init){
  // All operations are simulated locally; reject unknown URLs and any unexpected auth.
  const rpc=url.replace(SOURCE+'/rest/v1/rpc/','');assert.equal(url,SOURCE+'/rest/v1/rpc/'+rpc);
  const body=JSON.parse(init.body);assert.equal(body.p_game_key,aztec);assert.equal(init.credentials,'omit');calls.push({rpc,body});
  if(rpc==='ccg_arena_top5_pilot_admitted'){assert.equal(init.headers.Authorization,'Bearer '+token);return reply(true);}
  if(rpc==='ccg_arena_top5_board'){if(process.argv.includes('--pilot'))assert.equal(init.headers.Authorization,'Bearer '+token);assert.equal(body.p_limit,10);return reply(best?[{displayName:'Fixture Pilot',score:best,achievedAt:when}]:[]);}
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
 return {win,fetchImpl,calls,get best(){return best;},logout(){session=null;win.dispatchEvent(new CustomEvent('ccg:auth-changed',{detail:{event:'SIGNED_OUT'}}));}};
}


// Simulated DOM only; actual catalogue digest, native machine, cabinet, reader,
// membership, input gate, host, score transport and rendering modules run unmodified.
// Disable every non-injected network request even on assertion failure.
globalThis.fetch=()=>{throw Error('External network forbidden in native cabinet qualification');};
const lower=process.argv.includes('--lower'),privatePilot=process.argv.includes('--pilot');
const fixture=lower?JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-300-first-failure-native-input.json'),'utf8')):null;
const expected=lower?300:6450, terminal=lower?8279:29040, finalFrame=lower?10000:29161;
const db=fakeAuthenticatedArena();
Object.assign(db.win,{CCG_ARENA_TOP5_ENABLED:true,CCG_ARENA_TOP5_AZTEC_ENABLED:false,CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED:privatePilot});
const doc={defaultView:db.win};
class Node extends EventTarget {
 constructor(tag){super();this.tag=tag;this.children=[];this.textContent='';this.attrs=new Map();this.hidden=false;this.parent=null;this.removed=false;this.ownerDocument=doc;}
 append(...nodes){for(const n of nodes){n.remove();n.parent=this;n.removed=false;this.children.push(n);}}
 replaceChildren(...nodes){for(const n of [...this.children])n.remove();this.append(...nodes);}
 remove(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);this.parent=null;}this.removed=true;}
 setAttribute(k,v){this.attrs.set(k,String(v));}
 getAttribute(k){return this.attrs.get(k);}
 hasAttribute(k){return this.attrs.has(k);}
 removeAttribute(k){this.attrs.delete(k);}
 insertAdjacentElement(where,n){assert(this.parent);const p=this.parent;n.remove();const i=p.children.indexOf(this)+(where==='afterend'?1:0);n.parent=p;n.removed=false;p.children.splice(i,0,n);}
 click(){this.dispatchEvent(new Event('click'));}
}
doc.createElement=tag=>new Node(tag);
const rootNode=new Node('root'),stage=new Node('stage'),toggle=new Node('button');
rootNode.append(stage,toggle);
stage.closest=()=>({querySelector:()=>toggle,classList:{contains:()=>true}});
const touch=Object.assign(new EventTarget(),{matches:true});
db.win.matchMedia=()=>touch;
const all=(node)=>[node,...node.children.flatMap(all)];
const find=(fn)=>all(rootNode).find(fn);
const findClass=cls=>find(n=>n.className?.split(' ').includes(cls));
const entry={id:'owner-crt-more-aztec-challenge',title:'Aztec Challenge',format:'crt',filename:'aztec-challenge.crt',url:'/emulator/c64/media/cartridge-replacements/aztec-challenge.crt',bytes:65728,sha256:digest,approved:true};
const opts={entry,bytes:crt,stage,doc,isCurrent:()=>true,getMachine:()=>m,load:async()=>new Node('link'),
 loadPilot:async()=>({openArenaHostedPilot:opts=>openArenaHostedPilot({...opts,fetchImpl:db.fetchImpl})}),
 loadAztecRanked:async()=>({mountAztecRankedCabinetCandidate:opts=>mountAztecRankedCabinetCandidate({...opts,fetchImpl:db.fetchImpl})})};
// First prove ordinary preset and query do not open ranked transport.
db.win.location.search='?arena-pilot=1';
const closed=await mountFutureCabinet({...opts,aztecRankedEnabled:false,aztecFreshMachine:true});
assert(closed);assert.equal(closed.filterNativeFire,null);assert.equal(db.calls.length,0);
closed.dispose();db.win.location.search=privatePilot?'?arena-pilot=1':'';
const cab=await mountFutureCabinet({...opts,aztecRankedEnabled:!privatePilot,aztecPilotEnabled:privatePilot,aztecFreshMachine:true});
assert(cab);assert.equal(typeof cab.filterNativeFire,'function');
const until=async(fn,label)=>{for(let i=0;i<200;i++){if(fn())return;await new Promise(resolve=>setImmediate(resolve));}assert.fail(label);};
const entryPanel=()=>find(n=>n.getAttribute('data-ccg-arena-entry')==='Aztec Challenge');
await until(()=>entryPanel()?.children.some(n=>n.textContent==='AUTOMATIC LEADERBOARDS: ON'),'member/consent not ready');
await until(()=>db.calls.some(x=>x.rpc==='ccg_arena_top5_personal_best'),'private best not read');
const localPanel=findClass('ccg-future-local-score'),bezel=findClass('ccg-future-local-board'),below=findClass('ccg-future-board-below'),phone=find(n=>n.id==='ccg-mobile-arena-panel');
assert(localPanel&&bezel&&below&&phone);
if(privatePilot)assert.equal(bezel.children[0].textContent,'PRIVATE TOP 10');
const phoneBoard=phone.children.find(n=>n.className?.includes('ccg-arena-board'));
assert(phoneBoard);assert.equal(phone.hidden,true);toggle.click();assert.equal(phone.hidden,false);toggle.click();assert.equal(phone.hidden,true);
const boardFixture=()=>{for(const b of [bezel,below,phoneBoard]){assert.equal(b.children[1].children.length,10);assert.equal(b.children[1].children[0].children[0].textContent,'#1 Fixture Pilot');assert.equal(b.children[1].children[0].children[1].textContent,'6,450');}};
if(lower){await until(()=>bezel.children[1].children[0].children[1].textContent==='6,450','initial board not loaded');boardFixture();}
console.log('Actual mounted cabinet ready with membership, mirrored board and toggle',JSON.stringify({lower}));
let lastKeys=new Set();
for(let frame=1;frame<=finalFrame;frame++){
 let mask;
 if(lower){
  mask=0;const keys=new Set();
  for(const a of fixture.inputs){if(frame<a.frame||frame>=a.frame+a.hold)continue;if(a.key)keys.add(a.key);else{assert.equal(a.port,2);mask|=a.mask;}}
  for(const key of lastKeys)if(!keys.has(key))m.cia1.setKey(...KEY_MAP[key],false);
  for(const key of keys)if(!lastKeys.has(key))m.cia1.setKey(...KEY_MAP[key],true);lastKeys=keys;
 }else{mask=masks[frame];if(frame===950||frame===958)m.cia1.setKey(...KEY_MAP.F1,frame===950);}
 let filtered=cab.filterNativeFire(255^mask);
 if(frame===1000){
  assert(mask&16);assert.equal(filtered,255,'FIRE withheld until acknowledged');
  await until(()=>cab.filterNativeFire(255^mask)===(255^mask),'FIRE admission not acknowledged');
  filtered=cab.filterNativeFire(255^mask);
  console.log('Native FIRE admitted',frame);
 }
 assert.equal(filtered,255^mask,'native input changed at '+frame);
 m.joyPort1=255;m.joyPort2=filtered;assert.equal(m.runFrame(),true);
 cab.observe(m.mem.ram,{ran:true,mask:255^filtered});
 if(frame<terminal)assert(!db.calls.some(x=>x.body.p_request?.action==='finish'),'premature finish '+frame);
 if(frame===terminal){
  await until(()=>['recorded','not-ranked'].includes(JSON.parse(stage.getAttribute('data-ccg-arena-result')||'{}').receiptStatus),'receipt missing');
  await until(()=>JSON.parse(stage.getAttribute('data-ccg-arena-result')||'{}').boardChecked===true,'board read not settled');
  const r=JSON.parse(stage.getAttribute('data-ccg-arena-result'));
  assert.equal(r.observedScore,expected);assert.equal(r.submittedScore,expected);assert.equal(r.receiptStatus,lower?'not-ranked':'recorded');
  console.log('Actual mounted cabinet settled native first final',frame,JSON.stringify(r));
 }
 if(privatePilot&&frame===4000)assert.equal(localPanel.children[2].textContent,'AUTOMATIC SCORING ACTIVE');
 if(frame%4000===0)console.log('Native replay frame',frame,'cabinet',localPanel.children.map(n=>n.textContent).join(' | '));
}
assert.equal(db.best,6450);boardFixture();
assert.equal(localPanel.children[0].textContent,'FIRST FINAL SCORE');
assert.equal(localPanel.children[1].textContent,expected.toLocaleString('en-GB'));
assert.equal(localPanel.children[2].textContent,lower?'SCORE ACCEPTED · TOP 10 UNCHANGED':'SCORE ACCEPTED');
assert.equal(phone.children[1].textContent,'FIRST FINAL SCORE');assert.equal(phone.children[2].textContent,expected.toLocaleString('en-GB'));
assert(entryPanel().children.some(n=>n.textContent===(lower?'PERSONAL BEST · 6,450 POINTS · UNCHANGED BY THIS GAME':'PERSONAL BEST · 6,450 POINTS')));
assert.deepEqual(db.calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action),['start','finish']);
if(!lower)assert.equal(hash(m.mem.ram),'890ec638524c6e0f43ff7bf1b99ca5e0e20c1602368edf67acab21981896217a');
if(privatePilot){db.logout();assert.equal(bezel.children[2].textContent,'PRIVATE ACCESS ENDED');assert(!stage.hasAttribute('data-ccg-arena-result'));}
cab.dispose();assert(!stage.hasAttribute('data-ccg-arena-result'));assert(!stage.hasAttribute('data-ccg-arena-frame'));
console.log('PASS: exact native original cartridge + real cabinet + membership + inert RPC + mirrored desktop/mobile board + first score retention and personal best',JSON.stringify({lower,privatePilot,score:expected,terminal,best:db.best,network:false}));
