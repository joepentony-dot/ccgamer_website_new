import assert from "node:assert/strict";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const presentation = require("../scripts/normalize-composer-presentation.js");

const route = {
  name: "Example Composer",
  slug: "example-composer",
  count: 1,
  c64Count: 0,
  amigaCount: 1
};

test("research-process commentary is removed instead of published", () => {
  const result = presentation.sanitizeBiography(
    "Example Composer wrote music for several games. Reliable biographical sources give his birth year as 1956; a precise public birth date has not been established."
  );
  assert.equal(result.text, "Example Composer wrote music for several games.");
  assert.equal(result.removeBirth, true);
});

test("CCG catalogue wording is rewritten as neutral career copy", () => {
  const result = presentation.sanitizeBiography(
    "Example Composer worked across several platforms. The CCG archive links him to Game One and Game Two."
  );
  assert.doesNotMatch(result.text, /CCG|archive/i);
  assert.match(result.text, /Game credits include Game One and Game Two/);
});

test("composer page presentation removes catalogue counts and platform identity labels", () => {
  const html = `<!doctype html>
<html data-ccg-page="music-composer">
<head>
<title>Example Composer — Amiga Game Music | Cheeky Commodore Gamer</title>
<meta name="description" content="Example Composer biography and source references.">
<meta property="og:title" content="old">
<meta property="og:description" content="old">
<meta name="twitter:title" content="old">
<meta name="twitter:description" content="old">
<script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Person","name":"Example Composer","birthDate":"1956","description":"Example Composer wrote music. Reliable biographical sources give his birth year as 1956; a precise public birth date has not been established."}]}</script>
</head>
<body>
<main class="ccg-composer-page" data-composer-name="Example Composer">
<h1 class="ccg-composer-title">Example Composer — Amiga Music</h1>
<p class="ccg-composer-subtitle">1 linked game credit across Amiga</p>
<p class="ccg-composer-intro">old intro</p>
<div id="composer-content"><article class="ccg-composer-profile"><div>
<h2 class="ccg-composer-profile__title">Example Composer</h2>
<p class="ccg-composer-profile__platform">Amiga</p>
<p class="ccg-composer-profile__facts">1 linked game credit</p>
<p class="ccg-composer-profile__factline"><strong>Born:</strong> 1956</p>
<p class="ccg-composer-profile__bio">Example Composer wrote music. Reliable biographical sources give his birth year as 1956; a precise public birth date has not been established.</p>          
</div></article></div>
<h2 class="ccg-composer-section-title">Games featuring Example Composer</h2>
<ul id="composer-games"><li><span class="ccg-composer-game-title">Example Game</span></li></ul>
<script src="/js/music-composer-pages.js" defer></script>
</main>
</body></html>`;

  const result = presentation.normalizeComposerHtml(html, route);
  assert.match(result, /Example Composer — Game Music/);
  assert.match(result, /Example Composer Music/);
  assert.doesNotMatch(result, /ccg-composer-profile__platform/);
  assert.doesNotMatch(result, /ccg-composer-profile__facts/);
  assert.doesNotMatch(result, /ccg-composer-subtitle/);
  assert.doesNotMatch(result, /<strong>Born:<\/strong>/);
  assert.doesNotMatch(result, /precise public birth date/i);
  assert.doesNotMatch(result, /source references/i);
  assert.match(result, /composer-presentation-runtime\.js/);
  assert.doesNotMatch(result, /"birthDate": "1956"/);
  assert.doesNotMatch(result, /[ \t]+$/m);
});

test("meta descriptions keep useful SEO wording but remove research notes", () => {
  const result = presentation.sanitizeMetaDescription(
    "Shahid Ahmad biography covering Jet Set Willy, Chimera, C64 and Amiga work, Sony PlayStation career, aliases and source references."
  );
  assert.match(result, /Shahid Ahmad/);
  assert.match(result, /Jet Set Willy/);
  assert.doesNotMatch(result, /source references/i);
});

