/* The Lost Sizzler V10.23 — permanent tutorial entry, centred acknowledgement cards and reliable async launch. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_TUTORIAL_GUIDANCE_V123__)return;
  window.__CCG_LOST_SIZZLER_TUTORIAL_GUIDANCE_V123__=true;

  const INPUT_STEPS=new Map([[0,"move"],[1,"fire"],[2,"dash"],[3,"inventory"]]);
  const INFO_HIGHLIGHTS=new Map([
    [4,[[".mission","1 · CURRENT OBJECTIVE"],[".radar-card","2 · TACTICAL RADAR"],["#pickup-toast","3 · CONTEXTUAL HINTS"]]],
    [5,[[".health-stat","1 · HEALTH"],[".armour-stat","2 · ARMOUR"],[".potion-card","3 · POTION · E"],[".torch-card","4 · TORCH · Q"],[".hub-inventory","5 · QUICK ITEMS"]]],
    [6,[[".keys-card","1 · KEYRING"],[".canvas-wrap","2 · DOORS & CHESTS"],["#pickup-toast","3 · INTERACTION REPORTS"]]],
    [7,[[".canvas-wrap","1 · LIVE ENEMIES"],[".dossier-card","2 · NAMED ENEMY DOSSIER"],["#banish-alert","3 · STALKER BANISH PROMPT"]]],
    [8,[[".canvas-wrap","1 · EVENTS & HAZARDS"],[".radar-card","2 · DISCOVERED SHOPS"],["#hud-score","3 · SCORE"],["#pickup-toast","4 · EVENT REPORTS"]]]
  ]);
  const INFO_SHOWCASES=new Map([
    [4,{title:"READ THE MAP, NOT A SPOILER SHEET",copy:"The objective tells you what matters now. The radar/map is intentionally discovery-based: explored routes, known services and current objective markers become useful as you find them rather than revealing the dungeon in advance.",items:[["◎","OBJECTIVE","What the current floor actually needs"],["⌖","MAP","Explored geometry and discovered markers"],["+","SANCTUARY","Green cross only after discovery"],["!","HINTS","Contextual help when progress genuinely stalls"]]}],
    [5,{title:"SURVIVE, THEN RECOVER",copy:"Armour is spent before health. A normal death pauses on YOU DIED until you confirm it; the intended XP/items can remain in one recoverable death cache, and another death can replace the old cache.",items:[["+","HEALTH","Damage remaining before defeat"],["◇","ARMOUR","Absorbs incoming damage first"],["E","POTION","Restore health from inventory"],["Q","TORCH","Increase dungeon visibility"],["☠","DEATH CACHE","Recover lost XP/items before another death"]]}],
    [6,{title:"READ SOLIDITY, LOOT & UPGRADES",copy:"Bronze keys open optional locks. Chests carry loot; weapon caches evolve the same firearm. Visible solid scenery should block you until destroyed, while background dressing should not pretend to be interactive.",items:[["BK","BRONZE KEY","Optional door or locked chest"],["▣","CHEST","Loot and equipment"],["UP","WEAPON CACHE","Evolves the current Field Pulse"],["▥","SOLID SCENERY","Smashable obstacles block movement"]]}],
    [7,{title:"READ THE THREAT, NOT JUST THE HEALTH BAR",copy:"Use a Ward-Break Charge to remove a sealed Warden’s immunity, then finish the fight with weapons.",items:[["♟","ENEMY","Standard floor threat"],["★","NAMED THREAT","Stronger identity and reward"],["W","WARDEN","Protected domain threat"],["S","DEATH STALKER","Break its ward, then fight"]]}],
    [8,{title:"USE SERVICES WHEN YOU FIND THEM",copy:"Shops, Sanctuary, gambling, relic choices and rare events are introduced by discovery rather than dumped on you at the start. Sanctuary is challenge-free and can receive rescued Lost Adventurers; shops provide supplies and upgrades.",items:[["$","SHOP","Supplies, upgrades and useful services"],["+","SANCTUARY","Challenge-free refuge after discovery"],["R","RELIC / GEAR","Build-changing rewards"],["?","SPECIAL EVENT","Learn it when the dungeon presents it"]]}]
  ]);
  let lastStep=-1;
  let acknowledgedStep=-1;
  let soloBound=false;
  let tutorialLaunchPending=false;
  let queuedLaunch=null;
  let informationTourStep=-1;
  let highlightedControlSignature="";
  let highlightedInfoStep=-1;

  function ensureStyle(){
    if(document.getElementById("ccg-tutorial-guidance-style"))return;
    const style=document.createElement("style");
    style.id="ccg-tutorial-guidance-style";
    style.textContent=`
      @keyframes ccgTutorialControlFlash{
        0%,100%{box-shadow:0 0 0 2px rgba(114,255,155,.55),0 0 14px rgba(114,255,155,.28);filter:brightness(1.08)}
        50%{box-shadow:0 0 0 4px rgba(255,216,90,.95),0 0 30px rgba(255,216,90,.72);filter:brightness(1.45)}
      }
      body[data-tutorial-active="true"] #ccg-tutorial-rail{display:none!important}
      body[data-tutorial-active="true"] .ccg-tutorial-control-highlight{
        position:relative!important;z-index:80!important;border-color:#ffd85a!important;
        outline:2px solid rgba(114,255,155,.88)!important;outline-offset:2px!important;
        animation:ccgTutorialControlFlash .82s ease-in-out infinite!important;
      }
      @keyframes ccgTutorialInfoGlow{0%,100%{outline-color:#6cecff;filter:brightness(1.08)}50%{outline-color:#ffd85a;filter:brightness(1.28)}}
      body[data-tutorial-active="true"] .ccg-tutorial-info-highlight{position:relative!important;z-index:10130!important;outline:3px solid #6cecff!important;outline-offset:3px!important;box-shadow:0 0 0 6px rgba(3,2,8,.88),0 0 34px rgba(108,236,255,.68)!important;animation:ccgTutorialInfoGlow 1.25s ease-in-out infinite!important}
      body[data-tutorial-active="true"] .ccg-tutorial-info-highlight:after{content:attr(data-tutorial-callout);position:absolute;z-index:2;right:6px;top:6px;padding:5px 8px;border:1px solid #ffd85a;border-radius:6px;background:#160d21;color:#fff3b0;font:900 .68rem/1.1 monospace;letter-spacing:.06em;box-shadow:0 4px 16px rgba(0,0,0,.55);pointer-events:none}
      body[data-tutorial-active="true"] .canvas-wrap.ccg-tutorial-canvas-highlight{position:relative!important;outline:3px solid #6cecff!important;outline-offset:-3px!important;box-shadow:inset 0 0 0 3px rgba(108,236,255,.16),inset 0 0 26px rgba(108,236,255,.12)!important;filter:none!important;animation:none!important}
      body[data-tutorial-active="true"] .ccg-tutorial-canvas-callout{position:absolute;z-index:7;left:8px;top:8px;padding:5px 8px;border:1px solid #ffd85a;border-radius:6px;background:#160d21;color:#fff3b0;font:900 .68rem/1.1 monospace;letter-spacing:.06em;box-shadow:0 4px 16px rgba(0,0,0,.55);pointer-events:none}
      #ccg-tutorial-stage-modal{
        position:fixed!important;inset:0!important;z-index:10120!important;display:grid;place-items:center;
        padding:max(16px,env(safe-area-inset-top)) max(14px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(14px,env(safe-area-inset-left));
        background:rgba(2,1,5,.76);backdrop-filter:blur(3px);
      }
      #ccg-tutorial-stage-modal.hidden{display:none!important}
      #ccg-tutorial-stage-modal .ccg-tutorial-modal-card{
        width:min(720px,calc(100vw - 28px));max-height:calc(100dvh - 34px);overflow:auto;
        padding:clamp(18px,3vw,30px);border:2px solid rgba(108,236,255,.68);border-radius:16px;
        background:linear-gradient(160deg,rgba(13,10,22,.99),rgba(5,7,14,.99));
        box-shadow:0 22px 80px rgba(0,0,0,.78),0 0 34px rgba(108,236,255,.18);text-align:left;
      }
      #ccg-tutorial-stage-modal .tutorial-kicker{
        display:block;color:#6cecff;font-size:.74rem;font-weight:900;letter-spacing:.16em;text-transform:uppercase;
      }
      #ccg-tutorial-stage-modal h2{margin:7px 0 12px;color:#ffd85a;line-height:1.12}
      #ccg-tutorial-stage-modal p{margin:8px 0;line-height:1.5;color:#f1edf7}
      #ccg-tutorial-stage-modal .tutorial-detail{color:#c9c1d2;font-size:.9rem}
      #ccg-tutorial-stage-modal .tutorial-ack-note{
        margin-top:14px;padding:9px 11px;border-left:3px solid #72ff9b;background:rgba(18,62,40,.4);
        color:#caffd7;font-weight:800;font-size:.82rem;
      }
      #ccg-tutorial-stage-modal .ccg-tutorial-modal-actions{display:flex;gap:10px;flex-wrap:wrap;margin-top:18px}
      #ccg-tutorial-stage-modal button{min-height:44px;padding:10px 16px}
      #ccg-tutorial-stage-modal .ccg-tutorial-primary{
        border-color:#ffd85a!important;box-shadow:0 0 20px rgba(255,216,90,.2)!important;
      }
      #ccg-tutorial-info-tour{position:fixed;z-index:10150;left:50%;bottom:max(18px,env(safe-area-inset-bottom));transform:translateX(-50%);width:min(880px,calc(100vw - 28px));max-height:min(46dvh,430px);overflow:auto;padding:15px 17px;border:2px solid rgba(255,216,90,.75);border-radius:14px;background:linear-gradient(150deg,rgba(20,12,30,.98),rgba(4,12,20,.98));box-shadow:0 18px 60px rgba(0,0,0,.72),0 0 32px rgba(255,216,90,.16)}
      #ccg-tutorial-info-tour.hidden{display:none!important}#ccg-tutorial-info-tour .tour-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px}#ccg-tutorial-info-tour .tour-head-actions{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}#ccg-tutorial-info-tour small{color:#6cecff;font-weight:900;letter-spacing:.14em}#ccg-tutorial-info-tour h3{margin:3px 0 5px;color:#ffd85a}#ccg-tutorial-info-tour p{margin:0;color:#ddd5e5;font-size:.84rem;line-height:1.4}#ccg-tutorial-info-tour .tour-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;margin:12px 0}#ccg-tutorial-info-tour .tour-item{display:grid;grid-template-columns:42px 1fr;gap:8px;align-items:center;padding:9px;border:1px solid rgba(108,236,255,.28);border-radius:9px;background:rgba(255,255,255,.045)}#ccg-tutorial-info-tour .tour-symbol{display:grid;place-items:center;width:38px;height:38px;border:1px solid #ffd85a;border-radius:8px;color:#fff3b0;background:#20152c;font:900 .78rem/1 monospace;box-shadow:inset 0 0 12px rgba(255,216,90,.12)}#ccg-tutorial-info-tour .tour-item b{display:block;color:#fff;font-size:.72rem}#ccg-tutorial-info-tour .tour-item span:last-child{display:block;color:#bfb5c9;font-size:.65rem;line-height:1.3}#ccg-tutorial-info-tour button{min-height:42px;padding:9px 15px}
      /* Replay belongs beneath the primary mode grid, never inside its card geometry. */
      #menu #training-replay-section{box-sizing:border-box;width:100%;max-width:680px;min-width:0;margin:0 auto 10px;display:block}
      #menu #training-grounds-toggle{box-sizing:border-box;display:block;width:100%;min-height:44px;margin:0;padding:10px 12px;border:1px solid #9a8259!important;border-radius:8px;background:#20172a!important;color:#f4e6bd!important;white-space:normal;line-height:1.4;text-align:center}
      #menu #training-grounds-chambers{box-sizing:border-box;min-width:0;width:100%;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px;padding:10px;border:1px solid rgba(229,193,122,.55);border-radius:10px;background:rgba(20,14,25,.96)}
      #menu #training-grounds-chambers.hidden{display:none!important}
      #menu #training-grounds-chambers button{box-sizing:border-box;width:100%;min-width:0;min-height:46px;margin:0;padding:10px 12px;text-align:left;white-space:normal;overflow-wrap:anywhere;line-height:1.4}
      #menu #training-replay-section button::before,#menu #training-replay-section button::after{content:none!important;display:none!important}
      @media(max-width:600px){#menu #training-grounds-chambers{grid-template-columns:minmax(0,1fr)}}
      #menu #tutorial-zone-btn.tutorial-primary-option{
        border-color:rgba(108,236,255,.72)!important;box-shadow:0 0 16px rgba(108,236,255,.14)!important;
      }
      @media(min-width:701px){
        body[data-tutorial-active="true"] .ccg-tutorial-control-highlight,
        body[data-tutorial-active="true"] .ccg-tutorial-info-highlight,
        body[data-tutorial-active="true"] #ccg-tutorial-live-progress{
          animation:none!important;filter:none!important;
        }
      }
      @media(max-width:700px){
        #ccg-tutorial-stage-modal{align-items:center;padding:12px}
        #ccg-tutorial-stage-modal .ccg-tutorial-modal-card{width:min(94vw,620px);max-height:88dvh;padding:18px 16px}
        #ccg-tutorial-stage-modal .ccg-tutorial-modal-actions{display:grid;grid-template-columns:1fr}
        #ccg-tutorial-stage-modal button{width:100%}
        #ccg-tutorial-info-tour{bottom:10px;max-height:58dvh;padding:12px}#ccg-tutorial-info-tour .tour-head{display:block}#ccg-tutorial-info-tour .tour-head-actions{display:grid;grid-template-columns:1fr;gap:6px;margin-top:10px}#ccg-tutorial-info-tour .tour-head button{width:100%;margin-top:0}#ccg-tutorial-info-tour .tour-grid{grid-template-columns:1fr 1fr}
        body[data-tutorial-active="true"] #v104-touch-controls .ccg-tutorial-control-highlight{background:#251735!important;border-width:2px!important}
      }
    `;
    document.head.appendChild(style);
  }

  function onboarding(){return window.CCGLostSizzlerOnboardingV120}
  function tutorialState(){return onboarding()?.state||null}
  function rail(){return document.getElementById("ccg-tutorial-rail")}

  function clearHighlights(){
    highlightedControlSignature="";
    highlightedInfoStep=-1;
    document.querySelectorAll(".ccg-tutorial-control-highlight").forEach(el=>el.classList.remove("ccg-tutorial-control-highlight"));
    document.querySelectorAll(".ccg-tutorial-info-highlight").forEach(el=>{el.classList.remove("ccg-tutorial-info-highlight");delete el.dataset.tutorialCallout;if(el.dataset.tutorialWasHidden==="true"){el.classList.add("hidden");delete el.dataset.tutorialWasHidden}});
    document.querySelectorAll(".ccg-tutorial-canvas-highlight").forEach(el=>el.classList.remove("ccg-tutorial-canvas-highlight"));
    document.querySelectorAll(".ccg-tutorial-canvas-callout").forEach(el=>el.remove());
  }

  function highlightInformation(step){
    const numericStep=Math.max(0,Number(step)||0),entries=INFO_HIGHLIGHTS.get(numericStep)||[];
    const intact=highlightedInfoStep===numericStep&&entries.length>0&&entries.every(([selector,label])=>{
      const node=document.querySelector(selector);
      if(selector===".canvas-wrap")return Boolean(node?.classList.contains("ccg-tutorial-canvas-highlight")&&node.querySelector(".ccg-tutorial-canvas-callout")?.textContent===label);
      return Boolean(node?.classList.contains("ccg-tutorial-info-highlight")&&node.dataset.tutorialCallout===label)
    });
    if(intact)return;
    document.querySelectorAll(".ccg-tutorial-info-highlight").forEach(el=>{el.classList.remove("ccg-tutorial-info-highlight");delete el.dataset.tutorialCallout;if(el.dataset.tutorialWasHidden==="true"){el.classList.add("hidden");delete el.dataset.tutorialWasHidden}});
    document.querySelectorAll(".ccg-tutorial-canvas-highlight").forEach(el=>el.classList.remove("ccg-tutorial-canvas-highlight"));
    document.querySelectorAll(".ccg-tutorial-canvas-callout").forEach(el=>el.remove());
    highlightedInfoStep=numericStep;
    for(const [selector,label] of entries){
      const node=document.querySelector(selector);if(!node)continue;
      if(node.classList.contains("hidden")){node.dataset.tutorialWasHidden="true";node.classList.remove("hidden")}
      if(selector===".canvas-wrap"){
        node.classList.add("ccg-tutorial-canvas-highlight");
        const badge=document.createElement("span");badge.className="ccg-tutorial-canvas-callout";badge.textContent=label;node.appendChild(badge);
        continue;
      }
      node.dataset.tutorialCallout=label;node.classList.add("ccg-tutorial-info-highlight")
    }
  }

  function ensureInformationTour(){let tour=document.getElementById("ccg-tutorial-info-tour");if(tour)return tour;tour=document.createElement("section");tour.id="ccg-tutorial-info-tour";tour.className="hidden";tour.setAttribute("aria-live","polite");(document.querySelector(".ccg-game")||document.body).appendChild(tour);return tour}
  function hideInformationTour(){const tour=document.getElementById("ccg-tutorial-info-tour");if(tour)tour.classList.add("hidden");informationTourStep=-1}
  function completeInformationTour(step){const state=tutorialState();if(!state?.active||Number(state.step)!==step)return;hideInformationTour();clearHighlights();rail()?.querySelector("[data-next]")?.click?.()}
  function showInformationTour(step){const data=INFO_SHOWCASES.get(step);if(!data)return false;const tour=ensureInformationTour();informationTourStep=step;tour.innerHTML=`<div class="tour-head"><div><small>LIVE VISUAL TOUR · ${step+1}/10</small><h3>${escapeHtml(data.title)}</h3><p>${escapeHtml(data.copy)}</p></div><div class="tour-head-actions"><button type="button" class="ccg-tutorial-primary" data-tour-continue>CONTINUE</button><button type="button" data-tour-skip>SKIP TUTORIAL</button></div></div><div class="tour-grid">${data.items.map(([symbol,title,copy])=>`<article class="tour-item"><span class="tour-symbol">${escapeHtml(symbol)}</span><span><b>${escapeHtml(title)}</b><span>${escapeHtml(copy)}</span></span></article>`).join("")}</div>`;tour.querySelector("[data-tour-continue]")?.addEventListener("click",()=>completeInformationTour(step));tour.querySelector("[data-tour-skip]")?.addEventListener("click",exitTutorial);tour.classList.remove("hidden");return true}

  function desktopCommandNodes(kind){
    const labels={move:["WASD","MOVE"],fire:["SPACE","FIRE"],dash:["SHIFT","DASH"],inventory:["TAB","ITEMS"]}[kind];
    if(!labels)return[];
    return [...document.querySelectorAll(".command-grid span")].filter(span=>{
      const text=String(span.textContent||"").toUpperCase();
      return labels.some(label=>text.includes(label));
    });
  }

  function highlightControls(kind){
    const state=tutorialState();
    const signature=`${kind}|${kind==="inventory"&&state?.inventoryOpened&&!state?.inventoryClosed?"close":"base"}`;
    const nodes=[];
    const touch=document.getElementById("v104-touch-controls");
    if(touch){
      if(kind==="move")nodes.push(...touch.querySelectorAll("[data-dir]"));
      if(kind==="fire")nodes.push(...touch.querySelectorAll('[data-action="fire"]'));
      if(kind==="dash")nodes.push(...touch.querySelectorAll('[data-action="dash"]'));
      if(kind==="inventory")nodes.push(...touch.querySelectorAll('[data-action="inventory"],[data-action="items"]'));
    }
    if(kind==="inventory"&&state?.inventoryOpened&&!state?.inventoryClosed)nodes.push(...document.querySelectorAll("#inventory-close,#inventory-close-top"));
    nodes.push(...desktopCommandNodes(kind));
    if(highlightedControlSignature===signature&&nodes.length>0&&nodes.every(node=>node.classList.contains("ccg-tutorial-control-highlight")))return;
    clearHighlights();
    highlightedControlSignature=signature;
    nodes.forEach(node=>node.classList.add("ccg-tutorial-control-highlight"));
  }

  function firstRunTutorialRequired(){
    const api=onboarding();
    return Boolean(api&&typeof api.isTutorialSeen==="function"&&!api.isTutorialSeen());
  }

  function launchSolo(tutorial){
    const requested=Boolean(tutorial||firstRunTutorialRequired());
    if(requested&&typeof r491StartCourse==="function")return r491StartCourse();
    const state=tutorialState();
    if(!state||typeof startSolo!=="function"){
      queuedLaunch=requested;
      tutorialLaunchPending=requested;
      return false;
    }
    queuedLaunch=null;
    state.forceTutorial=requested;
    state.tutorialRequested=requested;
    state.choiceAccepted=true;
    tutorialLaunchPending=requested;
    let result;
    try{
      // startSolo owns both audio and fullscreen. It calls CCGSound.start()
      // before requestPlayFullscreen(), so authored music gets first use of
      // the trusted click instead of fullscreen consuming that activation.
      result=startSolo();
    }catch(error){
      state.choiceAccepted=false;
      tutorialLaunchPending=false;
      throw error;
    }
    Promise.resolve(result).finally(()=>{
      /* startSolo waits for fullscreen/audio before beginRun. Keep the bypass
       * alive for that entire async period so the retired core chooser cannot
       * reappear after the player has already made a menu choice. */
      state.choiceAccepted=false;
      if(!requested)state.forceTutorial=false;
      if(requested&&!state.active){
        /* Do not clear tutorialRequested here. The core onboarding activation
         * timer owns it and must still see the request after fullscreen settles. */
        setTimeout(()=>{tutorialLaunchPending=Boolean(state.tutorialRequested&&!state.active)},250);
      }else tutorialLaunchPending=false;
    });
    return result;
  }

  function ensurePrimaryTutorialButton(){
    const solo=document.getElementById("solo-btn");
    const row=solo?.closest?.(".menu-buttons");
    if(!solo||!row)return false;
    let button=document.getElementById("tutorial-zone-btn");
    const split=document.getElementById("split-btn");
    const restorePosition=node=>{
      if(split?.parentElement===row)split.insertAdjacentElement("afterend",node);
      else solo.insertAdjacentElement("afterend",node);
    };
    if(!button){
      button=document.createElement("button");
      button.id="tutorial-zone-btn";
      button.type="button";
      restorePosition(button);
    }
    if(button.dataset.ccgTutorialLaunchBound!=="true"){
      button.addEventListener("click",event=>{
        event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();
        launchSolo(true);
      },true);
      button.dataset.ccgTutorialLaunchBound="true";
    }
    if(button.textContent!=="Tutorial")button.textContent="Tutorial";
    if(button.title!=="Complete the 21 guided, safe practice lessons")button.title="Complete the 21 guided, safe practice lessons";
    const copy=typeof r491CourseRetryIndex!=="undefined"&&Number.isInteger(r491CourseRetryIndex)?"RESUME LESSON "+(r491CourseRetryIndex+1)+" OF 21":"21 GUIDED LESSONS · AUTOMATIC PROGRESSION";
    if(button.dataset.menuCopy!==copy)button.dataset.menuCopy=copy;
    if(!button.classList.contains("tutorial-primary-option"))button.classList.add("tutorial-primary-option");
    if(button.parentElement!==row)restorePosition(button);
    return true;
  }

  // R492: the replay section is a sibling of the primary grid, not a mode
  // card. Both menu owners can initialize in either order.
  function ensureReplaySection(row){
    let section=document.getElementById("training-replay-section");
    if(!section){section=document.createElement("section");section.id="training-replay-section";section.setAttribute("aria-label","Optional tutorial lesson replay")}
    if(section.parentElement!==row.parentElement||section.previousElementSibling!==row)row.insertAdjacentElement("afterend",section);
    return section;
  }

  // R492: one guided Tutorial; optional replays live outside the main game-mode grid.
  function ensureTrainingButton(){
    const tutorial=document.getElementById("tutorial-zone-btn"),row=tutorial?.closest?.(".menu-buttons");
    if(!row)return false;
    let button=document.getElementById("training-combat-btn");
    if(!button){
      button=document.createElement("button");
      button.id="training-combat-btn";button.type="button";
      button.textContent="Training Grounds: Combat";
      button.dataset.menuKicker="PRACTISE COMBAT";
      button.dataset.menuCopy="REPEATABLE PRACTICE · NO CAMPAIGN SAVE";
      button.className="tutorial-primary-option";
      button.title="Practise movement, combat and supplies without affecting campaign progress";
      tutorial.insertAdjacentElement("afterend",button);
    }
    const state=tutorialState();
    button.disabled=window.CCGLostSizzlerV142Bootstrap?.ready!==true||!state||Boolean(state.active||state.tutorialRequested);
    let equipment=document.getElementById("training-equipment-btn");
    if(!equipment){equipment=document.createElement("button");equipment.id="training-equipment-btn";equipment.type="button";equipment.className="tutorial-primary-option";equipment.textContent="Training Grounds: Equipment";equipment.dataset.menuKicker="PRACTISE EQUIPMENT";equipment.dataset.menuCopy="EQUIP · SWAP · HEAL";button.insertAdjacentElement("afterend",equipment)}
    equipment.disabled=button.disabled||!window.CCGLostSizzlerV142R80WearableEquipment?.makeTrainingKit;
    let merchant=document.getElementById("training-merchant-btn");if(!merchant){merchant=document.createElement("button");merchant.id="training-merchant-btn";merchant.type="button";merchant.className="tutorial-primary-option";merchant.textContent="Training Grounds: Merchant";merchant.dataset.menuKicker="PRACTISE TRADING";merchant.dataset.menuCopy="SELL · BUY · MAGIC SACK";equipment.insertAdjacentElement("afterend",merchant)}
    merchant.disabled=button.disabled;
    let traps=document.getElementById("training-traps-btn");if(!traps){traps=document.createElement("button");traps.id="training-traps-btn";traps.type="button";traps.className="tutorial-primary-option";traps.textContent="Training Grounds: Traps";traps.dataset.menuKicker="PRACTISE HAZARDS";traps.dataset.menuCopy="WATCH · CROSS · SURVIVE";merchant.insertAdjacentElement("afterend",traps)}
    traps.disabled=button.disabled;
    let rescue=document.getElementById("training-rescue-btn");if(!rescue){rescue=document.createElement("button");rescue.id="training-rescue-btn";rescue.type="button";rescue.className="tutorial-primary-option";rescue.textContent="Scout rescue";rescue.dataset.menuKicker="PRACTISE RESCUE";rescue.dataset.menuCopy="FIND · ESCORT · SANCTUARY";traps.insertAdjacentElement("afterend",rescue)}
    rescue.disabled=button.disabled;
    let death=document.getElementById("training-death-stalker-btn");if(!death){death=document.createElement("button");death.id="training-death-stalker-btn";death.type="button";death.className="tutorial-primary-option";death.textContent="Death Stalker";death.dataset.menuKicker="WARDEN COMBAT";death.dataset.menuCopy="BREAK WARD · DEFEAT";rescue.insertAdjacentElement("afterend",death)}
    let count=document.getElementById("training-count-loadula-btn");if(!count){count=document.createElement("button");count.id="training-count-loadula-btn";count.type="button";count.className="tutorial-primary-option";count.textContent="Count Loadula";count.dataset.menuKicker="WARDEN COMBAT";count.dataset.menuCopy="BREAK WARD · DEFEAT";death.insertAdjacentElement("afterend",count)}
    death.disabled=count.disabled=button.disabled||!window.CCGLostSizzlerV142WardenPurposeOverhaul;
    let alchemy=document.getElementById("training-alchemy-btn");if(!alchemy){alchemy=document.createElement("button");alchemy.id="training-alchemy-btn";alchemy.type="button";alchemy.className="tutorial-primary-option";alchemy.textContent="Banishment alchemy";alchemy.dataset.menuKicker="ALCHEMY";alchemy.dataset.menuCopy="VESSEL · ESSENCE · DISTIL";count.insertAdjacentElement("afterend",alchemy)}
    alchemy.disabled=button.disabled||!window.CCGLostSizzlerV142ArtefactShopStability?.isInstalled?.();
    let memory=document.getElementById("training-memory-btn");if(!memory){memory=document.createElement("button");memory.id="training-memory-btn";memory.type="button";memory.className="tutorial-primary-option";memory.textContent="Memory vault";memory.dataset.menuKicker="PUZZLE PRACTICE";memory.dataset.menuCopy="WATCH · REMEMBER · REPEAT";alchemy.insertAdjacentElement("afterend",memory)}
    let torch=document.getElementById("training-torch-btn");if(!torch){torch=document.createElement("button");torch.id="training-torch-btn";torch.type="button";torch.className="tutorial-primary-option";torch.textContent="Torch sequence";torch.dataset.menuKicker="PUZZLE PRACTICE";torch.dataset.menuCopy="NORTH · EAST · SOUTH · WEST";memory.insertAdjacentElement("afterend",torch)}
    memory.disabled=torch.disabled=button.disabled;
    let bridge=document.getElementById("training-bridge-btn");if(!bridge){bridge=document.createElement("button");bridge.id="training-bridge-btn";bridge.type="button";bridge.className="tutorial-primary-option";bridge.textContent="Weight bridge";bridge.dataset.menuKicker="TRICK AND TREAT";bridge.dataset.menuCopy="DROP · CROSS · REBUILD · RECOVER";torch.insertAdjacentElement("afterend",bridge)}
    bridge.disabled=button.disabled;
    let crossbow=document.getElementById("training-crossbow-btn");if(!crossbow){crossbow=document.createElement("button");crossbow.id="training-crossbow-btn";crossbow.type="button";crossbow.className="tutorial-primary-option";crossbow.textContent="Crossbow gallery";crossbow.dataset.menuKicker="DIRECTIONAL HAZARDS";crossbow.dataset.menuCopy="WATCH · CROSS · RECOVER";bridge.insertAdjacentElement("afterend",crossbow)}
    let boulder=document.getElementById("training-boulder-btn");if(!boulder){boulder=document.createElement("button");boulder.id="training-boulder-btn";boulder.type="button";boulder.className="tutorial-primary-option";boulder.textContent="Rolling boulder";boulder.dataset.menuKicker="ENVIRONMENTAL HAZARDS";boulder.dataset.menuCopy="TRIGGER · DODGE · SURVIVE";crossbow.insertAdjacentElement("afterend",boulder)}
    crossbow.disabled=boulder.disabled=button.disabled;
    let wind=document.getElementById("training-wind-btn");if(!wind){wind=document.createElement("button");wind.id="training-wind-btn";wind.type="button";wind.className="tutorial-primary-option";wind.textContent="Wind tunnel";wind.dataset.menuKicker="ENVIRONMENTAL HAZARDS";wind.dataset.menuCopy="ENTER · EXTINGUISH · RELIGHT";boulder.insertAdjacentElement("afterend",wind)}
    wind.disabled=button.disabled;
    let quest=document.getElementById("training-quest-btn");if(!quest){quest=document.createElement("button");quest.id="training-quest-btn";quest.type="button";quest.className="tutorial-primary-option";quest.textContent="Quest Hall";quest.dataset.menuKicker="NPC CONTRACT";quest.dataset.menuCopy="ACCEPT · ACTIVATE · CLAIM";wind.insertAdjacentElement("afterend",quest)}
    quest.disabled=button.disabled;
    let secret=document.getElementById("training-secret-btn");if(!secret){secret=document.createElement("button");secret.id="training-secret-btn";secret.type="button";secret.className="tutorial-primary-option";secret.textContent="Secrets and Bronze Keys";secret.dataset.menuKicker="HIDDEN PASSAGES";secret.dataset.menuCopy="FIND KEY · UNLOCK CHEST";quest.insertAdjacentElement("afterend",secret)}
    secret.disabled=button.disabled;
    let recovery=document.getElementById("training-recovery-btn");if(!recovery){recovery=document.createElement("button");recovery.id="training-recovery-btn";recovery.type="button";recovery.className="tutorial-primary-option";recovery.textContent="Death and recovery";recovery.dataset.menuKicker="SURVIVAL PRACTICE";recovery.dataset.menuCopy="DEFEAT · RESPAWN · RECOVER";secret.insertAdjacentElement("afterend",recovery)}
    recovery.disabled=button.disabled;
    let guardian=document.getElementById("training-guardian-btn");if(!guardian){guardian=document.createElement("button");guardian.id="training-guardian-btn";guardian.type="button";guardian.className="tutorial-primary-option";guardian.textContent="Guardian arena";guardian.dataset.menuKicker="GUARDIAN COMBAT";guardian.dataset.menuCopy="DODGE · ATTACK · DEFEAT";recovery.insertAdjacentElement("afterend",guardian)}
    guardian.disabled=button.disabled;
    let sanctuary=document.getElementById("training-sanctuary-btn");if(!sanctuary){sanctuary=document.createElement("button");sanctuary.id="training-sanctuary-btn";sanctuary.type="button";sanctuary.className="tutorial-primary-option";sanctuary.textContent="Sanctuary";sanctuary.dataset.menuKicker="SAFE REFUGE";sanctuary.dataset.menuCopy="FIND · ENTER · HEAL";guardian.insertAdjacentElement("afterend",sanctuary)}
    sanctuary.disabled=button.disabled;
    let exit=document.getElementById("training-exit-btn");if(!exit){exit=document.createElement("button");exit.id="training-exit-btn";exit.type="button";exit.className="tutorial-primary-option";exit.textContent="Exit chamber";exit.dataset.menuKicker="FLOOR PROGRESSION";exit.dataset.menuCopy="OBJECTIVE · UNLOCK · STAIRS";sanctuary.insertAdjacentElement("afterend",exit)}
    exit.disabled=button.disabled;
    let sigil=document.getElementById("training-sigil-btn");if(!sigil){sigil=document.createElement("button");sigil.id="training-sigil-btn";sigil.type="button";sigil.className="tutorial-primary-option";sigil.textContent="Final Sigil escape";sigil.dataset.menuKicker="CITADEL PRACTICE";sigil.dataset.menuCopy="LOCKDOWN · SIGIL · ESCAPE";exit.insertAdjacentElement("afterend",sigil)}
    sigil.disabled=button.disabled;
    const section=ensureReplaySection(row);
    let toggle=document.getElementById("training-grounds-toggle"),panel=document.getElementById("training-grounds-chambers");
    if(!toggle){toggle=document.createElement("button");toggle.id="training-grounds-toggle";toggle.type="button";toggle.textContent="Replay a tutorial lesson (optional)";toggle.setAttribute("aria-expanded","false");toggle.setAttribute("aria-controls","training-grounds-chambers");section.appendChild(toggle)}
    if(!panel){panel=document.createElement("div");panel.id="training-grounds-chambers";panel.className="hidden";panel.setAttribute("role","group");panel.setAttribute("aria-label","Replay tutorial lessons in course order");section.appendChild(panel);toggle.addEventListener("click",()=>{const open=panel.classList.contains("hidden");panel.classList.toggle("hidden",!open);toggle.setAttribute("aria-expanded",String(open))})}
    toggle.disabled=button.disabled;
    const lessons=[[button,"Combat and movement"],[equipment,"Inventory and equipment"],[merchant,"Merchant trading"],[traps,"Blade traps"],[crossbow,"Crossbow gallery"],[boulder,"Rolling boulder"],[wind,"Wind tunnel"],[memory,"Memory vault"],[torch,"Torch sequence"],[bridge,"Weight bridge"],[quest,"Quest Hall"],[secret,"Secrets and Bronze Keys"],[sanctuary,"Sanctuary"],[rescue,"Scout rescue"],[recovery,"Death and recovery"],[alchemy,"Banishment alchemy"],[death,"Death Stalker"],[count,"Count Loadula"],[guardian,"Guardian arena"],[exit,"Exit chamber"],[sigil,"Final Sigil escape"]];
    for(const [node,label] of lessons){if(node.parentElement!==panel)panel.appendChild(node);if(node.textContent!==label)node.textContent=label}
    if(toggle.disabled&&!panel.classList.contains("hidden")){panel.classList.add("hidden");toggle.setAttribute("aria-expanded","false")}
    return true;
  }

  function bindSoloDirect(){
    if(soloBound)return;
    const solo=document.getElementById("solo-btn");
    if(!solo)return;
    solo.addEventListener("click",event=>{
      event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();
      launchSolo(false);
    },true);
    soloBound=true;
  }

  function hideRedundantChoices(){
    document.getElementById("ccg-start-mode-choice")?.remove();
    const legacy=document.getElementById("ccg-tutorial-choice");
    if(legacy)legacy.classList.add("hidden");
  }

  function ensureStageModal(){
    let modal=document.getElementById("ccg-tutorial-stage-modal");
    const mount=document.querySelector(".ccg-game")||document.body;
    if(modal){if(modal.parentElement!==mount)mount.appendChild(modal);return modal}
    modal=document.createElement("div");
    modal.id="ccg-tutorial-stage-modal";
    modal.className="hidden";
    modal.setAttribute("role","dialog");modal.setAttribute("aria-modal","true");
    mount.appendChild(modal);
    return modal;
  }

  function readStage(){
    const root=rail();
    if(!root)return null;
    return {
      kicker:String(root.querySelector(".tutorial-kicker")?.textContent||"TUTORIAL ZONE"),
      title:String(root.querySelector("h3")?.textContent||"Tutorial"),
      copy:String(root.querySelector("p:not(.tutorial-detail)")?.textContent||""),
      detail:String(root.querySelector(".tutorial-detail")?.textContent||"")
    };
  }

  function closeStageModal(){ensureStageModal().classList.add("hidden")}

  function focusGameplaySurface(){
    requestAnimationFrame(()=>{
      const canvas=document.getElementById("game");
      try{document.activeElement?.blur?.()}catch(_){}
      try{if(canvas){canvas.tabIndex=-1;canvas.focus({preventScroll:true})}}catch(_){}
    });
  }

  function stageAction(step){
    const state=tutorialState();
    if(!state?.active)return;
    if(INPUT_STEPS.has(step)){
      acknowledgedStep=step;
      closeStageModal();
      highlightControls(INPUT_STEPS.get(step));
      focusGameplaySurface();
      return;
    }
    if(INFO_SHOWCASES.has(step)){
      acknowledgedStep=step;
      closeStageModal();
      clearHighlights();
      highlightInformation(step);
      showInformationTour(step);
      focusGameplaySurface();
      return;
    }
    const root=rail();
    const button=step===9?root?.querySelector("[data-finish]"):root?.querySelector("[data-next]");
    button?.click?.();
  }

  function exitTutorial(){rail()?.querySelector("[data-skip]")?.click?.()}

  function controllerProfile(){
    try{
      const pad=Array.from(navigator.getGamepads?.()||[]).find(item=>item&&item.connected!==false);
      if(!pad)return{type:"keyboard",label:"Keyboard controls are active. You can also connect a joystick or joypad at any time."};
      const buttons=Math.max(0,Number(pad.buttons?.length)||0);
      if(buttons<=2)return{type:"single",label:"Single-button joystick detected: stick to move, fire button to attack, and double-tap any direction to dash."};
      return{type:"multi",label:"Joypad detected: stick/D-pad moves, A attacks, Select/View opens Inventory, and double-tap a direction dashes. Pads with shoulder buttons can also use the right shoulder for dash."};
    }catch(_){return{type:"keyboard",label:"Keyboard controls are active. You can also connect a joystick or joypad at any time."}}
  }

  function showStage(step){
    const info=readStage();
    if(!info)return false;
    const kind=INPUT_STEPS.get(step)||null;
    const modal=ensureStageModal();
    clearHighlights();hideInformationTour();acknowledgedStep=-1;
    const controller=controllerProfile();
    const note=kind
      ? `Press Continue to acknowledge this step. The tutorial will then highlight the ${kind==="inventory"?"Items / Inventory":kind} control for you to use. ${controller.label}`
      : step===9
        ? "Press Complete Tutorial when you have read this final message."
        : INFO_HIGHLIGHTS.has(step)
          ? "Press Continue to begin a guided visual tour. The lesson will pause while the live interface areas and examples are highlighted."
          : "Press Continue when you have read this information. The tutorial will not move on until you acknowledge it.";
    modal.innerHTML=`<div class="ccg-tutorial-modal-card">
      <span class="tutorial-kicker">${escapeHtml(info.kicker)}</span>
      <h2>${escapeHtml(info.title)}</h2>
      <p>${escapeHtml(info.copy)}</p>
      <p class="tutorial-detail">${escapeHtml(info.detail)}</p>
      <div class="tutorial-ack-note">${escapeHtml(note)}</div>
      <div class="ccg-tutorial-modal-actions">
        <button type="button" class="ccg-tutorial-primary" data-stage-continue>${step===9?"COMPLETE TUTORIAL":"CONTINUE"}</button>
        ${step===9?"":'<button type="button" data-stage-exit>SKIP TUTORIAL</button>'}
      </div>
    </div>`;
    modal.querySelector("[data-stage-continue]")?.addEventListener("click",()=>stageAction(step));
    modal.querySelector("[data-stage-exit]")?.addEventListener("click",exitTutorial);
    modal.classList.remove("hidden");
    modal.querySelector("[data-stage-continue]")?.focus?.({preventScroll:true});
    lastStep=step;
    return true;
  }

  function escapeHtml(value){
    return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]||char));
  }

  function interactiveReady(kind,state){
    if(kind==="move")return Boolean(state?.moved);
    if(kind==="fire")return Boolean(state?.fired);
    if(kind==="dash")return Boolean(state?.dashed);
    if(kind==="inventory")return Boolean(state?.inventoryOpened&&state?.inventoryClosed);
    return false;
  }

  function blockGameplayKeysWhileReading(event){
    const modal=document.getElementById("ccg-tutorial-stage-modal");
    if(!tutorialState()?.active||!modal||modal.classList.contains("hidden"))return;
    if(event.target instanceof HTMLButtonElement&&(event.code==="Enter"||event.code==="Space"))return;
    event.preventDefault();event.stopPropagation();event.stopImmediatePropagation?.();
  }

  function tick(){
    ensureStyle();ensurePrimaryTutorialButton();ensureTrainingButton();bindSoloDirect();hideRedundantChoices();
    const state=tutorialState();
    if(queuedLaunch!==null&&state&&typeof startSolo==="function"){
      const requested=queuedLaunch;queuedLaunch=null;launchSolo(requested);return;
    }
    if(!state?.active){
      if(lastStep!==-1){clearHighlights();closeStageModal();hideInformationTour();lastStep=-1;acknowledgedStep=-1}
      return;
    }
    tutorialLaunchPending=false;
    const step=Math.max(0,Number(state.step||0));
    if(step!==lastStep){if(!showStage(step))return}
    const kind=INPUT_STEPS.get(step)||null;
    if(kind&&acknowledgedStep===step){
      highlightControls(kind);
      if(interactiveReady(kind,state)&&!state.autoAdvanceTimer)onboarding()?.completeInteractiveForTest?.(kind);
    }else if(INFO_SHOWCASES.has(step)&&acknowledgedStep===step){
      highlightInformation(step);
      if(informationTourStep!==step)showInformationTour(step);
    }else if(acknowledgedStep!==step){
      clearHighlights();
    }
  }

  ensureStyle();ensureStageModal();
  document.addEventListener("keydown",blockGameplayKeysWhileReading,true);
  const timer=setInterval(tick,100);
  tick();
  window.addEventListener("pagehide",()=>{
    clearInterval(timer);clearHighlights();hideInformationTour();document.removeEventListener("keydown",blockGameplayKeysWhileReading,true);
  },{once:true});
  window.CCGLostSizzlerTutorialGuidanceV123={tick,highlightControls,highlightInformation,showStage,showInformationTour,completeInformationTour,ensurePrimaryTutorialButton,launchSolo,get tutorialLaunchPending(){return tutorialLaunchPending},get queuedLaunch(){return queuedLaunch}};
})();
