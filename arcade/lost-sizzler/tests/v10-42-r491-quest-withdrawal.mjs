import fs from "node:fs";
import assert from "node:assert/strict";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const play=read("game-play.js"),core=read("game-core.js");
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const api=new Function("window",section(play,"function r349ContractSpec(","function triggerTrader(")+section(core,"function r492JournalContracts(","function r492NotifyQuestComplete(")+section(core,"function r492TrackQuestCompletion(","function r492QuestGivers(")+section(core,"function r492JournalEntryState(","function r492ResetJournalOwner(")+section(core,"function trainingQuestObjective(","function r413TrainingLayout(")+`
let run,host,world,p,p1,target,mode="inventory",changes=0,syncs=0;
function r492NotifyQuestComplete(){throw Error("withdrawn ledger must never emit completion")}
const W={roomAt:()=>0},md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const PGR={inventoryAdd(){throw Error("withdraw must never add gear")}},updateQuests=()=>{changes++},sync=()=>{syncs++},S={sfx(){throw Error("withdraw must not play reward sound")}};
const q=(extra={})=>({title:"Silence the Foundry",name:"BRAM",stat:"generators",goal:1,encounterTargets:["lost"],gold:7,task:"Destroy it",claimed:false,...extra});
function reset(resident=false){
 const npc={id:"giver",x:3,y:3,active:true,contractFloor:6,contractKey:"5:giver"};p=p1={x:3,y:2,inventory:[]};
 world={rooms:[{id:0},{id:1},{id:2}],startRoomId:0,graph:[[{to:1}],[{to:0}],[]]};
 host={revision:0,r349Questgiver:resident?null:npc,r414Residents:resident?[npc]:[],generators:[{id:"lost",roomId:2,alive:true},{id:"valid",roomId:1,alive:true}],shrines:[{id:"shrine",roomId:1,active:true}]};
 run={floor:5,gold:37,stats:{generators:0},...(resident?{r383ResidentContracts:{"5:giver":q({npcId:"giver"})}}:{r349Contracts:{5:q()}})};
 target={npc,kind:resident?"resident":"quest"};changes=syncs=0;
}
return {reset,depart:()=>r418RecordQuestDeparture(p),trainingHud:()=>trainingQuestObjective(run,host,p),orphan:(row,owner=run,hostOwner=host)=>r492WithdrawMissingGiver(row,owner,hostOwner),mode:value=>{mode=value},plan:(options)=>r418ContractPlan(p,target,options),catalogue:floor=>r382ContractCatalogue(floor),withdraw:preview=>r492WithdrawContract(p,target,preview),commit:preview=>r418CommitContract(p,target,preview),run:()=>run,host:()=>host,world:()=>world,p:()=>p,reload:()=>{run=JSON.parse(JSON.stringify(run))},counts:()=>({changes,syncs}),journal:()=>r492JournalContracts(run),state:row=>r492JournalEntryState(run,host,world,row),notice:()=>r492FloorDepartureNotice(run,host,world),track:()=>r492TrackQuestCompletion()};
`)({});
const check=(resident=false)=>{
 api.reset(resident);const before=api.plan();assert.equal(before.action,"unavailable");
 assert.equal(api.withdraw(before),true);assert.equal(api.run().gold,37);assert.equal(api.p().inventory.length,0);
 assert.equal(api.host().revision,1);assert.deepEqual(api.counts(),{changes:1,syncs:1});
 assert.equal(api.withdraw(before),false,"stale withdrawal cannot archive twice");
 const rows=api.journal();assert.equal(rows.length,1);assert.equal(rows[0].kind,resident?"Sanctuary resident":"Questgiver");
 assert.equal(rows[0].quest.r492Withdrawn,true);assert.equal(rows[0].quest.r492Progress,0);
 assert.equal(api.state(rows[0]).status,"withdrawn");assert.equal(api.notice(),"");
 api.host().generators[0].alive=false;api.track();assert.equal(api.state(rows[0]).status,"withdrawn");assert.equal(rows[0].quest.r492Progress,0);assert.equal(api.host().revision,1);
 assert.equal(api.plan().action,"accept");assert.notEqual(api.plan().quest.stat,"generators","same contract stat cannot be reissued");
 api.reload();assert.equal(api.state(api.journal()[0]).status,"withdrawn");assert.notEqual(api.plan().quest.stat,"generators");
 assert.equal(api.commit(api.plan()),true);assert.equal(api.run().gold,37);assert.equal(api.journal().length,2);
};
check();check(true);
api.reset();let old=api.plan();api.host().generators[0].roomId=1;assert.equal(api.plan().action,"progress");assert.equal(api.withdraw(old),false);assert.equal(api.run().r492WithdrawnContracts,undefined);
api.reset();old=api.plan();api.host().generators[0].alive=false;assert.equal(api.plan().action,"claim");assert.equal(api.withdraw(old),false,"earned reward can never be withdrawn");
api.reset();old=api.plan();api.reload();assert.equal(api.withdraw(old),false,"stale presave preview");
api.reset();old=api.plan();api.p().x=99;assert.equal(api.withdraw(old),false,"not adjacent");
api.reset();old=api.plan();api.run().tutorialSandbox=true;assert.equal(api.withdraw(old),false,"training retains authored objective");
api.reset();old=api.plan();api.run().r349Contracts[5].r492Giver={id:"other"};assert.equal(api.plan(),null);assert.equal(api.withdraw(old),false);assert.equal(api.commit(old),false);
api.reset();api.host().generators[0].alive=false;old=api.plan();assert.equal(old.action,"claim");api.run().r349Contracts[5].r492Giver={id:"other"};assert.equal(api.commit(old),false);assert.equal(api.run().gold,37);
api.reset();old=api.plan();api.host().r349Questgiver.active=false;assert.equal(api.plan(),null);assert.equal(api.withdraw(old),false);
api.reset();old=api.plan();api.run().daily=true;assert.equal(api.withdraw(old),false);
api.reset();old=api.plan();assert.equal(api.withdraw({...old,action:"claim"}),false);

