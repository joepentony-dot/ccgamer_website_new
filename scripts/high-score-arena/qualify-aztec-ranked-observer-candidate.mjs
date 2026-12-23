// Read-only original cartridge, archived normal inputs, local candidate only.
// Never open an authenticated transport or generate a production receipt.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecRankedObserverCandidate} from '../../js/ccg-c64/arena/games/aztec-challenge/ranked-observer.mjs';
const root=resolve(import.meta.dirname,'../..'), hash=x=>createHash('sha256').update(x).digest('hex');
const digest='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const catalogue=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));
assert.equal(catalogue.ownerRedistributionAttested,true);
assert.deepEqual(catalogue.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,digest,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),digest);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
const fixture=JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-300-first-failure-native-input.json'),'utf8'));
assert.deepEqual(fixture.expectedOutcome,{kind:'single-first-failure',score:300,frame:8279,finalRamSha256:'d483e2446fea866e5f9b0912d8c0f8cc01135bd0cfbf690cccf0caba219e1ebc',minimumContinuedScore:310});
assert.equal(fixture.frames,10000);assert.equal(fixture.observeFrom,940);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
const observer=createAztecRankedObserverCandidate({mediaVerified:true,freshMachine:true});
let lastKeys=new Set(),lastPhase=null,events=[],laterMax=0,armedAt=null,readyAt=null;
for(let frame=1;frame<=fixture.frames;frame++){
 let mask=0;const keys=new Set();
 for(const a of fixture.inputs){if(frame<a.frame||frame>=a.frame+a.hold)continue;if(a.key)keys.add(a.key);else{assert.equal(a.port,2);mask|=a.mask;}}
 assert((mask&3)!==3&&(mask&12)!==12);for(const key of lastKeys)if(!keys.has(key))m.cia1.setKey(...KEY_MAP[key],false);
 for(const key of keys)if(!lastKeys.has(key))m.cia1.setKey(...KEY_MAP[key],true);lastKeys=keys;
 if(frame===1000){assert(mask&16);assert.equal(observer.canArm,true,'native FIRE requires prepared fresh zero card');assert.equal(observer.arm(),true);armedAt=frame;}
 m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
 if(frame<fixture.observeFrom)continue;
 const ram=m.mem.ram,r=m.vic2.regs,screenBase=(m.cia2.vicBank+(((r[0x18]>>>4)&15)*1024))&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
 const event=observer.observe({ram,screenBase,vic,ran:true},true);
 if(observer.canArm&&readyAt===null){readyAt=frame;console.log('Native candidate ready',frame);}
 if(observer.phase!==lastPhase){lastPhase=observer.phase;console.log('Native state',frame,lastPhase,observer.invalidReason);}
 assert.notEqual(observer.phase,'invalid');
 if(event){assert.equal(frame,8279);assert.equal(hash(ram),fixture.expectedOutcome.finalRamSha256);events.push(event);console.log('Native candidate final',frame,JSON.stringify(event));}
 if(frame>8279){const score=readAztecLocalScore(ram,screenBase,vic);laterMax=Math.max(laterMax,score?.players?.[0]?.score??0);assert.equal(observer.canArm,false);}
}
assert(readyAt<armedAt);assert.equal(observer.phase,'completed');
assert.deepEqual(events,[{kind:'aztec-crt-local-final-candidate',score:300,stableFrames:25,verified:false,eligibleForSubmission:false}]);
assert(laterMax>=310);console.log('Verified actual cold candidate, continuation refused',JSON.stringify({readyAt,armedAt,laterMax,events:events.length,ranked:false}));
