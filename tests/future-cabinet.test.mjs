import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {getFutureCabinetProfile,verifyFutureCabinetMedia,mountFutureCabinet} from '../js/ccg-c64/arena/view/future-cabinet.mjs';
const aztec='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
const paradroid='996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8';
const entry=(key,title,sha256)=>({id:`owner-crt-more-${key}`,title,format:'crt',filename:`${key}.crt`,url:`/emulator/c64/media/cartridge-replacements/${key}.crt`,bytes:65728,sha256,approved:true});
const a=entry('aztec-challenge','Aztec Challenge',aztec),p=entry('paradroid','Paradroid',paradroid);
const bytes=new Uint8Array(65728);
// Digest stubs test control flow; original cartridge execution is not tested here.
const digest=hex=>({digest:async()=>Uint8Array.from(hex.match(/../g),v=>parseInt(v,16)).buffer});
function fake(){const attrs=new Map();let removes=0;const panels=[],siblings=[];const node=()=>({textContent:"",children:[],removed:false,append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items},remove(){this.removed=true},setAttribute(){}});const doc={createElement:node};return {panels,siblings,stage:{append(...items){panels.push(...items)},insertAdjacentElement(_where,item){siblings.push(item)},ownerDocument:doc,hasAttribute:k=>attrs.has(k),getAttribute:k=>attrs.get(k),setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k)},load:async()=>({remove(){removes++;}}),get removes(){return removes;}};}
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
 assert.equal(board.children[1].children.length,10);
 assert.equal(board.children[2].textContent,"SCORING CLOSED");
 assert.equal(f.siblings[0].children[1].children.length,10);
 regs[0x18]=0x1e;c.observe(ram,{ran:true});assert.equal(panel.children[1].textContent,"80");
 assert.equal(panel.children[2].textContent,"LAST READ · NOT SUBMITTED");
 regs[0x18]=0x14;ram.set(aztecFrame(40,2,60));c.observe(ram,{ran:true});c.observe(ram,{ran:true});
 assert.equal(panel.children[1].textContent,"40 / 60");assert.equal(panel.children[0].textContent,"PLAYER 1 / PLAYER 2");
 c.dispose();assert.equal(panel.removed,true);assert.equal(board.removed,true);
 c.observe(ram,{ran:true});assert.equal(f.stage.hasAttribute('data-ccg-arena-frame'),false);
});

