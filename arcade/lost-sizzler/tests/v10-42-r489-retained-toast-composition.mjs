/* Regression for the real late-loader notification wrappers. No copied game
 * logic: load the actual core functions and the actual legacy/stability/
 * major-priority handlers, with only DOM, animation and timer plumbing stubbed. */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";
const root=process.env.CCG_TOAST_TEST_JS||fileURLToPath(new URL("../js/",import.meta.url));
const source=name=>fs.readFileSync(path.join(root,name),"utf8");
const section=(name,start,end)=>{
  const text=source(name),a=text.indexOf(start),b=text.indexOf(end,a+start.length);
  assert.ok(a>=0&&b>a,`actual source markers missing: ${name}`);
  return text.slice(a,b);
};
function runtime({price=true,major=true,majorFirst=false,deferFrames=false}={}){
  let id=0;
  const timers=new Map(),events=[],classes=new Set(),nodes=new Map(),frames=[];
  const panel={dataset:{},querySelector(selector){if(!nodes.has(selector))nodes.set(selector,{});return nodes.get(selector)}};
  const body={dataset:{},removeAttribute(){delete this.dataset.ccgMajorNotification}};
  const c=vm.createContext({
    UI:{toast:{className:"",classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),contains:x=>classes.has(x)}},toastTitle:{},toastText:{},toastIcon:null},
    toastQueue:[],toastTimer:0,retainedToast:false,activeToastKey:"",
    document:{body,getElementById:()=>panel,addEventListener(){}},
    performance:{now:()=>1000},requestAnimationFrame:fn=>deferFrames?frames.push(fn):fn(),addEventListener(){},
    setTimeout(fn){timers.set(++id,fn);return id},clearTimeout(n){timers.delete(n)},
    setInterval(){return ++id},clearInterval(){},__CCG_LOST_SIZZLER_SCHEDULE_RESIZE__:()=>{},
    CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}},
    dispatchEvent:event=>events.push(event.detail),ensureMajorPanel:()=>panel,
    state:{majorUntil:0,majorTimer:0,pendingImportant:null}
  });
  c.window=c;
  vm.runInContext(section("game-core.js","function displayToast(","function rememberTrail("),c);
  if(price&&!majorFirst)vm.runInContext(source("v10-6-stalker-shop-balance.js"),c);
  vm.runInContext(source("v10-9-browser-stability.js"),c);
  if(major){
    vm.runInContext(section("v10-41-landing-notification-polish.js","  function majorPriority(","  function install()"),c);
    c.wrapToast();
  }
  if(price&&majorFirst)vm.runInContext(source("v10-6-stalker-shop-balance.js"),c);
  return {c,events,body,classes,paint(){for(const fn of frames.splice(0))fn()},flush(){for(const [n,fn] of [...timers]){timers.delete(n);fn()}}};
}
const hold=(c,key="chest-held:p1:one")=>c.showToast("INVENTORY FULL — CHEST HELD","Free a Quick Inventory slot.","cyan",7500,{retain:true,queueIfRetained:true,dedupeKey:key});
const note=(c,title)=>c.showToast(title,"Ordinary feedback.","cyan",6000);
const prior=c=>c.showToast("PRIOR CONFIRMATION","pay 10,000 score at a dungeon shop","gold",6000,{retain:true,ccgDialogueVoiceHandled:true});
const expire=c=>c.updateToast(c.toastTimer+1);
const keys=c=>Array.from(c.toastQueue,entry=>entry.key).filter(Boolean);
{
  const {c,events}=runtime();
  prior(c);
  assert.equal(c.retainedToast,true,"legacy price wrapper must forward retain");
  assert.match(c.UI.toastText.textContent,/8,000 score/,"legacy price copy remains correct");
  assert.equal(events.at(-1).ccgDialogueVoiceHandled,true,"voice ownership metadata survives composition");
  assert.equal(c.showToast("DROP","busy","cyan",6000,{dropIfBusy:true}),false);
  assert.equal(c.toastQueue.length,0);
  note(c,"ordinary before action");hold(c);
  for(let i=0;i<12;i++)hold(c);
  assert.equal(keys(c).length,1,"repeated movement cannot flood the queue");
  for(let i=0;i<12;i++)note(c,"ordinary "+i);
  c.CCGLostSizzlerBrowserStability.trim();
  assert.equal(c.toastQueue.length,4,"existing hard queue ceiling remains");
  assert.deepEqual(keys(c),["chest-held:p1:one"],"safety limiter preserves pending action");
  expire(c);
  assert.equal(c.activeToastKey,"chest-held:p1:one");
  assert.equal(c.retainedToast,true);
  assert.equal(c.toastTimer,7500);
  prior(c);note(c,"late ordinary");
  assert.equal(c.activeToastKey,"chest-held:p1:one","another retained confirmation cannot hide a visible action");
  assert.equal(c.toastTimer,7500,"no interruption of allocated visible time");
  expire(c);
  assert.equal(c.UI.toastTitle.textContent,"PRIOR CONFIRMATION","deferred retained dialogue follows actionable feedback");
  expire(c);
  assert.match(c.UI.toastTitle.textContent,/ordinary/,"routine queue still drains");
}
{
  const {c}=runtime({price:false});
  prior(c);hold(c,"chest-held:p1:first");hold(c,"chest-held:p1:second");
  for(let i=0;i<12;i++)note(c,"noise "+i);
  c.CCGLostSizzlerBrowserStability.trim();
  assert.deepEqual(keys(c),["chest-held:p1:first","chest-held:p1:second"],"keyed actions survive pressure in FIFO order");
  c.showToast("REPLACEMENT CONFIRMATION","Retained replacement.","gold",6000,{retain:true});
  assert.equal(c.UI.toastTitle.textContent,"REPLACEMENT CONFIRMATION");
  assert.deepEqual(keys(c),["chest-held:p1:first","chest-held:p1:second"],"explicit confirmation preserves pending actions");
  expire(c);
  assert.equal(c.activeToastKey,"chest-held:p1:first");
  c.cancelActionToast("chest-held:p1:first");
  assert.deepEqual(keys(c),[]);
  assert.equal(c.activeToastKey,"chest-held:p1:second","another chest warning immediately takes ownership");
  c.showToast("SUCCESS","Retry opened first chest.","gold",6000,{retain:true});
  assert.equal(c.activeToastKey,"chest-held:p1:second");
  c.cancelActionToast("chest-held:p1:second");
  assert.equal(c.activeToastKey,"");
  assert.equal(c.UI.toastTitle.textContent,"SUCCESS");
}
{
  const {c,events,body,flush}=runtime();
  c.showToast("NEW DUNGEON BOUNTY","Major priority.","gold",7600);
  assert.equal(body.dataset.ccgMajorNotification,"true");
  hold(c);
  assert.equal(c.activeToastKey,"chest-held:p1:one");
  assert.equal(c.state.pendingImportant,null,"action owned once by core, not separate delayed replay");
  c.updateToast(10000);
  assert.equal(c.toastTimer,7500,"hidden time does not consume actionable display");
  c.closeMajor();flush();
  assert.equal(body.dataset.ccgMajorNotification,undefined);
  assert.equal(c.toastTimer,7500);
  c.updateToast(7499);
  assert.equal(c.activeToastKey,"chest-held:p1:one");
  c.updateToast(1);
  assert.equal(c.activeToastKey,"");
  assert.equal(events.filter(e=>e.title.includes("CHEST HELD")).length,1);
}
{
  const {c,events,flush}=runtime();
  prior(c);
  c.showToast("NEW DUNGEON BOUNTY","Major priority.","gold",7600);
  hold(c);assert.deepEqual(keys(c),["chest-held:p1:one"]);
  c.updateToast(20000);
  assert.equal(c.toastTimer,6000,"queued action is not consumed while banner hidden");
  c.cancelActionToast("chest-held:p1:one");
  c.showToast("CHEST OPENED","Reward collected.","gold",6000,{retain:true});
  assert.deepEqual(keys(c),[]);
  c.closeMajor();flush();expire(c);
  assert.equal(events.filter(e=>e.title.includes("CHEST HELD")).length,0,"successful retry cannot resurrect a queued warning");
}
{
  const {c,events,classes,flush}=runtime({majorFirst:true});
  prior(c);
  assert.equal(c.retainedToast,true,"late price wrapper also preserves options");
  assert.match(c.UI.toastText.textContent,/8,000 score/);
  assert.equal(events.at(-1).ccgDialogueVoiceHandled,true);
  expire(c);hold(c);
  c.showToast("NEW DUNGEON BOUNTY","Major priority.","gold",7600);
  c.updateToast(10000);
  assert.equal(c.toastTimer,7500);
  c.cancelActionToast("chest-held:p1:one");
  assert.equal(c.activeToastKey,"");
  assert.equal(classes.has("show"),false,"a successfully resolved hidden action must not reappear");
  c.closeMajor();flush();
  assert.equal(classes.has("show"),false);
}
{
  const {c,classes,paint}=runtime({deferFrames:true});
  hold(c);
  c.cancelActionToast("chest-held:p1:one");
  paint();
  assert.equal(classes.has("show"),false,"cancellation before the first animation frame cannot flash a stale warning");
}
console.log("R489 retained-toast composition: price/voice/options, queue deduplication, safety ceiling, FIFO, visible duration and successful-retry retirement passed.");
