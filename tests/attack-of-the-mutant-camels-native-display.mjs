// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readMutantCamelsDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="bc44a7007c8df7477f4b94ff71bd61493860cee028c2ca9daee56d9e06481ba1";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-attack-of-the-mutant-camels");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="attack-of-the-mutant-camels");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,8272);
assert.equal(load("resources/images/emulator-cabinets/attack-of-the-mutant-camels/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/attack-of-the-mutant-camels.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);



const mode=process.argv[2]??"play";assert.ok(["play","idle","port2"].includes(mode));
const total=mode==="play"?14000:mode==="port2"?7000:5000,point=score=>({score,high:null});
const expected=new Map([[250,null],[500,null],[750,null],[950,null],[1000,null],
  [1250,point(0)],[1500,point(210)],[1750,null],[2000,null],[2500,point(820)],
  [3000,point(1230)],[3500,point(2750)],[4000,null],[4500,point(3750)],[5000,point(4560)],[5500,null],[6000,null],[6500,point(6000)],[7000,point(6800)],[7500,point(8340)],[8000,null],[8500,point(8340)],[9000,null],[9500,point(8750)]]);
let valid=0,positive=0,peak=0,zone=0,terminal=0,terminalPositive=0,title=0,blank=0,missingShip=0,previous=null,zeroAfterPositive=0;
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  const p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000?
    (i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  m.joyPort1=mode==="play"?p:0xff;m.joyPort2=mode==="port2"?p:0xff;
  assert.equal(m.runFrame(),true,"native frame "+i);
  const score=readMutantCamelsDisplay(m),ram=m.mem.ram,colors=m.mem.colorRam;
  if(score!==null){
    valid++;if(score.score>0)positive++;peak=Math.max(peak,score.score);
    // Compare the actual visible field rather than the title's high.
    assert.equal(score.score,Number(String.fromCharCode(...ram.slice(0x40a,0x411))));
    assert.equal(score.high,null);
    if(previous!==null&&score.score<previous){assert.equal(score.score,0,"unexpected decreasing display "+i);zeroAfterPositive++;}
    previous=score.score;
  }
  if(ram[0x25]===2&&ram[0x314]===0x31&&ram[0x315]===0xea){zone++;assert.equal(score,null,"zone transition "+i);}
  if(ram[0x415]===0x30){terminal++;if(ram.slice(0x40a,0x411).some(v=>v>0x30&&v<=0x39))terminalPositive++;assert.equal(score,null,"no lives "+i);}
  if(ram[0x2c]===0&&ram[0x400]===0x23){title++;assert.equal(score,null,"title "+i);}
  if(ram[0x400]===0x23&&ram[0x2c]===64&&ram[0x415]>=0x31&&ram[0x415]<=0x35&&ram[0x25]<2){
    let grid=0,ship=false;
    for(let cell=120;cell<880;cell++){
      if(ram[0x400+cell]===0&&(colors[cell]&15)===6)grid++;
      if(ram[0x400+cell]===7&&(colors[cell]&15)===5)ship=true;
    }
    if(grid===0){blank++;assert.equal(score,null,"blank board "+i);}
    if(!ship){missingShip++;assert.equal(score,null,"no visible ship "+i);}
  }
  if(mode==="play"&&expected.has(i))assert.deepEqual(score,expected.get(i),"native frame "+i);
  if(mode==="idle"||mode==="port2"&&score!==null)assert.ok(mode==="idle"?score===null:score.score===0,"native mode "+i);
}
if(mode==="play")assert.ok(positive>1000&&peak>=4560&&zone>500&&blank>0);
if(mode==="idle")assert.ok(title>4000&&valid===0);
if(mode==="port2")assert.ok(valid>500&&terminal>500);
m.reset();assert.equal(readMutantCamelsDisplay(m),null);
console.log("Mutant Camels "+mode+":",JSON.stringify({total,valid,positive,peak,zone,terminal,terminalPositive,title,blank,missingShip,zeroAfterPositive}));
