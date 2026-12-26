// Optional actual FFmpeg integration fixture; synthetic color plates only, no source game footage or audio.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {probeVisual} from '../media-production/probe-visual.mjs';
const run=promisify(execFile);
test('actual silent synthetic MP4 clip and PNG artwork; wrong type, dimensions and duration rejected',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'ccg-visual-probe-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const art=join(dir,'art.png'),clip=join(dir,'clip.mp4'),tiny=join(dir,'tiny.png'),fake=join(dir,'fake.bin');
 const ff=more=>run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y',...more],{timeout:45000,maxBuffer:1024*1024});
 await ff(['-f','lavfi','-i','color=c=cyan:s=320x240','-frames:v','1','-threads','1',art]);
 await ff(['-f','lavfi','-i','color=c=yellow:s=320x240:r=10','-t','20','-an','-c:v','libx264','-preset','ultrafast','-threads','1',clip]);
 await ff(['-f','lavfi','-i','color=c=blue:s=64x64','-frames:v','1','-threads','1',tiny]);
 assert.deepEqual(await probeVisual({path:art,kind:'artwork'}),{kind:'artwork',width:320,height:240,codec:'png'});
 const v=await probeVisual({path:clip,kind:'footage',startMs:1000,durationMs:16000});
 assert.equal(v.sourceDurationMs,20000);assert.equal(v.stripAudio,true);
 await assert.rejects(probeVisual({path:clip,kind:'footage',startMs:5000,durationMs:16000}),/exceeds/);
 await assert.rejects(probeVisual({path:tiny,kind:'artwork'}),/dimensions/);
 await assert.rejects(probeVisual({path:clip,kind:'artwork'}),/disguised/);
 await writeFile(fake,'not an approved picture or video');await assert.rejects(probeVisual({path:fake,kind:'artwork'}),/disguised/);
});
import {readFile,access,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createTournament} from './engine.mjs';
import {withVisualInputs} from './visual-inputs.mjs';
test('actual full synthetic match input qualification with four immutable staged assets',async t=>{
 const root=await mkdtemp(join(tmpdir(),'ccg-visual-match-'));t.after(()=>rm(root,{recursive:true,force:true}));
 await mkdir(join(root,'media'));
 const catalogue=Array.from({length:16},(_,i)=>({system:'C64',id:'g'+i,slug:'g'+i,title:'Synthetic '+i,genres:['arcade']}));
 const grants=[];
 for(let i=0;i<2;i++)for(const kind of ['artwork','footage']){
  const p='media/'+kind+i+(kind==='artwork'?'.png':'.mp4'),file=join(root,p);
  const common=['-hide_banner','-loglevel','error','-nostdin','-y','-f','lavfi','-i','color=c='+(['red','blue'][i])+':s=320x240:r=10'];
  await run('ffmpeg',[...common,...(kind==='artwork'?['-frames:v','1','-threads','1']:['-t','20','-an','-c:v','libx264','-preset','ultrafast','-threads','1']),file],{timeout:45000});
  grants.push({id:'grant-'+kind+i,entrantKey:'C64:g'+i,gameSlug:'g'+i,kind,status:'approved',revoked:false,path:p,
   sha256:createHash('sha256').update(await readFile(file)).digest('hex'),reviewRef:'fixture-review',reviewerId:'fixture-reviewer',holderRef:'fixture-holder',evidenceRef:'fixture-evidence',
   reviewedAt:0,validFrom:0,expiresAt:1000,scopes:['shorts','landscape','thumbnail'],gameVisualRights:'verified',captureRights:'verified',artworkRights:'verified',audioPolicy:'strip',startMs:0,durationMs:16000});
 }
 const current={catalogue,ledger:{schemaVersion:1,grants},state:createTournament({id:'fixture',genre:'arcade',entrants:catalogue.map(g=>'C64:'+g.id)}),stateRevision:'r1',rightsRevision:'l1'};
 let paths;
 const result=await withVisualInputs({root,matchId:'R1M1',readCurrent:async()=>structuredClone(current),clock:()=>1,through:500,
 consume:async pack=>{paths=pack.inputs.map(x=>x.path);assert.equal(pack.publishEnabled,false);assert.equal(pack.qualified.length,4);return pack.qualified;}});
 assert.equal(result.filter(x=>x.kind==='footage'&&x.stripAudio).length,2);
 for(const p of paths)await assert.rejects(access(p));
});
