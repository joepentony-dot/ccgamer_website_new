/* The Lost Sizzler V10.13 — mobile cardinal enemy fire, toggle minimap and Solo score HUD. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_MOBILE_COMBAT_MAP_V113__)return;
  window.__CCG_LOST_SIZZLER_MOBILE_COMBAT_MAP_V113__=true;

  const MOBILE_QUERY="(max-width:900px), (pointer:coarse)";
  const mobile=()=>window.matchMedia?.(MOBILE_QUERY)?.matches===true;
  let mapOpen=false;
  const fullFloorMode=()=>!new Set(["horde-survivor","sizzler-saboteurs"]).has(String(document.body?.dataset?.specialMode||""));
  const isFullMapOpen=()=>mapOpen&&fullFloorMode();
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
    button.setAttribute("aria-pressed",mapOpen?"true":"false");
    button.setAttribute("aria-label",fullFloorMode()?"Toggle full explored floor map":"Toggle dungeon minimap");
    button.classList.toggle("active",mapOpen);
    button.textContent=mapOpen?"MAP OFF":"MAP";
  }

  function copyRadar(){
    if(!mapOpen||!mobile())return;
    const source=document.getElementById("radar-canvas"),target=document.getElementById("ccg-mobile-minimap-canvas");
    if(!target)return;
    if(fullFloorMode()){
      if(typeof renderExploredFloorMap==="function"&&typeof p1!=="undefined"&&p1)renderExploredFloorMap(p1,target);
      return;
    }
    if(!source)return;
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
    const wasOpen=mapOpen;
    mapOpen=Boolean(open&&mobile()&&document.body.dataset.runActive==="true");
    const panel=mobileMapPanel();
    if(panel){
      const full=fullFloorMode();
      const parent=document.querySelector(full?".ccg-game":".canvas-wrap");
      if(parent&&panel.parentElement!==parent)parent.appendChild(panel);
      panel.classList.toggle("ccg-full-floor-map",full);
      panel.classList.toggle("hidden",!mapOpen);
      panel.setAttribute("aria-label",full?"Full explored floor map":"Dungeon minimap");
      panel.setAttribute("role",full?"dialog":"region");
      if(full)panel.setAttribute("aria-modal","true");else panel.removeAttribute("aria-modal");
      const scroll=panel.querySelector(".ccg-floor-map-scroll"),target=panel.querySelector("canvas");
      scroll.hidden=!full;
      if(full&&target.parentElement!==scroll)scroll.appendChild(target);
      if(!full&&target.parentElement!==panel)panel.insertBefore(target,panel.querySelector(".ccg-floor-map-local-note"));
      panel.setAttribute("aria-hidden",mapOpen?"false":"true");
      panel.querySelector(".ccg-mobile-minimap-head b").textContent=full?"FULL FLOOR MAP":"MINIMAP";
      panel.querySelector(".ccg-floor-map-tools").hidden=!full;
      panel.querySelector(".ccg-floor-map-legend").hidden=!full;
      panel.querySelector(".ccg-floor-map-local-note").hidden=full;
      if(mapOpen&&!wasOpen){
        panel.dataset.zoom="1";
        panel.querySelector(".ccg-floor-map-scroll").scrollTo(0,0);
        if(full){
          window.CCGLostSizzlerV142R95MobileControls?.releaseAll?.();
          try{if(typeof input!=="undefined")input.clear()}catch(_){}
          panel.querySelector("#ccg-mobile-minimap-close").focus({preventScroll:true});
        }
      }
    }
    syncToggle();
    if(mapOpen)startMapTimer();else{
      stopMapTimer();
      if(wasOpen&&document.body.dataset.runActive==="true")mobileMapToggle()?.focus({preventScroll:true});
    }
  }

  function toggleMap(event){
    event?.preventDefault?.();
    event?.stopPropagation?.();
    setMapOpen(!mapOpen);
  }

  function ensureMapPanel(){
    if(!mobile())return;
    const wrap=document.querySelector(".canvas-wrap");
    if(!wrap||mobileMapPanel())return;
    const panel=document.createElement("section");
    panel.id="ccg-mobile-minimap";
    panel.className="ccg-mobile-minimap hidden";
    panel.setAttribute("aria-label","Dungeon minimap");
    panel.innerHTML='<div class="ccg-mobile-minimap-head"><b>FULL FLOOR MAP</b><span>EXPLORED AREA</span><button type="button" id="ccg-mobile-minimap-close" aria-label="Close map">×</button></div><div class="ccg-floor-map-tools" hidden><button type="button" data-map-zoom="1">FIT</button><button type="button" data-map-zoom="2">ZOOM ×2</button><span>Dungeon remains active</span></div><div class="ccg-floor-map-scroll"><canvas id="ccg-mobile-minimap-canvas" width="280" height="150" aria-label="Explored floor map"></canvas></div><div class="ccg-floor-map-legend" hidden><span>■ Cyan square: you</span><span>◆ Gold/purple: sigil/gate</span><span>● Gold: key</span><span>✚ Green: sanctuary</span><span>× Red: death cache</span><span>Gold/cyan: shop</span><span>Purple/grey square: exit</span><span>T: tracked thief</span><span>Black: unexplored</span></div><small class="ccg-floor-map-local-note">Only explored areas and discovered markers are shown.</small>';
    wrap.appendChild(panel);
    const close=panel.querySelector("#ccg-mobile-minimap-close");
    close?.addEventListener("pointerdown",toggleMap,{passive:false});
    close?.addEventListener("click",event=>{if(event.detail===0&&mapOpen)toggleMap(event)});
    panel.querySelectorAll("[data-map-zoom]").forEach(button=>button.addEventListener("click",()=>{
      panel.dataset.zoom=button.dataset.mapZoom;
      copyRadar();
    }));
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
  bodyObserver.observe(document.body,{attributes:true,attributeFilter:["data-run-active","data-special-mode"]});

  window.matchMedia?.(MOBILE_QUERY)?.addEventListener?.("change",()=>{
    if(!mobile()){setMapOpen(false);stopScoreTimer()}
    else{ensureMobileMap();startScoreTimer()}
  });
  window.addEventListener("resize",()=>{if(mapOpen)requestAnimationFrame(copyRadar)},{passive:true});
  // Full-screen map intercepts game keys while open; no simulation/pause changes.
  window.addEventListener("keydown",event=>{
    if(!isFullMapOpen())return;
    if(event.code==="Escape"||event.code==="KeyM"){event.preventDefault();event.stopImmediatePropagation();setMapOpen(false);return}
    const panel=mobileMapPanel();
    if(event.code==="Tab"){
      const buttons=[...panel.querySelectorAll("button")].filter(b=>!b.closest("[hidden]"));
      const index=buttons.indexOf(document.activeElement),next=(index+(event.shiftKey?-1:1)+buttons.length)%buttons.length;
      event.preventDefault();event.stopImmediatePropagation();buttons[next]?.focus();return;
    }
    if(panel?.contains(event.target)&&["Enter","Space"].includes(event.code)){event.stopImmediatePropagation();return}
    event.preventDefault();event.stopImmediatePropagation();
  },true);
  window.addEventListener("ccg:floor-start",()=>{if(mapOpen)setMapOpen(false)});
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
