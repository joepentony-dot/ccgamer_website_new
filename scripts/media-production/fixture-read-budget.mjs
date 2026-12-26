// Shared private rehearsal for reserving YouTube read units. No credentials,
// live allocation, retries, scheduling, upload methods or production ledger.
const fail=m=>{throw new Error(m);};
const projects=['showdown','music-challenge'];
const units=x=>Number.isSafeInteger(x)&&x>=0&&x<=10000000;
const id=x=>typeof x==='string'&&/^[A-Za-z0-9:_-]{1,160}$/.test(x);
const vid=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{11}$/.test(x);
const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'});
export function pacificQuotaDay(ms){
 if(!Number.isSafeInteger(ms)||ms<0||!Number.isFinite(new Date(ms).getTime()))fail('Invalid quota clock');
 const p=Object.fromEntries(parts.formatToParts(new Date(ms)).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day;
}
function exactKeys(p,required,optional=[]){
 return p&&typeof p==='object'&&!Array.isArray(p)&&required.every(k=>Object.hasOwn(p,k))&&Object.keys(p).every(k=>required.includes(k)||optional.includes(k));
}
export function validateFixtureRead(method,p){
 if(method==='videos.list'){
  const ids=typeof p?.id==='string'?p.id.split(','):[];
  if(!exactKeys(p,['part','id'])||p.part!=='snippet,status'||ids.length<1||ids.length>2||!ids.every(vid)||new Set(ids).size!==ids.length)fail('Invalid publication read');
 }else if(method==='commentThreads.list'){
  if(!exactKeys(p,['part','videoId','order','moderationStatus','textFormat','maxResults'],['pageToken'])||
   p.part!=='snippet'||!vid(p.videoId)||p.order!=='time'||p.moderationStatus!=='published'||p.textFormat!=='plainText'||p.maxResults!==100||
   (p.pageToken!==undefined&&(typeof p.pageToken!=='string'||!p.pageToken||p.pageToken.length>512)))fail('Invalid public comment read');
 }else fail('Method outside read-only contract');
 return Object.freeze({...p});
}
// All numbers are synthetic scenario inputs, never proof of account quota.
// One budget instance is shared by both candidate workstreams. A day rollover
// blocks this instance; a production owner must obtain a fresh verified budget.
export function createFixtureReadBudget({synthetic,day,availableUnits,protectedUnits,caps,clock}={}){
 if(synthetic!==true||typeof clock!=='function'||day!==pacificQuotaDay(clock())||!units(availableUnits)||!units(protectedUnits)||protectedUnits>availableUnits||
    !exactKeys(caps,projects)||!projects.every(p=>units(caps[p])))fail('Invalid synthetic quota snapshot');
 const limits={...caps},jobs=new Map(),used=Object.fromEntries(projects.map(p=>[p,0])),held=Object.fromEntries(projects.map(p=>[p,0]));
 const total=o=>Object.values(o).reduce((a,b)=>a+b,0);
 const currentDay=()=>{if(pacificQuotaDay(clock())!==day)fail('Quota day changed; obtain fresh reviewed snapshot');};
 function reserve({project,operationId,budget}){
  currentDay();
  if(!projects.includes(project)||!id(operationId)||!units(budget)||budget<1||budget>200)fail('Invalid read reservation');
  const key=project+':'+operationId;
  if(jobs.has(key))fail('Read execution already reserved; reconcile before retry');
  if(total(used)+total(held)+budget>availableUnits-protectedUnits||used[project]+held[project]+budget>limits[project])fail('Shared read reservation unavailable');
  const job={remaining:budget,closed:false};jobs.set(key,job);held[project]+=budget;
  return Object.freeze({
   async get(method,params,fixtureTransport){
    if(job.closed)fail('Closed read reservation');currentDay();
    const safe=validateFixtureRead(method,params);
    if(typeof fixtureTransport!=='function')fail('Fixture transport required');
    if(job.remaining<1)fail('Reserved read budget exhausted');
    // Spend before calling transport. Failed/unknown requests are not refunded.
    job.remaining--;held[project]--;used[project]++;
    return fixtureTransport(method,safe);
   },
   close(){if(!job.closed){job.closed=true;held[project]-=job.remaining;job.remaining=0;}},
   remaining:()=>job.remaining
  });
 }
 return Object.freeze({reserve,summary:()=>({synthetic:true,day,protectedUnits,availableUnits,remainingUnreserved:availableUnits-protectedUnits-total(held)-total(used),used:{...used},held:{...held},reservations:jobs.size,liveQuotaVerified:false})});
}
