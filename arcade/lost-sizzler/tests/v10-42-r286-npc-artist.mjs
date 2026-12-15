import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {createHash} from "node:crypto";
const read=p=>fs.readFileSync(new URL("../"+p,import.meta.url));
const src=read("js/game-render.js").toString("utf8");
const bytes=read("assets/pixel/visual-overhaul/0x72/npc-original-v1.7.png");
assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),"54201200af9d1ce3be3208e2a9aeadc908cc7594");
assert.equal(bytes.readUInt32BE(16),512);assert.equal(bytes.readUInt32BE(20),512);
const start=src.indexOf("function r286NpcArtistRole("),end=src.indexOf("function drawMerchantNpc(",start);
assert.ok(start>=0&&end>start);
const art={complete:true,naturalWidth:512,naturalHeight:512},assets={npcArtistR286:art};
let q="rich",motion=false,now=0,depth=0,fail=false,ops=[],labels=[];
const ctx={save(){depth++},restore(){depth--},beginPath(){},ellipse(){},fill(){},translate(...v){ops.push(["translate",...v])},scale(...v){ops.push(["scale",...v])},drawImage(...v){if(fail)throw Error("decode");ops.push(["image",...v])}};
const focus={x:8,y:5},scope={window:{},ctx,lostSizzlerPixelAssets:assets,C:{tile:42},focus,performance:{now:()=>now},dungeonReducedMotion:()=>motion,dungeonRenderQuality:()=>q};
vm.createContext(scope);vm.runInContext(src.slice(start,end),scope);
const roles=[[{stage7NpcId:"quartermaster_bex"},"bex",68],[{stage7NpcId:"collector_nix"},"nix",292],[{stage7NpcId:"archivist_orin"},"orin",164],[{v142Alchemist:true},"alchemist",132],[{title:"FLOOR ALCHEMIST",stage7NpcId:"archivist_orin"},"alchemist",132],[{},"merchant",260]];
function probe(t,role,walk=false){ops=[];const before=JSON.stringify(t);const drawn=scope.drawR286NpcArtist(t,{x:100,y:200},"#fc0",role,walk);assert.equal(depth,0);assert.equal(JSON.stringify(t),before);return {drawn,ops:ops.slice()}}
for(const [input,role,row] of roles){const t={...input,x:4,y:5};assert.equal(scope.r286NpcArtistRole(t),role);
 for(const quality of ["rich","reduced","severe"])for(const reduced of [false,true])for(const size of [28,42,64]){q=quality;motion=reduced;scope.C.tile=size;focus.x=8;
  const frames=new Set();for(now=0;now<1120;now+=280){const a=probe(t,role);assert.equal(a.drawn,true);const draw=a.ops.find(v=>v[0]==="image");assert.equal(draw[1],art);assert.equal(draw[3],row);assert.equal(draw[4],16);assert.equal(draw[5],28);assert.equal(draw[7]+draw[9],200+size-2);frames.add(draw[2]);}
  assert.equal(frames.size,quality==="rich"&&!reduced?4:1);
 }
}
q="rich";motion=false;scope.C.tile=42;focus.x=2;
const flipped=probe({x:4},"bex");assert.ok(flipped.ops.some(v=>v[0]==="scale"&&v[1]===-1));
focus.x=8;const scout={x:4,y:5,id:"scout"};
for(const following of [true,false]){const frames=new Set();for(now=0;now<1120;now+=280){const result=probe(scout,"scout",following),draw=result.ops.find(v=>v[0]==="image");assert.equal(draw[3],36);assert.ok(draw[2]>=128&&draw[2]<192,"stationary scout idles");frames.add(draw[2])}assert.equal(frames.size,4)}
now=1200;assert.equal(scope.window.CCGRecordScoutMotion(scout,3,5,4,5,now),true);
const frames=new Set();for(now=1200;now<1440;now+=60){const draw=probe(scout,"scout",true).ops.find(v=>v[0]==="image");assert.equal(draw[3],36);assert.ok(draw[2]>=192&&draw[2]<256);frames.add(draw[2])}assert.equal(frames.size,4);
assert.ok(probe(scout,"scout",true).ops.find(v=>v[0]==="image")[2]<192,"walk expires");
now=1500;scope.window.CCGRecordScoutMotion(scout,5,5,4,5,now);motion=true;assert.equal(probe(scout,"scout",true).ops.find(v=>v[0]==="image")[2],192);
art.complete=false;assert.equal(probe({x:4},"bex").drawn,false);art.complete=true;
art.naturalHeight=16;assert.equal(probe({x:4},"bex").drawn,false);art.naturalHeight=512;
fail=true;assert.equal(probe({x:4},"bex").drawn,false);fail=false;
assert.equal(probe({x:4},"constructor").drawn,false);
assert.ok(src.includes('drawR286NpcArtist(t,s,col,r286NpcArtistRole(t))'));
assert.ok(src.includes('drawR286NpcArtist(r,s,P.green,"scout",Boolean(r.following))'));
assert.ok(src.includes('label(r.following?"SCOUT FOLLOWING":"TRAPPED SCOUT",s,P.green)'));
console.log("R286 artist merchant/Scout identity, source geometry, four frames, direction, reduced motion and fallback PASS");
