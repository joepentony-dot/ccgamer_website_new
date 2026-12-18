import fs from "node:fs";
import assert from "node:assert/strict";
const s=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const i=s.indexOf("const artistStone=regional||Number(run?.floor||1)"),j=s.indexOf("if(roomId<0)drawCorridorDetail",i);
assert.ok(i>=0&&j>i);
let checks=0;const ok=(v,m)=>{assert.ok(v,m);checks++};
for(const floor of [1,2,5,15])for(const regional of [false,true])for(const threshold of [false,true])for(const artist of [false,true])for(const biome of [false,true])for(const fallback of [false,true])for(const tile of [24,42,64]){
 const ops=[],calls=[],ctx={globalAlpha:.7,drawImage(){ops.push("bitmap")},fillRect(){ops.push("fill")},strokeRect(){ops.push("stroke")}};
 const env={regional,run:{floor},s:{x:5,y:9},room:{},h:12345,drawR246Stone:()=>artist,r286DrawQuietTechFloor:()=>false,drawDungeonBiomeFloorR205:()=>biome,drawDungeonBiomeFloorR207:()=>false,drawDungeonPremiumFlagstone:()=>{calls.push("threshold");return floor===1&&threshold},floorArt:{complete:fallback,naturalWidth:42},C:{tile},ctx,applyFloorTilePalette:()=>calls.push("palette")};
 new Function(...Object.keys(env),s.slice(i,j))(...Object.values(env));
 const baked=regional||(floor!==1&&artist)||biome||(floor===1&&threshold);
 ok(ops.filter(x=>x==="fill"||x==="stroke").length===(baked?0:8),"no duplicate overlay on authored art");
 ok(ops.filter(x=>x==="bitmap").length===(!baked&&fallback?1:0),"fallback unchanged");
 ok(ctx.globalAlpha===.7&&calls.join(",")===(regional?"threshold":"threshold,palette"),"palette and canvas alpha preserved");
}
console.log("R296 Floor 1 redundant flagstone overlay elimination PASS",checks);
