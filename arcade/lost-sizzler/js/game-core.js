"use strict";
const C=window.CCG_CONFIG,W=window.CCGWorld,A=window.CCGAI,S=window.CCGSound,PGR=window.CCGProgression,SYS=window.CCGSystems,$=id=>document.getElementById(id);
const canvas=$("game"),ctx=canvas.getContext("2d");ctx.imageSmoothingEnabled=false;
var UI=window.UI={
  health:$("hud-health"),p2:$("hud-p2"),mana:$("hud-mana"),keys:$("hud-keys"),bronze:$("hud-bronze"),bronzeHub:$("hud-bronze-hub"),weapon:$("hud-weapon"),score:$("hud-score"),room:$("hud-room"),
  mission:$("mission-text"),net:$("net-status"),sound:$("sound-btn"),message:$("message"),list:$("player-list"),quests:$("quest-list"),loadout:$("loadout"),surroundings:$("surroundings"),
  menu:$("menu"),pause:$("pause"),end:$("end"),endTitle:$("end-title"),endText:$("end-text"),name:$("player-name"),roomCode:$("room-code"),note:$("menu-note"),difficulty:$("difficulty"),collection:$("collection-summary"),
  toast:$("pickup-toast"),toastIcon:$("pickup-icon"),toastTitle:$("pickup-title"),toastText:$("pickup-text"),itemShortcuts:$("item-shortcuts"),eventLog:$("event-log"),levelUp:$("level-up"),levelCopy:$("level-up-copy"),levelChoices:$("level-up-choices"),levelLater:$("level-up-later"),
  floorComplete:$("floor-complete"),floorTitle:$("floor-title"),floorSummary:$("floor-summary"),descend:$("descend-btn"),stay:$("stay-floor-btn"),extract:$("extract-btn"),inventory:$("inventory-panel"),inventoryList:$("inventory-list"),inventoryClose:$("inventory-close"),inventoryObjective:$("inventory-objective"),fullscreenHint:$("fullscreen-hint"),
  rulebook:$("rulebook-panel"),support:$("support-panel"),itemInfo:$("item-info-panel"),itemInfoTitle:$("item-info-title"),itemInfoIcon:$("item-info-icon"),itemInfoText:$("item-info-text"),namedDossier:$("named-dossier-panel"),namedDossierList:$("named-dossier-list"),
  quickLevel:$("quick-level"),quickLevelUp:$("quick-level-up"),quickXpText:$("quick-xp-text"),quickXpFill:$("quick-xp-fill"),quickXpNext:$("quick-xp-next"),quickUtility:$("quick-utility"),quickPotion:$("quick-potion"),quickKeyring:$("quick-keyring"),quickSlots:$("quick-slots"),quickSpecials:$("quick-specials"),banishAlert:$("banish-alert"),banishAlertText:$("banish-alert-text"),power:$("hud-power"),kills:$("hud-kills"),time:$("hud-time"),alert:$("hud-alert"),
  shop:$("shop-panel"),shopTitle:$("shop-title"),shopCopy:$("shop-copy"),shopItems:$("shop-items"),shopScore:$("shop-score"),shopArtefacts:$("shop-artefacts"),shopNextPrice:$("shop-next-price"),savePanel:$("save-panel"),saveTitle:$("save-title"),saveCopy:$("save-copy"),saveNote:$("save-note"),saveNow:$("save-now-btn"),saveContinue:$("save-continue-btn"),saveReturn:$("save-return-btn"),artefactChoice:$("artefact-choice-panel"),artefactChoiceName:$("artefact-choice-name")
};
function focusGameplayKeyboard(){
  setTimeout(()=>{
    // A pending gameplay-focus timer must not steal focus from a panel
    // reopened before the timer executes (including rapid mobile-to-TAB input).
    if(document.body.dataset.runActive!=="true"||mode!=="playing")return;
    try{document.activeElement?.blur?.()}catch(_){}
    try{canvas.tabIndex=-1;canvas.focus({preventScroll:true})}catch(_){}
  },0);
}
function setRunPresentation(active){document.body.dataset.runActive=active?"true":"false";if(active)focusGameplayKeyboard()}
const OVERRIDES=window.CCG_ASSET_OVERRIDES||{},logo=new Image();logo.onerror=()=>{if(!logo.src.endsWith(C.logoFallback))logo.src=C.logoFallback};logo.src=OVERRIDES.images?.logo||C.logoAsset;document.querySelector(".brand img")?.setAttribute("src",OVERRIDES.images?.logo||C.logoAsset);
const avatarImages=new Map();for(const f of C.followerElites){const custom=OVERRIDES.images?.namedEnemies?.[f.name];if(f.avatar||custom){const im=new Image();const embedded=()=>window.CCG_AVATAR_DATA?.[f.name]||window.CCG_AVATAR_DATA?.[String(f.avatar||"").replace(/^embedded:/,"")]||"";im.onerror=()=>{const fallback=embedded();if(fallback&&im.src!==fallback)im.src=fallback};im.src=custom||(f.avatar?.startsWith("embedded:")?(embedded()||""):f.avatar);avatarImages.set(f.name,im)}}
const pickupOverrideImages=new Map();for(const [kind,src] of Object.entries(OVERRIDES.images?.items||{}))if(src){const im=new Image();im.src=src;pickupOverrideImages.set(kind,im)}
const P={purple:"#b978ff",gold:"#ffd85a",cyan:"#6cecff",green:"#72ff9b",pink:"#ff5bae",red:"#ff6868",orange:"#ff9950",white:"#faf4ff",blue:"#6aa9ff",brown:"#9b6134",black:"#030205",grey:"#9b8daa"};
const input=new Set(),remote=new Map(),bullets=[],enemyBullets=[],particles=[],rings=[],floaters=[],hazards=[],pendingItems=new Set(),enemyVisuals=new Map(),cameras=new Map(),explored=new Map(),campStates=new Map(),roomVisits=new Map(),playerTrails=new Map();
const MAX_GAMEPLAY_PARTICLES=360,MAX_GAMEPLAY_RINGS=72;
function boundedVisualPush(array,max,items){
  const rows=items.filter(Boolean);if(!rows.length)return array.length;
  if(rows.length>=max){array.splice(0,array.length,...rows.slice(-max));return array.length}
  const overflow=Math.max(0,array.length+rows.length-max);if(overflow)array.splice(0,overflow);
  return Array.prototype.push.apply(array,rows)
}
particles.push=function(...items){return boundedVisualPush(particles,MAX_GAMEPLAY_PARTICLES,items)};
rings.push=function(...items){return boundedVisualPush(rings,MAX_GAMEPLAY_RINGS,items)};
let mode="menu",playMode="solo",world=null,host=null,p1=null,p2=null,run=null,score=0,last=0,enemyCD=0,projectileCD=0,sendCD=0,worldCD=0,surroundCD=0,specialCD=0,move1=0,move2=0,fire1=0,fire2=0,fireBuffer1=0,fireBuffer2=0,won=false,shake=0,damageFlash=0,renderShake={x:0,y:0},toastTimer=0,retainedToast=false,activeToastKey="",lowHealthCD=0,inventoryReminderMs=300000,levelQueue=[],toastQueue=[],lastAmbientMessage="";
let view={x:0,y:0,w:canvas.width,h:canvas.height},focus=null,cam={x:0,y:0};
let activeShop=null,floorEntryCheckpoint=null,savePromptReason="",pendingBanishmentReward=null;
const stats={games:0,elites:0,doors:0,weapons:0,secrets:0,generators:0},questDone=new Set();
const esc=v=>String(v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(Math.max(0,Math.floor(n))).padStart(6,"0"),md=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const localPlayers=()=>[p1,p2].filter(Boolean),findLocal=id=>localPlayers().find(p=>p.id===id)||null;
const allPlayers=()=>{const a=[...localPlayers()],now=performance.now();for(const p of remote.values())if(now-p.lastSeen<2600)a.push(p);return a};
function playerName(){if(run?.daily&&window.CCGWeeklyChallenge?.state?.playerName)return String(window.CCGWeeklyChallenge.state.playerName).slice(0,18);return String(UI.name.value||"CCG Player").trim().slice(0,18)||"CCG Player"}

function itemHelp(kind){
  if(kind==="explorerCompass")return "For 45 seconds, follows explored, passable routes towards a known objective or Sanctuary. Does not reveal hidden doors or unknown tiles.";
  if(kind==="smokeBomb")return "Obscures you from ordinary enemies more than two tiles away for six seconds. Attacking ends the effect. Bosses, ward hunters and existing projectiles are unaffected.";
  if(kind==="berserkerElixir")return "Adds one damage to each newly fired projectile for twelve seconds. Does not increase firearm tier, ammunition or projectile cap.";
  if(kind==="greaterPotion")return "Restores up to 8 health. Kept in the pack if health is full.";
  if(kind==="guardianCharm")return "Absorbs the next eligible hostile hit this floor. Does not protect against traps, environmental hazards or ward-dependent hunters. Only one may be active.";
  if(kind==="repairKit")return "Portable armour repair: restores up to 3 armour when used from inventory. Not consumed when armour is full.";
  if(kind==="ammoPouch")return "Portable reserve ammunition: restores up to 30 rounds when used from inventory. Not consumed when ammunition is full.";
  if(kind==="xpOrb")return `Awards up to ${pickupXP("xpOrb")} XP, subject to the current floor level cap.`;
  if(kind==="potion")return `Stored healing item. Base stack is ${PGR.stackLimit({kind:"potion"})}; each Magic Sack adds one potion per stack, up to three extra.`;
  if(kind==="torch")return `Found torches ignite automatically; purchased and reserve torches can be stored. Base stack is ${PGR.stackLimit({kind:"torch"})}; Magic Sacks increase stack limits. Q gives ${C.player.torchRadius*2}-tile light for about ${Math.ceil(C.player.torchMs/1000)}s.`;
  if(kind==="teleport")return `Stored spell. Up to ${PGR.stackLimit({kind:"teleport"})} Warps fit in a single slot (plus one per Magic Sack, maximum ${PGR.stackLimit({kind:"teleport"},{magicSacks:3})}). Press R or use it from inventory to warp to a safe explored room. Teleport is disabled inside sealed challenge rooms.`;
  return {
    health:"Restores 3 HP immediately.",ammo:"Restores roughly 30 shots (more with Scavenger).",mana:"Restores ammunition.",mapReveal:"Rare Cartographer's Eye. Use it from TAB to reveal the whole current floor and every known map icon.",magicSack:"Rare permanent run upgrade. Each Sack adds one per stack for potions, torches, Teleport Spells and Cartographer's Eyes. Maximum: three Sacks.",banishment:`Distil a Banishment Flask from Banishment Essence at a Banishment Alchemist. When a Death Stalker or Count Veyr is within ${C.stalker.banishPromptDistance||8} tiles, a flashing B prompt permanently destroys that nearby threat. Q always remains Torch.`,inventorySlot:`Permanently expands this run's inventory by one slot, up to ${C.player.inventorySlots}. Locked slots are shown in TAB and can be bought at dungeon shops.`,bronze:"Opens one optional bronze door or locked chest.",key:"Main vault key used by the floor objective.",exitSigil:"Mandatory exit key exposed only after every Sigil defender is defeated.",armour:"Absorbs incoming damage before HP.",weapon:"Equips a randomized weapon/upgrade.",rapid:"Temporary faster firing rate.",game:"C64 rescue collectible; bank it by clearing/extracting. Any granted ability is announced above your character.",credits:"Gold score coin.",chest:"Contains randomized gear or supplies.",shrine:"One-use blessing, sometimes with a drawback.",deathCache:"Your missing half-score, lost XP and dropped carried loot. Recover it before another death erases it.",artefact:`Banishment Essence harvested from major threats and rare supernatural rewards. Current V10.42 runs store it in the Vessel rather than an inventory slot; legacy physical Artefacts are still accepted by the Alchemist.`
  }[kind]||"Dungeon item or objective object."
}
function itemIconSVG(kind,label="",item=null){
  if(item?.kind==="wearable"){const icon=window.CCGLostSizzlerV142R80WearableEquipment?.gearSVG?.(item);if(icon)return icon;}
  const k=kind==="mana"?"ammo":kind==="artefact"?"loot":kind;
  const svg={explorerCompass:`<circle cx="12" cy="12" r="9"/><path d="m15 5-1 9-5 5 1-9zM12 1v2M12 21v2M1 12h2M21 12h2"/>`,smokeBomb:`<circle cx="12" cy="14" r="7"/><path d="M12 7V4h5M17 4l2-2M6 3l2 2M3 7l3 1"/>`,berserkerElixir:`<path d="M9 2h6v5l5 6v7H4v-7l5-6z"/><path d="m13 9-5 6h4l-1 5 6-7h-4z"/>`,greaterPotion:`<path d="M8 3h8v4l4 6v6l-3 3H7l-3-3v-6l4-6z"/><path d="M12 10v8M8 14h8"/>`,guardianCharm:`<path d="M12 2 21 7v8l-9 7-9-7V7z"/><path d="m12 6 2 5 5 1-5 2-2 5-2-5-5-2 5-1z"/>`,repairKit:`<path d="M5 7h14v13H5zM9 7V4h6v3M12 10v7M8.5 13.5h7"/>`,ammoPouch:`<path d="M5 8h14l2 12H3zM7 8V4h3v4M14 8V4h3v4M5 12h14"/>`,magicSack:`<path d="M7 5h10l2 5-2 10H7L5 10z"/><path d="M9 5c0-2 6-2 6 0M9 12h6M12 9v6"/>`,mapReveal:`<circle cx="12" cy="12" r="8"/><path d="M12 6v12M6 12h12M8 8l8 8M16 8l-8 8"/>`,health:`<path d="M12 3v18M3 12h18"/>`,ammo:`<rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 10v4M12 10v4M17 10v4"/>`,potion:`<path d="M9 3h6v4l3 4v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-8l3-4z"/><path d="M8 15h8"/>`,teleport:`<path d="M12 2a10 10 0 1 1-7.1 2.9"/><path d="M3 3v6h6M8 12h8M12 8v8"/>`,banishment:`<path d="M9 3h6v4l4 5v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7l4-5z"/><path d="m8 14 3 3 6-7"/>`,torch:`<path d="M11 10h3v11h-3z"/><path d="M12.5 3c4 3 3 6 0 8-3-2-4-5 0-8z"/>`,armour:`<path d="M12 3 20 7v5c0 5-3 8-8 10-5-2-8-5-8-10V7z"/>`,bronze:`<circle cx="7" cy="10" r="4"/><path d="M11 10h10M17 10v4M20 10v3"/>`,key:`<circle cx="7" cy="10" r="4"/><path d="M11 10h10M17 10v4M20 10v3"/>`,exitSigil:`<circle cx="8" cy="12" r="6"/><circle cx="8" cy="12" r="3"/><path d="M14 12h7M18 12v4M21 12v3"/>`,weapon:`<path d="M3 9h12v5H3zM15 10h6v3h-6M7 14v6h4v-6"/>`,rapid:`<path d="M14 2 5 13h6l-2 9 10-13h-6z"/>`,xpOrb:`<circle cx="12" cy="12" r="8"/><path d="m8 8 8 8m0-8-8 8"/>`,chest:`<rect x="3" y="8" width="18" height="12" rx="2"/><path d="M3 11h18M10 12h4v4h-4z"/>`,shrine:`<path d="M12 3 21 20H3z"/><circle cx="12" cy="13" r="2"/>`,game:`<rect x="3" y="5" width="18" height="14" rx="1"/><path d="M6 8h12v3H6zM7 14h10v3H7z"/><circle cx="9" cy="15.5" r="1.5"/><circle cx="15" cy="15.5" r="1.5"/>`,credits:`<circle cx="12" cy="12" r="9"/><path d="M14 7c-4-1-6 1-5 4 1 2 5 1 5 4 0 2-3 3-6 1M12 5v14"/>`,loot:`<path d="m12 2 2.5 6.5L21 11l-6.5 2.5L12 22l-2.5-8.5L3 11l6.5-2.5z"/>`}[k]||`<circle cx="12" cy="12" r="8"/>`;
  const colour={explorerCompass:P.gold,smokeBomb:P.white,berserkerElixir:P.orange,greaterPotion:P.green,guardianCharm:P.gold,repairKit:P.blue,ammoPouch:P.cyan,magicSack:P.gold,mapReveal:P.cyan,health:P.green,ammo:P.cyan,potion:P.green,teleport:P.purple,banishment:P.purple,torch:P.gold,armour:P.blue,bronze:P.gold,key:P.gold,exitSigil:P.gold,weapon:P.orange,rapid:P.orange,xpOrb:P.cyan,chest:P.gold,shrine:P.purple,game:P.white,credits:P.gold,loot:P.cyan}[k]||P.white;
  return `<span class="item-svg-wrap item-${esc(k)}" title="${esc(label||k)}" style="color:${colour}"><svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${svg}</svg></span>`;
}
function guideDefinitions(){return[{kind:"explorerCompass",name:"EXPLORER’S COMPASS",desc:itemHelp("explorerCompass")},{kind:"smokeBomb",name:"SMOKE BOMB",desc:itemHelp("smokeBomb")},{kind:"berserkerElixir",name:"BERSERKER’S ELIXIR",desc:itemHelp("berserkerElixir")},{kind:"greaterPotion",name:"GREATER RESTORATION POTION",desc:itemHelp("greaterPotion")},{kind:"guardianCharm",name:"GUARDIAN’S CHARM",desc:itemHelp("guardianCharm")},{kind:"repairKit",name:"FIELD REPAIR KIT",desc:itemHelp("repairKit")},{kind:"ammoPouch",name:"RESERVE AMMO POUCH",desc:itemHelp("ammoPouch")},{kind:"health",name:"HEALTH PACK",desc:itemHelp("health")},{kind:"ammo",name:"AMMO PACK",desc:itemHelp("ammo")},{kind:"potion",name:"RESTORATION POTION",desc:itemHelp("potion")},{kind:"magicSack",name:"MAGIC SACK",desc:itemHelp("magicSack")},{kind:"mapReveal",name:"CARTOGRAPHER'S EYE",desc:itemHelp("mapReveal")},{kind:"teleport",name:"TELEPORT SPELL",desc:itemHelp("teleport")},{kind:"banishment",name:"BANISHMENT FLASK",desc:itemHelp("banishment")},{kind:"inventorySlot",name:"INVENTORY EXPANSION",desc:itemHelp("inventorySlot")},{kind:"torch",name:"FLAMING TORCH",desc:itemHelp("torch")},{kind:"armour",name:"ARMOUR",desc:itemHelp("armour")},{kind:"credits",name:"GOLD SCORE COIN",desc:itemHelp("credits")},{kind:"xpOrb",name:"XP ORB",desc:itemHelp("xpOrb")},{kind:"bronze",name:"BRONZE KEY",desc:itemHelp("bronze")},{kind:"key",name:"MAIN KEY",desc:itemHelp("key")},{kind:"exitSigil",name:"EXIT SIGIL",desc:itemHelp("exitSigil")},{kind:"weapon",name:"WEAPON",desc:itemHelp("weapon")},{kind:"rapid",name:"RAPID FIRE",desc:itemHelp("rapid")},{kind:"chest",name:"CHEST",desc:itemHelp("chest")},{kind:"shrine",name:"SHRINE",desc:itemHelp("shrine")},{kind:"game",name:"C64 GAME",desc:itemHelp("game")},{kind:"loot",name:"BANISHMENT ESSENCE",desc:`Banishment Essence is stored in your Vessel. Distil ${C.stalker.flaskArtefacts} Essence at a Banishment Alchemist to create one Banishment Flask; legacy physical Artefacts remain compatible.`}]}
function inventoryVisualKind(it){return !it?"empty":it.kind==="artefact"?"loot":it.kind}
let pendingPlayFullscreenRequest=null;
function fullscreenRequiredNotice(){
  const note=document.getElementById("menu-note");
  if(note)note.textContent="FULLSCREEN REQUIRED — C64 Dungeon Carnage begins and resumes in fullscreen. Allow fullscreen in your browser, then try again.";
  try{if(document.body?.dataset?.runActive==="true")showToast("FULLSCREEN REQUIRED","Continue the run by returning to fullscreen.","red",7000)}catch(_){}
}
function requestPlayFullscreen(){
  const shell=document.querySelector(".ccg-game");
  if(document.fullscreenElement)return Promise.resolve(true);
  if(!shell||typeof shell.requestFullscreen!=="function"){fullscreenRequiredNotice();return Promise.resolve(false)}
  if(pendingPlayFullscreenRequest)return pendingPlayFullscreenRequest;
  try{
    const requested=Promise.resolve(shell.requestFullscreen()).then(()=>Boolean(document.fullscreenElement)).catch(()=>false);
    pendingPlayFullscreenRequest=Promise.race([requested,new Promise(resolve=>setTimeout(()=>resolve(Boolean(document.fullscreenElement)),1500))]).then(ok=>{if(!ok)fullscreenRequiredNotice();return ok}).finally(()=>{pendingPlayFullscreenRequest=null});
    return pendingPlayFullscreenRequest;
  }catch(_){fullscreenRequiredNotice();return Promise.resolve(false)}
}
function say(s,tone="purple"){UI.message.innerHTML=s}
function logEvent(){/* The old chat-style event stream is intentionally disabled. Major information uses the coloured banner. */}
function displayToast(entry){
  UI.toast.className=`pickup-toast ${entry.tone||"gold"}`;UI.toastTitle.textContent=entry.title;UI.toastText.textContent=entry.text;
  if(UI.toastIcon){const words=`${entry.title} ${entry.text}`.toLowerCase(),kind=words.includes("torch")?"torch":words.includes("potion")||words.includes("health")?"potion":words.includes("ammo")?"ammo":words.includes("banish")||words.includes("death stalker")?"banishment":words.includes("teleport")||words.includes("warp")?"teleport":words.includes("key")||words.includes("sigil")?"exitSigil":words.includes("game")?"game":words.includes("armour")?"armour":words.includes("weapon")?"weapon":words.includes("xp")||words.includes("level")?"xpOrb":"shrine";UI.toastIcon.innerHTML=itemIconSVG(kind,entry.title)}
  UI.toast.classList.remove("show");toastTimer=entry.duration||9000;retainedToast=Boolean(entry.retain);activeToastKey=String(entry.key||"");requestAnimationFrame(()=>{if(toastTimer>0)UI.toast.classList.add("show")});
  try{window.dispatchEvent(new CustomEvent("ccg:toast-shown",{detail:{title:entry.title,text:entry.text,tone:entry.tone||"gold",duration:entry.duration||9000,retain:Boolean(entry.retain),ccgDialogueVoiceHandled:Boolean(entry.ccgDialogueVoiceHandled)}}))}catch(_){}
}
function showToast(title,text,tone="gold",duration=9000,options={}){
  // Ordinary information is interrupt-driven; an explicitly retained confirmation owns the banner until it has been visible.
  const entry={title:String(title),text:String(text),tone,duration:Math.max(5200,duration||9000),retain:Boolean(options?.retain),ccgDialogueVoiceHandled:Boolean(options?.ccgDialogueVoiceHandled),key:String(options?.dedupeKey||"")};
  // Action-required confirmations can retain their own display time without
  // taking the banner away from an already retained confirmation.
  if(entry.key&&((toastTimer>0&&activeToastKey===entry.key&&UI.toastTitle?.textContent===entry.title)||toastQueue.some(row=>row.key===entry.key)))return true;
  if(retainedToast&&toastTimer>0&&(!entry.retain||options?.queueIfRetained===true||activeToastKey)){if(options?.dropIfBusy)return false;toastQueue.push(entry);return true}
  // Explicit retained confirmations can still supersede ordinary feedback,
  // but must not discard a pending keyed action that has not been shown.
  const required=toastQueue.filter(row=>row?.retain&&row.key);
  toastQueue.length=0;toastQueue.push(...required);displayToast(entry);return true;
}
function updateToast(dt){
  if(toastTimer<=0)return;
  // The major alert visually hides the pickup rail. Do not count hidden time
  // against an active or queued keyed action; major alerts keep their priority.
  if(typeof document!=="undefined"&&document.body?.dataset?.ccgMajorNotification==="true"&&
    (activeToastKey||toastQueue.some(row=>row?.retain&&row.key)))return;
  toastTimer-=dt;if(toastTimer>0)return;advanceToast();
}
function advanceToast(){
  toastTimer=0;UI.toast.classList.remove("show");retainedToast=false;activeToastKey="";
  // Keyed actions (held chest) outrank deferred dialogue and routine feedback.
  // Preserve existing retained-before-ordinary behavior for other messages.
  const required=toastQueue.findIndex(entry=>entry?.retain&&entry.key);
  const retained=required>=0?required:toastQueue.findIndex(entry=>entry?.retain);
  const next=retained<0?toastQueue.shift():toastQueue.splice(retained,1)[0];if(next)displayToast(next);
}
function cancelActionToast(key){
  if(!key)return;
  for(let i=toastQueue.length-1;i>=0;i--)if(toastQueue[i]?.key===key)toastQueue.splice(i,1);
  // Stop the stale active warning immediately, including while a major
  // alert hides the rail. Advance normally without discarding other actions.
  if(activeToastKey===key)advanceToast();
}
function rememberTrail(p){let a=playerTrails.get(p.id);if(!a){a=[];playerTrails.set(p.id,a)}const last=a[a.length-1];if(!last||last.x!==p.x||last.y!==p.y){a.push({x:p.x,y:p.y});if(a.length>900)a.splice(0,a.length-900)}}
function baseWeapon(){return{id:"pulse",name:"Pulse Blaster",displayName:"COMMON Pulse Blaster",rarity:"COMMON",power:1,delay:1,shots:1,ammo:1,element:"energy",ttl:18,mods:[],rating:1,desc:"Reliable single-shot blaster."}}
function makePlayer(id,name,x,y){return{id,name,x,y,rx:x,ry:y,health:C.player.maxHealth,maxHealth:C.player.maxHealth,mana:C.player.maxMana,maxMana:C.player.maxMana,armor:0,bronzeKeys:0,magicSacks:0,level:1,xp:0,totalXp:0,xpDebt:0,everEarnedXp:false,pendingLevels:0,lostLevelProgression:[],inventory:[],inventorySlots:C.player.startingInventorySlots||5,inventoryCapacityVersion:2,weapon:baseWeapon(),weaponLevel:1,dir:{x:1,y:0},invuln:0,hitStunMs:0,torchMs:0,rapidMs:0,lastRoom:-99,skills:[],damageBonus:0,dashDamage:0,potionBonus:0,torchBonusMs:0,moveMultiplier:1,scavenger:0,killsSinceHeal:0,hpBarMs:0,ammoFlashMs:0,emergencyRechargeMs:0}}
function preservePlayer(old,x,y){PGR.inventoryCapacity(old);const p=makePlayer(old.id,old.name,x,y);for(const key of ["maxHealth","maxMana","health","mana","armor","magicSacks","level","xp","totalXp","xpDebt","everEarnedXp","pendingLevels","lostLevelProgression","inventory","inventorySlots","inventoryCapacityVersion","weapon","weaponLevel","skills","damageBonus","dashDamage","potionBonus","torchBonusMs","moveMultiplier","scavenger","killsSinceHeal","hpBarMs","ammoFlashMs","emergencyRechargeMs"]){if(old[key]!==undefined)p[key]=Array.isArray(old[key])?[...old[key]]:(old[key]&&typeof old[key]==="object"?{...old[key]}:old[key])}p.x=p.rx=x;p.y=p.ry=y;p.bronzeKeys=0;p.torchMs=0;p.rapidMs=0;p.lastRoom=-99;return p}
function nearbyOpen(x,y,avoid=[]){for(let r=1;r<7;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const nx=x+dx,ny=y+dy;if(W.playerWalkable(world.map,nx,ny,host)&&!avoid.some(p=>p.x===nx&&p.y===ny))return{x:nx,y:ny}}return{x,y}}
function clearCampHazards(playerId){for(let i=hazards.length-1;i>=0;i--)if(hazards[i].campOwner===playerId)hazards.splice(i,1)}
function resetCamp(p,clearPending=true){if(clearPending)clearCampHazards(p.id);campStates.set(p.id,{lastX:p.x,lastY:p.y,originX:p.x,originY:p.y,elapsed:0,active:false,nextBlast:0,blastCount:0})}
function effectiveSight(p){return PGR.effectiveSight(p,run)}
// A fog pass tests hundreds of tiles synchronously. Share only its blocker
// index and player data. Never carry visibility across frames or players.
function fogSight(p){
  return {range:effectiveSight(p),room:W.roomAt(world,p.x,p.y),
    followers:(host?.enemies||[]).filter(e=>e.alive&&e.follower),
    blockers:p.torchMs>0?A.explorationBlockers?.(host):null};
}
function permanentLightVisibleTo(p,x,y,roomId=W.roomAt(world,x,y),playerRoom=W.roomAt(world,p.x,p.y),pr=effectiveSight(p),blockers=null){
  const lights=world?.wallLights||[];
  for(const l of lights){
    if(roomId!==l.roomId||Math.hypot(x-l.x,y-l.y)>l.radius+.2)continue;
    if(playerRoom===l.roomId)return true;
    if(Math.hypot(p.x-l.x,p.y-l.y)<=pr+l.radius+1&&A.lineOfSight(world.map,p,l,pr+l.radius+1,host,blockers))return true;
  }
  return false;
}
function followerLightVisibleTo(p,x,y,roomId,playerRoom,pr,batch){
  if(!p||!world||!host)return false;
  roomId??=W.roomAt(world,x,y);
  playerRoom??=W.roomAt(world,p.x,p.y);
  pr??=effectiveSight(p);
  if(roomId<0)return false;
  const radius=C.enemy.followerLightRadius||5;
  for(const e of batch?.followers||host?.enemies||[]){
    if(!e.alive||!e.follower||W.roomAt(world,e.x,e.y)!==roomId)continue;
    if(Math.hypot(x-e.x,y-e.y)>radius+.2||!A.lineOfSight(world.map,e,{x,y},radius,host,batch?.blockers))continue;
    /* Named enemies illuminate their immediate room, but that light is not
     * global knowledge. The player must share the room or be close enough to
     * see the lit area through an unobstructed route. */
    if(playerRoom===roomId)return true;
    if(Math.hypot(p.x-e.x,p.y-e.y)<=pr+radius+1&&A.lineOfSight(world.map,p,e,pr+radius+1,host,batch?.blockers))return true;
  }
  return false;
}
function visibleTo(p,x,y,batch=null){
  const r=batch?.range??effectiveSight(p),roomId=W.roomAt(world,x,y);
  const playerRoom=batch?.room??W.roomAt(world,p.x,p.y);
  return permanentLightVisibleTo(p,x,y,roomId,playerRoom,r,batch?.blockers)||
    followerLightVisibleTo(p,x,y,roomId,playerRoom,r,batch)||
    (Math.hypot(x-p.x,y-p.y)<=r+.2&&A.lineOfSight(world.map,p,{x,y},r,host,batch?.blockers));
}
function reveal(p){
  let ex=explored.get(p.id);if(!ex){ex=new Set();explored.set(p.id,ex)}
  const r=effectiveSight(p),y0=Math.max(0,Math.floor(p.y-r)),y1=Math.min(C.worldHeight-1,Math.ceil(p.y+r)),x0=Math.max(0,Math.floor(p.x-r)),x1=Math.min(C.worldWidth-1,Math.ceil(p.x+r));
  const blockers=p.torchMs>0?A.explorationBlockers?.(host):null;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    if(Math.hypot(x-p.x,y-p.y)>r+.2)continue;
    const key=x+","+y;
    if(!ex.has(key)&&A.lineOfSight(world.map,p,{x,y},r,host,blockers))ex.add(key);
  }
  for(const l of world.wallLights||[])if(md(p,l)<=l.radius+2)for(let y=Math.max(0,Math.floor(l.y-l.radius));y<=Math.min(C.worldHeight-1,Math.ceil(l.y+l.radius));y++)for(let x=Math.max(0,Math.floor(l.x-l.radius));x<=Math.min(C.worldWidth-1,Math.ceil(l.x+l.radius));x++)if(W.roomAt(world,x,y)===l.roomId)ex.add(`${x},${y}`)}
