/* C64 Dungeon Carnage V10.42 r80 — genuine wearable equipment. */
(()=>{
  "use strict";
  if(window.CCGLostSizzlerV142R80WearableEquipment)return;

  const PGR=window.CCGProgression;
  if(!PGR)return;

  const STYLE="css/v10-42-r80-wearable-equipment.css";
  const SLOT_ORDER=["head","body","hands","feet","trinket"];
  const SLOT_LABELS={head:"HEAD",body:"BODY",hands:"HANDS",feet:"FEET",trinket:"TRINKET"};
  const GEAR_NAMES={
    head:["SCOUT HOOD","ARCHIVE HOOD","TORCHFINDER HELM","WARDEN CIRCLET","LEGENDARY VISOR"],
    body:["PADDED VEST","SCAVENGER JACKET","ARCHIVE CUIRASS","WARDEN PLATE","LEGENDARY BREASTPLATE"],
    hands:["UTILITY GLOVES","SCAVENGER GLOVES","VAULTGRIP GLOVES","WARDEN GAUNTLETS","LEGENDARY GAUNTLETS"],
    feet:["EXPLORER BOOTS","RUNNER BOOTS","VAULT RUNNER BOOTS","WARDEN BOOTS","LEGENDARY BOOTS"],
    trinket:["COPPER TOKEN","DUNGEON CHARM","ARCHIVE TALISMAN","WARDEN AMULET","LEGENDARY RELIC"]
  };
  const state={drops:0,equips:0,unequips:0};

  function ensureStyle(){
    if(document.querySelector('link[data-ccg-r80-wearables="true"]'))return;
    const cache=String(document.querySelector('meta[name="ccg-lost-sizzler-cache"]')?.content||"latest");
    const link=document.createElement("link");
    link.rel="stylesheet";link.href=`${STYLE}?v=${encodeURIComponent(cache)}`;link.dataset.ccgR80Wearables="true";
    document.head.appendChild(link)
  }
  function rarityIndex(rarity){return Math.max(0,PGR.RARITY.indexOf(String(rarity||"COMMON")))}
  function escHtml(value){return String(value??"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]))}
  function hashText(value){let h=2166136261>>>0;for(const ch of String(value||"")){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0}return h>>>0}
  function currentPlayer(){try{return typeof p1!=="undefined"?p1:null}catch(_){return null}}
  function luckPoints(player=currentPlayer()){return Math.max(0,Math.floor(Number(player?.rpgStats?.luck)||5)-5)}
  function wearables(player){const empty=()=>Object.fromEntries(SLOT_ORDER.map(slot=>[slot,null]));if(!player)return empty();if(!player.wearables||typeof player.wearables!=="object"||Array.isArray(player.wearables))player.wearables=empty();for(const slot of SLOT_ORDER)if(!(slot in player.wearables))player.wearables[slot]=null;return player.wearables}
  function gearTierFor(rarity){
    const idx=rarityIndex(rarity);
    if(idx>=4)return{name:"LEGENDARY",armourBonus:4,enchanted:true};
    if(idx===3)return{name:"ENCHANTED",armourBonus:3,enchanted:true};
    if(idx===2)return{name:"SUPERIOR",armourBonus:2,enchanted:false};
    if(idx===1)return{name:"RARE",armourBonus:1,enchanted:false};
    return{name:"COMMON",armourBonus:0,enchanted:false}
  }
  function effectValues(slot,rarity){
    const idx=rarityIndex(rarity),tier=gearTierFor(rarity),base={gearTier:tier.name,armourBonus:tier.armourBonus};
    // R377: slot-specific perks at every tier; existing saved item fields remain authoritative.
    if(slot==="head")return{...base,sightBonus:idx>=4?2:idx>=2?1:0,torchBonusMs:[3000,6000,9000,12000,18000][idx]};
    if(slot==="body")return{...base,armourBonus:tier.armourBonus+1};
    if(slot==="hands")return{...base,scavengerBonus:[.03,.06,.10,.15,.22][idx]};
    if(slot==="feet")return{...base,moveFactor:[.99,.98,.97,.95,.92][idx]};
    if(slot==="trinket")return{...base,sightBonus:idx>=3?1:0,potionBonus:[0,1,1,2,3][idx]};
    return base
  }
  function r345GearIcon(slot,item=null){
    if(item){const illustrated=r376GearSVG(item,slot);if(illustrated)return illustrated;}
    const paths={head:"M5 12L9 4H23L27 12V26H5ZM8 14H24V18H8Z",body:"M10 5L16 8L22 5L29 11L25 18L22 15V29H10V15L7 18L3 11Z",hands:"M6 6H12V12H16V26H5V16L3 13ZM20 6H26L29 13L27 16V26H18V12H20Z",feet:"M5 5H13V20L16 23V28H3V23L5 19ZM20 5H28V19L31 23V28H18V23L20 20Z",trinket:"M6 3L16 12L26 3L28 6L19 15L23 21L16 29L9 21L13 15L4 6Z"};
    return `<svg class="r345-gear-icon" viewBox="0 0 32 32" aria-hidden="true" focusable="false"><path d="${paths[slot]||paths.trinket}" fill="currentColor" fill-rule="evenodd" stroke="#f0d29b" stroke-width="1"/></svg>`;
  }
  // R376: original hand-authored pixel masks, one per named equipment variant.
  // The same pixel runs are used in SVG menus and the world canvas.
  const R376_ART={"head":["....oooo..../...ohhmo..../..ohmmms..../.ohmssmmo.../.omsoosmmo../.omso..smo../.omso..smo../.omsoooomo../..osmmmso.../...oooo.....","...oooooo.../..ohhmmmo.../.ohmmmmsso../.omasssamo../.oms....mo../.oms....mo../.omsoooomo../.ommmmmsmo./..ossssso.../...ooooo....","....oooo..../...ohhmo..../..ohhhhmo.../.ohmmammso../.ommmammso../.osoooooso../.oa....ao.../.omsoosmo.../..omssmo..../...oooo.....","....oggo..../...oaggao.../..oaammaao../.oamgmmgmao./.oammmmmmao./.oaaooooao../..ao....oa../..o......o../............/............","....oooo..../..oahhhmao../.oahmmmmaao./.ohmggmmhmo./.omoooooomo./.oggggggggo./.osooooooso./..omsssmmo../...omgmo..../....oooo...."],"body":["..ooo..ooo../.ohhmooohho./ohmmmsmmmhho/ommsmmmsmmmo/oommmmmmmmoo/..ommmmmo.../..omamamoo../..ommmmmo.../..ossssso.../..ooooooo...",".ooo....ooo./ohhmo..omhho/ommmmoommo./omahmmmmhmo./osmmmammmso/..omamammo../..ommammo.../..ohamamo.../..osmmmso../..ooooooo...","..ooo..ooo../.ohhmooohho./ohmmhaahmmho/ommmhmmhmmmo/oomhaaaaamoo/..ohmmmmho../..omaaamoo../..ohmmmho.../..ossssso.../..ooooooo...",".oooo..oooo./ohhhmooohhho/ohhmmgmmmhho/omaahhhhaamo/oommmammmoo./..ohmamho.../..ohhmmho.../..oammmao.../..oasssao.../..ooooooo...",".oao....oao./ohgmooohmgho/omghhmmhhgmo/oaamggmmaaao/ooahggmhaoo./..ohgmmho.../..oamamao.../..ohgmgho.../..osaaaso.../..ooooooo..."],"hands":[".oo...oo..../.omo..omo.../.omo..omo.../oohmoohmo.../ohmmohmmo../ommsoommso/ommsoommso/.osso.osso/..ooo..ooo../............",".ooo..ooo.../ohmmoohmmo../ommmoommmo../omamoomamo../oomsooomso../.ommo.ommo../.ommo.ommo../.oaso.oaso../.ooo..ooo.../............",".oooo.oooo../ohhmoohhmo../omamoomamo../ommmoommmo/ohsmoohsmo../.ommo.ommo../.oamo.oamo../.ohso.ohso../.oooo.oooo../............",".oooo.oooo../ohhhoohhho../ohamoohamo./omammomammo/ommmmommmmo/.ohmo.ohmo../.oamo.oamo../.ohho.ohho../.osso.osso/.ooo..ooo...",".oggo.oggo../ohghoohgho../oamamoamamo/omghmomghmo/ohmmhohmmho/.oamo.oamo../.oggo.oggo../.ohho.ohho../.osso.osso../.oooo.oooo.."],"feet":[".ooo...ooo../.ohmo..ohmo./.ommo..ommo./.ommo..ommo./.ommo..ommo./.ommoo.ommoo/ohmmmoohmmo/ommmmoommmo./ossssosssso./ooooooooooo.",".ooo...ooo../.ohmo..ohmo./.oamo..oamo./.ommo..ommo./.oamo..oamo./.ommooommoo/ohhmmoohhmmo/ommmmoommmo/osaaaoosaaao/oooooooooooo",".oooo.oooo../.ohho.ohho../.oamo.oamo../.ohmo.ohmo../.oamo.oamo../.ommooommoo/ohhmmohhmmmo/omammoomamo/osssoosssso./ooooooooooo.",".oooo.oooo../.ohho.ohho../ohmmoohmmo./oamamoamamo/ohmmoohmmo./.ommooommoo/ohhmmohhmmmo/oaammoaammo/osssoosssso./ooooooooooo.",".oggo.oggo../.ohho.ohho../ohgmoohgmo../oahmooahmo./ohgmoohgmo../.ommooommoo/ohgmmohgmmmo/oamgmoamgmo./osaaaoosaaao/oooooooooooo"],"trinket":["............/....oooo..../...ohhmo..../..ohmmmso../..ohammso../..omammso../..ommmmso../...ossso.../....oooo..../............","...oo......./..oaao....../...oao....../....oo....../...ommo...../..ohgmo...../..omgmo...../...oso...../....o......./............",".oo......oo./.oa......ao./..oa....ao../...oaooao.../....oggo..../...ohggo..../...omgmo..../....ogo..../.....o....../............",".ooo....ooo./.oao....oao./..oa....ao../...oaooao.../....ohho..../...ohggho.../..oaggggao../...omgmo..../....oso...../.....o......","..oo....oo../..oa....ao../...oaooao.../....oggo..../...ohggho.../..oaggggao../.ohgggggho./..oaggggao../...ohggho.../....oggo...."]};
  const R376_PALETTES=[{"o":"#191b24","s":"#50372e","m":"#876149","h":"#c8a17b","a":"#d5b178","g":"#91b4b4"},{"o":"#172322","s":"#32534a","m":"#57766c","h":"#aac6ad","a":"#d8c182","g":"#7bed97"},{"o":"#161c2c","s":"#35475d","m":"#688ba3","h":"#b8d6e0","a":"#d9c493","g":"#5be7e8"},{"o":"#25202a","s":"#745333","m":"#ac844d","h":"#e8d09a","a":"#f5dc70","g":"#e0a5f5"},{"o":"#20172d","s":"#5c456f","m":"#9779aa","h":"#dbc8e6","a":"#f3cf89","g":"#ff86d9"}];
  const R376_RARITIES=["COMMON","UNCOMMON","SIZZLER","GOLD MEDAL","ZZAP! 97%"];
  const R376_ART_CACHE=new Map();
  function r376GearArt(item,slot=wearableSlot(item)){
    if(item?.kind!=="wearable"||!Object.prototype.hasOwnProperty.call(R376_ART,slot))return null;
    let index=R376_RARITIES.indexOf(String(item.rarity||""));
    if(typeof GEAR_NAMES!=="undefined"){
      const name=String(item.name||"").toUpperCase().trim(),names=GEAR_NAMES[slot];
      // Prefer exact identity, then the longest suffix: VAULT RUNNER BOOTS
      // must not use the ordinary RUNNER BOOTS menu/world artwork.
      const exact=names.indexOf(name),named=exact>=0?exact:names.map((n,i)=>({n,i})).filter(({n})=>name.endsWith(" "+n)).sort((a,b)=>b.n.length-a.n.length)[0]?.i??-1;
      if(named>=0)index=named;
    }
    if(index<0)index=({COMMON:0,RARE:1,SUPERIOR:2,ENCHANTED:3})[String(item.gearTier||"").toUpperCase()]??0;
    const id=slot+"-"+index;if(R376_ART_CACHE.has(id))return R376_ART_CACHE.get(id);
    const palette=R376_PALETTES[index],runs=[];
    R376_ART[slot][index].split("/").forEach((line,y)=>{
      const row=line.padEnd(12,".");
      for(let x=0;x<12;){const key=row[x];let end=x+1;while(end<12&&row[end]===key)end++;
        if(key!==".")runs.push(Object.freeze({x,y:y+1,w:end-x,col:palette[key]}));x=end;
      }
    });
    const spec=Object.freeze({id,runs:Object.freeze(runs)});R376_ART_CACHE.set(id,spec);return spec;
  }
  function r376GearSVG(item,slot){
    const art=r376GearArt(item,slot);if(!art)return "";
    return '<svg class="r345-gear-icon r376-pixel-gear" data-gear-art="'+art.id+'" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true" focusable="false">'+art.runs.map(p=>'<rect x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="1" fill="'+p.col+'"/>').join("")+'</svg>';
  }
  function r376PaintGear(context,item,size=30){
    const art=r376GearArt(item);if(!art)return false;
    const u=Math.max(1,Math.floor(size/12)),origin=-6*u;
    context.save();try{context.imageSmoothingEnabled=false;context.shadowBlur=0;for(const p of art.runs){context.fillStyle=p.col;context.fillRect(origin+p.x*u,origin+p.y*u,p.w*u,u)}}finally{context.restore()}
    return true;
  }
  function effectText(item){
    if(!item)return"EMPTY";
    const tier=String(item.gearTier||gearTierFor(item.rarity).name),armour=Math.max(0,Number(item.armourBonus)||0),parts=[tier];
    if(armour)parts.push(`ARMOUR CAP +${armour}`);
    if(Number(item.sightBonus||0)>0)parts.push(`+${Number(item.sightBonus)} SIGHT`);
    if(Number(item.scavengerBonus||0)>0)parts.push(`+${Math.round(Number(item.scavengerBonus)*100)}% AMMO PICKUPS`);
    if(Number(item.moveFactor||1)<1)parts.push(`${Math.round((1-Number(item.moveFactor))*100)}% FASTER MOVEMENT`);
    if(Number(item.torchBonusMs||0)>0)parts.push(`+${Math.round(Number(item.torchBonusMs)/1000)}s TORCH DURATION`);
    if(Number(item.potionBonus||0)>0)parts.push(`+${Number(item.potionBonus)} HP PER RESTORATION POTION`);
    return parts.join(" · ")
  }
  function makeWearable(chest,player=currentPlayer()){
    const floor=Math.max(1,Number(run?.floor||1)),depth=Math.max(0,Number(chest?.depth||0)),luck=luckPoints(player);
    const seed=hashText(`${chest?.id||"chest"}|${floor}|${depth}`);
    const slot=SLOT_ORDER[(seed>>>5)%SLOT_ORDER.length];
    const promotionChance=Math.min(70,8+depth*3+luck*4);
    // Spread equipment progression across the full fifteen-floor campaign.
    // Deep caches and luck can promote a drop, but ordinary midgame loot
    // should not all collapse into the highest rarity.
    const basePower=Math.min(4,Math.floor((floor-1)/3));
    const power=Math.min(4,Math.max(0,basePower+(((seed>>>11)%100)<promotionChance?1:0)));
    const rarity=PGR.RARITY[power]||"COMMON",values=effectValues(slot,rarity),baseName=GEAR_NAMES[slot][power]||SLOT_LABELS[slot];
    // Optional specialisations exchange one armour-cap point for a stronger
    // existing slot perk. No new combat owner or saved-item migration.
    const specialised=power>=1&&slot!=="body"&&((seed>>>19)%100)<25;
    let prefix="";
    if(specialised){
      values.armourBonus=Math.max(0,values.armourBonus-1);
      if(slot==="head"){values.torchBonusMs+=6000;prefix="PATHFINDER"}
      if(slot==="hands"){values.scavengerBonus+=.05;prefix="SCAVENGER"}
      if(slot==="feet"){values.moveFactor=Math.max(.85,values.moveFactor-.03);prefix="RUNNER"}
      if(slot==="trinket"){values.potionBonus+=1;prefix="ALCHEMIST"}
    }
    const ordinaryName=baseName.startsWith(values.gearTier+" ")?baseName:`${values.gearTier} ${baseName}`;
    const name=prefix?`${prefix} ${ordinaryName}`:ordinaryName;
    return{kind:"wearable",slot,rarity,name,short:name,...values,desc:`${SLOT_LABELS[slot]} wearable. ${effectText({slot,...values})}. Equipped gear survives floor transitions but drops into your death box when you die.`}
  }
  function makeTrainingKit(){
    return [{kind:"wearable",slot:"body",rarity:"UNCOMMON",name:"RARE SCAVENGER JACKET",short:"RARE SCAVENGER JACKET",trainingGearId:"rare-body",...effectValues("body","UNCOMMON")},
      {kind:"wearable",slot:"body",rarity:"SIZZLER",name:"SUPERIOR ARCHIVE CUIRASS",short:"SUPERIOR ARCHIVE CUIRASS",trainingGearId:"superior-body",...effectValues("body","SIZZLER")}];
  }
  function qualifiesForDrop(chest,player=currentPlayer()){
    if(!chest||chest.v142R80WearableProcessed)return false;
    const floor=Math.max(1,Number(run?.floor||1)),luck=luckPoints(player),seed=hashText(`${chest.id||"chest"}|${floor}|${chest.depth||0}|wearable`);
    const special=Boolean(chest.v142WardenCache)||/arena-chest|warden-cache|memory/i.test(String(chest.id||""));
    const chance=Math.min(36,14+floor*2+luck*2);
    return special||((seed>>>7)%100)<chance
  }
  function floorDrop(player,chest,item){
    const origin={x:Number(chest?.x??player?.x??0),y:Number(chest?.y??player?.y??0)};
    const reward={id:`wearable-${Date.now()}-${Math.random().toString(36).slice(2,7)}`,kind:"armour",active:true,title:item.name,carriedItem:{...item}};
    const placed=r434PlaceGuaranteedLoot(origin,player,reward);
    if(typeof broadcastWorld==="function")broadcastWorld();
    return placed;
  }
  function deliverWearable(player,chest,item){
    // Newly found single wearable gear can occupy an empty equipment slot
    // directly, even with a full backpack. Occupied slots retain the existing
    // compare/swap flow; never silently replace or discard a worn item.
    const slot=wearableSlot(item);
    if(player&&slot&&(item.qty==null||item.qty===1)&&!wearables(player)[slot]){
      const slots=wearables(player),next={...item,slot};
      slots[slot]=next;applySlotEffect(player,slot,next);state.drops++;state.equips++;
      try{S?.sfx?.("armour")}catch(_){}
      wearableEquipNotice(`${SLOT_LABELS[slot]} AUTO-EQUIPPED`,`${next.name}. ${effectText(next)}. Backpack space preserved.`,"green");
      try{if(typeof sync==="function")sync()}catch(_){}
      return true
    }
    if(PGR.inventoryAdd(player,{...item})){
      state.drops++;
      try{S?.sfx?.("armour")}catch(_){}
      try{showToast("WEARABLE GEAR FOUND",`${item.name} added to inventory. Open TAB and choose EQUIP. ${effectText(item)}.`,"gold",8500)}catch(_){}
      try{if(typeof sync==="function")sync()}catch(_){}
      return true
    }
    const placed=floorDrop(player,chest,item);
    try{showToast("WEARABLE GEAR — INVENTORY FULL",`${item.name}. ${placed?"Placed on safe ground nearby.":"Held for safe placement."} Free a slot to collect it.`,"red",9000)}catch(_){}
    return false
  }

  function setHandsBonus(player,value){
    const old=Math.max(0,Number(player?.v142R80HandsBonus)||0),next=Math.max(0,Number(value)||0);
    player.scavenger=Math.max(0,Number(player.scavenger||0)-old+next);player.v142R80HandsBonus=next
  }
  function setFeetFactor(player,value){
    const old=Math.min(1,Math.max(.5,Number(player?.v142R80FeetFactor)||1)),next=Math.min(1,Math.max(.5,Number(value)||1));
    const current=Math.max(.1,Number(player?.moveMultiplier||1));
    const activeBase=Number(player?._v105Base?.moveMultiplier);
    if(Number.isFinite(activeBase)&&activeBase>0){
      const baseWithoutFeet=Math.max(.1,activeBase/old),nextBase=Math.max(.1,baseWithoutFeet*next);
      const activeScale=Math.max(.05,current/activeBase);
      player._v105Base.moveMultiplier=nextBase;
      player.moveMultiplier=Math.max(.1,nextBase*activeScale)
    }else{
      const base=Math.max(.1,current/old);
      player.moveMultiplier=Math.max(.1,base*next)
    }
    player.v142R80FeetFactor=next
  }
  function applySlotEffect(player,slot,item){
    if(slot==="hands")setHandsBonus(player,Number(item?.scavengerBonus)||0);
    else if(slot==="feet")setFeetFactor(player,Number(item?.moveFactor)||1)
  }
  function clearSlotEffect(player,slot){
    if(slot==="hands")setHandsBonus(player,0);
    else if(slot==="feet")setFeetFactor(player,1)
  }
  function wearableSlot(item){
    if(item?.kind!=="wearable")return null;
    if(SLOT_ORDER.includes(item.slot))return item.slot;
    // Legacy/reward-modified wearables can retain a recognisable name while
    // losing their slot field. Never infer that an ordinary torch is a helmet.
    const name=String(item.name||item.short||"").toUpperCase();
    const matches=[];
    if(/\b(HELM|HELMET|HOOD|CIRCLET|VISOR)\b/.test(name))matches.push("head");
    if(/\b(VEST|JACKET|CUIRASS|PLATE|BREASTPLATE)\b/.test(name))matches.push("body");
    if(/\b(GLOVES|GAUNTLETS)\b/.test(name))matches.push("hands");
    if(/\bBOOTS\b/.test(name))matches.push("feet");
    if(/\b(TOKEN|CHARM|TALISMAN|AMULET|RELIC)\b/.test(name))matches.push("trinket");
    return matches.length===1?matches[0]:null
  }
  function wearableGrade(item){
    return equipmentValues(item).reduce((sum,n,i)=>sum+n*[1,2,.05,.1,.1,1.5][i],0)
  }
  function equipmentValues(item){
    const positive=k=>Math.max(0,Number(item?.[k])||0);
    return [positive("armourBonus"),positive("sightBonus"),Math.round(positive("scavengerBonus")*100),Math.round(Math.max(0,1-(Number(item?.moveFactor)||1))*100),Math.round(positive("torchBonusMs")/1000),positive("potionBonus")]
  }
  function equipmentDeltas(current,next,player=null){
    const before=equipmentValues(current),after=equipmentValues(next);
    if(player?.wearables){
      const slot=wearableSlot(next),other=SLOT_ORDER.filter(s=>s!==slot).reduce((n,s)=>n+equipmentValues(player.wearables[s])[0],0);
      before[0]=Math.min(9,other+before[0]);after[0]=Math.min(9,other+after[0]);
    }
    return after.map((n,i)=>n-before[i]);
  }
  function equipmentSwapLabel(current,next,player=null){
    if(!current)return"EQUIP";
    const delta=equipmentDeltas(current,next,player),gain=delta.some(n=>n>0),loss=delta.some(n=>n<0);
    return gain&&loss?"TRADE-OFF":gain?"UPGRADE":loss?"DOWNGRADE":"REPLACE"
  }
  function equipmentDeltaText(current,next,player=null){
    const labels=[" ARMOUR CAP"," SIGHT","% AMMO PICKUPS","% MOVEMENT SPEED","s TORCH DURATION"," HP PER POTION"];
    return equipmentDeltas(current,next,player).map((n,i)=>n?(n>0?"+":"")+n+labels[i]:"").filter(Boolean).join(" · ")||"NO STAT CHANGE"
  }
  function bestCarriedForSlot(player,slot){
    if(!SLOT_ORDER.includes(slot))return null;
    const matches=(player?.inventory||[]).map((item,index)=>({item,index}))
      .filter(({item})=>wearableSlot(item)===slot);
    matches.sort((a,b)=>{const current=player?.wearables?.[slot],weight=[1,2,.05,.1,.1,1.5],value=item=>equipmentDeltas(current,item,player).reduce((sum,n,i)=>sum+n*weight[i],0);return value(b.item)-value(a.item)||wearableGrade(b.item)-wearableGrade(a.item)||a.index-b.index});
    return matches[0]||null
  }
  function equipBestForSlot(player,slot){
    const candidate=bestCarriedForSlot(player,slot);
    if(!candidate){
      wearableEquipNotice("NO MATCHING WEARABLE",`No carried ${SLOT_LABELS[slot]||"equipment"} item is available. Find wearable gear in dungeon chests.`,"cyan");
      return false
    }
    const current=wearables(player)[slot];
    if(current&&equipmentSwapLabel(current,candidate.item,player)==="DOWNGRADE"){
      wearableEquipNotice("KEEP CURRENT EQUIPMENT",`${candidate.item.name} offers no improvement over ${current.name}. You can still equip it manually from your carried inventory.`,"cyan");
      return false
    }
    return equipWearable(player,candidate.index)
  }
  function wearableEquipNotice(title,message,tone="red"){
    try{showToast(title,message,tone,7000)}catch(_){}
  }
  function equipWearable(player,index){
    const item=player?.inventory?.[index],slot=wearableSlot(item);
    if(!item||item.kind!=="wearable")return false;
    if(!slot){
      wearableEquipNotice("CANNOT EQUIP",`${item.name||"This wearable"} has no identifiable Head, Body, Hands, Feet or Trinket slot. The item has not been consumed.`);
      return false
    }
    const slots=wearables(player),old=slots[slot]?{...slots[slot]}:null;
    // Preserve a complete inventory snapshot for a failed transaction. This
    // avoids losing the candidate or the old item when an inventory capacity
    // check or an unexpected compaction prevents the swap.
    const before=(player.inventory||[]).map(row=>row&&typeof row==="object"?{...row}:row);
    const removed=PGR.inventoryRemove(player,index);
    if(!removed){player.inventory=before;return false}
    const next={...removed,slot};
    if(old&&!PGR.inventoryAdd(player,old)){
      player.inventory=before;
      wearableEquipNotice("EQUIPMENT SWAP FAILED","The original equipped item could not be returned to your inventory. Neither item has been lost.");
      return false
    }
    clearSlotEffect(player,slot);
    slots[slot]=next;applySlotEffect(player,slot,next);state.equips++;
    try{if(typeof noteTrainingGear==="function")noteTrainingGear(run,host,player,"equip",next,old)}catch(_){}
    try{S?.sfx?.("armour")}catch(_){}
    wearableEquipNotice(`${SLOT_LABELS[slot]} ${old?"REPLACED":"EQUIPPED"}`,old?`${next.name} equipped. ${old.name} returned to inventory.`:`${next.name}. ${effectText(next)}.`,"green");
    try{if(typeof sync==="function")sync()}catch(_){}
    try{renderInventoryPanel?.()}catch(_){}
    return true
  }
  function unequipWearable(player,slot){
    if(!player||!SLOT_ORDER.includes(slot))return false;
    const slots=wearables(player),old=slots[slot];if(!old)return false;
    if(!PGR.inventoryCanAdd(player,old)){try{showToast("INVENTORY FULL","Free a carried slot before removing this equipped item.","red",6500)}catch(_){}return false}
    // Do not clear a worn item or its perks until the inventory accepts it.
    // inventoryCanAdd can become stale after compaction or a failed add.
    const before=(player.inventory||[]).map(row=>row&&typeof row==="object"?{...row}:row);
    let stored=false;try{stored=PGR.inventoryAdd(player,{...old})===true}catch(_){}
    if(!stored){
      player.inventory=before;
      wearableEquipNotice("UNEQUIP FAILED","The carried inventory did not accept this item. Your equipped gear and bonuses are unchanged.");
      return false
    }
    clearSlotEffect(player,slot);slots[slot]=null;state.unequips++;
    try{if(typeof noteTrainingGear==="function")noteTrainingGear(run,host,player,"unequip",old)}catch(_){}
    try{showToast(`${SLOT_LABELS[slot]} UNEQUIPPED`,`${old.name} returned to inventory.`,"cyan",6000)}catch(_){}
    try{if(typeof sync==="function")sync()}catch(_){}
    try{renderInventoryPanel?.()}catch(_){}
    return true
  }

  const baseSight=PGR.effectiveSight.bind(PGR);
  PGR.effectiveSight=function r80WearableSight(player,...args){
    const result=Number(baseSight(player,...args))||2,slots=wearables(player);
    // An enchanted Trinket adds its own sight bonus without replacing Head.
    return result+Math.max(0,Number(slots.head?.sightBonus)||0)+Math.max(0,Number(slots.trinket?.sightBonus)||0)
  };
  PGR.effectiveSight.__ccgV142R80Wearables=true;
  PGR.effectiveSight.__ccgOriginal=baseSight;

  function stripWearablesForDeath(player){
    const slots=wearables(player),dropped=[];
    for(const slot of SLOT_ORDER){
      const item=slots[slot];if(!item)continue;
      clearSlotEffect(player,slot);dropped.push({...item,deathEquippedSlot:slot});slots[slot]=null
    }
    return dropped
  }
  if(typeof PGR.createDeathCache==="function"){
    const baseCreateDeathCache=PGR.createDeathCache.bind(PGR);
    PGR.createDeathCache=function r114CreateDeathCacheWithWearables(player,runState,x,y,...args){
      const cache=baseCreateDeathCache(player,runState,x,y,...args),equipped=stripWearablesForDeath(player);
      if(equipped.length){cache.inventory=Array.isArray(cache.inventory)?cache.inventory:[];cache.inventory.push(...equipped);cache.equippedWearables=equipped.map(item=>({slot:item.deathEquippedSlot,name:item.name||"WEARABLE GEAR",rarity:item.rarity||"COMMON",gearTier:item.gearTier||gearTierFor(item.rarity).name}));cache.active=true}
      return cache
    };
    PGR.createDeathCache.__ccgR114EquippedWearables=true;PGR.createDeathCache.__ccgOriginal=baseCreateDeathCache
  }

  if(typeof preservePlayer==="function"){
    const basePreserve=preservePlayer;
    preservePlayer=function r80PreserveWearables(old,...args){
      const result=basePreserve(old,...args);
      if(old?.wearables&&typeof old.wearables==="object"){result.wearables={...old.wearables};for(const slot of SLOT_ORDER)result.wearables[slot]=old.wearables[slot]?{...old.wearables[slot]}:null}
      if(old?.v142R80HandsBonus!=null)result.v142R80HandsBonus=Number(old.v142R80HandsBonus)||0;
      if(old?.v142R80FeetFactor!=null)result.v142R80FeetFactor=Number(old.v142R80FeetFactor)||1;
      return result
    };
    preservePlayer.__ccgV142R80Wearables=true;preservePlayer.__ccgOriginal=basePreserve;
  }

  if(typeof openChest==="function"){
    const baseOpenChest=openChest;
    openChest=function r80OpenChestWearableBonus(player,chest,...args){
      const wasActive=Boolean(chest?.active),qualified=wasActive&&qualifiesForDrop(chest,player),result=baseOpenChest(player,chest,...args);
      if(qualified&&chest?.active===false&&!chest.v142R80WearableProcessed){
        chest.v142R80WearableProcessed=true;
        const item=makeWearable(chest,player);deliverWearable(player,chest,item)
      }
      return result
    };
    openChest.__ccgV142R80Wearables=true;openChest.__ccgOriginal=baseOpenChest;
  }

  if(typeof itemHelp==="function"){
    const baseItemHelp=itemHelp;
    itemHelp=function r80ItemHelp(kind,...args){return kind==="wearable"?"Wearable equipment. Use EQUIP in TAB to place it in its matching Head, Body, Hands, Feet or Trinket slot. Equipped gear drops into your death box on death and must be recovered and re-equipped.":baseItemHelp(kind,...args)};
  }
  if(typeof collectedName==="function"){
    const baseCollectedName=collectedName;
    collectedName=function r80CollectedName(item,...args){
      if(item?.carriedItem?.kind==="wearable")return item.carriedItem.name||"WEARABLE GEAR";
      return baseCollectedName(item,...args)
    };
    collectedName.__ccgV142R80Wearables=true;collectedName.__ccgOriginal=baseCollectedName;
  }
  if(typeof inventoryVisualKind==="function"){
    const baseInventoryVisualKind=inventoryVisualKind;
    inventoryVisualKind=function r80InventoryVisualKind(item){return item?.kind==="wearable"?"armour":baseInventoryVisualKind(item)};
  }
  function wearableComparison(player,item){
    const slot=wearableSlot(item);if(!slot)return"UNKNOWN EQUIPMENT SLOT";
    const current=wearables(player)[slot];
    return `CURRENT: ${current?current.name+" · "+effectText(current):"EMPTY"} · NEW: ${item.name||"WEARABLE GEAR"} · ${effectText(item)} · CHANGE: ${equipmentDeltaText(current,item,player)} · ACTION: ${equipmentSwapLabel(current,item,player)}`
  }
  function wearableActionDescription(player,item){
    const slot=wearableSlot(item);if(!slot)return"Equipment slot unavailable — inspect this item";
    return `${SLOT_LABELS[slot]} SLOT · ${wearableComparison(player,item)}`
  }
  if(typeof itemInfoDetails==="function"){
    const baseInfo=itemInfoDetails;
    itemInfoDetails=function r80WearableInfo(item){
      if(item?.kind==="wearable"){const player=currentPlayer();return{name:item.name||"WEARABLE GEAR",kind:"armour",desc:item.desc||effectText(item),why:`${SLOT_LABELS[wearableSlot(item)]||"UNKNOWN"} SLOT · ${wearableComparison(player,item)}. Equip it from TAB; swapping returns the old item to your carried inventory.`}}
      return baseInfo(item)
    };
  }
  if(typeof useInventorySlot==="function"){
    const baseUse=useInventorySlot;
    useInventorySlot=function r80UseInventorySlot(player,index,...args){
      if(player?.inventory?.[index]?.kind==="wearable")return equipWearable(player,index);
      return baseUse(player,index,...args)
    };
  }

  // Authored lesson 2 only: keep the real inventory actions and make their
  // required sequence visible even while the gameplay HUD is covered.
  function equipmentPractice(){
    return typeof r493EquipmentPracticeActive==="function"&&r493EquipmentPracticeActive(run,host,world)
      ?r493EquipmentPracticeStatus(host.trainingFixture):null;
  }
  function guidedBodyCandidate(player,practice){
    const next=practice?.next;if(next?.action!=="equip")return null;
    const index=player.inventory?.findIndex(item=>item?.trainingGearId===next.id)??-1;
    return index>=0?{item:player.inventory[index],index}:null;
  }
  function renderEquipmentPractice(player){
    const objective=document.getElementById("inventory-objective"),practice=equipmentPractice();
    document.getElementById("inventory-close-top")?.classList.remove("r493-practice-action");
    if(!objective||!practice)return;
    const list=document.getElementById("inventory-list"),next=practice.next;
    const findAction=()=>{
      if(!next)return document.getElementById("inventory-close-top");
      if(next.action==="unequip")return document.querySelector('#r80-wearable-strip [data-r80-unequip="body"]');
      const index=player.inventory?.findIndex(item=>next.action==="use"?item?.kind==="potion":item?.trainingGearId===next.id)??-1;
      if(index<0)return null;
      return list?.querySelector(next.action==="use"?`[data-use="${index}"]`:`[data-r80-equip="${index}"]`)||null;
    };
    const action=findAction();
    if(action){
      action.classList.add("r493-practice-action");
      action.closest(".inventory-slot,.r80-wearable-card")?.classList.add("r493-practice-target");
    }
    if(next?.action==="equip"){
      const body=document.querySelector('#r80-wearable-strip [data-r80-equip-slot="body"]');
      body?.classList.add("r493-practice-action");
      body?.closest(".r80-wearable-card")?.classList.add("r493-practice-target");
    }
    list?.querySelectorAll("[data-drop]").forEach(button=>{
      if(r493TrainingDropProtected(run,host,world,player,player.inventory?.[Number(button.dataset.drop)])){
        button.disabled=true;button.title="Keep this item for the equipment lesson.";
      }
    });
    // The objective area belongs to the lesson, not the campaign, while this
    // genuine training run is active. Never duplicate a hidden campaign hint.
    objective.innerHTML=`<section class="r493-equipment-coach" aria-label="Equipment practice progress">
      <div role="status" aria-live="polite"><strong>Equipment practice · ${practice.completed}/4 complete</strong></div>
      <ol>${practice.steps.map(step=>`<li class="${step.done?"done":step===next?"current":""}"${step===next?' aria-current="step"':""}><span aria-hidden="true">${step.done?"✓":step===next?"➤":"○"}</span> ${escHtml(step.label)}</li>`).join("")}</ol>
      <p>${next?"Use the highlighted inventory action below, or select it here.":"All four steps complete. Return to the game to start the next lesson."}</p>
      <button type="button" class="r493-practice-next primary">${escHtml(next?.label||"Back to Game")}</button>
      </section>`;
    const button=objective.querySelector(".r493-practice-next");
    if(!action){button.disabled=true;objective.querySelector("p").textContent="Required item is not in your pack. Return to game and recover it, or restart this practice.";return}
    button.onclick=()=>{
      const target=findAction();if(!target||target.disabled)return;
      const owner=run;target.click();
      if(next)requestAnimationFrame(()=>{
        if(run===owner&&mode==="inventory")document.querySelector(".r493-practice-next")?.focus({preventScroll:true});
      });
    };
  }
  function renderBridgePractice(player){
    const f=typeof r497BridgePractice==="function"?r497BridgePractice(run,world,host):null;
    const objective=document.getElementById("inventory-objective");
    if(!f||!objective||!player)return;
    const p=r497BridgePracticeStatus(f,host.weightBridge,player),list=document.getElementById("inventory-list"),ix=player.inventory.findIndex(i=>i?.kind==="potion");
    const needsDrop=p.completed===0,drop=needsDrop?list?.querySelector(`[data-drop="${ix}"]`):null;
    const target=drop||document.getElementById("inventory-close-top");
    target?.classList.add("r493-practice-action");
    drop?.closest(".inventory-slot")?.classList.add("r493-practice-target");
    if(ix>=0&&r497BridgePotionReserved(run,world,host,player,player.inventory[ix])){
      const use=list?.querySelector(`[data-use="${ix}"]`);
      if(use){use.disabled=true;use.title="Keep this potion for the bridge exercise."}
    }
    objective.innerHTML=`<section class="r493-equipment-coach r497-bridge-coach" aria-label="Bridge practice progress">
      <div role="status" aria-live="polite"><strong>Bridge practice · ${p.completed}/5 complete</strong></div>
      <ol>${p.steps.map(step=>`<li class="${step.done?"done":step===p.next?"current":""}"${step===p.next?' aria-current="step"':""}><span aria-hidden="true">${step.done?"✓":step===p.next?"➤":"○"}</span> ${escHtml(step.label)}</li>`).join("")}</ol>
      <p>${needsDrop?"Drop the practice potion, not USE.":"Return to the game to follow the current step."}</p>
      <button type="button" class="r493-practice-next primary">${drop?"Drop Restoration Potion":"Back to Game"}</button></section>`;
    const button=objective.querySelector(".r493-practice-next");
    button.disabled=!target;button.onclick=()=>target?.click();
  }
  function renderRecoveryPractice(player){
    if(!player||typeof r498RecoveryPotionReserved!=="function")return;
    document.getElementById("inventory-list")?.querySelectorAll("[data-use],[data-drop]").forEach(button=>{
      const index=Number(button.dataset.use??button.dataset.drop);
      if(r498RecoveryPotionReserved(run,world,host,player,player.inventory?.[index])){
        button.disabled=true;button.title="Keep the last potion for death-cache recovery.";
      }
    });
  }
  function renderLoadout(){
    const player=currentPlayer(),loadout=document.getElementById("inventory-loadout");if(!player||!loadout)return;
    const board=loadout.querySelector(".r71-equipment-board");if(!board)return;
    let strip=loadout.querySelector("#r80-wearable-strip");
    if(!strip){strip=document.createElement("div");strip.id="r80-wearable-strip";strip.className="r80-wearable-strip";board.insertAdjacentElement("afterend",strip)}
    const slots=wearables(player),practice=equipmentPractice();
    strip.innerHTML=SLOT_ORDER.map(slot=>{
      const item=slots[slot],guided=practice&&slot==="body",candidate=guided?guidedBodyCandidate(player,practice):bestCarriedForSlot(player,slot),action=candidate?(guided?(practice.next.id==="rare-body"?"EQUIP JACKET":"SWAP TO CUIRASS"):item?({UPGRADE:"SWAP BEST",DOWNGRADE:"KEEP CURRENT",REPLACE:"COMPARE / SWAP","TRADE-OFF":"COMPARE / SWAP"})[equipmentSwapLabel(item,candidate.item,player)]:"EQUIP BEST"):"";
      const equipButton=candidate?`<button type="button" data-r80-equip-slot="${slot}" aria-label="${escHtml(action+" "+candidate.item.name+" in "+SLOT_LABELS[slot]+" slot. "+wearableActionDescription(player,candidate.item))}" title="${escHtml(wearableActionDescription(player,candidate.item))}" >${action}</button>`:"";
      const unequipButton=item?`<button type="button" data-r80-unequip="${slot}" aria-label="${escHtml("Unequip "+item.name)}">UNEQUIP</button>`:"";
      return `<article class="r80-wearable-card ${item?"equipped":"empty"}" data-r80-slot="${slot}"><span>${SLOT_LABELS[slot]}</span>${r345GearIcon(slot,item)}<b>${escHtml(item?.name||"EMPTY")}</b><small>${escHtml(item?effectText(item).replace(/^[^·]+ · /,""):candidate?"CARRIED: "+candidate.item.name:"FIND IN CHESTS")}</small><div class="r80-wearable-actions">${equipButton}${unequipButton}</div></article>`
    }).join("");
    strip.querySelectorAll("[data-r80-equip-slot]").forEach(button=>button.addEventListener("click",event=>{
      event.preventDefault();event.stopPropagation();
      const slot=String(button.dataset.r80EquipSlot||""),practice=equipmentPractice();
      if(slot==="body"&&practice){
        const candidate=guidedBodyCandidate(player,practice);if(candidate)equipWearable(player,candidate.index);
      }else equipBestForSlot(player,String(button.dataset.r80EquipSlot||""))
    }));
    strip.querySelectorAll("[data-r80-unequip]").forEach(button=>button.addEventListener("click",()=>unequipWearable(player,String(button.dataset.r80Unequip||""))));
    const frame=loadout.querySelector(".r71-character-frame");
    if(frame){
      frame.querySelectorAll(".r80-preview-gear").forEach(node=>node.remove());
      frame.classList.toggle("r80-has-head",Boolean(slots.head));
      const spriteWindow=frame.querySelector(".r71-character-sprite-window");
      if(spriteWindow){
        spriteWindow.querySelectorAll(".r378-worn-preview").forEach(node=>node.remove());
        const art=r378PreviewSVG(slots);if(art)spriteWindow.insertAdjacentHTML("beforeend",art);
      }
      const stage=frame.closest(".r71-character-stage");
      if(stage){
        const title=stage.querySelector("strong"),detail=stage.querySelector("small");
        if(title){title.textContent="CCG EXPLORER";title.title="Cheeky Commodore Gamer"}
        if(detail){
          const equipped=SLOT_ORDER.filter(slot=>Boolean(slots[slot])).map(slot=>SLOT_LABELS[slot]);
          detail.textContent=equipped.length?equipped.join(" · "):"NO WEARABLE GEAR";
          detail.title=equipped.length?equipped.join(", "):"No Head, Body, Hands, Feet or Trinket equipment"
        }
      }
    }
  }
  function decorateInventory(){
    const player=currentPlayer(),list=document.getElementById("inventory-list");if(!player||!list)return;
    list.querySelectorAll(".inventory-slot").forEach((slot,index)=>{
      const item=player.inventory?.[index];if(item?.kind!=="wearable")return;
      const actions=slot.querySelector(".slot-actions");if(!actions||actions.querySelector("[data-r80-equip]"))return;
      const target=wearableSlot(item),current=target?wearables(player)[target]:null;
      const button=document.createElement("button");button.type="button";
      button.textContent=equipmentSwapLabel(current,item,player);
      button.title=wearableActionDescription(player,item);
      button.setAttribute("aria-label",`${button.textContent} ${item.name||"WEARABLE GEAR"}. ${button.title}`);
      button.dataset.r80Equip=String(index);
      button.addEventListener("click",event=>{
        event.preventDefault();event.stopPropagation();
        equipWearable(player,Number(button.dataset.r80Equip))
      });
      actions.prepend(button)
    })
  }
  if(typeof renderInventoryPanel==="function"){
    const baseRender=renderInventoryPanel;
    renderInventoryPanel=function r80RenderInventory(...args){
      // Base R71 rebuilds the loadout subtree. Preserve keyboard focus on
      // the same equipment slot after an Enter-driven equip/swap/unequip.
      const focusedSlot=document.activeElement?.closest?.("#r80-wearable-strip [data-r80-slot]")?.dataset.r80Slot||null;
      const result=baseRender.apply(this,args);
      renderLoadout();decorateInventory();renderEquipmentPractice(currentPlayer());renderBridgePractice(currentPlayer());renderRecoveryPractice(currentPlayer());
      if(focusedSlot){
        const next=document.querySelector(`#r80-wearable-strip [data-r80-slot="${focusedSlot}"] button`)
          ||document.getElementById("inventory-close-top");
        try{next?.focus({preventScroll:true})}catch(_){}
      }
      return result
    };
    renderInventoryPanel.__ccgV142R80Wearables=true;renderInventoryPanel.__ccgOriginal=baseRender;
  }
  /* R93: the wrapped renderInventoryPanel call above is the only wearable
   * inventory render owner. A second visibility observer caused an immediate
   * duplicate loadout rebuild whenever TAB opened the panel. */

  function wearableColour(item){
    return({"COMMON":"#9aa3ad","UNCOMMON":"#72ff9b","SIZZLER":"#6cecff","GOLD MEDAL":"#ffd85a","ZZAP! 97%":"#ff5bae"})[String(item?.rarity||"COMMON")]||"#9aa3ad"
  }
  // R378: fitted pixel layers share the individually authored item masks.
  // Fit to the existing 42px actor coordinate system; retain transparent face,
  // weapon space and separate animated hands/feet rather than a full body icon.
  function r378WornPixels(item,slot,d={x:0,y:1},stride=0){
    const art=r376GearArt(item,slot);if(!art)return [];
    const rear=Number(d.y)<0,side=!Number(d.y)&&Math.sign(Number(d.x)||0),step=Math.max(-2,Math.min(2,Math.round(Number(stride)||0))),out=[];
    const index=Number(art.id.split("-")[1]),palette=R376_PALETTES[index];
    const source=Array.from({length:12},()=>Array(12).fill(null));
    for(const p of art.runs)for(let x=p.x;x<p.x+p.w;x++)source[p.y][x]=p.col;
    const put=(x,y,w,h,col)=>{if(w>0&&h>0&&col)out.push({x,y,w,h,col})};
    const fit=(sx,sy,sw,sh,x,y,w,h,face=false)=>{
      for(let py=0;py<h;py++)for(let px=0;px<w;px++){
        const u=Math.min(sw-1,Math.floor(px*sw/w)),v=Math.min(sh-1,Math.floor(py*sh/h));
        let col=source[sy+v]?.[sx+u];
        if(face){
          // The scout's face stays visible beneath hoods/circlets; rear
          // helmets have a solid nape rather than front-facing visor holes.
          if(rear&&index!==3&&py>=Math.floor(h*.46)&&py<Math.floor(h*.75)&&px>=Math.floor(w*.25)&&px<Math.floor(w*.75))col=palette.m;
          if(!rear&&index<=1&&py>=Math.floor(h*.48)&&py<Math.floor(h*.82)&&px>=Math.floor(w*.29)&&px<Math.ceil(w*.71))col=null;
          if(!rear&&side&&index>=2&&index!==3&&py===Math.floor(h*.55)&&Math.abs(px-(side>0?w*.72:w*.28))<w*.18)col="#141923";
        }
        put(x+px,y+py,1,1,col);
      }
    };
    if(slot==="body")fit(0,1,12,10,-9,-6,18,16);
    if(slot==="trinket"&&!rear)fit(1,1,10,10,-3,-3,6,7);
    if(slot==="head")fit(0,1,12,index===3?8:10,-11,index===3?-19:-20,22,index===3?8:15,true);
    if(slot==="hands"){
      fit(0,1,6,10,-13,(rear?-3:-2)-step,6,9);
      fit(6,1,6,10,8,(rear?-3:-2)+step,6,9);
    }
    if(slot==="feet"){
      fit(0,1,6,10,-10+step,9,9,10);
      fit(6,1,6,10,1-step,9,9,10);
    }
    // Merge contiguous same-colour pixels on each scanline for low draw cost.
    const runs=[];
    for(const p of out){const last=runs[runs.length-1];if(last&&last.y===p.y&&last.col===p.col&&last.x+last.w===p.x)last.w++;else runs.push({...p})}
    return runs;
  }
  const R378_WORN_CACHE=new Map();
  function r378WornLayer(item,slot,d,stride=0){
    const art=r376GearArt(item,slot);if(!art)return [];
    const facing=Number(d?.y)<0?"back":Number(d?.y)>0?"front":Number(d?.x)<0?"left":"right",step=Math.max(-2,Math.min(2,Math.round(Number(stride)||0))),key=art.id+"|"+facing+"|"+step;
    if(!R378_WORN_CACHE.has(key))R378_WORN_CACHE.set(key,Object.freeze(r378WornPixels(item,slot,d,step).map(Object.freeze)));
    return R378_WORN_CACHE.get(key);
  }
  function r378PreviewSVG(slots){
    const layers=["body","trinket","head","hands","feet"].flatMap(slot=>slots[slot]?r378WornLayer(slots[slot],slot,{x:0,y:1},0):[]);
    return layers.length?'<svg class="r378-worn-preview" viewBox="-21 -21 42 42" shape-rendering="crispEdges" aria-hidden="true" focusable="false">'+layers.map(p=>'<rect x="'+p.x+'" y="'+p.y+'" width="'+p.w+'" height="'+p.h+'" fill="'+p.col+'"/>').join("")+'</svg>':"";
  }
  function drawLiveWearables(player,cx,cy,d,presentation={}){
    const slots=player?.wearables;if(!slots)return;
    const head=slots.head,body=slots.body,hands=slots.hands,feet=slots.feet,trinket=slots.trinket;
    if(!head&&!body&&!hands&&!feet&&!trinket)return;
    const stride=presentation.still?0:Math.round(Number(presentation.step)||0),paint=(item,slot)=>{
      for(const p of r378WornLayer(item,slot,d,stride)){ctx.fillStyle=p.col;ctx.fillRect(p.x,p.y,p.w,p.h)}
    };
    ctx.save();try{
      ctx.imageSmoothingEnabled=false;ctx.shadowBlur=0;ctx.translate(Math.round(cx),Math.round(cy));
      if(body)paint(body,"body");
      if(trinket)paint(trinket,"trinket");
      if(head)paint(head,"head");
      if(hands)paint(hands,"hands");
      if(feet)paint(feet,"feet");
    }finally{ctx.restore()}
  }
  if(typeof drawPlayerEquipmentOverlay==="function"){
    const baseDrawEquipment=drawPlayerEquipmentOverlay;
    drawPlayerEquipmentOverlay=function r80DrawPlayerEquipmentOverlay(player,cx,cy,d,...args){
      const result=baseDrawEquipment(player,cx,cy,d,...args);drawLiveWearables(player,cx,cy,d,args[0]||{});return result
    };
    drawPlayerEquipmentOverlay.__ccgV142R80Wearables=true;drawPlayerEquipmentOverlay.__ccgOriginal=baseDrawEquipment;
  }

  ensureStyle();
  try{renderLoadout();decorateInventory()}catch(_){}
  window.CCGLostSizzlerV142R80WearableEquipment=Object.freeze({
    version:"V10.42-r80",state,gearArt:r376GearArt,gearSVG:r376GearSVG,paintGear:r376PaintGear,wornLayer:r378WornLayer,previewSVG:r378PreviewSVG,slots:[...SLOT_ORDER],gearTierFor,effectValues,makeWearable,makeTrainingKit,effectText,wearableSlot,equipmentSwapLabel,equipmentDeltas,equipmentDeltaText,bestCarriedForSlot,equipBestForSlot,equipWearable,unequipWearable,stripWearablesForDeath,qualifiesForDrop,wearables
  });
})();