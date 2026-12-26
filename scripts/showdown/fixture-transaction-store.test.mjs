import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {openFixtureStore} from './fixture-transaction-store.mjs';
import {createRehearsal} from './operator-fixture.mjs';
import {createCoordinator} from './coordinator.mjs';
import {openMatch,settleMatch} from './engine.mjs';
const H=3600000,A='V0000000001',B='V0000000002',id='fixture-cup',m='R1M1';
const args=(tournamentId=id,video=A,attempt=1)=>({tournamentId,matchId:m,attempt,approved:{tournamentId,matchId:m,attempt,videoIds:[video]}});
const key=(tournamentId=id,attempt=1,action='open')=>JSON.stringify([tournamentId,m,attempt,action]);
const initial=tournamentId=>createRehearsal(16,48,{id:tournamentId}).state;
function reader({mutate,win=false}={}){
 let reads=0;
 return {count:()=>reads,
  async prepareOpening(s,id,approved){reads++;const previous=s.matches.find(x=>x.id===id).attempts.at(-1);const next=openMatch(s,id,{openedAt:previous?.closedAt??0,videoIds:approved.videoIds});return mutate?mutate(next):next;},
  async prepareSettlement(s,id){reads++;const a=s.matches.find(x=>x.id===id).attempts.at(-1);
   const next=settleMatch(s,id,{now:a.deadline,comments:win?[{id:'fixture',channelId:'UC'+'0'.repeat(22),videoId:a.videoIds[0],text:'A',topLevel:true,publishedAt:a.openedAt,updatedAt:a.openedAt}]:[],snapshotComplete:true});
   return {next:mutate?mutate(next):next};}};
}
async function setup(t){
 const dir=await mkdtemp(join(tmpdir(),'ccg-transaction-fixture-')),path=join(dir,'showdown.fixture.sqlite');
 t.after(()=>rm(dir,{recursive:true,force:true}));return path;
}
test('actual SQLite persists opening and settlement across close/reopen and another process',async t=>{
 const path=await setup(t);let store=openFixtureStore(path),r=reader(),c=createCoordinator({store,reader:r});
 try{store.seed(initial(id));assert.equal((await c.open(args())).status,'committed');assert.equal((await c.settle(args())).receipt.status,'tie');assert.equal(r.count(),2);}finally{store.close();}
 const module=new URL('./fixture-transaction-store.mjs',import.meta.url).href;
 const code=`import {openFixtureStore} from ${JSON.stringify(module)};const s=openFixtureStore(process.argv[1]);try{const x=await s.read('fixture-cup',${JSON.stringify(key(id,1,'settle'))});console.log(JSON.stringify({revision:x.revision,receipt:x.receipt.status}));}finally{s.close();}`;
 const out=await promisify(execFile)(process.execPath,['--input-type=module','-e',code,path]);assert.deepEqual(JSON.parse(out.stdout),{revision:2,receipt:'tie'});
 store=openFixtureStore(path);r=reader({win:true});c=createCoordinator({store,reader:r});
 try{
  assert.equal((await c.open(args())).status,'already-committed');assert.equal((await c.settle(args())).status,'already-committed');assert.equal(r.count(),0);
  const a=args(id,B,2);await c.open(a);const snap=await store.read(id,key(id,2));assert.equal(snap.state.matches[0].attempts[1].deadline,72*H);
  await c.settle(a);const final=await store.read(id,key(id,2,'settle'));assert.equal(final.revision,4);assert.equal(final.state.matches[0].result.winner,'demo:0');assert.equal(final.state.matches[8].slots[0],'demo:0');
 }finally{store.close();}
});
test('two independent SQLite connections enforce CAS and globally unique publication IDs',async t=>{
 const path=await setup(t),a=openFixtureStore(path),b=openFixtureStore(path);
 try{
  a.seed(initial(id));a.seed(initial('fixture-other'));
  const ca=createCoordinator({store:a,reader:reader()}),cb=createCoordinator({store:b,reader:reader()});
  const outcomes=await Promise.allSettled([ca.open(args()),cb.open(args())]);assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,1);
  await assert.rejects(cb.open(args('fixture-other')),/Concurrent/);
  assert.equal((await b.read('fixture-other',key('fixture-other'))).revision,0);
  const both=await Promise.allSettled([ca.settle(args()),cb.settle(args())]);assert.equal(both.filter(x=>x.status==='fulfilled').length,1);
  assert.equal((await a.read(id,key(id,1,'settle'))).revision,2);
 }finally{a.close();b.close();}
});
test('fault after claiming video rolls back claim and receipt; retry can commit',async t=>{
 const path=await setup(t);let s=openFixtureStore(path,{faultAfterClaims:true});
 try{s.seed(initial(id));await assert.rejects(createCoordinator({store:s,reader:reader()}).open(args()),/Injected/);assert.equal((await s.read(id,key())).revision,0);assert.equal((await s.read(id,key())).receipt,undefined);}finally{s.close();}
 s=openFixtureStore(path);try{assert.equal((await createCoordinator({store:s,reader:reader()}).open(args())).status,'committed');}finally{s.close();}
});
test('reader corruption of unrelated match, approved video or settlement result rejected before commit',async t=>{
 const path=await setup(t),s=openFixtureStore(path);
 try{
  s.seed(initial(id));
  for(const mutate of [next=>{next.matches[1].slots.reverse();return next;},next=>{next.matches[0].attempts[0].videoIds=[B];return next;},next=>{next.matches[0].attempts[0].deadline++;return next;}]){
   await assert.rejects(createCoordinator({store:s,reader:reader({mutate})}).open(args()),/Prepared/);
  }
  const mutableReader=reader();mutableReader.prepareOpening=async(s,id,approval)=>{
   s.matches[1].slots.reverse();approval.videoIds=[B];return openMatch(s,id,{openedAt:0,videoIds:approval.videoIds});
  };
  await assert.rejects(createCoordinator({store:s,reader:mutableReader}).open(args()),/Prepared/);
  assert.equal((await s.read(id,key())).revision,0);
  await createCoordinator({store:s,reader:reader()}).open(args());
  await assert.rejects(createCoordinator({store:s,reader:reader({win:true,mutate:next=>{if(next.matches[0].result)next.matches[0].result.winner='demo:9';return next;}})}).settle(args()),/Prepared/);
  assert.equal((await s.read(id,key())).revision,1);
 }finally{s.close();}
});
test('unknown acknowledgement readback does not repeat provider call; non-synthetic state refused',async t=>{
 const path=await setup(t),s=openFixtureStore(path),r=reader();
 try{
  assert.throws(()=>s.seed(initial('real-cup')),/Synthetic/);s.seed(initial(id));
  const wrapped={read:s.read,commit:async input=>{await s.commit(input);return{status:'unknown'};}};
  const c=createCoordinator({store:wrapped,reader:r});
  await assert.rejects(c.open(args()),/unverified/);assert.equal((await c.open(args())).status,'already-committed');assert.equal(r.count(),1);
 }finally{s.close();}
});
