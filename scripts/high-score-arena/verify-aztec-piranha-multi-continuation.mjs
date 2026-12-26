// Cold original-media sixth-challenge first-final replay and continuation. Real cabinet + observer; no ranking.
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

const routeFile=readFileSync(resolve(root,'tests/fixtures/aztec-hopaztec-clear.txt'));
assert.equal(hash(routeFile),'d63801a6d79eb24c07f75f6ad296e12a89f162e3b636029827840cf257ea4761');
const route=routeFile.toString('utf8').trim().split(/\r?\n/).map(line=>{
 assert(/^\d+ \d+$/.test(line));const [frames,mask]=line.split(' ').map(Number);
 assert(frames>=1&&mask>=0&&mask<=31&&(mask&3)!==3&&(mask&12)!==12);return {frames,mask};
});
assert.equal(route.length,158);assert.equal(route.reduce((sum,x)=>sum+x.frames,0),24458-prefix.expected.frame);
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
const expectedFinal={kind:'aztec-sixth-challenge-evidence',score:5460,stableFrames:25,verified:false,eligibleForSubmission:false};
function step(mask){
 frame++;if(frame===950||frame===958)machine.cia1.setKey(...KEY_MAP.F1,frame===950);
 machine.joyPort1=255;machine.joyPort2=255^mask;assert.equal(machine.runFrame(),true);
 const ram=machine.mem.ram,r=machine.vic2.regs,screenBase=(machine.cia2.vicBank+((r[24]>>>4)*1024))&65535;
 const vic={d011:r[17],d016:r[22],d018:r[24]};
 if(frame>=940){
  const event=observer.observe({ram,screenBase,vic,frame,ran:true});
  if(event){const {frame:finalFrame,...actual}=event;assert.deepEqual(actual,expectedFinal);assert.equal(finalFrame,frame);assert.equal(frame,28028);assert.equal(losses.filter(x=>x.stage===54&&x.to===5).length,1);first=event;events.push(event);console.log('Observed adaptive final',JSON.stringify(event));}
  assert.notEqual(observer.phase,'invalid',`Native boundary failed at frame ${frame}`);
  if(!first)assert.equal(observer.final,null);
  else assert.strictEqual(observer.final,first);
  if(frame<24378)assert.equal(observer.hopaztecClear,null);
 }
 if(frame>13787&&ram[2]!==lastDeaths){losses.push({frame,from:lastDeaths,to:ram[2],stage:ram[3]});lastDeaths=ram[2];}
 display=readAztecLocalScore(ram,screenBase,vic);cabinet.observe(ram,{ran:true});
 if(!first)assert(!panel.children[2].textContent.startsWith('FIRST FINAL'));
 else {assert.equal(panel.children[2].textContent,'FIRST FINAL · 5,460 · NOT SUBMITTED');assert.equal(panel.children[1].textContent,'5,460');assert.equal(panel.children[0].textContent,'FIRST FINAL SCORE');}
 assertAztecClosedBoard(board);assertAztecClosedBoard(below.at(-1));
 const continuationCards={28004:5460,34264:5840,37638:6000,40691:6100};
 if(Object.hasOwn(continuationCards,frame))assert.deepEqual(display,{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:continuationCards[frame],level:6,phase:1}]});
 if(frame===21864)assert.deepEqual(observer.verminClear,{kind:'aztec-vermin-clear-evidence',level:5,phase:1,score:4350,deaths:4,frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 if(frame===24350)assert.equal(observer.phase,'level5-success-returning');
 if(frame===24352)assert.equal(observer.phase,'level5-success-reset');
 if(frame===24354){assert.equal(observer.phase,'level5-success-confirming');assert.deepEqual(display.players,[{slot:1,score:5250,level:6,phase:1}]);}
 if(frame===24463){assert.equal(observer.phase,'level6-active');assert.equal(display.kind,'live-ram');}
 if(frame===24378)assert.deepEqual(observer.hopaztecClear,{kind:'aztec-hopaztec-clear-evidence',level:6,phase:1,score:5250,deaths:1,frame,stableFrames:25,verified:false,eligibleForSubmission:false});
}
let cursor=0,mask=0;
while(frame<prefix.expected.frame){
 if(prefix.inputs[cursor]?.frame===frame+1)mask=prefix.inputs[cursor++].mask;
 step(mask);
}
assert.equal(observer.phase,'stairs-cleared');assert.equal(hash(machine.mem.ram),prefix.expected.ramSha256);
for(const block of route)for(let i=0;i<block.frames;i++)step(block.mask);
assert.equal(frame,24458);
assert.deepEqual(losses,[
 {frame:16142,from:0,to:1,stage:52},{frame:17140,from:1,to:2,stage:52},{frame:17367,from:2,to:3,stage:52},{frame:17723,from:3,to:4,stage:52},{frame:21838,from:4,to:0,stage:53},
 {frame:22211,from:0,to:1,stage:53},{frame:24352,from:1,to:0,stage:54}
]);
assert.equal(observer.phase,'hopaztec-cleared');
assert.deepEqual(display,{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:5250,level:6,phase:1}]});
assert.equal(hash(machine.mem.ram),'8e4ad6972b676229f92b10a724174ac1bffe2626dccc309d5be6dfbf319191fc');
// Replay captured joystick-only adaptive swimming route; no policy or snapshots at replay time.
const tail=readFileSync(resolve(root,'tests/fixtures/aztec-piranha-multi-continuation.txt'));
assert.equal(hash(tail), '2a83d0a2ec886a90758c0171d030d5c15b0f993a4dff070e51ed6e6b42768f7b');
let tailFrames=0;
for(const line of tail.toString('utf8').trim().split(/\r?\n/)){
 assert(/^\d+ \d+$/.test(line));const [n,m]=line.split(' ').map(Number);
 assert(n>=1&&n<=542&&m>=0&&m<=31&&(m&3)!==3&&(m&12)!==12);tailFrames+=n;
 for(let i=0;i<n;i++)step(m);
}
assert.equal(frame,24458+tailFrames);assert.equal(frame,40836);
assert.equal(events.length,1);assert.deepEqual(losses.slice(7),[{"frame":25106,"from":0,"to":1,"stage":54},{"frame":25868,"from":1,"to":2,"stage":54},{"frame":26235,"from":2,"to":3,"stage":54},{"frame":26571,"from":3,"to":4,"stage":54},{"frame":27999,"from":4,"to":5,"stage":54},{"frame":28001,"from":5,"to":0,"stage":54},{"frame":29159,"from":0,"to":1,"stage":54},{"frame":30021,"from":1,"to":2,"stage":54},{"frame":30596,"from":2,"to":3,"stage":54},{"frame":31740,"from":3,"to":4,"stage":54},{"frame":34259,"from":4,"to":5,"stage":54},{"frame":34262,"from":5,"to":0,"stage":54},{"frame":35072,"from":0,"to":1,"stage":54},{"frame":35790,"from":1,"to":2,"stage":54},{"frame":36447,"from":2,"to":3,"stage":54},{"frame":37231,"from":3,"to":4,"stage":54},{"frame":37633,"from":4,"to":5,"stage":54},{"frame":37636,"from":5,"to":0,"stage":54},{"frame":38445,"from":0,"to":1,"stage":54},{"frame":38728,"from":1,"to":2,"stage":54},{"frame":39475,"from":2,"to":3,"stage":54},{"frame":39802,"from":3,"to":4,"stage":54},{"frame":40686,"from":4,"to":5,"stage":54},{"frame":40688,"from":5,"to":0,"stage":54}]);assert.equal(observer.phase,'completed');
assert.equal(display?.kind,'scorecard');assert.equal(display.players[0].level,6);assert.equal(display.players[0].score,6100);
assert.equal(hash(machine.mem.ram),'acaa57e259e2b3d2cd016f0168f257b27128498d24e814e7def08f49e74ecc73');
console.log('Adaptive losses',JSON.stringify(losses.slice(7)),'retained',JSON.stringify(first));
cabinet.dispose();assert(panel.removed&&board.removed);assert(!stage.hasAttribute('data-ccg-arena-frame'));
