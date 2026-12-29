"use strict";

function installEarlyStableResize(){
  if(window.__CCG_LOST_SIZZLER_EARLY_RESIZE_GUARD__)return;
  window.__CCG_LOST_SIZZLER_EARLY_RESIZE_GUARD__=true;
  const coarsePointer=()=>window.matchMedia?.("(pointer: coarse)")?.matches===true;
  const deviceMemory=()=>Math.max(1,Number(navigator.deviceMemory)||4);
  const pixelBudget=()=>{
    if(coarsePointer())return deviceMemory()<=2?1400000:1900000;
    if(deviceMemory()<=2)return 2200000;
    if(deviceMemory()<=4)return 3200000;
    return 5000000;
  };
  resizeGameCanvas=function(){
    const area=document.querySelector(".canvas-wrap");
    if(!area||!canvas||!ctx)return false;
    const r=area.getBoundingClientRect();
    if(!Number.isFinite(r.width)||!Number.isFinite(r.height)||r.width<2||r.height<2)return false;
    let w=Math.max(640,Math.min(4096,Math.floor(r.width)));
    let h=Math.max(360,Math.min(2160,Math.floor(r.height)));
    const budget=pixelBudget(),pixels=w*h;
    if(pixels>budget){
      const scale=Math.sqrt(budget/pixels);
      w=Math.max(640,Math.floor(w*scale));
      h=Math.max(360,Math.floor(h*scale));
      if(w*h>budget){
        if(w>=h)w=Math.max(640,Math.floor(budget/h));
        else h=Math.max(360,Math.floor(budget/w));
      }
    }
    if(Math.abs(canvas.width-w)<2&&Math.abs(canvas.height-h)<2)return false;
    canvas.width=w;canvas.height=h;ctx.imageSmoothingEnabled=false;cameras.clear();return true;
  };
}
installEarlyStableResize();

function installChestXPSourceContract(){
  const grantXP=awardXP;
  awardXP=function(player,amount,reason=""){
    if(String(reason)==="Chest opened")return{amount:0,gross:Math.max(0,Math.round(Number(amount)||0)),debtPaid:0,discarded:0,capped:false,reason,levels:[],blocked:true};
    return grantXP(player,amount,reason);
  };
  window.CCGLostSizzlerChestXPSourceContract=Object.freeze({blockedReason:"Chest opened"});
}
installChestXPSourceContract();

