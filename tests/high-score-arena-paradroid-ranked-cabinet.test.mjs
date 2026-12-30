import test from 'node:test';
import assert from 'node:assert/strict';
import {mountParadroidRankedCabinet} from '../js/ccg-c64/arena/games/paradroid/ranked-cabinet.mjs';
function setup(){
 const listeners=new Map(),created=[];
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(k,f){listeners.set(k,f)},removeEventListener(k){listeners.delete(k)},ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session:null}})}})}};
 const doc={defaultView:win,visibilityState:'hidden',createElement(tag){const e={tag,children:[],attrs:{},textContent:'',append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},setAttribute(k,v){this.attrs[k]=v},addEventListener(){},removeEventListener(){},remove(){this.removed=true;},insertAdjacentElement(_where,v){this.children.push(v)}};created.push(e);return e;}};
 const stage=doc.createElement('div'),board=doc.createElement('div'),phoneBoard=doc.createElement('div'),lowerBoard=doc.createElement('div');
 let callbacks,read=0,disposed=0,observerPhase='running',displayBoundary=null;
 const makeController=o=>{callbacks=o;return {readBoard(){read++;o.onBoard([{displayName:'Pilot',score:50}]);return Promise.resolve(true)},checkStatus(){},filterNativeFire(b){return b|16},participationChanged(){},get observerPhase(){return observerPhase},get displayBoundary(){return displayBoundary},get canArm(){return false},observe(){return null},dispose(){disposed++}};};
 const args={doc,stage,board,phoneBoard,lowerBoard,mediaVerified:true,makeController};
 return {args,stage,board,phoneBoard,lowerBoard,created,listeners,get callbacks(){return callbacks},setObserverPhase(value){observerPhase=value;},setDisplayBoundary(value){displayBoundary=value;},get reads(){return read},get disposed(){return disposed}};
}
test('ranked cabinet requires exact verified media and production origin',()=>{
 const x=setup();assert.equal(mountParadroidRankedCabinet({...x.args,mediaVerified:false}),null);x.args.doc.defaultView.location.origin='https://example.invalid';assert.equal(mountParadroidRankedCabinet(x.args),null);assert.equal(x.reads,0);
});
test('shared board updates desktop and phone with ten safe text rows',()=>{
 const x=setup(),c=mountParadroidRankedCabinet(x.args);assert(c);assert.equal(x.reads,1);
 for(const board of [x.board,x.phoneBoard,x.lowerBoard]){assert.equal(board.children[0].textContent,'COMMUNITY TOP 10');assert.equal(board.children[1].children.length,10);assert.equal(board.children[1].children[0].children[0].textContent,'#1 Pilot');assert.equal(board.children[1].children[0].children[1].textContent,'50');}
 assert.equal(c.filterNativeFire(239),255);x.callbacks.onBoard([]);assert.equal(x.board.children[2].textContent,'AWAITING FIRST SCORE');
 c.dispose();assert.equal(x.disposed,1);assert.equal(x.listeners.size,0);
 const after=x.board.children;x.callbacks.onBoard([{displayName:'Late',score:90}]);assert.equal(x.board.children,after);
});

test('marquee shows only matching current receipt and never claims guest score submitted',()=>{
 const x=setup(),c=mountParadroidRankedCabinet(x.args);
 const live={score:50,terminalDisplayStable:false},final={score:50,terminalDisplayStable:true};
 assert.equal(c.scoreNote(live),null);assert.equal(c.scoreNote(final),null);
 x.callbacks.onStatus({phase:'starting'});x.callbacks.onStatus({phase:'running'});
 assert.equal(c.scoreNote(live),'AUTOMATIC SCORING ACTIVE');assert.equal(c.scoreNote(final),null);
 x.setObserverPhase('completed');x.callbacks.onStatus({phase:'submitting',localScore:50});
 assert.equal(c.scoreNote(final),'SUBMITTING SCORE');assert.equal(c.scoreNote({...final,score:80}),null);
 x.callbacks.onStatus({phase:'recorded',localScore:50});assert.equal(c.scoreNote(final),'SCORE ACCEPTED');
 x.callbacks.onStatus({phase:'not-ranked',localScore:50});assert.equal(c.scoreNote(final),'SCORE RECEIVED · TOP 10 UNCHANGED');
 x.callbacks.onStatus({phase:'rejected',localScore:50});assert.equal(c.scoreNote(final),'SCORE NOT ACCEPTED');
 c.observe({observation:final});c.observe({observation:live});x.callbacks.onStatus({phase:'recorded',localScore:50});c.observe({observation:final});assert.equal(c.scoreNote(final),null,'Same-score later local game must not inherit the earlier receipt');
 x.callbacks.onStatus({phase:'starting'});assert.equal(c.scoreNote(final),null);
 x.callbacks.onStatus({phase:'running'});x.setObserverPhase('running');assert.equal(c.scoreNote(live),'AUTOMATIC SCORING ACTIVE');
 x.callbacks.onStatus({phase:'local-only'});assert.equal(c.scoreNote(live),null);assert.equal(c.scoreNote(final),null);
 c.dispose();assert.equal(c.scoreNote(final),null);
});

test('unreadable departure clears receipt ownership even before a later identical local final',()=>{
 for(const departure of [null,undefined,{score:50,terminalDisplayStable:false}]){
  const x=setup(),c=mountParadroidRankedCabinet(x.args),final={score:50,terminalDisplayStable:true};
  x.callbacks.onStatus({phase:'starting'});x.callbacks.onStatus({phase:'running'});x.setObserverPhase('completed');
  x.callbacks.onStatus({phase:'submitting',localScore:50});c.observe({observation:final});
  assert.equal(c.scoreNote(final),'SUBMITTING SCORE');
  c.observe({observation:departure});
  // The previous result can arrive while the new display is unreadable.
  x.callbacks.onStatus({phase:'recorded',localScore:50});
  c.observe({observation:{score:0,terminalDisplayStable:false}});
  c.observe({observation:final});
  assert.equal(c.scoreNote(final),null,'Unreadable departure must retire the previous receipt');
  c.dispose();
 }
});

import {createArenaAutomaticEntryPanel} from '../js/ccg-c64/arena/view/arena-entry-panel.mjs';
test('private personal best loads before play and discards previous account response',async()=>{
 const x=setup();let member='a';const pending=[];
 const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:'Paradroid',gameKey:'c64-paradroid',win:x.args.doc.defaultView,participation:{getState:()=>member?{memberId:member,mode:'ranked',displayName:member}:{mode:'guest'}},checkStatus(){},makeBestTransport:()=>({close(){},personalBest({expectedMemberId}){return new Promise(resolve=>pending.push({expectedMemberId,resolve}));}})});
 const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&el.attrs.role!=='status');assert.equal(pending[0].expectedMemberId,'a');
 member='b';entry.paint();assert.equal(label.hidden,true);assert.equal(pending[1].expectedMemberId,'b');
 pending[1].resolve({score:200});await Promise.resolve();assert.equal(label.textContent,'PERSONAL BEST · 200 POINTS');
 pending[0].resolve({score:999});await Promise.resolve();assert.equal(label.textContent,'PERSONAL BEST · 200 POINTS');
 member=null;entry.paint();assert.equal(label.hidden,true);assert.equal(label.textContent,'');entry.dispose();
});

test('settlement reuses session-bound lifecycle best without a second private request',async()=>{
 const x=setup();let member='a';const pending=[];
 const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:'Paradroid',gameKey:'c64-paradroid',win:x.args.doc.defaultView,participation:{getState:()=>member?{memberId:member,mode:'ranked',displayName:member}:{mode:'guest'}},checkStatus(){},makeBestTransport:()=>({close(){},personalBest({expectedMemberId}){return new Promise(resolve=>pending.push({expectedMemberId,resolve}));}})});
 const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&el.attrs.role!=='status');
 assert.equal(pending.length,1);
 entry.status('starting','PREPARING');entry.status('running','ACTIVE');entry.status('submitting','SUBMITTING',50);
 entry.status('recorded','SCORE ACCEPTED',50);
 assert.equal(pending.length,1,'no duplicate post-settlement RPC');
 assert.equal(entry.status('recorded','SCORE ACCEPTED',50,200),'SCORE ACCEPTED');
 assert.equal(label.textContent,'PERSONAL BEST · 200 POINTS · UNCHANGED BY THIS GAME');
 pending[0].resolve({score:10});await Promise.resolve();
 assert.equal(label.textContent,'PERSONAL BEST · 200 POINTS · UNCHANGED BY THIS GAME','pre-play response cannot replace settlement value');
 entry.status('starting','PREPARING');entry.status('submitting','SUBMITTING',50);entry.status('not-ranked','RECEIVED',50);
 assert.equal(entry.status('not-ranked','RECEIVED',50,200),'SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED');
 assert.equal(label.textContent,'PERSONAL BEST · 200 POINTS · UNCHANGED BY THIS GAME');
 assert.equal(pending.length,1,'not-ranked also reuses lifecycle result');
 member='b';entry.paint();assert.equal(label.hidden,true);assert.equal(pending.length,2);
 entry.status('not-ranked','RECEIVED',50,999);assert.equal(label.hidden,true,'old receipt cannot disclose previous member best');
 pending[1].resolve({score:100});await Promise.resolve();assert.equal(label.textContent,'PERSONAL BEST · 100 POINTS');
 member=null;entry.paint();entry.status('recorded','SCORE ACCEPTED',50,999);assert.equal(label.hidden,true);
 entry.dispose();
});

