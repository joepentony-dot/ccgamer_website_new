// Browser-neutral whole-actor Canvas2D integration. No player state mutations.
// This is intended for the protected game loader as a classic bundled script.
import {SIZE,PHASE_COUNTS,actorState,frameKey,renderFrame,makeFrameCache} from "./player-frame-art.mjs";
const TILE_RATIO=56/42;
const FOOT_Y=54;
const MAX_PENDING_PREFETCH=4;
const MAX_PREFETCH_VISIBILITY_AGE_MS=120;
export function actorBounds(cx,cy,tile){
  const side=Math.max(1,Math.round(tile*TILE_RATIO));
  return {x:Math.round(cx-side/2),y:Math.round(cy+tile*.4-FOOT_Y*side/SIZE),side};
}
export function createPlayerFrameRuntime({
  createCanvas=()=>{const c=document.createElement("canvas");c.width=SIZE;c.height=SIZE;return c;},
  limit=160,
  schedule=(typeof requestIdleCallback==="function"?fn=>requestIdleCallback(fn,{timeout:250}):null),
  clock=()=>typeof performance==="object"&&typeof performance.now==="function"?performance.now():Date.now(),
  onError=error=>console.warn("Dungeon Carnage full-frame artwork fallback",error)
}={}){
  let generated=0,draws=0,failures=0,prefetches=0,prefetchStale=0,prefetchDeduped=0,prefetchLimited=0,epoch=0;
  let last=new WeakMap();
  const pending=new WeakMap(),pendingKeys=new Map();
  const cache=makeFrameCache(limit,state=>{
    const f=renderFrame(state);
    if(f.clipped)throw new Error("Full actor frame clipped: "+f.key);
    const canvas=createCanvas();canvas.width=SIZE;canvas.height=SIZE;
    const c=canvas.getContext("2d");if(!c)throw new Error("Actor canvas unavailable");
    const img=c.createImageData(SIZE,SIZE);img.data.set(f.pixels);c.putImageData(img,0,0);
    generated++;
    return {image:canvas,key:f.key,anchors:f.anchors};
  });
  function pointInWorld(point,rect){
    if(!point)return null;
    const scale=rect.side/SIZE;
    return {x:rect.x+(point.x+.5)*scale,y:rect.y+(point.y+.5)*scale,...(Number.isFinite(point.angle)?{angle:point.angle}:{})};
  }
  function forget(p){if(p&&typeof p==="object")last.delete(p)}
  function prefetchNext(p,state,visibleKey){
    if(!schedule||!p||pending.has(p)||state.still||!state.action||!Object.hasOwn(PHASE_COUNTS,state.action))return;
    const count=PHASE_COUNTS[state.action],nextPhase=state.phase+1;
    if(nextPhase>=count&&["melee","fire","hurt"].includes(state.action))return;
    const next={...state,phase:nextPhase%count},nextKey=frameKey(next);
    if(cache.has(next))return;
    // A shared sprite state needs only one speculative job. Bound outstanding
    // browser callbacks globally, including stale actors awaiting their callback.
    if(pendingKeys.has(nextKey)){prefetchDeduped++;return}
    if(pendingKeys.size>=MAX_PENDING_PREFETCH){prefetchLimited++;return}
    const ticket={epoch,visibleKey,nextKey,done:false};
    pending.set(p,ticket);pendingKeys.set(nextKey,ticket);
    const finish=()=>{
      if(ticket.done)return false;
      ticket.done=true;
      if(pending.get(p)===ticket)pending.delete(p);
      if(pendingKeys.get(nextKey)===ticket)pendingKeys.delete(nextKey);
      return true;
    };
    try{schedule(deadline=>{
      if(!finish())return;
      // Equip/unequip, torch, pose, mode fallback, cache reset and actor
      // removal can all make this speculation obsolete before idle time.
      const visible=last.get(p);
      if(ticket.epoch!==epoch||visible?.result.key!==ticket.visibleKey||clock()-visible.seenAt>MAX_PREFETCH_VISIBILITY_AGE_MS){prefetchStale++;return}
      try{
        if(deadline&&typeof deadline.timeRemaining==="function"&&deadline.timeRemaining()<6)return;
        if(cache.has(next))return;
        const before=generated;cache.get(next);if(generated!==before)prefetches++;
      }catch(_){/* Actual visible render owns fallback and error reporting. */}
    })}catch(_){finish()}
  }
  function draw(ctx,p,{cx,cy,tile,pose,visual,now,still=false}={}){
    try{
      if(!ctx||!p||typeof p!=="object"||![cx,cy,tile,now].every(Number.isFinite)||tile<=0){forget(p);return null;}
      const state=actorState(p,pose,now,still,visual);
      const frame=cache.get(state),rect=actorBounds(cx,cy,tile);
      ctx.save();
      try{ctx.imageSmoothingEnabled=false;ctx.shadowBlur=Math.min(3,Math.max(0,Number(ctx.shadowBlur)||0));ctx.drawImage(frame.image,rect.x,rect.y,rect.side,rect.side)}finally{ctx.restore()}
      const result={rect,key:frame.key,flame:pointInWorld(frame.anchors.flame,rect),muzzle:pointInWorld(frame.anchors.muzzle,rect)};
      last.set(p,{result,now,tile,rx:p.rx,ry:p.ry,seenAt:clock()});draws++;
      prefetchNext(p,state,frame.key);
      return result;
    }catch(error){forget(p);failures++;if(failures===1)try{onError(error)}catch(_){}return null;}
  }
  function lastTorchOrigin(p,now,tile){
    const row=p&&last.get(p);
    if(!(p?.torchMs>0)||!row||row.tile!==tile||row.rx!==p.rx||row.ry!==p.ry||now<row.now||now-row.now>100||!row.result.flame)return null;
    return {flameX:row.result.flame.x,flameY:row.result.flame.y};
  }
  return Object.freeze({draw,forget,lastTorchOrigin,clear:()=>{epoch++;last=new WeakMap();cache.clear()},
    diagnostics:()=>({generated,draws,failures,prefetches,prefetchStale,prefetchDeduped,prefetchLimited,
      prefetchPending:pendingKeys.size,prefetchLimit:MAX_PENDING_PREFETCH,cacheSize:cache.size,cacheLimit:cache.limit,rawPixelCapacityBytes:cache.limit*SIZE*SIZE*4})});
}
