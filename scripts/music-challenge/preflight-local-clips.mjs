// Offline operator preflight. No network, playback, storage, or publication.
// The operator must supply only locally authorised material in a private directory.
import {constants} from 'node:fs';
import {open,realpath,stat,readFile} from 'node:fs/promises';
import {isAbsolute,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {auditRights} from './catalogue-rights.mjs';
import {qualifySuppliedClips} from './verify-clip-bytes.mjs';
const MAX_FILE=15*48000*2*2+44,MAX_TOTAL=64*1024*1024,MAX_CLIPS=64;
export async function preflightLocalClips(records,ledger,{scope,asOf,directory,platform,rounds=5}={}){
  if(typeof directory!=='string'||!isAbsolute(directory))throw new TypeError('Absolute private clip directory required');
  const dir=await realpath(directory);
  if(dir!==directory||(await stat(dir)).isDirectory()!==true)throw new TypeError('Canonical private clip directory required');
  if(typeof constants.O_NOFOLLOW!=='number'||typeof constants.O_NONBLOCK!=='number')
    throw new Error('Safe local file opening unsupported');
  const audit=auditRights(records,ledger,{scope,asOf});
  if(audit.eligible.length>MAX_CLIPS)throw new RangeError('Batch exceeds 64 clips; reduce reviewed input');
  const clips=new Map(),unreadable=[];let total=0;
  for(const row of audit.eligible){
    // File name comes only from the audited SHA-256, never a clip ID or URL.
    let file;
    try{
      file=await open(join(dir,row.sha256+'.wav'),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
      const info=await file.stat();
      if(!info.isFile()||info.size<44||info.size>MAX_FILE){
        unreadable.push({clipId:row.clipId,reason:'file-type-or-size'});continue;
      }
      if(total+info.size>MAX_TOTAL)throw new RangeError('Batch byte limit exceeded');
      const bytes=Buffer.alloc(info.size);
      let offset=0;
      while(offset<bytes.length){
        const {bytesRead}=await file.read(bytes,offset,bytes.length-offset,offset);
        if(!bytesRead)break;
        offset+=bytesRead;
      }
      const after=await file.stat();
      if(offset!==bytes.length||after.size!==info.size||after.mtimeMs!==info.mtimeMs||
        after.ctimeMs!==info.ctimeMs){unreadable.push({clipId:row.clipId,reason:'file-changed-during-read'});continue;}
      total+=bytes.length;clips.set(row.clipId,bytes);
    }catch(error){
      if(error instanceof RangeError)throw error;
      unreadable.push({clipId:row.clipId,reason:error.code==='ENOENT'?'missing-local-file':'unavailable-local-file'});
    }finally{await file?.close();}
  }
  const result=qualifySuppliedClips(records,ledger,{scope,asOf,clips,platform,rounds});
  const reasons=new Map(unreadable.map(r=>[r.clipId,r.reason]));
  return Object.freeze({...result,byteBlocked:Object.freeze(result.byteBlocked.map(r=>Object.freeze(
    reasons.has(r.clipId)?{clipId:r.clipId,reason:reasons.get(r.clipId)}:r)))});
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    const [scope,asOf,cataloguePath,directory,...extra]=process.argv.slice(2);
    if(extra.length||!scope||!asOf||!cataloguePath||!directory)throw new TypeError('Invalid arguments');
    const records=JSON.parse(await readFile(cataloguePath,'utf8'));
    const ledger=JSON.parse(await readFile(new URL('./rights-ledger.json',import.meta.url),'utf8'));
    const result=await preflightLocalClips(records,ledger,{scope,asOf,directory});
    console.log(JSON.stringify(result,null,2));
    // Distinguish a completed but blocked audit from a ready offline pool.
    process.exitCode=result.offlinePoolReady?0:2;
  }catch{
    console.error('Offline preflight failed; verify arguments, inputs and private directory. No release authorised.');
    process.exitCode=1;
  }
}
