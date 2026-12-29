import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mountCabinetScores,readUridiumDisplay,readDefenderDisplay,readPitfallDisplay,readQbertDisplay,readOmegaRaceDisplay,readWizardOfWorDisplay,readGorfDisplay,readTapperDisplay,readLazarianDisplay,readLeMansDisplay,readMiner2049erDisplay,readMutantCamelsDisplay,readDonkeyKongDisplay,readPolePositionDisplay,readCongoBongoDisplay,readBCQuestDisplay,readArkanoidDisplay,readCommandoDisplay,readBombJackDisplay,readRadarRatRaceDisplay,readBruceLeeDisplay,readBubbleBobbleDisplay} from "../js/ccg-c64/artwork/cabinet-scores.mjs";
const cabinets=JSON.parse(readFileSync("emulator/c64/desktop-cabinets.json")).entries;
const batch3=["bruce-lee","bubble-bobble"];
const batch2=["bomb-jack","radar-rat-race"];
const entryFor=row=>({approved:row.approved,format:row.mediaFormat,id:row.entryId,sha256:row.sha256,bytes:["arkanoid","commando","bomb-jack","bruce-lee"].includes(row.slug)?90352:["defender","q-bert","wizard-of-wor","gorf","tapper","lazarian","miner-2049er","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires"].includes(row.slug)?16464:["pitfall","omega-race","le-mans","attack-of-the-mutant-camels","radar-rat-race"].includes(row.slug)?8272:82144});
function fixture(){
  const timers=new Set();
  const doc={defaultView:{setTimeout(fn){timers.add(fn);return fn},clearTimeout(fn){timers.delete(fn)}},
    createElement(){return {ownerDocument:doc,children:[],append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}},
      remove(){this.parent.children=this.parent.children.filter(n=>n!==this)}}}};
  const panels=[doc.createElement(),doc.createElement()];
  return {panels,timers,tick:()=>{for(const fn of [...timers]){timers.delete(fn);fn()}},
    values:()=>panels.flatMap(panel=>panel.children.map(box=>box.children[0].children[1].textContent))};
}
const uridium=entryFor(cabinets.find(row=>row.slug==="uridium"));
const defender=entryFor(cabinets.find(row=>row.slug==="defender"));
const pitfall=entryFor(cabinets.find(row=>row.slug==="pitfall"));
const omega=entryFor(cabinets.find(row=>row.slug==="omega-race"));
const qbert=entryFor(cabinets.find(row=>row.slug==="q-bert"));
const wizard=entryFor(cabinets.find(row=>row.slug==="wizard-of-wor"));
function sample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=192;regs[24]=45;
  const field=(i,bytes)=>{ram.set(bytes,0x4800+i);ram.set(bytes.map(n=>n+128),0x4800+i+40)};
  field(1,[1,30,25,48,122,123,48]);
  field(81,[48,48,48,48,48,1,1,0]);
  field(90,[48,48,48,48,48,1,2,0,0,0]);
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("all approved cabinets isolate untracked scores and clean up both layouts",()=>{
  assert.equal(cabinets.length,448);
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const handle=mountCabinetScores({panels,machine:sample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="uridium"?["110","12,000"]:row.slug==="omega-race"?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    handle.dispose();
    assert.equal(f.timers.size,0);
    assert.deepEqual(f.values(),[]);
  }
});
test("invalid frames, changed media, stale owners and Uridium+ never inherit scores",()=>{
  for(const change of [{sha256:"0".repeat(64)},{bytes:10},{id:"owner-crt-more-uridiumplus-8fedb08d66b1"}]){
    const f=fixture();
    const h=mountCabinetScores({...f,entry:{...uridium,...change},machine:sample(),slug:"uridium",isCurrent:()=>true});
    assert.deepEqual(f.values(),["NOT TRACKED"]);assert.equal(f.timers.size,0);h.dispose();
  }
  const f=fixture(),machine=sample();let current=true;
  mountCabinetScores({...f,entry:uridium,machine,slug:"uridium",isCurrent:()=>current});
  assert.deepEqual(f.values(),["—","—"]);f.tick();
  assert.deepEqual(f.values(),["110","12,000"]);
  machine.mem.ram[0x4800+97]=51;f.tick();
  assert.deepEqual(f.values(),["110","12,000"]);
  machine.mem.ram[0x4800+121]=0;f.tick();
  assert.deepEqual(f.values(),["—","—"]);
  machine.cia2.vicBank=0;
  assert.equal(readUridiumDisplay(machine),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

function defenderSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=216;regs[24]=226;
  for(const [address,value] of [[0x50,1],[0xb1,1],[0xd2,0],[0x31,1],
    [0x314,0xe5],[0x315,0x94],[0x380a,0x12],[0x3811,0x1a],
    [0x3815,0x1b],[0x381c,0x13],[0x3858,0],[0x3859,0x51],[0x385a,0x14],
    [0x3855,9],[0x3856,15],[0x3857,13]])ram[address]=value;
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0}};
}
test("Defender only displays exact CRT's native game score; no high, no bleed",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:defenderSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="defender"?["175"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"owner-crt-defender-64"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...defender,...change},slug:"defender",machine:defenderSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Defender rejects menu state, malformed glyphs, wrong video state and stale mounts",()=>{
  const machine=defenderSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:defender,slug:"defender",machine,isCurrent:()=>current});
  assert.deepEqual(f.values(),["—"]);f.tick();assert.deepEqual(f.values(),["175"]);
  for(const [address,value] of [[0x50,0],[0xb1,0],[0xd2,4],[0x314,0x31],[0x3859,0],[0x3856,0],[0x3857,18]]){
    const prior=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readDefenderDisplay(machine),null,address.toString(16));f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[address]=prior;f.tick();f.tick();assert.deepEqual(f.values(),["175"]);
  }
  machine.vic2.regs[24]=20;assert.equal(readDefenderDisplay(machine),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

function pitfallSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=16;regs[24]=8;
  ram[0x69]=0x80;ram[0x314]=0xd6;ram[0x315]=0x92;
  ram[0x2b]=0x00;ram[0x2c]=0x19;ram[0x2d]=0x00;
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("Pitfall exact CRT has its own read-only score; no bleed into any other approved edition",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:pitfallSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="pitfall"?["1,900"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:8271},{format:"prg"},{id:"owner-crt-pitfall-ii"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...pitfall,...change},slug:"pitfall",machine:pitfallSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Pitfall rejects attract, reset and malformed native fields, handles decreasing scores",()=>{
  const machine=pitfallSample(),f=fixture();let current=true;
  machine.mem.ram[0x2c]=0x20;
  mountCabinetScores({...f,entry:pitfall,slug:"pitfall",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["2,000"]);
  machine.mem.ram[0x2c]=0x19;f.tick();f.tick();assert.deepEqual(f.values(),["1,900"]);
  for(const [address,value] of [[0x69,0x10],[0x69,0],[0x314,0xff],[0x315,0],[0x2b,0xa0],[0x2c,0x1f],[0x2d,0xff]]){
    const prior=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readPitfallDisplay(machine),null,address.toString(16));f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[address]=prior;f.tick();f.tick();assert.deepEqual(f.values(),["1,900"]);
  }
  machine.cia2.vicBank=0;assert.equal(readPitfallDisplay(machine),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

function qbertSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=60;regs[22]=24;regs[24]=120;
  for(const [addr,value] of [[0x3a,0xff],[0x314,0x50],[0x315,0x94],[0x5c29,0x0e],
    [0x5c31,0x20],[0x5c32,0x20],[0x5c45,0x0b],[0x5c4b,0x0b],[0x5c78,0xfc],
    [0x1202,0x02],[0x1203,0x25],[0x1212,0x02],[0x1213,0x25]])ram[addr]=value;
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("Q-Bert only displays the exact CRT single-player score; no other board or second-player substitution",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:qbertSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="q-bert"?["225"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"owner-crt-q-berts-qubes"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...qbert,...change},slug:"q-bert",machine:qbertSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Q-Bert rejects ambiguous player, HUD and unequal BCD copies; final score clears on reset",()=>{
  const machine=qbertSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:qbert,slug:"q-bert",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["225"]);
  for(const [address,value] of [[0x25,1],[0x1f01,1],[0x3a,0],[0x314,0],[0x5c29,0],[0x5c45,0],[0x1203,0x26],[0x1212,0x03],[0x1213,0xfa]]){
    const prior=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readQbertDisplay(machine),null,address.toString(16));f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[address]=prior;f.tick();f.tick();assert.deepEqual(f.values(),["225"]);
  }
  machine.vic2.regs[24]=20;assert.equal(readQbertDisplay(machine),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

function omegaSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=11;regs[24]=30;
  const base=(row,col)=>0x400+row*40+col;
  ram.set([0x3b,0,0,0,0x1d,0x0d,0x19,0x1c,0x0f,0,1,1,2,4,6,1,0x3a],base(10,11));
  ram.set([0x3b,0x12,0x13,0x27,0x1d,0x0d,0x19,0x1c,0x0f,0,1,1,5,9,6,1,0x3a],base(12,11));
  ram.set([0x3b,0x1d,0x12,0x13,0x1a,0,0,0x42],base(14,11));
  ram[base(14,27)]=0x3a;
  ram[base(9,11)]=0x41;ram[base(9,27)]=0x40;
  ram[base(15,11)]=0x3f;ram[base(15,27)]=0x3e;
  ram[0x1a]=0x50;ram[0x1b]=0x13;ram[0x24]=1;
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0}};
}
test("Omega Race only displays the selected 8K CRT's native score and high",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:omegaSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="omega-race"?["1,350","4,850"]:row.slug==="uridium"?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:8271},{format:"prg"},{id:"different-omega-race"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...omega,...change},slug:"omega-race",machine:omegaSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Omega Race rejects mismatched decimal mirror, HUD, malformed glyphs and attract",()=>{
  const machine=omegaSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:omega,slug:"omega-race",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["1,350","4,850"]);
  for(const [address,value] of [[0x1a,0x51],[0x1b,0xff],[0x24,3],[0x400+10*40+15,0],[0x400+10*40+24,11],
    [0x400+12*40+24,0],[0x400+14*40+18,0]]){
    const prior=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readOmegaRaceDisplay(machine),null,address.toString(16));f.tick();assert.deepEqual(f.values(),["—","—"]);
    machine.mem.ram[address]=prior;f.tick();f.tick();assert.deepEqual(f.values(),["1,350","4,850"]);
  }
  // Native completion has a signed -1 spare counter and no spare icons.
  machine.mem.ram[0x24]=0xff;machine.mem.ram[0x400+14*40+18]=0;
  assert.deepEqual(readOmegaRaceDisplay(machine),{score:1350,high:4850});
  machine.mem.ram.fill(1,0x400+10*40+21,0x400+10*40+27);
  machine.mem.ram[0x1a]=machine.mem.ram[0x1b]=machine.mem.ram[0x24]=machine.mem.ram[0x400+14*40+18]=0;
  assert.equal(readOmegaRaceDisplay(machine),null);
  f.tick();assert.deepEqual(f.values(),["—","—"]);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});
