import test from 'node:test';
import assert from 'node:assert/strict';
import {TEMPLE_ROUTES,templeInput,createTempleEvidence,templeResetInput,createTempleResetTrace,TEMPLE_RESTART_ANCHORS,matchesTempleRestartAnchor,TEMPLE_HAZARD_ROUTE,templeHazardInput,matchesTempleSecondAttempt,TEMPLE_SECOND_ATTEMPT_ANCHORS,matchesTempleSecondAttemptAnchor,TEMPLE_BOUNDED_HAZARD_ROUTE,createBoundedTempleHazardInput,BOUNDED_TEMPLE_FAILURE,matchesBoundedTempleFailure,createTempleLossRecorder,TEMPLE_PRE_LOSS_FRAMES,TEMPLE_MIXED_HAZARD_ROUTE,createMixedTempleHazardInput,MIXED_TEMPLE_FAILURE,matchesMixedTempleFailure,createTempleObserverTrace,TEMPLE_GROUND_TIMING_ROUTE,createGroundTimingTempleInput} from '../scripts/high-score-arena/aztec-temple-input-policy.mjs';
test('bounded routes use only native neutral, stop and high-jump inputs',()=>{for(const r of TEMPLE_ROUTES){for(let i=0;i<3000;i++)assert.ok([0,4,8].includes(templeInput(r,i)));}assert.throws(()=>templeInput({},0));assert.throws(()=>templeInput(TEMPLE_ROUTES[0],-1));});
test('all active hypotheses differ and repeat exactly',()=>{const signatures=TEMPLE_ROUTES.map(r=>Array.from({length:200},(_,i)=>templeInput(r,i)).join(','));assert.equal(new Set(signatures).size,TEMPLE_ROUTES.length);for(const r of TEMPLE_ROUTES)assert.equal(templeInput(r,0),templeInput(r,r.period));});
const state=(frame,extra={})=>({stage:0x33,players:1,deaths:0,card:null,active:true,score:2660,frame,...extra});
const card=(level,score)=>({slot:1,level,phase:1,score});
test('success requires real entry and 25 consecutive matching next-level card frames',()=>{const o=createTempleEvidence();for(let i=1;i<=30;i++)assert.equal(o.observe(state(i,{stage:0x34,active:false,card:card(4,3000),score:3000})),null);o.observe(state(31));for(let i=32;i<56;i++)assert.equal(o.observe(state(i,{stage:0x34,active:false,card:card(4,3000),score:3000})),null);assert.equal(o.observe(state(56,{stage:0x34,active:false,card:card(4,3000),score:3000})).kind,'fourth-entry');});
test('fifth-loss latch prevents false next-level success',()=>{const o=createTempleEvidence();o.observe(state(1));o.observe(state(2,{deaths:5,active:false}));for(let i=3;i<30;i++)assert.equal(o.observe(state(i,{stage:0x34,active:false,card:card(4,3000),score:3000})),null);for(let i=30;i<54;i++)assert.equal(o.observe(state(i,{active:false,card:card(3,2700),score:2700})),null);assert.equal(o.observe(state(54,{active:false,card:card(3,2700),score:2700})).kind,'third-failure');});
test('gaps and wrong score prevent a stable evidence event',()=>{const o=createTempleEvidence();o.observe(state(1));for(let i=2;i<20;i++)o.observe(state(i,{stage:0x34,active:false,card:card(4,3000),score:3000}));assert.equal(o.observe(state(30,{stage:0x34,active:false,card:card(4,3000),score:3000})),null);for(let i=31;i<100;i++)assert.equal(o.observe(state(i,{stage:0x34,active:false,card:card(4,3000),score:2999})),null);});

