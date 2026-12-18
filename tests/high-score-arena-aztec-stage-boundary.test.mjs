import test from 'node:test';
import assert from 'node:assert/strict';
import {createAztecFirstGauntletBoundary} from '../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
import {readAztecLocalScore,createLocalScoreReader} from '../js/ccg-c64/arena/view/future-local-score.mjs';
import {createAztecCabinetScore} from '../js/ccg-c64/arena/view/aztec-cabinet-score.mjs';
const code=[
[0x11ba,'a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10'],
[0x1456,'f818b56069109560b56169009561b56269009562b56369009563']];
function fixture(factory=createAztecFirstGauntletBoundary){
 const o=factory(),ram=new Uint8Array(65536);let frame=0;
 for(const [a,h] of code)ram.set(Uint8Array.from(h.match(/../g),x=>parseInt(x,16)),a);
 ram[8]=1;
 function observe(d016,d018,d011=27){return o.observe({ram,screenBase:0x400,vic:{d011,d016,d018},ran:true,frame:++frame});}
 function bcd(score){let n=score;for(let i=0;i<4;i++){const pair=n%100;ram[0x60+i]=Math.floor(pair/10)*16+pair%10;n=Math.floor(n/100);}}
 function card(level,score,phase=1){
  ram[2]=0;ram[3]=0x30+level;bcd(score);ram.fill(32,0x400,0x400+1000);
  function write(row,col,s){ram.set(Array.from(s,c=>{const n=c.charCodeAt(0);return n>=65&&n<=90?n-64:n;}),0x400+row*40+col);}
  for(const [slot,col] of [[1,2],[2,28]]){
   write(3,col,'PLAYER '+slot);write(5,col,'LEVEL'+String(slot===1?level:1));write(7,col,'PHASE'+String(phase));write(10,col,'SCORE');write(12,col,String(slot===1?score:0).padStart(8,'0'));
  }
  return observe(200,20);
 }
 function live(deaths,score=0){ram[2]=deaths;let n=score;for(let i=0;i<4;i++){const pair=n%100;ram[0x60+i]=Math.floor(pair/10)*16+pair%10;n=Math.floor(n/100);}return observe(216,30);}
 function transition(deaths,mode=216){ram[2]=deaths;ram.fill(32,0x400,0x400+1000);return observe(mode,20);}
 card(1,0);live(0);return {o,ram,card,live,transition,observe,bcd,get frame(){return frame}};
}
test('successful Gauntlet advances without a final candidate; wrong next-stage mode fails closed',()=>{
 const x=fixture();x.live(1);x.transition(1);x.transition(0,200);
 for(let i=0;i<25;i++)assert.equal(x.card(2,1060),null);
 assert.equal(x.o.phase,'stage-cleared');assert.equal(x.o.stageClear.score,1060);assert.equal(x.o.stageClear.deaths,1);assert.equal(x.o.stageClear.frame,x.frame);assert.equal(x.o.final,null);
 x.card(2,1060);x.transition(0);assert.equal(x.o.phase,'invalid');assert.equal(x.live(0),null);assert.equal(x.o.final,null);
});
test('fifth loss cannot be misclassified as next-stage success',()=>{
 const x=fixture();for(let n=1;n<=4;n++)x.live(n);x.transition(5);x.transition(0,200);x.card(2,1060);
 assert.equal(x.o.phase,'invalid');assert.equal(x.o.stageClear,null);assert.equal(x.o.final,null);
});
test('unchanged challenge, changed score or missing stable card rejects alleged success',()=>{
 for(const [level,score] of [[1,1060],[3,1060],[2,50]]){
  const x=fixture();x.live(1,100);x.transition(1);x.transition(0,200);x.card(level,score);assert.equal(x.o.phase,'invalid');assert.equal(x.o.stageClear,null);
 }
 const x=fixture();x.live(1);x.transition(1);x.transition(0,200);for(let i=0;i<24;i++)x.card(2,1060);
 assert.equal(x.o.stageClear,null);x.card(2,1070);assert.equal(x.o.phase,'invalid');
});
test('five-life failure retains original one-shot final semantics',()=>{
 const x=fixture();for(let n=1;n<=4;n++)x.live(n);x.transition(5);x.transition(0,200);
 let event;for(let i=0;i<25;i++)event=x.card(1,10);
 assert.equal(event.score,10);assert.equal(x.o.phase,'completed');assert.equal(x.o.stageClear,null);assert.equal(x.card(1,20),null);assert.equal(x.o.final.score,10);
});

