// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readTapperDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="d1bc6c1b9e0b2cd981c84922d375fc0107d4616465c1ee5829dd6ecc8804cf89";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-tapper");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="tapper");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/tapper/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/tapper.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);



const mode=process.argv[2]??"play";assert.ok(["play","idle","port1"].includes(mode));
const point=score=>({score,high:null});
const expected=new Map([[250,null],[500,null],[750,point(0)],[950,point(50)],
  [1000,point(50)],[1250,point(50)],[1500,point(50)],[1750,null],
  [2000,point(100)],[2500,point(150)],[3000,point(200)],[3500,null],[4000,point(50)]]);
let valid=0,scoredDemo=0,changes=[],previous;
for(let i=1;i<=4000;i++){
  const active=mode!=="idle";
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000?
    (i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  m.joyPort2=mode==="play"?p:0xff;m.joyPort1=mode==="port1"?p:0xff;
  assert.equal(m.runFrame(),true,"frame "+i);
  const points=readTapperDisplay(m);
  if(points!==null)valid++;
  if(points?.score!==previous){changes.push([i,points?.score??null]);previous=points?.score;}
  if(mode==="idle"){
    assert.equal(points,null,"untouched title/demo frame "+i);
    // The demonstration truly scores: a nonzero decimal mirror in its
    // native gameplay video mode is evidence for the negative control.
    const digits=m.mem.ram.slice(0x801,0x808);
    if(m.cia2.vicBank===0x4000&&m.vic2.regs[24]===18&&digits.every(d=>d<=9)&&digits.some(d=>d>0))scoredDemo++;
  }
  if(mode==="play"&&expected.has(i))assert.deepEqual(points,expected.get(i),"native frame "+i);
  if(mode==="port1"&&points!==null)assert.equal(points.score,0,"unscored native player field "+i);
}
if(mode==="play")assert.ok(valid>1000&&changes.some(c=>c[1]===250),"actual native score transition");
if(mode==="idle")assert.ok(scoredDemo>100,"native demonstration reached scored gameplay");
if(mode==="port1")assert.ok(valid>1000,"did not enter a genuine unscored game");
m.reset();assert.equal(readTapperDisplay(m),null);
console.log("Tapper "+mode+":",valid,"valid native frames;",scoredDemo,"scored demo frames",JSON.stringify(changes));
