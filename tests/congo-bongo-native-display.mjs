// Exact owner-approved media and normal native input only; no RAM writes,
// score requests, accounts, modified cartridge or save data.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readCongoBongoDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="69ebaf90fbb5b19d55602fb5470eeb21058f4f8ec4099c138fdfd35a82083b80";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-congo-bongo");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="congo-bongo");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/congo-bongo/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/congo-bongo.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);
const mode=process.argv[2]??"play";assert.ok(["play","varied","idle","port1"].includes(mode));
const total=mode==="idle"?4500:6500;
const expected=mode==="play"?new Map([[1250,null],[1500,0],[1750,10],[1850,null],[1900,10],
  [2350,null],[2500,10],[2750,30],[2850,50],[2950,60],[2975,null],[3200,null]]):
  mode==="varied"?new Map([[1250,null],[1500,0],[1750,10],[2500,10],[2750,40],
  [2950,60],[2975,70],[3200,90],[3250,null],[4500,null]]):new Map();
let valid=0,positive=0,peak=0,death=0,terminal=0,firstPositive=null,previous=null;
const observedDigits=new Set(),changes=[],samples={};
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["Digit1",850,880],["KeyJ",1300,1330]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  const fire=i>=1750&&i<1790||i>=1900&&i<1940;
  const direction=i%800<300?0xfe:i%800<500?0xf7:i%800<650?0xfb:0xfd;
  const p=active&&i>=1700?(mode==="varied"&&fire?0xef:((fire||i%24<12)?0xef:0xff)&direction):0xff;
  m.joyPort1=mode==="port1"?p:0xff;m.joyPort2=["play","varied"].includes(mode)?p:0xff;
  assert.equal(m.runFrame(),true,"native frame "+i);
  const point=readCongoBongoDisplay(m),ram=m.mem.ram;
  let hud=null;
  if(ram.subarray(0x400,0x406).every(v=>v>=0x50&&v<=0x59)){
    hud=0;for(let j=0;j<6;j++)hud=hud*10+ram[0x400+j]-0x50;
  }
  if(hud!==null&&hud>0&&m.vic2.regs[21]===1){
    death++;assert.equal(point,null,"retained points during native death "+i);
  }
  if(ram[0x47]===2&&ram[0x6a]===255&&ram.subarray(0x71,0x77).some(Boolean)){
    terminal++;assert.equal(point,null,"native terminal retained score "+i);
  }
  if(point!==null){
    valid++;assert.equal(point.high,null);assert.equal(point.score,hud);
    if(point.score>0){positive++;firstPositive??=i;}
    peak=Math.max(peak,point.score);
    if(previous!==null)assert.ok(point.score>=previous,"unexpected active score decline "+i);
    if(previous!==point.score)changes.push([i,point.score]);
    previous=point.score;
    for(let j=0;j<6;j++)observedDigits.add(ram[0x400+j]-0x50);
  }
  if(expected.has(i))assert.equal(point?.score??null,expected.get(i),"native score boundary "+i);
  if(mode==="idle")assert.equal(point,null,"unattended frame "+i);
  if(mode==="port1"&&point!==null)assert.equal(point.score,0,"alternate-port score "+i);
  if(i%250===0||i===1750||i===2950||i===2975||i===3200)samples[i]=point?.score??null;
  if(mode==="play"&&i===1750){
    assert.deepEqual(point,{score:10,high:null});
    for(const [a,v] of [[0x43,0],[0x47,2],[0x64,0],[0x65,0],[0x66,1],[0x6a,255],
      [0x314,0],[0x41b,0],[0x427,0x52],[0x405,0x5a],[0x404,0x52],[0x75,2],[0x407,2]]){
      const copy=ram.slice();copy[a]=v;
      assert.equal(readCongoBongoDisplay({mem:{ram:copy,colorRam:m.mem.colorRam},vic2:m.vic2,cia2:m.cia2}),null,"malformed "+a.toString(16));
    }
    const color=m.mem.colorRam.slice();color[4]=0;
    assert.equal(readCongoBongoDisplay({mem:{ram,colorRam:color},vic2:m.vic2,cia2:m.cia2}),null);
    assert.deepEqual(readCongoBongoDisplay(m),{score:10,high:null});
  }
}
if(mode==="play"||mode==="varied")assert.ok(valid>500&&positive>200&&peak>=50&&death>100&&terminal>100,JSON.stringify({valid,positive,peak,death,terminal}));
if(mode==="varied")assert.equal(observedDigits.size,10,"all native decimal digits observed in player scores");
if(mode==="idle")assert.equal(valid,0);
if(mode==="port1")assert.ok(valid>1000&&peak===0);
m.reset();assert.equal(readCongoBongoDisplay(m),null);
console.log("Congo Bongo "+mode+":",JSON.stringify({total,valid,positive,peak,death,terminal,firstPositive,digits:[...observedDigits].sort(),changes,samples}));
