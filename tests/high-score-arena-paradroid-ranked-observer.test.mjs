import test from 'node:test';
import assert from 'node:assert/strict';
import {createParadroidRunObserver,classifyParadroidBoundary} from '../js/ccg-c64/arena/games/paradroid/ranked-observer.mjs';
const display=(score,boundary='other')=>({kind:'displayed',score,boundary,stableFrames:1,terminalDisplayStable:false});
const terminal=(score,n=25)=>({kind:'terminal-screen',score,boundary:'terminal',stableFrames:n,terminalDisplayStable:n===25});
function ready(o,score=0){for(let n=0;n<25;n++)o.observe(display(score,n%5===0?'ready':'briefing'));assert.equal(o.canArm,true);}
test('only stable briefing prompt admits cold or consecutive attempts',()=>{
 const o=createParadroidRunObserver();
 o.observe(terminal(50));assert.equal(o.canArm,false);
 for(let n=0;n<25;n++)o.observe(display(50,'game-over-other'));assert.equal(o.canArm,false);
 for(let n=0;n<25;n++)o.observe(display(0));assert.equal(o.canArm,false);
 ready(o);assert(o.arm());o.observe(display(0,'ready'));assert.equal(o.phase,'armed');
 o.observe(display(0,'game-on'));assert.equal(o.phase,'running');o.observe(display(50));
 let result;for(let n=1;n<=25;n++)result=o.observe(terminal(50,n));
 assert.equal(result.score,50);assert.equal(o.phase,'completed');
 assert.equal(o.observe(terminal(50)),null);assert.equal(o.canArm,false);
 ready(o,50);assert(o.arm());o.observe(display(50,'briefing'));o.observe(display(0,'game-on'));
 for(let n=1;n<=25;n++)result=o.observe(terminal(0,n));
 assert.equal(result,null);assert.equal(o.phase,'completed');assert.equal(o.canArm,false);
});
test('reject stale gameplay, nonzero game-on, lost frame and regression',()=>{
 for(const event of [display(0),display(50,'game-on'),terminal(50)]){
  const o=createParadroidRunObserver();ready(o);o.arm();o.observe(event);assert.equal(o.phase,'invalid');
 }
 const o=createParadroidRunObserver();ready(o);o.arm();o.observe(display(0,'game-on'));o.observe(display(50));o.observe(display(10));assert.equal(o.phase,'invalid');
 ready(o);o.arm();o.observe(display(0,'game-on'));o.observe(null,false);assert.equal(o.phase,'invalid');
});
test('original captured paired glyph signatures distinguish prompt, initials, start and invalid VIC',()=>{
 const ram=new Uint8Array(65536),v={d011:16,d016:200,d018:45};
 const field=(row,col,hex)=>ram.set(Uint8Array.from(hex.match(/../g),x=>parseInt(x,16)),0x4800+row*40+col);
 field(2,2,'3b5b1b120e0f121710');field(3,2,'bbdb9b928e8f929790');
 assert.equal(classifyParadroidBoundary(display(0),ram,0x4800,v).boundary,'briefing');
 field(22,10,'49691b0e1c1c300f121b0e301d183019150a22');field(23,10,'c9e99b8e9c9cb08f929b8eb09d98b099958aa2');
 assert.equal(classifyParadroidBoundary(display(50),ram,0x4800,v).boundary,'ready');
 ram[0x4800+23*40+10]^=1;assert.equal(classifyParadroidBoundary(display(0),ram,0x4800,v).boundary,'briefing');
 field(2,2,'40600a42620e30181f0e1b');field(3,2,'c0e08ac2e28eb0989f8e9b');
 assert.equal(classifyParadroidBoundary(display(50),ram,0x4800,v).boundary,'game-over-other');
 field(2,2,'40600a42620e30181725');field(3,2,'c0e08ac2e28eb09897a5');
 assert.equal(classifyParadroidBoundary(display(0),ram,0x4800,v).boundary,'game-on');
 assert.equal(classifyParadroidBoundary(display(0),ram,0x4800,{...v,d018:47}),null);
});

test('scrolling briefing stays ready but score changes or leaving briefing reset admission',()=>{
 const o=createParadroidRunObserver();for(let n=0;n<24;n++)o.observe(display(0,'briefing'));assert.equal(o.canArm,false);
 o.observe(display(0,'ready'));assert.equal(o.canArm,true);
 o.observe(display(50,'briefing'));assert.equal(o.canArm,false);
 for(let n=0;n<24;n++)o.observe(display(50,'briefing'));assert.equal(o.canArm,true);
 o.observe(display(50,'game-over-other'));assert.equal(o.canArm,false);
 ready(o,50);assert(o.arm());o.observe(display(50,'briefing'));assert.equal(o.phase,'armed');
 o.observe(display(0,'game-on'));assert.equal(o.phase,'running');
});

test('genuine-length death heading preserves last gameplay score until full terminal confirmation',()=>{
 const o=createParadroidRunObserver();ready(o);o.arm();o.observe(display(0,'game-on'));o.observe(display(50));
 for(let i=0;i<156;i++){assert.equal(o.observe(display(50,'game-over-other')),null);assert.equal(o.phase,'running');}
 let f;for(let i=1;i<=25;i++)f=o.observe(terminal(50,i));assert.equal(f.score,50);assert.equal(o.phase,'completed');assert.equal(o.observe(terminal(50)),null);
});
test('death transition cannot change score, return to gameplay, or wait indefinitely',()=>{
 for(const event of [display(51,'game-over-other'),display(49,'game-over-other'),display(50),display(0,'game-on'),terminal(51)]){
  const o=createParadroidRunObserver();ready(o);o.arm();o.observe(display(0,'game-on'));o.observe(display(50));o.observe(display(50,'game-over-other'));assert.equal(o.observe(event),null);assert.equal(o.phase,'invalid');
 }
 const o=createParadroidRunObserver();ready(o);o.arm();o.observe(display(0,'game-on'));o.observe(display(50));for(let i=0;i<241;i++)o.observe(display(50,'game-over-other'));assert.equal(o.invalidReason,'terminal-transition-timeout');
 ready(o);o.arm();o.observe(display(0,'game-on'));for(let i=0;i<121;i++)o.observe(null);assert.equal(o.invalidReason,'display-gap-exceeded');
});
