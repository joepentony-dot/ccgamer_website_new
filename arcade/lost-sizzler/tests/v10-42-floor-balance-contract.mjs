import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../..');
const source=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/v10-42-floor-balance.js'),'utf8');
const loader=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/v10-41-r30-buglog.js'),'utf8');
const bootstrap=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/v10-42-bootstrap.js'),'utf8');
const config=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/config.js'),'utf8');
const localRuntime=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/game-local-runtime.js'),'utf8');
const gamePlay=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/game-play.js'),'utf8');
const systemsSource=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/systems.js'),'utf8');
const progressionSource=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/progression.js'),'utf8');
const assert=(condition,message)=>{if(!condition)throw new Error(message)};

const systems={decorate(_world,host){return host}};
const sandbox={
  window:{
    CCG_CONFIG:{maxFloors:15},
    CCGSystems:systems,
    CCGLostSizzlerV142FiveDepthCampaign:{version:'V10.42'}
  },
  console,
  setInterval(){return 1},
  clearInterval(){},
  addEventListener(){}
};
vm.runInNewContext(source,sandbox,{filename:'v10-42-floor-balance.js'});
const api=sandbox.window.CCGLostSizzlerV142FloorBalance;
assert(api,'Progressive floor balance API must install.');
assert(loader.includes('v10-42-bootstrap.js'),'Canonical late loader must hand V10.42 activation to the ordered bootstrap.');
assert(bootstrap.includes('v10-42-floor-balance.js'),'Authoritative V10.42 bootstrap must activate progressive combat balance.');
assert(bootstrap.indexOf('v10-42-five-depth-campaign.js')<bootstrap.indexOf('v10-42-floor-balance.js'),'Five-depth campaign state must exist before the floor-balance wrapper installs.');
assert(bootstrap.indexOf('v10-42-floor-balance.js')<bootstrap.indexOf('v10-42-tutorial-campaign.js'),'Floor combat balance must install before presentation-only Tutorial copy.');
assert(bootstrap.indexOf('v10-42-floor-balance.js')<bootstrap.indexOf('v10-42-zero-server-release.js'),'Floor combat balance must install before the production release-policy guard.');
assert(bootstrap.indexOf('v10-42-floor-balance.js')<bootstrap.indexOf('v10-42-r1-stability.js'),'Floor combat balance must install before final V10.42 stability protection.');
assert(config.includes('CASUAL:{enemyHp:.68,enemyDamage:.55,enemyTempo:.72,enemyPopulation:.70,damageGraceMs:1350,loot:1.25,ammo:1.4,stalker:.68}'),'Casual must materially reduce HP, damage, attack tempo and roaming population while extending the damage grace window.');
assert(systemsSource.includes('const populationScale=Math.max(.5,Math.min(1,Number(diff.enemyPopulation??1)))'),'Dungeon decoration must apply the selected difficulty population scale.');
assert(systemsSource.includes('!e.follower&&!e.guardian&&!e.champion&&!e.deathStalker&&!e.voidStalker&&!e.spider&&!e.skeleton&&!e.furnitureEnemy'),'Population scaling must preserve named, objective and authored special encounters.');
assert(systemsSource.includes('host.v142DifficultyPopulation'),'Runtime diagnostics must expose the applied Casual crowd reduction.');
assert(localRuntime.includes('Number(dt||0)*tempo'),'Authoritative enemy AI must apply the difficulty enemyTempo multiplier.');
assert(gamePlay.includes('PGR.difficulty(run)?.damageGraceMs||800'),'Player damage recovery must honour the longer Casual damage grace window.');
assert(progressionSource.includes('const roll=r(),weaponCut=.34+idx*.04'),'Chest loot must derive scarce armour/potion bands from the weapon cutoff.');
assert(progressionSource.includes('if(roll<weaponCut+.06)return{kind:"armour"'),'Routine chest armour must occupy only a six-point probability band.');
assert(progressionSource.includes('if(roll<weaponCut+.07)return{kind:"potion"'),'Routine Restoration Potions must occupy a one-point band, reduced from three.');

const expectedDamage=[.80,.84,.88,.92,.96,1.00,1.04,1.08,1.12,1.16,1.20,1.23,1.26,1.29,1.32];
for(let floor=1;floor<=15;floor++){
  assert(Math.abs(api.damageFor({floor})-expectedDamage[floor-1])<1e-9,`Floor ${floor} damage scale changed unexpectedly.`);
}
for(let floor=2;floor<=15;floor++){
  assert(api.damageFor({floor})>=api.damageFor({floor:floor-1}),`Enemy damage must not decrease from Floor ${floor-1} to Floor ${floor}.`);
  assert(api.eliteFor({floor})>=api.eliteFor({floor:floor-1}),`Elite pressure must not decrease from Floor ${floor-1} to Floor ${floor}.`);
}

const makeEnemy=(overrides={})=>({id:'enemy',kind:'scout',hp:10,maxHp:10,alive:true,attackCooldown:500,damageScale:1,namedDamageScale:1,...overrides});
const opening={enemies:[makeEnemy({id:'opening',kind:'charger',chargeCooldown:300})]};
api.applyCombatBalance(opening,{floor:1});
assert(opening.enemies[0].damageScale===.8,'Floor 1 projectile damage must be reduced while the player learns the systems.');
assert(opening.enemies[0].namedDamageScale===.8,'Floor 1 melee damage must be reduced while the player learns the systems.');
assert(opening.enemies[0].attackCooldown>=700,'Floor 1 attacks need a minimum reaction window.');
assert(opening.enemies[0].chargeCooldown>=1200,'Floor 1 charger attacks need a longer telegraph window.');

