import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".json":"application/json; charset=utf-8",".svg":"image/svg+xml",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".ogg":"audio/ogg",".mp3":"audio/mpeg",".wav":"audio/wav"};
const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname);
    const relative=pathname.endsWith("/")?`${pathname}index.html`:pathname;
    const file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}
    fs.readFile(file,(error,data)=>{
      if(error){res.writeHead(404,{connection:"close"}).end("not found");return}
      res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});res.end(data);
    });
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  await context.addInitScript(()=>{try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}});
  await context.route("https://*.supabase.co/**",route=>route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:"{}"}));
  const page=await context.newPage();
  page.setDefaultTimeout(60000);
  const errors=[];page.on("pageerror",error=>errors.push(String(error?.stack||error)));

  await page.goto(`${origin}/arcade/lost-sizzler/?r95-mobile-controls-owner=1`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body?.dataset?.releaseReady==="true"&&Boolean(window.CCGLostSizzlerV142R95MobileControls)&&Boolean(document.getElementById("solo-btn")),null,{timeout:90000});
  await page.click("#solo-btn");
  await page.waitForFunction(()=>document.body?.dataset?.runActive==="true"&&document.getElementById("menu")?.classList.contains("hidden")===true,null,{timeout:30000});
  const notice=page.locator("#ccg-mobile-pc-notice");
  if(await notice.isVisible().catch(()=>false)){
    const accept=page.locator("#ccg-mobile-pc-accept");
    if(await accept.isVisible().catch(()=>false))await accept.click({noWaitAfter:true});
    await page.waitForFunction(()=>document.getElementById("ccg-mobile-pc-notice")?.classList.contains("hidden")===true||getComputedStyle(document.getElementById("ccg-mobile-pc-notice")).display==="none",null,{timeout:10000});
  }
  await page.waitForFunction(()=>typeof mode!=="undefined"&&mode==="playing"&&typeof playMode!=="undefined"&&playMode==="solo",null,{timeout:30000});
  await page.waitForFunction(()=>document.getElementById("v104-touch-controls")?.classList.contains("active")===true,null,{timeout:10000});

  const initial=await page.evaluate(()=>{
    const root=document.getElementById("v104-touch-controls"),rect=node=>{const r=node?.getBoundingClientRect?.();return r?{width:r.width,height:r.height,left:r.left,top:r.top,right:r.right,bottom:r.bottom}:null};
    return{
      root:rect(root),
      display:getComputedStyle(root).display,
      dirs:[...root.querySelectorAll("[data-key]")].map(button=>({key:button.dataset.key,rect:rect(button),display:getComputedStyle(button).display})),
      actions:[...root.querySelectorAll("[data-action]")].map(button=>({action:button.dataset.action,rect:rect(button),display:getComputedStyle(button).display})),
      installed:window.CCGLostSizzlerV142R95MobileControls?.state?.installed===true
    };
  });
  assert.equal(initial.installed,true,"R95 mobile control owner must install on touch devices");
  assert.equal(initial.display,"grid","mobile control dock must be visible during a real Solo run");
  assert.ok(initial.root?.height>=120&&initial.root.width>300,`mobile control dock must have visible geometry: ${JSON.stringify(initial.root)}`);
  assert.equal(initial.dirs.length,4,"mobile D-pad must expose four directions");
  const requiredActions=["dash","potion","torch","fire","banish","inventory","warp","door","pause","map"];
  assert.equal(initial.actions.length,requiredActions.length,`mobile action dock must contain exactly the authoritative R95 action set: ${JSON.stringify(initial.actions.map(row=>row.action))}`);
  for(const action of requiredActions){
    assert.equal(initial.actions.filter(row=>row.action===action).length,1,`mobile action dock must expose ${action.toUpperCase()} exactly once`);
  }
  assert.ok([...initial.dirs,...initial.actions].every(row=>row.rect?.width>0&&row.rect?.height>0&&row.display!=="none"),"every mobile control must retain visible hit geometry");

  const originalScore=await page.evaluate(()=>{const before=score;score=123456789;window.CCGLostSizzlerMobileCombatMap.syncScore();return before});
  // R212: reproduce the owner's portrait overlap, including a live pickup
  // notification and the dynamically inserted Solo score. Keep the same
  // canonical game/input owner, and measure actual browser hit geometry.
  for(const [width,height] of [[390,844],[412,892],[320,568]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,{width,height});
    await page.waitForFunction(()=>Boolean(document.querySelector("#ccg-mobile-solo-score:not(.hidden)")));
    await page.evaluate(()=>{
      // Clear the unrelated startup priority alert through its canonical owner.
      // Ordinary pickups deliberately become visible on the next animation frame.
      window.CCGLostSizzlerV141LandingNotificationPolish.resetForFloor();
      if(typeof showToast!=="function")throw new Error("Missing canonical pickup notification owner");
      showToast("+3 ARMOUR","Armour increased.","cyan",5000,{retain:true});
    });
    await page.waitForFunction(()=>{
      const toast=document.getElementById("pickup-toast");
      return toast?.classList.contains("show")&&document.getElementById("pickup-title")?.textContent==="+3 ARMOUR"&&getComputedStyle(toast).visibility==="visible"&&getComputedStyle(toast).display!=="none";
    },null,{timeout:10000});
    await page.waitForTimeout(180);
    const layout=await page.evaluate(()=>{
      const q=s=>document.querySelector(s),r=n=>{const a=n?.getBoundingClientRect();return a?{left:a.left,top:a.top,right:a.right,bottom:a.bottom,width:a.width,height:a.height}:null};
      const controls=q("#v104-touch-controls"),canvas=q(".canvas-wrap"),rail=q(".game-message-rail"),toast=q("#pickup-toast"),hud=q(".player-hub"),score=q("#ccg-mobile-solo-score");
      return {canvas:r(canvas),rail:r(rail),toast:r(toast),hud:r(hud),dock:r(controls),score:r(score),scoreInPad:score.parentElement===q(".v104-touch-pad"),scoreText:score.querySelector("strong").textContent,scoreTextFits:score.querySelector("strong").scrollWidth<=score.querySelector("strong").clientWidth+1&&score.scrollHeight<=score.clientHeight+1,toastVisibility:getComputedStyle(toast).visibility,toastOpacity:Number(getComputedStyle(toast).opacity),buttons:[...controls.querySelectorAll(".v104-touch-btn")].map(n=>{
        const b=r(n),hit=document.elementFromPoint(b.left+b.width/2,b.top+b.height/2);
        return{label:n.dataset.dir||n.dataset.action,rect:b,hit:hit?.closest(".v104-touch-btn")===n};
      })};
    });
    const label=width+"x"+height;
    const contained=(a,b)=>a&&b&&a.width>0&&a.height>0&&a.left>=b.left-1&&a.right<=b.right+1&&a.top>=b.top-1&&a.bottom<=b.bottom+1;
    const separate=(a,b)=>a&&b&&(a.bottom<=b.top+1||b.bottom<=a.top+1||a.right<=b.left+1||b.right<=a.left+1);
    const viewport={left:0,top:0,right:width,bottom:height};
    for(const name of ["canvas","rail","toast","dock","score","hud"])assert.ok(contained(layout[name],viewport),label+": "+name+" must fit the viewport: "+JSON.stringify(layout[name]));
    assert.ok(layout.canvas.height>=100,label+": battlefield must retain meaningful height");
    assert.ok(layout.canvas.bottom<=layout.rail.top+1&&layout.rail.bottom<=layout.dock.top+1&&layout.dock.bottom<=layout.hud.top+1,label+": battlefield, report, controller and HUD must occupy ordered non-overlapping tracks: "+JSON.stringify(layout));
    assert.ok(contained(layout.toast,layout.rail),label+": pickup message must remain in its dedicated rail");
    assert.ok(layout.toastVisibility==="visible"&&layout.toastOpacity>.5,label+": active pickup message must remain visible");
    assert.ok(contained(layout.score,layout.dock),label+": Solo score must remain inside the control dock");
    assert.equal(layout.scoreInPad,true,label+": score must occupy the actual D-pad grid");
    assert.equal(layout.scoreText.replace(/\D/g,""),"123456789",label+": full high-score value must remain displayed");
    assert.ok(layout.scoreTextFits,label+": high score must fit without clipping");
    for(let i=0;i<layout.buttons.length;i++){
      const b=layout.buttons[i];
      assert.ok(contained(b.rect,layout.dock)&&b.rect.width>=38&&b.rect.height>=40&&b.hit,label+": "+b.label+" must be visible, reachable and have a usable touch target: "+JSON.stringify(b));
      assert.ok(separate(b.rect,layout.score),label+": "+b.label+" must not overlap the score");
      for(let j=i+1;j<layout.buttons.length;j++)assert.ok(separate(b.rect,layout.buttons[j].rect),label+": "+b.label+" overlaps "+layout.buttons[j].label);
    }
    const button=name=>layout.buttons.find(b=>b.label===name).rect;
    assert.ok(button("dash").left<button("fire").left&&Math.abs(button("dash").top-button("fire").top)<1,label+": adjacent primary combat controls");
    assert.ok(button("dash").width>=button("door").width*1.9&&button("fire").width>=button("potion").width*1.9,label+": primary controls must be wider than secondary buttons");
    assert.ok(button("potion").bottom<=button("fire").top+1&&button("potion").left>=button("fire").left,label+": potion above attack");
    assert.ok(button("map").bottom<=button("torch").top+1&&button("inventory").bottom<=button("banish").top+1,label+": map and inventory occupy upper utility row");
    console.log("PASS R213 ergonomic button ordering "+label);
    console.log("PASS R212 portrait controller, report and HUD geometry "+label);
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>innerWidth===390&&innerHeight===844);


  await page.evaluate(value=>{score=value;window.CCGLostSizzlerMobileCombatMap.syncScore()},originalScore);


  // R215: actual continuous touch input using one contact ID. Verify the
  // held key set, cardinal facing during diagonal drags, deadzone and independent action contact.
  assert.equal(await page.evaluate(()=>window.CCGLostSizzlerV142R95MobileControls.touchCapable()),true,"R215 fixture must begin with mobile touch emulation");
  const touch=await context.newCDPSession(page);
  const padRect=await page.locator("#v104-touch-controls .v104-touch-pad").boundingBox();
  const cx=padRect.x+padRect.width/2,cy=padRect.y+padRect.height/2;
  const point=(x,y,id=1)=>({x:Math.round(cx+x*padRect.width/2),y:Math.round(cy+y*padRect.height/2),id});
  const dispatchTouch=(type,points)=>touch.send("Input.dispatchTouchEvent",{type,touchPoints:points});
  const keys=async expected=>{
    assert.ok(expected.length<=1,"R293 never expects diagonal touch keys");
    await page.waitForFunction(expected=>["KeyW","KeyA","KeyS","KeyD"].every(k=>input.has(k)===expected.includes(k)),expected,{timeout:2500});
    const state=await page.evaluate(()=>({keys:["KeyW","KeyA","KeyS","KeyD"].filter(k=>input.has(k)),dir:{x:p1.dir.x,y:p1.dir.y},held:[...document.querySelectorAll(".v104-touch-pad [data-key].held")].map(b=>b.dataset.key)}));
    assert.deepEqual(state.keys,expected,"R293 one cardinal key owner");
    assert.deepEqual(state.held,expected,"R293 thumb indicator highlights only the active cardinal arrow");
    assert.ok(!(state.dir.x&&state.dir.y),"R293 mobile facing must not be diagonal");
  };
  try{
    await dispatchTouch("touchStart",[point(0,-.8)]);
    await keys(["KeyW"]);
    // Deliberately unequal normalized offsets avoid rounding ambiguity at exact ties.
    await dispatchTouch("touchMove",[point(.8,-.45)]);
    await keys(["KeyD"]);
    await page.waitForFunction(()=>p1.dir.x===1&&p1.dir.y===0);
    await dispatchTouch("touchMove",[point(.45,-.8)]);
    await keys(["KeyW"]);
    await page.waitForFunction(()=>p1.dir.x===0&&p1.dir.y===-1);
    await dispatchTouch("touchMove",[point(-.8,.45)]);
    await keys(["KeyA"]);
    await page.waitForFunction(()=>p1.dir.x===-1&&p1.dir.y===0);
    await dispatchTouch("touchMove",[point(-.45,.8)]);
    await keys(["KeyS"]);
    await page.waitForFunction(()=>p1.dir.x===0&&p1.dir.y===1);
    await dispatchTouch("touchMove",[point(0,0)]);
    await keys([]);
    await dispatchTouch("touchMove",[point(.8,0)]);
    await keys(["KeyD"]);
    const fireRect=await page.locator('#v104-touch-controls [data-action="fire"]').boundingBox();
    await dispatchTouch("touchStart",[point(.8,0),{x:Math.round(fireRect.x+fireRect.width/2),y:Math.round(fireRect.y+fireRect.height/2),id:2}]);
    await page.waitForFunction(()=>input.has("Space")&&input.has("KeyD"),null,{timeout:2500});
    await dispatchTouch("touchEnd",[]);
    await keys([]);
    await page.waitForFunction(()=>!input.has("Space"));
    await dispatchTouch("touchStart",[point(0,.8)]);
    await keys(["KeyS"]);
    await dispatchTouch("touchCancel",[]);
    await keys([]);
    console.log("PASS R293 continuous captured thumb, cardinal axes, deadzone, simultaneous attack and release/cancel");
  }finally{
    await dispatchTouch("touchCancel",[]).catch(()=>{});
    // Keep the CDP session attached until context.close(): detaching here can
    // reset target touch emulation and invalidate the following real mobile taps.
  }

  assert.equal(await page.evaluate(()=>window.CCGLostSizzlerV142R95MobileControls.touchCapable()),true,"R215 continuous contact must preserve mobile touch emulation for subsequent inventory tests");

  // R214: use the actual touch owner, not TAB or a synthetic inventory render.
  // A deliberately scrolled panel must reopen at its objective; the existing
  // keyboard equip-action focus contract must remain intact.
  const inventoryOpen=page.locator('#v104-touch-controls [data-action="inventory"]');
  const inventoryClose=page.locator("#inventory-close-top");
  const waitInventory=()=>page.waitForFunction(()=>mode==="inventory"&&!document.getElementById("inventory-panel").classList.contains("hidden"));
  // Failure-only evidence: keep the same real tap and acceptance predicate.
  // A timeout alone cannot distinguish occlusion, a swallowed click, an
  // inventory state transition failure, or a stale touch-dock presentation.
  const closeInventory=async(label)=>{
    await page.evaluate(()=>{
      const trace=[];
      const describe=node=>node instanceof Element?{tag:node.tagName,id:node.id,classes:String(node.className||"").slice(0,180)}:null;
      const snapshot=()=>{
        const button=document.getElementById("inventory-close-top"),overlay=document.getElementById("inventory-panel"),panel=overlay?.querySelector(".inventory-panel"),dock=document.getElementById("v104-touch-controls"),r=button?.getBoundingClientRect();
        const rect=r?{left:r.left,top:r.top,width:r.width,height:r.height}:null;
        return {mode,runActive:document.body.dataset.runActive,inventoryHidden:overlay?.classList.contains("hidden"),dockActive:dock?.classList.contains("active"),dockAriaHidden:dock?.getAttribute("aria-hidden"),dockOwnerActive:window.CCGLostSizzlerV142R95MobileControls?.state?.active,dockVisibilitySyncs:window.CCGLostSizzlerV142R95MobileControls?.state?.visibilitySyncs,menuHidden:document.getElementById("menu")?.classList.contains("hidden"),touchCapable:window.CCGLostSizzlerV142R95MobileControls?.touchCapable?.(),maxTouchPoints:navigator.maxTouchPoints,coarsePointer:matchMedia("(pointer: coarse)").matches,liveSession:window.CCGLostSizzlerV142R20LiveRegressionStability?.liveSession?.(),presentationResume:document.body.dataset.v142R20PresentationResume,input:[...input],focus:describe(document.activeElement),scrollTop:panel?.scrollTop,rect,hit:r?describe(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)):null,visibleOverlays:[...document.querySelectorAll(".overlay:not(.hidden)")].map(describe)};
      };
      const listeners=[];
      for(const type of ["pointerdown","pointerup","pointercancel","touchstart","touchend","touchcancel","click"]){
        const listener=event=>{
          if(trace.length>=40)return;
          trace.push({type,target:describe(event.target),pointerId:event.pointerId,pointerType:event.pointerType,defaultPrevented:event.defaultPrevented,mode});
          queueMicrotask(()=>{if(trace.length<40)trace.push({type:type+":after",defaultPrevented:event.defaultPrevented,mode})});
        };
        document.addEventListener(type,listener,{capture:true,passive:true});
        listeners.push([type,listener]);
      }
      window.__ccgR215InventoryCloseTrace={before:snapshot(),trace,snapshot,dispose:()=>{for(const [type,listener] of listeners)document.removeEventListener(type,listener,true)}};
    });
    try{
      await inventoryClose.tap();
      await page.waitForFunction(()=>mode==="playing"&&document.getElementById("inventory-panel").classList.contains("hidden")&&document.getElementById("v104-touch-controls").classList.contains("active"));
    }catch(error){
      const diagnostic=await page.evaluate(()=>{
        const d=window.__ccgR215InventoryCloseTrace;
        return d?{before:d.before,after:d.snapshot(),events:d.trace}:null;
      }).catch(e=>({diagnosticError:String(e)}));
      console.error("R215 INVENTORY CLOSE FAILURE "+label+" "+JSON.stringify(diagnostic));
      throw error;
    }finally{
      await page.evaluate(()=>{window.__ccgR215InventoryCloseTrace?.dispose();delete window.__ccgR215InventoryCloseTrace}).catch(()=>{});
    }
  };
  const openTouchInventory=async label=>{
    await inventoryOpen.tap();
    await waitInventory();
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
    const state=await page.evaluate(()=>{
      const panel=document.querySelector("#inventory-panel>.inventory-panel");
      const objective=document.getElementById("inventory-objective").getBoundingClientRect();
      const rect=panel.getBoundingClientRect(),head=panel.querySelector(".mobile-panel-head").getBoundingClientRect();
      return{scrollTop:panel.scrollTop,focus:document.activeElement?.id,
        objectiveStartsVisible:objective.top>=head.bottom-2&&objective.top<rect.bottom-1&&objective.bottom>head.bottom};
    });
    assert.ok(state.scrollTop<=1,label+": mobile ITEMS must start at top: "+JSON.stringify(state));
    assert.equal(state.focus,"inventory-close-top",label+": mobile ITEMS must focus its persistent return rather than a distant gear action");
    assert.ok(state.objectiveStartsVisible,label+": objective start must be visible below the sticky header: "+JSON.stringify(state));
  };
  for(const [width,height] of [[390,844],[412,892],[320,568]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,{width,height});
    const label=width+"x"+height;
    await openTouchInventory(label+" first");
    await page.evaluate(()=>{const panel=document.querySelector("#inventory-panel>.inventory-panel");panel.scrollTop=panel.scrollHeight});
    await page.waitForFunction(()=>document.querySelector("#inventory-panel>.inventory-panel").scrollTop>20,null,{timeout:5000});
    await closeInventory(label+" scrolled first close");
    await openTouchInventory(label+" reopen");
    await closeInventory(label+" reopened close");
    console.log("PASS R214 touch inventory starts and reopens at objective "+label);
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>innerWidth===390&&innerHeight===844);
  await page.keyboard.press("Tab");
  await waitInventory();
  const keyboardFocus=await page.evaluate(()=>{
    const overlay=document.getElementById("inventory-panel");
    const selectors=["#r80-wearable-strip button","#inventory-list button","#inventory-close-top","#inventory-close"];
    const candidates=selectors.map(selector=>overlay.querySelector(selector));
    const first=candidates.find(button=>button&&!button.disabled&&button.getClientRects().length);
    const describe=node=>node?{tag:node.tagName,id:node.id,action:node.dataset?.r80EquipSlot||node.dataset?.r80Unequip||node.dataset?.r80Equip||null,
      label:node.getAttribute("aria-label")||node.textContent?.trim().slice(0,100),disabled:!!node.disabled,rects:node.getClientRects().length,
      connected:node.isConnected,visibility:getComputedStyle(node).visibility}:null;
    return {ok:Boolean(first&&document.activeElement===first),actual:describe(document.activeElement),expected:describe(first),
      candidates:candidates.map(describe),mode,viewport:[innerWidth,innerHeight],view:overlay.querySelector(".inventory-panel")?.dataset.r492JournalView,
      hidden:overlay.classList.contains("hidden"),owner:toggleInventory.name};
  });
  assert.ok(keyboardFocus.ok,"R214 must preserve the canonical keyboard inventory action focus: "+JSON.stringify(keyboardFocus));
  await closeInventory("keyboard-opened inventory");
  console.log("PASS R214 keyboard inventory focus retained");
  // R493: reproduce a pending gameplay-focus timer from a preceding panel
  // close. Reopen in the same task so the timer runs AFTER the inventory owner
  // has focused its canonical first action. This tests real DOM focus, not a
  // sleep-dependent sequence of keyboard and touch events.
  const pendingFocus=await page.evaluate(async()=>{
    if(mode!=="playing")throw new Error("Expected playing before delayed focus race");
    focusGameplayKeyboard();
    toggleInventory();
    const overlay=document.getElementById("inventory-panel");
    const first=["#r80-wearable-strip button","#inventory-list button","#inventory-close-top","#inventory-close"]
      .map(selector=>overlay.querySelector(selector))
      .find(button=>button&&!button.disabled&&button.getClientRects().length);
    const immediate=Boolean(first&&document.activeElement===first);
    await new Promise(resolve=>setTimeout(resolve,0));
    return {immediate,retained:Boolean(first&&first.isConnected&&document.activeElement===first),
      mode,hidden:overlay.classList.contains("hidden"),actual:document.activeElement?.id||document.activeElement?.outerHTML.slice(0,180)};
  });
  assert.ok(pendingFocus.immediate&&pendingFocus.retained&&pendingFocus.mode==="inventory"&&!pendingFocus.hidden,
    "R493 pending gameplay focus must not steal reopened inventory focus: "+JSON.stringify(pendingFocus));
  await closeInventory("delayed gameplay-focus race inventory");
  console.log("PASS R493 delayed gameplay focus cannot steal reopened inventory focus");

  // The mobile action must open the same canonical full floor and paused mode
  // as keyboard M, not copy the local radar. Use an actual distant tile fixture.
  const mapFixture=await page.evaluate(()=>{
    renderRadarPanel(p1);
    const radar=window.__CCG_RADAR_DIAGNOSTICS__,ex=explored.get(p1.id);
    const outside=(x,y)=>x<radar.minX||x>=radar.maxX||y<radar.minY||y>=radar.maxY;
    let known=null,unknown=null;
    for(let y=2;y<C.worldHeight-2&&!known;y++)for(let x=2;x<C.worldWidth-2&&!known;x++){
      if(!outside(x,y)||!outside(x+1,y)||world.map[y][x]||ex.has(x+","+y)||ex.has((x+1)+","+y))continue;
      const near=q=>q&&Math.hypot(q.x-x,q.y-y)<5;
      if([...(host.items||[]),...(host.deathCaches||[]),...(host.shops||[]),...(host.progressionRecoveryMarkers||[]),world.exit,p1].some(near))continue;
      if((world.rooms||[]).some(room=>near({x:room.x+room.w/2,y:room.y+room.h/2})))continue;
      known={x,y};unknown={x:x+1,y};
    }
    if(!known)throw new Error("No distant unexplored floor fixture");
    ex.add(known.x+","+known.y);
    return {known,unknown,width:C.worldWidth,height:C.worldHeight};
  });
  for(const [width,height] of [[390,844],[412,892],[320,568]]){
    await page.setViewportSize({width,height});
    await page.waitForFunction(({width,height})=>innerWidth===width&&innerHeight===height,{width,height});
    await page.locator('#v104-touch-controls [data-action="map"]').tap();
    await page.waitForFunction(()=>window.CCGLostSizzlerSoloFullMapV141.state.open&&window.CCGLostSizzlerSoloFullMapV141.state.geometry&&mode==="fullmap");
    const full=await page.evaluate(fixture=>{
      const owner=window.CCGLostSizzlerSoloFullMapV141,geometry=owner.state.geometry,radar=window.__CCG_RADAR_DIAGNOSTICS__,canvas=document.getElementById("ccg-solo-full-map-canvas"),ctx=canvas.getContext("2d"),panel=document.getElementById("ccg-solo-full-map");
      const sample=q=>Array.from(ctx.getImageData(Math.floor((q.x+.5)*geometry.cell),Math.floor((q.y+.5)*geometry.cell),1,1).data);
      const rect=panel.getBoundingClientRect();
      return{geometry,radar,known:sample(fixture.known),unknown:sample(fixture.unknown),panel:{width:rect.width,height:rect.height},player:{x:p1.x,y:p1.y},cssWidth:canvas.getBoundingClientRect().width,oldPopupVisible:!!document.querySelector("#ccg-mobile-minimap:not(.hidden)"),held:input.size};
    },mapFixture);
    assert.equal(full.geometry.cols,mapFixture.width,"full map covers all floor columns");
    assert.equal(full.geometry.rows,mapFixture.height,"full map covers all floor rows");
    assert.ok(full.geometry.cols>full.radar.cols&&full.geometry.rows>full.radar.rows,"full floor must be wider than local radar");
    assert.notDeepEqual(full.known,full.unknown,"explored distant tile must render, unlike unknown tile");
    assert.deepEqual(full.unknown,[2,1,4,255],"unexplored tile must remain black");
    assert.deepEqual(full.geometry.player,full.player,"full map player marker tracks current player");
    assert.ok(full.panel.width>=width-1&&full.panel.height>=height-1,"full map must fill the phone");
    assert.equal(full.oldPopupVisible,false,"duplicate radar popup must stay hidden");
    assert.equal(full.held,0,"opening full map must clear held movement and attack");
    await page.locator('#ccg-solo-full-map [data-map-zoom="2"]').tap();
    await page.waitForFunction(w=>document.getElementById("ccg-solo-full-map-canvas").getBoundingClientRect().width>=w*1.9,full.cssWidth);
    await page.locator("#ccg-solo-full-map-close").tap();
    await page.waitForFunction(()=>!window.CCGLostSizzlerSoloFullMapV141.state.open&&mode==="playing");
    console.log("PASS R213 full explored floor map, fog, player, pause, zoom and touch return "+width+"x"+height);
  }
  await page.setViewportSize({width:390,height:844});
  await page.waitForFunction(()=>innerWidth===390&&innerHeight===844);

  const before=await page.evaluate(()=>({actions:window.CCGLostSizzlerV142R95MobileControls.state.actions,movements:window.CCGLostSizzlerV142R95MobileControls.state.movements}));
  await page.evaluate(()=>{
    const fire=document.querySelector('#v104-touch-controls [data-action="fire"]');
    if(fire){const clone=fire.cloneNode(true);fire.replaceWith(clone)}
    if(window.p1){p1.controlLocked=true;p1.controlsLocked=true;p1.hitStunMs=180;p1.__ccgLastHurtAt=performance.now()-2000}
    document.body.dataset.runActive="false";
  });
  await page.locator('#v104-touch-controls [data-action="fire"]').tap();
  await page.waitForTimeout(250);
  const after=await page.evaluate(()=>({
    actions:window.CCGLostSizzlerV142R95MobileControls.state.actions,
    active:document.body.dataset.runActive,
    controlLocked:Boolean(window.p1?.controlLocked),
    controlsLocked:Boolean(window.p1?.controlsLocked),
    hitStun:Number(window.p1?.hitStunMs||0)
  }));
  assert.ok(after.actions>before.actions,"root-delegated mobile FIRE must survive child-button replacement");
  assert.equal(after.active,"true","mobile FIRE must recover stale live-run presentation");
  assert.equal(after.controlLocked,false,"mobile FIRE must clear stale controlLocked");
  assert.equal(after.controlsLocked,false,"mobile FIRE must clear stale controlsLocked");
  assert.equal(after.hitStun,0,"mobile FIRE must clear stale hit-stun through the canonical attack path");
  assert.deepEqual(errors,[],`mobile control owner emitted page errors: ${errors.join("\n")}`);
  console.log("Dungeon Carnage R95 mobile Solo touch-control owner passed.");
  await context.close();
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(()=>resolve()));
}
