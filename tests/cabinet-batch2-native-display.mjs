import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const root="emulator/c64/",hash=b=>createHash("sha256").update(b).digest("hex");
const load=(p,d)=>{const b=new Uint8Array(readFileSync(p));assert.equal(hash(b),d);return b;};
import {readBombJackDisplay,readRadarRatRaceDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
const cases={
  "bomb-jack":{
    id:"owner-crt-more-bomb-jack",bytes:90352,hardware:19,read:readBombJackDisplay,port:2,
    digest:"03e93900413cc785e4e45a94a43b25e4e97da035477f1ce6989c8a480c6937b9",
    points:[[250,null],[750,null],[900,0],[950,10],[1500,150],[1750,570],[2250,590],[2300,null],[2600,null]],
    terminal:[2300,2600],retained:m=>m.mem.ram[0x1230]===5&&m.mem.ram[0x1231]===0x90
  },
  "radar-rat-race":{
    id:"owner-crt-radar-rat-race",bytes:8272,hardware:0,read:readRadarRatRaceDisplay,port:1,
    digest:"d42eb347789689daab789adc0b5501b4453413744a261ea177c4fad624e8d835",
    points:[[250,null],[750,0],[2250,0],[2400,100],[2600,null],[2750,null],[3150,0]],
    terminal:[2550,2800],retained:m=>m.mem.ram[0x400+228]===49
  }
};
const game=process.argv[2],spec=cases[game];
assert.ok(Object.hasOwn(cases,game),"Specify bomb-jack or radar-rat-race");
const points=new Map(spec.points),frames=spec.points.at(-1)[0];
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
let valid=0,positive=0,peak=0,retained=0;
for(let i=1;i<=frames;i++){
 for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])m.cia1.setKey(...KEY_MAP[key],i>=from&&i<to);
 const p=(i>=750&&i<790||i>=920&&i<960)?0xef:i>=1000?(i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
 m.joyPort1=spec.port===1?p:255;m.joyPort2=spec.port===2?p:255;
 assert.equal(m.runFrame(),true);
 const value=spec.read(m);
 if(value){
   assert.equal(value.high,null);valid++;
   if(value.score>0)positive++;
   peak=Math.max(peak,value.score);
 }
 if(points.has(i))assert.equal(value?.score??null,points.get(i),game+" frame "+i);
 if(i>=spec.terminal[0]&&i<=spec.terminal[1]){
   assert.equal(value,null,"retained score at "+i);
   if(spec.retained(m))retained++;
 }
}
assert.ok(retained>0&&positive>0);
assert.equal(peak,Math.max(...points.values()));
console.log({game,frames,valid,positive,peak,retained});
