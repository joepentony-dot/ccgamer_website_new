// Exact serving-manifest qualification using production catalogue selection
// and desktop adapter. No network requests, no emulator/Supabase writes.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {findDesktopCabinet,findTurricanCabinet} from '../js/ccg-c64/artwork/desktop-cabinet.mjs';
import {parseAdditionalCrtCatalog,parsePackedCatalog,ARCHIVE_PACK_ROOT,preferSelectedCartridges,preferSierraCrossfireCrt,
  selectVerifiedExactCrtEdition,findVerifiedExactCrtEdition,catalogGameIdentity} from '../js/ccg-c64/game-catalog.js';

const checkout=fileURLToPath(new URL('../',import.meta.url));
const catalogueRoot=process.env.CCG_REHEARSAL_CATALOGUE_ROOT??checkout;
const read=(file,root=checkout)=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const cat=file=>read(file,catalogueRoot);
const serving=read('emulator/c64/desktop-cabinets.json');
const ledger=read('docs/desktop-immersive-compact-review-ledger.json');
const review=ledger.manifest;
assert.equal(serving.entries.length,448);
assert.equal(review.entries.length,448);
assert.deepEqual(serving,{version:1,entries:review.entries.map(r=>({...r,approved:true,...('compilationSlot' in r?{runtimeApproved:true}:{})}))});
const reconciled=new Map(read('docs/desktop-immersive-runtime-selection-reconciliation.json').entries.map(r=>[r.slug,r]));
const formats=new Set(['prg','d64','d71','d81','g64','tap','t64','crt']);
const regular=cat('emulator/c64/library.json').entries.filter(e=>e&&e.approved===true&&typeof e.id==='string'&&typeof e.title==='string'&&typeof e.license==='string'&&e.license.trim()&&formats.has(String(e.format||'').toLowerCase())&&((typeof e.url==='string'&&e.url.startsWith('/emulator/c64/media/'))||(typeof e.dataBase64==='string'&&e.dataBase64.length>0))).concat(parseAdditionalCrtCatalog(cat('emulator/c64/media/cartridge-replacements/active.json')));
const key=e=>`${e.title.trim().toLocaleLowerCase()}|${String(e.format).toLowerCase()}`;
const direct=new Set(regular.map(key));
const packedRaw=parsePackedCatalog(cat('emulator/c64/media/blast/catalog.json')).entries;
const packed=packedRaw.filter(e=>e.title.trim().toLocaleLowerCase()!=='bruce lee'&&!direct.has(key(e)));
const ready=cat('emulator/c64/media/prg-archive/ready.json');
const raw=fs.readFileSync(path.join(catalogueRoot,'emulator/c64/media/prg-archive/catalog.json'));
assert.equal(createHash('sha256').update(raw).digest('hex'),ready.catalogSHA256.toLowerCase());
const archiveRaw=parsePackedCatalog(JSON.parse(raw),{packRoot:ARCHIVE_PACK_ROOT});
assert.equal(archiveRaw.entries.length,ready.recordCount);
assert.equal(archiveRaw.packs.length,ready.packCount);
const listed=new Set([...regular,...packed].map(key));
const archived=archiveRaw.entries.filter(e=>e.title.trim().toLocaleLowerCase()!=='bruce lee'&&!listed.has(key(e)));
const hosted=[...regular,...packed,...archived].filter(e=>!((e.title.trim().toLocaleLowerCase()==='friday the 13th - hammer challenge ii'||(e.id==='blast-1512'&&e.title.trim().toLocaleLowerCase()==='stalag'))&&e.format.toLowerCase()==='prg'));
const visible=preferSierraCrossfireCrt(preferSelectedCartridges(hosted));
const all=[...regular,...packedRaw,...archiveRaw.entries];
export const verifiedSelections=new Map();
let passed=0;
for(const row of serving.entries){
  const pin=reconciled.get(row.slug);
  const routeId=pin?.declared.entryId??row.entryId;
  const current=selectVerifiedExactCrtEdition(visible,hosted,routeId);
  const original=hosted.find(e=>e.id===routeId);
  let selected;
  if(routeId==='owner-crt-more-starwars-1e41e83051d1'){
    const domark=findVerifiedExactCrtEdition(hosted,routeId);
    selected=domark&&current.find(e=>e===domark);
  }else selected=current.find(e=>e.id===routeId)||(original&&current.find(e=>catalogGameIdentity(e.title)===catalogGameIdentity(original.title)));
  assert.ok(selected,`missing selected catalogue entry: ${row.slug}`);
  assert.equal(selected.id,row.entryId,`selected entry changed: ${row.slug}`);
  assert.equal(selected.sha256,row.sha256,`media checksum changed: ${row.slug}`);
  assert.equal(selected.format,row.mediaFormat,`media format changed: ${row.slug}`);
  const lookup=(entry,manifest)=>row.compilationSlot===undefined?findDesktopCabinet(entry,manifest):findTurricanCabinet(entry,manifest,row.compilationSlot);
  const match=lookup(selected,serving);
  assert.equal(match?.url,`/resources/images/emulator-cabinets/${row.slug}/overlay.webp`);
  assert.equal(match.artworkSHA256,row.artworkSHA256);
  assert.equal(match.artworkBytes,row.artworkBytes);
  assert.equal(lookup({...selected,sha256:'0'.repeat(64)},serving),null);
  assert.equal(lookup(selected,review),null);
  if(row.compilationSlot!==undefined)assert.equal(findDesktopCabinet(selected,serving),null);
  if(pin)assert.equal(findDesktopCabinet(original,serving),null);
  verifiedSelections.set(row.slug,selected);
  passed++;
}
assert.equal(passed,448);
const excluded=new Set(['crossfire','dropzone','aztec-challenge','paradroid','face-off']);
assert.ok(serving.entries.every(r=>!excluded.has(r.slug)&&r.entryId!=='archive-02972'));
const face=all.find(e=>e.id==='archive-02972');
assert.ok(face&&findDesktopCabinet(face,serving)===null);
console.log('448 actual selected-catalogue serving lookups, checksum rejection, unapproved rejection and FaceOff exclusion passed');
