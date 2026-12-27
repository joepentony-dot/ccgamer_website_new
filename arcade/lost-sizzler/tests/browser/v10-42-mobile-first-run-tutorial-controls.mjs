import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {chromium} from "playwright";

const here=path.dirname(fileURLToPath(import.meta.url));
const repo=path.resolve(here,"../../../..");
const mime={
  ".html":"text/html; charset=utf-8",
  ".js":"text/javascript; charset=utf-8",
  ".mjs":"text/javascript; charset=utf-8",
  ".css":"text/css; charset=utf-8",
  ".json":"application/json; charset=utf-8",
  ".svg":"image/svg+xml",
  ".webp":"image/webp",
  ".png":"image/png",
  ".jpg":"image/jpeg",
  ".jpeg":"image/jpeg",
  ".mp3":"audio/mpeg",
  ".wav":"audio/wav",
  ".ogg":"audio/ogg"
};

const sockets=new Set();
const server=http.createServer((req,res)=>{
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://local").pathname);
    const relative=pathname.endsWith("/")?`${pathname}index.html`:pathname;
    const file=path.resolve(repo,`.${relative}`);
    if(!file.startsWith(`${repo}${path.sep}`)&&file!==repo){res.writeHead(403).end("forbidden");return}
    fs.readFile(file,(error,data)=>{
      if(error){res.writeHead(404,{connection:"close"}).end("not found");return}
      res.writeHead(200,{"content-type":mime[path.extname(file).toLowerCase()]||"application/octet-stream","cache-control":"no-store",connection:"close"});
      res.end(data);
    });
  }catch(error){res.writeHead(500,{connection:"close"}).end(String(error))}
});
server.on("connection",socket=>{sockets.add(socket);socket.on("close",()=>sockets.delete(socket))});

await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
const origin=`http://127.0.0.1:${server.address().port}`;
const browser=await chromium.launch({headless:true,args:["--disable-dev-shm-usage","--disable-background-networking","--autoplay-policy=no-user-gesture-required"]});

async function acceptMobilePlayNotice(page){
  const notice=page.locator("#ccg-mobile-pc-notice");
  if(!(await notice.isVisible()))return false;
  const accept=page.locator("#ccg-mobile-pc-accept");
  assert.equal(await accept.isVisible(),true,"mobile play notice must expose ACCEPT");
  await accept.click({noWaitAfter:true});
  await page.waitForFunction(()=>document.getElementById("ccg-mobile-pc-notice")?.classList.contains("hidden")===true||getComputedStyle(document.getElementById("ccg-mobile-pc-notice")).display==="none");
  return true;
}

async function touchButton(page,context,selector){
  const locator=page.locator(selector);
  const box=await locator.boundingBox();
  assert.ok(box&&box.width>0&&box.height>0,`touch target ${selector} must have geometry`);
  const x=box.x+box.width/2,y=box.y+box.height/2;
  const cdp=await context.newCDPSession(page);
  try{
    await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y,radiusX:1,radiusY:1,force:1,id:1}]});
    await page.waitForTimeout(60);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
  }finally{
    await cdp.detach();
  }
  await page.waitForTimeout(100);
}

function overlaps(a,b){
  return Boolean(a&&b&&a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top);
}


