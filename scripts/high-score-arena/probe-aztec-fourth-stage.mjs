#!/usr/bin/env node
// Original cartridge evidence only. No snapshot restore, level skip, memory write or submission.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {CANVAS_W,CANVAS_H} from '../../js/ccg-c64/core/vic2.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecScorecard,readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
const out=process.argv[2];assert(out,'Output directory required');
const root=resolve(import.meta.dirname,'../..'),hash=b=>createHash('sha256').update(b).digest('hex');
const fixture=JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-level3-native-input.json'),'utf8'));
const expected='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
assert.equal(fixture.mediaSha256,expected);assert.equal(fixture.artifactId,17071722043);
assert.equal(fixture.inputs.length,175);assert.deepEqual(fixture.inputs[0],{frame:1,mask:0});
for(const [i,e] of fixture.inputs.entries()){assert(Number.isInteger(e.frame)&&e.frame>=1&&e.frame<=fixture.expected.frame);assert([0,1,2,4,8,16].includes(e.mask));if(i)assert(e.frame>fixture.inputs[i-1].frame);}
assert.equal(fixture.inputs.at(-1).mask,0);
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const cat=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));assert.equal(cat.ownerRedistributionAttested,true);
assert.deepEqual(cat.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,expected,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),expected);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
mkdirSync(out,{recursive:true});
// Exploratory native input only; a later card is not ranked qualification.
const LIMIT=32000,FIRE=13887;
// Reuse the independently replayed main-branch sixth-room fixture (#3398).
// This is ordinary joystick input from a cold boot, never a restored snapshot.
const seedBytes=readFileSync(resolve(root,'tests/fixtures/aztec-temple-sixth-room.txt'));
assert.equal(hash(seedBytes),'292793f44004904a3dd8ccedf934d89a5cbe463b22ff141d52836192221b94d8');
const seedMasks=[];
for(const line of seedBytes.toString('utf8').trim().split(/\r?\n/)){
 assert(/^\d+\s+\d+$/.test(line));const [frames,mask]=line.split(/\s+/).map(Number);
 assert(Number.isSafeInteger(frames)&&frames>0&&frames<=200&&[0,1,2,4,8,16].includes(mask));
 for(let i=0;i<frames;i++)seedMasks.push(mask);
}
assert.equal(seedMasks.length,783);
const seedEnd=fixture.expected.frame+seedMasks.length;
assert.equal(seedEnd,14570);
const seedHash='88bc1769ed1f2a9c0fdec2bc69aa50e7ad6275d93ffd8f71003d9499633d87e6';
function seededMask(m,policy,frame){
 const offset=frame-fixture.expected.frame-1;
 if(offset<seedMasks.length)return seedMasks[offset];
 const t=frame-seedEnd-1;
 // Native trace notes a held RIGHT landed in the second pit. Release
 // between the first and second jump, then return to the vision policy.
 if(t<policy.firstJump)return 8;
 if(t<policy.firstJump+policy.gap)return 0;
 if(t<policy.firstJump+policy.gap+policy.secondJump)return 8;
 // Artifact 17358815821 shows a narrow floor spike at x=140 in the
 // black room at 18001. Probe earlier RIGHT pulses on that route only.
 if(policy.spikeFrame&&frame>=policy.spikeFrame&&frame<policy.spikeFrame+25)return 8;
 // Artifact 17428491767, frame 18481: third white obstacle ahead.
 // Delay the last RIGHT pulse only, then resume screen-driven input.
 if(policy.delay&&frame>=18468&&frame<18468+policy.delay+26)
  return frame<18468+policy.delay?0:8;
 return screenMask(m,policy);
}
// Prior artifacts 17333914640 and 17334351733 show that constant and
// pulse inputs do not clear level 3. Vision stops in artifact 17335038358
// reached additional rooms but stalled at ground hazards. The native card tells the
// player to hold left to stop and right to jump. Frame samples identify
// falling white vertical hazards and the brown player sprite.
// Gap 24 cleared the red pit room and reached the blue room, artifact 17358225670.
const policies=[0,...[0,56].map(darkJump=>({mode:'seeded-vision',firstJump:25,gap:24,secondJump:25,distance:100,jump:48,darkJump}))];
for(const delay of [0,8])policies.push({...policies[2],spikeFrame:17972,delay});
const label=d=>d?.delay?label({...d,delay:0})+"-delay-"+d.delay:typeof d==='number'?String(d):`seeded-jump-${d.firstJump}-gap-${d.gap}-jump-${d.secondJump}-dark-${d.darkJump}${d.spikeFrame?`-spike-${d.spikeFrame}`:""}`;
function screenMask(m,policy){
 // Read only the already rendered framebuffer; never alter game memory.
 assert.equal(CANVAS_W,384);assert.equal(CANVAS_H,272);
 const b=m.vic2.frameBuffer,w=CANVAS_W;
 let left=w,right=-1;
 const streak=new Uint8Array(w),hazards=new Uint8Array(w),groundWhite=new Uint8Array(w),pit=new Uint8Array(w);
 for(let y=30;y<219;y++){
  for(let x=32;x<352;x++){
   const i=4*(y*w+x),r=b[i],g=b[i+1],bl=b[i+2];
   if(r===85&&g===56&&bl===0){left=Math.min(left,x);right=Math.max(right,x);}
   if(r===255&&g===255&&bl===255){if(++streak[x]>=12){hazards[x]=1;if(y-streak[x]+1>=180)groundWhite[x]=1;}}
   else streak[x]=0;
  }
 }
 // Sprite absent or ambiguous (e.g. card, transition, overlapping objects):
 // allow native automatic movement rather than infer a position.
 if(right<left||right-left>48)return 0;
 const center=(left+right)/2;
 // The blue room in artifact 17358225670 contains black low vertical
 // obstacles (x=184..187, y=197..217), not white ones. Restrict the
 // dark-streak scan to this room and the ground band, outside the logo.
 const blue=(x,y)=>{const i=4*(y*w+x);return b[i]===46&&b[i+1]===44&&b[i+2]===155;};
 if(policy.darkJump>0&&blue(70,50)&&blue(310,50)){
  const dark=new Uint8Array(w);
  for(let x=56;x<329;x++){
   let run=0;for(let y=185;y<219;y++){
    const i=4*(y*w+x);run=b[i]===0&&b[i+1]===0&&b[i+2]===0?run+1:0;
    if(run>=12)dark[x]=1;
   }
  }
  for(let x=Math.max(56,Math.ceil(center));x<=Math.min(320,right+policy.darkJump);x++){
   if(dark[x]&&dark[x+1]&&dark[x+2])return 8;
  }
 }
 // The grey second room opens a narrow black floor gap; seek the
 // contiguous dark columns in the floor, not the ordinary checkerboard.
 for(let x=56;x<329;x++){
  let black=0;
  for(let y=205;y<235;y++){const i=4*(y*w+x);if(b[i]===0&&b[i+1]===0&&b[i+2]===0)black++;}
  if(black>=26)pit[x]=1;
 }
 for(let x=Math.max(56,Math.ceil(center));x<=Math.min(320,right+policy.jump);x++){
  if(pit.subarray(x,x+8).every(v=>v===1))return 8; // RIGHT: jump across floor opening
  if(groundWhite[x]&&groundWhite[x+1]&&groundWhite[x+2])return 8; // jump over ground hazard
 }
 // The white doorway jambs occupy x=32..47 and x=336..351.
 // Artifact 17342734026 shows permanent LEFT at x=40..47 in the
 // grey room; the sprite remains at the entrance through frame 32000.
 // Exclude the static door edges, not the interior falling hazards.
 for(let x=Math.max(48,Math.ceil(center));x<=Math.min(335,right+policy.distance);x++){
  // A three-column low hazard is approached for a jump, not held forever.
  if(groundWhite[x]&&groundWhite[x+1]&&groundWhite[x+2]){x+=2;continue;}
  if(hazards[x]&&hazards[x+1])return 4;
 }
 return 0; // resume normal movement after the observed hazard passes
}
function capture(m,dir,frame){
 const rgba=m.vic2.frameBuffer;assert.equal(rgba.length,CANVAS_W*CANVAS_H*4);
 const rgb=Buffer.alloc(CANVAS_W*CANVAS_H*3);
 for(let i=0,j=0;i<rgba.length;i+=4,j+=3){rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2];}
 const path=resolve(out,`screen-${label(dir)}-${frame}.ppm`);
 writeFileSync(path,Buffer.concat([Buffer.from(`P6\n${CANVAS_W} ${CANVAS_H}\n255\n`),rgb]));
}
function trial(direction,replay=null,continueVermin=false){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 let cursor=0,mask=0,streak=0,sig=null,entered=false,lastMask=-1,ri=0,terminal=null;
 const inputs=[],changes=[];let prior='',entryFrame=null,decisionCaptures=0;
 const boundary=createAztecFirstGauntletBoundary(); let observedFinal=null;
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(replay){if(replay[ri]?.frame===frame)mask=replay[ri++].mask;}
  else if(frame<=fixture.expected.frame){if(fixture.inputs[cursor]?.frame===frame)mask=fixture.inputs[cursor++].mask;}
  else if(direction?.mode==='seeded-vision')mask=seededMask(m,direction,frame);
  else mask=frame<FIRE?0:frame<FIRE+100?16:direction;
  if(continueVermin&&frame>18836&&!replay)mask=frame>=19000&&frame<19100?16:0;
  const inputChanged=mask!==lastMask;
  if(inputChanged){inputs.push({frame,mask});lastMask=mask;}
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]},card=readAztecScorecard(ram,base,vic),local=readAztecLocalScore(ram,base,vic);
  const boundaryResult=boundary.observe({ram,screenBase:base,vic,ran:true,frame});
  if(boundaryResult){assert.equal(observedFinal,null);observedFinal=boundaryResult;}
  if(frame===fixture.expected.frame){assert.equal(hash(ram),fixture.expected.ramSha256);assert.equal(card?.players[0]?.level,3);}
  if(direction?.mode==='seeded-vision'&&frame===seedEnd){assert.equal(hash(ram),seedHash);assert.equal(ram[3],0x33);assert.equal(ram[2],0);assert.equal(local?.players[0]?.score,2660);}
  if(frame>fixture.expected.frame&&!card&&ram[8]===1&&ram[3]===0x33&&!entered){entered=true;entryFrame=frame;}
  if(!entered)continue;
  const p=card?.selectedPlayers===1?card.players[0]:null,s=p?JSON.stringify(p):null;
  streak=s&&s===sig?streak+1:s?1:0;sig=s;
  const state={stage:ram[3],deaths:ram[2],players:ram[8],base,vic,card:p,score:local?.players[0]?.score??null};
  if(continueVermin&&frame>=18836){
   state.phase=boundary.phase;
   state.scoreBytes=Array.from(ram.slice(0x60,0x68));
  }
  const key=JSON.stringify(state);
  const changed=key!==prior;
  if(changed){changes.push({frame,...state,ramSha256:hash(ram)});prior=key;}
  // Original native video only, sampled across initial movement and each loss/card transition.
  const captureDecision=inputChanged&&decisionCaptures<64;
  if(captureDecision)decisionCaptures++;
  const seedDetail=direction?.mode==='seeded-vision'&&frame>=seedEnd&&frame<=seedEnd+400&&(frame-seedEnd)%8===0;
  const landing=direction?.spikeFrame&&frame>=18460&&frame<=18572&&frame%4===0;
  if(!replay&&((continueVermin&&frame>=19028&&frame<=19045)||landing||changed||captureDecision||seedDetail||(frame-entryFrame<=240&&(frame-entryFrame)%8===0)||(typeof direction!=='number'&&(frame-entryFrame)%120===0)||frame===LIMIT))capture(m,direction,frame);
  if(continueVermin){
   if(frame===18836){
    assert.equal(hash(ram),'964592b2c9997a7f6cf56e70439c93071e399aad209430f0e07a8660f04f5cd5');
    assert.equal(boundary.templeClear?.score,3110);
    assert.equal(observedFinal,null);
   }
   // Detect the native return independently of the observer under test.
   if(frame<21269||streak!==25||p?.level!==4)continue;
   terminal={frame,...state,ramSha256:hash(ram)};break;
  }
  if(streak===25){terminal={frame,...state,ramSha256:hash(ram)};break;}
 }
 assert(entered,'Third challenge must be entered');
 return {direction,inputs,changes,terminal,observerPhase:boundary.phase,observedFinal};
}
const results=[];let reproduced=false;
for(const direction of policies){
 const t=trial(direction);writeFileSync(resolve(out,'direction-'+label(direction)+'.json'),JSON.stringify(t,null,2));
 results.push({direction,terminal:t.terminal,observerPhase:t.observerPhase,observedFinal:t.observedFinal});
 if(direction===0){assert.equal(t.terminal?.card?.score,2700);assert.equal(t.terminal?.card?.level,3);assert.equal(t.observedFinal?.score,2700);assert.equal(t.observedFinal?.eligibleForSubmission,false);}
 if(direction?.darkJump===0){assert.equal(t.terminal?.card?.score,2820);assert.equal(t.terminal?.frame,17627);}
 if(direction?.darkJump===56&&!direction.spikeFrame){assert.equal(t.terminal?.card?.score,2850);assert.equal(t.terminal?.frame,18097);}
 if(direction?.delay===0){
  assert.equal(t.terminal?.frame,18598);
  assert.equal(t.terminal?.card?.score,2880);
  assert.equal(t.terminal?.ramSha256,'a852153ba6701afa45d342abb20faa37827799d1483b9c992aaed362c214322d');
 }
 if(t.terminal?.card?.level===4){assert.deepEqual(trial(direction,t.inputs),t);reproduced=true;break;}
}
assert(reproduced,'Expected a reproducible Temple clear');
const route=policies.find(p=>p.delay===8);
const continuation=trial(route,null,true);
writeFileSync(resolve(out,'vermin-continuation.json'),JSON.stringify(continuation,null,2));
assert(continuation.terminal,'Missing native return card');
assert.deepEqual(continuation.changes.filter(c=>c.frame>=19000&&c.deaths===5).map(c=>c.frame).slice(0,1),[21267]);
assert.deepEqual(trial(route,continuation.inputs,true),continuation);
writeFileSync(resolve(out,'manifest.json'),JSON.stringify({mediaSha256:expected,evidenceOnly:true,level4CandidateReproduced:reproduced,continuationPhase:continuation.observerPhase,results},null,2));
assert.equal(continuation.observedFinal?.kind,'aztec-fourth-challenge-evidence','Native card reproduced but observer did not settle');
assert.equal(continuation.observedFinal.score,continuation.terminal.card.score);
assert.equal(continuation.observedFinal.eligibleForSubmission,false);
console.log('AZTEC_STAGE4_EXPLORATION',JSON.stringify({reproduced,results}));
assert.equal(continuation.observedFinal.score,3230);
assert.equal(continuation.observedFinal.frame,21295);