test('restart probe preserves original key schedule and never overlaps physical keys',()=>{for(let age=1;age<=6000;age++){const v=templeResetInput(age);assert.equal(v.runStop,age>=50&&age<80);assert.equal(v.selectOne,age>=200&&age%120<8);assert.equal(v.mask,0);const alt=templeResetInput(age,{repeat:true});assert.equal(alt.runStop&&alt.selectOne,false);assert.equal(alt.mask,0);}assert.equal(templeResetInput(320,{repeat:true}).runStop,true);assert.throws(()=>templeResetInput(6001));});
test('once genuine zero card appears, stop keyboard probes and permit one FIRE pulse only',()=>{for(let age=1;age<=6000;age++){const v=templeResetInput(age,{repeat:true,fireDelay:500});assert.deepEqual(v,{runStop:false,selectOne:false,mask:age>=500&&age<600?16:0});}});
test('trace captures input and native state transitions plus bounded heartbeat without mutating source',()=>{const t=createTempleResetTrace(),state={stage:51,players:1,deaths:0,score:2700,screenBase:1024,vic:{d011:27,d016:216,d018:28},card:{level:3,score:2700}};for(let age=1;age<=220;age++)t.observe(age,state,templeResetInput(age));const rows=t.snapshot();assert.ok(rows.some(x=>x.age===50&&x.input.runStop));assert.ok(rows.some(x=>x.age===80&&!x.input.runStop));assert.ok(rows.some(x=>x.age===100));assert.ok(rows.length<20);state.card.score=0;assert.equal(rows[0].card.score,2700);assert.throws(()=>t.observe(222,state,templeResetInput(222)));});

const nativeRestart=(route)=>{const a=TEMPLE_RESTART_ANCHORS[route];return {route,terminal:{kind:'third-failure',frame:a.terminalFrame,score:a.score,level:3,stableFrames:25,eligibleForSubmission:false},reset:{initialLock:true,repeat:true,zero:{frame:a.zeroFrame,score:0,level:1,ramSha256:a.zeroHash},cabinetReset:{frame:a.zeroFrame,score:0},entered:{frame:a.entryFrame,score:0,ramSha256:a.entryHash},trace:[{age:320,input:{runStop:true}}]}};};
test('all four verified native routes require exact regression anchors; controls remain exploratory',()=>{for(const route of Object.keys(TEMPLE_RESTART_ANCHORS))assert.equal(matchesTempleRestartAnchor(route,nativeRestart(route)),true);assert.equal(matchesTempleRestartAnchor('neutral-control',null),null);assert.equal(matchesTempleRestartAnchor('jump-pulse',null),null);assert.equal(matchesTempleRestartAnchor('alternate-timing',null),false);});
test('known native routes fail on stale score, premature cabinet clear, wrong RAM hash or missing fresh entry',()=>{for(const route of Object.keys(TEMPLE_RESTART_ANCHORS)){for(const change of [x=>x.terminal.score++,x=>x.terminal.eligibleForSubmission=true,x=>x.reset.initialLock=false,x=>x.reset.cabinetReset.frame--,x=>x.reset.zero.ramSha256='wrong',x=>x.reset.entered=null,x=>x.reset.entered.score=10,x=>x.reset.trace=[]]){const x=nativeRestart(route);change(x);assert.equal(matchesTempleRestartAnchor(route,x),false);}}});

const templeRegs=()=>{const r=new Uint8Array(0x40);r[0x15]=255;r[0]=198;r[1]=168;r[2]=198;r[3]=189;r[8]=213;r[9]=117;return r;};
test('archived Temple sprite geometry triggers a normal stop input without changing registers',()=>{const r=templeRegs(),before=Array.from(r);assert.equal(templeHazardInput({active:true,regs:r}),4);assert.deepEqual(Array.from(r),before);assert.equal(TEMPLE_HAZARD_ROUTE,'falling-hazard-stop');assert.equal(matchesTempleRestartAnchor(TEMPLE_HAZARD_ROUTE,null),null);});
test('Temple obstacle policy ignores parked, disabled, behind and malformed sprites',()=>{for(const change of [r=>r[9]=234,r=>r[9]=0,r=>r[8]=175,r=>r[0x15]=3,r=>r[2]=197,r=>r[8]=100,r=>r[0x10]=16]){const r=templeRegs();change(r);assert.equal(templeHazardInput({active:true,regs:r}),0);}assert.equal(templeHazardInput({active:false,regs:templeRegs()}),0);assert.equal(templeHazardInput(),0);});

