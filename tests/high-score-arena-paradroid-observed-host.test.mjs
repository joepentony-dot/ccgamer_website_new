import test from 'node:test';
import {createObservedArenaHost} from '../js/ccg-c64/arena/client/arena-observed-host.mjs';
import {createParadroidRunObserver} from '../js/ccg-c64/arena/games/paradroid/ranked-observer.mjs';
const runChecks=async(createHost,createObserver)=>{
 const checks=[];const assert=(v,m)=>{if(!v)throw Error(m);checks.push(m);};
 const trust='community-unverified',meta={ran:true,mask:0},term=(score,n=25)=>({kind:'terminal-screen',score,boundary:'terminal',stableFrames:n,terminalDisplayStable:n===25}),display=(score,boundary='other')=>({kind:'displayed',score,boundary,stableFrames:1});
 const ready=(h,score=0)=>{for(let n=0;n<25;n++)h.observe(display(score,'ready'),meta);};
 let submitted=[],board=[],results=[],cancels=0,releaseZero;
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(){},removeEventListener(){}};
 const opts={enabled:true,gameKey:'c64-paradroid',win,observer:createObserver(),onBoard:r=>board.push(r),onResult:r=>results.push(r),makeTransport:()=>({enabled:true,start:async()=>({status:'started',verification:trust,publicRankingUpdated:false}),finish:async f=>{submitted.push(f.score);return {status:'recorded',verification:trust,publicRankingUpdated:true}},cancel:async()=>{cancels++;return await new Promise(resolve=>{releaseZero=resolve;})},status:async()=>null,board:async()=>[{displayName:'Tester',score:Math.max(...submitted,0)}],close(){}})};
 assert(createHost(opts)===null,'default disabled');
 const h=createHost({...opts,paradroidAdmission:true});
 assert(!h.canArm&&await h.reserve('Tester')===null,'unqualified initial screen cannot reserve');
 h.observe(term(50),meta);assert(!h.canArm,'terminal is not a start boundary');ready(h);assert(h.canArm,'briefing prompt admitted');
 const ticket=await h.reserve('Tester');assert(ticket?.ready===true&&submitted.length===0,'receipt-only reservation');
 h.observe(display(0,'ready'),meta);assert(h.phase==='running'&&submitted.length===0&&cancels===0,'reserved briefing is not a completion');
 assert(h.arm(),'native adapter arms observer');
 h.observe(display(0,'game-on'),meta);h.observe(display(50),meta);
 let final;for(let i=1;i<=25;i++)final=h.observe(term(50,i),meta);await final;
 assert(submitted.length===1&&submitted[0]===50,'final passes through shared ranked run once');
 assert(results.at(-1).boardScore===50&&board.at(-1)[0].score===50,'shared result diagnostic and board readback');
 h.observe(term(50),meta);assert(!h.canArm,'terminal not ready');ready(h,50);assert(h.canArm,'repeat briefing boundary');
 await h.reserve('Tester');h.observe(display(50,'ready'),meta);assert(h.phase==='running'&&cancels===0,'previous displayed score cannot complete the reserved next attempt');assert(h.arm(),'second native arm');h.observe(display(0,'game-on'),meta);for(let i=1;i<=25;i++)final=h.observe(term(0,i),meta);
 assert(submitted.length===1&&cancels===1&&!h.canArm,'zero receipt remains locked until cancellation acknowledged');
 assert(await h.reserve('Tester')===null,'no overlapping ranked receipts');releaseZero(true);await final;
 assert(!h.canArm&&h.phase==='zero-score','acknowledged zero waits for briefing');ready(h);assert(h.canArm,'fresh briefing permits restart');
 h.dispose();assert(await h.reserve('Tester')===null,'disposed host cannot reserve');
 return checks;
};
test('default-off Paradroid observed host uses shared ranked lifecycle',async()=>{await runChecks(createObservedArenaHost,createParadroidRunObserver);});

test('receipt is cancelled if native boundary disappears just after acknowledgement',async()=>{
 const trust='community-unverified';let cancelled=0,armed=false;
 const observer={canArm:true,phase:'waiting',arm(){armed=true;return true;},reset(){},observe(){return null;}};
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(){},removeEventListener(){}};
 const host=createObservedArenaHost({enabled:true,paradroidAdmission:true,gameKey:'c64-paradroid',win,observer,
  onStatus:s=>{if(s.phase==='running')observer.canArm=false;},
  makeTransport:()=>({enabled:true,start:async()=>({status:'started',verification:trust,publicRankingUpdated:false}),finish:async()=>{throw Error('must not submit');},cancel:async()=>{cancelled++;return true;},status:async()=>null,board:async()=>[],close(){}})});
 if(await host.reserve('Tester')!==null||cancelled!==1||host.arm()||armed)throw Error('stale acknowledged receipt not cancelled');
 observer.canArm=true;if(!host.canArm)throw Error('restart blocked by stale receipt');host.dispose();
});
