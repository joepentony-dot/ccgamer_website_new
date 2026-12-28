import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
import {fileURLToPath} from "node:url";
const js=process.env.CCG_BASELINE||fileURLToPath(new URL("../js/",import.meta.url));

function verify(core,play,assert){
  const slice=(s,a,b)=>{const x=s.indexOf("function "+a+"("),y=s.indexOf("function "+b+"(",x+1);assert.ok(x>=0&&y>x,a);return s.slice(x,y)};
  const src=slice(core,"trainingTrapObjective","prepareTrainingRescue")+slice(core,"trainingHazardObjective","r496WindPracticePending")+slice(play,"r504TrainingDashBoundary","spreadDirections");
  const execute=Function("fixture","direction","dash","active","start","settings",`let mode="playing",p1={id:"P1",x:start.x,y:start.y,health:8,maxHealth:8,mana:120,dir:direction},p2=null,run={tutorialSandbox:settings.sandbox,trainingChamber:settings.chamber,elapsed:0},host={items:[],enemies:[],trainingFixture:fixture,hazardRooms:[{id:"hazard",cells:fixture.crossings.map(q=>({...q}))}]},world={map:[],r413Training:settings.authored,exitRoomId:-1,exit:{x:-10,y:-10}},S={sfx(){}},W={movementDirection:(x,y)=>({x,y}),tunnelDestination:()=>null,generatorAt:()=>null},P={cyan:0,green:0},SYS={hazardCellState:()=>({active,warning:false})},steps=[];const diagonalClear=()=>true,r417NpcAt=()=>null,weightBridgeBlocks=()=>false,tryDoor=()=>true,tryChest=()=>true,r417PlayerWalkable=()=>true,r492RecordPrismSurvey=()=>false,updateRoomMessage=()=>{},reveal=()=>{},movementTriggers=p=>steps.push({x:p.x,y:p.y}),trailBetween=()=>{},sync=()=>{};${src};movePlayer(p1,direction.x,direction.y,dash);const label=fixture.id==="trap-basics"?trainingTrapObjective(run,host,p1):trainingHazardObjective(run,host,p1);return {steps,final:{x:p1.x,y:p1.y},credit:fixture.id==="trap-basics"?fixture.banksCleared:fixture.crossedRows.length,label};`);
  let cases=0;
  for(const id of ["trap-basics","crossbow-basics"]){
    const horizontal=id==="trap-basics",start=horizontal?{x:1,y:3}:{x:3,y:1},dir=horizontal?{x:1,y:0}:{x:0,y:1};
    const make=()=>({id,hazardId:"hazard",crossings:horizontal?[{x:2,y:3},{x:5,y:3},{x:8,y:3}]:[{x:3,y:2},{x:3,y:4}],banksCleared:0,crossedRows:[],itemIds:["torch"],collectedIds:[]});
    const settings={sandbox:true,authored:true,chamber:id};
    for(const dash of [false,true])for(const active of [false,true]){
      const out=execute(make(),dir,dash,active,start,settings);
      assert.equal(out.steps.length,1,id+" must sample the hazard cell");
      assert.equal(out.credit,active?0:1,id+" safe ordered credit");
      cases++;
    }
    for(const change of [{sandbox:false},{authored:false},{chamber:"combat-basics"}]){
      const out=execute(make(),dir,true,false,start,{...settings,...change});
      assert.equal(out.steps.length,2,id+" unrelated movement unchanged");cases++;
    }
    const away=horizontal?{x:1,y:5}:{x:5,y:1};
    const out=execute(make(),dir,true,false,away,settings);
    assert.equal(out.steps.length,2,id+" clear floor dash unchanged");cases++;
    const reverse=horizontal?{x:3,y:3}:{x:3,y:3},back={x:-dir.x,y:-dir.y};
    const backOut=execute(make(),back,true,false,reverse,settings);
    assert.equal(backOut.steps.length,1,id+" reverse crossing sampled");cases++;
  }
  return cases;
}

const count=verify(readFileSync(resolve(js,"game-core.js"),"utf8"),readFileSync(resolve(js,"game-play.js"),"utf8"),assert);
console.log("R504 training dash boundary: "+count+" cases passed");
