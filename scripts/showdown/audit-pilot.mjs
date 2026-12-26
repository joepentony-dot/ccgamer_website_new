// CLI: node scripts/showdown/audit-pilot.mjs games/games.json UTC_FROM UTC_THROUGH [proposal.json]
import {readFile} from 'node:fs/promises';
import {inspectPilot} from './pilot-readiness.mjs';
const [file,from,to,proposalFile]=process.argv.slice(2);
const stamp=s=>{const n=Date.parse(s);if(!Number.isSafeInteger(n)||n<0||new Date(n).toISOString()!==s)throw new Error('Use exact ISO UTC timestamps');return n;};
if(!file||!from||!to)throw new Error('Usage: audit-pilot.mjs CATALOGUE UTC_FROM UTC_THROUGH [PROPOSAL]');
const read=async path=>JSON.parse(await readFile(path,'utf8'));
const [catalogue,ledger,proposal]=await Promise.all([read(file),read(new URL('./media-rights-ledger.json',import.meta.url)),read(proposalFile??new URL('./pilot-candidate.json',import.meta.url))]);
console.log(JSON.stringify(inspectPilot({catalogue,ledger,proposal,at:stamp(from),through:stamp(to)}),null,2));
