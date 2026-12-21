// Offline scratch assembly only. Never run on an existing checkout or live site.
// R489 must be independently qualified, merged and verified live before these
// staged outputs can be transferred into a fresh guarded successor PR.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {blobSha} from './patch-game-renderer.mjs';
import {prepare} from './prepare-player-sprite-release.mjs';
import {patchLockedThresholdPickups,patchFinalWorldDoorwayRepair} from './prepare-locked-threshold-pickups.mjs';
import {patchWindPickupExclusion} from './prepare-wind-pickup-exclusion.mjs';
import {patchGentleOpeningGalleryDepth} from './prepare-gentle-opening-gallery-depth.mjs';
import {patchBridgeEmergencySupplies} from './prepare-bridge-emergency-supplies.mjs';
import {patchBridgeCampaignContract} from './prepare-bridge-campaign-contract.mjs';
import {patchOathbreakerEntranceSafety,patchOathbreakerNamedPriority} from './prepare-oathbreaker-entrance-safety.mjs';
const base='arcade/lost-sizzler/',runtime=base+'js/';
const inputs={...JSON.parse(fs.readFileSync(new URL('sources.json',import.meta.url),'utf8')),
 [base+'tests/v10-42-r87-fifteen-floor-campaign.mjs']:'deb3a98cbe05f87c01798d5a262e14ee8bf285ca',
 [runtime+'v10-41-dungeon-combat-safety.js']:'d57b240e59777ed7f62cb9beef1b58e399c179ba',
 [runtime+'v10-20-onboarding-safety.js']:'ee7cec7d0fff333d15e5704bcf6d053df1f4877e',
 [runtime+'v10-41-stage8-npc-dialogue.js']:'ed25facef4a8d82d614166950a7ee612046cd23c',
 [base+'tests/browser/v10-41-stage8-environmental-storytelling.mjs']:'76909ec8592b326996fad317a85123197c48098f',
 [runtime+'game-play.js']:'01aa7056cb839c49ee6f83cb5327d8b954840098',
 [runtime+'v10-42-r47-firearm-evolution.js']:'c9c46f26c343c6e06c9e9aba62b481626f88cb35',
 [runtime+'systems.js']:'c92715fc220d9602760813b08a349cfc1cd43b81',
 [runtime+'game-core.js']:'6c3e2b04e86d7841e132b3a3c4a3c3defb965aa1',
 [runtime+'v10-42-stage6-zone-gameplay.js']:'e4033356a8fb398c3608315468cd036d107143fe',
 [runtime+'world.js']:'6f30da7d2118b615db04e3fabad8872bdf79dc1a',
 [runtime+'v10-42-r7-room-objective-director.js']:'abcf0299d3c1027288638ce265298dc72861ea5f',
 [runtime+'v10-42-r8-breakable-interaction-director.js']:'6ae9990dc7c060ce3abfb7f1fab74d65bde2a1e8',
 [runtime+'v10-42-r10-breakable-objective-runtime.js']:'701bf00bf8400a8343166eaf9cebdc036052578b',
 [runtime+'v10-42-r15-npc-expansion.js']:'ac4a3e131ea837f2a5a803cc6b5bab5fb6564e8a',
 [runtime+'v10-42-stage7-npc-merchant.js']:'3cef46fad20f8f8fc6c0541b6b10d0ce43f4c5ea',
 [runtime+'v10-42-r115-floor-trials.js']:'6510318e6680a4b671dd171f03db1f61fbbee685',
 [runtime+'v10-42-r94-enemy-identity.js']:'39351dbabd6c4224cc4575961aad6dfcdf921cff'};
