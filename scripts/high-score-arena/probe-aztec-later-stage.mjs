#!/usr/bin/env node
/** Bounded evidence exploration; never part of production ranking.
 * Run with exact checked-in CRT/ROMs, no POKEs, save-state or keyboard skip.
 * A successful later-stage trace is replayed cold with recorded input only.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecScorecard,readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {gauntletInput} from './aztec-gauntlet-input-policy.mjs';
const out=process.argv[2];assert(out,'Usage: node probe-aztec-later-stage.mjs OUTPUT');
const root=resolve(import.meta.dirname,'../..'),hash=b=>createHash('sha256').update(b).digest('hex');
const media=resolve(root,'emulator/c64/media/cartridge-replacements'),expected='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const cat=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));assert.equal(cat.ownerRedistributionAttested,true);assert.deepEqual(cat.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,expected,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),expected);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
mkdirSync(out,{recursive:true});
const LIMIT=6500,leads=[48,64,80,96,112,128];
function trial(lead,replay=null,save=false){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 const inputs=[],changes=[];let mask=0,previousMask=-1,previousState='',started=false,firstFailure=null,later=null,lastScore=0,policyFrames=0,lastFrame=0;
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);
  if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(replay){const e=replay.find(x=>x.frame===frame);if(e)mask=e.mask;}
  else if(frame>=1000){
   const r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535;
   const live=started||base===0x400&&r[0x11]===27&&r[0x16]===216&&r[0x18]===30;
   mask=live?gauntletInput({ram:m.mem.ram,regs:r,screenBase:base,lead}):frame<1100?16:0;
  }else mask=0;
  assert([0,1,2,16].includes(mask));if(mask===1||mask===2)policyFrames++;
  if(mask!==previousMask){inputs.push({frame,mask});previousMask=mask;}
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);lastFrame=frame;
  const ram=m.mem.ram,r=m.vic2.regs,screenBase=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
  const card=readAztecScorecard(ram,screenBase,vic),local=readAztecLocalScore(ram,screenBase,vic);
  if(local?.kind==='live-ram'){started=true;lastScore=local.players[0].score;}
  if(card&&started){const p=card.players[0];if(card.selectedPlayers===1&&p.level>1){later={frame,level:p.level,phase:p.phase,score:p.score,ramSha256:hash(ram)};}else if(card.selectedPlayers===1&&p.level===1)firstFailure={frame,score:p.score};}
  const state={players:ram[8],deaths:ram[2],level:card?.players[0]?.level??null,phase:card?.players[0]?.phase??null,score:local?.players[0]?.score??null,screenBase,vic};
  const fingerprint=JSON.stringify(state);
  if(fingerprint!==previousState){changes.push({frame,...state,ramSha256:hash(ram)});previousState=fingerprint;}
  if(later||firstFailure){if(save){writeFileSync(resolve(out,'boundary.ram'),ram);writeFileSync(resolve(out,'boundary.json'),JSON.stringify({frame,state,later,firstFailure},null,2));}break;}
 }
 return {lead,inputs,changes,started,firstFailure,later,lastScore,policyFrames,lastFrame};
}
const results=[];let winner=null;
for(const lead of leads){const t=trial(lead);results.push({lead,firstFailure:t.firstFailure,later:t.later,lastScore:t.lastScore,policyFrames:t.policyFrames,lastFrame:t.lastFrame});console.log('AZTEC_GAUNTLET_PROBE',JSON.stringify(results.at(-1)));if(t.later){winner=t;break;}}
let reproduced=false;
if(winner){const replay=trial(winner.lead,winner.inputs,true);assert.deepEqual(replay,winner,'Recorded normal input must reproduce exact original progression');reproduced=true;writeFileSync(resolve(out,'successful-input-trace.json'),JSON.stringify(winner,null,2));}
writeFileSync(resolve(out,'manifest.json'),JSON.stringify({mediaSha256:expected,evidenceOnly:true,results,laterStageQualified:reproduced},null,2));
console.log('AZTEC_LATER_STAGE_EVIDENCE',JSON.stringify({laterStageQualified:reproduced,results}));
if(!reproduced)process.exitCode=2;
