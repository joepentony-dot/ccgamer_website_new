/** Staged original Paradroid boundary adapter. No live admission is enabled.
 * Source: original CRT evidence run 49777719902, artifact 16988659229.
 * A zero score is displayed even before FIRE; GAME OVER initials retain the
 * prior score. The prompt scrolls through the briefing; qualify the fixed
 * paired briefing heading, not a transient position of the moving text.
 * Native evidence run 49784725251 confirms the fixed-position prompt
 * appears but does not remain at row 22 for 25 consecutive PAL frames.
 */
const briefing=compile([[2,2,'3b5b1b120e0f121710'],[3,2,'bbdb9b928e8f929790']]);
const prompt=compile([[22,10,'49691b0e1c1c300f121b0e301d183019150a22'],[23,10,'c9e99b8e9c9cb08f929b8eb09d98b099958aa2']]);
const gameOn=compile([[2,2,'40600a42620e30181725'],[3,2,'c0e08ac2e28eb09897a5']]);
const gameOver=compile([[2,2,'40600a42620e30181f0e1b'],[3,2,'c0e08ac2e28eb0989f8e9b']]);
const blank=compile([[2,2,'3030303030303030303030'],[3,2,'b0b0b0b0b0b0b0b0b0b0b0']]);
// Decode fixed glyph signatures once, not on every emulated PAL frame.
function compile(markers){return markers.map(([row,col,hex])=>[row*40+col,Uint8Array.from(hex.match(/../g),byte=>parseInt(byte,16))]);}
function marked(ram,base,markers){
 for(const [offset,bytes] of markers){
  for(let i=0;i<bytes.length;i++)if(ram[base+offset+i]!==bytes[i])return false;
 }
 return true;
}
function validScreen(ram,base,vic){
 return ram instanceof Uint8Array&&ram.length===65536&&base===0x4800&&vic?.d011===0x10&&vic.d016===0xc8&&vic.d018===0x2d;
}
// Recognise the start-capable heading even when its score is not yet readable.
export function isParadroidBriefingScreen(ram,base,vic){return validScreen(ram,base,vic)&&marked(ram,base,briefing);}
export function classifyParadroidBoundary(o,ram,base,vic){
 if(!o||!validScreen(ram,base,vic))return null;
 const boundary=o.kind==='terminal-screen'?'terminal':
  marked(ram,base,briefing)?(marked(ram,base,prompt)?'ready':'briefing'):
  marked(ram,base,gameOn)?'game-on':marked(ram,base,gameOver)?'game-over-other':
  marked(ram,base,blank)?'transition':'other';
 return {...o,boundary};
}
export function createParadroidRunObserver(){
 // Genuine trace 153394389131: GAME OVER heading at 4824, full stable terminal at 5004.
 // Keep the ordinary unreadable-display limit; allow a separate bounded, exact-score
 // death-screen transition. Never adopt a higher score or return to gameplay here.
 const MAX_TERMINAL_TRANSITION=240;
 let phase='waiting',readyCount=0,last=null,terminalCount=0,wait=0,gap=0,readyScore=null,invalidReason=null,terminalTransition=0;
 const fail=reason=>{invalidReason=reason;phase='invalid';readyCount=0;terminalCount=0;readyScore=null;return null;};
 return Object.freeze({
  get phase(){return phase;},get invalidReason(){return invalidReason;},get canArm(){return readyCount===25&&['waiting','completed','invalid'].includes(phase);},
  arm(){if(!this.canArm)return false;phase='armed';readyCount=0;last=null;terminalCount=0;wait=gap=terminalTransition=0;invalidReason=null;return true;},
  reset(){phase='waiting';readyCount=0;last=null;terminalCount=wait=gap=terminalTransition=0;readyScore=null;invalidReason=null;},
  observe(o,ran=true){
   if(ran!==true)return fail('frame-not-run');
   const valid=o&&['displayed','terminal-screen'].includes(o.kind)&&Number.isSafeInteger(o.score)&&o.score>=0&&o.score<=9999999;
   const stableTerminal=valid&&o.kind==='terminal-screen'&&o.boundary==='terminal'&&o.terminalDisplayStable===true&&o.stableFrames===25;
   if(['waiting','completed','invalid'].includes(phase)){
    if(valid&&o.kind==='displayed'&&['ready','briefing'].includes(o.boundary)){
     readyCount=o.score===readyScore?Math.min(25,readyCount+1):1;readyScore=o.score;
    }else{readyCount=0;readyScore=null;}
    return null;
   }
   if(phase==='armed'){
    if(++wait>600)return fail('start-timeout');
    if(!valid)return null;
    if(o.boundary==='game-on'){
     if(o.kind!=='displayed'||o.score!==0)return fail('game-on-not-zero');
     phase='running';last=0;gap=0;return null;
    }
    if(o.kind==='displayed'&&['ready','briefing','transition'].includes(o.boundary)&&(o.score===readyScore||o.score===0))return null;
    return fail('unexpected-start-display');
   }
   if(valid&&o.boundary==='game-over-other'){
    if(o.kind!=='displayed'||o.score!==last)return fail('terminal-score-mismatch');
    if(++terminalTransition>MAX_TERMINAL_TRANSITION)return fail('terminal-transition-timeout');
    terminalCount=0;gap=0;return null;
   }
   if(terminalTransition){
    if(++terminalTransition>MAX_TERMINAL_TRANSITION)return fail('terminal-transition-timeout');
    if(!valid||o.boundary==='transition'){
     terminalCount=0;if(++gap>120)return fail('display-gap-exceeded');return null;
    }
    if(o.boundary!=='terminal'||o.score!==last)return fail('terminal-transition-mismatch');
   }
   if(!valid||o.boundary==='transition'){
    terminalCount=0;if(++gap>120)return fail('display-gap-exceeded');return null;
   }
   if(!['other','game-on','terminal'].includes(o.boundary))return fail('unexpected-active-boundary');
   gap=0;
   if(o.score<last)return fail('score-regression');
   if(o.kind==='displayed'){last=o.score;terminalCount=0;return null;}
   if(o.boundary!=='terminal')return fail('unrecognised-terminal');
   terminalCount=o.score===last?terminalCount+1:1;last=o.score;
   if(!stableTerminal||terminalCount<25)return null;
   phase='completed';readyCount=0;readyScore=null;
   return last>0?Object.freeze({kind:'paradroid-crt-local-final-candidate',score:last,stableFrames:25,verified:false,eligibleForSubmission:false}):null;
  }
 });
}
