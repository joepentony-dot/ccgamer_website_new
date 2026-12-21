import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";
import {createRequire} from "node:module";
import {blobSha} from "./patch-game-renderer.mjs";
const {createCanvas}=createRequire(import.meta.url)("@napi-rs/canvas");
const root=process.argv[2],out=process.argv[3],read=(r,p)=>fs.readFileSync(path.join(r,p),"utf8");
const base="arcade/lost-sizzler/",name="player-frame-runtime.bundle.js";
const gate=read(root,"js/ccg-play-maintenance-owner-gate.js"),pack=read(root,"scripts/build-c64-dungeon-carnage-itch-package.mjs");
assert.equal(blobSha(gate),"95f4c2aa06ebd06aedce743dfe218c8da9eff481");
assert.equal(blobSha(pack),"5b4ce5b37ef85752755561c2647090df02f2ec89");
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert.ok(i>=0&&j>i);return s.slice(i,j)};
const actualGate=cut(gate,"function bootstrapProtectedRuntimeDuringParse(","function snapshotOwnerHint(");
const transform=vm.runInNewContext(cut(pack,"function transformIndex(","async function collectManifest(")+"\ntransformIndex",{fail:s=>{throw Error(s)}});
const version=JSON.parse(read(out,base+"version.json")),token=version.cacheToken;
const bundle=read(out,base+"js/"+name),bootstrap=read(out,base+"js/v10-42-bootstrap.js");
assert.ok(bootstrap.includes('const BUILD="'+version.build+'"'));assert.ok(bootstrap.includes('const CACHE="'+token+'"'));
const tags=html=>Array.from(html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g),m=>{
  const attrs=Array.from(m[1].matchAll(/([^\s=]+)(?:="([^"]*)")?/g),r=>({name:r[1],value:r[2]??""}));
  return {attrs,body:m[2],src:attrs.find(x=>x.name==="src")?.value||null};
});
const protectedTags=html=>tags(html).filter(x=>x.attrs.some(v=>v.name==="type"&&v.value==="application/ccg-protected-runtime")&&x.attrs.some(v=>v.name==="data-ccg-protected-runtime"));
const filename=p=>String(p?.src||p).split("?")[0].split("/").pop();
function verifyPage(p){
  const before=read(root,p),html=read(out,p),old=protectedTags(before),fresh=protectedTags(html);
  assert.equal(fresh.length,old.length+1);
  const order=fresh.map(filename),idx=order.indexOf(name);
  assert.equal(order[idx+1],"game-render.js");assert.equal(order[idx-1],"game-play.js");
  assert.deepEqual(order.filter(x=>x!==name),old.map(filename));
  const all=tags(html),nr=all.filter(x=>filename(x)===name);
  assert.equal(nr.length,1);assert.equal(nr[0].src,"js/"+name+"?v="+token);
  assert.ok(nr[0].attrs.some(x=>x.name==="type"&&x.value==="application/ccg-protected-runtime"));
  assert.ok(nr[0].attrs.some(x=>x.name==="data-ccg-protected-runtime"));
  const gateBefore=tags(before).find(x=>x.src?.includes("ccg-play-maintenance-owner-gate.js"));
  const gateNow=all.find(x=>x.src?.includes("ccg-play-maintenance-owner-gate.js"));
  assert.deepEqual(gateNow,gateBefore,"No website access gate change");
  assert.equal(html.includes("20261221r489"),false);
  assert.ok(html.includes('content="'+version.build+'"')&&html.includes('content="'+token+'"'));
  return {html,rows:fresh};
}
async function exercise(rows,parser){
  const loaded=[],written=[],window={},document={readyState:parser?"loading":"complete",body:{dataset:{}},dispatchEvent(){},querySelectorAll(){return placeholders},createElement(tag){
    if(tag==="canvas")return createCanvas(64,64);
    const attrs={},events={};return {attrs,events,setAttribute(k,v){attrs[k]=v},addEventListener(k,f){events[k]=f}};
  },write(s){written.push(s);queueMicrotask(()=>context.finishParser())}};
  const placeholders=rows.map(row=>({attributes:row.attrs,src:row.src,textContent:row.body,getAttribute:k=>row.attrs.find(a=>a.name===k)?.value??null,remove(){},replaceWith(script){
    const path=script.attrs.src||"";const file=filename(path);
    assert.equal(Object.hasOwn(script.attrs,"data-ccg-protected-runtime"),false);
    assert.equal(Object.hasOwn(script.attrs,"type"),false);
    if(path){loaded.push(file);
      if(file===name)vm.runInContext(bundle,context);
      if(file==="game-render.js")assert.ok(window.CCGDungeonPlayerFrameArt,"bundle must actually execute before renderer");
      queueMicrotask(()=>script.events.load?.());
    }
  }}));
  const context=vm.createContext({window,document,console,Event:class{},finishRuntimeBoot:()=>"booted",mark(){}});
  vm.runInContext('let runtimeAccessGranted=false,runtimeBootPromise=null,runtimeParserResolve=null;const PROTECTED_RUNTIME_TYPE="application/ccg-protected-runtime",parserBoundaryEligible='+parser+';'+actualGate+'\nfunction grantFixtureAccess(){runtimeAccessGranted=true}function finishParser(){runtimeParserResolve("parser-booted")}',context);
  await assert.rejects(context.bootstrapProtectedRuntime(),/not been validated/);
  assert.equal(loaded.length,0);assert.equal(written.length,0);assert.equal(window.CCGDungeonPlayerFrameArt,undefined);
  // Non-production controlled test fixture only: exercise existing authorised loader branches.
  context.grantFixtureAccess();await context.bootstrapProtectedRuntime();
  if(parser){
    assert.equal(written.length,1);const scripts=tags(written[0]),order=scripts.map(filename);
    assert.equal(order[order.indexOf(name)+1],"game-render.js");
    assert.ok(scripts.every(x=>!x.attrs.some(a=>a.name==="data-ccg-protected-runtime")));
  }else{
    assert.equal(loaded[loaded.indexOf(name)+1],"game-render.js");assert.ok(window.CCGDungeonPlayerFrameArt);
  }
}
for(const p of ["arcade/c64-dungeon-carnage/index.html",base+"index.html"]){
  const {rows,html}=verifyPage(p);
  await exercise(rows,false);await exercise(rows,true);
  if(p===base+"index.html"){
    const offline=transform(html,token),scripts=tags(offline),order=scripts.map(filename);
    assert.equal(order[order.indexOf(name)+1],"game-render.js");
    assert.equal(scripts.filter(x=>filename(x)===name).length,1);
    assert.equal(offline.includes("data-ccg-protected-runtime"),false);
    assert.ok(offline.includes("CCGDungeonCarnageItchPackage=true"));
    assert.ok(!offline.includes("ccg-supabase-client.js")&&!offline.includes("ccg-play-maintenance-owner-gate.js"));
  }
}
assert.match(pack,/const INCLUDE_DIRS=\["css","js","assets"\]/);
assert.match(pack,/for\(const name of INCLUDE_DIRS\)await copyTree/);
console.log(JSON.stringify({routes:2,unauthorisedLoaderRejects:4,authorisedDeferredLoaderPasses:2,authorisedParserOrderPasses:2,protectedAccessUnchanged:true,versionToken:token,actualItchIndexTransformPass:true,packageCopiesJsDirectory:true,limitation:"isolated actual loader function harness and index transform, no browser or full package build"},null,2));
