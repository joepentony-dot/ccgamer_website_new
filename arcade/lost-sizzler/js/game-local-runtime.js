function hostEnemyStep(dt){
  if(run?.tutorialSandbox&&world?.r413Training&&r491InBriefing(p1))return;
  const difficulty=PGR.difficulty(run),dm=difficulty.enemyDamage,tempo=Math.max(.55,Math.min(1.25,Number(difficulty.enemyTempo||1)));
  // R481: only actual local HP loss can restore a Blood Leech. Armour,
  // charm, invulnerability and a nonlocal target cannot create free healing.
  const impact=(e,target,power)=>{power=Math.max(1,Math.round(power*dm*(e.namedDamageScale||1)));const source=isDeathStalkerEnemy(e)?"Death Stalker":e.follower?.name||window.CCGDungeonEnemyIdentity?.label?.(e,{floor:Number(run?.floor||e.v142Floor||1)})||e.championName||e.kind,lp=findLocal(target.id);if(lp){const before=lp.health;hurtPlayer(lp,power,false,source);const lost=Math.max(0,before-lp.health);if(lost>0&&lp.health>0&&mode==="playing")knockPlayerAway(lp,e);return lost}return 0};
  A.stepEnemies(host,world.map,allPlayers(),Number(dt||0)*tempo,{
    shoot:s=>{s.power=Math.max(1,Math.round((s.power||1)*dm*(s.damageScale||1)));spawnEnemyShot(s)},
    melee:impact,drainBite:impact,
    // Only a successful local, nonlethal hit can drain energy. Never take
    // the last four reserve units, and never affect a remote or dead player.
    siphon:(e,target,power)=>{const lost=impact(e,target,power),lp=findLocal(target.id);if(lost>0&&lp&&lp.health>0&&mode==="playing"&&Number.isFinite(lp.mana)&&lp.mana>4){const drain=Math.min(2,lp.mana-4);lp.mana-=drain;lp.ammoFlashMs=C.player.ammoFlashMs;floatText(lp.x,lp.y,"ENERGY -"+drain,P.cyan);sync()}return lost},
    // R492: damage and light loss share the authoritative local damage owner.
    // Never consume spare torches, extinguish the last five seconds or drain a nonlocal/dead/protected player.
    lanternDrain:(e,target,power)=>{const lp=findLocal(target.id);if(!lp||!Number.isFinite(lp.torchMs)||lp.torchMs<=5000)return 0;const lost=impact(e,target,power);if(lost>0&&lp.health>0&&mode==="playing"&&Number.isFinite(lp.torchMs)&&lp.torchMs>5000){const drain=Math.min(5000,lp.torchMs-5000);lp.torchMs-=drain;floatText(lp.x,lp.y,"LIGHT -"+(drain/1000).toFixed(1)+"s",P.gold);sync()}return lost},
    notice:(html,sound,source)=>{const goblinEvent=Boolean(source?.treasureGoblin),audible=goblinEvent||Boolean(source&&localPlayers().some(p=>visibleTo(p,source.x,source.y)));if(audible){if(sound)S.sfx(sound);say(html,sound==="flame"?"red":"gold");if(goblinEvent){const escaped=Boolean(source.treasureGoblinEscaped),title=escaped?"TREASURE GOBLIN ESCAPED":"TREASURE GOBLIN SPOTTED",detail=escaped?"The goblin got away with its loot.":"Catch the goblin before the escape timer expires.";if(!window.CCGLostSizzlerV141LandingNotificationPolish?.showMajor?.(title,detail,escaped?"red":"gold",8000))showToast(title,detail,escaped?"red":"gold",8000)}}},
    alert:(e,state,reason)=>{const seenHere=localPlayers().some(p=>visibleTo(p,e.x,e.y));if(state==="alert"&&seenHere){S.sfx("alert");floatText(e.x,e.y,"!",P.red);if(reason==="room"&&Math.random()<.18)say(`<strong>ROOM ALERT.</strong> ${e.follower?.name||window.CCGDungeonEnemyIdentity?.label?.(e,{floor:Number(run?.floor||e.v142Floor||1)})||e.championName||"Something"} has spotted you.`,"red")}if(state==="search"&&seenHere)S.sfx("search")}
  },world)
}
function onHit(p){if(!p?.enemyId)return;const e=host.enemies.find(x=>x.id===p.enemyId&&x.alive);if(e){const attacker=findLocal(p.owner)||p1;if(p.element==="physical"&&Math.hypot(Number(attacker.x)-Number(e.x),Number(attacker.y)-Number(e.y))>2.25)return;if(p.source)A.alertEnemy(e,p.source.x,p.source.y);damageEnemy(e,Math.max(1,Math.min(8,Number(p.power||1))),p.element||"energy",attacker)}}
function elementalDamage(e,power,element){if(!e.weakness)return power;if(e.weakness===element)return Math.ceil(power*1.75);return power}
function isDeathStalkerEnemy(e){return Boolean(e?.deathStalker&&e?.voidStalker)}
const ENEMY_LABELS={spider:"Dustweb Spider",skeleton:"Crypt Skeleton",knight:"Archive Knight",scout:"Archive Scout",hunter:"Citadel Hunter",ambusher:"Shadow Ambusher",guard:"Vault Guard",charger:"Dungeon Charger",ranger:"Archive Ranger",root:"Root Caster",cook:"Dungeon Cook",firebreather:"Firebreather",ghost:"Archive Ghost",champion:"Citadel Champion",treasure:"Treasure Goblin"};
function enemyDefeatIdentity(e){
  if(e===host?.stalker)return{key:"count-loadula",name:C.stalker.name||"Count Veyr",kind:"stalker",initials:"CV",avatar:C.logoFallback,named:true};
  if(e?.follower){const f=e.follower,name=f.name||"Named Enemy";return{key:`named:${name}`,name,kind:f.kind||e.kind||"named",initials:f.initials||name.slice(0,2).toUpperCase(),avatar:OVERRIDES.images?.namedEnemies?.[name]||f.avatar||C.logoFallback,named:true}}
  if(isDeathStalkerEnemy(e))return{key:"death-stalker",name:"Death Stalker",kind:"stalker",initials:"DS",avatar:"",named:false};
  if(e?.horrorCreature)return{key:"archive-wraith",name:"Archive Wraith",kind:"ghost",initials:"AW",avatar:"",named:false};
  if(e?.exitWarden)return{key:"sigil-warden",name:e.championName||"Sigil Warden",kind:"warden",initials:"SW",avatar:"",named:false};
  // R401: boss identity must win over the generic champion/guardian branches.
  if(e?.r114GrotesqueBoss){
    const floor=Math.max(1,Math.min(15,Math.floor(Number(e.r114BossFloor||run?.floor)||1))),name=String(e.r114BossName||e.championName||`Floor ${floor} Boss`);
    return{key:`boss:${floor}`,name,kind:e.kind||"guardian",bossFloor:floor,initials:name.split(/\s+/).map(x=>x[0]).join("").slice(0,3).toUpperCase(),avatar:"",named:false};
  }
  if(e?.championName){const name=window.CCGDungeonEnemyIdentity?.label?.(e)||e.championName;return{key:`champion:${e.championName}`,name,kind:e.kind||"champion",initials:name.split(/\s+/).map(x=>x[0]).join("").slice(0,3).toUpperCase(),avatar:"",named:false}}
  if(e?.guardian){const name=window.CCGDungeonEnemyIdentity?.label?.(e,{guardianName:"Floor Guardian"})||"Floor Guardian";return{key:"citadel-guardian",name,kind:"guardian",initials:name.split(/\s+/).map(x=>x[0]).join("").slice(0,3).toUpperCase(),avatar:"",named:false};}
  if(e?.treasureGoblin)return{key:"treasure-goblin",name:"Treasure Goblin",kind:"treasure",initials:"TG",avatar:"",named:false};
  const kind=e?.kind||"enemy",role=String(e?.r299Role||"");
  const specialist=kind==="knight"&&role==="shield"?"Shield Knight":kind==="hunter"&&role==="vanguard"?"Vanguard":kind==="scout"&&role==="alarm"?"Alarm Scout":kind==="ranger"&&role==="skirmisher"?"Skirmisher":kind==="ghost"&&role==="wraith"?"Wraith":kind==="hexMage"?"Hex Mage":kind==="berserker"?"Berserker":kind==="bombardier"?"Bombardier":"";
  if(specialist)return{key:`specialist:${kind}:${role||"base"}`,name:specialist,kind,role,initials:specialist.split(/\s+/).map(x=>x[0]).join("").slice(0,3).toUpperCase(),avatar:"",named:false};
  const name=window.CCGDungeonEnemyIdentity?.label?.(e,{floor:Number(run?.floor||e?.v142Floor||1)})||ENEMY_LABELS[kind]||kind.replace(/(^|[-_])\w/g,m=>m.replace(/[-_]/,"").toUpperCase());return{key:`kind:${kind}`,name,kind,initials:name.split(/\s+/).map(x=>x[0]).join("").slice(0,3).toUpperCase(),avatar:"",named:false}
}
function recordEnemyDefeat(e,attacker,displayName=""){
  if(!run||!e)return;run.enemyDefeats=Array.isArray(run.enemyDefeats)?run.enemyDefeats:[];const identity=enemyDefeatIdentity(e);let row=run.enemyDefeats.find(x=>x.key===identity.key);
  if(!row){row={...identity,count:0,killers:[],floors:[]};run.enemyDefeats.push(row)}else if(!identity.key.startsWith("kind:")){Object.assign(row,identity)}row.count++;
  const killerId=String(attacker?.id||displayName||"dungeon"),killerName=String(attacker?.name||displayName||"The Dungeon");let killer=row.killers.find(x=>x.id===killerId);if(!killer){killer={id:killerId,name:killerName,count:0};row.killers.push(killer)}killer.count++;
  const floor=Math.max(1,Number(run.floor||1));let floorRow=row.floors.find(x=>x.floor===floor);if(!floorRow){floorRow={floor,count:0};row.floors.push(floorRow)}floorRow.count++
}
function bridgeThiefRecoveryCells(player,bridge){
  if(!player||!world?.map||!Number.isInteger(Number(player.x))||!Number.isInteger(Number(player.y)))return [];
  const origin=bridge.thiefRecoveryOrigin||player;
  const q=[{x:Number(player.x),y:Number(player.y)}],seen=new Set([player.x+","+player.y]);
  const walk=(x,y)=>typeof W.playerWalkable==="function"?W.playerWalkable(world.map,x,y,host):W.walkable(world.map,x,y,host);
  // The bridge's pit never becomes traversable, even after its temporary
  // replacement is deployed. Only the bridge span itself changes state.
  // W.playerWalkable checks terrain and doors, not this floor's special pit.
  const blocked=[...(bridge.pitTiles||[]),...(bridge.collapsed&&!bridge.rebuilt?bridge.bridgeTiles||[]:[])],
    inaccessible=new Set(blocked.map(cell=>cell.x+","+cell.y)),footprint=SYS.lootForbiddenCells(host,bridge);
  for(let i=0;i<q.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=q[i].x+dx,y=q[i].y+dy,key=x+","+y;
    if(seen.has(key)||inaccessible.has(key)||!walk(x,y))continue;
    seen.add(key);q.push({x,y});
  }
  const occupied=(p,rows,active)=>Array.isArray(rows)&&rows.some(row=>row&&active(row)&&row.x===p.x&&row.y===p.y);
  const players=typeof localPlayers==="function"?localPlayers():[player];
  return q.filter(p=>
    !inaccessible.has(p.x+","+p.y)&&!footprint.has(p.x+","+p.y)&&walk(p.x,p.y)&&
    !occupied(p,players,()=>true)&&
    !occupied(p,host.enemies,e=>e.alive===true)&&
    !occupied(p,[host.guardian,host.stalker,host.rescue,host.trader],e=>e.alive!==false&&!e.rescued&&!e.permanentlyBanished)&&
    !occupied(p,host.items,e=>e.active!==false)&&
    !occupied(p,host.chests,e=>e.active!==false)&&
    !occupied(p,host.deathCaches,e=>e.active!==false)&&
    !occupied(p,host.generators,e=>e.alive===true)&&
    !occupied(p,host.switches,e=>e.active!==false)&&
    !occupied(p,host.shrines,e=>e.active!==false)&&
    !occupied(p,host.shops,e=>e.active!==false)
  ).sort((u,v)=>{
    const a=Math.abs(u.x-origin.x)+Math.abs(u.y-origin.y),b=Math.abs(v.x-origin.x)+Math.abs(v.y-origin.y);
    return a-b||u.y-v.y||u.x-v.x;
  });
}
function recoverBridgeThiefStash(e=null,attacker=p1){
  const bridge=host?.weightBridge;if(!bridge)return null;
  const first=Boolean(e?.bridgeThief&&e.id===bridge.thiefId&&!bridge.thiefDefeated);
  if(e&&!first)return null;
  if(!first&&(!bridge.thiefDefeated||!Array.isArray(bridge.stolenItems)||!bridge.stolenItems.length))return null;
  const now=Date.now();if(!first&&now<Number(bridge.thiefRecoveryRetryAt||0))return null;
  if(first){
    bridge.thiefDefeated=true;bridge.thiefRecoveryOrigin={x:e.x,y:e.y};
    bridge.recoveredItemCount=0;bridge.recoveredToInventory=0;bridge.recoveredOverflow=0;
    score+=750;S.sfx("pickup");burst(e.x,e.y,P.gold,28,1.6);ring(e.x,e.y,P.gold,44);
  }
  const player=attacker||p1,stolen=Array.isArray(bridge.stolenItems)?bridge.stolenItems:[],
    cells=bridgeThiefRecoveryCells(player,bridge),pending=[];
  let returned=0,dropped=0;
  for(const row of stolen){
    const item={...(row?.carriedItem||{})},qty=Math.max(1,Math.floor(Number(item.qty)||1));
    if(first)bridge.recoveredItemCount+=qty;
    if(player&&PGR.inventoryCanAdd(player,item)&&PGR.inventoryAdd(player,item)){
      bridge.recoveredToInventory+=qty;returned+=qty;continue;
    }
    const spot=cells.shift();
    if(!spot){pending.push(row);continue}
    const original=(host.items||[]).find(i=>i?.id===row?.id);
    const floorItem=original||{...row,id:"bridge-recovered-"+bridge.thiefId+"-"+String(bridge.recoveredOverflow)};
    Object.assign(floorItem,{x:spot.x,y:spot.y,active:true,bridgeStolen:false,bridgeRecovered:true,
      carriedItem:{...item},title:"RECOVERED "+String(item.name||item.short||item.kind||"ITEM").toUpperCase()});
    if(!original)host.items.push(floorItem);
    bridge.recoveredOverflow++;dropped++;
  }
  bridge.stolenItems=pending;
  bridge.pendingStolenItemCount=pending.reduce((n,row)=>n+Math.max(1,Math.floor(Number(row?.carriedItem?.qty)||1)),0);
  bridge.thiefRecoveryRetryAt=now+750; // absolute time survives JSON save/resume
  if(first||returned||dropped){
    host.revision++;
    const message=bridge.recoveredItemCount
      ?returned+" item(s) returned to inventory, "+dropped+" overflow stack(s) safely placed"+
        (bridge.pendingStolenItemCount?"; "+bridge.pendingStolenItemCount+" item(s) held for later recovery":"")+
        (first?". +750 score.":".")
      :"He had no stolen stash. +750 score.";
    showToast(first?"DUNGEON THIEF CAUGHT":"STOLEN ITEMS RECOVERED",message,"gold",11000);
    try{updateQuests()}catch(_){}
  }
  return{totalQty:bridge.recoveredItemCount,recoveredQty:returned,dropped,pending:bridge.pendingStolenItemCount};
}
const r302ImpactOrigins=new WeakMap();
function r302ShieldActor(e){
  return Boolean(e?.alive&&e.r299Role==="shield"&&e.kind==="knight"&&/^e\d+$/.test(String(e.id||""))&&!e.follower&&!e.guardian&&!e.keyGuardian&&!e.champion&&!e.championName&&!e.ccgBoss&&!e.exitWarden&&!e.sigilDefender&&!e.r115TrialTarget&&!e.deathStalker&&!e.voidStalker&&!e.bridgeThief&&!e.timedHunter&&!e.arenaId&&!e.treasureGoblin);
}
function r302ShieldBlock(e,power,element,origin){
  if(!r302ShieldActor(e)||!origin||!["physical","energy","fire","shock","ice","poison"].includes(element)||!Number.isFinite(power)||power<=0||!(e.r302ShieldCharges>0)||Number(e.hitStunMs||0)>0)return false;
  const dx=Number(origin.x),dy=Number(origin.y),fx=Number(e.facing?.x)||0,fy=Number(e.facing?.y)||0,len=Math.hypot(dx,dy)*Math.hypot(fx,fy);
  return Number.isFinite(len)&&len>0&&(dx*fx+dy*fy)/len>=.7071067;
}
// R482: the beetle's closed carapace reduces verified non-fire elemental
// player shots, never negates them. Melee, fire and hazards retain full
// damage. The shell opens for the attack and recovery window.
function r482ShellPower(e,power,element,origin){
  if(!e?.alive||e.kind!=="shellbackBeetle"||!/^e\d+$/.test(String(e.id||""))||e.follower||e.guardian||e.keyGuardian||e.exitWarden||e.sigilDefender||e.champion||e.championName||e.ccgBoss||e.deathStalker||e.voidStalker||e.bridgeThief||e.timedHunter||e.arenaId||e.r115Trial||e.r115TrialTarget||e.treasureGoblin||(e.r482ShellOpenMs>0||e.r482WindupMs>0)||!origin||!Number.isFinite(origin.x)||!Number.isFinite(origin.y)||Math.hypot(origin.x,origin.y)===0||!["energy","shock","ice","poison"].includes(element)||!Number.isFinite(power)||power<=0)return power;
  return Math.max(1,Math.ceil(power/2));
}
// Only verified direct player contact or projectile owners may supply an
// impact vector. Consume it once inside damageEnemy; recursive hazard damage
// and old wrappers using positional arguments cannot inherit it.
function r302PlayerImpact(e,power,element,attacker,origin){
  if(!e||!attacker)return damageEnemy(e,power,element,attacker);
  r302ImpactOrigins.set(e,origin);
  try{return damageEnemy(e,power,element,attacker)}finally{r302ImpactOrigins.delete(e)}
}
function damageEnemy(e,power,element="energy",attacker=p1){
  if(!e?.alive)return;
  // A finite directional shield is an ordinary actor trait, not armour or
  // an invulnerable named boss. Side/rear hits and non-player hazards bypass.
  const impactOrigin=r302ImpactOrigins.get(e);r302ImpactOrigins.delete(e);
  if(r302ShieldBlock(e,power,element,impactOrigin)){
    e.r302ShieldCharges--;e.flash=120;e.hpBarMs=1300;host.revision++;
    S.sfx("armour");ring(e.x,e.y,P.blue,15);floatText(e.x,e.y,e.r302ShieldCharges?"SHIELD BLOCK":"SHIELD BROKEN",P.cyan);return;
  }
  if(isDeathStalkerEnemy(e)){
    // A sealed Warden still repels every real hit. Only the repeated advisory
    // audio/floater/toast is throttled; immunity, knockback and hit feedback
    // (flash/HP bar) remain authoritative on every projectile.
    e.flash=220;e.hpBarMs=1400;e.hitStunMs=220;knockEnemyAway(e,attacker);
    const now=performance.now(),last=Number(e._ccgSealedWardNoticeAt);
    if(!Number.isFinite(last)||now<last||now-last>=1600){
      e._ccgSealedWardNoticeAt=now;
      S.sfx("stalker");floatText(e.x,e.y,"KNOCKED BACK",P.purple);
      showToast("DEATH STALKER — INDESTRUCTIBLE","Weapons can repel it but cannot damage it. Collect Banishment Essence, distil a Flask at an Alchemist, then press B in range.","red",8500);
    }
    return
  }
  const shellPower=r482ShellPower(e,power,element,impactOrigin);
  if(shellPower!==power){power=shellPower;S.sfx("armour");floatText(e.x,e.y,"SHELL REDUCES HIT",P.cyan)}
  power=elementalDamage(e,power,element);e.flash=160;e.hpBarMs=2800;e.hitStunMs=Math.max(e.hitStunMs||0,C.enemy.hitStunMs||1000);
  let hpDamage=power;
  if((e.armor||0)>0){const absorbed=Math.min(e.armor,hpDamage);e.armor-=absorbed;hpDamage-=absorbed;S.sfx("armour");burst(e.x,e.y,P.blue,7,1.0);ring(e.x,e.y,P.blue,18);floatText(e.x,e.y,`ARM -${absorbed}`,P.cyan)}
  if(hpDamage>0){e.hp-=hpDamage;S.sfx("hit");burst(e.x,e.y,isDeathStalkerEnemy(e)?P.purple:e.weakness===element?P.cyan:P.orange,8,1.2);ring(e.x,e.y,isDeathStalkerEnemy(e)?P.purple:P.orange,20);floatText(e.x,e.y,`-${hpDamage}`,P.white);if(!e.r492Bellkeeper&&!e.r492AshenDuelist&&!e.r500Miniboss&&!isDeathStalkerEnemy(e)&&!(e.treasureGoblin&&e.hp<=0))knockEnemyAway(e,attacker)}
  // Knockback can recursively apply lethal trap/vortex damage. If that call
  // already completed the death, it owns all defeat and reward accounting.
  if(!e.alive||e.hp>0)return;
  e.hp=0;e.alive=false;if(e.treasureGoblin)e.treasureGoblinDefeated=true;host.revision++;run.stats.kills++;if(run?.tutorialSandbox&&host?.trainingFixture)noteTrainingDefeat(run,host,e,attacker);recordEnemyDefeat(e,attacker||p1);
  if(impactOrigin?.weapon)globalThis.CCGLostSizzlerAchievementsV129?.weaponKill?.(impactOrigin.weapon);
  let killScore=e.exitWarden?800:e.guardian?900:e.follower?500:e.champion?300:e.treasureGoblin?450:isDeathStalkerEnemy(e)?15000:e.spider?(e.scoreValue||15):120;
  let xp=e.follower?250:e.spider?(e.xpValue||10):100;
  let reason=e.exitWarden?"Sigil Warden defeated":e.guardian?"Guardian defeated":e.follower?`${e.follower.name} freed`:isDeathStalkerEnemy(e)?"Death Stalker banished":e.champion?"Champion defeated":e.spider?"Dustweb vermin destroyed":e.skeleton?"Crypt skeleton shattered":"Enemy defeated";
  if(e.generatorId){const g=(host.generators||[]).find(x=>x.id===e.generatorId);if(g){g.spawnKills=(g.spawnKills||0)+1;killScore=g.spawnKills<=3?65:10;reason=g.spawnKills<=3?`Generator spawn ${g.spawnKills}/3`:`Generator spawn defeated`}}
  score+=killScore;awardXP(attacker||p1,xp,reason);try{if(e.exitWarden)window.CCGLostSizzlerVoice?.say?.("sigilWardenDefeated",{cooldown:0});else if(e.guardian)window.CCGLostSizzlerVoice?.say?.("guardianDefeated",{cooldown:0});else if(isDeathStalkerEnemy(e))window.CCGLostSizzlerVoice?.say?.("deathStalkerBanished",{cooldown:0})}catch(_){}
  if(e.champion)run.stats.champions++;
  if(e.follower){stats.elites++;run.stats.namedDefeats=(run.stats.namedDefeats||0)+1;PGR.recordNamedEncounter(e.follower.name,true)}
  if(isDeathStalkerEnemy(e)){run.stats.stalkerEscapes=(run.stats.stalkerEscapes||0)+1;host.defeatedDeathStalkers=host.defeatedDeathStalkers||[];if(!host.defeatedDeathStalkers.includes(e.id))host.defeatedDeathStalkers.push(e.id);if(e.timedHunter){const tr=(host.timedRooms||[]).find(t=>t.hunterId===e.id||`death-stalker-${t.id}`===e.id);if(tr)tr.stalkerDefeated=true}}
  const fx={type:e.skeleton?"bones":"death",x:e.x,y:e.y,color:e.guardian?P.red:e.follower?P.gold:isDeathStalkerEnemy(e)?P.purple:e.champion?P.cyan:e.skeleton?"#e8dfbf":P.pink,elite:Boolean(e.follower||e.guardian||e.champion||isDeathStalkerEnemy(e)),kind:e.kind||"guardian",r299Role:e.r299Role,r302ShieldCharges:e.r302ShieldCharges,followerKind:e.follower?.kind||"",champion:Boolean(e.champion),guardian:Boolean(e.guardian),exitWarden:Boolean(e.exitWarden),deathStalker:Boolean(e.deathStalker),voidStalker:Boolean(e.voidStalker),facing:e.facing?{x:Number(e.facing.x||0),y:Number(e.facing.y||0)}:{x:1,y:0}};onFX(fx);
  if(e.r492Bellkeeper){
    const loot=PGR.lootForChest({depth:10+(run.floor||1)},run,()=>Math.random()*.72);
    const title=loot?.weapon?.displayName||loot?.name||"Bellkeeper Cache";
    const placed=r434PlaceGuaranteedLoot(e,attacker||p1,{id:"r492-bellkeeper-cache-"+e.id,kind:"loot",loot,active:true,title});
    showToast("IRON BELLKEEPER DEFEATED",placed?title+" placed on safe ground.":title+" reserved until safe ground is available.","gold",8000);
  }
  if(e.r492AshenDuelist){
    const loot=PGR.lootForChest({depth:10+(run.floor||1)},run,()=>Math.random()*.72);
    const title=loot?.weapon?.displayName||loot?.name||"Duelist Cache";
    const placed=r434PlaceGuaranteedLoot(e,attacker||p1,{id:"r492-duelist-cache-"+e.id,kind:"loot",loot,active:true,title});
    showToast("ASHEN DUELIST DEFEATED",placed?title+" placed on safe ground.":title+" reserved until safe ground is available.","gold",8000);
  }
  if(e.r500Miniboss){
    const loot=PGR.lootForChest({depth:10+run.floor},run,()=>Math.random()*.72);
    const title=loot?.weapon?.displayName||loot?.name||"Champion's Cache";
    const placed=r434PlaceGuaranteedLoot(e,attacker||p1,{id:"r500-cache-"+e.id,kind:"loot",loot,active:true,title});
    showToast(e.championName.toUpperCase()+" DEFEATED",placed?title+" placed on safe ground.":title+" reserved until safe ground is available.","gold",8000);
  }
  if(e.bridgeThief)recoverBridgeThiefStash(e,attacker||p1);
  if(e.treasureGoblin){
    const loot=PGR.lootForChest({depth:9},run,Math.random);
    const title=loot?.weapon?.displayName||loot?.name||"Treasure Goblin Cache";
    const placed=r434PlaceGuaranteedLoot(e,attacker||p1,{id:`goblin-loot-${Date.now()}-${Math.random()}`,kind:"loot",loot,active:true,title});
    const message=placed?`${title} placed on safe ground nearby.`:`${title} reserved until safe ground is available.`;
    if(!window.CCGLostSizzlerV141LandingNotificationPolish?.showMajor?.("TREASURE GOBLIN CAUGHT",message,"gold",10000))showToast("TREASURE GOBLIN CAUGHT",message,"gold",10000);
  }
  if(e.spider&&host.spiderNest&&!host.enemies.some(enemy=>enemy.alive&&enemy.spiderNestId===e.spiderNestId)){host.spiderNest.cleared=true;score+=100;showToast("DUSTWEB NEST CLEARED","The last set of legs stops moving. +100 score; each fragile spider awarded only 10 XP so the swarm cannot become a levelling shortcut.","green",8500)}
  if(e.skeleton&&host.skeletonHorde&&!host.enemies.some(enemy=>enemy.alive&&enemy.skeletonHordeId===e.skeletonHordeId)){host.skeletonHorde.cleared=true;score+=250;showToast("BONE HORDE SHATTERED","The final skeleton collapses. +250 score; this floor's single horde will not return.","green",8500)}
  if(e.exitWarden){host.sigilDropPos={x:e.x,y:e.y};const remaining=SYS.sigilDefendersAlive(host).length;if(remaining>0){showToast("SIGIL WARDEN DOWN",`${remaining} Sigil defender${remaining===1?"":"s"} still hold the chamber. The Exit Sigil remains sealed.`,"red",8500)}}
  if(e.sigilDefender){const remaining=SYS.sigilDefendersAlive(host);if(remaining.length===0&&!host.sigilResolved){host.sigilLockdown=true;reconcileClearedSigilLockdown(true);}}
  if(e.follower){
    const guaranteed=Math.random()<.45?{kind:"artefact",rarity:"SIZZLER",name:`${e.follower.name} Dossier Artefact`,xp:220}:PGR.lootForChest({depth:10+(run.floor||1)},run,()=>Math.random()*.72);
    r434PlaceGuaranteedLoot(e,attacker||p1,{id:`named-loot-${Date.now()}-${Math.random()}`,kind:"loot",loot:guaranteed,active:true,title:guaranteed.weapon?.displayName||guaranteed.name||"Named Enemy Cache"});
    if(PGR.inventoryCapacity(attacker||p1)<C.player.inventorySlots&&Math.random()<.015){const spot=r423LocalLootCell(e);if(spot)host.items.push({id:`inventory-slot-${Date.now()}-${Math.random()}`,...spot,kind:"inventorySlot",active:true,title:"RARE INVENTORY EXPANSION"});}
    S.sfx("elite");showToast(`${e.follower.name.toUpperCase()} FREED`,`You did not kill ${e.follower.name}; the dungeon corruption broke. A meaningful loot drop is guaranteed and the rescue is recorded in your dossier.`,"green",7600);if(!run.namedDossierAutoShown){run.namedDossierAutoShown=true;setTimeout(()=>{if(mode==="playing")showNamedDossier(e.follower.name,true)},320)}if(e.follower.name==="CPU"){const spot=r423LocalLootCell(e);if(spot)host.items.push({id:`food-${Date.now()}`,...spot,kind:"health",active:true,title:"Emergency Roast"})}
  }else S.sfx("death");
  if(attacker?.weapon?.vampiric){attacker.killsSinceHeal=(attacker.killsSinceHeal||0)+1;if(attacker.killsSinceHeal>=8){attacker.killsSinceHeal=0;attacker.health=Math.min(attacker.maxHealth,attacker.health+1);attacker.hpBarMs=2800;showToast("VAMPIRIC WEAPON","Eight kills return 1 health.","green")}}
  SYS.updateObjective(host,run,Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100));updateQuests()
}
function r290FurnitureBurst(p){
  const ceramic=p.material==="ceramic",tile=C.tile,hit=p.type==="furniture-hit";
  const still=typeof dungeonReducedMotion==="function"&&dungeonReducedMotion();
  const rich=typeof dungeonRenderQuality!=="function"||dungeonRenderQuality()==="rich";
  const reduced=still||!rich,available=Math.max(0,240-particles.length);
  const count=Math.min(available,hit?(reduced?2:6):reduced?6:ceramic?16:22);
  const dustCount=reduced||hit?0:Math.min(4,Math.max(0,available-count));
  // Golden-angle spread avoids clumps, and uses a local seed so the
  // presentation does not consume gameplay randomness.
  const seed=(Math.imul(Math.round(p.x),73856093)^Math.imul(Math.round(p.y),19349663))>>>0;
  const cx=p.x*tile+tile*.5,cy=p.y*tile+tile*.58;
  const scale=Math.max(.65,Math.min(1.5,tile/42));
  for(let i=0;i<count;i++){
    const a=i*2.39996323+(seed%6283)/1000,speed=(reduced?.72:1.55+(i%5)*.40)*scale*(hit?.55:1);
    const life=hit?(reduced?140:180+(i%3)*40):reduced?230:ceramic?350+(i%5)*65:410+(i%6)*65;
    particles.push({x:cx,y:cy,vx:Math.cos(a)*speed,vy:Math.sin(a)*speed*.72-(reduced?.10:.65)*scale,life,maxLife:life,col:ceramic?["#b47c58","#795441","#d3b58d"][i%3]:i%3?p.color||"#c89052":"#5b351f",size:scale*(hit?.68:1)*(ceramic?2.2+(i%4)*.85:2.8+(i%5)*.9),drag:ceramic?.953:.961,shape:ceramic?"ceramic":p.material==="crate"?"crate-splinter":"splinter",fragment:(seed+i)%6,spin:still?0:(i%2?1:-1)*(.07+(i%4)*.033),angle:a});
  }
  for(let i=0;i<dustCount;i++){
    const life=260+i*45,a=(seed%6283)/1000+i*Math.PI/2;
    particles.push({x:cx,y:cy,vx:Math.cos(a)*.68*scale,vy:Math.sin(a)*.52*scale-.28*scale,life,maxLife:life,col:ceramic?"#aa907b":"#9b8067",size:(3+i*.55)*scale,drag:.94,shape:"furniture-dust",spin:0,angle:0});
  }
  if(!hit&&!still&&rings.length<48)ring(p.x,p.y,ceramic?"#b47c58":p.color||P.gold,Math.round(tile*(ceramic?.52:.76)));
  if(!hit)floatText(p.x,p.y,"SMASH!",P.gold);
}
function onFX(p){if(!p)return;if(p.type==="death"||p.type==="bones")try{window.CCGQueueEnemyDefeatVisual?.(p)}catch(_){}if(p.type==="death"){burst(p.x,p.y,p.color||P.pink,p.elite?28:18,p.elite?1.8:1.35);ring(p.x,p.y,p.color||P.pink,p.elite?42:30);shake=Math.max(shake,p.elite?11:6);floatText(p.x,p.y,p.elite?"FREED!":"ZAPPED!",p.color||P.gold)}else if(p.type==="bones"){S.sfx("bones");for(let i=0;i<22;i++)particles.push({x:p.x*C.tile+C.tile/2,y:p.y*C.tile+C.tile/2,vx:(Math.random()-.5)*5.8,vy:(Math.random()-.5)*5.8-1.2,life:520+Math.random()*620,col:i%4?"#e8dfbf":"#9f9477",size:3+Math.random()*4,drag:.972,shape:"bone",spin:(Math.random()-.5)*.4,angle:Math.random()*6.28});ring(p.x,p.y,"#e8dfbf",34);shake=Math.max(shake,5)}else if(p.type==="furniture"||p.type==="furniture-hit"){r290FurnitureBurst(p)}}
// R297: ordinary found torches burn immediately; purchased, dropped and
// trial-supply torches remain reserves. Preserve the tutorial's manual lesson.
function r297AutoTorchPickup(i){
  if(!i||i.carriedItem||i.r115TrialSupply||i.loot?.r115TrialSupply)return false;
  if(typeof document!=="undefined"&&document.body?.dataset?.tutorialActive==="true")return false;
  return i.kind==="torch"||(i.kind==="loot"&&i.loot?.kind==="torch");
}
function r297IgniteCollectedTorch(p,title="FLAMING TORCH"){
  const before=Math.max(0,Number(p.torchMs)||0),duration=Math.max(1000,Number(C.player.torchMs||56000)+Number(p.torchBonusMs||0)+(PGR.wearableTorchBonus?.(p)||0));
  // Every legitimately collected torch adds its full burn duration. No reset
  // or arbitrary short cap that would silently discard an already-awarded chest.
  p.torchMs=before+duration;
  run.alert=Math.min(100,Math.max(0,Number(run.alert)||0)+10);
  S.sfx("torch");showToast(title,`${before>0?"Torch extended":"Torch lit automatically"} — ${Math.ceil(p.torchMs/1000)} seconds remaining. No inventory slot used.`,"gold");
  return true;
}
function floorItemNeedsSlot(i){if(!i)return false;if(i.carriedItem||PGR.portableSupply(i.kind)||i.kind==="loot"&&PGR.portableSupply(i.loot?.kind))return true;if(r297AutoTorchPickup(i))return false;if(["potion","torch","teleport","mapReveal","banishment"].includes(i.kind))return true;return i.kind==="loot"&&["potion","torch","teleport","mapReveal","banishment","artefact"].includes(i.loot?.kind)}
function floorItemCarryCandidate(i){if(!i)return null;if(i.carriedItem)return{...i.carriedItem};const portable=PGR.portableSupply(i.kind==="loot"?i.loot?.kind:i.kind);if(portable)return{kind:portable.kind,name:portable.name,short:portable.short,qty:1};if(["potion","torch","teleport","mapReveal","banishment"].includes(i.kind))return{kind:i.kind,name:i.title||i.kind,short:i.kind==="potion"?"POTION":i.kind==="torch"?"TORCH":i.kind==="teleport"?"WARP":i.kind==="mapReveal"?"MAP":"BANISH",qty:1};if(i.kind==="loot"&&["potion","torch","teleport","mapReveal","banishment","artefact"].includes(i.loot?.kind))return{kind:i.loot.kind,name:i.loot.name||i.title||i.loot.kind,short:i.loot.kind==="artefact"?"ARTEFACT":i.loot.kind==="teleport"?"WARP":i.loot.kind==="mapReveal"?"MAP":i.loot.kind.toUpperCase(),rarity:i.loot.rarity,qty:1};return null}
function inventoryFullForPickup(i,p,snapshot=null){if(!floorItemNeedsSlot(i))return false;const candidate=floorItemCarryCandidate(i),holder=p||{inventory:Array.isArray(snapshot)?snapshot:[]};return !PGR.inventoryCanAdd(holder,candidate)}
function resourcePickupBlock(i,p,snapshot=null){const practice=typeof r496WindPracticePickupBlock==="function"?r496WindPracticePickupBlock(run,world,host,p,i):null;if(practice)return practice;const holder=p||snapshot;if(!i||!holder)return null;if(i.kind==="health"&&Number(holder.health||0)>=Number(holder.maxHealth||C.player.maxHealth||1))return{title:"HEALTH FULL",text:"The health pack stays on the floor until you have taken damage."};if(i.kind==="ammo"||i.kind==="mana"){const max=Math.max(1,Number(holder.maxMana||C.player.maxMana||1)),free=Math.max(0,max-Number(holder.mana||0)),pack=Math.max(1,Number(i.ammoRounds||host?.ammoBudget?.packRounds||30));if(free<=0)return{title:"AMMO FULL",text:"The ammunition stays on the floor until there is room in your reserve."};
    // A reserve keeps its unused rounds on the ground. Apply the quarter
    // rule to one possible refill, even when the stock spans several loads.
    if(i.v130ReserveAmmo&&pack>max){
      const needed=Math.ceil(max*.25);
      if(free<needed)return{title:"SAVE THE AMMO",text:`Make room for ${needed} rounds to refill from this reserve. The rest stays here.`};
      return null;
    }
    if(free<Math.ceil(pack*.25))return{title:"SAVE THE AMMO",text:`Only ${free} round${free===1?"":"s"} would fit. The pack stays here until at least a quarter can be used.`}}return null}
