import fs from "node:fs";
import assert from "node:assert/strict";

function verify(source){
 const begin=source.indexOf("function r492NotifyQuestComplete(q,giverAvailable=true){"),end=source.indexOf("\nfunction r492TrackQuestCompletion(){",begin);
 if(begin<0||end<0)throw Error("canonical source missing");
 const toastStart=source.indexOf("function displayToast("),toastEnd=source.indexOf("function rememberTrail(",toastStart);
 const make=new Function("document","UI","S","setTimeout","performance","requestAnimationFrame","window",source.slice(toastStart,toastEnd)+source.slice(begin,end)+`\nlet run,toastTimer=0,retainedToast=false,activeToastKey="",toastQueue=[];
 return {notify:r492NotifyQuestComplete,settle:(q,owner=run,floor=owner.floor)=>r492RefreshQuestCompletionClaim(q,owner,floor),setRun:v=>run=v,toast:showToast,failToast:()=>{showToast=()=>{throw Error("synthetic toast failure")}},failRetire:()=>{cancelActionToast=()=>{throw Error("synthetic retirement failure")}},active:()=>activeToastKey,queue:()=>toastQueue.map(e=>e.key),expire:()=>updateToast(toastTimer+1)}`);
 function fixture(){
  const timers=[],ids=new Map();
  class El{
   constructor(){this.children=[];this.dataset={};this.parent=null;this.textContent="";}
   setAttribute(){}
   append(...els){for(const e of els){this.children.push(e);e.parent=this;if(e.id)ids.set(e.id,e)}}
   querySelector(sel){return this.children.find(e=>"."+e.className===sel)||null}
   remove(){if(this.parent)this.parent.children=this.parent.children.filter(e=>e!==this);if(ids.get(this.id)===this)ids.delete(this.id);this.parent=null}
  }
  const document={body:new El(),createElement:()=>new El(),getElementById:id=>ids.get(id)||null};
  const audio={calls:0,sfx(){this.calls++}},classes=new Set(),UI={toast:{classList:{add:v=>classes.add(v),remove:v=>classes.delete(v)}},toastTitle:{},toastText:{}};
  const api=make(document,UI,audio,(fn,delay)=>{if(delay!==4400)throw Error("duration changed");timers.push(fn)}, {now:()=>123},fn=>fn(),{dispatchEvent(){}});

  const run={floor:1};api.setRun(run);
  const notify=(title,giverAvailable=true)=>api.notify({title,name:"Rowan"},giverAvailable);
  const banner=()=>document.getElementById("r492-quest-complete");
  const lines=()=>banner()?.querySelector(".r492-quest-complete-copy").children.map(e=>e.textContent)||[];
  return {run,api,notify,banner,lines,timers,audio,UI};
 }
 const tests={
  "same-clock completions retain both until latest expiry"(){let f=fixture();f.notify("First");f.notify("Second");if(f.lines().length!==2)throw Error("lost simultaneous completion");f.timers[0]();if(f.lines().length!==2)throw Error("old timer removed newest completion");f.timers[1]();if(f.banner())throw Error("latest timer did not expire")},
  "new run excludes previous text and stale timer"(){let f=fixture();f.notify("Old");f.api.setRun({floor:1});f.notify("New");if(f.lines().join("")!=="New · Return to Rowan")throw Error("old run text leaked");f.timers[0]();if(!f.banner())throw Error("old run timer removed new banner");f.timers[1]();if(f.banner())throw Error("new timer did not expire")},
  "next floor excludes previous text and timer"(){let f=fixture();f.notify("Old");f.run.floor=2;f.notify("New");if(f.lines().join("")!=="New · Return to Rowan")throw Error("old floor text leaked");f.timers[0]();if(!f.banner())throw Error("old floor timer removed new banner");f.timers[1]();if(f.banner())throw Error("new timer did not expire")},
  "missing original giver never requests a return"(){let f=fixture();f.notify("Missing",false);if(!f.lines()[0]?.includes("Questgiver unavailable")||f.lines()[0]?.includes("Return to Rowan"))throw Error("misleading missing giver completion")},
  "already paid reward never directs player back for a second claim"(){let f=fixture();f.api.notify({title:"Paid",name:"Rowan",claimed:true});assert.equal(f.lines()[0],"Paid · Reward collected.");f.timers[0]();assert.equal(f.banner(),null)},
  "collected reward retires active return prompt, preserves other completion"(){let f=fixture(),q={title:"First",name:"Rowan"},other={title:"Second",name:"Bram"};f.api.notify(q);f.api.notify(other);assert.equal(f.api.active(),"quest-complete-1-First");q.claimed=true;f.api.settle(q);assert.deepEqual(f.lines(),["First · Reward collected.","Second · Return to Bram"]);assert.equal(f.api.active(),"quest-complete-1-Second");assert.equal(f.audio.calls,2);assert.equal(f.timers.length,2)},
  "collected reward removes only its queued return prompt"(){let f=fixture(),q={title:"Queued",name:"Rowan"},other={title:"Other",name:"Bram"};f.api.toast("PRIOR","Prior confirmation","gold",6000,{retain:true,dedupeKey:"prior"});f.api.notify(q);f.api.notify(other);assert.deepEqual(f.api.queue(),["quest-complete-1-Queued","quest-complete-1-Other"]);q.claimed=true;f.api.settle(q);assert.deepEqual(f.api.queue(),["quest-complete-1-Other"]);assert.equal(f.api.active(),"prior");f.api.expire();assert.equal(f.api.active(),"quest-complete-1-Other");assert.match(f.UI.toastText.textContent,/Return to Bram/);assert.equal(f.audio.calls,2)},
  "expired banner does not leave queued claim instruction"(){let f=fixture(),q={title:"Expired",name:"Rowan"};f.api.toast("PRIOR","Busy","gold",6000,{retain:true,dedupeKey:"prior"});f.api.notify(q);f.timers[0]();assert.equal(f.banner(),null);q.claimed=true;f.api.settle(q);assert.deepEqual(f.api.queue(),[]);assert.equal(f.api.active(),"prior")},
  "failed toast retirement still updates the visible paid line"(){let f=fixture(),q={title:"Paid",name:"Rowan"};f.api.notify(q);f.api.failRetire();q.claimed=true;f.api.settle(q);assert.equal(f.lines()[0],"Paid · Reward collected.")},
  "unpaid objective and unrelated old owner cannot update banner"(){let f=fixture(),q={title:"Same",name:"Rowan"};f.api.notify(q);f.api.settle(q);assert.equal(f.lines()[0],"Same · Return to Rowan");f.api.setRun({floor:1});const fresh={title:"Same",name:"New"};f.api.notify(fresh);q.claimed=true;f.api.settle(q,f.run);assert.equal(f.lines()[0],"Same · Return to New");assert.equal(f.api.active(),"quest-complete-1-Same")},
  "failed toast does not suppress independent banner and sound"(){let f=fixture();f.api.failToast();f.notify("Still shown");assert.equal(f.lines()[0],"Still shown · Return to Rowan");assert.equal(f.audio.calls,1);assert.equal(f.timers.length,1)},
  "failed audio still schedules banner expiry"(){let f=fixture();f.audio.sfx=()=>{throw Error("synthetic completion audio failure")};f.notify("Paid");assert.equal(f.timers.length,1);f.timers[0]();assert.equal(f.banner(),null)},
  "single completion expires normally"(){let f=fixture();f.notify("Only");if(f.lines().length!==1)throw Error("missing notification");f.timers[0]();if(f.banner())throw Error("did not expire")},
  "run transition without further completion expires old banner"(){let f=fixture();f.notify("Only");f.api.setRun(null);f.timers[0]();if(f.banner())throw Error("stale banner survived expiry")}
 };
 return Object.entries(tests).map(([name,fn])=>{try{fn();return {name,pass:true}}catch(e){return {name,pass:false,error:e.message}}});
}

