import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const play=read("game-play.js"),core=read("game-core.js"),map=read("v10-41-solo-full-map.js");
const section=(source,a,b)=>{const i=source.indexOf("function "+a+"("),j=source.indexOf("function "+b+"(",i+1);assert.ok(i>=0&&j>i,a);return source.slice(i,j)};
const markers=new Function("window",section(play,"r349ContractSpec","r351RecordContractRoom")+section(core,"r492JournalContracts","r492NotifyQuestComplete")+section(core,"r492QuestGiverPresent","r492FloorDepartureNotice")+"return r492QuestMapMarkers")({});
const world={rooms:[{id:0,x:0,y:0,w:6,h:6},{id:1,x:8,y:0,w:6,h:6},{id:2,x:16,y:0,w:6,h:6}],start:{x:1,y:1},startRoomId:0,map:Array.from({length:8},()=>Array(24).fill(0))};
const primary={id:"main",x:2,y:2,active:true},resident={id:"r",contractKey:"5:r",x:11,y:3,active:true};
const generator=(id,x,y,roomId,alive=true)=>({id,x,y,roomId,alive});
const host={r349Questgiver:primary,r414Residents:[resident],enteredRoomIds:[0,1],generators:[generator("near",4,4,0),generator("known",12,4,1),generator("unknown",19,4,2),generator("done",5,5,0,false)],doors:[{id:"secret",roomId:0,type:"secret",hidden:true,locked:true,x:3,y:2}]};
const active={stat:"generators",goal:4,encounterTargets:["near","known","unknown","done"],r492Giver:{id:"main"}};
const reward={stat:"shrines",goal:1,r492Completed:true,npcId:"r",r492Giver:{id:"r"}};
const run={floor:5,stats:{},r349Contracts:{5:active},r383ResidentContracts:{"5:r":reward},r492WithdrawnContracts:{5:[{...active,r492Withdrawn:true}]}};
const explored=new Set(["2,2","4,4","11,3","19,4","5,5","3,2"]);
const before=JSON.stringify({run,host,world});
assert.deepEqual(markers(run,host,world,explored),[{x:4,y:4,kind:"target"},{x:11,y:3,kind:"reward"}],"reward marker wins over approximate target at same cell; unexplored room remains hidden");
assert.equal(JSON.stringify({run,host,world}),before,"map cue generation is read-only");
const noReward={...run,r383ResidentContracts:{}};
// A finishable legacy quest can have more saved targets than its goal:
 // do not mark inaccessible alternatives, even if previously explored.
