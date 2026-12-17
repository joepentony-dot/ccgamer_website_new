/** Read-only evidence collector. No credentials, raw payloads, identities or nonces in output. */
const SOURCE='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/';
const SITE='https://www.cheekycommodoregamer.co.uk';
export const GAMES=Object.freeze({crossfire:'c64-crossfire-sierra-online',dropzone:'c64-dropzone',paradroid:'c64-paradroid'});
const TRUST='community-unverified';
const integer=n=>Number.isSafeInteger(n)&&n>=0&&n<=99999999;
export function createHostedAcceptanceEvidence(game){
 const gameKey=GAMES[game];if(!gameKey)throw Error('Unsupported pilot game');
 let current=null,accepted=null,board=false,best=false,attempts=0,failures=0;
 const snapshot=()=>({game,attempts,failures,accepted:accepted?{score:accepted.score,status:accepted.status,publicRankingUpdated:accepted.updated}:null,boardConfirmed:board,personalBestConfirmed:best,receiptAndRefreshConfirmed:!!accepted&&board&&best});
 function observe({origin,url,method,body,response,httpStatus}){
  if(origin!==SITE||method!=='POST'||typeof url!=='string'||!url.startsWith(SOURCE)||body?.p_game_key!==gameKey)return snapshot();
  const rpc=url.slice(SOURCE.length);
  if(!['ccg_arena_top5_attempt','ccg_arena_top5_board','ccg_arena_top5_personal_best'].includes(rpc))return snapshot();
  if(!Number.isInteger(httpStatus)||httpStatus<200||httpStatus>=300){failures++;return snapshot();}
  if(rpc==='ccg_arena_top5_attempt'){
   const p=body.p_request;
   if(p?.action==='start'){
    if(response?.status==='started'&&response.verification===TRUST&&typeof response.attemptId==='string'&&typeof p.publishName==='string'&&p.gameKey===gameKey){
     attempts++;current={id:response.attemptId,name:p.publishName};accepted=null;board=best=false;
    }else failures++;
   }else if(p?.action==='finish'){
    if(current&&p.attemptId===current.id&&response?.attemptId===current.id&&response.verification===TRUST&&integer(p.score)&&['recorded','not-ranked'].includes(response.status)&&response.publicRankingUpdated===(response.status==='recorded')){
     accepted={score:p.score,status:response.status,updated:response.publicRankingUpdated,name:current.name};board=best=false;current=null;
    }else failures++;
   }else if(p?.action==='cancel'&&current&&p.attemptId===current.id){current=null;}
  }else if(accepted&&rpc==='ccg_arena_top5_board'&&Array.isArray(response)&&response.length<=5){
   board=accepted.updated?response.some(r=>r?.displayName===accepted.name&&r.score===accepted.score):true;
  }else if(accepted&&rpc==='ccg_arena_top5_personal_best'){
   best=integer(response?.score)&&response.score>=accepted.score&&Number.isFinite(Date.parse(response.achievedAt));
  }
  return snapshot();
 }
 return Object.freeze({observe,snapshot});
}
