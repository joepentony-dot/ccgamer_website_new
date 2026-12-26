/** Shared manual and opt-in visible/focus community leaderboard refresh. */
export function createArenaBoardRefresh({doc,read,isCurrent=()=>true,now=()=>Date.now(),cooldownMs=10000,automatic=false,intervalMs=30000,schedule=(fn,ms)=>setTimeout(fn,ms),unschedule=id=>clearTimeout(id)}){
 const button=doc.createElement("button"),win=doc.defaultView;
 button.type="button";button.className="ccg-arena-board-refresh";
 button.textContent="REFRESH TOP 10";
 button.title="Refresh the community leaderboard (once every 10 seconds)";
 let pending=false,last=-Infinity,disposed=false,timer=null,autoTimer=null;
 const visible=()=>doc.visibilityState!=="hidden";
 const ready=()=>{timer=null;if(!disposed){button.disabled=false;button.textContent="REFRESH TOP 10";}};
 async function refresh(){
  if(disposed||pending||!isCurrent()||now()-last<cooldownMs)return false;
  last=now();pending=true;button.disabled=true;button.textContent="REFRESHING…";
  try{const outcome=await read();return outcome!==false;}catch{return false;}
  finally{pending=false;if(!disposed){button.textContent="REFRESH TOP 10";timer=schedule(ready,Math.max(0,cooldownMs-(now()-last)));timer?.unref?.();}}
 }
 const click=()=>{void refresh();};
 function stopAuto(){if(autoTimer!==null)unschedule(autoTimer);autoTimer=null;}
 function queueAuto(){
  if(!automatic||disposed||!visible()||autoTimer!==null)return;
  autoTimer=schedule(()=>{autoTimer=null;if(disposed||!visible())return;void refresh().finally(queueAuto);},Math.max(30000,intervalMs,cooldownMs));autoTimer?.unref?.();
 }
 function wake(){if(!automatic||disposed)return;stopAuto();if(visible())void refresh().finally(queueAuto);}
 button.addEventListener("click",click);
 if(automatic){doc.addEventListener?.("visibilitychange",wake);win?.addEventListener?.("focus",wake);queueAuto();}
 return Object.freeze({button,refresh,dispose(){if(disposed)return;disposed=true;if(timer!==null)unschedule(timer);stopAuto();button.removeEventListener("click",click);if(automatic){doc.removeEventListener?.("visibilitychange",wake);win?.removeEventListener?.("focus",wake);}}});
}
