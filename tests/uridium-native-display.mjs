// Run from the repository root. Only normal PAL frames and joystick inputs.
// No score injections, saved games, accounts or score services.
import {C64Machine} from '../js/ccg-c64/core/machine.js';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const romNames={kernal:"kernal-901227-03.bin",basic:"basic-901226-01.bin",charRom:"chargen-901225-01.bin"};
const roms=Object.fromEntries(Object.entries(romNames).map(([key,name])=>[key,new Uint8Array(readFileSync("emulator/c64/firmware/"+name))]));
const crt=new Uint8Array(readFileSync("emulator/c64/media/cartridge-replacements/uridium-14770873b1ee.crt"));
assert.equal(createHash('sha256').update(crt).digest('hex'),'14770873b1ee255fed185d4ff9b1ca90474c7a6c8fa03d5f552bb8b17631c29e');
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
import {readUridiumDisplay,mountCabinetScores} from '../js/ccg-c64/artwork/cabinet-scores.mjs';
const expected=new Map([[560,null],[780,{score:0,high:null}],[950,{score:0,high:null}],
  [1000,{score:0,high:12000}],[1084,{score:10,high:12000}],[1164,{score:110,high:null}]]);
// Exercise the actual score owner against the native machine, including
// repeated timer samples before any new PAL frame on slower devices.
const entry=JSON.parse(readFileSync("emulator/c64/library.json")).entries.find(e=>e.id==="owner-crt-more-uridium-14770873b1ee");
assert.ok(entry?.approved);
assert.equal(entry.bytes,crt.length);
assert.equal(entry.sha256,createHash("sha256").update(crt).digest("hex"));
const rows=JSON.parse(readFileSync("emulator/c64/desktop-cabinets.json")).entries;
assert.ok(rows.some(row=>row.slug==="uridium"&&row.entryId===entry.id&&row.sha256===entry.sha256&&row.approved));
function mount(mobile){
 const timers=new Set();
 const doc={defaultView:{setTimeout(fn){timers.add(fn);return fn},clearTimeout(fn){timers.delete(fn)}},
  createElement(){return {ownerDocument:doc,children:[],append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}},
   remove(){this.parent.children=this.parent.children.filter(n=>n!==this)}}}};
 const panels=Array.from({length:mobile?2:1},()=>doc.createElement());
 const handle=mountCabinetScores({entry,slug:"uridium",machine:m,panels,isCurrent:()=>true});
 return {handle,timers,values:()=>panels.flatMap(panel=>panel.children.map(box=>box.children[0].children[1].textContent)),
  tick:()=>{for(const fn of [...timers]){timers.delete(fn);fn()}}};
}
const mounts=[mount(false),mount(true)],scores=new Set(),sparse=mount(true);
const held=new Map([[560,["—","—"]],[999,["—","—"]],[1000,["0","12,000"]],
 [1084,["0","12,000"]],[1085,["10","12,000"]],[1164,["10","12,000"]],[1165,["110","12,000"]]]);
let hasHigh=false;
for(let i=1;i<=1420;i++){
 m.joyPort2=i>=700&&i<706?0xef:i<1000?0xff:(i%8<4?0xef:0xff)&(i<1320?0xf7:0xff);
 assert.equal(m.runFrame(),true);
 const value=readUridiumDisplay(m);
 if(expected.has(i))assert.deepEqual(value,expected.get(i),"native frame "+i);
 for(const x of mounts){
  x.tick();const score=x.values();
  x.tick();assert.deepEqual(x.values(),score,"duplicate timer sample on frame "+i);
 }
 if(held.has(i)){sparse.tick();sparse.tick();sparse.tick();assert.deepEqual(sparse.values(),held.get(i),"focused browser replay hold at frame "+i);}
 const desktop=mounts[0].values();assert.deepEqual(mounts[1].values(),desktop,"layout agreement on frame "+i);
 if(desktop[0]!=="—")scores.add(desktop[0]);
 if(desktop[1]==="12,000")hasHigh=true;
 if(hasHigh&&value)assert.equal(desktop[1],"12,000","retention on valid HUD frame "+i);
}
assert.ok(hasHigh,"native high was never confirmed");
for(const n of ["0","10","110"])assert.ok(scores.has(n),"native mounted score "+n);
m.reset();assert.equal(m.runFrame(),true);assert.equal(readUridiumDisplay(m),null);
for(const x of [...mounts,sparse]){x.tick();assert.deepEqual(x.values(),["—","—"]);x.handle.dispose();assert.equal(x.timers.size,0);assert.deepEqual(x.values(),[]);}
console.log("Exact Uridium cartridge: 1,420 PAL frames, mounted desktop and portrait P1 0 → 10 → 110; game high 12,000 retained across valid HUD and repeated same-frame ticks, reset/disposal clear");
