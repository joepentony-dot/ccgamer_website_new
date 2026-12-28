import test from 'node:test';
import assert from 'node:assert/strict';
import {genreCandidates,createTournament,openMatch,openWebsiteFixtureMatch,expectedPreparedSettlement,settleMatch,tally,podium} from './engine.mjs';
const H=3600000;
const create=(n=16,hours=48)=>createTournament({id:'test',genre:'arcade',entrants:Array.from({length:n},(_,i)=>'C64:g'+i),hours});
const video=n=>'V'+String(n).padStart(10,'0');
const channel=n=>'UC'+String(n).padStart(22,'0');
const comment=(id,n,choice,at,v=video(1))=>({id,channelId:channel(n),videoId:v,text:choice,publishedAt:at,updatedAt:at,topLevel:true});
for (const n of [16,32,64]) test('complete '+n+' bracket including third place',()=>{
  let state=create(n), serial=0, at=100;
  assert.equal(state.matches.length,n);
  for(const fixture of state.matches){
    const id=fixture.id, v=video(++serial);
    state=openMatch(state,id,{openedAt:at,videoIds:[v]});
    state=settleMatch(state,id,{now:at+48*H,snapshotComplete:true,comments:[comment('a',1,'A',at+1,v)]});
    at+=48*H;
  }
  assert.deepEqual(podium(state),{champion:'C64:g0',runnerUp:'C64:g'+n/2,third:'C64:g'+n/4,fourth:'C64:g'+3*n/4});
});
test('catalogue identity and exact genre',()=>{
  const row={system:'C64',id:'a',title:'A',slug:'a',genres:['arcade'],videoid:video(1)};
  assert.equal(genreCandidates([row,{...row,system:'Amiga'}],'arcade').length,2);
  assert.deepEqual(genreCandidates([row],'racing'),[]);
  assert.throws(()=>genreCandidates([row,row],'arcade'));
});
test('invalid sizes, duplicate entrants and duration',()=>{
  assert.throws(()=>create(17)); assert.throws(()=>create(16,0));
  assert.throws(()=>createTournament({id:'x',genre:'x',entrants:Array(16).fill('same')}));
});
test('cross-format dedupe and strict validity',()=>{
  const m=openMatch(create(),'R1M1',{openedAt:10,videoIds:[video(1),video(2)]}).matches[0].attempts[0];
  const rows=[comment('z',1,'B',12,video(2)),comment('a',1,' A ',11),comment('b',2,'b',10),
    comment('c',3,'A B',12),comment('d',4,'A',9),comment('e',5,'A',m.deadline),
    {...comment('f',6,'A',12),updatedAt:13},{...comment('g',7,'A',12),topLevel:false},
    comment('h',8,'A',12,video(3)),{...comment('i',9,'A',12),channelId:''}];
  assert.deepEqual(tally(m,rows),{A:1,B:1}); assert.deepEqual(tally(m,rows.reverse()),{A:1,B:1});
  assert.deepEqual(tally(m,[rows.at(-1),rows.at(-1)]),{A:0,B:1});
});
test('tied result stays unresolved, rematch 24h, repeated ties supported',()=>{
  let s=openMatch(create(16,12),'R1M1',{openedAt:0,videoIds:[video(1)]});
  s=settleMatch(s,'R1M1',{now:12*H,comments:[],snapshotComplete:true});
  assert.equal(s.matches[0].result,null); assert.equal(s.matches[8].slots[0],null);
  assert.throws(()=>openMatch(s,'R1M1',{openedAt:12*H-1,videoIds:[video(2)]}));
  assert.throws(()=>openMatch(s,'R1M1',{openedAt:12*H,videoIds:[video(1)]}));
  s=openMatch(s,'R1M1',{openedAt:12*H,videoIds:[video(2)]});
  assert.equal(s.matches[0].attempts[1].deadline,36*H);
  s=settleMatch(s,'R1M1',{now:36*H,comments:[],snapshotComplete:true});
  s=openMatch(s,'R1M1',{openedAt:36*H,videoIds:[video(3)]});
  s=settleMatch(s,'R1M1',{now:60*H,comments:[comment('z',1,'B',36*H,video(3))],snapshotComplete:true});
  assert.equal(s.matches[8].slots[0],'C64:g1');
});
test('blocked early, incomplete, duplicate and inactive settlement; immutable state',()=>{
  const original=create();
  const s=openMatch(original,'R1M1',{openedAt:0,videoIds:[video(1)]});
  assert.equal(original.matches[0].attempts.length,0);
  assert.throws(()=>openMatch(s,'R2M1',{openedAt:0,videoIds:[video(2)]}));
  assert.throws(()=>openMatch(s,'R1M2',{openedAt:0,videoIds:[video(1)]}));
  assert.throws(()=>settleMatch(s,'R1M1',{now:48*H-1,comments:[],snapshotComplete:true}));
  assert.throws(()=>settleMatch(s,'R1M1',{now:48*H,comments:[],snapshotComplete:false}));
  const d=settleMatch(s,'R1M1',{now:48*H,comments:[comment('a',1,'A',1)],snapshotComplete:true});
  assert.equal(s.matches[0].result,null);
  assert.throws(()=>settleMatch(d,'R1M1',{now:48*H,comments:[],snapshotComplete:true}));
});
test('same timestamp tie order deterministic and conflicting comment identity fails closed',()=>{
  const a=openMatch(create(),'R1M1',{openedAt:0,videoIds:[video(1)]}).matches[0].attempts[0];
  assert.deepEqual(tally(a,[comment('z',1,'B',1),comment('a',1,'A',1)]),{A:1,B:0});
  assert.throws(()=>tally(a,[comment('same',1,'A',1),comment('same',1,'B',1)]));
});

