import test from 'node:test';
import assert from 'node:assert/strict';
import {mountParadroidRankedCabinet} from '../js/ccg-c64/arena/games/paradroid/ranked-cabinet.mjs';
function setup(){
 const listeners=new Map(),created=[];
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk'},addEventListener(k,f){listeners.set(k,f)},removeEventListener(k){listeners.delete(k)},ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session:null}})}})}};
 const doc={defaultView:win,visibilityState:'hidden',createElement(tag){const e={tag,children:[],attrs:{},textContent:'',append(...v){this.children.push(...v)},replaceChildren(...v){this.children=v},setAttribute(k,v){this.attrs[k]=v},addEventListener(){},removeEventListener(){},remove(){this.removed=true;},insertAdjacentElement(_where,v){this.children.push(v)}};created.push(e);return e;}};
 const stage=doc.createElement('div'),board=doc.createElement('div'),phoneBoard=doc.createElement('div');
 let callbacks,read=0,disposed=0;
 const makeController=o=>{callbacks=o;return {readBoard(){read++;o.onBoard([{displayName:'Pilot',score:50}]);return Promise.resolve(true)},checkStatus(){},filterNativeFire(b){return b|16},participationChanged(){},get observerPhase(){return 'running'},get canArm(){return false},observe(){return null},dispose(){disposed++}};};
 const args={doc,stage,board,phoneBoard,mediaVerified:true,makeController};
 return {args,stage,board,phoneBoard,created,listeners,get callbacks(){return callbacks},get reads(){return read},get disposed(){return disposed}};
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
