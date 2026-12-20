import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { publishedGamePageMatches, savedRevisionMatchesLive, normaliseDeployedGameHtml, fetchCanonicalGameHtml, verifyPublishedGameRevision, verifyPublishedBoxArtworkRevision, verifyPublishedThumbnailArtworkRevision, verifyPublishedCatalogueOnlyRevision } from '../admin/js/content-publisher-live-verification.mjs';

const url = 'https://www.cheekycommodoregamer.co.uk/games/gloom/';
const published = `<!doctype html><html lang="en" data-ccg-page="single-game"><head>
  <link rel="canonical" href="${url}">
  <meta property="og:url" content="${url}">
  <meta name="robots" content="index,follow">
  <title>Gloom (1995) – Amiga</title>
</head><body><h1 id="gameHeroTitle">Gloom</h1></body></html>`;

test('Gloom canonical fixture is recognised as deployed and refreshable', () => {
  assert.equal(publishedGamePageMatches(published, 'gloom'), true,
    'Published game verification must retain canonical and OpenGraph route');
});

test('an unrelated 200 response or redirected home shell never counts as a published game', () => {
  assert.equal(publishedGamePageMatches('<html><title>Home</title></html>', 'gloom'), false);
  assert.equal(publishedGamePageMatches(published, 'heimdall'), false);
  assert.equal(publishedGamePageMatches('<html><link rel="canonical" href="'+url+'"></html>', 'gloom'), false);
  assert.equal(publishedGamePageMatches('<html><meta property="og:url" content="'+url+'"></html>', 'gloom'), false);
  assert.equal(publishedGamePageMatches(published,'../gloom'),false);
});

test('canonical parser accepts attribute ordering without accepting the wrong URL', () => {
  const reordered = '<HTML data-ccg-page="single-game"><link href="'+url+'" rel="canonical"><meta content="'+url+'" property="og:url"><meta content="index,follow" name="robots"><h1 id="gameHeroTitle">Gloom</h1></HTML>';
  assert.equal(publishedGamePageMatches(reordered,'gloom'),true);
  assert.equal(publishedGamePageMatches(reordered.replaceAll('/games/gloom/','/games/gloom-deluxe/'),'gloom'),false);
});


test('existing-game recovery requires current-main ancestry and exact deployed bytes', () => {
  assert.equal(savedRevisionMatchesLive({
    liveHtml: published,
    repositoryHtml: published,
    comparison: { status: 'ahead', behind_by: 0 },
    pageCommitComparison: { status: 'ahead', behind_by: 0, ahead_by: 1 }
  }), true);
  // The edit's source commit is on main, but its page still comes from a
  // pre-edit commit. That must not be mistaken for a published revision.
  assert.equal(savedRevisionMatchesLive({
    liveHtml: published,
    repositoryHtml: published,
    comparison: { status: 'ahead', behind_by: 0 },
    pageCommitComparison: { status: 'behind', behind_by: 1, ahead_by: 0 }
  }), false);
  assert.equal(savedRevisionMatchesLive({
    liveHtml: published,
    repositoryHtml: published,
    comparison: { status: 'ahead', behind_by: 0 }
  }), false);
  assert.equal(savedRevisionMatchesLive({
    liveHtml: published,
    repositoryHtml: published,
    comparison: { status: 'ahead', behind_by: 0 },
    pageCommitComparison: { status: 'identical', behind_by: 0, ahead_by: 0 }
  }), false);
  assert.equal(savedRevisionMatchesLive({
    liveHtml: published,
    repositoryHtml: published + ' stale',
    comparison: { status: 'ahead', behind_by: 0 }
  }), false);
  assert.equal(savedRevisionMatchesLive({
    liveHtml: published,
    repositoryHtml: published,
    comparison: { status: 'behind', behind_by: 0 }
  }), false);
  assert.equal(savedRevisionMatchesLive({
    liveHtml: published,
    repositoryHtml: published,
    comparison: { status: 'diverged', behind_by: 2 }
  }), false);
});