test("Uridium retains the confirmed game high across a repeated partial centre field",()=>{
  for(const mobile of [false,true]){
    const f=fixture(),machine=sample(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,entry:uridium,machine,slug:"uridium",isCurrent:()=>true});
    const digit=(offset,n)=>{
      machine.mem.ram[0x4800+offset]=n;
      machine.mem.ram[0x4800+offset+40]=n+128;
    };
    f.tick();assert.deepEqual(f.values(),["110","12,000"]);
    // At low PAL speed two timer ticks can sample the same changing field.
    digit(95,48);f.tick();f.tick();f.tick();
    assert.deepEqual(f.values(),["110","12,000"]);
    digit(95,1);digit(96,3);f.tick();
    assert.deepEqual(f.values(),["110","12,000"]);
    f.tick();assert.deepEqual(f.values(),["110","13,000"]);
    digit(1,48);f.tick();assert.deepEqual(f.values(),["—","—"]);
    digit(1,1);digit(96,2);f.tick();f.tick();
    assert.deepEqual(f.values(),["110","12,000"]);
    h.dispose();assert.equal(f.timers.size,0);
    assert.deepEqual(f.values(),[]);
  }
});
test("timer ticks on a single emulated PAL frame never confirm partial digits",()=>{
  const f=fixture(),machine=sample();machine.busTraceFrame=1;
  const h=mountCabinetScores({...f,machine,entry:uridium,slug:"uridium",isCurrent:()=>true});
  f.tick();f.tick();assert.deepEqual(f.values(),["—","—"]);
  machine.busTraceFrame++;f.tick();assert.deepEqual(f.values(),["110","12,000"]);
  h.dispose();
});

function wizardSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=31;regs[24]=18;
  ram[0x8d]=0x81;ram[0x8e]=0xbf;
  const base=(r,c)=>0x400+r*40+c;
  ram.set([0x7a,0x69,0x6c,0x69,0x7a],base(18,17));
  for(const r of [21,24])ram.fill(0x3d,base(r,29),base(r,39));
  for(const r of [22,23])ram[base(r,29)]=ram[base(r,38)]=0x3d;
  ram.set([0x25,0x25,0x25,3,0,0],0x22f);
  ram.set([0x12,0x10,0x10],base(22,34));
  ram.set([0x27,0x24,0x24],base(23,34));
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0}};
}
test("Wizard of Wor only displays the verified yellow native field for its selected CRT",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:wizardSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="wizard-of-wor"?["300"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    if(row.slug==="wizard-of-wor")assert.equal(panels[0].children[0].children[0].children[0].textContent,"YELLOW SCORE");
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"different-wizard-of-wor"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...wizard,...change},slug:"wizard-of-wor",machine:wizardSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Wizard of Wor withholds title, corrupted fields and unconfirmed native mirror changes",()=>{
  const machine=wizardSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:wizard,slug:"wizard-of-wor",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["300"]);
  for(const [address,value] of [[0x8d,0x78],[0x232,2],[0x7ba,0x26],[0x792,0x13],[0x400+18*40+17,0],[0x400+21*40+29,0]]){
    const old=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readWizardOfWorDisplay(machine),null,address.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[address]=old;f.tick();f.tick();assert.deepEqual(f.values(),["300"]);
  }
  // Menu can use identical numeric boxes, but not the verified native maze mode.
  machine.vic2.regs[22]=15;f.tick();assert.deepEqual(f.values(),["—"]);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const gorf=entryFor(cabinets.find(row=>row.slug==="gorf"));
function gorfSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=216;regs[24]=2;
  ram[0x0d]=1;ram[0x06]=11;ram[0x45]=7;
  ram.set([0x2f,0x21,0x2c,0x2e,0x23,0x3d,0x33,0x33,0x33,0x34,0x38,0x33],0x4001);
  ram.set([0x26,0x2f,0x21,0x2c,0x2e,0x23,0x3d],0x401b);
  ram.set([0x3e,0x3e],0x4011);
  ram.set([0x50,0x01,0x00],0xb1);
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("Gorf displays only the exact selection's locally verified score",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:gorfSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="gorf"?["150"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    if(row.slug==="gorf")assert.equal(panels[0].children[0].children[0].children[0].textContent,"GAME SCORE");
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"different-gorf"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...gorf,...change},slug:"gorf",machine:gorfSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Gorf rejects demo, missing reserves and inconsistent score glyphs",()=>{
  const machine=gorfSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:gorf,slug:"gorf",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["150"]);
  for(const [address,value] of [[0x0d,0],[0x06,0],[0x45,1],[0x4001,0],[0x401b,0],[0x400b,0x3f],[0xb1,0x51],[0xb2,0xa0],[0x4011,0],[0x4014,0x3e]]){
    const old=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readGorfDisplay(machine),null,address.toString(16));f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[address]=old;f.tick();f.tick();assert.deepEqual(f.values(),["150"]);
  }
  // Attract can have the game-mode flag and matching score HUD but zero reserves.
  machine.mem.ram.fill(0,0x4011,0x4016);
  assert.equal(readGorfDisplay(machine),null);f.tick();assert.deepEqual(f.values(),["—"]);
  machine.cia2.vicBank=0;assert.equal(readGorfDisplay(machine),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});


const tapper=entryFor(cabinets.find(row=>row.slug==="tapper"));
function tapperSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),base=0x4400;
  regs[17]=27;regs[22]=8;regs[24]=18;
  ram.set([0x90,0x8c,0x81,0x99,0x85,0x92,0xa0,0xb1,0xa0,0x95,0x90,0xae],base+960);
  ram[base+40+14]=0x37;ram[base+40+25]=0x36;
  ram[base+921]=ram[base+952]=0xac;
  ram.fill(0xa0,base,base+14);ram.fill(0xa0,base+40,base+54);
  // Observed native 150; seven-digit mirror, four glyphs per digit.
  ram.set([0,0,0,0,1,5,0],0x801);
  ram.set([0xc2,0xd2,0xca,0xda,0xc0,0xd0],base+8);
  ram.set([0xc3,0xd3,0xcb,0xdb,0xc1,0xd1],base+48);
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("Tapper uses only its exact selected CRT and actual Player 1 HUD",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:tapperSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="tapper"?["150"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    if(row.slug==="tapper")assert.equal(panels[0].children[0].children[0].children[0].textContent,"PLAYER 1");
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"different-tapper"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...tapper,...change},slug:"tapper",machine:tapperSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Tapper withholds demonstration, player two, OUT, malformed score and incomplete glyphs",()=>{
  const machine=tapperSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:tapper,slug:"tapper",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["150"]);
  for(const [address,value] of [[0x47c0,0x84],[0x47c7,0xb2],[0x47c9,0x8f],[0x806,4],[0x806,12],[0x4408,0xc4],[0x4431,0xd1],[0x4436,0x2f],[0x4400,0xc0],[0x4799,0]]){
    const old=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readTapperDisplay(machine),null,address.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[address]=old;f.tick();f.tick();assert.deepEqual(f.values(),["150"]);
  }
  machine.vic2.regs[17]=11;f.tick();assert.deepEqual(f.values(),["—"]);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

