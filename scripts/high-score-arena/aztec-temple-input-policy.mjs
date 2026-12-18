// Evidence exploration only. Original Cosmi manual pp. 6–7: port 2,
// left stops running, right jumps high. No cartridge writes or level skips.
// Native artifact 17079962937: first Temple live frame 13911, auto-run and
// falling hazards. These are bounded hypotheses, NOT qualified clear routes.
export const TEMPLE_ROUTES=Object.freeze([
 Object.freeze({name:"neutral-control",period:1,stop:0,jump:0,offset:0}),
 Object.freeze({name:"jump-pulse",period:30,stop:0,jump:8,offset:0}),
 Object.freeze({name:"stop-and-jump",period:45,stop:9,jump:10,offset:8}),
 Object.freeze({name:"alternate-timing",period:57,stop:12,jump:15,offset:23}),
]);
export function templeInput(route,elapsed){
 if(!TEMPLE_ROUTES.includes(route)||!Number.isSafeInteger(elapsed)||elapsed<0)throw new TypeError("Unknown Temple route or frame");
 const phase=(elapsed+route.offset)%route.period;
 return phase<route.stop?4:phase<route.stop+route.jump?8:0;
}
// Use a fresh instance per native trial; only a stable genuine card may
// establish clearance. A fifth loss latches until the trial ends.
export function createTempleEvidence(){
 let entered=false,failed=false,last=null,streak=0,terminal=null;
 return Object.freeze({observe({stage,players,deaths,card,active,score,frame}){
  if(terminal)return terminal;
  if(players!==1||!Number.isSafeInteger(frame)||!Number.isInteger(deaths)||deaths<0||deaths>5)return null;
  if(active&&stage===0x33)entered=true;
  if(!entered)return null;
  if(stage===0x33&&deaths===5)failed=true;
  if(!card||deaths!==0||card.slot!==1||card.phase!==1||!Number.isSafeInteger(score)||score!==card.score||score<2660||
    !((stage===0x33&&card.level===3&&failed)||(stage===0x34&&card.level===4&&!failed))){
   last=null;streak=0;return null;
  }
  const sig=JSON.stringify([stage,card.level,score]);
  streak=last?.sig===sig&&last.frame+1===frame?streak+1:1;last={sig,frame};
  if(streak===25)terminal=Object.freeze({kind:failed?"third-failure":"fourth-entry",frame,score,level:card.level,stableFrames:25,eligibleForSubmission:false});
  return terminal;
 }});
}

// Bounded diagnostic input only. Preserve the original single-pulse control;
// Repeated RUN/STOP reproduced two genuine native restarts in run50081739061.
export function templeResetInput(age,{repeat=false,fireDelay=null}={}){
 if(!Number.isSafeInteger(age)||age<1||age>6000||typeof repeat!=='boolean'||(fireDelay!==null&&(!Number.isSafeInteger(fireDelay)||fireDelay<1)))throw new TypeError('Invalid reset frame');
 const runStop=fireDelay===null&&(age>=50&&age<80||(repeat&&age<1800&&age>=320&&age%240>=80&&age%240<110));
 const selectOne=fireDelay===null&&!runStop&&age>=200&&age%120<8;
 return Object.freeze({runStop,selectOne,mask:fireDelay!==null&&age>=fireDelay&&age<fireDelay+100?16:0});
}
export function createTempleResetTrace(){
 let last=null,lastAge=0;
 const samples=[];
 return Object.freeze({observe(age,state,input){
  if(!Number.isSafeInteger(age)||age!==lastAge+1||age>6000)throw new TypeError('Nonconsecutive reset evidence');
  lastAge=age;
  // Only state descriptors: no mutable RAM or emulator objects.
  const row={age,stage:state.stage,players:state.players,deaths:state.deaths,score:state.score,screenBase:state.screenBase,vic:{...state.vic},card:state.card?{...state.card}:null,input:{...input}};
  const signature=JSON.stringify({...row,age:0});
  if(last!==signature||age%100===0){samples.push(row);last=signature;}
 },snapshot(){return samples.slice();}});
}

