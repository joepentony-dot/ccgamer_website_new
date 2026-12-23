import {ARENA_BOARD_CAPACITY} from '../arena-board-capacity.mjs';
/** Shared public Top 10 reader; per-game hosts retain their own run admission. */
export function createArenaBoardReader({openTransport,isCurrent=()=>true,onBoard=()=>{}}={}){
 let disposed=false,revision=0,pending=null,queued=false,transport=null;
 const current=()=>!disposed&&isCurrent();
 function publish(rows){
  if(!current()||!Array.isArray(rows))return false;
  revision++;onBoard(rows);return true;
 }
 async function drain(){
  if(!current())return false;
  let updated=false;
  do{
   queued=false;
   const startedRevision=revision;
   let t=null;
   try{
    t=openTransport();transport=t;
    const rows=await t?.board(ARENA_BOARD_CAPACITY);
    if(current()&&startedRevision===revision&&Array.isArray(rows)){
     updated=publish(rows)||updated;
    }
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
  disposed=true;revision++;queued=false;
  const t=transport;transport=null;try{t?.close();}catch{}
 }
 return Object.freeze({read,publish,dispose});
}
