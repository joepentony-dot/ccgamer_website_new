import test from 'node:test';
import assert from 'node:assert/strict';
import {gauntletInput} from '../scripts/high-score-arena/aztec-gauntlet-input-policy.mjs';
function sample(direction,height,x,lead=80){
 const ram=new Uint8Array(65536),regs=new Uint8Array(64);
 const code='ad1bd42904d008a9ce8d07d04c9e63a9e08d07d04c9e63ad1bd42908d008a9ce8d05d04c9e63a9e08d05d0';
 ram.set(Uint8Array.from(code.match(/../g),b=>parseInt(b,16)),0x6373);
 ram[8]=1;ram[0x20]=direction;regs[0x11]=27;regs[0x16]=216;regs[0x18]=30;regs[0x15]=15;regs[0]=168;
 const s=direction===1?2:3;regs[s*2]=x&255;regs[s*2+1]=height;if(x>255)regs[0x10]|=1<<s;
 return {ram,regs,screenBase:0x400,lead};
}
test('normal duck/jump responds to original high and low spear coordinates',()=>{
 for(const dir of [1,2])for(const [h,mask] of [[0xce,2],[0xe0,1]])assert.equal(gauntletInput(sample(dir,h,dir===1?130:206)),mask);
});
test('far or departed spear stays neutral, including high-bit positions',()=>{
 for(const x of [10,200,350])assert.equal(gauntletInput(sample(1,0xce,x)),0);
 assert.equal(gauntletInput(sample(2,0xe0,130)),0);
 assert.equal(gauntletInput(sample(2,0xe0,300,140)),1);
});
test('wrong program bytes, mode, players, death count and sprite height refuse policy',()=>{
 for(const change of [s=>s.ram[0x6373]^=1,s=>s.ram[8]=2,s=>s.ram[2]=5,s=>s.regs[0x18]=20,s=>s.regs[5]=0,s=>s.regs[0x15]=0]){
  const s=sample(1,0xce,130);change(s);assert.equal(gauntletInput(s),0);
 }
});
