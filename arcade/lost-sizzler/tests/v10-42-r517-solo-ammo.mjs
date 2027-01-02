import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=name=>fs.readFileSync(new URL('../js/'+name,import.meta.url),'utf8');
const gameplay=read('game-play.js'),local=read('game-local-runtime.js'),core=read('game-core.js');
const take=(start,end,source=gameplay)=>{const a=source.indexOf('function '+start+'('),b=source.indexOf('function '+end+'(',a);assert(a>=0&&b>a);return source.slice(a,b)};
function game(r24=true,lateBudget=false,actualDamage=false){
  const noop=()=>{},warnings=[];
  const host={items:[],enemies:[],revision:0},map=Array.from({length:7},()=>Array(7).fill(0));
  const ctx=vm.createContext({
    host,world:{map,rooms:[{id:1,x:0,y:0,w:6,h:6}],exit:{x:5,y:5}},
    p1:{x:1,y:1,health:6,mana:2,maxMana:120,scavenger:2},p2:null,
    run:{floor:1},mode:'playing',playMode:'solo',remote:new Map(),
    CCG_CONFIG:{worldWidth:7,worldHeight:7,player:{ammoFlashMs:20}},
    document:{body:{dataset:{}},getElementById:()=>true},performance:{now:()=>0},
    damageEnemy(enemy,power){if(power>0){enemy.alive=false;ctx.onDefeat?.()}return 42},
    console:{warn:(...args)=>warnings.push(String(args.at(-1))),log:noop},warnings,
    setInterval:noop,clearInterval:noop,addEventListener:noop,startWorld:noop,
    drawEnemy:noop,tryDoor:noop,triggerArena:noop,triggerTimed:noop,update:noop,
    applyItem:noop,equipWeapon:noop,applyLoot:noop,broadcastWorld:noop,sync:noop,
    S:{sfx:noop},PGR:{checkAchievements:noop},notices:[],showToast:(...args)=>ctx.notices.push(args),awardXP:noop,updateQuests:noop
  });
  ctx.window=ctx;ctx.C=ctx.CCG_CONFIG;
  const execute=name=>vm.runInContext(read(name),ctx,{filename:name});
  execute('world.js');ctx.W=ctx.CCGWorld;
  execute('systems.js');ctx.SYS=ctx.CCGSystems;
  vm.runInContext(take('r516ReserveReinforcementControls','spawnPuzzleAmbush')+take('r417NpcAt','r417BumpNpc')+take('r422ForbiddenLootCell','r423LocalLootCell'),ctx);
  if(actualDamage){
    Object.assign(ctx,{r302ImpactOrigins:new Map(),r302ShieldBlock:()=>false,isDeathStalkerEnemy:()=>false,
      r482ShellPower:(_,power)=>power,elementalDamage:(_,power)=>power,
      burst:noop,ring:noop,floatText:noop,knockEnemyAway:noop,recordEnemyDefeat:noop,onFX:noop,
      score:0,explored:new Map(),P:{},stats:{elites:0}});
    ctx.C.enemy={hitStunMs:1000};ctx.run.stats={kills:0};
    ctx.SYS={...ctx.SYS,updateObjective:noop};ctx.PGR.roomCompletion=()=>0;
    vm.runInContext(take('damageEnemy','r290FurnitureBurst',local),ctx);
  }
  if(!lateBudget)execute('v10-26-ammo-budget.js');
  execute('v10-41-sanctuary-hardening.js');
  if(r24)execute('v10-41-r24-live-regressions.js');
  if(lateBudget)execute('v10-26-ammo-budget.js');
  return ctx;
}
const enemy=()=>({id:'foe',alive:true,x:3,y:3});
for(const modern of [true,false])for(const late of [false,true]){
  const c=game(modern,late),e=enemy(),n=modern?10:5;
  assert.equal(c.damageEnemy(e,0),42);
  assert.equal(c.host.items.length,0);
  assert.equal(c.damageEnemy(e,1),42);
  assert.deepEqual(c.warnings,[]);
  assert.equal(c.host.items.length,1);
  const item=c.host.items[0];
  assert.equal(item.ammoRounds,n);
  assert.equal(item.title,'ENEMY AMMO DROP · '+n+' ROUNDS');
  c.applyItem(item,c.p1);
  assert.equal(c.p1.mana,2+n);
  assert.equal(item.v141SoloEnemyAmmo,true);
  assert.equal(item.v130ReserveAmmo,undefined);
  c.damageEnemy(e,2);
  assert.equal(c.host.items.length,1);
  assert.equal(c.host.revision,1);
}
for(const change of [
  {mode:'paused'},{run:{daily:true}},{run:{tutorialSandbox:true}},
  {playMode:'online'},{playMode:'split'},{playMode:undefined},{p2:{x:1,y:2}},
  {net:{mode:'online'}},{CCGLostSizzlerSpecialModes:{active:{type:'horde-survivor'}}},
  {CCGLostSizzlerModeRuntime:{detect:()=> 'spy-online'}},{remote:new Map([['p',{}]])}
]){
  const c=Object.assign(game(),change);c.damageEnemy(enemy(),1);
  assert.equal(c.host.items.length,0);assert.deepEqual(c.warnings,[]);
}
for(const flag of ['passiveNpc','lostAdventurer','gildedElf']){
  const c=game();c.damageEnemy({...enemy(),[flag]:true},1);assert.equal(c.host.items.length,0);
}
for(const obstacle of [
  {traps:[enemy()]},{doors:[{...enemy(),open:true}]},{hazardRooms:[{cells:[enemy()]}]},
  {weightBridge:{pitTiles:[enemy()]}},{r349Questgiver:enemy()},{generators:[enemy()]},
  {chests:[enemy()]},{switches:[enemy()]},{boulderTrap:{start:{x:2,y:3},end:{x:4,y:3}}},
  {deathCaches:[enemy()]},{shrines:[enemy()]},{items:[{...enemy(),active:true}]}
]){
  const c=game();Object.assign(c.host,obstacle);
  c.damageEnemy(enemy(),1);const drop=c.host.items.find(i=>i.v141SoloEnemyAmmo);
  assert.ok(drop);assert.equal(Math.abs(drop.x-3)+Math.abs(drop.y-3),1);assert.deepEqual(c.warnings,[]);
}
{
  const c=game(),e=enemy();
  c.world.exit={x:3,y:3};c.host.items=[{active:true,x:4,y:3}];c.host.blockingDecor=[{x:2,y:3}];
  c.p1.x=3;c.p1.y=4;c.world.map[2][3]=1;
  c.damageEnemy(e,1);
  assert.equal(c.host.items.length,1);assert.equal(c.host.revision,0);
  assert.equal(e._v141SoloAmmoDropped,undefined);assert.deepEqual(c.warnings,[]);
}
{
  const c=game(true,true);
  c.applyItem({kind:"ammo",ammoRounds:10},c.p1);
  assert.equal(c.p1.mana,32,"ordinary packs retain their Scavenger benefit");
  c.applyItem({kind:"ammo",v130ReserveAmmo:true,ammoRounds:10},c.p1);
  assert.equal(c.p1.mana,42,"objective reserves retain their fixed quantity");
}
{
  const c=game();
  c.host.memoryPuzzle={activator:enemy(),tiles:[{x:4,y:3}]};
  c.host.sequenceTorchPuzzle={torches:[{x:2,y:3}]};
  c.host.chests=[{x:3,y:4,active:false}];
  c.damageEnemy(enemy(),1);
  assert.equal(c.host.items.length,1);
  const drop=c.host.items[0];
  assert.deepEqual([drop.x,drop.y],[3,2],'only the north tile is clear of puzzle controls and future rewards');
}
for(const key of ['start','rescue']){
  const c=game();
  (key==='start'?c.world:c.host)[key]=enemy();
  c.damageEnemy(enemy(),1);
  assert.equal(c.host.items.length,1);
  const drop=c.host.items[0];
  assert.equal(Math.abs(drop.x-3)+Math.abs(drop.y-3),1,'keep '+key+' clear');
}
for(const before of [118,119,120]){
  const c=game();
  c.p1.mana=before;
  c.damageEnemy(enemy(),1);
  c.applyItem(c.host.items[0],c.p1);
  assert.equal(c.p1.mana,120);
  assert.equal(c.notices.at(-1)[1],before===120?'P1 ammo is full.':before===119?'P1 gains 1 round.':'P1 gains 2 rounds.');
}
// Use the actual floor collection path, including its minimum usable amount.
function installCollection(c){
  const noop=()=>{};
  c.p1.id='p1';
  Object.assign(c,{pendingItems:new Set(),explored:new Map(),findLocal:()=>c.p1,
    P:{},ring:noop,burst:noop,floatPickupText:noop,setTimeout:noop,
    SYS:{...c.SYS,updateObjective:noop},PGR:{...c.PGR,portableSupply:()=>null,roomCompletion:()=>0}});
  vm.runInContext(take('r297AutoTorchPickup','storeConsumable',local)+take('pickupXP','applyItem',local),c);
}
// A reserve dispenses several loads. A quarter of the entire stock can
// exceed a player's capacity, which used to make even an empty gun fail.
for(const capacity of [120,180]){
  const c=game();
  installCollection(c);
  const stock=capacity*4+1;
  const reserve={id:'reserve',active:true,kind:'ammo',v130ReserveAmmo:true,ammoRounds:stock};
  c.host.items.push(reserve);
  c.p1.maxMana=capacity;
  c.p1.mana=0;
  let taken=0;
  for(let load=0;load<5;load++){
    c.pendingItems.clear();
    assert.equal(c.requestCollect(reserve,c.p1),true,'reserve must be usable at '+capacity+' capacity');
    assert.equal(c.p1.mana,Math.min(capacity,stock-taken));
    taken+=c.p1.mana;
    assert.equal(reserve.ammoRounds,stock-taken);
    assert.equal(reserve.active,taken<stock);
    c.p1.mana=0;
  }
  assert.equal(taken,stock);
}
for(const free of [0,1,29,30]){
  const c=game();
  installCollection(c);
  c.p1.mana=120-free;
  const reserve={id:'partial',active:true,kind:'ammo',v130ReserveAmmo:true,ammoRounds:600};
  c.host.items.push(reserve);
  assert.equal(c.requestCollect(reserve,c.p1),free===30);
  assert.equal(reserve.ammoRounds,free===30?570:600);
  assert.equal(c.p1.mana,free===30?120:120-free);
}
for(const free of [0,1,2,3,6,10]){
  const c=game();
  installCollection(c);
  c.p1.mana=120-free;
  c.damageEnemy(enemy(),1);
  const drop=c.host.items[0];
  assert.equal(c.requestCollect(drop,c.p1),free>=3);
  assert.equal(drop.active,free<3);
  assert.equal(c.p1.mana,free<3?120-free:120);
  if(free<3)assert.equal(c.notices.at(-1)[0],free?'SAVE THE AMMO':'AMMO FULL');
  else assert.equal(c.notices.at(-1)[1],`P1 gains ${free} rounds.`);
}
{
  const c=game(),noop=()=>{};
  c.p1.pendingLevels=1;
  Object.assign(c,{levelQueue:[],input:{clear:noop},UI:{levelCopy:{},levelChoices:{querySelector:noop},levelUp:{classList:{remove:noop}}},
    PGR:{...c.PGR,skillChoices:()=>[]}});
  vm.runInContext(take('pendingLevelCount','deferLevelChoice',core)+core.split('\n').find(line=>line.startsWith('function showNextLevelChoice(')),c);
  c.onDefeat=()=>c.queueLevelChoice(c.p1);
  c.damageEnemy(enemy(),1);
  assert.equal(c.mode,'levelup');
  assert.equal(c.host.items.length,1,'a defeat that opens an upgrade must still drop ammunition');
  assert.equal(c.host.items[0].ammoRounds,10);
  c.damageEnemy(enemy(),1);
  assert.equal(c.host.items.length,1,'damage initiated during the menu must not create another drop');
}
for(const changed of ['host','run','paused']){
  const c=game();
  c.onDefeat=()=>{
    c.mode=changed==='paused'?'paused':'levelup';
    if(changed==='host')c.host={enemies:[],items:[]};
    if(changed==='run')c.run={floor:2};
  };
  c.damageEnemy(enemy(),1);
  assert.equal(c.host.items.length,0);
}

