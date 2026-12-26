// Private staged visual media-format inspection. No audio extraction/render/upload.
// Fixed demuxers and file-only protocol; not a hardened media sandbox.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {open} from 'node:fs/promises';
const run=promisify(execFile);
const fail=m=>{throw new Error(m);};
const png=Buffer.from([137,80,78,71,13,10,26,10]);
async function format(path,kind){
 const f=await open(path,'r');const b=Buffer.alloc(16);let bytesRead;
 try{({bytesRead}=await f.read(b,0,16,0));}finally{await f.close();}
 if(bytesRead<12)fail('Invalid visual media header');
 if(kind==='artwork'){
  if(b.subarray(0,8).equals(png))return 'png_pipe';
  if(b[0]===255&&b[1]===216&&b[2]===255)return 'jpeg_pipe';
  if(b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP')return 'webp_pipe';
 }else if(kind==='footage'&&b.toString('ascii',4,8)==='ftyp')return 'mov';
 fail('Unsupported or disguised media');
}
export async function probeVisual({path,kind,startMs,durationMs}){
 if(typeof path!=='string'||!['artwork','footage'].includes(kind))fail('Invalid visual probe input');
 const f=await format(path,kind);
 let stdout;
 try{
  ({stdout}=await run('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-f',f,...(f==='mov'?['-enable_drefs','0','-use_absolute_path','0']:[]),
    '-show_entries','stream=index,codec_type,codec_name,width,height,duration,sample_aspect_ratio:format=duration','-of','json',path],{timeout:15000,maxBuffer:256*1024}));
 }catch{fail('Media probe failed');}
 const p=JSON.parse(stdout),streams=p.streams??[],visuals=streams.filter(s=>s.codec_type==='video'),audio=streams.filter(s=>s.codec_type==='audio');
 if(visuals.length!==1||audio.length>1||streams.length!==visuals.length+audio.length)fail('Unsupported media stream layout');
 const v=visuals[0];
 if(!Number.isSafeInteger(v.width)||!Number.isSafeInteger(v.height)||v.width<160||v.height<120||v.width>4096||v.height>4096)fail('Unsupported visual dimensions');
 if(v.sample_aspect_ratio&&v.sample_aspect_ratio!=='1:1'&&v.sample_aspect_ratio!=='N/A')fail('Non-square pixels require explicit display normalization');
 if(kind==='artwork'){
  if(audio.length||!['png','mjpeg','webp'].includes(v.codec_name))fail('Invalid artwork stream');
  return {kind,width:v.width,height:v.height,codec:v.codec_name};
 }
 if(!['h264','hevc','mpeg4','av1'].includes(v.codec_name)||!Number.isSafeInteger(startMs)||startMs<0||
  !Number.isSafeInteger(durationMs)||durationMs<16000||durationMs>120000||!Number.isSafeInteger(startMs+durationMs))fail('Unsupported footage format or clip range');
 const seconds=Math.min(Number(v.duration),Number(p.format?.duration));
 if(!Number.isFinite(seconds)||seconds<=0||Math.floor(seconds*1000)<startMs+durationMs)fail('Approved clip exceeds media duration');
 return {kind,width:v.width,height:v.height,codec:v.codec_name,sourceDurationMs:Math.floor(seconds*1000),stripAudio:true};
}
