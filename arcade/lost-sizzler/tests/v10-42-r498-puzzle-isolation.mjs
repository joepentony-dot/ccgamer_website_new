import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const start=source.indexOf("function startMemoryPuzzle("),end=source.indexOf("function weightBridgeCell(",start);
assert.ok(start>0&&end>start);
const script=new vm.Script(source.slice(start,end));
for(const chamber of ["memory-basics","torch-basics"]){
  for(const scenario of ["lesson","campaign","stale-run","wrong-world","wrong-fixture","wrong-chamber","wrong-room","wrong-id"]){
    const p={id:"P1",x:3,y:4},torch={dir:"E",x:3,y:4,lit:false};
    const id="test-puzzle",roomId=4;
    const z={id,roomId,failures:0,solved:false,phase:"input",inputIndex:0,progress:0,
      sequence:chamber==="memory-basics"?[0,2,1]:["N","E","S","W"],torches:[torch]};
    const f={id:chamber,roomId,puzzleId:id};
    const host={trainingFixture:f,enemies:[],revision:0,memoryPuzzle:z,sequenceTorchPuzzle:z};
    const world={r413Training:true},run={tutorialSandbox:true,trainingChamber:chamber};
    if(scenario==="campaign"){delete host.trainingFixture;delete world.r413Training;delete run.tutorialSandbox;delete run.trainingChamber}
    if(scenario==="stale-run")run.tutorialSandbox=false;
    if(scenario==="wrong-world")world.r413Training=false;
    if(scenario==="wrong-fixture")f.id="combat-basics";
    if(scenario==="wrong-chamber")run.trainingChamber="merchant-basics";
    if(scenario==="wrong-room")f.roomId=3;
    if(scenario==="wrong-id")f.puzzleId="old";
    const waves=[],messages=[];
    const context=vm.createContext({host,world,run,localPlayers:()=>[p],W:{roomAt:()=>roomId},
      S:{sfx(){}},showToast:(title,body)=>messages.push(body),
      spawnPuzzleAmbush:(room,player,count,prefix)=>{waves.push([room,count,prefix]);return count}});
    script.runInContext(context);
    const memory=chamber==="memory-basics";
    assert.equal(memory?context.activateMemoryTile(p,2):context.activateSequenceTorch(torch,p),false);
    assert.equal(z.failures,1);assert.equal(z.solved,false);
    assert.deepEqual(waves,scenario==="lesson"?[]:[[roomId,1,memory?"memory-fail":"torch-fail"]],chamber+" "+scenario);
    if(scenario==="lesson")assert.doesNotMatch(messages.join(" "),/Floor 2|guardian|monster/i);
  }
}
console.log("PASS 16 puzzle retry, campaign penalty and stale-state cases");
