import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("arcade/lost-sizzler/js/game-play.js","utf8"),i=source.indexOf("function updateBoulder(dt){"),j=source.indexOf("function movementTriggers(",i);
assert.ok(i>=0&&j>i);
const npcStart=source.indexOf("function r417NpcAt("),npcEnd=source.indexOf("function r417BumpNpc(",npcStart);
assert.ok(npcStart>=0&&npcEnd>npcStart);
const make=new Function("b","players","options",`
const host={boulderTrap:b,revision:0,enemies:options.enemies||[],r349Questgiver:options.questgiver},world={map:[]},W={playerWalkable:()=>!options.blocked},S={sfx(){}};
let mode="playing",score=0,shake=0;const hits=[],messages=[];
const localPlayers=()=>players,showToast=(...a)=>messages.push(a),authoritativeDamagePlayer=(p,n)=>{hits.push([p.id,p.x,p.y,n]);if(options.respawn){p.x=1;p.y=1;mode="respawning"}};
${source.slice(npcStart,npcEnd)}
${source.slice(i,j)}
return {updateBoulder,host,hits,messages,state:()=>({score,mode})};
`);
const fixture=(dx=1,dy=0)=>({active:true,triggered:true,cleared:false,x:5,y:5,dx,dy,target:{x:5+dx*7,y:5+dy*7},warningMs:1000,moveMs:0,stepMs:155,damage:2});
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const b=fixture(dx,dy),a=make(b,[],{});a.updateBoulder(500);a.updateBoulder(450);assert.equal(b.warningMs,50);assert.equal(b.x,5);assert.equal(b.y,5);
 a.updateBoulder(205);assert.equal(b.warningMs,0);assert.equal(b.x,5+dx*2);assert.equal(b.y,5+dy*2);assert.equal(b.moveMs,155);
 a.updateBoulder(310);assert.equal(b.x,5+dx*4);assert.equal(b.y,5+dy*4);
 a.updateBoulder(500);assert.equal(b.cleared,true);assert.equal(a.state().score,250);assert.equal(a.host.revision,7);a.updateBoulder(500);assert.equal(a.state().score,250);
}
for(const options of [{},{blocked:true},{enemies:[{x:7,y:5,alive:true}]},{respawn:true},{questgiver:{x:7,y:5}}]){
 const b=fixture();b.warningMs=0;const p={id:"p",health:8,x:6,y:5},a=make(b,[p],options);a.updateBoulder(1);
 assert.deepEqual(a.hits,[["p",6,5,2]]);assert.equal(p.x,options.respawn?1:options.blocked||options.enemies||options.questgiver?6:7);
}
const b=fixture();b.warningMs=0;const p={id:"p",health:8,x:6,y:5},q={id:"q",health:8,x:7,y:5},a=make(b,[p,q],{});a.updateBoulder(1);assert.equal(p.x,6);
const bad=fixture();bad.target={x:30,y:30};bad.warningMs=0;const invalid=make(bad,[],{});invalid.updateBoulder(100);assert.equal(bad.x,5);assert.equal(invalid.state().score,0);
const lag=fixture();lag.warningMs=0;const capped=make(lag,[],{});capped.updateBoulder(100000);assert.equal(lag.x,9);assert.equal(lag.cleared,false);
console.log("R340 boulder cadence, swept tile contact, knockback protection and single reward PASS");
