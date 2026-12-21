#!/usr/bin/env node
// Original cartridge evidence only. No snapshot restore, level skip, memory write or submission.
import {createInterface} from 'node:readline';
import assert from 'node:assert/strict';
import {assertAztecClosedBoard} from './aztec-native-closed-board.mjs';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync,appendFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {C64Machine} from '../../js/ccg-c64/core/machine.js';
import {KEY_MAP} from '../../js/ccg-c64/core/cia.js';
import {HOSTED_C64_ROMS} from '../../js/ccg-c64/hosted-roms.js';
import {readAztecLocalScore} from '../../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecFirstGauntletBoundary} from '../../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
import {mountFutureCabinet} from '../../js/ccg-c64/arena/view/future-cabinet.mjs';
const out=process.argv[2];assert(out,'Output directory required');
const root=resolve(import.meta.dirname,'../..'),hash=b=>createHash('sha256').update(b).digest('hex');
const fixture=JSON.parse(readFileSync(resolve(root,'tests/fixtures/aztec-level3-native-input.json'),'utf8'));
const expected='5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795';
assert.equal(fixture.mediaSha256,expected);assert.equal(fixture.artifactId,17071722043);
assert.equal(fixture.inputs.length,175);assert.deepEqual(fixture.inputs[0],{frame:1,mask:0});
for(const [i,e] of fixture.inputs.entries()){assert(Number.isInteger(e.frame)&&e.frame>=1&&e.frame<=fixture.expected.frame);assert([0,1,2,4,8,16].includes(e.mask));if(i)assert(e.frame>fixture.inputs[i-1].frame);}
assert.equal(fixture.inputs.at(-1).mask,0);
const media=resolve(root,'emulator/c64/media/cartridge-replacements');
const cat=JSON.parse(readFileSync(resolve(media,'active.json'),'utf8'));assert.equal(cat.ownerRedistributionAttested,true);
assert.deepEqual(cat.games.filter(x=>x[0]==='Aztec Challenge'&&x[1]==='aztec-challenge.crt'),[['Aztec Challenge','aztec-challenge.crt',65728,expected,19]]);
const crt=new Uint8Array(readFileSync(resolve(media,'aztec-challenge.crt')));assert.equal(crt.length,65728);assert.equal(hash(crt),expected);
const roms={};for(const spec of HOSTED_C64_ROMS){const b=new Uint8Array(readFileSync(resolve(root,'emulator/c64/firmware',spec.file)));assert.equal(b.length,spec.bytes);assert.equal(hash(b),spec.sha256);roms[spec.key]=b;}
// Use a fresh destination so replay never truncates the input or earlier evidence.
mkdirSync(out);

