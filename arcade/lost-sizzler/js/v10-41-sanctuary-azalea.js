/* The Lost Sizzler V10.41 — sanctuary lake scenes, AZALEA and map marker polish. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V141_SANCTUARY_AZALEA__)return;
  window.__CCG_LOST_SIZZLER_V141_SANCTUARY_AZALEA__=true;

  const ESSENTIAL_KINDS=new Set(["key","mainKey","bronze","bronzeKey","exitSigil","sigil"]);
  const state={installed:false,startWrapped:false,updateWrapped:false,renderWrapped:false,enemyWrapped:false,radarWrapped:false,timer:0,sceneKey:"",greetings:new Map(),lastLakeSafetyCheck:0,lakeSafetyRepairs:0,controllerBoundaryDeferred:false};
  const cellKey=(x,y)=>`${Math.round(x)},${Math.round(y)}`;
  const md=(a,b)=>Math.abs(Number(a?.x||0)-Number(b?.x||0))+Math.abs(Number(a?.y||0)-Number(b?.y||0));

  function applyAzaleaDefinition(){
    const rows=window.CCG_CONFIG?.followerElites;
    if(Array.isArray(rows)){
      const row=rows.find(entry=>String(entry?.name||"").toLowerCase()==="parsnip celery")||rows.find(entry=>String(entry?.name||"").toUpperCase()==="AZALEA");
      if(row){Object.assign(row,{name:"AZALEA",initials:"AZ",kind:"root",hp:7,armor:4,avatar:"",musicKey:row.musicKey||"parsnip-celery",strength:"Root projectiles pin down open lanes while AZALEA keeps pressure from range.",weakness:"Walls stop the shots; break line of sight and close from cover."})}
    }
    const overrides=window.CCG_ASSET_OVERRIDES?.images?.namedEnemies;
    if(overrides&&typeof overrides==="object"){
      if(!Object.prototype.hasOwnProperty.call(overrides,"AZALEA"))overrides.AZALEA=overrides["Parsnip Celery"]??null;
      delete overrides["Parsnip Celery"];
    }
  }

  function roomDoors(room){
    return (host?.doors||[]).filter(door=>door?.type!=="secret"&&(Number(door.roomId)===Number(room.id)||(
      door.x>=room.x-1&&door.x<=room.x+room.w+1&&door.y>=room.y-1&&door.y<=room.y+room.h+1
    )));
  }

  function reserveLane(set,a,b,width=1){
    if(!a||!b)return;
    const add=(x,y)=>{for(let oy=-width;oy<=width;oy++)for(let ox=-width;ox<=width;ox++)set.add(cellKey(x+ox,y+oy))};
    let x=Math.round(a.x),y=Math.round(a.y),tx=Math.round(b.x),ty=Math.round(b.y);
    add(x,y);
    while(x!==tx){x+=Math.sign(tx-x);add(x,y)}
    while(y!==ty){y+=Math.sign(ty-y);add(x,y)}
  }

  function reservePoint(set,point,radius=0){
    if(!point||!Number.isFinite(Number(point.x))||!Number.isFinite(Number(point.y)))return;
    const x=Math.round(Number(point.x)),y=Math.round(Number(point.y));
    for(let oy=-radius;oy<=radius;oy++)for(let ox=-radius;ox<=radius;ox++)set.add(cellKey(x+ox,y+oy));
  }

  function floorCell(room,x,y){
    return x>=room.x+1&&x<=room.x+room.w-1&&y>=room.y+1&&y<=room.y+room.h-1&&world?.map?.[y]?.[x]===0;
  }

  function inRoom(room,point){
    return Boolean(point&&Number(point.x)>=room.x&&Number(point.x)<=room.x+room.w&&Number(point.y)>=room.y&&Number(point.y)<=room.y+room.h);
  }

  function essentialPickup(item){
    if(!item||item.active===false)return false;
    const kind=String(item.kind||item.type||"");
    const title=String(item.title||item.name||item.label||"").toLowerCase();
    return ESSENTIAL_KINDS.has(kind)||item.progressionEssential===true||item.mandatoryProgression===true||/exit\s*sigil|bronze\s*key|main\s*(?:vault\s*)?key|vault\s*key/.test(title);
  }

  function reserveLiveObjects(room,reserved){
    // Lakes are scenery. They must yield to every live pickup/interactable, and
    // essential progression items receive a one-tile safety apron so they can
    // always be approached from dry, walkable floor.
    for(const item of host?.items||[]){
      if(item?.active===false||!inRoom(room,item))continue;
      reservePoint(reserved,item,essentialPickup(item)?1:0);
    }
    for(const marker of host?.progressionRecoveryMarkers||[]){
      if(marker?.active===false||!inRoom(room,marker))continue;
      reservePoint(reserved,marker,1);
    }
    for(const collection of [host?.chests,host?.shops,host?.shrines,host?.switches,host?.generators]){
      for(const row of collection||[]){if(row?.active===false||!inRoom(room,row))continue;reservePoint(reserved,row,0)}
    }
    for(const point of [host?.rescue,host?.trader,host?.startShop,host?.sigilDropPos,world?.start,world?.exit])if(inRoom(room,point))reservePoint(reserved,point,1);
  }

  function sceneFor(room){
    const regen=(host?.sanctuaryRegeneration||[]).find(tile=>Number(tile.roomId)===Number(room.id));
    const centre=regen||{x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)};
    const reserved=new Set();
    reserveLane(reserved,centre,centre,1);
    for(const door of roomDoors(room)){
      const doorway={x:Math.max(room.x+1,Math.min(room.x+room.w-1,door.x)),y:Math.max(room.y+1,Math.min(room.y+room.h-1,door.y))};
      reserveLane(reserved,doorway,centre,1);
    }
    for(const tile of host?.sanctuaryRegeneration||[])if(Number(tile.roomId)===Number(room.id))reserveLane(reserved,tile,tile,1);
    reserveLiveObjects(room,reserved);
    const blocked=new Set((host?.blockingDecor||[]).filter(q=>q?.type!=="sanctuaryLake").map(q=>cellKey(q.x,q.y)));
    const dims=[[4,3],[3,3],[3,2],[2,2]];
    let lake=[];
    outer:for(const [w,h] of dims){
      for(let y=room.y+2;y<=room.y+room.h-h-1;y++)for(let x=room.x+2;x<=room.x+room.w-w-1;x++){
        const cells=[];let good=true;
        for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){
          if(!floorCell(room,xx,yy)||reserved.has(cellKey(xx,yy))||blocked.has(cellKey(xx,yy))){good=false;break}
          cells.push({x:xx,y:yy});
        }
        if(good){lake=cells;break outer}
      }
    }
    if(!lake.length)return null;
    const lakeSet=new Set(lake.map(q=>cellKey(q.x,q.y))),edge=[];
    for(const q of lake)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=q.x+dx,y=q.y+dy,k=cellKey(x,y);
      if(!lakeSet.has(k)&&floorCell(room,x,y)&&!reserved.has(k)&&!blocked.has(k)&&!edge.some(v=>v.x===x&&v.y===y))edge.push({x,y});
    }
    const trees=edge.filter((_,i)=>i%2===0).slice(0,4);
    const dancerCandidates=edge.filter(q=>!trees.some(t=>t.x===q.x&&t.y===q.y));
    const dancers=dancerCandidates.slice(0,Math.min(1,dancerCandidates.length)).map((q,index)=>({...q,id:`sanctuary-keeper-${room.id}-${index+1}`,variant:index}));
    return{id:`sanctuary-scene-${room.id}`,roomId:room.id,lake,trees,dancers,regen:{x:centre.x,y:centre.y}};
  }

  function clearOldLakeCollision(){
    if(host?.blockingDecor)host.blockingDecor=host.blockingDecor.filter(row=>row?.type!=="sanctuaryLake");
    if(world?.decor)world.decor=world.decor.filter(row=>row?.type!=="sanctuaryLake");
  }

  function buildScenes(){
    if(!world||!host)return 0;
    try{window.CCGLostSizzlerQualityV135?.ensureSanctuaryTiles?.()}catch(_){}
    clearOldLakeCollision();
    const scenes=[];
    for(const room of world.rooms||[]){if(!room?.sanctuary)continue;const scene=sceneFor(room);if(scene)scenes.push(scene)}
    host.sanctuaryScenes=scenes;
    host.blockingDecor=host.blockingDecor||[];world.decor=world.decor||[];
    for(const scene of scenes)for(const [index,q] of scene.lake.entries()){
      const id=`${scene.id}-water-${index}`;
      host.blockingDecor.push({id,x:q.x,y:q.y,type:"sanctuaryLake",roomId:scene.roomId,hp:999,maxHp:999,structural:true});
      world.decor.push({id,x:q.x,y:q.y,type:"sanctuaryLake",roomId:scene.roomId,blocking:true,structural:true,hp:999,maxHp:999});
    }
    host.revision=(host.revision||0)+1;
    state.sceneKey=`${run?.seed||"run"}|${run?.floor||1}|${scenes.length}`;
    return scenes.length;
  }

  function lakeCells(){
    return new Set((host?.sanctuaryScenes||[]).flatMap(scene=>(scene?.lake||[]).map(q=>cellKey(q.x,q.y))));
  }

  function essentialLakeConflict(){
    const wet=lakeCells();if(!wet.size)return false;
    for(const item of host?.items||[])if(essentialPickup(item)&&wet.has(cellKey(item.x,item.y)))return true;
    for(const marker of host?.progressionRecoveryMarkers||[])if(marker?.active!==false&&wet.has(cellKey(marker.x,marker.y)))return true;
    if(host?.sigilDropPos&&wet.has(cellKey(host.sigilDropPos.x,host.sigilDropPos.y)))return true;
    return false;
  }

  function enforceLakeSafety(force=false){
    if(!world||!host||!(host.sanctuaryScenes||[]).length)return false;
    const now=performance.now();if(!force&&now-state.lastLakeSafetyCheck<250)return false;state.lastLakeSafetyCheck=now;
    if(!essentialLakeConflict())return false;
    // Never move the progression item to accommodate decoration. Rebuild the
    // optional scenery around the item's authoritative position instead. If a
    // safe lake cannot fit, that sanctuary simply has no lake.
    buildScenes();state.lakeSafetyRepairs++;
    try{console.warn("[Lost Sizzler V10.41] rebuilt sanctuary lake to protect an essential progression item") }catch(_){}
    return true;
  }

  function visible(q){try{return !focus||typeof visibleTo!=="function"||visibleTo(focus,q.x,q.y)}catch(_){return true}}

  // R237: authentic Pixel-boy art, decoded offline into a single local atlas.
  const r237NatureAtlas=new Image();r237NatureAtlas.src="assets/pixel/visual-overhaul/pixel-boy/sanctuary-nature-r237.png";
  const r237NatureFrames=Object.freeze({flower:[0,10,8,[0,1],200],plant:[1,16,16,[0,1,2,3],200],flag:[2,16,16,[0,1,2,3],140],start:[3,16,16,[0,1,2,3,4],115],middle:[4,16,16,[0,1,2,3,4],115],end:[5,16,16,[0,1,2],115]});
  function r237Frame(kind,time,reduced=false,offset=0){const spec=r237NatureFrames[kind];if(!spec)return null;const elapsed=Math.max(0,Number(time)||0)+Math.max(0,Number(offset)||0);return {sx:spec[3][reduced?0:Math.floor(elapsed/spec[4])%spec[3].length]*16,sy:spec[0]*16,w:spec[1],h:spec[2]}}
  function r237Motion(){try{return typeof dungeonReducedMotion==="function"?dungeonReducedMotion():Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches)}catch(_){return false}}
  function r237DrawNature(kind,x,y,w,h,time,offset=0){if(!r237NatureAtlas.complete||r237NatureAtlas.naturalWidth!==80||r237NatureAtlas.naturalHeight!==96)return false;const f=r237Frame(kind,time,r237Motion(),offset);if(!f)return false;ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(r237NatureAtlas,f.sx,f.sy,f.w,f.h,Math.round(x),Math.round(y),Math.round(w),Math.round(h));ctx.restore();return true}
  // Derive a water feature entirely inside existing water collision cells; no world mutation.
  function r237CascadeCells(lake){const cells=Array.isArray(lake)?lake:[],wet=new Set(cells.map(q=>cellKey(q.x,q.y)));if(!cells.length)return [];const top=Math.min(...cells.map(q=>q.y)),xs=cells.filter(q=>q.y===top).map(q=>q.x).sort((a,b)=>a-b),x=xs[Math.floor(xs.length/2)];return [0,1,2].map(i=>({x,y:top+i})).filter(q=>wet.has(cellKey(q.x,q.y)))}
  // R245: genuine artist frames. Cache immutable scene geometry; no collision,
  // objective, pickup or RNG ownership changes. One clip per visible pond.
  const r245FishAtlas=new Image();r245FishAtlas.src="assets/pixel/visual-overhaul/dawnlike/fish-r245.png";
  const r245FishGeometry=new WeakMap();
  function r245FishLanes(lake,cascade){
    if(!Array.isArray(lake)||!lake.length)return [];
    const cached=r245FishGeometry.get(lake);if(cached)return cached;
    const falls=new Set(cascade.map(q=>cellKey(q.x,q.y))),rows=new Map();
    let available=0;
    for(const q of lake){if(falls.has(cellKey(q.x,q.y)))continue;let row=rows.get(q.y);if(!row){row=[];rows.set(q.y,row)}row.push(q.x);available++}
    const lanes=[];
    for(const [y,row] of rows){const xs=[...new Set(row)].sort((a,b)=>a-b);if(!xs.length)continue;let start=xs[0],end=start,best=null;
      for(const x of [...xs.slice(1),Infinity]){if(x===end+1){end=x;continue}const lane={x:start,y,length:end-start+1};if(!best||lane.length>best.length)best=lane;start=end=x}
      if(best)lanes.push(best);
    }
    lanes.sort((a,b)=>b.length-a.length||a.y-b.y);
    const result=lanes.slice(0,Math.min(3,Math.ceil(available/4)));r245FishGeometry.set(lake,result);return result;
  }
  function r245FishPose(lane,index,time,reduced){
    const elapsed=reduced?0:Math.max(0,Number(time)||0),phase=elapsed/(950+index*155)+index*2.07+.34;
    const amplitude=Math.max(0,(lane.length/2)-.38),x=lane.x+lane.length*.5+Math.cos(phase)*amplitude,y=lane.y+.5+Math.sin(phase)*.10;
    const dx=-Math.sin(phase)*amplitude,dy=Math.cos(phase)*.10;
    // Artist sprites face south-west. Quantise rotation to 45 degrees, using
    // actual direction of travel rather than flipping at a teleport boundary.
    const angle=Math.round((Math.atan2(dy,dx)-Math.PI*.75)/(Math.PI*.25))*Math.PI*.25;
    return {x,y,angle,frame:reduced?0:Math.floor((elapsed+index*110)/180)%2,kind:index%3};
  }
  function r245DrawFish(scene,cascade,time,reduced){
    if(!r245FishAtlas.complete||r245FishAtlas.naturalWidth!==32||r245FishAtlas.naturalHeight!==48)return;
    const lanes=r245FishLanes(scene.lake,cascade);if(!lanes.length)return;
    const falls=new Set(cascade.map(q=>cellKey(q.x,q.y))),t=C.tile;
    const wet=scene.lake.filter(q=>!falls.has(cellKey(q.x,q.y))&&visible(q));if(!wet.length)return;
    ctx.save();try{
      ctx.beginPath();for(const q of wet){const p=ws(q.x,q.y);ctx.rect(p.x,p.y,t,t)}ctx.clip();ctx.imageSmoothingEnabled=false;
      for(const [index,lane] of lanes.entries()){
        const pose=r245FishPose(lane,index,time,reduced);
        if(!visible({x:Math.floor(pose.x),y:Math.floor(pose.y)}))continue;
        const p=ws(pose.x,pose.y),size=Math.max(8,Math.round(t*.51));
        if(!reduced&&(typeof dungeonRenderQuality!=="function"||dungeonRenderQuality()==="rich")){
          const heading=pose.angle+Math.PI*.75;
          ctx.save();try{ctx.globalAlpha=.24;ctx.strokeStyle="#b3e9df";ctx.lineWidth=1;ctx.translate(p.x,p.y);ctx.rotate(heading);ctx.beginPath();ctx.moveTo(-size*.24,-size*.09);ctx.lineTo(-size*.57,-size*.23);ctx.moveTo(-size*.24,size*.09);ctx.lineTo(-size*.57,size*.23);ctx.stroke()}finally{ctx.restore()}
        }
        ctx.save();try{ctx.globalAlpha=.86;ctx.translate(Math.round(p.x),Math.round(p.y));ctx.rotate(pose.angle);ctx.drawImage(r245FishAtlas,pose.frame*16,pose.kind*16,16,16,-size/2,-size/2,size,size)}finally{ctx.restore()}
      }
    }finally{ctx.restore()}
  }
  // R262: continuous, world-aligned surface with authored water and pebble textures.
  const r262WaterAtlas=new Image();r262WaterAtlas.src="assets/pixel/visual-overhaul/dawnlike/water-r262.png";
  const r262WaterGeometry=new WeakMap();
  function r262WaterCells(lake){
    if(!Array.isArray(lake)||!lake.length)return [];
    const prior=r262WaterGeometry.get(lake);if(prior)return prior;
    const wet=new Set(lake.map(q=>cellKey(q.x,q.y)));
    const cells=lake.map(q=>({q,edges:[[-1,0],[1,0],[0,-1],[0,1]].map(([dx,dy])=>!wet.has(cellKey(q.x+dx,q.y+dy)))}));
    r262WaterGeometry.set(lake,cells);return cells;
  }
  function r262SurfaceModel(q,t,time,reduced,rich){
    const elapsed=reduced?0:Math.max(0,Number(time)||0),phase=elapsed/1100;
    const lines=[];for(let j=0;j<(rich?3:1);j++){
      const u=.21+j*.29,seed=q.x*.83+q.y*.56+j*2.17,w=Math.sin(phase+seed),length=t*(.22+.12*(w+1)/2);
      lines.push({x:t*(.16+.13*j)+w*t*.045,y:t*u+Math.cos(phase+seed)*t*.045,length,alpha:.13+.13*(w+1)/2});
    }return {lines,shore:Math.max(1,Math.round(t*.15)),phase};
  }
  function r262WaterReady(){return r262WaterAtlas.complete&&r262WaterAtlas.naturalWidth===64&&r262WaterAtlas.naturalHeight===16}
  function r262DrawSurface(cell,t,time,reduced,rich){
    const {q,edges}=cell;if(!visible(q))return false;
    const p=ws(q.x,q.y),m=r262SurfaceModel(q,t,time,reduced,rich),ready=r262WaterReady();
    ctx.save();try{
      ctx.beginPath();ctx.rect(p.x,p.y,t,t);ctx.clip();ctx.imageSmoothingEnabled=false;
      ctx.globalAlpha=1;ctx.fillStyle="#12475e";ctx.fillRect(p.x,p.y,t,t);
      if(ready){ // Crop off the dark source perimeter: no repeating square borders.
        ctx.globalAlpha=.38;ctx.drawImage(r262WaterAtlas,2,2,12,12,p.x,p.y,t,t);
      }
      // Shallow shelves only on true exterior banks; clip each strip independently.
      const b=m.shore,rects=[[p.x,p.y,b,t],[p.x+t-b,p.y,b,t],[p.x,p.y,t,b],[p.x,p.y+t-b,t,b]];
      for(let i=0;i<4;i++)if(edges[i]){
        const [x,y,w,h]=rects[i];ctx.save();try{
          ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.globalAlpha=.72;ctx.fillStyle="#376d70";ctx.fillRect(x,y,w,h);
          if(ready){ctx.globalAlpha=.56;ctx.drawImage(r262WaterAtlas,18,2,12,12,p.x,p.y,t,t);ctx.globalAlpha=.66;ctx.drawImage(r262WaterAtlas,(2+((q.x+q.y+i)&1))*16,0,16,16,x,y,w,h)}
          // A very thin darker bank rim, contained entirely inside the lake.
          ctx.globalAlpha=.8;ctx.fillStyle="#304b49";
          const rim=Math.max(1,Math.round(t*.035));if(i===0)ctx.fillRect(x,y,rim,h);if(i===1)ctx.fillRect(x+w-rim,y,rim,h);if(i===2)ctx.fillRect(x,y,w,rim);if(i===3)ctx.fillRect(x,y+h-rim,w,rim);
        }finally{ctx.restore()}
      }
      for(const l of m.lines){ctx.globalAlpha=l.alpha;ctx.fillStyle="#b0e5de";ctx.fillRect(Math.round(p.x+l.x),Math.round(p.y+l.y),Math.max(1,Math.round(l.length)),1)}
    }finally{ctx.restore()}return true;
  }
  function drawLake(scene,time=performance.now()){
    const reduced=r237Motion(),t=C.tile,rich=typeof dungeonRenderQuality!=="function"||dungeonRenderQuality()==="rich";
    for(const cell of r262WaterCells(scene.lake))r262DrawSurface(cell,t,time,reduced,rich);
    const cascade=r237CascadeCells(scene.lake);r245DrawFish(scene,cascade,time,reduced);if(cascade.length>=2)for(const [i,q] of cascade.entries()){if(!visible(q))continue;const p=ws(q.x,q.y),kind=i===0?"start":i===cascade.length-1?"end":"middle";r237DrawNature(kind,p.x+t*.15,p.y,t*.7,t,time)}
  }

  // R247: authored 48x48 tree sprite. Keep the root on its original tile;
  // only the visible, dry sanctuary floor can receive canopy pixels.
  const r247TreeArt=new Image();r247TreeArt.src="assets/pixel/visual-overhaul/overcrafted/tree-r247.png";
  function r247TreeCells(scene,q,onlyVisible=true){
    const room=(world?.rooms||[]).find(r=>r?.sanctuary&&Number(r.id)===Number(scene?.roomId));
    if(!room||!q)return [];
    const wet=new Set((scene.lake||[]).map(p=>cellKey(p.x,p.y))),cells=[];
    for(let y=q.y-1;y<=q.y;y++)for(let x=q.x-1;x<=q.x+1;x++){
      if(floorCell(room,x,y)&&!wet.has(cellKey(x,y))&&(!onlyVisible||visible({x,y})))cells.push({x,y});
    }
    return cells;
  }
  function r247TreePose(q,index,t,time,reduced,cells){
    const above=cells.some(p=>p.x===q.x&&p.y===q.y-1),size=Math.max(1,Math.round(t*(above?1.65:.94)));
    // A small root-anchored shear, not translation of the whole tree.
    const elapsed=Math.max(0,Number(time)||0),shear=reduced?0:Math.sin(elapsed/920+index*1.73)*.027+Math.sin(elapsed/1540+index)*.013;
    return {size,shear};
  }
  function r247DrawTreeSprite(scene,q,index,time){
    if(!r247TreeArt.complete||r247TreeArt.naturalWidth!==48||r247TreeArt.naturalHeight!==48)return false;
    const cells=r247TreeCells(scene,q);if(!cells.some(p=>p.x===q.x&&p.y===q.y))return false;
    const t=C.tile,s=ws(q.x,q.y),pose=r247TreePose(q,index,t,time,r237Motion(),r247TreeCells(scene,q,false));
    const cx=Math.round(s.x+t*.5),bottom=Math.round(s.y+t*.92);
    ctx.save();try{
      ctx.beginPath();for(const p of cells){const a=ws(p.x,p.y);ctx.rect(a.x,a.y,t,t)}ctx.clip();
      ctx.imageSmoothingEnabled=false;ctx.globalAlpha*=.30;ctx.fillStyle="#102319";
      ctx.beginPath();ctx.ellipse(cx,bottom-2,t*.22,t*.075,0,0,Math.PI*2);ctx.fill();ctx.globalAlpha/=.30;
      ctx.translate(cx,bottom);ctx.transform(1,0,pose.shear,1,0,0);
      ctx.drawImage(r247TreeArt,Math.round(-pose.size/2),-pose.size,pose.size,pose.size);
      return true;
    }finally{ctx.restore()}
  }
  function drawTree(q,index,scene){
    if(!visible(q))return;const s=ws(q.x,q.y),t=C.tile,time=performance.now();
    // Retain the old decorative fallback only if the verified local asset fails to load.
    if(!r247DrawTreeSprite(scene,q,index,time)){
      const sway=r237Motion()?0:Math.round(Math.sin(time/700+index)*2),cx=s.x+t/2;
      ctx.save();ctx.fillStyle="#6e4527";ctx.fillRect(cx-4,s.y+21,8,20);ctx.fillStyle="#184c32";ctx.fillRect(cx-15+sway,s.y+7,30,17);ctx.fillStyle="#257044";ctx.fillRect(cx-10-sway,s.y+2,22,15);ctx.fillStyle="#55a85c";ctx.fillRect(cx-5+sway,s.y+5,9,7);ctx.restore();
    }
    r237DrawNature(index%2?"flower":"plant",s.x+t*.04,s.y+t*.66,t*.37,t*.33,time,index*110);if(index===0)r237DrawNature("flag",s.x+t*.66,s.y+t*.24,t*.34,t*.47,time);
  }

  function drawDancer(q){
    if(!visible(q))return;const s=ws(q.x,q.y),phase=performance.now()/230+q.variant*2,step=Math.round(Math.sin(phase)*2),cx=s.x+C.tile/2;
    ctx.save();ctx.imageSmoothingEnabled=false;ctx.shadowColor="#ff5bae";ctx.shadowBlur=7;
    ctx.fillStyle=q.variant?"#6d1d63":"#28142d";ctx.fillRect(cx-7+step,s.y+25,14,12);ctx.fillStyle="#d98979";ctx.fillRect(cx-6+step,s.y+13,12,13);
    // Adult pin-up styling: low-cut but clothed, kept deliberately non-explicit.
    ctx.fillStyle="#c52f75";ctx.fillRect(cx-6+step,s.y+19,5,8);ctx.fillRect(cx+1+step,s.y+19,5,8);ctx.fillStyle="#8b174d";ctx.fillRect(cx-1+step,s.y+22,2,5);
    ctx.fillStyle="#d98979";ctx.fillRect(cx-9+step,s.y+19,3,12);ctx.fillRect(cx+6+step,s.y+19,3,12);ctx.fillStyle="#15121b";ctx.fillRect(cx-6+step,s.y+37,5,5);ctx.fillRect(cx+2+step,s.y+37,5,5);
    ctx.fillStyle=q.variant?"#e349a7":"#7b2cff";ctx.fillRect(cx-7+step,s.y+7,14,7);ctx.fillRect(cx-8+step,s.y+10,4,9);ctx.fillStyle="#f0b097";ctx.fillRect(cx-5+step,s.y+10,10,8);ctx.fillStyle="#211526";ctx.fillRect(cx-3+step,s.y+13,2,2);ctx.fillRect(cx+2+step,s.y+13,2,2);ctx.restore();
  }

  function drawSunlight(scene){
    const target=scene.lake[Math.floor(scene.lake.length/2)]||scene.regen;if(!target||!visible(target))return;const s=ws(target.x,target.y),width=C.tile*2.4;
    ctx.save();const g=ctx.createLinearGradient(s.x,s.y-C.tile*3,s.x,s.y+C.tile*2);g.addColorStop(0,"rgba(255,246,190,.25)");g.addColorStop(1,"rgba(255,246,190,0)");ctx.fillStyle=g;ctx.beginPath();ctx.moveTo(s.x+C.tile/2-width*.2,s.y-C.tile*3);ctx.lineTo(s.x+C.tile/2+width*.2,s.y-C.tile*3);ctx.lineTo(s.x+C.tile/2+width/2,s.y+C.tile*2);ctx.lineTo(s.x+C.tile/2-width/2,s.y+C.tile*2);ctx.closePath();ctx.fill();ctx.restore();
  }

  function drawScenes(){
    for(const scene of host?.sanctuaryScenes||[]){drawSunlight(scene);drawLake(scene);scene.trees.forEach((q,i)=>drawTree(q,i,scene));scene.dancers.forEach(drawDancer)}
    try{window.CCGLostSizzlerQualityV135?.drawRegenTiles?.()}catch(_){}
  }

  function updateGreetings(){
    if(mode!=="playing")return;const now=Date.now();
    for(const player of typeof localPlayers==="function"?localPlayers():[p1].filter(Boolean))for(const scene of host?.sanctuaryScenes||[])for(const dancer of scene.dancers){
      if(player.x!==dancer.x||player.y!==dancer.y)continue;const key=`${player.id}|${dancer.id}`;if(now-Number(state.greetings.get(key)||0)<5500)continue;state.greetings.set(key,now);
      let spoken=false;try{spoken=Boolean(window.CCGLostSizzlerVoice?.sayDialogue?.("npc.sanctuary.keeper","Hello, big boy.",{priority:43,cooldown:5500,interrupt:false}))}catch(_){}
      try{showToast("SANCTUARY GREETING","Hello big boy","pink",2600,spoken?{ccgDialogueVoiceHandled:true}:undefined)}catch(_){if(!spoken)try{say("Hello big boy","pink")}catch(__){}}
    }
  }

  function drawAzalea(e,cx,cy){
    const name=String(e?.follower?.name||e?.championName||e?.name||"").toUpperCase();if(name!=="AZALEA")return false;
    const phase=performance.now()/210,bob=Math.round(Math.sin(phase)*1.5),facing=(e.facing?.x||1)<0?-1:1;
    ctx.save();ctx.translate(Math.round(cx),Math.round(cy+bob));ctx.scale(facing,1);ctx.imageSmoothingEnabled=false;ctx.shadowColor="#ff4fc7";ctx.shadowBlur=13;
    ctx.fillStyle="#15131c";ctx.fillRect(-13,-4,26,20);ctx.fillStyle="#30243d";ctx.fillRect(-10,-9,20,15);ctx.fillStyle="#6d2675";ctx.fillRect(-12,-5,5,15);ctx.fillRect(7,-5,5,15);
    ctx.fillStyle="#d49a91";ctx.fillRect(-7,-21,14,13);ctx.fillStyle="#241522";ctx.fillRect(-4,-16,2,2);ctx.fillRect(3,-16,2,2);
    ctx.fillStyle="#b51a89";ctx.fillRect(-10,-27,19,8);ctx.fillStyle="#f04bc0";ctx.fillRect(-8,-29,15,5);ctx.fillRect(6,-24,6,14);ctx.fillStyle="#7e155f";ctx.fillRect(-11,-24,5,13);
    ctx.fillStyle="#79678b";ctx.fillRect(-15,0,5,14);ctx.fillRect(10,0,5,14);ctx.fillStyle="#0d0c12";ctx.fillRect(-9,16,7,8);ctx.fillRect(3,16,7,8);
    ctx.fillStyle="#ff4fc7";ctx.fillRect(-2,-2,4,4);ctx.restore();return true;
  }

  function drawRadarOverlay(p){
    const canvas=document.getElementById("radar-canvas"),ctx=canvas?.getContext?.("2d"),view=window.__CCG_RADAR_DIAGNOSTICS__;
    if(!canvas||!ctx||!world||!p||!view)return;
    // The canonical R113 radar already draws YOU as a cyan square. This
    // retained compatibility owner must never draw a second triangle, nor
    // compute its own wider viewport over the current room-aware minimap.
    const rw=Number(canvas.width),rh=Number(canvas.height),sc=Number(view.scale),mw=Number(view.mapWidth),mh=Number(view.mapHeight),minX=Number(view.minX),minY=Number(view.minY);
    if(![rw,rh,sc,mw,mh,minX,minY].every(Number.isFinite)||sc<=0||rw<=0||rh<=0||
       rw!==Number(view.canvasWidth)||rh!==Number(view.canvasHeight)||
       Number(view.playerMarker?.worldX)!==Number(p.x)||Number(view.playerMarker?.worldY)!==Number(p.y))return;
    const ox=(rw-mw)/2,oy=(rh-mh)/2;
    const toScreen=q=>({x:ox+(Number(q.x)-minX+.5)*sc,y:oy+(Number(q.y)-minY+.5)*sc});
    const edgePoint=q=>{const raw=toScreen(q);return{x:Math.max(ox+5,Math.min(ox+mw-5,raw.x)),y:Math.max(oy+5,Math.min(oy+mh-5,raw.y))}};
    ctx.save();
    for(const marker of host?.progressionRecoveryMarkers||[]){
      if(!marker?.active||!Number.isFinite(Number(marker.x))||!Number.isFinite(Number(marker.y)))continue;
      const s=edgePoint(marker);ctx.fillStyle=marker.kind==="exitSigil"?"#b978ff":"#ffd85a";ctx.strokeStyle="#fff";ctx.lineWidth=1;
      ctx.translate(s.x,s.y);ctx.rotate(Math.PI/4);ctx.fillRect(-4,-4,8,8);ctx.strokeRect(-4,-4,8,8);ctx.rotate(-Math.PI/4);ctx.translate(-s.x,-s.y);
    }
    ctx.restore();
  }

  function wrapUpdateRuntime(){
    if(state.updateWrapped||typeof update!=="function")return state.updateWrapped;
    const current=update;
    if(current.__ccgV141ModeFrameBoundary===true){
      // A late compatibility installer must never wrap the authoritative mode
      // boundary. The controller monitor remains the sole global frame owner.
      state.controllerBoundaryDeferred=true;
      return false;
    }
    const original=current;
    update=function updateV141SanctuaryScenes(dt){
      const result=original.apply(this,arguments);
      try{
        const runtime=window.CCGLostSizzlerModeRuntime;
        if(!runtime||runtime.inFamily?.("dungeon")===true){updateGreetings();enforceLakeSafety(false);window.CCGLostSizzlerQualityV135?.updateSanctuaryRegen?.(Number(dt)||0)}
      }catch(_){}
      return result
    };
    state.updateWrapped=true;state.controllerBoundaryDeferred=false;return true;
  }

  function wrapRuntime(){
    if(!state.startWrapped&&typeof startWorld==="function"){
      const original=startWorld;startWorld=function startWorldV141SanctuaryScenes(){const result=original.apply(this,arguments);try{buildScenes();enforceLakeSafety(true)}catch(error){console.warn("[Lost Sizzler V10.41] sanctuary scene build failed",error)}return result};state.startWrapped=true;
    }
    wrapUpdateRuntime();
    if(!state.renderWrapped&&typeof drawSpecialObjects==="function"){
      const original=drawSpecialObjects;drawSpecialObjects=function drawSpecialObjectsV141SanctuaryScenes(){const result=original.apply(this,arguments);try{drawScenes()}catch(_){}return result};state.renderWrapped=true;
    }
    if(!state.enemyWrapped&&typeof drawPixelEnemySprite==="function"){
      const original=drawPixelEnemySprite;drawPixelEnemySprite=function drawPixelEnemySpriteV141Azalea(e,cx,cy){if(drawAzalea(e,cx,cy))return;return original.apply(this,arguments)};state.enemyWrapped=true;
    }
    if(!state.radarWrapped&&typeof renderRadarPanel==="function"){
      const original=renderRadarPanel;renderRadarPanel=function renderRadarPanelV141PlayerMarker(p){const result=original.apply(this,arguments);try{drawRadarOverlay(p)}catch(_){}return result};state.radarWrapped=true;
    }
  }

  function install(){
    applyAzaleaDefinition();
    // Install the update compatibility layer before the release gate becomes
    // ready so the later mode controller can capture it as source ancestry.
    // Never allow this delayed installer to wrap the controller boundary.
    wrapUpdateRuntime();
    const gate=window.CCGLostSizzlerReleaseGate;if(gate&&!gate.state?.ready)return false;wrapRuntime();
    if(!state.startWrapped||(!state.updateWrapped&&!state.controllerBoundaryDeferred)||!state.enemyWrapped||!state.radarWrapped)return false;
    if(world&&host&&!host.sanctuaryScenes)try{buildScenes();enforceLakeSafety(true)}catch(_){}
    state.installed=true;document.body.dataset.v141SanctuaryAzalea="true";return true;
  }

  state.timer=setInterval(()=>{if(install()){clearInterval(state.timer);state.timer=0}},100);install();
  window.addEventListener("pagehide",()=>{if(state.timer)clearInterval(state.timer)},{once:true});
  window.CCGLostSizzlerV141SanctuaryAzalea={ESSENTIAL_KINDS,essentialPickup,buildScenes,enforceLakeSafety,drawScenes,drawAzalea,drawRadarOverlay,wrapUpdateRuntime,get state(){return state}};
})();