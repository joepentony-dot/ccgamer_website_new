// Shared private media-byte verifier. No downloads, rights assertions, playback or publication.
// Call only after an authoritative project-specific rights check, in a controlled staging root.
import {constants} from 'node:fs';
import {open,realpath,lstat,mkdtemp,chmod,rm} from 'node:fs/promises';
import {resolve,relative,sep,join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
const fail = msg=>{throw new Error(msg);};
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const safe=x=>typeof x==='string'&&x.length<=512&&/^(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+$/.test(x)&&!x.split('/').some(p=>p==='.'||p==='..');
async function verify({root,assets,maxBytes=128*1024*1024,maxTotalBytes=256*1024*1024}={},staging){
 if(typeof root!=='string'||!Array.isArray(assets)||!assets.length||assets.length>64||
   !Number.isSafeInteger(maxBytes)||maxBytes<1||maxBytes>512*1024*1024||
   !Number.isSafeInteger(maxTotalBytes)||maxTotalBytes<1||maxTotalBytes>1024*1024*1024)fail('Invalid asset preflight limits');
 const canonical=await realpath(root);
 if(!(await lstat(canonical)).isDirectory())fail('Invalid staging root');
 const ids=new Set(),paths=new Set(),receipts=[];let total=0;
 for(const asset of assets){
  if(typeof asset?.grantId!=='string'||!asset.grantId||ids.has(asset.grantId)||!safe(asset.path)||!digest(asset.sha256)||paths.has(asset.path))fail('Invalid or duplicate approved asset identity');
  ids.add(asset.grantId);paths.add(asset.path);
  const target=resolve(canonical,asset.path);
  if(relative(canonical,target).startsWith('..'+sep)||target===canonical||await realpath(target)!==target)fail('Asset path escapes or aliases staging root');
  const f=await open(target,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  let output;
  try{
   const before=await f.stat();
   if(!before.isFile()||before.size<1||before.size>maxBytes||total+before.size>maxTotalBytes)fail('Asset is not a bounded regular file');
   const hash=createHash('sha256');let bytes=0;
   if(staging)output=await open(join(staging,'asset-'+receipts.length+'.bin'),constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL,0o600);
   for await(const chunk of f.createReadStream({autoClose:false})){
    bytes+=chunk.length;if(bytes>before.size||bytes>maxBytes||total+bytes>maxTotalBytes)fail('Asset grew during verification');
    hash.update(chunk);
    if(output){let offset=0;while(offset<chunk.length){const {bytesWritten}=await output.write(chunk,offset,chunk.length-offset);if(!bytesWritten)fail('Staging copy failed');offset+=bytesWritten;}}
   }
   const after=await f.stat();
   if(bytes!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs||
      after.ino!==before.ino||hash.digest('hex')!==asset.sha256)fail('Asset bytes do not match approved digest');
   if(output){await output.sync();await output.chmod(0o400);}
   total+=bytes;receipts.push({grantId:asset.grantId,sha256:asset.sha256,bytes});
  }finally{try{await output?.close();}finally{await f.close();}}
 }
 // A receipt describes observed bytes, not a durable authorization or proof of future immutability.
 return {version:1,assets:receipts,totalBytes:total,publishEnabled:false};
}

export async function verifyAssetBytes(options){return verify(options);}

// Scoped staged copy: hashes exactly the bytes copied, closes writers, and destroys
// staging after the trusted callback (success or failure). Not an OS sandbox.
export async function withVerifiedAssets(options,consume){
 if(typeof consume!=='function')fail('Trusted staging consumer required');
 const parent=await mkdtemp(join(tmpdir(),'ccg-verified-media-'));
 const directory=join(parent,'assets');
 const {mkdir}=await import('node:fs/promises');
 try{
  await mkdir(directory,{mode:0o700});
  const receipt=await verify(options,directory);
  const staged=receipt.assets.map((r,i)=>({grantId:r.grantId,sha256:r.sha256,path:'assets/asset-'+i+'.bin'}));
  await chmod(directory,0o500);
  const privateInputs=staged.map(r=>Object.freeze({...r,path:join(parent,r.path)}));
  const result=await consume(Object.freeze(privateInputs),structuredClone(receipt));
  // Reject even privileged/trusted consumer modifications before returning success.
  await verify({...options,root:parent,assets:staged});
  return result;
 }finally{
  try{await chmod(directory,0o700);}catch{}
  await rm(parent,{recursive:true,force:true});
 }
}