function installFloorCheckpointContinuity(){
  updateSavedRunButton=function(){
    const b=$("continue-save-btn"),raw=PGR.loadCheckpoint(),floor=Number(raw?.floor||raw?.run?.floor||0),data=floor>=1?raw:null;
    if(!b)return;
    b.classList.toggle("hidden",!data);
    if(data)b.textContent=savedRunLabel(data);
  };
  captureFloorEntryCheckpoint=function(){
    if(!run||run.tutorialSandbox||Number(run.floor||0)<1){floorEntryCheckpoint=null;return null}
    floorEntryCheckpoint=PGR.makeCheckpoint(run,p1,p2,score,playMode);
    return floorEntryCheckpoint;
  };
  saveFloorCheckpoint=function(returnToMenu=false){
    if(run?.tutorialSandbox)return false;
    const data=floorEntryCheckpoint||captureFloorEntryCheckpoint();
    if(!data)return false;
    const ok=PGR.saveCheckpointData(data);
    updateSavedRunButton();
    if(ok)showToast("FLOOR CHECKPOINT SAVED",`Floor ${data.floor} entry saved. Loading it later restarts this floor from its entrance state.`,"green",7500);
    else showToast("SAVE FAILED","The floor-entry checkpoint could not be written to this browser. Your current run is still active.","red",7000);
    if(ok&&returnToMenu)setTimeout(()=>quitToMenu(),180);
    return ok;
  };
  offerFloorSave=function(restPrompt=false){
    if(!run||run.tutorialSandbox||!UI.savePanel||Number(run.floor||0)<1)return false;
    savePromptReason=restPrompt?"rest":"entry";
    UI.saveTitle.textContent=restPrompt?"FIVE DEATHS — SAVE FOR ANOTHER DAY?":`FLOOR ${run.floor} CHECKPOINT`;
    UI.saveCopy.textContent=restPrompt?"That was five deaths on this floor. Save the floor-entry checkpoint and return when you are feeling braver, or keep going now.":"Save this floor-entry checkpoint so you can leave the game and resume from the start of this floor later.";
    UI.saveNow.classList.toggle("hidden",restPrompt);
    UI.saveContinue.textContent=restPrompt?"Continue the Run":"Continue Without Saving";
    UI.saveReturn.classList.toggle("hidden",!restPrompt);
    UI.saveNote.textContent="Checkpoint saves deliberately return you to the floor entrance; they are not mid-battle quick saves.";
    mode="saveprompt";input.clear();UI.savePanel.classList.remove("hidden");return true;
  };
  resumeSavedRun=async function(){
    const saved=PGR.loadCheckpoint(),floor=Number(saved?.floor||saved?.run?.floor||0);
    if(!saved||saved.run?.tutorialSandbox||floor<1){updateSavedRunButton();return false}
    const audio=S.start(),fs=requestPlayFullscreen(),[,fullscreen]=await Promise.all([audio,fs]);
    if(!fullscreen)return false;
    run=saved.run;score=Math.max(0,Number(saved.score)||0);p1=saved.player;p2=null;playMode="solo";mode="playing";
    startWorld(PGR.floorSeed(run),false,true,true);
    floorEntryCheckpoint=saved;
    UI.menu.classList.add("hidden");setRunPresentation(true);S.startMusic();
    showToast("CHECKPOINT RESTORED",`Floor ${run.floor}: ${PGR.floorInfo(run).name}. You are back at the floor entrance with the saved loadout.`,"green",9000);
    sync();return true;
  };
  const startRun=beginRun;
  beginRun=function(options={}){
    const started=startRun(options);
    if(started!==false&&run)captureFloorEntryCheckpoint();
    return started;
  };
  window.CCGDungeonSaveRestoreContract=Object.freeze({floorOne:true,entrySnapshot:true,writeFailureSafe:true,r43AutosaveAware:true});
}
installFloorCheckpointContinuity();

