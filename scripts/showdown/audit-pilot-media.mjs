// Read-only CLI: no downloads, no approval or changes to the rights ledger.
import {readFile} from 'node:fs/promises';
import {buildPilotMediaReview} from './pilot-media-review.mjs';
const [file,from,to,proposalFile]=process.argv.slice(2);
if(!file||!from||!to)throw new Error('Usage: audit-pilot-media.mjs CATALOGUE UTC_FROM UTC_THROUGH [proposal.json]');
const stamp=s=>{const n=Date.parse(s);if(!Number.isSafeInteger(n)||n<0||new Date(n).toISOString()!==s)throw new Error('Use exact ISO UTC timestamps');return n;};
const read=async p=>JSON.parse(await readFile(p,'utf8'));
const [catalogue,ledger,proposal]=await Promise.all([read(file),read(new URL('./media-rights-ledger.json',import.meta.url)),read(proposalFile??new URL('./pilot-candidate.json',import.meta.url))]);
console.log(JSON.stringify(buildPilotMediaReview({catalogue,ledger,proposal,at:stamp(from),through:stamp(to)}),null,2));
