import test from "node:test";
import assert from "node:assert/strict";
import {observeMobileBezel} from "../js/ccg-c64/artwork/mobile-bezel-observer.mjs";
function fixture(){
 const listeners=new Map(),viewport=new Map(),mediaEvents=new Map();
 const media={matches:true,addEventListener:(k,v)=>mediaEvents.set(k,v),removeEventListener:k=>mediaEvents.delete(k)};
 let disconnected=false;
 const win={matchMedia:()=>media,ResizeObserver:class{observe(){} disconnect(){disconnected=true;}},
 addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k),
 visualViewport:{addEventListener:(k,v)=>viewport.set(k,v),removeEventListener:k=>viewport.delete(k)}};
 const stage={clientLeft:2,clientTop:2,clientWidth:316,clientHeight:596,
 getBoundingClientRect:()=>({left:10,top:20,right:330,bottom:620}),closest:()=>({})};
 const screen={getBoundingClientRect:()=>({left:12,top:172,right:328,bottom:422})};
 const upper={style:{}},lower={style:{}};
 const handle=observeMobileBezel({stage,screen,upper,lower,win});
 return {stage,screen,upper,lower,handle,listeners,viewport,media,mediaEvents,disconnected:()=>disconnected};
}
test("absolute panel geometry excludes stage borders",()=>{
 const f=fixture();
 assert.equal(f.upper.style.width,"316px");
 assert.equal(f.upper.style.height,"146px");
 assert.equal(f.lower.style.top,"404px");
 f.handle.dispose();
});
test("viewport resize refreshes available space",()=>{
 const f=fixture();f.stage.clientHeight=500;
 f.viewport.get("resize")();
 assert.equal(f.lower.style.height,"96px");
 f.handle.dispose();
});
test("disposal hides panels and removes all viewport listeners",()=>{
 const f=fixture();f.handle.dispose();
 assert.equal(f.upper.hidden,true);assert.equal(f.lower.hidden,true);
 assert.equal(f.listeners.size,0);assert.equal(f.viewport.size,0);
 assert.equal(f.mediaEvents.size,0);assert.equal(f.disconnected(),true);
});
