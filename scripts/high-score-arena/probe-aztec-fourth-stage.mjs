#!/usr/bin/env node
// Original cartridge evidence only. No snapshot restore, level skip, memory write or submission.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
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
const policies=[0,1,2,4,8,16,...[8,16].flatMap(direction=>[8,16,32,64].map(period=>({direction,period})))];
function trial(direction,replay=null){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 let cursor=0,mask=0,streak=0,sig=null,entered=false,lastMask=-1,ri=0,terminal=null;
 const inputs=[],changes=[];let prior='';
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(replay){if(replay[ri]?.frame===frame)mask=replay[ri++].mask;}
  else if(frame<=fixture.expected.frame){if(fixture.inputs[cursor]?.frame===frame)mask=fixture.inputs[cursor++].mask;}
  else mask=frame<FIRE?0:frame<FIRE+100?16:typeof direction==='number'?direction:Math.floor((frame-FIRE-100)/direction.period)%2===0?direction.direction:0;
  if(mask!==lastMask){inputs.push({frame,mask});lastMask=mask;}
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]},card=readAztecScorecard(ram,base,vic),local=readAztecLocalScore(ram,base,vic);
  if(frame===fixture.expected.frame){assert.equal(hash(ram),fixture.expected.ramSha256);assert.equal(card?.players[0]?.level,3);}
  if(frame>=FIRE&&!card&&ram[8]===1&&ram[3]===0x33)entered=true;
  if(!entered)continue;
  const p=card?.selectedPlayers===1?card.players[0]:null,s=p?JSON.stringify(p):null;
  streak=s&&s===sig?streak+1:s?1:0;sig=s;
  const state={stage:ram[3],deaths:ram[2],players:ram[8],base,vic,card:p,score:local?.players[0]?.score??null};
  const key=JSON.stringify(state);
  if(key!==prior){changes.push({frame,...state,ramSha256:hash(ram)});prior=key;}
  if(streak===25){terminal={frame,...state,ramSha256:hash(ram)};break;}
 }
 assert(entered,'Third challenge must be entered');
 return {direction,inputs,changes,terminal};
}
const results=[];let reproduced=false;
for(const direction of policies){
 const t=trial(direction);writeFileSync(resolve(out,'direction-'+(typeof direction==='number'?direction:direction.direction+'-pulse-'+direction.period)+'.json'),JSON.stringify(t,null,2));
 results.push({direction,terminal:t.terminal});
 if(t.terminal?.card?.level===4){assert.deepEqual(trial(direction,t.inputs),t);reproduced=true;break;}
}
writeFileSync(resolve(out,'manifest.json'),JSON.stringify({mediaSha256:expected,evidenceOnly:true,level4CandidateReproduced:reproduced,results},null,2));
console.log('AZTEC_STAGE4_EXPLORATION',JSON.stringify({reproduced,results}));
