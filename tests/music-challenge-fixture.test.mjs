import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createFixtureChallenge, FIXTURES, ROUND_MS, PUBLIC_RELEASE_ENABLED} from '../scripts/music-challenge/engine.mjs';
function setup(rounds=5){let time=0;const game=createFixtureChallenge({rounds,random:()=>.5,clock:()=>time});return {game,advance:n=>time+=n,set:n=>time=n};}
const correctId=cue=>FIXTURES.find(f=>f.pulses===cue.pulses).id;
test('release and submissions remain disabled',()=>{assert.equal(PUBLIC_RELEASE_ENABLED,false);assert.equal(setup().game.tick().eligibleForSubmission,false);});
test('five rounds are distinct with four distinct choices and one correct answer',()=>{const {game}=setup();const seen=new Set();for(let i=0;i<5;i++){const s=game.next(),id=correctId(game.cue());assert.equal(new Set(s.options.map(o=>o.id)).size,4);assert.equal(s.options.filter(o=>o.id===id).length,1);assert.ok(!seen.has(id));seen.add(id);assert.equal(game.answer(id).result.correct,true);}assert.equal(game.next().phase,'finished');});
test('duplicates cannot add score and next cannot skip a playing round',()=>{const {game}=setup();game.next();const id=correctId(game.cue());assert.equal(game.next().round,1);const a=game.answer(id);assert.equal(a.score,115);assert.equal(game.answer(id).score,a.score);});
test('timeout wins at exact deadline and stale answer cannot score',()=>{const {game,advance}=setup();game.next();const id=correctId(game.cue());advance(ROUND_MS);assert.equal(game.answer(id).result.answer,null);assert.equal(game.tick().score,0);assert.equal(game.cue(),null);});
test('replay and backwards clock do not extend deadline',()=>{const {game,advance,set}=setup();game.next();advance(5000);game.cue();assert.equal(game.tick().remainingMs,10000);set(1000);assert.equal(game.tick().remainingMs,10000);set(15000);assert.equal(game.tick().phase,'revealed');});
test('invalid answers ignored, incorrect answers score zero',()=>{const {game}=setup();const s=game.next(),id=correctId(game.cue());assert.equal(game.answer('unknown').phase,'playing');assert.equal(game.answer(s.options.find(o=>o.id!==id).id).score,0);});
test('invalid rounds and random sources rejected',()=>{assert.throws(()=>setup(0),RangeError);assert.throws(()=>setup(7),RangeError);assert.throws(()=>createFixtureChallenge({random:()=>1}),RangeError);});
test('speed score bounded and final stable',()=>{const {game,advance}=setup(1);game.next();const id=correctId(game.cue());advance(14999);assert.equal(game.answer(id).score,100);assert.equal(game.next().phase,'finished');assert.equal(game.next().score,100);});
