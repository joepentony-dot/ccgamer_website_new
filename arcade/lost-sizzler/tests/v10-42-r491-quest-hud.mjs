import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../js/game-core.js',import.meta.url),'utf8');
const start=source.indexOf('function r492ContractHudRows('),end=source.indexOf('function updateQuests(){',start);
assert.ok(start>=0&&end>start);
const rows=new Function('r349ContractProgress',source.slice(source.indexOf('function r492ContractScope('),source.indexOf('function r492CurrentContracts('))+source.slice(source.indexOf('function r492QuestGiverPresent('),source.indexOf('function r492FloorDepartureNotice('))+source.slice(start,end)+';return r492ContractHudRows')((run,q,host)=>q.claimed?q.goal:q.progress||0);
const quest=(extra={})=>({title:'Foundry',name:'Bram',task:'Break generator',goal:1,...extra});
const giver={id:'a',active:true};
const host={r349Questgiver:giver,r414Residents:[{id:'b',active:true,contractKey:'5:b'}]};
const run={floor:5,r382ContractHistory:{5:[quest({claimed:true})],4:[quest({title:'Old floor',claimed:true})]},r492WithdrawnContracts:{5:[quest({title:'Withdrawn',r492Withdrawn:true})]}};
const check=(r,h=host)=>rows(r,h);
const before=JSON.stringify(run);
assert.deepEqual(check(run).map(x=>x.label),['Foundry — Reward collected']);
assert.equal(JSON.stringify(run),before);
assert.equal(check({...run,r349Contracts:{5:quest({title:'Replacement',progress:1,r492Giver:{id:'a'}})}})[1].label,'Replacement — Return to Bram');
assert.match(check({...run,r349Contracts:{5:quest({progress:1,r492Giver:{id:'a'}})}},{...host,r349Questgiver:{id:'other'}})[1].label,/Questgiver unavailable/);
assert.match(check({...run,r349Contracts:{5:quest({progress:1})}},{...host,r349Questgiver:null})[1].label,/Questgiver unavailable/);
const r={...run,r383ResidentContracts:{'5:b':quest({npcId:'b',progress:1}),'5:c':quest({npcId:'c',title:'Missing'}),'4:b':quest({npcId:'b',title:'Previous'})}};
assert.deepEqual(check(r).map(x=>x.label),['Foundry — Reward collected','Foundry — Return to Bram in the Sanctuary','Missing — Questgiver unavailable · See quest journal']);
assert.match(check({...r,r383ResidentContracts:{'5:b':quest({npcId:'other',progress:1})}})[1].label,/Questgiver unavailable/);
assert.match(check({...r,r383ResidentContracts:{'5:b':quest({npcId:'b',claimed:true})}},{...host,r414Residents:[]})[1].label,/Reward collected/);
assert.match(check({floor:5,r349Contracts:{5:quest({claimed:true})}})[0].label,/Return later/);
assert.doesNotMatch(check({floor:1,tutorialSandbox:true,trainingChamber:"quest-basics",r349Contracts:{1:quest({stat:"shrines",claimed:true})}})[0].label,/Return later/);
for(const flags of [{daily:true},{specialMode:"horde-survivor"},{tutorial:true},{tutorialSandbox:true,trainingChamber:"combat-basics"},{tutorialSandbox:true}]){
  const disabled={floor:5,...flags};for(const key of ["r349Contracts","r383ResidentContracts","r382ContractHistory","r492WithdrawnContracts"])Object.defineProperty(disabled,key,{get(){throw Error("disabled HUD read "+key)}});
  assert.deepEqual(check(disabled),[]);
}
const lesson={floor:1,tutorialSandbox:true,trainingChamber:"quest-basics",r349Contracts:{1:quest({stat:"shrines",claimed:true})}};
for(const key of ["r383ResidentContracts","r382ContractHistory","r492WithdrawnContracts"])Object.defineProperty(lesson,key,{get(){throw Error("practice HUD read "+key)}});
assert.deepEqual(check(lesson).map(x=>x.label),["Foundry — Reward collected"]);
assert.match(check({...run,r349Contracts:{5:quest({claimed:true})}})[1].label,/Reward collected$/);
assert.match(source,/q\.push\(\.\.\.r492ContractHudRows\(run,host\)\)/);
console.log('R491 compact quest HUD: collected history, replacement, exact NPC ownership, missing questgiver, floor isolation and tutorial guards PASS');

