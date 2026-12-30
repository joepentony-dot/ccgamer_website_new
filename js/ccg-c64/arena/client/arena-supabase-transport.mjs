import {readArenaRateLimit} from './arena-rate-limit.mjs';
import {ARENA_BOARD_CAPACITY} from '../arena-board-capacity.mjs';
/** Staged community top-ten transport for the existing Arena client. No auto-activation, new auth
 * client, service credentials or direct table writes. SQL remains authoritative.
 * Caller must obtain explicit name consent and await start BEFORE cold boot.
 */
import {validArenaCommunityName as validName} from '../arena-community-name.mjs?ccg_rev=20261210_top5_v4';
const SITE='https://www.cheekycommodoregamer.co.uk';
const SOURCE='https://lcslgxpgmttaexsorxik.supabase.co';
import {exactArenaScoreProfile,arenaScoreProfile} from './arena-score-profiles.mjs?ccg_rev=20261216_registry_v1';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const NONCE=/^[a-f0-9]{64}$/;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const encoder=new TextEncoder();
const TRUST='community-unverified';
const terminal=new Set(['recorded','not-ranked','rejected','review-required','expired','cancelled']);
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,keys)=>object(v)&&Object.keys(v).sort().join(',')===keys.slice().sort().join(',');

function claims(token){
 if(typeof token!=='string'||token.length>8192||!JWT.test(token))return null;
 try{const p=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');return JSON.parse(atob(p));}catch{return null;}
}
function publicKey(key){
 if(typeof key!=='string'||key.length>8192)return false;
 if(/^sb_publishable_[A-Za-z0-9_-]+$/.test(key))return true;
 const p=claims(key);return p?.role==='anon'&&p?.ref==='lcslgxpgmttaexsorxik';
}
export function sameArenaSignIn(event,binding){
 // Legacy refresh notifications carry no session. A supplied session
 // must match both identifiers, even when the account has not changed.
 if(event?.detail?.event==='TOKEN_REFRESHED'&&event.detail.session===undefined)return true;
 if(!['SIGNED_IN','TOKEN_REFRESHED'].includes(event?.detail?.event)||!binding)return false;
 const next=sessionBinding(event.detail.session);
 return !!next&&next.id===binding.id&&next.sid===binding.sid;
}
export function arenaIdentity(session){
 const b=sessionBinding(session);
 return b?{id:b.id,sid:b.sid}:null;
}
function sessionBinding(s){
 const p=claims(s?.access_token),id=s?.user?.id;
 if(!UUID.test(id||'')||p?.sub!==id||!UUID.test(p?.session_id||'')||p.role!=='authenticated'||p.aud!=='authenticated'||p.iss!==SOURCE+'/auth/v1'||!Number.isInteger(p.exp)||p.exp*1000<=Date.now())return null;
 return {id,sid:p.session_id,token:s.access_token};
}
// Profiles are existing pinned website objects; refuse unsupported profiles.

async function boundedJSON(response,cap){
 if(!response?.ok||!/^application\/json(?:;|$)/i.test(response.headers?.get('content-type')||''))return null;
 const len=response.headers.get('content-length');if(len!==null&&(!/^\d+$/.test(len)||Number(len)>cap))return null;
 if(!response.body?.getReader)return null;
 const reader=response.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let bytes=0,text='';
 try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>cap){await reader.cancel();return null;}text+=decoder.decode(value,{stream:true});}text+=decoder.decode();return JSON.parse(text);}catch{return null;}finally{reader.releaseLock();}
}
export function createArenaSupabaseTransport({enabled=false,win=globalThis.window,profile,fetchImpl=globalThis.fetch,client=null,paradroidAdmission=false,aztecAdmission=false,pilotSession=null,startIdentity=null,consentCurrent=null,refreshCurrent=()=>true}={}){
 if(enabled!==true||win?.location?.origin!==SITE||win.CCG_SUPABASE_URL?.replace(/\/$/,'')!==SOURCE||!publicKey(win.CCG_SUPABASE_ANON_KEY)||!exactArenaScoreProfile(profile,{paradroidAdmission,aztecAdmission})||typeof fetchImpl!=='function')return null;
 const pilot=pilotSession===null?null:Object.freeze({id:pilotSession?.id,sid:pilotSession?.sid});
 if(pilot&&(!['c64-dropzone','c64-paradroid','c64-aztec-challenge'].includes(profile.gameKey)||!UUID.test(pilot.id||'')||!UUID.test(pilot.sid||'')||
   (profile.gameKey==='c64-aztec-challenge'&&(aztecAdmission!==true||win.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED!==true||win.CCG_ARENA_TOP5_AZTEC_ENABLED===true))))return null;
 const withheld=Symbol('finish withheld before dispatch');
 function hasConsent(){
  try{return consentCurrent===null||consentCurrent()===true;}catch{return false;}
 }
 const key=win.CCG_SUPABASE_ANON_KEY,p=Object.freeze({...profile});let closed=false,binding=null,receipt=null,phase='idle',finishBusy=false,cancelRecovery=false,requestInFlight=false,bestPending=false,lastStatusAt=-Infinity;const active=new Set();
 // Match the ranked run's five-second minimum even after clock correction.
 const statusClock=['c64-dropzone','c64-paradroid'].includes(p.gameKey)&&typeof globalThis.performance?.now==='function'
  ?()=>globalThis.performance.now():()=>Date.now();
 const expiredRead=Symbol('settled read timed out');
 async function rpc(name,body,{auth=true,cap=4096,expectedMemberId=null,settledRead=false,recovering=false,timeoutValue=null}={}){
  if(closed)return null;
  const raw=JSON.stringify(body);if(encoder.encode(raw).length>3072)return null;
  const controller=new AbortController();active.add(controller);let dispatched=false,timedOut=false;
  const timer=setTimeout(()=>{timedOut=dispatched;controller.abort();},10000);
  try{
   const headers={'Content-Type':'application/json','apikey':key};
   // Recheck the original session for either recovery, while keeping
   // the public board anonymous even on a signed-in member's retry.
   if(auth||recovering){
    // Shared auth calls do not take a signal. Stop waiting on close or
    // the original RPC deadline without cancelling another cabinet's client.
    const {signal}=controller;
    let interrupt,result;
    const stopped=new Promise(resolve=>{interrupt=()=>resolve(null);});
    signal.addEventListener('abort',interrupt,{once:true});
    try{
     const shared=client??await Promise.race([win.ccgSupabase?.getClient?.(),stopped]);
     if(signal.aborted)return null;
     result=await Promise.race([shared?.auth?.getSession?.(),stopped]);
     if(signal.aborted)return null;
    }finally{signal.removeEventListener('abort',interrupt);}
    const s=!result?.error&&sessionBinding(result?.data?.session);
    if(!s){if(binding)close();return null;}
    if(pilot&&(s.id!==pilot.id||s.sid!==pilot.sid)){close();return null;}
    if(expectedMemberId!==null&&s.id!==expectedMemberId)return null;
    if(binding&&(binding.id!==s.id||binding.sid!==s.sid)){close();return null;}
    binding??={id:s.id,sid:s.sid};
    if(auth)headers.Authorization='Bearer '+s.token;
   }
   if(!auth&&JWT.test(key))headers.Authorization='Bearer '+key;
   // Selection can change while the original member session is resolving.
   // This guard is only for post-receipt reads, never status or cancellation.
   if(settledRead&&!refreshCurrent())return null;
   if(recovering&&!hasConsent())return null;
   // Invalidation may occur during getSession or the backoff after busy.
   // Never guard cancellation or status reads. After an ambiguous finish
   // the retry loop has already stopped and only status is permitted.
   if(body.p_request?.action==='finish'&&!hasConsent())return withheld;
   if(body.p_request?.action==='start'&&startIdentity!==null){
    const owner=startIdentity(body.p_request.publishName);
    if(!owner||owner.id!==binding?.id||owner.sid!==binding?.sid)return null;
   }
   if(closed||controller.signal.aborted)return null;
   dispatched=true;
   const result=await fetchImpl(SOURCE+'/rest/v1/rpc/'+name,{method:'POST',mode:'cors',credentials:'omit',cache:'no-store',redirect:'error',headers,body:raw,signal:controller.signal});
   const v=await boundedJSON(result,cap);
   if(timedOut&&!closed)return timeoutValue;
   if(settledRead&&(closed||!refreshCurrent()))return null;
   if(recovering&&!hasConsent())return null;
   return closed||controller.signal.aborted?null:v;
  }catch{return timedOut&&!closed?timeoutValue:null;}finally{clearTimeout(timer);active.delete(controller);}
 }
 function readResult(name,body,options){
  // Only a confirmed finish may recover. Keep the same logical read
  // and publication order. Never retry a write, refusal or invalid JSON.
  if(!['c64-dropzone','c64-paradroid'].includes(p.gameKey)||
     !['recorded','not-ranked'].includes(phase))return rpc(name,body,options);
  return rpc(name,body,{...options,settledRead:true,timeoutValue:expiredRead}).then(value=>{
   if(value!==expiredRead)return value;
   if(closed||!binding||!hasConsent()||!refreshCurrent())return null;
   return rpc(name,body,{...options,settledRead:true,recovering:true});
  });
 }
 async function attempt(body){
  if(requestInFlight||closed)return null;requestInFlight=true;
  try{
   // Only a definitive database busy receipt proves no mutation occurred.
   // Never retry a timeout, malformed reply, null, or ambiguous network error.
   for(let i=0;i<3;i++){
    const r=await rpc('ccg_arena_top5_attempt',{p_game_key:p.gameKey,p_request:body});
    if(closed||!exact(r,['status'])||r.status!=='busy'||i===2||body.action==='status')return r;
    await new Promise(resolve=>setTimeout(resolve,150*(i+1)+Math.floor(Math.random()*75)));
    if(closed)return null;
   }
  }finally{requestInFlight=false;}
  return null;
 }
 function close(){closed=true;receipt=null;binding=null;phase='closed';for(const controller of active)controller.abort();}
 const validReceipt=(r,status)=>object(r)&&r.status===status&&r.publicRankingUpdated===false;
 const trusted=r=>r?.verification===TRUST;
 const finalReply=r=>r?.attemptId===receipt?.attemptId&&trusted(r)&&['recorded','not-ranked','rejected','review-required'].includes(r.status)&&r.publicRankingUpdated===(r.status==='recorded')&&exact(r,['status','attemptId','verification','publicRankingUpdated']);
 const outcome=r=>r.status==='review-required'?'rejected':r.status;
 const simple=r=>Object.freeze({status:outcome(r),verification:TRUST,publicRankingUpdated:r.publicRankingUpdated});
 return Object.freeze({
  get enabled(){return !closed;},get phase(){return phase;},hasConsent,
  async pilotAdmitted(){
   if(!pilot||closed||requestInFlight||phase!=='idle')return false;
   requestInFlight=true;try{return await rpc('ccg_arena_top5_pilot_admitted',{p_game_key:p.gameKey},{auth:true,cap:128})===true;}finally{requestInFlight=false;}
  },
  async start({publishName,consent=false,board='alltime',challengeSlug=null}={}){
   if(closed||requestInFlight||phase!=='idle'||consent!==true||!validName(publishName)||board!=='alltime'||challengeSlug!==null)return null;
   if(startIdentity!==null){
    const owner=startIdentity(publishName);
    if(!owner||(binding&&(binding.id!==owner.id||binding.sid!==owner.sid)))return null;
    // Establish continuity before awaiting the shared client. rpc still
    // validates the actual session, pilot binding and fresh bearer each time.
    binding??={id:owner.id,sid:owner.sid};
   }
   phase='starting';const r=await attempt({action:'start',gameKey:p.gameKey,catalogId:p.catalogId,mediaSha256:p.mediaSha256,mediaBytes:p.mediaBytes,rulesVersion:1,board,publishName});
   if(closed)return null;
   const rateLimit=readArenaRateLimit(r);if(rateLimit){phase='unavailable';return rateLimit;}
   if(!validReceipt(r,'started')||!trusted(r)||!UUID.test(r.attemptId||'')||!NONCE.test(r.nonce||'')||!Number.isFinite(Date.parse(r.expiresAt))||Date.parse(r.expiresAt)<=Date.now()){phase='unavailable';return null;}
   receipt={attemptId:r.attemptId,nonce:r.nonce};phase='started';return simple(r);
  },
  async finish(final){
   if(arguments.length!==1||closed||requestInFlight||phase!=='started'||!receipt||final?.kind!==p.finalKind||final.verified!==false||final.eligibleForSubmission!==false||!Number.isInteger(final.score)||final.score<p.minScore||final.score>p.maxScore||final.stableFrames!==25)return null;
   phase='finishing';const r=await attempt({action:'finish',...receipt,score:final.score,diagnostic:{kind:p.finalKind,gameId:p.catalogId,mediaSha256:p.mediaSha256,score:final.score,stableGameOverFrames:25,trust:'unverified-client-session'}});
   if(closed)return null;
   if(r===withheld){phase='finish-withheld';return null;}
   if(exact(r,['status'])&&r.status==='busy'){finishBusy=true;phase='busy';return Object.freeze({status:'busy',verification:TRUST,publicRankingUpdated:false});}
   if(!finalReply(r)){phase='unknown';return null;}
   phase=outcome(r);receipt=null;return simple(r);
  },
  async status(){
   const tick=statusClock();
   if(closed||!receipt||phase!=='unknown'||requestInFlight||!Number.isFinite(tick)||tick-lastStatusAt<5000)return null;
   lastStatusAt=tick;const r=await attempt({action:'status',...receipt});
   if(closed||!r||r.attemptId!==receipt.attemptId||!trusted(r)||r.publicRankingUpdated!==false||!exact(r,['status','attemptId','verification','publicRankingUpdated']))return null;
   // Only a definitive failed finish permits nonce-bound cancellation.
   // A possibly committed finish stays status-only even if status is started.
   if(r.status==='started'&&(finishBusy||cancelRecovery)){phase='busy';return simple(r);}
   if(!terminal.has(r.status))return null;
   phase=outcome(r);receipt=null;return simple(r);
  },
  async cancel({recover=false}={}){
   if(closed||requestInFlight||!['started','busy','finish-withheld'].includes(phase)||!receipt)return false;
   cancelRecovery ||= recover===true;phase='cancelling';const r=await attempt({action:'cancel',...receipt});if(closed)return false;
   if(validReceipt(r,'cancelled')&&exact(r,['status','publicRankingUpdated'])){receipt=null;phase='cancelled';return true;}
   // Keep the private receipt for status recovery after a definitive busy finish or zero-only cancellation.
   if(finishBusy||cancelRecovery){phase='unknown';return false;}
   receipt=null;phase='cancelled';return false;
  },
  async board(limit=ARENA_BOARD_CAPACITY){
   if(closed||requestInFlight||!Number.isInteger(limit)||limit<1||limit>ARENA_BOARD_CAPACITY)return null;
   requestInFlight=true;let r;try{r=await readResult('ccg_arena_top5_board',{p_game_key:p.gameKey,p_limit:limit},{auth:pilot!==null,cap:12288});}finally{requestInFlight=false;}
   if(closed||!Array.isArray(r)||r.length>limit)return null;const rows=[];let last=Infinity,lastTime=-Infinity;
   for(const v of r){const t=Date.parse(v?.achievedAt);if(!exact(v,['displayName','score','achievedAt'])||!Number.isInteger(v.score)||v.score<p.minScore||v.score>p.maxScore||v.score>last||!Number.isFinite(t)||(v.score===last&&t<lastTime))return null;last=v.score;lastTime=t;if(validName(v.displayName))rows.push(Object.freeze({...v}));}return Object.freeze(rows);
  },
  // Optional authenticated read; old deployments may not have this RPC.
  // Keep private best data separate from public board and diagnostic attributes.
  async personalBest({expectedMemberId=null}={}){
   // Only settled scores allow a private read alongside the board.
   const settled=phase==='recorded'||phase==='not-ranked';
   if(closed||bestPending||(!settled&&requestInFlight))return null;
   bestPending=true;
   if(!settled)requestInFlight=true;
   let r;
   try{r=await readResult('ccg_arena_top5_personal_best',{p_game_key:p.gameKey},{cap:1024,expectedMemberId});}
   finally{bestPending=false;if(!settled)requestInFlight=false;}
   if(closed||!exact(r,['score','achievedAt'])||!Number.isSafeInteger(r.score)||r.score<p.minScore||r.score>p.maxScore||!Number.isFinite(Date.parse(r.achievedAt)))return null;
   return Object.freeze({score:r.score,achievedAt:r.achievedAt});
  },
  repeatsSignIn:event=>!closed&&sameArenaSignIn(event,binding),
  close,invalidate:close
 });
}

