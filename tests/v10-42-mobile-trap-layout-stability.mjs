import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const modulePath="arcade/lost-sizzler/js/v10-42-r19-mobile-trap-layout-stability.js";
const bootstrapPath="arcade/lost-sizzler/js/v10-42-bootstrap.js";
const touchPath="arcade/lost-sizzler/js/v10-42-r95-mobile-controls.js";
const hudCssPath="arcade/lost-sizzler/css/v10-42-r95-rpg-hud.css";
const gameplayPath="arcade/lost-sizzler/js/game-play.js";
const assetOverridesPath="arcade/lost-sizzler/js/asset-overrides.js";
const legacyRegressionPath="arcade/lost-sizzler/js/v10-4-regression-fixes.js";
const source=fs.readFileSync(modulePath,"utf8");
const bootstrap=fs.readFileSync(bootstrapPath,"utf8");
const touchSource=fs.readFileSync(touchPath,"utf8");
const hudCss=fs.readFileSync(hudCssPath,"utf8");
const gameplaySource=fs.readFileSync(gameplayPath,"utf8");
const assetOverrides=fs.readFileSync(assetOverridesPath,"utf8");
const legacyRegression=fs.readFileSync(legacyRegressionPath,"utf8");

assert.match(bootstrap,/v10-42-r19-mobile-trap-layout-stability\.js/,"ordered V10.42 bootstrap must load the portrait mobile layout adapter");
assert.match(bootstrap,/CCGLostSizzlerV142R19MobileLayoutCompatibility/,"ordered bootstrap must wait for the non-gameplay layout marker");
assert.match(bootstrap,/v10-42-r95-mobile-controls\.js/,"ordered V10.42 bootstrap must load the current touch-control owner");
assert.doesNotMatch(assetOverrides,/v10-4-patch\.js/,"current enhancement queue must not reload the retired V10.4 patch");
assert.doesNotMatch(assetOverrides,/data-ccg-lost-sizzler-v104/,"current enhancement startup must not depend on the retired V10.4 owner marker");
assert.doesNotMatch(assetOverrides,/v10-11-mobile-focus\.css/,"R95 must not late-load the retired V10.11 mobile layout owner");
assert.doesNotMatch(assetOverrides,/v10-24-mobile-ergonomics\.css/,"R95 must not late-load the retired V10.24 mobile layout owner");
assert.doesNotMatch(legacyRegression,/addTouchAction|completeTouchControls|querySelector\("#v104-touch-controls \.v104-touch-actions"\)/,"retained V10.4 regression support must not append buttons into the R95 touch dock");
const mobileOwnerIndex=bootstrap.indexOf("v10-42-r95-mobile-controls.js");
const r19Index=bootstrap.indexOf("v10-42-r19-mobile-trap-layout-stability.js");
assert.ok(mobileOwnerIndex>=0&&mobileOwnerIndex<r19Index,"current touch-control owner must load before portrait compatibility");
const r1Index=bootstrap.indexOf("v10-42-r1-stability.js");
const r18Index=bootstrap.indexOf("v10-42-r18-solo-playtest-stability.js");
assert.ok(r19Index>=0&&r19Index<r1Index,"portrait layout must load before the final R1/R18 guarded stability pair");
assert.ok(r1Index<r18Index,"R1 must remain immediately before R18 in the ordered bootstrap");

