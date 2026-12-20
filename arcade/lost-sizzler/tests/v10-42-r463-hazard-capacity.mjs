import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const s=fs.readFileSync(new URL('../js/systems.js',import.meta.url),'utf8');
const expression=s.match(/const hazardReserveCount=([^;]+);/)[1];
for(let reserveFloor=1;reserveFloor<=15;reserveFloor++)assert.equal(vm.runInNewContext(expression,{reserveFloor}),reserveFloor>=12?4:reserveFloor>=8?3:reserveFloor>=3?2:1);
assert.match(s,/room\?\.dedicatedHazardReserved&&hazardEligible\(room,2,2\)/);assert.match(s,/r478PlanHazardRooms\(world,floor,count,choices,emergency,intended,blocked\)/);
console.log('R463 PASS 15 floor reservation cases and two source guards');

// The first blade choice may be the only viable crossbow room. The actual
// planner must move it to another compatible room instead of losing arrows.
const a=s.indexOf("  function r478PlanHazardRooms("),b=s.indexOf("  function installDedicatedHazardRooms(",a);
const match=new Function("r462SafeGallery",s.slice(a,b)+"return r478PlanHazardRooms")((room,map,type)=>room.types.includes(type)?[{x:room.id,y:1,group:0}]:[]);
const choices=[{room:{id:1,types:["blade","arrows"]}},{room:{id:2,types:["embers"]}},{room:{id:3,types:["blade"]}}];
const plan=match({map:[]},9,3,choices,[]);
assert.deepEqual(plan.map(q=>[q.type,q.room.id]),[["blade",3],["embers",2],["arrows",1]]);
assert.equal(new Set(plan.map(q=>q.room.id)).size,3);
const fallback=match({map:[]},9,3,choices.slice(1),[{id:4,types:["blade"]}]);
assert.equal(fallback.length,3);assert(!fallback.some(q=>q.type==="arrows"));
const tooSmall=match({map:[]},9,3,choices.slice(1,2),[]);
assert.equal(tooSmall.length,1);assert.equal(tooSmall[0].type,"embers");
console.log("R478 constrained gallery matching, safe fallback and impossible layout PASS");
