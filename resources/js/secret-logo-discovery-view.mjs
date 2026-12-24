import {secretLogoOpportunity,secretLogoDiscoveryAllowed} from "./secret-logo-discovery-policy.mjs";
import {createSecretLogoStorage} from "./secret-logo-discovery-storage.mjs";
const mounted=new WeakSet();
// Caller supplies an award authority; local discovery is not an account award.
export function mountSecretLogoDiscovery({doc=document,onDiscovery}={}){
 const win=doc.defaultView,logo=doc.querySelector(".ccg-brand__logo");
 if(!win||!logo||!doc.body||mounted.has(doc)||typeof onDiscovery!=="function")return null;
 mounted.add(doc);
 let store;try{store=createSecretLogoStorage(win.localStorage);}catch{return null;}
 const state=store.recordVisit();if(!state)return null;
 const now=Date.now();
 if(!secretLogoOpportunity({...state,now,random:Math.random(),reducedMotion:win.matchMedia("(prefers-reduced-motion: reduce)").matches}))return null;
 const rect=logo.getBoundingClientRect();
 if(rect.width<44||rect.height<44||rect.bottom+48>win.innerHeight||rect.left<0||rect.left+44>win.innerWidth)return null;
 const css="/resources/css/secret-logo-discovery.css";
 const link=doc.createElement("link");link.rel="stylesheet";link.href=css;
 let target=null,timer=null,disposed=false,claiming=false;
 function dispose(){if(disposed)return;disposed=true;if(timer!==null)win.clearTimeout(timer);target?.remove();link.remove();win.removeEventListener("resize",dispose);win.removeEventListener("scroll",dispose,true);win.removeEventListener("pagehide",dispose);}
 link.addEventListener("error",dispose,{once:true});
 link.addEventListener("load",()=>{
  if(disposed||doc.hidden||!store.recordAppearance(now)){dispose();return;}
  target=doc.createElement("button");target.type="button";target.className="ccg-secret-logo-target";target.setAttribute("aria-label","Logo");
  target.style.left=rect.left+"px";target.style.top=(rect.bottom+4)+"px";
  const img=doc.createElement("img");img.src=logo.currentSrc||logo.src;img.alt="";target.append(img);
  target.addEventListener("click",async event=>{
   if(claiming)return;
   if(!secretLogoDiscoveryAllowed({visible:!disposed&&!doc.hidden,explicitActivation:event.isTrusted,discovered:store.read()?.discovered}))return;
   claiming=true;target.disabled=true;
   try{
    const confirmed=await onDiscovery();
    if(confirmed===true){store.recordDiscovery();dispose();}
   }catch{ /* Failed award remains eligible on a later visit. */ }
   finally{claiming=false;if(!disposed)target.disabled=false;}
  });
  doc.body.append(target);timer=win.setTimeout(dispose,12000);
 },{once:true});
 win.addEventListener("resize",dispose);win.addEventListener("scroll",dispose,true);win.addEventListener("pagehide",dispose);
 doc.head.append(link);return {dispose};
}
