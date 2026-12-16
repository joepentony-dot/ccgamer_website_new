// Evidence-stage observer for the original Aztec Challenge CRT, including genuine Gauntlet success.
// Native level 2 return card observed at frame 7005, artifact 16999117188.
// Not a ranked host: full seven-challenge progression and restart are not qualified.
// Caller must independently verify the exact approved cartridge and fresh machine.
import {readAztecScorecard,readAztecLocalScore} from "../../view/future-local-score.mjs";
const MAX_TRANSITION=12,STABLE=25;
const CODE=[
 [0x11ba,"a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10"],
 [0x1456,"f818b56069109560b56169009561b56269009562b56369009563"]
].map(([a,h])=>[a,Uint8Array.from(h.match(/../g),b=>parseInt(b,16))]);
const codeOK=ram=>CODE.every(([a,b])=>b.every((v,i)=>ram[a+i]===v));
const mode=(base,v,d16,d18)=>base===0x0400&&v?.d011===0x1b&&v.d016===d16&&v.d018===d18;
export function createAztecFirstGauntletBoundary(){
 let phase="waiting",deaths=0,score=0,transition=0,streak=0,final=null,lastFrame=null,stageClear=null;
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
    if(!((ram[2]===5&&mode(screenBase,vic,0xd8,0x14))||(ram[2]===0&&mode(screenBase,vic,0xc8,0x14))))return fail();
    return null;
   }
   const p=card.players[0];
   if(ram[2]!==0||p.level!==1||p.phase!==1||p.score<score)return fail();
   score=p.score;streak=1;phase="confirming";return null;
  }
  if(phase==="success-returning"){
   if(++transition>MAX_TRANSITION)return fail();
   if(!card){
    if(!((ram[2]===deaths&&mode(screenBase,vic,0xd8,0x14))||(ram[2]===0&&mode(screenBase,vic,0xc8,0x14))))return fail();
    return null;
   }
   const p=card.players[0];
   if(ram[2]!==0||p.level!==2||p.phase!==1||p.score<score)return fail();
   score=p.score;streak=1;phase="success-confirming";return null;
  }
  if(phase==="success-confirming"){
   const p=card?.players[0];
   if(!p||ram[2]!==0||p.level!==2||p.phase!==1||p.score!==score)return fail();
   if(++streak===STABLE){
    stageClear=Object.freeze({kind:"aztec-gauntlet-clear-evidence",level:2,phase:1,score,deaths,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="stage-cleared";
   }
   return null;
  }
  if(phase==="stage-cleared"){
   if(card){
    const p=card.players[0];
    if(p.level!==2||p.phase!==1||p.score!==score||ram[2]!==0)return fail();
   }else{
    // Do not guess level-two active/failure modes or reuse the Gauntlet rule.
    phase="unqualified-stage";
   }
   return null;
  }
  if(phase==="confirming"){
   const p=card?.players[0];
   if(!p||ram[2]!==0||p.level!==1||p.phase!==1||p.score!==score)return fail();
   if(++streak===STABLE){
    final=Object.freeze({kind:"aztec-first-gauntlet-evidence",score,frame,stableFrames:STABLE,verified:false,eligibleForSubmission:false});
    phase="completed";return final;
   }
  }
  return null;
 }
 return Object.freeze({observe,get phase(){return phase;},get final(){return final;},get stageClear(){return stageClear;}});
}