// A fullscreen/layout resize clears the canvas before the next game frame;
// camera metadata can still describe the preceding frame. Sample actual
// rendered pixels on two consecutive animation frames, within a hard deadline.
// A persistent blank canvas, stale camera, or invalid practice room still fails.
function observeTutorialPaint(timeoutMs){
  const sample=()=>{
    const room=world?.rooms?.[world?.startRoomId];
    const canvas=document.getElementById("game"),ctx=canvas?.getContext?.("2d");
    const camera=window.__ccgDungeonCamera;
    const colours=new Set();
    if(ctx&&canvas?.width&&canvas?.height){
      const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
      const step=Math.max(4,Math.floor(Math.min(canvas.width,canvas.height)/48));
      for(let y=0;y<canvas.height;y+=step){
        for(let x=0;x<canvas.width;x+=step){
          const i=(y*canvas.width+x)*4;
          const key=`${data[i]>>4},${data[i+1]>>4},${data[i+2]>>4}`;
          colours.add(key);
          if(colours.size>24)break;
        }
        if(colours.size>24)break;
      }
    }
    return{
      theme:String(room?.theme||""),
      tutorialZone:Boolean(world?.r413Training&&W.roomAt(world,p1.x,p1.y)===world.r491BriefingRoomId&&world.r491BriefingRoomId!==host.trainingFixture.roomId),
      activePractice:mode==="playing"&&run?.tutorialSandbox===true&&!document.getElementById("r491-training-dialogue"),
      colourBuckets:colours.size,
      cameraCanvasMatch:Boolean(canvas?.width&&canvas?.height&&camera?.zoom===1.6&&camera.viewportWidth===canvas.width&&camera.viewportHeight===canvas.height)
    };
  };
  const validPractice=frame=>frame.activePractice&&frame.tutorialZone&&frame.theme&&frame.theme!=="TRAINING_ARCHIVE";
  const started=performance.now(),initial=sample();
  let last=initial,samples=1,consecutive=0;
  return new Promise((resolve,reject)=>{
    let frameId=0,timerId=0,finished=false;
    const cleanup=()=>{
      finished=true;
      if(frameId)cancelAnimationFrame(frameId);
      if(timerId)clearTimeout(timerId);
    };
    const finish=reason=>{
      if(finished)return;
      cleanup();
      resolve({...last,paintStable:reason==="painted",paintReason:reason,initialColourBuckets:initial.colourBuckets,samples,consecutive,elapsedMs:Math.round(performance.now()-started)});
    };
    const nextFrame=()=>{
      if(finished)return;
      if(performance.now()-started>=timeoutMs){finish("deadline");return}
      try{
        last=sample();samples++;
        if(!validPractice(last)){finish("invalid-practice");return}
        consecutive=last.colourBuckets>=8&&last.cameraCanvasMatch?consecutive+1:0;
        if(consecutive>=2){finish("painted");return}
        frameId=requestAnimationFrame(nextFrame);
      }catch(error){cleanup();reject(error)}
    };
    if(!validPractice(initial)){finish("invalid-practice");return}
    timerId=setTimeout(()=>finish("deadline"),timeoutMs);
    frameId=requestAnimationFrame(nextFrame);
  });
}

