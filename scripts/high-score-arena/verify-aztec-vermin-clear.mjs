// Cold original-media replay; local evidence only, never a ranked result.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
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
const profiles={
 adaptive:{fixture:'aztec-vermin-clear.txt',inputSha:'4992f1be319fa86a2107b3bf55efc6c33ce0324a5f2dc1b9a4189ec8bde4d089',blocks:132,end:21968,reset:21838,score:4350,losses:[16142,17140,17367,17723],ramSha:'d5ef16d0e486f5d9c250bafd111742cc39487c4936133d5ae12d0343a7f00a83'},
 predictive:{fixture:'aztec-vermin-predictive-clear.txt',inputSha:'f1fd9eed56b682c4d1cfd5b8e33e92f00382f8459af0010d5fe3055b24b20071',blocks:101,end:21222,reset:21092,score:4570,losses:[16146,17016],ramSha:'f833616e27f76524501226024e78e3b0e763f0855e0a7e21291234b30cd32080'}
};
const name=process.argv[2]??'adaptive';assert(Object.hasOwn(profiles,name),'Unknown route');const p=profiles[name];
const input=readFileSync(resolve(root,'tests/fixtures',p.fixture));
assert.equal(hash(input),p.inputSha);
const route=input.toString('utf8').trim().split(/\r?\n/).map(line=>{
 assert(/^\d+ \d+$/.test(line));
 const [frames,mask]=line.split(' ').map(Number);
 assert(frames>=1&&mask>=0&&mask<=31&&(mask&3)!==3&&(mask&12)!==12);return {frames,mask};
});
assert.equal(route.length,p.blocks);assert.equal(route.reduce((sum,x)=>sum+x.frames,0),p.end-prefix.expected.frame);
const machine=new C64Machine();machine.loadROMs(roms);assert.equal(machine.loadCartridge(crt).hwType,19);
const observer=createAztecFirstGauntletBoundary();
let frame=0,lastDeaths=0,display=null;const losses=[];
function step(mask){
 frame++;if(frame===950||frame===958)machine.cia1.setKey(...KEY_MAP.F1,frame===950);
 machine.joyPort1=255;machine.joyPort2=255^mask;assert.equal(machine.runFrame(),true);
 const ram=machine.mem.ram,r=machine.vic2.regs,screenBase=(machine.cia2.vicBank+((r[24]>>>4)*1024))&65535;
 const vic={d011:r[17],d016:r[22],d018:r[24]};
 if(frame>=940){
  assert.equal(observer.observe({ram,screenBase,vic,frame,ran:true}),null,'Clearance must never publish a final');
  assert.notEqual(observer.phase,'invalid',`Native boundary failed at frame ${frame}`);
  assert.equal(observer.final,null);
 }
 if(frame>13787&&ram[2]!==lastDeaths){losses.push({frame,from:lastDeaths,to:ram[2],stage:ram[3]});lastDeaths=ram[2];}
 display=readAztecLocalScore(ram,screenBase,vic);
 if(frame===15157)assert.equal(observer.templeClear?.score,3760);
 if(frame===15316)assert.equal(observer.phase,'level4-active');
 if(frame===p.reset-2){assert.equal(observer.phase,'level4-success-returning');assert.equal(ram[2],p.losses.length);}
 if(frame===p.reset){assert.equal(observer.phase,'level4-success-reset');assert.equal(ram[3],53);assert.equal(ram[2],0);}
 if(frame===p.reset+2){assert.equal(observer.phase,'level4-success-confirming');assert.deepEqual(display.players,[{slot:1,score:p.score,level:5,phase:1}]);}
 if(frame===p.reset+26)assert.deepEqual(observer.verminClear,{kind:'aztec-vermin-clear-evidence',level:5,phase:1,score:p.score,deaths:p.losses.length,frame,stableFrames:25,verified:false,eligibleForSubmission:false});
}
let cursor=0,mask=0;
while(frame<prefix.expected.frame){
 if(prefix.inputs[cursor]?.frame===frame+1)mask=prefix.inputs[cursor++].mask;
 step(mask);
}
assert.equal(observer.phase,'stairs-cleared');assert.equal(hash(machine.mem.ram),prefix.expected.ramSha256);
for(const block of route)for(let i=0;i<block.frames;i++)step(block.mask);
assert.equal(frame,p.end);
assert.deepEqual(losses,p.losses.map((frame,i)=>({frame,from:i,to:i+1,stage:52})).concat({frame:p.reset,from:p.losses.length,to:0,stage:53}));
assert.equal(observer.phase,'vermin-cleared');assert.equal(observer.final,null);
assert.deepEqual(display,{kind:'scorecard',selectedPlayers:1,players:[{slot:1,score:p.score,level:5,phase:1}]});
assert.equal(hash(machine.mem.ram),p.ramSha);
console.log('Native Vermin cleared:',JSON.stringify(observer.verminClear),'No final or ranking.');