test('Paradroid score glyph pairs and terminal confirmation are fail-closed (synthetic fixture)',async()=>{
 const {readParadroidDisplay,createLocalScoreReader}=await import('../js/ccg-c64/arena/view/future-local-score.mjs');
 const ram=new Uint8Array(65536),screenBase=0x4800,vic={d011:0x10,d016:0xc8,d018:0x2d};
 const put=(row,col,hex)=>ram.set(Buffer.from(hex,'hex'),screenBase+row*40+col);
 put(2,15,'313233323433353637');put(3,15,'b1b2b3b2b4b3b5b6b7');
 for(let i=24;i<=37;i++){ram[screenBase+80+i]=0x30;ram[screenBase+120+i]=0xb0;}
 for(const [i,d] of [[35,1],[36,2],[37,5]]){ram[screenBase+80+i]=d;ram[screenBase+120+i]=d+0x80;}
 put(2,38,'307c');put(3,38,'b0fc');
 assert.deepEqual(readParadroidDisplay(ram,screenBase,vic),{kind:'displayed',score:125});
 for(const [row,col,hex] of [[2,2,'40600a42620e30181f0e1b'],[3,2,'c0e08ac2e28eb0989f8e9b'],[10,13,'4d6d1b0a171c4262121c1c121817'],[11,13,'cded9b8a979cc2e2929c9c929897'],[22,14,'4d6d0e1b426212170a1d0e0d'],[23,14,'cded8e9bc2e292978a9d8e8d']])put(row,col,hex);
 const reader=createLocalScoreReader('paradroid'),frame={ram,screenBase,vic,ran:true};
 for(let i=0;i<24;i++)assert.equal(reader.observe(frame).terminalDisplayStable,false);
 assert.equal(reader.observe(frame).terminalDisplayStable,true);
 // A legible, stable game over cannot stand in for a submission receipt.
 for(const rankedEnabled of [false,true]){
  const f=fake(),regs={17:vic.d011,22:vic.d016,24:vic.d018};
  const c=await mountFutureCabinet({...f,entry:p,bytes,subtle:digest(paradroid),isCurrent:()=>true,
   rankedEnabled,getMachine:()=>({mem:{ram},cia2:{vicBank:0x4000},vic2:{regs}})});
  const [label,value,status]=f.panels[0].children;
  const note=rankedEnabled?'SCORING UNAVAILABLE · LOCAL ONLY':'SCORING CLOSED · LOCAL ONLY';
  assert.equal(status.textContent,note);
  for(let i=0;i<25;i++)c.observe(ram,{ran:true});
  assert.equal(label.textContent,'GAME OVER SCORE');
  assert.equal(value.textContent,'125');
  c.observe(ram,{ran:false});
  assert.equal(value.textContent,'125');
  assert.equal(status.textContent,note);
  assert.equal(c.filterNativeFire,null);
  c.dispose();
 }
 assert.equal(reader.observe({...frame,ran:false}),null);
 assert.equal(reader.observe(frame).stableFrames,1);
 ram[screenBase+120+37]=0;
 assert.equal(reader.observe(frame),null);
});

test('Aztec live packed-decimal fields require original score routines and qualified VIC mode',async()=>{
 const {readAztecLocalScore}=await import('../js/ccg-c64/arena/view/future-local-score.mjs');
 const ram=new Uint8Array(65536);ram[3]=0x31;ram[8]=2;
 ram.set(Buffer.from('a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10','hex'),0x11ba);
 ram.set(Buffer.from('f818b56069109560b56169009561b56269009562b56369009563','hex'),0x1456);
 ram.set([0x90,0x78,0x56,0x34,0x40,0,0,0],0x60);
 const vic={d011:0x1b,d016:0xd8,d018:0x1e};
 assert.deepEqual(readAztecLocalScore(ram,0x400,vic),{kind:'live-ram',selectedPlayers:2,players:[{slot:1,score:34567890},{slot:2,score:40}]});
 assert.equal(readAztecLocalScore(ram,0x400,{...vic,d018:0x14}),null);
 ram[3]=0;assert.equal(readAztecLocalScore(ram,0x400,vic),null);ram[3]=0x31;
 ram[8]=1;assert.equal(readAztecLocalScore(ram,0x400,vic),null);
 ram[0x64]=0;assert.equal(readAztecLocalScore(ram,0x400,vic).players.length,1);
 ram[0x60]=0xfa;assert.equal(readAztecLocalScore(ram,0x400,vic),null);
 ram[0x60]=0x90;ram[0x1456]=0;assert.equal(readAztecLocalScore(ram,0x400,vic),null);
});

test('both closed games have ten empty rows in bezel and below; switching removes both',async()=>{
 for(const e of [a,p]){
 const f=fake(),c=await mountFutureCabinet({...f,entry:e,bytes,subtle:digest(e.sha256),isCurrent:()=>true});
 const bezel=f.panels[1],below=f.siblings[0];
 for(const b of [bezel,below]){
  assert.equal(b.children[0].textContent,'COMMUNITY TOP 10');
  assert.equal(b.children[1].children.length,10);
  assert.equal(b.children[1].children[9].children[0].textContent,'#10 —');
  assert.equal(b.children[2].textContent,'SCORING CLOSED');
 }
 c.dispose();assert.equal(bezel.removed,true);assert.equal(below.removed,true);
 }
});