test("Tapper decoder checks the separate native 8/9 glyph block against the mirror",()=>{
  // Synthetic parser boundary only, never a game result or submitted score.
  const machine=tapperSample(),ram=machine.mem.ram;
  ram.set([0,0,0,0,0,8,9],0x801);
  ram.fill(0xa0,0x4400,0x440a);ram.fill(0xa0,0x4428,0x4432);
  ram.set([0xe0,0xf0,0xe2,0xf2],0x440a);
  ram.set([0xe1,0xf1,0xe3,0xf3],0x4432);
  assert.deepEqual(readTapperDisplay(machine),{score:89,high:null});
  ram[0x440a]=0xd0;assert.equal(readTapperDisplay(machine),null);
});

const lazarian=entryFor(cabinets.find(row=>row.slug==="lazarian"));
function lazarianSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=24;regs[24]=8;
  ram[0x20]=0x0a;ram[0x21]=4;ram[0x314]=0xf9;ram[0x315]=0x9d;
  ram.set([0x30,0x30,0x30,0x30,0x34,0x30],0x4001);
  ram.set([0xf6,0xf7,0xf8,0xf9],0x4008);
  ram.set([8,9,7,8],0x401e);ram[0x8f]=0x40;
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("Lazarian shows only the exact original CRT's actual score, not its attract HUD",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:lazarianSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="lazarian"?["40"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    if(row.slug==="lazarian")assert.equal(panels[0].children[0].children[0].children[0].textContent,"GAME SCORE");
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"different-lazarian"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...lazarian,...change},slug:"lazarian",machine:lazarianSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Lazarian clears absent live mode, headings, malformed digits, inconsistent mirror and stale owner",()=>{
  const machine=lazarianSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:lazarian,slug:"lazarian",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["40"]);
  for(const [address,value] of [[0x20,0x0e],[0x21,0],[0x314,0],[0x4008,0x60],[0x401e,0],[0x4001,0x3a],[0x4001,0x31],[0x4005,0x35],[0x8f,0xf0],[0x90,1],[0x91,1]]){
    const old=machine.mem.ram[address];machine.mem.ram[address]=value;
    assert.equal(readLazarianDisplay(machine),null,address.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[address]=old;f.tick();f.tick();assert.deepEqual(f.values(),["40"]);
  }
  machine.vic2.regs[24]=0;f.tick();assert.deepEqual(f.values(),["—"]);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});


const leMans=entryFor(cabinets.find(row=>row.slug==="le-mans"));
function leMansSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),base=0x400;
  regs[17]=16;regs[22]=24;regs[24]=30;
  ram[0x2a]=0x70;ram[0x2b]=1;ram[0x22]=0x57;
  ram.set([0x13,3,0x0f,0x12,5],base+40+33);
  ram.set([0x14,9,0x0d,5],base+160+34);
  ram.set([8,9,0x1f,0x13,3,0x0f,0x12,5],base+280+32);
  ram.set([0x13,0x10,5,5,4],base+400+33);
  ram.set([0x20,0x20,0x20,0x20,0x22,0x24,0x21],base+80+32);
  ram.set([0x20,0x20,0x20,0x26,0x28],base+200+32);
  ram[0x0a]=0x13;
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0}};
}
test("Le Mans only mounts exact 8K CRT's coherent fast-changing GAME SCORE",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:leMansSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="le-mans"?["130"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:8271},{format:"prg"},{id:"different-le-mans"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...leMans,...change},slug:"le-mans",machine:leMansSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Le Mans withholds title, stale/partial score and invalid timer; updates without duplicate samples",()=>{
  const machine=leMansSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:leMans,slug:"le-mans",machine,isCurrent:()=>current});
  assert.deepEqual(f.values(),["130"]);
  machine.mem.ram.set([0x24,0x25,0x21],0x400+80+36);machine.mem.ram[0x0a]=0x34;
  f.tick();assert.deepEqual(f.values(),["340"]);
  for(const [a,v] of [[0x12,255],[0x13,255],[0x2a,0],[0x2b,0],[0x22,0],[0x22,0x56],[0x0a,0x3a],[0x0b,1],[0x0c,1],[0x400+40+33,0],[0x400+80+36,0x2b],[0x400+80+37,0x24]]){
    const old=machine.mem.ram[a];machine.mem.ram[a]=v;assert.equal(readLeMansDisplay(machine),null,a.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);
    machine.mem.ram[a]=old;f.tick();assert.deepEqual(f.values(),["340"]);
  }
  machine.vic2.regs[17]=27;f.tick();assert.deepEqual(f.values(),["—"]);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const miner=entryFor(cabinets.find(row=>row.slug==="miner-2049er"));
function minerSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  regs[17]=27;regs[22]=8;regs[24]=140;
  ram[0xa0]=0x8b;ram[0xa1]=2;ram[0xa2]=0;
  ram.fill(0x20,0x6000,0x6028);ram.fill(0xa9,0x6028,0x63e8);
  ram[0x6005]=0x31;ram[0x6006]=0x35;ram[0x6014]=0x32;ram[0x6015]=0x38;
  ram[0x54]=1;ram[0x55]=5;
  return {mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("Miner 2049er only displays actual native play for the exact 16K CRT",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:minerSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="miner-2049er"?["15"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"different-miner"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...miner,...change},slug:"miner-2049er",machine:minerSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Miner 2049er withholds its genuine scoring demo, malformed HUD, transition and stale owner",()=>{
  const machine=minerSample(),ram=machine.mem.ram,f=fixture();let current=true;
  mountCabinetScores({...f,entry:miner,slug:"miner-2049er",machine,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["15"]);
  for(const [a,v] of [[0xa2,255],[0xa2,1],[0xa1,1],[0xa0,0],[0x6028,0x42],[0x604f,0],[0x6005,0x31+1],[0x54,2],[0x55,10],[0x6015,0x3a],[0x6014,0x34],[0x6007,0]]){
    const old=ram[a];ram[a]=v;assert.equal(readMiner2049erDisplay(machine),null,a.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);
    ram[a]=old;f.tick();f.tick();assert.deepEqual(f.values(),["15"]);
  }
  // Synthetic parser boundary only; no in-game score or progression claim.
  ram.set([0,0,1,1,1,5],0x50);
  ram.set([0x20,0x20,0x31,0x2c,0x31,0x31,0x35],0x6000);
  assert.deepEqual(readMiner2049erDisplay(machine),{score:1115,high:null});
  ram[0x6003]=0x20;assert.equal(readMiner2049erDisplay(machine),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const mutant=entryFor(cabinets.find(row=>row.slug==="attack-of-the-mutant-camels"));
function mutantSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),colorRam=new Uint8Array(1024);
  regs[17]=155;regs[22]=8;regs[24]=24;
  ram[0x25]=0;ram[0x2c]=64;ram[0x314]=0x31;ram[0x315]=0xea;
  ram.set([0x23,0x24,0x22,0x25,0x26,0x27,0x20,0x19,0x1a,0x20],0x400);
  ram.set([0x30,0x30,0x30,0x30,0x32,0x31,0x30,0x20,0x20,7,0x20,0x35,0x20],0x40a);
  colorRam.fill(7,10,17);colorRam[19]=5;
  colorRam.fill(6,120,880);ram[0x400+801]=7;colorRam[801]=5;
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:0}};
}
test("Mutant Camels exact 8K CRT local score and both layouts, no other selection",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:mutantSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="attack-of-the-mutant-camels"?["210"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:8271},{format:"prg"},{id:"other-camels"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...mutant,...change},slug:"attack-of-the-mutant-camels",machine:mutantSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Mutant Camels withholds title, zone transition, invalid grid, hidden ship and malformed HUD",()=>{
  const m=mutantSample(),f=fixture();let current=true;
  mountCabinetScores({...f,entry:mutant,slug:"attack-of-the-mutant-camels",machine:m,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["210"]);
  for(const [a,v] of [[0x25,2],[0x2c,0],[0x314,0],[0x415,0x30],[0x400,0],[0x40b,0x3a],[0x413,0],[0x400+801,0]]){
    const old=m.mem.ram[a];m.mem.ram[a]=v;assert.equal(readMutantCamelsDisplay(m),null,a.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);m.mem.ram[a]=old;f.tick();f.tick();assert.deepEqual(f.values(),["210"]);
  }
  for(const [a,v] of [[10,6],[801,0],[19,0]]){
    const old=m.mem.colorRam[a];m.mem.colorRam[a]=v;assert.equal(readMutantCamelsDisplay(m),null);
    m.mem.colorRam[a]=old;
  }
  // The actual player can move above the bottom rows (native frame 7000).
  m.mem.ram[0x400+801]=0;m.mem.colorRam[801]=6;
  m.mem.ram[0x400+281]=7;m.mem.colorRam[281]=5;
  assert.deepEqual(readMutantCamelsDisplay(m),{score:210,high:null});
  m.mem.colorRam.fill(0,120,800);assert.equal(readMutantCamelsDisplay(m),null);
  f.tick();assert.deepEqual(f.values(),["—"]);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const dk=entryFor(cabinets.find(row=>row.slug==="donkey-kong"));
test("Donkey Kong exact 16K CRT registration and unsupported selections",()=>{
  const ram=new Uint8Array(65536),regs=new Uint8Array(64);
  const m={mem:{ram},vic2:{regs},cia2:{vicBank:0x4000}};
  // No synthetic game bitmap is supplied. Actual positive decoding and
  // corrupt snapshot controls are qualified by the native replay.
  assert.equal(readDonkeyKongDisplay(m),null);
  for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:m,entry:dk,slug:"donkey-kong",isCurrent:()=>true});
    f.tick();assert.deepEqual(f.values(),["—"]);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"other-dk"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...dk,...change},slug:"donkey-kong",machine:m,isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});