/** Explicit restricted acceptance entry. No public flag change, guest fallback,
 * identity override or cached entitlement. Caller must mount only after the
 * server confirms admission and synchronously clear private UI on revocation.
 * A fresh page/selection is required after auth changes.
 */
export async function openArenaHostedPilot({win=globalThis.window,gameKey,aztecPilotAdmission=false,fetchImpl=globalThis.fetch,isCurrent=()=>true,onRevoked=()=>{},makeTransport=createArenaSupabaseTransport}={}){
 const flag=gameKey==='c64-dropzone'?'CCG_ARENA_TOP5_DROPZONE_ENABLED':gameKey==='c64-paradroid'?'CCG_ARENA_TOP5_PARADROID_ENABLED':gameKey==='c64-aztec-challenge'?'CCG_ARENA_TOP5_AZTEC_ENABLED':null;
 if(gameKey==='c64-aztec-challenge'&&(aztecPilotAdmission!==true||win?.CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED!==true))return null;
 if(!flag||win?.location?.origin!==SITE||!['/emulator/c64/','/emulator/c64/index.html'].includes(win.location.pathname)||win.CCG_ARENA_TOP5_ENABLED!==true||win[flag]===true||!isCurrent())return null;
 const q=new URLSearchParams(win.location.search||'');
 if(q.getAll('arena-pilot').length!==1||q.get('arena-pilot')!=='1')return null;
 let active=true,admitted=false,client=null,session=null,timer=null,checking=false,draining=false,drainTimer=null;
 const transports=new Set(),cleanup=new Set();
 const current=()=>active&&!draining&&isCurrent();
 function stopChecks(){
  win.removeEventListener?.('focus',recheck);if(timer!==null)win.clearInterval?.(timer);timer=null;
 }
 function hardDispose(){
  if(!active)return;active=false;stopChecks();
  win.removeEventListener?.('ccg:auth-changed',authChanged);
  if(drainTimer!==null)clearTimeout(drainTimer);drainTimer=null;
  cleanup.clear();for(const t of transports){transports.delete(t);try{t.close();}catch{}}
 }
 function completeCleanup(t){
  cleanup.delete(t);if(transports.delete(t)){try{t.close();}catch{}}
  if(draining&&!cleanup.size)hardDispose();
 }
 async function cancelKnown(t){
  // Never cancel an ambiguous finish, and never recover or publish a score here.
  try{if(active&&cleanup.has(t)&&t.phase==='started')await t.cancel();}catch{}
  finally{completeCleanup(t);}
 }
 function dispose({cancelUnfinished=false}={}){
  if(!active||draining)return;
  if(!cancelUnfinished||!admitted){hardDispose();return;}
  // An orderly cabinet switch may discard its own nonce-bound unfinished
  // receipt. No other calls or UI results survive teardown. Auth revocation
  // still closes every underlying handle immediately.
  draining=true;stopChecks();
  for(const t of transports){
   if(['starting','started','cancelling'].includes(t.phase))cleanup.add(t);
   else{transports.delete(t);try{t.close();}catch{}}
  }
  if(!cleanup.size){hardDispose();return;}
  drainTimer=setTimeout(hardDispose,12000);drainTimer?.unref?.();
  for(const t of cleanup)if(t.phase==='started')void cancelKnown(t);
 }
 function revoke(){const was=admitted&&active&&!draining;hardDispose();if(was){try{onRevoked();}catch{}}}
 function authChanged(e){
  // Supabase may dispatch INITIAL_SESSION / SIGNED_IN while getClient or
  // the first getSession is still resolving. Only provisionally bind a
  // valid authenticated identity; never grant admission from an event.
  if(!admitted){
   const event=e?.detail?.event,next=sessionBinding(e?.detail?.session);
   if(['INITIAL_SESSION','SIGNED_IN','TOKEN_REFRESHED'].includes(event)&&next){
    if(session&&(session.id!==next.id||session.sid!==next.sid)){revoke();return;}
    session??=next;
    return;
   }
  }
  if(!sameArenaSignIn(e,session))revoke();
 }
 async function recheck(){
  if(draining)return false;
  if(!current()){revoke();return false;}
  if(checking)return false;checking=true;let check;
  try{check=open();if(!check){if(!draining)revoke();return false;}const allowed=await check.pilotAdmitted();if(draining)return false;if(allowed!==true||!current()){revoke();return false;}return true;}
  catch{if(!draining)revoke();return false;}finally{checking=false;check?.close();}
 }
 win.addEventListener?.('ccg:auth-changed',authChanged);
 const profile=arenaScoreProfile(gameKey);
 function open(){
  if(!current()||!session||!client)return null;
  const t=makeTransport({enabled:true,win,profile,client,fetchImpl,paradroidAdmission:gameKey==='c64-paradroid',aztecAdmission:gameKey==='c64-aztec-challenge'&&aztecPilotAdmission===true,refreshCurrent:current,pilotSession:{id:session.id,sid:session.sid}});
  if(!t)return null;
  transports.add(t);
  function close(){if(cleanup.has(t))return;if(transports.delete(t))t.close();}
  const call=async(method,args)=>{
   if(!current()||!transports.has(t)){close();return null;}
   let result;
   try{result=await t[method](...args);}
   finally{
    // Pending starts can commit after a cabinet switch. Cancel only a
    // definitively acknowledged, still-started nonce on the original handle.
    if(draining&&cleanup.has(t)){
     if(method==='start')void cancelKnown(t);
     else if(method==='cancel')completeCleanup(t);
    }
   }
   if(!current()||!transports.has(t)){close();return null;}
   return result;
  };
  return Object.freeze({get enabled(){return current()&&t.enabled;},get phase(){return t.phase;},repeatsSignIn:event=>current()&&transports.has(t)&&sameArenaSignIn(event,session),pilotAdmitted:()=>call('pilotAdmitted',[]),start:(...args)=>call('start',args),finish:(...args)=>call('finish',args),status:(...args)=>call('status',args),cancel:(...args)=>call('cancel',args),board:(...args)=>call('board',args),personalBest:(...args)=>call('personalBest',args),close,invalidate:close});
 }
 try{
  client=await win.ccgSupabase?.getClient?.();
  const first=await client?.auth?.getSession?.();
  const observed=!first?.error&&sessionBinding(first?.data?.session);
  if(!observed||!current()||(session&&(session.id!==observed.id||session.sid!==observed.sid)))return null;
  session=observed;
  const check=open();if(!check)return null;
  let allowed=false;try{allowed=await check.pilotAdmitted();}finally{check.close();}
  if(!allowed||!current())return null;
  const again=await client.auth.getSession();
  const next=!again?.error&&sessionBinding(again?.data?.session);
  if(!next||next.id!==session.id||next.sid!==session.sid||!current())return null;
  admitted=true;
  win.addEventListener?.('focus',recheck);timer=win.setInterval?.(()=>void recheck(),30000)??null;
  return Object.freeze({get active(){return current();},makeTransport:open,dispose,recheck});
 }catch{return null;}finally{if(!admitted)dispose();}
}