test('personal-best outcome is independent of top five and only claims unchanged with supporting evidence',async()=>{
 const x=setup();let member='a';const pending=[];
 const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:'Paradroid',gameKey:'c64-paradroid',win:x.args.doc.defaultView,participation:{getState:()=>member?{memberId:member,mode:'ranked',displayName:member}:{mode:'guest'}},checkStatus(){},makeBestTransport:()=>({close(){},personalBest(){return new Promise(resolve=>pending.push(resolve));}})});
 const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&el.attrs.role!=='status');
 pending[0]({score:200});await Promise.resolve();
 const settle=(score,best)=>{entry.status('starting','PREPARING');entry.sync(true,true);entry.finish(score);entry.status('submitting','SUBMITTING',score);return entry.status('not-ranked','RECEIVED',score,best);};
 assert.equal(settle(200,200),'SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED');
 assert.match(label.textContent,/UNCHANGED BY THIS GAME/);
 settle(250,250);assert.equal(label.textContent,'PERSONAL BEST · 250 POINTS','off-board improvement is not labelled unchanged');
 settle(100,250);assert.match(label.textContent,/UNCHANGED BY THIS GAME/);
 entry.status('starting','PREPARING');assert.equal(label.textContent,'PERSONAL BEST · 250 POINTS');
 entry.status('submitting','SUBMITTING',300);entry.status('recorded','SCORE ACCEPTED',300,200);
 assert.equal(label.textContent,'PERSONAL BEST · 250 POINTS','impossible lower best response ignored');
 member=null;entry.paint();assert.equal(label.hidden,true);
 entry.status('not-ranked','RECEIVED',100,250);assert.equal(label.hidden,true);
 entry.dispose();
});

test('private Paradroid cabinet forwards only scoped transport and retires previous receipt UI',()=>{
 const x=setup(),makeTransport=()=>({close(){}});
 const c=mountParadroidRankedCabinet({...x.args,makeTransport,pilot:true});
 assert(c);assert.equal(x.callbacks.makeTransport,makeTransport);
 assert.equal(x.board.children[0].textContent,'PRIVATE TOP 10');
 assert.equal(x.phoneBoard.children[0].textContent,'PRIVATE TEST TOP 10');
 const old=x.board.children;c.dispose();x.callbacks.onBoard([{displayName:'Late private',score:80}]);assert.equal(x.board.children,old);
 assert.equal(x.disposed,1);
});


import {createParadroidNativeController} from '../js/ccg-c64/arena/games/paradroid/native-ranked-controller.mjs';
import {createLocalScoreReader} from '../js/ccg-c64/arena/view/future-local-score.mjs';

function paradroidFrames(c){
 const reader=createLocalScoreReader('paradroid'),screenBase=0x4800,vic={d011:16,d016:200,d018:45};
 function frames(mode,score,count){
  const ram=new Uint8Array(65536);
  function pair(row,col,bytes){
   const a=screenBase+40*row+col;
   ram.set(bytes,a);ram.set(Array.from(bytes,v=>v+128),a+40);
  }
  pair(2,15,Buffer.from('313233323433353637','hex'));
  pair(2,38,[48,124]);
  pair(2,24,Array.from(String(score).padStart(14),v=>v===' '?48:Number(v)));
  pair(2,2,Buffer.from({ready:'3b5b1b120e0f121710',playing:'40600a42620e30181725',over:'40600a42620e30181f0e1b'}[mode],'hex'));
  if(mode==='over'){
   pair(10,13,Buffer.from('4d6d1b0a171c4262121c1c121817','hex'));
   pair(22,14,Buffer.from('4d6d0e1b426212170a1d0e0d','hex'));
  }
  let result;
  for(let n=0;n<count;n++){
   const mask=(~c.filterNativeFire(255))&31;
   const observation=reader.observe({ram,screenBase,vic,ran:true});
   assert.equal(observation.score,score);
   result=c.observe({ram,screenBase,vic,observation,meta:{ran:true,mask}});
  }
  return result;
 }
 return frames;
}

// Synthetic screen frames exercise the real reader, admission and settlement.
// Transport is isolated from the live pilot and never publishes a score.
test('Paradroid FIRE rearms after lower and zero scores and refreshes both best and board exactly once',async()=>{
 const win=Object.assign(new EventTarget(),{location:{origin:'https://www.cheekycommodoregamer.co.uk'}});
 const calls=[],boards=[],bests=[];
 let best=0;
 const receipt=(status)=>({status,verification:'community-unverified',publicRankingUpdated:status==='recorded'});
 const c=createParadroidNativeController({enabled:true,mediaVerified:true,win,
  getParticipation:()=>({mode:'ranked',consent:true,memberId:'fixture',displayName:'Pilot'}),
  onStatus:s=>{if(s.personalBest!==undefined)bests.push(s.personalBest);},
  onBoard:rows=>boards.push(rows[0].score),
  makeTransport:()=>({enabled:true,close(){},async status(){calls.push('status');return null;},
   async start(){calls.push('start');return receipt('started');},
   async finish({score}){calls.push(score);const higher=score>best;best=Math.max(score,best);return receipt(higher?'recorded':'not-ranked');},
   async cancel(){calls.push('cancel');return true;},
   async board(limit){calls.push('board-'+limit);return [{displayName:'Pilot',score:best}];},
   async personalBest(){calls.push('best');return {score:best,achievedAt:'2026-12-18T12:00:00Z'};}
  })
 });
 const frames=paradroidFrames(c);
 try{
  let previous=0;
  for(const score of [350,100,0,600]){
   frames('ready',previous,25);assert(c.canArm);
   assert.equal(c.filterNativeFire(239),255);
   await new Promise(resolve=>setImmediate(resolve));
   assert.equal(c.filterNativeFire(255),239,JSON.stringify([score,c.phase,c.observerPhase,calls]));
   frames('playing',0,10);frames('playing',score,2);
   frames('over',score,24);assert.equal(c.phase,'running');
   await frames('over',score,1);
   assert.equal(c.phase,score===0?'zero-score':score===100?'not-ranked':'recorded');
   frames('over',score,30);previous=score;
  }
  assert.deepEqual(boards,[350,350,600]);assert.deepEqual(bests,boards);
  assert.deepEqual(calls,['start',350,'board-10','best','start',100,'board-10','best','start','cancel','start',600,'board-10','best']);
 }finally{c.dispose();}
});

for(const gameKey of ['c64-crossfire-sierra-online','c64-dropzone','c64-paradroid']){
 test(gameKey+' retains the lower-score explanation when focus confirms the same best',async()=>{
  const x=setup();let score=930;
  const participation={getState:()=>({memberId:'a',mode:'ranked',displayName:'Pilot'}),async refresh(){}};
  const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:gameKey,gameKey,
   win:x.args.doc.defaultView,participation,checkStatus(){},
   makeBestTransport:()=>({close(){},async personalBest(){return {score};}})});
  const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&el.attrs.role!=='status');
  const focus=async()=>{x.listeners.get('focus')();await new Promise(resolve=>setImmediate(resolve));};
  try{
   await Promise.resolve();
   entry.status('starting','PREPARING');
   entry.status('submitting','SUBMITTING',280);
   entry.status('not-ranked','RECEIVED',280,930);
   await focus();
   assert.equal(label.textContent,'PERSONAL BEST · 930 POINTS · UNCHANGED BY THIS GAME');
   score=1250;await focus();
   assert.equal(label.textContent,'PERSONAL BEST · 1,250 POINTS');
   entry.status('starting','PREPARING');
   assert.doesNotMatch(label.textContent,/UNCHANGED/);
  }finally{entry.dispose();}
 });
}