test("composer CLS pilot uses existing directory geometry before deferred runtime", () => {
  const fs = require("node:fs");
  const shell = require("../scripts/normalize-public-header-shell.js");
  for (const slug of ["david-whittaker", "matt-furniss"]) {
    const relativePath = "music/" + slug + "/index.html";
    const source = fs.readFileSync(relativePath, "utf8");
    const marker = ' data-ccg-directory="music-record"';
    assert.equal(source.split(marker).length, 2);
    const options = { root: process.cwd(), relativePath };
    const staged = shell.normaliseHtml(source, options).html;
    const baseline = shell.normaliseHtml(source.replace(marker, ""), options).html;
    assert.equal(staged.replace(marker, ""), baseline);
    assert.equal((staged.match(/href="\/resources\/css\/ccg-archive-directory\.css"/g) || []).length, 1);
    assert.ok(staged.indexOf('href="/resources/css/ccg-archive-directory.css"') < staged.indexOf("</head>"));
    assert.equal(shell.normaliseHtml(staged, options).html, staged);
    assert.match(staged, /<body\b[^>]*data-ccg-directory="music-record"/);
  }
  assert.doesNotMatch(fs.readFileSync("music/neil-brennan/index.html", "utf8"), /data-ccg-directory="music-record"/);
});

test("composer CLS pilot renders the verified existing portraits in generated HTML", () => {
  const fs = require("node:fs");
  const enrich = require("../scripts/enrich-generated-composer-pages.js");
  const metadata = JSON.parse(fs.readFileSync("music/composers/composers.json", "utf8"));
  for (const slug of ["david-whittaker", "matt-furniss"]) {
    const route = metadata.find(item => item.slug === slug);
    assert.ok(route && route.existing && !route.generated);
    assert.ok(fs.existsSync("resources/images/composers/" + slug + ".webp"));
    const image = '<img src="/resources/images/composers/' + slug + '.webp" alt="' + route.name + '" class="ccg-composer-profile__image" loading="eager" fetchpriority="high">';
    const markup = enrich.buildProfileMarkup(route, {bio: "Fixture biography."});
    assert.ok(markup.includes(image));
    assert.doesNotMatch(markup, /ccg-composer-profile--text-only/);
    const source = fs.readFileSync("music/" + slug + "/index.html", "utf8");
    assert.equal(source.split(image).length, 2);
    assert.match(source, /<article class="ccg-composer-profile" data-ccg-research-profile="true"/);
  }
  const control = metadata.find(item => item.slug === "neil-brennan");
  assert.doesNotMatch(enrich.buildProfileMarkup(control, null), /ccg-composer-profile__image/);
  const runtime = fs.readFileSync("js/music-composer-pages.js", "utf8");
  assert.match(runtime, /!researchedProfile\.querySelector\("\.ccg-composer-profile__image"\)/);
});

test("composer CLS pilot gives the measured LCP portraits early priority", () => {
  const fs = require("node:fs");
  for (const slug of ["david-whittaker", "matt-furniss"]) {
    const source = fs.readFileSync("music/" + slug + "/index.html", "utf8");
    const head = source.slice(0, source.indexOf("</head>"));
    const master = head.indexOf('href="/resources/css/ccg-master.css"');
    assert.ok(master > 0);
    for (const hint of ['<link rel="preconnect" href="https://fonts.googleapis.com">', '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>']) {
      assert.equal(source.split(hint).length, 2);
      assert.ok(head.indexOf(hint) >= 0 && head.indexOf(hint) < master);
    }
    assert.match(source, /class="ccg-composer-profile__image" loading="eager" fetchpriority="high"/);
    const href = "/resources/images/composers/" + slug + ".webp";
    const hint = '<link rel="preload" as="image" href="' + href + '" type="image/webp" fetchpriority="high">';
    assert.equal(source.split(hint).length, 2);
    assert.ok(head.indexOf(hint) >= 0 && head.indexOf(hint) < master);
    assert.equal(source.split('<img src="' + href + '"').length, 2);
    const shell = require("../scripts/normalize-public-header-shell.js");
    const options = { root: process.cwd(), relativePath: "music/" + slug + "/index.html" };
    const staged = shell.normaliseHtml(source, options);
    assert.equal(staged.malformed, false);
    assert.ok(staged.applicable);
    assert.equal(staged.html.split(hint).length, 2);
    assert.ok(staged.html.indexOf(hint) < staged.html.indexOf("</head>"));
    assert.equal(shell.normaliseHtml(staged.html, options).html, staged.html);
  }
});