test('deployed first-paint 3D box prefill is reversible without weakening exact page comparison', () => {
  const repositoryHtml = published.replace('<h1 id="gameHeroTitle">Gloom</h1>',
    '<section class="game-hero"><div class="game-hero__box3d" hidden><img class="game-hero__box3d-img" alt=""></div></section><h1 id="gameHeroTitle">Gloom</h1>');
  const deployedHtml = repositoryHtml
    .replace('<section class="game-hero">',
      '<section class="game-hero game-hero--has-box3d" data-ccg-box3d-prefilled="true">')
    .replace('class="game-hero__box3d" hidden', 'class="game-hero__box3d"')
    .replace('<img class="game-hero__box3d-img" alt="">',
      '<img class="game-hero__box3d-img" src="/resources/images/games/boxes-3d/gloom.webp" alt="3D box artwork for gloom">');
  const verified = {
    repositoryHtml, slug: 'gloom',
    comparison: { status: 'ahead', behind_by: 0 },
    pageCommitComparison: { status: 'ahead', behind_by: 0, ahead_by: 1 }
  };
  assert.equal(normaliseDeployedGameHtml(deployedHtml, 'gloom'), repositoryHtml);
  assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: deployedHtml }), true);
  assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: repositoryHtml }), true);

  // Altering the published game, artwork, or prefill marker must not pass.
  assert.equal(savedRevisionMatchesLive({
    ...verified, liveHtml: deployedHtml.replace('Gloom (1995)', 'Gloom Deluxe (1996)')
  }), false);
  assert.equal(savedRevisionMatchesLive({
    ...verified, liveHtml: deployedHtml.replace('boxes-3d/gloom.webp', 'boxes-3d/other.webp')
  }), false);
  assert.equal(savedRevisionMatchesLive({
    ...verified, liveHtml: deployedHtml.replace('data-ccg-box3d-prefilled="true"', 'data-ccg-box3d-prefilled="false"')
  }), false);
  assert.equal(savedRevisionMatchesLive({
    ...verified, liveHtml: deployedHtml, slug: 'heimdall'
  }), false);
});


test('canonical game HTML rejects refresh stubs, noindex, empty titles and duplicate metadata', () => {
  for (const html of [
    published.replace('</head>', '<meta http-equiv="refresh" content="0; url=/games/game.html?slug=gloom"></head>'),
    published.replace('index,follow', 'noindex,follow'),
    published.replace('data-ccg-page="single-game"', 'data-ccg-page="home"'),
    published.replace('>Gloom</h1>', '></h1>'),
    published.replace('</head>', '<link rel="canonical" href="/wrong/"></head>')
  ]) assert.equal(publishedGamePageMatches(html, 'gloom'), false);
});

function response(html = published, options = {}) {
  return { ok: true, redirected: false, url, text: async () => html, ...options };
}

test('canonical HTTP verification rejects successful redirects and fallback URLs', async () => {
  const fetcher = async (requested, options) => {
    assert.equal(new URL(requested).pathname, '/games/gloom/');
    assert.equal(options.redirect, 'error');
    assert.equal(options.cache, 'no-store');
    return response();
  };
  assert.equal(await fetchCanonicalGameHtml('gloom', { fetcher }), published);
  for (const invalid of [
    response(published, { redirected: true }),
    response(published, { url: 'https://www.cheekycommodoregamer.co.uk/games/game.html?slug=gloom' }),
    response(published, { url: 'https://example.org/games/gloom/' }),
    response('<html><title>Home</title></html>'),
    response(published, { ok: false })
  ]) assert.equal(await fetchCanonicalGameHtml('gloom', { fetcher: async () => invalid }), null);
  assert.equal(await fetchCanonicalGameHtml('gloom', { fetcher: async () => { throw Error('redirect loop'); } }), null);
});

