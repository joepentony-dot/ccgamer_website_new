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
import {createAztecFirstGauntletBoundary,hasAztecBoundaryCode} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
import {createAztecCabinetScore} from '../../js/ccg-c64/arena/view/aztec-cabinet-score.mjs';
import {TEMPLE_ROUTES,templeInput,createTempleEvidence,templeResetInput,createTempleResetTrace,matchesTempleRestartAnchor,TEMPLE_HAZARD_ROUTE,templeHazardInput,matchesTempleSecondAttempt,matchesTempleSecondAttemptAnchor,TEMPLE_BOUNDED_HAZARD_ROUTE,createBoundedTempleHazardInput,matchesBoundedTempleFailure,createTempleLossRecorder,TEMPLE_MIXED_HAZARD_ROUTE,createMixedTempleHazardInput,matchesMixedTempleFailure,createTempleObserverTrace,TEMPLE_GROUND_TIMING_ROUTE,createGroundTimingTempleInput,matchesTempleFourthEntry,fourthStageInput,FOURTH_STAGE_WINDOW,createFourthStageEvidence} from './aztec-temple-input-policy.mjs';
const out=process.argv[2];assert(out,'Output directory required');const requested=process.argv[3]??'neutral-control';const route=TEMPLE_ROUTES.find(x=>x.name===requested)??([TEMPLE_HAZARD_ROUTE,TEMPLE_BOUNDED_HAZARD_ROUTE,TEMPLE_MIXED_HAZARD_ROUTE,TEMPLE_GROUND_TIMING_ROUTE].includes(requested)?{name:requested}:null);assert(route,'Choose a known bounded route');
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

