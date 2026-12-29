// Presentation only. The artwork owner has already checked the running bytes,
// manifest and slot. Never use a title match or another game's board.
const uridium="owner-crt-more-uridium-14770873b1ee";
const cartridge="14770873b1ee255fed185d4ff9b1ca90474c7a6c8fa03d5f552bb8b17631c29e";

// The 1UP display has two character rows. Only the upper glyphs 0..9
// with matching lower halves are digits. 0x30 is the game's leading blank.
function number(ram,offset,count){
  let value=null;
  for(let i=offset;i<offset+count;i++){
    const top=ram[i];
    if(ram[i+40]!==top+128)return null;
    if(top===48&&value===null)continue;
    if(top>9)return null;
    value=(value??0)*10+top;
  }
  return value;
}
export function readUridiumDisplay(machine){
  const regs=machine?.vic2?.regs,ram=machine?.mem?.ram;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==27||![192,200].includes(regs[22])||regs[24]!==45)return null;
  const base=0x4800;
  // Exclude loading, intro, menus, and partial screen writes.
  const marker=[1,30,25,48,122,123,48];
  for(let i=0;i<marker.length;i++)
    if(ram[base+1+i]!==marker[i]||ram[base+41+i]!==marker[i]+128)return null;
  const score=number(ram,base+81,8);
  if(score===null)return null;
  // The centre alternates between the logo, level and the machine high score.
  // Do not treat a level number or the initials following the score as points.
  const high=number(ram,base+90,10);
  return {score,high};
}

// Exact owner-approved Defender 16K CRT. Its visible score field uses
// custom glyphs 8..17 for decimal digits and 0 for leading blanks.
// The opening/difficulty screen has the same HUD; do not display its
// zero (or a retained game score) until the native game state is present.
export function readDefenderDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0||
     regs?.[17]!==27||(regs[22]&24)!==24||regs[24]!==226||
     ram[0x50]!==1||ram[0xb1]!==1||ram[0xd2]!==0||ram[0x31]!==1||
     ram[0x314]!==0xe5||ram[0x315]!==0x94)return null;
  // The fixed radar frame and the right-hand HUD separator identify
  // this exact visible field, rather than a numeric pattern elsewhere.
  if(ram[0x380a]!==0x12||ram[0x3811]!==0x1a||ram[0x3815]!==0x1b||
     ram[0x381c]!==0x13||ram[0x3858]!==0||ram[0x3859]!==0x51||ram[0x385a]!==0x14)return null;
  let score=null;
  for(let i=0x3850;i<=0x3857;i++){
    const glyph=ram[i];
    if(glyph===0&&score===null&&i<0x3856)continue;
    if(glyph<8||glyph>17)return null;
    score=(score??0)*10+glyph-8;
  }
  return {score,high:null};
}

// Pitfall's selected 8K CRT: the native score is packed decimal, not the
// sprite-rendered countdown. Attract mode retains 2,000 in RAM and in the
// HUD; the 0x80 gameplay state is required to distinguish actual play.
export function readPitfallDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==27||regs[22]!==16||regs[24]!==8||
     ram[0x69]!==0x80||ram[0x314]!==0xd6||ram[0x315]!==0x92)return null;
  let score=0;
  for(let i=0x2d;i>=0x2b;i--){
    const byte=ram[i],tens=byte>>4,units=byte&15;
    if(tens>9||units>9)return null;
    score=score*100+tens*10+units;
  }
  return {score,high:null};
}

// Selected Q-Bert 16K CRT, single-player native game only. The score
// is duplicated in the player's saved and current decimal fields. Do
// not infer which active player owns a score in the two-player mode.
export function readQbertDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==60||regs[22]!==24||regs[24]!==120||
     ram[0x25]!==0||ram[0x1f01]!==0||ram[0x3a]!==0xff||
     ram[0x314]!==0x50||ram[0x315]!==0x94)return null;
  // The live HUD uses the player's nonzero heading colour, the fixed
  // separator colour, and a separate level/round heading on the right.
  if(!ram[0x5c29]||ram[0x5c31]!==0x20||ram[0x5c32]!==0x20||
     ram[0x5c45]!==0x0b||ram[0x5c4b]!==0x0b||ram[0x5c78]!==0xfc)return null;
  let score=0;
  for(let i=0x1200;i<=0x1203;i++){
    const byte=ram[i],tens=byte>>4,units=byte&15;
    if(byte!==ram[i+0x10]||tens>9||units>9)return null;
    score=score*100+tens*10+units;
  }
  return {score,high:null};
}

