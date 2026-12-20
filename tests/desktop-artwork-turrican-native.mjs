// Candidate qualification against the original repository CRT, not synthetic RAM.
// This confirms the compilation's selected program, not gameplay or live mounting.
// The three signatures are hashes of small disjoint RAM windows, not artwork or
// executable bytes. No writes other than ordinary emulated key input.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { C64Machine } from "../js/ccg-c64/core/machine.js";
import { KEY_MAP } from "../js/ccg-c64/core/cia.js";

const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const root = new URL("../emulator/c64/", import.meta.url);
const crt = new Uint8Array(readFileSync(new URL("media/turrican-trilogy.crt", root)));
assert.equal(sha(crt),"b5f78050c95a74ca03c4727ecfffa772a21e35568139fe166cc247aae74c1636");
const roms = Object.fromEntries(Object.entries({
  kernal:"kernal-901227-03.bin", basic:"basic-901226-01.bin", charRom:"chargen-901225-01.bin"
}).map(([key,file])=>[key,new Uint8Array(readFileSync(new URL("firmware/"+file,root)))]));
const slots=[
  {slot:1,bank:55,windows:[[0x900,"f2bd2bf694d3051fdbe6d255c0e4768ef1be7802b824092bbb75960e3de2a0c4"],[0x9100,"630b36ff635cbd490508a708048804173b70111d656715030d1ce449bf1877a6"]]},
  {slot:2,bank:52,windows:[[0x8300,"0b4133cc8f5c1e2865a8366f75d3994495c75a9abe0666b9b5f23198a360d39a"],[0x9400,"92e535947e98fb4694dc73d29479fcdb29f012ebac7aed95a7826a41b6c827ea"]]},
  {slot:3,bank:18,windows:[[0x900,"9b946a998711c1a1fc21a09b58aabe55521bb6189d7a434e09a1c0279b16dc00"],[0x1200,"dc76e90874bb89d2d3180d05c03c628ec132e1f16c08181b4707b633786ba887"]]}
];
function detect(machine){
  const c=machine.mem.cartridge;
  if(c?.mode!=="none" || c.control!==4) return null;
  const matches=slots.filter(s=>s.bank===c.bank &&
    s.windows.every(([address,hash])=>sha(machine.mem.ram.subarray(address,address+16))===hash));
  return matches.length===1?matches[0].slot:null;
}
function run(machine,n){for(let i=0;i<n;i++)assert.ok(machine.runFrame());}
for(const slot of slots){
  const m=new C64Machine();
  m.loadROMs(roms);
  m.loadCartridge(crt);
  run(m,240);
  assert.equal(m.mem.cartridge.bank,2,"compilation menu");
  assert.equal(detect(m),null,"menu must not be identified");
  const key=KEY_MAP["Digit"+slot.slot];
  m.cia1.setKey(...key,true);
  run(m,5);
  m.cia1.setKey(...key,false);
  assert.equal(detect(m),null,"loading must not be identified");
  run(m,445);
  assert.equal(detect(m),slot.slot,"actual selected program");
  run(m,150);
  assert.equal(detect(m),slot.slot,"stable selected-program fingerprint");
  console.log("native compilation selection",slot.slot,"bank",m.mem.cartridge.bank,"display",m.vic2.regs[17].toString(16),"PC",m.cpu.pc.toString(16));
}
console.log("All three selections distinguished; no gameplay qualification or runtime approval implied.");
