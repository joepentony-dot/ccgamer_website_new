import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const slice=(src,a,b)=>src.slice(src.indexOf("function "+a+"("),src.indexOf("function "+b+"("));
const window={};
for(const file of ["config.js","world.js","progression.js","systems.js"])new Function("window",read(file))(window);
const {CCG_CONFIG:C,CCGWorld:W,CCGProgression:PGR,CCGSystems:SYS}=window;
const core=read("game-core.js"),play=read("game-play.js");
const order=JSON.parse(core.match(/const R491_TRAINING_ORDER=Object\.freeze\((\[[^\n]+\])\);/)[1]);
const actual=new Function("window","C","W","PGR","SYS","R491_TRAINING_ORDER",slice(core,"trainingChamberPlan","r413InstructorInteraction")+";return {r413TrainingLayout,r413InstallInstructor,r504PlanCourseArrival,r504InstallCourseArrival,r504OpenCourseDoorway,r504CourseDoorCrossed,prepareTrainingCombat,prepareTrainingEquipment,prepareTrainingMerchant,prepareTrainingTrap,prepareTrainingRescue,prepareTrainingWarden,prepareTrainingAlchemy,prepareTrainingRecovery,prepareTrainingSanctuary,prepareTrainingExit,prepareTrainingSigil}")(window,C,W,PGR,SYS,order);
const ids={"combat-basics":"prepareTrainingCombat","equipment-basics":"prepareTrainingEquipment","merchant-basics":"prepareTrainingMerchant","trap-basics":"prepareTrainingTrap","rescue-basics":"prepareTrainingRescue","death-stalker":"prepareTrainingWarden","count-loadula":"prepareTrainingWarden","alchemy-basics":"prepareTrainingAlchemy","memory-basics":"prepareTrainingPuzzle","torch-basics":"prepareTrainingPuzzle","bridge-basics":"prepareTrainingBridge","crossbow-basics":"prepareTrainingHazard","boulder-basics":"prepareTrainingHazard","wind-basics":"prepareTrainingWind","quest-basics":"prepareTrainingQuest","secret-basics":"prepareTrainingSecret","recovery-basics":"prepareTrainingRecovery","guardian-basics":"prepareTrainingGuardian","sanctuary-basics":"prepareTrainingSanctuary","exit-basics":"prepareTrainingExit","sigil-basics":"prepareTrainingSigil"};
function layout(id){
 const run={floor:1,tutorialSandbox:true,trainingChamber:id,difficulty:"ARCADE"};
 const {world:w,host:h}=actual.r413TrainingLayout("r504-connected-arrival",run);
 const spawn=(actual[ids[id]]||SYS[ids[id]])(w,h,run);
 assert.ok(spawn,id);assert.ok(actual.r413InstallInstructor(w,h,run,spawn),id);
 return {run,w,h};
}
const transition=new Function("world","host","run","p1","R491_TRAINING_ORDER","r504CourseDoorCrossed","walkable",`
let mode="playing",p2=null,r491Course={index:R491_TRAINING_ORDER.indexOf(run.trainingChamber)},r491CourseRetryIndex=null,events=[];
const window={CCGLostSizzlerOnboardingV120:{state:{choiceAccepted:false}}};
const S={sfx(){}},W={movementDirection:(x,y)=>({x,y}),tunnelDestination:()=>null,generatorAt:()=>null},P={cyan:0,green:0};
const diagonalClear=()=>true,r417NpcAt=()=>null,weightBridgeBlocks=()=>false,tryDoor=()=>true,tryChest=()=>true,r417PlayerWalkable=walkable,r492RecordPrismSurvey=()=>false,updateRoomMessage=()=>{},reveal=()=>{},movementTriggers=()=>events.push("old room"),trailBetween=()=>{},sync=()=>{};
const quitToMenu=()=>{throw Error("success must not quit to menu")};
const beginRun=opts=>{events.push(opts);if(!window.CCGLostSizzlerOnboardingV120.state.choiceAccepted)throw Error("onboarding not guarded");run={tutorialSandbox:true,trainingChamber:opts.trainingChamber};host={};return true};
`+slice(core,"r491CourseOwnsRun","r491SkipCourse").replace(/async\s*$/,"")+slice(core,"r504QueueCourseHandoff","r504CourseExitText")+slice(play,"r504TrainingDashBoundary","spreadDirections")+`
const dir={...host.r504CourseExit.direction},oldHost=host;
movePlayer(p1,dir.x,dir.y,true);
if(!host.r504CourseHandoff)throw Error("movement did not queue");
const point={x:p1.x,y:p1.y};
movePlayer(p1,dir.x,dir.y,true);
if(p1.x!==point.x||p1.y!==point.y)throw Error("extra movement while pending");
const committed=r504CommitCourseHandoff(),duplicate=r504CommitCourseHandoff();
return {events,committed,duplicate,index:r491Course.index,choice:window.CCGLostSizzlerOnboardingV120.state.choiceAccepted,oldPending:Boolean(oldHost.r504CourseHandoff)};
`);
let arrivals=0,crossings=0,owners=0;
for(const id of order)for(const direction of [{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1}]){
 const {run,w,h}=layout(id),oldStart={...w.start},oldMap=JSON.stringify(w.map),oldDoors=h.doors.length;
 const oldFixture=JSON.stringify(h.trainingFixture);
 assert.equal(actual.r504PlanCourseArrival(w,h,{...run,tutorialSandbox:false},direction),null);
 assert.equal(actual.r504PlanCourseArrival(w,h,run,{x:1,y:1}),null);
 const plan=actual.r504PlanCourseArrival(w,h,run,direction);assert.ok(plan,id+JSON.stringify(direction));
 assert.equal(JSON.stringify(w.map),oldMap);
 const installed=actual.r504InstallCourseArrival(w,h,run,direction);assert.deepEqual(installed,plan);
 assert.notDeepEqual(w.start,oldStart);assert.deepEqual(w.start,plan.entry);
 assert.equal(plan.entry.x-plan.door.x,direction.x);assert.equal(plan.entry.y-plan.door.y,direction.y);
 assert.ok(W.playerWalkable(w.map,w.start.x,w.start.y,h));
 assert.ok(W.playerWalkable(w.map,w.start.x+direction.x,w.start.y+direction.y,h));
 assert.equal(w.map[plan.door.y-direction.y][plan.door.x-direction.x],1);
 assert.equal(h.doors.length,oldDoors+1);assert.equal(JSON.stringify(h.trainingFixture),oldFixture);
 let diff=0;const before=JSON.parse(oldMap);
 for(let y=0;y<w.map.length;y++)for(let x=0;x<w.map[y].length;x++)if(w.map[y][x]!==before[y][x])diff++;
 assert.equal(diff,1);assert.equal(actual.r504InstallCourseArrival(w,h,run,direction),null);
 arrivals++;
}
for(let i=0;i<order.length-1;i++){
 const {run,w,h}=layout(order[i]),f=h.trainingFixture;
 const p={id:"P1",health:10,...(f.goal||f.escape||w.start)};
 f.complete=true;
 const out=actual.r504OpenCourseDoorway(w,h,run,p,i+1);assert.ok(out,order[i]);
 const player={id:"P1",health:10,x:out.x,y:out.y},previous={...out.door},course={index:i};
 const cross=(ww=w,hh=h,rr=run,pp=player,prev=previous,cc=course)=>actual.r504CourseDoorCrossed(ww,hh,rr,pp,prev,cc);
 assert.equal(cross(),true);
 assert.equal(cross(w,h,run,player,out.approach),false);
 assert.equal(cross(w,h,run,{...player,x:out.door.x,y:out.door.y},{x:out.x,y:out.y}),false);
 assert.equal(cross(w,h,run,{...player,health:0}),false);
 assert.equal(cross(w,h,run,{...player,id:"P2"}),false);
 assert.equal(cross(w,h,{...run,tutorialSandbox:false}),false);
 assert.equal(cross(w,{...h,trainingFixture:{...f,complete:false}}),false);
 assert.equal(cross(w,{...h,r504CourseHandoff:{next:i+1}}),false);
 assert.equal(cross(w,{...h,doors:h.doors.map(d=>d.id==="training-course-forward"?{...d,open:false}:d)}),false);
 assert.equal(cross(w,h,run,player,previous,{index:i+1}),false);
 crossings++;
 const result=transition(w,h,run,{id:"P1",health:10,...out.door},order,actual.r504CourseDoorCrossed,(map,x,y,h)=>W.playerWalkable(map,x,y,h));
 assert.deepEqual(result.events,[{trainingChamber:order[i+1],courseArrival:out.direction}]);assert.equal(result.committed,true);assert.equal(result.duplicate,false);assert.equal(result.index,i+1);assert.equal(result.choice,false);assert.equal(result.oldPending,false);owners++;
}
console.log("R504 connected arrival: "+arrivals+" directional fixtures; "+crossings+" forward-threshold cases; "+owners+" actual movement/queued-owner cases PASS");
