import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const js=fileURLToPath(new URL('../js/',import.meta.url)), bundled=fileURLToPath(new URL('../../../qualification-baseline/',import.meta.url)),baseline=process.env.CCG_BASELINE||(fs.existsSync(path.join(bundled,'config.js'))?bundled:js);
const ctx=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}}});
for(const [folder,f] of [[baseline,'config.js'],[baseline,'progression.js'],[js,'world.js'],[js,'v10-42-r7-room-objective-director.js'],[baseline,'v10-42-r8-breakable-interaction-director.js'],[js,'v10-42-r10-breakable-objective-runtime.js'],[js,'systems.js']])vm.runInContext(fs.readFileSync(path.join(folder,f),'utf8'),ctx,{filename:f});
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR,CCGLostSizzlerV142R7RoomObjectiveDirector:R7}=ctx.window;
const cases=[];for(let floor=Number(process.env.FROM||1);floor<=Number(process.env.TO||15);floor++)cases.push({floor,seed:"R464-"+floor});
if(!process.env.FROM&&!process.env.TO)for(const [floor,seed] of [[9,5],[10,6],[15,0]])cases.push({floor,seed:"R478-audit-"+seed+"-"+floor});
for(const {floor,seed} of cases){
 const run=PGR.makeRun({seed});run.floor=floor;ctx.run=run;
 const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);SYS.decorate(w,h,run);
 const hazards=h.hazardRooms||[], target=floor>=12?4:floor>=8?3:floor>=3?2:1;
 const protectedIds=new Set([w.startRoomId,w.exitRoomId,h.sigilRoomId,h.rescue?.roomId,h.memoryPuzzle?.roomId,h.sequenceTorchPuzzle?.roomId,h.weightBridge?.roomId,h.bloodClue?.roomId]);
 assert.equal(hazards.length,target,`F${floor}: generated hazard count`);
 assert.equal(new Set(hazards.map(q=>q.roomId)).size,hazards.length);
 assert.equal(new Set(hazards.map(q=>q.type)).size,Math.min(target,3),`F${floor} ${seed}: gallery type diversity`);
 for(const q of hazards){assert(!protectedIds.has(q.roomId));assert(q.cells.length);assert(!w.rooms.find(r=>r.id===q.roomId)?.sanctuary);}
 console.log(`F${floor}: ${hazards.length}/${target}`);
}