function hideStaticPanels(){UI.rulebook?.classList.add("hidden");UI.support?.classList.add("hidden");UI.shop?.classList.add("hidden");UI.savePanel?.classList.add("hidden");UI.artefactChoice?.classList.add("hidden");pendingBanishmentReward=null;activeShop=null;hideItemInfo();hideNamedDossier()}
function closeInventoryForMenu(){if(UI.inventory&&!UI.inventory.classList.contains("hidden"))UI.inventory.classList.add("hidden");if(mode==="inventory")mode="playing"}
function clearAbandonedRun(){
  r418AbandonDialogue();document.getElementById?.("r492-quest-complete")?.remove();
  try{if(typeof pendingDeathConfirmation!=="undefined")pendingDeathConfirmation=null}catch(_){}
  try{window.CCGLostSizzlerV142R72MapDeathFeedback?.hideDeath?.()}catch(_){}
  world=null;host=null;p1=null;p2=null;run=null;window.__CCG_WORLD=null;score=0;won=false;floorEntryCheckpoint=null;savePromptReason="";pendingBanishmentReward=null;activeShop=null;
  for(const list of [bullets,enemyBullets,particles,rings,floaters,hazards,levelQueue,toastQueue])list.length=0;
  for(const collection of [pendingItems,questDone,remote,enemyVisuals,cameras,explored,campStates,roomVisits,playerTrails])collection.clear();
  for(const key of Object.keys(stats))stats[key]=0;enemyCD=projectileCD=sendCD=worldCD=surroundCD=specialCD=0;move1=move2=fire1=fire2=fireBuffer1=fireBuffer2=0;toastTimer=0;lowHealthCD=0;inventoryReminderMs=300000;lastAmbientMessage="";shake=0;damageFlash=0;input.clear();ctx.clearRect(0,0,canvas.width,canvas.height);ctx.fillStyle=P.black;ctx.fillRect(0,0,canvas.width,canvas.height);
  const radar=$("radar-canvas"),radarContext=radar?.getContext?.("2d");radarContext?.clearRect(0,0,radar.width,radar.height);
}
async function quitToMenu(){
  if(typeof r491Course!=="undefined"){if(r491Course&&r491CourseOwnsRun()&&r492TrainingHudMode(run,world))r491CourseRetryIndex=r491Course.index;r491Course=null}document.getElementById("r491-training-complete")?.remove();
  hideStaticPanels();closeInventoryForMenu();UI.pause.classList.add("hidden");UI.floorComplete?.classList.add("hidden");UI.levelUp?.classList.add("hidden");UI.end.classList.add("hidden");
  mode="menu";clearAbandonedRun();setRunPresentation(false);S.setStalkerNear(false);S.setNamedEnemy?.(null);S.startMusic();UI.menu.classList.remove("hidden");refreshCollection();syncFullscreenState()
}
// R357: restart only an explicit practice run, never the campaign.
function syncTrainingRestartButton(){
  const quit=$("pause-quit-btn");if(!quit)return;
  let button=$("training-restart-btn");
  const available=Boolean(r492TrainingHudMode(run,world)&&trainingChamberPlan(run.trainingChamber));
  if(!button&&available){
    button=document.createElement("button");button.id="training-restart-btn";button.type="button";button.textContent="Restart Practice";
    button.addEventListener("click",()=>{void restartTrainingChamber()});
    quit.insertAdjacentElement("beforebegin",button);
  }
  if(button){button.classList.toggle("hidden",!available);button.disabled=!available}
  const canSkip=available&&typeof r491CourseOwnsRun==="function"&&r491CourseOwnsRun();
  let skip=$("training-skip-btn");
  if(!skip&&canSkip){
    skip=document.createElement("button");skip.id="training-skip-btn";skip.type="button";skip.textContent="Skip Tutorial";
    skip.addEventListener("click",()=>{void r491SkipCourse()});
    quit.insertAdjacentElement("beforebegin",skip);
  }
  if(skip){skip.classList.toggle("hidden",!canSkip);skip.disabled=!canSkip}
  r495RefreshHazardRetryCopy();
}
// A failed no-damage lesson is already impossible to complete. Offer the
// existing same-lesson restart once, rather than leave the learner stranded.
function r495FailedHazardPractice(runState,worldState,hostState){
  const f=hostState?.trainingFixture;
  return r492TrainingHudMode(runState,worldState)&&["trap-basics","crossbow-basics","boulder-basics"].includes(runState.trainingChamber)&&f?.id===runState.trainingChamber&&f.failed&&!f.complete?f:null;
}
let r495RetryCopyActive=false;
function r495RefreshHazardRetryCopy(){
  const fixture=r495FailedHazardPractice(run,world,host);
  if(!fixture&&!r495RetryCopyActive)return;
  const panel=UI.pause?.querySelector(".panel"),heading=panel?.querySelector("h2"),copy=panel?.querySelector("p");
  if(!heading||!copy)return;
  if(fixture){
    r495RetryCopyActive=true;
    if(!heading.dataset.r495Original){heading.dataset.r495Original=heading.textContent;copy.dataset.r495Original=copy.textContent}
    const message="Damage taken. Continue or Restart Practice will reset this lesson with full health. You keep your place in the course.";
    if(heading.textContent!=="Practice failed")heading.textContent="Practice failed";
    if(copy.textContent!==message)copy.textContent=message;
  }else if(heading.dataset.r495Original){
    heading.textContent=heading.dataset.r495Original;copy.textContent=copy.dataset.r495Original;
    delete heading.dataset.r495Original;delete copy.dataset.r495Original;
    r495RetryCopyActive=false;
  }
}
function r495OfferHazardRetry(){
  const fixture=r495FailedHazardPractice(run,world,host);
  if(!fixture||fixture.r495RetryOffered||fixture.r495RetryPending||mode!=="playing")return;
  const owner=run,ownerHost=host,ownerWorld=world;
  fixture.r495RetryPending=true;
  queueMicrotask(()=>{
    fixture.r495RetryPending=false;
    if(mode!=="playing"||run!==owner||host!==ownerHost||world!==ownerWorld||r495FailedHazardPractice(run,world,host)!==fixture)return;
    if(!openPauseMenu())return;
    fixture.r495RetryOffered=true;
    syncTrainingRestartButton();
    requestAnimationFrame(()=>{if(mode==="paused"&&run===owner&&host===ownerHost)$("training-restart-btn")?.focus({preventScroll:true})});
  });
}
let trainingRestartPending=false;
async function restartTrainingChamber(){
  const previousRun=run,chamber=run?.trainingChamber,course=r491Course;
  if(trainingRestartPending||mode!=="paused"||!r492TrainingHudMode(run,world)||!trainingChamberPlan(chamber))return false;
  trainingRestartPending=true;
  try{
    const fullscreen=document.fullscreenElement?true:await requestPlayFullscreen();
    if(!fullscreen||mode!=="paused"||run!==previousRun)return false;
    await quitToMenu();
    if(mode!=="menu"||run)return false;
    const onboarding=window.CCGLostSizzlerOnboardingV120?.state;
    const accepted=onboarding?.choiceAccepted;
    if(course&&R491_TRAINING_ORDER[course.index]===chamber)r491Course=course;
    if(onboarding)onboarding.choiceAccepted=true;
    let started;
    try{started=beginRun({trainingChamber:chamber});if(started===false)r491Course=null}
    catch(error){r491Course=null;throw error}
    finally{if(onboarding)onboarding.choiceAccepted=accepted}
    if(started!==false){if(course&&r491Course===course)r491CourseRetryIndex=null;settlePauseAttackCadence("practice-restart");focusGameplayKeyboard()}
    return started;
  }finally{trainingRestartPending=false}
}
function showRulebook(){UI.support?.classList.add("hidden");UI.rulebook?.classList.remove("hidden")}
function showSupport(){UI.rulebook?.classList.add("hidden");UI.support?.classList.remove("hidden")}
function returnToGameFromPanel(){
  const returningFromInventory=mode==="inventory";
  hideItemInfo();hideNamedDossier();UI.inventory?.classList.add("hidden");
  if(["inventory","dossier"].includes(mode))mode="playing";
  input.clear();
  if(returningFromInventory&&mode==="playing"){
    settlePauseAttackCadence("inventory-close-top");
    try{focusGameplayKeyboard()}catch(_){}
  }
}
async function shareQuest(){
  const data={title:"C64 Dungeon Carnage",text:"C64 Dungeon Carnage — the browser RPG dungeon crawl from the Cheeky Commodore Gamer channel.",url:location.href};
  try{if(navigator.share){await navigator.share(data);return}if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(location.href);showToast("LINK COPIED","C64 Dungeon Carnage link copied to the clipboard.","green");return}}catch(_){}
  showToast("SHARE LINK",String(location.href||"C64 Dungeon Carnage"),"cyan")
}

