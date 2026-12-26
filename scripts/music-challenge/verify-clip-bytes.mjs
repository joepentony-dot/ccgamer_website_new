// Offline release preflight only. Does not fetch, persist, play, or publish audio.
// Only explicitly supplied local bytes are considered. Metadata alone is not clearance.
import {createHash} from 'node:crypto';
import {auditRights,questionPool} from './catalogue-rights.mjs';
const MAX_BYTES=15*48000*2*2+44;
const failure=reason=>Object.freeze({verified:false,reason});
export function inspectPcmWave(bytes){
  // Deliberately accept only canonical PCM WAV with one fmt and one data chunk.
  // Other valid encodings/metadata require separate decoder qualification.
  if(!Buffer.isBuffer(bytes)||bytes.length<44||bytes.length>MAX_BYTES)return failure('invalid-byte-size');
  if(bytes.toString('latin1',0,4)!=='RIFF'||bytes.toString('latin1',8,12)!=='WAVE'||
    bytes.readUInt32LE(4)!==bytes.length-8||bytes.toString('latin1',12,16)!=='fmt '||
    bytes.readUInt32LE(16)!==16||bytes.readUInt16LE(20)!==1||
    bytes.toString('latin1',36,40)!=='data'||bytes.readUInt32LE(40)!==bytes.length-44)
    return failure('unsupported-wave-layout');
  const channels=bytes.readUInt16LE(22),sampleRate=bytes.readUInt32LE(24),
    byteRate=bytes.readUInt32LE(28),blockAlign=bytes.readUInt16LE(32),bits=bytes.readUInt16LE(34);
  if(![1,2].includes(channels)||![16000,22050,24000,32000,44100,48000].includes(sampleRate)||
    bits!==16||blockAlign!==channels*2||byteRate!==sampleRate*blockAlign||
    (bytes.length-44)%blockAlign!==0)return failure('unsupported-pcm-format');
  const frames=(bytes.length-44)/blockAlign;
  if(frames<sampleRate||frames>15*sampleRate)return failure('duration-out-of-bounds');
  return Object.freeze({verified:true,frames,sampleRate,channels,durationMs:frames*1000/sampleRate});
}
export function qualifySuppliedClips(records,ledger,{scope,asOf,clips,platform,rounds=5}={}){
  if(!(clips instanceof Map))throw new TypeError('Explicit clip byte map required');
  // Re-audit original rights, including exact scope, expiry, revocation, and duplicates.
  // Caller-supplied audit projections or claimed hashes never grant access.
  const audit=auditRights(records,ledger,{scope,asOf});
  const verified=[],blocked=[];
  for(const row of audit.eligible){
    const supplied=clips.get(row.clipId);
    if(!Buffer.isBuffer(supplied)){blocked.push({clipId:row.clipId,reason:'missing-local-bytes'});continue;}
    if(supplied.length<44||supplied.length>MAX_BYTES){blocked.push({clipId:row.clipId,reason:'invalid-byte-size'});continue;}
    // Snapshot once to use exactly the same bytes for digest and inspection.
    const bytes=Buffer.from(supplied);
    if(createHash('sha256').update(bytes).digest('hex')!==row.sha256){
      blocked.push({clipId:row.clipId,reason:'digest-mismatch'});continue;
    }
    const parsed=inspectPcmWave(bytes);
    if(!parsed.verified){blocked.push({clipId:row.clipId,reason:parsed.reason});continue;}
    // Exact declaration comparison in integer frame arithmetic (no rounding).
    if(parsed.frames*1000!==row.clipDurationMs*parsed.sampleRate){
      blocked.push({clipId:row.clipId,reason:'duration-mismatch'});continue;
    }
    verified.push(row);
  }
  const pool=questionPool({...audit,eligible:verified},{platform,rounds});
  return Object.freeze({scope,asOf,metadataEligible:audit.eligible.length,metadataBlocked:audit.blocked.length,
    byteVerified:verified.length,byteBlocked:Object.freeze(blocked.map(Object.freeze)),
    distinctVerifiedGames:pool.eligibleGames,required:pool.required,offlinePoolReady:pool.ready,
    // No output paths, waveform, source, licence evidence, or permanent eligibility token.
    publicReleaseEnabled:false});
}