test('SCORE remains available on immersive coarse tablets, closes on layout changes and clears on exit',async()=>{
 for(const e of [a,p]){
  const f=fake(),toggle=Object.assign(new EventTarget(),{attrs:{},hidden:true,setAttribute(k,v){this.attrs[k]=v;}});
  const touch=Object.assign(new EventTarget(),{matches:true}),phone=Object.assign(new EventTarget(),{matches:false});
  let playing=true;
  f.stage.closest=()=>({querySelector:()=>toggle,classList:{contains:()=>playing}});
  f.stage.ownerDocument.defaultView={matchMedia:q=>q==='(pointer: coarse)'?touch:phone};
  const c=await mountFutureCabinet({...f,entry:e,bytes,subtle:digest(e.sha256),isCurrent:()=>true});
  const panel=f.panels[2];assert.equal(toggle.hidden,false);assert.equal(panel.hidden,true);assert.equal(toggle.attrs['aria-expanded'],'false');
  assert.equal(f.panels[1].children[1].children.length,10);
  assert.equal(f.panels[1].children[2].textContent,'SCORING CLOSED');
  toggle.dispatchEvent(new Event('click'));assert.equal(panel.hidden,false);assert.equal(panel.children[4].children[1].children.length,10);
  toggle.dispatchEvent(new Event('click'));assert.equal(panel.hidden,true);
  toggle.dispatchEvent(new Event('click'));phone.matches=true;phone.dispatchEvent(new Event('change'));assert.equal(panel.hidden,true);
  toggle.dispatchEvent(new Event('click'));playing=false;c.syncMobileVisibility();assert.equal(panel.hidden,true);assert.equal(toggle.hidden,true);
  assert.equal(f.panels[1].children[1].children.length,10);
  assert.equal(f.panels[1].children[2].textContent,'SCORING CLOSED');
  c.dispose();assert.equal(panel.removed,true);assert.equal(toggle.hidden,true);touch.dispatchEvent(new Event('change'));assert.equal(toggle.hidden,true);
 }
});

// The real-browser PAL regression was caused by the CRT blend extending into
// the longer desktop console. Keep the existing overflow-clipped stage
// independent of the lower board; do not contain fullscreen/touch play.
test('desktop future cabinet bounds CRT painting without hiding the Top 10',()=>{
 const css=readFileSync(new URL('../resources/css/ccg-high-score-arena-future-cabinets.css',import.meta.url),'utf8');
 const stage=css.match(/\.ccg-c64-console:not\(\.is-mobile-playing, :fullscreen\) \.ccg-c64-screen-stage:is\(\[data-ccg-arena-frame="aztec-challenge"\], \[data-ccg-arena-frame="paradroid"\]\):not\(:fullscreen\)\s*\{([^}]+)\}/)?.[1];
 assert.ok(stage,'desktop-only stage rule');
 assert.match(stage,/isolation:\s*isolate\s*;/);
 assert.match(stage,/contain:\s*paint\s*;/);
 assert.match(stage,/aspect-ratio:\s*1672\s*\/\s*941/);
});