function handleHeaderQuit(){
  if(mode==="menu"){location.assign("/games/ccg-games/");return}
  if(mode==="ended"){quitToMenu();return}
  if(mode==="respawning")return false;
  openPauseMenu()
}
function clearPauseAttackCadence(reason="resume"){
  fire1=0;fire2=0;fireBuffer1=0;fireBuffer2=0;projectileCD=0;
  if(window.CCGDungeonControllerHost?.ownsGameplayContext())window.CCGDungeonControllerHost.reset();
  input.delete("Space");input.delete("Enter");input.delete("KeyF");input.delete("Numpad0");
  try{if(p1)normalizeAttackState(p1);if(p2)normalizeAttackState(p2)}catch(_){}
  const resetAt=performance.now();
  window.__CCG_PAUSE_PROJECTILE_CADENCE_HELD__=true;
  window.__CCG_PAUSE_PROJECTILE_STEP_CD__=0;
  window.__CCG_PAUSE_ATTACK_RESETS__=Math.max(0,Number(window.__CCG_PAUSE_ATTACK_RESETS__)||0)+1;
  window.__CCG_PAUSE_ATTACK_LAST_RESET__={reason:String(reason),mode:String(mode),at:resetAt};
  return true
}
function settlePauseAttackCadence(reason="resume"){
  if(mode!=="playing"||!run)return false;
  return clearPauseAttackCadence(reason)
}
function installInventoryAttackResumeBoundary(){
  try{
    if(typeof toggleInventory!=="function"||toggleInventory.__ccgAttackResumeBoundary)return false;
    const baseToggleInventory=toggleInventory;
    toggleInventory=function(...args){
      const returningFromInventory=mode==="inventory"&&UI.inventory&&!UI.inventory.classList.contains("hidden");
      const result=baseToggleInventory(...args);
      if(!returningFromInventory&&mode==="inventory"&&UI.inventory&&!UI.inventory.classList.contains("hidden")){
        // TAB opens the modal from gameplay. Give keyboard users a real
        // starting point inside it, favouring an available wearable action.
        const first=[".r493-equipment-coach .r493-practice-next","#r80-wearable-strip button","#inventory-list button","#inventory-close-top","#inventory-close"]
          .map(selector=>UI.inventory.querySelector(selector))
          .find(button=>button&&!button.disabled&&button.getClientRects().length);
        try{first?.focus({preventScroll:true})}catch(_){}
      }
      if(returningFromInventory&&mode==="playing"){
        settlePauseAttackCadence("inventory-close");
        try{focusGameplayKeyboard()}catch(_){}
      }
      return result
    };
    toggleInventory.__ccgAttackResumeBoundary=true;
    toggleInventory.__ccgOriginal=baseToggleInventory;
    return true
  }catch(_){return false}
}
installInventoryAttackResumeBoundary();

