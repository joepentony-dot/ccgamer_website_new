import test from 'node:test';
import assert from 'node:assert/strict';
import {genreCandidates,createTournament,openMatch,settleMatch,tally,podium} from './engine.mjs';
const H=3600000;
const create=(n=16,hours=48)=>createTournament({id:'test',genre:'arcade',entrants:Array.from({length:n},(_,i)=>'C64:g'+i),hours});
const video=n=>'V'+String(n).padStart(10,'0');
const channel=n=>'UC'+String(n).padStart(22,'0');
const comment=(id,n,choice,at,v=video(1))=>({id,channelId:channel(n),videoId:v,text:choice,publishedAt:at,updatedAt:at,topLevel:true});
for (const n of [16,32,64]) test('complete '+n+' bracket including third place',()=>{
  let state=create(n), serial=0;
  assert.equal(state.matches.length,n);
  for(const fixture of state.matches){
    const id=fixture.id, v=video(++serial);
    state=openMatch(state,id,{openedAt:100,videoIds:[v]});
    state=settleMatch(state,id,{now:100+48*H,snapshotComplete:true,comments:[comment('a',1,'A',101,v)]});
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
