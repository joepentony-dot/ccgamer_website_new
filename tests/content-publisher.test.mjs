import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const html = fs.readFileSync('admin/content-publisher.html', 'utf8');
const adminIndex = fs.readFileSync('admin/index.html', 'utf8');
const js = fs.readFileSync('admin/js/content-publisher.js', 'utf8');
const editJs = fs.readFileSync('admin/js/content-publisher-existing-game-update.js', 'utf8');
const optimiser = fs.readFileSync('admin/js/content-publisher-image-optimizer.js', 'utf8');
const announceJs = fs.readFileSync('admin/js/announce.js', 'utf8');
const retroLoader = fs.readFileSync('js/retro-specials-loader.js', 'utf8');
const retroSpecials = JSON.parse(fs.readFileSync('data/retro-specials.json', 'utf8'));
const css = fs.readFileSync('admin/css/ccg-content-publisher.css', 'utf8');
const youtubeMetadataSync = fs.readFileSync('scripts/sync-youtube-video-metadata.js', 'utf8');
const videoSeoValidator = fs.readFileSync('scripts/validate-video-seo.js', 'utf8');
const gamesPublishingWorkflow = fs.readFileSync('.github/workflows/games-publishing.yml', 'utf8');
const seoWorkflow = fs.readFileSync('.github/workflows/seo.yml', 'utf8');
const rebuildGames = fs.readFileSync('scripts/rebuild-games.js', 'utf8');

test('publisher is a private role-gated admin page', () => {
  assert.match(html, /<meta name="robots" content="noindex,nofollow"/);
  assert.match(html, /admin\/js\/content-publisher\.js/);
  assert.match(js, /ensureRole\(\['editor', 'admin', 'superadmin'\]\)/);
  assert.doesNotMatch(html, /<style[\s>]/i);
  assert.match(html, /href="\/admin\/css\/ccg-content-publisher\.css\?v=[^"]+"/);
});

