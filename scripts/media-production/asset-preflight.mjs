// Shared private media-byte verifier. No downloads, rights assertions, playback or publication.
// Call only after an authoritative project-specific rights check, in a controlled staging root.
import {constants} from 'node:fs';
import {open,realpath,lstat} from 'node:fs/promises';
import {resolve,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
const fail = msg=>{throw new Error(msg);};
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const safe=x=>typeof x==='string'&&x.length<=512&&/^(?:[A-Za-z0-9_-]+\/)+[A-Za-z0-9_.-]+$/.test(x)&&!x.split('/').some(p=>p==='.'||p==='..');
export async function verifyAssetBytes({root,assets,maxBytes=128*1024*1024,maxTotalBytes=256*1024*1024}={}){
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
  try{
   const before=await f.stat();
   if(!before.isFile()||before.size<1||before.size>maxBytes||total+before.size>maxTotalBytes)fail('Asset is not a bounded regular file');
   const hash=createHash('sha256');let bytes=0;
   for await(const chunk of f.createReadStream({autoClose:false})){
    bytes+=chunk.length;if(bytes>before.size||bytes>maxBytes||total+bytes>maxTotalBytes)fail('Asset grew during verification');
    hash.update(chunk);
   }
   const after=await f.stat();
   if(bytes!==before.size||after.size!==before.size||after.mtimeMs!==before.mtimeMs||after.ctimeMs!==before.ctimeMs||
      after.ino!==before.ino||hash.digest('hex')!==asset.sha256)fail('Asset bytes do not match approved digest');
   total+=bytes;receipts.push({grantId:asset.grantId,sha256:asset.sha256,bytes});
  }finally{await f.close();}
 }
 // A receipt describes observed bytes, not a durable authorization or proof of future immutability.
 return {version:1,assets:receipts,totalBytes:total,publishEnabled:false};
}