test('tenth place is rendered in all three Paradroid displays',()=>{
 const x=setup(),c=mountParadroidRankedCabinet(x.args);
 x.callbacks.onBoard(Array.from({length:10},(_,i)=>({displayName:'Player '+(i+1),score:1000-i*25})));
 for(const b of [x.board,x.phoneBoard,x.lowerBoard]){
  assert.equal(b.children[1].children.length,10);
  const row=b.children[1].children[9];assert.equal(row.children[0].textContent,'#10 Player 10');assert.equal(row.children[1].textContent,'775');
 }
 c.dispose();
});

test('automatic panel does not touch DOM or participation on unchanged PAL frames',()=>{
 const x=setup();let reads=0;
 const p={getState:()=>{reads++;return {mode:'guest'};}};
 const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:'Paradroid',gameKey:'c64-paradroid',win:x.args.doc.defaultView,participation:p,checkStatus(){}});
 const panel=x.stage.children[0],title=panel.children[0];
 let writes=0,t=title.textContent;
 Object.defineProperty(title,'textContent',{get:()=>t,set:v=>{writes++;t=v;}});
 const before=reads;
 for(let n=0;n<1000;n++)entry.sync(false,false);
 assert.equal(reads,before);assert.equal(writes,0);
 entry.sync(true,true);assert.equal(reads,before+1);
 for(let n=0;n<1000;n++)entry.sync(true,true);
 assert.equal(reads,before+1);
 entry.finish(350);assert.match(title.textContent,/350 POINTS/);
 entry.sync(true,true);assert.match(title.textContent,/HIGH SCORE ARENA/);
 entry.dispose();
});

test('accepted Paradroid final survives genuine initials screen but not a subsequent same-score local game',()=>{
 const x=setup(),c=mountParadroidRankedCabinet(x.args);
 const final={score:175,terminalDisplayStable:true},initials={score:175,terminalDisplayStable:false};
 x.callbacks.onStatus({phase:'starting'});x.callbacks.onStatus({phase:'running'});
 x.setObserverPhase('completed');x.setDisplayBoundary('terminal');
 x.callbacks.onStatus({phase:'submitting',localScore:175});c.observe({observation:final});
 x.callbacks.onStatus({phase:'recorded',localScore:175});assert.equal(c.scoreNote(final),'SCORE ACCEPTED');
 x.setDisplayBoundary('game-over-other');c.observe({observation:initials});
 assert.equal(c.isReceiptFinal(initials),true);assert.equal(c.scoreNote(initials),'SCORE ACCEPTED');
 x.setDisplayBoundary('briefing');c.observe({observation:{score:175,terminalDisplayStable:false}});
 assert.equal(c.isReceiptFinal(initials),false);
 x.setDisplayBoundary('terminal');c.observe({observation:final});assert.equal(c.scoreNote(final),null);
 c.dispose();
});

test('immersive tablet relocates the original refresh and participation controls without extra requests',()=>{
 const x=setup(),phonePanel=x.args.doc.createElement('section');
 // Model DOM move semantics, not append-only fixture logs.
 const originalAppend=phonePanel.append.bind(phonePanel),originalInsert=x.stage.insertAdjacentElement.bind(x.stage);
 const removeFrom=(node,child)=>{node.children=node.children.filter(e=>e!==child);};
 phonePanel.append=child=>{removeFrom(x.stage,child);originalAppend(child);};
 x.stage.insertAdjacentElement=(where,child)=>{removeFrom(phonePanel,child);originalInsert(where,child);};
 const c=mountParadroidRankedCabinet({...x.args,phonePanel});
 const refresh=x.stage.children.find(el=>el.className==='ccg-future-ranked-refresh');
 const entry=x.stage.children.find(el=>el.className==='ccg-arena-entry');
 assert(refresh&&entry);assert.equal(x.reads,1);
 c.syncMobileVisibility(true);assert.deepEqual(phonePanel.children,[refresh,entry]);
 assert(!x.stage.children.includes(refresh)&&!x.stage.children.includes(entry));
 c.syncMobileVisibility(true);assert.deepEqual(phonePanel.children,[refresh,entry]);assert.equal(x.reads,1);
 c.syncMobileVisibility(false);assert.equal(phonePanel.children.length,0);
 assert(x.stage.children.includes(refresh)&&x.stage.children.includes(entry));assert.equal(x.reads,1);
 c.syncMobileVisibility(true);c.dispose();assert(refresh.removed&&entry.removed);assert.equal(x.disposed,1);
});

test('Paradroid rate limit notice survives generic start failure callback',()=>{
 const x=setup(),c=mountParadroidRankedCabinet(x.args);assert(c);
 x.callbacks.onStatus({phase:'starting'});x.callbacks.onStatus({phase:'local-only',reason:'rate-limited',retryAfterSeconds:61});x.callbacks.onStartStatus('start-failed');
 assert(x.created.some(el=>el.className==='ccg-arena-entry__status'&&el.textContent==='RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 2 MIN'));
 x.callbacks.onStartStatus('local-started');
 assert(x.created.some(el=>el.className==='ccg-arena-entry__status'&&el.textContent==='LOCAL PLAY · SCORE NOT SUBMITTED'));
 assert(!x.created.some(el=>el.className==='ccg-arena-entry__status'&&el.textContent==='RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 2 MIN'));
 // Generic local host updates may not resurrect the old ranked cap notice.
 x.callbacks.onStatus({phase:'local-only'});
 assert(!x.created.some(el=>el.className==='ccg-arena-entry__status'&&el.textContent==='RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 2 MIN'));
 c.dispose();
});


for(const gameKey of ['c64-crossfire-sierra-online','c64-dropzone','c64-paradroid']){
 test(gameKey+' guest registration and existing member sign-in are explicit and remain local',()=>{
  const x=setup();let state={mode:'checking'},privateReads=0;
  const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:gameKey,gameKey,
   win:x.args.doc.defaultView,participation:{getState:()=>state},checkStatus(){},
   makeBestTransport:()=>{privateReads++;return null;}});
  const panel=x.stage.children[0],controls=panel.children.find(el=>el.className==='ccg-arena-entry__controls');
  const login=controls.children.find(el=>el.textContent==='SIGN IN');
  const register=controls.children.find(el=>el.textContent==='REGISTER FREE');
  const message=panel.children.find(el=>el.className==='ccg-arena-entry__message');
  const visible=expected=>{for(const el of [controls,login,register])assert.equal(el.hidden,!expected);};
  try{
   visible(false);assert.equal(privateReads,0);
   state={mode:'guest'};entry.paint();visible(true);
   assert.match(message.textContent,/Register or sign in/);
   assert.match(message.textContent,/Guest scores stay local/);
   assert.match(message.textContent,/enable automatic leaderboards before you play/);
   assert.equal(login.href,'/auth/login.html');assert.equal(register.href,'/auth/register.html');
   assert.equal(register.target,'_blank');assert.equal(register.rel,'noopener');
   entry.sync(true,true);entry.finish(50);visible(true);assert.equal(privateReads,0);
   assert.match(message.textContent,/cannot be added later/);
   assert.match(message.textContent,/before your next game/);
   assert.equal(panel.attrs['data-ccg-participation'],'guest');
   assert.equal(login.target,'_blank');assert.equal(login.rel,'noopener');
   state={mode:'local',memberId:'member',displayName:'Pilot'};entry.paint();visible(false);
   state={mode:'ranked',memberId:'member',displayName:'Pilot'};entry.paint();visible(false);
   assert.equal(privateReads,1);
   state={mode:'guest'};entry.paint();visible(true);assert.equal(privateReads,1);
  }finally{entry.dispose();}
 });
}

