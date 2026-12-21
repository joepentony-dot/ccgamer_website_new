#!/usr/bin/env node
// Offline evidence only. Never enables a ranked attempt or submits a score.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

// node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-level6-five-losses.txt --trace-score-code
// node scripts/high-score-arena/verify-aztec-level6.mjs NEW_DIR
const dir=process.argv[2];
assert(dir,'Replay directory required');
const read=name=>readFileSync(resolve(dir,name),'utf8');
const digest=s=>createHash('sha256').update(s).digest('hex');
const rows=s=>s.trimEnd().split('\n').map(line=>JSON.parse(line));
const inputs=read('inputs.txt'),motion=read('motion.jsonl'),changes=read('transitions.jsonl');
assert.equal(digest(inputs),'8b6c1eb588ed4fb6eaf0b5b533d100a4d1847696972fabae6be21832bb1cdb6e','unexpected joystick route');
const state=JSON.parse(read('trace.json'));
assert.equal(state.evidenceOnly,true);
assert.equal(state.frame,34977);
assert.equal(state.ramSha256,'a97416747e15f9018a1362936941a9dba3ef5bedc9ea1fe2064d61a903f841c1');
const card=[{slot:1,score:5410,level:6,phase:1}];
assert.deepEqual(state.display.players,card);
const losses=[32833,33332,33832,34332,34831];
const frames=rows(motion);
assert.equal(frames.length,21190);
for(const [i,[frame,,stage,count]] of frames.entries()){
 assert.equal(frame,13788+i);
 if(frame<32311)continue;
 assert.equal(stage,54);
 assert.equal(count,frame>=34833?0:losses.filter(f=>f<=frame).length,'loss counter at '+frame);
}
const transitions=rows(changes).filter(x=>x.frame>=32311);
assert.deepEqual(transitions.map(x=>x.frame),[32311,32313,32350,...losses,34833,34835]);
for(const x of transitions){
 assert.equal(x.players,1);
 assert.equal(x.stage,54);
 assert.equal(x.screenBase,1024);
 assert.deepEqual(x.packed,[x.frame>=34833?16:0,84,0,0,0,0,0,0]);
 assert.deepEqual(x.vic,{d011:27,d016:x.frame>=32350&&x.frame<34833?216:200,d018:x.frame>=32350&&x.frame<34831?28:20});
 assert.deepEqual(x.card,x.frame===32313?[{...card[0],score:5400}]:x.frame===34835?card:null);
}
assert.equal(digest(motion),'cd81385dbacaadbc727f7029824fe97e7587d0fd2474aeae070315c6de7dae7a','motion mismatch');
// Main and the Vermin reader candidate differ only in the Level 4 live-ram
// label on 5508 scrolling frames. Pin both complete files, including RAM hashes.
assert.ok([
 '9c3f719f8357507b235e0161aa9bd87387d49e063e239620b4fd83705ba6e0ba',
 '7290885f5d7fa837c44dde90bb56f05fdb01be0f9a46cb772b2e26ce777c19a2'
].includes(digest(changes)),'transition or score code mismatch');
console.log('Level 6 replay matched. Fifth loss 5400, return card 5410, 25th card frame 34859. Evidence only.');