const secondAttempt=()=>{const candidate={kind:'aztec-first-gauntlet-evidence',score:10,frame:16600,stableFrames:25,eligibleForSubmission:false,verified:false};return {previousScore:2690,entryFrame:16214,candidate,cabinetFinal:{...candidate,frame:15661},displayed:{kind:'aztec-first-failure-local',selectedPlayers:1,players:[{slot:1,score:10}],stableFrames:25,terminalDisplayStable:true,eligibleForSubmission:false}};};
test('second attempt must independently match cabinet, frame and native final',()=>{assert.equal(matchesTempleSecondAttempt(secondAttempt()),true);for(const change of [x=>x.candidate.score=2690,x=>x.candidate.frame=x.entryFrame,x=>x.cabinetFinal.score=2690,x=>x.cabinetFinal.frame++,x=>x.displayed.players[0].score=2690,x=>x.displayed.eligibleForSubmission=true,x=>x.candidate.verified=true,x=>x.candidate.stableFrames=24,x=>x.displayed.selectedPlayers=2]){const x=secondAttempt();change(x);assert.equal(matchesTempleSecondAttempt(x),false);}assert.equal(matchesTempleSecondAttempt(),false);});

test('all four known consecutive native finishes are mandatory and reject changed evidence',()=>{for(const route of Object.keys(TEMPLE_SECOND_ATTEMPT_ANCHORS)){const a=TEMPLE_SECOND_ATTEMPT_ANCHORS[route],make=()=>{const x=nativeRestart(route);x.reset.secondAttempt={qualified:true,candidate:{kind:'aztec-first-gauntlet-evidence',frame:a.frame,score:a.score,stableFrames:25,verified:false,eligibleForSubmission:false},terminalHash:a.hash,retainedFrames:100,lastFrame:a.frame+100};return x;};assert.equal(matchesTempleSecondAttemptAnchor(route,make()),true);for(const change of [x=>x.reset.secondAttempt=null,x=>x.reset.secondAttempt.candidate.score=0,x=>x.reset.secondAttempt.terminalHash='wrong',x=>x.reset.secondAttempt.retainedFrames=99,x=>x.reset.secondAttempt.qualified=false,x=>x.reset.secondAttempt.candidate.eligibleForSubmission=true,x=>x.reset.entered.score=10]){const x=make();change(x);assert.equal(matchesTempleSecondAttemptAnchor(route,x),false);}}assert.equal(matchesTempleSecondAttemptAnchor(TEMPLE_BOUNDED_HAZARD_ROUTE,null),false);assert.equal(matchesTempleSecondAttemptAnchor('jump-pulse',null),null);});
test('persistent obstacle cannot stop the bounded native route indefinitely',()=>{const p=createBoundedTempleHazardInput(),s={active:true,regs:templeRegs()};for(let cycle=0;cycle<5;cycle++){for(let i=0;i<24;i++)assert.equal(p.observe(s),4);for(let i=0;i<12;i++)assert.equal(p.observe(s),0);}assert.equal(p.observe({active:false,regs:s.regs}),0);assert.equal(p.observe(s),4);const q=createBoundedTempleHazardInput();assert.equal(q.observe(s),4);assert.equal(q.observe({active:true,regs:new Uint8Array(64)}),0);for(let i=0;i<24;i++)assert.equal(q.observe(s),4);assert.equal(q.observe(s),0);});

