import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const runtime = fs.readFileSync('js/ccg-category-omega.js', 'utf8');
const css = fs.readFileSync('resources/css/ccg-category-omega.css', 'utf8');
const generator = fs.readFileSync('scripts/upgrade-category-pages.js', 'utf8');
const rebuild = fs.readFileSync('scripts/rebuild-games.js', 'utf8');
const publishing = fs.readFileSync('.github/workflows/games-publishing.yml', 'utf8');
const music = fs.readFileSync('music/index.html', 'utf8');

const racing = () => fs.readFileSync('games/genres/racing-games.html', 'utf8');
const licensed = () => fs.readFileSync('games/collections/licensed-games.html', 'utf8');
const genreIndex = () => fs.readFileSync('games/genres/index.html', 'utf8');

test('Category Omega covers the complete genre and curated collection routes', () => {
  const genreFiles = [
    'action-adventure-games.html', 'adventure-games.html', 'arcade-games.html',
    'casino-games.html', 'fighting-games.html', 'horror-games.html', 'miscellaneous.html',
    'platform-games.html', 'puzzle-games.html', 'quiz-games.html', 'racing-games.html',
    'role-playing-games.html', 'shooting-games.html', 'sports-games.html', 'strategy-games.html'
  ];
  const collectionFiles = [
    'cartridge-games.html', 'licensed-games.html', 'bpjs-indexed-games.html',
    'top-picks.html', 'amiga-demo-music.html', 'retro-events.html', 'retro-specials.html'
  ];

  genreFiles.forEach((file) => {
    assert.match(runtime, new RegExp(file.replace('.', '\\.')));
    assert.match(generator, new RegExp(file.replace('.', '\\.')));
  });
  collectionFiles.forEach((file) => {
    assert.match(runtime, new RegExp(file.replace('.', '\\.')));
    assert.match(generator, new RegExp(file.replace('.', '\\.')));
  });
});

test('representative genre output carries strong static C64 and Amiga SEO', () => {
  const html = racing();
  assert.match(html, /<title>Racing Games on C64 &amp; Amiga \| Cheeky Commodore Gamer<\/title>/);
  assert.match(html, /Browse C64 and Amiga racing games/);
  assert.match(html, /Racing Games on Commodore 64 &amp; Amiga/);
  assert.match(html, /ccg-category-omega\.css/);
  assert.match(html, /ccg-category-omega\.js/);
  assert.match(html, /data-ccg-category-static-schema/);
  assert.match(html, /CollectionPage/);
  assert.match(html, /"name":"Racing Games on Commodore 64 and Amiga"/);
  assert.doesNotMatch(html, /Games Games on Commodore 64 and Amiga/);
});

test('runtime respects static category schema and cannot add a duplicate schema block', () => {
  assert.match(runtime, /script\[data-ccg-category-schema\], script\[data-ccg-category-static-schema\]/);
  assert.match(runtime, /const subject = item\.name\.replace\(\/ Games\$\/i, ""\)/);
  assert.match(runtime, /`\$\{subject\} Games on Commodore 64 and Amiga`/);
  assert.doesNotMatch(runtime, /`\$\{item\.name\} Games on Commodore 64 and Amiga`/);
});

test('representative collection output carries strong static C64 and Amiga SEO', () => {
  const html = licensed();
  assert.match(html, /<title>Licensed Games – C64 &amp; Amiga \| Cheeky Commodore Gamer<\/title>/);
  assert.match(html, /Browse licensed C64 and Amiga games/);
  assert.match(html, /Licensed Games – C64 &amp; Amiga/);
  assert.match(html, /ccg-category-omega\.css/);
  assert.match(html, /ccg-category-omega\.js/);
  assert.match(html, /data-ccg-category-static-schema/);
});

test('genre index targets the useful C64 and Amiga genre query directly', () => {
  const html = genreIndex();
  assert.match(html, /<title>C64 &amp; Amiga Games by Genre \| Cheeky Commodore Gamer<\/title>/);
  assert.match(html, /C64 &amp; Amiga Games by Genre/);
  assert.match(html, /Commodore 64 and Amiga games by genre/);
});

test('Omega presentation varies by category without creating separate CSS forks', () => {
  assert.match(css, /data-ccg-category-theme="racing"/);
  assert.match(css, /data-ccg-category-theme="horror"/);
  assert.match(css, /data-ccg-category-theme="strategy"/);
  assert.match(css, /data-ccg-category-theme="licensed"/);
  assert.match(css, /data-ccg-category-theme="amiga-demo"/);
  assert.match(css, /\.ccg-category-omega__discovery/);
  assert.match(runtime, /All C64 & Amiga Games/);
  assert.match(runtime, /Curated Collections/);
  assert.match(runtime, /Browse by Genre/);
});