// Omega Race's exact original 8K cartridge. Both center HUD lines use
// glyphs 1..10 for decimal digits. Confirm the current score against the
// game's packed-decimal mirror, and match the spare-ship icons. The demo
// uses the same panel with zero current points and no spare ships.
export function readOmegaRaceDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0||
     regs?.[17]!==27||regs[22]!==11||regs[24]!==30)return null;
  const cell=(row,col)=>ram[0x400+row*40+col];
  const label=(row,col,bytes)=>bytes.every((v,i)=>cell(row,col+i)===v);
  if(!label(10,11,[0x3b,0,0,0,0x1d,0x0d,0x19,0x1c,0x0f,0])||
     !label(12,11,[0x3b,0x12,0x13,0x27,0x1d,0x0d,0x19,0x1c,0x0f,0])||
     !label(14,11,[0x3b,0x1d,0x12,0x13,0x1a,0,0])||
     [10,12,14].some(row=>cell(row,27)!==0x3a)||
     cell(9,11)!==0x41||cell(9,27)!==0x40||
     cell(15,11)!==0x3f||cell(15,27)!==0x3e)return null;
  const digits=row=>{
    let value=0;
    for(let col=21;col<=26;col++){
      const glyph=cell(row,col);
      if(glyph<1||glyph>10)return null;
      value=value*10+glyph-1;
    }
    return value;
  };
  const score=digits(10),high=digits(12);
  if(score===null||high===null)return null;
  let mirror=0;
  for(let i=0x1c;i>=0x1a;i--){
    const byte=ram[i],tens=byte>>4,units=byte&15;
    if(tens>9||units>9)return null;
    mirror=mirror*100+tens*10+units;
  }
  const lifeState=ram[0x24];
  // 0xff is the observed completed-game state, not 255 spare ships.
  if(lifeState>2&&lifeState!==0xff)return null;
  const spares=lifeState===0xff?0:lifeState;
  if(mirror!==score||cell(14,18)!==(spares>=1?0x42:0)||
     cell(14,20)!==(spares===2?0x42:0)||cell(14,22)!==0)return null;
  // A score of zero with no spare ships is indistinguishable from the
  // attract panel in the tested states, so leave both values unavailable.
  if(!spares&&!score)return null;
  return {score,high};
}

// Wizard of Wor's selected 16K CRT has distinct blue and yellow HUDs.
// Only the yellow field has a verified scored replay. Match its digit mirror
// and both character halves; never reinterpret it as a personal best or rank.
export function readWizardOfWorDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0||
     regs?.[17]!==27||regs[22]!==31||regs[24]!==18||
     ram[0x8d]!==0x81||ram[0x8e]!==0xbf)return null;
  const cell=(r,c)=>ram[0x400+r*40+c];
  // Maze radar surround, plus the yellow native score box, not the
  // high-score screen which can also show two numeric boxes.
  if(![0x7a,0x69,0x6c,0x69,0x7a].every((glyph,i)=>cell(18,17+i)===glyph)||
     ![21,24].every(r=>Array.from({length:10},(_,i)=>cell(r,29+i)).every(glyph=>glyph===0x3d))||
     ![22,23].every(r=>cell(r,29)===0x3d&&cell(r,38)===0x3d))return null;
  const top=[0x10,0x11,0x12,0x12,0x13,0x14,0x15,0x16,0x17,0x18];
  const bottom=[0x24,0x25,0x26,0x27,0x28,0x29,0x2e,0x2a,0x2b,0x2c];
  let score=null;
  for(let i=0;i<6;i++){
    const digit=ram[0x22f+i],upper=cell(22,31+i),lower=cell(23,31+i);
    if(digit===0x25&&score===null&&i<5&&upper===0&&lower===0)continue;
    if(digit>9||upper!==top[digit]||lower!==bottom[digit])return null;
    score=(score??0)*10+digit;
  }
  return score===null?null:{score,high:null};
}

// Gorf exact approved 16K CRT. The attract demo can share the entire
// score HUD and gameplay mode. Require the native reserve-ship strip:
// a real zero-reserve last ship is conservatively withheld, not guessed.
// Compare the six visible score glyphs with the game's little-endian BCD.
export function readGorfDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==27||regs[22]!==216||regs[24]!==2||
     ram[0x0d]!==1||ram[0x06]!==11||ram[0x45]!==7)return null;
  if(![0x2f,0x21,0x2c,0x2e,0x23,0x3d].every((v,i)=>ram[0x4001+i]===v)||
     ![0x26,0x2f,0x21,0x2c,0x2e,0x23,0x3d].every((v,i)=>ram[0x401b+i]===v))return null;
  let reserve=0,blank=false;
  for(let i=0x4011;i<=0x4015;i++){
    const glyph=ram[i];
    if(glyph===0){blank=true;continue;}
    if(glyph!==0x3e||blank)return null;
    reserve++;
  }
  if(!reserve)return null;
  let score=0,mirror=0;
  for(let i=0x4007;i<=0x400c;i++){
    const glyph=ram[i];
    if(glyph<0x33||glyph>0x3c)return null;
    score=score*10+glyph-0x33;
  }
  for(let i=0xb3;i>=0xb1;i--){
    const byte=ram[i],tens=byte>>4,units=byte&15;
    if(tens>9||units>9)return null;
    mirror=mirror*100+tens*10+units;
  }
  return mirror===score?{score,high:null}:null;
}

