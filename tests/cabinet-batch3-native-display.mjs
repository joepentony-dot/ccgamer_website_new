import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root="emulator/c64/",hash=b=>createHash("sha256").update(b).digest("hex");
const load=(p,d)=>{const b=new Uint8Array(readFileSync(p));assert.equal(hash(b),d);return b;};
import {readBruceLeeDisplay,readBubbleBobbleDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
const cases={
  "bruce-lee":{
    id:"owner-crt-more-bruce-lee",bytes:90352,hardware:19,read:readBruceLeeDisplay,
    digest:"d694c167b227a734cced2ae8875c34c602e098e075c52c87f2d001ba6fceb39b",
    modes:{
      play:[[900,null],[1300,0],[1800,75],[2000,350],[2250,425],[2300,500],[2450,1025]],
      life:[[1600,null],[1750,0],[2300,75],[2500,350],[3300,null],[3500,350]],
      demo:[[3500,null],[4000,null]],
      pair:[[1300,null],[2000,null]]
    }
  },
  "bubble-bobble":{
    id:"owner-crt-more-bubble-bobble",bytes:82144,hardware:19,read:readBubbleBobbleDisplay,
    digest:"4f067af34ff38792d2fa290d60abb5b8a3f4f1579eb3485a5a796916bd21600f",
    modes:{
      play:[[1100,null],[1650,null],[1800,0],[2100,90],[2300,4100],[2500,4140],
        [2650,5180],[2800,null],[3100,5230],[3500,6280],[4000,9840],[4450,null],[4800,10450]],
      over:[[1800,0],[2100,90],[2300,100],[3900,100],[3950,null],[4050,null],[4200,null]],
      pair:[[1500,null],[2100,null],[3000,null],[3500,null]]
    }
  }
};
const [game,mode="play"]=process.argv.slice(2);
assert.ok(Object.hasOwn(cases,game),"Specify bruce-lee or bubble-bobble");
const spec=cases[game],bruce=game==="bruce-lee";
assert.ok(Object.hasOwn(spec.modes,mode),"Unknown input sequence");
const points=new Map(spec.modes[mode]),frames=spec.modes[mode].at(-1)[0];
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(x=>x.slug===game);
const e=JSON.parse(readFileSync(root+"library.json")).entries.find(x=>x.id===row.entryId);
assert.ok(e.approved&&row.approved&&e.format==="crt"&&e.sha256===row.sha256);
assert.equal(row.mediaFormat,"crt");assert.equal(row.entryId,spec.id);
assert.equal(e.sha256,spec.digest);assert.equal(e.bytes,spec.bytes);
assert.equal(load("resources/images/emulator-cabinets/"+game+"/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const m=new C64Machine();m.loadROMs({
kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
});
const crt=load("."+e.url,spec.digest);
assert.equal(crt.length,spec.bytes);assert.equal(m.loadCartridge(crt).hwType,spec.hardware);
const control=mode==="demo"||mode==="pair";
let valid=0,positive=0,peak=0,withheld=0;
for(let i=1;i<=frames;i++){
  const stick=i>=1000?(i%32<12?0xef:0xff)&(i%800<540?0xf7:0xfb):0xff;
  if(bruce){
    const menu=mode==="pair"||mode==="life";
    m.cia1.setKey(...KEY_MAP.F3,mode==="pair"&&i>=1150&&i<1180);
    m.cia1.setKey(...KEY_MAP.F7,menu?
      (mode==="pair"&&i>=650&&i<680)||(i>=1300&&i<1330):i>=850&&i<880);
    m.joyPort1=mode==="play"||(menu&&i>=1500&&i<2450)?stick:255;
    m.joyPort2=mode==="demo"?stick:255;
  }else{
    m.cia1.setKey(...KEY_MAP.Digit1,i>=1250&&i<1280);
    m.joyPort1=mode==="pair"?stick:255;
    m.joyPort2=mode==="play"||i<(mode==="pair"?1150:2130)?stick:255;
  }
  assert.equal(m.runFrame(),true);
  const value=spec.read(m),ram=m.mem.ram;
  if(value){
    assert.equal(value.high,null);
    valid++;
    if(value.score>0)positive++;
    peak=Math.max(peak,value.score);
  }
  if(points.has(i))assert.equal(value?.score??null,points.get(i),game+" "+mode+" frame "+i);
  if(control)assert.equal(value,null,"demo or multiplayer frame "+i);
  if(mode==="demo"&&ram[0x105]===1&&ram[0x8c33]===17&&ram[0x8c34]===18&&ram[0x8c35]===21)withheld++;
  if(mode==="pair"&&(bruce?ram[0x10d]===0&&ram[0x10e]===1&&m.vic2.regs[24]===50:
    ram[0xab]===7&&ram[0x405]>0&&ram[0x12]===0x88))withheld++;
  if(mode==="life"&&i===3300){
    assert.equal(ram[0x4376]*256+ram[0x4377],350);withheld++;
  }
  if(mode==="over"&&i>=3950&&i<=4050){
    assert.equal(value,null);assert.equal(ram[0x402],0x10);withheld++;
  }
  if(!bruce&&mode==="play"&&i>=2750&&i<=2900){
    assert.equal(value,null);assert.equal(ram[0x401],5);assert.equal(ram[0x402],0x19);withheld++;
  }
}
if(control)assert.equal(valid,0);
else assert.ok(positive>0);
if(mode!=="play"||!bruce)assert.ok(withheld>0);
console.log({game,mode,frames,valid,positive,peak,withheld});
