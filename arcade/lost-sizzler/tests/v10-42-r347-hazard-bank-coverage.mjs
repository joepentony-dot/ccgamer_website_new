import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/systems.js",import.meta.url),"utf8");

function verify(source,assert){
 const a=source.indexOf("  function r298ArrowCellState("),b=source.indexOf("  // Blade galleries",a);
 assert(a>=0&&b>a);
 const api=new Function(source.slice(a,b)+"return {hazardCellState,r347HazardGroup}")();
 let cases=0;
 for(let n=2;n<=8;n++)for(let seed=0;seed<24;seed++)for(let block=0;block<12;block++){
   const seen=new Set(),cells=Array.from({length:n},(_,x)=>({x,y:2,group:x}));
   const hazard={type:"blade",cells,groups:n,period:2300,warningMs:700,activeMs:560,phase:137,r114Unpredictable:true,r114PatternSeed:seed};
   for(let index=0;index<n;index++){
     const step=block*n+index,group=api.r347HazardGroup(step,n,seed),base=step*2300-137;
     seen.add(group);
     for(const cell of cells){
       const warn=api.hazardCellState(hazard,cell.x,2,base+300);
       const active=api.hazardCellState(hazard,cell.x,2,base+800);
       const rest=api.hazardCellState(hazard,cell.x,2,base+1600);
       assert(warn.warning===(cell.group===group)&&!warn.active,"warning ownership");
       assert(active.active===(cell.group===group)&&!active.warning,"active ownership");
       assert(!rest.warning&&!rest.active,"recovery interval");
     }
   }
   assert(seen.size===n,"every bank has an active window");cases++;
 }
 const simple={type:"blade",cells:[{x:1,y:2,group:1}],groups:3,period:2300,warningMs:700,activeMs:560,phase:0};
 assert(api.hazardCellState(simple,1,2,3100).active,"normal sequential cycle preserved");
 assert(!api.hazardCellState(simple,1,2,800).active,"other bank safe");
 assert(!api.hazardCellState(simple,0,2,3100).active,"off-bank safe");
 return cases;
}
console.log("R347 every irregular hazard bank warns, activates and recovers",verify(source,assert));