// Exercise the actual render-owner cue with the canonical progress and
// authored-shrine predicates. No render-time catalogue or flood fill.
const render=fs.readFileSync(new URL('../js/game-render.js',import.meta.url),'utf8');
const play=fs.readFileSync(new URL('../js/game-play.js',import.meta.url),'utf8');
const section=(s,a,b)=>{const i=s.indexOf('function '+a+'('),j=s.indexOf('function '+b+'(',i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
const cueSource=section(render,'r492QuestNpcCue','drawSpecialObjects');
assert.doesNotMatch(cueSource,/r418ContractPlan|r350ContractOffer|r492ReachableRooms|r492JournalContracts/);
const cue=new Function('window',section(play,'r349ContractSpec','r351RecordContractRoom')+cueSource+'return r492QuestNpcCue')({});
const main={id:'actual',active:true},a={id:'resident-a',active:true,contractKey:'5:a'},b={id:'resident-b',active:true,contractKey:'5:a'};
const h={r349Questgiver:main,r414Residents:[a,b],generators:[{id:'gen',alive:true}]};
const r0={floor:5,stats:{},r349Contracts:{},r383ResidentContracts:{}};
const contract={stat:'generators',goal:1,encounterTargets:['gen'],r492Giver:{id:'actual'}};
assert.equal(cue(r0,h,main,'quest'),'i','unknown campaign offer is a neutral conversation cue, not a claim of eligibility');
assert.equal(cue(r0,h,a,'resident'),'i');
assert.equal(cue({...r0,r349Contracts:{5:contract}},h,main,'quest'),'…');
const ready={...contract,r492Completed:true};
assert.equal(cue({...r0,r349Contracts:{5:ready}},h,main,'quest'),'?');
const wrong={...main,id:'replacement'};
assert.equal(cue({...r0,r349Contracts:{5:ready}},{...h,r349Questgiver:wrong},wrong,'quest'),null,'replacement never advertises original reward');
assert.equal(cue({...r0,r349Contracts:{5:ready}},{...h,r349Questgiver:{...main,active:false}},{...main,active:false},'quest'),null);
const residentContract={...ready,npcId:a.id,r492Giver:{id:a.id}};
const rr={...r0,r383ResidentContracts:{'5:a':residentContract}};
assert.equal(cue(rr,h,a,'resident'),'?');assert.equal(cue(rr,h,b,'resident'),null,'another resident sharing a legacy slot cannot claim ownership');
assert.equal(cue({...rr,r383ResidentContracts:{'5:a':{...residentContract,claimed:true}}},h,a,'resident'),null);
const claimedQuest={...ready,claimed:true};
assert.equal(cue({...r0,r349Contracts:{5:claimedQuest}},h,main,'quest'),null,'do not promise follow-up before departure');
assert.equal(cue({...r0,r349Contracts:{5:{...claimedQuest,r382Departed:true}}},h,main,'quest'),'i','after departure, prompt conversation without promising another quest');
assert.equal(cue({...r0,r349Contracts:{5:{...claimedQuest,r382Departed:true}},r382ContractHistory:{5:[claimedQuest]}},h,main,'quest'),null);
for(const flag of ['daily','specialMode','tutorial'])assert.equal(cue({...r0,[flag]:true},h,main,'quest'),null,flag);
assert.equal(cue({...r0,floor:1},h,main,'quest'),null);
const training={floor:1,tutorialSandbox:true,trainingChamber:'quest-basics',stats:{shrines:0}};
const th={r349Questgiver:main,trainingFixture:{id:'quest-basics',npcId:main.id,shrineId:'shrine'},shrines:[{id:'shrine',active:true}]};
assert.equal(cue(training,th,main,'quest'),'!');
assert.equal(cue(training,{...th,shrines:[]},main,'quest'),'i');
assert.equal(cue(training,{...th,trainingFixture:{...th.trainingFixture,npcId:'wrong'}},main,'quest'),null);
assert.equal(cue(training,{...th,r414Residents:[a]},a,'resident'),null);
assert.equal(cue({...training,r349Contracts:{1:{...contract,r492Completed:true}}},th,main,'quest'),null,"stale unrelated practice contract must not advertise a claim");
const practice={stat:'shrines',goal:1,r492PracticeShrineId:'shrine',r492PracticeActivated:true,r492Giver:{id:'actual'}};
assert.equal(cue({...training,r349Contracts:{1:practice}},{...th,shrines:[]},main,'quest'),'?','earned practice reward survives target disappearance');
const worldBefore=JSON.stringify([rr,h]);
for(let i=0;i<1000;i++)cue(rr,h,a,'resident');
assert.equal(JSON.stringify([rr,h]),worldBefore,'renderer is read-only');
assert.match(render,/questNpc&&questNpc\.active!==false/);
assert.match(render,/md\(questNpc,focus\)<=2\)\{const cue=r492QuestNpcCue\(run,host,questNpc,"quest"\);if\(cue\)r416NpcMarker/);
assert.match(render,/md\(resident,focus\)<=2\)\{const cue=r492QuestNpcCue\(run,host,resident,"resident"\);if\(cue\)r416NpcMarker/);
console.log('R491 world NPC cues: exact giver ownership, neutral dialogue, legitimate practice/reward, departed follow-up and render-cost guard PASS');


// Use actual authored quest progress, not a stub: the compact HUD must
// agree with the lesson's recovery instruction without a topology scan.
const practiceHud=new Function(section(source,'r492ContractScope','r492CurrentContracts')+section(source,'r492QuestGiverPresent','r492KnownQuestGiverRoom')+section(play,'r492PracticeShrine','r492ContractGuidance')+section(source,'r492ContractHudRows','r492RenderQuestHud')+'return r492ContractHudRows')();
const hudPracticeQuest={title:'Forgotten Blessings',name:'Sister Rowan',task:'Activate the shrine',stat:'shrines',goal:1,baseline:0,r492PracticeShrineId:'shrine',r492PracticeActivated:false,r492Giver:{id:'rowan'}};
const hudPracticeRun={floor:1,tutorialSandbox:true,trainingChamber:'quest-basics',stats:{shrines:0},r349Contracts:{1:hudPracticeQuest}};
const hudPracticeHost={r349Questgiver:{id:'rowan',active:true},trainingFixture:{id:'quest-basics',npcId:'rowan',shrineId:'shrine'},shrines:[]};
const hudLabel=(r,h)=>practiceHud(r,h)[0].label;
for(const shrines of [[],[{id:'wrong',active:true}],[{id:'shrine',active:false}],[{id:'shrine',active:true},{id:'shrine',active:true}]]){
  assert.match(hudLabel(hudPracticeRun,{...hudPracticeHost,shrines}),/Restart this lesson/);
}
assert.match(hudLabel(hudPracticeRun,{...hudPracticeHost,shrines:[{id:'shrine',active:true}]}),/Activate the shrine/);
assert.match(hudLabel({...hudPracticeRun,r349Contracts:{1:{...hudPracticeQuest,r492PracticeActivated:true}}},hudPracticeHost),/Return to Sister Rowan/);
assert.match(hudLabel({...hudPracticeRun,r349Contracts:{1:{...hudPracticeQuest,claimed:true}}},hudPracticeHost),/Reward collected/);
assert.match(hudLabel(hudPracticeRun,{...hudPracticeHost,r349Questgiver:{id:'replacement',active:true}}),/Questgiver unavailable/);
assert.match(hudLabel({...hudPracticeRun,tutorialSandbox:false},hudPracticeHost),/Activate the shrine/);
const hudBefore=JSON.stringify([hudPracticeRun,hudPracticeHost]);practiceHud(hudPracticeRun,hudPracticeHost);assert.equal(JSON.stringify([hudPracticeRun,hudPracticeHost]),hudBefore);
assert.doesNotMatch(section(source,'r492ContractHudRows','r492RenderQuestHud'),/r492ReachableRooms|r492ContractUnavailable/);
console.log('R491 authored quest compact HUD: missing, wrong, inactive and ambiguous shrine recovery; earned and paid progress; original giver; campaign isolation PASS');