function markRoomVisit(p){const id=W.roomAt(world,p.x,p.y);if(id<0)return;host.enteredRoomIds=host.enteredRoomIds||[];if(!host.enteredRoomIds.includes(id))host.enteredRoomIds.push(id);r351RecordContractRoom(run,id);let set=roomVisits.get(p.id);if(!set){set=new Set();roomVisits.set(p.id,set)}if(!set.has(id)){set.add(id);const ex=explored.get(p.id)||new Set(),room=world.rooms[id],cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2);ex.add(`${cx},${cy}`);explored.set(p.id,ex);run.stats.rooms++;checkMapRewards(p)}}
// Adopt only safe ordinary decorative crates/barrels; leave R8 objectives and rewards separate.
function r286AdoptScenery(w,h,r,profile){
  if(!w||!h||!r||profile!=="solo"||r.daily||r.v142ObjectiveLayout||h.v286NativeSceneryProps)return 0;
  const plans=h.v142RoomObjectives?.plans||[],rooms=h.v142BreakableInteractions?.rooms||[];
  if(!Array.isArray(w.decor)||!Array.isArray(h.blockingDecor)||!rooms.length)return 0;
  const adopted=new Set(),occupied=new Set(),blocked=new Set(),near=(x,y,q)=>q&&Number.isFinite(q.x)&&Number.isFinite(q.y)&&Math.abs(x-q.x)+Math.abs(y-q.y)<=2,key=(x,y)=>x+","+y;
  for(const d of w.decor)if(d&&!d.destroyed)occupied.add(key(d.x,d.y));
  for(const d of h.blockingDecor)blocked.add(key(d.x,d.y));
  const fixed=[w.start,w.exit,h.rescue,h.trader,h.memoryPuzzle,h.boulderTrap,...(w.wallLights||[]),...(h.doors||[]),...(h.items||[]),...(h.chests||[]),...(h.enemies||[]),...(h.generators||[]),...(h.shrines||[]),...(h.switches||[]),...(h.traps||[]),...(h.hazardRooms||[]).flatMap(v=>v.cells||[])];
  const busy=new Set([w.startRoomId,w.exitRoomId,h.sigilRoomId,h.rescue?.roomId,h.trader?.roomId,h.memoryPuzzle?.roomId,h.boulderTrap?.roomId,...(h.generators||[]).map(v=>v.roomId),...(h.arenas||[]).map(v=>v.roomId),...(h.timedRooms||[]).map(v=>v.roomId),...(h.hazardRooms||[]).map(v=>v.roomId)]);
  const seen=new Map();
  for(const rr of rooms)for(const p of rr.props?.values?.()||[]){const k=key(p.x,p.y);seen.set(k,(seen.get(k)||0)+1)}
  for(const rr of rooms){
    const room=w.rooms?.[rr.roomId],plan=plans.find(p=>p.roomId===rr.roomId);
    if(!room||!plan||busy.has(rr.roomId)||room.optional||room.sanctuary||room.traderRoom||room.sigilRoom||room.voidRoom||room.grandHall||room.dedicatedHazard||room.dangerous||room.memoryPuzzleRoom||room.sequenceTorchRoom||room.weightBridgeRoom||room.spiderNest||["cut-web-anchors","break-bone-totems"].includes(plan.objective?.type))continue;
    // Preserve original crate/barrel/pot selection priority; only adopt an ordinary rack or stand if none fit.
    const candidates=Array.from(rr.props?.values?.()||[]),extra=p=>typeof p.kind==="string"&&/(?:^|[-_])(?:rack|stand)$/.test(p.kind);
    for(const p of [...candidates.filter(p=>!extra(p)),...candidates.filter(extra)]){
      const type=typeof p.kind==="string"&&/(?:^|[-_])(?:crate|box)$/.test(p.kind)?"crate":typeof p.kind==="string"&&/(?:^|[-_])(?:barrel|cask)$/.test(p.kind)?"barrel":typeof p.kind==="string"&&/(?:^|[-_])(?:pot|urn|vase)$/.test(p.kind)?"pot":extra(p)?(/(?:^|[-_])rack$/.test(p.kind)?"rack":"display"):null;let x=p.x,y=p.y,k=key(x,y);
      if(!type||p.destroyed||p.hazardous||p.webbed||!Number.isInteger(x)||!Number.isInteger(y)||seen.get(k)!==1)continue;
      const originalKey=k;
      const safeCell=(cx,cy)=>{
        const ck=key(cx,cy);
        if(occupied.has(ck)||blocked.has(ck)||(ck!==originalKey&&seen.has(ck))||fixed.some(q=>near(cx,cy,q)))return false;
        // The full free eight-cell ring preserves cardinal paths around the obstacle.
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const nx=cx+dx,ny=cy+dy,nk=key(nx,ny);
          if(w.map?.[ny]?.[nx]!==0||W.roomAt(w,nx,ny)!==rr.roomId||blocked.has(nk)||occupied.has(nk)||(nk!==originalKey&&seen.has(nk)))return false;
        }
        return true;
      };
      // Relocate only ordinary scenery within two steps of its original tile.
      // R8 identity/coordinates remain unchanged; the native owner owns its new position.
      if(!safeCell(x,y)){
        const candidates=[];
        for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++)if(Math.abs(dx)+Math.abs(dy)<=2&&(dx||dy))candidates.push({x:x+dx,y:y+dy,d:Math.abs(dx)+Math.abs(dy)});
        candidates.sort((a,b)=>a.d-b.d||a.y-b.y||a.x-b.x);
        const chosen=candidates.find(q=>safeCell(q.x,q.y));if(!chosen)continue;
        x=chosen.x;y=chosen.y;k=key(x,y);
      }
      const id="r286-scenery-"+rr.roomId+"-"+p.id;
      if(w.decor.some(d=>d.id===id)||h.blockingDecor.some(d=>d.id===id))continue;
      const hp=type==="pot"?1:Math.max(1,Math.min(3,Math.floor(Number(p.maxHp)||2))),record={id,x,y,type,roomId:rr.roomId,hp,maxHp:hp,structural:false,v286SceneryOnly:true};
      w.decor.push({...record,variant:0,blocking:true});h.blockingDecor.push({...record});
      adopted.add(p);blocked.add(k);occupied.add(k);break;
    }
  }
  h.v286NativeSceneryProps=adopted;return adopted.size;
}
// R355: explicit, deterministic combat practice using the existing world, actors and pickups.
function trainingChamberPlan(chamber){
  if(chamber==="sigil-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"FINAL SIGIL PRACTICE",copy:"A practice version of the final escape on Floor 1. The main objective is prepared. Clear every defender, collect the Sigil and reach the real exit. No campaign progress is saved."};
  if(chamber==="exit-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"EXIT CHAMBER",copy:"The practice map and Exit Sigil are already prepared. Defeat the Guardian, then step onto the unlocked portal."};
  if(chamber==="sanctuary-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"SANCTUARY TRAINING",copy:"Enter the lit Sanctuary. Rest on the green square for three seconds, even at full health, or drink your potion inside."};
  if(chamber==="guardian-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"GUARDIAN ARENA",copy:"Use your firearm or sword against the Citadel Guardian. Keep moving to avoid its attacks, use your potion if needed, and defeat the Guardian."};
  if(chamber==="recovery-basics")return {id:chamber,seed:"CCG-TRAINING-RECOVERY-01",title:"DEATH AND RECOVERY",copy:"Keep the practice potion in your pack. Stand on the ember tile until you die. Confirm respawn, then recover your potion, XP and score from the death box."};
  if(chamber==="secret-basics")return {id:chamber,seed:"CCG-TRAINING-SECRET-2",title:"SECRETS AND BRONZE KEYS",copy:"Walk into the cracked wall on the right. Pick up the Bronze Key in the passage and use it on the locked chest. A key also opens a bronze door. A chest behind a paid bronze door costs no second key."};
  if(chamber==="quest-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"QUEST HALL TRAINING",copy:"Move towards Sister Rowan from beside her to open dialogue. Choose Accept Quest, activate the shrine, then return and choose Claim Reward."};
  if(chamber==="wind-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"WIND TUNNEL TRAINING",copy:"Your demonstration torch stays lit until the draught extinguishes it. Cross the wind first, then collect the fresh torch beyond it."};
  if(chamber==="crossbow-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"CROSSBOW GALLERY TRAINING",copy:"Cross four lanes to the south. Pause on the bare stone between rows. Watch which end lights up, let the bolt pass, then cross and collect the torch."};
  if(chamber==="boulder-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"BOULDER CORRIDOR TRAINING",copy:"Enter the corridor, step sideways out of the boulder’s path and wait for the crash. If you get hit, Continue restarts this lesson."};
  if(chamber==="bridge-basics")return {id:chamber,seed:"CCG-TRAINING-BRIDGE-01",title:"WEIGHT BRIDGE TRAINING",copy:"Keep the practice potion — do not drink it. Open Items and drop it, cross empty-handed, shoot the rebuild switch, then defeat the thief and recover your potion."};
  if(chamber==="memory-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"MEMORY VAULT TRAINING",copy:"Walk onto the purple rune. Watch the pads flash, then walk onto them in that order. If you miss one, replay the pattern for hints."};
  if(chamber==="torch-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"TORCH SEQUENCE TRAINING",copy:"Walk onto the torches clockwise from North. Follow the direction in the objective. A wrong turn resets the flames."};
  if(chamber==="alchemy-basics")return {id:chamber,seed:"CCG-TRAINING-MERCHANT-01",title:"BANISHMENT ALCHEMY TRAINING",copy:"Step on each shrine to gather Banishment Essence. Defeating champions, destroying generators and clearing arenas can also fill your Vessel. Take it to the Alchemist and distil a Ward-Break Charge."};
  if(chamber==="death-stalker"||chamber==="count-loadula"){const name=chamber==="death-stalker"?"Death Stalker":"Count Veyr";return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:name.toUpperCase()+" TRAINING",copy:"Use your Ward-Break Charge in sight of "+name+", then fire your equipped Pulse Blaster. The charge alone does not kill."}}
  if(chamber==="rescue-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"SCOUT RESCUE TRAINING",copy:"Follow the gold arrows to the Scout. Walk together into the lit Sanctuary. Take another step inside so the Scout can cross the threshold."};
  if(chamber==="trap-basics")return {id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"BLADE TRAINING",copy:"Cross three blade banks from left to right. The outer banks take turns with the middle one. Wait on bare stone between them, then reach the torch without taking a hit."};
  if(chamber==="merchant-basics")return {id:chamber,seed:"CCG-TRAINING-MERCHANT-01",title:"MERCHANT TRAINING",copy:"Walk to the supply merchant and move towards him from an adjacent tile. His checklist shows each trade: use SELL to sell exactly one Restoration Potion, then BUY one potion, then UPGRADE to buy a Magic Sack. Only the required transaction spends your practice Gold. Return to the game when all three are done."};
  if(chamber==="equipment-basics")return {id:chamber,seed:"CCG-TRAINING-EQUIPMENT-01",title:"EQUIPMENT TRAINING",copy:"Open Items and choose Equip Jacket. It raises your armour limit by 2."};
  return chamber==="combat-basics"?{id:chamber,seed:"CCG-TRAINING-COMBAT-01",title:"Combat and movement",copy:"You are safe here. Use the directional controls to walk into the arena. Attack with your sword, defeat the scout, then pick up the firearm cache, ammunition, health and torch. Fire again with your new weapon. Your normal run will not be affected."}:null;
}
function prepareTrainingCombat(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="combat-basics")return null;
  const scout=(host.enemies||[]).find(e=>e?.alive&&e.kind==="scout"&&!e.follower&&!e.deathStalker&&!e.r299Role);
  const supplies=["health","ammo","torch"].map(kind=>(host.items||[]).find(it=>it?.active&&it.kind===kind));
  if(!scout||supplies.some(it=>!it))return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.blockingDecor,world.decor]){
    for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))busy.add(item.x+","+item.y);
  }
  for(const hazard of host.hazardRooms||[])for(const cell of hazard.cells||[])busy.add(cell.x+","+cell.y);
  const rooms=(world.rooms||[]).filter(r=>(!world.r413Training||r.id===0)&&!r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!(world.sanctuaryRooms||[]).includes(r.id)&&r.id!==world.exitRoomId)
    .sort((a,b)=>Number(a.id!==world.startRoomId)-Number(b.id!==world.startRoomId)||a.depth-b.depth||a.id-b.id);
  for(const room of rooms){
    if((host.enemies||[]).some(e=>e!==scout&&e.alive&&W.roomAt(world,e.x,e.y)===room.id))continue;
    const safe=(x,y)=>W.roomAt(world,x,y)===room.id&&W.playerWalkable(world.map,x,y,host)&&!busy.has(x+","+y);
    // Use one contiguous five-tile lane. Never create an actor on blocked or hazardous terrain.
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x+4<room.x+room.w;x++){
      const cells=Array.from({length:5},(_,i)=>({x:x+i,y}));if(!cells.every(p=>safe(p.x,p.y)))continue;
      let scoutCell=cells[4],supplyCells=cells.slice(1,4),firearmCell=null;
      if(world.r413Training){
        const reserved=new Set([cells[0].x+","+cells[0].y]);
        const allocate=(preferred,actor=null)=>{
          const candidates=[preferred],fallback=[];
          for(let yy=room.y+1;yy<room.y+room.h;yy++)for(let xx=room.x+1;xx<room.x+room.w;xx++)fallback.push({x:xx,y:yy});
          fallback.sort((a,b)=>Math.abs(a.x-preferred.x)+Math.abs(a.y-preferred.y)-Math.abs(b.x-preferred.x)-Math.abs(b.y-preferred.y));
          candidates.push(...fallback);
          const ownSafe=q=>actor&&actor.x===q.x&&actor.y===q.y&&W.roomAt(world,q.x,q.y)===room.id&&W.playerWalkable(world.map,q.x,q.y,host)&&![host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.blockingDecor,world.decor].some(list=>(list||[]).some(o=>o&&o!==actor&&o.x===q.x&&o.y===q.y))&&!(host.hazardRooms||[]).some(h=>(h.cells||[]).some(c=>c.x===q.x&&c.y===q.y));
          const q=candidates.find(q=>(safe(q.x,q.y)||ownSafe(q))&&!reserved.has(q.x+","+q.y));
          if(q)reserved.add(q.x+","+q.y);
          return q;
        };
        scoutCell=allocate({x:room.x+room.w-2,y:room.y+room.h-2},scout);
        supplyCells=supplies.map((item,i)=>allocate({x:room.x+room.w-3+i,y:room.y+2}));
        firearmCell=allocate({x:room.x+room.w-4,y:room.y+2});
        if(!scoutCell||!firearmCell||supplyCells.some(q=>!q))continue;
      }
      Object.assign(scout,scoutCell,{aiState:"idle",lastSeen:null,facing:{x:-1,y:0}});
      supplies.forEach((item,i)=>Object.assign(item,supplyCells[i]));
      if(firearmCell){const firearm={id:"training-firearm",kind:"weapon",active:true,...firearmCell};host.items.push(firearm);supplies.push(firearm)}
      const entrance=cells[0];
      host.trainingFixture={id:run.trainingChamber,roomId:room.id,enemyId:scout.id,itemIds:supplies.map(it=>it.id),spawn:entrance,collectedIds:[],moved:false,defeated:false,complete:false};
      host.revision=(host.revision||0)+1;
      return entrance;
    }
  }
  return null;
}
// A safe first inventory visit with one wearable and one objective.
function prepareTrainingEquipment(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="equipment-basics")return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.blockingDecor,world.decor]){
    for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))busy.add(item.x+","+item.y);
  }
  for(const hazard of host.hazardRooms||[])for(const cell of hazard.cells||[])busy.add(cell.x+","+cell.y);
  for(const id of world.sanctuaryRooms||[]){
    const room=world.rooms.find(r=>r.id===id);if(!room||room.dangerous||room.dedicatedHazard)continue;
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x<room.x+room.w;x++){
      if(W.roomAt(world,x,y)!==id||!W.playerWalkable(world.map,x,y,host)||busy.has(x+","+y))continue;
      const spawn={x,y};host.trainingFixture={id:run.trainingChamber,roomId:id,spawn,itemIds:[],collectedIds:[],gearStage:0,potionUsed:false,complete:false};
      return spawn;
    }
  }
  return null;
}
function seedTrainingEquipment(player,run,host){
  if(!run?.tutorialSandbox||run.trainingChamber!=="equipment-basics"||host?.trainingFixture?.id!=="equipment-basics")return false;
  const kit=window.CCGLostSizzlerV142R80WearableEquipment?.makeTrainingKit?.();
  const jacket=Array.isArray(kit)&&kit.find(item=>item.trainingGearId==="rare-body");
  return Boolean(jacket&&PGR.inventoryAdd(player,jacket));
}
function prepareTrainingMerchant(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="merchant-basics")return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor]){
    for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))busy.add(item.x+","+item.y);
  }
  for(const hazard of host.hazardRooms||[])for(const cell of hazard.cells||[])busy.add(cell.x+","+cell.y);
  for(const id of world.sanctuaryRooms||[]){
    const room=world.rooms.find(r=>r.id===id);if(!room||room.dangerous||room.dedicatedHazard)continue;
    const safe=(x,y)=>W.roomAt(world,x,y)===id&&W.playerWalkable(world.map,x,y,host)&&!busy.has(x+","+y);
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x+1<room.x+room.w;x++){
      if(!safe(x,y)||!safe(x+1,y))continue;
      const spawn={x,y},shop={id:"training-supply-merchant",x:x+1,y,roomId:id,active:true,shopType:"entrance",title:"TRAINING SUPPLY DESK",scorePurchases:0,goldPurchases:0,sold:{}};
      host.shops=host.shops||[];host.shops.push(shop);
      host.trainingFixture={id:run.trainingChamber,roomId:id,spawn,shopId:shop.id,itemIds:[],collectedIds:[],merchantStage:0,complete:false};
      host.revision=(host.revision||0)+1;
      return spawn;
    }
  }
  return null;
}
function seedTrainingMerchant(player,run,host){
  if(!run?.tutorialSandbox||run.trainingChamber!=="merchant-basics"||host?.trainingFixture?.id!=="merchant-basics")return false;
  if(!PGR.inventoryAdd(player,{kind:"potion",name:"Restoration Potion",short:"POTION",qty:2}))return false;
  run.gold=12;return true;
}
// R360: authored blade bank inside the actual dedicated-hazard runtime.
function prepareTrainingTrap(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="trap-basics")return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights]){
    for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))busy.add(item.x+","+item.y);
  }
  for(const hazard of host.hazardRooms||[])for(const cell of hazard.cells||[])busy.add(cell.x+","+cell.y);
  const rooms=(world.rooms||[]).filter(r=>!r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!(world.sanctuaryRooms||[]).includes(r.id)&&r.id!==world.exitRoomId)
    .sort((a,b)=>Number(a.id!==world.startRoomId)-Number(b.id!==world.startRoomId)||a.depth-b.depth||a.id-b.id);
  for(const room of rooms){
    if((host.enemies||[]).some(e=>e.alive&&W.roomAt(world,e.x,e.y)===room.id))continue;
    const safe=(x,y)=>W.roomAt(world,x,y)===room.id&&W.playerWalkable(world.map,x,y,host)&&!busy.has(x+","+y);
    // The authored chamber has room for three transverse banks. Two bare
    // columns between them let a learner stop safely after a normal step or dash.
    const course=world.r413Training===true,length=course?11:5;
    const firstY=course?room.y+Math.floor(room.h/2):room.y+1;
    for(let y=firstY;y<room.y+room.h;y++)for(let x=room.x+1;x+length-1<room.x+room.w;x++){
      const lane=Array.from({length},(_,i)=>({x:x+i,y}));if(!lane.every(p=>safe(p.x,p.y)))continue;
      const crossings=course?[lane[2],lane[5],lane[8]]:[lane[2]],goal=lane[length-1],cells=[];
      for(const [index,q] of crossings.entries()){
        for(const dy of [0,-1,1])if(safe(q.x,q.y+dy))cells.push({x:q.x,y:q.y+dy,group:index%2});
      }
      if(course&&cells.length!==9)continue;
      // Extend the walls to the ends of the three blade strips. Leave
      // every safe waiting column open and keep the approach accessible.
      if(course)for(const q of crossings)for(let row=room.y;row<=room.y+room.h;row++){
        if(Math.abs(row-q.y)>1)world.map[row][q.x]=1;
      }
      const hazard={id:"training-blade-bank",roomId:room.id,type:"blade",cells,groups:2,period:2300,warningMs:700,activeMs:560,phase:0,title:"TRAINING BLADE GALLERY"};
      host.hazardRooms=host.hazardRooms||[];host.hazardRooms.push(hazard);
      room.dedicatedHazard=true;room.hazardType="blade";room.dangerous=true;
      const item={id:"training-trap-torch",...goal,kind:"torch",active:true};host.items.push(item);
      host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn:lane[0],crossing:crossings[0],crossings,banksCleared:0,goal,hazardId:hazard.id,itemIds:[item.id],collectedIds:[],crossed:false,failed:false,complete:false};
      host.revision=(host.revision||0)+1;return lane[0];
    }
  }
  return null;
}
function trainingTrapObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="trap-basics"||!player)return null;
  if(!f.complete&&Number(player.health)<Number(player.maxHealth))f.failed=true;
  if(f.failed)return "BLADE PRACTICE · Damage taken. Continue to retry.";
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  const hazard=(host.hazardRooms||[]).find(h=>h.id===f.hazardId);
  if(!hazard)return "BLADE PRACTICE · Restart practice";
  const elapsed=Number(host.floorElapsed??run.elapsed??0),banks=f.crossings;
  const next=banks[f.banksCleared];
  // Credit any actual blade tile in the next bank, once and in order.
  // Walking around the ends or picking the torch up early cannot skip a bank.
  if(next&&player.x===next.x&&hazard.cells.some(q=>q.x===player.x&&q.y===player.y)
      &&!SYS.hazardCellState(hazard,player.x,player.y,elapsed).active){
    f.banksCleared++;f.crossed=true;
  }
  const collected=f.itemIds.every(id=>f.collectedIds.includes(id));
  const target=banks[f.banksCleared];
  if(!target&&collected){f.complete=true;return "TRAINING COMPLETE · Returning to menu"}
  const progress=f.banksCleared+Number(collected);
  const prefix="BLADE PRACTICE · "+progress+"/"+(banks.length+1)+" · ";
  if(!target)return prefix+"Reach the torch";
  const state=SYS.hazardCellState(hazard,target.x,target.y,elapsed);
  const cue=state.active?"WAIT — blade active":state.warning?"WAIT — blade warning":"CLEAR";
  return prefix+"Cross: "+cue+" · Bank "+(f.banksCleared+1)+" of "+banks.length;
}
// R361: an actual stranded rescue NPC with a verified traversable path to Sanctuary.
function prepareTrainingRescue(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="rescue-basics")return null;
  const busy=new Set(),hazards=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights]){
    for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))busy.add(item.x+","+item.y);
  }
  for(const hazard of host.hazardRooms||[])for(const cell of hazard.cells||[])hazards.add(cell.x+","+cell.y);
  const safe=(x,y)=>W.playerWalkable(world.map,x,y,host)&&!busy.has(x+","+y)&&!hazards.has(x+","+y);
  const directions=[[1,0],[-1,0],[0,1],[0,-1]];
  for(const id of world.sanctuaryRooms||[]){
    const room=world.rooms.find(r=>r.id===id);if(!room)continue;
    // Search from every refuge tile so the distance is the shortest actual
    // escort, not the length of a winding approach to an adjacent doorway.
    const minSteps=world.r413Training?12:4;
    const queue=[],seen=new Set();
    for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++){
      if(!safe(x,y)||!SYS.inSanctuary(world,x,y))continue;
      const p={x,y,path:[{x,y}]};queue.push(p);seen.add(x+","+y);
    }
    for(let i=0;i<queue.length;i++){
      const current=queue[i];
      if(current.path.length>minSteps&&!SYS.inSanctuary(world,current.x,current.y)){
        const target=current.path[0],spawn=current.path[current.path.length-2],scout=current.path[current.path.length-1];
        if(SYS.inSanctuary(world,spawn.x,spawn.y)||!SYS.pathStep(world,host,scout,target,true))continue;
        const threatened=(host.enemies||[]).some(e=>e.alive&&current.path.some(p=>Math.abs(p.x-e.x)+Math.abs(p.y-e.y)<3));
        if(threatened)continue;
        host.rescue={id:"training-stranded-scout",...scout,roomId:W.roomAt(world,scout.x,scout.y),name:"Trapped CCG Scout",found:false,following:false,rescued:false,x0:scout.x,y0:scout.y};
        host.trainingFixture={id:run.trainingChamber,roomId:id,spawn:{...spawn},target:{...target},route:current.path.map(p=>({...p})),scoutId:host.rescue.id,itemIds:[],collectedIds:[],complete:false};
        host.revision=(host.revision||0)+1;return spawn;
      }
      if(current.path.length>=minSteps+5)continue;
      for(const [dx,dy] of directions){const x=current.x+dx,y=current.y+dy,k=x+","+y;if(seen.has(k)||!safe(x,y))continue;seen.add(k);queue.push({x,y,path:[...current.path,{x,y}]})}
    }
  }
  return null;
}
function trainingRescueObjective(run,host,player){
  const f=host?.trainingFixture,r=host?.rescue;
  if(!run?.tutorialSandbox||f?.id!=="rescue-basics"||!player)return null;
  if(r?.id!==f.scoutId)return "SCOUT PRACTICE · Scout unavailable. Restart practice.";
  if(r.rescued&&!r.following&&SYS.inSanctuary(world,r.x,r.y))f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  if(r.r348WaitingAtDeath)return "SCOUT PRACTICE · Return to the death box and recover the scout";
  if(r.following){
    if(SYS.inSanctuary(world,player.x,player.y))return "SCOUT PRACTICE · Step further inside so the scout can follow";
    return "SCOUT PRACTICE · Escort the scout to the lit Sanctuary";
  }
  return "SCOUT PRACTICE · Approach the scout along the gold arrows";
}
// R362: reuse the generated Wardens, rather than creating competing boss actors.
function prepareTrainingWarden(world,host,run){
  if(!run?.tutorialSandbox||!["death-stalker","count-loadula"].includes(run.trainingChamber))return null;
  const count=run.trainingChamber==="count-loadula",death=(host.enemies||[]).find(e=>e.alive&&e.deathStalker&&e.voidStalker),target=count?host.stalker:death;
  if(!target||(!world.r413Training&&(!death||!host.stalker)))return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,[host.stalker]]){
    for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))busy.add(item.x+","+item.y);
  }
  for(const hazard of host.hazardRooms||[])for(const cell of hazard.cells||[])busy.add(cell.x+","+cell.y);
  const rooms=(world.rooms||[]).filter(r=>!r.optional&&!r.dangerous&&!r.dedicatedHazard&&!r.sanctuary&&!(world.sanctuaryRooms||[]).includes(r.id)&&r.id!==world.exitRoomId)
    .sort((a,b)=>Number(a.id!==world.startRoomId)-Number(b.id!==world.startRoomId)||a.depth-b.depth||a.id-b.id);
  for(const room of rooms){
    if((host.enemies||[]).some(e=>e!==target&&e.alive&&W.roomAt(world,e.x,e.y)===room.id))continue;
    const safe=(x,y)=>W.roomAt(world,x,y)===room.id&&W.playerWalkable(world.map,x,y,host)&&!busy.has(x+","+y);
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x+4<room.x+room.w;x++){
      const lane=Array.from({length:5},(_,i)=>({x:x+i,y}));if(!lane.every(p=>safe(p.x,p.y)))continue;
      const spawn=lane[0],q=lane[4];
      // Keep the second Warden outside charge range so B cannot select it.
      const other=count?death:host.stalker;
      if(other&&Math.abs(other.x-spawn.x)+Math.abs(other.y-spawn.y)<=Math.max(8,Number(C.stalker.banishPromptDistance)||8)+4)continue;
      Object.assign(target,q,{x0:q.x,y0:q.y,rx:q.x,ry:q.y,aiState:"idle",lastSeen:null,facing:{x:-1,y:0},v142WardBroken:false,v142WardState:"sealed",v142WardenDefeated:false,v142WardenRewarded:false,permanentlyBanished:false});
      if(count){target.awake=true;target.active=true;target.seen=true;target.near=true;target.spawnTimer=0;host.countLoadulaSpawn={...q,roomId:room.id}}
      else{host.deathStalkerSpawn={...q,roomId:room.id};if(host.stalker)host.stalker.spawnTimer=Number.POSITIVE_INFINITY}
      host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,wardenId:target.id,wardenType:count?"count":"death",itemIds:[],collectedIds:[],wardBroken:false,complete:false};
      host.revision=(host.revision||0)+1;return spawn;
    }
  }
  return null;
}
function seedTrainingWarden(player,run,host){
  if(!run?.tutorialSandbox||!["death-stalker","count-loadula"].includes(run.trainingChamber)||host?.trainingFixture?.id!==run.trainingChamber)return false;
  if(!PGR.inventoryAdd(player,{kind:"banishment",name:"Ward-Break Charge",short:"WARD BREAK",qty:1}))return false;
  player.weapon=player.weapon||baseWeapon();player.firearmUnlocked=true;
  player.health=player.maxHealth;player.mana=player.maxMana;return true;
}
function trainingWardenObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||!f||!player)return null;
  const target=f.wardenType==="count"?host.stalker:(host.enemies||[]).find(e=>e.id===f.wardenId);
  if(!target||target.id!==f.wardenId)return "WARDEN PRACTICE · Target unavailable. Restart practice.";
  if(target.v142WardBroken||target.v142WardenDefeated)f.wardBroken=true;
  if(f.wardBroken&&target.v142WardenDefeated&&target.v142WardState==="defeated"&&(f.wardenType==="count"?target.awake===false:target.alive===false))f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  return f.wardBroken?"WARDEN PRACTICE · Finish the fight with weapons":"WARDEN PRACTICE · Use Ward-Break Charge in range and sight";
}
// R363: reuse the Sanctuary merchant placement but expose only the Alchemist lesson.
function prepareTrainingAlchemy(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="alchemy-basics")return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights]){
    for(const item of list||[])if(item&&Number.isFinite(item.x)&&Number.isFinite(item.y))busy.add(item.x+","+item.y);
  }
  for(const hazard of host.hazardRooms||[])for(const cell of hazard.cells||[])busy.add(cell.x+","+cell.y);
  for(const id of world.sanctuaryRooms||[]){
    const room=world.rooms.find(r=>r.id===id);if(!room||room.dangerous||room.dedicatedHazard)continue;
    const safe=(x,y)=>W.roomAt(world,x,y)===id&&W.playerWalkable(world.map,x,y,host)&&!busy.has(x+","+y);
    for(let y=room.y+1;y<room.y+room.h;y++)for(let x=room.x+1;x+1<room.x+room.w;x++){
      if(!safe(x,y)||!safe(x+1,y))continue;
      const spawn={x,y},shop={id:"training-banishment-alchemist",x:x+1,y,roomId:id,active:true,shopType:"hidden",title:"TRAINING BANISHMENT ALCHEMIST",v142Alchemist:true,scorePurchases:0,sold:{}};
      host.shops=host.shops||[];host.shops.push(shop);
      host.trainingFixture={id:run.trainingChamber,roomId:id,spawn,shopId:shop.id,itemIds:[],collectedIds:[],distilled:false,complete:false};
      if(world.r413Training)host.trainingFixture.earnEssence=true;
      host.revision=(host.revision||0)+1;return spawn;
    }
  }
  return null;
}
function seedTrainingAlchemy(player,run,host){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||run.trainingChamber!=="alchemy-basics"||f?.id!=="alchemy-basics")return false;
  if(PGR.inventoryKindCount(player,"banishment")!==0)return false;
  const need=Math.max(1,Math.floor(Number(window.CCGLostSizzlerV142ProceduralOverhaul?.essenceCost?.(player))||Number(C.stalker.flaskArtefacts)||3));
  player.banishmentVessel=true;f.essenceCost=need;
  if(!f.earnEssence){player.banishmentEssence=need;return true}
  player.banishmentEssence=0;
  // The isolated lesson has no Warden. Reserve exactly one charge for the
  // same spent-shrine award owner used in a live campaign.
  run.v142EssenceFloorBudget={[String(run.floor)]:{budget:need,awarded:0,threats:1}};
  const sites=[[14,13],[19,13],[19,16],[14,16],[17,12],[17,17]];
  if(need>sites.length)return false;
  for(let i=0;i<need;i++){
    const [x,y]=sites[i];
    host.shrines.push({id:"training-essence-"+i,roomId:f.roomId,x,y,active:true});
  }
  return true;
}
function noteTrainingDistillation(run,host,shop,player,need){
  const f=host?.trainingFixture;
  if(!run?.tutorialSandbox||f?.id!=="alchemy-basics"||shop?.id!==f.shopId||player?.id!=="P1"||need!==f.essenceCost||PGR.inventoryKindCount(player,"banishment")!==1||Number(player.banishmentEssence)!==0)return false;
  f.distilled=true;return true;
}
function trainingAlchemyObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="alchemy-basics"||!player)return null;
  if(f.distilled)f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  if(f.earnEssence){
    const full=player.banishmentEssence>=f.essenceCost;
    const next=full?host.shops.find(s=>s.id===f.shopId):host.shrines.find(s=>s.active);
    const dx=next?next.x-player.x:0,dy=next?next.y-player.y:0;
    const steps=[dx?Math.abs(dx)+(dx>0?" east":" west"):"",dy?Math.abs(dy)+(dy>0?" south":" north"):""].filter(Boolean).join(", ");
    if(full)return "VESSEL FULL · Distil a charge at the Alchemist "+steps;
    return "BANISHMENT ESSENCE "+player.banishmentEssence+"/"+f.essenceCost+" · "+(next?"Step on shrine "+steps:"Filling the Vessel");
  }
  return "ALCHEMY PRACTICE · Vessel "+Math.max(0,Number(player.banishmentEssence)||0)+"/"+f.essenceCost+" · Distil one Ward-Break Charge";
}
function trainingPuzzleObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||!f||!player)return null;
  const memory=f.id==="memory-basics",z=memory?host.memoryPuzzle:host.sequenceTorchPuzzle;
  if(z?.id!==f.puzzleId)return "PUZZLE PRACTICE · Restart practice";
  const chest=(host.chests||[]).find(c=>c.id===f.chestId);
  if(z.solved&&(chest?.active||chest?.opened))f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  const total=z.sequence.length;
  if(memory){
    const count=z.inputIndex||0;
    if(z.phase==="show"){
      const index=z.flashTile;
      return index>=0?"MEMORY · Watch pad "+(index+1):"MEMORY · Watch the pads";
    }
    const progress="MEMORY · "+count+"/"+total+" · ";
    if(z.phase!=="input")return progress+(z.failures?"Retry at purple rune":"Find purple rune");
    const next=z.sequence[count];
    if(z.tiles.some(t=>t.index===next&&t.x===player.x&&t.y===player.y))return progress+"Step off and back on";
    return progress+(z.failures?"Go to pad "+(next+1):"Repeat the pattern");
  }
  const count=z.progress||0,next=z.sequence[count];
  const direction=({N:"North",E:"East",S:"South",W:"West"})[next];
  const here=z.torches.some(t=>t.dir===next&&t.x===player.x&&t.y===player.y);
  return "TORCHES · "+count+"/"+total+" · "+(here?"Re-enter ":"Walk to ")+direction;
}
function seedTrainingBridge(player,run,host){
  if(!run?.tutorialSandbox||run.trainingChamber!=="bridge-basics"||host?.trainingFixture?.id!=="bridge-basics")return false;
  if(!PGR.inventoryAdd(player,{kind:"potion",name:"Restoration Potion",short:"POTION",qty:1}))return false;
  player.firearmUnlocked=true;player.health=player.maxHealth;player.mana=player.maxMana;return true;
}
// The required stash is reserved only in the genuine authored bridge lesson.
function r497BridgePractice(runState,worldState,hostState){
  const f=hostState?.trainingFixture,b=hostState?.weightBridge;
  return r492TrainingHudMode(runState,worldState)&&runState.trainingChamber==="bridge-basics"&&f?.id==="bridge-basics"&&b?.id===f.bridgeId?f:null;
}
function r497BridgePotionReserved(runState,worldState,hostState,player,item){
  const f=r497BridgePractice(runState,worldState,hostState);
  return Boolean(f&&!f.complete&&player?.id==="P1"&&item?.kind==="potion"&&PGR.inventoryKindCount(player,"potion")<=1);
}
function r497BridgePracticeStatus(f,b,player){
  const recovered=Boolean(b.thiefDefeated&&Number(b.recoveredItemCount)>0&&!(b.stolenItems||[]).length&&PGR.inventoryKindCount(player,"potion")>0);
  const steps=[
    {label:"Drop your potion using Items / inventory",done:Boolean(b.crossed||PGR.inventoryCount(player)===0)},
    {label:"Cross empty-handed",done:Boolean(b.crossed)},
    {label:"Shoot the far-side rebuild switch",done:Boolean(b.rebuilt)},
    {label:"Find and defeat the Dungeon Thief",done:Boolean(b.thiefDefeated)},
    {label:"Recover the stolen potion",done:recovered}
  ];
  const completed=steps.filter(step=>step.done).length;
  return {completed,steps,next:steps.find(step=>!step.done)||null};
}
function trainingBridgeObjective(run,host,player){
  const f=host?.trainingFixture,b=host?.weightBridge;
  if(!run?.tutorialSandbox||f?.id!=="bridge-basics"||!player)return null;
  if(!b||b.id!==f.bridgeId)return "BRIDGE PRACTICE · Restart practice";
  const progress=r497BridgePracticeStatus(f,b,player);
  if(progress.completed===5)f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  return "BRIDGE PRACTICE · "+progress.completed+"/5 · "+progress.next.label;
}
function trainingHazardObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||!f||!player)return null;
  const arrows=f.id==="crossbow-basics",label=arrows?"CROSSBOW PRACTICE":"BOULDER PRACTICE";
  if(!f.complete&&Number(player.health)<Number(player.maxHealth))f.failed=true;
  if(f.failed)return label+" · Damage taken. Continue to retry.";
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  if(arrows){
    const hazard=(host.hazardRooms||[]).find(h=>h.id===f.hazardId);
    if(!hazard)return label+" · Restart practice";
    const i=f.crossedRows.length,lane=f.crossings[i];
    if(lane&&player.y===lane.y&&hazard.cells.some(c=>c.x===player.x&&c.y===player.y)&&
        !SYS.hazardCellState(hazard,player.x,player.y,Number(host.floorElapsed||run.elapsed||0)).active)f.crossedRows.push(i);
    if(f.crossedRows.length===f.crossings.length&&f.itemIds.every(id=>f.collectedIds.includes(id)))f.complete=true;
    if(f.complete)return "TRAINING COMPLETE · Returning to menu";
    const collected=f.itemIds.every(id=>f.collectedIds.includes(id)),progress=f.crossedRows.length+Number(collected),next=f.crossings.find((_,i)=>!f.crossedRows.includes(i));
    const state=next?SYS.hazardCellState(hazard,next.x,next.y,Number(host.floorElapsed||run.elapsed||0)):null;
    const guidance=!next?"Reach the torch":state.active||state.firing?"Cross: WAIT — bolts firing":state.warning?"Cross: WAIT — launcher warning":"Cross: CLEAR — next lane";
    return label+" · "+progress+"/"+(f.crossings.length+1)+" · "+guidance+(next?" SOUTH "+(i+1)+"/"+f.crossings.length:"");
  }
  const b=host.boulderTrap;if(!b||b.id!==f.boulderId)return label+" · Restart practice";
  if(b.triggered&&b.cleared&&!b.active)f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  return label+" · "+(b.triggered?"1/2 · Get clear of the rolling stone":"0/2 · Move to trigger the boulder");
}
// Protect only the authored Wind lesson's demonstration and replacement.
function r496WindPracticePending(runState,worldState,hostState,player){
  if(runState?.trainingChamber!=="wind-basics"||!r492TrainingHudMode(runState,worldState)||player?.id!=="P1")return null;
  const f=hostState?.trainingFixture,nest=hostState?.spiderNest;
  return f?.id==="wind-basics"&&!f.complete&&nest&&!nest.extinguishedPlayers?.includes(player.id)?f:null;
}
function r496WindPracticePickupBlock(runState,worldState,hostState,player,item){
  const f=r496WindPracticePending(runState,worldState,hostState,player);
  return f?.itemIds?.includes(item?.id)?{title:"WIND PRACTICE",text:"Cross the draught with your lit torch before collecting the replacement."}:null;
}
function trainingWindObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="wind-basics"||!player)return null;
  const extinguished=(host.spiderNest?.extinguishedPlayers||[]).includes(player.id),collected=f.itemIds.every(id=>f.collectedIds.includes(id));
  if(extinguished&&collected&&player.torchMs>0)f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  return extinguished?(collected?"WIND PRACTICE · 1/2 · Use TORCH / Q to relight":"WIND PRACTICE · 1/2 · Collect the fresh torch beyond the draught"):"WIND PRACTICE · 0/2 · Enter the wind with your torch lit";
}
// R370: native hazard close to the actual floor respawn.
// R372: a real Sanctuary and a short, passable approach from outside.
// R373: train the actual Threshold stairs, not the final Citadel Sigil gate.
// R374: rehearse the final Sigil transaction on a Floor 1 sandbox, not paid-depth content.
function prepareTrainingSigil(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="sigil-basics"||Number(run.floor)!==1||host.objective?.type!=="explore_guardian")return null;
  const room=world.rooms[host.sigilRoomId],gate=(host.doors||[]).find(d=>d.sigilGate&&d.roomId===room?.id),warden=host.sigilWarden,defenders=SYS.sigilDefendersAlive(host);
  if(!room||!gate||!warden?.alive||!defenders.includes(warden)||defenders.length<2||!host.guardian||room.dedicatedHazard)return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.chests,host.generators,host.blockingDecor,world.decor,world.wallLights,host.shops,host.shrines,host.switches])for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))busy.add(q.x+","+q.y);
  for(const h of host.hazardRooms||[])for(const q of h.cells||[])busy.add(q.x+","+q.y);
  const released={...host,doors:host.doors.map(d=>d.sigilGate?{...d,locked:false,open:true}:d)};
  const directions=[[1,0],[-1,0],[0,1],[0,-1]];
  for(const [dx,dy] of directions){
    const spawn={x:gate.x+dx,y:gate.y+dy};
    if(W.roomAt(world,spawn.x,spawn.y)!==room.id||!W.playerWalkable(world.map,spawn.x,spawn.y,released)||busy.has(spawn.x+","+spawn.y))continue;
    const queue=[{...spawn,d:0}],seen=new Set([spawn.x+","+spawn.y]);let distance=-1;
    for(let i=0;i<queue.length;i++){
      const q=queue[i];if(q.x===world.exit.x&&q.y===world.exit.y){distance=q.d;break}
      for(const [sx,sy] of directions){const x=q.x+sx,y=q.y+sy,k=x+","+y;if(seen.has(k)||!W.playerWalkable(world.map,x,y,released))continue;seen.add(k);queue.push({x,y,d:q.d+1})}
    }
    if(distance<1)continue;
    // Explicit scenario precondition; no score, XP or defeat is awarded for this.
    host.guardian.alive=false;host.guardian.hp=0;host.exitOpen=false;
    host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,wardenId:warden.id,gateId:gate.id,itemIds:[],collectedIds:[],sigilCollected:false,complete:false,exitDistance:distance};
    host.revision=(host.revision||0)+1;return spawn;
  }
  return null;
}
function trainingSigilObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="sigil-basics"||!player)return null;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  const remaining=SYS.sigilDefendersAlive(host).length;
  if(remaining)return "SIGIL PRACTICE · Defeat every defender · "+remaining+" remaining";
  if(!host.sigilResolved||!f.sigilCollected)return "SIGIL PRACTICE · Collect the released Exit Sigil";
  return host.exitOpen?"SIGIL PRACTICE · Reach the unlocked exit":"SIGIL PRACTICE · Wait for the gate to release";
}
function prepareTrainingExit(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="exit-basics"||Number(run.floor)!==1||host.objective?.type!=="explore_guardian")return null;
  const guardian=host.guardian,exit=world.exit,room=world.rooms.find(r=>r.id===world.exitRoomId);
  if(!guardian?.alive||!host.enemies.includes(guardian)||!room||room.sanctuary||room.dedicatedHazard)return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.switches,host.shrines,[host.stalker,host.rescue]])for(const q of list||[])if(q&&q!==guardian&&Number.isFinite(q.x)&&Number.isFinite(q.y))busy.add(q.x+","+q.y);
  for(const h of host.hazardRooms||[])for(const q of h.cells||[])busy.add(q.x+","+q.y);
  const safe=q=>W.roomAt(world,q.x,q.y)===room.id&&W.playerWalkable(world.map,q.x,q.y,host)&&!busy.has(q.x+","+q.y);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const lane=Array.from({length:5},(_,i)=>({x:exit.x+dx*i,y:exit.y+dy*i}));
    if(!lane.every(safe)||!lane.slice(1,4).some(q=>safe({x:q.x-dy,y:q.y+dx})&&safe({x:q.x+dy,y:q.y-dx})))continue;
    const spawn=lane[1],target=lane[4];Object.assign(guardian,target,{x0:target.x,y0:target.y,rx:target.x,ry:target.y,aiState:"idle",lastSeen:null,facing:{x:-dx,y:-dy}});
    host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,enemyId:guardian.id,itemIds:[],collectedIds:[],defeated:false,complete:false};
    host.revision=(host.revision||0)+1;return spawn;
  }
  return null;
}
function seedTrainingExitMap(world,host,run,player,exploration){
  if(!run?.tutorialSandbox||!["exit-basics","sigil-basics"].includes(host?.trainingFixture?.id)||!player)return false;
  const seen=new Set(exploration.get(player.id)||[]);
  for(const room of world.rooms.filter(r=>!r.optional&&(world.r413Training||r.id!==world.exitRoomId)))seen.add(Math.floor(room.x+room.w/2)+","+Math.floor(room.y+room.h/2));
  exploration.set(player.id,seen);return PGR.roomCompletion(seen,world)>=.7;
}
function completeTrainingExit(run,host,world,player){
  const f=host?.trainingFixture;
  if(!run?.tutorialSandbox||!["exit-basics","sigil-basics"].includes(f?.id)||player?.id!=="P1"||!host.objective?.complete||!host.exitOpen||player.x!==world.exit.x||player.y!==world.exit.y)return false;
  if(f.id==="exit-basics"&&(!f.defeated||host.guardian?.alive!==false))return false;
  if(f.id==="sigil-basics"&&(!f.sigilCollected||!host.exitSigilCollected||!host.sigilResolved||SYS.sigilDefendersAlive(host).length))return false;
  if(f.complete)return false;f.complete=true;return true;
}
function trainingExitObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="exit-basics"||!player)return null;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  if(!f.defeated||host.guardian?.alive!==false)return "EXIT PRACTICE · Map prepared; defeat the Guardian to unlock the stairs";
  return host.exitOpen?"EXIT PRACTICE · Step onto the unlocked stairs":"EXIT PRACTICE · Wait for the objective to update";
}
function prepareTrainingSanctuary(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="sanctuary-basics")return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,world.decor,world.wallLights,host.switches,host.shrines,[host.stalker,host.rescue]])for(const q of list||[])if(q&&Number.isFinite(q.x)&&Number.isFinite(q.y))busy.add(q.x+","+q.y);
  for(const h of host.hazardRooms||[])for(const q of h.cells||[])busy.add(q.x+","+q.y);
  const safe=(x,y)=>W.playerWalkable(world.map,x,y,host)&&!busy.has(x+","+y);
  for(const id of world.sanctuaryRooms||[]){
    const room=world.rooms.find(r=>r.id===id);
    if(!room||!room.sanctuary||room.dangerous||room.dedicatedHazard||!(world.wallLights||[]).some(l=>l.roomId===id&&l.permanent))continue;
    const queue=[],seen=new Set();
    for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++){
      if(!safe(x,y)||!SYS.inSanctuary(world,x,y))continue;
      queue.push({x,y,path:[{x,y}]});seen.add(x+","+y);
    }
    for(let i=0;i<queue.length;i++){
      const q=queue[i];
      if(q.path.length>=4&&!SYS.inSanctuary(world,q.x,q.y)){
        if((host.enemies||[]).some(e=>e.alive&&q.path.some(t=>Math.abs(e.x-t.x)+Math.abs(e.y-t.y)<3)))continue;
        const spawn={x:q.x,y:q.y};
        host.trainingFixture={id:run.trainingChamber,roomId:id,spawn,target:q.path[0],route:q.path,itemIds:[],collectedIds:[],entered:false,potionUsed:false,complete:false};
        host.revision=(host.revision||0)+1;return spawn;
      }
      if(q.path.length>=9)continue;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=q.x+dx,y=q.y+dy,k=x+","+y;if(seen.has(k)||!safe(x,y))continue;seen.add(k);queue.push({x,y,path:[...q.path,{x,y}]})}
    }
  }
  return null;
}
function seedTrainingSanctuary(player,run,host){
  if(!run?.tutorialSandbox||host?.trainingFixture?.id!=="sanctuary-basics"||!player)return false;
  if(!PGR.inventoryAdd(player,{kind:"potion",name:"Restoration Potion",short:"POTION",qty:1}))return false;
  player.health=Math.max(1,player.maxHealth-4);player.torchMs=0;return true;
}
function trainingSanctuaryObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="sanctuary-basics"||!player)return null;
  const w=host.worldRef,inside=Boolean(w&&W.roomAt(w,player.x,player.y)===f.roomId&&SYS.inSanctuary(w,player.x,player.y));
  if(inside)f.entered=true;
  if(f.entered&&(f.potionUsed||f.padHealed||(w?.r413Training===true&&f.padRested===true)))f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  if(!inside)return "SANCTUARY · 0/2 · Enter the lit refuge";
  const pad=SYS.sanctuaryPadAt(w,host,player.x,player.y);
  if(pad)return "SANCTUARY · 1/2 · Rest here "+Math.max(1,Math.ceil((3000-(player.sanctuaryHealMs||0))/1000))+"s";
  if(player.health>=player.maxHealth||!PGR.inventoryKindCount(player,"potion"))return "SANCTUARY · 1/2 · Rest on green pad";
  return "SANCTUARY · 1/2 · Use potion or green pad";
}
function seedTrainingGuardian(player,run,host){
  if(!run?.tutorialSandbox||!["guardian-basics","exit-basics","sigil-basics"].includes(host?.trainingFixture?.id)||!player)return false;
  if(!PGR.inventoryAdd(player,{kind:"potion",name:"Potion",short:"POT",qty:1}))return false;
  player.weapon=baseWeapon();player.firearmUnlocked=true;player.health=player.maxHealth;player.mana=player.maxMana;
  return true;
}
function trainingGuardianObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="guardian-basics"||!player)return null;
  const target=host.guardian;
  if(!target||target.id!==f.enemyId)return "GUARDIAN PRACTICE · Target unavailable. Return to menu to retry";
  if(f.defeated&&target.alive===false&&target.hp===0)f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  return "GUARDIAN PRACTICE · Defeat the Citadel Guardian · HP "+Math.max(0,Number(target.hp)||0)+"/"+target.maxHp;
}
function prepareTrainingRecovery(world,host,run){
  if(!run?.tutorialSandbox||run.trainingChamber!=="recovery-basics")return null;
  const room=world.rooms.find(r=>r.id===world.startRoomId),spawn={...world.start};
  if(!room||room.dangerous||room.dedicatedHazard||SYS.inSanctuary(world,spawn.x,spawn.y)||!W.playerWalkable(world.map,spawn.x,spawn.y,host))return null;
  const busy=new Set();
  for(const list of [host.enemies,host.items,host.doors,host.chests,host.generators,host.npcs,host.shops,host.blockingDecor,host.switches,host.shrines,world.decor,world.wallLights])for(const q of list||[])if(q)busy.add(q.x+","+q.y);
  for(const h of host.hazardRooms||[])for(const q of h.cells||[])busy.add(q.x+","+q.y);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
    const lane=[1,2,3].map(i=>({x:spawn.x+dx*i,y:spawn.y+dy*i}));
    if(!lane.every(q=>W.roomAt(world,q.x,q.y)===room.id&&W.playerWalkable(world.map,q.x,q.y,host)&&!busy.has(q.x+","+q.y)))continue;
    const target=lane[2],hazard={id:"training-recovery-embers",roomId:room.id,type:"embers",cells:[{...target,group:0}],groups:2,period:2550,warningMs:700,activeMs:760,phase:0,title:"TRAINING RECOVERY EMBERS"};
    host.hazardRooms.push(hazard);room.dedicatedHazard=true;room.hazardType="embers";room.dangerous=true;
    host.trainingFixture={id:run.trainingChamber,roomId:room.id,spawn,target,hazardId:hazard.id,itemIds:[],collectedIds:[],cacheId:null,confirmed:false,failed:false,complete:false};
    host.revision=(host.revision||0)+1;return spawn;
  }
  return null;
}
function seedTrainingRecovery(player,run,host){
  if(!run?.tutorialSandbox||host?.trainingFixture?.id!=="recovery-basics"||!player)return false;
  if(!PGR.inventoryAdd(player,{kind:"potion",name:"Potion",short:"POT",qty:1}))return false;
  player.health=1;player.armor=0;player.invuln=0;PGR.gainXP(player,run,600,"Recovery practice");return true;
}
function noteTrainingRecoveryDeath(run,host,player,cache,source){
  const f=host?.trainingFixture;
  if(!run?.tutorialSandbox||f?.id!=="recovery-basics"||player?.id!=="P1"||f.complete)return false;
  if(f.cacheId||!cache?.active||cache.x!==f.target.x||cache.y!==f.target.y||source!=="TRAINING RECOVERY EMBERS trap"){f.failed=true;return false}
  f.cacheId=cache.id;return true;
}
function noteTrainingRecoveryConfirmation(run,host,player){
  const f=host?.trainingFixture;
  if(!run?.tutorialSandbox||f?.id!=="recovery-basics"||player?.id!=="P1"||!f.cacheId||f.failed)return false;
  f.confirmed=true;return true;
}
// The single-use cache owner may remove the recovered box before the next
// HUD sync. Record only successful recovery of this exact authored cache.
function noteTrainingRecoveryClaim(run,host,player,cache,recovered){
  const f=host?.trainingFixture;
  if(!run?.tutorialSandbox||f?.id!=="recovery-basics"||f.failed||!f.confirmed||player?.id!=="P1"||cache?.id!==f.cacheId||cache.active!==false||Number(recovered?.recovered||0)<1||Number(recovered?.remaining||0)>0||PGR.inventoryKindCount(player,"potion")<1)return false;
  f.recoveryClaimed=true;return true;
}
// Retain the final potion for the authored death-cache recovery exercise.
function r498RecoveryPotionReserved(runState,worldState,hostState,player,item){
  const f=hostState?.trainingFixture;
  return Boolean(r492TrainingHudMode(runState,worldState)&&runState.trainingChamber==="recovery-basics"&&
    f?.id==="recovery-basics"&&!f.complete&&player?.id==="P1"&&item?.kind==="potion"&&
    (hostState.hazardRooms||[]).some(h=>h.id===f.hazardId&&h.roomId===f.roomId&&h.id==="training-recovery-embers")&&
    PGR.inventoryKindCount(player,"potion")<=1);
}
function trainingRecoveryObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="recovery-basics"||!player)return null;
  if(f.failed)return "RECOVERY PRACTICE · Retry from the menu";
  const cache=(host.deathCaches||[]).find(c=>c.id===f.cacheId);
  if(f.confirmed&&(f.recoveryClaimed||cache?.active===false)&&PGR.inventoryKindCount(player,"potion")>=1)f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  if(f.cacheId&&!cache)return "RECOVERY PRACTICE · Cache lost. Return to menu to retry";
  if(f.cacheId&&!f.confirmed)return "RECOVERY PRACTICE · Confirm your respawn";
  if(f.confirmed)return "RECOVERY PRACTICE · Return to your death box and recover your supplies";
  return "RECOVERY PRACTICE · Stand on the ember tile until you die";
}
function trainingSecretObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="secret-basics"||!player)return null;
  const door=(host.doors||[]).find(d=>d.id===f.doorId),chest=(host.chests||[]).find(c=>c.id===f.chestId);
  if(door?.hidden===false&&door.open&&!door.locked&&chest?.opened&&chest.active===false)f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  if(!door||!chest)return "TRAINING UNAVAILABLE · Return to menu to retry";
  if(door.hidden||door.locked)return "SECRET PRACTICE · Walk into the cracked wall";
  if(!door.open)return "SECRET PRACTICE · Wait for the hidden door to open";
  if(f.bronzeId)return player.bronzeKeys>0?"BRONZE KEY · Walk into the locked chest to spend one key":"BRONZE KEY · Pick up the key in the hidden passage";
  return "SECRET PRACTICE · Enter the passage and open the chest";
}
function trainingQuestObjective(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||f?.id!=="quest-basics"||!player)return null;
  const q=run.r349Contracts?.[String(run.floor)];
  if(q&&q.stat!=="shrines")return "QUEST PRACTICE · Quest record unavailable — restart this lesson";
  const shrine=r492PracticeShrine(host,q);
  if(q?.claimed&&(q.r492PracticeShrineId!=null?q.r492PracticeActivated===true:shrine?.active===false))f.complete=true;
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  const npc=host.r349Questgiver;
  if(!npc||npc.active===false||npc.id!==f.npcId)return "QUEST PRACTICE · Questgiver unavailable — restart this lesson";
  if(q&&r349ContractProgress(run,q,host)>=q.goal)return "QUEST PRACTICE · Return to Sister Rowan and choose Claim Reward";
  if(shrine?.active!==true)return "QUEST PRACTICE · Shrine unavailable — restart this lesson";
  if(!q)return "QUEST PRACTICE · Move towards Sister Rowan and choose Accept Quest";
  return "QUEST PRACTICE · Activate the shrine";
}
// R413: authored practice chambers. Keep the engine's coordinate grid but
// carve ONLY the lesson room; never run campaign generation/decorators here.
function r413TrainingLayout(seed,run){
  const id=run?.trainingChamber;
  if(!run?.tutorialSandbox||!["combat-basics","equipment-basics","merchant-basics","trap-basics","alchemy-basics","recovery-basics","guardian-basics","quest-basics","wind-basics","crossbow-basics","boulder-basics","memory-basics","torch-basics","secret-basics","sanctuary-basics","rescue-basics","bridge-basics","death-stalker","count-loadula","exit-basics","sigil-basics"].includes(id))return null;
  let rng=W.hashString(seed);const random=()=>((rng=(Math.imul(1664525,rng)+1013904223)>>>0)/4294967296);
  const sanctuary=["equipment-basics","merchant-basics","alchemy-basics"].includes(id);
  const room={id:0,x:10,y:10,w:12,h:id==="crossbow-basics"?10:8,theme:sanctuary?"IRON_KEEP":"MOSS_CRYPT",depth:0,variant:0,signature:0,sanctuary,trainingRoom:true};
  const map=Array.from({length:C.worldHeight},()=>Array(C.worldWidth).fill(1));
  for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++)map[y][x]=0;
  const w={map,rooms:[room],edges:[],graph:[[]],start:{x:12,y:12},exit:{x:1,y:1},startRoomId:0,exitRoomId:-1,random,tunnelY:-1,doorSpecs:[],optionalCells:new Set(),lockedRooms:new Set(),hauntedCorridor:null,topology:{},floor:1,decor:[],fireplaces:[],sanctuaryRooms:sanctuary?[0]:[],sanctuaryPads:[],wallLights:[{x:16,y:10,roomId:0,radius:14,permanent:true,kind:"wall"}],r413Training:true};
  const h={enemies:[],items:[],doors:[],chests:[],generators:[],npcs:[],shops:[],blockingDecor:[],hazardRooms:[],switches:[],shrines:[],traps:[],arenas:[],timedRooms:[],deathCaches:[],voidStalkers:[],defeatedDeathStalkers:[],sigilDefenderIds:[],enteredRoomIds:[],events:[],floorElapsed:0,alertLevel:0,nextEvent:30000,keysCollected:0,exitOpen:false,exitSigilCollected:false,revision:1,objective:{type:"training",progress:0,target:1,complete:false},guardian:null,stalker:null,rescue:null};
  const enemy=(id,kind,hp,x,y)=>({id,kind,hp,maxHp:hp,x,y,alive:true,aiState:"idle",facing:{x:-1,y:0},lastSeen:null,memoryMs:0,searchMs:0,moveCooldown:900,attackCooldown:850,chargeCooldown:1200,healCooldown:999999,flash:0,hpBarMs:0});
  // R452: small authored layouts for secret passages, escort/refuge lessons
  // and the weight bridge. Native gameplay helpers build the lesson fixtures.
  if(id==="sanctuary-basics"||id==="rescue-basics"){
    const refuge={id:1,x:25,y:10,w:8,h:8,theme:"IRON_KEEP",depth:1,variant:0,signature:0,sanctuary:true,trainingRoom:true};
    w.rooms.push(refuge);w.graph=[[1],[0]];w.sanctuaryRooms=[1];
    for(let y=refuge.y;y<=refuge.y+refuge.h;y++)for(let x=refuge.x;x<=refuge.x+refuge.w;x++)map[y][x]=0;
    const path=[{x:22,y:14},{x:23,y:14},{x:24,y:14},{x:25,y:14}];for(const q of path)map[q.y][q.x]=0;
    w.edges.push({a:0,b:1,path});w.wallLights.push({x:29,y:10,roomId:1,radius:14,permanent:true,kind:"wall"});
    SYS.prepareSanctuaryPads(w,h);
  }else if(id==="secret-basics"){
    const door={id:"training-secret-passage",x:23,y:14,roomId:0,locked:true,type:"secret",hidden:true,cracked:true,open:false,opening:false,openingStart:0,openAt:0,orientation:"vertical",side:"east",secretPassage:true};
    for(let x=23;x<=29;x++)map[14][x]=0;
    for(let y=13;y<=15;y++)for(let x=27;x<=29;x++)map[y][x]=0;
    h.doors.push(door);h.chests.push({id:door.id+"-chest",x:28,y:14,roomId:0,depth:5,locked:false,active:true,secretPassage:true});w.secretPassages=[door.id];
  }else if(id==="bridge-basics"){
    room.optional=true;map[14][9]=0;
    h.doors.push({id:"training-bridge-gate",x:9,y:14,roomId:0,type:"room",orientation:"vertical",side:"west",locked:false,hidden:false,open:true,opening:false});
  }
  // R453: these two Warden lessons install exactly their selected native
  // actor. No unrelated hunter, campaign encounter or training-only damage owner.
  if(id==="death-stalker"){
    const target={...enemy("death-stalker-floor-1","ghost",8,20,16),deathStalker:true,voidStalker:true,stalker:true,permanentlyBanished:false};
    h.enemies.push(target);h.voidStalkers=[target.id];h.deathStalkerId=target.id;h.deathStalkerSpawn={x:target.x,y:target.y,roomId:0};
  }else if(id==="count-loadula"){
    const hp=C.stalker.banishHpBase+2;
    h.stalker={id:"count-loadula",name:C.stalker.name,x:20,y:16,x0:20,y0:16,active:false,seen:false,awake:false,moveCooldown:C.stalker.moveMs,stunMs:0,vulnerableMs:0,hp,maxHp:hp,spawnTimer:C.stalker.spawnDelayMs,near:false};
  }else if(id==="exit-basics"){
    w.exit={x:20,y:14};w.exitRoomId=0;
    h.objective={type:"explore_guardian",progress:0,target:1,complete:false};
    h.guardian={...enemy("training-exit-guardian","guardian",6,17,16),guardian:true,weakness:"fire"};h.enemies.push(h.guardian);
    // The separate Sigil lesson covers obtaining this item; only the
    // prepared sandbox owns this starting flag, with no score or pickup.
    h.exitSigilCollected=true;
  }else if(id==="sigil-basics"){
    const exitRoom={id:1,x:25,y:10,w:8,h:8,theme:"IRON_KEEP",depth:1,variant:0,signature:0,trainingRoom:true};
    w.rooms.push(exitRoom);w.graph=[[1],[0]];w.exitRoomId=1;w.exit={x:29,y:14};
    for(let y=exitRoom.y;y<=exitRoom.y+exitRoom.h;y++)for(let x=exitRoom.x;x<=exitRoom.x+exitRoom.w;x++)map[y][x]=0;
    const path=[{x:22,y:14},{x:23,y:14},{x:24,y:14},{x:25,y:14}];for(const q of path)map[q.y][q.x]=0;
    w.edges.push({a:0,b:1,path});w.wallLights.push({x:29,y:10,roomId:1,radius:14,permanent:true,kind:"wall"});
    room.sigilRoom=true;room.sigilAnnex=true;room.dangerous=true;
    const gate={id:"training-sigil-gate",x:23,y:14,roomId:0,type:"room",orientation:"vertical",side:"east",locked:true,open:false,hidden:false,opening:false,openAt:0,sigilGate:true,sigilAnnex:true};
    h.doors.push(gate);h.sigilRoomId=0;h.sigilGateIds=[gate.id];h.sigilLockdown=false;h.sigilResolved=false;
    // Explicit tutorial setup: the main Guardian objective is prepared.
    h.objective={type:"explore_guardian",progress:0,target:1,complete:false};
    h.guardian={...enemy("training-completed-guardian","guardian",20,29,16),guardian:true,alive:false,hp:0};
    h.sigilWarden={...enemy("sigil-warden","guardian",18,16,14),exitWarden:true,sigilDefender:true,weakness:"physical",championName:"Sigil Warden"};
    const defender={...enemy("sigil-defender-0","guard",5,18,16),sigilDefender:true};
    h.enemies.push(h.sigilWarden,defender);h.sigilDefenderIds=h.enemies.map(e=>e.id);
    // This repeatable practice has its complete authored roster already.
    h.sigilNamedAmbushSpawned=true;
  }
  if(id==="combat-basics"){
    h.enemies.push(enemy("training-scout","scout",2,20,16));
    ["health","ammo","torch"].forEach((kind,i)=>h.items.push({id:"training-"+kind,kind,active:true,x:19+i,y:17}));
  }else if(id==="guardian-basics"){
    h.guardian={...enemy("training-guardian","guardian",8,20,16),guardian:true,weakness:"fire"};h.enemies.push(h.guardian);
  }
  return {world:w,host:h};
}
function r413InstallInstructor(w,h,run,spawn){
  if(!w?.r413Training||!spawn||!h?.trainingFixture)return false;
  const plan=trainingChamberPlan(run.trainingChamber);
  // Install a separate, peaceful briefing annex only after native fixtures
  // have reserved their actors, mechanisms and original practice entrance.
  const f=h.trainingFixture,forbidden=SYS.lootForbiddenCells(h),room=w.rooms.find(r=>r.id===W.roomAt(w,spawn.x,spawn.y));
  if(!room)return false;
  const occupied=[...(h.enemies||[]),...(h.items||[]),...(h.shops||[]),...(h.npcs||[]),...(h.blockingDecor||[]),...(h.chests||[]),...(h.generators||[]),...(h.shrines||[]),...(h.switches||[]),...(h.memoryPuzzle?.tiles||[]),...(h.sequenceTorchPuzzle?.torches||[]),h.memoryPuzzle?.activator,h.r349Questgiver,h.rescue,...(w.sanctuaryPads||[]),w.exit,h.stalker].filter(Boolean);
  const safe=(x,y)=>W.roomAt(w,x,y)===room.id&&W.playerWalkable(w.map,x,y,h)&&!forbidden.has(x+","+y)&&!occupied.some(o=>o.x===x&&o.y===y);
  const queue=[spawn],seen=new Set([spawn.x+","+spawn.y]);let entrance=null;
  while(queue.length){
    const q=queue.shift();
    if(q.x===room.x&&q.y>=11&&q.y<=17&&safe(q.x,q.y)&&(run.trainingChamber!=="bridge-basics"||q.y===14)){entrance=q;break}
    for(const [dx,dy] of [[-1,0],[0,-1],[0,1],[1,0]]){const x=q.x+dx,y=q.y+dy,k=x+","+y;if(!seen.has(k)&&safe(x,y)){seen.add(k);queue.push({x,y})}}
  }
  if(!entrance)return false;
  const id=w.rooms.length,briefing={id,x:2,y:11,w:5,h:6,theme:"IRON_KEEP",depth:0,variant:0,signature:0,trainingRoom:true,trainingBriefing:true};
  // All existing lessons use room zero as their practice start; never carve
  // across an unrelated room, locked secret or alternate lesson mechanism.
  if(room.x!==10)return false;
  w.rooms.push(briefing);w.graph.push([room.id]);w.graph[room.id].push(id);
  for(let y=11;y<=17;y++)for(let x=2;x<=7;x++)w.map[y][x]=0;
  const path=[];for(let x=7;x<=room.x;x++){w.map[entrance.y][x]=0;path.push({x,y:entrance.y})}
  w.edges.push({a:id,b:room.id,path});w.wallLights.push({x:4,y:11,roomId:id,radius:9,permanent:true,kind:"wall"});
  w.start={x:4,y:14};w.startRoomId=id;w.r491BriefingRoomId=id;f.r491Briefing=true;
  // The initial briefing already opens automatically. Keep the solid instructor
  // visible but off every cardinal starting lane, so an immediate movement
  // input cannot simply reopen the dialogue it has just dismissed.
  h.r413Instructor={id:"training-instructor",name:"Master Garrick",x:3,y:12,roomId:id,active:true,title:plan.title,copy:plan.copy,near:false};
  if(run.trainingChamber==="quest-basics"&&h.r349Questgiver)Object.assign(h.r349Questgiver,{x:6,y:15,roomId:id});
  return true;
}
// R504: plan an isolated physical successor threshold from the completed
// lesson's safe reachable component. This is the topology owner for the
// forthcoming connected-course handoff; it never opens an unfinished room.
function r504PlanCourseDoorway(w,h,runState,player){
  const f=h?.trainingFixture;
  if(!w?.r413Training||!runState?.tutorialSandbox||!f?.complete||
     f.id!==runState.trainingChamber||player?.id!=="P1")return null;
  const map=w.map,key=(x,y)=>x+","+y,dirs=[[1,0],[0,-1],[0,1],[-1,0]];
  const blocked=new Set();
  for(const hazard of h.hazardRooms||[])for(const q of hazard.cells||[])blocked.add(key(q.x,q.y));
  for(const q of [...(h.enemies||[]).filter(e=>e.alive),...(h.npcs||[]),
      ...(h.shops?.length?h.shops:[h.trader].filter(Boolean)).filter(n=>n?.active),
      ...(h.r414Residents||[h.r383Resident].filter(Boolean)).filter(n=>n?.active),
      h.r413Instructor,h.r349Questgiver,h.rescue,h.stalker?.awake?h.stalker:null].filter(Boolean))
    blocked.add(key(q.x,q.y));
  const safe=(x,y)=>!blocked.has(key(x,y))&&W.playerWalkable(map,x,y,h);
  if(map[player.y]?.[player.x]!==0)return null;
  const queue=[{x:player.x,y:player.y,route:[]}],seen=new Set([key(player.x,player.y)]),choices=[];
  const wall=(x,y)=>map[y]?.[x]===1;
  for(let i=0;i<queue.length;i++){
    const q=queue[i],{x,y}=q;
    if(safe(x,y))for(const [rank,[dx,dy]] of dirs.entries()){
      const cell=n=>({x:x+n*dx,y:y+n*dy}),a=cell(1),b=cell(2),c=cell(3);
      // Two new cells, both flanks and the beyond-threshold cell must
      // be solid wall. No connection to an unrelated passage is created.
      if([a,b,c].every(p=>wall(p.x,p.y))&&[a,b].every(p=>wall(p.x-dy,p.y+dx)&&wall(p.x+dy,p.y-dx)))
        choices.push({approach:{x,y},door:a,exit:b,route:q.route,direction:{x:dx,y:dy},rank});
    }
    for(const [dx,dy] of dirs){
      const nx=x+dx,ny=y+dy,k=key(nx,ny);
      if(seen.has(k)||!safe(nx,ny))continue;
      seen.add(k);queue.push({x:nx,y:ny,route:[...q.route,{x:nx,y:ny}]});
    }
  }
  choices.sort((a,b)=>a.rank-b.rank||a.route.length-b.route.length||a.approach.y-b.approach.y||a.approach.x-b.approach.x);
  return choices[0]||null;
}
function r504OpenCourseDoorway(w,h,runState,player,next){
  const f=h?.trainingFixture;
  if(!w?.r413Training||!runState?.tutorialSandbox||!f?.complete||f.id!==runState.trainingChamber||player?.id!=="P1"||!Number.isInteger(next)||next<1||next>=21)return null;
  if(h.r504CourseExit)return h.r504CourseExit.next===next?h.r504CourseExit:null;
  const plan=r504PlanCourseDoorway(w,h,runState,player);
  if(!plan)return null;
  const d=plan.direction;
  const door={id:"training-course-forward",...plan.door,roomId:W.roomAt(w,plan.approach.x,plan.approach.y),
    type:"room",orientation:d.x?"vertical":"horizontal",side:d.x>0?"east":d.x<0?"west":d.y>0?"south":"north",locked:false,hidden:false,open:true,opening:false,openAt:0};
  w.map[plan.door.y][plan.door.x]=0;w.map[plan.exit.y][plan.exit.x]=0;
  h.doors.push(door);h.revision=(h.revision||0)+1;
  h.r504CourseExit={...plan.exit,door:{...plan.door},approach:{...plan.approach},direction:{...d},next};
  return h.r504CourseExit;
}
// R504: align each streamed practice room's physical arrival with the
// preceding threshold. The authored room and mechanism coordinates stay
// canonical, and independent practice keeps its original briefing spawn.
function r504PlanCourseArrival(w,h,runState,direction){
  if(!w?.r413Training||!runState?.tutorialSandbox||h?.trainingFixture?.id!==runState.trainingChamber)return null;
  const dx=direction?.x,dy=direction?.y;
  if(!Number.isInteger(dx)||!Number.isInteger(dy)||Math.abs(dx)+Math.abs(dy)!==1)return null;
  const room=w.rooms.find(q=>q.id===w.r491BriefingRoomId&&q.trainingBriefing);
  if(!room)return null;
  const map=w.map,wall=(x,y)=>map[y]?.[x]===1;
  const occupied=[...(h.enemies||[]),...(h.items||[]),...(h.npcs||[]),...(h.doors||[]),...(h.shops||[]),...(h.blockingDecor||[]),...(h.chests||[]),...(h.generators||[]),...(h.shrines||[]),...(h.switches||[]),...(h.hazardRooms||[]).flatMap(q=>q.cells||[]),...(h.shops?.length?[]:[h.trader].filter(Boolean)),...(h.r414Residents||[h.r383Resident].filter(Boolean)).filter(n=>n?.active),h.r413Instructor,h.r349Questgiver,h.rescue,h.stalker].filter(Boolean);
  const safe=(x,y)=>map[y]?.[x]===0&&W.playerWalkable(map,x,y,h)&&!occupied.some(q=>q.x===x&&q.y===y)&&(!h.r413Instructor||Math.abs(x-h.r413Instructor.x)+Math.abs(y-h.r413Instructor.y)>1);
  const candidates=[];
  for(let y=room.y;y<=room.y+room.h;y++)for(let x=room.x;x<=room.x+room.w;x++){
    if(dx>0&&x!==room.x||dx<0&&x!==room.x+room.w||dy>0&&y!==room.y||dy<0&&y!==room.y+room.h)continue;
    if((dx&&(y===room.y||y===room.y+room.h))||(dy&&(x===room.x||x===room.x+room.w)))continue;
    if(!safe(x,y)||!safe(x+dx,y+dy))continue;
    const door={x:x-dx,y:y-dy},behind={x:x-2*dx,y:y-2*dy};
    if(!wall(door.x,door.y)||!wall(behind.x,behind.y)||!wall(door.x-dy,door.y+dx)||!wall(door.x+dy,door.y-dx))continue;
    if(occupied.some(q=>q.x===door.x&&q.y===door.y))continue;
    candidates.push({entry:{x,y},door,roomId:room.id,direction:{x:dx,y:dy},distance:Math.abs(x-w.start.x)+Math.abs(y-w.start.y)});
  }
  candidates.sort((a,b)=>a.distance-b.distance||a.entry.y-b.entry.y||a.entry.x-b.entry.x);
  return candidates[0]||null;
}
function r504InstallCourseArrival(w,h,runState,direction){
  if(w?.r504CourseArrival)return null;
  const plan=r504PlanCourseArrival(w,h,runState,direction);
  if(!plan)return null;
  const d=plan.direction;
  w.map[plan.door.y][plan.door.x]=0;
  h.doors.push({id:"training-course-arrival",...plan.door,roomId:plan.roomId,type:"room",orientation:d.x?"vertical":"horizontal",side:d.x>0?"west":d.x<0?"east":d.y>0?"north":"south",locked:false,hidden:false,open:true,opening:false,openAt:0});
  h.revision=(h.revision||0)+1;
  w.r504CourseArrival=plan;w.start={...plan.entry};w.startRoomId=plan.roomId;
  return plan;
}
function r504CourseDoorCrossed(w,h,runState,player,previous,course){
  const out=h?.r504CourseExit,f=h?.trainingFixture;
  if(!w?.r413Training||!runState?.tutorialSandbox||!f?.complete||f.id!==runState.trainingChamber||player?.id!=="P1"||!(player.health>0)||!out||!course||h.r504CourseHandoff||!Number.isInteger(course.index)||course.index<0||out.next!==course.index+1||out.next>=R491_TRAINING_ORDER.length||R491_TRAINING_ORDER[course.index]!==f.id)return false;
  if(previous?.x!==out.door.x||previous?.y!==out.door.y||player.x!==out.x||player.y!==out.y||player.x-previous.x!==out.direction.x||player.y-previous.y!==out.direction.y)return false;
  return Boolean(h.doors?.some(d=>d.id==="training-course-forward"&&d.x===previous.x&&d.y===previous.y&&d.open&&!d.locked)&&W.playerWalkable(w.map,player.x,player.y,h));
}
function r413InstructorInteraction(p){
  const npc=host?.r413Instructor;if(!run?.tutorialSandbox||!world?.r413Training||!npc?.active||!p)return false;
  const near=Math.abs(p.x-npc.x)+Math.abs(p.y-npc.y)<=1;
  if(near&&!npc.near){/* Speak by moving towards the instructor to reopen the briefing. */}
  npc.near=near;return near;
}
// R435: carry only unplaced rewards into the next floor-entry snapshot.
function r435CarryPendingLoot(runState,hostState){
  runState.r435EntryLoot=JSON.parse(JSON.stringify(hostState?.r434PendingLoot||[]));
}
function r435RestorePendingLoot(runState,hostState,spawn){
  if(!Array.isArray(runState?.r435EntryLoot))return;
  hostState.r434PendingLoot=JSON.parse(JSON.stringify(runState.r435EntryLoot)).map(row=>({...row,origin:{x:spawn.x,y:spawn.y}}));
}
function startWorld(seed,_modePlaceholder=false,preserve=false,checkpointRestore=false,courseArrival=null){
  const old1=preserve?p1:null;if(run)run.playerLevelHint=Math.max(1,old1?.level||p1?.level||1);
  const authored=!preserve&&!checkpointRestore?r413TrainingLayout(seed,run):null;
  if(authored){world=authored.world;host=authored.host;run.modifier=null;}else{world=W.generate(seed);world.floor=run?.floor||1;host=W.createHostState(world);SYS.decorate(world,host,run||PGR.makeRun());}
  window.__CCG_WORLD=world;
  try{window.CCGLostSizzlerV142R58AuthoritativeTrapCore?.reset?.()}catch(_){}
  if(!authored){
  /* Stage 6 normally owns the SYS.decorate wrapper, but later runtime owner
     adoption can replace that wrapper before a Solo run starts. Dedicated
     hazards and all three ordinary trap families are generated-floor invariants,
     so reconcile them independently at the final world-start boundary. */
  const stage6=window.CCGLostSizzlerV142Stage6ZoneGameplay||null,stage6Run=run||PGR.makeRun();
  const hasUsableHazard=()=>Boolean((host.hazardRooms||[]).some(hazard=>stage6?.usableDedicatedHazard?.(hazard)??(Array.isArray(hazard?.cells)&&hazard.cells.length>0)));
  try{
    const floor=Math.max(1,Number(stage6Run?.floor||1)),profile=stage6?.profileForFloor?.(floor),seed=String(stage6Run?.seed||"CCG");
    if(!hasUsableHazard()&&!(host.hazardRooms||[]).some(hazard=>hazard?.v142WardenCleansed===true)){
      stage6?.ensureDedicatedHazard?.(world,host,stage6Run,profile,seed);
    }
    if(profile)stage6?.reconcileTrapFamilies?.(host,seed,world,{...profile,floor});
  }catch(error){console.error("[Dungeon Carnage] final hazard/trap reconciliation failed",error)}
  try{
    const floor=Math.max(1,Number(stage6Run?.floor||1));
    if(!hasUsableHazard()&&!(host.hazardRooms||[]).some(hazard=>hazard?.v142WardenCleansed===true)){
      // Use the same safe placement owner as Stage6, even if its wrapper was replaced.
      SYS.r490EnsureSafeEmergencyGallery(world,host,floor,"startworld");
    }
  }catch(error){console.error("[Dungeon Carnage] final startWorld hazard invariant failed",error)}
  try{
    const representative=(host.hazardRooms||[]).find(hazard=>Array.isArray(hazard?.cells)&&hazard.cells.length>0);
    if(representative)representative.v142FinalHazardGuaranteed=true;
  }catch(error){console.error("[Dungeon Carnage] final dedicated-hazard seal failed",error)}
  // R67: ordinary procedurally generated FIRE/SPIKE/SHOCK floor traps are
  // retired. Dedicated hazard rooms are the only floor-hazard owner.
  host.traps=[];

  // Late floor decorators and compatible checkpoint loads may leave full-size
  // tables or crates visible without their blockingDecor collision record.
  // Repair only missing solid furniture records; do not revive destroyed props
  // or turn small floor and wall details into solid obstacles.
  if(typeof W.reconcileSolidFurniture==="function"){
    const missingBlockers=W.reconcileSolidFurniture(world,host);
    if(missingBlockers)host.revision=(host.revision||0)+1;
  }

  // R454: R8 props retain their original destruction/reward owner and art.
  // Do not replace them with a second native scenery record.
  host.v286NativeSceneryProps=new Set();
  if(W.placeWoodenObjectives?.(world,host))host.revision=(host.revision||0)+1;
  SYS.prepareSanctuaryPads(world,host);
  SYS.prepareSanctuaryResident(world,host,run);
  SYS.r490RepairDoorwayPickups(world,host);
  SYS.r492PrepareBellkeeper(world,host,run);
  SYS.r492PrepareDuelist(world,host,run);
  SYS.r500PrepareMiniboss(world,host,run);
  }
  const practiceSpawn=!preserve?(prepareTrainingCombat(world,host,run)||prepareTrainingEquipment(world,host,run)||prepareTrainingMerchant(world,host,run)||prepareTrainingTrap(world,host,run)||prepareTrainingRescue(world,host,run)||prepareTrainingWarden(world,host,run)||prepareTrainingAlchemy(world,host,run)||SYS.prepareTrainingPuzzle?.(world,host,run)||SYS.prepareTrainingBridge?.(world,host,run)||SYS.prepareTrainingHazard?.(world,host,run)||SYS.prepareTrainingWind?.(world,host,run)||SYS.prepareTrainingQuest?.(world,host,run)||SYS.prepareTrainingSecret?.(world,host,run)||prepareTrainingRecovery(world,host,run)||SYS.prepareTrainingGuardian?.(world,host,run)||prepareTrainingSanctuary(world,host,run)||prepareTrainingExit(world,host,run)||prepareTrainingSigil(world,host,run)):null;
  if(authored&&!r413InstallInstructor(world,host,run,practiceSpawn)){
    // An unavailable optional briefing annex must not discard a valid lesson.
    if(practiceSpawn&&host.trainingFixture&&W.playerWalkable(world.map,practiceSpawn.x,practiceSpawn.y,host)){
      world.start={...practiceSpawn};world.startRoomId=W.roomAt(world,practiceSpawn.x,practiceSpawn.y);
      host.trainingFixture.r491BriefingUnavailable=true;
    }else delete host.trainingFixture;
  }
  if(courseArrival&&(!authored||!r504InstallCourseArrival(world,host,run,courseArrival)))return false;
  const spawn=authored?world.start:(practiceSpawn||world.start);
  if(preserve||checkpointRestore)r435RestorePendingLoot(run,host,spawn);
  p1=old1?preservePlayer(old1,world.start.x,world.start.y):makePlayer("P1",playerName(),spawn.x,spawn.y);p2=null;
  if(courseArrival)p1.dir={...courseArrival};
  if(practiceSpawn){if(!["trap-basics","crossbow-basics","boulder-basics"].includes(run.trainingChamber))p1.health=Math.max(1,p1.maxHealth-2);p1.mana=Math.max(1,Math.floor(p1.maxMana/2));if(run.trainingChamber==="equipment-basics"&&!seedTrainingEquipment(p1,run,host))delete host.trainingFixture;if(run.trainingChamber==="merchant-basics"&&!seedTrainingMerchant(p1,run,host))delete host.trainingFixture;if(["death-stalker","count-loadula"].includes(run.trainingChamber)&&!seedTrainingWarden(p1,run,host))delete host.trainingFixture;if(run.trainingChamber==="alchemy-basics"&&!seedTrainingAlchemy(p1,run,host))delete host.trainingFixture;if(run.trainingChamber==="bridge-basics"&&!seedTrainingBridge(p1,run,host))delete host.trainingFixture;if(run.trainingChamber==="wind-basics")p1.torchMs=Math.max(1000,Number(C.player.torchMs)||56000);if(run.trainingChamber==="recovery-basics"){if(seedTrainingRecovery(p1,run,host))score=200;else delete host.trainingFixture;}if(["guardian-basics","exit-basics","sigil-basics"].includes(run.trainingChamber)&&!seedTrainingGuardian(p1,run,host))delete host.trainingFixture;if(run.trainingChamber==="sanctuary-basics"&&!seedTrainingSanctuary(p1,run,host))delete host.trainingFixture;}
  remote.clear();enemyVisuals.clear();bullets.length=enemyBullets.length=particles.length=rings.length=floaters.length=hazards.length=0;pendingItems.clear();cameras.clear();explored.clear();campStates.clear();roomVisits.clear();playerTrails.clear();questDone.clear();toastQueue.length=0;toastTimer=0;retainedToast=false;activeToastKey="";UI.toast?.classList.remove("show");stats.games=stats.elites=stats.doors=stats.weapons=stats.secrets=stats.generators=0;shake=damageFlash=0;move1=move2=fire1=fire2=fireBuffer1=fireBuffer2=0;specialCD=0;inventoryReminderMs=300000;
  host.worldRef=world;host.enteredRoomIds=[];if(["exit-basics","sigil-basics"].includes(host.trainingFixture?.id)&&!seedTrainingExitMap(world,host,run,p1,explored))delete host.trainingFixture;for(const p of localPlayers()){resetCamp(p);reveal(p);if(checkpointRestore){const rid=W.roomAt(world,p.x,p.y),set=new Set();if(rid>=0){set.add(rid);host.enteredRoomIds.push(rid)}roomVisits.set(p.id,set)}else markRoomVisit(p);rememberTrail(p);updateRoomMessage(p,true)}levelQueue.length=0;for(const p of localPlayers())rememberPendingLevelChoice(p);A.stageUnenteredEnemies?.(host,world);
  // R67 final playable-host invariant: no ordinary procedural floor traps
  // may be restored by late world staging or compatibility code.
  host.traps=[];

  if(authored){
    const fields=["enemies","items","doors","chests","generators","npcs","shops","blockingDecor","hazardRooms","switches","shrines","traps","arenas","timedRooms"];
    host.trainingEnemyIds=new Set(host.enemies.map(enemy=>enemy.id));
    host.r491AuthoredRoster=Object.fromEntries(fields.map(key=>[key,[...(host[key]||[])]]));
  }
  sync();
  try{const detail={floor:Number(run?.floor||1),preserve:Boolean(preserve),checkpointRestore:Boolean(checkpointRestore)};dispatchEvent(new CustomEvent("ccg:floor-start",{detail}));document.dispatchEvent(new CustomEvent("ccg:floor-start",{detail}))}catch(_){}
  if(authored)return;
  const fi=PGR.floorInfo(run);showToast(`FLOOR ${run.floor}: ${fi.name}`,`${PGR.objectiveLabel(run)}${run.modifier?` • MODIFIER: ${run.modifier.name}`:""}`,"cyan",6500);
}
function savedRunLabel(data){if(!data)return "Resume Saved Run";const when=new Date(data.savedAt||Date.now()),time=Number.isFinite(when.getTime())?when.toLocaleString():"saved checkpoint";return `Resume Floor ${data.floor||data.run?.floor||1} — ${time}`}
function updateSavedRunButton(){const b=$("continue-save-btn"),raw=PGR.loadCheckpoint(),data=Number(raw?.floor||raw?.run?.floor||1)>1?raw:null;if(!b)return;b.classList.toggle("hidden",!data);if(data)b.textContent=savedRunLabel(data)}
function captureFloorEntryCheckpoint(){if(!run||run.tutorialSandbox||run.floor<=1){floorEntryCheckpoint=null;return null}floorEntryCheckpoint=PGR.makeCheckpoint(run,p1,null,score,playMode);return floorEntryCheckpoint}
function saveFloorCheckpoint(returnToMenu=false){if(run?.tutorialSandbox)return false;const data=floorEntryCheckpoint||captureFloorEntryCheckpoint();if(!data)return false;const ok=PGR.saveCheckpointData(data);updateSavedRunButton();if(ok)showToast("FLOOR CHECKPOINT SAVED",`Floor ${data.floor} entry saved. Loading it later restarts this floor from its entrance state.`,"green",7500);if(returnToMenu)setTimeout(()=>quitToMenu(),180);return ok}
function offerFloorSave(restPrompt=false){if(!run||!UI.savePanel||run.floor<=1)return false;savePromptReason=restPrompt?"rest":"entry";UI.saveTitle.textContent=restPrompt?"FIVE DEATHS — SAVE FOR ANOTHER DAY?":`FLOOR ${run.floor} CHECKPOINT`;UI.saveCopy.textContent=restPrompt?"That was five deaths on this floor. Save the floor-entry checkpoint and return when you are feeling braver, or keep going now.":"Save this floor-entry checkpoint so you can leave the game and resume from the start of this floor later.";UI.saveNow.classList.toggle("hidden",restPrompt);UI.saveContinue.textContent=restPrompt?"Continue the Run":"Continue Without Saving";UI.saveReturn.classList.toggle("hidden",!restPrompt);UI.saveNote.textContent="Checkpoint saves deliberately return you to the floor entrance; they are not mid-battle quick saves.";mode="saveprompt";input.clear();UI.savePanel.classList.remove("hidden");return true}
function closeSavePrompt(){UI.savePanel?.classList.add("hidden");if(mode==="saveprompt")mode="playing";savePromptReason=""}
async function resumeSavedRun(){const saved=PGR.loadCheckpoint();if(!saved||Number(saved.floor||saved.run?.floor||1)<=1){updateSavedRunButton();return false}const audio=S.start(),fs=requestPlayFullscreen(),[,fullscreen]=await Promise.all([audio,fs]);if(!fullscreen)return false;run=saved.run;score=Math.max(0,Number(saved.score)||0);p1=saved.player;p2=null;playMode="solo";mode="playing";startWorld(PGR.floorSeed(run),false,true,true);floorEntryCheckpoint=saved;UI.menu.classList.add("hidden");setRunPresentation(true);S.startMusic();try{window.dispatchEvent(new CustomEvent("ccg:run-started",{detail:{run,playMode,restored:true}}))}catch(_){}showToast("CHECKPOINT RESTORED",`Floor ${run.floor}: ${PGR.floorInfo(run).name}. You are back at the floor entrance with the saved loadout.`,"green",9000);sync();return true}
function refreshCollection(){if(UI.collection)UI.collection.textContent=`Unique C64 titles permanently saved on this device: ${PGR.persistentCollection().length}. Duplicates count once; clearing browser data resets this list.`;updateSavedRunButton()}
function beginRun({seed=null,trainingChamber=null,courseArrival=null}={}){
  const practice=trainingChamberPlan(trainingChamber);if(trainingChamber&&!practice)return false;
  const diff=UI.difficulty?.value||"ARCADE";
  run=PGR.makeRun({difficulty:diff,seed:practice?.seed||seed});if(practice||window.CCGLostSizzlerOnboardingV120?.state?.tutorialRequested)run.tutorialSandbox=true;if(practice)run.trainingChamber=practice.id;run.modifier=PGR.chooseFloorModifier(run);score=0;won=false;playMode="solo";if(startWorld(PGR.floorSeed(run),false,false,false,courseArrival)===false)return false;mode="playing";UI.menu.classList.add("hidden");setRunPresentation(true);if(!courseArrival){S.sfx("join");S.startMusic()}floorEntryCheckpoint=null;
  try{window.dispatchEvent(new CustomEvent("ccg:run-started",{detail:{run,playMode,restored:false}}))}catch(_){}
  if(practice&&host.r491AuthoredRoster){
    for(const [key,rows] of Object.entries(host.r491AuthoredRoster))host[key]=rows;
    delete host.r491AuthoredRoster;host.revision++;
    // No ambient supply additions, procedural chests or enemy encounters belong
    // in a practice fixture. Only the explicitly authored mechanism is retained.
    A.stageUnenteredEnemies?.(host,world);sync();
  }
  if(practice?.id==="sigil-basics"&&host.trainingFixture){SYS.updateObjective(host,run,Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100));if(!world.r413Training)triggerSigilRoom(p1);sync()}
  if(practice){if(host.trainingFixture&&host.r413Instructor&&typeof r491InstructorDialogue==="function"){if(!courseArrival||practice.id==="equipment-basics")r491InstructorDialogue(host.r413Instructor);else showToast(practice.title,practice.copy,"cyan",10000)}else showToast(practice.title,"Practice layout unavailable. Return to the menu to retry.","cyan",10000)}else say(`<strong>RUN STARTED.</strong> ${run.difficulty} difficulty. Floor one is comparatively polite.`,"cyan");return true
}
async function startSolo(){const audio=S.start(),fs=requestPlayFullscreen(),[,fullscreen]=await Promise.all([audio,fs]);if(!fullscreen)return false;return beginRun()}
let trainingLaunchPending=false;
async function startTrainingChamber(chamber){
  if(trainingLaunchPending||mode!=="menu"||!trainingChamberPlan(chamber)||window.CCGLostSizzlerV142Bootstrap?.ready!==true)return false;
  const onboarding=window.CCGLostSizzlerOnboardingV120?.state;
  if(!onboarding||onboarding.active||onboarding.tutorialRequested)return false;
  trainingLaunchPending=true;
  const previous={forceTutorial:onboarding.forceTutorial,choiceAccepted:onboarding.choiceAccepted};
  onboarding.forceTutorial=false;onboarding.choiceAccepted=true;
  try{
    const audio=S.start(),fs=requestPlayFullscreen(),[,fullscreen]=await Promise.all([audio,fs]);
    if(!fullscreen||mode!=="menu")return false;
    return beginRun({trainingChamber:chamber});
  }finally{
    onboarding.forceTutorial=previous.forceTutorial;onboarding.choiceAccepted=previous.choiceAccepted;
    trainingLaunchPending=false;
  }
}
const R491_TRAINING_ORDER=Object.freeze(["combat-basics","equipment-basics","merchant-basics","trap-basics","crossbow-basics","boulder-basics","wind-basics","memory-basics","torch-basics","bridge-basics","quest-basics","secret-basics","sanctuary-basics","rescue-basics","recovery-basics","alchemy-basics","death-stalker","count-loadula","guardian-basics","exit-basics","sigil-basics"]);
let r491Course=null;
// Session-only retry checkpoint; never read or write the campaign save.
let r491CourseRetryIndex=null;
async function r491StartCourse(){
  if(mode!=="menu"||r491Course||trainingLaunchPending)return false;
  const index=Number.isInteger(r491CourseRetryIndex)&&r491CourseRetryIndex>=0&&r491CourseRetryIndex<R491_TRAINING_ORDER.length?r491CourseRetryIndex:0;
  const course={index};r491Course=course;
  try{
    const started=await startTrainingChamber(R491_TRAINING_ORDER[index]);
    if(r491Course===course){
      if(started)r491CourseRetryIndex=null;
      else{r491Course=null;r491CourseRetryIndex=index}
    }
    return started;
  }catch(error){if(r491Course===course){r491Course=null;r491CourseRetryIndex=index}throw error}
}
function r491CourseOwnsRun(){
  return Boolean(r491Course&&run?.tutorialSandbox&&R491_TRAINING_ORDER[r491Course.index]===run.trainingChamber);
}
// Explicitly skipping is not completing the course. Preserve an earlier
// completion record and never mutate campaign progress or its checkpoint.
async function r491SkipCourse(){
  if(!r491CourseOwnsRun()||!["questdialogue","paused"].includes(mode))return false;
  await quitToMenu();
  if(mode!=="menu"||run||r491Course)return false;
  r491CourseRetryIndex=null;
  try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true")}catch(_){}
  if(UI.note)UI.note.textContent="Tutorial skipped. Start a game or return to training whenever you wish.";
  return true;
}
// A committed cardinal movement queues a one-way threshold handoff.
// Consume it at the next simulation frame, never mid-dash or mid-event.
function r504QueueCourseHandoff(p,previous){
  if(mode!=="playing"||p!==p1||!r491CourseOwnsRun()||!r504CourseDoorCrossed(world,host,run,p,previous,r491Course))return false;
  const out=host.r504CourseExit;
  host.r504CourseHandoff={next:out.next,direction:{...out.direction}};
  return true;
}
function r504CommitCourseHandoff(){
  const pending=host?.r504CourseHandoff,course=r491Course;
  if(mode!=="playing"||!pending||!r491CourseOwnsRun()||pending.next!==course.index+1||R491_TRAINING_ORDER[pending.next]===undefined)return false;
  const next=pending.next,onboarding=window.CCGLostSizzlerOnboardingV120?.state;
  delete host.r504CourseHandoff;
  const failed=()=>{
    r491CourseRetryIndex=next;
    void Promise.resolve(quitToMenu()).then(()=>{if(mode==="menu"){r491Course=null;r491CourseRetryIndex=next;if(UI.note)UI.note.textContent="Training paused at lesson "+(next+1)+" of "+R491_TRAINING_ORDER.length+". Select Tutorial to resume here."}});
  };
  if(!onboarding){failed();return true}
  const old=onboarding.choiceAccepted;onboarding.choiceAccepted=true;
  course.index=next;
  try{
    if(!beginRun({trainingChamber:R491_TRAINING_ORDER[next],courseArrival:pending.direction})){failed();return true}
    r491CourseRetryIndex=null;return true;
  }catch(error){console.error("[Dungeon Carnage] connected training arrival failed",error);failed();return true}
  finally{onboarding.choiceAccepted=old}
}
function r504CourseExitText(out,player,index){
  const dx=out.x-player.x,dy=out.y-player.y;
  const steps=[dx?Math.abs(dx)+(dx>0?" east":" west"):"",dy?Math.abs(dy)+(dy>0?" south":" north"):""].filter(Boolean).join(", ");
  return "LESSON "+(index+1)+"/"+R491_TRAINING_ORDER.length+" COMPLETE · Walk through the new doorway"+(steps?" ("+steps+")":"");
}
function r491ScheduleTrainingCompletion(owner,fixtureHost){
  if(mode!=="playing"||owner!==run||fixtureHost!==host||!fixtureHost.trainingFixture?.complete||fixtureHost.r491CompletionPending)return;
  const chapter=owner.trainingChamber,course=r491Course,courseMatch=course&&R491_TRAINING_ORDER[course.index]===chapter;
  if(courseMatch&&course.index+1<R491_TRAINING_ORDER.length){
    const out=r504OpenCourseDoorway(world,fixtureHost,owner,p1,course.index+1);
    if(out){fixtureHost.r491CompletionPending=true;S.sfx("win");showToast("LESSON COMPLETE","Walk through the new doorway to "+trainingChamberPlan(R491_TRAINING_ORDER[out.next]).title+".","green",7500)}
    return;
  }
  fixtureHost.r491CompletionPending=true;
  mode="trainingcomplete";input.clear();S.sfx("win");
  const panel=document.createElement("div");panel.id="r491-training-complete";panel.className="overlay";
  panel.setAttribute("role","status");panel.setAttribute("aria-live","polite");
  const card=document.createElement("div");card.className="panel";card.style.cssText="max-width:540px;text-align:center;padding:24px;background:#182320;border:2px solid #b8d69a;color:#f2ffe8";
  const title=document.createElement("h2");title.textContent=courseMatch?"Lesson "+(course.index+1)+" of "+R491_TRAINING_ORDER.length+" complete":"Lesson complete";const copy=document.createElement("p");
  copy.textContent=trainingChamberPlan(chapter).title+". "+(courseMatch?"Course completed. Returning to the main menu.":"Returning to the main menu.");
  copy.style.cssText="font:400 18px/1.5 system-ui,sans-serif";card.append(title,copy);panel.append(card);(UI.shop?.parentElement||document.body).append(panel);
  setTimeout(async()=>{
    panel.remove();if(run!==owner||host!==fixtureHost||mode!=="trainingcomplete")return;
    const next=courseMatch&&r491Course===course?course.index+1:-1;
    await quitToMenu();
    if(mode!=="menu"||run)return;

    r491Course=null;
    if(next===R491_TRAINING_ORDER.length){
      r491CourseRetryIndex=null;
      try{localStorage.setItem("ccg-lost-sizzler-tutorial-seen-v1","true");localStorage.setItem("ccg-lost-sizzler-tutorial-complete-v1","true")}catch(_){}
      try{window.CCGLostSizzlerAchievementsV129?.award("LS_TUTORIAL_GRADUATE")}catch(error){console.warn("[Dungeon Carnage] Graduation notification unavailable",error)}
      const banner=document.createElement("div");banner.id="ccg-tutorial-complete-banner";banner.setAttribute("role","status");
      const heading=document.createElement("b");heading.textContent="TUTORIAL COMPLETE";const detail=document.createElement("span");detail.textContent="All 21 practical lessons completed. You are ready for the dungeon.";
      banner.append(heading,detail);document.getElementById(banner.id)?.remove();UI.note?.parentElement?.append(banner);
    }
    if(UI.note)UI.note.textContent=next===R491_TRAINING_ORDER.length?"Tutorial complete — all 21 lessons passed.":trainingChamberPlan(chapter).title+" completed. Select another lesson or start a game.";
  },1800);
}
function inventoryText(p){const slots=Array.from({length:PGR.inventoryCapacity(p)},(_,i)=>PGR.inventoryLabel(p.inventory?.[i]));return slots.map((x,i)=>`${i+1}:${x}`).join(" • ")}
function formatRunTime(ms){const total=Math.max(0,Math.floor((ms||0)/1000)),m=Math.floor(total/60),sec=total%60;return `${String(m).padStart(2,"0")}:${String(sec).padStart(2,"0")}`}
let quickSlotsRenderSignature="",itemShortcutsRenderSignature="";
function inventoryUiSignature(player){
  const capacity=PGR.inventoryCapacity(player),items=Array.from({length:capacity},(_,i)=>{const it=player.inventory?.[i];if(!it)return `${i}:empty`;return [i,it.kind||"",it.short||"",Math.max(1,Number(it.qty)||1),PGR.inventoryLabel(it),inventoryVisualKind(it)].join(":")});
  return `${capacity}|${items.join("|")}`;
}
function renderInventoryHudIfChanged(player,useKeys){
  if(!player)return;
  const inventorySignature=inventoryUiSignature(player);
  if(UI.quickSlots&&quickSlotsRenderSignature!==inventorySignature){
    quickSlotsRenderSignature=inventorySignature;
    UI.quickSlots.innerHTML=Array.from({length:PGR.inventoryCapacity(player)},(_,i)=>{const it=player.inventory?.[i],qty=it?Math.max(1,Number(it.qty)||1):0,code=it?({potion:"POT",torch:"TOR",teleport:"WARP",mapReveal:"MAP",banishment:"BAN",artefact:"ART"}[it.kind]||(it.short||it.kind||"ITEM").slice(0,4).toUpperCase()):"",key=it?useKeys[it.kind]:"";return `<span class="quick-slot ${it?"filled":"empty"}" title="${esc(it?PGR.inventoryLabel(it):`Empty slot ${i+1}`)}"><b>${i+1}</b>${key?`<kbd class="quick-slot-key">${key}</kbd>`:""}${it?itemIconSVG(inventoryVisualKind(it),PGR.inventoryLabel(it),it):`<i></i>`}${it?`<em class="stack-name">${esc(code)}</em>`:""}${qty>1?`<strong class="stack-count">×${qty}</strong>`:""}</span>`}).join("");
  }
  if(UI.itemShortcuts){
    const usable=(player.inventory||[]).filter(it=>useKeys[it.kind]),shortcutSignature=usable.map((it,i)=>[i,it.kind||"",Math.max(1,Number(it.qty)||1),PGR.inventoryLabel(it),inventoryVisualKind(it)].join(":")).join("|");
    if(itemShortcutsRenderSignature!==shortcutSignature){
      itemShortcutsRenderSignature=shortcutSignature;
      UI.itemShortcuts.innerHTML=usable.map(it=>`<span class="item-command item-command-${esc(it.kind)}">${itemIconSVG(inventoryVisualKind(it),PGR.inventoryLabel(it),it)}<kbd>${useKeys[it.kind]}</kbd><b>${esc(PGR.inventoryLabel(it))}</b><em>×${Math.max(1,Number(it.qty)||1)}</em></span>`).join("")||`<p>Collect usable items to reveal their coloured action buttons here.</p>`;
    }
  }
}
// R357: observe real player actions; no rewards or campaign progress are granted.
function noteTrainingPickup(run,host,item,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||!f||!player||player.id!=="P1")return false;
  if(f.id==="sigil-basics"&&item?.kind==="exitSigil"&&host.sigilResolved&&host.exitSigilCollected&&!SYS.sigilDefendersAlive(host).length&&(host.items||[]).some(q=>q.id===item.id&&q.active===false)){f.sigilCollected=true;return true}
  if(!f.itemIds.includes(item?.id))return false;
  f.collectedIds=f.collectedIds||[];if(f.collectedIds.includes(item.id))return false;
  f.collectedIds.push(item.id);return true;
}
function noteTrainingDefeat(run,host,enemy,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||!f||!player||player.id!=="P1"||enemy?.id!==f.enemyId||enemy.alive!==false)return false;
  f.defeated=true;return true;
}
// The current state and real gear transactions determine the next required action.
function r493EquipmentPracticeStatus(f){
  const done=f?.gearStage===1;
  const step={id:"rare-body",label:"Equip Jacket",done,action:"equip"};
  return {steps:[step],completed:done?1:0,next:done?null:step};
}
function r493EquipmentPracticeActive(runState,hostState,worldState){
  return r492TrainingHudMode(runState,worldState)&&runState.trainingChamber==="equipment-basics"&&hostState?.trainingFixture?.id==="equipment-basics";
}
function r493TrainingDropProtected(runState,hostState,worldState,player,item){
  return r493EquipmentPracticeActive(runState,hostState,worldState)&&player?.id==="P1"&&
    item?.trainingGearId==="rare-body";
}
function noteTrainingGear(run,host,player,action,item){
  const f=host?.trainingFixture;
  if(!run?.tutorialSandbox||run.trainingChamber!=="equipment-basics"||f?.id!=="equipment-basics"||
    player?.id!=="P1"||action!=="equip"||item?.trainingGearId!=="rare-body"||
    player.wearables?.body!==item||f.gearStage!==0)return false;
  // Only the successful inventory transaction can credit this lesson.
  f.gearStage=1;
  f.complete=true;
  return true;
}
function noteTrainingPotion(run,host,player){
  const f=host?.trainingFixture;if(!run?.tutorialSandbox||!f||player?.id!=="P1")return false;
  if(f.id==="sanctuary-basics"){
    const w=host.worldRef;if(!w||W.roomAt(w,player.x,player.y)!==f.roomId||!SYS.inSanctuary(w,player.x,player.y))return false;
    f.entered=true;f.potionUsed=true;return true;
  }
  if(f.id!=="equipment-basics")return false;
  f.potionUsed=true;return true;
}
// The authored supply desk owns the lesson, never a procedural merchant
// carrying residual tutorial metadata.
function r494MerchantPractice(runState,hostState,shop=null){
  const f=hostState?.trainingFixture;
  return r492TrainingHudMode(runState,hostState?.worldRef)&&runState.trainingChamber==="merchant-basics"&&f?.id==="merchant-basics"&&(!shop||shop.id===f.shopId)?f:null;
}
function r494MerchantPracticeProgress(f){
  const completed=Math.min(3,Math.max(0,Math.floor(Number(f?.merchantStage)||0)));
  const steps=[{tab:"sell",kind:"potion",label:"Sell one Restoration Potion"},{tab:"buy",kind:"potion",label:"Buy one Restoration Potion"},{tab:"upgrade",kind:"magicSack",label:"Buy a Magic Sack"}];
  return {completed,steps,next:steps[completed]||null};
}
function r494MerchantPotionReserved(runState,hostState,player,item){
  const f=r494MerchantPractice(runState,hostState);
  return f?.merchantStage===0&&player?.id==="P1"&&item?.kind==="potion"&&PGR.inventoryKindCount(player,"potion")<=1;
}
function noteTrainingMerchant(run,host,shop,action,kind,quantity=1){
  const f=host?.trainingFixture;
  if(!run?.tutorialSandbox||f?.id!=="merchant-basics"||shop?.id!==f.shopId)return false;
  if(f.merchantStage===0&&action==="sell"&&kind==="potion"&&quantity===1)f.merchantStage=1;
  else if(f.merchantStage===1&&action==="buy"&&kind==="potion")f.merchantStage=2;
  else if(f.merchantStage===2&&action==="buy"&&kind==="magicSack")f.merchantStage=3;
  else return false;
  return true;
}
function trainingObjective(run,host,player){
  if(!run?.tutorialSandbox||!run.trainingChamber)return null;
  const f=host?.trainingFixture;if(!f)return "TRAINING UNAVAILABLE · Return to menu to retry";
  if(f.id==="sigil-basics")return trainingSigilObjective(run,host,player);
  if(f.id==="exit-basics")return trainingExitObjective(run,host,player);
  if(f.id==="sanctuary-basics")return trainingSanctuaryObjective(run,host,player);
  if(f.id==="guardian-basics")return trainingGuardianObjective(run,host,player);
  if(f.id==="recovery-basics")return trainingRecoveryObjective(run,host,player);
  if(f.id==="secret-basics")return trainingSecretObjective(run,host,player);
  if(f.id==="quest-basics")return trainingQuestObjective(run,host,player);
  if(f.id==="wind-basics")return trainingWindObjective(run,host,player);
  if(f.id==="crossbow-basics"||f.id==="boulder-basics")return trainingHazardObjective(run,host,player);
  if(f.id==="bridge-basics")return trainingBridgeObjective(run,host,player);
  if(f.id==="memory-basics"||f.id==="torch-basics")return trainingPuzzleObjective(run,host,player);
  if(f.id==="alchemy-basics")return trainingAlchemyObjective(run,host,player);
  if(f.id==="death-stalker"||f.id==="count-loadula")return trainingWardenObjective(run,host,player);
  if(f.id==="rescue-basics")return trainingRescueObjective(run,host,player);
  if(f.id==="trap-basics")return trainingTrapObjective(run,host,player);
  if(f.id==="merchant-basics"){
    const progress=r494MerchantPracticeProgress(f);
    if(progress.completed===3)f.complete=true;
    if(f.complete)return "TRAINING COMPLETE · Merchant 3/3 · Return to game";
    return "MERCHANT PRACTICE · "+progress.completed+"/3 · "+progress.next.label;
  }
  if(f.id==="equipment-basics"){
    const progress=r493EquipmentPracticeStatus(f);
    if(progress.completed)return "TRAINING COMPLETE · Jacket equipped · 1/1";
    return "EQUIPMENT · 0/1 · Open ITEMS (Tab) and choose Equip Jacket";
  }
  if(player&&(player.x!==f.spawn.x||player.y!==f.spawn.y)&&(!f.r491Briefing||W.roomAt(host.worldRef,player.x,player.y)===f.roomId))f.moved=true;
  const count=f.itemIds.filter(id=>(f.collectedIds||[]).includes(id)).length;
  if(f.moved&&f.defeated&&count===f.itemIds.length&&(!f.itemIds.includes("training-firearm")||f.firearmFired)&&!f.complete){f.complete=true;return "TRAINING COMPLETE · Returning to menu"}
  if(f.complete)return "TRAINING COMPLETE · Returning to menu";
  return "COMBAT PRACTICE · Move "+(f.moved?"1":"0")+"/1 · Scout "+(f.defeated?"1":"0")+"/1 · Supplies "+count+"/"+f.itemIds.length+" · Firearm "+(f.firearmFired?"1":"0")+"/1";
}
// Base, campaign, and Warden owners compose their existing live HUD
// readouts inside the outermost sync wrapper. Publish only final values.
function r492HudText(node){return String(node?.r492HudStage?.value??node?.textContent??"")}
function r492WriteHudText(node,text){
  if(!node)return false;const value=String(text);
  if(node.r492HudStage){node.r492HudStage.value=value;return false}
  if(node.textContent===value)return false;node.textContent=value;return true;
}
function r492WriteHudTitle(node,title){
  if(!node)return false;const value=String(title);
  if(node.r492HudStage){node.r492HudStage.title=value;return false}
  if(node.title===value)return false;node.title=value;return true;
}
function r492WithHudText(nodes,work){
  const staged=[];
  for(const node of Array.isArray(nodes)?nodes:[nodes]){
    if(!node||node.r492HudStage)continue;
    node.r492HudStage={value:r492HudText(node)};staged.push(node);
  }
  try{
    const result=work();
    for(const node of staged){const stage=node.r492HudStage;delete node.r492HudStage;r492WriteHudText(node,stage.value);if(stage.title!==undefined)r492WriteHudTitle(node,stage.title)}
    return result;
  }finally{for(const node of staged)delete node.r492HudStage}
}
function r492WithHudReadouts(ui,work){return r492WithHudText([ui?.keys,ui?.room,ui?.mission,ui?.quickKeyring,ui?.quickSpecials,ui?.weapon,ui?.power],work)}
// The authored world, not residual run metadata, owns the training HUD.
function r492TrainingHudMode(runState,worldState){
  return worldState?.r413Training===true&&runState?.tutorialSandbox===true&&typeof runState.trainingChamber==="string"&&runState.trainingChamber.length>0;
}
function sync(){
  if(!p1||!host||!run)return;const weapon=p1.weapon||baseWeapon(),explore=Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100);
  r492WriteHudText(UI.health,`${p1.health}/${p1.maxHealth}`);r492WriteHudText(UI.p2,String(p1.armor||0));r492WriteHudText(UI.mana,`${p1.mana}/${p1.maxMana}`);r492WriteHudText(UI.keys,host.objective?.type==="keys"?`${host.keysCollected}/${C.keyTarget}`:`${host.objective?.complete?"DONE":"ACTIVE"}`);const weaponRaw=String(weapon.displayName||weapon.name||"Pulse"),tierMatch=weaponRaw.match(/TIER\s+(\d+)/i),weaponLevel=Math.max(1,Number(tierMatch?.[1]||p1.weaponEvolutionTier||p1.weaponLevel||weapon.evolutionTier||weapon.tier||weapon.rating||1)),weaponFamily=weaponRaw.replace(/^TIER\s+\d+\s*[·-]\s*/i,"").replace(/\s+BLASTER$/i,"").replace(/\s+[IVX]+$/i,"").trim()||"PULSE";r492WriteHudText(UI.weapon,`L${weaponLevel} ${weaponFamily}`.toUpperCase().slice(0,18));r492WriteHudTitle(UI.weapon,`Weapon Level ${weaponLevel} · ${weaponRaw}`);r492WriteHudText(UI.score,pad(score));const goldNode=$("hud-gold");if(goldNode)r492WriteHudText(goldNode,String(PGR.merchantGoldBalance(run)));r492WriteHudText(UI.room,`F${run.floor}`);if(UI.power)r492WriteHudText(UI.power,String((weapon.power||1)+(p1.damageBonus||0)));if(UI.kills)r492WriteHudText(UI.kills,String(run.stats.kills||0));if(UI.time)r492WriteHudText(UI.time,formatRunTime(run.elapsed));if(UI.alert)r492WriteHudText(UI.alert,`${Math.round(run.alert||0)}%`);
  const root=document.documentElement;if(root?.style){root.style.setProperty("--health-pct",`${Math.max(0,Math.min(100,p1.health/Math.max(1,p1.maxHealth)*100))}%`);root.style.setProperty("--armour-pct",`${Math.max(0,Math.min(100,(p1.armor||0)/12*100))}%`);root.style.setProperty("--ammo-pct",`${Math.max(0,Math.min(100,p1.mana/Math.max(1,p1.maxMana)*100))}%`);root.style.setProperty("--alert-pct",`${Math.max(0,Math.min(100,run.alert||0))}%`)}
  const cap=PGR.floorLevelCap(run),atCap=p1.level>=cap,xpNeed=PGR.xpNeed(p1.level),xpPct=atCap?100:Math.max(0,Math.min(100,(p1.xp/Math.max(1,xpNeed))*100)),torches=PGR.inventoryKindCount(p1,"torch"),potions=PGR.inventoryKindCount(p1,"potion"),flasks=PGR.inventoryKindCount(p1,"banishment");
  if(UI.bronze)r492WriteHudText(UI.bronze,`BRONZE ${p1.bronzeKeys||0}`);if(UI.bronzeHub)r492WriteHudText(UI.bronzeHub,`BRONZE ×${p1.bronzeKeys||0}`);if(UI.quickPotion)r492WriteHudText(UI.quickPotion,`${potions} HELD`);if(UI.quickLevel)r492WriteHudText(UI.quickLevel,`LEVEL ${p1.level} / CAP ${cap}`);if(UI.quickXpText)r492WriteHudText(UI.quickXpText,atCap?`FLOOR ${run.floor} CAP REACHED • XP STOPPED`:`EARNED XP ${p1.totalXp||0}`);if(UI.quickXpFill)UI.quickXpFill.style.width=`${xpPct}%`;if(UI.quickXpNext)r492WriteHudText(UI.quickXpNext,atCap?`NO XP IS BANKED AT CAP — DESCEND TO RESUME`:`${Math.max(0,xpNeed-p1.xp)} TO NEXT • FLOOR CAP ${cap}`);const pendingUpgrades=pendingLevelCount(p1);if(UI.quickLevelUp){UI.quickLevelUp.classList.toggle("hidden",pendingUpgrades<=0);r492WriteHudText(UI.quickLevelUp,pendingUpgrades===1?"LEVEL-UP AVAILABLE":`${pendingUpgrades} LEVEL-UPS AVAILABLE`);const aria=pendingUpgrades===1?"Choose your unused level-up":`Choose one of ${pendingUpgrades} unused level-ups`;if(UI.quickLevelUp.getAttribute("aria-label")!==aria)UI.quickLevelUp.setAttribute("aria-label",aria)};
  if(UI.quickUtility){r492WriteHudText(UI.quickUtility,p1.torchMs>0?`ACTIVE ${Math.ceil(p1.torchMs/1000)}s • ${torches} SPARE`:`${torches} HELD`);UI.quickUtility.closest?.(".critical-card")?.classList.toggle("available",torches>0||p1.torchMs>0)}if(UI.quickKeyring)r492WriteHudText(UI.quickKeyring,`MAIN ${host.keysCollected||0}/${C.keyTarget}${host.exitSigilCollected?" • SIGIL 1":" • SIGIL 0"}`);
  const useKeys={potion:"E",torch:"Q",teleport:"R",banishment:"B"};
  renderInventoryHudIfChanged(p1,useKeys);
  if(UI.quickSpecials){const badges=[];if(p1.torchMs>0)badges.push(`TORCH ${Math.ceil(p1.torchMs/1000)}s`);if(p1.rapidMs>0)badges.push(`RAPID ${Math.ceil(p1.rapidMs/1000)}s`);if(flasks)badges.push(`BANISH ×${flasks}`);if(p1.r314GuardianCharm===true)badges.push("GUARDIAN CHARM");if(p1.r315SmokeMs>0)badges.push(`SMOKE ${Math.ceil(p1.r315SmokeMs/1000)}s`);if(p1.r315ElixirMs>0)badges.push(`BERSERKER ${Math.ceil(p1.r315ElixirMs/1000)}s`);if(p1.r316CompassMs>0){const route=window.CCGLostSizzlerV142R115FloorTrials?.compassHint?.(world,host,p1,explored.get(p1.id),performance.now());badges.push(`COMPASS ${Math.ceil(p1.r316CompassMs/1000)}s${route?" · "+route:""}`)}r492WriteHudText(UI.quickSpecials,badges.join(" · ")||"NO ACTIVE BUFFS")}
  const bs=typeof banishmentState==="function"?banishmentState(p1):{ready:false};document.querySelector(".ccg-game")?.classList.toggle("banish-ready",Boolean(bs.ready));if(UI.banishAlert){UI.banishAlert.classList.toggle("hidden",!bs.ready);if(bs.ready&&UI.banishAlertText){const threat=bs.nearest===host.stalker?C.stalker.name:"DEATH STALKER",dist=Math.max(0,Math.round(md(bs.nearest,p1)));UI.banishAlertText.textContent=`${threat.toUpperCase()} ${dist} TILE${dist===1?"":"S"} AWAY — PRESS B`}}
  r492WriteHudText(UI.net,"READY");UI.net.classList.remove("online");r492WriteHudText(UI.sound,S.isEnabled()?"SOUND ON":"SOUND OFF");
  const trainingMode=r492TrainingHudMode(run,world),trainingFixture=trainingMode&&host.trainingFixture?.id===run.trainingChamber?host.trainingFixture:null;
  let trainingText=trainingMode?(trainingFixture?trainingObjective(run,host,p1):"TRAINING UNAVAILABLE · Return to menu to retry"):null;
  if(trainingFixture?.complete&&typeof r491ScheduleTrainingCompletion==="function")r491ScheduleTrainingCompletion(run,host);
  if(trainingFixture?.complete&&r491CourseOwnsRun()&&r491Course.index+1<R491_TRAINING_ORDER.length)trainingText=host.r504CourseExit?r504CourseExitText(host.r504CourseExit,p1,r491Course.index):"LESSON COMPLETE · Move onto clear ground to open the next doorway";
  r492WriteHudText(UI.mission,trainingText||`${PGR.floorInfo(run).name} — ${SYS.objectiveText(host,run,explore)}${run.modifier?` • ${run.modifier.name}`:""}`);
  if(typeof syncTrainingRestartButton==="function")syncTrainingRestartButton();
  if(typeof r514OnOpenPortal==="function")window.CCGLostSizzlerV142R95MobileControls?.portalAction?.(r514OnOpenPortal());
  if(trainingFixture?.failed&&typeof r495OfferHazardRetry==="function")r495OfferHazardRetry();
  UI.loadout.innerHTML=`<b>${esc(weapon.displayName||weapon.name)}</b><br>LV ${p1.level}/${cap} • ARM ${p1.armor} • AMMO ${p1.mana}/${p1.maxMana}<br>${inventoryText(p1)}`;
  UI.list.innerHTML="";updateQuests();
}
function floorChallengeSpec(){
  const floor=Math.max(1,Math.floor(Number(run?.floor)||1));
  return C.proceduralDungeon?.campaignFloors?.find?.(row=>Number(row?.floor)===floor)||null
}
function floorChallengeComplete(spec,explorePct=0){
  const challenge=String(spec?.challenge||"");
  if(!challenge)return false;
  if(challenge==="survey")return Number(explorePct)>=50;
  if(challenge==="generators")return (host.generators||[]).length>0&&(host.generators||[]).every(g=>!g.alive);
  if(challenge==="bloodClue")return Boolean(host.bloodClue?.seen);
  if(challenge==="memory5")return Boolean(host.memoryPuzzle?.solved&&!host.memoryPuzzle?.hardMode);
  if(challenge==="memory7")return Boolean(host.memoryPuzzle?.solved&&host.memoryPuzzle?.hardMode);
  if(challenge==="torch4")return Boolean(host.sequenceTorchPuzzle?.solved);
  if(challenge==="bridge")return Boolean(host.weightBridge?.thiefDefeated);
  if(challenge==="arena")return (host.arenas||[]).length>0&&(host.arenas||[]).every(a=>a.cleared);
  if(challenge==="horde")return Boolean(host.skeletonHorde?.cleared);
  if(challenge==="timed")return (host.timedRooms||[]).length>0&&(host.timedRooms||[]).some(t=>t.cleared);
  if(challenge==="goblin"){const goblin=(host.enemies||[]).find(e=>e?.treasureGoblin);return Boolean(goblin?.treasureGoblinDefeated)}
  if(challenge==="boss")return Boolean(host.r114BossFight?.cleared);
  if(challenge==="rescueArena")return Boolean(host.rescue?.rescued)&&(host.arenas||[]).length>0&&(host.arenas||[]).every(a=>a.cleared);
  if(challenge==="arenaTimed")return (host.arenas||[]).length>0&&(host.arenas||[]).every(a=>a.cleared)&&(host.timedRooms||[]).length>0&&(host.timedRooms||[]).every(t=>t.cleared);
  if(challenge==="rescueTimed")return Boolean(host.rescue?.rescued)&&(host.timedRooms||[]).some(t=>t.cleared);
  if(challenge==="surveyTimed")return Number(explorePct)>=50&&(host.timedRooms||[]).some(t=>t.cleared);
  return false
}
function floorChallengeRewardCell(){
  const player=p1,w=world;if(!player||!w?.map||!host||player.health<=0)return null;
  const occupied=(q,rows,pred)=>Array.isArray(rows)&&rows.some(v=>v&&pred(v)&&v.x===q.x&&v.y===q.y);
  const live=v=>v.alive===true,active=v=>v.active!==false;
  const specials=[host.guardian,host.rescue,host.trader,host.startShop];
  const blocked=q=>occupied(q,[player],()=>true)||
    occupied(q,host.enemies,live)||occupied(q,host.generators,live)||
    occupied(q,[host.stalker],v=>v.awake&&!v.permanentlyBanished)||
    occupied(q,specials,v=>v.alive!==false&&!v.rescued&&v.active!==false)||
    occupied(q,host.items,active)||occupied(q,host.chests,active)||
    occupied(q,host.deathCaches,active)||occupied(q,host.switches,active)||
    occupied(q,host.shrines,active)||occupied(q,host.shops,active)||
    (w.exit?.x===q.x&&w.exit?.y===q.y);
  const footprint=SYS.lootForbiddenCells(host),hazards=SYS.lootForbiddenCells(host,undefined,false);
  const walk=(x,y)=>((x===player.x&&y===player.y)||!hazards.has(x+","+y))&&r417PlayerWalkable(w.map,x,y,host)&&
    !occupied({x,y},host.enemies,live)&&((x===player.x&&y===player.y)||!occupied({x,y},host.chests,active));
  if(!walk(player.x,player.y))return null;
  const queue=[{x:player.x,y:player.y,n:0}],seen=new Set([player.x+","+player.y]);
  // Stay within eight safe steps; open doors allow transit but never hold rewards.
  for(let i=0;i<queue.length;i++){
    const cell=queue[i];
    if(cell.n>0&&!footprint.has(cell.x+","+cell.y)&&!blocked(cell))return{x:cell.x,y:cell.y};
    if(cell.n>=8)continue;
    for(const [dx,dy]of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=cell.x+dx,y=cell.y+dy,key=x+","+y;
      if(seen.has(key)||!walk(x,y))continue;
      seen.add(key);queue.push({x,y,n:cell.n+1});
    }
  }
  return null;
}
function floorChallengeReward(spec){
  if(!spec||!host||!run||host.r114FloorChallengeRewarded)return false;
  const floor=Math.max(1,Number(run.floor||1)),id="r114-floor-challenge-cache-f"+floor;
  host.chests=host.chests||[];
  // A saved or already-opened matching cache owns this reward permanently.
  if(host.chests.some(ch=>ch.id===id)){
    host.r114FloorChallengeRewarded=true;return false;
  }
  const now=Date.now();
  if(Number(host.r114ChallengeCacheRetryAt||0)>now)return false;
  host.r114ChallengeCacheRetryAt=now+900;
  const q=floorChallengeRewardCell();
  if(!q)return false; // owed until accessible space opens, including after save
  host.chests.push({id,x:q.x,y:q.y,roomId:W.roomAt(world,q.x,q.y),
    locked:false,active:true,depth:12+floor,r114FloorChallengeReward:true});
  host.r114FloorChallengeRewarded=true;
  host.revision=(Number(host.revision)||0)+1;
  showToast("FLOOR CHALLENGE COMPLETE",
    (spec.challengeTitle||"Featured challenge")+" complete. A high-tier Floor Challenge Cache has appeared nearby.",
    "gold",9000);
  try{S.sfx("open")}catch(_){}
  return true;
}
// R492: one journal backed by the existing run-owned NPC contract ledgers.
function r492JournalContracts(runState){
  const rows=[],scope=r492ContractScope(runState);if(scope==="none")return rows;
  const add=(key,quest,kind)=>{
    if(!quest)return;const floor=Number(String(key).split(":")[0]);if(!Number.isInteger(floor)||floor<1)return;
    rows.push({floor,quest,kind,key:String(key)});
  };
  if(scope==="practice"){
    const key=String(runState.floor),q=runState.r349Contracts?.[key];
    if(q?.stat==="shrines"&&!q.r492Withdrawn)add(key,q,"Questgiver");
    return rows;
  }
  for(const [key,q] of Object.entries(runState?.r349Contracts||{}))add(key,q,"Questgiver");
  for(const [key,qs] of Object.entries(runState?.r382ContractHistory||{}))for(const q of Array.isArray(qs)?qs:[])add(key,q,"Questgiver");
  for(const [key,q] of Object.entries(runState?.r383ResidentContracts||{}))add(key,q,"Sanctuary resident");
  for(const [key,qs] of Object.entries(runState?.r492WithdrawnContracts||{}))for(const q of Array.isArray(qs)?qs:[])if(q?.r492Withdrawn===true)add(key,q,q.npcId?"Sanctuary resident":"Questgiver");
  return rows.sort((a,b)=>b.floor-a.floor||Number(Boolean(a.quest.claimed||a.quest.r492Withdrawn))-Number(Boolean(b.quest.claimed||b.quest.r492Withdrawn)));
}
// NPC contracts belong only to campaign or the authored quest lesson.
// Other modes never read stale campaign ledgers or evoke completion effects.
function r492ContractScope(runState){
  if(!runState||runState.daily||runState.specialMode||runState.tutorial)return "none";
  return runState.tutorialSandbox?(runState.trainingChamber==="quest-basics"?"practice":"none"):"campaign";
}
// Hot-path ownership: historical and withdrawn rows are journal-only.
 // Check only the current floor's active and unclaimed contracts; reading
 // older resident ledgers or sorting the complete journal is unnecessary.
