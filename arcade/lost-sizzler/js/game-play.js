function tryKnockPosition(ent,dx,dy){
  const direction=W.movementDirection?.(dx,dy,ent?.facing)||{x:dx,y:dy};dx=direction.x;dy=direction.y;if(!dx&&!dy)return false;
  const nx=ent.x+dx,ny=ent.y+dy;
  if(!W.walkable(world.map,nx,ny,host))return false;
  if(host.enemies?.some(e=>e!==ent&&e.alive&&e.x===nx&&e.y===ny))return false;
  // Unlike the Bat's own rare-event movement, combat knockback runs through
  // this separate owner. Do not knock a passive rare creature onto a chest or
  // collectible that would then be hidden beneath its visible sprite.
  if(ent?.passiveNpc){
    if((host.chests||[]).some(c=>c.active&&c.x===nx&&c.y===ny))return false;
    if((host.items||[]).some(i=>i.active&&i.x===nx&&i.y===ny))return false;
    if((host.shops||[]).some(s=>s.active&&s.x===nx&&s.y===ny))return false;
    if([host.trader,host.startShop].some(s=>s?.active&&s.x===nx&&s.y===ny))return false;
  }
  ent.x=nx;ent.y=ny;return true
}
function knockEnemyAway(e,from){if(!e||!from)return;const dx=Math.sign(e.x-from.x),dy=Math.sign(e.y-from.y);if(dx||dy){if(!tryKnockPosition(e,dx,dy)){if(dx)tryKnockPosition(e,dx,0);else if(dy)tryKnockPosition(e,0,dy)}}}
function knockPlayerAway(p,from){if(!p||!from)return;const direction=W.movementDirection?.(p.x-from.x,p.y-from.y,p.dir)||{x:Math.sign(p.x-from.x),y:Math.sign(p.y-from.y)},dx=direction.x,dy=direction.y,nx=p.x+dx,ny=p.y+dy;if((dx||dy)&&r417PlayerWalkable(world.map,nx,ny,host)){p.x=nx;p.y=ny}}
function collideWithEnemy(p,e,fromX,fromY){
  if(!p||!e)return;
  if(e.treasureBat){
    // A bat is a fleeing treasure opportunity, not a contact-damage monster.
    // Keep the player out of its occupied tile and explain the intended attack.
    p.x=fromX;p.y=fromY;p.rx=fromX;p.ry=fromY;
    const now=performance.now();
    if(!Number.isFinite(e._batContactHintAt)||now-e._batContactHintAt>=2000){
      e._batContactHintAt=now;
      showToast("TREASURE BAT","Use ATTACK (SPACE) to slash or shoot the bat before it escapes. A defeated bat drops an unlocked chest.","gold",5400);
    }
    return
  }
  const contact=W.movementDirection?.(e.x-fromX,e.y-fromY,p.dir)||{x:Math.sign(e.x-fromX),y:Math.sign(e.y-fromY)},dx=contact.x,dy=contact.y;
  const meleeOnly=!(p.firearmUnlocked&&p.weapon&&Number(p.mana||0)>0);
  if(meleeOnly){
    // Sword combat happens from the adjacent tile. Walking into a target must
    // not deal a second contact hit or throw the player away from melee range;
    // the enemy AI's own attack remains responsible for damage and knockback.
    p.x=fromX;p.y=fromY;p.rx=fromX;p.ry=fromY;
    return;
  }
  // Contact pushes both combatants apart. The player takes the impact damage; the enemy does not.
  p.x=fromX;p.y=fromY;p.rx=p.x;p.ry=p.y;tryKnockPosition(e,dx,dy);
  const backX=fromX-dx,backY=fromY-dy;if(r417PlayerWalkable(world.map,backX,backY,host)&&!host.enemies.some(o=>o.alive&&o!==e&&o.x===backX&&o.y===backY)){p.x=backX;p.y=backY;p.rx=backX;p.ry=backY}
  hurtPlayer(p,1,false,e.follower?.name||window.CCGDungeonEnemyIdentity?.label?.(e,{floor:Number(run?.floor||e.v142Floor||1)})||e.championName||e.kind);S.sfx("hit");showToast("COLLISION",`${e.follower?.name||window.CCGDungeonEnemyIdentity?.label?.(e,{floor:Number(run?.floor||e.v142Floor||1)})||e.championName||"An enemy"} knocks you back. -1 health.`,"red",5200)
}
function d1(){const l=input.has("ArrowLeft")||input.has("KeyA"),r=input.has("ArrowRight")||input.has("KeyD"),u=input.has("ArrowUp")||input.has("KeyW"),d=input.has("ArrowDown")||input.has("KeyS");const x=(r?1:0)-(l?1:0),y=(d?1:0)-(u?1:0);return x||y?{x,y}:null}
function d2(){const l=input.has("KeyJ"),r=input.has("KeyL"),u=input.has("KeyI"),d=input.has("KeyK");const x=(r?1:0)-(l?1:0),y=(d?1:0)-(u?1:0);return x||y?{x,y}:null}
function attackDirection(p,requested){const source=requested&&(requested.x||requested.y)?requested:p?.dir;const x=Math.sign(Number(source?.x||0)),y=Math.sign(Number(source?.y||0));return x||y?{x,y}:{x:1,y:0}}
const ATTACK_BUFFER_MS=700;
const ATTACK_INTENT_DEDUPE_MS=45;
const attackIntentTimes=new WeakMap();
const attackHeldInputs=new WeakMap();
function setAttackHeldInput(p,held){if(!p)return false;attackHeldInputs.set(p,Boolean(held));return Boolean(held)}
function isAttackHeldInput(p){return Boolean(p&&attackHeldInputs.get(p))}
let authoritativeCoreFirePlayer=null;
const AUTHORITATIVE_FIRE_TRACE_LIMIT=96;
const authoritativeFireTrace=[];
let authoritativeFireIntentSerial=0;
function traceAuthoritativeFire(stage,p,details={}){
  const row={intentId:Number(p?.__ccgFireIntentId||0),stage:String(stage||""),at:performance.now(),playerId:String(p?.id||p?.name||"P1"),...details};
  authoritativeFireTrace.push(row);
  if(authoritativeFireTrace.length>AUTHORITATIVE_FIRE_TRACE_LIMIT)authoritativeFireTrace.splice(0,authoritativeFireTrace.length-AUTHORITATIVE_FIRE_TRACE_LIMIT);
  return row
}
function executeAuthoritativeFire(p,requestedDirection=null,source="buffered"){
  const owner=authoritativeCoreFirePlayer;
  const direction=attackDirection(p,requestedDirection);
  traceAuthoritativeFire("executor-enter",p,{source,direction:{...direction},ammo:Number(p?.mana||0)});
  if(typeof owner!=="function"){
    traceAuthoritativeFire("executor-rejected",p,{source,reason:"authoritative-owner-unavailable"});
    return false
  }
  try{
    const ammoBefore=Number(p?.mana||0);
    const fired=Boolean(owner(p,direction));
    if(fired&&run?.tutorialSandbox&&host?.trainingFixture?.id==="combat-basics"&&p?.firearmUnlocked&&Number(p.mana)<ammoBefore)host.trainingFixture.firearmFired=true;
    traceAuthoritativeFire("executor-result",p,{source,fired,ammo:Number(p?.mana||0)});
    return fired
  }catch(error){
    traceAuthoritativeFire("executor-exception",p,{source,message:String(error?.message||error||"unknown").slice(0,220)});
    throw error
  }
}
// Local player FIRE owns projectile insertion all the way into the canonical
// bullets collection. This reference is deliberately lexical/immutable so a
// later window.spawnBullet wrapper cannot swallow a valid shot while leaving
// ammo and cooldown untouched.
const authoritativeLocalProjectileInsert=(b,remoteShot=false)=>{if(b){if(!Number.isFinite(Number(b.__v142BornAt)))b.__v142BornAt=performance.now();bullets.push({...b,remote:!!remoteShot})}};
function normalizeAttackState(p){
  if(!p)return false;
  const isP2=p===p2;
  let cooldown=Number(isP2?fire2:fire1),buffer=Number(isP2?fireBuffer2:fireBuffer1),changed=false,staleCombatState=false;
  if(!Number.isFinite(cooldown)||cooldown<0||cooldown>2500){if(isP2)fire2=0;else fire1=0;cooldown=0;changed=true;staleCombatState=true}
  if(!Number.isFinite(buffer)||buffer<0||buffer>2500){if(isP2)fireBuffer2=0;else fireBuffer1=0;changed=true;staleCombatState=true}
  if(!isP2&&(!Number.isFinite(Number(projectileCD))||Number(projectileCD)<0||Number(projectileCD)>140)){projectileCD=0;changed=true;staleCombatState=true}
  const stun=Number(p.hitStunMs||0),lastHurt=Number(p.__ccgLastHurtAt||0),expected=Math.max(1,Number(C?.player?.hitStunMs||180)),staleAfter=Math.max(540,expected*3);
  if((!Number.isFinite(stun)||stun<0||stun>5000)||(stun>0&&(!Number.isFinite(lastHurt)||lastHurt<=0||performance.now()-lastHurt>staleAfter))){
    p.hitStunMs=0;changed=true;staleCombatState=true
  }
  // An explicit FIRE intent during live gameplay is also the recovery boundary
  // for orphaned legacy control-lock flags. Those flags no longer have a FIRE
  // owner in r58; leaving them set can make the visible mobile FIRE control
  // appear responsive while movement/combat remains locked.
  if(mode==="playing"&&(p.controlLocked||p.controlsLocked)){
    p.controlLocked=false;p.controlsLocked=false;changed=true
  }
  return changed
}
function releasePauseProjectileCadenceHold(){
  try{
    window.__CCG_PAUSE_PROJECTILE_CADENCE_HELD__=false;
    window.__CCG_PAUSE_PROJECTILE_STEP_CD__=0
  }catch(_){}
}
function attackNowUnbuffered(p,requestedDirection=null){
  if(!p||mode!=="playing")return false;
  releasePauseProjectileCadenceHold();
  normalizeAttackState(p);
  const isP2=p===p2,cooldown=isP2?fire2:fire1;
  if(isP2)fireBuffer2=0;else fireBuffer1=0;
  if(cooldown>0)return false;
  return executeAuthoritativeFire(p,requestedDirection,"direct")
}
function queueAttack(p,requestedDirection=null){
  if(!p||mode!=="playing")return false;
  releasePauseProjectileCadenceHold();
  p.__ccgFireSpawnFault=false;
  normalizeAttackState(p);
  const isP2=p===p2,direction=attackDirection(p,requestedDirection),now=performance.now();
  const hasUsableFirearm=Boolean(p.firearmUnlocked&&p.weapon&&Number(p.mana||0)>0&&!breakableFurnitureAhead(p,direction));
  const intentOwner=hasUsableFirearm?"firearm":"melee";
  const previousIntent=attackIntentTimes.get(p);
  const previousAt=Number(previousIntent?.at??previousIntent??0);
  const previousOwner=typeof previousIntent==="object"?String(previousIntent.owner||""):intentOwner;
  const duplicateIntent=previousAt>0&&previousOwner===intentOwner&&now-previousAt<ATTACK_INTENT_DEDUPE_MS;
  attackIntentTimes.set(p,{at:now,owner:intentOwner});
  if(requestedDirection&&(requestedDirection.x||requestedDirection.y))p.dir=direction;
  if(duplicateIntent){traceAuthoritativeFire("queue-deduped",p,{source:"input",owner:intentOwner});return true}
  p.__ccgFireIntentId=++authoritativeFireIntentSerial;
  traceAuthoritativeFire("queue",p,{source:"input",owner:intentOwner,direction:{...direction},ammo:Number(p.mana||0)});
  try{dispatchEvent(new CustomEvent("ccg:attack-intent",{detail:{playerId:String(p.id||p.name||"P1"),p2:isP2,at:now,intentId:p.__ccgFireIntentId}}))}catch(_){}
  // Input records intent only. The simulation loop is the sole buffered FIRE
  // executor, preventing one physical keyboard press from racing an immediate
  // shot against the same-frame held/buffer path.
  if(isP2)fireBuffer2=ATTACK_BUFFER_MS;else fireBuffer1=ATTACK_BUFFER_MS;
  return true
}
let gamepadDashDown=false,gamepadFireDown=false,activeGamepad=null;
function gamepadDirection(){
  const pads=typeof navigator!=="undefined"&&navigator.getGamepads?navigator.getGamepads():[];
  const gp=pads&&[...pads].find(pad=>pad&&pad.connected!==false);
  if(!gp)return null;
  let x=Number(gp.axes?.[0]||0),y=Number(gp.axes?.[1]||0);const dead=.35;x=Math.abs(x)>=dead?Math.sign(x):0;y=Math.abs(y)>=dead?Math.sign(y):0;
  if(gp.buttons?.[14]?.pressed)x=-1;if(gp.buttons?.[15]?.pressed)x=1;if(gp.buttons?.[12]?.pressed)y=-1;if(gp.buttons?.[13]?.pressed)y=1;
  return{x,y,gp,dir:x||y?{x,y}:null}
}
// R217: the canonical R49 input adapter owns connected-pad actions. The
// old direct poller is only a standalone pre-adapter compatibility path.
// Once ownership is observed, never re-arm the direct path in this page;
// a missing or torn-down adapter must not turn a held button into a new action.
let gamepadAdapterOwned=false;
function updateGamepad(){
  if(typeof window!=="undefined"&&typeof window.CCGLostSizzlerV141R49GamepadInput?.processSnapshot==="function")gamepadAdapterOwned=true;
  if(gamepadAdapterOwned||(typeof window!=="undefined"&&window.CCGDungeonControllerHost?.ownsGameplayContext())){activeGamepad=null;gamepadDashDown=false;gamepadFireDown=false;return}
  if(mode!=="playing"||!p1)return;const state=gamepadDirection();if(!state){activeGamepad=null;gamepadDashDown=false;gamepadFireDown=false;return}const {gp,dir}=state;
  // A replacement controller must not inherit held-button edges from the previous pad.
  const gamepadIdentity=String(gp.index??0)+":"+String(gp.id||"");
  if(activeGamepad!==gamepadIdentity){activeGamepad=gamepadIdentity;gamepadDashDown=false;gamepadFireDown=false}
  if(dir){p1.dir=dir;if(move1<=0){movePlayer(p1,dir.x,dir.y);move1=C.player.moveDelay*(p1.moveMultiplier||1)}}
  const firePressed=Boolean(gp.buttons?.[0]?.pressed);
  if(firePressed){
    const direction=attackDirection(p1,dir);
    if(!gamepadFireDown){
      if(!attackNowUnbuffered(p1,direction))queueAttack(p1,direction)
    }else if(fire1<=0)attackNowUnbuffered(p1,direction);
  }
  gamepadFireDown=firePressed;
  const dash=Boolean(gp.buttons?.[1]?.pressed);if(dash&&!gamepadDashDown)dashPlayer(p1,dir||p1.dir);gamepadDashDown=dash
}
function setDir(p,code){const m=p===p2?{KeyJ:{x:-1,y:0},KeyL:{x:1,y:0},KeyI:{x:0,y:-1},KeyK:{x:0,y:1}}:{ArrowLeft:{x:-1,y:0},KeyA:{x:-1,y:0},ArrowRight:{x:1,y:0},KeyD:{x:1,y:0},ArrowUp:{x:0,y:-1},KeyW:{x:0,y:-1},ArrowDown:{x:0,y:1},KeyS:{x:0,y:1}};if(m[code])p.dir=m[code]}
function beginDoorOpening(d,delay=900){
  const now=performance.now(),leaves=d.groupId?(host.doors||[]).filter(x=>x.groupId===d.groupId):[d];if(leaves.every(x=>x.open||x.opening))return;
  for(const leaf of leaves){leaf.locked=d.locked;leaf.opening=true;leaf.openingStart=now;leaf.openAt=now+delay;leaf.open=false;leaf.openSoundDone=false}S.sfx("dooropen");S.sfx("creak");host.revision++;
}
function updateDoors(){
  const now=performance.now();for(const d of host.doors||[])if(d.opening&&now>=d.openAt){d.opening=false;d.open=true;d.openingStart=0;d.openAt=0;if(!d.openSoundDone){d.openSoundDone=true;S.sfx("door")}host.revision++}
}
function closeNearbyDoor(p){if(!p||mode!=="playing")return false;const nearby=(host.doors||[]).filter(d=>d.type==="room"&&!d.locked&&d.open&&md(d,p)<=1).sort((a,b)=>md(a,p)-md(b,p)),d=nearby[0];if(!d){S.sfx("empty");showToast("NO OPEN DOOR IN REACH","Stand beside an open room door and press C to close it.","cyan",4200);return false}const leaves=d.groupId?host.doors.filter(x=>x.groupId===d.groupId):[d],blocked=leaves.some(leaf=>localPlayers().some(x=>x.x===leaf.x&&x.y===leaf.y)||host.enemies.some(e=>e.alive&&e.x===leaf.x&&e.y===leaf.y)||(host.stalker?.awake&&host.stalker.x===leaf.x&&host.stalker.y===leaf.y));if(blocked){showToast("DOORWAY BLOCKED","Move clear of the threshold before closing the door.","red",4200);return false}for(const leaf of leaves){leaf.open=false;leaf.opening=false;leaf.openAt=0;leaf.openingStart=0}S.sfx("door");showToast("DOOR CLOSED","Ordinary enemies cannot open it. The floor's one Death Stalker can. Reopen it by walking into the door.","green",5200);host.revision++;return true}
function tryDoor(p,x,y){
  const d=W.doorAt(host,x,y);if(!d)return true;
  if(d.open&&!d.locked)return true;
  if(d.opening)return false;

  if(!d.locked){
    beginDoorOpening(d,d.type==="room"?900:1000);
    return false;
  }
  if(d.type==="secret"){
    d.locked=false;d.hidden=false;stats.secrets++;run.stats.secrets++;S.sfx("secret");
    showToast("SECRET DOOR FOUND","A section of wall slides aside. The main quest never depends on secrets, but the loot might justify the nosiness.","gold",9000);
    updateQuests();beginDoorOpening(d,1150);return false
  }
  if(d.type==="switch"){S.sfx("locked");showToast("MECHANICAL GATE","A pressure switch elsewhere on this floor controls this door.","red",8500);return false}
  if(d.type==="room"){S.sfx("locked");showToast("DOOR SEALED","This room is locked by the current challenge. Finish what you started in here first.","red",7500);return false}
  if(p.bronzeKeys<=0){S.sfx("locked");showToast("LOCKED BRONZE DOOR","You need a bronze key. This is an optional branch, so leaving it cannot block the floor objective.","red",8500);return false}
  p.bronzeKeys--;d.locked=false;stats.doors++;shake=5;
  showToast("BRONZE DOOR UNLOCKED","The lock releases. The door is opening now.","gold",8500);updateQuests();beginDoorOpening(d,1050);return false
}
function chestScoreReward(chest){if(chest?.weightBridgeReward)return 1500;return 100+Math.min(400,Math.max(0,Math.floor(Number(chest?.depth)||0))*25)}
function chestBronzeDoorAlreadyPaid(chest){const roomId=Number(chest?.roomId);if(!Number.isFinite(roomId))return false;return(host.doors||[]).some(d=>d.type==="bronze"&&Number(d.roomId)===roomId&&!d.locked)}
// R310: the two fixed adventure caches use the canonical atomic inventory
// writer before committing chest score or opening. A full bag cannot eat
// a prize, and the vault's two potions are a single all-or-nothing claim.
function r310ClaimAdventureCache(p,chest,inventory){
  if(!chest?.r305VaultCache&&!chest?.r309RuneCache)return null;
  const loot=chest.loot;
  // Only an explicitly authored R336 vault can substitute a canonical portable supply.
  if(chest.r305VaultCache&&chest.r336VariedVault&&loot?.kind!=="potion"){
    const def=inventory.portableSupply(loot?.kind);
    if(!chest.active||chest.opened||!p||!def||loot.qty!==1)return false;
    return inventory.inventoryAdd(p,{kind:def.kind,name:def.name,short:def.short,qty:1});
  }
  const kind=chest.r305VaultCache?"potion":"mapReveal",qty=chest.r305VaultCache?2:1;
  if(!chest.active||chest.opened||!p||loot?.kind!==kind||loot.qty!==qty)return false;
  return inventory.inventoryAdd(p,{kind,name:loot.name,short:kind==="potion"?"POTION":"MAP",qty});
}
function openChest(p,chest){
  if(!chest?.active)return true;const roomKeyPaid=chestBronzeDoorAlreadyPaid(chest);if(chest.locked&&!roomKeyPaid&&p.bronzeKeys<=0){const now=performance.now();if(!chest._lockedFeedbackAt||now-chest._lockedFeedbackAt>=1200){chest._lockedFeedbackAt=now;S.sfx("locked");showToast("LOCKED CHEST","A bronze key opens it. Come back after finding one.","red",4200,{dropIfBusy:true})}return false}
  if(!chest.loot&&!chest.weightBridgeReward)chest.loot=PGR.lootForChest(chest,run,Math.random);
  const def=PGR.portableSupply(chest.loot?.kind);
  let adventureClaim=r310ClaimAdventureCache(p,chest,PGR);
  if(def&&adventureClaim===null){
    adventureClaim=Boolean(!chest.opened&&chest.loot.qty===1&&PGR.inventoryAdd(p,{kind:def.kind,name:def.name,short:def.short,qty:1}));
    if(adventureClaim)chest.r317PortableLootDelivered=true;
  }
  if(adventureClaim===false){
    const now=performance.now();
    if(!Number.isFinite(chest._r310FullAt)||now-chest._r310FullAt>=1200){chest._r310FullAt=now;showToast("INVENTORY FULL","Free enough space for the complete cache reward. The chest has not been claimed.","red",4500,{dropIfBusy:true})}
    return false;
  }
  // The late R1 confirmation owner must not recover loot already delivered here.
  if(adventureClaim===true&&(chest.r305VaultCache||chest.r309RuneCache))chest.r312AdventureLootDelivered=true;
  const paidBronzeKey=Boolean(chest.locked&&!roomKeyPaid);if(chest.locked&&!roomKeyPaid)p.bronzeKeys--;if(paidBronzeKey)try{window.CCGLostSizzlerVoice?.say?.("chestUnlocked",{cooldown:0})}catch(_){}chest.locked=false;
  chest.opened=true;chest.openedAt=performance.now();chest.active=false;host.revision++;run.stats.chests++;S.sfx("chest");shake=4;
  const loot=chest.loot||(chest.weightBridgeReward?(PGR.magicSackTier?.(p)||0)<3?{kind:"magicSack",rarity:"GOLD MEDAL",name:"Magic Sack"}:{kind:"mapReveal",rarity:"GOLD MEDAL",name:"Cartographer's Eye"}:PGR.lootForChest(chest,run,Math.random)),evolvingWeapon=loot.kind==="weaponLoot"&&Boolean(window.CCGLostSizzlerV142R47FirearmEvolution),name=evolvingWeapon?"WEAPON CACHE":loot.weapon?.displayName||loot.name||loot.kind.toUpperCase(),col=loot.rarity==="GOLD MEDAL"?P.gold:loot.rarity==="ZZAP! 97%"?P.pink:P.cyan,scoreReward=chestScoreReward(chest);
  chest.rewardScore=scoreReward;score+=scoreReward;
  showToast(chest.weightBridgeReward?"TRICKSTER CACHE OPENED":"CHEST OPENED",chest.weightBridgeReward?`The far-side prize pays off: ${name}, +${scoreReward.toLocaleString()} score and a high-tier bridge reward.`:`Inside: ${name}. +${scoreReward.toLocaleString()} score.`,loot.rarity==="GOLD MEDAL"?"gold":loot.rarity==="ZZAP! 97%"?"red":"cyan",chest.weightBridgeReward?9000:7000);
  floatText(chest.x,chest.y,`+${scoreReward.toLocaleString()} SCORE`,P.gold,{life:2600});
  setTimeout(()=>{if(["playing","inventory"].includes(mode)){floatPickupText(p,name,col);if(adventureClaim!==true)applyLoot(loot,p)}},500);
  return true
}
function tryChest(p,x,y){
  const c=W.chestAt(host,x,y);
  if(!c||!p)return true;
  // The renderer paints chests before live actors and full-tile objects.
  // Old saves and reward drops can put a locked chest beneath one of them:
  // its key warning must not fire until that chest can actually be seen.
  const at=q=>q&&q.x===x&&q.y===y;
  const covered=(host.enemies||[]).some(e=>e?.alive&&at(e))||
    (host.stalker?.awake&&!host.stalker.permanentlyBanished&&at(host.stalker))||
    (host.guardian?.alive!==false&&at(host.guardian))||
    (host.blockingDecor||[]).some(d=>at(d)&&!d.destroyed&&Number(d.hp??1)>0)||
    (host.deathCaches||[]).some(d=>d?.active&&at(d))||
    (host.shops||[]).some(s=>s?.active&&at(s))||
    [host.trader,host.startShop,host.rescue].some(s=>s?.active!==false&&at(s));
  if(covered)return true;
  // Movement is always one tile at a time, including diagonal/dash steps.
  // Do not interact with a distant or camera-clipped chest via stale input.
  if(Math.max(Math.abs(p.x-x),Math.abs(p.y-y))>1||
     (typeof tileInRenderView==="function"&&!tileInRenderView(x,y,2)))return true;
  return openChest(p,c)
}
// R417: stationary friendly actors block player movement only. Do not change
// the world's generation, projectile or enemy pathfinding walkability contract.
function r417NpcAt(h,x,y){
  if(!h)return null;
  const at=n=>n&&n.active!==false&&n.x===x&&n.y===y;
  const shops=h.shops?.length?h.shops:[h.trader].filter(Boolean);
  const shop=shops.find(n=>n?.active&&at(n));
  if(shop)return {npc:shop,kind:"shop"};
  if(at(h.r413Instructor))return {npc:h.r413Instructor,kind:"instructor"};
  if(at(h.r349Questgiver))return {npc:h.r349Questgiver,kind:"quest"};
  const resident=(h.r414Residents||[h.r383Resident].filter(Boolean)).find(n=>n?.active&&at(n));
  if(resident)return {npc:resident,kind:"resident"};
  // The escorted scout remains a moving companion, not a permanent obstacle.
  if(at(h.rescue)&&!h.rescue.rescued&&!h.rescue.following)return {npc:h.rescue,kind:"rescue"};
  return null;
}
function r417PlayerWalkable(map,x,y,h){return W.playerWalkable(map,x,y,h)&&!r417NpcAt(h,x,y)}
function r417BumpNpc(p,target,dash){
  if(!p||!target||mode!=="playing"||dash||md(p,target.npc)!==1)return false;
  if(target.kind==="shop")return Boolean(openShop(target.npc,p));
  if(target.kind==="instructor"){
    return r491InstructorDialogue(target.npc);
  }
  if(target.kind==="quest"||target.kind==="resident")return r418OpenDialogue(p,target);
  // Rescue is a companion encounter, not a contract acceptance.
  if(target.kind==="rescue"){triggerRescue(p);return true}
  return false;
}
function diagonalClear(dx,dy,p){if(!dx||!dy)return true;return r417PlayerWalkable(world.map,p.x+dx,p.y,host)&&r417PlayerWalkable(world.map,p.x,p.y+dy,host)}
function activateSwitch(s,p,shot=false){
  if(!s?.active)return false;
  if(s.r321Reset){
    const reset=window.CCGLostSizzlerV142R115FloorTrials?.resetStone?.(world,host,p,s,shot,localPlayers());
    if(reset){S.sfx("door");showToast("STONEWORK RESET","The stone returned to its starting position.","cyan",4500);updateQuests()}
    return Boolean(reset);
  }
  if(s.weightBridgeSwitch){
    const b=host.weightBridge;
    if(!shot){if(b?.collapsed)showToast("BRIDGE SWITCH — SHOOT IT","The mechanism is mounted out of reach. Fire one shot into the switch to deploy the replacement bridge.","cyan",6500);return false}
    if(!b?.collapsed||b.rebuilt){showToast("BRIDGE MECHANISM","The old bridge has not collapsed yet.","cyan",4200);return false}
    s.active=false;s.toggled=true;b.rebuilt=true;b.collapsed=false;b.stabilized=true;
    S.sfx("door");shake=Math.max(shake,5);showToast("NEW BRIDGE DEPLOYED","A reinforced replacement bridge slides across the pit. You can now get back onto the floor and hunt the thief who stole your stash.","green",9000);host.revision++;updateQuests();return true
  }
  if(s.shotOnly&&!shot)return false;
  s.active=false;s.toggled=true;const d=host.doors.find(x=>x.id===s.doorId);if(d){d.locked=false;if(s.revealSecret){d.hidden=false;d.discovered=true;stats.secrets++;run.stats.secrets++;showToast("REMOTE SECRET REVEALED","A suspicious wall elsewhere in the dungeon has opened. Shooting switches is now apparently accepted maintenance procedure.","gold",8500)}else{showToast(shot?"WALL SWITCH SHOT":"WALL SWITCH",`A remote gate begins grinding open${s.remote?" elsewhere in the dungeon":""}.`,"green",7000)}beginDoorOpening(d,s.revealSecret?1150:1050)}S.sfx(s.revealSecret?"secret":"door");host.revision++;return true
}
function triggerSwitch(p){for(const s of host.switches||[])if(s.active&&!s.shotOnly&&s.x===p.x&&s.y===p.y)activateSwitch(s,p,false)}
function triggerShrine(p){for(const s of host.shrines||[])if(s.active&&s.x===p.x&&s.y===p.y){const practice=run?.tutorialSandbox&&run.trainingChamber==="quest-basics"&&s.id===host.trainingFixture?.shrineId,q=practice?run.r349Contracts?.[String(run.floor)]:null;if(practice&&(!q||q.stat!=="shrines"||q.claimed||r492PracticeShrine(host,q)!==s)){showToast("SPEAK TO SISTER ROWAN","Accept the quest before activating the practice shrine.","gold",6000);return false}s.active=false;if(practice&&q.r492PracticeShrineId!=null)q.r492PracticeActivated=true;run.stats.shrines++;S.sfx("shrine");const n=Math.random();if(n<.34){p.maxHealth++;p.health=Math.min(p.maxHealth,p.health+2);p.hpBarMs=3000;showToast("SHRINE OF ENDURANCE","+1 maximum health and +2 health now.","green")}else if(n<.68){p.damageBonus=(p.damageBonus||0)+1;p.maxMana=Math.max(30,p.maxMana-8);p.mana=Math.min(p.mana,p.maxMana);showToast("CURSED FIRE BUTTON","+1 damage, but maximum ammo falls by 8. Power usually sends an invoice.","red",7200)}else{p.armor=Math.min(PGR.armourCap?.(p)||12,p.armor+4);run.alert=Math.min(100,run.alert+18);showToast("NOISY SHRINE","+4 armour, but the dungeon alert level jumps sharply.","gold")}}}
const trapCycleHits=new Map();
function trapCycleId(t,now=performance.now()){
  const period=Math.max(1,Number(t?.period)||1),phase=Number(t?.phase)||0;
  return Math.floor((Number(now)+phase)/period)
}
function trapContactKey(p,t){return `${String(p?.id||p?.name||"P1")}|${String(t?.id||`${t?.x},${t?.y}`)}`}
function applyActiveTrapContact(p,t,now=performance.now()){
  if(!p||!t?.active||mode!=="playing")return false;
  if(Number(t.x)!==Number(p.x)||Number(t.y)!==Number(p.y)||!SYS.trapActive(t,now))return false;
  const key=trapContactKey(p,t),cycle=trapCycleId(t,now);
  if(trapCycleHits.get(key)===cycle){authoritativeTrapState.trapContactBlocks++;return false}
  const beforeHealth=Number(p.health||0),beforeArmor=Number(p.armor||0),beforeInvuln=Math.max(0,Number(p.invuln||0)),beforeDeaths=Number(run?.stats?.deaths||0);
  // A validated physical floor-trap contact owns its own one-hit-per-cycle
  // ledger. Existing enemy/post-hit invulnerability must not make a player
  // ghost through an ACTIVE trap and leave the tile before the retry can land.
  p.invuln=0;
  authoritativeDamagePlayer(p,1,false,`${String(t.kind||"floor")} trap`);
  const afterHealth=Number(p.health||0),damageAt=Number(p.__ccgLastDamageAt||0),damageSource=String(p.__ccgLastDamageSource||""),afterDeaths=Number(run?.stats?.deaths||0);
  const healthLost=afterHealth<beforeHealth,deathRecorded=afterDeaths>beforeDeaths,verified=(healthLost||deathRecorded)&&/trap/i.test(damageSource);
  if(!verified){p.invuln=beforeInvuln;authoritativeTrapState.damageRetries++;return false}
  p.invuln=Math.max(beforeInvuln,Math.max(0,Number(p.invuln||0)));
  trapCycleHits.set(key,cycle);
  authoritativeTrapState.trapHits++;
  const trapKind=["fire","spike","shock"].includes(String(t.kind||"").toLowerCase())?String(t.kind).toLowerCase():"other";
  authoritativeTrapState.trapHitsByKind[trapKind]=(Number(authoritativeTrapState.trapHitsByKind[trapKind])||0)+1;
  if(Number(p.armor||0)!==beforeArmor)p.armor=beforeArmor;
  S.sfx("trap");
  showToast(`${String(t.kind||"floor").toUpperCase()} TRAP`,"The floor was trying to tell you something. -1 health.","red");
  try{dispatchEvent(new CustomEvent("ccg:trap-damage",{detail:{playerId:String(p.id||p.name||"P1"),trapId:String(t.id||`${t.x},${t.y}`),kind:String(t.kind||"floor"),x:Number(t.x),y:Number(t.y),at:damageAt,beforeHealth,afterHealth:Number(p.health||0),cycle}}))}catch(_){}
  return true
}
function activeTrapAtPlayer(p,now=performance.now()){
  if(!p)return null;
  return(host.traps||[]).find(t=>t?.active&&Number(t.x)===Number(p.x)&&Number(t.y)===Number(p.y)&&SYS.trapActive(t,now))||null
}
function applyCurrentActiveTrapContact(p,now=performance.now()){
  const trap=activeTrapAtPlayer(p,now);
  return trap?applyActiveTrapContact(p,trap,now):false
}
function triggerTrap(p){return applyCurrentActiveTrapContact(p,performance.now())}
const authoritativeTrapState={trapHits:0,trapHitsByKind:{fire:0,spike:0,shock:0,other:0},rearms:0,cycleRearms:0,contactExitRearms:0,simulationPasses:0,monitorPasses:0,damageRetries:0,trapContactBlocks:0,trapProtectionBlocks:0,directTrapRepairs:0};
function resetAuthoritativeTrapContacts(){const count=trapCycleHits.size;if(count){trapCycleHits.clear();authoritativeTrapState.rearms+=count}return true}
function rearmInactiveTrapContacts(){
  const now=performance.now(),playersById=new Map(localPlayers().map(p=>[String(p?.id||p?.name||"P1"),p]));
  for(const [key,cycle] of [...trapCycleHits.entries()]){
    const split=key.indexOf("|"),playerId=split>=0?key.slice(0,split):key,trapId=split>=0?key.slice(split+1):"";
    const p=playersById.get(playerId),t=(host.traps||[]).find(row=>String(row?.id||`${row?.x},${row?.y}`)===trapId);
    const leftTile=Boolean(p&&t&&(Number(p.x)!==Number(t.x)||Number(p.y)!==Number(t.y)));
    if(!p||!t||!t.active||leftTile||!SYS.trapActive(t,now)){
      trapCycleHits.delete(key);authoritativeTrapState.rearms++;if(leftTile)authoritativeTrapState.contactExitRearms++
    }else if(trapCycleId(t,now)!==cycle){
      trapCycleHits.delete(key);authoritativeTrapState.cycleRearms++
    }
  }
  return true
}
function updateActiveTrapContacts(source="simulation"){
  rearmInactiveTrapContacts();
  const now=performance.now();
  let hit=false;
  for(const p of localPlayers()){
    if(!p||Number(p.health||0)<=0)continue;
    for(const t of host.traps||[])if(applyActiveTrapContact(p,t,now)){hit=true;break}
  }
  if(source==="monitor")authoritativeTrapState.monitorPasses++;else authoritativeTrapState.simulationPasses++;
  return hit
}
const authoritativeTrapApi=Object.freeze({
  version:"V10.42-r58-core",
  gameplayOwnership:true,
  damageValidatedTrapContact:(p,t)=>applyActiveTrapContact(p,t,performance.now()),
  guaranteeTrapContactDamage:(p,t,beforeHealth,beforeArmor)=>{
    if(Number(p?.health||0)<Number(beforeHealth||0)){if(Number(p?.armor||0)!==Number(beforeArmor||0))p.armor=beforeArmor;return true}
    return applyActiveTrapContact(p,t,performance.now())
  },
  damageOccupiedActiveTraps:()=>updateActiveTrapContacts("simulation"),
  reset:resetAuthoritativeTrapContacts,
  rearmInactiveTrapContacts,
  rearmStaleCycleContact:(p,t,now=performance.now())=>{const key=trapContactKey(p,t),cycle=trapCycleId(t,now),old=trapCycleHits.get(key);if(old!=null&&old!==cycle){trapCycleHits.delete(key);authoritativeTrapState.cycleRearms++}return{contactKey:key,cycle}},
  updateTrapContacts:updateActiveTrapContacts,
  trapActive:(t,now=performance.now())=>Boolean(t?.active&&SYS.trapActive(t,now)),
  trapCycleId,
  withValidatedTrapContact:(p,t,callback)=>typeof callback==="function"?callback():false,
  get state(){return authoritativeTrapState}
});
window.CCGLostSizzlerV142R19MobileTrapLayoutStability=authoritativeTrapApi;
window.CCGLostSizzlerV142R58AuthoritativeTrapCore=authoritativeTrapApi;
// R348: the escort is a world NPC, never part of the player's death loot.
function r348LeaveScoutAtDeathCache(hostState,cache){
  const scout=hostState?.rescue;
  if(!scout?.following||scout.rescued||!Number.isFinite(cache?.x)||!Number.isFinite(cache?.y))return false;
  scout.x=scout.rx=cache.x;scout.y=scout.ry=cache.y;
  scout.following=false;scout.found=true;scout.rescued=false;scout.r348WaitingAtDeath=true;
  delete scout._ccgLaggingVoiceAt;delete scout._ccgSanctuaryVoice;
  return true;
}
function triggerRescue(p){const r=host.rescue;if(!r||r.rescued)return;if(!r.following&&md(p,r)<=1){const recovering=r.r348WaitingAtDeath===true;r.following=true;r.found=true;delete r.r348WaitingAtDeath;showToast(recovering?"CCG SCOUT REJOINED":"CCG SCOUT FOUND","Escort the scout itself into one of the permanently lit sanctuary rooms. It follows the nearest player.","green",9000);const activeRun=run;setTimeout(()=>{try{if(run===activeRun&&mode==="playing"&&r.following&&!r.rescued)window.CCGLostSizzlerVoice?.say?.("escortScout",{cooldown:0})}catch(_){}},2400)}}
function triggerArena(p){for(const a of host.arenas||[])if(!a.triggered&&W.roomAt(world,p.x,p.y)===a.roomId){a.triggered=true;a.wave=1;SYS.lockRoomDoors(host,a.roomId,true);showToast("ARENA LOCKDOWN","Doors sealed. Survive the ambush to reopen them and earn a bonus chest.","red",7000);spawnArenaWave(a,4)}}
function timedChamberCountdown(t=null){const node=document.getElementById("timed-chamber-countdown");if(!node)return;const active=t||((host?.timedRooms||[]).find(row=>row?.triggered&&!row?.cleared));if(!active){node.classList.add("hidden");node.textContent="TIMED CHAMBER · 30s";return}const seconds=Math.max(0,Math.ceil(Number(active.timeLeft||0)/1000));node.textContent=`TIMED CHAMBER · ${seconds}s`;node.classList.remove("hidden")}
function triggerTimed(p){
  // A defeated local explorer cannot start a survival trial.
  if(!p||!(p.health>0))return;
  for(const t of host.timedRooms||[])if(!t.triggered&&!t.cleared&&W.roomAt(world,p.x,p.y)===t.roomId){
    t.triggered=true;t.timeLeft=30000;timedChamberCountdown(t);
    const stalker=(host.enemies||[]).find(e=>e.deathStalker&&e.voidStalker);
    t.hunterId=stalker?.id||`death-stalker-floor-${run.floor||1}`;
    const alreadyDefeated=!stalker?.alive||Boolean(t.stalkerDefeated||(host.defeatedDeathStalkers||[]).includes(t.hunterId));
    if(!alreadyDefeated){
      // Keep the floor's existing Stalker. Never teleport it into an occupied
      // room-centre tile; if no safe tile exists, it keeps its current position.
      const q=timedHunterSpawnCell(t.roomId,p,stalker);
      if(q){stalker.x=q.x;stalker.y=q.y;stalker.rx=q.x;stalker.ry=q.y}
      stalker.timedHunter=true;stalker.aiState="chase";
      stalker.lastSeen={x:p.x,y:p.y};stalker.memoryMs=999999;stalker.searchMs=0;
      stalker.moveCooldown=250;stalker.attackCooldown=420;
      showToast("TIMED CHAMBER — DEATH STALKER","This is the floor's one Death Stalker. Collect Banishment Essence, distil a Flask at an Alchemist, then press B in range — or survive until the chamber timer expires.","red",11000);
    }else showToast("TIMED CHAMBER — STALKER BANISHED","This floor's Death Stalker has already been permanently destroyed. Survive the remaining chamber trial for the reward.","green",8500);
  }
}
function timedHunterSpawnCell(roomId,player,stalker){
  const room=world.rooms?.[roomId];if(!room)return null;
  const centre={x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)};
  const occupied=(rows,q,active)=>Array.isArray(rows)&&rows.some(o=>o&&active(o)&&o.x===q.x&&o.y===q.y);
  return puzzleFloorCells(roomId).filter(q=>{
    if(Math.abs(q.x-player.x)+Math.abs(q.y-player.y)<=1)return false;
    if(occupied(host.items,q,o=>o.active!==false)||
       occupied(host.chests,q,o=>o.active!==false)||
       occupied(host.deathCaches,q,o=>o.active!==false)||
       occupied(host.switches,q,o=>o.active!==false)||
       occupied(host.shrines,q,o=>o.active!==false)||
       occupied(host.shops,q,o=>o.active!==false)||
       occupied(host.generators,q,o=>o.alive===true))return false;
    if([host.guardian,host.stalker,host.rescue,host.trader].some(o=>o&&o.x===q.x&&o.y===q.y&&o.alive!==false&&!o.permanentlyBanished&&!o.rescued))return false;
    return !occupied(host.enemies,q,o=>o!==stalker&&o.alive===true);
  }).sort((a,b)=>{
    const da=Math.abs(a.x-centre.x)+Math.abs(a.y-centre.y);
    const db=Math.abs(b.x-centre.x)+Math.abs(b.y-centre.y);
    return da-db||a.y-b.y||a.x-b.x;
  })[0]||null;
}
// R349: optional campaign contracts, held in the run ledger rather than loot.
function r349ContractSpec(floor){
  const roles=[
    {name:"MARA STONEWARD",role:"orin",title:"The Broken Patrol",stat:"kills",goal:6,task:"Defeat 6 enemies",gold:4},
    {name:"ELARA QUILL",role:"nix",title:"The Lost Records",stat:"chests",goal:2,task:"Open 2 treasure chests",gold:4},
    {name:"GARRICK ASH",role:"bex",title:"The Corrupted Guard",stat:"champions",goal:1,task:"Defeat 1 champion",gold:5},
    {name:"SISTER ROWAN",role:"alchemist",title:"Forgotten Blessings",stat:"shrines",goal:1,task:"Activate 1 shrine",gold:3},
    {name:"BRAM COPPERHAND",role:"merchant",title:"Silence the Foundry",stat:"generators",goal:1,task:"Destroy 1 monster generator",gold:5},
    {name:"TAMSIN VEIL",role:"scout",title:"Behind the Stone",stat:"secrets",goal:1,task:"Discover 1 secret",gold:5},
    {name:"OSRIC FEN",role:"orin",title:"Uncharted Depths",stat:"rooms",goal:5,task:"Explore 5 new rooms",gold:4}
  ];
  return roles[(floor-2)%roles.length];
}
// Offer only contracts with sufficient remaining floor targets.
function r382ContractCatalogue(floor){
  const base=r349ContractSpec(floor);
  // R419: purpose-led, floor-local adventures. No routine kill/chest quotas.
  const adventures={
    wardens:["The Sigil Guard","wardens",1,"Defeat every remaining Sigil defender and clear their chamber.","The Sigil guard still holds the chamber. Break their defence and return alive.",8,"body","Sigilguard Cuirass"],
    arena:["The Sealed Fighting Pit","arena",1,"Enter the sealed arena and defeat every wave to free the chamber.","The gates have shut behind the last expedition. End the ambush and make the chamber safe again.",7,"hands","Pitwarden Grips"],
    rescue:["The Missing Expedition","rescue",1,"Find the trapped scout and escort them into a lit sanctuary.","A scout never returned from the lower passages. Bring them back alive; I will be waiting here.",7,"feet","Pathfinder Boots"],
    memory:["The Sealed Archive","memory",1,"Reproduce the ancient vault's memory sequence.","An old vault contains the records of this dungeon. Its stones remember a pattern. Discover it.",7,"head","Lorekeeper Circlet"],
    torches:["The Fourfold Flame","torches",1,"Light the four ritual torches in the correct order.","The old flamekeepers sealed their treasury with a ritual. Restore their lights in the right order.",7,"trinket","Emberheart Talisman"],
    bridge:["The Stolen Relics","bridge",1,"Cross the weight bridge, rebuild the crossing and defeat the thief.","A thief has been raiding the far-side cache. Find a way across and recover what was stolen.",8,"hands","Thiefbane Gloves"],
    timed:["The Bell of Dread","timed",1,"Enter the timed chamber and survive its trial.","The cursed chamber closes around those who enter. Survive until its curse releases you.",7,"body","Dreadguard Cuirass"],
    champions:["The Corrupted Guard","champions",1,"Defeat the named corrupted champion.","One of the dungeon's corrupted champions still holds the halls. Seek out the named foe and put an end to its reign.",5,"body","Oathkeeper Mail"],
    generators:["Silence the Foundry","generators",1,"Destroy the remaining summoning source.","Creatures pour out of a foul source deep in these halls. Destroy it before more arrive.",5,"hands","Runebreaker Gauntlets"],
    shrines:["Forgotten Blessings","shrines",1,"Restore the power of the remaining shrine.","An ancient shrine lies untouched. Awaken its blessing and tell me what you find.",3,"trinket","Rowan's Blessing"],
    secrets:["Behind the Stone","secrets",1,"Uncover the remaining concealed passage.","The builders left a hidden passage in these halls. Find its entrance; the stonework will give it away.",5,"head","Veilseeker Hood"],
    nest:["The Dustweb Infestation","nest",1,"Clear the Dustweb Nest of its remaining spiders.","The nest is spreading into the passages. Destroy its brood so the halls are safe again.",7,"body","Silkward Vest"],
    horde:["Break the Bone Horde","horde",1,"Destroy the remaining skeletons in the Bone Horde.","The dead have risen together. Shatter the horde before it can overrun the passages.",8,"hands","Bonebreaker Grips"],
    boulder:["The Rolling Menace","boulder",1,"Trigger the rolling boulder, escape its lane and let it crash safely.","An unstable stone blocks a corridor. Release it from a safe position and get out of its path.",7,"feet","Stonepath Boots"],
    expedition:["The Lost Expedition Notes","expedition",3,"Read all three scattered expedition notes and unlock their hidden supply cache.","The old expedition left its route in three separate chambers. Reassemble their findings to reveal the supplies.",8,"head","Wayfarer Circlet"],
    runes:["The Four Bound Runes","runes",1,"Solve the linked four-rune puzzle by lighting every rune.","Four bound runes change each other's state. Restore all of them to open the sealed cache.",8,"trinket","Runebinder Pendant"],
    stone:["The Silent Stone","stone",1,"Push the stone block along its track onto the pressure plate.","A stone mechanism guards a cache. Use its track and reset plate to restore the ancient lock.",8,"hands","Stonewright Gloves"],
    brake:["Silence the Crossbows","brake",1,"Disable the marked crossbow gallery using its service brake.","A gallery's crossbows are still firing. Find the service brake beside the lane and lock the mechanism.",7,"body","Boltsward Mail"],
    sluice:["The Three Cisterns","sluice",1,"Balance the three linked cisterns at two measures each.","The old water system is out of balance. Transfer water between its valves until all three cisterns are equal.",8,"trinket","Tidekeeper Charm"],
    relicSeals:["The Four Archive Seals","relicSeals",4,"Activate the four scattered archive seals.","The archive is held together by ancient seals in separate chambers. Restore their power and report back.",8,"head","Archivist Circlet"],
    cryptBraziers:["Restore the Crypt Beacons","cryptBraziers",10,"Carry a burning torch and ignite all ten cold crypt braziers.","Darkness has swallowed the crypt. Bring fire through its chambers and restore their beacons.",9,"trinket","Flamekeeper Amulet"],
    forgeValves:["Cool the Ember Forge","forgeValves",3,"Shoot open all three pressure valves in the forge's hazard network.","The forge is dangerously overheated. Its inaccessible valves respond to weapon fire; open them from safe ground.",8,"body","Forgeward Mail"],
    oathbreakers:["Hunt the Three Oathbreakers","oathbreakers",3,"Defeat all three marked Oathbreaker champions.","Three sworn guardians have turned against their order. Hunt each one before returning to me.",10,"hands","Oathbreaker Grips"],
    mirrorSeals:["The Mirror Maze Seals","mirrorSeals",4,"Shoot the four numbered mirror seals in the shown order. A wrong shot resets the sequence.","The maze's arcane seals respond to a prescribed sequence. Read the order before firing; a mistake awakens a guard.",9,"head","Mirrorguard Crown"],
    merchantEscort:["Safe Passage for the Merchant","merchantEscort",1,"Find the stranded merchant and escort them into a sanctuary.","A travelling merchant is trapped beyond the safe halls. Stay close and guide them to a lit sanctuary.",6,"feet","Caravan Guard Boots"],
    prismSurvey:["The Last Lightkeepers","prismSurvey",3,"With a lit torch, step onto each paired Gloom Prism just after its charge ends.","The prisms pulse in turns. Take a lit torch and inspect all three pairs in their recovery intervals. Return with your findings.",9,"trinket","Lightkeeper Charm"],
    twilightHunt:["The Twilight Hunters","twilightHunt",2,"Defeat the marked Frost Weaver and Lantern Revenant.","Two hunters threaten the expedition: one freezes the passages and the other steals our light. Find and defeat the two marked creatures before returning.",9,"head","Twilight Hunter Circlet"],
    rooms:["The Uncharted Halls","rooms",3,"Survey three unexplored chambers beyond the sanctuary.","Our maps have blank spaces. Visit the unexplored halls and return with knowledge of what lies beyond.",4,"feet","Cartographer Boots"]
  };
  const preferences={
    "MARA STONEWARD":["horde","nest","wardens","arena","rescue","champions","timed"],
    "ELARA QUILL":["expedition","runes","memory","secrets","rooms","torches"],
    "GARRICK ASH":["horde","brake","wardens","champions","timed","arena","generators"],
    "SISTER ROWAN":["sluice","torches","shrines","rescue","memory"],
    "BRAM COPPERHAND":["stone","brake","boulder","bridge","generators","arena","secrets"],
    "TAMSIN VEIL":["nest","expedition","rescue","secrets","rooms","timed"],
    "OSRIC FEN":["runes","sluice","stone","memory","timed","rooms","torches"]
  };
  // Give rare, generated optional encounters a chance before ubiquitous
  // room surveys and hordes, while retaining each resident's preferences.
  const trials=["relicSeals","cryptBraziers","forgeValves","oathbreakers","mirrorSeals"];
  const rare=["brake","sluice","stone","runes","expedition","boulder","nest","merchantEscort"];
  const preferred=preferences[base.name]||[];
  const order=[...new Set([...trials,"prismSurvey","twilightHunt",...preferred.filter(k=>rare.includes(k)),...rare,...preferred,...Object.keys(adventures)])];
  return order.map(key=>{
    const [title,stat,goal,task,brief,gold,slot,rewardName]=adventures[key];
    const rarity=floor>=11?"GOLD MEDAL":floor>=6||key==="wardens"?"SIZZLER":"UNCOMMON";
    return {...base,title,stat,goal,task,brief,gold,reward:{slot,name:rewardName,rarity}};
  });
}
// R492: survey each complete prism mechanism during its own recovery
// interval. This is a new optional movement/timing objective, not another
// trap type or a renamed room-visit quota.
function r492PrismSurveyTargets(hostState){
  const rows=(hostState?.hazardRooms||[]).filter(h=>h?.type==="gloomPrism"&&h.r489CanonicalGallery===true);
  if(rows.length!==1)return [];
  const h=rows[0],cells=h.cells;
  if(!h.id||h.roomId==null||h.groups!==3||!Array.isArray(cells)||cells.length!==6||
    !Number.isFinite(h.period)||!Number.isFinite(h.warningMs)||!Number.isFinite(h.activeMs)||
    h.warningMs<800||h.activeMs<300||h.period<=h.warningMs+h.activeMs||
    h.r341Disabled||h.v142WardenCleansed)return [];
  if(new Set(cells.map(q=>q.x+","+q.y)).size!==6)return [];
  const result=[];
  for(let unit=0;unit<3;unit++){
    const pair=cells.filter(q=>q.r485Unit===unit);
    if(pair.length!==2||!pair.every(q=>q.group===unit&&q.r485Length===2&&Number.isSafeInteger(q.x)&&Number.isSafeInteger(q.y))||
      ![0,1].every(i=>pair.some(q=>q.r485Segment===i))||Math.abs(pair[0].x-pair[1].x)+Math.abs(pair[0].y-pair[1].y)!==1)return [];
    const anchor=pair.find(q=>q.r485Segment===0);
    result.push({id:String(h.id)+":survey:"+unit,roomId:h.roomId,x:anchor.x,y:anchor.y,done:Array.isArray(h.r492SurveyedPrisms)&&h.r492SurveyedPrisms.includes(unit)});
  }
  return result;
}
function r492RecordPrismSurvey(p,hostState,runState,worldState,elapsed,systems,worldOwner){
  if(!p||!(p.health>0)||!Number.isFinite(p.torchMs)||p.torchMs<=0||runState?.floor!==15||runState.daily||runState.specialMode||runState.tutorial||runState.tutorialSandbox||!Number.isFinite(elapsed)||elapsed<0||systems.inSanctuary(worldState,p.x,p.y))return false;
  const key=String(runState.floor),quests=[runState.r349Contracts?.[key],...r414FloorResidentContracts(runState)].filter(q=>q?.stat==="prismSurvey"&&!q.claimed&&!q.r492Withdrawn&&!q.r492Completed&&Array.isArray(q.encounterTargets));
  if(!quests.length)return false;
  const h=(hostState.hazardRooms||[]).find(q=>q.type==="gloomPrism"&&q.r489CanonicalGallery===true);
  const rows=r492PrismSurveyTargets(hostState);
  if(!h||rows.length!==3||worldOwner.roomAt(worldState,p.x,p.y)!==h.roomId)return false;
  const cell=h.cells.find(q=>q.x===p.x&&q.y===p.y);
  if(!cell)return false;
  const row=rows[cell.r485Unit],state=systems.hazardCellState(h,p.x,p.y,elapsed);
  if(!row||row.done||!quests.some(q=>q.encounterTargets.includes(row.id))||state.stage!=="recover"||state.active||state.warning||state.group!==cell.group||state.cycle<0)return false;
  if(!Array.isArray(h.r492SurveyedPrisms))h.r492SurveyedPrisms=[];
  h.r492SurveyedPrisms.push(cell.r485Unit);
  hostState.revision=(Number(hostState.revision)||0)+1;
  return true;
}
function r382ContractTargets(hostState,stat){
  if(stat==="prismSurvey")return r492PrismSurveyTargets(hostState);
  if(!hostState)return [];
  const targets=(rows,done,valid=()=>true)=>(rows||[]).filter(q=>q&&q.id!=null&&valid(q)).map(q=>({id:String(q.id),done:done(q),roomId:q.roomId,...(Number.isSafeInteger(q.x)&&Number.isSafeInteger(q.y)?{x:q.x,y:q.y}:{}),label:q.championName?(window.CCGDungeonEnemyIdentity?.label?.(q)||q.championName):null}));
  if(stat==="twilightHunt"){
    // Bind only original standard actors; mandatory, named or encounter-owned
    // enemies must never be repurposed. Reject ambiguous IDs across the host.
    const enemies=hostState.enemies||[],counts=new Map(),mandatory=new Set((hostState.sigilDefenderIds||[]).map(String));
    for(const e of enemies)if(e?.id!=null){const id=String(e.id);counts.set(id,(counts.get(id)||0)+1)}
    return targets(enemies,e=>e.alive===false,e=>/^e\d+$/.test(String(e.id))&&counts.get(String(e.id))===1&&!mandatory.has(String(e.id))&&
      ["frostWeaver","lanternRevenant"].includes(e.kind)&&typeof e.alive==="boolean"&&
      !e.champion&&!e.guardian&&!e.follower&&!e.sigilDefender&&!e.exitWarden&&!e.r115TrialTarget&&!e.bridgeThief&&!e.spiderNestId&&!e.skeletonHordeId)
      .map(row=>{const kind=enemies.find(e=>String(e.id)===row.id).kind;return {...row,kind,label:kind==="frostWeaver"?"Frost Weaver":"Lantern Revenant"}});
  }
  if(stat==="wardens")return targets(hostState.enemies,q=>q.alive===false,q=>typeof q.alive==="boolean"&&(q.sigilDefender===true||(hostState.sigilDefenderIds||[]).includes(q.id)));
  if(stat==="arena"||stat==="timed")return targets(stat==="arena"?hostState.arenas:hostState.timedRooms,q=>q.cleared===true);
  if(stat==="champions")return targets(hostState.enemies,q=>q.alive===false,q=>typeof q.alive==="boolean"&&q.champion&&!q.deathStalker&&!q.voidStalker);
  if(stat==="generators")return targets(hostState.generators,q=>q.alive===false,q=>typeof q.alive==="boolean");
  if(stat==="shrines")return targets(hostState.shrines,q=>q.active===false,q=>typeof q.active==="boolean");
  if(stat==="secrets")return targets(hostState.doors,q=>q.discovered===true||(q.hidden===false&&!q.locked),q=>q.type==="secret"||q.secretPassage);
  // R479: bind the five genuinely different authored floor trials to
  // their real nodes, switches or named champions. Partial trials cannot
  // become new all-target contracts, and forged global counters never count.
  const trialSpec={relicSeals:["tape-relays",6,4],cryptBraziers:["crypt-braziers",7,10],forgeValves:["coolant-valves",11,3],oathbreakers:["high-score-hunt",13,3],mirrorSeals:["crt-sequence",14,4]}[stat];
  if(trialSpec){
    const [kind,floor,goal]=trialSpec,t=hostState.floorTrial;
    if(!t?.id||t.kind!==kind||t.floor!==floor||t.target!==goal)return [];
    if(stat==="oathbreakers"){
      if(!Array.isArray(t.enemyIds)||t.enemyIds.length!==goal||new Set(t.enemyIds).size!==goal)return [];
      const group=t.enemyIds.map((id,index)=>(hostState.enemies||[]).find(e=>e.id===id&&e.r115TrialTarget===true&&e.r115TrialIndex===index&&e.champion&&(e.alive===true||e.alive===false)));
      if(group.some(e=>!e))return [];
      return targets(group,e=>e.alive===false);
    }
    const nodes=t.nodes;
    if(!Array.isArray(nodes)||nodes.length!==goal||new Set(nodes.map(n=>n.id)).size!==goal||!nodes.every((n,i)=>n.id&&String(n.id).startsWith(t.id+"-")&&n.index===i&&Number.isSafeInteger(n.x)&&Number.isSafeInteger(n.y)))return [];
    if(stat==="cryptBraziers")return nodes.every(n=>n.type==="brazier"&&typeof n.lit==="boolean")?targets(nodes,n=>n.lit===true):[];
    const shotOnly=stat!=="relicSeals";
    const rows=nodes.map((n,i)=>(hostState.switches||[]).find(sw=>sw.id===n.id&&sw.r115Trial===true&&sw.r115TrialKind===kind&&sw.r115TrialIndex===i&&sw.x===n.x&&sw.y===n.y&&sw.roomId===n.roomId&&Boolean(sw.shotOnly)===shotOnly&&((sw.active===true&&sw.toggled===false)||(sw.active===false&&sw.toggled===true))));
    if(rows.some(sw=>!sw)||nodes.some(n=>n.type!=="switch"))return [];
    if(stat==="mirrorSeals"){
      // The correct prefix may reset on a wrong shot. Read the real
      // sequence, not a monotonic counter or the greatest progress seen.
      if(!Array.isArray(t.sequence)||t.sequence.length!==goal||new Set(t.sequence).size!==goal||!t.sequence.every(i=>Number.isInteger(i)&&i>=0&&i<goal)||!Number.isInteger(t.inputIndex)||t.inputIndex<0||t.inputIndex>goal)return [];
      const prefix=new Set(t.sequence.slice(0,t.inputIndex));
      if(!rows.every((sw,i)=>sw.toggled===prefix.has(i)))return [];
    }
    return targets(rows,sw=>sw.active===false&&sw.toggled===true);
  }
  if(stat==="merchantEscort"){
    const m=hostState.r307Merchant;
    if(!m?.id||!["waiting","following","rescued"].includes(m.phase)||m.targetRoomId==null||![m.x,m.y,m.targetX,m.targetY].every(Number.isSafeInteger))return [];
    return [{id:String(m.id),roomId:m.roomId,x:m.x,y:m.y,done:m.phase==="rescued"}];
  }
  // R477: bind optional encounters to their existing persistent state owners.
  // Missing mechanisms, incomplete generated layouts and retired targets are
  // not offers. The same IDs stay available to progress after completion.
  if(stat==="nest"||stat==="horde"){
    const encounter=stat==="nest"?hostState.spiderNest:hostState.skeletonHorde;
    if(!encounter?.id||!Array.isArray(encounter.enemyIds)||!encounter.enemyIds.length||new Set(encounter.enemyIds).size!==encounter.enemyIds.length)return [];
    const group=encounter.enemyIds.map(id=>(hostState.enemies||[]).find(e=>e.id===id));
    if(group.some(e=>!e)||group.some(e=>stat==="nest"?e.spiderNestId!==encounter.id:e.skeletonHordeId!==encounter.id))return [];
    const remaining=group.some(e=>e.alive===true);
    if(remaining===Boolean(encounter.cleared))return [];
    return [{id:String(encounter.id),roomId:encounter.roomId,done:encounter.cleared===true&&group.every(e=>e.alive===false)}];
  }
  if(stat==="boulder"){
    const b=hostState.boulderTrap;
    if(!b?.id||!b.start||!b.end||![b.start.x,b.start.y,b.end.x,b.end.y].every(Number.isSafeInteger)||Math.abs(b.start.x-b.end.x)+Math.abs(b.start.y-b.end.y)<2||(b.start.x!==b.end.x&&b.start.y!==b.end.y))return [];
    if(!b.cleared&&b.triggered&&!b.active)return [];
    return [{id:String(b.id),roomId:b.roomId,done:b.cleared===true}];
  }
  if(stat==="expedition"){
    const rows=(hostState.switches||[]).filter(q=>q.r300Expedition);
    if(rows.length!==3||new Set(rows.map(q=>q.id)).size!==3||new Set(rows.map(q=>q.r300Index)).size!==3||!rows.every(q=>q.id&&Number.isInteger(q.r300Index)&&q.r300Index>=0&&q.r300Index<3&&q.r300CacheId===rows[0].r300CacheId&&((q.active===true&&q.toggled!==true)||(q.active===false&&q.toggled===true))))return [];
    const cache=(hostState.chests||[]).find(q=>q.id===rows[0].r300CacheId&&q.r300ExpeditionCache);
    if(!cache||rows.every(q=>q.toggled===true)&&!(cache.active||cache.opened))return [];
    return targets(rows,q=>q.toggled===true&&q.active===false);
  }
  if(stat==="runes"||stat==="stone"||stat==="brake"||stat==="sluice"){
    const v=({runes:hostState.r309Runes,stone:hostState.r321Stone,brake:hostState.r341Brake,sluice:hostState.r405Sluice})[stat];
    if(!v?.id)return [];
    const switches=hostState.switches||[],chests=hostState.chests||[];
    let done=false,valid=false;
    if(stat==="runes"){
      const pads=switches.filter(q=>q.r309Rune&&String(q.id).startsWith(v.id+"-"));
      done=v.phase==="solved";
      valid=(done||["ready","active"].includes(v.phase))&&Number.isInteger(v.bits)&&v.bits>=0&&v.bits<=15&&(done?v.bits===15:v.bits!==15)&&pads.length===4&&[0,1,2,3].every(i=>pads.some(q=>q.id===v.id+"-"+i&&q.r309RuneIndex===i&&(done||q.active===true)))&&chests.some(q=>q.id===v.cacheId&&q.r309RuneCache);
    }else if(stat==="stone"){
      done=v.phase==="solved";
      valid=(done||["ready","active"].includes(v.phase))&&(!done||v.block?.x===v.plate?.x&&v.block?.y===v.plate?.y)&&Array.isArray(v.track)&&v.track.length>=3&&v.track.some(q=>q.x===v.block?.x&&q.y===v.block?.y)&&v.track.some(q=>q.x===v.plate?.x&&q.y===v.plate?.y)&&switches.some(q=>q.id===v.resetId&&q.r321Reset&&(done||q.active===true))&&chests.some(q=>q.id===v.cacheId&&q.r321StoneCache);
    }else if(stat==="brake"){
      const hazard=(hostState.hazardRooms||[]).find(q=>q.id===v.hazardId&&q.roomId===v.roomId&&q.type==="arrows"&&q.r298ArrowMechanism);
      done=Boolean(hazard&&(hazard.r341Disabled||hazard.v142WardenCleansed));
      valid=Boolean(hazard&&(done||v.phase==="ready")&&switches.some(q=>q.id===v.id&&q.r341Brake&&q.hazardId===v.hazardId&&(done||q.active===true)));
    }else{
      done=v.phase==="solved"||v.phase==="claimed";
      valid=(done||v.phase==="ready")&&Array.isArray(v.levels)&&v.levels.length===3&&v.levels.every(n=>Number.isInteger(n)&&n>=0&&n<=6)&&v.levels.reduce((a,b)=>a+b,0)===6&&(!done||v.levels.every(n=>n===2))&&[0,1,2,3].every(i=>switches.some(q=>q.id===v.id+"-"+i&&q.r405Sluice===i&&(done||i===3||q.active===true)));
    }
    return valid?[{id:String(v.id),roomId:v.roomId,done}]:[];
  }
  const q=({rescue:hostState.rescue,memory:hostState.memoryPuzzle,torches:hostState.sequenceTorchPuzzle,bridge:hostState.weightBridge})[stat];
  if(!q)return [];
  if(stat==="rescue"&&(typeof q.rescued!=="boolean"))return [];
  if((stat==="memory"||stat==="torches")&&typeof q.solved!=="boolean")return [];
  if(stat==="bridge"&&(q.thiefDefeated===true&&(q.crossed===false||q.rebuilt===false)||q.collapsed===true&&!q.rebuilt&&!q.switchId&&!q.rebuildSwitchId&&!hostState.switches?.some(sw=>sw.weightBridgeSwitch||sw.bridgeId===q.id)))return [];
  return [{id:String(q.id||stat),done:stat==="rescue"?q.rescued===true:stat==="bridge"?q.thiefDefeated===true:q.solved===true,roomId:q.roomId,...(stat==="rescue"&&Number.isSafeInteger(q.x)&&Number.isSafeInteger(q.y)?{x:q.x,y:q.y}:{})}];
}
// R492: an offer must refer to a live, generated, structurally reachable
// target. Existing accepted target IDs remain the source of progress.
function r492ReachableRooms(worldState){
  // Late gallery/annex owners may carve connected geometry after the graph
  // was built. The physical floor, not stale graph metadata, is authoritative.
  const map=worldState?.map,start=worldState?.start,rooms=worldState?.rooms;
  if(Array.isArray(rooms)&&Array.isArray(map)&&Number.isInteger(start?.x)&&Number.isInteger(start?.y)&&map[start.y]?.[start.x]===0){
    const cells=new Set([start.x+","+start.y]),queue=[start],reachable=new Set();
    for(let i=0;i<queue.length;i++){const q=queue[i];
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=q.x+dx,y=q.y+dy,k=x+","+y;if(map[y]?.[x]===0&&!cells.has(k)){cells.add(k);queue.push({x,y})}}
    }
    for(const r of rooms)if(r&&Number.isInteger(r.x)&&Number.isInteger(r.y)){
      let connected=false;for(let y=r.y;y<=r.y+r.h&&!connected;y++)for(let x=r.x;x<=r.x+r.w;x++)if(cells.has(x+","+y)){connected=true;break}
      if(connected)reachable.add(r.id);
    }
    // Reuse the existing single flood-fill for escort origin/destination
    // checks rather than allocating another path search for every preview.
    Object.defineProperty(reachable,"r492Cells",{value:cells});
    return reachable;
  }
  if(!Array.isArray(worldState?.rooms)||!Array.isArray(worldState?.graph)||!Number.isInteger(worldState.startRoomId))return null;
  const valid=new Set(worldState.rooms.map(r=>r.id)),seen=new Set([worldState.startRoomId]),queue=[worldState.startRoomId];
  for(let i=0;i<queue.length;i++)for(const edge of worldState.graph[queue[i]]||[]){const id=typeof edge==="object"?edge?.to:edge;if(valid.has(id)&&!seen.has(id)){seen.add(id);queue.push(id)}}
  return seen;
}
function r492OfferTargetReachable(row,hostState,worldState,reachable){
  if(!reachable)return true;
  let id=row.roomId,x=row.x,y=row.y;
  if(id==null||!Number.isSafeInteger(x)||!Number.isSafeInteger(y)){
    const actor=[...(hostState.enemies||[]),...(hostState.generators||[]),...(hostState.shrines||[]),...(hostState.doors||[]),...(hostState.switches||[])].find(q=>String(q.id)===row.id);
    if(actor&&Number.isSafeInteger(actor.x)&&Number.isSafeInteger(actor.y)){
      x=actor.x;y=actor.y;
      if(id==null)id=(worldState.rooms||[]).find(r=>x>=r.x&&x<=r.x+r.w&&y>=r.y&&y<=r.y+r.h)?.id;
    }
  }
  const cells=reachable.r492Cells;
  // A room ID can be reachable while an individual target inside that room
  // is behind solid geometry. A real target or cardinal interaction approach
  // must be on the connected floor. This also accepts a door or switch on a
  // solid cell reachable from an adjacent passage, regardless of room label.
  if(cells&&Number.isSafeInteger(x)&&Number.isSafeInteger(y)){
    if(worldState.map?.[y]?.[x]===undefined)return false;
    return cells.has(x+","+y)||[[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>cells.has((x+dx)+","+(y+dy)));
  }
  // Aggregate encounters and older coordinate-free fixtures keep the
  // original room-level contract; no speculative collision path is inferred.
  return id==null||reachable.has(id);
}
// Ambiguous duplicate IDs cannot be awarded or offered as distinct targets.
function r492UniqueContractTargets(rows){
  const counts=new Map();
  for(const row of rows)counts.set(row.id,(counts.get(row.id)||0)+1);
  return rows.filter(row=>counts.get(row.id)===1);
}
// Escort jobs need a connected destination as well as a living escort.
// Physical cells are authoritative when present; use legacy graph metadata
// only where map geometry is unavailable, without excluding old save ledgers.
function r492EscortRouteAvailable(stat,hostState,worldState,reachable){
  if(stat!=="merchantEscort"&&stat!=="rescue")return true;
  const merchant=stat==="merchantEscort",actor=merchant?hostState.r307Merchant:hostState.rescue;
  if(!actor)return false;
  const rooms=worldState?.rooms||[],sanctuaries=Array.isArray(worldState?.sanctuaryRooms)?new Set(worldState.sanctuaryRooms):new Set(rooms.filter(r=>r.sanctuary).map(r=>r.id));
  if(merchant&&!sanctuaries.has(actor.targetRoomId))return false;
  // A known sanctuary roster or topology must contain a genuine destination;
  // incomplete legacy/contract fixtures without either retain compatibility.
  if(!merchant&&!reachable&&!Array.isArray(worldState?.sanctuaryRooms)&&!sanctuaries.size)return true;
  const connected=rooms.filter(r=>sanctuaries.has(r.id)&&(!reachable||reachable.has(r.id)));
  if(!connected.length)return false;
  const cells=reachable?.r492Cells;
  if(cells){
    if(!Number.isSafeInteger(actor.x)||!Number.isSafeInteger(actor.y)||!cells.has(actor.x+","+actor.y))return false;
    if(merchant){
      const target=connected.find(r=>r.id===actor.targetRoomId);
      return Boolean(target&&actor.targetX>=target.x&&actor.targetX<=target.x+target.w&&actor.targetY>=target.y&&actor.targetY<=target.y+target.h&&cells.has(actor.targetX+","+actor.targetY));
    }
    return true;
  }
  if(reachable&&actor.roomId!=null&&!reachable.has(actor.roomId))return false;
  return !merchant||connected.some(r=>r.id===actor.targetRoomId);
}
function r350ContractOffer(floor,hostState,worldState,history=[],currentRoom=null,recentStats=[],reachableOverride,giverRoom=null){
  const recent=new Set(recentStats),catalogue=r382ContractCatalogue(floor).sort((a,b)=>Number(recent.has(a.stat))-Number(recent.has(b.stat)));
  const used=new Set(history.map(q=>q.title)),priorStats=new Set(history.map(q=>q.stat)),reachable=reachableOverride===undefined?r492ReachableRooms(worldState):reachableOverride;
  const visited=new Set(hostState.enteredRoomIds||[]);visited.add(currentRoom);visited.add(giverRoom);
  const roomTargets=[...new Set((worldState?.rooms||[]).filter(r=>r&&!r.optional&&!r.sanctuary&&r.id!==worldState.startRoomId&&!visited.has(r.id)&&(!reachable||reachable.has(r.id))).map(r=>r.id))];
  for(const spec of catalogue){
    if(used.has(spec.title)||priorStats.has(spec.stat))continue;
    if(spec.stat==="rooms"){
      if(roomTargets.length>=spec.goal)return {...spec,roomTargets};
      continue;
    }
    if(spec.stat==="wardens"&&(hostState.sigilResolved||hostState.sigilRoomId==null||r382ContractTargets(hostState,"wardens").some(q=>q.done)))continue;
    const singleOwner=({rescue:hostState.rescue,memory:hostState.memoryPuzzle,torches:hostState.sequenceTorchPuzzle,bridge:hostState.weightBridge})[spec.stat];
    if(["rescue","memory","torches","bridge"].includes(spec.stat)&&!singleOwner?.id)continue;
    const targets=r382ContractTargets(hostState,spec.stat);
    const unique=r492UniqueContractTargets(targets);
    let remaining=unique.filter(q=>!q.done&&r492OfferTargetReachable(q,hostState,worldState,reachable));
    // The Sigil Guard requires every defender, not merely whichever ones
    // can be reached. Never offer a partial or ambiguous mandatory group.
    if(spec.stat==="wardens"&&(unique.length!==targets.length||remaining.length!==targets.length))continue;
    // Do not issue a new champion contract that consumes an existing
    // encounter's mandatory or named target. Legacy saved IDs remain valid.
    if(spec.stat==="champions"){
      const independent=new Set((hostState.enemies||[]).filter(q=>q.champion&&q.alive===true&&!q.sigilDefender&&!q.exitWarden&&!q.bridgeThief&&!q.r115TrialTarget&&!q.skeletonHordeId&&!q.spiderNestId).map(q=>String(q.id)));
      remaining=remaining.filter(q=>independent.has(q.id));
    }
    if(spec.stat==="twilightHunt"){
      if(floor!==12)continue;
      // Never substitute two of the same species, an already defeated actor,
      // or an unreachable target. Accepted IDs are then fixed by the ledger.
      const pair=["frostWeaver","lanternRevenant"].map(kind=>remaining.find(row=>row.kind===kind));
      if(pair.some(row=>!row))continue;
      remaining=pair;
    }
    if(spec.stat==="boulder"&&hostState.boulderTrap?.triggered)continue;
    if(spec.stat==="merchantEscort"&&hostState.r307Merchant?.phase!=="waiting")continue;
    if(!r492EscortRouteAvailable(spec.stat,hostState,worldState,reachable))continue;
    if(remaining.length<spec.goal)continue;
    const selected=spec.stat==="wardens"?remaining:remaining.slice(0,spec.goal);
    return {...spec,...(spec.stat==="wardens"?{goal:selected.length}:{}),encounterTargets:selected.map(q=>q.id),targetHints:selected.map(q=>q.label).filter(Boolean)};
  }
  return null;
}
function r419RewardItem(quest){
  const reward=quest?.reward;
  if(!reward)return null;
  const owner=window.CCGLostSizzlerV142R80WearableEquipment;
  if(!owner?.effectValues||!["head","body","hands","feet","trinket"].includes(reward.slot))return null;
  return {kind:"wearable",slot:reward.slot,rarity:reward.rarity,name:reward.name,short:reward.name,qty:1,...owner.effectValues(reward.slot,reward.rarity),desc:"Earned for completing "+quest.title+"."};
}
// Quest reward gear occupies a carried slot. Query the actual inventory
// authority on a detached copy: inventoryCanAdd compacts/migrates its
// argument, which must never alter the player just for a preview or refusal.
function r492RewardClaimCheck(p,q){
  if(!q?.reward)return {status:"gold",item:null};
  const item=r419RewardItem(q);
  if(!item)return {status:"unavailable",item:null};
  if(!p||typeof PGR==="undefined"||typeof PGR.inventoryCanAdd!=="function")return {status:"unknown",item};
  const probe={...p,inventory:Array.isArray(p.inventory)?p.inventory.map(row=>row?{...row}:row):[]};
  return {status:PGR.inventoryCanAdd(probe,item)?"ready":"space",item};
}
function r492RewardClaimHint(p,q){
  const {status}=r492RewardClaimCheck(p,q);
  if(status==="space")return "Free one inventory slot, then return. Your earned reward remains recorded.";
  if(status==="unavailable")return "Reward item is temporarily unavailable. Your earned reward remains recorded; speak to the questgiver again to recheck.";
  return "";
}
// Practice is authored, with exactly one physical shrine and one quest.
function r492PracticeShrine(hostState,quest){
  const fixture=hostState?.trainingFixture,id=quest?.r492PracticeShrineId??fixture?.shrineId;
  if(fixture?.id!=="quest-basics"||id==null||String(fixture.shrineId)!==String(id))return null;
  const rows=(hostState.shrines||[]).filter(s=>s?.id!=null&&String(s.id)===String(id));
  return rows.length===1&&typeof rows[0].active==="boolean"?rows[0]:null;
}
function r349ContractProgress(runState,quest,hostState=typeof host!=="undefined"?host:null){
  if(quest.claimed)return quest.goal;
  if(runState.tutorialSandbox&&runState.trainingChamber==="quest-basics"&&quest.stat==="shrines"){
    // The real shrine action records this binding before any reward/UI work.
    // A later disappearance cannot erase the earned objective.
    if(quest.r492PracticeShrineId!=null)return quest.r492PracticeActivated===true?quest.goal:0;
    // Old practice records lack a binding; require both the exact shrine
    // and the original stat delta, never an unrelated counter alone.
    return r492PracticeShrine(hostState,quest)?.active===false&&Math.floor(Number(runState.stats?.shrines)||0)-quest.baseline>=quest.goal?quest.goal:0;
  }
  if(quest.r492Completed===true)return quest.goal;
  if(quest.stat==="wardens"&&Array.isArray(quest.encounterTargets)){
    const rows=r382ContractTargets(hostState,"wardens"),unique=r492UniqueContractTargets(rows),allowed=new Set(quest.encounterTargets);
    const done=allowed.size>=quest.goal&&allowed.size>0&&[...allowed].every(id=>unique.some(q=>q.id===id&&q.done));
    return done&&hostState?.sigilResolved===true&&unique.length===rows.length&&rows.every(q=>q.done)?quest.goal:0;
  }
  if(Array.isArray(quest.encounterTargets)){const allowed=new Set(quest.encounterTargets);return Math.min(quest.goal,r492UniqueContractTargets(r382ContractTargets(hostState,quest.stat)).filter(q=>q.done&&allowed.has(q.id)).length);}
  if(quest.stat==="rooms"&&Array.isArray(quest.roomTargets)&&Array.isArray(quest.visitedRoomTargets)){
    const allowed=new Set(quest.roomTargets);
    return Math.min(quest.goal,new Set(quest.visitedRoomTargets.filter(id=>allowed.has(id))).size);
  }
  return Math.max(0,Math.min(quest.goal,Math.floor(Number(runState.stats?.[quest.stat])||0)-quest.baseline));
}
// Guide the player to remaining accepted targets without revealing the
// coordinates or room numbers of undiscovered chambers or secret passages.
function r492ContractGuidance(quest,hostState,worldState,currentRoom,reachableOverride){
  if(!quest||quest.claimed||quest.r492Completed||quest.r492Withdrawn)return [];
  const goal=Math.max(1,Math.floor(Number(quest.goal)||1)),lines=[];
  if(quest.stat==="rooms"&&Array.isArray(quest.roomTargets)){
    const allowed=new Set(quest.roomTargets),visited=new Set((quest.visitedRoomTargets||[]).filter(id=>allowed.has(id))),left=Math.max(0,goal-visited.size);
    if(left)lines.push("Explore "+left+" more previously unvisited room"+(left===1?"":"s")+".");
    return lines;
  }
  if(!Array.isArray(quest.encounterTargets))return Array.isArray(quest.targetHints)&&quest.targetHints.length?["Target: "+quest.targetHints.join(", ")]:[];
  const allowed=new Set(quest.encounterTargets),all=r382ContractTargets(hostState,quest.stat),unique=r492UniqueContractTargets(all),rows=unique.filter(row=>allowed.has(row.id));
  const reachable=reachableOverride===undefined?r492ReachableRooms(worldState):reachableOverride;
  // Legacy contracts can contain more saved targets than their goal. Guide
  // only to still-eligible alternatives, never to a structurally isolated one.
  const remaining=rows.filter(row=>!row.done&&r492OfferTargetReachable(row,hostState,worldState,reachable)&&r492EscortRouteAvailable(quest.stat,hostState,worldState,reachable));
  if(quest.stat==="wardens"&&rows.every(row=>row.done)&&allowed.size>=goal&&rows.length===allowed.size&&hostState?.sigilResolved!==true){
    return [unique.length===all.length&&unique.every(row=>row.done)?"Defenders defeated — resolve the Exit Sigil to complete this quest.":"Accepted defenders defeated — finish the remaining Sigil Guard."];
  }
  if(!remaining.length)return lines;
  const left=quest.stat==="wardens"?remaining.length:Math.min(remaining.length,Math.max(0,goal-rows.filter(row=>row.done).length));
  if(!left)return lines;
  lines.push(left+" target"+(left===1?"":"s")+" remaining.");
  if(quest.stat==="secrets"){lines.push("Search for hidden passages; their locations remain undisclosed.");return lines}
  const labels=[...new Set(remaining.map(row=>row.label).filter(Boolean))];
  if(labels.length)lines.push("Target: "+labels.join(", "));
  const rooms=worldState?.rooms||[],known=new Set(hostState?.enteredRoomIds||[]);
  if(Number.isInteger(currentRoom)&&currentRoom>=0)known.add(currentRoom);
  const locations=new Set();let unknown=0;
  for(const row of remaining){
    // Actual coordinates, where present, take precedence over a stale
    // nominal room ID. A corridor target has no disclosed room.
    const room=Number.isSafeInteger(row.x)&&Number.isSafeInteger(row.y)?rooms.find(r=>r&&row.x>=r.x&&row.x<=r.x+r.w&&row.y>=r.y&&row.y<=r.y+r.h):rooms.find(r=>r?.id===row.roomId);
    if(room&&Number.isInteger(room.id)&&room.id>=0&&known.has(room.id))locations.add(room.id);else unknown++;
  }
  if(locations.size)lines.push("Known target location"+(locations.size===1?"":"s")+": "+[...locations].sort((a,b)=>a-b).map(id=>id===currentRoom?"This room":"Room "+(id+1)).join(", ")+".");
  if(unknown)lines.push(unknown===1?"One target location is not yet known.":unknown+" target locations are not yet known.");
  return lines;
}
function r492ContractUnavailable(runState,quest,hostState,worldState,reachableOverride){
  if(!quest||quest.claimed||r349ContractProgress(runState,quest,hostState)>=quest.goal)return false;
  if(runState.tutorialSandbox&&runState.trainingChamber==="quest-basics"&&quest.stat==="shrines"){
    return r492PracticeShrine(hostState,quest)?.active!==true;
  }
  if(quest.r492Completed)return false;
  if(Array.isArray(quest.encounterTargets)){
    const rows=r382ContractTargets(hostState,quest.stat),current=r492UniqueContractTargets(rows),allowed=new Set(quest.encounterTargets);
    const reachable=reachableOverride===undefined?r492ReachableRooms(worldState):reachableOverride;
    const possible=q=>q.done||(r492OfferTargetReachable(q,hostState,worldState,reachable)&&r492EscortRouteAvailable(quest.stat,hostState,worldState,reachable));
    if(quest.stat==="wardens")return allowed.size<quest.goal||current.length!==rows.length||[...allowed].some(id=>!current.some(q=>q.id===id&&possible(q)))||current.some(q=>!possible(q));
    return current.filter(q=>allowed.has(q.id)&&possible(q)).length<quest.goal;
  }
  if(quest.stat==="rooms"&&Array.isArray(quest.roomTargets)){
    const allowed=new Set(quest.roomTargets),visited=new Set((quest.visitedRoomTargets||[]).filter(id=>allowed.has(id))),reachable=reachableOverride===undefined?r492ReachableRooms(worldState):reachableOverride;
    return visited.size+[...allowed].filter(id=>!visited.has(id)&&(!reachable||reachable.has(id))).length<quest.goal;
  }
  return false;
}
function r351RecordContractRoom(runState,roomId){
  const key=String(runState?.floor),quests=[runState?.r349Contracts?.[key],...r414FloorResidentContracts(runState)];let changed=false;
  for(const q of quests){
    if(!q||q.claimed||q.stat!=="rooms"||!Array.isArray(q.roomTargets)||!q.roomTargets.includes(roomId))continue;
    q.visitedRoomTargets=Array.isArray(q.visitedRoomTargets)?q.visitedRoomTargets:[];
    if(q.visitedRoomTargets.includes(roomId))continue;
    q.visitedRoomTargets.push(roomId);changed=true;
  }
  return changed;
}
function r414FloorResidentContracts(runState){
  const floor=String(runState?.floor);
  return Object.entries(runState?.r383ResidentContracts||{}).filter(([key])=>key===floor||key.startsWith(floor+":")).map(([,q])=>q).filter(Boolean);
}
// R418: pure preview, explicit commit and independent per-NPC contract ledger.
function r418ContractPlan(p,target,options={}){
  if(!p||!target?.npc||!run||run.daily||run.specialMode||run.tutorial||(!options.journal&&md(p,target.npc)!==1))return null;
  const npc=target.npc,resident=target.kind==="resident",practice=Boolean(!resident&&run.tutorialSandbox&&run.trainingChamber==="quest-basics"&&host.trainingFixture?.id==="quest-basics"&&npc.id===host.trainingFixture.npcId);
  if(resident?(run.floor<1||run.tutorialSandbox||!(host.r414Residents||[host.r383Resident]).includes(npc)||!npc.active):(npc!==host.r349Questgiver||npc.active===false||(run.floor<2&&!practice)||(run.tutorialSandbox&&!practice)))return null;
  const key=String(run.floor),ledgerKey=resident?(npc.contractKey||key):key,ledgerName=resident?"r383ResidentContracts":"r349Contracts",q=run[ledgerName]?.[ledgerKey],history=practice?[]:run.r382ContractHistory?.[key]||[],floor=resident?npc.contractFloor:practice?5:run.floor;
  // A training slot must never settle an unrelated campaign objective.
  if(practice&&q&&q.stat!=="shrines")return null;
  if(q&&(resident&&String(q.npcId)!==String(npc.id)||q.r492Giver?.id&&String(q.r492Giver.id)!==String(npc.id)))return null;
  const followup=Boolean(!resident&&!practice&&q?.claimed&&q.r382Departed&&!history.length);
  const base={name:r349ContractSpec(floor).name,key,ledgerKey,ledgerName,npcId:npc.id,previous:q,followup,runRef:run,hostRef:host};
  if(q&&!followup){
    const progress=r349ContractProgress(run,q,host),ready=!q.claimed&&progress>=q.goal;
    return {...base,name:q.name,quest:q,progress,action:q.claimed?"done":ready?"claim":r492ContractUnavailable(run,q,host,world,options.reachable)?"unavailable":"progress"};
  }
  const existing=[],previousStats=[];
  // The authored lesson has one fixed quest. Do not read campaign history,
  // resident/withdrawn jobs or other floors just to preview or accept it.
  if(!practice){
    const withdrawn=Array.isArray(run.r492WithdrawnContracts?.[key])?run.r492WithdrawnContracts[key]:[];
    existing.push(...[...history,...withdrawn,run.r349Contracts?.[key],...r414FloorResidentContracts(run)].filter(Boolean));
    // Recent floors only influence preference, never eligibility.
    for(let f=Math.max(1,run.floor-2);f<run.floor;f++){
      const k=String(f);
      for(const old of [run.r349Contracts?.[k],...(run.r382ContractHistory?.[k]||[]),...Object.entries(run.r383ResidentContracts||{}).filter(([id])=>id===k||id.startsWith(k+":")).map(([,q])=>q)])if(old?.stat)previousStats.push(old.stat);
    }
  }
  const giverRoom=npc.roomId??W.roomAt(world,npc.x,npc.y);
  const practiceShrine=practice?r492PracticeShrine(host,null):null;
  const spec=practice?(practiceShrine?.active===true?{...r349ContractSpec(5),encounterTargets:[String(practiceShrine.id)],r492PracticeShrineId:String(practiceShrine.id),r492PracticeActivated:false}:null):r350ContractOffer(floor,host,world,existing,W.roomAt(world,p.x,p.y),previousStats,options.reachable,giverRoom);
  if(!spec)return {...base,action:"none"};
  const next={...spec,r492Giver:{id:String(npc.id),name:spec.name,floor:run.floor,roomId:giverRoom,x:npc.x,y:npc.y,kind:resident?"Sanctuary resident":"Questgiver"},...(spec.reward?{reward:{...spec.reward,rarity:run.floor>=11?"GOLD MEDAL":run.floor>=6||spec.stat==="wardens"?"SIZZLER":"UNCOMMON"}}:{}),baseline:Math.max(0,Math.floor(Number(run.stats?.[spec.stat])||0)),claimed:false,...(resident?{npcId:npc.id}:{})};
  if(Array.isArray(next.roomTargets)){
    next.visitedRoomTargets=[];
  }
  return {...base,name:spec.name,quest:next,progress:0,action:"accept"};
}
// Quest ledger and rewards are authoritative. HUD, toast and audio work
// happen after settlement; a failed presentation must never invite a retry.
function r492QuestAfterCommit(label,work){
  try{work()}catch(error){console.warn("[Dungeon Carnage] Quest "+label+" failed safely",error)}
}
function r492RefreshCommittedQuest(){
  r492QuestAfterCommit("objectives",()=>updateQuests());
  r492QuestAfterCommit("HUD sync",()=>sync());
}
function r418CommitContract(p,target,preview){
  if(!preview||preview.runRef!==run||preview.hostRef!==host)return false;
  const fresh=r418ContractPlan(p,target);
  if(!fresh||fresh.action!==preview.action||fresh.npcId!==preview.npcId||fresh.ledgerKey!==preview.ledgerKey||fresh.ledgerName!==preview.ledgerName||fresh.previous!==preview.previous||fresh.quest?.title!==preview.quest?.title||fresh.quest?.stat!==preview.quest?.stat||fresh.quest?.goal!==preview.quest?.goal||fresh.quest?.gold!==preview.quest?.gold||JSON.stringify(fresh.quest?.reward||null)!==JSON.stringify(preview.quest?.reward||null)||JSON.stringify(fresh.quest?.encounterTargets||[])!==JSON.stringify(preview.quest?.encounterTargets||[])||JSON.stringify(fresh.quest?.roomTargets||[])!==JSON.stringify(preview.quest?.roomTargets||[]))return false;
  if(fresh.action==="accept"){
    if(fresh.followup){const history=run.r382ContractHistory||(run.r382ContractHistory={});history[fresh.key]=[{...fresh.previous}]}
    (run[fresh.ledgerName]||(run[fresh.ledgerName]={}))[fresh.ledgerKey]=fresh.quest;
    host.revision++;r492RefreshCommittedQuest();return true;
  }
  if(fresh.action==="claim"){
    const q=fresh.quest;
    // A full inventory leaves the reward owed, with neither gold nor claim
    // committed. Existing saved contracts without equipment remain valid.
    if(q.reward){
      const check=r492RewardClaimCheck(p,q);
      if(!check.item||check.status==="space"||!PGR.inventoryAdd(p,check.item))return false;
    }
    // Commit every part of the reward before running any code that can
    // render, play sound, re-enter dialogue or otherwise fail after payment.
    const notify=q.r492Completed!==true;
    q.r492Completed=true;q.r492Progress=q.goal;q.claimed=true;
    run.gold=Math.max(0,Math.floor(Number(run.gold)||0))+q.gold;
    host.revision++;
    if(notify&&typeof r492NotifyQuestComplete==="function")r492QuestAfterCommit("completion banner",()=>r492NotifyQuestComplete(q));
    else if(!notify&&typeof r492RefreshQuestCompletionClaim==="function")r492QuestAfterCommit("settled completion banner",()=>r492RefreshQuestCompletionClaim(q,run,run.floor));
    r492QuestAfterCommit("reward audio",()=>S.sfx("pickup"));
    r492RefreshCommittedQuest();return true;
  }
  return false;
}
// Recover from a demonstrably impossible contract without awarding any
// currency, gear or progress. Archive the exact job so the same objective
// cannot be offered again on this floor, even after save/reload.
function r492WithdrawContract(p,target,preview){
  if(!preview||preview.action!=="unavailable"||preview.runRef!==run||preview.hostRef!==host||run?.tutorialSandbox)return false;
  const fresh=r418ContractPlan(p,target);
  if(!fresh||fresh.action!=="unavailable"||fresh.npcId!==preview.npcId||fresh.ledgerName!==preview.ledgerName||fresh.ledgerKey!==preview.ledgerKey||fresh.quest!==preview.quest)return false;
  return r492ArchiveContract(fresh.ledgerName,fresh.ledgerKey,fresh.quest);
}
// A missing original giver cannot be approached. Allow the player to
// explicitly archive an unfinished orphan from the current-floor journal.
function r492WithdrawMissingGiver(row,owner,hostOwner){
  if(mode!=="inventory"||owner!==run||hostOwner!==host||!run||!host||run.tutorialSandbox||run.tutorial||run.daily||run.specialMode||row?.floor!==run.floor)return false;
  const q=row.quest,key=String(row.key),floor=String(run.floor),resident=row.kind==="Sanctuary resident";
  if(!q||!(key===floor||resident&&key.startsWith(floor+":"))||r492QuestGiverPresent(run,host,row))return false;
  return r492ArchiveContract(resident?"r383ResidentContracts":"r349Contracts",key,q);
}
function r492ArchiveContract(ledgerName,ledgerKey,q){
  const ledger=run[ledgerName],key=String(run.floor);
  if(!q||q.claimed||q.r492Withdrawn||q.r492Completed===true||ledger?.[ledgerKey]!==q)return false;
  const progress=r349ContractProgress(run,q,host);
  if(progress>=q.goal)return false;
  const archive=run.r492WithdrawnContracts||(run.r492WithdrawnContracts={});
  const prior=Array.isArray(archive[key])?archive[key]:[];
  if(prior.some(old=>old.title===q.title||old.stat===q.stat))return false;
  archive[key]=[...prior,{...q,r492Progress:progress,r492Withdrawn:true}];
  delete ledger[ledgerKey];
  host.revision=(host.revision||0)+1;r492RefreshCommittedQuest();return true;
}
// Keep departure bookkeeping separate from acceptance and reward ownership.
function r418RecordQuestDeparture(p){
  // Reject other modes before touching the campaign ledger.
  if(!p||!run||run.tutorialSandbox||run.tutorial||run.daily||run.specialMode)return;
  const q=run.r349Contracts?.[String(run.floor)],npc=host?.r349Questgiver;
  // Only the original active giver can establish departure for a follow-up.
  if(!npc||npc.active===false||!q?.claimed)return;
  if(q.r492Giver?.id!=null&&String(q.r492Giver.id)!==String(npc.id))return;
  if(md(p,npc)>1)q.r382Departed=true;
}
// Retain the named interaction entry points for runtime/test compatibility;
// they now require a deliberate adjacent dialogue action, never an approach.
function r383ResidentInteraction(p){
  const npc=(host.r414Residents||[host.r383Resident].filter(Boolean)).find(n=>n?.active&&md(p,n)===1);
  return npc?r418OpenDialogue(p,{npc,kind:"resident"}):false;
}
function r349QuestgiverInteraction(p){
  return host.r349Questgiver?r418OpenDialogue(p,{npc:host.r349Questgiver,kind:"quest"}):false;
}
let r418Dialogue=null,r418DialogueReopen=null;
// Abandonment is not a normal dialogue close: the caller owns the mode,
// focus and next run. Drop every old-run reference without committing a
// contract, returning to playing mode or synchronising a disappearing host.
function r418AbandonDialogue(){
  const d=r418Dialogue;
  r418Dialogue=null;r418DialogueReopen=null;
  d?.panel?.remove();
  return Boolean(d);
}
function r418CloseDialogue(){
  const d=r418Dialogue;if(!d)return false;
  r418Dialogue=null;d.panel.remove();r418DialogueReopen={npc:d.target.npc,until:performance.now()+450};
  if(mode==="questdialogue")mode="playing";
  input.clear();focusGameplayKeyboard();r492QuestAfterCommit("dialogue HUD sync",()=>sync());return true;
}
// R459: bounded progress presentation, independent of reward commitment.
function r459QuestDisplay(preview){
  const q=preview.quest;if(!q)return null;
  const goal=Math.max(1,Math.floor(Number(q.goal)||1));
  const progress=Math.min(goal,Math.max(0,Math.floor(Number(preview.progress)||0)));
  return {goal,progress,status:preview.action==="done"?"Reward collected":preview.action==="claim"?"Ready to claim":preview.action==="accept"?"Available contract":preview.action==="unavailable"?"Unavailable":"In progress",remaining:goal-progress};
}
function r418OpenDialogue(p,target){
  if(mode!=="playing"||r418Dialogue)return false;
  if(r418DialogueReopen?.npc===target.npc&&performance.now()<r418DialogueReopen.until)return false;
  const preview=r418ContractPlan(p,target);if(!preview)return false;
  const panel=document.createElement("div");panel.id="r418-quest-dialogue";panel.className="overlay";
  panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-labelledby","r418-quest-name");
  const card=document.createElement("div");card.className="panel v10-info-panel shop-panel-card";panel.append(card);
  const add=(tag,txt,cls,parent=card)=>{const el=document.createElement(tag);if(cls)el.className=cls;el.textContent=txt;parent.append(el);return el};
  const header=add("div","","shop-panel-head"),identity=add("div","","",header);
  if(typeof r510Portrait==="function")r510Portrait(header,preview.name);
  add("span","DUNGEON CONTRACT","shop-kicker",identity);add("h2",preview.name,"",identity).id="r418-quest-name";
  const leave=add("button","LEAVE","primary shop-close-top",header);leave.type="button";leave.onclick=r418CloseDialogue;
  const q=preview.quest;
  const speech={accept:run.tutorialSandbox&&q?.stat==="shrines"?"The shrine has fallen silent. Will you light it for me?":"Can I count on your help?",claim:"You kept your word. Take this, with my thanks.",progress:"There’s still work to do. Here’s where we stand.",done:"I won’t forget what you did for us.",none:"Rest here if you need to. I have no suitable work for you on this floor.",unavailable:run.tutorialSandbox||run.tutorial?"The required practice target is unavailable. Restart this practice lesson to restore it.":"This task is no longer available. Withdraw it to look for other work. No reward will be earned."};
  const rewardHint=preview.action==="claim"?r492RewardClaimHint(p,q):"";
  const message=add("p",preview.action==="accept"&&q?.brief?q.brief:speech[preview.action]+(rewardHint?" "+rewardHint:""),"shop-note");
  message.id="r510-speech";panel.setAttribute("aria-describedby",message.id);
  if(q){
    const display=r459QuestDisplay(preview);
    add("span",display.status,"shop-kicker");
    add("h3",q.title,"");add("p",q.task,"");
    if(preview.action!=="accept"){
      const progressBox=add("div","","shop-note");
      add("span",`${display.progress} / ${display.goal} completed`,"",progressBox);
      const meter=add("progress","","",progressBox);meter.max=display.goal;meter.value=display.progress;
      meter.setAttribute("aria-label","Contract progress");meter.style.cssText="display:block;width:100%;height:12px;accent-color:#d4af37;margin:6px 0";
      if(display.remaining)add("span",`${display.remaining} remaining`,"",progressBox);
    }
    if(preview.action==="accept"&&q.targetHints?.length)add("p","Target: "+q.targetHints.join(", "),"shop-note");
    if(preview.action==="progress")for(const line of r492ContractGuidance(q,host,world,W.roomAt(world,p.x,p.y)))add("p",line,"shop-note");
    if(q.roomTargets?.length)add("p","Only unexplored, reachable main dungeon rooms selected when accepting this quest count.","shop-note");
    const wallet=add("div","","shop-wallet");add("span","REWARD · "+q.gold+" Gold","",wallet);
    if(q.reward){
      const item=r419RewardItem(q),owner=window.CCGLostSizzlerV142R80WearableEquipment;
      // The save rarity is a legacy key. Show the same tier as equipped gear.
      const tier=item?.gearTier||q.reward.rarity;
      add("span",q.reward.name+" · "+tier+" · "+q.reward.slot.toUpperCase(),"shop-kicker",wallet);
      const effects=item&&owner?.effectText?owner.effectText(item).split(" · "):[];
      if(effects[0]===tier)effects.shift();
      if(effects.length)add("p",effects.join(" · "),"shop-note");
    }

  }
  const actions=add("div","","shop-controls"),buttons=[];
  if(preview.action==="accept"||preview.action==="claim"){
    const confirm=add("button",preview.action==="accept"?"ACCEPT QUEST":"CLAIM REWARD","primary",actions);confirm.type="button";
    confirm.onclick=()=>{if(r418Dialogue?.panel!==panel)return;const accepted=r418CommitContract(p,target,preview);if(!accepted&&preview.action==="claim"&&q.reward){const fresh=r418ContractPlan(p,target);message.textContent=fresh?.action==="claim"&&fresh.quest===q?(r492RewardClaimHint(p,q)||"The reward is still owed. Check your inventory space or speak to me again."):"The contract has changed. Leave and speak to me again.";return}r418CloseDialogue();if(!accepted)showToast("CONTRACT UPDATED","Speak to the questgiver again to review the available work.","gold",4500)};
    buttons.push(confirm);
  }
  if(preview.action==="unavailable"&&!run.tutorialSandbox){
    const withdraw=add("button","WITHDRAW QUEST (NO REWARD)","primary",actions);withdraw.type="button";
    withdraw.onclick=()=>{if(r418Dialogue?.panel!==panel)return;if(!r492WithdrawContract(p,target,preview)){message.textContent="The contract has changed. Leave and speak to me again.";return}r418CloseDialogue();showToast("QUEST WITHDRAWN","Speak to the questgiver again for other available work.","gold",5500)};
    buttons.push(withdraw);
  }
  const cancel=add("button",preview.action==="accept"?"DECLINE":"RETURN TO GAME","primary",actions);cancel.type="button";cancel.onclick=r418CloseDialogue;buttons.push(cancel,leave);
  add("p","Arrows or D-pad to choose · Enter or A to confirm · Esc or B to leave","shop-note r510-keys");
  (UI.shop?.parentElement||document.body).append(panel);
  r418Dialogue={panel,buttons,p,target,padArmed:false,padPrevious:{},index:buttons.indexOf(cancel)};
  mode="questdialogue";input.clear();fireBuffer1=fireBuffer2=0;
  cancel.focus({preventScroll:true});return true;
}
// RPG-style lower dialogue panel. Reuse the existing keyboard/controller
// dialogue owner so gameplay and every hazard are paused while reading.
function r491InstructorDialogue(npc){
  if(mode!=="playing"||r418Dialogue||!run?.tutorialSandbox||!npc)return false;
  const panel=document.createElement("div");panel.id="r491-training-dialogue";panel.className="overlay";
  panel.setAttribute("role","dialog");panel.setAttribute("aria-modal","true");panel.setAttribute("aria-labelledby","r491-training-title");
  panel.style.cssText="z-index:10150;display:flex;align-items:flex-end;justify-content:center;padding:clamp(10px,3vw,32px);box-sizing:border-box";
  const card=document.createElement("div");card.className="panel shop-panel-card";card.style.cssText="width:min(720px,100%);max-height:75vh;overflow:auto;text-align:left;background:#171b25;border:2px solid #d3ae70;border-radius:12px;padding:clamp(14px,3vw,26px);box-shadow:0 8px 40px #000b;color:#f7f0df";
  const add=(tag,copy)=>{const el=document.createElement(tag);el.textContent=copy;card.append(el);return el};
  const course=typeof r491CourseOwnsRun==="function"&&r491CourseOwnsRun();
  if(typeof r510Portrait==="function")r510Portrait(card,"Master Garrick");
  const name=add("div",course?"Master Garrick · Lesson "+(r491Course.index+1)+" of "+R491_TRAINING_ORDER.length:"Master Garrick · Lesson replay");name.style.cssText="color:#e6c88c;font:600 16px/1.4 system-ui,sans-serif";
  const title=add("h2",npc.title);title.id="r491-training-title";title.style.cssText="font:700 clamp(19px,3vw,27px)/1.25 system-ui,sans-serif;margin:8px 0";
  const speech=add("p",npc.copy);speech.style.cssText="font:400 clamp(16px,2.5vw,20px)/1.55 system-ui,sans-serif;letter-spacing:normal;margin:12px 0;color:#faf7ee";
  if(!course||r491Course.index===0){const hint=add("p","Speak to me again for a reminder.");hint.style.cssText="font:400 14px/1.4 system-ui,sans-serif;color:#dfd2ba";}
  const equipment=r493EquipmentPracticeActive(run,host,world),owner=run;
  const button=add("button",equipment?"Open Items":"Begin practice");button.type="button";button.className="primary";button.style.cssText="min-height:46px;font:600 16px system-ui,sans-serif";button.onclick=()=>{
    if(run!==owner||r418Dialogue?.panel!==panel||!r418CloseDialogue())return;
    if(equipment&&mode==="playing")toggleInventory();
  };
  const buttons=[button];
  if(course){
    const skip=add("button","Skip tutorial");skip.id="r491-course-skip";skip.type="button";
    skip.style.cssText="min-height:46px;margin-inline-start:10px;font:600 16px system-ui,sans-serif";
    skip.onclick=()=>{void r491SkipCourse()};buttons.push(skip);
  }
  panel.append(card);(UI.shop?.parentElement||document.body).append(panel);
  r418Dialogue={panel,buttons,p:p1,target:{npc,kind:"instructor"},padArmed:false,padPrevious:{},index:0};
  mode="questdialogue";input.clear();fireBuffer1=fireBuffer2=0;button.focus({preventScroll:true});return true;
}
function r418DialogueKey(e){
  const d=r418Dialogue;if(!d||mode!=="questdialogue")return;
  e.stopImmediatePropagation();
  if(["Escape","Backspace","KeyX"].includes(e.code)){e.preventDefault();if(!e.repeat)r418CloseDialogue();return}
  if(["Tab","ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.code)){
    e.preventDefault();const i=d.buttons.indexOf(document.activeElement),delta=e.shiftKey||["ArrowLeft","ArrowUp"].includes(e.code)?-1:1;
    d.index=(Math.max(0,i)+delta+d.buttons.length)%d.buttons.length;d.buttons[d.index].focus();return;
  }
  if(["Enter","Space"].includes(e.code)){e.preventDefault();if(!e.repeat&&d.buttons.includes(document.activeElement))document.activeElement.click()}
}
function r418DialoguePad(){
  const d=r418Dialogue;if(!d||mode!=="questdialogue")return;
  const state=gamepadDirection(),gp=state?.gp;if(!gp){d.padArmed=false;return}
  const now={confirm:Boolean(gp.buttons?.[0]?.pressed),cancel:Boolean(gp.buttons?.[1]?.pressed||gp.buttons?.[9]?.pressed),left:state.x<0||state.y<0,right:state.x>0||state.y>0};
  if(!Object.values(now).some(Boolean)){d.padArmed=true;d.padPrevious=now;return}
  if(!d.padArmed)return;
  const prev=d.padPrevious;d.padPrevious=now;
  if(now.cancel&&!prev.cancel){r418CloseDialogue();return}
  // Keyboard, pointer or accessibility focus may have changed since the
  // previous hardware sample. Confirm the actual selected dialogue button.
  const focused=d.buttons.indexOf(document.activeElement);if(focused>=0)d.index=focused;
  if((now.left&&!prev.left)||(now.right&&!prev.right)){
    d.index=(d.index+(now.left?-1:1)+d.buttons.length)%d.buttons.length;d.buttons[d.index].focus();
  }
  if(now.confirm&&!prev.confirm)d.buttons[d.index].click();
}
if(typeof addEventListener==="function")addEventListener("keydown",r418DialogueKey,true);
function triggerTrader(p){const shops=host.shops?.length?host.shops:[host.trader].filter(Boolean);const t=shops.find(x=>x.active&&x.x===p.x&&x.y===p.y);if(t)openShop(t,p)}
function triggerDeathCache(p){for(const c of host.deathCaches||[])if(c.active&&c.x===p.x&&c.y===p.y){const r=PGR.recoverDeathCache(p,run,c);score+=r.score||0;S.sfx("pickup");host.revision++;const restored=r.progressionRecovered?(r.restoredSkill?` Level/stat restored: ${r.restoredSkill}.`:r.pendingLevelRestored?" Lost level entitlement restored.":r.restoredLevel?" Lost level restored.":""):"";showToast("DEATH CACHE RECOVERED",`${r.recovered} carried item${r.recovered===1?"":"s"}, ${r.games} rescued game${r.games===1?"":"s"}, ${Number(r.score||0).toLocaleString()} score and ${Number(r.xp||0).toLocaleString()} XP recovered.${restored}${r.remaining?` ${r.remaining} item${r.remaining===1?"":"s"} remain because your inventory is full.`:""}`,r.remaining?"cyan":"green",10000);if(r.levels?.length){S.sfx("level");if(Math.max(0,Number(p.pendingLevels)||0)>0)queueLevelChoice(p)}}}
function triggerSigilRoom(p){
  if(host.sigilRoomId==null||host.sigilResolved||host.sigilLockdown||!host.objective?.complete||W.roomAt(world,p.x,p.y)!==host.sigilRoomId)return;
  if(!host.sigilNamedAmbushSpawned){host.sigilNamedAmbushSpawned=true;const cells=puzzleFloorCells(host.sigilRoomId),roster=C.followerElites||[];for(let i=0;i<2&&cells.length&&roster.length;i++){const f=roster[((run.floor||1)*2+i)%roster.length],q=cells.splice(Math.floor(Math.random()*cells.length),1)[0],hp=Math.ceil((f.hp||8)*(1+(run.floor||1)*.18)),armour=(f.armor||3)+(run.floor||1);const e={id:`sigil-named-${run.floor}-${i}`,...q,kind:f.kind,hp,maxHp:hp,armor:armour,maxArmor:armour,alive:true,follower:{...f},aiState:"chase",facing:{x:i?1:-1,y:0},lastSeen:{x:p.x,y:p.y},memoryMs:999999,searchMs:0,moveCooldown:520+i*90,attackCooldown:620+i*90,chargeCooldown:700,healCooldown:2600,flash:0,hpBarMs:0,sigilDefender:true,restorePotion:true,restoreUsed:false};host.enemies.push(e);host.sigilDefenderIds.push(e.id)}}
  host.sigilLockdown=true;for(const d of host.doors||[])if(d.sigilGate){d.locked=true;d.open=false;d.opening=false;d.openAt=0}
  for(const e of SYS.sigilDefendersAlive(host)){e.aiState="chase";e.lastSeen={x:p.x,y:p.y};e.memoryMs=999999;e.searchMs=0;e.moveCooldown=Math.min(e.moveCooldown||200,220)}host.revision++;S.sfx("alert");showToast("SIGIL CHAMBER LOCKDOWN",`${SYS.sigilDefendersAlive(host).length} defenders are active. The reinforced doors stay sealed until every one of them is defeated.`,"red",10000);
}
function puzzleFloorCells(roomId){const room=world.rooms[roomId],out=[];if(!room)return out;for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++)if(world.map[y]?.[x]===0&&W.playerWalkable(world.map,x,y,host)&&!host.enemies.some(e=>e.alive&&e.x===x&&e.y===y)&&!localPlayers().some(p=>p.x===x&&p.y===y))out.push({x,y});return out}
// Both live reinforcement owners must reserve puzzle controls and even
// dormant reward chests: opening an encounter must not reveal a chest under a spawn.
function r516ReserveReinforcementControls(reserved){
  for(const q of [host.memoryPuzzle?.activator,...(host.memoryPuzzle?.tiles||[]),
    ...(host.sequenceTorchPuzzle?.torches||[]),...(host.chests||[])])
    if(q&&Number.isInteger(q.x)&&Number.isInteger(q.y))reserved.add(q.x+","+q.y);
  return reserved;
}
function spawnPuzzleAmbush(roomId,p,count=3,prefix="puzzle"){
  // Reinforcements must not materialise on mechanisms, rewards or solid NPCs.
  // Reuse the live placement owner; keep the existing room and enemy roster.
  const reserved=r516ReserveReinforcementControls(SYS.lootForbiddenCells(host));
  const reserve=q=>{if(q&&Number.isInteger(q.x)&&Number.isInteger(q.y))reserved.add(q.x+","+q.y)};
  for(const q of [world.start,world.exit,host.rescue])reserve(q);
  const cells=puzzleFloorCells(roomId).filter(q=>r429LootCellValid(q.x,q.y,reserved)),
    kinds=["scout","ambusher","hunter","charger"],made=[];
  for(let i=0;i<count&&cells.length;i++){const ix=Math.floor(Math.random()*cells.length),q=cells.splice(ix,1)[0],kind=kinds[i%kinds.length],hp=3+(run.floor||1)+Math.floor(i/2);const e={id:`${prefix}-${Date.now()}-${i}-${Math.random().toString(36).slice(2,5)}`,...q,kind,hp,maxHp:hp,alive:true,aiState:"chase",facing:{x:1,y:0},lastSeen:{x:p.x,y:p.y},memoryMs:999999,searchMs:0,moveCooldown:240+i*40,attackCooldown:620+i*70,chargeCooldown:850,healCooldown:999999,flash:0,hpBarMs:0,puzzleSpawn:true};host.enemies.push(e);made.push(e)}host.revision++;return made.length
}
function triggerBloodClue(p){const c=host.bloodClue;if(!c||c.seen||md(c,p)>1)return;c.seen=true;run.torchClueSeen=true;run.torchSequence=[...(c.sequence||[])];host.revision++;S.sfx("secret");showToast("FADED BLOOD CLUE",`Four marks remain legible: ${(c.sequence||[]).join(" → ")}. It looks less like decoration and more like an instruction. TAB will keep the clue in your log.`,"red",11000);}
function startMemoryPuzzle(p){const z=host.memoryPuzzle;if(!z||z.solved||W.roomAt(world,p.x,p.y)!==z.roomId)return false;z.phase="show";z.flashElapsed=0;z.flashTile=-1;z.inputIndex=0;z.padEntryByPlayer={};z.consoleOccupant=String(p.id||"");z.replayToken=(z.replayToken||0)+1;host.revision++;S.sfx("shrine");showToast(z.hardMode?"SEVEN-PAD MEMORY VAULT":"MEMORY PAD SEQUENCE",`Watch all ${z.sequence.length} numbered pads. The replay is shown once each time you enter the rune; when it finishes, repeat the entire sequence in the same order. Step off and back onto the purple rune to replay it.`,"cyan",10000);return true}
function solveMemoryPuzzle(p){const z=host.memoryPuzzle;if(!z||z.solved)return;z.solved=true;z.phase="solved";z.flashTile=-1;z.padEntryByPlayer={};z.lockdownActive=false;const chest=(host.chests||[]).find(c=>c.id===z.chestId);if(chest)chest.active=true;SYS.lockRoomDoors(host,z.roomId,false);const seenGroups=new Set();for(const d of host.doors||[])if(d.type==="room"&&d.roomId===z.roomId){const key=String(d.groupId||d.id||`${d.x},${d.y}`);if(seenGroups.has(key))continue;seenGroups.add(key);beginDoorOpening(d,900)}score+=500;awardXP(p,10,"Memory vault opened");S.sfx("open");showToast("MEMORY SEQUENCE SOLVED","Correct sequence. The chamber doors reopen and the reward cache rises. +500 score and +10 XP.","green",9000);host.revision++;}
function activateMemoryTile(p,tileIndex){const z=host.memoryPuzzle;if(!z||z.solved||z.phase!=="input")return false;const expected=z.sequence[z.inputIndex];if(tileIndex===expected){z.inputIndex++;S.sfx("pickup");floatText(p.x,p.y,`${z.inputIndex}/${z.sequence.length}`,P.cyan);showToast(`MEMORY PAD ${tileIndex+1}`,`${z.inputIndex}/${z.sequence.length} correct. Keep following the replayed order.`,"cyan",2200);if(z.inputIndex>=z.sequence.length)solveMemoryPuzzle(p);else{host.revision++;}return true}z.failures=(z.failures||0)+1;z.inputIndex=0;z.phase="idle";z.flashElapsed=0;z.flashTile=-1;z.padEntryByPlayer={};if(r498PuzzlePractice(z,"memory-basics")){
    S.sfx("alert");
    showToast("TRY AGAIN","Return to the purple rune to replay the pattern. Follow the pad numbers in the objective.","cyan",3500);
    host.revision++;return false
  }
  const spawned=spawnPuzzleAmbush(z.roomId,p,1,"memory-fail");S.sfx("alert");showToast("WRONG MEMORY PAD",`That was not the next pad. ${spawned} wandering monster${spawned===1?"":"s"} enters the chamber. The sequence is now paused — step on the purple replay rune when you are ready to try again.`,"red",9500);host.revision++;return false}
function memoryPadEntry(p,z=host.memoryPuzzle){if(!p||!z||z.solved||z.phase!=="input")return false;z.padEntryByPlayer=z.padEntryByPlayer&&typeof z.padEntryByPlayer==="object"?z.padEntryByPlayer:{};const id=String(p.id||p.name||"P1"),tile=(z.tiles||[]).find(t=>t.x===p.x&&t.y===p.y),current=tile?Number(tile.index):-1,previous=Number.isFinite(Number(z.padEntryByPlayer[id]))?Number(z.padEntryByPlayer[id]):-1;if(current===previous)return false;z.padEntryByPlayer[id]=current;if(current<0)return false;return activateMemoryTile(p,current)}
function triggerMemoryPuzzle(p,deliberate=false){const z=host.memoryPuzzle;if(!z||z.solved||!deliberate)return;const activator=z.activator;if(activator&&activator.x===p.x&&activator.y===p.y){if(String(z.consoleOccupant||"")!==String(p.id||""))startMemoryPuzzle(p);return}memoryPadEntry(p,z)}
function updateMemoryPuzzle(dt){const z=host.memoryPuzzle;if(!z||z.solved)return;const roomPlayers=localPlayers().filter(p=>p&&p.health>0&&W.roomAt(world,p.x,p.y)===z.roomId),roomDoors=(host.doors||[]).filter(d=>d.type==="room"&&d.roomId===z.roomId);if(roomPlayers.length&&roomDoors.length&&(!z.lockdownActive||roomDoors.some(d=>!d.locked||d.open||d.opening))){SYS.lockRoomDoors(host,z.roomId,true);z.lockdownActive=true;z.lockdownEntries=(z.lockdownEntries||0)+1;S.sfx("door");showToast("MEMORY VAULT LOCKDOWN",`The chamber doors have sealed behind you. Complete the full ${z.sequence.length}-pad memory sequence to reopen every exit. Teleport is suppressed in this room.`,"red",9000);host.revision++;}const activator=z.activator,onConsole=activator?roomPlayers.find(p=>p.x===activator.x&&p.y===activator.y):null,occupant=String(onConsole?.id||"");if(occupant&&occupant!==String(z.consoleOccupant||""))startMemoryPuzzle(onConsole);else if(!occupant&&z.consoleOccupant)z.consoleOccupant="";if(z.phase==="input"){for(const player of roomPlayers)memoryPadEntry(player,z)}if(z.phase!=="show")return;z.flashElapsed=(z.flashElapsed||0)+Math.max(0,Number(dt||0));const step=760,idx=Math.floor(z.flashElapsed/step),within=z.flashElapsed%step;z.flashTile=idx<z.sequence.length&&within<500?z.sequence[idx]:-1;if(z.flashElapsed>=z.sequence.length*step+420){z.phase="input";z.flashTile=-1;z.inputIndex=0;z.padEntryByPlayer={};for(const player of roomPlayers){const occupied=(z.tiles||[]).find(t=>t.x===player.x&&t.y===player.y),id=String(player.id||player.name||"P1");z.padEntryByPlayer[id]=occupied?Number(occupied.index):-1}S.sfx("pickup");showToast("YOUR TURN",`Repeat all ${z.sequence.length} numbered pads. Each new pad entry counts once. If you forget the order, step off and back onto the purple replay rune — no penalty.`,"cyan",7800);host.revision++;}}
// Only the matching authored lesson gets a safe retry. Campaign mistakes
// still use their original enemy, lockdown, reward and scoring rules.
function r498PuzzlePractice(z,chamber){
  const f=host.trainingFixture;
  return world?.r413Training===true&&run?.tutorialSandbox===true&&run.trainingChamber===chamber&&
    f?.id===chamber&&Boolean(z?.id)&&f.puzzleId===z.id&&f.roomId===z.roomId;
}
function solveSequenceTorch(p){const z=host.sequenceTorchPuzzle;if(!z||z.solved)return;z.solved=true;z.progress=z.sequence.length;for(const t of z.torches||[])t.lit=true;const chest=(host.chests||[]).find(c=>c.id===z.chestId);if(chest)chest.active=true;score+=650;awardXP(p,10,"Torch vault opened");S.sfx("open");showToast("TORCH VAULT OPEN","All four flames hold. Stone grinds aside and the vault reward is exposed. +650 score and +10 XP.","gold",9500);host.revision++;}
function activateSequenceTorch(torch,p){
  const z=host.sequenceTorchPuzzle;if(!z||z.solved||!torch||!p)return false;
  const playerId=String(p.id||p.name||"P1"),isLocal=localPlayers().some(lp=>lp===p||String(lp?.id||lp?.name||"")===playerId);
  if(!isLocal||W.roomAt(world,p.x,p.y)!==z.roomId||Number(p.x)!==Number(torch.x)||Number(p.y)!==Number(torch.y))return false;
  const expected=z.sequence[z.progress||0];
  if(torch.dir===expected){
    torch.lit=true;z.progress=(z.progress||0)+1;S.sfx("torch");floatText(torch.x,torch.y,`${z.progress}/${z.sequence.length}`,P.gold);
    if(z.progress>=z.sequence.length)solveSequenceTorch(p);
    else{showToast(`${torch.dir} TORCH LIT`,`${z.progress}/${z.sequence.length} correct. Step onto the next torch in the clue order.`,"gold",4200);host.revision++}
    return true
  }
  z.failures=(z.failures||0)+1;z.progress=0;for(const t of z.torches||[])t.lit=false;
  if(r498PuzzlePractice(z,"torch-basics")){
    S.sfx("alert");
    showToast("TORCHES RESET","Start at North again. Walk clockwise and follow the next direction in the objective.","cyan",3500);
    host.revision++;return false
  }
  const punishmentAlive=(host.enemies||[]).some(e=>e?.alive&&e.puzzleSpawn&&String(e.id||"").startsWith("torch-fail-"));
  const spawned=punishmentAlive?0:spawnPuzzleAmbush(z.roomId,p,1,"torch-fail");
  S.sfx("alert");
  showToast("TORCH ORDER WRONG",spawned?`${torch.dir} was not next. The sequence resets and one guardian enters the chamber. Only your footsteps can light the torches; weapon fire cannot activate them. The faded blood clue from Floor 2 contains the order.`:`${torch.dir} was not next. The sequence resets. The existing puzzle guardian remains, but no additional enemy is spawned. The faded blood clue from Floor 2 contains the order.`,"red",10000);
  host.revision++;return false
}
function reconcileSequenceTorchPosition(p){
  const z=host?.sequenceTorchPuzzle;if(!z||z.solved||!p)return;
  z.entryByPlayer=z.entryByPlayer&&typeof z.entryByPlayer==="object"?z.entryByPlayer:{};
  const id=String(p.id||p.name||"P1");
  const torch=(z.torches||[]).find(t=>Number(t.x)===Number(p.x)&&Number(t.y)===Number(p.y));
  z.entryByPlayer[id]=torch?String(torch.dir||""):"";
}
function reconcileSequenceTorchOccupants(){
  // Passive forced motion refreshes occupancy only. A torch activates solely
  // through triggerSequenceTorch(p,true) at the deliberate movement boundary.
  if(!host?.sequenceTorchPuzzle||host.sequenceTorchPuzzle.solved)return;
  for(const player of localPlayers())if(player)reconcileSequenceTorchPosition(player);
}
function triggerSequenceTorch(p,deliberate=false){
  const z=host.sequenceTorchPuzzle;if(!z||z.solved||!deliberate||!p)return false;
  z.entryByPlayer=z.entryByPlayer&&typeof z.entryByPlayer==="object"?z.entryByPlayer:{};
  const playerId=String(p.id||p.name||"P1"),torch=(z.torches||[]).find(t=>Number(t.x)===Number(p.x)&&Number(t.y)===Number(p.y)),current=torch?String(torch.dir||""):"",previous=String(z.entryByPlayer[playerId]||"");
  if(current===previous)return false;
  z.entryByPlayer[playerId]=current;
  if(!torch)return false;
  return activateSequenceTorch(torch,p)
}
function weightBridgeCell(list,x,y){return (list||[]).some(q=>q.x===x&&q.y===y)}
function bridgeThiefCell(p,b){
  // The thief carries the player's stolen inventory. Never hide it inside a
  // Bronze Key, secret or locked challenge room the player cannot reach.
  // Ordinary unlocked threshold doors are traversable after opening them.
  // Choose the thief's hideout as reachable *after* firing the switch to
  // rebuild the bridge. The pit remains unsafe, but restored bridge tiles
  // become traversable, allowing the thief to flee beyond this chamber.
  const key=(x,y)=>x+","+y,blockedBridge=new Set((b.pitTiles||[]).map(q=>key(q.x,q.y))),
    queue=[{x:p.x,y:p.y}],reachable=new Set([key(p.x,p.y)]);
  const canReach=(x,y)=>{
    if(world.map[y]?.[x]!==0||blockedBridge.has(key(x,y)))return false;
    if(host.blockingDecor?.some(d=>d.x===x&&d.y===y))return false;
    if(host.generators?.some(g=>g.alive&&g.x===x&&g.y===y))return false;
    const door=typeof W.doorAt==="function"?W.doorAt(host,x,y):
      (host.doors||[]).find(d=>d.x===x&&d.y===y);
    if(door)return !door.locked&&(door.open||door.type==="room");
    return W.playerWalkable(world.map,x,y,host)
  };
  for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const x=queue[i].x+dx,y=queue[i].y+dy,k=key(x,y);
    if(!reachable.has(k)&&canReach(x,y)){reachable.add(k);queue.push({x,y})}
  }
  const candidates=(world.rooms||[])
    .filter(r=>r&&r.id!==b.roomId&&r.id!==world.startRoomId&&r.id!==world.exitRoomId&&!r.sanctuary&&!r.sigilRoom)
    .map(room=>({room,dist:Math.abs((room.x+room.w/2)-p.x)+Math.abs((room.y+room.h/2)-p.y)}))
    .sort((a,b)=>b.dist-a.dist);
  for(const row of candidates){
    const cells=puzzleFloorCells(row.room.id).filter(q=>reachable.has(key(q.x,q.y)));
    if(cells.length)return cells[Math.floor(Math.random()*cells.length)]
  }
  // If every eligible remote room is sealed, the thief remains within the
  // player's accessible floor component; never teleport it behind a lock.
  return queue.find(q=>(q.x!==p.x||q.y!==p.y)&&
    W.playerWalkable(world.map,q.x,q.y,host)&&
    !localPlayers().some(player=>player.x===q.x&&player.y===q.y)&&
    !(host.enemies||[]).some(e=>e.alive&&e.x===q.x&&e.y===q.y))||{x:p.x,y:p.y}
}
function bridgeStashedItems(b){
  const stolen=[],entry=b?.entryPos||null;
  for(const item of host.items||[]){
    if(!item?.active||!item.carriedItem||!String(item.id||"").startsWith("dropped-"))continue;
    const inBridgeRoom=W.roomAt(world,item.x,item.y)===b.roomId,nearEntrance=entry&&Math.abs(Number(item.x)-Number(entry.x))+Math.abs(Number(item.y)-Number(entry.y))<=5;
    if(!inBridgeRoom&&!nearEntrance)continue;
    stolen.push({...item,carriedItem:{...item.carriedItem}});item.active=false;item.bridgeStolen=true
  }
  return stolen
}
function spawnBridgeThief(p,b){
  const q=bridgeThiefCell(p,b),hp=18+Math.max(0,Number(run.floor||1))*2,id=`bridge-thief-${run.floor}-${Date.now()}`;
  const thief={id,...q,kind:"ambusher",hp,maxHp:hp,armor:5,maxArmor:5,alive:true,aiState:"idle",facing:{x:1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:125,attackCooldown:650,chargeCooldown:900,healCooldown:999999,flash:0,hpBarMs:0,bridgeThief:true,championName:"Dungeon Thief",moveSpeedScale:.82};
  host.enemies.push(thief);b.thiefId=id;return thief
}
function ensureBridgeSwitchAmmo(p,b){
  const noFirearm=!p?.firearmUnlocked||!p?.weapon,needsAmmo=Number(p?.mana||0)<=0;
  if(!noFirearm&&!needsAmmo)return false;
  // The replacement bridge is not yet active here. Reuse the existing
  // item-recovery flood fill, which respects sealed doors, the collapsed
  // bridge, furniture and occupied floor cells, rather than assuming that
  // a walkable tile beside the switch is reachable from the player.
  const origin=b.switchPos||b.rewardPos||p;
  const spots=typeof bridgeThiefRecoveryCells==="function"
    ?bridgeThiefRecoveryCells(p,{...b,thiefRecoveryOrigin:origin})
      .filter(cell=>cell.x!==origin.x||cell.y!==origin.y)
    :[];
  // Never stack emergency supplies or place them on the player's tile. The
  // crossing is a local movement event; when safe ground is exhausted,
  // hand the remaining supply to that player through the normal pickup owner.
  const supplies=[];
  if(noFirearm)supplies.push({id:`bridge-emergency-weapon-${Date.now()}`,kind:"weapon",title:"BRIDGE EMERGENCY FIREARM"});
  if(needsAmmo)supplies.push({id:`bridge-emergency-ammo-${Date.now()}`,kind:"ammo",title:"BRIDGE EMERGENCY AMMO"});
  let placed=0,delivered=0;
  for(const supply of supplies){
    const cell=spots.shift();
    const item={...supply,active:true,r114BridgeEmergency:true};
    if(cell){host.items.push({...item,...cell});placed++}
    else{onCollected({item:{...item,x:p.x,y:p.y},collector:p.id});delivered++}
  }
  showToast("BRIDGE FAILSAFE SUPPLIES",delivered?(placed?"Some emergency supplies were handed directly to you; collect the remaining cache on safe ground, then shoot the mechanism.":"Emergency supplies were handed directly to you because no safe pickup tile was available. Shoot the mechanism."):(noFirearm&&needsAmmo?"A firearm cache and ammunition have appeared on safe ground. Pick them up, then shoot the mechanism.":noFirearm?"A firearm cache has appeared on safe ground so the room cannot trap you.":"An emergency ammo pack has appeared on safe ground. Pick it up, then shoot the switch."),"cyan",9500);host.revision++;return true
}
function restoreWeightBridgeAfterRespawn(){
  // Death teleports the player to the floor entrance. If the bridge collapsed
  // before its far-side projectile switch was fired, that switch is no longer
  // reachable from the entrance and the death cache/stolen Flask can be lost.
  // Repair only that stranded state, preserving the thief and stolen-item ledger.
  const b=host?.weightBridge;
  if(!b?.collapsed||b.rebuilt)return false;
  b.collapsed=false;b.rebuilt=true;b.stabilized=true;b.crossingPlayer=null;
  const bridgeSwitch=(host.switches||[]).find(s=>s.id===b.switchId&&s.weightBridgeSwitch);
  if(bridgeSwitch){bridgeSwitch.active=false;bridgeSwitch.toggled=true}
  host.revision++;return true
}
function weightBridgeBlocks(p,x,y){
  const b=host.weightBridge;if(!b)return false;
  if(weightBridgeCell(b.pitTiles,x,y)){S.sfx("wall");return true}
  if(!weightBridgeCell(b.bridgeTiles,x,y))return false;
  if(b.collapsed&&!b.rebuilt){S.sfx("wall");showToast("THE BRIDGE HAS COLLAPSED","The gap is impassable. Shoot the far-side switch to deploy the replacement bridge.","red",6200);return true}
  if(b.stabilized||b.rebuilt)return false;
  const carried=PGR.inventoryCount(p),stacks=(p.inventory||[]).length;
  if(carried>0){S.sfx("locked");if(!b.lastWarnAt||performance.now()-b.lastWarnAt>1600){b.lastWarnAt=performance.now();showToast("ROTTEN BRIDGE — TRAVEL LIGHT",`A valuable cache is visible on the far side, but these planks will only take your body weight. You are carrying ${carried} item${carried===1?"":"s"} across ${stacks} stack${stacks===1?"":"s"}. Drop them here with TAB, cross empty-handed, and come back for them afterwards.`,"gold",10500)}return true}
  b.crossingPlayer=p.id;return false
}
function triggerWeightBridge(p){
  const b=host.weightBridge;if(!b||b.rebuilt||b.collapsed||b.stabilized||b.crossingPlayer!==p.id)return;
  const xs=(b.bridgeTiles||[]).map(q=>q.x),ys=(b.bridgeTiles||[]).map(q=>q.y),passed=b.entranceSide==="west"?p.x>Math.max(...xs):b.entranceSide==="east"?p.x<Math.min(...xs):b.entranceSide==="north"?p.y>Math.max(...ys):p.y<Math.min(...ys);
  if(!passed)return;
  b.crossed=true;b.collapsed=true;b.crossingPlayer=null;b.stolenItems=bridgeStashedItems(b);const stolenQty=b.stolenItems.reduce((n,item)=>n+Math.max(1,Number(item.carriedItem?.qty)||1),0),thief=spawnBridgeThief(p,b);
  score+=500;S.sfx("trap");shake=Math.max(shake,9);ensureBridgeSwitchAmmo(p,b);
  showToast("TRICK! THE BRIDGE COLLAPSES",stolenQty?`The rotten bridge drops into the pit. A Dungeon Thief grabs all ${stolenQty} item${stolenQty===1?"":"s"} you left behind and vanishes somewhere on this floor. Shoot the switch on this side to deploy a new bridge, then hunt him down.`:`The rotten bridge drops into the pit. A Dungeon Thief appears, finds your stash empty, and still bolts into the dungeon. Shoot the switch on this side to deploy a new bridge, then hunt him for his bonus loot.`,"red",12000);
  if(thief)floatText(p.x,p.y,"THIEF!",P.red,{life:2600});host.revision++;updateQuests()
}

function bossFightState(){return host?.r114BossFight||null}
function bossEnemyForFight(fight=bossFightState()){return fight?(host.enemies||[]).find(e=>e?.id===fight.bossId)||null:null}
function triggerBossFight(p){
  const fight=bossFightState(),boss=bossEnemyForFight(fight);if(!fight||fight.cleared||!boss?.alive||W.roomAt(world,p.x,p.y)!==fight.roomId)return false;
  if(fight.triggered)return true;
  fight.triggered=true;fight.phase=1;fight.attackMs=2200;fight.lastPhase=1;fight.r344BurstIndex=0;
  SYS.lockRoomDoors(host,fight.roomId,true);boss.aiState="chase";boss.lastSeen={x:p.x,y:p.y};boss.memoryMs=999999;boss.searchMs=0;boss.moveCooldown=220;boss.attackCooldown=500;
  S.sfx("alert");shake=Math.max(shake,8);showToast(`BOSS — ${fight.name}`,`${fight.subtitle||"The chamber seals."} Defeat it to reopen the room. Teleport is suppressed while the boss lives.`,"red",10500);host.revision++;return true
}
function bossBurst(fight,boss,phase){
  // Boss shots travel on integer grid steps. Fractional diagonal directions
  // reach WORLD.walkable(map, x, y) with non-integer indexes and throw in
  // phase two/three, stopping the gameplay tick mid-Guardian fight.
  const dirs=phase>=2?[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]:[[1,0],[-1,0],[0,1],[0,-1]];
  const style=phase>=3&&fight.floor===15?(Math.max(0,Math.floor(Number(fight.r344BurstIndex)||0))%2?"fire":"shock"):fight.style||"shock",power=phase>=3?3:2,ttl=phase>=3?12:10;
  for(const [dx,dy] of dirs)spawnEnemyShot({x:boss.x,y:boss.y,dx,dy,power,style,ttl,source:fight.name,enemyId:boss.id,damageScale:1});
  try{window.CCGRecordBossBurst?.(boss,phase,performance.now())}catch(_){}
  S.sfx(style==="fire"?"flame":"enemy");shake=Math.max(shake,phase>=3?10:6)
}
function r422ForbiddenLootCell(hostState,x,y,footprint=SYS.lootForbiddenCells(hostState)){
  return footprint.has(x+","+y);
}
function r429LootCellValid(x,y,footprint){
  const occupied=(rows,available)=>Array.isArray(rows)&&rows.some(o=>o&&available(o)&&o.x===x&&o.y===y);
  const active=o=>o.active!==false,alive=o=>o.alive===true;
  return world.map[y]?.[x]===0&&!r422ForbiddenLootCell(host,x,y,footprint)&&
    r417PlayerWalkable(world.map,x,y,host)&&!occupied(host.items,active)&&
    !occupied(host.chests,active)&&!occupied(host.enemies,alive)&&
    !occupied([host.guardian,host.stalker],alive)&&!occupied(host.generators,alive)&&
    !occupied(host.deathCaches,active)&&!occupied(host.switches,active)&&!occupied(host.shrines,active);
}
function r423LocalLootCell(origin){
  const roomId=W.roomAt(world,origin.x,origin.y),footprint=SYS.lootForbiddenCells(host);
  const valid=(x,y)=>r429LootCellValid(x,y,footprint);
  if(valid(origin.x,origin.y))return {x:origin.x,y:origin.y};
  for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){const x=origin.x+dx,y=origin.y+dy;if(W.roomAt(world,x,y)===roomId&&valid(x,y))return {x,y};}
  return null;
}
// R433: search from the collecting player, not the potentially isolated death tile.
// Do not cross closed doors, solid NPCs, pits or reserved hazard footprints.
function r433ReachableLootCell(origin,player,requiredRoomId=null){
  if(!origin||!player||!Number.isInteger(player.x)||!Number.isInteger(player.y))return null;
  const footprint=SYS.lootForbiddenCells(host),hazards=SYS.lootForbiddenCells(host,undefined,false),key=(x,y)=>x+","+y;
  const queue=[{x:player.x,y:player.y}],seen=new Set([key(player.x,player.y)]);
  let best=null,distance=Infinity;
  for(let i=0;i<queue.length;i++){
    const q=queue[i],d=Math.abs(q.x-origin.x)+Math.abs(q.y-origin.y);
    if(d<distance&&(requiredRoomId==null||W.roomAt(world,q.x,q.y)===requiredRoomId)&&r429LootCellValid(q.x,q.y,footprint)){best=q;distance=d;if(d===0)return best;}
    for(const [dx,dy] of [[0,-1],[1,0],[0,1],[-1,0]]){
      const x=q.x+dx,y=q.y+dy,k=key(x,y);
      if(seen.has(k)||world.map[y]?.[x]!==0||hazards.has(k)||!r417PlayerWalkable(world.map,x,y,host))continue;
      seen.add(k);queue.push({x,y});
    }
  }
  return best;
}
// R434: retain guaranteed rewards until safe ground becomes available.
function r440PublishReward(item,spot){
  if(item.r440Chest){const {r440Chest,...chest}=item;host.chests.push({...chest,...spot,roomId:W.roomAt(world,spot.x,spot.y)});}
  else host.items.push({...item,...spot});
}
function r434PlaceGuaranteedLoot(origin,player,item){
  const spot=r433ReachableLootCell(origin,player);
  if(spot){r440PublishReward(item,spot);host.revision++;return true;}
  (host.r434PendingLoot||(host.r434PendingLoot=[])).push({origin:{x:origin.x,y:origin.y},item});
  host.revision++;return false;
}
function r434RetryGuaranteedLoot(player){
  const pending=host.r434PendingLoot;
  if(!pending?.length||!player||player.health<=0)return;
  const row=pending[0],spot=r433ReachableLootCell(row.origin,player);
  if(!spot)return;
  r440PublishReward(row.item,spot);pending.shift();host.revision++;
}
function bossRewardCell(fight){
  const room=world.rooms?.[fight.roomId];if(!room)return null;
  const player=localPlayers().find(p=>p&&p.health>0&&W.roomAt(world,p.x,p.y)===fight.roomId);
  if(!player)return null;
  // Traverse only the player's currently reachable room component.
  const walk=(x,y)=>W.playerWalkable(world.map,x,y,host)&&W.roomAt(world,x,y)===fight.roomId;
  if(!walk(player.x,player.y))return null;
  const key=(x,y)=>x+","+y,queue=[{x:player.x,y:player.y}],seen=new Set([key(player.x,player.y)]);
  const occupied=(q,rows,valid)=>Array.isArray(rows)&&rows.some(o=>o&&valid(o)&&o.x===q.x&&o.y===q.y);
  const active=o=>o.active!==false,alive=o=>o.alive===true;
  const specials=[host.guardian,host.stalker,host.rescue,host.trader,host.startShop];
  const centre={x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)},candidates=[],footprint=SYS.lootForbiddenCells(host);
  for(let i=0;i<queue.length;i++){
    const q=queue[i];
    if(q.x>room.x&&q.y>room.y&&q.x<room.x+room.w&&q.y<room.y+room.h&&
       !occupied(q,localPlayers(),()=>true)&&!occupied(q,host.enemies,alive)&&
       !occupied(q,specials,o=>o.alive!==false&&!o.permanentlyBanished&&!o.rescued&&o.active!==false)&&
       !r422ForbiddenLootCell(host,q.x,q.y,footprint)&&!r417NpcAt(host,q.x,q.y)&&
       !occupied(q,host.generators,alive)&&!occupied(q,host.items,active)&&
       !occupied(q,host.chests,active)&&!occupied(q,host.deathCaches,active)&&
       !occupied(q,host.switches,active)&&!occupied(q,host.shrines,active)&&
       !occupied(q,host.shops,active))candidates.push(q);
    for(const [dx,dy]of[[0,-1],[1,0],[0,1],[-1,0]]){
      const x=q.x+dx,y=q.y+dy,k=key(x,y);
      if(seen.has(k)||!walk(x,y))continue;
      seen.add(k);queue.push({x,y});
    }
  }
  candidates.sort((a,b)=>{
    const da=Math.abs(a.x-centre.x)+Math.abs(a.y-centre.y),
      db=Math.abs(b.x-centre.x)+Math.abs(b.y-centre.y);
    return da-db||a.y-b.y||a.x-b.x;
  });
  return candidates[0]||null;
}
function reconcileBossRewards(fight,force=false){
  if(!fight?.cleared)return false;
  const now=Date.now();if(!force&&Number(fight.rewardRetryAt||0)>now)return false;
  fight.rewardRetryAt=now+850;
  // Pre-v2 rewarded saves may already have collected both rewards.
  if(fight.rewarded&&!fight.rewardSpawnVersion){
    fight.rewardSpawnVersion=2;fight.sideRewarded=true;
  }
  if(!fight.rewardSpawnVersion)fight.rewardSpawnVersion=2;
  host.chests=host.chests||[];host.items=host.items||[];
  const id="r114-boss-chest-f"+fight.floor;
  if(!fight.rewarded){
    if(host.chests.some(c=>c.id===id))fight.rewarded=true;
    else{
      const q=bossRewardCell(fight);
      if(q){
        const room=world.rooms[fight.roomId];
        host.chests.push({id,...q,locked:false,active:true,depth:(room.depth||0)+18,
          roomId:fight.roomId,r114BossReward:true});
        fight.rewarded=true;host.revision++;
      }
    }
  }
  if(fight.rewarded&&!fight.sideRewarded){
    const side=fight.floor===5?{id:"r114-boss-map-"+fight.floor,kind:"mapReveal",title:"CARTOGRAPHER'S EYE"}:
      fight.floor===10?{id:"r114-boss-sack-"+fight.floor,kind:"magicSack",title:"MAGIC SACK"}:null;
    if(!side)fight.sideRewarded=true;
    else if(host.items.some(item=>item.id===side.id))fight.sideRewarded=true;
    else{
      const q=bossRewardCell(fight);
      if(q){host.items.push({...side,...q,active:true});fight.sideRewarded=true;host.revision++}
    }
  }
  return Boolean(fight.rewarded&&fight.sideRewarded);
}
function updateBossFight(dt){
  const fight=bossFightState();if(!fight)return;
  if(fight.cleared){
    // A saved/interrupted clear may preserve old locked door flags after the
    // boss died. Recover the original room-door owner without paying twice.
    const boss=bossEnemyForFight(fight);
    const otherLockdown=Boolean(
      (host.memoryPuzzle?.roomId===fight.roomId&&host.memoryPuzzle.lockdownActive&&!host.memoryPuzzle.solved)||
      (host.sigilRoomId===fight.roomId&&host.sigilLockdown&&!host.sigilResolved)
    );
    if(!boss?.alive&&!otherLockdown){
      const stale=(host.doors||[]).some(d=>d.type==="room"&&d.roomId===fight.roomId&&d.locked);
      if(stale){
        SYS.lockRoomDoors(host,fight.roomId,false);
        const groups=new Set();
        for(const door of host.doors||[])if(door.type==="room"&&door.roomId===fight.roomId){
          const id=String(door.groupId||door.id||door.x+","+door.y);
          if(groups.has(id))continue;
          groups.add(id);beginDoorOpening(door,900);
        }
        host.revision=(Number(host.revision)||0)+1;
      }
    }
    reconcileBossRewards(fight);return;
  }
  const boss=bossEnemyForFight(fight);if(!boss||!boss.alive){
    fight.cleared=true;fight.triggered=false;SYS.lockRoomDoors(host,fight.roomId,false);
    for(const d of host.doors||[])if(d.type==="room"&&d.roomId===fight.roomId)beginDoorOpening(d,900);
    if(!fight.rewardPaid&&!fight.rewarded){
      fight.rewardPaid=true;score+=fight.floor===15?5000:2500;
    }
    const rewardReady=reconcileBossRewards(fight,true);
    S.sfx("open");showToast(`${fight.name} DEFEATED`,fight.floor===15?"The Blood Citadel's final keeper is down. Finish the Sigil route and escape.":rewardReady?"The chamber doors reopen. Your boss reward is available.":"The chamber doors reopen. Your boss reward is reserved until a reachable tile is free.","green",10000);host.revision++;return
  }
  if(!fight.triggered)return;
  const pct=Math.max(0,Number(boss.hp||0)/Math.max(1,Number(boss.maxHp||1))),phase=pct<=.30?3:pct<=.65?2:1;
  if(phase!==fight.phase){
    fight.phase=phase;boss.moveCooldown=Math.min(Number(boss.moveCooldown||250),phase===3?120:180);boss.attackCooldown=Math.min(Number(boss.attackCooldown||700),phase===3?430:560);
    const target=localPlayers().find(p=>W.roomAt(world,p.x,p.y)===fight.roomId)||p1;if(target)spawnPuzzleAmbush(fight.roomId,target,phase===3?3:2,`boss-f${fight.floor}-phase${phase}`);
    S.sfx("alert");showToast(`${fight.name} — PHASE ${phase}`,phase===3?"The boss is badly wounded and the arena pattern has intensified.":"The boss changes attack pattern and calls in reinforcements.","red",7200)
  }
  fight.attackMs=Math.max(-1000,Number(fight.attackMs||0)-dt);
  if(fight.attackMs<=0){
    bossBurst(fight,boss,phase);
    // Alternate the final phase by actual bursts, never by wall-clock time.
    // The displayed warning is authoritative for the next attack.
    if(phase===3&&fight.floor===15)fight.r344BurstIndex=(Math.max(0,Math.floor(Number(fight.r344BurstIndex)||0))+1)%2;
    fight.attackMs=phase===3?1850:phase===2?2450:3100;
  }
}
function triggerBoulder(p){const b=host.boulderTrap;if(!b||b.cleared||b.triggered||W.roomAt(world,p.x,p.y)!==b.roomId)return;
  // The briefing doorway is outside the rolling lane. Start the warning
  // only when the learner steps into the path that must be dodged.
  if(world.r413Training&&run?.tutorialSandbox&&host.trainingFixture?.boulderId===b.id&&
     (p.x<Math.min(b.start.x,b.end.x)||p.x>Math.max(b.start.x,b.end.x)||
      p.y<Math.min(b.start.y,b.end.y)||p.y>Math.max(b.start.y,b.end.y)))return;
  const da=md(p,b.start),db=md(p,b.end),from=da>=db?b.start:b.end,to=da>=db?b.end:b.start;b.x=from.x;b.y=from.y;b.target={...to};b.dx=Math.sign(to.x-from.x);b.dy=Math.sign(to.y-from.y);b.warningMs=1000;b.moveMs=0;b.active=true;b.triggered=true;S.sfx("trap");showToast("BOULDER CORRIDOR — RUN!","A stone boulder has broken loose at the far end of the hall. Keep moving and get out of its lane before it reaches you.","red",7600);host.revision++;}
