import fs from "node:fs";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console,performance,localStorage:{getItem(){return null},setItem(){}}};vm.createContext(box);
for(const n of ["config.js","progression.js","world.js","systems.js"])vm.runInContext(read(n),box);
const window=box.window,{CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=window,play=read("game-play.js");

const makeApi=source=>{
 const a=source.indexOf("function r349ContractSpec("),b=source.indexOf("function triggerTrader(",a);
 return new Function("window","PGR","W",source.slice(a,b)+"\nreturn {catalogue:r382ContractCatalogue,offer:r350ContractOffer,targets:r382ContractTargets,record:r492RecordPrismSurvey,progress:r349ContractProgress,unavailable:r492ContractUnavailable,guidance:r492ContractGuidance};")(window,PGR,W);
};
const api=makeApi(play);let checks=0;
const eq=(a,b,msg="")=>{checks++;if(a!==b)throw Error(msg+" expected "+b+" got "+a)};
const ok=(a,msg="")=>{checks++;if(!a)throw Error(msg||"assertion failed")};
const clone=x=>JSON.parse(JSON.stringify(x));
let worlds=0;
for(let seed=0;seed<8;seed++){
 const run=PGR.makeRun({difficulty:"ARCADE",seed:"R492-prism-survey-"+seed});run.floor=15;
 const w=W.generate(PGR.floorSeed(run));w.floor=15;const host=W.createHostState(w);SYS.decorate(w,host,run);
 const h=host.hazardRooms.find(q=>q.type==="gloomPrism");ok(h,"generated prism");
 const rows=api.targets(host,"prismSurvey");eq(rows.length,3,"complete layout");
 const only=api.catalogue(15).filter(q=>q.stat!=="prismSurvey");
 const offer=api.offer(15,host,w,only,w.startRoomId);ok(offer,"natural real layout eligible");eq(offer.goal,3);eq(offer.stat,"prismSurvey");
 eq(api.offer(15,host,w,[],w.startRoomId).stat,"prismSurvey");
 const q={...offer,claimed:false};const p={health:8,torchMs:30000,inventory:[{kind:"torch",qty:2}]};
 const initial=host.revision;
 for(let unit=0;unit<3;unit++){
  const c=h.cells.find(c=>c.r485Unit===unit&&c.r485Segment===0);p.x=c.x;p.y=c.y;
  const cycle=(unit+3)*h.period-h.phase;
  const recovery=cycle+h.warningMs+h.activeMs;
  eq(api.record(p,host,run,w,recovery,SYS,W),false,"no accepted quest");
  run.r349Contracts={"15":q};
  if(unit>0)delete run.r349Contracts; // no-quest assertion above also tested before later actions
  run.r349Contracts={"15":q};
  eq(api.record(p,host,run,w,cycle+1,SYS,W),false,"warning");
  eq(api.record(p,host,run,w,cycle+h.warningMs,SYS,W),false,"active");
  p.torchMs=0;eq(api.record(p,host,run,w,recovery,SYS,W),false,"unlit");p.torchMs=30000;
  eq(api.record(p,host,run,w,recovery,SYS,W),true,"recovery");
  eq(api.progress(run,q,host),unit+1);
  eq(api.record(p,host,run,w,recovery+1,SYS,W),false,"duplicate");
  const paired=h.cells.find(c=>c.r485Unit===unit&&c.r485Segment===1);p.x=paired.x;p.y=paired.y;
  eq(api.record(p,host,run,w,recovery+1,SYS,W),false,"paired tile duplicate");
  eq(api.progress(run,q,clone(host)),unit+1,"serialized host");
  eq(p.torchMs,30000);eq(p.health,8);eq(p.inventory[0].qty,2);
  delete run.r349Contracts;
 }
 run.r349Contracts={"15":q};
 eq(api.progress(run,q,host),3);eq(host.revision,initial+3);
 eq(api.offer(15,host,w,only,w.startRoomId),null);
 const malformed=clone(host);malformed.hazardRooms.find(h=>h.type==="gloomPrism").cells.pop();eq(api.targets(malformed,"prismSurvey").length,0);
 eq(api.offer(15,malformed,w,only,w.startRoomId),null);
 worlds++;
}
ok(play.includes('!dash&&p.x===nx&&p.y===ny&&r492RecordPrismSurvey'));
console.log("R492 prism survey contract PASS",{checks,worlds});
