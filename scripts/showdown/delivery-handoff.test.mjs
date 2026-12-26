import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readdir,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {draftVotingInstruction} from './production-plan.mjs';
import {prepareShowdownDelivery} from './delivery-handoff.mjs';
import {stageFixtureDelivery,fixtureDeliveryManifest} from '../media-production/fixture-delivery.mjs';
const hash=b=>createHash('sha256').update(b).digest('hex');
async function setup(t){
 const root=await mkdtemp(join(tmpdir(),'ccg-delivery-test-')),src=await mkdtemp(join(tmpdir(),'ccg-delivery-source-'));
 t.after(()=>Promise.all([rm(root,{recursive:true,force:true}),rm(src,{recursive:true,force:true})]));
 // Mock bytes test the digest/transaction contract, not an encoder.
 const files=[];
 for(const [filename,width,height,durationMs] of [['shorts.mp4',1080,1920,30000],['landscape.mp4',1920,1080,42000],['thumbnail.png',1280,720]]){
  const data=Buffer.from('fixture bytes '+filename);await writeFile(join(src,filename),data);
  files.push({filename,width,height,...(durationMs?{durationMs}:{}),type:durationMs?'video':'image',bytes:data.length,sha256:hash(data),audioStreams:0});
 }
 const render={fixture:true,publishEnabled:false,stagedVisuals:true,directory:src,files,identity:['synthetic-cup','R1M1',1],
  draftVotingSource:'youtube-comments',deliveryMetadata:{votingSource:'youtube-comments',title:'Synthetic only',description:draftVotingInstruction('youtube-comments'),pinnedComment:draftVotingInstruction('youtube-comments'),deadline:null},
  sourceDigests:['A','B'].flatMap(choice=>['artwork','footage'].map(kind=>({choice,kind,sha256:hash(choice+kind)})))};
 return {root,render};
}
test('atomic private pack with exact metadata, artifact digests and idempotent replay',async t=>{
 const {root,render}=await setup(t),a=await prepareShowdownDelivery(root,render),b=await prepareShowdownDelivery(root,render);
 assert.equal(a.status,'staged');assert.equal(b.status,'already-staged');assert.deepEqual(a.manifest,b.manifest);
 assert.equal(a.manifest.metadata.deadline,null);assert.equal(a.manifest.publishEnabled,false);
 assert.deepEqual((await readdir(root)),[a.manifest.jobKey]);assert.deepEqual((await readdir(a.directory)).sort(),['landscape.mp4','manifest.json','shorts.mp4','thumbnail.png']);
 assert.doesNotMatch(JSON.stringify(a.manifest),/\/tmp\/|grantId|token/);
});
test('concurrent delivery is identical replay, conflicting metadata or remixed bytes fail closed',async t=>{
 const {root,render}=await setup(t),r=await Promise.all([prepareShowdownDelivery(root,render),prepareShowdownDelivery(root,render)]);
 assert.deepEqual(r.map(x=>x.status).sort(),['already-staged','staged']);
 await assert.rejects(prepareShowdownDelivery(root,{...render,deliveryMetadata:{...render.deliveryMetadata,title:'Different'}}));
 assert.equal((await readdir(root)).length,1);
 await writeFile(join(r[0].directory,'shorts.mp4'),'bad output');
 await assert.rejects(prepareShowdownDelivery(root,render),/size mismatch|digest mismatch/);
});
test('source mutation and symlink rejected, no partial handoff',async t=>{
 const {root,render}=await setup(t);const path=join(render.directory,'shorts.mp4');
 await writeFile(path,'bad');await assert.rejects(prepareShowdownDelivery(root,render));assert.deepEqual(await readdir(root),[]);
 await rm(path);await symlink(join(render.directory,'landscape.mp4'),path);
 await assert.rejects(prepareShowdownDelivery(root,render));assert.deepEqual(await readdir(root),[]);
});
test('shared project namespace and per-attempt identity; no live flags or unscheduled deadlines',async t=>{
 const {root,render}=await setup(t),a=await prepareShowdownDelivery(root,render);
 const b=await prepareShowdownDelivery(root,{...render,identity:['synthetic-cup','R1M1',2]});assert.notEqual(a.manifest.jobKey,b.manifest.jobKey);
 const common={identity:render.identity,render,metadata:render.deliveryMetadata,sourceDigests:[{role:'synthetic-asset',sha256:hash('mock')}]};
 const m=await stageFixtureDelivery({...common,root,project:'music-challenge'});assert.notEqual(m.manifest.jobKey,a.manifest.jobKey);
 assert.throws(()=>fixtureDeliveryManifest({...common,project:'showdown',render:{...render,publishEnabled:true}}));
 assert.throws(()=>fixtureDeliveryManifest({...common,project:'showdown',metadata:{...common.metadata,deadline:10}}));
 await assert.rejects(async()=>prepareShowdownDelivery(root,{...render,sourceDigests:render.sourceDigests.slice(1)}));
});

test('voting source is bound to one attempt and changing source cannot stage a second delivery',async t=>{
 const {root,render}=await setup(t);
 const website={...render,draftVotingSource:'website-member',deliveryMetadata:{...render.deliveryMetadata,votingSource:'website-member',description:draftVotingInstruction('website-member'),pinnedComment:draftVotingInstruction('website-member')}};
 await assert.rejects(async()=>prepareShowdownDelivery(root,{...website,deliveryMetadata:render.deliveryMetadata}),/receipt/);
 await assert.rejects(async()=>prepareShowdownDelivery(root,{...website,deliveryMetadata:{...website.deliveryMetadata,pinnedComment:draftVotingInstruction('youtube-comments')}}),/receipt/);
 const a=await prepareShowdownDelivery(root,website);
 assert.equal(a.manifest.metadata.votingSource,'website-member');assert.equal(a.manifest.publishEnabled,false);
 await assert.rejects(prepareShowdownDelivery(root,render));assert.deepEqual(await readdir(root),[a.manifest.jobKey]);
});
