import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=readFileSync(new URL("../js/game-play.js",import.meta.url),"utf8");
const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+a.length);assert.ok(i>=0&&j>i);return source.slice(i,j)};
const create=new Function("state",cut("function triggerTimed(","function timedHunterSpawnCell(")+cut("function updateTimed(","function generatorIlluminated(")+`
const {host,players,notices,rewards,countdowns}=state,world={},run={floor:12};
const W={roomAt:(_,x)=>x<10?1:2},localPlayers=()=>players;
const timedChamberCountdown=t=>countdowns.push(t?.timeLeft??null),showToast=title=>notices.push(title);
const timedHunterSpawnCell=()=>({x:4,y:4}),applyLoot=(item,p)=>rewards.push({id:p.id,item});
return {triggerTimed,updateTimed};
`);
function setup(players){
 const state={host:{timedRooms:[{roomId:1,triggered:false,cleared:false,timeLeft:30000}],enemies:[]},players,notices:[],rewards:[],countdowns:[]};
 return {...state,trial:state.host.timedRooms[0],api:create(state)};
}
const dead={id:"P1",health:0,x:2,y:2},outside={id:"P2",health:5,x:12,y:2},inside={id:"P2",health:5,x:3,y:2};
let f=setup([dead,outside]);f.api.triggerTimed(dead);assert.equal(f.trial.triggered,false);assert.deepEqual(f.notices,[]);
f.trial.triggered=true;f.trial.timeLeft=1;f.api.updateTimed(1);assert.equal(f.trial.triggered,false);assert.equal(f.trial.cleared,false);assert.equal(f.trial.timeLeft,30000);assert.deepEqual(f.rewards,[]);assert.deepEqual(f.notices,["TIMED CHALLENGE FAILED"]);
f=setup([dead,inside]);f.api.triggerTimed(inside);assert.equal(f.trial.triggered,true);f.api.updateTimed(29999);assert.equal(f.trial.timeLeft,1);assert.deepEqual(f.rewards,[]);f.api.updateTimed(1);assert.equal(f.trial.cleared,true);assert.equal(f.trial.triggered,false);assert.deepEqual(f.rewards.map(r=>r.id),["P2"]);assert.equal(f.rewards[0].item.amount,3);
f.api.updateTimed(30000);f.api.triggerTimed(inside);assert.equal(f.rewards.length,1);
const solo={id:"P1",health:5,x:2,y:2};f=setup([solo]);f.api.triggerTimed(solo);f.api.updateTimed(1000);solo.health=0;f.api.updateTimed(29000);assert.equal(f.trial.cleared,false);assert.deepEqual(f.rewards,[]);solo.health=5;f.api.triggerTimed(solo);assert.equal(f.trial.timeLeft,30000);f.api.updateTimed(30000);assert.deepEqual(f.rewards.map(r=>r.id),["P1"]);
console.log("R492 living timed trial participants PASS");
