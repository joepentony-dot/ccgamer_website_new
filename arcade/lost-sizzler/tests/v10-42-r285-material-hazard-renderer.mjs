import fs from 'node:fs';
import vm from 'node:vm';

// Executes the actual renderer source. Simulated Canvas is not browser acceptance.
function verifyR285(src,instantiate) {
  let checks=0;const eq=(a,b,msg)=>{if(JSON.stringify(a)!==JSON.stringify(b))throw Error(msg||JSON.stringify({a,b}));checks++};const ok=(x,m)=>eq(Boolean(x),true,m);
  const segment=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i+1);ok(i>=0&&j>i,"Missing exact renderer anchors "+a);return src.slice(i,j)};
  let ops=[],stack=[],failDraw=false,owner=0,now=0,reduced=false,quality="rich",hidden=false,state={active:false,warning:false},calls=0;
  const art=(id,w,h)=>({id,complete:true,naturalWidth:w,naturalHeight:h});
  const assets={carpetR245:art("carpet",48,48),masonryR246:art("masonry",64,32),hazardsR248:art("hazard",80,16),bladeHazard:art("blade",16,16),hazardHole:art("hole",16,16)};
  const ctx={globalAlpha:.7,imageSmoothingEnabled:true,shadowBlur:3,createRadialGradient(...v){ops.push(["radial",...v]);return {addColorStop(...a){ops.push(["stop",...a])}}},save(){stack.push([this.globalAlpha,this.imageSmoothingEnabled,this.shadowBlur])},restore(){ok(stack.length>0,"Canvas restore underflow");[this.globalAlpha,this.imageSmoothingEnabled,this.shadowBlur]=stack.pop()},drawImage(a,...v){if(failDraw&&a.id!=="blade"&&a.id!=="hole")throw Error("simulated decode failure");ops.push(["image",a.id,...v])}};
  for(const k of ["fillRect","strokeRect","beginPath","rect","clip","moveTo","lineTo","stroke","translate","rotate","arc","fill","closePath","setLineDash","scale","ellipse"])ctx[k]=(...v)=>ops.push([k,...v]);
  const room={grandHall:true,x:1,y:1,w:7,h:7,grandHallAxis:"horizontal"},world={map:Array.from({length:10},()=>Array(10).fill(0))};
  const host={floorElapsed:123,hazardRooms:[{type:"embers",cells:[{x:2,y:2,group:1}]}]};
  const env={ctx,C:{tile:42},world,W:{roomAt:()=>owner},lostSizzlerPixelAssets:assets,host,run:{elapsed:55},focus:{},P:{red:"red",gold:"gold",orange:"orange"},dungeonReducedMotion:()=>reduced,dungeonRenderQuality:()=>quality,performance:{now:()=>now},visibleTo:()=>!hidden,tileInRenderView:()=>true,SYS:{hazardCellState(h,x,y,t){eq([x,y,t],[2,2,123]);calls++;return state}},ws:(x,y)=>({x:x*42,y:y*42})};
  const code=segment("const R246_STONE_MATERIALS=","function drawTilePerformance")+segment("function r248WebHazardFrame","function drawWindyCorridor");
  const a=instantiate(code,env,["drawR240Carpet","r240CarpetCell","r246StoneMaterial","r286QuietStoneIndex","drawR246Stone","r248WebHazardFrame","r248WebDrawHazardArt","r248WebDrawBolt","drawDedicatedHazards"]);
  function restored(){eq(stack.length,0);eq(ctx.globalAlpha,.7);eq(ctx.imageSmoothingEnabled,true);eq(ctx.shadowBlur,3)}
  for(const axis of ["horizontal","vertical"]){room.grandHallAxis=axis;for(let y=0;y<10;y++)for(let x=0;x<10;x++){ops=[];const inside=x>=1&&x<8&&y>=1&&y<8&&(axis==="horizontal"?Math.abs(y-4)<=1:Math.abs(x-4)<=1);eq(a.drawR240Carpet({x:x*42+.3,y:y*42+.7},x,y,room,0),inside);restored();if(!inside){eq(ops.length,0);continue}const n=!a.r240CarpetCell(x,y-1,room,0),e=!a.r240CarpetCell(x+1,y,room,0),s=!a.r240CarpetCell(x,y+1,room,0),w=!a.r240CarpetCell(x-1,y,room,0);eq(ops,[["image","carpet",w?0:e?32:16,n?0:s?32:16,16,16,x*42,y*42+1,42,42]])}}
  owner=1;ops=[];eq(a.drawR240Carpet({x:168,y:168},4,4,room,0),false);eq(ops.length,0);owner=0;
  for(const mode of ["unloaded","opposite","throw"]){assets.carpetR245.complete=mode!=="unloaded";failDraw=mode==="throw";room.grandHallAxis="horizontal";world.map[4][3]=world.map[4][5]=mode==="opposite"?1:0;ops=[];eq(a.drawR240Carpet({x:168,y:168},4,4,room,0),true);if(mode==="opposite"){const images=ops.filter(x=>x[0]==="image");eq(images.length,2);eq(images.reduce((sum,x)=>sum+x[8]*x[9],0),42*42);ok(images.every(x=>x[1]==="carpet"));}else{ok(ops.some(x=>x[0]==="fillRect"));ok(ops.some(x=>x[0]==="clip"));ok(!ops.some(x=>x[0]==="image"));}restored()}
  failDraw=false;assets.carpetR245.complete=true;world.map[4][3]=world.map[4][5]=0;
  for(const [theme,mat] of Object.entries({IRON_KEEP:[3,1],MOSS_CRYPT:[0,3],EMBER_DUNGEON:[1,2],BLOOD_CITADEL:[1,0],SPIDER_NEST:[2,3]})){eq(a.r246StoneMaterial({theme}),mat);for(const wall of [true,false])for(const x of [-.7,.3,21.5,100.8])for(const y of [-.4,12.6,48.9]){ops=[];eq(a.drawR246Stone({x,y},{theme},wall),true);eq(ops,[["image","masonry",mat[wall?1:0]*16,wall?16:0,16,16,Math.round(x),Math.round(y),42,42]]);restored()}for(const f of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){ops=[];eq(a.drawR246Stone({x:0,y:0},{theme,[f]:true},false),false);eq(ops.length,0)}}
  for(const theme of ["constructor","1541_WORKSHOP","WARP_GALLERY","SID_REACTOR"]){ops=[];eq(a.drawR246Stone({x:0,y:0},{theme},false),false);eq(ops.length,0)}

  // Actual R286 visual review: original 0x72 flagstones take precedence only in noisy biomes.
  const quietTiles=Array.from({length:8},(_,i)=>art("quiet"+i,16,16));assets.floorTiles=quietTiles;
  for(const theme of ["MOSS_CRYPT","EMBER_DUNGEON","BLOOD_CITADEL"]){
    const counts=Array(8).fill(0);
    for(let h=0;h<1024;h++){
      const idx=a.r286QuietStoneIndex(theme,h);ok(idx>=0&&idx<8);counts[idx]++;
      ops=[];ok(a.drawR246Stone({x:10.4,y:20.6},{theme},false,h));eq(ops,[["image","quiet"+idx,10,21,42,42]]);restored();
    }
    ok(counts[0]>650&&counts.slice(1,4).reduce((a,b)=>a+b,0)<100&&counts.slice(5).reduce((a,b)=>a+b,0)<100);
    for(const flag of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){ops=[];eq(a.drawR246Stone({x:0,y:0},{theme,[flag]:true},false,4),false);eq(ops.length,0)}
    ops=[];ok(a.drawR246Stone({x:0,y:0},{theme},true,4));eq(ops[0][1],"masonry");restored();
  }
  for(const theme of ["IRON_KEEP","SPIDER_NEST"]){ops=[];ok(a.drawR246Stone({x:0,y:0},{theme},false,4));eq(ops[0][1],"masonry");restored()}
  for(const tile of quietTiles)tile.complete=false;ops=[];ok(a.drawR246Stone({x:0,y:0},{theme:"MOSS_CRYPT"},false,4));eq(ops[0][1],"masonry");restored();
  quietTiles[0].complete=true;ops=[];ok(a.drawR246Stone({x:0,y:0},{theme:"MOSS_CRYPT"},false,0));eq(ops[0][1],"quiet0");restored();
  delete assets.floorTiles;
  failDraw=true;eq(a.drawR246Stone({x:0,y:0},{theme:"IRON_KEEP"},true),false);restored();failDraw=false;
  for(let t=0;t<3000;t+=19)for(const active of [false,true])for(const phase of [0,37,74,111]){const f=a.r248WebHazardFrame(active,t,phase,false);ok(active?f===0||f===1:f===2||f===3);eq(a.r248WebHazardFrame(active,t,phase,true),active?0:2)}
  for(let f=0;f<5;f++){ops=[];ok(a.r248WebDrawHazardArt(f,12,10,24));eq(ops.filter(x=>x[0]==="image"),[["image","hazard",f*16,0,16,16,-12,-12,24,24]]);restored()}
  for(let x=0;x<42;x++){ops=[];ok(a.r248WebDrawBolt({x:12,y:20},x,29));ok(ops.some(x=>x[0]==="clip"));eq(ops.find(x=>x[0]==="image")[2],64);restored()}
  for(const f of [-1,5,.5,NaN])eq(a.r248WebDrawHazardArt(f,0,0,20),false);
  for(const type of ["embers","blade","crossbow"])for(const phase of ["idle","warning","active"])for(const rm of [false,true]){
    host.hazardRooms[0].type=type;state={active:phase==="active",warning:phase==="warning"};reduced=rm;now=777;ops=[];const before=calls;a.drawDedicatedHazards();eq(calls,before+1);restored();
    const images=ops.filter(x=>x[0]==="image"&&x[1]==="hazard");
    eq(images.length,type==="embers"&&phase!=="idle"?1:type==="crossbow"&&phase==="active"?3:0);
    if(type==="embers"&&images.length)eq(images[0][2],16*a.r248WebHazardFrame(state.active,rm?0:now,148,rm));
    if(type==="crossbow"&&phase==="active"){eq(ops.filter(x=>x[0]==="clip").length,3);ok(images.every(x=>x[2]===64))}
    if(type==="blade"&&rm)eq(ops.filter(x=>x[0]==="rotate")[0][1],0);
    if(phase==="warning")ok(ops.some(x=>x[0]==="setLineDash"));
    hidden=true;ops=[];const count=calls;a.drawDedicatedHazards();eq(calls,count);eq(ops.length,0);hidden=false;
  }
  assets.hazardCrossbowR286=art("crossbow",16,16);host.hazardRooms[0].type="crossbow";
  for(const phase of ["idle","warning","active"]){state={active:phase==="active",warning:phase==="warning"};ops=[];a.drawDedicatedHazards();eq(ops.filter(x=>x[0]==="image"&&x[1]==="crossbow").length,2);eq(ops.filter(x=>x[0]==="image"&&x[1]==="hazard").length,state.active?3:0);restored()}
  delete assets.hazardCrossbowR286;
  for(const type of ["embers","crossbow"]){host.hazardRooms[0].type=type;state={active:true,warning:false};assets.hazardsR248.complete=false;ops=[];a.drawDedicatedHazards();ok(ops.some(x=>x[0]==="fillRect"));ok(!ops.some(x=>x[0]==="image"));restored();assets.hazardsR248.complete=true;failDraw=true;ops=[];a.drawDedicatedHazards();ok(ops.some(x=>x[0]==="fillRect"));ok(!ops.some(x=>x[0]==="image"));restored();failDraw=false}

  // R286: real ember beds, no blanket solid tile overlay, state cue remains.
  assets.emberBedsR286=[art("embers0",16,16),art("embers1",16,16)];
  host.hazardRooms[0].type="embers";
  for(const q of ["rich","reduced","severe"])for(const rm of [false,true])for(const phase of ["idle","warning","active"]){
    quality=q;reduced=rm;state={active:phase==="active",warning:phase==="warning"};now=390;ops=[];a.drawDedicatedHazards();restored();
    const beds=ops.filter(x=>x[0]==="image"&&x[1].startsWith("embers"));
    eq(beds.length,1);eq(beds[0][1],state.active&&(rm||q!=="rich")?"embers1":"embers0");
    eq(ops.filter(x=>x[0]==="fillRect").length,phase==="idle"?0:phase==="active"&&!rm&&q==="rich"?6:1);
    eq(ops.filter(x=>x[0]==="radial").length,phase==="idle"?0:1);
    eq(ops.filter(x=>x[0]==="image"&&x[1]==="hazard").length,phase==="idle"?0:1);
    if(phase!=="idle"){ok(ops.some(x=>x[0]==="stroke"));eq(ops.filter(x=>x[0]==="strokeRect").length,0,"Decoded embers must not paint a full warning square")}
    if(phase==="warning")ok(ops.some(x=>x[0]==="setLineDash"));
  }
  quality="rich";reduced=false;state={active:true,warning:false};
  for(const time of [0,190,380,570]){now=time;ops=[];a.drawDedicatedHazards();eq(ops.find(x=>x[0]==="image"&&x[1].startsWith("embers"))[1],"embers"+(Math.floor(time/190)%2));restored()}
  assets.emberBedsR286[0].complete=false;ops=[];a.drawDedicatedHazards();ok(ops.some(x=>x[0]==="fillRect"));restored();
  assets.emberBedsR286[0].complete=true;failDraw=true;ops=[];a.drawDedicatedHazards();ok(ops.some(x=>x[0]==="fillRect"));restored();failDraw=false;
  delete assets.emberBedsR286;
  // Actual generated arrow owner uses "arrows", not the legacy fixture name.
  assets.hazardCrossbowR286=art("crossbow",16,16);host.hazardRooms[0].type="arrows";
  for(const size of [28,42,64])for(const rm of [false,true]){
    env.C.tile=size;reduced=rm;ops=[];a.drawDedicatedHazards();eq(ops.filter(x=>x[0]==="image"&&x[1]==="crossbow").length,2);const bolts=ops.filter(x=>x[0]==="image"&&x[1]==="hazard");eq(bolts.length,1);eq(bolts[0][2],64);restored()
  }
  // Actual generated arrow owner: missing/throwing original art must leave the
  // recessed mechanism, active guide stripes and a clipped fallback bolt.
  for(const missing of [true,false]){
    assets.hazardCrossbowR286.complete=!missing;assets.hazardsR248.complete=!missing;failDraw=!missing;ops=[];
    a.drawDedicatedHazards();ok(ops.some(x=>x[0]==="fillRect"));ok(!ops.some(x=>x[0]==="image"));ok(ops.some(x=>x[0]==="clip"));restored()
  }
  assets.hazardCrossbowR286.complete=true;assets.hazardsR248.complete=true;failDraw=false;
  env.C.tile=42;delete assets.hazardCrossbowR286;reduced=false;

  // R286 screenshot review: decoded mechanical hazards keep local danger
  // marks but do not blanket each tile in an illuminated square.
  assets.hazardCrossbowR286=art("crossbow",16,16);
  assets.emberBedsR286=[art("embers0",16,16),art("embers1",16,16)];
  for(const type of ["blade","embers","arrows"])for(const q of ["rich","reduced","severe"])for(const rm of [false,true])for(const phase of ["idle","warning","active"]){
    host.hazardRooms[0].type=type;quality=q;reduced=rm;state={active:phase==="active",warning:phase==="warning"};ops=[];const before=calls;
    a.drawDedicatedHazards();eq(calls,before+1);restored();
    eq(ops.filter(x=>x[0]==="strokeRect").length,0,"Decoded mechanical art must not have full-square border");
    if(type!=="arrows"&&phase==="warning")ok(ops.some(x=>x[0]==="setLineDash"&&x[1].length===2));
    if(type!=="arrows"&&phase==="active")ok(ops.some(x=>x[0]==="stroke"));
    if(type==="embers"){const bed=ops.find(x=>x[0]==="image"&&x[1].startsWith("embers"));ok(bed);eq(bed.slice(2),[87,87,36,36]);}
    if(type==="arrows"){
      eq(ops.filter(x=>x[0]==="image"&&x[1]==="crossbow").length,2);
      eq(ops.filter(x=>x[0]==="image"&&x[1]==="hazard").length,phase==="active"?1:0);
      const width=phase==="active"?42*.84:42*.38;
      const stripes=ops.filter(x=>x[0]==="fillRect"&&Math.abs(x[3]-width)<1e-7&&Math.abs(x[4]-42*.035)<1e-7);
      eq(stripes.length,phase==="idle"?0:2,"Local phase cue on each hazardous tile");
    }
  }
  delete assets.hazardCrossbowR286;delete assets.emberBedsR286;
  quality="rich";reduced=false;
  for(const range of [["function drawTilePerformance","function drawDungeonPremiumFlagstone"],["function drawTile(x,y)","function secretWallTheme"]]){const t=segment(...range);eq((t.match(/drawR246Stone\(s,r285WallMaterialRoom\(x,y,room\),true\)/g)||[]).length,1);eq((t.match(/drawR246Stone\(s,room,false,h\)/g)||[]).length,1);ok(t.includes("drawR240Carpet(s,x,y,room,roomId)"))}
  for(const p of ["carpet-r245.png","masonry-r246.png","hazards-r248.png"])ok(src.includes(p),"Missing atlas "+p);
  return checks;
}
const src=fs.readFileSync('arcade/lost-sizzler/js/game-render.js','utf8');
const count=verifyR285(src,(code,env,names)=>vm.runInNewContext(code+'\n({'+names.join(',')+'})',env,{timeout:5000}));
console.log(count+' R285 material/hazard renderer assertions passed (simulated Canvas).');