// Exact cold-replay regression anchors from native workflow 50081739061.
// Evidence only: no admission, no client score override, no game memory writes.
export const TEMPLE_RESTART_ANCHORS=Object.freeze({
 'alternate-timing':Object.freeze({artifact:17128479182,terminalFrame:15083,score:2690,zeroFrame:16091,zeroHash:'d1ecf035f3ecd72906db5ad06a4e76ff351bfa7a8b0efbf3c5f8d7b7b5fdad36',entryFrame:16214,entryHash:'dd72f0d3e04d0fdf8b21541b68710b7718ba6d0f69da305af4cc29264d2e01fa'}),
 'stop-and-jump':Object.freeze({artifact:17129414428,terminalFrame:15213,score:2700,zeroFrame:16221,zeroHash:'7fdec7418c6446a18ada5ca5dfcedefa3af4842fceeb59125389f0cf44fbe7e5',entryFrame:16344,entryHash:'3adf47309dfb650f51851ba580b58fc37575766a7697755a7de44991a135804e'}),
 'falling-hazard-stop-bounded':Object.freeze({artifact:17149061235,terminalFrame:15761,score:2730,zeroFrame:16768,zeroHash:'41e5c810426c12b1fa8c5b62436152182a4ecad6b3813770f9cd12d2fa3264b7',entryFrame:16892,entryHash:'3978020a41fcf45393dab862a3619355989a1a55c0e9d7eae7af0e0006e2c2a1'}),
 'temple-fall-and-ground':Object.freeze({artifact:17177728939,terminalFrame:16042,score:2760,zeroFrame:17050,zeroHash:'c486aabcaff4f4ee86c29fbb01da00bb75a97af0ee9c173856d54d410c780c44',entryFrame:17173,entryHash:'e3622d6f06a09d50a9c6f0daac18056a49c209115bfd915565118d34407d75a0'})
});
export function matchesTempleRestartAnchor(route,original){
 if(!Object.hasOwn(TEMPLE_RESTART_ANCHORS,route))return null;
 const a=TEMPLE_RESTART_ANCHORS[route],t=original?.terminal,r=original?.reset;
 return Boolean(original?.route===route&&t?.kind==='third-failure'&&t.frame===a.terminalFrame&&t.score===a.score&&t.level===3&&t.stableFrames===25&&t.eligibleForSubmission===false&&r?.initialLock===true&&r.repeat===true&&r.zero?.frame===a.zeroFrame&&r.zero.score===0&&r.zero.level===1&&r.zero.ramSha256===a.zeroHash&&r.cabinetReset?.frame===a.zeroFrame&&r.cabinetReset.score===0&&r.entered?.frame===a.entryFrame&&r.entered.score===0&&r.entered.ramSha256===a.entryHash&&Array.isArray(r.trace)&&r.trace.some(x=>x.age===320&&x.input?.runStop===true));
}

// Read-only exploration of the original Temple. Artifact 17131430962:
// paired player sprites 0/1; sprites 2–7 fall up to 9 pixels per update;
// auto-run moves 3 pixels per update. y=234 is the parked hazard position.
// Project an approaching falling hazard and test normal joystick LEFT to
// wait for it to pass. This is a hypothesis, not a qualified clearing route.
export const TEMPLE_HAZARD_ROUTE='falling-hazard-stop';
export function templeHazardInput({active,regs}={}){
 if(active!==true||!regs||regs.length<0x19||!Number.isInteger(regs[0x15])||(regs[0x15]&3)!==3)return 0;
 const x=i=>regs[i*2]+((regs[0x10]&(1<<i))?256:0),y=i=>regs[i*2+1];
 const px=x(0),py=y(0);
 if(!Number.isFinite(px)||!Number.isFinite(py)||x(1)!==px||y(1)-py!==21||py<100||py>213)return 0;
 for(let i=2;i<8;i++){
  if(!(regs[0x15]&(1<<i)))continue;
  const hy=y(i),dx=x(i)-px;
  if(!Number.isFinite(hy)||!Number.isFinite(dx)||hy<=0||hy>=234||dx<=8)continue;
  // The fall time and horizontal lead are deliberately conservative.
  const approach=Math.max(0,(py+21-hy)/9)*3;
  if(dx<=Math.min(85,Math.max(30,Math.ceil(approach)+24)))return 4;
 }
 return 0;
}

