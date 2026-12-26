#!/usr/bin/env node
// Local-only source intake probe. No game bytes in the repository, account,
// score submission, game edits, memory patches, trainer selection or bypass.
// An absent rejection marker is NOT evidence of a fair or original disk.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {D64,d64Variant} from '../../js/ccg-c64/core/media/d64.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
const [input,expectedDigest]=process.argv.slice(2);
if(!input||!/^[a-f0-9]{64}$/.test(expectedDigest??'')){
 console.error('Usage: node scripts/high-score-arena/probe-aztec-owner-d64.mjs OWNER_DISK.d64 EXPECTED_SHA256');process.exit(2);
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
 m.onLoadTrap=()=>loads++;
 const ready=()=>m.mem.ram[0xc6]===0&&m.mem.ram[0xcc]===0&&m.mem.ram[0x2c]===8;
 for(let frame=1;frame<=650;frame++){
  // Mirror app.js's normal BASIC LOAD/RUN queue; no direct game-memory write.
  if(step==='ready'&&ready()){step='load';rest='LOAD"*",8,1\r';}
  else if(step==='load'){rest=rest.slice(m.bufferKeyboardText(rest));if(!rest)step='load-done';}
  else if(step==='load-done'){if(!ready())sawBusy=true;if(ready()&&(sawBusy||loads>0)){step='run';rest='RUN\r';}}
  else if(step==='run'){rest=rest.slice(m.bufferKeyboardText(rest));if(!rest)step='post-run';}
  assert.equal(m.runFrame(),true);
  if(frame%10===0){const text=screenText(m);
   if(/CRACKED BY/.test(text))modifiedIntroFrame??=frame;
   if(/NEXT WITHOUT FOR\s+ERROR/.test(text))basicErrorFrame??=frame;
  }
 }
 assert.equal(disk.dirty,false);assert.equal(hash(disk.img),expectedDigest);
 return {frames:650,loads,step,modifiedIntroFrame,basicErrorFrame,writeProtected:true,sourceUnchanged:true};
}
const runs=[coldBoot(),coldBoot()];assert.equal(hash(bytes),expectedDigest);
const rejected=runs.some(x=>x.modifiedIntroFrame!==null||x.basicErrorFrame!==null);
const reproduced=JSON.stringify(runs[0])===JSON.stringify(runs[1]);
console.log(JSON.stringify({mediaSha256:expectedDigest,bytes:bytes.length,runs,reproduced,decision:rejected?'rejected':'inconclusive',eligibleForLeaderboard:false,eligibleForDeployment:false,network:false},null,2));
// A successful process must never be mistaken for media or leaderboard clearance.
process.exitCode=rejected?1:2;
