// Verify reproducible native CRT cabinet evidence. No ranking qualification.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';

const profiles={
 mixed:{end:18390,fifth:17986,reset:17988,card:17991,final:18015,score:3930,
  losses:[16075,16598,17029,17550,17986],
  ram:'02a0661c3b9d45a2b89ffdc26b26bb6ec1d9c365d7ff7ce0e936e7a383b799ab',
  motion:'55239ec2dc3a852ce28235680d0f91b3096c7270674946ee600e0146a5dc7abe',
  image:'d631ed8981d00f9ae7dd68b350a3847b2a31b0d1056359c1090abdf41e92f849',
  input:'eb3d4c58cea5c0e1642045360ae06c92b60483a1ec15e957491ea1389a503e19'},
 adaptive:{end:20945,fifth:20815,reset:20818,card:20820,final:20844,score:4100,
  losses:[16142,17140,17367,17723,20815],
  ram:'0330d9fd91cda349742accdfa81cffd3386c60de03f256f7d0bcfa1113547b0b',
  motion:'822f66c7f3690575b9cee6ae681ca92e7e04d0a561c30cd2787c75813808a591',
  image:'db1538d200b53cf2b02241cd61a68e8702a7645061fd584ce5e2fd2f29df22ec',
  input:'847952d0314832f3cd82b6c7b61be32510302c9d7c3463fcf6ffd6131dd4e7b8'}
};
const [dir,route]=process.argv.slice(2);
assert(dir&&Object.hasOwn(profiles,route),'Usage: verify-aztec-vermin-cabinet-trace.mjs TRACE_DIR mixed|adaptive');
const p=profiles[route];
const read=name=>readFileSync(resolve(dir,name));
const sha=b=>createHash('sha256').update(b).digest('hex');
const rows=name=>read(name).toString('utf8').trim().split('\n').map(JSON.parse);
assert.equal(sha(read('motion.jsonl')),p.motion);
assert.equal(sha(read('current.ppm')),p.image);
assert.equal(sha(read('inputs.txt')),p.input);
const fixture=readFileSync(new URL(`../../tests/fixtures/aztec-vermin-${route}-five-losses.txt`,import.meta.url));
assert.equal(sha(fixture),p.input);
const input=fixture.toString('utf8').trim().split(/\r?\n/).map(line=>{
 const [frames,mask]=line.trim().split(/\s+/).map(Number);return {frames,mask};
});
const trace=JSON.parse(read('trace.json'));
assert.deepEqual(trace.inputs,input);
assert.equal(trace.frame,p.end);assert.equal(trace.ramSha256,p.ram);
assert.equal(trace.evidenceOnly,true);assert.equal(trace.level4Qualified,false);
assert.deepEqual(trace.losses,p.losses.map((frame,i)=>({frame,from:i,to:i+1,stage:52})).concat({frame:p.reset,from:5,to:0,stage:52}));
assert.equal(trace.observerPhase,'completed');
assert.equal(trace.templeClear.score,3760);
assert.deepEqual(trace.finalEvents,[{kind:'aztec-fourth-challenge-evidence',score:p.score,frame:p.final,stableFrames:25,verified:false,eligibleForSubmission:false}]);
assert.equal(trace.cabinetFirstFrame,p.final);
assert.equal(trace.cabinetStatus,`FIRST FINAL · ${p.score.toLocaleString('en-GB')} · NOT SUBMITTED`);
const motion=rows('motion.jsonl'),transitions=rows('transitions.jsonl');
assert.equal(motion.length,p.end-13787);
for(const [i,row] of motion.entries())assert.equal(row[0],13788+i);
for(let i=1;i<transitions.length;i++)assert(transitions[i].frame>transitions[i-1].frame);
const at=f=>{const r=transitions.find(x=>x.frame===f);assert(r,`Missing transition ${f}`);return r;};
const code=['a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10','f818b56069109560b56169009561b56269009562b56369009563'];
const scroll=transitions.filter(r=>r.frame>=15316&&r.frame<p.fifth);
assert.deepEqual([...new Set(scroll.map(r=>r.vic.d016))].sort((a,b)=>a-b),[208,209,210,211,212,213,214,216]);
for(const r of scroll){
 assert.equal(r.kind,'live-ram');assert.equal(r.stage,52);assert.equal(r.players,1);
 assert.equal(r.screenBase,1024);assert.equal(r.vic.d011,27);assert.equal(r.vic.d018,30);
 assert(r.deaths>=0&&r.deaths<=4);
 assert.deepEqual(r.packed,[96,55,0,0,0,0,0,0]);
}
for(const r of transitions.filter(r=>r.frame>=15316))assert.deepEqual(r.scoreCode,code);
assert.deepEqual(at(p.fifth).vic,{d011:27,d016:192,d018:20});assert.equal(at(p.fifth).deaths,5);
assert.deepEqual(at(p.reset).vic,{d011:27,d016:200,d018:20});assert.equal(at(p.reset).deaths,0);
assert.deepEqual(at(p.card).card,[{slot:1,score:p.score,level:4,phase:1}]);
assert.equal(p.final,p.card+24);
console.log(`Vermin ${route}: native hashes, ${scroll.length} active transitions, boundary and local cabinet final ${p.score} passed; not ranked.`);