// node trace-aztec-temple.mjs OUTPUT [INPUT.txt]
// Feed "frames mask" lines on stdin or replay a saved inputs.txt file.
// Standard active-high masks: up 1, down 2, left 4, right 8, FIRE 16.
const m=new C64Machine();m.loadROMs(roms);assert.equal(m.loadCartridge(crt).hwType,19);
const observer=createAztecFirstGauntletBoundary();
const mixedVermin=process.argv[4]==="--verify-vermin-mixed";
const adaptiveVermin=process.argv[4]==="--verify-vermin-adaptive";
const verifyVermin=process.argv[4]==="--verify-vermin"||mixedVermin||adaptiveVermin;
const expectedVermin=adaptiveVermin?{fifth:20815,final:20844,score:4100,end:20945,reset:20818,losses:[16142,17140,17367,17723,20815],sha:"0330d9fd91cda349742accdfa81cffd3386c60de03f256f7d0bcfa1113547b0b"}:mixedVermin?{fifth:17986,final:18015,score:3930,end:18390,reset:17988,losses:[16075,16598,17029,17550,17986],sha:"02a0661c3b9d45a2b89ffdc26b26bb6ec1d9c365d7ff7ce0e936e7a383b799ab"}:{fifth:17908,final:17937,score:3910,end:20390,reset:17911,losses:[16075,16470,17096,17502,17908],sha:"0145d6973cd2c79c87d9a464d81ebf3a5f5107f822f6f76d9a8e247e6c2a16c0"};
const traceScoreCode=verifyVermin||process.argv[4]==="--trace-score-code";
const finalEvents=[];
// Exercise the same cabinet/tracker used by the website against the original
// CRT. The minimal DOM harness captures labels; it is not a browser-layout or
// authenticated submission test. No transport is enabled.
let cabinet=null,cabinetPanel=null,cabinetFirstFrame=null;
if(verifyVermin){
 const attrs=new Map(),panels=[],below=[];
 const node=()=>({textContent:'',children:[],append(...items){this.children.push(...items);},replaceChildren(...items){this.children=items;},remove(){},setAttribute(){}});
 const doc={createElement:node};
 const stage={ownerDocument:doc,append(...items){panels.push(...items);},insertAdjacentElement(position,item){assert.equal(position,'afterend');below.push(item);return item;},hasAttribute:key=>attrs.has(key),getAttribute:key=>attrs.get(key),setAttribute:(key,value)=>attrs.set(key,value),removeAttribute:key=>attrs.delete(key)};
 const entry={id:'owner-crt-more-aztec-challenge',title:'Aztec Challenge',format:'crt',filename:'aztec-challenge.crt',url:'/emulator/c64/media/cartridge-replacements/aztec-challenge.crt',bytes:crt.length,sha256:expected,approved:true};
 cabinet=await mountFutureCabinet({entry,bytes:crt,stage,doc,isCurrent:()=>true,getMachine:()=>m,load:async()=>({remove(){}}),rankedEnabled:false});
 assert(cabinet,'Native cabinet exact-media digest must pass');
 [cabinetPanel]=panels;
 assertAztecClosedBoard(panels[1]);assertAztecClosedBoard(below.at(-1));
}
let frame=0,mask=0,cursor=0,previous=0;
const inputs=[],losses=[],motion=[],transitions=[];
let lastMode=null;
function advance(){
 frame++;
 if(frame===950||frame===958)m.cia1.setKey(...KEY_MAP.F1,frame===950);
 m.joyPort1=255;m.joyPort2=255^mask;assert.equal(m.runFrame(),true);
 const ram=m.mem.ram,r=m.vic2.regs,screenBase=(m.cia2.vicBank+((r[24]>>>4)*1024))&65535;
 const vic={d011:r[17],d016:r[22],d018:r[24]};
 if(frame>=940&&(verifyVermin||frame<=fixture.expected.frame)){
  const event=observer.observe({ram,screenBase,vic,frame,ran:true});
  if(event)finalEvents.push(event);
  if(!verifyVermin||frame<expectedVermin.final)assert.equal(event,null);
  if(verifyVermin){
   assert.notEqual(observer.phase,'invalid',`Invalid native boundary at ${frame}`);
   if(frame===15157)assert.equal(observer.templeClear?.score,3760);
   if(frame===15316)assert.equal(observer.phase,'level4-active');
   if(frame===expectedVermin.fifth)assert.equal(observer.phase,'level4-returning');
   if(frame===expectedVermin.final)assert.deepEqual(event,{kind:'aztec-fourth-challenge-evidence',score:expectedVermin.score,frame:expectedVermin.final,stableFrames:25,verified:false,eligibleForSubmission:false});
  }
 }
 // Keep exact VIC positions around each jump and collision without saving
 // snapshots. X uses a ninth bit per sprite in register 16.
 if(frame>fixture.expected.frame){
  const sprites=[];
  for(let slot=0;slot<8;slot++){
   const bit=1<<slot;
   if(r[21]&bit)sprites.push([slot,r[slot*2]+((r[16]&bit)?256:0),r[slot*2+1]]);
  }
  motion.push([frame,mask,ram[3],ram[2],sprites]);
 }
 if(frame>fixture.expected.frame&&ram[2]!==previous){
  losses.push({frame,from:previous,to:ram[2],stage:ram[3]});previous=ram[2];
 }
 if(cabinet){
  cabinet.observe(ram,{ran:true});
  const label=cabinetPanel.children[2].textContent;
  const finalLabel=`FIRST FINAL · ${expectedVermin.score.toLocaleString('en-GB')} · NOT SUBMITTED`;
  if(frame<expectedVermin.final)assert(!label.startsWith('FIRST FINAL'),'Premature cabinet final at '+frame);
  else{
   assert.equal(label,finalLabel,'Cabinet lost first result at '+frame);
   cabinetFirstFrame??=frame;
   if(frame===expectedVermin.final){
    // Paused callbacks must never clear a confirmed local final.
    for(let i=0;i<30;i++)cabinet.observe(ram,{ran:false});
    assert.equal(cabinetPanel.children[2].textContent,finalLabel);
   }
  }
 }
 const score=readAztecLocalScore(ram,screenBase,vic);
 if(mixedVermin&&[17033,17364,17550,17554,18031].includes(frame))assert.equal(score?.kind,'live-ram',`Vermin D016=212 at ${frame}`);
 if(frame>=fixture.expected.frame){
  // A card can appear and disappear inside a single joystick block.
  // Save observed changes for later comparison without accepting a new stage.
  const state={screenBase,vic,stage:ram[3],players:ram[8],deaths:ram[2],
   packed:Array.from(ram.subarray(0x60,0x68)),...(traceScoreCode?{scoreCode:[Buffer.from(ram.subarray(0x11ba,0x11ba+56)).toString("hex"),Buffer.from(ram.subarray(0x1456,0x1456+26)).toString("hex")]}:{}),kind:score?.kind??null,
   card:score?.kind==='scorecard'?score.players:null};
  const signature=JSON.stringify(state);
  if(signature!==lastMode){
   transitions.push({frame,...state,ramSha256:hash(ram)});
   lastMode=signature;
  }
 }
 return score;
}
let display;
while(frame<fixture.expected.frame){
 if(fixture.inputs[cursor]?.frame===frame+1)mask=fixture.inputs[cursor++].mask;
 display=advance();
}
assert.equal(observer.phase,'stairs-cleared');
assert.equal(hash(m.mem.ram),fixture.expected.ramSha256);
assert.equal(display.players[0].level,3);
const replay=process.argv[3]?readFileSync(process.argv[3],'utf8').split(/\r?\n/):null;
const lines=replay??createInterface({input:process.stdin});
function save(){
 const data={frame,inputs,losses,display,ramSha256:hash(m.mem.ram),evidenceOnly:true,level4Qualified:false,...(verifyVermin?{observerPhase:observer.phase,templeClear:observer.templeClear,finalEvents,cabinetFirstFrame,cabinetStatus:cabinetPanel.children[2].textContent}:{} )};
 const rgba=Buffer.from(m.vic2.frameBuffer),rgb=Buffer.alloc(384*272*3);
 for(let i=0,j=0;i<rgba.length;i+=4)for(let k=0;k<3;k++)rgb[j++]=rgba[i+k];
 if(transitions.length){
  appendFileSync(resolve(out,'transitions.jsonl'),transitions.map(row=>JSON.stringify(row)).join('\n')+'\n');
  transitions.length=0;
 }
 if(motion.length){
  appendFileSync(resolve(out,'motion.jsonl'),motion.map(row=>JSON.stringify(row)).join('\n')+'\n');
  motion.length=0;
 }
 writeFileSync(resolve(out,'current.ppm'),Buffer.concat([Buffer.from('P6\n384 272\n255\n'),rgb]));
 writeFileSync(resolve(out,'trace.json'),JSON.stringify(data,null,2));
 writeFileSync(resolve(out,'inputs.txt'),inputs.map(x=>x.frames+' '+x.mask).join('\n')+'\n');
 console.log(frame,m.mem.ram[3],m.mem.ram[2],display?.players[0]?.score,data.ramSha256);
}
save();
for await(const line of lines){
 if(!line.trim())continue;
 assert(/^\d+\s+\d+$/.test(line.trim()),'Expected frames and joystick mask');
 const [frames,next]=line.trim().split(/\s+/).map(Number);
 assert(frames>=1&&frame+frames<=35000&&next<=31&&(next&3)!==3&&(next&12)!==12);
 mask=next;inputs.push({frames,mask});
 for(let i=0;i<frames;i++)display=advance();
 save();
}

if(verifyVermin){
 assert.equal(frame,expectedVermin.end);
 assert.deepEqual(losses,expectedVermin.losses.map((frame,i)=>({frame,from:i,to:i+1,stage:52})).concat({frame:expectedVermin.reset,from:5,to:0,stage:52}));
 assert.equal(finalEvents.length,1);assert.equal(observer.final?.score,expectedVermin.score);
 assert.equal(hash(m.mem.ram),expectedVermin.sha);
 assert.equal(cabinetFirstFrame,expectedVermin.final);
 cabinet.dispose();
 console.log('Native Vermin local final confirmed once by boundary and cabinet; no ranked qualification.');
}