api.reset();
const surveyWorld=api.world(),surveyHost=api.host(),surveyRun=api.run();
surveyRun.r349Contracts={};surveyRun.r382ContractHistory={5:api.catalogue(5).filter(q=>q.stat!=="rooms")};
const surveyGoal=api.catalogue(5).find(q=>q.stat==="rooms").goal;
surveyHost.r349Questgiver.roomId=1;
surveyWorld.rooms=Array.from({length:surveyGoal+1},(_,id)=>({id}));
surveyWorld.graph=surveyWorld.rooms.map((_,id)=>surveyWorld.rooms.filter(r=>Math.abs(r.id-id)===1).map(r=>({to:r.id})));
assert.equal(api.plan({journal:true}).action,"none","giver chamber cannot supply the last survey target in remote preview");
assert.equal(api.plan().action,"none","giver chamber cannot supply the last survey target when accepting");
surveyWorld.rooms.push({id:surveyGoal+1});
surveyWorld.graph[surveyGoal].push({to:surveyGoal+1});surveyWorld.graph.push([{to:surveyGoal}]);
const remote=api.plan({journal:true}),adjacent=api.plan();
assert.equal(remote.action,"accept");assert.equal(adjacent.action,"accept");
assert.deepEqual(remote.quest.roomTargets,adjacent.quest.roomTargets);
assert.equal(adjacent.quest.roomTargets.length,surveyGoal);
assert.ok(!adjacent.quest.roomTargets.includes(1),"questgiver room excluded");
assert.equal(api.commit(adjacent),true);assert.equal(api.run().r349Contracts[5].visitedRoomTargets.length,0);
assert.match(play,/Only unexplored, reachable main dungeon rooms selected when accepting this quest count/);

// Missing owner recovery is explicit, exact-ledger and incomplete-only.
for(const resident of [false,true]){
 api.reset(resident);const row=api.journal()[0],owner=api.run(),h=api.host();
 assert.equal(api.orphan(row),false,"present giver must use dialogue");
 if(resident)h.r414Residents=[];else h.r349Questgiver=null;
 assert.equal(api.state(row).status,"giver-missing");
 assert.equal(api.orphan(row,{}),false,"stale run");
 assert.equal(api.orphan(row,owner,{}),false,"stale host");
 api.mode("playing");assert.equal(api.orphan(row),false);api.mode("inventory");
 assert.equal(api.orphan({...row,floor:4}),false,"prior floor");
 assert.equal(api.orphan({...row,quest:{...row.quest}}),false,"stale quest");
 assert.equal(api.orphan(row),true);assert.equal(api.orphan(row),false);
 assert.equal(owner.gold,37);assert.equal(api.p().inventory.length,0);
 assert.equal(api.state(api.journal()[0]).status,"withdrawn");
 assert.deepEqual(api.counts(),{changes:1,syncs:1});
 api.reload();assert.equal(api.state(api.journal()[0]).status,"withdrawn");
}
api.reset();let orphan=api.journal()[0];api.host().r349Questgiver=null;api.host().generators[0].alive=false;
assert.equal(api.orphan(orphan),false,"earned objective never forfeited");
api.reset();orphan=api.journal()[0];api.host().r349Questgiver=null;api.run().tutorialSandbox=true;
assert.equal(api.orphan(orphan),false,"training objective never withdrawn");
assert.match(core,/data-orphan-withdraw/);

