// R293 generated wooden-container collision, destruction and global connectivity.
import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const names=["config.js","world.js","progression.js","systems.js","v10-42-r7-room-objective-director.js","v10-42-r8-breakable-interaction-director.js"];
const core=read("game-core.js"),a=core.indexOf("function r286AdoptScenery("),b=core.indexOf("function startWorld(",a);
assert.ok(a>=0&&b>a);
const result=new Function("const window={};const localStorage={getItem(){return null},setItem(){},removeItem(){}};let run=null;\n"+names.map(read).join("\n")+"\nconst W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems,R8=window.CCGLostSizzlerV142R8BreakableInteractionDirector;\n"+core.slice(a,b)+"let placed=0,expected=0,unplaced=0,lost=0,failures=[],checked=0,checks=0;const step=[[1,0],[-1,0],[0,1],[0,-1]],key=(x,y)=>x+\",\"+y;\nfunction flood(world,host,wood){const blocked=new Set((host.blockingDecor||[]).map(q=>key(q.x,q.y)));if(wood)for(const k of host.v293WoodenObjectiveCells.keys())blocked.add(k);const queue=[[world.start.x,world.start.y]],seen=new Set([key(...queue[0])]);for(let i=0;i<queue.length;i++){const [x,y]=queue[i];for(const [dx,dy] of step){const nx=x+dx,ny=y+dy,k=key(nx,ny);if(!seen.has(k)&&world.map[ny]?.[nx]===0&&!blocked.has(k)){seen.add(k);queue.push([nx,ny]);}}}return seen}\nfor(let floor=1;floor<=15;floor++)for(let seed=0;seed<6;seed++){run=PGR.makeRun({difficulty:\"arcade\",seed:\"r293-container-\"+seed});run.floor=floor;const world=W.generate(PGR.floorSeed(run));world.floor=floor;const host=W.createHostState(world);SYS.decorate(world,host,run);W.reconcileSolidFurniture(world,host);r286AdoptScenery(world,host,run,\"solo\");const before=flood(world,host,false);expected+=(host.v142BreakableInteractions?.rooms||[]).reduce((sum,rr)=>sum+[...rr.props.values()].filter(p=>!p.destroyed&&!host.v286NativeSceneryProps?.has(p)&&/(?:^|[-_])(?:crate|box|barrel|cask)$/.test(p.kind)).length,0);placed+=W.placeWoodenObjectives(world,host);unplaced+=host.v293UnplacedWoodCount;const after=flood(world,host,true);const missing=[...before].filter(k=>!after.has(k)&&!host.v293WoodenObjectiveCells.has(k));checked+=before.size;lost+=missing.length;if(missing.length||host.v293UnplacedWoodCount)failures.push({floor,seed,count:missing.length,unplaced:host.v293UnplacedWoodCount,sample:missing.slice(0,3)});for(const entries of host.v293WoodenObjectiveCells.values())for(const {prop,room} of entries){if(W.walkable(world.map,prop.x,prop.y,host))throw Error(\"not solid\");while(prop.hp>1){const hit=R8.damageBreakable(room,prop.id,1);if(!hit.changed||hit.destroyed||W.walkable(world.map,prop.x,prop.y,host))throw Error(\"partial\");checks++}const before=room.destroyedCount;const hit=R8.damageBreakable(room,prop.id,1);if(!hit.destroyed||room.destroyedCount!==before+1||!W.walkable(world.map,prop.x,prop.y,host))throw Error(\"destroy\");const next=R8.damageBreakable(room,prop.id,1);if(next.changed||next.reward||room.destroyedCount!==before+1)throw Error(\"duplicate\");checks+=3;}}\nreturn {placed,expected,unplaced,checked,lost,failures,checks};")();
assert.equal(result.unplaced,0,JSON.stringify(result.failures));
assert.equal(result.lost,0,JSON.stringify(result.failures));
assert.ok(result.expected>0,"Generated test must contain actual wooden props");
assert.equal(result.placed,result.expected,"Every eligible wooden prop must be placed; exact counts may vary with generated layouts");
console.log("R293 wooden container topology and destruction PASS",JSON.stringify(result));


