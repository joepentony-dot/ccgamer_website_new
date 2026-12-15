import fs from "node:fs";
const read=name=>fs.readFileSync(new URL("../js/"+name,import.meta.url),"utf8");
const extract=(src,start,end)=>{const i=src.indexOf(start),j=src.indexOf(end,i+1);if(i<0||j<i)throw Error("Missing "+start);return src.slice(i,j)};
const d=read("v10-42-r9-breakable-presentation-director.js"),s=read("game-render.js");
const n=new Function(
  `let n=0,images=[],rects=0,depth=0,clock=100,quality="rich",motion=false,limited=false,entries=[],adopted=new Set(),fail=false,strokes=0;
const check=(v,m)=>{if(!v)throw Error(m);n++};
const ctx={save(){depth++},restore(){depth--},translate(){},rotate(){},drawImage(a){if(fail)throw Error("decode");images.push(a.id)},fillRect(){rects++},beginPath(){},moveTo(){},quadraticCurveTo(){},stroke(){strokes++}};
const art=Object.fromEntries(["shards-a","shards-b","broken-barrel"].map(id=>[id,{id,complete:true,naturalWidth:16,naturalHeight:16}]));
const atlas={id:"original-crate",complete:true,naturalWidth:512,naturalHeight:512};
const lostSizzlerPixelAssets={sceneryR286:art,npcArtistR286:atlas};
const state={fx:[],fxDrawn:0},currentHost=()=>({v286NativeSceneryProps:adopted}),propsAt=()=>entries,now=()=>clock,pruneFx=()=>{},constrained=()=>limited,reduced=()=>motion,dungeonRenderQuality=()=>quality;
`+extract(d,"  function objectiveSceneryType(","  function drawR286ObjectiveScenery(")+extract(s,"const r286MaterialFragments=","function drawEffects()")+extract(d,"  function objectiveFragmentShape(","  function drawTileOverlay(")+`
function run(props,opts={}){
 entries=props.map(prop=>({prop}));adopted=new Set(opts.adopted?[props[0]]:[]);images=[];rects=0;strokes=0;quality=opts.quality||"rich";motion=!!opts.motion;limited=!!opts.limited;fail=!!opts.fail;atlas.complete=!opts.missingAtlas;clock=opts.expired?900:100;
 state.fx=[{kind:opts.kind||"debris-burst",x:3,y:4,seed:456,at:0}];
 drawFxForTile(ctx,{x:126,y:168},42,3,4);
 check(depth===0,"balanced canvas");return {images:images.slice(),rects,strokes}
}
for(const kind of ["service-crate","rain-barrel","forge-cask","manual-box"]){
 const id=/crate|box/.test(kind)?"original-crate":"broken-barrel";
 for(const phase of ["debris-burst","prop-hit"]){const v=run([{kind}],{kind:phase});check(v.images.length===6&&v.images.every(a=>a===id)&&v.rects===0,"wood fragments")}
 const web=run([{kind,webbed:true}],{kind:"web-burst"});check(web.images.length===4&&web.images.every(a=>a===id)&&web.strokes===2&&web.rects===0,"web strands and wood");
 const reduced=run([{kind,webbed:true}],{kind:"web-burst",motion:true});check(reduced.images.length===0&&reduced.strokes===0&&reduced.rects===2,"reduced motion");
}
const fallback=run([{kind:"service-crate"}],{missingAtlas:true});check(fallback.images.length===6&&fallback.images.every(a=>a==="broken-barrel"),"licensed timber fallback");
for(const kind of ["overgrown-pot","burial-urn","crypt-vase"]){const v=run([{kind}]);check(v.images.length===6&&v.images.every(a=>a.startsWith("shards-"))&&v.rects===0,"pot fragments")}
for(const [p,o,count] of [[[{kind:"rune-urn"}],{},6],[[{kind:"rain-barrel",hazardous:true}],{},6],[[{kind:"rain-barrel"}],{adopted:true},6],[[{kind:"rain-barrel"},{kind:"overgrown-pot"}],{},6],[[{kind:"rain-barrel"}],{quality:"severe"},3],[[{kind:"rain-barrel"}],{quality:"reduced"},3],[[{kind:"rain-barrel"}],{motion:true},2],[[{kind:"rain-barrel"}],{limited:true},3],[[{kind:"rain-barrel"}],{fail:true},6],[[{kind:"rain-barrel"}],{expired:true},0]]){const v=run(p,o);check(v.images.length===0&&v.rects===count,"fallback "+JSON.stringify(o))}
return n;
`)();
console.log("R294 original crate fragments and objective debris PASS",n);