async function resumePausedRun(){
  if(mode!=="paused")return false;
  // Continue, the pause key and the controller share this path. A spent
  // boulder or a failed no-damage objective cannot be resumed in place.
  if(r495FailedHazardPractice(run,world,host))return restartTrainingChamber();
  const fullscreen=document.fullscreenElement?true:await requestPlayFullscreen();
  if(!fullscreen)return false;
  clearPauseAttackCadence("handler-before-resume");
  const resumed=pause(true);
  // A new press after Continue must not be deduplicated against a pre-pause press.
  if(mode==="playing"&&typeof attackIntentTimes!=="undefined"){
    if(p1)attackIntentTimes.delete(p1);
    if(typeof p2!=="undefined"&&p2)attackIntentTimes.delete(p2);
  }
  if(mode!=="paused"){settlePauseAttackCadence("handler-after-resume");return true}
  return Boolean(resumed)
}
function capturePausedResumeAttackReset(event){
  if(window.CCGDungeonControllerHost?.isSettingsOpen())return;
  if(mode!=="paused"||!run)return;
  if(event.type==="keydown"){
    if(event.repeat||!(event.code==="KeyP"||event.code==="Escape"))return;
    clearPauseAttackCadence(`capture-${event.code}`);return;
  }
  if(event.type==="click"&&event.target instanceof Element&&event.target.closest("#resume-btn"))clearPauseAttackCadence("capture-resume-button");
}
addEventListener("keydown",capturePausedResumeAttackReset,true);
addEventListener("click",capturePausedResumeAttackReset,true);

