// R293 mobile movement and animation contracts; browser touch acceptance separate.
import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const world=read("world.js"),ai=read("ai.js");
const section=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i,a);return s.slice(i,j)};
let mobile=true;
const W=new Function("window",section(world,"  function mobileCardinalOnly(","  function woodenObjectiveProp(")+"return {mobileCardinalOnly,movementDirection,interpolateMovement}")({matchMedia:()=>({matches:mobile})});
for(mobile of [true,false])for(const x of [-1,0,1])for(const y of [-1,0,1])for(const previous of [{x:1,y:0},{x:0,y:y}]){
 const v=W.movementDirection(x,y,previous);if(mobile)assert.ok(Math.abs(v.x)+Math.abs(v.y)<=1);else assert.deepEqual(v,{x,y});
}
mobile=true;for(const rate of [.14,.26,.28,.32])for(const x of [-2,0,2])for(const y of [-2,0,2]){
 const v={rx:0,ry:0};for(let n=0;n<160;n++){const px=v.rx,py=v.ry;W.interpolateMovement(v,{x,y},rate);assert.ok(v.rx===px||v.ry===py,"one axis per animation frame")}assert.equal(v.rx,x);assert.equal(v.ry,y);
}
mobile=false;const v={rx:0,ry:0};W.interpolateMovement(v,{x:2,y:2},.32);assert.deepEqual(v,{rx:.64,ry:.64});
const nextStep=(e,h,m,t)=>e.x!==t.x?{x:e.x+Math.sign(t.x-e.x),y:e.y}:e.y!==t.y?{x:e.x,y:e.y+Math.sign(t.y-e.y)}:null;
const moves=new Function("W","window","nextStep","occupiedByPlayer","stalkerDoor","man","markAttackAnimation",section(ai,"function moveToward(","function coverPoint(")+section(ai,"function executeCharge(","function charge(")+"return {moveBurst,executeCharge}")(W,{__CCG_WORLD:{}},nextStep,()=>false,()=>null,(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y),()=>{});
for(mobile of [true,false])for(const x of [-2,-1,0,1,2])for(const y of [-2,-1,0,1,2])for(const kind of ["moveBurst","executeCharge"]){const e={x:0,y:0},p={x,y};if(kind==="moveBurst")moves[kind](e,{},[],p,{},3);else moves[kind](e,p,{},[],{});if(mobile)assert.ok(!e.x||!e.y,"one axis per burst");else if(kind==="moveBurst"&&x&&y)assert.ok(e.x&&e.y,"desktop movement retained")}

console.log("R293 cardinal mobile movement and interpolation PASS");

const touch=read("v10-42-r95-mobile-controls.js");
const keysForPoint=new Function(section(touch,"function keysForPoint(","function applyMovement(")+"return keysForPoint")();
const pad={getBoundingClientRect:()=>({left:10,top:20,width:160,height:100})};
for(let x=-100;x<=100;x+=5)for(let y=-100;y<=100;y+=5){
 const keys=keysForPoint(pad,{clientX:90+x,clientY:70+y});
 assert.ok(keys.length<=1,"touch owner must never publish diagonal key pairs");
 if(Math.hypot(x/80,y/50)<.28)assert.equal(keys.length,0);
 else assert.deepEqual(keys,Math.abs(x/80)>=Math.abs(y/50)?[x>=0?"KeyD":"KeyA"]:[y>=0?"KeyS":"KeyW"]);
}
assert.ok(touch.includes("Four-direction movement pad"));

// The bootstrap replaces the legacy stepProjectiles: exercise the installed
// owner through a real enemy impact, not just the shared direction helper.
const lifecycle=read("v10-42-projectile-lifecycle.js");
function runProjectileImpact(source,mobile,dx,dy,dir,blocked,deflected){
 const window={},lp={x:5,y:5,dir},bullets=[],enemyBullets=[{x:5-dx,y:5-dy,dx,dy,ttl:5,power:2}];
 const state={hits:0,checks:[]},map=[],host={};
 const walk=(kind,m,x,y,h)=>{assert.equal(m,map);assert.equal(h,host);state.checks.push({kind,x,y});return !blocked};
 const worldApi={mobileCardinalOnly:()=>mobile,movementDirection:(x,y,previous)=>W.movementDirection(x,y,previous),walkable:(...a)=>walk("ordinary",...a),playerWalkable:(...a)=>walk("player",...a)};
 new Function("window","bullets","enemyBullets","projectilePathClear","localPlayers","deflectEnemyProjectile","hurtPlayer","W","world","host",source)(window,bullets,enemyBullets,()=>true,()=>[lp],()=>deflected,()=>state.hits++,worldApi,{map},host);
 assert.ok(window.CCGLostSizzlerV142ProjectileLifecycle.ownsBoundary());
 window.stepProjectiles();
 return {lp,enemyBullets,state,diagnostics:window.CCGLostSizzlerV142ProjectileLifecycle.diagnostics};
}
for(mobile of [true,false])for(const dx of [-1,0,1])for(const dy of [-1,0,1]){
 if(!dx&&!dy)continue;
 for(const dir of [{x:1,y:0},{x:0,y:dy},{x:0,y:-dy}])for(const blocked of [false,true])for(const deflected of [false,true]){
  const r=runProjectileImpact(lifecycle,mobile,dx,dy,dir,blocked,deflected);
  const push=mobile?W.movementDirection(dx,dy,dir):{x:dx,y:dy};
  assert.equal(r.state.hits,deflected?0:1);
  assert.equal(r.enemyBullets.length,deflected?1:0);
  assert.deepEqual(r.state.checks,deflected?[]:[{kind:mobile?"player":"ordinary",x:5+push.x,y:5+push.y}]);
  assert.equal(r.lp.x,5+(blocked||deflected?0:push.x));
  assert.equal(r.lp.y,5+(blocked||deflected?0:push.y));
  if(mobile)assert.ok(r.lp.x===5||r.lp.y===5,"active projectile knockback is cardinal");
 }
}
console.log("R293 active projectile lifecycle cardinal knockback PASS");
