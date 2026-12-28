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

// Synthetic screen frames exercise the real reader, admission and settlement.
// Transport is isolated from the live pilot and never publishes a score.
test('Paradroid FIRE rearms after lower and zero scores and refreshes both best and board exactly once',async()=>{
 const win=Object.assign(new EventTarget(),{location:{origin:'https://www.cheekycommodoregamer.co.uk'}});
 const reader=createLocalScoreReader('paradroid'),screenBase=0x4800,vic={d011:16,d016:200,d018:45};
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
  const register=controls.children.find(el=>el.textContent==='REGISTER / CHECK AVAILABILITY');
  const message=panel.children.find(el=>el.className==='ccg-arena-entry__message');
  const visible=expected=>{for(const el of [controls,login,register])assert.equal(el.hidden,!expected);};
  try{
   visible(false);assert.equal(privateReads,0);
   state={mode:'guest'};entry.paint();visible(true);
   assert.match(message.textContent,/register for a CCG website account and sign in/);
   assert.match(message.textContent,/Guest scores stay local/);
   assert.match(message.textContent,/Check registration availability below/);
   assert.equal(login.href,'/auth/login.html');assert.equal(register.href,'/auth/register.html');
   assert.equal(register.target,'_blank');assert.equal(register.rel,'noopener');
   entry.sync(true,true);entry.finish(50);visible(true);assert.equal(privateReads,0);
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
