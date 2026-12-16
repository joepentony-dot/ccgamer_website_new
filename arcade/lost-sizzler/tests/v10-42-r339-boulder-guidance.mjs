import assert from "node:assert/strict";
import fs from "node:fs";
const source=fs.readFileSync("arcade/lost-sizzler/js/game-render.js","utf8");
const cut=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j)};
const W={playerWalkable:(map,x,y)=>map[y]?.[x]===0};
const api=new Function("W",cut("function r326BoulderRoute(","function r326DrawBoulderRouteCell(")+cut("function r339BoulderGuidance(","function r339DrawBoulderGuidance(")+"return r339BoulderGuidance")(W);
for(const axis of ["x","y"])for(const sign of [-1,1]){
 const w={map:Array.from({length:12},()=>Array(12).fill(0))},h={enemies:[],blockingDecor:[],traps:[],chests:[],hazardRooms:[]};
 const start={x:2,y:2},end={...start,[axis]:9},from=sign>0?start:end,to=sign>0?end:start;
 const b={start,end,target:to,x:from.x,y:from.y,dx:axis==="x"?sign:0,dy:axis==="y"?sign:0,active:true,triggered:true,warningMs:1000};
 const p={...from,[axis]:from[axis]+sign*3};
 const full=api(b,w,h,p);assert.equal(full.lane.length,8);assert.equal(full.exits.length,2);
 assert.ok(full.exits.every(q=>q[axis]===p[axis]));
 const [a,z]=full.exits;w.map[a.y][a.x]=1;assert.deepEqual(api(b,w,h,p).exits,[z]);
 w.map[a.y][a.x]=0;
 for(const key of ["enemies","blockingDecor","traps","chests"]){
  h[key]=[{...a,active:true,alive:true,hp:1}];assert.deepEqual(api(b,w,h,p).exits,[z]);h[key]=[];
 }
 h.hazardRooms=[{cells:[a,z]}];assert.equal(api(b,w,h,p).exits.length,0);h.hazardRooms=[];
 b[axis]=from[axis]+sign*4;b.warningMs=0;
 const after=api(b,w,h,p);assert.equal(after.lane.length,4);assert.equal(after.exits.length,0);
 assert.equal(api({...b,cleared:true},w,h,p).lane.length,0);
 assert.equal(api({...b,triggered:false},w,h,p).lane.length,0);
 assert.equal(api({...b,dx:1,dy:1},w,h,p).lane.length,0);
}
assert.match(source,/r326DrawBoulderRoute\(b\);r339DrawBoulderGuidance\(b\);if\(b.cleared/);
assert.match(source,/LEAVE LANE/);
console.log("R339 live boulder lane and lateral exit guidance PASS");
