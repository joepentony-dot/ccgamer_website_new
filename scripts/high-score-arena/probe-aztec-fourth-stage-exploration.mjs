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

const FIRE=13887,LIMIT=22000;
const policies=[0,1,2,4,8,16,17,18,20,24];
const results=[];
for(const policy of policies){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 let cursor=0,mask=0,entry=false,previous='',stable=0,stage4=null;const changes=[];
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(frame<=fixture.expected.frame){if(fixture.inputs[cursor]?.frame===frame)mask=fixture.inputs[cursor++].mask;}
  else mask=frame<FIRE?0:frame<FIRE+100?16:policy;
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
  if(frame===fixture.expected.frame){assert.equal(hash(ram),fixture.expected.ramSha256);assert.equal(cursor,fixture.inputs.length);entry=true;}
  if(frame<fixture.expected.frame)continue;
  const card=readAztecScorecard(ram,base,vic),p=card?.selectedPlayers===1?card.players[0]:null;
  const state={stage:ram[3],deaths:ram[2],players:ram[8],card:p,base,vic};
  const key=JSON.stringify(state);
  if(key!==previous){changes.push({frame,mask,...state,ramSha256:hash(ram)});previous=key;}
  stable=p?.level===4&&ram[3]===0x34&&ram[8]===1?stable+1:0;
  if(stable===25){stage4={frame,card:p,ramSha256:hash(ram)};break;}
 }
 assert(entry);results.push({policy,stage4,changes});
 console.log('AZTEC_EXPLORATION',JSON.stringify({policy,stage4,transitions:changes.length}));
}
writeFileSync(resolve(out,'stage4-exploration.json'),JSON.stringify({mediaSha256:expected,evidenceOnly:true,qualified:false,results},null,2));