$("solo-btn")?.addEventListener("click",()=>{void requestPlayFullscreen();startSolo()});$("tutorial-zone-btn")?.addEventListener("click",()=>{void requestPlayFullscreen()},{capture:true});$("continue-save-btn")?.addEventListener("click",resumeSavedRun);$("resume-btn")?.addEventListener("click",resumePausedRun);$("pause-quit-btn")?.addEventListener("click",quitToMenu);$("quit-btn")?.addEventListener("click",handleHeaderQuit);
$("rulebook-btn")?.addEventListener("click",showRulebook);$("rulebook-close-btn")?.addEventListener("click",()=>UI.rulebook?.classList.add("hidden"));$("support-btn")?.addEventListener("click",showSupport);$("support-close-btn")?.addEventListener("click",()=>UI.support?.classList.add("hidden"));$("share-btn")?.addEventListener("click",shareQuest);$("item-info-close")?.addEventListener("click",hideItemInfo);$("named-dossier-btn")?.addEventListener("click",showNamedDossier);
$("inventory-dossier-btn")?.addEventListener("click",showNamedDossier);$("named-dossier-close")?.addEventListener("click",hideNamedDossier);$("shop-close")?.addEventListener("click",closeShop);$("save-now-btn")?.addEventListener("click",()=>{saveFloorCheckpoint(false);closeSavePrompt()});$("save-continue-btn")?.addEventListener("click",()=>{if(savePromptReason==="rest"&&run)run.consecutiveDeaths=0;closeSavePrompt()});$("save-return-btn")?.addEventListener("click",()=>{if(run)run.consecutiveDeaths=0;saveFloorCheckpoint(true)});
$("inventory-close-top")?.addEventListener("click",returnToGameFromPanel);$("named-dossier-close-top")?.addEventListener("click",returnToGameFromPanel);
$("artefact-score-btn")?.addEventListener("click",()=>claimBanishmentArtefact("score"));$("artefact-xp-btn")?.addEventListener("click",()=>claimBanishmentArtefact("xp"));$("level-up-later")?.addEventListener("click",deferLevelChoice);$("quick-level-up")?.addEventListener("click",()=>reopenPendingLevelChoice(p1));
$("inventory-upgrades")?.addEventListener("click",()=>{
  if(mode!=="inventory"||!pendingLevelCount(p1))return;
  toggleInventory();reopenPendingLevelChoice(p1);
});
$("pause-upgrades")?.addEventListener("click",()=>{
  if(mode!=="paused"||pauseReturnMode!=="playing"||!pendingLevelCount(p1))return;
  if(closePauseMenu())reopenPendingLevelChoice(p1);
});
UI.levelUp?.addEventListener("click",event=>{if(event.target===UI.levelUp)deferLevelChoice()});
UI.sound.addEventListener("click",toggleSound);$("fullscreen-btn")?.addEventListener("click",toggleFullscreen);UI.descend?.addEventListener("click",()=>descendFloor());UI.stay?.addEventListener("click",stayOnFloor);UI.extract?.addEventListener("click",extractRun);UI.inventoryClose?.addEventListener("click",toggleInventory);
$("again-btn").addEventListener("click",quitToMenu);

function isEditableKeyboardTarget(target){
  if(!(target instanceof Element))return false;
  if(target.matches("input,textarea,select,[contenteditable='true'],[contenteditable='']"))return true;
  return Boolean(target.closest("input,textarea,select,[contenteditable='true'],[contenteditable='']"));
}

const DOUBLE_TAP_DASH_MS=280;
const directionalTapState=new WeakMap();
function directionalVectorForCode(player,code){
  const p1Map={ArrowLeft:{x:-1,y:0},KeyA:{x:-1,y:0},ArrowRight:{x:1,y:0},KeyD:{x:1,y:0},ArrowUp:{x:0,y:-1},KeyW:{x:0,y:-1},ArrowDown:{x:0,y:1},KeyS:{x:0,y:1}};
  return player===p1?p1Map[code]||null:null
}
function maybeDoubleTapDash(player,code,now=performance.now()){
  if(!player||mode!=="playing")return false;
  const dir=directionalVectorForCode(player,code);if(!dir)return false;
  const key=`${dir.x},${dir.y}`,previous=directionalTapState.get(player)||{key:"",at:0};
  const doubleTap=previous.key===key&&now-previous.at>45&&now-previous.at<=DOUBLE_TAP_DASH_MS;
  directionalTapState.set(player,{key,at:now});
  if(!doubleTap)return false;
  directionalTapState.set(player,{key:"",at:0});
  dashPlayer(player,dir);
  try{window.dispatchEvent(new CustomEvent("ccg:direction-double-tap-dash",{detail:{playerId:String(player.id||player.name||"P1"),direction:{...dir},code}}))}catch(_){}
  return true
}

