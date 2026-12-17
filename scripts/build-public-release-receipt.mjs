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

// Staging-only materialisation. No source tree or symlink target is writable.
export const RECEIPT_PATH="/data/public-release-receipt.json";
export function receiptBytes(root){return JSON.stringify(buildReceipt(root))+"\n";}
export function stageReceipt(root,{check=false}={}){
  root=fs.realpathSync(root);
  if(fs.existsSync(path.join(root,".git"))||fs.existsSync(path.join(root,"scripts","build-public-release-receipt.mjs")))throw Error("Refusing to write receipt in source repository");
  const data=fs.realpathSync(path.join(root,"data"));
  if(data!==path.join(root,"data")||!fs.statSync(data).isDirectory())throw Error("Unsafe receipt directory");
  const output=path.join(root,RECEIPT_PATH.slice(1));
  const exists=()=>{try{return fs.lstatSync(output);}catch(error){if(error.code==="ENOENT")return null;throw error;}};
  const previous=exists();
  if(previous&&!previous.isFile())throw Error("Unsafe receipt destination");
  const expected=receiptBytes(root);
  if(check){
    if(!previous||fs.readFileSync(output,"utf8")!==expected)throw Error("Missing or stale staged release receipt");
    return expected;
  }
  if(previous&&fs.readFileSync(output,"utf8")===expected)return expected;
  const tmp=fs.mkdtempSync(path.join(data,".release-receipt-"));
  try{
    const file=path.join(tmp,"receipt.json");
    fs.writeFileSync(file,expected,{encoding:"utf8",flag:"wx"});
    fs.renameSync(file,output);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
  return expected;
}

// Verify the actual served receipt and every constituent asset against the
// exact local staging tree. This is release qualification, not browser work.
export async function verifyServedReceipt(root,origin,{fetcher=fetch}={}){
  root=fs.realpathSync(root);
  const base=new URL(origin);
  if(!["http:","https:"].includes(base.protocol)||base.username||base.password||base.pathname!=="/"||base.search||base.hash)throw Error("Expected clean HTTP(S) origin");
  if(base.protocol!=="https:"&&!["127.0.0.1","localhost","[::1]"].includes(base.hostname))throw Error("Non-local verification requires HTTPS");
  const expected=stageReceipt(root,{check:true});
  const assets=releaseAssets(new TextDecoder().decode(fs.readFileSync(path.join(root,"js/ccg-release-check.js"))));
  const checked=[];
  for(const asset of [RECEIPT_PATH,...assets]){
    const url=new URL(asset,base);
    url.searchParams.set("ccg-release-check",String(Date.now()));
    const response=await fetcher(url.href,{cache:"no-store",redirect:"error",headers:{"cache-control":"no-cache"},signal:AbortSignal.timeout(15000)});
    if(response.status!==200||response.redirected||response.url!==url.href)throw Error("Invalid served response: "+asset);
    if(asset===RECEIPT_PATH&&!/^application\/json(?:\s*;|$)/i.test(response.headers.get("content-type")||""))throw Error("Invalid served receipt MIME type");
    const body=Buffer.from(await response.arrayBuffer());
    const local=asset===RECEIPT_PATH?Buffer.from(expected):fs.readFileSync(path.join(root,asset.slice(1)));
    if(!body.equals(local))throw Error("Served bytes differ: "+asset);
    checked.push({path:asset,bytes:body.length,sha256:createHash("sha256").update(body).digest("hex")});
  }
  return {passed:true,origin:base.origin,checked};
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [root,mode,origin,...rest]=process.argv.slice(2);
  if(!root||rest.length||(!mode&&origin)|| (mode&&!["--write","--check","--verify-served"].includes(mode)) || (mode==="--verify-served"?!origin:!!origin))throw Error("Usage: node scripts/build-public-release-receipt.mjs <stage> [--write|--check|--verify-served <origin>]");
  if(mode==="--verify-served")process.stdout.write(JSON.stringify(await verifyServedReceipt(root,origin))+"\n");
  else process.stdout.write(mode?stageReceipt(root,{check:mode==="--check"}):receiptBytes(root));
}
