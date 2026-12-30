import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";

const source=readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const start=source.indexOf("function r506PracticeTarget("),end=source.indexOf("function drawThreatEdgeIndicators(",start);
assert.ok(start>=0&&end>start);
const calls=[],noop=()=>{};
const ctx={save:noop,restore:noop,translate:noop,scale:noop,rotate:noop,beginPath:noop,
  moveTo:noop,lineTo:noop,closePath:noop,stroke:noop,fill(){calls.push(this.fillStyle)}};
const p1={x:1,y:2,banishmentEssence:0};
const f={id:"alchemy-basics",earnEssence:true,essenceCost:1,shopId:"store"};
const run={tutorialSandbox:true,trainingChamber:f.id};
const world={r413Training:true,map:[]};
const host={trainingFixture:f,shrines:[{x:5,y:2,active:true}],shops:[{id:"store",x:3,y:2,active:true}],
  hazardRooms:[{cells:[{x:3,y:1}]}]};
const sandbox=vm.createContext({ctx,p1,host,world,run,C:{tile:42},ws:(x,y)=>({x,y}),
  r417PlayerWalkable:(map,x,y)=>x>0&&x<=5&&y>0&&y<=3&&!(x===3&&y===2)});
vm.runInContext(source.slice(start,end),sandbox);
const draw=()=>{calls.length=0;sandbox.r505DrawCourseArrows(p1);return calls.slice()};

run.tutorialSandbox=false;
assert.deepEqual(draw(),[],"no campaign arrows");
run.tutorialSandbox=true;
for(const id of ["memory-basics","crossbow-basics","bridge-basics","torch-basics"]){
  f.id=run.trainingChamber=id;
  assert.deepEqual(draw(),[],id+" must not give away the solution");
}
f.id=run.trainingChamber="alchemy-basics";
assert.deepEqual(draw(),Array(6).fill("#ffd064"));
assert.ok(f.r505Path.some(q=>q.x===3&&q.y===3),"route goes around hazard and shop");
const cached=f.r505Path;
draw();
assert.equal(f.r505Path,cached,"stationary frames reuse the path");
// A delayed shrine award changes the target without moving the player.
p1.banishmentEssence=1;
assert.deepEqual(draw(),Array(2).fill("#ffd064"));
assert.equal(f.r505Path.at(-1).x,3,"shop can end a route but cannot be crossed");
f.complete=true;
assert.deepEqual(draw(),[],"wait for the physical exit");
host.r504CourseExit={x:1,y:3};
assert.deepEqual(draw(),["#72ffbd"]);
p1.x=2;
assert.deepEqual(draw(),["#72ffbd","#72ffbd"],"backtracking recomputes exit arrows");
console.log("PASS training-only guidance, safe routing, stationary target change and exit handoff");