/* Canonical weapon damage owner must use the same room prop, not a duplicate HP record. */
{
 const browser={CCG_CONFIG:{worldWidth:12,worldHeight:12}};
 new Function("window",read("world.js"))(browser);
 browser.CCGLostSizzlerV142R7RoomObjectiveDirector={hash32:()=>0};
 new Function("window",read("v10-42-r8-breakable-interaction-director.js"))(browser);
 const W=browser.CCGWorld,R8=browser.CCGLostSizzlerV142R8BreakableInteractionDirector;
 const room=R8.materializePlan({roomId:0,saveKey:"r293-real-damage",breakables:[{id:"box",kind:"storage-box",x:4,y:4,durability:2,lootChance:1}]});
 const prop=room.props.get("box"),world={map:Array.from({length:12},()=>Array(12).fill(0)),decor:[]};
 const host={blockingDecor:[],doors:[],v293WoodenObjectiveCells:new Map([["4,4",[{room,prop}]]]),revision:0};
 const play=read("game-play.js"),i=play.indexOf("function damageFurnitureAt("),j=play.indexOf("function projectileImpactFxAllowed(",i);
 assert.ok(i>=0&&j>i);
 const sounds=[],damage=new Function("W","window","world","host","S",play.slice(i,j)+"return damageFurnitureAt")(W,browser,world,host,{sfx:s=>sounds.push(s)});
 assert.equal(W.walkable(world.map,4,4,host),false);
 assert.equal(damage(4,4,1),true);assert.equal(prop.hp,1);assert.equal(W.walkable(world.map,4,4,host),false);
 assert.equal(damage(4,4,1),true);assert.equal(prop.destroyed,true);assert.equal(W.walkable(world.map,4,4,host),true);
 assert.equal(room.destroyedCount,1);assert.equal(R8.state.rewards,1);
 assert.equal(damage(4,4,1),false);assert.equal(room.destroyedCount,1);assert.equal(R8.state.rewards,1);
 assert.equal(host.revision,2);assert.deepEqual(sounds,["woodhit","woodbreak"]);
 assert.equal(host.blockingDecor.length,0,"No duplicate HP owner");
 assert.equal(host.items.length,1,"R8 reward delivered as a real pickup");
 assert.equal(host.items[0].kind,"ammo");
 assert.equal(host.items[0].active,true);
 assert.deepEqual([host.items[0].x,host.items[0].y],[4,4]);
 // Test all five native reward focus mappings, including duplicate protection.
 const cases=[["equipment","loot","armour"],["artefact","loot","artefact"],["dossier","loot","artefact"],["supplies","potion",null],["coins","credits",null]];
 for(const [focus,kind,lootKind] of cases){
   const rr=R8.materializePlan({roomId:1,saveKey:"r293-reward-"+focus,objective:{rewardFocus:focus,rewardTier:3},breakables:[{id:"box",kind:"storage-box",x:5,y:5,durability:1,lootChance:1}]});
   const p=rr.props.get("box");host.v293WoodenObjectiveCells.set("5,5",[{room:rr,prop:p}]);
   const before=host.items.length;assert.equal(damage(5,5,1),true);
   assert.equal(host.items.length,before+1);const item=host.items.at(-1);
   assert.equal(item.kind,kind);assert.equal(item.loot?.kind||null,lootKind);
   assert.deepEqual([item.x,item.y],[5,5]);assert.equal(item.active,true);
   assert.equal(damage(5,5,1),false);assert.equal(host.items.length,before+1);
 }
 const empty=R8.materializePlan({roomId:1,saveKey:"r293-no-reward",breakables:[{id:"box",kind:"crate",x:6,y:5,durability:1,lootChance:0}]});
 host.v293WoodenObjectiveCells.set("6,5",[{room:empty,prop:empty.props.get("box")}]);
 const count=host.items.length;assert.equal(damage(6,5,1),true);assert.equal(host.items.length,count);

}