test("composer CLS pilot renders the existing back navigation before runtime", () => {
  const fs = require("node:fs");
  const runtime = fs.readFileSync("js/music-composer-pages.js", "utf8");
  assert.ok(runtime.includes('document.querySelector(".back-button")'));
  const link = '<div class="back-button"><a href="/music/index.html" class="ccg-btn ccg-btn--secondary">← Back to Music Hub</a></div>';
  for (const slug of ["david-whittaker", "matt-furniss"]) {
    const source = fs.readFileSync("music/" + slug + "/index.html", "utf8");
    assert.equal(source.split(link).length, 2);
    assert.ok(source.indexOf("</nav>") < source.indexOf(link));
    assert.ok(source.indexOf(link) < source.indexOf('<h1 class="ccg-composer-title">'));
  }
});

test("existing first-paint composer portraits bypass runtime image discovery, while missing portraits retain the fallback", async () => {
  const fs=require("node:fs"), vm=require("node:vm");
  const source=fs.readFileSync("js/music-composer-pages.js","utf8");
  const start=source.indexOf("  async function renderComposerProfile(");
  const end=source.indexOf("  async function createEssentialTrack(",start);
  assert.ok(start>=0&&end>start);
  for(const [existing,available] of [[true,true],[false,true],[false,false]]){
    let probes=0,inserted=0,removed=0;
    const portrait=existing?{}:null;
    const profile={
      querySelector:selector=>{assert.equal(selector,".ccg-composer-profile__image");return portrait;},
      classList:{remove:()=>{removed++;}},
      insertAdjacentElement:(where,image)=>{assert.equal(where,"afterbegin");assert.equal(image.src,"/resources/images/composers/example.webp");inserted++;}
    };
    const subtitle={textContent:""};
    const ctx={
      document:{getElementById:()=>({querySelector:()=>profile}),querySelector:()=>subtitle,createElement:()=>({})},
      getPlatformLabel:()=>"C64",
      getComposerImagePath:async()=>{probes++;return available?"/resources/images/composers/example.webp":"";}
    };
    vm.runInNewContext(source.slice(start,end)+"\nthis.render=renderComposerProfile;",ctx);
    await ctx.render({slug:"example",name:"Example Composer"},{systems:[],games:[{}]});
    assert.equal(probes,existing?0:1);
    assert.equal(inserted,!existing&&available?1:0);
    assert.equal(removed,inserted);
    assert.equal(subtitle.textContent,"1 linked game credits across C64");
  }
});

test("mobile static composer portrait gets a bounded paint opportunity before catalogue hydration", async () => {
  const fs=require("node:fs"), vm=require("node:vm");
  const source=fs.readFileSync("js/music-composer-pages.js","utf8");
  const start=source.indexOf("  async function waitForInitialComposerPaint()");
  const end=source.indexOf('  document.addEventListener("DOMContentLoaded"',start);
  assert.ok(start>=0&&end>start);
  assert.ok(source.indexOf("await waitForInitialComposerPaint();",end)<source.indexOf("const games = await loadGames();",end));
  for (const scenario of ["desktop","hidden","no-portrait","decoded","error","timeout"]) {
    let decoded=0,frames=0,timer=0,cleared=0;
    let timeoutCallback;
    const portrait={decode(){decoded++;if(scenario==="error")return Promise.reject(new Error("broken"));if(scenario==="timeout")return new Promise(()=>{});return Promise.resolve();}};
    const ctx={document:{hidden:scenario==="hidden",querySelector:()=>scenario==="no-portrait"?null:portrait},
      window:{matchMedia:()=>({matches:scenario!=="desktop"}),setTimeout(fn,ms){assert.equal(ms,1200);timer++;timeoutCallback=fn;return 7;},
        clearTimeout(id){assert.equal(id,7);cleared++;},requestAnimationFrame(fn){frames++;fn();}}};
    vm.runInNewContext(source.slice(start,end)+"\nthis.wait=waitForInitialComposerPaint;",ctx);
    const pending=ctx.wait();
    if(scenario==="timeout"){await Promise.resolve();timeoutCallback();}
    await pending;
    const active=["decoded","error","timeout"].includes(scenario);
    assert.equal(decoded,active?1:0,scenario);
    assert.equal(timer,active?1:0,scenario);
    assert.equal(cleared,timer,scenario);
    assert.equal(frames,scenario==="decoded"?2:0,scenario);
  }
});