test('publisher-only styles stay under the service worker excluded admin namespace', () => {
  assert.match(html, /href="\/admin\/css\/ccg-content-publisher\.css\?v=[^"]+"/);
  assert.doesNotMatch(html, /resources\/css\/ccg-content-publisher\.css/);
  assert.match(css, /\.publisher-dashboard-grid\s*\{/);
  const workflow = fs.readFileSync('.github/workflows/content-publisher-validation.yml', 'utf8');
  assert.equal((workflow.match(/"admin\/css\/ccg-content-publisher\.css"/g) || []).length, 2);
});

test('default admin route forwards safely to the unified publisher', () => {
  assert.match(adminIndex, /<meta name="robots" content="noindex,nofollow"/);
  assert.match(adminIndex, /url=\/admin\/content-publisher\.html/);
  assert.match(adminIndex, /window\.location\.replace\(target\)/);
  assert.match(adminIndex, /window\.location\.search \+ window\.location\.hash/);
  assert.doesNotMatch(adminIndex, /games\/games\.json|YOUTUBE_API_KEY|github_token/i);
});

test('publisher keeps the YouTube API key server-side', () => {
  assert.doesNotMatch(js, /YOUTUBE_API_KEY/);
  assert.doesNotMatch(js, /googleapis\.com\/youtube/i);
  assert.match(js, /\/data\/video-metadata\.json/);
  assert.match(html, /never reads or exposes the YouTube API key/i);
});

test('publisher labels the site video total as games plus all retro IDs', () => {
  assert.match(html, /unique game \+ all retro IDs/i);
  assert.doesNotMatch(html, /unique public \+ game IDs/i);
});

test('game publishing writes authoritative source data and optional thumbnail only', () => {
  assert.match(js, /games\/games\.json/);
  assert.match(js, /resources\/images\/thumbnails\/all\//);
  assert.match(js, /createBlob|\/git\/blobs/);
  assert.match(js, /\/git\/trees/);
  assert.match(js, /\/git\/commits/);
  assert.match(js, /Reliable Games Publishing|games-publishing\.yml/);
  assert.match(js, /seo\.yml/);

  const protectedPaths = [
    'resources/css/intro.css',
    'js/index-intro.js'
  ];
  for (const protectedPath of protectedPaths) {
    assert.equal(js.includes(protectedPath), false, `publisher must not write ${protectedPath}`);
  }
});

test('game publisher presents magazine reviews as automatic with Lemon as an optional override', () => {
  assert.match(html, /automatic magazine-review coverage/i);
  assert.match(html, /Ultimate Tape Archive links where available/i);
  assert.match(html, /Lemon source URL \(optional override\)/i);
  assert.match(html, /exact title, platform, original release year and publisher/i);
  assert.doesNotMatch(html, /data-game-field="zzapUrl"/i);
  assert.doesNotMatch(html, /Zzap!64 review URL \(optional\)/i);
});

test('new game source is staged and optional enrichment does not block live confirmation', () => {
  const reconciler = fs.readFileSync('admin/js/content-publisher-status-reconciler.js', 'utf8');
  assert.match(js, /refs\/heads\/admin\/intake-/);
  assert.match(js, /ccg:game-intake-saved/);
  assert.match(reconciler, /inputs: \{ intake \}/);
  assert.match(reconciler, /verifyExactGameReceipt\(job,config\)/);
  assert.match(js, /configurePublisherRecovery\(verifySavedGameJob\)/);
  assert.match(js, /checkSourceReceipt\(\{receipt:row,config/);
  assert.match(reconciler, /Enrichment pending/);
  assert.doesNotMatch(js, /enrichment\.complete && await waitForLiveUrl/);
});

test('publisher loads source preflight automation through the image optimiser bootstrap', () => {
  assert.match(html, /admin\/js\/content-publisher-image-optimizer\.js/);
  assert.match(optimiser, /import ['"]\.\/content-publisher-source-preflight\.mjs\?v=publisher-20260924-completion-guard['"]/);
});

test('publisher keeps the established 3D-box path and removes the unavailable game-music uploader', () => {
  assert.match(html, /data-game-box3d-file/);
  assert.doesNotMatch(html, /data-game-music-file|Game music file/i);
  assert.match(js, /resources\/images\/games\/boxes-3d\//);
  assert.match(js, /\$\{slugify\(slug\)\}\.webp/);
  assert.doesNotMatch(js, /game-music|uploadGameMusic|validateMusicFile|data-game-music-file/i);
  assert.doesNotMatch(js, /gameValue\(['"]music['"]\)/);
});

test('existing-game updates can add 3D boxes without retaining game-music upload code or creating empty commits', () => {
  assert.match(optimiser, /content-publisher-status-reconciler\.js\?v=publisher-20261220-feature-related-strict/);
  const reconciler = fs.readFileSync('admin/js/content-publisher-status-reconciler.js', 'utf8');
  assert.match(reconciler, /content-publisher-existing-game-update\.js\?v=publisher-20261220-feature-related-strict/);
  assert.match(editJs, /data-game-box3d-file/);
  assert.match(editJs, /resources\/images\/games\/boxes-3d\//);
  assert.doesNotMatch(editJs, /game-music|ccgUploadMusic|ccgValidateMusic|data-game-music-file/i);
  assert.match(editJs, /tree\?\.sha === baseTree/);
  assert.match(editJs, /No empty Git commit was created/);
  assert.match(editJs, /if \(!sourceChanged\)/);
  assert.match(editJs, /Check the saved game receipt to compare every deployed artwork byte/);
});

test('image optimiser preserves thumbnail handling while adding a box3d role', () => {
  assert.match(optimiser, /THUMBNAIL_PREFIX/);
  assert.match(optimiser, /BOX3D_PREFIX/);
  assert.match(optimiser, /data-game-box3d-file/);
  assert.match(optimiser, /resources\/images\/games\/boxes-3d\//);
});

test('Light Fantastic is in the canonical Retro Specials feed used by announcements', () => {
  const lightFantastic = retroSpecials.find((item) => item.slug === 'light-fantastic-toolbox');
  assert.ok(lightFantastic, 'Light Fantastic must be present in data/retro-specials.json');
  assert.equal(lightFantastic.youtubeId, '6GiJ3iYTEPg');
  assert.match(announceJs, /RETRO_SPECIALS_DATA_PATH = '\/data\/retro-specials\.json'/);
  assert.match(retroLoader, /'\/data\/retro-specials\.json'/);
  assert.doesNotMatch(retroLoader, /retro-specials-light-fantastic\.json/);
});

test('video publishing supports all three authoritative video datasets', () => {
  assert.match(js, /data\/retro-specials\.json/);
  assert.match(js, /data\/retro-events\.json/);
  assert.match(js, /data\/amiga-demo-music\.json/);
  assert.match(html, /Retro Specials \/ Zzap!64/);
  assert.match(html, /Retro Events/);
  assert.match(html, /Amiga Demo \/ Music/);
});

test('publisher supports a new Zzap awards year without hand-editing archive code', () => {
  assert.match(html, /Zzap!64 Awards Year/);
  assert.match(html, /official Zzap Bible/i);
  assert.match(js, /data\/zzap64-awards\/\$\{year\}\.json/);
  assert.match(js, /parseZzapAwardsInput/);
  assert.match(js, /monitorZzapAwardsLive/);
  assert.match(js, /refuses to overwrite an existing historical award year/i);
});

test('YouTube URLs are normalised without exposing credentials', () => {
  const identity = fs.readFileSync('admin/js/content-publisher-feature-identity.mjs', 'utf8');
  assert.match(identity, /host === 'youtu\.be'/);
  assert.match(identity, /\['shorts', 'live', 'embed'\]/);
  assert.match(js, /return parseYoutubeReference\(value\)/);
  assert.match(js, /\^\[A-Za-z0-9_-\]\{11\}\$/);
  assert.match(js, /VideoObject markup stays withheld until YouTube exposes verified metadata/);
});

test('scheduled or private YouTube videos are non-blocking and retried automatically', () => {
  assert.match(js, /scheduled\/private video/i);
  assert.match(js, /Publishing will continue normally/i);
  assert.match(js, /automatic retries will add VideoObject metadata/i);
  assert.match(youtubeMetadataSync, /This is non-blocking for publishing/i);
  assert.match(youtubeMetadataSync, /private, scheduled, removed or otherwise unavailable/i);
  assert.match(gamesPublishingWorkflow, /private or scheduled YouTube video is allowed here and does not block game publishing/i);
  assert.match(videoSeoValidator, /const verified = !external && hasValidUploadDate/);
  assert.match(videoSeoValidator, /VideoObject was emitted without verified YouTube metadata/);
  assert.match(seoWorkflow, /cron: "17 6 \* \* \*"/);
});

test('authoritative game publishing preserves retro page and video generation on mixed pushes', () => {
  assert.match(rebuildGames, /generate-retro-pages\.js/);
  assert.match(rebuildGames, /generate-retro-video-seo\.js/);
  assert.match(rebuildGames, /inject-retro-manual-schema\.js/);
  assert.match(rebuildGames, /validate-retro-video-seo\.js/);
  assert.ok(
    rebuildGames.indexOf('generate-retro-pages.js') < rebuildGames.indexOf('generate-sitemaps.js'),
    'retro pages must be regenerated before sitemap generation'
  );
  assert.ok(
    rebuildGames.indexOf('generate-retro-video-seo.js') < rebuildGames.indexOf('generate-sitemaps.js'),
    'retro video SEO must be regenerated before sitemap generation'
  );
});

test('publisher retains legacy editors as fallbacks', () => {
  assert.match(html, /\/admin\/games-editor\.html/);
  assert.match(html, /\/admin\/retro-events-editor\.html/);
});

test('publisher stylesheet includes responsive layouts', () => {
  assert.match(css, /@media \(max-width: 900px\)/);
  assert.match(css, /@media \(max-width: 680px\)/);
  assert.match(css, /publisher-pipeline/);
});


test('game publisher can auto-build factual description copy without overwriting manual edits', () => {
  assert.match(html, /data-action="generate-game-description"/);
  assert.match(html, /Automatically built from the factual game metadata/i);
  assert.match(js, /function buildAutoGameDescription\(\)/);
  assert.match(js, /Commodore 64/);
  assert.match(js, /verified credits, video coverage, magazine review links and preservation resources/i);
  assert.match(js, /gameDescriptionTouched/);
  assert.match(js, /if \(force !== true && \(state\.gameDescriptionTouched \|\| getExistingGameDraftBaseline\(\)\)\) return/);
  assert.match(js, /description: gameValue\('description'\) \|\| buildAutoGameDescription\(\)/);
  assert.doesNotMatch(js, /buildAutoGameDescription[\s\S]*fast-paced|addictive|classic gameplay/i);
});


test('new game thumbnail uploads default to a slug-based WebP path without manual repository-path entry', () => {
  assert.match(html, /Thumbnail path \(optional override\)/);
  assert.match(html, /Normally leave blank\. New games must publish a WebP thumbnail; selecting an image below optimises it locally/i);
  assert.match(html, /data-game-thumbnail-file/);
  assert.doesNotMatch(html, /data-game-field="thumbnail"[^>]*required/i);
  assert.match(js, /if \(!raw\) return `\$\{ALLOWED_THUMBNAIL_PREFIX\}\$\{slug\}\.webp`/);
  assert.match(js, /Select a thumbnail image, or enter an existing repository thumbnail path/);
});


test('new game publishing enforces the Lighthouse image contract', () => {
  assert.match(optimiser, /TARGET_BYTES = 350 \* 1024/);
  assert.match(optimiser, /HARD_BYTES = 500 \* 1024/);
  assert.match(optimiser, /BOX3D_HARD_BYTES = 500 \* 1024/);
  assert.match(js, /NEW_GAME_THUMBNAIL_MAX_BYTES = 500 \* 1024/);
  assert.match(js, /New game thumbnails must use WebP/);
  assert.match(js, /Thumbnail optimisation must finish as WebP before publishing/);
  assert.match(rebuildGames, /validate-game-performance-contract\.mjs/);
});

test('receipt and reconciler module URLs stay single-instance across all publisher entrypoints', () => {
  const files = ['admin/content-publisher.html', ...fs.readdirSync('admin/js')
    .filter(file=>/^content-publisher.*\.(?:m?js)$/.test(file)).map(file=>'admin/js/'+file)];
  const byModule = new Map();
  for (const file of files) {
    for (const match of fs.readFileSync(file,'utf8').matchAll(/(?:\.\/|\/admin\/js\/)(content-publisher(?:\.js|-(?:source-receipts\.mjs|feature-identity\.mjs|feature-receipts\.mjs|live-verification\.mjs|status-reconciler\.js|existing-game-update\.js|image-optimizer\.js)))(\?v=[^'"]+)?(?=['"])/g)) {
      assert.ok(match[2],file+' uses an unversioned '+match[1]);
      const versions=byModule.get(match[1])||new Set();versions.add(match[2]);byModule.set(match[1],versions);
    }
  }
  assert.equal(byModule.size,8);
  for(const [name,versions] of byModule)assert.equal(versions.size,1,name);
});
