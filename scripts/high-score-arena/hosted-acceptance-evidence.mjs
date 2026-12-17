/** Read-only receipt/refresh evidence, not proof of native gameplay or identity.
 * Request/response order is assigned at the browser events, before async body reads.
 * Never export account details, raw payloads, attempt identifiers or nonces.
 */
const SOURCE='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/';
const SITE='https://www.cheekycommodoregamer.co.uk';
export const GAMES=Object.freeze({crossfire:'c64-crossfire-sierra-online',dropzone:'c64-dropzone',paradroid:'c64-paradroid'});
const TRUST='community-unverified';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const NONCE=/^[a-f0-9]{64}$/;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys.slice().sort().join(',');
const positive=n=>Number.isSafeInteger(n)&&n>0;
const nameOK=n=>typeof n==='string'&&n.trim().length>0&&n.length<=128;
const dateOK=d=>typeof d==='string'&&Number.isFinite(Date.parse(d));
export function createHostedAcceptanceEvidence(game){
 if(!Object.hasOwn(GAMES,game))throw Error('Unsupported pilot game');
 const gameKey=GAMES[game],max=game==='crossfire'?999999:9999999,min=game==='crossfire'?0:1;
 const scoreOK=n=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 let current=null,accepted=null,board=false,best=false,attempts=0,failures=0,confirmedRuns=0,lastResponse=0,confirmed=false;
 const snapshot=()=>({game,attempts,failures,confirmedRuns,accepted:accepted?{score:accepted.score,status:accepted.status,publicRankingUpdated:accepted.updated}:null,boardConfirmed:board,personalBestConfirmed:best,receiptAndRefreshConfirmed:!!accepted&&board&&best});
 function observe({origin,url,method,body,response,httpStatus,requestOrder,responseOrder}={}){
  if(origin!==SITE||method!=='POST'||typeof url!=='string'||!url.startsWith(SOURCE)||body?.p_game_key!==gameKey)return snapshot();
  const rpc=url.slice(SOURCE.length);
  if(!['ccg_arena_top5_attempt','ccg_arena_top5_board','ccg_arena_top5_personal_best'].includes(rpc))return snapshot();
  if(!positive(requestOrder)||!positive(responseOrder)||requestOrder>=responseOrder||responseOrder<=lastResponse)return snapshot();
  lastResponse=responseOrder;
  if(!Number.isInteger(httpStatus)||httpStatus<200||httpStatus>=300){failures++;return snapshot();}
  if(rpc==='ccg_arena_top5_attempt'){
   const p=body.p_request;
   if(p?.action==='start'){
    if(exact(response,['status','verification','attemptId','nonce','expiresAt','publicRankingUpdated'])&&response.status==='started'&&response.verification===TRUST&&UUID.test(response.attemptId||'')&&NONCE.test(response.nonce||'')&&dateOK(response.expiresAt)&&response.publicRankingUpdated===false&&nameOK(p.publishName)&&p.gameKey===gameKey){
     attempts++;current={id:response.attemptId,nonce:response.nonce,name:p.publishName,after:responseOrder};accepted=null;board=best=confirmed=false;
    }else failures++;
   }else if(p?.action==='finish'){
    if(current&&requestOrder>current.after&&p.attemptId===current.id&&p.nonce===current.nonce&&exact(response,['status','attemptId','verification','publicRankingUpdated'])&&response.attemptId===current.id&&response.verification===TRUST&&scoreOK(p.score)&&['recorded','not-ranked'].includes(response.status)&&response.publicRankingUpdated===(response.status==='recorded')){
     accepted={score:p.score,status:response.status,updated:response.publicRankingUpdated,name:current.name,after:responseOrder};board=best=confirmed=false;current=null;
    }else failures++;
   }else if(p?.action==='cancel'&&current&&requestOrder>current.after&&p.attemptId===current.id&&p.nonce===current.nonce&&exact(response,['status','publicRankingUpdated'])&&response.status==='cancelled'&&response.publicRankingUpdated===false){current=null;}
  }else if(accepted&&requestOrder>accepted.after&&rpc==='ccg_arena_top5_board'&&body.p_limit===5&&Array.isArray(response)&&response.length<=5){
   const valid=response.every((r,i)=>exact(r,['displayName','score','achievedAt'])&&nameOK(r.displayName)&&scoreOK(r.score)&&dateOK(r.achievedAt)&&(!i||r.score<response[i-1].score||(r.score===response[i-1].score&&Date.parse(r.achievedAt)>=Date.parse(response[i-1].achievedAt))));
   board=valid&&(accepted.updated?response.some(r=>r.displayName===accepted.name&&r.score===accepted.score):response.some(r=>r.displayName===accepted.name&&r.score>=accepted.score)||(response.length===5&&response[4].score>=accepted.score));
  }else if(accepted&&requestOrder>accepted.after&&rpc==='ccg_arena_top5_personal_best'){
   best=exact(response,['score','achievedAt'])&&scoreOK(response.score)&&response.score>=accepted.score&&dateOK(response.achievedAt);
  }
  if(accepted&&board&&best&&!confirmed){confirmed=true;confirmedRuns++;}
  return snapshot();
 }
 return Object.freeze({observe,snapshot});
}
