#!/usr/bin/env node
// Read-only audit. Never rewrites media, aliases, activation markers or catalogue.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {fileURLToPath} from "node:url";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const bytes=p=>fs.readFileSync(path.join(root,p));
const json=p=>JSON.parse(bytes(p));
const sha=b=>crypto.createHash("sha256").update(b).digest("hex");
function verifyMetadata(ledger,library,catalogs,aliases,check) {
  check(ledger.version===1 && ledger.rows.length===202,"historical ledger size");
  const unique = xs => new Map(xs.map(x=>[x[0],x]));
  const sourceMaps={blast:unique(catalogs.blast.games),archive:unique(catalogs.archive.games)};
  const targetMap=new Map(library.entries.map(x=>[x.id,x]));
  check(targetMap.size===library.entries.length,"duplicate direct IDs");
  for(const scope of ["blast","archive"]) check(sourceMaps[scope].size===catalogs[scope].games.length,"duplicate source IDs "+scope);
  const seen=new Set(), targets=new Set(), counts={blast:0,archive:0};
  for(const row of ledger.rows) {
    const {scope,source,target}=row;
    check(scope==="blast"||scope==="archive","unexpected source scope");
    check(Array.isArray(source)&&source.length===7&&source[2]==="prg"&&/^[a-f0-9]{64}$/.test(source[6]),"invalid source tuple");
    const id=source[0];
    check(!seen.has(scope+":"+id),"duplicate selected source");
    seen.add(scope+":"+id); counts[scope]++; targets.add(target.id);
    check(row.disposition==="retain"&&row.gameplayEvidenceAccepted===false,"no retirement or gameplay inference permitted");
    check(JSON.stringify(sourceMaps[scope].get(id))===JSON.stringify(source),"missing/changed original "+id);
    check(!Object.hasOwn(aliases[scope].mappings,id),"selected source unexpectedly redirected "+id);
    const t=targetMap.get(target.id);
    check(t&&t.format==="crt"&&t.approved===true&&t.preferOverOtherFormats===true,"target not approved "+target.id);
    for(const k of ["id","title","url","bytes","sha256"]) check(t[k]===target[k],"changed target "+target.id+" "+k);
    check(/^\/emulator\/c64\/media\/(?:[a-z0-9.-]+\.crt|cartridge-replacements\/[a-z0-9-]+\.crt)$/.test(target.url)&&/^[a-f0-9]{64}$/.test(target.sha256),"unsafe target path/hash");
    if(source[1]==="Avenger") check(row.reason==="distinct-title-collision","Avenger must remain quarantined");
  }
  check(counts.blast===69&&counts.archive===133&&targets.size===136,"historical scope mismatch");
  for(const id of ["blast-0135","archive-00706"]) check(ledger.rows.some(r=>r.source[0]===id&&r.reason==="distinct-title-collision"),"missing Avenger quarantine "+id);
  return {retained:seen.size,targets:targets.size,counts};
}
const ledger=json("docs/ccg-crt-review/direct-crt-202-retention-20261203.json");
const library=json("emulator/c64/library.json");
const dirs={blast:"emulator/c64/media/blast",archive:"emulator/c64/media/prg-archive"};
const catalogs=Object.fromEntries(Object.entries(dirs).map(([s,d])=>[s,json(d+"/catalog.json")]));
const aliases=Object.fromEntries(Object.entries(dirs).map(([s,d])=>[s,json(d+"/retired-ids.json")]));
const report=verifyMetadata(ledger,library,catalogs,aliases,assert.ok);
const ready=json(dirs.archive+"/ready.json");
assert.equal(ready.recordCount,catalogs.archive.games.length);
assert.equal(ready.packCount,catalogs.archive.packs.length);
assert.equal(ready.catalogSHA256,sha(bytes(dirs.archive+"/catalog.json")));
let packCount=0, sliceCount=0;
for(const [scope,dir] of Object.entries(dirs)){
 const cat=catalogs[scope];
 assert.equal(cat.recordCount,cat.games.length);
 const selected=ledger.rows.filter(r=>r.scope===scope);
 for(const [i,p] of cat.packs.entries()){
  assert.match(p.file,/^pack-[0-9]{2}\.bin$/);
  const pack=bytes(dir+"/"+p.file);
  assert.equal(pack.length,p.bytes);assert.equal(sha(pack),p.sha256);packCount++;
  for(const r of selected.filter(r=>r.source[3]===i)){
   const [, , , , offset,size,digest]=r.source;
   assert(Number.isSafeInteger(offset)&&Number.isSafeInteger(size)&&offset>=0&&size>0&&offset+size<=pack.length);
   assert.equal(sha(pack.subarray(offset,offset+size)),digest,r.source[0]);sliceCount++;
  }
 }
}
assert.equal(sliceCount,202);
const uniqueTargets=new Map(ledger.rows.map(r=>[r.target.id,r.target]));
for(const t of uniqueTargets.values()){
 const crt=bytes(t.url.slice(1));assert.equal(crt.length,t.bytes);assert.equal(sha(crt),t.sha256);
 assert.equal(crt.subarray(0,13).toString("ascii"),"C64 CARTRIDGE");
}
console.log(JSON.stringify({...report,packCount,sliceCount,certifiedGameplay:0,retirements:0}));
