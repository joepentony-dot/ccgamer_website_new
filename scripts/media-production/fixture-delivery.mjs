// Shared private fixture handoff, NOT a publisher, queue, permission grant or
// production storage owner. Local filesystem only; no external transport.
import {createHash} from 'node:crypto';
import {constants} from 'node:fs';
import {open,lstat,realpath,mkdtemp,writeFile,rename,rm,readdir} from 'node:fs/promises';
import {join,isAbsolute} from 'node:path';
const fail=m=>{throw new Error(m);};
const hash=b=>createHash('sha256').update(b).digest('hex');
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const id=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,160}$/.test(x);
const int=(x,min,max)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
const validText=(x,max)=>typeof x==='string'&&x.length>0&&Array.from(x).length<=max&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x);
const MAX=40*1024*1024;
function canonicalFile(f){
 if(!f||!(/^[a-z0-9-]{1,48}\.mp4$/.test(f.filename)&&f.type==='video'||/^[a-z0-9-]{1,48}\.png$/.test(f.filename)&&f.type==='image')||
    !int(f.bytes,1,MAX)||!digest(f.sha256)||!int(f.width,1,4096)||!int(f.height,1,4096)||f.audioStreams!==0||
    (f.type==='video'?!int(f.durationMs,1,120000):f.durationMs!==undefined))fail('Invalid silent fixture delivery file');
 return {filename:f.filename,type:f.type,width:f.width,height:f.height,...(f.type==='video'?{durationMs:f.durationMs}:{}),bytes:f.bytes,sha256:f.sha256,audioStreams:0};
}
export function fixtureDeliveryManifest({project,identity,render,metadata,sourceDigests}){
 if(!['showdown','music-challenge'].includes(project)||!Array.isArray(identity)||identity.length!==3||
    !id(identity[0])||!id(identity[1])||!int(identity[2],1,10000)||render?.fixture!==true||render.publishEnabled!==false||
    !Array.isArray(render.files)||render.files.length!==3||!Array.isArray(sourceDigests)||!sourceDigests.length||sourceDigests.length>16||
    !validText(metadata?.title,100)||!validText(metadata.description,5000)||!validText(metadata.pinnedComment,5000)||metadata.deadline!==null||
    (project==='showdown'&&!['youtube-comments','website-member'].includes(metadata.votingSource)))fail('Invalid fixture handoff');
 const files=render.files.map(canonicalFile).sort((a,b)=>a.filename.localeCompare(b.filename,'en'));
 if(new Set(files.map(f=>f.filename)).size!==files.length||new Set(files.map(f=>f.sha256)).size!==files.length||
    files.filter(f=>f.type==='video').length!==2||files.filter(f=>f.type==='image').length!==1)fail('Ambiguous fixture outputs');
 const sources=sourceDigests.map(s=>{
  if(!id(s.role)||!digest(s.sha256))fail('Invalid source digest');
  return {role:s.role,sha256:s.sha256};
 }).sort((a,b)=>a.role.localeCompare(b.role,'en'));
 if(new Set(sources.map(s=>s.role)).size!==sources.length)fail('Ambiguous source roles');
 const jobKey=hash(JSON.stringify([project,...identity]));
 const body={schemaVersion:1,mode:'private-fixture-delivery',project,identity:[...identity],jobKey,publishEnabled:false,
    metadata:{...(project==='showdown'?{votingSource:metadata.votingSource}:{}),title:metadata.title,description:metadata.description,pinnedComment:metadata.pinnedComment,deadline:null},sources,files};
 return {...body,manifestDigest:hash(JSON.stringify(body))};
}
async function checkedBytes(path,file){
 // No symlinks at file leaf; bounded size before read. Parent roots are locally
 // trusted private directories, not an adversarial multi-tenant sandbox.
 const h=await open(path,constants.O_RDONLY|constants.O_NOFOLLOW);
 try{
  const st=await h.stat();if(!st.isFile()||st.size!==file.bytes)fail('Fixture file size mismatch');
  const buffer=Buffer.alloc(file.bytes+1);let offset=0;
  while(offset<buffer.length){const {bytesRead}=await h.read(buffer,offset,buffer.length-offset,offset);if(!bytesRead)break;offset+=bytesRead;}
  if(offset!==file.bytes||hash(buffer.subarray(0,offset))!==file.sha256)fail('Fixture artifact digest mismatch');
  return buffer.subarray(0,offset);
 }finally{await h.close();}
}
async function privateRoot(root){
 if(!isAbsolute(root))fail('Absolute private root required');
 const st=await lstat(root);
 if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0||(process.getuid&&st.uid!==process.getuid()))fail('Private owner-only root required');
 return realpath(root);
}
async function checkExisting(dir,manifest){
 const st=await lstat(dir);
 if(!st.isDirectory()||st.isSymbolicLink()||(st.mode&0o077)!==0)fail('Invalid delivery directory');
 const expected=['manifest.json',...manifest.files.map(f=>f.filename)].sort();
 if(JSON.stringify((await readdir(dir)).sort())!==JSON.stringify(expected))fail('Unexpected fixture delivery files');
 const receipt=join(dir,'manifest.json'),encoded=Buffer.from(JSON.stringify(manifest)+'\n');
 await checkedBytes(receipt,{bytes:encoded.length,sha256:hash(encoded)});
 for(const f of manifest.files)await checkedBytes(join(dir,f.filename),f);
}
export async function stageFixtureDelivery({root,project,identity,render,metadata,sourceDigests}){
 const base=await privateRoot(root),manifest=fixtureDeliveryManifest({project,identity,render,metadata,sourceDigests});
 const source=await privateRoot(render.directory);
 const target=join(base,manifest.jobKey),stage=await mkdtemp(join(base,'.stage-'));
 // Recheck all source bytes even on a retry; no false success from stale inputs.
 try{
  for(const f of manifest.files)await writeFile(join(stage,f.filename),await checkedBytes(join(source,f.filename),f),{mode:0o600,flag:'wx'});
  await writeFile(join(stage,'manifest.json'),JSON.stringify(manifest)+'\n',{mode:0o600,flag:'wx'});
  await checkExisting(stage,manifest);
  // Atomic promotion to a nonempty unique directory. Existing nonempty receipt
  // cannot be replaced; on conflict verify every byte and return replay or fail.
  let status='staged';
  try{
   // Reject a pre-existing empty target instead of replacing it.
   try{await lstat(target);await checkExisting(target,manifest);status='already-staged';}
   catch(e){if(e.code!=='ENOENT')throw e;}
   if(status==='staged')await rename(stage,target);
  }catch(e){
   if(!['EEXIST','ENOTEMPTY'].includes(e.code))throw e;
   await checkExisting(target,manifest);status='already-staged';
  }
  await checkExisting(target,manifest);
  return {status,manifest,directory:target,publishEnabled:false};
 }finally{await rm(stage,{recursive:true,force:true});}
}
