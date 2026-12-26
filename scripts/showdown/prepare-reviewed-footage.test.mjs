import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,readdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {prepareReviewedFootage} from './prepare-reviewed-footage.mjs';
const run=promisify(execFile);
async function setup(t,{generate=true}={}){
 const root=await mkdtemp(join(tmpdir(),'ccg-clip-test-'));t.after(()=>rm(root,{recursive:true,force:true}));
 const sourceRoot=join(root,'source'),outputRoot=join(root,'output'),repositoryRoot=join(root,'repository');
 for(const p of [sourceRoot,outputRoot,repositoryRoot,join(sourceRoot,'media')])await mkdir(p,{mode:0o700});
 const file=join(sourceRoot,'media','export.mp4');
 // Original test pattern and a synthetic silent audio track, not real gameplay or music.
 if(generate)await run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-f','lavfi','-i','testsrc2=s=320x240:r=10','-f','lavfi','-i','anullsrc=r=44100:cl=mono','-t','20','-c:v','libx264','-preset','ultrafast','-threads','1','-c:a','aac',file],{timeout:45000});
 else await writeFile(file,'not media');
 const grant={id:'fixture-footage',entrantKey:'C64:demo',gameSlug:'demo',kind:'footage',status:'approved',revoked:false,path:'media/export.mp4',sha256:createHash('sha256').update(await readFile(file)).digest('hex'),reviewRef:'synthetic-review',reviewerId:'synthetic-reviewer',holderRef:'synthetic-holder',evidenceRef:'synthetic-evidence',reviewedAt:0,validFrom:0,expiresAt:1000,scopes:['shorts','landscape'],gameVisualRights:'verified',captureRights:'verified',audioPolicy:'strip',startMs:1000,durationMs:16000};
 const current={catalogue:[{system:'C64',id:'demo',slug:'demo',title:'Synthetic only',genres:['shooting']}],ledger:{schemaVersion:1,grants:[grant]},rightsRevision:'fixture-r1'};
 const params={sourceRoot,outputRoot,repositoryRoot,entrantKey:'C64:demo',readCurrent:async()=>structuredClone(current),clock:()=>1,through:500};
 return {params,current,file,outputRoot,sourceRoot,repositoryRoot};
}
test('actual silent derivative using original synthetic local media, replay and no ledger mutation',async t=>{
 const {params,current,outputRoot}=await setup(t),before=structuredClone(current);
 const a=await prepareReviewedFootage(params),b=await prepareReviewedFootage(params);
 assert.equal(a.status,'prepared');assert.equal(b.status,'already-prepared');assert.deepEqual(a.manifest,b.manifest);
 assert.equal(a.manifest.file.durationMs,16000);assert.equal(a.manifest.file.audioStreams,0);
 assert.equal(a.manifest.requiresDerivativeRightsReview,true);assert.equal(a.manifest.publishEnabled,false);
 assert.deepEqual(await readdir(outputRoot),[a.manifest.jobKey]);assert.deepEqual(current,before);
 assert.doesNotMatch(JSON.stringify(a.manifest),/synthetic-evidence|media\/export|fixture-footage/);
 await writeFile(join(a.directory,'clip.mp4'),'tamper');await assert.rejects(prepareReviewedFootage(params));
});
test('missing, revoked and changed grant refuse editing; cache never created',async t=>{
 const {params,current,outputRoot}=await setup(t,{generate:false});const g=current.ledger.grants[0];
 current.ledger.grants=[];await assert.rejects(prepareReviewedFootage(params),/reviewed footage/);
 current.ledger.grants=[g];g.revoked=true;await assert.rejects(prepareReviewedFootage(params),/reviewed footage/);g.revoked=false;
 let reads=0;await assert.rejects(prepareReviewedFootage({...params,readCurrent:async()=>{if(++reads===3)current.rightsRevision='new';return structuredClone(current);}}),/changed/);
 assert.deepEqual(await readdir(outputRoot),[]);
});
test('repository root or overlapping storage and malformed bytes rejected, no cache',async t=>{
 const {params,outputRoot,sourceRoot,repositoryRoot}=await setup(t,{generate:false});
 await assert.rejects(prepareReviewedFootage({...params,outputRoot:repositoryRoot}),/outside/);
 await assert.rejects(prepareReviewedFootage({...params,outputRoot:sourceRoot}),/outside/);
 await assert.rejects(prepareReviewedFootage(params),/media header|disguised/);
 assert.deepEqual(await readdir(outputRoot),[]);
});