function level2(factory){const x=fixture(factory);x.live(1);x.transition(1);x.transition(0,200);for(let i=0;i<25;i++)x.card(2,1060);x.transition(0,200);assert.equal(x.o.phase,'level2-entering');x.observe(216,30,17);assert.equal(x.o.phase,'level2-active');return x;}
test('native scrolling second challenge loses five lives then freezes 1080 once',()=>{
 const x=level2();for(let i=1;i<=4;i++){x.ram[2]=i;for(const d of [16,17,18,19,20,21,22,23,145,146,149,150,151])assert.equal(x.observe(216,30,d),null);}
 x.ram[2]=5;x.observe(216,20,18);assert.equal(x.o.phase,'level2-returning');x.bcd(1080);x.transition(0,200);
 let f;for(let i=0;i<25;i++)f=x.card(2,1080);assert.equal(f.score,1080);assert.equal(f.kind,'aztec-second-challenge-evidence');assert.equal(x.o.phase,'completed');assert.equal(x.card(2,1100),null);assert.equal(x.o.final.score,1080);
});
test('second challenge rejects skipped life count, invalid BCD, stage substitution and inconsistent success',()=>{
 for(const alter of [x=>{x.ram[2]=2;x.observe(216,30,18)},x=>{x.ram[0x60]=0xfa;x.observe(216,30,18)},x=>{x.ram[3]=0x33;x.observe(216,30,18)},x=>{x.observe(216,20,18);x.card(2,1060)}]){const x=level2();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}
});

test('native Stairs mode reads the retained packed score through scrolling register changes',()=>{
 const x=level2(),ram=x.ram,reader=createLocalScoreReader('aztec-challenge');
 for(let i=0;i<25;i++){
  const d=[16,17,18,19,20,21,22,23,145,146,149,150,151][i%13];
  const o=reader.observe({ram,screenBase:0x400,vic:{d011:d,d016:216,d018:30},ran:true});
  assert.equal(o.kind,'live-ram');assert.equal(o.players[0].score,1060);assert.equal(o.stableFrames,i+1);assert.equal(o.terminalDisplayStable,false);
 }
 x.bcd(1070);const o=reader.observe({ram,screenBase:0x400,vic:{d011:18,d016:216,d018:30},ran:true});
 assert.equal(o.players[0].score,1070);assert.equal(o.stableFrames,1);
});
test('Stairs local reader rejects unqualified stage, mode, player count and invalid BCD',()=>{
 for(const alter of [x=>{x.ram[3]=0x33},x=>{x.ram[8]=2},x=>{x.ram[2]=5},x=>{x.ram[0x60]=0xfa},x=>{x.ram[0x64]=1},x=>{x.ram[0x1456]^=1}]){
  const x=level2();alter(x);assert.equal(readAztecLocalScore(x.ram,0x400,{d011:18,d016:216,d018:30}),null);
 }
 const x=level2();assert.equal(readAztecLocalScore(x.ram,0x400,{d011:18,d016:216,d018:20}),null);assert.equal(readAztecLocalScore(x.ram,0x400,{d011:24,d016:216,d018:30}),null);
});

