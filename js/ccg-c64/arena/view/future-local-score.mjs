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
const logo=[[2,15,'313233323433353637'],[3,15,'b1b2b3b2b4b3b5b6b7']];
const terminal=[[2,2,'40600a42620e30181f0e1b'],[3,2,'c0e08ac2e28eb0989f8e9b'],[10,13,'4d6d1b0a171c4262121c1c121817'],[11,13,'cded9b8a979cc2e2929c9c929897'],[22,14,'4d6d0e1b426212170a1d0e0d'],[23,14,'cded8e9bc2e292978a9d8e8d']];
function marked(ram,base,markers){return markers.every(([row,column,hex])=>{
  const bytes=field(ram,base,row,column,hex.length/2);
  return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')===hex;
});}
export function readParadroidDisplay(ram,base,vic){
  if(!valid(ram,base,vic,0x4800,0x10,0xc8,0x2d)||!marked(ram,base,logo))return null;
  // The right-hand border and its preceding blank anchor the score field.
  if(!marked(ram,base,[[2,38,'307c'],[3,38,'b0fc']]))return null;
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
  const read=key==='aztec-challenge'?readAztecScorecard:key==='paradroid'?readParadroidDisplay:null;
  if(!read)throw new TypeError('Unsupported local score reader');
  let last=null,streak=0;
  return Object.freeze({
    reset(){last=null;streak=0;},
    observe({ram,screenBase,vic,ran}){
      const observation=ran===true?read(ram,screenBase,vic):null;
      if(!observation){last=null;streak=0;return null;}
      const signature=JSON.stringify(observation);
      streak=last===signature?Math.min(25,streak+1):1;last=signature;
      // A local displayed score is not a ranked run or a verified final score.
      return {...observation,stableFrames:streak,terminalDisplayStable:observation.kind==='terminal-screen'&&streak===25};
    }
  });
}
