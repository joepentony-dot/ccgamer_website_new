// Rehearse exact review bytes and media identities using production lookup
// functions, but simulate approval ONLY in memory. Never produce a serving manifest.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {findDesktopCabinet,findTurricanCabinet} from '../js/ccg-c64/artwork/desktop-cabinet.mjs';
import {parseAdditionalCrtCatalog,parsePackedCatalog,ARCHIVE_PACK_ROOT,preferSelectedCartridges,preferSierraCrossfireCrt,
  selectVerifiedExactCrtEdition,findVerifiedExactCrtEdition,catalogGameIdentity} from '../js/ccg-c64/game-catalog.js';

const root=process.env.CCG_REHEARSAL_CATALOGUE_ROOT;
const directory=process.env.CCG_REHEARSAL_DIR;
assert.ok(root&&directory,'Exact catalogue snapshot and review rehearsal required');
const read=(file)=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'));
const report=JSON.parse(fs.readFileSync(path.join(directory,'runtime-rehearsal-report.json'),'utf8'));
assert.equal(report.purpose,'unapproved-desktop-runtime-rehearsal');
assert.equal(report.productionApproved,false);
assert.equal(report.desktopOnly,true);
assert.equal(report.entries.length,448);
assert.ok(report.entries.every(r=>r.approved===false&&r.runtimeApproved===false));
assert.deepEqual(read('emulator/c64/desktop-cabinets.json'),{version:1,entries:[]});
const formats=new Set(['prg','d64','d71','d81','g64','tap','t64','crt']);
const regular=read('emulator/c64/library.json').entries.filter(e=>e&&e.approved===true&&typeof e.id==='string'&&typeof e.title==='string'&&typeof e.license==='string'&&e.license.trim()&&formats.has(String(e.format||'').toLowerCase())&&((typeof e.url==='string'&&e.url.startsWith('/emulator/c64/media/'))||(typeof e.dataBase64==='string'&&e.dataBase64.length>0))).concat(parseAdditionalCrtCatalog(read('emulator/c64/media/cartridge-replacements/active.json')));
const key=e=>`${e.title.trim().toLocaleLowerCase()}|${String(e.format).toLowerCase()}`;
const direct=new Set(regular.map(key));
const packedRaw=parsePackedCatalog(read('emulator/c64/media/blast/catalog.json')).entries;
const packed=packedRaw.filter(e=>e.title.trim().toLocaleLowerCase()!=='bruce lee'&&!direct.has(key(e)));
const ready=read('emulator/c64/media/prg-archive/ready.json');
const bytes=fs.readFileSync(path.join(root,'emulator/c64/media/prg-archive/catalog.json'));
assert.equal(createHash('sha256').update(bytes).digest('hex'),ready.catalogSHA256.toLowerCase());
const archiveRaw=parsePackedCatalog(JSON.parse(bytes),{packRoot:ARCHIVE_PACK_ROOT});
assert.equal(archiveRaw.entries.length,ready.recordCount);
assert.equal(archiveRaw.packs.length,ready.packCount);
const listed=new Set([...regular,...packed].map(key));
const archived=archiveRaw.entries.filter(e=>e.title.trim().toLocaleLowerCase()!=='bruce lee'&&!listed.has(key(e)));
const hosted=[...regular,...packed,...archived].filter(e=>!((e.title.trim().toLocaleLowerCase()==='friday the 13th - hammer challenge ii'||(e.id==='blast-1512'&&e.title.trim().toLocaleLowerCase()==='stalag'))&&e.format.toLowerCase()==='prg'));
const visible=preferSierraCrossfireCrt(preferSelectedCartridges(hosted));
const all=[...regular,...packedRaw,...archiveRaw.entries];
const unapproved={version:1,entries:report.entries.map(r=>{
  const item={slug:r.slug,entryId:r.entryId,sha256:r.sha256,mediaFormat:r.mediaFormat,artworkSHA256:r.artworkSHA256,artworkBytes:r.artworkBytes,approved:false};
  if(r.compilationSlot!==null)Object.assign(item,{compilationSlot:r.compilationSlot,runtimeApproved:false});
  return item;
})};
// Approval is hypothetical and confined to this process. The persisted report
// has no approved rows, and a new real approval/merge remains necessary.
const fixture={version:1,entries:unapproved.entries.map(r=>({...r,approved:true,...(r.compilationSlot!==undefined?{runtimeApproved:true}:{})}))};
const reconciliation=JSON.parse(fs.readFileSync(new URL('../docs/desktop-immersive-runtime-selection-reconciliation.json',import.meta.url),'utf8'));
assert.equal(reconciliation.purpose,'unapproved-runtime-selection-reconciliation');
assert.equal(reconciliation.productionApproved,false);
assert.equal(reconciliation.entries.length,3);
const reconciled=new Map(reconciliation.entries.map(r=>[r.slug,r]));
assert.equal(reconciled.size,3);
const seenReconciled=new Set();
const selectedUnapproved={version:1,entries:unapproved.entries.map(item=>{
  const pin=reconciled.get(item.slug);
  if(!pin)return item;
  assert.equal(pin.productionApproved,false);
  assert.equal(pin.runtimeApproved,false);
  assert.equal(item.compilationSlot,undefined);
  assert.deepEqual(pin.declared,{entryId:item.entryId,sha256:item.sha256,mediaFormat:item.mediaFormat});
  const {entryId,sha256,mediaFormat,bytes,url,title}=pin.selected;
  const entry=hosted.find(e=>e.id===entryId&&e.sha256===sha256&&e.format===mediaFormat);
  assert.ok(entry&&entry.approved&&entry.url===url&&entry.title===title, 'actual selected media pin changed');
  assert.ok(Number.isSafeInteger(bytes)&&bytes>0);
  assert.ok(pin.nativeEvidence.frames.some(f=>f.label===pin.nativeEvidence.verifiedFrame&&/^[0-9a-f]{64}$/.test(f.sha256)));
  return {...item,entryId,sha256,mediaFormat};
})};
const selectedFixture={version:1,entries:selectedUnapproved.entries.map(r=>({...r,approved:true,...(r.compilationSlot!==undefined?{runtimeApproved:true}:{})}))};
assert.equal(new Set(selectedFixture.entries.map(r=>r.entryId+'|'+(r.compilationSlot??''))).size,448);
const compactDir=process.env.CCG_COMPACT_REVIEW_DIR;
let compactFixture,compactUnapproved,compactBySlug;
if(compactDir){
  const compact=JSON.parse(fs.readFileSync(path.join(compactDir,'candidate-report.json'),'utf8'));
  compactUnapproved=JSON.parse(fs.readFileSync(path.join(compactDir,'serving-manifest-review.json'),'utf8'));
  assert.equal(compact.purpose,'compact-serving-copy-review-only');
  assert.equal(compact.productionApproved,false);
  assert.equal(compact.ownerVisualApproval,false);
  assert.equal(compact.sourceDesignsApproved,true);
  assert.equal(compact.entries.length,448);
  assert.equal(compactUnapproved.entries.length,448);
  assert.equal(compact.compactBytes,compact.entries.reduce((n,r)=>n+r.bytes,0));
  assert.ok(compact.compactBytes<=29_500_000);
  assert.deepEqual(compact.excluded,['face-off']);
  compactBySlug=new Map(compact.entries.map(r=>[r.slug,r]));
  assert.equal(compactBySlug.size,448);
  compactFixture={version:1,entries:compactUnapproved.entries.map(r=>{
    const c=compactBySlug.get(r.slug);
    const original=selectedUnapproved.entries.find(e=>e.slug===r.slug);
    assert.ok(c&&original&&r.approved===false&&c.approved===false&&c.runtimeApproved===false);
    assert.equal(c.originalSHA256,original.artworkSHA256);
    assert.equal(c.originalBytes,original.artworkBytes);
    assert.equal(c.candidate,`images/${c.slug}/overlay.webp`);
    const file=path.join(compactDir,c.candidate);
    assert.ok(fs.lstatSync(file).isFile());
    const raw=fs.readFileSync(file);
    assert.equal(createHash('sha256').update(raw).digest('hex'),c.candidateSHA256);
    assert.equal(raw.length,c.bytes);
    assert.ok(c.bytes<=128*1024);
    assert.deepEqual(r,{...original,artworkSHA256:c.candidateSHA256,artworkBytes:c.bytes});
    return {...r,approved:true,...(r.compilationSlot!==undefined?{runtimeApproved:true}:{})};
  })};
}
let compactLookup=0;
const blocked=[];
let exactLookup=0,selectedLookup=0;
for(const row of report.entries){
  const exact=all.filter(e=>e.id===row.entryId&&e.sha256===row.sha256&&e.format===row.mediaFormat);
  assert.ok(exact.length>0,`missing exact parsed media: ${row.slug}`);
  const entry=exact[0];
  assert.equal(entry.approved,true);
  const lookup=(e,m)=>row.compilationSlot===null?findDesktopCabinet(e,m):findTurricanCabinet(e,m,row.compilationSlot);
  assert.equal(lookup(entry,unapproved),null,`unapproved art available: ${row.slug}`);
  const expected=`/resources/images/emulator-cabinets/${row.slug}/overlay.webp`;
  const matched=lookup(entry,fixture);
  assert.equal(matched?.url,expected,`exact runtime lookup: ${row.slug}`);
  assert.equal(matched.artworkSHA256,row.artworkSHA256);
  assert.equal(matched.artworkBytes,row.artworkBytes);
  assert.equal(lookup({...entry,sha256:'f'.repeat(64)},fixture),null);
  if(row.compilationSlot!==null)assert.equal(findDesktopCabinet(entry,fixture),null);
  exactLookup++;
  const current=selectVerifiedExactCrtEdition(visible,hosted,row.entryId);
  const original=hosted.find(e=>e.id===row.entryId);
  let selected;
  if(row.entryId==='owner-crt-more-starwars-1e41e83051d1'){
    const domark=findVerifiedExactCrtEdition(hosted,row.entryId);
    selected=domark&&current.find(e=>e===domark);
  }else{
    selected=current.find(e=>e.id===row.entryId)||(original&&current.find(e=>catalogGameIdentity(e.title)===catalogGameIdentity(original.title)));
  }
  if(!selected||lookup(selected,selectedFixture)?.url!==expected){
    blocked.push({slug:row.slug,expectedId:row.entryId,selectedId:selected?.id??null,selectedTitle:selected?.title??null,reason:'actual catalogue selection differs from reviewed cabinet identity'});
    continue;
  }
  assert.equal(lookup(selected,selectedUnapproved),null);
  assert.equal(lookup({...selected,sha256:'0'.repeat(64)},selectedFixture),null);
  const pin=reconciled.get(row.slug);
  if(pin){
    assert.equal(selected.id,pin.selected.entryId);
    assert.equal(selected.sha256,pin.selected.sha256);
    seenReconciled.add(row.slug);
    assert.equal(lookup(entry,selectedFixture),null);
  }
  if(compactFixture){
    const got=lookup(selected,compactFixture);
    const compact=compactBySlug.get(row.slug);
    assert.equal(got?.url,expected);
    assert.equal(got.artworkSHA256,compact.candidateSHA256);
    assert.equal(got.artworkBytes,compact.bytes);
    assert.equal(lookup(selected,compactUnapproved),null);
    assert.equal(lookup({...selected,sha256:'0'.repeat(64)},compactFixture),null);
    compactLookup++;
  }
  selectedLookup++;
}
assert.equal(fixture.entries.length,448);
assert.equal(exactLookup,448);
assert.equal(seenReconciled.size,reconciled.size);
assert.ok(!fixture.entries.some(r=>report.blockedSlugs.includes(r.slug)));
const face=all.find(e=>e.id==='archive-02972');
assert.ok(face);
assert.equal(findDesktopCabinet(face,fixture),null);
for(const entry of all.filter(e=>['blast-0448','owner-crt-more-crossfiresierraonline-0c60e852f438','owner-crt-more-dropzone','owner-crt-more-aztec-challenge','owner-crt-more-paradroid'].includes(e.id))){
  assert.equal(findDesktopCabinet(entry,fixture),null);
}
const results={productionApproved:false,exactLookup,selectedLookup,blocked,unapprovedLookupRejected:448,selectedUnapprovedLookupRejected:selectedLookup,compactLookup,compactUnapprovedLookupRejected:compactLookup,reconciledTitles:[...seenReconciled],faceOffExcluded:true,
  note:'Actual catalogue parsers and normal view selection, lookup only; not real gameplay or production activation.'};
fs.writeFileSync(path.join(directory,'lookup-evidence.json'),JSON.stringify(results,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(results,null,2));
if(process.env.CCG_REHEARSAL_REQUIRE_ALL==='1'){
  assert.equal(blocked.length,0,'unresolved catalogue selection mismatch');
  if(compactFixture)assert.equal(compactLookup,448);
}
