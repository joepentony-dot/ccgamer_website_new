// Evidence only: original artifact 17003268701, player sprites4/5, blocks0/1/2.
// Never used by the browser. Ordinary joystick left/right only.
const D011=new Set([16,17,18,19,20,21,22,23,149,150,151]);
const original=Uint8Array.from('f818b56069109560b56169009561b56269009562b56369009563'.match(/../g),x=>parseInt(x,16));
export function stairsInput({ram,regs,screenBase,target=174,lookAhead=85,clearance=36,strategy='target'}={}){
 if(!(ram instanceof Uint8Array)||ram.length!==65536||!regs||screenBase!==0x400||!D011.has(regs[0x11])||regs[0x16]!==216||regs[0x18]!==30||ram[3]!==0x32||ram[8]!==1||ram[2]>4||!original.every((b,i)=>ram[0x1456+i]===b))return 0;
 if(!Number.isInteger(target)||target<48||target>300||!Number.isInteger(lookAhead)||lookAhead<40||lookAhead>150||!Number.isInteger(clearance)||clearance<24||clearance>64)return 0;
 const x=i=>regs[i*2]+((regs[0x10]&(1<<i))?256:0),y=i=>regs[i*2+1];
 if((regs[0x15]&0x30)!==0x30||x(4)!==x(5)||y(5)-y(4)!==21)return 0;
 const px=x(4),py=y(4),blocks=[];
 // Evidence-only timed route. Artifact 17069419041 shows 4px player
 // steps and falling sprites advancing up to 11px per update. Model
 // a conservative 4px/frame fall and reserve six input/settling frames.
 // A distant blocker may be crossed only with time to clear its lane.
 if(strategy==='timed-cross'){
  const hazards=[0,1,2].filter(i=>(regs[0x15]&(1<<i))&&y(i)>0&&y(i)<=y(5)+24).map(i=>({x:x(i),y:y(i)}));
  if(!hazards.length)return 0;
  const reaches=goal=>hazards.every(h=>{
   if(Math.abs(goal-h.x)<clearance)return false;
   if(h.x===px||h.x<Math.min(px,goal)||h.x>Math.max(px,goal))return true;
   const beyond=h.x+(goal>px?clearance:-clearance);
   const clearFrames=Math.ceil(Math.abs(beyond-px)/4)+6;
   const arrivalFrames=Math.floor((py-24-h.y)/4);
   return arrivalFrames>clearFrames;
  });
  const candidates=[...new Set([px,target,...Array.from({length:64},(_,i)=>48+i*4)])].filter(l=>l>=48&&l<=300&&reaches(l));
  if(!candidates.length)return 0;
  const goal=candidates.sort((a,b)=>Math.abs(a-target)-Math.abs(b-target)||Math.abs(a-px)-Math.abs(b-px))[0];
  return goal<px-1?4:goal>px+1?8:0;
 }
 for(const i of [0,1,2])if((regs[0x15]&(1<<i))&&y(i)>0&&y(i)>=py-lookAhead&&y(i)<=y(5)+24)blocks.push(x(i));
 // New bounded evidence-only strategy: evaluate narrow gaps rather than
 // freezing when none of the original nine discrete lanes is reachable.
 // Never cross another projected block just to reach a distant gap.
 if(strategy==='gap-escape'){
  if(!blocks.length||blocks.every(b=>Math.abs(px-b)>=clearance))return 0;
  const distance=l=>Math.min(...blocks.map(b=>Math.abs(l-b)));
  // A blocker exactly at the current centre permits escape in either direction.
  // All other blocker centres remain barriers, even inside clearance.
  const reachable=l=>blocks.every(b=>b===px||b<Math.min(px,l)||b>Math.max(px,l));
  const candidates=[...new Set([px,...Array.from({length:64},(_,i)=>48+i*4)])].filter(l=>l>=48&&l<=300&&reachable(l));
  if(!candidates.length)return 0;
  const safe=candidates.filter(l=>distance(l)>=clearance);
  const goal=safe.length?safe.sort((a,b)=>Math.abs(a-px)-Math.abs(b-px)||Math.abs(a-target)-Math.abs(b-target))[0]:
    candidates.sort((a,b)=>distance(b)-distance(a)||Math.abs(a-px)-Math.abs(b-px)||Math.abs(a-target)-Math.abs(b-target))[0];
  // When boxed in, move only if the best reachable gap improves separation.
  if(distance(goal)<=distance(px))return 0;
  return goal<px-1?4:goal>px+1?8:0;
 }
 const safe=[48,80,112,144,174,204,236,268,300].filter(l=>blocks.every(b=>Math.abs(l-b)>=clearance));
 if(!safe.length)return 0;
 const dangerous=blocks.some(b=>Math.abs(px-b)<clearance);
 // Experimental conservative route: never steer across a projected blocker just to reach a preferred lane.
 if(strategy==='hold-safe'){
  if(!dangerous)return 0;
  const reachable=safe.filter(l=>blocks.every(b=>Math.abs(b-px)<clearance||b<Math.min(px,l)||b>Math.max(px,l)));
  if(!reachable.length)return 0;
  const goal=reachable.sort((a,b)=>Math.abs(a-px)-Math.abs(b-px)||Math.abs(a-target)-Math.abs(b-target))[0];
  return goal<px-3?4:goal>px+3?8:0;
 }
 if(strategy!=='target')return 0;
 const goal=safe.sort((a,b)=>dangerous?Math.abs(a-px)-Math.abs(b-px)||Math.abs(a-target)-Math.abs(b-target):Math.abs(a-target)-Math.abs(b-target)||Math.abs(a-px)-Math.abs(b-px))[0];
 return goal<px-3?4:goal>px+3?8:0;
}