for(const gameKey of ['c64-crossfire-sierra-online','c64-dropzone','c64-paradroid','c64-aztec-challenge']){
 for(const order of ['focus first','receipt first','member change','sign out']){
  test(gameKey+' out-of-order personal best after game over: '+order,async()=>{
   const x=setup(),reads=[];
   let member='a';
   const participation={getState:()=>member?{mode:'ranked',memberId:member,displayName:'Same name'}:{mode:'guest'},async refresh(){}};
   const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:'Fixture',gameKey,
    win:x.args.doc.defaultView,participation,checkStatus(){},makeBestTransport:()=>({
     close(){},personalBest({expectedMemberId}){const d=Promise.withResolvers();reads.push({...d,expectedMemberId});return d.promise;}
    })});
   const label=x.stage.children[0].children.find(n=>n.tag==='p'&&n.className==='ccg-arena-entry__status'&&n.attrs.role!=='status');
   const flush=()=>new Promise(resolve=>setImmediate(resolve));
   const settle=()=>entry.status('recorded','ACCEPTED',75,75);
   try{
    reads[0].resolve({score:50});await flush();
    entry.status('starting','STARTING');entry.status('submitting','SUBMITTING',75);
    entry.status('recorded','ACCEPTED',75);
    x.listeners.get('focus')();await flush();
    assert.deepEqual(reads.map(r=>r.expectedMemberId),['a','a']);
    if(order==='member change'||order==='sign out'){
     member=order==='member change'?'b':null;entry.paint();
     assert.equal(label.hidden,true);assert.equal(label.textContent,'');
     if(member){
      assert.equal(reads[2].expectedMemberId,'b');reads[2].resolve({score:25});await flush();
     }
     reads[1].resolve({score:100});await flush();settle();
     assert.equal(label.textContent,member?'PERSONAL BEST · 25 POINTS':'');
     assert.equal(label.hidden,!member);
    }else{
     if(order==='receipt first')settle();
     reads[1].resolve({score:100});await flush();
     if(order==='focus first')settle();
     assert.equal(label.textContent,'PERSONAL BEST · 100 POINTS');
     entry.status('starting','STARTING');entry.status('submitting','SUBMITTING',150);
     entry.status('recorded','ACCEPTED',150,150);
     assert.equal(label.textContent,'PERSONAL BEST · 150 POINTS');
     assert.equal(reads.length,2);
    }
   }finally{entry.dispose();}
  });
 }
}

import {mountAztecRankedCabinetCandidate} from '../js/ccg-c64/arena/games/aztec-challenge/ranked-cabinet.mjs';

// Mount real controllers with a local transport and switch games while a
// visible cabinet refresh is outstanding. Reuse all three board elements.
for(const game of ['Paradroid','Aztec']){
 for(const departure of ['dispose','switch']){
  test(game+' pending cabinet refresh after '+departure,async()=>{
   const x=setup(),reads=[],closed=[];
   x.stage.removeAttribute=k=>{delete x.stage.attrs[k];};
   const surfaces=[x.board,x.phoneBoard,x.lowerBoard];
   const flush=()=>new Promise(resolve=>setImmediate(resolve));
   const mount=name=>{
    const machine={};
    const options={...x.args,makeController:undefined,aztecAdmission:true,freshMachine:true,
     getMachine:()=>machine,isCurrent:()=>current===name,
     makeTransport:()=>{const i=reads.length;return {
      board(limit){const d=Promise.withResolvers();reads.push({...d,limit,name});return d.promise;},
      close(){closed.push(i);}
     };}};
    return name==='Aztec'?mountAztecRankedCabinetCandidate(options):mountParadroidRankedCabinet(options);
   };
   let current=game,first=mount(game),next;
   const rows=score=>[{displayName:'Player',score}];
   const check=score=>{for(const el of surfaces)assert.equal(el.children[1].children[0].children[1].textContent,String(score));};
   try{
    assert(first);await flush();assert.equal(reads.length,1);
    reads[0].resolve(rows(50));await flush();check(50);
    x.args.doc.visibilityState='visible';x.listeners.get('focus')();await flush();
    assert.equal(reads.length,2);
    if(departure==='switch'){
     current=game==='Aztec'?'Paradroid':'Aztec';
     next=mount(current);assert(next);await flush();assert.equal(reads[2].name,current);
     reads[2].resolve(rows(75));await flush();check(75);
    }else first.dispose();
    const before=surfaces.map(el=>el.children);
    reads[1].resolve(rows(99));await flush();
    check(next?75:50);surfaces.forEach((el,i)=>assert.equal(el.children,before[i]));
    assert.deepEqual(reads.map(r=>r.limit),next?[10,10,10]:[10,10]);
    assert.deepEqual(closed.sort(),next?[0,1,2]:[0,1]);
   }finally{first.dispose();next?.dispose();}
  });
 }
}

for(const gameKey of ['c64-dropzone','c64-paradroid','c64-crossfire-sierra-online']){
 for(const outcome of ['recorded','not-ranked']){
  test(gameKey+' late best refresh after repeat play / '+outcome,async()=>{
   const x=setup(),member={memberId:'a',mode:'ranked',displayName:'Pilot'};
   const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:'Fixture',gameKey,
    win:x.args.doc.defaultView,participation:{getState:()=>member},checkStatus(){},
    makeBestTransport:()=>({close(){},async personalBest(){return {score:350};}})});
   const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&!el.attrs.role);
   try{
    await Promise.resolve();
    entry.status('starting','PREPARING');entry.sync(true,true);entry.finish(100);
    entry.status('submitting','SUBMITTING',100);
    entry.status(outcome,'ACCEPTED',100);
    entry.sync(false,true);entry.finish(100);
    const notice=x.stage.children[0].children.find(el=>el.attrs.role==='status');
    assert.match(notice.textContent,/^PREVIOUS RANKED GAME · 100 POINTS/);
    assert.match(entry.status(outcome,'ACCEPTED',100,350),/^PREVIOUS RANKED GAME · 100 POINTS/);
    assert.equal(label.textContent,'PERSONAL BEST · 350 POINTS');
    entry.status('starting','PREPARING');entry.sync(true,true);entry.finish(100);
    entry.status('submitting','SUBMITTING',100);entry.status('not-ranked','ACCEPTED',100,350);
    assert.equal(label.textContent,'PERSONAL BEST · 350 POINTS · UNCHANGED BY THIS GAME');
   }finally{entry.dispose();}
  });
 }
}

