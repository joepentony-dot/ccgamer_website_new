// Isolated release preparation only. Do not execute against a live checkout.
// R490 is a proposed successor identity; re-reconcile all inputs after #3431 is live.
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import {pathToFileURL} from "node:url";
import {patchGameRenderer,blobSha} from "./patch-game-renderer.mjs";
const base="arcade/lost-sizzler/";
const bundleName="player-frame-runtime.bundle.js";
export const expected=Object.freeze({
  "arcade/c64-dungeon-carnage/index.html":"e00873d39539ca9b9e1ad3bf2680ced3add4f2a9",
  [base+"index.html"]:"656ae076e3333ad77904cf28fbec0fe60d0b7882",
  [base+"js/v10-42-bootstrap.js"]:"7d0bfd5d78312af1c067dce06dea49093db746fe",
  [base+"version.json"]:"6f4b40ba0a07cfb69071d7f963b3c0daea815bcc",
  [base+"js/v10-42-r80-wearable-equipment.js"]:"015fb4c2863c6c05dc195dac80dbaafee483bfd1",
  [base+"js/game-render.js"]:"7a375274add040167b01c7275d67297fd8bff25f",
});
const one=(s,a,b)=>{assert.equal(s.split(a).length,2,"Expected unique exact source anchor "+a.slice(0,80));return s.replace(a,b)};
export function patchWearable(source){
  assert.equal(blobSha(source),expected[base+"js/v10-42-r80-wearable-equipment.js"],"Reconcile updated gear runtime before preparation");
  return one(source,'const name=String(item.name||"").toUpperCase(),named=GEAR_NAMES[slot].findIndex(n=>name===n||name.endsWith(" "+n));',`const name=String(item.name||"").toUpperCase().trim(),names=GEAR_NAMES[slot];
      // Prefer exact identity, then the longest suffix: VAULT RUNNER BOOTS
      // must not use the ordinary RUNNER BOOTS menu/world artwork.
      const exact=names.indexOf(name),named=exact>=0?exact:names.map((n,i)=>({n,i})).filter(({n})=>name.endsWith(" "+n)).sort((a,b)=>b.n.length-a.n.length)[0]?.i??-1;`);
}
export function prepare(input,out,{date="20261221",revision=490}={}){
  assert.match(date,/^\d{8}$/);assert.ok(Number.isInteger(revision)&&revision>489);
  const iso=date.slice(0,4)+"-"+date.slice(4,6)+"-"+date.slice(6,8);
  assert.equal(new Date(iso+"T00:00:00Z").toISOString().slice(0,10),iso);
  const inputRoot=path.resolve(input),outputRoot=path.resolve(out);
  assert.notEqual(outputRoot,inputRoot);
  assert.ok(!inputRoot.startsWith(outputRoot+path.sep)&&!outputRoot.startsWith(inputRoot+path.sep),"Use independent scratch source and output directories");
  assert.ok(!fs.existsSync(outputRoot)||fs.readdirSync(outputRoot).length===0,"Require an empty output directory; never overwrite an existing checkout");
  const originals=Object.fromEntries(Object.entries(expected).map(([p,hash])=>{const s=fs.readFileSync(path.join(inputRoot,p),"utf8");assert.equal(blobSha(s),hash,"Source changed: "+p+"; reconcile instead of bypassing");return[p,s]}));
  const token=date+"r"+revision,build="V10.42 r"+revision,release="V10.42 R"+revision;
  const results={};
  const marker='<script type="application/ccg-protected-runtime" data-ccg-protected-runtime src="js/game-render.js?v=20261221r489"></script>';
  const protectedBundle='<script type="application/ccg-protected-runtime" data-ccg-protected-runtime src="js/'+bundleName+'?v=20261221r489"></script>';
  for(const p of ["arcade/c64-dungeon-carnage/index.html",base+"index.html"]){
    let page=one(originals[p],marker,protectedBundle+"\n"+marker);
    page=one(page,'            <p>R489 preserves','            <p>R'+revision+' introduces complete fitted explorer sprites with integrated armour, weapon and carried torch artwork, clearer walk, melee, firing and hurt animation, and matching torch-light and muzzle origins. Existing gameplay and protected access remain unchanged.</p>\n            <p>R489 preserves');
    results[p]=page.replaceAll("20261221r489",token).replaceAll("V10.42 r489",build).replaceAll("V10.42 R489",release);
  }
  results[base+"js/v10-42-bootstrap.js"]=originals[base+"js/v10-42-bootstrap.js"].replaceAll("V10.42 r489",build).replaceAll("20261221r489",token);
  const vers=JSON.parse(originals[base+"version.json"]);Object.assign(vers,{build,cacheToken:token,released:iso});
  results[base+"version.json"]=JSON.stringify(vers,null,2)+"\n";
  results[base+"js/v10-42-r80-wearable-equipment.js"]=patchWearable(originals[base+"js/v10-42-r80-wearable-equipment.js"]);
  results[base+"js/game-render.js"]=patchGameRenderer(originals[base+"js/game-render.js"]);
  results[base+"js/"+bundleName]=fs.readFileSync(new URL(bundleName,import.meta.url),"utf8");
  for(const [p,s] of Object.entries(results)){const target=path.join(outputRoot,p);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,s)}
  return Object.fromEntries(Object.entries(results).map(([p,s])=>[p,blobSha(s)]));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(prepare(process.argv[2],process.argv[3]),null,2));
