#!/usr/bin/env node
// Local-only source intake probe. No game bytes in the repository, account,
// score submission, game edits, memory patches or trainer selection.
// An absent rejection marker is NOT evidence of a fair or original disk.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {D64,d64Variant} from '../../js/ccg-c64/core/media/d64.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
globalThis.fetch=()=>{throw Error('Network forbidden in local disk intake');};
const [input,expectedDigest,mode,...extra]=process.argv.slice(2);
const directoryDiagnostic=mode==='--directory-diagnostic';
const acceptedDisk='f9157e8ddcf63f01c0266ee7ca80a4efa6b481ec08896c7271a2ae1aa69c0e94';
if(!input||!/^[a-f0-9]{64}$/.test(expectedDigest??'')||extra.length||(mode&&!directoryDiagnostic)||(directoryDiagnostic&&expectedDigest!==acceptedDisk)){
 console.error('Usage: node scripts/high-score-arena/probe-aztec-owner-d64.mjs OWNER_DISK.d64 EXPECTED_SHA256 [--directory-diagnostic (accepted disk only)]');process.exit(2);
}
const hash=b=>createHash('sha256').update(b).digest('hex');
const bytes=new Uint8Array(readFileSync(input));assert.equal(hash(bytes),expectedDigest,'Source hash mismatch');
assert.equal(d64Variant(bytes.length)?.kind,'d64','Not a supported D64 image');
const root=resolve(import.meta.dirname,'../..'),roms={};
for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
function screenText(m){
 const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[24]>>>4)*1024))&65535;
 return Array.from({length:25},(_,y)=>Array.from(ram.subarray(base+y*40,base+y*40+40),c=>{
  c&=127;return c>=1&&c<=26?String.fromCharCode(c+64):c>=32&&c<=63?String.fromCharCode(c):' ';
 }).join('')).join('\n');
}
function coldBoot(){
 const disk=new D64(bytes.slice());assert.equal(disk.writeProtected,true);
 const m=new C64Machine();m.loadROMs(roms);m.setD64(disk);m.setTrueDrive(false);
 let loads=0,step='ready',rest='',sawBusy=false,modifiedIntroFrame=null,basicErrorFrame=null;
 const boundary=directoryDiagnostic?createAztecFirstGauntletBoundary({localDiagnosticMediaSha256:expectedDigest}):null;
 const frames=directoryDiagnostic?3300:650;
 let firstInvalidFrame=null,firstInvalidPhase=null,
  observing=false,firstScorecardFrame=null,firstLiveFrame=null,fifthLossFrame=null,continuedFrame=null,retainedFinal=null,maxObservedLosses=0,continuedScoreIncreased=false;
 m.onLoadTrap=()=>loads++;
 const ready=()=>m.mem.ram[0xc6]===0&&m.mem.ram[0xcc]===0&&m.mem.ram[0x2c]===8;
 for(let frame=1;frame<=frames;frame++){
  // Default mirrors app.js. Explicit diagnostic selects the file in the
  // supplied directory and types the existing loader's own literal SYS entry.
  // This is NOT a production boot change or proof of an unmodified source.
  if(step==='ready'&&ready()){step='load';rest=directoryDiagnostic?'LOAD"-AZTEC CHALLENGE",8,1\r':'LOAD"*",8,1\r';}
  else if(step==='load'){rest=rest.slice(m.bufferKeyboardText(rest));if(!rest)step='load-done';}
  else if(step==='load-done'){if(!ready())sawBusy=true;if(ready()&&(sawBusy||loads>0)){step='run';rest=directoryDiagnostic?'SYS4096\r':'RUN\r';}}
  else if(step==='run'){rest=rest.slice(m.bufferKeyboardText(rest));if(!rest)step='post-run';}
  if(directoryDiagnostic){
   // Genuine keyboard and joystick port 2, not game-memory manipulation.
   if(frame===950||frame===958)m.cia1.setKey(...KEY_MAP.F1,frame===950);
   const fire=[[1000,1030],[1150,1250],[1800,1900],[2600,2700]].some(([a,b])=>frame>=a&&frame<b);
   m.joyPort1=255;m.joyPort2=fire?239:255;
  }
  assert.equal(m.runFrame(),true);
  if(directoryDiagnostic&&frame>=950){
   const ram=m.mem.ram,v=m.vic2.regs,screenBase=(m.cia2.vicBank+((v[24]>>>4)*1024))&65535;
   const sample={ram,screenBase,vic:{d011:v[17],d016:v[22],d018:v[24]},ran:true,frame};
   const seen=readAztecLocalScore(ram,screenBase,sample.vic);
   if(seen?.kind==='scorecard'&&seen.selectedPlayers===1&&seen.players[0].score===0){
    firstScorecardFrame??=frame;observing=true;
   }
   if(observing){
    if(!retainedFinal&&ram[8]===1&&ram[3]===0x31){
     maxObservedLosses=Math.max(maxObservedLosses,ram[2]);
     if(ram[2]===5)fifthLossFrame??=frame;
    }
    if(seen?.kind==='live-ram'&&seen.selectedPlayers===1){
     firstLiveFrame??=frame;
     if(retainedFinal&&frame>retainedFinal.frame)continuedFrame??=frame;
    }
    if(seen?.players[0]?.score>retainedFinal?.score)continuedScoreIncreased=true;
    const priorPhase=boundary.phase;boundary.observe(sample);
    if(priorPhase!=='invalid'&&boundary.phase==='invalid'){firstInvalidFrame=frame;firstInvalidPhase=priorPhase;}
    if(boundary.final&&!retainedFinal){
     assert.equal(boundary.final.verified,false);assert.equal(boundary.final.eligibleForSubmission,false);
     retainedFinal=boundary.final;
    }
    if(retainedFinal)assert.equal(boundary.final,retainedFinal,'continued gameplay replaced the first final');
   }
  }
  if(frame%10===0){const text=screenText(m);
   if(/CRACKED BY/.test(text))modifiedIntroFrame??=frame;
   if(/NEXT WITHOUT FOR\s+ERROR/.test(text))basicErrorFrame??=frame;
  }
 }
 assert.equal(disk.dirty,false);assert.equal(hash(disk.img),expectedDigest);
 return {frames,loads,step,modifiedIntroFrame,basicErrorFrame,writeProtected:true,sourceUnchanged:true,
  ...(directoryDiagnostic?{firstScorecardFrame,firstLiveFrame,maxObservedLosses,fifthLossFrame,firstFinalFrame:retainedFinal?.frame??null,firstFinalStableFrames:retainedFinal?.stableFrames??null,positiveFirstFinal:retainedFinal?.score>0,continuedFrame,continuedScoreIncreased,firstFinalRetained:!!retainedFinal&&boundary.final===retainedFinal,observerPhase:boundary.phase,firstInvalidFrame,firstInvalidPhase}:{})};
}
const runs=[coldBoot(),coldBoot()];assert.equal(hash(bytes),expectedDigest);
const rejected=runs.some(x=>x.modifiedIntroFrame!==null||x.basicErrorFrame!==null);
const reproduced=JSON.stringify(runs[0])===JSON.stringify(runs[1]);
const nativeBoundaryObserved=directoryDiagnostic&&reproduced&&runs.every(x=>x.firstScorecardFrame!==null&&x.firstLiveFrame!==null&&x.maxObservedLosses===5&&x.fifthLossFrame!==null&&x.firstFinalStableFrames===25&&x.positiveFirstFinal&&x.continuedFrame!==null&&x.continuedScoreIncreased&&x.firstFinalRetained);
console.log(JSON.stringify({mediaSha256:expectedDigest,bytes:bytes.length,runs,reproduced,mode:directoryDiagnostic?'directory-diagnostic':'normal-loader',nativeBoundaryObserved,decision:rejected?'rejected':nativeBoundaryObserved?'local-boundary-observed-not-clearance':'inconclusive',eligibleForLeaderboard:false,eligibleForDeployment:false,network:false},null,2));
// A successful process must never be mistaken for media or leaderboard clearance.
process.exitCode=rejected?1:2;
