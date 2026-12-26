// Existing Showdown rights ledger is the only source of permission metadata.
// Offline private derivative only; never updates a grant or selects an upload.
import {auditMediaRights} from './media-rights.mjs';
import {prepareSilentClip} from '../media-production/prepare-silent-clip.mjs';
const fail=m=>{throw new Error(m);};
export async function prepareReviewedFootage({sourceRoot,outputRoot,repositoryRoot,entrantKey,readCurrent,clock,through}){
 if(typeof readCurrent!=='function'||typeof clock!=='function'||typeof entrantKey!=='string')fail('Trusted media review adapters required');
 async function reviewed(){
  const current=await readCurrent();
  if(typeof current?.rightsRevision!=='string'||!current.rightsRevision||current.rightsRevision.length>128)fail('Rights revision required');
  const audit=auditMediaRights(current.catalogue,current.ledger,{at:clock(),through});
  const blocked=new Set(audit.blocked.map(x=>x.index));
  const valid=current.ledger.grants.filter((g,i)=>!blocked.has(i)&&g.entrantKey===entrantKey&&g.kind==='footage');
  if(valid.length!==1)fail('Exactly one reviewed footage grant required');
  return {grant:structuredClone(valid[0]),signature:JSON.stringify([current.rightsRevision,valid[0]])};
 }
 const initial=await reviewed(),g=initial.grant;
 return prepareSilentClip({sourceRoot,outputRoot,repositoryRoot,identity:['showdown',entrantKey],asset:{grantId:g.id,path:g.path,sha256:g.sha256},startMs:g.startMs,durationMs:g.durationMs,
  checkCurrent:async()=>{if((await reviewed()).signature!==initial.signature)fail('Footage rights changed during preparation');}});
}