const placementNames=['systems.js','game-core.js','v10-42-stage6-zone-gameplay.js'];
const read=(r,p)=>fs.readFileSync(path.join(r,p),'utf8');
const place=(r,p,s)=>{const target=path.join(r,p);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,s)};
function requireNewOutput(input,out){
 assert.notEqual(input,out);
 assert(!input.startsWith(out+path.sep)&&!out.startsWith(input+path.sep),'input/output must be separate scratch trees');
 assert(!fs.existsSync(out)||fs.readdirSync(out).length===0,'output must be empty');
}
export function prepareCombined(input,out,options={}){
 const src=path.resolve(input),dest=path.resolve(out);requireNewOutput(src,dest);
 // All 31 inputs must be exact, including gate, package and route test.
 for(const [p,hash] of Object.entries(inputs))assert.equal(blobSha(read(src,p)),hash,'Reconcile source: '+p);
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-r490-preparation-'));
 try{
  const sprite=path.join(root,'sprite'),placements=path.join(root,'placement');
  const spriteHashes=prepare(src,sprite,options);
  const helper=fileURLToPath(new URL('prepare-safe-emergency-gallery.mjs',import.meta.url));
  const run=spawnSync(process.execPath,[helper,src,placements],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr||run.stdout);
  const files=Object.fromEntries(Object.keys(spriteHashes).map(p=>[p,read(sprite,p)]));
  for(const n of placementNames)files[runtime+n]=read(placements,runtime+n);
  files[runtime+'systems.js']=patchGentleOpeningGalleryDepth(patchWindPickupExclusion(patchLockedThresholdPickups(files[runtime+'systems.js'])));
  files[runtime+'game-core.js']=patchFinalWorldDoorwayRepair(files[runtime+'game-core.js']);
  files[runtime+'game-play.js']=patchBridgeEmergencySupplies(read(src,runtime+'game-play.js'));
  // Preserve all existing Stage8 assertions; select a legal pre-story step
  // and report predicate diagnostics rather than relying on a random corner.
  const stage8Path=base+'tests/browser/v10-41-stage8-environmental-storytelling.mjs';
  const stage8=fs.readFileSync(new URL('stage8-movement-fixture-contract.mjs',import.meta.url),'utf8');
  const assertions=s=>s.split('\n').filter(l=>/assert\./.test(l)).map(l=>l.trim());
  const originalAssertions=assertions(read(src,stage8Path)),candidateAssertions=assertions(stage8);
  assert.equal(originalAssertions.length,30,'expect original Stage8 assertion count');
  let cursor=0;for(const line of candidateAssertions)if(line===originalAssertions[cursor])cursor++;
  assert.equal(cursor,originalAssertions.length,'all original Stage8 assertions retained in order');
  assert.equal(candidateAssertions.length,34,'four additional Stage8 assertions');
  files[stage8Path]=stage8;
  // Actual native full-game contract qualified against complete R489 CI artifact.
  const fullBrowserPath=base+'tests/browser/v10-42-r490-full-player-sprite.mjs';
  assert(!fs.existsSync(path.join(src,fullBrowserPath)),'Reconcile existing successor browser contract');
  files[fullBrowserPath]=fs.readFileSync(new URL('v10-42-r490-full-player-sprite.mjs',import.meta.url),'utf8');
  const censusPath=base+'tests/browser/v10-42-r490-generated-floor-census.mjs';
  assert(!fs.existsSync(path.join(src,censusPath)),'Reconcile existing successor census');
  files[censusPath]=fs.readFileSync(new URL('v10-42-r490-generated-floor-census.mjs',import.meta.url),'utf8');
  const campaignPath=base+'tests/v10-42-r87-fifteen-floor-campaign.mjs';
  files[campaignPath]=patchBridgeCampaignContract(read(src,campaignPath));
  files[runtime+"v10-42-r115-floor-trials.js"]=patchOathbreakerEntranceSafety(read(src,runtime+"v10-42-r115-floor-trials.js"));
  files[runtime+"v10-41-dungeon-combat-safety.js"]=patchOathbreakerNamedPriority(read(src,runtime+"v10-41-dungeon-combat-safety.js"));
  for(const name of ["v10-42-r490-assisted-campaign.mjs","v10-42-r490-oathbreaker-census.mjs"]){const testPath=base+"tests/browser/"+name;assert(!fs.existsSync(path.join(src,testPath)));files[testPath]=fs.readFileSync(new URL(name,import.meta.url),"utf8");}
  // Both public aliases describe the actual combined change, including the
  // placement safety work. Keep earlier R489 notes and access gate unchanged.
  for(const p of ['arcade/c64-dungeon-carnage/index.html',base+'index.html']){
   const old='Existing gameplay and protected access remain unchanged.</p>\n            <p>R489 preserves';
   const next='Emergency galleries avoid unsafe room and doorway locations; doorway pickups remain on their proven accessible or explicitly gated side, and wind-tunnel footprints are reserved against generated and live pickups. Bridge emergency supplies use separate safe tiles or direct delivery if necessary. Existing combat, progression and protected access remain unchanged.</p>\n            <p>R489 preserves';
   assert.equal(files[p].split(old).length,2,'combined release note changed: '+p);files[p]=files[p].replace(old,next);
  }
  assert.equal(Object.keys(files).length,19);
  for(const [p,s] of Object.entries(files)){
   // Gate and package inputs are intentionally not outputs.
   place(root,'validation/'+p,s);
   if(!/\.m?js$/.test(p))continue;
   const check=spawnSync(process.execPath,['--check',path.join(root,'validation',p)],{encoding:'utf8'});
   assert.equal(check.status,0,p+': '+check.stderr);
  }
  // Only after complete preparation and syntax validation write the outputs.
  requireNewOutput(src,dest);
  for(const [p,s] of Object.entries(files))place(dest,p,s);
  return Object.fromEntries(Object.entries(files).sort(([a],[b])=>a.localeCompare(b)).map(([p,s])=>[p,blobSha(s)]));
 }finally{fs.rmSync(root,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 assert.ok(process.argv[2]&&process.argv[3],'INPUT OUTPUT required');
 console.log(JSON.stringify(prepareCombined(process.argv[2],process.argv[3]),null,2));
}
