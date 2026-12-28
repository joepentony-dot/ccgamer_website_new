// Run from the repository root. Only normal PAL frames and joystick inputs.
// No score injections, saved games, accounts or score services.
import {C64Machine} from '../js/ccg-c64/core/machine.js';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const romNames={kernal:"kernal-901227-03.bin",basic:"basic-901226-01.bin",charRom:"chargen-901225-01.bin"};
const roms=Object.fromEntries(Object.entries(romNames).map(([key,name])=>[key,new Uint8Array(readFileSync("emulator/c64/firmware/"+name))]));
const crt=new Uint8Array(readFileSync("emulator/c64/media/cartridge-replacements/uridium-14770873b1ee.crt"));
assert.equal(createHash('sha256').update(crt).digest('hex'),'14770873b1ee255fed185d4ff9b1ca90474c7a6c8fa03d5f552bb8b17631c29e');
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
import {readUridiumDisplay} from '../js/ccg-c64/artwork/cabinet-scores.mjs';
const expected=new Map([[560,null],[780,{score:0,high:null}],[950,{score:0,high:null}],
  [1000,{score:0,high:12000}],[1084,{score:10,high:12000}],[1164,{score:110,high:null}]]);
for(let i=1;i<=1164;i++){
 m.joyPort2=i>=700&&i<706?0xef:i<1000?0xff:(i%8<4?0xef:0xff)&(i<1320?0xf7:0xff);
 assert.equal(m.runFrame(),true);
 const value=readUridiumDisplay(m);
 if(expected.has(i))assert.deepEqual(value,expected.get(i),"native frame "+i);
}
console.log("Exact Uridium cartridge: intro excluded, P1 0 → 10 → 110 and game high 12,000");
