// Exact selected native media. Keyboard matrix and joystick inputs only.
// The test never writes game RAM, persists points or calls Arena services.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readPitfallDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="c1e7b85ae1079acaaa572e7f16a2d5ac33ded6c8761cd4532bf310b8cb378ed5";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-pitfall");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="pitfall");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,8272);
assert.equal(load("resources/images/emulator-cabinets/pitfall/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/pitfall.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const machine=new C64Machine();machine.loadROMs(roms);assert.equal(machine.loadCartridge(bytes).hwType,0);
const mode=process.argv[2]??"play";assert.ok(["play","idle","wrong-port"].includes(mode));
const port=mode==="idle"?0:mode==="wrong-port"?2:1;
const score=n=>({score:n,high:null});
const expected=new Map([[100,null],[750,null],[900,null],[1000,score(2000)],[1200,score(1900)],[1500,score(1900)],[2200,score(1900)]]);
for(let i=1;i<=3000;i++){
  machine.cia1.setKey(...KEY_MAP.F1,port!==0&&i>=350&&i<360);
  machine.cia1.setKey(...KEY_MAP.Space,port!==0&&i>=500&&i<510);
  let p=0xff;
  if(port!==0&&(i>=650&&i<680||i>=780&&i<810))p=0xef;
  if(port!==0&&i>=900)p=(i%22<11?0xef:0xff)&0xf7;
  machine.joyPort1=port===1?p:0xff;machine.joyPort2=port===2?p:0xff;
  assert.equal(machine.runFrame(),true,"frame "+i);
  const value=readPitfallDisplay(machine);
  if(port!==1)assert.equal(value,null,"attract frame "+i);
  if(mode==="play"&&expected.has(i))assert.deepEqual(value,expected.get(i),"frame "+i);
}
machine.reset();assert.equal(readPitfallDisplay(machine),null);
console.log("Pitfall "+mode+": native inputs and reset passed.");
