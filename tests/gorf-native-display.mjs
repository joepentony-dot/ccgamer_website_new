// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readGorfDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="c6ed057da40040fb7dbace9924880aaa2c7ceeadd0c6bc2e92f2f43fdc1fdf14";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-gorf");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="gorf");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/gorf/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/gorf.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);



const mode=process.argv[2]??"play";assert.ok(["play","idle","port2"].includes(mode));
const expected=new Map([[250,null],[500,null],[750,{score:0,high:null}],[850,{score:50,high:null}],
  [1000,{score:100,high:null}],[1400,{score:100,high:null}],[2000,{score:150,high:null}],
  [2500,{score:250,high:null}],[3000,null],[3500,null]]);
let valid=0,changes=[],previous;
for(let i=1;i<=6000;i++){
  const active=mode!=="idle";
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000&&i<3400?
    (i%16<8?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  m.joyPort1=mode==="play"?p:0xff;m.joyPort2=mode==="port2"?p:0xff;
  assert.equal(m.runFrame(),true,"frame "+i);
  const points=readGorfDisplay(m);
  if(points!==null)valid++;
  if(points?.score!==previous){changes.push([i,points?.score??null]);previous=points?.score;}
  if(mode==="idle")assert.equal(points,null,"untouched title/demo frame "+i);
  if(mode==="play"&&expected.has(i))assert.deepEqual(points,expected.get(i),"native frame "+i);
  if(mode==="port2"&&points!==null)assert.equal(points.score,0,"unscored actual field "+i);
}
if(mode==="play")assert.ok(valid>1000&&changes.some(c=>c[1]===250),"actual native score transition");
if(mode==="port2")assert.ok(valid>1000,"did not enter an actual game");
m.reset();assert.equal(readGorfDisplay(m),null);
console.log("Gorf "+mode+":",valid,"valid native frames",JSON.stringify(changes));
