// Offline build prototype. Read the browser's existing ordered asset contract
// instead of maintaining a second list. No production integration yet.
import fs from "node:fs";
import path from "node:path";
import {createHash} from "node:crypto";
import {fileURLToPath} from "node:url";

export function releaseAssets(source) {
  const declarations=[...source.matchAll(/\bconst RELEASE_ASSETS = \[([\s\S]*?)\];/g)];
  if(declarations.length!==1)throw Error("Missing or ambiguous release asset list");
  const assets=JSON.parse("["+declarations[0][1]+"]");
  if(!Array.isArray(assets)||!assets.length||new Set(assets).size!==assets.length||
    assets.some(p=>typeof p!=="string"||!/^\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+\.(?:js|css)$/.test(p)))throw Error("Unsafe release assets");
  return assets;
}
export function legacyHash(text) {
  let hash=2166136261;
  for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}
  return (hash>>>0).toString(16).padStart(8,"0");
}
export function buildReceipt(root) {
  root=fs.realpathSync(root);
  const resolveAsset=asset=>{
    const file=fs.realpathSync(path.join(root,asset.slice(1)));
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error("Unsafe release asset "+asset);
    // Fetch Response.text() decodes UTF-8 and strips a leading BOM.
    return new TextDecoder().decode(fs.readFileSync(file));
  };
  const assets=releaseAssets(resolveAsset("/js/ccg-release-check.js"));
  const parts=[];
  for(const asset of assets)parts.push(asset,resolveAsset(asset));
  const text=parts.join("\n--CCG-RELEASE--\n");
  return {schema:1,assetCount:assets.length,assetsSha256:createHash("sha256").update(assets.join("\n")).digest("hex"),
    assetsLegacy:legacyHash(assets.join("\n")),sha256:createHash("sha256").update(text).digest("hex"),legacy:legacyHash(text)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const root=process.argv[2];
  if(!root)throw Error("Usage: node scripts/build-public-release-receipt.mjs <disposable-stage>");
  const receipt=buildReceipt(root);
  // Print only; no files written and no deployment side effects.
  process.stdout.write(JSON.stringify(receipt)+"\n");
}
