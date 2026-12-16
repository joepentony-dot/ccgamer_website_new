import assert from "node:assert/strict";
import fs from "node:fs";
const read=n=>fs.readFileSync(new URL("../js/"+n,import.meta.url),"utf8");
const window={};for(const n of ["config.js","progression.js"])new Function("window",read(n))(window);
const P=window.CCGProgression,p={health:5,inventory:[],x:4,y:4},r={floor:7,gold:20,score:99},shop={goldPurchases:0};
assert.equal(P.buyPortableSupply(r,p,shop,"smokeBomb").price,2);
assert.equal(P.buyPortableSupply(r,p,shop,"smokeBomb").price,3);
assert.equal(P.buyPortableSupply(r,p,shop,"berserkerElixir").price,4);
assert.equal(P.usePortableSupply(p,0).amount,6000);assert.equal(p.inventory[0].qty,1);
assert.equal(P.usePortableSupply(p,0),null);
const src=read("ai.js"),a=src.indexOf("  function smokeConceals("),b=src.indexOf("  const cellKey=",a);
assert.ok(a>=0&&b>a);
const detect=new Function("C","W","dist","lineOfSight",src.slice(a,b)+"return visibleTarget")(window.CCG_CONFIG,{roomAt:()=>1,sameRoom:()=>true},(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),()=>true);
const enemy={x:0,y:4,kind:"scout"},target=e=>detect(e,[],[p],{},{} )[0];
assert.equal(target(enemy),null);assert.equal(target({...enemy,x:2}),p);
for(const flag of ["deathStalker","timedHunter","hunting","bridgeThief","follower","guardian","keyGuardian","exitWarden","sigilDefender","champion","ccgBoss","arenaId","puzzleSpawn"])assert.equal(target({...enemy,[flag]:true}),p);
assert.equal(target({...enemy,kind:"warden"}),p);
P.tickTacticalSupplies(p,5999);assert.equal(p.r315SmokeMs,1);assert.equal(target(enemy),null);
P.tickTacticalSupplies(p,1);assert.equal(target(enemy),p);
assert.equal(P.usePortableSupply(p,0).amount,6000);P.breakSmoke(p);assert.equal(target(enemy),p);
assert.equal(P.usePortableSupply(p,0).amount,12000);assert.equal(P.tacticalShotBonus(p),1);
P.tickTacticalSupplies(p,11999);assert.equal(P.tacticalShotBonus(p),1);P.tickTacticalSupplies(p,1);assert.equal(P.tacticalShotBonus(p),0);
assert.equal(r.score,99);assert.equal(r.gold,11);assert.equal(P.stackLimit({kind:"smokeBomb"},p),2);
p.magicSacks=3;assert.equal(P.stackLimit({kind:"berserkerElixir"},p),5);
const play=read("game-play.js");assert.ok(play.includes("+PGR.tacticalShotBonus(p)"));assert.ok(play.includes("p.mana=beforeMana-ammoCost;PGR.breakSmoke(p)"));assert.ok(play.includes("PGR.tickTacticalSupplies(p,dt)"));
console.log("R315 tactical supplies: actual visibility owner, timer, exclusions and combat wiring PASS");

/* R344 cumulative review: run the actual installed melee wrapper, not just
   the base firearm path. Successful swings reveal even on a miss. */
const meleeSource=read("v10-25-melee-ammo-balance.js"),ma=meleeSource.indexOf("  function meleeAttack("),mb=meleeSource.indexOf("  function rareMeleeFor(",ma);
assert.ok(ma>=0&&mb>ma);
const combat=new Function("PGR",meleeSource.slice(ma,mb)+`
let mode="playing",fire1=0,fire2=0,shake=0,baseCalls=0,damage=0;
const p2={},host={enemies:[],generators:[],blockingDecor:[]},run={alert:0},installed={combat:false},S={sfx(){}},P={gold:"gold"},performance={now:()=>1000};
const hasGun=p=>!!(p.firearmUnlocked&&p.weapon),meleeFor=()=>({power:1,cooldown:390}),meleeDamageFor=()=>1,slashFx=()=>{},tutorialState=()=>null,sync=()=>{},damageFurnitureAt=()=>{damage++;return true};
let firePlayer=p=>{baseCalls++;PGR.breakSmoke(p);return true},dashPlayer=()=>false;
installCombat();
return {fire:(p)=>firePlayer(p,{x:1,y:0}),host,setMode:v=>mode=v,reset:()=>{fire1=0;fire2=0},counts:()=>[baseCalls,damage]};
`)(P);
const swing={x:4,y:4,health:5,mana:0,r315SmokeMs:6000};
assert.equal(combat.fire(swing),true);assert.equal(swing.r315SmokeMs,0);
swing.r315SmokeMs=6000;assert.equal(combat.fire(swing),false);assert.equal(swing.r315SmokeMs,6000);
combat.reset();swing.hitStunMs=100;assert.equal(combat.fire(swing),false);assert.equal(swing.r315SmokeMs,6000);
swing.hitStunMs=0;combat.setMode("paused");assert.equal(combat.fire(swing),false);assert.equal(swing.r315SmokeMs,6000);
combat.setMode("playing");swing.firearmUnlocked=true;swing.weapon={id:"test"};assert.equal(combat.fire(swing),true);assert.equal(swing.r315SmokeMs,0);
combat.reset();swing.mana=5;swing.r315SmokeMs=6000;combat.host.blockingDecor=[{x:5,y:4,hp:2}];assert.equal(combat.fire(swing),true);assert.equal(swing.r315SmokeMs,0);assert.equal(swing.mana,5);assert.equal(combat.counts()[0],0);
combat.reset();combat.host.blockingDecor=[];swing.r315SmokeMs=6000;assert.equal(combat.fire(swing),true);assert.equal(swing.r315SmokeMs,0);assert.equal(combat.counts()[0],1);
console.log("R344 actual melee wrapper smoke cancellation PASS");
