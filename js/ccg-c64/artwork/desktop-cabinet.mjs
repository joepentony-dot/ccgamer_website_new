// Only verified artwork owners can mount a local score presentation.
import {TURRICAN_ENTRY,TURRICAN_SHA,TURRICAN_SLUGS,isTurricanEntry,
  isPossibleCompilationMenu,createTurricanSelectionTracker} from "./turrican-selection.mjs";
export const DESKTOP_CABINET_MEDIA = "(min-width: 960px) and (hover: hover) and (pointer: fine)";
const ARENA = new Set(["blast-0448","owner-crt-more-crossfiresierraonline-0c60e852f438",
  "owner-crt-more-dropzone","owner-crt-more-aztec-challenge","owner-crt-more-paradroid"]);
const ARENA_SLUGS = new Set(["dropzone","crossfire","paradroid","aztec-challenge"]);
const mounts = new WeakMap();
const compilationMounts = new WeakMap();
const SAFE = /^[a-z0-9][a-z0-9-]{0,100}$/;
const SHA = /^[a-f0-9]{64}$/;
const FORMATS = new Set(["prg","d64","d71","d81","g64","crt","tap","t64"]);
const MAX_ART_BYTES = 1024*1024;
function isArenaEntry(entry) {
  const title=String(entry?.title ?? "").toLowerCase().replace(/[^a-z0-9]/g,"");
  return ARENA.has(entry?.id) || ["dropzone","crossfire","paradroid","aztecchallenge"].some(name=>title.startsWith(name));
}
export function isExcludedDesktopEntry(entry) {
  return entry?.id===TURRICAN_ENTRY || isArenaEntry(entry);
}
function cabinetRow(entry,row){
  if (row?.approved !== true || !SAFE.test(row.slug || "") || !SHA.test(row.sha256 || "") ||
      row.sha256 !== entry.sha256 || row.mediaFormat !== entry.format ||
      !SHA.test(row.artworkSHA256 || "") || !Number.isSafeInteger(row.artworkBytes) ||
      row.artworkBytes < 1 || row.artworkBytes > MAX_ART_BYTES || ARENA_SLUGS.has(row.slug)) return null;
  return Object.freeze({slug:row.slug,url:"/resources/images/emulator-cabinets/"+row.slug+"/overlay.webp",
    artworkSHA256:row.artworkSHA256,artworkBytes:row.artworkBytes});
}
export function findDesktopCabinet(entry, manifest) {
  if (!entry || entry.approved !== true || isExcludedDesktopEntry(entry) ||
      !SAFE.test(entry.id || "") || !FORMATS.has(entry.format) ||
      manifest?.version !== 1 || !Array.isArray(manifest.entries)) return null;
  const matches = manifest.entries.filter(x => x?.entryId === entry.id);
  if (matches.length !== 1) return null;
  return matches[0].compilationSlot===undefined?cabinetRow(entry,matches[0]):null;
}
// Pure lookup: both approved slots must exist, with exact distinct slug and
// original CRT hash. The public ordinary mount never accepts a supplied slot.
export function findTurricanCabinet(entry,manifest,slot){
  if (!isTurricanEntry(entry) || ![1,2].includes(slot) || manifest?.version!==1 ||
      !Array.isArray(manifest.entries)) return null;
  const rows=manifest.entries.filter(x=>x?.entryId===TURRICAN_ENTRY);
  if(rows.length!==2) return null;
  const resolved=new Map();
  for(const row of rows){
    if(![1,2].includes(row.compilationSlot) || row.slug!==TURRICAN_SLUGS[row.compilationSlot] ||
       resolved.has(row.compilationSlot) || row.runtimeApproved!==true) return null;
    const safe=cabinetRow(entry,row);
    if(!safe) return null;
    resolved.set(row.compilationSlot,safe);
  }
  return resolved.get(slot)??null;
}
async function sha256(win, bytes) {
  if (!win.crypto?.subtle) throw new Error("Secure artwork hashing unavailable");
  return Array.from(new Uint8Array(await win.crypto.subtle.digest("SHA-256",bytes)),
    b=>b.toString(16).padStart(2,"0")).join("");
}
// Sample a thumbnail once, after verification. Pick a vivid hue from the
// painted wings only. Preserve a bright rim even for monochrome artwork.
export function cabinetLight(doc,image){
  try {
    const canvas=doc.createElement("canvas");
    canvas.width=40; canvas.height=22;
    const ctx=canvas.getContext("2d");
    ctx.drawImage(image,0,0,40,22);
    const pixels=ctx.getImageData(0,0,40,22).data;
    const hues=new Float32Array(24);
    for(let y=4;y<19;y++) for(let x=1;x<39;x++){
      if(x>8 && x<31) continue;
      const i=(y*40+x)*4;
      const r=pixels[i],g=pixels[i+1],b=pixels[i+2];
      const high=Math.max(r,g,b),chroma=high-Math.min(r,g,b);
      if(chroma<35 || high<68) continue;
      const hue=high===r?(g-b)/chroma:high===g?2+(b-r)/chroma:4+(r-g)/chroma;
      hues[(Math.round(hue*4)+24)%24]+=chroma;
    }
    const peak=Math.max(...hues);
    if(peak>0) return "hsl("+hues.indexOf(peak)*15+" 95% 65%)";
  } catch { /* Canvas sampling is optional. */ }
  return "#53d7ff";
}
function unmountArt(stage){if(stage)mounts.get(stage)?.dispose();}
export function unmountDesktopCabinet(stage) {
  if(stage)compilationMounts.get(stage)?.dispose();
  unmountArt(stage);
}
export async function mountDesktopCabinet(options) {
  if(isExcludedDesktopEntry(options.entry) || !options.isCurrent?.() || !options.stage ||
     !(options.doc??options.stage.ownerDocument)?.defaultView?.matchMedia?.(DESKTOP_CABINET_MEDIA)?.matches ||
     options.stage.hasAttribute("data-ccg-arena-frame"))return null;
  unmountDesktopCabinet(options.stage);
  return mountArt(options);
}
async function mountArt({entry,bytes,machine,stage,isCurrent,doc=stage?.ownerDocument,fetcher=globalThis.fetch}, slot=null) {
  const win=doc?.defaultView;
  if (!stage || !win?.matchMedia || !isCurrent?.() || isArenaEntry(entry) || (slot===null && isExcludedDesktopEntry(entry)) ||
      stage.hasAttribute("data-ccg-arena-frame")) return null;
  const media=win.matchMedia(DESKTOP_CABINET_MEDIA);
  if (!media.matches) return null; // Never request manifest, stylesheet or art on touch/mobile.
  unmountArt(stage);
  let disposed=false, link=null, row=null, applied=false, objectUrl=null, scores=null;
  const abort=new AbortController();
  const owner={dispose};
  mounts.set(stage,owner);
  function current(){
    return !disposed && mounts.get(stage)===owner && media.matches && isCurrent() &&
      !stage.hasAttribute("data-ccg-arena-frame");
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    abort.abort();
    scores?.dispose();
    media.removeEventListener("change",onChange);
    if(mounts.get(stage)===owner){
      mounts.delete(stage);
      if(applied && stage.getAttribute("data-ccg-desktop-cabinet")===row?.slug){
        stage.removeAttribute("data-ccg-desktop-cabinet");
        stage.style.removeProperty("--ccg-desktop-cabinet-art");
        stage.style.removeProperty("--cabinet-light");
      }
    }
    link?.remove();
    if(objectUrl){win.URL.revokeObjectURL(objectUrl);objectUrl=null;}
  }
  function onChange(){if(!media.matches)dispose();}
  media.addEventListener("change",onChange);
  try {
    const options={credentials:"same-origin",cache:"no-cache",signal:abort.signal};
    const response=await fetcher("/emulator/c64/desktop-cabinets.json",options);
    if (!response.ok || !current()){dispose();return null;}
    const manifest=await response.json();
    row=slot===null?findDesktopCabinet(entry,manifest):findTurricanCabinet(entry,manifest,slot);
    if (!row || !current()){dispose();return null;}
    // Bind the executed source bytes, not merely the catalogue's claimed hash.
    if (!(bytes instanceof Uint8Array) || await sha256(win,bytes)!==entry.sha256 || !current()){
      dispose();return null;
    }
    const art=await fetcher(row.url,options);
    if (!art.ok || !current()){dispose();return null;}
    const raw=await art.arrayBuffer();
    if (raw.byteLength!==row.artworkBytes || await sha256(win,raw)!==row.artworkSHA256 || !current()){
      dispose();return null;
    }
    // Use the exact verified bytes, never a second unverified image fetch.
    objectUrl=win.URL.createObjectURL(new win.Blob([raw],{type:"image/webp"}));
    const img=new win.Image();
    img.src=objectUrl;
    await img.decode();
    if (!current() || img.naturalWidth!==1600 || img.naturalHeight!==900){dispose();return null;}
    link=doc.createElement("link");
    link.rel="stylesheet";
    link.href="/resources/css/ccg-c64-desktop-cabinets.css?ccg_rev=20261229_community_arena_v1";
    link.addEventListener("load",()=>{
      if(!current()){dispose();return;}
      stage.style.setProperty("--ccg-desktop-cabinet-art",'url("'+objectUrl+'")');
      stage.style.setProperty("--cabinet-light",cabinetLight(doc,img));
      stage.setAttribute("data-ccg-desktop-cabinet",row.slug);
      applied=true;
      if(machine)void import("./cabinet-scores.mjs").then(({mountCabinetScores})=>{
        if(current())scores=mountCabinetScores({entry,slug:row.slug,machine,panels:[stage],isCurrent:current});
      }).catch(()=>{});
    },{once:true});
    link.addEventListener("error",dispose,{once:true});
    doc.head.append(link);
    return Object.freeze({dispose});
  } catch {
    // Optional artwork must never prevent normal gameplay.
    dispose();
    return null;
  }
}