// R340: preserve warning time and roll cadence across slow frames. Every
// crossed cell is checked, with a bounded catch-up window and no off-lane roll.
function updateBoulder(dt){
  const b=host.boulderTrap;if(!b?.active||b.cleared||mode!=="playing"||!Number.isFinite(dt)||dt<=0)return;
  const dx=b.dx,dy=b.dy,tx=b.target?.x,ty=b.target?.y;
  if(![b.x,b.y,dx,dy,tx,ty].every(Number.isSafeInteger)||Math.abs(dx)+Math.abs(dy)!==1)return;
  const remaining=(tx-b.x)*dx+(ty-b.y)*dy;
  if(remaining<1||remaining>64||(tx-b.x)*dy!==(ty-b.y)*dx)return;
  let elapsed=Math.min(dt,500);
  if(b.warningMs>0){
    const used=Math.min(elapsed,b.warningMs);b.warningMs-=used;elapsed-=used;
    if(elapsed<=0)return;
  }
  const step=Math.max(100,Math.min(500,Number(b.stepMs)||155));
  let wait=Math.max(0,Math.min(step,Number(b.moveMs)||0)),steps=0;
  while(b.active&&!b.cleared&&mode==="playing"&&elapsed>=wait&&steps<6){
    elapsed-=wait;wait=step;b.moveMs=step;steps++;
    b.x+=dx;b.y+=dy;shake=Math.max(shake,3);
    for(const p of localPlayers()){
      if(!(p?.health>0)||p.x!==b.x||p.y!==b.y||mode!=="playing")continue;
      const x=p.x,y=p.y;
      authoritativeDamagePlayer(p,b.damage||2,false,"rolling boulder");
      // A death/teleport may relocate the player inside the damage owner.
      // Never shove a respawned player or push into another live actor.
      if(mode!=="playing"||!(p.health>0)||p.x!==x||p.y!==y)continue;
      const nx=x+dx,ny=y+dy;
      if(r417PlayerWalkable(world.map,nx,ny,host)&&!localPlayers().some(q=>q!==p&&q.health>0&&q.x===nx&&q.y===ny)&&!(host.enemies||[]).some(q=>q.alive&&q.x===nx&&q.y===ny)){p.x=nx;p.y=ny}
    }
    if(b.x===tx&&b.y===ty){
      b.active=false;b.cleared=true;
      if(mode==="playing"){score+=250;S.sfx("door");globalThis.CCGLostSizzlerAchievementsV129?.award?.("LS_BOULDER_SURVIVOR");showToast("BOULDER CORRIDOR SURVIVED","The boulder crashes into the far wall. +250 score.","green",7000)}
    }
    host.revision++;
  }
  if(b.active&&!b.cleared)b.moveMs=Math.max(0,wait-elapsed);
}
function triggerHauntedCorridor(p){const nest=host.spiderNest;if(!nest||(nest.corridorCells||[]).every(q=>q.x!==p.x||q.y!==p.y))return;nest.whistledPlayers=nest.whistledPlayers||[];nest.extinguishedPlayers=nest.extinguishedPlayers||[];if(!nest.whistledPlayers.includes(p.id)){nest.whistledPlayers.push(p.id);S.windWhistle?.();showToast("A WIND WHISTLES THROUGH THE STONE","A one-in-twenty haunted corridor is feeding air into a nearby Dustweb Nest. The draught can extinguish an active torch.","cyan",9000)}if(p.torchMs>0&&!nest.extinguishedPlayers.includes(p.id)){nest.extinguishedPlayers.push(p.id);p.torchMs=0;S.sfx("pssst");for(let i=0;i<26;i++)particles.push({x:p.x*C.tile+C.tile/2,y:p.y*C.tile+C.tile/2,vx:1.2+Math.random()*3.2,vy:(Math.random()-.5)*2.2,life:300+Math.random()*520,col:i%2?"#c8d7e8":"#6cecff",size:1+Math.random()*3,drag:.975});floatText(p.x,p.y,"TORCH OUT!",P.cyan);showToast("PSST — TORCH EXTINGUISHED","The windy corridor has blown out your active torch. Spare torches in your inventory are untouched.","red",8500)}host.revision++}
function movementTriggers(p,deliberate=false){
  // Snapshot an occupied ACTIVE floor trap at the exact movement boundary. The
  // diagnostics and room triggers below may take long enough for the visual
  // phase to roll over; a trap that was ACTIVE when the player entered it must
  // still commit that contact against this boundary timestamp.
  const trapBoundaryAt=performance.now(),trapBoundary=activeTrapAtPlayer(p,trapBoundaryAt);
  triggerSwitch(p);triggerTrader(p);triggerDeathCache(p);triggerBloodClue(p);triggerMemoryPuzzle(p,deliberate);triggerSequenceTorch(p,deliberate);triggerWeightBridge(p);triggerShrine(p);
  try{window.CCGLostSizzlerBugReporter?.observeMovementBoundary?.(p,"before",{deliberate:Boolean(deliberate),trapBoundaryAt,trapBoundaryId:String(trapBoundary?.id||"")})}catch(_){}
  // Commit ordinary floor-trap contact through the lexical R58 owner before
  // encounter/arena activation can mutate room state on the same movement step.
  if(trapBoundary)applyActiveTrapContact(p,trapBoundary,trapBoundaryAt);
  try{window.CCGLostSizzlerBugReporter?.observeMovementBoundary?.(p,"after",{deliberate:Boolean(deliberate)})}catch(_){}
  r413InstructorInteraction(p);r418RecordQuestDeparture(p);triggerRescue(p);triggerArena(p);triggerTimed(p);triggerBossFight(p);triggerBoulder(p);triggerHauntedCorridor(p);triggerSigilRoom(p);markRoomVisit(p);rememberTrail(p);
  try{window.CCGLostSizzlerStage8NpcDialogue?.onMovementBoundary?.(p)}catch(_){}
}
// R504: a two-cell dash must not skip the dedicated gallery's simulation
// sample or its ordered safe-crossing credit. Stop on the first actual
// lesson hazard tile; normal walking and campaign dash remain unchanged.
function r504TrainingDashBoundary(runState,worldState,hostState,player,x,y){
  const f=hostState?.trainingFixture;
  if(!runState?.tutorialSandbox||!worldState?.r413Training||player?.id!=="P1"||
     !["trap-basics","crossbow-basics"].includes(runState.trainingChamber)||
     f?.id!==runState.trainingChamber)return false;
  const h=(hostState.hazardRooms||[]).find(row=>row.id===f.hazardId);
  return Boolean(h?.cells?.some(q=>q.x===x&&q.y===y));
}
function movePlayer(p,dx,dy,dash=false){
  if(mode!=="playing"||!p||(p.hitStunMs||0)>0||host?.r504CourseHandoff)return;
  const direction=W.movementDirection?.(dx,dy,p.dir)||{x:dx,y:dy};dx=direction.x;dy=direction.y;if(!dx&&!dy)return;p.dir={x:dx,y:dy};const ox=p.x,oy=p.y;
  for(let n=0;n<(dash?2:1);n++){
    if(dx&&dy&&!diagonalClear(dx,dy,p)){if(n===0)S.sfx("wall");break}
    const warp=(!dy)?W.tunnelDestination(world,p.x,p.y,dx,dy):null;if(warp){if(!r417PlayerWalkable(world.map,warp.x,warp.y,host)){if(n===0)S.sfx("wall");break}p.x=warp.x;p.y=warp.y;p.rx=warp.x;p.ry=warp.y;S.sfx("warp");burst(p.x,p.y,P.cyan,18,1.2);movementTriggers(p,true);continue}
    const nx=p.x+dx,ny=p.y+dy;
    if(run?.tutorialSandbox&&world?.r413Training&&run.trainingChamber==="count-loadula"&&
       host.stalker?.awake&&host.stalker.x===nx&&host.stalker.y===ny)break;
    const npcTarget=r417NpcAt(host,nx,ny);
    if(npcTarget){r417BumpNpc(p,npcTarget,dash);break}
    const liveGenerator=W.generatorAt(host,nx,ny);
    if(liveGenerator){
      if(n===0)S.sfx("wall");
      const now=performance.now();
      if(!Number.isFinite(liveGenerator._playerBlockNotifiedAt)||now-liveGenerator._playerBlockNotifiedAt>=4500){
        liveGenerator._playerBlockNotifiedAt=now;
        showToast("GENERATOR BLOCKS THE WAY","A living monster generator is solid. Slash or shoot it to clear the tile.","red",4800)
      }
      break
    }
    if(weightBridgeBlocks(p,nx,ny)||!tryDoor(p,nx,ny)||!tryChest(p,nx,ny))break;
    if(host.r321Stone?.block?.x===nx&&host.r321Stone.block.y===ny){
      const result=dash?false:window.CCGLostSizzlerV142R115FloorTrials?.pushStone?.(world,host,p,dx,dy,localPlayers());
      if(!result){if(n===0)S.sfx("wall");break}
      S.sfx(result==="solved"?"door":"wall");
      if(result==="solved"){showToast("STONEWORK VAULT OPEN","The pressure plate releases the supply chest.","gold",6000);updateQuests()}
    }
    if(!r417PlayerWalkable(world.map,nx,ny,host)){if(n===0)S.sfx("wall");break}
    p.x=nx;p.y=ny;p.sanctuaryHealMs=0;p.sanctuaryHealPad=null;
    if(typeof r504QueueCourseHandoff==="function"&&r504QueueCourseHandoff(p,{x:nx-dx,y:ny-dy}))return;
    for(const i of host.items)if(i.active&&i.x===nx&&i.y===ny)requestCollect(i,p);
    const collision=host.enemies.find(e=>e.alive&&e.x===nx&&e.y===ny);if(collision){if(dash&&p.dashDamage>0)r302PlayerImpact(collision,p.dashDamage,"physical",p,{x:-dx,y:-dy});collideWithEnemy(p,collision,ox,oy);break}
    if(host.stalker?.awake&&host.stalker.x===nx&&host.stalker.y===ny)hurtPlayer(p,C.stalker.hitDamage,false,C.stalker.name);
    if((!world.r413Training||world.exitRoomId>=0)&&nx===world.exit.x&&ny===world.exit.y){
      if(host.exitOpen){floorComplete(p.name);return}
      const why=!host.objective?.complete?"The floor objective is still incomplete.":!host.exitSigilCollected?"The exit needs the EXIT SIGIL carried by the Sigil Warden.":"The exit mechanism has not released yet.";
      S.sfx("locked");showToast("FLOOR EXIT SEALED",why,"red",9000);
    }
    if(mode==="playing"&&!dash&&p.x===nx&&p.y===ny&&r492RecordPrismSurvey(p,host,run,world,Number(host.floorElapsed??run.elapsed??0),SYS,W)){
      r492QuestAfterCommit("prism survey",()=>floatText(p.x,p.y,"PRISM SURVEYED",P.cyan));
      r492RefreshCommittedQuest();
    }
    updateRoomMessage(p,false);reveal(p);movementTriggers(p,true);
    if(dash&&world?.r413Training&&run?.tutorialSandbox&&r504TrainingDashBoundary(run,world,host,p,nx,ny))break;
  }
  if(dash){S.sfx("dash");trailBetween(ox,oy,p.x,p.y,p===p2?P.green:P.cyan)}
}
function dashPlayer(p,d){if(!p||!d||mode!=="playing")return;if(p.mana<2){S.sfx("empty");showToast("NOT ENOUGH AMMO/ENERGY","Dash requires 2 reserve units.","red");return}p.mana-=2;movePlayer(p,d.x,d.y,true);sync()}
function spreadDirections(d){const dirs=[d];if(d.x&&d.y){dirs.push({x:d.x,y:0},{x:0,y:d.y})}else if(d.x)dirs.push({x:d.x,y:1},{x:d.x,y:-1});else dirs.push({x:1,y:d.y},{x:-1,y:d.y});return dirs}
function weaponDirections(p,d){const w=p.weapon||{};if(w.id==="shock")return[{x:1,y:0},{x:-1,y:0},{x:0,y:1},{x:0,y:-1},{x:1,y:1},{x:1,y:-1},{x:-1,y:1},{x:-1,y:-1}];if(w.id==="spread"||w.shots>=3)return spreadDirections(d);return[d]}
function breakableFurnitureAhead(p,d){
  if(!p||!host?.blockingDecor)return false;
  const dir=attackDirection(p,d),tx=Math.round(Number(p.x||0)+dir.x),ty=Math.round(Number(p.y||0)+dir.y);
  return (host.blockingDecor||[]).some(row=>row&&row.x===tx&&row.y===ty&&!row.structural&&Number(row.hp??2)>0)||Boolean(W.woodenObjectiveAt?.(host,tx,ty))
}
function canonicalMeleeAttackIfRequired(p,d){
  const melee=window.CCGLostSizzlerMeleeAmmoV125;
  if(!p||typeof melee?.meleeAttack!=="function")return null;
  const hasGun=Boolean(p.firearmUnlocked&&p.weapon),dir=attackDirection(p,d);
  // A breakable immediately in the facing/attack cell is a deliberate
  // close-range interaction: use the equipped blade without consuming ammo.
  // Enemies do not trigger this override, preserving firearm ownership in combat.
  if(breakableFurnitureAhead(p,dir))return Boolean(melee.meleeAttack(p,dir));
  // Otherwise a usable firearm continues to own FIRE. Melee remains the
  // no-gun / zero-ammo fallback so the historical firing-lockout fix is preserved.
  if(hasGun&&Number(p.mana||0)>0)return null;
  return Boolean(melee.meleeAttack(p,dir))
}
function firePlayer(p,d){
  if(!p){traceAuthoritativeFire("rejection",p,{reason:"no-player"});return false}
  if(mode!=="playing"){traceAuthoritativeFire("rejection",p,{reason:"mode",mode:String(mode||"")});return false}
  if((p.hitStunMs||0)>0){traceAuthoritativeFire("rejection",p,{reason:"hit-stun",hitStunMs:Number(p.hitStunMs||0)});return false}
  if(p.__ccgFireSpawnFault){traceAuthoritativeFire("rejection",p,{reason:"spawn-fault-latched"});return false}
  const isP2=p===p2,cd=isP2?fire2:fire1;
  if(cd>0){traceAuthoritativeFire("rejection",p,{reason:"cooldown",cooldown:Number(cd)});return false}
  const meleeResult=canonicalMeleeAttackIfRequired(p,d);
  if(meleeResult!==null){if(meleeResult)PGR.breakSmoke(p);return meleeResult}
  const w=p.weapon||baseWeapon();
  const active=bullets.filter(b=>b.owner===p.id&&b.ttl>0).length;
  const max=C.player.maxProjectiles+Math.max(0,(w.shots||1)-1);
  if(active>=max){traceAuthoritativeFire("rejection",p,{reason:"projectile-cap",active,max});S.sfx("empty");return false}
  const ammoCost=1;
  if(p.mana<ammoCost){
    S.sfx("empty");
    if(p.mana<=0&&!(p.emergencyRechargeMs>0)){
      p.emergencyRechargeMs=C.player.emergencyRechargeMs;
      showToast("EMERGENCY CAPACITOR CHARGING",`You are completely dry. Survive for ${Math.ceil(C.player.emergencyRechargeMs/1000)} seconds and the reserve capacitor will restore ${C.player.emergencyAmmo} emergency shots.`,"red",8500)
    }else showToast("LOW AMMO","Find a supply pack or switch tactics.","red");
    traceAuthoritativeFire("rejection",p,{reason:"ammo",ammo:Number(p.mana||0),ammoCost});
    return false
  }

  d=attackDirection(p,d);
  const dirs=weaponDirections(p,d).slice(0,Math.max(1,max-active));
  if(!dirs.length){traceAuthoritativeFire("rejection",p,{reason:"no-directions"});return false}

  const shotIds=[],beforeMana=Number(p.mana||0),beforeCount=bullets.filter(b=>b.owner===p.id&&b.ttl>0).length;
  try{
    for(const z of dirs){
      const b={id:`${p.id}-${Date.now()}-${Math.random()}`,owner:p.id,ownerName:p.name,x:p.x,y:p.y,dx:z.x,dy:z.y,ttl:w.ttl||18,power:(w.power||1)+(p.damageBonus||0)+PGR.tacticalShotBonus(p),pierce:w.pierce||0,element:w.element||"energy",style:w.id||"pulse"};
      shotIds.push(b.id);
      authoritativeLocalProjectileInsert(b,false);
    }
  }catch(error){
    for(let i=bullets.length-1;i>=0;i--)if(shotIds.includes(bullets[i]?.id))bullets.splice(i,1);
    p.__ccgFireSpawnFault=true;
    if(isP2)fire2=0;else fire1=0;
    traceAuthoritativeFire("projectile-exception",p,{message:String(error?.message||error||"unknown").slice(0,220)});
    return false
  }
  const afterCount=bullets.filter(b=>b.owner===p.id&&b.ttl>0).length;
  if(afterCount<=beforeCount){
    for(let i=bullets.length-1;i>=0;i--)if(shotIds.includes(bullets[i]?.id))bullets.splice(i,1);
    p.__ccgFireSpawnFault=true;
    if(isP2)fire2=0;else fire1=0;
    traceAuthoritativeFire("rejection",p,{reason:"projectile-insertion",beforeCount,afterCount});
    return false
  }
  traceAuthoritativeFire("projectiles-inserted",p,{beforeCount,afterCount,inserted:afterCount-beforeCount});

  p.dir=d;
  p.mana=beforeMana-ammoCost;PGR.breakSmoke(p);
  traceAuthoritativeFire("ammo-committed",p,{beforeMana,afterMana:Number(p.mana||0),ammoCost});
  p.ammoFlashMs=C.player.ammoFlashMs;
  p._fireAnimAt=performance.now();
  p._fireAnimMs=Math.max(120,Math.min(260,Number((p.rapidMs>0?88:C.player.fireDelay)*(w.delay||1))||180));
  run.alert=Math.min(100,run.alert+1.8);
  const delay=(p.rapidMs>0?88:C.player.fireDelay)*(w.delay||1);
  if(isP2)fire2=delay;else fire1=delay;

  S.sfx("fire");muzzle(p.x,p.y,d);sync();
  traceAuthoritativeFire("shot-complete",p,{ammo:Number(p.mana||0),shots:shotIds.length});
  return true
}
authoritativeCoreFirePlayer=firePlayer;
const authoritativeFireApi=Object.freeze({
  version:"V10.42-r62-core-owner",
  gameplayOwnership:true,
  attackNow:(direction=null)=>attackNowUnbuffered(p1,direction),
  fire:(player,direction)=>executeAuthoritativeFire(player,direction,"api"),
  queue:(player,direction)=>queueAttack(player,direction),
  clearTrace:()=>{authoritativeFireTrace.length=0},
  get trace(){return authoritativeFireTrace},
  recoverOrphanedGameplayMode:()=>false
});
window.CCGLostSizzlerV142R58AuthoritativeFireCore=authoritativeFireApi;
function spawnBullet(b,remoteShot){if(b){const bornAt=Number.isFinite(Number(b.__v142BornAt))?Number(b.__v142BornAt):performance.now();bullets.push({...b,__v142BornAt:bornAt,remote:!!remoteShot})}}
function spawnEnemyShot(b){if(!b)return;enemyBullets.push({...b,__v142BornAt:Number.isFinite(Number(b.__v142BornAt))?Number(b.__v142BornAt):performance.now(),ttl:Number(b.ttl||14)});const col=b.style==="fire"?P.orange:b.style==="root"?P.green:b.style==="shock"?P.cyan:P.red;for(let i=0;i<9;i++)particles.push({x:b.x*C.tile+C.tile/2,y:b.y*C.tile+C.tile/2,vx:(b.dx||0)*(1+Math.random()*2)+(Math.random()-.5)*1.4,vy:(b.dy||0)*(1+Math.random()*2)+(Math.random()-.5)*1.4,life:150+Math.random()*180,col,size:1.5+Math.random()*2.5,drag:.93,glow:8});if(localPlayers().some(p=>md(b,p)<9))S.sfx(b.style==="food"?"food":b.style==="fire"?"flame":"enemy")}
function damageGenerator(g,power,p){
  if(!g?.alive)return;g.hp-=power;g.hpBarMs=2800;S.sfx("generator");floatText(g.x,g.y,`-${power}`,P.orange);if(g.hp>0)return;
  g.alive=false;run.stats.generators++;stats.generators++;score+=700;let artefact=false;
  const dropCell=r423LocalLootCell(g);if(dropCell&&Math.random()<.42){const loot={kind:"artefact",rarity:"SIZZLER",name:"Generator Core Artefact",xp:190};host.items.push({id:`gen-artefact-${Date.now()}-${Math.random()}`,...dropCell,kind:"loot",loot,active:true,title:loot.name});artefact=true}
  showToast("GENERATOR DESTROYED",`Reinforcements from this machine have stopped. +700 score${artefact?". Its core dropped a rare artefact.":"."}`,"green",8500);SYS.updateObjective(host,run,Math.round(PGR.roomCompletion(explored.get(p.id)||new Set(),world)*100));host.revision++;
}
function hitStalker(b){
  const s=host.stalker;if(!s?.awake||s.stunMs>0)return false;if(Math.round(b.x)!==s.x||Math.round(b.y)!==s.y)return false;
  s.stunMs=Math.min(120,C.stalker.stunOnShotMs);
  // Keep each sealed Count hit blocked, but do not flood the UI/audio with
  // identical long-lived notices under rapid fire or after a saved clock reset.
  const now=performance.now(),last=Number(s._ccgSealedWardNoticeAt);
  if(!Number.isFinite(last)||now<last||now-last>=1600){
    s._ccgSealedWardNoticeAt=now;
    showToast(`${C.stalker.name.toUpperCase()} CANNOT BE KNOCKED BACK`,`Weapons cannot damage or move him. COLLECT BANISHMENT ESSENCE, DISTIL A FLASK AT AN ALCHEMIST, THEN PRESS B IN RANGE.`,"red",6500);
    S.sfx("stalker");
  }
  return true
}
function projectilePathClear(b,nx,ny){
  // Closed, locked and still-opening doors are solid to gunfire as well as movement.
  if(!W.walkable(world.map,nx,ny,host))return false;
  // Diagonal shots must not cut across the corner of a closed door or wall.
  if(b.dx&&b.dy){
    const sx=Math.sign(b.dx),sy=Math.sign(b.dy);
    if(!W.walkable(world.map,b.x+sx,b.y,host)||!W.walkable(world.map,b.x,b.y+sy,host))return false;
  }
  return true;
}
const FURNITURE_ITEM_CHANCE=.12;
const FURNITURE_ENEMY_CHANCE=.035;
const FURNITURE_ITEM_LIMIT=3;
function furnitureAmbushCell(blocker,attacker){
  if(!blocker)return null;
  const cells=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>({x:Number(blocker.x)+dx,y:Number(blocker.y)+dy}));
  // Use the canonical safe-cell owner: trap footprints, doors, live
  // generators, chests, drops, wardens and solid NPCs are not spawn space.
  const footprint=SYS.lootForbiddenCells(host),roomId=W.roomAt(world,blocker.x,blocker.y);
  const endpoints=[world.start,world.exit,host.rescue].filter(Boolean);
  const open=cells.filter(q=>r429LootCellValid(q.x,q.y,footprint)&&
    (roomId<0||W.roomAt(world,q.x,q.y)===roomId)&&
    !endpoints.some(e=>e.x===q.x&&e.y===q.y)&&
    !localPlayers().some(p=>p&&p.x===q.x&&p.y===q.y));
  if(!open.length)return null;
  if(attacker)open.sort((a,b)=>md(b,attacker)-md(a,attacker));
  return open[0];
}
function furnitureAmbush(blocker,attacker){
  if(run?.tutorialSandbox&&world?.r413Training)return false;
  if(!["barrel","bookcase"].includes(blocker?.type)||host.v131FurnitureEnemyReleased||Math.random()>=FURNITURE_ENEMY_CHANCE)return false;
  const spawn=furnitureAmbushCell(blocker,attacker);if(!spawn)return false;
  const kind=blocker.type==="bookcase"?"ambusher":"scout",floor=Math.max(1,Number(run?.floor||1)),hp=2+floor;
  const enemy={id:`furniture-ambush-${Date.now()}-${Math.random()}`,x:spawn.x,y:spawn.y,kind,hp,maxHp:hp,alive:true,aiState:"chase",facing:{x:Math.sign(Number(attacker?.x??spawn.x)-spawn.x)||1,y:Math.sign(Number(attacker?.y??spawn.y)-spawn.y)},lastSeen:attacker?{x:attacker.x,y:attacker.y}:null,memoryMs:6000,searchMs:0,moveCooldown:520,attackCooldown:850,chargeCooldown:999999,healCooldown:999999,flash:0,hpBarMs:0,furnitureEnemy:true};
  host.enemies.push(enemy);host.v131FurnitureEnemyReleased=true;
  const bounty=window.CCGLostSizzlerRareEvents?.state?.bounty;if(bounty&&!bounty.complete&&Number(bounty.target||0)<50){bounty.target++;bounty.type=`KILL ${bounty.target} ENEMIES`}
  const enemyName=kind==="ambusher"?"RASTER AMBUSHER":"ARCHIVE SCOUT";
  burst(spawn.x,spawn.y,P.red,14,1.25);ring(spawn.x,spawn.y,P.red,24);floatText(spawn.x,spawn.y,"AMBUSH!",P.red);
  showToast(`FURNITURE AMBUSH — ${enemyName}`,`A ${enemyName.toLowerCase()} was hiding behind the ${blocker.type} and has jumped into the room.`,"red",6200);return true;
}
function furnitureItem(blocker){
  host.v131FurnitureItems=Number(host.v131FurnitureItems||0);if(host.v131FurnitureItems>=FURNITURE_ITEM_LIMIT||Math.random()>=FURNITURE_ITEM_CHANCE)return false;
  const roll=Math.random(),kind=roll<.45?"credits":roll<.7?"health":roll<.99?"ammo":"potion",title={credits:"HIDDEN GOLD SCORE COIN",health:"HIDDEN HEALTH PACK",ammo:"HIDDEN AMMO PACK",potion:"HIDDEN RESTORATION POTION"}[kind];
  const dropCell=r423LocalLootCell(blocker);if(!dropCell)return false;
  host.items.push({id:`furniture-item-${Date.now()}-${Math.random()}`,...dropCell,kind,active:true,title,furnitureDrop:true});host.v131FurnitureItems++;
  floatText(blocker.x,blocker.y,"FOUND!",kind==="health"?P.green:kind==="ammo"?P.cyan:P.gold);return true;
}
function damageFurnitureAt(x,y,power=1,attacker=null){
  const blocker=(host.blockingDecor||[]).find(d=>d.x===Math.round(x)&&d.y===Math.round(y));
  if(!blocker){
    const target=W.woodenObjectiveAt?.(host,Math.round(x),Math.round(y)),owner=window.CCGLostSizzlerV142R8BreakableInteractionDirector;
    if(!target||typeof owner?.damageBreakable!=="function")return false;
    const result=owner.damageBreakable(target.room,target.prop.id,Math.max(1,Number(power)||1));
    if(!result?.changed)return false;
    // R293: deliver the R8 outcome via the existing collectible item owner.
    // Stable room/prop identity prevents duplicate drops; full inventories
    // and full resources remain governed by the ordinary pickup guards.
    if(result.destroyed&&result.reward){
      const reward=result.reward,tier=Math.max(1,Math.min(4,Math.floor(Number(reward.tier)||1)));
      const id="r293-wood-"+String(reward.roomKey)+"-"+String(reward.propId);
      const item={id,x:target.prop.x,y:target.prop.y,active:true,r293WoodReward:true};
      if(reward.kind==="equipment-cache"){
        Object.assign(item,{kind:"loot",title:"Recovered Armour",loot:{kind:"armour",name:"Recovered Armour",amount:Math.min(4,tier+1)}});
      }else if(reward.kind==="artefact-fragment"||reward.kind==="dossier-fragment"){
        const name=reward.kind==="dossier-fragment"?"Recovered Dossier Artefact":"Recovered CCG Artefact";
        Object.assign(item,{kind:"loot",title:name,loot:{kind:"artefact",name,rarity:tier>=3?"SIZZLER":"BUDGET"}});
      }else if(reward.kind==="field-supplies"){
        Object.assign(item,tier>=3?{kind:"potion",title:"Hidden Restoration Potion"}:{kind:"ammo",title:"Hidden Ammo Pack"});
      }else{
        Object.assign(item,{kind:"credits",title:"Hidden Gold Score Coin"});
      }
      host.items=host.items||[];
      if(!host.items.some(row=>row.id===id)&&!(host.r434PendingLoot||[]).some(row=>row.item?.id===id)){
        const collector=attacker?.health>0?attacker:localPlayers().find(p=>p.health>0);
        r434PlaceGuaranteedLoot(target.prop,collector,item);
      }
    }
    const ceramic=/(?:^|[-_])(?:pot|urn|vase)$/.test(String(target.prop.kind||""));
    S.sfx(result.destroyed?(ceramic?"potbreak":"woodbreak"):"woodhit");
    if(ceramic)onFX({type:result.destroyed?"furniture":"furniture-hit",x:target.prop.x,y:target.prop.y,color:"#b47c58",material:"ceramic"});
    host.revision=(host.revision||0)+1;return true;
  }
  if(blocker.structural){S.sfx("wall");floatText(blocker.x,blocker.y,"SOLID",P.grey);return true}
  blocker.hp=Math.max(0,Number(blocker.hp??2)-Math.max(1,Number(power)||1));const decor=(world.decor||[]).find(d=>d.id===blocker.id);if(decor)decor.hp=blocker.hp;
  if(blocker.hp>0){S.sfx("woodhit");const material=blocker.type==="crate"?"crate":blocker.type==="barrel"?"barrel":blocker.type==="pot"?"ceramic":null;if(material)onFX({type:"furniture-hit",x:blocker.x,y:blocker.y,color:material==="ceramic"?"#b47c58":"#c49355",material});else burst(blocker.x,blocker.y,"#c49355",10,1);floatText(blocker.x,blocker.y,"CRACK!",P.gold);host.revision++;return true}
  host.blockingDecor=host.blockingDecor.filter(d=>d!==blocker);if(decor)decor.destroyed=true;const ceramic=blocker.type==="pot";S.sfx(ceramic?"potbreak":"woodbreak");shake=Math.max(shake,ceramic?3:5);const fx={type:"furniture",x:blocker.x,y:blocker.y,color:ceramic?"#b47c58":"#c89052",...(ceramic?{material:"ceramic"}:blocker.type==="crate"?{material:"crate"}:blocker.type==="barrel"?{material:"barrel"}:{})};onFX(fx);if(!blocker.v286SceneryOnly&&!furnitureAmbush(blocker,attacker))furnitureItem(blocker);host.revision++;return true
}
function projectileImpactFxAllowed(){return particles.length<620&&rings.length<96&&floaters.length<72}
function activeMeleeDeflection(p,now=performance.now()){
  if(!p||!p._meleeSwingAt||!p._meleeSwingMs)return false;
  const elapsed=Number(now)-Number(p._meleeSwingAt),duration=Math.max(0,Number(p._meleeSwingMs)||0);
  return elapsed>=0&&elapsed<=duration
}
function deflectEnemyProjectile(p,b,nx,ny,now=performance.now()){
  if(!activeMeleeDeflection(p,now))return false;
  const dir=p._meleeSwingDir||p.dir||{x:0,y:0},px=Math.round(Number(p.x)||0),py=Math.round(Number(p.y)||0),bx=Math.round(Number(nx)),by=Math.round(Number(ny)),dx=bx-px,dy=by-py,faceX=Math.sign(Number(dir.x)||0),faceY=Math.sign(Number(dir.y)||0),atPlayer=dx===0&&dy===0,adjacent=Math.max(Math.abs(dx),Math.abs(dy))===1,inForwardArc=adjacent&&(dx*faceX+dy*faceY)>0;
  if(!(atPlayer||inForwardArc))return false;
  b.ttl=0;
  const col=b.style==="fire"?P.orange:b.style==="root"?P.green:b.style==="shock"?P.cyan:P.gold;
  try{S.sfx("deflect")}catch(_){}
  if(projectileImpactFxAllowed()){burst(bx,by,col,18,1.25);ring(bx,by,P.cyan,26)}
  try{floatText(px,py,"DEFLECT!",P.cyan,{life:520})}catch(_){}
  shake=Math.max(shake,2.2);
  return true
}
function stepProjectiles(){
  const projectileNow=performance.now(),MAX_PROJECTILE_WALL_MS=2600;
  for(const b of bullets){if(Number.isFinite(Number(b?.__v142BornAt))&&projectileNow-Number(b.__v142BornAt)>MAX_PROJECTILE_WALL_MS)b.ttl=0;
    if(b.ttl<=0)continue;const nx=b.x+b.dx,ny=b.y+b.dy;if(damageFurnitureAt(nx,ny,b.power)){b.ttl=0;continue}if(!projectilePathClear(b,nx,ny)){b.ttl=0;burst(b.x,b.y,b.element==="shock"?P.cyan:b.element==="fire"?P.orange:P.gold,14,1);ring(b.x,b.y,b.element==="shock"?P.cyan:P.orange,20);S.sfx("wall");continue}b.x=nx;b.y=ny;b.ttl--;const trailCol=b.element==="fire"?P.orange:b.element==="shock"?P.cyan:b.element==="physical"?P.white:P.gold;for(let n=0;n<3;n++)particles.push({x:(nx-b.dx*(.15+n*.18))*C.tile+C.tile/2+(Math.random()-.5)*4,y:(ny-b.dy*(.15+n*.18))*C.tile+C.tile/2+(Math.random()-.5)*4,vx:-b.dx*(.4+Math.random()*.8)+(Math.random()-.5)*.5,vy:-b.dy*(.4+Math.random()*.8)+(Math.random()-.5)*.5,life:130+n*45,col:trailCol,size:1.4+n*.7,drag:.91,glow:7});
    const sw=(host.switches||[]).find(s=>s.active&&s.x===Math.round(nx)&&s.y===Math.round(ny));if(sw){activateSwitch(sw,findLocal(b.owner)||p1,true);b.ttl=0;continue}
    if(hitStalker(b)){b.ttl=0;continue}
    const g=(host.generators||[]).find(g=>g.alive&&g.x===Math.round(nx)&&g.y===Math.round(ny));if(g){damageGenerator(g,b.power,findLocal(b.owner)||p1);if(b.pierce>0)b.pierce--;else b.ttl=0;continue}
    // Projectile collision is authoritative and never checks visibleTo: blind fire can hit an enemy in darkness.
    const e=host.enemies.find(e=>e.alive&&e.x===Math.round(nx)&&e.y===Math.round(ny));if(e){const impactCol=e.deathStalker&&e.voidStalker?P.purple:b.element==="shock"?P.cyan:b.element==="fire"?P.orange:P.gold;if(projectileImpactFxAllowed()){burst(e.x,e.y,impactCol,20,1.35);ring(e.x,e.y,impactCol,28)}const owner=findLocal(b.owner)||p1;if(owner)r302PlayerImpact(e,b.power,b.element,owner,{x:-b.dx,y:-b.dy,weapon:"gun"});if(b.pierce>0)b.pierce--;else b.ttl=0;continue}
    for(const lp of localPlayers())if(lp.id!==b.owner&&Math.round(nx)===lp.x&&Math.round(ny)===lp.y){b.ttl=0;hurtPlayer(lp,1,true,b.ownerName||"your co-op partner",b.owner);break}
  }
  for(const b of enemyBullets){if(Number.isFinite(Number(b?.__v142BornAt))&&projectileNow-Number(b.__v142BornAt)>MAX_PROJECTILE_WALL_MS)b.ttl=0;if(b.ttl<=0)continue;const nx=b.x+b.dx,ny=b.y+b.dy;if(!projectilePathClear(b,nx,ny)){b.ttl=0;continue}b.x=nx;b.y=ny;b.ttl--;if(b.style==="fire")burst(nx,ny,Math.random()<.5?P.orange:P.gold,3,.6);let deflected=false;for(const lp of localPlayers()){if(deflectEnemyProjectile(lp,b,nx,ny,projectileNow)){deflected=true;break}if(Math.round(nx)===lp.x&&Math.round(ny)===lp.y){b.ttl=0;hurtPlayer(lp,Number(b.power||1),false,b.source||"enemy");const push=W.movementDirection?.(b.dx,b.dy,lp.dir)||{x:b.dx,y:b.dy},px=lp.x+push.x,py=lp.y+push.y;if(r417PlayerWalkable(world.map,px,py,host)){lp.x=px;lp.y=py}break}}if(deflected)continue}
  for(let i=bullets.length-1;i>=0;i--)if(bullets[i].ttl<=0)bullets.splice(i,1);for(let i=enemyBullets.length-1;i>=0;i--)if(enemyBullets[i].ttl<=0)enemyBullets.splice(i,1)
}
function releaseSealedDeathRoom(roomId){
  if(roomId==null||!host||roomId===host.sigilRoomId)return false;
  const doors=(host.doors||[]).filter(d=>d?.type==="room"&&d.roomId===roomId);
  if(!doors.some(d=>d.locked))return false;
  for(const d of doors){d.locked=false;d.open=true;d.opening=false;d.openingStart=0;d.openAt=0;d.openSoundDone=true}
  S.sfx("dooropen");
  showToast("CHALLENGE DOORS REOPENED","The room you died in has been unlocked so you can return to your death box and finish the challenge.","gold",9000);
  return true
}
let authoritativeTrapDamageDepth=0;
let pendingDeathConfirmation=null;
function finishPendingDeathRespawn(detail={}){
  const pending=pendingDeathConfirmation;
  if(!pending||mode!=="respawning")return false;
  const requested=String(detail?.playerId||"");
  if(requested&&requested!==pending.playerId)return false;
  pendingDeathConfirmation=null;
  const p=pending.player;
  if(!p)return false;
  mode="playing";p.hitStunMs=0;p.controlLocked=false;p.controlsLocked=false;input.clear();
  if(run?.tutorialSandbox&&host?.trainingFixture?.id==="recovery-basics")noteTrainingRecoveryConfirmation(run,host,p);
  try{focusGameplayKeyboard()}catch(_){}
  try{sync()}catch(_){}
  if(S.isEnabled())S.sfx("respawn");
  showToast(pending.toastTitle,pending.toastText,"red",pending.toastDuration);
  if(pending.offerFloorSave)setTimeout(()=>{if(mode==="playing")offerFloorSave(true)},1500);
  try{dispatchEvent(new CustomEvent("ccg:respawn-confirmed",{detail:{playerId:pending.playerId,floor:Number(run?.floor||1)}}))}catch(_){}
  return true
}
addEventListener("ccg:death-confirmed",event=>finishPendingDeathRespawn(event?.detail||{}));
function hurtPlayer(p,n,friendly=false,source="enemy"){
  if(p&&world?.r491BriefingRoomId!=null&&r491InBriefing(p)&&Number(p.health)>0)return false;
  if(p&&world&&SYS.inSanctuary(world,p.x,p.y)&&Number(p.health)>0)return false;
  if(p){const inv=Number(p.invuln);if(!Number.isFinite(inv)||inv<0||(mode==="playing"&&inv>5000))p.invuln=0}
  const damageSource=String(source||"enemy"),trapDamage=/trap/i.test(damageSource),environmentDamage=trapDamage||/anti[- ]loitering blast/i.test(damageSource);
  if(trapDamage&&authoritativeTrapDamageDepth===0){
    if(!p||mode!=="playing")return false;
    const now=performance.now();
    const trap=(host?.traps||[]).find(t=>t?.active&&Number(t.x)===Number(p.x)&&Number(t.y)===Number(p.y)&&SYS.trapActive(t,now));
    if(!trap)return false;
    return applyActiveTrapContact(p,trap,now)
  }
  if(!p||mode!=="playing"||(!environmentDamage&&p.invuln>0))return false;
  if(p.health>0&&PGR.absorbGuardianCharm(p,n,friendly,damageSource,environmentDamage)){
    S.sfx("armour");floatText(p.x,p.y,"CHARM BROKEN",P.gold);showToast("GUARDIAN’S CHARM BROKEN","The charm absorbed the hostile hit.","gold",4500);sync();return false;
  }
  const damageAt=performance.now();p.__ccgLastHurtAt=damageAt;p.__ccgLastDamageAt=damageAt;p.__ccgLastDamageSource=damageSource;try{dispatchEvent(new CustomEvent("ccg:player-damage",{detail:{playerId:String(p.id||p.name||"P1"),source:damageSource,x:Number(p.x),y:Number(p.y),at:damageAt}}))}catch(_){}p.hitStunMs=Math.max(p.hitStunMs||0,C.player.hitStunMs||180);let left=n;if(!trapDamage&&p.armor>0){const a=Math.min(p.armor,left);p.armor-=a;left-=a;if(a){S.sfx("armour");floatText(p.x,p.y,"ARMOUR",P.cyan)}}if(left<=0){p.invuln=350;sync();return}
  p.health-=left;p.hpBarMs=3000;run.stats.damageTaken+=left;if(friendly)run.stats.friendlyFire+=left;const damageGraceMs=Math.max(500,Number(PGR.difficulty(run)?.damageGraceMs||800));p.invuln=damageGraceMs;shake=10;damageFlash=.5;S.sfx("hurt");burst(p.x,p.y,P.red,16,1.4);ring(p.x,p.y,P.red,30);
  if(friendly){showToast("FRIENDLY FIRE",`${source} just shot a team-mate. The monsters are delighted.`,"red");say("<strong>FRIENDLY FIRE.</strong> Try pointing the dangerous end elsewhere.","red")}
  if(p.health<=0){
    p.r314GuardianCharm=false;p.r315SmokeMs=0;p.r315ElixirMs=0;p.r316CompassMs=0;
    if(/death stalker/i.test(String(source))){for(const stalker of host.enemies||[])if(stalker.alive&&stalker.deathStalker){stalker.x=Number(stalker.x0??stalker.x);stalker.y=Number(stalker.y0??stalker.y);stalker.aiState="idle";stalker.hunting=false;stalker.lastSeen=null;stalker.memoryMs=0;stalker.searchMs=0;stalker.moveCooldown=3200;stalker.attackCooldown=3200}}
    if(new RegExp(C.stalker.name,"i").test(String(source))&&host.stalker){host.stalker.x=Number(host.stalker.x0??host.stalker.x);host.stalker.y=Number(host.stalker.y0??host.stalker.y);host.stalker.moveCooldown=3200;host.stalker.near=false}
    S.sfx("playerDeath");if(run.daily){run.dailyFailed=true;p.health=0;showToast("WEEKLY VAULT — RUN OVER","Death is final in the Weekly High-Score Vault. Your score is being recorded; try again after the next weekly reset.","red",9000);endRun("Weekly High-Score Vault ended on death");return}
    const deathX=p.x,deathY=p.y,inSigil=W.roomAt(world,deathX,deathY)===host.sigilRoomId;let cacheX=deathX,cacheY=deathY;
    if(inSigil){
      host.sigilLockdown=false;const gates=(host.doors||[]).filter(gate=>gate.sigilGate);for(const gate of gates){gate.locked=false;gate.open=true;gate.opening=false;gate.openAt=0;gate.openingStart=0}
      const candidates=[];for(const gate of gates)for(let radius=1;radius<=6;radius++)for(let dy=-radius;dy<=radius;dy++)for(let dx=-radius;dx<=radius;dx++){if(Math.abs(dx)+Math.abs(dy)!==radius)continue;const x=gate.x+dx,y=gate.y+dy;if(world.map[y]?.[x]!==0||W.roomAt(world,x,y)===host.sigilRoomId||(host.blockingDecor||[]).some(d=>d.x===x&&d.y===y))continue;candidates.push({x,y,d:radius})}candidates.sort((a,b)=>a.d-b.d);if(candidates[0]){cacheX=candidates[0].x;cacheY=candidates[0].y}
      const room=world.rooms[host.sigilRoomId],resetCells=[];if(room)for(let y=room.y+2;y<room.y+room.h-1;y++)for(let x=room.x+2;x<room.x+room.w-1;x++)if(world.map[y]?.[x]===0&&!host.blockingDecor?.some(d=>d.x===x&&d.y===y))resetCells.push({x,y});let resetIndex=0;for(const defender of SYS.sigilDefendersAlive(host)){defender.aiState="idle";defender.lastSeen=null;defender.memoryMs=0;defender.searchMs=0;defender.targetId=null;defender.attackCooldown=1400;defender.moveCooldown=1400;defender.hp=defender.maxHp;if(defender.maxArmor!=null)defender.armor=defender.maxArmor;const q=resetCells[(resetIndex*5+2)%Math.max(1,resetCells.length)];if(q){defender.x=q.x;defender.y=q.y}resetIndex++}
      S.sfx("dooropen");showToast("SIGIL LOCKDOWN RESET","The reinforced gate reopened. Your death cache has been moved outside and surviving defenders have reset for another attempt.","gold",10000)
    }
    const priorCacheLost=(host.deathCaches||[]).some(c=>c?.active);if(priorCacheLost)host.deathCaches=[];const cache=PGR.createDeathCache(p,run,cacheX,cacheY),penalty=PGR.applyDeathPenalty(p,score,run);score=penalty.score;cache.score=penalty.scoreLost||0;cache.xp=penalty.xpLost||0;cache.progressionRecovery=penalty.progressionRecovery?JSON.parse(JSON.stringify(penalty.progressionRecovery)):null;cache.active=cache.active||cache.score>0||cache.xp>0||Boolean(cache.progressionRecovery);run.stats.deaths=(run.stats.deaths||0)+1;run.consecutiveDeaths=(run.consecutiveDeaths||0)+1;
    if(penalty.gameOver){p.health=0;run.xpGameOver=true;host.deathCaches=[];if(!run.tutorialSandbox)PGR.clearCheckpoint();showToast("XP RESERVE EXHAUSTED — GAME OVER","This is the second death that left your XP reserve at zero. Your final XP warning was already used, so the run is over.","red",12000);endRun("Game over: XP reached zero for the second time after the final warning");return}
    releaseSealedDeathRoom(W.roomAt(world,deathX,deathY));
    const bridgeRepaired=restoreWeightBridgeAfterRespawn();
    if(cache.active){host.deathCaches=host.deathCaches||[];host.deathCaches.push(cache)}
    if(run?.tutorialSandbox&&host?.trainingFixture?.id==="recovery-basics")noteTrainingRecoveryDeath(run,host,p,cache,damageSource);
    const scoutWaiting=r348LeaveScoutAtDeathCache(host,cache);
    const playerId=String(p.id||p.name||"P1");
    mode="respawning";if(window.CCGDungeonControllerHost?.ownsGameplayContext())window.CCGDungeonControllerHost.reset();p.health=p.maxHealth;p.hpBarMs=3200;p.mana=Math.max(35,Math.floor(p.maxMana*.6));p.ammoFlashMs=C.player.ammoFlashMs;p.hitStunMs=0;p.controlLocked=false;p.controlsLocked=false;p.invuln=Math.max(2200,Number(p.invuln)||0);p.controlLocked=true;p.controlsLocked=true;if(p===p1){fire1=0;fireBuffer1=0;input.delete("Space");input.delete("KeyF");input.delete("Numpad0")}else if(p===p2){fire2=0;fireBuffer2=0;input.delete("Enter")}p.x=world.start.x;p.y=world.start.y;p.rx=p.x;p.ry=p.y;
    const explore=Math.round(PGR.roomCompletion(explored.get(p.id)||new Set(),world)*100),objective=SYS.objectiveText(host,run,explore),cacheText=cache.active?` Your death box holds ${Number(cache.score||0).toLocaleString()} score, ${Number(cache.xp||0).toLocaleString()} XP and dropped loot. Recover it before another death or the whole cache is destroyed.`:" You had nothing to cache.",xpText=penalty.xpLost?` ${penalty.xpLost} XP moved to the death box.${penalty.levelLost?` Level ${penalty.levelBefore} fell to ${penalty.levelAfter}; ${penalty.lostSkill||"the latest upgrade"} is held by that death cache and returns with its XP if recovered in time.`:" Your current level was retained."}`:" No XP was available to lose.",priorText=priorCacheLost?" YOUR PREVIOUS DEATH CACHE WAS DESTROYED — any unrecovered loot, XP and stripped progression in it are permanently lost.":"",zeroText=penalty.zeroWarning?" FINAL XP WARNING: your XP reserve has reached zero once. Recover this death cache or earn more XP. If a later death leaves XP at zero again, the run ends.":"";
    pendingDeathConfirmation={player:p,playerId,toastTitle:penalty.zeroWarning?`${p.name.toUpperCase()} RESPAWNS — FINAL XP WARNING`:`${p.name.toUpperCase()} RESPAWNS — SCORE HALVED`,toastText:`OBJECTIVE: ${objective}.${xpText}${cacheText}${scoutWaiting?(cache.active?" The scout is waiting at your death box. Return and escort them to sanctuary.":" The scout is waiting where you died. Return and escort them to sanctuary."):""}${priorText}${zeroText}${bridgeRepaired?" The Trickster Bridge has rebuilt after your death; your cache and the Dungeon Thief remain accessible.":""}`,toastDuration:penalty.zeroWarning?13000:10000,offerFloorSave:run.consecutiveDeaths>=5};
    host.revision++;
    try{dispatchEvent(new CustomEvent("ccg:player-death",{detail:{playerId,playerName:String(p.name||"Player"),source:String(source||"enemy"),floor:Number(run.floor||1),deathX:Number(deathX),deathY:Number(deathY),cacheActive:Boolean(cache.active),scoreLost:Number(penalty.scoreLost||0),xpLost:Number(penalty.xpLost||0),levelLost:Boolean(penalty.levelLost),recoverableProgression:Boolean(penalty.progressionRecovery),priorCacheLost:Boolean(priorCacheLost),zeroWarning:Boolean(penalty.zeroWarning),requiresConfirmation:true}}))}catch(_){}
  }sync()
}
const canonicalPlayerDamage=hurtPlayer;
function authoritativeDamagePlayer(p,n,friendly=false,source="enemy"){
  authoritativeTrapDamageDepth++;
  try{return canonicalPlayerDamage(p,n,friendly,source)}
  finally{authoritativeTrapDamageDepth=Math.max(0,authoritativeTrapDamageDepth-1)}
}
const runtimeDeathRecovery=new WeakSet();
function enforceCanonicalDeathState(p){
  if(!p||mode!=="playing"||Number(p.health)>0||runtimeDeathRecovery.has(p))return false;
  runtimeDeathRecovery.add(p);
  const armourBefore=Math.max(0,Number(p.armor||0)),invulnBefore=Math.max(0,Number(p.invuln||0)),deathsBefore=Number(run?.stats?.deaths||0);
  try{
    // Health at/below zero while still in live play means some legacy/optional
    // path mutated state without completing the canonical death transition.
    // Re-enter the canonical owner once, bypassing armour/invulnerability only
    // for this recovery hit; restore armour because the missing transition
    // should not create an extra armour penalty.
    p.armor=0;p.invuln=0;
    authoritativeDamagePlayer(p,1,false,"runtime integrity death recovery");
    const processed=mode!=="playing"||Number(run?.stats?.deaths||0)>deathsBefore||Number(p.health)>0;
    p.armor=armourBefore;
    if(!processed){p.health=0;p.invuln=invulnBefore}
    return processed
  }finally{runtimeDeathRecovery.delete(p)}
}
function updateCamping(p,dt){if(window.CCGLostSizzlerOnboardingV120?.state?.active||SYS.inSanctuary(world,p.x,p.y)){resetCamp(p,true);return}if(run?.tutorialSandbox){resetCamp(p,true);return}let c=campStates.get(p.id);if(!c){resetCamp(p);c=campStates.get(p.id)}const moved=p.x!==c.lastX||p.y!==c.lastY;if(c.active){if(Math.hypot(p.x-c.originX,p.y-c.originY)>=C.camping.resetDistance){resetCamp(p,true);return}c.lastX=p.x;c.lastY=p.y}else if(moved){resetCamp(p,true);return}c.elapsed+=dt;if(c.elapsed<C.camping.graceMs)return;if(!c.active){c.active=true;c.originX=p.x;c.originY=p.y;c.nextBlast=150;c.blastCount=0;S.sfx("campwarn");run.alert=Math.min(100,run.alert+14);showToast("60 SECONDS IDLE — LEAVE THE ZONE","Every second blast targets you for 1 HP. Move six tiles away to stop the barrage.","red",7500)}c.nextBlast-=dt;if(c.nextBlast<=0){c.blastCount++;let q;if(c.blastCount%C.camping.directBlastEvery===0)q={x:p.x,y:p.y,direct:true};else{const a=[];for(let dy=-C.camping.zoneRadius;dy<=C.camping.zoneRadius;dy++)for(let dx=-C.camping.zoneRadius;dx<=C.camping.zoneRadius;dx++){const x=c.originX+dx,y=c.originY+dy;if(W.walkable(world.map,x,y,host)&&Math.hypot(dx,dy)<=C.camping.zoneRadius+.2)a.push({x,y})}q=a[Math.floor(Math.random()*a.length)]||{x:c.originX,y:c.originY}}hazards.push({x:q.x,y:q.y,life:C.camping.warningMs,maxLife:C.camping.warningMs,direct:!!q.direct,campOwner:p.id,originX:c.originX,originY:c.originY});c.nextBlast=C.camping.blastIntervalMs}}
function updateHazards(dt){for(let i=hazards.length-1;i>=0;i--){const h=hazards[i];h.life-=dt;if(h.life>0)continue;hazards.splice(i,1);const owner=localPlayers().find(p=>p.id===h.campOwner);if(SYS.inSanctuary(world,h.x,h.y)||owner&&SYS.inSanctuary(world,owner.x,owner.y))continue;S.sfx("explosion");shake=Math.max(shake,h.direct?13:9);burst(h.x,h.y,P.orange,h.direct?16:12,h.direct?1.75:1.5);ring(h.x,h.y,P.red,h.direct?48:38);if(h.direct){const target=localPlayers().find(p=>p.id===h.campOwner);if(target&&Math.hypot(target.x-h.originX,target.y-h.originY)<C.camping.resetDistance)hurtPlayer(target,1,false,"anti-loitering blast")}}}
function roomMoodFor(roomId){
  const room=world.rooms[roomId];if(!room)return "normal";
  if(room.sanctuary)return "sanctuary";
  if(room.dangerous)return "danger";
  return {C64_ARCHIVE:"archive","1541_WORKSHOP":"workshop",BUDGET_BIN:"budget",DEMO_LOUNGE:"demo",ARMOURY:"armoury",CPU_KITCHEN:"kitchen",SID_REACTOR:"reactor",WARP_GALLERY:"warp",ZZAP_LIBRARY:"library",TAPE_STORE:"tape",CARTRIDGE_BAY:"cartridge",CRACKED_INTRO:"cracked",PIXEL_FOUNDRY:"foundry",MODEM_EXCHANGE:"modem",HIGH_SCORE_CRYPT:"crypt",CRT_MAZE:"crt",IRON_KEEP:"armoury",MOSS_CRYPT:"crypt",EMBER_DUNGEON:"danger",SPIDER_NEST:"danger",TREASURE_VAULT:"vault"}[room.theme]||"normal";
}
function updateRoomMessage(p,force){
  const r=W.roomAt(world,p.x,p.y);if(!force&&r===p.lastRoom)return;p.lastRoom=r;
  const th=W.themeAt(world,p.x,p.y),room=world.rooms[r];
  UI.surroundings.innerHTML=`<strong>${th.name}</strong> — ${th.message}${room?.sanctuary?" <b>PERMANENTLY LIT SANCTUARY.</b>":room?.sigilRoom?" <b>SIGIL WARDEN TERRITORY.</b>":room?.dangerous?" <b>DANGER ROOM.</b>":""}`;
  if(p===p1)S.setRoomMood(roomMoodFor(r));
  if(force)return;
  if(room?.fireplace)S.sfx("fireplace");
  if(room?.sanctuary)showToast(`SANCTUARY — ${th.name}`,"No monster can enter this safe room. Stand on the green regeneration square to recover 1 HP every 3 seconds.","green",9000);
  else if(room?.sigilRoom)showToast("SIGIL CHAMBER",host.sigilLockdown?"LOCKDOWN ACTIVE. Defeat every Sigil defender before the Exit Sigil can appear.":"The reinforced route is open. Crossing the threshold will seal the chamber and alert every defender.","red",9500);
  else if(room?.spiderNest&&host?.spiderNest){host.spiderNest.revealed=true;showToast("DUSTWEB NEST",`${host.enemies.filter(e=>e.alive&&e.spiderNestId===host.spiderNest.id).length} fragile spiders are moving through the webs. Each has 1 HP, but the room is packed with them.`,"red",9000)}
  else if(room?.sequenceTorchRoom&&!host.sequenceTorchPuzzle?.solved){showToast("TORCH SEQUENCE PUZZLE","Walk across the four N/E/S/W torch tiles in the correct order. Only your footsteps count — bullets and enemies cannot activate a torch. The faded blood clue from Floor 2 contains the sequence. A wrong step resets the flames; at most one punishment guardian can be active at a time.","gold",12000)}
  else if(room?.weightBridgeRoom&&host.weightBridge&&!host.weightBridge.crossed){host.weightBridge.discovered=true;updateQuests();showToast("ROTTEN BRIDGE — SOMETHING VALUABLE IS OVER THERE","A rare Trickster Cache is visible on the far side. The bridge will not carry inventory weight: use TAB to DROP your carried items on this side, cross empty-handed, then expect the dungeon to play dirty. A wall switch is mounted beyond the bridge; if the crossing fails, SHOOT that switch to deploy a replacement.","gold",12500)}
  else if(room?.skeletonHorde){host.skeletonHorde.revealed=true;showToast("THE BONE HORDE RISES",`${host.enemies.filter(e=>e.alive&&e.skeletonHordeId===host.skeletonHorde.id).length} low-HP skeletons have animated in this floor's single horde room.`,"red",9000)}
  else if(room?.dedicatedHazard){const hazard=(host.hazardRooms||[]).find(h=>h.roomId===r);showToast(hazard?.title||"HAZARD CHAMBER",({crusher:"Paired overhead presses lower together. Step off the marked plates before they fall.",gasVent:"Gas erupts at each nozzle then spreads to its four adjacent marked tiles. Use the clear stone paths.",arcRune:"Current travels along short rune conduits, reversing on each bank's next cycle. Follow the amber arrows.",counterweight:"Stepping onto a bronze plate arms its two linked hammers. Amber is your warning; the plate itself is safe.",runeMine:"Entering an engraved rune square arms a one-use mine. Leave the four marked tiles before the countdown finishes.",siphonGrate:"Charged violet grates steal up to 3 ammunition, never health. They leave at least 4 shots if you have them.",echoSeal:"Echo seals strike twice. The quiet interval is brief; a second amber countdown warns of the returning strike.",flameJet:"Flame travels from the nozzle and holds the entire marked conduit hot. Wait for it to extinguish, then cross.",aegisLattice:"Shield-draining emitters fire in turn; their order reverses on each bank’s next turn. Each bank drains up to two armour protection points once per charge, leaving at least one if you have it. Worn gear is unaffected.",gravewheel:"One green-marked quadrant is safe. It rotates with each amber warning; the other three plates strike. Follow the green opening or move onto clear stone outside the wheel.",ironMaw:"Step on any of the three plates and the outer jaws snap first. The centre bites next. Move sideways onto clear stone when you see amber.",alarmConduit:"Three linked brass resonators ring in sequence. An active contact raises dungeon alert by up to 12 once per bank charge, shared by all players. No health or supplies are lost. Wait for the amber warning to clear or take the safe path.",gloomPrism:"Paired prisms draw up to eight seconds from a lit torch once per charge. They leave at least five seconds of light, never consume spare torches or hurt you. Avoid the violet flash."})[hazard?.type]||"Amber floor signals warn which lane is about to activate; red means move now. Each hit costs 1 HP.","red",9500);try{window.CCGLostSizzlerVoice?.say?.("trapsNearby")}catch(_){}if(p===p1){const activeRun=run,hazardRoom=r;setTimeout(()=>{try{if(run===activeRun&&mode==="playing"&&W.roomAt(world,p1.x,p1.y)===hazardRoom)window.CCGLostSizzlerVoice?.say?.("watchStep",{cooldown:0})}catch(_){}},2400)}}
  else if(room?.dangerous)showToast(`DANGER — ${th.name}`,"This room contains an active hazard, challenge or major threat. Watch the floor before charging in.","red",8500);
  try{window.CCGLostSizzlerStage8NpcDialogue?.onRoomEntered?.(p,r,room,{force:false})}catch(_){}
}

