// Exact selected native media. Keyboard matrix and joystick inputs only.
// The test never writes game RAM, persists points or calls Arena services.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readQbertDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="aeec62ef660e783252a9ef86b232f15d5019f6196c6d5efb506888f74fad5cf7";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-q-bert");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="q-bert");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/q-bert/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/q-bert.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const machine=new C64Machine();machine.loadROMs(roms);assert.equal(machine.loadCartridge(bytes).hwType,0);
const mode=process.argv[2]??"play";assert.ok(["play","idle","two-player"].includes(mode));
const score=n=>({score:n,high:null});
const expected=new Map([[100,null],[600,null],[1000,score(0)],[1081,score(50)],
  [1117,score(75)],[1397,score(125)],[1500,score(175)],[2000,score(225)],
  [2500,score(225)],[2533,null],[3000,null]]);
let actualTwoPlayer=false;
for(let i=1;i<=4000;i++){
  const key=mode==="two-player"?"Digit2":"Digit1";
  machine.cia1.setKey(...KEY_MAP[key],mode!=="idle"&&i>=400&&i<420);
  const p=mode!=="idle"&&i>=1000&&i%35<8?(i%420<140?0xf7:i%420<280?0xfd:0xfb):0xff;
  machine.joyPort1=p;machine.joyPort2=0xff;
  assert.equal(machine.runFrame(),true,"frame "+i);
  const value=readQbertDisplay(machine);
  if(mode!=="play")assert.equal(value,null,"unsupported state "+i);
  if(mode==="two-player"&&machine.mem.ram[0x25]===1&&machine.vic2.regs[24]===120)actualTwoPlayer=true;
  if(mode==="play"&&expected.has(i))assert.deepEqual(value,expected.get(i),"frame "+i);
}
if(mode==="two-player")assert.ok(actualTwoPlayer,"native two-player game never entered");
machine.reset();assert.equal(readQbertDisplay(machine),null);
console.log("Q-Bert "+mode+": native inputs and reset passed.");
