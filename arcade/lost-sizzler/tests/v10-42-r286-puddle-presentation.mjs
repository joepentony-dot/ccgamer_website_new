import fs from "node:fs";
const s=fs.readFileSync(new URL("../js/v10-42-r6-biome-environment-director.js",import.meta.url),"utf8"),a=s.indexOf("  let r286PuddleAtlas=null;"),b=s.indexOf("  function installTileWrapper(",a);
if(a<0||b<=a)throw Error("Missing puddle renderer");
const n=new Function("\nlet n=0,depth=0,ops=[],now=1000,limited=false,motion=false,quality=\"rich\";\nconst check=(v,m)=>{if(!v)throw Error(m+\" \"+n);n++};\nconst ctx=new Proxy({save(){depth++},restore(){depth--}},{get(t,k){return t[k]??((...v)=>ops.push([k,...v]))},set(t,k,v){t[k]=v;ops.push([k,v]);return true}});\nconst C={tile:42},W={roomAt:()=>0},w={map:[[0]],rooms:[{}]},currentWorld=()=>w,num=(v,f)=>Number(v)||f,performance={now:()=>now},reduced=()=>motion,constrained=()=>limited,dungeonRenderQuality=()=>quality;\n\nlet ready=false,fail=false,created=0;const window={},document={querySelector:()=>({content:\"test-cache\"})};\nclass Image{constructor(){created++;this.naturalWidth=64;this.naturalHeight=16;}get complete(){return ready}}\nctx.drawImage=(art,...v)=>{if(fail)throw Error(\"decode failure\");ops.push([\"artist\",art.src,...v])};\nctx.globalAlpha=1;\n"+s.slice(a,b)+"\nfor(const tile of [28,42,64])for(let h=0;h<1000;h+=7){\n C.tile=tile;ops=[];drawThresholdPuddle({x:10,y:20},tile,h,1000,true);\n check(depth===0,\"balanced canvas\");check(ops.some(v=>v[0]===\"rect\"&&v.slice(1).join(\",\")===[10,20,tile,tile].join(\",\"))&&ops.some(v=>v[0]===\"clip\"),\"clipped\");\n check(ops.filter(v=>v[0]===\"ellipse\").length===5,\"water layers\");\n ops=[];drawThresholdPuddle({x:10,y:20},tile,h,1000,false);const fixed=JSON.stringify(ops);ops=[];drawThresholdPuddle({x:10,y:20},tile,h,2100,false);check(fixed===JSON.stringify(ops),\"static pose\");\n}\nconst profile={biome:\"threshold\",role:\"chamber\",animationPhase:0};\nfor(const flag of [\"sanctuary\",\"traderRoom\",\"sigilRoom\",\"voidRoom\",\"grandHall\"]){w.rooms[0]={[flag]:true};ops=[];drawFloorDressing(0,0,profile,7,{x:0,y:0});check(!ops.some(v=>v[0]===\"ellipse\"),\"protected room \"+flag);check(depth===0,\"balanced\")}\nw.rooms[0]={};w.map[0][0]=1;ops=[];drawFloorDressing(0,0,profile,7,{x:0,y:0});check(!ops.some(v=>v[0]===\"ellipse\"),\"not on walls\");\nw.map[0][0]=0;for(const mode of [\"rich\",\"reduced\",\"severe\"]){quality=mode;ops=[];drawFloorDressing(0,0,profile,7,{x:0,y:0});check(ops.filter(v=>v[0]===\"ellipse\").length===(mode===\"rich\"?5:3),\"quality\");}\nquality=\"rich\";motion=true;ops=[];drawFloorDressing(0,0,profile,7,{x:0,y:0});check(ops.filter(v=>v[0]===\"ellipse\").length===3,\"reduced motion\");\n\ncheck(created===1,\"lazy single atlas\");\nready=true;\nfor(const tile of [28,42,64])for(const animated of [false,true])for(let h=0;h<100;h+=7){\n ops=[];drawThresholdPuddle({x:10,y:20},tile,h,1000,animated);\n const art=ops.filter(v=>v[0]===\"artist\");\n check(art.length===1,\"artist texture\");\n check(art[0][1]===\"/arcade/lost-sizzler/assets/pixel/visual-overhaul/dawnlike/water-r262.png?v=test-cache\",\"existing asset\");\n check(art[0].slice(2,6).join(\",\")===\"18,2,12,12\",\"shallow interior crop\");\n check(ops.filter(v=>v[0]===\"clip\").length===2&&depth===0,\"clipped ellipse\");\n}\nfail=true;ops=[];drawThresholdPuddle({x:0,y:0},42,7,1000,true);check(depth===0&&!ops.some(v=>v[0]===\"artist\"),\"decode fallback\");\nr286PuddleAtlas=null;window.CCGDungeonCarnageItchPackage=true;check(r286PuddleWaterArt().src===\"assets/pixel/visual-overhaul/dawnlike/water-r262.png?v=test-cache\",\"relative package path\");\nreturn n;\n")();
console.log("R286 puddle presentation PASS",n);


{
 const a=s.indexOf("  function drawThresholdPuddle("),b=s.indexOf("  function drawFloorDressing(",a);
 const ops=[];let depth=0;
 const ctx=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--},drawImage(...args){ops.push(["image",...args.slice(1)])}},{get(o,k){return o[k]??((...args)=>ops.push([k,...args]))}});
 const art={complete:true,naturalWidth:64,naturalHeight:16};
 const draw=new Function("ctx","r286PuddleWaterArt",s.slice(a,b)+"\nreturn drawThresholdPuddle")(ctx,()=>art);
 let checks=0;
 for(const tile of [28,42,64])for(const hash of [0,7,19,111,1024])for(const still of [false,true]){
   const snap=clock=>{ops.length=0;draw({x:10,y:20},tile,hash,clock,!still);if(depth!==0)throw Error("water context leak");return JSON.stringify(ops)};
   const first=snap(100),later=snap(900);
   if((first===later)!==still)throw Error("water motion policy");
   const rings=ops.filter(v=>v[0]==="ellipse");if(rings.length!==(still?4:6))throw Error("water layer count");
   if(!ops.some(v=>v[0]==="image"&&v.slice(1,5).join(",")==="18,2,12,12"))throw Error("original artist crop");
   checks+=3;
 }
 console.log("R286 water drift and ripple motion PASS",checks);
}
