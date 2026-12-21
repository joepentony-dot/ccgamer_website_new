import fs from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const read=n=>fs.readFileSync(new URL('../js/'+n,import.meta.url),'utf8');
const C={worldWidth:48,worldHeight:28,dungeon:{furnitureMin:8,furnitureMax:8}};
const ctx=vm.createContext({window:{CCG_CONFIG:C,CCGProgression:{}},C});
vm.runInContext(read('world.js'),ctx);ctx.W=ctx.window.CCGWorld;
vm.runInContext(read('systems.js'),ctx);ctx.SYS=ctx.window.CCGSystems;
const {W,SYS}=ctx;
const rooms=[{id:0,x:2,y:2,w:8,h:8},{id:1,x:13,y:2,w:12,h:12},{id:2,x:29,y:2,w:12,h:12,skeletonHorde:true,dangerous:true}];
const map=Array.from({length:C.worldHeight},()=>Array(C.worldWidth).fill(1));
for(const r of rooms)for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)map[y][x]=0;
for(let x=10;x<=29;x++)map[7][x]=0;
const world={map,rooms,startRoomId:0,exitRoomId:0,start:{x:5,y:5},exit:{x:6,y:6},decor:[],wallLights:[]};
const kinds=['overgrown-pot','root-casket','archive-cache','sigil-vessel','weapon-stand','drive-rack','rune-urn','crystal-plinth','fallen-statue','rain-barrel','rotted-crate','slag-pot'];
const make=(id,kind)=>({id,kind,x:17,y:5,hp:2,maxHp:2,destroyed:false});
const ordinary=kinds.map((kind,i)=>make('obj'+i,kind)),bone=['bone-pile','burial-urn','root-casket'].map((kind,i)=>make('bone'+i,kind));
const rr=(roomId,props)=>({roomId,props:new Map(props.map(p=>[p.id,p]))});
const host={v142BreakableInteractions:{rooms:[rr(1,ordinary),rr(2,bone)]},v142RoomObjectives:{plans:[{roomId:1,objective:{type:'clear-room'}},{roomId:2,objective:{type:'break-bone-totems'}}]},blockingDecor:[],items:[{x:18,y:3}],doors:[{x:13,y:7,open:true}],hazardRooms:[{cells:[{x:14,y:2},{x:15,y:2}]}],boulderTrap:{start:{x:16,y:3},end:{x:20,y:3}},sequenceTorchPuzzle:{torches:[{x:13,y:4}]}};
assert.equal(W.placeWoodenObjectives(world,host),15);assert.equal(host.v293UnplacedWoodCount,0);
const reserved=SYS.lootForbiddenCells(host),seen=new Set();
for(const p of [...ordinary,...bone]){
 const key=p.x+','+p.y;assert.ok(!seen.has(key));seen.add(key);assert.ok(!reserved.has(key));
 assert.equal(W.woodenObjectiveAt(host,p.x,p.y).prop,p);
 assert.equal(W.playerWalkable(map,p.x,p.y,host),false);
}
for(const p of bone)assert.equal(W.roomAt(world,p.x,p.y),2);
assert.ok(!seen.has('13,4'),'torch sequence reserved');assert.ok(!seen.has('18,3'),'loot tile reserved');
assert.ok(W.playerWalkable(map,13,7,host),'doorway remains passable');
const target=ordinary.find(p=>p.kind==='overgrown-pot');
target.destroyed=true;target.hp=0;assert.equal(W.woodenObjectiveAt(host,target.x,target.y),null);assert.equal(W.playerWalkable(map,target.x,target.y,host),true);
// Native table and ceramic generation use purpose-based placement and one collision record.
const src=read('systems.js'),piece=src.slice(src.indexOf('  const furnitureByTheme='),src.indexOf('  function installBoulderTrap('));
vm.runInContext('const cell=(x,y)=>x+"," +y;const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);'+piece,ctx);
const r={id:0,x:4,y:4,w:13,h:12,theme:'MOSS_CRYPT'};
const m=Array.from({length:C.worldHeight},()=>Array(C.worldWidth).fill(1));for(let y=r.y;y<=r.y+r.h;y++)for(let x=r.x;x<=r.x+r.w;x++)m[y][x]=0;
const w={map:m,rooms:[r],wallLights:[],startRoomId:0,exitRoomId:0};
const h={doors:[],generators:[],arenas:[],timedRooms:[]};
ctx.decorateFurniture(w,h,w.rooms,new Set(),{floor:1,seed:'r454'});
const pots=w.decor.filter(d=>d.type==='pot');assert.ok(pots.length);
for(const p of pots){assert.equal(p.hp,1);assert.ok(h.blockingDecor.some(b=>b.id===p.id&&b.hp===1));assert.equal(W.playerWalkable(m,p.x,p.y,h),false);}
assert.ok(!w.decor.some(d=>['terminal','console','oven'].includes(d.type)));
const core=read('game-core.js'),render=read('game-render.js'),play=read('game-play.js');
assert.ok(core.includes('host.v286NativeSceneryProps=new Set();'));assert.ok(!core.includes('if(r286AdoptScenery(world,host,run,playMode))'));
assert.ok(render.includes('d.type!=="pot"&&!d.v286SceneryOnly'));assert.ok(play.includes('const ceramic=blocker.type==="pot"'));
// Run the actual native damage function: the intact pot blocks, breaks
// in one strike, becomes passable, and cannot be destroyed twice.
const actual=play.slice(play.indexOf('function damageFurnitureAt('),play.indexOf('function projectileImpactFxAllowed('));
const pot=pots[0],sounds=[],effects=[];
Object.assign(ctx,{world:w,host:h,S:{sfx:q=>sounds.push(q)},P:{grey:'grey',gold:'gold'},shake:0,floatText(){},onFX:q=>effects.push(q),furnitureAmbush:()=>false,furnitureItem:()=>false});
vm.runInContext(actual,ctx);
assert.equal(ctx.damageFurnitureAt(pot.x,pot.y,1),true);
assert.equal(pot.destroyed,true);assert.equal(pot.hp,0);assert.equal(W.playerWalkable(m,pot.x,pot.y,h),true);
assert.equal(ctx.damageFurnitureAt(pot.x,pot.y,1),false);
assert.deepEqual(sounds,['potbreak']);assert.equal(effects[0].material,'ceramic');
console.log('R454 15 R8 physical furnishings, native ceramic generation, reserved-cell and destruction contract PASS');