// Independent, desktop-only timer. Hashes the loaded cartridge before any
// observer is created, and relies exclusively on live read-only programme
// identity. No art is mounted for the menu, loading or unlisted third title.
export async function mountTurricanCabinet({entry,bytes,stage,machine,isCurrent,doc=stage?.ownerDocument,fetcher=globalThis.fetch}){
  const win=doc?.defaultView;
  if(!stage || !isTurricanEntry(entry) || !machine?.mem?.cartridge || !isCurrent?.() ||
     !win?.matchMedia || stage.hasAttribute("data-ccg-arena-frame")) return null;
  const media=win.matchMedia(DESKTOP_CABINET_MEDIA);
  if(!media.matches) return null;
  try {
    if(!(bytes instanceof Uint8Array) || await sha256(win,bytes)!==TURRICAN_SHA ||
       !isCurrent() || !media.matches) return null;
  }catch{return null;}
  unmountDesktopCabinet(stage);
  const tracker=createTurricanSelectionTracker(machine);
  let disposed=false,timer=null,lastSlot=null;
  const owner={dispose};
  compilationMounts.set(stage,owner);
  const current=()=>!disposed && compilationMounts.get(stage)===owner && media.matches &&
    isCurrent() && tracker.current && !stage.hasAttribute("data-ccg-arena-frame");
  function dispose(){
    if(disposed)return;
    disposed=true;
    if(timer!==null)win.clearTimeout(timer);
    tracker.dispose();
    media.removeEventListener("change",onChange);
    if(compilationMounts.get(stage)===owner){
      compilationMounts.delete(stage);
      unmountArt(stage);
    }
  }
  function onChange(){if(!media.matches)dispose();}
  media.addEventListener("change",onChange);
  async function tick(){
    timer=null;
    if(!current()){dispose();return;}
    let slot;
    try{slot=await tracker.sample(bytes=>sha256(win,bytes));}
    catch{dispose();return;}
    if(!current()){dispose();return;}
    if(slot!==lastSlot){
      unmountArt(stage);
      lastSlot=slot;
      if(slot!==null){
        const epoch=tracker.epoch;
        const selected=()=>current() && tracker.slot===slot && tracker.epoch===epoch &&
          !isPossibleCompilationMenu(machine);
        void mountArt({entry,bytes,machine,stage,doc,fetcher,isCurrent:selected},slot);
      }
    }
    timer=win.setTimeout(tick,250);
  }
  void tick();
  return Object.freeze({dispose});
}
