// Local cabinet presentation only. Never sends a score or changes game input.
// Exact media identity is independently checked by the cabinet mount.
import {createAztecFirstGauntletBoundary,hasAztecBoundaryCode} from "../games/aztec-challenge/first-gauntlet-boundary.mjs?ccg_rev=20261217_aztec_card_switch_v2";
import {readAztecScorecard,createLocalScoreReader} from "./future-local-score.mjs?ccg_rev=20261217_aztec_local_lock_v1";
export function createAztecCabinetScore(){
 let boundary=createAztecFirstGauntletBoundary(),reader=createLocalScoreReader('aztec-challenge'),frame=0,retained=null,final=null,zeroFrames=0;
 function observe({ram,screenBase,vic,ran}={}){
  if(ran!==true)return retained;
  frame++;
  const card=readAztecScorecard(ram,screenBase,vic),p=card?.players[0];
  const zero=card?.selectedPlayers===1&&p?.level===1&&p.phase===1&&p.score===0&&ram[3]===0x31&&ram[2]===0&&ram.subarray(0x60,0x68).every(v=>v===0)&&hasAztecBoundaryCode(ram);
  zeroFrames=zero?Math.min(25,zeroFrames+1):0;
  // A positive terminal score cannot become a zero first-level card during
  // continued play. Require a stable native reset card before clearing it.
  // A zero-score terminal is ambiguous: retain until fresh cabinet mount.
  if(zeroFrames===25&&((final&&final.score>0)||(!final&&boundary.phase==='invalid'))){
   boundary=createAztecFirstGauntletBoundary();reader.reset();retained=final=null;
  }
  if(!final){
   const candidate=boundary.observe({ram,screenBase,vic,ran:true,frame});
   if(candidate){
    final=candidate;
    retained=Object.freeze({kind:'aztec-first-failure-local',selectedPlayers:1,players:Object.freeze([Object.freeze({slot:1,score:final.score})]),stableFrames:25,terminalDisplayStable:true,eligibleForSubmission:false});
   }else{
    const observation=reader.observe({ram,screenBase,vic,ran:true});
    if(observation?.stableFrames>=2)retained=observation;
   }
  }
  return retained;
 }
 return Object.freeze({observe,get final(){return final;},get retained(){return retained;},reset(){boundary=createAztecFirstGauntletBoundary();reader.reset();frame=0;retained=final=null;zeroFrames=0;}});
}
