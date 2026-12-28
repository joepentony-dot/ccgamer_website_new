import test from "node:test";
import assert from "node:assert/strict";
import {createHash,webcrypto} from "node:crypto";
import {findDesktopCabinet,findTurricanCabinet,mountDesktopCabinet,mountTurricanCabinet,unmountDesktopCabinet} from "../js/ccg-c64/artwork/desktop-cabinet.mjs";
const bytes=new Uint8Array([1,2,3]);
const artwork=new Uint8Array([4,5,6]);
const hash=b=>createHash("sha256").update(b).digest("hex");
const sha=hash(bytes);
const entry={id:"owner-crt-example",title:"Example",sha256:sha,format:"crt",approved:true};
const row={entryId:entry.id,slug:"example",sha256:sha,mediaFormat:"crt",approved:true,
  artworkSHA256:hash(artwork),artworkBytes:artwork.length};
const manifest={version:1,entries:[row]};
test("exact approved media id, format, and both checksums only",()=>{
  assert.equal(findDesktopCabinet(entry,manifest).url,"/resources/images/emulator-cabinets/example/overlay.webp");
  for(const e of [{...entry,sha256:"b".repeat(64)},{...entry,approved:false},{...entry,format:"prg"}])
    assert.equal(findDesktopCabinet(e,manifest),null);
  for(const r of [{...row,approved:false},{...row,slug:"../unsafe"},{...row,artworkSHA256:""},{...row,artworkBytes:1048577}])
    assert.equal(findDesktopCabinet(entry,{version:1,entries:[r]}),null);
  assert.equal(findDesktopCabinet(entry,{version:1,entries:[row,row]}),null);
});
test("existing Arena artwork stays excluded even with misleading titles/slugs",()=>{
  for(const id of ["blast-0448","owner-crt-more-crossfiresierraonline-0c60e852f438","owner-crt-more-dropzone",
    "owner-crt-more-aztec-challenge","owner-crt-more-paradroid"]){
    const e={...entry,id};
    assert.equal(findDesktopCabinet(e,{version:1,entries:[{...row,entryId:id}]}),null);
  }
  for(const slug of ["dropzone","aztec-challenge","paradroid","crossfire"]){
    const e={...entry,title:slug};
    assert.equal(findDesktopCabinet(e,manifest),null);
    assert.equal(findDesktopCabinet(entry,{version:1,entries:[{...row,slug}]}),null);
  }
});
test("shared compilation remains runtime-blocked even with only one approved row",async()=>{
  const e={...entry,id:"turrican-trilogy",title:"Turrican Trilogy"};
  const r={...row,entryId:e.id,slug:"turrican"};
  assert.equal(findDesktopCabinet(e,{version:1,entries:[r]}),null);
  let requests=0;
  const stage={ownerDocument:{defaultView:{matchMedia:()=>({matches:true})}},hasAttribute:()=>false};
  assert.equal(await mountDesktopCabinet({entry:e,bytes,stage,isCurrent:()=>true,fetcher:()=>{requests++;}}),null);
  assert.equal(requests,0);
});
test("compilation lookup requires both distinct exact slots and runtime approval",()=>{
  const e={...entry,id:"turrican-trilogy",title:"Turrican Trilogy",
    sha256:"b5f78050c95a74ca03c4727ecfffa772a21e35568139fe166cc247aae74c1636"};
  const a={...row,entryId:e.id,sha256:e.sha256,slug:"turrican",compilationSlot:1,runtimeApproved:true};
  const b={...a,slug:"turrican-2-the-final-fight",compilationSlot:2};
  assert.match(findTurricanCabinet(e,{version:1,entries:[a,b]},1).url,/turrican\/overlay.webp$/);
  assert.match(findTurricanCabinet(e,{version:1,entries:[a,b]},2).url,/turrican-2-the-final-fight\/overlay.webp$/);
  for(const rows of [[a],[a,a],[a,{...b,runtimeApproved:false}],[a,{...b,slug:"turrican"}],[a,b,{...b}],[a,{...b,sha256:"a".repeat(64)}]])
    assert.equal(findTurricanCabinet(e,{version:1,entries:rows},1),null);
  assert.equal(findTurricanCabinet(e,{version:1,entries:[a,b]},3),null);
  assert.equal(findDesktopCabinet(e,{version:1,entries:[a,b]}),null);
});
test("mobile exits before any request",async()=>{
  let calls=0;
  const doc={defaultView:{matchMedia:()=>({matches:false})}};
  const stage={ownerDocument:doc,hasAttribute:()=>false};
  assert.equal(await mountDesktopCabinet({entry,bytes,stage,isCurrent:()=>true,fetcher:()=>{calls++;throw Error("unexpected")}}),null);
  assert.equal(calls,0);
});
function fixture(){
  const attrs=new Map(),style=new Map(),links=[],listeners=new Set(),objects=new Set(),revoked=[],calls=[];
  let sequence=0;
  const media={matches:true,addEventListener:(_,cb)=>listeners.add(cb),removeEventListener:(_,cb)=>listeners.delete(cb)};
  const doc={defaultView:{matchMedia:()=>media,crypto:webcrypto,Blob,
    URL:{createObjectURL(){const url="blob:fixture-"+(++sequence);objects.add(url);return url;},
      revokeObjectURL(url){objects.delete(url);revoked.push(url);}},
    Image:class{naturalWidth=1600;naturalHeight=900;async decode(){} }},
    head:{append:link=>links.push(link)},createElement:()=>{
    const handlers=new Map();
    return {removed:false,addEventListener:(type,fn)=>handlers.set(type,fn),fire:type=>handlers.get(type)?.(),remove(){this.removed=true;}};
  }};
  const stage={ownerDocument:doc,hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),
    setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),
    style:{setProperty:(k,v)=>style.set(k,v),removeProperty:k=>style.delete(k)}};
  const fetcher=async(url,options)=>{calls.push({url,options});return validResponse(url);};
  return {stage,media,attrs,links,listeners,style,objects,revoked,fetcher,calls};
}
const validResponse=url=>url.endsWith(".json")?{ok:true,json:async()=>manifest}:
  {ok:true,arrayBuffer:async()=>artwork.buffer.slice(0)};
