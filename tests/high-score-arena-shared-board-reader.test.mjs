import test from 'node:test';
import assert from 'node:assert/strict';
import {createArenaBoardReader} from '../js/ccg-c64/arena/client/arena-board-reader.mjs';
test('shared reader coalesces reads, ignores stale replies and disposes once',async()=>{
 let resolvers=[],opened=0,closed=0,shown=[];
 const reader=createArenaBoardReader({openTransport:()=>{opened++;return {board:()=>new Promise(r=>resolvers.push(r)),close:()=>closed++}},onBoard:r=>shown.push(r)});
 const p=reader.read();await Promise.resolve();assert.equal(opened,1);
 assert.equal(reader.read(),p);
 reader.publish([{score:300}]);resolvers.shift()([{score:150}]);await Promise.resolve();
 assert.deepEqual(shown,[[{score:300}]]);assert.equal(opened,2);
 resolvers.shift()([{score:400}]);await p;
 assert.deepEqual(shown.at(-1),[{score:400}]);assert.equal(closed,2);
 const z=reader.read();await Promise.resolve();reader.dispose();resolvers.shift()([{score:500}]);await z;
 assert.deepEqual(shown.at(-1),[{score:400}]);assert.equal(closed,3);assert.equal(await reader.read(),false);
});
test('dispose before scheduled read does not open transport',async()=>{
 let opened=0;const reader=createArenaBoardReader({openTransport:()=>{opened++;return null;}});
 const p=reader.read();reader.dispose();assert.equal(await p,false);assert.equal(opened,0);
});
test('failed read preserves board and next request recovers',async()=>{
 let reads=0,closed=0,shown=[];
 const reader=createArenaBoardReader({openTransport:()=>({board:async()=>{if(++reads===1)throw Error('offline');return [{score:300}]},close:()=>closed++}),onBoard:r=>shown.push(r)});
 reader.publish([{score:150}]);assert.equal(await reader.read(),false);assert.deepEqual(shown,[[{score:150}]]);
 assert.equal(await reader.read(),true);assert.deepEqual(shown.at(-1),[{score:300}]);assert.equal(closed,2);
});

import {createArenaTop5Host} from '../js/ccg-c64/arena/client/arena-top5-host.mjs';
import {createDropzoneTop5Host} from '../js/ccg-c64/arena/client/arena-top5-dropzone-host.mjs';
import {createObservedArenaHost} from '../js/ccg-c64/arena/client/arena-observed-host.mjs';
import {arenaScoreProfile} from '../js/ccg-c64/arena/client/arena-score-profiles.mjs';

// Isolate asynchronous reads after a receipt. Game boundaries are test inputs,
// never evidence of native gameplay. Only the in-memory transport is opened.
const turn=()=>new Promise(resolve=>setImmediate(resolve));
function fixture(game){
 const meta={ran:true,mask:0},score=75,reads=[],shown=[],bests=[],actions=[];
 const win=Object.assign(new EventTarget(),{location:{origin:'https://www.cheekycommodoregamer.co.uk'}});
 const gameKey='c64-'+game;
 const final={kind:arenaScoreProfile(gameKey).finalKind,score,stableFrames:25,verified:false,eligibleForSubmission:false};
 const receipt=status=>({status,verification:'community-unverified',publicRankingUpdated:status==='recorded'});
 const options={win,enabled:true,onBoard:rows=>shown.push(rows),onStatus:s=>{
  if(s.personalBest!==undefined)bests.push(s.personalBest);
 },makeTransport:()=>({
  enabled:true,close(){},async start(){actions.push('start');return receipt('started');},
  async finish(){actions.push('finish');return receipt('recorded');},
  async status(){actions.push('status');},async cancel(){actions.push('cancel');},
  board(limit){const d=Promise.withResolvers();reads.push({...d,limit});return d.promise;},
  async personalBest(){return {score,achievedAt:'2026-12-27T00:00:00Z'};}
 })};
 let host,play;
 if(game==='crossfire-sierra-online'){
  const observer={sawGameOver:true,phase:'completed'};
  host=createArenaTop5Host({...options,observer,prepareStart:async()=>true});
  play=async()=>{
   assert(await host.start('Player'));
   observer.phase='running';assert(host.frame(meta));observer.phase='completed';
   return host.complete(final);
  };
 }else if(game==='dropzone'){
  host=createDropzoneTop5Host(options);
  play=async()=>{
   host.observe({phase:'inactive',score:null},meta);
   assert(await host.start('Player'));
   host.observe({phase:'active',score:0},meta);
   host.observe({phase:'active',score},meta);
   for(let i=1;i<25;i++)host.observe({phase:'terminal',score},meta,i);
   return host.observe({phase:'completed',score,justCompleted:true},meta,25);
  };
 }else{
  const observer={canArm:true,phase:'waiting',arm(){this.phase='running';return true;},
   reset(){this.phase='waiting';},observe(o){if(o===final){this.phase='completed';return o;}return null;}};
  host=createObservedArenaHost({...options,gameKey,observer,paradroidAdmission:game==='paradroid',aztecAdmission:game==='aztec-challenge'});
  play=async()=>{
   assert((await host.reserve('Player'))?.ready);assert(host.arm());
   host.observe(null,meta);return host.observe(final,meta);
  };
 }
 return {host,play,shown,reads,bests,actions};
}
for(const game of ['crossfire-sierra-online','dropzone','paradroid','aztec-challenge']){
 for(const order of ['manual first','settlement first','failed newer','empty newer','older returns first','across games']){
  test(game+' overlapping automatic and manual reads: '+order,async()=>{
   const {host,play,shown,reads,bests,actions}=fixture(game);
   const older=[{displayName:'Player',score:75}],newer=[{displayName:'Other',score:100},...older];
   try{
    const manualFirst=order==='manual first'||order==='across games';
    const first=manualFirst?host.readBoard():play();await turn();
    assert.equal(reads.length,1);
    if(order==='across games'){
     const gameOne=play();await turn();
     reads[1].resolve(older);await gameOne;
    }
    const second=manualFirst?play():host.readBoard();await turn();
    const games=order==='across games'?2:1;
    assert.deepEqual(reads.map(r=>r.limit),Array(games+1).fill(10));
    const latest=reads.at(-1);
    if(order==='older returns first'){
     reads[0].resolve(older);await first;assert.deepEqual(shown,[older]);
     latest.resolve(newer);await second;assert.deepEqual(shown,[older,newer]);
    }else{
     if(order==='failed newer')latest.reject(Error('offline'));
     else latest.resolve(order==='empty newer'?[]:newer);
     await second;
     reads[0].resolve(older);await first;
     const expected=order==='empty newer'?[]:order==='failed newer'?older:newer;
     assert.deepEqual(shown,games===2?[older,newer]:[expected]);
    }
    assert.deepEqual(bests,Array(games).fill(75));
    assert.deepEqual(actions,Array(games).fill(['start','finish']).flat());
   }finally{host.dispose();}
  });
 }
}
