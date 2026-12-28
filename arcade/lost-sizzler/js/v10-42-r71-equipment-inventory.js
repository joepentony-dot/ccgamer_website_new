/* C64 Dungeon Carnage V10.42 R71 — compact RPG equipment and inventory screen. */
(()=>{
  "use strict";
  if(window.__CCG_DUNGEON_R71_EQUIPMENT_INVENTORY__)return;
  window.__CCG_DUNGEON_R71_EQUIPMENT_INVENTORY__=true;

  const PGR=window.CCGProgression;
  const RPG=window.CCGLostSizzlerV142ProceduralOverhaul;
  if(!PGR||typeof renderInventoryPanel!=="function")return;

  const escHtml=value=>String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  const currentPlayer=()=>{try{return p1||null}catch(_){return null}};
  const currentRun=()=>{try{return run||null}catch(_){return null}};
  const currentHost=()=>{try{return host||null}catch(_){return null}};
  const currentWorld=()=>{try{return world||null}catch(_){return null}};
  const icon=(kind,label)=>{try{return typeof itemIconSVG==="function"?itemIconSVG(kind,label):""}catch(_){return""}};
  const statValue=(player,id)=>Math.max(5,Math.floor(Number(player?.rpgStats?.[id])||5));
  const armourTier=value=>value>=10?4:value>=7?3:value>=4?2:value>0?1:0;
  const armourName=tier=>["UNARMOURED","PATCHED ARMOUR","PLATED ARMOUR","REINFORCED PLATE","WARDEN PLATE"][Math.max(0,Math.min(4,tier))];
  function playerSheetSource(){
    // Match the decoded gameplay sprite rather than a relative CSS URL.
    try{
      const assets=typeof lostSizzlerPixelAssets!=="undefined"?lostSizzlerPixelAssets:null;
      for(const image of [assets?.playerReplacement,assets?.explorer]){
        if(image?.complete&&image.naturalWidth>=192&&image.naturalHeight>=128&&image.src)return String(image.src);
      }
    }catch(_){}
    if(window.CCGDungeonCarnageItchPackage===true){
      // CSS custom properties can resolve relative URLs in the consuming
      // stylesheet, so resolve from the packaged document before substitution.
      try{return new URL("assets/pixel/explorer-sheet-v10-34.png",document.baseURI).href}catch(_){return "../assets/pixel/explorer-sheet-v10-34.png"}
    }
    return "/arcade/lost-sizzler/assets/pixel/explorer-sheet-v10-34.png";
  }

  function inventoryReturnHint(){
    if(document.body?.classList?.contains?.("v104-touch-device"))return "BACK TO GAME";
    // The onboarding inventory lesson deliberately closes with a second Tab.
    // Its open flag is recorded after this renderer, so use the active lesson.
    const tutorial=window.CCGLostSizzlerOnboardingV120?.state;
    if(tutorial?.active===true&&Number(tutorial.step)===3&&!tutorial.inventoryClosed)return "TAB again closes inventory";
    return "TAB moves focus · ESC closes inventory";
  }

  function ensureLayout(){
    const panel=document.querySelector("#inventory-panel .inventory-panel");if(!panel)return null;
    panel.classList.add("r71-inventory-panel");
    const title=panel.querySelector(".mobile-panel-head h2");if(title)title.textContent="Equipment & Inventory";
    const notice=document.getElementById("inventory-mobile-notice");if(notice)notice.textContent=inventoryReturnHint()+" · USE activates a carried item · INFO shows full details";
    let layout=panel.querySelector(".r71-inventory-layout");
    if(!layout){
      layout=document.createElement("section");layout.className="r71-inventory-layout";
      const objective=document.getElementById("inventory-objective"),loadout=document.getElementById("inventory-loadout"),list=document.getElementById("inventory-list");
      const anchor=notice?.nextSibling||panel.firstChild;panel.insertBefore(layout,anchor);
      if(objective)layout.appendChild(objective);
      if(loadout)layout.appendChild(loadout);
      if(list)layout.appendChild(list);
    }
    const guide=document.getElementById("inventory-guide");if(guide)guide.setAttribute("aria-hidden","true");
    const rpgSheet=document.getElementById("v142-rpg-sheet");if(rpgSheet)rpgSheet.setAttribute("aria-hidden","true");
    return panel;
  }

  function weaponInfo(player){
    const weapon=player?.weapon;
    const unlocked=player?.firearmUnlocked!==false&&weapon;
    if(!unlocked)return{name:"ARCHIVE SWORD",sub:"MELEE · NO AMMO REQUIRED",tier:0};
    const valid=value=>Number.isInteger(Number(value))&&Number(value)>=1&&Number(value)<=6?Number(value):0;
    let tier=0;
    try{tier=valid(window.CCGLostSizzlerV142R47FirearmEvolution?.deriveTier?.(player))}catch(_){}
    tier=tier||valid(player.weaponEvolutionTier)||valid(weapon.evolutionTier)||valid(player.weaponLevel)||1;
    const name=String(weapon.displayName||weapon.name||"FIELD PULSE").replace(/^TIER\s+\d+\s*[·:\-]\s*/i,"").toUpperCase();
    const power=Math.max(1,Number(weapon.power||1)+Number(player.damageBonus||0));
    const shots=Math.max(1,Number(weapon.shots)||1);
    return{name,sub:`TIER ${tier}/6 · POWER ${power} · SHOTS ${shots}`,tier};
  }

  function sigilPowers(player){
    return[
      player?.sigilReveal&&"REVEAL",
      player?.sigilWard&&"WARD",
      player?.sigilBind&&"BIND",
      player?.sigilBanish&&"BANISH"
    ].filter(Boolean);
  }

  function questSummary(player,hostState,runState){
    const claimedDomains=Array.isArray(runState?.v142ClaimedDomains)?runState.v142ClaimedDomains:[];
    const campaignKeys=new Set(claimedDomains.map(id=>String(id||"").trim()).filter(Boolean)).size;
    const keys=Math.max(campaignKeys,Math.max(0,Number(hostState?.keysCollected||0))),target=Math.max(1,Number(typeof C!=="undefined"?C.keyTarget:3)||3);
    return[
      ["DOMAIN KEYS",`${keys}/${target}`,"key"],
      ["BRONZE",`×${Math.max(0,Number(player?.bronzeKeys||0))}`,"bronze"],
      ["EXIT SIGIL",hostState?.exitSigilCollected?"HELD":"NOT HELD","exitSigil"],
      ["ARTEFACTS",`×${Math.max(0,Number(PGR.inventoryKindCount?.(player,"artefact")||0))}`,"loot"]
    ];
  }

  function renderLoadout(player){
    const target=document.getElementById("inventory-loadout");if(!target)return;
    const runState=currentRun(),hostState=currentHost(),worldState=currentWorld();
    const weapon=weaponInfo(player),armourLimit=Math.max(12,Number(PGR.armourCap?.(player)||12)),armour=Math.max(0,Number(player.armor||0)),tier=armourTier(armour);
    const powers=sigilPowers(player),rpgStats=Array.isArray(RPG?.rpgStats)?RPG.rpgStats:[],relicDefs=Array.isArray(RPG?.relics)?RPG.relics:[],ownedRelics=Array.isArray(player.relics)?player.relics:[];
    const relicRows=ownedRelics.map(id=>relicDefs.find(row=>row.id===id)||{id,name:String(id).replace(/-/g," ").toUpperCase(),desc:"Passive run relic."});
    const cap=runState?PGR.floorLevelCap(runState):player.level||1,atCap=(player.level||1)>=cap;
    const xpNeed=Math.max(1,Number(PGR.xpNeed(player.level||1))||1),xp=Math.max(0,Number(player.xp)||0),xpPercent=atCap?100:Math.min(100,Math.round(xp/xpNeed*100));
    let explore=0;try{explore=Math.round(PGR.roomCompletion(explored.get(player.id)||new Set(),worldState)*100)}catch(_){}
    const essenceCost=Math.max(1,Number(RPG?.essenceCost?.(player)||player.banishmentEssenceCost||3));
    // R145: Magic Sacks are persistent run-wide capacity upgrades, not
    // ordinary bag items. Always read the same progression authority that
    // owns pickup limits, including after Continue and death-cache recovery.
    const sackTier=PGR.magicSackTier(player);
    const potionStack=PGR.stackLimit({kind:"potion"},player);
    const torchStack=PGR.stackLimit({kind:"torch"},player);
    const teleportStack=PGR.stackLimit({kind:"teleport"},player);
    const mapStack=PGR.stackLimit({kind:"mapReveal"},player);
    const sackHelp=`Magic Sacks ${sackTier} of 3. Potions ${potionStack} per stack; Teleport Spells ${teleportStack}; Torches ${torchStack}; Map Reveals ${mapStack}. Ward-Break Charges remain limited to one carried charge.`;
    const statHtml=rpgStats.map(row=>`<div class="r71-stat"><span>${escHtml(row.short||row.name)}</span><b>${statValue(player,row.id)}</b></div>`).join("");
    const relicHtml=(relicRows.length?relicRows:[{name:"NO RELICS YET",desc:"Defeat Key-domain guardians to awaken passive relics."}]).map(row=>`<div class="r71-relic" title="${escHtml(row.desc||"")}"><i>◆</i><span>${escHtml(row.name)}</span></div>`).join("");
    const utility=player.torchMs>0?`TORCH ${Math.ceil(Number(player.torchMs)/1000)}s`:"NO ACTIVE TORCH";
    const powersText=powers.length?powers.join(" · "):"DORMANT";
    target.innerHTML=`
      <div class="r71-loadout-head"><div><span>CHARACTER LOADOUT</span><b>LEVEL ${Number(player.level||1)} <em>/ CAP ${cap}</em></b></div><div class="r71-xp-mini"><span>${atCap?"FLOOR CAP":"LEVEL XP"}</span><b>${atCap?"CAPPED":`${xp.toLocaleString("en-GB")} / ${xpNeed.toLocaleString("en-GB")}`}</b><div class="r345-xp-track" role="progressbar" aria-label="Level experience" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${xpPercent}"><span style="width:${xpPercent}%"></span></div></div></div>
      <div class="r71-equipment-board">
        <div class="r71-equip-card r71-equip-weapon"><span class="r71-slot-label">WEAPON</span><div class="r71-slot-icon">${icon("weapon",weapon.name)}</div><b>${escHtml(weapon.name)}</b><small>${escHtml(weapon.sub)}</small></div>
        <div class="r71-character-stage armour-tier-${tier}" aria-label="Current CCG character and equipped gear">
          <div class="r71-character-frame">
            <span class="r71-character-sprite-window"><span class="r71-character-sprite" style="--r71-player-sheet:url(\'${escHtml(playerSheetSource())}\')"></span></span>
            <span class="r71-preview-shoulder left"></span><span class="r71-preview-shoulder right"></span>
            <span class="r71-preview-chest"></span><span class="r71-preview-helm"></span>
            <span class="r71-preview-sigil ${powers.length?"active":""}" title="${powers.length?`SIGIL: ${escHtml(powersText)}`:"Sigil dormant"}">✦</span>
            <span class="r71-preview-relic ${relicRows.length?"active":""}" title="${relicRows.length?`${relicRows.length} equipped relic${relicRows.length===1?"":"s"}`:"No equipped relics"}">◆${relicRows.length?` ${relicRows.length}`:""}</span>
          </div>
          <strong>CHEEKY COMMODORE GAMER</strong>
          <small>${escHtml(armourName(tier))} · ${escHtml(weapon.name)}</small>
        </div>
        <div class="r71-equip-card r71-equip-armour"><span class="r71-slot-label">BODY ARMOUR</span><div class="r71-slot-icon">${icon("armour",armourName(tier))}</div><b>${armourName(tier)}</b><small>ARMOUR ${armour}/${armourLimit}</small></div>
        <div class="r71-equip-card r71-equip-sigil"><span class="r71-slot-label">SIGIL</span><div class="r71-slot-rune">✦</div><b>${escHtml(powersText)}</b><small>ESSENCE ${Math.max(0,Number(player.banishmentEssence||0))}/${essenceCost}</small></div>
        <div class="r71-equip-card r71-equip-utility" title="${escHtml(sackHelp)}"><span class="r71-slot-label">ACTIVE UTILITY</span><div class="r71-slot-icon">${icon("torch",utility)}</div><b>${escHtml(utility)}</b><small data-r71-magic-sacks="${sackTier}" aria-label="${escHtml(sackHelp)}">MAGIC SACKS ${sackTier}/3 · MAP ${explore}%</small></div>
      </div>
      <div class="r71-stat-strip">${statHtml}</div>
      <div class="r71-relic-strip"><span class="r71-strip-title">EQUIPPED RELICS</span><div class="r71-relics">${relicHtml}</div></div>
    `;
  }

  function renderObjective(player){
    const target=document.getElementById("inventory-objective"),hostState=currentHost(),runState=currentRun(),worldState=currentWorld();if(!target||!hostState||!runState)return;
    let explore=0,objective="CURRENT OBJECTIVE";try{explore=Math.round(PGR.roomCompletion(explored.get(player.id)||new Set(),worldState)*100);objective=SYS.objectiveText(hostState,runState,explore)}catch(_){}
    const quest=questSummary(player,hostState,runState).map(([name,value,kind])=>`<div class="r71-quest-chip"><span class="r71-quest-icon">${icon(kind,name)}</span><span><small>${escHtml(name)}</small><b>${escHtml(value)}</b></span></div>`).join("");
    target.innerHTML=`<div class="r71-objective-copy"><small>CURRENT OBJECTIVE</small><b>${escHtml(objective)}</b></div><div class="r71-quest-strip">${quest}</div>`;
  }

  function compactInventoryList(player){
    const list=document.getElementById("inventory-list");if(!list)return;
    const pack=PGR.inventoryOverview(player),notice=document.getElementById("inventory-mobile-notice");
    const summary=pack.used+"/"+pack.capacity+" SLOTS USED · "+pack.free+" FREE · "+pack.locked+" LOCKED · MAGIC SACKS "+pack.sacks+"/3";
    list.setAttribute("aria-label","Carried inventory slots. "+summary);
    if(notice){notice.dataset.r318PackFull=String(pack.full);const returnHint=inventoryReturnHint();notice.textContent=summary+" — "+returnHint+" · "+(pack.full?"Matching stacks can still accept items; sell or drop surplus.":"USE activates supplies · INFO shows details.");}

    list.querySelectorAll(".inventory-slot").forEach((slot,index)=>{
      slot.dataset.r71Slot=String(index+1);
      const item=index<pack.capacity?player.inventory?.[index]:null,stack=PGR.inventoryStackDisplay(player,item),status=PGR.portableSupplyStatus(player,item);
      const copy=slot.querySelector(".inventory-slot-copy>b");
      if(copy){
        copy.textContent=slot.classList.contains("locked")?"SLOT "+(index+1)+" · LOCKED":"SLOT "+(index+1)+(stack?.limit!=null?" · "+stack.quantity+"/"+stack.limit:"");
        if(stack?.limit!=null){copy.classList.add("r318-stack");copy.style.setProperty("--r318-stack-fill",stack.fill+"%");copy.dataset.r318StackFull=String(stack.spare===0);copy.title=stack.spare+" additional items fit in this stack"}
      }
      const use=slot.querySelector("[data-use]"),drop=slot.querySelector("[data-drop]");
      if(use&&status){use.dataset.r318Readiness=status;use.title=status==="CHECK ROUTE"?"Requires a known reachable route":status;use.setAttribute("aria-label","Use "+item.name+". "+use.title);}
      if(drop&&stack?.quantity>1){drop.textContent="DROP 1";drop.title="Drop one item from this stack";drop.setAttribute("aria-label","Drop one "+(item.name||item.kind));}
      slot.querySelectorAll(".inventory-slot-copy>small").forEach(node=>node.classList.add("r71-long-copy"));
    });
  }

  function renderR71(){
    const player=currentPlayer();if(!player)return;
    const panel=ensureLayout();if(!panel)return;
    renderObjective(player);renderLoadout(player);compactInventoryList(player);
  }

  const baseRenderInventoryPanel=renderInventoryPanel;
  renderInventoryPanel=function r71RenderInventoryPanel(...args){
    const result=baseRenderInventoryPanel.apply(this,args);
    renderR71();
    return result;
  };

  /* R93: renderInventoryPanel is the single presentation boundary.
   * The old visibility observer ran a second render immediately after the
   * panel class changed, rebuilding the same loadout twice on every open. */
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",renderR71,{once:true});else renderR71();

  window.CCGLostSizzlerV142R71EquipmentInventory=Object.freeze({version:"V10.42-r71",render:renderR71,armourTier,armourName});
})();