test('Aztec freezes the prominent first-final score on desktop and phone, even as the original game continues',async()=>{
 const f=fake(),ram=new Uint8Array(65536),regs=new Uint8Array(64);
 const toggle={hidden:true,textContent:'',setAttribute(){},addEventListener(){},removeEventListener(){}};
 const mobile={classList:{contains:k=>k==='is-mobile-playing'},querySelector:()=>toggle};
 f.stage.closest=()=>mobile;
 f.stage.ownerDocument.defaultView={matchMedia:()=>({matches:true,addEventListener(){},removeEventListener(){}})};
 const machine={mem:{ram},vic2:{regs},cia2:{vicBank:0}};
 const code=()=>{
  ram.set(Buffer.from('a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10','hex'),0x11ba);
  ram.set(Buffer.from('f818b56069109560b56169009561b56269009562b56369009563','hex'),0x1456);
 };
 const c=await mountFutureCabinet({...f,entry:a,bytes,subtle:digest(aztec),isCurrent:()=>true,getMachine:()=>machine});
 const [panel,board,phone]=f.panels;
 const sample=(d016,d018,ran=true)=>{regs[0x11]=27;regs[0x16]=d016;regs[0x18]=d018;c.observe(ram,{ran});};
 function card(score,players=1,p2=0){
  ram.set(aztecFrame(score,players,p2));ram[3]=0x31;ram[2]=0;code();
  ram[0x60]=Math.floor(score/10)*16+score%10;sample(200,20);
 }
 card(0);card(0);
 ram[2]=0;sample(216,30);
 for(let i=1;i<=4;i++){ram[2]=i;sample(216,30);}
 ram[2]=5;ram.fill(32,0x400,0x400+1000);sample(216,20);
 ram[2]=0;sample(200,20);
 for(let i=0;i<24;i++)card(10);
 assert.notEqual(panel.children[0].textContent,'FIRST FINAL SCORE');
 card(10);
 const frozen=()=>{
  assert.equal(panel.children[0].textContent,'FIRST FINAL SCORE');assert.equal(panel.children[1].textContent,'10');
  assert.equal(panel.children[2].textContent,'FIRST FINAL · 10 · NOT SUBMITTED');
  assert.equal(phone.children[1].textContent,'FIRST FINAL SCORE');assert.equal(phone.children[2].textContent,'10');
  assert.equal(phone.children[3].textContent,'FIRST FINAL · 10 · NOT SUBMITTED');
  for(const b of [board,phone.children[4],f.siblings[0]]){
   assert.equal(b.children[0].textContent,'COMMUNITY TOP 10');
   assert.equal(b.children[1].children.length,10);
   assert.equal(b.children[1].children[9].children[0].textContent,'#10 —');
   assert.equal(b.children[2].textContent,'SCORING CLOSED');
  }
 };
 frozen();card(20);card(20);frozen();
 sample(200,20,false);frozen();
 // A synthetic zero scorecard exercises local rearm only; not native restart proof.
 card(0);card(0);assert.equal(panel.children[0].textContent,'LAST SCORECARD');assert.equal(panel.children[1].textContent,'0');
 assert.equal(phone.children[2].textContent,'0');assert.equal(panel.children[2].textContent,'LOCAL · NOT SUBMITTED');
 c.dispose();
});

// Shared Arena flags and a private pilot URL must never admit the local-only
// Aztec cartridge to another game's ranked or pilot transport.
test('Aztec stays local-only with production origin, ranked flag and pilot URL',async()=>{
 for(const rankedEnabled of [false,true]){
  const f=fake(),ram=aztecFrame(80),regs=new Uint8Array(64);
  regs[0x11]=27;regs[0x16]=200;regs[0x18]=20;
  const machine={mem:{ram},vic2:{regs},cia2:{vicBank:0}};
  let transportCalls=0;
  const forbidden=async()=>{transportCalls++;throw Error('Aztec must never load ranked transport');};
  f.stage.ownerDocument.defaultView={
   location:{origin:'https://www.cheekycommodoregamer.co.uk',search:'?arena-pilot=1&scores=1'},
   CCG_ARENA_TOP5_ENABLED:true,CCG_SUPABASE_URL:'configured',ccgSupabase:{getClient:forbidden}
  };
  const c=await mountFutureCabinet({...f,entry:a,bytes,subtle:digest(aztec),isCurrent:()=>true,
   getMachine:()=>machine,rankedEnabled,loadPilot:forbidden,loadRanked:forbidden});
  assert.ok(c);assert.equal(c.filterNativeFire,null);
  c.observe(ram,{ran:true});c.observe(ram,{ran:true});
  assert.equal(f.panels[0].children[1].textContent,'80');
  assert.equal(f.panels[0].children[2].textContent,'LOCAL · NOT SUBMITTED');
  for(const board of [f.panels[1],f.siblings[0]]){
   assert.equal(board.children[1].children.length,10);
   assert.equal(board.children[2].textContent,'SCORING CLOSED');
  }
  c.dispose();assert.equal(transportCalls,0);
 }
});

