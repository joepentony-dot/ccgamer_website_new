import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {createHash} from "node:crypto";
import test from "node:test";
import {buildReceipt,releaseAssets,legacyHash} from "../scripts/build-public-release-receipt.mjs";
test("exact existing ordered release fingerprint, UTF-8 decode, legacy digest and asset change",async()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-release-receipt-"));
  try{
    const source=fs.readFileSync("js/ccg-release-check.js","utf8");
    const assets=releaseAssets(source);
    assert.equal(assets.length,19);
    for(const asset of assets){
      const p=path.join(root,asset.slice(1));
      fs.mkdirSync(path.dirname(p),{recursive:true});
      fs.copyFileSync(asset.slice(1),p);
    }
    // Exercise BOM and non-ASCII parity against Fetch Response.text().
    const file=path.join(root,assets.at(-1).slice(1));
    fs.appendFileSync(file,"\n/* café ✓ */");
    fs.writeFileSync(file,Buffer.concat([Buffer.from([239,187,191]),fs.readFileSync(file)]));
    const parts=[];
    for(const asset of assets)parts.push(asset,await new Response(fs.readFileSync(path.join(root,asset.slice(1)))).text());
    const text=parts.join("\n--CCG-RELEASE--\n");
    const receipt=buildReceipt(root);
    assert.equal(receipt.sha256,createHash("sha256").update(text).digest("hex"));
    const hashCode=source.match(/let hash = 2166136261;[\s\S]*?return \(hash >>> 0\)\.toString\(16\)\.padStart\(8, "0"\);/)[0];
    assert.equal(receipt.legacy,new Function("text",hashCode)(text));
    assert.equal(receipt.legacy,legacyHash(text));
    assert.deepEqual(buildReceipt(root),receipt);
    fs.appendFileSync(file,"\n/* changed */");
    assert.notEqual(buildReceipt(root).sha256,receipt.sha256);
    assert.notEqual(buildReceipt(root).legacy,receipt.legacy);
    fs.rmSync(file);
    assert.throws(()=>buildReceipt(root));
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});
test("reject ambiguous, duplicate and unsafe asset contracts",()=>{
  for(const source of ['const RELEASE_ASSETS = ["/../bad.js"];','const RELEASE_ASSETS = ["/a.js","/a.js"];','const RELEASE_ASSETS = ["/a.js"]; const RELEASE_ASSETS = ["/b.js"];','const RELEASE_ASSETS = ["https://outside.test/a.js"];'])assert.throws(()=>releaseAssets(source));
});