// A second native finish must be a new local result, not the retained first
// finish. No simulated receipt or public submission is implied.
export function matchesTempleSecondAttempt({previousScore,entryFrame,candidate,cabinetFinal,displayed,frameOffset=939}={}){
 return Boolean(Number.isSafeInteger(previousScore)&&previousScore>0&&Number.isSafeInteger(entryFrame)&&
 candidate?.kind==='aztec-first-gauntlet-evidence'&&Number.isSafeInteger(candidate.score)&&candidate.score>=0&&candidate.score<previousScore&&
 Number.isSafeInteger(candidate.frame)&&candidate.frame>entryFrame&&candidate.stableFrames===25&&candidate.eligibleForSubmission===false&&candidate.verified===false&&
 cabinetFinal?.kind===candidate.kind&&cabinetFinal.score===candidate.score&&cabinetFinal.frame+frameOffset===candidate.frame&&cabinetFinal.stableFrames===25&&cabinetFinal.eligibleForSubmission===false&&
 displayed?.kind==='aztec-first-failure-local'&&displayed.selectedPlayers===1&&displayed.players?.length===1&&displayed.players[0].slot===1&&displayed.players[0].score===candidate.score&&displayed.stableFrames===25&&displayed.terminalDisplayStable===true&&displayed.eligibleForSubmission===false);
}

// Native run50092197599: independently reproduced second positive finishes.
export const TEMPLE_SECOND_ATTEMPT_ANCHORS=Object.freeze({
 'alternate-timing':Object.freeze({artifact:17136960345,frame:16612,score:10,hash:'e1892c9f585c7b749aa01f5627448331f571e026164504c94d2595b508228f67'}),
 'stop-and-jump':Object.freeze({artifact:17134817622,frame:16746,score:10,hash:'4a741691e85075de6675f3fa8536b02afb1a8a1bd6bf928b14b15abcf6733e51'}),
 'falling-hazard-stop-bounded':Object.freeze({artifact:17149061235,frame:17295,score:10,hash:'6a58f6a8e93e36259bebe20c099437696bbecab5bd390bb6104555585ea6c72c'}),
 'temple-fall-and-ground':Object.freeze({artifact:17177728939,frame:17567,score:10,hash:'c4d99dac30a4a3a5a1d2a7ee66f11058a0015476e725e942927874d125f3d706'})
});
export function matchesTempleSecondAttemptAnchor(route,original){
 if(!Object.hasOwn(TEMPLE_SECOND_ATTEMPT_ANCHORS,route))return null;
 const a=TEMPLE_SECOND_ATTEMPT_ANCHORS[route],s=original?.reset?.secondAttempt,c=s?.candidate;
 return Boolean(matchesTempleRestartAnchor(route,original)===true&&s?.qualified===true&&c?.kind==='aztec-first-gauntlet-evidence'&&c.frame===a.frame&&c.score===a.score&&c.stableFrames===25&&c.verified===false&&c.eligibleForSubmission===false&&s.terminalHash===a.hash&&s.retainedFrames===100&&s.lastFrame===a.frame+100);
}
// Artifact17134944231: the original stop-only route held LEFT from frame
//14595 to 24000. Bound every stop burst; require neutral running between
//bursts. A fresh policy per cold trial, never part of live player code.
export const TEMPLE_BOUNDED_HAZARD_ROUTE='falling-hazard-stop-bounded';
export function createBoundedTempleHazardInput(){
 let held=0,recovery=0;
 return Object.freeze({observe(state){
  if(state?.active!==true){held=0;recovery=0;return 0;}
  if(recovery>0){recovery--;return 0;}
  const proposed=templeHazardInput(state);
  if(proposed!==4){held=0;return 0;}
  if(held===24){held=0;recovery=11;return 0;}
  held++;return 4;
 }});
}