test('native Stairs success with two losses reaches stable level 3 without a final',()=>{
 const x=level2();
 for(const n of [1,2]){x.ram[2]=n;assert.equal(x.observe(216,30,151),null);}
 x.ram[2]=2;x.observe(216,20,151);assert.equal(x.o.phase,'level2-success-returning');
 x.transition(0,200);x.ram[3]=0x33;x.transition(0,200);
 for(let i=0;i<24;i++)assert.equal(x.card(3,2660),null);
 assert.equal(x.o.stairsClear,null);assert.equal(x.card(3,2660),null);
 assert.deepEqual(x.o.stairsClear,{kind:'aztec-stairs-clear-evidence',level:3,phase:1,score:2660,deaths:2,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 assert.equal(x.o.phase,'stairs-cleared');assert.equal(x.o.stageClear.score,1060);assert.equal(x.o.final,null);
 x.transition(0,200);assert.equal(x.o.phase,'level3-entering');assert.equal(x.o.final,null);
 x.observe(216,30);assert.equal(x.o.phase,'invalid');
});
test('Stairs success rejects incorrect level, decreasing score, altered stage byte and unstable card',()=>{
 for(const alter of [
  x=>x.card(2,2660),x=>x.card(4,2660),x=>x.card(3,1050),
  x=>{x.card(3,2660);x.ram[3]=0x32;x.observe(200,20)},
  x=>{x.card(3,2660);x.card(3,2670)},
  x=>{x.ram[8]=2;x.card(3,2660)}
 ]){
  const x=level2();x.ram[2]=1;x.observe(216,30,151);x.ram[2]=1;x.observe(216,20,151);x.transition(0,200);alter(x);
  assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);assert.equal(x.o.stairsClear,null);
 }
});
test('a real fifth Stairs loss cannot be treated as level-three success',()=>{
 const x=level2();
 for(let i=1;i<=4;i++){x.ram[2]=i;x.observe(216,30,151);}
 x.ram[2]=5;x.observe(216,20,151);assert.equal(x.o.phase,'level2-returning');x.transition(0,200);x.card(3,2660);
 assert.equal(x.o.phase,'invalid');assert.equal(x.o.stairsClear,null);assert.equal(x.o.final,null);
});

test('archived Stairs post-loss scroll values 0x91 and 0x92 retain score and permit clearance',()=>{
 const x=level2();
 for(const [loss,scroll] of [[1,145],[2,146]]){
  x.ram[2]=loss;x.observe(216,30,151);
  assert.equal(x.observe(216,30,scroll),null);
  assert.equal(x.o.phase,'level2-active');
  assert.equal(readAztecLocalScore(x.ram,0x400,{d011:scroll,d016:216,d018:30}).players[0].score,1060);
 }
 x.observe(216,20,151);x.transition(0,200);x.ram[3]=0x33;x.transition(0,200);
 for(let i=0;i<25;i++)x.card(3,2660);
 assert.equal(x.o.stairsClear.score,2660);assert.equal(x.o.final,null);
});
test('unobserved scroll values remain rejected by observer and local score reader',()=>{
 for(const d011 of [24,144,147,148,152,255]){
  const x=level2();
  assert.equal(readAztecLocalScore(x.ram,0x400,{d011,d016:216,d018:30}),null);
  assert.equal(x.observe(216,30,d011),null);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
});

function level3(factory){const x=level2(factory);for(const n of [1,2]){x.ram[2]=n;x.observe(216,30,151);}x.observe(216,20,151);x.transition(0,200);x.ram[3]=0x33;x.transition(0,200);for(let i=0;i<25;i++)x.card(3,2660);x.transition(0,200);x.observe(216,28);assert.equal(x.o.phase,'level3-active');return x;}
test('third challenge original mode retains live score and freezes only after the fifth loss and stable same-level card',()=>{const x=level3();assert.equal(readAztecLocalScore(x.ram,0x400,{d011:27,d016:216,d018:28}).players[0].score,2660);for(let n=1;n<=4;n++){x.ram[2]=n;assert.equal(x.observe(216,28),null);}x.transition(5);assert.equal(x.o.phase,'level3-returning');x.bcd(2700);x.transition(0,200);assert.equal(x.o.phase,'level3-reset-return');for(let i=0;i<24;i++)assert.equal(x.card(3,2700),null);const f=x.card(3,2700);assert.deepEqual(f,{kind:'aztec-third-challenge-evidence',score:2700,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});assert.equal(x.card(3,2710),null);assert.equal(x.o.final.score,2700);});
test('third challenge rejects unknown mode, two players, skipped lives, premature return, and decreasing score',()=>{for(const alter of [x=>x.observe(216,28,26),x=>{x.ram[8]=2;x.observe(216,28)},x=>{x.ram[2]=2;x.observe(216,28)},x=>x.transition(0,200),x=>{x.bcd(2650);x.observe(216,28)},x=>{x.ram[3]=0x34;x.observe(216,28)}]){const x=level3();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}});
test('third challenge never publishes a stage-four or inconsistent return card, and reset starts a fresh observer',()=>{for(const alter of [x=>x.card(4,2700),x=>{x.card(3,2700);x.card(3,2710)},x=>x.transition(5),x=>{x.ram[8]=2;x.card(3,2700)}]){const x=level3();for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(216,28);}x.transition(5);x.bcd(2700);x.transition(0,200);alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}const fresh=fixture();assert.equal(fresh.o.phase,'gauntlet');assert.equal(fresh.o.final,null);});

function localFailure(score){const x=fixture(createAztecCabinetScore);for(let n=1;n<=4;n++)x.live(n);x.transition(5);x.transition(0,200);for(let i=0;i<25;i++)x.card(1,score);return x;}
test('Aztec cabinet freezes genuine first failure and never overwrites it with continued native score',()=>{const x=localFailure(300);assert.equal(x.o.final.score,300);assert.equal(x.o.retained.kind,'aztec-first-failure-local');assert.equal(x.o.retained.eligibleForSubmission,false);for(let i=0;i<40;i++)x.card(1,500);x.live(0,600);assert.equal(x.o.retained.players[0].score,300);assert.equal(x.o.observe({ran:false}).players[0].score,300);});
test('positive frozen score clears only after 25 stable zero first-stage card frames; fresh attempt can finish independently',()=>{const x=localFailure(300);for(let i=0;i<24;i++)x.card(1,0);assert.equal(x.o.final.score,300);x.card(1,0);assert.equal(x.o.final,null);for(let i=0;i<3;i++)x.card(1,0);x.live(0);for(let n=1;n<=4;n++)x.live(n);x.transition(5);x.transition(0,200);for(let i=0;i<25;i++)x.card(1,100);assert.equal(x.o.final.score,100);});
test('ambiguous zero failure remains frozen until explicit fresh cabinet reset; no mistaken automatic rearm',()=>{const x=localFailure(0);for(let i=0;i<60;i++)x.card(1,0);assert.equal(x.o.final.score,0);x.o.reset();assert.equal(x.o.final,null);assert.equal(x.o.retained,null);});

// Selected exact RAM windows from 13 original-cartridge captures, artifact
// 17119048976 (aztec-stairs/stage3-FRAME.ram). Full source RAM hashes were
// verified against the native manifest. Sparse independent samples, not replay.
const nativeSpans=[[2,2],[8,1],[96,8],[1146,8],[1172,8],[1226,10],[1252,10],[1306,10],[1332,10],[1426,5],[1452,5],[1506,8],[1532,8]];
const nativeCode=[[4538,"a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10"],[5206,"f818b56069109560b56169009561b56269009562b56369009563"]];
const nativeRows=[[13787,[27,200,20],2660,true,"ADMBYCYAAAAAAAAQDAEZBRIgMRAMARkFEiAyDAUWBQwgIDMgIAwFFgUMICAxICAQCAETBSAgMSAgEAgBEwUgIDEgIBMDDxIFEwMPEgUwMDAwMjY2MDAwMDAwMDAw"],[13909,[27,200,20],null,false,"ADMBYCYAAAAAAAAQDAEZBRIgMRAMARkFEiAyDAUgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAg"],[14000,[27,216,28],2660,false,"ADMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[14090,[27,216,28],2660,false,"ATMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[14354,[27,216,28],2660,false,"AjMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[14500,[27,216,28],2660,false,"AjMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[14763,[27,216,28],2660,false,"AzMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[14946,[27,216,28],2660,false,"BDMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[15000,[27,216,28],2660,false,"BDMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[15095,[27,216,20],null,false,"BTMBYCYAAAAAAADgICAgICAgICAgICAgICAg4CAgICAgICAgICAgICAgICAgIODgICAgICAgICAgICAgICAgICAg4OAgICAgICAgICDgICAgICAgICAgICAgICAg"],[15097,[27,200,20],null,false,"ADMBACcAAAAAAAAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAg"],[15100,[27,200,20],2700,true,"ADMBACcAAAAAAAAQDAEZBRIgMRAMARkFEiAyDAUWBQwgIDMgIAwFFgUMICAxICAQCAETBSAgMSAgEAgBEwUgIDEgIBMDDxIFEwMPEgUwMDAwMjcwMDAwMDAwMDAw"],[15124,[27,200,20],2700,true,"ADMBACcAAAAAAAAQDAEZBRIgMRAMARkFEiAyDAUWBQwgIDMgIAwFFgUMICAxICAQCAETBSAgMSAgEAgBEwUgIDEgIBMDDxIFEwMPEgUwMDAwMjcwMDAwMDAwMDAw"]];
function nativeSample(row){
 const [frame,[d011,d016,d018],score,isCard,encoded]=row;
 const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
 let bits=0,value=0,bytes=[];
 for(const c of encoded){const digit=alphabet.indexOf(c);if(digit<0)throw Error('Invalid archived window');value=(value<<6)|digit;bits+=6;if(bits>=8){bits-=8;bytes.push((value>>bits)&255);}}
 assert.equal(bytes.length,nativeSpans.reduce((n,[,length])=>n+length,0));
 const ram=new Uint8Array(65536);let offset=0;
 for(const [addr,length] of nativeSpans){ram.set(bytes.slice(offset,offset+length),addr);offset+=length;}
 for(const [addr,h] of nativeCode)ram.set(Uint8Array.from(h.match(/../g),v=>parseInt(v,16)),addr);
 return {ram,vic:{d011,d016,d018},frame,score,isCard};
}
test('archived original third-stage RAM windows decode all 13 independent observations',()=>{
 for(const row of nativeRows){
  const {ram,vic,score,isCard}=nativeSample(row);
  const actual=readAztecLocalScore(ram,1024,vic);
  assert.equal(actual?.players[0].score??null,score);
  assert.equal(actual?.kind==='scorecard',isCard);
  if(isCard){assert.equal(actual.players[0].level,3);assert.equal(actual.players[0].phase,1);}
 }
});
test('native live windows reject altered signature, invalid BCD and fifth-loss mode',()=>{
 const {ram,vic}=nativeSample(nativeRows[2]);ram[0x11ba]^=1;assert.equal(readAztecLocalScore(ram,1024,vic),null);
 const fresh=nativeSample(nativeRows[2]);fresh.ram[96]=0xfa;assert.equal(readAztecLocalScore(fresh.ram,1024,fresh.vic),null);
 const loss=nativeSample(nativeRows[9]);assert.equal(loss.ram[2],5);assert.equal(readAztecLocalScore(loss.ram,1024,loss.vic),null);
});

test('altered original code cannot clear a positive retained score on a zero restart card',()=>{
 const x=localFailure(300);
 x.ram[0x11ba]^=1;
 for(let i=0;i<60;i++)x.card(1,0);
 assert.equal(x.o.final.score,300);
 x.ram[0x11ba]^=1;
 for(let i=0;i<24;i++)x.card(1,0);
 assert.equal(x.o.final.score,300);
 x.card(1,0);assert.equal(x.o.final,null);
});
test('interrupted restart streak and two-player zero cards never clear the prior final early',()=>{
 const x=localFailure(300);
 for(let i=0;i<24;i++)x.card(1,0);
 x.ram[8]=2;for(let i=0;i<30;i++)x.card(1,0);
 assert.equal(x.o.final.score,300);
 x.ram[8]=1;
 for(let i=0;i<24;i++)x.card(1,0);
 x.o.observe({ran:false});assert.equal(x.o.final.score,300);
 x.card(1,0);assert.equal(x.o.final,null);
});

test('native mixed Temple return switches card mode while death counter is still five',()=>{
 const x=level3();for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(216,28);}
 x.transition(5);x.transition(5);x.transition(5,200);assert.equal(x.o.phase,'level3-card-switch');assert.equal(x.o.final,null);
 x.bcd(2760);x.transition(0,200);assert.equal(x.o.phase,'level3-reset-return');
 for(let i=0;i<24;i++)assert.equal(x.card(3,2760),null);
 const f=x.card(3,2760);assert.equal(f.score,2760);assert.equal(f.eligibleForSubmission,false);assert.equal(f.verified,false);assert.equal(x.o.phase,'completed');
});
test('early card-mode switch cannot bypass five losses, revert mode, skip reset or exceed transition budget',()=>{
 const early=level3();early.transition(4,200);assert.equal(early.o.phase,'invalid');
 for(const alter of [x=>x.transition(5),x=>x.transition(4,200),x=>{x.ram[3]=0x34;x.transition(5,200)},x=>{x.bcd(2650);x.transition(5,200)},x=>{for(let i=0;i<13;i++)x.transition(5,200)},x=>x.card(3,2760),x=>{x.ram[8]=2;x.transition(5,200)}]){
  const x=level3();for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(216,28);}x.transition(5);x.transition(5,200);alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
});
test('mixed native transition locks cabinet final and clears only on stable genuine restart',()=>{
 const cabinet=createAztecCabinetScore(),strict=createAztecFirstGauntletBoundary();
 const x=level3(()=>({observe(s){cabinet.observe(s);return strict.observe(s)},get phase(){return strict.phase},get final(){return strict.final}}));
 for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(216,28);}x.transition(5);x.transition(5);x.transition(5,200);x.bcd(2760);x.transition(0,200);
 for(let i=0;i<25;i++)x.card(3,2760);
 assert.equal(cabinet.final.score,2760);assert.equal(cabinet.retained.terminalDisplayStable,true);assert.equal(cabinet.retained.eligibleForSubmission,false);
 for(let i=0;i<24;i++)x.card(1,0);assert.equal(cabinet.final.score,2760);x.card(1,0);assert.equal(cabinet.final,null);
 x.live(0);for(let n=1;n<=4;n++)x.live(n);x.transition(5);x.transition(0,200);for(let i=0;i<25;i++)x.card(1,10);assert.equal(cabinet.final.score,10);
});

function level4(factory){
 const x=level3(factory);
 x.transition(0);assert.equal(x.o.phase,'level3-success-returning');x.transition(0);
 x.ram[3]=0x34;x.bcd(3760);x.transition(0,200);assert.equal(x.o.phase,'level3-success-card');
 x.transition(0,200);
 for(let i=0;i<24;i++)assert.equal(x.card(4,3760),null);
 assert.equal(x.o.templeClear,null);assert.equal(x.card(4,3760),null);
 assert.equal(x.o.templeClear.score,3760);assert.equal(x.o.final,null);
 x.transition(0,200);assert.equal(x.o.phase,'level4-entering');x.observe(214,30);assert.equal(x.o.phase,'level4-active');
 return x;
}
function fourLosses(x){for(const [death,d016] of [[1,214],[2,212],[3,213],[4,209]]){x.ram[2]=death;assert.equal(x.observe(d016,30),null);}}
function fourthReturn(x){fourLosses(x);x.transition(5,192);assert.equal(x.o.phase,'level4-returning');x.transition(5,192);x.bcd(3880);x.transition(0,200);assert.equal(x.o.phase,'level4-reset-return');}
test('fourth-stage original scrolling modes report live score; fifth loss waits for the post-loss bonus and stable card',()=>{
 const x=level4();
 for(let v=208;v<=214;v++){assert.equal(readAztecLocalScore(x.ram,1024,{d011:27,d016:v,d018:30}).players[0].score,3760);assert.equal(x.observe(v,30),null);}
 fourthReturn(x);assert.equal(x.o.final,null);x.transition(0,200);
 for(let i=0;i<24;i++)assert.equal(x.card(4,3880),null);
 assert.deepEqual(x.card(4,3880),{kind:'aztec-fourth-challenge-evidence',score:3880,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 assert.equal(x.card(4,3990),null);assert.equal(x.o.final.score,3880);
});
test('fourth stage rejects malformed scrolling, skipped lives, changed player, invalid score and unknown next-stage progression',()=>{
 for(const change of [x=>x.observe(215,30),x=>{x.ram[2]=2;x.observe(214,30)},x=>{x.ram[8]=2;x.observe(214,30)},x=>{x.ram[96]=0xfa;x.observe(214,30)},x=>{x.ram[0x64]=1;x.observe(214,30)},x=>{x.bcd(3750);x.observe(214,30)},x=>x.card(5,5000),x=>x.transition(5,192)]){
  const x=level4();change(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
});
test('fourth-stage failure cannot skip reset, revert modes, swap level or accept an unstable card',()=>{
 const skipped=level4();fourLosses(skipped);skipped.transition(5,192);skipped.card(4,3880);assert.equal(skipped.o.phase,'invalid');
 for(const change of [x=>x.transition(5,192),x=>x.card(5,3880),x=>{x.card(4,3880);x.card(4,3890)},x=>{x.ram[8]=2;x.card(4,3880)},x=>{for(let i=0;i<13;i++)x.transition(0,200)}]){
  const x=level4();fourthReturn(x);change(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
});
test('fourth-stage cabinet freezes 3880 until a genuine stable zero restart and retains a separate next attempt',()=>{
 const cabinet=createAztecCabinetScore(),strict=createAztecFirstGauntletBoundary();
 const x=level4(()=>({observe(s){cabinet.observe(s);return strict.observe(s)},get phase(){return strict.phase},get final(){return strict.final},get templeClear(){return strict.templeClear}}));
 fourthReturn(x);for(let i=0;i<25;i++)x.card(4,3880);
 assert.equal(cabinet.final.score,3880);assert.equal(cabinet.retained.eligibleForSubmission,false);
 x.card(4,4500);assert.equal(cabinet.retained.players[0].score,3880);
 for(let i=0;i<24;i++)x.card(1,0);assert.equal(cabinet.final.score,3880);x.card(1,0);assert.equal(cabinet.final,null);
 x.live(0);for(let n=1;n<=4;n++)x.live(n);x.transition(5);x.transition(0,200);for(let i=0;i<25;i++)x.card(1,10);assert.equal(cabinet.final.score,10);
});
