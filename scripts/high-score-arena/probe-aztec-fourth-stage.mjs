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
const LIMIT=22000,FIRE=13887;
// Prior run covers the six constant policies; the eight-pulse expansion runs independently.
// Focus the next pass on a visual baseline and early-release inputs.
const policies=[0,{direction:8,period:16,hold:24},{direction:16,period:16,hold:24}];
const label=d=>typeof d==='number'?String(d):`${d.direction}-pulse-${d.period}-hold-${d.hold}`;
function capture(m,dir,frame){
 const rgba=m.vic2.frameBuffer;assert.equal(rgba.length,CANVAS_W*CANVAS_H*4);
 const rgb=Buffer.alloc(CANVAS_W*CANVAS_H*3);
 for(let i=0,j=0;i<rgba.length;i+=4,j+=3){rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2];}
 const path=resolve(out,`screen-${label(dir)}-${frame}.ppm`);
 writeFileSync(path,Buffer.concat([Buffer.from(`P6\n${CANVAS_W} ${CANVAS_H}\n255\n`),rgb]));
}
function trial(direction,replay=null){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 let cursor=0,mask=0,streak=0,sig=null,entered=false,lastMask=-1,ri=0,terminal=null;
 const inputs=[],changes=[];let prior='',entryFrame=null;
 const boundary=createAztecFirstGauntletBoundary(); let observedFinal=null;
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(replay){if(replay[ri]?.frame===frame)mask=replay[ri++].mask;}
  else if(frame<=fixture.expected.frame){if(fixture.inputs[cursor]?.frame===frame)mask=fixture.inputs[cursor++].mask;}
  else {const hold=typeof direction==='number'?100:direction.hold;
   mask=frame<FIRE?0:frame<FIRE+hold?16:typeof direction==='number'?direction:Math.floor((frame-FIRE-hold)/direction.period)%2===0?direction.direction:0;
  }
  if(mask!==lastMask){inputs.push({frame,mask});lastMask=mask;}
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]},card=readAztecScorecard(ram,base,vic),local=readAztecLocalScore(ram,base,vic);
  const boundaryResult=boundary.observe({ram,screenBase:base,vic,ran:true,frame});
  if(boundaryResult)observedFinal=boundaryResult;
  if(frame===fixture.expected.frame){assert.equal(hash(ram),fixture.expected.ramSha256);assert.equal(card?.players[0]?.level,3);}
  if(frame>=FIRE&&!card&&ram[8]===1&&ram[3]===0x33&&!entered){entered=true;entryFrame=frame;}
  if(!entered)continue;
  const p=card?.selectedPlayers===1?card.players[0]:null,s=p?JSON.stringify(p):null;
  streak=s&&s===sig?streak+1:s?1:0;sig=s;
  const state={stage:ram[3],deaths:ram[2],players:ram[8],base,vic,card:p,score:local?.players[0]?.score??null};
  const key=JSON.stringify(state);
  const changed=key!==prior;
  if(changed){changes.push({frame,...state,ramSha256:hash(ram)});prior=key;}
  // Original native video only, sampled across initial movement and each loss/card transition.
  if(!replay&&(changed||(frame-entryFrame<=240&&(frame-entryFrame)%8===0)))capture(m,direction,frame);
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
 if(t.terminal?.card?.level===4){assert.deepEqual(trial(direction,t.inputs),t);reproduced=true;break;}
}
writeFileSync(resolve(out,'manifest.json'),JSON.stringify({mediaSha256:expected,evidenceOnly:true,level4CandidateReproduced:reproduced,results},null,2));
console.log('AZTEC_STAGE4_EXPLORATION',JSON.stringify({reproduced,results}));