// Native bounded-route failure anchor, artifact17144063650, run50109487946.
export const BOUNDED_TEMPLE_FAILURE=Object.freeze({frame:15761,score:2730,hash:'ca483630ea37cf2e61947da485da84decf535f53b537219e8d1e0cbeee7571f4',lossFrames:Object.freeze([14057,14864,15081,15417,15732])});
export const TEMPLE_PRE_LOSS_FRAMES=120;
export function matchesBoundedTempleFailure(original){
 const a=BOUNDED_TEMPLE_FAILURE,t=original?.terminal;
 return Boolean(original?.route===TEMPLE_BOUNDED_HAZARD_ROUTE&&t?.kind==='third-failure'&&t.frame===a.frame&&t.score===a.score&&t.level===3&&t.stableFrames===25&&t.eligibleForSubmission===false&&original.samples?.at(-1)?.ramSha256===a.hash&&JSON.stringify(original.lossWindows?.map(w=>w.frame))===JSON.stringify(a.lossFrames)&&original.lossWindows.every((w,i)=>w.deaths===i+1&&w.frames.length===TEMPLE_PRE_LOSS_FRAMES+1&&w.frames.every((s,j)=>s.frame===w.frame-TEMPLE_PRE_LOSS_FRAMES+j)));
}
// Read-only, bounded rolling history. Snapshot values rather than retaining
// mutable VIC register references; capture 120 frames before each native loss. The original 16-frame windows
// mostly showed stationary sprites (artifact17149061235). Longer history
// remains evidence only, not proof of collision cause.
export function createTempleLossRecorder(){
 let previous=null,lastFrame=null,ring=[],windows=[];
 return Object.freeze({observe({frame,stage,players,deaths,active,mask,regs}={}){
  if(!Number.isSafeInteger(frame)||(lastFrame!==null&&frame!==lastFrame+1)||!regs||regs.length<0x19)throw new TypeError('Invalid Temple loss frame');
  lastFrame=frame;
  if(stage!==0x33||players!==1){ring=[];previous=null;return;}
  const row={frame,deaths,active:active===true,mask,xy:Array.from(regs.slice(0,17)),enabled:regs[0x15],collisionSprite:regs[0x1e]??null,collisionBackground:regs[0x1f]??null};
  ring.push(row);if(ring.length>TEMPLE_PRE_LOSS_FRAMES+1)ring.shift();
  if(previous!==null&&deaths===previous+1&&deaths>=1&&deaths<=5&&windows.length<5)windows.push({frame,deaths,frames:ring.map(s=>({...s,xy:s.xy.slice()}))});
  previous=deaths;
 },snapshot(){return windows.map(w=>({...w,frames:w.frames.map(s=>({...s,xy:s.xy.slice()}))}));}});
}

// Native evidence 17157046278 (run50136909852):
// FF: overhead objects descend in 9px updates; 24-frame stop released
// at y171 (13972/14998/15332), before the object parked at y234.
// 1F: low obstacles rise and remain at y210/211 (14749/15619).
// Distinguish these observed modes. Thresholds are exploratory, not proof
// of safe clearance. Only normal physical joystick inputs; test-only.
export const TEMPLE_MIXED_HAZARD_ROUTE='temple-fall-and-ground';
export function createMixedTempleHazardInput(){
 let mode=null,held=0,recovery=0,jump=0,cooldown=0;
 const reset=()=>{mode=null;held=0;recovery=0;jump=0;cooldown=0;};
 return Object.freeze({observe({active,regs}={}){
  if(active!==true||!regs||regs.length<0x19||![0xff,0x1f].includes(regs[0x15])){reset();return 0;}
  const enabled=regs[0x15],x=i=>regs[i*2]+((regs[0x10]&(1<<i))?256:0),y=i=>regs[i*2+1],px=x(0),py=y(0);
  if(!Number.isFinite(px)||!Number.isFinite(py)||x(1)!==px||y(1)-py!==21||py<100||py>192){reset();return 0;}
  if(mode!==enabled){reset();mode=enabled;}
  if(enabled===0x1f){
   if(cooldown>0)cooldown--;
   if(jump>0){jump--;return 8;}
   if(cooldown>0||py!==192)return 0;
   for(let i=2;i<=4;i++){
    const dx=x(i)-px,hy=y(i);
    if(dx>=18&&dx<=52&&hy>=205&&hy<234){
     jump=7;cooldown=32;return 8;
    }
   }
   return 0;
  }
  if(recovery>0){recovery--;return 0;}
  let danger=false;
  for(let i=2;i<8;i++){
   const dx=x(i)-px,hy=y(i);
   if(!Number.isFinite(dx)||!Number.isFinite(hy)||hy<=0||hy>=234||dx<26)continue;
   const lead=Math.min(85,Math.max(30,Math.ceil(Math.max(0,py+21-hy)/9)*3+24));
   if(dx<=lead){danger=true;break;}
  }
  if(!danger){held=0;return 0;}
  if(held>=48){held=0;recovery=11;return 0;}
  held++;return 4;
 }});
}

