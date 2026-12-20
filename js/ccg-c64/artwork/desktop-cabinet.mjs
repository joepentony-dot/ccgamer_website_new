// Isolated, artwork-only adapter. No emulator RAM, scores, inputs or frame hooks.
export const DESKTOP_CABINET_MEDIA = "(min-width: 960px) and (hover: hover) and (pointer: fine)";
const ARENA = new Set(["blast-0448","owner-crt-more-crossfiresierraonline-0c60e852f438",
  "owner-crt-more-dropzone","owner-crt-more-aztec-challenge","owner-crt-more-paradroid"]);
// A verified selection is still not a qualified gameplay/runtime identity.
const UNQUALIFIED_COMPILATIONS = new Set(["turrican-trilogy"]);
const ARENA_SLUGS = new Set(["dropzone","crossfire","paradroid","aztec-challenge"]);
const mounts = new WeakMap();
const SAFE = /^[a-z0-9][a-z0-9-]{0,100}$/;
const SHA = /^[a-f0-9]{64}$/;
const FORMATS = new Set(["prg","d64","d71","d81","g64","crt","tap","t64"]);
const MAX_ART_BYTES = 1024*1024;
export function isExcludedDesktopEntry(entry) {
  const title=String(entry?.title ?? "").toLowerCase().replace(/[^a-z0-9]/g,"");
  return UNQUALIFIED_COMPILATIONS.has(entry?.id) || ARENA.has(entry?.id) || ["dropzone","crossfire","paradroid","aztecchallenge"].some(name=>title.startsWith(name));
}
export function findDesktopCabinet(entry, manifest) {
  if (!entry || entry.approved !== true || isExcludedDesktopEntry(entry) ||
      !SAFE.test(entry.id || "") || !FORMATS.has(entry.format) ||
      manifest?.version !== 1 || !Array.isArray(manifest.entries)) return null;
  const matches = manifest.entries.filter(x => x?.entryId === entry.id);
  if (matches.length !== 1) return null;
  const row = matches[0];
  if (row.approved !== true || !SAFE.test(row.slug || "") || !SHA.test(row.sha256 || "") ||
      row.sha256 !== entry.sha256 || row.mediaFormat !== entry.format ||
      !SHA.test(row.artworkSHA256 || "") || !Number.isSafeInteger(row.artworkBytes) ||
      row.artworkBytes < 1 || row.artworkBytes > MAX_ART_BYTES || ARENA_SLUGS.has(row.slug)) return null;
  return Object.freeze({slug:row.slug,url:"/resources/images/emulator-cabinets/"+row.slug+"/overlay.webp",
    artworkSHA256:row.artworkSHA256,artworkBytes:row.artworkBytes});
}
async function sha256(win, bytes) {
  if (!win.crypto?.subtle) throw new Error("Secure artwork hashing unavailable");
  return Array.from(new Uint8Array(await win.crypto.subtle.digest("SHA-256",bytes)),
    b=>b.toString(16).padStart(2,"0")).join("");
}
export function unmountDesktopCabinet(stage) {
  if (stage) mounts.get(stage)?.dispose();
}
export async function mountDesktopCabinet({entry,bytes,stage,isCurrent,doc=stage?.ownerDocument,fetcher=globalThis.fetch}) {
  const win=doc?.defaultView;
  if (!stage || !win?.matchMedia || !isCurrent?.() || isExcludedDesktopEntry(entry) ||
      stage.hasAttribute("data-ccg-arena-frame")) return null;
  const media=win.matchMedia(DESKTOP_CABINET_MEDIA);
  if (!media.matches) return null; // Never request manifest, stylesheet or art on touch/mobile.
  unmountDesktopCabinet(stage);
  let disposed=false, link=null, row=null, applied=false, objectUrl=null;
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
    media.removeEventListener("change",onChange);
    if(mounts.get(stage)===owner){
      mounts.delete(stage);
      if(applied && stage.getAttribute("data-ccg-desktop-cabinet")===row?.slug){
        stage.removeAttribute("data-ccg-desktop-cabinet");
        stage.style.removeProperty("--ccg-desktop-cabinet-art");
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
    row=findDesktopCabinet(entry,await response.json());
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
    link.href="/resources/css/ccg-c64-desktop-cabinets.css";
    link.addEventListener("load",()=>{
      if(!current()){dispose();return;}
      stage.style.setProperty("--ccg-desktop-cabinet-art",'url("'+objectUrl+'")');
      stage.setAttribute("data-ccg-desktop-cabinet",row.slug);
      applied=true;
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
