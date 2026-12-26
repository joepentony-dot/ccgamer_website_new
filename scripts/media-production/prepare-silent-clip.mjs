// Shared private editor: only verified local bytes and a reviewed range.
// No retrieval, audio output, licence claims, upload, or deployment.
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {createHash} from 'node:crypto';
import {open,lstat,realpath,mkdtemp,writeFile,rename,rm,readdir} from 'node:fs/promises';
import {constants} from 'node:fs';
import {join,isAbsolute,relative,sep} from 'node:path';
import {withVerifiedAssets,verifyAssetBytes} from './asset-preflight.mjs';
import {probeVisual} from './probe-visual.mjs';
const run=promisify(execFile),fail=m=>{throw new Error(m);};
const hash=b=>createHash('sha256').update(b).digest('hex');
const MAX=64*1024*1024;
const inside=(parent,child)=>{const r=relative(parent,child);return r===''||(!isAbsolute(r)&&r!=='..'&&!r.startsWith('..'+sep));};
async function privateDir(path){
 if(!isAbsolute(path))fail('Absolute owner-only media root required');
 const st=await lstat(path);
 if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))fail('Owner-only media root required');
 const canonical=await realpath(path);
 if(canonical!==path)fail('Media root alias refused');
 return canonical;
}
async function inspectOutput(directory,durationMs){
 const file=join(directory,'clip.mp4'),h=await open(file,constants.O_RDONLY|constants.O_NOFOLLOW);
 let bytes,sha256;
 try{
  const before=await h.stat();if(!before.isFile()||before.size<1||before.size>MAX)fail('Invalid clip size');
  bytes=before.size;const digest=createHash('sha256');let seen=0;
  for await(const chunk of h.createReadStream({autoClose:false})){seen+=chunk.length;if(seen>bytes)fail('Clip grew');digest.update(chunk);}
  const after=await h.stat();if(seen!==bytes||after.size!==bytes||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs)fail('Clip changed');
  sha256=digest.digest('hex');
 }finally{await h.close();}
 const visual=await probeVisual({path:file,kind:'footage',startMs:0,durationMs});
 const {stdout}=await run('ffprobe',['-v','error','-protocol_whitelist','file,pipe','-f','mov','-enable_drefs','0','-use_absolute_path','0','-show_entries','stream=codec_type:format=duration','-of','json',file],{timeout:15000,maxBuffer:256*1024});
 const p=JSON.parse(stdout);
 if(p.streams?.length!==1||p.streams[0].codec_type!=='video'||Math.round(Number(p.format?.duration)*1000)!==durationMs||visual.sourceDurationMs!==durationMs)fail('Clip duration or silence mismatch');
 return {filename:'clip.mp4',bytes,sha256,width:visual.width,height:visual.height,durationMs,audioStreams:0};
}
// The caller must already have checked authoritative rights. checkCurrent is
// a trusted recheck, not proof if supplied by an untrusted client.
export async function prepareSilentClip({sourceRoot,outputRoot,repositoryRoot,asset,identity,startMs,durationMs,checkCurrent}){
 if(typeof checkCurrent!=='function'||!Array.isArray(identity)||identity.length!==2||identity.some(x=>typeof x!=='string'||!/^[A-Za-z0-9:_-]{1,200}$/.test(x))||
    !Number.isSafeInteger(startMs)||startMs<0||!Number.isSafeInteger(durationMs)||durationMs<16000||durationMs>120000||durationMs%1000!==0||!Number.isSafeInteger(startMs+durationMs))fail('Reviewed whole-second clip range required');
 const source=await privateDir(sourceRoot),output=await privateDir(outputRoot);
 if(typeof repositoryRoot!=='string'||!isAbsolute(repositoryRoot))fail('Repository root required');
 const repo=await realpath(repositoryRoot);
 if(inside(repo,source)||inside(source,repo)||inside(repo,output)||inside(output,repo)||inside(source,output)||inside(output,source))fail('Use separate private media roots outside the repository');
 const body={schemaVersion:1,identity:[...identity],sourceSha256:asset?.sha256,startMs,durationMs,normalization:'silent-h264-30fps-v1'};
 const jobKey=hash(JSON.stringify(body)),target=join(output,jobKey),stage=await mkdtemp(join(output,'.clip-'));
 const manifestFor=file=>({...body,jobKey,file,requiresDerivativeRightsReview:true,publishEnabled:false});
 const existing=async()=>{
  const st=await lstat(target);
  if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)fail('Invalid clip cache directory');
  if(JSON.stringify((await readdir(target)).sort())!==JSON.stringify(['clip.mp4','manifest.json']))fail('Unexpected clip cache contents');
  const file=await inspectOutput(target,durationMs),manifest=manifestFor(file);
  // Compare bounded bytes rather than trusting cached claims.
  const encoded=Buffer.from(JSON.stringify(manifest)+'\n');
  await verifyAssetBytes({root:output,assets:[{grantId:'receipt',path:jobKey+'/manifest.json',sha256:hash(encoded)}],maxBytes:16384});
  return manifest;
 };
 try{
  await checkCurrent();
  const result=await withVerifiedAssets({root:source,assets:[asset],maxBytes:512*1024*1024,maxTotalBytes:512*1024*1024},async(inputs)=>{
   await checkCurrent();
   await probeVisual({path:inputs[0].path,kind:'footage',startMs,durationMs});
   try{const manifest=await existing();await checkCurrent();return {status:'already-prepared',directory:target,manifest};}
   catch(e){if(e.code!=='ENOENT')throw e; // Missing target only, not an incomplete existing cache.
    try{await lstat(target);fail('Incomplete clip cache');}catch(err){if(err.code!=='ENOENT')throw err;}
   }
   await run('ffmpeg',['-hide_banner','-loglevel','error','-nostdin','-n','-protocol_whitelist','file,pipe','-f','mov','-enable_drefs','0','-use_absolute_path','0',
    '-ss',(startMs/1000).toFixed(3),'-i',inputs[0].path,'-t',(durationMs/1000).toFixed(3),'-map','0:v:0','-an','-sn','-dn','-map_metadata','-1','-map_chapters','-1',
    '-vf','pad=ceil(iw/2)*2:ceil(ih/2)*2,setsar=1','-r','30','-c:v','libx264','-preset','fast','-crf','20','-maxrate','4M','-bufsize','8M','-pix_fmt','yuv420p','-threads','2','-movflags','+faststart','-fs',String(MAX),join(stage,'clip.mp4')],{timeout:180000,maxBuffer:1024*1024});
   const file=await inspectOutput(stage,durationMs),manifest=manifestFor(file);
   await writeFile(join(stage,'manifest.json'),JSON.stringify(manifest)+'\n',{mode:0o600,flag:'wx'});
   await checkCurrent();
   return {status:'prepared',directory:target,manifest};
  });
  // Only promote after the existing scoped staging helper has rechecked every source byte.
  await checkCurrent();
  if(result.status==='already-prepared')return result;
  try{
   try{await lstat(target);return {status:'already-prepared',directory:target,manifest:await existing()};}catch(e){if(e.code!=='ENOENT')throw e;try{await lstat(target);fail('Incomplete clip cache');}catch(err){if(err.code!=='ENOENT')throw err;}}
   await rename(stage,target);
  }catch(e){if(!['ENOTEMPTY','EEXIST'].includes(e.code))throw e;return {status:'already-prepared',directory:target,manifest:await existing()};}
  return result;
 }finally{await rm(stage,{recursive:true,force:true});}
}