test('new and edited publications require direct canonical content and pinned revision parity', async () => {
  const sourceSha = 'a'.repeat(40), mainSha = 'b'.repeat(40), pageSha = 'c'.repeat(40);
  const records = {
    '/git/ref/heads/main': { object: { sha: mainSha } },
    ['/contents/games/gloom/index.html?ref=' + mainSha]: { content: published },
    ['/compare/' + sourceSha + '...' + mainSha]: { status: 'ahead', behind_by: 0 },
    ['/commits?sha=' + mainSha + '&path=games%2Fgloom%2Findex.html&per_page=1']: [{ sha: pageSha }],
    ['/compare/' + sourceSha + '...' + pageSha]: { status: 'ahead', behind_by: 0, ahead_by: 1 }
  };
  const request = async path => {
    assert.ok(Object.hasOwn(records, path), 'unexpected GitHub request: ' + path);
    return records[path];
  };
  const fixture = { slug: 'gloom', sourceSha, request, decodeRepositoryHtml: value => value,
    fetcher: async () => response() };
  assert.equal(await verifyPublishedGameRevision(fixture), true);
  assert.equal(await verifyPublishedGameRevision({ ...fixture, fetcher: async () => response(published.replace('>Gloom</h1>', '>Stale Gloom</h1>')) }), false);
  assert.equal(await verifyPublishedGameRevision({ ...fixture, fetcher: async () => response(published, { redirected: true }) }), false);
  records['/compare/' + sourceSha + '...' + pageSha] = { status: 'identical', behind_by: 0, ahead_by: 0 };
  assert.equal(await verifyPublishedGameRevision(fixture), false);
  assert.equal(await verifyPublishedGameRevision({ ...fixture, sourceSha: '' }), false);
  assert.equal(savedRevisionMatchesLive({ liveHtml: '', repositoryHtml: '',
    comparison: { status: 'ahead', behind_by: 0 },
    pageCommitComparison: { status: 'ahead', behind_by: 0, ahead_by: 1 } }), false);
});


test('box-only verification keeps the actual receipt revision and accepts an older canonical page only on pinned main', async () => {
  const sourceSha = 'a'.repeat(40), mainSha = 'b'.repeat(40), pageSha = 'c'.repeat(40);
  const sourceCompare = '/compare/' + sourceSha + '...' + mainSha;
  const pageCompare = '/compare/' + pageSha + '...' + mainSha;
  const records = {
    '/git/ref/heads/main': { object: { sha: mainSha } },
    ['/contents/games/gloom/index.html?ref=' + mainSha]: { content: published },
    ['/commits?sha=' + mainSha + '&path=games%2Fgloom%2Findex.html&per_page=1']: [{sha: pageSha}],
    [sourceCompare]: {status:'ahead', behind_by:0, ahead_by:2},
    [pageCompare]: {status:'ahead', behind_by:0, ahead_by:3},
    ['/compare/' + sourceSha + '...' + pageSha]: {status:'behind', behind_by:1, ahead_by:0}
  };
  const request = async key => { assert.ok(Object.hasOwn(records,key), key); return records[key]; };
  const fixture = {slug:'gloom', sourceSha, request, decodeRepositoryHtml:value=>value, fetcher:async()=>response()};
  assert.equal(await verifyPublishedBoxArtworkRevision(fixture), true);
  assert.equal(await verifyPublishedGameRevision(fixture), false);
  for (const invalid of [
    {status:'behind',behind_by:1,ahead_by:0},
    {status:'diverged',behind_by:2,ahead_by:3},
    {status:'ahead',behind_by:null,ahead_by:1}
  ]) {
    const original = records[sourceCompare]; records[sourceCompare] = invalid;
    assert.equal(await verifyPublishedBoxArtworkRevision(fixture), false);
    records[sourceCompare] = original;
    const previous = records[pageCompare]; records[pageCompare] = invalid;
    assert.equal(await verifyPublishedBoxArtworkRevision(fixture), false);
    records[pageCompare] = previous;
  }
  assert.equal(await verifyPublishedBoxArtworkRevision({...fixture,fetcher:async()=>response(published.replace('>Gloom</h1>','>Wrong title</h1>'))}), false);
  assert.equal(await verifyPublishedBoxArtworkRevision({...fixture,fetcher:async()=>response(published,{redirected:true})}), false);
  // A publication at the current head also requires exact page bytes.
  records[sourceCompare]={status:'identical',behind_by:0,ahead_by:0};
  assert.equal(await verifyPublishedBoxArtworkRevision(fixture), true);
});

