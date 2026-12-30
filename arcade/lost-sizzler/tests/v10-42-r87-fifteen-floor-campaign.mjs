import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"../../..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");

const configSource=read("arcade/lost-sizzler/js/config.js");
const worldSource=read("arcade/lost-sizzler/js/world.js");
const campaignSource=read("arcade/lost-sizzler/js/v10-42-five-depth-campaign.js");
const balanceSource=read("arcade/lost-sizzler/js/v10-42-floor-balance.js");
const gameplaySource=read("arcade/lost-sizzler/js/game-play.js");
const localRuntimeSource=read("arcade/lost-sizzler/js/game-local-runtime.js");
const systemsSource=read("arcade/lost-sizzler/js/systems.js");
const coreSource=read("arcade/lost-sizzler/js/game-core.js");
const renderSource=read("arcade/lost-sizzler/js/game-render.js");
const floorTrials=read("arcade/lost-sizzler/js/v10-42-r115-floor-trials.js");
const bootstrap=read("arcade/lost-sizzler/js/v10-42-bootstrap.js");
const canonical=read("arcade/lost-sizzler/index.html");
const alias=read("arcade/c64-dungeon-carnage/index.html");

const sandbox={window:{}};
vm.runInNewContext(configSource,sandbox,{filename:"config.js"});
const C=sandbox.window.CCG_CONFIG;
const floors=C.proceduralDungeon.campaignFloors;

assert.equal(C.maxFloors,15,"campaign must finish on Floor 15");
assert.equal(C.floors.length,15,"base floor metadata must cover all fifteen floors");
assert.equal(floors.length,15,"procedural campaign profiles must cover all fifteen floors");
assert.equal(C.levelCaps.length,15,"RPG level caps must cover all fifteen floors");
assert.equal(C.levelCaps.at(-1),75,"Floor 15 RPG level cap must allow the extended campaign to keep progressing");
assert.equal(new Set(floors.map(row=>row.theme)).size,15,"all fifteen floors must have distinct primary themes");
assert.ok(floors.every(row=>row.challenge&&row.challengeTitle&&row.challengeDesc),"every campaign floor must define a featured challenge with player-facing guidance");
assert.equal(floors[1].challenge,"bloodClue","Floor 2 must teach the cross-floor blood clue rather than duplicate its generator objective");
assert.equal(floors[2].challenge,"memory5","Floor 3 must feature the five-pad Memory Vault");
assert.equal(floors[3].challenge,"torch4","Floor 4 must feature the clue-driven torch sequence");
assert.equal(floors[4].challenge,"bridge","Floor 5 must feature the Trickster bridge recovery quest");
assert.equal(floors[11].challenge,"memory7","Floor 12 must feature the seven-pad Memory Vault");
assert.equal(floors[13].challenge,"surveyTimed","Floor 14 must require exploration and the timed chamber without the cancelled arena");
assert.equal(floors[14].challenge,"boss","Floor 15 must culminate in the grotesque boss challenge");
assert.match(coreSource,/function floorChallengeComplete\(spec,explorePct=0\)/,"featured floor challenges must have one derived completion owner");
assert.match(coreSource,/r114-floor-challenge-cache-f/,"featured floor challenges must create a high-tier reward cache");
assert.match(coreSource,/FLOOR CHALLENGE COMPLETE/,"featured floor challenges must announce completion and reward");

// P0: challenge caches have a separate reward owner from R114 boss chests.
// Execute the actual canonical function, including deferred JSON-state replay.
const challengeStart=coreSource.indexOf("function floorChallengeRewardCell(){");
const challengeEnd=coreSource.indexOf("function updateQuests(){",challengeStart);
assert.ok(challengeStart>=0&&challengeEnd>challengeStart,"Challenge cache owner must exist");
function challengeFixture({occupied=false,full=false,isolated=false,locked=false}={}){
  const map=Array.from({length:15},()=>Array(15).fill(1));
  for(let y=3;y<=11;y++)for(let x=3;x<=11;x++)map[y][x]=0;
  const player={id:"P1",x:7,y:7,health:10};
  const hostState={enemies:[],generators:[],items:[],chests:[],doors:[],
    shops:[],shrines:[],switches:[],deathCaches:[],revision:0};
  if(occupied){
    hostState.generators.push({id:"active-gen",x:8,y:7,alive:true});
    hostState.enemies.push({id:"active-enemy",x:6,y:7,alive:true});
    hostState.items.push({id:"floor-loot",x:7,y:8,active:true});
    hostState.stalker={id:"count-loadula",x:7,y:6,awake:true};
  }
  if(full)for(let y=3;y<=11;y++)for(let x=3;x<=11;x++)
    if(x!==7||y!==7)hostState.items.push({x,y,active:true});
  if(isolated||locked){
    for(let y=3;y<=11;y++)for(let x=3;x<=11;x++)if(x!==7||y!==7)map[y][x]=1;
    if(locked){
      map[7][8]=0;map[7][9]=0;hostState.doors.push({x:8,y:7,locked:true,open:false});
    }
  }
  let now=1000,toasts=0,sounds=0;
  const ctx=vm.createContext({p1:player,host:hostState,run:{floor:5},
    world:{map,exit:{x:6,y:6}},Date:{now:()=>now},
    W:{roomAt:()=>1,playerWalkable:(grid,x,y,h)=>grid[y]?.[x]===0&&
      !(h.generators||[]).some(g=>g.alive&&g.x===x&&g.y===y)&&
      !(h.doors||[]).some(d=>d.x===x&&d.y===y&&(!d.open||d.locked))},
    S:{sfx(){sounds++}},showToast(){toasts++}});
  ctx.SYS={lootForbiddenCells:(_host,_bridge,includeDoors=true)=>new Set(includeDoors?hostState.doors.map(d=>d.x+","+d.y):[])};
  ctx.r417PlayerWalkable=ctx.W.playerWalkable;
  vm.runInContext(coreSource.slice(challengeStart,challengeEnd),ctx,
    {filename:"game-core.js::floorChallengeReward",timeout:3000});
  return{ctx,hostState,player,step(){return ctx.floorChallengeReward({challengeTitle:"Bridge"})},
    later(){now+=1000},toasts:()=>toasts,sounds:()=>sounds};
}
const activeCache=challengeFixture({occupied:true});
assert.equal(activeCache.step(),true);
const cache=activeCache.hostState.chests[0];
assert.ok(cache.r114FloorChallengeReward);
for(const objects of [activeCache.hostState.generators,activeCache.hostState.enemies,
  activeCache.hostState.items,[activeCache.hostState.stalker],[activeCache.player]]){
  assert.ok(!objects.some(o=>o.x===cache.x&&o.y===cache.y),
    "Challenge cache must not collide with an occupied tile");
}
assert.equal(activeCache.step(),false);
assert.equal(activeCache.hostState.chests.length,1);
assert.equal(activeCache.toasts(),1);
assert.equal(activeCache.sounds(),1);

const pendingCache=challengeFixture({full:true});
assert.equal(pendingCache.step(),false,"No free cell leaves the reward pending");
assert.equal(pendingCache.hostState.chests.length,0);
assert.equal(pendingCache.toasts(),0);
pendingCache.ctx.host=JSON.parse(JSON.stringify(pendingCache.ctx.host));
pendingCache.ctx.host.items.find(o=>o.x===8&&o.y===7).active=false;
assert.equal(pendingCache.step(),false,"Retry is throttled");
pendingCache.later();
assert.equal(pendingCache.step(),true,"Restored pending reward delivers after a cell opens");
assert.deepEqual([pendingCache.ctx.host.chests[0].x,pendingCache.ctx.host.chests[0].y],[8,7]);
assert.equal(pendingCache.ctx.host.chests.length,1);
assert.equal(pendingCache.step(),false);
assert.equal(pendingCache.toasts(),1);

const oldCache=challengeFixture();
oldCache.hostState.chests.push({id:"r114-floor-challenge-cache-f5",x:8,y:7,active:false});
assert.equal(oldCache.step(),false,"Opened legacy cache may never reappear");
assert.equal(oldCache.hostState.r114FloorChallengeRewarded,true);
assert.equal(oldCache.hostState.chests.length,1);
const trappedCache=challengeFixture({isolated:true});
assert.equal(trappedCache.step(),false,"Never fall back onto the player");
assert.equal(trappedCache.hostState.chests.length,0);
const gatedCache=challengeFixture({locked:true});
assert.equal(gatedCache.step(),false,"Locked door prevents reward on far side");
assert.equal(gatedCache.hostState.chests.length,0);
gatedCache.hostState.doors[0].locked=false;gatedCache.hostState.doors[0].open=true;
gatedCache.later();
assert.equal(gatedCache.step(),true);
assert.deepEqual([gatedCache.hostState.chests[0].x,gatedCache.hostState.chests[0].y],[9,7]);


