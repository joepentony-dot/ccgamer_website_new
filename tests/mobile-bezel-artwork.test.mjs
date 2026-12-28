import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash,webcrypto} from "node:crypto";
import {findDesktopCabinet,findTurricanCabinet} from "../js/ccg-c64/artwork/desktop-cabinet.mjs";
import {loadMobileBezelArtwork} from "../js/ccg-c64/artwork/mobile-bezel-artwork.mjs";

const manifest=JSON.parse(readFileSync("emulator/c64/desktop-cabinets.json"));
const media=new Uint8Array([12,34,56]);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const entryFor=row=>({id:row.entryId,format:row.mediaFormat,sha256:row.sha256,approved:true});
test("all 448 approved cabinet identities resolve, FaceOff and the compilation menu stay out",()=>{
  const slugs=new Set();
  for(const row of manifest.entries){
    const entry=entryFor(row);
    assert.notEqual(entry.id,"blast-0448");
    const result=row.compilationSlot?findTurricanCabinet(entry,manifest,row.compilationSlot):findDesktopCabinet(entry,manifest);
    assert.equal(result?.slug,row.slug);
    if(row.compilationSlot)assert.equal(findDesktopCabinet(entry,manifest),null);
    slugs.add(result.slug);
    if(process.env.CCG_VERIFY_CABINET_FILES==="1"){
      const bytes=readFileSync("."+result.url);
      assert.equal(bytes.length,result.artworkBytes);
      assert.equal(sha(bytes),result.artworkSHA256);
    }
  }
  assert.equal(slugs.size,448);
  assert.equal(slugs.has("face-off"),false);
});

function fixture(){
  const row={...manifest.entries.find(x=>x.slug==="1942"),sha256:sha(media)};
  const art=readFileSync("resources/images/emulator-cabinets/1942/overlay.webp");
  const revoked=[],requests=[];
  const win={crypto:webcrypto,Blob,URL:{createObjectURL:()=>"blob:verified",revokeObjectURL:u=>revoked.push(u)},
    Image:class{naturalWidth=1600;naturalHeight=900;async decode(){}}};
  const options={entry:entryFor(row),bytes:media,win,isCurrent:()=>true,fetcher:async url=>{
    requests.push(url);
    return {ok:true,json:async()=>({version:1,entries:[row]}),arrayBuffer:async()=>Uint8Array.from(art).buffer};
  }};
  return {options,art,revoked,requests};
}
test("one WebP serves both strips and its blob is retired exactly once",async()=>{
  const f=fixture(),result=await loadMobileBezelArtwork(f.options);
  assert.equal(result.slug,"1942");
  assert.equal(f.requests.length,2);
  result.dispose();result.dispose();
  assert.deepEqual(f.revoked,["blob:verified"]);
});
test("mismatched game, changed pixels and a late decode cannot gain a panel",async()=>{
  const f=fixture();
  assert.equal(await loadMobileBezelArtwork({...f.options,bytes:new Uint8Array(1)}),null);
  assert.deepEqual(f.requests,[]);
  f.art[3]^=1;
  assert.equal(await loadMobileBezelArtwork(f.options),null);
  const late=fixture();
  late.options.win.Image=class{async decode(){late.options.win.closed=true;}};
  late.options.isCurrent=()=>!late.options.win.closed;
  assert.equal(await loadMobileBezelArtwork(late.options),null);
  assert.deepEqual(late.revoked,["blob:verified"]);
});
