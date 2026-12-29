// Exact owner-approved media and normal native input only; no RAM writes,
// score requests, accounts, modified cartridge or save data.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readBCQuestDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="c3e16e34157e2f3cf5e8eedf86e98a118aae272385ca84fc986c1c666c8ea40e";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-bcs-quest-for-tires");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="bcs-quest-for-tires");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/bcs-quest-for-tires/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/bcs-quest-for-tires.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);
const mode=process.argv[2]??"play";
assert.ok(["play","steady","idle","port1"].includes(mode));
const total=mode==="play"?6500:4500;
let valid=0,positive=0,peak=0,terminal=0,retainedHigh=0,freshZero=0,prev=null,firstPositive=null;
const changes=[],samples={};
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  let p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:0xff;
  if(active&&i>=1000)p=mode==="steady"?0xf7&(i%85<12?0xfe:0xff):(i%100<50?0xfe:0xff)&(i%50<25?0xef:0xff);
  m.joyPort1=mode==="port1"?p:255;m.joyPort2=["play","steady"].includes(mode)?p:255;
  assert.equal(m.runFrame(),true);
  const ram=m.mem.ram,score=readBCQuestDisplay(m);
  const hud=ram.slice(0x400+902,0x400+907);
  const gameOver=ram[0x400+896]===7&&ram[0x400+897]===1&&ram[0x400+898]===13&&ram[0x400+899]===5;
  if(gameOver){
    terminal++;assert.equal(score,null,"GAME OVER at "+i);
    if(ram.slice(0x400+911,0x400+917).some(v=>v>48&&v<=57))retainedHigh++;
  }
  if(score!==null){
    assert.equal(score.high,null);
    assert.equal(score.score,Number(String.fromCharCode(...hud)));
    valid++;if(score.score>0){positive++;firstPositive??=i;}
    peak=Math.max(peak,score.score);
    if(prev!==score.score){changes.push([i,score.score]);if(prev>0&&score.score===0)freshZero++;}
    prev=score.score;
  }
  if(mode==="idle"||mode==="port1")assert.equal(score,null,"unattended or wrong-port frame "+i);
  if(i%100===0)samples[i]=score?.score??null;
  if(mode==="play"&&i===2700){
    console.log("native HUD colors",Array.from(m.mem.colorRam.slice(840,960)));
    assert.deepEqual(score,{score:20,high:null});
    for(const [a,v] of [[0x314,0],[0x400+862,32],[0x400+881,32],[0x400+897,1],
      [0x400+902,58],[0x400+891,53],[0x400+942,49],[0x400+930,49]]){
      const copy=ram.slice();copy[a]=v;
      assert.equal(readBCQuestDisplay({mem:{ram:copy,colorRam:m.mem.colorRam},vic2:m.vic2,cia2:m.cia2}),null);
    }
    const color=m.mem.colorRam.slice();color[902]=0;
    assert.equal(readBCQuestDisplay({mem:{ram,colorRam:color},vic2:m.vic2,cia2:m.cia2}),null);
    assert.deepEqual(readBCQuestDisplay(m),{score:20,high:null});
  }
}
if(mode==="play")assert.ok(valid>2000&&positive>500&&peak>=60&&terminal>100&&retainedHigh>0&&freshZero>0,JSON.stringify({valid,positive,peak,terminal,retainedHigh,freshZero}));
if(mode==="steady")assert.ok(valid>500&&positive>100&&peak>=10&&terminal>100&&retainedHigh>0);
if(mode==="idle"||mode==="port1")assert.equal(valid,0);
m.reset();assert.equal(readBCQuestDisplay(m),null);
console.log("BC "+mode,JSON.stringify({total,valid,positive,peak,terminal,retainedHigh,freshZero,firstPositive,changes,samples}));
