// Read-only readiness report. Explicit time range; no media reads or authorization.
import {readFile} from 'node:fs/promises';
import {auditMediaRights,publicFreeReadiness} from './media-rights.mjs';
const [catalogueFile,atText,throughText]=process.argv.slice(2);
if(!catalogueFile||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(atText??'')||
   !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(throughText??''))throw new Error('Usage: node audit-media-rights.mjs CATALOGUE UTC_FROM UTC_THROUGH');
const stamp=x=>{const n=Date.parse(x);if(!Number.isFinite(n)||new Date(n).toISOString()!==x)throw new Error('Invalid UTC timestamp');return n;};
const records=JSON.parse(await readFile(catalogueFile,'utf8'));
const ledger=JSON.parse(await readFile(new URL('./media-rights-ledger.json',import.meta.url),'utf8'));
console.log(JSON.stringify(publicFreeReadiness(auditMediaRights(records,ledger,{at:stamp(atText),through:stamp(throughText)})),null,2));
