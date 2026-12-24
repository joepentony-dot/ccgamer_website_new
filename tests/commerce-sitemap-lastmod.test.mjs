import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { refreshCommerceSitemapLastmods } = require("../tools/seo/commerce-sitemap-lastmod.js");
const origin = "https://www.cheekycommodoregamer.co.uk";
const locs = ["/support.html", "/supporters.html", "/thea1200/", "/work-with-ccg.html"];
const xml = (dates) => '<?xml version="1.0" encoding="UTF-8"?>\n' +
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  locs.map((loc,i)=>'  <url>\n    <loc>'+origin+loc+'</loc>\n    <lastmod>'+dates[i]+'</lastmod>\n  </url>\n').join("") + '</urlset>\n';
const pathFor = loc => loc.slice(1) + (loc.endsWith("/") ? "index.html" : "");
const html = (loc, text) => '<link rel="canonical" href="'+origin+loc+'"><p>'+text+'</p>';
const git = (root, args, env={}) => execFileSync("git",args,{cwd:root,encoding:"utf8",env:{...process.env,...env}}).trim();
const commit = (root, message, date) => git(root,["commit","-qm",message],{GIT_AUTHOR_DATE:date+"T12:00:00Z",GIT_COMMITTER_DATE:date+"T12:00:00Z"});

test("commerce dates follow per-page Git content, not the old child index or unrelated changes",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-commerce-lastmod-"));
  const previous=process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY;
  try{
    delete process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY;
    git(root,["init","-q"]);
    git(root,["config","user.name","CCG fixture"]);
    git(root,["config","user.email","fixture@example.invalid"]);
    for(const loc of locs){
      const page=path.join(root,pathFor(loc));
      fs.mkdirSync(path.dirname(page),{recursive:true});
      fs.writeFileSync(page,html(loc,"original"));
    }
    const map=path.join(root,"sitemap-commerce.xml");
    fs.writeFileSync(map,xml(locs.map(()=>"2024-05-10")));
    git(root,["add","."]);commit(root,"base content","2024-05-10");
    fs.writeFileSync(path.join(root,"support.html"),html(locs[0],"updated support"));
    git(root,["add","support.html"]);commit(root,"support","2026-11-12");
    const guide=path.join(root,"thea1200/index.html");
    fs.writeFileSync(guide,html(locs[2],"updated guide"));
    git(root,["add","thea1200/index.html"]);commit(root,"guide","2026-12-18");
    const today=()=>"2026-12-20";
    const expected=["2026-11-12","2024-05-10","2026-12-18","2024-05-10"];
    assert.equal(refreshCommerceSitemapLastmods(root,today),"2026-12-18");
    assert.equal(fs.readFileSync(map,"utf8"),xml(expected));
    assert.equal(refreshCommerceSitemapLastmods(root,today),"2026-12-18");
    assert.equal(fs.readFileSync(map,"utf8"),xml(expected),"repeat is byte-identical");
    process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY="1";
    fs.writeFileSync(guide,html(locs[2],"temporary preview"));
    assert.equal(refreshCommerceSitemapLastmods(root,today),"2026-12-18");
    assert.equal(fs.readFileSync(map,"utf8"),xml(expected));
    git(root,["add","thea1200/index.html"]);
    assert.equal(refreshCommerceSitemapLastmods(root,today),"2026-12-20");
    assert.equal(fs.readFileSync(map,"utf8"),xml(["2026-11-12","2024-05-10","2026-12-20","2024-05-10"]));
    git(root,["reset","-q","HEAD","--","thea1200/index.html"]);
    git(root,["checkout","--","thea1200/index.html"]);
    assert.equal(refreshCommerceSitemapLastmods(root,today),"2026-12-18");
    const stable=xml(expected);
    for(const bad of [stable.replace(origin+locs[3],"https://example.invalid/work-with-ccg.html"),
                      stable.replace(origin+locs[3],origin+locs[0]),
                      stable.replace(origin+locs[3],origin+"/missing.html"),
                      stable.replace("<lastmod>2026-11-12</lastmod>","")]){
      fs.writeFileSync(map,bad);
      assert.throws(()=>refreshCommerceSitemapLastmods(root,today));
      assert.equal(fs.readFileSync(map,"utf8"),bad,"reject before writing partial output");
    }
    fs.writeFileSync(map,stable);
    fs.writeFileSync(guide,html("/incorrect-canonical/","preview"));
    assert.throws(()=>refreshCommerceSitemapLastmods(root,today),/not self-canonical/);
    assert.equal(fs.readFileSync(map,"utf8"),stable);
  }finally{
    if(previous===undefined)delete process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY;
    else process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY=previous;
    fs.rmSync(root,{recursive:true,force:true});
  }
});

