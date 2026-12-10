/* Host-side bridge for real R219 keyboard/touch producers. The existing
 * runtime remains the sole broker. No polling, synthetic events or game loop. */
export function createExternalPort({runtime,dispatch,isPlaying}){
  if(!runtime?.externalSet||!runtime?.externalRelease||!dispatch?.apply||typeof isPlaying!=='function')throw new TypeError('Missing canonical input owner');
  const sources=new Map();
  const allowed=new Set(['KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyJ','KeyL','KeyI','KeyK','Space','Numpad0','Enter']);
  function replaceExternal(source,desired,{attackPolicy}={}){
    if(typeof source!=='string'||!source||source.startsWith('pad:')||!Array.isArray(desired)||desired.some(k=>!allowed.has(k)))throw new TypeError('Invalid external input');
    const next=new Set(desired);
    // The host context predicate can atomically reset all ports on a mode/run
    // transition. Read the source ledger only after that lifecycle barrier.
    if(!isPlaying()&&next.size)return false;
    const previous=sources.get(source)||new Set();
    const edges=[];
    for(const code of previous)if(!next.has(code))edges.push(...runtime.externalSet(source,code,false));
    for(const code of next)if(!previous.has(code))edges.push(...runtime.externalSet(source,code,true));
    if(next.size)sources.set(source,next);else sources.delete(source);
    if(isPlaying()&&edges.length&&dispatch.apply({keys:edges,pulses:[],...(attackPolicy==='initial-keyboard'?{attackPolicy}:{})})?.handled===false){sources.clear();return false;}
    // A touch FIRE joining a keyboard pulse may produce no aggregate edge.
    // It must nevertheless arm held attack without queuing a second shot.
    if(isPlaying()&&attackPolicy!=='initial-keyboard'){
      for(const code of next)if(!previous.has(code)&&['Space','Numpad0','Enter'].includes(code))dispatch.armHeldAttack?.(code==='Enter'?1:0);
    }
    return true;
  }
  function releaseExternal(source){return replaceExternal(source,[]);}
  // The host MUST invoke reset alongside canonical dispatch.clear, before
  // entering a settings capture or changing player/run context. Do not call
  // dispatch.clear during a settings capture from a late pointer release.
  function reset(){sources.clear();}
  return Object.freeze({replaceExternal,releaseExternal,reset});
}
