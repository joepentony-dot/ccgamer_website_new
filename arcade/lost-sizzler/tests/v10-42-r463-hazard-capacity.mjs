import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const s=fs.readFileSync(new URL('../js/systems.js',import.meta.url),'utf8');
const expression=s.match(/const hazardReserveCount=([^;]+);/)[1];
for(let reserveFloor=1;reserveFloor<=15;reserveFloor++)assert.equal(vm.runInNewContext(expression,{reserveFloor}),reserveFloor>=12?4:reserveFloor>=8?3:reserveFloor>=3?2:1);
assert.match(s,/room\?\.dedicatedHazardReserved&&hazardEligible\(room,2,2\)/);assert.match(s,/host\.hazardRooms\.length<count&&choices\.length/);
console.log('R463 PASS 15 floor reservation cases and two source guards');
