import {arenaScoreProfile} from '../../js/ccg-c64/arena/client/arena-score-profiles.mjs';
/** Read-only receipt/refresh evidence, not proof of native gameplay or identity.
 * Request/response order is assigned at the browser events, before async body reads.
 * Never export account details, raw payloads, attempt identifiers or nonces.
 */
const SOURCE='https://lcslgxpgmttaexsorxik.supabase.co/rest/v1/rpc/';
const SITE='https://www.cheekycommodoregamer.co.uk';
export const GAMES=Object.freeze({crossfire:'c64-crossfire-sierra-online',dropzone:'c64-dropzone',paradroid:'c64-paradroid'});
const TRUST='community-unverified';
export function hostedAcceptanceUrl(game){
 if(!Object.hasOwn(GAMES,game))throw Error('Unsupported pilot game');
 const profile=arenaScoreProfile(GAMES[game]);
 if(!profile?.catalogId)throw Error('Missing exact catalogue profile');
 // Autoload only the pinned media. Normal F1/FIRE remains user-controlled;
 // the existing server pilot entitlement is still required for disabled games.
 const url=new URL('/emulator/c64/',SITE);
 url.searchParams.set('game',profile.catalogId);
 url.searchParams.set('autoplay','1');
 if(game!=='crossfire')url.searchParams.set('arena-pilot','1');
 return url.href;
}
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const NONCE=/^[a-f0-9]{64}$/;
const exact=(v,keys)=>v!==null&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).sort().join(',')===keys.slice().sort().join(',');
const positive=n=>Number.isSafeInteger(n)&&n>0;
const nameOK=n=>typeof n==='string'&&n.trim().length>0&&n.length<=128;
const dateOK=d=>typeof d==='string'&&Number.isFinite(Date.parse(d));
export function createHostedAcceptanceEvidence(game,{publicAccess=false}={}){
 if(!Object.hasOwn(GAMES,game))throw Error('Unsupported pilot game');
 const gameKey=GAMES[game],profile=arenaScoreProfile(gameKey);
 const {minScore:min,maxScore:max,catalogId,mediaSha256,mediaBytes,finalKind}=profile;
 function validStart(p){
  return exact(p,['action','gameKey','catalogId','mediaSha256','mediaBytes','rulesVersion','board','publishName'])&&
   p.gameKey===gameKey&&p.catalogId===catalogId&&p.mediaSha256===mediaSha256&&
   p.mediaBytes===mediaBytes&&p.rulesVersion===1&&p.board==='alltime'&&nameOK(p.publishName);
 }
 function validFinish(p){
  const d=p.diagnostic;
  return exact(p,['action','attemptId','nonce','score','diagnostic'])&&
   exact(d,['kind','gameId','mediaSha256','score','stableGameOverFrames','trust'])&&
   d.kind===finalKind&&d.gameId===catalogId&&d.mediaSha256===mediaSha256&&
   d.score===p.score&&d.stableGameOverFrames===25&&d.trust==='unverified-client-session';
 }
 const scoreOK=n=>Number.isSafeInteger(n)&&n>=min&&n<=max;
 let current=null,accepted=null,pendingFinish=null,board=false,best=false,attempts=0,failures=0,confirmedRuns=0,lastResponse=0,confirmed=false;
 // Compare only adjacent, fully observed runs. A matching public name is
 // a continuity check, never proof of account ownership.
 let boardRows=null,boardLimit=null,lastBoardRequest=0,lastBestRequest=0;
 let lastStartRequest=0,confirmedAt=0,streak=0,prior=null,observedBest=null,observedBestAt=null,replaced=false,retained=false;
 function breakSequence(){
  streak=0;prior=null;replaced=retained=false;
 }
 const seen=new Set();
 let pilotCheck=publicAccess||game==='crossfire'?'not-required':'unobserved',lastPilotRequest=0;
 let attemptOutcome='unobserved';
 const snapshot=()=>({game,pilotCheck,attemptOutcome,attempts,failures,confirmedRuns,consecutiveRuns:streak,bestReplaced:replaced,lowerScoreRetained:retained,accepted:accepted?{score:accepted.score,status:accepted.status,publicRankingUpdated:accepted.updated}:null,boardConfirmed:board,personalBestConfirmed:best,receiptAndRefreshConfirmed:!!accepted&&board&&best});
 // Record competing finish requests before either asynchronous reply can win.
 function noteFinishRequest({origin,url,method,body,requestOrder}){
  const p=body?.p_request;
  if(!current||origin!==SITE||url!==SOURCE+'ccg_arena_top5_attempt'||method!=='POST'||body?.p_game_key!==gameKey||
     !positive(requestOrder)||requestOrder<=current.after||p?.action!=='finish'||p.attemptId!==current.id||
     p.nonce!==current.nonce||!positive(p.score)||!scoreOK(p.score)||!validFinish(p))return;
  current.finishScore??=p.score;
  if(current.finishScore!==p.score){
   failures++;current=pendingFinish=null;attemptOutcome='finish-unconfirmed';breakSequence();
  }
 }
 function observe({origin,url,method,body,response,httpStatus,requestOrder,responseOrder}={}){
  if(origin!==SITE||method!=='POST'||typeof url!=='string'||!url.startsWith(SOURCE)||body?.p_game_key!==gameKey)return snapshot();
  const rpc=url.slice(SOURCE.length);
  if(!publicAccess&&rpc==='ccg_arena_top5_pilot_admitted'&&game!=='crossfire'){
   // Diagnostic only. Never substitute an admission check for a ranked start.
   if(exact(body,['p_game_key'])&&positive(requestOrder)&&positive(responseOrder)&&requestOrder>lastPilotRequest&&requestOrder<responseOrder&&responseOrder>lastResponse){
    lastPilotRequest=requestOrder;
    pilotCheck=httpStatus===200&&typeof response==='boolean'?(response?'admitted':'denied'):'unavailable';
   }
   return snapshot();
  }
  if(!['ccg_arena_top5_attempt','ccg_arena_top5_board','ccg_arena_top5_personal_best'].includes(rpc))return snapshot();
  if(!positive(requestOrder)||!positive(responseOrder)||requestOrder>=responseOrder||responseOrder<=lastResponse)return snapshot();
  lastResponse=responseOrder;
  const previouslyFresh=!!accepted&&board&&best;
  const ok=Number.isInteger(httpStatus)&&httpStatus>=200&&httpStatus<300;
  if(rpc==='ccg_arena_top5_attempt'&&body.p_request?.action==='start'){
   // An earlier start can complete after the player has already retried.
   // Keep the newer receipt eligible but never infer an uninterrupted
   // sequence across overlapping starts.
   if(requestOrder<=lastStartRequest){
    if(!ok)failures++;
    streak=0;replaced=retained=false; // Preserve the known best for validation.
    return snapshot();
   }
   lastStartRequest=requestOrder;
   if(!confirmed||requestOrder<=confirmedAt||!board||!best||accepted?.name!==body.p_request.publishName)breakSequence();
   else prior={name:accepted.name,score:observedBest,achievedAt:observedBestAt};
   attemptOutcome='start-unconfirmed';
   current=accepted=pendingFinish=null;confirmed=board=best=false;observedBest=observedBestAt=null;boardRows=null;boardLimit=null;
   if(!ok)breakSequence();
  }
  // A slow response must neither restore stale evidence nor invalidate a
  // newer refresh. Keep the two independent reads on separate timelines.
  if(accepted&&requestOrder>accepted.after){
   if(rpc==='ccg_arena_top5_board'&&[5,10].includes(body.p_limit)){
    if(requestOrder<=lastBoardRequest){if(!ok)failures++;return snapshot();}
    lastBoardRequest=requestOrder;
   }
   if(rpc==='ccg_arena_top5_personal_best'){
    if(requestOrder<=lastBestRequest){if(!ok)failures++;return snapshot();}
    lastBestRequest=requestOrder;
   }
  }
  if(!ok){failures++;
   if(accepted&&requestOrder>accepted.after){
    if(rpc==='ccg_arena_top5_board'&&[5,10].includes(body.p_limit)){board=false;boardRows=null;boardLimit=null;}
    if(rpc==='ccg_arena_top5_personal_best'){best=false;observedBest=observedBestAt=null;}
   }
   if(rpc!=='ccg_arena_top5_attempt'||body.p_request?.action!=='finish')return snapshot();}
  if(rpc==='ccg_arena_top5_attempt'){
   const p=body.p_request;
   if(p?.action==='start'){
    if(exact(response,['status','verification','attemptId','nonce','expiresAt','publicRankingUpdated'])&&response.status==='started'&&response.verification===TRUST&&UUID.test(response.attemptId||'')&&!seen.has(response.attemptId)&&NONCE.test(response.nonce||'')&&dateOK(response.expiresAt)&&response.publicRankingUpdated===false&&validStart(p)){
     if(seen.size>=128){failures++;return snapshot();}
     attemptOutcome='started';
     seen.add(response.attemptId);attempts++;current={id:response.attemptId,nonce:response.nonce,name:p.publishName,after:responseOrder};accepted=pendingFinish=null;board=best=confirmed=false;
    }else{failures++;breakSequence();}
   }else if(p?.action==='finish'){
    const matched=current&&requestOrder>current.after&&p.attemptId===current.id&&p.nonce===current.nonce&&positive(p.score)&&scoreOK(p.score)&&validFinish(p);
    if(matched)attemptOutcome='finish-unconfirmed';
    // Terminal status carries no score. A conflicting retry makes attribution ambiguous until the next start.
    if(matched){
     current.finishScore??=p.score;
     if(current.finishScore!==p.score){failures++;current=pendingFinish=null;breakSequence();return snapshot();}
    }
    if(matched&&ok&&exact(response,['status','attemptId','verification','publicRankingUpdated'])&&response.attemptId===current.id&&response.verification===TRUST&&['recorded','not-ranked'].includes(response.status)&&response.publicRankingUpdated===(response.status==='recorded')){
     attemptOutcome=response.status;
     accepted={score:p.score,status:response.status,updated:response.publicRankingUpdated,name:current.name,after:responseOrder};board=best=confirmed=false;current=pendingFinish=null;
    }else if(matched&&(!ok||response===null)){
     // A lost finish reply is not acceptance. Require an authoritative,
     // matching terminal status requested after this attempted finish.
     if(!pendingFinish)pendingFinish={score:p.score,after:responseOrder};
     else if(pendingFinish.score!==p.score)pendingFinish=null;
     if(ok)failures++;
    }else{if(ok)failures++;if(matched&&response?.status!=='busy')pendingFinish=null;}
   }else if(p?.action==='status'&&current&&pendingFinish&&requestOrder>pendingFinish.after&&p.attemptId===current.id&&p.nonce===current.nonce&&exact(response,['status','attemptId','verification','publicRankingUpdated'])&&response.attemptId===current.id&&response.verification===TRUST&&response.publicRankingUpdated===false){
    if(['recorded','not-ranked'].includes(response.status)){
     attemptOutcome=response.status;
     accepted={score:pendingFinish.score,status:response.status,updated:response.status==='recorded',name:current.name,after:responseOrder};board=best=confirmed=false;current=pendingFinish=null;
    }else if(['rejected','review-required','expired','cancelled'].includes(response.status)){attemptOutcome=response.status;current=pendingFinish=null;}
   }else if(p?.action==='cancel'&&current&&requestOrder>current.after&&p.attemptId===current.id&&p.nonce===current.nonce&&exact(response,['status','publicRankingUpdated'])&&response.status==='cancelled'&&response.publicRankingUpdated===false){attemptOutcome=response.status;current=pendingFinish=null;}
  }else if(accepted&&requestOrder>accepted.after&&rpc==='ccg_arena_top5_board'&&[5,10].includes(body.p_limit)){
   board=false;boardRows=null;boardLimit=null;
   if(!Array.isArray(response)||response.length>body.p_limit)return snapshot();
   const valid=response.every((r,i)=>exact(r,['displayName','score','achievedAt'])&&nameOK(r.displayName)&&scoreOK(r.score)&&dateOK(r.achievedAt)&&(!i||r.score<response[i-1].score||(r.score===response[i-1].score&&Date.parse(r.achievedAt)>=Date.parse(response[i-1].achievedAt))));
   if(!valid)return snapshot();
   boardLimit=body.p_limit;
   boardRows=response.map(r=>({displayName:r.displayName,score:r.score}));
   // A lower replay cannot displace a previously observed personal best.
   // If the player drops out of the requested board, the cutoff must explain it.
   const expected=Math.max(accepted.score,prior?.score??0);
   const listed=response.some(r=>r.displayName===accepted.name&&r.score===expected);
   const excluded=response.length===body.p_limit&&response[body.p_limit-1].score>=expected;
   board=accepted.updated
    ?accepted.score===expected&&listed
    :listed||excluded||(!prior&&response.some(r=>r.displayName===accepted.name&&r.score>expected));
  }else if(accepted&&requestOrder>accepted.after&&rpc==='ccg_arena_top5_personal_best'){
   best=exact(response,['score','achievedAt'])&&scoreOK(response.score)&&response.score>=accepted.score&&dateOK(response.achievedAt)
    &&(!prior||response.score===Math.max(prior.score,accepted.score))
    // Equal or lower runs may not rewrite the established best's achievement time.
    &&(!prior||accepted.score>prior.score||Date.parse(response.achievedAt)===prior.achievedAt);
   observedBest=best?response.score:null;
   observedBestAt=best?Date.parse(response.achievedAt):null;
  }
  if(accepted&&boardRows&&best){
   const listed=boardRows.some(r=>r.displayName===accepted.name&&r.score===observedBest);
   const excluded=boardRows.length===boardLimit&&boardRows[boardLimit-1].score>=observedBest;
   board=accepted.updated?accepted.score===observedBest&&listed:listed||excluded;
  }
  // A recovered refresh starts a new freshness interval. Do not let a
  // start requested during a failed refresh inherit the earlier boundary.
  if(accepted&&board&&best&&!previouslyFresh)confirmedAt=responseOrder;
  if(accepted&&board&&best&&!confirmed){
   if(prior&&streak>0){
    if(accepted.score>prior.score)replaced=true;
    if(accepted.score<prior.score)retained=true;
   }
   confirmed=true;confirmedRuns++;streak++;
  }
  return snapshot();
 }
 return Object.freeze({observe,snapshot,noteFinishRequest});
}


// Manual selection only. No change to receipt eligibility or pilot access.
export function freshLoadUrl(game){
 if(typeof game!=='string'||!['dropzone','paradroid','aztec'].includes(game))throw Error('Unsupported manual selection');
 const profile=arenaScoreProfile(game==='aztec'?'c64-aztec-challenge':GAMES[game]);
 if(!profile?.catalogId)throw Error('Missing exact catalogue profile');
 const url=new URL('/emulator/c64/',SITE);
 url.searchParams.set('game',profile.catalogId);
 url.searchParams.set('arena-pilot','1');
 return url.href;
}

// Public acceptance never requests a pilot or extends the game allow-list.
export function publicAcceptanceUrl(game){
 if(!Object.hasOwn(GAMES,game))throw Error('Unsupported public game');
 if(game==='crossfire')return hostedAcceptanceUrl(game);
 const url=new URL(freshLoadUrl(game));
 url.searchParams.delete('arena-pilot');
 return url.href;
}
