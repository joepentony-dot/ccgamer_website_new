import fs from "node:fs";
import assert from "node:assert/strict";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const system=read("systems.js"),render=read("game-render.js");
const extract=(src,a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);assert.ok(i>=0&&j>i);return src.slice(i,j)};
const cell=new Function(extract(system,"function r297BladeBankCell(","function installDedicatedHazardRooms(")+"return r297BladeBankCell")();
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
for(let w=6;w<=30;w++)for(let h=5;h<=24;h++){
 const room={x:2,y:3,w,h},cells=[];
 for(let y=4;y<3+h;y++)for(let x=3;x<2+w;x++)if(cell(room,x,y))cells.push({x,y});
 const length=w>=h?w-1:h-1,breadth=w>=h?h-1:w-1;
 ok(cells.length>0&&cells.length<=3*(breadth-2),"bounded blade banks");
 ok(cells.length<(w-1)*(h-1)/2,"majority safe floor");
 for(const c of cells)ok(c.x>3&&c.y>4&&c.x<2+w-1&&c.y<3+h-1,"safe perimeter");
 const banks=[...new Set(cells.map(c=>w>=h?c.x:c.y))].sort((a,b)=>a-b);
 ok(banks.length<=3,"limited banks");
}
const wind=new Function(extract(render,"function r286WindLane(","function drawWindyCorridor(")+"return r286WindLane")();
for(const tile of [28,42,64])for(let n=0;n<3;n++)for(let x=0;x<20;x++){
 const a=wind(x,n,tile,0,false),b=wind(x,n,tile,500,false),c=wind(x,n,tile,0,true),d=wind(x,n,tile,500,true);
 ok(a.x!==b.x||a.bend!==b.bend,"world-space animated wind");
 ok(JSON.stringify(c)===JSON.stringify(d),"reduced motion static");
 ok(a.opacity>=.68&&c.opacity>=.5,"readable streak");
}
ok(render.includes("still=dungeonReducedMotion(),now=still?0:performance.now(),tile=C.tile"),"adaptive quality must not freeze wind");
console.log("R297 blade layout and wind motion PASS",checks);