function r492CurrentContracts(runState){
  const scope=r492ContractScope(runState),floor=Number(runState?.floor);if(scope==="none"||!Number.isInteger(floor)||floor<1)return [];
  const key=String(floor),rows=[],add=(id,q,kind)=>{if(q&&!q.claimed&&!q.r492Withdrawn)rows.push({floor,quest:q,kind,key:id})};
  const primary=runState.r349Contracts?.[key];
  if(scope==="practice"){if(primary?.stat==="shrines")add(key,primary,"Questgiver");return rows}
  add(key,primary,"Questgiver");
  const residents=runState.r383ResidentContracts||{};
  for(const id of Object.keys(residents))if(id===key||id.startsWith(key+":"))add(id,residents[id],"Sanctuary resident");
  return rows;
}
// Use the fullscreen shell as the stacking parent. The portrait radar (6)
// otherwise covers even a fixed banner inside the battlefield (5).
function r506MobileReports(){
  return typeof document!=="undefined"&&document.body?.classList?.contains("v104-touch-device")&&!document.body.dataset.specialMode&&
    document.body.dataset?.runActive==="true"&&run&&document.querySelector(".ccg-game");
}
function r506ReadReport(panel,copy,minimum){
  const shell=r506MobileReports();
  if(!shell)return false;
  const owner=run,floor=owner.floor,quest=panel.id==="r492-quest-complete";
  shell.append(panel);
  panel.classList.add("r506-report");
  clearTimeout(panel.r506Timer);
  let last=performance.now(),elapsed=0,page=0,pages=1,height=0,full=0,layout="",duration=minimum;
  function read(){
    if(!panel.isConnected)return;
    if(owner!==run||floor!==run.floor||!r506MobileReports()){panel.remove();return}
    const now=performance.now(),delta=now-last;last=now;
    // Pause the reading clock in menus, background tabs and while an urgent
    // report is occupying the same space. No listeners on the touch pad.
    const hidden=document.hidden||mode!=="playing"||(quest&&!!document.getElementById("r506-important"));
    if(panel.hidden!==hidden)panel.hidden=hidden;
    if(!hidden){
      const text=copy.textContent,signature=innerWidth+"x"+innerHeight+text;
      if(layout!==signature){
        layout=signature;page=0;elapsed=0;
        const map=shell.querySelector(".tactical-zone"),radar=map?.getBoundingClientRect();
        // Landscape docks the map on the side at a different level.
        panel.style.zIndex=String((map&&parseInt(getComputedStyle(map).zIndex,10)||6)+1);
        const controls=document.getElementById("v104-touch-controls")?.getBoundingClientRect();
        const top=shell.querySelector(".mission")?.getBoundingClientRect().bottom||28;
        panel.style.top=Math.max(4,top+3)+"px";
        copy.style.height="auto";copy.scrollTop=0;
        const line=parseFloat(getComputedStyle(copy).lineHeight);
        const sidePads=getComputedStyle(shell).getPropertyValue("--dc-left");
        const bottom=sidePads?shell.querySelector(".canvas-wrap").getBoundingClientRect().bottom:
          Math.min(radar?.height?radar.bottom:innerHeight*.49,controls?.top||innerHeight);
        const space=bottom-top-8-(panel.offsetHeight-copy.offsetHeight);
        height=Math.max(1,Math.floor(space/line))*line;
        // Ignore subpixel glyph overhang when counting whole lines.
        full=Math.round(copy.getBoundingClientRect().height/line)*line;
        pages=Math.max(1,Math.ceil(full/height));
        if(pages>1)copy.style.height=height+"px";
        duration=Math.max(minimum,Math.min(24000,2500+text.length*55),pages*6000);
      }else elapsed+=Math.min(delta,300);
      if(elapsed>=duration){panel.remove();return}
      const next=Math.floor(elapsed*pages/duration);
      if(page!==next){
        page=next;
        copy.style.height=Math.min(height,full-height*page)+"px";
        copy.scrollTop=height*page;
      }
      const label=(page+1)+" / "+pages;
      if(pages>1&&panel.dataset.page!==label)panel.dataset.page=label;
      if(pages===1&&panel.dataset.page)delete panel.dataset.page;
    }
    panel.r506Timer=setTimeout(read,150);
  }
  read();return true;
}
function r506ImportantReport(title,text,tone,ms){
  if(!r506MobileReports())return;
  const quest=document.getElementById("r492-quest-complete");
  if(quest?.classList.contains("r506-report"))quest.hidden=true;
  const panel=document.getElementById("r506-important")||document.createElement("div");
  panel.id="r506-important";panel.dataset.tone=tone;
  // The original live region already announces the full text.
  panel.setAttribute("aria-hidden","true");
  const heading=document.createElement("strong"),copy=document.createElement("div");
  heading.textContent=title;copy.textContent=text;
  panel.replaceChildren(heading,copy);
  r506ReadReport(panel,copy,Math.max(10000,ms+3000));
}
function r492NotifyQuestComplete(q,giverAvailable=true){
  if(typeof document==="undefined"||!document.createElement||!run)return;
  const detail=q.claimed===true?"Reward collected.":q.name?(giverAvailable?"Return to "+q.name+" to claim your reward.":"Questgiver unavailable. Your completed objective remains recorded."):q.detail||"Objective completed.";
  try{showToast("QUEST COMPLETE",q.title+" — "+detail,"green",7000,{retain:true,dedupeKey:"quest-complete-"+run.floor+"-"+q.title,queueIfRetained:true})}catch(error){console.warn("[Dungeon Carnage] Quest completion toast failed safely",error)}
  // A separate, non-interactive banner cannot be displaced by XP or a
  // simultaneous pickup. Keep all completion names visible if simultaneous.
  const owner=run,floor=run.floor;
  let banner=document.getElementById("r492-quest-complete");
  // A new run or floor must never inherit the previous completion banner.
  if(banner&&(banner.r492Owner!==owner||banner.r492Floor!==floor)){banner.remove();banner=null}
  if(!banner){banner=document.createElement("div");banner.id="r492-quest-complete";banner.setAttribute("role","status");banner.setAttribute("aria-live","polite");banner.className="r492-quest-complete";const title=document.createElement("strong");title.textContent="QUEST COMPLETE";const copy=document.createElement("div");copy.className="r492-quest-complete-copy";banner.append(title,copy);(UI.shop?.parentElement||document.body).append(banner)}
  banner.r492Owner=owner;banner.r492Floor=floor;
  const copy=banner.querySelector(".r492-quest-complete-copy"),line=document.createElement("div");line.r492Quest=q;line.textContent=q.title+" · "+(q.name&&giverAvailable&&q.claimed!==true?"Return to "+q.name:detail);copy.append(line);
  // Object identity also distinguishes simultaneous completions in the same clock tick.
  const marker={};banner.r492Marker=marker;
  if(typeof r506ReadReport!=="function"||!r506ReadReport(banner,copy,10000)){
    setTimeout(()=>{if(banner.r492Marker===marker)banner.remove()},4400);
  }
  try{S.sfx("win")}catch(error){console.warn("[Dungeon Carnage] Quest completion audio failed safely",error)}
}
// Payment resolves the original return instruction, not a second objective.
 // Retire only this keyed action and update any still-visible completion
 // line, without replaying sound or extending another quest's banner timer.
