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
if(expectedOutcome)assert(['single-first-failure','two-player-excluded'].includes(expectedOutcome.kind));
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
 const observer=createAztecFirstGauntletBoundary(),changes=[];let previous=null,final=null,laterStage=false,lastKeys=new Set(),lastLevel=null;
 const candidates=[],observedPlayerModes=new Set();let continuedAfterFinal=false,maxScoreAfterFinal=null,liveFrames=0;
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
  if(event){candidates.push(event);if(!final)final=event;}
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
  const state={players:card?.selectedPlayers??local?.selectedPlayers??null,level,stagePhase:p?.phase??null,score:local?.players?.[0]?.score??null,deaths:ram[2],screenBase,vic,observer:observer.phase};
  const fingerprint=JSON.stringify(state);
  if(fingerprint!==previous){const item={frame,...state,ramSha256:hash(ram)};changes.push(item);previous=fingerprint;
   if(save&&card&&level!==lastLevel){writeFileSync(resolve(out,name+'-'+frame+'.ram'),ram);writeFileSync(resolve(out,name+'-'+frame+'.json'),JSON.stringify(item,null,2));lastLevel=level;}
  }
 }
 return {changes,final,candidates,laterStage,observedPlayerModes:[...observedPlayerModes],liveFrames,continuedAfterFinal,maxScoreAfterFinal};
}
const original=trial('native',true),replay=trial('cold-replay',false);
assert.deepEqual(replay,original,'Native input trace must reproduce identical transitions and RAM hashes');
writeFileSync(resolve(out,'manifest.json'),JSON.stringify({mediaSha256:expected,trace,original,replayMatched:true,evidenceOnly:true},null,2));
console.log('AZTEC_NATIVE_EVIDENCE',JSON.stringify({changes:original.changes.length,firstFailure:original.final,candidates:original.candidates,observedPlayerModes:original.observedPlayerModes,liveFrames:original.liveFrames,continuedAfterFinal:original.continuedAfterFinal,maxScoreAfterFinal:original.maxScoreAfterFinal,laterStage:original.laterStage,replayMatched:true}));
if(expectedOutcome?.kind==='two-player-excluded'){
 assert(original.observedPlayerModes.includes(2),'Must actually observe two-player selection');
 assert(original.liveFrames>0,'Two-player control must actually enter gameplay');
 assert.equal(original.candidates.length,0,'Two-player must never emit a ranked candidate');
}else if(expectedOutcome?.kind==='single-first-failure'){
 assert.deepEqual(original.observedPlayerModes,[1],'Must observe only single-player scorecards');
 assert.equal(original.candidates.length,1,'Exactly one first-failure candidate, even after native continuation');
 assert.equal(original.final?.score,expectedOutcome.score,'First-failure score must match original evidence');
 assert.equal(original.final?.stableFrames,25,'First failure needs stable card');
 assert.equal(original.final?.frame,expectedOutcome.frame,'First-failure frame must match original evidence');
 assert(original.continuedAfterFinal,'Native retry must actually occur after frozen first failure');
 assert(original.maxScoreAfterFinal>=expectedOutcome.minimumContinuedScore,'Native retry must produce a higher retained total without another candidate');
}else if(process.argv.includes('--require-later-stage'))assert(original.laterStage,'No native later-level scorecard observed; full qualification remains open');
else assert(original.final,'First five-life failure not reproduced');