// Actual damage owner, including a recursive hazard kill during knockback.
for(const recursive of [false,true]){
  const c=game(true,false,true),e={...enemy(),hp:4,maxHp:4,armor:1};
  c.host.enemies=[e];
  c.damageEnemy(e,1);
  assert.equal(e.hp,4);assert.equal(e.armor,0);assert.equal(c.host.items.length,0);
  c.damageEnemy(e,1);assert.equal(e.hp,3);assert.equal(c.host.items.length,0);
  if(recursive){
    let nested=false;
    c.knockEnemyAway=()=>{if(!nested){nested=true;c.damageEnemy(e,10,'trap',c.p1)}};
    c.damageEnemy(e,1);
  }else c.damageEnemy(e,3);
  assert.equal(e.alive,false);assert.equal(c.run.stats.kills,1);assert.equal(c.score,120);
  assert.equal(c.host.items.filter(i=>i.v141SoloEnemyAmmo).length,1);
  assert.equal(c.host.items[0].ammoRounds,10);
  c.damageEnemy(e,10);
  assert.equal(c.host.items.length,1);assert.equal(c.run.stats.kills,1);
  assert.deepEqual(c.warnings,[]);
}
// Both generated ammunition paths use the same footprint as live loot.
for(const [label,extra,wextra] of [
  [
    "memory activator",
    {
      "memoryPuzzle": {
        "activator": {
          "x": 3,
          "y": 3
        }
      }
    }
  ],
  [
    "memory pad",
    {
      "memoryPuzzle": {
        "tiles": [
          {
            "x": 3,
            "y": 3
          }
        ]
      }
    }
  ],
  [
    "sequence torch",
    {
      "sequenceTorchPuzzle": {
        "torches": [
          {
            "x": 3,
            "y": 3
          }
        ]
      }
    }
  ],
  [
    "inactive chest",
    {
      "chests": [
        {
          "x": 3,
          "y": 3,
          "active": false
        }
      ]
    }
  ],
  [
    "quest NPC",
    {
      "r349Questgiver": {
        "x": 3,
        "y": 3
      }
    }
  ],
  [
    "shrine",
    {
      "shrines": [
        {
          "x": 3,
          "y": 3
        }
      ]
    }
  ],
  [
    "switch",
    {
      "switches": [
        {
          "x": 3,
          "y": 3
        }
      ]
    }
  ],
  [
    "vortex",
    {
      "rareVortexPit": {
        "cells": [
          {
            "x": 3,
            "y": 3
          }
        ]
      }
    }
  ],
  [
    "boulder path",
    {
      "boulderTrap": {
        "start": {
          "x": 2,
          "y": 3
        },
        "end": {
          "x": 4,
          "y": 3
        }
      }
    }
  ],
  [
    "exit",
    {},
    {
      "exit": {
        "x": 3,
        "y": 3
      }
    }
  ],
  [
    "entrance",
    {},
    {
      "start": {
        "x": 3,
        "y": 3
      }
    }
  ],
  [
    "clear",
    {}
  ]
])for(const reserveOnly of [false,true]){
  const c=game();
  const map=Array.from({length:8},()=>Array(8).fill(1));map[3][3]=0;
  Object.assign(c.host,{items:[],enemies:reserveOnly?[{alive:true,x:7,y:7,hp:10000}]:[],...extra});
  Object.assign(c.world,{map,rooms:[{id:0,x:0,y:0,w:1,h:1},{id:1,x:2,y:2,w:2,h:2,optional:reserveOnly}],startRoomId:0,exitRoomId:1,exit:null,...wextra});
  c.run.seed='R517-placement';
  const budget=c.CCGLostSizzlerAmmoBudgetV126.ensureAmmoPacks();
  const drops=c.host.items.filter(i=>i.active&&i.kind==='ammo');
  assert.equal(drops.length,label==='clear'?1:0,label+' / reserve='+reserveOnly);
  if(label==='clear')assert.equal(Boolean(drops[0].v130ReserveAmmo),reserveOnly);
  else if(reserveOnly)assert.equal(budget.meetsAccuracyBudget,false,'unplaced reserve must not count');
}

