import {mobileBezelSlots} from "./mobile-bezel-geometry.mjs";
// Optional presentation only. Caller supplies already verified artwork and identity.
export function observeMobileBezel({stage,screen,upper,lower,win=stage?.ownerDocument?.defaultView}){
  if(!stage || !screen || !upper || !lower || !win?.ResizeObserver || !win.matchMedia) return null;
  const media=win.matchMedia("(pointer: coarse) and (orientation: portrait)");
  let disposed=false;
  function apply(panel,slot){
    panel.hidden=!slot;
    if(slot) for(const key of ["left","top","width","height"]) panel.style[key]=slot[key]+"px";
  }
  function update(){
    if(disposed)return;
    const active=media.matches && stage.closest(".ccg-c64-console.is-mobile-playing.is-mobile-zoomed");
    const slots=active?mobileBezelSlots(stage.getBoundingClientRect(),screen.getBoundingClientRect()):null;
    apply(upper,slots?.upper);apply(lower,slots?.lower);
  }
  const observer=new win.ResizeObserver(update);
  observer.observe(stage);observer.observe(screen);
  const consoleElement=stage.closest(".ccg-c64-console");
  const mutation=win.MutationObserver&&consoleElement?new win.MutationObserver(update):null;
  mutation?.observe(consoleElement,{attributes:true,attributeFilter:["class"]});
  media.addEventListener("change",update);
  update();
  return {dispose(){if(disposed)return;disposed=true;observer.disconnect();mutation?.disconnect();media.removeEventListener("change",update);apply(upper,null);apply(lower,null);}};
}
