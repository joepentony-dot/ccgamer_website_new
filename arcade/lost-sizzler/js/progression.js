window.CCGProgression=(()=>{
  "use strict";
  const C=window.CCG_CONFIG;
  const RARITY=C.loot.rarities;
  const rarityColour={"COMMON":"#c8c0d0","UNCOMMON":"#72ff9b","SIZZLER":"#6cecff","GOLD MEDAL":"#ffd85a","ZZAP! 97%":"#ff5bae"};
  const weapons=[
    {id:"pulse",name:"Pulse Blaster",element:"energy",power:1,delay:1,shots:1,ammo:1,desc:"Reliable single-shot blaster."},
    {id:"spread",name:"Spread Gun",element:"physical",power:1,delay:1.08,shots:3,ammo:1,desc:"Three-way spread at close and mid range."},
    {id:"pierce",name:"Piercing Beam",element:"energy",power:2,delay:1.22,shots:1,ammo:1,pierce:2,desc:"Cuts through more than one target."},
    {id:"repeater",name:"Rapid Repeater",element:"physical",power:1,delay:.58,shots:1,ammo:1,desc:"Fast fire at the cost of control."},
    {id:"fire",name:"Ember Lance",element:"fire",power:2,delay:1.35,shots:1,ammo:1,desc:"A concentrated fire strike. Costs one ammunition per shot."},
    {id:"shock",name:"Shockwave Emitter",element:"shock",power:2,delay:1.5,shots:8,ammo:1,ttl:4,desc:"Short-range blast in every direction. One trigger pull costs one ammo."}
  ];
  const modifiers=[
    {id:"turbo",name:"Turbo",apply:w=>{w.delay*=.84}},
    {id:"piercing",name:"Piercing",apply:w=>{w.pierce=(w.pierce||0)+1}},
    {id:"overclocked",name:"Overclocked",apply:w=>{w.power+=1;w.delay*=1.08}},
    {id:"efficient",name:"Efficient",apply:w=>{w.delay*=.92}},
    {id:"vampiric",name:"Vampiric",apply:w=>{w.vampiric=true}},
    {id:"longshot",name:"Longshot",apply:w=>{w.ttl=(w.ttl||18)+5}}
  ];
  const skills=[
    {id:"health",name:"Extra Life Bar",desc:"+1 maximum health and heal 1.",apply:p=>{p.maxHealth+=1;p.health=Math.min(p.maxHealth,p.health+1)},undo:p=>{p.maxHealth=Math.max(C.player.maxHealth,p.maxHealth-1);p.health=Math.min(p.health,p.maxHealth)}},
    {id:"ammo",name:"Bigger Magazine",desc:"+20 maximum ammo and refill 20.",apply:p=>{p.maxMana+=20;p.mana=Math.min(p.maxMana,p.mana+20)},undo:p=>{p.maxMana=Math.max(C.player.maxMana,p.maxMana-20);p.mana=Math.min(p.mana,p.maxMana)}},
    {id:"armour",name:"Armour Repair",desc:"Gain 2 armour immediately.",apply:p=>{p.armor=Math.min(armourCap(p),p.armor+2)},undo:p=>{p.armor=Math.max(0,p.armor-2)}},
    {id:"torch",name:"Torch Mastery",desc:"Torches last 6 seconds longer.",apply:p=>{p.torchBonusMs=(p.torchBonusMs||0)+6000},undo:p=>{p.torchBonusMs=Math.max(0,(p.torchBonusMs||0)-6000)}},
    {id:"dash",name:"Combat Dash",desc:"Dashing through an enemy deals 1 damage.",apply:p=>{p.dashDamage=(p.dashDamage||0)+1},undo:p=>{p.dashDamage=Math.max(0,(p.dashDamage||0)-1)}},
    {id:"scavenger",name:"Scavenger",desc:"Ammo packs provide 20% more ammunition.",apply:p=>{p.scavenger=(p.scavenger||0)+.2},undo:p=>{p.scavenger=Math.max(0,(p.scavenger||0)-.2)}},
    {id:"medic",name:"Medic",desc:"Potions restore 1 additional health.",apply:p=>{p.potionBonus=(p.potionBonus||0)+1},undo:p=>{p.potionBonus=Math.max(0,(p.potionBonus||0)-1)}},
    {id:"runner",name:"Quick Feet",desc:"Movement delay reduced by 5%.",apply:p=>{p.moveMultiplier=(p.moveMultiplier||1)*.95},undo:p=>{p.moveMultiplier=Math.min(1,(p.moveMultiplier||1)/.95)}},
    {id:"damage",name:"Hot Fire Button",desc:"+1 weapon damage.",apply:p=>{p.damageBonus=(p.damageBonus||0)+1},undo:p=>{p.damageBonus=Math.max(0,(p.damageBonus||0)-1)}}
  ];
  const floorModifiers=[
    {id:"LOW_AMMO",name:"LOW AMMO",desc:"Ammo pickups are scarcer, but weapon loot is better."},
    {id:"EXTRA_DARK",name:"EXTRA DARK",desc:"Normal vision is reduced by one tile radius."},
    {id:"ARMOURED_ENEMIES",name:"ARMOURED ENEMIES",desc:"Enemies have extra health."},
    {id:"DOUBLE_TREASURE",name:"DOUBLE TREASURE",desc:"More valuable chests appear deeper in the floor."},
    {id:"STALKER_ACTIVE",name:"COUNT VEYR ACTIVE",desc:"The stalker enters this floor much earlier."},
    {id:"RESTLESS_DUNGEON",name:"RESTLESS DUNGEON",desc:"Generators and room events activate more often."}
  ];
  const objectiveNames={keys:"Recover the three main vault keys",generators:"Destroy the monster generators",rescue:"Find and escort the trapped CCG follower",explore_guardian:"Map 70% of the floor and defeat its guardian",guardian:"Defeat the Zzap! Citadel guardian"};

  function seededPick(a,r=Math.random){return a[Math.floor(r()*a.length)]}
  function seedHash(text){let h=2166136261>>>0;for(const ch of String(text)){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)}return h>>>0}
  function seededRandom(text){let s=seedHash(text);return()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
  function localDailyKey(date=new Date()){
    const y=date.getFullYear(),m=String(date.getMonth()+1).padStart(2,"0"),d=String(date.getDate()).padStart(2,"0");
    return `${y}-${m}-${d}`;
  }
  function makeRun(opts={}){
    const difficulty=opts.difficulty&&C.difficulty[opts.difficulty]?opts.difficulty:"ARCADE";
    const seed=opts.seed||Math.random().toString(36).slice(2,10).toUpperCase();
    const treasureFloor=2+Math.floor(seededRandom(`${seed}-TREASURE-FLOOR`)()*4);
    return{
      floor:1,maxFloors:C.maxFloors,difficulty,seed,daily:Boolean(opts.daily),gold:0,score:0,alert:0,elapsed:0,
      treasureFloor,r505GalleryMix:opts.daily?0:1,r507AlarmMix:opts.daily?0:1,r511MawMix:opts.daily?0:1,r517GravewheelMix:opts.daily?0:1,
      bankedXP:0,floorXP:0,deepest:1,bankedGames:[],floorGames:[],modifier:null,
      enemyDefeats:[],
      stats:{kills:0,champions:0,secrets:0,damageTaken:0,friendlyFire:0,rooms:0,chests:0,shrines:0,generators:0,stalkerEscapes:0,floors:0,namedEncounters:0,namedDefeats:0,deathCachesRecovered:0,deaths:0},
      achievementQueue:[],floorComplete:false,runComplete:false,torchClueSeen:false,torchSequence:null,everEarnedXp:false,xpPeak:0,xpZeroDeaths:0,xpZeroDeathsByPlayer:{},consecutiveDeaths:0
    };
  }
  function floorInfo(run){return C.floors[Math.max(0,Math.min(C.floors.length-1,run.floor-1))]}
  function floorSeed(run){return `${run.seed}-F${run.floor}`}
  function chooseFloorModifier(run,r=null){
    if(run.floor===1)return null;
    const roll=r||((run?.daily)?seededRandom(`${run.seed}-MOD-F${run.floor}`):Math.random);
    if(run.floor>=3&&roll()<.28)return floorModifiers.find(x=>x.id==="STALKER_ACTIVE");
    return seededPick(floorModifiers,roll);
  }
  function objectiveFor(run){return floorInfo(run).objective}
  function objectiveLabel(run){return objectiveNames[objectiveFor(run)]||"Explore the dungeon"}
  function difficulty(run){return C.difficulty[run?.difficulty]||C.difficulty.ARCADE}
  function effectiveSight(player,run){
    let r=player.torchMs>0?C.player.torchRadius:C.player.sightRadius;
    if(player.torchMs<=0){
      if(run?.modifier?.id==="EXTRA_DARK")r=Math.max(3,r-1);
      if(String(run?.rareMutation||"").toUpperCase()==="DARKNESS")r=Math.max(3,r-2);
    }
    return r;
  }

  function rarityIndex(rarity){return Math.max(0,RARITY.indexOf(rarity))}
  function rollRarity(depth=0,floor=1,r=Math.random,bonus=0){
    const power=Math.min(1,depth/10+floor*.08+bonus);
    const n=r();
    if(n<.012+power*.015)return "ZZAP! 97%";
    if(n<.06+power*.06)return "GOLD MEDAL";
    if(n<.20+power*.11)return "SIZZLER";
    if(n<.52+power*.13)return "UNCOMMON";
    return "COMMON";
  }
  function generateWeapon(depth=0,floor=1,r=Math.random,bonus=0){
    const base={...seededPick(weapons,r)},rarity=rollRarity(depth,floor,r,bonus),idx=rarityIndex(rarity);
    base.rarity=rarity;base.colour=rarityColour[rarity];base.rating=1+idx*2+Math.floor(depth/4)+floor;
    if(idx>=1)base.power+=Math.floor((idx+1)/2);
    const modCount=idx>=4?2:idx>=2?1:0;base.mods=[];
    const pool=[...modifiers];for(let i=0;i<modCount&&pool.length;i++){const m=pool.splice(Math.floor(r()*pool.length),1)[0];base.mods.push(m.name);m.apply(base)}
    base.ammo=1;base.displayName=`${rarity} ${base.mods.length?base.mods.join(" ")+" ":""}${base.name}`;
    return base;
  }
  function lootForChest(chest,run,r=Math.random){
    const depth=chest.depth||0,bonus=run?.modifier?.id==="DOUBLE_TREASURE"?.18:0;
    const rarity=rollRarity(depth,run?.floor||1,r,bonus),idx=rarityIndex(rarity);
    const roll=r(),weaponCut=.34+idx*.04;
    if(roll<weaponCut)return{kind:"weaponLoot",weapon:generateWeapon(depth,run?.floor||1,r,bonus),rarity};
    if(roll<weaponCut+.06)return{kind:"armour",amount:2+idx,rarity,name:`${rarity} Armour Plate`};
    if(roll<weaponCut+.07)return{kind:"potion",amount:1,rarity,name:`${rarity} Restoration Potion`};
    if(roll<.76){
      const portable=r317PortableChestLoot(chest,run);
      if(portable)return portable;
      return{kind:"ammo",amount:38+idx*10,rarity,name:`${rarity} Ammo Cache`};
    }
    if(roll<.84)return{kind:"torch",rarity,name:`${rarity} Flaming Torch`};
    if(roll<.89)return{kind:"teleport",rarity,name:`${rarity} Teleport Spell`};
    if(roll<.93)return{kind:"rapid",rarity,name:`${rarity} Rapid-Fire Module`};
    if(roll<.965)return{kind:"mapReveal",rarity:"GOLD MEDAL",name:"Cartographer's Eye"};
    if(roll<.982)return{kind:"magicSack",rarity:"GOLD MEDAL",name:"Magic Sack"};
    return{kind:"artefact",rarity,name:`${rarity} CCG Artefact`,xp:120+idx*90};
  }
  function colourForRarity(r){return rarityColour[r]||rarityColour.COMMON}

  // The XP curve is calibrated around 100 XP ordinary kills, 250 XP named kills,
  // and 1–10 XP ordinary pickups, with 500 XP orbs. Floor caps remain authoritative.
  function xpNeed(level){level=Math.max(1,Math.floor(Number(level)||1));return 1000+level*350+level*level*75}
  function floorLevelCap(run){const floor=Math.max(1,Math.min(C.maxFloors,run?.floor||1));return C.levelCaps?.[floor-1]||Math.max(5,floor*3+2)}
  function xpCapacityToCap(player,cap){let level=Math.max(1,player?.level||1),xp=Math.max(0,player?.xp||0),capacity=0;if(level>=cap)return 0;while(level<cap){capacity+=Math.max(0,xpNeed(level)-xp);level++;xp=0}return capacity}
  function restoreLostLevelProgression(player,levels=[]){
    const reached=new Set((levels||[]).map(level=>Math.max(1,Math.floor(Number(level)||1))));
    const queue=Array.isArray(player?.lostLevelProgression)?player.lostLevelProgression:[];
    if(!reached.size||!queue.length)return[];
    const remaining=[],restored=[];
    for(const record of queue){
      const targetLevel=Math.max(2,Math.floor(Number(record?.targetLevel)||2));
      if(!reached.has(targetLevel)){remaining.push(record);continue}
      if(record?.pendingOnly){
        restored.push({targetLevel,pendingLevelRestored:true,skillId:null,skillName:"Unused level-up"});
        continue;
      }
      const skill=skills.find(row=>row.id===record?.skillId);
      if(!skill){
        restored.push({targetLevel,pendingLevelRestored:true,skillId:null,skillName:null});
        continue;
      }
      skill.apply(player);
      player.pendingLevels=Math.max(0,Math.floor(Number(player.pendingLevels)||0)-1);
      player.skills=Array.isArray(player.skills)?player.skills:[];
      player.skills.push(skill.id);
      restored.push({targetLevel,pendingLevelRestored:false,skillId:skill.id,skillName:skill.name});
    }
    player.lostLevelProgression=remaining;
    return restored;
  }
  function gainXP(player,run,amount,reason="Exploration"){
    const gross=Math.max(0,Math.round(amount)),cap=floorLevelCap(run);
    // The floor cap is a hard stop. Excess XP is discarded, never held for later.
    if((player.level||1)>=cap){player.xp=0;player.xpDebt=0;return{amount:0,gross,debtPaid:0,discarded:gross,capped:true,cap,reason,levels:[],restoredProgression:[]}}
    const capacity=xpCapacityToCap(player,cap),earned=Math.min(gross,capacity),discarded=Math.max(0,gross-earned);
    player.xpDebt=0;player.totalXp=(player.totalXp||0)+earned;player.xp=(player.xp||0)+earned;run.floorXP+=earned;
    if(earned>0){player.everEarnedXp=true;run.everEarnedXp=true;run.xpPeak=Math.max(run.xpPeak||0,player.totalXp||0)}
    const levels=[];
    while((player.level||1)<cap&&player.xp>=xpNeed(player.level||1)){player.xp-=xpNeed(player.level||1);player.level=(player.level||1)+1;player.pendingLevels=(player.pendingLevels||0)+1;levels.push(player.level)}
    const restoredProgression=restoreLostLevelProgression(player,levels);
    if((player.level||1)>=cap)player.xp=0;
    return{amount:earned,gross,debtPaid:0,discarded,capped:(player.level||1)>=cap,cap,reason,levels,restoredProgression};
  }
  function skillChoices(player,r=Math.random){
    const pool=[...skills],out=[];while(out.length<3&&pool.length){out.push(pool.splice(Math.floor(r()*pool.length),1)[0])}return out;
  }
  function applySkill(player,id){const s=skills.find(x=>x.id===id);if(!s)return null;s.apply(player);player.pendingLevels=Math.max(0,(player.pendingLevels||1)-1);player.skills=player.skills||[];player.skills.push(id);return s}
  function removeLastSkill(player){player.skills=player.skills||[];const id=player.skills.pop();if(!id)return null;const s=skills.find(x=>x.id===id);s?.undo?.(player);return s||null}

  const stackableKinds=new Set(["potion","torch","teleport","banishment","mapReveal","artefact","repairKit","ammoPouch","greaterPotion","guardianCharm","smokeBomb","berserkerElixir","explorerCompass"]);
  function itemQty(item){return Math.max(1,Math.floor(Number(item?.qty)||1))}
  function stackKey(item){if(!item||!stackableKinds.has(item.kind))return null;return item.kind}
  // Capacity revision 2 adds two starting slots without removing purchased upgrades.
  // The per-player marker travels with the checkpoint; repeating restore is idempotent.
  function inventoryCapacity(player){
    const start=C.player.startingInventorySlots,max=C.player.inventorySlots;
    if(!player)return start;
    const raw=Number(player.inventorySlots),valid=Number.isFinite(raw)&&raw>=3;
    const prior=valid?Math.floor(raw):start;
    const expanded=player.inventoryCapacityVersion===2?prior:valid&&prior<=6?prior+2:prior;
    const capacity=Math.max(start,Math.min(max,expanded));
    player.inventorySlots=capacity;player.inventoryCapacityVersion=2;
    return capacity
  }
  function armourCap(player){
    const gear=player?.wearables&&typeof player.wearables==="object"?Object.values(player.wearables):[];
    const bonus=gear.reduce((sum,item)=>sum+Math.max(0,Math.floor(Number(item?.armourBonus)||0)),0);
    return 12+Math.min(9,bonus)
  }
  // R377: read the currently equipped item, not a mutable copy of skill bonuses.
  function wearableTorchBonus(player){return Math.max(0,Math.min(18000,Number(player?.wearables?.head?.torchBonusMs)||0))}
  function wearablePotionBonus(player){return Math.max(0,Math.min(3,Math.floor(Number(player?.wearables?.trinket?.potionBonus)||0)))}
  function magicSackTier(player){return Math.max(0,Math.min(3,Math.floor(Number(player?.magicSacks)||0)))}
  function stackLimit(item,player=null){
    if(item?.kind==="artefact")return Number.POSITIVE_INFINITY;
    if(item?.kind==="banishment")return 1;
    const base=({potion:10,torch:5,teleport:10,mapReveal:2,repairKit:3,ammoPouch:3,greaterPotion:2,guardianCharm:2,smokeBomb:2,berserkerElixir:2,explorerCompass:2})[item?.kind];
    return base==null?Number.POSITIVE_INFINITY:base+magicSackTier(player)
  }
  function compactInventory(player){
    if(!player)return 0;
    const source=Array.isArray(player.inventory)?player.inventory:[],out=[];let merged=0;
    for(const original of source){
      if(!original)continue;
      if(original.kind==="banishment"){
        const quantity=itemQty(original),existing=out.find(row=>row?.kind==="banishment");
        if(existing){merged+=quantity;continue}
        out.push({...original,name:"Ward-Break Charge",short:"WARD BREAK",qty:1});
        merged+=Math.max(0,quantity-1);continue
      }
      const key=stackKey(original),limit=stackLimit(original,player);
      if(!key||!Number.isFinite(limit)){out.push({...original,qty:itemQty(original)});continue}
      let remaining=itemQty(original);
      while(remaining>0){
        const existing=out.find(row=>stackKey(row)===key&&itemQty(row)<limit);
        if(existing){const add=Math.min(remaining,limit-itemQty(existing));existing.qty=itemQty(existing)+add;remaining-=add;merged+=add;continue}
        const add=Math.min(remaining,limit);out.push({...original,qty:add});remaining-=add
      }
    }
    player.inventory=out;return merged
  }
  function inventoryCanAdd(player,item){
    if(!player||!item)return false;
    compactInventory(player);const inv=player.inventory||[],free=Math.max(0,inventoryCapacity(player)-inv.length),qty=itemQty(item);
    if(item.kind==="banishment")return qty===1&&!inv.some(x=>x?.kind==="banishment")&&free>0;
    const key=stackKey(item),limit=stackLimit(item,player);
    const spare=key?inv.filter(x=>stackKey(x)===key).reduce((n,x)=>n+Math.max(0,limit-itemQty(x)),0):0;
    return spare>=qty||(free>0&&spare+free*limit>=qty)
  }
  function inventoryAdd(player,item){player.inventory=player.inventory||[];compactInventory(player);if(item?.kind==="banishment"){if(player.inventory.some(x=>x?.kind==="banishment")||player.inventory.length>=inventoryCapacity(player))return false;player.inventory.push({...item,name:"Ward-Break Charge",short:"WARD BREAK",qty:1});return true}const before=player.inventory.map(cloneItem);let remaining=itemQty(item),key=stackKey(item),limit=stackLimit(item,player);while(remaining>0){const existing=key?player.inventory.find(x=>stackKey(x)===key&&itemQty(x)<limit):null;if(existing){const add=Math.min(remaining,limit-itemQty(existing));existing.qty=itemQty(existing)+add;remaining-=add;continue}if(player.inventory.length>=inventoryCapacity(player)){player.inventory=before;return false}const add=Math.min(remaining,limit);player.inventory.push({...item,qty:add});remaining-=add}compactInventory(player);return true}
  function inventoryRemove(player,index,amount=1){player.inventory=player.inventory||[];if(index<0||index>=player.inventory.length)return null;const it=player.inventory[index],qty=itemQty(it),take=Math.max(1,Math.min(qty,Math.floor(Number(amount)||1)));if(qty>take){it.qty=qty-take;return{...it,qty:take}}return player.inventory.splice(index,1)[0]}
  // R297 merchant transactions: use the existing purse field from the Gold
  // foundation, without installing its obsolete weapon/Essence wrappers.
  function merchantGoldBalance(run){const n=run?.gold;return Number.isSafeInteger(n)&&n>=0?n:0}
  function merchantSaleUnit(item){
    if(!item||item.equipped||item.quest||item.essential||item.locked||item.r115TrialSupply)return 0;
    if(item.kind==="wearable"){
      if(!["head","body","hands","feet","trinket"].includes(item.slot))return 0;
      return 2+Math.max(0,RARITY.indexOf(item.rarity))*2;
    }
    // Standard supply begins at 2 Gold; one Gold resale can never profit
    // against the current price ladder. Map stock costs 5 Gold.
    return ({potion:1,torch:1,teleport:1,mapReveal:2,repairKit:1,ammoPouch:1,greaterPotion:1,guardianCharm:1,smokeBomb:1,berserkerElixir:1,explorerCompass:1})[item.kind]||0;
  }
  function merchantSaleQuote(player,index,amount=1){
    if(!player||!Number.isSafeInteger(index)||index<0||!Number.isSafeInteger(amount)||amount<=0)return null;
    const item=player.inventory?.[index],unit=merchantSaleUnit(item);
    if(!unit||!item||amount>itemQty(item)||Object.values(player.wearables||{}).includes(item)||player.weapon===item)return null;
    const proceeds=unit*amount;if(!Number.isSafeInteger(proceeds))return null;
    return {index,amount,unit,proceeds,item};
  }
  function merchantSell(run,player,quote){
    if(!run||!quote||(Number(run.floor)===7&&quote.item?.kind==="torch"))return null;
    const current=merchantSaleQuote(player,quote.index,quote.amount);
    if(!current||current.item!==quote.item||current.unit!==quote.unit||current.proceeds!==quote.proceeds)return null;
    // A quote is single-use even when a stack survives the sale. Reject stale
    // quantities after another transaction or a double click.
    if(quote.used||!Number.isSafeInteger(quote.quantity)||quote.quantity!==itemQty(current.item))return null;
    const gold=merchantGoldBalance(run)+current.proceeds;
    if(!Number.isSafeInteger(gold))return null;
    const removed=inventoryRemove(player,current.index,current.amount);
    if(!removed)return null;
    quote.used=true;run.gold=gold;
    return {kind:removed.kind,name:removed.name||removed.kind,quantity:current.amount,proceeds:current.proceeds,gold};
  }
  function merchantQuote(player,index,amount=1){
    const quote=merchantSaleQuote(player,index,amount);
    return quote?{...quote,quantity:itemQty(quote.item),used:false}:null;
  }
  function merchantSackPrice(player){return 10+5*magicSackTier(player)}
  function merchantBuySack(run,player){
    if(!run||!player||magicSackTier(player)>=3)return null;
    const price=merchantSackPrice(player),gold=merchantGoldBalance(run);
    if(gold<price)return null;
    player.magicSacks=magicSackTier(player)+1;run.gold=gold-price;compactInventory(player);
    return {tier:player.magicSacks,price,gold:run.gold};
  }
  // R313: portable supplies, shared by merchant, pack and use owners.
  const portableSupplies=Object.freeze({
    repairKit:Object.freeze({kind:"repairKit",name:"Field Repair Kit",short:"REPAIR",amount:3}),
    ammoPouch:Object.freeze({kind:"ammoPouch",name:"Reserve Ammo Pouch",short:"AMMO POUCH",amount:30}),
    greaterPotion:Object.freeze({kind:"greaterPotion",name:"Greater Restoration Potion",short:"GREATER POTION",amount:8}),
    guardianCharm:Object.freeze({kind:"guardianCharm",name:"Guardian’s Charm",short:"CHARM",amount:1}),
    smokeBomb:Object.freeze({kind:"smokeBomb",name:"Smoke Bomb",short:"SMOKE",amount:6000}),
    berserkerElixir:Object.freeze({kind:"berserkerElixir",name:"Berserker’s Elixir",short:"ELIXIR",amount:12000}),
    explorerCompass:Object.freeze({kind:"explorerCompass",name:"Explorer’s Compass",short:"COMPASS",amount:45000})
  });
  function portableSupplyPool(run){
    const f=Number(run?.floor);
    if(!run||run.daily||run.specialMode||run.tutorial||!Number.isInteger(f)||f<3||f>15)return [];
    return ["repairKit","ammoPouch",...(f>=4?["explorerCompass"]:[]),...(f>=5?["greaterPotion","guardianCharm","smokeBomb"]:[]),...(f>=7?["berserkerElixir"]:[])];
  }
  function portableSupplyHash(value){let n=2166136261;for(const ch of String(value)){n^=ch.charCodeAt(0);n=Math.imul(n,16777619)}return n>>>0}
  function portableLootForFloor(run,salt){
    const pool=portableSupplyPool(run);if(!pool.length)return null;
    const def=portableSupply(pool[portableSupplyHash(String(run.seed)+"|"+run.floor+"|"+salt)%pool.length]);
    return {kind:def.kind,name:def.name,short:def.short,qty:1,rarity:"UNCOMMON"};
  }
  function r317PortableChestLoot(chest,run){
    if(!/^chest\d+$/.test(String(chest?.id||""))||chest.loot||chest.weightBridgeReward||chest.memoryPuzzleReward||chest.torchPuzzleReward||chest.secretPassage||chest.r115TrialReward||chest.v142WardenCache||chest.r300ExpeditionCache||chest.r305VaultCache||chest.r309RuneCache)return null;
    if(portableSupplyHash(String(run?.seed)+"|"+run?.floor+"|"+chest.id+"|supply-chest")%100>=35)return null;
    return portableLootForFloor(run,chest.id+"|chest-kind");
  }
  function portableSupply(kind){return Object.hasOwn(portableSupplies,kind)?portableSupplies[kind]:null}
  // R319: existing NPC identities now determine their portable stock.
  // Essential base stock is unchanged and no shop restocks by reopening.
  function portableMerchantProfile(run,shop){
    const pool=portableSupplyPool(run),kind=shop?.shopType;
    if(!shop||shop.v142Alchemist||/ALCHEMIST/i.test(String(shop.title||"")))return {label:"ALCHEMIST",stock:[]};
    if(kind!=="entrance"&&kind!=="hidden")return {label:"GENERAL SUPPLIES",stock:pool.map(id=>({id,limit:null}))};
    const floor=Number(run?.floor)||1,service=shop.stage7Service;
    const role=kind==="entrance"?"supply":service==="artefact"||service==="research"?service:floor%2===0?"research":"artefact";
    const order=role==="supply"?["repairKit","ammoPouch","greaterPotion","smokeBomb","explorerCompass","guardianCharm","berserkerElixir"]:role==="artefact"?["guardianCharm","berserkerElixir","smokeBomb","repairKit","greaterPotion","explorerCompass","ammoPouch"]:["explorerCompass","smokeBomb","greaterPotion","guardianCharm","berserkerElixir","ammoPouch","repairKit"];
    const available=order.filter(id=>pool.includes(id)),fixed=available.slice(0,role==="supply"?2:3),rotate=available.slice(fixed.length);
    if(rotate.length){const pick=portableSupplyHash(String(run?.seed)+"|"+floor+"|"+String(shop.id)+"|stock")%rotate.length;fixed.push(rotate[pick])}
    const stock=fixed.map((id,i)=>({id,limit:role==="supply"&&i<2?null:role==="supply"?1:2}));
    return {label:role==="supply"?"QUARTERMASTER SUPPLIES":role==="artefact"?"RELIC & COMBAT SUPPLIES":"EXPLORER & ALCHEMY SUPPLIES",stock};
  }
  function portableMerchantStock(run,shop,kind){
    const row=portableMerchantProfile(run,shop).stock.find(q=>q.id===kind);
    if(!row)return null;
    const purchased=Number(shop?.r319PortablePurchases?.[kind]||0);
    if(!Number.isSafeInteger(purchased)||purchased<0)return null;
    return {...row,remaining:row.limit===null?null:Math.max(0,row.limit-purchased)};
  }
  function buyPortableSupply(run,player,shop,kind){
    const def=portableSupply(kind);if(!def||!run||!player||!shop)return null;
    const stock=portableMerchantStock(run,shop,kind);if(!stock||stock.remaining===0)return null;
    const purchases=Number(shop.goldPurchases??0);
    if(!Number.isSafeInteger(purchases)||purchases<0||!Number.isSafeInteger(purchases+2))return null;
    const price=purchases+2,gold=merchantGoldBalance(run);
    if(gold<price||!inventoryAdd(player,{kind,name:def.name,short:def.short,qty:1}))return null;
    run.gold=gold-price;shop.goldPurchases=purchases+1;if(stock.limit!==null){shop.r319PortablePurchases=shop.r319PortablePurchases||{};shop.r319PortablePurchases[kind]=(shop.r319PortablePurchases[kind]||0)+1}return {price,gold:run.gold,name:def.name};
  }
  function usePortableSupply(player,index){
    const item=player?.inventory?.[index],def=portableSupply(item?.kind);
    if(!def||!Number.isFinite(player.health)||player.health<=0)return null;
    if(def.kind==="smokeBomb"||def.kind==="berserkerElixir"||def.kind==="explorerCompass"){
      const key=def.kind==="smokeBomb"?"r315SmokeMs":def.kind==="explorerCompass"?"r316CompassMs":"r315ElixirMs";
      if(Number(player[key])>0||!inventoryRemove(player,index,1))return null;
      player[key]=def.amount;return {kind:def.kind,name:def.name,amount:def.amount};
    }
    if(def.kind==="guardianCharm"){
      if(player.r314GuardianCharm===true||!inventoryRemove(player,index,1))return null;
      player.r314GuardianCharm=true;return {kind:def.kind,name:def.name,amount:1};
    }
    const key=def.kind==="repairKit"?"armor":def.kind==="greaterPotion"?"health":"mana",cap=def.kind==="repairKit"?armourCap(player):def.kind==="greaterPotion"?player.maxHealth:player.maxMana;
    const before=Number(player[key]);if(!Number.isFinite(before)||!Number.isFinite(cap)||before<0||cap<=before)return null;
    const amount=Math.min(def.amount,cap-before);if(amount<=0||!inventoryRemove(player,index,1))return null;
    player[key]=before+amount;return {kind:def.kind,name:def.name,amount};
  }
  // A charm absorbs one valid ordinary hostile hit, never environmental
  // damage, friendly fire or mandatory ward-dependent hunter attacks.
  function absorbGuardianCharm(player,damage,friendly,source,environment){
    if(player?.r314GuardianCharm!==true||!Number.isFinite(damage)||damage<=0||friendly||environment||/death stalker|count veyr|count loadula|ward[- ]?break|boulder|lava|poison|burn|hazard/i.test(String(source||"")))return false;
    player.r314GuardianCharm=false;return true;
  }
  function tickTacticalSupplies(player,dt){
    if(!player||!Number.isFinite(dt)||dt<=0)return;
    for(const key of ["r315SmokeMs","r315ElixirMs","r316CompassMs"])if(Number(player[key])>0)player[key]=Math.max(0,Number(player[key])-dt);
  }
  function tacticalShotBonus(player){return Number(player?.r315ElixirMs)>0?1:0}
  function breakSmoke(player){if(Number(player?.r315SmokeMs)>0)player.r315SmokeMs=0}
  // R318: read-only pack presentation. The canonical render owner has
  // already normalised capacity; never compact or reorder in a UI query.
  function inventoryOverview(player){
    const inv=Array.isArray(player?.inventory)?player.inventory:[],max=Math.max(0,Number(C.player.inventorySlots)||0),raw=Number(player?.inventorySlots),capacity=Math.max(0,Math.min(max,Number.isFinite(raw)?Math.floor(raw):Number(C.player.startingInventorySlots)||0));
    const used=inv.filter(Boolean).length;
    return {used,capacity,free:Math.max(0,capacity-used),locked:Math.max(0,max-capacity),sacks:magicSackTier(player),full:used>=capacity};
  }
  function inventoryStackDisplay(player,item){
    if(!item)return null;
    const quantity=itemQty(item),limit=stackLimit(item,player),stackable=Boolean(stackKey(item)&&Number.isFinite(limit));
    return {quantity,limit:stackable?limit:null,spare:stackable?Math.max(0,limit-quantity):0,fill:stackable?Math.min(100,Math.round(quantity*100/limit)):0};
  }
  function portableSupplyStatus(player,item){
    const def=portableSupply(item?.kind);if(!def)return "";
    if(Number(player?.health)<=0)return "UNAVAILABLE";
    if(item.kind==="guardianCharm")return player.r314GuardianCharm===true?"ALREADY ACTIVE":"READY";
    const timer=({smokeBomb:"r315SmokeMs",berserkerElixir:"r315ElixirMs",explorerCompass:"r316CompassMs"})[item.kind];
    if(timer)return Number(player[timer])>0?"ALREADY ACTIVE":item.kind==="explorerCompass"?"CHECK ROUTE":"READY";
    const key=item.kind==="repairKit"?"armor":item.kind==="greaterPotion"?"health":"mana",cap=item.kind==="repairKit"?armourCap(player):item.kind==="greaterPotion"?player.maxHealth:player.maxMana;
    return Number(player[key])>=Number(cap)?"RESOURCE FULL":"READY";
  }
  function firstInventory(player,kind){return (player.inventory||[]).findIndex(x=>x.kind===kind)}
  function inventoryCount(player){return (player?.inventory||[]).reduce((n,it)=>n+itemQty(it),0)}
  function inventoryKindCount(player,kind){return (player?.inventory||[]).filter(it=>it.kind===kind).reduce((n,it)=>n+itemQty(it),0)}
  function inventoryLabel(item){if(!item)return "EMPTY";const base=item.short||item.name||item.kind.toUpperCase(),qty=itemQty(item);return qty>1?`${base} ×${qty}`:base}

  // R352: training may use the real economy/combat, but never campaign storage.
  function isTrainingSandbox(runState){
    const onboarding=window.CCGLostSizzlerOnboardingV120?.state;
    return Boolean(runState?.tutorialSandbox||onboarding?.active||onboarding?.tutorialRequested);
  }
  function bankFloor(run){
    if(isTrainingSandbox(run))return persistentCollection();
    run.bankedXP+=run.floorXP;run.floorXP=0;run.bankedGames.push(...run.floorGames);run.floorGames=[];run.stats.floors++;run.deepest=Math.max(run.deepest,run.floor);
    // Collection storage is optional. Never replace an unreadable library or
    // lose the choice to descend after the run has already banked this floor.
    const saved=readTitleCollection();
    if(!saved){run.collectionSavePending=true;return []}
    for(const g of run.bankedGames)if(!saved.includes(g))saved.push(g);
    try{
      localStorage.setItem("ccg-quest-collection",JSON.stringify(saved));
      delete run.collectionSavePending;
    }catch(_){run.collectionSavePending=true;return persistentCollection()}
    return saved;
  }
  function cloneItem(x){return x&&typeof x==="object"?{...x}:x}
  function deathDebtFor(player){return Math.max(1,Math.ceil(Math.max(0,player?.totalXp||0)*.12))}
  function applyDeathPenalty(player,score,run=null){
    const levelNeed=level=>window.CCGProgression?.xpNeed?.(level)||xpNeed(level),scoreBefore=Math.max(0,Math.floor(Number(score)||0)),scoreAfter=Math.floor(scoreBefore*.5),before=Math.max(0,Math.round(player?.totalXp||0)),levelBefore=Math.max(1,Number(player?.level||1)),progressBefore=Math.max(0,Number(player?.xp||0)),wanted=Math.max(1,Math.ceil(levelNeed(levelBefore)*.15)),loss=Math.min(before,wanted);let levelLost=false,lostSkill=null,progressionRecovery=null;
    if(loss<progressBefore)player.xp=progressBefore-loss;
    else if(levelBefore>1){
      const deficit=Math.max(1,loss-progressBefore),newLevel=levelBefore-1;
      player.level=newLevel;
      player.xp=Math.max(0,levelNeed(newLevel)-deficit);
      levelLost=true;
      const unused=Math.max(0,Math.floor(Number(player.pendingLevels)||0));
      if(unused>0){
        player.pendingLevels=unused-1;
        lostSkill={name:"Unused level-up"};
        progressionRecovery={targetLevel:levelBefore,pendingOnly:true,skillId:null,skillName:"Unused level-up"};
      }else{
        lostSkill=removeLastSkill(player);
        progressionRecovery={targetLevel:levelBefore,pendingOnly:false,skillId:lostSkill?.id||null,skillName:lostSkill?.name||null};
      }
      player.lostLevelProgression=Array.isArray(player.lostLevelProgression)?player.lostLevelProgression:[];
      player.lostLevelProgression.push({...progressionRecovery});
    }else player.xp=0;
    player.totalXp=Math.max(0,before-loss);player.xpDebt=0;const zeroKey=String(player?.id||"solo");let xpZeroDeaths=Math.max(0,Number(run?.xpZeroDeathsByPlayer?.[zeroKey]??(zeroKey==="solo"?(run?.xpZeroDeaths||0):0))),zeroWarning=false,gameOver=false;if(run){const floorLoss=Math.min(Math.max(0,Number(run.floorXP||0)),loss),bankedLoss=loss-floorLoss;run.floorXP=Math.max(0,Number(run.floorXP||0)-floorLoss);run.bankedXP=Math.max(0,Number(run.bankedXP||0)-bankedLoss);run.everEarnedXp=Boolean(run.everEarnedXp||before>0);run.xpPeak=Math.max(run.xpPeak||0,before);run.xpZeroDeathsByPlayer=run.xpZeroDeathsByPlayer&&typeof run.xpZeroDeathsByPlayer==="object"?run.xpZeroDeathsByPlayer:{};if(run.everEarnedXp&&player.totalXp===0){xpZeroDeaths=run.xpZeroDeathsByPlayer[zeroKey]=xpZeroDeaths+1;run.xpZeroDeaths=Math.max(run.xpZeroDeaths||0,...Object.values(run.xpZeroDeathsByPlayer).map(Number));zeroWarning=xpZeroDeaths===1;gameOver=xpZeroDeaths>=2}}
    return{score:scoreAfter,scoreLost:scoreBefore-scoreAfter,xpLost:loss,xpBefore:before,xpAfter:player.totalXp,levelBefore,levelAfter:player.level,levelLost,lostSkill:lostSkill?.name||null,progressionRecovery,xpZeroDeaths,zeroWarning,gameOver}
  }
  function createDeathCache(player,run,x,y){
    const carried=(player.inventory||[]).map(cloneItem),games=[...(run.floorGames||[])],armour=Math.max(0,Math.floor(Number(player?.armor)||0));
    player.inventory=[];player.armor=0;run.floorGames=[];
    return{id:`death-cache-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,x,y,kind:"deathCache",active:carried.length>0||games.length>0||armour>0,inventory:carried,games,armour,score:0,xp:0,createdFloor:run.floor||1};
  }
  function recoverDeathCache(player,run,cache){
    if(!cache?.active)return{recovered:0,games:0,remaining:0,score:0,xp:0,levels:[],progressionRecovered:false};let recovered=0;const remaining=[];
    for(const it of cache.inventory||[]){
      const stored=cloneItem(it),quantity=itemQty(stored);
      if(inventoryAdd(player,stored)){recovered+=quantity;continue}
      // Stackable consumables can partially refill existing stacks when the
      // bag is full. Commit successful single-item additions only; leave
      // every unclaimed item in the cache for a save/reload-safe retry.
      let moved=0;
      if(stored?.kind==="teleport"||["potion","torch","mapReveal"].includes(stored?.kind)){
        while(moved<quantity&&inventoryAdd(player,{...stored,qty:1})){moved++;recovered++}
      }
      if(moved<quantity)remaining.push({...stored,qty:quantity-moved})
    }
    const games=[...(cache.games||[])];for(const g of games)if(!(run.floorGames||[]).includes(g))run.floorGames.push(g);
    const cachedArmour=Math.max(0,Math.floor(Number(cache.armour)||0)),armourBefore=Math.max(0,Math.floor(Number(player?.armor)||0)),armourRoom=Math.max(0,armourCap(player)-armourBefore),armourRecovered=Math.min(cachedArmour,armourRoom);player.armor=armourBefore+armourRecovered;cache.armour=cachedArmour-armourRecovered;
    const recoveredScore=Math.max(0,Math.floor(Number(cache.score)||0)),cachedXP=Math.max(0,Math.floor(Number(cache.xp)||0)),xpResult=cachedXP?gainXP(player,run,cachedXP,"Death cache recovered"):{amount:0,discarded:0,levels:[],restoredProgression:[]};
    const restoredProgression=Array.isArray(xpResult.restoredProgression)?xpResult.restoredProgression:[];
    cache.inventory=remaining;cache.games=[];cache.score=0;cache.xp=0;cache.progressionRecovery=null;cache.active=remaining.length>0||Math.max(0,Number(cache.armour)||0)>0;
    if(!cache.active)run.stats.deathCachesRecovered=(run.stats.deathCachesRecovered||0)+1;
    const restoredSkill=restoredProgression.find(row=>row?.skillName&&!row.pendingLevelRestored)?.skillName||null;
    const pendingLevelRestored=restoredProgression.some(row=>row?.pendingLevelRestored);
    return{recovered,games:games.length,remaining:remaining.reduce((n,it)=>n+itemQty(it),0),armourRecovered,armourRemaining:Math.max(0,Number(cache.armour)||0),score:recoveredScore,xp:Number(xpResult.amount||0),xpDiscarded:Number(xpResult.discarded||0),levels:xpResult.levels||[],progressionRecovered:restoredProgression.length>0,restoredSkill,pendingLevelRestored,restoredLevel:(xpResult.levels||[]).length>0};
  }
  function loseFloorProgress(player,run){const cache=createDeathCache(player,run,player?.x||0,player?.y||0);return{lostXP:0,lostItem:cache.inventory?.[0]||null,cache}}
  function readTitleCollection(){
    try{
      const raw=localStorage.getItem("ccg-quest-collection");
      if(raw===null)return [];
      const saved=JSON.parse(raw);
      return Array.isArray(saved)?saved:null;
    }catch(_){return null}
  }
  function persistentCollection(){return readTitleCollection()||[]}
  function dailyResultKey(run){return `ccg-daily-result-${run?.dailyKey||localDailyKey()}`}
  function recordDailyResult(run,score,player){
    if(!run?.daily||isTrainingSandbox(run))return null;
    const result={date:run.dailyKey||localDailyKey(),score:Math.floor(score||0),deepest:run.deepest||run.floor||1,timeMs:Math.floor(run.elapsed||0),level:player?.level||1,completed:Boolean(run.runComplete&&run.deepest>=C.maxFloors)};
    try{
      const key=dailyResultKey(run),old=JSON.parse(localStorage.getItem(key)||"null");
      const better=!old||result.deepest>old.deepest||(result.deepest===old.deepest&&result.score>old.score)||(result.deepest===old.deepest&&result.score===old.score&&result.timeMs<old.timeMs);
      if(better)localStorage.setItem(key,JSON.stringify(result));
      return better?result:old;
    }catch(_){return result}
  }
  function dailyBest(date=localDailyKey()){try{return JSON.parse(localStorage.getItem(`ccg-daily-result-${date}`)||"null")}catch(_){return null}}
  function dailyAttemptKey(date=localDailyKey()){return `ccg-daily-attempt-${date}`}
  function hasDailyAttempt(date=localDailyKey()){try{return localStorage.getItem(dailyAttemptKey(date))==="1"}catch(_){return false}}
  function claimDailyAttempt(date=localDailyKey()){if(isTrainingSandbox()||hasDailyAttempt(date))return false;try{localStorage.setItem(dailyAttemptKey(date),"1")}catch(_){}return true}

  const checkpointStorageKey="ccg-quest-v10.3-checkpoint";
  function checkpointClone(value){try{return JSON.parse(JSON.stringify(value))}catch(_){return null}}
  function makeCheckpoint(run,player,player2,score,playMode="solo"){if(player)inventoryCapacity(player);if(player2)inventoryCapacity(player2);return{version:"V10.3",savedAt:Date.now(),floor:run?.floor||1,score:Math.max(0,Math.floor(score||0)),playMode,run:checkpointClone(run),player:checkpointClone(player),player2:checkpointClone(player2)}}
  function saveCheckpointData(data){if(!data||isTrainingSandbox(data.run))return false;try{localStorage.setItem(checkpointStorageKey,JSON.stringify(data));return true}catch(_){return false}}
  function loadCheckpoint(){try{const data=JSON.parse(localStorage.getItem(checkpointStorageKey)||"null");if(!(data?.version==="V10.3"&&data.run&&data.player)||data.run.tutorialSandbox)return null;inventoryCapacity(data.player);compactInventory(data.player);if(data.player2){inventoryCapacity(data.player2);compactInventory(data.player2)}return data}catch(_){return null}}
  function clearCheckpoint(){if(isTrainingSandbox())return false;try{localStorage.removeItem(checkpointStorageKey)}catch(_){}return true}
  function dossierKey(){return "ccg-named-enemy-dossier-v1"}
  function readDossier(){try{return JSON.parse(localStorage.getItem(dossierKey())||"{}")||{}}catch(_){return{}}}
  function recordNamedEncounter(name,defeated=false){
    if(!name||isTrainingSandbox())return null;const d=readDossier(),row=d[name]||{encounters:0,defeats:0};if(defeated)row.defeats++;else row.encounters++;d[name]=row;try{localStorage.setItem(dossierKey(),JSON.stringify(d))}catch(_){}return row;
  }

  function achievement(run,id,title){
    if(isTrainingSandbox(run))return false;
    const key=`ccg-achievement-${id}`;try{if(localStorage.getItem(key))return false;localStorage.setItem(key,"1")}catch(_){}run.achievementQueue.push({id,title});return true;
  }
  function checkAchievements(run,player){
    if(run.stats.secrets>=3)achievement(run,"secret-three","NO WALL IS SAFE — Find 3 secret rooms");
    if(run.stats.champions>=5)achievement(run,"champion-five","SIZZLER HUNTER — Defeat 5 champions");
    if(run.deepest>=5)achievement(run,"deep-five","BOTTOM OF THE BOX — Reach Floor 5");
    if((player.level||1)>=8)achievement(run,"level-eight","POWER USER — Reach Level 8");
  }

  function roomCompletion(explored,world){
    if(!world?.rooms?.length)return 0;let seen=0;for(const room of world.rooms.filter(r=>!r.optional)){const cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2);if(explored.has(`${cx},${cy}`))seen++}return seen/Math.max(1,world.rooms.filter(r=>!r.optional).length);
  }

  return{makeRun,floorInfo,floorSeed,chooseFloorModifier,objectiveFor,objectiveLabel,difficulty,effectiveSight,generateWeapon,lootForChest,colourForRarity,gainXP,xpNeed,floorLevelCap,skillChoices,applySkill,removeLastSkill,inventoryCapacity,armourCap,wearableTorchBonus,wearablePotionBonus,magicSackTier,stackLimit,compactInventory,inventoryCanAdd,inventoryAdd,inventoryRemove,merchantGoldBalance,merchantSaleUnit,merchantQuote,merchantSell,merchantSackPrice,merchantBuySack,portableSupply,portableSupplyPool,portableSupplyHash,portableLootForFloor,portableMerchantProfile,portableMerchantStock,buyPortableSupply,usePortableSupply,absorbGuardianCharm,tickTacticalSupplies,tacticalShotBonus,breakSmoke,inventoryOverview,inventoryStackDisplay,portableSupplyStatus,firstInventory,inventoryCount,inventoryKindCount,inventoryLabel,bankFloor,loseFloorProgress,deathDebtFor,applyDeathPenalty,createDeathCache,recoverDeathCache,persistentCollection,localDailyKey,seededRandom,recordDailyResult,dailyBest,dailyAttemptKey,hasDailyAttempt,claimDailyAttempt,makeCheckpoint,saveCheckpointData,loadCheckpoint,clearCheckpoint,readDossier,recordNamedEncounter,checkAchievements,roomCompletion,RARITY};
})();