test('Aztec staged bridge needs both dedicated flags, exact media, and a stable fresh machine identity',async()=>{
 for(const [aztecRankedEnabled,aztecFreshMachine,swap,loadsExpected,mountsExpected] of [
  [false,false,false,0,0],[true,false,false,0,0],[false,true,false,0,0],[true,true,true,1,0],[true,true,false,1,1]
 ]){
  const f=fake();let machine={},loads=0,mounts=0,disposed=0;
  f.stage.ownerDocument.defaultView={location:{origin:'https://www.cheekycommodoregamer.co.uk',search:'?arena-pilot=1'},CCG_SUPABASE_URL:'inert',ccgSupabase:{getClient(){throw Error('test must not connect');}}};
  const c=await mountFutureCabinet({...f,entry:a,bytes,subtle:digest(aztec),isCurrent:()=>true,
   getMachine:()=>machine,rankedEnabled:true,aztecRankedEnabled,aztecFreshMachine,
   loadAztecRanked:async()=>{
    loads++;if(swap)machine={};
    return {mountAztecRankedCabinetCandidate(opts){
     mounts++;assert.equal(opts.aztecAdmission,true);assert.equal(opts.mediaVerified,true);assert.equal(opts.freshMachine,true);
     assert(opts.isCurrent());return {filterNativeFire:byte=>opts.isCurrent()?byte|16:byte,dispose(){disposed++;}};
    }};
   }});
  assert.equal(loads,loadsExpected);assert.equal(mounts,mountsExpected);
  if(mounts){assert.equal(c.filterNativeFire(0xef),0xff);machine={};assert.equal(c.filterNativeFire(0xef),0xef);}
  else assert.equal(c.filterNativeFire,null);
  c.dispose();assert.equal(disposed,mountsExpected);
 }
});

test('Aztec private pilot only mounts through fresh exact machine and admitted server lease; revocation removes bridge',async()=>{
 for(const [pilotFlag,fresh,admitted,swap,expectedPilot,expectedRanked] of [
  [false,true,true,false,0,0],[true,false,true,false,0,0],
  [true,true,false,false,1,0],[true,true,true,true,1,0],[true,true,true,false,1,1]
 ]){
  const f=fake();let machine={},pilotCalls=0,rankedCalls=0,bridgeDisposals=0,leaseDisposals=0,revoke;
  let active=admitted;
  const win={location:{origin:'https://www.cheekycommodoregamer.co.uk',search:'?arena-pilot=1'},CCG_ARENA_TOP5_ENABLED:true,
   CCG_ARENA_TOP5_AZTEC_ENABLED:false,CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED:pilotFlag,CCG_SUPABASE_URL:'inert',ccgSupabase:{getClient(){throw Error('Test must not connect');}}};
  f.stage.ownerDocument.defaultView=win;
  const makeTransport=()=>{throw Error('No live transport');};
  const c=await mountFutureCabinet({...f,entry:a,bytes,subtle:digest(aztec),isCurrent:()=>true,getMachine:()=>machine,
   aztecFreshMachine:fresh,aztecPilotEnabled:pilotFlag,aztecRankedEnabled:false,
   loadPilot:async()=>({async openArenaHostedPilot(opts){
    pilotCalls++;assert.equal(opts.gameKey,'c64-aztec-challenge');assert.equal(opts.aztecPilotAdmission,true);assert(opts.isCurrent());revoke=opts.onRevoked;
    if(!admitted)return null;if(swap)machine={};
    return {get active(){return active;},makeTransport,dispose(){leaseDisposals++;active=false;}};
   }}),
   loadAztecRanked:async()=>({mountAztecRankedCabinetCandidate(opts){
    rankedCalls++;assert.equal(opts.pilot,true);assert.equal(opts.makeTransport,makeTransport);assert(opts.isCurrent());
    return {filterNativeFire:byte=>opts.isCurrent()?byte|16:byte,dispose(){bridgeDisposals++;}};
   }})
  });
  assert.equal(pilotCalls,expectedPilot);assert.equal(rankedCalls,expectedRanked);
  if(expectedRanked){assert.equal(c.filterNativeFire(0xef),0xff);active=false;revoke();assert.equal(c.filterNativeFire(0xef),0xef);assert.equal(bridgeDisposals,1);
   assert.equal(f.panels[1].children[2].textContent,'PRIVATE ACCESS ENDED');}
  else assert.equal(c.filterNativeFire,null);
  c.dispose();assert.equal(bridgeDisposals,expectedRanked);assert.equal(leaseDisposals,expectedPilot&&admitted?1:0);
 }
});


