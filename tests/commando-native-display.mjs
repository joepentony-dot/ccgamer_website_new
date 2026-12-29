// Exact owner-approved media and normal native input only; no RAM writes,
// score requests, accounts, modified cartridge or save data.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readCommandoDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="7a63ec284863e5201f1843c88d85f27311c4623cdb21af2f87148b77be90d7df";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-more-commando");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="commando");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,90352);
assert.equal(load("resources/images/emulator-cabinets/commando/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/commando.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,19);
const mode=process.argv[2]??"play";
assert.ok(["play","varied","terminal","idle","port1"].includes(mode));
const total=["play","terminal"].includes(mode)?12000:mode==="varied"?6500:6000;
let valid=0,positive=0,peak=0,terminal=0,retained=0,freshZero=0,prev=null,firstPositive=null,invalidHud=0;
const changes=[],samples={};
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  let p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:0xff;
  if(active&&i>=1000)p=mode==="varied"?(i%80<20?0xef:0xff)&0xfe:
    (i%24<18?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd);
  if(mode==="terminal"&&i>=5500)p=i<10000?0xfe:(i%80<20?0xef:0xff)&0xfe;
  m.joyPort1=mode==="port1"?p:255;m.joyPort2=["play","varied","terminal"].includes(mode)?p:255;
  assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,score=readCommandoDisplay(m),base=0xe348;
  const hud=[0x6d,0x5d,0x69,0x6c,0x5f].every((g,j)=>ram[base+j]===g);
  if(hud&&ram[0x500]===0){
    terminal++;assert.equal(score,null,"zero men at "+i);
    if(ram.slice(base+6,base+12).some(v=>v>0x21&&v<=0x2a))retained++;
  }
  if(hud&&score===null)invalidHud++;
  if(score!==null){
    assert.equal(score.high,null);
    assert.equal(score.score,Number(Array.from(ram.slice(base+6,base+12),v=>v-0x21).join("")));
    valid++;if(score.score>0){positive++;firstPositive??=i;}
    peak=Math.max(peak,score.score);
    if(prev!==score.score){changes.push([i,score.score]);if(prev>0&&score.score===0)freshZero++;}
    prev=score.score;
  }
  if(mode==="idle"||mode==="port1")assert.equal(score,null,"unattended or wrong-port frame "+i);
  if(i%100===0)samples[i]=score?.score??null;
  if(mode==="play"&&i===4000){
    assert.deepEqual(score,{score:1200,high:null});
    for(const [a,v] of [[0x314,0],[base,32],[base+6,0x2b],[base+8,0x21],[0x4f8,0x1a],
      [0x4f7,1],[0x4f9,1],[0x4ff,9],[0x500,0],[base+10,0x20],[base+26,0x21]]){
      const copy=ram.slice();copy[a]=v;
      assert.equal(readCommandoDisplay({mem:{ram:copy,colorRam:m.mem.colorRam},vic2:m.vic2,cia2:m.cia2}),null);
    }
    const color=m.mem.colorRam.slice();color[846]=0;
    assert.equal(readCommandoDisplay({mem:{ram,colorRam:color},vic2:m.vic2,cia2:m.cia2}),null);
    assert.deepEqual(readCommandoDisplay(m),{score:1200,high:null});
  }
}
if(mode==="play")assert.ok(valid>6000&&positive>5000&&peak>=4000&&invalidHud>0,JSON.stringify({valid,positive,peak,invalidHud}));
if(mode==="terminal")assert.ok(positive>500&&peak>=1500&&terminal>0&&retained>0&&samples[10000]===null&&samples[12000]===null,JSON.stringify({valid,positive,peak,terminal,retained,freshZero}));
if(mode==="varied")assert.ok(valid>500,JSON.stringify({valid,positive,peak,terminal,retained,freshZero}));
if(mode==="idle"||mode==="port1")assert.equal(valid,0);
m.reset();assert.equal(readCommandoDisplay(m),null);
console.log("Commando "+mode,JSON.stringify({total,valid,positive,peak,terminal,retained,freshZero,invalidHud,firstPositive,changes,samples}));