function r492RefreshQuestCompletionClaim(q,owner,floor){
  if(!q?.claimed||!run||owner!==run||floor!==run.floor)return;
  try{cancelActionToast("quest-complete-"+floor+"-"+q.title)}catch(error){console.warn("[Dungeon Carnage] Paid quest toast retirement failed safely",error)}
  const banner=typeof document!=="undefined"?document.getElementById("r492-quest-complete"):null;
  if(!banner||banner.r492Owner!==owner||banner.r492Floor!==floor)return;
  const copy=banner.querySelector(".r492-quest-complete-copy");
  for(const line of copy?.children||[])if(line.r492Quest===q)line.textContent=q.title+" · Reward collected.";
}
function r492TrackQuestCompletion(){
  if(!run||!host||!p1)return;
  let completed=null;
  for(const row of r492CurrentContracts(run)){
    const q=row.quest;if(q.r492Completed===true)continue;
    const progress=r349ContractProgress(run,q,host);
    q.r492Progress=progress;
    if(progress>=q.goal){
      q.r492Completed=true;host.revision=(host.revision||0)+1;
      (completed||(completed=[])).push(row);
    }
  }
  // Record every accepted objective before any advisory UI/audio work.
  // A failing banner must never erase another contract's final progress.
  if(completed)for(const row of completed){
    try{r492NotifyQuestComplete(row.quest,r492QuestGiverPresent(run,host,row))}catch(error){console.warn("[Dungeon Carnage] Quest completion notification failed safely",error)}
  }
}
function r492QuestGivers(runState,hostState,worldState,{includePreview=true,reachable,exploredCells}={}){
  const rows=[],scope=r492ContractScope(runState);if(scope==="none")return rows;
  const floor=Number(runState?.floor||1),known=new Set(hostState?.enteredRoomIds||[]);
  // One fresh reachability snapshot per expanded journal render, never while collapsed.
  const add=(npc,kind,name,q)=>{
    if(!npc||npc.active===false||kind==="Sanctuary resident"&&!npc.active)return;
    const room=r492KnownQuestGiverRoom(npc,worldState,known,exploredCells);
    // The authored training lesson deliberately introduces its questgiver.
    // Campaign directories must agree with the explored-only full map.
    if(!room&&!runState.tutorialSandbox)return;
    // The directory describes the NPC actually present, not another owner
    // whose accepted ledger happens to occupy the same floor/resident slot.
    const ownerBlocked=r492QuestOwnerBlocked(q,npc,kind==="Sanctuary resident"),practiceInvalid=scope==="practice"&&Boolean(q&&q.stat!=="shrines");
    const owned=ownerBlocked||practiceInvalid?null:q;
    let preview=null,previewFailed=false;
    if(includePreview&&!ownerBlocked&&!practiceInvalid){
      if(reachable===undefined)reachable=r492ReachableRooms(worldState);
      try{preview=r418ContractPlan(p1,{npc,kind:kind==="Sanctuary resident"?"resident":"quest"},{journal:true,reachable})}
      catch(_){previewFailed=true}
    }
    rows.push({id:String(npc.id),name:owned?.name||name,kind,roomId:room?.id??npc.roomId??W.roomAt(worldState,npc.x,npc.y),quest:owned,preview,previewFailed,ownerBlocked,practiceInvalid});
  };
  if(scope==="practice"){
    const npc=hostState?.r349Questgiver,fixture=hostState?.trainingFixture,q=runState.r349Contracts?.[String(floor)];
    if(npc&&fixture?.id==="quest-basics"&&npc.id===fixture.npcId)add(npc,"Questgiver",r349ContractSpec(5).name,q);
    return rows;
  }
  if(floor>=2&&hostState?.r349Questgiver)add(hostState.r349Questgiver,"Questgiver",r349ContractSpec(floor).name,runState.r349Contracts?.[String(floor)]);
  for(const npc of hostState?.r414Residents||[hostState?.r383Resident].filter(Boolean))add(npc,"Sanctuary resident",r349ContractSpec(npc.contractFloor||Math.max(2,floor)).name,runState.r383ResidentContracts?.[npc.contractKey||String(floor)]);
  return rows;
}
// Shared quest status for the journal and the floor exit. Progress is
// bounded for older saves and no preview performs a reward or ledger write.
function r492JournalEntryState(runState,hostState,worldState,row,reachable){
  const q=row.quest,current=row.floor===runState.floor,goal=Math.max(1,Math.floor(Number(q.goal)||1));
  const raw=q.claimed?goal:current&&!q.r492Withdrawn?r349ContractProgress(runState,q,hostState):q.r492Completed===true?goal:Number(q.r492Progress)||0;
  const progress=Math.min(goal,Math.max(0,Math.floor(Number(raw)||0)));
  if(q.r492Withdrawn===true)return {goal,progress,status:"withdrawn",label:"QUEST WITHDRAWN — NO REWARD",hint:"Archived; speak to the questgiver for other available work."};
  if(q.claimed)return {goal,progress,status:"claimed",label:"REWARD COLLECTED",hint:""};
  if(!current)return {goal,progress,status:progress>=goal?"left-ready":"left-incomplete",label:progress>=goal?"FLOOR LEFT — REWARD UNCLAIMED":"FLOOR LEFT — QUEST UNFINISHED",hint:"This quest belongs to a previous floor."};
  if(!r492QuestGiverPresent(runState,hostState,row))return {goal,progress,status:"giver-missing",label:progress>=goal?"QUEST COMPLETE — GIVER UNAVAILABLE":"QUESTGIVER UNAVAILABLE",hint:progress>=goal?"The original questgiver is unavailable. Your completed objective remains recorded."+(runState.tutorialSandbox||runState.tutorial?" Restart this practice lesson to restore the questgiver.":""):runState.tutorialSandbox||runState.tutorial?"The training questgiver is unavailable. Restart this practice lesson to restore the required objective.":"The original questgiver is unavailable. You may withdraw this unfinished optional quest without a reward, or continue the campaign."};
  if(progress>=goal)return {goal,progress,status:"ready",label:"QUEST COMPLETE — CLAIM REWARD",hint:"Speak to "+(q.name||"the questgiver")+" before leaving the floor."};
  if(r492ContractUnavailable(runState,q,hostState,worldState,reachable))return {goal,progress,status:"unavailable",label:"UNAVAILABLE",hint:runState.tutorialSandbox||runState.tutorial?"The required practice target is unavailable. Restart this practice lesson to restore it.":"Required targets are no longer available. Speak to the questgiver to withdraw this quest, or continue the campaign."};
  return {goal,progress,status:"active",label:"IN PROGRESS",hint:""};
}
// Resolve the original contract owner, not just any NPC occupying the same
// sanctuary slot. Old campaign saves without a giver ID retain their floor NPC.
function r492QuestGiverPresent(runState,hostState,row){
  const q=row.quest,giver=q.r492Giver,floor=String(runState.floor);
  // Even an older unbound shrine quest belongs to the authored lesson NPC.
  // A replacement must not receive the claim location or completion prompt.
  if(runState.tutorialSandbox&&runState.trainingChamber==="quest-basics"){
    const npc=hostState?.r349Questgiver,fixture=hostState?.trainingFixture;
    return Boolean(row.kind!=="Sanctuary resident"&&q.npcId==null&&q.stat==="shrines"&&fixture?.id==="quest-basics"&&fixture.npcId!=null&&npc&&npc.active!==false&&npc.id===fixture.npcId&&(giver?.id==null||String(npc.id)===String(giver.id)));
  }
  if(row.kind==="Sanctuary resident"||q.npcId!=null){
    const residents=hostState?.r414Residents||[hostState?.r383Resident].filter(Boolean);
    const key=String(row.key??floor);
    return residents.some(n=>n?.active&&String(n.contractKey||floor)===key&&q.npcId!=null&&String(n.id)===String(q.npcId)&&(!giver?.id||String(n.id)===String(giver.id)));
  }
  const npc=hostState?.r349Questgiver;
  return Boolean(npc&&npc.active!==false&&(!giver?.id||String(npc.id)===String(giver.id)));
}
// Actual explored tile AND entered chamber, never a nominal/stale room ID.
function r492KnownQuestGiverRoom(npc,worldState,known,exploredCells){
  if(!npc||npc.active===false||!Number.isSafeInteger(npc.x)||!Number.isSafeInteger(npc.y)||worldState?.map?.[npc.y]?.[npc.x]===undefined||!exploredCells?.has(npc.x+","+npc.y))return null;
  const room=(worldState.rooms||[]).find(r=>r&&npc.x>=r.x&&npc.x<=r.x+r.w&&npc.y>=r.y&&npc.y<=r.y+r.h);
  return room&&known.has(room.id)?room:null;
}
// Shared directory/map guard. The legacy primary without a bound giver
// retains its floor NPC; resident contracts always carry an exact NPC ID.
function r492QuestOwnerBlocked(q,npc,resident){
  return Boolean(q&&(resident&&(q.npcId==null||String(q.npcId)!==String(npc.id))||q.r492Giver?.id!=null&&String(q.r492Giver.id)!==String(npc.id)));
}
// Room cues represent a discovered chamber, not the unobserved target.
 // Prefer the centre, then the nearest genuinely explored, connected floor
 // cell. Bound the search to map dimensions even with legacy room metadata.