assert.match(play,/WITHDRAW QUEST \(NO REWARD\)/);assert.match(core,/q&&!q\.claimed&&!q\.r492Withdrawn/);
// Exact authored practice target must remain available until the lesson is completed.
api.reset();const trainingRun=api.run(),trainingHost=api.host();
trainingRun.tutorialSandbox=true;trainingRun.trainingChamber="quest-basics";trainingRun.stats.shrines=0;
trainingRun.r349Contracts[5]={title:"Forgotten Blessings",name:"SISTER ROWAN",stat:"shrines",goal:1,baseline:0,gold:3,claimed:false};
trainingHost.trainingFixture={id:"quest-basics",npcId:"giver",shrineId:"authored"};
trainingHost.shrines=[{id:"authored",active:true}];
assert.equal(api.plan().action,"progress");
for(const shrines of [[],[{id:"wrong",active:true}],[{id:"authored",active:false}]]){
  trainingHost.shrines=shrines;
  const before=JSON.stringify(trainingRun),preview=api.plan();
  assert.equal(preview.action,"unavailable");
  assert.equal(api.withdraw(preview),false);
  assert.equal(JSON.stringify(trainingRun),before);
}
trainingHost.shrines=[{id:"authored",active:true}];assert.equal(api.plan().action,"progress");
trainingHost.shrines[0].active=false;trainingRun.stats.shrines=1;
assert.equal(api.plan().action,"claim");assert.equal(api.withdraw(api.plan()),false);
assert.equal(trainingRun.gold,37);
// Actual authored shrine activation owns the new exact practice ledger.
api.reset();const practiceRun=api.run(),practiceHost=api.host();
practiceRun.tutorialSandbox=true;practiceRun.trainingChamber="quest-basics";practiceRun.stats.shrines=0;practiceRun.r349Contracts={};
practiceHost.trainingFixture={id:"quest-basics",npcId:"giver",shrineId:"authored"};
practiceHost.shrines=[{id:"authored",active:true,roomId:0}];
// The authored lesson never consults unrelated campaign ledgers on preview/commit.
const forbiddenRead=key=>({get(){throw Error("practice consulted campaign ledger "+key)}});
for(const key of ["r382ContractHistory","r383ResidentContracts","r492WithdrawnContracts"])Object.defineProperty(practiceRun,key,forbiddenRead(key));
Object.defineProperty(practiceRun.r349Contracts,"4",forbiddenRead("other floor primary"));
let practiceOffer=api.plan();assert.equal(practiceOffer.action,"accept");assert.equal(practiceOffer.quest.r492PracticeShrineId,"authored");assert.deepEqual(practiceOffer.quest.encounterTargets,["authored"]);
practiceHost.shrines.push({id:"authored",active:true,roomId:0});assert.equal(api.plan().action,"none");assert.equal(api.commit(practiceOffer),false);
practiceHost.shrines.pop();assert.equal(api.commit(api.plan()),true);
const bound=practiceRun.r349Contracts[5];practiceRun.stats.shrines=4;assert.equal(api.plan().action,"progress","unrelated shrine stats cannot complete authored quest");
practiceHost.shrines[0].active=false;assert.equal(api.plan().action,"unavailable","inactive without real action cannot complete");
assert.equal(api.state(api.journal()[0]).status,"unavailable");assert.match(api.trainingHud(),/Shrine unavailable/);
practiceHost.shrines[0].active=true;assert.match(api.trainingHud(),/Activate the shrine/);
const trigger=new Function("run","host","window","r492PracticeShrine","S","PGR","showToast",section(play,"function triggerShrine(","const trapCycleHits")+"return triggerShrine");
const shrineLookup=new Function(section(play,"function r492PracticeShrine(","function r349ContractProgress(")+"return r492PracticeShrine")();
const player={x:2,y:2,health:6,maxHealth:8,maxMana:40,mana:40,armor:0};
Object.assign(practiceHost.shrines[0],{x:2,y:2});practiceRun.alert=0;
trigger(practiceRun,practiceHost,{},shrineLookup,{sfx(){}},{armourCap:()=>12},()=>{})(player);
assert.equal(bound.r492PracticeActivated,true);assert.equal(api.plan().action,"claim");
practiceHost.shrines=[];assert.equal(api.plan().action,"claim","earned authored objective survives missing shrine after activation");
assert.equal(api.state(api.journal()[0]).status,"ready");assert.match(api.trainingHud(),/Claim Reward/);
assert.equal(practiceRun.gold,37);
// A stale campaign quest in the authored slot must not be accepted or settled.
api.reset();{
 const r=api.run(),h=api.host(),q=r.r349Contracts[5];
 r.tutorialSandbox=true;r.trainingChamber="quest-basics";r.stats.shrines=0;
 h.trainingFixture={id:"quest-basics",npcId:"giver",shrineId:"authored"};
 h.shrines=[{id:"authored",active:true}];h.generators[0].alive=false;
 const before=JSON.stringify(r);assert.equal(api.plan(),null,"unrelated campaign quest cannot be settled in authored lesson");
 assert.match(api.trainingHud(),/restart this lesson/i);assert.equal(JSON.stringify(r),before);
 assert.equal(r.gold,37);assert.equal(q.claimed,false);assert.deepEqual(api.counts(),{changes:0,syncs:0});
}
// Disabled modes may not even read the campaign ledger during departure checks.
for(const flags of [{daily:true},{specialMode:"horde"},{tutorial:true},{tutorialSandbox:true,trainingChamber:"quest-basics"}]){
 api.reset();Object.assign(api.run(),flags);
 Object.defineProperty(api.run(),"r349Contracts",forbiddenRead("departure primary"));
 assert.doesNotThrow(()=>api.depart());assert.equal(api.run().gold,37);
}
// Follow-up eligibility belongs to the original active giver, not a replacement.
for(const [name,runPatch,npcPatch,questPatch,expected] of [
 ["original",{}, {},{},true],
 ["inactive",{}, {active:false},{},false],
 ["substituted",{}, {id:"replacement"},{},false],
 ["unclaimed",{}, {},{claimed:false},false],
 ["legacy unbound",{}, {},{r492Giver:undefined},true],
 ["tutorial sandbox",{tutorialSandbox:true}, {},{},false],
 ["tutorial",{tutorial:true}, {},{},false],
 ["daily",{daily:true}, {},{},false],
 ["special",{specialMode:true}, {},{},false]
]){
 api.reset();const r=api.run(),h=api.host(),npc=h.r349Questgiver,q=r.r349Contracts[5];
 Object.assign(r,runPatch);Object.assign(q,{claimed:true,r492Giver:{id:"giver"}},questPatch);
 h.r349Questgiver={...npc,...npcPatch};api.p().x=9;api.depart();
 assert.equal(Boolean(q.r382Departed),expected,name);
 assert.equal(r.gold,37);assert.equal(api.p().inventory.length,0);assert.deepEqual(api.counts(),{changes:0,syncs:0});
}
api.reset();{
 const r=api.run(),h=api.host(),npc=h.r349Questgiver,q=r.r349Contracts[5];
 Object.assign(q,{claimed:true,r492Giver:{id:"giver"}});
 api.depart();assert.equal(Boolean(q.r382Departed),false,"adjacent after claim is not departure");
 h.r349Questgiver=null;api.p().x=9;api.depart();assert.equal(Boolean(q.r382Departed),false,"missing giver is not departure");
 h.r349Questgiver={...npc,id:"replacement"};api.depart();assert.equal(Boolean(q.r382Departed),false,"replacement cannot unlock next quest");
 h.r349Questgiver=npc;api.p().x=3;assert.equal(api.plan().action,"done","restored original does not offer follow-up prematurely");
 api.p().x=9;api.depart();assert.equal(q.r382Departed,true);
 api.p().x=3;assert.equal(api.plan().followup,true,"real departure unlocks original giver follow-up");
 h.r349Questgiver=null;api.depart();assert.equal(q.r382Departed,true,"earned departure is not erased");
}
console.log("R491 explicit unavailable quest withdrawal: campaign/resident archive, no reward, replacement, reload, stale/recovered/completed/remote/training guards PASS");
