// Actual boulder presentation helpers, including all lane directions and reduced motion.
import fs from "node:fs";
import assert from "node:assert/strict";
const src=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8");
const start=src.indexOf("function r294BoulderVisualPhase("),end=src.indexOf("function drawBoulderTrap()",start);
assert.ok(start>=0&&end>start);
let checks=0,ops=[],stack=[];
const initial={globalAlpha:.73,shadowBlur:5,lineWidth:2,strokeStyle:"#abc",fillStyle:"#def",globalCompositeOperation:"lighter"};
const ctx=new Proxy({...initial,save(){stack.push(Object.fromEntries(Object.keys(initial).map(k=>[k,this[k]])))},restore(){Object.assign(this,stack.pop())}},{get(t,k){return t[k]??((...args)=>ops.push([k,...args]))}});
const C={tile:42},api=new Function("C","ctx",src.slice(start,end)+"return {r294BoulderVisualPhase,r294DrawBoulderWarning,r294DrawBoulderChips}")(C,ctx);
const ok=(v,m)=>{assert.ok(v,m);checks++},restored=()=>stack.length===0&&Object.keys(initial).every(k=>ctx[k]===initial[k]);
for(const tile of [16,24,42,64])for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]])for(const warningMs of [0,250,500,1000,1200])for(const still of [false,true]){
 C.tile=tile;const b=Object.freeze({dx,dy,warningMs,stepMs:155,moveMs:60}),s={x:20,y:30};ops=[];
 const m=api.r294BoulderVisualPhase(b);ok(m.warning===Math.min(1,warningMs/1000),"clamped countdown");ok(m.progress>0&&m.progress<1,"timer phase");
 ok(api.r294DrawBoulderWarning(s,b,still,500)===(warningMs>0),"warning only");
 ok(ops.filter(x=>x[0]==="stroke").length===(warningMs?4:0),"two double-stroked chevrons");
 if(warningMs){const points=ops.filter(x=>x[0]==="moveTo"||x[0]==="lineTo");ok(points.every(([,x,y])=>x>=s.x&&x<=s.x+tile&&y>=s.y&&y<=s.y+tile),"bounded warning");const [a,tip]=points;ok((tip[1]-a[1])*dx+(tip[2]-a[2])*dy>0,"forward direction");const bars=ops.filter(x=>x[0]==="fillRect");ok(Math.abs(bars[1][3]-tile*.68*m.warning)<.001,"countdown length")}
 ok(restored(),"warning state");
 for(const rich of [false,true]){ops=[];const enabled=!still&&rich&&!warningMs;ok(api.r294DrawBoulderChips(s.x+tile/2,s.y+tile/2,tile,b,still,rich)===enabled,"rolling fragments guard");ok(ops.filter(x=>x[0]==="fill").length===(enabled?4:0),"bounded debris");ok(restored(),"chip state")}
}
ok(!api.r294DrawBoulderWarning({x:0,y:0},{warningMs:1000},false,0),"no invalid lane");
ok(!api.r294DrawBoulderChips(0,0,42,{},false,true),"no invalid debris");
ok(src.includes("r294DrawBoulderWarning(s,b,reduced||!rich,performance.now())")&&src.includes("r294DrawBoulderChips(cx,cy,tile,b,reduced,rich)"),"active renderer routing");
console.log("R294 boulder presentation actual-source checks PASS",checks);
