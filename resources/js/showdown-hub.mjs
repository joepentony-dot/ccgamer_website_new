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
 !integer(x.revision)||x.revision>4096||![16,32,64].includes(x.size)||x.total!==x.size||!integer(x.completed)||x.completed>x.total||!Array.isArray(x.groups))fail();
 const n=Math.log2(x.size),cards=new Map();let releasedEvents=0;
 if(x.groups.length!==n+1)fail();
 for(const [i,g] of x.groups.entries()){
  const third=i===n,r=i+1,id=third?'THIRD':'R'+r;
  if(!exact(g,['id','name','cards'])||g.id!==id||g.name!==(third?'Third-place playoff':roundName(r,n))||!Array.isArray(g.cards)||g.cards.length!==(third?1:x.size/2**r))fail();
  for(const [j,c] of g.cards.entries()){
   const cid=third?'THIRD':id+'M'+(j+1),sources=third?['R'+(n-1)+'M1','R'+(n-1)+'M2']:r===1?[null,null]:['R'+(r-1)+'M'+(2*j+1),'R'+(r-1)+'M'+(2*j+2)];
   if(!exact(c,['id','status','attempt','deadline','slots'])||c.id!==cid||!statuses.includes(c.status)||!integer(c.attempt)||!Array.isArray(c.slots)||c.slots.length!==2)fail();
   const result=['decided','rematch'].includes(c.status),timed=['voting','awaiting'].includes(c.status);
   if((timed?(!integer(c.deadline,1)||c.deadline>8640000000000000):c.deadline!==null)||(['pending','ready'].includes(c.status)?c.attempt!==0:c.attempt<1))fail();
   // Each prior attempt must have an opening and a tied reveal. The current
   // attempt has one opening, plus a reveal only for a published outcome.
   // A revision is the release-event count, not proof of publication authority.
   if(c.attempt>2048)fail();
   releasedEvents+=result?2*c.attempt:timed?2*c.attempt-1:0;
   if(releasedEvents>x.revision)fail();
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
 if(releasedEvents!==x.revision||[...cards.values()].filter(c=>c.status==='decided').length!==x.completed)fail();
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
 if(!r.ok||!r.body||Number(r.headers.get('content-length'))>MAX_BYTES){
  // Reject before reading, but release the response stream so an invalid
  // or oversized response does not continue downloading in the background.
  if(r.body)await r.body.cancel().catch(()=>{});
  fail();
 }
 const reader=r.body.getReader(),decoder=new TextDecoder('utf-8',{fatal:true});let size=0,json='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX_BYTES)fail();json+=decoder.decode(value,{stream:true});}json+=decoder.decode();}
 finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
 return validateHubSnapshot(JSON.parse(json));
}
const label={pending:'Awaiting entrants',ready:'Ready',voting:'Voting open',awaiting:'Result pending',rematch:'24-hour rematch required',decided:'Result'};
function el(doc,tag,cls,text){const a=doc.createElement(tag);if(cls)a.className=cls;if(text!==undefined)a.textContent=text;return a;}
// Local time is display-only: a deadline never settles a match, publishes a
// result or proves the authoritative voting state.
const renderSessions=new WeakMap();
function clearHub(doc,unavailable=false){
 const get=id=>doc.getElementById(id),select=get('showdown-round'),podium=get('showdown-podium'),status=get('showdown-status');
 renderSessions.get(doc)?.();renderSessions.delete(doc);
 select.onchange=null;select.replaceChildren();get('showdown-rounds').replaceChildren();podium.replaceChildren();podium.hidden=true;
 get('showdown-title').textContent='';get('showdown-progress').textContent='';
 get('showdown-tournament').hidden=true;status.hidden=false;
 status.replaceChildren(el(doc,'h2','',unavailable?'Tournament unavailable':'Not open yet'),
  el(doc,'p','',unavailable?'Please try again later. No voting is available here.':'No tournament or voting is currently active.'));
}
// Opening positions stay distinct even when two titles and systems coincide.
// Only the already validated source links and published winners advance a game.
function gameOptions(doc,select,opening){
 const entries=new Map(),names=new Map();
 for(const card of opening.cards)for(const slot of card.slots){
  const name=slot.title+' · '+slot.system;
  names.set(name,(names.get(name)??0)+1);
  entries.set(card.id+':'+slot.choice,{card,slot,name});
 }
 const group=el(doc,'optgroup');group.label='Follow a game';
 const order=new Intl.Collator('en-GB',{numeric:true,sensitivity:'base'});
 for(const [key,entry] of [...entries].sort((a,b)=>order.compare(a[1].name,b[1].name))){
  if(names.get(entry.name)>1)entry.name+=' · '+entry.card.id+' '+entry.slot.choice;
  const option=el(doc,'option','',entry.name);option.value=key;group.append(option);
 }
 select.append(group);
 return entries;
}
function gamePath(groups,{card,slot}){
 const path=[{card,slot,round:groups[0]}];
 const final=groups.length-2;
 for(let i=0;i<final&&card.status==='decided';i++){
  // Only defeated semi-finalists continue, in the third-place playoff.
  if(!slot.winner&&i!==final-1)break;
  const round=slot.winner?groups[i+1]:groups.at(-1);
  const prior=card.id;
  card=round.cards.find(c=>c.slots.some(s=>s.source===prior));
  slot=card.slots.find(s=>s.source===prior);
  path.push({card,slot,round});
 }
 return path;
}
function gameStatus(snapshot,{round,card,slot}){
 if(card.status!=='decided')return round.name+' · '+label[card.status];
 const final=round===snapshot.groups.at(-2),playoff=round.id==='THIRD';
 if(!final&&!playoff)return 'Eliminated · '+round.name;
 // Leave all placings until both medal matches have published results.
 if(!snapshot.podium)return round.name+' · '+(slot.winner?'Won':'Lost');
 if(final)return slot.winner?'Champion':'Runner-up';
 return slot.winner?'Third place':'Fourth place';
}
export function renderHub(doc,data,{clock=Date.now}={}){
 let x;
 try{x=validateHubSnapshot(data);}catch(error){clearHub(doc,true);throw error;}
 const get=id=>doc.getElementById(id),section=get('showdown-tournament'),status=get('showdown-status');
 renderSessions.get(doc)?.();renderSessions.delete(doc);
 const select=get('showdown-round'),root=get('showdown-rounds'),podium=get('showdown-podium');
 if(x.status==='inactive'){clearHub(doc);return;}
 get('showdown-title').textContent=x.genre+' tournament';get('showdown-progress').textContent=x.completed+' / '+x.total+' matches completed';
 select.replaceChildren();
 // Independent bracket branches may open later-round matches while an
 // earlier round is still unfinished. Surface published voting first, without
 // interpreting device time as voting authority or fetching another snapshot.
 const votingCounts=new Map(x.groups.map(g=>[g.id,g.cards.filter(c=>c.status==='voting').length]));
 for(const g of x.groups){
  const count=votingCounts.get(g.id);
  const option=el(doc,'option','',g.name+(count?' · '+count+' voting':''));option.value=g.id;select.append(option);
 }
 const entries=gameOptions(doc,select,x.groups[0]);
 const next=x.groups.find(g=>votingCounts.get(g.id)>0)??x.groups.find(g=>g.cards.some(c=>c.status!=='decided'))??x.groups.at(-2);
 select.value=next.id;
 const view=doc.defaultView;let timer=null,visibleDeadlines=[];
 const stop=()=>{if(timer!==null){view.clearTimeout(timer);timer=null;}};
 const refresh=()=>{
  stop();if(doc.hidden)return;
  const now=clock();
  if(!Number.isSafeInteger(now)||now<0||now>8640000000000000){
   for(const {node} of visibleDeadlines)node.textContent='Scheduled deadline estimate unavailable (device time)';
   // A temporarily invalid clock must not strand the visible estimate.
   if(view&&visibleDeadlines.length)timer=view.setTimeout(refresh,60000);
   return;
  }
  let delay=Infinity;
  for(const {card,node} of visibleDeadlines){
   const remaining=card.deadline-now;
   // Keep the published status separate from the device's time estimate.
   let message='Scheduled deadline passed (device time)';
   if(remaining>0){
    const minutes=Math.ceil(remaining/60000),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60),mins=minutes%60;
    message='Scheduled deadline in '+(days?days+'d ':'')+(hours?hours+'h ':'')+mins+'m (device time)';
    // The displayed minutes round up. At 61 seconds the label changes in
    // one second, while an exact whole minute stays valid for 60 seconds.
    delay=Math.min(delay,remaining%60000||60000);
   }
   if(node.textContent!==message)node.textContent=message;
  }
  if(view&&Number.isFinite(delay))timer=view.setTimeout(refresh,Math.max(1,delay));
 };
 const draw=()=>{
  stop();visibleDeadlines=[];
  const entry=entries.get(select.value),g=x.groups.find(g=>g.id===select.value);
  if(!entry&&!g)return;
  const matches=entry?gamePath(x.groups,entry):g.cards.map(card=>({card}));
  const panel=el(doc,'section','showdown-round-panel'),grid=el(doc,'div','showdown-cards');
  const heading=el(doc,'h3','',entry?entry.name:g.name);
  if(entry)heading.append(el(doc,'small','showdown-game-status',gameStatus(x,matches.at(-1))));
  panel.append(heading,grid);
  for(const {card:c,slot:followed,round} of matches){
   const row=el(doc,'article','showdown-match'),head=el(doc,'div','showdown-match-header');
   head.append(el(doc,'strong','',c.id));
   if(round)head.append(el(doc,'span','',round.name));
   head.append(el(doc,'span','',label[c.status]));row.append(head);
   for(const s of c.slots){
    const slot=el(doc,'div','showdown-slot'+(s.winner?' winner':'')+(s===followed?' followed':''));
    const name=el(doc,'span','showdown-slot-name',s.title);
    if(s.system)name.append(el(doc,'small','',s.system+(s===followed?' · Following':'')+(s.winner?' · Winner':'')));
    slot.append(el(doc,'span','',s.choice),name,el(doc,'span','showdown-count',s.votes===null?'—':String(s.votes)));row.append(slot);
   }
   // Only validated, explicitly published outcomes may display a vote summary.
   if(c.status==='decided'||c.status==='rematch'){
    const [a,b]=c.slots,total=a.votes+b.votes,unit=n=>n===1?' vote':' votes';
    const summary=c.status==='rematch'?'Tie · '+total+unit(total)+' cast':
     (a.winner?'A':'B')+' wins by '+Math.abs(a.votes-b.votes)+unit(Math.abs(a.votes-b.votes))+' · '+total+unit(total)+' cast';
    row.append(el(doc,'p','showdown-result',summary));
   }
   if(c.deadline!==null){
    row.append(el(doc,'p','showdown-deadline','Scheduled deadline (local time): '+new Date(c.deadline).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})));
    if(c.status==='voting'){
     const node=el(doc,'p','showdown-deadline');row.append(node);visibleDeadlines.push({card:c,node});
    }
   }
   grid.append(row);
  }
  root.replaceChildren(panel);refresh();
 };
 doc.addEventListener?.('visibilitychange',refresh);
 renderSessions.set(doc,()=>{stop();doc.removeEventListener?.('visibilitychange',refresh);select.onchange=null;visibleDeadlines=[];});
 select.onchange=draw;draw();
 podium.replaceChildren();podium.hidden=x.podium===null;
 if(x.podium){
  // The same title can compete on both systems. Use the validated deciding
  // match and winner flag, never a lookup by title or a tournament-wide sum.
  const grid=el(doc,'div','showdown-podium-grid');
  const final=x.groups.at(-2).cards[0],playoff=x.groups.at(-1).cards[0];
  for(const [title,match,won] of [
   ['Champion',final,true],['Runner-up',final,false],
   ['Third place',playoff,true],['Fourth place',playoff,false]
  ]){
   const slot=match.slots.find(s=>s.winner===won);
   const detail=[slot.system,match===final?'Final':'Playoff',slot.votes+(slot.votes===1?' vote':' votes')].join(' · ');
   const box=el(doc,'div','showdown-place');
   box.append(el(doc,'strong','',title),el(doc,'span','',slot.title),el(doc,'small','showdown-place-detail',detail));
   grid.append(box);
  }
  podium.append(el(doc,'h3','','Final standings'),grid);
 }
 status.hidden=true;section.hidden=false;
}
if(typeof document!=='undefined'){
 loadHubSnapshot().then(x=>renderHub(document,x)).catch(()=>{
  clearHub(document,true);
 });
}
