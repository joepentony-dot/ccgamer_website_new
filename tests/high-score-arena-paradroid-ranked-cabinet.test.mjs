import test from 'node:test';
import assert from 'node:assert/strict';
import {mountParadroidRankedCabinet} from '../js/ccg-c64/arena/games/paradroid/ranked-cabinet.mjs';
function setup(){
 const listeners=new Map(),created=[];
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(k,f){listeners.set(k,f)},removeEventListener(k){listeners.delete(k)},ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session:null}})}})}};
 const doc={defaultView:win,visibilityState:'hidden',createElement(tag){const e={tag,children:[],attrs:{},textContent:'',append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},setAttribute(k,v){this.attrs[k]=v},addEventListener(){},removeEventListener(){},remove(){this.removed=true;},insertAdjacentElement(_where,v){this.children.push(v)}};created.push(e);return e;}};
 const stage=doc.createElement('div'),board=doc.createElement('div'),phoneBoard=doc.createElement('div');
 let callbacks,read=0,disposed=0,observerPhase='running';
 const makeController=o=>{callbacks=o;return {readBoard(){read++;o.onBoard([{displayName:'Pilot',score:50}]);return Promise.resolve(true)},checkStatus(){},filterNativeFire(b){return b|16},participationChanged(){},get observerPhase(){return observerPhase},get canArm(){return false},observe(){return null},dispose(){disposed++}};};
 const args={doc,stage,board,phoneBoard,mediaVerified:true,makeController};
 return {args,stage,board,phoneBoard,created,listeners,get callbacks(){return callbacks},setObserverPhase(value){observerPhase=value;},get reads(){return read},get disposed(){return disposed}};
}
test('ranked cabinet requires exact verified media and production origin',()=>{
 const x=setup();assert.equal(mountParadroidRankedCabinet({...x.args,mediaVerified:false}),null);x.args.doc.defaultView.location.origin='https://example.invalid';assert.equal(mountParadroidRankedCabinet(x.args),null);assert.equal(x.reads,0);
});
test('shared board updates desktop and phone with five safe text rows',()=>{
 const x=setup(),c=mountParadroidRankedCabinet(x.args);assert(c);assert.equal(x.reads,1);
 for(const board of [x.board,x.phoneBoard]){assert.equal(board.children[0].textContent,'COMMUNITY TOP 5');assert.equal(board.children[1].children.length,5);assert.equal(board.children[1].children[0].children[0].textContent,'#1 Pilot');assert.equal(board.children[1].children[0].children[1].textContent,'50');}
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
 x.callbacks.onStatus({phase:'not-ranked',localScore:50});assert.equal(c.scoreNote(final),'SCORE RECEIVED · TOP FIVE UNCHANGED');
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
 assert.equal(entry.status('not-ranked','RECEIVED',50,200),'SCORE ACCEPTED · COMMUNITY TOP FIVE UNCHANGED');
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
 assert.equal(settle(200,200),'SCORE ACCEPTED · COMMUNITY TOP FIVE UNCHANGED');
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
 assert.equal(x.board.children[0].textContent,'PRIVATE QUALIFICATION · TOP 5');
 assert.equal(x.phoneBoard.children[0].textContent,'PRIVATE QUALIFICATION · TOP 5');
 const old=x.board.children;c.dispose();x.callbacks.onBoard([{displayName:'Late private',score:80}]);assert.equal(x.board.children,old);
 assert.equal(x.disposed,1);
});