const midpoint={enemies:[makeEnemy({id:'mid'})]};
api.applyCombatBalance(midpoint,{floor:6});
assert(midpoint.enemies[0].damageScale===1,'Floor 6 must be the stabilized baseline combat damage point.');

const finalNamed={enemies:[makeEnemy({id:'boss',kind:'champion',hp:20,maxHp:20,armor:4,maxArmor:4,champion:true})]};
api.applyCombatBalance(finalNamed,{floor:15});
const boss=finalNamed.enemies[0];
assert(boss.damageScale>1.6,'Named Floor 15 threats must gain a controlled extra damage multiplier beyond ordinary enemies.');
assert(boss.maxHp===22,'Named Floor 15 threats should gain only a controlled 10% HP finalizer, not turn into extreme HP sponges.');
assert(boss.maxArmor===5,'Named Floor 15 threats should receive one additional armour point.');
assert(finalNamed.v142CombatBalance.floor===15,'Runtime diagnostics must expose the active combat-balance floor.');

console.log('Lost Sizzler V10.42 progressive floor combat balance contract passed through the ordered bootstrap.');
 // R219 capacity migration: use actual config and progression rather than a
 // fixture with a hard-coded inventory limit.
const saveStore=new Map();
const saveContext={window:{},localStorage:{getItem:k=>saveStore.get(k)??null,setItem:(k,v)=>saveStore.set(k,String(v)),removeItem:k=>saveStore.delete(k)}};
vm.runInNewContext(config,saveContext);
vm.runInNewContext(progressionSource,saveContext);
const progress=saveContext.window.CCGProgression;
assert(saveContext.window.CCG_CONFIG.player.startingInventorySlots===5,'New inventory starts with five slots.');
assert(saveContext.window.CCG_CONFIG.player.inventorySlots===8,'Maximum inventory capacity must be eight.');
for(let oldSlots=3;oldSlots<=6;oldSlots++){
  const inventory=Array.from({length:oldSlots},(_,i)=>({kind:'wearable',name:'Gear '+i,slot:'body',qty:1}));
  const legacy={inventorySlots:oldSlots,inventory,wearables:{head:{name:'Old helm'}}};
  const data={version:'V10.3',run:{floor:3},player:legacy,player2:{inventorySlots:4,inventory:[]},score:123};
  assert(progress.saveCheckpointData(data),'Legacy save is writable.');
  const loaded=progress.loadCheckpoint();
  assert(loaded.player.inventorySlots===oldSlots+2,'Legacy expansion count is preserved.');
  assert(loaded.player.inventoryCapacityVersion===2,'Migration revision is stored.');
  assert(JSON.stringify(loaded.player.inventory)===JSON.stringify(inventory),'Carried equipment is unchanged.');
  assert(JSON.stringify(loaded.player.wearables)===JSON.stringify(legacy.wearables),'Worn equipment is unchanged.');
  assert(loaded.player2.inventorySlots===6&&loaded.score===123,'Second player and score survive.');
  const updated=progress.makeCheckpoint(loaded.run,loaded.player,loaded.player2,loaded.score);
  progress.saveCheckpointData(updated);
  const reloaded=progress.loadCheckpoint();
  assert(reloaded.player.inventorySlots===oldSlots+2&&reloaded.player2.inventorySlots===6,'Repeated save/reload cannot award more slots.');
  assert(JSON.stringify(reloaded.player.inventory)===JSON.stringify(inventory),'Repeat restore preserves gear.');
  assert(reloaded.player.inventoryCapacityVersion===2&&reloaded.player2.inventoryCapacityVersion===2,'Both migration markers persist.');
  const fromLegacy=progress.makeCheckpoint(data.run,JSON.parse(JSON.stringify(legacy)),null,123);
  assert(fromLegacy.player.inventorySlots===oldSlots+2,'First checkpoint capture migrates a previously unmigrated player.');
}
console.log('R219 legacy inventory capacity migration passed.');

 // R219 ordinary loot budget, tested with the actual seeded world generator.
 // Special rewards and decorated worlds have separate owners.
const lootWorldSource=fs.readFileSync(path.join(root,'arcade/lost-sizzler/js/world.js'),'utf8');
const lootContext={window:{}};
vm.runInNewContext(config,lootContext);
vm.runInNewContext(lootWorldSource,lootContext);
const lootWorld=lootContext.window.CCGWorld;
for(let sample=0;sample<10;sample++){
  let potionTotal=0;
  for(let floor=1;floor<=5;floor++){
    const world=lootWorld.generate('r219-balance-'+sample+'-'+floor);
    world.floor=floor;
    const host=lootWorld.createHostState(world);
    const ordinary=host.items.filter(item=>/^p\d+$/.test(item.id));
    const count=kind=>ordinary.filter(item=>item.kind===kind).length;
    assert(ordinary.length===42,'Ordinary loot budget must remain 42.');
    assert(count('potion')===floor%2,'Stored potion budget must alternate one and zero.');
    assert(count('health')===5,'Immediate health pickups must remain available.');
    assert(count('ammo')===4,'Ordinary ammunition availability must remain unchanged.');
    potionTotal+=count('potion');
  }
  assert(potionTotal===3,'Five-floor ordinary potion budget must be three.');
}
console.log('R219 ordinary potion balance regression passed across 50 generated floors.');