assert.match(source,/gameplayOwnership:false/,"R19 compatibility must explicitly be non-gameplay ownership");
assert.doesNotMatch(source,/__ccgV142R19MobileTrapDamage/,"layout compatibility must not restore the retired R19 damage owner");
assert.doesNotMatch(source,/window\.hurtPlayer\s*=/,"layout compatibility must not replace hurtPlayer");
assert.doesNotMatch(source,/window\.triggerTrap\s*=/,"layout compatibility must not replace triggerTrap");
assert.doesNotMatch(source,/hurtPlayer\([^)]*trap/,"layout compatibility must not apply ordinary trap HEALTH damage");
assert.match(source,/CCGLostSizzlerV142R58AuthoritativeTrapCore/,"layout compatibility must delegate trap API calls to the canonical R58 owner");
assert.match(source,/function syncPortraitCanvasAspect\(\)/,"portrait compatibility must own bounded backing-store aspect repair");
assert.match(source,/Math\.max\(1,640\/cssW,360\/cssH\)/,"portrait backing store must scale both axes together from canonical minimums");
assert.doesNotMatch(source,/grid-template-rows:28px minmax\(0,1fr\) 74px!important/,"R19 must not own the mobile shell height after R95");
assert.doesNotMatch(source,/v104-touch-controls/,"R19 must not style or own the current touch dock");
assert.match(source,/aspect-ratio:auto!important/,"portrait playfield must use live viewport geometry instead of forcing desktop 16:9");
assert.match(hudCss,/grid-template-rows:28px minmax\(0,1fr\) 84px!important/,"R95 must own the active portrait shell rows");
assert.match(hudCss,/\.v104-touch-controls\{/,"R95 must own touch-dock presentation");
assert.match(hudCss,/min-height:44px!important/,"R95 touch controls must retain a 44px touch target");

assert.match(gameplaySource,/const canonicalPlayerDamage=hurtPlayer;[\s\S]*function authoritativeDamagePlayer\(p,n,friendly=false,source="enemy"\)[\s\S]*authoritativeTrapDamageDepth\+\+[\s\S]*canonicalPlayerDamage\(p,n,friendly,source\)[\s\S]*authoritativeTrapDamageDepth=Math\.max\(0,authoritativeTrapDamageDepth-1\)/,"canonical gameplay must reach the captured raw player-damage primitive only through the guarded R58 internal boundary");
assert.match(gameplaySource,/function applyActiveTrapContact\(p,t,now=performance\.now\(\)\)/,"canonical gameplay must own active floor-trap contacts");
assert.match(gameplaySource,/beforeInvuln=Math\.max\(0,Number\(p\.invuln\|\|0\)\)[\s\S]*p\.invuln=0[\s\S]*authoritativeDamagePlayer\(p,1,false,/,"validated active trap contact must bypass unrelated pre-existing invulnerability");
assert.match(gameplaySource,/const healthLost=afterHealth<beforeHealth,deathRecorded=afterDeaths>beforeDeaths,verified=\(healthLost\|\|deathRecorded\)&&\/trap\/i\.test\(damageSource\)/,"trap success must require real HEALTH loss or a canonical death transition");
assert.match(gameplaySource,/if\(!verified\)\{p\.invuln=beforeInvuln;authoritativeTrapState\.damageRetries\+\+;return false\}/,"failed trap damage must restore prior invulnerability and remain retryable");
assert.match(gameplaySource,/trapCycleHits\.set\(key,cycle\)/,"verified trap contact must consume exactly that active cycle");
assert.match(gameplaySource,/window\.CCGLostSizzlerV142R58AuthoritativeTrapCore=authoritativeTrapApi/,"canonical R58 trap API must be exported");

for(const key of ["KeyW","KeyA","KeyD","KeyS"])assert.match(touchSource,new RegExp(`data-key=["']${key}["']`),`touch pad must retain ${key} movement mapping`);
// R215: check the continuous pad owner rather than the retired button capture signature.
const begin=touchSource.slice(touchSource.indexOf("  function beginMovement("),touchSource.indexOf("  function moveThumb("));
const apply=touchSource.slice(touchSource.indexOf("  function applyMovement("),touchSource.indexOf("  function releaseMovement("));
const releaseMovement=touchSource.slice(touchSource.indexOf("  function releaseMovement("),touchSource.indexOf("  function beginMovement("));
assert.match(begin,/function beginMovement\(pad,event,key\)[\s\S]*?pad\.setPointerCapture\?\.\(event\.pointerId\)[\s\S]*?applyMovement\(record,[\s\S]*?setTimeout\([\s\S]*?record\.repeating=true;applyMovement\(record,record\.keys\)[\s\S]*?HOLD_REPEAT_DELAY_MS/,"capture the pad and enable canonical held input only after the tap threshold");
assert.match(apply,/if\(record\.repeating\)for\(const key of next\)if\(!input\.has\(key\)\)\{input\.add\(key\);owned\.add\(key\)\}/,"held movement must still feed the canonical input Set");
assert.match(apply,/if\(!record\.stepped&&typeof movePlayer==="function"\)\{[\s\S]*?record\.stepped=true;[\s\S]*?movePlayer\(p1,dx,dy\)/,"one immediate canonical tile step per touch");
assert.match(apply,/for\(const key of owned\)if\(!next\.has\(key\)\)\{input\.delete\(key\);owned\.delete\(key\)\}/,"direction transfer must release old owned keys");
assert.match(releaseMovement,/for\(const key of record\.owned\)input\.delete\(key\)/,"release must clear owned movement");
assert.match(touchSource,/root\.addEventListener\("pointerdown"[\s\S]*?closest\?\.\("\.v104-touch-pad"\)[\s\S]*?beginMovement\(pad,event,button\?\.dataset\?\.key\)/,"root-delegated pointerdown must route the entire pad through the canonical movement owner");
assert.match(touchSource,/function moveThumb\(event\)[\s\S]*?applyMovement\(record,keysForPoint\(record\.pad,event\)\)/,"continuous captured direction changes must feed the same movement owner");
assert.match(touchSource,/root\.addEventListener\("pointermove",moveThumb,\{passive:false\}\)/,"root must own captured pointer movement");
assert.match(touchSource,/data-action=["\']map["\']/,"R95 must own the mobile MAP action alongside the rest of the dock");
assert.match(gameplaySource,/function movementTriggers\(p,deliberate=false\)[\s\S]*?const trapBoundaryAt=performance\.now\(\),trapBoundary=activeTrapAtPlayer\(p,trapBoundaryAt\)[\s\S]*?if\(trapBoundary\)applyActiveTrapContact\(p,trapBoundary,trapBoundaryAt\)/,"movement boundary must snapshot and commit the authoritative lexical floor-trap contact against one exact entry timestamp");

const canvas={width:640,height:360};
const ctx={imageSmoothingEnabled:true};
const cameras=new Map([["P1",{}]]);
const canvasWrap={getBoundingClientRect:()=>({width:360,height:520})};
let insertedStyle="";
let intervalHandler=null;
const canonicalState={trapHits:2,damageRetries:1};
let delegated=0;
const canonical={
  state:canonicalState,
  damageValidatedTrapContact(){delegated++;return true},
  guaranteeTrapContactDamage(){return true},
  damageOccupiedActiveTraps(){return true},
  rearmInactiveTrapContacts(){return true},
  rearmStaleCycleContact(){return{contactKey:"P1|trap",cycle:1}},
  updateTrapContacts(){return true},
  trapActive(){return true},
  trapCycleId(){return 1}
};
const document={
  body:{dataset:{runActive:"true",specialMode:""}},
  head:{appendChild(node){insertedStyle=String(node.textContent||"")}},
  getElementById(id){return id==="game"?canvas:null},
  querySelector(selector){return selector===".canvas-wrap"?canvasWrap:null},
  createElement(){return{id:"",textContent:""}}
};
const context={
  console,document,performance:{now:()=>1000},innerWidth:360,innerHeight:800,
  matchMedia(query){return{matches:query.includes("orientation: portrait")||query.includes("pointer: coarse")}},
  canvas,ctx,cameras,
  CCGLostSizzlerSpecialModes:{active:null},
  CCGLostSizzlerV142R58AuthoritativeTrapCore:canonical,
  setInterval(fn){intervalHandler=fn;return 1},
  clearInterval(){},addEventListener(){},Set,Map,Math,Object
};
context.window=context;context.globalThis=context;
vm.createContext(context);
vm.runInContext(source,context,{filename:modulePath});

assert.equal(typeof intervalHandler,"function","portrait layout adapter must retain its bounded layout/aspect timer");
assert.doesNotMatch(insertedStyle,/grid-template-rows:/,"runtime R19 style must no longer install shell rows");
assert.doesNotMatch(insertedStyle,/v104-touch-controls/,"runtime R19 style must no longer own touch controls");
assert.match(insertedStyle,/aspect-ratio:auto!important/,"runtime R19 style must retain canvas aspect ownership only");
const cssAspect=360/520,canvasAspect=canvas.width/canvas.height;
assert.ok(Math.abs(canvasAspect-cssAspect)<=0.004,`portrait canvas backing aspect ${canvasAspect} must match displayed aspect ${cssAspect}`);
assert.ok(canvas.width>=640&&canvas.height>=360,"portrait repair must retain canonical minimum backing-store dimensions");
assert.equal(ctx.imageSmoothingEnabled,false,"portrait repair must preserve crisp pixel rendering");
assert.equal(context.CCGLostSizzlerV142R19MobileTrapLayoutStability.state.canvasAspectRepairs,1,"initial portrait mismatch must repair once");
assert.equal(context.CCGLostSizzlerV142R19MobileTrapLayoutStability.state.trapHits,2,"layout facade must expose canonical trap diagnostics without owning them");
assert.equal(context.CCGLostSizzlerV142R19MobileTrapLayoutStability.damageValidatedTrapContact({},{}),true,"layout facade must delegate legacy API calls to canonical R58");
assert.equal(delegated,1,"delegated compatibility call must reach canonical R58 exactly once");
const repairedWidth=canvas.width,repairedHeight=canvas.height;
assert.equal(context.CCGLostSizzlerV142R19MobileTrapLayoutStability.syncPortraitCanvasAspect(),false,"stable portrait geometry must not churn backing store");
assert.equal(canvas.width,repairedWidth);
assert.equal(canvas.height,repairedHeight);

console.log("v10-42 R95 mobile controls + canonical trap ownership contract passed");
