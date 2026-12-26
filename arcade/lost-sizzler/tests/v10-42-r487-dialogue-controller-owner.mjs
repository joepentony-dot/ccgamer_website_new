import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const play=read("game-play.js"),adapter=read("v10-41-r49-gamepad-input-polish.js");
const nativeDirection=play.slice(play.indexOf("function gamepadDirection("),play.indexOf("// R217:"));
const nativeDialogue=play.slice(play.indexOf("function r418DialogueKey("),play.indexOf('if(typeof addEventListener==="function")addEventListener("keydown",r418DialogueKey'));
assert.match(nativeDirection,/navigator\.getGamepads/);
assert.match(nativeDialogue,/function r418DialoguePad/);
assert.match(play,/if\(mode==="questdialogue"\)\{fireBuffer1=fireBuffer2=0;r418DialoguePad\(\);return\}/);

// Compose the production quest key/pad handlers and the installed R49 RAF.
// The DOM and device fixture provide only browser surfaces; no duplicate
// navigation logic is substituted for either production input owner.
function fixture(withHost,order){
 let clock=0,raf,frames=0,pads=[],actions=[],events=[],mode="menu";
 const document={body:{dataset:{runActive:"true"}},activeElement:null,
  hidden:false,hasFocus:()=>true,addEventListener(){},getElementById(){return null},querySelector(){return null},
  querySelectorAll(){return mode==="questdialogue"?[leave,accept,decline]:[other,other2]}};
 const button=(name,close=true)=>({name,focus(){document.activeElement=this},click(){actions.push(name);if(close){context.r418Dialogue=null;mode="playing";document.activeElement=other}},
  getBoundingClientRect:()=>({width:36,height:24}),closest:()=>null,matches:()=>false});
 const leave=button("LEAVE"),accept=button("ACCEPT"),decline=button("DECLINE"),other=button("MENU",false),other2=button("MENU2",false);
 document.activeElement=other;
 const context={document,performance:{now:()=>clock},navigator:{getGamepads:()=>pads},p2:null,playMode:"single",r418Dialogue:null,
  requestAnimationFrame:f=>(raf=f,1),cancelAnimationFrame(){},addEventListener(){},getComputedStyle:()=>({display:"block",visibility:"visible"}),
  KeyboardEvent:function(type,init){this.type=type;Object.assign(this,init)},
  r418CloseDialogue(){actions.push("CANCEL");context.r418Dialogue=null;mode="playing";document.activeElement=other},
 };
 Object.defineProperty(context,"mode",{get:()=>mode,set:v=>{mode=v},enumerable:true});
 context.window=context;context.dispatchEvent=e=>events.push([e.type,e.code]);
 // R220 host delegates non-gameplay/non-settings snapshots to R49. Exercise
 // this installed-host branch as well as the standalone R49 adapter. The
 // actual host implementation remains covered by its separate suite.
 if(withHost)context.CCGDungeonControllerHost={
  frame(){frames++;return {handled:false,modal:false}},ownsGameplayContext:()=>false,isSettingsOpen:()=>false,isSuspended:()=>false,
  runtime:{reserved:()=>[null,null]}
 };
 vm.createContext(context);vm.runInContext(nativeDirection+nativeDialogue,context);vm.runInContext(adapter,context);
 const pad=(index=0,buttons=[],axes=[0,0])=>({index,id:"pad-"+index,mapping:"standard",connected:true,axes,
   buttons:Array.from({length:16},(_,i)=>({pressed:buttons.includes(i),value:buttons.includes(i)?1:0}))});
 function sample(primary=[],secondary=null,axes=[0,0]){
  pads=[pad(0,primary,axes),secondary===null?null:pad(1,secondary)];clock+=500;
  // Cover both RAF orderings. A physical button must not generate a second
  // action regardless of which frame loop happens to sample it first.
  if(order==="adapter-first"){raf(clock);context.r418DialoguePad()}else{context.r418DialoguePad();raf(clock)}
 }
 function open(){
  mode="questdialogue";context.r418Dialogue={buttons:[accept,decline,leave],index:1,padArmed:false,padPrevious:{}};decline.focus();
 }
 return {sample,open,actions,events,context,focus:()=>document.activeElement.name,active:()=>context.r418Dialogue,
  getMode:()=>mode,setMode:v=>{mode=v},frameCount:()=>frames,focusLeave:()=>leave.focus(),focusAccept:()=>accept.focus(),
  legacy:()=>context.CCGLostSizzlerV141R49GamepadInput.state};
}
for(const withHost of [false,true])for(const order of ["adapter-first","native-first"]){
 const f=fixture(withHost,order);
 f.sample();f.open();
 f.sample([0]);assert.equal(f.focus(),"DECLINE");assert.equal(f.actions.length,0,"held confirm cannot accept on entry");
 f.sample();f.sample([15]);assert.equal(f.focus(),"LEAVE","one Right press moves exactly one dialogue button");
 assert.equal(f.active().index,2);assert.equal(f.legacy().menuMoves,0,"R49 must not navigate quest dialogue");
 f.sample([15]);f.sample([15]);assert.equal(f.focus(),"LEAVE","held direction is not repeated by the legacy menu adapter");
 f.sample();f.sample([15]);assert.equal(f.focus(),"ACCEPT");assert.equal(f.active().index,0);
 f.sample();f.sample([], [15]);assert.equal(f.focus(),"ACCEPT","second pad cannot advance focus via the global adapter");
 f.sample();f.sample([0]);assert.deepEqual(f.actions,["ACCEPT"],"confirm activates exactly the visible choice");
 f.sample();f.open();f.sample();f.sample([14]);assert.equal(f.focus(),"ACCEPT");
 f.sample();f.sample([1]);assert.deepEqual(f.actions,["ACCEPT","CANCEL"]);assert.equal(f.getMode(),"playing");
 f.sample();f.open();f.sample();f.sample([9]);assert.deepEqual(f.actions,["ACCEPT","CANCEL","CANCEL"]);
 f.sample();f.open();f.sample();f.focusAccept();f.sample([0]);assert.deepEqual(f.actions,["ACCEPT","CANCEL","CANCEL","ACCEPT"],"confirm follows actual focused button");
 // The legacy menu adapter must resume its ordinary navigation after a
 // neutral sample in the new mode, rather than being disabled globally.
 f.sample();f.setMode("menu");f.sample();const prior=f.legacy().menuMoves;f.sample([15]);assert.equal(f.legacy().menuMoves,prior+1);
 assert.equal(f.legacy().menuClicks,0);if(withHost)assert.ok(f.frameCount()>0);
}
console.log("R487 native quest dialogue + installed R49 ownership PASS (4 frame/host combinations; buttons, focus, holds, handoff)");
