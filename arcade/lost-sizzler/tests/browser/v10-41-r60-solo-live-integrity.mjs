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
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname),relative=pathname.endsWith("/")?`${pathname}index.html`:pathname,file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}
    fs.readFile(file,(error,data)=>{if(error){res.writeHead(404,{connection:"close"}).end("not found");return}res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data)});
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

try{
  const context=await browser.newContext({viewport:{width:1800,height:1000}});
  await context.addInitScript(()=>{try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}});
  const page=await context.newPage();
  page.setDefaultTimeout(45000);
  const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));

  console.log("[r60 Solo] load final live-play owner and start a canonical Solo Dungeon");
  await page.goto(`${origin}/arcade/lost-sizzler/`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerV141R60LivePlayIntegrity)&&Boolean(window.CCGLostSizzlerV141R59LiveRegressionFixes),null,{timeout:90000});
  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body.dataset.runActive==="true"&&mode==="playing"&&playMode==="solo"&&Boolean(p1)&&Boolean(host)&&window.movePlayer?.__ccgV141R60CadenceSeal===true&&window.update?.__ccgV141R60TimeSmoothing===true,null,{timeout:30000});
  // A one-tick sighting is not enough: the final Solo host must retain exactly one CCG across the guarded R60 owner cadence.
  try{
    await page.waitForFunction(()=>{
    const count=(host?.enemies||[]).filter(enemy=>String(enemy?.follower?.name||"").toUpperCase()==="CCG").length,now=performance.now();
    if(count!==1){window.__ccgR60StableCcgSince=0;return false}
    if(!Number(window.__ccgR60StableCcgSince||0))window.__ccgR60StableCcgSince=now;
    return now-Number(window.__ccgR60StableCcgSince||0)>=200
    },null,{timeout:5000,polling:25});
  }catch(error){
    // Preserve the exact roster and cadence assertion. Capture the actual
    // failing random run rather than changing its seed or retrying it.
    const evidence=await page.evaluate(()=>{
      const api=window.CCGLostSizzlerV141R60LivePlayIntegrity,rows=host?.enemies||[];
      return {seed:run?.seed,floor:run?.floor,floorSeed:run?String(PGR.floorSeed(run)):"",mode,playMode,runActive:document.body.dataset.runActive,tutorialActive:document.body.dataset.tutorialActive,hidden:document.hidden,stableSince:window.__ccgR60StableCcgSince||0,
        ccg:rows.filter(enemy=>String(enemy?.follower?.name||"").toUpperCase()==="CCG").map(enemy=>({id:enemy.id,x:enemy.x,y:enemy.y,alive:enemy.alive})),
        named:rows.filter(enemy=>enemy?.follower||enemy?.championName||enemy?.namedEnemy||enemy?.ccgBoss).map(enemy=>({id:enemy.id,name:enemy.follower?.name||enemy.championName||enemy.namedEnemy||"",alive:enemy.alive,roomId:W.roomAt(world,enemy.x,enemy.y)})),
        deepRooms:(world?.rooms||[]).filter(room=>room&&!room.sanctuary&&Number(room.depth||0)>2).map(room=>({id:room.id,depth:room.depth})),
        owner:{insertions:api?.state?.ccgInsertions,installed:api?.state?.installed,lastError:api?.state?.lastError,startWrapped:api?.state?.startWrapped}};
    });
    console.error("[r60 Solo] failed stable roster evidence: "+JSON.stringify(evidence));
    throw error;
  }

  console.log("[r60 Solo] AZALEA portrait and CCG roster must be restored");
  const roster=await page.evaluate(()=>{
    const azalea=window.CCG_CONFIG.followerElites.find(row=>row.name==="AZALEA"),ccg=(host.enemies||[]).filter(enemy=>String(enemy?.follower?.name||"").toUpperCase()==="CCG");
    PGR.recordNamedEncounter?.("AZALEA",false);showNamedDossier("AZALEA",false);
    const portrait=document.querySelector("#named-dossier-list .focused img")?.getAttribute("src")||"";
    hideNamedDossier();
    return{azaleaAvatar:String(azalea?.avatar||""),portrait,ccgCount:ccg.length,ccgAlive:ccg.filter(enemy=>enemy.alive).length};
  });
  assert.equal(roster.azaleaAvatar,"assets/parsnip-celery.png","AZALEA config must own her actual portrait asset");
  assert.match(roster.portrait,/parsnip-celery\.png/,`AZALEA dossier must not fall back to the CCG logo: ${JSON.stringify(roster)}`);
  assert.equal(roster.ccgCount,1,`Solo Dungeon must contain exactly one CCG named enemy on the current floor: ${JSON.stringify(roster)}`);

  console.log("[r60 Solo] visual interpolation must scale with elapsed time rather than rendered-frame count");
  const smoothing=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerV141R60LivePlayIntegrity,actor={x:10,y:10,rx:9,ry:10};
    const a16=api.timeSmoothingAlpha(.32,1000/60),a45=api.timeSmoothingAlpha(.32,45),a90=api.timeSmoothingAlpha(.32,90);
    api.applyTimeSmoothing([{player:actor,rx:9,ry:10,x:10,y:10,base:.32}],45);
    return{a16,a45,a90,rx:actor.rx};
  });
  assert.ok(Math.abs(smoothing.a16-.32)<.01,`time smoothing must preserve the established 60 Hz feel: ${JSON.stringify(smoothing)}`);
  assert.ok(smoothing.a45>.55&&smoothing.a90>.8,`slow rendered frames must visually catch up instead of sliding behind the physical player: ${JSON.stringify(smoothing)}`);
  assert.ok(smoothing.rx>9.55,`45 ms smoothing must close more than half of a one-tile visual gap: ${JSON.stringify(smoothing)}`);

  const SAMPLE_MS=1600;
  console.log("[r60 Solo] establish actual simulation-time rate before pause cycling");
  const baselineStart=await page.evaluate(()=>Number(run?.elapsed||0));
  await page.waitForTimeout(SAMPLE_MS);
  const baselineEnd=await page.evaluate(()=>Number(run?.elapsed||0));
  const baselineSim=baselineEnd-baselineStart,baselineRate=baselineSim/SAMPLE_MS;
  assert.ok(baselineSim>300,`Solo simulation clock must advance before the pause test: ${baselineSim} ms`);
  assert.ok(baselineRate<1.45,`baseline Solo simulation must not already outrun wall time: ${baselineRate.toFixed(2)}x`);

  console.log("[r60 Solo] six real pause/resume cycles must not accelerate simulation");
  for(let cycle=0;cycle<6;cycle++){
    await page.keyboard.press("KeyP");await page.waitForFunction(()=>mode==="paused");
    await page.evaluate(()=>{const until=performance.now()+320;while(performance.now()<until){}});
    await page.waitForTimeout(50);
    await page.keyboard.press("KeyP");await page.waitForFunction(()=>mode==="playing");
    await page.waitForTimeout(75);
  }
  const afterStart=await page.evaluate(()=>Number(run?.elapsed||0));
  await page.waitForTimeout(SAMPLE_MS);
  const afterEnd=await page.evaluate(()=>Number(run?.elapsed||0));
  const afterSim=afterEnd-afterStart,afterRate=afterSim/SAMPLE_MS,rateRatio=afterRate/Math.max(.01,baselineRate);
  assert.ok(afterSim>300,`Solo simulation clock must continue after repeated pauses: ${afterSim} ms`);
  assert.ok(afterRate<1.45,`repeated pauses must never make the Solo simulation run faster than wall time: baseline=${baselineRate.toFixed(2)}x after=${afterRate.toFixed(2)}x`);
  assert.ok(rateRatio>=.55&&rateRatio<=1.45,`six resumes must not multiply Solo simulation speed: baseline=${baselineRate.toFixed(2)}x after=${afterRate.toFixed(2)}x ratio=${rateRatio.toFixed(2)}`);

  console.log("[r60 Solo] duplicate movement calls after pause cycling must be cadence-blocked");
  const movement=await page.evaluate(()=>{
    const inspectChain=fn=>{
      const links=["__ccgOriginal","__ccgV141Original","__ccgV141TutorialOriginal","__ccgV141R27Original","__ccgV141R25Original"],seen=new Set(),chain=[];let current=fn,depth=0;
      while(typeof current==="function"&&!seen.has(current)&&depth<48){
        seen.add(current);
        const markers=Object.getOwnPropertyNames(current).filter(name=>name.startsWith("__ccgV141")||name==="__tutorial"||name==="__ccgOriginal").sort();
        chain.push({depth,name:String(current.name||"anonymous"),markers});
        current=links.map(key=>current?.[key]).find(value=>typeof value==="function"&&value!==current&&!seen.has(value))||null;depth++;
      }
      return{depth:chain.length,r60Layers:chain.filter(row=>row.markers.includes("__ccgV141R60CadenceSeal")).length,spyFinalLayers:chain.filter(row=>row.markers.includes("__ccgV141SpyFinal")).length,chain};
    };
    const dirs=[{dx:1,dy:0,code:"ArrowRight"},{dx:-1,dy:0,code:"ArrowLeft"},{dx:0,dy:1,code:"ArrowDown"},{dx:0,dy:-1,code:"ArrowUp"}],blocked=host.blockingDecor||[],enemies=host.enemies||[];
    // R417 made friendly NPCs solid only to players; the old generic
    // walkable() fixture also admitted live generators, chests and bridges.
    // Choose a real unobstructed gameplay lane before measuring cadence.
    const forbidden=SYS.lootForbiddenCells(host),same=(q,x,y)=>q&&q.x===x&&q.y===y;
    const occupied=(x,y)=>[world.start,world.exit,host.guardian,host.stalker,host.rescue,...(host.chests||[]),...(host.switches||[]),...(host.items||[]),...(host.weightBridge?.bridgeTiles||[]),...(host.weightBridge?.pitTiles||[])].some(q=>same(q,x,y)&&q.active!==false&&q.alive!==false);
    const open=(x,y)=>r417PlayerWalkable(world.map,x,y,host)&&!SYS.inSanctuary(world,x,y)&&!forbidden.has(x+","+y)&&!occupied(x,y)&&!blocked.some(row=>Number(row.x)===x&&Number(row.y)===y)&&!enemies.some(row=>row?.alive&&Number(row.x)===x&&Number(row.y)===y);
    let choice=null;
    for(let y=2;y<world.map.length-2&&!choice;y++)for(let x=2;x<world.map[y].length-2&&!choice;x++)for(const dir of dirs){
      const roomId=W.roomAt(world,x,y),room=world.rooms?.[roomId];
      if(!room||room.dedicatedHazard||room.dangerous||room.weightBridgeRoom||room.memoryPuzzleRoom||room.sequenceTorchRoom||room.sigilRoom)continue;
      if([0,1,2].every(k=>open(x+dir.dx*k,y+dir.dy*k)&&W.roomAt(world,x+dir.dx*k,y+dir.dy*k)===roomId)&&!W.tunnelDestination(world,x,y,dir.dx,dir.dy)&&!W.tunnelDestination(world,x+dir.dx,y+dir.dy,dir.dx,dir.dy)){choice={x,y,...dir};break}
    }
    if(!choice)throw new Error("R60 Solo cadence fixture could not find a three-cell open lane");
    p1.x=choice.x;p1.y=choice.y;p1.rx=choice.x;p1.ry=choice.y;p1.hitStunMs=0;move1=0;input.clear();input.add(choice.code);
    const api=window.CCGLostSizzlerV141R60LivePlayIntegrity,r30=window.CCGLostSizzlerV141R30,seal=window.CCGLostSizzlerV141R30OwnerSeal;
    const blocksBefore=Number(api.state.movementBlocks||0),callAt=performance.now(),ownership=inspectChain(window.movePlayer);
    movePlayer(p1,choice.dx,choice.dy,false);
    const single={x:Number(p1.x),y:Number(p1.y),mode:String(mode||""),hitStun:Number(p1.hitStunMs||0),blocks:Number(api.state.movementBlocks||0)-blocksBefore};
    movePlayer(p1,choice.dx,choice.dy,false);
    const first={single,x:Number(p1.x),y:Number(p1.y),blocks:Number(api.state.movementBlocks||0)-blocksBefore,cadence:Number(api.movementCadence(p1)),callAt,ownership,r30GoldenSame:Boolean(r30?.state?.goldenMove===window.movePlayer),r30GoldenPromotions:Number(r30?.state?.goldenMovePromotions||0),r30Repairs:Number(r30?.state?.ownershipRepairs||0),sealRepairs:Number(seal?.state?.repairs||0),sealBlockedWrites:Number(seal?.state?.blockedWrites||0)};
    input.delete(choice.code);return{choice,first};
  });
  assert.equal(movement.first.single.x,movement.choice.x+movement.choice.dx,`the first eligible move must advance exactly one physical tile on X: ${JSON.stringify(movement)}`);
  assert.equal(movement.first.single.y,movement.choice.y+movement.choice.dy,`the first eligible move must advance exactly one physical tile on Y: ${JSON.stringify(movement)}`);
  assert.equal(movement.first.x,movement.first.single.x,`the second immediate move must not advance on X: ${JSON.stringify(movement)}`);
  assert.equal(movement.first.y,movement.first.single.y,`the second immediate move must not advance on Y: ${JSON.stringify(movement)}`);
  assert.ok(movement.first.blocks>=1,`the duplicate post-pause move must be rejected by the cadence owner: ${JSON.stringify(movement)}`);
  await page.waitForTimeout(Math.ceil(movement.first.cadence)+30);
  const dossierBoundary=await page.evaluate(()=>{
    const before=String(mode||""),panel=document.getElementById("named-dossier-panel"),visible=Boolean(panel&&!panel.classList.contains("hidden"));
    if(before==="dossier")hideNamedDossier();
    return{before,visible,after:String(mode||""),runActive:document.body.dataset.runActive==="true"};
  });
  assert.ok(dossierBoundary.before==="playing"||(dossierBoundary.before==="dossier"&&dossierBoundary.visible),`movement cadence fixture encountered an unexpected non-gameplay mode: ${JSON.stringify(dossierBoundary)}`);
  assert.equal(dossierBoundary.after,"playing",`closing a legitimate named dossier must return the Solo run to playing mode: ${JSON.stringify(dossierBoundary)}`);
  assert.equal(dossierBoundary.runActive,true,`closing a legitimate named dossier must preserve the active Solo run: ${JSON.stringify(dossierBoundary)}`);
  if(dossierBoundary.before==="dossier")await page.waitForTimeout(Math.ceil(movement.first.cadence)+30);
  const movementAfter=await page.evaluate(({choice,first})=>{
    const inspectChain=fn=>{
      const links=["__ccgOriginal","__ccgV141Original","__ccgV141TutorialOriginal","__ccgV141R27Original","__ccgV141R25Original"],seen=new Set(),chain=[];let current=fn,depth=0;
      while(typeof current==="function"&&!seen.has(current)&&depth<48){
        seen.add(current);
        const markers=Object.getOwnPropertyNames(current).filter(name=>name.startsWith("__ccgV141")||name==="__tutorial"||name==="__ccgOriginal").sort();
        chain.push({depth,name:String(current.name||"anonymous"),markers});
        current=links.map(key=>current?.[key]).find(value=>typeof value==="function"&&value!==current&&!seen.has(value))||null;depth++;
      }
      return{depth:chain.length,r60Layers:chain.filter(row=>row.markers.includes("__ccgV141R60CadenceSeal")).length,spyFinalLayers:chain.filter(row=>row.markers.includes("__ccgV141SpyFinal")).length,chain};
    };
    const targetX=choice.x+choice.dx*2,targetY=choice.y+choice.dy*2,api=window.CCGLostSizzlerV141R60LivePlayIntegrity,r30=window.CCGLostSizzlerV141R30,seal=window.CCGLostSizzlerV141R30OwnerSeal;
    host.enemies=(host.enemies||[]).filter(row=>!(row?.alive&&Number(row.x)===targetX&&Number(row.y)===targetY));
    p1.hitStunMs=0;move1=0;input.clear();input.add(choice.code);
    const blocksBefore=Number(api.state.movementBlocks||0),before={x:Number(p1.x),y:Number(p1.y)},callAt=performance.now(),ownership=inspectChain(window.movePlayer);
    movePlayer(p1,choice.dx,choice.dy,false);input.delete(choice.code);
    return{x:Number(p1.x),y:Number(p1.y),before,elapsedSinceFirst:callAt-Number(first.callAt||0),blocksDelta:Number(api.state.movementBlocks||0)-blocksBefore,move1:Number(move1||0),hitStun:Number(p1.hitStunMs||0),mode:String(mode||""),held:Boolean(input.has(choice.code)),ownership,r30GoldenSame:Boolean(r30?.state?.goldenMove===window.movePlayer),r30GoldenPromotions:Number(r30?.state?.goldenMovePromotions||0),r30Repairs:Number(r30?.state?.ownershipRepairs||0),sealRepairs:Number(seal?.state?.repairs||0),sealBlockedWrites:Number(seal?.state?.blockedWrites||0)};
  },movement);
  console.log(`[r60 Solo] movement ownership after cadence wait: ${JSON.stringify({first:movement.first,after:movementAfter,dossierBoundary})}`);
  assert.equal(movementAfter.x,movement.choice.x+movement.choice.dx*2,`movement must resume normally after the configured cadence: ${JSON.stringify({first:movement.first,after:movementAfter,dossierBoundary})}`);
  assert.equal(movementAfter.y,movement.choice.y+movement.choice.dy*2,`movement must resume normally after the configured cadence: ${JSON.stringify({first:movement.first,after:movementAfter,dossierBoundary})}`);

  console.log("[r60 Solo] r58 trap damage must remain authoritative through stale invulnerability");
  const environment=await page.evaluate(()=>{
    const api=window.CCGLostSizzlerV142R58AuthoritativeTrapCore,r60=window.CCGLostSizzlerV141R60LivePlayIntegrity;
    if(!api)throw new Error("r58 authoritative trap core unavailable");
    p1.health=Math.max(4,Number(p1.health||8));p1.maxHealth=Math.max(Number(p1.maxHealth||8),p1.health);p1.armor=5;p1.invuln=900;p1.hitStunMs=0;
    const trap={id:"r60-r58-authority",x:Number(p1.x),y:Number(p1.y),kind:"fire",active:true,period:100000,phase:0};
    const now=performance.now();trap.phase=((trap.period*.10)-(now%trap.period)+trap.period)%trap.period;
    const before={health:Number(p1.health),armor:Number(p1.armor),invuln:Number(p1.invuln)};
    const handled=api.damageValidatedTrapContact(p1,trap);
    const after={health:Number(p1.health),armor:Number(p1.armor),invuln:Number(p1.invuln)};
    const chain=[];let owner=window.hurtPlayer,depth=0;const seen=new Set();
    while(typeof owner==="function"&&!seen.has(owner)&&depth++<32){seen.add(owner);chain.push({name:String(owner.name||"anonymous"),markers:Object.getOwnPropertyNames(owner).filter(name=>name.startsWith("__ccgV141")).sort()});owner=typeof owner.__ccgOriginal==="function"?owner.__ccgOriginal:null}
    return{before,after,handled,r58:Boolean(api),r60HurtWrapped:Boolean(r60?.state?.hurtWrapped),r60EnvironmentLayers:chain.filter(row=>row.markers.includes("__ccgV141R60EnvironmentSeal")).length,chain};
  });
  assert.equal(environment.r58,true,"r58 trap core must be present during R60 Solo live integrity");
  assert.equal(environment.r60EnvironmentLayers,0,`R60 environmental damage wrapper must remain retired: ${JSON.stringify(environment)}`);
  assert.equal(environment.handled,true,`r58 trap core must handle the active contact: ${JSON.stringify(environment)}`);
  assert.equal(environment.after.health,environment.before.health-1,`active r58 trap contact must remove exactly one HEALTH through stale invulnerability: ${JSON.stringify(environment)}`);
  assert.equal(environment.after.armor,environment.before.armor,`active r58 trap contact must preserve armour: ${JSON.stringify(environment)}`);

  const final=await page.evaluate(()=>({...window.CCGLostSizzlerV141R60LivePlayIntegrity.state}));
  assert.ok(final.pauseResets>=6,`R60 must observe repeated pause boundaries: ${JSON.stringify(final)}`);
  assert.equal(final.lastError,"",`R60 live-play owner must not record runtime faults: ${JSON.stringify(final)}`);
  assert.deepEqual(errors,[],`R60 Solo live-integrity browser regression produced page errors: ${errors.join("\n")}`);
  console.log(`R60 Solo live integrity passed: simulation ${baselineRate.toFixed(2)}x -> ${afterRate.toFixed(2)}x, cadence blocks=${final.movementBlocks}, smoothing frames=${final.smoothingFrames}.`);
  await context.close();
}finally{
  await browser.close().catch(()=>{});for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));
}