// Execute the actual ordinary HUD tracking owner, not a reimplementation.
function verifyTracker(source){
 const start=source.indexOf("function r492TrackQuestCompletion(){"),end=source.indexOf("\nfunction r492QuestGivers(",start);
 assert.ok(start>=0&&end>start);
 const make=new Function("run","host","p1","r492CurrentContracts","r349ContractProgress","r492NotifyQuestComplete","r492QuestGiverPresent","console",source.slice(start,end)+"\nreturn r492TrackQuestCompletion");
 for(const failure of ["notification","availability","all","none"]){
  const rows=["first","second","partial"].map((title,i)=>({quest:{title,goal:i===2?2:1}}));
  const host={revision:7},attempts=[],shown=[],warnings=[];
  const track=make({},host,{},()=>rows,()=>1,(q,available)=>{attempts.push(q.title);if(failure==="all"||failure==="notification"&&q.title==="first")throw Error("presentation failure");shown.push([q.title,available])},(_run,_host,row)=>{if(failure==="availability"&&row.quest.title==="first")throw Error("availability failure");return true},{warn:(...args)=>warnings.push(args)});
  track();
  assert.equal(host.revision,9);
  assert.equal(rows[0].quest.r492Completed,true);
  assert.equal(rows[1].quest.r492Completed,true);
  assert.equal(rows[2].quest.r492Progress,1);
  assert.equal(rows[2].quest.r492Completed,undefined);
  assert.equal(shown.some(([title])=>title==="second"),failure!=="all");
  assert.equal(attempts.includes("second"),true);
  assert.equal(warnings.length,failure==="all"?2:failure==="none"?0:1);
  const count=attempts.length;track();assert.equal(attempts.length,count);assert.equal(host.revision,9);
 }
}

const source=fs.readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8");
const results=verify(source);
verifyTracker(source);

for(const row of results)assert.ok(row.pass,row.name+": "+row.error);
console.log("R491 quest banner ownership: "+results.length+" cases passed");