// Tapper's selected original 16K CRT, first saloon and PLAYER 1 UP.
// The demonstration plays and scores too. Require the actual native
// player's label and saloon geometry, not the numeric HUD alone.
export function readTapperDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==27||regs[22]!==8||regs[24]!==18)return null;
  const base=0x4400;
  const player1=[0x90,0x8c,0x81,0x99,0x85,0x92,0xa0,0xb1,0xa0,0x95,0x90,0xae];
  if(!player1.every((v,i)=>ram[base+960+i]===v)||
     ram[base+40+14]!==0x37||ram[base+40+25]!==0x36||
     ram[base+920+1]!==0xac||ram[base+920+32]!==0xac)return null;
  // Native score has seven individual decimal digits mirrored into
  // four custom glyph quadrants per visible digit, right-aligned.
  let score=0,seen=false;
  for(let i=0;i<7;i++){
    const digit=ram[0x801+i],col=base+i*2;
    if(digit>9)return null;
    if(!seen&&digit===0&&i!==6){
      if([col,col+1,col+40,col+41].some(addr=>ram[addr]!==0xa0))return null;
    }else{
      seen=true;
      // Eight and nine use a separate native glyph block.
      const left=digit<8?0xc0+2*digit:0xe0+2*(digit-8);
      if(ram[col]!==left||ram[col+1]!==left+0x10||
         ram[col+40]!==left+1||ram[col+41]!==left+0x11)return null;
    }
    score=score*10+digit;
  }
  return {score,high:null};
}

// Exact-media registrations only; there is no title-only fallback.
// Lazarian's original selected 16K CRT. The demo has a Commodore logo
// in the same HUD, while actual play shows FUEL. Require the live mode,
// both fixed headings and the score's consistent decimal mirror.
// The six visible digits are the score; the HIGH field is not registered.
export function readLazarianDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==27||regs[22]!==24||regs[24]!==8||
     ram[0x20]!==0x0a||ram[0x21]!==4||ram[0x314]!==0xf9||ram[0x315]!==0x9d)return null;
  const fuel=[0xf6,0xf7,0xf8,0xf9],high=[8,9,7,8];
  if(!fuel.every((v,i)=>ram[0x4008+i]===v)||
     !high.every((v,i)=>ram[0x401e+i]===v))return null;
  let score=0;
  for(let i=0x4001;i<=0x4006;i++){
    const digit=ram[i]-0x30;
    if(digit<0||digit>9)return null;
    score=score*10+digit;
  }
  // The low pair at $8f changed in genuine play. Require the adjacent
  // zero pairs observed in this replay to agree too; if later native
  // digit layout differs, withhold rather than extrapolate a score.
  let pending=score;
  for(let i=0x8f;i<=0x91;i++){
    const pair=pending%100;
    if(ram[i]!==((Math.floor(pair/10)<<4)|(pair%10)))return null;
    pending=Math.floor(pending/100);
  }
  return {score,high:null};
}

// Le Mans original selected 8K CRT. The title retains the complete numeric
// sidebar, so require a real timed native race and the matching packed-decimal
// score mirror. Do not mistake the native high, timer or speed for points.
export function readLeMansDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0||
     regs?.[17]!==16||regs[22]!==24||regs[24]!==30||
     ram[0x12]!==0||ram[0x13]!==0||ram[0x2a]!==0x70||ram[0x2b]!==1)return null;
  const cell=(r,c)=>ram[0x400+r*40+c];
  const label=(r,c,bytes)=>bytes.every((v,i)=>cell(r,c+i)===v);
  if(!label(1,33,[0x13,3,0x0f,0x12,5])||!label(4,34,[0x14,9,0x0d,5])||
     !label(7,32,[8,9,0x1f,0x13,3,0x0f,0x12,5])||
     !label(10,33,[0x13,0x10,5,5,4]))return null;
  const digits=(row,first,last)=>{
    let v=null;
    for(let c=first;c<=last;c++){
      const glyph=cell(row,c);
      if(glyph===0x20&&v===null&&c<last)continue;
      if(glyph<0x21||glyph>0x2a)return null;
      v=(v??0)*10+glyph-0x21;
    }
    return v;
  };
  const bcd=byte=>byte>>4<=9&&(byte&15)<=9?(byte>>4)*10+(byte&15):null;
  const time=bcd(ram[0x22]);
  if(time===null||time===0||digits(5,32,36)!==time)return null;
  const score=digits(2,32,38);
  if(score===null)return null;
  // The native score is held in tens; validate every packed decimal pair.
  let mirror=0;
  for(let i=0x0c;i>=0x0a;i--){
    const pair=bcd(ram[i]);
    if(pair===null)return null;
    mirror=mirror*100+pair;
  }
  return mirror*10===score?{score,high:null}:null;
}

// Miner 2049'er selected original 16K cartridge. Its unattended demo
// really plays and scores; only the verified normal-play mode may read.
// Compare the displayed comma-formatted total to six native decimal digits.
export function readMiner2049erDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==27||regs[22]!==8||regs[24]!==140||ram[0xa2]!==0||
     ram[0xa1]<2||ram[0xa0]===0)return null;
  const base=0x6000,bg=ram[base+40];
  // Only the observed native board backgrounds, not menu/transition screens.
  if(![0xa9,0x86,0x78,0xa4].includes(bg)||
     [79,80,119,960,999].some(offset=>ram[base+offset]!==bg)||
     ram[base+7]!==0x20||ram[base+19]!==0x20||ram[base+22]!==0x20)return null;
  const tens=ram[base+20]-0x30,units=ram[base+21]-0x30;
  const time=tens*10+units;
  if(tens<0||tens>9||units<0||units>9||time<1||time>30)return null;
  let score=0;
  for(let i=0x50;i<=0x55;i++){
    if(ram[i]>9)return null;
    score=score*10+ram[i];
  }
  const text=score.toLocaleString("en-US").padStart(7," ");
  if(text.length!==7||[...text].some((ch,i)=>ram[base+i]!==ch.charCodeAt(0)))return null;
  return {score,high:null};
}

