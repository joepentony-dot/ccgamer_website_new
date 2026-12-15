import test from 'node:test';
import assert from 'node:assert/strict';
import {getFutureCabinetProfile,verifyFutureCabinetMedia,mountFutureCabinet} from '../js/ccg-c64/arena/view/future-cabinet.mjs';
const aztec='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const paradroid='996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8';
const entry=(key,title,sha256)=>({id:`owner-crt-more-${key}`,title,format:'crt',filename:`${key}.crt`,url:`/emulator/c64/media/cartridge-replacements/${key}.crt`,bytes:65728,sha256,approved:true});
const a=entry('aztec-challenge','Aztec Challenge',aztec),p=entry('paradroid','Paradroid',paradroid);
const bytes=new Uint8Array(65728);
// Digest stubs test control flow; original cartridge execution is not tested here.
const digest=hex=>({digest:async()=>Uint8Array.from(hex.match(/../g),v=>parseInt(v,16)).buffer});
function fake(){const attrs=new Map();let removes=0;const panels=[];const node=()=>({textContent:"",children:[],removed:false,append(...items){this.children.push(...items)},remove(){this.removed=true},setAttribute(){}});const doc={createElement:node};return {panels,stage:{append(...items){panels.push(...items)},ownerDocument:doc,hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)},load:async()=>({remove(){removes++;}}),get removes(){return removes;}};}
test('only the two exact catalogue identities match',()=>{assert.equal(getFutureCabinetProfile(a).key,'aztec-challenge');assert.equal(getFutureCabinetProfile(p).key,'paradroid');for(const field of Object.keys(a))assert.equal(getFutureCabinetProfile({...a,[field]:null}),null,field);assert.equal(getFutureCabinetProfile({...p,title:'Paradroid - Competition Edition'}),null);});
test('both expected digests pass, incorrect digests and sizes fail',async()=>{assert.equal((await verifyFutureCabinetMedia(a,bytes,digest(aztec))).key,'aztec-challenge');assert.equal((await verifyFutureCabinetMedia(p,bytes,digest(paradroid))).key,'paradroid');assert.equal(await verifyFutureCabinetMedia(p,bytes,digest(aztec)),null);assert.equal(await verifyFutureCabinetMedia(a,new Uint8Array(1),digest(aztec)),null);assert.equal(await verifyFutureCabinetMedia(a,bytes,globalThis.crypto.subtle),null);});
test('missing or throwing crypto fails closed',async()=>{assert.equal(await verifyFutureCabinetMedia(a,bytes,null),null);assert.equal(await verifyFutureCabinetMedia(a,bytes,{digest(){throw Error('failure');}}),null);});
test('mount and idempotent cleanup for both cabinets',async()=>{for(const e of [a,p]){const f=fake();const c=await mountFutureCabinet({...f,entry:e,bytes,subtle:digest(e.sha256),isCurrent:()=>true});assert.equal(f.stage.getAttribute('data-ccg-arena-frame'),getFutureCabinetProfile(e).key);c.observe();c.dispose();c.dispose();assert.equal(f.stage.hasAttribute('data-ccg-arena-frame'),false);assert.equal(f.removes,1);}});
test('stale mount after verification does not load styles',async()=>{const f=fake();let current=true;let loads=0;const c=await mountFutureCabinet({...f,entry:a,bytes,isCurrent:()=>current,subtle:{digest:async()=>{current=false;return digest(aztec).digest();}},load:async()=>{loads++;}});assert.equal(c,null);assert.equal(loads,0);});
test('stale mount after stylesheet load removes its own style',async()=>{const f=fake();let current=true;const c=await mountFutureCabinet({...f,entry:a,bytes,isCurrent:()=>current,subtle:digest(aztec),load:async()=>{current=false;return f.load();}});assert.equal(c,null);assert.equal(f.removes,1);assert.equal(f.stage.hasAttribute('data-ccg-arena-frame'),false);});
test('existing cabinet untouched and stylesheet failure safe',async()=>{const f=fake();f.stage.setAttribute('data-ccg-arena-frame','dropzone');assert.equal(await mountFutureCabinet({...f,entry:a,bytes,subtle:digest(aztec),isCurrent:()=>true}),null);assert.equal(f.stage.getAttribute('data-ccg-arena-frame'),'dropzone');assert.equal(f.removes,1);const g=fake();assert.equal(await mountFutureCabinet({...g,entry:p,bytes,subtle:digest(paradroid),isCurrent:()=>true,load:async()=>null}),null);assert.equal(g.stage.hasAttribute('data-ccg-arena-frame'),false);});

// Synthetic screen fixtures check the decoder and display contract only.
// Original cartridge evidence is qualified separately; no submitted scores.
function aztecFrame(score=80,players=1,p2=0){
 const ram=new Uint8Array(65536);ram[8]=players;
 const put=(row,col,str)=>{for(let i=0;i<str.length;i++){const n=str.charCodeAt(i);ram[0x400+row*40+col+i]=n>=65&&n<=90?n-64:n;}};
 for(const [slot,col,value] of [[1,2,score],[2,28,p2]]){
  put(3,col,"PLAYER "+slot);put(5,col,"LEVEL    1");put(7,col,"PHASE    1");put(10,col,"SCORE");put(12,col,String(value).padStart(8,"0"));
 }
 return ram;
}
test('local score updates only from readable frames and retains last read without ranked submission',async()=>{
 const f=fake(),ram=aztecFrame(),regs=new Uint8Array(64);
 regs[0x11]=0x1b;regs[0x16]=0xc8;regs[0x18]=0x14;
 const machine={mem:{ram},vic2:{regs},cia2:{vicBank:0}};
 const c=await mountFutureCabinet({...f,entry:a,bytes,subtle:digest(aztec),isCurrent:()=>true,getMachine:()=>machine});
 const [panel,board]=f.panels;assert.equal(panel.children[1].textContent,"—");
 c.observe(ram,{ran:true});assert.equal(panel.children[1].textContent,"—");
 c.observe(ram,{ran:true});assert.equal(panel.children[1].textContent,"80");
 assert.equal(panel.children[0].textContent,"LAST SCORECARD");
 assert.equal(board.children[1].textContent,"LEADERBOARD PENDING");
 regs[0x18]=0x1e;c.observe(ram,{ran:true});assert.equal(panel.children[1].textContent,"80");
 assert.equal(panel.children[2].textContent,"LAST READ · NOT SUBMITTED");
 regs[0x18]=0x14;ram.set(aztecFrame(40,2,60));c.observe(ram,{ran:true});c.observe(ram,{ran:true});
 assert.equal(panel.children[1].textContent,"40 / 60");assert.equal(panel.children[0].textContent,"PLAYER 1 / PLAYER 2");
 c.dispose();assert.equal(panel.removed,true);assert.equal(board.removed,true);
 c.observe(ram,{ran:true});assert.equal(f.stage.hasAttribute('data-ccg-arena-frame'),false);
});