test('actual Pages staging output for 720 Degrees verifies against pinned catalogue credits', async () => {
  const root = path.resolve(import.meta.dirname, '..');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ccg-publisher-stage-'));
  try {
    const slug = '720-degrees';
    const catalogue = fs.readFileSync(path.join(root, 'games/games.json'), 'utf8');
    const sourceGame = JSON.parse(catalogue).find(game => game.slug === slug);
    assert.ok(sourceGame?.credits?.publisher);
    const repositoryHtml = fs.readFileSync(path.join(root, 'games', slug, 'index.html'), 'utf8');
    const gameDir = path.join(temp, 'games', slug);
    const boxDir = path.join(temp, 'resources/images/games/boxes-3d');
    fs.mkdirSync(gameDir, { recursive: true });
    fs.mkdirSync(boxDir, { recursive: true });
    fs.writeFileSync(path.join(temp, 'games/games.json'), catalogue);
    fs.writeFileSync(path.join(gameDir, 'index.html'), repositoryHtml);
    // Staging only checks file presence, not image bytes; no external network needed.
    fs.writeFileSync(path.join(boxDir, slug + '.webp'), '');
    execFileSync(process.execPath, [path.join(root, 'scripts/prefill-canonical-game-boxes.mjs'), '--root', temp]);
    const liveHtml = fs.readFileSync(path.join(gameDir, 'index.html'), 'utf8');
    assert.match(liveHtml, /data-ccg-credits-prefilled="true"/);
    const comparison = { status: 'ahead', behind_by: 0, ahead_by: 1 };
    const verified = { slug, sourceGame, repositoryHtml, comparison, pageCommitComparison: comparison };
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml }), true);
    assert.match(liveHtml, /data-ccg-box3d-lookup="720-degrees:720-degrees\.webp"/);
    for (const invalid of [
      liveHtml.replace('720-degrees:720-degrees.webp', 'other:720-degrees.webp'),
      liveHtml.replace('720-degrees:720-degrees.webp', '720-degrees:none'),
      liveHtml.replace('720-degrees:720-degrees.webp', '720-degrees:../720-degrees.webp'),
      liveHtml.replace('data-ccg-box3d-lookup=', 'data-ccg-box3d-lookup="720-degrees:720-degrees.webp" data-ccg-box3d-lookup=')
    ]) assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: invalid }), false);
    const absent = repositoryHtml.replace('data-ccg-prefilled="true"', 'data-ccg-prefilled="true" data-ccg-box3d-lookup="720-degrees:none"');
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: absent }), true);
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: absent, sourceGame: undefined }), false);
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: absent.replace('720-degrees:none', '720-degrees:720-degrees.webp') }), false);
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml, sourceGame: undefined }), false);
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: liveHtml.replace(/<dd>[^<]*<\/dd>/, '<dd>Unverified publisher</dd>') }), false);
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: liveHtml.replace('Game Credits</h2>', 'Incorrect Credits</h2>') }), false);
    assert.equal(savedRevisionMatchesLive({ ...verified, liveHtml: liveHtml.replace(/\n\n                    <section class="ccg-behind-pixels-inline" data-ccg-credits-prefilled="true">[\s\S]*?<\/section>/, '') }), false);
    const sourceSha = 'a'.repeat(40), mainSha = 'b'.repeat(40), pageSha = 'c'.repeat(40);
    const records = {
      '/git/ref/heads/main': { object: { sha: mainSha } },
      ['/contents/games/' + slug + '/index.html?ref=' + mainSha]: { content: repositoryHtml },
      ['/contents/games/games.json?ref=' + mainSha]: { content: catalogue },
      ['/compare/' + sourceSha + '...' + mainSha]: comparison,
      ['/commits?sha=' + mainSha + '&path=' + encodeURIComponent('games/' + slug + '/index.html') + '&per_page=1']: [{ sha: pageSha }],
      ['/compare/' + sourceSha + '...' + pageSha]: comparison
    };
    const options = { slug, sourceSha, decodeRepositoryHtml: value => value,
      request: async key => { assert.ok(Object.hasOwn(records, key), key); return records[key]; },
      fetcher: async () => ({ ok: true, redirected: false, url: 'https://www.cheekycommodoregamer.co.uk/games/' + slug + '/', text: async () => liveHtml }) };
    assert.equal(await verifyPublishedGameRevision(options), true);
    records['/contents/games/games.json?ref=' + mainSha] = { content: '[]' };
    assert.equal(await verifyPublishedGameRevision(options), false);
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});

