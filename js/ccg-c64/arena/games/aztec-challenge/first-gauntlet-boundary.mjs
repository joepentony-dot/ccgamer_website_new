// Evidence-stage observer for the original Aztec Challenge CRT, including genuine Gauntlet success.
// Native level 2 return card observed at frame 7005, artifact 16999117188.
// Not a ranked host: seven-challenge progression and authenticated rearm are not qualified.
// Caller must independently verify the exact approved cartridge and fresh machine.
import {readAztecScorecard,readAztecLocalScore} from "../../view/future-local-score.mjs?ccg_rev=20261220_aztec_vermin_local_rehearsal_v1";
const MAX_TRANSITION=12,STABLE=25;
const VERMIN_D016=new Set([208,209,210,211,212,213,214,216]);
const CODE=[
 [0x11ba,"a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10"],
 [0x1456,"f818b56069109560b56169009561b56269009562b56369009563"]
].map(([a,h])=>[a,Uint8Array.from(h.match(/../g),b=>parseInt(b,16))]);
const codeOK=ram=>CODE.every(([a,b])=>b.every((v,i)=>ram[a+i]===v));
const mode=(base,v,d16,d18)=>base===0x0400&&v?.d011===0x1b&&v.d016===d16&&v.d018===d18;
// Level 2 original evidence: artifact 17003268701. D011 scrolls during
// gameplay; pin the observed register set, stage byte, and original score code.
// Successful route artifact 17071722043 also records 0x91 and 0x92 after losses.
const level2D011=new Set([16,17,18,19,20,21,22,23,145,146,149,150,151]);
const level2Mode=(ram,base,v,d18)=>ram[3]===0x32&&base===0x400&&level2D011.has(v?.d011)&&v.d016===0xd8&&v.d018===d18;
function scoreBCD(ram){
 let total=0,scale=1;
 for(let i=0;i<4;i++){const b=ram[0x60+i],hi=b>>>4,lo=b&15;if(hi>9||lo>9||ram[0x64+i]!==0)return null;total+=(hi*10+lo)*scale;scale*=100;}
 return total;
}
export function createAztecFirstGauntletBoundary({localDiagnosticMediaSha256}={}){
 // The supplied D64 is not an admitted scoring profile. This exact opt-in is
 // reserved for local-only diagnostics by a caller which has verified its bytes.
 const ownerDiskDiagnostic=localDiagnosticMediaSha256==='f9157e8ddcf63f01c0266ee7ca80a4efa6b481ec08896c7271a2ae1aa69c0e94';
 let ownerDiskCardModeSeen=false;
 let phase="waiting",deaths=0,score=0,transition=0,streak=0,final=null,lastFrame=null,stageClear=null,stairsClear=null,templeClear=null,verminClear=null,hopaztecClear=null,piranhaClear=null;
 const fail=()=>{phase="invalid";streak=0;return null;};
 function observe({ram,screenBase,vic,ran,frame}={}){
  if(["invalid","completed","unqualified-stage"].includes(phase))return null;
  if(ran!==true||!(ram instanceof Uint8Array)||ram.length!==65536||!Number.isSafeInteger(frame)||frame<1||(lastFrame!==null&&frame!==lastFrame+1))return fail();
  lastFrame=frame;
  const card=readAztecScorecard(ram,screenBase,vic);
  if(phase==="waiting"){
   if(ram[8]===2)return fail();
   if(card&&ram[8]===1&&card.players[0].score===0&&card.players[0].level===1&&card.players[0].phase===1&&ram[2]===0&&codeOK(ram))phase="ready";
   return null;
  }
  if(ram[8]!==1||!codeOK(ram))return fail();
  const live=readAztecLocalScore(ram,screenBase,vic);
  if(phase==="ready"){
   if(card){
    if(card.players[0].score!==0||card.players[0].level!==1||card.players[0].phase!==1||ram[2]!==0)return fail();
    transition=0;return null;
   }
   if(live?.kind==="live-ram"&&live.players[0].score===0&&ram[2]===0){phase="gauntlet";transition=0;return null;}
   if(++transition>MAX_TRANSITION)return fail();
   return null;
  }
  if(phase==="gauntlet"){
   if(live?.kind==="live-ram"){
    if(ram[2]<deaths||ram[2]>deaths+1||ram[2]>4||live.players[0].score<score)return fail();
    deaths=ram[2];score=live.players[0].score;return null;
   }
   // Captured death-counter 4 -> 5 occurs before the game redraws the card.
   // The fifth loss was observed at PAL 1394–1396; never infer from score alone.
   if(deaths===4&&ram[2]===5&&mode(screenBase,vic,0xd8,0x14)){phase="returning";transition=0;return null;}
   // Genuine completion: same death count on the first return frame (6976),
   // followed by reset to zero and stable next-level scorecard (6981–7005).
   // No rankable final is emitted for this transition.
   if(deaths<=4&&ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14)){phase="success-returning";transition=0;return null;}
   return fail();
  }
  if(phase==="returning"){
   if(++transition>MAX_TRANSITION)return fail();
   if(!card){
    // Owner D64 cold diagnostic: fifth loss, then one frame with the card
    // display mode already selected but the loss counter not yet reset.
    // No change to the default CRT path; later card/BCD/stability checks remain.
    if(ownerDiskDiagnostic&&ram[2]===5&&ram[3]===0x31&&mode(screenBase,vic,0xc8,0x14)){
     if(ownerDiskCardModeSeen)return fail();
     ownerDiskCardModeSeen=true;return null;
    }
    if(ownerDiskCardModeSeen&&ram[2]===5)return fail();
    if(!((ram[2]===5&&mode(screenBase,vic,0xd8,0x14))||(ram[2]===0&&mode(screenBase,vic,0xc8,0x14))))return fail();
    return null;
   }
   const p=card.players[0];
   if(ram[2]!==0||p.level!==1||p.phase!==1||ram[3]!==0x31||scoreBCD(ram)!==p.score||p.score<score)return fail();
   score=p.score;streak=1;phase="confirming";return null;
  }
  if(phase==="success-returning"){
   if(++transition>MAX_TRANSITION)return fail();
   if(!card){
    if(!((ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14))||(ram[2]===0&&mode(screenBase,vic,0xc8,0x14))))return fail();
    return null;
   }
   const p=card.players[0];
   if(ram[2]!==0||ram[3]!==0x32||p.level!==2||p.phase!==1||p.score<score||scoreBCD(ram)!==p.score)return fail();
   score=p.score;streak=1;phase="success-confirming";return null;
  }
  if(phase==="success-confirming"){
   const p=card?.players[0];
   if(!p||ram[2]!==0||ram[3]!==0x32||p.level!==2||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    stageClear=Object.freeze({kind:"aztec-gauntlet-clear-evidence",level:2,phase:1,score,deaths,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="stage-cleared";
   }
   return null;
  }
  if(phase==="stage-cleared"){
   if(card){
    const p=card.players[0];
    if(p.level!==2||p.phase!==1||p.score!==score||ram[2]!==0||ram[3]!==0x32||scoreBCD(ram)!==score)return fail();
   }else{
    // Native scorecard disappears at 7127; scrolling challenge starts 7129.
    if(ram[3]!==0x32||ram[2]!==0||scoreBCD(ram)!==score)return fail();
    deaths=0;transition=0;phase="level2-entering";
    if(level2Mode(ram,screenBase,vic,0x1e))phase="level2-active";
    else if(!mode(screenBase,vic,0xc8,0x14))return fail();
   }
   return null;
  }
  if(phase==="level2-entering"){
   if(++transition>MAX_TRANSITION||ram[3]!==0x32||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   if(level2Mode(ram,screenBase,vic,0x1e)){phase="level2-active";transition=0;return null;}
   if(card||!mode(screenBase,vic,0xc8,0x14))return fail();
   return null;
  }
  if(phase==="level2-active"){
   const points=scoreBCD(ram);
   if(points===null||points<score||ram[3]!==0x32)return fail();
   if(level2Mode(ram,screenBase,vic,0x1e)){
    if(ram[2]<deaths||ram[2]>deaths+1||ram[2]>4)return fail();
    score=points;deaths=ram[2];return null;
   }
   // Native fifth loss at 9368, then card mode at 9370, level 2 card
   // with 1080 at 9372. Success is a separate evidenced boundary.
   if(deaths===4&&ram[2]===5&&level2Mode(ram,screenBase,vic,0x14)){
    score=points;phase="level2-returning";transition=0;return null;
   }
   // Original artifact 17071722043: 13758 scrolling return at two
   // losses, 13760 card-mode reset, 13761 stage byte 0x33, 13763
   // new card and 13787 stable confirmation. Never emit a final here.
   if(deaths<=4&&ram[2]===deaths&&level2Mode(ram,screenBase,vic,0x14)){
    score=points;phase="level2-success-returning";transition=0;return null;
   }
   return fail();
  }
  if(phase==="level2-success-returning"){
   if(++transition>MAX_TRANSITION)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   score=points;
   if(!card){
    if(!((ram[2]===deaths&&level2Mode(ram,screenBase,vic,0x14))||
      (ram[2]===0&&(ram[3]===0x32||ram[3]===0x33)&&mode(screenBase,vic,0xc8,0x14))))return fail();
    return null;
   }
   const p=card.players[0];
   if(ram[3]!==0x33||ram[2]!==0||p.level!==3||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level2-success-confirming";return null;
  }
  if(phase==="level2-success-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x33||ram[2]!==0||p.level!==3||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    stairsClear=Object.freeze({kind:"aztec-stairs-clear-evidence",level:3,phase:1,score,deaths,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="stairs-cleared";
   }
   return null;
  }
  // Artifact 17079962937: 13909 card departure, 13911 exact active mode,
  // 15095 fifth loss in return mode, 15097 reset, 15100 card, 15124 stable.
  // Temple clear native fixture: return at 15128, stage four and 3760
  // at 15130, then scorecard at 15133. Clearance is never a final.
  if(phase==="stairs-cleared"){
   if(ram[3]!==0x33||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   const p=card?.players[0];
   if(p){if(p.level!==3||p.phase!==1||p.score!==score)return fail();return null;}
   deaths=0;transition=0;
   if(mode(screenBase,vic,0xd8,0x1c)){phase="level3-active";return null;}
   if(!mode(screenBase,vic,0xc8,0x14))return fail();
   phase="level3-entering";return null;
  }
  if(phase==="level3-entering"){
   if(++transition>MAX_TRANSITION||ram[3]!==0x33||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   if(mode(screenBase,vic,0xd8,0x1c)){phase="level3-active";transition=0;return null;}
   if(card||!mode(screenBase,vic,0xc8,0x14))return fail();
   return null;
  }
  if(phase==="level3-active"){
   const points=scoreBCD(ram);
   if(points===null||points<score||ram[3]!==0x33)return fail();
   if(mode(screenBase,vic,0xd8,0x1c)){
    if(ram[2]<deaths||ram[2]>deaths+1||ram[2]>4)return fail();
    score=points;deaths=ram[2];return null;
   }
   if(deaths===4&&ram[2]===5&&mode(screenBase,vic,0xd8,0x14)){
    score=points;phase="level3-returning";transition=0;return null;
   }
   if(deaths<=4&&ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14)){
    score=points;phase="level3-success-returning";transition=0;return null;
   }
   return fail();
  }
  if(phase==="level3-success-returning"||phase==="level3-success-reset"){
   if(++transition>MAX_TRANSITION)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   if(phase==="level3-success-returning"&&!card&&ram[3]===0x33&&ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14)){
    score=points;return null;
   }
   if(ram[3]!==0x34||ram[2]!==0||!mode(screenBase,vic,0xc8,0x14))return fail();
   score=points;
   if(!card){phase="level3-success-reset";return null;}
   if(phase!=="level3-success-reset")return fail();
   const p=card.players[0];
   if(p.level!==4||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level3-success-confirming";return null;
  }
  if(phase==="level3-success-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x34||ram[2]!==0||p.level!==4||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    templeClear=Object.freeze({kind:"aztec-temple-clear-evidence",level:4,phase:1,score,deaths,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="temple-cleared";
   }
   return null;
  }
  if(phase==="temple-cleared"){
   if(ram[3]!==0x34||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   const p=card?.players[0];
   if(p){if(p.level!==4||p.phase!==1||p.score!==score)return fail();return null;}
   // Native card disappears at 15315, followed by exact Vermin entry mode.
   if(!mode(screenBase,vic,0xc8,0x14))return fail();
   deaths=0;transition=0;phase="level4-entering";return null;
  }
  if(phase==="level4-entering"){
   if(++transition>MAX_TRANSITION||ram[3]!==0x34||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   if(mode(screenBase,vic,0xd8,0x1e)||mode(screenBase,vic,0xd6,0x1e)){phase="level4-active";transition=0;return null;}
   if(card||!mode(screenBase,vic,0xc8,0x14))return fail();
   return null;
  }
  if(phase==="level4-active"){
   const points=scoreBCD(ram);
   if(points===null||points<score||ram[3]!==0x34)return fail();
   // Exact native entry/scroll modes observed through the three-loss fixture.
   if(screenBase===0x0400&&vic?.d011===0x1b&&vic.d018===0x1e&&VERMIN_D016.has(vic.d016)){
    if(ram[2]<deaths||ram[2]>deaths+1||ram[2]>4)return fail();
    score=points;deaths=ram[2];return null;
   }
   // Original fifth loss at 17908: D016=C0, D018=14. The return
   // card awards points after death, so wait for the settled score.
   if(deaths===4&&ram[2]===5&&mode(screenBase,vic,0xc0,0x14)){
    score=points;transition=0;phase="level4-returning";return null;
   }
   // Native successful route: D7/14 at 21836, unchanged loss count;
   // next-level card at 21840, 4350 points. This must NOT end an attempt.
   if(ram[2]===deaths&&mode(screenBase,vic,0xd7,0x14)){
    score=points;transition=0;phase="level4-success-returning";return null;
   }
   return fail();
  }
  if(phase==="level4-success-returning"||phase==="level4-success-reset"){
   if(++transition>MAX_TRANSITION)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   if(phase==="level4-success-returning"&&!card&&ram[3]===0x34&&ram[2]===deaths&&mode(screenBase,vic,0xd7,0x14)){
    score=points;return null;
   }
   if(ram[3]!==0x35||ram[2]!==0||!mode(screenBase,vic,0xc8,0x14))return fail();
   score=points;
   if(!card){phase="level4-success-reset";return null;}
   const p=card.players[0];
   if(phase!=="level4-success-reset"||p.level!==5||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level4-success-confirming";return null;
  }
  if(phase==="level4-success-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x35||ram[2]!==0||p.level!==5||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    verminClear=Object.freeze({kind:"aztec-vermin-clear-evidence",level:5,phase:1,score,deaths,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="vermin-cleared";
   }
   return null;
  }
  if(phase==="vermin-cleared"){
   if(ram[3]!==0x35||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   const p=card?.players[0];
   if(p){if(p.level!==5||p.phase!==1||p.score!==score)return fail();return null;}
   // Native Hopaztec begins directly from the level-five card in D8/1C
   // at frame 21239, with score and loss count unchanged.
   if(!mode(screenBase,vic,0xd8,0x1c))return fail();
   deaths=0;phase="level5-active";return null;
  }
  if(phase==="level5-active"){
   const points=scoreBCD(ram);
   if(points===null||points<score||ram[3]!==0x35)return fail();
   if(mode(screenBase,vic,0xd8,0x1c)){
    if(ram[2]<deaths||ram[2]>deaths+1||ram[2]>4)return fail();
    score=points;deaths=ram[2];return null;
   }
   // Native Hopaztec fifth death at 27605: exact D8/14 return,
   // then loss reset and the 4680-point same-level card at 27609.
   if(deaths===4&&ram[2]===5&&mode(screenBase,vic,0xd8,0x14)){
    score=points;transition=0;phase="level5-returning";return null;
   }
   // Genuine original-media clear at frame 24350 retains the pre-return loss count.
   // Stage 6 card from 24354 was independently replayed, no final emitted.
   if(ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14)){
    score=points;transition=0;phase="level5-success-returning";return null;
   }
   return fail();
  }
  if(phase==="level5-success-returning"||phase==="level5-success-reset"){
   if(++transition>MAX_TRANSITION)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   if(phase==="level5-success-returning"&&!card&&ram[3]===0x35&&ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14)){
    score=points;return null;
   }
   if(ram[3]!==0x36||ram[2]!==0||!mode(screenBase,vic,0xc8,0x14))return fail();
   score=points;
   if(!card){phase="level5-success-reset";return null;}
   const p=card.players[0];
   if(phase!=="level5-success-reset"||p.level!==6||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level5-success-confirming";return null;
  }
  if(phase==="level5-success-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x36||ram[2]!==0||p.level!==6||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    hopaztecClear=Object.freeze({kind:"aztec-hopaztec-clear-evidence",level:6,phase:1,score,deaths,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="hopaztec-cleared";
   }
   return null;
  }
  if(phase==="hopaztec-cleared"){
   if(ram[3]!==0x36||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   const p=card?.players[0];
   if(p){if(p.level!==6||p.phase!==1||p.score!==score)return fail();return null;}
   if(!mode(screenBase,vic,0xd8,0x1c))return fail();
   deaths=0;phase="level6-active";return null;
  }
  if(phase==="level6-active"){
   const points=scoreBCD(ram);
   if(points===null||points<score||ram[3]!==0x36)return fail();
   if(mode(screenBase,vic,0xd8,0x1c)){
    if(ram[2]<deaths||ram[2]>deaths+1||ram[2]>4)return fail();
    score=points;deaths=ram[2];return null;
   }
   // First fresh stage-six fifth loss at frame 26949, card at 26953.
   if(deaths===4&&ram[2]===5&&mode(screenBase,vic,0xd8,0x14)){
    score=points;transition=0;phase="level6-returning";return null;
   }
   // Native original-media continuation reached the seventh card. This
   // transition alone is never a first final or admission evidence.
   if(ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14)){
    score=points;transition=0;phase="level6-success-returning";return null;
   }
   return fail();
  }
  if(phase==="level6-success-returning"||phase==="level6-success-reset"){
   if(++transition>MAX_TRANSITION)return fail();
   const points=scoreBCD(ram);if(points===null||points<score)return fail();
   if(phase==="level6-success-returning"&&!card&&ram[3]===0x36&&ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14)){score=points;return null;}
   if(ram[3]!==0x37||ram[2]!==0||!mode(screenBase,vic,0xc8,0x14))return fail();
   score=points;
   if(!card){phase="level6-success-reset";return null;}
   const p=card.players[0];
   if(phase!=="level6-success-reset"||p.level!==7||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level6-success-confirming";return null;
  }
  if(phase==="level6-success-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x37||ram[2]!==0||p.level!==7||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    piranhaClear=Object.freeze({kind:"aztec-piranha-clear-evidence",level:7,phase:1,score,deaths,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    // Candidate only: native continued-run entry/failure is observed, but
    // no first-attempt qualification or ranked admission has been granted.
    phase="piranha-cleared";
   }
   return null;
  }
  if(phase==="piranha-cleared"){
   if(ram[3]!==0x37||ram[2]!==0||scoreBCD(ram)!==score)return fail();
   const p=card?.players[0];
   if(p){if(p.level!==7||p.phase!==1||p.score!==score)return fail();return null;}
   if(live?.kind!=="live-ram"||!mode(screenBase,vic,0xc8,0x1c))return fail();
   deaths=0;phase="level7-active";return null;
  }
  if(phase==="level7-active"){
   const points=scoreBCD(ram);
   if(points===null||points<score||ram[3]!==0x37)return fail();
   const observed=live?.kind==="live-ram"&&mode(screenBase,vic,0xc8,0x1c)?live:null;
   if(observed){
    if(ram[2]<deaths||ram[2]>deaths+1)return fail();
    score=points;deaths=ram[2];return null;
   }
   // Two genuine original-media fifth-loss paths: continuation frame
   // 34393 remains C8/1C for one frame; uninterrupted first attempt
   // frame 29011 switches directly to C8/14 (reset 29013, card 29016).
   // Both require four observed prior losses, the exact fifth loss,
   // no scorecard yet, then the existing reset and stable matching card.
   if(deaths===4&&ram[2]===5&&!card){
    if(mode(screenBase,vic,0xc8,0x1c)){
     score=points;transition=0;phase="level7-fifth-loss";return null;
    }
    if(mode(screenBase,vic,0xc8,0x14)){
     score=points;transition=0;phase="level7-returning";return null;
    }
   }
   return fail();
  }
  if(["level7-fifth-loss","level7-returning","level7-reset-return"].includes(phase)){
   if(++transition>MAX_TRANSITION||ram[3]!==0x37)return fail();
   const points=scoreBCD(ram);if(points===null||points<score)return fail();score=points;
   if(!card){
    if(phase==="level7-fifth-loss"&&ram[2]===5&&mode(screenBase,vic,0xc8,0x1c))return null;
    if((phase==="level7-fifth-loss"||phase==="level7-returning")&&ram[2]===5&&mode(screenBase,vic,0xc8,0x14)){phase="level7-returning";return null;}
    if((phase==="level7-returning"||phase==="level7-reset-return")&&ram[2]===0&&mode(screenBase,vic,0xc8,0x14)){phase="level7-reset-return";return null;}
    return fail();
   }
   const p=card.players[0];
   if(phase!=="level7-reset-return"||ram[2]!==0||p.level!==7||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level7-confirming";return null;
  }
  if(phase==="level7-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x37||ram[2]!==0||p.level!==7||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-seventh-challenge-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
   return null;
  }
  if(phase==="level6-returning"||phase==="level6-reset-return"){
   if(++transition>MAX_TRANSITION||ram[3]!==0x36)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   score=points;
   if(!card){
    if(phase==="level6-returning"&&ram[2]===5&&mode(screenBase,vic,0xd8,0x14))return null;
    if(ram[2]===0&&mode(screenBase,vic,0xc8,0x14)){phase="level6-reset-return";return null;}
    return fail();
   }
   const p=card.players[0];
   if(phase!=="level6-reset-return"||ram[2]!==0||p.level!==6||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level6-confirming";return null;
  }
  if(phase==="level6-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x36||ram[2]!==0||p.level!==6||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-sixth-challenge-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
   return null;
  }
  if(phase==="level5-returning"||phase==="level5-reset-return"){
   if(++transition>MAX_TRANSITION||ram[3]!==0x35)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   score=points;
   if(!card){
    if(phase==="level5-returning"&&ram[2]===5&&mode(screenBase,vic,0xd8,0x14))return null;
    if(ram[2]===0&&mode(screenBase,vic,0xc8,0x14)){phase="level5-reset-return";return null;}
    return fail();
   }
   const p=card.players[0];
   if(phase!=="level5-reset-return"||ram[2]!==0||p.level!==5||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level5-confirming";return null;
  }
  if(phase==="level5-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x35||ram[2]!==0||p.level!==5||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-fifth-challenge-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
   return null;
  }
  if(["level4-returning","level4-card-mode","level4-reset-return"].includes(phase)){
   if(++transition>MAX_TRANSITION||ram[3]!==0x34)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   score=points;
   if(!card){
    if(phase==="level4-returning"&&ram[2]===5&&mode(screenBase,vic,0xc0,0x14))return null;
    if((phase==="level4-returning"||phase==="level4-card-mode")&&ram[2]===5&&mode(screenBase,vic,0xc8,0x14)){phase="level4-card-mode";return null;}
    // Mixed high/low native route can reset directly from the C0 death return.
    if((phase==="level4-returning"||phase==="level4-card-mode"||phase==="level4-reset-return")&&ram[2]===0&&mode(screenBase,vic,0xc8,0x14)){phase="level4-reset-return";return null;}
    return fail();
   }
   const p=card.players[0];
   if(phase!=="level4-reset-return"||ram[2]!==0||p.level!==4||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level4-confirming";return null;
  }
  if(phase==="level4-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x34||ram[2]!==0||p.level!==4||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-fourth-challenge-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
   return null;
  }
  if(phase==="level3-returning"||phase==="level3-reset-return"){
   if(++transition>MAX_TRANSITION||ram[3]!==0x33)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   score=points;
   if(!card){
    if(phase==="level3-returning"&&ram[2]===5&&mode(screenBase,vic,0xd8,0x14))return null;
    if(ram[2]===0&&mode(screenBase,vic,0xc8,0x14)){phase="level3-reset-return";return null;}
    return fail();
   }
   const p=card.players[0];
   if(phase!=="level3-reset-return"||ram[2]!==0||p.level!==3||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level3-confirming";return null;
  }
  if(phase==="level3-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x33||ram[2]!==0||p.level!==3||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-third-challenge-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
   return null;
  }
  if(phase==="level2-returning"){
   if(++transition>MAX_TRANSITION||ram[3]!==0x32)return fail();
   const points=scoreBCD(ram);
   if(points===null||points<score)return fail();
   score=points;
   if(!card){
    if(!((ram[2]===5&&level2Mode(ram,screenBase,vic,0x14))||(ram[2]===0&&mode(screenBase,vic,0xc8,0x14))))return fail();
    return null;
   }
   const p=card.players[0];
   if(ram[2]!==0||p.level!==2||p.phase!==1||p.score!==score)return fail();
   streak=1;phase="level2-confirming";return null;
  }
  if(phase==="level2-confirming"){
   const p=card?.players[0];
   if(!p||ram[3]!==0x32||ram[2]!==0||p.level!==2||p.phase!==1||p.score!==score||scoreBCD(ram)!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-second-challenge-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
   return null;
  }
  if(phase==="confirming"){
   const p=card?.players[0];
   if(!p||ram[2]!==0||p.level!==1||p.phase!==1||ram[3]!==0x31||scoreBCD(ram)!==p.score||p.score!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-first-gauntlet-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
  }
  return null;
 }
 return Object.freeze({observe,get phase(){return phase;},get final(){return final;},get stageClear(){return stageClear;},get stairsClear(){return stairsClear;},get templeClear(){return templeClear;},get verminClear(){return verminClear;},get hopaztecClear(){return hopaztecClear;},get piranhaClear(){return piranhaClear;}});
}
