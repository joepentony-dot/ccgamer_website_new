import {createAztecLocalAttempt} from '../js/ccg-c64/arena/games/aztec-challenge/local-attempt.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createAztecFirstGauntletBoundary} from '../js/ccg-c64/arena/games/aztec-challenge/first-gauntlet-boundary.mjs';
import {readAztecLocalScore,createLocalScoreReader} from '../js/ccg-c64/arena/view/future-local-score.mjs';
const code=[
[0x11ba,'a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10'],
[0x1456,'f818b56069109560b56169009561b56269009562b56369009563']];
function fixture(onSample){
 const o=createAztecFirstGauntletBoundary(),ram=new Uint8Array(65536);let frame=0;
 for(const [a,h] of code)ram.set(Uint8Array.from(h.match(/../g),x=>parseInt(x,16)),a);
 ram[8]=1;
 function observe(d016,d018,d011=27){const sample={ram,screenBase:0x400,vic:{d011,d016,d018},ran:true,frame:++frame};onSample?.(sample);return o.observe(sample);}
 function bcd(score){let n=score;for(let i=0;i<4;i++){const pair=n%100;ram[0x60+i]=Math.floor(pair/10)*16+pair%10;n=Math.floor(n/100);}}
 function card(level,score,phase=1,beforeObserve){
  ram[2]=0;ram[3]=0x30+level;bcd(score);ram.fill(32,0x400,0x400+1000);
  function write(row,col,s){ram.set(Array.from(s,c=>{const n=c.charCodeAt(0);return n>=65&&n<=90?n-64:n;}),0x400+row*40+col);}
  for(const [slot,col] of [[1,2],[2,28]]){
   write(3,col,'PLAYER '+slot);write(5,col,'LEVEL'+String(slot===1?level:1));write(7,col,'PHASE'+String(phase));write(10,col,'SCORE');write(12,col,String(slot===1?score:0).padStart(8,'0'));
  }
  beforeObserve?.(ram);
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

function level2(onSample){const x=fixture(onSample);x.live(1);x.transition(1);x.transition(0,200);for(let i=0;i<25;i++)x.card(2,1060);x.transition(0,200);assert.equal(x.o.phase,'level2-entering');x.observe(216,30,17);assert.equal(x.o.phase,'level2-active');return x;}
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

function level3(onSample){const x=level2(onSample);for(const n of [1,2]){x.ram[2]=n;x.observe(216,30,151);}x.observe(216,20,151);x.transition(0,200);x.ram[3]=0x33;x.transition(0,200);for(let i=0;i<25;i++)x.card(3,2660);x.transition(0,200);x.observe(216,28);assert.equal(x.o.phase,'level3-active');return x;}
test('third challenge original mode retains live score and freezes only after the fifth loss and stable same-level card',()=>{const x=level3();assert.equal(readAztecLocalScore(x.ram,0x400,{d011:27,d016:216,d018:28}).players[0].score,2660);for(let n=1;n<=4;n++){x.ram[2]=n;assert.equal(x.observe(216,28),null);}x.transition(5);assert.equal(x.o.phase,'level3-returning');x.bcd(2700);x.transition(0,200);assert.equal(x.o.phase,'level3-reset-return');for(let i=0;i<24;i++)assert.equal(x.card(3,2700),null);const f=x.card(3,2700);assert.deepEqual(f,{kind:'aztec-third-challenge-evidence',score:2700,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});assert.equal(x.card(3,2710),null);assert.equal(x.o.final.score,2700);});
test('third challenge rejects unknown mode, two players, skipped lives, premature return, and decreasing score',()=>{for(const alter of [x=>x.observe(216,28,26),x=>{x.ram[8]=2;x.observe(216,28)},x=>{x.ram[2]=2;x.observe(216,28)},x=>{x.transition(0);for(let i=0;i<13;i++)x.transition(0)},x=>{x.bcd(2650);x.observe(216,28)},x=>{x.ram[3]=0x34;x.observe(216,28)}]){const x=level3();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}});
test('third challenge never publishes a stage-four or inconsistent return card, and reset starts a fresh observer',()=>{for(const alter of [x=>x.card(4,2700),x=>{x.card(3,2700);x.card(3,2710)},x=>x.transition(5),x=>{x.ram[8]=2;x.card(3,2700)}]){const x=level3();for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(216,28);}x.transition(5);x.bcd(2700);x.transition(0,200);alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}const fresh=fixture();assert.equal(fresh.o.phase,'gauntlet');assert.equal(fresh.o.final,null);});


test('Gauntlet fifth loss requires the same packed score throughout the return card',()=>{
 for(const index of [0,12,24]){
  for(const corrupt of [x=>{x.ram[3]=0x32;},x=>x.bcd(290),x=>{x.ram[0x60]=0xfa;},x=>{x.ram[0x64]=1;}]){
   const x=fixture();
   for(let i=1;i<=4;i++)x.live(i,300);
   x.transition(5);x.transition(0,200);
   for(let i=0;i<25;i++){
    if(i!==index)x.card(1,300);
    else{
     if(!i){
      // Populate a separate screen so the first observed card is already inconsistent.
      const screen=fixture();screen.card(1,300);
      x.ram.set(screen.ram.subarray(0x400,0x400+1000),0x400);
     }
     corrupt(x);x.observe(200,20);
    }
   }
   assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
  }
 }
});

test('Gauntlet clearance requires consistent Stairs RAM from the first card through departure',()=>{
 for(const frames of [0,1,24,25,40]){
  for(const corrupt of [
   ram=>{ram[3]=0x31;},
   ram=>{ram[0x60]=0x70;},
   ram=>{ram[0x60]=0xfa;},
   ram=>{ram[0x64]=1;}
  ]){
   const x=fixture();
   x.live(1);x.transition(1);x.transition(0,200);
   for(let i=0;i<frames;i++)x.card(2,1060);
   assert.notEqual(x.o.phase,'invalid');
   assert.equal(x.card(2,1060,1,corrupt),null);
   assert.equal(x.o.phase,'invalid','contradiction after '+frames+' matching frames');
   if(frames<25)assert.equal(x.o.stageClear,null);
   x.card(2,1060);
   assert.equal(x.o.phase,'invalid');
   assert.equal(x.o.final,null);
  }
 }
});

test('Aztec retains a confirmed local final across idle callbacks without counting idle frames',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');
 let retained,last;
 const x=fixture(sample=>{
  last=sample;
  retained=tracker.observe(sample,reader.observe(sample));
 });
 for(let n=1;n<=4;n++)x.live(n);
 x.transition(5);x.transition(0,200);
 for(let i=0;i<25;i++)x.card(1,10);
 assert.equal(retained.score,10);
 const frozen=retained;
 for(let i=0;i<30;i++)assert.equal(tracker.observe({...last,ran:false},null),frozen);
 x.card(1,20);
 assert.equal(retained,frozen);
 assert.equal(retained.eligibleForSubmission,false);
 x.ram[8]=2;
 assert.equal(tracker.observe({...last,ran:false},null),null);
 x.ram[8]=1;x.card(1,20);
 assert.equal(retained,null);
});

test('idle callbacks cannot complete an unconfirmed Aztec fifth loss',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');
 let last;
 const x=fixture(sample=>{
  last=sample;
  assert.equal(tracker.observe(sample,reader.observe(sample)),null);
 });
 for(let n=1;n<=4;n++)x.live(n);
 x.transition(5);x.transition(0,200);
 for(let i=0;i<24;i++)x.card(1,10);
 assert.equal(tracker.observe({...last,ran:false},null),null);
 x.card(1,10);
});

