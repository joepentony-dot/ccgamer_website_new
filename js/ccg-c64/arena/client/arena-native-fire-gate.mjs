/** Shared active-low joystick FIRE admission; pulse only after admitted native start. */
export function createArenaNativeFireGate({atBoundary,requestStart,pulseFrames=8}){
 if(typeof atBoundary!=="function"||typeof requestStart!=="function"||!Number.isInteger(pulseFrames)||pulseFrames<2||pulseFrames>20)throw new TypeError("Invalid native fire adapter");
 let held=false,remaining=0,disposed=false;
 function filter(byte){
  if(disposed)return byte;
  const pressed=(byte&16)===0,edge=pressed&&!held;held=pressed;
  if(remaining>0)return byte&~16;
  if(!atBoundary())return byte;
  if(edge)requestStart();
  return byte|16;
 }
 return Object.freeze({filter,begin(){if(disposed||remaining||!atBoundary())return false;remaining=pulseFrames;return true;},afterFrame(ran){if(ran===true&&remaining>0)remaining--;},cancel(){remaining=0;},dispose(){remaining=0;disposed=true;}});
}
