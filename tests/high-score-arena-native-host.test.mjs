import test from 'node:test';
import {createArenaTop5Host} from '../js/ccg-c64/arena/client/arena-top5-host.mjs';
import {createArenaNativeStartGate} from '../js/ccg-c64/arena/client/arena-native-start-gate.mjs';
const runChecks=async(createHost,createGate)=>{
 const checks=[];const assert=(v,m)=>{if(!v)throw Error(m);checks.push(m);};
 let release,prepares=0,starts=0,cancels=0,issued=0,observer={sawGameOver:true,phase:'attract'};
 let state={mode:'ranked',memberId:'a',displayName:'Alice',consent:true};
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(){},removeEventListener(){}};
 const host=createHost({enabled:true,win,observer,prepareStart:()=>{prepares++;return true;},makeTransport:()=>({close(){}}),makeRun:({prepareStart})=>{
  let phase='idle',invalid=false;
  return {get phase(){return phase;},async start(){issued++;phase='starting';await new Promise(r=>release=r);if(invalid)return false;const ok=await prepareStart();if(invalid||!ok)return false;phase='running';return true;},invalidate(){invalid=true;cancels++;phase='local-only';return true;},close(){invalid=true;phase='closed';}};
 }});
 const gate=createGate({getParticipation:()=>state,canStart:()=>true,reserve:p=>host.reserve(p.displayName),startNative:()=>{starts++;return true;}});
 let p=gate.requestStart();assert(starts===0&&issued===1&&prepares===0,'reserve-only does not schedule native F1');
 release();assert((await p).status==='ranked-started'&&starts===1&&prepares===0,'gate owns native start after reserve');
 host.invalidate();p=gate.requestStart();state={...state,memberId:'b'};release();assert((await p).status==='cancelled'&&starts===1&&cancels===2,'identity switch cancels admitted host');
 const legacy=host.start('Alice');release();assert(await legacy===true&&prepares===1,'legacy explicit host start still prepares');
 gate.dispose();host.dispose();return checks;
};
test('Crossfire reserve-only host and shared native admission',async()=>{await runChecks(createArenaTop5Host,createArenaNativeStartGate);});