test("final wrapper retains commerce child membership and refreshes only its index date",()=>{
  const source=fs.readFileSync(new URL("../scripts/generate-sitemaps.js",import.meta.url),"utf8");
  const root=path.join(os.tmpdir(),"ccg-commerce-wrapper-fixture");
  const index=path.join(root,"sitemap.xml"),pages=path.join(root,"sitemap-pages.xml");
  const commerce=path.join(root,"sitemap-commerce.xml"),video=path.join(root,"sitemap-videos.xml");
  const block=(name,date)=>"<sitemap><loc>"+origin+"/"+name+"</loc><lastmod>"+date+"</lastmod></sitemap>";
  for(const wasListed of [false,true]){
    const files=new Map([[index,"<sitemapindex>"+block("sitemap-videos.xml","2026-01-01")+(wasListed?block("sitemap-commerce.xml","2024-05-10"):"")+"</sitemapindex>"],
      [commerce,xml(locs.map(()=>"2024-05-10"))],[video,"<urlset/>"],[pages,"<urlset/>"]]);
    const calls=[];
    const mockFs={existsSync:f=>files.has(f),readFileSync:f=>{assert.ok(files.has(f));return files.get(f);},writeFileSync:(f,s)=>files.set(f,s),readdirSync:()=>["sitemap.xml","sitemap-videos.xml","sitemap-commerce.xml","sitemap-games.xml","sitemap-pages.xml"]};
    const mockRequire=id=>{
      if(id==="fs")return mockFs;
      if(id==="path")return path;
      if(id==="child_process")return {spawnSync:()=>({status:0})};
      if(id==="../tools/seo/commerce-sitemap-lastmod.js")return {refreshCommerceSitemapLastmods:r=>{assert.equal(r,root);calls.push("refresh");files.set(commerce,xml(["2024-05-10","2024-05-10","2026-12-18","2024-05-10"]));return "2026-12-18";}};
      if(id==="../tools/seo/generate-sitemap.js"){calls.push("core");files.set(index,"<sitemapindex>"+block("sitemap-games.xml","2026-12-11")+block("sitemap-pages.xml","2026-12-20")+"</sitemapindex>");return {};}
      throw Error("Unexpected dependency "+id);
    };
    vm.runInNewContext(source.replace(/^#!.*$/,""),{require:mockRequire,__dirname:path.join(root,"scripts"),process:{argv:["node","generate-sitemaps.js","--final-pass"],execPath:"node",env:{}},console:{log(){},warn(){},error(){}}});
    assert.deepEqual(calls,["refresh","core"]);
    const final=files.get(index);
    assert.match(final,/sitemap-commerce\.xml<\/loc>\s*<lastmod>2026-12-18<\/lastmod>/);
    assert.match(final,/sitemap-videos\.xml<\/loc>\s*<lastmod>2026-01-01<\/lastmod>/);
    assert.equal((final.match(/sitemap-commerce\.xml/g)||[]).length,1);
  }
});

test("Phase 4D baseline lookup preserves full content history and commerce dates",()=>{
  const workflow=fs.readFileSync(new URL("../.github/workflows/year-platform-archives.yml",import.meta.url),"utf8");
  const start=workflow.indexOf('            if ! git cat-file -e "$BASE_SHA^{commit}"; then');
  const end=workflow.indexOf('            git show "$BASE_SHA:tools/seo/static-pages.json"',start);
  assert.ok(start>=0 && end>start,"baseline lookup must be independently testable");
  const baselineLookup=workflow.slice(start,end).trim();
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-commerce-history-"));
  try{
    const original=path.join(root,"original");
    fs.mkdirSync(original);
    git(original,["init","-q","-b","main"]);
    git(original,["config","user.name","CCG fixture"]);
    git(original,["config","user.email","fixture@example.invalid"]);
    for(const loc of locs){
      const page=path.join(original,pathFor(loc));
      fs.mkdirSync(path.dirname(page),{recursive:true});
      fs.writeFileSync(page,html(loc,"original"));
    }
    const map=path.join(original,"sitemap-commerce.xml");
    fs.writeFileSync(map,xml(locs.map(()=>"2024-05-10")));
    git(original,["add","."]);commit(original,"base content","2024-05-10");
    fs.writeFileSync(path.join(original,"support.html"),html(locs[0],"updated"));
    git(original,["add","support.html"]);commit(original,"support","2026-11-12");
    fs.writeFileSync(path.join(original,"unrelated.txt"),"unrelated");
    git(original,["add","unrelated.txt"]);commit(original,"unrelated","2026-12-19");
    const baseline=git(original,["rev-parse","HEAD"]);
    git(original,["checkout","-q","-b","candidate"]);
    fs.writeFileSync(path.join(original,"candidate.txt"),"candidate");
    git(original,["add","candidate.txt"]);commit(original,"candidate","2026-12-20");

    const broken=path.join(root,"broken"),fixed=path.join(root,"fixed");
    for(const destination of [broken,fixed])git(root,["clone","--quiet","--no-local","--branch","candidate",original,destination]);
    git(broken,["fetch","--quiet","--no-tags","--depth=1","origin",baseline]);
    assert.equal(git(broken,["rev-parse","--is-shallow-repository"]),"true");
    assert.equal(git(broken,["log","-1","--format=%cI","--","support.html"]).slice(0,10),"2026-12-19");

    execFileSync("bash",["-e","-c",baselineLookup],{cwd:fixed,env:{...process.env,BASE_SHA:baseline}});
    assert.equal(git(fixed,["rev-parse","--is-shallow-repository"]),"false");
    assert.equal(git(fixed,["log","-1","--format=%cI","--","support.html"]).slice(0,10),"2026-11-12");
    assert.equal(refreshCommerceSitemapLastmods(fixed,()=>"2026-12-20"),"2026-11-12");
    const expected=xml(["2026-11-12","2024-05-10","2024-05-10","2024-05-10"]);
    assert.equal(fs.readFileSync(path.join(fixed,"sitemap-commerce.xml"),"utf8"),expected);
    assert.equal(refreshCommerceSitemapLastmods(fixed,()=>"2026-12-20"),"2026-11-12");
    assert.equal(fs.readFileSync(path.join(fixed,"sitemap-commerce.xml"),"utf8"),expected);
    assert.throws(()=>execFileSync("bash",["-e","-c",baselineLookup],{cwd:broken,env:{...process.env,BASE_SHA:baseline}}),"already shallow history must fail closed");
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});

test("composer refresh preserves commerce sitemap bytes and rejects incomplete history",()=>{
  const workflow=fs.readFileSync(new URL("../.github/workflows/composer-archives.yml",import.meta.url),"utf8");
  const checkout=workflow.slice(workflow.indexOf("      - name: Check out source branch"),workflow.indexOf("      - name: Set up Node.js"));
  assert.match(checkout,/fetch-depth: 0\b/,"composer source must include complete history");
  const start=workflow.indexOf('            if ! git cat-file -e "$BASE_SHA^{commit}"; then');
  const end=workflow.indexOf('            for file in sitemap.xml sitemap-pages.xml sitemap-games.xml; do',start);
  assert.ok(start>=0 && end>start,"baseline fetch must be independently testable");
  const baselineLookup=workflow.slice(start,end).trim();
  const scope=workflow.slice(workflow.indexOf("      - name: Confirm bounded generated scope"),workflow.indexOf("      - name: Commit generated composer and sitemap outputs"));
  assert.ok(scope.includes('"sitemap-pages.xml"'),"scope guard remains active");
  assert.ok(!scope.includes('"sitemap-commerce.xml"'),"do not allow unrelated commerce rewrites");
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-composer-commerce-history-"));
  try{
    const original=path.join(root,"original");
    fs.mkdirSync(original);
    git(original,["init","-q","-b","main"]);
    git(original,["config","user.name","CCG fixture"]);
    git(original,["config","user.email","fixture@example.invalid"]);
    for(const loc of locs){
      const page=path.join(original,pathFor(loc));
      fs.mkdirSync(path.dirname(page),{recursive:true});
      fs.writeFileSync(page,html(loc,"original"));
    }
    const expected=xml(["2026-11-12","2024-05-10","2024-05-10","2024-05-10"]);
    fs.writeFileSync(path.join(original,"sitemap-commerce.xml"),xml(locs.map(()=>"2024-05-10")));
    git(original,["add","."]);commit(original,"base content","2024-05-10");
    fs.writeFileSync(path.join(original,"support.html"),html(locs[0],"updated support"));
    fs.writeFileSync(path.join(original,"sitemap-commerce.xml"),expected);
    git(original,["add","."]);commit(original,"support","2026-11-12");
    fs.writeFileSync(path.join(original,"unrelated.txt"),"unrelated");
    git(original,["add","unrelated.txt"]);commit(original,"unrelated","2026-12-19");
    const baseline=git(original,["rev-parse","HEAD"]);
    git(original,["checkout","-q","-b","candidate"]);
    fs.writeFileSync(path.join(original,"composer.txt"),"composer only");
    git(original,["add","composer.txt"]);commit(original,"composer","2026-12-20");

    const full=path.join(root,"full"),shallow=path.join(root,"shallow");
    for(const destination of [full,shallow])git(root,["clone","--quiet","--no-local","--branch","candidate",original,destination]);
    git(shallow,["fetch","--quiet","--no-tags","--depth=1","origin",baseline]);
    assert.equal(git(shallow,["rev-parse","--is-shallow-repository"]),"true");
    refreshCommerceSitemapLastmods(shallow,()=>"2026-12-20");
    assert.notEqual(fs.readFileSync(path.join(shallow,"sitemap-commerce.xml"),"utf8"),expected,"old shallow fetch corrupts an unrelated commerce sitemap");
    assert.throws(()=>execFileSync("bash",["-e","-c",baselineLookup],{cwd:shallow,env:{...process.env,BASE_SHA:baseline}}),"incomplete history must fail closed");

    execFileSync("bash",["-e","-c",baselineLookup],{cwd:full,env:{...process.env,BASE_SHA:baseline}});
    assert.equal(git(full,["rev-parse","--is-shallow-repository"]),"false");
    assert.equal(refreshCommerceSitemapLastmods(full,()=>"2026-12-20"),"2026-11-12");
    assert.equal(fs.readFileSync(path.join(full,"sitemap-commerce.xml"),"utf8"),expected);
    assert.equal(git(full,["status","--porcelain"]),"","unrelated composer refresh must not dirty commerce");
    // When the baseline is genuinely absent, a complete fetch must recover it.
    const later=path.join(original,"new-base.txt");
    fs.writeFileSync(later,"new baseline");
    git(original,["add","new-base.txt"]);commit(original,"new baseline","2026-12-20");
    const missing=git(original,["rev-parse","HEAD"]);
    assert.throws(()=>git(full,["cat-file","-e",missing+"^{commit}"]));
    execFileSync("bash",["-e","-c",baselineLookup],{cwd:full,env:{...process.env,BASE_SHA:missing}});
    assert.equal(git(full,["cat-file","-t",missing]),"commit");
    assert.equal(git(full,["rev-parse","--is-shallow-repository"]),"false");
    assert.equal(refreshCommerceSitemapLastmods(full,()=>"2026-12-20"),"2026-11-12");
    assert.equal(fs.readFileSync(path.join(full,"sitemap-commerce.xml"),"utf8"),expected);
  }finally{fs.rmSync(root,{recursive:true,force:true});}
});

test("publisher sitemap regeneration uses complete source history and refuses unrelated commerce changes",()=>{
  const workflow=fs.readFileSync(new URL("../.github/workflows/publisher-archives.yml",import.meta.url),"utf8");
  const checkout=workflow.slice(workflow.indexOf("      - name: Check out source branch"),workflow.indexOf("      - name: Set up Node.js"));
  assert.match(checkout,/fetch-depth: 0\b/,"publisher source must include complete history");
  const rebuild=workflow.slice(workflow.indexOf("      - name: Rebuild sitemaps"),workflow.indexOf("      - name: Require unrelated commerce sitemap to remain unchanged"));
  const historyCheck='test "$(git rev-parse --is-shallow-repository)" = false';
  assert.ok(rebuild.includes(historyCheck));
  assert.ok(rebuild.indexOf(historyCheck)<rebuild.indexOf("node scripts/generate-sitemaps.js"),"history guard precedes generation");
  const guard=workflow.slice(workflow.indexOf("      - name: Require unrelated commerce sitemap to remain unchanged"),workflow.indexOf("      - name: Validate sitemaps"));
  const commerceCheck="git diff --exit-code HEAD -- sitemap-commerce.xml";
  assert.ok(guard.includes(commerceCheck));
  const commitScope=workflow.split("\n").find(line=>line.trim().startsWith("git add games/publishers "));
  assert.ok(commitScope?.includes("sitemap.xml") && !commitScope.includes("sitemap-commerce.xml"),"publisher output scope unchanged");
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-publisher-commerce-history-"));
  try{
    const original=path.join(root,"original");fs.mkdirSync(original);
    git(original,["init","-q","-b","main"]);
    git(original,["config","user.name","CCG fixture"]);
    git(original,["config","user.email","fixture@example.invalid"]);
    for(const loc of locs){
      const page=path.join(original,pathFor(loc));fs.mkdirSync(path.dirname(page),{recursive:true});
      fs.writeFileSync(page,html(loc,"original"));
    }
    const expected=xml(["2026-11-12","2024-05-10","2024-05-10","2024-05-10"]);
    fs.writeFileSync(path.join(original,"sitemap-commerce.xml"),xml(locs.map(()=>"2024-05-10")));
    git(original,["add","."]);commit(original,"base commerce content","2024-05-10");
    fs.writeFileSync(path.join(original,"support.html"),html(locs[0],"updated support"));
    fs.writeFileSync(path.join(original,"sitemap-commerce.xml"),expected);
    git(original,["add","."]);commit(original,"support","2026-11-12");
    fs.mkdirSync(path.join(original,"games/publishers"),{recursive:true});
    fs.writeFileSync(path.join(original,"games/publishers/index.html"),"publisher archive");
    git(original,["add","."]);commit(original,"unrelated publisher change","2026-12-19");
    const shallow=path.join(root,"shallow"),full=path.join(root,"full");
    git(root,["clone","--quiet","--no-local","--depth=1",original,shallow]);
    git(root,["clone","--quiet","--no-local",original,full]);
    assert.equal(git(shallow,["rev-parse","--is-shallow-repository"]),"true");
    assert.throws(()=>execFileSync("bash",["-e","-c",historyCheck],{cwd:shallow}),"shallow publisher regeneration must stop");
    // Reproduce the previous defect on the same content and tip.
    refreshCommerceSitemapLastmods(shallow,()=>"2026-12-20");
    assert.notEqual(fs.readFileSync(path.join(shallow,"sitemap-commerce.xml"),"utf8"),expected);
    assert.throws(()=>execFileSync("bash",["-e","-c",commerceCheck],{cwd:shallow}),"never allow a dirty child sitemap to be omitted from the index commit");
    execFileSync("bash",["-e","-c",historyCheck],{cwd:full});
    assert.equal(refreshCommerceSitemapLastmods(full,()=>"2026-12-20"),"2026-11-12");
    assert.equal(fs.readFileSync(path.join(full,"sitemap-commerce.xml"),"utf8"),expected);
    execFileSync("bash",["-e","-c",commerceCheck],{cwd:full});
    assert.equal(git(full,["status","--porcelain"]),"");
    // Guard rejects unexpected staged as well as unstaged child modifications.
    fs.writeFileSync(path.join(full,"sitemap-commerce.xml"),xml(locs.map(()=>"2026-12-19")));
    assert.throws(()=>execFileSync("bash",["-e","-c",commerceCheck],{cwd:full}));
    git(full,["add","sitemap-commerce.xml"]);
    assert.throws(()=>execFileSync("bash",["-e","-c",commerceCheck],{cwd:full}));
  } finally { fs.rmSync(root,{recursive:true,force:true}); }
});

test("actual commerce refresh in untracked Pages staging is repaired by the merged deployment restorer",()=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),"ccg-commerce-real-staging-"));
  const previous=process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY;
  try {
    delete process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY;
    git(root,["init","-q","-b","main"]);
    git(root,["config","user.name","CCG fixture"]);git(root,["config","user.email","fixture@example.invalid"]);
    const stage=path.join(root,"_site"), dates=["2026-11-12","2024-05-10","2024-05-10","2024-05-10"];
    for(const loc of locs){
      const page=path.join(root,pathFor(loc));fs.mkdirSync(path.dirname(page),{recursive:true});fs.writeFileSync(page,html(loc,"curated"));
    }
    const block=(name,date)=>"<sitemap><loc>"+origin+"/"+name+"</loc><lastmod>"+date+"</lastmod></sitemap>";
    const childIndex=date=>"<sitemapindex>"+block("sitemap-pages.xml","2024-05-10")+block("sitemap-games.xml","2024-05-10")+block("sitemap-commerce.xml",date)+"</sitemapindex>";
    const sourceFiles={
      "sitemap-pages.xml":'<urlset><url><loc>'+origin+'/home.html</loc><lastmod>2024-05-10</lastmod></url></urlset>',
      "sitemap-games.xml":'<urlset><url><loc>'+origin+'/games/1942/</loc><lastmod>2024-05-10</lastmod></url></urlset>',
      "sitemap-commerce.xml":xml(locs.map(()=>"2024-05-10")),
      "sitemap.xml":childIndex("2024-05-10")
    };
    for(const [name,content] of Object.entries(sourceFiles))fs.writeFileSync(path.join(root,name),content);
    git(root,["add","."]);commit(root,"initial commerce","2024-05-10");
    fs.writeFileSync(path.join(root,"support.html"),html(locs[0],"updated support"));
    git(root,["add","support.html"]);commit(root,"updated support","2026-11-12");
    assert.equal(refreshCommerceSitemapLastmods(root,()=>"2026-12-20"),"2026-11-12");
    sourceFiles["sitemap-commerce.xml"]=xml(dates);sourceFiles["sitemap.xml"]=childIndex("2026-11-12");
    fs.writeFileSync(path.join(root,"sitemap.xml"),sourceFiles["sitemap.xml"]);
    git(root,["add","sitemap.xml","sitemap-commerce.xml"]);commit(root,"authoritative sitemap dates","2026-11-13");
    fs.mkdirSync(stage);
    for(const loc of locs){
      const dest=path.join(stage,pathFor(loc));fs.mkdirSync(path.dirname(dest),{recursive:true});
      fs.copyFileSync(path.join(root,pathFor(loc)),dest);
    }
    for(const name of Object.keys(sourceFiles))fs.copyFileSync(path.join(root,name),path.join(stage,name));
    // The actual staging helper uses _site as its repository root and sees no
    // tracked history, even though Git finds the enclosing source checkout.
    const generated=refreshCommerceSitemapLastmods(stage,()=>"2026-12-20");
    assert.equal(generated,"2026-12-20");
    assert.equal(fs.readFileSync(path.join(stage,"sitemap-commerce.xml"),"utf8"),xml(locs.map(()=>generated)));
    fs.writeFileSync(path.join(stage,"sitemap.xml"),childIndex(generated));
    const script=path.join(stage,"scripts","preserve-sitemap-lastmods.js");
    fs.mkdirSync(path.dirname(script));
    fs.copyFileSync(new URL("../scripts/preserve-sitemap-lastmods.js",import.meta.url),script);
    const restored=JSON.parse(execFileSync(process.execPath,[script,"..","--deployment"],{cwd:stage,encoding:"utf8"}));
    assert.equal(restored.commerceLastmodsRestored,4);
    assert.equal(restored.sitemapIndexLastmodsRestored,1);
    for(const [name,content] of Object.entries(sourceFiles)){
      assert.equal(fs.readFileSync(path.join(stage,name),"utf8"),content,"staged "+name);
      assert.equal(fs.readFileSync(path.join(root,name),"utf8"),content,"untouched source "+name);
    }
    assert.equal(JSON.parse(execFileSync(process.execPath,[script,"..","--deployment"],{cwd:stage,encoding:"utf8"})).commerceLastmodsRestored,0);
  }finally{
    if(previous===undefined)delete process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY;
    else process.env.CCG_SITEMAP_LASTMOD_STAGED_ONLY=previous;
    fs.rmSync(root,{recursive:true,force:true});
  }
});
