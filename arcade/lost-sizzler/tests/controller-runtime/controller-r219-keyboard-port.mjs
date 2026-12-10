/* R219 canonical keyboard producer. Invoke only after existing menu/editable
 * handling. The host must clear the dispatcher and reset all source ports at
 * lifecycle boundaries, BEFORE accepting another gameplay event. */
const moveCodes=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyL','KeyI','KeyK']);
const attackCodes=new Set(['Space','Numpad0','Enter']);
export function createKeyboardPort({externalPort,dispatch,isPlaying,defer=(fn)=>setTimeout(fn,0)}){
 if(!externalPort?.replaceExternal||!externalPort?.releaseExternal||!dispatch?.armHeldAttack||!dispatch?.heldAttackToken||typeof isPlaying!=='function'||typeof defer!=='function')throw new TypeError('Missing keyboard input owner');
 const held=new Set(),blocked=new Set();let epoch=0;
 const manages=code=>moveCodes.has(code)||attackCodes.has(code);
 const source=code=>`keyboard:${code}`;
 function down(event){
  const code=event?.code;if(!manages(code))return {handled:false};
  if(!isPlaying()||blocked.has(code))return {handled:true,accepted:false,fresh:false};
  const fire=attackCodes.has(code),slot=code==='Enter'?1:0;
  if(held.has(code)){
   if(event.repeat&&fire)dispatch.armHeldAttack(slot);
   return {handled:true,accepted:true,fresh:false};
  }
  // A browser auto-repeat from a press in another context must not restart it.
  if(event.repeat)return {handled:true,accepted:false,fresh:false};
  const accepted=externalPort.replaceExternal(source(code),[code],{attackPolicy:fire?'initial-keyboard':undefined});
  if(!accepted)return {handled:true,accepted:false,fresh:false};
  held.add(code);
  if(fire&&event.isTrusted){const token=epoch,attackToken=dispatch.heldAttackToken(slot);defer(()=>{if(token===epoch&&isPlaying())dispatch.armHeldAttack(slot,attackToken);});}
  return {handled:true,accepted:true,fresh:true,movement:moveCodes.has(code)};
 }
 function up(event){const code=event?.code;if(!manages(code))return false;blocked.delete(code);if(held.delete(code))externalPort.releaseExternal(source(code));return true;}
 function reset({requireRelease=true}={}){
  epoch++;if(requireRelease){for(const code of held)blocked.add(code);}else blocked.clear();held.clear();
 }
 return Object.freeze({manages,down,up,reset});
}
/* R30 watchdog retains its existing recovery owner and cadence. Reassert only
 * currently broker-owned movement (not a second capture/held-key store).
 * The caller MUST reset broker ownership on intentional canonical clears. */
export function createMovementWatchdogPort({runtime,input,isPlaying,direction}){
 if(!runtime?.keys||!input?.add||!input?.has||typeof isPlaying!=='function'||typeof direction!=='function')throw new TypeError('Missing watchdog input owner');
 function reassert(){if(!isPlaying())return 0;let count=0;for(const code of runtime.keys())if(moveCodes.has(code)&&!input.has(code)){input.add(code);count++;}return count;}
 function intent(slot){if(!isPlaying()||!Number.isInteger(slot)||slot<0||slot>1)return null;
  const codes=slot===1?['KeyJ','KeyL','KeyI','KeyK']:['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'];
  if(!runtime.keys().some(code=>codes.includes(code)&&input.has(code)))return null;
  const dir=direction(slot);if(!dir||!(dir.x||dir.y))return null;
  const x=Math.sign(dir.x),y=Math.sign(dir.y);if(!Number.isFinite(x)||!Number.isFinite(y))return null;
  return {code:`broker:${x},${y}`,dir:{x,y}};
 }
 return Object.freeze({reassert,intent});
}
