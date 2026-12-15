import assert from "node:assert/strict";
import fs from "node:fs";
const src=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const a=src.indexOf("const r323RegionalStone="),b=src.indexOf("function drawTilePerformance(",a);
assert.ok(a>=0&&b>a);
const api=new Function(src.slice(a,b)+"return {cell:r323RegionalCell,eligible:r323StoneEligible,wallOwner:r323WallOwner,palettes:r323RegionalStone}")();
const hash=c=>Array.from(c.data).join(","),identities=new Set();
let cells=0;
for(let floor=2;floor<=15;floor++){
 identities.add(hash(api.cell(floor,false,0)));
 for(const wall of [false,true])for(let v=0;v<5;v++){
  const c=api.cell(floor,wall,v);cells++;assert.equal(c.width,32);assert.equal(c.height,32);assert.equal(c.data.length,4096);
  assert.ok(c.data.every((n,i)=>i%4!==3||n===255));
  const values=c.data.filter((n,i)=>i%4!==3);assert.ok(Math.max(...values)<=170);assert.ok(Math.min(...values)>=16);
  assert.equal(hash(c),hash(api.cell(floor,wall,v)));
 }
 assert.ok(hash(api.cell(floor,false,0))!==hash(api.cell(floor,false,4)));
 assert.ok(hash(api.cell(floor,false,0))!==hash(api.cell(floor,true,0)));
}
assert.equal(identities.size,14);assert.equal(api.cell(1,false,0),null);
const ordinary={id:0},protectedRoom={id:1,sanctuary:true};
assert.equal(api.eligible(ordinary),true);
for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall","dedicatedHazard","bossRoom"])assert.equal(api.eligible({[key]:true}),false);
const w={map:[[1,1,1],[1,1,1],[1,0,1]],rooms:[ordinary,protectedRoom]};
assert.equal(api.wallOwner(w,1,1,null,()=>0),ordinary);
assert.equal(api.wallOwner(w,1,1,null,()=>1),null);
assert.equal(api.wallOwner(w,1,1,null,()=>-1),null);
w.map[1][0]=0;assert.equal(api.wallOwner(w,1,1,null,(w,x,y)=>x===0?1:0),null);
assert.equal((src.match(/const regional=r323DrawRegionalStone\(/g)||[]).length,4);
assert.ok(src.includes("r323StoneAtlas.clear()"));
console.log("R323 regional materials, protected walls and both render paths PASS",cells);
