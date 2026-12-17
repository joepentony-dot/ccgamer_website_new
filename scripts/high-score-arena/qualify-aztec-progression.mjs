#!/usr/bin/env node
// Original-cartridge evidence collection; no RAM writes, score submission or save-state adoption.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecScorecard,readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
import {createAztecCabinetScore} from '../../js/ccg-c64/arena/view/aztec-cabinet-score.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const root=resolve(import.meta.dirname,'../..');
const [out,tracePath]=process.argv.slice(2);
assert(out&&tracePath,'Usage: node qualify-aztec-progression.mjs OUTPUT TRACE.json [--require-later-stage]');
const trace=JSON.parse(readFileSync(tracePath,'utf8'));
const maxFrames=trace.frames;
assert(Number.isInteger(maxFrames)&&maxFrames>=1500&&maxFrames<=60000);
assert(Array.isArray(trace.inputs)&&trace.inputs.length<=20000);
const observeFrom=trace.observeFrom??1;
assert(Number.isInteger(observeFrom)&&observeFrom>=1&&observeFrom<=maxFrames);
const expectedOutcome=trace.expectedOutcome??null;
if(expectedOutcome)assert(['single-first-failure','two-player-excluded','later-stage-evidence'].includes(expectedOutcome.kind));
for(const a of trace.inputs){
 assert(Number.isInteger(a.frame)&&a.frame>=1&&a.frame<=maxFrames);
 assert(Number.isInteger(a.hold)&&a.hold>=1&&a.hold<=120);
 if(a.key!==undefined){assert(['F1','F3','Space'].includes(a.key)&&KEY_MAP[a.key]);assert(a.mask===undefined);}
 else{assert(a.port===2&&Number.isInteger(a.mask)&&a.mask>=0&&a.mask<=31&&(a.mask&3)!==3&&(a.mask&12)!==12);}
}
const expected='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const catalog=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));
assert.equal(catalog.ownerRedistributionAttested,true);
assert.deepEqual(catalog.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,expected,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));
assert.equal(crt.length,65728);assert.equal(hash(crt),expected);
const firmware={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);firmware[spec.key]=b;}
mkdirSync(out,{recursive:true});
function trial(name,save){
 const m=new C64Machine();m.loadROMs(firmware);assert.equal(m.loadCartridge(crt).hwType,19);
 const observer=createAztecFirstGauntletBoundary(),cabinet=createAztecCabinetScore(),changes=[];let previous=null,final=null,finalRamSha256=null,laterStage=false,lastKeys=new Set(),lastLevel=null;
 const candidates=[],observedPlayerModes=new Set();let continuedAfterFinal=false,maxScoreAfterFinal=null,liveFrames=0,cabinetLockedFrames=0,cabinetFinal=null;
 let level2Card=null,cardSignature=null,cardStreak=0,maxDeathsBeforeLevel2=0,stage2Probe=[],lastProbeState='',probeSnapshots=0,level2LiveFrames=0,firstLevel2Live=null,lastLevel2Live=null;
 for(let frame=1;frame<=maxFrames;frame++){
  let mask=0;const keys=new Set();
  for(const a of trace.inputs){if(frame<a.frame||frame>=a.frame+a.hold)continue;if(a.key)keys.add(a.key);else mask|=a.mask;}
  assert((mask&3)!==3&&(mask&12)!==12,'Conflicting joystick input');
  for(const key of lastKeys)if(!keys.has(key))m.cia1.setKey(...KEY_MAP[key],false);
  for(const key of keys)if(!lastKeys.has(key))m.cia1.setKey(...KEY_MAP[key],true);
  lastKeys=keys;m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
  const r=m.vic2.regs,ram=m.mem.ram,screenBase=(m.cia2.vicBank+(((r[0x18]>>>4)&15)*1024))&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
  const card=readAztecScorecard(ram,screenBase,vic),local=readAztecLocalScore(ram,screenBase,vic);
  const event=frame>=observeFrom?observer.observe({ram,screenBase,vic,ran:true,frame}):null;
  if(event){candidates.push(event);if(!final){final=event;finalRamSha256=hash(ram);}}
  // Independently run the same local presentation adapter used by the
  // actual cabinet, from the same consecutive native frames.
  if(frame>=observeFrom){
   const displayed=cabinet.observe({ram,screenBase,vic,ran:true});
   if(final){
    assert.equal(cabinet.final?.score,final.score,'Cabinet must retain the first native failure');
    assert.equal(cabinet.final?.kind,final.kind);
    assert.equal(cabinet.final?.frame+observeFrom-1,final.frame);
    assert.equal(displayed?.kind,'aztec-first-failure-local');
    assert.equal(displayed.players[0].score,final.score);
    assert.equal(displayed.eligibleForSubmission,false);
    cabinetLockedFrames++;
    if(!cabinetFinal)cabinetFinal={frame,score:displayed.players[0].score,kind:displayed.kind};
   }else assert.equal(cabinet.final,null,'Cabinet must not freeze before native failure');
  }
  if(card)observedPlayerModes.add(card.selectedPlayers);
  if(local?.kind==='live-ram'){
   liveFrames++;
   if(final&&frame>final.frame)continuedAfterFinal=true;
  }
  if(final&&frame>final.frame&&local?.selectedPlayers===1){
   maxScoreAfterFinal=Math.max(maxScoreAfterFinal??0,local.players[0].score);
  }
  const p=card?.players?.[0],level=p?.level??null;
  if(card?.selectedPlayers===1&&level>1)laterStage=true;
  if(expectedOutcome?.kind==='later-stage-evidence'){
   if(!level2Card&&frame>=observeFrom&&ram[8]===1)maxDeathsBeforeLevel2=Math.max(maxDeathsBeforeLevel2,ram[2]);
   if(card?.selectedPlayers===1&&level===2){
    const sig=JSON.stringify(p);cardStreak=sig===cardSignature?cardStreak+1:1;cardSignature=sig;
    if(cardStreak===25&&!level2Card)level2Card={frame,level,phase:p.phase,score:p.score,ramSha256:hash(ram),maxDeathsBeforeLevel2};
   }else{cardStreak=0;cardSignature=null;}
   if(level2Card&&local?.kind==='live-ram'){
    const sample={frame,score:local.players[0].score,ramSha256:hash(ram)};
    if(!firstLevel2Live)firstLevel2Live=sample;
    lastLevel2Live=sample;level2LiveFrames++;
   }
   if(level2Card&&frame>=level2Card.frame){
    const sample={screenBase,vic,players:ram[8],deaths:ram[2],card:p??null,scoreBytes:Array.from(ram.subarray(0x60,0x68))};
    const sig=JSON.stringify(sample),changed=sig!==lastProbeState;
    if(changed||frame%250===0||frame===level2Card.frame||frame===maxFrames){
     const data={frame,...sample,ramSha256:hash(ram)};stage2Probe.push(data);lastProbeState=sig;
     if(save&&probeSnapshots<96&&(changed||frame%500===0||frame===maxFrames)){
      const tag=name+'-level2-'+frame;const rgba=Buffer.from(m.vic2.frameBuffer),rgb=Buffer.alloc(384*272*3);
      for(let i=0,j=0;i<rgba.length;i+=4,j+=3){rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2];}
      writeFileSync(resolve(out,tag+'.ram'),ram);writeFileSync(resolve(out,tag+'.ppm'),Buffer.concat([Buffer.from('P6\n384 272\n255\n'),rgb]));
      writeFileSync(resolve(out,tag+'.json'),JSON.stringify({...data,vicRegisters:Array.from(r),pc:m.cpu?.pc??null},null,2));probeSnapshots++;
     }
    }
   }
  }
  const state={players:card?.selectedPlayers??local?.selectedPlayers??null,level,stagePhase:p?.phase??null,score:local?.players?.[0]?.score??null,deaths:ram[2],screenBase,vic,observer:observer.phase};
  const fingerprint=JSON.stringify(state);
  if(fingerprint!==previous){const item={frame,...state,ramSha256:hash(ram)};changes.push(item);previous=fingerprint;
   if(save&&card&&level!==lastLevel){writeFileSync(resolve(out,name+'-'+frame+'.ram'),ram);writeFileSync(resolve(out,name+'-'+frame+'.json'),JSON.stringify(item,null,2));lastLevel=level;}
  }
 }
 return {changes,final,finalRamSha256,candidates,cabinetFinal,cabinetLockedFrames,laterStage,observedPlayerModes:[...observedPlayerModes],liveFrames,continuedAfterFinal,maxScoreAfterFinal,level2Card,stage2Probe,stageClear:observer.stageClear,level2LiveFrames,firstLevel2Live,lastLevel2Live};
}
const original=trial('native',true),replay=trial('cold-replay',false);
assert.deepEqual(replay,original,'Native input trace must reproduce identical transitions and RAM hashes');
writeFileSync(resolve(out,'manifest.json'),JSON.stringify({mediaSha256:expected,trace,original,replayMatched:true,evidenceOnly:true},null,2));
console.log('AZTEC_NATIVE_EVIDENCE',JSON.stringify({changes:original.changes.length,firstFailure:original.final,candidates:original.candidates,observedPlayerModes:original.observedPlayerModes,liveFrames:original.liveFrames,continuedAfterFinal:original.continuedAfterFinal,maxScoreAfterFinal:original.maxScoreAfterFinal,laterStage:original.laterStage,replayMatched:true}));
if(expectedOutcome?.kind==='two-player-excluded'){
 assert(original.observedPlayerModes.includes(2),'Must actually observe two-player selection');
 assert(original.liveFrames>0,'Two-player control must actually enter gameplay');
 assert.equal(original.candidates.length,0,'Two-player must never emit a ranked candidate');
 assert.equal(original.cabinetFinal,null);assert.equal(original.cabinetLockedFrames,0);
}else if(expectedOutcome?.kind==='single-first-failure'){
 assert.deepEqual(original.observedPlayerModes,[1],'Must observe only single-player scorecards');
 assert.equal(original.candidates.length,1,'Exactly one first-failure candidate, even after native continuation');
 assert.equal(original.final?.score,expectedOutcome.score,'First-failure score must match original evidence');
 assert.equal(original.final?.stableFrames,25,'First failure needs stable card');
 assert.equal(original.final?.frame,expectedOutcome.frame,'First-failure frame must match original evidence');
 if(expectedOutcome.finalRamSha256!==undefined)assert.equal(original.finalRamSha256,expectedOutcome.finalRamSha256,'First-failure RAM must match exact native archive');
 assert(original.continuedAfterFinal,'Native retry must actually occur after frozen first failure');
 assert.deepEqual(original.cabinetFinal,{frame:original.final.frame,score:original.final.score,kind:'aztec-first-failure-local'});
 assert.equal(original.cabinetLockedFrames,maxFrames-original.final.frame+1,'Every subsequent native frame must preserve the first failure');
 assert(original.maxScoreAfterFinal>=expectedOutcome.minimumContinuedScore,'Native retry must produce a higher retained total without another candidate');
 }else if(expectedOutcome?.kind==='later-stage-evidence'){
 const {kind,...expectedCard}=expectedOutcome;
 assert.deepEqual(original.observedPlayerModes,[1]);
 assert(original.level2Card,'Known original successful route must reach a stable level 2 card');
 const {maxDeathsBeforeLevel2,...actualCard}=original.level2Card;
 assert.deepEqual(actualCard,expectedCard,'Exact archived frame, score and RAM hash must reproduce');
 assert.equal(maxDeathsBeforeLevel2,1,'Successful first challenge must not spend five lives');
 assert.equal(original.candidates.length,1,'Only the second challenge five-life failure may emit a final');
 assert.deepEqual(original.final,{kind:'aztec-second-challenge-evidence',score:1080,frame:9396,stableFrames:25,verified:false,eligibleForSubmission:false},'Second challenge must finish once at the exact native failure boundary');
 assert.deepEqual(original.stageClear,{kind:'aztec-gauntlet-clear-evidence',level:2,phase:1,score:1060,deaths:1,frame:7005,stableFrames:25,verified:false,eligibleForSubmission:false},'Observer must identify genuine success, not reject or emit a final');
 assert(original.stage2Probe.some(v=>v.frame>=7100&&v.card===null),'Normal FIRE must leave the level 2 scorecard');
 assert.deepEqual(original.firstLevel2Live,{frame:7129,score:1060,ramSha256:'f09b4e0920bea85bd27afda0449059a2a6510fdcdce982a77279b718c898520e'},'Real native scrolling score must be visible before next scorecard');
 assert(original.level2LiveFrames>1600,'Native scrolling frames must produce live score observations');
 assert.equal(original.lastLevel2Live?.score,1060,'Retain the original live score before the terminal bonus');
 assert.deepEqual(original.cabinetFinal,{frame:9396,score:1080,kind:'aztec-first-failure-local'});
 assert.equal(original.cabinetLockedFrames,maxFrames-9396+1);
 console.log('AZTEC_LEVEL2_NATIVE_EVIDENCE',JSON.stringify({level2Card:original.level2Card,probeSamples:original.stage2Probe.length,level2LiveFrames:original.level2LiveFrames,firstLevel2Live:original.firstLevel2Live,lastLevel2Live:original.lastLevel2Live,finalSample:original.stage2Probe.at(-1),evidenceOnly:true}));
}else if(process.argv.includes('--require-later-stage'))assert(original.laterStage,'No native later-level scorecard observed; full qualification remains open');
else assert(original.final,'First five-life failure not reproduced');
