// Browser-local presentation state only; never evidence of an account award.
const KEY="ccg.secret-logo.presentation.v1";
export function createSecretLogoStorage(storage){
 function read(){
  try{
   const raw=storage.getItem(KEY);
   if(raw===null)return {visits:0,lastShownAt:0,discovered:false};
   const v=JSON.parse(raw);
   if(!Number.isSafeInteger(v.visits)||v.visits<0||!Number.isFinite(v.lastShownAt)||v.lastShownAt<0||typeof v.discovered!=="boolean")return null;
   return {visits:v.visits,lastShownAt:v.lastShownAt,discovered:v.discovered};
  }catch{return null;}
 }
 function change(update){
  const state=read();if(!state)return null;
  const next=update(state);if(!next)return null;
  try{storage.setItem(KEY,JSON.stringify(next));return next;}catch{return null;}
 }
 return Object.freeze({
  read,
  recordVisit(){return change(s=>({...s,visits:Math.min(Number.MAX_SAFE_INTEGER,s.visits+1)}));},
  recordAppearance(now){return change(s=>!s.discovered&&Number.isFinite(now)&&now>=s.lastShownAt?{...s,lastShownAt:now}:null);},
  recordDiscovery(){return change(s=>({...s,discovered:true}));}
 });
}
