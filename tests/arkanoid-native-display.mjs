// Exact owner-approved media and normal native input only; no RAM writes,
// score requests, accounts, modified cartridge or save data.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readArkanoidDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="9a4a94db737546c13473dbe7d772aa8fb85b878b534e9397e4fa60db336a5040";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-more-arkanoid");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="arkanoid");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,90352);
assert.equal(load("resources/images/emulator-cabinets/arkanoid/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/arkanoid.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,19);
const mode=process.argv[2]??"port1";
assert.ok(["port1","port2","idle"].includes(mode));
const total=mode==="port1"?5000:mode==="port2"?6500:4500;
let valid=0,positive=0,peak=0,terminal=0,retained=0,previous=null,firstPositive=null;
const changes=[],samples={},digits=new Set();
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000?
    (i%24<18?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  m.joyPort1=mode==="port1"?p:255;m.joyPort2=mode==="port2"?p:255;
  assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,score=readArkanoidDisplay(m),hud=ram.slice(0xc000+391,0xc000+398);
  const onHUD=m.cia2.vicBank===0xc000&&[19,3,15,18,5].every((v,j)=>ram[0xc000+352+j]===v);
  if(onHUD&&ram[9]!==255){
    terminal++;assert.equal(score,null,"inactive HUD "+i);
    if(hud.every(v=>v>=48&&v<=57)&&hud.some(v=>v>48))retained++;
  }
  if(score!==null){
    assert.equal(score.high,null);assert.equal(score.score,Number(String.fromCharCode(...hud)));
    valid++;peak=Math.max(peak,score.score);
    if(score.score>0){positive++;firstPositive??=i;}
    if(previous!==score.score){changes.push([i,score.score]);previous=score.score;}
    hud.forEach(v=>digits.add(v-48));
  }
  if(mode==="idle")assert.equal(score,null,"unattended "+i);
  if(i%100===0)samples[i]=score?.score??null;
  if(mode==="port1"&&i===1600){
    console.log("positive HUD native check",score,Array.from(m.mem.colorRam.slice(391,398)),ram[9],ram[0x10]);
    assert.deepEqual(score,{score:110,high:null});
    for(const [a,v] of [[9,0],[0x10,0],[0xc000+352,0],[0xc000+391,58],
      [0xc000+438,53],[0xc000+478,50],[0xc000+751,49],[0xc000+798,49]]){
      const copy=ram.slice();copy[a]=v;
      assert.equal(readArkanoidDisplay({mem:{ram:copy,colorRam:m.mem.colorRam},vic2:m.vic2,cia2:m.cia2}),null);
    }
    const color=m.mem.colorRam.slice();color[391]=0;
    assert.equal(readArkanoidDisplay({mem:{ram,colorRam:color},vic2:m.vic2,cia2:m.cia2}),null);
    assert.deepEqual(readArkanoidDisplay(m),{score:110,high:null});
  }
}
if(mode==="port1")assert.ok(valid>500&&positive>500&&peak>=1000&&terminal>0&&retained>0,JSON.stringify({valid,positive,peak,terminal,retained}));
if(mode==="port2")assert.ok(valid>500&&positive>500&&peak>=2000,JSON.stringify({valid,positive,peak,terminal,retained}));
if(mode==="idle")assert.equal(valid,0);
m.reset();assert.equal(readArkanoidDisplay(m),null);
console.log("Arkanoid "+mode,JSON.stringify({total,valid,positive,peak,terminal,retained,firstPositive,changes,digits:[...digits].sort(),samples}));
