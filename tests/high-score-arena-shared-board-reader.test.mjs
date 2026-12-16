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
