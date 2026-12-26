// CLI for an owner-provided authorised local MP4, AFTER a real grant has been reviewed.
// No downloads, account/API access, grant creation or public media writes.
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {prepareReviewedFootage} from './prepare-reviewed-footage.mjs';
const [catalogueFile,entrantKey,sourceRoot,outputRoot,throughText]=process.argv.slice(2);
if(!catalogueFile||!entrantKey||!sourceRoot||!outputRoot||!throughText)throw new Error('Usage: prepare-footage-local.mjs CATALOGUE ENTRANT_KEY PRIVATE_SOURCE_ROOT PRIVATE_OUTPUT_ROOT UTC_THROUGH');
const through=Date.parse(throughText);
if(!Number.isSafeInteger(through)||new Date(through).toISOString()!==throughText)throw new Error('Use exact ISO UTC timestamp');
const ledgerPath=new URL('./media-rights-ledger.json',import.meta.url);
const repositoryRoot=fileURLToPath(new URL('../../',import.meta.url));
const readCurrent=async()=>{
 const [catalogue,ledger]=await Promise.all([readFile(catalogueFile,'utf8'),readFile(ledgerPath,'utf8')]);
 return {catalogue:JSON.parse(catalogue),ledger:JSON.parse(ledger),rightsRevision:createHash('sha256').update(ledger).digest('hex')};
};
const r=await prepareReviewedFootage({sourceRoot,outputRoot,repositoryRoot,entrantKey,readCurrent,clock:Date.now,through});
console.log(JSON.stringify(r,null,2));
