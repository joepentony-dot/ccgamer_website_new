import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const app=fs.readFileSync(new URL("../js/ccg-c64/app.js",import.meta.url),"utf8");
const code=app.slice(app.indexOf("let desktopArtworkGeneration = 0;"),app.indexOf("// Game-specific Arena registration"));
assert.ok(code.includes("async function mountSelectedDesktopArtwork"));
const importExpression='import("./artwork/desktop-cabinet.mjs?ccg_rev=20261220_desktop_artwork_v3")';
assert.equal(code.split(importExpression).length,2);
const source=code.replace(importExpression,"loadModule()");
function fixture({enabled=true,desktop=true,entryId="owner-crt-example"}={}){
  const entry={id:entryId,title:"Example",approved:true};
  const bytes=new Uint8Array([1,2,3]), stage={}, machine={};
  const window={CCG_DESKTOP_CABINETS_ENABLED:enabled,matchMedia:()=>({matches:desktop})};
  let imports=0,mounts=0,unmounts=0,disposals=0,guard=null;
  let moduleResolve,mountResolve,delayImport=false,delayMount=false;
  const module={
    unmountDesktopCabinet(s){assert.equal(s,stage);unmounts++;},
    async mountDesktopCabinet(args){
      assert.equal(args.stage,stage);assert.equal(args.bytes,bytes);assert.equal(args.entry,entry);
      guard=args.isCurrent;mounts++;
      const handle={dispose(){disposals++;}};
      return delayMount?await new Promise(resolve=>{mountResolve=()=>resolve(handle);}):handle;
    }
  };
  module.mountTurricanCabinet=async args=>{assert.equal(args.machine,machine);return module.mountDesktopCabinet(args);};
  const loadModule=()=>{imports++;return delayImport?new Promise(resolve=>{moduleResolve=()=>resolve(module);}):Promise.resolve(module);};
  // Execute the actual app-owned lifecycle, substituting only its lazy
  // import with an observable fixture. Native adapter tests exercise networking.
  const create=new Function("window","screenStage","machine","entry","loadModule",`
    let running=true,activeLibraryEntryId=entry.id,currentSessionGame={gameKey:"library:"+entry.id};
    ${source}
    return {mount:mountSelectedDesktopArtwork,clear:clearDesktopArtwork,
      switchGame(){activeLibraryEntryId="different";currentSessionGame={gameKey:"library:different"};},
      replaceMachine(){machine={};},stop(){running=false;}};
  `);
  const lifecycle=create(window,stage,machine,entry,loadModule);
  return {entry,bytes,window,lifecycle,counts:()=>({imports,mounts,unmounts,disposals}),
    guard:()=>guard?.(),pauseImport(){delayImport=true;},releaseImport:()=>moduleResolve(),
    pauseMount(){delayMount=true;},releaseMount:()=>mountResolve()};
}
test("default-off, mobile and protected Arena entries never import",async()=>{
  for(const f of [fixture({enabled:false}),fixture({desktop:false})]){
    await f.lifecycle.mount(f.entry,f.bytes);
    assert.equal(f.counts().imports,0);
  }
  const f=fixture();
  for(const id of ["blast-0448","owner-crt-more-crossfiresierraonline-0c60e852f438","owner-crt-more-dropzone","owner-crt-more-aztec-challenge","owner-crt-more-paradroid"])
    await f.lifecycle.mount({...f.entry,id},f.bytes);
  assert.equal(f.counts().imports,0);
});
test("exact compilation uses only the dedicated machine-bound observer on desktop",async()=>{
  const f=fixture({entryId:"turrican-trilogy"});
  await f.lifecycle.mount(f.entry,f.bytes);
  assert.equal(f.counts().mounts,1);
  assert.equal(f.guard(),true);
  f.lifecycle.clear();assert.equal(f.guard(),false);
  const mobile=fixture({entryId:"turrican-trilogy",desktop:false});
  await mobile.lifecycle.mount(mobile.entry,mobile.bytes);
  assert.equal(mobile.counts().imports,0);
});
test("actual app guard requires same current verified session and machine",async()=>{
  const f=fixture();
  await f.lifecycle.mount(f.entry,f.bytes);
  assert.equal(f.counts().mounts,1);assert.equal(f.guard(),true);
  f.lifecycle.replaceMachine();
  assert.equal(f.guard(),false);
  f.lifecycle.clear();
  assert.equal(f.counts().unmounts,1);
});
test("clearing during module import prevents stale cabinet mount",async()=>{
  const f=fixture();f.pauseImport();
  const pending=f.lifecycle.mount(f.entry,f.bytes);
  f.lifecycle.clear();f.releaseImport();await pending;
  assert.equal(f.counts().mounts,0);
});
test("switching games during adapter mount disposes late result",async()=>{
  const f=fixture();f.pauseMount();
  const pending=f.lifecycle.mount(f.entry,f.bytes);
  await Promise.resolve();await Promise.resolve();
  f.lifecycle.switchGame();f.lifecycle.clear();
  f.releaseMount();await pending;
  assert.equal(f.counts().disposals,1);
  assert.equal(f.guard(),false);
});
test("the shared app calls artwork only after successful library loads and clears on media ownership changes",()=>{
  assert.match(app,/else if \(queued && typeof mountSelectedDesktopArtwork === "function"\) \{\s*void mountSelectedDesktopArtwork\(entry, bytes\)/);
  assert.match(app,/media.gameKey === "library:" \+ activeLibraryEntryId\) \{\s*const entry = onlineLibraryEntries.find/);
  for(const anchor of ["function powerOff()","function resetMachine()","async function queueMedia(","async function loadGameVaultSlot()",
    'window.addEventListener("pagehide"', "machine.ejectCartridge();", "swapMountedDisk({ name: file.name"]){
    const i=app.indexOf(anchor);
    assert.ok(i>=0,anchor);
    assert.match(app.slice(i,i+500),/clearDesktopArtwork\(\)/,anchor);
  }
});
