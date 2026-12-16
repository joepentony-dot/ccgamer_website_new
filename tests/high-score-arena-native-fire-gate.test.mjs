import test from 'node:test';
import {createArenaNativeFireGate} from '../js/ccg-c64/arena/client/arena-native-fire-gate.mjs';
const runChecks=async(create)=>{
 const checks=[];const assert=(v,m)=>{if(!v)throw Error(m);checks.push(m);};
 let boundary=true,requests=0;
 const f=create({atBoundary:()=>boundary,requestStart:()=>requests++});
 assert(f.filter(0xef)===0xff&&requests===1,"first physical fire waits for admission");
 assert(f.filter(0xef)===0xff&&requests===1,"held input does not reserve twice");
 assert(f.filter(0xff)===0xff,"release before acknowledgement safe");
 assert(f.begin(),"admitted input starts bounded pulse");
 for(let i=0;i<8;i++){if(f.filter(0xff)!==0xef)throw Error("short fire pulse");f.afterFrame(true);}
 assert(f.filter(0xff)===0xff,"exact eight executed frame pulse");
 boundary=false;assert(f.filter(0xee)===0xee&&requests===1,"ordinary active joystick input unchanged");
 boundary=true;assert(f.filter(0xee)===0xfe&&requests===1,"held gameplay fire cannot auto-restart");
 f.filter(0xff);assert(f.filter(0xef)===0xff&&requests===2,"fresh restart requests admission");
 f.begin();f.afterFrame(false);assert(f.filter(0xff)===0xef,"nonexecuted frame does not consume pulse");
 f.cancel();assert(f.filter(0xff)===0xff,"cancellation releases injected fire");
 f.dispose();assert(f.filter(0xef)===0xef&&!f.begin(),"disposed filter passes native inputs unchanged");
 return checks;
};
test('native fire admission and executed-frame pulse',async()=>{await runChecks(createArenaNativeFireGate);});
