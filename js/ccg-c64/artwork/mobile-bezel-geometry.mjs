// Pure geometry: never resize gameplay or controls to fit decoration.
export function mobileBezelSlots(stage, screen, {gap=4,minHeight=32,exclusions=[]}={}) {
  const valid=r=>r && [r.left,r.top,r.right,r.bottom].every(Number.isFinite) && r.right>r.left && r.bottom>r.top;
  if (!Number.isFinite(gap) || gap<0 || !Number.isFinite(minHeight) || minHeight<=0) return null;
  if (![stage,screen].every(valid) || !Array.isArray(exclusions) || !exclusions.every(valid)) return null;
  if (screen.left<stage.left || screen.right>stage.right || screen.top<stage.top || screen.bottom>stage.bottom) return null;
  const width=stage.right-stage.left;
  const blocked=exclusions.filter(r=>r.right>stage.left && r.left<stage.right)
    .map(r=>[r.top-gap,r.bottom+gap]).sort((a,b)=>a[0]-b[0]);
  function slot(top,bottom){
    let cursor=top,best=null;
    function consider(a,b){
      if(b-a>=minHeight && (!best || b-a>best.height)) best={left:0,top:a-stage.top,width,height:b-a};
    }
    for(const [a,b] of blocked){
      if(b<=cursor || a>=bottom) continue;
      consider(cursor,Math.min(a,bottom));
      cursor=Math.max(cursor,b);
      if(cursor>=bottom) break;
    }
    consider(cursor,bottom);
    return best;
  }
  return {upper:slot(stage.top,screen.top-gap),lower:slot(screen.bottom+gap,stage.bottom)};
}