function r492QuestRoomAnchor(room,worldState,exploredCells,reachable){
  if(!room||![room.x,room.y,room.w,room.h].every(Number.isSafeInteger)||room.w<0||room.h<0)return null;
  const map=worldState.map,cells=reachable?.r492Cells,cx=Math.floor(room.x+room.w/2),cy=Math.floor(room.y+room.h/2);
  const eligible=(x,y)=>{const k=x+","+y;return map[y]?.[x]===0&&exploredCells.has(k)&&(!cells||cells.has(k))};
  if(eligible(cx,cy))return {x:cx,y:cy};
  let best=null,distance=Infinity;
  for(let y=Math.max(0,room.y);y<=Math.min(map.length-1,room.y+room.h);y++){
    const row=map[y];if(!Array.isArray(row))continue;
    for(let x=Math.max(0,room.x);x<=Math.min(row.length-1,room.x+room.w);x++){
      if(!eligible(x,y))continue;
      const d=Math.abs(x-cx)+Math.abs(y-cy);
      // Row-major iteration makes equal-distance choices deterministic.
      if(d<distance){best={x,y};distance=d}
    }
  }
  return best;
}
// Snapshot accepted quest cues on map opening only. Marker coordinates
// must already be explored; a visited room anchor is not an exact target.
// Never expose secret-door positions or undiscovered survey destinations.
function r492QuestMapMarkers(runState,hostState,worldState,exploredCells,offerPreview){
  const scope=r492ContractScope(runState);if(scope==="none"||!hostState||!Array.isArray(worldState?.map)||!exploredCells?.has)return [];
  const rows=r492CurrentContracts(runState),markers=new Map(),anchors=new Map(),rooms=worldState.rooms||[],known=new Set(hostState.enteredRoomIds||[]);
  if(!rows.length&&typeof offerPreview!=="function")return [];
  const visible=q=>q&&Number.isSafeInteger(q.x)&&Number.isSafeInteger(q.y)&&worldState.map[q.y]?.[q.x]!==undefined&&exploredCells.has(q.x+","+q.y);
  const priority={offer:0,"target-room":1,target:2,reward:3},add=(q,kind)=>{if(!visible(q))return;const key=q.x+","+q.y,previous=markers.get(key);if(!previous||priority[kind]>priority[previous.kind])markers.set(key,{x:q.x,y:q.y,kind})};
  let reachable;
  for(const row of rows){
    const q=row.quest;if(!r492QuestGiverPresent(runState,hostState,row))continue;
    if(r349ContractProgress(runState,q,hostState)>=q.goal){
      const npc=row.kind==="Sanctuary resident"?(hostState.r414Residents||[hostState.r383Resident].filter(Boolean)).find(n=>n?.active&&String(n.id)===String(q.npcId)&&String(n.contractKey||row.floor)===row.key):hostState.r349Questgiver;
      // Claim markers show only the actual original giver, never saved stale coordinates.
      if(r492KnownQuestGiverRoom(npc,worldState,known,exploredCells))add(npc,"reward");continue;
    }
    if(q.stat==="secrets"||q.stat==="rooms"||!Array.isArray(q.encounterTargets))continue;
    if(reachable===undefined)reachable=r492ReachableRooms(worldState);
    if(r492ContractUnavailable(runState,q,hostState,worldState,reachable))continue;
    const allowed=new Set(q.encounterTargets);
    for(const target of r492UniqueContractTargets(r382ContractTargets(hostState,q.stat))){
      if(target.done||!allowed.has(target.id)||!r492OfferTargetReachable(target,hostState,worldState,reachable)||!r492EscortRouteAvailable(q.stat,hostState,worldState,reachable))continue;
      const exact=Number.isSafeInteger(target.x)&&Number.isSafeInteger(target.y);
      const room=exact?rooms.find(r=>r&&target.x>=r.x&&target.x<=r.x+r.w&&target.y>=r.y&&target.y<=r.y+r.h):rooms.find(r=>r?.id===target.roomId);
      if(room&&!known.has(room.id))continue;
      if(exact&&visible(target)){add(target,"target");continue}
      if(!room||!known.has(room.id))continue;
      if(!anchors.has(room))anchors.set(room,r492QuestRoomAnchor(room,worldState,exploredCells,reachable));
      const anchor=anchors.get(room);if(anchor)add(anchor,"target-room");
    }
  }
  if(typeof offerPreview==="function"){
    // Discover NPCs before computing a preview. In particular the map eye
    // cannot reveal a questgiver in a room the player has never entered.
    const primary=hostState.r349Questgiver,fixture=hostState.trainingFixture;
    const candidates=scope==="practice"?(fixture?.id==="quest-basics"&&primary&&primary.id===fixture.npcId?[{npc:primary,kind:"quest"}]:[]):[{npc:primary,kind:"quest"},...(hostState.r414Residents||[hostState.r383Resident].filter(Boolean)).map(npc=>({npc,kind:"resident"}))];
    for(const target of candidates){
      const npc=target.npc;
      if(!npc||target.kind==="resident"&&!npc.active||!r492KnownQuestGiverRoom(npc,worldState,known,exploredCells))continue;
      const resident=target.kind==="resident",key=String(runState.floor),q=resident?runState.r383ResidentContracts?.[npc.contractKey||key]:runState.r349Contracts?.[key];
      if(r492QuestOwnerBlocked(q,npc,resident)||scope==="practice"&&q&&q.stat!=="shrines")continue;
      // An existing target/reward cue at this cell wins; no extra preview needed.
      if(markers.has(npc.x+","+npc.y))continue;
      if(reachable===undefined)reachable=r492ReachableRooms(worldState);
      let plan;try{plan=offerPreview(target,reachable)}catch(_){continue}
      if(plan?.action==="accept")add(npc,"offer");
    }
  }
  return [...markers.values()];
}
function r492FloorDepartureNotice(runState,hostState,worldState){
  if(!runState||runState.tutorialSandbox||runState.tutorial||runState.daily||runState.specialMode)return "";
  const rows=r492CurrentContracts(runState);
  if(!rows.length)return "";
  const reachable=r492ReachableRooms(worldState),entries=rows.map(row=>({row,...r492JournalEntryState(runState,hostState,worldState,row,reachable)}));
  const ready=entries.filter(e=>e.status==="ready"),active=entries.filter(e=>e.status==="active"),unavailable=entries.filter(e=>e.status==="unavailable"),missing=entries.filter(e=>e.status==="giver-missing");
  const notes=[];
  if(ready.length)notes.push(ready.length+" completed quest"+(ready.length===1?" has":"s have")+" unclaimed rewards: "+ready.map(e=>e.row.quest.title+" ("+(e.row.quest.name||"questgiver")+")").join("; ")+".");
  if(active.length)notes.push(active.length+" optional quest"+(active.length===1?" remains":"s remain")+" unfinished.");
  if(unavailable.length)notes.push(unavailable.length+" quest"+(unavailable.length===1?" is":"s are")+" unavailable and will not block your progress.");
  if(missing.length)notes.push(missing.length+" optional quest"+(missing.length===1?" has":"s have")+" an unavailable questgiver; leaving will not block your progress.");
  if(ready.length||active.length)notes.push("Stay on this floor to collect rewards or finish optional quests; leaving the floor ends these opportunities.");
  return notes.join(" ");
}
// Inventory DOM persists across runs. Never carry old quest cards, scroll
// position or expansion state into a new run/floor.
function r492ResetJournalOwner(section,body,button,owner){
  if(section.r492Owner===owner&&section.r492Floor===owner.floor)return false;
  section.r492Owner=owner;section.r492Floor=owner.floor;
  body.hidden=true;body.innerHTML="";body.scrollTop=0;
  button.setAttribute("aria-expanded","false");
  return true;
}
// A dedicated journal reader replaces the equipment content while it is
// open. The parent grid must not auto-place the inventory notice after the
// explicitly positioned layout/footer. Keep the existing modal owner.
function r492SetJournalView(panel,section,body,button){
  if(section.hidden)body.hidden=true;
  const open=!section.hidden&&!body.hidden;
  panel.dataset.r492JournalView=section.hidden?"hidden":open?"journal":"inventory";
  button.setAttribute("aria-expanded",String(open));
  return open;
}
function r492RenderQuestJournal(){
  const panel=UI.inventory?.querySelector(".inventory-panel");if(!panel||!run||!host)return;
  let section=panel.querySelector("#r492-quest-journal");
  if(!section){section=document.createElement("section");section.id="r492-quest-journal";section.className="r492-quest-journal";const button=document.createElement("button");button.id="r492-quest-journal-toggle";button.type="button";button.setAttribute("aria-controls","r492-quest-journal-body");button.setAttribute("aria-expanded","false");const body=document.createElement("div");body.id="r492-quest-journal-body";body.hidden=true;body.tabIndex=0;body.setAttribute("role","region");body.setAttribute("aria-label","Quest journal entries");button.onclick=()=>{body.hidden=!body.hidden;if(body.hidden&&body.contains(document.activeElement))button.focus({preventScroll:true});r492RenderQuestJournal()};section.append(button,body);const notice=panel.querySelector("#inventory-mobile-notice");panel.insertBefore(section,notice||panel.firstChild)}
  const body=section.querySelector("#r492-quest-journal-body"),button=section.querySelector("button");
  r492ResetJournalOwner(section,body,button,run);
  section.hidden=Boolean(run.specialMode||run.daily||run.tutorial&&!run.tutorialSandbox||r493EquipmentPracticeActive(run,host,world));
  const includePreview=r492SetJournalView(panel,section,body,button);
  if(section.hidden)return;
  const scope=r492ContractScope(run),reachable=includePreview&&scope!=="none"?r492ReachableRooms(world):undefined;
  const givers=r492QuestGivers(run,host,world,{includePreview,reachable,exploredCells:explored.get(p1?.id)}),count=r492CurrentContracts(run).length;
  button.textContent=includePreview?"BACK TO EQUIPMENT & INVENTORY":"QUEST JOURNAL · "+count+" UNCLAIMED / "+givers.length+" KNOWN QUESTGIVER"+(givers.length===1?"":"S");
  if(body.hidden)return;
  const rows=r492JournalContracts(run);
  const roomName=id=>Number.isInteger(id)&&id>=0?"Room "+(id+1):"Dungeon passage",currentRoom=p1?W.roomAt(world,p1.x,p1.y):null;
  const owner=run,hostOwner=host;
  const objective=rows.map((row,index)=>{
    const {floor,quest:q,kind}=row,current=floor===run.floor,state=r492JournalEntryState(run,host,world,row,reachable);
    const giver=givers.find(g=>g.quest===q),location=giver&&current&&state.status!=="giver-missing"?" · "+roomName(giver.roomId):"";
    const targets=current&&state.status==="active"?r492ContractGuidance(q,host,world,currentRoom,reachable).map(line=>"<small>"+esc(line)+"</small>").join(""):"";
    const rewardHint=state.status==="ready"?r492RewardClaimHint(p1,q):"";
    const hint=[state.hint,rewardHint].filter(Boolean).map(line=>"<small>"+esc(line)+"</small>").join("");
    const withdraw=state.status==="giver-missing"&&state.progress<state.goal&&!run.tutorialSandbox&&!run.tutorial?'<button type="button" data-orphan-withdraw="'+index+'">Withdraw quest (no reward)</button>':"";
    return `<article class="r492-quest-card" data-quest-status="${state.status}"><strong>${esc(q.title)}</strong><span class="r492-quest-status">${esc(state.label)}</span><p>${esc(q.task)}</p><progress max="${state.goal}" value="${state.progress}" aria-label="Quest progress"></progress><small>${state.progress}/${state.goal} · Floor ${floor} · ${esc(q.name)} (${esc(kind)})${esc(location)}</small><small>${state.status==="withdrawn"?"No reward earned":"Reward: "+Math.max(0,Number(q.gold)||0)+" Gold"+(q.reward?.name?" · "+esc(q.reward.name):"")}</small>${targets}${hint}${withdraw}</article>`
  }).join("");
  const directory=givers.map(g=>{
    const offer=g.preview?.action==="accept"?g.preview.quest:null;
    const status=g.practiceInvalid?"Practice quest record unavailable — restart this lesson":g.ownerBlocked?"This slot belongs to a different questgiver — see accepted quests":g.previewFailed?"Speak in person":g.quest&&!g.preview?"Existing contract belongs to an unavailable questgiver":offer?"Available: "+offer.title:g.preview?.action==="none"?"No suitable quest remaining":g.preview?.action==="claim"?"Return to claim reward":g.preview?.action==="unavailable"?(run.tutorialSandbox||run.tutorial?"Practice target unavailable — restart this lesson":"Contract unavailable — speak to withdraw"):g.quest?.claimed?"Reward collected":g.quest?"Contract accepted":"Speak in person";
    return `<article class="r492-quest-giver" data-quest-giver-id="${esc(g.id)}"><strong>${esc(g.name)}</strong><span>${esc(g.kind)} · Floor ${run.floor} · ${esc(roomName(g.roomId))}</span><small>${esc(status)}</small>${offer?' <small>'+esc(offer.task)+' · '+Math.max(0,Number(offer.gold)||0)+' Gold · Speak in person to accept.</small>':""}</article>`
  }).join("");
  const floorObjectives=(host.r492FloorObjectives||[]).map(q=>`<article class="r492-quest-card"><strong>${esc(q.label)}</strong><span>${q.v>=q.t?"COMPLETE":"IN PROGRESS"} · ${Math.min(q.v,q.t)}/${q.t}</span></article>`).join("");
  body.innerHTML='<p>Controller: select controls with Up/Down; focus this reading area and use Left/Right to scroll.</p>'+(scope==="none"?'':'<p>Look for marks at a questgiver’s feet. Stand beside them and move in the arrow’s direction to talk, check progress or collect a reward. The full map marks confirmed offers.</p>')+'<h3>Floor objectives</h3>'+floorObjectives+(scope==="none"?'<p>This practice lesson has no NPC contracts.</p>':'<h3>Accepted quests</h3>' +(objective||'<p>No quests accepted yet. Speak to a questgiver in the dungeon.</p>')+'<h3>Discovered questgivers on this floor</h3>'+(directory||'<p>Explore the floor to discover questgivers.</p>'));
  for(const choice of body.querySelectorAll("[data-orphan-withdraw]"))choice.onclick=()=>{
    const row=rows[Number(choice.dataset.orphanWithdraw)];
    r492WithdrawMissingGiver(row,owner,hostOwner);
    if(run===owner&&host===hostOwner&&mode==="inventory"){r492RenderQuestJournal();body.focus({preventScroll:true})}
  };
}
// The compact quest HUD must not depend on a replacement contract being
// present: a withdrawn follow-up leaves the earlier collected reward intact.
function r492ContractHudRows(runState,hostState){
  const rows=[],scope=r492ContractScope(runState);if(scope==="none")return rows;
  const floor=String(runState.floor),history=scope==="practice"?[]:runState.r382ContractHistory?.[floor]||[];
  for(const [index,past] of history.entries()){
    if(past?.claimed)rows.push({id:"npc-past-"+floor+"-"+index,label:past.title+" — Reward collected",v:1,t:1});
  }
  const contract=runState.r349Contracts?.[floor];
  if(contract&&(scope!=="practice"||contract.stat==="shrines")){
    const present=r492QuestGiverPresent(runState,hostState,{quest:contract,key:floor,kind:"Questgiver"});
    const progress=r349ContractProgress(runState,contract,hostState);
    const status=contract.claimed?(!runState.tutorialSandbox&&present&&!history.length?"Reward collected · Return later to ask about more work":"Reward collected"):!present?"Questgiver unavailable · See quest journal":progress>=contract.goal?"Return to "+contract.name:scope==="practice"&&r492PracticeShrine(hostState,contract)?.active!==true?"Practice target unavailable · Restart this lesson":contract.task+" ("+progress+"/"+contract.goal+")";
    rows.push({id:"npc-contract-"+floor,label:contract.title+" — "+status,v:contract.claimed?1:0,t:1});
  }
  if(scope==="practice")return rows;
  for(const [key,q] of Object.entries(runState.r383ResidentContracts||{})){
    if(!q||!(key===floor||key.startsWith(floor+":")))continue;
    const present=r492QuestGiverPresent(runState,hostState,{quest:q,key,kind:"Sanctuary resident"});
    const progress=r349ContractProgress(runState,q,hostState);
    const status=q.claimed?"Reward collected":!present?"Questgiver unavailable · See quest journal":progress>=q.goal?"Return to "+q.name+" in the Sanctuary":q.task+" ("+progress+"/"+q.goal+")";
    rows.push({id:"npc-resident-"+key,label:q.title+" — "+status,v:q.claimed?1:0,t:1});
  }
  return rows;
}
// The HUD state is still evaluated every sync; only unchanged DOM writes
// are suppressed. Read back the real serialization (entities may normalize).
// The installed Warden decorator updates the same rendered snapshot.
function r492RenderQuestHud(node,markup){
  if(!node)return false;
  const current=String(node.innerHTML||""),cache=node.r492QuestHud;
  if(cache?.base===markup&&cache.rendered===current)return false;
  if(current!==markup)node.innerHTML=markup;
  node.r492QuestHud={base:markup,rendered:String(node.innerHTML||"")};
  return true;
}
function updateQuests(){
  if(!run||!host)return;r492TrackQuestCompletion();const explore=Math.round(PGR.roomCompletion(explored.get(p1?.id)||new Set(),world)*100),objective=SYS.objectiveText(host,run,explore),spec=floorChallengeSpec(),challengeDone=floorChallengeComplete(spec,explore),q=[{id:"main",label:objective,v:host.objective?.complete?1:0,t:1}];
  if(!run.tutorialSandbox&&spec?.challenge){q.push({id:`floor-challenge-${run.floor}`,label:`FLOOR CHALLENGE — ${spec.challengeTitle}: ${spec.challengeDesc}`,v:challengeDone?1:0,t:1});if(challengeDone)floorChallengeReward(spec)}
  if(!run.tutorialSandbox)q.push({id:"games",label:"Rescue 1 C64 game",v:stats.games,t:1},{id:"secrets",label:"Find 2 secret rooms",v:stats.secrets,t:2},{id:"champions",label:"Defeat 2 champions",v:run.stats.champions,t:2});
  const bridge=host.weightBridge;
  if(!run.tutorialSandbox&&bridge?.discovered){
    const stolen=(bridge.stolenItems||[]).reduce((n,row)=>n+Math.max(1,Math.floor(Number(row?.carriedItem?.qty)||1)),0);
    const label=!bridge.crossed
      ?"TRICKSTER BRIDGE — Drop carried items, then cross empty-handed for the far-side cache"
      :!bridge.rebuilt
        ?"TRICKSTER BRIDGE — Shoot the far-side switch to deploy a replacement bridge"
        :!bridge.thiefDefeated
          ?`TRICKSTER BRIDGE — Find and kill the Dungeon Thief${stolen?` · ${stolen} stolen item${stolen===1?"":"s"}`:""}`
          :"TRICKSTER BRIDGE — Dungeon Thief defeated and stolen stash recovered";
    q.splice(1,0,{id:"bridge-trick",label,v:bridge.thiefDefeated?1:0,t:1})
  }
  for(const x of q.slice(1))if(x.v>=x.t&&!questDone.has(x.id)){questDone.add(x.id);score+=350;r492NotifyQuestComplete({title:x.label,detail:"+350 score. Side quests do not add pickup XP."})}
  host.r492FloorObjectives=q.map(x=>({...x}));
  q.push(...r492ContractHudRows(run,host));
  r492RenderQuestHud(UI.quests,q.map(x=>`<div class="${x.v>=x.t?"quest-done":""}">${x.v>=x.t?"✓ ":""}${esc(x.label)} ${x.t>1?`<b>${Math.min(x.v,x.t)}/${x.t}</b>`:""}</div>`).join(""));
}
function awardXP(p,amount,reason){if(!p||!run)return;const r=PGR.gainXP(p,run,amount,reason);if(r.debtPaid)floatText(p.x,p.y,`-${r.debtPaid} XP DEBT`,P.purple);if(r.amount)floatText(p.x,p.y,`+${r.amount} XP`,P.cyan);if(r.discarded&&p._capNoticeFloor!==run.floor){p._capNoticeFloor=run.floor;showToast(`FLOOR ${run.floor} LEVEL CAP ${r.cap}`,"Further XP on this floor is discarded. Descend to raise the cap and continue levelling.","cyan",8000)}if(r.levels.length){const pickupAt=Number(p._ccgPickupAudioAt||0),pickupAge=performance.now()-pickupAt,levelDelay=pickupAt>0&&pickupAge>=0&&pickupAge<240?Math.ceil(260-pickupAge):0;if(levelDelay>0)setTimeout(()=>S.sfx("level"),levelDelay);else S.sfx("level");try{window.dispatchEvent(new CustomEvent("ccg:level-up",{detail:{player:p,levels:[...r.levels],level:p.level,floor:run.floor,reason:String(reason||"")}}))}catch(_){}showToast(`LEVEL ${p.level}`,p.level>=r.cap?`Upgrade earned. Floor ${run.floor} is now capped at Level ${r.cap}. Descend for further progression.`:"Choose a permanent upgrade for this run.","gold",7000);queueLevelChoice(p)}sync()}
function pendingLevelCount(p){return Math.max(0,Math.floor(Number(p?.pendingLevels)||0))}
function rememberPendingLevelChoice(p){if(!p||pendingLevelCount(p)<=0)return false;if(!levelQueue.includes(p))levelQueue.push(p);return true}
function trimLevelQueue(){while(levelQueue.length&&pendingLevelCount(levelQueue[0])<=0)levelQueue.shift();return levelQueue[0]||null}
function queueLevelChoice(p){if(!rememberPendingLevelChoice(p))return false;if(mode==="playing")showNextLevelChoice();return true}
function deferLevelChoice(){const p=trimLevelQueue();if(mode!=="levelup"||!p)return false;const pending=pendingLevelCount(p),index=levelQueue.indexOf(p);if(index>=0)levelQueue.splice(index,1);UI.levelUp.classList.add("hidden");mode="playing";input.clear();r491ResumeLevelAudio();focusGameplayKeyboard();showToast("LEVEL-UP SAVED",pending===1?"Spend your unused upgrade from Items, Pause or the XP panel.":`${pending} upgrades saved. Open Items, Pause or the XP panel.`,"gold",6500);sync();return true}
function reopenPendingLevelChoice(p=p1){if(!rememberPendingLevelChoice(p))return false;if(mode==="playing"){showNextLevelChoice();return true}if(mode==="levelup"){UI.levelUp?.classList.remove("hidden");return true}return false}
// R415: concise stat cards display the actual attribute increment and its
// immediate benefit, while keeping the complete rules available to assistive
// technology and the existing skill application owner.
function r415LevelCard(p,s){
  const id=String(s?.id||"").replace(/^v142-stat-/,"");
  const now=Math.max(5,Math.floor(Number(p?.rpgStats?.[id])||5)),next=now+1;
  const data={
    might:["MIGHT","MGT",Math.floor((next-5)/2)>Math.floor((now-5)/2)?"+1 weapon damage":"Next damage bonus at "+(next+1),"blade"],
    vitality:["VITALITY","VIT","+1 max health · heal 1","heart"],
    agility:["AGILITY","AGI","3% lower movement delay","wing"],
    endurance:["ENDURANCE","END","+14 ammo reserve · +1 armour","shield"],
    luck:["LUCK","LCK","Better chest and equipment rolls","gem"],
    arcana:["ARCANA","ARC","Stronger Sigil and alchemy","rune"]
  }[id];
  if(!String(s?.id||"").startsWith("v142-stat-")||!data)return {name:String(s?.name||"Upgrade"),short:"",change:"",benefit:String(s?.desc||""),art:"rune",milestone:"",id:"legacy"};
  const milestone=next===10&&!p?.v142R23BuildMilestones?.[id]?({vitality:"+2 extra max health · heal 2",agility:"Extra movement bonus · +1 dash damage",endurance:"+40 extra ammo · +2 armour",arcana:"+1 sight · Ward recharge ≤18s"}[id]||""):"";
  return {name:data[0],short:data[1],change:now+" → "+next,benefit:data[2],art:data[3],milestone,id};
}
function r415LevelArt(kind){
  const shapes={blade:'<path d="M10 26 26 6l-3 10L13 29m-7-9 13 10M5 31l5-6"/>',heart:'<path d="M16 29C10 24 3 18 3 11c0-8 10-10 13-2 4-8 13-6 13 2 0 7-7 13-13 18Z"/>',wing:'<path d="m5 26 6-15L27 4l-7 11 7-2-9 10-13 3Zm6-5 9-6"/>',shield:'<path d="m16 3 12 5v10c0 7-7 11-12 14C11 29 4 25 4 18V8l12-5Zm0 5v17m-7-9h14"/>',gem:'<path d="m16 3 12 10-12 19L4 13 16 3ZM4 13h24M16 3 12 13l4 19 4-19-4-10"/>',rune:'<path d="M16 3 4 17l12 14 12-14L16 3Zm0 0v28M4 17h24"/> '};
  return '<svg viewBox="0 0 34 34" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">'+(shapes[kind]||shapes.rune)+'</svg>';
}
// Recover the existing audio session from the trusted modal action, without
// ever turning a player's deliberately disabled sound back on.
function r491ResumeLevelAudio(){if(S.isEnabled?.()){try{Promise.resolve(S.start()).catch(()=>{});S.startMusic?.()}catch(_){}}}
function showNextLevelChoice(){const p=trimLevelQueue();if(!p||mode==="levelup")return;const pending=pendingLevelCount(p);mode="levelup";input.clear();const choices=PGR.skillChoices(p);UI.levelCopy.textContent=`LEVEL ${p.level||1} · ${pending} ${pending===1?"POINT":"POINTS"} AVAILABLE · Choose one attribute`;UI.levelChoices.innerHTML="";for(const s of choices){const b=document.createElement("button"),card=r415LevelCard(p,s);b.type="button";b.className="r415-stat-card";b.dataset.attribute=card.id;b.title=s.desc;b.setAttribute("aria-label",s.name+". "+s.desc);b.innerHTML=`<span class="r415-stat-art">${r415LevelArt(card.art)}</span><b>${esc(card.name)}</b><span class="r415-stat-change">${esc(card.change||card.short)}</span><span class="r415-stat-benefit">${esc(card.benefit)}</span>${card.milestone?`<span class="r415-stat-milestone">SPECIALISATION · ${esc(card.milestone)}</span>`:""}`;b.addEventListener("click",()=>{const chosen=PGR.applySkill(p,s.id);if(!chosen)return;showToast(chosen.name,chosen.desc,"green");if(pendingLevelCount(p)<=0){const index=levelQueue.indexOf(p);if(index>=0)levelQueue.splice(index,1)}UI.levelUp.classList.add("hidden");mode="playing";input.clear();r491ResumeLevelAudio();focusGameplayKeyboard();sync();if(trimLevelQueue())setTimeout(showNextLevelChoice,120)});UI.levelChoices.appendChild(b)}UI.levelUp.classList.remove("hidden");UI.levelChoices.querySelector("button")?.focus({preventScroll:true})}

