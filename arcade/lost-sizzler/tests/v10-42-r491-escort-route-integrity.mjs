import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
const s=fs.readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const a=s.indexOf("function r349ContractSpec("),b=s.indexOf("function r351RecordContractRoom(",a);
assert.ok(a>=0&&b>a);
const api=vm.runInNewContext(s.slice(a,b)+"\n;({catalogue:r382ContractCatalogue,offer:r350ContractOffer,progress:r349ContractProgress,unavailable:r492ContractUnavailable,reachable:r492ReachableRooms})",{window:{}});
const rooms=[{id:0,x:0,y:0,w:3,h:2},{id:1,x:5,y:0,w:3,h:2,sanctuary:true},{id:2,x:10,y:0,w:3,h:2,sanctuary:true}];
function world({gap=null,sanctuaryRooms=[1],graph=[[],[],[]]}={}){
 const map=Array.from({length:3},()=>Array(14).fill(1));for(let x=0;x<14;x++)map[1][x]=0;if(gap!==null)map[1][gap]=1;
 return {map,start:{x:1,y:1},startRoomId:0,rooms,sanctuaryRooms,graph};
}
const merchant=(extra={})=>({r307Merchant:{id:"merchant",x:2,y:1,roomId:0,targetRoomId:1,targetX:6,targetY:1,phase:"waiting",...extra}});
const scout=(extra={})=>({rescue:{id:"scout",x:2,y:1,roomId:0,rescued:false,...extra}});
const run={stats:{}},offer=(stat,h,w)=>api.offer(8,h,w,api.catalogue(8).filter(q=>q.stat!==stat),0);
const accepted=(stat,id)=>({stat,goal:1,encounterTargets:[id]});
const cases={
 "late-carved merchant route is eligible despite stale graph"(){assert.equal(offer("merchantEscort",merchant(),world()).stat,"merchantEscort")},
 "merchant destination disconnected from reachable origin"(){assert.equal(offer("merchantEscort",merchant(),world({gap:4})),null)},
 "merchant destination coordinates outside its assigned sanctuary"(){assert.equal(offer("merchantEscort",merchant({targetX:2}),world()),null)},
 "merchant destination on an isolated solid cell"(){assert.equal(offer("merchantEscort",merchant({targetY:0}),world()),null)},
 "merchant origin on a solid tile"(){assert.equal(offer("merchantEscort",merchant({y:0}),world()),null)},
 "merchant destination is not an actual sanctuary"(){assert.equal(offer("merchantEscort",merchant(),world({sanctuaryRooms:[2]})),null)},
 "scout has a connected sanctuary"(){assert.equal(offer("rescue",scout(),world()).stat,"rescue")},
 "scout cannot reach any sanctuary"(){assert.equal(offer("rescue",scout(),world({gap:4})),null)},
 "scout has no actual sanctuary roster"(){assert.equal(offer("rescue",scout(),world({sanctuaryRooms:[]})),null)},
 "scout can use a second accessible sanctuary"(){const w=world({gap:9,sanctuaryRooms:[1,2]});assert.equal(offer("rescue",scout(),w).stat,"rescue")},
 "following merchant remains available but not a fresh offer"(){const h=merchant({phase:"following",x:4});const w=world();assert.equal(offer("merchantEscort",h,w),null);assert.equal(api.unavailable(run,accepted("merchantEscort","merchant"),h,w),false)},
 "accepted escort becomes unavailable if destination is cut off"(){assert.equal(api.unavailable(run,accepted("merchantEscort","merchant"),merchant({phase:"following"}),world({gap:4})),true)},
 "completed escort rewards survive later disconnected geometry"(){const h=merchant({phase:"rescued"}),q=accepted("merchantEscort","merchant");assert.equal(api.progress(run,q,h),1);assert.equal(api.unavailable(run,q,h,world({gap:4})),false)},
 "completed scout remains eligible to claim"(){const h=scout({rescued:true}),q=accepted("rescue","scout");assert.equal(api.progress(run,q,h),1);assert.equal(api.unavailable(run,q,h,world({sanctuaryRooms:[]})),false)},
 "legacy graph-only destination is checked"(){const w={rooms,startRoomId:0,sanctuaryRooms:[1],graph:[[{to:1}],[{to:0}],[]]};assert.equal(offer("merchantEscort",merchant(),w).stat,"merchantEscort");w.graph=[[],[],[]];assert.equal(offer("merchantEscort",merchant(),w),null)},
 "no additional flood fill is needed when a snapshot is supplied"(){const w=world(),r=api.reachable(w);assert.ok(r.has(1));assert.equal(api.offer(8,merchant(),w,api.catalogue(8).filter(q=>q.stat!=="merchantEscort"),0,[],r).stat,"merchantEscort")}
};
for(const [name,fn] of Object.entries(cases)){try{fn()}catch(e){throw new Error(name+": "+e.message,{cause:e})}}
console.log("R491 escort route integrity: "+Object.keys(cases).length+" cases passed");
