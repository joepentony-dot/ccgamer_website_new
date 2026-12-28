// Mobile artwork uses the existing approved desktop manifest and exact bytes.
import {findDesktopCabinet,findTurricanCabinet,cabinetLight} from "./desktop-cabinet.mjs";
export async function digest(win, bytes) {
  return Array.from(new Uint8Array(await win.crypto.subtle.digest("SHA-256",bytes)),
    b=>b.toString(16).padStart(2,"0")).join("");
}
export async function loadMobileBezelArtwork({entry,bytes,slot=null,win,isCurrent,signal,fetcher=globalThis.fetch}) {
  const current=()=>!signal?.aborted && isCurrent?.()===true;
  if(!current() || !win?.crypto?.subtle || !(bytes instanceof Uint8Array)) return null;
  let url=null;
  try {
    if(await digest(win,bytes)!==entry?.sha256 || !current()) return null;
    const options={credentials:"same-origin",cache:"no-cache",signal};
    const response=await fetcher("/emulator/c64/desktop-cabinets.json",options);
    if(!response.ok || !current()) return null;
    const manifest=await response.json();
    const row=slot===null?findDesktopCabinet(entry,manifest):findTurricanCabinet(entry,manifest,slot);
    if(!row || !current()) return null;
    const art=await fetcher(row.url,options);
    if(!art.ok || !current()) return null;
    const raw=await art.arrayBuffer();
    if(raw.byteLength!==row.artworkBytes || await digest(win,raw)!==row.artworkSHA256 || !current()) return null;
    url=win.URL.createObjectURL(new win.Blob([raw],{type:"image/webp"}));
    const image=new win.Image();
    image.src=url;
    await image.decode();
    if(!current() || image.naturalWidth!==1600 || image.naturalHeight!==900) return null;
    const light=cabinetLight(win.document,image);
    const verifiedUrl=url;
    url=null;
    let disposed=false;
    return Object.freeze({url:verifiedUrl,light,slug:row.slug,dispose(){
      if(!disposed){disposed=true;win.URL.revokeObjectURL(verifiedUrl);}
    }});
  } catch {return null;}
  finally {if(url)win.URL.revokeObjectURL(url);}
}