test('loss history snapshots 120 pre-loss frames with bounded independent copies',()=>{const p=createTempleLossRecorder(),r=templeRegs();for(let frame=1;frame<=260;frame++){r[0]=frame%256;p.observe({frame,stage:51,players:1,deaths:frame<130?0:frame<260?1:2,active:true,mask:0,regs:r});}const w=p.snapshot();assert.equal(w.length,2);assert.equal(w[0].frames.length,121);assert.equal(w[0].frames[0].frame,10);assert.equal(w[0].frames[0].xy[0],10);assert.equal(w[1].frames[120].xy[0],4);r[0]=255;w[0].frames[0].xy[0]=255;assert.equal(p.snapshot()[0].frames[0].xy[0],10);assert.throws(()=>p.observe({frame:262,regs:r}));});
test('bounded native failure anchors reject lost windows, altered terminal score and hash',()=>{const a=BOUNDED_TEMPLE_FAILURE,make=()=>({route:TEMPLE_BOUNDED_HAZARD_ROUTE,terminal:{kind:'third-failure',frame:a.frame,score:a.score,level:3,stableFrames:25,eligibleForSubmission:false},samples:[{ramSha256:a.hash}],lossWindows:a.lossFrames.map((frame,i)=>({frame,deaths:i+1,frames:Array.from({length:TEMPLE_PRE_LOSS_FRAMES+1},(_,j)=>({frame:frame-TEMPLE_PRE_LOSS_FRAMES+j}))}))});assert.equal(matchesBoundedTempleFailure(make()),true);for(const change of [x=>x.terminal.score++,x=>x.samples[0].ramSha256='wrong',x=>x.lossWindows.pop(),x=>x.lossWindows[0].frames.shift(),x=>x.lossWindows[2].frames[1].frame++,x=>x.terminal.eligibleForSubmission=true]){const x=make();change(x);assert.equal(matchesBoundedTempleFailure(x),false);}});

test('short pre-loss history is not fabricated and stage changes discard stale frames',()=>{const p=createTempleLossRecorder(),r=templeRegs();for(let frame=1;frame<=8;frame++)p.observe({frame,stage:frame===4?50:51,players:1,deaths:frame<8?0:1,active:true,mask:0,regs:r});assert.equal(p.snapshot().length,1);assert.deepEqual(p.snapshot()[0].frames.map(s=>s.frame),[5,6,7,8]);});

const mixedRegs=(xy,enabled)=>{const r=new Uint8Array(64);r.set(xy);r[0x15]=enabled;return r;};
// Exact observed XY values from bounded artifact17157046278.
test('mixed route distinguishes overhead and low ground hazards',()=>{
 const p=createMixedTempleHazardInput();
 const close=mixedRegs([84,192,84,213,0,234,94,9,0,0,0,0,0,0,0,0,0],255);
 assert.equal(p.observe({active:true,regs:close}),0);
 const falling=mixedRegs([175,192,175,213,0,234,102,234,207,9,0,0,0,0,0,0,0],255);
 assert.equal(p.observe({active:true,regs:falling}),4);
 falling[9]=171;assert.equal(p.observe({active:true,regs:falling}),4);
 falling[9]=234;assert.equal(p.observe({active:true,regs:falling}),0);
 const ground=mixedRegs([52,192,52,213,80,219,160,234,255,234,100,234,112,18,0,0,0],31);
 const before=Array.from(ground);
 for(let i=0;i<8;i++)assert.equal(p.observe({active:true,regs:ground}),8);
 assert.equal(p.observe({active:true,regs:ground}),0);
 assert.deepEqual(Array.from(ground),before);
 assert.equal(matchesTempleRestartAnchor(TEMPLE_MIXED_HAZARD_ROUTE,null),false);
});
test('mixed falling stop remains bounded and resets between native trials',()=>{
 const p=createMixedTempleHazardInput(),r=mixedRegs([175,192,175,213,0,234,102,234,207,9,0,0,0,0,0,0,0],255),s={active:true,regs:r};
 for(let i=0;i<48;i++)assert.equal(p.observe(s),4);
 for(let i=0;i<12;i++)assert.equal(p.observe(s),0);
 assert.equal(p.observe(s),4);assert.equal(p.observe({active:false,regs:r}),0);assert.equal(p.observe(s),4);
 r[0x15]=7;assert.equal(p.observe(s),0);
});