test('category SEO survives authoritative game rebuilds and is published automatically', () => {
  assert.match(rebuild, /\["upgrade-category-pages\.js"\]/);
  assert.match(rebuild, /\["upgrade-category-pages\.js", "--check"\]/);
  assert.match(publishing, /scripts\/upgrade-category-pages\.js/);
  assert.match(publishing, /js\/ccg-category-omega\.js/);
  assert.match(publishing, /resources\/css\/ccg-category-omega\.css/);
});

test('music keeps its established short URL while signalling C64 and Amiga strongly', () => {
  assert.match(music, /<title>C64 &amp; Amiga Music Hub \| Cheeky Commodore Gamer<\/title>/);
  assert.match(music, /C64 and Amiga game music composers/);
  assert.match(music, /rel="canonical" href="https:\/\/www\.cheekycommodoregamer\.co\.uk\/music\/"/);
  assert.match(music, /"name": "C64 & Amiga Music Hub"/);
  assert.doesNotMatch(generator, /music\/index\.html/);
});

// Guard the original Omega banners: speculative image priority hints were
// measured as regressive, so the generator must not reinstate them.
test('all 15 genre banners retain their baseline first-paint markup', () => {
  const files = ["action-adventure-games.html","adventure-games.html","arcade-games.html","casino-games.html","fighting-games.html","horror-games.html","miscellaneous.html","platform-games.html","puzzle-games.html","quiz-games.html","racing-games.html","role-playing-games.html","shooting-games.html","sports-games.html","strategy-games.html"];
  for (const file of files) {
    const html = fs.readFileSync('games/genres/' + file, 'utf8');
    const banners = html.match(/<img\b[^>]*\bclass=["'][^"']*\bccg-genre-hero__img\b[^"']*["'][^>]*>/gi) || [];
    assert.equal(banners.length, 1, file + ': retain the original genre banner');
    assert.doesNotMatch(banners[0], /\b(?:loading|fetchpriority)=/i, file + ': no unqualified banner priority');
    // Sports has its own measured, narrowly scoped first-paint pilot.
    const expectedFontPreconnects = ['arcade-games.html', 'sports-games.html'].includes(file) ? 1 : 0;
    assert.equal((html.match(/<link rel="preconnect" href="https:\/\/fonts\.googleapis\.com">/g) || []).length, expectedFontPreconnects, file + ': preserve existing Google CSS preconnect count');
    assert.equal((html.match(/<link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin>/g) || []).length, expectedFontPreconnects, file + ': preserve existing Google font preconnect count');
    assert.match(html, /\bccg-game-card\b/, file + ': retain the catalogue cards');
  }
  assert.doesNotMatch(generator, /function prioritiseAboveFoldGenreBanner\(/);
  assert.doesNotMatch(generator, /function ensureGenreFontPreconnect\(/);
});

test('Amiga decoration cannot occupy document flow before its deferred visual stylesheet loads', () => {
  const modeCss = fs.readFileSync('resources/css/ccg-mode.css', 'utf8');
  const amigaCss = fs.readFileSync('resources/css/ccg-amiga-mode.css', 'utf8');
  const modeEngine = fs.readFileSync('js/ccg-mode-engine.js', 'utf8');
  const initial = modeCss.match(/\.ccg-amiga-chrome\s*\{([^}]+)\}/);
  assert.ok(initial, 'blocking mode CSS includes first-paint Amiga chrome geometry');
  for (const property of ['position: fixed', 'inset: 0', 'pointer-events: none', 'opacity: 0', 'visibility: hidden']) {
    assert.ok(initial[1].includes(property), 'first-paint geometry reserves ' + property);
  }
  assert.match(modeEngine, /ensureAmigaStyles\(\);\s*ensureAmigaChrome\(\);/, 'mode engine still owns the deferred visual layer');
  assert.match(amigaCss, /html\[data-ccg-mode="amiga"\]\s+\.ccg-amiga-chrome/, 'full Amiga visuals retain final mode ownership');
});


test('paired Category Omega Lighthouse measures a changed category and keeps strict limits', () => {
  const workflow = fs.readFileSync('.github/workflows/category-omega-validation.yml', 'utf8');
  assert.match(workflow, /id: benchmark/);
  assert.match(workflow, /for family in games\/genres games\/collections; do/);
  assert.match(workflow, /cmp -s "baseline\/\$relative" "\$page"/);
  assert.match(workflow, /target="\$relative"/);
  assert.match(workflow, /test -f "baseline\/\$target"/);
  assert.match(workflow, /test -f "candidate\/\$target"/);
  assert.match(workflow, /echo "target=\$target" >> "\$GITHUB_OUTPUT"/);
  assert.match(workflow, /http:\/\/127\.0\.0\.1:\$port\/\$target/);
  assert.match(workflow, /const clsAllowance = 0\.03;/);
  assert.match(workflow, /const lcpAllowance = before\.lcp \* 0\.15 \+ 250;/);
  assert.match(workflow, /if \(failure\) throw Error\('Genre Lighthouse regression exceeds bounded lab-variance tolerance'\);/);
});

test('Retro Specials paints its Omega hero and archive discovery before deferred enhancement', () => {
  const page = fs.readFileSync('games/collections/retro-specials.html', 'utf8');
  assert.match(page, /data-ccg-category-theme="retro-specials"/);
  assert.match(page, /data-ccg-category-kind="collection"/);
  assert.match(page, /ccg-collection-hero ccg-category-omega__hero" data-ccg-category-icon="CCG"/);
  assert.equal((page.match(/class="ccg-category-omega__kicker"/g) || []).length, 1);
  assert.match(page, /Curated C64 &amp; Amiga archive/);
  assert.equal((page.match(/data-ccg-category-discovery="true"/g) || []).length, 1);
  assert.match(page, /<h2>More from Retro Specials<\/h2>/);
  assert.match(page, /href="\/games\/collections\/top-picks\.html"/);
  assert.match(page, /href="\/games\/collections\/retro-events\.html"/);
  assert.match(page, /href="\/games\/collections\/amiga-demo-music\.html"/);
  assert.match(runtime, /heroInner\.querySelector\("\.ccg-category-omega__kicker"\)/);
  assert.match(runtime, /document\.querySelector\("\[data-ccg-category-discovery\]"\)/);
  assert.match(page, /href="\/retro-specials\/50-commodore-64-sid-tunes-zzap64\//);
});

test('Qualified genre routes render established Omega layout before deferred enhancement', () => {
  for (const [file, theme, icon, related] of [
    ['action-adventure-games.html', 'action-adventure', 'A', ['adventure-games.html', 'platform-games.html', 'role-playing-games.html', 'shooting-games.html']],
    ['horror-games.html', 'horror', 'X', ['adventure-games.html', 'action-adventure-games.html', 'shooting-games.html', 'role-playing-games.html']],
    ['role-playing-games.html', 'rpg', 'RPG', ['adventure-games.html', 'strategy-games.html', 'action-adventure-games.html', 'horror-games.html']],
    ['quiz-games.html', 'quiz', '?', ['puzzle-games.html', 'casino-games.html', 'miscellaneous.html', 'strategy-games.html']],
    ['sports-games.html', 'sports', 'O', ['racing-games.html', 'fighting-games.html', 'arcade-games.html', 'strategy-games.html']]
  ]) {
    const page = fs.readFileSync('games/genres/' + file, 'utf8');
    assert.ok(page.includes('data-ccg-category-theme="' + theme + '"'));
    assert.match(page, /data-ccg-category-kind="genre" data-ccg-directory="genre-record"/);
    assert.ok(page.includes('ccg-genre-hero ccg-category-omega__hero" data-ccg-category-icon="' + icon + '"'));
    assert.equal((page.match(/class="ccg-category-omega__kicker"/g) || []).length, 1);
    assert.equal((page.match(/data-ccg-category-discovery="true"/g) || []).length, 1);
    assert.equal((page.match(/href="\/resources\/css\/ccg-archive-directory.css"/g) || []).length, 1);
    assert.ok(page.indexOf('data-ccg-category-discovery="true"') < page.indexOf('<section class="ccg-genre-main">'));
    for (const route of related) assert.ok(page.includes('href="/games/genres/' + route + '"'));
  }
  assert.match(runtime, /heroInner\.querySelector\("\.ccg-category-omega__kicker"\)/);
  assert.match(runtime, /document\.querySelector\("\[data-ccg-category-discovery\]"\)/);
});


test('Sports first paint declares the settled responsive stack in order without duplicate links', () => {
  const page = fs.readFileSync('games/genres/sports-games.html', 'utf8');
  const head = page.slice(0, page.indexOf('</head>'));
  const links = ["<link rel=\"stylesheet\" href=\"/resources/css/ccg-inner-page-density.css\" data-ccg-inner-page-density=\"true\">","<link rel=\"stylesheet\" href=\"/resources/css/ccg-responsive-safety.css\" data-ccg-responsive-safety=\"true\">","<link rel=\"stylesheet\" href=\"/resources/css/ccg-responsive-page-polish.css\" data-ccg-responsive-page-polish=\"true\">","<link rel=\"stylesheet\" href=\"/resources/css/ccg-sitewide-layout-optimization.css\" data-ccg-sitewide-layout-optimization=\"true\">","<link rel=\"stylesheet\" href=\"/resources/css/ccg-nav-labelled-bridge.css\" data-ccg-nav-labelled-bridge=\"true\">"];
  let previous = head.indexOf('data-ccg-archive-directory-style');
  assert.ok(previous >= 0);
  for (const link of links) {
    assert.equal(page.split(link).length - 1, 1);
    const index = head.indexOf(link);
    assert.ok(index > previous, link + ': ordered blocking style');
    previous = index;
  }
  for (const hint of ["<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">","<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>"]) {
    assert.equal(page.split(hint).length - 1, 1);
    assert.ok(head.indexOf(hint) >= 0 && head.indexOf(hint) < head.indexOf('<!-- REQUIRED FONT RESTORE -->'));
  }
});


test('Top Picks renders the existing collection Omega layout before deferred enhancement', () => {
  const page = fs.readFileSync('games/collections/top-picks.html', 'utf8');
  assert.match(page, /data-ccg-category-theme="top-picks" data-ccg-category-kind="collection" data-ccg-directory="collection-record"/);
  assert.ok(page.includes('ccg-genre-hero ccg-collection-hero ccg-category-omega__hero" data-ccg-category-icon="*"'));
  assert.equal((page.match(/class="ccg-category-omega__kicker"/g) || []).length, 1);
  assert.ok(page.includes('Curated C64 &amp; Amiga archive'));
  assert.equal((page.match(/data-ccg-category-discovery="true"/g) || []).length, 1);
  assert.ok(page.includes('<h2>More from CCG Top Picks</h2>'));
  assert.equal((page.match(/href="\/resources\/css\/ccg-archive-directory.css"/g) || []).length, 1);
  assert.ok(page.indexOf('data-ccg-category-discovery="true"') < page.indexOf('<section class="ccg-genre-main">'));
  for (const route of ['licensed-games.html', 'cartridge-games.html', 'retro-specials.html']) assert.ok(page.includes('href="/games/collections/' + route + '"'));
});

test('Top Picks stages the existing responsive styles in settled order', () => {
  const page = fs.readFileSync('games/collections/top-picks.html', 'utf8');
  const head = page.slice(0, page.indexOf('</head>'));
  let previous = head.indexOf('data-ccg-archive-directory-style');
  assert.ok(previous >= 0);
  for (const file of ['ccg-inner-page-density','ccg-responsive-safety','ccg-responsive-page-polish','ccg-sitewide-layout-optimization','ccg-nav-labelled-bridge']) {
    const link = 'href="/resources/css/' + file + '.css"';
    assert.equal(page.split(link).length - 1, 1);
    const index = head.indexOf(link);
    assert.ok(index > previous, file + ': ordered first-paint stylesheet');
    previous = index;
  }
});

// Every generated category record inherits the same initial layout as its runtime.
test('all 15 genre and seven collection records have static first-paint parity', () => {
  const groups = [['genres','genre',15],['collections','collection',7]];
  const link = 'href="/resources/css/ccg-archive-directory.css"';
  for (const [folder,kind,count] of groups) {
    const pattern = new RegExp('const '+(kind==='genre'?'genres':'collections')+' = \\{([\\s\\S]*?)\\n\\};');
    const block = generator.match(pattern);
    assert.ok(block);
    const files = [...block[1].matchAll(/^\s*"([^"]+\.html)":/gm)].map(m=>m[1]);
    assert.equal(files.length,count);
    for(const file of files){
      const html = fs.readFileSync('games/'+folder+'/'+file,'utf8');
      assert.equal(html.split(link).length-1,1,file);
      assert.ok(html.indexOf(link)<html.indexOf('</head>'),file);
      let previous=html.indexOf(link);
      for(const stylesheet of ["ccg-inner-page-density","ccg-responsive-safety","ccg-responsive-page-polish","ccg-sitewide-layout-optimization","ccg-nav-labelled-bridge"]){
        const href='href="/resources/css/'+stylesheet+'.css"';
        assert.equal(html.split(href).length-1,1,file+":"+stylesheet);
        const position=html.indexOf(href);
        assert.ok(position>previous && position<html.indexOf("</head>"),file+":"+stylesheet);
        previous=position;
      }
      assert.equal(html.split('data-ccg-directory="'+kind+'-record"').length-1,1,file);
      assert.equal(html.split('class="ccg-category-omega__kicker"').length-1,1,file);
      assert.equal(html.split('data-ccg-category-discovery="true"').length-1,1,file);
      assert.ok(html.indexOf('data-ccg-category-discovery="true"')<html.indexOf('<section class="ccg-genre-main">'),file);
      assert.match(html,/data-ccg-category-icon=/,file);
    }
  }
});

test('multi-route Lighthouse comparisons cannot overwrite or misattribute route evidence', () => {
  const workflow = fs.readFileSync('.github/workflows/category-omega-validation.yml', 'utf8');
  assert.ok(workflow.includes('reportdir="reports/${target//\\//_}"'));
  assert.doesNotMatch(workflow, /reportdir=reports\s*\n/);
  assert.ok(workflow.includes("const dir = `reports/${target.replaceAll('/', '_')}`;"));
  assert.ok(workflow.includes("Duplicate Lighthouse report directory"));
  assert.ok(workflow.includes("report.requestedUrl !== expectedUrl"));
  assert.ok(workflow.includes("(report.finalDisplayedUrl || report.finalUrl) !== expectedUrl"));
  assert.ok(workflow.includes("samples(dir, target, 'baseline', mode)"));
  assert.ok(workflow.includes("samples(dir, target, 'candidate', mode)"));
});


test('Top Picks early discovery pilot preserves existing font and banner sources', () => {
  const page=fs.readFileSync('games/collections/top-picks.html','utf8');
  const hints=["<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">","<link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>","<link rel=\"preload\" href=\"https://fonts.gstatic.com/s/roboto/v51/KFO7CnqEu92Fr1ME7kSn66aGLdTylUAMaxKUBHMdazTgWw.woff2\" as=\"font\" type=\"font/woff2\" crossorigin fetchpriority=\"high\">","<link rel=\"preload\" href=\"/resources/images/genres/banners/top-picks-banner.png\" as=\"image\" fetchpriority=\"high\">"];
  for(const hint of hints){
    assert.equal(page.split(hint).length-1,1);
    assert.ok(page.indexOf(hint)<page.indexOf('<!-- REQUIRED FONTS -->'));
  }
  assert.ok(page.includes('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700&family=Roboto:wght@300;400;500;700&display=swap'));
  const css=fs.readFileSync('resources/css/genre.css','utf8');
  assert.match(css,/body\[data-collection="Top Picks"\][^{}]*\{[^}]*url\("\.\.\/images\/genres\/banners\/top-picks-banner\.png"\)/);
  for(const file of fs.readdirSync('games/collections').filter(x=>x.endsWith('.html')&&x!=='top-picks.html')){
    assert.ok(!fs.readFileSync('games/collections/'+file,'utf8').includes(hints[3]),file);
    assert.ok(!fs.readFileSync('games/collections/'+file,'utf8').includes(hints[2]),file);
  }
});


test('Top Picks preloads the measured Roboto file once, before the banner and existing stylesheet', () => {
  const page=fs.readFileSync('games/collections/top-picks.html','utf8');
  const font="<link rel=\"preload\" href=\"https://fonts.gstatic.com/s/roboto/v51/KFO7CnqEu92Fr1ME7kSn66aGLdTylUAMaxKUBHMdazTgWw.woff2\" as=\"font\" type=\"font/woff2\" crossorigin fetchpriority=\"high\">";
  const banner="<link rel=\"preload\" href=\"/resources/images/genres/banners/top-picks-banner.png\" as=\"image\" fetchpriority=\"high\">";
  assert.equal(page.split(font).length-1,1);
  assert.ok(page.indexOf(font)<page.indexOf(banner));
  assert.ok(page.indexOf(font)<page.indexOf('<!-- REQUIRED FONTS -->'));
  assert.equal((page.match(/rel="preload"[^>]*as="font"/g)||[]).length,1);
});
