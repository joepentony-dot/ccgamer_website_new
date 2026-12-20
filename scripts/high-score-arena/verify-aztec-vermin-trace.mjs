#!/usr/bin/env node
// Read-only evidence verifier for the original cartridge's Temple clear and
// initial Vermin scrolling modes. Nothing here authorizes a ranked attempt.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
const dir=process.argv[2];assert(dir,'Trace directory required');
const five=process.argv[3]==='--five-losses';
const end=five?20390:17390;
const read=name=>readFileSync(resolve(dir,name),'utf8');
const trace=JSON.parse(read('trace.json'));
const transitions=read('transitions.jsonl').trim().split('\n').map(JSON.parse);
const motion=read('motion.jsonl').trim().split('\n').map(JSON.parse);
const fixture=readFileSync(new URL(five?'../../tests/fixtures/aztec-vermin-five-losses.txt':'../../tests/fixtures/aztec-vermin-three-losses.txt',import.meta.url),'utf8').trim().split(/\r?\n/).filter(Boolean).map(line=>{const [frames,mask]=line.trim().split(/\s+/).map(Number);return {frames,mask};});
assert.deepEqual(trace.inputs,fixture);
assert.equal(trace.evidenceOnly,true);assert.equal(trace.level4Qualified,false);
assert.equal(trace.frame,end);
assert.equal(trace.ramSha256,five?'0145d6973cd2c79c87d9a464d81ebf3a5f5107f822f6f76d9a8e247e6c2a16c0':'a1f5fb380668642819eb57c2d11e90c06b6bbf4e534c10aff7118591e313d8f4');
if(five)assert.deepEqual(trace.display,{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:3910,level:4,phase:1}]});
else assert.equal(trace.display,null);
const losses=(five?[16075,16470,17096,17502,17908]:[16075,16470,17096]).map((frame,i)=>({frame,from:i,to:i+1,stage:52}));
if(five)losses.push({frame:17911,from:5,to:0,stage:52});
assert.deepEqual(trace.losses,losses);
assert.equal(motion.length,end-13787);
for(const [i,row] of motion.entries())assert.equal(row[0],13788+i);
assert.equal(motion.find(row=>row[0]===15151)[3],0);
assert.deepEqual(motion.at(-1).slice(0,4),[end,0,52,five?0:3]);
for(let i=1;i<transitions.length;i++)assert(transitions[i].frame>transitions[i-1].frame);
const at=frame=>{const row=transitions.find(x=>x.frame===frame);assert(row,`Missing transition ${frame}`);return row;};
const check=(frame,stage,deaths,d016,d018,packed,kind)=>{
 const row=at(frame);assert.equal(row.screenBase,1024);assert.deepEqual(row.vic,{d011:27,d016,d018});assert.equal(row.stage,stage);assert.equal(row.players,1);assert.equal(row.deaths,deaths);assert.deepEqual(row.packed,packed);assert.equal(row.kind,kind);return row;
};
const temple=[96,38,0,0,0,0,0,0],vermin=[96,55,0,0,0,0,0,0];
check(15128,51,0,216,20,temple,null);
check(15130,52,0,200,20,vermin,null);
const card=check(15133,52,0,200,20,vermin,'scorecard');
assert.deepEqual(card.card,[{slot:1,score:3760,level:4,phase:1}]);
check(15315,52,0,200,20,vermin,null);
check(15316,52,0,216,30,vermin,'live-ram');
const scroll=transitions.filter(row=>row.frame>=15316&&(!five||row.frame<17908));
assert.deepEqual([...new Set(scroll.map(r=>r.vic.d016))].sort((a,b)=>a-b),[208,209,210,211,213,214,216]);
for(const row of scroll){assert.equal(row.stage,52);assert.equal(row.players,1);assert.equal(row.screenBase,1024);assert.equal(row.vic.d011,27);assert.equal(row.vic.d018,30);assert.deepEqual(row.packed,vermin);assert(row.deaths>=0&&row.deaths<=(five?4:3));}
for(const loss of losses)assert.equal(at(loss.frame).deaths,loss.to);
if(five){
 const code=['a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10','f818b56069109560b56169009561b56269009562b56369009563'];
 for(const row of transitions.filter(r=>r.frame>=15316))assert.deepEqual(row.scoreCode,code);
 check(17908,52,5,192,20,vermin,null);
 check(17910,52,5,200,20,[128,55,0,0,0,0,0,0],null);
 const completed=[16,57,0,0,0,0,0,0];
 check(17911,52,0,200,20,completed,null);
 const final=check(17913,52,0,200,20,completed,'scorecard');
 assert.deepEqual(final.card,[{slot:1,score:3910,level:4,phase:1}]);
 assert.equal(transitions.at(-1).frame,17913);
 console.log('Vermin native evidence verified: fifth loss, score increases from 3760 via 3780 to 3910, stable return; no ranking qualification.');
}else console.log('Vermin evidence verified: 3760 points, Temple clearance, seven observed scroll modes, three losses; no terminal or ranking qualification.');
