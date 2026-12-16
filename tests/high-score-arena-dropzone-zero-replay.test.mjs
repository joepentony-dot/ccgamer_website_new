import test from 'node:test';
import {DropzoneLocalRunObserver} from '../js/ccg-c64/arena/games/dropzone/run-observer.mjs';
const runChecks=async(Observer)=>{
 const assert=(x,m)=>{if(!x)throw Error(m);};
 function ram(n,terminal=false){const b=new Uint8Array(65536);for(let i=0;i<7;i++)b[0xBB20+i]=Number(String(n).padStart(7,"0")[i]);for(let i=0;i<9;i++)b[0xBB27+i]=21+i;if(terminal){for(const [a,t] of [[0x44d0,"||||g|a|m|e||o|v|e|r||||"],[0x4520,"||||||your|rank|is||||||"]])for(let i=0;i<t.length;i++)b[a+i]=t.charCodeAt(i);}return {ram:b,screenBase:0xB800};}
 const o=new Observer();let f;
 for(let i=0;i<25;i++)f=o.observe(ram(0,true));assert(f.phase==="terminal"&&!f.justCompleted,"cold terminal zero must not qualify");
 o.observe(ram(0));for(let i=0;i<24;i++)assert(!o.observe(ram(0,true)).justCompleted,"zero terminal needs full stability");f=o.observe(ram(0,true));assert(f.phase==="completed"&&f.justCompleted&&f.score===0,"zero completed once");
 assert(!o.observe(ram(0,true)).justCompleted,"held terminal cannot duplicate");
 assert(o.observe(ram(0)).phase==="active","fresh zero restarts");
 o.observe(ram(280));for(let i=0;i<25;i++)f=o.observe(ram(280,true));assert(f.phase==="completed"&&f.justCompleted&&f.score===280,"next positive game completes");
 const stale=new Observer();for(let i=0;i<25;i++)f=stale.observe(ram(280,true));assert(!f.justCompleted,"stale positive terminal not adopted");
};
test('Dropzone zero-point game ends once and allows a new positive game',async()=>{await runChecks(DropzoneLocalRunObserver);});

import {createDropzoneTop5Host} from '../js/ccg-c64/arena/client/arena-top5-dropzone-host.mjs';
const hostChecks=async(createHost)=>{
 const assert=(x,m)=>{if(!x)throw Error(m);};
 let cancels=0,scores=[],lastStatus,acknowledgeZero;
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(){},removeEventListener(){}};
 const host=createHost({enabled:true,win,onStatus:s=>{lastStatus=s;},makeTransport:()=>({close(){}}),makeRun:({prepareStart,onStatus})=>{let phase='idle';return {get phase(){return phase;},async start(){phase='starting';if(!prepareStart())return false;phase='running';return true;},invalidate(){phase='local-only';cancels++;return true;},close(){},recordFrame:()=>true,afterFrame:()=>true,async complete(f){scores.push(f.score);phase='recorded';return f;},async completeZero(){phase='settling-zero';cancels++;await new Promise(resolve=>{acknowledgeZero=resolve;});phase='zero-score';onStatus({phase,localScore:0});return {status:'cancelled'};}};}});
 const meta={ran:true,mask:0},o=(phase,score,justCompleted=false)=>({phase,score,justCompleted});
 host.observe(o('inactive',null),meta,0);assert(!!await host.reserve('Tester'),'first receipt');
 host.observe(o('active',0),meta,0);
 const settlement=host.observe(o('completed',0,true),meta,25);
 assert(cancels===1&&scores.length===0&&!host.canArm,'zero receipt cancellation pending; new attempt blocked');
 assert(!await host.reserve('Tester'),'cannot reserve while previous zero receipt is pending');
 acknowledgeZero();await settlement;
 assert(host.canArm,'next attempt available only after cancellation acknowledged');
 assert(lastStatus.localScore===0&&!lastStatus.diagnostic,'zero is normal completion not diagnostic failure');
 assert(!!await host.reserve('Tester'),'second receipt');
 host.observe(o('active',0),meta,0);host.observe(o('active',280),meta,0);
 await host.observe(o('completed',280,true),meta,25);
 assert(scores.length===1&&scores[0]===280,'next positive score submitted once');
 host.dispose();
};
test('zero-point receipt cancellation permits next positive attempt',async()=>{await hostChecks(createDropzoneTop5Host);});

import {createSupabaseRankedRun} from '../js/ccg-c64/arena/client/arena-supabase-ranked-run.mjs';
test('actual ranked lifecycle settles zero without finish and recovers ambiguous cancellation',async()=>{
 const assert=(x,m)=>{if(!x)throw Error(m);};
 const trust='community-unverified';let resolveCancel,cancels=0,finishes=0;
 const transport={enabled:true,start:async()=>({status:'started',verification:trust,publicRankingUpdated:false}),finish:async()=>{finishes++;return null;},cancel:async(options)=>{assert(options?.recover===true,'zero recovery must retain receipt');cancels++;return cancels===1?await new Promise(resolve=>{resolveCancel=resolve;}):true;},status:async()=>({status:'started',verification:trust,publicRankingUpdated:false}),board:async()=>[],close(){}};
 const run=createSupabaseRankedRun({enabled:true,gameKey:'c64-dropzone',dropzoneAdmission:true,transport,prepareStart:()=>true});
 assert(await run.start({publishName:'Tester',consent:true}),'start');assert(run.recordFrame({index:0,mask:0,canonical:true,ready:true})&&run.afterFrame({index:0,ran:true}),'frame');
 const ending=run.completeZero({frameIndex:0,terminalObserved:true,stableFrames:25});
 assert(run.phase==='settling-zero'&&finishes===0,'pending cancellation cannot publish');
 resolveCancel(false);await ending;assert(run.phase==='submission-unknown','ambiguous cancellation retained');
 await run.checkStatus();assert(run.phase==='zero-score'&&cancels===2&&finishes===0,'status recovery cancels once more, no finish');
 assert(run.resultDiagnostic.observedScore===0&&run.resultDiagnostic.submittedScore===null,'zero diagnostic does not imply submission');
 run.close();
});