function verifyWallOwnership(src,game,instantiate){
 const W=game.CCGWorld,SYS=game.CCGSystems,PGR=game.CCGProgression;
 const start=src.indexOf("const R246_STONE_MATERIALS="),end=src.indexOf("function drawR246Stone",start);
 if(start<0||end<=start)throw Error("wall helper source missing");
 const eligible=r=>Boolean(r&&!r.sanctuary&&!r.traderRoom&&!r.sigilRoom&&!r.voidRoom&&!r.grandHall&&["IRON_KEEP","MOSS_CRYPT","EMBER_DUNGEON","BLOOD_CITADEL","SPIDER_NEST"].includes(r.theme));
 let tested=0,painted=0,protectedCount=0,sharedCount=0,counts=[];
 const seed="ccg-premium-visual-baseline-2026-10-09";
 for(let floor=1;floor<=15;floor++){
   const run=PGR.makeRun({difficulty:"ARCADE",seed});run.floor=floor;run.modifier=PGR.chooseFloorModifier(run);
   const world=W.generate(PGR.floorSeed(run)),host=W.createHostState(world);SYS.decorate(world,host,run);
   const {r285WallMaterialRoom:resolve}=instantiate(src.slice(start,end),{world,W},["r285WallMaterialRoom"]);
   const geometry=JSON.stringify(world.map);let floorPainted=0;
   for(let y=0;y<world.map.length;y++)for(let x=0;x<world.map[y].length;x++){
     if(world.map[y][x]!==1||W.roomAt(world,x,y)!==-1)continue;
     const neighbors=[[0,-1],[1,0],[0,1],[-1,0]].map(([dx,dy])=>({x:x+dx,y:y+dy})).filter(q=>world.map[q.y]?.[q.x]===0);
     if(!neighbors.length)continue;
     const ids=neighbors.map(q=>W.roomAt(world,q.x,q.y)),unique=[...new Set(ids)];
     const expected=unique.length===1&&eligible(world.rooms[unique[0]])?world.rooms[unique[0]]:null;
     const actual=resolve(x,y,undefined);if(actual!==expected)throw Error("wall owner mismatch "+[floor,x,y]);
     tested++;if(actual){painted++;floorPainted++}
     if(unique.some(id=>id>=0&&!eligible(world.rooms[id])))protectedCount++;
     if(unique.length>1||unique.includes(-1))sharedCount++;
   }
   if(JSON.stringify(world.map)!==geometry)throw Error("material resolver changed world map");
   counts.push(floorPainted);
 }
 if(!painted||!protectedCount||!sharedCount||counts.some(n=>!n))throw Error("missing real generated wall coverage "+JSON.stringify(counts));
 return {tested,painted,protectedCount,sharedCount,counts};
}
const gameContext={window:{},console,Math,Date};
vm.createContext(gameContext);
for(const file of ['config.js','progression.js','world.js','systems.js'])vm.runInContext(fs.readFileSync('arcade/lost-sizzler/js/'+file,'utf8'),gameContext,{filename:file});
const wallResult=verifyWallOwnership(src,gameContext.window,(code,env,names)=>vm.runInNewContext(code+'\n({'+names.join(',')+'})',env,{timeout:5000}));
console.log('R285 real generated wall ownership: '+JSON.stringify(wallResult));

