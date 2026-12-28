import test from 'node:test';
import assert from 'node:assert/strict';
import {createWebsiteBallotFixture} from './website-ballot-fixture.mjs';
import {openMatch,settleMatch,podium} from './engine.mjs';
const H=3600000,id='R1M1';
function setup(size=16,{resolve}={}){
 let clock=0;
 const members={one:{synthetic:true,active:true,memberId:'demo-member-1'},anotherToken:{synthetic:true,active:true,memberId:'demo-member-1'},two:{synthetic:true,active:true,memberId:'demo-member-2'},disabled:{synthetic:true,active:false,memberId:'demo-member-3'},external:{active:true,memberId:'real'}};
 const b=createWebsiteBallotFixture({id:'fixture-cup',entrants:Array.from({length:size},(_,i)=>'demo:'+i),clock:()=>clock,resolveMember:resolve??(async t=>members[t])});
 return {b,set:n=>clock=n};
}
const vote=(b,sessionToken='one',choice='A',matchId=id,attempt=1)=>b.cast({sessionToken,matchId,attempt,choice});
test('same active member across sessions gets one immutable ballot, no guest or forged member identity',async()=>{
 const {b}=setup();b.open(id);
 assert.equal((await vote(b)).status,'recorded');assert.equal((await vote(b,'anotherToken')).status,'already-recorded');
 await assert.rejects(vote(b,'anotherToken','B'),/immutable/);
 for(const t of ['disabled','external','unknown'])await assert.rejects(vote(b,t),/active fixture member/);
 await assert.rejects(b.cast({sessionToken:'one',matchId:id,attempt:1,choice:'B',memberId:'demo-member-2'}),/Invalid/);
 assert.equal(b.result(id).counts,null);assert.doesNotMatch(JSON.stringify(b.snapshot()),/demo-member|sessionToken/);
});
test('deadline half-open, first attempt ties, 24h rematch allows fresh ballots without cross-source mixing',async()=>{
 const {b,set}=setup();b.open(id);await vote(b);await vote(b,'two','B');
 await assert.rejects(async()=>b.settle(id),/not ready/);
 assert.throws(()=>openMatch(b.snapshot(),'R1M2',{openedAt:0,videoIds:['AAAAAAAAAAA']}),/YouTube/);
 assert.throws(()=>settleMatch(b.snapshot(),id,{now:48*H,comments:[],snapshotComplete:true}),/YouTube/);
 set(48*H);await assert.rejects(vote(b),/closed/);assert.equal(b.result(id).counts,null);
 assert.equal(b.settle(id).status,'rematch');assert.deepEqual(b.result(id).counts,{A:1,B:1});
 assert.equal(b.open(id).deadline,72*H);await assert.rejects(vote(b),/stale/);
 await vote(b,'one','B',id,2);set(72*H);assert.equal(b.settle(id).winner,'demo:1');
 assert.deepEqual(b.result(id).counts,{A:0,B:1});assert.equal(b.snapshot().matches[8].slots[0],'demo:1');
 assert.throws(()=>b.settle(id),/not ready/);
});
test('asynchronous account resolution rechecks deadline and de-duplicates overlapping requests',async()=>{
 let resolve;const pending=new Promise(r=>{resolve=r;});
 const {b,set}=setup(16,{resolve:()=>pending});
 b.open(id);const a=vote(b),bb=vote(b,'anotherToken','B');
 const both=Promise.allSettled([a,bb]);resolve({synthetic:true,active:true,memberId:'demo-member-1'});
 assert.equal((await both).filter(r=>r.status==='fulfilled').length,1);
 let delayed;const f=setup(16,{resolve:()=>new Promise(r=>{delayed=r;})});f.b.open(id);const p=vote(f.b);f.set(48*H);delayed({synthetic:true,active:true,memberId:'demo-member-1'});
 await assert.rejects(p,/closed/);assert.deepEqual(f.b.settle(id).counts,{A:0,B:0});
});
for(const n of [16,32,64])test('same knockout engine completes '+n+' website fixture matches including third place',async()=>{
 const {b,set}=setup(n);let clock=0;
 for(let m;(m=b.snapshot().matches.find(m=>!m.result&&m.slots.every(Boolean)));){
  const a=b.open(m.id);await vote(b,'one','A',m.id,a.attempt);clock=a.deadline;set(clock);assert.equal(b.settle(m.id).status,'decided');
 }
 const s=b.snapshot();assert.equal(s.matches.filter(m=>m.result).length,n);assert.ok(podium(s));
 assert.ok(s.matches.every(m=>m.attempts.every(a=>a.videoIds.length===0)));
});

test('observed deadline remains closed after a clock rollback, without losing prior votes',async()=>{
 const {b,set}=setup();b.open(id);await vote(b);
 set(48*H);assert.equal(b.result(id).status,'awaiting');
 set(48*H-1);await assert.rejects(vote(b,'two','B'),/clock moved backwards/);
 assert.throws(()=>b.result(id),/clock moved backwards/);
 assert.throws(()=>b.open('R1M2'),/clock moved backwards/);
 set(48*H);await assert.rejects(vote(b,'two','B'),/closed/);
 assert.deepEqual(b.settle(id).counts,{A:1,B:0});
});
test('delayed authentication cannot accept a ballot after an observed deadline and rollback',async()=>{
 let release;const f=setup(16,{resolve:()=>new Promise(r=>{release=r;})});
 f.b.open(id);const p=vote(f.b);
 f.set(48*H);assert.equal(f.b.result(id).status,'awaiting');
 f.set(48*H-1);release({synthetic:true,active:true,memberId:'demo-member-1'});
 await assert.rejects(p,/clock moved backwards/);
 f.set(48*H);assert.deepEqual(f.b.settle(id).counts,{A:0,B:0});
});
