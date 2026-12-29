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
 assert.equal(new Set(hazards.map(q=>q.type)).size,target,`F${floor} ${seed}: gallery type diversity`);
 for(const q of hazards){assert(!protectedIds.has(q.roomId));assert(q.cells.length);assert(!w.rooms.find(r=>r.id===q.roomId)?.sanctuary);}
 console.log(`F${floor}: ${hazards.length}/${target}`);
}

{
 const ctx=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}}});
 for(const [folder,f] of [[baseline,'config.js'],[baseline,'progression.js'],[js,'world.js'],[js,'v10-42-r7-room-objective-director.js'],[baseline,'v10-42-r8-breakable-interaction-director.js'],[js,'v10-42-r10-breakable-objective-runtime.js'],[js,'systems.js']])vm.runInContext(fs.readFileSync(path.join(folder,f),'utf8'),ctx,{filename:f});
 const load=f=>vm.runInContext(fs.readFileSync(path.join(js,f),'utf8'),ctx,{filename:f});

 // R489: exercise installed zone and floor-trial owners, then reconcile
 // furniture and sanctuary objects as the playable host does.
 const canonical=h=>JSON.stringify((h.hazardRooms||[]).map(q=>({
  id:q.id,roomId:q.roomId,type:q.type,title:q.title,cells:q.cells,groups:q.groups,
  period:q.period,warningMs:q.warningMs,activeMs:q.activeMs,phase:q.phase,
  arrow:q.r298ArrowMechanism,canonical:q.r489CanonicalGallery
 })));
 const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR}=ctx.window;
 let generated=null;
 const base=SYS.decorate.bind(SYS);
 SYS.decorate=(w,h,r)=>{const result=base(w,h,r);generated=canonical(result||h);return result};
 for(const f of ['v10-42-stage6-zone-gameplay.js','v10-42-r15-npc-expansion.js','v10-42-stage7-npc-merchant.js','v10-42-r115-floor-trials.js','v10-42-r94-enemy-identity.js']) load(f);
 const check=(ok,msg)=>{if(!ok)throw Error(msg)};
 check(ctx.window.CCGLostSizzlerV142Stage6ZoneGameplay?.state.installed,'Stage6 installed');
 const key=q=>q.x+','+q.y;
 let count=0,total=0,types=new Set();
 const census=['R464-','R489-census-1-'].flatMap(prefix=>Array.from({length:15},(_,n)=>[prefix+(n+1),n+1]));
 census.push(['R507-alarm-1-14',14],['R505-VARIETY-5',15]);
 for(const [seed,floor] of census){
  const run=PGR.makeRun({seed});run.floor=floor;ctx.run=run;
  const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);
  generated=null;SYS.decorate(w,h,run);
  check(generated!==null&&canonical(h)===generated,seed+': gallery mechanics/footprint/timing changed after zone composition');
  W.reconcileSolidFurniture(w,h);W.placeWoodenObjectives(w,h);SYS.prepareSanctuaryPads(w,h);SYS.prepareSanctuaryResident(w,h,run);
  const target=floor>=12?4:floor>=8?3:floor>=3?2:1,hs=h.hazardRooms||[],cells=new Set(hs.flatMap(q=>q.cells.map(key)));
  check(hs.length===target&&new Set(hs.map(q=>q.type)).size===target,seed+': gallery count or diversity');
  check(new Set(hs.map(q=>q.roomId)).size===target,seed+': shared gallery room');
  // Each complete campaign census must contain its scheduled new mechanism.
  const addedType={12:'aegisLattice',13:'echoSeal',14:'flameJet',15:'gloomPrism'}[floor];
  if(addedType)check(hs.some(q=>q.type===addedType),seed+': missing scheduled R492 gallery '+addedType);
  if(seed==='R505-VARIETY-5')check(hs.some(q=>q.type==='ironMaw'),seed+': composed Iron Maw gallery missing');
  if(seed==='R507-alarm-1-14')check(hs.some(q=>q.type==='alarmConduit'),seed+': composed alarm gallery missing');
  for(const q of hs){
   check(q.r489CanonicalGallery===true&&q.cells.length>0,seed+': canonical gallery owner');
   check(q.v142Zone&&q.v142ZoneRouteRole,seed+': missing zone metadata');
   check(w.rooms[q.roomId].hazardType===q.type,seed+': room mechanism mismatch');
   if(q.type==='arrows')check(q.r298ArrowMechanism&&q.cells.every(c=>Number.isInteger(c.laneStart)&&Number.isInteger(c.laneEnd)&&c.direction),seed+': invalid crossbow lane metadata');
   types.add(q.type);
  }
  for(const [kind,list] of Object.entries({furniture:h.blockingDecor,lights:w.wallLights,shrines:h.shrines,chests:h.chests}))
   check(!(list||[]).some(q=>cells.has(key(q))),seed+': '+kind+' on gallery');
  const forbidden=SYS.lootForbiddenCells(h);
  check(!(h.items||[]).some(q=>q.active&&forbidden.has(key(q))),seed+': active pickup on forbidden footprint');
  count++;total+=hs.length;
 }
 check(total===88&&count===32,'R489 campaign censuses plus Alarm Conduit and Iron Maw');
 const expectedTypes=['aegisLattice','alarmConduit','arcRune','arrows','blade','counterweight','crusher','echoSeal','embers','flameJet','gasVent','gloomPrism','ironMaw','runeMine','siphonGrate'];
 check(types.size===expectedTypes.length&&expectedTypes.every(type=>types.has(type)),'R492 full original and expanded gallery coverage: '+[...types].sort().join(','));
 console.log('R489 PASS',count,'composed worlds',total,'galleries',types.size,'distinct types; zero audited placement overlaps');

}
