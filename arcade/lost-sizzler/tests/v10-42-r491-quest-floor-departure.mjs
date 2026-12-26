import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const core=fs.readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8");
const play=fs.readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const slice=(source,a,b)=>{const start=source.indexOf("function "+a+"("),end=source.indexOf("function "+b+"(",start);assert.ok(start>=0&&end>start,a);return source.slice(start,end)};
const context={window:{}};
const api=vm.runInNewContext(slice(play,"r349ContractSpec","r351RecordContractRoom")+slice(core,"r492JournalContracts","r492NotifyQuestComplete")+slice(core,"r492JournalEntryState","r492RenderQuestJournal")+"\n;({state:r492JournalEntryState,notice:r492FloorDepartureNotice})",context);
const world={rooms:[{id:0},{id:1},{id:2}],startRoomId:0,graph:[[{to:1}],[{to:0}],[]]};
const host={r349Questgiver:{id:"giver",active:true},r414Residents:[1,2,3].map(i=>({id:"r"+i,active:true,contractKey:"5:"+i})),generators:[{id:"live",roomId:1,alive:true},{id:"dead",roomId:2,alive:false},{id:"lost",roomId:2,alive:true}]};
const q=(extra={})=>({title:"Silence the Foundry",name:"BRAM",stat:"generators",goal:1,encounterTargets:["live"],gold:5,...extra});
const run={floor:5,stats:{}};
const state=(quest,floor=5)=>api.state(run,host,world,{floor,quest});
const tests={
 "active quest is not falsely ready"(){assert.equal(state(q()).status,"active")},
 "completed physical owner produces claim guidance"(){const s=state(q({encounterTargets:["dead"]}));assert.equal(s.status,"ready");assert.match(s.hint,/BRAM before leaving/)},
 "unavailable quest is visibly distinct"(){assert.equal(state(q({encounterTargets:["lost"]})).status,"unavailable")},
 "claimed quest remains claimed on old floors"(){assert.equal(state(q({claimed:true}),3).status,"claimed")},
 "completed old floor reward remains visibly unclaimed"(){const s=state(q({r492Completed:true}),4);assert.equal(s.status,"left-ready");assert.equal(s.progress,1)},
 "abandoned unfinished quest remains unfinished"(){assert.equal(state(q(),4).status,"left-incomplete")},
 "malformed old progress is bounded"(){assert.equal(state(q({r492Progress:99}),4).progress,1);assert.equal(state(q({r492Progress:-4}),4).progress,0)},
 "exit warns about ready, active and unavailable current quests"(){const r={...run,r349Contracts:{5:q({encounterTargets:["dead"]}),4:q({title:"OLD SECRET",r492Completed:true})},r383ResidentContracts:{"5:1":q({title:"ACTIVE",npcId:"r1"}),"5:2":q({title:"LOST",npcId:"r2",encounterTargets:["lost"]}),"5:3":q({title:"CLAIMED",npcId:"r3",claimed:true})}};const before=JSON.stringify(r);const note=api.notice(r,host,world);assert.match(note,/Silence the Foundry \(BRAM\)/);assert.match(note,/1 optional quest remains unfinished/);assert.match(note,/1 quest is unavailable/);assert.match(note,/Stay on this floor/);assert.doesNotMatch(note,/OLD SECRET|CLAIMED/);assert.equal(JSON.stringify(r),before)},
 "claimed and previous-floor quests do not warn"(){assert.equal(api.notice({...run,r349Contracts:{5:q({claimed:true}),4:q()}},host,world),"")},
 "no active quests generates no notice"(){assert.equal(api.notice(run,host,world),"")},
 "training, special and daily runs preserve existing exit"(){for(const flag of ["tutorialSandbox","tutorial","daily","specialMode"])assert.equal(api.notice({...run,[flag]:true,r349Contracts:{5:q()}},host,world),"")},
 "missing primary giver is not presented as claimable"(){const r={...run,r349Contracts:{5:q({r492Giver:{id:"different"},encounterTargets:["dead"]})}};const row={floor:5,key:"5",quest:r.r349Contracts[5],kind:"Questgiver"};const s=api.state(r,host,world,row);assert.equal(s.status,"giver-missing");assert.equal(s.progress,1);const note=api.notice(r,host,world);assert.match(note,/unavailable questgiver/);assert.doesNotMatch(note,/Stay on this floor|unclaimed rewards/)},
 "resident owner must match both ID and ledger key"(){const row={floor:5,key:"5:1",kind:"Sanctuary resident",quest:q({npcId:"r2",encounterTargets:["dead"]})};assert.equal(api.state(run,host,world,row).status,"giver-missing");row.quest.npcId="r1";assert.equal(api.state(run,host,world,row).status,"ready")},
 "training missing giver never offers withdrawal guidance"(){const r={...run,tutorialSandbox:true};const row={floor:5,key:"5",quest:q({r492Giver:{id:"different"}}),kind:"Questgiver"};const s=api.state(r,host,world,row);assert.equal(s.status,"giver-missing");assert.match(s.hint,/Restart this practice/);assert.doesNotMatch(s.hint,/withdraw/)},
 "authored shrine recovery distinguishes missing, substituted, inactive and completed targets"(){
   const r={...run,tutorialSandbox:true,trainingChamber:"quest-basics",stats:{shrines:0}};
   const quest=q({stat:"shrines",baseline:0,encounterTargets:undefined});
   const row={floor:5,key:"5",quest,kind:"Questgiver"};
   const h={...host,trainingFixture:{id:"quest-basics",npcId:"giver",shrineId:"authored"},shrines:[{id:"authored",active:true}]};
   assert.equal(api.state(r,h,world,row).status,"active");
   for(const shrines of [[],[{id:"substitute",active:true}],[{id:"authored",active:false}]]){
     h.shrines=shrines;const snapshot=JSON.stringify([r,h,quest]),s=api.state(r,h,world,row);
     assert.equal(s.status,"unavailable");assert.equal(s.progress,0);assert.match(s.hint,/Restart this practice lesson/);assert.doesNotMatch(s.hint,/withdraw|continue the campaign/);assert.equal(JSON.stringify([r,h,quest]),snapshot);
   }
   h.shrines=[{id:"authored",active:true}];assert.equal(api.state(r,h,world,row).status,"active");
   h.shrines[0].active=false;r.stats.shrines=1;assert.equal(api.state(r,h,world,row).status,"ready");
   // Legacy authored contracts have no saved r492Giver; the fixture still
   // identifies the real NPC. A replacement cannot advertise an earned claim.
   const replaced={...h,r349Questgiver:{...h.r349Questgiver,id:"wrong"}};
   const missing=api.state(r,replaced,world,row);
   assert.equal(missing.status,"giver-missing");assert.equal(missing.progress,1);assert.match(missing.hint,/completed objective remains recorded/i);
   assert.equal(api.state(r,{...h,trainingFixture:{...h.trainingFixture,npcId:undefined}},world,row).status,"giver-missing");
   assert.equal(api.state(r,h,world,row).status,"ready","restoring original fixture retains earned progress");
   assert.equal(api.state(run,host,world,{floor:5,quest:q({encounterTargets:["lost"]})}).status,"unavailable");
   assert.match(api.state(run,host,world,{floor:5,quest:q({encounterTargets:["lost"]})}).hint,/withdraw this quest/);
 },
 "unavailable-only exit does not urge impossible task"(){const note=api.notice({...run,r349Contracts:{5:q({encounterTargets:["lost"]})}},host,world);assert.match(note,/will not block/);assert.doesNotMatch(note,/Stay on this floor/)}
};
for(const [name,fn] of Object.entries(tests)){try{fn()}catch(e){throw new Error(name+": "+e.message,{cause:e})}}

