// Reference server coordinator. The store is injected; no database implementation,
// public endpoint, queue, permissions or retry schedule is enabled by this module.
import {checkPreparedTransition} from './transaction-contract.mjs';
const fail = message => {throw new Error(message);};
const identity = x => typeof x==='string' && x.length>0 && x.length<=200;
const mFor=(state,id)=>state.matches.find(m=>m.id===id)||fail('Unknown match');
export function createCoordinator({store,reader}={}){
  if(typeof store?.read!=='function'||typeof store?.commit!=='function'||
      typeof reader?.prepareOpening!=='function'||typeof reader?.prepareSettlement!=='function') fail('Invalid server dependencies');
  // store.read must provide a consistent tournament + operation receipt snapshot.
  // store.commit must atomically compare revision, claim globally unique video IDs,
  // enforce unique operation key, replace state, and persist receipt. No blind retries.
  async function run({tournamentId,matchId,attempt,action,approved}){
    if(!identity(tournamentId)||!identity(matchId)||!Number.isSafeInteger(attempt)||attempt<1||
       !['open','settle'].includes(action)) fail('Invalid operation');
    const key=JSON.stringify([tournamentId,matchId,attempt,action]);
    if(action==='open'&&(!approved||approved.tournamentId!==tournamentId||approved.matchId!==matchId||
       approved.attempt!==attempt||!Array.isArray(approved.videoIds))) fail('Manifest mismatch');
    const manifest=action==='open'?structuredClone(approved):undefined;
    const approvedVideoIds=manifest?[...manifest.videoIds]:undefined;
    const signature=JSON.stringify(action==='open'?[key,[...approvedVideoIds].sort()]:[key]);
    const current=await store.read(tournamentId,key);
    if(current?.receipt){
      if(current.receipt.signature!==signature||current.receipt.key!==key||current.receipt.tournamentId!==tournamentId||
         current.receipt.matchId!==matchId||current.receipt.action!==action||current.receipt.attempt!==attempt)fail('Operation identity conflict');
      return {status:'already-committed',receipt:current.receipt};
    }
    if(!current?.state||current.state.id!==tournamentId||!Number.isSafeInteger(current.revision)||current.revision<0)
      fail('Invalid store snapshot');
    const m=mFor(current.state,matchId);
    if((action==='open'?m.attempts.length+1:m.attempts.at(-1)?.number)!==attempt)fail('Stale attempt');
    // Do not allow an injected reader to mutate the reference snapshot or
    // approved ID list against which its output is checked.
    const next=action==='open'?await reader.prepareOpening(structuredClone(current.state),matchId,manifest):
      (await reader.prepareSettlement(structuredClone(current.state),matchId)).next;
    const after=checkPreparedTransition({current:current.state,next,matchId,attempt,action,approvedVideoIds});
    const receipt={key,signature,action,attempt,matchId,tournamentId,status:after.status,
      ...(action==='settle'?{counts:after.counts}:{}),revision:current.revision+1};
    const outcome=await store.commit({tournamentId,key,expectedRevision:current.revision,next,receipt,
      claimVideoIds:action==='open'?[...after.videoIds]:[]});
    if(outcome?.status==='committed')return {status:'committed',receipt};
    if(outcome?.status==='conflict')fail('Concurrent change; reconcile before retry');
    // Unknown outcome includes transport errors: next invocation must re-read receipt.
    fail('Commit outcome unverified; reconcile before retry');
  }
  return Object.freeze({open:args=>run({...args,action:'open'}),settle:args=>run({...args,action:'settle'})});
}
