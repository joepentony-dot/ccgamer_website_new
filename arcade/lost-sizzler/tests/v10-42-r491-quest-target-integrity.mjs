import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

// Run the production catalogue and progress owners, not a duplicated model.
const source=fs.readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const start=source.indexOf("function r349ContractSpec("),end=source.indexOf("function r351RecordContractRoom(",start);
assert.ok(start>=0&&end>start,"canonical quest owner");
const api=vm.runInNewContext(source.slice(start,end)+"\n;({offer:r350ContractOffer,catalogue:r382ContractCatalogue,progress:r349ContractProgress,unavailable:r492ContractUnavailable})",{window:{}});
const rooms=[0,1,2,3].map(id=>({id,x:id*10,y:0,w:8,h:8}));
const world={rooms,startRoomId:0,graph:[[{to:1}],[{to:0},{to:2}],[{to:1}],[]]};
const history=stat=>api.catalogue(2).filter(q=>q.stat!==stat);
const offer=(stat,host,w=world)=>api.offer(2,host,w,history(stat),0);
// A single nominal room with a disconnected pocket and one reachable
// corridor/solid boundary. The old room-level check accepted both pockets.
const physical={rooms:[{id:0,x:0,y:0,w:8,h:6},{id:1,x:9,y:0,w:3,h:3}],startRoomId:0,start:{x:1,y:1},map:Array.from({length:8},()=>Array(14).fill(1))};
for(let x=1;x<=6;x++)physical.map[1][x]=0;
physical.map[5][6]=0;
const located=(id,x,y,roomId=0,alive=true)=>({id,x,y,roomId,alive});
const state={stats:{}};
const gen=(id,roomId,alive=true)=>({id,roomId,alive});
const warden=(id,roomId,alive=true)=>({...gen(id,roomId,alive),sigilDefender:true});
const q=(stat,ids,goal=ids.length)=>({stat,encounterTargets:ids,goal});
const tests={
 "duplicates cannot be offered as a generator target"(){assert.equal(offer("generators",{generators:[gen("a",1),gen("a",1)]}),null)},
 "unambiguous generator still offered beside duplicated ID"(){assert.equal(offer("generators",{generators:[gen("a",1),gen("a",1),gen("b",2)]}).encounterTargets[0],"b")},
 "duplicate destroyed target cannot complete a contract"(){assert.equal(api.progress(state,q("generators",["a","b"]),{generators:[gen("a",1,false),gen("a",1,false),gen("b",2)]}),0)},
 "accepted disconnected live target marked unavailable"(){assert.equal(api.unavailable(state,q("generators",["a"]),{generators:[gen("a",3)]},world),true)},
 "completed target still counts if its room becomes disconnected"(){assert.equal(api.unavailable(state,q("generators",["a","b"]),{generators:[gen("a",3,false),gen("b",2)]},world),false)},
 "legacy surplus targets may still satisfy goal"(){assert.equal(api.unavailable(state,q("generators",["a","b","missing"],2),{generators:[gen("a",1,false),gen("b",2)]},world),false)},
 "partial Sigil Guard group must not be offered"(){assert.equal(offer("wardens",{sigilRoomId:1,enemies:[warden("a",1),warden("b",3)]}),null)},
 "fully reachable Sigil Guard requires every unique defender"(){const x=offer("wardens",{sigilRoomId:1,enemies:[warden("a",1),warden("b",2)]});assert.equal(x.goal,2);assert.equal(x.encounterTargets.join(","),"a,b")},
 "empty legacy Sigil target list cannot auto-complete"(){assert.equal(api.progress(state,q("wardens",[],1),{sigilResolved:true,enemies:[]}),0)},
 "duplicates cannot satisfy an all-defender contract"(){assert.equal(api.progress(state,q("wardens",["a"]),{sigilResolved:true,enemies:[warden("a",1,false),warden("a",1,false)]}),0)},
 "real Sigil completion preserved"(){assert.equal(api.progress(state,q("wardens",["a","b"]),{sigilResolved:true,enemies:[warden("a",1,false),warden("b",2,false)]}),2)},
 "unrelated visited rooms cannot rescue unavailable survey"(){const x={stat:"rooms",goal:3,roomTargets:[1,2,3],visitedRoomTargets:[1,99]};assert.equal(api.progress(state,x,{}),1);assert.equal(api.unavailable(state,x,{},world),true)},
 "duplicate survey room IDs cannot satisfy missing target"(){const x={stat:"rooms",goal:3,roomTargets:[1,2,2,3],visitedRoomTargets:[1]};assert.equal(api.unavailable(state,x,{},world),true)},
 "valid survey remains available and counts visited rooms once"(){const x={stat:"rooms",goal:2,roomTargets:[1,2],visitedRoomTargets:[1,1]};assert.equal(api.progress(state,x,{}),1);assert.equal(api.unavailable(state,x,{},world),false)},
 "connected room does not make an isolated target eligible"(){assert.equal(offer("generators",{generators:[located("isolated",6,5)]},physical),null)},
 "reachable target on solid cell retains its cardinal interaction approach"(){assert.equal(offer("generators",{generators:[located("approach",6,2)]},physical).encounterTargets[0],"approach")},
 "physically reachable target overrides stale disconnected room ID"(){assert.equal(offer("generators",{generators:[located("actual",5,1,1)]},physical).encounterTargets[0],"actual")},
 "target with out-of-bounds coordinates fails closed"(){assert.equal(offer("generators",{generators:[located("bad",400,400)]},physical),null)},
 "accepted isolated target is unavailable but completed target remains earned"(){assert.equal(api.unavailable(state,q("generators",["isolated"]),{generators:[located("isolated",6,5)]},physical),true);assert.equal(api.progress(state,q("generators",["isolated"]),{generators:[located("isolated",6,5,0,false)]}),1)},
 "completed and already claimed ledgers retain their progress"(){assert.equal(api.progress(state,{...q("generators",["missing"]),r492Completed:true},{}),1);assert.equal(api.unavailable(state,{...q("generators",["missing"]),claimed:true},{},world),false)}
};
for(const [name,fn] of Object.entries(tests)){try{fn()}catch(e){throw new Error(name+": "+e.message,{cause:e})}}
console.log("R491 quest target integrity: "+Object.keys(tests).length+" cases passed");