// Exact selected Attack of the Mutant Camels 8K CRT, native screen score.
// This board uses a yellow seven-digit HUD even during title/intermission.
// Require the active native mode, blue grid and actual green ship glyph.
// The score is the visible digit field itself; do not expose the title high.
export function readMutantCamelsDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length!==1024||machine.cia2?.vicBank!==0||
     regs?.[17]!==155||regs[22]!==8||regs[24]!==24||
     ram[0x25]>1||ram[0x2c]!==64||ram[0x314]!==0x31||ram[0x315]!==0xea||
     ram[0x415]<0x31||ram[0x415]>0x35)return null;
  if(![0x23,0x24,0x22,0x25,0x26,0x27,0x20,0x19,0x1a,0x20].every((v,i)=>ram[0x400+i]===v)||
     ram[0x411]!==0x20||ram[0x413]!==7||(colors[19]&15)!==5||
     ram[0x416]!==0x20)return null;
  let grid=0,ship=false;
  for(let cell=120;cell<880;cell++){
    const glyph=ram[0x400+cell],color=colors[cell]&15;
    if(glyph===0&&color===6)grid++;
    if(glyph===7&&color===5)ship=true;
  }
  if(grid<650||!ship)return null;
  let score=0;
  for(let i=10;i<17;i++){
    const digit=ram[0x400+i]-0x30;
    if(digit<0||digit>9||(colors[i]&15)!==7)return null;
    score=score*10+digit;
  }
  return {score,high:null};
}

// Donkey Kong exact selected 16K CRT, first native stage only. The bitmap
// retains 1UP points after GAME OVER. Require normal player state, HUD
// colours, native IRQ and a coherent packed-decimal score mirror. The
// native $5a phase cycles 0..4 during active gameplay, not just phase one.
// Non-reversible fingerprints identify digits observed in the native score
// and bonus countdown; no game graphics or character data are embedded.
const donkeyDigits=[0xec96b30d,0x91a080b5,0x87a10317,0x1900914d,0x4500f335,
  0xd166025f,0xd33ab07f,0x08064be5,0xe3846805,0xad03a94f];
function dkFingerprint(ram,offset,length){
  let hash=2166136261;
  for(let i=offset;i<offset+length;i++)hash=Math.imul(hash^ram[i],16777619);
  return hash>>>0;
}
export function readDonkeyKongDisplay(machine){
  const ram=machine?.mem?.ram,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||machine.cia2?.vicBank!==0x4000||
     regs?.[17]!==59||regs[22]!==24||regs[24]!==8||
     ram[0x40]!==1||ram[0x5a]>4||ram[0x802]>2||ram[0x806]!==1||
     ram[0x314]!==0x49||ram[0x315]!==0xb6)return null;
  if(dkFingerprint(ram,0x6058,24)!==0xccc78c1d||
     [0x400b,0x400c,0x400d].some(a=>ram[a]!==7)||
     ram[0x401f]!==0x41||ram[0x4027]!==0x41)return null;
  let score=0;
  for(let shift=0;shift<6;shift++){
    const addr=0x400e+2*shift;
    if(ram[addr]!==1||ram[addr+1]!==1)return null;
    const pair=ram[0x805-(shift>>1)],digit=shift%2?pair&15:pair>>4;
    if(digit>9||dkFingerprint(ram,0x6070+16*shift,16)!==donkeyDigits[digit])return null;
    score=score*10+digit;
  }
  return {score,high:null};
}

// Pole Position exact selected 16K CRT. The HUD is a separate raster
// display; the score's native glyphs are 0x1c..0x25, with zero-valued
// leading blanks. TOP and the lap/timer are separate fields.
// The same HUD is present during PREPARE TO QUALIFY. Require the native
// racing state, nonzero timer, exact HUD labels and the blue score row.
export function readPolePositionDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0x4000||regs?.[17]!==59||regs[22]!==216||regs[24]!==120||
     ram[0x314]!==0x94||ram[0x315]!==0x88||ram[0x59]!==1||
     ram[0x62]!==0||![0x27,0xab].includes(ram[0x7f]))return null;
  for(const [address,glyphs] of [
    [0x5c2e,[0x14,0x0f,0x10]], // TOP
    [0x5c3a,[0x14,0x09,0x0d,0x05]], // TIME
    [0x5c41,[0x0c,0x01,0x10]], // LAP
    [0x5c7c,[0x13,0x03,0x0f,0x12,0x05]], // SCORE
    [0x5c91,[0x13,0x10,0x05,0x05,0x04]] // SPEED
  ])for(let i=0;i<glyphs.length;i++)
    if(ram[address+i]!==glyphs[i]||(colors[address+i-0x5c00]&15)!==6)return null;
  const tens=ram[0x5c63]-0x1c,units=ram[0x5c64]-0x1c;
  if(tens<0||tens>9||units<0||units>9||tens*10+units===0)return null;
  let score=null;
  for(let a=0x5c81;a<=0x5c87;a++){
    if((colors[a-0x5c00]&15)!==6)return null;
    const glyph=ram[a];
    if(glyph===0&&score===null&&a<0x5c87)continue;
    if(glyph<0x1c||glyph>0x25)return null;
    score=(score??0)*10+glyph-0x1c;
  }
  return {score,high:null};
}

