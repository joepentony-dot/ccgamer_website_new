// Isolated, artwork-only adapter. No emulator RAM, scores, inputs or frame hooks.
export const DESKTOP_CABINET_MEDIA = "(min-width: 960px) and (hover: hover) and (pointer: fine)";
const ARENA = new Set(["owner-crt-more-dropzone","owner-crt-more-aztec-challenge","owner-crt-more-paradroid"]);
const mounts = new WeakMap();
const SAFE = /^[a-z0-9][a-z0-9-]{0,100}$/;
export function findDesktopCabinet(entry, manifest) {
  if (!entry || ARENA.has(entry.id) || /cross\s*fire/i.test(entry.title || "") ||
      !SAFE.test(entry.id || "") || manifest?.version !== 1 || !Array.isArray(manifest.entries)) return null;
  const matches = manifest.entries.filter(x => x?.entryId === entry.id);
  if (matches.length !== 1) return null;
  const row = matches[0];
  if (row.approved !== true || !SAFE.test(row.slug || "") || !/^[a-f0-9]{64}$/.test(row.sha256 || "") ||
      row.sha256 !== entry.sha256 || ["dropzone","crossfire","paradroid","aztec-challenge"].includes(row.slug)) return null;
  return Object.freeze({slug:row.slug, url:"/resources/images/emulator-cabinets/"+row.slug+"/overlay.webp"});
}
export async function mountDesktopCabinet({entry,stage,isCurrent,doc=stage?.ownerDocument,fetcher=globalThis.fetch}) {
  const win=doc?.defaultView;
  if (!stage || !win?.matchMedia || !isCurrent?.() || stage.hasAttribute("data-ccg-arena-frame")) return null;
  const media=win.matchMedia(DESKTOP_CABINET_MEDIA);
  if (!media.matches) return null; // Never request manifest, stylesheet or art on touch/mobile.
  mounts.get(stage)?.dispose();
  let disposed=false, link=null, row=null, applied=false;
  const owner={dispose};
  mounts.set(stage,owner);
  function current(){
    return !disposed && mounts.get(stage)===owner && media.matches && isCurrent() &&
      !stage.hasAttribute("data-ccg-arena-frame");
  }
  function dispose(){
    if(disposed)return;
    disposed=true;
    media.removeEventListener("change",onChange);
    if(mounts.get(stage)===owner){
      mounts.delete(stage);
      if(applied && stage.getAttribute("data-ccg-desktop-cabinet")===row?.slug){
        stage.removeAttribute("data-ccg-desktop-cabinet");
        stage.style.removeProperty("--ccg-desktop-cabinet-art");
      }
    }
    link?.remove();
  }
  function onChange(){if(!media.matches)dispose();}
  media.addEventListener("change",onChange);
  try {
    const response=await fetcher("/emulator/c64/desktop-cabinets.json",{credentials:"same-origin"});
    if (!response.ok || !current()){dispose();return null;}
    row=findDesktopCabinet(entry,await response.json());
    if (!row || !current()){dispose();return null;}
    const img=new win.Image();
    img.src=row.url;
    await img.decode();
    if (!current()){dispose();return null;}
    link=doc.createElement("link");
    link.rel="stylesheet";
    link.href="/resources/css/ccg-c64-desktop-cabinets.css";
    link.addEventListener("load",()=>{
      if(!current()){dispose();return;}
      stage.style.setProperty("--ccg-desktop-cabinet-art",'url("'+row.url+'")');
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