// R297: a single merchant view layered on the canonical shop owner.
// All active runs, including tutorial sandboxes, use their own Gold balance.
let r297ShopTab="buy";
function r297MerchantUsesGold(){
  return Boolean(run);
}
function r297MerchantGoldPrice(shop){return 2+Math.max(0,Math.floor(Number(shop?.goldPurchases)||0))}
function r297NormalMerchant(shop){return Boolean(shop&&!shop.v142Alchemist&&!String(shop.title||"").toUpperCase().includes("ALCHEMIST"))}
function r297MerchantStatus(title,copy,tone="green"){
  showToast(title,copy,tone,6500);
  window.CCGLostSizzlerV142R55ShopFeedback?.setStatus?.(title,copy,tone,"merchant-transaction");
}
function r494RenderMerchantCoach(root,shop,practice){
  if(!practice)return;
  const progress=r494MerchantPracticeProgress(practice),next=progress.next;
  const target=()=>{
    if(!next)return document.getElementById("shop-close");
    if(r297ShopTab!==next.tab)return root.querySelector('[data-merchant-tab="'+next.tab+'"]');
    if(next.tab==="sell")return root.querySelector('[data-r494-sale-kind="potion"] .r345-sell-action');
    return root.querySelector('[data-shop-buy="'+next.kind+'"]');
  };
  // Keep all actual shop categories visible for learning. Wrong transactions
  // in the sandbox are disabled until they are the required action.
  for(const b of root.querySelectorAll("[data-shop-buy]")){
    if(!next||next.tab==="sell"||b.dataset.shopBuy!==next.kind){b.disabled=true;b.title="Complete the highlighted practice step first."}
  }
  const action=target();action?.classList.add("r494-merchant-action");
  const panel=document.createElement("section");panel.className="r494-merchant-coach";panel.setAttribute("aria-label","Merchant practice progress");
  panel.innerHTML=`<div role="status" aria-live="polite"><strong>Merchant practice · ${progress.completed}/3 complete</strong></div><ol>${progress.steps.map((step,i)=>`<li class="${i<progress.completed?"done":i===progress.completed?"current":""}"${i===progress.completed?' aria-current="step"':""}>${i<progress.completed?"✓":i===progress.completed?"➤":"○"} ${esc(step.label)}</li>`).join("")}</ol><p>${next?"Trade with practice Gold. Follow the highlighted action.":"All three trades complete. Return to the game to continue."}</p><button type="button" class="primary r494-merchant-next">${esc(next?(r297ShopTab===next.tab?next.label:"Go to "+next.tab.toUpperCase()+" — "+next.label):"Return to game")}</button>`;
  root.prepend(panel);
  const button=panel.querySelector("button");
  if(!action||action.disabled){button.disabled=true;panel.querySelector("p").textContent="The required trade is unavailable. Restart this lesson if necessary.";return}
  button.onclick=()=>{
    if(mode!=="shop"||activeShop!==shop)return;
    const current=target();if(!current||current.disabled)return;
    current.click();if(next)requestAnimationFrame(()=>{if(mode==="shop"&&activeShop===shop)root.querySelector(".r494-merchant-next")?.focus({preventScroll:true})})
  };
}
function r297RenderMerchantTabs(){
  if(!UI.shopItems)return;
  if(!activeShop||!p1||!run)return;
  const root=UI.shopItems,shop=activeShop,player=p1,practice=r494MerchantPractice(run,host,shop);
  document.getElementById("shop-close")?.classList.remove("r494-merchant-action");
  const wallet=UI.shopScore?.parentElement;if(wallet?.firstChild)wallet.firstChild.textContent="GOLD ";
  UI.shopScore.textContent=String(PGR.merchantGoldBalance(run));
  const next=UI.shopNextPrice?.parentElement;if(next?.firstChild)next.firstChild.textContent="NEXT GOLD PRICE ";
  UI.shopNextPrice.textContent=String(r297MerchantGoldPrice(shop));
  if(!r297NormalMerchant(shop)){UI.shopCopy.textContent="Distil Ward-Break Charges with Essence. Other stock is purchased with Gold.";return}
  const profile=PGR.portableMerchantProfile(run,shop);UI.shopCopy.textContent=[profile.label,shop.stage7Interaction?.text,"Trade with Gold. Sales never increase Score."].filter(Boolean).join(" · ");
  const nav=document.createElement("div");nav.className="menu-buttons r345-merchant-tabs";nav.setAttribute("aria-label","Merchant sections");
  for(const [key,name] of [["buy","BUY"],["sell","SELL"],["upgrade","UPGRADE"]]){
    const b=document.createElement("button");b.type="button";b.textContent=name;b.dataset.merchantTab=key;b.setAttribute("aria-pressed",String(r297ShopTab===key));b.classList.toggle("primary",r297ShopTab===key);
    b.addEventListener("click",()=>{if(mode!=="shop"||activeShop!==shop)return;r297ShopTab=key;renderShop();UI.shopItems.querySelector('[data-merchant-tab="'+key+'"]')?.focus?.({preventScroll:true})});
    nav.appendChild(b);
  }
  root.dataset.r345Tab=r297ShopTab;root.prepend(nav);
  for(const card of root.querySelectorAll(".shop-item")){
    const b=card.querySelector("[data-shop-buy]"),key=b?.dataset.shopBuy;if(!key)continue;
    const upgrade=["inventorySlot","weapon","magicSack"].includes(key);
    if(r297ShopTab==="sell"||(r297ShopTab==="upgrade")!==upgrade)card.remove();
  }
  if(r297ShopTab!=="sell"){r494RenderMerchantCoach(root,shop,practice);return;}
  const list=document.createElement("div");list.className="r297-merchant-sale-list";
  let count=0;
  for(const [index,item] of (player.inventory||[]).entries()){
    const q=PGR.merchantQuote(player,index,1);if(!q||(Number(run.floor)===7&&item.kind==="torch"))continue;count++;
    const card=document.createElement("article");card.className="shop-item";if(practice)card.dataset.r494SaleKind=item.kind;
    const icon=document.createElement("div");icon.className="shop-item-icon";icon.innerHTML=itemIconSVG(item.kind==="wearable"?"armour":item.kind,item.name||item.kind,item);
    const detail=document.createElement("div"),name=document.createElement("h3"),price=document.createElement("span"),sell=document.createElement("button");
    name.textContent=item.name||PGR.inventoryLabel(item);price.className="price";price.textContent=q.unit+" GOLD EACH · "+q.quantity+" HELD";
    const choices=document.createElement("div");choices.className="slot-actions r345-sale-quantity";
    let amount=1;const minus=document.createElement("button"),plus=document.createElement("button"),quantity=document.createElement("span");
    quantity.className="r345-quantity-value";sell.className="r345-sell-action";minus.type=plus.type=sell.type="button";minus.textContent="−";plus.textContent="+";minus.setAttribute("aria-label","Decrease sale quantity");plus.setAttribute("aria-label","Increase sale quantity");
    const refresh=()=>{minus.disabled=amount<=1;plus.disabled=Boolean(practice)||amount>=q.quantity;quantity.textContent=amount+" / "+q.quantity;sell.textContent="SELL "+amount+" · "+(amount*q.unit)+" GOLD";if(practice)sell.disabled=practice.merchantStage!==0||item.kind!=="potion"||amount!==1};
    minus.addEventListener("click",()=>{amount=Math.max(1,amount-1);refresh()});plus.addEventListener("click",()=>{amount=Math.min(q.quantity,amount+1);refresh()});
    sell.addEventListener("click",()=>{
      if(mode!=="shop"||activeShop!==shop||p1!==player)return;
      const current=r494MerchantPractice(run,host,shop);if(current&&(current.merchantStage!==0||item.kind!=="potion"||amount!==1)){r297MerchantStatus("PRACTICE STEP","Follow the highlighted trade first.","cyan");return}
      const quote={...q,amount,proceeds:q.unit*amount},result=PGR.merchantSell(run,player,quote);
      if(!result){r297MerchantStatus("SALE BLOCKED","The item or quantity changed. Select it again.","red");renderShop();return}
      if(host)host.revision++;if(run?.tutorialSandbox&&host?.trainingFixture)noteTrainingMerchant(run,host,shop,"sell",result.kind,result.quantity);S.sfx("pickup");r297MerchantStatus("ITEM SOLD",result.quantity+" × "+result.name+" · +"+result.proceeds+" Gold");
      renderShop();sync();UI.shopItems.querySelector('[data-merchant-tab="sell"]')?.focus?.({preventScroll:true})
    });
    refresh();choices.append(minus,quantity,plus);detail.append(name,price,choices,sell);card.append(icon,detail);list.append(card);
  }
  if(!count){const empty=document.createElement("p");empty.textContent="No eligible items to sell. Equipped items, quest items and Floor 7 torch reserves are protected.";list.append(empty)}
  root.append(list);r494RenderMerchantCoach(root,shop,practice);
}
function r397MerchantPortraitKind(shop){
  if(shop?.v142Alchemist||String(shop?.title||"").toUpperCase().includes("ALCHEMIST"))return "alchemist";
  if(shop?.shopType==="hidden")return "hidden";
  return "supply";
}
function shopScorePrice(shop){return 1000*(2**Math.max(0,Math.floor(Number(shop?.scorePurchases)||0)))}
function renderShop(){if(!activeShop||!p1||!UI.shopItems)return;delete UI.shopItems.dataset.r345Tab;const artefacts=PGR.inventoryKindCount(p1,"artefact"),price=shopScorePrice(activeShop),sold=activeShop.sold||{},inventoryFull=PGR.inventoryCapacity(p1)>=C.player.inventorySlots,stage7=window.CCGLostSizzlerV142Stage7NpcMerchant?.describeShop?.(activeShop),isAlchemist=Boolean(activeShop.v142Alchemist||String(activeShop.title||"").includes("ALCHEMIST"));UI.shopTitle.textContent=stage7?.heading||activeShop.title||"DUNGEON SUPPLY SHOP";if(UI.shopTitle.parentElement?.dataset)UI.shopTitle.parentElement.dataset.r397Portrait=r397MerchantPortraitKind(activeShop);UI.shopCopy.textContent=stage7?.copy||(activeShop.shopType==="hidden"?"You found the hidden floor trader. Purchase supplies with Gold.":"Entrance supply desk. Purchase supplies with Gold.");UI.shopScore.textContent=pad(score);UI.shopArtefacts.textContent=String(artefacts);UI.shopNextPrice.textContent=String(price);const goldMerchant=r297MerchantUsesGold(),currency=goldMerchant?"GOLD":"SCORE",stockPrice=goldMerchant?r297MerchantGoldPrice(activeShop):price;const defs=[
  ...(isAlchemist?[{id:"banishment",name:"BANISHMENT FLASK · ESSENCE",kind:"banishment",price:`${Math.max(1,Math.floor(Number(window.CCGLostSizzlerV142ProceduralOverhaul?.essenceCost?.(p1))||Number(C.stalker.flaskArtefacts)||3))} ESSENCE`,desc:"Distil one Flask from Banishment Essence at an Alchemist. Score and Gold are unchanged.",sold:false}]:[]),
  {id:"potion",name:"RESTORATION POTION",kind:"potion",price:`${stockPrice} ${currency}`,desc:"Adds one restoration potion.",sold:false},
  {id:"torch",name:"FLAMING TORCH",kind:"torch",price:`${stockPrice} ${currency}`,desc:"Adds one spare torch.",sold:false},
  {id:"teleport",name:"TELEPORT SPELL",kind:"teleport",price:`${stockPrice} ${currency}`,desc:"Adds one safe-room teleport spell.",sold:false},
  ...(goldMerchant&&r297NormalMerchant(activeShop)?PGR.portableMerchantProfile(run,activeShop).stock.map(({id})=>{const stock=PGR.portableMerchantStock(run,activeShop,id);return {id,name:PGR.portableSupply(id).name.toUpperCase(),kind:id,price:`${stockPrice} GOLD`,desc:itemHelp(id)+(stock?.remaining==null?" · REGULAR STOCK":" · "+stock.remaining+" REMAINING"),sold:stock?.remaining===0}}):[]),
  ...(goldMerchant&&r297NormalMerchant(activeShop)?[{id:"magicSack",name:"MAGIC SACK · STACK UPGRADE",kind:"magicSack",price:`${PGR.merchantSackPrice(p1)} GOLD`,desc:"Larger stacks; consolidates your pack. Max 3 sacks.",sold:PGR.magicSackTier(p1)>=3,maxed:PGR.magicSackTier(p1)>=3}]:[]),
  {id:"inventorySlot",name:"INVENTORY SLOT",kind:"inventorySlot",price:`${stockPrice} ${currency}`,desc:`Unlocks one inventory slot (max ${C.player.inventorySlots}).`,sold:inventoryFull,maxed:inventoryFull},
  {id:"ammo",name:"AMMO CRATE",kind:"ammo",price:`${stockPrice} ${currency}`,desc:"Restores up to 50 ammo.",sold:false},
  {id:"armour",name:"ARMOUR REPAIR",kind:"armour",price:`${stockPrice} ${currency}`,desc:"Restores 3 armour, up to your current armour limit.",sold:false},
  {id:"weapon",name:"WEAPON CACHE",kind:"weapon",price:`${stockPrice} ${currency}`,desc:"Rolls a fresh weapon scaled to this floor. Repeat purchases are allowed.",sold:false}];
  UI.shopItems.innerHTML=defs.map(d=>`<article class="shop-item ${d.sold?"sold":""}"><div class="shop-item-icon">${itemIconSVG(d.kind,d.name)}</div><div><h3>${esc(d.name)}</h3><span class="price">${esc(d.price)}</span><p>${esc(d.desc)}</p><button data-shop-buy="${d.id}" ${d.sold?"disabled":""}>${d.maxed?"MAXIMUM REACHED":d.sold?"SOLD / TRADED":"BUY / TRADE"}</button></div></article>`).join("");UI.shopItems.querySelectorAll?.("[data-shop-buy]").forEach(b=>b.addEventListener("click",()=>buyShopItem(b.dataset.shopBuy)));r297RenderMerchantTabs()}
