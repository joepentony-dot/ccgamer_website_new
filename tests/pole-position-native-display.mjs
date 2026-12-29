// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readPolePositionDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="575bd0898ca9432eac48a45554cc79c00c6db83114f5e2ab30d1e9d917ed2e9a";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-pole-position");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="pole-position");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/pole-position/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/pole-position.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);




const mode=process.argv[2]??"play";assert.ok(["play","idle","port2"].includes(mode));
const total=mode==="play"?8500:4500,point=score=>({score,high:null});
const expected=new Map([[250,null],[500,null],[750,null],[1250,null],[1500,point(0)],
  [1750,point(100)],[2250,point(190)],[2500,point(220)],[3000,point(350)],
  [3500,point(470)],[4000,point(490)],[4250,point(590)],[5000,point(680)],
  [5500,point(790)],[6000,point(900)],[6500,point(1000)],[7000,point(1030)],
  [7250,null],[7500,null],[8000,null]]);
let valid=0,positive=0,peak=0,preparation=0,terminal=0,phase2=0,firstPositive=null,previous=null;
const observedDigits=new Set(),changes=[];
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000?
    (i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  m.joyPort1=mode==="play"?p:0xff;m.joyPort2=mode==="port2"?p:0xff;
  assert.equal(m.runFrame(),true,"native frame "+i);
  const score=readPolePositionDisplay(m),ram=m.mem.ram;
  if(ram[0x7f]===128&&ram[0x5c7c]===0x13&&ram[0x59]===0){
    preparation++;assert.equal(score,null,"pre-race HUD "+i);
  }
  if(ram[0x62]===1&&ram[0x5c63]===0x1c&&ram[0x5c64]===0x1c&&ram[0x5c84]===0x1d&&ram[0x5c7c]===0x13){
    terminal++;assert.equal(score,null,"expired timer with retained points "+i);
  }
  if(score!==null){
    valid++;assert.equal(score.high,null);
    if(ram[0x7f]===0xab)phase2++;
    if(score.score>0){positive++;firstPositive??=i;}
    peak=Math.max(peak,score.score);
    if(previous!==null)assert.ok(score.score>=previous,"unexpected score reduction at frame "+i+" "+previous+" -> "+score.score);
    if(previous!==score.score)changes.push([i,score.score]);
    previous=score.score;
    for(let a=0x5c81;a<=0x5c87;a++)if(ram[a]>=28&&ram[a]<=37)observedDigits.add(ram[a]-28);
  }
  if(mode!=="play")assert.equal(score,null,"uncontrolled score "+i);
  if(mode==="play"&&expected.has(i))assert.deepEqual(score,expected.get(i),"native frame "+i);
  if(mode==="play"&&i===1750){
    // Only read-only malformed copies; never mutate native game state.
    for(const [a,v] of [[0x59,0],[0x62,1],[0x7f,128],[0x314,0],[0x5c7c,0],
      [0x5c3a,0],[0x5c63,0],[0x5c85,38],[0x5c86,0],[0x5c87,38]]){
      const copy=ram.slice();copy[a]=v;
      assert.equal(readPolePositionDisplay({mem:{ram:copy,colorRam:m.mem.colorRam},vic2:m.vic2,cia2:m.cia2}),null,"malformed "+a.toString(16));
    }
    const color=m.mem.colorRam.slice();color[0x85]=1;
    assert.equal(readPolePositionDisplay({mem:{ram,colorRam:color},vic2:m.vic2,cia2:m.cia2}),null);
    assert.deepEqual(readPolePositionDisplay(m),point(100));
  }
}
if(mode==="play")assert.ok(valid>4000&&positive>4000&&peak>=1030&&terminal>500&&phase2>2000&&preparation>500&&observedDigits.size===10,
  JSON.stringify({valid,positive,peak,terminal,phase2,preparation,digits:[...observedDigits]}));
if(mode==="idle")assert.equal(valid,0);
if(mode==="port2")assert.ok(preparation>3000&&valid===0);
m.reset();assert.equal(readPolePositionDisplay(m),null);
console.log("Pole Position "+mode+":",JSON.stringify({total,valid,positive,peak,preparation,terminal,phase2,firstPositive,digits:[...observedDigits].sort(),changes}));
