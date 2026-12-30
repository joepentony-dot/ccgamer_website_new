// Read-only website renderer. Activation requires an independently qualified release
// and a separate reviewed source change. Neither query parameters nor data can enable it.
export const SHOWDOWN_HUB_ENABLED=false;
const SOURCE='/data/retro-gaming-showdown.json', MAX_BYTES=128*1024;
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const str=(x,max=200)=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=max&&!/[\u0000-\u001f\u007f]/.test(x);
const integer=(x,min=0)=>Number.isSafeInteger(x)&&x>=min;
const fail=()=>{throw new Error('Invalid tournament snapshot');};
const inactive=()=>({schemaVersion:1,status:'inactive'});
const roundName=(r,n)=>r===n?'Grand final':r===n-1?'Semi-finals':r===n-2?'Quarter-finals':'Round of '+2**(n-r+1);
const statuses=['pending','ready','voting','awaiting','rematch','decided'];
// Strict boundary: only published, allowlisted DTO fields. Private draft, internal
// engine state, raw IDs, grants, voter data, arbitrary links and extra fields rejected.
export function validateHubSnapshot(x){
 if(exact(x,['schemaVersion','status'])&&x.schemaVersion===1&&x.status==='inactive')return inactive();
 if(!exact(x,['schemaVersion','status','tournamentId','genre','revision','size','completed','total','groups','podium'])||
 x.schemaVersion!==1||x.status!=='published'||!str(x.tournamentId,100)||!/^[-a-z0-9]+$/.test(x.tournamentId)||!str(x.genre,100)||
 !integer(x.revision)||![16,32,64].includes(x.size)||x.total!==x.size||!integer(x.completed)||x.completed>x.total||!Array.isArray(x.groups))fail();
 const n=Math.log2(x.size),cards=new Map();
 if(x.groups.length!==n+1)fail();
 for(const [i,g] of x.groups.entries()){
  const third=i===n,r=i+1,id=third?'THIRD':'R'+r;
  if(!exact(g,['id','name','cards'])||g.id!==id||g.name!==(third?'Third-place playoff':roundName(r,n))||!Array.isArray(g.cards)||g.cards.length!==(third?1:x.size/2**r))fail();
  for(const [j,c] of g.cards.entries()){
   const cid=third?'THIRD':id+'M'+(j+1),sources=third?['R'+(n-1)+'M1','R'+(n-1)+'M2']:r===1?[null,null]:['R'+(r-1)+'M'+(2*j+1),'R'+(r-1)+'M'+(2*j+2)];
   if(!exact(c,['id','status','attempt','deadline','slots'])||c.id!==cid||!statuses.includes(c.status)||!integer(c.attempt)||!Array.isArray(c.slots)||c.slots.length!==2)fail();
   const result=['decided','rematch'].includes(c.status),timed=['voting','awaiting'].includes(c.status);
   if((timed?(!integer(c.deadline,1)||c.deadline>8640000000000000):c.deadline!==null)||(['pending','ready'].includes(c.status)?c.attempt!==0:c.attempt<1))fail();
   for(const [k,s] of c.slots.entries()){
    if(!exact(s,['choice','title','system','winner','source','votes'])||s.choice!==(k?'B':'A')||!str(s.title)||!['','C64','AMIGA'].includes(s.system)||s.source!==sources[k]||typeof s.winner!=='boolean'||(result?!integer(s.votes):s.votes!==null)||(!result&&s.winner))fail();
    if(s.source){
     const prior=cards.get(s.source);
     const expected=prior?.status==='decided'?prior.slots.find(z=>third?!z.winner:z.winner):null;
     if(expected?(s.title!==expected.title||s.system!==expected.system):(s.title!=='To be decided'||s.system!==''))fail();
    }else if(!s.system)fail();
   }
   const [a,b]=c.slots,known=c.slots.every(s=>s.system);
   if(result&&!Number.isSafeInteger(a.votes+b.votes))fail();
   if((c.status==='pending'&&known)||(c.status!=='pending'&&!known))fail();
   if(c.status==='decided'&&(a.votes===b.votes||a.winner!==(a.votes>b.votes)||b.winner!==(b.votes>a.votes)))fail();
   if(c.status==='rematch'&&(a.votes!==b.votes||a.winner||b.winner))fail();
   cards.set(cid,c);
  }
 }
 if([...cards.values()].filter(c=>c.status==='decided').length!==x.completed)fail();
 const final=cards.get('R'+n+'M1'),third=cards.get('THIRD');
 if(final.status==='decided'&&third.status==='decided'){
  const expected={champion:final.slots.find(s=>s.winner).title,runnerUp:final.slots.find(s=>!s.winner).title,third:third.slots.find(s=>s.winner).title,fourth:third.slots.find(s=>!s.winner).title};
  if(!exact(x.podium,Object.keys(expected))||Object.keys(expected).some(k=>x.podium[k]!==expected[k]))fail();
 }else if(x.podium!==null)fail();
 return structuredClone(x);
}
export async function loadHubSnapshot({enabled=SHOWDOWN_HUB_ENABLED,fetcher=globalThis.fetch}={}){
 if(enabled!==true)return inactive();
 const r=await fetcher(SOURCE,{cache:'no-store',credentials:'omit',redirect:'error',signal:AbortSignal.timeout(5000)});
 if(!r.ok||!r.body||Number(r.headers.get('content-length'))>MAX_BYTES)fail();
 const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,json='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)fail();json+=decoder.decode(value,{stream:true});}json+=decoder.decode();}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return validateHubSnapshot(JSON.parse(json));
}
const label={pending:'Awaiting entrants',ready:'Ready',voting:'Voting open',awaiting:'Result pending',rematch:'24-hour rematch required',decided:'Result'};
function el(doc,tag,cls,text){const a=doc.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;}
export function renderHub(doc,data){
 const x=validateHubSnapshot(data),get=id=>doc.getElementById(id),section=get('showdown-tournament'),status=get('showdown-status');
 if(x.status==='inactive'){section.hidden=true;status.hidden=false;return;}
 get('showdown-title').textContent=x.genre+' tournament';get('showdown-progress').textContent=x.completed+' / '+x.total+' matches completed';
 const select=get('showdown-round'),root=get('showdown-rounds');select.replaceChildren();
 for(const g of x.groups){const option=el(doc,'option','',g.name);option.value=g.id;select.append(option);}
 const next=x.groups.find(g=>g.cards.some(c=>c.status!=='decided'))??x.groups.at(-2);
 select.value=next.id;
 const draw=()=>{
  const g=x.groups.find(g=>g.id===select.value);if(!g)return;
  const panel=el(doc,'section','showdown-round-panel'),grid=el(doc,'div','showdown-cards');panel.append(el(doc,'h3','',g.name),grid);
  for(const c of g.cards){
   const row=el(doc,'article','showdown-match'),head=el(doc,'div','showdown-match-header');
   head.append(el(doc,'strong','',c.id),el(doc,'span','',label[c.status]));row.append(head);
   for(const s of c.slots){
    const slot=el(doc,'div','showdown-slot'+(s.winner?' winner':'')),name=el(doc,'span','showdown-slot-name',s.title);
    if(s.system)name.append(el(doc,'small','',s.system+(s.winner?' · Winner':'')));
    slot.append(el(doc,'span','',s.choice),name,el(doc,'span','showdown-count',s.votes===null?'—':String(s.votes)));row.append(slot);
   }
   if(c.deadline!==null)row.append(el(doc,'p','showdown-deadline','Voting deadline: '+new Date(c.deadline).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})));
   grid.append(row);
  }
  root.replaceChildren(panel);
 };
 select.onchange=draw;draw();
 const podium=get('showdown-podium');podium.replaceChildren();podium.hidden=x.podium===null;
 if(x.podium){const grid=el(doc,'div','showdown-podium-grid');for(const [key,title] of [['champion','Champion'],['runnerUp','Runner-up'],['third','Third place'],['fourth','Fourth place']]){
  const box=el(doc,'div','showdown-place');box.append(el(doc,'strong','',title),el(doc,'span','',x.podium[key]));grid.append(box);
 }podium.append(el(doc,'h3','','Final standings'),grid);}
 status.hidden=true;section.hidden=false;
}
if(typeof document!=='undefined'){
 loadHubSnapshot().then(x=>renderHub(document,x)).catch(()=>{
  document.getElementById('showdown-tournament').hidden=true;
  const status=document.getElementById('showdown-status');status.hidden=false;
  status.replaceChildren(el(document,'h2','','Tournament unavailable'),el(document,'p','','Please try again later. No voting is available here.'));
 });
}
