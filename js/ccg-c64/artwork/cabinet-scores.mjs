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

// Exact-media registrations only; there is no title-only fallback.
const localReaders=new Map([
  ["uridium",{id:uridium,sha256:cartridge,bytes:82144,read:readUridiumDisplay,label:"PLAYER 1",highLabel:"GAME HIGH"}],
  ["defender",{id:"owner-crt-defender",sha256:"17a7fa9458c1192902757ced6a2af13c4052d2eec8c3ef16a44a384fe6ec8c38",
    bytes:16464,read:readDefenderDisplay,label:"GAME SCORE",highLabel:null}],
  ["pitfall",{id:"owner-crt-pitfall",sha256:"c1e7b85ae1079acaaa572e7f16a2d5ac33ded6c8761cd4532bf310b8cb378ed5",
    bytes:8272,read:readPitfallDisplay,label:"GAME SCORE",highLabel:null}],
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
  function sample(){
    if(disposed||!isCurrent()){dispose();return;}
    try{
      const next=reader.read(machine);
      if(!next){
        current.textContent="—";
        if(high)high.textContent="—";
        best=null;
      }else if(next.score===prior?.score){
        if(next.high!==null&&next.high===prior.high)best=next.high;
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
