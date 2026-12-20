/** Shared active-low joystick FIRE admission; pulse only after admitted native start. */
export function createArenaNativeFireGate({atBoundary,requestStart,pulseFrames=8,interceptBoundary=null,queueHeldOnEntry=true}){
 if(typeof atBoundary!=="function"||typeof requestStart!=="function"||!Number.isInteger(pulseFrames)||pulseFrames<2||pulseFrames>20)throw new TypeError("Invalid native fire adapter");
 if(interceptBoundary!==null&&typeof interceptBoundary!=="function")throw new TypeError("Invalid early FIRE boundary");
 let held=false,remaining=0,disposed=false,queued=false,wasIntercepted=false;
 function filter(byte){
  if(disposed)return byte;
  const pressed=(byte&16)===0,edge=pressed&&!held;held=pressed;
  // Optional wider start-capable boundary: suppress FIRE immediately, even
  // while the game-specific observer is still qualifying the ready screen.
  // Preserve the previous edge-only path for existing adapters.
  if(interceptBoundary){
   const intercept=interceptBoundary();
   if(remaining>0){queued=false;wasIntercepted=intercept;return byte&~16;}
   if(!intercept){queued=false;wasIntercepted=false;return byte;}
   if(edge||(queueHeldOnEntry&&pressed&&!wasIntercepted))queued=true;
   wasIntercepted=true;
   if(queued&&atBoundary()){queued=false;requestStart();}
   return byte|16;
  }
  if(remaining>0)return byte&~16;
  if(!atBoundary())return byte;
  if(edge)requestStart();
  return byte|16;
 }
 return Object.freeze({filter,begin(){if(disposed||remaining||!atBoundary())return false;remaining=pulseFrames;return true;},afterFrame(ran){if(ran===true&&remaining>0)remaining--;},cancel(){remaining=0;queued=false;},dispose(){remaining=0;queued=false;disposed=true;}});
}
