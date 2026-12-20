#!/usr/bin/env node
import {createAztecLocalAttempt} from '../../js/ccg-c64/arena/games/aztec-challenge/local-attempt.mjs';
import {createLocalScoreReader} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
// Original cartridge evidence only. No snapshot restore, level skip, memory write or submission.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecScorecard} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
const root=resolve(import.meta.dirname,'../..'),hash=b=>createHash('sha256').update(b).digest('hex');
const expected='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const cat=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));assert.equal(cat.ownerRedistributionAttested,true);
assert.deepEqual(cat.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,expected,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),expected);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}


// A retry on the original machine carries points forward. It must never
// become a second ranked final, even if a new observer is attached.
function boot(){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 return m;
}
function trial(m,local=createAztecLocalAttempt()){
 const reader=createLocalScoreReader('aztec-challenge');
 const attempt=createAztecFirstGauntletBoundary(),retry=createAztecFirstGauntletBoundary();
 const finals=[],losses=[],cards=[];
 for(let frame=1;frame<=2130;frame++){
  if([950,1500].includes(frame))m.cia1.setKey(...KEY_MAP.F1,true);
  if([958,1508].includes(frame))m.cia1.setKey(...KEY_MAP.F1,false);
  const fire=(frame>=1000&&frame<1029)||(frame>=1700&&frame<1820);
  m.joyPort1=255;m.joyPort2=fire?239:255;
  assert.equal(m.runFrame(),true);

  const ram=m.mem.ram,r=m.vic2.regs,screenBase=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535;
  const vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
  const sample={ram,screenBase,vic,ran:true,frame};
  const display=reader.observe(sample);
  const retained=local.observe(sample,display);
  if(frame>=952&&frame<1425)assert.equal(retained,null);
  if(frame>=1425){
   assert.equal(retained?.score,10);
   assert.equal(retained.eligibleForSubmission,false);
  }
  if(frame===2130)assert.equal(display.players[0].score,20);
  if(frame<940)continue;
  const event=attempt.observe(sample);
  if(event)finals.push(event);
  if(frame>=1500){
   assert.equal(retry.observe(sample),null);
   assert.equal(retry.phase,'waiting');
   assert.equal(attempt.final.score,10);
  }
  if(frame>=950&&ram[2]===5)losses.push(frame);
  if(frame===952||frame===1425||frame===1508||frame>=2106){
   const player=readAztecScorecard(ram,screenBase,vic)?.players[0];
   assert.equal(player?.level,1);
   assert.equal(player.score,frame===952?0:frame>=2106?20:10);
   cards.push(hash(ram));
  }
 }
 assert.deepEqual(losses,[1396,1397,2101,2102,2103]);
 assert.deepEqual(finals,[{kind:'aztec-first-gauntlet-evidence',score:10,frame:1425,stableFrames:25,verified:false,eligibleForSubmission:false}]);
 return {cards,losses,finals};
}
const local=createAztecLocalAttempt(),machine=boot(),first=trial(machine,local);
assert.deepEqual(trial(boot()),first,'A fresh cartridge boot must reproduce the independent attempt');
// Exercise the emulator's normal power cycle on the same mounted cartridge.
machine.reset();
const restarted=trial(machine,local);
assert.deepEqual(restarted,first,'Reset must reproduce a fresh zero card and independent five-life final');
console.log('AZTEC_RESTART_EVIDENCE',JSON.stringify({coldBoots:2,mountedResets:1,firstFinal:10,continuation:20,finalsPerBoot:first.finals.length,evidenceOnly:true}));