test('catalogue-wide font rollout is strictly reversible without changing publication ancestry or editorial parity', async () => {
  const {createRequire}=await import('node:module');
  const owner=createRequire(import.meta.url)('../scripts/normalize-public-header-shell.js');
  const comparison={status:'ahead',behind_by:0,ahead_by:1};
  const catalogue=JSON.parse(fs.readFileSync('games/games.json','utf8'));
  const games=new Map(catalogue.map(game=>[game.slug,game]));
  const compositionSamples=new Set(['20-tons','zeewolf','1942','another-world','ace-of-aces','wasteland','agony','gloom']);
  for(const route of owner.GAME_FONT_PILOT_ROUTES){
    const slug=route.split('/')[1];
    const repositoryHtml=fs.readFileSync(route,'utf8');
    const liveHtml=owner.applyGameFontPilot(repositoryHtml,route);
    assert.notEqual(liveHtml,repositoryHtml);
    const fixture={slug,repositoryHtml,comparison,pageCommitComparison:comparison};
    const sourceGameForAbsent=games.get(slug);
    const absent=liveHtml.replace('data-ccg-prefilled="true"','data-ccg-prefilled="true" data-ccg-box3d-lookup="'+slug+':none"');
    assert.notEqual(absent,liveHtml);
    assert.equal(savedRevisionMatchesLive({...fixture,sourceGame:sourceGameForAbsent,liveHtml:absent}),true);
    assert.equal(savedRevisionMatchesLive({...fixture,liveHtml:absent}),false);
    assert.equal(normaliseDeployedGameHtml(liveHtml,slug),repositoryHtml);
    assert.equal(savedRevisionMatchesLive({...fixture,liveHtml}),true);
    for(const changed of [
      liveHtml.replace(owner.GAME_FONT_COMBINED_LINK,owner.GAME_FONT_ORIGINAL_LINK),
      liveHtml.replace(owner.GAME_FONT_PILOT_MASTER,'/resources/css/ccg-master.css'),
      liveHtml.replace(owner.GAME_FONT_COMBINED_LINK,owner.GAME_FONT_COMBINED_LINK.replace(';800;900',';800')),
      liveHtml.replace('</head>','<link rel="stylesheet" href="'+owner.GAME_FONT_PILOT_MASTER+'"></head>'),
      liveHtml.replace(/(<h1\b[^>]*id="gameHeroTitle"[^>]*>)[^<]+/,'$1Edited game title'),
      liveHtml.replace('rel="stylesheet"','rel="alternate stylesheet"')
    ]){
      assert.notEqual(changed,liveHtml);
      assert.equal(savedRevisionMatchesLive({...fixture,liveHtml:changed}),false);
    }
    assert.equal(savedRevisionMatchesLive({...fixture,liveHtml,slug:slug==='gloom'?'1942':'gloom'}),false);
    assert.equal(savedRevisionMatchesLive({...fixture,liveHtml,slug:'not-in-audited-catalogue'}),false);
    assert.equal(savedRevisionMatchesLive({...fixture,liveHtml,pageCommitComparison:{status:'identical',behind_by:0,ahead_by:0}}),false);
    // The full catalogue above checks exact font reversal and tampering.
    // Exercise real subprocess box/credits composition on eight stratified routes.
    if(!compositionSamples.has(slug)) continue;
    const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-font-publisher-'));
    try{
      const gameDir=path.join(temp,'games',slug);
      const boxes=path.join(temp,'resources/images/games/boxes-3d');
      fs.mkdirSync(gameDir,{recursive:true});fs.mkdirSync(boxes,{recursive:true});
      const catalogue=fs.readFileSync('games/games.json','utf8');
      const sourceGame=JSON.parse(catalogue).find(game=>game.slug===slug);
      assert.ok(sourceGame);
      fs.writeFileSync(path.join(temp,'games/games.json'),catalogue);
      fs.writeFileSync(path.join(gameDir,'index.html'),liveHtml);
      fs.writeFileSync(path.join(boxes,slug+'.webp'),'');
      execFileSync(process.execPath,['scripts/prefill-canonical-game-boxes.mjs','--root',temp]);
      const staged=fs.readFileSync(path.join(gameDir,'index.html'),'utf8');
      assert.ok(staged.includes('data-ccg-box3d-lookup="'+slug+':'+slug+'.webp"'));
      assert.equal(savedRevisionMatchesLive({...fixture,sourceGame,liveHtml:staged.replace(slug+':'+slug+'.webp',slug+':none')}),false);
      assert.equal(savedRevisionMatchesLive({...fixture,sourceGame,liveHtml:staged}),true);
      assert.equal(savedRevisionMatchesLive({...fixture,sourceGame,liveHtml:staged.replace('boxes-3d/'+slug+'.webp','boxes-3d/wrong.webp')}),false);
    }finally{fs.rmSync(temp,{recursive:true,force:true});}
  }
});

