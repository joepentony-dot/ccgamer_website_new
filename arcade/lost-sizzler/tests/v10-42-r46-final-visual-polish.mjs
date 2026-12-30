import assert from "node:assert/strict";
import fs from "node:fs";

const root=new URL("../",import.meta.url);
const bootstrap=fs.readFileSync(new URL("js/v10-42-bootstrap.js",root),"utf8");
const visual=fs.readFileSync(new URL("js/v10-42-r46-final-visual-polish.js",root),"utf8");
const css=fs.readFileSync(new URL("css/v10-42-r46-final-visual-polish.css",root),"utf8");
const gameplay=fs.readFileSync(new URL("js/game-play.js",root),"utf8");
const version=JSON.parse(fs.readFileSync(new URL("version.json",root),"utf8"));

assert.match(version.build,/^V10\.42 r\d+$/,"feature contract requires the current V10.42 release family");
assert.match(version.cacheToken,/^\d{8}r\d+$/,"feature contract requires a valid current release cache token");
const r16=bootstrap.indexOf('v10-42-r16-environment-presentation.js');
const r46=bootstrap.indexOf('v10-42-r46-final-visual-polish.js');
const tutorial=bootstrap.indexOf('v10-42-tutorial-campaign.js');
assert.ok(r16>=0&&r46>r16&&tutorial>r46,"r46 visual polish must consume established environment metadata before later gameplay support modules");
assert.match(visual,/presentationOnly:true/);
for(const owner of ["simulationOwnership","collisionOwnership","combatOwnership","progressionOwnership","saveOwnership","economyOwnership"]){
  assert.match(visual,new RegExp(owner+":false"),owner+" must remain false");
}
assert.doesNotMatch(visual,/setInterval\(|requestAnimationFrame\(/,"final visual polish must not add a perpetual animation/polling loop");
assert.match(visual,/__ccgV142R46FinalVisual/,"r46 must wrap established render owners instead of replacing core rendering");
assert.match(visual,/v141R47PerformanceTier/,"r46 must read the established performance tier through body.dataset");
assert.match(css,/data-v141-r47-performance-tier="severe"/,"severe performance mode must disable nonessential visual framing");
assert.match(gameplay,/spawnPuzzleAmbush\(z\.roomId,p,1,"torch-fail"\)/,"wrong Level 3 directional inputs must spawn exactly one monster");
assert.doesNotMatch(gameplay,/spawnPuzzleAmbush\(z\.roomId,p,3\+Math\.min\(2,z\.failures\),"torch-fail"\)/);

console.log("Dungeon Carnage r46 final visual polish and Level 3 penalty contract passed.");


const renderer=fs.readFileSync(new URL("js/game-render.js",root),"utf8");
const start=visual.indexOf("  function entryNoticeRect("),end=visual.indexOf("  function drawViewFinish(",start);
assert.ok(start>=0&&end>start);
let now=1000,entered=0,enabled=true,first=true;
const player={id:"p"},profile={landmark:"ENTRY MARKER"},entries=new Map([["p",{at:1000,first:true}]]);
const api=new Function("active","roomProfile","noteEntry","entries","performance",visual.slice(start,end)+"\nreturn {entryNoticeRect,entryNoticeBounds}")(()=>enabled,()=>profile,()=>entered++,entries,{now:()=>now});
const box={x:20,y:30,w:640,h:480},desktop=api.entryNoticeRect(box,profile,1),mobile=api.entryNoticeRect(box,profile,1.6);
assert.equal(desktop.w,371.2);assert.equal(mobile.w,256);assert.equal(mobile.h,58);
assert.equal(api.entryNoticeBounds(player,box,1),null);assert.equal(entered,0);
const reserved=api.entryNoticeBounds(player,box,1.6);
assert.deepEqual(reserved,{x:27.5,y:37.5,w:160,h:36.25});assert.equal(entered,1);
// Landscape still uses the compact notice and reserves it in world coordinates.
assert.deepEqual(api.entryNoticeRect(box,profile,1.44),mobile);
assert.deepEqual(api.entryNoticeBounds(player,box,1.44),{
  x:box.x+12/1.44,y:box.y+12/1.44,w:256/1.44,h:58/1.44
});
assert.equal(api.entryNoticeBounds(player,box,1.2),null);
now=4100;assert.equal(api.entryNoticeBounds(player,box,1.6),null);now=1000;entries.get("p").first=false;assert.equal(api.entryNoticeBounds(player,box,1.6),null);entries.get("p").first=true;enabled=false;assert.equal(api.entryNoticeBounds(player,box,1.6),null);enabled=true;
assert.equal(api.entryNoticeRect({x:0,y:0,w:100,h:80},profile,1.6),null);
const labelStart=renderer.indexOf("function r286MobileLabelRect("),labelEnd=renderer.indexOf("function r286ReserveMobileLabel(",labelStart);
assert.ok(labelStart>=0&&labelEnd>labelStart);
const place=new Function("C",renderer.slice(labelStart,labelEnd)+"\nreturn r286MobileLabelRect")({tile:42});
const logical={x:20,y:30,w:400,h:300},occupied=[reserved,{x:195,y:150,w:34,h:49}];
let count=0;
for(let x=25;x<420;x+=13)for(let y=35;y<330;y+=11)for(const w of [55,100,220,280]){
 const rect=place({cx:x,y,w},logical,occupied);if(!rect)continue;
 assert.ok(rect.x>=logical.x+3&&rect.y>=logical.y+3&&rect.x+rect.w<=logical.x+logical.w-3&&rect.y+rect.h<=logical.y+logical.h-3);
 assert.ok(!occupied.some(o=>rect.x<o.x+o.w+2&&rect.x+rect.w+2>o.x&&rect.y<o.y+o.h+2&&rect.y+rect.h+2>o.y));count++;
}
assert.ok(count>2000);
assert.match(renderer,/entryNoticeBounds\?\.\(p,v,zoom\)/);
console.log("R286 mobile notice reservation and player-safe label placement PASS",count);

// Persist the source-executed camera isolation cases rather than relying on
// one-off viewport exercises. Memory and split-screen take precedence.
const camStart=renderer.indexOf("function dungeonCameraZoom("),camEnd=renderer.indexOf("// A single gradient",camStart);
assert.ok(camStart>=0&&camEnd>camStart);
const cameraFactory=new Function("p2","W","world","host","window","document","C",renderer.slice(camStart,camEnd)+"\nreturn dungeonCameraZoom");
const camCases=[
 [540,320,true,true,false,false,1.44],[568,320,true,true,false,false,1.44],
 [844,390,true,true,false,false,1.44],[915,412,true,false,false,false,1.44],
 [390,844,true,true,false,false,1.6],[320,568,true,true,false,false,1.6],
 [844,390,true,true,true,false,1],[390,844,true,true,true,false,1],
 [844,390,true,true,false,true,1],[390,844,true,true,false,true,1]
];
for(const [width,height,touch,coarse,memory,split,expected] of camCases){
 const camera=cameraFactory(split?{}:null,{roomAt:()=>0},{rooms:[{w:5,h:5}]},{memoryPuzzle:memory?{roomId:0,solved:false}:null},{innerWidth:width,innerHeight:height,matchMedia:()=>({matches:coarse})},{body:{classList:{contains:()=>touch},dataset:{}},fullscreenElement:null},{tile:42});
 assert.equal(camera({w:600,h:400},{x:1,y:1}),expected,"camera "+[width,height,memory,split].join("/"));
}
console.log("R514 camera landscape, portrait, memory and split-screen isolation PASS",camCases.length);
