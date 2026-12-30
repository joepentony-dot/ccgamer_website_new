// Exact selected cartridge, existing approved artwork, native keyboard and
// joystick inputs only. No RAM writes, accounts, score requests or saves.
import {C64Machine} from "../js/ccg-c64/core/machine.js";
import {KEY_MAP} from "../js/ccg-c64/core/cia.js";
import {readDonkeyKongDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import assert from "node:assert/strict";
const hash=b=>createHash("sha256").update(b).digest("hex");
const load=(path,sha)=>{
  const b=new Uint8Array(readFileSync(path));assert.equal(hash(b),sha,path);return b;
};
const root="emulator/c64/";
const mediaHash="54b2068d68f5bb71cb6292a1d5d601f405396bc052c68e413374588d4b5a3940";
const entry=JSON.parse(readFileSync(root+"library.json")).entries.find(e=>e.id==="owner-crt-donkey-kong");
const row=JSON.parse(readFileSync(root+"desktop-cabinets.json")).entries.find(e=>e.slug==="donkey-kong");
assert.ok(entry?.approved&&row?.approved);
assert.equal(entry.format,"crt");assert.equal(row.mediaFormat,"crt");
assert.equal(entry.id,row.entryId);assert.equal(entry.sha256,mediaHash);assert.equal(row.sha256,mediaHash);
assert.equal(entry.bytes,16464);
assert.equal(load("resources/images/emulator-cabinets/donkey-kong/overlay.webp",row.artworkSHA256).length,row.artworkBytes);
const roms={
  kernal:load(root+"firmware/kernal-901227-03.bin","83c60d47047d7beab8e5b7bf6f67f80daa088b7a6a27de0d7e016f6484042721"),
  basic:load(root+"firmware/basic-901226-01.bin","89878cea0a268734696de11c4bae593eaaa506465d2029d619c0e0cbccdfa62d"),
  charRom:load(root+"firmware/chargen-901225-01.bin","fd0d53b8480e86163ac98998976c72cc58d5dd8eb824ed7b829774e74213b420")
};
const bytes=load(root+"media/cartridge-replacements/donkey-kong.crt",mediaHash);
assert.equal(bytes.length,entry.bytes);
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(bytes).hwType,0);




const mode=process.argv[2]??"play";assert.ok(["play","idle","port2","varied"].includes(mode));
const total=mode==="varied"?5500:4500,point=score=>({score,high:null});
const expected=new Map([[250,null],[1000,null],[1200,null],[1300,point(0)],
  [2000,point(0)],[2100,null],[2500,point(0)],[2900,null],[3300,point(0)],
  [3500,point(0)],[3595,point(0)],[3596,null],[3597,null],[3598,point(100)],[3600,point(100)],[3650,point(100)],[3653,point(100)],[3654,null],[3655,null],[4000,null],[4300,null]]);
let valid=0,positive=0,peak=0,terminal=0,inactive=0,retained=0,firstPositive=null,reset=0,previous=null,positiveStreak=0,longestPositive=0,bonusDigits=new Set();
function fingerprint(ram,offset,length){
  let hash=2166136261;for(let i=offset;i<offset+length;i++)hash=Math.imul(hash^ram[i],16777619);return hash>>>0;
}
const bonusFingerprints=[0xec96b30d,0x91a080b5,0x87a10317,0x1900914d,0x4500f335,0xd166025f,0xd33ab07f,0x08064be5,0xe3846805,0xad03a94f];
for(let i=1;i<=total;i++){
  const active=mode!=="idle";
  for(const [key,from,to] of [["F1",350,365],["Digit1",530,545],["Space",650,665],["Enter",810,825]])
    m.cia1.setKey(...KEY_MAP[key],active&&i>=from&&i<to);
  let p=active&&(i>=750&&i<790||i>=920&&i<960)?0xef:active&&i>=1000?
    (i%24<12?0xef:0xff)&(i%600<150?0xf7:i%600<300?0xfb:i%600<450?0xfe:0xfd):0xff;
  if(mode==="varied"&&i>=1250)p=(i%40<15?0xef:0xff)&(i%500<125?0xf7:i%500<250?0xfe:i%500<375?0xfb:0xf7);
  m.joyPort1=["play","varied"].includes(mode)?p:0xff;m.joyPort2=mode==="port2"?p:0xff;
  assert.equal(m.runFrame(),true,"native frame "+i);
  const score=readDonkeyKongDisplay(m),ram=m.mem.ram;
  if(ram[0x40]===0&&ram[0x804]===1&&ram[0x400e]===1){terminal++;assert.equal(score,null,"retained game-over HUD "+i);}
  if(ram[0x40]!==1||ram[0x5a]>4){inactive++;assert.equal(score,null,"inactive "+i);}
  if(ram[0x40]===1&&ram[0x400e]===1){
    const b=ram[0x80c],c=ram[0x80b];
    [b>>4,b&15,c>>4,c&15].forEach((d,j)=>{
      if(d<=9&&fingerprint(ram,0x6238+16*j,16)===bonusFingerprints[d])bonusDigits.add(d);
    });
  }
  if(score?.score>0){positiveStreak++;longestPositive=Math.max(longestPositive,positiveStreak);}else positiveStreak=0;
  if(score!==null){
    valid++;if(score.score>0){positive++;firstPositive??=i;}
    peak=Math.max(peak,score.score);assert.equal(score.high,null);
    if(previous!==null&&score.score<previous){assert.equal(score.score,0,"unexpected decrease");reset++;}
    previous=score.score;
    if(mode==="idle"||mode==="port2")assert.equal(score.score,0,"unexpected alternate-control positive");
  }
  if(score===null&&ram[0x804]===1)retained++;
  if(mode==="play"&&expected.has(i))assert.deepEqual(score,expected.get(i),"native frame "+i);
  if(mode==="play"&&i===3600){
    // Read-only malformed snapshots, never modification to the emulator.
    for(const [a,v] of [[0x40,0],[0x5a,5],[0x802,3],[0x806,2],[0x314,0],
        [0x400e,2],[0x6058,0],[0x60a0,0],[0x804,2],[0x804,0xff]]){
      const copy=ram.slice();copy[a]=v;
      assert.equal(readDonkeyKongDisplay({mem:{ram:copy},vic2:m.vic2,cia2:m.cia2}),null,"malformed "+a.toString(16));
    }
    assert.equal(readDonkeyKongDisplay({mem:{ram},vic2:m.vic2,cia2:{vicBank:0}}),null);
    assert.deepEqual(readDonkeyKongDisplay(m),point(100));
  }
  if(mode==="idle")assert.equal(score,null,"unattended game "+i);
}
if(mode==="play")assert.ok(positive>=40&&peak>=100&&terminal>=200&&valid>1000&&longestPositive>=14,JSON.stringify({positive,peak,terminal,valid,longestPositive}));
if(mode==="idle"||mode==="port2")assert.equal(positive,0);
if(mode==="varied"){assert.ok(valid>500);assert.equal(bonusDigits.size,10,"all ten actual bonus glyph fingerprints");}
m.reset();assert.equal(readDonkeyKongDisplay(m),null);
console.log("Donkey Kong "+mode+":",JSON.stringify({total,valid,positive,peak,terminal,inactive,retained,firstPositive,reset,longestPositive,bonusDigits:[...bonusDigits].sort()}));
