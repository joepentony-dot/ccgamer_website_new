/* C64 Dungeon Carnage — local-first and account-backed achievement system. */
(()=>{
  "use strict";
  if(window.__CCG_LOST_SIZZLER_ACHIEVEMENTS_V129__)return;
  window.__CCG_LOST_SIZZLER_ACHIEVEMENTS_V129__=true;

  const STORAGE_KEY="ccg-lost-sizzler-achievements-v1";
  const rows=[
    ["LS_FIRST_RUN","Dungeon Door Open","Start a C64 Dungeon Carnage run.","journey","bronze"],
    ["LS_TUTORIAL_GRADUATE","Training Archive Graduate","Complete the guided Tutorial.","journey","silver"],
    ["LS_FLOOR_1","Threshold Cleared","Clear The Threshold.","journey","bronze"],
    ["LS_FLOOR_2","Ironforge Depths Cleared","Clear Ironforge Depths.","journey","bronze"],
    ["LS_FLOOR_3","Iron Keep Cleared","Clear Iron Keep.","journey","silver"],
    ["LS_FLOOR_4","Forgotten Vaults Cleared","Clear the Forgotten Vaults.","journey","silver"],
    ["LS_FLOOR_5","Shattered Catacombs Cleared","Clear the Shattered Catacombs.","journey","gold"],
    ["LS_CITADEL_PLATINUM","Dungeon Carnage Platinum","Clear all 15 Dungeon Carnage floors and escape the Blood Citadel.","platinum","platinum"],
    ["LS_SOLO_CHAMPION","Solo Dungeon Conqueror","Complete the C64 Dungeon Carnage campaign in Solo mode.","journey","gold"],
    ["LS_SPEEDRUN_45","Fast Loader","Complete the game in under 45 minutes.","journey","gold"],
    ["LS_NO_DEATH_VICTORY","One Life, Fifteen Floors","Clear all 15 Dungeon Carnage floors without dying.","journey","gold"],
    ["LS_FIRST_KILL","First Blood","Defeat your first enemy in a run.","combat","bronze"],
    ["LS_KILLS_10","Ten Down","Defeat 10 enemies in one run.","combat","bronze"],
    ["LS_KILLS_25","Dungeon Sweeper","Defeat 25 enemies in one run.","combat","silver"],
    ["LS_KILLS_50","Fifty Freed","Defeat 50 enemies in one run.","combat","silver"],
    ["LS_KILLS_100","Centurion","Defeat 100 enemies in one run.","combat","gold"],
    ["LS_CHAMPION_1","Champion Tamer","Defeat a champion enemy.","combat","bronze"],
    ["LS_CHAMPIONS_5","Champion Hunter","Defeat 5 champion enemies in one run.","combat","silver"],
    ["LS_CHAMPIONS_10","Champion of Champions","Defeat 10 champions in one run.","combat","gold"],
    ["LS_GUARDIAN_DOWN","Guardian Breaker","Defeat a floor Guardian.","combat","silver"],
    ["LS_SIGIL_WARDEN_DOWN","Warden Dismissed","Defeat a Sigil Warden.","combat","silver"],
    ["LS_NAMED_ENEMY_1","Name Remembered","Defeat a named enemy.","combat","bronze"],
    ["LS_NAMED_ENEMIES_5","Dossier Closer","Defeat 5 named enemies in one run.","combat","gold"],
    ["LS_SWORD_SWINGS_25","Blade Learner","Swing a melee weapon 25 times in one run.","combat","bronze"],
    ["LS_SWORD_SWINGS_100","SID Sabreur","Swing a melee weapon 100 times in one run.","combat","silver"],
    ["LS_SWORD_KILLS_10","Cutting Remarks","Defeat 10 enemies with melee attacks in one run.","combat","silver"],
    ["LS_GUN_KILLS_10","Straight Shooter","Defeat 10 enemies with firearms in one run.","combat","silver"],
    ["LS_HAZARD_KILL","Use the Scenery","Defeat an enemy by knocking it into a floor hazard.","combat","silver"],
    ["LS_VORTEX_KILL","Into the Vortex","On Solo floors 3–5, line up an enemy next to the purple spiral. Slash or shoot it into the vortex.","combat","gold"],
    ["LS_STALKER_BANISHED","No More Stalking","Break a Death Stalker’s ward and defeat it in combat.","combat","gold"],
    ["LS_BOUNTY_1","Bounty Claimed","Complete a floor Dungeon Bounty.","combat","silver"],
    ["LS_BOUNTIES_5","Bounty Grand Slam","Complete five Dungeon Bounties in one run.","combat","gold"],
    ["LS_MAIN_KEY_1","Key Claimed","Recover the required campaign Key on a key depth.","objectives","bronze"],
    ["LS_MAIN_KEYS_ALL","Domain Secured","Complete a campaign Key objective and open the route deeper.","objectives","silver"],
    ["LS_EXIT_SIGIL","Sigil Awakened","Recover an Exit Sigil.","objectives","silver"],
    ["LS_FLOOR_EXIT","Extraction Route","Reach an unlocked stairway to the next depth.","objectives","bronze"],
    ["LS_GENERATOR_1","Machine Breaker","Destroy a monster generator.","objectives","bronze"],
    ["LS_GENERATORS_ALL","Power Cut","Destroy every required generator on a floor.","objectives","silver"],
    ["LS_RESCUE_SCOUT","Nobody Left Behind","Rescue the trapped CCG Scout.","objectives","silver"],
    ["LS_OBJECTIVE_VARIETY","Mission Specialist","Complete three different main-objective types in one run.","objectives","gold"],
    ["LS_SECRET_1","Suspicious Wall","Find a secret route.","exploration","bronze"],
    ["LS_SECRETS_3","No Wall Is Safe","Find 3 secret routes in one run.","exploration","silver"],
    ["LS_SECRETS_10","Dungeon Surveyor","Find 10 secret routes in one run.","exploration","gold"],
    ["LS_MAP_75","Mostly Mapped","Map 75% of a floor.","exploration","bronze"],
    ["LS_MAP_100","Every Corner","Map 100% of a floor.","exploration","silver"],
    ["LS_ROOMS_25","Corridor Commuter","Enter 25 rooms in one run.","exploration","silver"],
    ["LS_CHEST_1","Lid Lifter","Open a chest.","exploration","bronze"],
    ["LS_CHESTS_10","Chest Inspector","Open 10 chests in one run.","exploration","silver"],
    ["LS_CHESTS_25","Vault Vacuum","Open 25 chests in one run.","exploration","gold"],
    ["LS_SHRINE_1","Risky Prayer","Use a shrine.","exploration","bronze"],
    ["LS_SHRINES_5","Dungeon Devotee","Use 5 shrines in one run.","exploration","silver"],
    ["LS_MEMORY_PUZZLE","Good Memory","Solve the Memory Tile Chamber.","exploration","silver"],
    ["LS_TORCH_PUZZLE","Four Flames","Solve the Torch Vault sequence.","exploration","silver"],
    ["LS_WEIGHT_BRIDGE","Travel Light","Cross and stabilise the rotten weight bridge.","exploration","silver"],
    ["LS_BOULDER_SURVIVOR","Rock and Run","Survive a Boulder Corridor.","exploration","silver"],
    ["LS_RARE_LOOT","Something Rare","Collect Sizzler, Gold Medal or Zzap! 97% loot.","collection","bronze"],
    ["LS_ZZAP_LOOT","Zzap! 97%","Collect a Zzap! 97% item.","collection","gold"],
    ["LS_GAME_PICKUP_1","Rescue Disk","Collect a C64 game pickup.","collection","bronze"],
    ["LS_GAME_PICKUPS_5","Five Saved Games","Collect 5 C64 game pickups in one run.","collection","silver"],
    ["LS_GAME_PICKUPS_10","Archive Haul","Collect 10 C64 game pickups in one run.","collection","gold"],
    ["LS_DEATH_CACHE","Back for More","Recover a death cache.","collection","silver"],
    ["LS_BURIED_CACHE","X Marks the Spot","Find a buried Treasure Map cache.","collection","silver"],
    ["LS_MIMIC","Chest Dentist","Defeat a Mimic.","rare_events","silver"],
    ["LS_TREASURE_BAT","Batting Average","Defeat a Treasure Bat before it escapes.","rare_events","silver"],
    ["LS_TAXMAN","Tax Rebate","Catch the Taxman.","rare_events","silver"],
    ["LS_ADVENTURER","Escort Service","Save a Lost Adventurer.","rare_events","silver"],
    ["LS_GOLDEN_ROOM","Golden Survivor","Survive a Golden Room.","rare_events","gold"],
    ["LS_MERCHANT","Window Shopper","Visit a wandering merchant’s shop.","rare_events","bronze"],
    ["LS_POTION_USED","Medic!","Use a restoration potion.","mastery","bronze"],
    ["LS_TORCH_USED","Light Fantastic","Light a torch.","mastery","bronze"],
    ["LS_TELEPORT_USED","Now You See Me","Use a teleport spell.","mastery","bronze"],
    ["LS_BANISHMENT_USED","Flask Force","Spend a Banishment charge to break a ward.","mastery","gold"],
    ["LS_LEVEL_5","Powering Up","Reach Level 5.","mastery","bronze"],
    ["LS_LEVEL_8","Power User","Reach Level 8.","mastery","silver"],
    ["LS_LEVEL_10","Double Figures","Reach Level 10.","mastery","gold"],
    ["LS_SCORE_5000","Score 5,000","Reach 5,000 score in one run.","mastery","bronze"],
    ["LS_SCORE_10000","Score 10,000","Reach 10,000 score in one run.","mastery","silver"],
    ["LS_SCORE_25000","Score 25,000","Reach 25,000 score in one run.","mastery","gold"],
    ["LS_SCORE_50000","Score 50,000","Reach 50,000 score in one run.","mastery","gold"],
    ["LS_ARMOUR_10","Tin Can Hero","Carry 10 armour points at once.","mastery","silver"],
    ["LS_ONE_HP_FLOOR","Skin of Your Teeth","Clear a floor while on exactly 1 HP.","mastery","gold"],
    ["LS_NO_DAMAGE_FLOOR","Untouched","Clear a floor without taking damage.","mastery","gold"],
    ["LS_NO_DEATH_FLOOR","Still Standing","Clear a floor without dying.","mastery","silver"],
    ["LS_EMPTY_AMMO_BLADE","Out of Ammo, Not Options","Swing a melee weapon with no ammunition left.","mastery","bronze"]
  ];
  const catalog=Object.freeze(rows.map(([key,name,description,category,rarity],index)=>Object.freeze({key,name,description,category,rarity,sort:index+1})));
  const byKey=new Map(catalog.map(item=>[item.key,item]));
  const PROFILE_RETRY_MS=60000,PROFILE_TICK_MS=2500;
  const state={earned:readEarned(),run:null,profileQueue:new Set(),profileSynced:new Set(),profileRejected:new Set(),syncing:false,profileRetryAt:0,profileLastError:"",panel:null,installed:false};

  function readEarned(){try{const value=JSON.parse(localStorage.getItem(STORAGE_KEY)||"{}");return value&&typeof value==="object"?value:{}}catch(_){return{}}}
  function saveEarned(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state.earned))}catch(_){}}
  function esc(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
  function campaign(){return typeof run!=="undefined"&&run&&!run.tutorialSandbox&&!run.specialMode}
  // Keep per-run progress in the checkpoint payload. A restored floor gets
  // its own baselines. Never carry counters across runs or practice rooms.
  function runState(){
    if(!run.badgeProgress)run.badgeProgress={floorDamage:0,floorDeaths:0,meleeSwings:0,meleeKills:0,gunKills:0,gamePickups:0,bounties:0,objectiveTypes:[]};
    return state.run=run.badgeProgress;
  }
  function recoverGraduation(){
    try{if(localStorage.getItem("ccg-lost-sizzler-tutorial-complete-v1")==="true")award("LS_TUTORIAL_GRADUATE",{silent:true})}catch(_){}
  }
  function earned(key){return Boolean(state.earned[key])}
  function award(key,{silent=false}={}){
    if(key!=="LS_TUTORIAL_GRADUATE"&&!campaign())return false;
    const item=byKey.get(key);if(!item||earned(key))return false;
    state.earned[key]={earnedAt:new Date().toISOString()};saveEarned();state.profileQueue.add(key);drainProfileQueue();renderPanel();
    if(!silent)try{showToast(item.rarity==="platinum"?"PLATINUM ACHIEVEMENT UNLOCKED":"ACHIEVEMENT UNLOCKED",`${item.name} — ${item.description}`,item.rarity==="platinum"?"cyan":"gold",item.rarity==="platinum"?11000:7600)}catch(_){}
    document.dispatchEvent(new CustomEvent("ccg:lost-sizzler-achievement",{detail:{...item}}));return true;
  }
  async function clientAndUser(){try{const client=await window.ccgSupabase?.getClient?.();if(!client)return null;const {data}=await client.auth.getSession();const user=data?.session?.user;if(!user)return null;return{client,user}}catch(_){return null}}
  function profileErrorText(error){return String(error?.message||error?.details||error?.hint||error?.code||"").trim()}
  function permanentProfileError(error){const text=profileErrorText(error).toLowerCase();return text.includes("unknown lost sizzler achievement")||text.includes("unknown dungeon carnage achievement")||text.includes("invalid achievement")}
  async function drainProfileQueue({force=false}={}){
    if(state.syncing||!state.profileQueue.size)return;
    const now=Date.now();if(!force&&now<state.profileRetryAt)return;
    state.syncing=true;
    try{
      const auth=await clientAndUser();if(!auth){state.profileRetryAt=now+PROFILE_RETRY_MS;return}
      for(const key of [...state.profileQueue]){
        if(!byKey.has(key)||state.profileRejected.has(key)){state.profileQueue.delete(key);continue}
        const {error}=await auth.client.rpc("award_lost_sizzler_achievement",{target_badge_key:key});
        if(error){
          state.profileLastError=profileErrorText(error);
          if(permanentProfileError(error)){
            state.profileRejected.add(key);state.profileQueue.delete(key);continue;
          }
          state.profileRetryAt=Date.now()+PROFILE_RETRY_MS;break;
        }
        state.profileQueue.delete(key);state.profileSynced.add(key);state.profileLastError="";state.profileRetryAt=0;
      }
    }catch(error){state.profileLastError=profileErrorText(error);state.profileRetryAt=Date.now()+PROFILE_RETRY_MS}
    finally{state.syncing=false}
  }
  function queueAllEarned(){for(const key of Object.keys(state.earned))if(byKey.has(key)&&!state.profileSynced.has(key)&&!state.profileRejected.has(key))state.profileQueue.add(key);drainProfileQueue()}

  function checkSnapshot(){
    if(!campaign()||typeof p1==="undefined"||!p1||!host)return;const s=runState(),r=run.stats||{};
    if(r.kills>=1)award("LS_FIRST_KILL");if(r.kills>=10)award("LS_KILLS_10");if(r.kills>=25)award("LS_KILLS_25");if(r.kills>=50)award("LS_KILLS_50");if(r.kills>=100)award("LS_KILLS_100");
    if(r.champions>=1)award("LS_CHAMPION_1");if(r.champions>=5)award("LS_CHAMPIONS_5");if(r.champions>=10)award("LS_CHAMPIONS_10");if(r.namedDefeats>=1)award("LS_NAMED_ENEMY_1");if(r.namedDefeats>=5)award("LS_NAMED_ENEMIES_5");
    if(s.meleeSwings>=25)award("LS_SWORD_SWINGS_25");if(s.meleeSwings>=100)award("LS_SWORD_SWINGS_100");if(s.meleeKills>=10)award("LS_SWORD_KILLS_10");if(s.gunKills>=10)award("LS_GUN_KILLS_10");
    if(r.secrets>=1)award("LS_SECRET_1");if(r.secrets>=3)award("LS_SECRETS_3");if(r.secrets>=10)award("LS_SECRETS_10");if(r.rooms>=25)award("LS_ROOMS_25");if(r.chests>=1)award("LS_CHEST_1");if(r.chests>=10)award("LS_CHESTS_10");if(r.chests>=25)award("LS_CHESTS_25");if(r.shrines>=1)award("LS_SHRINE_1");if(r.shrines>=5)award("LS_SHRINES_5");
    if(r.deathCachesRecovered>=1)award("LS_DEATH_CACHE");if(s.gamePickups>=1)award("LS_GAME_PICKUP_1");if(s.gamePickups>=5)award("LS_GAME_PICKUPS_5");if(s.gamePickups>=10)award("LS_GAME_PICKUPS_10");
    if((p1.level||1)>=5)award("LS_LEVEL_5");if((p1.level||1)>=8)award("LS_LEVEL_8");if((p1.level||1)>=10)award("LS_LEVEL_10");if(Number(score||0)>=5000)award("LS_SCORE_5000");if(Number(score||0)>=10000)award("LS_SCORE_10000");if(Number(score||0)>=25000)award("LS_SCORE_25000");if(Number(score||0)>=50000)award("LS_SCORE_50000");if(Number(p1.armor||0)>=10)award("LS_ARMOUR_10");
    const exploredSet=typeof explored!=="undefined"?explored.get(p1.id):null,pct=exploredSet&&world?PGR.roomCompletion(exploredSet,world):0;if(pct>=.75)award("LS_MAP_75");if(pct>=1)award("LS_MAP_100");
    if(host.objective?.type==="keys"&&host.keysCollected>0){
      award("LS_MAIN_KEY_1");
      if(host.objective.complete&&host.exitOpen)award("LS_MAIN_KEYS_ALL");
    }
    if(host.exitSigilCollected)award("LS_EXIT_SIGIL");
    if(r.generators>0)award("LS_GENERATOR_1");
    if(host.objective?.type==="generators"&&host.generators?.length&&host.generators.every(g=>!g.alive))award("LS_GENERATORS_ALL");
    if(host.rescue?.rescued)award("LS_RESCUE_SCOUT");
    if(host.memoryPuzzle?.solved)award("LS_MEMORY_PUZZLE");
    if(host.sequenceTorchPuzzle?.solved)award("LS_TORCH_PUZZLE");
    if(host.weightBridge?.crossed&&host.weightBridge.stabilized)award("LS_WEIGHT_BRIDGE");
    if(p1.torchMs>0)award("LS_TORCH_USED");
  }
  function floorCleared(){
    if(!campaign())return;
    checkSnapshot();
    const s=runState(),floor=run.floor;
    if(floor>=1&&floor<=5)award(`LS_FLOOR_${floor}`);
    if(floor<C.maxFloors)award("LS_FLOOR_EXIT");
    if(Number(p1?.health||0)===1)award("LS_ONE_HP_FLOOR");if(Number(run.stats?.damageTaken||0)===s.floorDamage)award("LS_NO_DAMAGE_FLOOR");if(Number(run.stats?.deaths||0)===s.floorDeaths)award("LS_NO_DEATH_FLOOR");
    const type=host?.objective?.type;
    if(type&&!s.objectiveTypes.includes(type))s.objectiveTypes.push(type);
    if(s.objectiveTypes.length>=3)award("LS_OBJECTIVE_VARIETY");
  }
  function runCompleted(){
    if(run?.campaignComplete!==true)return;award("LS_CITADEL_PLATINUM");
    if(playMode==="solo")award("LS_SOLO_CHAMPION");
    if(run.elapsed>0&&run.elapsed<45*60*1000)award("LS_SPEEDRUN_45");if(Number(run.stats?.deaths||0)===0)award("LS_NO_DEATH_VICTORY");
  }
  function bountyCompleted(){
    if(!campaign())return;
    const s=runState();
    if(s.lastBountyFloor===run.floor)return;
    s.lastBountyFloor=run.floor;
    award("LS_BOUNTY_1");
    if(++s.bounties>=5)award("LS_BOUNTIES_5");
  }
  function noteLoot(loot){
    const rarity=loot?.weapon?.rarity||loot?.rarity;
    if(["SIZZLER","GOLD MEDAL","ZZAP! 97%"].includes(rarity))award("LS_RARE_LOOT");
    if(rarity==="ZZAP! 97%")award("LS_ZZAP_LOOT");
  }
  function installHooks(){
    if(state.installed)return;state.installed=true;
    if(typeof beginRun==="function"){const original=beginRun;beginRun=function beginRunV129Achievements(){
      state.run={floorDamage:0,floorDeaths:0};const result=original.apply(this,arguments);
      if(result===true&&campaign())award("LS_FIRST_RUN");
      return result;
    }}
    if(typeof startWorld==="function"){const original=startWorld;startWorld=function startWorldV129Achievements(){
      const result=original.apply(this,arguments);
      if(result!==false&&campaign()){
        const s=runState();
        s.floorDamage=Number(run.stats?.damageTaken||0);s.floorDeaths=Number(run.stats?.deaths||0);
      }
      return result;
    }}
    if(typeof floorComplete==="function"){const original=floorComplete;floorComplete=function floorCompleteV129Achievements(){
      const before=run,wasCleared=before?.floorComplete,result=original.apply(this,arguments);
      if(run===before&&!wasCleared&&run?.floorComplete)floorCleared();
      return result;
    }}
    if(typeof endRun==="function"){const original=endRun;endRun=function endRunV129Achievements(){
      const result=original.apply(this,arguments);runCompleted();return result;
    }}
    if(typeof openShop==="function"){const original=openShop;openShop=function(shop){
      const result=original.apply(this,arguments);
      if(shop?.wanderingMerchant&&shop.active&&activeShop===shop&&mode==="shop")award("LS_MERCHANT");
      return result;
    }}
    if(typeof damageEnemy==="function"){const original=damageEnemy;damageEnemy=function damageEnemyV129Achievements(enemy){
      const was=enemy?.alive,result=original.apply(this,arguments);
      if(campaign()&&was&&!enemy.alive){
        if(enemy.guardian&&!enemy.sigilDefender&&!enemy.exitWarden)award("LS_GUARDIAN_DOWN");
        if(enemy.exitWarden)award("LS_SIGIL_WARDEN_DOWN");
        if(enemy.mimicEnemy)award("LS_MIMIC");
        if(enemy.treasureBat)award("LS_TREASURE_BAT");
        if(enemy.taxman)award("LS_TAXMAN");
        if(enemy._ccgHazardResolving)award("LS_HAZARD_KILL");
        if(enemy._ccgVortexKill)award("LS_VORTEX_KILL");
      }
      return result;
    }}
    if(typeof applyItem==="function"){const original=applyItem;applyItem=function(item,player){
      const result=original.apply(this,arguments);
      if(campaign()&&player&&item&&result!==false&&!item.carriedItem){
        if(item.kind==="game"){runState().gamePickups++;checkSnapshot()}
        if(item.kind!=="loot")noteLoot(item);
      }
      return result;
    }}
    if(typeof applyLoot==="function"){const original=applyLoot;applyLoot=function(loot,player){
      const result=original.apply(this,arguments);
      if(player&&result!==false)noteLoot(loot);
      return result;
    }}
    for(const [name,kind] of [["usePotion","potion"],["useUtility","torch"],["useTeleport","teleport"],["useInventorySlot",null]]){
      const original=window[name];if(typeof original!=="function")continue;
      window[name]=function(player,index){
        const item=kind||player?.inventory?.[index]?.kind;
        const key={potion:"LS_POTION_USED",torch:"LS_TORCH_USED",teleport:"LS_TELEPORT_USED"}[item];
        if(!key||!player||!campaign())return original.apply(this,arguments);
        const before=PGR.inventoryKindCount(player,item),result=original.apply(this,arguments);
        if(result!==false&&PGR.inventoryKindCount(player,item)<before)award(key);
        return result;
      };
    }
    window.addEventListener("ccg:dungeon-inventory-changed",event=>{
      if(event.detail?.kind==="banishment"&&event.detail.source==="ward-break")award("LS_BANISHMENT_USED");
    });
  }
  function meleeSwing(player){
    if(!campaign()||!player)return;
    const n=++runState().meleeSwings;
    if(player.mana===0)award("LS_EMPTY_AMMO_BLADE");
    if(n===25||n===100)checkSnapshot();
  }
  // A projectile can land after a weapon change. Attribute the lethal hit
  // to the impact itself, never to the most recent button press.
  function weaponKill(kind){
    if(!campaign())return;
    const s=runState();
    if(kind==="melee"&&++s.meleeKills===10)award("LS_SWORD_KILLS_10");
    if(kind==="gun"&&++s.gunKills===10)award("LS_GUN_KILLS_10");
  }

  function categoryName(value){return({journey:"Journey",combat:"Combat",objectives:"Objectives",exploration:"Exploration",collection:"Collection",rare_events:"Rare Events",mastery:"Mastery",platinum:"Platinum"})[value]||"Achievement"}
  function ensureUi(){
    if(state.panel?.isConnected)return;const secondary=document.querySelector("#menu .secondary-menu"),system=document.querySelector(".system-buttons"),area=document.querySelector(".game-area")||document.body;if(!secondary||!area)return;
    const button=document.createElement("button");button.id="lost-sizzler-achievements-btn";button.type="button";button.textContent="Achievements";secondary.insertBefore(button,secondary.firstChild);
    const quick=button.cloneNode(true);quick.id="lost-sizzler-achievements-quick";quick.className="sound-toggle";quick.textContent="BADGES";system?.appendChild(quick);
    const panel=document.createElement("div");panel.id="lost-sizzler-achievements";panel.className="overlay hidden";panel.innerHTML='<div class="panel ls-achievements-panel"><div class="ls-achievements-head"><div><span>DUNGEON CARNAGE</span><h2>Achievements</h2><p id="ls-achievements-progress"></p></div><button type="button" data-achievements-close>Close</button></div><div class="ls-achievements-grid" id="ls-achievements-grid"></div></div>';area.appendChild(panel);state.panel=panel;
    const open=()=>{recoverGraduation();checkSnapshot();renderPanel();panel.classList.remove("hidden");try{input?.clear?.()}catch(_){}};const close=()=>panel.classList.add("hidden");button.addEventListener("click",open);quick.addEventListener("click",open);panel.querySelector("[data-achievements-close]").addEventListener("click",close);panel.addEventListener("click",event=>{if(event.target===panel)close()});renderPanel();
  }
  function renderPanel(){
    const grid=document.getElementById("ls-achievements-grid"),progress=document.getElementById("ls-achievements-progress");if(!grid||!progress)return;const total=catalog.length,count=catalog.filter(item=>earned(item.key)).length;progress.textContent=`${count} / ${total} unlocked${count===total?" — complete collection!":""}`;
    grid.innerHTML=catalog.map(item=>{const unlocked=earned(item.key),date=state.earned[item.key]?.earnedAt;return`<article class="ls-achievement ${unlocked?"earned":"locked"} ${item.rarity}"><span class="ls-achievement-mark">${item.rarity==="platinum"?"★":unlocked?"✓":"◆"}</span><div><small>${esc(categoryName(item.category))} · ${esc(item.rarity)}</small><h3>${esc(item.name)}</h3><p>${esc(item.description)}</p><em>${unlocked?`Earned ${esc(new Date(date).toLocaleDateString("en-GB"))}`:"Not earned"}</em></div></article>`}).join("");
  }
  const style=document.createElement("style");style.id="lost-sizzler-achievements-style";style.textContent=`
    .ls-achievements-panel{width:min(1040px,96vw)!important;max-height:92dvh;overflow:auto}.ls-achievements-head{display:flex;align-items:flex-start;justify-content:space-between;gap:18px;position:sticky;top:0;z-index:2;padding:4px 0 14px;background:#090611}.ls-achievements-head span{color:#6cecff;font-size:.72rem;letter-spacing:.16em;font-weight:900}.ls-achievements-head h2{margin:4px 0}.ls-achievements-head p{margin:0;color:#ffd85a}.ls-achievements-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(265px,1fr));gap:9px}.ls-achievement{display:grid;grid-template-columns:42px 1fr;gap:10px;padding:11px;border:1px solid rgba(255,255,255,.13);background:rgba(8,6,14,.78);text-align:left}.ls-achievement.locked{opacity:.52}.ls-achievement.earned{border-color:rgba(255,216,90,.55)}.ls-achievement.platinum{border-color:#b9f5ff;background:linear-gradient(135deg,rgba(108,236,255,.18),rgba(255,255,255,.07));box-shadow:0 0 22px rgba(108,236,255,.16)}.ls-achievement-mark{display:grid;place-items:center;width:38px;height:38px;border:1px solid currentColor;border-radius:50%;color:#ffd85a;font-size:20px}.ls-achievement.platinum .ls-achievement-mark{color:#dffcff}.ls-achievement small{color:#6cecff;text-transform:uppercase}.ls-achievement h3{margin:3px 0;color:#fff;font-size:.95rem}.ls-achievement p{margin:0;color:#c9c1d2;font-size:.78rem;line-height:1.35}.ls-achievement em{display:block;margin-top:6px;color:#72ff9b;font-size:.68rem;font-style:normal}@media(max-width:620px){.ls-achievements-grid{grid-template-columns:1fr}.ls-achievements-head{position:static}}
  `;document.head.appendChild(style);

  installHooks();recoverGraduation();ensureUi();queueAllEarned();const timer=setInterval(()=>{ensureUi();checkSnapshot();if(state.profileQueue.size&&Date.now()>=state.profileRetryAt)drainProfileQueue()},PROFILE_TICK_MS);window.addEventListener("online",()=>{state.profileRetryAt=0;drainProfileQueue({force:true})});window.addEventListener("pagehide",()=>clearInterval(timer),{once:true});
  window.CCGLostSizzlerAchievementsV129={catalog,state,award,earned,renderPanel,checkSnapshot,bountyCompleted,meleeSwing,weaponKill};
})();
