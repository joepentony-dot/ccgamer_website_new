/* Candidate port to the existing R216 game simulation. No polling, synthetic
 * keyboard events, movement steps or immediate attacks. Host must migrate all
 * producers of these gameplay keys to the same source broker before enabling.
 */
const movement=[['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'],['KeyJ','KeyL','KeyI','KeyK']];
const fire=[['Space','Numpad0'],['Enter']];
const allowed=new Set([...movement.flat(),...fire.flat()]);
const personal=new Set(['dash','potion','utility','teleport','door','banish']);
export function createGameplayDispatch({runtime,input,mode,player,direction,setAttackHeldInput,queueAttack,actions}){
  if(!runtime?.clear||!input?.add||!input?.delete||!input?.has||typeof mode!=='function'||typeof player!=='function'||typeof direction!=='function'||typeof setAttackHeldInput!=='function'||typeof queueAttack!=='function')throw TypeError('Missing R216 gameplay port');
  const owned=new Set();let previous=[null,null],armed=[false,false],attackGeneration=[0,0];
  const held=slot=>fire[slot].some(code=>owned.has(code));
  function clear(){
    // Release only the keys owned by the migrated broker; unrelated shortcuts
    // remain with their established owner. No buffered attack is created here.
    runtime.clear();
    for(const code of owned)input.delete(code);
    owned.clear();
    for(let slot=0;slot<2;slot++){
      const old=previous[slot],current=player(slot);
      if(old)setAttackHeldInput(old,false);
      if(current&&current!==old)setAttackHeldInput(current,false);
    }
    previous=[null,null];armed=[false,false];attackGeneration=attackGeneration.map(n=>n+1);
  }
  function apply(frame){
    if(mode()!=='playing'){clear();return {handled:false,reason:'not-playing'};}
    const players=[player(0),player(1)];
    // A player replacement/death transition must not inherit the old held
    // keys. The host must supply the next neutral snapshot before rearming.
    if(previous.some((p,i)=>p&&p!==players[i])){clear();return {handled:false,reason:'player-changed'};}
    previous=players;
    const keys=frame?.keys??[],pulses=frame?.pulses??[];
    if(!Array.isArray(keys)||!Array.isArray(pulses)||keys.some(e=>!e||typeof e.code!=='string'||typeof e.down!=='boolean')||pulses.some(p=>!p||!Number.isInteger(p.slot)||p.slot<0||p.slot>1||typeof p.action!=='string')){clear();return {handled:false,reason:'invalid-frame'};}
    // Pause/inventory wins the frame; do not queue FIRE or use a potion when
    // this same snapshot enters a menu. No speculative synthetic key presses.
    const global=pulses.find(p=>p.action==='pause')||pulses.find(p=>p.action==='inventory');
    if(global){clear();actions[global.action]?.();return {handled:true,global:global.action};}
    const before=[held(0),held(1)];
    for(const edge of keys){
      if(!allowed.has(edge.code))continue;
      if(edge.down){owned.add(edge.code);input.add(edge.code);}
      else{owned.delete(edge.code);input.delete(edge.code);}
    }
    // Direction is derived from the canonical R216 d1()/d2() after all
    // edges. That handles diagonals and opposing directions consistently.
    for(let slot=0;slot<2;slot++){
      const p=players[slot];if(!p)continue;
      const d=direction(slot);if(d&&(d.x||d.y))p.dir=d;
      const down=held(slot);
      if(down!==before[slot]){
        attackGeneration[slot]++;
        armed[slot]=down&&frame.attackPolicy!=='initial-keyboard';
        setAttackHeldInput(p,armed[slot]);
        if(down)queueAttack(p,d||p.dir);
      }
      if(down&&!armed[slot]&&runtime.padAttackHeld?.(slot))armHeldAttack(slot);
    }
    // Use the real action functions, not the legacy direct gamepad poller.
    for(const pulse of pulses){
      if(mode()!=='playing'){clear();break;}
      if(!personal.has(pulse.action))continue;
      const p=player(pulse.slot);if(!p||p!==players[pulse.slot]){clear();break;}
      if(pulse.slot===1&&!['dash','potion'].includes(pulse.action))continue;
      actions[pulse.action]?.(p,direction(pulse.slot)||p.dir);
    }
    if(mode()!=='playing')clear();
    return {handled:true};
  }
  // Tutorial touch FIRE is a tap, not a sustained attack. Use the same
  // aggregate ownership check as keyboard/pad edges before invoking the
  // existing game attack function. Do not create a held key or timer.
  function pulseAttack(slot){
    if(!Number.isInteger(slot)||slot<0||slot>1||mode()!=='playing'||held(slot))return false;
    const p=player(slot);if(!p||previous[slot]&&previous[slot]!==p)return false;
    const d=direction(slot);if(d&&(d.x||d.y))p.dir=d;
    return queueAttack(p,d||p.dir)!==false;
  }
  function armHeldAttack(slot,token){
    if(token!==undefined&&token!==attackGeneration[slot])return false;
    const p=player(slot);if(mode()!=='playing'||!p||previous[slot]!==p||!held(slot))return false;
    if(!armed[slot]){armed[slot]=true;setAttackHeldInput(p,true);}return true;
  }
  return Object.freeze({apply,clear,pulseAttack,armHeldAttack,heldAttackToken:slot=>attackGeneration[slot]});
}
