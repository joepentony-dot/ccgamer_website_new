/* C64 Dungeon Carnage V10.42 — Banishment Essence / legacy Artefact exchange stability. */
(()=>{
  "use strict";
  if(window.CCGLostSizzlerV142ArtefactShopStability)return;

  const diagnostics={installs:0,rebinds:0,trades:0,rollbacks:0,insufficient:0,installWaits:0,refreshFailures:0};
  let installed=false,installTimer=0;

  function currentPlayer(){try{return typeof p1!=="undefined"?p1:null}catch(_){return null}}
  function progression(){return window.CCGProgression||null}
  function currentShopOwner(){try{return typeof buyShopItem==="function"?buyShopItem:null}catch(_){return null}}
  function currentRenderOwner(){try{return typeof renderShop==="function"?renderShop:null}catch(_){return null}}
  function alchemistOpen(){try{return Boolean(activeShop&&(activeShop.v142Alchemist||String(activeShop.title||"").includes("ALCHEMIST")))}catch(_){return false}}
  function chainOwnsArtefactBoundary(owner=currentShopOwner()){
    const seen=new Set();
    let current=owner;
    for(let depth=0;typeof current==="function"&&depth<24&&!seen.has(current);depth++){
      if(current.__ccgArtefactShopStability)return true;
      seen.add(current);
      current=current.__ccgOriginal;
    }
    return false;
  }
  function ownsCurrentBoundary(){return chainOwnsArtefactBoundary()}
  function chainOwnsRenderBoundary(owner=currentRenderOwner()){
    const seen=new Set();let current=owner;
    for(let depth=0;typeof current==="function"&&depth<24&&!seen.has(current);depth++){
      if(current.__ccgR76BanishmentRenderBoundary)return true;
      seen.add(current);current=current.__ccgOriginal;
    }
    return false;
  }
  function refreshVesselWallet(player=currentPlayer()){
    // The displayed Vessel ledger is independent of network broadcasts and
    // of other render wrappers. Never let a committed trade show old Essence.
    if(!player||!alchemistOpen())return false;
    try{if(typeof UI==="undefined"||!UI?.shopArtefacts)return false;UI.shopArtefacts.textContent=String(nonNegativeInt(player.banishmentEssence));return true}catch(_){diagnostics.refreshFailures++;return false}
  }
  function cleanFlaskCards(){
    refreshVesselWallet();
    try{
      const root=typeof UI!=="undefined"?UI?.shopItems:null;if(!root)return 0;
      let removed=0;
      const scoreButton=root.querySelector?.('[data-shop-buy="banishmentScore"]'),scoreArticle=scoreButton?.closest?.("article");
      if(scoreArticle){scoreArticle.remove();removed++}
      const trade=root.querySelector?.('[data-shop-buy="banishment"]'),article=trade?.closest?.("article");
      if(!alchemistOpen()){
        if(article){article.remove();removed++}
        return removed;
      }
      if(trade&&article){
        const player=currentPlayer(),need=Math.max(1,Math.floor(Number(window.CCGLostSizzlerV142ProceduralOverhaul?.essenceCost?.(player))||Number(window.CCG_CONFIG?.stalker?.flaskArtefacts)||3));
        trade.textContent="DISTIL FLASK";
        const title=article.querySelector("h3"),price=article.querySelector(".price"),copy=article.querySelector("p");
        if(title)title.textContent="DISTIL BANISHMENT FLASK";
        if(price)price.textContent=`${need} ESSENCE`;
        if(copy)copy.textContent="Consumes Banishment Essence and creates one Ward-Break Charge. A charge needs an UNLOCKED inventory slot and only one can be carried at a time. Score and Gold are unchanged.";
      }
      return removed;
    }catch(_){return 0}
  }
  function installRenderBoundary(){
    const live=currentRenderOwner();if(!live)return false;
    if(chainOwnsRenderBoundary(live))return true;
    const wrapped=function(...args){const result=live.apply(this,args);cleanFlaskCards();return result};
    wrapped.__ccgR76BanishmentRenderBoundary=true;wrapped.__ccgOriginal=live;
    renderShop=wrapped;return true;
  }
  const nonNegativeInt=value=>Math.max(0,Math.floor(Number(value)||0));
  const cloneItem=item=>item&&typeof item==="object"?{...item}:item;

  function physicalArtefactCount(player){
    return (Array.isArray(player?.inventory)?player.inventory:[]).reduce((total,item)=>{
      if(item?.kind!=="artefact")return total;
      return total+Math.max(1,nonNegativeInt(item.qty)||1);
    },0);
  }

  function snapshotPaymentState(player){
    return{
      inventory:(Array.isArray(player?.inventory)?player.inventory:[]).map(cloneItem),
      hadEssence:Object.prototype.hasOwnProperty.call(player||{},"banishmentEssence"),
      essence:player?.banishmentEssence
    };
  }

  function restorePaymentState(player,snapshot){
    if(!player||!snapshot)return;
    player.inventory=snapshot.inventory.map(cloneItem);
    if(snapshot.hadEssence)player.banishmentEssence=snapshot.essence;
    else delete player.banishmentEssence;
  }

  function tradeArtefactsForFlask(){
    const PGR=progression(),player=currentPlayer();
    if(!PGR||!player)return false;
    if(!alchemistOpen()){try{showToast("ALCHEMIST REQUIRED","Banishment Flasks can only be distilled at a Banishment Alchemist.","cyan",5200)}catch(_){}return false}
    const need=Math.max(1,Math.floor(Number(window.CCGLostSizzlerV142ProceduralOverhaul?.essenceCost?.(player))||Number(window.CCG_CONFIG?.stalker?.flaskArtefacts)||3));
    const physicalHave=physicalArtefactCount(player);
    const essenceHave=nonNegativeInt(player.banishmentEssence);
    const have=physicalHave+essenceHave;
    if(have<need){
      diagnostics.insufficient++;
      try{showToast("NOT ENOUGH BANISHMENT ESSENCE",`The Alchemist requires ${need} Essence. Your Vessel and any legacy Artefacts currently provide ${have}.`,"red",6500)}catch(_){}
      return false;
    }

    /*
      V10.42 stores newly collected Artefacts as banishmentEssence, while older
      saves and compatibility fixtures can still contain physical Artefact
      stacks in inventory. Treat both as spendable without converting one model
      into the other. Spend physical Artefacts first so an exact full stack can
      free the destination slot, then use essence for any remaining cost.
      Snapshot both stores so a failed Flask insertion restores the transaction
      exactly instead of routing legacy Artefacts through the V10.42 essence
      inventory wrapper during rollback.
    */
    // One Ward-Break Charge is the designed carry limit. An existing charge
    // must not be misreported as an inventory capacity failure.
    const owned=typeof PGR.firstInventory==="function"?PGR.firstInventory(player,"banishment")>=0:
      (player.inventory||[]).some(item=>item?.kind==="banishment");
    if(owned){
      diagnostics.rollbacks++;
      try{showToast("WARD-BREAK CHARGE ALREADY CARRIED","You already have one Banishment Flask. Press B near Count Loadula or a Death Stalker before distilling another.","cyan",7000)}catch(_){}
      return false;
    }
    // Legacy physical Artefacts can occupy every unlocked slot; consuming
    // their payment may free the slot needed for the Flask. Check capacity
    // *after* payment and restore the entire snapshot if still full.
    const snapshot=snapshotPaymentState(player);
    let remaining=need;
    while(remaining>0&&physicalArtefactCount(player)>0){
      const slot=PGR.firstInventory(player,"artefact");
      if(slot<0){restorePaymentState(player,snapshot);diagnostics.rollbacks++;return false}
      const item=PGR.inventoryRemove(player,slot,1);
      if(!item){restorePaymentState(player,snapshot);diagnostics.rollbacks++;return false}
      remaining--;
    }
    if(remaining>0){
      const available=nonNegativeInt(player.banishmentEssence);
      const spent=Math.min(available,remaining);
      player.banishmentEssence=available-spent;
      remaining-=spent;
    }
    if(remaining>0){restorePaymentState(player,snapshot);diagnostics.rollbacks++;return false}
    const availableSlots=Math.max(0,Number(PGR.inventoryCapacity(player))||0);
    const usedSlots=Array.isArray(player.inventory)?player.inventory.length:0;
    if(!PGR.inventoryCanAdd(player,{kind:"banishment"})){
      restorePaymentState(player,snapshot);diagnostics.rollbacks++;
      try{showToast("NO UNLOCKED FLASK SLOT",`Your inventory has ${usedSlots}/${availableSlots} unlocked slots occupied after payment. Any remaining slots marked LOCKED must be purchased at a dungeon shop before you can carry a Flask. Your Essence and legacy Artefacts have been restored.`,"red",8500)}catch(_){}
      return false;
    }

    const flask={kind:"banishment",name:"Banishment Flask",short:"BANISH"};
    if(!PGR.inventoryAdd(player,flask)){
      restorePaymentState(player,snapshot);diagnostics.rollbacks++;
      try{showToast("FLASK TRANSFER FAILED","The Flask could not be added although a slot appeared available. Your Essence and any legacy Artefacts have been restored; report this transaction to CCG.","red",8500)}catch(_){}
      return false;
    }

    diagnostics.trades++;
    if(typeof noteTrainingDistillation==="function"&&typeof run!=="undefined"&&run?.tutorialSandbox&&typeof host!=="undefined"&&host?.trainingFixture)noteTrainingDistillation(run,host,activeShop,player,need);
    // The mobile dock owns inventory status separately from the game HUD.
    // Notify it only after the real transaction has committed one charge.
    try{window.dispatchEvent(new CustomEvent("ccg:dungeon-inventory-changed",{detail:{kind:"banishment",source:"alchemist",count:PGR.inventoryKindCount(player,"banishment")}}))}catch(_){}
    try{S.sfx("shrine")}catch(_){}
    try{showToast("BANISHMENT FLASK DISTILLED",`${need} Essence consumed. Exactly one Banishment Flask has been added; Score and Gold are unchanged.`,"gold",8000)}catch(_){}
    // A failed broadcast must not prevent the local redraw, and a failing
    // shop wrapper must not suppress sync or the final authoritative wallet.
    for(const effect of [()=>{if(host)host.revision++},()=>broadcastWorld(),()=>renderShop(),()=>sync()]){
      try{effect()}catch(_){diagnostics.refreshFailures++}
    }
    refreshVesselWallet(player);
    return true;
  }

  function install(){
    const foundation=window.CCGDungeonProgressionFoundation;
    if(!foundation?.ready){diagnostics.installWaits++;return false}
    try{
      const renderReady=installRenderBoundary();
      const liveOwner=currentShopOwner();
      if(!liveOwner)return false;
      if(chainOwnsArtefactBoundary(liveOwner)){installed=Boolean(renderReady);return installed}

      /*
        Later ordered modules (notably R1 shop-counter stability) legitimately
        wrap buyShopItem after this module first loads. A historical `installed`
        flag therefore cannot prove that the live purchase boundary still reaches
        the Artefact exchange. Re-wrap the current live owner whenever that
        boundary has been displaced; non-Flask purchases continue through the
        latest owner chain unchanged.
      */
      const base=liveOwner;
      const wrapped=function(id,...args){
        if(String(id)==="banishment")return tradeArtefactsForFlask();
        if(String(id)==="banishmentScore")return false;
        return base.call(this,id,...args);
      };
      wrapped.__ccgArtefactShopStability=true;
      wrapped.__ccgOriginal=base;
      buyShopItem=wrapped;
      if(installed)diagnostics.rebinds++;
      installed=Boolean(renderReady);diagnostics.installs++;
      return installed;
    }catch(_){return false}
  }

  function stopInstaller(){if(installTimer){clearInterval(installTimer);installTimer=0}}
  if(!install()){
    installTimer=setInterval(()=>{if(install())stopInstaller()},60);
    setTimeout(stopInstaller,12000);
  }
  addEventListener("ccg:v142-ready",()=>{queueMicrotask(()=>{install();stopInstaller()})},{once:true});
  addEventListener("pagehide",stopInstaller,{once:true});

  window.CCGLostSizzlerV142ArtefactShopStability=Object.freeze({
    version:"V10.42-artefact-shop-stability",
    diagnostics,
    install,
    tradeArtefactsForFlask,
    cleanFlaskCards,
    installRenderBoundary,
    isInstalled:()=>installed&&ownsCurrentBoundary()
  });
})();
