// Local read-only display projection. Not an OBS/Streamer.bot credential,
// live stream service, score write, public release, or audio source.
import {randomBytes} from 'node:crypto';
import {validFixtureMode} from './fixture-signals.mjs';
const TICKET_MS=5*60*1000, STALE_MS=2000;
const ticketPattern=/^[0-9a-f]{48}$/;
const phases=new Set(['playing','revealed','finished']);
const blank=Object.freeze({phase:'waiting',publicReleaseEnabled:false,practiceOnly:true});
export function projectBroadcast(state){
  if(!state||!validFixtureMode(state.mode)||!phases.has(state.phase)||
    !Number.isSafeInteger(state.round)||!Number.isSafeInteger(state.total)||
    state.round<1||state.round>state.total||state.total!==5||
    !Number.isSafeInteger(state.score)||state.score<0||state.score>575||
    !Number.isFinite(state.remainingMs)||state.remainingMs<0||state.remainingMs>15000)
    throw new TypeError('Invalid trusted fixture display state');
  const choices=state.phase==='playing'?state.options?.map(o=>o.title):[];
  if(!Array.isArray(choices)||choices.length!==(state.phase==='playing'?4:0)||
    choices.some(label=>typeof label!=='string'||!label||label.length>100)||
    new Set(choices).size!==choices.length)throw new TypeError('Invalid fixture display choices');
  const revealed=state.phase==='revealed'?state.result?.correctTitle:null;
  if(state.phase==='revealed'&&(typeof revealed!=='string'||!revealed||revealed.length>100))
    throw new TypeError('Invalid fixture display answer');
  // Intentionally omit IDs, tokens, receipt, cue, raw result, selected
  // answer IDs, identity and any unrevealed answer.
  return Object.freeze({mode:state.mode,phase:state.phase,round:state.round,total:state.total,
    score:state.score,remainingMs:Math.ceil(state.remainingMs),choices:Object.freeze(choices),
    revealedTitle:revealed,publicReleaseEnabled:false,practiceOnly:true});
}
export function createBroadcastProjection({clock=Date.now}={}){
  const tickets=new Map(),owners=new Map();let previous=-Infinity;
  function now(){const n=clock();if(!Number.isFinite(n)||n<0)throw new Error('Clock unavailable');previous=Math.max(previous,n);return previous;}
  function revoke(owner){
    const token=owners.get(owner);if(token){owners.delete(owner);tickets.delete(token);}
  }
  function prune(at){
    for(const [token,entry] of tickets)if(entry.expiresAt<=at){tickets.delete(token);if(owners.get(entry.owner)===token)owners.delete(entry.owner);}
  }
  function open(owner,state){
    if(typeof owner!=='string'||!owner||typeof state?.sessionId!=='string'||!state.sessionId)
      throw new TypeError('Trusted host and session required');
    const value=projectBroadcast(state),at=now();prune(at);revoke(owner);
    if(tickets.size>=256)throw new Error('Broadcast capacity reached');
    const ticket=randomBytes(24).toString('hex');
    tickets.set(ticket,{owner,sessionId:state.sessionId,expiresAt:at+TICKET_MS,updatedAt:at,value});
    owners.set(owner,ticket);
    return Object.freeze({path:'/overlay#'+ticket,expiresInMs:TICKET_MS,publicReleaseEnabled:false});
  }
  function publish(owner,state,{replaceSession=false}={}){
    const at=now();prune(at);const ticket=owners.get(owner),entry=tickets.get(ticket);
    if(!entry)return false;
    if(entry.sessionId!==state?.sessionId){if(replaceSession&&state?.phase==='playing')revoke(owner);return false;}
    entry.value=projectBroadcast(state);entry.updatedAt=at;return true;
  }
  function read(ticket){
    const at=now();prune(at);
    if(typeof ticket!=='string'||!ticketPattern.test(ticket))return null;
    const entry=tickets.get(ticket);if(!entry)return null;
    // Viewer is strictly read-only: never tick authority or update a timer,
    // never create a score or refresh the ticket. Stale host timer disappears.
    return entry.value.phase==='playing'&&at-entry.updatedAt>=STALE_MS?blank:entry.value;
  }
  return Object.freeze({open,publish,read,revoke});
}