// If the objective chamber has no safe cell, use a free ordinary room
// rather than leave the floor ammunition budget short. Never use an
// optional chamber or overlap the ordinary pack already placed there.
for(const kind of ['blocked','preferred','no-safe']){
  const c=game();
  Object.assign(c.CCG_CONFIG,{worldWidth:12,worldHeight:12});
  const map=Array.from({length:12},()=>Array(12).fill(1));
  map[3][3]=0;map[6][6]=0;map[9][9]=0;
  if(kind!=='no-safe')map[6][7]=0;
  const rooms=[{id:0,x:0,y:0,w:1,h:1},
    {id:1,x:2,y:2,w:2,h:2,sigilRoom:true},
    {id:2,x:5,y:5,w:3,h:2},
    {id:3,x:8,y:8,w:2,h:2,optional:true}];
  Object.assign(c.world,{map,rooms,startRoomId:0,exitRoomId:1,exit:null});
  Object.assign(c.host,{items:[],enemies:[{alive:true,x:10,y:10,hp:10000}],sigilRoomId:1});
  if(kind!=='preferred')c.host.memoryPuzzle={activator:{x:3,y:3}};
  c.run.seed='R517-reserve-fallback';
  const budget=c.CCGLostSizzlerAmmoBudgetV126.ensureAmmoPacks();
  const reserve=c.host.items.find(i=>i.v130ReserveAmmo);
  assert.equal(budget.ordinaryPacks,1,kind);
  assert.equal(new Set(c.host.items.map(i=>i.x+','+i.y)).size,c.host.items.length,kind);
  assert.equal(budget.meetsAccuracyBudget,kind!=='no-safe',kind);
  if(kind==='blocked'){
    assert.equal(reserve.roomId,2);
    assert.equal(reserve.y,6);
    assert.ok([6,7].includes(reserve.x));
    assert.equal(budget.totalPlannedRounds,budget.roundsNeeded);
  }else if(kind==='preferred'){
    assert.deepEqual([reserve.x,reserve.y,reserve.roomId],[3,3,1]);
  }else{
    assert.equal(reserve,undefined);
    assert.equal(budget.reserveRounds,0);
  }
}


 // R517 generated-floor census: use the actual world, systems, progression
 // and ammunition placement owners, not the hand-built small-room fixture.
 // The topology check permits doors to be opened. It is deliberately not a
 // claim that every route is immediately safe or unlocked in live gameplay.
{
  const source=read('game-play.js');
  const code=[
    'const window={addEventListener(){}};const setInterval=()=>0,clearInterval=()=>{};',
    ...['config.js','world.js','progression.js','systems.js'].map(read),
    'const C=window.CCG_CONFIG,W=window.CCGWorld,PGR=window.CCGProgression,SYS=window.CCGSystems;let host,world,run;',
    take('r516ReserveReinforcementControls','spawnPuzzleAmbush',source),
    take('r417NpcAt','r417BumpNpc',source),
    take('r422ForbiddenLootCell','r423LocalLootCell',source),
    read('v10-26-ammo-budget.js'),
    `return {generate(seed,floor){
      run=PGR.makeRun({seed});run.floor=floor;
      world=W.generate(PGR.floorSeed(run));world.floor=floor;
      host=W.createHostState(world);SYS.decorate(world,host,run);
      const budget=window.CCGLostSizzlerAmmoBudgetV126.ensureAmmoPacks();
      const footprint=r516ReserveReinforcementControls(SYS.lootForbiddenCells(host));
      for(const q of [world.start,world.exit,host.rescue])if(q)footprint.add(q.x+","+q.y);
      const valid=item=>{const active=item.active;item.active=false;
        try{return r429LootCellValid(item.x,item.y,footprint)}
        finally{item.active=active}};
      return {world,host,budget,valid};
    }}`
  ].join('\n');
  const generated=new Function(code)();
  let worlds=0,packs=0,reserves=0;
  const key=q=>q.x+','+q.y;
  for(let floor=1;floor<=15;floor++)for(let sample=0;sample<3;sample++){
    const seed='R517-SAFETY-'+sample;
    const {world,host,budget,valid}=generated.generate(seed,floor);
    const label=seed+'-F'+floor;
    const doors=new Set(host.doors.map(key)),seen=new Set([key(world.start)]),queue=[world.start];
    for(let j=0;j<queue.length;j++)for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=queue[j].x+dx,y=queue[j].y+dy,k=x+','+y;
      if(seen.has(k)||(world.map[y]?.[x]!==0&&!doors.has(k)))continue;
      seen.add(k);queue.push({x,y});
    }
    const supplies=host.items.filter(q=>q.active&&(q.kind==='ammo'||q.kind==='mana'));
    assert.equal(new Set(supplies.map(key)).size,supplies.length,label+' duplicate cells');
    assert.ok(budget.meetsAccuracyBudget,label+' budget deficit');
    assert.equal(budget.actualPacks,supplies.length,label+' pack count');
    for(const item of supplies){
      assert.ok(seen.has(key(item)),label+' disconnected '+item.id);
      assert.ok(valid(item),label+' unsafe '+item.id);
    }
    worlds++;packs+=supplies.length;reserves+=supplies.filter(q=>q.v130ReserveAmmo).length;
  }
  assert.equal(worlds,45);assert.ok(packs>0&&reserves>0,'exercise both kinds of ammunition');
  console.log('Generated ammo safety:',worlds,'worlds,',packs,'packs,',reserves,'reserves');
}

console.log('Solo ammo transition, actual damage and recursive defeat, pickup amounts, exclusions and placement passed');
