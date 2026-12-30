/* The Lost Sizzler V10.42 r3 — Warden purpose + consequence overhaul. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_V142_WARDEN_PURPOSE_OVERHAUL__)return;
  window.__CCG_LOST_SIZZLER_V142_WARDEN_PURPOSE_OVERHAUL__=true;

  const CFG=window.CCG_CONFIG;
  const PROG=window.CCGProgression;
  if(!CFG||!PROG)return;

  const SCORE_REWARD=7500;
  const XP_REWARD=250;
  const AFTERSHOCK_MS=30000;
  const WARD_ALERT=65;
  const AFTERSHOCK_ALERT=82;

  const baseIsDeathStalkerEnemy=typeof isDeathStalkerEnemy==="function"?isDeathStalkerEnemy:null;
  const baseHitStalker=typeof hitStalker==="function"?hitStalker:null;
  const baseDamageEnemy=typeof damageEnemy==="function"?damageEnemy:null;
  const baseItemHelp=typeof itemHelp==="function"?itemHelp:null;
  const baseSync=typeof sync==="function"?sync:null;
  const baseRenderShop=typeof renderShop==="function"?renderShop:null;
  const baseTriggerTimed=typeof triggerTimed==="function"?triggerTimed:null;
  const baseUpdateTimed=typeof updateTimed==="function"?updateTimed:null;

  function currentHost(){try{return typeof host!=="undefined"?host:null}catch(_){return null}}
  function currentRun(){try{return typeof run!=="undefined"?run:null}catch(_){return null}}
  function currentWorld(){try{return typeof world!=="undefined"?world:null}catch(_){return null}}
  function currentPlayer(){try{return typeof p1!=="undefined"?p1:null}catch(_){return null}}
  function localRoster(){try{const players=typeof localPlayers==="function"?localPlayers():[currentPlayer(),typeof p2!=="undefined"?p2:null];return[...new Set((players||[]).filter(Boolean))]}catch(_){return[currentPlayer()].filter(Boolean)}}
  function currentMode(){try{return typeof mode!=="undefined"?mode:"menu"}catch(_){return"menu"}}
  function dist(a,b){return Math.abs(Number(a?.x||0)-Number(b?.x||0))+Math.abs(Number(a?.y||0)-Number(b?.y||0))}
  function announce(title,text,tone="gold",duration=9000){try{showToast(title,text,tone,duration)}catch(_){} }
  function syncNow(){try{baseSync?.()}catch(_){} }
  function broadcast(){try{broadcastWorld()}catch(_){} }
  function sfx(name){try{S?.sfx?.(name)}catch(_){} }
  function fxBurst(x,y){try{burst(x,y,P.purple,34,1.9);ring(x,y,P.gold,52);shake=Math.max(shake,10)}catch(_){} }
  function label(target){return target===currentHost()?.stalker?String(CFG.stalker?.name||"Count Veyr"):"Death Stalker"}
  function isCount(target){return Boolean(target&&target===currentHost()?.stalker)}
  function recognisedEnemy(target){return Boolean(target&&baseIsDeathStalkerEnemy?.(target))}
  function broken(target){return Boolean(target?.v142WardBroken&&target?.v142WardState!=="defeated")}
  function floorNo(){return Math.max(1,Number(currentRun()?.floor)||1)}
  function playerLevel(player){return Math.max(1,Number(player?.level)||1)}
  function wardHp(target,player){
    const floor=floorNo(),level=playerLevel(player);
    return isCount(target)?22+floor*5+Math.max(0,level-1)*2:14+floor*4+Math.max(0,level-1)*2;
  }
  function inventoryChargeIndex(player){try{return PROG.firstInventory(player,"banishment")}catch(_){return-1}}
  function chargeRange(){return Math.max(2,Number(CFG.stalker?.banishPromptDistance)||8)}

  function wardVisibility(player){
    const h=currentHost(),w=currentWorld(),targets=[],blocked=[];if(!h||!player)return{targets,blocked};
    const range=chargeRange();
    // Keep the real line-of-sight gate. Report a sealed Warden in range
    // behind a door/wall separately instead of falsely saying it is out of range.
    const inSight=target=>w?.map&&typeof A!=="undefined"&&typeof A.lineOfSight==="function"&&
      A.lineOfSight(w.map,player,target,range,h);
    const consider=target=>{
      if(dist(target,player)>range)return;
      (inSight(target)?targets:blocked).push(target);
    };
    for(const enemy of h.enemies||[]){
      if(!enemy?.alive||!recognisedEnemy(enemy)||enemy.v142WardenDefeated||broken(enemy))continue;
      consider(enemy);
    }
    const count=h.stalker;
    if(count?.awake&&!count.permanentlyBanished&&!count.v142WardenDefeated&&!broken(count))consider(count);
    const byDistance=(a,b)=>dist(a,player)-dist(b,player);
    return{targets:targets.sort(byDistance),blocked:blocked.sort(byDistance)};
  }

  // A Ward-Broken Warden still has real HP. Pressing B again must explain
  // why another charge is unnecessary rather than implying a failed payment.
  // Only report a live, visible target: a hidden/defeated Warden is not evidence.
  function nearbyBrokenWarden(player){
    const h=currentHost(),w=currentWorld();
    if(!h||!player||!w?.map||typeof A==="undefined"||typeof A.lineOfSight!=="function")return null;
    const range=chargeRange();
    return [...(h.enemies||[]),h.stalker]
      .filter(target=>target&&broken(target)&&liveWardTarget(target,h)&&Number(target.hp)>0&&
        dist(target,player)<=range&&A.lineOfSight(w.map,player,target,range,h))
      .sort((a,b)=>dist(a,player)-dist(b,player))[0]||null;
  }
  function explainBrokenWarden(target){
    const name=label(target),hp=Math.max(1,Math.ceil(Number(target.hp)||1));
    announce(`WARD ALREADY BROKEN — ${name.toUpperCase()}`,`${name} has ${hp} HP remaining. Its immunity is already gone. Use your weapons to finish the fight; another Ward-Break Charge is not needed. No charge spent.`,"cyan",7200);
  }

  function banishmentStateV142(player){
    const range=chargeRange(),hasFlask=inventoryChargeIndex(player)>=0,{targets,blocked}=wardVisibility(player);
    return{ready:hasFlask&&targets.length>0,hasFlask,range,targets,blocked,nearest:targets[0]||null,action:"ward-break"};
  }

  function markThreatAggressive(target,player){
    if(!target||isCount(target))return;
    target.aiState="chase";target.lastSeen={x:player.x,y:player.y};target.memoryMs=999999;target.searchMs=0;
    target.moveCooldown=Math.min(Number(target.moveCooldown)||420,340);target.attackCooldown=Math.min(Number(target.attackCooldown)||620,560);
  }

  function wardBurst(target){
    const h=currentHost();if(!h)return;for(const enemy of h.enemies||[]){
      if(!enemy?.alive||enemy===target||recognisedEnemy(enemy)||dist(enemy,target)>3)continue;
      enemy.hitStunMs=Math.max(Number(enemy.hitStunMs)||0,900);
      if(Number(enemy.armor)>0)enemy.armor=Math.max(0,Number(enemy.armor)-2);
    }
  }

  function liveWardTarget(target,h){
    // Inventory payment can be interrupted by a death, room replacement or
    // restored encounter. A stale target must never consume a finite charge.
    if(target===h.stalker)return Boolean(target.awake&&!target.permanentlyBanished&&!target.v142WardenDefeated);
    return Boolean((h.enemies||[]).includes(target)&&target.alive&&recognisedEnemy(target)&&!target.v142WardenDefeated);
  }

  function breakWard(target,player){
    const r=currentRun(),h=currentHost();if(!target||!player||!r||!h||!liveWardTarget(target,h)||broken(target)||target.v142WardenDefeated)return false;
    const hp=wardHp(target,player),name=label(target);
    target.v142WardBroken=true;target.v142WardState="broken";target.v142WardBrokenAt=performance.now();target.v142WardBrokenFloor=floorNo();
    target.maxHp=hp;target.hp=hp;target.armor=0;target.maxArmor=0;target.stunMs=Math.max(Number(target.stunMs)||0,950);target.hitStunMs=Math.max(Number(target.hitStunMs)||0,950);target.flash=280;target.hpBarMs=5000;
    markThreatAggressive(target,player);wardBurst(target);
    r.stats=r.stats||{};r.stats.wardsBroken=(Number(r.stats.wardsBroken)||0)+1;r.alert=Math.min(100,Math.max(Number(r.alert)||0,WARD_ALERT));
    h.v142LastWardBreak={name,x:target.x,y:target.y,at:performance.now(),floor:floorNo()};h.revision=(Number(h.revision)||0)+1;
    sfx("shrine");fxBurst(target.x,target.y);
    try{floatText(target.x,target.y,"WARD BROKEN!",P.gold,{life:2600})}catch(_){}
    announce(`WARD BROKEN — ${name.toUpperCase()}`,`The charge has stripped its immunity, not killed it. ${name} now has ${hp} HP and can be damaged by your weapons. The rupture has driven dungeon alert to at least ${WARD_ALERT}%. Finish the fight to earn the Warden Cache.`,"gold",11500);
    broadcast();syncNow();return true;
  }

  function wardenCacheCell(target){
    const h=currentHost(),w=currentWorld(),player=currentPlayer();
    if(!h||!w?.map||!player||typeof W==="undefined"||!W.playerWalkable)return null;
    const walkable=(x,y)=>w.map[y]?.[x]===0&&W.playerWalkable(w.map,x,y,h);
    const start={x:Math.round(player.x),y:Math.round(player.y)};
    if(!walkable(start.x,start.y))return null;
    const occupied=new Set(),mark=q=>{if(q)occupied.add(`${Math.round(q.x)},${Math.round(q.y)}`)};
    localRoster().forEach(mark);
    for(const list of [h.enemies,h.generators])for(const q of list||[])if(q.alive)mark(q);
    for(const list of [h.items,h.chests,h.deathCaches,h.switches,h.shrines])for(const q of list||[])if(q?.active!==false)mark(q);
    for(const q of h.doors||[])mark(q);
    for(const q of [...(h.shops||[]),h.trader,h.rescue,h.cartographer])if(q?.active!==false)mark(q);
    if(h.stalker?.awake&&!h.stalker.permanentlyBanished)mark(h.stalker);
    // Search only the player's connected walkable area. A nearby free tile
    // across a sealed door or solid generator is not an accessible reward.
    const queue=[start],seen=new Set([`${start.x},${start.y}`]);let best=null,bestDistance=Infinity;
    for(let i=0;i<queue.length;i++){
      const q=queue[i],distance=dist(q,target);
      if(distance<bestDistance&&!occupied.has(`${q.x},${q.y}`)){best=q;bestDistance=distance;if(distance===0)break}
      for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
        const x=q.x+dx,y=q.y+dy,key=`${x},${y}`;
        if(!seen.has(key)&&walkable(x,y)){seen.add(key);queue.push({x,y})}
      }
    }
    return best;
  }

  function spawnWardenCache(target){
    const h=currentHost(),w=currentWorld(),r=currentRun();if(!h||!target||!r)return null;
    h.chests=h.chests||[];
    if(h.chests.some(chest=>chest.v142WardenCache&&chest.v142WardenSource===(target.id||"count-loadula"))){target.v142WardenCachePending=false;delete target.v142WardenCacheRetryAt;return null}
    const q=wardenCacheCell(target);
    if(!q){target.v142WardenCachePending=true;target.v142WardenCacheRetryAt=performance.now()+2000;return null}
    const roomId=W.roomAt(w,q.x,q.y),room=roomId>=0?w?.rooms?.[roomId]:null;
    const chest={id:`v142-warden-cache-${floorNo()}-${String(target.id||"count")}`,...q,locked:false,active:true,depth:Math.max(8,Number(room?.depth)||0)+8,roomId,v142WardenCache:true,v142WardenSource:target.id||"count-loadula"};
    // Domain cleansing can precede a deferred placement. Keep its cache half
    // of the Seal claimable without rerunning kill rewards or cleansing.
    const state=r.v142WardenFloors?.[String(floorNo())];
    if(state?.resolved&&String(state.resolvedSourceId)===String(chest.v142WardenSource)&&!state.cacheFragmentAwarded){chest.v142SealEligible=true;chest.v142WardenFloor=floorNo()}
    target.v142WardenCachePending=false;delete target.v142WardenCacheRetryAt;
    h.chests.push(chest);return chest;
  }

  function startAftershock(target,player){
    const h=currentHost(),r=currentRun(),w=currentWorld();if(!h||!r)return;
    let roomId=-1;try{if(w&&typeof W!=="undefined"&&W?.roomAt)roomId=W.roomAt(w,target.x,target.y)}catch(_){}
    h.v142WardenAftershock={roomId,sourceId:target.id||"count-loadula",sourceName:label(target),until:performance.now()+AFTERSHOCK_MS,lastTick:0};h.v142AftershockFadedShown=false;
    r.alert=Math.min(100,Math.max(Number(r.alert)||0,AFTERSHOCK_ALERT));
    if(player){{const before=Math.max(0,Number(player.armor)||0);player.armor=Math.max(before,Math.min(PROG.armourCap(player),before+2))};const ammo=Math.max(12,Math.ceil((Number(player.maxMana)||100)*.18));player.mana=Math.min(Number(player.maxMana)||100,(Number(player.mana)||0)+ammo)}
  }

  function grantEssence(player){
    if(!player)return 0;const api=window.CCGLostSizzlerV142ProceduralOverhaul,before=Math.max(0,Math.floor(Number(player.banishmentEssence)||0));if(api?.awardEssence)api.awardEssence(player,1,"A defeated Warden released spectral residue",{silent:true});else player.banishmentEssence=before+1;return Math.max(0,Math.floor(Number(player.banishmentEssence)||0));
  }

  function wardBreakOwner(fallback=null){
    return currentPlayer()||fallback;
  }

  function finaliseWarden(target,player,{baseScore=0,baseXp=0}={}){
    const h=currentHost(),r=currentRun();if(!target||!player||!h||!r||target.v142WardenRewarded)return false;
    // Legacy JSON-restored runs may have no stats object. Initialise it before
    // sealing the defeat, or a missing kills field can strand score, XP and cache.
    if(!r.stats||typeof r.stats!=="object"||Array.isArray(r.stats))r.stats={};
    target.v142WardenRewarded=true;target.v142WardenDefeated=true;target.v142WardState="defeated";target.v142WardBroken=false;
    // This independent run-level tombstone survives a transient host rebuild.
    // Keep it exact-floor and exact-actor: different floors and new runs still
    // generate their own legitimate Count/Death Stalker encounters.
    const floorKey=String(floorNo()),sourceId=String(target.id||(isCount(target)?"count-loadula":""));
    if(sourceId){
      if(!r.v142DefeatedWardenIds||typeof r.v142DefeatedWardenIds!=="object"||Array.isArray(r.v142DefeatedWardenIds))r.v142DefeatedWardenIds={};
      const saved=Array.isArray(r.v142DefeatedWardenIds[floorKey])?r.v142DefeatedWardenIds[floorKey]:[];
      if(!saved.includes(sourceId))saved.push(sourceId);
      r.v142DefeatedWardenIds[floorKey]=saved;
    }
    const name=label(target);
    if(isCount(target)){
      target.awake=false;target.near=false;target.permanentlyBanished=true;target.spawnTimer=Number.POSITIVE_INFINITY;target.hp=0;target.stunMs=0;
      try{S?.setStalkerNear?.(false)}catch(_){}
      r.stats.kills=(Number(r.stats.kills)||0)+1;
      try{recordEnemyDefeat(target,player,name)}catch(_){}
    }else{
      h.defeatedDeathStalkers=h.defeatedDeathStalkers||[];if(!h.defeatedDeathStalkers.includes(target.id))h.defeatedDeathStalkers.push(target.id);
      const timed=(h.timedRooms||[]).find(room=>room.hunterId===target.id);if(timed)timed.stalkerDefeated=true;
    }
    r.stats=r.stats||{};r.stats.wardenKills=(Number(r.stats.wardenKills)||0)+1;
    const scoreBonus=Math.max(0,SCORE_REWARD-baseScore),xpBonus=Math.max(0,XP_REWARD-baseXp);
    try{score+=scoreBonus}catch(_){}
    try{if(xpBonus>0)awardXP(player,xpBonus,`${name} defeated after its ward was broken`)}catch(_){}
    const essenceOwner=wardBreakOwner(player),essenceBefore=Math.max(0,Math.floor(Number(essenceOwner?.banishmentEssence)||0)),essence=grantEssence(essenceOwner),essenceGain=Math.max(0,essence-essenceBefore),cache=spawnWardenCache(target);startAftershock(target,player);
    h.revision=(Number(h.revision)||0)+1;sfx("elite");fxBurst(target.x,target.y);
    try{floatText(target.x,target.y,`WARDEN DOWN! +${SCORE_REWARD.toLocaleString()} SCORE`,P.gold,{life:3200})}catch(_){}
    announce(`${name.toUpperCase()} DEFEATED`,`Warden kill secured: ${SCORE_REWARD.toLocaleString()} total score, ${XP_REWARD} total XP, ${essenceGain?"+1 Banishment Essence, ":""}+2 armour and an ammo refill. ${cache?"A high-tier Warden Cache has appeared nearby. ":"The Warden Cache is reserved until a safe tile is available. "}The kill has also triggered a ${Math.round(AFTERSHOCK_MS/1000)}-second dungeon aftershock at ${AFTERSHOCK_ALERT}%+ alert, so taking the reward still carries risk. Vessel Essence: ${essence}.`,"green",12500);
    if(!isCount(target)){
      try{window.CCGLostSizzlerAchievementsV129?.award?.("LS_STALKER_BANISHED")}catch(_){}
    }
    broadcast();syncNow();return true;
  }

  function damageCountWarden(target,power,player){
    if(!target?.awake||target.v142WardenDefeated)return false;
    if(!broken(target))return false;
    const damage=Math.max(1,Math.floor(Number(power)||1));target.hp=Math.max(0,(Number(target.hp)||wardHp(target,player))-damage);target.flash=180;target.hpBarMs=3600;target.stunMs=Math.max(Number(target.stunMs)||0,120);
    sfx("hit");try{burst(target.x,target.y,P.purple,12,1.2);ring(target.x,target.y,P.purple,24);floatText(target.x,target.y,`-${damage} · ${target.hp} HP`,P.white)}catch(_){}
    if(target.hp<=0)finaliseWarden(target,player||currentPlayer(),{baseScore:0,baseXp:0});return true;
  }

  if(baseDamageEnemy&&baseIsDeathStalkerEnemy){
    damageEnemy=function(enemy,power,element="energy",attacker=currentPlayer()){
      if(!enemy?.alive||!baseIsDeathStalkerEnemy(enemy)||!broken(enemy))return baseDamageEnemy(enemy,power,element,attacker);
      const livePredicate=isDeathStalkerEnemy,scoreBefore=(()=>{try{return Number(score)||0}catch(_){return 0}})(),xpBefore=Number(attacker?.totalXp)||0;let result;
      try{
        isDeathStalkerEnemy=function(candidate){return candidate===enemy?false:baseIsDeathStalkerEnemy(candidate)};
        result=baseDamageEnemy(enemy,power,element,attacker);
      }finally{
        isDeathStalkerEnemy=livePredicate;
      }
      if(!enemy.alive&&!enemy.v142WardenRewarded){const scoreAfter=(()=>{try{return Number(score)||0}catch(_){return scoreBefore}})(),xpAfter=Number(attacker?.totalXp)||xpBefore;finaliseWarden(enemy,attacker||currentPlayer(),{baseScore:Math.max(0,scoreAfter-scoreBefore),baseXp:Math.max(0,xpAfter-xpBefore)})}
      return result;
    };
  }

  banishmentState=function(player){return banishmentStateV142(player)};
  permanentlyBanish=function(target,player){return breakWard(target,player)};
  activateBanishment=function(player){
    if(!player)return false;
    const ix=inventoryChargeIndex(player),state=banishmentStateV142(player);
    const alreadyBroken=state.targets.length||state.blocked.length?null:nearbyBrokenWarden(player);
    if(ix<0){
      if(alreadyBroken)explainBrokenWarden(alreadyBroken);
      else{sfx("empty");announce("NO WARD-BREAK CHARGE","Distil Banishment Essence at an Alchemist. The charge breaks a supernatural Warden's immunity; it does not kill the target for you.","red",7200)}
      return false;
    }
    if(!state.ready){
      if(state.blocked.length){
        announce("WARD-BREAK SIGHT BLOCKED",`${label(state.blocked[0])} is within ${state.range} tiles, but a closed door, wall or other obstruction blocks the charge. Move into a clear line of sight or open the route. No charge spent.`,"cyan",7200);
      }else if(alreadyBroken){
        explainBrokenWarden(alreadyBroken);
      }else{
        announce("NO SEALED WARD IN RANGE",`Move within ${state.range} tiles of a sealed Death Stalker or ${String(CFG.stalker?.name||"Count Veyr")}. If its ward has already been broken, use your weapons and finish the fight.`,"cyan",7200);
      }
      return false;
    }
    // The Ward-Break Charge is spent only when the target actually loses
    // immunity. Retain exact inventory contents for a failed or interrupted
    // payment, including an older saved charge stack.
    const before=(player.inventory||[]).map(item=>({...item}));
    let payment=null;try{payment=PROG.inventoryRemove(player,ix)}catch(_){}
    if(!payment||payment.kind!=="banishment"){
      player.inventory=before;
      announce("WARD-BREAK NOT APPLIED","No Banishment Charge was spent. The charge remains in your inventory.","cyan",5500);
      return false;
    }
    let applied=false;try{applied=breakWard(state.nearest,player)===true}catch(_){}
    if(!applied){
      player.inventory=before;
      announce("WARD-BREAK NOT APPLIED","The target's ward changed before the charge could take effect. Your charge has been returned.","cyan",6000);
      return false;
    }
    // A spent charge must immediately clear the mobile dock's held label.
    // Payment failures and refunds must not emit a false consumption event.
    try{window.dispatchEvent(new CustomEvent("ccg:dungeon-inventory-changed",{detail:{kind:"banishment",source:"ward-break",count:PROG.inventoryKindCount(player,"banishment")}}))}catch(_){}
    return true;
  };
  useBanishment=function(player){return activateBanishment(player)};

  if(baseHitStalker){
    hitStalker=function(bullet){
      const h=currentHost(),target=h?.stalker;if(!target?.awake||target.v142WardenDefeated)return false;
      if(Math.round(Number(bullet?.x))!==Number(target.x)||Math.round(Number(bullet?.y))!==Number(target.y))return false;
      if(!broken(target))return baseHitStalker(bullet);
      let attacker=null;try{attacker=typeof findLocal==="function"?findLocal(bullet.owner):null}catch(_){}attacker=attacker||currentPlayer();
      return damageCountWarden(target,bullet.power,attacker);
    };
  }

  if(baseItemHelp){
    itemHelp=function(kind){
      if(kind==="banishment")return `A distilled Ward-Break Charge. Press B within ${chargeRange()} tiles of a sealed Death Stalker or ${String(CFG.stalker?.name||"Count Veyr")} to remove its immunity. The Warden then has a real health pool and must be defeated in combat. The charge is consumed when the ward breaks.`;
      return baseItemHelp(kind);
    };
  }

  if(baseRenderShop){
    renderShop=function(...args){
      const result=baseRenderShop(...args);try{
        const alchemist=activeShop?.v142Alchemist||String(activeShop?.title||"").includes("ALCHEMIST");if(!alchemist)return result;
        if(UI?.shopCopy)UI.shopCopy.textContent=`Distil Banishment Essence into a Ward-Break Charge. It removes a supernatural Warden's immunity but does not kill it — you must finish the Warden in combat to claim its cache and rewards.`;
        const trade=UI?.shopItems?.querySelector?.('[data-shop-buy="banishment"]');if(trade){trade.textContent="DISTIL WARD-BREAK CHARGE";const article=trade.closest("article");const title=article?.querySelector("h3");if(title)title.textContent="DISTIL WARD-BREAK CHARGE";const copy=article?.querySelector("p");if(copy)copy.textContent="Consumes Essence to break one sealed Warden ward. The target becomes vulnerable and must then be defeated normally."}
      }catch(_){}return result;
    };
  }

  let touchWardTarget=null;
  if(baseSync){
    sync=function(...args){
      const work=()=>{const result=baseSync(...args);try{
        const player=currentPlayer(),state=player?banishmentStateV142(player):null;
        if(state?.ready&&UI?.banishAlertText){
          const name=label(state.nearest).toUpperCase(),tiles=Math.max(0,Math.round(dist(state.nearest,player)));
          const target=`${name} ${tiles} TILE${tiles===1?"":"S"} AWAY`;
          UI.banishAlertText.textContent=`${target} — PRESS B TO BREAK WARD`;
          if(document.body.classList.contains("v104-touch-device")){
            if(!touchWardTarget?.isConnected)touchWardTarget=document.querySelector(".touch-ward-target");
            if(touchWardTarget&&touchWardTarget.textContent!==target)touchWardTarget.textContent=target;
          }
        }
        const flaskCount=player?PROG.inventoryKindCount(player,"banishment"):0;if(UI?.quickSpecials&&flaskCount>0){const text=(typeof r492HudText==="function"?r492HudText(UI.quickSpecials):String(UI.quickSpecials.textContent||"")).replace(/BANISH/g,"WARD BREAK");if(typeof r492WriteHudText==="function")r492WriteHudText(UI.quickSpecials,text);else if(UI.quickSpecials.textContent!==text)UI.quickSpecials.textContent=text}
      }catch(_){}return result};
      return typeof r492WithHudReadouts==="function"?r492WithHudReadouts(typeof UI!=="undefined"?UI:null,work):work();
    };
  }

  if(baseTriggerTimed){
    triggerTimed=function(player){
      const h=currentHost(),before=new Set((h?.timedRooms||[]).filter(room=>room.triggered).map(room=>room.hunterId||room.roomId));const result=baseTriggerTimed(player);
      for(const room of h?.timedRooms||[]){if(!room.triggered||before.has(room.hunterId||room.roomId))continue;const hunter=(h.enemies||[]).find(enemy=>enemy.id===room.hunterId);if(hunter?.alive)announce("TIMED CHAMBER — SEALED DEATH STALKER",`Survive the chamber or use a Ward-Break Charge in range. Breaking its ward only makes it vulnerable — you still need to kill it with weapons for the full Warden reward.`,"red",10500)}
      return result;
    };
  }

  if(baseUpdateTimed){
    updateTimed=function(dt){
      const h=currentHost(),before=new Map((h?.timedRooms||[]).map(room=>[room.id,Boolean(room.cleared)]));const result=baseUpdateTimed(dt);
      for(const room of h?.timedRooms||[])if(!before.get(room.id)&&room.cleared){const hunter=(h.enemies||[]).find(enemy=>enemy.id===room.hunterId);if(hunter?.alive)announce("TIMED CHAMBER CLEARED","Thirty seconds survived. The Death Stalker still holds its ward. You can leave it alone, or spend a Ward-Break Charge and fight for the Warden Cache.","green",9000)}return result;
    };
  }

  function scanWardenDefeats(){
    const h=currentHost(),player=currentPlayer();if(!h||!player)return;
    if(currentMode()==="playing")for(const target of [...(h.enemies||[]),h.stalker]){
      if(!target?.v142WardenRewarded||!target.v142WardenCachePending||performance.now()<Number(target.v142WardenCacheRetryAt||0))continue;
      if(spawnWardenCache(target)){h.revision=(Number(h.revision)||0)+1;broadcast();syncNow()}
    }
    for(const enemy of h.enemies||[]){
      if(enemy?.alive||!enemy?.v142WardBroken||enemy.v142WardenRewarded||!baseIsDeathStalkerEnemy?.(enemy))continue;
      finaliseWarden(enemy,player,{baseScore:120,baseXp:100});
    }
  }

  function updateAftershock(){
    const h=currentHost(),r=currentRun(),w=currentWorld(),players=localRoster();if(!h||!r||!h.v142WardenAftershock)return;
    const state=h.v142WardenAftershock,now=performance.now();if(now>=Number(state.until||0)){delete h.v142WardenAftershock;if(!h.v142AftershockFadedShown){h.v142AftershockFadedShown=true;announce("WARDEN AFTERSHOCK FADES","The dungeon pressure has settled. The Warden Cache remains if you have not opened it yet.","cyan",6500)}return}
    r.alert=Math.max(Number(r.alert)||0,AFTERSHOCK_ALERT);if(now-Number(state.lastTick||0)<600)return;state.lastTick=now;
    const playerRooms=players.map(player=>{let room=-2;try{if(w&&typeof W!=="undefined"&&W?.roomAt)room=W.roomAt(w,player.x,player.y)}catch(_){}return{player,room}});
    for(const enemy of h.enemies||[]){
      if(!enemy?.alive||enemy.v142WardenDefeated||recognisedEnemy(enemy))continue;
      let enemyRoom=-3;try{if(w&&typeof W!=="undefined"&&W?.roomAt)enemyRoom=W.roomAt(w,enemy.x,enemy.y)}catch(_){}
      if(state.roomId>=0&&enemyRoom!==state.roomId&&!playerRooms.some(entry=>entry.room===enemyRoom))continue;
      const sameRoom=playerRooms.filter(entry=>entry.room===enemyRoom),candidates=sameRoom.length?sameRoom:playerRooms,target=candidates.sort((a,b)=>dist(a.player,enemy)-dist(b.player,enemy))[0]?.player||null;
      if(target){enemy.aiState="chase";enemy.lastSeen={x:target.x,y:target.y};enemy.memoryMs=Math.max(Number(enemy.memoryMs)||0,2800);enemy.moveCooldown=Math.min(Number(enemy.moveCooldown)||650,500)}
    }
  }

  function patchStaticCopy(){
    try{
      const tip=document.querySelector(".dossier-card .reference-tip");if(tip)tip.innerHTML=`<b>Supernatural Wardens:</b> distil Banishment Essence into a Ward-Break Charge, press <b>B</b> in range to strip immunity, then defeat the Warden in combat for its cache and rewards.`;
      const feature=[...document.querySelectorAll("#menu .feature-strip span")].find(node=>/DEATH STALKER|WARDEN/i.test(node.textContent||""));if(feature)feature.innerHTML="<b>SUPERNATURAL WARDENS</b>Break their immunity with alchemy, then earn the kill in combat for high-tier rewards";
      const alertTitle=UI?.banishAlert?.querySelector?.("b");if(alertTitle)alertTitle.textContent="WARD BREAK READY";
    }catch(_){}
  }

  patchStaticCopy();
  const timer=setInterval(()=>{try{scanWardenDefeats();updateAftershock()}catch(error){console.warn("[Lost Sizzler V10.42] Warden purpose tick failed safely",error)}},250);
  addEventListener("pagehide",()=>clearInterval(timer),{once:true});

  window.CCGLostSizzlerV142WardenPurposeOverhaul={
    version:"V10.42 r3",
    scoreReward:SCORE_REWARD,
    xpReward:XP_REWARD,
    aftershockMs:AFTERSHOCK_MS,
    breakWard,
    state:banishmentStateV142
  };
})();