// R298: a fast bolt can cross a stationary player's tile between simulation samples.
// Only sweep a short, continuous interval at the same tile and on the same floor.
const r298HazardSamples=new WeakMap();
function r298SweptArrowCycle(hazard,x,y,previous,elapsed){
  if(!hazard?.r298ArrowMechanism||hazard.type!=="arrows"||hazard.r341Disabled||!Number.isFinite(previous)||!Number.isFinite(elapsed)||elapsed<=previous||elapsed-previous>250)return null;
  const cell=(hazard.cells||[]).find(q=>q.x===x&&q.y===y);if(!cell)return null;
  const period=Number(hazard.period||2050),warning=Number(hazard.warningMs||780),flight=Number(hazard.activeMs||560),phase=Number(hazard.phase||0);
  const length=cell.laneEnd-cell.laneStart+1,offset=cell.direction>0?cell.x-cell.laneStart:cell.laneEnd-cell.x;
  if(!(period>0&&flight>0&&length>0&&offset>=0&&offset<length))return null;
  const from=Math.max(0,previous+phase),to=Math.max(0,elapsed+phase),order=[0,2,1,3];
  for(let cycle=Math.floor(from/period);cycle<=Math.floor(to/period);cycle++){
    if(order[cycle%4]!==cell.group)continue;
    const start=cycle*period+warning+flight*offset/length,end=start+flight/length;
    if(start<=to&&end>from)return cycle;
  }
  return null;
}
function updateDedicatedHazards(dt){
  const players=localPlayers(),elapsedNow=Number(host.floorElapsed??run.elapsed??0);
  SYS.r486AdvanceGalleryTriggers?.(world,host,players,elapsedNow);
  for(const p of players){
    const prior=r298HazardSamples.get(p);r298HazardSamples.set(p,{host,x:p.x,y:p.y,elapsed:elapsedNow});
    p.hazardHitCooldown=Math.max(0,(p.hazardHitCooldown||0)-dt);let activeContactKey="";
    for(const hazard of host.hazardRooms||[]){
      if(W.roomAt(world,p.x,p.y)!==hazard.roomId)continue;
      const elapsed=elapsedNow,state=SYS.hazardCellState(hazard,p.x,p.y,elapsed),period=Math.max(1,Number(hazard.period||2300)),
        cycle=Number.isInteger(state.cycle)&&state.cycle>=0?state.cycle:Math.floor((Math.max(0,Number(elapsed||0))+Number(hazard.phase||0))/period),warningKey=`${hazard.id}:${cycle}:${state.group}`;
      if(state.warning&&p._ccgHazardWarningKey!==warningKey){p._ccgHazardWarningKey=warningKey;try{S.sfx("hazardwarn")}catch(_){}try{window.CCGLostSizzlerVoice?.say?.("hazardWarning")}catch(_){}}
      const sweptCycle=!state.active&&prior?.host===host&&prior.x===p.x&&prior.y===p.y?r298SweptArrowCycle(hazard,p.x,p.y,prior.elapsed,elapsed):null;
      if(!state.active&&sweptCycle===null)continue;
      if(hazard.type==="alarmConduit"){
        if(mode!=="playing"||!(p.health>0)||SYS.inSanctuary(world,p.x,p.y)||r491InBriefing(p)||
          run?.tutorialSandbox||world?.r413Training===true||host.trainingFixture||!Number.isFinite(run.alert))continue;
        // Alert is floor-wide, not a per-player resource: one charge, one ring.
        // A saved or rewound contact must not replay an already delivered alarm.
        if(Number.isInteger(hazard.r507AlarmCycle)&&hazard.r507AlarmCycle>=cycle)break;
        hazard.r507AlarmCycle=cycle;
        const rise=Math.max(0,Math.min(12,100-run.alert));
        if(rise>0){
          run.alert+=rise;host.alertLevel=run.alert;
          try{S.sfx("hazardwarn")}catch(_){}
          try{burst(p.x,p.y,"#e7b46b",12,1);floatText(p.x,p.y,`ALERT +${rise}`,"#e7b46b")}catch(_){}
          sync();
        }
        break;
      }
      if(hazard.type==="aegisLattice"){
        if(mode!=="playing"||!(p.health>0)||SYS.inSanctuary(world,p.x,p.y)||r491InBriefing(p))continue;
        const playerId=String(p.id||p.name||"P1");
        if(!Array.isArray(hazard.r492AegisContacts))hazard.r492AegisContacts=[];
        let memo=hazard.r492AegisContacts.find(q=>q?.playerId===playerId);
        if(memo?.cycle===cycle)break;
        if(memo)memo.cycle=cycle;else hazard.r492AegisContacts.push({playerId,cycle});
        // Drain only the protection pool; never change worn gear, capacity,
        // health, damage counters or carried consumables.
        const drain=Number.isFinite(p.armor)?Math.max(0,Math.min(2,Math.floor(p.armor-1))):0;
        if(drain>0){
          p.armor-=drain;
          try{S.sfx("trap")}catch(_){}
          try{burst(p.x,p.y,"#86c7bd",12,1);floatText(p.x,p.y,`ARMOUR -${drain}`,"#86c7bd")}catch(_){}
          sync();
        }
        break;
      }
      if(hazard.type==="gloomPrism"){
        if(mode!=="playing"||!(p.health>0)||SYS.inSanctuary(world,p.x,p.y)||r491InBriefing(p))continue;
        const playerId=String(p.id||p.name||"P1");
        if(!Array.isArray(hazard.r492GloomContacts))hazard.r492GloomContacts=[];
        let memo=hazard.r492GloomContacts.find(q=>q?.playerId===playerId);
        if(memo?.cycle===cycle)break;
        if(memo)memo.cycle=cycle;else hazard.r492GloomContacts.push({playerId,cycle});
        // Only the lit torch timer changes; spare inventory and health are untouched.
        const drain=Number.isFinite(p.torchMs)?Math.max(0,Math.min(8000,p.torchMs-5000)):0;
        if(drain>0){
          p.torchMs-=drain;
          try{S.sfx("pssst")}catch(_){}
          try{burst(p.x,p.y,"#a997ee",12,1);floatText(p.x,p.y,`LIGHT -${Math.ceil(drain/1000)}s`,"#a997ee")}catch(_){}
          sync();
        }
        break;
      }
      if(hazard.type==="siphonGrate"){
        if(mode!=="playing"||!(p.health>0)||SYS.inSanctuary(world,p.x,p.y)||r491InBriefing(p))continue;
        // An activation can drain each player once, even if they leave and
        // step onto a neighbouring cell while the same unit is charged.
        // Persist the contact in the floor state, so reloading during the
        // same charge does not drain the player a second time.
        const playerId=String(p.id||p.name||"P1");
        if(!Array.isArray(hazard.r486SiphonContacts))hazard.r486SiphonContacts=[];
        let memo=hazard.r486SiphonContacts.find(q=>q?.playerId===playerId);
        if(memo?.cycle===cycle)break;
        if(memo)memo.cycle=cycle;
        else hazard.r486SiphonContacts.push({playerId,cycle});
        const drain=Number.isFinite(p.mana)?Math.max(0,Math.min(3,p.mana-4)):0;
        if(drain>0){p.mana-=drain;p.ammoFlashMs=C.player.ammoFlashMs;S.sfx("trap");burst(p.x,p.y,"#c9a6ff",12,1);floatText(p.x,p.y,`AMMO -${drain}`,"#c9a6ff");sync()}
        break;
      }
      activeContactKey=`${hazard.id}:${Number(p.x)}:${Number(p.y)}:${sweptCycle??cycle}`;
      if(p._ccgDedicatedHazardContactKey===activeContactKey)break;
      if(p.hazardHitCooldown>0)break;
      const contactX=Number(p.x),contactY=Number(p.y),damageBefore=Number(p.__ccgLastDamageAt||0);
      p._ccgDedicatedHazardContactKey=activeContactKey;p.hazardHitCooldown=1050;
      const healthBefore=Number(p.health),deathsBefore=Number(run?.stats?.deaths||0);
      authoritativeDamagePlayer(p,1,false,`${hazard.title||"hazard chamber"} trap`);
      const damageAfter=Number(p.__ccgLastDamageAt||0);
      // A denied contact must not report damage. Use the original contact
      // coordinates even if the canonical death handler relocated the player.
      if(Number(p.health)<healthBefore||Number(run?.stats?.deaths||0)>deathsBefore){
        try{S.sfx(["blade","crusher","counterweight"].includes(hazard.type)?"bladehit":"trap")}catch(_){}
        try{burst(contactX,contactY,["embers","flameJet"].includes(hazard.type)?P.orange:hazard.type==="gasVent"?P.green:hazard.type==="arcRune"?P.cyan:P.red,18,1.3)}catch(_){}
        try{floatText(contactX,contactY,"HAZARD -1",P.red)}catch(_){}
      }
      if(damageAfter>damageBefore)try{dispatchEvent(new CustomEvent("ccg:hazard-damage",{detail:{playerId:String(p.id||p.name||"P1"),hazardId:String(hazard.id||""),type:String(hazard.type||"hazard"),x:contactX,y:contactY,at:damageAfter}}))}catch(_){}
      break;
    }
    if(!activeContactKey)p._ccgDedicatedHazardContactKey="";
  }
}
function surroundingsTick(){
  if(!p1)return;const room=W.roomAt(world,p1.x,p1.y),hidden=host.enemies.filter(e=>e.alive&&W.roomAt(world,e.x,e.y)===room&&!visibleTo(p1,e.x,e.y)).length;
  if(hidden>0)try{window.CCGLostSizzlerVoice?.say?.("movementNearby")}catch(_){}
  let text;
  if(host.stalker?.awake&&md(host.stalker,p1)<C.stalker.nearDistance)text=`<strong>YOU HEAR SLOW FOOTSTEPS.</strong> ${C.stalker.name} is somewhere nearby.`;
  else if(hidden>0)text=`<strong>YOU HEAR MOVEMENT.</strong> ${hidden>1?"Several things are":"Something is"} moving beyond the light.`;
  else if(p1.torchMs>0)text="<strong>TORCHLIGHT.</strong> You can see farther, but the flame raises dungeon alert.";
  else text=`<strong>${W.themeAt(world,p1.x,p1.y).name.toUpperCase()}.</strong> ${W.themeAt(world,p1.x,p1.y).message}`;
  if(text!==lastAmbientMessage){lastAmbientMessage=text;say(text)}
}
function spawnArenaWave(a,count){const room=world.rooms[a.roomId];for(let i=0;i<count;i++){const x=Math.max(room.x+1,Math.min(room.x+room.w-1,room.x+2+(i*3)%Math.max(2,room.w-2))),y=Math.max(room.y+1,Math.min(room.y+room.h-1,room.y+2+(i*2)%Math.max(2,room.h-2)));host.enemies.push({id:`arena-${a.id}-${a.wave}-${i}-${Date.now()}`,x,y,kind:i%3===0?"hunter":"scout",hp:3+run.floor,maxHp:3+run.floor,alive:true,aiState:"chase",facing:{x:1,y:0},lastSeen:{x:p1.x,y:p1.y},memoryMs:5000,searchMs:0,moveCooldown:100,attackCooldown:500,chargeCooldown:0,healCooldown:999999,flash:0,hpBarMs:0,arenaId:a.id})}host.revision++}
function updateArena(){
  for(const a of host.arenas||[])if(a.triggered&&!a.cleared){
    if(host.enemies.some(e=>e.alive&&e.arenaId===a.id))continue;
    if(a.wave<2){a.wave++;showToast("ARENA WAVE TWO","Apparently one ambush was considered insufficient.","red");spawnArenaWave(a,5);continue;}
    a.cleared=true;SYS.lockRoomDoors(host,a.roomId,false);
    for(const d of host.doors||[])if(d.type==="room"&&d.roomId===a.roomId)beginDoorOpening(d,900);
    const room=world.rooms[a.roomId],c={id:`arena-chest-f${run.floor}-${a.id}`,x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2),locked:false,active:true,depth:(room.depth||0)+5,roomId:a.roomId,r440Chest:true};
    c.loot=PGR.lootForChest(c,run,()=>Math.random()*.7);
    const player=localPlayers().find(p=>p&&p.health>0&&W.roomAt(world,p.x,p.y)===a.roomId)||localPlayers().find(p=>p&&p.health>0);
    const placed=r434PlaceGuaranteedLoot(c,player,c);
    showToast("ARENA CLEARED",placed?"The room doors open. A reward chest has appeared.":"The room doors open. Your reward chest is awaiting safe ground.","green");
  }
}
function updateTimed(dt){let active=null;for(const t of host.timedRooms||[])if(t.triggered&&!t.cleared){const p=localPlayers().find(p=>p&&p.health>0&&W.roomAt(world,p.x,p.y)===t.roomId),hunter=host.enemies.find(e=>e.id===t.hunterId);if(!p){if(hunter){hunter.aiState="search";hunter.memoryMs=5000}t.triggered=false;t.timeLeft=30000;timedChamberCountdown(null);showToast("TIMED CHALLENGE FAILED","You left the chamber before the timer expired. The Death Stalker remains somewhere on this floor.","red");continue}if(hunter){hunter.aiState="chase";hunter.lastSeen={x:p.x,y:p.y};hunter.memoryMs=999999}t.timeLeft-=dt;active=t;if(t.timeLeft<=0){t.cleared=true;t.triggered=false;active=null;if(hunter){hunter.aiState="search";hunter.memoryMs=5000}timedChamberCountdown(null);showToast("TIMED CHAMBER CLEARED","Thirty seconds survived. The Death Stalker remains until permanently destroyed with a Banishment Flask. Bonus armour awarded.","green");applyLoot({kind:"armour",amount:3,rarity:"SIZZLER",name:"SIZZLER Survival Plate"},p)}}timedChamberCountdown(active)}
function generatorIlluminated(g){
  if(SYS.isPermanentLit(world,g.x,g.y))return true;
  const roomId=W.roomAt(world,g.x,g.y);
  for(const p of allPlayers()){
    const r=PGR.effectiveSight(p,run);
    if(Math.hypot(p.x-g.x,p.y-g.y)<=r+.2&&A.lineOfSight(world.map,p,g,r,host))return true;
  }
  const lr=C.enemy.followerLightRadius||5;
  for(const e of host.enemies||[])if(e.alive&&e.follower&&W.roomAt(world,e.x,e.y)===roomId&&Math.hypot(e.x-g.x,e.y-g.y)<=lr+.2&&A.lineOfSight(world.map,e,g,lr,host))return true;
  return false;
}
// Generator kills are already recorded in run stats and the independent
// defeat-visual queue. Keeping every dead reinforcement in host.enemies forever
// makes a long Floor 5 generator fight scan thousands of inert actors per frame
// (AI, projectile collision and rendering), even though the living spawn cap
// is respected. Keep the most recent corpses for transient presentation and
// preserve every live, authored, named and objective actor.
function pruneDeadGeneratorReinforcements(){
  const enemies=host?.enemies;
  if(!Array.isArray(enemies)||enemies.length<=96)return 0;
  const stale=[];
  for(let i=0;i<enemies.length;i++){
    const enemy=enemies[i];
    if(enemy?.generatorId&&enemy.alive===false&&!enemy.follower&&!enemy.guardian&&
      !enemy.deathStalker&&!enemy.voidStalker&&!enemy.bridgeThief&&!enemy.timedHunter)
      stale.push(i);
  }
  const excess=stale.length-24;
  if(excess<=0)return 0;
  for(let i=excess-1;i>=0;i--){
    const index=stale[i],enemy=enemies[index];
    if(enemy?.id&&typeof enemyVisuals!=="undefined")enemyVisuals.delete(enemy.id);
    enemies.splice(index,1);
  }
  host.revision=(Number(host.revision)||0)+1;
  return excess;
}
function updateGenerators(dt){
  pruneDeadGeneratorReinforcements();
  for(const g of host.generators||[])if(g.alive){
    const lit=generatorIlluminated(g);if(!lit){g.powered=false;continue}if(!g.powered){g.powered=true;g.spawnCooldown=Math.max(g.spawnCooldown||0,1700);if(localPlayers().some(p=>W.sameRoom(world,p,g)))S.sfx("generator")}
    g.spawnCooldown-=dt;const rate=run.modifier?.id==="RESTLESS_DUNGEON"?.65:1;if(g.spawnCooldown>0)continue;
    g.spawnCooldown=(7200+Math.random()*2800)*rate;const aliveSpawned=(host.enemies||[]).filter(e=>e.alive&&e.generatorId===g.id).length;if(aliveSpawned>=C.dungeon.generatorSpawnCap)continue;
    // Generator reinforcements must not materialise on the player, another
    // machine, actors, loot, chests or other interactive occupied cells.
    // Geometry (including doors and blocking furniture) remains owned by W.
    const at=(rows,q,active)=>Array.isArray(rows)&&rows.some(o=>o&&active(o)&&o.x===q.x&&o.y===q.y);
    // Share the permanent hazard/door footprint and encounter controls.
    const forbidden=r516ReserveReinforcementControls(SYS.lootForbiddenCells(host));
    const spawnBlocked=q=>
      forbidden.has(q.x+","+q.y)||
      at(allPlayers(),q,()=>true)||
      at(host.enemies,q,o=>o.alive===true)||
      at(host.generators,q,o=>o.alive===true)||
      at(host.items,q,o=>o.active!==false)||
      at(host.chests,q,o=>o.active!==false)||
      at(host.deathCaches,q,o=>o.active!==false)||
      at(host.shrines,q,o=>o.active!==false)||
      at(host.switches,q,o=>o.active!==false)||
      at([host.r349Questgiver,host.r383Resident,...(host.r414Residents||[]),...(host.npcs||[])],q,o=>o.active!==false&&o.alive!==false)||
      at([world.start,world.exit,...(world.sanctuaryPads||[])],q,()=>true)||
      at([host.stalker],q,o=>o.awake&&!o.permanentlyBanished)||
      at([host.guardian,host.rescue,host.trader,host.startShop,...(host.shops||[])],q,o=>o.alive!==false&&o.active!==false&&!o.rescued)||
      at(host.doors,q,o=>o.locked||!o.open);
    const pos=[[1,0],[-1,0],[0,1],[0,-1]]
      .map(([dx,dy])=>({x:g.x+dx,y:g.y+dy}))
      .find(q=>W.walkable(world.map,q.x,q.y,host)&&!SYS.inSanctuary(world,q.x,q.y)&&!spawnBlocked(q));
    if(!pos)continue;
    g.spawnTotal=(g.spawnTotal||0)+1;host.enemies.push({id:`spawn-${Date.now()}-${Math.random()}`,...pos,kind:Math.random()<.3?"hunter":"scout",hp:2+run.floor,maxHp:2+run.floor,alive:true,aiState:"idle",facing:{x:1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:900,attackCooldown:800,chargeCooldown:0,healCooldown:999999,flash:0,hpBarMs:0,generatorId:g.id,generatorSpawnOrdinal:g.spawnTotal});S.sfx("generator");host.revision++
  }
}
function updateRescue(){
  const r=host.rescue;if(!r?.following||r.rescued)return;
  const target=localPlayers().sort((a,b)=>md(a,r)-md(b,r))[0];if(!target)return;
  const distance=md(target,r),now=performance.now();
  if(distance>=8&&now-Number(r._ccgLaggingVoiceAt||0)>=12000){
    r._ccgLaggingVoiceAt=now;
    try{window.CCGLostSizzlerVoice?.say?.("scoutLagging",{cooldown:0})}catch(_){}
  }
  // Existing rescue tick is the event source; Stage8 limits subtitle repeats.
  if(distance>=6)try{window.CCGLostSizzlerStage8NpcDialogue?.presentScoutEscortHint?.(target,r,distance)}catch(_){}
  if(SYS.inSanctuary(world,target.x,target.y)&&!SYS.inSanctuary(world,r.x,r.y)&&!r._ccgSanctuaryVoice){
    r._ccgSanctuaryVoice=true;
    try{window.CCGLostSizzlerVoice?.say?.("scoutSanctuaryNear",{cooldown:0})}catch(_){}
  }
  if(distance>1){const next=SYS.pathStep(world,host,r,target,true);if(next){const fromX=r.x,fromY=r.y;r.x=next.x;r.y=next.y;try{window.CCGRecordScoutMotion?.(r,fromX,fromY,r.x,r.y,now)}catch(_){}}}
  if(SYS.inSanctuary(world,r.x,r.y)){
    r.rescued=true;r.following=false;delete r.r348WaitingAtDeath;
    // The rescue state changes here (not in triggerRescue): give the scout,
    // rather than the sanctuary keeper, ownership of the completion line.
    try{window.CCGLostSizzlerStage8NpcDialogue?.presentScout?.(null,{force:true,stateKey:"rescued"})}catch(_){}
    showToast("SCOUT REACHES SANCTUARY","The rescue objective is complete.","green",7000,{ccgDialogueVoiceHandled:true});
    SYS.updateObjective(host,run,Math.round(PGR.roomCompletion(explored.get(target.id)||new Set(),world)*100))
  }
}
function r491InBriefing(p){
  if(!run?.tutorialSandbox||!world?.r413Training||world.r491BriefingRoomId==null||!p)return false;
  const roomId=W.roomAt(world,p.x,p.y);
  return roomId===world.r491BriefingRoomId||p.x<10;
}
function updateStalker(dt){
  if(run?.tutorialSandbox&&world?.r491BriefingRoomId!=null&&r491InBriefing(localPlayers()[0])){S.setStalkerNear(false);return}
  SYS.enforceDeathStalkerSingleton?.(host,run);
  const s=host.stalker,practiceCount=Boolean(run?.tutorialSandbox&&world?.r413Training&&run.trainingChamber==="count-loadula"&&host.trainingFixture?.wardenId===s?.id);if(!s||s.permanentlyBanished||!C.stalker.enabled||(!practiceCount&&run.floor<C.stalker.startFloor)){S.setStalkerNear(Boolean(host.voidStalkerInSight));return}
  s.spawnTimer-=dt;if(!s.awake&&s.spawnTimer<=0){s.awake=true;s.seen=false;s.hp=s.maxHp;s.vulnerableMs=0;s._banishWarned=false;S.sfx("stalker");showToast("SOMETHING HAS ENTERED THE VAULT","COLLECT BANISHMENT ESSENCE, DISTIL A FLASK AT AN ALCHEMIST, THEN PRESS B IN RANGE.","red",9000);logEvent("The normal music seems suddenly less confident.","red",10000)}if(!s.awake)return;
  if(s.stunMs>0){s.stunMs-=dt;return}s.moveCooldown-=dt;const targets=localPlayers(),target=targets.sort((a,b)=>md(a,s)-md(b,s))[0];if(!target)return;if(SYS.inSanctuary(world,target.x,target.y)){s.near=false;s.seen=false;s.moveCooldown=Math.max(500,Number(s.moveCooldown)||0);S.setStalkerNear(Boolean(host.voidStalkerInSight));return}const sees=W.sameRoom(world,s,target)||A.lineOfSight(world.map,s,target,C.enemy.lineOfSightRange,host);if(sees)s.seen=true;
  if(s.seen&&s.moveCooldown<=0&&(!practiceCount||md(s,target)>1)){const next=SYS.pathStep(world,host,s,target,false);if(next){s.x=next.x;s.y=next.y}s.moveCooldown=C.stalker.moveMs/PGR.difficulty(run).stalker}if(md(s,target)<=1)hurtPlayer(target,C.stalker.hitDamage,false,C.stalker.name);
  if(md(s,target)<=C.stalker.drainDistance){
    // Corrupt saved countdowns or long suspended-frame deltas must never
    // trap the main game update in an unbounded drain loop.
    const previous=s.drainTimer==null?NaN:Number(s.drainTimer);
    const remaining=Number.isFinite(previous)&&previous>=-1000&&previous<=1000?previous:1000;
    const elapsed=Number.isFinite(dt)?Math.max(0,Math.min(dt,5000)):0;
    const due=remaining-elapsed,ticks=Math.min(5,Math.max(0,Math.ceil((1-due)/1000))),residual=due+ticks*1000;
    s.drainTimer=ticks===5&&residual<=0?1000:Math.max(1,Math.min(1000,residual));
    if(ticks>0)try{window.CCGRecordCountDrain?.(s,performance.now())}catch(_){}
    for(let i=0;i<ticks;i++){
      const drain=C.stalker.drainPerSecond||10;
      score=Math.max(0,score-drain);target.totalXp=Math.max(0,(target.totalXp||0)-drain);
      target.xp=Math.max(0,(target.xp||0)-drain);run.floorXP=Math.max(0,(run.floorXP||0)-drain);
      floatText(target.x,target.y,`-${drain} SCORE / XP`,P.red);S.sfx("stalker")
    }
  }else s.drainTimer=1000;
  const near=md(s,target)<=C.stalker.nearDistance||W.sameRoom(world,s,target);if(near!==s.near){s.near=near;S.setStalkerNear(near||Boolean(host.voidStalkerInSight));if(near)showToast(`${C.stalker.name.toUpperCase()} IS NEAR`,`COLLECT BANISHMENT ESSENCE, DISTIL A FLASK AT AN ALCHEMIST, THEN PRESS B IN RANGE.`,"red",8000)}
}
function updateBanishment(){const threats=(host.enemies||[]).filter(e=>e.alive&&e.deathStalker),sight=threats.some(e=>localPlayers().some(p=>Math.hypot(e.x-p.x,e.y-p.y)<=C.enemy.torchSightRange&&A.lineOfSight(world.map,p,e,C.enemy.torchSightRange,host)));host.voidStalkerInSight=sight;S.setStalkerSight?.(sight);S.setStalkerNear(sight||Boolean(host.stalker?.near))}
function updateNamedEncounters(){
  const visible=(host.enemies||[]).filter(e=>e.alive&&e.follower&&localPlayers().some(p=>visibleTo(p,e.x,e.y))).sort((a,b)=>md(a,p1)-md(b,p1));const chosen=visible[0]||null;
  for(const e of visible)if(!e.dossierSeen){e.dossierSeen=true;run.stats.namedEncounters=(run.stats.namedEncounters||0)+1;PGR.recordNamedEncounter(e.follower.name,false);showToast(`NAMED ENEMY — ${e.follower.name.toUpperCase()}`,"Encounter added to your dossier. Named enemies carry a Restore Potion and scale with your level.","gold",6800)}
  S.setNamedEnemy?.(chosen?.follower?.name||"");if(!host.stalker?.near)S.setRoomMood(chosen?"named":roomMoodFor(W.roomAt(world,p1.x,p1.y)))
}
// Save/restore or an interrupted final-defender callback can leave a Sigil
// chamber sealed after every actual Sigil defender is already dead. Recover
// ONLY that impossible state; living defenders and incomplete objectives keep
// all their normal doors and encounter rules.
function reconcileClearedSigilLockdown(normalVictory=false){
  if(!host?.sigilLockdown||host.sigilResolved||host.sigilRoomId==null||!host.objective?.complete)return false;
  if(SYS.sigilDefendersAlive(host).length>0)return false;
  const hasSigil=Boolean(host.exitSigilCollected)||(host.items||[]).some(item=>item?.active&&item.kind==="exitSigil");
  if(!hasSigil){
    const room=world.rooms?.[host.sigilRoomId];
    const fallback=room?{x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)}:null;
    const origin=host.sigilDropPos||fallback;
    let drop=origin?r423LocalLootCell(origin):null;
    if(drop&&W.roomAt(world,drop.x,drop.y)!==host.sigilRoomId)drop=null;
    if(!drop&&room){
      for(let y=room.y+1;y<room.y+room.h&&!drop;y++)for(let x=room.x+1;x<room.x+room.w&&!drop;x++){
        if(W.roomAt(world,x,y)!==host.sigilRoomId)continue;
        const q=r423LocalLootCell({x,y});
        if(q&&W.roomAt(world,q.x,q.y)===host.sigilRoomId)drop=q;
      }
    }
    // Keep recovery pending instead of marking a missing mandatory item dropped.
    if(!drop)return false;
    if(drop){
      host.items=host.items||[];
      host.items.push({id:`exit-sigil-recovered-${Number(run?.floor||1)}-${host.sigilRoomId}`,x:drop.x,y:drop.y,kind:"exitSigil",active:true,title:"EXIT SIGIL"});
    }
  }
  host.sigilResolved=true;
  host.sigilLockdown=false;
  host.exitSigilDropped=true;
  for(const door of host.doors||[])if(door.sigilGate){
    door.locked=false;
    beginDoorOpening(door,950);
  }
  host.revision=(Number(host.revision)||0)+1;
  try{S.sfx("dooropen")}catch(_){}
  showToast(normalVictory?"SIGIL CHAMBER CLEARED":"SIGIL CHAMBER RECOVERED",normalVictory?"Every defender is down. Recover the Exit Sigil and return to the exit.":"All Sigil defenders are gone. The reinforced doors are releasing; the Exit Sigil is available.","gold",9000);
  return true
}
function updateFloorObjective(){
  reconcileClearedSigilLockdown();
  const pct=Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100);SYS.updateObjective(host,run,pct);
  if(host.objective.complete&&!host._objectiveAnnounced){
    host._objectiveAnnounced=true;S.sfx("open");
    showToast("FLOOR OBJECTIVE COMPLETE","The exit is still sealed. Find and defeat the Sigil Warden, recover the EXIT SIGIL, then make it back alive.","green",10500);
  }
  if(host.exitOpen&&!host._exitAnnounced){host._exitAnnounced=true;S.sfx("open");showToast("EXIT UNSEALED","Main objective complete and Exit Sigil acquired. The floor exit is now available.","gold",9500)}
  updateQuests()
}