// Artifact17174246369: independent terminal detector observed 2760,
// but cabinet initialLock was false. Preserve this route while collecting
// boundary phase diagnostics; never pin the missing cabinet lock as success.
export const MIXED_TEMPLE_FAILURE=Object.freeze({frame:16042,score:2760,hash:'80f2dabcdbdc3a2afbb829c83d6e643a43332f76a5d4e7453e921aa28ae750cd',lossFrames:Object.freeze([14317,14984,15282,15729,16013])});
export function matchesMixedTempleFailure(original){
 const a=MIXED_TEMPLE_FAILURE,t=original?.terminal;
 return Boolean(original?.route===TEMPLE_MIXED_HAZARD_ROUTE&&t?.kind==='third-failure'&&t.frame===a.frame&&t.score===a.score&&t.level===3&&t.stableFrames===25&&t.eligibleForSubmission===false&&original.samples?.at(-1)?.ramSha256===a.hash&&JSON.stringify(original.lossWindows?.map(w=>w.frame))===JSON.stringify(a.lossFrames)&&original.lossWindows.every((w,i)=>w.deaths===i+1&&w.frames.length===TEMPLE_PRE_LOSS_FRAMES+1&&w.frames.every((s,j)=>s.frame===w.frame-TEMPLE_PRE_LOSS_FRAMES+j)));
}
// Evidence-only phase trace; preserve first invalid transition plus the
// preceding 12 consecutive native frames. Snapshots are detached from RAM.
export function createTempleObserverTrace(){
 let previous=null,lastFrame=null,ring=[],transitions=[],firstInvalid=null;
 const clone=x=>JSON.parse(JSON.stringify(x));
 return Object.freeze({observe(row){
  if(!Number.isSafeInteger(row?.frame)||(lastFrame!==null&&row.frame!==lastFrame+1)||typeof row.phase!=='string')throw new TypeError('Invalid observer trace frame');
  lastFrame=row.frame;const s=clone(row);
  ring.push(s);if(ring.length>13)ring.shift();
  if(previous!==s.phase){
   if(transitions.length<40)transitions.push({from:previous,to:s.phase,frame:s.frame});
   if(s.phase==='invalid'&&!firstInvalid)firstInvalid={from:previous,frame:s.frame,history:clone(ring)};
   previous=s.phase;
  }
 },snapshot(){return clone({transitions,firstInvalid,last: ring.at(-1)??null});}});
}

// Native artifact 17177728939 (run50188160187), inspected loss histories:
// 14228/15640/15925: enabled 07, stationary trap x96/y218,
// player x64/y192. The mixed route ignored this sprite mode entirely.
// 14881: player x112/y192, second obstacle x160/y211. Jump launched
// with 48px lead; descent overlapped its trailing edge at14908 (172/176).
// 15206 repeats the same geometry. Test a later 24–34px launch and
// recognise incremental sprite enabling. Keep the qualified mixed route
// unchanged. This is a test-only physical input hypothesis.
export const TEMPLE_GROUND_TIMING_ROUTE='temple-ground-timing';
export function createGroundTimingTempleInput(){
 let family=null,jump=0,airborne=false,awaitTakeoff=0;
 let overhead=createMixedTempleHazardInput();
 const resetGround=()=>{jump=0;airborne=false;awaitTakeoff=0;};
 const reset=()=>{family=null;resetGround();overhead=createMixedTempleHazardInput();};
 return Object.freeze({observe(state={}){
  const {active,regs}=state;
  if(active!==true||!regs||regs.length<0x19){reset();return 0;}
  const enabled=regs[0x15];
  const next=enabled===0xff?'overhead':[0x03,0x07,0x0f,0x1f].includes(enabled)?'ground':null;
  if(!next){reset();return 0;}
  if(family!==next){resetGround();overhead=createMixedTempleHazardInput();family=next;}
  if(next==='overhead')return overhead.observe(state);
  const x=i=>regs[i*2]+((regs[0x10]&(1<<i))?256:0),y=i=>regs[i*2+1],px=x(0),py=y(0);
  if(!Number.isInteger(px)||!Number.isInteger(py)||x(1)!==px||y(1)-py!==21||py<100||py>192){resetGround();return 0;}
  if(py<192)airborne=true;
  if(jump>0){jump--;return 8;}
  if(airborne){
   if(py!==192)return 0;
   airborne=false;awaitTakeoff=0;
  }
  if(awaitTakeoff>0){awaitTakeoff--;return 0;}
  if(py!==192)return 0;
  for(let i=2;i<=4;i++){
   if(!(enabled&(1<<i)))continue;
   const dx=x(i)-px,hy=y(i);
   if(dx>=24&&dx<=34&&hy>=205&&hy<234){
    jump=7;awaitTakeoff=8;return 8;
   }
  }
  return 0;
 }});
}


