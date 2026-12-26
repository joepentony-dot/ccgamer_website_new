// Integrates the same existing reader and coordinator with a shared private
// reservation; no actual Google transport is included.
import {createYouTubeReader} from './youtube-reader.mjs';
const fail=m=>{throw new Error(m);};
export function createBudgetedFixtureReader({budget,clock,ownerChannelId,transport,maxRequests=40,executionId='initial'}={}){
 if(typeof budget?.reserve!=='function'||typeof clock!=='function'||typeof transport!=='function'||
    !/^[A-Za-z0-9-]{1,40}$/.test(executionId)||!Number.isInteger(maxRequests)||maxRequests<1||maxRequests>200)fail('Invalid fixture reader dependencies');
 async function execute(state,id,action,approved){
  // Fixture identities generated in the local rehearsal only. Real reader's
  // more general transport contract remains unchanged and unconnected.
  if(!/^fixture-[a-z0-9-]{1,80}$/.test(state?.id)||!Array.isArray(state.entrants)||state.entrants.some(k=>!/^demo:[0-9]+$/.test(k)))fail('Synthetic tournament only');
  const m=state.matches.find(m=>m.id===id);if(!m)fail('Unknown match');
  const attempt=action==='open'?m.attempts.length+1:m.attempts.at(-1)?.number;
  if(!Number.isSafeInteger(attempt)||attempt<1)fail('Invalid attempt');
  const reservation=budget.reserve({project:'showdown',operationId:[state.id,id,attempt,action,executionId].join(':'),budget:maxRequests});
  try{
   const reader=createYouTubeReader({clock,ownerChannelId,maxRequests,get:(method,params)=>reservation.get(method,params,transport)});
   return action==='open'?await reader.prepareOpening(state,id,approved):await reader.prepareSettlement(state,id);
  }finally{reservation.close();}
 }
 return Object.freeze({prepareOpening:(s,id,manifest)=>execute(s,id,'open',manifest),prepareSettlement:(s,id)=>execute(s,id,'settle')});
}