// R492: late-floor ambient events are real, bounded gameplay changes.
// Preserve the established event cadence and the existing early-floor mix.
function r492LateRoomEvent(roll){
  if(Number(run?.floor||1)<8||run?.tutorialSandbox||host.trainingFixture||
    host.sigilLockdown||host.memoryPuzzle?.lockdownActive||
    (host.r114BossFight?.triggered&&!host.r114BossFight.cleared)||
    (host.timedRooms||[]).some(t=>t.triggered&&!t.cleared)||
    (host.arenas||[]).some(a=>a?.triggered&&!a.cleared))return false;
  const living=localPlayers().filter(p=>p&&p.health>0);
  if(!living.length)return false;
  if(roll<.80){
    if(!Number.isFinite(run.alert)||run.alert<=0)return r507DisperseSearch(living);
    const reduction=Math.min(14,run.alert);
    run.alert-=reduction;host.alertLevel=run.alert;
    showToast("PATROL LULL","The patrols have fallen quiet. Dungeon alert has eased.","cyan",6500);
    return true;
  }
  if(roll<.88){
    // Only an existing, powered, ordinary nest; never create or revive one.
    const eligible=(host.generators||[]).filter(g=>g&&g.alive===true&&g.powered===true&&
      /^gen\d+$/.test(String(g.id))&&g.roomId!==host.sigilRoomId&&
      Number.isFinite(g.spawnCooldown)&&g.spawnCooldown>=0&&g.spawnCooldown<12000);
    const nest=eligible.reduce((best,g)=>!best||g.spawnCooldown<best.spawnCooldown?g:best,null);
    if(!nest)return false;
    nest.spawnCooldown=12000;
    showToast("NEST DORMANCY","An ordinary monster nest has gone dormant. Its next spawn is delayed.","cyan",6500);
    return true;
  }
  if(roll<.96){
    let gained=0;
    for(const p of living){
      if(!Number.isFinite(p.torchMs)||p.torchMs<=0)continue;
      const cap=Number(C.player.torchMs)+Math.max(0,Number(p.torchBonusMs)||0)+Math.max(0,Number(PGR.wearableTorchBonus?.(p))||0);
      if(!Number.isFinite(cap))continue;
      const add=Math.min(6000,Math.max(0,cap-p.torchMs));
      p.torchMs+=add;gained+=add;
    }
    if(!gained){
      // A late-floor recovery event is an alternative to unused ember relief,
      // not a second reward. Never revive, over-heal or spend carried supplies.
      if(Number(run.floor)<13)return false;
      let restored=0;
      for(const p of living){
        if(!Number.isInteger(p.health)||!Number.isInteger(p.maxHealth)||p.health>=p.maxHealth)continue;
        p.health+=1;p.hpBarMs=Math.max(Number(p.hpBarMs)||0,3000);restored++;
      }
      if(!restored)return false;
      showToast("RESTORATIVE DRAFT","A brief healing current restores one health to each wounded survivor. Potions are unchanged.","green",6500);
      return true;
    }
    showToast("EMBER RESURGENCE","Active flames recover up to six seconds of light. Reserve torches are unchanged.","gold",6500);
    return true;
  }
  // Repair existing protection only; never create armour from zero.
  if(roll<.99&&Number(run.floor)>=10){
    let repaired=0;
    for(const p of living){
      if(!Number.isInteger(p.armor)||p.armor<=0)continue;
      const cap=PGR.armourCap(p);
      if(!Number.isInteger(cap)||cap<=p.armor)continue;
      const add=Math.min(2,cap-p.armor);
      p.armor+=add;repaired+=add;
    }
    if(!repaired)return false;
    showToast("ARMOURER'S ECHO","Ancient forge magic restores up to two points of existing armour protection. Equipped gear is unchanged.","gold",6500);
    return true;
  }
  return r507DisperseSearch(living);
}
// An unused late event can reveal one recovery cache for a wounded
// survivor without a potion. Collection remains with the ordinary pickup owner.
function r507RestorationCache(living){
  if(Number(run.floor)<13||Number(run.floor)>15||host.r507RestorationCacheIssued||
    (host.items||[]).some(i=>i?.id===`r507-restoration-cache-${run.floor}`))return false;
  const needy=living.filter(p=>Number.isInteger(p.health)&&Number.isInteger(p.maxHealth)&&
    p.health>0&&p.maxHealth>0&&p.health<=Math.floor(p.maxHealth/2)&&
    Number.isInteger(p.x)&&Number.isInteger(p.y)&&Array.isArray(p.inventory)&&
    !p.inventory.some(i=>i?.kind==="potion"));
  if(!needy.length||!Array.isArray(host.items))return false;
  const q=r507SupplySpot(needy);
  if(!q)return false;
  host.items.push({id:`r507-restoration-cache-${run.floor}`,...q,kind:"potion",active:true,title:"Lost Apothecary's Potion"});
  host.r507RestorationCacheIssued=true;
  showToast("LOST APOTHECARY'S CACHE","A restoration potion has been uncovered in a previously visited, reachable room. Collect it before using it.","green",6500);
  return true;
}
// A late-floor physical light supply. Established ambient and recovery
// events retain priority; collection remains with the normal pickup owner.
function r514WayfarerCache(living){
  if(run.daily||Number(run.floor)<13||Number(run.floor)>15||
    host.r514WayfarerCacheIssued||!Array.isArray(host.items))return false;
  const id=`r514-wayfarer-cache-${run.floor}`;
  if(host.items.some(i=>i?.id===id))return false;
  const needy=living.filter(p=>Number.isInteger(p.health)&&p.health>0&&
    p.torchMs===0&&Number.isInteger(p.x)&&Number.isInteger(p.y)&&
    Array.isArray(p.inventory)&&!p.inventory.some(i=>i?.kind==="torch"));
  if(!needy.length)return false;
  const q=r507SupplySpot(needy);
  if(!q)return false;
  host.items.push({id,...q,kind:"torch",active:true,title:"Wayfarer's Torch"});
  host.r514WayfarerCacheIssued=true;
  showToast("WAYFARER'S CACHE","A torch has been uncovered in a previously visited, reachable room. Collect it to light the way.","gold",6500);
  return true;
}
// Late-floor fallback for a survivor who has exhausted the firearm reserve.
// The ordinary pickup owner still applies ammunition and difficulty rules.
function r515QuartermasterReserve(living){
  if(run.daily||Number(run.floor)<13||Number(run.floor)>15||
    host.r515QuartermasterReserveIssued||!Array.isArray(host.items))return false;
  const id=`r515-quartermaster-reserve-${run.floor}`;
  // Do not pile a second emergency cache onto an uncollected one.
  if(host.items.some(i=>i?.id===id||
    (i?.kind==="ammo"&&i.active!==false&&String(i.id).startsWith("supply-"))))return false;
  const needy=living.filter(p=>Number.isInteger(p.health)&&p.health>0&&
    p.mana===0&&Number.isFinite(p.maxMana)&&p.maxMana>0&&
    Number.isInteger(p.x)&&Number.isInteger(p.y));
  if(!needy.length)return false;
  const q=r507SupplySpot(needy);
  if(!q)return false;
  host.items.push({id,...q,kind:"ammo",active:true,title:"Quartermaster's Reserve"});
  host.r515QuartermasterReserveIssued=true;
  showToast("QUARTERMASTER'S RESERVE","Emergency ammunition has been uncovered in a previously visited, reachable room. Collect it to replenish your reserve.","cyan",6500);
  return true;
}
// All supply events use the same bounded, reachable ordinary-room owner.
function r507SupplySpot(living){
  const rooms=(world.rooms||[]).filter(room=>room&&Array.isArray(host.enteredRoomIds)&&host.enteredRoomIds.includes(room.id)&&!room.optional&&!room.sanctuary&&!room.sigilRoom&&!room.dangerous&&!room.dedicatedHazard&&room.id!==world.exitRoomId);
  if(!rooms.length||!living.length)return null;
  const first=Math.floor(Math.random()*rooms.length);
  for(let i=0;i<Math.min(3,rooms.length);i++){
    const room=rooms[(first+i)%rooms.length],origin={x:Math.floor(room.x+room.w/2),y:Math.floor(room.y+room.h/2)};
    // Do not traverse the dungeon again for a second player after a valid supply tile is found.
    for(const p of living){
      const q=r433ReachableLootCell(origin,p,room.id);
      if(q&&W.roomAt(world,q.x,q.y)===room.id)return q;
    }
  }
  return null;
}
// Late-floor patrols can lose a distant trail. Let the canonical AI own the
// actual search-to-idle transition and immediate reacquisition on sight.
function r507OrdinaryPatrol(e){
  return e?.alive===true&&
    (/^e\d+$/.test(String(e.id))||(/^spawn-/.test(String(e.id))&&/^gen\d+$/.test(String(e.generatorId))))&&
    !e.sigilDefender&&!e.puzzleSpawn&&e.arenaId==null&&!e.follower&&!e.r492Bellkeeper&&!e.r492AshenDuelist&&
    !e.r500Miniboss&&!e.deathStalker&&!e.championName&&!e.passiveNpc&&
    !(Array.isArray(host.sigilDefenderIds)&&host.sigilDefenderIds.includes(e.id));
}
function r507DisperseSearch(living){
  if(Number(run.floor)<13||!living.length||living.some(p=>!Number.isInteger(p.x)||!Number.isInteger(p.y)))return false;
  const distance=Math.max(24,(Number(C.enemy?.torchSightRange)||20)+4);
  const eligible=(host.enemies||[]).filter(e=>r507OrdinaryPatrol(e)&&e.aiState==="search"&&
    Number.isFinite(e.searchMs)&&e.searchMs>500&&Number.isInteger(e.x)&&Number.isInteger(e.y)&&
    living.every(p=>Math.hypot(p.x-e.x,p.y-e.y)>distance)).slice(0,3);
  if(!eligible.length)return false;
  for(const e of eligible)e.searchMs=500;
  showToast("PATROLS LOSE THE TRAIL","Distant ordinary patrols are abandoning their search. They can still spot you again.","cyan",6500);
  return true;
}
function updateRoomEvents(dt){
  // R507: each practice marker is independently authoritative during room
  // transitions and retries. Never advance a campaign event in training.
  if(run?.tutorialSandbox||world?.r413Training===true||host?.trainingFixture)return;
  // R505: suspend the campaign room-event clock while an authored objective
  // owns a sealed encounter. Resume the same remaining delay on release.
  if(host.sigilLockdown||host.memoryPuzzle?.lockdownActive||
    (host.r114BossFight?.triggered&&!host.r114BossFight.cleared)||
    (host.timedRooms||[]).some(t=>t.triggered&&!t.cleared)||
    (host.arenas||[]).some(a=>a?.triggered&&!a.cleared))return;
  host.nextEvent=(host.nextEvent||30000)-dt;if(host.nextEvent>0)return;host.nextEvent=42000+Math.random()*28000;const r=Math.random();
  if(r<.25){const live=(host.generators||[]).filter(g=>g?.alive===true&&g.powered===true&&/^gen\d+$/.test(String(g.id))&&g.roomId!==host.sigilRoomId&&Number.isFinite(g.spawnCooldown)&&g.spawnCooldown>0);if(live.length){live[Math.floor(Math.random()*live.length)].spawnCooldown=0;showToast("MONSTER NEST AWAKENS","A generator somewhere on the floor has accelerated its next spawn.","red",6500);try{window.CCGLostSizzlerVoice?.say?.("uneasySound")}catch(_){ }}}
  else if(r<.5){run.alert=Math.min(100,run.alert+18);showToast("PATROL SHIFT","You hear several doors and hurried footsteps. Dungeon alert has increased.","red",6500);for(const e of (host.enemies||[]).filter(e=>r507OrdinaryPatrol(e)&&e.aiState==="idle").slice(0,4)){e.aiState="search";e.searchMs=3500}}
  else if(r<.72){
    const living=localPlayers().filter(p=>p&&p.health>0&&Number.isInteger(p.x)&&Number.isInteger(p.y));
    const q=r507SupplySpot(living);
    if(q){
      host.items.push({id:`supply-${Date.now()}`,...q,kind:"ammo",active:true,title:"Emergency Ammo Cache"});
      showToast("SUPPLY SIGNAL DETECTED","An ammunition cache has appeared in a previously visited, reachable room.","cyan",6500);
    }
  }
  else if(r492LateRoomEvent(r)||r507RestorationCache(localPlayers().filter(p=>p&&p.health>0))||r514WayfarerCache(localPlayers().filter(p=>p&&p.health>0))||r515QuartermasterReserve(localPlayers().filter(p=>p&&p.health>0))){/* handled by the bounded late-floor event owner */}
  else{showToast("THE DUNGEON SHIFTS","Lights flicker, mechanisms turn and the patrol pattern changes. Nothing here intends to stay static.","gold",6500);run.alert=Math.min(100,run.alert+8)}host.revision++;
}
function processAchievements(){if(!run)return;PGR.checkAchievements(run,p1);const a=run.achievementQueue.shift();if(a)showToast("ACHIEVEMENT UNLOCKED",a.title,"gold",7600)}

