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
