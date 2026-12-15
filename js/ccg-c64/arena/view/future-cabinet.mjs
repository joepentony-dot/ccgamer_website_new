// Visual-only cabinet for exactly the two approved hosted cartridges.
// No score reader, score transport, ranked session, or new input handlers.
const profiles = Object.freeze([
  Object.freeze({ key:'aztec-challenge', title:'Aztec Challenge', sha256:'5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795' }),
  Object.freeze({ key:'paradroid', title:'Paradroid', sha256:'996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8' })
]);
export function getFutureCabinetProfile(entry) {
  return profiles.find(p => entry && entry.id === `owner-crt-more-${p.key}` &&
    entry.title === p.title && entry.format === 'crt' && entry.filename === `${p.key}.crt` &&
    entry.url === `/emulator/c64/media/cartridge-replacements/${p.key}.crt` &&
    entry.bytes === 65728 && entry.sha256 === p.sha256 && entry.approved === true) ?? null;
}
export async function verifyFutureCabinetMedia(entry, bytes, subtle=globalThis.crypto?.subtle) {
  const profile=getFutureCabinetProfile(entry);
  if (!profile || !(bytes instanceof Uint8Array) || bytes.byteLength !== entry.bytes || !subtle) return null;
  try {
    const digest=await subtle.digest('SHA-256',bytes);
    const hex=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('');
    return hex===profile.sha256 ? profile : null;
  } catch { return null; }
}
const STYLE='/resources/css/ccg-high-score-arena-future-cabinets.css?ccg_rev=20261215_cabinets_v1';
function loadStyle(doc){
  const link=doc.createElement('link'); link.rel='stylesheet'; link.href=STYLE;
  return new Promise(resolve=>{
    link.onload=()=>{link.onload=null;link.onerror=null;resolve(link);};
    link.onerror=()=>{link.remove();resolve(null);};
    doc.head.append(link);
  });
}
export async function mountFutureCabinet({entry,bytes,stage,isCurrent,subtle=globalThis.crypto?.subtle,doc=stage?.ownerDocument,load=loadStyle}) {
  if (!stage || !doc || typeof isCurrent!=='function' || !isCurrent()) return null;
  const profile=await verifyFutureCabinetMedia(entry,bytes,subtle);
  if (!profile || !isCurrent()) return null;
  const link=await load(doc);
  if (!link) return null;
  if (!isCurrent() || stage.hasAttribute('data-ccg-arena-frame')) {link.remove();return null;}
  stage.setAttribute('data-ccg-arena-frame',profile.key);
  let disposed=false;
  return Object.freeze({observe(){},dispose(){
    if(disposed)return; disposed=true;
    if(stage.getAttribute('data-ccg-arena-frame')===profile.key)stage.removeAttribute('data-ccg-arena-frame');
    link.remove();
  }});
}
