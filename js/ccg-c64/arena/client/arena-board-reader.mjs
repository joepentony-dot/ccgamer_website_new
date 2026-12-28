import {ARENA_BOARD_CAPACITY} from '../arena-board-capacity.mjs';
/** Shared public Top 10 reader; per-game hosts retain their own run admission. */
export function createArenaBoardReader({openTransport,isCurrent=()=>true,onBoard=()=>{}}={}){
 let disposed=false,issued=0,published=0,pending=null,queued=false,transport=null;
 const current=()=>!disposed&&isCurrent();
 // A manual read and a settlement read use separate transports. Order
 // them when issued, but advance the display only on a successful read.
 const beginRead=()=>++issued;
 function publish(rows,order=beginRead()){
  if(!current()||!Array.isArray(rows)||order<=published)return false;
  published=order;onBoard(rows);return true;
 }
 async function drain(){
  if(!current())return false;
  let updated=false;
  do{
   queued=false;
   const order=beginRead();
   let t=null;
   try{
    t=openTransport();transport=t;
    const rows=await t?.board(ARENA_BOARD_CAPACITY);
    updated=publish(rows,order)||updated;
   }catch{}finally{
    if(transport===t){transport=null;try{t?.close();}catch{}}
   }
  }while(current()&&queued);
  return updated;
 }
 function read(){
  if(!current())return Promise.resolve(false);
  if(pending){queued=true;return pending;}
  pending=Promise.resolve().then(drain).finally(()=>{pending=null;});
  return pending;
 }
 function dispose(){
  disposed=true;queued=false;
  const t=transport;transport=null;try{t?.close();}catch{}
 }
 return Object.freeze({read,beginRead,publish,dispose});
}