function updateAlert(dt){run.elapsed+=dt;host.floorElapsed+=dt;run.alert=Math.max(0,run.alert-dt*.0018);if(localPlayers().some(p=>p.torchMs>0))run.alert=Math.min(100,run.alert+dt*.0025);host.alertLevel=run.alert;if(run.alert>=75&&!run._ccgStayAlertVoice){run._ccgStayAlertVoice=true;try{window.CCGLostSizzlerVoice?.say?.("stayAlert")}catch(_){}}else if(run.alert<55)run._ccgStayAlertVoice=false;host.objectiveReminderAt=host.objectiveReminderAt||300000;if(host.floorElapsed>=host.objectiveReminderAt){host.objectiveReminderAt+=300000;const explore=Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100);showToast("OBJECTIVE REMINDER",SYS.objectiveText(host,run,explore),"cyan",11000)}if(run.alert>75&&Math.random()<dt/65000)lastAmbientMessage=""}
function burst(tx,ty,col,n=10,power=1){for(let i=0;i<n;i++)particles.push({x:tx*C.tile+C.tile/2,y:ty*C.tile+C.tile/2,vx:(Math.random()-.5)*3.8*power,vy:(Math.random()-.5)*3.8*power,life:280+Math.random()*430,col,size:1.2+Math.random()*3.4*power,drag:.965,glow:4+power*5})}
function ring(tx,ty,col,max=30){rings.push({x:tx*C.tile+C.tile/2,y:ty*C.tile+C.tile/2,r:3,max,life:340,col})}
function floatText(tx,ty,text,col=P.white,opts={}){const life=opts.life||720;floaters.push({x:tx*C.tile+C.tile/2,y:ty*C.tile-3,text,life,maxLife:life,col,ownerId:opts.ownerId||null,pickup:Boolean(opts.pickup),startScale:opts.startScale||1,endScale:opts.endScale||1.15})}
function floatPickupText(p,text,col=P.gold){
  if(!p||!text)return;
  const label=String(text).toUpperCase(),now=performance.now();
  // Repeated genuine pickups in one burst should not create a stack of
  // identical expensive canvas labels. Keep every event in the visible count;
  // do not touch the authoritative pickup, inventory, XP or score owners.
  const previous=p.id==null?null:[...floaters].reverse().find(f=>
    f?.pickup&&f.ownerId===p.id&&f.pickupLabel===label&&f.col===col&&f.life>0&&
    Number.isFinite(f.pickupLastAt)&&now-f.pickupLastAt>=0&&now-f.pickupLastAt<=450
  );
  if(previous){
    previous.pickupCount=Math.max(1,Math.floor(Number(previous.pickupCount)||1))+1;
    previous.text=`${label} ×${previous.pickupCount}`;
    previous.pickupLastAt=now;previous.life=1250;previous.maxLife=1250;
    return;
  }
  floatText(p.x,p.y,label,col,{ownerId:p.id,pickup:true,life:1250,startScale:.42,endScale:1.28});
  const latest=floaters[floaters.length-1];
  if(latest?.pickup&&latest.ownerId===p.id){
    latest.pickupLabel=label;latest.pickupCount=1;latest.pickupLastAt=now;
  }
}
function muzzle(tx,ty,d){const x=tx*C.tile+C.tile/2+d.x*13,y=ty*C.tile+C.tile/2+d.y*13;for(let i=0;i<18;i++){const hot=i<7;particles.push({x,y,vx:d.x*(2.2+Math.random()*4)+(Math.random()-.5)*(hot?1.2:2.4),vy:d.y*(2.2+Math.random()*4)+(Math.random()-.5)*(hot?1.2:2.4),life:hot?120+Math.random()*110:190+Math.random()*220,col:hot?(i%3?P.gold:"#fff7c8"):(i%2?P.orange:"#9a7290"),size:hot?2+Math.random()*3:1.5+Math.random()*2.5,drag:hot ? .91 : .96,glow:hot?12:4})}rings.push({x,y,r:2,max:17,life:170,col:P.gold})}
function trailBetween(x1,y1,x2,y2,col){for(let i=0;i<8;i++){const t=i/7;particles.push({x:(x1+(x2-x1)*t)*C.tile+C.tile/2,y:(y1+(y2-y1)*t)*C.tile+C.tile/2,vx:0,vy:0,life:220+i*12,col,size:3,drag:.97})}}
function updateEffects(dt){
  const wallNow=performance.now();
  const expired=(row,pad=220)=>{
    if(!row)return true;
    if(!Number.isFinite(Number(row.__ccgWallBornAt)))row.__ccgWallBornAt=wallNow;
    if(!Number.isFinite(Number(row.__ccgWallLifeMs)))row.__ccgWallLifeMs=Math.max(80,Number(row.life||0)+pad);
    return wallNow-Number(row.__ccgWallBornAt)>Number(row.__ccgWallLifeMs);
  };
  // A dense Guardian fight can retire hundreds of effects together. Repeated
  // splice() shifts every surviving entry and makes retirement quadratic.
  // Compact in place, retain the original draw order and discard the oldest
  // overflow just as the existing caps did. Combat/reward events are untouched.
  const retainLive=(rows,pad,limit)=>{
    let write=0;
    for(let read=0;read<rows.length;read++){
      const row=rows[read];
      if(!(row.life<=0)&&!expired(row,pad))rows[write++]=row;
    }
    const overflow=Math.max(0,write-limit);
    if(overflow){
      for(let i=overflow;i<write;i++)rows[i-overflow]=rows[i];
      write-=overflow;
    }
    rows.length=write;
  };
  for(const q of particles){q.x+=q.vx;q.y+=q.vy;q.vx*=q.drag;q.vy*=q.drag;q.angle=(q.angle||0)+(q.spin||0);q.life-=dt}
  retainLive(particles,260,MAX_GAMEPLAY_PARTICLES);
  for(const r of rings){r.life-=dt;r.r+=(r.max-r.r)*.12}
  retainLive(rings,220,MAX_GAMEPLAY_RINGS);
  for(const f of floaters){f.life-=dt;if(!f.ownerId)f.y-=dt*.018}
  retainLive(floaters,360,96);
}
function updateEmergencyAmmo(p,dt){
  if(p.mana>0){p.emergencyRechargeMs=0;return}
  if(!(p.emergencyRechargeMs>0))p.emergencyRechargeMs=C.player.emergencyRechargeMs;
  p.emergencyRechargeMs-=dt;
  if(p.emergencyRechargeMs<=0){
    p.mana=Math.min(p.maxMana,C.player.emergencyAmmo);p.emergencyRechargeMs=0;S.sfx("pickup");
    showToast("EMERGENCY CAPACITOR READY",`${C.player.emergencyAmmo} reserve shots restored. It is enough to keep fighting, not enough to ignore ammunition.`,"cyan",8000);
  }
}
// R375: real elapsed simulation time, no stacking with last-resort regeneration.
function updateSanctuaryRecovery(p,dt){
  if(!p)return false;
  const pad=SYS.sanctuaryPadAt(world,host,p.x,p.y);
  // A learner can reach full health before entering. Credit one uninterrupted
  // rest on the authored pad without inventing healing or granting a bonus.
  const lesson=host.trainingFixture;
  const practiceRest=pad&&p.health===p.maxHealth&&p.health>0&&p.id==="P1"&&world.r413Training===true&&
    run?.tutorialSandbox===true&&run.trainingChamber==="sanctuary-basics"&&lesson?.id===run.trainingChamber&&
    !lesson.complete&&pad.roomId===lesson.roomId;
  if(!pad||p.health<=0||(p.health>=p.maxHealth&&!practiceRest)){p.sanctuaryHealMs=0;p.sanctuaryHealPad=null;return Boolean(pad)}
  if(p.sanctuaryHealPad!==pad.id){p.sanctuaryHealPad=pad.id;p.sanctuaryHealMs=0}
  p.sanctuaryHealMs=(Number(p.sanctuaryHealMs)||0)+Math.max(0,Number(dt)||0);
  if(practiceRest){
    if(p.sanctuaryHealMs>=3000){lesson.entered=true;lesson.padRested=true;p.sanctuaryHealMs=0}
    return true;
  }
  const healed=Math.min(Math.floor(p.sanctuaryHealMs/3000),p.maxHealth-p.health);
  if(healed>0){
    p.sanctuaryHealMs-=healed*3000;p.health+=healed;p.hpBarMs=3000;S.sfx("heal");floatText(p.x,p.y,"+"+healed+" HP",P.green);
    const f=host.trainingFixture;if(run?.tutorialSandbox&&f?.id==="sanctuary-basics"&&p.id==="P1"&&pad.roomId===f.roomId){f.entered=true;f.padHealed=true}
    if(p.health>=p.maxHealth)p.sanctuaryHealMs=0;
  }
  return true;
}
function updateLastResortHealth(p,dt){const healthRemains=(host.items||[]).some(i=>i.active&&i.kind==="health");if(healthRemains||p.health>=p.maxHealth){p.healthRegenMs=0;return}p.healthRegenMs=(p.healthRegenMs||0)+dt;if(p.healthRegenMs<120000)return;p.healthRegenMs-=120000;p.health=Math.min(p.maxHealth,p.health+1);p.hpBarMs=3000;S.sfx("heal");floatText(p.x,p.y,"+1 HP",P.green);showToast("LAST-RESORT RECOVERY","No health pickups remain on this floor. Two minutes survived: +1 health.","green",7000)}
function restrictTrainingEnemies(runState,worldState,h){
  if(!runState?.tutorialSandbox||!worldState?.r413Training||!h?.trainingEnemyIds||
     h.trainingFixture?.id!==runState.trainingChamber)return;
  for(let i=h.enemies.length-1;i>=0;i--){
    const e=h.enemies[i];
    if(h.trainingEnemyIds.has(e.id))continue;
    if(runState.trainingChamber==="bridge-basics"&&e.bridgeThief&&e.id===h.weightBridge?.thiefId)continue;
    h.enemies.splice(i,1);h.revision++;
  }
}
function r514OnOpenPortal(){
  return mode==="playing"&&run&&!run.floorComplete&&!run.tutorialSandbox&&!run.specialMode&&
    !p2&&p1?.health>0&&host?.exitOpen&&world?.exit&&!world.r413Training&&
    p1.x===world.exit.x&&p1.y===world.exit.y;
}
function update(dt){
  if(mode==="questdialogue"){fireBuffer1=fireBuffer2=0;r418DialoguePad();return}
  if(mode!=="playing"){fireBuffer1=fireBuffer2=0;return}
  if(host?.r504CourseHandoff&&typeof r504CommitCourseHandoff==="function"&&r504CommitCourseHandoff())return;
  for(const p of localPlayers())if(p&&Number(p.health)<=0)enforceCanonicalDeathState(p);
  if(mode!=="playing"){fireBuffer1=fireBuffer2=0;return}
  if(world?.r413Training&&run?.tutorialSandbox)restrictTrainingEnemies(run,world,host);
  // Pick up teleport/knockback changes made outside a deliberate movement.
  reconcileSequenceTorchOccupants();
  if(host.r434PendingLoot?.length){host.r434LootRetryMs=(host.r434LootRetryMs||0)-dt;if(host.r434LootRetryMs<=0){host.r434LootRetryMs=1000;r434RetryGuaranteedLoot(localPlayers().find(p=>p.health>0));}}
  enemyCD-=dt;
  // The existing recovery owner retries a serialized stolen stash if the
  // first return was blocked; it throttles work and cannot reaward score.
  if(host?.weightBridge?.thiefDefeated&&(host.weightBridge.stolenItems||[]).length)recoverBridgeThiefStash(null,p1);
  const pauseProjectileCadenceHeld=Boolean(window.__CCG_PAUSE_PROJECTILE_CADENCE_HELD__);
  if(pauseProjectileCadenceHeld){
    projectileCD=0;
    window.__CCG_PAUSE_PROJECTILE_STEP_CD__=Math.max(0,(Number(window.__CCG_PAUSE_PROJECTILE_STEP_CD__)||0)-dt)
  }else projectileCD=Math.max(0,projectileCD-dt);
  const p1BufferedAtFrameStart=fireBuffer1>0,p2BufferedAtFrameStart=fireBuffer2>0;
  sendCD-=dt;worldCD-=dt;surroundCD-=dt;specialCD-=dt;move1-=dt;move2-=dt;fire1=Math.max(0,fire1-dt);fire2=Math.max(0,fire2-dt);fireBuffer1=Math.max(0,fireBuffer1-dt);fireBuffer2=Math.max(0,fireBuffer2-dt);lowHealthCD-=dt;updateToast(dt);updateDoors();updateGamepad();
  if(host?.r504CourseHandoff)return;
  if(mode!=="playing"){fireBuffer1=fireBuffer2=0;return}
  for(const p of localPlayers()){
    if(p.invuln>0)p.invuln-=dt;if(p.hitStunMs>0)p.hitStunMs=Math.max(0,p.hitStunMs-dt);if(p.hpBarMs>0)p.hpBarMs=Math.max(0,p.hpBarMs-dt);if(p.torchMs>0&&!(typeof r496WindPracticePending==="function"&&r496WindPracticePending(run,world,host,p)))p.torchMs=Math.max(0,p.torchMs-dt);if(p.rapidMs>0)p.rapidMs=Math.max(0,p.rapidMs-dt);if(p.ammoFlashMs>0)p.ammoFlashMs=Math.max(0,p.ammoFlashMs-dt);
    PGR.tickTacticalSupplies(p,dt);updateEmergencyAmmo(p,dt);if(updateSanctuaryRecovery(p,dt))p.healthRegenMs=0;else updateLastResortHealth(p,dt);if(W.interpolateMovement)W.interpolateMovement(p,p,.32);else{p.rx+=(p.x-p.rx)*.32;p.ry+=(p.y-p.ry)*.32}updateCamping(p,dt);reveal(p);markRoomVisit(p);rememberTrail(p)
  }
  for(const p of remote.values()){if(p.hpBarMs>0)p.hpBarMs=Math.max(0,p.hpBarMs-dt);if(W.interpolateMovement)W.interpolateMovement(p,p,.28);else{p.rx+=(p.x-p.rx)*.28;p.ry+=(p.y-p.ry)*.28}}
  for(const e of host.enemies||[])if(e.hpBarMs>0)e.hpBarMs=Math.max(0,e.hpBarMs-dt);for(const g of host.generators||[])if(g.hpBarMs>0)g.hpBarMs=Math.max(0,g.hpBarMs-dt)
  // Movement is the first keyboard gameplay action in the frame. A busy or faulting
  // combat path must never stop an already-held movement command being serviced.
  if(move1<=0){const d=d1();if(d){movePlayer(p1,d.x,d.y);move1=C.player.moveDelay*(p1.moveMultiplier||1)}}if(p2&&move2<=0){const d=d2();if(d){movePlayer(p2,d.x,d.y);move2=C.player.moveDelay*(p2.moveMultiplier||1)}}
  if(host?.r504CourseHandoff)return;
  if(mode!=="playing"){fireBuffer1=fireBuffer2=0;return}
  const p1HeldAttack=isAttackHeldInput(p1)&&(input.has("Space")||input.has("Numpad0")),p2HeldAttack=Boolean(p2&&isAttackHeldInput(p2)&&input.has("Enter"));
  if((p1HeldAttack||p1BufferedAtFrameStart||fireBuffer1>0)&&fire1<=0){const fired=executeAuthoritativeFire(p1,d1(),"buffered");if(fired)fireBuffer1=0;else fire1=0}if(p2&&(p2HeldAttack||p2BufferedAtFrameStart||fireBuffer2>0)&&fire2<=0){const fired=executeAuthoritativeFire(p2,d2(),"buffered");if(fired)fireBuffer2=0;else fire2=0}
  if(pauseProjectileCadenceHeld){
    const resumeStepCD=Math.max(0,Number(window.__CCG_PAUSE_PROJECTILE_STEP_CD__)||0);
    if(resumeStepCD<=0){
      const liveProjectileWork=bullets.some(b=>b&&b.ttl>0)||enemyBullets.some(b=>b&&b.ttl>0);
      stepProjectiles();
      window.__CCG_PAUSE_PROJECTILE_STEP_CD__=liveProjectileWork?70:0
    }
    projectileCD=0
  }else if(projectileCD<=0){const liveProjectileWork=bullets.some(b=>b&&b.ttl>0)||enemyBullets.some(b=>b&&b.ttl>0);stepProjectiles();projectileCD=liveProjectileWork?70:0}if(enemyCD<=0){hostEnemyStep(C.enemy.thinkDelay);enemyCD=C.enemy.thinkDelay}if(sendCD<=0){sendCD=100}if(worldCD<=0){worldCD=350}
  updateHazards(dt);updateDedicatedHazards(dt);updateEffects(dt);updateGenerators(dt);updateArena();updateTimed(dt);updateBossFight(dt);updateBoulder(dt);reconcileSequenceTorchOccupants();updateMemoryPuzzle(dt);updateRescue();updateBanishment(dt);updateStalker(dt);updateFloorObjective();
  // The guardian can die or the last room can be revealed while the player
  // is already on the stairs. Stay on This Floor must not reopen the menu.
  if(host.exitOpen&&r514OnOpenPortal()&&Number(run.v142BankedFloor)!==Number(run.floor)){
    floorComplete(p1.name);
    if(mode!=="playing")return;
  }
  updateAlert(dt);updateRoomEvents(dt);processAchievements();
  // Final exact-cell pass runs after room/encounter systems so an occupied tile
  // that turns ACTIVE cannot reach HUD synchronisation without HEALTH damage.
  updateActiveTrapContacts("simulation-post");
  if(surroundCD<=0){surroundingsTick();surroundCD=20000}inventoryReminderMs-=dt;if(inventoryReminderMs<=0){inventoryReminderMs=300000;showToast("DON'T FORGET TO HIT TAB TO CHECK YOUR INVENTORY","TAB ALSO EXPLAINS BANISHMENT ESSENCE, THE BANISHMENT FLASK AND YOUR CURRENT OBJECTIVE.","cyan",8000)}
  const seen=host.enemies.filter(e=>e.alive&&e.aiState==="chase"&&localPlayers().some(p=>visibleTo(p,e.x,e.y))).length;S.setDanger(Math.min(1,(seen+run.alert/45)/4));updateNamedEncounters();
  const critical=localPlayers().find(p=>p.health<=2);if(critical&&lowHealthCD<=0){S.sfx("lowhealth");const hasPotion=PGR.firstInventory(critical,"potion")>=0;showToast("LOW HEALTH",hasPotion?"PRESS E TO USE POTION":"NO HEALING POTION AVAILABLE — FIND HEALTH OR BREAK CONTACT.","red",7000);lowHealthCD=8000}sync()
}
