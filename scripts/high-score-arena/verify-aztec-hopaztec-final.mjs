// Cold original-media Hopaztec replay. Real cabinet + evidence observer; no network or ranking.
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
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';

const root=resolve(import.meta.dirname,'../..'), hash=b=>createHash('sha256').update(b).digest('hex');
const digest='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const prefix=JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-level3-native-input.json'),'utf8'));
assert.equal(prefix.mediaSha256,digest);assert.equal(prefix.artifactId,17071722043);
assert.equal(prefix.expected.frame,13787);assert.equal(prefix.inputs.length,175);
for(const [i,e] of prefix.inputs.entries()){
 assert(Number.isInteger(e.frame)&&e.frame>=1&&e.frame<=prefix.expected.frame);
 assert([0,1,2,4,8,16].includes(e.mask));if(i)assert(e.frame>prefix.inputs[i-1].frame);
}
assert.equal(prefix.inputs.at(-1).mask,0);
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const catalogue=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));
assert.equal(catalogue.ownerRedistributionAttested,true);
assert.deepEqual(catalogue.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,digest,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));
assert.equal(crt.length,65728);assert.equal(hash(crt),digest);
const roms={};
for(const spec of HOSTED_C64_ROMS){
 const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));
 assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;
}

const routeFile=readFileSync(resolve(root,'tests/fixtures/aztec-hopaztec-first-final.txt'));
assert.equal(hash(routeFile),'47002c9aacb0a45e5839139ac55fff5fe40f573ebde6211746bd0b065c00f3e2');
const route=routeFile.toString('utf8').trim().split(/\r?\n/).map(line=>{
 assert(/^\d+ \d+$/.test(line));const [frames,mask]=line.split(' ').map(Number);
 assert(frames>=1&&mask>=0&&mask<=31&&(mask&3)!==3&&(mask&12)!==12);return {frames,mask};
});
assert.equal(route.length,146);assert.equal(route.reduce((sum,x)=>sum+x.frames,0),28582-prefix.expected.frame);
const machine=new C64Machine();machine.loadROMs(roms);assert.equal(machine.loadCartridge(crt).hwType,19);
const attrs=new Map(),panels=[],below=[];
const node=()=>({textContent:'',children:[],removed:false,append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},remove(){this.removed=true;},setAttribute(){}});
const doc={createElement:node};
const stage={ownerDocument:doc,append(...items){panels.push(...items);},insertAdjacentElement(position,item){assert.equal(position,'afterend');below.push(item);return item;},hasAttribute:key=>attrs.has(key),getAttribute:key=>attrs.get(key),setAttribute:(key,value)=>attrs.set(key,value),removeAttribute:key=>attrs.delete(key)};
const entry={id:'owner-crt-more-aztec-challenge',title:'Aztec Challenge',format:'crt',filename:'aztec-challenge.crt',url:'/emulator/c64/media/cartridge-replacements/aztec-challenge.crt',bytes:crt.length,sha256:digest,approved:true};
const noRanked=()=>{throw Error('Local Aztec must never load a ranked transport');};
const cabinet=await mountFutureCabinet({entry,bytes:crt,stage,doc,isCurrent:()=>true,getMachine:()=>machine,load:async()=>({remove(){}}),rankedEnabled:false,loadPilot:noRanked,loadRanked:noRanked});
assert(cabinet);const [panel,board]=panels;
assert.equal(panel.children[2].textContent,'WAITING FOR SCORE');
assertAztecClosedBoard(board);assertAztecClosedBoard(below.at(-1));
const observer=createAztecFirstGauntletBoundary();
let frame=0,lastDeaths=0,display=null,first=null;const losses=[],events=[];
const expectedFinal={kind:'aztec-fifth-challenge-evidence',score:4680,frame:27633,stableFrames:25,verified:false,eligibleForSubmission:false};
function step(mask){
 frame++;if(frame===950||frame===958)machine.cia1.setKey(...KEY_MAP.F1,frame===950);
 machine.joyPort1=255;machine.joyPort2=255^mask;assert.equal(machine.runFrame(),true);
 const ram=machine.mem.ram,r=machine.vic2.regs,screenBase=(machine.cia2.vicBank+((r[24]>>>4)*1024))&65535;
 const vic={d011:r[17],d016:r[22],d018:r[24]};
 if(frame>=940){
  const event=observer.observe({ram,screenBase,vic,frame,ran:true});
  assert.notEqual(observer.phase,'invalid',`Native boundary failed at frame ${frame}`);
  if(event){events.push(event);assert.equal(frame,27633);assert.deepEqual(event,expectedFinal);first=event;}
  if(frame<27633){assert.equal(observer.final,null);assert.equal(event,null);}
  else assert.strictEqual(observer.final,first);
 }
 if(frame>13787&&ram[2]!==lastDeaths){losses.push({frame,from:lastDeaths,to:ram[2],stage:ram[3]});lastDeaths=ram[2];}
 display=readAztecLocalScore(ram,screenBase,vic);cabinet.observe(ram,{ran:true});
 const status=panel.children[2].textContent;
 if(frame<27633)assert(!status.startsWith('FIRST FINAL'));
 else {
  assert.equal(status,'FIRST FINAL · 4,680 · NOT SUBMITTED');
  assert.equal(panel.children[0].textContent,'FIRST FINAL SCORE');
  assert.equal(panel.children[1].textContent,'4,680');
 }
 assertAztecClosedBoard(board);assertAztecClosedBoard(below.at(-1));
 if(frame===21118)assert.deepEqual(observer.verminClear,{kind:'aztec-vermin-clear-evidence',level:5,phase:1,score:4570,deaths:2,frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 if(frame===21222)assert.equal(hash(ram),'f833616e27f76524501226024e78e3b0e763f0855e0a7e21291234b30cd32080');
 if(frame===21239){assert.equal(observer.phase,'level5-active');assert.deepEqual(display,{kind:'live-ram',selectedPlayers:1,players:[{slot:1,score:4570}]});}
 if(frame===27605)assert.equal(observer.phase,'level5-returning');
 if(frame===27607)assert.equal(observer.phase,'level5-reset-return');
 if(frame===27609){assert.equal(observer.phase,'level5-confirming');assert.deepEqual(display.players,[{slot:1,score:4680,level:5,phase:1}]);}
 if(frame===28469)assert.deepEqual(display.players,[{slot:1,score:4740,level:5,phase:1}]);
}
let cursor=0,mask=0;
while(frame<prefix.expected.frame){
 if(prefix.inputs[cursor]?.frame===frame+1)mask=prefix.inputs[cursor++].mask;
 step(mask);
}
assert.equal(observer.phase,'stairs-cleared');assert.equal(hash(machine.mem.ram),prefix.expected.ramSha256);
for(const block of route)for(let i=0;i<block.frames;i++)step(block.mask);
assert.equal(frame,28582);
assert.deepEqual(losses,[
 {frame:16146,from:0,to:1,stage:52},{frame:17016,from:1,to:2,stage:52},{frame:21092,from:2,to:0,stage:53},
 ...[26005,26725,27225,27415,27605].map((frame,i)=>({frame,from:i,to:i+1,stage:53})),{frame:27607,from:5,to:0,stage:53},
 ...[27889,27989,28175,28274,28465].map((frame,i)=>({frame,from:i,to:i+1,stage:53})),{frame:28467,from:5,to:0,stage:53}
]);
assert.deepEqual(events,[expectedFinal]);assert.equal(observer.phase,'completed');
assert.deepEqual(display,{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:4740,level:5,phase:1}]});
assert.equal(hash(machine.mem.ram),'747a614648150a284b5791778c01190150fae9a6c4a58e4f68e919e50407e635');
console.log('Native Hopaztec final:',JSON.stringify(first),'Continued native score 4740; cabinet still 4680. No rank or submission.');
cabinet.dispose();assert(panel.removed&&board.removed);assert(!stage.hasAttribute('data-ccg-arena-frame'));