for(const scenario of ['board first','best first','after zero','third FIRE','manual refresh','account while settling','later higher final','dispose','account change','stale lower replay best','lower replay before first best']){
 test('Paradroid mounted replay with pending reads / '+scenario,async t=>{
  const x=setup(),win=x.args.doc.defaultView,flush=()=>new Promise(resolve=>setImmediate(resolve));
  const board=Promise.withResolvers(),best=Promise.withResolvers(),calls=[];
  let id='fixture',closed=0,manual=false,attempts=0;
  const lowerReplay=scenario==='stale lower replay best'||scenario==='lower replay before first best';
  const secondBoard=Promise.withResolvers(),secondBest=Promise.withResolvers();
  const cancel=Promise.withResolvers();
  win.ccgSupabase.getClient=async()=>({auth:{getSession:async()=>({data:{session:{user:{id}}}})}});
  win.ccgCommunityAuth={getProfile:()=>({id,display_name:'Pilot'})};
  win.localStorage={getItem:()=>'yes'};
  const receipt=status=>({status,verification:'community-unverified',publicRankingUpdated:status==='recorded'});
  const rows=score=>[{displayName:'Pilot',score}];
  const personal=score=>({score,achievedAt:'2026-12-18T12:00:00Z'});
  function makeTransport(){
   let run=0;
   const secondPending=()=>run===2&&scenario==='third FIRE';
   return {enabled:true,close(){if(run===1||secondPending())closed++;},async status(){throw Error('unexpected status');},
    async start(){calls.push('start');run=++attempts;return receipt('started');},
    async finish({score}){calls.push(score);return receipt(run===2&&lowerReplay?'not-ranked':'recorded');},
    async cancel(){calls.push('cancel');return scenario==='account while settling'?cancel.promise:true;},
    async board(limit){calls.push('board-'+limit);if(secondPending())return secondBoard.promise;return run===1?board.promise:rows(manual?700:run?(lowerReplay?350:600):100);},
    async personalBest(){calls.push('best');if(secondPending())return secondBest.promise;return run===1?best.promise:personal(run?(lowerReplay?200:600):id==='other'?200:100);}
   };
  }
  const c=mountParadroidRankedCabinet({...x.args,makeController:undefined,makeTransport});
  t.after(()=>{c.dispose();board.resolve(null);best.resolve(null);secondBoard.resolve(null);secondBest.resolve(null);cancel.resolve(true);});
  const frames=paradroidFrames(c),panel=x.stage.children[0];
  const status=()=>panel.children.find(el=>el.attrs.role==='status').textContent;
  const checkBoard=score=>{
   for(const el of [x.board,x.phoneBoard,x.lowerBoard])
    assert.equal(el.children[1].children[0].children[1].textContent,String(score));
  };
  const checkBest=score=>assert(panel.children.some(el=>el.textContent==='PERSONAL BEST · '+score+' POINTS'),'private best '+score);
  async function fire(previous){
   frames('ready',previous,25);assert.equal(c.filterNativeFire(239),255);
   await flush();assert.equal(c.filterNativeFire(255),239);
   frames('playing',0,10);
  }
  await flush();checkBoard(100);checkBest(100);
  await fire(0);frames('playing',350,2);
  const pending=frames('over',350,25);
  await flush();assert.equal(status(),'SCORE ACCEPTED · SEE TOP 10');
  await fire(350);assert.equal(status(),'AUTOMATIC SCORE ACTIVE');
  assert.deepEqual(calls,['board-10','best','start',350,'board-10','best','start']);
  if(scenario==='lower replay before first best'){
   frames('playing',150,2);await frames('over',150,25);
   checkBoard(350);
   const before=panel.children.find(el=>el.textContent.startsWith('PERSONAL BEST'))?.textContent;
   const diagnostic=x.stage.attrs['data-ccg-arena-result'];
   board.resolve(rows(350));best.resolve(personal(350));await pending;
   checkBest(350);assert.equal(before,'PERSONAL BEST · 100 POINTS');
   assert.equal(status(),'SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED');
   assert.equal(x.stage.attrs['data-ccg-arena-result'],diagnostic);
   assert.deepEqual(calls,['board-10','best','start',350,'board-10','best','start',150,'board-10','best']);
   return;
  }
  if(lowerReplay){
   board.resolve(rows(350));best.resolve(personal(350));await pending;
   checkBest(350);assert.equal(status(),'AUTOMATIC SCORE ACTIVE');
   frames('playing',150,2);await frames('over',150,25);
   checkBoard(350);checkBest(350);
   assert.equal(status(),'SCORE ACCEPTED · COMMUNITY TOP 10 UNCHANGED');
   assert.deepEqual(calls,['board-10','best','start',350,'board-10','best','start',150,'board-10','best']);
   return;
  }
  if(scenario==='third FIRE'){
   frames('playing',600,2);
   const newer=frames('over',600,25);await flush();
   await fire(600);assert.equal(closed,1,'only the immediate predecessor may drain');
   board.resolve(rows(350));best.resolve(personal(350));await pending;
   checkBoard(100);checkBest(100);
   secondBoard.resolve(rows(600));secondBest.resolve(personal(600));await newer;
   checkBoard(600);checkBest(600);assert.equal(closed,2);
   assert.equal(status(),'AUTOMATIC SCORE ACTIVE');
   assert.deepEqual(calls,['board-10','best','start',350,'board-10','best','start',600,'board-10','best','start']);
   return;
  }
  if(scenario==='manual refresh'){
   manual=true;x.args.doc.visibilityState='visible';x.listeners.get('focus')();await flush();checkBoard(700);
  }
  if(scenario==='account while settling'){
   const zero=frames('over',0,25);await flush();
   assert.equal(status(),'ZERO SCORE · GETTING NEXT GAME READY');
   id='other';x.listeners.get('storage')({key:null});await flush();
   assert.equal(closed,1);
   cancel.resolve(true);await zero;
  }
  if(scenario==='dispose')c.dispose();
  if(scenario==='account change'){id='other';x.listeners.get('storage')({key:null});await flush();}
  if(scenario==='later higher final'){
   frames('playing',600,2);await frames('over',600,25);
   checkBoard(600);checkBest(600);
  }
  if(scenario==='after zero')await frames('over',0,25);
  const diagnostic=x.stage.attrs['data-ccg-arena-result'];
  if(scenario==='best first'){
   best.resolve(personal(350));await flush();checkBest(350);checkBoard(100);
  }else{
   board.resolve(rows(350));await flush();
   if(scenario==='board first'){checkBoard(350);checkBest(100);}
  }
  board.resolve(rows(350));best.resolve(personal(350));await pending;
  assert.equal(closed,1,'previous transport released exactly once');
  assert.equal(x.stage.attrs['data-ccg-arena-result'],diagnostic,'earlier receipt cannot replace the current diagnostic');
  if(scenario==='manual refresh'){checkBoard(700);checkBest(350);return;}
  if(scenario==='dispose'||scenario.startsWith('account')){
   checkBoard(100);
   if(scenario==='dispose')assert(!panel.children.some(el=>el.textContent.startsWith('PERSONAL BEST')));
   else checkBest(200);
   return;
  }
  if(scenario==='later higher final'){
   checkBoard(600);checkBest(600);assert.equal(status(),'SCORE ACCEPTED · SEE TOP 10');return;
  }
  if(scenario!=='after zero'){
   assert.equal(status(),'AUTOMATIC SCORE ACTIVE');
   await frames('over',0,25);
  }
  assert.equal(status(),'ZERO SCORE · NOT RANKED');
  checkBoard(350);checkBest(350);
  assert.deepEqual(calls,['board-10','best','start',350,'board-10','best','start','cancel']);
 });
}

import {createArenaSupabaseTransport} from '../js/ccg-c64/arena/client/arena-supabase-transport.mjs';

function mountedParadroidTransport(t,{stallReads=false,failFirstLookup=false,limitFirst=false,lostFinish=false,refusal=null}={}){
 t.mock.timers.enable({apis:limitFirst?['setTimeout','Date']:['setTimeout'],now:Date.now()});
 const x=setup(),win=x.args.doc.defaultView,flush=()=>new Promise(resolve=>setImmediate(resolve));
 const id='11111111-1111-4111-8111-111111111111',sid='22222222-2222-4222-8222-222222222222';
 win.CCG_SUPABASE_URL='https://lcslgxpgmttaexsorxik.supabase.co';
 win.CCG_SUPABASE_ANON_KEY='sb_publishable_fixture';
 const payload={sub:id,session_id:sid,role:'authenticated',aud:'authenticated',iss:win.CCG_SUPABASE_URL+'/auth/v1',exp:Math.floor(Date.now()/1000)+600};
 const session={user:{id},access_token:'e30.'+Buffer.from(JSON.stringify(payload)).toString('base64url')+'.fixture'};
 let fail=failFirstLookup;
 win.ccgSupabase.getClient=async()=>({auth:{getSession:async()=>{
  if(fail){fail=false;return {error:Error('membership unavailable')};}
  return {data:{session}};
 }}});
 win.ccgCommunityAuth={getProfile:()=>({id,display_name:'Pilot'})};
 win.localStorage={getItem:()=>'yes'};
 const calls=[],reads={board:0,best:0},verification='community-unverified';
 const json=v=>new Response(JSON.stringify(v),{headers:{'Content-Type':'application/json'}});
 const fetchImpl=async(url,opts)=>{
  const body=JSON.parse(opts.body),action=body.p_request?.action;
  const kind=action??(url.endsWith('_board')?'board':'best');
  calls.push(kind);
  assert.equal(body.p_game_key,'c64-paradroid');
  assert.equal(opts.headers.Authorization,kind==='board'?undefined:'Bearer '+session.access_token);
  const attemptId=calls.filter(a=>a==='start').length===1?'33333333-3333-4333-8333-333333333333':'44444444-4444-4444-8444-444444444444';
  if(action==='start'&&limitFirst){
   limitFirst=false;
   return json({status:'rate-limited',retryAfterSeconds:61,publicRankingUpdated:false});
  }
  if(action==='start')return json({status:'started',attemptId,nonce:'a'.repeat(64),expiresAt:new Date(Date.now()+60000).toISOString(),verification,publicRankingUpdated:false});
  if(action==='status'&&refusal){
   assert.equal(body.p_request.attemptId,attemptId);
   return json({status:'cancelled',attemptId,verification,publicRankingUpdated:false});
  }
  if(action==='status'&&lostFinish){
   assert.equal(body.p_request.attemptId,attemptId);
   return calls.filter(a=>a==='status').length===1?json(null):json({status:'recorded',attemptId,verification,publicRankingUpdated:false});
  }
  if(action==='finish'){
   assert.equal(body.p_request.score,350);
   if(refusal==='transient'&&calls.filter(a=>a==='finish').length===1)return json({status:'busy'});
   if(refusal==='busy'||refusal==='delayed busy')return json({status:'busy'});
   if(lostFinish||refusal==='cancelled')return json(null);
   return json({status:'recorded',attemptId,verification,publicRankingUpdated:true});
  }
  if(action==='cancel'&&refusal==='delayed busy')return json(null);
  if(action==='cancel')return json({status:'cancelled',publicRankingUpdated:false});
  if(++reads[kind]===2&&stallReads)return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>reject(opts.signal.reason),{once:true}));
  const point={score:reads[kind]===1?100:350,achievedAt:'2026-12-28T12:00:00Z'};
  return json(kind==='board'?[{displayName:'Pilot',...point}]:point);
 };
 const c=mountParadroidRankedCabinet({...x.args,makeController:undefined,
  makeTransport:options=>createArenaSupabaseTransport({...options,fetchImpl})});
 t.after(()=>c.dispose());
 const frames=paradroidFrames(c),panel=x.stage.children[0];
 return {x,win,flush,calls,reads,c,frames,panel};
}
test('Paradroid settled timeout only after a second FIRE and zero finish',async t=>{
 const {x,flush,calls,reads,c,frames,panel}=mountedParadroidTransport(t,{stallReads:true});
 const fire=async previous=>{
  frames('ready',previous,25);assert.equal(c.filterNativeFire(239),255);
  await flush();assert.equal(c.filterNativeFire(255),239);frames('playing',0,10);
 };
 await flush();await fire(0);frames('playing',350,2);
 const earlier=frames('over',350,25);await flush();
 assert.deepEqual(reads,{board:2,best:2});
 await fire(350);await frames('over',0,25);
 assert.deepEqual(calls.filter(a=>!['board','best'].includes(a)),['start','finish','start','cancel']);
 t.mock.timers.tick(10000);await earlier;
 assert.deepEqual(reads,{board:3,best:3});
 assert.equal(calls.length,10);
 for(const el of [x.board,x.phoneBoard,x.lowerBoard])
  assert.equal(el.children[1].children[0].children[1].textContent,'350');
 assert(panel.children.some(el=>el.textContent==='PERSONAL BEST · 350 POINTS'));
 assert.equal(panel.children.find(el=>el.attrs.role==='status').textContent,'ZERO SCORE · NOT RANKED');
});