assert.equal(floors[0].theme,"C64_ARCHIVE","Floor 1 must retain the neutral opening archive identity");
assert.equal(floors[14].theme,"BLOOD_CITADEL","Floor 15 must end in the danger-red Blood Citadel");
assert.match(worldSource,/BLOOD_CITADEL:\{name:"Blood Citadel",floor:"#24090d"/,"world palette must define the authored danger-red final theme");
assert.match(campaignSource,/function applyFloorTheme\(/,"campaign must actively apply each floor's primary theme to generated rooms");
assert.match(campaignSource,/floor===CFG\.maxFloors/,"final Sigil ownership must follow the configured maximum floor rather than hard-coded Floor 5");
assert.match(campaignSource,/let boss=floor===CFG\.maxFloors\?\(hostState\.guardian\|\|\(hostState\.enemies\|\|\[\]\)\.find\(e=>e\?\.guardian&&!e\.keyGuardian\)\):null/,"Floor 15 grotesque boss must reuse the canonical final guardian instead of creating a competing completion owner");
assert.match(campaignSource,/if\(floor===CFG\.maxFloors&&boss\)\{[\s\S]*?bossCell\(worldState,hostState,room\);boss\.x=q\.x;boss\.y=q\.y;boss\.rx=q\.x;boss\.ry=q\.y/,"the reused Floor 15 guardian must be placed inside the authored boss arena");
assert.match(campaignSource,/hostState\.r114BossFight=\{floor,roomId:room\.id,bossId:boss\.id/,"boss-fight state must reference that same guardian identity");
assert.match(gameplaySource,/The Blood Citadel's final keeper is down\. Finish the Sigil route and escape\./,"Floor 15 boss completion must hand progression back to the Sigil route rather than bypass it");
assert.match(balanceSource,/floor===C\.maxFloors&&named/,"final named-enemy tuning must move with the configured final floor");
assert.deepEqual(Array.from(C.proceduralDungeon.keyDomains,row=>Number(row.floor)),[3,7,11],"Iron, Bone and Ash must be spaced across the longer campaign");
assert.equal(C.proceduralDungeon.pickupDistribution.length,15,"A-Z collectible distribution must cover all fifteen floors");
assert.equal(C.proceduralDungeon.pickupDistribution.reduce((sum,n)=>sum+n,0),26,"A-Z collectible campaign must still contain exactly 26 slots");
assert.match(gameplaySource,/function triggerSequenceTorch\(p,deliberate=false\)[\s\S]*!deliberate/,"Floor 4 torch sequence must accept only deliberate player movement");
assert.match(gameplaySource,/isLocal=localPlayers\(\)\.some/,"torch input must verify a real local player owns the step");
// P0 Floor 4: passive displacement updates the torch-pad entry ledger but
// can never light one. Deliberate keyboard/gamepad re-entry must register once.
const torchOwnerStart=gameplaySource.indexOf("function solveSequenceTorch(p){");
const torchOwnerEnd=gameplaySource.indexOf("function weightBridgeCell(",torchOwnerStart);
assert.ok(torchOwnerStart>=0&&torchOwnerEnd>torchOwnerStart,
  "The live Floor 4 torch owner is extractable from game-play.js");
assert.match(gameplaySource,/function reconcileSequenceTorchOccupants\(/,
  "The shared passive displacement reconciler must exist");
assert.match(gameplaySource,/reconcileSequenceTorchOccupants\(\);[\s\S]{0,350}?enemyCD-=dt/,
  "Teleport changes must reconcile before the next deliberate movement frame");
assert.match(gameplaySource,/updateBoulder\(dt\);reconcileSequenceTorchOccupants\(\)/,
  "Late knockback/boulder movement must reconcile before the next frame");
const torchOwnerCode=gameplaySource.slice(torchOwnerStart,torchOwnerEnd);
function torchReentryCase(){
  const player={id:"P1",x:5,y:5,health:10};
  const z={roomId:1,solved:false,progress:0,failures:0,
    sequence:["N","E","S","W"],entryByPlayer:{P1:"N"},
    torches:[{dir:"N",x:5,y:5,lit:false},{dir:"E",x:7,y:5,lit:false},
      {dir:"S",x:5,y:7,lit:false},{dir:"W",x:3,y:5,lit:false}]};
  const hostState={sequenceTorchPuzzle:z,chests:[],enemies:[],revision:0};
  let notices=0,rewards=0,ambushes=0;
  const context=vm.createContext({
    host:hostState,world:{},score:0,
    W:{roomAt:()=>1},localPlayers:()=>[player],
    S:{sfx(){}},P:{gold:"#ffd"},showToast(){notices++},
    floatText(){},awardXP(){rewards++},
    spawnPuzzleAmbush(){ambushes++;return 1}
  });
  vm.runInContext(torchOwnerCode,context,{filename:"game-play.js::Floor4SequenceTorch",timeout:3000});
  return{context,hostState,player,z,
    getNotices:()=>notices,getRewards:()=>rewards,getAmbushes:()=>ambushes};
}
const forcedTorch=torchReentryCase();
forcedTorch.player.x=6;forcedTorch.player.y=5; // involuntary knockback
forcedTorch.context.reconcileSequenceTorchOccupants();
assert.equal(forcedTorch.z.entryByPlayer.P1,"","Forced departure must forget the previously occupied pad");
assert.equal(forcedTorch.z.progress,0,"Knockback itself may not advance puzzle progress");
assert.equal(forcedTorch.getNotices(),0,"Knockback may not announce a torch activation");
forcedTorch.player.x=5;forcedTorch.player.y=5;
assert.equal(forcedTorch.context.triggerSequenceTorch(forcedTorch.player,true),true,
  "Deliberate re-entry onto the old pad must now advance the puzzle");
assert.equal(forcedTorch.z.progress,1);
assert.equal(forcedTorch.context.triggerSequenceTorch(forcedTorch.player,true),false,
  "Repeated stationary input may not relight an occupied pad");
assert.equal(forcedTorch.z.progress,1);

forcedTorch.player.x=7;forcedTorch.player.y=5; // teleported onto next pad
forcedTorch.context.reconcileSequenceTorchOccupants();
assert.equal(forcedTorch.z.entryByPlayer.P1,"E","Forced landing must remember the newly occupied pad");
assert.equal(forcedTorch.z.progress,1,"Teleport onto a torch must not light it");
assert.equal(forcedTorch.context.triggerSequenceTorch(forcedTorch.player,true),false,
  "Pressing movement while still on the forced-landing pad may not claim an entry");
forcedTorch.player.x=6;forcedTorch.player.y=5;
forcedTorch.context.reconcileSequenceTorchOccupants();
forcedTorch.player.x=7;forcedTorch.player.y=5;
assert.equal(forcedTorch.context.triggerSequenceTorch(forcedTorch.player,true),true,
  "Deliberate step away and return must activate the next torch exactly once");
assert.equal(forcedTorch.z.progress,2);

const restoredTorch=torchReentryCase();
restoredTorch.player.x=6;restoredTorch.player.y=5;
restoredTorch.context.reconcileSequenceTorchOccupants();
restoredTorch.context.host.sequenceTorchPuzzle=JSON.parse(JSON.stringify(restoredTorch.z));
restoredTorch.player.x=5;restoredTorch.player.y=5;
assert.equal(restoredTorch.context.triggerSequenceTorch(restoredTorch.player,true),true,
  "JSON-restored entry memory permits a genuine re-entry after displacement");
assert.equal(restoredTorch.context.host.sequenceTorchPuzzle.progress,1);
assert.equal(restoredTorch.getAmbushes(),0,"Legitimate re-entry must not trigger a wrong-order ambush");

const solvedTorch=torchReentryCase();
solvedTorch.player.x=6;solvedTorch.player.y=5;
solvedTorch.context.reconcileSequenceTorchOccupants();
for(const [x,y] of [[5,5],[7,5],[5,7],[3,5]]){
  solvedTorch.player.x=x;solvedTorch.player.y=y;
  assert.equal(solvedTorch.context.triggerSequenceTorch(solvedTorch.player,true),true);
}
assert.equal(solvedTorch.z.solved,true);
assert.equal(solvedTorch.context.score,650,"Completed torch puzzle pays its score once");
assert.equal(solvedTorch.getRewards(),1,"Completed torch puzzle awards XP once");
solvedTorch.player.x=6;solvedTorch.player.y=5;
solvedTorch.context.reconcileSequenceTorchOccupants();
solvedTorch.player.x=5;solvedTorch.player.y=5;
assert.equal(solvedTorch.context.triggerSequenceTorch(solvedTorch.player,true),false);
assert.equal(solvedTorch.context.score,650,"Completed puzzle never pays repeated score");
assert.equal(solvedTorch.getRewards(),1,"Completed puzzle never duplicates XP");

// Compose both actual campaign wrappers, in bootstrap order, around the
// canonical torch owner. A direct call to the owner alone missed lost intent.
const proceduralSource=read("arcade/lost-sizzler/js/v10-42-procedural-overhaul.js");
function movementWrapper(source,endMarker){
  const start=source.indexOf('if(typeof movementTriggers==="function"){');
  const end=source.indexOf(endMarker,start);
  assert.ok(start>=0&&end>start,"The real movement wrapper must be extractable");
  return source.slice(start,end);
}
const proceduralWrapper=movementWrapper(proceduralSource,'if(typeof renderShop==="function"){');
const campaignWrapper=movementWrapper(campaignSource,'if(typeof updateFloorObjective==="function"){');
assert.ok(bootstrap.indexOf("v10-42-procedural-overhaul.js")<bootstrap.indexOf("v10-42-five-depth-campaign.js"));
const composedTorch=torchReentryCase();
const composedRun={floor:4,v142ClaimedDomains:[]};
const guardedKey={id:"test-bound-key",kind:"key",active:true,x:5,y:5,lockedByEnemyId:"test-guardian"};
composedTorch.hostState.items=[guardedKey];
composedTorch.hostState.enemies=[{id:"test-guardian",alive:true}];
const deliveredIntent=[];
const keyVisibility=[];
Object.assign(composedTorch.context,{
  currentHost:()=>composedTorch.hostState,currentRun:()=>composedRun,
  floorNumber:r=>r.floor,domainForFloor:()=>null,globalKeyCount:()=>0,
  guardianAliveFor:()=>true,announce(){},CFG:{keyTarget:3},
  movementTriggers(player,deliberate=false){
    deliveredIntent.push(deliberate);keyVisibility.push(guardedKey.active);
    return composedTorch.context.triggerSequenceTorch(player,deliberate);
  }
});
vm.runInContext(proceduralWrapper,composedTorch.context,{filename:"procedural-overhaul::movement-wrapper"});
vm.runInContext(campaignWrapper,composedTorch.context,{filename:"five-depth-campaign::movement-wrapper"});
composedTorch.player.x=6;composedTorch.context.reconcileSequenceTorchOccupants();
composedTorch.player.x=5;composedTorch.context.movementTriggers(composedTorch.player,true);
assert.equal(composedTorch.z.progress,1,"Both wrappers must preserve deliberate entry, even for a Warden-bound key");
assert.equal(keyVisibility.at(-1),false,"A bound key remains hidden during delegated movement");
assert.equal(guardedKey.active,true,"A bound key is restored after delegation");
composedTorch.context.movementTriggers(composedTorch.player,true);
assert.equal(composedTorch.z.progress,1,"Stationary repeat cannot relight a pad");
composedTorch.player.x=7;composedTorch.context.movementTriggers(composedTorch.player,false);
assert.equal(composedTorch.z.progress,1,"Passive movement must not light a pad");
composedTorch.context.reconcileSequenceTorchOccupants();
composedTorch.player.x=6;composedTorch.context.reconcileSequenceTorchOccupants();
for(const [x,y] of [[7,5],[5,7],[3,5]]){
  composedTorch.player.x=x;composedTorch.player.y=y;
  composedTorch.context.movementTriggers(composedTorch.player,true);
}
assert.deepEqual(deliveredIntent,[true,true,false,true,true,true]);
assert.equal(composedTorch.z.solved,true,"Composed movement must solve the torch sequence");
assert.equal(composedTorch.context.score,650);
assert.equal(composedTorch.getRewards(),1);
composedTorch.context.movementTriggers(composedTorch.player,true);
assert.equal(composedTorch.context.score,650,"Composed movement cannot duplicate rewards");
assert.equal(composedTorch.getRewards(),1);

assert.doesNotMatch(gameplaySource,/puzzleTorch[\s\S]{0,240}activateSequenceTorch/,"player projectiles must never activate sequence torches");
assert.match(gameplaySource,/punishmentAlive=.*torch-fail-/,"torch puzzle failure punishment must be capped while an existing punishment enemy is alive");
assert.match(gameplaySource,/TORCH SEQUENCE PUZZLE[\s\S]*Only your footsteps count/,"entering the torch room must explain the player-only interaction");
assert.match(renderSource,/TORCH — \$\{lit\?"LIT":"UNLIT"\}/,"torch labels must show lit/unlit status while the room guidance explains footsteps");
assert.match(systemsSource,/weightBridgeSwitch:true/,"the far side of the trick bridge must contain a dedicated shoot-only rebuild switch");
assert.match(systemsSource,/r114TrickTreatReward\s*=\s*true|r114TrickTreatReward\s*:\s*true/,"the far side bridge cache must be marked as the upgraded Trickster reward");
assert.match(gameplaySource,/function bridgeStashedItems\(b\)/,"bridge collapse must own the dropped-stash theft transaction");
assert.match(gameplaySource,/bridgeThief:true/,"crossing the bridge must create a distinct Dungeon Thief target");

// P0 thief AI and post-theft minimap tracking: execute the real existing
// enemy AI module on a deterministic two-room corridor with an ordinary door.
const thiefAiSource=read("arcade/lost-sizzler/js/ai.js");
function thiefRouteCase({locked=false,distant=false}={}){
  const map=Array.from({length:34},()=>Array(34).fill(1));
  for(let y=1;y<=9;y++)for(let x=1;x<=9;x++)map[y][x]=0;
  for(let x=1;x<=9;x++)map[4][x]=1;
  map[4][5]=0;
  const WTest={
    roomAt:(_world,x,y)=>y<=3?0:y>=5?1:-1,
    sameRoom:(_world,a,b)=>a.y<=3&&b.y<=3||a.y>=5&&b.y>=5,
    doorAt:(host,x,y)=>(host.doors||[]).find(door=>door.x===x&&door.y===y)||null,
    walkable:(grid,x,y,host)=>grid[y]?.[x]===0&&
      !(host.doors||[]).some(door=>door.x===x&&door.y===y&&!door.open)
  };
  const windowTest={CCG_CONFIG:C,CCGWorld:WTest,CCGSystems:{inSanctuary:()=>false}};
  const context=vm.createContext({window:windowTest,performance:{now:()=>0},console});
  vm.runInContext(thiefAiSource,context,{filename:"ai.js::bridge-thief",timeout:3000});
  const thief={id:"bridge-thief-f5",kind:"ambusher",bridgeThief:true,alive:true,
    x:5,y:2,hp:15,maxHp:15,moveCooldown:0,attackCooldown:0,chargeCooldown:0,
    facing:{x:1,y:0},aiState:"idle",moveSpeedScale:.82};
  const player={id:"P1",x:distant?30:5,y:distant?30:2,health:10};
  const hostState={enemies:[thief],doors:[{x:5,y:4,type:"room",locked,open:false}],enteredRoomIds:[0]};
  const worldState={map,rooms:[{id:0},{id:1}],graph:[[1],[0]]};
  let attacks=0,overlap=false;
  const visited=new Set(),initial=windowTest.CCGAI.simulationEligibleForTest(thief,worldState,[player],new Set([0]));
  for(let i=0;i<80;i++){
    windowTest.CCGAI.stepEnemies(hostState,map,[player],600,{
      melee(){attacks++},shoot(){attacks++}
    },worldState);
    visited.add(thief.y>=5?1:0);
    if(thief.x===player.x&&thief.y===player.y)overlap=true;
  }
  return{thief,player,hostState,visited,attacks,overlap,initial};
}
const crossingThief=thiefRouteCase();
assert.equal(crossingThief.initial,true,"Thief must remain in the simulation beyond the local room");
assert.ok(crossingThief.visited.has(0)&&crossingThief.visited.has(1),
  "Fleeing thief must cross a real ordinary unlocked door and move between rooms");
assert.equal(crossingThief.hostState.doors[0].open,true,"Thief opens an unlocked room door");
assert.equal(crossingThief.attacks,0,"Thief must flee instead of attacking");
assert.equal(crossingThief.overlap,false,"Thief cannot step onto player");
assert.equal(crossingThief.thief.aiState,"flee","Thief must retain fleeing state");
const lockedThief=thiefRouteCase({locked:true});
assert.equal(lockedThief.hostState.doors[0].open,false,"Thief may not unlock an actual locked gate");
assert.equal(lockedThief.visited.has(1),false,"Locked route cannot be bypassed");
assert.equal(lockedThief.attacks,0);
assert.equal(lockedThief.overlap,false);
const distantThief=thiefRouteCase({distant:true});
assert.equal(distantThief.initial,true,"Distant thief remains eligible for global simulation");
assert.equal(distantThief.attacks,0);

// P0 thief collision: actual CCGAI.passable must honour the special bridge
// even when the underlying floor map reports ordinary open terrain.
const thiefPassableStart=thiefAiSource.indexOf("  function passable(e,host,map,x,y,world,allowPlayerGoal=false){");
const thiefPassableEnd=thiefAiSource.indexOf("  function stageUnenteredEnemies(",thiefPassableStart);
assert.ok(thiefPassableStart>=0&&thiefPassableEnd>thiefPassableStart,
  "Current authoritative AI passability owner must exist");
const thiefPassableSource=thiefAiSource.slice(thiefPassableStart,thiefPassableEnd);
const bridgePathMap=Array.from({length:9},()=>Array(9).fill(0));
const bridgePathHost={weightBridge:{collapsed:true,rebuilt:false,
  pitTiles:[{x:4,y:4}],bridgeTiles:[{x:5,y:4}]}};
const thiefActor={id:"bridge-thief-f5",bridgeThief:true,x:3,y:4,alive:true};
const unrelatedActor={id:"ordinary",bridgeThief:false,x:3,y:4,alive:true};
const pathContext=vm.createContext({
  W:{walkable:(map,x,y)=>map[y]?.[x]===0,roomAt:()=>0},
  occupied:()=>false,occupiedByPlayer:()=>false,
  window:{CCGSystems:{inSanctuary:()=>false}},
  roomEntered:()=>true,clearOfUnenteredDoor:()=>true,stalkerDoor:()=>null
});
vm.runInContext(thiefPassableSource+";this.pitPassable=passable;",pathContext,
  {filename:"ai.js::bridge-thief-special-collision",timeout:1000});
const canThief=(actor,x,y)=>pathContext.pitPassable(
  actor,bridgePathHost,bridgePathMap,x,y,{},false);
assert.equal(canThief(thiefActor,4,4),false,
  "The Dungeon Thief may never flee into a permanently impassable bridge pit");
assert.equal(canThief(thiefActor,5,4),false,
  "The Dungeon Thief may not cross a collapsed span before the switch is shot");
assert.equal(canThief(thiefActor,3,5),true,
  "Ordinary accessible floor remains available for the thief's escape");
assert.equal(canThief(unrelatedActor,4,4),true,
  "The thief's bridge-specific AI guard must not change unrelated enemy collision");
bridgePathHost.weightBridge.collapsed=false;
bridgePathHost.weightBridge.rebuilt=true;
assert.equal(canThief(thiefActor,4,4),false,
  "Rebuilding cannot make the permanent pit safe");
assert.equal(canThief(thiefActor,5,4),true,
  "Rebuilding must release the span for the thief's existing flee path");

const radarThiefStart=renderSource.indexOf("function radarBridgeThief(hostState){");
const radarThiefEnd=renderSource.indexOf("function renderRadarPanel(p){",radarThiefStart);
assert.ok(radarThiefStart>=0&&radarThiefEnd>radarThiefStart,"Real minimap thief selector must exist");
const radarThiefContext=vm.createContext({});
vm.runInContext(renderSource.slice(radarThiefStart,radarThiefEnd),radarThiefContext,
  {filename:"game-render.js::bridge-thief-radar",timeout:3000});
const thiefMarkerEnemy={id:"bridge-thief-f5",bridgeThief:true,alive:true,x:12,y:13};
const thiefHost={weightBridge:{crossed:true,collapsed:true,thiefId:thiefMarkerEnemy.id},
  enemies:[thiefMarkerEnemy]};
assert.equal(radarThiefContext.radarBridgeThief(thiefHost)?.id,thiefMarkerEnemy.id);
// Shooting the bridge switch sets collapsed=false while the thief is still
// roaming. Tracking must continue until that specific thief is defeated.
const rebuiltBridgeHost={...thiefHost,weightBridge:{...thiefHost.weightBridge,
  collapsed:false,rebuilt:true,stabilized:true}};
assert.equal(radarThiefContext.radarBridgeThief(rebuiltBridgeHost)?.id,thiefMarkerEnemy.id,
  "Rebuilding the bridge must not hide the still-living thief");

assert.equal(radarThiefContext.radarBridgeThief({...thiefHost,
  weightBridge:{...thiefHost.weightBridge,crossed:false}}),null,"No advance reveal before theft");
assert.equal(radarThiefContext.radarBridgeThief({...thiefHost,
  weightBridge:{...thiefHost.weightBridge,thiefDefeated:true}}),null,"Defeat removes marker");
assert.equal(radarThiefContext.radarBridgeThief({...thiefHost,
  enemies:[{...thiefMarkerEnemy,alive:false}]}),null,"Dead thief cannot retain marker");
thiefMarkerEnemy.x=19;thiefMarkerEnemy.y=21;
assert.equal(radarThiefContext.radarBridgeThief(thiefHost)?.x,19,"Marker tracks real actor X");
assert.equal(radarThiefContext.radarBridgeThief(thiefHost)?.y,21,"Marker tracks real actor Y");
assert.match(renderSource,/radarCtx\.fillText\("T",x,y\+\.25\)/,
  "Radar must draw a recognisable T for tracked thief");

assert.match(gameplaySource,/function ensureBridgeSwitchAmmo\(p,b\)[\s\S]*bridge-emergency-weapon[\s\S]*bridge-emergency-ammo/,"the far-side switch must provide both firearm and ammo failsafes when needed");
assert.match(gameplaySource,/TRICK! THE BRIDGE COLLAPSES/,"successful empty-handed crossing must trigger the trick rather than stabilising the old bridge");
assert.match(gameplaySource,/BRIDGE SWITCH — SHOOT IT/,"the rebuild mechanism must explain that it is a projectile switch");
assert.match(localRuntimeSource,/function recoverBridgeThiefStash\(e=null,attacker=p1\)/,"the thief kill and deferred-retry path must share the canonical stolen-item recovery owner");
assert.match(localRuntimeSource,/PGR\.inventoryCanAdd\(player,item\)&&PGR\.inventoryAdd\(player,item\)/,"recovered stolen items must return through canonical inventory stack rules");
assert.match(localRuntimeSource,/bridgeRecovered:true/,"recoverable overflow stacks must preserve their original item identity on an accessible unoccupied floor tile");
assert.match(localRuntimeSource,/if\(e\.bridgeThief\)recoverBridgeThiefStash/,"defeating the Dungeon Thief must actually execute the recovery transaction");
assert.match(coreSource,/TRICKSTER BRIDGE — Find and kill the Dungeon Thief/,"the quest panel must explicitly direct the player to recover the stolen stash");
assert.match(renderSource,/BRIDGE COLLAPSED — SHOOT THE SWITCH/,"collapsed bridge state must be visible in-world");
assert.match(renderSource,/BRIDGE RESTORED — HUNT THE THIEF/,"rebuilt bridge state must lead the player into the thief hunt");
assert.match(bootstrap,/v10-42-r115-floor-trials\.js","CCGLostSizzlerV142R115FloorTrials"/,"R115 floor trials must load through the ordered canonical bootstrap");
for(const [floor,id] of [[6,"tape-relays"],[7,"crypt-braziers"],[8,"undercroft-lockdown"],[9,"timed-lockdown"],[11,"coolant-valves"],[13,"high-score-hunt"],[14,"crt-sequence"]]){
  assert.match(floorTrials,new RegExp(`${floor}:Object\\.freeze\\(\\{id:"${id}"`),`Floor ${floor} must own its distinct R115 trial identity`)
}
assert.match(floorTrials,/target:10/,"Floor 7 crypt trial must require all ten braziers");
assert.match(floorTrials,/!W\.walkable\(worldState\.map,x,y,hostState\)/,"mandatory trial nodes must reject canonically unwalkable cells, including blocking decor");
assert.match(floorTrials,/addSupplies\(worldState,hostState,runState,"torch",4,"crypt-torch",trial\.nodes\)/,"the ten-brazier trial must guarantee enough trial torches to avoid a resource softlock");
assert.match(floorTrials,/addSupplies\(worldState,hostState,runState,"ammo",2,"coolant-ammo",points\)/,"the coolant-valve trial must provide emergency ammunition");
assert.match(floorTrials,/addSupplies\(worldState,hostState,runState,"ammo",2,"crt-ammo",points\)/,"the CRT sequence must provide emergency ammunition");
assert.match(floorTrials,/const existing=\(host\.enemies\|\|\[\]\)\.some\(e=>e\.alive&&String\(e\.id\|\|""\)\.startsWith\("crt-sequence-fail-"\)\)/,"CRT wrong-order punishment must detect an existing live guard");
assert.match(floorTrials,/if\(!existing&&typeof spawnPuzzleAmbush==="function"\)spawnPuzzleAmbush\(sw\.roomId,player,1,"crt-sequence-fail"\)/,"CRT wrong-order punishment must spawn only when no live guard exists");
assert.match(floorTrials,/if\(!done\)\{if\(hostState\.objective\)hostState\.objective\.complete=false;hostState\.exitOpen=false;return false\}/,"unfinished required trials must keep the floor exit sealed");
assert.match(floorTrials,/FLOOR TRIAL: \$\{trialText\(hostState\)\}/,"the mission owner must surface live trial progress");
assert.match(floorTrials,/r115TrialReward:true/,"completed authored trials must award a high-tier Trial Cache");
assert.match(floorTrials,/score\+=1000/,"completed authored trials must also award a meaningful score bonus");
assert.match(floorTrials,/ACTIVE TORCH REQUIRED/,"crypt braziers must visually explain the required interaction");
assert.match(floorTrials,/FORGE VALVE \$\{sw\.r115TrialIndex\+1\} — \$\{sw\.toggled\?"OPEN":"SHOOT"\}/,"forge valves must visually instruct the player to shoot them");
assert.match(floorTrials,/MIRROR SEAL \$\{sw\.r115TrialIndex\+1\} — \$\{sw\.toggled\?"SEALED":"SHOOT"\}/,"mirror seals must show their number and interaction");


for(const html of [canonical,alias]){
  assert.match(html,/fifteen procedural floors/i,"public metadata must advertise the fifteen-floor campaign");
  assert.match(html,/15-FLOOR RUN/,"public menu must advertise the fifteen-floor run");
}

// Engine-first acceptance guard: exercise actual world + placement + trial
// modules across every bespoke R115 floor, rather than only matching source.
const generatedRuntime=vm.createContext({window:{},console});
for(const owner of ["config","world","progression","systems","v10-42-r115-floor-trials"]){
  vm.runInContext(read("arcade/lost-sizzler/js/"+owner+".js"),generatedRuntime,{filename:owner+".js"});
}
const generatedWorld=generatedRuntime.window.CCGWorld;
const generatedSystems=generatedRuntime.window.CCGSystems;
let generatedTrialSamples=0;
for(const floor of [6,7,8,9,11,13,14]){
  for(let sample=0;sample<4;sample++){
    const seed="ccg-engine-trial-guard-20261009-"+floor+"-"+sample;
    const world=generatedWorld.generate(seed);
    const host=generatedWorld.createHostState(world);
    generatedSystems.decorate(world,host,{floor,seed,stats:{}});
    const trial=host.floorTrial;
    assert.ok(trial,"A required authored floor trial must not silently disappear: "+seed);
    if([6,7,11,14].includes(floor)){
      assert.equal(trial.nodes.length,trial.target,"Full objective-node count must spawn: "+seed);
      const used=new Set();
      for(const node of trial.nodes){
        const at=node.x+","+node.y;
        assert.ok(!used.has(at),"Trial nodes must never share a cell: "+seed);
        used.add(at);
        assert.ok(generatedWorld.walkable(world.map,node.x,node.y,host),"Trial node must be walkable: "+seed);
        assert.equal(generatedWorld.roomAt(world,node.x,node.y),node.roomId,"Trial room identity must match the map: "+seed);
      }
    }
    if(floor===7)assert.ok(host.items.some(item=>item.r115TrialSupply&&item.kind==="torch"),"Crypt must supply usable torches: "+seed);
    if([11,14].includes(floor))assert.ok(host.items.some(item=>item.r115TrialSupply&&item.kind==="ammo"),"Shoot-only trials require ammo: "+seed);
    if(floor===8){
      assert.equal(host.arenas.length,0,"Cancelled arena must not return on Floor 8: "+seed);
      assert.equal(trial.kind,"undercroft-lockdown","Solo Floor 8 trial must use its dedicated timed lockdown: "+seed);
      assert.ok(host.timedRooms.some(room=>room.id===trial.sourceId),"Floor 8 timed lockdown source must exist: "+seed);
    }
    if(floor===9)assert.ok(host.timedRooms.some(room=>room.id===trial.sourceId),"Timed trial source must exist: "+seed);
    if(floor===13){
      assert.equal(trial.enemyIds.length,trial.target,"Warden hunt must mark every target: "+seed);
      for(const id of trial.enemyIds)assert.ok(host.enemies.some(enemy=>enemy.id===id&&enemy.alive),"Marked Warden must be alive and present: "+seed);
    }
    generatedTrialSamples++;
  }
}
assert.equal(generatedTrialSamples,28,"Exercise all seven authored trial floors across four seeds each.");

// P0: approach every mandatory generator after ordinary room doors are opened.
// This tests structural reachability, not actual owner-save/door interactions.
const generatorAdjacency=[[1,0],[-1,0],[0,1],[0,-1]];
function generatorWalkRegion(worldState,hostState){
  const queue=[worldState.start],visited=new Set([worldState.start.x+","+worldState.start.y]);
  for(let index=0;index<queue.length;index++){
    const current=queue[index];
    for(const [dx,dy] of generatorAdjacency){
      const x=current.x+dx,y=current.y+dy,key=x+","+y;
      if(visited.has(key)||!generatedWorld.playerWalkable(worldState.map,x,y,hostState))continue;
      visited.add(key);queue.push({x,y});
    }
  }
  return visited;
}
function generatorHasAdjacentApproach(generator,visited){
  return generatorAdjacency.some(([dx,dy])=>visited.has((generator.x+dx)+","+(generator.y+dy)));
}
let checkedGeneratorFloors=0;
for(const floor of [2,5,9,12]){
  for(let index=0;index<2;index++){
    const seed="ccg-p0-generator-route-20261015-"+floor+"-"+index;
    const worldState=generatedWorld.generate(seed),hostState=generatedWorld.createHostState(worldState);
    generatedSystems.decorate(worldState,hostState,{floor,seed,stats:{}});
    assert.equal(hostState.objective?.type,"generators","The sampled floor must require generators: "+seed);
    assert.equal(hostState.generators.length,C.dungeon.generatorCount,"All three generators must be placed: "+seed);
    assert.equal(hostState.objective.target,hostState.generators.length,"Objective target must match actual generators: "+seed);
    const openHost={...hostState,doors:(hostState.doors||[]).map(door=>door.type==="room"?{...door,open:true,locked:false}:door)};
    const reachable=generatorWalkRegion(worldState,openHost);
    for(const generator of hostState.generators){
      assert.ok(generatorHasAdjacentApproach(generator,reachable),"Generator has no attack approach after ordinary doors open: "+seed+" "+generator.id);
    }
    if(floor===2&&index===0){
      // Negative control: artificially surrounded generator must be rejected.
      const generator=hostState.generators[0];
      const surround=generatorAdjacency.map(([dx,dy],n)=>({id:"route-block-"+n,x:generator.x+dx,y:generator.y+dy}));
      const sealed={...openHost,blockingDecor:[...(openHost.blockingDecor||[]),...surround]};
      assert.equal(generatorHasAdjacentApproach(generator,generatorWalkRegion(worldState,sealed)),false,"Reachability test must reject a deliberately sealed generator");
    }
    checkedGeneratorFloors++;
  }
}
assert.equal(checkedGeneratorFloors,8,"Sample four generator-objective floors twice each.");

// P0 Floor 5: real threshold door/animation and generator damage owners.
// Scripted walking routes; NOT proof of natural combat, UI input or owner save.
const f5DoorStart=gameplaySource.indexOf("function beginDoorOpening(");
const f5DoorEnd=gameplaySource.indexOf("function chestScoreReward(",f5DoorStart);
const f5GenStart=gameplaySource.indexOf("function damageGenerator(g,power,p){");
const f5GenEnd=gameplaySource.indexOf("function hitStalker(",f5GenStart);
assert.ok(f5DoorStart>=0&&f5DoorEnd>f5DoorStart&&f5GenStart>=0&&f5GenEnd>f5GenStart,
  "Extract real door and generator owners for scripted route regression");
const f5LootStart=gameplaySource.indexOf("function r422ForbiddenLootCell(");
const f5LootEnd=gameplaySource.indexOf("function bossRewardCell(",f5LootStart);
const f5NpcStart=gameplaySource.indexOf("function r417NpcAt(");
const f5NpcEnd=gameplaySource.indexOf("function r417BumpNpc(",f5NpcStart);
assert.ok(f5LootStart>=0&&f5LootEnd>f5LootStart&&f5NpcStart>=0&&f5NpcEnd>f5NpcStart);
const f5Owners=gameplaySource.slice(f5DoorStart,f5DoorEnd)+
  gameplaySource.slice(f5GenStart,f5GenEnd)+gameplaySource.slice(f5LootStart,f5LootEnd)+
  gameplaySource.slice(f5NpcStart,f5NpcEnd);
const f5Dirs=[[1,0],[-1,0],[0,1],[0,-1]],f5Key=(x,y)=>x+","+y;
let f5Routes=0,f5DoorCount=0;
for(let sample=0;sample<12;sample++){
  const seed="ccg-owner-natural-route-floor5-20261015-"+sample;
  let runState={floor:5,seed,stats:{generators:0}};
  const worldState=generatedWorld.generate(seed+"-F5");
  let hostState=generatedWorld.createHostState(worldState);
  generatedSystems.decorate(worldState,hostState,runState);
  assert.equal(hostState.generators.length,3,"Required generators remain exactly three");
  let clock=1000;
  const player={id:"P1",x:worldState.start.x,y:worldState.start.y,
    health:25,bronzeKeys:0};
  const context=vm.createContext({
    host:hostState,world:worldState,run:runState,
    W:generatedWorld,SYS:generatedSystems,PGR:generatedRuntime.window.CCGProgression,
    p1:player,stats:{generators:0,doors:0,secrets:0},score:0,mode:"playing",
    explored:new Map([[player.id,new Set()]]),P:{orange:"#ff0"},
    performance:{now:()=>clock},S:{sfx(){}},showToast(){},updateQuests(){},floatText(){}
  });
  vm.runInContext(f5Owners,context,{filename:"game-play.js::Floor5-owner-route",timeout:3000});
  const gate=hostState.doors.find(d=>d.type==="room"&&!d.locked);
  assert.ok(gate,"Every generated Floor 5 path should have a room threshold");
  gate.locked=true;
  assert.equal(context.tryDoor(player,gate.x,gate.y),false,
    "Locked room gate must reject movement");
  assert.equal(gate.locked,true);
  assert.notEqual(gate.open,true);
  gate.locked=false;
  let openings=0;
  for(let index=0;index<3;index++){
    const generator=hostState.generators[index],start=f5Key(player.x,player.y);
    const queue=[{x:player.x,y:player.y}],seen=new Set([start]),prev=new Map();
    let adjacent=null;
    for(let q=0;q<queue.length;q++){
      const cell=queue[q];
      if(Math.abs(cell.x-generator.x)+Math.abs(cell.y-generator.y)===1){
        adjacent=cell;break;
      }
      for(const[dx,dy]of f5Dirs){
        const x=cell.x+dx,y=cell.y+dy,key=f5Key(x,y);
        if(seen.has(key)||worldState.map[y]?.[x]!==0||
          generatedWorld.generatorAt(hostState,x,y)||
          (hostState.blockingDecor||[]).some(d=>d.x===x&&d.y===y&&!d.destroyed))continue;
        const door=generatedWorld.doorAt(hostState,x,y);
        if(door&&(door.type!=="room"||door.locked))continue;
        seen.add(key);prev.set(key,f5Key(cell.x,cell.y));queue.push({x,y});
      }
    }
    assert.ok(adjacent,seed+" "+generator.id+" requires an accessible attack approach");
    const steps=[];
    for(let node=f5Key(adjacent.x,adjacent.y);node!==start;node=prev.get(node)){
      assert.ok(node,"Route predecessor must return to player position");
      const[x,y]=node.split(",").map(Number);steps.push({x,y});
    }
    steps.reverse();
    for(const tile of steps){
      const door=generatedWorld.doorAt(hostState,tile.x,tile.y);
      if(door&&!door.open){
        assert.equal(context.tryDoor(player,tile.x,tile.y),false,
          "An unopened room door must initiate an animation");
        assert.equal(door.opening,true);
        clock+=1200;context.updateDoors();openings++;
        assert.equal(door.open,true,"Actual door owner must complete opening");
      }
      if(door)assert.equal(context.tryDoor(player,tile.x,tile.y),true);
      assert.equal(generatedWorld.playerWalkable(worldState.map,tile.x,tile.y,hostState),true,
        "All planned steps must be valid against real player collision");
      player.x=tile.x;player.y=tile.y;
    }
    assert.equal(Math.abs(player.x-generator.x)+Math.abs(player.y-generator.y),1,
      "Player should attack from a neighbouring square");
    context.damageGenerator(generator,generator.hp,player);
    assert.equal(generator.alive,false,"Actual generator damage function defeats target");
    assert.equal(context.stats.generators,index+1);
    assert.equal(runState.stats.generators,index+1);
    assert.equal(context.score,700*(index+1),"No duplicate generator reward");
    assert.equal(hostState.objective.complete,index===2,
      "Objective must not complete at 2/3 or before");
    if(sample===0&&index===1){
      context.host=JSON.parse(JSON.stringify(hostState));
      context.run=JSON.parse(JSON.stringify(runState));
      hostState=context.host;runState=context.run;
      assert.equal(hostState.generators.filter(g=>!g.alive).length,2);
      assert.equal(hostState.objective.complete,false);
    }
  }
  assert.ok(openings>0,seed+" must traverse doors initially closed");
  assert.equal(player.bronzeKeys,0,"Mandatory generators cannot demand bronze keys");
  assert.equal(hostState.exitOpen,false,"Floor exit still requires collected Exit Sigil");
  assert.ok(hostState.doors.filter(d=>d.sigilGate).every(d=>!d.locked),
    "Final generator must open the Sigil route, not bypass Sigil pickup");
  f5DoorCount+=openings;
  f5Routes++;
}
assert.equal(f5Routes,12);
assert.ok(f5DoorCount>=12);




// P0 bridge emergency supplies: execute the original live pickup-spawn
// owner against actual stolen-item flood fill rather than trusting terrain
// near the far-side switch. The original code spawned items across a sealed
// gap (3,4) while the hero was stranded on the opposite side (7,4).
const bridgeSupplyStart=gameplaySource.indexOf("function ensureBridgeSwitchAmmo(p,b){");
const bridgeSupplyEnd=gameplaySource.indexOf("function weightBridgeBlocks(",bridgeSupplyStart);
const bridgeCellsStart=localRuntimeSource.indexOf("function bridgeThiefRecoveryCells(");
const bridgeCellsEnd=localRuntimeSource.indexOf("function recoverBridgeThiefStash(",bridgeCellsStart);
assert.ok(bridgeSupplyStart>=0&&bridgeSupplyEnd>bridgeSupplyStart&&bridgeCellsStart>=0&&bridgeCellsEnd>bridgeCellsStart,
  "Canonical bridge emergency and accessible recovered-item owners must exist");
const bridgeSupplyCode=gameplaySource.slice(bridgeSupplyStart,bridgeSupplyEnd);
const bridgeReachCode=localRuntimeSource.slice(bridgeCellsStart,bridgeCellsEnd);
function emergencySupplyCase({blockLeft=true,blockNorth=true,blockSouth=true,withLoot=true,fill=false,oneSafe=false}={}){
  const map=Array.from({length:9},()=>Array(9).fill(1));
  for(const [x,y] of [[7,4],[6,4],[7,5],[6,5],[3,4]])map[y][x]=0;
  if(!blockLeft)map[4][5]=0;
  if(!blockNorth)map[3][4]=0;
  if(!blockSouth)map[5][4]=0;
  if(fill){map[4][6]=1;map[5][6]=1;map[5][7]=1}
  if(oneSafe)map[5][6]=1;
  const deliveries=[];
  const player={id:"P1",x:7,y:4,weapon:null,firearmUnlocked:false,mana:0},
    bridge={switchPos:{x:4,y:4},collapsed:true,rebuilt:false,pitTiles:[{x:5,y:4}],bridgeTiles:[{x:5,y:4}]},
    hostState={items:withLoot?[{id:"standing-loot",x:6,y:4,active:true,kind:"potion"}]:[],
      enemies:[],generators:[],chests:[],deathCaches:[],switches:[],shrines:[],shops:[],doors:[],revision:0},
    ctx=vm.createContext({host:hostState,world:{map},p1:player,Date,SYS:generatedSystems,localPlayers:()=>[player],
      W:{walkable:(m,x,y)=>m[y]?.[x]===0,playerWalkable:(m,x,y)=>m[y]?.[x]===0},
      S:{sfx(){}},showToast(){},onCollected:entry=>deliveries.push(entry)});
  vm.runInContext(bridgeReachCode+";"+bridgeSupplyCode,ctx,{timeout:1200});
  ctx.ensureBridgeSwitchAmmo(player,bridge);
  return{hostState,player,bridge,map,deliveries,items:hostState.items.filter(i=>i.r114BridgeEmergency)};
}
const emergency=emergencySupplyCase();
assert.equal(emergency.items.length,2,"Stranded player must receive both needed emergency supplies");
assert.deepEqual(Array.from(emergency.items,i=>i.kind),["weapon","ammo"]);
assert.deepEqual(Array.from(emergency.items,i=>[i.x,i.y]),[[6,5],[7,5]],
  "Both pickups must be reachable on the player's side and not on standing loot");
assert.equal(new Set(emergency.items.map(i=>i.x+","+i.y)).size,2,
  "Two supplies must not obscure each other when two safe tiles exist");
for(const item of emergency.items)assert.notDeepEqual([item.x,item.y],[3,4],
  "An inaccessible but open square across the ruined bridge is not valid");
const noLootEmergency=emergencySupplyCase({withLoot:false});
assert.deepEqual(Array.from(noLootEmergency.items,i=>[i.x,i.y]),[[6,4],[6,5]],
  "Nearest reachable spaces take priority when existing loot does not occupy them");
const desperate=emergencySupplyCase({fill:true});
assert.equal(desperate.items.length,0,"No overlapping or player-tile pickups when every neighbouring cell is blocked");
assert.equal(desperate.deliveries.length,2,"Do not delete emergency supplies when every neighbouring cell is blocked");
assert.deepEqual(Array.from(desperate.deliveries,d=>d.item.kind),["weapon","ammo"],"Both needed supplies delivered via canonical pickup owner");
assert(desperate.deliveries.every(d=>d.collector===desperate.player.id&&d.item.r114BridgeEmergency),"Direct deliveries keep player ownership and bridge identity");
assert.equal(emergency.deliveries.length,0,"Two available tiles do not need direct delivery");
assert.equal(noLootEmergency.deliveries.length,0,"Free nearest tiles do not need direct delivery");
const oneSafeEmergency=emergencySupplyCase({oneSafe:true});
assert.deepEqual(Array.from(oneSafeEmergency.items,i=>[i.kind,i.x,i.y]),[["weapon",7,5]],"One safe location receives one supply only");
assert.deepEqual(Array.from(oneSafeEmergency.deliveries,d=>[d.item.kind,d.collector]),[["ammo",oneSafeEmergency.player.id]],"Remaining supply is delivered exactly once");
assert.equal(desperate.hostState.revision,1,"Emergency supply generation refreshes the world once");

// P0 bridge death escape: a player who dies on the far side after the
// Trickster Bridge collapses respawns at the floor entrance, unable to fire
// the far-side rebuild switch. Run the actual repair owner from source so
// the thief, dropped Flask, death cache and player progress remain recoverable.
const bridgeRepairStart=gameplaySource.indexOf("function restoreWeightBridgeAfterRespawn(){");
const bridgeRepairEnd=gameplaySource.indexOf("function weightBridgeBlocks(",bridgeRepairStart);
const deathDamageStart=gameplaySource.indexOf("function hurtPlayer(");
const deathDamageEnd=gameplaySource.indexOf("const canonicalPlayerDamage=",deathDamageStart);
assert.ok(bridgeRepairStart>=0&&bridgeRepairEnd>bridgeRepairStart&&deathDamageStart>=0&&deathDamageEnd>deathDamageStart,
  "Bridge respawn guard and canonical player-death owner must exist");
const deathCode=gameplaySource.slice(deathDamageStart,deathDamageEnd);
assert.ok(deathCode.indexOf("if(penalty.gameOver)")>=0&&
  deathCode.indexOf("const bridgeRepaired=restoreWeightBridgeAfterRespawn();")>deathCode.indexOf("if(penalty.gameOver)")&&
  deathCode.indexOf("const bridgeRepaired=restoreWeightBridgeAfterRespawn();")<deathCode.indexOf('mode="respawning"'),
  "Bridge recovery must occur after the continuing-run check but before teleporting player to floor entrance");
assert.match(deathCode,/bridgeRepaired\?" The Trickster Bridge has rebuilt after your death/,
  "Death confirmation must explain how the stranded Flask, thief and death cache remain reachable");
const bridgeRepairCode=gameplaySource.slice(bridgeRepairStart,bridgeRepairEnd);
function bridgeDeathCase(state={}){
  const bridge={id:"weight-bridge",crossed:true,collapsed:true,rebuilt:false,stabilized:false,
    crossingPlayer:"P1",switchId:"bridge-rebuild",thiefId:"bridge-thief-f5",thiefDefeated:false,
    stolenItems:[{id:"dropped-flask",carriedItem:{kind:"banishment",qty:1}}],...state};
  const hostState={weightBridge:bridge,revision:9,
    switches:[{id:"bridge-rebuild",weightBridgeSwitch:true,active:true,toggled:false},
      {id:"unrelated-switch",active:true,toggled:false}]};
  const context=vm.createContext({host:hostState});
  vm.runInContext(bridgeRepairCode+";this.repairBridge=restoreWeightBridgeAfterRespawn;",context,{timeout:1000});
  return{context,hostState,bridge,repair:()=>context.repairBridge()};
}
const collapsedDeath=bridgeDeathCase();
assert.equal(collapsedDeath.repair(),true,"Death must repair an unrecoverable collapsed bridge");
assert.equal(collapsedDeath.bridge.collapsed,false);
assert.equal(collapsedDeath.bridge.rebuilt,true);
assert.equal(collapsedDeath.bridge.stabilized,true);
assert.equal(collapsedDeath.bridge.crossingPlayer,null);
assert.equal(collapsedDeath.hostState.switches[0].active,false,"Far-side switch cannot demand another shot");
assert.equal(collapsedDeath.hostState.switches[0].toggled,true);
assert.equal(collapsedDeath.hostState.switches[1].active,true,"Other floor switches must remain active");
assert.equal(collapsedDeath.hostState.revision,10);
assert.equal(collapsedDeath.bridge.thiefId,"bridge-thief-f5","Repair must not despawn the stash thief");
assert.equal(collapsedDeath.bridge.thiefDefeated,false);
assert.equal(collapsedDeath.bridge.stolenItems.length,1);
assert.equal(collapsedDeath.bridge.stolenItems[0].carriedItem.kind,"banishment");
assert.equal(collapsedDeath.repair(),false,"Repeated death/recovery cannot redeploy or pay twice");
assert.equal(collapsedDeath.hostState.revision,10);
const alreadyRebuilt=bridgeDeathCase({collapsed:false,rebuilt:true,stabilized:true});
assert.equal(alreadyRebuilt.repair(),false,"Normal rebuilt bridge must remain unchanged");
assert.equal(alreadyRebuilt.hostState.switches[0].active,true);
const beforeCrossing=bridgeDeathCase({crossed:false,collapsed:false});
assert.equal(beforeCrossing.repair(),false,"Death before crossing must not complete the puzzle");
const restoredBridgeDeath=bridgeDeathCase();
restoredBridgeDeath.context.host=JSON.parse(JSON.stringify(restoredBridgeDeath.hostState));
assert.equal(restoredBridgeDeath.repair(),true,"JSON-restored collapsed bridge must be recoverable");
assert.equal(restoredBridgeDeath.context.host.weightBridge.stolenItems[0].carriedItem.kind,"banishment");
assert.equal(restoredBridgeDeath.context.host.revision,10);
const missingOldSwitch=bridgeDeathCase({switchId:"legacy-missing-switch"});
assert.equal(missingOldSwitch.repair(),true,"Older save without its switch must still restore traversability");
assert.equal(missingOldSwitch.bridge.rebuilt,true);
assert.equal(missingOldSwitch.hostState.switches[0].active,true,"Unmatched switch must not be altered");

// P0 Thief placement: thief's stolen inventory must not be locked behind
// Bronze, switch or undiscovered secret gates. Source-execute real generated
// Floor 5 world, host and SYS decoration, not a fabricated free-room map.
const thiefFnStart=gameplaySource.indexOf("function bridgeThiefCell(p,b){");
const thiefFnEnd=gameplaySource.indexOf("function bridgeStashedItems(b){",thiefFnStart);
const puzzleFnStart=gameplaySource.indexOf("function puzzleFloorCells(roomId){");
const puzzleFnEnd=gameplaySource.indexOf("function spawnPuzzleAmbush(",puzzleFnStart);
assert.ok(thiefFnStart>=0&&thiefFnEnd>thiefFnStart&&puzzleFnStart>=0&&puzzleFnEnd>puzzleFnStart);
const realThiefCode=gameplaySource.slice(puzzleFnStart,puzzleFnEnd)+"\n"+gameplaySource.slice(thiefFnStart,thiefFnEnd);
let accessibleThiefCount=0,rebuiltBridgeDestinations=0;
for(let seedIndex=0;seedIndex<35;seedIndex++){
  const seed="ccg-bridge-thief-route-"+(seedIndex*91+3)+"-F5";
  const w=generatedWorld.generate(seed),h=generatedWorld.createHostState(w),r=generatedRuntime.window.CCGProgression.makeRun();
  w.floor=5;r.floor=5;generatedSystems.decorate(w,h,r);
  // Ordinary unlocked doors are allowed to open; optional gated doors stay
  // locked, reproducing the route available without bronze or secret keys.
  for(const d of h.doors||[])if(d.type==="room"&&!d.locked){d.open=true;d.opening=false}
  for(const phase of ["ordinary","post-switch"]){
    const floorBridge={...(h.weightBridge||{}),roomId:h.weightBridge?.roomId??-100,
      collapsed:phase==="post-switch",rebuilt:false};
    const base=phase==="post-switch"?floorBridge.rewardPos:w.start;
    assert.ok(base,seed+": generated bridge must contain a far-side reward position");
    const player={id:"P1",x:base.x,y:base.y,health:8};
    const ctx=vm.createContext({world:w,host:h,W:generatedWorld,localPlayers:()=>[player],Math});
    vm.runInContext(realThiefCode+";this.pickThief=bridgeThiefCell;",ctx,{timeout:2000});
    const target=ctx.pickThief(player,floorBridge),roomId=generatedWorld.roomAt(w,target.x,target.y);
    const pit=new Set((floorBridge.pitTiles||[]).map(q=>q.x+","+q.y)),
      visited=new Set([player.x+","+player.y]),queue=[{x:player.x,y:player.y}];
    for(let i=0;i<queue.length;i++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=queue[i].x+dx,y=queue[i].y+dy,k=x+","+y;
      if(visited.has(k)||pit.has(k)||w.map[y]?.[x]!==0)continue;
      if(h.blockingDecor?.some(d=>d.x===x&&d.y===y))continue;
      if(h.generators?.some(g=>g.alive&&g.x===x&&g.y===y))continue;
      if(!generatedWorld.playerWalkable(w.map,x,y,h))continue;
      visited.add(k);queue.push({x,y})
    }
    assert.ok(visited.has(target.x+","+target.y),seed+" / "+phase+": player must reach the thief without optional keys after rebuilding the bridge");
    assert.notEqual(roomId,floorBridge.roomId,seed+" / "+phase+": thief must flee the bridge chamber");
    assert.ok(!(w.rooms[roomId]||{}).optional||
      !(h.doors||[]).some(d=>d.roomId===roomId&&d.locked&&d.type!=="room"),
      seed+" / "+phase+": thief must not hide behind an optional locked gate");
    if(phase==="post-switch")rebuiltBridgeDestinations++;
    accessibleThiefCount++;
  }
}
assert.equal(accessibleThiefCount,70,"35 generated floors × normal/post-switch reachability");
assert.equal(rebuiltBridgeDestinations,35,"All 35 bridge crossings must allow a remote reachable hideout");

// P0 bridge thief: execute the actual stolen-item recovery owner.
const bridgeStart=localRuntimeSource.indexOf("function bridgeThiefRecoveryCells(");
const bridgeEnd=localRuntimeSource.indexOf("function damageEnemy(",bridgeStart);
assert.ok(bridgeStart>=0&&bridgeEnd>bridgeStart,"Current stolen-item return owner must exist");
const bridgeSource=localRuntimeSource.slice(bridgeStart,bridgeEnd);
assert.match(gameplaySource,/recoverBridgeThiefStash\(null,p1\)/,"Live simulation must retry pending overflow");
function bridgeCase({sealed=false,occupied=false,items=["banishment"],capacity=0}={}){
  const map=Array.from({length:13},()=>Array(13).fill(sealed?1:0));if(sealed)map[5][5]=0;
  const player={id:"P1",x:5,y:5,inventory:[]},thief={id:"thief-5",x:5,y:5,alive:false,bridgeThief:true};
  const drops=items.map((kind,i)=>({id:"dropped-"+i,x:i+2,y:4,active:false,bridgeStolen:true,
    carriedItem:{kind,name:kind,qty:1}}));
  const bridge={thiefId:thief.id,collapsed:true,rebuilt:true,stolenItems:drops.map(d=>({...d,carriedItem:{...d.carriedItem}}))};
  const hostState={weightBridge:bridge,items:drops,enemies:[thief],
    generators:occupied?[{x:6,y:5,alive:true}]:[],
    chests:occupied?[{x:4,y:5,active:true}]:[],
    deathCaches:occupied?[{x:5,y:4,active:true}]:[],revision:0};
  let now=1000,ctx;
  ctx=vm.createContext({host:hostState,world:{map},p1:player,score:0,SYS:generatedSystems,
    Date:{now:()=>now},console,
    W:{walkable:(m,x,y)=>m[y]?.[x]===0,
      playerWalkable:(m,x,y,h)=>m[y]?.[x]===0&&!h.generators.some(g=>g.alive&&g.x===x&&g.y===y)},
    PGR:{inventoryCanAdd:p=>p.inventory.length<capacity&&!p.inventory.some(it=>it.kind==="banishment"),
      inventoryAdd:(p,item)=>{if(p.inventory.length>=capacity)return false;p.inventory.push({...item});return true}},
    localPlayers:()=>[ctx.p1],S:{sfx(){}},burst(){},ring(){},P:{gold:"#ffd"},
    showToast(){},updateQuests(){}});
  vm.runInContext(bridgeSource,ctx,{filename:"bridge-return",timeout:3000});
  return{ctx,bridge,thief,player,map,host:hostState,retry(){now+=800;return ctx.recoverBridgeThiefStash(null,ctx.p1)}};
}
const blockedBridge=bridgeCase({sealed:true}),firstBlocked=blockedBridge.ctx.recoverBridgeThiefStash(blockedBridge.thief,blockedBridge.player);
assert.equal(firstBlocked.pending,1,"No free tile must retain stolen ownership");
assert.equal(blockedBridge.ctx.score,750,"Thief kill bonus pays once");
assert.equal(blockedBridge.bridge.stolenItems.length,1);
assert.equal(blockedBridge.host.items.filter(x=>x.active).length,0,"Never put recovered loot under corpse/player");
assert.equal(blockedBridge.ctx.recoverBridgeThiefStash(blockedBridge.thief,blockedBridge.player),null,"Cannot duplicate thief kill");
assert.equal(blockedBridge.retry().pending,1,"Blocked room preserves pending item");
blockedBridge.map[5][6]=0;
assert.equal(blockedBridge.retry().pending,0,"Opening reachable ground releases pending stash");
assert.deepEqual([blockedBridge.host.items[0].x,blockedBridge.host.items[0].y],[6,5]);
assert.equal(blockedBridge.retry(),null,"Delivered stash cannot be reissued");
assert.equal(blockedBridge.ctx.score,750,"No duplicate bonus after retries");

const overlapBridge=bridgeCase({occupied:true,items:["potion","torch","banishment"]});
overlapBridge.ctx.recoverBridgeThiefStash(overlapBridge.thief,overlapBridge.player);
const placedBridge=overlapBridge.host.items.filter(x=>x.active);
assert.equal(placedBridge.length,3);
assert.equal(new Set(placedBridge.map(x=>x.x+","+x.y)).size,3,"Overflow stacks require unique walkable cells");
for(const row of placedBridge){
  assert.ok(row.x!==overlapBridge.player.x||row.y!==overlapBridge.player.y,"No player overlap");
  assert.ok(!overlapBridge.host.generators.some(g=>g.x===row.x&&g.y===row.y),"No generator overlap");
  assert.ok(!overlapBridge.host.chests.some(c=>c.x===row.x&&c.y===row.y),"No chest overlap");
  assert.ok(!overlapBridge.host.deathCaches.some(c=>c.x===row.x&&c.y===row.y),"No cache overlap");
}
assert.equal(overlapBridge.bridge.stolenItems.length,0);
assert.equal(overlapBridge.ctx.score,750);

// Rebuilt Trickster Bridge: ordinary terrain reports pit squares walkable,
// but the game's weightBridgeBlocks rejects them permanently. Force the thief
// to die beside the pit with a full bag and check the actual recovery owner.
const pitOverflow=bridgeCase();
pitOverflow.bridge.collapsed=false;pitOverflow.bridge.rebuilt=true;
pitOverflow.bridge.pitTiles=[{x:6,y:5}];
pitOverflow.bridge.bridgeTiles=[{x:7,y:5}];
pitOverflow.thief.x=6;pitOverflow.thief.y=5;
const rebuiltCells=pitOverflow.ctx.bridgeThiefRecoveryCells(pitOverflow.player,pitOverflow.bridge);
assert.ok(!rebuiltCells.some(q=>q.x===6&&q.y===5),
  "A permanently impassable pit must never be a stolen-item destination after repair");
assert.ok(rebuiltCells.some(q=>q.x===7&&q.y===5),
  "A repaired span remains eligible for reachable overflow loot");
const pitReturn=pitOverflow.ctx.recoverBridgeThiefStash(pitOverflow.thief,pitOverflow.player);
assert.equal(pitReturn.pending,0);
assert.equal(pitReturn.dropped,1);
const pitPickup=pitOverflow.host.items.find(row=>row.active&&row.bridgeRecovered);
assert.ok(pitPickup&&!(pitPickup.x===6&&pitPickup.y===5),
  "The stolen Flask must land on recoverable ground, never inside the permanent pit");
assert.equal(pitPickup.carriedItem.kind,"banishment");
assert.equal(pitOverflow.bridge.stolenItems.length,0);
assert.equal(pitOverflow.ctx.score,750);
assert.equal(pitOverflow.retry(),null,"Pit-safe overflow cannot be issued a second time");

const collapsedPitOverflow=bridgeCase();
collapsedPitOverflow.bridge.collapsed=true;collapsedPitOverflow.bridge.rebuilt=false;
collapsedPitOverflow.bridge.pitTiles=[{x:6,y:5}];
collapsedPitOverflow.bridge.bridgeTiles=[{x:7,y:5}];
collapsedPitOverflow.thief.x=6;collapsedPitOverflow.thief.y=5;
const collapsedCells=collapsedPitOverflow.ctx.bridgeThiefRecoveryCells(
  collapsedPitOverflow.player,collapsedPitOverflow.bridge);
assert.ok(!collapsedCells.some(q=>(q.x===6||q.x===7)&&q.y===5),
  "Before switch repair, neither the pit nor the broken bridge may receive recovered loot");
const collapsedReturn=collapsedPitOverflow.ctx.recoverBridgeThiefStash(
  collapsedPitOverflow.thief,collapsedPitOverflow.player);
assert.equal(collapsedReturn.pending,0);
assert.ok(collapsedPitOverflow.host.items.filter(row=>row.active&&row.bridgeRecovered)
  .every(row=>!(row.y===5&&(row.x===6||row.x===7))));
assert.equal(collapsedPitOverflow.ctx.score,750);

const restoredBridge=bridgeCase({sealed:true,capacity:1});
restoredBridge.player.inventory=[{kind:"potion",qty:1}];
restoredBridge.ctx.recoverBridgeThiefStash(restoredBridge.thief,restoredBridge.player);
assert.equal(restoredBridge.bridge.stolenItems.length,1);
restoredBridge.ctx.host=JSON.parse(JSON.stringify(restoredBridge.ctx.host));
restoredBridge.ctx.p1=JSON.parse(JSON.stringify(restoredBridge.ctx.p1));
restoredBridge.ctx.p1.inventory=[];
assert.equal(restoredBridge.retry().pending,0,"JSON restored inventory can receive stolen Flask");
assert.equal(restoredBridge.ctx.p1.inventory.filter(it=>it.kind==="banishment").length,1);
assert.equal(restoredBridge.ctx.host.weightBridge.stolenItems.length,0);
assert.equal(restoredBridge.retry(),null);
assert.equal(restoredBridge.ctx.score,750);

// P0 Death Stalker singleton: permanent banishment overrides duplicate
// live records, and timed-chamber IDs must follow the sole retained actor.
const makeFloorStalker=(id,alive=true)=>({id,alive,deathStalker:true,voidStalker:true});
const duplicateBanishedHost={
  enemies:[makeFloorStalker("floor-stalker-original"),makeFloorStalker("floor-stalker-duplicate",false)],
  deathStalkerId:"floor-stalker-original",defeatedDeathStalkers:[],
  timedRooms:[{id:"timed0",hunterId:"floor-stalker-duplicate",stalkerDefeated:false}]
};
const originalCanonical=duplicateBanishedHost.enemies[0];
generatedSystems.enforceDeathStalkerSingleton(duplicateBanishedHost);
assert.equal(duplicateBanishedHost.enemies.length,1,"Only one canonical Death Stalker may remain");
assert.equal(duplicateBanishedHost.enemies[0],originalCanonical,"Preserve the existing canonical actor identity");
assert.equal(originalCanonical.alive,false,"A defeated duplicate must never resurrect the canonical actor");
assert.ok(duplicateBanishedHost.defeatedDeathStalkers.includes(originalCanonical.id),"Canonical defeat must be recorded");
assert.equal(duplicateBanishedHost.deathStalkerId,originalCanonical.id);
assert.equal(duplicateBanishedHost.timedRooms[0].hunterId,originalCanonical.id,"Timed Chamber must target the retained actor");
assert.equal(duplicateBanishedHost.timedRooms[0].stalkerDefeated,true,"Timed Chamber must preserve banishment");
generatedSystems.enforceDeathStalkerSingleton(duplicateBanishedHost);
assert.equal(duplicateBanishedHost.defeatedDeathStalkers.filter(id=>id===originalCanonical.id).length,1,"Repeated reconciliation must not duplicate the defeat record");
assert.equal(duplicateBanishedHost.enemies.length,1,"Repeated reconciliation must not create an actor");

const rememberedDefeatHost={
  enemies:[makeFloorStalker("floor-stalker-original"),makeFloorStalker("floor-stalker-duplicate")],
  deathStalkerId:"floor-stalker-original",defeatedDeathStalkers:["floor-stalker-duplicate"],
  timedRooms:[{hunterId:"floor-stalker-duplicate"}]
};
generatedSystems.enforceDeathStalkerSingleton(rememberedDefeatHost);
assert.equal(rememberedDefeatHost.enemies.length,1);
assert.equal(rememberedDefeatHost.enemies[0].alive,false,"Permanent ledger must override stale living duplicate");
assert.equal(rememberedDefeatHost.timedRooms[0].hunterId,"floor-stalker-original");
assert.equal(rememberedDefeatHost.timedRooms[0].stalkerDefeated,true);

const soloLedgerHost={
  enemies:[makeFloorStalker("floor-stalker-original")],
  defeatedDeathStalkers:["floor-stalker-original"],timedRooms:[{hunterId:"floor-stalker-original"}]
};
generatedSystems.enforceDeathStalkerSingleton(soloLedgerHost);
assert.equal(soloLedgerHost.enemies[0].alive,false,"A restored living actor cannot override its banishment ledger");

const activeDoublesHost={
  enemies:[makeFloorStalker("floor-stalker-new"),makeFloorStalker("floor-stalker-original")],
  deathStalkerId:"floor-stalker-original",defeatedDeathStalkers:[],
  timedRooms:[{hunterId:"floor-stalker-new"}]
};
generatedSystems.enforceDeathStalkerSingleton(activeDoublesHost);
assert.equal(activeDoublesHost.enemies.length,1);
assert.equal(activeDoublesHost.enemies[0].id,"floor-stalker-original","Prefer the previously established canonical identity");
assert.equal(activeDoublesHost.enemies[0].alive,true,"Two active duplicates must not imply a banishment");
assert.equal(activeDoublesHost.defeatedDeathStalkers.length,0);
assert.equal(activeDoublesHost.timedRooms[0].hunterId,"floor-stalker-original","Retarget references to a removed duplicate");


// R114 boss reward collision: use actual boss completion code and serialize
// the same fight state; do not synthesize a separate reward implementation.
const bossBegin=gameplaySource.indexOf("function bossFightState(){");
const bossEnd=gameplaySource.indexOf("function triggerBoulder(p)",bossBegin);
assert.ok(bossBegin>=0&&bossEnd>bossBegin,"Live R114 boss reward owner must be extractable");
assert.match(gameplaySource,/function reconcileBossRewards\(fight,force=false\)/);
function bossRewardCase({floor=5,generator=false,blocked=false}={}){
  const map=Array.from({length:12},()=>Array(12).fill(1));
  for(let y=2;y<=7;y++)for(let x=2;x<=7;x++)map[y][x]=0;
  const player={id:"P1",x:3,y:3,health:10},boss={id:"boss",x:5,y:5,alive:false};
  const fight={floor,roomId:1,bossId:"boss",cleared:false,triggered:true,name:"Guardian Maw"};
  const hostState={r114BossFight:fight,enemies:[boss],generators:generator?[{x:4,y:4,alive:true}]:[],
    items:[],chests:[],doors:[],deathCaches:[],switches:[],shrines:[],revision:0};
  if(blocked)for(let y=2;y<=7;y++)for(let x=2;x<=7;x++)
    if(x!==player.x||y!==player.y)hostState.items.push({x,y,active:true});
  let tick=1000,announcements=0;
  const ctx=vm.createContext({
    host:hostState,world:{rooms:[null,{id:1,x:1,y:1,w:7,h:7,depth:6}],map},
    p1:player,W:{roomAt:(_w,x,y)=>x>=2&&x<=7&&y>=2&&y<=7?1:-1,
      playerWalkable:(m,x,y)=>m[y]?.[x]===0},
    localPlayers:()=>[player],SYS:{lockRoomDoors(){},lootForbiddenCells:generatedSystems.lootForbiddenCells},S:{sfx(){}},
    showToast(){announcements++},beginDoorOpening(){},spawnEnemyShot(){},
    spawnPuzzleAmbush(){},P:{},performance:{now:()=>tick},Date:{now:()=>tick},score:0
  });
  const placementStart=gameplaySource.indexOf("function r422ForbiddenLootCell("),placementEnd=gameplaySource.indexOf("function bossRewardCell(",placementStart);
  const npcStart=gameplaySource.indexOf("function r417NpcAt("),npcEnd=gameplaySource.indexOf("function r417BumpNpc(",npcStart);
  vm.runInContext(gameplaySource.slice(npcStart,npcEnd)+gameplaySource.slice(placementStart,placementEnd)+gameplaySource.slice(bossBegin,bossEnd),ctx,{filename:"game-play.js::R114",timeout:3000});
  return{ctx,hostState,fight,player,advance(ms=1000){tick+=ms;ctx.updateBossFight(16)},
    getAnnouncements:()=>announcements};
}
const generatorBoss=bossRewardCase({generator:true});
generatorBoss.advance();
assert.equal(generatorBoss.hostState.chests.length,1);
assert.equal(generatorBoss.hostState.items.length,1);
const firstChest=generatorBoss.hostState.chests[0],firstSide=generatorBoss.hostState.items[0];
assert.notDeepEqual([firstChest.x,firstChest.y],[4,4],"Boss chest cannot overlap a live generator");
assert.notDeepEqual([firstSide.x,firstSide.y],[4,4],"Boss side reward cannot overlap generator");
assert.notDeepEqual([firstChest.x,firstChest.y],[firstSide.x,firstSide.y],"Chest and side item cannot overlap");
assert.notDeepEqual([firstChest.x,firstChest.y],[3,3],"Boss chest cannot overlap player");
assert.equal(generatorBoss.ctx.score,2500);
generatorBoss.advance();
assert.equal(generatorBoss.hostState.chests.length,1);
assert.equal(generatorBoss.hostState.items.length,1);
assert.equal(generatorBoss.ctx.score,2500,"Duplicate updates cannot pay boss defeat twice");

const pendingBoss=bossRewardCase({blocked:true});
pendingBoss.advance();
assert.equal(pendingBoss.hostState.chests.length,0,"Full room must not force invalid chest");
assert.equal(pendingBoss.fight.rewarded,undefined,"Unplaced chest stays owed");
assert.equal(pendingBoss.ctx.score,2500);
assert.equal(pendingBoss.getAnnouncements(),1);
pendingBoss.hostState.items.find(i=>i.x===5&&i.y===5).active=false;
pendingBoss.advance();
assert.equal(pendingBoss.hostState.chests.length,1,"Freed reachable cell receives owed chest");
assert.equal(pendingBoss.fight.sideRewarded,undefined,"Side item still pending when only one cell free");
pendingBoss.ctx.host=JSON.parse(JSON.stringify(pendingBoss.ctx.host));
pendingBoss.ctx.host.items.find(i=>i.x===6&&i.y===6).active=false;
pendingBoss.advance();
assert.equal(pendingBoss.ctx.host.items.filter(i=>i.kind==="mapReveal").length,1,
  "Saved pending side reward is delivered exactly once");
assert.equal(pendingBoss.ctx.host.chests.length,1);
assert.equal(pendingBoss.ctx.score,2500);
pendingBoss.advance();
assert.equal(pendingBoss.ctx.host.items.filter(i=>i.kind==="mapReveal").length,1);
assert.equal(pendingBoss.ctx.host.chests.length,1);
assert.equal(pendingBoss.ctx.score,2500);
assert.equal(pendingBoss.getAnnouncements(),1,"Deferred rewards do not repeat victory announcement");

const tenthBoss=bossRewardCase({floor:10,generator:true});
tenthBoss.advance();
assert.equal(tenthBoss.hostState.items.filter(i=>i.kind==="magicSack").length,1);
assert.notDeepEqual([tenthBoss.hostState.chests[0].x,tenthBoss.hostState.chests[0].y],
  [tenthBoss.hostState.items[0].x,tenthBoss.hostState.items[0].y]);

const restoredLegacy=bossRewardCase();
restoredLegacy.fight.cleared=true;restoredLegacy.fight.rewarded=true;
restoredLegacy.advance();
assert.equal(restoredLegacy.hostState.chests.length,0,"Old paid save cannot recreate consumed chest");
assert.equal(restoredLegacy.hostState.items.length,0,"Old paid save cannot recreate consumed map");
assert.equal(restoredLegacy.ctx.score,0,"Older save must not receive another boss payout");

// P0 boss-room recovery: an interrupted/saved post-combat clear can retain
// locked doors. Test actual boss + door-opening owners, not a substitute fixer.
const bossDoorOpenStart=gameplaySource.indexOf("function beginDoorOpening(");
const bossDoorOpenEnd=gameplaySource.indexOf("function closeNearbyDoor(",bossDoorOpenStart);
assert.ok(bossDoorOpenStart>=0&&bossDoorOpenEnd>bossDoorOpenStart,"Door owner source must exist");
const bossRoomRecoverySource=gameplaySource.slice(bossDoorOpenStart,bossDoorOpenEnd)+
  gameplaySource.slice(gameplaySource.indexOf("function r417NpcAt("),gameplaySource.indexOf("function r417BumpNpc("))+
  gameplaySource.slice(bossBegin,bossEnd);
function savedClearedBossDoor({alive=false,locked=true,memory=false,sigil=false}={}){
  const boss={id:"guardian-maw",alive,x:4,y:4};
  const fight={floor:5,roomId:1,bossId:boss.id,cleared:true,triggered:false,
    rewarded:true,rewardSpawnVersion:2,sideRewarded:true,rewardPaid:true};
  const hostState={r114BossFight:fight,enemies:[boss],chests:[],items:[],revision:0,
    doors:[{id:"leaf-a",type:"room",roomId:1,groupId:"gate",x:2,y:4,locked,open:!locked},
      {id:"leaf-b",type:"room",roomId:1,groupId:"gate",x:3,y:4,locked,open:!locked}]};
  if(memory)hostState.memoryPuzzle={roomId:1,lockdownActive:true,solved:false};
  if(sigil){hostState.sigilRoomId=1;hostState.sigilLockdown=true;hostState.sigilResolved=false}
  const player={id:"P1",x:3,y:3,health:15};
  let clock=1000,sounds=0,toasts=0;
  const context=vm.createContext({
    host:hostState,world:{rooms:[null,{id:1,x:1,y:1,w:7,h:7,depth:6}],
      map:Array.from({length:10},()=>Array(10).fill(0))},
    p1:player,score:1200,SYS:generatedSystems,
    localPlayers:()=>[player],W:{roomAt:()=>1,playerWalkable:()=>true},
    performance:{now:()=>clock},Date:{now:()=>clock},
    S:{sfx(){sounds++}},showToast(){toasts++},spawnEnemyShot(){},spawnPuzzleAmbush(){},P:{}
  });
  vm.runInContext(bossRoomRecoverySource,context,{filename:"game-play.js::boss-clear-recovery",timeout:3000});
  return{context,hostState,fight,
    update(){context.updateBossFight(16)},
    finishDoor(){clock+=1000;context.updateDoors()},
    sounds:()=>sounds,toasts:()=>toasts};
}
const staleClear=savedClearedBossDoor();
staleClear.update();
assert.ok(staleClear.hostState.doors.every(d=>!d.locked&&d.opening),
  "Restored cleared boss must release all previously locked group leaves");
assert.equal(staleClear.sounds(),2,"A grouped gate may start opening only once");
staleClear.finishDoor();
assert.ok(staleClear.hostState.doors.every(d=>d.open&&!d.opening),
  "Authoritative door animation must complete the recovery");
assert.equal(staleClear.context.score,1200,"Recovered clear cannot award defeat score again");
assert.equal(staleClear.toasts(),0,"Recovered clear cannot reannounce boss victory");
const revisionBefore=staleClear.hostState.revision;
staleClear.update();
assert.equal(staleClear.hostState.revision,revisionBefore,"Reconciliation is one-time");
assert.equal(staleClear.context.score,1200);

const livingClear=savedClearedBossDoor({alive:true});
livingClear.update();
assert.ok(livingClear.hostState.doors.every(d=>d.locked),
  "A living boss must not be bypassed by stale clear metadata");
assert.equal(livingClear.sounds(),0);
const alreadyOpen=savedClearedBossDoor({locked:false});
alreadyOpen.update();
assert.ok(alreadyOpen.hostState.doors.every(d=>d.open),"Open doors remain open");
assert.equal(alreadyOpen.sounds(),0);
for(const conflict of [{memory:true},{sigil:true}]){
  const separateChallenge=savedClearedBossDoor(conflict);
  separateChallenge.update();
  assert.ok(separateChallenge.hostState.doors.every(d=>d.locked),
    "Boss recovery must preserve an independent active challenge's lockdown");
  assert.equal(separateChallenge.sounds(),0);
}
const jsonRestored=savedClearedBossDoor();
jsonRestored.context.host=JSON.parse(JSON.stringify(jsonRestored.context.host));
jsonRestored.update();
assert.ok(jsonRestored.context.host.doors.every(d=>!d.locked&&d.opening),
  "JSON-restored stale room flags must recover");
assert.equal(jsonRestored.context.score,1200);

// Owner P0 combination: a cleared Maw room must release independently of
// Count Loadula, the floor's still-sealed Stalker, and the third generator.
// This is a restored-state contract, not a reproduction of the owner's save.
const pairedClear=savedClearedBossDoor(),pairedContext=pairedClear.context;
pairedContext.world.rooms[0]={id:0,x:0,y:0,w:1,h:1};
pairedContext.host.stalker={id:"count-loadula",x:6,y:6,awake:true,hp:20,maxHp:20};
pairedContext.host.enemies.push({id:"death-stalker-floor-5",x:5,y:6,alive:true,hp:10,deathStalker:true,voidStalker:true});
pairedContext.host.generators=[{id:"gen0",alive:false},{id:"gen1",alive:false},{id:"gen2",x:7,y:7,hp:1,alive:true}];
pairedContext.host.objective={type:"generators",target:3,complete:false};
pairedContext.host.exitSigilCollected=false;
pairedContext.p1.inventory=[];
pairedContext.run={floor:5,stats:{generators:2}};
pairedContext.stats={generators:2};pairedContext.explored=new Map();
pairedContext.PGR=generatedRuntime.window.CCGProgression;
pairedContext.floatText=()=>{};
pairedContext.SYS.updateObjective(pairedContext.host,pairedContext.run,0);
assert.equal(pairedContext.host.objective.complete,false,"2/3 generators cannot complete the floor");
pairedContext.host=JSON.parse(JSON.stringify(pairedContext.host));
pairedClear.update();pairedClear.finishDoor();
assert.ok(pairedContext.host.doors.every(door=>!door.locked&&door.open),"Cleared Maw room must reopen with two living supernatural threats and no Flask");
assert.equal(pairedContext.host.objective.complete,false,"Releasing the defeated boss room must not bypass the third generator");
assert.equal(pairedContext.host.exitOpen,false,"Incomplete objective keeps the floor exit shut");
assert.equal(pairedContext.host.stalker.awake,true,"Room recovery cannot silently banish Count Loadula");
assert.equal(pairedContext.host.enemies.find(enemy=>enemy.deathStalker).alive,true,"Room recovery cannot grant a free Stalker kill");
const generatorDamageStart=gameplaySource.indexOf("function damageGenerator(g,power,p){");
const generatorDamageEnd=gameplaySource.indexOf("function hitStalker(",generatorDamageStart);
assert.ok(generatorDamageStart>=0&&generatorDamageEnd>generatorDamageStart);
vm.runInContext(gameplaySource.slice(generatorDamageStart,generatorDamageEnd),pairedContext,{filename:"game-play.js::damageGenerator"});
pairedContext.damageGenerator(pairedContext.host.generators[2],99,pairedContext.p1);
assert.equal(pairedContext.host.objective.complete,true,"Actual final generator destruction must finish the objective despite Count Loadula");
assert.equal(pairedContext.run.stats.generators,3);
const generatorScore=pairedContext.score;
pairedContext.damageGenerator(pairedContext.host.generators[2],99,pairedContext.p1);
assert.equal(pairedContext.run.stats.generators,3,"Destroyed generator cannot count twice");
assert.equal(pairedContext.score,generatorScore);
assert.equal(pairedContext.p1.inventory.length,0,"Room escape and generator completion require no Flask expenditure");

// P0 Timed Chamber: exercise the actual gameplay trigger function in isolation.
// A completed challenge must never restart or teleport the floor's Stalker.
const timedTriggerStart=gameplaySource.indexOf("function triggerTimed(p){");
const timedTriggerEnd=gameplaySource.indexOf("function triggerTrader(p){",timedTriggerStart);
assert.ok(timedTriggerStart>=0&&timedTriggerEnd>timedTriggerStart,"Current timed-chamber source must be available for direct execution");
const timedTriggerOwner=gameplaySource.slice(timedTriggerStart,timedTriggerEnd);
const timedPuzzleStart=gameplaySource.indexOf("function puzzleFloorCells(roomId){");
const timedPuzzleEnd=gameplaySource.indexOf("function spawnPuzzleAmbush(",timedPuzzleStart);
assert.ok(timedPuzzleStart>=0&&timedPuzzleEnd>timedPuzzleStart,"Use actual puzzle cell walkability owner");
const timedPuzzleFloorCells=gameplaySource.slice(timedPuzzleStart,timedPuzzleEnd);
function runTimedTriggerFixture({cleared=false,triggered=false,defeated=false,inside=true,health=10}={}){
  const chamber={id:"timed0",roomId:1,triggered,cleared,stalkerDefeated:defeated,timeLeft:0};
  const stalker={id:"death-stalker-floor-4",x:9,y:9,alive:!defeated,deathStalker:true,voidStalker:true};
  const player={...(inside?{x:3,y:3}:{x:0,y:0}),health};
  const hostState={timedRooms:[chamber],enemies:[stalker],defeatedDeathStalkers:defeated?[stalker.id]:[],
    items:[],chests:[],deathCaches:[],switches:[],shrines:[],shops:[],generators:[]};
  let countdownCalls=0,noticeCalls=0;
  const worldState={rooms:[null,{id:1,x:2,y:2,w:5,h:5}],
    map:Array.from({length:15},()=>Array(15).fill(0))};
  const context=vm.createContext({
    host:hostState,world:worldState,run:{floor:4},
    W:{roomAt:(_world,x,y)=>x>=3&&x<=6&&y>=3&&y<=6?1:0,
       playerWalkable:(map,x,y,host)=>generatedWorld.playerWalkable(map,x,y,host)},
    localPlayers:()=>[player],timedChamberCountdown(){countdownCalls++},
    showToast(){noticeCalls++}
  });
  vm.runInContext(timedPuzzleFloorCells+timedTriggerOwner,context,
    {filename:"game-play.js::timed-chamber",timeout:3000});
  context.triggerTimed(player);
  context.triggerTimed(player); // repeated update must not create another trigger
  return{chamber,stalker,countdownCalls,noticeCalls};
}
for(const defeated of [false,true]){
  const previous=runTimedTriggerFixture({cleared:true,defeated});
  assert.equal(previous.chamber.triggered,false,"A completed chamber cannot restart after returning");
  assert.equal(previous.chamber.timeLeft,0,"A completed challenge cannot reset its countdown");
  assert.equal(previous.stalker.x,9,"A completed chamber cannot relocate the Stalker");
  assert.equal(previous.stalker.y,9,"A completed chamber cannot relocate the Stalker");
  assert.equal(previous.countdownCalls,0,"A cleared chamber must not reopen countdown UI");
  assert.equal(previous.noticeCalls,0,"A cleared chamber must not announce a new challenge");
}
const firstTimedEntry=runTimedTriggerFixture();
assert.equal(firstTimedEntry.chamber.triggered,true,"First genuine entry still starts the trial");
assert.equal(firstTimedEntry.chamber.timeLeft,30000,"First entry still gets the 30-second trial");
assert.equal(firstTimedEntry.stalker.x,4,"An active first trial still calls the existing Stalker encounter");
assert.equal(firstTimedEntry.stalker.y,4);
assert.equal(firstTimedEntry.countdownCalls,1,"Repeated entry during the same active trial may not restart it");
assert.equal(runTimedTriggerFixture({triggered:true}).countdownCalls,0,"Already-active chambers cannot retrigger");
assert.equal(runTimedTriggerFixture({inside:false}).countdownCalls,0,"A player outside the chamber cannot trigger it");
const deadTimedEntry=runTimedTriggerFixture({health:0});
assert.equal(deadTimedEntry.chamber.triggered,false,"A defeated explorer cannot start a chamber even while inside");
assert.equal(deadTimedEntry.chamber.timeLeft,0,"A defeated explorer cannot reset the chamber timer");
assert.equal(deadTimedEntry.countdownCalls,0,"A defeated explorer cannot start countdown UI");
assert.equal(deadTimedEntry.noticeCalls,0,"A defeated explorer cannot announce a trial");
assert.deepEqual([deadTimedEntry.stalker.x,deadTimedEntry.stalker.y],[9,9],"A defeated explorer cannot relocate the Stalker");

// P0 chamber spawn/overlap: the former direct room-centre teleport ignores
// live player, Guardian, generators and active loot, even when no free cell.
function timedSpawnScenario({player={x:3,y:3,health:10},guardian=null,generator=null,cache=null,enemy=null,allOccupied=false}={}){
  const stalker={id:"death-stalker-floor-4",x:9,y:9,rx:9,ry:9,alive:true,deathStalker:true,voidStalker:true};
  const hostState={timedRooms:[{id:"timed0",roomId:1,triggered:false,cleared:false,timeLeft:0}],
    enemies:[stalker,...(enemy?[enemy]:[])],defeatedDeathStalkers:[],
    guardian,generators:generator?[generator]:[],deathCaches:cache?[cache]:[],
    items:[],chests:[],switches:[],shrines:[],shops:[]};
  if(allOccupied)for(let y=3;y<=6;y++)for(let x=3;x<=6;x++)hostState.items.push({x,y,active:true});
  const room={id:1,x:2,y:2,w:5,h:5},worldState={rooms:[null,room],map:Array.from({length:15},()=>Array(15).fill(0))};
  let notices=0;
  const ctx=vm.createContext({
    host:hostState,world:worldState,run:{floor:4},
    W:{roomAt:(_world,x,y)=>x>=3&&x<=6&&y>=3&&y<=6?1:0,
       playerWalkable:(map,x,y,host)=>generatedWorld.playerWalkable(map,x,y,host)},
    localPlayers:()=>[player],timedChamberCountdown(){},showToast(){notices++}
  });
  vm.runInContext(timedPuzzleFloorCells+timedTriggerOwner,ctx,{filename:"game-play.js::timed-placement",timeout:3000});
  ctx.triggerTimed(player);
  return{stalker,hostState,notices};
}
const spawnOverPlayer=timedSpawnScenario({player:{x:4,y:4,health:10}});
assert.notDeepEqual([spawnOverPlayer.stalker.x,spawnOverPlayer.stalker.y],[4,4],"Timed Stalker cannot spawn on the current player");
assert.equal(spawnOverPlayer.hostState.timedRooms[0].triggered,true,"Player collision must not softlock challenge");

for(const [name,fixture] of [
  ["guardian",{guardian:{x:4,y:4,alive:true}}],
  ["live generator",{generator:{x:4,y:4,alive:true}}],
  ["active Death Cache",{cache:{x:4,y:4,active:true}}],
  ["living enemy",{enemy:{x:4,y:4,alive:true}}],
]){
  const result=timedSpawnScenario(fixture);
  assert.notDeepEqual([result.stalker.x,result.stalker.y],[4,4],name+" must block timed hunter teleport");
  assert.equal(result.hostState.timedRooms[0].timeLeft,30000,name+" must not stop challenge timer");
}
const blockedTimedSpawn=timedSpawnScenario({allOccupied:true});
assert.deepEqual([blockedTimedSpawn.stalker.x,blockedTimedSpawn.stalker.y],[9,9],"No safe position: retain Stalker location instead of overlapping loot");
assert.equal(blockedTimedSpawn.hostState.timedRooms[0].triggered,true,"No free chamber tile must not strand challenge");
assert.equal(blockedTimedSpawn.notices,1,"Unavailable destination must not repeat challenge notices");
const openTimedSpawn=timedSpawnScenario();
assert.deepEqual([openTimedSpawn.stalker.x,openTimedSpawn.stalker.y],[4,4],"Unoccupied centre remains the preferred first-entry cell");
assert.equal(openTimedSpawn.stalker.rx,4,"Teleport must also synchronise interpolated X coordinate");
assert.equal(openTimedSpawn.stalker.ry,4,"Teleport must also synchronise interpolated Y coordinate");


// Exercise actual R115 reward placement through its VM owner, not just source text.
const rewardWalk=(m,x,y)=>m[y]?.[x]===0;
function rewardFixture(map,items=[],overrides={}){
  const h={items:items.map(([x,y])=>({x,y,active:true})),
    // Canonical generators use alive (world.generatorAt), not item.active.
    enemies:[{x:5,y:7,alive:true}],generators:[{x:7,y:5,alive:true}],
    chests:[{x:3,y:5,active:true}],switches:[],shrines:[],doors:[],shops:[],revision:0,
    floorTrial:{kind:"tape-relays",floor:6,label:"TAPE RELAYS",progress:4,target:4,lastPos:{x:5,y:5},rewarded:false}};
  Object.assign(h,overrides);
  const ctx=vm.createContext({window:{CCG_CONFIG:{},CCGProgression:{},
    CCGWorld:{walkable:rewardWalk,playerWalkable:rewardWalk,roomAt:()=>0},
    CCGSystems:{decorate(){},updateObjective(){return true},objectiveText(){return ""}}},
    world:{map,rooms:[{id:0,depth:0}]},host:h,p1:{x:5,y:5},score:0,console,
    S:{sfx(){}},showToast(){},updateQuests(){}});
  vm.runInContext(floorTrials,ctx,{filename:"v10-42-r115-floor-trials.js",timeout:3000});
  return{h,ctx,owner:ctx.window.CCGLostSizzlerV142R115FloorTrials}
}
const busyItems=[[6,5],[4,5],[5,6],[5,4],[6,6],[4,4]];
const busyTrial=rewardFixture(Array.from({length:13},()=>Array(13).fill(0)),busyItems);
busyTrial.owner.refreshTrial(busyTrial.h);
const chest=busyTrial.h.chests.find(c=>c.r115TrialReward);
assert.ok(chest,"Six occupied neighbours must still yield a Trial Cache");
assert.ok(chest.x!==5||chest.y!==5,"Trial Cache must not overlap player");
for(const rows of [busyTrial.h.items,busyTrial.h.enemies,busyTrial.h.generators,busyTrial.h.chests.filter(c=>c!==chest)])
  assert.ok(!rows.some(row=>row.x===chest.x&&row.y===chest.y),"Trial cache cannot overlap item, enemy, generator or chest");
assert.equal(busyTrial.ctx.score,1000);
busyTrial.owner.refreshTrial(busyTrial.h);
assert.equal(busyTrial.h.chests.filter(c=>c.r115TrialReward).length,1,"No duplicated cache");
assert.equal(busyTrial.ctx.score,1000,"No duplicated score");
const blockedMap=Array.from({length:13},()=>Array(13).fill(1));blockedMap[5][5]=0;
const deferredTrial=rewardFixture(blockedMap);
deferredTrial.owner.refreshTrial(deferredTrial.h);
assert.equal(deferredTrial.h.chests.filter(c=>c.r115TrialReward).length,0,"Never issue reward under player when no free tiles");
assert.equal(deferredTrial.h.floorTrial.rewarded,false,"Unplaceable cache stays pending");
assert.ok(deferredTrial.h.floorTrial.rewardRetryAt>0,"Retry bounded");
assert.equal(deferredTrial.ctx.score,0);
blockedMap[5][6]=0;deferredTrial.h.floorTrial.rewardRetryAt=0;
deferredTrial.owner.refreshTrial(deferredTrial.h);
assert.equal(deferredTrial.h.chests.filter(c=>c.r115TrialReward).length,1,"Retry when space becomes free");
assert.equal(deferredTrial.ctx.score,1000);
deferredTrial.owner.refreshTrial(deferredTrial.h);
assert.equal(deferredTrial.h.chests.filter(c=>c.r115TrialReward).length,1,"Retry cannot duplicate cache");


// R115 negative/positive occupancy controls: defeated actors vacate a cell,
// an active Death Cache retains ownership, and deferred reward retries once.
const singleFreeRewardMap=()=>{
  const map=Array.from({length:11},()=>Array(11).fill(1));
  map[5][5]=0;map[5][6]=0;return map
};
for(const [label,overrides] of [
  ["defeated enemy",{enemies:[{x:6,y:5,alive:false}]}],
  ["destroyed generator",{generators:[{x:6,y:5,alive:false}]}],
  ["recovered Death Cache",{deathCaches:[{x:6,y:5,active:false}]}]
]){
  const fixture=rewardFixture(singleFreeRewardMap(),[],overrides);
  fixture.owner.refreshTrial(fixture.h);
  const rewards=fixture.h.chests.filter(c=>c.r115TrialReward);
  assert.equal(rewards.length,1,`${label} must free its tile for a reward`);
  assert.equal(rewards[0].x,6);assert.equal(rewards[0].y,5);
  assert.equal(fixture.ctx.score,1000,`${label} yields the existing reward once`);
  fixture.owner.refreshTrial(fixture.h);
  assert.equal(fixture.h.chests.filter(c=>c.r115TrialReward).length,1,`${label} may not duplicate rewards`);
}
for(const [label,overrides] of [
  ["living enemy",{enemies:[{x:6,y:5,alive:true}]}],
  ["living generator",{generators:[{x:6,y:5,alive:true}]}]
]){
  const fixture=rewardFixture(singleFreeRewardMap(),[],overrides);
  fixture.owner.refreshTrial(fixture.h);
  assert.equal(fixture.h.chests.filter(c=>c.r115TrialReward).length,0,`${label} must block reward placement`);
  assert.equal(fixture.ctx.score,0);
  assert.equal(fixture.h.floorTrial.rewarded,false);
}
const ownedCacheTrial=rewardFixture(singleFreeRewardMap(),[],{deathCaches:[{x:6,y:5,active:true}]});
ownedCacheTrial.owner.refreshTrial(ownedCacheTrial.h);
assert.equal(ownedCacheTrial.h.chests.filter(c=>c.r115TrialReward).length,0,"An active Death Cache blocks trial rewards");
assert.equal(ownedCacheTrial.h.floorTrial.rewarded,false,"An occupied reward stays pending");
assert.equal(ownedCacheTrial.ctx.score,0,"An occupied reward must not award score prematurely");
ownedCacheTrial.h.deathCaches[0].active=false;
ownedCacheTrial.h.floorTrial.rewardRetryAt=0;
ownedCacheTrial.owner.refreshTrial(ownedCacheTrial.h);
ownedCacheTrial.owner.refreshTrial(ownedCacheTrial.h);
assert.equal(ownedCacheTrial.h.chests.filter(c=>c.r115TrialReward).length,1,"Recovered Death Cache permits exactly one pending reward");
assert.equal(ownedCacheTrial.ctx.score,1000,"Deferred trial score is granted exactly once");


// Actual generator spawning owner: a reinforcement must NEVER spawn onto
// the attacking hero, active floor loot, a living Guardian, or a Death Cache.
// These tests expose the original bug (first neighbour was the hero).
const spawnStart=gameplaySource.indexOf("function pruneDeadGeneratorReinforcements(){");
const spawnEnd=gameplaySource.indexOf("\nfunction updateRescue(){",spawnStart);
assert.ok(spawnStart>=0&&spawnEnd>spawnStart,"Real generator-spawn owner must remain extractable");
const reservationStart=gameplaySource.indexOf("function r516ReserveReinforcementControls(");
const reservationEnd=gameplaySource.indexOf("function spawnPuzzleAmbush(",reservationStart);
assert.ok(reservationStart>=0&&reservationEnd>reservationStart,"The generator test needs the live reinforcement exclusions");
const spawnSource=gameplaySource.slice(reservationStart,reservationEnd)+gameplaySource.slice(spawnStart,spawnEnd);
function generatorSpawnFixture({blockedFourth=false,sanctuaryFourth=false,doorFourth=false,galleryFourth=false,remoteFourth=false}={}){
  const player={id:"hero",x:6,y:5,health:20},
    gen={id:"gen0",x:5,y:5,alive:true,powered:true,spawnCooldown:0,spawnTotal:0},
    cache={id:"cache",x:5,y:4,active:blockedFourth},
    host={generators:[gen],enemies:[],items:[{id:"loot",x:4,y:5,active:true}],
      chests:[],deathCaches:[cache],shrines:[],doors:doorFourth?[{x:5,y:4,open:true,locked:false}]:[],
      hazardRooms:galleryFourth?[{cells:[{x:5,y:4}],cleared:true}]:[],
      guardian:{id:"maw",x:5,y:6,alive:true},stalker:null,
      rescue:null,trader:null,startShop:null,shops:[],revision:0},
    ctx={host,world:{map:[]},run:{floor:5,modifier:null},
      C:{dungeon:{generatorSpawnCap:4}},
      generatorIlluminated:()=>true,localPlayers:()=>[player],
      allPlayers:()=>remoteFourth?[player,{id:"remote",x:5,y:4,health:20}]:[player],
      W:{walkable:()=>true,sameRoom:()=>false},
      SYS:{lootForbiddenCells:generatedSystems.lootForbiddenCells,inSanctuary:(_world,x,y)=>sanctuaryFourth&&x===5&&y===4},S:{sfx(){}},Date,Math};
  vm.createContext(ctx);
  vm.runInContext(spawnSource+";this.generatorTick=updateGenerators;this.pruneGeneratorHistory=pruneDeadGeneratorReinforcements;",ctx,{timeout:1200});
  return{host,gen,cache,player,ctx,tick:ctx.generatorTick};
}
const spaceForSpawn=generatorSpawnFixture();
spaceForSpawn.tick(16);
assert.equal(spaceForSpawn.host.enemies.length,1,"Free fourth neighbouring tile must permit one reinforcement");
assert.equal(spaceForSpawn.host.enemies[0].x,5);
assert.equal(spaceForSpawn.host.enemies[0].y,4,"Reinforcement must skip hero, loot and Guardian");
assert.equal(spaceForSpawn.gen.spawnTotal,1);
assert.equal(spaceForSpawn.host.revision,1);
const fullyBlockedSpawn=generatorSpawnFixture({blockedFourth:true});
fullyBlockedSpawn.tick(16);
assert.equal(fullyBlockedSpawn.host.enemies.length,0,"All four occupied cells must prevent spawn");
assert.equal(fullyBlockedSpawn.gen.spawnTotal,0,"No phantom spawned tally when all cells are occupied");
const sanctuarySpawn=generatorSpawnFixture({sanctuaryFourth:true});
sanctuarySpawn.tick(16);
assert.equal(sanctuarySpawn.host.enemies.length,0,"Only free Sanctuary cell must reject a generator spawn");
assert.equal(sanctuarySpawn.gen.spawnTotal,0,"A blocked Sanctuary spawn must not count as an enemy");
for(const [label,options] of [["open doorway",{doorFourth:true}],["cleared hazard gallery",{galleryFourth:true}],["remote explorer",{remoteFourth:true}]]){
  const reserved=generatorSpawnFixture(options);
  reserved.tick(16);
  assert.equal(reserved.host.enemies.length,0,`${label} must reserve the only otherwise free tile`);
  assert.equal(reserved.gen.spawnTotal,0,`${label} must not create a phantom reinforcement`);
  assert.equal(reserved.host.revision,0,`${label} must not mutate the enemy roster revision`);
}
fullyBlockedSpawn.cache.active=false;
fullyBlockedSpawn.gen.spawnCooldown=0;
fullyBlockedSpawn.tick(16);
assert.equal(fullyBlockedSpawn.host.enemies.length,1,"Freeing recovered cache permits reinforcement");
assert.equal(fullyBlockedSpawn.host.enemies[0].x,5);
assert.equal(fullyBlockedSpawn.host.enemies[0].y,4);
fullyBlockedSpawn.gen.spawnCooldown=0;
fullyBlockedSpawn.tick(16);
assert.equal(fullyBlockedSpawn.host.enemies.length,1,"Occupied existing spawn blocks repeated collision");

// R141 Floor 5 owner freeze pressure: repeated genuine generator kills were
// retained indefinitely even though their rewards and death visuals are
// already owned elsewhere. Exercise the real updateGenerators source with
// a long-fight roster, adversarial named actors, and a JSON-restored host.
const longFight=generatorSpawnFixture({blockedFourth:true});
longFight.gen.alive=false;
longFight.ctx.run.stats={kills:39};
longFight.ctx.score=2500;
const specialCorpse={id:"death-stalker-floor-5",generatorId:"gen0",deathStalker:true,alive:false};
const guardianCorpse={id:"guardian-maw",generatorId:"gen0",guardian:true,alive:false};
const livingReinforcement={id:"live-generator-actor",generatorId:"gen0",alive:true};
const authoredCorpse={id:"authored-follower",alive:false,follower:{name:"Retained"}};
longFight.host.enemies.push(specialCorpse,guardianCorpse,livingReinforcement,authoredCorpse);
longFight.ctx.enemyVisuals=new Map();
for(let i=0;i<260;i++){
  const dead={id:`dead-generator-${i}`,generatorId:"gen0",generatorSpawnOrdinal:i+1,alive:false};
  longFight.host.enemies.push(dead);
  longFight.ctx.enemyVisuals.set(dead.id,{rx:5,ry:5});
}
const roster=longFight.host.enemies;
longFight.tick(16);
assert.equal(longFight.host.enemies,roster,"Pruning must retain the canonical live enemy-array identity");
assert.equal(longFight.host.enemies.filter(e=>e.generatorId==="gen0"&&!e.alive&&!e.deathStalker&&!e.guardian).length,24,"Old generator corpses must be bounded at 24");
assert.equal(longFight.host.enemies.some(e=>e.id==="dead-generator-0"),false,"Oldest inert reinforcement must be removed");
assert.equal(longFight.host.enemies.some(e=>e.id==="dead-generator-259"),true,"Recent defeated reinforcements must be retained");
assert.equal(longFight.host.enemies.includes(specialCorpse),true,"Defeated Death Stalker remains in its authoritative ledger");
assert.equal(longFight.host.enemies.includes(guardianCorpse),true,"Defeated Guardian remains available for encounter ownership");
assert.equal(longFight.host.enemies.includes(livingReinforcement),true,"Living reinforcements cannot be removed");
assert.equal(longFight.host.enemies.includes(authoredCorpse),true,"Authored named enemies cannot be removed");
assert.equal(longFight.ctx.enemyVisuals.has("dead-generator-0"),false,"Pruned enemy visuals cannot leak");
assert.equal(longFight.ctx.enemyVisuals.has("dead-generator-259"),true,"Recent enemy visuals must survive");
assert.equal(longFight.ctx.run.stats.kills,39,"Cleanup must not change recorded kills or XP");
assert.equal(longFight.ctx.score,2500,"Cleanup must not change Gold/Score");
assert.equal(longFight.gen.spawnTotal,0,"Cleanup must not create reinforcements");
const stableRevision=longFight.host.revision;
longFight.tick(16);
assert.equal(longFight.host.revision,stableRevision,"Repeated cleanup without overflow must be idempotent");
const restoredHost=JSON.parse(JSON.stringify(longFight.host));
for(let i=0;i<140;i++)restoredHost.enemies.push({id:`restored-generator-${i}`,generatorId:"gen0",alive:false});
longFight.ctx.host=restoredHost;
longFight.tick(16);
assert.equal(restoredHost.enemies.filter(e=>e.generatorId==="gen0"&&!e.alive&&!e.deathStalker&&!e.guardian).length,24,"JSON-restored long fight must not restore unbounded corpses");
assert.ok(restoredHost.enemies.some(e=>e.id==="death-stalker-floor-5"),"Save restore must preserve defeated Stalker identity");
assert.ok(restoredHost.enemies.some(e=>e.id==="guardian-maw"),"Save restore must preserve Guardian identity");
assert.ok(restoredHost.enemies.some(e=>e.id==="live-generator-actor"),"Save restore must preserve active combat");
assert.equal(longFight.ctx.run.stats.kills,39,"Save cleanup must not duplicate rewards");

console.log("Dungeon Carnage R87 fifteen-floor campaign and floor-theme contract passed.");
