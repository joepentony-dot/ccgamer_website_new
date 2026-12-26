/* The Lost Sizzler V10.41 r49 — gamepad and controller input polish.
 *
 * This layer does not own movement, combat, menus or multiplayer authority.
 * It translates standard Gamepad API state into the game's existing keyboard
 * controls so every mode continues to use the established input/action paths.
 */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V141_R49_GAMEPAD_INPUT_POLISH__)return;
  window.__CCG_LOST_SIZZLER_V141_R49_GAMEPAD_INPUT_POLISH__=true;

  const DEADZONE=.28,NAV_REPEAT_MS=210;
  const state={r220SharedHost:true,raf:0,connected:0,lastNavAt:0,held:[new Set(),new Set()],buttonLatch:[new Map(),new Map()],deathConfirmArmed:[false,false],statusNode:null,frames:0,syntheticDown:0,syntheticUp:0,menuMoves:0,menuClicks:0};
  const gameplay=()=>{try{return document.body?.dataset?.runActive==="true"&&String(mode||"")==="playing"}catch(_){return false}};
  const split=()=>{try{return Boolean(p2)&&String(playMode||"")==="split"}catch(_){return false}};
  const editable=()=>{const el=document.activeElement;return Boolean(el?.matches?.("input,textarea,select,[contenteditable='true'],[contenteditable='']"))};

  function emit(code,down){
    if(!code)return;
    const ev=new KeyboardEvent(down?"keydown":"keyup",{code,key:code,bubbles:true,cancelable:true,repeat:false});
    window.dispatchEvent(ev);if(down)state.syntheticDown++;else state.syntheticUp++
  }
  function setHeld(slot,code,on){
    const held=state.held[slot];if(!held)return;
    if(on&&!held.has(code)){held.add(code);emit(code,true)}
    else if(!on&&held.has(code)){held.delete(code);emit(code,false)}
  }
  function releaseHeld(slot){for(const code of [...state.held[slot]])setHeld(slot,code,false)}
  function releaseSlot(slot){releaseHeld(slot);state.buttonLatch[slot].clear()}
  function releaseAll(){releaseSlot(0);releaseSlot(1)}
  function axis(v){const n=Number(v)||0;return Math.abs(n)>=DEADZONE?n:0}
  function pressed(button){return Boolean(button&&(button.pressed||Number(button.value)>.55))}
  function edge(slot,index,on){const map=state.buttonLatch[slot],before=Boolean(map.get(index));map.set(index,on);return on&&!before}

  function ensureStatus(){
    if(state.statusNode?.isConnected)return state.statusNode;
    const anchor=document.getElementById("net-status")||document.querySelector(".status");if(!anchor?.parentElement)return null;
    let node=document.getElementById("gamepad-status");if(!node){node=document.createElement("span");node.id="gamepad-status";node.className="status";node.hidden=true;node.title="Gamepad input status";node.style.cssText="border-color:#72ff9b;color:#72ff9b;white-space:nowrap";anchor.insertAdjacentElement("afterend",node)}
    state.statusNode=node;return node
  }
  function renderStatus(count){const node=ensureStatus();if(!node)return;node.hidden=count<1;node.textContent=count>1?`GAMEPADS · ${count}`:"GAMEPAD · READY"}

  // Inventory and its higher-priority subpanels are modal: a stale
  // page focus must never activate an unrelated underlying button.
  function r492InventoryFocusRoot(){
    for(const id of ["item-info-panel","named-dossier-panel","inventory-panel"]){
      const panel=document.getElementById(id);
      if(panel&&!panel.hidden&&!panel.classList.contains("hidden"))return panel;
    }
    return null;
  }
  function activeFocusRoot(){
    try{
      if(String(mode||"")==="inventory")return r492InventoryFocusRoot();
      if(String(mode||"")==="shop"){
        const panel=document.getElementById("shop-panel");
        if(panel&&!panel.classList.contains("hidden"))return panel
      }
    }catch(_){}
    return document
  }
  function focusables(root=activeFocusRoot()){
    if(!root)return [];
    const selector="button:not([disabled]),a[href],input:not([disabled]),select:not([disabled])"+(root.id==="inventory-panel"?",#r492-quest-journal-body:not([hidden])":"");
    return [...root.querySelectorAll(selector)].filter(el=>{const r=el.getBoundingClientRect();const s=getComputedStyle(el);return r.width>0&&r.height>0&&s.display!=="none"&&s.visibility!=="hidden"&&!el.closest(".hidden,[hidden]")})
  }
  function moveFocus(direction){
    const list=focusables();if(!list.length)return false;const current=document.activeElement,idx=list.indexOf(current);const next=idx<0?(direction>0?0:list.length-1):(idx+direction+list.length)%list.length;list[next]?.focus?.({preventScroll:true});state.menuMoves++;return true
  }
  function r492ScrollFocusedJournal(direction){
    if(String(mode||"")!=="inventory")return false;
    const root=activeFocusRoot(),region=document.activeElement;
    if(root?.id!=="inventory-panel"||region?.id!=="r492-quest-journal-body"||!focusables(root).includes(region))return false;
    // Keep Up/Down for selecting actions and Left/Right for reading the
    // journal. Scroll only its own viewport; never move/fire the player.
    const step=Math.max(40,Math.floor(region.clientHeight*.75)),limit=Math.max(0,region.scrollHeight-region.clientHeight);
    region.scrollTop=Math.min(limit,Math.max(0,region.scrollTop+direction*step));
    return true;
  }
  function clickFocused(){
    const root=activeFocusRoot(),list=focusables(root),el=document.activeElement;
    if(list.includes(el)){
      if(el.id==="r492-quest-journal-body")return false; // read-only focus stop
      if(typeof el.click==="function"){el.click();state.menuClicks++;return true}
    }
    const first=list[0];
    if(!first)return false;
    first.focus?.({preventScroll:true});
    // A stale or absent focus within inventory first selects a safe
    // control; only a subsequent fresh confirmation can activate it.
    if(String(mode||"")==="inventory"||first.id==="r492-quest-journal-body")return false;
    first.click?.();state.menuClicks++;return true
  }

  const P1_MOVE={up:"KeyW",down:"KeyS",left:"KeyA",right:"KeyD"};
  const P2_MOVE={up:"KeyI",down:"KeyK",left:"KeyJ",right:"KeyL"};
  function processGameplayPad(slot,pad){
    const map=slot===1?P2_MOVE:P1_MOVE,x=axis(pad.axes?.[0]),y=axis(pad.axes?.[1]),b=pad.buttons||[];
    const up=y<0||pressed(b[12]),down=y>0||pressed(b[13]),left=x<0||pressed(b[14]),right=x>0||pressed(b[15]);
    setHeld(slot,map.up,up);setHeld(slot,map.down,down);setHeld(slot,map.left,left);setHeld(slot,map.right,right);
    if(slot===0){
      setHeld(slot,"Space",pressed(b[0]));
      if(edge(slot,5,pressed(b[5])))emit("ShiftLeft",true),emit("ShiftLeft",false);
      if(edge(slot,2,pressed(b[2])))emit("KeyE",true),emit("KeyE",false);
      if(edge(slot,1,pressed(b[1])))emit("KeyQ",true),emit("KeyQ",false);
      if(edge(slot,3,pressed(b[3])))emit("KeyR",true),emit("KeyR",false);
      if(edge(slot,4,pressed(b[4])))emit("KeyC",true),emit("KeyC",false);
      if(edge(slot,6,pressed(b[6])))emit("KeyB",true),emit("KeyB",false);
    }else{
      setHeld(slot,"Enter",pressed(b[0]));
      if(edge(slot,5,pressed(b[5])))emit("ControlRight",true),emit("ControlRight",false);
      if(edge(slot,2,pressed(b[2])))emit("KeyO",true),emit("KeyO",false);
    }
    if(edge(slot,8,pressed(b[8])))emit("Tab",true),emit("Tab",false);
    if(!gameplay())return;
    if(edge(slot,9,pressed(b[9])))emit("KeyP",true),emit("KeyP",false)
  }

  function processMenuPad(slot,pad,now=performance.now()){
    releaseHeld(slot);const context=inputContext(),b=pad.buttons||[],x=axis(pad.axes?.[0]),y=axis(pad.axes?.[1]);
    const navUp=y<-.55||pressed(b[12]),navDown=y>.55||pressed(b[13]),navLeft=x<-.55||pressed(b[14]),navRight=x>.55||pressed(b[15]);
    if((navUp||navDown||navLeft||navRight)&&now-state.lastNavAt>=NAV_REPEAT_MS){
      state.lastNavAt=now;
      const vertical=navUp||navDown;
      if(vertical||!r492ScrollFocusedJournal(navRight?1:-1))moveFocus(vertical?(navDown?1:-1):navRight?1:-1);
    }
    const deathActive=document.getElementById("ccg-r72-death-feedback")?.classList.contains("active")===true,primary=pressed(b[0]);
    if(deathActive){
      if(!primary)state.deathConfirmArmed[slot]=true;
      else if(state.deathConfirmArmed[slot]){state.deathConfirmArmed[slot]=false;clickFocused()}
    }else{
      state.deathConfirmArmed[slot]=false;
      if(edge(slot,0,primary))clickFocused()
    }
    if(inputContext()!==context)return;
    if(edge(slot,1,pressed(b[1])))emit("Escape",true),emit("Escape",false);
    if(inputContext()!==context)return;
    if(String(mode||"")==="paused"&&window.CCGDungeonControllerHost?.ownsGameplayContext())return;
    if(edge(slot,9,pressed(b[9]))){
      let shopOpen=false;try{shopOpen=String(mode||"")==="shop"}catch(_){}
      emit(shopOpen?"Escape":"KeyP",true);emit(shopOpen?"Escape":"KeyP",false)
    }
  }

  // Context transitions consume a neutral sample before any new action.
  // Only axes/buttons used by this adapter participate; unmapped trigger
  // axes on legacy joysticks must not prevent a neutral directional sample.
  const lastContext=[null,null],needsNeutral=[false,false];
  function inputContext(){const current=String(mode||"menu");return JSON.stringify([current,gameplay(),split(),current==="inventory"?r492InventoryFocusRoot()?.id||null:null])}
  function neutralSnapshot(pad){
    const axes=pad.axes||[],buttons=pad.buttons||[];
    return [0,1].every(i=>axes[i]===undefined||(Number.isFinite(axes[i])&&Math.abs(axes[i])<.20))&&
      [0,1,2,3,4,5,6,8,9,12,13,14,15].every(i=>!buttons[i]||(!buttons[i].pressed&&Number.isFinite(Number(buttons[i].value??0))&&Number(buttons[i].value??0)<.25))
  }
  function enterContext(slot,pad){
    const context=inputContext();
    if(lastContext[slot]!==null&&lastContext[slot]!==context){
      releaseSlot(slot);state.deathConfirmArmed[slot]=false;needsNeutral[slot]=true;
    }
    lastContext[slot]=context;
    if(!needsNeutral[slot])return true;
    if(neutralSnapshot(pad))needsNeutral[slot]=false;
    return false
  }
  function processSnapshot(index,pad,now=performance.now()){
    if(index>1)return false;
    // Installed host owns every gameplay snapshot (including fixed legacy
    // mappings). The public legacy hook remains available before installation.
    const host=window.CCGDungeonControllerHost;
    if(host&&((gameplay()&&host.ownsGameplayContext())||host.isSettingsOpen()||host.isSuspended()))return false;
    if(!pad||pad.connected===false){releaseSlot(index);return false}
    if(editable()){releaseSlot(index);return false}
    if(!enterContext(index,pad))return false;
    // R487: game-play's quest dialogue has its own neutral/edge and focus
    // owner. Keep context transitions (including the neutral handoff back
    // to gameplay/menu), but never navigate or confirm its buttons twice.
    if(String(mode||"")==="questdialogue"){releaseSlot(index);return false}
    if(gameplay()){
      if(index===1&&!split()){releaseSlot(index);return false}
      processGameplayPad(index,pad);return true
    }
    processMenuPad(index,pad,now);return true
  }
  // R301: the same assigned pause button resumes an eligible paused run.
  // Use the installed host's actual slot reservation and remap, not array
  // position. A neutral snapshot is mandatory after pausing or reconnecting.
  function r301CreatePauseResume(){
    const slots=[null,null];
    const reset=()=>slots.fill(null);
    function sample(pads,host,enabled,allowSplit){
      if(!enabled||!host?.runtime){reset();return false}
      const reserved=host.runtime.reserved(),all=Array.from(pads||[]).filter(Boolean);
      let consume=false,resume=false;
      for(let slot=0;slot<2;slot++){
        const key=reserved[slot];
        const matches=all.filter(p=>p.connected!==false&&JSON.stringify([p.index,String(p.id??""),String(p.mapping??""),p.axes?.length??0,p.buttons?.length??0])===key);
        const pad=matches.length===1&&all.filter(p=>p.index===matches[0].index).length===1?matches[0]:null;
        if(!pad||(!allowSplit&&slot===1)){slots[slot]=null;continue}
        const button=pad.mapping==="standard"?host.runtime.getProfile(slot,pad)?.pause:9;
        if(!Number.isInteger(button)||button<0||button>=pad.buttons.length){slots[slot]=null;continue}
        const signature=key+"|"+button;
        if(slots[slot]?.signature!==signature)slots[slot]={signature,armed:false};
        const state=slots[slot],down=pressed(pad.buttons[button]);
        if(down){consume=true;if(state.armed){state.armed=false;resume=true}}
        else if(Array.from(pad.buttons).every(b=>b&&!pressed(b)&&Number.isFinite(Number(b.value??0))&&Number(b.value??0)<.25)&&Array.from(pad.axes||[]).slice(0,pad.mapping==="standard"?undefined:2).every(v=>Number.isFinite(v)&&Math.abs(v)<.20))state.armed=true;
      }
      if(resume){reset();return "resume"}
      return consume?"consume":false;
    }
    return {sample,reset};
  }
  const r301PauseResume=r301CreatePauseResume();
  function tick(now){
    state.frames++;const pads=Array.from(navigator.getGamepads?.()||[]).filter(Boolean),usable=pads.filter(p=>p.connected!==false).slice(0,2);state.connected=usable.length;renderStatus(state.connected);
    const host=window.CCGDungeonControllerHost;
    if(host){
      const before=gameplay()&&host.ownsGameplayContext(),modalBefore=host.isSettingsOpen(),suspendedBefore=host.isSuspended();
      const result=host.frame(pads);
      const pauseResult=r301PauseResume.sample(pads,host,!before&&!modalBefore&&!suspendedBefore&&!host.isSettingsOpen()&&!host.isSuspended()&&host.ownsGameplayContext()&&String(mode||"")==="paused"&&!editable(),split());
      if(pauseResult==="resume"){releaseAll();state.deathConfirmArmed.fill(false);needsNeutral.fill(true);resumePausedRun()}
      // Never send a second synthetic gameplay action, including when the
      // host deliberately inhibits a frame or an action changed the mode.
      if(pauseResult||before||(gameplay()&&host.ownsGameplayContext())||result.handled||modalBefore||result.modal||host.isSettingsOpen()||suspendedBefore||host.isSuspended()){
        for(let i=0;i<2;i++){
          releaseSlot(i);
          state.deathConfirmArmed[i]=false;
          lastContext[i]=inputContext();needsNeutral[i]=true;
        }
      }else{
        const context=inputContext();
        processSnapshot(0,usable[0]||null,now);
        if(context!==inputContext()||host.isSettingsOpen()||host.isSuspended()){
          releaseAll();state.deathConfirmArmed.fill(false);needsNeutral.fill(true);
        }else processSnapshot(1,usable[1]||null,now);
      }
    }else{
      processSnapshot(0,usable[0]||null,now);processSnapshot(1,usable[1]||null,now);if(!usable[1])releaseSlot(1);
    }
    state.raf=requestAnimationFrame(tick)
  }

  function deviceChanged(event,disconnect){
    r301PauseResume.reset();
    const host=window.CCGDungeonControllerHost;
    if(host){host.deviceEvent(event.gamepad?.index);releaseAll();state.deathConfirmArmed.fill(false);needsNeutral.fill(true);return;}
    if(disconnect)releaseAll();renderStatus(Array.from(navigator.getGamepads?.()||[]).filter(Boolean).length);
  }
  addEventListener("gamepadconnected",e=>deviceChanged(e,false));
  addEventListener("gamepaddisconnected",e=>deviceChanged(e,true));
  const suspend=()=>{r301PauseResume.reset();releaseAll();needsNeutral.fill(true);window.CCGDungeonControllerHost?.suspend()};
  const resume=()=>{if(!document.hidden&&(!document.hasFocus||document.hasFocus()))window.CCGDungeonControllerHost?.resume()};
  addEventListener("blur",suspend);addEventListener("focus",resume);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)suspend();else resume()});
  addEventListener("pagehide",()=>{releaseAll();window.CCGDungeonControllerHost?.destroy();if(state.raf)cancelAnimationFrame(state.raf);state.raf=0},{once:true});
  document.body.dataset.v141R49Gamepad="true";ensureStatus();state.raf=requestAnimationFrame(tick);
  window.CCGLostSizzlerV141R49GamepadInput={DEADZONE,processSnapshot,releaseAll,moveFocus,clickFocused,get state(){return state}};
})();