test('same-dimension thumbnail recovery requires current canonical hero and social metadata plus pinned ancestry', async () => {
  const real=fs.readFileSync(new URL('../games/gloom/index.html',import.meta.url),'utf8');
  const sourceSha='a'.repeat(40), mainSha='b'.repeat(40), pageSha='c'.repeat(40);
  const page='/contents/games/gloom/index.html?ref='+mainSha;
  const sourceCompare='/compare/'+sourceSha+'...'+mainSha;
  const pageCompare='/compare/'+pageSha+'...'+mainSha;
  const records={
    '/git/ref/heads/main':{object:{sha:mainSha}},
    [page]:{content:real},
    [sourceCompare]:{status:'ahead',behind_by:0,ahead_by:2},
    [pageCompare]:{status:'ahead',behind_by:0,ahead_by:3},
    ['/compare/'+sourceSha+'...'+pageSha]:{status:'behind',behind_by:1,ahead_by:0},
    ['/commits?sha='+mainSha+'&path=games%2Fgloom%2Findex.html&per_page=1']:[{sha:pageSha}]
  };
  const request=async key=>{assert.ok(Object.hasOwn(records,key),key);return records[key];};
  const proof={path:'resources/images/thumbnails/all/gloom.webp',width:460,height:215};
  const fixture={slug:'gloom',sourceSha,request,thumbnailEvidence:proof,decodeRepositoryHtml:v=>v,fetcher:async()=>response(real)};
  assert.equal(await verifyPublishedThumbnailArtworkRevision(fixture),true);
  assert.equal(await verifyPublishedGameRevision(fixture),false);
  for (const bad of [
    {...proof,width:461}, {...proof,path:proof.path.replace('gloom','other')}, {...proof,height:0}, null
  ]) assert.equal(await verifyPublishedThumbnailArtworkRevision({...fixture,thumbnailEvidence:bad}),false);
  for(const key of [sourceCompare,pageCompare]){
    const previous=records[key];records[key]={status:'diverged',behind_by:1,ahead_by:2};
    assert.equal(await verifyPublishedThumbnailArtworkRevision(fixture),false);records[key]=previous;
  }
  for(const bad of [
    real.replace('id="gameHeroThumb"','id="otherHero"'),
    real.replace('width="460" height="215"','width="461" height="215"'),
    real.replace('property="og:image:width" content="460"','property="og:image:width" content="461"'),
    real.replace('property="og:image:secure_url"','property="og:image:unknown"'),
    real.replace('name="twitter:image"','name="twitter:unknown"'),
    real.replace('</head>','<meta property="og:image:height" content="215"></head>'),
    real.replace('id="gameHeroThumb"','id="gameHeroThumb" id="gameHeroThumb"')
  ]) {
    assert.notEqual(bad,real);
    records[page]={content:bad};
    assert.equal(await verifyPublishedThumbnailArtworkRevision({...fixture,fetcher:async()=>response(bad)}),false);
  }
  records[page]={content:real};
  assert.equal(await verifyPublishedThumbnailArtworkRevision({...fixture,fetcher:async()=>response(real+' stale')}),false);
});

test('runtime-only recovery accepts older canonical commit only for unchanged parent page and exact current live content',async()=>{
  const sourceSha='a'.repeat(40),mainSha='b'.repeat(40),pageSha='c'.repeat(40),baseSha='d'.repeat(40);
  const sourceCompare='/compare/'+sourceSha+'...'+mainSha, pageCompare='/compare/'+pageSha+'...'+mainSha;
  const baseCompare='/compare/'+baseSha+'...'+mainSha, basePage='/contents/games/gloom/index.html?ref='+baseSha;
  const valid={status:'ahead',behind_by:0,ahead_by:2};
  const records={
    '/git/ref/heads/main':{object:{sha:mainSha}},
    ['/contents/games/gloom/index.html?ref='+mainSha]:{content:published},
    [basePage]:{content:published},
    ['/commits?sha='+mainSha+'&path=games%2Fgloom%2Findex.html&per_page=1']:[{sha:pageSha}],
    [sourceCompare]:valid,[pageCompare]:valid,[baseCompare]:valid,
    ['/compare/'+sourceSha+'...'+pageSha]:{status:'behind',behind_by:1,ahead_by:0}
  };
  const request=async key=>{assert.ok(Object.hasOwn(records,key),key);return records[key];};
  const fixture={slug:'gloom',sourceSha,catalogueOnlyBaseSha:baseSha,request,decodeRepositoryHtml:v=>v,fetcher:async()=>response()};
  assert.equal(await verifyPublishedGameRevision(fixture),false);
  assert.equal(await verifyPublishedCatalogueOnlyRevision(fixture),true);
  for(const key of [sourceCompare,pageCompare,baseCompare]){
    records[key]={status:'diverged',behind_by:1,ahead_by:1};
    assert.equal(await verifyPublishedCatalogueOnlyRevision(fixture),false);
    records[key]=valid;
  }
  records[basePage]={content:published+' different'};
  assert.equal(await verifyPublishedCatalogueOnlyRevision(fixture),false);
  records[basePage]={content:published};
  assert.equal(await verifyPublishedCatalogueOnlyRevision({...fixture,catalogueOnlyBaseSha:''}),false);
  assert.equal(await verifyPublishedCatalogueOnlyRevision({...fixture,fetcher:async()=>response(published+' stale')}),false);
  assert.equal(await verifyPublishedCatalogueOnlyRevision({...fixture,fetcher:async()=>response(published,{redirected:true})}),false);
});