function reserveAmmoCollection(i,p,snapshot=null){if(!i?.v130ReserveAmmo)return null;const holder=p||snapshot,max=Math.max(1,Number(holder?.maxMana||C.player.maxMana||1)),free=Math.max(0,max-Number(holder?.mana||0)),available=Math.max(1,Number(i.ammoRounds||1)),rounds=Math.min(available,free),item={...i,ammoRounds:rounds,title:`FINAL OBJECTIVE AMMO RESERVE · ${rounds} ROUNDS`};i.ammoRounds=Math.max(0,available-rounds);i.active=i.ammoRounds>0;if(i.active)i.title=`FINAL OBJECTIVE AMMO RESERVE · ${i.ammoRounds} ROUNDS`;return item}
function onCollectRequest(p){if(!p?.itemId)return;const i=host.items.find(x=>x.id===p.itemId&&x.active);if(!i)return;const collector=findLocal(p.collector),resourceBlock=resourcePickupBlock(i,collector,p.resourceSnapshot);if(resourceBlock){if(collector)showToast(resourceBlock.title,resourceBlock.text,"cyan",6000);return}if(inventoryFullForPickup(i,collector,p.inventorySnapshot)){if(collector)showToast("INVENTORY FULL","That item stays on the floor. Matching stackable items can still be collected; otherwise free a stack slot first.","red",6500);return}const collectedItem=i.v130ReserveAmmo?reserveAmmoCollection(i,collector,p.resourceSnapshot):{...i};if(!i.v130ReserveAmmo)i.active=false;if(i.kind==="key")host.keysCollected=Math.min(C.keyTarget,host.keysCollected+1);if(i.kind==="exitSigil"){host.exitSigilCollected=true;host.radarSigilSeen=host.radarSigilSeen||{x:i.x,y:i.y}}host.revision++;SYS.updateObjective(host,run,Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100));const ev={item:collectedItem,collector:p.collector};onCollected(ev);sync()}
function requestCollect(i,p){if(!i?.active||pendingItems.has(i.id))return false;const resourceBlock=resourcePickupBlock(i,p);if(resourceBlock){showToast(resourceBlock.title,resourceBlock.text,"cyan",6000);S.sfx("empty");return false}if(inventoryFullForPickup(i,p)){showToast("INVENTORY FULL","That item stays on the floor. Matching stackable items can still merge; otherwise press TAB and free a stack slot.","red",6500);S.sfx("empty");return false}pendingItems.add(i.id);const req={itemId:i.id,collector:p.id,inventorySnapshot:(p.inventory||[]).map(x=>({kind:x.kind,name:x.name,qty:x.qty||1})),resourceSnapshot:{health:p.health,maxHealth:p.maxHealth,mana:p.mana,maxMana:p.maxMana}};onCollectRequest(req);setTimeout(()=>pendingItems.delete(i.id),500);return true}
function resolvedPickupWeapon(i,p){if(i?.kind!=="weapon")return null;if(!i._generatedWeapon)i._generatedWeapon=PGR.generateWeapon(world.rooms[W.roomAt(world,p?.x??i.x,p?.y??i.y)]?.depth||0,run.floor,Math.random);return i._generatedWeapon}
function evolvingWeaponMode(){try{const special=String(window.CCGLostSizzlerSpecialModes?.active?.type||document.body?.dataset?.specialMode||"");return Boolean(window.CCGLostSizzlerV142R47FirearmEvolution)&&special!=="horde-survivor"&&special!=="sizzler-saboteurs"}catch(_){return false}}
function collectedName(i,p=null){
  if(i.kind==="loot")return i.loot?.kind==="weaponLoot"&&evolvingWeaponMode()?"WEAPON CACHE":i.loot?.weapon?.displayName||i.loot?.name||"LOOT";
  if(i.kind==="weapon")return evolvingWeaponMode()?"WEAPON CACHE":resolvedPickupWeapon(i,p)?.displayName||"WEAPON CACHE";
  if(i.kind==="game")return i.title||"C64 GAME";
  if(PGR.portableSupply(i.kind))return PGR.portableSupply(i.kind).name;
  return({health:"HEALTH POTION",mana:"AMMUNITION",ammo:"AMMUNITION",credits:"GOLD SCORE COIN",xpOrb:`+${pickupXP("xpOrb")} XP`,torch:"FLAMING TORCH",teleport:"TELEPORT SPELL",mapReveal:"CARTOGRAPHER'S EYE",magicSack:"MAGIC SACK",banishment:"BANISHMENT FLASK",armour:"+2 ARMOUR",potion:"RESTORATION POTION",rapid:"RAPID FIRE",bronze:"BRONZE KEY",exitSigil:"EXIT SIGIL",key:"MAIN VAULT KEY"}[i.kind]||i.kind)
}
function onCollected(ev){const i=ev?.item;if(!i)return;try{window.CCGLostSizzlerRareEvents?.noteActivity?.("pickup")}catch(_){}const p=findLocal(ev.collector);if(p){p._ccgPickupAudioAt=performance.now();try{window.dispatchEvent(new CustomEvent("ccg:item-collected",{detail:{kind:String(i.kind||""),name:collectedName(i,p),lootKind:String(i.loot?.kind||""),collector:String(ev.collector||""),floor:Number(run?.floor||0)}}))}catch(_){}}const col=(i.kind==="key"||i.kind==="exitSigil"||i.kind==="bronze")?P.gold:i.kind==="health"?P.green:i.kind==="ammo"||i.kind==="mana"?P.cyan:i.kind==="loot"&&i.loot?.rarity==="ZZAP! 97%"?P.pink:P.white;ring(i.x,i.y,col,34);burst(i.x,i.y,P.gold,14,1.2);if(!p){if(i.kind==="key"){S.sfx("mainKey");say(`<strong>TEAM KEY FOUND.</strong> ${host.keysCollected}/${C.keyTarget}.`,"gold")}return}floatPickupText(p,collectedName(i,p),col);const applied=applyItem(i,p);if(applied!==false&&run?.tutorialSandbox&&host?.trainingFixture)noteTrainingPickup(run,host,i,p);sync()}
function storeConsumable(p,item,title,text,tone="gold"){
  if(!PGR.inventoryAdd(p,item)){showToast("INVENTORY FULL",`${title} cannot be carried. Free a slot and collect it again.`,"red");return false}
  S.sfx(item.kind==="potion"?"potion":item.kind==="torch"?"torch":"pickup");showToast(title,text,tone);return true
}
function equipWeapon(p,weapon){const old=p.weapon;p.weapon={...weapon};p.weaponLevel=Math.max(1,1+PGR.RARITY.indexOf(weapon.rarity));stats.weapons++;S.sfx("weapon");const evolving=evolvingWeaponMode();showToast(evolving?"WEAPON CACHE":weapon.displayName,evolving?"Weapon cache processed by the evolving-firearm system.":`${weapon.desc} ${weapon.mods?.length?`Modifiers: ${weapon.mods.join(", ")}.`:""} Element: ${weapon.element.toUpperCase()}.`,weapon.rarity==="GOLD MEDAL"?"gold":weapon.rarity==="ZZAP! 97%"?"red":"cyan",7200);if(!evolving&&old&&old.rating>weapon.rating)logEvent(`You replaced a higher-rated ${old.displayName}. Inventory decisions can hurt.`,"red",7500)}
function applyLoot(loot,p,sourceItem=null){
  if(!loot)return;
  if(PGR.portableSupply(loot.kind)){const d=PGR.portableSupply(loot.kind);return storeConsumable(p,{kind:d.kind,name:d.name,short:d.short,qty:1},d.name.toUpperCase(),"Added to your inventory. Use when needed.","green")}
  if(loot.kind==="weaponLoot")equipWeapon(p,loot.weapon);
  else if(loot.kind==="armour"){const n=loot.amount||2;p.armor=Math.min(PGR.armourCap?.(p)||12,p.armor+n);S.sfx("armour");showToast(`+${n} ARMOUR`,"Armour increased.","cyan")}
  else if(loot.kind==="ammo"){const n=Math.round((loot.amount||40)*(1+(p.scavenger||0))*PGR.difficulty(run).ammo);p.mana=Math.min(p.maxMana,p.mana+n);p.ammoFlashMs=C.player.ammoFlashMs;showToast(`+${n} AMMO`,"Ammunition added.","cyan")}
  else if(loot.kind==="potion")storeConsumable(p,{kind:"potion",name:loot.name||"Restoration Potion",short:"POTION"},loot.name||"RESTORATION POTION","Added to your inventory stack.","green");
  else if(loot.kind==="torch"){
    if(r297AutoTorchPickup(sourceItem||{kind:"loot",loot}))r297IgniteCollectedTorch(p,loot.name||"FLAMING TORCH");
    else storeConsumable(p,{kind:"torch",name:loot.name||"Flaming Torch",short:"TORCH"},loot.name||"FLAMING TORCH","Stored as a reserve. Press Q to light it.","gold");
  }
  else if(loot.kind==="teleport")storeConsumable(p,{kind:"teleport",name:loot.name||"Teleport Spell",short:"WARP"},loot.name||"TELEPORT SPELL","Stored in inventory. Press R to warp to a safe explored room when you are not inside a sealed challenge.","purple");
  else if(loot.kind==="mapReveal")storeConsumable(p,{kind:"mapReveal",name:loot.name||"Cartographer's Eye",short:"MAP"},loot.name||"CARTOGRAPHER'S EYE","Stored in inventory. Use it from TAB to reveal the whole current floor and its map icons.","cyan");
  else if(loot.kind==="magicSack"){const before=PGR.magicSackTier?.(p)||0;if(before>=3){score+=500;showToast("MAGIC SACK — MAXIMUM REACHED","+500 score instead. Your stack bonus is already +3.","gold",6500)}else{p.magicSacks=before+1;PGR.compactInventory?.(p);S.sfx("level");showToast("MAGIC SACK FOUND",`Every stackable inventory slot can now hold +${p.magicSacks} above its base limit. Maximum bonus: +3.`,"gold",8500)}}
  else if(loot.kind==="banishment")storeConsumable(p,{kind:"banishment",name:loot.name||"Banishment Flask",short:"BANISH"},loot.name||"BANISHMENT FLASK","Stacked in inventory. A flashing B prompt appears when a Death Stalker or Count Veyr is within Banishment range.","purple");
  else if(loot.kind==="rapid"){p.rapidMs=14000;S.sfx("weapon");showToast(loot.name||"RAPID FIRE","Fire delay reduced temporarily.","gold")}
  else if(loot.kind==="bountyArtefact")offerBanishmentArtefact(p,loot);
  else if(loot.kind==="artefact"){if(PGR.inventoryAdd(p,{kind:"artefact",name:loot.name,short:"ARTEFACT",rarity:loot.rarity})){showToast(loot.name,"Banishment Essence collected. It is stored in your Vessel and can be distilled into a Banishment Flask at an Alchemist.","gold")}else showToast("INVENTORY FULL","The artefact cannot be carried.","red")}
}
function pickupXP(kind){return({carried:1,health:2,mana:3,ammo:3,game:5,credits:1,xpOrb:500,torch:2,teleport:4,mapReveal:6,magicSack:10,banishment:5,armour:4,potion:2,weapon:5,rapid:4,inventorySlot:10,bronze:3,exitSigil:10,key:6,loot:10}[kind]||1)}
function applyItem(i,p){
  const who=p===p2?"P2":"P1";
  if(i.carriedItem){if(!PGR.inventoryAdd(p,{...i.carriedItem})){showToast("INVENTORY FULL","The dropped item stays on the floor until you free a slot.","red");return false}S.sfx("pickup");showToast("ITEM RECOVERED",`${i.carriedItem.name||i.carriedItem.kind} returned to your inventory.`,"green");awardXP(p,pickupXP("carried"),"Item recovered");updateQuests();return true}
  if(PGR.portableSupply(i.kind)){const d=PGR.portableSupply(i.kind);if(!storeConsumable(p,{kind:d.kind,name:d.name,short:d.short,qty:1},d.name.toUpperCase(),"Added to your inventory. Use when needed.","green"))return false}
  else if(i.kind==="loot")applyLoot(i.loot,p,i);
  else if(i.kind==="health"){p.health=Math.min(p.maxHealth,p.health+3);p.hpBarMs=2800;S.sfx("pickup");showToast("HEALTH POTION",`+3 HEALTH for ${who}.`,"green")}
  else if(i.kind==="mana"||i.kind==="ammo"){const n=Math.round(30*(1+(p.scavenger||0))*PGR.difficulty(run).ammo);p.mana=Math.min(p.maxMana,p.mana+n);p.ammoFlashMs=C.player.ammoFlashMs;S.sfx("pickup");showToast(`+${n} AMMO`,`${who} ammunition increased.`,"cyan")}
  else if(i.kind==="game"){score+=250;stats.games++;run.floorGames.push(i.title);S.sfx("pickup");showToast(`C64 RESCUED: ${i.title}`,"Unbanked until this floor is cleared or you extract. +250 score.","gold",6500)}
  else if(i.kind==="credits"){score+=125;S.sfx("pickup");showToast("GOLD SCORE COIN","+125 score.","gold")}
  else if(i.kind==="xpOrb"){const n=pickupXP("xpOrb");S.sfx("pickup");showToast(`+${n} XP`,`Up to ${n} XP, limited by the current floor level cap.`,"cyan")}
  else if(i.kind==="torch"){
    if(r297AutoTorchPickup(i))r297IgniteCollectedTorch(p);
    else storeConsumable(p,{kind:"torch",name:"Flaming Torch",short:"TORCH"},"RESERVE TORCH","Stored for manual use. Press Q to light it.","gold");
  }
  else if(i.kind==="teleport")storeConsumable(p,{kind:"teleport",name:"Teleport Spell",short:"WARP"},"TELEPORT SPELL","Stored. Press R to warp to a safe explored room when no sealed challenge is active here.","purple");
  else if(i.kind==="mapReveal")storeConsumable(p,{kind:"mapReveal",name:"Cartographer's Eye",short:"MAP"},"CARTOGRAPHER'S EYE","Stored. Use it from TAB to reveal the current floor and all map icons.","cyan");
  else if(i.kind==="magicSack"){const before=PGR.magicSackTier?.(p)||0;if(before>=3){score+=500;S.sfx("pickup");showToast("MAGIC SACK — MAXIMUM REACHED","+500 score instead. Your stack bonus is already +3.","gold",6500)}else{p.magicSacks=before+1;PGR.compactInventory?.(p);S.sfx("level");showToast("MAGIC SACK FOUND",`Stack limits increased across every stackable inventory slot: +${p.magicSacks} above base. Maximum bonus: +3.`,"gold",8500)}}
  else if(i.kind==="banishment")storeConsumable(p,{kind:"banishment",name:"Banishment Flask",short:"BANISH"},"BANISHMENT FLASK","Stacked in inventory. Watch for the flashing Banishment prompt near a Death Stalker or Count Veyr.","purple");
  else if(i.kind==="armour"){p.armor=Math.min(PGR.armourCap?.(p)||12,p.armor+2);S.sfx("armour");showToast("+2 ARMOUR",`${who} armour increased.`,"cyan")}
  else if(i.kind==="potion")storeConsumable(p,{kind:"potion",name:"Restoration Potion",short:"POTION"},"RESTORATION POTION","Stored. Press E to drink it.","green");
  else if(i.kind==="weapon")equipWeapon(p,resolvedPickupWeapon(i,p));
  else if(i.kind==="rapid"){p.rapidMs=12000;S.sfx("weapon");showToast("RAPID FIRE","Fire delay reduced for 12 seconds.","gold")}
  else if(i.kind==="inventorySlot"){const before=PGR.inventoryCapacity(p);p.inventorySlots=Math.min(C.player.inventorySlots,before+1);S.sfx("level");showToast("RARE INVENTORY EXPANSION",p.inventorySlots>before?`Inventory expanded to ${p.inventorySlots} slots for this run.`:"Inventory is already fully expanded.","gold",8000)}
  else if(i.kind==="bronze"){p.bronzeKeys++;S.sfx("bronze");showToast("BRONZE KEY","Opens one bronze door or one standalone locked chest. A reward chest already behind a bronze door costs no second key.","gold")}
  else if(i.kind==="exitSigil"){host.exitSigilCollected=true;score+=650;S.sfx("exitSigil");shake=9;SYS.updateObjective(host,run,Math.round(PGR.roomCompletion(explored.get(p.id)||new Set(),world)*100));showToast("EXIT SIGIL ACQUIRED","The floor exit can now be unlocked once the main objective is complete. Getting back alive is the final problem.","gold",10000)}
  else if(i.kind==="key"){score+=400;S.sfx("mainKey");shake=7;showToast("MAIN VAULT KEY",`${host.keysCollected}/${C.keyTarget} recovered. The Exit Sigil is a separate requirement.`,"gold",9000)}
  if(!(i.kind==="loot"&&i.loot?.kind==="bountyArtefact"))awardXP(p,pickupXP(i.kind),`${collectedName(i,p)} collected`);updateQuests();PGR.checkAchievements(run,p)
}
function usePotion(p){const ix=PGR.firstInventory(p,"potion");if(ix<0){S.sfx("empty");showToast("NO POTION","There is no restoration potion in your inventory stacks.","red");return}if(typeof r498RecoveryPotionReserved==="function"&&r498RecoveryPotionReserved(run,world,host,p,p.inventory[ix])){showToast("PRACTICE POTION","Keep the last potion for death-cache recovery.","cyan");return false}if(typeof r497BridgePotionReserved==="function"&&r497BridgePotionReserved(run,world,host,p,p.inventory[ix])){showToast("PRACTICE POTION","Keep the potion for the bridge. Open Items and choose DROP before crossing.","cyan");return false}if(typeof r494MerchantPotionReserved==="function"&&r494MerchantPotionReserved(run,host,p,p.inventory[ix])){showToast("PRACTICE POTION","Keep one potion to sell at the training supply desk.","cyan");return false}PGR.inventoryRemove(p,ix);const heal=4+(p.potionBonus||0)+(PGR.wearablePotionBonus?.(p)||0);p.health=Math.min(p.maxHealth,p.health+heal);p.hpBarMs=3200;p.mana=Math.min(p.maxMana,p.mana+8);S.sfx("potion");if(run?.tutorialSandbox&&host?.trainingFixture)noteTrainingPotion(run,host,p);showToast("POTION USED",`+${heal} health and +8 ammo.`,"green");sync()}
function banishmentState(p){const range=C.stalker.banishPromptDistance||8,hasFlask=PGR.firstInventory(p,"banishment")>=0,voids=(host?.enemies||[]).filter(e=>e.alive&&isDeathStalkerEnemy(e)&&md(e,p)<=range),count=host?.stalker?.awake&&!host.stalker.permanentlyBanished&&md(host.stalker,p)<=range?host.stalker:null,targets=[...voids,...(count?[count]:[])].sort((a,b)=>md(a,p)-md(b,p));return{ready:hasFlask&&targets.length>0,hasFlask,range,targets,nearest:targets[0]||null}}
function dropBanishmentArtefact(target,sourceName,player){const loot={kind:"bountyArtefact",rarity:"GOLD MEDAL",name:`${sourceName} Banishment Artefact`,scoreValue:10000,xpValue:10};return r434PlaceGuaranteedLoot(target,player||p1,{id:`banishment-artefact-${run.floor}-${Date.now()}`,kind:"loot",loot,active:true,title:loot.name})}
function offerBanishmentArtefact(p,loot){pendingBanishmentReward={p,loot};mode="artefactchoice";input.clear();if(UI.artefactChoiceName)UI.artefactChoiceName.textContent=`${loot.name} can be converted into ${Number(loot.scoreValue||10000).toLocaleString()} SCORE for a Weekly High-Score Vault push, or ${Math.min(10,Math.max(1,Number(loot.xpValue||10)))} XP.`;UI.artefactChoice?.classList.remove("hidden");S.sfx("shrine")}
function claimBanishmentArtefact(choice){const reward=pendingBanishmentReward;if(!reward)return;const p=reward.p||p1,loot=reward.loot||{},takeScore=choice==="score",itemXP=takeScore?1:Math.min(10,Math.max(1,Number(loot.xpValue||10)));if(takeScore){const amount=loot.scoreValue||10000;score+=amount;floatText(p.x,p.y,`+${amount.toLocaleString()} SCORE`,P.gold);showToast("ARTEFACT CONVERTED",`${amount.toLocaleString()} score and ${itemXP} XP added to this run.`,"gold",7000)}else showToast("ARTEFACT CONVERTED",`${itemXP} XP applied — this artefact awards a maximum of 10 XP.`,"cyan",7000);awardXP(p,itemXP,"Banishment Artefact collected");pendingBanishmentReward=null;UI.artefactChoice?.classList.add("hidden");mode="playing";sync()}
function permanentlyBanish(target,p){
  const name=target===host.stalker?C.stalker.name:"Death Stalker";
  if(target===host.stalker){target.awake=false;target.near=false;target.permanentlyBanished=true;target.spawnTimer=Number.POSITIVE_INFINITY;S.setStalkerNear(false)}else{target.alive=false;target.hp=0;target.permanentlyBanished=true;host.defeatedDeathStalkers=host.defeatedDeathStalkers||[];if(!host.defeatedDeathStalkers.includes(target.id))host.defeatedDeathStalkers.push(target.id);const tr=(host.timedRooms||[]).find(t=>t.hunterId===target.id);if(tr)tr.stalkerDefeated=true}run.stats.kills++;recordEnemyDefeat(target,p,name);
  score+=15000;dropBanishmentArtefact(target,name,p);awardXP(p,250,`${name} permanently banished`);S.sfx("elite");burst(target.x,target.y,P.purple,30,1.8);ring(target.x,target.y,P.gold,46);floatText(target.x,target.y,"BANISHED! +15,000 SCORE",P.gold);showToast(`${name.toUpperCase()} DESTROYED`,`15,000 score and 250 XP awarded. Permanently removed from this floor. A Banishment Artefact is reserved or placed on safe ground — collect it and choose 10,000 SCORE or 10 XP.`,"green",10500);if(target!==host.stalker)try{window.CCGLostSizzlerVoice?.say?.("deathStalkerBanished",{cooldown:0})}catch(_){}host.revision++
}
function activateBanishment(p){
  const ix=PGR.firstInventory(p,"banishment");if(ix<0){S.sfx("empty");showToast("NO BANISHMENT FLASK","Collect Banishment Essence and distil a Flask at a Banishment Alchemist.","red",6000);return false}const state=banishmentState(p);if(!state.ready){showToast("BANISHMENT OUT OF RANGE",`Move within ${state.range} tiles of a Death Stalker or Count Veyr. The B prompt will flash when the potion can kill it.`,"cyan",5600);return false}
  PGR.inventoryRemove(p,ix);S.sfx("shrine");shake=Math.max(shake,9);permanentlyBanish(state.nearest,p);sync();return true
}
function useUtility(p){const ix=PGR.firstInventory(p,"torch");if(ix>=0){const it=PGR.inventoryRemove(p,ix);p.torchMs=C.player.torchMs+(p.torchBonusMs||0)+(PGR.wearableTorchBonus?.(p)||0);S.sfx("torch");run.alert=Math.min(100,run.alert+10);showToast(it.name||"FLAMING TORCH",`Visibility expands to ${C.player.torchRadius*2} tiles across for ${Math.ceil(p.torchMs/1000)} seconds. The flame increases dungeon alert.`,"gold");sync();return}S.sfx("empty");showToast("NO TORCH","Q is reserved for torches. Find a Flaming Torch or open TAB to check your stacks.","red",5200)}
function teleportBlockedByChallenge(p){
  const roomId=W.roomAt(world,p.x,p.y);
  if(roomId<0)return false;
  if(host.memoryPuzzle?.roomId===roomId)return true;
  if((host.timedRooms||[]).some(t=>t.roomId===roomId&&t.triggered&&!t.cleared))return true;
  if((host.arenas||[]).some(a=>a.roomId===roomId&&a.triggered&&!a.cleared))return true;
  if(host.sigilLockdown&&!host.sigilResolved&&host.sigilRoomId===roomId)return true;
  if(host.r114BossFight?.roomId===roomId&&!host.r114BossFight?.cleared)return true;
  return false
}
// R297: prefer a safe adjacent cell of the nearest unlit crypt objective.
function r297CryptTeleportTarget(player,worldState,hostState,runState){
  const trial=hostState?.floorTrial;
  if(Number(runState?.floor)!==7||trial?.kind!=="crypt-braziers"||trial.complete)return null;
  const nodes=trial.nodes||[],distance=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
  const targets=nodes.filter(n=>!n.lit).slice().sort((a,b)=>distance(player,a)-distance(player,b)||a.index-b.index||a.y-b.y||a.x-b.x);
  const at=(row,x,y)=>row&&row.x===x&&row.y===y;
  for(const n of targets){
    const room=worldState.rooms?.[n.roomId];
    if(!room||room.sanctuary||room.sigilRoom||room.voidRoom||room.dedicatedHazard||
      hostState.memoryPuzzle?.roomId===n.roomId||
      (hostState.timedRooms||[]).some(t=>t.roomId===n.roomId&&t.triggered&&!t.cleared)||
      (hostState.arenas||[]).some(t=>t.roomId===n.roomId&&t.triggered&&!t.cleared)||
      (hostState.doors||[]).some(d=>d.roomId===n.roomId&&d.type==="room"&&d.locked)||
      (hostState.hazardRooms||[]).some(h=>h.roomId===n.roomId))continue;
    const candidates=[[0,1],[1,0],[0,-1],[-1,0]].map(([dx,dy])=>({x:n.x+dx,y:n.y+dy})).sort((a,b)=>distance(player,a)-distance(player,b));
    for(const q of candidates){
      if(at(player,q.x,q.y)||W.roomAt(worldState,q.x,q.y)!==n.roomId||!r417PlayerWalkable(worldState.map,q.x,q.y,hostState))continue;
      if(nodes.some(o=>at(o,q.x,q.y))||(hostState.enemies||[]).some(e=>e.alive&&at(e,q.x,q.y))||
        (hostState.traps||[]).some(o=>at(o,q.x,q.y))||
        (hostState.doors||[]).some(o=>at(o,q.x,q.y))||
        (hostState.blockingDecor||[]).some(o=>!o.destroyed&&at(o,q.x,q.y))||
        (hostState.hazardRooms||[]).some(h=>(h.cells||[]).some(o=>at(o,q.x,q.y)))||
        [hostState.stalker,hostState.rescue,hostState.trader,hostState.startShop,...(hostState.shops||[]),...(hostState.chests||[]),...(hostState.generators||[])].some(o=>o?.active!==false&&o?.alive!==false&&at(o,q.x,q.y)))continue;
      return {x:q.x,y:q.y,nodeIndex:n.index};
    }
  }
  return null;
}
// Authored practice never teaches Warp. A carried spell must not bypass
// a required hazard, escort or future connected-course threshold.
function r504TrainingWarpBlocked(runState,worldState,hostState,player){
  return Boolean(runState?.tutorialSandbox&&worldState?.r413Training&&
    runState.trainingChamber&&hostState?.trainingFixture?.id===runState.trainingChamber&&player?.id==="P1");
}
function useTeleport(p){const ix=PGR.firstInventory(p,"teleport");if(ix<0){S.sfx("empty");showToast("NO TELEPORT SPELL","Find a Teleport Spell in the dungeon or a chest.","red",5200);return false}if(world?.r413Training&&run?.tutorialSandbox&&r504TrainingWarpBlocked(run,world,host,p)){S.sfx("locked");showToast("PRACTICE WARP SUPPRESSED","Complete the lesson on foot. Your Warp Spell is retained.","cyan",6000);return false}if(teleportBlockedByChallenge(p)){S.sfx("locked");showToast("TELEPORT SUPPRESSED","Teleport magic is disabled inside memory vaults and active lockdown chambers. Finish the room challenge to leave safely.","red",7200);return false}const crypt=r297CryptTeleportTarget(p,world,host,run);if(crypt){
  if(!PGR.inventoryRemove(p,ix))return false;
  burst(p.x,p.y,P.purple,22,1.5);p.x=p.rx=crypt.x;p.y=p.ry=crypt.y;burst(p.x,p.y,P.cyan,24,1.6);ring(p.x,p.y,P.purple,48);S.sfx("warp");
  showToast("CRYPT BRAZIER TELEPORT","Warped beside an unlit brazier. Light it with an active torch.","purple",6500);reveal(p);updateRoomMessage(p,true);sync();return true
}const ex=explored.get(p.id)||new Set(),rooms=world.rooms.filter(r=>!r.optional&&r.id!==W.roomAt(world,p.x,p.y)).filter(r=>ex.has(`${Math.floor(r.x+r.w/2)},${Math.floor(r.y+r.h/2)}`)),room=rooms.sort((a,b)=>Math.random()-.5).find(r=>md(p,{x:Math.floor(r.x+r.w/2),y:Math.floor(r.y+r.h/2)})>10);if(!room){showToast("TELEPORT HAS NO ANCHOR","Explore another room before using this spell.","cyan",5600);return false}const cells=[];for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(r417PlayerWalkable(world.map,x,y,host)&&!host.enemies.some(e=>e.alive&&e.x===x&&e.y===y))cells.push({x,y});const q=cells[Math.floor(Math.random()*cells.length)];if(!q)return false;PGR.inventoryRemove(p,ix);burst(p.x,p.y,P.purple,22,1.5);p.x=p.rx=q.x;p.y=p.ry=q.y;burst(p.x,p.y,P.cyan,24,1.6);ring(p.x,p.y,P.purple,48);S.sfx("warp");showToast("TELEPORT SPELL",`Warped to ${W.themeAt(world,p.x,p.y).name}.`,"purple",6500);reveal(p);updateRoomMessage(p,true);sync();return true}
function useMapReveal(p){const ix=PGR.firstInventory(p,"mapReveal");if(ix<0){S.sfx("empty");showToast("NO MAP REVEAL","Find a Cartographer's Eye in a rare cache or shop.","red",5200);return false}const ex=explored.get(p.id)||new Set();for(let y=0;y<world.map.length;y++)for(let x=0;x<(world.map[y]?.length||0);x++)if(world.map[y]?.[x]===0)ex.add(`${x},${y}`);for(const room of world.rooms||[])ex.add(`${Math.floor(room.x+room.w/2)},${Math.floor(room.y+room.h/2)}`);explored.set(p.id,ex);host.r114MapRevealed=true;PGR.inventoryRemove(p,ix);S.sfx("shrine");showToast("MAP REVEALED","The whole floor is now charted, including the map icons for known objectives, traders, sanctuaries and major threats.","cyan",9000);sync();return true}
function useBanishment(p){return activateBanishment(p)}
function useInventorySlot(p,index){const it=p?.inventory?.[index];if(!it)return;if(PGR.portableSupply(it.kind)){
  if(it.kind==="explorerCompass"&&!window.CCGLostSizzlerV142R115FloorTrials?.compassHint?.(world,host,p,explored.get(p.id),performance.now(),true)){showToast("NO KNOWN ROUTE","Explore a route to a known objective or Sanctuary first. Your compass is retained.","cyan",4500);return false}
  const result=PGR.usePortableSupply(p,index);
  if(!result){showToast("SUPPLY NOT NEEDED",["guardianCharm","smokeBomb","berserkerElixir","explorerCompass"].includes(it.kind)?"This effect is already active.":"Keep this supply until its resource is below its limit.","cyan",4500);return false}
  if(result.kind==="ammoPouch")p.ammoFlashMs=C.player.ammoFlashMs;
  if(result.kind==="greaterPotion")p.hpBarMs=3200;
  const message=result.kind==="explorerCompass"?"Follow the Compass in active buffs for 45 seconds.":result.kind==="smokeBomb"?"Six seconds of concealment from ordinary distant enemies. Attacking reveals you.":result.kind==="berserkerElixir"?"Twelve seconds of +1 projectile damage.":result.kind==="guardianCharm"?"Protected from the next eligible hostile hit this floor.":`+${result.amount} ${result.kind==="repairKit"?"armour":result.kind==="greaterPotion"?"health":"ammo"}.`;
  S.sfx(result.kind==="repairKit"?"armour":result.kind==="greaterPotion"?"potion":"pickup");showToast(result.name.toUpperCase(),message,"green",4500);sync();renderInventoryPanel();return true
}if(it.kind==="potion"){if(typeof r498RecoveryPotionReserved==="function"&&r498RecoveryPotionReserved(run,world,host,p,it)){showToast("PRACTICE POTION","Keep the last potion for death-cache recovery.","cyan");return false}PGR.inventoryRemove(p,index);const heal=4+(p.potionBonus||0)+(PGR.wearablePotionBonus?.(p)||0);p.health=Math.min(p.maxHealth,p.health+heal);p.hpBarMs=3200;p.mana=Math.min(p.maxMana,p.mana+8);p.ammoFlashMs=C.player.ammoFlashMs;S.sfx("potion");showToast("POTION USED",`+${heal} health and +8 ammo.`,"green")}else if(it.kind==="torch"){PGR.inventoryRemove(p,index);p.torchMs=C.player.torchMs+(p.torchBonusMs||0)+(PGR.wearableTorchBonus?.(p)||0);run.alert=Math.min(100,run.alert+10);S.sfx("torch");showToast("TORCH LIT",`Visibility expands to ${C.player.torchRadius*2} tiles across for ${Math.ceil(p.torchMs/1000)} seconds.`,"gold")}else if(it.kind==="teleport"){useTeleport(p)}else if(it.kind==="mapReveal"){useMapReveal(p)}else if(it.kind==="banishment"){activateBanishment(p)}else{showToast("CANNOT QUICK-USE",`${it.name||it.kind} is not a consumable.`,"cyan")}sync();renderInventoryPanel()}
function dropInventorySlot(p,index){if(typeof r498RecoveryPotionReserved==="function"&&r498RecoveryPotionReserved(run,world,host,p,p?.inventory?.[index])){showToast("PRACTICE POTION","Keep the last potion for death-cache recovery.","cyan");return false}if(typeof r494MerchantPotionReserved==="function"&&r494MerchantPotionReserved(run,host,p,p?.inventory?.[index])){showToast("PRACTICE POTION","Keep one potion to sell at the training supply desk.","cyan");return false}if(typeof r493TrainingDropProtected==="function"&&r493TrainingDropProtected(run,host,world,p,p?.inventory?.[index])){showToast("PRACTICE KIT","Keep the practice gear and potion until this lesson is complete.","cyan");return false}const spot=r423LocalLootCell(p);if(!spot){showToast("NO SAFE DROP SPACE","Move to clear ground before dropping an item.","gold");return;}const it=PGR.inventoryRemove(p,index);if(!it)return;const kind=it.kind==="artefact"?"loot":it.kind,drop={id:`dropped-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,...spot,kind,active:true,title:it.name||PGR.inventoryLabel(it),carriedItem:{...it}};if(kind==="loot")drop.loot={kind:"artefact",rarity:it.rarity||"SIZZLER",name:it.name||"Dropped Artefact",xp:0};host.items.push(drop);host.revision++;showToast("ITEM DROPPED",`${it.name||it.kind} is now on safe ground nearby. You can come back for it later.`,"cyan");sync();renderInventoryPanel()}