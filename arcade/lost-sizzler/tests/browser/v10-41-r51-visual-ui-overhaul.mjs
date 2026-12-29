import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".ogg":"audio/ogg",".mp3":"audio/mpeg"};
const sockets=new Set();
const server=http.createServer((req,res)=>{try{const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname),relative=pathname.endsWith("/")?`${pathname}index.html`:pathname,file=path.resolve(repo,`.${relative}`);if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end("not found");return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data)})}catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

try{
  const context=await browser.newContext({viewport:{width:1600,height:900}}),page=await context.newPage();page.setDefaultTimeout(45000);const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));
  await page.goto(`${origin}/arcade/lost-sizzler/`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.gameReady==="true"&&Boolean(window.CCGLostSizzlerV141R51VisualUIOverhaul)&&Boolean(window.CCGLostSizzlerV141R51WorldLighting)&&Boolean(window.CCGLostSizzlerV141R51MenuFocus)&&Boolean(window.CCGLostSizzlerV141R51RenderOwnershipFinalizer));
  await page.waitForFunction(()=>document.body.dataset.v141R51Menu==="true"&&document.body.dataset.v141R51Visual==="true"&&document.body.dataset.v141R51Lighting==="true"&&document.body.dataset.v141R51MenuFocus==="true"&&document.body.dataset.v141R51RenderOwner==="true");

  const menu=await page.evaluate(()=>({
    styled:Boolean(document.querySelector('link[data-ccg-v141-r51-style="true"]')),
    panel:document.querySelector("#menu .panel")?.classList.contains("r51-menu-panel"),
    guide:Boolean(document.getElementById("ccg-r51-menu-guide")),
    guideText:document.getElementById("ccg-r51-menu-guide")?.textContent||"",
    soloDesc:document.getElementById("solo-btn")?.dataset.r51Desc,
    retiredCreate:Boolean(document.getElementById("create-btn")),
    retiredJoin:Boolean(document.getElementById("join-btn")),
    retiredRoom:Boolean(document.getElementById("room-code")),
    retiredLobby:Boolean(document.getElementById("online-lobby")),
    focusLabel:document.getElementById("tutorial-zone-btn")?.getAttribute("aria-label")
  }));
  assert.equal(menu.styled,true);
  assert.equal(menu.panel,true);
  assert.equal(menu.guide,true);
  assert.match(menu.soloDesc,/15 floors/i);
  assert.equal(menu.retiredCreate,false,"retired Dungeon Multiplayer entry must stay absent from the R51 menu");
  assert.equal(menu.retiredJoin,false,"retired Join Online Room action must stay absent from the R51 menu");
  assert.equal(menu.retiredRoom,false,"retired room-code input must stay absent from the R51 menu");
  assert.equal(menu.retiredLobby,false,"retired online lobby must stay absent from the R51 menu");
  assert.doesNotMatch(menu.guideText,/Dungeon Multiplayer|Join Online Room|ONLINE MULTIPLAYER|four players/i,"R51 menu guidance must not restore retired online multiplayer copy");
  assert.match(menu.focusLabel,/Controls, combat, items and objectives/i);

  await page.locator("#solo-btn").click({noWaitAfter:true});
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&typeof p1!=="undefined"&&Boolean(p1));
  await page.waitForFunction(()=>Boolean(window.drawPlayer?.__ccgV141R51VisualPolish)&&Boolean(window.drawEnemy?.__ccgV141R51VisualPolish));

  const ownershipRecovery=await page.evaluate(()=>{
    const owner=window.CCGLostSizzlerV141R51RenderOwnershipFinalizer,api=window.CCGLostSizzlerV141R51VisualUIOverhaul;
    const before=owner.state.enemyRepairs;
    // Preserve the real wrapped renderer before this existing ownership-recovery fixture replaces it.
    window.__ccgR131CanonicalEnemyRenderer=window.drawEnemy;
    const lateRenderer=function r51SyntheticLateEnemyRenderer(){return "synthetic-late-renderer"};
    window.drawEnemy=lateRenderer;
    const detached=Boolean(typeof window.drawEnemy==="function"&&!window.drawEnemy.__ccgV141R51VisualPolish);
    owner.repair();
    return{detached,repaired:Boolean(window.drawEnemy?.__ccgV141R51VisualPolish),repairDelta:owner.state.enemyRepairs-before,preservedCurrent:api.state.enemySource===lateRenderer}
  });
  assert.equal(ownershipRecovery.detached,true,"fixture must reproduce a late renderer replacing R51");
  assert.equal(ownershipRecovery.repaired,true,"R51 ownership finalizer must reattach visual polish");
  assert.ok(ownershipRecovery.repairDelta>=1,"R51 ownership finalizer must record the enemy repair");
  assert.equal(ownershipRecovery.preservedCurrent,true,"R51 must wrap the active late renderer rather than discard it");

  await page.waitForTimeout(650);
  await page.waitForFunction(()=>Boolean(window.drawPlayer?.__ccgV141R51VisualPolish)&&Boolean(window.drawEnemy?.__ccgV141R51VisualPolish));
  const visual=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerV141R51VisualUIOverhaul,before={x:p1.x,y:p1.y,health:p1.health,score:typeof score!=="undefined"?score:null},player=api.playerTransform(p1),enemy=(host?.enemies||[]).find(row=>row?.alive),enemyTransformValue=enemy?api.enemyTransform(enemy):null,layer=document.getElementById("ccg-r51-world-lighting"),canvas=document.getElementById("game");
    document.body.dataset.v141R47PerformanceTier="normal";
    window.CCGLostSizzlerV141R51WorldLighting?.install?.();
    api.updateLighting();
    const normalFilter=canvas?.style.filter||"";
    document.body.dataset.v141R47PerformanceTier="severe";
    window.CCGLostSizzlerV141R51WorldLighting?.install?.();
    const severeFilter=canvas?.style.filter||"";
    document.body.dataset.v141R47PerformanceTier="normal";
    window.CCGLostSizzlerV141R51WorldLighting?.install?.();
    const after={x:p1.x,y:p1.y,health:p1.health,score:typeof score!=="undefined"?score:null};
    return{before,after,player,enemyTransformValue,layer:Boolean(layer),ambient:layer?.style.getPropertyValue("--r51-ambient-rgb"),normalFilter,severeFilter,playerWrapped:Boolean(window.drawPlayer?.__ccgV141R51VisualPolish),enemyWrapped:Boolean(window.drawEnemy?.__ccgV141R51VisualPolish),diag:{playerFrames:api.state.playerFrames,enemyFrames:api.state.enemyFrames,lightingUpdates:api.state.lightingUpdates}}
  });
  assert.deepEqual(visual.after,visual.before,"visual polish must not mutate canonical gameplay state");
  assert.equal(visual.layer,true);
  assert.ok(visual.ambient.length>0);
  assert.match(visual.normalFilter,/saturate/,"normal R47 performance tier must receive the bounded R51 canvas polish");
  assert.equal(visual.severeFilter,"","severe R47 performance tier must shed the optional R51 canvas filter");
  assert.equal(visual.playerWrapped,true);
  assert.equal(visual.enemyWrapped,true);
  assert.ok(Number.isFinite(visual.player.sx)&&Number.isFinite(visual.player.sy));
  assert.ok(visual.diag.playerFrames>0,"real player renderer must pass through R51");
  assert.ok(visual.diag.enemyFrames>=0);
  assert.ok(visual.diag.lightingUpdates>0);

  // R131: draw an active Charger through the restored REAL wrapped renderer.
  // The earlier ownership test deliberately injected a synthetic drawEnemy,
  // so it must not remain active for the combat-visibility regression.
  await page.waitForFunction(()=>typeof lostSizzlerPixelAssets!=="undefined"&&
    lostSizzlerPixelAssets.enemyOrcGrunt?.complete&&lostSizzlerPixelAssets.enemyOrcGrunt.naturalWidth>=32);
  await page.emulateMedia({reducedMotion:"reduce"});
  const warning=await page.evaluate(()=>{
    const canonical=window.__ccgR131CanonicalEnemyRenderer;
    const graphics=typeof ctx!=="undefined"?ctx:null;
    const perf=window.CCGLostSizzlerV142R70RenderPerformance;
    if(typeof canonical!=="function"||!canonical.__ccgV141R51VisualPolish||!graphics||!perf)return{ready:false};
    window.drawEnemy=canonical;
    delete window.__ccgR131CanonicalEnemyRenderer;
    window.CCGLostSizzlerV141R51RenderOwnershipFinalizer?.repair?.();
    if(!window.drawEnemy?.__ccgV141R51VisualPolish)return{ready:false};
    const stateBefore={x:p1.x,y:p1.y,health:p1.health,score:typeof score==="number"?score:null,gold:run?.gold};
    const priorArc=graphics.arc,hadOwnArc=Object.prototype.hasOwnProperty.call(graphics,"arc"),priorQuality=perf.state.quality;
    const priorTier=document.body.dataset.v141R47PerformanceTier;
    const enemy={id:"r131-live-charger",kind:"charger",alive:true,x:p1.x,y:p1.y,aiState:"idle",
      hp:3,maxHp:3,chargeTarget:{x:p1.x+3,y:p1.y},chargeTelegraphMs:360,facing:{x:1,y:0}};
    const puny=window.CCGPunyEnemyVisuals?.diagnostics;
    const beforeDraws=Number(puny?.draws)||0;
    let arcs=0;
    try{
      perf.state.quality="severe";
      document.body.dataset.v141R47PerformanceTier="severe";
      graphics.arc=function(...args){arcs++;return priorArc.apply(this,args)};
      graphics.save();graphics.setTransform(1,0,0,1,0,0);
      try{
        const s=enemyScreen(enemy),cx=s.x+C.tile/2,cy=s.y+C.tile/2,radius=Math.max(19,Math.round(C.tile*.45));
        window.drawEnemy(enemy);
        const activeArcs=arcs,activePunyDraws=(Number(puny?.draws)||0)-beforeDraws;
        const ringPixel=Array.from(graphics.getImageData(Math.round(cx+radius),Math.round(cy),1,1).data);
        enemy.chargeTelegraphMs=0;
        window.drawEnemy(enemy);
        const inactiveArcs=arcs-activeArcs;
        const stateAfter={x:p1.x,y:p1.y,health:p1.health,score:typeof score==="number"?score:null,gold:run?.gold};
        return{ready:true,reduced:perf.reducedMotion(),quality:perf.quality(),activeArcs,activePunyDraws,
          ringPixel,inactiveArcs,stateBefore,stateAfter,restored:Boolean(window.drawEnemy.__ccgV141R51VisualPolish)};
      }finally{graphics.restore()}
    }finally{
      perf.state.quality=priorQuality;
      document.body.dataset.v141R47PerformanceTier=priorTier;
      if(hadOwnArc)graphics.arc=priorArc;else delete graphics.arc;
      if(typeof enemyVisuals!=="undefined"&&typeof enemyVisuals.delete==="function")enemyVisuals.delete(enemy.id);
    }
  });
  await page.emulateMedia({reducedMotion:"no-preference"});
  assert.equal(warning.ready,true,"R131 must restore and use the actual wrapped enemy renderer");
  assert.equal(warning.restored,true);
  assert.equal(warning.reduced,true,"live Charger warning must remain visible with reduced motion");
  assert.equal(warning.quality,"severe","live Charger warning must survive severe Canvas quality");
  assert.equal(warning.activePunyDraws,1,"fixture must actually use the preferred Puny Charger sprite");
  assert.equal(warning.activeArcs,2,"live enemy-renderer path must draw the two-ring charge warning");
  assert.ok(warning.ringPixel[0]>warning.ringPixel[2]&&warning.ringPixel[1]>warning.ringPixel[2],
    "the live post-sprite warning must leave actual warm warning pixels");
  assert.equal(warning.inactiveArcs,0,"the live enemy renderer must not draw expired charge warnings");
  assert.deepEqual(warning.stateAfter,warning.stateBefore,"Charger warning must leave gameplay state unchanged");


  // Exercise the review's real exploration/fullscreen working set, using the
  // actual generator and Canvas painter rather than the small starting camera.
  const stoneCacheWork=await page.evaluate(()=>{
    const savedWorld=world,savedFloor=run.floor,originalCreate=document.createElement,originalDraw=ctx.drawImage;
    let allocations=0,submissions=0;
    document.createElement=function(tag,...args){if(tag==="canvas")allocations++;return originalCreate.call(this,tag,...args)};
    ctx.drawImage=function(...args){submissions++;return originalDraw.apply(this,args)};
    try{
      run.floor=1;world=W.generate("ccg-premium-visual-baseline-2026-10-09-F1");
      const geometry=JSON.stringify(world.map),tiles=[];
      for(let y=0;y<world.map.length;y++)for(let x=0;x<world.map[y].length;x++){
        if(world.map[y][x]===0)continue;
        const n=world.map[y-1]?.[x]===0,e=world.map[y]?.[x+1]===0,
          so=world.map[y+1]?.[x]===0,w=world.map[y]?.[x-1]===0,
          mask=(n?1:0)|(e?2:0)|(so?4:0)|(w?8:0);
        if(!mask)continue;
        const room=world.rooms[W.roomAt(world,x,y)],h=tileHash(x,y,room?.variant||0),
          th=W.themeAt(world,x+(so?0:w?-1:e?1:0),y+(so?1:w||e?0:-1));
        tiles.push({x,y,h,key:`${mask}:${h%3}:${th.wall}:${th.hi}`});
      }
      let visible=null,region=null;
      outer:for(let y=0;y<=world.map.length-24;y++)for(let x=0;x<=world.map[0].length-40;x++){
        const rows=tiles.filter(t=>t.x>=x&&t.x<x+40&&t.y>=y&&t.y<y+24);
        if(new Set(rows.map(t=>t.key)).size>=76){visible=rows;region={x,y};break outer}
      }
      if(!visible)throw new Error("fixed seed must reproduce at least 76 original variants in a 40x24 viewport");
      const paint=(rows,label)=>{
        const before=allocations,beforeSubmissions=submissions,builds=dungeonRenderPerformance.stoneReliefRasterBuilds||0,start=performance.now();
        for(const t of rows){
          drawDungeonStoneRelief({x:(t.x-region.x)*C.tile,y:(t.y-region.y)*C.tile},t.x,t.y,t.h);
        }
        return{label,tiles:rows.length,submissions:submissions-beforeSubmissions,allocations:allocations-before,
          rasterBuilds:(dungeonRenderPerformance.stoneReliefRasterBuilds||0)-builds,
          cpuSubmissionMs:Number((performance.now()-start).toFixed(3)),
          entries:dungeonStoneReliefCache.size,pixelBytes:dungeonStoneReliefBytes};
      };
      const phases=[paint(visible,"cold-large-viewport")];
      for(let frame=0;frame<3;frame++)phases.push(paint(visible,"warm-large-viewport"));
      const scrolled=tiles.filter(t=>t.x>=region.x+20&&t.x<region.x+60&&t.y>=region.y&&t.y<region.y+24);
      phases.push(paint(scrolled,"scroll"),paint(scrolled,"warm-scroll"),paint(visible,"return"));
      phases.push(paint(tiles,"explore-whole-world"),paint(visible,"return-after-exploration"));
      const retired=[...dungeonStoneReliefCache.values()];
      world=W.generate("ccg-premium-visual-baseline-2026-10-09-F1");
      phases.push(paint(visible,"new-world"),paint(visible,"warm-new-world"));
      const handoffRetired=[...dungeonStoneReliefCache.values()].every(atlas=>!retired.includes(atlas))&&retired.every(atlas=>atlas.width===0&&atlas.height===0);
      const pixels=[...dungeonStoneReliefCache.values()].reduce((sum,atlas)=>sum+atlas.width*atlas.height*4,0);
      const immutable=JSON.stringify(world.map)===geometry;
      run.floor=4;world=W.generate("ccg-premium-visual-baseline-2026-10-09-F4");
      const quality=dungeonRenderPerformance.quality;
      try{dungeonRenderPerformance.quality="severe";renderView(p1,{x:0,y:0,w:canvas.width,h:canvas.height})}
      finally{dungeonRenderPerformance.quality=quality}
      return{region,originalVariants:new Set(visible.map(t=>t.key)).size,phases,handoffRetired,immutable,
        pixelBytes:pixels,laterFloorEntries:dungeonStoneReliefCache.size,laterFloorBytes:dungeonStoneReliefBytes,
        byteBudget:DUNGEON_STONE_PIXEL_BUDGET,entryLimit:DUNGEON_STONE_ATLAS_LIMIT};
    }finally{document.createElement=originalCreate;ctx.drawImage=originalDraw;world=savedWorld;run.floor=savedFloor}
  });
  assert.ok(stoneCacheWork.originalVariants>=76,"large viewport must exceed the old FIFO limit");
  for(const phase of stoneCacheWork.phases){
    assert.ok(phase.entries<=stoneCacheWork.entryLimit&&phase.pixelBytes<=stoneCacheWork.byteBudget);
    if(phase.label.startsWith("warm")||phase.label.startsWith("return")){
      assert.equal(phase.allocations,0,phase.label+" must allocate zero offscreen canvases");
      assert.equal(phase.rasterBuilds,0,phase.label+" must rebuild zero stone rasters");
    }
  }
  assert.ok(stoneCacheWork.phases.find(row=>row.label==="new-world").allocations>0,"world handoff must build fresh atlases");
  assert.equal(stoneCacheWork.handoffRetired,true);assert.equal(stoneCacheWork.immutable,true);
  assert.equal(stoneCacheWork.laterFloorEntries,0);assert.equal(stoneCacheWork.laterFloorBytes,0);
  assert.equal(stoneCacheWork.pixelBytes,stoneCacheWork.phases.find(row=>row.label==="warm-new-world").pixelBytes);
  console.log("R127 real Canvas cache work (CPU submission, not GPU timing): "+JSON.stringify(stoneCacheWork));

  // R208: the general campaign captures do not guarantee every landmark and
  // wall-light sprite is on screen. Exercise the actual renderer and decoded
  // assets in a focused real-Canvas fixture, then restore the original scene.
  // The baseline workflow temporarily substitutes the R207 renderer.
  if(await page.evaluate(()=>typeof drawDungeonLandmarkR208==="function"&&typeof drawDungeonWallTorchR208==="function")){
    await page.waitForFunction(()=>lostSizzlerPixelAssets.premiumLandmarksR208?.complete&&lostSizzlerPixelAssets.premiumLandmarksR208.naturalWidth===336&&lostSizzlerPixelAssets.torchSconceFrames.every(a=>a?.complete&&a.naturalWidth>0));
    await page.waitForFunction(()=>window.CCGLostSizzlerEnvironmentAtlasFix?.state?.installed===true&&window.__CCG_LOST_SIZZLER_QUALITY_V135__===true);
    await page.emulateMedia({reducedMotion:"reduce"});
    await page.waitForFunction(()=>dungeonReducedMotion());
    const beforeRenderer=path.basename(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR||"")==="dungeon-r125-visual-before";
    const focused=await page.evaluate(()=>{
      const state=()=>JSON.stringify({floor:run.floor,player:[p1.x,p1.y,p1.health],score:typeof score==="number"?score:null,gold:run.gold,map:world.map,decor:world.decor,lights:world.wallLights});
      const before=state(),quality=dungeonRenderPerformance.quality,originalLights=world.wallLights,originalCam=cam,originalView=view,originalFocus=focus;
      const originalDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage"),art=lostSizzlerPixelAssets.premiumLandmarksR208,frames=lostSizzlerPixelAssets.torchSconceFrames;
      const calls=[],types=["obelisk","statue","pedestal","reactor","coil","arch","shield","pool"],landmarks=[],torchFrames=[];
      const ordinary=world.rooms.findIndex(room=>room&&!room.sanctuary&&!room.traderRoom&&!room.sigilRoom&&!room.voidRoom&&!room.grandHall);
      if(ordinary<0)throw Error("R208 needs an ordinary generated room");
      const room=world.rooms[ordinary];let tile=null;
      for(let y=room.y;y<room.y+room.h&&!tile;y++)for(let x=room.x;x<room.x+room.w;x++)if(W.roomAt(world,x,y)===ordinary){tile={x,y};break}
      if(!tile)throw Error("R208 needs a real ordinary room coordinate");
      // The preceding cache fixture switches worlds; an interpolated camera can
      // still be following the previous room. Preserve it and position this
      // fixture deterministically before exercising the real visibility guards.
      const backup=ctx.getImageData(0,0,canvas.width,canvas.height),w=8*C.tile,h=3*C.tile;
      if(canvas.width<w||canvas.height<h)throw Error("R208 focused canvas too small");
      ctx.save();
      try{
        ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
        dungeonRenderPerformance.quality="rich";ctx.fillStyle="#161820";ctx.fillRect(0,0,w,h);
        ctx.drawImage=function(image,...args){if(image===art)calls.push({kind:"landmark",cell:args[0]/42});else if(frames.includes(image))calls.push({kind:"torch",frame:frames.indexOf(image)});return originalDraw.call(this,image,...args)};
        for(const [i,type] of types.entries()){
          const result=drawDungeonLandmarkR208({type,...tile},{x:i*C.tile,y:0});
          const pixel=ctx.getImageData(i*C.tile,0,C.tile,C.tile).data;
          let changed=0;for(let j=0;j<pixel.length;j+=4)if(pixel[j]!==22||pixel[j+1]!==24||pixel[j+2]!==32)changed++;
          landmarks.push({type,result,changed,cell:calls.at(-1)?.cell});
        }
        for(let i=0;i<4;i++){
          const result=drawDungeonWallTorchR208({x:i*C.tile,y:C.tile*1.25},0,i*120,true,false);
          torchFrames.push({result,frame:calls.at(-1)?.frame});
        }
        const sheet=document.createElement("canvas");sheet.width=w;sheet.height=h;sheet.getContext("2d").putImageData(ctx.getImageData(0,0,w,h),0,0);
        const x=Math.round(p1.x),y=Math.round(p1.y);
        focus=p1;view={x:0,y:0,w:canvas.width,h:canvas.height};cam=cameraClampFor(x,y,view);
        world.wallLights=[{x,y,radius:5,roomId:W.roomAt(world,x,y)}];
        const inView=tileInRenderView(x,y,4),near=md(focus,world.wallLights[0])<=12;
        if(!inView||!near)throw Error('R208 wall-light fixture outside its real camera/visibility guards: '+JSON.stringify({x,y,cam,view,inView,near}));
        const phase=tileHash(x,y,0)%4;
        const n=calls.length;drawWallLights();drawWallLights();const reduced=calls.slice(n).filter(c=>c.kind==="torch").map(c=>c.frame);
        dungeonRenderPerformance.quality="severe";const severeStart=calls.length;drawWallLights();drawWallLights();
        const severeFrames=calls.slice(severeStart).filter(c=>c.kind==="torch").map(c=>c.frame);
        const severeProbe=[];for(const clock of [0,120,360]){const start=calls.length;const drawn=drawDungeonWallTorchR208({x:0,y:C.tile*1.25},0,clock,true,true);severeProbe.push({drawn,frames:calls.slice(start).filter(c=>c.kind==="torch").map(c=>c.frame)})}
        const severeAssetDraws=severeFrames.length;
        const staticSevereSource=/if\(severe\)animateFx=false;/.test(String(drawDungeonWallTorchR208));
        const severeLandmark=drawDungeonLandmarkR208({type:"pool",...tile},{x:0,y:0});
        return{landmarks,torchFrames,reduced,phase,inView,near,severeAssetDraws,severeFrames,severeProbe,staticSevereSource,severeLandmark,reducedMotion:dungeonReducedMotion(),sheet:sheet.toDataURL("image/png"),before};
      }finally{
        world.wallLights=originalLights;dungeonRenderPerformance.quality=quality;cam=originalCam;view=originalView;focus=originalFocus;
        if(hadDraw)ctx.drawImage=originalDraw;else delete ctx.drawImage;
        ctx.restore();ctx.putImageData(backup,0,0);
        if(state()!==before)throw Error("R208 visual fixture altered gameplay state");
      }
    });
    await page.emulateMedia({reducedMotion:"no-preference"});
    assert.equal(focused.landmarks.length,8);
    for(const [i,row] of focused.landmarks.entries()){assert.equal(row.result,true,row.type);assert.equal(row.cell,i);assert.ok(row.changed>20,row.type+" must paint actual non-background pixels")}
    assert.deepEqual(focused.torchFrames.map(row=>row.result),[true,true,true,true]);
    assert.deepEqual(focused.torchFrames.map(row=>row.frame),[0,1,2,3]);
    assert.equal(focused.inView,true);assert.equal(focused.near,true);assert.equal(focused.reducedMotion,true);assert.deepEqual(focused.reduced,[focused.phase,focused.phase],"actual wall-light owner must use a stable licensed frame in reduced motion");
    // The comparison-only historical renderer may intentionally omit torch art under load.
    // The current candidate must paint a stable decoded frame, without animation or landmarks.
    if(beforeRenderer&&!focused.staticSevereSource){assert.equal(focused.severeAssetDraws,0);assert.deepEqual(focused.severeProbe.map(row=>row.drawn),[false,false,false]);assert.ok(focused.severeProbe.every(row=>row.frames.length===0))}
    else{assert.equal(focused.severeAssetDraws,2);assert.deepEqual(focused.severeFrames,[focused.phase,focused.phase]);assert.deepEqual(focused.severeProbe.map(row=>row.drawn),[true,true,true]);assert.deepEqual(focused.severeProbe.map(row=>row.frames),[[0],[0],[0]])}
    assert.equal(focused.severeLandmark,false);
    if(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR){
      const dir=path.resolve(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR);fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,"r208-focused-landmarks-torches.png"),Buffer.from(focused.sheet.split(",")[1],"base64"));
      const {sheet,before,...metrics}=focused;fs.writeFileSync(path.join(dir,"r208-focused-landmarks-torches.json"),JSON.stringify(metrics,null,2));
    }
    console.log("R208 actual decoded Canvas landmark pixels, wall-light owner, animation frames, reduced motion and severe presentation PASS");
  }

  // R210: prove all 140 material cells on the actual decoded Canvas path.
  // The before-renderer workflow has no R210 owner, so only the new candidate
  // exercises this additional contract. General matched captures remain intact.
  if(await page.evaluate(()=>typeof drawDungeonBiomeFurnitureR210==="function")){
    await page.waitForFunction(()=>lostSizzlerPixelAssets.premiumBiomeFurnitureR210?.complete&&lostSizzlerPixelAssets.premiumBiomeFurnitureR210.naturalWidth===420&&lostSizzlerPixelAssets.premiumBiomeFurnitureR210.naturalHeight===588);
    const focused=await page.evaluate(()=>{
      const state=()=>JSON.stringify({floor:run.floor,player:[p1.x,p1.y,p1.health],score:typeof score==="number"?score:null,gold:run.gold,map:world.map,decor:world.decor,rooms:world.rooms});
      const before=state(),oldFloor=run.floor,quality=dungeonRenderPerformance.quality,oldDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage");
      const ordinary=world.rooms.findIndex(room=>room&&!room.sanctuary&&!room.traderRoom&&!room.sigilRoom&&!room.voidRoom&&!room.grandHall);
      if(ordinary<0)throw Error("R210 requires a generated ordinary room");
      const room=world.rooms[ordinary];let tile=null;
      for(let y=room.y;y<room.y+room.h&&!tile;y++)for(let x=room.x;x<room.x+room.w;x++)if(W.roomAt(world,x,y)===ordinary){tile={x,y};break}
      if(!tile)throw Error("R210 requires a real ordinary room coordinate");
      const sheet=document.createElement("canvas");sheet.width=420;sheet.height=588;const out=sheet.getContext("2d");
      const backup=ctx.getImageData(0,0,42,42),calls=[],cells=[],rasters=new Set();
      const variants=[["crate",0],["crate",1],["barrel",0],["barrel",1],["bookcase",0],["shelf",0],["table",0],["desk",0],["bench",0],["roundChair",0]];
      ctx.save();
      try{
        ctx.setTransform(1,0,0,1,0,0);ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";ctx.shadowBlur=0;ctx.imageSmoothingEnabled=false;
        dungeonRenderPerformance.quality="rich";
        ctx.drawImage=function(image,...args){if(image===r210FurnitureRaster){calls.push(args);rasters.add(image)}return oldDraw.call(this,image,...args)};
        for(let floor=2;floor<=15;floor++){
          run.floor=floor;
          for(const [col,[type,variant]] of variants.entries()){
            ctx.fillStyle="#161820";ctx.fillRect(0,0,42,42);
            const n=calls.length,result=drawDungeonBiomeFurnitureR210({type,...tile},{x:0,y:0},variant);
            const pixel=ctx.getImageData(0,0,42,42);let changed=0;
            for(let j=0;j<pixel.data.length;j+=4)if(pixel.data[j]!==22||pixel.data[j+1]!==24||pixel.data[j+2]!==32)changed++;
            out.putImageData(pixel,col*42,(floor-2)*42);
            cells.push({floor,col,type,result,changed,draws:calls.length-n,source:calls.at(-1)?.slice(0,4)});
          }
        }
        const n=calls.length;
        run.floor=1;const floorOne=drawDungeonBiomeFurnitureR210({type:"crate",...tile},{x:0,y:0},0);
        run.floor=2;dungeonRenderPerformance.quality="severe";const severe=drawDungeonBiomeFurnitureR210({type:"crate",...tile},{x:0,y:0},0);
        dungeonRenderPerformance.quality="rich";
        const unsupported=drawDungeonBiomeFurnitureR210({type:"reactor",...tile},{x:0,y:0},0),protectedResults=[];
        for(const key of ["sanctuary","traderRoom","sigilRoom","voidRoom","grandHall"]){
          const had=Object.hasOwn(room,key),value=room[key];
          try{room[key]=true;protectedResults.push(drawDungeonBiomeFurnitureR210({type:"crate",...tile},{x:0,y:0},0))}
          finally{if(had)room[key]=value;else delete room[key]}
        }
        return{cells,rasterCount:rasters.size,rasterWidth:r210FurnitureRaster?.width,rasterHeight:r210FurnitureRaster?.height,floorOne,severe,unsupported,protectedResults,fallbackDraws:calls.length-n,sheet:sheet.toDataURL("image/png")};
      }finally{
        run.floor=oldFloor;dungeonRenderPerformance.quality=quality;
        if(hadDraw)ctx.drawImage=oldDraw;else delete ctx.drawImage;
        ctx.restore();ctx.putImageData(backup,0,0);
        if(state()!==before)throw Error("R210 fixture changed gameplay state");
      }
    });
    assert.equal(focused.cells.length,140);
    for(const row of focused.cells){
      assert.equal(row.result,true,"R210 "+row.floor+" "+row.type);
      assert.equal(row.draws,1);
      assert.deepEqual(row.source,[row.col*42,(row.floor-2)*42,42,42]);
      assert.ok(row.changed>20,"R210 cell must paint real pixels");
    }
    assert.equal(focused.rasterCount,1);assert.equal(focused.rasterWidth,420);assert.equal(focused.rasterHeight,588);
    assert.equal(focused.floorOne,false);assert.equal(focused.severe,false);assert.equal(focused.unsupported,false);
    assert.deepEqual(focused.protectedResults,[false,false,false,false,false]);assert.equal(focused.fallbackDraws,0);
    if(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR){
      const dir=path.resolve(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR);fs.mkdirSync(dir,{recursive:true});
      fs.writeFileSync(path.join(dir,"r210-focused-campaign-furniture.png"),Buffer.from(focused.sheet.split(",")[1],"base64"));
      const {sheet,...metrics}=focused;fs.writeFileSync(path.join(dir,"r210-focused-campaign-furniture.json"),JSON.stringify(metrics,null,2));
    }
    console.log("R210 all 140 actual decoded Canvas furniture cells, single raster, severe and protected-room fallback PASS");
  }

  // Optional evidence capture for the approved premium-dungeon visual programme.
  // Run locally with CCG_DUNGEON_VISUAL_BASELINE_DIR=/path/to/output.
  // CI continues checking normal visual behaviour without extra build minutes or
  // recording screenshots. These measurements are RAF intervals, not GPU timings.
  if(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR){
    const output=path.resolve(process.env.CCG_DUNGEON_VISUAL_BASELINE_DIR);
    fs.mkdirSync(output,{recursive:true});
    const samples=[];
    // Every bounded capture reports its precise location before touching the
    // browser. A stalled evaluate must fail with an actionable stage, not a
    // silent workflow-wide timeout. Partial evidence is not a passing baseline.
    const progress=[];
    const stage=async(label,work,limit=90000)=>{
      const started=Date.now();let timer;
      console.log("[visual] START "+label);
      try{
        const result=await Promise.race([Promise.resolve().then(work),new Promise((_,reject)=>{
          timer=setTimeout(()=>reject(Error("Visual capture timed out: "+label+" after "+limit+" ms")),limit);
        })]);
        progress.push({label,status:"complete",elapsedMs:Date.now()-started});
        console.log("[visual] DONE "+label+" "+(Date.now()-started)+" ms");
        return result;
      }catch(error){progress.push({label,status:"failed",elapsedMs:Date.now()-started,error:String(error)});throw error}
      finally{clearTimeout(timer);fs.writeFileSync(path.join(output,"capture-progress.json"),JSON.stringify(progress,null,2))}
    };

    // R284: all-floor screenshots show starting rooms. Capture the actual
    // generated sanctuary on both devices and compare the exact R283 renderer.
    const sanctuarySamples=[];
    const sanctuaryPath="arcade/lost-sizzler/js/v10-41-sanctuary-azalea.js";
    const previousRef="bb9146d41c4a2437b6441edab01f9e432e25d9a1";
    const previousBlob="163b8b7094063142cbc0d90dd42acc352176fe60";
    const currentBlob="aa80cb84658aedf28cb79d903edf358111529a2a";
    const {createHash}=await import("node:crypto");
    const hashBlob=bytes=>createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex");
    const isR284=hashBlob(fs.readFileSync(path.join(repo,sanctuaryPath)))===currentBlob;
    let previousSanctuary=null;
    if(isR284){
      // Keep the exact historical renderer as a hash-pinned test-only fixture.
      // A shallow Actions checkout does not necessarily contain the R283 tree.
      previousSanctuary=fs.readFileSync(path.resolve(here,"../fixtures/r283-sanctuary-renderer.js.txt"));
      assert.equal(hashBlob(previousSanctuary),previousBlob,"Before renderer must be the exact R283 source");
    }
    const captureSanctuary=async(page,label,target=null)=>{
      const result=await page.evaluate(({target,candidate})=>{
        const scenes=host?.sanctuaryScenes||[];
        const saved={x:p1.x,y:p1.y,rx:p1.rx,ry:p1.ry},oldQuality=dungeonRenderPerformance.quality,oldCam=cam,oldView=view,oldFocus=focus;
        const originalDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage"),cameraEntries=Array.from(cameras,([key,value])=>[key,{...value}]);
        const state=()=>JSON.stringify({map:world.map,scenes:host.sanctuaryScenes||[],blocking:host.blockingDecor,items:host.items});
        const before=state(),blocked=new Set((host.blockingDecor||[]).map(q=>q.x+","+q.y));
        const names=["sanctuary-nature-r237.png","fish-r245.png","water-r262.png","tree-r247.png"];
        let chosen=null;
        try{
          for(const scene of scenes){
            if(target&&scene.roomId!==target.roomId)continue;
            if(scene.lake.length<6||!scene.trees.length)continue;
            const room=world.rooms[scene.roomId],points=target?[target.position]:[scene.regen,...scene.trees];
            if(!target)for(let y=room.y+1;y<room.y+room.h-1;y++)for(let x=room.x+1;x<room.x+room.w-1;x++)points.push({x,y});
            for(const q of points){
              if(!q||world.map[q.y]?.[q.x]!==0||blocked.has(q.x+","+q.y))continue;
              Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});
              if(!scene.lake.every(cell=>visibleTo(p1,cell.x,cell.y))||!scene.trees.some(cell=>visibleTo(p1,cell.x,cell.y)))continue;
              chosen={scene,position:{x:q.x,y:q.y}};break;
            }
            if(chosen)break;
          }
          if(!chosen)return null;
          const calls=[],otherWaterCalls=[],viewport={x:0,y:0,w:canvas.width,h:canvas.height};
          dungeonRenderPerformance.quality="rich";
          ctx.drawImage=function(image,...args){
            const name=names.find(n=>String(image?.src||"").split("?")[0].endsWith("/"+n));
            if(name&&(args.length===8||args.length===4||args.length===2)){
              const dimensions=[image.naturalWidth,image.naturalHeight];
              const source=args.length===8?args.slice(0,4):[0,0,...dimensions];
              const dest=args.length===8?args.slice(4):args.length===4?args:[...args,...dimensions];
              const t=ctx.getTransform(),x=dest[0]+dest[2]/2,y=dest[1]+dest[3]/2;
              const screen={x:t.a*x+t.c*y+t.e,y:t.b*x+t.d*y+t.f};
              if(screen.x>=0&&screen.x<canvas.width&&screen.y>=0&&screen.y<canvas.height){
                // R286 uses the same licensed shallow-water crop for non-Sanctuary
                // rain puddles. Its sub-tile destination is not a Sanctuary lake
                // surface or shoreline strip (both have at least one full tile axis).
                const otherWater=name==="water-r262.png"&&dest[2]<C.tile&&dest[3]<C.tile;
                (otherWater?otherWaterCalls:calls).push({name,source,dimensions,dest});
              }
            }
            return originalDraw.call(this,image,...args);
          };
          renderView(p1,viewport);
          const visibleCalls=calls.slice(),reducedMotion=dungeonReducedMotion();
          if(candidate&&!names.every(name=>visibleCalls.some(call=>call.name===name)))return null;
          const pixels=canvas.toDataURL("image/png"),times=[];
          for(let i=0;i<7;i++){calls.length=0;const started=performance.now();renderView(p1,viewport);times.push(performance.now()-started)}
          times.sort((a,b)=>a-b);
          return{floor:run.floor,seed:String(PGR.floorSeed(run)),roomId:chosen.scene.roomId,position:chosen.position,
            scene:JSON.stringify(chosen.scene),viewport:{width:innerWidth,height:innerHeight},canvas:{width:canvas.width,height:canvas.height},
            reducedMotion,visibleCalls,otherWaterCalls:otherWaterCalls.slice(),cpuMedianMs:times[3],cpuMaxMs:times[6],pixels};
        }finally{
          Object.assign(p1,saved);dungeonRenderPerformance.quality=oldQuality;cam=oldCam;view=oldView;focus=oldFocus;
          cameras.clear();for(const [key,value] of cameraEntries)cameras.set(key,value);
          if(hadDraw)ctx.drawImage=originalDraw;else delete ctx.drawImage;
          if(state()!==before)throw Error("R284 sanctuary rendering mutated gameplay geometry");
        }
      },{target,candidate:!target});
      if(!result)return null;
      const {pixels,...metrics}=result;
      fs.writeFileSync(path.join(output,label+"-sanctuary.png"),Buffer.from(pixels.split(",")[1],"base64"));
      return metrics;
    };

    // R285: capture the same generated room and actual renderer in both revisions.
    // Historical renderer is a pinned local test fixture, never a production override.
    const r285RendererPath="arcade/lost-sizzler/js/game-render.js";
    const r285CurrentBlob="a019205dd7101192c1be6624371dcbb4fef550f8";
    const r285PreviousBlob="847dd43b8ba370e8d5460ac003a90cc8cd8db2ad";
    const isR285=hashBlob(fs.readFileSync(path.join(repo,r285RendererPath)))===r285CurrentBlob;
    const r285Samples=[];
    const r285Kinds=["carpet","masonry","masonry-wall","embers","arrows"];
    let r285PreviousRenderer=null;
    if(isR285){
      r285PreviousRenderer=fs.readFileSync(path.resolve(here,"../fixtures/r284-game-render.js.txt"));
      assert.equal(hashBlob(r285PreviousRenderer),r285PreviousBlob,"Exact R284 renderer required for paired comparison");
    }
    const captureR285=async(capturePage,label,kind,target=null)=>{
      const result=await capturePage.evaluate(({kind,target})=>{
        const saved={x:p1.x,y:p1.y,rx:p1.rx,ry:p1.ry},oldElapsed=host.floorElapsed,oldQuality=dungeonRenderPerformance.quality,oldCam=cam,oldView=view,oldFocus=focus;
        const originalDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage"),cameraEntries=Array.from(cameras,([key,value])=>[key,{...value}]);
        const geometry=()=>JSON.stringify({map:world.map,rooms:world.rooms,hazards:host.hazardRooms,blocking:host.blockingDecor});
        const before=geometry(),blocked=new Set((host.blockingDecor||[]).map(q=>q.x+","+q.y)),names={carpet:"carpet-r245.png",masonry:"masonry-r246.png","masonry-wall":"masonry-r246.png",embers:"hazards-r248.png",arrows:"hazards-r248.png"};
        const hazardKind=kind==="embers"||kind==="arrows";
        const possible=target?[target]:hazardKind?(host.hazardRooms||[]).filter(h=>h.type===kind).flatMap(h=>h.cells.map(q=>({roomId:h.roomId,position:{x:q.x,y:q.y}}))):
          world.rooms.filter(r=>kind==="carpet"?r.grandHall&&!(host.hazardRooms||[]).some(h=>h.roomId===r.id):!r.grandHall&&!r.sanctuary&&!r.traderRoom&&!r.sigilRoom&&!r.voidRoom&&["IRON_KEEP","MOSS_CRYPT","EMBER_DUNGEON","BLOOD_CITADEL","SPIDER_NEST"].includes(r.theme)).flatMap(r=>{
            const x=Math.floor(r.x+r.w/2),y=Math.floor(r.y+r.h/2);
            if(kind==="carpet"){
              const points=[];
              for(let d=0;d<=Math.max(r.w,r.h);d++)for(const sign of d===0?[1]:[1,-1]){
                const q=r.grandHallAxis==="horizontal"?{x:x+d*sign,y}:{x,y:y+d*sign};
                if(q.x<r.x||q.x>=r.x+r.w||q.y<r.y||q.y>=r.y+r.h)continue;
                if(world.map[q.y]?.[q.x]===0&&W.roomAt(world,q.x,q.y)===r.id)points.push({roomId:r.id,position:q});
              }
              return points;
            }
            if(kind==="masonry-wall"){
              const points=[];
              for(let yy=r.y;yy<r.y+r.h;yy++)for(let xx=r.x;xx<r.x+r.w;xx++){
                if(world.map[yy]?.[xx]!==0||W.roomAt(world,xx,yy)!==r.id)continue;
                if([[0,-1],[1,0],[0,1],[-1,0]].some(([dx,dy])=>world.map[yy+dy]?.[xx+dx]===1))
                  points.push({roomId:r.id,position:{x:xx,y:yy}});
              }
              return points;
            }
            return [{roomId:r.id,position:{x,y}},{roomId:r.id,position:{x:x+1,y}},{roomId:r.id,position:{x,y:y+1}}];
          });
        let calls=[];
        try{
          dungeonRenderPerformance.quality="rich";
          ctx.drawImage=function(image,...args){
            const name=String(image?.src||"").split("?")[0].split("/").pop();
            if(name===names[kind]&&args.length===8&&(!hazardKind||(kind==="arrows"?args[0]===64:args[0]<64))&&(kind!=="masonry-wall"||args[1]===16)&&(kind!=="masonry"||args[1]===0)){
              const dest=args.slice(4),t=ctx.getTransform(),x=dest[0]+dest[2]/2,y=dest[1]+dest[3]/2;
              const screen={x:t.a*x+t.c*y+t.e,y:t.b*x+t.d*y+t.f};
              if(screen.x>=0&&screen.x<canvas.width&&screen.y>=0&&screen.y<canvas.height)
                calls.push({name,source:args.slice(0,4),dimensions:[image.naturalWidth,image.naturalHeight]});
            }
            return originalDraw.call(this,image,...args);
          };
          for(const point of possible){
            const q=point.position,room=world.rooms[point.roomId];
            if(!room||world.map[q.y]?.[q.x]!==0||blocked.has(q.x+","+q.y))continue;
            let elapsed=target?target.elapsed:0;
            if(hazardKind&&!target){
              const hazard=(host.hazardRooms||[]).find(h=>h.roomId===point.roomId&&h.type===kind);
              if(!hazard)continue;
              elapsed=-1;
              for(let t=50;t<=24000;t+=50)if(SYS.hazardCellState(hazard,q.x,q.y,t).active){elapsed=t;break}
              if(elapsed<0)continue;
            }
            Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});host.floorElapsed=elapsed;
            cameras.clear();calls=[];
            const viewport={x:0,y:0,w:canvas.width,h:canvas.height};
            renderView(p1,viewport);calls=[];
            renderView(p1,viewport);
            const visibleCalls=calls.slice();
            if(!target&&!visibleCalls.length)continue;
            const pixels=canvas.toDataURL("image/png"),times=[];
            for(let n=0;n<7;n++){calls=[];const started=performance.now();renderView(p1,viewport);times.push(performance.now()-started)}
            times.sort((a,b)=>a-b);
            return{kind,roomId:point.roomId,position:q,elapsed,floor:run.floor,runSeed:String(run.seed),seed:String(PGR.floorSeed(run)),room:JSON.stringify(room),hazard:JSON.stringify((host.hazardRooms||[]).find(h=>h.roomId===point.roomId)||null),reducedMotion:dungeonReducedMotion(),visibleCalls,cpuMedianMs:times[3],cpuMaxMs:times[6],pixels};
          }
          return null;
        }finally{
          Object.assign(p1,saved);host.floorElapsed=oldElapsed;dungeonRenderPerformance.quality=oldQuality;cam=oldCam;view=oldView;focus=oldFocus;
          cameras.clear();for(const [key,value] of cameraEntries)cameras.set(key,value);
          if(hadDraw)ctx.drawImage=originalDraw;else delete ctx.drawImage;
          if(geometry()!==before)throw Error("R285 visual capture changed generated geometry");
        }
      },{kind,target});
      if(!result)return null;
      const {pixels,...metrics}=result;
      fs.writeFileSync(path.join(output,label+"-"+kind+".png"),Buffer.from(pixels.split(",")[1],"base64"));
      return metrics;
    };

    // R286: the standard floor view starts far from the boss. Capture
    // original monster art from actual generated encounters, not mock actors.
    const bossSamples=[];
    // The comparison job may substitute a historical renderer. Use its actual authored sprite owner, never infer a renderer version from the output directory.
    const captureLegacyR286Boss=async(page,label,floor)=>{
      const result=await page.evaluate(floor=>{
        const boss=host.enemies.find(e=>e.alive&&e.r114GrotesqueBoss&&Number(e.r114BossFloor)===floor);
        if(!boss)throw Error("Generated boss missing on floor "+floor);
        const sheet=lostSizzlerPixelAssets.npcArtistR286;
        if(!sheet?.complete||sheet.naturalWidth!==512||sheet.naturalHeight!==512)throw Error("Original 0x72 atlas not decoded");
        const row=floor===5?332:floor===10?380:428;
        const saved={x:p1.x,y:p1.y,rx:p1.rx,ry:p1.ry},oldQuality=dungeonRenderPerformance.quality,oldCam=cam,oldView=view,oldFocus=focus;
        const cameraEntries=Array.from(cameras,([key,value])=>[key,{...value}]),originalDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage");
        const before=JSON.stringify(boss),calls=[];
        try{
          const positions=[];
          for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
            if(Math.abs(dx)+Math.abs(dy)<1||Math.abs(dx)+Math.abs(dy)>3)continue;
            const x=boss.x+dx,y=boss.y+dy;
            if(W.walkable(world.map,x,y,host)&&!host.enemies.some(e=>e.alive&&e.x===x&&e.y===y))positions.push({x,y});
          }
          const q=positions.find(q=>{Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});return visibleTo(p1,boss.x,boss.y)});
          if(!q)throw Error("No visible boss vantage on floor "+floor);
          dungeonRenderPerformance.quality="rich";
          ctx.drawImage=function(image,...args){
            if(image===sheet&&args.length===8&&args[1]===row&&args[2]===32&&args[3]===36){
              const t=ctx.getTransform(),x=args[4]+args[6]/2,y=args[5]+args[7]/2;
              const screen={x:t.a*x+t.c*y+t.e,y:t.b*x+t.d*y+t.f};
              if(screen.x>=0&&screen.x<canvas.width&&screen.y>=0&&screen.y<canvas.height)calls.push({source:args.slice(0,4),dest:args.slice(4),screen});
            }
            return originalDraw.call(this,image,...args);
          };
          renderView(p1,{x:0,y:0,w:canvas.width,h:canvas.height});
          if(!calls.length)throw Error("Actual boss sprite not visible on floor "+floor);
          return {floor,name:boss.r114BossName,seed:String(PGR.floorSeed(run)),position:q,sourceRow:row,reducedMotion:dungeonReducedMotion(),calls,pixels:canvas.toDataURL("image/png")};
        }finally{
          Object.assign(p1,saved);dungeonRenderPerformance.quality=oldQuality;cam=oldCam;view=oldView;focus=oldFocus;
          cameras.clear();for(const [key,value] of cameraEntries)cameras.set(key,value);
          if(hadDraw)ctx.drawImage=originalDraw;else delete ctx.drawImage;
          if(JSON.stringify(boss)!==before)throw Error("Boss capture mutated combat actor");
        }
      },floor);
      const {pixels,...metrics}=result;
      assert.ok(metrics.calls.every(c=>c.source[1]===metrics.sourceRow&&c.dest[2]===88&&c.dest[3]===99),"Original boss cell geometry");
      fs.writeFileSync(path.join(output,label+"-r286-boss-floor-"+floor+".png"),Buffer.from(pixels.split(",")[1],"base64"));
      bossSamples.push({device:label,...metrics});
    };
    const captureR286Boss=async(page,label,floor)=>{
      const result=await page.evaluate(floor=>{
        const boss=host.enemies.find(e=>e.alive&&e.r114GrotesqueBoss&&Number(e.r114BossFloor)===floor);
        if(!boss)throw Error("Generated boss missing on floor "+floor);
        const kind=floor===5?"maw":floor===10?"furnace":"archivist";
        if(typeof r380BossCells==="undefined"||typeof r380BossCell!=="function")throw Error("R380 boss artwork unavailable");
        const saved={x:p1.x,y:p1.y,rx:p1.rx,ry:p1.ry},oldQuality=dungeonRenderPerformance.quality,oldCam=cam,oldView=view,oldFocus=focus;
        const cameraEntries=Array.from(cameras,([key,value])=>[key,{...value}]),originalDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage");
        const before=JSON.stringify(boss),calls=[];
        try{
          const positions=[];
          for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
            if(Math.abs(dx)+Math.abs(dy)<1||Math.abs(dx)+Math.abs(dy)>3)continue;
            const x=boss.x+dx,y=boss.y+dy;
            if(W.walkable(world.map,x,y,host)&&!host.enemies.some(e=>e.alive&&e.x===x&&e.y===y))positions.push({x,y});
          }
          const q=positions.find(q=>{Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});return visibleTo(p1,boss.x,boss.y)});
          if(!q)throw Error("No visible boss vantage on floor "+floor);
          dungeonRenderPerformance.quality="rich";
          ctx.drawImage=function(image,...args){
            const cell=Array.from(r380BossCells.entries()).find(([key,bitmap])=>bitmap===image&&key.startsWith(kind+":"));
            if(cell&&args.length===4&&image.width===48&&image.height===54){
              const t=ctx.getTransform(),x=args[0]+args[2]/2,y=args[1]+args[3]/2;
              const screen={x:t.a*x+t.c*y+t.e,y:t.b*x+t.d*y+t.f};
              const data=image.getContext("2d").getImageData(0,0,48,54).data;
              let opaque=0;for(let i=3;i<data.length;i+=4)if(data[i])opaque++;
              if(screen.x>=0&&screen.x<canvas.width&&screen.y>=0&&screen.y<canvas.height&&opaque>400)calls.push({source:[0,0,48,54],cell:cell[0],dest:args.slice(),screen,opaque});
            }
            return originalDraw.call(this,image,...args);
          };
          renderView(p1,{x:0,y:0,w:canvas.width,h:canvas.height});
          if(!calls.length)throw Error("Actual boss sprite not visible on floor "+floor);
          return {floor,name:boss.r114BossName,seed:String(PGR.floorSeed(run)),position:q,artKind:kind,reducedMotion:dungeonReducedMotion(),calls,pixels:canvas.toDataURL("image/png")};
        }finally{
          Object.assign(p1,saved);dungeonRenderPerformance.quality=oldQuality;cam=oldCam;view=oldView;focus=oldFocus;
          cameras.clear();for(const [key,value] of cameraEntries)cameras.set(key,value);
          if(hadDraw)ctx.drawImage=originalDraw;else delete ctx.drawImage;
          if(JSON.stringify(boss)!==before)throw Error("Boss capture mutated combat actor");
        }
      },floor);
      const {pixels,...metrics}=result;
      assert.ok(metrics.calls.length&&metrics.calls.every(c=>c.cell.startsWith(metrics.artKind+":")&&c.source[2]===48&&c.source[3]===54&&c.opaque>400&&c.dest[2]===88&&c.dest[3]===99),"Actual R380 boss cell identity, geometry and nonempty pixels");
      fs.writeFileSync(path.join(output,label+"-r286-boss-floor-"+floor+".png"),Buffer.from(pixels.split(",")[1],"base64"));
      bossSamples.push({device:label,...metrics});
    };

    // R286: capture the actual generated Count and dedicated hazard cells,
    // irrespective of the historical R285 renderer blob. Test-only activation
    // and camera relocation are restored synchronously before the next frame.
    const r286RoomSamples=[],r286RoomDevices=new Set();
    const captureR286Room=async(page,label,kind)=>{
      const result=await page.evaluate(kind=>{
        const count=kind==="count",actor=count?host.stalker:null;
        if(count&&!actor)return null;
        const hazards=count?[]:(host.hazardRooms||[]).filter(h=>h.type===kind);
        if(!count&&!hazards.length)return null;
        const before=JSON.stringify({actor:host.stalker,hazards:host.hazardRooms,map:world.map,decor:world.decor});
        const saved={x:p1.x,y:p1.y,rx:p1.rx,ry:p1.ry},oldAwake=actor?.awake,oldElapsed=host.floorElapsed,oldQuality=dungeonRenderPerformance.quality,oldCam=cam,oldView=view,oldFocus=focus;
        const cameraEntries=Array.from(cameras,([key,value])=>[key,{...value}]),originalDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage");
        const nativeRotor=kind==="blade"&&typeof r346DrawSteelRotor==="function";
        // Main may genuinely be the older R346 rotor. The candidate must
        // retain the expanded R446 geometry; compare each real art revision.
        const rotorProfile=nativeRotor?(typeof r446BladePose==="function"?"r446":"r346"):null;
        if(nativeRotor&&typeof r333DrawBladeCassette!=="function")throw Error("Native steel rotor missing its mechanical cassette owner");
        const originalRotor=nativeRotor?r346DrawSteelRotor:null,originalCassette=nativeRotor?r333DrawBladeCassette:null;
        const nativeArrow=kind==="arrows"&&hazards.some(h=>h.r298ArrowMechanism)&&typeof r325DrawCrossbowLauncher==="function";
        const originalLauncher=nativeArrow?r325DrawCrossbowLauncher:null;
        const assets=lostSizzlerPixelAssets,expected=count?[assets.npcArtistR286]:kind==="blade"?(nativeRotor?[]:[assets.bladeHazard,assets.hazardHole]):kind==="embers"?[...(assets.emberBedsR286||[]),assets.hazardsR248]:[assets.hazardCrossbowR286,assets.hazardsR248];
        if(expected.some(a=>!a?.complete||!a.naturalWidth))return null;
        const targets=count?[{cell:actor,hazard:null}]:hazards.flatMap(h=>(h.cells||[]).map(cell=>({cell,hazard:h})));
        let calls=[],targetCell=null,activeCassette=false;const testedViews=new Set();
        // R478: the R346/R446 blade is drawn in native Canvas, not via
        // blade-saw.png. Observe the actual active target cassette and rotor,
        // including the four steel faces and eight sharpened edges it paints.
        // The legacy bitmap probe remains intact for older comparison builds.
        // Stop at the first real active target draw; validate its geometry
        // outside evaluate. A wrong face/edge count must fail immediately,
        // not cause hundreds of increasingly expensive re-render attempts.
        // R460 draws real mechanical launchers in Canvas rather than the
        // historical crossbow bitmap. Require BOTH visible native geometry
        // and the actual R248 flying bolt, not merely any hazard art.
        const hasCapture=()=>nativeRotor?calls.some(c=>c.renderer==="native-steel-rotor"&&c.active):nativeArrow?calls.some(c=>c.renderer==="native-crossbow"&&c.firing&&c.strokes>=3)&&calls.some(c=>c.asset===1&&c.source?.[0]===64):calls.some(c=>c.asset===0);
        let probes=0;const probeStarted=performance.now(),probeLimit=24;
        try{
          dungeonRenderPerformance.quality="rich";
          if(actor)actor.awake=true;
          ctx.drawImage=function(image,...args){
            if(expected.includes(image)&&(!count||args.length===8&&args[1]===225&&args[2]===16&&args[3]===23)){
              const dest=args.length===8?args.slice(4):args.length===4?args:null;
              if(dest){const t=ctx.getTransform(),x=dest[0]+dest[2]/2,y=dest[1]+dest[3]/2,screen={x:t.a*x+t.c*y+t.e,y:t.b*x+t.d*y+t.f};
                if(screen.x>=0&&screen.x<canvas.width&&screen.y>=0&&screen.y<canvas.height)calls.push({asset:expected.indexOf(image),name:String(image.src||"").split("?")[0].split("/").pop(),source:args.length===8?args.slice(0,4):null,screen});}
            }
            return originalDraw.call(this,image,...args);
          };
          if(nativeArrow){
            r325DrawCrossbowLauncher=function(s,dir,state,still){
              const t=ctx.getTransform(),x=s.x+C.tile*.5,y=s.y+C.tile*.5,screen={x:t.a*x+t.c*y+t.e,y:t.b*x+t.d*y+t.f};
              if(!state?.firing||screen.x<0||screen.x>=canvas.width||screen.y<0||screen.y>=canvas.height)return originalLauncher.call(this,s,dir,state,still);
              const stroke=ctx.stroke,hadStroke=Object.hasOwn(ctx,"stroke");let strokes=0;
              ctx.stroke=function(...args){strokes++;return stroke.apply(this,args)};
              try{const result=originalLauncher.call(this,s,dir,state,still);calls.push({renderer:"native-crossbow",screen,firing:true,dir,progress:state.progress,strokes});return result}
              finally{if(hadStroke)ctx.stroke=stroke;else delete ctx.stroke}
            };
          }
          if(nativeRotor){
            r333DrawBladeCassette=function(s,active,warning){
              const target=targetCell&&ws(targetCell.x,targetCell.y);
              activeCassette=Boolean(target&&active&&!warning&&s.x===target.x&&s.y===target.y);
              return originalCassette.call(this,s,active,warning);
            };
            r346DrawSteelRotor=function(size,active,warning){
              if(!activeCassette||!active||warning)return originalRotor.call(this,size,active,warning);
              const t=ctx.getTransform(),screen={x:t.e,y:t.f};
              if(screen.x<0||screen.x>=canvas.width||screen.y<0||screen.y>=canvas.height)return originalRotor.call(this,size,active,warning);
              const originalFill=ctx.fill,hadFill=Object.hasOwn(ctx,"fill");
              let fills=0,faces=0,edges=0;
              ctx.fill=function(...args){
                fills++;if(ctx.fillStyle==="#b6c8cf")faces++;if(ctx.fillStyle==="#f5f8e9")edges++;
                return originalFill.apply(this,args);
              };
              try{
                const result=originalRotor.call(this,size,active,warning);
                calls.push({renderer:"native-steel-rotor",name:"r346DrawSteelRotor",source:null,screen,active,warning,size,tile:C.tile,faces,edges,fills});
                return result;
              }finally{if(hadFill)ctx.fill=originalFill;else delete ctx.fill;activeCassette=false}
            };
          }
          // Probe actual firing launcher cells first: their geometry and
          // the nearby flying bolt can be observed in the same real frame.
          if(nativeArrow)targets.sort((a,b)=>Number(b.cell.x===(b.cell.direction>0?b.cell.laneStart:b.cell.laneEnd))-Number(a.cell.x===(a.cell.direction>0?a.cell.laneStart:a.cell.laneEnd)));
          for(const {cell,hazard} of targets){
            targetCell=cell;
            let elapsed=oldElapsed;
            if(hazard){elapsed=-1;for(let t=50;t<=24000;t+=50)if(SYS.hazardCellState(hazard,cell.x,cell.y,t).active){elapsed=t;break}if(elapsed<0)continue}
            const candidates=[];
            for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){if(Math.abs(dx)+Math.abs(dy)<1||Math.abs(dx)+Math.abs(dy)>3)continue;const x=cell.x+dx,y=cell.y+dy;if(W.walkable(world.map,x,y,host)&&!host.enemies.some(e=>e.alive&&e.x===x&&e.y===y))candidates.push({x,y})}
            candidates.sort((a,b)=>Math.abs(a.x-cell.x)+Math.abs(a.y-cell.y)-Math.abs(b.x-cell.x)-Math.abs(b.y-cell.y)||a.y-b.y||a.x-b.x);
            for(const q of candidates){
              // A native rotor is validated at this exact target cell, not
              // merely any visible steel rotor in the same camera/phase.
              const signature=q.x+","+q.y+"|"+elapsed+(nativeRotor?"|"+cell.x+","+cell.y:"");
              if(testedViews.has(signature))continue;
              testedViews.add(signature);
              Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});host.floorElapsed=elapsed;
              if(!visibleTo(p1,cell.x,cell.y))continue;
              if(probes>=probeLimit||performance.now()-probeStarted>=20000)return {miss:true,kind,floor:run.floor,reason:"bounded visible-camera search exhausted",probes,rotorProfile};
              probes++;
              cameras.clear();calls=[];activeCassette=false;renderView(p1,{x:0,y:0,w:canvas.width,h:canvas.height});
              if(!hasCapture())continue;
              return{kind,renderer:nativeRotor?"native-steel-rotor":nativeArrow?"native-crossbow":"decoded-art",rotorProfile,probes,floor:run.floor,seed:String(PGR.floorSeed(run)),target:{x:cell.x,y:cell.y},position:q,elapsed,phase:hazard?"active":"test-awake",reducedMotion:dungeonReducedMotion(),calls,pixels:canvas.toDataURL("image/png")};
            }
          }
          return null;
        }finally{
          if(nativeArrow)r325DrawCrossbowLauncher=originalLauncher;
          if(nativeRotor){r346DrawSteelRotor=originalRotor;r333DrawBladeCassette=originalCassette}
          if(actor)actor.awake=oldAwake;Object.assign(p1,saved);host.floorElapsed=oldElapsed;dungeonRenderPerformance.quality=oldQuality;cam=oldCam;view=oldView;focus=oldFocus;
          cameras.clear();for(const [key,value] of cameraEntries)cameras.set(key,value);
          if(hadDraw)ctx.drawImage=originalDraw;else delete ctx.drawImage;
          if(JSON.stringify({actor:host.stalker,hazards:host.hazardRooms,map:world.map,decor:world.decor})!==before)throw Error("R286 room capture mutated generated state");
        }
      },kind);
      if(!result)return;
      if(result.miss){console.log("[visual] ROOM SEARCH "+label+" "+JSON.stringify(result));return}
      const {pixels,...metrics}=result,historical=path.basename(output)==="dungeon-r125-visual-before";
      if(kind==="blade"&&!historical)assert.equal(metrics.rotorProfile,"r446","Candidate must retain the expanded R446 native rotor");
      if(metrics.renderer==="native-steel-rotor"){
        assert.equal(kind,"blade");
        const profile=metrics.rotorProfile;
        assert.ok(profile==="r446"||historical&&profile==="r346","Only the historical comparison may use the old R346 rotor");
        const expectedEdges=profile==="r446"?8:4,expectedFills=profile==="r446"?29:21;
        assert.ok(metrics.calls.length&&metrics.calls.every(c=>c.renderer==="native-steel-rotor"&&c.active&&!c.warning&&c.size===c.tile*.94&&c.faces===4&&c.edges===expectedEdges&&c.fills===expectedFills),"Actual active rotor geometry must match "+profile+": "+JSON.stringify(metrics.calls));
      }else if(metrics.renderer==="native-crossbow"){
        assert.equal(kind,"arrows");
        assert.ok(metrics.calls.some(c=>c.renderer==="native-crossbow"&&c.firing&&[1,-1].includes(c.dir)&&Number.isFinite(c.progress)&&c.progress>=0&&c.progress<1&&c.strokes>=3),"Actual firing Canvas crossbow launcher geometry");
        assert.ok(metrics.calls.some(c=>c.asset===1&&c.source?.join(",")==="64,0,16,16"),"Actual decoded flying bolt from artist atlas");
      }else assert.ok(metrics.calls.length>0&&metrics.calls.some(c=>c.asset===0));
      if(kind==="count")assert.ok(metrics.calls.every(c=>c.source?.[1]===225&&c.source?.[2]===16&&c.source?.[3]===23));
      fs.writeFileSync(path.join(output,label+"-r286-room-"+kind+".png"),Buffer.from(pixels.split(",")[1],"base64"));
      r286RoomSamples.push({device:label,...metrics});
      fs.writeFileSync(path.join(output,"r286-room-visual-evidence.partial.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",samples:r286RoomSamples},null,2));
      console.log("[visual] CAPTURED "+label+" "+kind+" on floor "+metrics.floor+" ("+metrics.renderer+")");
    };
    // Destruction evidence uses disposable browser contexts after their
    // campaign captures. Actual generated furniture, canonical damage owner,
    // real decoded art, matching camera; no fabricated records.
    const r286ScenerySamples=[];
    const captureR286Scenery=async(page,label)=>{
      const supported=await page.evaluate(()=>typeof drawR286SceneryArt==="function"&&typeof r286AdoptScenery==="function");
      if(!supported)return;
      const comparison=path.basename(output)==="dungeon-r125-visual-before";
      const result=await page.evaluate(comparison=>{
        const wanted=new Set(["pot","crate","barrel"]),samples=[];
        const assets=lostSizzlerPixelAssets.sceneryR286;
        const ready=a=>a?.complete&&a.naturalWidth>0;
        if(!["pot","ornate-pot","shards-a","shards-b","closed-barrel","broken-barrel"].every(k=>ready(assets?.[k])))throw Error("R286 scenery atlas not decoded");
        for(const floor of [2,3,4,5,6,7,8,9,10,11,12,13,14,15]){
          if(!wanted.size)break;
          for(let attempt=0;attempt<3&&wanted.size;attempt++){
            if(!beginRun({seed:"r286-props-"+attempt}))throw Error("R286 scenery seed launch failed");
            run.floor=floor;run.deepest=Math.max(floor,Number(run.deepest||1));run.modifier=PGR.chooseFloorModifier(run);
            startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
            dungeonRenderPerformance.quality="rich";
            for(const type of [...wanted]){
              // R455 makes normal generated furniture authoritative.
              // A legacy scenery-only marker is not required for real breakables.
              const open=q=>r417PlayerWalkable(world.map,q.x,q.y,host)&&!host.enemies.some(e=>e.alive&&e.x===q.x&&e.y===q.y);
              let prop=null,pos=null;
              for(const d of (host.blockingDecor||[])){
                if(d.type!==type||d.structural||!(d.hp>0))continue;
                const room=world.rooms[d.roomId];
                if(!room||room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall)continue;
                const q=[[-1,0],[1,0],[0,-1],[0,1]].map(([dx,dy])=>({x:d.x+dx,y:d.y+dy})).find(q=>{
                  if(!open(q))return false;
                  Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});
                  return visibleTo(p1,d.x,d.y);
                });
                if(q){prop=d;pos=q;break;}
              }
              if(!prop)continue;
              const decor=world.decor.find(d=>d.id===prop.id),balance=()=>JSON.stringify({score,gold:p1.gold,xp:p1.xp,items:host.items.length,enemies:host.enemies.length});
              if(!decor||decor.destroyed||W.walkable(world.map,prop.x,prop.y,host))throw Error("R286 scenery intact ownership");
              const beforeBalance=balance(),id=prop.id,originalDraw=ctx.drawImage,hadDraw=Object.hasOwn(ctx,"drawImage");
              // R396's native pot used a generic primitive and had no persistent
              // ceramic wreckage; the R454+ candidate must show the actual art.
              // Only the real historical renderer is allowed this evidence path.
              const legacyNativePot=comparison&&type==="pot"&&!prop.v286SceneryOnly&&r286SceneryArtKey(decor,0)===null;
              const originalFill=ctx.fillRect,hadFill=Object.hasOwn(ctx,"fillRect");
              const keys=new Map(Object.entries(assets).map(([k,v])=>[v,k]));let calls=[],targetDepth=0;
              // Scope actual authored draw calls to this specific prop, not an
              // unrelated crate or pot elsewhere in the viewport.
              const painters=[
                [drawR286SceneryArt,fn=>{drawR286SceneryArt=fn}],
                [r294DrawNativeWoodWreckage,fn=>{r294DrawNativeWoodWreckage=fn}],
                [drawDungeonBiomeFurnitureR210,fn=>{drawDungeonBiomeFurnitureR210=fn}]
              ];
              for(const [original,set] of painters)set(function(d,...args){
                const target=d?.id===id;
                if(target)targetDepth++;
                try{return original.call(this,d,...args)}finally{if(target)targetDepth--}
              });
              const camera={x:0,y:0,w:canvas.width,h:canvas.height};
              const snap=()=>{cameras.clear();calls=[];renderView(p1,camera);return {png:canvas.toDataURL("image/png"),calls:[...calls]}};
              try{
                if(legacyNativePot)ctx.fillRect=function(x,y,w,h){
                  const q=ws(prop.x,prop.y),t=C.tile;
                  if(ctx.fillStyle==="#6f482b"&&Math.abs(x-(q.x+6))<.01&&Math.abs(y-(q.y+7))<.01&&w===t-12&&h===t-10){
                    const tr=ctx.getTransform(),cx=x+w/2,cy=y+h/2,screen={x:tr.a*cx+tr.c*cy+tr.e,y:tr.b*cx+tr.d*cy+tr.f};
                    if(screen.x>=0&&screen.x<canvas.width&&screen.y>=0&&screen.y<canvas.height)calls.push({key:"legacy-pot-primitive",screen});
                  }
                  return originalFill.call(this,x,y,w,h);
                };
                ctx.drawImage=function(image,...args){
                  const originalCrate=image===lostSizzlerPixelAssets.npcArtistR286&&args.length===8&&args[0]>=288&&args[1]>=408&&args[0]+args[2]<=304&&args[1]+args[3]<=432;
                  const cell=args.length===8&&args[2]===42&&args[3]===42&&args[1]===(floor-2)*42?args[0]/42:-1;
                  const biome=image===r210FurnitureRaster?(cell===0||cell===1?"biome-crate":cell===2||cell===3?"biome-barrel":null):null;
                  const key=keys.get(image)||biome||(originalCrate?(args[0]===288&&args[1]===408&&args[2]===16&&args[3]===24?"crate-original":"crate-boards"):null);
                  if(targetDepth>0&&key){const d=args.length===8?args.slice(4):args.length===4?args:null;if(d){
                    const tr=ctx.getTransform(),x=d[0]+d[2]/2,y=d[1]+d[3]/2,screen={x:tr.a*x+tr.c*y+tr.e,y:tr.b*x+tr.d*y+tr.f};
                    if(screen.x>=0&&screen.x<canvas.width&&screen.y>=0&&screen.y<canvas.height)calls.push({key,source:args.length===8?args.slice(0,4):null,screen});
                  }}
                  return originalDraw.call(this,image,...args);
                };
                const before=snap(),intact=legacyNativePot?["legacy-pot-primitive"]:type==="pot"?["pot","ornate-pot"]:type==="crate"?["crate-original","biome-crate"]:["closed-barrel","biome-barrel"];
                if(!before.calls.some(c=>intact.includes(c.key)))throw Error("R286 intact artist pixels not visible: "+type);
                // Exercise the real deterministic no-random-reward branch. Native furniture
                // may legitimately spawn loot or an ambush on other rolls.
                const originalRandom=Math.random;
                try{
                  Math.random=()=>.99;
                  if(!damageFurnitureAt(prop.x,prop.y,Math.max(1,Number(prop.hp)||1),p1))throw Error("R286 real damage rejected");
                }finally{Math.random=originalRandom}
                if(host.blockingDecor.some(d=>d.id===id)||!decor.destroyed||!W.walkable(world.map,prop.x,prop.y,host)||balance()!==beforeBalance)throw Error("R286 destroyed scenery changed collision/economy incorrectly");
                // Separate persistent wreckage from temporary particle overlays.
                const impact=snap();particles.length=0;rings.length=0;floaters.length=0;shake=0;
                const after=snap(),broken=type==="pot"?["shards-a","shards-b"]:type==="crate"&&typeof r293DrawCrateBoards==="function"?["crate-boards"]:["broken-barrel"];
                if(legacyNativePot){
                  if(after.calls.some(c=>c.key==="legacy-pot-primitive"||broken.includes(c.key)))throw Error("Historical native pot unexpectedly retained visible furniture after destruction");
                }else if(!after.calls.some(c=>broken.includes(c.key)))throw Error("R286 wreckage art not visible: "+type+" expected "+broken.join(",")+" observed "+JSON.stringify(after.calls.map(c=>c.key)));
                samples.push({type,floor,seed:String(PGR.floorSeed(run)),id,owner:legacyNativePot?"historical-native-primitive":prop.v286SceneryOnly?"legacy-adopted":"native",position:pos,target:{x:prop.x,y:prop.y},before,impact,after});
                wanted.delete(type);
              }finally{
                for(const [original,set] of painters)set(original);
                if(hadDraw)ctx.drawImage=originalDraw;else delete ctx.drawImage;
                if(hadFill)ctx.fillRect=originalFill;else delete ctx.fillRect;
              }
            }
          }
        }
        if(wanted.size)throw Error("Missing native generated scenery: "+[...wanted].join(","));
        return samples;
      },comparison);
      for(const sample of result){
        for(const phase of ["before","impact","after"]){
          const {png,...metrics}=sample[phase];sample[phase]=metrics;
          fs.writeFileSync(path.join(output,label+"-r286-scenery-"+sample.type+"-"+phase+".png"),Buffer.from(png.split(",")[1],"base64"));
        }
        r286ScenerySamples.push({device:label,...sample});
      }
    };
    // R287: actual generated wet stone and wind, using the native render pipeline.
    // Record only matching draw operations, not whole-frame differences caused by actors.
    const r287EnvironmentSamples=[];
    const captureR287Environment=async(page,label)=>{
      const result=await page.evaluate(async()=>{
        if(typeof r286WindLane!=="function"||!window.CCGLostSizzlerV142R6BiomeEnvironmentDirector)return [];
        const hash32=value=>{let h=2166136261>>>0;for(const ch of String(value||"")){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}h+=h<<13;h^=h>>>7;h+=h<<3;h^=h>>>17;h+=h<<5;return h>>>0};
        const out=[],t=C.tile;
        const oldNow=Object.getOwnPropertyDescriptor(performance,"now"),oldTier=document.body.dataset.v141R47PerformanceTier;
        const savedMethods=new Map(["drawImage","bezierCurveTo","stroke"].map(k=>[k,{fn:ctx[k],own:Object.hasOwn(ctx,k)}]));
        const originalWind=drawWindyCorridor;
        let calls=[],kind="",insideWind=false,pendingCurve=null,windOwners=0,waterReady=false;
        const show=(x,y)=>{const m=ctx.getTransform();return {x:m.a*x+m.c*y+m.e,y:m.b*x+m.d*y+m.f}};
        const onScreen=q=>q.x>=0&&q.x<canvas.width&&q.y>=0&&q.y<canvas.height;
        const open=(x,y)=>W.walkable(world.map,x,y,host)&&!host.enemies.some(e=>e.alive&&e.x===x&&e.y===y);
        const position=cell=>[[-1,0],[1,0],[0,-1],[0,1],[0,0]].map(([dx,dy])=>({x:cell.x+dx,y:cell.y+dy})).find(q=>open(q.x,q.y));
        const launch=(floor,attempt)=>{if(!beginRun({seed:"r287-environment-"+attempt}))throw Error("R287 environment seed launch failed");run.floor=floor;run.deepest=Math.max(floor,Number(run.deepest||1));run.modifier=PGR.chooseFloorModifier(run);startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);p1.health=p1.maxHealth=5000;};
        const place=q=>{Object.assign(p1,{x:q.x,y:q.y,rx:q.x,ry:q.y});cameras.clear();};
        const frame=time=>{
          Object.defineProperty(performance,"now",{configurable:true,value:()=>time});
          document.body.dataset.v141R47PerformanceTier="normal";dungeonRenderPerformance.quality="rich";
          try{
            cameras.clear();calls=[];windOwners=0;pendingCurve=null;shake=0;
            // Use the same complete frame owner as the gameplay loop. A viewport
            // retained across floor transitions can have stale backing-store dimensions.
            const width=canvas.width,height=canvas.height;
            const marker=[1,253,123,255],isMarker=(pixels,i)=>pixels[i]===marker[0]&&pixels[i+1]===marker[1]&&pixels[i+2]===marker[2]&&pixels[i+3]===marker[3];
            ctx.save();try{resetFrameContext();ctx.fillStyle="rgb(1,253,123)";ctx.fillRect(0,0,width,height)}finally{ctx.restore()}
            const marked=ctx.getImageData(0,0,width,height).data;
            for(let i=0;i<marked.length;i+=4)if(!isMarker(marked,i))throw Error("R287 frame probe could not cover the backing store; possible leaked clip");
            render();
            if(canvas.width!==width||canvas.height!==height)throw Error("R287 canvas resized during synchronous frame");
            const pixels=ctx.getImageData(0,0,width,height).data;
            let stalePixels=0,transparentPixels=0;
            for(let i=0;i<pixels.length;i+=4){if(isMarker(pixels,i))stalePixels++;if(pixels[i+3]!==255)transparentPixels++}
            if(stalePixels||transparentPixels)throw Error("R287 incomplete native frame: "+stalePixels+" stale, "+transparentPixels+" nonopaque pixels");
            return {time,calls:calls.slice(),windOwners,frameCoverage:{width,height,stalePixels,transparentPixels},png:canvas.toDataURL("image/png")};
          }
          finally{if(oldNow)Object.defineProperty(performance,"now",oldNow);else delete performance.now;}
        };
        try{
          ctx.drawImage=function(image,...a){
            if(kind==="water"&&a.length===8&&a[0]===18&&a[1]===2&&a[2]===12&&a[3]===12&&String(image?.src||"").split("?")[0].endsWith("/water-r262.png")){
              const screen=show(a[4]+a[6]/2,a[5]+a[7]/2);if(onScreen(screen))calls.push({source:a.slice(0,4),dest:a.slice(4),screen,alpha:ctx.globalAlpha});
            }
            return savedMethods.get("drawImage").fn.call(this,image,...a);
          };
          // Attribute actual native strokes to their wind owner, not a fixed curve signature.
          drawWindyCorridor=function(...args){
            if(kind!=="wind")return originalWind.apply(this,args);
            windOwners++;insideWind=true;
            try{return originalWind.apply(this,args)}finally{insideWind=false;pendingCurve=null}
          };
          ctx.bezierCurveTo=function(...a){
            if(insideWind&&a.length===6){const screen=show(0,0);pendingCurve=onScreen(screen)?{curve:a.slice(),screen,width:ctx.lineWidth}:null;}
            return savedMethods.get("bezierCurveTo").fn.apply(this,a);
          };
          ctx.stroke=function(...a){
            const result=savedMethods.get("stroke").fn.apply(this,a);
            if(insideWind&&pendingCurve){calls.push(pendingCurve);pendingCurve=null}
            return result;
          };
          for(const wanted of ["water","wind"]){
            kind=wanted;let found=false;
            for(const floor of wanted==="water"?[1,7]:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15]){
              if(found)break;
              for(let attempt=0;attempt<3&&!found;attempt++){
                launch(floor,attempt);
                const cells=wanted==="wind"?(host.spiderNest?.corridorCells||[]):world.rooms.flatMap(room=>{
                  const profile=room.v142Environment;if(!profile||!["threshold","bone"].includes(profile.biome)||room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall)return [];
                  const points=[];for(let y=room.y+1;y<room.y+room.h-1;y++)for(let x=room.x+1;x<room.x+room.w-1;x++){
                    const h=hash32(profile.dressingSeed+"|"+x+","+y);
                    if(world.map[y]?.[x]===0&&h%(profile.biome==="threshold"?7:17)===0&&hash32(h+"|draw")/4294967296<=profile.density+.22)points.push({x,y});
                  }return points;
                });
                for(const cell of cells.slice(0,24)){
                  const q=position(cell);if(!q)continue;place(q);if(!visibleTo(p1,cell.x,cell.y))continue;
                  // Warm the lazily loaded licensed water sprite, then restore the real clock while decoding.
                  if(wanted==="water"&&!waterReady){
                    frame(0);if(oldNow)Object.defineProperty(performance,"now",oldNow);else delete performance.now;
                    const art=new Image();art.src="/arcade/lost-sizzler/assets/pixel/visual-overhaul/dawnlike/water-r262.png?v="+encodeURIComponent(String(document.querySelector('meta[name="ccg-lost-sizzler-cache"]')?.content||"latest"));
                    await art.decode();await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));waterReady=true;place(q);
                  }
                  const geometry=()=>JSON.stringify({map:world.map,decor:world.decor,blocking:host.blockingDecor,nest:host.spiderNest?.corridorCells}),before=geometry();
                  const first=frame(0);let second=frame(650);
                  if(!first.calls.length||!second.calls.length)continue;
                  if(!dungeonReducedMotion()&&JSON.stringify(first.calls)===JSON.stringify(second.calls))second=frame(1370);
                  if(!second.calls.length)continue;
                  if(geometry()!==before)throw Error("R287 environment rendering altered generated geometry");
                  out.push({kind:wanted,floor,seed:String(PGR.floorSeed(run)),target:{x:cell.x,y:cell.y},position:q,reduced:dungeonReducedMotion(),first,second});found=true;break;
                }
              }
            }
            if(!found)throw Error("No authentic R288 generated "+wanted+" evidence (last wind owner invocations "+windOwners+")");
          }
          return out;
        }finally{
          if(oldNow)Object.defineProperty(performance,"now",oldNow);else delete performance.now;
          if(oldTier===undefined)delete document.body.dataset.v141R47PerformanceTier;else document.body.dataset.v141R47PerformanceTier=oldTier;
          drawWindyCorridor=originalWind;
          for(const [k,v] of savedMethods){if(v.own)ctx[k]=v.fn;else delete ctx[k]}
        }
      });
      for(const sample of result){
        assert.equal(sample.reduced,label.includes("reduced-motion"));
        assert.ok(sample.first.calls.length&&sample.second.calls.length);
        if(sample.kind==="wind")for(const frame of [sample.first,sample.second]){assert.ok(frame.windOwners>0,"native wind owner called");assert.ok(frame.calls.every(c=>c.curve.length===6&&c.curve.every(Number.isFinite)&&c.width>0));}
        for(const frame of [sample.first,sample.second]){assert.ok(frame.frameCoverage.width>0&&frame.frameCoverage.height>0);assert.equal(frame.frameCoverage.stalePixels,0);assert.equal(frame.frameCoverage.transparentPixels,0)}
        // Animation must vary on desktop, but reduced-motion source geometry is invariant.
        const geometry=frame=>frame.calls.map(c=>c.source?{source:c.source,dest:c.dest,alpha:c.alpha}:{curve:c.curve});
        if(sample.reduced)assert.deepEqual(geometry(sample.first),geometry(sample.second),"reduced-motion "+sample.kind+" remains static");
        else assert.notDeepEqual(geometry(sample.first),geometry(sample.second),"normal "+sample.kind+" animates");
        for(const phase of ["first","second"]){const {png,...metrics}=sample[phase];sample[phase]=metrics;fs.writeFileSync(path.join(output,label+"-r287-"+sample.kind+"-"+phase+".png"),Buffer.from(png.split(",")[1],"base64"))}
        r287EnvironmentSamples.push({device:label,...sample});
      }
    };
    const capture=async(capturePage,label)=>{
      await capturePage.bringToFront();
      const fixedSeed="ccg-premium-visual-baseline-2026-10-09";
      const launch=await capturePage.evaluate(seed=>{
        const started=beginRun({seed}),modal=document.getElementById("ccg-tutorial-stage-modal");
        return{
          started,seed:run?.seed||null,mode:String(mode),
          tutorialActive:document.body.dataset.tutorialActive==="true",
          modalVisible:Boolean(modal&&getComputedStyle(modal).display!=="none"&&
            modal.getBoundingClientRect().width>0&&modal.getBoundingClientRect().height>0)
        };
      },fixedSeed);
      assert.equal(launch.started,true,label+" must start the real fixed-seed Solo run");
      assert.equal(launch.seed,fixedSeed,label+" must use the canonical run seed");
      assert.equal(launch.mode,"playing",label+" must be in playable mode");
      assert.equal(launch.tutorialActive,false,label+" must not be in Tutorial mode");
      assert.equal(launch.modalVisible,false,label+" must not capture the Tutorial overlay");
      for(let floor=1;floor<=15;floor++){
        const sample=await stage(label+" floor "+floor+" frame metrics",()=>capturePage.evaluate(async selectedFloor=>{
          run.floor=selectedFloor;
          run.deepest=Math.max(Number(run.deepest||1),selectedFloor);
          run.floorComplete=false;
          run.modifier=PGR.chooseFloorModifier(run);
          const seed=PGR.floorSeed(run);
          startWorld(seed,false,true,false);
          mode="playing";
          setRunPresentation(true);
          p1.maxHealth=Math.max(5000,Number(p1.maxHealth||0));
          p1.health=p1.maxHealth;
          const frames=[];
          await new Promise(resolve=>{
            let previous=null;
            const frame=time=>{
              if(previous!==null)frames.push(time-previous);
              previous=time;
              if(frames.length<45)requestAnimationFrame(frame);
              else resolve();
            };
            requestAnimationFrame(frame);
          });
          const stoneBuilds=dungeonRenderPerformance.stoneReliefRasterBuilds||0;
          renderView(p1,{x:0,y:0,w:canvas.width,h:canvas.height});
          const warmCacheMisses=(dungeonRenderPerformance.stoneReliefRasterBuilds||0)-stoneBuilds;
          const adaptiveQuality=String(dungeonRenderQuality());
          // Compare fixed-rich synchronous Canvas submissions separately
          // from adaptive RAF intervals. No change to production quality.
          const controlled=[];
          const priorQuality=dungeonRenderPerformance.quality;
          try{
            dungeonRenderPerformance.quality="rich";
            const viewport={x:0,y:0,w:canvas.width,h:canvas.height};
            renderView(p1,viewport);renderView(p1,viewport);
            for(let n=0;n<7;n++){
              const started=performance.now();
              renderView(p1,viewport);
              controlled.push(performance.now()-started);
            }
          }finally{dungeonRenderPerformance.quality=priorQuality}
          const ordered=controlled.slice().sort((a,b)=>a-b);
          const controlledRichSubmissionMs={quality:"rich",count:ordered.length,
            median:Number(ordered[3].toFixed(3)),max:Number(ordered.at(-1).toFixed(3))};
          const values=[...frames].sort((a,b)=>a-b);
          const percentile=ratio=>Number(values[Math.min(values.length-1,Math.floor((values.length-1)*ratio))].toFixed(2));
          return{
            floor:selectedFloor,seed:String(seed),
            viewport:{width:innerWidth,height:innerHeight},
            canvas:{width:canvas.width,height:canvas.height},
            quality:adaptiveQuality,controlledRichSubmissionMs,
            prefersReducedMotion:matchMedia("(prefers-reduced-motion: reduce)").matches,
            renderMotionReduced:Boolean(window.CCGLostSizzlerV142R70RenderPerformance?.reducedMotion?.()),
            stonework:{cacheEntries:dungeonStoneReliefCache.size,pixelBytes:dungeonStoneReliefBytes,byteBudget:DUNGEON_STONE_PIXEL_BUDGET,entryLimit:DUNGEON_STONE_ATLAS_LIMIT,warmCacheMisses,pilot:selectedFloor===1},
            frameIntervalsMs:{count:values.length,p50:percentile(.5),p95:percentile(.95),max:percentile(1)},
            generated:{rooms:world.rooms?.length||0,wallLights:world.wallLights?.length||0,
              decor:world.decor?.length||0,wallTorches:world.decor?.filter(row=>row.type==="candleSconce").length||0}
          };
        },floor));
        assert.equal(sample.floor,floor,"visual baseline must capture the requested generated floor");
        assert.equal(sample.renderMotionReduced,sample.prefersReducedMotion,
          "the actual Canvas renderer must honour the device reduced-motion setting");
        assert.ok(sample.stonework.cacheEntries<=sample.stonework.entryLimit&&sample.stonework.pixelBytes<=sample.stonework.byteBudget,"stonework must retain its bounded bitmap budget");
        assert.equal(sample.stonework.warmCacheMisses,0,"a warmed camera must not rerasterise static stone faces");
        if(floor===1&&sample.quality!=="severe")assert.ok(sample.stonework.cacheEntries>0,
          "the Floor 1 benchmark must exercise actual cached exposed stone faces");
        assert.equal(sample.seed,`${fixedSeed}-F${floor}`,"desktop/mobile must have exactly matched seeded floor generation");
        assert.ok(sample.frameIntervalsMs.count>=40&&sample.canvas.width>0&&sample.canvas.height>0,
          "visual baseline must capture live rendered frames and a usable canvas");
        samples.push({device:label,...sample});
        await stage(label+" floor "+floor+" screenshot pair",async()=>{
          await capturePage.locator("#game").screenshot({path:path.join(output,`${label}-floor-${floor}-canvas.png`)});
          await capturePage.screenshot({path:path.join(output,`${label}-floor-${floor}-hud.png`)});
        });
        fs.writeFileSync(path.join(output,"frame-baseline.partial.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",cases:samples},null,2));

        if([5,10,15].includes(floor)){
          const historical=path.basename(output)==="dungeon-r125-visual-before";
          const usesR380=await capturePage.evaluate(()=>typeof r380DrawBossArt==="function"&&typeof r380BossCell==="function"&&typeof r380BossCells!=="undefined");
          // Main has contained R380 art since R396; the before directory is not a version identifier.
          // Only a genuinely older comparison renderer may use the legacy atlas contract.
          if(historical&&!usesR380){await stage(label+" floor "+floor+" legacy boss",()=>captureLegacyR286Boss(capturePage,label,floor));}
          else{assert.ok(usesR380,"Candidate must retain R380 boss art");await stage(label+" floor "+floor+" original boss",()=>captureR286Boss(capturePage,label,floor));}
        }
        if(await capturePage.evaluate(()=>typeof r286DrawCountArtist==="function"&&typeof r286DrawEmberBed==="function")){
          r286RoomDevices.add(label);
          for(const kind of ["count","blade","embers","arrows"]){if(!r286RoomSamples.some(row=>row.device===label&&row.kind===kind))await stage(label+" floor "+floor+" room "+kind,()=>captureR286Room(capturePage,label,kind))}
        }

        if(isR285)for(const kind of r285Kinds){
          if(r285Samples.some(row=>row.device===label&&row.kind===kind))continue;
          const candidate=await captureR285(capturePage,label+"-r285",kind);
          if(!candidate)continue;
          const dimensions=kind==="carpet"?[48,48]:kind.startsWith("masonry")?[64,32]:[80,16];
          for(const call of candidate.visibleCalls)assert.deepEqual(call.dimensions,dimensions);
          if(kind==="embers")assert.ok(candidate.visibleCalls.some(c=>c.source[0]===0||c.source[0]===16),"Active flame uses artist frame");
          if(kind==="arrows")assert.ok(candidate.visibleCalls.some(c=>c.source[0]===64),"Active arrows use artist bolt");
          if(kind==="embers"&&candidate.reducedMotion)assert.ok(candidate.visibleCalls.every(c=>c.source[0]===0||c.source[0]===32),"Reduced motion uses static flame frames");
          if(kind==="carpet")assert.equal(candidate.hazard,"null","Carpet evidence must not be obscured by dedicated hazard");
          r285Samples.push({device:label,kind,candidate});
        }

        if(isR284&&!sanctuarySamples.some(row=>row.device===label)){
          const candidate=await captureSanctuary(capturePage,label+"-r284");
          if(candidate){
            assert.equal(candidate.reducedMotion,label.includes("reduced-motion"));
            const expected={"sanctuary-nature-r237.png":[80,96],"fish-r245.png":[32,48],"water-r262.png":[64,16],"tree-r247.png":[48,48]};
            for(const call of candidate.visibleCalls){
              assert.deepEqual(call.dimensions,expected[call.name]);
              if(candidate.reducedMotion&&(call.name==="sanctuary-nature-r237.png"||call.name==="fish-r245.png"))assert.equal(call.source[0],0,"R284 reduced-motion animation must use the stable first frame");
            }
            sanctuarySamples.push({device:label,candidate});
          }
        }
      }

      if(isR285){
        // The full runtime has late decorators; a source-only seed audit cannot
        // guarantee the hall is free of hazards. Search a bounded alternative
        // set ONLY if the normal 15-floor run yielded no unobstructed carpet.
        if(!r285Samples.some(row=>row.device===label&&row.kind==="carpet")){
          for(const [suffix,floor] of [[1,3],[1,9],[1,12],[2,3],[2,9],[2,12],[3,3],[3,9],[3,12],[4,3],[4,9],[4,12]]){
            await capturePage.evaluate(({seed,floor})=>{
              if(!beginRun({seed}))throw Error("R285 alternative seed launch failed");
              run.floor=floor;run.deepest=Math.max(Number(run.deepest||1),floor);run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
              startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
            },{seed:fixedSeed+"-carpet-"+suffix,floor});
            const candidate=await captureR285(capturePage,label+"-r285","carpet");
            if(!candidate)continue;
            assert.equal(candidate.hazard,"null","Carpet evidence must not be obscured by dedicated hazard");
            for(const call of candidate.visibleCalls)assert.deepEqual(call.dimensions,[48,48]);
            r285Samples.push({device:label,kind:"carpet",candidate});break;
          }
        }
        const rows=r285Samples.filter(row=>row.device===label);
        assert.equal(rows.length,r285Kinds.length,label+" must capture each R285 artist material and trap in actual generated rooms");
        const opts=label==="desktop"?{viewport:{width:1600,height:900},reducedMotion:"no-preference"}:{viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:"reduce"};
        const baseline=await browser.newContext(opts);
        try{
          await baseline.route("https://*.supabase.co/**",route=>route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
          await baseline.route(url=>url.origin===origin&&url.pathname.endsWith("/js/game-render.js"),route=>route.fulfill({status:200,contentType:"text/javascript; charset=utf-8",body:r285PreviousRenderer}));
          await baseline.addInitScript(()=>{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")});
          const beforePage=await baseline.newPage();
          beforePage.on("pageerror",error=>errors.push(String(error?.stack||error)));
          await beforePage.goto(origin+"/arcade/lost-sizzler/?r285-material-before=1",{waitUntil:"domcontentloaded"});
          await beforePage.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerV142Bootstrap?.ready),null,{timeout:90000});
          await beforePage.locator("#solo-btn").click({noWaitAfter:true});
          await beforePage.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing",null,{timeout:20000});
          for(const row of rows){
            await beforePage.evaluate(({seed,floor})=>{
              if(!beginRun({seed}))throw Error("R285 baseline seed launch failed");
              run.floor=floor;run.deepest=Math.max(Number(run.deepest||1),floor);run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
              startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
            },{seed:row.candidate.runSeed,floor:row.candidate.floor});
            row.before=await captureR285(beforePage,label+"-r284",row.kind,row.candidate);
            assert.ok(row.before,label+" old renderer must capture matched room");
            for(const field of ["kind","floor","runSeed","seed","roomId","room","hazard","position","elapsed","reducedMotion"])assert.deepEqual(row.before[field],row.candidate[field],"Matched R285 "+field);
            assert.equal(row.before.visibleCalls.length,0,"Old renderer must not draw new atlas");
            assert.ok(Number.isFinite(row.before.cpuMedianMs)&&Number.isFinite(row.candidate.cpuMedianMs),"Paired CPU submission timing");
          }
        }finally{await baseline.close()}
      }

      if(isR284){
        const row=sanctuarySamples.find(row=>row.device===label);
        assert.ok(row,label+" must capture all four decoded artist atlases in a real generated sanctuary");
        const opts=label==="desktop"?{viewport:{width:1600,height:900},reducedMotion:"no-preference"}:
          {viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:"reduce"};
        const baseline=await browser.newContext(opts);
        try{
          await baseline.route("https://*.supabase.co/**",route=>route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
          await baseline.route(url=>url.origin===origin&&url.pathname.endsWith("/js/v10-41-sanctuary-azalea.js"),
            route=>route.fulfill({status:200,contentType:"text/javascript; charset=utf-8",body:previousSanctuary}));
          await baseline.addInitScript(()=>{
            localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");
            localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true");
          });
          const beforePage=await baseline.newPage();
          beforePage.on("pageerror",error=>errors.push(String(error?.stack||error)));
          await beforePage.goto(origin+"/arcade/lost-sizzler/?r284-sanctuary-before=1",{waitUntil:"domcontentloaded"});
          await beforePage.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerV142Bootstrap?.ready),null,{timeout:90000});
          await beforePage.locator("#solo-btn").click({noWaitAfter:true});
          await beforePage.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing",null,{timeout:20000});
          await beforePage.evaluate(({seed,floor})=>{
            if(!beginRun({seed}))throw Error("R284 baseline seed launch failed");
            run.floor=floor;run.deepest=Math.max(Number(run.deepest||1),floor);run.floorComplete=false;run.modifier=PGR.chooseFloorModifier(run);
            startWorld(PGR.floorSeed(run),false,true,false);mode="playing";setRunPresentation(true);
          },{seed:fixedSeed,floor:row.candidate.floor});
          await beforePage.waitForFunction(()=>Boolean(host?.sanctuaryScenes?.length));
          row.before=await captureSanctuary(beforePage,label+"-r283",row.candidate);
          assert.ok(row.before,label+" must capture the same generated sanctuary with the old renderer");
          for(const field of ["seed","floor","roomId","scene","position","reducedMotion"])assert.deepEqual(row.before[field],row.candidate[field],"matched sanctuary "+field);
          assert.equal(row.before.visibleCalls.length,0,"old renderer must not draw the new atlases");
          assert.ok(Number.isFinite(row.before.cpuMedianMs)&&Number.isFinite(row.candidate.cpuMedianMs),"paired CPU submission timings");
        }finally{await baseline.close()}
      }
    };
    // The existing r51 contract's first-visit Desktop page is onboarding
    // state. Keep native visual evidence isolated so a Tutorial overlay cannot
    // silently block the second fixed-seed beginRun call.
    const desktopContext=await browser.newContext({
      viewport:{width:1600,height:900},reducedMotion:"no-preference"
    });
    try{
      await desktopContext.route("https://*.supabase.co/**",route=>route.fulfill({
        status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"
      }));
      await desktopContext.addInitScript(()=>{
        localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");
        localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true");
      });
      const desktopPage=await desktopContext.newPage();
      desktopPage.on("pageerror",error=>errors.push(String(error?.stack||error)));
      await desktopPage.goto(origin+"/arcade/lost-sizzler/?r125-visual-baseline=1",{waitUntil:"domcontentloaded"});
      await desktopPage.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&
        Boolean(window.CCGLostSizzlerV142Bootstrap?.ready),null,{timeout:90000});
      await desktopPage.locator("#solo-btn").click({noWaitAfter:true});
      await desktopPage.waitForFunction(()=>document.body.dataset.runActive==="true"&&
        mode==="playing"&&document.body.dataset.tutorialActive!=="true",null,{timeout:20000});
      await capture(desktopPage,"desktop");
      await stage("desktop native scenery destruction",()=>captureR286Scenery(desktopPage,"desktop"),180000);
      await stage("desktop water and wind",()=>captureR287Environment(desktopPage,"desktop"),180000);
    }finally{
      await desktopContext.close();
    }
    const mobileContext=await browser.newContext({
      viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,hasTouch:true,reducedMotion:"reduce"
    });
    try{
      await mobileContext.route("https://*.supabase.co/**",route=>route.fulfill({
        status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"
      }));
      await mobileContext.addInitScript(()=>{
        localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");
        localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true");
      });
      const mobilePage=await mobileContext.newPage();
      await mobilePage.goto(`${origin}/arcade/lost-sizzler/?r123-visual-baseline=1`,{waitUntil:"domcontentloaded"});
      await mobilePage.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerV142Bootstrap?.ready),null,{timeout:90000});
      await mobilePage.locator("#solo-btn").click({noWaitAfter:true});
      await mobilePage.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing",null,{timeout:20000});
      await capture(mobilePage,"mobile-reduced-motion");
      await stage("mobile-reduced-motion native scenery destruction",()=>captureR286Scenery(mobilePage,"mobile-reduced-motion"),180000);
      await stage("mobile-reduced-motion water and wind",()=>captureR287Environment(mobilePage,"mobile-reduced-motion"),180000);
    }finally{
      await mobileContext.close();
    }
    fs.writeFileSync(path.join(output,"frame-baseline.json"),JSON.stringify({
      source:"Existing Canvas engine, controlled fixed run seed; adaptive RAF intervals and fixed-rich synchronous Canvas submission, not GPU timing",
      sourceHead:process.env.GITHUB_SHA||"local-working-copy",
      cacheWork:stoneCacheWork,
      cases:samples
    },null,2));
    if(r287EnvironmentSamples.length){assert.equal(r287EnvironmentSamples.length,4,"actual generated water and wind on both devices");fs.writeFileSync(path.join(output,"r287-environment-visual-evidence.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",samples:r287EnvironmentSamples},null,2));}
    if(r286ScenerySamples.length){assert.equal(r286ScenerySamples.length,6,"native pot, crate and barrel before/impact/after on both devices");fs.writeFileSync(path.join(output,"r286-scenery-visual-evidence.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",samples:r286ScenerySamples},null,2));}
    if(path.basename(output)!=="dungeon-r125-visual-before")assert.equal(r286RoomDevices.size,2,"Candidate must exercise the room renderer on both devices");
    if(r286RoomDevices.size){
      const expectedRooms=["desktop","mobile-reduced-motion"].flatMap(device=>["count","blade","embers","arrows"].map(kind=>device+":"+kind));
      assert.deepEqual([...r286RoomSamples.map(row=>row.device+":"+row.kind)].sort(),expectedRooms.sort(),"Count and all three dedicated hazard types on both devices; missing samples are never a passing baseline");
      fs.writeFileSync(path.join(output,"r286-room-visual-evidence.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",samples:r286RoomSamples},null,2));
      fs.rmSync(path.join(output,"r286-room-visual-evidence.partial.json"),{force:true});
    }
    if(bossSamples.length){assert.equal(bossSamples.length,6,"all three generated bosses on desktop and mobile");fs.writeFileSync(path.join(output,"r286-boss-visual-evidence.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",samples:bossSamples},null,2));}
    if(isR284){assert.equal(sanctuarySamples.length,2);fs.writeFileSync(path.join(output,"r284-sanctuary-visual-evidence.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",previousRef,previousBlob,currentBlob,samples:sanctuarySamples},null,2));}
    if(isR285){assert.equal(r285Samples.length,10);fs.writeFileSync(path.join(output,"r285-material-hazard-visual-evidence.json"),JSON.stringify({sourceHead:process.env.GITHUB_SHA||"local-working-copy",previousBlob:r285PreviousBlob,currentBlob:r285CurrentBlob,samples:r285Samples},null,2));}
    fs.rmSync(path.join(output,"frame-baseline.partial.json"),{force:true});
    console.log(`Visual baseline captured ${samples.length} floor/device samples in ${output}`);
  }

  const focus=await page.evaluate(async()=>{await quitToMenu();const api=window.CCGLostSizzlerV141R51MenuFocus,before=api.state.focusMoves,button=document.getElementById("tutorial-zone-btn");button.focus();await new Promise(resolve=>setTimeout(resolve,40));const style=getComputedStyle(button);return{active:document.activeElement?.id,outline:style.outlineStyle,outlineWidth:style.outlineWidth,moves:api.state.focusMoves-before,createPresent:Boolean(document.getElementById("create-btn"))}});
  assert.equal(focus.createPresent,false,"zero-server release must keep retired Create Online absent");
  assert.equal(focus.active,"tutorial-zone-btn","focus helper must work on a supported local gameplay action");
  assert.notEqual(focus.outline,"none","keyboard/controller focus must remain visually obvious");
  assert.ok(focus.moves>=1,"menu focus helper must keep keyboard/controller focus visible");
  assert.deepEqual(errors,[],`r51 browser test must not raise page errors: ${errors.join("\n")}`);
  console.log("Lost Sizzler V10.41 r51 visual polish, adaptive lighting, renderer recovery and local-menu usability passed in Chromium.");
  await context.close();
}finally{
  await browser.close().catch(()=>{});for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(()=>resolve()));
}