const opts=f=>({entry,bytes,stage:f.stage,isCurrent:()=>true,fetcher:f.fetcher});
test("malformed optional manifests and failed requests leave gameplay intact",async()=>{
  const f=fixture();
  assert.equal(findDesktopCabinet(entry,{version:1,entries:[null,{...row,approved:"yes"}]}),null);
  for(const fetcher of [async()=>{throw Error("network");},async()=>({ok:true,json:async()=>{throw Error("invalid JSON");}})]){
    assert.equal(await mountDesktopCabinet({...opts(f),fetcher}),null);
    assert.equal(f.listeners.size,0);
    assert.equal(f.attrs.size,0);
  }
});
test("changed media rejects before art fetch; altered art rejects before decode",async()=>{
  const f=fixture();
  assert.equal(await mountDesktopCabinet({...opts(f),bytes:new Uint8Array([1,2,4])}),null);
  assert.equal(f.calls.length,1);
  assert.equal(await mountDesktopCabinet({...opts(f),fetcher:async url=>url.endsWith(".json")?
    validResponse(url):{ok:true,arrayBuffer:async()=>new Uint8Array([4,5,7]).buffer}}),null);
  assert.equal(f.links.length,0);
  assert.equal(f.objects.size,0);
});
test("late completion cannot replace a newer mount of the same game",async()=>{
  const f=fixture();
  let release;
  const first=mountDesktopCabinet({...opts(f),fetcher:()=>new Promise(resolve=>{release=resolve;})});
  const second=await mountDesktopCabinet(opts(f));
  f.links[0].fire("load");
  release(validResponse("/manifest.json"));
  assert.equal(await first,null);
  assert.equal(f.attrs.get("data-ccg-desktop-cabinet"),"example");
  assert.equal(f.links.length,1);
  assert.equal(f.style.get("--ccg-desktop-cabinet-art"),'url("blob:fixture-1")');
  second.dispose();
  assert.equal(f.attrs.size,0);
  assert.equal(f.listeners.size,0);
  assert.equal(f.objects.size,0);
});
test("old handle cannot clear a new same-slug cabinet and touch transition cleans up",async()=>{
  const f=fixture();
  const old=await mountDesktopCabinet(opts(f));
  f.links[0].fire("load");
  const fresh=await mountDesktopCabinet(opts(f));
  f.links[1].fire("load");
  old.dispose();
  assert.equal(f.attrs.get("data-ccg-desktop-cabinet"),"example");
  f.media.matches=false;
  for(const listener of [...f.listeners])listener();
  assert.equal(f.attrs.size,0);
  assert.equal(f.style.size,0);
  assert.equal(f.listeners.size,0);
  assert.equal(f.objects.size,0);
  assert.equal(f.revoked.length,2);
  fresh.dispose();
});
test("unmount immediately aborts a pending request and stale result never loads CSS",async()=>{
  const f=fixture();
  let release,signal;
  const pending=mountDesktopCabinet({...opts(f),fetcher:(_,o)=>{signal=o.signal;return new Promise(resolve=>release=resolve);}});
  unmountDesktopCabinet(f.stage);
  assert.equal(signal.aborted,true);
  release(validResponse("/manifest.json"));
  assert.equal(await pending,null);
  assert.equal(f.links.length,0);
  assert.equal(f.listeners.size,0);
});
test("wrong image geometry never mounts",async()=>{
  const f=fixture();
  f.stage.ownerDocument.defaultView.Image=class{naturalWidth=1280;naturalHeight=720;async decode(){}};
  assert.equal(await mountDesktopCabinet(opts(f)),null);
  assert.equal(f.objects.size,0);
  assert.equal(f.links.length,0);
});
test("the protected Arena stage never fetches any artwork",async()=>{
  const f=fixture();
  f.attrs.set("data-ccg-arena-frame","true");
  assert.equal(await mountDesktopCabinet(opts(f)),null);
  assert.equal(f.calls.length,0);
});
