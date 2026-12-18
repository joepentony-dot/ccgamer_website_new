import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const box={window:{},Math,Date,console};vm.createContext(box);
for(const n of ["config.js","world.js"])vm.runInContext(read(n),box);
const W=box.window.CCGWorld,standard=e=>/^e\d+$/.test(e.id),roster=e=>[e.id,e.kind,e.r299Role||null,e.x,e.y];
const seen={},roles={alarm:0,vanguard:0,skirmisher:0,shield:0,wraith:0};
for(let floor=1;floor<=15;floor++)for(let i=0;i<4;i++){
 const seed="r299-roster-"+i,first=W.generate(seed),second=W.generate(seed);first.floor=floor;second.floor=floor;
 const a=W.createHostState(first),b=W.createHostState(second);
 assert.equal(JSON.stringify(a.enemies.map(roster)),JSON.stringify(b.enemies.map(roster)));
 assert.equal(JSON.stringify(a.items),JSON.stringify(b.items));
 assert.equal(new Set(a.enemies.map(e=>e.id)).size,a.enemies.length);
 for(const e of a.enemies.filter(standard)){
  (seen[floor]??=new Set()).add(e.kind);
  if(e.r299Role){roles[e.r299Role]++;assert.equal(e.kind,{alarm:"scout",vanguard:"hunter",skirmisher:"ranger",shield:"knight",wraith:"ghost"}[e.r299Role]);assert.ok(floor>={alarm:6,vanguard:8,skirmisher:10,shield:5,wraith:8}[e.r299Role]);}
  if(floor<=2)assert.equal(e.r299Role,undefined);
 }
}
for(let floor=3;floor<15;floor++)assert.notEqual([...seen[floor]].sort().join(),[...seen[floor+1]].sort().join(),"adjacent floors vary");
for(const n of Object.values(roles))assert.ok(n>0);
const ai=read("ai.js"),i=ai.indexOf("  function r299Ordinary("),j=ai.indexOf("  function stepOne(",i);assert.ok(i>=0&&j>i);
let notices=0,shots=0,blocked=false,sanctuary=false,los=true;
const deps={window:{CCGSystems:{inSanctuary:()=>sanctuary}},W:{roomAt:(w,x,y)=>x<10?0:1},DIRS:[[1,0],[-1,0],[0,1],[0,-1]],kind:e=>e.kind,roomEntered:()=>true,lineOfSight:()=>los,man:(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),alertEnemy:(e,x,y)=>{e.aiState="chase";e.lastSeen={x,y}},markAttackAnimation:()=>{},charge:e=>{e.chargeTelegraphMs=360;return true},chaseInterval:()=>900,passable:()=>!blocked,attack:()=>{shots++}};
const api=new Function(...Object.keys(deps),ai.slice(i,j)+"return {r299Ordinary,r299RoleStep,r334AlarmStep}")(...Object.values(deps));
const make=(id,kind,role,x=3,y=3)=>({id,kind,r299Role:role,x,y,alive:true,moveCooldown:0});
const scout=make("e1","scout","alarm"),ally=make("e2","hunter",null,4,4),boss={...make("e3","hunter",null,4,3),ccgBoss:true},distant=make("e4","ranger",null,12,3),p={x:5,y:3,health:10},host={enemies:[scout,ally,boss,distant]},hooks={notice:()=>notices++};
assert.equal(api.r334AlarmStep(scout,p,100,host,[],hooks,{}),true);
assert.equal(scout.r334AlarmMs,1000);assert.equal(ally.aiState,undefined);
assert.equal(api.r334AlarmStep(scout,p,500,host,[],hooks,{}),true);assert.equal(ally.aiState,undefined);
los=false;assert.equal(api.r334AlarmStep(scout,p,100,host,[],hooks,{}),true);assert.equal(scout.r334AlarmMs,0);assert.equal(ally.aiState,undefined);assert.equal(scout.r334AlarmSpent,undefined);
los=true;assert.equal(api.r334AlarmStep(scout,p,100,host,[],hooks,{}),false);
assert.equal(api.r334AlarmStep(scout,p,2400,host,[],hooks,{}),true);
assert.equal(api.r334AlarmStep(scout,p,1000,host,[],hooks,{}),true);
assert.equal(ally.aiState,"chase");assert.equal(boss.aiState,undefined);assert.equal(distant.aiState,undefined);
assert.equal(scout.r299AlarmSpent,true);assert.equal(notices,3);assert.equal(api.r334AlarmStep(scout,p,1000,host,[],hooks,{}),false);
assert.ok(ai.includes("if(e.r334AlarmMs>0){e.r334AlarmMs=0;e.r334AlarmCooldown=2400}"));
assert.ok(ai.includes("if(r334AlarmStep(e,seen,dt,host,map,hooks,world))return true;"));
const hunter=make("e5","hunter","vanguard");los=false;assert.equal(api.r299RoleStep(hunter,p,2,host,[],hooks,{}),false);los=true;
assert.equal(api.r299RoleStep(hunter,p,2,host,[],hooks,{}),true);assert.equal(hunter.chargeTelegraphMs,650);assert.deepEqual(hunter.r402ChargeDir,{x:1,y:0});
const ranger=make("e6","ranger","skirmisher");blocked=true;assert.equal(api.r299RoleStep(ranger,p,2,host,[],hooks,{}),false);blocked=false;
sanctuary=true;assert.equal(api.r299RoleStep(ranger,p,2,host,[],hooks,{}),false);sanctuary=false;
assert.equal(api.r299RoleStep(ranger,p,2,host,[],hooks,{}),true);assert.deepEqual([ranger.x,ranger.y],[2,3]);assert.equal(shots,1);
for(const flag of ["follower","guardian","keyGuardian","exitWarden","sigilDefender","champion","ccgBoss","deathStalker","voidStalker","bridgeThief","timedHunter","arenaId","r115Trial","treasureGoblin"])assert.equal(api.r299Ordinary({...hunter,[flag]:true}),false);
console.log("R299 floor composition and three tactical roles PASS",60,roles);
