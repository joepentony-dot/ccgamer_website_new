// Local Streamer.bot process-action adapter. No credentials in arguments/output,
// no external hosts, no automatic retry or retrieval of a replacement revision.
import {pathToFileURL} from 'node:url';
import {validateCue} from './broadcast-fixture.mjs';
const fail=m=>{throw new Error(m);};
export async function sendBroadcastAction({base,action,expectedRevision,token}){
 let url;try{url=new URL(base);}catch{fail('Invalid local relay URL');}
 if(url.protocol!=='http:'||!['127.0.0.1','localhost'].includes(url.hostname)||!url.port||
    url.username||url.password||url.pathname!=='/'||url.search||url.hash)fail('Explicit loopback relay port required');
 if(!['hold','reveal','clear'].includes(action)||!Number.isSafeInteger(expectedRevision)||expectedRevision<0||
    typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token))fail('Explicit action, revision and restricted token required');
 const response=await fetch(new URL('/action',url),{method:'POST',redirect:'error',signal:AbortSignal.timeout(2500),
  headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({action,expectedRevision})});
 if(!response.ok)fail(response.status===409?'Staged result or revision changed; inspect relay before retry':'Local action rejected ('+response.status+')');
 const r=await response.json();
 if(r?.revision!==expectedRevision+1)fail('Unexpected relay acknowledgement');
 const cue=r.cue===null?null:validateCue(r.cue);
 if(action==='clear'?cue!==null:!cue||(action==='reveal'?!cue.reveal:cue.reveal))fail('Unexpected presentation acknowledgement');
 return {revision:r.revision,match:cue?.match??null,attempt:cue?.attempt??null,status:cue?.status??'cleared',synthetic:true};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [base,action,revision]=process.argv.slice(2);
 try{
  if(!/^(0|[1-9][0-9]*)$/.test(revision??''))fail('Usage: broadcast-action.mjs LOOPBACK_BASE hold|reveal|clear EXPECTED_REVISION');
  console.log(JSON.stringify(await sendBroadcastAction({base,action,expectedRevision:Number(revision),token:process.env.CCG_SHOWDOWN_ACTION_TOKEN})));
 }catch(e){console.error(e.message);process.exitCode=1;}
}
