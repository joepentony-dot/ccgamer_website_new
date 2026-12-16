/** Paradroid ranked-candidate boundary adapter. Initial cold-start readiness is not qualified; only stable original terminal screen arms a subsequent run. Limits remain provisional pending original CRT replay. */
export function createParadroidRunObserver(){
 let phase='waiting',terminalReady=false,last=null,terminalCount=0,wait=0,gap=0;
 const fail=()=>{phase='invalid';terminalReady=false;terminalCount=0;return null;};
 return Object.freeze({
  get phase(){return phase;},get canArm(){return terminalReady&&['waiting','completed','invalid'].includes(phase);},
  arm(){if(!this.canArm)return false;phase='armed';terminalReady=false;last=null;terminalCount=0;wait=gap=0;return true;},
  reset(){phase='waiting';terminalReady=false;last=null;terminalCount=wait=gap=0;},
  observe(o,ran=true){
   if(ran!==true)return fail();
   const valid=o&&['displayed','terminal-screen'].includes(o.kind)&&Number.isSafeInteger(o.score)&&o.score>=0&&o.score<=9999999;
   const stableTerminal=valid&&o.kind==='terminal-screen'&&o.terminalDisplayStable===true&&o.stableFrames===25;
   if(['waiting','completed','invalid'].includes(phase)){
    terminalReady=Boolean(stableTerminal);return null;
   }
   if(phase==='armed'){
    if(++wait>600)return fail();
    if(!valid||o.kind==='terminal-screen')return null;
    if(o.score!==0)return fail();
    phase='running';last=0;gap=0;return null;
   }
   if(!valid){terminalCount=0;if(++gap>120)return fail();return null;}
   gap=0;
   if(o.score<last)return fail();
   if(o.kind==='displayed'){last=o.score;terminalCount=0;return null;}
   terminalCount=o.score===last?terminalCount+1:1;last=o.score;
   if(!stableTerminal||terminalCount<25)return null;
   phase='completed';terminalReady=true;
   return last>0?Object.freeze({kind:'paradroid-crt-local-final-candidate',score:last,stableFrames:25,verified:false,eligibleForSubmission:false}):null;
  }
 });
}
