#!/usr/bin/env node
// Bounded, offline original-cartridge qualification. No memory injection, saves,
// account credentials, network access, scores written to the Arena, or fabricated fixtures.
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve} from "node:path";
import {C64Machine} from "../../js/ccg-c64/core/machine.js";
import {HOSTED_C64_ROMS} from "../../js/ccg-c64/hosted-roms.js";
import {createLocalScoreReader} from "../../js/ccg-c64/arena/view/future-local-score.mjs";
import {createParadroidRunObserver,classifyParadroidBoundary} from "../../js/ccg-c64/arena/games/paradroid/ranked-observer.mjs";
import {createParadroidNativeController} from "../../js/ccg-c64/arena/games/paradroid/native-ranked-controller.mjs";

const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const root=resolve(import.meta.dirname,"../..");
const output=process.argv[2];
const requireTerminal=process.argv.includes("--terminal");
const requireBoundaries=process.argv.includes("--boundaries");
const requireMounted=process.argv.includes("--mounted");
assert.ok(!requireMounted||requireBoundaries,"Controller qualification requires native boundaries");
assert.ok(!requireBoundaries||requireTerminal,"Boundary qualification requires terminal replay");
// Optional next-stage qualification: obtain a genuine nonzero terminal score
// without changing the existing positive-display gate or any runtime rule.
assert.ok(output,"Explicit output directory required");
mkdirSync(output,{recursive:true});
const media=resolve(root,"emulator/c64/media/cartridge-replacements");
const expected="996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8";
const catalog=JSON.parse(readFileSync(resolve(media,"active.json"),"utf8"));
assert.equal(catalog.ownerRedistributionAttested,true);
assert.deepEqual(catalog.games.filter(x=>x[0]==="Paradroid"&&x[1]==="paradroid.crt"),[["Paradroid","paradroid.crt",65728,expected,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,"paradroid.crt")));
assert.equal(crt.length,65728);
assert.equal(hash(crt),expected);
const firmware={};
for(const spec of HOSTED_C64_ROMS){
 const data=new Uint8Array(readFileSync(resolve(root,"emulator/c64/firmware",spec.file)));
 assert.equal(data.length,spec.bytes);
 assert.equal(hash(data),spec.sha256);
 firmware[spec.key]=data;
}
function createMachine(){
 const m=new C64Machine();
 m.loadROMs(firmware);
 assert.equal(m.loadCartridge(crt).hwType,19);
 m.joyPort1=m.joyPort2=255;
 return m;
}
function sample(m,reader){
 const v=m.vic2.regs;
 return reader.observe({ram:m.mem.ram,screenBase:(m.cia2.vicBank+((v[0x18]>>>4)&15)*1024)&65535,
   vic:{d011:v[0x11],d016:v[0x16],d018:v[0x18]},ran:true});
}
function rankedSample(m,observed){
 const v=m.vic2.regs;
 return classifyParadroidBoundary(observed,m.mem.ram,(m.cia2.vicBank+((v[0x18]>>>4)&15)*1024)&65535,{d011:v[0x11],d016:v[0x16],d018:v[0x18]});
}
// The captured genuine gameplay viewport is x39..342, y104..231; the
// white player droid is centred at (191,168). Enemy droids use black
// pixels in that viewport. Group nearby dark pixels and aim using the
// normal eight-way port-2 joystick. This is a search heuristic, not a
// claim that a particular route has already scored.
function aim(m){
 const pixels=m.vic2.frameBuffer;
 if(!pixels||pixels.length!==384*272*4)return null;
 let best=null;
 for(let y=112;y<225;y+=4)for(let x=48;x<336;x+=4){
  const dx=x-191,dy=y-168,dist=Math.hypot(dx,dy);
  if(dist<14||dist>151)continue;
  let count=0;
  for(let oy=-5;oy<=5;oy++)for(let ox=-5;ox<=5;ox++){
   const i=((y+oy)*384+x+ox)*4;
   if(pixels[i]===0&&pixels[i+1]===0&&pixels[i+2]===0)count++;
  }
  if(count<10)continue;
  const weight=dist-Math.min(count,50)*0.28;
  if(!best||weight<best.weight)best={dx,dy,dist,weight};
 }
 return best;
}
function direction(dx,dy){
 let mask=0;
 if(Math.abs(dx)>=Math.abs(dy)*0.42&&dx!==0)mask|=dx>0?8:4;
 if(Math.abs(dy)>=Math.abs(dx)*0.42&&dy!==0)mask|=dy>0?2:1;
 return mask;
}
const tactics=[
 {name:"early-diagonal-fire",start:1280,approach:65,cycle:26,patrol:[10,2,8,1,4,5,9,6]},
 {name:"close-aimed-pulses",start:1320,approach:35,cycle:18,patrol:[2,10,8,9,1,5,4,6]},
 {name:"distant-aimed-fire",start:1260,approach:100,cycle:34,patrol:[8,2,4,1,10,5,9,6]},
 {name:"alternate-retreat",start:1350,approach:50,cycle:22,patrol:[10,8,2,4,1,5,9,6]}
];
const results=[];
function save(name,m,data){
 const ram=Buffer.from(m.mem.ram);
 const rgba=Buffer.from(m.vic2.frameBuffer);
 assert.equal(ram.length,65536);
 assert.equal(rgba.length,384*272*4);
 const rgb=Buffer.alloc(384*272*3);
 for(let i=0,j=0;i<rgba.length;i+=4,j+=3){rgb[j]=rgba[i];rgb[j+1]=rgba[i+1];rgb[j+2]=rgba[i+2];}
 writeFileSync(resolve(output,name+".ram"),ram);
 writeFileSync(resolve(output,name+".ppm"),Buffer.concat([Buffer.from("P6\n384 272\n255\n"),rgb]));
 writeFileSync(resolve(output,name+".json"),JSON.stringify({...data,ramSha256:hash(ram),rgbaSha256:hash(rgba)},null,2));
}
function boundarySample(m,observed,frame,mask){
 const v=m.vic2.regs;
 return {frame,mask,observed,screenBase:(m.cia2.vicBank+((v[0x18]>>>4)&15)*1024)&65535,
  vic:{d011:v[0x11],d016:v[0x16],d018:v[0x18]},ramSha256:hash(m.mem.ram),rgbaSha256:hash(m.vic2.frameBuffer)};
}
// Compare the exact cold-boot input path with a neutral control. Never
// derive a ranked start from elapsed time or merely a visible zero score.
function neutralControl(){
 const m=createMachine(),reader=createLocalScoreReader("paradroid"),samples=[],observer=createParadroidRunObserver();
 let firstDisplayed=null,firstReady=null;
 for(let frame=1;frame<=1587;frame++){
  m.joyPort2=255;assert.equal(m.runFrame(),true);
  const seen=sample(m,reader);observer.observe(rankedSample(m,seen),true);
  if(observer.canArm&&firstReady===null)firstReady={frame,score:seen.score};
  assert.equal(observer.phase,'waiting','Neutral control must never start a ranked game');
  if(!firstDisplayed&&seen?.kind==="displayed")firstDisplayed={frame,score:seen.score};
  if([949,958,1250,1587].includes(frame)){
   const v=m.vic2.regs,data={frame,mask:0,observed:seen,screenBase:(m.cia2.vicBank+((v[0x18]>>>4)&15)*1024)&65535,vic:{d011:v[0x11],d016:v[0x16],d018:v[0x18]}};
   save("boundary-neutral-"+frame,m,data);samples.push(data);
  }
 }
 return {firstDisplayed,firstReady,phase:observer.phase,samples};
}
// Use the real native controller/host/run lifecycle against a disposable
// in-memory transport, never a real account or score service. No fixture scores
// enter the observer; all frame evidence comes from the original cartridge.
function mountedFixture(){
 const bests=[],requests=[],receipts=[],results=[],boardRows=[],statuses=[];
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(){},removeEventListener(){}};
 const member={mode:'ranked',memberId:'native-fixture-member',displayName:'Native Pilot',consent:true};
 const reply=(status,publicRankingUpdated=false)=>({status,verification:'community-unverified',publicRankingUpdated});
 const makeTransport=()=>{let active=false,closed=false;return {
  enabled:true,
  async start(){assert(!closed&&!active);active=true;requests.push('start');return reply('started');},
  async finish(f){assert(!closed&&active);active=false;requests.push('finish');receipts.push(f.score);const prior=boardRows[0]?.score??-1;if(f.score>prior){boardRows.splice(0,1,{displayName:member.displayName,score:f.score});return reply('recorded',true);}return reply('not-ranked');},
  async cancel(){requests.push('cancel');active=false;return true;},
  async status(){return reply(active?'started':'recorded');},
  async personalBest(){requests.push('best');return {...boardRows[0],achievedAt:'2026-12-19T00:00:00Z'};},
  async board(){requests.push('board');return boardRows.map(r=>({...r}));},
  close(){closed=true;}
 };};
 const controller=createParadroidNativeController({enabled:true,mediaVerified:true,win,getParticipation:()=>member,makeTransport,onStatus:s=>{statuses.push(s.phase);if(s.personalBest!==undefined)bests.push(s.personalBest);},onResult:r=>results.push(r)});
 assert(controller);return {controller,bests,requests,receipts,results,statuses,boardRows};
}
async function settleAdmission(){for(let i=0;i<32;i++)await Promise.resolve();}
async function mountedInput(fixture,mask,start=false){
 if(!fixture)return mask;
 const c=fixture.controller;
 if(start){
  assert(c.canArm,'Native controller must recognise the same briefing');
  assert.equal(c.filterNativeFire(255^mask),255,'Physical FIRE must be blocked before receipt');
  await settleAdmission();
  assert.equal(c.observerPhase,'armed','Receipt must arm native observer before FIRE');
 }
 const filtered=255^c.filterNativeFire(255^mask);
 assert.equal(filtered,mask,'Controller must deliver the exact qualified native input');
 return filtered;
}
function mountedFrame(fixture,m,observation,mask){
 if(!fixture)return null;
 const r=m.vic2.regs;
 return fixture.controller.observe({observation,ram:m.mem.ram,screenBase:(m.cia2.vicBank+((r[0x18]>>>4)&15)*1024)&65535,vic:{d011:r[0x11],d016:r[0x16],d018:r[0x18]},meta:{ran:true,mask}});
}
async function probeRestart(m,reader,terminal,terminalObservation,tag,fixture=null){
 const observer=createParadroidRunObserver(),trace=[],inputs=[];
 observer.observe(rankedSample(m,terminalObservation),true);
 const terminalRejected=!observer.canArm;
 let lastObserved=terminalObservation,firstReady=null,firstZero=null,armed=false,fireUntil=0;
 for(let offset=1;offset<=100;offset++){
  m.joyPort2=255;assert.equal(m.runFrame(),true);
  lastObserved=sample(m,reader);observer.observe(rankedSample(m,lastObserved),true);
  mountedFrame(fixture,m,lastObserved,0);
 }
 // Prior genuine evidence: five separated FIRE presses exit the record
 // initials flow. The sixth must occur at the independently detected
 // stable briefing heading, never at initials entry or a blind frame deadline.
 const menuPulses=[1,300,600,900,1200];
 for(let offset=1;offset<=4800;offset++){
  if(!armed&&observer.canArm){
   firstReady={offset,score:lastObserved.score};
   save(tag+"-restart-ready",m,boundarySample(m,lastObserved,terminal.frame+100+offset-1,0));
   armed=observer.arm();fireUntil=offset+8;inputs.push({offset,hold:8,mask:16,kind:"native-start"});
  }else if(!armed&&menuPulses.includes(offset)){
   fireUntil=offset+8;inputs.push({offset,hold:8,mask:16,kind:"menu"});
  }
  const mask=offset<fireUntil?16:0;
  if(fixture)await mountedInput(fixture,mask,inputs.at(-1)?.kind==='native-start'&&inputs.at(-1)?.offset===offset);
  m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
  lastObserved=sample(m,reader);const o=rankedSample(m,lastObserved);
  observer.observe(o,true);
  mountedFrame(fixture,m,lastObserved,mask);
  if(observer.phase==="running"&&!firstZero){
   firstZero={offset,score:o.score,boundary:o.boundary};save(tag+"-restart-first-zero",m,{offset,mask,observed:o,phase:observer.phase});
  }
  if(offset%300===0||firstZero){
   const data=boundarySample(m,o,terminal.frame+100+offset,mask);
   trace.push({...data,phase:observer.phase});
   save(tag+"-restart-"+offset,m,data);
  }
  if(firstZero||armed&&observer.phase==="invalid")break;
 }
 m.joyPort2=255;
 return {terminalRejected,firstReady,armed,inputs,firstZero,phase:observer.phase,trace,qualified:terminalRejected&&armed&&firstZero?.score===0&&firstZero.boundary==="game-on"};
}
function aimedInput(m,tactic,frame,mask){
  if((frame-tactic.start)%tactic.cycle===0){
   const target=aim(m);
   const phase=Math.floor((frame-tactic.start)/tactic.cycle);
   if(target){
    const toward=direction(target.dx,target.dy);
    if(target.dist<22&&phase%3===0)mask=direction(-target.dx,-target.dy);
    else if(target.dist>tactic.approach&&phase%3===0)mask=toward;
    else mask=toward|16;
   }else mask=tactic.patrol[Math.floor(phase/4)%tactic.patrol.length]|(phase%4===3?16:0);
  }else if((frame-tactic.start)%tactic.cycle===tactic.cycle-2)mask=0;
 return mask;
}
async function qualifyRestart(m,reader,fixture,tactic,restart){
 const pulseEnd=restart.inputs.at(-1).offset+8;
 const remaining=Math.max(0,pulseEnd-restart.firstZero.offset-1);
 let mask=0,scoring=false;
 for(let offset=0;offset<3000;offset++){
  mask=offset<remaining?16:offset<330?0:scoring?tactic.patrol[Math.floor(offset/90)%tactic.patrol.length]:aimedInput(m,tactic,tactic.start+offset-330,mask);
  m.joyPort2=255^await mountedInput(fixture,mask);
  assert.equal(m.runFrame(),true);
  const seen=sample(m,reader);
  const result=await mountedFrame(fixture,m,seen,mask);
  if(seen?.score>0)scoring=true;
  if(seen?.kind==='displayed'&&seen.score>0&&seen.stableFrames===25){
   assert.equal(fixture.controller.observerPhase,'running');
   assert.deepEqual(fixture.requests,['start','finish','board','best','start']);
   assert.deepEqual(fixture.bests,[fixture.receipts[0]]);
   assert.equal(result,null);
   const positive={offset,score:seen.score,phase:'running',ramSha256:hash(m.mem.ram)};
   for(let elapsed=1;elapsed<=12000;elapsed++){
    const target=elapsed%30===1?aim(m):null;
    if(target)mask=direction(target.dx,target.dy);
    else if(elapsed%30===0)mask=0;
    m.joyPort2=255^await mountedInput(fixture,mask);
    assert.equal(m.runFrame(),true);
    const displayed=sample(m,reader);
    const settled=await mountedFrame(fixture,m,displayed,mask);

    if(!displayed?.terminalDisplayStable)continue;
    const score=displayed.score,first=fixture.receipts[0],best=Math.max(score,first);
    assert.ok(score>first,'Second terminal must improve the first personal best');
    assert.equal(settled?.localScore,score);
    assert.equal(settled.status,score>first?'recorded':'not-ranked');
    assert.deepEqual(fixture.receipts,[first,score]);
    assert.deepEqual(fixture.requests,['start','finish','board','best','start','finish','board','best']);
    assert.deepEqual(fixture.bests,[first,best]);
    assert.equal(fixture.results.at(-1)?.boardScore,best);
    return {...positive,terminal:{elapsed,score,best,status:settled.status,ramSha256:hash(m.mem.ram)}};
   }
   assert.fail('Second native terminal not observed');
  }
  assert.ok(!seen?.terminalDisplayStable,'Unexpected zero terminal on restart');
 }
 assert.fail('Second native positive score not observed');
}
async function run(tactic,replay,afterScore="idle"){
 const m=createMachine(),reader=createLocalScoreReader("paradroid");
 const nativeObserver=requireBoundaries?createParadroidRunObserver():null;
 const fixture=requireMounted?mountedFixture():null;
 let submission=null;
 let coldArmed=false,coldStarted=null,coldFinal=null,coldInvalid=null,coldHistory=[];
 const trace=[];let lastMask=-1,mask=0,zero=false,positive=null,maxScore=0,replayIndex=0,terminal=null,scoreRegressed=false,boundaries=null,firstDisplayed=null,coldSamples=[];
 for(let frame=1;frame<=(requireTerminal?18000:6500);frame++){
  if(replay){
   if(replay[replayIndex]?.frame===frame)mask=replay[replayIndex++].mask;
  }else if(requireTerminal&&positive){
   // Normal joystick input only. Try allowing nearby enemies to attack,
   // then traversing the ship without firing if the stationary route stalls.
   const elapsed=frame-positive.frame;
   if(afterScore==="idle")mask=0;
   else if(afterScore==="approach"){const target=elapsed%30===1?aim(m):null;if(target)mask=direction(target.dx,target.dy);else if(elapsed%30===0)mask=0;}
   else mask=tactic.patrol[Math.floor(elapsed/90)%tactic.patrol.length];
  }else if(frame<1250){mask=frame>=950&&frame<958?16:0;}
  else if(frame<tactic.start)mask=0;
  else mask=aimedInput(m,tactic,frame,mask);
  if(nativeObserver&&frame===950)coldArmed=nativeObserver.arm();
  if(fixture)await mountedInput(fixture,mask,frame===950);
  if(mask!==lastMask){trace.push({frame,mask});lastMask=mask;}
  m.joyPort2=255^mask;
  assert.equal(m.runFrame(),true,"PAL frame "+frame);
  const seen=sample(m,reader);
  const delivered=mountedFrame(fixture,m,seen,mask);
  if(delivered&&typeof delivered.then==="function")submission=await delivered;
  if(requireBoundaries){
   const o=rankedSample(m,seen),prior=nativeObserver.phase,final=nativeObserver.observe(o,true);
   const sampleState={frame,mask,observed:o,phase:nativeObserver.phase};
   if(prior==='armed'||prior==='running'){coldHistory.push(sampleState);if(coldHistory.length>130)coldHistory.shift();}
   if(!coldInvalid&&nativeObserver.phase==='invalid'&&prior!=='invalid'){
    coldInvalid={frame,reason:nativeObserver.invalidReason,history:coldHistory.slice()};
    save(tactic.name+(replay?'-replay':'')+'-cold-invalid',m,{...boundarySample(m,o,frame,mask),...coldInvalid});
   }
   if(nativeObserver.phase==='running'&&coldStarted===null)coldStarted={frame,score:o.score,boundary:o.boundary};
   if(final)coldFinal={frame,score:final.score};
   if(!firstDisplayed&&seen?.kind==="displayed"){
    firstDisplayed={frame,score:seen.score,mask};save(tactic.name+(replay?"-replay":"")+"-cold-first-display",m,{...firstDisplayed,observed:seen});
   }
   if([949,950,958,1250,1587].includes(frame)){
    const data=boundarySample(m,seen,frame,mask);coldSamples.push(data);
    save(tactic.name+(replay?"-replay":"")+"-cold-"+frame,m,data);
   }
  }
  if(seen?.score===0&&seen.kind==="displayed")zero=true;
  if(requireTerminal&&positive&&seen&&seen.score<maxScore)scoreRegressed=true;
  if(seen&&zero)maxScore=Math.max(maxScore,seen.score);
  if(!positive&&seen?.score>0&&zero&&(!requireTerminal||seen.kind==="displayed")&&seen.stableFrames>=25){
   positive={frame,score:seen.score,kind:seen.kind,stableFrames:seen.stableFrames};
   save(tactic.name+(requireTerminal?"-"+afterScore:"")+(replay?"-replay":"-positive"),m,{...positive,mediaSha256:expected,trace});
   if(!requireTerminal)return {name:tactic.name,positive,maxScore,trace,terminal};
  }
  if(seen?.terminalDisplayStable){
   terminal={frame,score:seen.score,stableFrames:seen.stableFrames,ramSha256:hash(m.mem.ram),rgbaSha256:hash(m.vic2.frameBuffer),scoreRegressed};
   save(tactic.name+"-"+afterScore+(replay?"-replay":"")+"-terminal",m,{...terminal,mediaSha256:expected,trace});
   if(requireBoundaries)boundaries={firstDisplayed,coldSamples,coldArmed,coldStarted,coldFinal,coldInvalid,restart:await probeRestart(m,reader,terminal,seen,tactic.name+(replay?"-replay":""),fixture)};
   break;
  }
 }
 let mounted=null;
 if(fixture){
  try{
   assert.equal(submission?.status,'recorded','Native final must be accepted by disposable transport');
   assert.equal(submission.localScore,terminal?.score);
   assert.deepEqual(fixture.receipts,[terminal.score],'Only one genuine finish before next attempt');
   assert.equal(fixture.requests.filter(r=>r==='start').length,2,'Consecutive game must reserve distinct receipt');
   assert.equal(fixture.results.at(-1)?.boardScore,terminal.score,'Final score must refresh leaderboard');
   assert.equal(fixture.controller.observerPhase,'running','Second game must be genuinely running');
   mounted={submitted:fixture.receipts[0],boardScore:fixture.results.at(-1).boardScore,starts:2,finishes:2,secondGameStarted:true,secondPositive:await qualifyRestart(m,reader,fixture,tactic,boundaries.restart)};
  }finally{fixture.controller.dispose();}
 }
 return {name:tactic.name,positive,maxScore,trace,terminal,...(requireBoundaries?{boundaries}: {}),...(requireMounted?{mounted}: {})};
}
let accepted=null,boundaryEvidence=null;
const control=requireBoundaries?neutralControl():null;
const plans=requireTerminal?["idle","approach","patrol"].map(afterScore=>({tactic:tactics[0],afterScore})):tactics.map(tactic=>({tactic,afterScore:"idle"}));
for(const {tactic,afterScore} of plans){
 const result=await run(tactic,null,afterScore);
 results.push({...result,afterScore});
 console.log("PARADROID_TRIAL",JSON.stringify({name:result.name,afterScore,positive:result.positive,maxScore:result.maxScore,terminal:result.terminal}));
 const candidate=requireTerminal?result.positive&&result.terminal?.score>=result.positive.score&&result.terminal.stableFrames===25&&!result.terminal.scoreRegressed:result.positive;
 if(candidate){
  const replay=await run(tactic,result.trace,afterScore);
  results.push({...replay,name:tactic.name+"-cold-replay",afterScore});
  assert.deepEqual(replay.positive,result.positive,"Same original cold boot and normal input must reproduce the score");
  if(requireTerminal){
   assert.deepEqual(replay.terminal,result.terminal,"Same original input must reproduce positive terminal score and frame");
   assert.deepEqual(replay.trace,result.trace,"Terminal replay must consume the exact input trace");
   if(requireMounted){assert.deepEqual(replay.mounted,result.mounted);console.log("PARADROID_MOUNTED_RECEIPT",JSON.stringify(result.mounted));}
   if(requireBoundaries){
    assert.deepEqual(replay.boundaries,result.boundaries,"Cold and restart boundaries must reproduce");
    boundaryEvidence={control,original:result.boundaries,replay:replay.boundaries};
   }
  }
  accepted=requireTerminal?result.terminal:result.positive;
  break;
 }
}
writeFileSync(resolve(output,"manifest.json"),JSON.stringify({mediaSha256:expected,accepted,results,localOnly:true,requireTerminal,requireBoundaries,requireMounted,boundaryEvidence},null,2));
assert.ok(accepted,requireTerminal?"No genuine positive Paradroid terminal score; ranking qualification remains open":"No genuine positive Paradroid score; local release gate remains open");
console.log(requireTerminal?"PARADROID_GENUINE_TERMINAL":"PARADROID_GENUINE_POSITIVE",JSON.stringify(accepted));

if(requireBoundaries){
 console.log("PARADROID_NATIVE_BOUNDARIES",JSON.stringify(boundaryEvidence));
 assert.ok(boundaryEvidence?.control?.firstReady&&boundaryEvidence.control.phase==='waiting','Neutral briefing control not established');
 assert.ok(boundaryEvidence?.original?.restart?.qualified,"Native restart boundary not qualified; inspect preserved evidence");
 assert.ok(boundaryEvidence?.original?.coldArmed&&boundaryEvidence.original.coldStarted?.score===0&&boundaryEvidence.original.coldFinal?.score===accepted.score,'Native cold start to final not qualified');
}
