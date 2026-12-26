import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {inspectPilot,pilotWorkload} from './pilot-readiness.mjs';
const DAY=86400000,at=1,through=32*DAY;
const catalogue=Array.from({length:17},(_,i)=>({system:'C64',id:'g'+i,slug:'g'+i,title:'Demo '+i,genres:['shooting']}));
const keys=catalogue.slice(0,16).map(e=>'C64:'+e.id);
const proposal={schemaVersion:1,id:'draft',genre:'shooting',system:'C64',candidateKeys:keys,seedOrder:null,rematchAllowance:4};
const grants=catalogue.slice(0,16).flatMap((e,i)=>['artwork','footage'].map(kind=>({id:kind+i,entrantKey:'C64:'+e.id,gameSlug:e.slug,kind,status:'approved',revoked:false,path:'media/'+kind+i+'.bin',sha256:createHash('sha256').update(kind+i).digest('hex'),reviewRef:'review-1',reviewerId:'reviewer-1',holderRef:'holder-1',evidenceRef:'evidence-1',reviewedAt:0,validFrom:0,expiresAt:through+1,scopes:['shorts','landscape','thumbnail'],artworkRights:'verified',gameVisualRights:'verified',captureRights:'verified',audioPolicy:'strip',startMs:0,durationMs:20000})));
const run=(p=proposal,g=[],t=through)=>inspectPilot({catalogue,ledger:{schemaVersion:1,grants:g},proposal:p,at,through:t});
test('16-game workload includes third place; no schedule, no quota claim',()=>{
 const w=pilotWorkload();assert.deepEqual(w.waves,[8,4,2,2]);assert.equal(w.baseMatches,16);assert.equal(w.baseDays,20);
 assert.equal(w.planningDays,24);assert.equal(w.baseVideos,32);assert.equal(w.scenarioVideos,40);assert.equal(w.baseMinimumReadCalls,112);
 assert.equal(w.scenarioMinimumReadCalls,140);assert.equal(w.scenarioReadBudget,800);assert.equal(w.noSchedule,true);assert.equal(w.rematchesUnbounded,true);assert.equal(w.uploadQuotaVerified,false);
});
test('empty or partial rights cannot generate match plans',()=>{
 const p={...proposal,seedOrder:keys};assert.equal(run(p).selectedEligible,0);assert.equal(run(p).firstRound.length,0);
 const partial=run(p,grants.slice(0,-1));assert.equal(partial.selectedEligible,15);assert.equal(partial.firstRound.length,0);
});
test('all metadata, explicit seed order and horizon produce only eight private first-round manifests',()=>{
 const p={...proposal,seedOrder:[...keys].reverse()},r=run(p,grants);
 assert.equal(r.firstRound.length,8);assert.deepEqual(r.firstRound[0].players.map(e=>e.key),['C64:g15','C64:g14']);
 assert.deepEqual(r.firstRound[0].votingDrafts.map(d=>d.source),['youtube-comments','website-member']);
 assert.ok(r.firstRound[0].votingDrafts.every(d=>d.publishEnabled===false&&d.deadline===null));
 assert.match(r.firstRound[0].votingDrafts[1].pinnedComment,/comments are discussion only/);
 assert.equal(r.firstRound[0].variants.length,2);assert.equal(r.firstRound[0].hours,48);
 assert.equal(r.releaseQualified,false);assert.equal(r.publishEnabled,false);assert.equal(r.scheduleEnabled,false);
 assert.ok(r.gates.some(g=>g.status==='unverified'));assert.doesNotMatch(JSON.stringify(r),/media\/|evidence-1|sha256|grantId/);
 assert.equal(run(proposal,grants).firstRound.length,0);
 assert.equal(run(p,grants,20*DAY).firstRound.length,0);
});
test('candidate scope, duplicate, unknown or ineligible seed rejected',()=>{
 for(const p of [{...proposal,system:'AMIGA'},{...proposal,genre:'sports'},{...proposal,candidateKeys:[...keys.slice(0,15),keys[0]]},{...proposal,seedOrder:[...keys.slice(0,15),'C64:g16']}])assert.throws(()=>run(p));
 assert.throws(()=>pilotWorkload(-1));
});
test('rights revoked or expiring block private planning regardless of caller fields',()=>{
 const g=structuredClone(grants);g[0].revoked=true;
 assert.equal(run({...proposal,seedOrder:keys,releaseQualified:true},g).releaseQualified,false);
 assert.equal(run({...proposal,seedOrder:keys,releaseQualified:true},g).firstRound.length,0);
 const expired=structuredClone(grants);expired[0].expiresAt=through;
 assert.equal(run({...proposal,seedOrder:keys},expired).selectedEligible,15);
});

test('pilot never switches or combines sources from caller-supplied approval flags',()=>{
 const r=run({...proposal,votingMode:'website-member',ownerApproved:true,releaseQualified:true});
 assert.equal(r.voting.requested,'youtube-comments');assert.equal(r.voting.active,null);
 assert.equal(r.voting.automaticFallback,false);assert.equal(r.voting.combineSources,false);
 assert.deepEqual(r.voting.fallback,{mode:'website-member',approved:true,approvedOn:'2026-12-26',condition:'YouTube contest voting permission cannot be confirmed',activation:'separate qualified Master Control release'});
 assert.equal(r.voting.modes[1].status,'approved-fallback-fixture-only');assert.equal(r.releaseQualified,false);
});
