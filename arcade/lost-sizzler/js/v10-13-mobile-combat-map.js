/* The Lost Sizzler V10.13 — mobile cardinal enemy fire, toggle minimap and Solo score HUD. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_MOBILE_COMBAT_MAP_V113__)return;
  window.__CCG_LOST_SIZZLER_MOBILE_COMBAT_MAP_V113__=true;

  const MOBILE_QUERY="(max-width:900px), (pointer:coarse)";
  const mobile=()=>window.matchMedia?.(MOBILE_QUERY)?.matches===true;
  let mapOpen=false;
  const fullMapOwner=()=>window.CCGLostSizzlerSoloFullMapV141;
  const useFullMap=()=>{
    try{return !String(document.body.dataset.specialMode||"").trim()&&(playMode==="solo"||playMode==="split")}catch(_){return false}
  };
  const isFullMapOpen=()=>Boolean(fullMapOwner()?.state?.open);
  let mapTimer=0;
  let scoreTimer=0;

  function activePlayers(){
    try{
      if(typeof localPlayers==="function")return localPlayers().filter(player=>player&&Number(player.health||0)>0);
    }catch(_){}
    try{return typeof p1!=="undefined"&&p1?[p1]:[]}catch(_){return[]}
  }

  function nearestPlayerToShot(shot){
    const players=activePlayers();
    let best=null,bestDistance=Infinity;
    for(const player of players){
      const distance=Math.hypot(Number(player.x||0)-Number(shot.x||0),Number(player.y||0)-Number(shot.y||0));
      if(distance<bestDistance){best=player;bestDistance=distance}
    }
    return best;
  }

  function cardinaliseEnemyShot(shot){
    if(!mobile()||!shot||!Number(shot.dx)||!Number(shot.dy))return shot;
    const target=nearestPlayerToShot(shot);
    const ax=target?Number(target.x||0)-Number(shot.x||0):Number(shot.dx||0);
    const ay=target?Number(target.y||0)-Number(shot.y||0):Number(shot.dy||0);
    if(Math.abs(ax)>=Math.abs(ay)){
      shot.dx=Math.sign(ax)||Math.sign(Number(shot.dx||0))||1;
      shot.dy=0;
    }else{
      shot.dx=0;
      shot.dy=Math.sign(ay)||Math.sign(Number(shot.dy||0))||1;
    }
    shot.mobileCardinal=true;
    return shot;
  }

  if(typeof spawnEnemyShot==="function"){
    const originalSpawnEnemyShot=spawnEnemyShot;
    try{
      spawnEnemyShot=function spawnEnemyShotMobileCardinal(shot){
        if(shot)cardinaliseEnemyShot(shot);
        return originalSpawnEnemyShot.apply(this,arguments);
      };
    }catch(error){console.warn("[Lost Sizzler] mobile cardinal enemy fire unavailable",error)}
  }

  function mobileMapPanel(){return document.getElementById("ccg-mobile-minimap")}
  function mobileMapToggle(){return document.querySelector('[data-action="map"]')}
  function mobileScorePanel(){return document.getElementById("ccg-mobile-solo-score")}

  function soloDungeonActive(){
    if(!mobile()||document.body.dataset.runActive!=="true")return false;
    if(String(document.body.dataset.specialMode||"").trim())return false;
    try{if(typeof net!=="undefined"&&net&&String(net.mode||"")!=="solo")return false}catch(_){return false}
    try{if(typeof p2!=="undefined"&&p2)return false}catch(_){}
    return true;
  }

  function currentScore(){
    try{return Math.max(0,Math.floor(Number(score)||0))}catch(_){return 0}
  }

  function syncScore(){
    const panel=mobileScorePanel();
    if(!panel)return;
    const active=soloDungeonActive();
    panel.classList.toggle("hidden",!active);
    panel.setAttribute("aria-hidden",active?"false":"true");
    const value=panel.querySelector("strong");
    if(value)value.textContent=currentScore().toLocaleString();
  }

  function ensureScorePanel(){
    if(!mobile())return;
    const actions=document.querySelector("#v104-touch-controls .v104-touch-actions");
    if(!actions)return;
    let panel=mobileScorePanel();
    if(!panel){
      panel=document.createElement("div");
      panel.id="ccg-mobile-solo-score";
      panel.className="ccg-mobile-solo-score hidden";
      panel.setAttribute("role","status");
      panel.setAttribute("aria-live","polite");
      panel.setAttribute("aria-label","Current Solo Dungeon score");
      panel.innerHTML='<span>SCORE</span><strong>0</strong>';
      actions.appendChild(panel);
    }
    // R213: use the actual free centre cell, not coordinates measured from
    // another positioned ancestor. Restore the original action-grid parent
    // whenever the portrait presentation no longer applies.
    const portrait=Boolean(window.matchMedia?.("(orientation:portrait) and (max-width:900px), (orientation:portrait) and (pointer:coarse)")?.matches);
    const ordinary=!["horde-survivor","sizzler-saboteurs"].includes(String(document.body.dataset.specialMode||""));
    const pad=document.querySelector("#v104-touch-controls .v104-touch-pad");
    const parent=portrait&&ordinary&&document.body.classList.contains("v104-touch-device")&&pad?pad:actions;
    if(panel.parentElement!==parent)parent.appendChild(panel);
    syncScore();
  }

  function startScoreTimer(){
    if(scoreTimer||!mobile())return;
    scoreTimer=setInterval(()=>{ensureScorePanel();syncScore()},250);
  }

  function stopScoreTimer(){if(scoreTimer){clearInterval(scoreTimer);scoreTimer=0}}

  function syncToggle(){
    const button=mobileMapToggle();
    if(!button)return;
    const full=useFullMap(),opened=full?isFullMapOpen():mapOpen;
    button.setAttribute("aria-pressed",opened?"true":"false");
    button.setAttribute("aria-label",full?"Toggle full explored floor map":"Toggle dungeon minimap");
    button.classList.toggle("active",opened);
    button.textContent=opened?"MAP OFF":"MAP";
  }

  function copyRadar(){
    if(!mapOpen||!mobile()||useFullMap())return;
    const source=document.getElementById("radar-canvas"),target=document.getElementById("ccg-mobile-minimap-canvas");
    if(!source||!target)return;
    try{
      if(typeof renderRadarPanel==="function"&&typeof p1!=="undefined"&&p1)renderRadarPanel(p1);
    }catch(_){}
    const context=target.getContext("2d");
    if(!context)return;
    const width=Math.max(1,source.width||260),height=Math.max(1,source.height||140);
    const ratio=width/height;
    const cssWidth=Math.max(220,Math.round(target.getBoundingClientRect().width||280));
    const cssHeight=Math.max(120,Math.round(cssWidth/ratio));
    if(target.width!==cssWidth||target.height!==cssHeight){target.width=cssWidth;target.height=cssHeight}
    context.imageSmoothingEnabled=false;
    context.clearRect(0,0,target.width,target.height);
    context.drawImage(source,0,0,target.width,target.height);
  }

  function stopMapTimer(){if(mapTimer){clearInterval(mapTimer);mapTimer=0}}
  function startMapTimer(){
    stopMapTimer();
    if(!mapOpen)return;
    copyRadar();
    mapTimer=setInterval(copyRadar,120);
  }

  function setMapOpen(open){
    if(useFullMap()||isFullMapOpen()){
      mapOpen=false;stopMapTimer();mobileMapPanel()?.classList.add("hidden");
      if(open&&mobile()&&document.body.dataset.runActive==="true"){
        window.CCGLostSizzlerV142R95MobileControls?.releaseAll?.();
        fullMapOwner()?.open?.();
      }else if(isFullMapOpen())fullMapOwner()?.close?.(document.body.dataset.runActive==="true");
      syncToggle();return;
    }
    mapOpen=Boolean(open&&mobile()&&document.body.dataset.runActive==="true");
    mobileMapPanel()?.classList.toggle("hidden",!mapOpen);
    syncToggle();
    if(mapOpen)startMapTimer();else stopMapTimer();
  }

  function toggleMap(event){
    event?.preventDefault?.();
    event?.stopPropagation?.();
    setMapOpen(useFullMap()?!isFullMapOpen():!mapOpen);
  }

  function ensureMapPanel(){
    if(!mobile()||useFullMap())return;
    const wrap=document.querySelector(".canvas-wrap");
    if(!wrap||mobileMapPanel())return;
    const panel=document.createElement("section");
    panel.id="ccg-mobile-minimap";
    panel.className="ccg-mobile-minimap hidden";
    panel.setAttribute("aria-label","Dungeon minimap");
    panel.innerHTML='<div class="ccg-mobile-minimap-head"><b>MINIMAP</b><span>EXPLORED AREA</span><button type="button" id="ccg-mobile-minimap-close" aria-label="Close minimap">×</button></div><canvas id="ccg-mobile-minimap-canvas" width="280" height="150" aria-label="Explored dungeon minimap"></canvas><small>Only explored areas and discovered markers are shown.</small>';
    wrap.appendChild(panel);
    panel.querySelector("#ccg-mobile-minimap-close")?.addEventListener("pointerdown",toggleMap,{passive:false});
  }

  function ensureTouchMapButton(){
    /* R95 owns all touch controls, including MAP. V10.13 owns only the
     * minimap panel/rendering state and updates the existing R95 button. */
    syncToggle();
    return Boolean(mobileMapToggle())
  }

  function ensureMobileMap(){ensureMapPanel();ensureTouchMapButton();ensureScorePanel()}

  const retry=setInterval(()=>{
    ensureMobileMap();
    if(mobileMapPanel()&&mobileScorePanel())clearInterval(retry);
  },250);
  setTimeout(()=>clearInterval(retry),5000);
  ensureMobileMap();
  startScoreTimer();

  const bodyObserver=new MutationObserver(()=>{
    if(document.body.dataset.runActive!=="true")setMapOpen(false);
    else ensureMobileMap();
    syncScore();
  });
  bodyObserver.observe(document.body,{attributes:true,attributeFilter:["data-run-active","data-special-mode","data-ccg-solo-map-open"]});

  window.matchMedia?.(MOBILE_QUERY)?.addEventListener?.("change",()=>{
    if(!mobile()){setMapOpen(false);stopScoreTimer()}
    else{ensureMobileMap();startScoreTimer()}
  });
  window.addEventListener("resize",()=>{ensureScorePanel();if(mapOpen)requestAnimationFrame(copyRadar)},{passive:true});
  window.addEventListener("pagehide",()=>{stopMapTimer();stopScoreTimer();bodyObserver.disconnect()},{once:true});

  window.CCGLostSizzlerMobileCombatMap={
    isMobile:mobile,
    cardinaliseEnemyShot,
    setMapOpen,
    isFullMapOpen,
    toggleMap,
    copyRadar,
    soloDungeonActive,
    syncScore
  };
})();
