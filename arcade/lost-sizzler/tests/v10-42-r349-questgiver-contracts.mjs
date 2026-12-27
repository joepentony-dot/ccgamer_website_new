import assert from "node:assert/strict";
import fs from "node:fs";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const source=read("game-play.js"),a=source.indexOf("function r349ContractSpec("),b=source.indexOf("function triggerTrader(",a);
assert.ok(a>=0&&b>a);
const browser={};
new Function("window","localStorage",read("config.js")+"\n"+read("progression.js")+"\n"+read("v10-42-r94-enemy-identity.js"))(browser,{getItem(){return null},setItem(){},removeItem(){}});
const PGR=browser.CCGProgression,wearable=read("v10-42-r80-wearable-equipment.js"),
effectSource=wearable.slice(wearable.indexOf("  function rarityIndex("),wearable.indexOf("  function escHtml("))+wearable.slice(wearable.indexOf("  function gearTierFor("),wearable.indexOf("  function r345GearIcon("));
browser.CCGLostSizzlerV142R80WearableEquipment={effectValues:new Function("PGR",effectSource+"return effectValues")(PGR)};
const api=new Function("PGR","window",source.slice(a,b)+`
let run,host,world,p,target,mode="playing",fireBuffer1=1,fireBuffer2=1,time=1;
let failEffects=false;
const effect=name=>{if(failEffects)throw Error("synthetic "+name+" failure")};
const W={roomAt:()=>0},md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),showToast=()=>{},updateQuests=()=>effect("quests"),sync=()=>effect("sync"),S={sfx(){effect("sound")}},r492NotifyQuestComplete=()=>effect("banner"),input={clear(){}},focusGameplayKeyboard=()=>{},performance={now:()=>time};
const document={activeElement:null,body:{append(){}},createElement(tag){return {tag,children:[],style:{},append(el){this.children.push(el)},setAttribute(){},focus(){document.activeElement=this},click(){this.onclick?.()},remove(){this.removed=true}}}};
const UI={shop:{parentElement:document.body}};
function reset(floor,roomOnly=false){
 run={floor,stats:{kills:10,chests:4,champions:1,shrines:0,generators:0,secrets:0,rooms:0},gold:0};
 const npc={id:"entrance",x:5,y:5};
 world={startRoomId:0,rooms:Array.from({length:8},(_,id)=>({id}))};
 host={revision:0,r349Questgiver:npc,enteredRoomIds:[0],...(roomOnly?{}:{
  sigilRoomId:2,enemies:[{id:"sigil-a",alive:true,sigilDefender:true},{id:"sigil-b",alive:true,sigilDefender:true},{id:"champion",alive:true,champion:true,championName:"Grave Baron"},{id:"ordinary",alive:true}],
  arenas:[{id:"arena",cleared:false}],timedRooms:[{id:"timed",cleared:false}],memoryPuzzle:{id:"memory",solved:false},sequenceTorchPuzzle:{id:"torches",solved:false},weightBridge:{id:"bridge",thiefDefeated:false},rescue:{id:"rescue",rescued:false},generators:[{id:"generator",alive:true}],shrines:[{id:"shrine",active:true}],doors:[{id:"secret",type:"secret",hidden:true,locked:true}]
 })};
 p={x:5,y:4,inventory:[],inventorySlots:5,inventoryCapacityVersion:2};
 target={npc,kind:"quest"};mode="playing";r418Dialogue=null;r418DialogueReopen=null;failEffects=false;
}
function complete(stat){
 if(stat==="wardens"){host.enemies.filter(e=>e.sigilDefender).forEach(e=>e.alive=false);host.sigilResolved=true}
 if(stat==="memory")host.memoryPuzzle.solved=true;
 if(stat==="torches")host.sequenceTorchPuzzle.solved=true;
 if(stat==="bridge")host.weightBridge.thiefDefeated=true;
 if(stat==="rescue")host.rescue.rescued=true;
}
return {reset,faults:v=>{failEffects=v},plan:()=>r418ContractPlan(p,target),commit:q=>r418CommitContract(p,target,q),interact:()=>r349QuestgiverInteraction(p),dialog:()=>r418Dialogue,focus:()=>document.activeElement,mode:()=>mode,get:()=>run,host:()=>host,p:()=>p,restore:r=>run=r,tick:()=>time+=500,complete,progress:q=>r349ContractProgress(run,q,host),record:id=>r351RecordContractRoom(run,id),key:code=>r418DialogueKey({code,stopImmediatePropagation(){},preventDefault(){}})};
`)(PGR,browser);
const expected=["wardens","memory","wardens","torches","bridge","rescue","memory"];
for(let floor=2;floor<=15;floor++){
 api.reset(floor);const player=api.p(),targetStat=expected[(floor-2)%expected.length];
 player.x=0;assert.equal(api.interact(),false);assert.equal(api.get().r349Contracts,undefined);
 player.x=5;assert.equal(api.interact(),true);assert.equal(api.mode(),"questdialogue");assert.equal(api.focus().textContent,"DECLINE");
 assert.equal(api.get().r349Contracts,undefined,"Opening dialogue is not acceptance");
 api.key("Escape");assert.equal(api.mode(),"playing");assert.equal(api.get().r349Contracts,undefined);
 api.tick();assert.equal(api.interact(),true);api.key("ArrowLeft");assert.equal(api.focus().textContent,"ACCEPT QUEST");api.key("Enter");
 let q=api.get().r349Contracts[floor];assert.equal(q.stat,targetStat);assert.ok(q.reward&&q.encounterTargets.length>0);
 assert.equal(api.progress(q),0);assert.equal(q.claimed,false);assert.equal(api.get().gold,0);
 api.get().stats[q.stat]=999;assert.equal(api.progress(q),0,"Unrelated counters cannot complete a targeted quest");
 assert.equal(api.commit(api.plan()),false);
 api.complete(targetStat);assert.equal(api.progress(q),q.goal);assert.equal(api.plan().action,"claim");
 player.x=0;assert.equal(api.plan(),null);player.x=5;
 const saved=JSON.parse(JSON.stringify(api.get())),beforeReload=api.plan();api.restore(saved);
 assert.equal(api.commit(beforeReload),false,"Stale pre-load confirmation cannot claim");
 q=saved.r349Contracts[floor];player.inventory=Array.from({length:5},(_,n)=>({kind:"wearable",slot:"head",name:"Existing "+n,qty:1}));
 assert.equal(api.commit(api.plan()),false);assert.equal(saved.gold,0);assert.equal(q.claimed,false);
 player.inventory=[];api.tick();assert.equal(api.interact(),true);assert.equal(api.focus().textContent,"RETURN TO GAME");
 api.key("ArrowLeft");assert.equal(api.focus().textContent,"CLAIM REWARD");api.key("Enter");
 assert.equal(saved.gold,q.gold);assert.ok(q.claimed);assert.equal(player.inventory[0].name,q.reward.name);
 assert.equal(api.plan().action,"done");assert.equal(api.commit(api.plan()),false);assert.equal(saved.gold,q.gold);
 api.restore(JSON.parse(JSON.stringify(saved)));assert.equal(api.commit(api.plan()),false);assert.equal(api.get().gold,q.gold);
}
// Earn actual newly-explored-room targets, not arbitrary global exploration counts.
api.reset(3,true);const roomOffer=api.plan();assert.equal(roomOffer.quest.stat,"rooms");assert.equal(api.commit(roomOffer),true);
const q=api.get().r349Contracts[3];assert.ok(q.roomTargets.length>=q.goal);assert.equal(api.record(0),false);assert.equal(api.record(99),false);
for(const id of q.roomTargets.slice(0,q.goal-1))assert.equal(api.record(id),true);
assert.equal(api.record(q.roomTargets[0]),false);api.get().stats.rooms=999;assert.equal(api.progress(q),q.goal-1);
assert.equal(api.record(q.roomTargets[q.goal-1]),true);assert.equal(api.progress(q),q.goal);
assert.equal(api.commit(api.plan()),true);assert.equal(api.get().gold,q.gold);
for(const flag of ["daily","specialMode","tutorial","tutorialSandbox"]){api.reset(2);api.get()[flag]=true;assert.equal(api.interact(),false);assert.equal(api.get().r349Contracts,undefined);}
assert.match(source,/r413InstructorInteraction\(p\);r418RecordQuestDeparture\(p\)/);
assert.match(source,/if\(target.kind==="quest"\|\|target.kind==="resident"\)return r418OpenDialogue\(p,target\)/);
// Actual dialogue keyboard/close owner: even a failed post-commit UI
// cannot leave a paid reward modal active or allow duplicate gear/Gold.
api.reset(2);assert.equal(api.interact(),true);api.key("ArrowLeft");api.faults(true);api.key("Enter");
const accepted=api.get().r349Contracts[2];assert.ok(accepted);assert.equal(api.mode(),"playing");assert.equal(api.dialog(),null);
api.faults(false);api.complete(accepted.stat);api.tick();assert.equal(api.interact(),true);api.key("ArrowLeft");
assert.equal(api.focus().textContent,"CLAIM REWARD");api.faults(true);api.key("Enter");
assert.equal(api.mode(),"playing");assert.equal(api.dialog(),null);assert.equal(accepted.claimed,true);
assert.equal(api.p().inventory.length,1);assert.equal(api.get().gold,accepted.gold);
api.faults(false);assert.equal(api.commit(api.plan()),false);assert.equal(api.p().inventory.length,1);assert.equal(api.get().gold,accepted.gold);
console.log("R349 floor 2–15 explicit quest acceptance, target-bound progress, inventory-safe rewards, saved ledger and room exploration PASS");
