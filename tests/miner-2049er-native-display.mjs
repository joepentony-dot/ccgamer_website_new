// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readMiner2049erDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="675939894152a172e1767cfba583900b2bc9ee866e97704a00edc3e8a4cbb3af";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-miner-2049er");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="miner-2049er");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/miner-2049er/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/miner-2049er.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);



const mode=process.argv[2]??"play";assert.ok(["play","idle","port2"].includes(mode));
const total=4300,point=score=>({score,high:null});
const expected=new Map([[250,null],[500,null],[750,null],[950,point(0)],[1000,point(0)],
  [1250,point(15)],[1500,null],[1750,point(25)],[2000,null],[2500,point(65)],
  [3000,point(105)],[3500,point(0)],[4000,null]]);
let valid=0,positive=0,demo=0,demoPositive=0,peak=0,terminal=0;
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000?
    (i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  m.joyPort1=mode==="play"?p:0xff;m.joyPort2=mode==="port2"?p:0xff;
  assert.equal(m.runFrame(),true,"native frame "+i);
  const score=readMiner2049erDisplay(m),ram=m.mem.ram;
  if(score!==null){valid++;if(score.score>0)positive++;peak=Math.max(peak,score.score);}
  if(ram[0xa2]===255&&m.vic2.regs[17]===27&&m.vic2.regs[24]===140){
    demo++;if(ram.slice(0x50,0x56).some(n=>n>0&&n<=9))demoPositive++;
    assert.equal(score,null,"native demo score "+i);
  }
  if(m.vic2.regs[17]===11){terminal++;assert.equal(score,null,"blank native transition "+i);}
  if(mode==="play"&&expected.has(i))assert.deepEqual(score,expected.get(i),"native frame "+i);
  if(mode==="idle")assert.equal(score,null,"idle frame "+i);
  if(mode==="port2"&&score!==null)assert.equal(score.score,0,"wrong port frame "+i);
}
if(mode==="play")assert.ok(positive>500&&peak>=105&&terminal>0);
if(mode==="idle")assert.ok(demoPositive>500);
if(mode==="port2")assert.ok(valid>1000);
m.reset();assert.equal(readMiner2049erDisplay(m),null);
console.log("Miner 2049er "+mode+":",JSON.stringify({total,valid,positive,peak,demo,demoPositive,terminal}));
