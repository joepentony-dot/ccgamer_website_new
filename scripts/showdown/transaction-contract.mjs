// Server-only structural transaction validation. This does NOT verify a
// provider snapshot, actor, policy, or permissions.
import {isDeepStrictEqual} from 'node:util';
import {openMatch,expectedPreparedSettlement} from './engine.mjs';
const fail=m=>{throw new Error(m);};
const find=(s,id)=>s?.matches?.find(m=>m.id===id)||fail('Unknown match');
export function checkPreparedTransition({current,next,matchId,attempt,action,approvedVideoIds}){
 const before=find(current,matchId),after=find(next,matchId).attempts.at(-1);
 if(!Number.isSafeInteger(attempt)||attempt<1||after?.number!==attempt)fail('Prepared transition mismatch');
 let expected;
 if(action==='open'){
  if(attempt!==before.attempts.length+1||!Array.isArray(approvedVideoIds)||
    !isDeepStrictEqual([...approvedVideoIds].sort(),[...after.videoIds].sort()))fail('Prepared publication mismatch');
  expected=openMatch(current,matchId,{openedAt:after.openedAt,videoIds:after.videoIds});
 }else if(action==='settle'){
  if(before.attempts.at(-1)?.number!==attempt)fail('Stale settlement');
  expected=expectedPreparedSettlement(current,matchId,{now:after.closedAt,counts:after.counts});
 }else fail('Unknown transaction action');
 if(!isDeepStrictEqual(expected,next))fail('Prepared state changed outside legal transition');
 return after;
}
export function checkCommitContract({current,revision,tournamentId,key,expectedRevision,next,receipt,claimVideoIds}){
 if(current?.id!==tournamentId||revision!==expectedRevision||!Number.isSafeInteger(revision)||revision<0||
    receipt?.tournamentId!==tournamentId||receipt.revision!==revision+1||
    !Array.isArray(claimVideoIds))fail('Transaction identity mismatch');
 const {action,attempt,matchId}=receipt;
 const expectedKey=JSON.stringify([tournamentId,matchId,attempt,action]);
 const signature=JSON.stringify(action==='open'?[expectedKey,[...claimVideoIds].sort()]:[expectedKey]);
 if(key!==expectedKey||receipt.key!==key||receipt.signature!==signature)fail('Receipt identity mismatch');
 const after=checkPreparedTransition({current,next,matchId,attempt,action,approvedVideoIds:claimVideoIds});
 const expected={key,signature,action,attempt,matchId,tournamentId,status:after.status,...(action==='settle'?{counts:after.counts}:{}),revision:revision+1};
 if(!isDeepStrictEqual(receipt,expected)||!isDeepStrictEqual(claimVideoIds,action==='open'?after.videoIds:[]))fail('Receipt or video claim mismatch');
 return expected;
}
