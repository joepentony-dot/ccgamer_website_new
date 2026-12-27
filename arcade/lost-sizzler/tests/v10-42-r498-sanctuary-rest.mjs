import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const src=readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const from=src.indexOf("function updateSanctuaryRecovery("),to=src.indexOf("function updateLastResortHealth(",from);
assert.ok(from>0&&to>from);
const script=new vm.Script(src.slice(from,to));
for(const scenario of ["lesson","campaign","outside","other-room","other-lesson","P2","dead","hurt"]){
  const pad={id:"practice",roomId:1},f={id:"sanctuary-basics",roomId:1};
  const player={id:"P1",health:8,maxHealth:8,x:0,y:0};
  const world={r413Training:true},run={tutorialSandbox:true,trainingChamber:f.id};
  if(scenario==="campaign"){world.r413Training=false;run.tutorialSandbox=false}
  if(scenario==="outside")world.r413Training=false;
  if(scenario==="other-room")pad.roomId=2;
  if(scenario==="other-lesson")run.trainingChamber="rescue-basics";
  if(scenario==="P2")player.id="P2";
  if(scenario==="dead")player.health=0;
  if(scenario==="hurt")player.health=6;
  let effects=0;
  const context=vm.createContext({world,run,host:{trainingFixture:f},SYS:{sanctuaryPadAt:(w,h,x)=>x===0?pad:null},
    S:{sfx(){effects++}},P:{green:"green"},floatText(){}});
  script.runInContext(context);
  const tick=dt=>context.updateSanctuaryRecovery(player,dt);
  tick(2999);assert.ok(!f.padRested);
  player.x=1;tick(1);assert.equal(player.sanctuaryHealMs,0);
  player.x=0;tick(2999);assert.ok(!f.padRested);tick(1);
  assert.equal(Boolean(f.padRested),scenario==="lesson",scenario);
  assert.equal(Boolean(f.padHealed),scenario==="hurt",scenario);
  assert.equal(player.health,scenario==="hurt"?7:scenario==="dead"?0:8);
  assert.equal(effects,scenario==="hurt"?1:0);
}
console.log("PASS 8 Sanctuary rest, interruption, healing and isolation cases");
