import fs from "node:fs";
const s=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8"),a=s.indexOf("function r286CountArtistCell("),b=s.indexOf("function drawPlayerResources(",a);
if(a<0||b<=a)throw Error("Missing Count artist renderer");
const n=new Function("\nlet n=0,depth=0,ops=[],now=0,quality=\"rich\",reduced=false,visible=true,fail=false;\nconst check=(v,m)=>{if(!v)throw Error(m+\" \"+n);n++};\nconst art={complete:true,naturalWidth:512,naturalHeight:512},lostSizzlerPixelAssets={npcArtistR286:art};\nconst ctx=new Proxy({save(){depth++},restore(){depth--},drawImage(...v){if(fail)throw Error(\"decode\");ops.push([\"artist\",...v])}},{get(t,k){return t[k]??((...v)=>ops.push([k,...v]))},set(t,k,v){ops.push([k,v]);t[k]=v;return true}});\nconst C={tile:42,stalker:{name:\"Count Loadula\"}},P={purple:\"#ac8fdd\",red:\"#f33\",gold:\"#fc3\"},focus={},host={stalker:Object.freeze({awake:true,x:3,y:4,vulnerableMs:0})},visibleTo=()=>visible,ws=(x,y)=>({x:x*42,y:y*42}),performance={now:()=>now},dungeonRenderSevere=()=>quality===\"severe\",dungeonRenderQuality=()=>quality,dungeonReducedMotion=()=>reduced,px=(...v)=>ops.push([\"px\",...v]),label=(...v)=>ops.push([\"label\",...v]),drawTransientHealth=(...v)=>ops.push([\"health\",...v]);\n"+s.slice(a,b)+"\nfor(const q of [\"rich\",\"reduced\",\"severe\"])for(const rm of [true,false])for(const vulnerable of [false,true]){\n quality=q;reduced=rm;host.stalker=Object.freeze({awake:true,x:3,y:4,vulnerableMs:vulnerable?100:0});\n const before=JSON.stringify(host.stalker),still=q!==\"rich\"||rm;\n for(now=0;now<1600;now+=40){\n  ops=[];drawStalker();\n  const call=ops.find(v=>v[0]===\"artist\");\n  check(call&&call.slice(2,6).join(\",\")===[368+(still?0:Math.floor(now/180)%4)*16,225,16,23].join(\",\"),\"original frame\");\n  check(call.slice(6).join(\",\")===\"-20,-36,40,57.5\",\"aspect\");\n  check(depth===0,\"balanced\");\n  check(ops.some(v=>v[0]===\"label\"&&v[1]===\"COUNT LOADULA\"+(vulnerable?\" — VULNERABLE\":\"\")),\"ward cue\");\n  check(ops.some(v=>v[0]===\"health\")===vulnerable,\"health cue\");\n  check(JSON.stringify(host.stalker)===before,\"no mutation\");\n }\n}\nvisible=false;ops=[];drawStalker();check(!ops.length,\"visibility\");visible=true;\nfail=true;ops=[];drawStalker();check(!ops.some(v=>v[0]===\"artist\")&&ops.some(v=>v[0]===\"px\"&&v[5]===18&&v[6]===12)&&depth===0,\"fallback\");\nreturn n;\n")();
console.log("R286 Count Loadula original artist frames PASS",n);

{
 const code=s.slice(s.indexOf("function r286CountCaptionAnchors("),s.indexOf("function drawStalker("));
 const anchors=new Function(code+"\nreturn r286CountCaptionAnchors")();
 let checks=0;
 for(const box of [{x:0,y:0,w:240,h:360},{x:20,y:30,w:400,h:300}])for(let y=box.y;y<box.y+box.h;y+=5){
   const q={x:50,y},a=anchors(q,box,42),cy=y+21;
   if(a.name.y===cy+53){if(a.name.y-21<cy+26||a.health.y-6>cy-53)throw Error("below caption overlaps art")}
   else{if(a.name.y!==cy-77||a.name.y-21<box.y+3||a.health.y-40<cy+26)throw Error("above caption invalid")}
   checks++;
 }
 const transform=s.match(/ctx\.translate\(0,21\);ctx\.scale\((1\.4\*\(drain\?\.scale\|\|1\)),\1\);ctx\.translate\(0,-21\)/);
 if(!transform)throw Error("ground contact lost");
 const scale=new Function("drain","return "+transform[1]);
 for(const drain of [null,{scale:1},{scale:1.045}]){
   const k=scale(drain);if(Math.abs(21+k*(21-21)-21)>1e-9||k<1.4||k>1.464)throw Error("ground contact transform");
 }
 console.log("R286 Count caption anchors PASS",checks);
}

{
 const part=s.slice(s.indexOf("function drawStalker("),s.indexOf("function drawPlayerResources("));
 if(!part.includes("if(artistDrawn)ctx.translate(0,6)")||!part.includes("const emblemX=artistDrawn?20:0")||!part.includes("if(artistDrawn)ctx.scale(.62,.62)"))throw Error("Count artist emblem placement missing");
 if(!s.includes("FINAL EXIT|COUNT LOADULA"))throw Error("Count mobile identity priority missing");
 console.log("R286 Count artist crown and lateral emblem contract PASS");
}