// Congo Bongo's exact 16K CRT, observed first board. The six visible
// decimal digits have a separate unpacked mirror. The HUD can persist
// while the player dies and at GAME OVER; require active native sprites,
// the live state and agreement with the two spare-life slots.
export function readCongoBongoDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0||![23,151].includes(regs?.[17])||regs[22]!==216||
     regs[24]!==19||regs[21]!==253||ram[0x314]!==0xd9||ram[0x315]!==0x98||
     ram[0x43]!==1||ram[0x47]!==1||ram[0x64]!==46||ram[0x65]!==1||
     ram[0x66]!==0||ram[0x6a]>2)return null;
  // Distinct player HUD vs menu/score table, and observed board number 01.
  if(ram[0x41b]!==0x51||ram[0x426]!==0x50||ram[0x427]!==0x51)return null;
  for(let i=0;i<8;i++)if((colors[i]&15)!==9)return null;
  for(let i=0;i<2;i++)if(ram[0x406+i]!== (i<ram[0x6a]?0x7f:2))return null;
  let score=0;
  for(let i=0;i<6;i++){
    const digit=ram[0x400+i]-0x50;
    if(digit<0||digit>9||digit!==ram[0x71+i])return null;
    score=score*10+digit;
  }
  return {score,high:null};
}

// BC's Quest for Tires: only the observed single-player active HUD of
// the exact approved CRT. GAME/OVER replaces the speed field at rest;
// never interpret the independent retained HIGH-SCORE as player points.
export function readBCQuestDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0||regs?.[17]!==27||regs[22]!==224||
     regs[24]!==21||![7,31].includes(regs[21])||regs[32]!==0||regs[33]!==0||
     ram[0x314]!==0x32||ram[0x315]!==0x92)return null;
  const base=0x400;
  for(const [offset,glyphs] of [
    [848,[23,8,5,5,12,19]], [855,[19,16,5,5,4]], [862,[19,3,15,18,5]],
    [869,[8,9,7,8,45,19,3,15,18,5]],
    [881,[16,12,1,25,5,18,49]], [921,[16,12,1,25,5,18,50]]
  ])for(let i=0;i<glyphs.length;i++)
    if(ram[base+offset+i]!==glyphs[i]||(colors[offset+i]&15)!==1)return null;
  if(ram[base+890]!==48||ram[base+891]<48||ram[base+891]>52||
     ram[base+897]<49||ram[base+897]>57||ram[base+898]<48||ram[base+898]>57||
     ram[base+930]!==48||ram[base+931]!==48)return null;
  // Blank elsewhere in the observed single-player speed fields.
  for(const offset of [896,899,936,937,938,939])
    if(ram[base+offset]!==32)return null;
  let score=0;
  for(let i=0;i<5;i++){
    const digit=ram[base+902+i]-48;
    if(digit<0||digit>9||(colors[902+i]&15)!==1||ram[base+942+i]!==48)return null;
    score=score*10+digit;
  }
  return {score,high:null};
}

// Arkanoid's exact selected banked CRT. Single-player round-one HUD only;
// the game retains points during its terminal transition before returning
// to the input menu. The native active byte distinguishes these states.
export function readArkanoidDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0xc000||regs?.[17]!==27||regs[22]!==24||
     regs[24]!==2||![252,255].includes(regs[21])||regs[32]!==0||regs[33]!==0||
     ram[9]!==255||![0xd8,0xd9,0xda].includes(ram[0x10]))return null;
  const base=0xc000;
  for(const [offset,glyphs] of [
    [149,[8,9,7,8,28,28,19,3,15,18,5]],
    [352,[19,3,15,18,5]], [431,[12,9,22,5,19]], [471,[18,15,21,14,4]],
    [712,[19,3,15,18,5]], [791,[12,9,22,5,19]], [831,[18,15,21,14,4]]
  ])for(let i=0;i<glyphs.length;i++)if(ram[base+offset+i]!==glyphs[i])return null;
  if(ram[base+438]<48||ram[base+438]>52||ram[base+798]!==28||
     ram[base+477]!==48||ram[base+478]!==49||
     ram[base+837]!==48||ram[base+838]!==49)return null;
  let score=0;
  for(let i=0;i<7;i++){
    const digit=ram[base+391+i]-48;
    if(digit<0||digit>9||(colors[391+i]&15)!==1||ram[base+751+i]!==48)return null;
    score=score*10+digit;
  }
  return {score,high:null};
}

