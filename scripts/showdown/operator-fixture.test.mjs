import test from 'node:test';
import assert from 'node:assert/strict';
import {createRehearsal,fixtureCommand,operatorProjection,overlayProjection,archiveProjection} from './operator-fixture.mjs';
const H=3600000,id='R1M1';
const act=(s,type,outcome,match=id)=>fixtureCommand(s,{type,id:match,outcome});
test('operator stages readiness, live window, deadline and settlement independently',()=>{
 let s=createRehearsal(16,36);const initial=s;
 assert.equal(operatorProjection(s).queue.ready.length,8);
 assert.throws(()=>act(s,'open',null,'R2M1'));
 s=act(s,'open');assert.equal(overlayProjection(s,id).remainingMs,36*H);
 assert.equal(operatorProjection(s).queue.voting.length,1);
 assert.throws(()=>act(s,'settle','A'));assert.throws(()=>act(s,'open'));
 s=act(s,'deadline');assert.equal(operatorProjection(s).queue.awaiting.length,1);
 assert.throws(()=>act(s,'deadline'));s=act(s,'settle','B');
 assert.equal(overlayProjection(s,id).players[1].winner,true);
 assert.equal(initial.state.matches[0].attempts.length,0);
 assert.throws(()=>act(s,'settle','A'));
});
test('no premature reveal, 24h rematch, tied votes are visible only after closure',()=>{
 let s=act(createRehearsal(16),'open');
 assert.deepEqual(overlayProjection(s,id).players.map(p=>p.votes),[null,null]);
 s=act(act(s,'deadline'),'settle','tie');
 assert.equal(overlayProjection(s,id).status,'rematch');assert.deepEqual(overlayProjection(s,id).players.map(p=>p.votes),[1,1]);
 s=act(s,'open');assert.equal(overlayProjection(s,id).remainingMs,24*H);assert.deepEqual(overlayProjection(s,id).players.map(p=>p.votes),[null,null]);
 s=act(act(s,'deadline'),'settle','A');
 assert.equal(overlayProjection(s,id).players[0].winner,true);
 assert.doesNotMatch(JSON.stringify(overlayProjection(s,id)),/videoId|channelId|fixture-0|V000000/);
});
for(const size of [16,32,64])test('completed archive and podium '+size,()=>{
 let s=createRehearsal(size);assert.equal(archiveProjection(s),null);
 s=act(act(act(s,'open'),'deadline'),'settle','tie');
 while(operatorProjection(s).next){
  const m=operatorProjection(s).next;
  s=act(act(act(s,'open',null,m),'deadline',null,m),'settle','A',m);
 }
 const a=archiveProjection(s);assert.equal(a.size,size);assert.equal(a.matches,size);assert.equal(a.rematches,1);
 assert.equal(a.completedAt,(48*size+24)*H);assert.equal(new Set(Object.values(a.podium)).size,4);
 assert.equal(operatorProjection(s).next,null);
});
test('concurrent local matches share clock without early reveal',()=>{
 let s=createRehearsal(16);s=act(act(s,'open'),'open',null,'R1M2');
 s=act(s,'deadline');const q=operatorProjection(s).queue;
 assert.equal(q.awaiting.length,2);s=act(s,'settle','A');assert.equal(operatorProjection(s).queue.awaiting.length,1);
 assert.equal(overlayProjection(s,'R1M2').players[0].votes,null);
});