for(const gameKey of ['c64-dropzone','c64-paradroid']){
 for(const route of ['focus','lower replay','late read','pending higher']){
  test(gameKey+' best refresh gap / '+route,async t=>{
   const x=setup(),{doc}=x.args,win=doc.defaultView;
   win.Event=Event;x.stage.dispatchEvent=()=>true;
   let member='a',result={score:600},requested;
   const participation={getState:()=>member?{mode:'ranked',memberId:member,displayName:'Same name'}:{mode:'guest'},async refresh(){}};
   const entry=createArenaAutomaticEntryPanel({doc,stage:x.stage,game:gameKey,gameKey,win,participation,checkStatus(){},
    makeBestTransport:()=>({close(){},async personalBest({expectedMemberId}){
     requested=expectedMemberId;return result;
    }})});
   t.after(()=>entry.dispose());
   const panel=x.stage.children[0],label=panel.children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&!el.attrs.role);
   const flush=()=>new Promise(resolve=>setImmediate(resolve));
   const focus=async value=>{result=value;x.listeners.get('focus')();await flush();};
   const check=score=>{
    if(member)assert.equal(requested,member);
    assert.equal(panel.ccgPersonalBest,score);
    assert.equal(label.hidden,score===null);
    assert.equal(label.textContent,score===null?'':'PERSONAL BEST · '+score+' POINTS');
   };
   const finish=score=>{
    entry.status('starting','STARTING');entry.sync(true,true);entry.finish(score);
    entry.status('submitting','SUBMITTING',score);entry.status('recorded','ACCEPTED',score);
   };
   await flush();check(600);
   finish(route==='pending higher'?750:100);
   const delayed=entry.captureBest();
   await focus(null);check(null);
   if(route==='lower replay'){
    finish(200);entry.status('recorded','ACCEPTED',200,350);
   }else if(route==='late read')delayed(350);
   else await focus({score:route==='pending higher'?650:350});
   check(null);
   await focus({score:route==='pending higher'?750:600});check(route==='pending higher'?750:600);
   await focus({score:900});check(900);
   await focus(null);check(null);
   member='b';result={score:50};entry.paint();await flush();check(50);
   member=null;entry.paint();check(null);
  });
 }
}

for(const gameKey of ['c64-dropzone','c64-paradroid','c64-crossfire-sierra-online']){
 for(const order of ['focus before best','focus after best','lower replay result','focus after lower replay']){
  test(gameKey+' stale personal best / '+order,async t=>{
   const x=setup(),reads=[];
   let member='a';
   const participation={getState:()=>member?{mode:'ranked',memberId:member,displayName:'Same name'}:{mode:'guest'},async refresh(){}};
   const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:gameKey,gameKey,
    win:x.args.doc.defaultView,participation,checkStatus(){},makeBestTransport:()=>({
     close(){},personalBest({expectedMemberId}){
      const d=Promise.withResolvers();reads.push({...d,expectedMemberId});return d.promise;
     }
    })});
   t.after(()=>entry.dispose());
   const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&!el.attrs.role);
   const flush=()=>new Promise(resolve=>setImmediate(resolve));
   const focus=async score=>{
    x.listeners.get('focus')();await flush();reads.at(-1).resolve({score});await flush();
   };
   const finish=(score,status)=>{
    entry.status('starting','STARTING');entry.sync(true,true);entry.finish(score);
    entry.status('submitting','SUBMITTING',score);entry.status(status,'ACCEPTED',score);
   };
   reads[0].resolve({score:200});await flush();
   finish(600,'recorded');
   if(order==='focus before best'){
    await focus(200);
    assert.equal(label.textContent,'PERSONAL BEST · 200 POINTS','a receipt alone cannot supply a best');
   }
   entry.status('recorded','ACCEPTED',600,600);
   if(order==='focus after best')await focus(200);
   if(order==='lower replay result'){
    finish(100,'not-ranked');entry.status('not-ranked','ACCEPTED',100,200);
   }
   if(order==='focus after lower replay'){
    finish(100,'not-ranked');entry.status('not-ranked','ACCEPTED',100,600);
    await focus(200);
   }
   assert.equal(label.textContent,'PERSONAL BEST · 600 POINTS'+(order==='focus after lower replay'?' · UNCHANGED BY THIS GAME':''));
   await focus(750);
   assert.equal(label.textContent,'PERSONAL BEST · 750 POINTS');
   member='b';entry.paint();assert.equal(label.hidden,true);
   assert.equal(reads.at(-1).expectedMemberId,'b');
   reads.at(-1).resolve({score:50});await flush();
   assert.equal(label.textContent,'PERSONAL BEST · 50 POINTS');
   member=null;entry.paint();assert.equal(label.hidden,true);assert.equal(label.textContent,'');
   assert.equal(reads.length,order==='lower replay result'?3:4);
  });
 }
}

for(const gameKey of ['c64-dropzone','c64-paradroid','c64-crossfire-sierra-online']){
 test(gameKey+' rejected score cannot block a private update or hide a refusal',async t=>{
  const x=setup(),reads=[];
  const participation={getState:()=>({memberId:'a',mode:'ranked',displayName:'Pilot'}),async refresh(){}};
  const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:gameKey,gameKey,
   win:x.args.doc.defaultView,participation,checkStatus(){},
   makeBestTransport:()=>({close(){},async personalBest(){return reads.shift();}})});
  t.after(()=>entry.dispose());
  const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&!el.attrs.role);
  const focus=async value=>{
   reads.push(value);x.listeners.get('focus')();await new Promise(resolve=>setImmediate(resolve));
   assert.equal(reads.length,0);
  };
  await new Promise(resolve=>setImmediate(resolve));
  entry.status('starting','STARTING');entry.status('submitting','SUBMITTING',900);
  entry.status('rejected','NOT ACCEPTED',900);
  await focus({score:350});assert.equal(label.textContent,'PERSONAL BEST · 350 POINTS');
  await focus(null);assert.equal(label.hidden,true);assert.equal(label.textContent,'');
 });
}

import {mountFutureCabinet} from '../js/ccg-c64/arena/view/future-cabinet.mjs';

