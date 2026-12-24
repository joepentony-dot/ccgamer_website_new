// Pure geometry: never resize gameplay or controls to fit decoration.
export function mobileBezelSlots(stage, screen, {gap=4,minHeight=32}={}) {
  if (!Number.isFinite(gap) || gap<0 || !Number.isFinite(minHeight) || minHeight<=0) return null;
  if (![stage,screen].every(r=>r && [r.left,r.top,r.right,r.bottom].every(Number.isFinite))) return null;
  if (stage.right<=stage.left || stage.bottom<=stage.top || screen.right<=screen.left || screen.bottom<=screen.top ||
      screen.left<stage.left || screen.right>stage.right || screen.top<stage.top || screen.bottom>stage.bottom) return null;
  const width=stage.right-stage.left;
  const slot=(top,bottom)=>bottom-top>=minHeight?{left:0,top:top-stage.top,width,height:bottom-top}:null;
  return {upper:slot(stage.top,screen.top-gap),lower:slot(screen.bottom+gap,stage.bottom)};
}
