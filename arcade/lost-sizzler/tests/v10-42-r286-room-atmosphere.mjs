import fs from "node:fs";
const s=fs.readFileSync(new URL("../js/game-render.js",import.meta.url),"utf8"),a=s.indexOf("function drawAmbientMotes(){"),b=s.indexOf("\nfunction ",a+1);
if(a<0||b<=a)throw Error("Missing ambient renderer");
const n=new Function("\nlet n=0,depth=0,ops=[],now=1000,reduced=false,rich=true,hidden=false,offscreen=false,wrongRoom=false;\nconst check=(v,m)=>{if(!v)throw Error(m+\" \"+n);n++};\nconst ctx=new Proxy({save(){depth++},restore(){depth--}},{get(t,k){return t[k]??((...v)=>ops.push([k,...v]))},set(t,k,v){t[k]=v;ops.push([k,v]);return true}});\nconst C={tile:42},focus={x:2,y:2},room={x:1,y:1,w:8,h:8,v142Environment:{weather:\"rain\"}},world={rooms:[room],map:Array.from({length:12},()=>Array(12).fill(0))},theme={motif:\"books\"};\nconst W={roomAt:(_w,x,y)=>wrongRoom&&!(x===2&&y===2)?1:0,themeAt:()=>theme},performance={now:()=>now},dungeonReducedMotion=()=>reduced,dungeonRenderRichFx=()=>rich,tileHash=()=>12345,tileInRenderView=()=>!offscreen,visibleTo=()=>!hidden,ws=(x,y)=>({x:x*C.tile,y:y*C.tile});\n"+s.slice(a,b)+"\nfor(const weather of [\"rain\",\"crypt-mist\",\"ashfall\",\"draft\"])for(const motif of [\"books\",\"forge\",\"stone\"])for(const time of [0,1000,1000000]){\n room.v142Environment.weather=weather;theme.motif=motif;now=time;ops=[];drawAmbientMotes();\n check(depth===0,\"canvas balance\");const rects=ops.filter(v=>v[0]===\"rect\");check(rects.length>=1&&rects.length<=8,\"bounded density\");\n check(rects.every(v=>v[1]>=42&&v[1]<378&&v[2]>=42&&v[2]<378&&v[3]===42&&v[4]===42),\"room-local bounds\");\n check(rects.length===ops.filter(v=>v[0]===\"clip\").length,\"each particle clipped\");\n}\nfor(const flag of [\"sanctuary\",\"traderRoom\",\"sigilRoom\",\"voidRoom\"]){room[flag]=true;ops=[];drawAmbientMotes();check(!ops.length,\"protected room\");delete room[flag]}\nfor(const mode of [\"hidden\",\"offscreen\",\"reduced\",\"quality\",\"wrongRoom\",\"wall\"]){\n hidden=mode===\"hidden\";offscreen=mode===\"offscreen\";reduced=mode===\"reduced\";rich=mode!==\"quality\";wrongRoom=mode===\"wrongRoom\";world.map=Array.from({length:12},()=>Array(12).fill(mode===\"wall\"?1:0));ops=[];drawAmbientMotes();\n check(ops.filter(v=>v[0]===\"rect\").length===0,\"excluded \"+mode);check(depth===0,\"balanced\");\n}\nreturn n;\n")();
console.log("R286 room-local atmosphere PASS",n);


{
 const start=s.indexOf("function r286RoomStoneSignature("),end=s.indexOf("function drawTile(x,y)",start);
 if(start<0||end<=start)throw Error("Missing room stone owner");
 const C={tile:42},tiles=Array.from({length:8},(_,i)=>({id:i,complete:true,naturalWidth:16,naturalHeight:16}));
 let ops=[],stack=[],fail=false,checks=0;
 const ctx={globalAlpha:.8,imageSmoothingEnabled:true,shadowBlur:4,save(){stack.push([this.globalAlpha,this.imageSmoothingEnabled,this.shadowBlur])},restore(){[this.globalAlpha,this.imageSmoothingEnabled,this.shadowBlur]=stack.pop()},drawImage(...a){if(fail)throw Error("decode");ops.push(a)}};
 const draw=new Function("C","ctx","lostSizzlerPixelAssets",s.slice(start,end)+"\nreturn r286RoomStoneSignature")(C,ctx,{floorTiles:tiles});
 const check=(v,m)=>{if(!v)throw Error(m);checks++};
 for(let floor=2;floor<=15;floor++)for(let signature=0;signature<32;signature++)for(const tile of [32,42,64]){
   C.tile=tile;const room=Object.freeze({x:2,y:3,w:7,h:7,id:0,signature}),before=JSON.stringify(room);let count=0;
   for(let y=3;y<10;y++)for(let x=2;x<9;x++){
     ops=[];check(draw({x:10.4,y:20.7},x,y,room,floor),"ordinary owner");
     check(stack.length===0&&ctx.globalAlpha===.8&&ctx.imageSmoothingEnabled===true&&ctx.shadowBlur===4,"state");
     if(ops.length){count++;check(ops.length===1&&[1,2,3,5,6,7].includes(ops[0][0].id),"original stone");check(ops[0].slice(1).join(",")===[10,21,tile,tile].join(","),"tile bounds")}
   }
   check(count===3&&JSON.stringify(room)===before,"sparse deterministic signature");
 }
 for(const flag of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){ops=[];check(!draw({x:0,y:0},5,6,{x:2,y:3,w:7,h:7,[flag]:true},7)&&!ops.length,"protected")}
 const room={x:2,y:3,w:7,h:7,signature:0};ops=[];check(!draw({x:0,y:0},5,6,room,1)&&!ops.length,"floor one retained");
 tiles[1].complete=false;check(draw({x:0,y:0},5,6,room,7)&&!ops.length,"missing art");tiles[1].complete=true;fail=true;check(draw({x:0,y:0},5,6,room,7)&&stack.length===0,"failed decode");
 console.log("R286 actual artist room signature PASS",checks);
}