// Exercise the actual floor-completion owner with a lightweight UI fixture.
// No browser or real player save is involved.
const node=()=>({textContent:"",innerHTML:"",style:{},classList:{remove(){},add(){}}});
const UI={floorTitle:node(),floorSummary:node(),descend:node(),stay:node(),extract:node(),floorComplete:node()};
const partial=q({title:"Partial work",npcId:"r1",goal:2,encounterTargets:["dead","live"],r492Progress:0});
const exitRun={...run,deepest:5,bankedXP:50,stats:{kills:2,secrets:1,chests:3},r349Contracts:{5:q({title:"<unsafe>",encounterTargets:["dead"]})},r383ResidentContracts:{"5:1":partial}};
const completed=exitRun.r349Contracts[5],notifications=[];
const exitContext={run:exitRun,host,world,mode:"playing",input:{clear(){}},bankClearedFloorProgress:()=>[],PGR:{checkAchievements(){},floorInfo:()=>({name:"Test"}),chooseFloorModifier:()=>null,floorSeed:()=>42},p1:{},UI,C:{maxFloors:15},S:{sfx(){},startMusic(){}},esc:s=>String(s).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"),r492FloorDepartureNotice:api.notice,r492NotifyQuestComplete:(q,available)=>notifications.push([q.title,available]),r435CarryPendingLoot(){},startWorld(){},captureFloorEntryCheckpoint(){},setTimeout(){},window:{},console};
vm.runInNewContext(slice(play,"r349ContractSpec","r351RecordContractRoom")+slice(core,"r492JournalContracts","r492NotifyQuestComplete")+slice(core,"r492TrackQuestCompletion","r492QuestGivers")+slice(core,"r492QuestGiverPresent","r492KnownQuestGiverRoom")+slice(core,"floorComplete","stayOnFloor")+slice(core,"descendFloor","extractRun")+"\nfloorComplete('fixture');",exitContext);
assert.match(UI.floorSummary.innerHTML,/&lt;unsafe&gt;/);
assert.doesNotMatch(UI.floorSummary.innerHTML,/<unsafe>/);
assert.equal(UI.descend.style.display,"");assert.equal(UI.stay.style.display,"");assert.equal(UI.extract.textContent,"Save Loot & Exit");assert.equal(exitRun.floorComplete,true);
// No intervening sync: final exit contact must record exact accepted
// completion and partial progress before the previous host is retired.
assert.equal(completed.r492Completed,true,"floor-clear owner captures newly earned quest before descent");
assert.equal(completed.r492Progress,1);assert.equal(partial.r492Progress,1);
assert.deepEqual(notifications,[["<unsafe>",true]]);
vm.runInContext("floorComplete('duplicate contact');descendFloor();",exitContext);
assert.equal(exitRun.floor,6);assert.equal(notifications.length,1,"duplicate exit contact is not a second quest notification");
assert.equal(api.state(exitRun,{},world,{floor:5,key:"5",quest:completed,kind:"Questgiver"}).status,"left-ready");
const previous=api.state(exitRun,{},world,{floor:5,key:"5:1",quest:partial,kind:"Sanctuary resident"});
assert.equal(previous.status,"left-incomplete");assert.equal(previous.progress,1,"actual final progress remains readable after host retirement");
assert.equal(completed.claimed,undefined);assert.equal(partial.claimed,undefined,"exit never claims any optional reward");
// Optional presentation failure must not stop floor-clear or leave other
// completed/partial contracts behind in the retired host.
const failedBanner=q({title:"Banner failure",encounterTargets:["dead"]}),second=q({title:"Second",npcId:"r1",encounterTargets:["dead"]}),last=q({title:"Partial",npcId:"r2",goal:2,encounterTargets:["dead","live"]});
const failedRun={...run,bankedXP:50,stats:{kills:0,secrets:0,chests:0},r349Contracts:{5:failedBanner},r383ResidentContracts:{"5:1":second,"5:2":last}};
let warnings=0;
exitContext.run=failedRun;exitContext.mode="playing";const remainingNotifications=[];
exitContext.r492NotifyQuestComplete=q=>{if(q===failedBanner)throw Error("synthetic banner failure");remainingNotifications.push(q.title)};exitContext.console={warn:(...args)=>{assert.match(String(args[1]),/synthetic banner failure/);warnings++}};
vm.runInContext("floorComplete('fixture with failed banner');",exitContext);
assert.equal(warnings,1);assert.deepEqual(remainingNotifications,["Second"]);assert.equal(failedRun.floorComplete,true);
assert.equal(failedBanner.r492Completed,true);assert.equal(second.r492Completed,true);assert.equal(last.r492Progress,1);
assert.match(UI.floorSummary.innerHTML,/Second/);
console.log("R491 quest journal & floor departure: "+(Object.keys(tests).length+2)+" cases passed");
