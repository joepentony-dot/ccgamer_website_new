// Private rights-review worklist. Existing catalogue references are leads ONLY.
// No external lookups, media retrieval, rights approval, ledger mutation or publishing.
import {auditMediaRights} from './media-rights.mjs';
import {inspectPilot} from './pilot-readiness.mjs';
const kinds=['artwork','footage'];
const criteria={
 artwork:['Identify the exact artwork and rights holder','Verify explicit reuse for Shorts, landscape and thumbnails (including editing/cropping and intended distribution)','Record evidence, reviewer, dates, exact local file and SHA-256; check actual bytes and format'],
 footage:['Identify an authorised local gameplay master/capture; existing review ID is a reference only','Verify underlying game visual rights and separate capture rights for Shorts and landscape','Select an approved silent clip of at least 16 seconds; record clip bounds, evidence, holder, reviewer, dates, local file and SHA-256; check bytes and format']
};
const thumbnail=x=>typeof x==='string'&&x.length<=512&&/^resources\/images\/thumbnails\/all\/[A-Za-z0-9_-]+\.(png|jpe?g|webp)$/i.test(x)?x:null;
const video=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{11}$/.test(x)?x:null;
export function buildPilotMediaReview(input){
 const {catalogue,ledger,at,through}=input;
 const pilot=inspectPilot(input),audit=auditMediaRights(catalogue,ledger,{at,through});
 const raw=new Map(catalogue.map(g=>[g.system+':'+g.id,g]));
 const rejected=new Map(audit.blocked.map(b=>[b.index,b.reason]));
 const candidates=pilot.candidates.map(game=>{
  const source=raw.get(game.key);
  const assets=kinds.map(kind=>{
   const matches=ledger.grants.flatMap((g,i)=>g?.entrantKey===game.key&&g.kind===kind?[i]:[]);
   const valid=matches.filter(i=>!rejected.has(i)),reasons=[...new Set(matches.map(i=>rejected.get(i)).filter(Boolean))].sort();
   const status=valid.length>1?'ambiguous-valid-grants':valid.length===1?'metadata-check-only':matches.length?'blocked-grants':'missing-grant';
   const nextAction=status==='metadata-check-only'?'Verify permission evidence, exact local bytes and media format independently':status==='ambiguous-valid-grants'?'Resolve competing valid grants with the rights reviewer':status==='blocked-grants'?'Resolve listed grant failures with the rights reviewer':'Obtain permission evidence and an authorised local asset';
   return {kind,reference:kind==='artwork'?{catalogueThumbnailPath:thumbnail(source.thumbnail)}:{existingReviewVideoId:video(source.videoid)},
     referenceIsPermission:false,status,matchingGrantCount:matches.length,metadataValidGrantCount:valid.length,reasons,nextAction,requirements:[...criteria[kind]]};
  });
  return {key:game.key,title:game.title,system:game.system,mediaMetadataEligible:game.mediaMetadataEligible,assets};
 });
 const all=candidates.flatMap(c=>c.assets),counts={};
 for(const status of ['missing-grant','blocked-grants','ambiguous-valid-grants','metadata-check-only'])counts[status]=all.filter(a=>a.status===status).length;
 return {mode:'private-review-worklist',proposalId:pilot.id,system:pilot.system,genre:pilot.genre,rightsFrom:pilot.rightsFrom,rightsThrough:pilot.rightsThrough,
  selectedGames:candidates.length,requiredAssets:all.length,metadataEligibleGames:pilot.selectedEligible,counts,
  artworkReferences:all.filter(a=>a.reference.catalogueThumbnailPath).length,footageReferences:all.filter(a=>a.reference.existingReviewVideoId).length,
  seedOrderProvided:input.proposal.seedOrder!==null,
  releaseQualified:false,publishEnabled:false,mediaAcquisitionEnabled:false,candidates};
}
