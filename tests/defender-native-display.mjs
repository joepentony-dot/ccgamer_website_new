// Exact repository media, physical C64 keyboard matrix and joystick port 1
// inputs only. No saved games, memory writes, score requests or submissions.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readDefenderDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";

const hash=bytes=>createHash("sha256").update(bytes).digest("hex");
const load=(path,sha)=>{
  const bytes=new Uint8Array(readFileSync(path));
  assert.equal(hash(bytes),sha,path);
  return bytes;
};
const firmware="emulator/c64/firmware/";
const roms={
  kernal:load(firmware+"kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(firmware+"basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(firmware+"chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const media=load("emulator/c64/media/cartridge-replacements/defender.crt","17a7fa9458c1192902757ced6a2af13c4052d2eec8c3ef16a44a384fe6ec8c38");
assert.equal(media.length,16464);
const m=new C64Machine();m.loadROMs(roms);
assert.equal(m.loadCartridge(media).hwType,0);
function play(port,frames,expected){
  for(let i=1;i<=frames;i++){
    const active=port!==0;
    m.cia1.setKey(...KEY_MAP.F1,active&&i>=350&&i<360);
    m.cia1.setKey(...KEY_MAP.Space,active&&i>=500&&i<510);
    let p=0xff;
    if(active&&i>=650&&i<680)p=0xef;
    if(active&&i>=800)p=(i%40<20?0xef:0xff)&(i%400<250?0xf7:0xfb);
    m.joyPort1=port===1?p:0xff;
    m.joyPort2=port===2?p:0xff;
    assert.equal(m.runFrame(),true,"frame "+i);
    const value=readDefenderDisplay(m);
    if(port!==1)assert.equal(value,null,"non-playing frame "+i);
    if(expected.has(i))assert.deepEqual(value,expected.get(i),"native frame "+i);
  }
}
const mode=process.argv[2]??"play";
if(mode==="idle"){
  play(0,2000,new Map());
  console.log("Defender: 2,000 untouched intro/difficulty frames withheld.");
}else if(mode==="wrong-port"){
  play(2,1500,new Map());
  console.log("Defender: 1,500 wrong-port intro/difficulty frames withheld.");
}else{
  const score=n=>({score:n,high:null});
  play(1,2400,new Map([[300,null],[400,null],[650,null],[800,null],[900,score(0)],
    [1250,score(25)],[1500,score(175)],[1750,score(325)],[1800,score(475)],[2000,score(500)],[2400,score(525)]]));
  m.reset();
  assert.equal(readDefenderDisplay(m),null);
  console.log("Defender: native game score 0 → 25 → 175 → 325 → 475 → 500 → 525; cold reset clears display.");
}
