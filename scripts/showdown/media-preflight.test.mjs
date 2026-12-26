import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,symlink,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {createTournament} from './engine.mjs';
import {preflightMatch} from './media-preflight.mjs';
import {verifyAssetBytes} from '../media-production/asset-preflight.mjs';
const hash=x=>createHash('sha256').update(x).digest('hex');
async function fixture(t){
 const root=await mkdtemp(join(tmpdir(),'showdown-preflight-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(join(root,'fixture'));const catalogue=Array.from({length:16},(_,i)=>({key:'demo:'+i,title:'Fiction '+i,system:'DEMO'}));
 const grants=[];
 for(let i=0;i<2;i++)for(const kind of ['artwork','footage']){
  const value='original fixture '+i+kind,path='fixture/'+i+'-'+kind+'.bin';
  await writeFile(join(root,path),value);
  grants.push({id:'grant-'+i+kind,entrantKey:catalogue[i].key,kind,status:'approved',path,sha256:hash(value),evidenceRef:'synthetic fixture only',reviewedAt:0,validFrom:0,expiresAt:null,scopes:['shorts','landscape','thumbnail'],startMs:0,durationMs:20000});
 }
 return {root,input:{state:createTournament({id:'demo',genre:'arcade',entrants:catalogue.map(g=>g.key)}),matchId:'R1M1',catalogue,grants,reviewAt:1,plannedThrough:100}};
}
test('four approved bytes verified; receipts contain no paths or legal source reference',async t=>{
 const {root,input}=await fixture(t);const p=await preflightMatch(input,{root});
 assert.equal(p.bytes.assets.length,4);assert.equal(p.publishEnabled,false);assert.ok(p.bytes.totalBytes>0);
 assert.ok(!JSON.stringify(p.bytes).includes('fixture/'));assert.ok(!JSON.stringify(p.bytes).includes('synthetic fixture'));
});
test('altered bytes / missing / revoked fail before publishing',async t=>{
 const {root,input}=await fixture(t),g=input.grants[0];await writeFile(join(root,g.path),'tampered');
 await assert.rejects(preflightMatch(input,{root}),/digest/);
 await rm(join(root,g.path));await assert.rejects(preflightMatch(input,{root}));
 g.revoked=true;await assert.rejects(preflightMatch(input,{root}),/approved/);
});
test('symlink, traversal, duplicate paths and byte limits blocked',async t=>{
 const {root,input}=await fixture(t);const g=input.grants[0];
 const assets=[{grantId:g.id,path:g.path,sha256:g.sha256}];
 await assert.rejects(verifyAssetBytes({root,assets,maxBytes:1}),/bounded/);
 await assert.rejects(verifyAssetBytes({root,assets,maxTotalBytes:1}),/bounded/);
 await assert.rejects(verifyAssetBytes({root,assets:[...assets,{...assets[0],grantId:'other'}]}),/duplicate/);
 await assert.rejects(verifyAssetBytes({root,assets:[{...assets[0],path:'../escape'}]}),/identity/);
 await symlink(join(root,g.path),join(root,'fixture','alias.bin'));
 await assert.rejects(verifyAssetBytes({root,assets:[{...assets[0],path:'fixture/alias.bin'}]}),/aliases/);
 await symlink(join(root,'fixture'),join(root,'alias'));
 await assert.rejects(verifyAssetBytes({root,assets:[{...assets[0],path:'alias/0-artwork.bin'}]}),/aliases/);
});
