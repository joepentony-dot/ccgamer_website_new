// Isolated, server-process-only rehearsal. No HTTP, production auth,
// leaderboard writer, or real game audio. Import only from trusted server code.
import {randomInt, randomUUID} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {createFixtureChallenge, ROUND_MS, PUBLIC_RELEASE_ENABLED} from './engine.mjs';
import {validFixtureMode} from './fixture-signals.mjs';

export const SESSION_TTL_MS = 5 * 60 * 1000;
export const MAX_SESSIONS = 256;
const identifier = /^[A-Za-z0-9_-]{1,96}$/;
function validId(value) {return typeof value==='string'&&identifier.test(value);}
export class SessionError extends Error {
  constructor(code) {super(code);this.name='SessionError';this.code=code;}
}
function deny(code) {throw new SessionError(code);}

/**
 * authenticate must be a synchronous trusted server-side identity resolver.
 * Its context is not a client-declared account ID. Tests use opaque identity
 * capabilities. Production requires the existing verified auth owner.
 * Single-process, synchronous transitions only: not a distributed store.
 */
export function createSessionAuthority({
  authenticate,
  clock=()=>performance.now(),
  random=()=>randomInt(0,2**32)/2**32,
  recordReceipt,
  maxSessions=MAX_SESSIONS
}={}) {
  if(typeof authenticate!=='function')throw new TypeError('Trusted identity resolver required');
  if(recordReceipt!==undefined&&typeof recordReceipt!=='function')throw new TypeError('Trusted synchronous receipt writer required');
  if(!Number.isSafeInteger(maxSessions)||maxSessions<1||maxSessions>MAX_SESSIONS)
    throw new RangeError('Invalid session capacity');
  const sessions=new Map(),requests=new Map(),active=new Map();
  let lastTime=-Infinity;
  function now() {
    const n=clock();
    if(!Number.isFinite(n)||n<0)deny('CLOCK_UNAVAILABLE');
    lastTime=Math.max(n,lastTime);
    return lastTime;
  }
  function owner(context) {
    let principal;
    try{principal=authenticate(context);}catch{deny('AUTH_REQUIRED');}
    if(!principal||!['guest','member'].includes(principal.kind)||!validId(principal.id))
      deny('AUTH_REQUIRED');
    return principal.kind+':'+principal.id;
  }
  function prune(at) {
    for(const [id,s] of sessions) {
      if(at<s.expiresAt)continue;
      sessions.delete(id);
      if(requests.get(s.requestKey)===id)requests.delete(s.requestKey);
      if(active.get(s.owner)===id)active.delete(s.owner);
    }
  }
  function prepare(context) {
    const key=owner(context), at=now();
    prune(at);
    return {key,at};
  }
  function lookup(context,sessionId) {
    const {key}=prepare(context);
    // Same error for unknown, expired and another owner's session.
    const session=validId(sessionId)?sessions.get(sessionId):null;
    if(!session||session.owner!==key)deny('SESSION_NOT_FOUND');
    return session;
  }
  function tick(session) {
    const state=session.engine.tick();
    if(state.phase==='revealed'&&!session.settled.has(session.roundToken)){
      session.settled.set(session.roundToken,state.result);
    }
    return state;
  }
  function current(session) {
    const state=tick(session);
    if(state.phase==='finished'&&!session.receiptAcknowledged){
      if(!session.receipt)deny('INCONSISTENT_SESSION');
      // Do not acknowledge completion or free the owner's active attempt until
      // the optional trusted durable writer has acknowledged the exact receipt.
      try{
        if(recordReceipt){
          const stored=recordReceipt(session.receipt);
          if(!stored||Object.keys(stored).length!==Object.keys(session.receipt).length||
            !Object.keys(session.receipt).every(k=>stored[k]===session.receipt[k]))
            throw new Error('Receipt acknowledgement mismatch');
        }
      }catch{deny('RECEIPT_UNAVAILABLE');}
      session.receiptAcknowledged=true;
      if(active.get(session.owner)===session.id)active.delete(session.owner);
    }
    const result=state.phase==='finished'?null:state.result;
    // Only public round state. Never return the engine, principal, deck,
    // right-answer index, other sessions or internal idempotency records.
    return Object.freeze({
      sessionId:session.id,roundToken:session.roundToken,
      mode:state.mode,phase:state.phase,round:state.round,total:state.total,
      remainingMs:state.remainingMs,score:state.score,
      options:state.phase==='playing'?state.options:Object.freeze([]),result,
      receipt:state.phase==='finished'?session.receipt:null,
      eligibleForSubmission:false,publicReleaseEnabled:false
    });
  }
  function token(session,roundToken) {
    if(!validId(roundToken)||roundToken!==session.roundToken)deny('STALE_ROUND');
  }
  function start(context,requestId,mode='game') {
    const {key,at}=prepare(context);
    if(!validId(requestId))deny('INVALID_REQUEST_ID');
    if(!validFixtureMode(mode))deny('INVALID_MODE');
    const requestKey=key+':'+requestId;
    const prior=requests.get(requestKey);
    if(prior){const session=sessions.get(prior);if(session.mode!==mode)deny('REQUEST_MODE_CONFLICT');return current(session);}
    if(active.has(key))deny('SESSION_ACTIVE');
    if(sessions.size>=maxSessions)deny('CAPACITY_REACHED');
    const id=randomUUID(),engine=createFixtureChallenge({random,clock:now,rounds:5,mode});
    engine.next();
    const session={id,owner:key,requestKey,mode,expiresAt:at+SESSION_TTL_MS,
      engine,roundToken:randomUUID(),settled:new Map(),receipt:null,receiptAcknowledged:false};
    sessions.set(id,session);requests.set(requestKey,id);active.set(key,id);
    return current(session);
  }
  function read(context,sessionId) {return current(lookup(context,sessionId));}
  function resume(context) {
    const {key}=prepare(context);
    const id=active.get(key);
    if(!id)deny('SESSION_NOT_FOUND');
    return current(sessions.get(id));
  }
  function cue(context,sessionId,roundToken) {
    const s=lookup(context,sessionId);token(s,roundToken);
    tick(s);
    const signal=s.engine.cue();
    if(!signal)deny('ROUND_CLOSED');
    return signal;
  }
  function answer(context,sessionId,roundToken,choiceId) {
    const s=lookup(context,sessionId);token(s,roundToken);
    const state=tick(s);
    if(state.phase==='finished')deny('SESSION_FINISHED');
    if(state.phase==='revealed'){
      // Network retry is idempotent for the original choice only.
      if(state.result.answer===choiceId&&typeof choiceId==='string')return current(s);
      deny('ROUND_CLOSED');
    }
    if(!validId(choiceId)||!state.options.some(option=>option.id===choiceId))deny('INVALID_CHOICE');
    s.engine.answer(choiceId);
    return current(s);
  }
  function next(context,sessionId,roundToken) {
    const s=lookup(context,sessionId);token(s,roundToken);
    const state=tick(s);
    if(state.phase==='finished')return current(s);
    if(state.phase!=='revealed')deny('ROUND_OPEN');
    const advanced=s.engine.next();
    if(advanced.phase==='finished'){
      const results=[...s.settled.values()];
      if(results.length!==advanced.total||results.reduce((sum,r)=>sum+r.points,0)!==advanced.score)
        deny('INCONSISTENT_SESSION');
      s.receipt=Object.freeze({
        sessionId:s.id,score:advanced.score,rounds:advanced.total,
        correct:results.filter(r=>r.correct).length,
        maxScore:advanced.total*(100+Math.floor(ROUND_MS/1000)),
        classification:'fixture-practice',eligibleForSubmission:false
      });
    }else{s.roundToken=randomUUID();}
    return current(s);
  }
  if(PUBLIC_RELEASE_ENABLED)throw new Error('Fixture authority must remain disabled publicly');
  return Object.freeze({start,read,resume,cue,answer,next});
}
