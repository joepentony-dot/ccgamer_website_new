import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const render=read("game-render.js"),systems=read("systems.js");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
let checks=0;
const ok=(v,m)=>{assert.ok(v,m);checks++};
const md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const browser={CCG_CONFIG:{worldWidth:180,worldHeight:12}};
new Function("window",read("world.js"))(browser);
const generate=new Function("C","cell","md","W",cut(systems,"const furnitureByTheme=","  function installBoulderTrap(")+"return decorateFurniture")({dungeon:{furnitureMin:4,furnitureMax:5}},(x,y)=>x+","+y,md,browser.CCGWorld);
for(const floor of [1,2,5,10,15]){
 const rooms=Array.from({length:12},(_,id)=>({id,x:id*14+1,y:1,w:10,h:8,optional:true,theme:["MOSS_CRYPT","HIGH_SCORE_CRYPT","TREASURE_VAULT"][id%3],sanctuary:id===0,dedicatedHazard:id===1,sigilRoom:id===2}));
 const map=Array.from({length:12},()=>Array(180).fill(1));
 for(const r of rooms)for(let y=r.y+1;y<r.y+r.h;y++)for(let x=r.x+1;x<r.x+r.w;x++)map[y][x]=0;
 const doors=rooms.map(r=>({x:r.x+5,y:r.y,roomId:r.id})),world={rooms,map,startRoomId:-1,exitRoomId:-2,wallLights:[{x:rooms[3].x+1,y:3,roomId:3}]},host={doors};
 generate(world,host,rooms,new Set(),{floor});
 const lights=world.decor.filter(d=>d.type==="candleSconce"),statues=world.decor.filter(d=>d.type==="statue");
 ok(statues.length<=4,"floor monument budget");ok(lights.length>0,"some rooms receive lanterns");
 for(const r of rooms){
  ok(statues.filter(d=>d.roomId===r.id).length<=1,"one statue per room");
  ok(lights.filter(d=>d.roomId===r.id).length<=1,"one decorative light per room");
 }
 for(const d of lights){
  ok(d.roomId>3&&!d.blocking,"no redundant or protected lighting");
  ok(doors.every(o=>md(o,d)>2),"door clearance");
  ok([[0,-1],[0,1],[-1,0],[1,0]].some(([dx,dy])=>map[d.y+dy]?.[d.x+dx]===1),"wall-backed");
  ok(!host.blockingDecor.some(o=>o.id===d.id),"nonblocking light");
 }
 for(const d of statues)ok(host.blockingDecor.some(o=>o.id===d.id),"monument collision owner");
}
let depth=0,ops=[];
const ctx=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--}},{get(t,k){return t[k]??((...v)=>ops.push([k,...v]))}});
const art={complete:true,naturalWidth:320,naturalHeight:320},fixture={complete:true,naturalWidth:128,naturalHeight:16};
const d={type:"statue",x:3,y:4},extra={type:"statue",x:5,y:4},world={rooms:[{theme:"IRON_KEEP"}],decor:[d,extra]},C={tile:42};
const api=new Function("ctx","world","C","W","lostSizzlerPixelAssets","r290ArchitectureFootprint","r290DrawStonePlinth","r269FixtureReady","r290FixtureGlow",cut(render,"function r241MonumentRect(","// R239: preserve original artist column")+cut(render,"function r269LightColumn(","function r291WallEmber(")+cut(render,"function r269DrawDecorLight(","// R286 visual review")+"return {drawR241Monument,r269DrawDecorLight}")(ctx,world,C,{roomAt:()=>0},{enemyCreatureAtlas:art,fixturesR269:fixture},()=>true,()=>{},()=>true,()=>{});
ok(api.drawR241Monument(d,{x:0,y:0},0),"sentinel drawn");ok(ops.some(v=>v[0]==="drawImage"&&v[2]===1&&v[3]===129),"original knight cell");ops=[];
ok(api.drawR241Monument(extra,{x:0,y:0},0),"surplus shield memorial");ok(!ops.some(v=>v[0]==="drawImage")&&ops.some(v=>v[0]==="fill"),"no repeated statue bitmap");
world.rooms[0].theme="MOSS_CRYPT";ops=[];api.drawR241Monument(d,{x:0,y:0},0);ok(ops.some(v=>v[0]==="drawImage"&&v[3]===65),"crypt guardian cell");
art.complete=false;ops=[];ok(api.drawR241Monument(d,{x:0,y:0},0)&&!ops.some(v=>v[0]==="drawImage"),"fallback shield");
const lamp=(time,animate)=>{ops=[];api.r269DrawDecorLight({x:0,y:0},2,time,animate,false,true);return JSON.stringify(ops)};
ok(lamp(0,false)===lamp(500,false),"static accessibility lantern");
ok(lamp(0,true)!==lamp(500,true),"animated enclosed flame");ok(depth===0,"balanced canvas");
console.log("R296 deliberate lantern placement and dungeon monuments PASS",checks);
