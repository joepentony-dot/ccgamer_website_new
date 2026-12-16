import test from 'node:test';
import {createArenaBoardRefresh} from '../js/ccg-c64/arena/view/arena-board-refresh.mjs';
const runChecks=async(create)=>{
 const checks=[];const assert=(v,m)=>{if(!v)throw Error(m);checks.push(m);};
 const emitter=()=>{const events=new Map();return {events,addEventListener:(n,f)=>events.set(n,f),removeEventListener:(n,f)=>{if(events.get(n)===f)events.delete(n);},emit:n=>events.get(n)?.()};};
 let clock=0,id=0,reads=0,current=true;
 const timers=new Map(),schedule=(fn,ms)=>{timers.set(++id,{fn,at:clock+ms});return id;},unschedule=i=>timers.delete(i);
 const doc={...emitter(),visibilityState:"visible",defaultView:emitter(),createElement:()=>({...emitter(),disabled:false})};
 const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 async function advance(to){while(true){const next=[...timers].filter(([,v])=>v.at<=to).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;timers.delete(next[0]);clock=next[1].at;next[1].fn();await flush();}clock=to;}
 const board=create({doc,read:async()=>{reads++;return true;},isCurrent:()=>current,now:()=>clock,automatic:true,schedule,unschedule});
 assert(await board.refresh()===true&&reads===1,"manual refresh");
 assert(await board.refresh()===false&&reads===1,"cooldown applies to all reads");
 await advance(30000);assert(reads===2,"automatic visible read at 30 seconds");
 doc.visibilityState="hidden";doc.emit("visibilitychange");await advance(90000);assert(reads===2,"no hidden-tab polling");
 doc.visibilityState="visible";doc.emit("visibilitychange");await flush();assert(reads===3,"visible tab refreshes");
 doc.defaultView.emit("focus");await flush();assert(reads===3,"focus does not duplicate visibility read");
 await advance(100000);doc.defaultView.emit("focus");await flush();assert(reads===4,"focus refresh after cooldown");
 current=false;await advance(140000);assert(reads===4,"inactive mount does not read");
 board.dispose();assert(timers.size===0&&doc.events.size===0&&doc.defaultView.events.size===0,"dispose removes automatic work and listeners");
 await advance(200000);assert(reads===4,"no reads after disposal");
 return checks;
};
test('visible/focus board refresh, cooldown and disposal',async()=>{await runChecks(createArenaBoardRefresh);});
