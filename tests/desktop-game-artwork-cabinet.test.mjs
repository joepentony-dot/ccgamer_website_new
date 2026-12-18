import test from "node:test";
import assert from "node:assert/strict";
import {findDesktopCabinet,mountDesktopCabinet} from "../js/ccg-c64/artwork/desktop-cabinet.mjs";
const sha="a".repeat(64);
const entry={id:"owner-crt-example",title:"Example",sha256:sha};
const row={entryId:entry.id,slug:"example",sha256:sha,approved:true};
const manifest={version:1,entries:[row]};
test("exact approved id and checksum only",()=>{
  assert.equal(findDesktopCabinet(entry,manifest).url,"/resources/images/emulator-cabinets/example/overlay.webp");
  assert.equal(findDesktopCabinet({...entry,sha256:"b".repeat(64)},manifest),null);
  assert.equal(findDesktopCabinet(entry,{version:1,entries:[{...row,approved:false}]}),null);
  assert.equal(findDesktopCabinet(entry,{version:1,entries:[row,row]}),null);
  assert.equal(findDesktopCabinet(entry,{version:1,entries:[{...row,slug:"../unsafe"}]}),null);
});
test("existing Arena artwork stays excluded",()=>{
  for(const slug of ["dropzone","aztec-challenge","paradroid","crossfire"]){
    const e={...entry,id:"owner-crt-more-"+slug,title:slug};
    assert.equal(findDesktopCabinet(e,{version:1,entries:[{...row,entryId:e.id,slug}]}),null);
  }
});
test("mobile exits before any request",async()=>{
  let calls=0;
  const doc={defaultView:{matchMedia:()=>({matches:false})}};
  const stage={ownerDocument:doc,hasAttribute:()=>false};
  assert.equal(await mountDesktopCabinet({entry,stage,isCurrent:()=>true,fetcher:()=>{calls++;throw Error("unexpected")}}),null);
  assert.equal(calls,0);
});

function fixture(){
  const attrs=new Map(),style=new Map(),links=[],listeners=new Set();
  const media={matches:true,addEventListener:(_,cb)=>listeners.add(cb),removeEventListener:(_,cb)=>listeners.delete(cb)};
  const doc={defaultView:{matchMedia:()=>media,Image:class{async decode(){}}},head:{append:link=>links.push(link)},createElement:()=>{
    const handlers=new Map();
    return {removed:false,addEventListener:(type,fn)=>handlers.set(type,fn),fire:type=>handlers.get(type)?.(),remove(){this.removed=true;}};
  }};
  const stage={ownerDocument:doc,hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),
    setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),
    style:{setProperty:(k,v)=>style.set(k,v),removeProperty:k=>style.delete(k)}};
  return {stage,media,attrs,links,listeners,style};
}
const validResponse=()=>({ok:true,json:async()=>manifest});
test("malformed optional manifests and failed requests leave gameplay intact",async()=>{
  const f=fixture();
  assert.equal(findDesktopCabinet(entry,{version:1,entries:[null,{...row,approved:"yes"}]}),null);
  for(const fetcher of [async()=>{throw Error("network");},async()=>({ok:true,json:async()=>{throw Error("invalid JSON");}})]){
    assert.equal(await mountDesktopCabinet({entry,stage:f.stage,isCurrent:()=>true,fetcher}),null);
    assert.equal(f.listeners.size,0);
    assert.equal(f.attrs.size,0);
  }
});
test("late completion cannot replace a newer mount of the same game",async()=>{
  const f=fixture();
  let release;
  const first=mountDesktopCabinet({entry,stage:f.stage,isCurrent:()=>true,fetcher:()=>new Promise(resolve=>{release=resolve;})});
  const second=await mountDesktopCabinet({entry,stage:f.stage,isCurrent:()=>true,fetcher:async()=>validResponse()});
  f.links[0].fire("load");
  release(validResponse());
  assert.equal(await first,null);
  assert.equal(f.attrs.get("data-ccg-desktop-cabinet"),"example");
  assert.equal(f.links.length,1);
  second.dispose();
  assert.equal(f.attrs.size,0);
  assert.equal(f.listeners.size,0);
});
test("old handle cannot clear a new same-slug cabinet and touch transition cleans up",async()=>{
  const f=fixture();
  const opts={entry,stage:f.stage,isCurrent:()=>true,fetcher:async()=>validResponse()};
  const old=await mountDesktopCabinet(opts);
  f.links[0].fire("load");
  const fresh=await mountDesktopCabinet(opts);
  f.links[1].fire("load");
  old.dispose();
  assert.equal(f.attrs.get("data-ccg-desktop-cabinet"),"example");
  f.media.matches=false;
  for(const listener of [...f.listeners])listener();
  assert.equal(f.attrs.size,0);
  assert.equal(f.style.size,0);
  assert.equal(f.listeners.size,0);
  fresh.dispose();
});