function checkFloorPriority(src){
 const start=src.indexOf("const artistStone=regional||Number(run?.floor||1)"),end=src.indexOf("if(!regional)applyFloorTilePalette(s,false);",start);
 if(start<0||end<=start)throw Error("Missing actual floor selection");
 const code=src.slice(start,end);
 let count=0;
 for(const floor of [1,2,4,6,10,14,15])for(const regional of [false,true])for(const available of [false,true])for(const prior of [false,true])for(const quiet of [false,true]){
 const calls=[],art=()=>{calls.push("artist");return available},biome=()=>{calls.push("biome");return prior},deep=()=>{calls.push("deep");return prior},flag=()=>{calls.push("flag");return floor===1&&!regional},fallback={complete:true,naturalWidth:16};
 const env={regional,run:{floor},s:{x:0,y:0},room:{},h:0,drawR246Stone:art,r286DrawQuietTechFloor:()=>{calls.push("quiet");return quiet&&(floor===2||floor===4||floor===10||floor===14)},drawDungeonBiomeFloorR205:biome,drawDungeonBiomeFloorR207:deep,drawDungeonPremiumFlagstone:flag,floorArt:fallback,C:{tile:42},ctx:{globalAlpha:1,drawImage(){calls.push("fallback")}}};
 Function(...Object.keys(env),code)(...Object.values(env));
 const expected=regional?["flag"]:floor===1?["quiet","biome",...(!prior?["deep"]:[]),"flag"]:available?["artist","flag"]:quiet&&(floor===2||floor===4||floor===10||floor===14)?["artist","quiet","flag"]:prior?["artist","quiet","biome","flag"]:["artist","quiet","biome","deep","flag","fallback"];
 if(JSON.stringify(calls)!==JSON.stringify(expected))throw Error("R285/R323 floor precedence "+JSON.stringify({floor,regional,available,prior,quiet,calls,expected}));
 count++;
 }
 return count;
}
console.log(checkFloorPriority(src)+' actual-source rich-floor priority cases passed');

