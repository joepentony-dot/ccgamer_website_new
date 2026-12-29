// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readWizardOfWorDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="bde1e911b7a41ffe8149c0289fd6a6bb58222267422724bfd03ceefdaef55b60";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-wizard-of-wor");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="wizard-of-wor");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/wizard-of-wor/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/wizard-of-wor.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);

const mode=process.argv[2]??"play";assert.ok(["play","idle","port2"].includes(mode));
const value=score=>({score,high:null});
const expected=new Map([[250,null],[650,null],[850,null],[1100,value(100)],[1400,value(100)],
  [1900,value(100)],[2500,value(100)],[2600,value(200)],[3000,value(300)],[3400,value(300)],[3500,value(300)],[4800,value(300)]]);
let valid=0,changes=[],last;
for(let i=1;i<=5000;i++){
  const active=mode!=="idle";
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000&&i<4000?
    (i%16<8?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  m.joyPort1=mode==="play"?p:0xff;m.joyPort2=mode==="port2"?p:0xff;
  assert.equal(m.runFrame(),true,"frame "+i);
  const points=readWizardOfWorDisplay(m);
  if(points!==null)valid++;
  if(points?.score!==last){changes.push([i,points?.score??null]);last=points?.score;}
  if(mode==="idle")assert.equal(points,null,"untouched title frame "+i);
  if(mode==="play"&&expected.has(i))assert.deepEqual(points,expected.get(i),"native frame "+i);
  if(mode==="port2"&&points!==null)assert.equal(points.score,0,"unscored yellow field "+i);
  if(mode==="port2"&&i>=4800)assert.equal(points,null,"returned to native title "+i);
}
if(mode==="play")assert.ok(valid>2000&&changes.some(c=>c[1]===300),"actual play score transition");
if(mode==="port2")assert.ok(valid>1000,"did not actually enter native maze");
m.reset();assert.equal(readWizardOfWorDisplay(m),null);
console.log("Wizard of Wor "+mode+":",valid,"valid native frames",JSON.stringify(changes));
