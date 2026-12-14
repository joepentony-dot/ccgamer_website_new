import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";

const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,"..");
const read=relative=>fs.readFileSync(path.join(root,relative),"utf8");

const render=read("js/game-render.js");
const ai=read("js/ai.js");
const voice=read("js/v10-16-voice-director.js");
const supabase=fs.readFileSync(path.resolve(root,"../../js/ccg-supabase-client.js"),"utf8");
const version=JSON.parse(read("version.json"));
const canonical=read("index.html");
const alias=fs.readFileSync(path.resolve(root,"../c64-dungeon-carnage/index.html"),"utf8");

assert.match(version.build,/^V10\.42 r\d+$/);
assert.match(version.cacheToken,/^\d{8}r\d+$/);
assert.ok(canonical.includes(`ccg-lost-sizzler-build" content="${version.build}"`));
assert.ok(canonical.includes(`ccg-lost-sizzler-cache" content="${version.cacheToken}"`));
assert.ok(alias.includes(`ccg-lost-sizzler-build" content="${version.build}"`));
assert.ok(alias.includes(`ccg-lost-sizzler-cache" content="${version.cacheToken}"`));

assert.match(render,/CCGLostSizzlerV142R70RenderPerformance/,"R70 must expose renderer performance diagnostics");
assert.match(render,/quality:"rich"/,"renderer must start at full quality");
assert.match(render,/avg>=42/,"renderer must detect severe frame-time pressure");
assert.match(render,/next="severe"/,"renderer must enter severe recovery mode after sustained pressure");
assert.match(render,/function drawTilePerformance\(x,y\)/,"severe mode must use the lightweight static-tile path");
assert.match(render,/severe\?drawTilePerformance:drawTile/,"severe mode must preserve normal rich tiles outside the fallback path");
assert.match(render,/drawExit\(\);drawWallLights\(\);drawHazards\(\)/,"physical wall torches must remain rendered at every quality tier");
// R208 preserves the public wall-light entry point and routes both older
// atlas wrappers to the same quality-aware canonical renderer.
const wallOwner="drawDungeonWallLightsR208";
assert.match(render,/function drawWallLights\(\)\{return drawDungeonWallLightsR208\(\)\}/,"public wall-light entry must delegate to the canonical owner");
for(const [file,wrapper,fallback] of [
  ["js/v10-35-quality.js","drawWallLightsV135AtlasOnly","overlayAtlasTorches"],
  ["js/v10-41-environment-transparency-hotfix.js","drawWallLightsV141TransparentEnvironment","drawTorchesFresh"]
]){
  const source=read(file),start=source.indexOf("function "+wrapper+"(){"),end=source.indexOf("};",start);
  assert.ok(start>=0&&end>start,wrapper+" must remain installed");
  const body=source.slice(start,end+1);
  const instantiate=new Function(wallOwner,fallback,"return ("+body+")");
  let canonicalCalls=0,fallbackCalls=0;
  const delegated=instantiate(()=>{canonicalCalls++;return "canonical"},()=>fallbackCalls++);
  assert.equal(delegated(),"canonical");assert.equal(canonicalCalls,1);assert.equal(fallbackCalls,0,wrapper+" must not double-draw legacy art");
  instantiate(undefined,()=>fallbackCalls++)();
  assert.equal(canonicalCalls,1);assert.equal(fallbackCalls,1,wrapper+" must retain compatibility for earlier renderers");
}
for(const name of [wallOwner,"drawDynamicLighting"]){
  const start=render.indexOf(`function ${name}()`),end=render.indexOf("\nfunction ",start+1);
  assert.ok(start>=0&&end>start,`${name} must retain its canonical renderer owner`);
  assert.match(render.slice(start,end),/dungeonRenderQuality\(\)/,`${name} must consume the hysteretic quality owner`);
}
const wallStart=render.indexOf("function "+wallOwner+"()"),wallEnd=render.indexOf("\nfunction ",wallStart+1),wallSource=render.slice(wallStart,wallEnd);
assert.match(wallSource,/richFx=quality==="rich",animateFx=richFx&&!dungeonReducedMotion\(\),severe=quality==="severe"/,"wall-light owner must retain independent motion and quality guards");
assert.match(wallSource,/const lanternDrawn=lantern&&r269DrawDecorLight\(s,lightHash,now,animateFx,richFx,true,true\)/,"wall-light owner must try the licensed lantern only where selected");
assert.match(wallSource,/const torchDrawn=!lanternDrawn&&drawDungeonWallTorchR208\(s,lightHash,now,animateFx,severe\)/,"wall-light owner must try licensed torch artwork before the fallback");
assert.match(wallSource,/const candleDrawn=!lanternDrawn&&!torchDrawn&&r269DrawDecorLight\(s,lightHash,now,animateFx,richFx,false,true\)/,"wall-light owner must try licensed candle artwork if both preferred fixtures fail");
assert.match(wallSource,/if\(!lanternDrawn&&!torchDrawn&&!candleDrawn\)\{/,"wall-light owner must retain procedural fallback when all licensed artwork fails");
const torchStart=render.indexOf("function drawDungeonWallTorchR208("),torchEnd=render.indexOf("\nfunction ",torchStart+1);
assert.ok(torchStart>=0&&torchEnd>torchStart);
assert.match(render.slice(torchStart,torchEnd),/if\(severe\)animateFx=false;/,"severe mode retains static artist frames but must disable animation");
assert.match(wallSource,/ctx\.shadowBlur=richFx\?18:severe\?0:7/,"severe recovery must avoid fallback glow cost");
assert.match(wallSource,/if\(!lanternDrawn&&!candleDrawn&&animateFx\)for/,"wall-light sparks must remain restricted to animated non-lantern/non-candle fixtures");
// Executable all-tier lighting/motion behaviour lives in the existing R69
// contract; retain the R70 ownership guard without freezing declaration order.
assert.match(render,/if\(!severe\)drawFog\(\);else drawDynamicLighting\(\)/,"severe mode must keep essential torch lighting instead of dropping the lighting pass entirely");
assert.match(render,/if\(richFx\)drawAmbientMotes\(\)/,"ambient motes must be shed outside rich quality");
assert.doesNotMatch(render,/CCGLostSizzlerV141R37GlobalPerformance\?\.state\?\.lowFps/,"torch and fog presentation must not flap on the legacy per-frame low-FPS boolean");
assert.match(render,/if\(!severe\)drawFog\(\)/,"fog must be skipped only during severe slowdown");
assert.match(render,/sampleDungeonRenderPerformance\(t\)/,"the main render loop must sample real frame cadence");
assert.match(ai,/R70 severe-performance recovery/,"R70 must document the cheap enemy-path fast path");
assert.match(ai,/const startDistance=man\(e,target\),direct=DIRS/,"enemy pathing must attempt a cheap reducing step before A*");
assert.match(ai,/if\(direct\[0\]\)return\{x:direct\[0\]\.x,y:direct\[0\]\.y\};/,"A* must be skipped when a direct legal reducing step exists");

assert.match(voice,/ammoPickupRuns:new WeakSet\(\)/,"ammo narration must track whether a run has already spoken its pickup line");
assert.match(voice,/if\(key==="ammoCollected"\)/,"ammo pickup narration must have its own sparse first-use path");
assert.match(voice,/state\.ammoPickupRuns\.has\(currentRun\)/,"subsequent ammo pickups in the same run must be suppressed");
assert.match(voice,/ammoCollected:\{text:"Ammunition collected\.",priority:8,cooldown:120000\}/,"ammo must remain a low-priority routine voice line");
assert.match(voice,/healthRestored:\{text:"Health restored\.",priority:12,cooldown:60000\}/,"health pickup chatter must be sparse");
assert.match(voice,/movementNearby:\{text:"Something is moving nearby\.",priority:22,cooldown:60000\}/,"ambient movement chatter must be sparse");
assert.match(voice,/sayKey\("hazardPain",\{cooldown:45000\}\)/,"hazard reactions must respect the sparse 45-second cooldown");
assert.match(voice,/importantOverride=priority>=50&&state\.activePriority<30/,"major gameplay voice calls must be allowed to replace low-priority routine chatter");

assert.match(supabase,/function supabaseDebugEnabled\(\)/,"Supabase debug logging must have an explicit production gate");
assert.match(supabase,/ccgSupabaseDebug/,"Supabase debug logging must be opt-in");
assert.match(supabase,/supabaseDebugSeen = new Set\(\)/,"duplicate debug payloads must be suppressed");
assert.match(supabase,/if \(!supabaseDebugEnabled\(\)\) return;/,"normal production traffic must not emit debug logs");

console.log("PASS V10.42 R70 severe performance recovery contract");
