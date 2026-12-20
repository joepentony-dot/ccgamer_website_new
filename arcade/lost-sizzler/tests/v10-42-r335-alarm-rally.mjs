import assert from "node:assert/strict";
import fs from "node:fs";
const ai=fs.readFileSync("arcade/lost-sizzler/js/ai.js","utf8"),render=fs.readFileSync("arcade/lost-sizzler/js/game-render.js","utf8");
const extract=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const ordinary=extract(ai,"  function r299Ordinary(","  function r299RoleStep(");
const alarm=extract(ai,"  function r334AlarmStep(","  // R303:");
const interval=extract(ai,"  const r335RallyInterval=","\n");
const factory=new Function("window",`
const W={roomAt:(w,x,y)=>x>=0&&x<10?0:1},man=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),kind=e=>e.kind,roomEntered=()=>true,lineOfSight=()=>true;
const alertEnemy=(e,x,y)=>{e.aiState="chase";e.lastSeen={x,y}},markAttackAnimation=()=>{};
${ordinary}${alarm}${interval}
return {step:r334AlarmStep,interval:r335RallyInterval};
`);
const {step,interval:scale}=factory({CCGSystems:{inSanctuary:()=>false}});
const enemy=(id,x,extra={})=>({id,alive:true,kind:"skeleton",x,y:3,moveCooldown:800,attackCooldown:900,...extra});
const scout=enemy("e1",2,{kind:"scout",r299Role:"alarm"}),p={x:4,y:3,health:5};
const a=enemy("e2",3),b=enemy("e3",5),c=enemy("e4",6),d=enemy("e5",7),boss=enemy("e6",3,{ccgBoss:true}),outside=enemy("e7",11);
const host={enemies:[scout,a,b,c,d,boss,outside]},messages=[],hooks={notice:s=>messages.push(s)};
assert.equal(step(scout,p,100,host,[],hooks,{}),true);
assert.equal(scout.r334AlarmMs,1000);
assert.equal(a.r335RallyMs,undefined,"no rally during warning");
assert.equal(step(scout,p,1000,host,[],hooks,{}),true);
for(const q of [a,b,c]){assert.equal(q.r335RallyMs,4000);assert.equal(scale(q),.8);assert.equal(q.attackCooldown,900);assert.equal(q.aiState,"chase");assert.equal(q.moveCooldown,180)}
for(const q of [d,boss,outside]){assert.equal(q.r335RallyMs,undefined);assert.equal(scale(q),1)}
assert.equal(step(scout,p,1000,host,[],hooks,{}),false,"once per scout");
a.r335RallyMs=0;assert.equal(scale(a),1);
const interrupted=enemy("e8",2,{kind:"scout",r299Role:"alarm"});host.enemies.push(interrupted);
step(interrupted,p,100,host,[],hooks,{});step(interrupted,{...p,x:11},1000,host,[],hooks,{});
assert.equal(interrupted.r299AlarmSpent,undefined);assert.equal(interrupted.r334AlarmMs,0);
assert.match(ai,/r335RallyMs=Math.max\(0,\(Number\(e.r335RallyMs\)\|\|0\)-dt\)/);
assert.match(ai,/moveSpeedScale\|\|1\)\*r335RallyInterval\(e\)/);
assert.match(render,/r335DrawRalliedEnemy\(e,cx,cy\);r334DrawAlarmWarning/);
assert.match(render,/"ALARM SCOUT"/);
console.log("R335 alarm rally: duration, cap, exclusion, interruption, movement-only modifier and presentation contracts passed");
