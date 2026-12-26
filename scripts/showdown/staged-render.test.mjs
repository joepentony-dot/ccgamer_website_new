import test from 'node:test';
import assert from 'node:assert/strict';
import {draftVotingInstruction} from './production-plan.mjs';
import {buildStagedFixture} from './staged-render.mjs';
import {validateFixture,visualPanels,validateStagedFixture} from '../media-production/fixture-renderer.mjs';
import {showdownFixture} from './render-rehearsal.mjs';
function fixture(){
 const players=['A','B'].map((choice,i)=>({choice,title:'Fiction '+i,artwork:{grantId:choice+'art',sha256:'a'.repeat(64)},footage:{grantId:choice+'film',sha256:'b'.repeat(64),startMs:1000,durationMs:16000}}));
 const inputs=[],qualified=[];
 for(const p of players)for(const kind of ['artwork','footage']){
  const x=p[kind];inputs.push({grantId:x.grantId,sha256:x.sha256,path:'/private/'+x.grantId});
  qualified.push({grantId:x.grantId,choice:p.choice,kind});
 }
 return {publishEnabled:false,inputs,qualified,plan:{draftVotingSource:'youtube-comments',metadata:{deadline:null,votingSource:'youtube-comments',description:draftVotingInstruction('youtube-comments'),pinnedComment:draftVotingInstruction('youtube-comments')},identity:['cup','R1M1',1],players,variants:showdownFixture().variants}};
}
test('staged fixture binds same A/B names, timings, artwork/footage and digest',()=>{
 const p=fixture(),{fixture:plan,visuals}=buildStagedFixture(p);validateFixture(plan);
 assert.deepEqual(plan.variants,p.plan.variants);assert.equal(visuals.length,4);
 assert.equal(plan.scenes[1].heading,'A - Fiction 0');assert.equal(plan.scenes[2].heading,'B - Fiction 1');
 assert.equal(visuals[1].startMs,1000);assert.equal(visuals[1].durationMs,16000);
 assert.equal(plan.publishEnabled,false);assert.equal(plan.audio,'none');
});
test('live flag, altered digest, choice confusion, missing grant and unsupported label fail closed',()=>{
 for(const change of [x=>x.publishEnabled=true,x=>x.inputs[0].sha256='c'.repeat(64),x=>x.qualified[1].choice='B',x=>x.inputs.pop(),x=>x.plan.players[0].title='unbounded:'+('x'.repeat(60))]){
  const p=fixture();change(p);assert.throws(()=>buildStagedFixture(p));
 }
});
for(const [w,h] of [[1080,1920],[1920,1080],[1280,720]])test('visual panels in bounds and separate '+w+'x'+h,()=>{
 const panels=visualPanels(w,h,null),single=visualPanels(w,h,'A');
 assert.equal(panels.length,2);assert.equal(single.length,1);
 for(const p of [...panels,...single]){
  assert.ok(p.x>=0&&p.y>=0&&p.w>0&&p.h>0&&p.x+p.w<=w&&p.y+p.h<=h);
  assert.ok([p.x,p.y,p.w,p.h].every(v=>v%2===0));
 }
 assert.ok(panels[0].x+panels[0].w<panels[1].x||panels[0].y+panels[0].h<panels[1].y);
});
test('raw/missing/non-absolute staged inputs rejected before probe',async()=>{
 const {fixture:plan,visuals}=buildStagedFixture(fixture());
 await assert.rejects(validateStagedFixture(plan,[]),/four/);
 await assert.rejects(validateStagedFixture(plan,[{...visuals[0],path:'https://example.test/asset'},...visuals.slice(1)]),/identity/);
});

test('website draft displays its source and refuses mixed copy',()=>{
 const p=fixture(),mode='website-member';p.plan.draftVotingSource=mode;p.plan.metadata={deadline:null,votingSource:mode,description:draftVotingInstruction(mode),pinnedComment:draftVotingInstruction(mode)};
 const draft=buildStagedFixture(p).fixture;validateFixture(draft);
 assert.deepEqual(draft.scenes.at(-1),{id:'vote',heading:'VOTE ON THE CCG WEBSITE',line1:'Signed-in CCG members only',line2:'Comments do not count',accent:'cyan'});
 p.plan.metadata.pinnedComment+=draftVotingInstruction('youtube-comments');assert.throws(()=>buildStagedFixture(p),/metadata mismatch/);
});
