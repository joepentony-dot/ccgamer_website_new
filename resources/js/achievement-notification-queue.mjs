// Presentation only: callers must supply awards confirmed by their own authority.
// No persistence, account access, eligibility checks or score writes.
export function normaliseAchievementNotice(value){
 if(!value||typeof value!=="object")return null;
 const {source,key,title,description="",rarity="standard"}=value;
 if(typeof source!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(source)||
 typeof key!=="string"||!/^[A-Z0-9_-]{1,80}$/.test(key)||
 typeof title!=="string"||!title.trim()||title.length>100||
 typeof description!=="string"||description.length>240||
 !["standard","rare","platinum","secret"].includes(rarity))return null;
 return Object.freeze({source,key,title:title.trim(),description:description.trim(),rarity});
}
export function createAchievementQueue({show,hide,schedule,cancel,duration=6500}){
 const seen=new Set(),pending=[];
 let active=null,timer=null,disposed=false;
 function advance(){
  if(disposed||active||!pending.length)return;
  active=pending.shift();show(active);
  timer=schedule(()=>{timer=null;dismiss();},duration);
 }
 function dismiss(){
  if(!active)return;
  if(timer!==null){cancel(timer);timer=null;}
  active=null;hide();advance();
 }
 return Object.freeze({
  enqueue(value){
   const notice=normaliseAchievementNotice(value);
   if(disposed||!notice||pending.length>=50)return false;
   const id=notice.source+":"+notice.key;
   if(seen.has(id))return false;
   seen.add(id);pending.push(notice);advance();return true;
  },
  dismiss,
  reset(){pending.length=0;dismiss();seen.clear();},
  dispose(){if(disposed)return;disposed=true;pending.length=0;dismiss();seen.clear();}
 });
}