test('canonical and editorial rating generators preserve HTML for allowlisted runtime-only edits across the catalogue',async()=>{
  const {createRequire}=await import('node:module');
  const require=createRequire(import.meta.url);
  const {buildCanonicalPage}=require('../scripts/prepare-seo-game-routes.js');
  const {applyReviewToHtml}=require('../scripts/apply-game-review-seo.js');
  const games=JSON.parse(fs.readFileSync('games/games.json','utf8'));
  const shell=fs.readFileSync('games/game.html','utf8');
  const generate=record=>applyReviewToHtml(buildCanonicalPage(shell,record),record);
  const fields={collections:['fixture-collection'],pdf:'https://example.org/fixture.pdf',disk:['https://example.org/fixture.d64'],download_status:'authorised',lemon:['https://www.lemon64.com/game/fixture'],zzap:['https://www.zzap64.co.uk/fixture']};
  assert.ok(games.length>600);
  for(const original of games) {
    const before=generate(original);
    assert.equal(generate({...original,...fields}),before,original.slug);
  }
  for(const original of [games.find(game=>game.slug==='gloom'),games.find(game=>game.system==='C64')]) {
    assert.ok(original);
    const before=generate(original);
    for(const [key,value] of Object.entries(fields)) assert.equal(generate({...original,[key]:value}),before,original.slug+':'+key);
    assert.notEqual(generate({...original,title:'Changed editorial title'}),before);
    assert.notEqual(generate({...original,ccg_rating:Number(original.ccg_rating)===10?1:10}),before);
  }
});

