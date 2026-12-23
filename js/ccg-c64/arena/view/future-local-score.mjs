// Local, read-only screen observation. No ranking, receipts or submissions.
// Exact CRT identity is checked by the cabinet owner before use.
function valid(ram,screenBase,vic,base,d011,d016,d018){
  return ram instanceof Uint8Array && ram.length===65536 && screenBase===base &&
    vic?.d011===d011 && vic.d016===d016 && vic.d018===d018;
}
function field(ram,base,row,column,length){return ram.subarray(base+row*40+column,base+row*40+column+length);}
function text(ram,base,row,column,length){
  return Array.from(field(ram,base,row,column,length),b=>String.fromCharCode(b>=1&&b<=26?b+64:b)).join('');
}
export function readAztecScorecard(ram,base,vic){
  if(!valid(ram,base,vic,0x0400,0x1b,0xc8,0x14)||![1,2].includes(ram[8]))return null;
  const players=[];
  for(const [slot,column] of [[1,2],[2,28]]){
    if(text(ram,base,3,column,8)!==`PLAYER ${slot}`||text(ram,base,5,column,5)!=='LEVEL'||
      text(ram,base,7,column,5)!=='PHASE'||text(ram,base,10,column,5)!=='SCORE')return null;
    const digits=text(ram,base,12,column,8),level=text(ram,base,5,column+5,5).trim(),phase=text(ram,base,7,column+5,5).trim();
    if(!/^\d{8}$/.test(digits)||!(/^[1-7]$/).test(level)||!/^\d+$/.test(phase))return null;
    players.push({slot,score:Number(digits),level:Number(level),phase:Number(phase)});
  }
  if(ram[8]===1&&players[1].score!==0)return null;
  return {kind:'scorecard',selectedPlayers:ram[8],players:players.slice(0,ram[8])};
}
// Original loaded scorecard loop at $11ba reads four packed-decimal bytes
// per player, high byte first. The SED/ADC routine at $1456 carries through
// the four bytes in little-endian order. Both signatures matched all 457
// observed scorecards and 829 Gauntlet-mode frames in the original captures.
// Original second challenge scrolling mode was qualified in native artifact
// 17003268701. Remaining challenge modes stay scorecard-only until qualified.
// Native successful Stairs trace 17071722043: 0x91 at 8415, 0x92 at 9991.
const aztecStairsD011=new Set([16,17,18,19,20,21,22,23,145,146,149,150,151]);
const aztecVerminD016=new Set([208,209,210,211,212,213,214,216]);
const aztecScoreCode=[
  [0x11ba,'a000a203b56029f04a4a4a4a18693099e205b56429f04a4a4a4a18693099fc05c8b560290f18693099e205b564290f18693099fc05c8ca10'],
  [0x1456,'f818b56069109560b56169009561b56269009562b56369009563']
].map(([address,hex])=>[address,Uint8Array.from(hex.match(/../g),x=>parseInt(x,16))]);
function packedDecimal(ram,address){
  let total=0,scale=1;
  for(let i=0;i<4;i++){
    const byte=ram[address+i],hi=byte>>>4,lo=byte&15;
    if(hi>9||lo>9)return null;
    total+=(hi*10+lo)*scale;scale*=100;
  }
  return total;
}
export function readAztecLocalScore(ram,base,vic){
  const scorecard=readAztecScorecard(ram,base,vic);
  if(scorecard)return scorecard;
  const gauntlet=valid(ram,base,vic,0x0400,0x1b,0xd8,0x1e)&&ram[3]===0x31;
  // The Stairs qualification is single-player only. Do not infer support
  // for other stages, two-player scrolling or the fifth-death return mode.
  const stairs=ram instanceof Uint8Array&&ram.length===65536&&base===0x0400&&
    aztecStairsD011.has(vic?.d011)&&vic.d016===0xd8&&vic.d018===0x1e&&
    ram[3]===0x32&&ram[8]===1&&ram[2]<=4;
  // Original third challenge (artifact 17079962937): exact VIC 27/216/28,
  // stage 0x33, single player, before the fifth loss. No later-stage inference.
  const third=valid(ram,base,vic,0x0400,0x1b,0xd8,0x1c)&&ram[3]===0x33&&ram[8]===1&&ram[2]<=4;
  const vermin=ram instanceof Uint8Array&&ram.length===65536&&base===0x0400&&
    vic?.d011===0x1b&&aztecVerminD016.has(vic.d016)&&vic.d018===0x1e&&
    ram[3]===0x34&&ram[8]===1&&ram[2]<=4;
  // Hopaztec native entry at frame 21239: exact 27/216/28 display,
  // stage 0x35, single player, active before the fifth loss.
  const hopaztec=valid(ram,base,vic,0x0400,0x1b,0xd8,0x1c)&&ram[3]===0x35&&ram[8]===1&&ram[2]<=4;
  // Native stage-six entry at frame 24463: exact 27/216/28, stage 0x36.
  // Single-player/pre-terminal only. The fifth-failure return is not live RAM.
  const sixth=valid(ram,base,vic,0x0400,0x1b,0xd8,0x1c)&&ram[3]===0x36&&ram[8]===1&&ram[2]<=4;
  // Original stage-seven continuation: C8/1C at 32644, loss 5 at
  // 34393 retains this mode for one frame. Do not expose that terminal frame as live.
  const seventh=valid(ram,base,vic,0x0400,0x1b,0xc8,0x1c)&&ram[3]===0x37&&ram[8]===1&&ram[2]<=4;
  if((!gauntlet&&!stairs&&!third&&!vermin&&!hopaztec&&!sixth&&!seventh)||![1,2].includes(ram[8]))return null;
  if(!aztecScoreCode.every(([address,bytes])=>bytes.every((byte,i)=>ram[address+i]===byte)))return null;
  const first=packedDecimal(ram,0x60),second=packedDecimal(ram,0x64);
  if(first===null||second===null||(ram[8]===1&&second!==0))return null;
  return {kind:'live-ram',selectedPlayers:ram[8],players:[{slot:1,score:first},{slot:2,score:second}].slice(0,ram[8])};
}
const logo=compile([[2,15,'313233323433353637'],[3,15,'b1b2b3b2b4b3b5b6b7']]);
const terminal=compile([[2,2,'40600a42620e30181f0e1b'],[3,2,'c0e08ac2e28eb0989f8e9b'],[10,13,'4d6d1b0a171c4262121c1c121817'],[11,13,'cded9b8a979cc2e2929c9c929897'],[22,14,'4d6d0e1b426212170a1d0e0d'],[23,14,'cded8e9bc2e292978a9d8e8d']]);
// Decode fixed glyph signatures once, not on every emulated PAL frame.
function compile(markers){return markers.map(([row,col,hex])=>[row*40+col,Uint8Array.from(hex.match(/../g),byte=>parseInt(byte,16))]);}
const scoreBorder=compile([[2,38,'307c'],[3,38,'b0fc']]);
function marked(ram,base,markers){
 for(const [offset,bytes] of markers){
  for(let i=0;i<bytes.length;i++)if(ram[base+offset+i]!==bytes[i])return false;
 }
 return true;
}
export function readParadroidDisplay(ram,base,vic){
  if(!valid(ram,base,vic,0x4800,0x10,0xc8,0x2d)||!marked(ram,base,logo))return null;
  // The right-hand border and its preceding blank anchor the score field.
  if(!marked(ram,base,scoreBorder))return null;
  let digits='';
  for(let column=24;column<=37;column++){
    const upper=ram[base+80+column],lower=ram[base+120+column];
    if(upper===0x30&&lower===0xb0&&!digits)continue;
    if(upper>9||lower!==upper+0x80)return null;
    digits+=upper;
  }
  if(!digits)return null;
  const score=Number(digits);
  if(!Number.isSafeInteger(score))return null;
  return {kind:marked(ram,base,terminal)?'terminal-screen':'displayed',score};
}
export function createLocalScoreReader(key){
  const read=key==='aztec-challenge'?readAztecLocalScore:key==='paradroid'?readParadroidDisplay:null;
  if(!read)throw new TypeError('Unsupported local score reader');
  let last=null,streak=0;
  return Object.freeze({
    reset(){last=null;streak=0;},
    observe({ram,screenBase,vic,ran}){
      const observation=ran===true?read(ram,screenBase,vic):null;
      if(!observation){last=null;streak=0;return null;}
      const signature=key==='paradroid'?observation.kind+':'+observation.score:JSON.stringify(observation);
      streak=last===signature?Math.min(25,streak+1):1;last=signature;
      // A local displayed score is not a ranked run or a verified final score.
      return {...observation,stableFrames:streak,terminalDisplayStable:observation.kind==='terminal-screen'&&streak===25};
    }
  });
}
