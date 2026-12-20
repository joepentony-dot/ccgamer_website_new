import vm from 'node:vm';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const js=fileURLToPath(new URL('../js/',import.meta.url)), bundled=fileURLToPath(new URL('../../../qualification-baseline/',import.meta.url)),baseline=process.env.CCG_BASELINE||(fs.existsSync(path.join(bundled,'config.js'))?bundled:js);
const ctx=vm.createContext({window:{},localStorage:{getItem(){return null},setItem(){}}});
for(const [folder,f] of [[baseline,'config.js'],[baseline,'progression.js'],[js,'world.js'],[js,'v10-42-r7-room-objective-director.js'],[baseline,'v10-42-r8-breakable-interaction-director.js'],[js,'v10-42-r10-breakable-objective-runtime.js'],[js,'systems.js']])vm.runInContext(fs.readFileSync(path.join(folder,f),'utf8'),ctx,{filename:f});
const {CCGWorld:W,CCGSystems:SYS,CCGProgression:PGR,CCGLostSizzlerV142R7RoomObjectiveDirector:R7}=ctx.window;
for(const list of Object.values(R7.BREAKABLES))for(const kind of list)assert.doesNotMatch(kind,/drive|cassette|cartridge|modem|speaker|terminal|sid-crate|crt-|chip|cable/);
const render=fs.readFileSync(path.join(js,'game-render.js'),'utf8');
const mapping=vm.runInNewContext('('+render.match(/function r455RpgFurnitureType\(type\)\{[\s\S]*?\n\}/)[0]+')');
for(const type of ['terminal','console','oven','reactor','coil','speaker','driveBench','tapeStack','slotRack'])assert.notEqual(mapping(type),type);
for(const type of ['crate','pot','barrel','fireplace','pillar'])assert.equal(mapping(type),type);
let totals={placed:0,hidden:0,requiredHidden:0,requiredTotal:0,objectives:0};
for(let floor=1;floor<=15;floor++)for(let n=0;n<2;n++){
  const run=PGR.makeRun({seed:'R455-'+n+'-'+floor});run.floor=floor;ctx.run=run;
  const w=W.generate(PGR.floorSeed(run));w.floor=floor;const h=W.createHostState(w);SYS.decorate(w,h,run);W.reconcileSolidFurniture(w,h);h.v286NativeSceneryProps=new Set();W.placeWoodenObjectives(w,h);
  const occupied=new Set([...w.decor,...h.blockingDecor].filter(q=>!q.destroyed).map(q=>q.x+','+q.y)),forbidden=SYS.lootForbiddenCells(h);
  for(const r of h.v142BreakableInteractions.rooms){
    const p=h.v142RoomObjectives.plans.find(q=>q.roomId===r.roomId),type=p?.objective?.type;
    let targets=0;
    for(const o of r.props.values()){
      const k=o.x+','+o.y,req=(type==='cut-web-anchors'&&o.webbed)||(type==='break-bone-totems'&&/bone|burial|crypt|casket|urn|vase/.test(o.kind));
      if(req)totals.requiredTotal++;
      if(o.v293UnplacedWood){totals.hidden++;if(req)totals.requiredHidden++;continue}
      if(req)targets++;
      totals.placed++;assert(!occupied.has(k),'overlap '+k);assert(!forbidden.has(k),'hazard '+k);assert(W.woodenObjectiveAt(h,o.x,o.y),'missing physical owner '+k);occupied.add(k);
    }
    if(['cut-web-anchors','break-bone-totems'].includes(type)){totals.objectives++;assert(targets>=p.objective.targetCount,`F${floor} ${n} room ${r.roomId}: ${targets}/${p.objective.targetCount}`)}
  }
  console.log('F'+floor+' seed '+n+': '+h.v293WoodenObjectiveCells.size+' placed, '+h.v293UnplacedWoodCount+' omitted');
}
assert.equal(totals.requiredHidden,0);
const R10=ctx.window.CCGLostSizzlerV142R10BreakableObjectiveRuntime;
const prop={id:"web",kind:"web-sac",webbed:true,hp:2,x:3,y:3,v293UnplacedWood:true};
const room={key:"r455-impossible",roomId:99,props:new Map([["web",prop]])};
const plan={roomId:99,objective:{type:"cut-web-anchors",targetCount:2}};
const host={v142BreakableInteractions:{rooms:[room]},v142RoomObjectives:{plans:[plan]},v293WoodenObjectiveCells:new Map()};
R10.reconcilePlacement(host);
const unavailable=R10.materializeRoom(host,room);
assert(unavailable.unavailable);assert(plan.objective.v455Unavailable);assert.equal(unavailable.completed,false);
assert.equal(R10.reconcile(room,host).reward,null);
console.log('R455 PASS',totals);
