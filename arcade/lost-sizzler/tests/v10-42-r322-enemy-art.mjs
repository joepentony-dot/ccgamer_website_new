import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const a=source.indexOf("const r322EnemyPalettes="),b=source.indexOf("function drawPunyEnemySprite(",a);
assert.ok(a>=0&&b>a);
const api=new Function(source.slice(a,b)+"return {cell:r322EnemyCell,palettes:r322EnemyPalettes,artKind:r329EnemyArtKind}")();
const kinds=Object.keys(api.palettes),hash=cell=>Array.from(cell.pixels).join(",");
const identities=new Set(),states=["idle","move","attack","hurt","death"];
let frames=0;
for(const kind of kinds){
 const base=api.cell(kind,0,"idle",0);identities.add(hash(base));
 for(const row of [0,2,4,6])for(const state of states)for(let f=0;f<(state==="attack"?4:state==="hurt"||state==="death"?3:2);f++){
  const c=api.cell(kind,row,state,f);frames++;
  assert.equal(c.width,28);assert.equal(c.height,30);assert.equal(c.pixels.length,840);
  assert.ok(c.pixels.filter(x=>x>0).length>60);assert.ok(c.pixels.every(x=>x<c.colours.length));
  assert.equal(hash(c),hash(api.cell(kind,row,state,f)));
 }
 assert.ok(hash(base)!==hash(api.cell(kind,4,"idle",0)));
 assert.ok(hash(api.cell(kind,0,"move",0))!==hash(api.cell(kind,0,"move",1)));
 assert.ok(hash(api.cell(kind,0,"attack",0))!==hash(api.cell(kind,0,"attack",2)));
 assert.ok(hash(api.cell(kind,0,"death",2))!==hash(base));
 const right=api.cell(kind,2,"idle",0),left=api.cell(kind,6,"idle",0);
 for(let y=0;y<30;y++)for(let x=0;x<28;x++)assert.equal(right.pixels[y*28+x],left.pixels[y*28+27-x]);
}
const required=["sigilWarden","floorGuardian","eliteChampion","scout","hunter","ranger","hexMage","berserker","bombardier","wraith","shieldKnight","shieldKnightBroken","spider","skeleton","root","firebreather","stoneGolem","graveMoth","caveToad","bloodLeech","sporecap","cofferMimic","cofferMimicDormant","boneHound","shellbackBeetle","shellbackOpen","carrionRat","stormIdol","copperScorpion","runeSiphon","wardingAcolyte","ashSalamander","frostWeaver","lanternRevenant"];
assert.deepEqual(kinds.slice().sort(),required.slice().sort(),"All original RPG and specialist species are present");
assert.equal(identities.size,required.length,"Every combat identity retains distinct original cell geometry");
assert.equal(api.cell("unknown",0,"idle",0),null);
for(const [e,k] of [[{exitWarden:true},"sigilWarden"],[{guardian:true},"floorGuardian"],[{champion:true},"eliteChampion"],[{kind:"scout"},"scout"],[{kind:"hunter"},"hunter"],[{kind:"ranger"},"ranger"]])assert.equal(api.artKind(e),k);
assert.equal(api.artKind({kind:"ghost",r299Role:"wraith"}),"wraith");
assert.equal(api.artKind({kind:"ghost"}),"ghost");
assert.equal(api.artKind({kind:"hexMage"}),"hexMage");
assert.equal(api.artKind({kind:"knight",r299Role:"shield",r302ShieldCharges:3}),"shieldKnight");
assert.equal(api.artKind({kind:"knight",r299Role:"shield",r302ShieldCharges:0}),"shieldKnightBroken");
assert.equal(api.artKind({kind:"knight"}),"knight");
assert.ok(source.includes("r299Role:q.r299Role"));
assert.ok(fs.readFileSync(new URL("../js/game-local-runtime.js",import.meta.url),"utf8").includes("r299Role:e.r299Role,r302ShieldCharges:e.r302ShieldCharges,followerKind:"));
assert.ok(source.includes("if(r322DrawEnemy(e,cx,cy))return true;"));
assert.ok(source.includes('source:"r322-original"'));
console.log("R322 original pixel cell geometry, directional/animation variants PASS",frames);
