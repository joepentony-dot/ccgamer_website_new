/* The Lost Sizzler V10.41 — full-level explored map for Solo and local split-screen. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V141_SOLO_FULL_MAP__)return;
  window.__CCG_LOST_SIZZLER_V141_SOLO_FULL_MAP__=true;

  const MAP_MODE="fullmap";
  const state={open:false,previousMode:"playing",pausedByMap:false,timer:0,renderedAt:0,questMarkers:[]};
  const CELL=8;
  const touchMap=()=>Boolean(navigator.maxTouchPoints>0||window.matchMedia?.("(pointer: coarse)")?.matches||window.matchMedia?.("(max-width:900px)")?.matches);

  function ensureStyle(){
    if(document.querySelector('link[data-ccg-v141-solo-full-map="true"]'))return;
    const link=document.createElement("link");
    link.rel="stylesheet";
    const cache=String(document.querySelector('meta[name="ccg-lost-sizzler-cache"]')?.content||"latest");
    link.href=`css/v10-41-solo-full-map.css?v=${encodeURIComponent(cache)}`;
    link.dataset.ccgV141SoloFullMap="true";
    document.head.appendChild(link);
  }

  function isTypingTarget(target){
    if(!(target instanceof Element))return false;
    if(target.matches("input,textarea,select,[contenteditable='true'],[contenteditable='']"))return true;
    return Boolean(target.closest("input,textarea,select,[contenteditable='true'],[contenteditable='']"));
  }

  function mapRun(){
    try{return typeof playMode!=="undefined"&&(playMode==="solo"||playMode==="split")&&document.body?.dataset?.runActive==="true"}catch(_){return false}
  }

  function panelHost(){
    const full=document.fullscreenElement;
    if(full instanceof Element)return full;
    return document.querySelector(".ccg-game")||document.body;
  }

  function syncPanelHost(){
    const panel=document.getElementById("ccg-solo-full-map"),target=panelHost();
    if(panel&&target&&panel.parentElement!==target)target.appendChild(panel);
    return panel;
  }

  function ensurePanel(){
    let panel=document.getElementById("ccg-solo-full-map");
    const target=panelHost();
    if(panel){
      if(target&&panel.parentElement!==target)target.appendChild(panel);
      return panel;
    }
    panel=document.createElement("section");
    panel.id="ccg-solo-full-map";
    panel.className="hidden";
    panel.setAttribute("role","dialog");
    panel.setAttribute("aria-modal","true");
    panel.setAttribute("aria-labelledby","ccg-solo-full-map-title");
    panel.innerHTML=`
      <div class="ccg-full-map-card">
        <div class="ccg-full-map-head">
          <div class="ccg-full-map-title"><b id="ccg-solo-full-map-title">FULL DUNGEON MAP</b><span>EXPLORED GROUND ONLY · UNDISCOVERED AREAS REMAIN DARK</span></div>
          <button type="button" id="ccg-solo-full-map-close">CLOSE · M</button>
        </div>
        <div class="ccg-r213-map-zoom-bar" hidden><button type="button" data-map-zoom="1">FIT</button><button type="button" data-map-zoom="2">ZOOM ×2</button></div><div class="ccg-full-map-stage"><canvas id="ccg-solo-full-map-canvas" width="1024" height="672" aria-label="Full explored dungeon map"></canvas></div>
        <div class="ccg-full-map-footer">
          <div>
            <div class="ccg-full-map-legend"><span><i class="ccg-map-dot ccg-map-player"></i>YOU</span><span><i class="ccg-map-dot ccg-map-sanctuary"></i>SANCTUARY</span><span><i class="ccg-map-dot ccg-map-key"></i>KEY</span><span><i class="ccg-map-dot ccg-map-sigil"></i>SIGIL / GATE</span><span><i class="ccg-map-dot ccg-map-shop"></i>SHOP</span><span><i class="ccg-map-dot ccg-map-cache"></i>DEATH CACHE</span><span><i class="ccg-map-dot ccg-map-warden"></i>WARDEN</span><span><i class="ccg-map-dot ccg-map-refuge"></i>REFUGE</span><span><i class="ccg-map-dot ccg-map-exit"></i>EXIT</span><span data-quest-map-kind="target" hidden><i class="ccg-map-dot ccg-map-quest-target"></i>Q QUEST TARGET / ROOM</span><span data-quest-map-kind="reward" hidden><i class="ccg-map-dot ccg-map-quest-reward"></i>! QUEST REWARD</span><span data-quest-map-kind="offer" hidden><i class="ccg-map-dot ccg-map-quest-offer"></i>? AVAILABLE QUEST</span></div>
            <div class="ccg-full-map-room-legend"><span><i class="radar-room-normal"></i>NORMAL</span><span><i class="radar-room-sanctuary"></i>SANCTUARY</span><span><i class="radar-room-shop"></i>SHOP</span><span><i class="radar-room-danger"></i>DANGER</span><span><i class="radar-room-sigil"></i>SIGIL</span><span><i class="radar-room-optional"></i>OPTIONAL</span></div>
          </div>
          <span>PRESS M OR ESC TO RETURN</span>
        </div>
      </div>`;
    (target||document.body).appendChild(panel);
    panel.querySelector("#ccg-solo-full-map-close")?.addEventListener("click",()=>closeMap());
    panel.querySelectorAll("[data-map-zoom]").forEach(button=>button.addEventListener("click",()=>{
      panel.dataset.zoom=button.dataset.mapZoom;
      panel.querySelectorAll("[data-map-zoom]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
    }));
    return panel;
  }

  function clearMovementState(){
    try{input?.clear?.()}catch(_){}
    try{move1=0;move2=0}catch(_){}
    try{if(p1){p1.rx=p1.x;p1.ry=p1.y}}catch(_){}
    try{if(p2){p2.rx=p2.x;p2.ry=p2.y}}catch(_){}
  }

  function exploredSet(){
    try{return explored?.get?.(p1?.id)||new Set()}catch(_){return new Set()}
  }

  function visibleKnowledge(ex,q){
    return Boolean(q&&ex.has(`${Math.round(Number(q.x))},${Math.round(Number(q.y))}`));
  }

  function fullMapRoomType(room,roomId){
    if(!room)return"normal";if(room.sanctuary)return"sanctuary";if(room.sigilRoom)return"sigil";if(room.traderRoom||room.shopRoom)return"shop";
    if(room.dedicatedHazard||room.dangerous||room.spiderNest||room.skeletonHorde||room.boulderRoom)return"danger";
    if(Number(roomId)===Number(world?.exitRoomId))return"exit";if(Number(roomId)===Number(world?.startRoomId))return"start";if(room.optional)return"optional";return"normal"
  }
  function fullMapTileColour(x,y,wall){
    const roomId=typeof W!=="undefined"&&W?.roomAt?W.roomAt(world,x,y):-1,room=roomId>=0?world.rooms?.[roomId]:null,type=fullMapRoomType(room,roomId);
    const floors={normal:"#655879",sanctuary:"#3c8b67",sigil:"#7550a0",shop:"#9a8134",danger:"#9a4552",exit:"#5d4b79",start:"#4b7886",optional:"#426f79"},walls={normal:"#2c2435",sanctuary:"#213b31",sigil:"#342741",shop:"#403720",danger:"#43242b",exit:"#302943",start:"#26383d",optional:"#253b40"};
    return wall?(walls[type]||walls.normal):(floors[type]||floors.normal)
  }
  function drawMarker(context,q,colour,shape="square",label=""){
    if(!q)return;
    const x=Math.round((Number(q.x)+.5)*CELL),y=Math.round((Number(q.y)+.5)*CELL),size=Math.max(5,CELL-1);
    context.save();context.fillStyle=colour;context.strokeStyle="#ffffff";context.lineWidth=1.5;
    if(shape==="diamond"){context.translate(x,y);context.rotate(Math.PI/4);context.fillRect(-size/2,-size/2,size,size);context.strokeRect(-size/2,-size/2,size,size);context.rotate(-Math.PI/4);context.translate(-x,-y)}
    else if(shape==="cross"){context.strokeStyle=colour;context.lineWidth=2.5;context.beginPath();context.moveTo(x-4,y-4);context.lineTo(x+4,y+4);context.moveTo(x+4,y-4);context.lineTo(x-4,y+4);context.stroke()}
    else if(shape==="plus"){context.fillRect(x-2,y-6,4,12);context.fillRect(x-6,y-2,12,4);context.strokeRect(x-2.5,y-6.5,5,13);context.strokeRect(x-6.5,y-2.5,13,5)}
    else if(shape==="ring"){context.beginPath();context.arc(x,y,5,0,Math.PI*2);context.fill();context.stroke();context.fillStyle="#fff";context.fillRect(x-1,y-3,2,6);context.fillRect(x-3,y-1,6,2)}
    else if(shape==="circle"){context.beginPath();context.arc(x,y,4,0,Math.PI*2);context.fill();context.stroke()}
    else if(shape==="shop"){context.fillRect(x-5,y-4,10,8);context.strokeRect(x-5,y-4,10,8);context.fillStyle="#402a12";context.fillRect(x-3,y-1,2,3);context.fillRect(x+1,y-1,2,3)}
    else if(shape==="player"){context.fillRect(x-5,y-5,10,10);context.strokeRect(x-5.5,y-5.5,11,11);context.fillStyle="#091018";context.fillRect(x-1.5,y-1.5,3,3)}
    else{context.fillRect(x-size/2,y-size/2,size,size);context.strokeRect(x-size/2,y-size/2,size,size)}
    if(label){context.font='bold 9px Consolas, "Courier New", monospace';context.textAlign="center";context.textBaseline="bottom";context.fillStyle="#fff";context.fillText(label,x,y-7)}
    context.restore()
  }

  function drawMap(){
    if(!state.open)return;
    if(!mapRun()||typeof world==="undefined"||!world||typeof p1==="undefined"||!p1){closeMap(false);return}
    const canvas=document.getElementById("ccg-solo-full-map-canvas"),context=canvas?.getContext?.("2d");
    if(!canvas||!context)return;
    const rows=Array.isArray(world.map)?world.map.length:0,cols=rows&&Array.isArray(world.map[0])?world.map[0].length:0;
    if(!rows||!cols)return;
    const width=cols*CELL,height=rows*CELL;
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    context.imageSmoothingEnabled=false;
    context.fillStyle="#020104";context.fillRect(0,0,width,height);
    const ex=exploredSet(),revealAll=Boolean(host?.r114MapRevealed);

    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
      if(!ex.has(`${x},${y}`))continue;
      const tile=world.map[y]?.[x];
      context.fillStyle=fullMapTileColour(x,y,Boolean(tile));
      context.fillRect(x*CELL,y*CELL,CELL,CELL);
      if(!tile){context.fillStyle="rgba(255,255,255,.035)";context.fillRect(x*CELL+1,y*CELL+1,CELL-2,CELL-2)}
    }

    try{
      const trail=playerTrails?.get?.(p1.id)||[];context.fillStyle="rgba(108,236,255,.28)";
      for(let i=0;i<trail.length;i+=3){const q=trail[i];if(!visibleKnowledge(ex,q))continue;context.fillRect((q.x+.3)*CELL,(q.y+.3)*CELL,Math.max(2,CELL*.4),Math.max(2,CELL*.4))}
    }catch(_){}

    for(const item of host?.items||[]){
      if(!item?.active)continue;
      if(item.kind==="key"&&visibleKnowledge(ex,item))drawMarker(context,item,"#ffd85a","circle");
      if(item.kind==="exitSigil"&&(visibleKnowledge(ex,item)||host?.radarSigilSeen))drawMarker(context,item,"#b978ff","diamond");
    }

    const vortex=host?.rareVortexPit?.cells?.[0];
    if(visibleKnowledge(ex,vortex))drawMarker(context,vortex,"#df54ff","ring","VORTEX");
    const visited=new Set((host?.enteredRoomIds||[]).map(Number));for(const room of world.rooms||[])if(room?.sanctuary&&(visited.has(Number(room.id))||revealAll)){const q={x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)};drawMarker(context,q,"#64ffa2","plus")}
    for(const cache of host?.deathCaches||[])if(cache?.active)drawMarker(context,cache,"#ff6076","cross");
    for(const shop of host?.shops||[])if(shop?.active&&(shop?.discovered||revealAll))drawMarker(context,shop,"#ffd85a","shop");
    try{for(const marker of window.CCGLostSizzlerV142WardenNavigationCues?.markerState?.(p1)||[]){const colour=marker.kind==="refuge"?"#8deeff":marker.kind==="cache"?"#ffd85a":marker.kind==="broken-warden"?"#ff5270":"#e260ff",shape=marker.kind==="refuge"?"ring":marker.kind==="broken-warden"?"cross":marker.kind==="corruption"?"diamond":"square";drawMarker(context,marker,colour,shape)}}catch(_){}

    for(const marker of host?.progressionRecoveryMarkers||[]){
      if(!marker?.active)continue;
      drawMarker(context,marker,marker.kind==="exitSigil"?"#b978ff":"#ffd85a",marker.kind==="exitSigil"?"diamond":"square",marker.label||"");
    }

    if(world.exit&&visibleKnowledge(ex,world.exit))drawMarker(context,world.exit,host?.exitOpen?"#b978ff":"#71637d","square");
    for(const marker of state.questMarkers)if(visibleKnowledge(ex,marker)){
      const reward=marker.kind==="reward",offer=marker.kind==="offer";
      drawMarker(context,marker,reward?"#f7f1c8":offer?"#70f4b5":"#fca5f0",reward||offer?"circle":marker.kind==="target-room"?"square":"diamond",reward?"!":offer?"?":"Q");
    }
    drawMarker(context,p1,"#6cecff","player","YOU");

    context.strokeStyle="rgba(108,236,255,.20)";context.lineWidth=2;context.strokeRect(1,1,width-2,height-2);
    state.renderedAt=performance.now();
    state.geometry={cols,rows,cell:CELL,player:{x:p1.x,y:p1.y}};
  }

  function startTimer(){
    if(state.timer)clearInterval(state.timer);
    drawMap();
    state.timer=setInterval(drawMap,120);
  }

  function stopTimer(){if(state.timer){clearInterval(state.timer);state.timer=0}}

  function updateQuestLegend(panel){
    const counts={target:0,reward:0,offer:0};
    for(const marker of state.questMarkers)counts[marker.kind==="target-room"?"target":marker.kind]++;
    for(const node of panel.querySelectorAll("[data-quest-map-kind]"))node.hidden=!counts[node.dataset.questMapKind];
    const copy=[];
    if(counts.target)copy.push(counts.target+" known quest target or room marker"+(counts.target===1?"":"s"));
    if(counts.reward)copy.push(counts.reward+" quest reward marker"+(counts.reward===1?"":"s"));
    if(counts.offer)copy.push(counts.offer+" available questgiver marker"+(counts.offer===1?"":"s"));
    panel.querySelector("canvas")?.setAttribute("aria-label","Full explored dungeon map"+(copy.length?". "+copy.join("; ")+".":""));
  }
  function openMap(){
    if(state.open||!mapRun())return false;
    if(typeof mode==="undefined"||mode!=="playing")return false;
    ensureStyle();
    const panel=ensurePanel();
    if(!panel?.isConnected)return false;
    const subtitle=panel.querySelector(".ccg-full-map-title>span");
    if(subtitle)subtitle.textContent=host?.rareVortexPit?.lane?
      "VORTEX ON THIS FLOOR · PURPLE RING ONCE EXPLORED":"EXPLORED GROUND ONLY · UNDISCOVERED AREAS REMAIN DARK";
    state.previousMode=mode;state.pausedByMap=true;state.open=true;
    document.body.dataset.ccgSoloMapOpen="true";
    panel.classList.remove("hidden");
    panel.dataset.zoom="1";
    const touch=touchMap();
    panel.classList.toggle("ccg-r213-touch-map",touch);
    panel.querySelector(".ccg-r213-map-zoom-bar").hidden=!touch;
    panel.querySelector("#ccg-solo-full-map-close").textContent=touch?"BACK TO GAME":"CLOSE · M";
    panel.querySelector(".ccg-full-map-footer>span").textContent=touch?"GAME PAUSED · USE BACK TO GAME TO RETURN":"PRESS M OR ESC TO RETURN";
    panel.querySelector(".ccg-full-map-stage").scrollTo(0,0);
    panel.querySelectorAll("[data-map-zoom]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mapZoom==="1")));
    window.CCGLostSizzlerV142R95MobileControls?.releaseAll?.();
    clearMovementState();
    // Every mode except "playing" freezes the loop. A dedicated map mode must
    // not be mistaken for an orphaned pause by the later recovery layers.
    try{mode=MAP_MODE}catch(_){}
    // Solo/split gameplay is paused. Resolve quest geometry once per opening,
    // not on the 120 ms canvas redraw; resume clears the snapshot.
    try{state.questMarkers=typeof r492QuestMapMarkers==="function"?r492QuestMapMarkers(run,host,world,exploredSet(),typeof r418ContractPlan==="function"?(target,reachable)=>r418ContractPlan(p1,target,{journal:true,reachable}):null):[]}catch(_){state.questMarkers=[]}
    updateQuestLegend(panel);
    panel.querySelector("#ccg-solo-full-map-close")?.focus?.({preventScroll:true});
    startTimer();
    return true;
  }

  function closeMap(restore=true){
    if(!state.open)return false;
    state.open=false;state.questMarkers=[];stopTimer();
    document.getElementById("ccg-solo-full-map")?.classList.add("hidden");
    document.body.dataset.ccgSoloMapOpen="false";
    if(restore&&state.pausedByMap){
      try{if(mode===MAP_MODE&&document.body.dataset.runActive==="true")mode=state.previousMode||"playing"}catch(_){}
    }
    state.pausedByMap=false;
    clearMovementState();
    try{document.getElementById("game")?.focus?.({preventScroll:true})}catch(_){}
    return true;
  }

  function onKey(event){
    if(isTypingTarget(event.target))return;
    if(event.code==="KeyM"){
      event.preventDefault();event.stopImmediatePropagation();
      if(event.repeat)return;
      if(state.open)closeMap();else openMap();
      return;
    }
    if(state.open&&event.code==="Escape"){
      event.preventDefault();event.stopImmediatePropagation();closeMap();
    }
  }

  function correctControlCopy(){
    for(const node of document.querySelectorAll?.(".keys-help kbd")||[]){
      if(node.textContent.includes("M SOUND"))node.textContent=node.textContent.replace("M SOUND","M MAP");
    }
    const sound=document.getElementById("sound-btn");
    if(sound){sound.title="Toggle game sound/music. Keyboard M is reserved for the full explored map.";sound.removeAttribute("aria-keyshortcuts")}
  }

  const onResize=()=>{if(state.open)requestAnimationFrame(drawMap)};
  const onFullscreenChange=()=>{
    syncPanelHost();
    if(state.open)requestAnimationFrame(drawMap);
  };

  ensureStyle();ensurePanel();correctControlCopy();
  window.addEventListener("keydown",onKey,true);
  const copyTimer=setInterval(correctControlCopy,500);
  const observer=new MutationObserver(()=>{if(document.body.dataset.runActive!=="true"&&state.open)closeMap(false)});
  observer.observe(document.body,{attributes:true,attributeFilter:["data-run-active"]});
  window.addEventListener("resize",onResize,{passive:true});
  document.addEventListener("fullscreenchange",onFullscreenChange);
  window.addEventListener("pagehide",()=>{
    stopTimer();clearInterval(copyTimer);observer.disconnect();
    window.removeEventListener("keydown",onKey,true);
    window.removeEventListener("resize",onResize);
    document.removeEventListener("fullscreenchange",onFullscreenChange);
  },{once:true});
  window.CCGLostSizzlerSoloFullMapV141={state,open:openMap,close:closeMap,draw:drawMap,syncHost:syncPanelHost};
})();
