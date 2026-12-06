import assert from "node:assert/strict";
import fs from "node:fs";
import { parseMetadata, publisherIdentity, matchesCatalogueFacets } from "../js/ccg-c64/catalogue-browser.js";
import { catalogGameIdentity, parsePackedCatalog, parseAdditionalCrtCatalog, preferSelectedCartridges, preferSierraCrossfireCrt, PACK_ROOT, ARCHIVE_PACK_ROOT } from "../js/ccg-c64/game-catalog.js";
const read=p=>JSON.parse(fs.readFileSync(new URL("../"+p,import.meta.url),"utf8"));
const ledger=read("docs/ccg-c64-publisher-reconciliation-20261203.json"),metadata=parseMetadata(read("emulator/c64/catalogue-metadata.json"));
const core=read("emulator/c64/library.json").entries.filter(v=>v.approved===true);
const blast=parsePackedCatalog(read("emulator/c64/media/blast/catalog.json"),{packRoot:PACK_ROOT}).entries;
const archive=parsePackedCatalog(read("emulator/c64/media/prg-archive/catalog.json"),{packRoot:ARCHIVE_PACK_ROOT}).entries;
const extra=parseAdditionalCrtCatalog(read("emulator/c64/media/cartridge-replacements/active.json"));
const visible=preferSierraCrossfireCrt(preferSelectedCartridges([...core,...extra,...blast,...archive]));
assert.equal(ledger.rows.length,146);assert.equal(new Set(ledger.rows.map(r=>r.key)).size,146);
assert.deepEqual(ledger.counts,{identical:52,retainCurrent:75,accepted:3,quarantined:16});
for(const row of ledger.rows.filter(r=>r.decision==="add-publisher-only")){
 const matches=visible.filter(v=>catalogGameIdentity(v.title)===row.key);
 assert.equal(matches.length,1,row.key);const entry=matches[0];
 assert.equal(entry.id,row.media[0].id);assert.equal(entry.sha256,row.media[0].sha256);assert.equal(entry.format,"crt");
 const info=metadata.get(row.key);assert.deepEqual(info.publishers,row.applied[1]);assert.equal(info.year,null);
 assert.deepEqual(metadata.get(row.sourceKey).publishers,row.applied[1]);
 assert.ok(matchesCatalogueFacets(entry,{publisher:publisherIdentity(row.applied[1][0]),year:"all",letter:"all"},info));
 assert.ok(!matchesCatalogueFacets(entry,{publisher:"__unlisted__"},info));
 assert.ok(!matchesCatalogueFacets(entry,{publisher:publisherIdentity("Unrelated Publisher")},info));
}
console.log("Historical publisher research reconciliation: 146 decisions; 3 source-backed publisher filter records with current CRT identities passed.");