function checkWallPriority(src){
 const start=src.indexOf("const artistMasonry=regional||Number(run?.floor||1)"),end=src.indexOf("if(!regional)applyFloorTilePalette(s,true);",start);if(start<0||end<=start)throw Error("Missing actual wall selection");
 const code=src.slice(start,end);let count=0;
 for(const floor of [1,2,6,15])for(const regional of [false,true])for(const available of [false,true])for(const original of [false,true])for(const biome of [false,true]){
   const calls=[],room={},wallOwner={};const env={regional,run:{floor},x:4,y:5,s:{x:1,y:2},room,h:0,r285WallMaterialRoom:(x,y,r)=>{if(x!==4||y!==5||r!==room)throw Error("wrong owner");return wallOwner},drawR246Stone:(s,r,wall)=>{if(r!==wallOwner||wall!==true)throw Error("wrong wall");calls.push("artist");return available},drawDungeonPremiumMasonry:()=>{calls.push("threshold");return floor===1&&original},drawDungeonBiomeMasonryR209:()=>{calls.push("biome");return biome},wallArt:{complete:true,naturalWidth:16},C:{tile:42},ctx:{globalAlpha:1,drawImage(){calls.push("fallback")}}};
   Function(...Object.keys(env),code)(...Object.values(env));
   const expected=regional?[]:floor===1?(original?["threshold"]:biome?["threshold","biome"]:["threshold","biome","fallback"]):available?["artist"]:biome?["artist","threshold","biome"]:["artist","threshold","biome","fallback"];
   if(JSON.stringify(calls)!==JSON.stringify(expected)||env.ctx.globalAlpha!==1)throw Error("Wall precedence "+JSON.stringify({floor,regional,available,original,biome,calls,expected}));
   count++;
 }
 return count;
}
console.log(checkWallPriority(src)+' actual-source rich-wall priority cases passed');