// Exact approved Commando Magic Desk conversion. The bottom raster HUD
// uses glyphs $21..$2a, not ASCII digits. Match its white labels and
// native BCD mirrors for points, grenades and remaining men. Attract and
// game-over screens may retain numeric bytes; zero men is not active.
// Only the observed score range with zero outer BCD pairs is qualified.
export function readCommandoDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0xc000||regs?.[17]!==23||regs[22]!==216||
     regs[24]!==132||regs[21]!==255||regs[32]!==0||regs[33]!==0||
     ram[0x314]!==0x4c||ram[0x315]!==0x41||
     ram[0x500]<1||ram[0x500]>5||ram[0x4ff]>8||
     ram[0x4f7]!==0||ram[0x4f9]!==0)return null;
  const base=0xe348;
  for(const [offset,glyphs] of [
    [0,[0x6d,0x5d,0x69,0x6c,0x5f,0x20]],
    [12,[0x20,0x20,0x20,0x3c,0x3f]],
    [19,[0x20,0x20,0x67,0x5f,0x68,0x20]],
    [27,[0x20,0x20,0x20,0x20,0x62,0x63,0x20]]
  ])if(!glyphs.every((g,i)=>ram[base+offset+i]===g))return null;
  if(colors.slice(840,880).some(c=>(c&15)!==1)||
     ram[base+17]!==0x21||ram[base+18]!==0x21+ram[0x4ff]||
     ram[base+25]!==0x21||ram[base+26]!==0x21+ram[0x500])return null;
  let score=0;
  for(let i=6;i<12;i++){
    const digit=ram[base+i]-0x21;
    if(digit<0||digit>9)return null;
    score=score*10+digit;
  }
  const middle=ram[0x4f8],tens=middle>>4,units=middle&15;
  if(tens>9||units>9||score!==(tens*10+units)*100)return null;
  return {score,high:null};
}

// Bomb Jack keeps the final digits and packed points after the play IRQ exits.
// Only round 01 has been qualified on this cartridge.
export function readBombJackDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0x4000||regs?.[17]!==27||regs[22]!==216||
     regs[24]!==66||regs[21]!==255||regs[32]!==0||regs[33]!==0||
     ram[0x314]!==0x2d||ram[0x315]!==0x16)return null;
  const base=0x5000;
  for(const [offset,glyphs] of [
    [112,[11,20,15,17,14]], [351,[17,15,18,16,13,32,0,1]],
    [471,[19,12,32,11,20,15,17,14]]
  ])if(!glyphs.every((g,i)=>ram[base+offset+i]===g))return null;
  let score=0;
  for(let i=0;i<6;i++){
    const digit=ram[base+192+i],pair=ram[0x122f+(i>>1)];
    if(digit>9||digit!==(i%2?pair&15:pair>>4)||(colors[192+i]&15)!==1)return null;
    score=score*10+digit;
  }
  return {score,high:null};
}

// Radar Rat Race shows the old score even on the title. Require the live
// first-round maze and a complete facing animation, excluding collisions.
export function readRadarRatRaceDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0||regs?.[17]!==27||regs[22]!==8||
     regs[24]!==30||regs[21]!==15||regs[32]!==6||regs[33]!==1||
     ram[0x314]!==255||ram[0x315]!==255||ram[0x209]!==6)return null;
  const base=0x400,rat=ram[base+451];
  if(![64,68,72,76].includes(rat)||ram[base+452]!==rat+1||
     ram[base+491]!==rat+2||ram[base+492]!==rat+3)return null;
  for(const [offset,glyphs] of [
    [43,[20,9,13,5,32,58]], [183,[19,3,15,18,5]], [352,[14,5,24,20]],
    [392,[13,5,1,12]], [752,[18,15,21,14,4]], [796,[49]]
  ])if(!glyphs.every((g,i)=>ram[base+offset+i]===g))return null;
  let score=0;
  for(let i=223;i<=230;i++){
    const code=ram[base+i];
    if((colors[i]&15)!==6)return null;
    if(i<=228&&code===32&&score===0)continue;
    if(code<48||code>57||(i<=228&&score===0&&code===48)||(i>=229&&code!==48))return null;
    score=score*10+code-48;
  }
  return {score,high:null};
}

// The Bruce Lee attract game can earn points. Require the single-player
// selection, real play flags, a live falls counter and the player's binary
// total. The blinking 1UP label can be blank. TOP is a separate field.
export function readBruceLeeDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0x8000||regs?.[17]!==27||regs[22]!==24||
     regs[24]!==50||![3,15,19,31].includes(regs[21])||
     ram[0x104]!==1||ram[0x105]!==0||ram[0x10d]!==0x2c||ram[0x10e]!==1)return null;
  const base=0x8c00;
  for(const [offset,glyphs] of [
    [44,ram[base+44]===0?[0,0,0,0]:[17,53,48,0]],
    [54,[0,0,52,47,48,0]], [66,[0,0,38,33,44,44,51,0,16]]
  ])if(!glyphs.every((g,i)=>ram[base+offset+i]===g))return null;
  if(ram[base+75]<17||ram[base+75]>20)return null;
  let score=0;
  for(let i=48;i<54;i++){
    const digit=ram[base+i]-16;
    if(digit<0||digit>9||(colors[i]&15)!==0)return null;
    score=score*10+digit;
  }
  if(score!==ram[0x4375]*65536+ram[0x4376]*256+ram[0x4377])return null;
  return {score,high:null};
}

