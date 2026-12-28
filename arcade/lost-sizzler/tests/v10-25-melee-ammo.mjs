import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");
const combat=read("js/v10-25-melee-ammo-balance.js");
const render=read("js/game-render.js");
const play=read("js/game-play.js");
const touch=read("js/v10-4-patch.js");
const loader=read("js/asset-overrides.js");
const audio=read("js/audio.js");

assert.match(loader,/const CCG_MELEE_AMMO_REV=CCG_RELEASE_REV;/,"V10.25 combat balance must inherit the current published release token");
assert.match(loader,/v10-25-melee-ammo-balance\.js\?v=\$\{CCG_MELEE_AMMO_REV\}/,"V10.25 combat balance must be loaded directly by the enhancement queue");
assert.match(combat,/const MAX_START_AMMO=60/,"base firearm capacity must be reduced from the old 240-shot pool");
assert.match(combat,/const FIRST_GUN_MAGAZINE=16/,"the first discovered firearm must arrive with a fair 16-round magazine");
assert.match(combat,/p\.mana=0;\s*p\.weapon=null;\s*p\.firearmUnlocked=false/,"fresh players must start with zero ammo and no firearm");
assert.match(combat,/id:"archive-sword"[\s\S]*?power:1/,"fresh players must start with the Archive Sword");
assert.match(combat,/const breakable=\(host\?\.blockingDecor\|\|\[\]\)\.some\([\s\S]*?!row\.structural[\s\S]*?Number\(row\.hp\?\?2\)>0\)/,"contextual melee must recognise only the breakable furniture cell directly ahead");
assert.match(combat,/if\(breakable\)return meleeAttack\(p,dir\)/,"adjacent breakables must route to melee before firearm ownership");
assert.match(combat,/if\(!hasGun\(p\)\|\|Number\(p\.mana\|\|0\)<=0\)return meleeAttack\(p,dir\)/,"melee remains the explicit no-gun or zero-ammo fallback");
assert.doesNotMatch(combat,/adjacentEnemy/,"adjacent enemies must not divert a loaded firearm into melee");
assert.doesNotMatch(combat,/dashPlayerV125[\s\S]{0,550}p\.mana\s*[-+]=/,"V10.25 dash must not consume firearm ammunition");
assert.match(combat,/updateEmergencyAmmo=function updateEmergencyAmmoV125\(p\)\{if\(p\)p\.emergencyRechargeMs=0\}/,"emergency ammunition regeneration must be disabled");
assert.match(combat,/const FLOOR_AMMO_ARCADE=3/,"Arcade floors must be pruned to three ordinary ammo packs");
assert.match(combat,/const FLOOR_AMMO_LOW=2/,"LOW AMMO floors must be pruned to two ordinary ammo packs");
assert.match(combat,/const FLOOR_AMMO_CASUAL=4/,"Casual must retain a slightly softer ammo allowance");
assert.match(combat,/const FLOOR_MELEE_FIND_CHANCE=\.05/,"rare melee finds must use the polished five-percent floor chance");
assert.match(combat,/const FLOOR_MELEE_PITY_STEP=\.015/,"missed eligible floors must add a mild rare-melee pity increase");
assert.match(combat,/Math\.floor\(Math\.max\(0,Number\(p\?\.level\|\|1\)-1\)\/5\)/,"melee mastery must add one damage every five levels");
assert.match(combat,/SID Sabre[\s\S]*?power:4/,"rare SID Sabre must substantially outperform the starter sword");
assert.match(combat,/Gold Medal Greatsword[\s\S]*?power:6/,"Gold Medal Greatsword must provide high melee damage");
assert.match(combat,/Zzap! 97% Power Blade[\s\S]*?power:8/,"top-tier rare melee must provide exceptional damage");
assert.match(combat,/kind==="meleeWeapon"/,"rare melee weapons must use a dedicated pickup/equipment path");
assert.match(combat,/dedicated melee slot, not an inventory slot/,"rare melee equipment must not consume inventory capacity");
assert.match(combat,/Potions no longer restore firearm ammunition/,"potions must no longer refill ammo");
assert.match(combat,/RESPAWN_AMMO=6/,"death respawn ammo must be a tiny reserve rather than a large free refill");
assert.match(combat,/ATTACK — START WITH YOUR SWORD/,"tutorial must explain the sword-first combat model");
assert.match(combat,/Ammo is deliberately scarce/,"tutorial must explain firearm scarcity and zero-ammo melee fallback");
assert.match(combat,/While a sword swing is active, incoming enemy shots can be deflected/,"Tutorial must teach the active sword projectile-deflection window.");
assert.match(combat,/gunfire or melee knockback can force them into hazards/,"tutorial must teach melee environmental knockback");
assert.match(combat,/_meleeSwingAt=performance\.now\(\)/,"melee attacks must start a timed visible swing");
assert.match(combat,/_meleeSwingDir=\{\.\.\.dir\}/,"the sword arc must preserve the attack direction for its full animation");
assert.match(combat,/_meleeSwingMs=Math\.max\(320,Math\.min\(460,Number\(melee\.cooldown\|\|390\)\*\.90\)\)/,"starter sword deflection window must be long enough to use deliberately rather than only by accident");
assert.match(render,/function drawPlayerWeapon\(p,cx,cy,d\)/,"player rendering must use a dedicated weapon renderer");
assert.match(render,/ctx\.arc\(0,0,23,base-1\.02,angle,false\)/,"active melee attacks must draw a visible swing trail");
assert.match(render,/ctx\.createLinearGradient\(3,-4,24,4\)/,"the equipped sword must render as a shaped highlighted blade");
assert.match(render,/drawPlayerWeapon\(p,cx,cy,d\);/,"every player render must draw the current firearm or sword");
assert.match(play,/const ATTACK_BUFFER_MS=700/,"quick fire taps must remain buffered through the longest melee cooldown");
assert.match(play,/function breakableFurnitureAhead\(p,d\)[\s\S]*?!row\.structural[\s\S]*?Number\(row\.hp\?\?2\)>0/,"canonical combat must distinguish an adjacent breakable from structural decor");
assert.match(play,/function canonicalMeleeAttackIfRequired\(p,d\)[\s\S]*breakableFurnitureAhead\(p,dir\)[\s\S]*melee\.meleeAttack\(p,dir\)[\s\S]*hasGun&&Number\(p\.mana\|\|0\)>0\)return null/,"canonical FIRE must slash a facing breakable before preserving firearm ownership for normal combat");
assert.doesNotMatch(play.match(/function canonicalMeleeAttackIfRequired\(p,d\)\{[\s\S]*?\n\}/)?.[0]||"",/adjacentEnemy/,"canonical FIRE routing must never switch to melee merely because an enemy is adjacent");
assert.match(play,/function firePlayer\(p,d\)[\s\S]*const meleeResult=canonicalMeleeAttackIfRequired\(p,d\);[\s\S]*if\(meleeResult!==null\)\{\s*if\(meleeResult\)PGR\.breakSmoke\(p\);\s*return meleeResult\s*\}/,"canonical FIRE must preserve melee fallback even if a later owner seal removes the historical firePlayer wrapper");
assert.match(play,/function activeMeleeDeflection\(p,now=performance\.now\(\)\)[\s\S]*p\._meleeSwingAt[\s\S]*p\._meleeSwingMs/,"incoming-shot defence must exist only during the timed active sword swing window");
assert.match(play,/function deflectEnemyProjectile\(p,b,nx,ny,now=performance\.now\(\)\)[\s\S]*S\.sfx\("deflect"\)[\s\S]*"DEFLECT!"/,"a successful sword deflection must consume the projectile and provide dedicated sound/visual feedback");
assert.match(play,/inForwardArc=adjacent&&\(dx\*faceX\+dy\*faceY\)>0[\s\S]*if\(!\(atPlayer\|\|inForwardArc\)\)return false/,"active sword defence must cover an incoming hit at the player plus the one-tile forward swing arc");
assert.match(audio,/deflect:\(\)=>\{tone\(1180[\s\S]*noise\(\.045,\.045\)\}/,"sword projectile deflection must keep a dedicated metallic audio cue");
assert.match(play,/for\(const b of enemyBullets\)[\s\S]*deflectEnemyProjectile\(lp,b,nx,ny,projectileNow\)[\s\S]*hurtPlayer/,"enemy projectiles must offer the active sword swing a deflection opportunity before player damage");
assert.match(play,/function queueAttack\(p,requestedDirection=null\)[\s\S]*fireBuffer2=ATTACK_BUFFER_MS;else fireBuffer1=ATTACK_BUFFER_MS/,"keyboard, touch and cadence-blocked gamepad attacks must share the authoritative one-shot input buffer");
assert.match(play,/const p1BufferedAtFrameStart=fireBuffer1>0,p2BufferedAtFrameStart=fireBuffer2>0[\s\S]*?const p1HeldAttack=isAttackHeldInput\(p1\)&&\(input\.has\("Space"\)\|\|input\.has\("Numpad0"\)\)[\s\S]*?if\(\(p1HeldAttack\|\|p1BufferedAtFrameStart\|\|fireBuffer1>0\)&&fire1<=0\)[\s\S]*?executeAuthoritativeFire\(p1,d1\(\),"buffered"\)/,"desktop ATTACK must preserve a fresh buffered tap across one long frame and execute it through the captured authoritative owner");
assert.match(play,/p2BufferedAtFrameStart\|\|fireBuffer2>0/,"P2 buffered ATTACK must receive the same long-frame preservation as P1");
assert.match(play,/const firePressed=Boolean\(gp\.buttons\?\.\[0\]\?\.pressed\)[\s\S]*const direction=attackDirection\(p1,dir\)[\s\S]*if\(!gamepadFireDown\)\{[\s\S]*if\(!attackNowUnbuffered\(p1,direction\)\)queueAttack\(p1,direction\)[\s\S]*else if\(fire1<=0\)attackNowUnbuffered\(p1,direction\)/,"joystick FIRE must use the authoritative direct owner for the initial press, buffer only when cadence blocks it, and route held repeats through the same core");
assert.doesNotMatch(play,/const recovery=window\.CCGLostSizzlerV142R20LiveRegressionStability/,"gamepad FIRE must not depend on a historical recovery owner");
assert.match(play,/const source=requested&&\(requested\.x\|\|requested\.y\)\?requested:p\?\.dir/,"stationary attacks must fall back to the player's facing direction");
assert.match(touch,/queueAttack\(p1\)/,"a quick touch FIRE tap must not be lost between animation frames");
assert.match(touch,/input\.add\("Space"\)[\s\S]*setAttackHeldInput\(p1,true\)/,"holding touch FIRE must claim the same qualified repeat-fire ownership as the authoritative core");
assert.match(touch,/input\.delete\("Space"\)[\s\S]*setAttackHeldInput\(p1,false\)/,"releasing touch FIRE must release both canonical Space and qualified held-FIRE ownership");
assert.doesNotMatch(touch,/setInterval\(fireOnce/ ,"touch FIRE must not run a competing interval that can make combat jitter");
assert.doesNotMatch(read("js/game-core.js"),/potion:\"[^\"]*8 ammo/i,"item help must not claim that restoration potions replenish ammunition");
assert.doesNotMatch(render,/POTION\",\"E: heal \+ ammo\"/,"the rendered pickup guide must describe the current health-only potion behaviour");


// Canonical base HUD and installed melee owner in their real call order.
// Track actual element property writes; fixture provides state, not rendering.
const core=read("js/game-core.js");
const h0=core.indexOf("function r492HudText("),h1=core.indexOf("function sync(){",h0);
const baseBody=core.slice(h1,core.indexOf("const root=document.documentElement",h1));
const scoreAt=baseBody.search(/(?:UI\.score\.textContent=|r492WriteHudText\(UI\.score,)/);assert.ok(scoreAt>0,"canonical score boundary follows weapon identity");
const identity=baseBody.slice(baseBody.indexOf("const weaponRaw="),scoreAt);
const power=baseBody.match(/if\(UI\.power\)(?:UI\.power\.textContent=|r492WriteHudText\(UI\.power,)[^;]+;/)?.[0];
const hudOwner=combat.slice(combat.indexOf("  function installHud()"),combat.indexOf("  function installTutorial()"));
const rules=combat.match(/const START_SWORD=\{[^\n]+/)[0]+"\n"+["hasGun","meleeFor","meleeMastery","meleeDamageFor"].map(name=>combat.match(new RegExp("const "+name+"=[^\\n]+"))[0]).join("\n");
assert.ok(h0>=0&&h1>h0&&identity&&power&&hudOwner);
const tracked=()=>({value:"",tooltip:"",writes:0,titleWrites:0,get textContent(){return this.value},set textContent(value){this.value=String(value);this.writes++},get title(){return this.tooltip},set title(value){this.tooltip=String(value);this.titleWrites++}});
const weaponNode=tracked(),powerNode=tracked(),touchNode=tracked(),UI={weapon:weaponNode,power:powerNode};
const p1={level:1,mana:0,damageBonus:0,firearmUnlocked:false,weapon:null};
const document={querySelector:()=>touchNode,querySelectorAll:()=>[]};
const invoke=new Function("UI","p1","document",core.slice(h0,h1)+rules+`
 const installed={hud:false};
 function sync(){const weapon=p1.weapon||{name:"Pulse",power:3};${identity}${power}return "base receipt"}
 ${hudOwner}
 installHud();return ()=>sync()
`)(UI,p1,document);
const counts=()=>[weaponNode.writes,powerNode.writes,weaponNode.titleWrites,touchNode.writes];
assert.equal(invoke(),"base receipt");assert.equal(weaponNode.value,"SWORD");assert.equal(powerNode.value,"1");
assert.equal(touchNode.value,"SLASH");assert.match(weaponNode.tooltip,/Melee only: Archive Sword/);
const steady=counts();
for(let i=0;i<25;i++)invoke();
assert.deepEqual(counts(),steady,"25 steady sword-only syncs must not rewrite weapon, power, title or touch action");
p1.weapon={displayName:"TIER 4 · PULSE BLASTER",name:"Pulse",power:5};p1.firearmUnlocked=true;p1.weaponLevel=1;p1.mana=10;
invoke();assert.equal(weaponNode.value,"L4 PULSE");assert.equal(powerNode.value,"5");assert.equal(touchNode.value,"FIRE");
assert.match(weaponNode.tooltip,/Weapon Level 4 · TIER 4 · PULSE BLASTER/,"the tooltip must agree with the canonical evolved weapon level");
assert.match(weaponNode.tooltip,/Attack fires the gun/);
const armed=counts();for(let i=0;i<25;i++)invoke();assert.deepEqual(counts(),armed,"armed steady HUD also retains its nodes and tooltip");
p1.mana=0;invoke();assert.equal(weaponNode.value,"SWORD");assert.equal(powerNode.value,"1");assert.equal(touchNode.value,"SLASH");assert.match(weaponNode.tooltip,/Ammo empty — Attack uses melee/);
p1.level=6;p1.damageBonus=2;const changed=counts();invoke();assert.equal(powerNode.value,"4");assert.deepEqual(counts(),[changed[0],changed[1]+1,changed[2],changed[3]],"mastery changes only the damage display");
weaponNode.value="foreign edit";weaponNode.tooltip="foreign title";touchNode.value="foreign action";invoke();assert.equal(weaponNode.value,"SWORD");assert.equal(touchNode.value,"SLASH");assert.match(weaponNode.tooltip,/Ammo empty/);
assert.equal(weaponNode.r492HudStage,undefined);
const stageApi=new Function(core.slice(h0,h1)+"return {stage:r492WithHudText,text:r492WriteHudText,title:r492WriteHudTitle}")();
const beforeFailure=[weaponNode.value,weaponNode.tooltip,...counts()];
assert.throws(()=>stageApi.stage(weaponNode,()=>{stageApi.text(weaponNode,"PARTIAL");stageApi.title(weaponNode,"PARTIAL TITLE");throw Error("interrupted HUD")}),/interrupted HUD/);
assert.deepEqual([weaponNode.value,weaponNode.tooltip,...counts()],beforeFailure,"failed composed work publishes neither partial text nor partial title");
assert.equal(weaponNode.r492HudStage,undefined);


console.log("Lost Sizzler V10.25 sword-first combat regression checks passed.");
