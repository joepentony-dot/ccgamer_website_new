import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const boot=fs.readFileSync(new URL("../js/ccg-c64/coi-bootstrap.js",import.meta.url),"utf8");
const html=fs.readFileSync(new URL("../emulator/c64/index.html",import.meta.url),"utf8");
const app=fs.readFileSync(new URL("../js/ccg-c64/app.js",import.meta.url),"utf8");
const expected="/js/ccg-c64/app.js?ccg_rev=20261226_aztec_owner_d64_local_v2";
assert.ok(html.includes('src="/js/ccg-c64/coi-bootstrap.js?ccg_rev=20261226_aztec_owner_d64_local_v2"'));
assert.equal((boot.match(/await import\(APP_URL\)/g)||[]).length,2);
const source=boot.replaceAll("await import(APP_URL)","await loadApp(APP_URL)")
  .replace("void start();","globalThis.completion = start();");

async function startup({isolated=true,ios=false,secure=true,explicit}={}){
  const window={crossOriginIsolated:isolated,isSecureContext:secure};
  if(explicit!==undefined) window.CCG_DESKTOP_CABINETS_ENABLED=explicit;
  const calls=[];
  const context=vm.createContext({
    window, navigator:{userAgent:ios?"iPhone":"Desktop",platform:"",maxTouchPoints:0},
    document:{querySelector:()=>null}, SharedArrayBuffer,
    sessionStorage:{removeItem(){}},
    console:{warn(){},error(){}},
    loadApp:async url=>calls.push({url,enabled:window.CCG_DESKTOP_CABINETS_ENABLED}),
  });
  vm.runInContext(source,context);
  await context.completion;
  assert.equal(calls.length,1);
  assert.equal(calls[0].url,expected);
  return calls[0].enabled;
}
test("real isolated production bootstrap enables desktop cabinet release before app import",async()=>{
  assert.equal(await startup(),true);
});
test("real iOS and non-secure compatibility startup retains the same flag policy",async()=>{
  assert.equal(await startup({isolated:false,ios:true}),true);
  assert.equal(await startup({isolated:false,secure:false}),true);
});
test("explicit off remains off in both startup modes",async()=>{
  assert.equal(await startup({explicit:false}),false);
  assert.equal(await startup({isolated:false,ios:true,explicit:false}),false);
});
test("flag still cannot mount mobile, unapproved or protected game artwork",()=>{
  const begin=app.indexOf("function canMountDesktopArtwork(");
  const end=app.indexOf("async function mountSelectedDesktopArtwork",begin);
  assert.ok(begin>=0&&end>begin);
  const create=new Function("window","screenStage",app.slice(begin,end)+"\nreturn canMountDesktopArtwork;");
  const normal={id:"owner-crt-example",title:"Example",approved:true};
  const allowed=(desktop,enabled,entry)=>Boolean(create({CCG_DESKTOP_CABINETS_ENABLED:enabled,
    matchMedia:()=>({matches:desktop})},{ })(entry));
  assert.equal(allowed(true,true,normal),true);
  assert.equal(allowed(false,true,normal),false);
  assert.equal(allowed(true,undefined,normal),false);
  assert.equal(allowed(true,false,normal),false);
  assert.equal(allowed(true,true,{...normal,approved:false}),false);
  for(const [id,title] of [["blast-0448","FaceOff!"],["owner-crt-more-dropzone","Dropzone"],
    ["owner-crt-more-crossfiresierraonline-0c60e852f438","Crossfire"],
    ["owner-crt-more-aztec-challenge","Aztec Challenge"],["owner-crt-more-paradroid","Paradroid"]]){
    assert.equal(allowed(true,true,{id,title,approved:true}),false,id);
  }
});
