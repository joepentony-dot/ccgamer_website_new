import test from 'node:test';
import {createSupabaseRankedRun} from '../js/ccg-c64/arena/client/arena-supabase-ranked-run.mjs';
const runChecks=async(create)=>{
 const checks=[];const assert=(v,m)=>{if(!v)throw Error(m);checks.push(m);};
 const TRUST='community-unverified',GAME='c64-crossfire-sierra-online';
 const ack=(status,updated=false)=>({status,verification:TRUST,publicRankingUpdated:updated});
 async function attempt(value,best,status,options={}){
  let payload=null,readCount=0,records=[],reports=[],statusCalls=0;
  const transport={enabled:true,start:async()=>ack('started'),finish:async f=>{payload=f;return options.unknown?null:ack(status,status==='recorded')},cancel:async()=>true,status:async()=>{statusCalls++;return ack(status)},board:async()=>{readCount++;return options.boardFails?null:[{displayName:'Player',score:best}]},close(){}};
  let clock=10000;
  const run=create({enabled:true,gameKey:GAME,transport,prepareStart:()=>true,now:()=>clock,onResult:x=>reports.push(x),onBoard:x=>records.push(x)});
  await run.start({publishName:'Player',consent:true});
  run.recordFrame({index:0,mask:0,canonical:true,ready:true});run.afterFrame({index:0,ran:true});
  const result=await run.complete({kind:'sierra-crt-local-final-candidate',score:value,stableFrames:25,verified:false,eligibleForSubmission:false},{frameIndex:0,terminalObserved:true});
  if(options.unknown){assert(run.resultDiagnostic.receiptStatus==='submission-unknown','unknown result retained');clock+=5000;await run.checkStatus();}
  return {run,payload,readCount,records,reports,statusCalls,result};
 }
 let a=await attempt(300,300,'recorded');
 assert(a.payload.score===300,'exact final submitted');
 assert(a.run.resultDiagnostic.observedScore===300&&a.run.resultDiagnostic.submittedScore===300,'observed and outgoing preserved');
 assert(a.run.resultDiagnostic.receiptStatus==='recorded'&&a.run.resultDiagnostic.boardScore===300&&a.run.resultDiagnostic.boardChecked,'new best confirmed by board');
 assert(!('displayName' in a.run.resultDiagnostic)&&!('memberId' in a.run.resultDiagnostic),'diagnostic contains no identity or token');
 a=await attempt(80,150,'not-ranked');
 assert(a.readCount===1&&a.run.resultDiagnostic.boardScore===150,'lower accepted score refreshes current best');
 assert(a.run.resultDiagnostic.submittedScore===80&&a.run.resultDiagnostic.receiptStatus==='not-ranked','non-improvement distinct from saved top score');
 a=await attempt(300,300,'recorded',{unknown:true});
 assert(a.statusCalls===1&&a.run.resultDiagnostic.receiptStatus==='recorded'&&a.run.resultDiagnostic.boardScore===300,'status-only recovery confirms board');
 a=await attempt(300,300,'recorded',{boardFails:true});
 assert(a.run.resultDiagnostic.receiptStatus==='recorded'&&!a.run.resultDiagnostic.boardChecked&&a.run.resultDiagnostic.boardScore===null,'no fabricated board confirmation');
 return checks;
};
test('shared exact submitted score and receipt diagnostics',async()=>{await runChecks(createSupabaseRankedRun);});

test('uncertain Crossfire finish recovers automatically without resubmitting',async()=>{
 const assert=(x,m)=>{if(!x)throw Error(m);};
 const trust='community-unverified';let time=10000,finishes=0,statuses=0,boards=0,closed=0,id=0;
 const timers=new Map(),schedule=(fn,ms)=>{const key=++id;timers.set(key,{fn,at:time+ms});return key;},unschedule=key=>timers.delete(key);
 const ack=(status,publicRankingUpdated=false)=>({status,verification:trust,publicRankingUpdated});
 const transport={enabled:true,start:async()=>ack('started'),finish:async()=>{finishes++;return null;},cancel:async()=>{throw Error('must not cancel possibly accepted score');},status:async()=>{statuses++;return ack('recorded');},board:async()=>{boards++;return [{displayName:'Player',score:300}];},close(){closed++;}};
 const run=createSupabaseRankedRun({enabled:true,gameKey:'c64-crossfire-sierra-online',transport,prepareStart:()=>true,now:()=>time,autoRecover:true,schedule,unschedule});
 await run.start({publishName:'Player',consent:true});run.recordFrame({index:0,mask:0,canonical:true,ready:true});run.afterFrame({index:0,ran:true});
 await run.complete({kind:'sierra-crt-local-final-candidate',score:300,stableFrames:25,verified:false,eligibleForSubmission:false},{frameIndex:0,terminalObserved:true});
 assert(run.phase==='submission-unknown'&&timers.size===1&&statuses===0,'unknown finish schedules exactly one status-only recovery');
 const [key,t]=[...timers][0];assert(t.at===15000,'bounded first delay');timers.delete(key);time=t.at;t.fn();
 for(let i=0;i<12;i++)await Promise.resolve();
 assert(run.phase==='recorded'&&finishes===1&&statuses===1&&boards===1,'automatic receipt recovery reads board without repeating finish');
 assert(run.resultDiagnostic.boardScore===300&&timers.size===0,'confirmed board and timer stopped');
 run.close();assert(closed===1&&timers.size===0,'close disposes recovery');
});
