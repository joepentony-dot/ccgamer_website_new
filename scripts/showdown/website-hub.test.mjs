import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createTournament,openMatch,expectedPreparedSettlement} from './engine.mjs';
import {projectHubDraft} from './presentation.mjs';
import {SHOWDOWN_HUB_ENABLED,validateHubSnapshot,loadHubSnapshot,renderHub} from '../../resources/js/showdown-hub.mjs';
const H=3600000;
const catalogue=Array.from({length:16},(_,i)=>({system:'C64',id:'g'+i,slug:'g'+i,title:'Test '+i,genres:['shooting']}));
const event=(matchId,action,releasedAt)=>({matchId,attempt:1,action,releasedAt});
const fixture=(games=catalogue,counts={A:2,B:1})=>{
 let state=createTournament({id:'test-cup',genre:'shooting',entrants:games.map(g=>'C64:'+g.id)});
 const releases=[];let at=0,i=0;
 for(const m of state.matches){
  state=openMatch(state,m.id,{openedAt:at,videoIds:['V'+String(++i).padStart(10,'0')]});
  releases.push(event(m.id,'open',at));at+=48*H;
  state=expectedPreparedSettlement(state,m.id,{now:at,counts});releases.push(event(m.id,'reveal',at));
 }
 // Test-only adapter. No production converter or approval invented.
 const snapshot=events=>{const draft=projectHubDraft({state,catalogue:games,releaseEvents:events,now:at});
   const {mode,publishEnabled,releaseQualified,...dto}=draft;return {schemaVersion:1,status:'published',...dto};};
 return {state,releases,at,snapshot};
};
const get=(d,id)=>d.groups.flatMap(g=>g.cards).find(c=>c.id===id);
test('actual website route starts inactive without fetching, publishing or loading private fixture code',async()=>{
 const html=await readFile(new URL('../../community/showdown/index.html',import.meta.url),'utf8');
 const data=JSON.parse(await readFile(new URL('../../data/retro-gaming-showdown.json',import.meta.url),'utf8'));
 assert.equal(SHOWDOWN_HUB_ENABLED,false);assert.deepEqual(validateHubSnapshot(data),{schemaVersion:1,status:'inactive'});
 let calls=0;assert.deepEqual(await loadHubSnapshot({fetcher:async()=>{calls++;throw new Error('unexpected');}}),data);
 assert.equal(calls,0);assert.match(html,/noindex,nofollow/);assert.match(html,/id="showdown-tournament" hidden/);assert.doesNotMatch(html,/scripts\/showdown|iframe|<video|supabase|<canvas/i);
});
test('strict published snapshot accepts exact shadow DTO and rejects private data or hidden progression',()=>{
 const f=fixture(),held=f.snapshot(f.releases.slice(0,1));assert.equal(get(held,'R1M1').status,'awaiting');
 assert.deepEqual(validateHubSnapshot(held),held);
 const corrupt=structuredClone(held);get(corrupt,'R1M1').slots[0].votes=2;assert.throws(()=>validateHubSnapshot(corrupt));
 const leaked=structuredClone(held);Object.assign(get(leaked,'R2M1').slots[0],{title:'Test 0',system:'C64'});assert.throws(()=>validateHubSnapshot(leaked));
 const extra=structuredClone(held);get(extra,'R1M1').slots[0].channelId='secret';assert.throws(()=>validateHubSnapshot(extra));
 assert.throws(()=>validateHubSnapshot(projectHubDraft({state:f.state,catalogue,releaseEvents:[],now:f.at})));
 const complete=f.snapshot(f.releases);assert.equal(validateHubSnapshot(complete).podium.champion,'Test 0');
 const premature=f.snapshot(f.releases.slice(0,-1));premature.podium=complete.podium;assert.throws(()=>validateHubSnapshot(premature));
});
test('qualified future loader single fixed-path fetch, rejects redirects/errors/oversized data',async()=>{
 const f=fixture(),dto=f.snapshot(f.releases);let count=0;
 const result=await loadHubSnapshot({enabled:true,fetcher:async(path,opts)=>{count++;assert.equal(path,'/data/retro-gaming-showdown.json');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');assert.equal(opts.cache,'no-store');return new Response(JSON.stringify(dto));}});
 assert.equal(count,1);assert.deepEqual(result,dto);
 await assert.rejects(loadHubSnapshot({enabled:true,fetcher:async()=>new Response('bad',{status:500})}));
 await assert.rejects(loadHubSnapshot({enabled:true,fetcher:async()=>new Response(' '.repeat(128*1024+1))}));
});
test('audience DOM round navigation, final standings and inactive state (minimal DOM contract; not native browser)',()=>{
 const f=fixture(),dto=f.snapshot(f.releases);
 class Element{constructor(tag=''){this.tag=tag;this.children=[];this.textContent='';this.hidden=false;this.value='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=[...x];}}
 const elements=new Map(['showdown-tournament','showdown-status','showdown-title','showdown-progress','showdown-round','showdown-rounds','showdown-podium'].map(id=>[id,new Element()]));
 const doc={getElementById:id=>elements.get(id),createElement:tag=>new Element(tag)};
 renderHub(doc,dto);assert.equal(elements.get('showdown-tournament').hidden,false);assert.equal(elements.get('showdown-progress').textContent,'16 / 16 matches completed');
 const options=elements.get('showdown-round').children;
 assert.deepEqual(options.slice(0,5).map(o=>o.value),['R1','R2','R3','R4','THIRD']);
 assert.equal(options.length,6);
 assert.equal(elements.get('showdown-podium').hidden,false);
 const select=elements.get('showdown-round');select.value='R1';select.onchange();const grid=elements.get('showdown-rounds').children[0].children[1];assert.equal(grid.children.length,8);
 renderHub(doc,{schemaVersion:1,status:'inactive'});assert.equal(elements.get('showdown-tournament').hidden,true);assert.equal(elements.get('showdown-status').hidden,false);
});

test('published result totals must fit the same safe integer range as authoritative settlement',()=>{
 const f=fixture(),max=Number.MAX_SAFE_INTEGER;
 const decided=f.snapshot(f.releases.slice(0,2)),slots=get(decided,'R1M1').slots;
 slots[0].votes=max-1;slots[1].votes=1;
 assert.deepEqual(validateHubSnapshot(decided),decided);
 slots[0].votes=max;assert.throws(()=>validateHubSnapshot(decided),/Invalid tournament snapshot/);
 const tied=f.snapshot([]),card=get(tied,'R1M1');tied.revision=2;
 card.status='rematch';card.attempt=1;
 for(const slot of card.slots)slot.votes=Math.floor(max/2);
 assert.deepEqual(validateHubSnapshot(tied),tied);
 for(const slot of card.slots)slot.votes=max;
 assert.throws(()=>validateHubSnapshot(tied),/Invalid tournament snapshot/);
});

test('audience deadline estimates update without fetching or changing published results, and stop on inactive state',()=>{
 const f=fixture(),dto=f.snapshot(f.releases.slice(0,1)),card=get(dto,'R1M1');
 card.status='voting';
 let now=card.deadline-61000,nextId=0;const timers=new Map(),listeners=new Map();
 class Element{constructor(){this.children=[];this.textContent='';this.hidden=false;this.value='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=[...x];}}
 const elements=new Map(['showdown-tournament','showdown-status','showdown-title','showdown-progress','showdown-round','showdown-rounds','showdown-podium'].map(id=>[id,new Element()]));
 const doc={hidden:false,getElementById:id=>elements.get(id),createElement:()=>new Element(),
  defaultView:{setTimeout:(fn,delay)=>{timers.set(++nextId,{fn,delay});return nextId;},clearTimeout:id=>timers.delete(id)},
  addEventListener:(name,fn)=>listeners.set(name,fn),removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name);}};
 const all=node=>[node.textContent,...node.children.flatMap(all)].join(' ');
 const shown=()=>all(elements.get('showdown-rounds'));
 const tick=()=>{assert.equal(timers.size,1);const [id,t]=[...timers][0];timers.delete(id);t.fn();};
 const original=structuredClone(dto);
 renderHub(doc,dto,{clock:()=>now});
 assert.match(shown(),/Scheduled deadline in 2m \(device time\)/);
 assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,1000);
 now=card.deadline-60000;tick();assert.match(shown(),/Scheduled deadline in 1m/);assert.equal([...timers.values()][0].delay,60000);
 now=card.deadline-1000;tick();assert.match(shown(),/Scheduled deadline in 1m/);assert.equal([...timers.values()][0].delay,1000);
 doc.hidden=true;listeners.get('visibilitychange')();assert.equal(timers.size,0);
 now=card.deadline;doc.hidden=false;listeners.get('visibilitychange')();
 assert.match(shown(),/Scheduled deadline passed \(device time\)/);assert.equal(timers.size,0);
 assert.match(shown(),/Voting open/);assert.deepEqual(dto,original);assert.equal(card.slots[0].votes,null);
 const select=elements.get('showdown-round');select.value='R2';select.onchange();assert.doesNotMatch(shown(),/Scheduled deadline/);assert.equal(timers.size,0);
 select.value='R1';select.onchange();assert.match(shown(),/deadline passed/);
 renderHub(doc,{schemaVersion:1,status:'inactive'});assert.equal(listeners.size,0);assert.equal(timers.size,0);
 assert.equal(elements.get('showdown-rounds').children.length,0);assert.equal(elements.get('showdown-title').textContent,'');assert.equal(select.onchange,null);
});
test('replacing an active snapshot cancels its deadline timer and only tracks the current round',()=>{
 const f=fixture(),dto=f.snapshot(f.releases.slice(0,1));get(dto,'R1M1').status='voting';
 class Element{constructor(){this.children=[];this.textContent='';this.hidden=false;this.value='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=[...x];}}
 const elements=new Map(['showdown-tournament','showdown-status','showdown-title','showdown-progress','showdown-round','showdown-rounds','showdown-podium'].map(id=>[id,new Element()]));
 let id=0;const timers=new Map(),listeners=new Set();
 const doc={getElementById:id=>elements.get(id),createElement:()=>new Element(),defaultView:{setTimeout:(fn,delay)=>{timers.set(++id,{fn,delay});return id;},clearTimeout:id=>timers.delete(id)},addEventListener:(name,fn)=>listeners.add(fn),removeEventListener:(name,fn)=>listeners.delete(fn)};
 renderHub(doc,dto,{clock:()=>0});assert.equal(timers.size,1);const oldId=[...timers.keys()][0];
 renderHub(doc,dto,{clock:()=>0});assert.equal(timers.size,1);assert.equal(timers.has(oldId),false);assert.equal(listeners.size,1);
 const select=elements.get('showdown-round');select.value='R2';select.onchange();assert.equal(timers.size,0);
 select.value='R1';select.onchange();assert.equal(timers.size,1);
 renderHub(doc,f.snapshot(f.releases));assert.equal(timers.size,0);
 renderHub(doc,{schemaVersion:1,status:'inactive'});assert.equal(listeners.size,0);
});

test('audience opens the round with published voting even when an earlier round remains unfinished',()=>{
 const groups=[],cards=new Map();
 const roundNames=['Round of 16','Quarter-finals','Semi-finals','Grand final','Third-place playoff'];
 for(let i=0;i<5;i++){
  const third=i===4,r=i+1,id=third?'THIRD':'R'+r,group={id,name:roundNames[i],cards:[]};
  for(let j=0;j<(third?1:16/2**r);j++){
   const cid=third?'THIRD':id+'M'+(j+1);
   const sources=third?['R3M1','R3M2']:r===1?[null,null]:['R'+(r-1)+'M'+(j*2+1),'R'+(r-1)+'M'+(j*2+2)];
   const slots=sources.map((source,k)=>{
    const feeder=cards.get(source),prior=feeder?.status==='decided'?feeder.slots.find(s=>third?!s.winner:s.winner):null;
    return {choice:k?'B':'A',title:source?(prior?.title??'To be decided'):'Fixture '+(j*2+k),system:source?(prior?.system??''):'C64',winner:false,source,votes:null};
   });
   const c={id:cid,status:slots.every(s=>s.system)?'ready':'pending',attempt:0,deadline:null,slots};
   if(cid==='R1M1'||cid==='R1M2'){
    c.status='decided';c.attempt=1;slots[0].winner=true;slots[0].votes=2;slots[1].votes=1;
   }
   if(cid==='R2M1'){c.status='voting';c.attempt=1;c.deadline=100000;}
   cards.set(cid,c);group.cards.push(c);
  }
  groups.push(group);
 }
 const dto={schemaVersion:1,status:'published',tournamentId:'test-cup',genre:'shooting',revision:5,size:16,completed:2,total:16,groups,podium:null};
 const original=structuredClone(dto);
 class Element{constructor(){this.children=[];this.textContent='';this.hidden=false;this.value='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=[...x];}}
 const elements=new Map(['showdown-tournament','showdown-status','showdown-title','showdown-progress','showdown-round','showdown-rounds','showdown-podium'].map(id=>[id,new Element()]));
 const doc={getElementById:id=>elements.get(id),createElement:()=>new Element()};
 const select=elements.get('showdown-round'),text=()=>elements.get('showdown-rounds').children[0].children[0].textContent;
 renderHub(doc,dto,{clock:()=>0});
 assert.equal(select.value,'R2');assert.equal(text(),'Quarter-finals');
 assert.equal(select.children[1].textContent,'Quarter-finals · 1 voting');
 assert.equal(select.children[0].textContent,'Round of 16');
 assert.deepEqual(dto,original);
 select.value='R1';select.onchange();assert.equal(text(),'Round of 16');
 // A published awaiting status must not be advertised as open; when there
 // are no open rounds the existing earliest-unfinished fallback is preserved.
 cards.get('R2M1').status='awaiting';
 renderHub(doc,dto,{clock:()=>0});
 assert.equal(select.value,'R1');assert.equal(select.children[1].textContent,'Quarter-finals');
 renderHub(doc,{schemaVersion:1,status:'inactive'});
 assert.equal(select.children.length,0);assert.equal(select.onchange,null);
});

test('rejected HTTP responses and declared oversized streams are cancelled before reading',async()=>{
 for(const scenario of [{ok:false,length:null},{ok:true,length:String(128*1024+1)},{ok:false,length:null,cancelReject:true}]){
  let cancels=0,reads=0;
  const fetcher=async()=>({
   ok:scenario.ok,headers:{get:()=>scenario.length},
   body:{cancel:async()=>{cancels++;if(scenario.cancelReject)throw new Error('cancel failed');},
    getReader:()=>{reads++;throw new Error('unexpected body read');}}
  });
  await assert.rejects(loadHubSnapshot({enabled:true,fetcher}),/Invalid tournament snapshot/);
  assert.equal(cancels,1);assert.equal(reads,0);
 }
});

test('published result summary distinguishes winners and ties without showing unreleased counts',()=>{
 const f=fixture();
 class Element{constructor(){this.children=[];this.textContent='';this.hidden=false;this.value='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=[...x];}}
 const elements=new Map(['showdown-tournament','showdown-status','showdown-title','showdown-progress','showdown-round','showdown-rounds','showdown-podium'].map(id=>[id,new Element()]));
 const doc={getElementById:id=>elements.get(id),createElement:()=>new Element()};
 const collect=node=>[...(node.className==='showdown-result'?[node.textContent]:[]),...node.children.flatMap(collect)];
 const summaries=()=>collect(elements.get('showdown-rounds'));
 const held=f.snapshot(f.releases.slice(0,1)),decided=f.snapshot(f.releases.slice(0,2));
 renderHub(doc,held);assert.deepEqual(summaries(),[]);
 get(held,'R1M1').status='voting';renderHub(doc,held,{clock:()=>0});assert.deepEqual(summaries(),[]);
 const unchanged=structuredClone(decided);
 renderHub(doc,decided);assert.deepEqual(summaries(),['A wins by 1 vote · 3 votes cast']);assert.deepEqual(decided,unchanged);
 const bWins=f.snapshot(f.releases.slice(0,2)),card=get(bWins,'R1M1'),[a,b]=card.slots;
 a.winner=false;a.votes=0;b.winner=true;b.votes=2;
 Object.assign(get(bWins,'R2M1').slots[0],{title:b.title,system:b.system});
 renderHub(doc,bWins);assert.deepEqual(summaries(),['B wins by 2 votes · 2 votes cast']);
 const tie=f.snapshot([]),t=get(tie,'R1M1');tie.revision=2;t.status='rematch';t.attempt=1;t.slots.forEach(s=>s.votes=0);
 renderHub(doc,tie);assert.deepEqual(summaries(),['Tie · 0 votes cast']);
 t.slots.forEach(s=>s.votes=5);renderHub(doc,tie);assert.deepEqual(summaries(),['Tie · 10 votes cast']);
 renderHub(doc,{schemaVersion:1,status:'inactive'});assert.deepEqual(summaries(),[]);
});

test('standings identify same-title platforms and the votes in each medal match',()=>{
 const f=fixture(),dto=f.snapshot(f.releases);
 // Both finals feature the same game on two systems. B wins the final but
 // A wins the playoff, so neither title matching nor a fixed slot order works.
 for(const g of dto.groups)for(const card of g.cards)for(const slot of card.slots){
  slot.system=Number(slot.title.slice(5))<8?'C64':'AMIGA';
  slot.title='Twin Stars';
 }
 for(const key of Object.keys(dto.podium))dto.podium[key]='Twin Stars';
 const [a,b]=get(dto,'R4M1').slots;
 Object.assign(a,{winner:false,votes:1});Object.assign(b,{winner:true,votes:7});
 const [c,d]=get(dto,'THIRD').slots;c.votes=5;d.votes=0;
 class Node{constructor(){this.children=[];}append(...nodes){this.children.push(...nodes);}replaceChildren(...nodes){this.children=nodes;}}
 const nodes=new Map(),doc={createElement:()=>new Node(),getElementById(id){if(!nodes.has(id))nodes.set(id,new Node());return nodes.get(id);}};
 const podium=doc.getElementById('showdown-podium');
 const original=structuredClone(dto);
 renderHub(doc,dto);
 assert.deepEqual(podium.children[1].children.map(box=>box.children.map(n=>n.textContent)),[
  ['Champion','Twin Stars','AMIGA · Final · 7 votes'],
  ['Runner-up','Twin Stars','C64 · Final · 1 vote'],
  ['Third place','Twin Stars','C64 · Playoff · 5 votes'],
  ['Fourth place','Twin Stars','AMIGA · Playoff · 0 votes']
 ]);
 assert.deepEqual(dto,original);
 renderHub(doc,f.snapshot(f.releases.slice(0,-1)));
 assert.equal(podium.hidden,true);assert.deepEqual(podium.children,[]);
});

test('invalid replacement snapshot clears previous bracket, standings, timers and selector; valid recovery resets status',()=>{
 const f=fixture();
 class Element{constructor(){this.children=[];this.textContent='';this.hidden=false;this.value='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}}
 for(const kind of ['voting','completed','initial']){
  const nodes=new Map(),timers=new Map(),listeners=new Map();let timerId=0;
  const doc={hidden:false,createElement:()=>new Element(),getElementById(id){if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);},
   defaultView:{setTimeout(fn){timers.set(++timerId,fn);return timerId;},clearTimeout(id){timers.delete(id);}},
   addEventListener(name,fn){listeners.set(name,fn);},removeEventListener(name,fn){if(listeners.get(name)===fn)listeners.delete(name);}};
  const getNode=id=>doc.getElementById('showdown-'+id);
  const voting=f.snapshot(f.releases.slice(0,1));get(voting,'R1M1').status='voting';
  const completed=f.snapshot(f.releases);
  if(kind!=='initial'){
   renderHub(doc,kind==='voting'?voting:completed,{clock:()=>0});
   assert.equal(getNode('tournament').hidden,false);
   assert.equal(timers.size,kind==='voting'?1:0);
   assert.equal(getNode('podium').hidden,kind==='voting');
  }
  const bad=structuredClone(completed);bad.completed=-1;
  assert.throws(()=>renderHub(doc,bad),/Invalid tournament snapshot/);
  assert.equal(getNode('tournament').hidden,true);
  assert.equal(getNode('status').hidden,false);
  assert.equal(getNode('status').children[0].textContent,'Tournament unavailable');
  assert.equal(getNode('title').textContent,'');
  assert.equal(getNode('progress').textContent,'');
  assert.equal(getNode('round').children.length,0);
  assert.equal(getNode('round').onchange,null);
  assert.equal(getNode('rounds').children.length,0);
  assert.equal(getNode('podium').children.length,0);
  assert.equal(getNode('podium').hidden,true);
  assert.equal(timers.size,0);assert.equal(listeners.size,0);
  renderHub(doc,{schemaVersion:1,status:'inactive'});
  assert.equal(getNode('status').children[0].textContent,'Not open yet');
  renderHub(doc,voting,{clock:()=>0});
  assert.equal(getNode('tournament').hidden,false);assert.equal(getNode('status').hidden,true);
  assert.equal(timers.size,1);assert.equal(listeners.size,1);
  renderHub(doc,{schemaVersion:1,status:'inactive'});
  assert.equal(timers.size,0);assert.equal(listeners.size,0);
 }
});

test('published revision equals the exact opening and reveal count for all bracket sizes and rematches',()=>{
 const malformed=[],valid=[];
 for(const size of [16,32,64]){
  const games=Array.from({length:size},(_,i)=>({system:'C64',id:'r'+i,slug:'r'+i,title:'Revision '+i,genres:['shooting']}));
  let state=createTournament({id:'revision-cup',genre:'shooting',entrants:games.map(g=>'C64:'+g.id)});
  let now=0,serial=0;
  const events=[];
  const snapshot=()=>{const {mode,publishEnabled,releaseQualified,...dto}=projectHubDraft({state,catalogue:games,releaseEvents:events,now});return {schemaVersion:1,status:'published',...dto};};
  const remember=()=>{const d=snapshot();valid.push(d);for(const delta of [-1,1])if(d.revision+delta>=0)malformed.push({...d,revision:d.revision+delta});};
  const open=()=>{state=openMatch(state,'R1M1',{openedAt:now,videoIds:['V'+String(++serial).padStart(10,'0')]});events.push({matchId:'R1M1',attempt:serial,action:'open',releasedAt:now});};
  const reveal=counts=>{now=state.matches[0].attempts.at(-1).deadline;state=expectedPreparedSettlement(state,'R1M1',{now,counts});events.push({matchId:'R1M1',attempt:serial,action:'reveal',releasedAt:now});};
  remember();open();remember();now=state.matches[0].attempts.at(-1).deadline;remember();reveal({A:3,B:3});remember();
  open();remember();reveal({A:1,B:1});remember();open();remember();reveal({A:2,B:1});remember();
  const wrongAttempt=structuredClone(snapshot());get(wrongAttempt,'R1M1').attempt=1;malformed.push(wrongAttempt);
  const huge=structuredClone(snapshot());get(huge,'R1M1').attempt=Number.MAX_SAFE_INTEGER;malformed.push(huge);
  malformed.push({...snapshot(),revision:4097});
 }
 for(const d of valid)assert.deepEqual(validateHubSnapshot(d),d);
 for(const d of malformed)assert.throws(()=>validateHubSnapshot(d),/Invalid tournament snapshot/);
 const f=fixture(),completed=f.snapshot(f.releases);
 assert.deepEqual(validateHubSnapshot(completed),completed);
 assert.throws(()=>validateHubSnapshot({...completed,revision:0}),/Invalid tournament snapshot/);
});

test('invalid device clock marks deadline estimate unavailable and recovers without changing voting state',()=>{
 const f=fixture();
 for(const invalid of [NaN,Infinity,-1,1.5,8640000000000001]){
  const dto=f.snapshot(f.releases.slice(0,1)),card=get(dto,'R1M1');card.status='voting';
  const original=structuredClone(dto);
  let now=card.deadline-120000,id=0;
  const timers=new Map(),listeners=new Map(),nodes=new Map();
  class Element{constructor(){this.children=[];this.textContent='';this.hidden=false;this.value='';}append(...x){this.children.push(...x);}replaceChildren(...x){this.children=x;}}
  const doc={hidden:false,createElement:()=>new Element(),getElementById(k){if(!nodes.has(k))nodes.set(k,new Element());return nodes.get(k);},
   defaultView:{setTimeout(fn,delay){timers.set(++id,{fn,delay});return id;},clearTimeout(k){timers.delete(k);}},
   addEventListener(k,fn){listeners.set(k,fn);},removeEventListener(k,fn){listeners.delete(k);}};
  const read=e=>[e.textContent,...e.children.flatMap(read)].join(' ');
  const shown=()=>read(doc.getElementById('showdown-rounds'));
  const tick=()=>{assert.equal(timers.size,1);const [k,t]=[...timers][0];timers.delete(k);t.fn();};
  renderHub(doc,dto,{clock:()=>now});
  assert.match(shown(),/Scheduled deadline in 2m/);
  now=invalid;tick();assert.match(shown(),/estimate unavailable/);
  assert.equal(timers.size,1);assert.equal([...timers.values()][0].delay,60000);assert.match(shown(),/Voting open/);
  doc.hidden=true;listeners.get('visibilitychange')();assert.equal(timers.size,0);
  doc.hidden=false;listeners.get('visibilitychange')();assert.equal(timers.size,1);
  now=card.deadline-1000;tick();assert.match(shown(),/Scheduled deadline in 1m/);
  now=card.deadline;tick();assert.match(shown(),/deadline passed/);assert.equal(timers.size,0);
  assert.deepEqual(dto,original);
  renderHub(doc,{schemaVersion:1,status:'inactive'});assert.equal(listeners.size,0);assert.equal(timers.size,0);
 }
});

function followFixture(dto){
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.textContent='';}
  append(...items){this.children.push(...items);}
  replaceChildren(...items){this.children=items;}
 }
 const nodes=new Map(),timers=new Map();
 let serial=0;
 const doc={createElement:tag=>new Element(tag),getElementById(id){
  if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id);
 },defaultView:{setTimeout(fn){timers.set(++serial,fn);return serial;},clearTimeout(id){timers.delete(id);}}};
 const render=data=>renderHub(doc,data,{clock:()=>0});
 render(dto);
 const select=doc.getElementById('showdown-round'),root=doc.getElementById('showdown-rounds');
 const group=select.children.find(child=>child.tag==='optgroup');
 assert.equal(group?.label,'Follow a game');
 assert.equal(group.children.length,dto.size);
 const choose=value=>{select.value=value;select.onchange();};
 const cards=()=>root.children[0].children[1].children;
 const path=()=>cards().map(row=>row.children[0].children[0].textContent);
 const status=()=>root.children[0].children[0].children[0].textContent;
 return {select,root,options:group.children,choose,cards,path,timers,render,status};
}

test('follow a game by opening slot through the final or playoff, even with identical titles',()=>{
 const f=fixture(),dto=f.snapshot(f.releases);
 for(const g of dto.groups)for(const c of g.cards)for(const slot of c.slots){
  slot.system=Number(slot.title.slice(5))<8?'C64':'AMIGA';
  slot.title='Twin Stars';
 }
 for(const k of Object.keys(dto.podium))dto.podium[k]='Twin Stars';
 const original=structuredClone(dto),v=followFixture(dto);
 assert.equal(new Set(v.options.map(o=>o.textContent)).size,16);
 for(const [entry,ids] of [
  ['R1M1:A',['R1M1','R2M1','R3M1','R4M1']],
  ['R1M5:A',['R1M5','R2M3','R3M2','R4M1']],
  ['R1M3:A',['R1M3','R2M2','R3M1','THIRD']],
  ['R1M7:A',['R1M7','R2M4','R3M2','THIRD']],
  ['R1M6:B',['R1M6']],['R1M2:A',['R1M2','R2M1']]
 ]){
  v.choose(entry);assert.deepEqual(v.path(),ids);
  const system=Number(entry[3])<=4?'C64':'AMIGA';
  assert.match(v.root.children[0].children[0].textContent,new RegExp(system));
  for(const row of v.cards()){
   const followed=row.children.filter(n=>n.className?.split(' ').includes('followed'));
   assert.equal(followed.length,1);
   assert.match(followed[0].children[1].children[0].textContent,new RegExp(system));
  }
 }
 v.choose('R1M7:A');
 assert.equal(v.cards().at(-1).children[2].className,'showdown-slot followed');
 v.choose('R1');assert.equal(v.cards().length,8);
 assert.deepEqual(dto,original);
});

test('follow a game stops at unpublished results, rematches and elimination and retires clocks',()=>{
 const f=fixture(),dto=f.snapshot(f.releases.slice(0,1));
 get(dto,'R1M1').status='voting';
 const v=followFixture(dto);
 v.choose('R1M1:B');assert.deepEqual(v.path(),['R1M1']);assert.equal(v.timers.size,1);
 assert.equal(v.cards()[0].children[2].children[2].textContent,'—');
 v.choose('R1M2:A');assert.deepEqual(v.path(),['R1M2']);assert.equal(v.timers.size,0);
 v.choose('R1M1:A');assert.equal(v.timers.size,1);
 const tie=f.snapshot([]),card=get(tie,'R1M1');
 tie.revision=2;card.status='rematch';card.attempt=1;
 for(const slot of card.slots)slot.votes=3;
 v.render(tie);v.choose('R1M1:B');
 assert.deepEqual(v.path(),['R1M1']);assert.equal(v.timers.size,0);
 const partial=f.snapshot(f.releases.slice(0,2));
 v.render(partial);v.choose('R1M1:A');assert.deepEqual(v.path(),['R1M1','R2M1']);
 assert.equal(v.cards()[1].children[2].children[1].textContent,'To be decided');
 v.choose('R1M1:B');assert.deepEqual(v.path(),['R1M1']);
 v.render(dto);assert.equal(v.select.value,'R1');
 assert.throws(()=>v.render({...dto,revision:0}));
 assert.equal(v.select.children.length,0);assert.equal(v.root.children.length,0);assert.equal(v.timers.size,0);
 v.render(dto);v.choose('R1M1:A');v.render({schemaVersion:1,status:'inactive'});
 assert.equal(v.select.children.length,0);assert.equal(v.root.children.length,0);assert.equal(v.timers.size,0);
});

test('every match belongs to exactly two opening entrants at every supported size',()=>{
 for(const size of [16,32,64]){
  const games=Array.from({length:size},(_,i)=>({...catalogue[0],id:'g'+i,slug:'g'+i,title:'Test '+i}));
  const f=fixture(games,{A:1,B:2}),v=followFixture(f.snapshot(f.releases));
  const visits=new Map();
  for(const [index,option] of v.options.entries()){
   assert.equal(option.textContent,'Test '+index+' · C64');
   v.choose(option.value);
   for(const row of v.cards()){
    const selected=row.children.filter(n=>n.className?.split(' ').includes('followed'));
    assert.equal(selected.length,1);assert.equal(selected[0].children[1].textContent,'Test '+index);
   }
   for(const id of v.path())visits.set(id,(visits.get(id)??0)+1);
  }
  assert.equal(visits.size,size);
  for(const count of visits.values())assert.equal(count,2);
  v.choose('R1M'+size/2+':B');
  assert.deepEqual(v.path(),Array.from({length:Math.log2(size)},(_,i)=>'R'+(i+1)+'M'+size/2**(i+1)));
 }
});

test('followed game shows placings only with a published podium',()=>{
 const f=fixture(),v=followFixture(f.snapshot(f.releases));
 for(const [entry,result] of [
  ['R1M1:A','Champion'],['R1M5:A','Runner-up'],
  ['R1M3:A','Third place'],['R1M7:A','Fourth place'],
  ['R1M1:B','Eliminated · Round of 16'],['R1M2:A','Eliminated · Quarter-finals']
 ]){
  v.choose(entry);assert.equal(v.status(),result);
 }
 const partial=f.snapshot(f.releases.slice(0,-2));
 assert.equal(partial.podium,null);v.render(partial);
 for(const entry of ['R1M1:A','R1M5:A','R1M3:A','R1M7:A']){
  v.choose(entry);assert.match(v.status(),/^(Grand final|Third-place playoff) · (Won|Lost|Ready)$/);
 }
 v.render(f.snapshot(f.releases.slice(0,1)));v.choose('R1M1:A');
 assert.equal(v.status(),'Round of 16 · Result pending');
});