test('merged publisher receipts accept only exact font and box-staged canonical content', async () => {
  const {createRequire}=await import('node:module');
  const owner=createRequire(import.meta.url)('../scripts/normalize-public-header-shell.js');
  const slug='gloom', route='games/'+slug+'/index.html';
  const root=path.resolve(import.meta.dirname,'..');
  const real=fs.readFileSync(path.join(root,route),'utf8');
  const catalogue=fs.readFileSync(path.join(root,'games/games.json'),'utf8');
  const fontPage=owner.applyGameFontPilot(real,route);
  assert.notEqual(fontPage,real);
  const sourceSha='a'.repeat(40),mainSha='b'.repeat(40),pageSha='c'.repeat(40),baseSha='d'.repeat(40);
  const catalogueSha='e'.repeat(40);
  const sourceCompare='/compare/'+sourceSha+'...'+mainSha;
  const pageCompare='/compare/'+pageSha+'...'+mainSha;
  const baseCompare='/compare/'+baseSha+'...'+mainSha;
  const basePage='/contents/'+route+'?ref='+baseSha;
  const blobKey='/git/blobs/'+catalogueSha;
  const valid={status:'ahead',behind_by:0,ahead_by:2};
  const encoded=value=>Buffer.from(value,'utf8').toString('base64');
  const records={
    '/git/ref/heads/main':{object:{sha:mainSha}},
    ['/contents/'+route+'?ref='+mainSha]:{content:encoded(real)},
    [basePage]:{content:encoded(real)},
    ['/commits?sha='+mainSha+'&path='+encodeURIComponent(route)+'&per_page=1']:[{sha:pageSha}],
    [sourceCompare]:valid,[pageCompare]:valid,[baseCompare]:valid,
    ['/compare/'+sourceSha+'...'+pageSha]:{status:'behind',behind_by:1,ahead_by:0},
    ['/contents/games/games.json?ref='+mainSha]:{encoding:'none',sha:catalogueSha},
    [blobKey]:{sha:catalogueSha,encoding:'base64',content:encoded(catalogue)}
  };
  const request=async key=>{assert.ok(Object.hasOwn(records,key),key);return records[key];};
  const fixture={slug,sourceSha,catalogueOnlyBaseSha:baseSha,request,
    thumbnailEvidence:{path:'resources/images/thumbnails/all/gloom.webp',width:460,height:215}};
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'ccg-publisher-font-receipt-'));
  try{
    const gameDir=path.join(temp,'games',slug);
    const boxes=path.join(temp,'resources/images/games/boxes-3d');
    fs.mkdirSync(gameDir,{recursive:true});fs.mkdirSync(boxes,{recursive:true});
    fs.writeFileSync(path.join(temp,'games/games.json'),catalogue);
    for (const hasBox of [false,true]){
      fs.writeFileSync(path.join(gameDir,'index.html'),fontPage);
      if(hasBox) fs.writeFileSync(path.join(boxes,slug+'.webp'),'');
      execFileSync(process.execPath,[path.join(root,'scripts/prefill-canonical-game-boxes.mjs'),'--root',temp]);
      const live=fs.readFileSync(path.join(gameDir,'index.html'),'utf8');
      assert.match(live,new RegExp('data-ccg-box3d-lookup="'+slug+':'+(hasBox?slug+'\\.webp':'none')+'"'));
      assert.notEqual(live,fontPage);
      const liveFixture={...fixture,fetcher:async()=>response(live)};
      assert.equal(await verifyPublishedCatalogueOnlyRevision(liveFixture),true);
      assert.equal(await verifyPublishedBoxArtworkRevision(liveFixture),true);
      assert.equal(await verifyPublishedThumbnailArtworkRevision(liveFixture),true);
      assert.equal(await verifyPublishedGameRevision(liveFixture),false);
      // A valid receipt cannot make altered live presentation or bytes acceptable.
      for(const bad of [
        live.replace(owner.GAME_FONT_PILOT_MASTER,'/resources/css/ccg-master.css'),
        live.replace(owner.GAME_FONT_COMBINED_LINK,owner.GAME_FONT_ORIGINAL_LINK),
        live.replace('data-ccg-box3d-lookup="'+slug+':','data-ccg-box3d-lookup="other:'),
        live+' stale',
        live.replace('width="460" height="215"','width="461" height="215"')
      ]){
        assert.notEqual(bad,live);
        const tampered={...fixture,fetcher:async()=>response(bad)};
        assert.equal(await verifyPublishedCatalogueOnlyRevision(tampered),false);
        assert.equal(await verifyPublishedBoxArtworkRevision(tampered),false);
        assert.equal(await verifyPublishedThumbnailArtworkRevision(tampered),false);
      }
      // Even byte-exact staged markup cannot waive ancestry or the pinned blob identity.
      for(const key of [sourceCompare,pageCompare]){
        records[key]={status:'diverged',behind_by:1,ahead_by:2};
        assert.equal(await verifyPublishedCatalogueOnlyRevision(liveFixture),false);
        assert.equal(await verifyPublishedBoxArtworkRevision(liveFixture),false);
        assert.equal(await verifyPublishedThumbnailArtworkRevision(liveFixture),false);
        records[key]=valid;
      }
      records[baseCompare]={status:'diverged',behind_by:1,ahead_by:2};
      assert.equal(await verifyPublishedCatalogueOnlyRevision(liveFixture),false);
      records[baseCompare]=valid;
      records[basePage]={content:encoded(real+' altered parent')};
      assert.equal(await verifyPublishedCatalogueOnlyRevision(liveFixture),false);
      records[basePage]={content:encoded(real)};
      const originalBlob=records[blobKey];
      records[blobKey]={...originalBlob,sha:'f'.repeat(40)};
      assert.equal(await verifyPublishedCatalogueOnlyRevision(liveFixture),false);
      assert.equal(await verifyPublishedBoxArtworkRevision(liveFixture),false);
      assert.equal(await verifyPublishedThumbnailArtworkRevision(liveFixture),false);
      records[blobKey]=originalBlob;
    }
  }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