try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await context.addInitScript(()=>{
    try{
      localStorage.removeItem("ccg-lost-sizzler-tutorial-seen-v1");
      localStorage.removeItem("ccg-lost-sizzler-tutorial-complete-v1");
    }catch(_){}
  });
  const page=await context.newPage();
  page.setDefaultTimeout(30000);
  const errors=[];
  page.on("pageerror",error=>errors.push(String(error?.stack||error)));

  await page.goto(`${origin}/arcade/lost-sizzler/?mobile-first-run-tutorial=1`,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.body.dataset.releaseReady==="true"&&Boolean(window.CCGLostSizzlerTutorialGuidanceV123)&&Boolean(window.CCGLostSizzlerOnboardingV120)&&Boolean(window.CCGLostSizzlerV142R95MobileControls));
  await page.waitForLoadState("load");

  const initial=await page.evaluate(()=>({
    seen:window.CCGLostSizzlerOnboardingV120?.isTutorialSeen?.(),
    complete:window.CCGLostSizzlerOnboardingV120?.isTutorialComplete?.()
  }));
  assert.equal(initial.seen,false,"fresh mobile profile must begin unseen");
  assert.equal(initial.complete,false,"fresh mobile profile must begin with tutorial incomplete");

  await page.locator("#solo-btn").click({noWaitAfter:true});
  await page.waitForFunction(()=>document.body.dataset.runActive==="true");
  await page.waitForFunction(()=>mode==="questdialogue"&&run?.tutorialSandbox===true&&run?.trainingChamber==="combat-basics"&&r491Course?.index===0&&Boolean(host?.trainingFixture));
  await acceptMobilePlayNotice(page);
  const briefing=page.locator("#r491-training-dialogue");
  assert.equal(await briefing.isVisible(),true,"first-ever Solo must display the actual instructor briefing");
  assert.match(await briefing.innerText(),/Master Garrick/i,"first lesson must identify its instructor");
  assert.equal(await briefing.locator("#r491-course-skip").isVisible(),true,"fresh guided briefing must expose Skip Tutorial");
  await briefing.getByRole("button",{name:"Begin practice"}).click({noWaitAfter:true});
  await page.waitForFunction(()=>mode==="playing"&&run?.tutorialSandbox===true&&!document.getElementById("r491-training-dialogue"));
  await page.waitForFunction(()=>Number(window.__ccgDungeonCamera?.zoom)>1);
  const camera=await page.evaluate(()=>({...window.__ccgDungeonCamera}));
  assert.equal(camera.zoom,1.6,`mobile gameplay must use the focused 1.6x camera: ${JSON.stringify(camera)}`);
  assert.ok(camera.logicalWidth<camera.viewportWidth&&camera.logicalHeight<camera.viewportHeight,`mobile camera must render a smaller logical viewport into the available playfield: ${JSON.stringify(camera)}`);
  assert.ok(Math.abs(camera.viewportWidth/camera.logicalWidth-camera.zoom)<0.01,`mobile horizontal camera scale must match its declared zoom: ${JSON.stringify(camera)}`);
  assert.ok(Math.abs(camera.viewportHeight/camera.logicalHeight-camera.zoom)<0.01,`mobile vertical camera scale must match its declared zoom: ${JSON.stringify(camera)}`);
  const tutorialVisuals=await page.evaluate(observeTutorialPaint,1500);
  assert.equal(tutorialVisuals.tutorialZone,true,`Tutorial start room must still be the safe training zone: ${JSON.stringify(tutorialVisuals)}`);
  assert.notEqual(tutorialVisuals.theme,"TRAINING_ARCHIVE",`Tutorial must preserve the generated dungeon theme instead of the retired blue-screen theme: ${JSON.stringify(tutorialVisuals)}`);
  assert.ok(tutorialVisuals.colourBuckets>=8,`Tutorial canvas must contain real dungeon visual detail, not a flat blue field: ${JSON.stringify(tutorialVisuals)}`);
  assert.equal(tutorialVisuals.activePractice,true,`Tutorial must remain in active mobile practice: ${JSON.stringify(tutorialVisuals)}`);
  assert.equal(tutorialVisuals.cameraCanvasMatch,true,`Tutorial camera must describe the actual painted canvas: ${JSON.stringify(tutorialVisuals)}`);
  assert.equal(tutorialVisuals.paintStable,true,`Tutorial must paint at least eight colour buckets on two consecutive frames within 1500ms: ${JSON.stringify(tutorialVisuals)}`);
  console.log("Mobile tutorial paint readiness: "+JSON.stringify(tutorialVisuals));

  await page.waitForFunction(()=>Boolean(document.querySelector("#v104-touch-controls [data-key='KeyS']")));
  await page.waitForTimeout(220);

  const geometry=await page.evaluate(()=>{
    const rect=selector=>{
      const el=document.querySelector(selector),r=el?.getBoundingClientRect();
      return r&&r.width>0&&r.height>0&&getComputedStyle(el).visibility!=="hidden"?{left:r.left,top:r.top,right:r.right,bottom:r.bottom,width:r.width,height:r.height}:null;
    };
    const down=document.querySelector("#v104-touch-controls [data-key='KeyS']");
    const dr=down?.getBoundingClientRect();
    const hit=dr?document.elementFromPoint(dr.left+dr.width/2,dr.top+dr.height/2):null;
    return{
      overlay:rect("#ccg-tutorial-live-progress"),
      pad:rect("#v104-touch-controls .v104-touch-pad"),
      down:rect("#v104-touch-controls [data-key='KeyS']"),
      overlayPointer:document.getElementById("ccg-tutorial-live-progress")?getComputedStyle(document.getElementById("ccg-tutorial-live-progress")).pointerEvents:"none",
      downHit:Boolean(hit&&(hit===down||down?.contains(hit))),
      dialogueOpen:Boolean(document.getElementById("r491-training-dialogue"))
    };
  });

  assert.ok(geometry.pad&&geometry.down,`tutorial mobile geometry must exist: ${JSON.stringify(geometry)}`);
  assert.equal(overlaps(geometry.overlay,geometry.pad),false,`Training Control overlay must never cover the mobile D-pad: ${JSON.stringify(geometry)}`);
  assert.equal(overlaps(geometry.overlay,geometry.down),false,`Training Control overlay must never cover DOWN: ${JSON.stringify(geometry)}`);
  if(geometry.overlay)assert.equal(geometry.overlayPointer,"none","any visible legacy Training Control container must not intercept touch input");
  assert.equal(geometry.downHit,true,"DOWN must own hit-testing at its centre");
  assert.equal(geometry.dialogueOpen,false,"instructor dialogue must be closed during active mobile practice");

  await page.evaluate(()=>{
    const down=document.querySelector("#v104-touch-controls [data-key='KeyS']");
    window.__ccgTutorialDownTouched=false;
    down?.addEventListener("pointerdown",()=>{window.__ccgTutorialDownTouched=true},{once:true});
  });
  await touchButton(page,context,"#v104-touch-controls [data-key='KeyS']");
  assert.equal(await page.evaluate(()=>window.__ccgTutorialDownTouched===true),true,"real touch input must reach DOWN while Training Control is visible");

  await page.keyboard.press("KeyP");
  await page.waitForFunction(()=>mode==="paused");
  assert.equal(await page.locator("#training-skip-btn").isVisible(),true,"guided practice must expose Skip Tutorial in its pause menu");
  await page.locator("#training-skip-btn").click({noWaitAfter:true});
  await page.waitForFunction(()=>mode==="menu"&&!run&&document.body.dataset.runActive!=="true");
  await page.waitForFunction(()=>document.getElementById("menu")?.classList.contains("hidden")===false);
  const afterSkip=await page.evaluate(()=>({
    seen:window.CCGLostSizzlerOnboardingV120?.isTutorialSeen?.(),
    complete:window.CCGLostSizzlerOnboardingV120?.isTutorialComplete?.()
  }));
  assert.equal(afterSkip.seen,true,"skipping Tutorial must mark first-run onboarding as seen");
  assert.equal(afterSkip.complete,false,"skipping Tutorial must not falsely mark it complete");

  await page.locator("#solo-btn").click({noWaitAfter:true});
  await page.waitForFunction(()=>document.body.dataset.runActive==="true");
  await page.waitForTimeout(450);
  const returning=await page.evaluate(()=>({
    tutorialActive:Boolean(run?.tutorialSandbox||r491Course),
    modalHidden:!document.getElementById("r491-training-dialogue")&&mode==="playing"
  }));
  assert.equal(returning.tutorialActive,false,"after an explicit skip, subsequent Solo starts must not force Tutorial again");
  assert.equal(returning.modalHidden,true,"returning-player Solo must not reopen the instructor dialogue");

  assert.deepEqual(errors,[],`mobile first-run Tutorial contract emitted page errors: ${errors.join("\n")}`);
  console.log("Dungeon Carnage mobile first-run Tutorial and unobstructed D-pad contract passed.");
  await context.close();
}finally{
  await browser.close();
  for(const socket of sockets)socket.destroy();
  await new Promise(resolve=>server.close(()=>resolve()));
}
