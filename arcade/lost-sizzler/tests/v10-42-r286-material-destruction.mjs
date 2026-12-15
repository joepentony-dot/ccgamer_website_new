// Execute real furniture damage and FX owners. Audio and particles are captured, not browser acceptance.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"../js");
const read=name=>fs.readFileSync(path.join(root,name),"utf8");
const play=read("game-play.js"),local=read("game-local-runtime.js"),render=read("game-render.js"),audio=read("audio.js");
const start=play.indexOf("function damageFurnitureAt("),end=play.indexOf("function projectileImpactFxAllowed",start);
assert.ok(start>=0&&end>start);
const damage=play.slice(start,end),fx=local.slice(local.indexOf("function r290FurnitureBurst("),local.indexOf("function floorItemNeedsSlot("));
assert.ok(fx);
assert.match(render,/q\.shape==="ceramic"\)\{ctx\.beginPath\(\);ctx\.moveTo/);
assert.match(audio,/potbreak:\(\)=>\{/);
const probe=new Function(`let checks=0;const eq=(v,m)=>{if(!v)throw Error(m);checks++};let host,world,shake=0,particles=[],sounds=[],loot=0,ambush=0,rings=[],labels=[],still=false,quality="rich",generic=0;const dungeonReducedMotion=()=>still,dungeonRenderQuality=()=>quality;const W={woodenObjectiveAt:()=>null},window={};const C={tile:42},P={gold:"#fc0",grey:"#888"},S={sfx:name=>sounds.push(name)},ring=(...v)=>rings.push(v),floatText=(...v)=>labels.push(v),burst=()=>{generic++},furnitureAmbush=()=>{ambush++;return false},furnitureItem=()=>loot++;\n`+fx+"\n"+damage+`
for(const [type,adopted] of [["pot",true],["crate",true],["barrel",true],["rack",true],["display",true],["crate",false]]){const d={id:"a",x:2,y:3,type,v286SceneryOnly:adopted,hp:1,maxHp:1};host={blockingDecor:[{...d}],revision:0};world={decor:[{...d}]};particles=[];sounds=[];rings=[];labels=[];shake=0;loot=0;ambush=0;eq(damageFurnitureAt(2,3,1),"accepted");eq(world.decor[0].destroyed&&host.blockingDecor.length===0,"destroy");const ceramic=type==="pot"&&adopted;eq(sounds[0]===(ceramic?"potbreak":"woodbreak"),"sound");eq(particles.length===(ceramic?20:26),"particle count");eq(particles.filter(p=>p.shape===(ceramic?"ceramic":type==="crate"?"crate-splinter":"splinter")).length===(ceramic?16:22)&&particles.filter(p=>p.shape==="furniture-dust").length===4,"material and dust");eq(shake===(ceramic?3:5),"shake");eq(rings.length===1&&labels.length===1,"effect");eq(loot===(adopted?0:1)&&ambush===(adopted?0:1),"reward policy");eq(!damageFurnitureAt(2,3,1),"no duplicate");eq(particles.length===(ceramic?20:26),"no duplicate FX")}
for(const type of ["crate","barrel","pot","rack"])for(still of [false,true])for(quality of ["rich","severe"])for(const preload of [0,239,240]){
 const d={id:"hit",x:2,y:3,type,v286SceneryOnly:true,hp:3,maxHp:3};
 host={blockingDecor:[{...d}],revision:0};world={decor:[{...d}]};particles=Array.from({length:preload},()=>({}));sounds=[];rings=[];labels=[];shake=0;loot=0;ambush=0;generic=0;
 eq(damageFurnitureAt(2,3,1),"hit accepted");
 eq(host.blockingDecor.length===1&&host.blockingDecor[0].hp===2&&world.decor[0].hp===2&&!world.decor[0].destroyed,"still solid");
 const count=type==="rack"?0:Math.min(240-preload,still||quality!=="rich"?2:6),fresh=particles.slice(preload);
 eq(fresh.length===count,"bounded impact particle count");
 eq(fresh.every(p=>p.shape===(type==="crate"?"crate-splinter":type==="pot"?"ceramic":"splinter")&&p.maxLife<=260&&p.size>0),"material-specific small chips");
 eq(fresh.every(p=>!still||p.spin===0),"reduced motion");
 eq(generic===(type==="rack"?1:0),"legacy fallback");
 eq(sounds.length===1&&sounds[0]==="woodhit"&&labels.length===1&&labels[0][2]==="CRACK!","one hit sound and label");
 eq(!rings.length&&!shake&&!loot&&!ambush&&host.revision===1,"no premature destruction rewards or shake");
}
return checks`)();
console.log(probe+" R286 material-specific destruction checks passed.");
