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
