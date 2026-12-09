import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const loader=fs.readFileSync(path.join(root,"js/v10-41-lake-item-safety.js"),"utf8");
const src=fs.readFileSync(path.join(root,"js/v10-41-r49-gamepad-input-polish.js"),"utf8");

assert.doesNotMatch(loader,/load\("js\/v10-41-r49-gamepad-input-polish\.js"/,"late loader must not race the ordered R220 controller startup");
const bootstrap=fs.readFileSync(path.join(root,"js/v10-42-bootstrap.js"),"utf8");
const hostModule=bootstrap.indexOf('["v10-42-r220-controller-install.js","CCGDungeonControllerHost"]'),padModule=bootstrap.indexOf('["v10-41-r49-gamepad-input-polish.js","CCGLostSizzlerV141R49GamepadInput"]');
assert.ok(hostModule>=0&&padModule>hostModule,"R220 host must initialise before the sole ordered poller");
assert.equal(bootstrap.match(/\["v10-41-r49-gamepad-input-polish\.js","CCGLostSizzlerV141R49GamepadInput"\]/g)?.length,1,"R49 has one ordered loader owner");
assert.ok(bootstrap.indexOf('controllerPoller.state?.r220SharedHost!==true')<bootstrap.indexOf('state.ready=true;'),"R220 owner identity must be checked before publishing ready");
assert.match(src,/navigator\.getGamepads/,"r49 must use the standard Gamepad API");
assert.match(src,/new KeyboardEvent/,"r49 must adapt into the canonical keyboard path instead of owning movement/combat");
assert.match(src,/P1_MOVE=\{up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD"\}/,"P1 gamepad movement must use canonical WASD bindings");
assert.match(src,/P2_MOVE=\{up:"KeyI",down:"KeyK",left:"KeyJ",right:"KeyL"\}/,"P2 gamepad movement must use canonical d2 IJKL bindings");
assert.match(src,/setHeld\(slot,"Space",pressed\(b\[0\]\)\)/,"P1 A button must use canonical Space attack");
assert.match(src,/setHeld\(slot,"Enter",pressed\(b\[0\]\)\)/,"P2 A button must use canonical Enter attack");
assert.match(src,/ControlRight/,"P2 dash must stay on the existing split-screen dash action");
assert.match(src,/if\(index===1&&!split\(\)\)\{releaseSlot\(index\);return false\}/,"second pad must be ignored during single-player gameplay");
assert.match(src,/editable\(\)/,"controller input must stand down while editable fields own focus");
assert.match(src,/visibilitychange/,"held controller state must clear when the page is hidden");
assert.match(src,/gamepaddisconnected/,"disconnect must release held controller state");
assert.match(src,/moveFocus\(direction\)/,"gamepads must support menu focus navigation");
assert.match(src,/clickFocused\(\)/,"gamepads must support menu activation");
for(const forbidden of [/p1\.x\s*=/,/p1\.y\s*=/,/health\s*[-+]=/,/net\.send\(/,/CCGNetwork/,/Supabase/i])assert.doesNotMatch(src,forbidden,"r49 must not own simulation, networking or persistence");

console.log("Lost Sizzler V10.41 r49 gamepad/input ownership contract passed.");

// R218 candidate: use the actual adapter source, not a second implementation.
// The fixture supplies DOM and canonical key dispatch only; no simulation claims.
function contextFixture(source) {
  const events=[];let mode="menu",playMode="solo",p2=null;
  const button={getBoundingClientRect:()=>({width:20,height:20}),closest:()=>null,matches:()=>false,focus(){document.activeElement=this},click(){events.push("click");mode="playing";document.body.dataset.runActive="true"}};
  const document={body:{dataset:{runActive:"false"}},activeElement:button,getElementById:()=>null,querySelector:()=>null,querySelectorAll:()=>[button],addEventListener(){}};
  const window={dispatchEvent(e){events.push(e.type+":"+e.code);if(e.type==="keydown"&&e.code==="Tab")mode="inventory";if(e.type==="keydown"&&e.code==="KeyP")mode="paused"}};
  const navigator={getGamepads:()=>[]},performance={now:()=>1000};
  function KeyboardEvent(type,o){Object.assign(this,o,{type})}
  function getComputedStyle(){return {display:"block",visibility:"visible"}}
  function addEventListener(){}function requestAnimationFrame(){return 1}function cancelAnimationFrame(){}
  eval(source);
  const api=window.CCGLostSizzlerV141R49GamepadInput;
  function snap(down=[],axes=[0,0]){return {index:0,id:"test pad",connected:true,mapping:"standard",axes,buttons:Array.from({length:17},(_,i)=>({pressed:down.includes(i),value:down.includes(i)?1:0}))}}
  return {api,events,snap,step(down=[],axes=[0,0],slot=0){return api.processSnapshot(slot,snap(down,axes),1000)},setMode(v){mode=v;document.body.dataset.runActive=v==="menu"?"false":"true"},getMode(){return mode},held(){return [...api.state.held[0]]}};
}
function contextChecks(source,check) {
  let v=contextFixture(source);
  v.step([0,1,9]);check("same-snapshot menu start suppresses Escape and pause",JSON.stringify(v.events)===JSON.stringify(["click"]));
  v.step([0,1,9]);check("held start cannot fire, use utility or pause",JSON.stringify(v.events)===JSON.stringify(["click"])&&v.held().length===0);
  v.step();v.step([0]);check("fresh FIRE works",v.held().includes("Space"));
  v.step();check("release works",v.held().length===0);
  v=contextFixture(source);v.setMode("playing");v.step([0]);v.setMode("paused");v.step([0]);
  check("held FIRE cannot click pause menu",JSON.stringify(v.events)===JSON.stringify(["keydown:Space","keyup:Space"]));
  v.step();v.step([0]);check("fresh pause confirm works",v.events.includes("click"));
  v.step([0]);check("resume hold suppressed",v.events.filter(e=>e==="keydown:Space").length===1);
  v.step();v.step([0]);check("resume rearmed",v.events.filter(e=>e==="keydown:Space").length===2);
  v=contextFixture(source);v.setMode("playing");v.step([],[1,0]);v.setMode("inventory");v.step([],[1,0]);
  check("inventory releases movement",v.held().length===0&&v.events.includes("keyup:KeyD"));
  v.setMode("playing");v.step([],[1,0]);check("modal exit movement blocked",!v.held().length);
  v.step([],[0,0,-1]);v.step([],[1,0,-1]);check("legacy unmapped axis does not deadlock neutral",v.held().includes("KeyD"));
  v=contextFixture(source);v.setMode("playing");v.step([8,9]);check("inventory transition suppresses same-frame pause",v.getMode()==="inventory"&&!v.events.includes("keydown:KeyP"));
  v=contextFixture(source);v.setMode("playing");v.step([0],[0,0],1);check("second pad ignored in solo",v.events.length===0);
  v=contextFixture(source);v.step([0]);v.step([],[NaN,0]);v.step([0]);check("malformed axis cannot rearm",!v.held().length);
  v.step();v.step([0]);check("valid neutral recovers",v.held().includes("Space"));
}
contextChecks(src,(name,pass)=>assert.ok(pass,name));
console.log("PASS R218 adapter context-boundary regression (15 cases)");
