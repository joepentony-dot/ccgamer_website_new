// Keep the existing playfield, zoom and controls as the sole layout owners.
import {observeMobileBezel} from "./mobile-bezel-observer.mjs";
import {loadMobileBezelArtwork,digest} from "./mobile-bezel-artwork.mjs";
import {createMobileBezelScoreSink} from "./mobile-bezel-score-view.mjs";
import {isTurricanEntry,createTurricanSelectionTracker,isPossibleCompilationMenu} from "./turrican-selection.mjs";

// These keys are assigned by the Arena controllers only after media verification.
const frames = new Map([
  ["crossfire",["crossfire-original-frame.webp","#ff983b"]],
  ["dropzone",["dropzone/overlay.webp","#52caff"]],
  ["aztec-challenge",["aztec-challenge/overlay.webp","#ffc655"]],
  ["paradroid",["paradroid/overlay.webp","#36dfff"]]
]);

export function mountMobileCabinet({stage,screen,controls,current}){
  const doc=stage.ownerDocument, win=doc.defaultView;
  if(!win.ResizeObserver || !win.MutationObserver || !win.matchMedia) return null;
  const cabinet=stage.closest(".ccg-c64-console");
  const panels=["upper","lower"].map(position=>{
    const panel=doc.createElement("div");
    panel.className="ccg-c64-mobile-bezel-panel";
    panel.dataset.mobileBezelPosition=position;
    panel.hidden=true;
    panel.setAttribute("aria-hidden","true");
    const centre=doc.createElement("span");
    centre.className="ccg-bezel-centre";
    panel.append(centre);
    stage.append(panel);
    return panel;
  });
  const [upper,lower]=panels;
  let visible=false,disposed=false,selection=null,request=null,art=null,frame=null;
  let tracker=null,timer=null,slot=null,scores=null,libraryScores=null;
  function clear(){
    request?.abort();
    request=null;
    libraryScores?.dispose();
    libraryScores=null;
    scores?.dispose();
    scores=null;
    frame=null;
    for(const panel of panels){
      delete panel.dataset.cabinet;
      panel.style.removeProperty("--bezel-art");
      panel.style.removeProperty("--cabinet-light");
    }
    art?.dispose();
    art=null;
  }
  function paint(key,url,light){
    for(const panel of panels){
      panel.style.setProperty("--bezel-art",'url("'+url+'")');
      panel.style.setProperty("--cabinet-light",light);
      panel.dataset.cabinet=key;
    }
  }
  function publish(){
    if(!scores) return;
    const board=stage.querySelector(":scope > :is(.ccg-arena-cabinet-board,.ccg-future-local-board)");
    const model=board?.ccgPublicBoard;
    const entry=cabinet.querySelector("[data-ccg-arena-entry]");
    const game=entry?.getAttribute("data-ccg-arena-entry")?.toLowerCase().replaceAll(" ","-");
    const best=game===frame ? entry.ccgPersonalBest : null;
    scores.publish({model,privateBoard:!model,personal:{best}});
  }
  function refresh(){
    if(disposed) return;
    const key=stage.getAttribute("data-ccg-arena-frame");
    // Keep verified bytes through a rotation or keyboard opening. The layout
    // owner hides both panels and a media change always clears the old URL.
    if(!visible){
      if(frame || key || !selection || !current(selection)) clear();
      return;
    }
    if(key){
      if(frame===key) return;
      clear();
      if(!frames.has(key)) return;
      frame=key;
      const [path,light]=frames.get(key);
      paint(key,"/resources/images/high-score-arena/"+path,light);
      scores=createMobileBezelScoreSink({getPanels:()=>panels,
        isCurrent:()=>!disposed && visible && frame===key && stage.getAttribute("data-ccg-arena-frame")===key});
      publish();
      return;
    }
    if(frame) clear();
    if(!selection || !current(selection) || (isTurricanEntry(selection.entry) && !slot)){clear();return;}
    if(art || request) return;
    const owner=selection, controller=new AbortController();
    const active=()=>!disposed && request===controller && current(owner) &&
      !stage.hasAttribute("data-ccg-arena-frame") &&
      (!tracker || (tracker.current && tracker.slot===slot && !isPossibleCompilationMenu(owner.machine)));
    request=controller;
    void loadMobileBezelArtwork({...owner,slot,win,isCurrent:active,signal:controller.signal})
      .then(result=>{
        if(!active()){result?.dispose();return;}
        if(result){
          art=result;paint("library",art.url,art.light);
          // Rotation hides the slots without retiring their verified media.
          // Keep the same score owner until the artwork itself is cleared.
          const live=()=>!disposed && selection===owner && art===result &&
            current(owner) && !stage.hasAttribute("data-ccg-arena-frame");
          if(owner.machine)void import("./cabinet-scores.mjs").then(({mountCabinetScores})=>{
            if(live())libraryScores=mountCabinetScores({entry:owner.entry,slug:art.slug,machine:owner.machine,panels,isCurrent:live});
          }).catch(()=>{});
        }
      }).finally(()=>{if(request===controller) request=null;});
  }
  // Retain verified compilation identity across rotation. Observe only the
  // original cartridge, never infer a title from a tap or the menu selection.
  function stopTracking(){
    if(timer!==null) win.clearTimeout(timer);
    timer=null;
    tracker?.dispose();
    tracker=null;
    slot=null;
  }
  async function track(owner){
    try {
      if(await digest(win,owner.bytes)!==owner.entry.sha256 || disposed ||
         selection!==owner || !current(owner)) return;
      const active=tracker=createTurricanSelectionTracker(owner.machine);
      async function sample(){
        if(active!==tracker) return;
        if(!active.current || !current(owner)){stopTracking();clear();return;}
        let next;
        try{next=await active.sample(bytes=>digest(win,bytes));}
        catch{if(active===tracker){stopTracking();clear();}return;}
        if(active!==tracker) return;
        if(next!==slot){clear();slot=next;refresh();}
        timer=win.setTimeout(sample,250);
      }
      void sample();
    } catch { /* No verified compilation, no artwork. */ }
  }
  function select(next){
    if(disposed) return;
    stopTracking();
    clear();
    selection=next;
    if(isTurricanEntry(next?.entry)) void track(next);
    else refresh();
  }
  const layout=observeMobileBezel({stage,screen,controls,upper,lower,win,onSlots:available=>{
    visible=available;
    refresh();
  }});
  const children=new win.MutationObserver(publish);
  children.observe(stage,{childList:true});
  children.observe(cabinet,{childList:true});
  stage.addEventListener("ccg-board-paint",publish);
  return {select,dispose(){
    disposed=true;
    stage.removeEventListener("ccg-board-paint",publish);
    children.disconnect();
    layout?.dispose();
    stopTracking();
    clear();
    for(const panel of panels)panel.remove();
  }};
}