function templeReturn(onSample){const x=level3(onSample);x.transition(0);assert.equal(x.o.phase,'level3-success-returning');x.ram[3]=0x34;x.bcd(3760);x.transition(0,200);assert.equal(x.o.phase,'level3-success-reset');return x;}
test('native Temple clearance retains 3760 as nonterminal after 25 matching level-four cards',()=>{const x=templeReturn();for(let i=0;i<24;i++)assert.equal(x.card(4,3760),null);assert.equal(x.o.templeClear,null);assert.equal(x.card(4,3760),null);assert.deepEqual(x.o.templeClear,{kind:'aztec-temple-clear-evidence',level:4,phase:1,score:3760,deaths:0,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});assert.equal(x.o.phase,'temple-cleared');assert.equal(x.o.final,null);});
test('Temple clear rejects wrong card, BCD, stage, player count, and return reversal',()=>{for(const alter of [x=>x.card(3,3760),x=>x.card(4,3750),x=>x.card(4,3760,2),x=>x.card(4,3760,1,ram=>{ram[0x60]=0xfa}),x=>{x.ram[3]=0x33;x.transition(0)},x=>{x.ram[8]=2;x.card(4,3760)},x=>{x.card(4,3760);x.card(4,3770)}]){const x=templeReturn();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);assert.equal(x.o.templeClear,null);}});

function level4(onSample){const x=templeReturn(onSample);for(let i=0;i<25;i++)x.card(4,3760);x.transition(0,200);assert.equal(x.o.phase,'level4-entering');x.observe(216,30);assert.equal(x.o.phase,'level4-active');return x;}
test('Vermin reads packed score across the eight observed horizontal modes without premature completion',()=>{const x=level4();for(let deaths=0;deaths<=3;deaths++){x.ram[2]=deaths;for(const d of [208,209,210,211,212,213,214,216]){assert.equal(readAztecLocalScore(x.ram,0x400,{d011:27,d016:d,d018:30}).players[0].score,3760);assert.equal(x.observe(d,30),null);assert.equal(x.o.phase,'level4-active');}}});
test('Vermin rejects unsupported scrolling, two players, skipped losses, wrong stage and score corruption',()=>{for(const alter of [x=>x.observe(215,30),x=>{x.ram[8]=2;x.observe(216,30)},x=>{x.ram[2]=2;x.observe(209,30)},x=>{x.ram[3]=0x35;x.observe(216,30)},x=>{x.ram[0x60]=0xfa;x.observe(208,30)},x=>{x.bcd(3750);x.observe(208,30)}]){const x=level4();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}});
test('Vermin mode does not let unknown stages or player counts bypass the reader gate',()=>{for(const alter of [x=>{x.ram[3]=0x35},x=>{x.ram[8]=2},x=>{x.ram[2]=5},x=>{x.ram[0x1456]^=1}]){const x=level4();alter(x);assert.equal(readAztecLocalScore(x.ram,0x400,{d011:27,d016:216,d018:30}),null);}const x=level4();assert.equal(readAztecLocalScore(x.ram,0x400,{d011:27,d016:215,d018:30}),null);});

function verminReturn(onSample){const x=level4(onSample);for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(211,30);}x.transition(5,192);assert.equal(x.o.phase,'level4-returning');x.bcd(3780);x.transition(5,200);assert.equal(x.o.phase,'level4-card-mode');x.bcd(3910);x.transition(0,200);assert.equal(x.o.phase,'level4-reset-return');return x;}
test('Vermin fifth loss freezes 3910 after bonus points and a stable same-level return, once only',()=>{const x=verminReturn();for(let i=0;i<24;i++)assert.equal(x.card(4,3910),null);assert.deepEqual(x.card(4,3910),{kind:'aztec-fourth-challenge-evidence',score:3910,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});assert.equal(x.o.phase,'completed');assert.equal(x.card(4,4200),null);assert.equal(x.o.final.score,3910);});
test('Vermin cannot freeze without exactly five losses, the observed return modes, and a matching card',()=>{for(const alter of [x=>x.card(5,3910),x=>x.card(4,3910,2),x=>x.card(4,3760),x=>x.card(4,3910,1,ram=>{ram[0x64]=1}),x=>{x.card(4,3910);x.card(4,3920)},x=>x.transition(5,192)]){const x=verminReturn();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}for(const n of [0,1,2,3]){const x=level4();for(let d=1;d<=n;d++){x.ram[2]=d;x.observe(211,30)}x.transition(5,192);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);}});