// Only the visible journal's focused controls own native scrolling and
// Space activation; game input stays paused and other inventory bindings
// (including the tutorial TAB lesson and Escape) are unaffected.
function r492QuestJournalOwnsKeyboard(e,panel){
  if(!panel||panel.classList.contains("hidden"))return false;
  const section=panel.querySelector("#r492-quest-journal"),body=section?.querySelector("#r492-quest-journal-body"),button=section?.querySelector("#r492-quest-journal-toggle");
  if(!section||section.hidden||!body||!button)return false;
  if(e.target===button&&e.code==="Space")return true;
  return !body.hidden&&body.contains(e.target)&&["ArrowUp","ArrowDown","PageUp","PageDown","Home","End","Space"].includes(e.code);
}
addEventListener("keydown",e=>{
  if(window.CCGDungeonControllerHost?.isSettingsOpen())return;
  // Forms and text editors own their keyboard input. This must happen before
  // the gameplay preventDefault calls so Space remains usable in bug reports,
  // emails, player names and any future editable admin/game field.
  if(isEditableKeyboardTarget(e.target))return;
  if(mode==="inventory"&&r492QuestJournalOwnsKeyboard(e,UI.inventory))return;
  if(e.code==="Tab"&&mode==="inventory"){
    // The active Tutorial inventory lesson explicitly teaches TAB to open and
    // TAB again to close. Preserve that existing lesson without sacrificing
    // TAB/Shift+TAB access to wearable controls in the normal inventory.
    const tutorial=window.CCGLostSizzlerOnboardingV120?.state;
    if(!e.shiftKey&&tutorial?.active===true&&Number(tutorial.step)===3&&
       tutorial.inventoryOpened===true&&!tutorial.inventoryClosed){
      e.preventDefault();toggleInventory();return
    }
    // TAB/Shift+TAB navigate the actual inventory controls. Keep keyboard
    // focus inside the open modal; Escape and its close buttons still exit.
    const panel=UI.inventory;
    const controls=[...(panel?.querySelectorAll("button:not([disabled]),a[href],input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex='-1'])")||[])]
      .filter(node=>node.getClientRects().length);
    if(controls.length){
      const active=document.activeElement,first=controls[0],last=controls[controls.length-1];
      if(!panel.contains(active)||(e.shiftKey&&active===first)||(!e.shiftKey&&active===last)){
        e.preventDefault();
        try{(e.shiftKey?last:first).focus({preventScroll:true})}catch(_){}
      }
    }
    return;
  }
  if(["ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Space","Tab"].includes(e.code))e.preventDefault();
  if(mode==="shop"&&(e.code==="Backspace"||e.code==="KeyX")){e.preventDefault();closeShop();return}
  if(e.code==="Escape"){
    if(mode==="levelup"){deferLevelChoice();return}
    if(mode==="paused"){resumePausedRun();return}
    if(UI.itemInfo&&!UI.itemInfo.classList.contains("hidden")){hideItemInfo();return}
    if(UI.namedDossier&&!UI.namedDossier.classList.contains("hidden")){hideNamedDossier();return}
    if(UI.rulebook&&!UI.rulebook.classList.contains("hidden")){UI.rulebook.classList.add("hidden");return}
    if(UI.support&&!UI.support.classList.contains("hidden")){UI.support.classList.add("hidden");return}
    if(UI.shop&&!UI.shop.classList.contains("hidden")){closeShop();return}
    if(UI.savePanel&&!UI.savePanel.classList.contains("hidden")){if(savePromptReason==="rest"&&run)run.consecutiveDeaths=0;closeSavePrompt();return}
    if(mode==="inventory"){e.preventDefault();toggleInventory();return}
    if(mode==="playing"||mode==="paused"){pause();return}
  }
  if(e.code==="KeyP"&&(mode==="playing"||mode==="paused")){if(mode==="paused")resumePausedRun();else pause();return}
  if(e.code==="KeyF"){toggleFullscreen();return}
  if(e.code==="Tab"&&mode==="playing"){toggleInventory();return}
  if(mode!=="playing")return;
  const controllerHost=window.CCGDungeonControllerHost;
  const keyboard=controllerHost?.ownsGameplayContext()?controllerHost.keyboardPort:null;
  if(keyboard?.manages(e.code)){
    const result=keyboard.down(e);
    if(result.accepted&&result.fresh&&result.movement&&p1)maybeDoubleTapDash(p1,result.movementCode||e.code);
    return;
  }
  if(p1)setDir(p1,e.code);
  if(!e.repeat&&p1)maybeDoubleTapDash(p1,e.code)
  input.add(e.code);
  const p1AttackKey=e.code==="Space"||e.code==="Numpad0";
  if(p1AttackKey&&p1){
    const gamepadHeld=!e.isTrusted&&Boolean(window.CCGLostSizzlerV141R49GamepadInput?.state?.held?.[0]?.has?.(e.code));
    setAttackHeldInput(p1,Boolean(e.repeat||gamepadHeld));
    if(e.isTrusted&&!e.repeat&&!gamepadHeld)setTimeout(()=>{if(input.has(e.code)&&p1)setAttackHeldInput(p1,true)},0);
    if(!e.repeat)queueAttack(p1)
  }
  if(e.code==="ShiftLeft"&&!e.repeat)dashPlayer(p1,d1()||p1.dir);if(e.code==="KeyE"&&!e.repeat)usePotion(p1);if(e.code==="KeyQ"&&!e.repeat)useUtility(p1);if(e.code==="KeyR"&&!e.repeat)useTeleport(p1);if(e.code==="KeyC"&&!e.repeat)closeNearbyDoor(p1);if(e.code==="KeyB"&&!e.repeat)useBanishment(p1)
},{passive:false});
addEventListener("keyup",e=>{const controllerHost=window.CCGDungeonControllerHost;const released=controllerHost?.keyboardPort?.up(e);if(released&&(controllerHost.ownsGameplayContext()||controllerHost.isSettingsOpen()))return;input.delete(e.code);if((e.code==="Space"||e.code==="Numpad0")&&p1)setAttackHeldInput(p1,false)});addEventListener("blur",()=>input.clear());document.addEventListener("visibilitychange",()=>{if(document.hidden)input.clear()});
canvas.addEventListener("pointerdown",()=>{if(document.body.dataset.runActive==="true")try{canvas.tabIndex=-1;canvas.focus({preventScroll:true})}catch(_){}});
refreshCollection();
mode="menu";setRunPresentation(false);document.body.dataset.gameReady="true";requestAnimationFrame(loop);

