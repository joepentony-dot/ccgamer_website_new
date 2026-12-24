import {mobileBezelSlots} from "./mobile-bezel-geometry.mjs";
// Optional presentation only. Caller supplies already verified artwork and identity.
export function observeMobileBezel({stage,screen,upper,lower,controls=[],win=stage?.ownerDocument?.defaultView}){
  if(!stage || !screen || !upper || !lower || !win?.ResizeObserver || !win.matchMedia) return null;
  if(!Array.isArray(controls) || !controls.every(el=>el && typeof el.getBoundingClientRect==='function')) return null;
  const media=win.matchMedia("(pointer: coarse) and (orientation: portrait)");
  let disposed=false;
  function apply(panel,slot){
    panel.hidden=!slot;
    if(slot) for(const key of ["left","top","width","height"]) panel.style[key]=slot[key]+"px";
  }
  function update(){
    if(disposed)return;
    const active=media.matches && stage.closest(".ccg-c64-console.is-mobile-playing.is-mobile-zoomed");
    const exclusions=controls.filter(el=>el.getClientRects().length && win.getComputedStyle(el).visibility!=="hidden")
      .map(el=>el.getBoundingClientRect()).filter(r=>r.width>0 && r.height>0);
    const slots=active?mobileBezelSlots(stage.getBoundingClientRect(),screen.getBoundingClientRect(),{exclusions}):null;
    apply(upper,slots?.upper);apply(lower,slots?.lower);
  }
  const observer=new win.ResizeObserver(update);
  observer.observe(stage);observer.observe(screen);
  for(const control of controls) observer.observe(control);
  const consoleElement=stage.closest(".ccg-c64-console");
  const mutation=win.MutationObserver&&consoleElement?new win.MutationObserver(update):null;
  mutation?.observe(consoleElement,{attributes:true,attributeFilter:["class"]});
  media.addEventListener("change",update);
  update();
  return {refresh:update,dispose(){if(disposed)return;disposed=true;observer.disconnect();mutation?.disconnect();media.removeEventListener("change",update);apply(upper,null);apply(lower,null);}};
}
