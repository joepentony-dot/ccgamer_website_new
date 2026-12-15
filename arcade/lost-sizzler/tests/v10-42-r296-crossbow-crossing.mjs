import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const src=read("game-render.js"),systems=read("systems.js");
const cut=(source,a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i+1);assert.ok(i>=0&&j>i);return source.slice(i,j)};
const authoritative=new Function(cut(systems,"  function hazardCellState(","  function installDedicatedHazardRooms(")+"return hazardCellState")();
let calls=0,ops=[],depth=0,checks=0,visible=true,inView=true;
const ctx=new Proxy({save(){depth++},restore(){depth--},globalAlpha:1},{get(t,k){return t[k]??((...v)=>ops.push([k,...v]))}});
const C={tile:42},focus={},art={complete:true,naturalWidth:16,naturalHeight:16},assets={hazardCrossbowR286:art};
const state=(...v)=>{calls++;return authoritative(...v)};
const api=new Function("ctx","C","focus","lostSizzlerPixelAssets","tileInRenderView","visibleTo","ws","SYS","r286DrawArrowLane",cut(src,"function r292CrossbowCycle(","function r292CrossbowMount(")+cut(src,"function r296ArrowCrossingPlan(","function drawDedicatedHazards(")+"return {r296ArrowCrossingPlan,r296DrawArrowCrossing}")(ctx,C,focus,assets,()=>inView,()=>visible,(x,y)=>({x:x*C.tile,y:y*C.tile}),{hazardCellState:state},(...v)=>ops.push(["bolt",...v]));
const ok=(v,m)=>{assert.ok(v,m);checks++};
for(const [w,h] of [[1,1],[2,4],[11,8],[15,12]])for(const tile of [24,42,64]){
 C.tile=tile;const cells=[];for(let y=0;y<h;y++)for(let x=0;x<w;x++)cells.push(Object.freeze({x,y,group:y%4}));
 const hazard=Object.freeze({type:"arrows",cells:Object.freeze(cells),groups:4,period:2050,warningMs:780,activeMs:560,phase:0});
 const plan=api.r296ArrowCrossingPlan(hazard);ok(plan.length===w*h&&plan.filter(p=>p.left).length===h&&plan.filter(p=>p.right).length===h,"row ends");
 for(const still of [false,true])for(const elapsed of [0,779,780,1000,1339,1340,2050,2830,4100,6150,8200]){
  ops=[];calls=0;api.r296DrawArrowCrossing(hazard,elapsed,100,still);
  const active=cells.filter(c=>authoritative(hazard,c.x,c.y,elapsed).active);
  ok(calls===Math.min(h,4),"one lookup per visible group");
  ok(ops.filter(v=>v[0]==="drawImage").length===2*h,"two launchers per row");
  ok(ops.filter(v=>v[0]==="bolt").length===active.filter(c=>(c.x+c.y)%3!==2).length,"only active bolts");
  ok(depth===0,"balanced canvas");
 }
}
const broken={type:"arrows",cells:[{x:1,y:2,group:0},{x:3,y:2,group:0}]};
ok(api.r296ArrowCrossingPlan(broken).every(p=>p.left&&p.right),"gaps have separate mounts");
visible=false;calls=0;ops=[];api.r296DrawArrowCrossing(broken,0,0,false);ok(calls===0&&ops.length===0,"hidden cull");visible=true;
inView=false;api.r296DrawArrowCrossing(broken,0,0,false);ok(calls===0&&ops.length===0,"viewport cull");inView=true;
art.complete=false;ops=[];api.r296DrawArrowCrossing(broken,0,0,true);ok(!ops.some(v=>v[0]==="drawImage")&&depth===0,"decode fallback");
ok(src.includes('if(hazard.type==="arrows"){r296DrawArrowCrossing(hazard,elapsed,now,reduced);continue}'),"active renderer");
console.log("R296 crossbow row-end architecture and state budget PASS",checks);
