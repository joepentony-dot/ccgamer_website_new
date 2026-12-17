#!/usr/bin/env node
// Original cartridge -> real local observer -> production community host.
// Offline integration only. Transport is an explicitly simulated receipt boundary.
// No network, real credentials, stored score, injected RAM or saved game state.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,mkdirSync,writeFileSync} from "node:fs";
import {resolve} from "node:path";
import {C64Machine} from "../../js/ccg-c64/core/machine.js";
import {HOSTED_C64_ROMS} from "../../js/ccg-c64/hosted-roms.js";
import {DropzoneLocalRunObserver} from "../../js/ccg-c64/arena/games/dropzone/run-observer.mjs";
import {createDropzoneTop5Host} from "../../js/ccg-c64/arena/client/arena-top5-dropzone-host.mjs";
const root=resolve(import.meta.dirname,"../.."),output=process.argv[2];
assert.ok(output,"Explicit output directory required");
mkdirSync(output,{recursive:true});
const sha="0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7";
const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const media=resolve(root,"emulator/c64/media/cartridge-replacements");
const catalog=JSON.parse(readFileSync(resolve(media,"active.json"),"utf8"));
assert.equal(catalog.ownerRedistributionAttested,true);
assert.deepEqual(catalog.games.filter(x=>x[0]==="Dropzone"&&x[1]==="dropzone.crt"),[["Dropzone","dropzone.crt",82144,sha,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,"dropzone.crt")));
assert.equal(crt.length,82144);assert.equal(hash(crt),sha);
const roms={};
for(const spec of HOSTED_C64_ROMS){
 const bytes=new Uint8Array(readFileSync(resolve(root,"emulator/c64/firmware",spec.file)));
 assert.equal(bytes.length,spec.bytes);assert.equal(hash(bytes),spec.sha256);roms[spec.key]=bytes;
}
const trust="community-unverified";
async function run(useVideo){
 const machine=new C64Machine(),observer=new DropzoneLocalRunObserver(),calls=[],states=[],boards=[],diagnostics=[];
 machine.loadROMs(roms);assert.equal(machine.loadCartridge(crt).hwType,19);
 machine.joyPort1=machine.joyPort2=255;
 let frame=0,final=null,settlement=null,last=null,best=null;
 const host=createDropzoneTop5Host({enabled:true,win:{location:{origin:"https://www.cheekycommodoregamer.co.uk"}},now:()=>frame*20,
  onStatus:s=>states.push(s),onBoard:rows=>boards.push(rows),onResult:r=>diagnostics.push(r),
  makeTransport:({profile})=>{
   assert.equal(profile.gameKey,"c64-dropzone");assert.equal(profile.mediaSha256,sha);assert.equal(profile.mediaBytes,82144);
   return {enabled:true,start:async options=>{calls.push({action:"start",options,frame});return {status:"started",verification:trust,publicRankingUpdated:false};},
    finish:async candidate=>{calls.push({action:"finish",candidate,frame});best={score:candidate.score,achievedAt:'2026-12-16T00:00:00Z'};return {status:"recorded",verification:trust,publicRankingUpdated:true};},
    board:async limit=>{calls.push({action:"board",limit,frame});return best?[{displayName:'Qualification fixture',...best}]:[];},
    personalBest:async()=>{calls.push({action:'personal-best',frame});return best;},
    status:async()=>{throw Error("Unexpected receipt recovery");},
    cancel:async()=>{calls.push({action:"cancel",frame});return true;},
    close(){}};
  }});
 assert.ok(host);
 function advance(mask){
  frame++;machine.joyPort2=255^mask;
  assert.equal(machine.runFrame(),true);
  const v=machine.vic2.regs,screenBase=(machine.cia2.vicBank+((v[0x18]>>>4)&15)*1024)&65535;
  const u=observer.observe({ram:machine.mem.ram,screenBase,frameBuffer:useVideo?machine.vic2.frameBuffer:undefined});
  last=u;const result=host.observe(u,{ran:true,mask},observer.terminalCount);
  if(u.justCompleted){final={score:u.score,frame,stableFrames:observer.terminalCount,ramSha256:hash(machine.mem.ram)};settlement=result;}
 }
 // Known original title and short normal FIRE sequence from the existing
 // qualification probe. Observe the title before admitting a score receipt.
 for(let i=0;i<1850;i++)advance(0);
 assert.equal(last.phase,"inactive");
 assert.equal(host.canArm,true);
 assert.equal((await host.reserve("Qualification fixture"))?.ready,true);
 assert.equal(host.phase,"armed");
 for(let i=0;i<3;i++)advance(16);
 for(let i=0;i<4400&&!final;i++)advance(0);
 assert.ok(final,"Original ROM must reach natural GAME OVER");
 assert.equal(final.score,280);assert.equal(final.stableFrames,25);
 assert.equal((await settlement)?.status,"recorded");
 assert.equal(host.phase,"recorded");
 for(let i=0;i<60;i++)advance(0);
 assert.deepEqual(calls.map(c=>c.action),["start","finish","board","personal-best"]);
 assert.equal(calls[1].candidate.score,final.score);
 assert.equal(calls[1].candidate.stableFrames,25);
 assert.equal(calls[1].candidate.verified,false);
 assert.equal(calls[1].candidate.eligibleForSubmission,false);
 assert.ok(states.some(s=>s.phase==="running"));assert.equal(boards.length,1);
 assert.equal(boards[0][0]?.score,final.score);
 assert.equal(states.findLast(s=>s.phase==="recorded")?.personalBest,final.score);
 assert.equal(diagnostics.at(-1)?.boardScore,final.score);
 assert.ok(host.canArm,"Settled real terminal must allow fresh receipt");
 host.dispose();
 return {useVideo,final,calls,states,boardScore:boards[0][0].score,personalBest:best.score,simulatedReceiptOnly:true};
}
const video=await run(true),ramOnly=await run(false);
assert.deepEqual(video.final,ramOnly.final);
writeFileSync(resolve(output,"manifest.json"),JSON.stringify({mediaSha256:sha,video,ramOnly,livePersistence:false},null,2));
console.log("DROPZONE_ORIGINAL_HOST_QUALIFICATION",JSON.stringify({final:video.final,ramOnly:ramOnly.final,livePersistence:false}));