test('Aztec local tracker retains Vermin final through idle and continuation but never exposes a rankable result',()=>{const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');let latest,lastSample;const x=verminReturn(sample=>{lastSample=sample;latest=tracker.observe(sample,reader.observe(sample));});for(let i=0;i<24;i++){x.card(4,3910);assert.equal(latest,null);}x.card(4,3910);const frozen=latest;assert.equal(frozen.score,3910);assert.equal(frozen.eligibleForSubmission,false);for(let i=0;i<20;i++)assert.equal(tracker.observe({...lastSample,ran:false},null),frozen);x.card(4,4200);assert.equal(latest,frozen);x.ram[8]=2;assert.equal(tracker.observe({...lastSample,ran:false},null),null);});

test('mixed Vermin input supports D016=212 and direct C0 fifth-loss to C8 reset, then retains first 3930 final',()=>{const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');let result;const x=level4(sample=>{result=tracker.observe(sample,reader.observe(sample));});for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(212,30);assert.equal(x.o.phase,'level4-active');assert.equal(result,null);}x.transition(5,192);assert.equal(x.o.phase,'level4-returning');x.bcd(3930);x.transition(0,200);assert.equal(x.o.phase,'level4-reset-return');for(let i=0;i<24;i++){x.card(4,3930);assert.equal(result,null);}x.card(4,3930);const first=result;assert.equal(first.score,3930);assert.equal(first.eligibleForSubmission,false);assert.equal(x.o.final.score,3930);x.transition(0,200);x.observe(212,30);x.bcd(4050);x.observe(208,30);assert.equal(result,first);});

function verminSuccess(onSample){
 const x=level4(onSample);for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(211,30);}
 x.transition(4,215);assert.equal(x.o.phase,'level4-success-returning');
 x.transition(4,215);x.ram[3]=0x35;x.bcd(4350);x.transition(0,200);
 assert.equal(x.o.phase,'level4-success-reset');return x;
}
test('native Vermin clearance with one life remaining confirms stage five without freezing a final',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');let result;
 const x=verminSuccess(sample=>{result=tracker.observe(sample,reader.observe(sample));});
 for(let i=0;i<24;i++){assert.equal(x.card(5,4350),null);assert.equal(x.o.verminClear,null);}
 assert.equal(x.card(5,4350),null);
 assert.deepEqual(x.o.verminClear,{kind:'aztec-vermin-clear-evidence',level:5,phase:1,score:4350,deaths:4,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 assert.equal(x.o.final,null);assert.equal(result,null);
 x.card(5,4350);x.observe(216,28);assert.equal(x.o.phase,'level5-active');assert.equal(x.o.final,null);
});
test('Vermin clearance rejects wrong cards, changing score, phase, player count and skipped transition',()=>{
 for(const alter of [x=>x.card(4,4350),x=>x.card(5,4350,2),x=>x.card(5,4350,1,ram=>{ram[8]=2}),x=>x.card(5,4350,1,ram=>{ram[0x60]=0xfa}),x=>{x.card(5,4350);x.card(5,4360)},x=>{for(let i=0;i<13;i++)x.transition(0,200)}]){
  const x=verminSuccess();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.verminClear,null);assert.equal(x.o.final,null);
 }
 const x=level4();x.transition(5,215);assert.equal(x.o.phase,'invalid');
});


function hopaztecActive(onSample){
 const x=verminSuccess(onSample);
 for(let i=0;i<25;i++)x.card(5,4350);
 x.observe(216,28);assert.equal(x.o.phase,'level5-active');return x;
}
function hopaztecReturn(onSample){
 const x=hopaztecActive(onSample);
 for(let n=1;n<=4;n++){x.ram[2]=n;assert.equal(x.observe(216,28),null);}
 assert.equal(x.o.final,null);
 x.transition(5);assert.equal(x.o.phase,'level5-returning');
 x.bcd(4460);x.transition(0,200);assert.equal(x.o.phase,'level5-reset-return');return x;
}
test('Hopaztec original fifth-loss boundary waits for settled same-level card and freezes once',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');let result,sample;
 const x=hopaztecReturn(s=>{sample=s;result=tracker.observe(s,reader.observe(s));});
 for(let i=0;i<24;i++){assert.equal(x.card(5,4460),null);assert.equal(result,null);}
 assert.deepEqual(x.card(5,4460),{kind:'aztec-fifth-challenge-evidence',score:4460,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 const first=result;assert.equal(first.score,4460);assert.equal(first.eligibleForSubmission,false);
 for(let i=0;i<30;i++)assert.equal(tracker.observe({...sample,ran:false},null),first);
 x.observe(216,28);x.card(5,4570);assert.equal(result,first);assert.equal(x.o.final.score,4460);
});
test('Hopaztec reads only exact single-player native active mode and original score routines',()=>{
 const x=hopaztecActive();const v={d011:27,d016:216,d018:28};
 assert.equal(readAztecLocalScore(x.ram,0x400,v).players[0].score,4350);
 for(const alter of [q=>{q.ram[8]=2;},q=>{q.ram[2]=5;},q=>{q.ram[3]=0x37;},q=>{q.ram[0x1456]^=1;}]){
  const q=hopaztecActive();alter(q);assert.equal(readAztecLocalScore(q.ram,0x400,v),null);
 }
 for(const vic of [{...v,d016:215},{...v,d018:20},{...v,d011:26}])assert.equal(readAztecLocalScore(x.ram,0x400,vic),null);
});
test('Hopaztec cannot freeze from unobserved transitions, skipped lives, wrong or unstable return, or a second player',()=>{
 for(const alter of [x=>x.transition(4),x=>{x.ram[2]=2;x.observe(216,28)},x=>{x.ram[8]=2;x.observe(216,28)},x=>{x.bcd(4340);x.observe(216,28)},x=>x.observe(215,28),x=>x.transition(5)]){
  const x=hopaztecActive();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
 for(const alter of [x=>x.card(6,4460),x=>x.card(5,4460,2),x=>x.card(5,4450),x=>x.card(5,4460,1,ram=>{ram[0x64]=1}),x=>{x.card(5,4460);x.card(5,4470)},x=>x.transition(5)]){
  const x=hopaztecReturn();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
});


function hopaztecSuccess(onSample){
 const x=hopaztecActive(onSample);
 for(let n=1;n<=3;n++){x.ram[2]=n;x.observe(216,28);}
 x.transition(3);assert.equal(x.o.phase,'level5-success-returning');
 x.ram[3]=0x36;x.bcd(5010);x.transition(0,200);
 assert.equal(x.o.phase,'level5-success-reset');return x;
}
function sixthActive(onSample){
 const x=hopaztecSuccess(onSample);for(let i=0;i<25;i++)x.card(6,5010);
 x.observe(216,28);assert.equal(x.o.phase,'level6-active');return x;
}
function sixthReturn(onSample){
 const x=sixthActive(onSample);
 for(let n=1;n<=4;n++){x.ram[2]=n;x.observe(216,28);}
 assert.equal(x.o.final,null);
 x.transition(5);assert.equal(x.o.phase,'level6-returning');
 x.bcd(5020);x.transition(0,200);assert.equal(x.o.phase,'level6-reset-return');return x;
}
test('Hopaztec clearance is nonterminal only after 25 stable next-level frames',()=>{
 const x=hopaztecSuccess();
 for(let i=0;i<24;i++){assert.equal(x.card(6,5010),null);assert.equal(x.o.hopaztecClear,null);}
 assert.equal(x.card(6,5010),null);
 assert.deepEqual(x.o.hopaztecClear,{kind:'aztec-hopaztec-clear-evidence',level:6,phase:1,score:5010,deaths:3,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 assert.equal(x.o.final,null);x.observe(216,28);assert.equal(x.o.phase,'level6-active');
});
test('Hopaztec success rejects same-level failure cards, skipped stage, phase, score and player mismatches',()=>{
 for(const alter of [x=>x.card(5,5010),x=>x.card(7,5010),x=>x.card(6,5010,2),x=>x.card(6,5000),x=>x.card(6,5010,1,ram=>{ram[8]=2}),x=>{x.card(6,5010);x.card(6,5020)},x=>{for(let i=0;i<13;i++)x.transition(0,200)}]){
  const x=hopaztecSuccess();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.hopaztecClear,null);assert.equal(x.o.final,null);
 }
});
test('Sixth challenge only settles first final following five losses and retains it through continuation',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');let result,sample;
 const x=sixthReturn(s=>{sample=s;result=tracker.observe(s,reader.observe(s));});
 for(let i=0;i<24;i++){assert.equal(x.card(6,5020),null);assert.equal(result,null);}
 assert.deepEqual(x.card(6,5020),{kind:'aztec-sixth-challenge-evidence',score:5020,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 const first=result;assert.equal(first.score,5020);assert.equal(first.eligibleForSubmission,false);
 for(let i=0;i<30;i++)assert.equal(tracker.observe({...sample,ran:false},null),first);
 x.observe(216,28);x.card(6,5100);assert.equal(result,first);assert.equal(x.o.final.score,5020);
});
test('Sixth challenge refuses unsupported modes, player counts, scores, premature losses and next-stage cards',()=>{
 const v={d011:27,d016:216,d018:28};
 const x=sixthActive();assert.equal(readAztecLocalScore(x.ram,0x400,v).players[0].score,5010);
 for(const alter of [q=>{q.ram[8]=2;},q=>{q.ram[2]=5;},q=>{q.ram[3]=0x37;},q=>{q.ram[0x1456]^=1;}]){const q=sixthActive();alter(q);assert.equal(readAztecLocalScore(q.ram,0x400,v),null);}
 for(const alter of [q=>{q.transition(0);q.card(6,5020);},q=>{q.ram[2]=2;q.observe(216,28)},q=>{q.ram[8]=2;q.observe(216,28)},q=>{q.bcd(5000);q.observe(216,28)},q=>q.observe(215,28),q=>q.transition(5)]){
  const q=sixthActive();alter(q);assert.equal(q.o.phase,'invalid');assert.equal(q.o.final,null);
 }
 for(const alter of [q=>q.card(7,5020),q=>q.card(6,5020,2),q=>q.card(6,5010),q=>q.card(6,5020,1,ram=>{ram[0x64]=1}),q=>{q.card(6,5020);q.card(6,5030)},q=>q.transition(5)]){
  const q=sixthReturn();alter(q);assert.equal(q.o.phase,'invalid');assert.equal(q.o.final,null);
 }
});

function returnForLevel(level,observe){
 if(level>=4)return [verminReturn,hopaztecReturn,sixthReturn][level-4](observe);
 const x=[fixture,level2,level3][level-1](observe);
 for(let n=1;n<=4;n++){
  if(level===1)x.live(n,10);
  else {x.ram[2]=n;level===2?x.observe(216,30,18):x.observe(216,28);}
 }
 if(level===2){x.ram[2]=5;x.observe(216,20,18);}
 else x.transition(5);
 x.bcd([10,1080,2700][level-1]);x.transition(0,200);
 return x;
}
for(const [i,score] of [10,1080,2700,3910,4460,5020].entries()){
 const level=i+1;
 test('Aztec stage '+level+' rejects interrupted final confirmation and rearms on a clean new attempt',()=>{
  const control=createAztecLocalAttempt(),live=createLocalScoreReader('aztec-challenge');
  let confirmed;
  const valid=returnForLevel(level,s=>{confirmed=control.observe(s,live.observe(s));});
  for(let k=0;k<24;k++){valid.card(level,score);assert.equal(confirmed,null);}
  valid.card(level,score);
  assert.equal(confirmed?.score,score);
  assert.equal(confirmed.eligibleForSubmission,false);
  for(const interruption of ['idle','second player','packed score']){
   for(let before=0;before<25;before++){
    const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');
    let last,result;
    const observe=s=>{last=s;result=tracker.observe(s,reader.observe(s));};
    const x=returnForLevel(level,observe);
    for(let k=0;k<before;k++){x.card(level,score);assert.equal(result,null);}
    if(interruption==='idle')result=tracker.observe({...last,ran:false},null);
    else x.card(level,score,1,ram=>{
     if(interruption==='second player')ram[8]=2;
     else ram[0x60]=0xfa;
    });
    assert.equal(result,null);
    x.ram[8]=1;
    for(let k=0;k<26;k++){x.card(level,score);assert.equal(result,null,interruption+' at '+before);}
    const fresh=returnForLevel(1,observe);
    for(let k=0;k<24;k++){fresh.card(1,10);assert.equal(result,null);}
    fresh.card(1,10);
    assert.equal(result?.score,10);
    assert.equal(result.eligibleForSubmission,false);
   }
  }
 });
}

test('all 36 ordered supported stage pairs retain the first local result until a clean new start',()=>{
 const scores=[10,1080,2700,3910,4460,5020];
 for(let first=1;first<=6;first++)for(let second=1;second<=6;second++){
  const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');
  let result,last;
  const observe=s=>{last=s;result=tracker.observe(s,reader.observe(s));};
  const x=returnForLevel(first,observe);
  for(let i=0;i<25;i++)x.card(first,scores[first-1]);
  const frozen=result;
  assert.equal(frozen?.score,scores[first-1],first+' first score');
  assert.equal(frozen.eligibleForSubmission,false);
  x.card(first,scores[first-1]+10);
  assert.equal(result,frozen);
  assert.equal(tracker.observe({...last,ran:false},null),frozen);
  const y=returnForLevel(second,observe);
  for(let i=0;i<24;i++){y.card(second,scores[second-1]);assert.equal(result,null);}
  y.card(second,scores[second-1]);
  assert.equal(result?.score,scores[second-1],first+' → '+second);
  assert.equal(result.eligibleForSubmission,false);
  assert.notEqual(result,frozen);
 }
});

test('unqualified seventh-stage transitions cannot produce a local final or a rankable result',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');
 let result;
 const x=sixthActive(s=>{result=tracker.observe(s,reader.observe(s));});
 x.ram[3]=0x37;x.observe(216,28);
 assert.equal(x.o.phase,'invalid');
 for(let i=0;i<30;i++)x.card(7,6000);
 assert.equal(x.o.final,null);assert.equal(result,null);
});

test('synthetic zero-point fifth-loss card retains local zero and never grants submission eligibility',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');
 let result,last;
 const x=fixture(s=>{last=s;result=tracker.observe(s,reader.observe(s));});
 for(let i=1;i<=4;i++)x.live(i,0);
 x.transition(5);x.transition(0,200);
 for(let i=0;i<24;i++){x.card(1,0);assert.equal(result,null);}
 x.card(1,0);
 assert.equal(result?.score,0);assert.equal(result.eligibleForSubmission,false);
 const frozen=result;
 for(let i=0;i<30;i++){x.card(1,0);assert.equal(result,frozen);}
 assert.equal(tracker.observe({...last,ran:false},null),frozen);
});
test('synthetic zero-score idle card without five deaths is never final',()=>{
 const tracker=createAztecLocalAttempt(),reader=createLocalScoreReader('aztec-challenge');
 let result;
 const x=fixture(s=>{result=tracker.observe(s,reader.observe(s));});
 for(let i=0;i<30;i++){x.card(1,0);assert.equal(result,null);}
});

import {ARENA_SCORE_PROFILES,admittedArenaRunProfile,exactArenaScoreProfile} from '../js/ccg-c64/arena/client/arena-score-profiles.mjs';
import {createSupabaseRankedRun} from '../js/ccg-c64/arena/client/arena-supabase-ranked-run.mjs';
import {createArenaSupabaseTransport,openArenaHostedPilot} from '../js/ccg-c64/arena/client/arena-supabase-transport.mjs';
const aztec='c64-aztec-challenge';
const crossfire=ARENA_SCORE_PROFILES['c64-crossfire-sierra-online'];
// Fictional profile and inert dependencies; no request, account or production write.
const candidate={...crossfire,gameKey:aztec,catalogId:'owner-crt-more-aztec-challenge',mediaSha256:'5bea5808239bd9eefafd1c20a3d3b2c0cb65bac52b68e71b569f77f2e3ad4795',finalKind:'aztec-sixth-challenge-evidence'};
const grants={dropzoneAdmission:true,paradroidAdmission:true};
test('other-game admission cannot admit Aztec or reinterpret its local final',()=>{
 assert.equal(admittedArenaRunProfile(aztec,grants),null);
 assert.equal(exactArenaScoreProfile(candidate,grants),false);
 assert.equal(exactArenaScoreProfile(crossfire,grants),true);
 const no=()=>{throw Error('Unexpected transport call');};
 const transport={enabled:true,start:no,finish:no,cancel:no,status:no,board:no,close:no};
 assert.equal(createSupabaseRankedRun({enabled:true,gameKey:aztec,...grants,transport,coldBoot:no}),null);
 assert.ok(createSupabaseRankedRun({enabled:true,gameKey:crossfire.gameKey,...grants,transport,coldBoot:no}));
});
test('Aztec rejects transport and private pilot before touching auth or network',async()=>{
 let calls=0;const no=()=>{calls++;throw Error('Unexpected request');};
 const win={location:{origin:'https://www.cheekycommodoregamer.co.uk',pathname:'/emulator/c64/',search:'?arena-pilot=1'},CCG_SUPABASE_URL:'https://lcslgxpgmttaexsorxik.supabase.co',CCG_SUPABASE_ANON_KEY:'sb_publishable_inert_test',CCG_ARENA_TOP5_ENABLED:true,ccgSupabase:{getClient:no}};
 assert.equal(createArenaSupabaseTransport({enabled:true,win,profile:candidate,fetchImpl:no,...grants}),null);
 const valid=createArenaSupabaseTransport({enabled:true,win,profile:crossfire,fetchImpl:no,...grants});assert.ok(valid);valid.close();
 assert.equal(await openArenaHostedPilot({win,gameKey:aztec,fetchImpl:no,makeTransport:no}),null);
 assert.equal(calls,0);
});

// Candidate only: native continuation observed D8/14 at 32314, reset to stage
// 0x37/C8/14 at 32316 and seventh card at 32319. Not first-attempt qualification.
function piranhaSuccess(onSample){
 const x=sixthActive(onSample);for(let n=1;n<=2;n++){x.ram[2]=n;x.observe(216,28);}
 x.transition(2);assert.equal(x.o.phase,'level6-success-returning');
 x.ram[3]=0x37;x.bcd(5880);x.transition(0,200);assert.equal(x.o.phase,'level6-success-reset');return x;
}
test('candidate stage-six success observes stable seventh card without giving a final',()=>{
 const x=piranhaSuccess();for(let i=0;i<24;i++){assert.equal(x.card(7,5880),null);assert.equal(x.o.piranhaClear,null);}
 x.card(7,5880);assert.equal(x.o.phase,'piranha-cleared');assert.deepEqual(x.o.piranhaClear,{kind:'aztec-piranha-clear-evidence',level:7,phase:1,score:5880,deaths:2,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});assert.equal(x.o.final,null);
 x.ram[2]=5;x.observe(216,20);x.card(7,6000);assert.equal(x.o.final,null);
});
test('candidate stage-seven transition rejects incorrect card, two players and unstable score',()=>{
 for(const alter of [x=>x.card(6,5880),x=>x.card(7,5880,2),x=>x.card(7,5880,1,ram=>{ram[8]=2}),x=>{x.card(7,5880);x.card(7,5890)},x=>x.card(7,5000)]){const x=piranhaSuccess();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);assert.equal(x.o.piranhaClear,null);}
});
test('fifth loss cannot be reinterpreted as a seventh-stage clear',()=>{
 const x=sixthReturn();x.card(7,5880);assert.equal(x.o.phase,'invalid');assert.equal(x.o.piranhaClear,null);assert.equal(x.o.final,null);
});

function seventhActive(onSample){
 const x=piranhaSuccess(onSample);for(let i=0;i<25;i++)x.card(7,5880);
 // Match native C8/1C entry.
 x.observe(200,28);assert.equal(x.o.phase,'level7-active');return x;
}
test('candidate seventh live reader requires single player, exact mode and scoring code',()=>{
 const x=seventhActive(),vic={d011:27,d016:200,d018:28};
 assert.deepEqual(readAztecLocalScore(x.ram,0x400,vic),{kind:'live-ram',selectedPlayers:1,players:[{slot:1,score:5880}]});
 for(const [addr,invalid] of [[8,2],[2,5],[3,54],[0x60,0xfa],[0x11ba,0],[0x64,1]]){
  const old=x.ram[addr];x.ram[addr]=invalid;assert.equal(readAztecLocalScore(x.ram,0x400,vic),null);x.ram[addr]=old;
 }
 assert.equal(readAztecLocalScore(x.ram,0x400,{...vic,d016:216}),null);
 assert.notEqual(readAztecLocalScore(x.ram,0x400,{...vic,d018:20})?.kind,'live-ram');
 assert.equal(readAztecLocalScore(x.ram,0x400,vic).players[0].score,5880); // shared local reader
});
function seventhReturn(onSample){
 const x=seventhActive(onSample);for(let i=1;i<=4;i++){x.ram[2]=i;x.observe(200,28);}
 x.ram[2]=5;x.observe(200,28);assert.equal(x.o.phase,'level7-fifth-loss');return x;
}
test('candidate seventh fifth-loss sequence emits a single local-only stable final',()=>{
 const x=seventhReturn();x.transition(5,200);assert.equal(x.o.phase,'level7-returning');
 x.bcd(5890);x.transition(0,200);assert.equal(x.o.phase,'level7-reset-return');
 for(let i=0;i<24;i++){assert.equal(x.card(7,5890),null);assert.equal(x.o.final,null);}
 const f=x.card(7,5890);assert.deepEqual(f,{kind:'aztec-seventh-challenge-evidence',score:5890,frame:x.frame,stableFrames:25,verified:false,eligibleForSubmission:false});
 assert.equal(x.o.phase,'completed');for(let i=0;i<30;i++)assert.equal(x.card(7,9990),null);assert.equal(x.o.final,f);
});
test('candidate seventh refuses skipped deaths, mode substitution, reset without return, and unstable score',()=>{
 for(const alter of [x=>{x.ram[2]=2;x.observe(200,28)},x=>{x.ram[2]=5;x.observe(200,20)},x=>{x.ram[3]=0x31;x.observe(200,28)},x=>{x.bcd(5870);x.observe(200,28)}]){
  const x=seventhActive();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
 for(const alter of [x=>x.transition(0,200),x=>{x.transition(5,200);x.card(7,5890)},x=>{x.transition(5,200);x.transition(0,200);x.card(7,5880);x.card(7,5890)}]){
  const x=seventhReturn();alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
});

import {createAztecRankedObserverCandidate} from '../js/ccg-c64/arena/games/aztec-challenge/ranked-observer.mjs';
const makeCandidate=()=>createAztecRankedObserverCandidate({mediaVerified:true,freshMachine:true});
function candidateFeed({arm=true}={}){
 const c=makeCandidate(),events=[];let first=true,last;
 const feed=sample=>{
  last=sample;
  if(first){
   first=false;
   assert.equal(c.canArm,false);
   for(let i=0;i<24;i++){assert.equal(c.observe(sample,true),null);assert.equal(c.canArm,false);}
   c.observe(sample,true);assert.equal(c.canArm,true);
   if(arm){assert.equal(c.arm(),true);assert.equal(c.arm(),false);}
  }else{const event=c.observe(sample,true);if(event)events.push(event);}
 };
 return {c,events,feed,get last(){return last;}};
}
test('candidate adapter requires explicit fresh exact-media construction',()=>{
 for(const opts of [{},{mediaVerified:true},{freshMachine:true},{mediaVerified:false,freshMachine:true}])assert.equal(createAztecRankedObserverCandidate(opts),null);
 assert.equal(makeCandidate().canArm,false);
});
test('candidate adapter normalises first loss once and locks native continuation',()=>{
 const t=candidateFeed(),x=fixture(t.feed);assert.equal(t.c.phase,'running');
 for(let i=1;i<=4;i++)x.live(i,300);x.transition(5);x.transition(0,200);
 for(let i=0;i<25;i++)x.card(1,300);
 assert.deepEqual(t.events,[{kind:'aztec-crt-local-final-candidate',score:300,stableFrames:25,verified:false,eligibleForSubmission:false}]);
 assert.equal(t.c.phase,'completed');
 for(let i=0;i<40;i++)x.card(1,3000);assert.equal(t.events.length,1);assert.equal(t.c.canArm,false);
 t.c.reset();for(let i=0;i<30;i++)x.card(1,0);assert.equal(t.c.canArm,false);assert.equal(t.events.length,1);
});
test('candidate zero loss completes with no positive final and cannot rearm a continued zero card',()=>{
 const t=candidateFeed(),x=fixture(t.feed);for(let i=1;i<=4;i++)x.live(i,0);x.transition(5);x.transition(0,200);
 for(let i=0;i<25;i++)x.card(1,0);assert.equal(t.c.phase,'completed');assert.equal(t.events.length,0);assert.equal(t.c.canArm,false);
 t.c.reset();for(let i=0;i<30;i++)x.card(1,0);assert.equal(t.c.canArm,false);
});
test('candidate refuses unarmed game, idle callback or two-player substitution',()=>{
 const a=candidateFeed({arm:false});fixture(a.feed);assert.equal(a.c.phase,'invalid');assert.equal(a.c.canArm,false);
 const b=candidateFeed();fixture(b.feed);assert.equal(b.c.observe(b.last,false),null);assert.equal(b.c.phase,'invalid');
 const c=candidateFeed();const x=fixture(c.feed);x.ram[8]=2;x.observe(216,30);assert.equal(c.c.phase,'invalid');
});
test('candidate normalises all-stage path only after actual boundary output, never a stage-clear',()=>{
 const t=candidateFeed(),x=seventhReturn(t.feed);assert.equal(t.c.phase,'running');assert.equal(t.events.length,0);
 x.transition(5,200);x.bcd(5890);x.transition(0,200);
 for(let i=0;i<24;i++){x.card(7,5890);assert.equal(t.events.length,0);}
 x.card(7,5890);assert.equal(t.c.phase,'completed');assert.deepEqual(t.events,[{kind:'aztec-crt-local-final-candidate',score:5890,stableFrames:25,verified:false,eligibleForSubmission:false}]);
 x.card(7,9990);assert.equal(t.events.length,1);
});

import {createObservedArenaHost} from '../js/ccg-c64/arena/client/arena-observed-host.mjs';
const aztecProfile=ARENA_SCORE_PROFILES[aztec];
const SOURCE='https://lcslgxpgmttaexsorxik.supabase.co',SITE='https://www.cheekycommodoregamer.co.uk';
function fakeAuthenticatedArena(){
 const id='11111111-1111-4111-8111-111111111111',sid='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
 const token='e30.'+Buffer.from(JSON.stringify({sub:id,session_id:sid,role:'authenticated',aud:'authenticated',iss:SOURCE+'/auth/v1',exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')+'.fake';
 let session={user:{id},access_token:token},best=0,receipt=0,active=null;const calls=[];
 const when='2026-12-21T11:00:00Z',trust='community-unverified';
 const win={location:{origin:SITE,pathname:'/emulator/c64/',search:''},CCG_SUPABASE_URL:SOURCE,CCG_SUPABASE_ANON_KEY:'sb_publishable_inert_fixture',ccgSupabase:{getClient:async()=>({auth:{getSession:async()=>({data:{session}})}})}};
 const reply=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}});
 async function fetchImpl(url,init){
  // All operations are simulated locally; reject unknown URLs and any unexpected auth.
  const rpc=url.replace(SOURCE+'/rest/v1/rpc/','');assert.equal(url,SOURCE+'/rest/v1/rpc/'+rpc);
  const body=JSON.parse(init.body);assert.equal(body.p_game_key,aztec);assert.equal(init.credentials,'omit');calls.push({rpc,body});
  if(rpc==='ccg_arena_top5_board'){assert.equal(body.p_limit,10);return reply(best?[{displayName:'Fixture Pilot',score:best,achievedAt:when}]:[]);}
  assert.equal(init.headers.Authorization,'Bearer '+token);
  if(rpc==='ccg_arena_top5_personal_best')return reply({score:best,achievedAt:when});
  assert.equal(rpc,'ccg_arena_top5_attempt');
  const p=body.p_request;
  if(p.action==='start'){
   assert.equal(p.gameKey,aztec);assert.equal(p.catalogId,aztecProfile.catalogId);assert.equal(p.mediaSha256,aztecProfile.mediaSha256);assert.equal(p.mediaBytes,65728);assert.equal(active,null);
   active={attemptId:'bbbbbbbb-bbbb-4bbb-8bbb-'+String(++receipt).padStart(12,'0'),nonce:'a'.repeat(64)};
   return reply({status:'started',...active,expiresAt:new Date(Date.now()+60000).toISOString(),verification:trust,publicRankingUpdated:false});
  }
  assert.equal(p.attemptId,active.attemptId);assert.equal(p.nonce,active.nonce);
  if(p.action==='cancel'){active=null;return reply({status:'cancelled',publicRankingUpdated:false});}
  assert.equal(p.action,'finish');assert.equal(p.diagnostic.kind,'aztec-crt-local-final-candidate');assert.equal(p.diagnostic.score,p.score);assert.equal(p.diagnostic.stableGameOverFrames,25);assert.equal(p.diagnostic.trust,'unverified-client-session');
  const updated=p.score>best;best=Math.max(best,p.score);const attemptId=active.attemptId;active=null;return reply({status:updated?'recorded':'not-ranked',attemptId,verification:trust,publicRankingUpdated:updated});
 }
 return {win,fetchImpl,calls,get best(){return best;},logout(){session=null;}};
}
function captureTrace(score,{seventh=false}={}){
 const samples=[],feed=s=>samples.push({...s,ram:s.ram.slice()});
 if(seventh){const x=seventhReturn(feed);x.transition(5,200);x.bcd(score);x.transition(0,200);for(let i=0;i<25;i++)x.card(7,score);}
 else{const x=fixture(feed);for(let i=1;i<=4;i++)x.live(i,score);x.transition(5);x.transition(0,200);for(let i=0;i<25;i++)x.card(1,score);}
 return samples;
}
async function stagedSession(db,score,{seventh=false}={}){
 const observer=makeCandidate(),states=[],boards=[];
 const host=createObservedArenaHost({enabled:true,aztecAdmission:true,gameKey:aztec,win:db.win,fetchImpl:db.fetchImpl,observer,onStatus:s=>states.push(s),onBoard:b=>boards.push(b)});
 assert(host);
 const samples=captureTrace(score,{seventh});
 for(let i=0;i<25;i++)await host.observe(samples[0],{ran:true,mask:0});
 assert(host.canArm);assert((await host.reserve('Fixture Pilot'))?.ready);assert(host.arm());
 let result;for(const sample of samples.slice(1)){const r=await host.observe(sample,{ran:true,mask:0});if(r)result=r;}
 assert.equal(observer.phase,'completed');assert.equal(host.canArm,false);
 // This is a continued scorecard, not another fresh native machine.
 for(let i=0;i<30;i++)await host.observe(samples.at(-1),{ran:true,mask:0});
 assert.equal(host.canArm,false);host.dispose();return {result,states,boards};
}
test('staged exact Aztec profile is default-off and not inherited from another game',()=>{
 const db=fakeAuthenticatedArena();
 assert.equal(admittedArenaRunProfile(aztec,{paradroidAdmission:true,dropzoneAdmission:true}),null);
 assert.equal(admittedArenaRunProfile(aztec,{aztecAdmission:true}),aztecProfile);
 assert.equal(exactArenaScoreProfile({...aztecProfile,mediaBytes:1},{aztecAdmission:true}),false);
 assert.equal(createObservedArenaHost({enabled:true,paradroidAdmission:true,gameKey:aztec,win:db.win,fetchImpl:db.fetchImpl,observer:makeCandidate()}),null);
 assert.equal(createArenaSupabaseTransport({enabled:true,win:db.win,profile:aztecProfile,fetchImpl:db.fetchImpl}),null);
 assert.equal(db.calls.length,0);
});
test('staged shared observer, authenticated transport and run settle first final, lower best and zero via simulated RPC',async()=>{
 const db=fakeAuthenticatedArena();
 const first=await stagedSession(db,6360,{seventh:true});assert.equal(first.result.status,'recorded');assert.equal(db.best,6360);assert.equal(first.boards.at(-1)[0].score,6360);
 const lower=await stagedSession(db,300);assert.equal(lower.result.status,'not-ranked');assert.equal(db.best,6360);assert(lower.states.some(s=>s.personalBest===6360));
 const zero=await stagedSession(db,0);assert.equal(zero.result.status,'cancelled');assert.equal(db.best,6360);
 const actions=db.calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action);assert.deepEqual(actions,['start','finish','start','finish','start','cancel']);
});
test('staged explicit Aztec grant does not bypass missing website auth',async()=>{
 const db=fakeAuthenticatedArena();db.logout();const host=createObservedArenaHost({enabled:true,aztecAdmission:true,gameKey:aztec,win:db.win,fetchImpl:db.fetchImpl,observer:makeCandidate()});
 const s=captureTrace(300)[0];for(let i=0;i<25;i++)await host.observe(s,{ran:true,mask:0});assert(host.canArm);
 assert.equal(await host.reserve('Fixture Pilot'),null);assert.equal(db.calls.length,0);host.dispose();
});

import {createAztecNativeControllerCandidate} from '../js/ccg-c64/arena/games/aztec-challenge/native-ranked-controller.mjs';
const admittedController={enabled:true,mediaVerified:true,freshMachine:true,aztecAdmission:true};
const member={mode:'ranked',memberId:'11111111-1111-4111-8111-111111111111',displayName:'Fixture Pilot',consent:true};
function controllerFixture({participation=member,fetchOverride}={}){
 const db=fakeAuthenticatedArena(),statuses=[];
 let p=participation;
 const c=createAztecNativeControllerCandidate({...admittedController,win:db.win,
  fetchImpl:fetchOverride?fetchOverride(db.fetchImpl):db.fetchImpl,getParticipation:()=>p,onStartStatus:s=>statuses.push(s)});
 const samples=captureTrace(300),observe=s=>c.observe({...s,meta:{ran:true,mask:0}});
 return {db,c,statuses,samples,observe,ready(n=25){for(let i=0;i<n;i++)observe(samples[0]);},setParticipation(next){p=next;c.participationChanged();}};
}
async function until(predicate){
 for(let i=0;i<100;i++){if(predicate())return;await new Promise(resolve=>setImmediate(resolve));}
 assert(predicate(),'expected asynchronous transition');
}
test('native controller requires all four admission gates and stays unmounted',()=>{
 const db=fakeAuthenticatedArena();
 for(const key of Object.keys(admittedController)){
  assert.equal(createAztecNativeControllerCandidate({...admittedController,[key]:false,win:db.win,getParticipation:()=>member,fetchImpl:db.fetchImpl}),null);
 }
 assert.equal(db.calls.length,0);
});
test('normal FIRE is held until 25 stable frames and authenticated start acknowledgement',async()=>{
 let release;const held=new Promise(resolve=>{release=resolve;});
 const t=controllerFixture({fetchOverride:fetcher=>async(url,init)=>{
  const body=JSON.parse(init.body);if(body.p_request?.action==='start')await held;return fetcher(url,init);
 }});
 t.ready(1);assert.equal(t.c.filterNativeFire(0xef),0xff);assert.equal(t.c.canArm,false);
 t.ready(24);assert(t.c.canArm);assert.equal(t.c.filterNativeFire(0xef),0xff);
 await until(()=>t.statuses.includes('preparing'));assert.equal(t.c.filterNativeFire(0xef),0xff);
 release();await until(()=>t.statuses.includes('ranked-started'));
 assert.equal(t.c.observerPhase,'armed');assert.equal(t.c.filterNativeFire(0xff),0xef);
 let result;for(const sample of t.samples.slice(1)){const r=await t.observe(sample);if(r)result=r;}
 assert.equal(result.status,'recorded');assert.equal(t.db.best,300);assert.equal(t.c.observerPhase,'completed');
 assert.equal(t.c.filterNativeFire(0xef),0xef);
 assert.equal(t.db.calls.filter(x=>x.body.p_request?.action==='finish').length,1);t.c.dispose();
});
test('guest FIRE stays native and signing in before next frame cannot adopt that attempt',()=>{
 const t=controllerFixture({participation:{mode:'guest'}});
 t.ready();assert.equal(t.c.filterNativeFire(0xef),0xef);assert.equal(t.c.observerPhase,'invalid');
 t.setParticipation(member);t.ready();assert.equal(t.c.canArm,false);assert.equal(t.c.filterNativeFire(0xef),0xef);
 for(const sample of t.samples.slice(1))t.observe(sample);
 assert.equal(t.db.calls.length,0);t.c.dispose();
});
test('sign-out during reservation never delivers delayed ranked FIRE and leaves local play available',async()=>{
 let release;const held=new Promise(resolve=>{release=resolve;});
 const t=controllerFixture({fetchOverride:fetcher=>async(url,init)=>{
  const body=JSON.parse(init.body);if(body.p_request?.action==='start')await held;return fetcher(url,init);
 }});
 t.ready();assert.equal(t.c.filterNativeFire(0xef),0xff);await until(()=>t.statuses.includes('preparing'));
 t.setParticipation({mode:'guest'});release();await until(()=>t.db.calls.some(x=>x.body.p_request?.action==='cancel'));
 assert.equal(t.c.filterNativeFire(0xff),0xff);assert.equal(t.c.filterNativeFire(0xef),0xef);
 assert(!t.statuses.includes('ranked-started'));assert.equal(t.db.best,0);t.c.dispose();
});
test('a zero-score fifth loss remains local continuation, not another reservation',async()=>{
 const t=controllerFixture();
 const zero=captureTrace(0);t.ready();assert.equal(t.c.filterNativeFire(0xef),0xff);
 await until(()=>t.statuses.includes('ranked-started'));
 assert.equal(t.c.filterNativeFire(0xff),0xef);
 let result;for(const sample of zero.slice(1)){const r=await t.observe(sample);if(r)result=r;}
 assert.equal(result.status,'cancelled');
 for(let i=0;i<35;i++)await t.observe(zero.at(-1));
 assert.equal(t.c.canArm,false);assert.equal(t.c.filterNativeFire(0xef),0xef);
 assert.deepEqual(t.db.calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action),['start','cancel']);t.c.dispose();
});
test('FIRE held before the initial native scorecard never auto-reserves',async()=>{
 const t=controllerFixture();
 assert.equal(t.c.filterNativeFire(0xef),0xef); // untouched boot/menu input
 t.ready();assert.equal(t.c.filterNativeFire(0xef),0xff);
 assert.equal(t.db.calls.length,0);assert.equal(t.statuses.length,0);
 assert.equal(t.c.filterNativeFire(0xff),0xff);
 assert.equal(t.c.filterNativeFire(0xef),0xff);
 await until(()=>t.statuses.includes('ranked-started'));t.c.dispose();
});
test('membership checking at the ready card cannot trigger a delayed ranked attempt',async()=>{
 const t=controllerFixture({participation:{mode:'checking'}});
 t.ready();assert.equal(t.c.filterNativeFire(0xef),0xff);
 await until(()=>t.statuses.includes('membership-not-ready'));assert.equal(t.db.calls.length,0);
 t.setParticipation(member);t.ready();assert.equal(t.c.filterNativeFire(0xef),0xff);
 assert.equal(t.db.calls.length,0);assert.equal(t.c.filterNativeFire(0xff),0xff);
 assert.equal(t.c.filterNativeFire(0xef),0xff);await until(()=>t.statuses.includes('ranked-started'));t.c.dispose();
});

test('completed Aztec controller retains confirmed receipt across idle callbacks without rearming',async()=>{
 const t=controllerFixture();t.ready();assert.equal(t.c.filterNativeFire(0xef),0xff);
 await until(()=>t.statuses.includes('ranked-started'));
 for(const sample of t.samples.slice(1))await t.observe(sample);
 assert.equal(t.c.observerPhase,'completed');assert.equal(t.db.best,300);
 for(let i=0;i<5;i++)assert.equal(t.c.observe({meta:{ran:false}}),null);
 assert.equal(t.c.observerPhase,'completed');assert.equal(t.c.canArm,false);
 assert.deepEqual(t.db.calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action),['start','finish']);t.c.dispose();
});

import {mountAztecRankedCabinetCandidate} from '../js/ccg-c64/arena/games/aztec-challenge/ranked-cabinet.mjs';
function rankedCabinetDom(win){
 const makeNode=()=>{
  const attrs=new Map(),events=new Map();
  return {children:[],textContent:'',hidden:false,removed:false,
   append(...nodes){this.children.push(...nodes);},replaceChildren(...nodes){this.children=nodes;},remove(){this.removed=true;},
   setAttribute(k,v){attrs.set(k,v);},getAttribute:k=>attrs.get(k),removeAttribute:k=>attrs.delete(k),
   addEventListener:(k,v)=>events.set(k,v),removeEventListener:k=>events.delete(k)};
 };
 const doc={defaultView:win,createElement:makeNode};const stage=makeNode(),inserted=[];
 stage.insertAdjacentElement=(_where,item)=>inserted.push(item);
 return {doc,stage,inserted,board:makeNode(),phoneBoard:makeNode(),lowerBoard:makeNode(),phonePanel:makeNode()};
}
test('staged real Aztec cabinet bridge displays one accepted first final, mirrored board and PB without network',async()=>{
 const db=fakeAuthenticatedArena(),id=member.memberId;
 db.win.localStorage={getItem:key=>key.endsWith(id)?'yes':null};
 db.win.ccgCommunityAuth={getProfileReady:async()=>({id,display_name:'Fixture Pilot'})};
 const f=rankedCabinetDom(db.win);let machine={};
 const opts={...f,aztecAdmission:true,mediaVerified:true,freshMachine:true,getMachine:()=>machine,fetchImpl:db.fetchImpl};
 assert.equal(mountAztecRankedCabinetCandidate({...opts,aztecAdmission:false}),null);
 assert.equal(mountAztecRankedCabinetCandidate({...opts,freshMachine:false}),null);
 assert.equal(db.calls.length,0);
 const bridge=mountAztecRankedCabinetCandidate(opts);assert(bridge);
 await until(()=>db.calls.some(x=>x.rpc==='ccg_arena_top5_personal_best'));
 const reader=createLocalScoreReader('aztec-challenge'),local=createAztecLocalAttempt(),samples=captureTrace(300);
 let final=null;
 const feed=sample=>{
  const observation=reader.observe(sample);final=local.observe(sample,observation);
  return bridge.observe({...sample,meta:{ran:true,mask:0},observation,firstFailure:final});
 };
 for(let i=0;i<25;i++)feed(samples[0]);
 assert.equal(bridge.filterNativeFire(0xef),0xff);
 await until(()=>db.calls.some(x=>x.body.p_request?.action==='start'));
 await until(()=>bridge.filterNativeFire(0xff)===0xef);
 let result;for(const sample of samples.slice(1)){const r=await feed(sample);if(r)result=r;}
 assert.equal(result.status,'recorded');assert.equal(final.score,300);
 assert.equal(bridge.scoreNoteForFirstFailure(final),'SCORE ACCEPTED');
 assert.equal(bridge.scoreNoteForFirstFailure({...final}),null);
 for(const board of [f.board,f.phoneBoard,f.lowerBoard]){
  assert.equal(board.children[1].children.length,10);
  assert.equal(board.children[1].children[0].children[0].textContent,'#1 Fixture Pilot');
  assert.equal(board.children[1].children[0].children[1].textContent,'300');
 }
 assert(f.inserted.some(panel=>panel.children.some(n=>n.textContent==='PERSONAL BEST · 300 POINTS')));
 assert.equal(bridge.filterNativeFire(0xef),0xef);
 assert.deepEqual(db.calls.filter(x=>x.rpc==='ccg_arena_top5_attempt').map(x=>x.body.p_request.action),['start','finish']);
 machine={};assert.equal(bridge.scoreNoteForFirstFailure(final),null);assert.equal(bridge.filterNativeFire(0xef),0xef);
 bridge.dispose();assert.equal(f.stage.getAttribute('data-ccg-arena-result'),undefined);
});

test('native first-attempt stage seven fifth loss can switch directly to the exact C8/14 return',()=>{
 const t=candidateFeed(),x=seventhActive(t.feed);
 for(let i=1;i<=4;i++){x.ram[2]=i;x.observe(200,28);}
 x.transition(5,200);assert.equal(x.o.phase,'level7-returning');assert.equal(t.events.length,0);
 x.transition(5,200);x.bcd(5890);x.transition(0,200);assert.equal(x.o.phase,'level7-reset-return');
 for(let i=0;i<24;i++){assert.equal(x.card(7,5890),null);assert.equal(t.events.length,0);}
 const final=x.card(7,5890);assert.equal(final.kind,'aztec-seventh-challenge-evidence');assert.equal(final.score,5890);
 assert.deepEqual(t.events,[{kind:'aztec-crt-local-final-candidate',score:5890,stableFrames:25,verified:false,eligibleForSubmission:false}]);
});
test('direct stage-seven return rejects skipped fourth loss, missing reset, wrong mode or inconsistent score',()=>{
 for(const alter of [
  x=>{x.ram[2]=5;x.observe(216,20);},
  x=>{x.transition(5,200);x.card(7,5890);},
  x=>{x.transition(5,200);x.transition(0,200);x.card(7,5890);x.card(7,5900);}
 ]){
  const x=seventhActive();for(let i=1;i<=4;i++){x.ram[2]=i;x.observe(200,28);}
  alter(x);assert.equal(x.o.phase,'invalid');assert.equal(x.o.final,null);
 }
 const skipped=seventhActive();for(let i=1;i<=3;i++){skipped.ram[2]=i;skipped.observe(200,28);}
 skipped.transition(5,200);assert.equal(skipped.o.phase,'invalid');assert.equal(skipped.o.final,null);
});

for(const outcome of ['retry','timeout','opt-out']){
 test('Aztec pending FIRE prompt follows native game state: '+outcome,async t=>{
  const db=fakeAuthenticatedArena(),id=member.memberId,machine={};
  db.win=Object.assign(new EventTarget(),db.win);
  let enabled=true;
  db.win.localStorage={getItem:key=>enabled&&key.endsWith(id)?'yes':null};
  db.win.ccgCommunityAuth={getProfileReady:async()=>({id,display_name:'Fixture Pilot'})};
  const f=rankedCabinetDom(db.win);
  const c=mountAztecRankedCabinetCandidate({...f,aztecAdmission:true,mediaVerified:true,
   freshMachine:true,getMachine:()=>machine,fetchImpl:db.fetchImpl});
  assert(c);t.after(()=>c.dispose());
  const shows=text=>f.inserted.some(panel=>panel.children.some(n=>n.textContent===text));
  const actions=()=>db.calls.filter(x=>x.body.p_request).map(x=>x.body.p_request.action);
  await until(()=>shows('AUTOMATIC LEADERBOARDS: ON'));
  const samples=captureTrace(300),card=samples[0];
  const tick=(s,byte=255)=>{
   const delivered=c.filterNativeFire(byte);
   c.observe({...s,meta:{ran:true,mask:255^delivered}});
   return delivered;
  };
  for(let i=0;i<25;i++)tick(card);
  assert.equal(c.filterNativeFire(239),255);
  await until(()=>c.filterNativeFire(255)===239);
  for(let i=0;i<8;i++)assert.equal(tick(card),239);
  for(let i=0;i<60;i++)assert.equal(tick(card),255);
  const prompt='HOLD FIRE TO START THE GAME';
  assert(!shows('AUTOMATIC SCORE ACTIVE'),'membership alone cannot confirm gameplay');
  assert(shows(prompt));assert.deepEqual(actions(),['start']);
  if(outcome==='retry'){
   assert.equal(tick(samples[1],239),239);
   assert(!shows(prompt));assert(shows('AUTOMATIC SCORE ACTIVE'));
   for(const s of samples.slice(2))tick(s);
   await until(()=>shows('SCORE ACCEPTED'));
   assert.deepEqual(actions(),['start','finish']);
   assert.equal(db.best,300);
  }else{
   if(outcome==='opt-out'){
    enabled=false;db.win.dispatchEvent(new Event('focus'));
   }else for(let i=68;i<=600;i++)assert.equal(tick(card),255);
   await until(()=>actions().includes('cancel'));
   assert(!shows(prompt));assert(!shows('AUTOMATIC SCORE ACTIVE'));
   assert.equal(tick(card,239),239,'native local controls remain available');
   for(const s of samples.slice(1))tick(s);
   await new Promise(resolve=>setImmediate(resolve));
   assert.deepEqual(actions(),['start','cancel']);
   assert.equal(db.best,0);
  }
 });
}