const dividedWorld={...world,map:world.map.map(row=>row.map((v,x)=>x===7?1:v))};
const alternatives={...noReward,r349Contracts:{5:{...active,goal:1,encounterTargets:["near","known"]}}};
assert.deepEqual(markers(alternatives,host,dividedWorld,new Set(["4,4","12,4"])),[{x:4,y:4,kind:"target"}],"only reachable alternatives receive map markers");
assert.deepEqual(markers(noReward,host,world,explored),[{x:4,y:4,kind:"target"},{x:11,y:3,kind:"target-room"}],"approximate marker uses actually explored room anchor");
assert.deepEqual(markers(noReward,host,world,new Set(["4,4","19,4"])),[{x:4,y:4,kind:"target"}],"no marker on unexplored anchor or unvisited room even if tile revealed");
// A discovered room's centre can be unrevealed or blocked. Use a known,
// physically connected traversable cell near the centre, not a hidden pin.
assert.deepEqual(markers(noReward,host,world,new Set(["4,4","10,2","13,4","19,4"])),[{x:4,y:4,kind:"target"},{x:10,y:2,kind:"target-room"}],"known room remains marked even with centre unrevealed");
const blockedCentre={...world,map:world.map.map(row=>[...row])};blockedCentre.map[3][11]=1;
assert.deepEqual(markers(noReward,host,blockedCentre,new Set(["4,4","11,3","10,3"])),[{x:4,y:4,kind:"target"},{x:10,y:3,kind:"target-room"}],"solid room centre never gets an approximate target pin");
const isolatedCell={...world,map:world.map.map(row=>[...row])};
for(const [x,y] of [[9,2],[11,2],[10,1],[10,3]])isolatedCell.map[y][x]=1;
assert.deepEqual(markers(noReward,host,isolatedCell,new Set(["4,4","10,2","13,4"])),[{x:4,y:4,kind:"target"},{x:13,y:4,kind:"target-room"}],"previously seen but disconnected floor cell is not a valid fallback");
assert.deepEqual(markers(noReward,host,world,new Set(["4,4","10,3","12,3"])),[{x:4,y:4,kind:"target"},{x:10,y:3,kind:"target-room"}],"equally near explored floor cells have deterministic row-major tie break");
assert.deepEqual(markers(noReward,{...host,enteredRoomIds:[0]},world,new Set(["4,4","10,3","13,4"])),[{x:4,y:4,kind:"target"}],"fallback never discloses a room not actually entered");
const multiHost={...host,generators:[...host.generators,generator("another",13,5,1)]};
const multiRun={...noReward,r349Contracts:{5:{...active,goal:5,encounterTargets:[...active.encounterTargets,"another"]}}};
assert.deepEqual(markers(multiRun,multiHost,world,new Set(["4,4","10,3"])),[{x:4,y:4,kind:"target"},{x:10,y:3,kind:"target-room"}],"multiple objectives share one honest room marker");
assert.deepEqual(markers({...noReward,r349Contracts:{5:{...active,encounterTargets:["missing"],goal:1}}},host,world,explored),[],"unavailable contract has no misleading target markers");
assert.deepEqual(markers({...run,r349Contracts:{5:{...active,stat:"secrets",goal:1,encounterTargets:["secret"]}},r383ResidentContracts:{}},host,world,explored),[],"secret passages never get target pins");
assert.deepEqual(markers({...run,r349Contracts:{5:{...active,stat:"rooms",goal:1,roomTargets:[2]}},r383ResidentContracts:{}},host,world,explored),[],"survey destinations never get target pins");
assert.deepEqual(markers({...run,r349Contracts:{5:{...active,r492Completed:true}},r383ResidentContracts:{}},host,world,explored),[{x:2,y:2,kind:"reward"}],"completed quest points to live original giver");
assert.deepEqual(markers({...run,r349Contracts:{5:{...active,r492Completed:true}},r383ResidentContracts:{}},{...host,r349Questgiver:{...primary,id:"substitute"}},world,explored),[],"mismatched giver cannot get reward cue");
assert.deepEqual(markers({...run,r349Contracts:{5:{...active,r492Completed:true}},r383ResidentContracts:{}},host,world,new Set(["4,4"])),[],"unexplored giver tile never revealed");
for(const flag of ["daily","specialMode","tutorial"])assert.deepEqual(markers({...run,[flag]:true},host,world,explored),[],flag);
assert.deepEqual(markers({...run,floor:6},host,world,explored),[],"no previous-floor cues");
assert.match(map,/questMarkers:\[\]/);assert.doesNotMatch(section(map,"drawMap","startTimer"),/r492QuestMapMarkers/,"no expensive marker recomputation every redraw");
assert.match(section(map,"openMap","closeMap"),/r492QuestMapMarkers\(run,host,world,exploredSet\(\),/);
assert.match(section(map,"openMap","closeMap"),/r418ContractPlan\(p1,target,\{journal:true,reachable\}\)/);
assert.match(section(map,"updateQuestLegend","openMap"),/node.hidden=!counts/);
assert.match(section(map,"updateQuestLegend","openMap"),/setAttribute\("aria-label"/);
const legendState={questMarkers:[]},legendNodes=["target","reward","offer"].map(kind=>({dataset:{questMapKind:kind},hidden:false}));
let aria="";
const panel={querySelectorAll:()=>legendNodes,querySelector:()=>({setAttribute(key,value){assert.equal(key,"aria-label");aria=value}})};
const updateLegend=new Function("state",section(map,"updateQuestLegend","openMap")+"return updateQuestLegend")(legendState);
updateLegend(panel);assert.deepEqual(legendNodes.map(n=>n.hidden),[true,true,true]);assert.equal(aria,"Full explored dungeon map");
legendState.questMarkers=[{kind:"target"},{kind:"target-room"},{kind:"offer"}];updateLegend(panel);
assert.deepEqual(legendNodes.map(n=>n.hidden),[false,true,false]);assert.match(aria,/2 known quest target or room markers/);assert.match(aria,/1 available questgiver marker/);assert.doesNotMatch(aria,/reward marker/);
legendState.questMarkers=[];updateLegend(panel);assert.deepEqual(legendNodes.map(n=>n.hidden),[true,true,true]);
const css=fs.readFileSync(new URL("../css/v10-41-solo-full-map.css",import.meta.url),"utf8");assert.match(css,/\[data-quest-map-kind\]\[hidden\]\{display:none\}/);
const offerRun={floor:5,stats:{}},unknownNpc={id:"unknown",x:19,y:4,active:true,contractKey:"5:unknown"},unexploredNpc={id:"unseen",x:12,y:2,active:true,contractKey:"5:unseen"},previewHost={...host,r414Residents:[resident,unknownNpc,unexploredNpc]};
let previews=[];
const preview=(target,reachable)=>{previews.push([target.npc.id,reachable]);return {action:"accept"}};
assert.deepEqual(markers(offerRun,previewHost,world,explored,preview),[{x:2,y:2,kind:"offer"},{x:11,y:3,kind:"offer"}]);
assert.deepEqual(previews.map(x=>x[0]),["main","r"],"only explored tiles in entered rooms get offer previews");
assert.equal(previews[0][1],previews[1][1],"one topology snapshot shared by visible givers");
assert.deepEqual(markers(offerRun,previewHost,world,explored,()=>({action:"none"})),[]);
assert.deepEqual(markers(offerRun,previewHost,world,explored,({npc})=>{if(npc.id==="main")throw Error("fixture");return {action:"accept"}}),[{x:11,y:3,kind:"offer"}],"one faulty preview cannot suppress other available cues");
assert.deepEqual(markers(run,host,world,explored,()=>({action:"accept"})),[{x:4,y:4,kind:"target"},{x:11,y:3,kind:"reward"},{x:2,y:2,kind:"offer"}],"existing reward or target wins over offer at a shared tile");
assert.deepEqual(markers({...offerRun,daily:true},previewHost,world,explored,()=>{throw Error("daily preview")}),[]);
assert.match(section(map,"closeMap","onKey"),/state\.questMarkers=\[\]/);
assert.ok(map.indexOf('for(const marker of state.questMarkers)')<map.indexOf('drawMarker(context,p1,"#6cecff","player","YOU")'),"player YOU marker remains topmost");

// Journal directory and map share the same explored tile + entered room
// rule, without leaking hidden NPC names, rooms or speculative offers.
let directoryPreviews=[],scans=0;
const directory=new Function("window","W","p1","r418ContractPlan","r492ReachableRooms",section(play,"r349ContractSpec","r382ContractCatalogue")+section(core,"r492ContractScope","r492CurrentContracts")+section(core,"r492QuestGivers","r492JournalEntryState")+section(core,"r492KnownQuestGiverRoom","r492QuestMapMarkers")+"return r492QuestGivers")({}, {roomAt:()=>-1}, {},(p,{npc},opts)=>{directoryPreviews.push([npc.id,opts.reachable]);if(npc.id==="broken")throw Error("fixture");return {action:"accept"}},()=>{scans++;return new Set([0,1])});
const dirHost={...previewHost,r349Questgiver:{...primary,roomId:99},r414Residents:[resident,unknownNpc,unexploredNpc,{...resident,id:"broken"},{...resident,id:"inactive",active:false}]};
const rows=directory(offerRun,dirHost,world,{exploredCells:explored});
assert.deepEqual(rows.map(r=>r.id),["main","r","broken"]);
assert.equal(rows[0].roomId,0,"actual room wins over stale nominal NPC ID");
assert.equal(rows[2].previewFailed,true,"one malformed preview cannot suppress the remaining directory");
assert.deepEqual(directoryPreviews.map(r=>r[0]),["main","r","broken"]);
assert.equal(scans,1);assert.equal(directoryPreviews[0][1],directoryPreviews[1][1]);
directoryPreviews=[];scans=0;
assert.equal(directory(offerRun,dirHost,world,{includePreview:false,exploredCells:explored}).length,3);
assert.deepEqual(directoryPreviews,[]);assert.equal(scans,0);
assert.deepEqual(directory(offerRun,dirHost,world,{exploredCells:new Set()}),[]);
assert.equal(scans,0,"no hidden NPC preview or flood fill");
const lesson={...offerRun,tutorialSandbox:true,trainingChamber:"quest-basics"},lessonHost={...dirHost,trainingFixture:{id:"quest-basics",npcId:"main"}};
assert.deepEqual(directory(lesson,lessonHost,world,{exploredCells:new Set()}).map(r=>r.id),["main"],"training introduces only its authored questgiver");
assert.deepEqual(directory(lesson,{...lessonHost,trainingFixture:{id:"quest-basics",npcId:"wrong"}},world,{exploredCells:explored}),[],"substituted practice giver cannot advertise");
for(const flags of [{daily:true},{specialMode:"horde-survivor"},{tutorial:true},{tutorialSandbox:true,trainingChamber:"combat-basics"}]){
  const disabled={...offerRun,...flags};directoryPreviews=[];scans=0;
  assert.deepEqual(directory(disabled,dirHost,world,{exploredCells:explored}),[]);
  assert.deepEqual(markers(disabled,previewHost,world,explored,()=>{throw Error("disabled preview")}),[]);
  assert.deepEqual(directoryPreviews,[]);assert.equal(scans,0);
}
const lessonOffers=markers(lesson,lessonHost,world,explored,({npc})=>{assert.equal(npc.id,"main");return {action:"accept"}});
assert.deepEqual(lessonOffers,[{x:2,y:2,kind:"offer"}]);
assert.deepEqual(markers({...run,r349Contracts:{5:{...active,r492Completed:true}},r383ResidentContracts:{}},{...host,enteredRoomIds:[]},world,explored),[],"reward cue also requires entered chamber");
assert.match(core,/KNOWN QUESTGIVER/);assert.match(core,/Discovered questgivers/);

console.log("R491 quest map markers: explored tile/room ownership, target/reward precedence, no spoilers, missing owners, floor reset and single-open snapshot PASS");
