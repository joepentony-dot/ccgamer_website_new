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

export function mountCabinetScores({entry,slug,machine,panels,isCurrent}){
  if(!isCurrent()||!panels?.length||!entry?.approved)return null;
  const native=slug==="uridium"&&entry.id===uridium&&entry.format==="crt"&&
    entry.sha256===cartridge&&entry.bytes===82144;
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
  const current=line(panels[0],"PLAYER 1","—");
  const high=line(panels.at(-1),"GAME HIGH","—");
  const format=n=>n===null?"—":n.toLocaleString("en-GB");
  function sample(){
    if(disposed||!isCurrent()){dispose();return;}
    try{
      const next=readUridiumDisplay(machine);
      if(!next){
        current.textContent=high.textContent="—";
        best=null;
      }else if(next.score===prior?.score){
        if(next.high!==null&&next.high===prior.high)best=next.high;
        const scoreText=format(next.score),highText=format(best);
        if(current.textContent!==scoreText)current.textContent=scoreText;
        if(high.textContent!==highText)high.textContent=highText;
      }
      prior=next;
      timer=win.setTimeout(sample,125);
    }catch{dispose();}
  }
  sample();
  return {dispose};
}
