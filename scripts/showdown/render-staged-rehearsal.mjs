// Complete offline synthetic-media design rehearsal; no actual game artwork, footage or music.
import {renderStagedRehearsal} from './staged-render.mjs';
import {createTournament} from './engine.mjs';
import {mkdtemp,mkdir,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
export async function runSyntheticStagedRehearsal({draftVotingSource='youtube-comments'}={}){
 const root=await mkdtemp(join(tmpdir(),'ccg-original-visuals-'));
 try{
  await mkdir(join(root,'media'));
  const titles=['Neon Courier','Solar Racers'];
  const catalogue=Array.from({length:16},(_,i)=>({system:'C64',id:'fiction'+i,slug:'fiction'+i,title:titles[i]??'Fiction '+i,genres:['arcade']}));
  const grants=[];
  for(let i=0;i<2;i++)for(const kind of ['artwork','footage']){
   const art=kind==='artwork',path='media/'+kind+i+(art?'.png':'.mp4'),file=join(root,path);
   // Abstract geometrical test imagery; deliberately not a recreation of any real game.
   const bg=i?'0x302443':'0x102e43',accent=i?'0xffbc59':'0x56e7ef';
   const filter=art?['drawgrid=w=32:h=32:t=1:c=white@0.10','drawbox=x=70:y=30:w=180:h=180:c='+accent+':t=5',
     'drawbox=x=100:y=60:w=120:h=120:c='+accent+':t=fill','drawbox=x=135:y=95:w=50:h=50:c='+bg+':t=fill'].join(','):
    ['hue=h='+String(i?110:12),'drawgrid=w=80:h=60:t=1:c=white@0.12','drawbox=x=4:y=4:w=312:h=232:c='+accent+':t=4'].join(',');
   await run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-y','-f','lavfi','-i',art?'color=c='+bg+':s=320x240':'testsrc2=s=320x240:r=15',
    '-vf',filter,...(art?['-frames:v','1','-threads','1']:['-t','20','-an','-c:v','libx264','-preset','ultrafast','-threads','1']),file],{timeout:45000,maxBuffer:1024*1024});
   grants.push({id:'fixture-'+kind+i,entrantKey:'C64:fiction'+i,gameSlug:'fiction'+i,kind,status:'approved',revoked:false,path,
    sha256:createHash('sha256').update(await readFile(file)).digest('hex'),reviewRef:'synthetic-review',reviewerId:'synthetic-reviewer',holderRef:'synthetic-holder',evidenceRef:'synthetic-only',
    reviewedAt:0,validFrom:0,expiresAt:1000,scopes:['shorts','landscape','thumbnail'],gameVisualRights:'verified',captureRights:'verified',artworkRights:'verified',audioPolicy:'strip',startMs:1000,durationMs:16000});
  }
  const current={catalogue,draftVotingSource,ledger:{schemaVersion:1,grants},state:createTournament({id:'synthetic-cup',genre:'arcade',entrants:catalogue.map(g=>'C64:'+g.id)}),stateRevision:'fixture-r1',rightsRevision:'fixture-l1'};
  return await renderStagedRehearsal({root,matchId:'R1M1',readCurrent:async()=>structuredClone(current),clock:()=>1,through:500});
 }finally{await rm(root,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=await runSyntheticStagedRehearsal({draftVotingSource:process.argv.includes('--website-draft')?'website-member':'youtube-comments'});
 try{console.log(JSON.stringify(result,null,2));}
 finally{if(!process.argv.includes('--keep-local'))await rm(result.directory,{recursive:true,force:true});}
}