test('mixed native terminal anchor does not require or excuse missing cabinet lock',()=>{const a=MIXED_TEMPLE_FAILURE,make=()=>({route:TEMPLE_MIXED_HAZARD_ROUTE,terminal:{kind:'third-failure',frame:a.frame,score:a.score,level:3,stableFrames:25,eligibleForSubmission:false},samples:[{ramSha256:a.hash}],lossWindows:a.lossFrames.map((frame,i)=>({frame,deaths:i+1,frames:Array.from({length:TEMPLE_PRE_LOSS_FRAMES+1},(_,j)=>({frame:frame-TEMPLE_PRE_LOSS_FRAMES+j}))}))});assert.equal(matchesMixedTempleFailure({...make(),reset:{initialLock:false}}),true);assert.equal(matchesMixedTempleFailure({...make(),reset:{initialLock:true}}),true);const x=make();x.terminal.score++;assert.equal(matchesMixedTempleFailure(x),false);});
test('observer trace preserves exact first invalid phase and detached bounded prehistory',()=>{const p=createTempleObserverTrace();const scoreBytes=[0,0,0,0];for(let frame=1;frame<=30;frame++){scoreBytes[0]=frame;p.observe({frame,phase:frame<10?'ready':frame<20?'level3-active':'invalid',scoreBytes});}const out=p.snapshot();assert.equal(out.firstInvalid.from,'level3-active');assert.equal(out.firstInvalid.frame,20);assert.equal(out.firstInvalid.history.length,13);assert.equal(out.firstInvalid.history[0].frame,8);assert.equal(out.firstInvalid.history[12].scoreBytes[0],20);out.firstInvalid.history[12].scoreBytes[0]=255;assert.equal(p.snapshot().firstInvalid.history[12].scoreBytes[0],20);assert.equal(out.transitions.length,3);assert.equal(out.last.frame,30);assert.throws(()=>p.observe({frame:32,phase:'invalid'}));});

test('mixed route is permanently mandatory with exact native terminal, restart and consecutive anchors',()=>{assert.equal(Object.keys(TEMPLE_RESTART_ANCHORS).length,4);assert.equal(Object.keys(TEMPLE_SECOND_ATTEMPT_ANCHORS).length,4);assert.equal(TEMPLE_RESTART_ANCHORS[TEMPLE_MIXED_HAZARD_ROUTE].score,2760);assert.equal(TEMPLE_RESTART_ANCHORS[TEMPLE_MIXED_HAZARD_ROUTE].zeroFrame,17050);assert.equal(TEMPLE_RESTART_ANCHORS[TEMPLE_MIXED_HAZARD_ROUTE].entryFrame,17173);assert.equal(TEMPLE_SECOND_ATTEMPT_ANCHORS[TEMPLE_MIXED_HAZARD_ROUTE].frame,17567);assert.equal(matchesTempleSecondAttemptAnchor(TEMPLE_MIXED_HAZARD_ROUTE,null),false);});

test('ground timing recognises the archived newly enabled stationary floor trap',()=>{
 const p=createGroundTimingTempleInput();
 const a=mixedRegs([61,192,61,213,96,218,192,218,32,218,128,234,61,18,0,0,16],3);
 assert.equal(p.observe({active:true,regs:a}),0);
 const b=mixedRegs([64,192,64,213,96,218,192,218,32,218,128,234,61,18,0,0,16],7);
 const before=Array.from(b);assert.equal(p.observe({active:true,regs:b}),8);
 b[0]=67;b[2]=67;b[1]=188;b[3]=209;b[0x15]=15;
 for(let i=0;i<7;i++)assert.equal(p.observe({active:true,regs:b}),8);
 assert.equal(p.observe({active:true,regs:b}),0);
 assert.equal(before[4],96);assert.equal(matchesTempleRestartAnchor(TEMPLE_GROUND_TIMING_ROUTE,null),null);
});
test('ground timing delays an early jump, ignores disabled sprites and allows a new jump only after landing',()=>{
 const p=createGroundTimingTempleInput(),r=mixedRegs([112,192,112,213,80,210,160,211,255,211,17,234,12,234,54,45,0],31),s={active:true,regs:r};
 assert.equal(p.observe(s),0);r[0]=r[2]=130;const before=Array.from(r);assert.equal(p.observe(s),8);assert.deepEqual(Array.from(r),before);
 r[1]=188;r[3]=209;for(let i=0;i<7;i++)assert.equal(p.observe(s),8);
 r[0]=r[2]=223;r[1]=176;r[3]=197;assert.equal(p.observe(s),0);
 r[1]=192;r[3]=213;r[0x15]=15;assert.equal(p.observe(s),0);
 r[0x15]=31;assert.equal(p.observe(s),8);assert.equal(p.observe({active:false,regs:r}),0);
});
test('ground timing rejects malformed player geometry and bounds an unacknowledged jump',()=>{
 const p=createGroundTimingTempleInput(),r=mixedRegs([64,192,64,213,96,218,192,218,32,218,128,234,61,18,0,0,16],7),s={active:true,regs:r};
 for(let i=0;i<8;i++)assert.equal(p.observe(s),8);
 for(let i=0;i<8;i++)assert.equal(p.observe(s),0);
 r[2]=66;assert.equal(p.observe(s),0);r[2]=64;assert.equal(p.observe(s),8);
});