function openShop(shop,p=p1){if(!shop?.active||!p||!UI.shop)return false;activeShop=shop;r297ShopTab="buy";try{const stage7=window.CCGLostSizzlerV142Stage7NpcMerchant;stage7?.enterShop?.(shop,stage7.contextFor?.(world,run,shop)||{})}catch(_){}mode="shop";input.clear();renderShop();UI.shop.classList.remove("hidden");requestAnimationFrame(()=>{const first=UI.shopItems?.querySelector?.("[data-shop-buy]:not([disabled])")||UI.shopItems?.querySelector?.("[data-merchant-tab]")||$("shop-close");first?.focus?.({preventScroll:true})});S.sfx("shrine");return true}
function closeShop(){UI.shop?.classList.add("hidden");activeShop=null;if(mode==="shop")mode="playing";try{focusGameplayKeyboard()}catch(_){}sync()}
function buyShopItem(id){
  if(!activeShop||!p1)return false;
  const practice=r494MerchantPractice(run,host,activeShop);if(practice&&!((practice.merchantStage===1&&id==="potion")||(practice.merchantStage===2&&id==="magicSack"))){r297MerchantStatus("PRACTICE STEP","Complete the highlighted trade before spending practice Gold.","cyan");return false}
  activeShop.sold=activeShop.sold||{};
  if(id==="banishmentScore"){showToast("ESSENCE ONLY","Banishment Flasks are distilled from Essence. Score cannot buy them.","cyan",5200);return false}
  if(id==="banishment"){
    const isAlchemist=Boolean(activeShop?.v142Alchemist||String(activeShop?.title||"").includes("ALCHEMIST"));
    if(!isAlchemist){showToast("ALCHEMIST REQUIRED","Banishment Flasks can only be distilled from Essence at a Banishment Alchemist.","cyan",5200);return false}
    const bridge=window.CCGLostSizzlerV142ArtefactShopStability;
    if(typeof bridge?.tradeArtefactsForFlask==="function")return bridge.tradeArtefactsForFlask();
    const need=Math.max(1,Math.floor(Number(window.CCGLostSizzlerV142ProceduralOverhaul?.essenceCost?.(p1))||Number(C.stalker.flaskArtefacts)||3));
    const have=Math.max(0,Math.floor(Number(p1.banishmentEssence)||0));
    if(have<need){showToast("NOT ENOUGH BANISHMENT ESSENCE",`The Alchemist requires ${need} Essence. Your Vessel currently holds ${have}.`,"red",6500);return false}
    if(!PGR.inventoryCanAdd(p1,{kind:"banishment"})){showToast("INVENTORY FULL","Free a slot or make room in an existing Banishment stack before distilling a Flask.","red",6500);return false}
    p1.banishmentEssence=have-need;PGR.inventoryAdd(p1,{kind:"banishment",name:"Banishment Flask",short:"BANISH"});
    S.sfx("shrine");showToast("BANISHMENT FLASK DISTILLED",`${need} Essence consumed. Exactly one Banishment Flask has been added; Score is unchanged.`,"gold",8000);
    host.revision++;renderShop();sync();return true
  }
  if(PGR.portableSupply(id)){
    if(!r297MerchantUsesGold()||!r297NormalMerchant(activeShop))return false;
    const stock=PGR.portableMerchantStock(run,activeShop,id);
    if(!stock||stock.remaining===0){r297MerchantStatus("SUPPLY UNAVAILABLE","This merchant does not have any of that item remaining.","cyan");return false}
    const result=PGR.buyPortableSupply(run,p1,activeShop,id);
    if(!result){r297MerchantStatus("SUPPLY PURCHASE BLOCKED","Not enough Gold or inventory capacity for this supply.","red");return false}
    host.revision++;S.sfx("pickup");try{window.CCGLostSizzlerV142Stage7NpcMerchant?.noteTransaction?.(activeShop,id)}catch(_){}r297MerchantStatus("SUPPLY PURCHASED",result.name+" · "+result.price+" Gold paid.");renderShop();sync();return true
  }
  if(id==="magicSack"){if(!r297MerchantUsesGold()||!r297NormalMerchant(activeShop))return false;const result=PGR.merchantBuySack(run,p1);if(!result){r297MerchantStatus("MAGIC SACK UNAVAILABLE",PGR.magicSackTier(p1)>=3?"Maximum +3 stack bonus reached.":"Not enough Gold.","red");return false}host.revision++;if(run?.tutorialSandbox&&host?.trainingFixture)noteTrainingMerchant(run,host,activeShop,"buy","magicSack");S.sfx("pickup");r297MerchantStatus("MAGIC SACK PURCHASED","Stack bonus +"+result.tier+" · "+result.price+" Gold paid.");renderShop();sync();return true}
  {if(!["potion","torch","teleport","inventorySlot","ammo","armour","weapon"].includes(id))return false;const goldMerchant=r297MerchantUsesGold(),price=goldMerchant?r297MerchantGoldPrice(activeShop):shopScorePrice(activeShop);if(id==="inventorySlot"&&PGR.inventoryCapacity(p1)>=C.player.inventorySlots){showToast("INVENTORY FULLY EXPANDED",`All ${C.player.inventorySlots} inventory slots are already open.`,"cyan",5200);return false}if((goldMerchant?PGR.merchantGoldBalance(run):score)<price){const currency=goldMerchant?"Gold":"Score";showToast("NOT ENOUGH "+currency.toUpperCase(),`${id.toUpperCase()} costs ${price.toLocaleString()} ${currency}.`,"red",6000);return false}if(["potion","torch","teleport"].includes(id)&&!PGR.inventoryCanAdd(p1,{kind:id})){showToast("INVENTORY FULL",`The ${id} cannot fit under its stack rule. Free or expand a slot.`,"red",6000);return false}if(id==="ammo"&&p1.mana>=p1.maxMana||id==="armour"&&p1.armor>=(PGR.armourCap?.(p1)||12)){showToast("ALREADY FULL","No purchase was necessary.","cyan");return false}if(goldMerchant)run.gold=PGR.merchantGoldBalance(run)-price;else score-=price;let boughtName=id.toUpperCase();if(id==="potion"){PGR.inventoryAdd(p1,{kind:"potion",name:"Restoration Potion",short:"POTION"});boughtName="Restoration Potion"}else if(id==="torch"){PGR.inventoryAdd(p1,{kind:"torch",name:"Flaming Torch",short:"TORCH"});boughtName="Flaming Torch"}else if(id==="teleport"){PGR.inventoryAdd(p1,{kind:"teleport",name:"Teleport Spell",short:"WARP"});boughtName="Teleport Spell"}else if(id==="inventorySlot"){p1.inventorySlots=Math.min(C.player.inventorySlots,PGR.inventoryCapacity(p1)+1);boughtName=`Inventory Expansion (${p1.inventorySlots} slots)`}else if(id==="ammo"){const before=p1.mana;p1.mana=Math.min(p1.maxMana,p1.mana+50);p1.ammoFlashMs=C.player.ammoFlashMs;boughtName=`Ammo Crate (+${p1.mana-before})`}else if(id==="armour"){const before=p1.armor||0,cap=PGR.armourCap?.(p1)||12;p1.armor=Math.min(cap,before+3);boughtName=`Armour Repair (+${p1.armor-before})`}else if(id==="weapon"){const w=PGR.generateWeapon(6+(run.floor||1)*2,run.floor||1,Math.random,.08);equipWeapon(p1,w);boughtName="Weapon Cache"}else return false;if(goldMerchant){activeShop.goldPurchases=(activeShop.goldPurchases||0)+1;if(run?.tutorialSandbox&&host?.trainingFixture)noteTrainingMerchant(run,host,activeShop,"buy",id)}else activeShop.scorePurchases=(activeShop.scorePurchases||0)+1;S.sfx("pickup");showToast("SHOP PURCHASE",`${boughtName} purchased for ${price.toLocaleString()} ${goldMerchant?"Gold":"score"}.`,"green",7500)}host.revision++;try{window.CCGLostSizzlerV142Stage7NpcMerchant?.noteTransaction?.(activeShop,id)}catch(_){}renderShop();sync();return true}

