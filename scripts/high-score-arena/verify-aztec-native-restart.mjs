// Original-media local cabinet qualification. No rankings, network, game
// injection, snapshot restore, or browser-layout/authenticated backend claims.
import assert from 'node:assert/strict';
import {assertAztecClosedBoard} from './aztec-native-closed-board.mjs';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {mountFutureCabinet} from '../../js/ccg-c64/arena/view/future-cabinet.mjs';

const root=resolve(import.meta.dirname,'../..'),hash=b=>createHash('sha256').update(b).digest('hex');
const digest='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const catalogue=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));
assert.equal(catalogue.ownerRedistributionAttested,true);
assert.deepEqual(catalogue.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,digest,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));
assert.equal(crt.length,65728);assert.equal(hash(crt),digest);
const roms={};for(const spec of HOSTED_C64_ROMS){
 const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));
 assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;
}
// Real cabinet and score tracker, minimal local DOM for text assertions.
const attrs=new Map(),panels=[],below=[];
const node=()=>({textContent:'',children:[],removed:false,append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},remove(){this.removed=true;},setAttribute(){}});
const doc={createElement:node};
const stage={ownerDocument:doc,append(...items){panels.push(...items);},insertAdjacentElement(position,item){assert.equal(position,'afterend');below.push(item);return item;},hasAttribute:key=>attrs.has(key),getAttribute:key=>attrs.get(key),setAttribute:(key,value)=>attrs.set(key,value),removeAttribute:key=>attrs.delete(key)};
const entry={id:'owner-crt-more-aztec-challenge',title:'Aztec Challenge',format:'crt',filename:'aztec-challenge.crt',url:'/emulator/c64/media/cartridge-replacements/aztec-challenge.crt',bytes:crt.length,sha256:digest,approved:true};
async function load(){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 const n=panels.length;
 const cabinet=await mountFutureCabinet({entry,bytes:crt,stage,doc,isCurrent:()=>true,getMachine:()=>m,load:async()=>({remove(){}}),rankedEnabled:false});
 assert(cabinet);assert.equal(stage.getAttribute('data-ccg-arena-frame'),'aztec-challenge');
 const [panel,board]=panels.slice(n);
 assert.equal(panel.children[1].textContent,'—');
 assert.equal(panel.children[2].textContent,'WAITING FOR SCORE');
 assertAztecClosedBoard(board);assertAztecClosedBoard(below.at(-1));
 let frame=0,priorDeaths=0;
 const losses=[],finals=[];
 let previous='';
 function step(mask=0,extraF1=null){
  frame++;
  if(frame===950||frame===958)m.cia1.setKey(...KEY_MAP.F1,frame===950);
  if(extraF1!==null)m.cia1.setKey(...KEY_MAP.F1,extraF1);
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,r=m.vic2.regs,screenBase=(m.cia2.vicBank+((r[24]>>>4)*1024))&65535;
  const vic={d011:r[17],d016:r[22],d018:r[24]};
  const score=readAztecLocalScore(ram,screenBase,vic);
  cabinet.observe(ram,{ran:true});
  if(ram[3]===0x31&&ram[8]===1&&ram[2]!==priorDeaths){
   losses.push({frame,from:priorDeaths,to:ram[2]});priorDeaths=ram[2];
  }
  const status=panel.children[2].textContent;
  if(status.startsWith('FIRST FINAL')&&status!==previous)finals.push({frame,status});
  previous=status;return {score,status,frame};
 }
 function dispose(){cabinet.dispose();assert.equal(panel.removed,true);assert.equal(board.removed,true);assert(!stage.hasAttribute('data-ccg-arena-frame'));}
 return {m,panel,step,dispose,losses,finals};
}
const first=await load();let sample;
for(let f=1;f<=4500;f++){
 const mask=(f>=1000&&f<1029)||(f>=1525&&f<1555)?16:0;
 sample=first.step(mask,f===1455?true:f===1463?false:null);
 if(f<1425)assert(!sample.status.startsWith('FIRST FINAL'));
 else {assert.equal(sample.status,'FIRST FINAL · 10 · NOT SUBMITTED');assert.equal(first.panel.children[0].textContent,'FIRST FINAL SCORE');assert.equal(first.panel.children[1].textContent,'10');}
}
assert.deepEqual(first.finals,[{frame:1425,status:'FIRST FINAL · 10 · NOT SUBMITTED'}]);
assert.deepEqual(sample.score,{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:20,level:1,phase:1}]});
assert.equal(hash(first.m.mem.ram),'74acfcaa090cce9e39e110ced8918455cd049e29822ee736f1cf46c7f0798040');
assert.equal(first.losses.filter(x=>x.to===5).length,2);
assert.equal(first.losses.find(x=>x.to===5).frame,1396);
first.dispose();
console.log('First native game: F1/fire continuation raised score to 20; first final stayed 10.');
// A fresh normal cartridge load and cabinet mount—not a scorecard-based
// guess—must start with no previous result. Replay one real early jump.
const second=await load();
for(let f=1;f<=2200;f++){
 const mask=f>=1000&&f<1029?16:f>=1084&&f<1104?1:0;
 sample=second.step(mask);
 if(f>=1641){assert.equal(sample.status,'FIRST FINAL · 20 · NOT SUBMITTED');assert.equal(second.panel.children[0].textContent,'FIRST FINAL SCORE');assert.equal(second.panel.children[1].textContent,'20');}
}
assert.deepEqual(second.finals,[{frame:1641,status:'FIRST FINAL · 20 · NOT SUBMITTED'}]);
assert.deepEqual(second.losses,[1341,1408,1474,1543,1612].map((frame,i)=>({frame,from:i,to:i+1})).concat({frame:1615,from:5,to:0}));
assert.deepEqual(sample.score,{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:20,level:1,phase:1}]});
assert.equal(hash(second.m.mem.ram),'409b395211b924a91ba6c780fa47c53f9cdebb08cc81448740b54abc8d171e47');
console.log('Second fresh native load:',JSON.stringify({losses:second.losses,finals:second.finals,score:sample.score,ramSha256:hash(second.m.mem.ram)}));
second.dispose();

// A single uninterrupted cartridge session can return to the same challenge
// repeatedly. Neither F1 nor subsequent FIRE/death cycles is a new attempt.
// Use the recorded native inputs (one-based frame, exclusive end); no reset.
const continued=await load();
const scorecards=new Map([[1401,10],[2106,20],[2810,30],[3517,40]]);
const windows=[[1000,1029],[1700,1820],[2400,2520],[3100,3220]];
for(let f=1;f<=3600;f++){
 const mask=windows.some(([start,end])=>f>=start&&f<end)?16:0;
 sample=continued.step(mask,f===1500?true:f===1508?false:null);
 if(scorecards.has(f))assert.deepEqual(sample.score,{
  kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:scorecards.get(f),level:1,phase:1}]
 },'native scorecard at frame '+f);
 if(f<1425)assert(!sample.status.startsWith('FIRST FINAL'));
 else {
  assert.equal(sample.status,'FIRST FINAL · 10 · NOT SUBMITTED');
  assert.equal(continued.panel.children[0].textContent,'FIRST FINAL SCORE');
  assert.equal(continued.panel.children[1].textContent,'10');
 }
}
assert.deepEqual(continued.losses.filter(x=>x.to===5).map(x=>x.frame),[1396,2101,2806,3512]);
assert.deepEqual(continued.finals,[{frame:1425,status:'FIRST FINAL · 10 · NOT SUBMITTED'}]);
continued.dispose();
console.log('Uninterrupted native continuation: four fifth-loss scorecards 10/20/30/40, exactly one first final 10.');