// Bubble Bobble alternates screen banks. Read 1UP from the displayed
// screen only. The first single-player credit leaves 9 on the counter.
// Check the play state, rounds 1–3 and the packed score (in tens).
export function readBubbleBobbleDisplay(machine){
  const ram=machine?.mem?.ram,colors=machine?.mem?.colorRam,regs=machine?.vic2?.regs;
  if(!(ram instanceof Uint8Array)||ram.length!==65536||
     !(colors instanceof Uint8Array)||colors.length<1000||
     machine.cia2?.vicBank!==0x4000||regs?.[17]!==27||regs[22]!==216||
     ![64,82].includes(regs[24])||regs[21]!==255||
     ram[0x12]!==0x88||ram[0x13]!==0x28||ram[0x14]!==255||
     ram[0xab]!==8||ram[0x10]>2||ram[0x409]!==ram[0x10])return null;
  const base=regs[24]===64?0x5000:0x5400;
  for(const [offset,glyphs] of [
    [195,[1,53,48]], [475,[2,53,48]], [513,[32,32,32,32,32,0,0]],
    [755,[52,47,48]], [953,[35,50,37,36,41,52,51]], [996,[9]]
  ])if(!glyphs.every((g,i)=>ram[base+offset+i]===g))return null;
  // The lives strip is replaced by GAME OVER before the numbers clear.
  let lives=0;
  for(let i=317;i<=319;i++){
    if(ram[base+i]===29)lives++;
    else if(lives||ram[base+i]!==32)return null;
  }
  let score=0;
  for(let i=0;i<7;i++){
    const pair=ram[0x400+(i>>1)];
    const digit=i===6?0:i%2?pair&15:pair>>4;
    const glyph=i<5&&score===0&&digit===0?32:digit;
    if(digit>9||ram[base+233+i]!==glyph||(colors[233+i]&15)!==5)return null;
    score=score*10+digit;
  }
  return {score,high:null};
}

const localReaders=new Map([
  ["bruce-lee",{id:"owner-crt-more-bruce-lee",sha256:"d694c167b227a734cced2ae8875c34c602e098e075c52c87f2d001ba6fceb39b",
    bytes:90352,read:readBruceLeeDisplay,label:"PLAYER 1",highLabel:null}],
  ["bubble-bobble",{id:"owner-crt-more-bubble-bobble",sha256:"4f067af34ff38792d2fa290d60abb5b8a3f4f1579eb3485a5a796916bd21600f",
    bytes:82144,read:readBubbleBobbleDisplay,label:"PLAYER 1",highLabel:null}],
  ["bomb-jack",{id:"owner-crt-more-bomb-jack",sha256:"03e93900413cc785e4e45a94a43b25e4e97da035477f1ce6989c8a480c6937b9",
    bytes:90352,read:readBombJackDisplay,label:"GAME SCORE",highLabel:null}],
  ["radar-rat-race",{id:"owner-crt-radar-rat-race",sha256:"d42eb347789689daab789adc0b5501b4453413744a261ea177c4fad624e8d835",
    bytes:8272,read:readRadarRatRaceDisplay,label:"GAME SCORE",highLabel:null}],
  ["commando",{id:"owner-crt-more-commando",sha256:"7a63ec284863e5201f1843c88d85f27311c4623cdb21af2f87148b77be90d7df",
    bytes:90352,read:readCommandoDisplay,label:"GAME SCORE",highLabel:null}],
  ["arkanoid",{id:"owner-crt-more-arkanoid",sha256:"9a4a94db737546c13473dbe7d772aa8fb85b878b534e9397e4fa60db336a5040",
    bytes:90352,read:readArkanoidDisplay,label:"PLAYER 1",highLabel:null}],
  ["bcs-quest-for-tires",{id:"owner-crt-bcs-quest-for-tires",sha256:"c3e16e34157e2f3cf5e8eedf86e98a118aae272385ca84fc986c1c666c8ea40e",
    bytes:16464,read:readBCQuestDisplay,label:"PLAYER 1",highLabel:null}],
  ["congo-bongo",{id:"owner-crt-congo-bongo",sha256:"69ebaf90fbb5b19d55602fb5470eeb21058f4f8ec4099c138fdfd35a82083b80",
    bytes:16464,read:readCongoBongoDisplay,label:"GAME SCORE",highLabel:null}],
  ["pole-position",{id:"owner-crt-pole-position",sha256:"575bd0898ca9432eac48a45554cc79c00c6db83114f5e2ab30d1e9d917ed2e9a",
    bytes:16464,read:readPolePositionDisplay,label:"GAME SCORE",highLabel:null}],
  ["donkey-kong",{id:"owner-crt-donkey-kong",sha256:"54b2068d68f5bb71cb6292a1d5d601f405396bc052c68e413374588d4b5a3940",
    bytes:16464,read:readDonkeyKongDisplay,label:"PLAYER 1",highLabel:null}],
  ["attack-of-the-mutant-camels",{id:"owner-crt-attack-of-the-mutant-camels",sha256:"bc44a7007c8df7477f4b94ff71bd61493860cee028c2ca9daee56d9e06481ba1",
    bytes:8272,read:readMutantCamelsDisplay,label:"GAME SCORE",highLabel:null}],
  ["miner-2049er",{id:"owner-crt-miner-2049er",sha256:"675939894152a172e1767cfba583900b2bc9ee866e97704a00edc3e8a4cbb3af",
    bytes:16464,read:readMiner2049erDisplay,label:"GAME SCORE",highLabel:null}],
  ["le-mans",{id:"owner-crt-more-le-mans",sha256:"8f640f14ea179ce7ad5ebe6081db94605e0b66538b66f5d5cf40d21d983311c1",
    bytes:8272,read:readLeMansDisplay,label:"GAME SCORE",highLabel:null,immediateScore:true}],
  ["lazarian",{id:"owner-crt-lazarian",sha256:"61bae5417576006d35f272e5377c01e8ff0b66deb655f4c15909d01c26400976",
    bytes:16464,read:readLazarianDisplay,label:"GAME SCORE",highLabel:null}],
  ["uridium",{id:uridium,sha256:cartridge,bytes:82144,read:readUridiumDisplay,label:"PLAYER 1",highLabel:"GAME HIGH",retainHigh:true}],
  ["defender",{id:"owner-crt-defender",sha256:"17a7fa9458c1192902757ced6a2af13c4052d2eec8c3ef16a44a384fe6ec8c38",
    bytes:16464,read:readDefenderDisplay,label:"GAME SCORE",highLabel:null}],
  ["pitfall",{id:"owner-crt-pitfall",sha256:"c1e7b85ae1079acaaa572e7f16a2d5ac33ded6c8761cd4532bf310b8cb378ed5",
    bytes:8272,read:readPitfallDisplay,label:"GAME SCORE",highLabel:null}],
  ["omega-race",{id:"owner-crt-omega-race",sha256:"4affc7f58df912e7294b53a37c20ea46c4730e5a581cd3c38cb3b1241d67602a",
    bytes:8272,read:readOmegaRaceDisplay,label:"GAME SCORE",highLabel:"GAME HIGH"}],
  ["tapper",{id:"owner-crt-tapper",sha256:"d1bc6c1b9e0b2cd981c84922d375fc0107d4616465c1ee5829dd6ecc8804cf89",
    bytes:16464,read:readTapperDisplay,label:"PLAYER 1",highLabel:null}],
  ["gorf",{id:"owner-crt-gorf",sha256:"c6ed057da40040fb7dbace9924880aaa2c7ceeadd0c6bc2e92f2f43fdc1fdf14",
    bytes:16464,read:readGorfDisplay,label:"GAME SCORE",highLabel:null}],
  ["wizard-of-wor",{id:"owner-crt-wizard-of-wor",sha256:"bde1e911b7a41ffe8149c0289fd6a6bb58222267422724bfd03ceefdaef55b60",
    bytes:16464,read:readWizardOfWorDisplay,label:"YELLOW SCORE",highLabel:null}],
  ["q-bert",{id:"owner-crt-q-bert",sha256:"aeec62ef660e783252a9ef86b232f15d5019f6196c6d5efb506888f74fad5cf7",
    bytes:16464,read:readQbertDisplay,label:"PLAYER 1",highLabel:null}],
]);

