/* C64 Dungeon Carnage V10.42 — authoritative ordered bootstrap. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V142_BOOTSTRAP__)return;
  window.__CCG_LOST_SIZZLER_V142_BOOTSTRAP__=true;

  const BUILD="V10.42 r345";
  const CACHE="20261216r345";
  const prerequisites=[
    ["v10-41-r30-owner-seal.js","CCGLostSizzlerV141R30OwnerSeal"],
    ["v10-41-mode-runtime.js","CCGLostSizzlerModeRuntime"],
    ["v10-41-solo-stability-diagnostics.js","CCGLostSizzlerSoloDiagnostics"],
    ["v10-41-post-playtest-stability.js","CCGLostSizzlerV141PostPlaytestStability"],
    ["v10-41-r56-playtest-completion.js","CCGLostSizzlerV141R56PlaytestCompletion"],
    ["v10-41-r59-live-regression-fixes.js","CCGLostSizzlerV141R59LiveRegressionFixes"],
    ["v10-41-r31-solo-dungeon-regressions.js","CCGLostSizzlerV141R31SoloDungeon"],
    ["v10-41-horde-frame-performance.js","CCGLostSizzlerV141HordeFramePerformance"],
    ["v10-41-r60-horde-owner-composition.js","CCGLostSizzlerV141R60HordeOwnerComposition"],
    ["v10-16-voice-director.js","CCGLostSizzlerVoice"],
    ["v10-17-voice-expansion.js","CCGLostSizzlerVoiceExpansion"],
    ["v10-41-stage8-npc-dialogue.js","CCGLostSizzlerStage8NpcDialogue"],
    ["v10-41-stage13-encounter-completion.js","CCGLostSizzlerStage13EncounterCompletion"]
  ];
  const modules=[
    ["v10-42-procedural-overhaul.js","CCGLostSizzlerV142ProceduralOverhaul"],
    ["v10-42-r23-rpg-build-focus.js","CCGLostSizzlerV142R23RpgBuildFocus"],
    ["v10-42-r23-rpg-build-expansion.js","CCGLostSizzlerV142R23RpgBuildExpansion"],
    ["v10-42-five-depth-campaign.js","CCGLostSizzlerV142FiveDepthCampaign"],
    ["v10-42-elemental-portal-foundation.js","CCGLostSizzlerV142ElementalPortalFoundation"],
    ["v10-42-floor-balance.js","CCGLostSizzlerV142FloorBalance"],
    ["v10-42-r6-biome-environment-director.js","CCGLostSizzlerV142R6BiomeEnvironmentDirector"],
    ["v10-42-r7-room-objective-director.js","CCGLostSizzlerV142R7RoomObjectiveDirector"],
    ["v10-42-r24-biome-room-grammar.js","CCGLostSizzlerV142R24BiomeRoomGrammar"],
    ["v10-42-r8-breakable-interaction-director.js","CCGLostSizzlerV142R8BreakableInteractionDirector"],
    ["v10-42-r9-breakable-presentation-director.js","CCGLostSizzlerV142R9BreakablePresentationDirector"],
    ["v10-42-r10-breakable-objective-runtime.js","CCGLostSizzlerV142R10BreakableObjectiveRuntime"],
    ["v10-42-r12-dynamic-encounter-director.js","CCGLostSizzlerV142R12DynamicEncounterDirector"],
    ["v10-42-r13-encounter-progression-runtime.js","CCGLostSizzlerV142R13EncounterProgressionRuntime"],
    ["v10-42-r14-combat-encounter-bridge.js","CCGLostSizzlerV142R14CombatEncounterBridge"],
    ["v10-42-stage6-zone-gameplay.js","CCGLostSizzlerV142Stage6ZoneGameplay"],
    ["v10-42-r15-npc-expansion.js","CCGLostSizzlerV142R15NpcExpansion"],
    ["v10-42-stage7-npc-merchant.js","CCGLostSizzlerV142Stage7NpcMerchant"],
    ["v10-42-r115-floor-trials.js","CCGLostSizzlerV142R115FloorTrials"],
    ["v10-42-r16-environment-presentation.js","CCGLostSizzlerV142R16EnvironmentPresentation"],
    ["v10-42-r46-final-visual-polish.js","CCGLostSizzlerV142R46FinalVisualPolish"],
    ["v10-42-r48-elemental-portal-presentation.js","CCGLostSizzlerV142R48ElementalPortalPresentation"],
    ["v10-42-tutorial-campaign.js","CCGLostSizzlerV142TutorialCampaign"],
    ["v10-42-demo-paywall.js","CCGLostSizzlerV142DemoPaywall"],
    ["v10-42-zero-server-release.js","CCGLostSizzlerV142ZeroServerRelease"],
    ["v10-42-r2-controller-owner-seal.js","CCGLostSizzlerV142R2ControllerOwnerSeal"],
    ["v10-42-warden-purpose-overhaul.js","CCGLostSizzlerV142WardenPurposeOverhaul"],
    ["v10-42-warden-domain-progression.js","CCGLostSizzlerV142WardenDomainProgression"],
    ["v10-42-warden-cleansing-effects.js","CCGLostSizzlerV142WardenCleansingEffects"],
    ["v10-42-warden-charge-routes.js","CCGLostSizzlerV142WardenChargeRoutes"],
    ["v10-42-warden-hunt-guidance.js","CCGLostSizzlerV142WardenHuntGuidance"],
    ["v10-42-warden-navigation-cues.js","CCGLostSizzlerV142WardenNavigationCues"],
    ["v10-42-warden-interface-consistency.js","CCGLostSizzlerV142WardenInterfaceConsistency"],
    ["v10-42-r95-mobile-controls.js","CCGLostSizzlerV142R95MobileControls"],
    ["v10-42-r19-mobile-trap-layout-stability.js","CCGLostSizzlerV142R19MobileLayoutCompatibility"],
    ["v10-42-r21-owner-and-attack-seal.js","CCGLostSizzlerV142R21OwnerAndAttackSeal"],
    ["v10-42-r20-live-regression-stability.js","CCGLostSizzlerV142R20LiveRegressionStability"],
    ["v10-42-r22-stall-elapsed-handoff.js","CCGLostSizzlerV142R22StallElapsedHandoff"],
    ["v10-42-artefact-shop-stability.js","CCGLostSizzlerV142ArtefactShopStability"],
    ["v10-42-projectile-lifecycle.js","CCGLostSizzlerV142ProjectileLifecycle"],
    ["v10-42-rpg-terminology.js","CCGLostSizzlerV142RpgTerminology"],
    ["v10-42-owned-firearm-clarity.js","CCGLostSizzlerV142OwnedFirearmClarity"],
    ["v10-42-r47-firearm-evolution.js","CCGLostSizzlerV142R47FirearmEvolution"],
    ["v10-42-r48-shop-firearm-upgrade.js","CCGLostSizzlerV142R48ShopFirearmUpgrade"],
    ["v10-42-r1-stability.js","CCGLostSizzlerV142R1Stability"],
    ["v10-42-r18-solo-playtest-stability.js","CCGLostSizzlerV142R18SoloPlaytestStability"],
    ["v10-42-r55-shop-feedback.js","CCGLostSizzlerV142R55ShopFeedback"],
    ["v10-42-r71-equipment-inventory.js","CCGLostSizzlerV142R71EquipmentInventory"],
    ["v10-42-r80-wearable-equipment.js","CCGLostSizzlerV142R80WearableEquipment"],
    ["v10-42-r82-rpg-death-rollback.js","CCGLostSizzlerV142R82RpgDeathRollback"],
    ["v10-42-r83-death-cache-progression.js","CCGLostSizzlerV142R83DeathCacheProgression"],
    ["v10-42-r72-map-death-feedback.js","CCGLostSizzlerV142R72MapDeathFeedback"],
    ["v10-42-r94-enemy-identity.js","CCGLostSizzlerV142R94EnemyIdentity"],
    ["v10-42-bug-reporter.js","CCGLostSizzlerBugReporter"],
    ["v10-42-r220-controller-install.js","CCGDungeonControllerHost"],
    ["v10-41-r49-gamepad-input-polish.js","CCGLostSizzlerV141R49GamepadInput"]
  ];
  const state={build:BUILD,cache:CACHE,ready:false,failed:false,loaded:[],totalModules:modules.length,currentModule:"",currentIndex:0,pendingStartId:"",pendingStartRetries:0,identityRestamps:0,identityTimers:[],controllerSealReady:false,controllerSealAttempts:0,r1ChestOwner:null,r1ChestOwnerRestores:0};
  window.CCGLostSizzlerV142Bootstrap=state;

  function setReleaseReady(value){
    if(document.body)document.body.dataset.releaseReady=value?"true":"false";
  }
  setReleaseReady(false);

  let releaseReadyObserver=null;
  function enforceReleaseReadyOwnership(){
    if(state.ready)return;
    if(document.body?.dataset?.releaseReady==="true")setReleaseReady(false);
  }
  function startReleaseReadyGuard(){
    if(releaseReadyObserver||typeof MutationObserver!=="function")return;
    releaseReadyObserver=new MutationObserver(enforceReleaseReadyOwnership);
    releaseReadyObserver.observe(document.documentElement,{subtree:true,attributes:true,attributeFilter:["data-release-ready"]});
    enforceReleaseReadyOwnership();
  }
  function stopReleaseReadyGuard(){
    releaseReadyObserver?.disconnect();
    releaseReadyObserver=null;
  }
  startReleaseReadyGuard();

  function versionCheckOutdated(){
    return window.CCGLostSizzlerVersion?.state?.outdated===true;
  }

  function stampBuild(){
    const buildMeta=document.querySelector('meta[name="ccg-lost-sizzler-build"]'),cacheMeta=document.querySelector('meta[name="ccg-lost-sizzler-cache"]');
    if(buildMeta&&buildMeta.content!==BUILD)buildMeta.content=BUILD;
    if(cacheMeta&&cacheMeta.content!==CACHE)cacheMeta.content=CACHE;
    if(!versionCheckOutdated()){
      const subtitle=document.querySelector(".v102-brand p"),expectedSubtitle="C64 DUNGEON CARNAGE — V10.42";
      if(subtitle&&subtitle.textContent!==expectedSubtitle)subtitle.textContent=expectedSubtitle;
      const badge=document.querySelector(".build-badge"),expectedBadge=`BUILD ${BUILD.toUpperCase()}`,updateOwned=String(badge?.textContent||"").trim().toUpperCase()==="UPDATE AVAILABLE";
      if(badge&&!updateOwned&&badge.textContent!==expectedBadge)badge.textContent=expectedBadge;
    }
    if(document.body){document.body.dataset.v142Build=BUILD;document.body.dataset.v142BootstrapReady=state.ready?"true":state.failed?"failed":"false"}
    state.identityRestamps+=1;
  }

  function scheduleIdentityRestamps(){
    for(const delay of [0,32,120,360,900,1800]){
      const timer=setTimeout(()=>{
        const index=state.identityTimers.indexOf(timer);if(index>=0)state.identityTimers.splice(index,1);
        stampBuild();
      },delay);
      state.identityTimers.push(timer);
    }
  }

  function clearIdentityRestamps(){
    for(const timer of state.identityTimers.splice(0))clearTimeout(timer);
  }

  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",()=>{setReleaseReady(false);enforceReleaseReadyOwnership();stampBuild();scheduleIdentityRestamps()},{once:true});
  else{stampBuild();scheduleIdentityRestamps()}
  addEventListener("load",scheduleIdentityRestamps,{once:true});
  addEventListener("pagehide",()=>{clearIdentityRestamps();stopReleaseReadyGuard()},{once:true});

  function clearPendingBusy(){
    if(!state.pendingStartId)return;
    document.getElementById(state.pendingStartId)?.removeAttribute("aria-busy");
  }

  function blockedStart(event){
    const target=event.target instanceof Element?event.target.closest("#solo-btn,#continue-save-btn,#tutorial-zone-btn,#training-combat-btn,#training-equipment-btn,#training-merchant-btn,#training-traps-btn,#training-rescue-btn,#training-death-stalker-btn,#training-count-loadula-btn,#training-alchemy-btn,#training-memory-btn,#training-torch-btn,#training-bridge-btn,#training-crossbow-btn,#training-boulder-btn,#training-wind-btn,#training-quest-btn,#training-secret-btn,#training-recovery-btn,#training-guardian-btn,#training-sanctuary-btn,#training-exit-btn,#training-sigil-btn"):null;
    if(!target||state.failed)return;
    const paywall=window.CCGLostSizzlerV142DemoPaywall;
    if(paywall?.demoMode&&document.body?.dataset?.fullGameEntitled!=="true"&&target.id!=="tutorial-zone-btn"&&target.id!=="training-combat-btn"&&target.id!=="training-equipment-btn"&&target.id!=="training-merchant-btn"&&target.id!=="training-traps-btn"&&target.id!=="training-rescue-btn"&&target.id!=="training-death-stalker-btn"&&target.id!=="training-count-loadula-btn"&&target.id!=="training-alchemy-btn"&&target.id!=="training-memory-btn"&&target.id!=="training-torch-btn"&&target.id!=="training-bridge-btn"&&target.id!=="training-crossbow-btn"&&target.id!=="training-boulder-btn"&&target.id!=="training-wind-btn"&&target.id!=="training-quest-btn"&&target.id!=="training-secret-btn"&&target.id!=="training-recovery-btn"&&target.id!=="training-guardian-btn"&&target.id!=="training-sanctuary-btn"&&target.id!=="training-exit-btn"&&target.id!=="training-sigil-btn"){
      event.preventDefault();event.stopImmediatePropagation();
      paywall.showPaywall?.({reason:"full-game"});
      return;
    }

    /* Keep V10.42 on the capture boundary after readiness for Game/Tutorial.
     * A click can be scheduled while ready=false but dispatch after ready=true.
     * Letting that transition click fall through to the legacy core handler
     * bypasses the onboarding choiceAccepted handoff and silently returns to
     * the menu. Other supported buttons retain their established ready-state
     * handlers. */
    if(target.id==="training-combat-btn"||target.id==="training-equipment-btn"||target.id==="training-merchant-btn"||target.id==="training-traps-btn"||target.id==="training-rescue-btn"||target.id==="training-death-stalker-btn"||target.id==="training-count-loadula-btn"||target.id==="training-alchemy-btn"||target.id==="training-memory-btn"||target.id==="training-torch-btn"||target.id==="training-bridge-btn"||target.id==="training-crossbow-btn"||target.id==="training-boulder-btn"||target.id==="training-wind-btn"||target.id==="training-quest-btn"||target.id==="training-secret-btn"||target.id==="training-recovery-btn"||target.id==="training-guardian-btn"||target.id==="training-sanctuary-btn"||target.id==="training-exit-btn"||target.id==="training-sigil-btn"){
      event.preventDefault();event.stopImmediatePropagation();
      if(!state.ready||target.disabled||target.getAttribute("aria-busy")==="true"||typeof startTrainingChamber!=="function")return;
      target.setAttribute("aria-busy","true");
      Promise.resolve(target.id==="training-combat-btn"?startTrainingChamber("combat-basics"):target.id==="training-equipment-btn"?startTrainingChamber("equipment-basics"):target.id==="training-merchant-btn"?startTrainingChamber("merchant-basics"):target.id==="training-traps-btn"?startTrainingChamber("trap-basics"):target.id==="training-rescue-btn"?startTrainingChamber("rescue-basics"):target.id==="training-death-stalker-btn"?startTrainingChamber("death-stalker"):target.id==="training-count-loadula-btn"?startTrainingChamber("count-loadula"):target.id==="training-alchemy-btn"?startTrainingChamber("alchemy-basics"):target.id==="training-memory-btn"?startTrainingChamber("memory-basics"):target.id==="training-torch-btn"?startTrainingChamber("torch-basics"):target.id==="training-bridge-btn"?startTrainingChamber("bridge-basics"):target.id==="training-crossbow-btn"?startTrainingChamber("crossbow-basics"):target.id==="training-boulder-btn"?startTrainingChamber("boulder-basics"):target.id==="training-wind-btn"?startTrainingChamber("wind-basics"):target.id==="training-quest-btn"?startTrainingChamber("quest-basics"):target.id==="training-secret-btn"?startTrainingChamber("secret-basics"):target.id==="training-recovery-btn"?startTrainingChamber("recovery-basics"):target.id==="training-guardian-btn"?startTrainingChamber("guardian-basics"):target.id==="training-sanctuary-btn"?startTrainingChamber("sanctuary-basics"):target.id==="training-exit-btn"?startTrainingChamber("exit-basics"):startTrainingChamber("sigil-basics")).catch(error=>console.error("[Dungeon Carnage] training launch failed",error)).finally(()=>target.removeAttribute("aria-busy"));
      return;
    }
    if(state.ready){
      if(target.id!=="solo-btn"&&target.id!=="tutorial-zone-btn")return;
      event.preventDefault();event.stopImmediatePropagation();
      clearPendingBusy();
      state.pendingStartId="";
      target.setAttribute("aria-busy","true");

      /* Audio and fullscreen must begin inside this trusted click task.
       * Deferring the launch through a synthetic click or timer strips browser
       * media activation and can leave the authored soundtrack permanently silent. */
      const guidance=window.CCGLostSizzlerTutorialGuidanceV123;
      if(typeof guidance?.launchSolo!=="function"){
        target.removeAttribute("aria-busy");
        const note=document.getElementById("menu-note");if(note)note.textContent="V10.42 start ownership is unavailable. Refresh the page before starting a run.";
        return;
      }
      let launched;
      try{launched=guidance.launchSolo(target.id==="tutorial-zone-btn")}
      catch(error){
        target.removeAttribute("aria-busy");
        throw error;
      }
      Promise.resolve(launched).finally(()=>target.removeAttribute("aria-busy"));
      return;
    }

    event.preventDefault();event.stopImmediatePropagation();
    clearPendingBusy();
    state.pendingStartId=target.id;
    target.setAttribute("aria-busy","true");
    const note=document.getElementById("menu-note");if(note)note.textContent="V10.42 systems are finishing their ordered startup. When READY appears, click your selected adventure again so fullscreen and authored music start from a trusted input.";
  }
  window.addEventListener("click",blockedStart,true);

  function prerequisiteReady(marker){
    const value=marker&&window[marker];
    if(!value)return false;
    if(marker==="CCGLostSizzlerModeRuntime"){
      return typeof value.detect==="function"&&typeof value.sync==="function"&&typeof value.snapshot==="function"&&Boolean(value.state)
    }
    if(marker==="CCGLostSizzlerVoice"){
      return typeof value.say==="function"&&typeof value.sayDialogue==="function"&&Boolean(value.state)&&Boolean(value.lines)
    }
    return true
  }
  function alreadyLoaded(marker){return prerequisiteReady(marker)}
  function resetBrokenPrerequisite(file,marker,existing){
    try{existing?.remove?.()}catch(_){}
    try{delete window[marker]}catch(_){try{window[marker]=undefined}catch(__){}}
    if(marker==="CCGLostSizzlerModeRuntime"){
      try{delete window.__CCG_LOST_SIZZLER_V141_MODE_RUNTIME__}catch(_){try{window.__CCG_LOST_SIZZLER_V141_MODE_RUNTIME__=false}catch(__){}}
    }
    if(marker==="CCGLostSizzlerVoice"){
      try{delete window.__CCG_LOST_SIZZLER_VOICE_DIRECTOR_V116__}catch(_){try{window.__CCG_LOST_SIZZLER_VOICE_DIRECTOR_V116__=false}catch(__){}}
      try{delete window.CCGLostSizzlerVoiceExpansion}catch(_){try{window.CCGLostSizzlerVoiceExpansion=undefined}catch(__){}}
      try{delete window.__CCG_LOST_SIZZLER_VOICE_EXPANSION_V117__}catch(_){try{window.__CCG_LOST_SIZZLER_VOICE_EXPANSION_V117__=false}catch(__){}}
    }
  }
  function loadPrerequisite(file,marker){
    if(prerequisiteReady(marker))return Promise.resolve();
    return new Promise((resolve,reject)=>{
      let existing=[...document.scripts].find(script=>String(script.src||"").includes(`/js/${file}`));
      if(existing&&!prerequisiteReady(marker)){resetBrokenPrerequisite(file,marker,existing);existing=null}
      const verify=()=>{
        if(prerequisiteReady(marker)){resolve();return}
        reject(new Error(`Supported runtime prerequisite did not initialise completely: ${file}`));
      };
      const script=document.createElement("script");
      script.async=false;
      script.src=`js/${file}?v=${CACHE}`;
      script.dataset.ccgV142Prerequisite="true";
      script.onload=verify;
      script.onerror=()=>reject(new Error(`Failed to load supported runtime prerequisite: ${file}`));
      document.head.appendChild(script);
    })
  }
  function announceModuleProgress(file,status){
    state.currentModule=String(file||"");
    state.currentIndex=Math.min(state.totalModules,status==="loaded"?state.loaded.length:Math.max(state.loaded.length+1,1));
    try{window.dispatchEvent(new CustomEvent("ccg:v142-module-progress",{detail:{file:state.currentModule,status,loaded:state.loaded.length,total:state.totalModules,index:state.currentIndex}}))}catch(_){}
  }
  function loadOne(file,marker){
    announceModuleProgress(file,"loading");
    if(alreadyLoaded(marker)){state.loaded.push(file);announceModuleProgress(file,"loaded");return Promise.resolve()}
    return new Promise((resolve,reject)=>{
      const existing=[...document.scripts].find(script=>String(script.src||"").includes(`/js/${file}`));
      if(existing){
        if(alreadyLoaded(marker)){state.loaded.push(file);announceModuleProgress(file,"loaded");resolve();return}
        existing.addEventListener("load",()=>{state.loaded.push(file);announceModuleProgress(file,"loaded");resolve()},{once:true});
        existing.addEventListener("error",()=>{announceModuleProgress(file,"error");reject(new Error(`Failed to load ${file}`))},{once:true});
        return;
      }
      const script=document.createElement("script");script.async=false;script.src=`js/${file}?v=${CACHE}`;script.dataset.ccgV142Ordered="true";
      script.onload=()=>{state.loaded.push(file);announceModuleProgress(file,"loaded");resolve()};script.onerror=()=>{announceModuleProgress(file,"error");reject(new Error(`Failed to load ${file}`))};document.head.appendChild(script);
    })
  }

  function observeControllerSeal(){
    const seal=window.CCGLostSizzlerV142R2ControllerOwnerSeal;
    if(!seal||typeof seal.install!=="function")return false;
    state.controllerSealAttempts+=1;
    try{seal.install()}catch(_){}
    try{state.controllerSealReady=Boolean(seal.gateActive?.()&&window.update===seal.authoritativeBoundary?.())}catch(_){state.controllerSealReady=false}
    return state.controllerSealReady;
  }

  function promoteStage8MerchantOwner(){
    const top=window.openShop;
    if(typeof top!=="function")return false;
    if(top.__ccgStage8MerchantDialogue===true)return true;
    const seen=new Set();let owner=top;
    while(typeof owner==="function"&&!seen.has(owner)){
      if(owner.__ccgStage8MerchantDialogue===true){
        try{delete owner.__ccgStage8MerchantDialogue}catch(_){try{owner.__ccgStage8MerchantDialogue=false}catch(__){}}
        try{top.__ccgStage8MerchantDialogue=true;return true}catch(_){return false}
      }
      seen.add(owner);owner=owner.__ccgOriginal;
    }
    try{return Boolean(window.CCGLostSizzlerStage8NpcDialogue?.installMerchantDialogue?.())}catch(_){return false}
  }

  function chainHasR1ChestOwner(owner){
    const seen=new Set();let current=owner;
    while(typeof current==="function"&&!seen.has(current)){
      if(current.__ccgV142R1===true)return true;
      seen.add(current);current=typeof current.__ccgOriginal==="function"?current.__ccgOriginal:null;
    }
    return false;
  }

  function captureR1ChestOwner(){
    const owner=window.openChest;
    if(typeof owner==="function"&&owner.__ccgV142R1===true){
      state.r1ChestOwner=owner;
      return true;
    }
    return false;
  }

  function promoteR1ChestOwner(){
    const current=window.openChest,captured=state.r1ChestOwner;
    if(typeof current!=="function"||typeof captured!=="function")return false;
    if(chainHasR1ChestOwner(current))return true;
    if(current!==captured.__ccgOriginal)return false;
    window.openChest=captured;
    state.r1ChestOwnerRestores+=1;
    return true;
  }

  async function boot(){
    setReleaseReady(false);stampBuild();
    try{
      for(const [file,marker] of prerequisites)await loadPrerequisite(file,marker);
      for(const [file,marker] of modules){
        await loadOne(file,marker);
        if(file==="v10-42-r1-stability.js")captureR1ChestOwner();
      }
      promoteR1ChestOwner();
      promoteStage8MerchantOwner();
      const modeRuntime=window.CCGLostSizzlerModeRuntime;
      if(!prerequisiteReady("CCGLostSizzlerModeRuntime"))throw new Error("Authoritative dungeon mode runtime is incomplete");
      try{modeRuntime.sync("V10.42 ordered bootstrap finalisation")}catch(error){throw new Error(`Authoritative dungeon mode runtime could not synchronise: ${String(error?.message||error)}`)}
      observeControllerSeal();
      const controllerHost=window.CCGDungeonControllerHost,controllerPoller=window.CCGLostSizzlerV141R49GamepadInput;
      if(typeof controllerHost?.frame!=="function"||typeof controllerHost.isSuspended!=="function"||typeof controllerPoller?.processSnapshot!=="function"||controllerPoller.state?.r220SharedHost!==true||!(controllerPoller.state?.raf>0))throw new Error("R220 controller input owner did not initialise");
      /* R93: current blocking CSS owns the menu; do not replay legacy R55 presentation. */
      state.ready=true;state.currentModule="";state.currentIndex=state.totalModules;announceModuleProgress("","ready");stopReleaseReadyGuard();setReleaseReady(true);stampBuild();scheduleIdentityRestamps();document.body.dataset.v142BootstrapReady="true";
      const pendingId=state.pendingStartId;
      clearPendingBusy();
      state.pendingStartId="";
      const note=document.getElementById("menu-note");
      if(pendingId){
        const pendingButton=document.getElementById(pendingId);
        try{pendingButton?.focus?.({preventScroll:true})}catch(_){try{pendingButton?.focus?.()}catch(__){}}
        const label=pendingId==="tutorial-zone-btn"?"Tutorial":pendingId==="continue-save-btn"?"Resume Saved Run":"Start Game";
        if(note)note.textContent=`V10.42 READY — click ${label} again to begin. This fresh click is required so fullscreen and authored music start with browser permission.`;
      }else if(note)note.textContent="V10.42 READY — fifteen dungeon floors are loaded in verified order. Start the main game or use the Tutorial; account features remain optional and the core game runs locally.";
      window.dispatchEvent(new CustomEvent("ccg:v142-ready",{detail:{build:BUILD,cache:CACHE,loaded:[...state.loaded]}}));
    }catch(error){
      state.failed=true;state.error=String(error?.message||error);setReleaseReady(false);stampBuild();scheduleIdentityRestamps();document.body.dataset.v142BootstrapReady="failed";
      clearPendingBusy();state.pendingStartId="";
      const note=document.getElementById("menu-note");if(note)note.textContent=`V10.42 startup failed safely: ${state.error}. Refresh before starting a run.`;
      console.error("[C64 Dungeon Carnage V10.42] ordered bootstrap failed",error);
    }
  }

  boot();
})();
