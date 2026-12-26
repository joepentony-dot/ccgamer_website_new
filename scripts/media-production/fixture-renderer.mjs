// Shared original/synthetic silent production rehearsal. This is deliberately not an
// publishing service. Optional staged visual inputs are for synthetic private rehearsal only.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';
import {probeVisual} from './probe-visual.mjs';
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
// Exact four visual inputs from the scoped staging consumer. No arbitrary URLs,
 // demuxers, filter strings or audio sources accepted. Fixture flag is not authorization.
export async function validateStagedFixture(pack,visuals){
 validateFixture(pack);
 if(!Array.isArray(visuals)||visuals.length!==4)fail('Expected four staged visual inputs');
 const map=new Map();
 for(const v of visuals){
  const key=v?.choice+':'+v?.kind;
  if(!['A:artwork','B:artwork','A:footage','B:footage'].includes(key)||map.has(key)||
     typeof v.path!=='string'||!isAbsolute(v.path)||typeof v.sha256!=='string'||!(/^[a-f0-9]{64}$/).test(v.sha256))fail('Invalid staged visual identity');
  const media=await probeVisual({path:v.path,kind:v.kind,startMs:v.startMs,durationMs:v.durationMs});
  map.set(key,{...v,...media});
 }
 if(pack.scenes.length!==4||!['intro','A','B','vote'].every(id=>pack.scenes.some(s=>s.id===id)))fail('Expected exact A/B scene layout');
 for(const v of pack.variants)for(const [id,start,end] of v.segments)
  if(['A','B'].includes(id)&&end-start>map.get(id+':footage').durationMs)fail('Scene exceeds approved clip');
 return map;
}
const even=x=>Math.floor(x/2)*2;
function panels(w,h,choice){
 const portrait=h>w,edge=even(w*.075),top=even(h*.29),bottom=even(h*.75),height=bottom-top;
 if(choice)return [{choice,x:edge,y:top,w:w-2*edge,h:height}];
 if(portrait){
  const gap=even(h*.012),hh=even((height-gap)/2);
  return [{choice:'A',x:edge,y:top,w:w-2*edge,h:hh},{choice:'B',x:edge,y:top+hh+gap,w:w-2*edge,h:hh}];
 }
 const gap=even(w*.028),ww=even((w-2*edge-gap)/2);
 return [{choice:'A',x:edge,y:top,w:ww,h:height},{choice:'B',x:edge+ww+gap,y:top,w:ww,h:height}];
}
export const visualPanels=panels;
async function visualBackground(cwd,scene,brand,w,h,out,choice){
 const edge=even(w*.055),s=Math.min(w,h),accent=palette[scene.accent];
 const box=(x,y,width,height,color)=>'drawbox=x='+x+':y='+y+':w='+width+':h='+height+':color='+color+':t=fill';
 const filters=[box(0,0,w,even(s*.014),accent),box(edge,even(h*.16),w-2*edge,even(h*.09),'0x1d2d48'),
 box(edge,even(h*.79),w-2*edge,even(h*.12),'0x1d2d48')];
 for(const p of panels(w,h,choice)){
  filters.push(box(p.x-4,p.y-4,p.w+8,p.h+8,p.choice==='A'?palette.cyan:palette.amber));
 }
 const texts=[[brand,.055,.026,palette.white],['SYNTHETIC MEDIA REHEARSAL',.105,.019,accent],[scene.heading,.18,.053,accent],
 [scene.line1,.81,.030,palette.white],[scene.line2,.87,.025,palette.white],['NOT A LIVE MATCH',.945,.018,'0xa9b9d4']];
 // Thin perimeter and separate labels reserve the visual window without distorting assets.
 for(let i=0;i<texts.length;i++){
  const [text,y,size,color]=texts[i],file='label-'+i+'.txt';await writeFile(join(cwd,file),text,'utf8');
  const fontSize=Math.min(Math.round(s*size),Math.floor((w-4*edge)/(Math.max(text.length,1)*.66)));
  filters.push('drawtext=font=DejaVu Sans:fontcolor='+color+':fontsize='+fontSize+':textfile='+file+':expansion=none:x=(w-tw)/2:y='+Math.round(y*h));
 }
 await ffmpeg(cwd,['-f','lavfi','-i','color=c='+palette.ink+':s='+w+'x'+h,'-vf',filters.join(','),'-frames:v','1','-threads','1',out]);
}
function sourceArgs(v,kind){
 if(kind==='footage')return ['-protocol_whitelist','file,pipe','-f','mov','-enable_drefs','0','-use_absolute_path','0','-ss',String(v.startMs/1000),'-i',v.path];
 const format={png:'png_pipe',mjpeg:'jpeg_pipe',webp:'webp_pipe'}[v.codec];
 if(!format)fail('Unsupported staged artwork codec');
 return ['-protocol_whitelist','file,pipe','-f',format,'-i',v.path];
}
async function composite(cwd,scene,brand,w,h,out,visuals,seconds){
 const choice=['A','B'].includes(scene.id)?scene.id:null,kind=choice?'footage':'artwork';
 const background='visual-background.png';await visualBackground(cwd,scene,brand,w,h,background,choice);
 const rects=panels(w,h,choice),input=['-loop','1','-framerate','30','-i',background],filters=[];
 let previous='[0:v]';
 for(let i=0;i<rects.length;i++){
  const p=rects[i],v=visuals.get(p.choice+':'+kind);
  input.push(...sourceArgs(v,kind));
  filters.push('['+(i+1)+':v]setpts=PTS-STARTPTS,scale='+p.w+':'+p.h+':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1,pad='+p.w+':'+p.h+':(ow-iw)/2:(oh-ih)/2:color=0x101a2e[panel'+i+']');
  const next='[layer'+i+']';
  filters.push(previous+'[panel'+i+']overlay='+p.x+':'+p.y+(kind==='footage'?':eof_action=endall:shortest=1':':eof_action=repeat:shortest=0')+next);previous=next;
 }
 filters.push(previous+(seconds?'fade=t=in:st=0:d=0.2,format=yuv420p':'format=rgb24')+'[out]');
 try{
  await ffmpeg(cwd,[...input,'-filter_complex_threads','1','-filter_complex',filters.join(';'),'-map','[out]','-an',
   ...(seconds?['-t',String(seconds),'-r','30','-c:v','libx264','-preset','ultrafast','-crf','21','-threads','2','-movflags','+faststart']:['-frames:v','1','-threads','1']),out]);
 }finally{await rm(join(cwd,background),{force:true});}
}
export async function renderFixturePack(pack,{stagedVisuals}={}){
 validateFixture(pack);
 const visuals=stagedVisuals===undefined?null:await validateStagedFixture(pack,stagedVisuals);
 const cwd=await mkdtemp(join(tmpdir(),'ccg-silent-fixture-'));
 try{
  const files=[];
  for(const v of pack.variants){
   const segments=[];
   for(let i=0;i<v.segments.length;i++){
    const [id,start,end]=v.segments[i],base=v.format+'-'+i,still=base+'.png',clip=base+'.mp4';
    const scene=pack.scenes.find(s=>s.id===id),seconds=(end-start)/1000;
    if(visuals)await composite(cwd,scene,pack.brand,v.width,v.height,clip,visuals,seconds);
    else{
     await card(cwd,scene,pack.brand,v.width,v.height,still);
     await ffmpeg(cwd,['-loop','1','-framerate','30','-i',still,'-t',String(seconds),'-vf','fade=t=in:st=0:d=0.2,format=yuv420p','-an','-c:v','libx264','-preset','ultrafast','-crf','21','-threads','2','-movflags','+faststart',clip]);
     await rm(join(cwd,still));
    }
    segments.push(clip);
   }
   const list=v.format+'.txt';await writeFile(join(cwd,list),segments.map(x=>"file '"+x+"'").join('\n')+'\n');
   const filename=v.format+'.mp4';
   await ffmpeg(cwd,['-f','concat','-safe','1','-i',list,'-c','copy','-an','-movflags','+faststart',filename]);
   files.push({filename,width:v.width,height:v.height,durationMs:v.durationMs,type:'video'});
   for(const f of [...segments,list])await rm(join(cwd,f));
  }
  if(visuals)await composite(cwd,pack.thumbnail,pack.brand,1280,720,'thumbnail.png',visuals);
  else await card(cwd,pack.thumbnail,pack.brand,1280,720,'thumbnail.png');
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
  return {directory:cwd,files:evidence,fixture:true,stagedVisuals:!!visuals,publishEnabled:false};
 }catch(error){await rm(cwd,{recursive:true,force:true});throw error;}
}