function checkPerformancePriority(src,instantiate){
 const i=src.indexOf("function drawTilePerformance("),j=src.indexOf("// R201: original",i);
 if(i<0||j<=i)throw Error("Missing performance renderer");
 const code=src.slice(i,j);let count=0;
 for(const floor of [undefined,1,2,4,6,10,14,15])for(const wall of [false,true])for(const regional of [false,true])for(const ready of [false,true])for(const originalReady of [false,true])for(const protectedRoom of [false,true])for(const quietReady of [false,true]){
   const calls=[],room={theme:"IRON_KEEP",x:1,y:1,w:7,h:7,...(protectedRoom?{sanctuary:true}:{})},owner=room;
   const ctx={globalAlpha:.7,fillRect(){},drawImage(art){calls.push(art.id)}};
   const fallback={id:"legacy",complete:originalReady,naturalWidth:16},world={rooms:[room],map:Array.from({length:10},()=>Array(10).fill(0))};world.map[4][4]=wall?1:0;
   const env={run:{floor},C:{tile:42},ctx,world,W:{roomAt:()=>0,themeAt:()=>({wall:"#000",floor:"#000",alt:"#000"})},ws:(x,y)=>({x:x*42,y:y*42}),tileHash:()=>1,lostSizzlerPixelAssets:{wallTiles:{mid:fallback},floorTiles:[fallback]},r323WallOwner:()=>room,r323DrawRegionalStone:()=>{calls.push("regional");return regional},r324DrawArchitecture:()=>calls.push("architecture"),r285WallMaterialRoom:(x,y,r)=>{if(x!==4||y!==4||r!==room)throw Error("bad wall owner");calls.push("owner");return owner},drawR246Stone:(s,r,isWall)=>{if(r!==room||isWall!==wall)throw Error("bad material owner");calls.push("artist");if(ready&&!protectedRoom){calls.push("new");return true}return false},r286DrawQuietTechFloor:(s,h,r)=>{if(wall||r!==room)throw Error("bad quiet floor owner");calls.push("quiet");if(quietReady&&!protectedRoom&&(floor===2||floor===4||floor===10||floor===14)){calls.push("stone");return true}return false},applyFloorTilePalette:(s,isWall)=>{if(isWall!==wall)throw Error("palette lost");calls.push("palette")},drawR240Carpet:()=>calls.push("carpet")};
   const {drawTilePerformance}=instantiate(code,env,["drawTilePerformance"]);drawTilePerformance(4,4);
   const eligible=Number(floor||1)!==1,artist=eligible&&ready&&!protectedRoom,quiet=!wall&&!artist,stone=quiet&&quietReady&&!protectedRoom&&(floor===2||floor===4||floor===10||floor===14),expected=regional?["regional",wall?"architecture":"carpet"]:["regional",...(eligible?(wall?["owner","artist"]:["artist"]):[]),...(artist?["new"]:[]),...(quiet?["quiet"]:[]),...(stone?["stone"]:!artist&&originalReady?["legacy"]:[]),"palette",...(!wall?["carpet"]:[])];
   if(JSON.stringify(calls)!==JSON.stringify(expected)||ctx.globalAlpha!==.7)throw Error("Performance material precedence "+JSON.stringify({floor,wall,ready,originalReady,protectedRoom,calls,expected}));
   count++;
 }
 return count;
}
console.log(checkPerformancePriority(src,(code,env,names)=>vm.runInNewContext(code+'\n({'+names.join(',')+'})',env,{timeout:5000}))+' actual-source performance material priority cases passed');
