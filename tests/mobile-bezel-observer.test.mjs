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
 const border={borderLeftWidth:"2px",borderRightWidth:"2px",borderTopWidth:"2px",borderBottomWidth:"2px"};
 win.getComputedStyle=()=>border;
 const handle=observeMobileBezel({stage,screen,upper,lower,win});
 return {stage,screen,upper,lower,handle,listeners,viewport,media,mediaEvents,border,disconnected:()=>disconnected};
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
 f.stage.getBoundingClientRect=()=>({left:10,top:20,right:330,bottom:524});
 f.viewport.get("resize")();
 assert.equal(f.lower.style.height,"96px");
 f.handle.dispose();
});
test("2.625x portrait uses fractional inner edges and still rejects overflow",()=>{
 const f=fixture();
 Object.keys(f.border).forEach(k=>{f.border[k]="0.761905px";});
 Object.assign(f.stage,{clientLeft:1,clientTop:1,clientWidth:344,clientHeight:404,
   getBoundingClientRect:()=>({left:7.2,top:130,right:352.807147,bottom:534})});
 const box={left:7.9619047,top:210,right:352.045248,bottom:453.72};
 f.screen.getBoundingClientRect=()=>box;
 f.handle.refresh();
 assert.equal(f.upper.hidden,false);assert.equal(f.lower.hidden,false);
 assert.ok(Math.abs(parseFloat(f.upper.style.height)-75.238095)<0.001);
 assert.ok(Math.abs(parseFloat(f.lower.style.top)-326.958095)<0.001);
 box.left-=0.25;f.handle.refresh();
 assert.ok(f.upper.hidden && f.lower.hidden);
 f.handle.dispose();
});
test("a rounded FIT width does not enlarge the panel beyond the inner border",()=>{
 const f=fixture();
 f.stage.getBoundingClientRect=()=>({left:10,top:20,right:329.61,bottom:620});
 f.handle.refresh();
 assert.equal(f.upper.hidden,false);
 assert.ok(Math.abs(parseFloat(f.upper.style.width)-315.61)<0.001);
 f.screen.getBoundingClientRect=()=>({left:12,top:172,right:329,bottom:422});
 f.handle.refresh();
 assert.ok(f.upper.hidden && f.lower.hidden);
 f.handle.dispose();
});
test("disposal hides panels and removes all viewport listeners",()=>{
 const f=fixture();f.handle.dispose();
 assert.equal(f.upper.hidden,true);assert.equal(f.lower.hidden,true);
 assert.equal(f.listeners.size,0);assert.equal(f.viewport.size,0);
 assert.equal(f.mediaEvents.size,0);assert.equal(f.disconnected(),true);
});
