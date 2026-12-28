// Real original CRT, actual core and key/joystick inputs, plus the actual
// observer/adapter with an in-memory DOM transport. No production manifest.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash, webcrypto } from "node:crypto";
import { C64Machine } from "../js/ccg-c64/core/machine.js";
import { KEY_MAP } from "../js/ccg-c64/core/cia.js";
import { identifyTurricanSelection, TURRICAN_SHA } from "../js/ccg-c64/artwork/turrican-selection.mjs";
import { mountTurricanCabinet, unmountDesktopCabinet } from "../js/ccg-c64/artwork/desktop-cabinet.mjs";

const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const root=new URL("../emulator/c64/",import.meta.url);
const crt=new Uint8Array(readFileSync(new URL("media/turrican-trilogy.crt",root)));
assert.equal(sha(crt),TURRICAN_SHA);
const roms=Object.fromEntries(Object.entries({
  kernal:"kernal-901227-03.bin",basic:"basic-901226-01.bin",charRom:"chargen-901225-01.bin"
}).map(([key,file])=>[key,new Uint8Array(readFileSync(new URL("firmware/"+file,root)))]));
const entry={id:"turrican-trilogy",title:"Turrican Trilogy",format:"crt",approved:true,sha256:TURRICAN_SHA};
const images={1:new Uint8Array([1,2,3]),2:new Uint8Array([4,5,6])};
const slugs={1:"turrican",2:"turrican-2-the-final-fight"};
const manifest={version:1,entries:[1,2].map(slot=>({entryId:entry.id,slug:slugs[slot],
  compilationSlot:slot,runtimeApproved:true,approved:true,mediaFormat:"crt",sha256:TURRICAN_SHA,
  artworkSHA256:sha(images[slot]),artworkBytes:images[slot].length}))};
const attrs=new Map(),style=new Map(),requests=[],objects=new Set();
const media={matches:true,addEventListener(){},removeEventListener(){}};
let timer=null,sequence=0,live=true;
const doc={defaultView:{crypto:webcrypto,matchMedia:()=>media,
  setTimeout(fn){timer=fn;return 1;},clearTimeout(){timer=null;},
  Blob,URL:{createObjectURL(){const u="blob:test-"+(++sequence);objects.add(u);return u;},
    revokeObjectURL(u){objects.delete(u);}},Image:class{naturalWidth=1600;naturalHeight=900;async decode(){} }},
  head:{append(link){queueMicrotask(()=>link.handlers.load());}},
  createElement:()=>({handlers:{},addEventListener(name,fn){this.handlers[name]=fn;},remove(){}})
};
const stage={ownerDocument:doc,hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),
  setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),
  style:{setProperty:(k,v)=>style.set(k,v),removeProperty:k=>style.delete(k)}};
async function fetcher(url){
  requests.push(url);
  if(url.endsWith(".json"))return {ok:true,json:async()=>manifest};
  const slot=[1,2].find(s=>url.endsWith("/"+slugs[s]+"/overlay.webp"));
  assert.ok(slot,"no unrelated artwork fetch");
  return {ok:true,arrayBuffer:async()=>images[slot].buffer};
}
function run(m,n){for(let i=0;i<n;i++)assert.ok(m.runFrame());}
function key(m,k,n=5){m.cia1.setKey(...KEY_MAP[k],true);run(m,n);m.cia1.setKey(...KEY_MAP[k],false);}
function joy(m,port,mask,duration,after){m["joyPort"+port]=mask;run(m,duration);m["joyPort"+port]=255;run(m,after);}
async function waitUntil(predicate){
  // WebCrypto runs on a worker. A tight setImmediate loop can finish all
  // 400 turns before its first result. Yield a timer tick on each attempt
  // without advancing the emulator or invoking the controlled sample timer.
  for(let i=0;i<400;i++){
    if(predicate())return;
    await new Promise(resolve=>setTimeout(resolve,1));
  }
  assert.ok(predicate(),"asynchronous cabinet operation did not complete");
}
async function sample(expected){
  await waitUntil(()=>timer!==null);
  const fn=timer;timer=null;await fn();
  if(expected===null)assert.equal(attrs.get("data-ccg-desktop-cabinet"),undefined);
  else await waitUntil(()=>attrs.get("data-ccg-desktop-cabinet")===slugs[expected]);
}
let m=new C64Machine();m.loadROMs(roms);m.loadCartridge(crt);run(m,240);
assert.equal(await identifyTurricanSelection(m,sha),"menu");
const handle=await mountTurricanCabinet({entry,bytes:crt,machine:m,stage,isCurrent:()=>live,fetcher});
assert.ok(handle);
await waitUntil(()=>timer!==null);
assert.equal(requests.length,0,"menu must not request artwork");
key(m,"Digit1");
await sample(null);
run(m,1495); // the original lengthy blank SID sample must finish naturally
assert.equal(await identifyTurricanSelection(m,sha),1,"Turrican I trainer");
await sample(1);
key(m,"F7");run(m,130);await sample(1); // title picture
key(m,"Space");run(m,120);await sample(1);
joy(m,1,0xef,12,220);joy(m,1,0xf7,90,10);
joy(m,2,0xef,12,220);joy(m,2,0xf7,90,10);
run(m,600);await sample(1);
assert.equal(m.mem.cartridge.bank,16);
const one=sha(m.vic2.frameBuffer);
joy(m,2,0xf7,60,20);
assert.notEqual(sha(m.vic2.frameBuffer),one,"Turrican I level responds to play");
await sample(1);
assert.equal(requests.filter(u=>u.endsWith("/turrican/overlay.webp")).length,1);
console.log("Turrican I: trainer, title and actual level 1, one correctly selected cabinet.");

// Re-enter the original menu after reset; the old art must be removed before
// the next title. The application separately tears down/re-arms on reset.
m.reset();run(m,240);
assert.equal(await identifyTurricanSelection(m,sha),"menu");
await sample(null);
assert.equal(objects.size,0);
key(m,"Digit2");await sample(null);run(m,595);
assert.equal(await identifyTurricanSelection(m,sha),2,"Turrican II trainer");
await sample(2);
for(let i=0;i<6;i++){key(m,"ArrowDown");run(m,5);}
key(m,"Enter");run(m,100);key(m,"Space");run(m,100);
joy(m,1,0xef,12,220);joy(m,1,0xf7,90,10);
joy(m,2,0xef,12,220);joy(m,2,0xf7,90,10);
run(m,1300);
joy(m,2,0xf7,60,20);joy(m,2,0xef,20,60);
await sample(2);
key(m,"Space");run(m,500);joy(m,2,0xef,50,800);
assert.equal(m.mem.cartridge.bank,24);
const two=sha(m.vic2.frameBuffer);
joy(m,2,0xf7,100,20);assert.notEqual(sha(m.vic2.frameBuffer),two,"Turrican II level responds to play");
await sample(2);
assert.equal(requests.filter(u=>u.endsWith("/turrican-2-the-final-fight/overlay.webp")).length,1);
console.log("Turrican II: trainer, title and actual level 1, automatic switch to second cabinet.");
m.reset();run(m,240);await sample(null);
key(m,"Digit3");run(m,445);
assert.equal(await identifyTurricanSelection(m,sha),3);await sample(null);
assert.equal(requests.length,4,"third title must not fetch any art");
live=false;await sample(null);assert.equal(timer,null);assert.equal(objects.size,0);
unmountDesktopCabinet(stage);
console.log("Menu/reset, loading, third selection and disposal qualified; no wrong artwork or duplicate requests.");