// Drive both production presentation layers and the FIRE controller. No frame
// follows the delayed acknowledgement, as when the emulator is paused.
for(const [outcome,note] of [
 ['recorded','SCORE ACCEPTED'],['not-ranked','SCORE RECEIVED · TOP 10 UNCHANGED'],
 ['rejected','SCORE NOT ACCEPTED'],['unknown','CHECKING SCORE RECEIPT'],
 ['zero','ZERO SCORE · NOT RANKED'],['departed','LOCAL · NOT SUBMITTED'],
 ['recovered','SCORE ACCEPTED'],['disposed',null],['switched',null]
]){
 test('Paradroid paused final / '+outcome,async t=>{
  const x=setup(),{doc,stage}=x.args,win=doc.defaultView,flush=()=>new Promise(resolve=>setImmediate(resolve));
  const pending=Promise.withResolvers(),calls=[];
  let current=true;
  if(outcome==='recovered')t.mock.timers.enable({apis:['setTimeout']});
  const toggle=doc.createElement('button'),mobile={querySelector:()=>toggle,classList:{contains:()=>true}};
  stage.closest=()=>mobile;
  stage.hasAttribute=k=>k in stage.attrs;stage.getAttribute=k=>stage.attrs[k];stage.removeAttribute=k=>delete stage.attrs[k];
  win.matchMedia=()=>({matches:true});
  win.CCG_SUPABASE_URL='https://fixture.invalid';
  win.ccgSupabase.getClient=async()=>({auth:{getSession:async()=>({data:{session:{user:{id:'fixture'}}}})}});
  win.ccgCommunityAuth={getProfile:()=>({id:'fixture',display_name:'Pilot'})};
  win.localStorage={getItem:()=>'yes'};
  const receipt=status=>({status,verification:'community-unverified',publicRankingUpdated:status==='recorded'});
  const score=outcome==='zero'?0:75;
  const makeTransport=()=>({
   enabled:true,close(){},async status(){calls.push('status');return {...receipt('recorded'),publicRankingUpdated:false};},
   async start(){calls.push('start');return receipt('started');},
   async finish(final){calls.push(final.score);return pending.promise;},
   async cancel(){calls.push('cancel');return pending.promise;},
   async board(limit){calls.push('board-'+limit);return [];},
   async personalBest(){calls.push('best');return null;}
  });
  const regs=new Uint8Array(64);regs[0x11]=16;regs[0x16]=200;regs[0x18]=45;
  const machine={mem:{},vic2:{regs},cia2:{vicBank:0x4000}};
  const entry={id:'owner-crt-more-paradroid',title:'Paradroid',format:'crt',filename:'paradroid.crt',
   url:'/emulator/c64/media/cartridge-replacements/paradroid.crt',bytes:65728,approved:true,
   sha256:'996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8'};
  const c=await mountFutureCabinet({entry,bytes:new Uint8Array(entry.bytes),subtle:{digest:async()=>Buffer.from(entry.sha256,'hex')},
   doc,stage,load:async()=>({remove(){}}),isCurrent:()=>current,getMachine:()=>machine,rankedEnabled:true,
   loadRanked:async()=>({mountParadroidRankedCabinet:opts=>mountParadroidRankedCabinet({...opts,makeTransport})})});
  t.after(()=>{c.dispose();pending.resolve(null);});
  const frames=paradroidFrames({filterNativeFire:c.filterNativeFire,observe({ram,meta}){machine.mem.ram=ram;c.observe(ram,meta);}});
  const desktop=x.created.find(el=>el.className==='ccg-future-local-score');
  const phone=x.created.find(el=>el.className==='ccg-future-phone-score');
  const notes=()=>[desktop.children[2].textContent,phone.children[3].textContent];
  await flush();frames('ready',0,25);assert.equal(c.filterNativeFire(239),255);
  await flush();assert.equal(c.filterNativeFire(255),239);frames('playing',0,10);
  if(score)frames('playing',score,2);
  frames('over',score,25);await flush();
  const waiting=score?'SUBMITTING SCORE':'SETTLING ZERO SCORE';
  assert.deepEqual(notes(),[waiting,waiting]);
  if(outcome==='departed')frames('ready',score,25);
  if(outcome==='disposed')c.dispose();
  if(outcome==='switched')current=false;
  const late=['departed','disposed','switched'].includes(outcome);
  const uncertain=outcome==='unknown'||outcome==='recovered';
  pending.resolve(uncertain?null:outcome==='zero'?true:receipt(late?'recorded':outcome));
  await flush();
  if(outcome==='disposed'||outcome==='switched'){
   assert.deepEqual(notes(),[waiting,waiting],'do not repaint a retired display');
   assert.deepEqual(calls,['board-10','best','start',score]);
   return;
  }
  const refresh=['recorded','not-ranked','departed'].includes(outcome)?['board-10','best']:[];
  if(outcome==='recovered'){
   assert.deepEqual(notes(),['CHECKING SCORE RECEIPT','CHECKING SCORE RECEIPT']);
   t.mock.timers.tick(5000);await flush();
   refresh.push('status','board-10','best');
  }
  assert.deepEqual(calls,['board-10','best','start',score||'cancel',...refresh]);
  assert.deepEqual(notes(),[note,note]);
 });
}

test('Paradroid auth deadline / FIRE after zero needs a new press and refreshes once',async t=>{
 const {x,win,flush,calls,reads,c,frames,panel}=mountedParadroidTransport(t);
 await flush();
 frames('ready',0,25);assert.equal(c.filterNativeFire(239),255);
 await flush();assert.equal(c.filterNativeFire(255),239);frames('playing',0,10);
 await frames('over',0,25);await flush();
 frames('ready',0,25);
 const getClient=win.ccgSupabase.getClient,client=await getClient();
 const wait=Promise.withResolvers();
 win.ccgSupabase.getClient=async()=>({auth:{getSession:()=>wait.promise}});
 assert.equal(c.filterNativeFire(239),255);
 await flush();t.mock.timers.tick(10000);await flush();
 assert.equal(panel.children.find(el=>el.attrs.role==='status').textContent,
  'SCORE SERVICE NOT READY · RETRY FIRE OR TURN AUTOMATIC LEADERBOARDS OFF FOR LOCAL PLAY');
 win.ccgSupabase.getClient=getClient;
 wait.resolve(await client.auth.getSession());await flush();
 for(let i=0;i<3;i++)assert.equal(c.filterNativeFire(239),255,'held FIRE stays suppressed after timeout');
 await flush();
 assert.equal(c.filterNativeFire(255),255);
 assert.deepEqual(calls.filter(a=>!['board','best'].includes(a)),['start','cancel']);
 assert.equal(c.filterNativeFire(239),255);
 await flush();assert.equal(c.filterNativeFire(255),239);
 frames('playing',0,10);frames('playing',350,2);await frames('over',350,25);await flush();
 assert.deepEqual(calls.filter(a=>!['board','best'].includes(a)),['start','cancel','start','finish']);
 assert.deepEqual(reads,{board:2,best:2});
 for(const el of [x.board,x.phoneBoard,x.lowerBoard])
  assert.equal(el.children[1].children[0].children[1].textContent,'350');
 assert(panel.children.some(el=>el.textContent==='PERSONAL BEST · 350 POINTS'));
});

test('Paradroid membership retry / failed lookup needs fresh FIRE after recovery',async t=>{
 const {flush,calls,c,frames,panel}=mountedParadroidTransport(t,{failFirstLookup:true});
 await flush();frames('ready',0,25);
 assert.deepEqual(calls,['board']);
 assert.equal(c.filterNativeFire(239),255);
 await flush();
 assert.deepEqual(calls,['board','best']);
 assert(panel.children.some(el=>el.textContent==='AUTOMATIC LEADERBOARDS: ON'&&!el.hidden));
 assert.equal(c.filterNativeFire(239),255);
 assert.equal(c.filterNativeFire(255),255);
 await flush();assert.deepEqual(calls,['board','best']);
 assert.equal(c.filterNativeFire(239),255);
 await flush();assert.equal(c.filterNativeFire(255),239);
 frames('playing',0,10);frames('playing',350,2);await frames('over',350,25);await flush();
 assert.deepEqual(calls.slice(0,4),['board','best','start','finish']);
 assert.deepEqual(calls.slice(4).sort(),['best','board']);
 assert(panel.children.some(el=>el.textContent==='PERSONAL BEST · 350 POINTS'));
});

for(const gameKey of ['c64-dropzone','c64-paradroid']){
 for(const scenario of ['zero then focus','prior result after higher finish','switch away and back','newer private best']){
  test(gameKey+' retained best during replay / '+scenario,async t=>{
   const x=setup(),flush=()=>new Promise(resolve=>setImmediate(resolve));
   let member='a',snapshot=100;
   const participation={getState:()=>member?{memberId:member,mode:'ranked',displayName:'Same name'}:{mode:'guest'},async refresh(){}};
   const entry=createArenaAutomaticEntryPanel({doc:x.args.doc,stage:x.stage,game:gameKey,gameKey,
    win:x.args.doc.defaultView,participation,checkStatus(){},makeBestTransport:()=>({
     close(){},async personalBest(){return {score:snapshot};}
    })});
   t.after(()=>entry.dispose());
   const label=x.stage.children[0].children.find(el=>el.tag==='p'&&el.className==='ccg-arena-entry__status'&&!el.attrs.role);
   const finish=score=>{
    entry.status('starting','STARTING');entry.sync(true,true);entry.finish(score);
    entry.status(score?'submitting':'settling-zero','WAIT',score);
    entry.status(score?'recorded':'zero-score','CURRENT',score);
   };
   await flush();finish(350);
   const delayed=entry.captureBest();
   finish(scenario==='prior result after higher finish'?600:0);
   if(scenario==='switch away and back'){
    member=null;entry.paint();assert.equal(label.hidden,true);
    snapshot=150;member='a';entry.paint();await flush();
   }else if(scenario!=='prior result after higher finish'){
    snapshot=scenario==='newer private best'?700:200;
    x.listeners.get('focus')();await flush();
   }
   const before=label.textContent;
   delayed(350);
   const expected=scenario==='switch away and back'?150:scenario==='zero then focus'?350:
    scenario==='newer private best'?700:100;
   assert.equal(label.textContent,'PERSONAL BEST · '+expected+' POINTS');
   if(scenario==='zero then focus')assert.equal(before,'PERSONAL BEST · 100 POINTS');
   if(scenario==='prior result after higher finish'){
    entry.status('recorded','CURRENT',600,600);
    assert.equal(label.textContent,'PERSONAL BEST · 600 POINTS');
   }
   assert.equal(x.stage.children[0].children.find(el=>el.attrs.role==='status').textContent,'CURRENT');
  });
 }
}

