import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");

function verify(source,assert){
 const a=source.indexOf("function r349ContractSpec("),b=source.indexOf("function triggerTrader(",a);assert(a>=0&&b>a);
 const api=new Function(source.slice(a,b)+
 "\nlet run={floor:2,stats:{kills:10,chests:4,champions:1,shrines:0,generators:0,secrets:0,rooms:0},gold:0},mode='playing',host={r349Questgiver:{x:5,y:5},enemies:Array.from({length:8},(_,i)=>({alive:true,hp:5,champion:i===0})),chests:[{active:true},{active:true}],shrines:[{active:true}],generators:[{alive:true}],doors:[{hidden:true}],enteredRoomIds:[0]};const world={startRoomId:0,rooms:Array.from({length:8},(_,id)=>({id}))},W={roomAt:()=>0};"+
 "\nconst p={x:0,y:0},md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),showToast=()=>{},updateQuests=()=>{},sync=()=>{},S={sfx(){}};"+
 "\nreturn {spec:r349ContractSpec,progress:r349ContractProgress,interact:()=>r349QuestgiverInteraction(p),p,get:()=>run,restore:r=>run=r,record:id=>r351RecordContractRoom(run,id)}")();
 for(let floor=2;floor<=15;floor++){
  api.restore({floor,stats:{kills:10,chests:4,champions:1,shrines:0,generators:0,secrets:0,rooms:0},gold:0});
  const base=api.spec(floor);api.p.x=0;api.p.y=0;api.interact();assert(!api.get().r349Contracts);
  api.p.x=5;api.p.y=4;api.interact();const q=api.get().r349Contracts[floor];
  const alternatives={10:["Pages in the Dust","rooms",4,4],11:["Break Their Ranks","kills",8,5],12:["Cleanse the Crypt","kills",5,4],14:["Beyond the Gate","rooms",6,6],15:["A Cartographer's Due","rooms",3,3]};
  const [title,stat,goal,gold]=alternatives[floor]||[base.title,base.stat,base.goal,base.gold];
  const spec={...base,title,stat,goal,gold};
  assert.deepEqual([q.name,q.title,q.stat,q.goal,q.gold],[spec.name,title,stat,goal,gold]);
  assert(api.progress(api.get(),q)===0&&!q.claimed);
  api.get().stats[q.stat]+=q.goal-1;
  if(q.stat==="rooms"){
    for(let i=1;i<q.goal;i++)assert(api.record(i));
    assert(!api.record(1));assert(!api.record(0));assert(!api.record(99));
    api.get().stats.rooms+=100;
    assert(api.progress(api.get(),q)===q.goal-1);
  }
  api.interact();assert(api.get().gold===0);
  api.get().stats[q.stat]++;if(q.stat==="rooms")assert(api.record(q.goal));api.p.x=0;api.interact();assert(api.get().gold===0);
  api.restore(JSON.parse(JSON.stringify(api.get())));api.p.x=5;api.interact();
  assert(api.get().gold===spec.gold&&api.get().r349Contracts[floor].claimed);
  api.interact();assert(api.get().gold===spec.gold);
  api.restore(JSON.parse(JSON.stringify(api.get())));api.interact();assert(api.get().gold===spec.gold);
 }
 for(const flag of ["daily","specialMode","tutorial","tutorialSandbox"]){api.restore({floor:2,stats:{},[flag]:true});api.interact();assert(!api.get().r349Contracts);}
 assert.match(source,/r349QuestgiverInteraction\(p\);\s*r383ResidentInteraction\(p\);\s*triggerRescue\(p\);/,"player interaction must retain entrance questgiver, Sanctuary resident and scout rescue in order");
}
verify(source,assert);
console.log("R349 campaign questgiver contract ledger PASS");
