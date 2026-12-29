/* C64 Dungeon Carnage V10.42 R95 — authoritative mobile touch controls.
 * Extracted from the retired V10.4 patch so the current runtime owns mobile input
 * without reloading legacy gameplay/presentation wrappers.
 */
(()=>{
  "use strict";
  if(window.__CCG_DUNGEON_R95_MOBILE_CONTROLS__)return;
  window.__CCG_DUNGEON_R95_MOBILE_CONTROLS__=true;

  const state={installed:false,active:false,actions:0,movements:0,visibilitySyncs:0};
  const activePointers=new Map();
  const currentPort=()=>window.CCGDungeonControllerHost?.ownsGameplayContext()?window.CCGDungeonControllerHost.externalPort:null;
  const pointerSource=id=>`touch:${id}`;
  const inputEpoch=()=>window.CCGDungeonControllerHost?.inputEpoch();
  const stale=record=>Boolean(record.inputPort&&(currentPort()!==record.inputPort||record.epoch!==inputEpoch()));
  function pruneStalePointers(){
    for(const [id,record] of [...activePointers])if(stale(record)){
      activePointers.delete(id);
      if(record.pad)releaseMovement(record);
      if(record.button?.dataset?.action==="fire")stopFire(record);
    }
  }
  const HOLD_REPEAT_DELAY_MS=120;
  const movementVectors=Object.freeze({
    KeyW:{x:0,y:-1},KeyA:{x:-1,y:0},KeyS:{x:0,y:1},KeyD:{x:1,y:0}
  });
  const touchCapable=()=>Boolean((navigator.maxTouchPoints||0)>0||window.matchMedia?.("(pointer: coarse)")?.matches);
  const playing=()=>{
    if(window.CCGDungeonControllerHost?.isSettingsOpen()||window.CCGDungeonControllerHost?.ownsGameplayContext()&&window.CCGDungeonControllerHost?.isGameplayInputAllowed()===false)return false;
    let live=false;
    try{live=typeof mode!=="undefined"&&mode==="playing"&&typeof p1!=="undefined"&&Boolean(p1)}catch(_){live=false}
    if(!live||window.CCGLostSizzlerMobileCombatMap?.isFullMapOpen?.())return false;
    if(document.body?.dataset?.runActive!=="true"){
      try{window.CCGLostSizzlerV142R20LiveRegressionStability?.restoreLivePresentationNow?.("mobile-control")}catch(_){}
      try{if(document.body)document.body.dataset.runActive="true"}catch(_){}
    }
    return document.body?.dataset?.runActive==="true";
  };

  // R293: anchored four-direction movement. One captured thumb owns the entire
  // pad, rather than a button. The original arrows remain deliberate tap targets.
  const movementKeys=Object.keys(movementVectors);
  function keysForPoint(pad,event){
    const rect=pad.getBoundingClientRect(),rx=(event.clientX-rect.left-rect.width/2)/(Math.max(1,rect.width)/2),ry=(event.clientY-rect.top-rect.height/2)/(Math.max(1,rect.height)/2);
    if(!Number.isFinite(rx)||!Number.isFinite(ry)||Math.hypot(rx,ry)<.28)return [];
    return Math.abs(rx)>=Math.abs(ry)?[rx>=0?"KeyD":"KeyA"]:[ry>=0?"KeyS":"KeyW"];
  }
  function applyMovement(record,keys){
    if(stale(record)){pruneStalePointers();return;}
    const next=new Set(keys),owned=record.owned;
    try{
      if(record.inputPort){
        if(!record.inputPort.replaceExternal(record.source,record.repeating?keys:[]))return;
      }else if(typeof input!=="undefined"){
        for(const key of owned)if(!next.has(key)){input.delete(key);owned.delete(key)}
        if(record.repeating)for(const key of next)if(!input.has(key)){input.add(key);owned.add(key)}
      }
    }catch(_){}
    record.keys=keys;
    const dx=Number(next.has("KeyD"))-Number(next.has("KeyA")),dy=Number(next.has("KeyS"))-Number(next.has("KeyW"));
    for(const button of record.pad.querySelectorAll("[data-key]"))button.classList.toggle("held",next.has(button.dataset.key));
    const knob=record.pad.querySelector(".r215-thumb-indicator");
    if(knob){const mag=Math.hypot(dx,dy)||1;knob.style.setProperty("--r215-x",(dx/mag*38)+"%");knob.style.setProperty("--r215-y",(dy/mag*38)+"%")}
    if(!(dx||dy))return;
    if(typeof p1!=="undefined"&&p1){p1.dir={x:dx,y:dy};
      if(!record.stepped&&typeof movePlayer==="function"){
        record.stepped=true;
        try{movePlayer(p1,dx,dy);if(typeof move1!=="undefined")move1=Math.max(Number(move1)||0,Math.max(1,Number(C?.player?.moveDelay||138)*(Number(p1.moveMultiplier)||1)))}catch(_){}
      }
    }
  }
  function releaseMovement(record){
    if(record.holdTimer)clearTimeout(record.holdTimer);
    try{if(record.inputPort){if(!stale(record))record.inputPort.releaseExternal(record.source);}else if(typeof input!=="undefined")for(const key of record.owned)input.delete(key)}catch(_){}
    record.owned.clear();record.keys=[];
    record.pad.classList.remove("r215-thumb-active");
    for(const button of record.pad.querySelectorAll("[data-key]"))button.classList.remove("held");
    try{if(record.pad.hasPointerCapture?.(record.pointerId))record.pad.releasePointerCapture(record.pointerId)}catch(_){}
  }
  function beginMovement(pad,event,key){
    if([...activePointers.values()].some(row=>row.pad))return false;
    event.preventDefault?.();
    const record={pad,pointerId:event.pointerId,source:pointerSource(event.pointerId),inputPort:currentPort(),epoch:inputEpoch(),owned:new Set(),keys:[],holdTimer:0,repeating:false,stepped:false};
    activePointers.set(event.pointerId,record);
    try{pad.setPointerCapture?.(event.pointerId)}catch(_){}
    pad.classList.add("r215-thumb-active");
    applyMovement(record,movementKeys.includes(key)?[key]:keysForPoint(pad,event));
    record.holdTimer=setTimeout(()=>{
      if(activePointers.get(event.pointerId)!==record)return;
      if(stale(record)){pruneStalePointers();return;}
      if(!playing()){activePointers.delete(event.pointerId);releaseMovement(record);return}
      record.holdTimer=0;record.repeating=true;applyMovement(record,record.keys);
    },HOLD_REPEAT_DELAY_MS);
    state.movements++;
    return true
  }
  function moveThumb(event){
    pruneStalePointers();
    const record=activePointers.get(event.pointerId);
    if(!record?.pad)return;
    if(!playing()){activePointers.delete(event.pointerId);releaseMovement(record);return}
    event.preventDefault?.();
    applyMovement(record,keysForPoint(record.pad,event));
  }
  function releaseAll(){
    const records=[...activePointers.values()];activePointers.clear();
    for(const record of records){
      if(record.pad)releaseMovement(record);
      if(record.button?.dataset?.action==="fire")stopFire(record);
    }
  }

  function stopFire(record){
    const button=record.button;
    if(record.inputPort){
      if(!stale(record))record.inputPort.releaseExternal(record.source);
      if(![...activePointers.values()].some(other=>other!==record&&other.button===button&&other.fireStarted))button?.classList?.remove("held");
      return;
    }
    try{if(typeof input!=="undefined")input.delete("Space")}catch(_){}
    try{if(typeof p1!=="undefined"&&p1&&typeof setAttackHeldInput==="function")setAttackHeldInput(p1,false)}catch(_){}
    button?.classList?.remove("held");
  }

  function fire(button,event){
    if(!playing()||typeof p1==="undefined"||!p1)return false;
    event?.preventDefault?.();
    try{button?.setPointerCapture?.(event.pointerId)}catch(_){}
    const record=activePointers.get(event?.pointerId);
    // The guided course deliberately leaves the old onboarding overlay off.
    // Retain its single-press touch FIRE policy through the actual run owner.
    const tutorial=document.body?.dataset?.tutorialActive==="true"||
      (typeof r491CourseOwnsRun==="function"&&r491CourseOwnsRun());
    if(tutorial){
      if(record?.inputPort){
        if(!window.CCGDungeonControllerHost.pulseAttack(0,record.epoch))return false;
      }else window.CCGLostSizzlerV142R58AuthoritativeFireCore?.attackNow?.();
    }else if(record?.inputPort){
      if(!record.inputPort.replaceExternal(record.source,["Space"]))return false;
    }else if(typeof queueAttack==="function"){
      queueAttack(p1);
      try{if(typeof input!=="undefined")input.add("Space")}catch(_){}
      try{if(typeof setAttackHeldInput==="function")setAttackHeldInput(p1,true)}catch(_){}
    }
    if(record)record.fireStarted=true;
    button?.classList?.add("held");
    state.actions++;
    return true
  }

  let exitButton=null;
  function portalAction(active){
    if(!state.installed||(!active&&!exitButton))return;
    const button=exitButton?.isConnected?exitButton:document.querySelector('#v104-touch-controls [data-action="door"]');
    exitButton=active?button:null;
    if(!button||button.hasAttribute("data-exit")===Boolean(active))return;
    button.toggleAttribute("data-exit",Boolean(active));
    button.querySelector("span").textContent=active?"EXIT":"DOOR";
  }
  function runAction(button,event){
    const action=String(button?.dataset?.action||"");
    if(!action)return false;
    if(action==="pause"){
      let pausable=false;
      try{pausable=document.body?.dataset?.runActive==="true"&&typeof mode!=="undefined"&&(mode==="playing"||mode==="paused")}catch(_){pausable=false}
      if(!pausable||typeof pause!=="function")return false;
      event?.preventDefault?.();pause();state.actions++;return true
    }
    if(!playing()||typeof p1==="undefined"||!p1)return false;
    event?.preventDefault?.();
    if(action==="fire")return fire(button,event);
    if(action==="dash"&&typeof dashPlayer==="function")dashPlayer(p1,(typeof d1==="function"?d1():null)||p1.dir);
    else if(action==="potion"&&typeof usePotion==="function")usePotion(p1);
    else if(action==="torch"&&typeof useUtility==="function")useUtility(p1);
    else if(action==="banish"&&typeof useBanishment==="function")useBanishment(p1);
    else if(action==="inventory"&&typeof toggleInventory==="function"){
      toggleInventory();
      // R214: the keyboard owner favours equipment actions. ITEMS opens the
      // mobile scroll panel at its objective and persistent return control.
      if(mode==="inventory"){
        const overlay=document.getElementById("inventory-panel");
        if(overlay&&!overlay.classList.contains("hidden")){
          const close=overlay.querySelector("#inventory-close-top");
          const panel=overlay.querySelector(".inventory-panel");
          try{close?.focus({preventScroll:true})}catch(_){}
          if(panel)panel.scrollTop=0;
        }
      }
    }
    else if(action==="warp"&&typeof useTeleport==="function")useTeleport(p1);
    else if(action==="door"&&typeof closeNearbyDoor==="function")closeNearbyDoor(p1);
    else if(action==="map"){
      const map=window.CCGLostSizzlerMobileCombatMap;
      if(map?.toggleMap)map.toggleMap(event);
      else if(typeof KeyboardEvent==="function"){
        try{window.dispatchEvent(new KeyboardEvent("keydown",{code:"KeyM",key:"m",bubbles:true}))}catch(_){}
      }
    }
    state.actions++;
    return true
  }

  function updateItemAvailability(root){
    const inventoryCount=kind=>{
      try{return Number(window.CCGProgression?.inventoryKindCount?.((typeof p1!=="undefined"?p1:null),kind)||0)}catch(_){return 0}
    };
    const items={
      potion:["POTION","potion"],
      torch:["TORCH","torch"],
      banish:["BANISH","banishment"]
    };
    for(const [action,[label,kind]] of Object.entries(items)){
      const button=root?.querySelector?.(`[data-action="${action}"]`);
      if(!button)continue;
      const count=typeof p1!=="undefined"&&p1?inventoryCount(kind):0;
      button.classList.toggle("touch-item-unavailable",count===0);
      const small=button.querySelector("small");
      if(small)small.textContent=count>0?`${count} HELD`:"NONE";
      button.setAttribute("aria-label",`${label}: ${count>0?`${count} held`:"none held"}`);
    }
  }

  function sync(){
    pruneStalePointers();
    const root=document.getElementById("v104-touch-controls");
    if(!root)return false;
    const active=touchCapable()&&document.body?.dataset?.runActive==="true"&&document.getElementById("menu")?.classList.contains("hidden")===true;
    if(!active||(typeof mode!=="undefined"&&mode!=="playing"))releaseAll();
    root.classList.toggle("active",active);
    root.setAttribute("aria-hidden",active?"false":"true");
    state.active=active;
    state.visibilitySyncs++;
    if(active)updateItemAvailability(root);
    return active
  }

  function install(){
    if(!touchCapable())return false;
    document.body?.classList?.add("v104-touch-device");
    const area=document.querySelector(".game-area");
    if(!area)return false;
    let root=document.getElementById("v104-touch-controls");
    if(root){state.installed=true;sync();return true}

    root=document.createElement("div");
    root.id="v104-touch-controls";
    root.className="v104-touch-controls";
    root.setAttribute("aria-label","Touch game controls");
    root.setAttribute("aria-hidden","true");
    root.innerHTML=`
      <div class="v104-touch-pad" aria-label="Four-direction movement pad — drag continuously or tap arrows">
        <button class="v104-touch-btn" data-dir="up" data-key="KeyW" aria-label="Move up">▲</button>
        <button class="v104-touch-btn" data-dir="left" data-key="KeyA" aria-label="Move left">◀</button>
        <button class="v104-touch-btn" data-dir="right" data-key="KeyD" aria-label="Move right">▶</button>
        <button class="v104-touch-btn" data-dir="down" data-key="KeyS" aria-label="Move down">▼</button>
        <span class="r215-thumb-indicator" aria-hidden="true"></span>
      </div>
      <div class="v104-touch-actions" aria-label="Action controls">
        <button class="v104-touch-btn" data-action="dash"><span>DASH</span></button>
        <button class="v104-touch-btn" data-action="potion"><span>POTION</span><small>NONE</small></button>
        <button class="v104-touch-btn" data-action="torch"><span>TORCH</span><small>NONE</small></button>
        <button class="v104-touch-btn v104-touch-fire" data-action="fire"><span>FIRE</span></button>
        <button class="v104-touch-btn v104-touch-banish" data-action="banish"><span>BANISH</span><small>NONE</small></button>
        <button class="v104-touch-btn" data-action="inventory"><span>ITEMS</span></button>
        <button class="v104-touch-btn" data-action="warp"><span>WARP</span></button>
        <button class="v104-touch-btn" data-action="door"><span>DOOR</span></button>
        <button class="v104-touch-btn" data-action="pause"><span>PAUSE</span></button>
        <button class="v104-touch-btn ccg-mobile-map-btn" data-action="map" aria-label="Toggle dungeon minimap" aria-pressed="false"><span>MAP</span></button>
      </div>`;
    area.appendChild(root);

    // Use the existing quest row, outside both thumb zones. Keep the keyboard
    // alert and quest text intact so they can resume without a HUD rebuild.
    const mission=document.querySelector(".ccg-game > .v102-mission");
    if(mission&&!mission.querySelector(".touch-ward-prompt")){
      const prompt=document.createElement("span");
      prompt.className="touch-ward-prompt";
      prompt.setAttribute("role","status");
      prompt.innerHTML="<b>Tap BANISH<span class='touch-ward-explanation'> to break the ward</span></b><span class='touch-ward-target'></span>";
      mission.insertBefore(prompt,mission.querySelector("#timed-chamber-countdown"));
    }

    /* One delegated touch owner lives on the stable control root. Child buttons may
     * be replaced by presentation/runtime repairs without losing gameplay input. */
    root.addEventListener("pointerdown",event=>{
      pruneStalePointers();
      if(!playing())return;
      const pad=event.target?.closest?.(".v104-touch-pad");
      const button=event.target?.closest?.(".v104-touch-btn");
      if(pad&&root.contains(pad)){beginMovement(pad,event,button?.dataset?.key);return}
      if(!button||!root.contains(button)||!button.dataset.action||button.dataset.action==="pause"||button.hasAttribute("data-exit"))return;
      activePointers.set(event.pointerId,{button,holdTimer:0,source:pointerSource(event.pointerId),inputPort:currentPort(),epoch:inputEpoch(),fireStarted:false});
      runAction(button,event);
      if(typeof mode!=="undefined"&&mode!=="playing")releaseAll();
    });
    // Wait for the PAUSE click before revealing menu buttons under the finger.
    // Opening on pointerdown lets that same tap click Restart Training.
    root.addEventListener("click",event=>{
      if(event.target?.closest?.('[data-action="door"][data-exit]')&&playing()&&
         typeof r514OnOpenPortal==="function"&&r514OnOpenPortal()){
        event.preventDefault();releaseAll();floorComplete(p1.name);return
      }
      const button=event.target?.closest?.('.v104-touch-btn[data-action="pause"]');
      if(!button||!root.contains(button)||!playing())return;
      if(runAction(button,event))releaseAll();
    });
    root.addEventListener("pointermove",moveThumb,{passive:false});

    const release=event=>{
      const record=activePointers.get(event.pointerId);
      if(!record)return;
      activePointers.delete(event.pointerId);
      if(record.pad)releaseMovement(record);
      if(record.button?.dataset?.action==="fire")stopFire(record);
    };
    for(const type of ["pointerup","pointercancel","lostpointercapture"])root.addEventListener(type,release);
    for(const type of ["pointerup","pointercancel"])window.addEventListener(type,release,true);
    window.addEventListener("blur",releaseAll);
    window.addEventListener("pagehide",releaseAll);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)releaseAll()});

    const observer=new MutationObserver(sync);
    observer.observe(document.body,{attributes:true,attributeFilter:["data-run-active","data-tutorial-active"]});
    const menu=document.getElementById("menu");
    if(menu)observer.observe(menu,{attributes:true,attributeFilter:["class"]});
    window.addEventListener("pagehide",()=>observer.disconnect(),{once:true});

    state.installed=true;
    sync();
    return true
  }

  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",install,{once:true});
  else install();

  window.addEventListener("ccg:dungeon-inventory-changed",()=>sync());
  window.CCGLostSizzlerV142R95MobileControls=Object.freeze({state,install,sync,touchCapable,releaseAll,portalAction});
})();