// Original native artifact 17182236910, exact ground-timing clear in two cold trials.
// This anchors observed entry, not a ranked terminal or fourth-stage qualification.
export const TEMPLE_FOURTH_ENTRY=Object.freeze({artifact:17182236910,firstActive:13911,frame:15314,score:3760,hash:'97e3b34ca211ad514efec67a2285746ed83545897151005b6ca6c96ed31d105a'});
export function matchesTempleFourthEntry(original){
 const a=TEMPLE_FOURTH_ENTRY,t=original?.terminal,s=original?.samples?.at(-1);
 return Boolean(original?.route===TEMPLE_GROUND_TIMING_ROUTE&&original.firstActive===a.firstActive&&original.maxDeaths===0&&original.lastFrame===a.frame&&original.lossWindows?.length===0&&t?.kind==='fourth-entry'&&t.frame===a.frame&&t.score===a.score&&t.level===4&&t.stableFrames===25&&t.eligibleForSubmission===false&&s?.frame===a.frame&&s.stage===0x34&&s.players===1&&s.deaths===0&&s.score===a.score&&s.card?.slot===1&&s.card?.level===4&&s.card?.phase===1&&s.card?.score===a.score&&s.ramSha256===a.hash);
}
export const FOURTH_STAGE_WINDOW=3600;
export function fourthStageInput(age){
 if(!Number.isSafeInteger(age)||age<1||age>FOURTH_STAGE_WINDOW)throw new TypeError('Invalid fourth stage frame');
 return age>=100&&age<200?16:0;
}
// Capture consecutive state changes and bounded heartbeats, not a production
// score detector. The candidate is deliberately unranked even if five losses occur.
export function createFourthStageEvidence(entry){
 if(!Number.isSafeInteger(entry)||entry<1)throw new TypeError('Invalid entry frame');
 let lastFrame=entry,lastSig=null,departure=null,fiveLoss=null,streak=0,previousCard=null,outcome=null;
 const rows=[];
 return Object.freeze({observe(row){
  if(!Number.isSafeInteger(row?.frame)||row.frame!==lastFrame+1||row.frame>entry+FOURTH_STAGE_WINDOW)throw new TypeError('Invalid fourth stage evidence frame');
  lastFrame=row.frame;
  const s=JSON.parse(JSON.stringify(row)),sig=JSON.stringify({...s,frame:0});
  if(sig!==lastSig||(s.frame-entry)%100===0){rows.push(s);lastSig=sig;}
  if(s.players!==1||s.codeOK!==true){streak=0;previousCard=null;return null;}
  if(departure===null&&s.frame>=entry+100&&s.stage===0x34&&!s.card)departure=s.frame;
  if(departure!==null&&s.stage===0x34&&s.deaths===5&&fiveLoss===null)fiveLoss=s.frame;
  const p=s.card,kind=departure!==null&&s.deaths===0&&p?.slot===1&&p.phase===1&&Number.isSafeInteger(s.score)&&s.score>=TEMPLE_FOURTH_ENTRY.score&&p.score===s.score?
    (s.stage===0x34&&p.level===4&&fiveLoss!==null?'fourth-failure-observed':s.stage===0x35&&p.level===5&&fiveLoss===null?'fifth-entry-observed':null):null;
  const key=kind?JSON.stringify([kind,s.score]):null;
  streak=key===null?0:key===previousCard?streak+1:1;previousCard=key;
  if(streak===25&&!outcome)outcome=Object.freeze({kind,frame:s.frame,score:s.score,stableFrames:25,eligibleForSubmission:false});
  return outcome;
 },snapshot(){return JSON.parse(JSON.stringify({departure,fiveLoss,outcome,lastFrame,rows}));}});
}