for(const scenario of ['expires','retry early','dispose']){
 test('Paradroid ranked wait / '+scenario,async t=>{
  const {c,panel,frames,calls,flush}=mountedParadroidTransport(t,{limitFirst:true});
  const notice=()=>panel.children.find(el=>el.attrs.role==='status').textContent;
  await flush();frames('ready',0,25);
  assert.equal(c.filterNativeFire(239),255);await flush();
  assert.equal(notice(),'RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 2 MIN');
  const before=[...calls];
  if(scenario==='dispose'){
   c.dispose();const last=notice();t.mock.timers.tick(61000);await flush();
   assert.equal(notice(),last);assert.deepEqual(calls,before);return;
  }
  if(scenario==='expires'){
   t.mock.timers.tick(1000);
   assert.equal(notice(),'RANKED LIMIT REACHED · TRY AGAIN IN ABOUT 1 MIN');
   assert(panel.children.some(el=>el.textContent.includes('Turn off automatic leaderboards to play locally.')));
   t.mock.timers.tick(59999);assert.match(notice(),/RANKED LIMIT/);
   t.mock.timers.tick(1);await flush();
   assert.equal(notice(),'PRESS FIRE TO RETRY RANKED PLAY');
   assert(!panel.children.some(el=>el.textContent.includes('Turn off automatic leaderboards to play locally.')));
   assert.equal(c.filterNativeFire(239),255);await flush();
   assert.deepEqual(calls,before);
  }
  assert.equal(c.filterNativeFire(255),255);assert.equal(c.filterNativeFire(239),255);
  await flush();assert.equal(c.filterNativeFire(255),239);
  frames('playing',0,10);frames('playing',350,2);await frames('over',350,25);await flush();
  t.mock.timers.tick(61000);await flush();
  assert.equal(notice(),'SCORE ACCEPTED · SEE TOP 10');
  assert.deepEqual(calls.filter(a=>!['board','best'].includes(a)),['start','start','finish']);
 });
}

for(const outcome of ['recover','deadline','dispose']){
 test('Paradroid receipt clock rollback / '+outcome,async t=>{
  let elapsed=0,offset=0;
  const wall=Date.now();
  t.mock.method(Date,'now',()=>wall+elapsed+offset);
  t.mock.method(performance,'now',()=>elapsed);
  const {c,frames,panel,flush,calls,reads}=mountedParadroidTransport(t,{lostFinish:true});
  const advance=async ms=>{elapsed+=ms;t.mock.timers.tick(ms);await flush();};
  const attempts=()=>calls.filter(a=>a!=='board'&&a!=='best');
  const notice=()=>panel.children.find(el=>el.attrs.role==='status').textContent;
  await flush();frames('ready',0,25);
  assert.equal(c.filterNativeFire(239),255);await flush();
  assert.equal(c.filterNativeFire(255),239);frames('playing',0,10);frames('playing',350,2);
  await frames('over',350,25);await flush();
  assert.equal(notice(),'CHECKING SCORE RECEIPT AUTOMATICALLY');
  await advance(5000);
  assert.deepEqual(attempts(),['start','finish','status']);
  offset=-7200000;
  if(outcome==='dispose')c.dispose();
  await advance(4999);assert.deepEqual(attempts(),['start','finish','status']);
  if(outcome==='deadline'){
   await advance(3600000-elapsed);
   assert.equal(notice(),'SCORE NOT CONFIRMED · PRESS FIRE AT THE NEXT BRIEFING');
   assert.deepEqual(attempts(),['start','finish','status']);
   assert.equal(reads.best,1);
  }else{
   await advance(1);
   if(outcome==='dispose'){
    assert.deepEqual(attempts(),['start','finish','status']);return;
   }
   assert.deepEqual(attempts(),['start','finish','status','status']);
   assert.equal(notice(),'SCORE ACCEPTED · SEE TOP 10');
   assert.deepEqual(reads,{board:2,best:2});
   assert(panel.children.some(el=>el.textContent==='PERSONAL BEST · 350 POINTS'));
  }
  frames('ready',350,25);
  assert.equal(c.filterNativeFire(239),255);await flush();
  assert.equal(c.filterNativeFire(255),239);
  assert.equal(attempts().at(-1),'start');
  assert.equal(attempts().filter(a=>a==='finish').length,1);
 });
}

for(const refusal of ['busy','delayed busy','cancelled']){
 test('Paradroid unsaved result / '+refusal,async t=>{
  const {c,frames,panel,flush,calls,reads}=mountedParadroidTransport(t,{refusal});
  const notice=()=>panel.children.find(el=>el.attrs.role==='status').textContent;
  const instruction=()=>panel.children.find(el=>el.className==='ccg-arena-entry__message').textContent;
  const attempts=()=>calls.filter(a=>a!=='board'&&a!=='best');
  await flush();frames('ready',0,25);
  assert.equal(c.filterNativeFire(239),255);await flush();
  assert.equal(c.filterNativeFire(255),239);
  frames('playing',0,10);frames('playing',350,2);frames('over',350,25);
  const pending=instruction();
  await flush();
  if(refusal!=='cancelled'){
   t.mock.timers.tick(250);await flush();t.mock.timers.tick(400);await flush();
  }
  if(refusal!=='busy'){
   assert.equal(instruction(),'Wait for the result before pressing FIRE again.');
   assert.doesNotMatch(notice(),/NOT SAVED|ACCEPTED/);
   assert.equal(c.scoreNote({terminalDisplayStable:true,score:350}),'CHECKING SCORE RECEIPT');
   t.mock.timers.tick(5000);await flush();
  }
  assert.equal(notice(),refusal==='cancelled'?'SCORE NOT SAVED · ATTEMPT CANCELLED':'SCORE NOT SAVED · SERVER BUSY');
  assert.equal(pending,'Wait for the result before pressing FIRE again.');
  assert.equal(instruction(),'Release FIRE, then press it again at the briefing.');
  assert.equal(c.scoreNote({terminalDisplayStable:true,score:350}),'SCORE NOT SAVED');
  const expected=refusal==='cancelled'?['start','finish','status']:['start','finish','finish','finish','cancel'];
  if(refusal==='delayed busy')expected.push('status');
  assert.deepEqual(attempts(),expected);assert.deepEqual(reads,{board:1,best:1});
  frames('ready',350,25);assert.equal(c.filterNativeFire(239),255);await flush();
  assert.equal(c.filterNativeFire(255),239);assert.deepEqual(attempts(),[...expected,'start']);
  assert.doesNotMatch(notice(),/NOT SAVED/);
 });
}

test('Paradroid transient busy / confirmed retry replaces waiting text and refreshes once',async t=>{
 const {c,frames,panel,flush,calls,reads}=mountedParadroidTransport(t,{refusal:'transient'});
 const shows=text=>panel.children.some(el=>el.textContent===text);
 await flush();frames('ready',0,25);assert.equal(c.filterNativeFire(239),255);
 await flush();assert.equal(c.filterNativeFire(255),239);frames('playing',0,10);
 frames('playing',350,2);frames('over',350,25);await flush();
 const wait='Wait for the result before pressing FIRE again.';
 assert(shows(wait));assert(shows('RECORDING SCORE'));
 t.mock.timers.tick(250);await flush();
 assert(!shows(wait));assert(shows('SCORE ACCEPTED · SEE TOP 10'));
 assert(shows('PERSONAL BEST · 350 POINTS'));
 assert.deepEqual(calls.filter(a=>!['board','best'].includes(a)),['start','finish','finish']);
 assert.deepEqual(reads,{board:2,best:2});
});
