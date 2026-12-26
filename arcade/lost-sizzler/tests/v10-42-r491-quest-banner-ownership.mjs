import fs from "node:fs";
import assert from "node:assert/strict";

function verify(source){
 const begin=source.indexOf("function r492NotifyQuestComplete(q,giverAvailable=true){"),end=source.indexOf("\nfunction r492TrackQuestCompletion(){",begin);
 if(begin<0||end<0)throw Error("canonical source missing");
 const make=new Function("document","UI","S","showToast","setTimeout","performance",source.slice(begin,end)+"\nlet run;return {notify:r492NotifyQuestComplete,setRun:v=>run=v}");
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
  const audio={sfx(){}};const api=make(document,{},audio,()=>{},(fn,delay)=>{if(delay!==4400)throw Error("duration changed");timers.push(fn)}, {now:()=>123});
  const run={floor:1};api.setRun(run);
  const notify=(title,giverAvailable=true)=>api.notify({title,name:"Rowan"},giverAvailable);
  const banner=()=>document.getElementById("r492-quest-complete");
  const lines=()=>banner()?.querySelector(".r492-quest-complete-copy").children.map(e=>e.textContent)||[];
  return {run,api,notify,banner,lines,timers,audio};
 }
 const tests={
  "same-clock completions retain both until latest expiry"(){let f=fixture();f.notify("First");f.notify("Second");if(f.lines().length!==2)throw Error("lost simultaneous completion");f.timers[0]();if(f.lines().length!==2)throw Error("old timer removed newest completion");f.timers[1]();if(f.banner())throw Error("latest timer did not expire")},
  "new run excludes previous text and stale timer"(){let f=fixture();f.notify("Old");f.api.setRun({floor:1});f.notify("New");if(f.lines().join("")!=="New · Return to Rowan")throw Error("old run text leaked");f.timers[0]();if(!f.banner())throw Error("old run timer removed new banner");f.timers[1]();if(f.banner())throw Error("new timer did not expire")},
  "next floor excludes previous text and timer"(){let f=fixture();f.notify("Old");f.run.floor=2;f.notify("New");if(f.lines().join("")!=="New · Return to Rowan")throw Error("old floor text leaked");f.timers[0]();if(!f.banner())throw Error("old floor timer removed new banner");f.timers[1]();if(f.banner())throw Error("new timer did not expire")},
  "missing original giver never requests a return"(){let f=fixture();f.notify("Missing",false);if(!f.lines()[0]?.includes("Questgiver unavailable")||f.lines()[0]?.includes("Return to Rowan"))throw Error("misleading missing giver completion")},
  "already paid reward never directs player back for a second claim"(){let f=fixture();f.api.notify({title:"Paid",name:"Rowan",claimed:true});assert.equal(f.lines()[0],"Paid · Reward collected.");f.timers[0]();assert.equal(f.banner(),null)},
  "failed audio still schedules banner expiry"(){let f=fixture();f.audio.sfx=()=>{throw Error("synthetic completion audio failure")};f.notify("Paid");assert.equal(f.timers.length,1);f.timers[0]();assert.equal(f.banner(),null)},
  "single completion expires normally"(){let f=fixture();f.notify("Only");if(f.lines().length!==1)throw Error("missing notification");f.timers[0]();if(f.banner())throw Error("did not expire")},
  "run transition without further completion expires old banner"(){let f=fixture();f.notify("Only");f.api.setRun(null);f.timers[0]();if(f.banner())throw Error("stale banner survived expiry")}
 };
 return Object.entries(tests).map(([name,fn])=>{try{fn();return {name,pass:true}}catch(e){return {name,pass:false,error:e.message}}});
}

const results=verify(fs.readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8"));
for(const row of results)assert.ok(row.pass,row.name+": "+row.error);
console.log("R491 quest banner ownership: "+results.length+" cases passed");
