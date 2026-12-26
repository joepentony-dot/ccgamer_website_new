import assert from "node:assert/strict";
import fs from "node:fs";
const core=fs.readFileSync(new URL("../js/game-core.js",import.meta.url),"utf8");
const slice=(a,b)=>{const i=core.indexOf("function "+a+"("),j=core.indexOf("function "+b+"(",i+1);assert.ok(i>=0&&j>i,a);return core.slice(i,j)};
const make=new Function(slice("r492JournalContracts","r492NotifyQuestComplete")+slice("r492TrackQuestCompletion","r492QuestGivers")+slice("r492QuestGiverPresent","r492FloorDepartureNotice")+`
let run,host,p1,notifications=[],progressReads=0;
function r349ContractProgress(r,q,h){progressReads++;return q.progress||0}
function r492NotifyQuestComplete(q,available){notifications.push([q.title,available])}
return {set(r,h){run=r;host=h;p1={};notifications=[];progressReads=0},active:r492CurrentContracts,all:r492JournalContracts,track:r492TrackQuestCompletion,notifications:()=>notifications,reads:()=>progressReads};
`)();
const quest=(title,props={})=>({title,goal:1,...props});
const primary=quest("primary",{r492Giver:{id:"main"},progress:1}),resident=quest("resident",{npcId:"resident",progress:1}),missing=quest("missing",{npcId:"missing",progress:1}),claimed=quest("claimed",{claimed:true}),withdrawn=quest("withdrawn",{r492Withdrawn:true});
const run={floor:5,r349Contracts:{5:primary},r383ResidentContracts:{"5:r":resident,"5:missing":missing,"5:claimed":claimed,"5:withdrawn":withdrawn}};
for(const key of ["r382ContractHistory","r492WithdrawnContracts"])Object.defineProperty(run,key,{get(){throw Error("hot path read journal history "+key)}});
Object.defineProperty(run.r349Contracts,"4",{enumerable:true,get(){throw Error("hot path read older primary")}});
Object.defineProperty(run.r383ResidentContracts,"4:r",{enumerable:true,get(){throw Error("hot path read older resident")}});
const host={revision:3,r349Questgiver:{id:"main",active:true},r414Residents:[{id:"resident",active:true,contractKey:"5:r"}]};
make.set(run,host);
assert.deepEqual(make.active(run).map(r=>r.quest.title),["primary","resident","missing"]);
make.track();assert.equal(make.reads(),3);assert.equal(host.revision,6);
assert.deepEqual(make.notifications(),[["primary",true],["resident",true],["missing",false]]);
assert.equal(primary.r492Completed,true);assert.equal(missing.r492Completed,true);assert.equal(claimed.r492Completed,undefined);assert.equal(withdrawn.r492Completed,undefined);
make.track();assert.equal(make.reads(),3);assert.equal(host.revision,6);assert.equal(make.notifications().length,3);
assert.deepEqual(make.active({floor:6,r349Contracts:{5:primary},r383ResidentContracts:{"5:r":resident}}),[]);
assert.deepEqual(make.active({floor:0}),[]);
// Non-contract modes must not even read stale campaign ledgers.
for(const flags of [{daily:true},{specialMode:"horde-survivor"},{tutorial:true},{tutorialSandbox:true,trainingChamber:"combat-basics"},{tutorialSandbox:true}]){
  const stale={floor:5,...flags,r349Contracts:{5:quest("stale",{progress:1})},r383ResidentContracts:{"5:r":quest("stale resident",{npcId:"resident",progress:1})}};
  const before=JSON.stringify(stale),h={revision:9,r349Questgiver:{id:"main",active:true}};
  make.set(stale,h);make.track();
  assert.equal(make.reads(),0,"disabled mode never computes campaign progress");assert.equal(h.revision,9);assert.deepEqual(make.notifications(),[]);
  assert.deepEqual(make.active(stale),[]);assert.deepEqual(make.all(stale),[]);
  assert.equal(JSON.stringify(stale),before,"disabled mode preserves ledger untouched");
  for(const key of ["r349Contracts","r383ResidentContracts","r382ContractHistory","r492WithdrawnContracts"])Object.defineProperty(stale,key,{get(){throw Error("disabled mode read "+key)}});
  assert.deepEqual(make.active(stale),[]);assert.deepEqual(make.all(stale),[]);
}
const practice={floor:1,tutorialSandbox:true,trainingChamber:"quest-basics",r349Contracts:{1:quest("authored",{stat:"shrines",progress:1}),4:quest("old campaign",{progress:1})}};
for(const key of ["r383ResidentContracts","r382ContractHistory","r492WithdrawnContracts"])Object.defineProperty(practice,key,{get(){throw Error("practice read "+key)}});
assert.deepEqual(make.active(practice).map(row=>row.quest.title),["authored"]);
assert.deepEqual(make.all(practice).map(row=>row.quest.title),["authored"]);
const realPracticeHost={revision:0,r349Questgiver:{id:"practice",active:true},trainingFixture:{id:"quest-basics",npcId:"practice"}};
make.set(practice,realPracticeHost);make.track();assert.equal(make.reads(),1);assert.equal(practice.r349Contracts[1].r492Completed,true);
assert.deepEqual(make.notifications(),[["authored",true]]);
const oldLesson={...practice,r349Contracts:{1:quest("legacy", {stat:"shrines",progress:1})}};
make.set(oldLesson,{...realPracticeHost,r349Questgiver:{id:"replacement",active:true}});make.track();
assert.deepEqual(make.notifications(),[["legacy",false]],"legacy authored completion cannot direct player to substituted NPC");
assert.equal(oldLesson.r349Contracts[1].r492Completed,true);
assert.deepEqual(make.active({floor:1,tutorialSandbox:true,trainingChamber:"quest-basics",r349Contracts:{1:quest("wrong type",{stat:"generators"})}}),[]);

const history={floor:5,r349Contracts:{4:quest("old"),5:primary},r382ContractHistory:{5:[claimed]},r492WithdrawnContracts:{5:[withdrawn]}};
assert.deepEqual(make.all(history).map(row=>row.quest.title),["primary","claimed","withdrawn","old"]);
const render=slice("r492RenderQuestJournal","r492ContractHudRows");
assert.ok(render.indexOf("if(body.hidden)return;")<render.indexOf("const rows=r492JournalContracts(run)"),"collapsed journal never constructs/sorts full history");
assert.match(render,/count=r492CurrentContracts\(run\)\.length/);
console.log("R491 active quest index: historical ledgers never read on hot path, correct live progress, one-shot notices, missing owner feedback, archived history retained PASS");
