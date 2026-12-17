import test from 'node:test';
import assert from 'node:assert/strict';
import {stairsInput} from '../scripts/high-score-arena/aztec-stairs-input-policy.mjs';
function sample(){
 const ram=new Uint8Array(65536),regs=new Uint8Array(64);
 ram[3]=0x32;ram[8]=1;ram.set(Uint8Array.from('f818b56069109560b56169009561b56269009562b56369009563'.match(/../g),x=>parseInt(x,16)),0x1456);
 regs[0x11]=18;regs[0x16]=216;regs[0x18]=30;regs[0x15]=0x37;regs[8]=regs[10]=174;regs[9]=155;regs[11]=176;
 return {ram,regs,screenBase:0x400};
}
test('stairs policy uses only ordinary left/right or neutral',()=>{
 const x=sample();assert.equal(stairsInput({...x,target:80}),4);assert.equal(stairsInput({...x,target:268}),8);assert.equal(stairsInput(x),0);
 x.regs[0]=174;x.regs[1]=100;assert.equal(stairsInput(x),4);
});
test('stairs policy excludes unknown stage, two-player, fifth loss, wrong code or mode',()=>{
 for(const alter of [x=>x.ram[3]=0x33,x=>x.ram[8]=2,x=>x.ram[2]=5,x=>x.ram[0x1456]^=1,x=>x.regs[0x18]=20,x=>x.regs[10]=100]){const x=sample();alter(x);assert.equal(stairsInput({...x,target:80}),0);}
});

test('experimental hold-safe route stays in safe position and evades without crossing another block',()=>{
 const x=sample();x.regs[0]=236;x.regs[1]=100;
 assert.equal(stairsInput({...x,target:300,strategy:'hold-safe'}),0);
 x.regs[0]=174;x.regs[2]=112;x.regs[3]=100;
 assert.equal(stairsInput({...x,target:80,strategy:'hold-safe'}),8);
 assert.equal(stairsInput({...x,strategy:'unknown'}),0);
});

test('gap escape finds a reachable narrow gap when the discrete lane policy freezes',()=>{
 const x=sample();x.regs[0]=112;x.regs[1]=100;x.regs[2]=174;x.regs[3]=100;x.regs[4]=236;x.regs[5]=100;
 assert.equal(stairsInput({...x,clearance:36,strategy:'hold-safe'}),0);
 assert.equal(stairsInput({...x,clearance:36,strategy:'gap-escape',target:112}),4);
 assert.equal(stairsInput({...x,clearance:36,strategy:'gap-escape',target:268}),8);
 x.regs[8]=x.regs[10]=144;
 assert.equal(stairsInput({...x,clearance:36,strategy:'gap-escape'}),0,'do not leave maximal narrow gap');
 x.regs[8]=x.regs[10]=48;
 assert.equal(stairsInput({...x,clearance:36,strategy:'gap-escape'}),0,'stay when safe');
 x.ram[8]=2;assert.equal(stairsInput({...x,strategy:'gap-escape'}),0);
});

test('overlapping neighbours remain barriers on both sides of an escape gap',()=>{
 const x=sample();x.regs[0]=112;x.regs[1]=100;x.regs[2]=174;x.regs[3]=100;x.regs[4]=236;x.regs[5]=100;
 for(const target of [48,300]){
  x.regs[8]=x.regs[10]=128;
  assert.equal(stairsInput({...x,clearance:36,strategy:'gap-escape',target}),8);
  x.regs[8]=x.regs[10]=160;
  assert.equal(stairsInput({...x,clearance:36,strategy:'gap-escape',target}),4);
  x.regs[8]=x.regs[10]=144;
  assert.equal(stairsInput({...x,clearance:36,strategy:'gap-escape',target}),0);
 }
});

test('timed crossing permits an early escape but not a late crossing using observed restart geometry',()=>{
 const x=sample();x.regs[0]=48;x.regs[1]=14;x.regs[2]=96;x.regs[3]=18;x.regs[4]=160;x.regs[5]=22;x.regs[8]=x.regs[10]=144;
 assert.equal(stairsInput({...x,target:268,clearance:36,strategy:'timed-cross'}),8,'early escape across distant block');
 x.regs[1]=105;x.regs[3]=135;x.regs[5]=165;x.regs[8]=x.regs[10]=128;
 assert.equal(stairsInput({...x,target:268,clearance:36,strategy:'timed-cross'}),0,'late crossing must remain blocked');
 x.regs[8]=x.regs[10]=200;x.regs[0x10]=0x30;x.regs[8]=x.regs[10]=12;
 assert.equal(stairsInput({...x,target:268,clearance:36,strategy:'timed-cross'}),0,'safe preferred lane stays still');
 x.ram[8]=2;assert.equal(stairsInput({...x,target:268,strategy:'timed-cross'}),0,'no two-player input');
});