export function mountCabinetScores({entry,slug,machine,panels,isCurrent}){
  if(!isCurrent()||!panels?.length||!entry?.approved)return null;
  const reader=localReaders.get(slug);
  const native=reader&&entry.id===reader.id&&entry.format==="crt"&&
    entry.sha256===reader.sha256&&entry.bytes===reader.bytes;
  const doc=panels[0].ownerDocument,win=doc.defaultView,owned=[];
  let timer=null,disposed=false,prior=null,best=null;
  function line(parent,label,value){
    const box=doc.createElement("div"),row=doc.createElement("div");
    box.className=panels.length===1?"ccg-library-score":"ccg-c64-mobile-bezel-scores";
    const title=doc.createElement("span"),points=doc.createElement("strong");
    title.textContent=label;points.textContent=value;
    row.append(title,points);box.append(row);parent.append(box);owned.push(box);
    return points;
  }
  function dispose(){
    disposed=true;
    if(timer!==null)win.clearTimeout(timer);
    for(const box of owned)box.remove();
    owned.length=0;
  }
  if(!native){
    line(panels.at(-1),"HIGH SCORES","NOT TRACKED");
    return {dispose};
  }
  const current=line(panels[0],reader.label,"—");
  const high=reader.highLabel?line(panels.at(-1),reader.highLabel,"—"):null;
  const format=n=>n===null?"—":n.toLocaleString("en-GB");
  let previousFrame;
  function sample(){
    if(disposed||!isCurrent()){dispose();return;}
    try{
      // Uridium's animated centre may show a partial score on a slow device.
      // Apply the independently tested different-frame guard only to its
      // reader; the other exact-media readers keep their qualified semantics.
      const frame=machine?.busTraceFrame;
      if(reader.retainHigh&&Number.isInteger(frame)&&frame===previousFrame){
        timer=win.setTimeout(sample,125);
        return;
      }
      previousFrame=frame;
      const next=reader.read(machine);
      if(!next){
        current.textContent="—";
        if(high)high.textContent="—";
        best=null;
      }else if(reader.immediateScore||next.score===prior?.score){
        // Le Mans changes every few PAL frames and already requires a coherent
        // HUD + packed mirror + timer. Do not wait 250ms for identical points.
        // A confirmed Uridium game high can rise, but not fall during a valid HUD.
        // Do not make an unverified assumption about the other titles' highs.
        if(next.high!==null&&next.high===prior.high&&(!reader.retainHigh||best===null||next.high>best))best=next.high;
        const scoreText=format(next.score),highText=format(best);
        if(current.textContent!==scoreText)current.textContent=scoreText;
        if(high&&high.textContent!==highText)high.textContent=highText;
      }
      prior=next;
      timer=win.setTimeout(sample,125);
    }catch{dispose();}
  }
  sample();
  return {dispose};
}
