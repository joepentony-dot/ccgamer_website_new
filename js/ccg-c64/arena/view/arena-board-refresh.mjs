/** Explicit user-requested read only. No polling or score transport. */
export function createArenaBoardRefresh({doc,read,isCurrent=()=>true,now=()=>Date.now(),cooldownMs=10000}){
 const button=doc.createElement("button");
 button.type="button";button.className="ccg-arena-board-refresh";
 button.textContent="REFRESH TOP 5";
 button.title="Refresh the community leaderboard (once every 10 seconds)";
 let pending=false,last=-Infinity,disposed=false,timer=null;
 const ready=()=>{timer=null;if(!disposed){button.disabled=false;button.textContent="REFRESH TOP 5";}};
 async function refresh(){
  if(disposed||pending||!isCurrent()||now()-last<cooldownMs)return false;
  last=now();pending=true;button.disabled=true;button.textContent="REFRESHING…";
  try{await read();return true;}catch{return false;}
  finally{pending=false;if(!disposed){button.textContent="REFRESH TOP 5";timer=setTimeout(ready,Math.max(0,cooldownMs-(now()-last)));timer?.unref?.();}}
 }
 const click=()=>{void refresh();};
 button.addEventListener("click",click);
 return Object.freeze({button,refresh,dispose(){disposed=true;if(timer!==null)clearTimeout(timer);button.removeEventListener("click",click);}});
}
