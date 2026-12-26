import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildPilotMediaReview} from './pilot-media-review.mjs';
const at=1,through=30*86400000;
const catalogue=Array.from({length:16},(_,i)=>({id:'g'+i,system:'C64',title:'Demo '+i,slug:'g'+i,genres:['shooting'],thumbnail:'resources/images/thumbnails/all/g'+i+'.png',videoid:'V'+String(i).padStart(10,'0')}));
const proposal={schemaVersion:1,id:'draft',system:'C64',genre:'shooting',candidateKeys:catalogue.map(r=>'C64:'+r.id),seedOrder:null,rematchAllowance:4};
const grant=(i,kind,suffix='')=>({id:'grant-'+kind+i+suffix,entrantKey:'C64:g'+i,gameSlug:'g'+i,kind,status:'approved',revoked:false,path:'media/'+kind+i+suffix+'.bin',sha256:createHash('sha256').update(kind+i+suffix).digest('hex'),reviewRef:'private-review',reviewerId:'private-reviewer',holderRef:'private-holder',evidenceRef:'private-evidence',reviewedAt:0,validFrom:0,expiresAt:through+1,scopes:['shorts','landscape','thumbnail'],artworkRights:'verified',gameVisualRights:'verified',captureRights:'verified',audioPolicy:'strip',startMs:0,durationMs:20000});
const run=(grants=[],records=catalogue,p=proposal)=>buildPilotMediaReview({catalogue:records,ledger:{schemaVersion:1,grants},proposal:p,at,through});
const asset=(r,i,kind)=>r.candidates.find(g=>g.key==='C64:g'+i).assets.find(a=>a.kind===kind);
test('real-looking references never grant permission, exactly two assets per candidate',()=>{
 const r=run();assert.equal(r.requiredAssets,32);assert.equal(r.artworkReferences,16);assert.equal(r.footageReferences,16);assert.equal(r.counts['missing-grant'],32);assert.equal(r.metadataEligibleGames,0);
 assert.equal(asset(r,0,'footage').referenceIsPermission,false);assert.match(asset(r,0,'footage').requirements[0],/local gameplay master/);assert.equal(r.releaseQualified,false);assert.equal(r.publishEnabled,false);assert.equal(r.mediaAcquisitionEnabled,false);
});
test('partial approval and explicit rejected reasons identify exact missing asset; no grant details leaked',()=>{
 const g=[grant(0,'artwork'),{...grant(0,'footage'),revoked:true},grant(1,'artwork'),grant(1,'footage')],r=run(g);
 assert.equal(asset(r,0,'artwork').status,'metadata-check-only');assert.equal(asset(r,0,'footage').status,'blocked-grants');assert.deepEqual(asset(r,0,'footage').reasons,['not-approved-or-revoked']);assert.equal(r.metadataEligibleGames,1);
 assert.equal(r.counts['metadata-check-only'],3);assert.doesNotMatch(JSON.stringify(r),/private-evidence|private-holder|private-reviewer|media\/|grant-artwork|sha256"/);
 assert.equal(r.seedOrderProvided,false);
});
test('ambiguous individually valid grants and duplicate identity cannot qualify a game',()=>{
 const r=run([grant(0,'artwork'),grant(0,'artwork','b'),grant(0,'footage'),grant(1,'artwork'),grant(1,'artwork'),grant(1,'footage')]);
 assert.equal(asset(r,0,'artwork').status,'ambiguous-valid-grants');assert.equal(asset(r,1,'artwork').status,'blocked-grants');assert.deepEqual(asset(r,1,'artwork').reasons,['ambiguous-asset']);assert.equal(r.metadataEligibleGames,0);
});
test('malicious references omitted and invalid candidate rejected, approval flags cannot activate',()=>{
 const records=structuredClone(catalogue);records[0].thumbnail='resources/images/thumbnails/all/../secret.png';records[0].videoid='https://example.test';const r=run([],records,{...proposal,releaseQualified:true,ownerApproved:true});
 assert.equal(asset(r,0,'artwork').reference.catalogueThumbnailPath,null);assert.equal(asset(r,0,'footage').reference.existingReviewVideoId,null);assert.equal(r.artworkReferences,15);assert.equal(r.footageReferences,15);assert.equal(r.releaseQualified,false);
 assert.throws(()=>run([],records,{...proposal,candidateKeys:[...proposal.candidateKeys.slice(1),'C64:missing']}));
});
