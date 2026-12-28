// Exact selected cartridge, existing approved artwork, native keyboard and
// paddle input only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readLeMansDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="8f640f14ea179ce7ad5ebe6081db94605e0b66538b66f5d5cf40d21d983311c1";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-more-le-mans");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="le-mans");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,8272);
assert.equal(load("resources/images/emulator-cabinets/le-mans/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/le-mans.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);




const mode=process.argv[2]??"play";assert.ok(["play","idle","port2"].includes(mode));
m.potConnected=true;m.paddleX=m.paddleY=128;
const point=score=>({score,high:null});
const expected=new Map([[250,null],[500,point(0)],[750,point(0)],[950,point(130)],
  [1000,point(340)],[1250,point(1920)],[1500,null],[1750,point(5640)],
  [2000,point(6640)],[2500,point(8460)],[3000,point(10120)],[3500,point(12000)],
  [4000,null],[4250,point(0)],[4500,point(0)],[5350,point(1180)],[6000,point(5280)]]);
let valid=0,positive=0,partial=0,gameOver=0,restart=0,newPositive=0,peak=0;
const total=mode==="play"?6000:4300;
for(let i=1;i<=total;i++){
  m.cia1.setKey(...KEY_MAP.F1,mode!=="idle"&&(i>=350&&i<365||i>=4550&&i<4565));
  const fire=i>=900&&i<4400||i>=5100;
  // Real paddle A button uses the LEFT line. No direct score writes.
  m.joyPort1=mode==="play"&&fire?0xfb:0xff;m.joyPort2=mode==="port2"&&fire?0xfb:0xff;
  assert.equal(m.runFrame(),true,"native frame "+i);
  const score=readLeMansDisplay(m),ram=m.mem.ram;
  const race=ram[0x12]===0&&ram[0x13]===0&&ram[0x2a]===0x70&&ram[0x2b]===1;
  if(score!==null){
    valid++;peak=Math.max(peak,score.score);
    if(score.score>0)positive++;
    if(i>=4250&&score.score===0&&ram[0x0e]===0x94&&ram[0x0f]===0x12)restart++;
    if(i>=5100&&score.score>0&&ram[0x0e]===0x94&&ram[0x0f]===0x12)newPositive++;
  }else{
    if(race)partial++;
    if(i>=3827&&i<4210&&!race&&ram[0x12]===1&&ram[0x2a]===0x70&&ram[0x2b]===1)gameOver++;
  }
  if(mode==="play"&&expected.has(i))assert.deepEqual(score,expected.get(i),"native frame "+i);
  if(mode==="idle")assert.equal(score,null,"title/attract frame "+i);
  if(mode==="port2"&&score!==null)assert.equal(score.score,0,"wrong-port paddle frame "+i);
}
if(mode==="play")assert.ok(positive>1000&&peak>12000&&partial>0&&gameOver>300&&restart>100&&newPositive>100,
  JSON.stringify({valid,positive,partial,gameOver,restart,newPositive,peak}));
if(mode==="port2")assert.ok(valid>1000,"wrong-port must be a real unscored timed race");
m.reset();assert.equal(readLeMansDisplay(m),null);
console.log("Le Mans "+mode+":",JSON.stringify({total,valid,positive,partial,gameOver,restart,newPositive,peak}));
