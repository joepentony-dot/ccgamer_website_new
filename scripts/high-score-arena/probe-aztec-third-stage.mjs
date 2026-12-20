#!/usr/bin/env node
// Original cartridge evidence only. No snapshot restore, level skip, memory write or submission.
import {createAztecLocalAttempt} from '../../js/ccg-c64/arena/games/aztec-challenge/local-attempt.mjs';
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
const LIMIT=22000,FIRE=13887;
const mixed=process.argv[3]==='--mixed';
const expectedReturn=mixed
 ?{frame:16494,score:2750,ramSha256:'5066b264de6157cc4f427929aba7be10143eef07108b4c9feba6c21bdc573741'}
 :{frame:15124,score:2700,ramSha256:'7c26e04f7b492943345b7448675b8d509d89a6c91280934679745bf4c5fc54c9'};
function stageInput(frame){
 if(frame>=FIRE&&frame<FIRE+100)return 16;
 if(!mixed)return 0;
 // Right during the card and after FIRE, then up, down and held FIRE.
 if(frame<14250)return 8;
 if(frame<14500)return 1;
 if(frame<14800)return 2;
 return 16;
}
function trial(save){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 let cursor=0,mask=0,streak=0,sig=null,startCard=null,entered=false,maxDeaths=0,fifthLoss=false,returnCard=null,firstLive=null,previous='',previousState='',lastFrame=0;const finals=[];
 const cabinet=createAztecLocalAttempt(),lossFrames=[];
 let lastDeaths=0;
 const changes=[],observer=createAztecFirstGauntletBoundary();
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(frame<=fixture.expected.frame){if(fixture.inputs[cursor]?.frame===frame)mask=fixture.inputs[cursor++].mask;}
  else mask=stageInput(frame);
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);lastFrame=frame;
  const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]},card=readAztecScorecard(ram,base,vic),local=readAztecLocalScore(ram,base,vic);
  const retained=cabinet.observe({ram,screenBase:base,vic,ran:true},local);
  if(frame<expectedReturn.frame)assert.equal(retained,null,'Premature cabinet final');
  else{
   assert.equal(retained?.score,expectedReturn.score);
   assert.equal(retained.eligibleForSubmission,false);
  }
  if(frame>fixture.expected.frame&&ram[2]!==lastDeaths){
   if(ram[2]>lastDeaths)lossFrames.push(frame);
   lastDeaths=ram[2];
  }
  if(frame>=940){
   const previousPhase=observer.phase;
   const event=observer.observe({ram,screenBase:base,vic,ran:true,frame});
   if(event)finals.push(event);
   if(frame<=fixture.expected.frame)assert.equal(event,null,'Successful challenge must not produce a final score');
   assert.notEqual(observer.phase,'invalid',JSON.stringify({frame,previousPhase,base,vic,stage:ram[3],players:ram[8],deaths:ram[2],scoreBytes:Array.from(ram.subarray(0x60,0x68))}));
  }
  if(frame<=fixture.expected.frame){
   const p=card?.selectedPlayers===1?card.players[0]:null;
   const s=p?JSON.stringify(p):null;streak=s&&s===sig?streak+1:s?1:0;sig=s;
   if(frame===fixture.expected.frame){
    assert.equal(cursor,fixture.inputs.length);
    assert.equal(ram[8],1);assert.equal(ram[3],0x33);assert.equal(ram[2],0);
    startCard={frame,level:p?.level,phase:p?.phase,score:p?.score,ramSha256:hash(ram),stableFrames:streak};
    assert.deepEqual(startCard,fixture.expected,'Exact successful Stairs trace must reproduce the archived stable level-three card');
    assert.deepEqual(observer.stairsClear,{kind:'aztec-stairs-clear-evidence',level:3,phase:1,score:2660,deaths:2,frame:13787,stableFrames:25,verified:false,eligibleForSubmission:false});
    assert.equal(observer.final,null);
    streak=0;sig=null;
   }else continue;
  }
  if(frame>=(mixed?fixture.expected.frame+1:FIRE)&&card===null&&ram[8]===1&&ram[3]===0x33)entered=true;
  if(entered&&ram[8]===1&&ram[3]===0x33){maxDeaths=Math.max(maxDeaths,ram[2]);if(ram[2]===5)fifthLoss=true;if(!firstLive&&local?.kind==='live-ram')firstLive={frame,score:local.players[0]?.score,ramSha256:hash(ram)};}
  if(entered&&card?.selectedPlayers===1){const p=card.players[0],s=JSON.stringify(p);streak=s===sig?streak+1:1;sig=s;if(streak===25)returnCard={frame,level:p.level,phase:p.phase,score:p.score,stableFrames:25,ramSha256:hash(ram)};}else{streak=0;sig=null;}
  const state={frame,mask,base,vic,players:ram[8],stageByte:ram[3],deaths:ram[2],card:card?.players[0]??null,score:local?.players[0]?.score??null,scoreBytes:Array.from(ram.subarray(0x60,0x68)),enabled:r[0x15],spriteXY:Array.from(r.subarray(0,17))};
  const fingerprint=JSON.stringify({...state,frame:0});
  if(fingerprint!==previous||frame%250===0){changes.push({...state,ramSha256:hash(ram)});previous=fingerprint;}
  const boundary=JSON.stringify([state.stageByte,state.deaths,Boolean(state.card),state.players]);
  if(save&&(boundary!==previousState||frame%500===0||returnCard||frame===LIMIT)){
   const rgba=Buffer.from(m.vic2.frameBuffer),rgb=Buffer.alloc(384*272*3);for(let i=0,j=0;i<rgba.length;i+=4,j+=3){rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2];}
   const p=resolve(out,'stage3-'+frame);writeFileSync(p+'.ram',ram);writeFileSync(p+'.ppm',Buffer.concat([Buffer.from('P6\n384 272\n255\n'),rgb]));writeFileSync(p+'.json',JSON.stringify({...state,ramSha256:hash(ram)},null,2));
  }
  previousState=boundary;
  if(returnCard)break;
 }
 assert(startCard,'Missing pinned level-three entry');assert(entered,'Normal joystick input must enter the original third challenge');
 assert.equal(fifthLoss,true);assert.equal(maxDeaths,5);assert.deepEqual(returnCard,{...expectedReturn,level:3,phase:1,stableFrames:25});
 if(mixed)assert.equal(firstLive?.frame,13803,'Right must enter before FIRE');
 else assert.equal(firstLive?.frame,13911);
 assert.equal(firstLive?.score,2660);
 assert.deepEqual(finals,[{kind:'aztec-third-challenge-evidence',score:expectedReturn.score,frame:expectedReturn.frame,stableFrames:25,verified:false,eligibleForSubmission:false}]);assert.equal(observer.phase,'completed');
 assert.equal(lossFrames.length,5);
 if(mixed)assert.deepEqual(lossFrames,[14133,15335,15552,15952,16465]);
 return {lossFrames,startCard,stairsClear:observer.stairsClear,observerPhase:observer.phase,finals,entered,maxDeaths,fifthLoss,firstLive,returnCard,lastFrame,changes};
}
const original=trial(true),replay=trial(false);assert.deepEqual(replay,original,'Cold replay must reproduce every collected transition and hash');
const manifest={route:mixed?'mixed':'idle',mediaSha256:expected,artifactId:fixture.artifactId,evidenceOnly:true,level3EntryReproduced:true,replayMatched:true,level4Qualified:false,original};
writeFileSync(resolve(out,'manifest.json'),JSON.stringify(manifest,null,2));
console.log('AZTEC_STAGE3_NATIVE_EVIDENCE',JSON.stringify({startCard:original.startCard,entered:original.entered,maxDeaths:original.maxDeaths,fifthLoss:original.fifthLoss,firstLive:original.firstLive,returnCard:original.returnCard,lastFrame:original.lastFrame,replayMatched:true,evidenceOnly:true}));
