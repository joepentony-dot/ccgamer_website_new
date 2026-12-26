// Shared original/synthetic silent production rehearsal. This is deliberately not an
// authentic-media renderer, uploader or publishing service. No external inputs or URLs.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
const run=promisify(execFile);
const fail=message=>{throw new Error(message);};
const label=x=>typeof x==='string'&&/^[A-Za-z0-9][A-Za-z0-9 .!?-]{0,31}$/.test(x);
const presets={shorts:[1080,1920,30000],landscape:[1920,1080,42000]};
const palette={cyan:'0x56e7ef',amber:'0xffbc59',ink:'0x101a2e',white:'0xf0f4ff'};
const args=['-hide_banner','-loglevel','error','-nostdin','-y'];
async function ffmpeg(cwd,more){await run('ffmpeg',[...args,...more],{cwd,timeout:120000,maxBuffer:1024*1024});}
export function validateFixture(pack){
 if(pack?.fixture!==true||pack.publishEnabled!==false||!label(pack.brand)||!Array.isArray(pack.scenes)||
   pack.scenes.length<2||pack.scenes.length>8||!Array.isArray(pack.variants)||pack.variants.length!==2||
   pack.audio!=='none')fail('Only silent synthetic fixture packs accepted');
 const seen=new Set();
 for(const scene of pack.scenes){
  if(!label(scene?.id)||seen.has(scene.id)||!label(scene.heading)||!label(scene.line1)||!label(scene.line2)||!['cyan','amber'].includes(scene.accent))fail('Invalid synthetic scene');
  seen.add(scene.id);
 }
 const formats=new Set();
 for(const v of pack.variants){
  const p=presets[v?.format];
  if(!Array.isArray(p)||formats.has(v.format)||v.width!==p[0]||v.height!==p[1]||v.durationMs!==p[2]||
    !Array.isArray(v.segments)||v.segments.length!==seen.size)fail('Invalid output preset');
  formats.add(v.format);let end=0;const used=new Set();
  for(const s of v.segments){
   if(!Array.isArray(s)||s.length!==3||!seen.has(s[0])||used.has(s[0])||s[1]!==end||
      !Number.isSafeInteger(s[2])||s[2]%1000!==0||s[2]<=end||s[2]>v.durationMs)fail('Invalid contiguous scene timeline');
   used.add(s[0]);end=s[2];
  }
  if(end!==v.durationMs)fail('Incomplete timeline');
 }
 if(!label(pack.thumbnail?.heading)||!label(pack.thumbnail?.line1)||!label(pack.thumbnail?.line2)||
    !['cyan','amber'].includes(pack.thumbnail.accent))fail('Invalid thumbnail content');
}
async function card(cwd,scene,brand,w,h,out){
 const portrait=h>w,s=Math.min(w,h);
 const edge=Math.round(s*.075), accent=palette[scene.accent];const box=(x,y,width,height,color)=>'drawbox=x='+x+':y='+y+':w='+width+':h='+height+':color='+color+':t=fill';
 const filters=[box(0,0,w,Math.round(s*.015),accent),box(edge,Math.round(h*.22),w-2*edge,Math.round(h*.57),'0x1d2d48'),
  box(edge,Math.round(h*.22),Math.round(s*.012),Math.round(h*.57),accent),box(edge,Math.round(h*.77),w-2*edge,Math.round(s*.008),accent)];
 const texts=[[brand,.09,.025,palette.white],['SYNTHETIC DESIGN REHEARSAL',.15,.019,accent],[scene.heading,.30,.063,accent],
  [scene.line1,.46,.044,palette.white],[scene.line2,.58,.036,palette.white],['NOT A LIVE MATCH',.88,.022,'0xa9b9d4']];
 for(let i=0;i<texts.length;i++){
  const [text,y,size,color]=texts[i],file='label-'+i+'.txt';await writeFile(join(cwd,file),text,'utf8');
  // All file names are controlled. Text never enters the FFmpeg filter grammar.
  const fontSize=Math.min(Math.round(s*size),Math.floor((w-4*edge)/(Math.max(text.length,1)*.66)));
  filters.push('drawtext=font=DejaVu Sans:fontcolor='+color+':fontsize='+fontSize+':textfile='+file+':expansion=none:x=(w-tw)/2:y='+Math.round(y*h));
 }
 await ffmpeg(cwd,['-f','lavfi','-i','color=c='+palette.ink+':s='+w+'x'+h,'-vf',filters.join(','),'-frames:v','1','-threads','1',out]);
}
export async function renderFixturePack(pack){
 validateFixture(pack);
 const cwd=await mkdtemp(join(tmpdir(),'ccg-silent-fixture-'));
 try{
  const files=[];
  for(const v of pack.variants){
   const segments=[];
   for(let i=0;i<v.segments.length;i++){
    const [id,start,end]=v.segments[i],base=v.format+'-'+i,still=base+'.png',clip=base+'.mp4';
    await card(cwd,pack.scenes.find(s=>s.id===id),pack.brand,v.width,v.height,still);
    const seconds=(end-start)/1000;
    await ffmpeg(cwd,['-loop','1','-framerate','30','-i',still,'-t',String(seconds),'-vf','fade=t=in:st=0:d=0.2,format=yuv420p','-an','-c:v','libx264','-preset','ultrafast','-crf','21','-threads','2','-movflags','+faststart',clip]);
    segments.push(clip);
    await rm(join(cwd,still));
   }
   const list=v.format+'.txt';await writeFile(join(cwd,list),segments.map(x=>"file '"+x+"'").join('\n')+'\n');
   const filename=v.format+'.mp4';
   await ffmpeg(cwd,['-f','concat','-safe','1','-i',list,'-c','copy','-an','-movflags','+faststart',filename]);
   files.push({filename,width:v.width,height:v.height,durationMs:v.durationMs,type:'video'});
   for(const f of [...segments,list])await rm(join(cwd,f));
  }
  await card(cwd,pack.thumbnail,pack.brand,1280,720,'thumbnail.png');
  files.push({filename:'thumbnail.png',width:1280,height:720,type:'image'});
  const evidence=[];
  for(const file of files){
   const {stdout}=await run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file.filename],{cwd,timeout:15000,maxBuffer:1024*1024});
   const data=JSON.parse(stdout),streams=data.streams;
   if(streams.length!==1||streams[0].codec_type!=='video'||streams[0].width!==file.width||streams[0].height!==file.height)fail('Output stream mismatch');
   if(file.type==='video'&&(streams[0].codec_name!=='h264'||Math.abs(Number(data.format.duration)*1000-file.durationMs)>34||
     Number(streams[0].nb_frames)!==file.durationMs*30/1000))fail('Output video timing mismatch');
   const bytes=await readFile(join(cwd,file.filename));
   if(!bytes.length||bytes.length>40*1024*1024)fail('Output exceeds fixture size budget');
   evidence.push({...file,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),audioStreams:0});
  }
  await Promise.all(Array.from({length:6},(_,i)=>rm(join(cwd,'label-'+i+'.txt'))));
  return {directory:cwd,files:evidence,fixture:true,publishEnabled:false};
 }catch(error){await rm(cwd,{recursive:true,force:true});throw error;}
}
