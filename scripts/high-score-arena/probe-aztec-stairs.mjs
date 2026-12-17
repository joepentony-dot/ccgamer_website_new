#!/usr/bin/env node
// Evidence only. Exact archived normal input prefix, then ordinary joystick.
// No memory edits, state injection, skip keys, submissions or rank admission.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecScorecard,readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {stairsInput} from './aztec-stairs-input-policy.mjs';
const out=process.argv[2];assert(out,'Output directory required');
const root=resolve(import.meta.dirname,'../..'),hash=b=>createHash('sha256').update(b).digest('hex');
const expected='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795',media=resolve(root,'emulator/c64/media/cartridge-replacements');
const cat=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));assert.equal(cat.ownerRedistributionAttested,true);assert.deepEqual(cat.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,expected,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),expected);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
const fixture=JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-level2-native-input.json'),'utf8')),prefix=fixture.inputs.filter(e=>e.frame<7200),LIMIT=18000;
const historicalRoutes=[{target:80,lookAhead:85,clearance:36},{target:174,lookAhead:110,clearance:42},{target:268,lookAhead:110,clearance:42},{target:174,lookAhead:140,clearance:48,strategy:'hold-safe'},{target:112,lookAhead:125,clearance:36,strategy:'hold-safe'}];
const gapRoutes=[{target:174,lookAhead:85,clearance:36,strategy:'gap-escape'},{target:174,lookAhead:140,clearance:48,strategy:'gap-escape'},{target:112,lookAhead:60,clearance:32,strategy:'gap-escape'}];
const newRoutes=[{target:268,clearance:36,strategy:'timed-cross'},{target:300,clearance:32,strategy:'timed-cross'},{target:204,clearance:28,strategy:'timed-cross'}];
const routes=process.argv.includes('--new-routes')?newRoutes:process.argv.includes('--historical')?[...historicalRoutes,...gapRoutes]:[...historicalRoutes,...gapRoutes,...newRoutes];
mkdirSync(out,{recursive:true});
function trial(route,replay=null){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 let mask=0,lastMask=-1,replayIndex=0,previous='',startCard=null,entered=false,maxDeaths=0,fifthLoss=false,returnCard=null,streak=0,signature=null,lastFrame=0;
 const inputs=[],changes=[],tag=routeTag(route)+(replay?'-replay':'');
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(replay){if(replay[replayIndex]?.frame===frame)mask=replay[replayIndex++].mask;}
  else if(frame<7200){mask=0;for(const e of prefix)if(!e.key&&frame>=e.frame&&frame<e.frame+e.hold)mask|=e.mask;}
  else{const r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535;mask=stairsInput({ram:m.mem.ram,regs:r,screenBase:base,...route});}
  assert([0,1,2,4,8,16].includes(mask));if(mask!==lastMask){inputs.push({frame,mask});lastMask=mask;}
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);lastFrame=frame;
  const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]},card=readAztecScorecard(ram,base,vic),local=readAztecLocalScore(ram,base,vic);
  if(frame===7005){assert.equal(hash(ram),fixture.expectedOutcome.ramSha256);assert.equal(card?.players[0]?.score,1060);assert.equal(card?.players[0]?.level,2);startCard={frame,score:1060,ramSha256:hash(ram)};}
  if(frame>=7129&&ram[3]===0x32&&local?.kind==='live-ram')entered=true;
  if(entered&&ram[8]===1&&ram[3]===0x32){maxDeaths=Math.max(maxDeaths,ram[2]);if(ram[2]===5)fifthLoss=true;}
  if(entered&&card?.selectedPlayers===1){const p=card.players[0],sig=JSON.stringify(p);streak=sig===signature?streak+1:1;signature=sig;if(streak===25)returnCard={frame,level:p.level,phase:p.phase,score:p.score,ramSha256:hash(ram),stableFrames:25};}else{streak=0;signature=null;}
  if(frame>=7005){
   const state={frame,mask,base,vic,players:ram[8],stageByte:ram[3],deaths:ram[2],card:card?.players[0]??null,score:local?.players[0]?.score??null,enabled:r[0x15],spriteXY:Array.from(r.subarray(0,17))};
   const fingerprint=JSON.stringify({...state,frame:0});if(fingerprint!==previous||frame%250===0){changes.push({...state,ramSha256:hash(ram)});previous=fingerprint;}
   if(frame===7005||frame===7129||frame%500===0||returnCard||frame===LIMIT){
    const rgba=Buffer.from(m.vic2.frameBuffer),rgb=Buffer.alloc(384*272*3);for(let i=0,j=0;i<rgba.length;i+=4,j+=3){rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2];}
    const p=resolve(out,tag+'-'+frame);writeFileSync(p+'.ram',ram);writeFileSync(p+'.ppm',Buffer.concat([Buffer.from('P6\n384 272\n255\n'),rgb]));writeFileSync(p+'.json',JSON.stringify({...state,ramSha256:hash(ram)},null,2));
   }
  }
  if(returnCard)break;
 }
 return {route,inputs,changes,startCard,entered,maxDeaths,fifthLoss,returnCard,lastFrame,success:Boolean(startCard&&entered&&!fifthLoss&&returnCard?.level===3&&returnCard.phase===1&&returnCard.score>=1060)};
}
const routeTag=route=>'target-'+route.target+(route.strategy?'-'+route.strategy:'')+(route.strategy==='gap-escape'?'-'+route.lookAhead+'-'+route.clearance:'');
const results=[];let winner=null;
for(const route of routes){const t=trial(route);writeFileSync(resolve(out,routeTag(route)+'-trace.json'),JSON.stringify(t));results.push({route,startCard:t.startCard,entered:t.entered,maxDeaths:t.maxDeaths,fifthLoss:t.fifthLoss,returnCard:t.returnCard,lastFrame:t.lastFrame,success:t.success});console.log('AZTEC_STAIRS_PROBE',JSON.stringify(results.at(-1)));if(t.success){winner=t;break;}}
let reproduced=false;if(winner){const replay=trial(winner.route,winner.inputs);assert.deepEqual(replay,winner,'Exact cold replay of normal input');reproduced=true;writeFileSync(resolve(out,'successful-input-trace.json'),JSON.stringify(winner));}
const manifest={mediaSha256:expected,evidenceOnly:true,level3Qualified:reproduced,results};writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2));console.log('AZTEC_STAIRS_EVIDENCE',JSON.stringify(manifest));
// No successful route is a valid exploration result, NOT rank qualification.
