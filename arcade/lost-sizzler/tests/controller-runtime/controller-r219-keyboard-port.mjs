/* R219 canonical keyboard producer. Invoke only after existing menu/editable
 * handling. The host must clear the dispatcher and reset all source ports at
 * lifecycle boundaries, BEFORE accepting another gameplay event. */
const moveCodes=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyL','KeyI','KeyK']);
const attackCodes=new Set(['Space','Numpad0','Enter']);
// Optional additional keys, never replacing documented defaults or acquiring
// ownership of native menu/navigation keys. A rejected storage record is inert.
const shortcutActions=Object.freeze({
 'Move up':['W / ↑','KeyW'], 'Move down':['S / ↓','KeyS'],
 'Move left':['A / ←','KeyA'], 'Move right':['D / →','KeyD'],
 'Fire':['Space / Num 0','Space'], 'Dash':['Left Shift','dash'],
 'Potion':['E','potion'], 'Utility / torch':['Q','utility'],
 'Warp':['R','teleport'], 'Door':['C','door'], 'Banish':['B','banish'],
 'Inventory':['Tab','inventory'], 'Pause':['P / Esc','pause']
});
// G is the existing Gambler interaction key, including its capture-phase owner.
const extraKeys=Object.freeze(['KeyH','KeyN','KeyU','KeyV','KeyY','KeyZ']);
export function createKeyboardShortcuts(storage){
 const key='ccg-dungeon-keyboard-shortcuts-v1';let values={};
 try{const raw=storage?.getItem(key);if(raw&&raw.length<=2048){const record=JSON.parse(raw),entries=Object.entries(record?.bindings||{});
  if(record.version===1&&entries.every(([a,k])=>Object.hasOwn(shortcutActions,a)&&extraKeys.includes(k))&&new Set(entries.map(e=>e[1])).size===entries.length)values=Object.fromEntries(entries);
 }}catch(_){}
 function persist(){try{if(!storage?.setItem)return false;storage.setItem(key,JSON.stringify({version:1,bindings:values}));return true;}catch(_){return false;}}
 function set(action,code){if(!Object.hasOwn(shortcutActions,action)||(code&&(!extraKeys.includes(code)||Object.entries(values).some(([a,k])=>a!==action&&k===code))))return {ok:false,persisted:false};
  if(code)values[action]=code;else delete values[action];return {ok:true,persisted:persist()};}
 return Object.freeze({actions:Object.freeze(Object.entries(shortcutActions).map(([a,[key]])=>Object.freeze([a,key]))),keys:extraKeys,get:a=>values[a]||'',isAssigned:k=>Object.values(values).includes(k),
  resolve:code=>{const action=Object.keys(values).find(a=>values[a]===code);return action?shortcutActions[action][1]:null;},set,clear(){values={};return {ok:true,persisted:persist()};}});
}
export function createKeyboardPort({externalPort,dispatch,isPlaying,defer=(fn)=>setTimeout(fn,0),shortcuts=null}){
 if(!externalPort?.replaceExternal||!externalPort?.releaseExternal||!dispatch?.armHeldAttack||!dispatch?.heldAttackToken||typeof isPlaying!=='function'||typeof defer!=='function')throw new TypeError('Missing keyboard input owner');
 const held=new Set(),blocked=new Set();let epoch=0;
 const resolve=code=>shortcuts?.resolve(code)||code;
 const manages=code=>moveCodes.has(code)||attackCodes.has(code)||Boolean(shortcuts?.resolve(code));
 const source=code=>`keyboard:${code}`;
 function down(event){
  const physical=event?.code;if(!manages(physical))return {handled:false};
  const code=resolve(physical);
  if(!isPlaying()||blocked.has(physical))return {handled:true,accepted:false,fresh:false};
  const fire=attackCodes.has(code),slot=code==='Enter'?1:0;
  if(held.has(physical)){
   if(event.repeat&&fire)dispatch.armHeldAttack(slot);
   return {handled:true,accepted:true,fresh:false};
  }
  if(event.repeat)return {handled:true,accepted:false,fresh:false};
  if(!moveCodes.has(code)&&!fire){
   // One-shot extra shortcut. The existing dispatcher owns action and mode changes.
   held.add(physical);const result=dispatch.apply({keys:[],pulses:[{slot:0,action:code}]});
   return {handled:true,accepted:result?.handled!==false,fresh:true};
  }
  const accepted=externalPort.replaceExternal(source(physical),[code],{attackPolicy:fire?'initial-keyboard':undefined});
  if(!accepted)return {handled:true,accepted:false,fresh:false};
  held.add(physical);
  if(fire&&event.isTrusted){const token=epoch,attackToken=dispatch.heldAttackToken(slot);defer(()=>{if(token===epoch&&isPlaying())dispatch.armHeldAttack(slot,attackToken);});}
  return {handled:true,accepted:true,fresh:true,movement:moveCodes.has(code),...(shortcuts?.resolve(physical)?{movementCode:code}:{})};
 }
 function up(event){const code=event?.code;if(!manages(code)&&!held.has(code)&&!blocked.has(code))return false;blocked.delete(code);if(held.delete(code))externalPort.releaseExternal(source(code));return true;}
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