for (const source of ['youtube','website-fixture']) test(source+' downstream opening cannot predate either feeder settlement',()=>{
  let s=source==='youtube'?create():{...createTournament({id:'fixture-cup',genre:'arcade',entrants:Array.from({length:16},(_,i)=>'demo:'+i)}),voteSource:source};
  let serial=0;
  const open=(state,id,at)=>source==='youtube'?openMatch(state,id,{openedAt:at,videoIds:[video(++serial)]}):openWebsiteFixtureMatch(state,id,{openedAt:at});
  const settle=(state,id,at)=>expectedPreparedSettlement(state,id,{now:at,counts:{A:1,B:0}});
  s=open(s,'R1M1',0);s=open(s,'R1M2',0);s=settle(s,'R1M1',48*H);s=settle(s,'R1M2',50*H);
  const before=JSON.stringify(s);
  assert.throws(()=>open(s,'R2M1',50*H-1),/feeder settlement/);
  assert.equal(JSON.stringify(s),before);
  s=open(s,'R2M1',50*H);assert.equal(s.matches.find(m=>m.id==='R2M1').attempts[0].deadline,98*H);
  // Independent first-round matches may still overlap.
  s=open(s,'R1M3',0);assert.equal(s.matches.find(m=>m.id==='R1M3').attempts[0].openedAt,0);
});
for (const target of ['R4M1','THIRD']) test(target+' respects the later semi-final settlement',()=>{
  let s=create(),serial=0,at=0;
  for(const m of s.matches.filter(m=>m.round<=3)){
    s=openMatch(s,m.id,{openedAt:at,videoIds:[video(++serial)]});at+=48*H;
    s=expectedPreparedSettlement(s,m.id,{now:at,counts:{A:1,B:0}});
  }
  assert.throws(()=>openMatch(s,target,{openedAt:at-1,videoIds:[video(++serial)]}),/feeder settlement/);
  assert.equal(openMatch(s,target,{openedAt:at,videoIds:[video(++serial)]}).matches.find(m=>m.id===target).attempts[0].openedAt,at);
});