const pole=entryFor(cabinets.find(row=>row.slug==="pole-position"));
function poleSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),colorRam=new Uint8Array(1024);
  regs[17]=59;regs[22]=216;regs[24]=120;colorRam.fill(6,40,160);
  for(const [a,v] of [[0x314,0x94],[0x315,0x88],[0x59,1],[0x62,0],[0x7f,0x27]])ram[a]=v;
  ram.set([0x14,0x0f,0x10],0x5c2e);ram.set([0x14,0x09,0x0d,0x05],0x5c3a);
  ram.set([0x0c,0x01,0x10],0x5c41);ram.set([0x13,0x03,0x0f,0x12,0x05],0x5c7c);
  ram.set([0x13,0x10,0x05,0x05,0x04],0x5c91);
  ram.set([0x24,0x24],0x5c63);ram.set([0x1d,0x1c,0x1c],0x5c85);
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:0x4000}};
}
test("Pole Position exact approved 16K CRT only, no separate top or rank",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:poleSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="pole-position"?["100"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","congo-bongo","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"other-pole"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...pole,...change},slug:"pole-position",machine:poleSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Pole Position withholds preparation, expired timer, malformed HUD and stale owner",()=>{
  const m=poleSample(),f=fixture(),ram=m.mem.ram;let current=true;
  mountCabinetScores({...f,entry:pole,machine:m,slug:"pole-position",isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["100"]);
  for(const [a,v] of [[0x314,0],[0x59,0],[0x62,1],[0x7f,128],[0x5c7c,0],[0x5c3a,0],[0x5c91,0],[0x5c83,0x1b],[0x5c86,0],[0x5c87,0x26],[0x5c63,0]]){
    const old=ram[a];ram[a]=v;assert.equal(readPolePositionDisplay(m),null,a.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);ram[a]=old;f.tick();f.tick();assert.deepEqual(f.values(),["100"]);
  }
  // Expired timer with retained points is not active racing.
  ram.set([0x1c,0x1c],0x5c63);assert.equal(readPolePositionDisplay(m),null);
  ram.set([0x24,0x24],0x5c63);
  m.mem.colorRam[0x85]=1;assert.equal(readPolePositionDisplay(m),null);m.mem.colorRam[0x85]=6;
  // TOP is not exposed: only the right-aligned score row is parsed.
  ram.set([0x25,0x25,0x25],0x5c35);
  assert.deepEqual(readPolePositionDisplay(m),{score:100,high:null});
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const congo=entryFor(cabinets.find(row=>row.slug==="congo-bongo"));
function congoSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),colorRam=new Uint8Array(1024);
  regs[17]=23;regs[21]=253;regs[22]=216;regs[24]=19;colorRam.fill(9,0,8);
  for(const [a,v] of [[0x314,0xd9],[0x315,0x98],[0x43,1],[0x47,1],
    [0x64,46],[0x65,1],[0x6a,1],[0x41b,0x51],[0x426,0x50],[0x427,0x51],
    [0x406,0x7f],[0x407,2]])ram[a]=v;
  ram.set([0x50,0x50,0x50,0x50,0x51,0x50],0x400);
  ram.set([0,0,0,0,1,0],0x71);
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:0}};
}
test("Congo Bongo only mounts the approved exact CRT score, no high or rank",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:congoSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="congo-bongo"?["10"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:
      ["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","bcs-quest-for-tires","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"other-congo"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...congo,...change},slug:"congo-bongo",machine:congoSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Congo Bongo validates live state, HUD mirror, spare lives and death/terminal suppression",()=>{
  const m=congoSample(),f=fixture(),ram=m.mem.ram;let current=true;
  mountCabinetScores({...f,entry:congo,slug:"congo-bongo",machine:m,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["10"]);
  for(const [a,v] of [[0x43,0],[0x47,2],[0x64,0],[0x65,0],[0x66,1],[0x6a,255],
    [0x314,0],[0x41b,0],[0x427,0x52],[0x405,0x5a],[0x404,0x52],[0x75,2],[0x406,2]]){
    const old=ram[a];ram[a]=v;assert.equal(readCongoBongoDisplay(m),null,a.toString(16));
    f.tick();assert.deepEqual(f.values(),["—"]);ram[a]=old;f.tick();f.tick();assert.deepEqual(f.values(),["10"]);
  }
  m.vic2.regs[21]=1;assert.equal(readCongoBongoDisplay(m),null);
  f.tick();assert.deepEqual(f.values(),["—"]);m.vic2.regs[21]=253;
  m.mem.colorRam[4]=1;assert.equal(readCongoBongoDisplay(m),null);m.mem.colorRam[4]=9;
  // Both observed raster states and a last active life (zero spares).
  m.vic2.regs[17]=151;ram[0x6a]=0;ram[0x406]=2;
  assert.deepEqual(readCongoBongoDisplay(m),{score:10,high:null});
  // Synthetic decoder control only; does not assert a player attained this value.
  ram.set([0x51,0x52,0x53,0x54,0x55,0x56],0x400);
  ram.set([1,2,3,4,5,6],0x71);
  assert.deepEqual(readCongoBongoDisplay(m),{score:123456,high:null});
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const bc=entryFor(cabinets.find(row=>row.slug==="bcs-quest-for-tires"));
function bcSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),colorRam=new Uint8Array(1024);
  regs[17]=27;regs[21]=7;regs[22]=224;regs[24]=21;
  ram[0x314]=0x32;ram[0x315]=0x92;colorRam.fill(1,840,960);
  const code=s=>Array.from(s,c=>/[A-Z]/.test(c)?c.charCodeAt(0)-64:c.charCodeAt(0));
  for(const [offset,line] of [[840,"        WHEELS SPEED  SCORE  HIGH-SCORE "],
    [880," PLAYER1  01     10   00020    000030   "],[920," PLAYER2  00          00000             "]])
    ram.set(code(line),0x400+offset);
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:0}};
}
test("BC's Quest for Tires is exact approved single-player CRT only",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:bcSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="bcs-quest-for-tires"?["20"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:
      ["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","arkanoid","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:16463},{format:"prg"},{id:"other-bc"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...bc,...change},slug:"bcs-quest-for-tires",machine:bcSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("BC's Quest for Tires requires coherent active HUD and never displays retained high",()=>{
  const m=bcSample(),f=fixture(),ram=m.mem.ram;let current=true;
  mountCabinetScores({...f,entry:bc,slug:"bcs-quest-for-tires",machine:m,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["20"]);
  for(const [a,v] of [[0x314,0],[0x400+862,32],[0x400+881,32],[0x400+897,1],
      [0x400+902,58],[0x400+891,53],[0x400+942,49],[0x400+930,49]]){
    const old=ram[a];ram[a]=v;assert.equal(readBCQuestDisplay(m),null);
    f.tick();assert.deepEqual(f.values(),["—"]);ram[a]=old;f.tick();f.tick();assert.deepEqual(f.values(),["20"]);
  }
  ram.set([7,1,13,5],0x400+896);
  f.tick();assert.deepEqual(f.values(),["—"]);
  ram.set([32,49,48,32],0x400+896);
  ram.fill(48,0x400+902,0x400+907);
  f.tick();f.tick();assert.deepEqual(f.values(),["0"]);
  assert.deepEqual(readBCQuestDisplay(m),{score:0,high:null});
  m.vic2.regs[21]=31;ram[0x400+891]=48;
  assert.deepEqual(readBCQuestDisplay(m),{score:0,high:null});
  m.mem.colorRam[902]=0;assert.equal(readBCQuestDisplay(m),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const arkanoid=entryFor(cabinets.find(row=>row.slug==="arkanoid"));
function arkanoidSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),colorRam=new Uint8Array(1024);
  regs[17]=27;regs[21]=252;regs[22]=24;regs[24]=2;ram[9]=255;ram[0x10]=0xda;
  for(const [offset,glyphs] of [[149,[8,9,7,8,28,28,19,3,15,18,5]],
    [352,[19,3,15,18,5]],[431,[12,9,22,5,19]],[471,[18,15,21,14,4]],
    [712,[19,3,15,18,5]],[791,[12,9,22,5,19]],[831,[18,15,21,14,4]]])
    ram.set(glyphs,0xc000+offset);
  for(const [offset,values] of [[391,[48,48,48,48,49,49,48]],[438,[52]],[477,[48,49]],
    [751,[48,48,48,48,48,48,48]],[798,[28]],[837,[48,49]]])ram.set(values,0xc000+offset);
  colorRam.fill(1,391,398);
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:0xc000}};
}
test("Arkanoid only reads the approved exact banked CRT player-one HUD",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:arkanoidSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();assert.deepEqual(f.values(),row.slug==="arkanoid"?["110"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:
      ["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","commando",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:90351},{format:"prg"},{id:"other-arkanoid"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...arkanoid,...change},slug:"arkanoid",machine:arkanoidSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);
    assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Arkanoid suppresses retained terminal points, other rounds, multiplayer and malformed HUD",()=>{
  const m=arkanoidSample(),f=fixture(),ram=m.mem.ram;let current=true;
  mountCabinetScores({...f,entry:arkanoid,slug:"arkanoid",machine:m,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["110"]);
  for(const [a,v] of [[9,0],[0x10,0],[0xc000+352,0],[0xc000+391,58],
      [0xc000+438,53],[0xc000+478,50],[0xc000+751,49],[0xc000+798,49]]){
    const old=ram[a];ram[a]=v;assert.equal(readArkanoidDisplay(m),null);
    f.tick();assert.deepEqual(f.values(),["—"]);ram[a]=old;f.tick();f.tick();assert.deepEqual(f.values(),["110"]);
  }
  // Last live ball can have zero spare lives; terminal state remains distinct.
  ram[0xc000+438]=48;m.vic2.regs[21]=255;
  assert.deepEqual(readArkanoidDisplay(m),{score:110,high:null});
  ram[9]=0;f.tick();assert.deepEqual(f.values(),["—"]);
  ram[9]=255;ram.fill(48,0xc000+391,0xc000+398);
  f.tick();f.tick();assert.deepEqual(f.values(),["0"]);
  m.mem.colorRam[391]=0;assert.equal(readArkanoidDisplay(m),null);
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

const commando=entryFor(cabinets.find(row=>row.slug==="commando"));
function commandoSample(){
  const ram=new Uint8Array(65536),regs=new Uint8Array(64),colorRam=new Uint8Array(1024);
  regs[17]=23;regs[21]=255;regs[22]=216;regs[24]=132;
  ram[0x314]=0x4c;ram[0x315]=0x41;colorRam.fill(1,840,880);
  ram[0x4f8]=0x12;ram[0x4ff]=5;ram[0x500]=3;
  ram.set([0x6d,0x5d,0x69,0x6c,0x5f,0x20,0x21,0x21,0x22,0x23,
    0x21,0x21,0x20,0x20,0x20,0x3c,0x3f,0x21,0x26,0x20,
    0x20,0x67,0x5f,0x68,0x20,0x21,0x24,0x20,0x20,0x20,
    0x20,0x62,0x63,0x20,0x21,0x21,0x2a,0x21,0x21,0x21],0xe348);
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:0xc000}};
}
test("Commando only registers its exact approved Magic Desk conversion",()=>{
  for(const row of cabinets)for(const mobile of [true,false]){
    const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1);
    const h=mountCabinetScores({panels,machine:commandoSample(),entry:entryFor(row),slug:row.slug,isCurrent:()=>true});
    f.tick();
    assert.deepEqual(f.values(),row.slug==="commando"?["1,200"]:["uridium","omega-race"].includes(row.slug)?["—","—"]:
      ["defender","pitfall","q-bert","wizard-of-wor","gorf","tapper","lazarian","le-mans","miner-2049er","attack-of-the-mutant-camels","donkey-kong","pole-position","congo-bongo","bcs-quest-for-tires","arkanoid",...batch2,...batch3].includes(row.slug)?["—"]:["NOT TRACKED"],row.slug);
    h.dispose();assert.equal(f.timers.size,0);assert.deepEqual(f.values(),[]);
  }
  for(const change of [{sha256:"0".repeat(64)},{bytes:90351},{format:"prg"},{id:"other-commando"},{approved:false}]){
    const f=fixture(),h=mountCabinetScores({...f,entry:{...commando,...change},slug:"commando",machine:commandoSample(),isCurrent:()=>true});
    assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
  }
});
test("Commando withholds malformed raster HUD and inconsistent or terminal native state",()=>{
  const m=commandoSample(),f=fixture(),r=m.mem.ram;let current=true;
  mountCabinetScores({...f,entry:commando,slug:"commando",machine:m,isCurrent:()=>current});
  f.tick();assert.deepEqual(f.values(),["1,200"]);
  for(const [a,v] of [[0x314,0],[0xe348,32],[0xe34e,0x2b],[0xe350,0x21],
    [0x4f8,0x1a],[0x4f7,1],[0x4f9,1],[0x4ff,9],[0x500,0],[0xe352,0x20],[0xe362,0x21]]){
    const old=r[a];r[a]=v;assert.equal(readCommandoDisplay(m),null);
    f.tick();assert.deepEqual(f.values(),["—"]);r[a]=old;f.tick();f.tick();assert.deepEqual(f.values(),["1,200"]);
  }
  m.mem.colorRam[846]=0;assert.equal(readCommandoDisplay(m),null);m.mem.colorRam[846]=1;
  m.vic2.regs[24]=128;assert.equal(readCommandoDisplay(m),null);m.vic2.regs[24]=132;
  r[0x4f8]=0;r.fill(0x21,0xe34e,0xe354);
  f.tick();f.tick();assert.deepEqual(f.values(),["0"]);
  assert.deepEqual(readCommandoDisplay(m),{score:0,high:null});
  current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
});

function batchSample(slug){
  const ram=new Uint8Array(65536),colorRam=new Uint8Array(1024),regs=new Uint8Array(64);
  const bomb=slug==="bomb-jack",base=bomb?0x5000:0x400;
  regs[17]=27;
  regs[21]=bomb?255:15;regs[22]=bomb?216:8;regs[24]=bomb?66:30;
  regs[32]=bomb?0:6;regs[33]=bomb?0:1;
  ram.set(bomb?[45,22]:[255,255],0x314);
  if(bomb){
    ram.set([0,5,0x90],0x122f);colorRam.fill(1,192,198);
    ram.set([11,20,15,17,14],base+112);ram.set([0,0,0,5,9,0],base+192);
    ram.set([17,15,18,16,13,32,0,1],base+351);ram.set([19,12,32,11,20,15,17,14],base+471);
  }else{
    ram[0x209]=6;colorRam.fill(6,223,231);
    ram.set([20,9,13,5,32,58],base+43);ram.set([19,3,15,18,5],base+183);
    ram.set([32,32,32,32,32,49,48,48],base+223);
    ram.set([14,5,24,20],base+352);ram.set([13,5,1,12],base+392);
    ram.set([72,73],base+451);ram.set([74,75],base+491);
    ram.set([18,15,21,14,4],base+752);ram[base+796]=49;
  }
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:bomb?0x4000:0}};
}
for(const slug of batch2){
  const entry=entryFor(cabinets.find(row=>row.slug===slug)),bomb=slug==="bomb-jack";
  const read=bomb?readBombJackDisplay:readRadarRatRaceDisplay,score=bomb?590:100;
  test(slug+" requires the exact approved cartridge and releases both layouts",()=>{
    for(const change of [{sha256:"0".repeat(64)},{bytes:entry.bytes-1},{id:"other"},{format:"prg"},{approved:false}]){
      const f=fixture(),h=mountCabinetScores({...f,entry:{...entry,...change},slug,machine:batchSample(slug),isCurrent:()=>true});
      assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
    }
    for(const mobile of [true,false]){
      const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1),machine=batchSample(slug);
      let current=true;
      mountCabinetScores({panels,entry,slug,machine,isCurrent:()=>current});
      assert.deepEqual(f.values(),["—"]);f.tick();assert.deepEqual(f.values(),[String(score)]);
      machine.mem.ram[bomb?0x314:0x209]=bomb?0x8c:1;f.tick();assert.deepEqual(f.values(),["—"]);
      current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
    }
  });
  test(slug+" rejects partial digits, stale state and unsupported rounds",()=>{
    const m=batchSample(slug),ram=m.mem.ram;
    assert.deepEqual(read(m),{score,high:null});
    for(const [a,v] of bomb?
      [[0x314,140],[0x315,9],[0x122f,10],[0x1231,0x80],[0x5000+192,10],[0x5000+358,2],[0x5000+112,0]]:
      [[0x209,1],[0x400+451,92],[0x400+491,61],[0x400+796,50],[0x400+227,48],
        [0x400+225,49],[0x400+228,58],[0x400+229,32],[0x400+230,49],[0x400+183,0]]){
      const old=ram[a];ram[a]=v;assert.equal(read(m),null,a.toString(16));ram[a]=old;
    }
    m.mem.colorRam[bomb?197:230]=0;assert.equal(read(m),null);
    assert.equal(read(null),null);
  });
}

