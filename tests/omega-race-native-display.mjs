// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readOmegaRaceDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="4affc7f58df912e7294b53a37c20ea46c4730e5a581cd3c38cb3b1241d67602a";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-omega-race");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="omega-race");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,8272);
assert.equal(load("resources/images/emulator-cabinets/omega-race/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/omega-race.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);
const mode=process.argv[2]??"play";assert.ok(["play","idle"].includes(mode));
const value=(score,high=0)=>({score,high});
const expected=new Map([[250,null],[400,value(0)],[1100,value(0)],[1400,value(350)],
  [1900,value(1350)],[2500,value(2350)],[2905,value(3850)],[3750,value(4850)],
  [3800,value(4850)],[3850,value(4850,4850)],[4200,null],[4800,null],[5600,null],[6250,value(0,4850)]]);
let hiddenAttract=0;
for(let i=1;i<=6500;i++){
  const active=mode==="play";
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000&&i<3500?
    (i%16<8?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  for(const [key,from,to] of [["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  m.cia1.setKey(...KEY_MAP.F1,active&&(i>=350&&i<365||i>=6100&&i<6115));
  m.joyPort1=p;m.joyPort2=0xff;
  assert.equal(m.runFrame(),true,"frame "+i);
  const points=readOmegaRaceDisplay(m);
  if(!active){assert.equal(points,null,"attract frame "+i);if(m.mem.ram[0x400+10*40+15]===0x1d)hiddenAttract++;}
  if(active&&expected.has(i))assert.deepEqual(points,expected.get(i),"native frame "+i);
  if(active&&i>=4200&&i<6100)assert.equal(points,null,"return to attract "+i);
}
if(mode==="idle")assert.ok(hiddenAttract>1000,"did not actually reach native attract score board");
m.reset();assert.equal(readOmegaRaceDisplay(m),null);
console.log("Omega Race "+mode+": exact native run passed.");