function itemInfoDetails(it){
  if(!it)return{name:"EMPTY SLOT",kind:"empty",desc:"Free inventory slot.",why:"Nothing is being carried here."};const name=PGR.inventoryLabel(it),kind=inventoryVisualKind(it),desc=itemHelp(it.kind),why=it.kind==="artefact"?`BANISHMENT ESSENCE: current runs store this in the Vessel instead of a slot. Distil the current Essence cost at a Banishment Alchemist for one Flask; Score cannot buy it.`:it.kind==="torch"?`TORCHES MATTER: Q is always Torch. Current stack limit: ${PGR.stackLimit({kind:"torch"},p1)} per slot.`:it.kind==="banishment"?`BANISHMENT MATTERS: Q never consumes it. Move within ${C.stalker.banishPromptDistance||8} tiles of a Death Stalker or Count Veyr and use the flashing B prompt.`:it.kind==="potion"?`POTIONS MATTER: current stack limit is ${PGR.stackLimit({kind:"potion"},p1)} per slot. Press E for a fast heal without opening this screen.`:it.kind==="teleport"?`TELEPORT MATTERS: current stack limit is ${PGR.stackLimit({kind:"teleport"},p1)} per slot. Press R to cast outside sealed challenge rooms.`:it.kind==="mapReveal"?`MAP REVEALS MATTER: current stack limit is ${PGR.stackLimit({kind:"mapReveal"},p1)} per slot. Use from TAB to reveal the current floor.`:`This item occupies one of ${PGR.inventoryCapacity(p1)} current slots. The late-game weight bridge still requires the entire inventory to be empty.`;return{name,kind,desc,why}
}
function showItemInfo(index){const it=p1?.inventory?.[index];if(!it||!UI.itemInfo)return;const d=itemInfoDetails(it);UI.itemInfoTitle.textContent=d.name;UI.itemInfoIcon.innerHTML=itemIconSVG(d.kind,d.name,it);UI.itemInfoText.innerHTML=`<p>${esc(d.desc)}</p><h3>WHY IT MATTERS</h3><p>${esc(d.why)}</p>`;UI.itemInfo.classList.remove("hidden")}
function hideItemInfo(){UI.itemInfo?.classList.add("hidden")}
let dossierFocusName="";
function renderNamedDossier(){if(!UI.namedDossierList)return;const dossier=PGR.readDossier();UI.namedDossierList.innerHTML=C.followerElites.map(f=>{const row=dossier[f.name]||{encounters:0,defeats:0},freed=(row.defeats||0)>0,seen=(row.encounters||0)>0||freed,state=freed?"FREED FROM THE DUNGEON":seen?"ENCOUNTERED":"NOT ENCOUNTERED",focus=dossierFocusName===f.name?" focused":"",portrait=OVERRIDES.images?.namedEnemies?.[f.name]||f.avatar||C.logoFallback;return `<article class="dossier-entry ${freed?"freed":seen?"encountered":"unknown"}${focus}"><img src="${esc(portrait)}" alt="${esc(f.name)}"><div><b>${esc(f.name)}</b><span class="dossier-type">${esc(f.kind.toUpperCase())} • ARM ${f.armor||0} • TORCH CARRIER</span><span class="dossier-state">${state}</span><div class="dossier-stats"><span class="dossier-stat"><span>ENCOUNTERS</span><strong>${row.encounters||0}</strong></span><span class="dossier-stat"><span>FREED</span><strong>${row.defeats||0}</strong></span></div><p class="dossier-trait"><strong>STRENGTH:</strong> ${esc(f.strength||"Adaptive combat behaviour.")}</p><p class="dossier-trait weakness"><strong>WEAKNESS:</strong> ${esc(f.weakness||"No confirmed weakness.")}</p>${freed?`<p class="dossier-lore">You did not kill ${esc(f.name)}. Breaking the dungeon corruption freed them from its control.</p>`:""}</div></article>`}).join("");if(dossierFocusName)setTimeout(()=>UI.namedDossierList?.querySelector?.(".focused")?.scrollIntoView?.({block:"center"}),40)}
function showNamedDossier(name="",pauseRun=true){dossierFocusName=typeof name==="string"?name:"";renderNamedDossier();UI.namedDossier?.classList.remove("hidden");if(pauseRun&&mode==="playing"){mode="dossier";input.clear()}}
function hideNamedDossier(){UI.namedDossier?.classList.add("hidden");dossierFocusName="";if(mode==="dossier")mode="playing"}
function inventoryUnavailableNotice(title,text,tone="cyan"){const notice=$("inventory-mobile-notice");if(notice){notice.textContent=`${title}: ${text}`;notice.className=`inventory-mobile-notice ${tone}`}showToast(title,text,tone,6000)}
function r505UpgradeButton(id,available){
  const button=document.getElementById(id);
  if(!button)return;
  const count=available?pendingLevelCount(p1):0;
  button.classList.toggle("hidden",!count);
  button.disabled=!count;
  button.textContent=count===1?"SPEND 1 UPGRADE POINT":"SPEND "+count+" UPGRADE POINTS";
}
function renderInventoryPanel(){if(!p1)return;PGR.compactInventory?.(p1);r492RenderQuestJournal();
  r505UpgradeButton("inventory-upgrades",true);
  const explore=Math.round(PGR.roomCompletion(explored.get(p1.id)||new Set(),world)*100),weapon=p1.weapon||baseWeapon(),clue=run.torchClueSeen&&Array.isArray(run.torchSequence)?`<small class="clue-log">CLUE LOG • FADED BLOOD: ${run.torchSequence.join(" → ")}</small>`:"";
  if(UI.inventoryObjective)UI.inventoryObjective.innerHTML=`<b>CURRENT OBJECTIVE</b><span>${esc(SYS.objectiveText(host,run,explore))}</span><small>${esc(PGR.floorInfo(run).name)}${run.modifier?` • ${esc(run.modifier.name)}`:""}</small>${clue}`;
  const cap=PGR.floorLevelCap(run),atCap=p1.level>=cap,load=document.getElementById("inventory-loadout");if(load)load.innerHTML=`<b>PLAYER STATUS</b><span>LV ${p1.level}/${cap} FLOOR CAP • HP ${p1.health}/${p1.maxHealth} • ARM ${p1.armor} • AMMO ${p1.mana}/${p1.maxMana} • EARNED XP ${p1.totalXp||0} • ${atCap?"XP STOPPED AT CAP":`LEVEL XP ${p1.xp}/${PGR.xpNeed(p1.level)}`}</span><small>${esc(weapon.displayName||weapon.name)} • MAP ${explore}% • ${p1.torchMs>0?`TORCH ${Math.ceil(p1.torchMs/1000)}s`:"NO ACTIVE TORCH"}</small>`;
  const currentSlots=PGR.inventoryCapacity(p1);UI.inventoryList.innerHTML=Array.from({length:C.player.inventorySlots},(_,i)=>{const locked=i>=currentSlots,it=locked?null:p1.inventory?.[i],kind=inventoryVisualKind(it),usable=it&&(["potion","torch","teleport","banishment","mapReveal"].includes(it.kind)||Boolean(PGR.portableSupply(it.kind)));return `<div class="inventory-slot ${locked?"locked":it?"filled":"empty"}"${locked?' aria-disabled="true"':""}><div class="inventory-slot-icon">${locked?`<span class="locked-slot-mark" aria-hidden="true">×</span>`:it?itemIconSVG(kind,PGR.inventoryLabel(it),it):`<span class="empty-slot-mark">${i+1}</span>`}</div><div class="inventory-slot-copy"><b>SLOT ${i+1}${locked?" · LOCKED":""}</b><span>${locked?"BUY AT SHOPS":esc(it?PGR.inventoryLabel(it):"EMPTY")}</span>${locked?"<small>Purchase an Inventory Slot expansion at a dungeon shop to unlock this position.</small>":it?`<small>${esc(itemHelp(it.kind))}</small><div class="slot-actions">${usable?`<button data-use="${i}">USE</button>`:""}<button data-info="${i}">INFO</button><button data-drop="${i}">DROP</button></div>`:"<small>Free inventory slot.</small>"}</div></div>`}).join("");
  const guide=document.getElementById("inventory-guide");if(guide)guide.innerHTML=guideDefinitions().map(r=>`<div class="inventory-guide-entry"><div class="inventory-guide-icon">${itemIconSVG(r.kind,r.name)}</div><div><b>${esc(r.name)}</b><span>${esc(r.desc)}</span></div></div>`).join("");
  UI.inventoryList.querySelectorAll?.("[data-use]").forEach(b=>b.addEventListener("click",()=>useInventorySlot(p1,Number(b.dataset.use))));UI.inventoryList.querySelectorAll?.("[data-info]").forEach(b=>b.addEventListener("click",()=>showItemInfo(Number(b.dataset.info))));UI.inventoryList.querySelectorAll?.("[data-drop]").forEach(b=>b.addEventListener("click",()=>dropInventorySlot(p1,Number(b.dataset.drop))));UI.inventoryList.querySelectorAll?.(".inventory-slot.locked").forEach(slot=>slot.addEventListener("click",()=>inventoryUnavailableNotice("INVENTORY SLOT LOCKED","Buy an Inventory Slot expansion at a dungeon shop to unlock this position.","red")));UI.inventoryList.querySelectorAll?.(".inventory-slot.empty").forEach(slot=>slot.addEventListener("click",()=>inventoryUnavailableNotice("EMPTY INVENTORY SLOT","You do not currently have an item stored in this slot.","cyan")))
}
function toggleInventory(){if(!p1)return;if(!UI.inventory.classList.contains("hidden")){UI.inventory.classList.add("hidden");if(mode==="inventory")mode="playing";return}renderInventoryPanel();UI.inventory.classList.remove("hidden");if(mode==="playing")mode="inventory"}
function checkMapRewards(p){if(!host?.mapRewards)return;const pct=PGR.roomCompletion(explored.get(p.id)||new Set(),world);for(const [mark,key,bonus] of [[.75,"r75",180],[.90,"r90",280],[1,"r100",500]])if(pct>=mark&&!host.mapRewards[key]){host.mapRewards[key]=true;score+=bonus;showToast(`${Math.round(mark*100)}% FLOOR MAPPED`,`${mark===1?"Every ordinary room has been charted. Excellent nosiness.":"Exploration milestone reached."} +${bonus} score; entering rooms grants no XP.`,"cyan")}}
function bankClearedFloorProgress(){
  const floorNo=Number(run?.floor||1),firstBank=Number(run?.v142BankedFloor||0)!==floorNo;
  if(firstBank){const collection=PGR.bankFloor(run);run.v142BankedFloor=floorNo;return collection}
  const hasNewProgress=Number(run?.floorXP||0)>0||(Array.isArray(run?.floorGames)&&run.floorGames.length>0);
  if(!hasNewProgress)return PGR.persistentCollection();
  const countedFloors=Number(run?.stats?.floors||0),collection=PGR.bankFloor(run);
  if(run?.stats)run.stats.floors=countedFloors;
  return collection
}
function floorComplete(by){if(run.tutorialSandbox){if(mode==="playing"&&completeTrainingExit(run,host,world,p1)){S.sfx("win");showToast("TRAINING COMPLETE","You opened the stairs and reached the exit. No campaign progress has been saved.","green",8000);sync()}return}
  if(run.floorComplete||mode!=="playing")return;
  run.floorComplete=true;mode="floorcomplete";input.clear();
  try{r492TrackQuestCompletion()}catch(error){console.warn("[Dungeon Carnage] Final quest snapshot or notification failed safely",error)}
  const collection=bankClearedFloorProgress();
  // The choices belong to the completed floor. Optional reports must never
  // strand the player in floorcomplete with the panel still hidden.
  UI.floorTitle.textContent=`FLOOR ${run.floor} CLEARED`;
  UI.descend.style.display=run.floor<C.maxFloors?"":"none";
  if(UI.stay)UI.stay.style.display="";
  UI.extract.textContent=run.floor<C.maxFloors?"Save Loot & Exit":"Finish Run";
  const collectionNotice=run.collectionSavePending?
    "C64 titles kept in this run. Could not update the collection on this device.":
    `Unique C64 titles permanently saved on this device: ${collection.length}<br><small>Duplicates count once.</small>`;
  UI.floorSummary.textContent=run.collectionSavePending?collectionNotice:"Floor cleared. Choose how to continue.";
  UI.floorComplete.classList.remove("hidden");
  try{PGR.checkAchievements(run,p1)}catch(error){console.warn("[Dungeon Carnage] Floor achievement check unavailable",error)}
  try{
    const questNotice=r492FloorDepartureNotice(run,host,world);
    UI.floorSummary.innerHTML=`${esc(PGR.floorInfo(run).name)} cleared by ${esc(by)}.<br><br>XP safely kept from cleared floors: ${run.bankedXP}<br>${collectionNotice}<br>Kills: ${run.stats.kills} • Secrets: ${run.stats.secrets} • Chests: ${run.stats.chests}<br><br>${run.floor<C.maxFloors?"Descend when ready, or stay to finish optional business.":"The Citadel is finished. You can still stay on this floor before ending the run."}${questNotice?`<p class="r492-floor-quest-notice">${esc(questNotice)}</p>`:""}`;
  }catch(error){console.warn("[Dungeon Carnage] Floor report unavailable",error)}
  S.sfx("win")
}
function stayOnFloor(){if(!run||mode!=="floorcomplete")return false;UI.floorComplete.classList.add("hidden");run.floorComplete=false;mode="playing";input.clear();S.startMusic();focusGameplayKeyboard();showToast("FLOOR CLEARED — EXPLORATION CONTINUES","Optional rooms, caches and unresolved objectives remain available. Return to the exit when you are ready to descend.","cyan",7600);sync();return true}
function descendFloor(){if(!run?.floorComplete||mode!=="floorcomplete")return false;if(run.floor>=C.maxFloors)return endRun("Citadel cleared");UI.floorComplete.classList.add("hidden");r435CarryPendingLoot(run,host);run.floor++;run.deepest=Math.max(run.deepest,run.floor);run.floorComplete=false;run.consecutiveDeaths=0;run.modifier=PGR.chooseFloorModifier(run);startWorld(PGR.floorSeed(run),false,true);mode="playing";S.startMusic();try{window.CCGLostSizzlerVoice?.say?.("descending",{cooldown:0})}catch(_){}const enteredFloor=run.floor;if(enteredFloor>=3)setTimeout(()=>{if(mode!=="playing"||run?.floor!==enteredFloor)return;try{window.CCGLostSizzlerVoice?.say?.(enteredFloor>=5?"buriedWarning":"deepeningDungeon",{cooldown:0})}catch(_){}},3300);captureFloorEntryCheckpoint();setTimeout(()=>offerFloorSave(false),120);PGR.checkAchievements(run,p1)}
function extractRun(){if(!run?.floorComplete||mode!=="floorcomplete")return false;UI.floorComplete.classList.add("hidden");return endRun(run.floor===C.maxFloors?"Citadel cleared":"Loot banked and run extracted")}
function weeklyResultPayload(){return{score:Math.floor(score),deepestFloor:run?.deepest||run?.floor||1,durationMs:Math.floor(run?.elapsed||0),level:p1?.level||1,completed:Boolean(run?.campaignComplete),kills:run?.stats?.kills||0,secrets:run?.stats?.secrets||0}}
async function submitWeeklyResultOnce(){if(!run?.daily||run.tutorialSandbox||window.CCGLostSizzlerOnboardingV120?.state?.active||window.CCGLostSizzlerOnboardingV120?.state?.tutorialRequested||run.weeklySubmitted)return null;run.weeklySubmitted=true;return window.CCGWeeklyChallenge?.finish?.(weeklyResultPayload())||null}
function endRun(reason){
  if(!run)return;if(run.tutorialSandbox){void quitToMenu();return false;}mode="ended";run.runComplete=!run.dailyFailed&&!run.xpGameOver;run.campaignComplete=Boolean(run.runComplete&&run.floorComplete&&run.floor===C.maxFloors);S.setStalkerNear(false);S.setNamedEnemy?.(null);S.stopMusic();if(!run.daily)PGR.clearCheckpoint();updateSavedRunButton();
  const dailyBest=run.daily?PGR.recordDailyResult(run,score,p1):null;if(run.daily)submitWeeklyResultOnce();
  UI.endTitle.textContent=run.xpGameOver?"GAME OVER — XP DEPLETED":run.campaignComplete?"CITADEL CLEARED":run.daily?(run.dailyFailed?"WEEKLY VAULT ATTEMPT ENDED":"WEEKLY VAULT COMPLETE"):"RUN EXTRACTED";
  UI.endText.innerHTML=`${esc(reason)}.<br><br><strong>FINAL SCORE ${pad(score)}</strong><br>Deepest floor: ${run.deepest}/${C.maxFloors}<br>XP safely kept from cleared floors: ${run.bankedXP}<br>Kills: ${run.stats.kills}<br>Champions: ${run.stats.champions}<br>Secrets: ${run.stats.secrets}<br>Damage taken: ${run.stats.damageTaken}<br>Unique C64 titles permanently saved on this device: ${PGR.persistentCollection().length}<br><small>Duplicates count once. Clearing this website's browser data resets the saved collection.</small>${run.daily&&dailyBest?`<br><br><strong>WEEKLY RESULT</strong>: ${dailyBest.score} points • floor ${dailyBest.deepest} • level ${dailyBest.level}<br>Try again after the next Monday 00:00 UTC reset.`:""}`;
  UI.end.classList.remove("hidden");refreshCollection()
}