let gameResizeFrame=0;
function scheduleGameResize(){
  if(gameResizeFrame)return;
  gameResizeFrame=requestAnimationFrame(()=>{
    gameResizeFrame=0;
    try{resizeGameCanvas()}catch(error){console.warn("[Lost Sizzler] canvas resize failed safely",error)}
  });
}
window.__CCG_LOST_SIZZLER_SCHEDULE_RESIZE__=scheduleGameResize;
addEventListener("resize",scheduleGameResize,{passive:true});
document.addEventListener("fullscreenchange",()=>{
  syncFullscreenState();scheduleGameResize();
  const live=document.body.dataset.runActive==="true"&&Boolean(run);
  const resumeButton=document.getElementById("resume-btn");
  if(live&&!document.fullscreenElement&&!["menu","ended"].includes(mode)){
    openPauseMenu();
    if(resumeButton)resumeButton.textContent="Return to Fullscreen";
    fullscreenRequiredNotice();
  }else if(document.fullscreenElement&&resumeButton)resumeButton.textContent="Continue";
});
if(window.ResizeObserver){
  const resizeTarget=document.querySelector(".canvas-wrap")||document.querySelector(".game-area");
  if(resizeTarget){
    try{window.__CCG_LOST_SIZZLER_RESIZE_OBSERVER__?.disconnect?.()}catch(_){}
    const observer=new ResizeObserver(scheduleGameResize);
    observer.observe(resizeTarget);
    window.__CCG_LOST_SIZZLER_RESIZE_OBSERVER__=observer;
  }
}
addEventListener("pagehide",()=>{
  if(gameResizeFrame)cancelAnimationFrame(gameResizeFrame);
  gameResizeFrame=0;
  try{window.__CCG_LOST_SIZZLER_RESIZE_OBSERVER__?.disconnect?.()}catch(_){}
  window.__CCG_LOST_SIZZLER_RESIZE_OBSERVER__=null;
},{once:true});
requestAnimationFrame(()=>{scheduleGameResize();syncFullscreenState()});