function batch3Sample(bruce){
  const ram=new Uint8Array(65536),colorRam=new Uint8Array(1024),regs=new Uint8Array(64);
  regs[17]=27;regs[21]=bruce?19:255;regs[22]=bruce?24:216;regs[24]=bruce?50:82;
  if(bruce){
    ram[0x104]=1;ram[0x10d]=44;ram[0x10e]=1;
    ram.set([0,4,1],0x4375);
    ram.set([17,53,48,0,16,16,17,16,18,21,0,0,52,47,48,0],0x8c00+44);
    ram.set([25,25,25,25,25,25,0,0,38,33,44,44,51,0,16,20],0x8c00+60);
  }else{
    ram.set([136,40,255],0x12);ram[0xab]=8;ram[0x409]=ram[0x10]=1;
    ram.set([0,0x10,0x34],0x400);
    const base=0x5400;
    ram.set([1,53,48],base+195);ram.set([32,32,1,0,3,4,0],base+233);
    colorRam.fill(5,233,240);ram.set([32,29,29],base+317);
    ram.set([2,53,48],base+475);ram.set([32,32,32,32,32,0,0],base+513);
    ram.set([52,47,48],base+755);ram.set([35,50,37,36,41,52,51],base+953);ram[base+996]=9;
  }
  return {mem:{ram,colorRam},vic2:{regs},cia2:{vicBank:bruce?0x8000:0x4000}};
}
for(const slug of batch3){
  const entry=entryFor(cabinets.find(row=>row.slug===slug)),bruce=slug==="bruce-lee";
  const read=bruce?readBruceLeeDisplay:readBubbleBobbleDisplay,score=bruce?1025:10340;
  test(slug+" binds player one to the approved CRT and clears on a state change",()=>{
    for(const change of [{bytes:entry.bytes-1},{sha256:"0".repeat(64)},{id:"other"},{format:"prg"},{approved:false}]){
      const f=fixture(),h=mountCabinetScores({...f,entry:{...entry,...change},slug,machine:batch3Sample(bruce),isCurrent:()=>true});
      assert.deepEqual(f.values(),change.approved===false?[]:["NOT TRACKED"]);assert.equal(f.timers.size,0);h?.dispose();
    }
    for(const mobile of [true,false]){
      const f=fixture(),panels=mobile?f.panels:f.panels.slice(0,1),machine=batch3Sample(bruce);
      let current=true;
      mountCabinetScores({panels,entry,slug,machine,isCurrent:()=>current});
      assert.deepEqual(f.values(),["—"]);f.tick();assert.deepEqual(f.values(),[bruce?"1,025":"10,340"]);
      machine.mem.ram[bruce?0x105:0x12]=bruce?1:135;f.tick();assert.deepEqual(f.values(),["—"]);
      current=false;f.tick();assert.deepEqual(f.values(),[]);assert.equal(f.timers.size,0);
    }
  });
  test(slug+" rejects attract, multiplayer, stale totals and incomplete HUD writes",()=>{
    const m=batch3Sample(bruce),ram=m.mem.ram;
    assert.deepEqual(read(m),{score,high:null});
    for(const [a,v] of bruce?
      [[0x104,0],[0x105,1],[0x10d,0],[0x10e,0],[0x4377,2],[0x8c00+48,26],[0x8c00+75,16],[0x8c00+56,0]]:
      [[0xab,7],[0x12,135],[0x13,100],[0x10,3],[0x409,2],[0x402,0x3a],[0x5400+233,0],
       [0x5400+236,32],[0x5400+239,1],[0x5400+317,45],[0x5400+519,3],[0x5400+996,8]]){
      const old=ram[a];ram[a]=v;assert.equal(read(m),null,a.toString(16));ram[a]=old;
    }
    const color=bruce?48:233;m.mem.colorRam[color]=1;assert.equal(read(m),null);
    m.mem.colorRam[color]=bruce?0:5;
    if(bruce)ram.fill(0,0x8c00+44,0x8c00+48);
    else{
      m.vic2.regs[24]=64;assert.equal(read(m),null);
      ram.copyWithin(0x5000,0x5400,0x5800);
    }
    assert.deepEqual(read(m),{score,high:null});
    assert.equal(read(null),null);
  });
}
