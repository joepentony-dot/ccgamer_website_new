// Actual FFmpeg fixture render, shared delivery staging and idempotent replay.
// No YouTube/API calls, real assets or publication.
import {runSyntheticStagedRehearsal} from './render-staged-rehearsal.mjs';
import {prepareShowdownDelivery} from './delivery-handoff.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
const root=await mkdtemp(join(tmpdir(),'ccg-fixture-delivery-'));
let render,success=false;
try{
 render=await runSyntheticStagedRehearsal({draftVotingSource:process.argv.includes('--website-draft')?'website-member':'youtube-comments'});
 const first=await prepareShowdownDelivery(root,render),retry=await prepareShowdownDelivery(root,render);
 if(first.status!=='staged'||retry.status!=='already-staged'||first.manifest.manifestDigest!==retry.manifest.manifestDigest)throw new Error('Delivery replay mismatch');
 console.log(JSON.stringify({fixture:true,publishEnabled:false,first:first.status,retry:retry.status,manifest:first.manifest,
    retained:process.argv.includes('--keep-local'),...(process.argv.includes('--keep-local')?{directory:first.directory}:{})},null,2));
 success=true;
}finally{
 if(render)await rm(render.directory,{recursive:true,force:true});
 if(!success||!process.argv.includes('--keep-local'))await rm(root,{recursive:true,force:true});
}