import {TEMPLE_FOURTH_ENTRY,matchesTempleFourthEntry,FOURTH_STAGE_WINDOW,fourthStageInput,createFourthStageEvidence} from '../scripts/high-score-arena/aztec-temple-input-policy.mjs';
test('the reproduced fourth entry is mandatory, never a ranked terminal',()=>{
 const a=TEMPLE_FOURTH_ENTRY,make=()=>({route:TEMPLE_GROUND_TIMING_ROUTE,firstActive:a.firstActive,maxDeaths:0,lastFrame:a.frame,lossWindows:[],terminal:{kind:'fourth-entry',frame:a.frame,score:a.score,level:4,stableFrames:25,eligibleForSubmission:false},samples:[{frame:a.frame,stage:52,players:1,deaths:0,score:a.score,card:{slot:1,level:4,phase:1,score:a.score},ramSha256:a.hash}]});
 assert.equal(matchesTempleFourthEntry(make()),true);
 for(const change of [x=>x.maxDeaths=1,x=>x.lossWindows.push({frame:1}),x=>x.terminal.score++,x=>x.terminal.eligibleForSubmission=true,x=>x.samples[0].ramSha256='bad',x=>x.samples[0].card.level=3,x=>x.samples[0].players=2]){const x=make();change(x);assert.equal(matchesTempleFourthEntry(x),false);}
});
test('fourth exploration uses exactly one bounded normal FIRE pulse',()=>{
 for(let age=1;age<=FOURTH_STAGE_WINDOW;age++)assert.equal(fourthStageInput(age),age>=100&&age<200?16:0);
 assert.throws(()=>fourthStageInput(0));assert.throws(()=>fourthStageInput(FOURTH_STAGE_WINDOW+1));
});
test('fourth trace requires departure, witnessed fifth loss and matching stable return',()=>{
 const e=createFourthStageEvidence(1000);
 const row=(frame,extra={})=>({frame,stage:52,players:1,codeOK:true,deaths:0,score:3760,card:{slot:1,phase:1,level:4,score:3760},...extra});
 for(let i=1001;i<1101;i++)assert.equal(e.observe(row(i)),null);
 assert.equal(e.observe(row(1101,{card:null})),null);
 assert.equal(e.observe(row(1102,{card:null,deaths:5})),null);
 for(let i=1103;i<1127;i++)assert.equal(e.observe(row(i)),null);
 assert.deepEqual(e.observe(row(1127)),{kind:'fourth-failure-observed',frame:1127,score:3760,stableFrames:25,eligibleForSubmission:false});
 assert.equal(e.snapshot().departure,1101);assert.equal(e.snapshot().fiveLoss,1102);assert.throws(()=>e.observe(row(1129)));
 const other=createFourthStageEvidence(2000);
 for(let i=2001;i<2150;i++)assert.equal(other.observe(row(i)),null);
 assert.equal(other.snapshot().outcome,null);
});
