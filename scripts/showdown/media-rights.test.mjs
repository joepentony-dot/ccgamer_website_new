import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,chmod,rm,access} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {auditMediaRights,publicFreeReadiness} from './media-rights.mjs';
import {withStagedMatch} from './staged-match.mjs';
import {createTournament} from './engine.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
const records=Array.from({length:16},(_,i)=>({system:'C64',id:'g'+i,slug:'g'+i,title:'Demo '+i,genres:['arcade']}));
function grantsFor(n=16){return records.slice(0,n).flatMap((g,i)=>['artwork','footage'].map(kind=>{
 const content='original '+kind+i;
 return {id:'grant-'+kind+i,entrantKey:'C64:'+g.id,gameSlug:g.slug,kind,status:'approved',revoked:false,
  path:'media/'+kind+i+'.bin',sha256:hash(content),reviewRef:'review-1',reviewerId:'reviewer-1',holderRef:'holder-1',evidenceRef:'evidence-1',
  reviewedAt:0,validFrom:0,expiresAt:1000,scopes:['shorts','landscape','thumbnail'],
  artworkRights:'verified',gameVisualRights:'verified',captureRights:'verified',audioPolicy:'strip',startMs:0,durationMs:20000};
}));}
const ledger=grants=>({schemaVersion:1,grants});
const audit=g=>auditMediaRights(records,ledger(g),{at:1,through:500});
test('empty rights ledger qualifies zero; exact 16 games needed for 16 bracket',()=>{
 assert.equal(audit([]).eligible.length,0);
 assert.deepEqual(audit(grantsFor(15)).genres[0].sizes,[]);
 assert.deepEqual(audit(grantsFor(16)).genres[0].sizes,[16]);
});
test('scope, capture rights, underlying game visuals, artwork, revocation and expiry block eligibility',()=>{
 for(const change of [g=>g[0].scopes=['shorts'],g=>g[1].captureRights='unknown',g=>g[1].gameVisualRights='unknown',g=>g[0].artworkRights='unknown',
 g=>g[1].audioPolicy='keep',g=>g[0].revoked=true,g=>g[0].expiresAt=500,g=>g[0].expiresAt=null,g=>g[0].reviewRef='https://private.example/secret',
 g=>g[0].gameSlug='wrong',g=>g[1].startMs=Number.MAX_SAFE_INTEGER,g=>g[0].sha256=g[1].sha256]){
  const gs=grantsFor(2);change(gs);assert.equal(audit(gs).eligible.length,1);
 }
});
test('ambiguous grant blocks game and readiness omits paths/evidence/IDs',()=>{
 const gs=grantsFor(2);gs.push({...gs[0]});const result=audit(gs);
 assert.equal(result.eligible.length,1);const p=JSON.stringify(publicFreeReadiness(result));
 assert.ok(!p.includes('media/')&&!p.includes('evidence-1')&&!p.includes('grant-'));
});
test('duplicate canonical game and slug fail closed',()=>{
 for(const r of [{...records[0]},{...records[0],id:'different'}])assert.throws(()=>auditMediaRights([...records,r],ledger([]),{at:1,through:500}),/Ambiguous/);
});
async function setup(t){
 const root=await mkdtemp(join(tmpdir(),'ccg-rights-test-'));t.after(()=>rm(root,{recursive:true,force:true}));await mkdir(join(root,'media'));
 const gs=grantsFor(2);
 for(let i=0;i<2;i++)for(const kind of ['artwork','footage'])await writeFile(join(root,'media',kind+i+'.bin'),'original '+kind+i);
 let current={state:createTournament({id:'cup',genre:'arcade',entrants:records.map(g=>'C64:'+g.id)}),catalogue:records,ledger:ledger(gs),stateRevision:'r1',rightsRevision:'l1'};
 return {root,current,params:{root,matchId:'R1M1',readCurrent:async()=>structuredClone(current),clock:()=>1,through:500}};
}
test('staged bytes independent of original, deleted after scoped read',async t=>{
 const {root,params}=await setup(t);let paths;
 const out=await withStagedMatch({...params,consume:async({inputs,receipt})=>{
  paths=inputs.map(x=>x.path);await writeFile(join(root,'media','artwork0.bin'),'changed source');
  assert.equal(await readFile(paths[0],'utf8'),'original artwork0');assert.equal(receipt.assets.length,4);return 'done';
 }});
 assert.equal(out,'done');for(const p of paths)await assert.rejects(access(p));
});
test('staged mutation detected and cleaned even if consumer writes using same uid',async t=>{
 const {params}=await setup(t);let p;
 await assert.rejects(withStagedMatch({...params,consume:async({inputs})=>{
  p=inputs[0].path;await chmod(p,0o600);await writeFile(p,'forged');return 'not accepted';
 }}),/digest/);await assert.rejects(access(p));
});
test('rights or state changes during render and callback throw fail closed and clean staging',async t=>{
 const {params,current}=await setup(t);let p;
 await assert.rejects(withStagedMatch({...params,consume:async({inputs})=>{
  p=inputs[0].path;current.stateRevision='r2';return 'not accepted';
 }}),/changed during/);await assert.rejects(access(p));
 await assert.rejects(withStagedMatch({...params,consume:async({inputs})=>{
  p=inputs[0].path;current.ledger.grants[0].revoked=true;return 'not accepted';
 }}),/approved|identity|eligib/);await assert.rejects(access(p));
 current.ledger.grants[0].revoked=false;
 await assert.rejects(withStagedMatch({...params,consume:async({inputs})=>{p=inputs[0].path;throw new Error('test callback failure');}}),/callback/);
 await assert.rejects(access(p));
});
test('revocation before callback prevents media consumer execution',async t=>{
 const {params,current}=await setup(t);let reads=0,called=false;
 await assert.rejects(withStagedMatch({...params,readCurrent:async()=>{if(++reads===2)current.rightsRevision='l2';return structuredClone(current);},consume:async()=>{called=true;}}),/before rendering/);
 assert.equal(called,false);
});