const FIRE=13887,LIMIT=24000;
function state(m,frame){
 const ram=m.mem.ram,r=m.vic2.regs,base=(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic={d011:r[0x11],d016:r[0x16],d018:r[0x18]};
 const card=readAztecScorecard(ram,base,vic)?.players[0]??null;
 let points=0,scale=1;
 for(let i=0;i<4;i++){const b=ram[0x60+i];if((b>>>4)>9||(b&15)>9||ram[0x64+i]!==0){points=null;break;}points+=((b>>>4)*10+(b&15))*scale;scale*=100;}
 return {frame,ram,base,vic,card,points,active:base===1024&&vic.d011===27&&vic.d016===216&&vic.d018===28&&ram[3]===0x33&&ram[8]===1};
}
function finishSecondAttempt(m,entryFrame,cabinet,fresh,previousScore,fireAt){
 // Keep the same machine and cabinet. Finish the original FIRE pulse, then
 // neutral joystick, matching the previously observed first-failure route.
 // This extension begins AFTER the pinned restart hash has been captured.
 let candidate=null,retainedFrames=0,lastFrame=entryFrame,terminalHash=null;
 for(let frame=entryFrame+1;frame<=entryFrame+1800;frame++){
  m.joyPort1=255;m.joyPort2=frame<fireAt+100?239:255;
  assert.equal(m.runFrame(),true);lastFrame=frame;
  const s=state(m,frame);
  const e=fresh.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true,frame});
  const displayed=cabinet.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true});
  assert.notEqual(fresh.phase,'invalid','Second native attempt must not inherit stale observer state');
  if(!candidate){
   if(e){
    assert(matchesTempleSecondAttempt({previousScore,entryFrame,candidate:e,cabinetFinal:cabinet.final,displayed}),'Second native candidate must match the same cabinet and must not reuse the previous score');
    candidate=e;terminalHash=hash(s.ram);
   }else assert.equal(cabinet.final,null,'No retained prior final or premature second result');
  }else{
   assert.equal(e,null,'No duplicate second candidate');
   assert.equal(cabinet.final?.score,candidate.score);
   assert.equal(displayed?.players[0]?.score,candidate.score);
   retainedFrames++;
   if(retainedFrames===100)break;
  }
 }
 return {candidate,terminalHash,retainedFrames,lastFrame,qualified:Boolean(candidate?.score>0&&retainedFrames===100)};
}
function resetAfterFailure(m,start,cabinet,terminal){
 // Actual physical RUN/STOP is mapped to F9 by the existing C64 core.
 // Re-select single player with F1; require a zero level-one card, then
 // normal FIRE and the fresh observer's ready -> gauntlet transition.
 const fresh=createAztecFirstGauntletBoundary(),resetTrace=createTempleResetTrace();
 const repeat=route.name==='stop-and-jump'||route.name==='alternate-timing'||route.name===TEMPLE_BOUNDED_HAZARD_ROUTE||route.name===TEMPLE_MIXED_HAZARD_ROUTE||route.name===TEMPLE_GROUND_TIMING_ROUTE;
 let zero=null,streak=0,fireAt=null,events=[],cabinetReset=null;
 const initialLock=cabinet.final?.score===terminal.score&&cabinet.retained?.kind==='aztec-first-failure-local';
 for(let frame=start+1;frame<=start+6000;frame++){
  const age=frame-start;
  const input=templeResetInput(age,{repeat,fireDelay:fireAt===null?null:fireAt-start});
  m.cia1.setKey(...KEY_MAP.F9,input.runStop);
  m.cia1.setKey(...KEY_MAP.F1,input.selectOne);
  m.joyPort1=255;m.joyPort2=255^input.mask;
  assert.equal(m.runFrame(),true);
  const s=state(m,frame),p=s.card;
  resetTrace.observe(age,{stage:s.ram[3],players:s.ram[8],deaths:s.ram[2],score:s.points,screenBase:s.base,vic:s.vic,card:p},input);
  const displayed=cabinet.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true});
  if(initialLock&&!cabinetReset){
   if(cabinet.final===null){
    assert(p?.level===1&&p.phase===1&&p.score===0&&s.ram[8]===1&&s.ram[2]===0&&s.points===0,'Cabinet must clear only at genuine zero restart');
    cabinetReset={frame,score:s.points};
   }else{
    assert.equal(cabinet.final.score,terminal.score);assert.equal(displayed?.players[0]?.score,terminal.score);
   }
  }
  if(fireAt===null){
   if(p?.level===1&&p.phase===1&&p.score===0&&s.ram[8]===1&&s.ram[2]===0&&s.points===0)streak++;
   else streak=0;
   if(streak===25){zero={frame,ramSha256:hash(s.ram),score:0,level:1};fireAt=frame+100;fresh.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true,frame});assert.equal(fresh.phase,'ready');}
  }else{
   const e=fresh.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true,frame});if(e)events.push(e);
   assert.notEqual(fresh.phase,'invalid','fresh observer must not inherit prior score or terminal state');
   if(fresh.phase==='gauntlet'){
    assert.equal(s.points,0);assert.equal(fresh.final,null);if(initialLock){assert(cabinetReset);assert.equal(cabinet.final,null);}
    const entered={frame,ramSha256:hash(s.ram),score:0};
    const secondAttempt=repeat?finishSecondAttempt(m,frame,cabinet,fresh,terminal.score,fireAt):null;
    return {zero,entered,events,initialLock,cabinetReset,repeat,trace:resetTrace.snapshot(),secondAttempt};
   }
  }
 }
 m.cia1.setKey(...KEY_MAP.F9,false);m.cia1.setKey(...KEY_MAP.F1,false);
 return {zero,entered:null,events,initialLock,cabinetReset,repeat,trace:resetTrace.snapshot()};
}
function captureNative(m,s,mask){
 return {frame:s.frame,stage:s.ram[3],players:s.ram[8],deaths:s.ram[2],score:s.points,scoreBytes:Array.from(s.ram.subarray(0x60,0x68)),screenBase:s.base,vic:s.vic,card:s.card,codeOK:hasAztecBoundaryCode(s.ram),mask,enabled:m.vic2.regs[0x15],xy:Array.from(m.vic2.regs).slice(0,16),highX:m.vic2.regs[0x10]};
}
function exploreFourth(m,entry,cabinet,entryHistory){
 const evidence=createFourthStageEvidence(entry);
 let outcome=null;
 for(let age=1;age<=FOURTH_STAGE_WINDOW;age++){
  const frame=entry+age,mask=fourthStageInput(age);
  m.joyPort1=255;m.joyPort2=255^mask;
  assert.equal(m.runFrame(),true);
  const s=state(m,frame),display=cabinet.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true});
  outcome=evidence.observe({...captureNative(m,s,mask),cabinetFinal:cabinet.final,cabinetDisplay:display});
  if(outcome)break;
 }
 const lastHash=hash(m.mem.ram);
 assert.equal(outcome?.kind,'fourth-failure-observed');
 assert.equal(outcome.score,3880);assert.equal(outcome.frame,17514);
 assert.equal(lastHash,'fc4d1c1c8e91b3504a8ad65154698ef6a18b29ec58c267c1bccbde5d885fe092');
 assert.equal(cabinet.final?.kind,'aztec-fourth-challenge-evidence');
 assert.equal(cabinet.final?.score,outcome.score);
 assert.equal(cabinet.retained?.players[0]?.score,outcome.score);
 assert.equal(cabinet.retained?.eligibleForSubmission,false);
 // Same real machine and cabinet; native restart remains exploratory until qualified.
 const reset=resetAfterFailure(m,outcome.frame,cabinet,outcome);
 // Pin the independently observed native restart and consecutive finish (run 50321871754).
 assert.equal(reset.initialLock,true);
 assert.deepEqual(reset.zero,{frame:18522,ramSha256:'48cd5c2949576920fbda42795fce5e02ae56cf0664df385682425c7582c16d26',score:0,level:1});
 assert.deepEqual(reset.cabinetReset,{frame:18522,score:0});
 assert.deepEqual(reset.entered,{frame:18646,ramSha256:'ecb2d9e23c342af351a5b3506c5315c3aef233238167f3e4ca0c1a3d6d52a5d2',score:0});
 assert.equal(reset.secondAttempt?.qualified,true);
 assert.equal(reset.secondAttempt.candidate.score,10);
 assert.equal(reset.secondAttempt.candidate.frame,19048);
 assert.equal(reset.secondAttempt.terminalHash,'5a11683445327a0116fb5885d3a0db4d5b7137efdf700316057f6f70b9501bc1');
 assert.equal(reset.secondAttempt.retainedFrames,100);
 return {entryHistory,outcome,lastHash,...evidence.snapshot(),qualified:false,localFinalQualified:true,reset};
}
function trial(){
 const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
 const evidence=createTempleEvidence(),cabinet=createAztecCabinetScore(),boundedHazard=createBoundedTempleHazardInput(),mixedHazard=createMixedTempleHazardInput(),groundTiming=createGroundTimingTempleInput(),lossRecorder=createTempleLossRecorder(),mirror=route.name===TEMPLE_MIXED_HAZARD_ROUTE?createAztecFirstGauntletBoundary():null,observerTrace=mirror?createTempleObserverTrace():null;let entryHistory=[],cursor=0,mask=0,firstActive=null,terminal=null,previous=null,trace=[],samples=[],maxDeaths=0,lastFrame=0;
 for(let frame=1;frame<=LIMIT;frame++){
  if(frame===950)m.cia1.setKey(...KEY_MAP.F1,true);if(frame===958)m.cia1.setKey(...KEY_MAP.F1,false);
  if(frame<=fixture.expected.frame){if(fixture.inputs[cursor]?.frame===frame)mask=fixture.inputs[cursor++].mask;}
  else if(firstActive!==null){
   if([TEMPLE_HAZARD_ROUTE,TEMPLE_BOUNDED_HAZARD_ROUTE,TEMPLE_MIXED_HAZARD_ROUTE,TEMPLE_GROUND_TIMING_ROUTE].includes(route.name)){const s=state(m,frame-1),inputState={active:s.active,regs:m.vic2.regs};mask=route.name===TEMPLE_HAZARD_ROUTE?templeHazardInput(inputState):route.name===TEMPLE_BOUNDED_HAZARD_ROUTE?boundedHazard.observe(inputState):route.name===TEMPLE_MIXED_HAZARD_ROUTE?mixedHazard.observe(inputState):groundTiming.observe(inputState);}
   else mask=templeInput(route,frame-firstActive-1);
  }else mask=frame>=FIRE&&frame<FIRE+100?16:0;
  if(mask!==previous){trace.push({frame,mask});previous=mask;}
  m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);lastFrame=frame;
  const s=state(m,frame),p=s.card;
  if(frame>=940){
   const display=cabinet.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true});
   if(mirror){
    const candidate=mirror.observe({ram:s.ram,screenBase:s.base,vic:s.vic,ran:true,frame});
    observerTrace.observe({frame,phase:mirror.phase,stage:s.ram[3],players:s.ram[8],deaths:s.ram[2],score:s.points,scoreBytes:Array.from(s.ram.subarray(0x60,0x68)),screenBase:s.base,vic:s.vic,card:p,codeOK:hasAztecBoundaryCode(s.ram),local:readAztecLocalScore(s.ram,s.base,s.vic),mask,candidate:candidate??null,cabinetFinal:cabinet.final,cabinetDisplay:display});
   }
  }
  if(frame<fixture.expected.frame)continue;
  if(frame===fixture.expected.frame){
   assert.equal(cursor,fixture.inputs.length);assert.equal(s.ram[8],1);assert.equal(s.ram[3],0x33);
   assert.equal(p?.score,fixture.expected.score);assert.equal(hash(s.ram),fixture.expected.ramSha256);
  }
  if(s.active&&firstActive===null)firstActive=frame;
  if(firstActive!==null){lossRecorder.observe({frame,stage:s.ram[3],players:s.ram[8],deaths:s.ram[2],active:s.active,mask,regs:m.vic2.regs});if(s.ram[3]===0x33)maxDeaths=Math.max(maxDeaths,s.ram[2]);}
  if(route.name===TEMPLE_GROUND_TIMING_ROUTE&&firstActive!==null){
   entryHistory.push(captureNative(m,s,mask));if(entryHistory.length>64)entryHistory.shift();
  }
  terminal=evidence.observe({stage:s.ram[3],players:s.ram[8],deaths:s.ram[2],card:p,active:s.active,score:s.points,frame});
  if(frame%100===0||terminal||samples.at(-1)?.stage!==s.ram[3]||samples.at(-1)?.deaths!==s.ram[2]){
   samples.push({frame,stage:s.ram[3],deaths:s.ram[2],players:s.ram[8],vic:s.vic,score:s.points,card:p,ramSha256:hash(s.ram)});
  }
  if(terminal)break;
 }
 assert(firstActive!==null,'Original Temple entry must reproduce');
 let reset=null;
 if(terminal?.kind==='third-failure'){
  if(route.name==='neutral-control'){assert.equal(cabinet.final?.score,terminal.score,'Known native route must retain cabinet first failure');assert.equal(cabinet.retained?.eligibleForSubmission,false);}
  reset=resetAfterFailure(m,lastFrame,cabinet,terminal);
 }
 const base={route:route.name,firstActive,terminal,maxDeaths,lastFrame,reset,trace,samples,lossWindows:lossRecorder.snapshot(),observerTrace:observerTrace?.snapshot()??null};
 const fourthEntryRegression=route.name===TEMPLE_GROUND_TIMING_ROUTE?matchesTempleFourthEntry(base):null;
 assert.notEqual(fourthEntryRegression,false,'Native fourth entry score, zero losses, time and RAM hash must reproduce');
 const fourth=fourthEntryRegression?exploreFourth(m,lastFrame,cabinet,entryHistory):null;
 return {...base,fourthEntryRegression,fourth};
}
const original=trial(),replay=trial();assert.deepEqual(replay,original,'Cold replay must match actual route and reset evidence');
const restartRegression=matchesTempleRestartAnchor(route.name,original);
assert.notEqual(restartRegression,false,'Known native restart regression: exact score, stable zero card, cabinet clear, fresh entry and RAM hashes must reproduce');
const secondAttemptRegression=matchesTempleSecondAttemptAnchor(route.name,original);
assert.notEqual(secondAttemptRegression,false,'Known consecutive native attempt must reproduce exact positive final, RAM hash and retention');
const boundedFailureRegression=route.name===TEMPLE_BOUNDED_HAZARD_ROUTE?matchesBoundedTempleFailure(original):null;
assert.notEqual(boundedFailureRegression,false,'Bounded native failure and all five loss windows must reproduce');
const mixedFailureRegression=route.name===TEMPLE_MIXED_HAZARD_ROUTE?matchesMixedTempleFailure(original):null;
assert.notEqual(mixedFailureRegression,false,'Known mixed native route must reproduce terminal and loss frames');
const actualReset=original.fourth?.reset??original.reset;
const manifest={restartRegression,secondAttemptRegression,boundedFailureRegression,mixedFailureRegression,secondAttemptQualified:actualReset?.secondAttempt?.qualified===true,mediaSha256:expected,evidenceOnly:true,replayMatched:true,original,level4EntryObserved:original.terminal?.kind==='fourth-entry',level4LocalFinalQualified:original.fourth?.localFinalQualified===true,level4Qualified:false,resetQualified:Boolean(actualReset?.zero&&actualReset?.entered&&actualReset?.initialLock&&actualReset?.cabinetReset)};
writeFileSync(resolve(out,route.name+'-manifest.json'),JSON.stringify(manifest,null,2));
console.log('AZTEC_TEMPLE_ROUTE_EVIDENCE',JSON.stringify({route:route.name,firstActive:original.firstActive,terminal:original.terminal,maxDeaths:original.maxDeaths,reset:original.reset?{...original.reset,trace:undefined,traceSamples:original.reset.trace.length}:null,level4EntryObserved:manifest.level4EntryObserved,fourthEntryRegression:original.fourthEntryRegression,fourth:original.fourth?{departure:original.fourth.departure,fiveLoss:original.fourth.fiveLoss,outcome:original.fourth.outcome,lastFrame:original.fourth.lastFrame,lastHash:original.fourth.lastHash,localFinalQualified:original.fourth.localFinalQualified,reset:original.fourth.reset?{...original.fourth.reset,trace:undefined}:null}:null,level4Qualified:false,resetQualified:manifest.resetQualified,secondAttemptQualified:manifest.secondAttemptQualified}));

if(route.name===TEMPLE_MIXED_HAZARD_ROUTE){
 assert.equal(original.observerTrace?.firstInvalid,null,'Mixed native boundary must remain valid');
 assert.equal(original.observerTrace?.last?.cabinetFinal?.score,2760,'Mixed native cabinet must lock exact final');
 assert.equal(manifest.resetQualified,true,'Mixed route must rearm from a genuine restart');
 assert.equal(manifest.secondAttemptQualified,true,'Mixed route must finish a fresh positive second attempt');
}
