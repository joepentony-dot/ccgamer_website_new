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
const base='arcade/lost-sizzler/',runtime=base+'js/';
const inputs={...JSON.parse(fs.readFileSync(new URL('sources.json',import.meta.url),'utf8')),
 [runtime+'systems.js']:'c92715fc220d9602760813b08a349cfc1cd43b81',
 [runtime+'game-core.js']:'6c3e2b04e86d7841e132b3a3c4a3c3defb965aa1',
 [runtime+'v10-42-stage6-zone-gameplay.js']:'e4033356a8fb398c3608315468cd036d107143fe'};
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
 // All original 16 inputs must be exact, including gate, package and route test.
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
  files[runtime+'systems.js']=patchLockedThresholdPickups(files[runtime+'systems.js']);
  files[runtime+'game-core.js']=patchFinalWorldDoorwayRepair(files[runtime+'game-core.js']);
  // Both public aliases describe the actual combined change, including the
  // placement safety work. Keep earlier R489 notes and access gate unchanged.
  for(const p of ['arcade/c64-dungeon-carnage/index.html',base+'index.html']){
   const old='Existing gameplay and protected access remain unchanged.</p>\n            <p>R489 preserves';
   const next='Emergency galleries avoid unsafe room and doorway locations; doorway pickups remain on their proven accessible or explicitly gated side. Existing combat, progression and protected access remain unchanged.</p>\n            <p>R489 preserves';
   assert.equal(files[p].split(old).length,2,'combined release note changed: '+p);files[p]=files[p].replace(old,next);
  }
  assert.equal(Object.keys(files).length,10);
  for(const [p,s] of Object.entries(files)){
   // Gate and package inputs are intentionally not outputs.
   place(root,'validation/'+p,s);
   if(!p.endsWith('.js'))continue;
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