test('only exact local disk verification mounts a local-only cabinet; every production flag and pilot query is ignored',async()=>{
 const diskHash='f9157e8ddcf63f01c0266ee7ca80a4efa6b481ec08896c7271a2ae1aa69c0e94',diskBytes=new Uint8Array(174848);
 for(const [localDisk,entry,media,subtle,expected] of [
  [true,null,diskBytes,digest(diskHash),true],
  [true,a,diskBytes,digest(diskHash),false],
  [false,null,diskBytes,digest(diskHash),false],
  [true,null,bytes,digest(diskHash),false],
  [true,null,diskBytes,digest(aztec),false],
  [true,null,diskBytes,null,false],
 ]){
  const f=fake(),ram=aztecFrame(80),regs=new Uint8Array(64);
  const toggle=Object.assign(new EventTarget(),{hidden:true,setAttribute(){}});
  f.stage.closest=()=>({classList:{contains:()=>true},querySelector:()=>toggle});
  let calls=0;const forbidden=()=>{calls++;throw Error('Local disk must never use transport');};
  const machine={mem:{ram},vic2:{regs},cia2:{vicBank:0}};
  const view={location:{origin:'https://www.cheekycommodoregamer.co.uk',search:'?arena-pilot=1&scores=1'},CCG_ARENA_TOP5_ENABLED:true,CCG_ARENA_TOP5_AZTEC_ENABLED:true,CCG_ARENA_TOP5_AZTEC_PILOT_ENABLED:true,
   matchMedia:()=>({matches:true}),CCG_SUPABASE_URL:'inert',get ccgSupabase(){return forbidden();}};
  f.stage.ownerDocument.defaultView=view;
  const c=await mountFutureCabinet({...f,localDisk,entry,bytes:media,subtle,isCurrent:()=>true,getMachine:()=>machine,rankedEnabled:true,aztecFreshMachine:true,aztecRankedEnabled:true,aztecPilotEnabled:true,loadPilot:forbidden,loadRanked:forbidden,loadAztecRanked:forbidden});
  assert.equal(!!c,expected);
  if(c){
   regs[17]=27;regs[22]=200;regs[24]=20;c.observe(ram,{ran:true});c.observe(ram,{ran:true});
   assert.equal(c.filterNativeFire,null);assert.equal(f.panels[0].children[1].textContent,'80');
   assert.equal(f.panels[0].children[2].textContent,'LOCAL · NOT SUBMITTED');
   for(const b of [f.panels[1],f.panels[2].children[4],f.siblings[0]]){
    assert.equal(b.children[1].children.length,10);assert.equal(b.children[2].textContent,'LOCAL DISK · SCORING CLOSED');
   }
   c.dispose();assert(f.panels[0].removed&&f.panels[2].removed&&f.siblings[0].removed);
  }
  assert.equal(calls,0);
 }
});
