import { isSafePublisherThumbnailPath } from './content-publisher-asset-preflight.mjs';
// A 200 response is not enough to confirm publication: SPA/fallback routes
// can serve unrelated HTML. Require the generated canonical and OG route.
export function publishedGamePageMatches(html, slug, siteOrigin = 'https://www.cheekycommodoregamer.co.uk') {
  const safeSlug = String(slug || '').trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(safeSlug)) return false;
  const expected = `${siteOrigin}/games/${safeSlug}/`;
  const markup = String(html || '');
  const attributes = (tag) => {
    const result = {};
    for (const match of tag.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      result[match[1].toLowerCase()] = match[2] ?? match[3] ?? '';
    }
    return result;
  };
  const htmlTag = markup.match(/<html\b[^>]*>/i);
  if (!htmlTag || attributes(htmlTag[0])['data-ccg-page'] !== 'single-game') return false;
  const links = [...markup.matchAll(/<link\b[^>]*>/gi)].map(match => attributes(match[0]));
  const metas = [...markup.matchAll(/<meta\b[^>]*>/gi)].map(match => attributes(match[0]));
  if (metas.some(attrs => attrs['http-equiv']?.toLowerCase() === 'refresh')) return false;
  const robots = metas.filter(attrs => attrs.name?.toLowerCase() === 'robots');
  if (robots.length !== 1 || !robots[0].content?.toLowerCase().split(/[\s,]+/).includes('index') ||
      /(?:^|[\s,])noindex(?:$|[\s,])/i.test(robots[0].content || '')) return false;
  const canonical = links.filter(attrs => attrs.rel?.toLowerCase() === 'canonical');
  const social = metas.filter(attrs => attrs.property?.toLowerCase() === 'og:url');
  const headings = [...markup.matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi)]
    .filter(match => attributes(match[1]).id === 'gameHeroTitle');
  return canonical.length === 1 && canonical[0].href === expected &&
    social.length === 1 && social[0].content === expected &&
    headings.length === 1 && Boolean(headings[0][2].replace(/<[^>]*>/g, '').trim());
}

// A direct canonical request must not traverse even a successful redirect.
// The HTML contract and saved revision checks are also necessary: a fallback
// or a stale page may return HTTP 200 at the requested address.
export async function fetchCanonicalGameHtml(slug, {
  siteOrigin = 'https://www.cheekycommodoregamer.co.uk', fetcher = fetch
} = {}) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || ''))) return null;
  const expected = new URL(`${siteOrigin}/games/${slug}/`);
  const url = new URL(expected);
  url.searchParams.set('publisher_check', String(Date.now()));
  try {
    const response = await fetcher(url.href, { cache: 'no-store', redirect: 'error' });
    if (!response.ok || response.redirected || !response.url) return null;
    const final = new URL(response.url);
    if (final.origin !== expected.origin || final.pathname !== expected.pathname) return null;
    const html = await response.text();
    return publishedGamePageMatches(html, slug, siteOrigin) ? html : null;
  } catch {
    return null;
  }
}

function decodeGitHubHtml(value) {
  return new TextDecoder().decode(Uint8Array.from(atob(String(value).replace(/\s/g, '')), ch => ch.charCodeAt(0)));
}

// Shared owner for initial publication, existing-game updates and recovery.
// No successful HTTP request alone can mark a saved source revision live.
export function verifyPublishedGameRevision(options) {
  return verifyCanonicalRevision(options, false);
}

// Only the verified box-art-only receipt path may use this entry point.
// Its caller has already checked the immutable catalogue and exact image bytes.
// The actual saved/merged revision must still be on main; only the requirement
// for a newer generated HTML commit is replaced by current-page ancestry.
export function verifyPublishedBoxArtworkRevision(options) {
  return verifyCanonicalRevision(options, true);
}

// The thumbnail path is narrower: the old and new WebP must have the same
// intrinsic dimensions, and the current canonical HTML must actually embed
// that exact path and dimensions (including the generated social metadata).
export function verifyPublishedThumbnailArtworkRevision(options) {
  const proof=options?.thumbnailEvidence;
  if (!proof || !isSafePublisherThumbnailPath(proof.path) || !/\.webp$/i.test(proof.path) ||
      ![proof.width,proof.height].every(n=>Number.isInteger(n)&&n>0&&n<=16384)) return Promise.resolve(false);
  return verifyCanonicalRevision(options, true, proof);
}

// Only an immutable receipt proving an allowlisted runtime-only edit may use this
// path. Require the actual canonical HTML at its saved parent to match the
// current repository page, as well as source and page ancestry and live HTML.
export function verifyPublishedCatalogueOnlyRevision(options) {
  const baseSha=options?.catalogueOnlyBaseSha;
  if (!/^[a-f0-9]{40}$/i.test(String(baseSha || ''))) return Promise.resolve(false);
  return verifyCanonicalRevision(options, true, null, baseSha);
}

function thumbnailMarkupMatches(html, {path,width,height}, siteOrigin) {
  const parse = tag => {
    const result = new Map();
    for (const match of tag.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const key=match[1].toLowerCase();
      if (result.has(key)) return null;
      result.set(key,match[2]??match[3]??'');
    }
    return result;
  };
  const images=[...html.matchAll(/<img\b[^>]*>/gi)].map(match=>parse(match[0]));
  const metas=[...html.matchAll(/<meta\b[^>]*>/gi)].map(match=>parse(match[0]));
  if (images.includes(null)||metas.includes(null)) return false;
  const hero=images.filter(attrs=>attrs.get('id')==='gameHeroThumb');
  const relative=escapeHtml('/'+path), absolute=escapeHtml(siteOrigin+'/'+path);
  if (hero.length!==1||hero[0].get('src')!==relative||
      hero[0].get('width')!==String(width)||hero[0].get('height')!==String(height)) return false;
  const meta=(key,name,value)=>{
    const entries=metas.filter(attrs=>attrs.get(key)?.toLowerCase()===name);
    return entries.length===1&&entries[0].get('content')===value;
  };
  return meta('property','og:image',absolute)&&meta('property','og:image:secure_url',absolute)&&
    meta('property','og:image:type','image/webp')&&meta('property','og:image:width',String(width))&&
    meta('property','og:image:height',String(height))&&meta('name','twitter:image',absolute);
}

async function verifyCanonicalRevision({
  slug, sourceSha, request, fetcher = fetch, decodeRepositoryHtml = decodeGitHubHtml,
  siteOrigin = 'https://www.cheekycommodoregamer.co.uk'
} = {}, boxArtworkOnly, thumbnailEvidence=null, catalogueOnlyBaseSha=null) {
  if (!/^[a-f0-9]{40}$/i.test(String(sourceSha || '')) || typeof request !== 'function') return false;
  const liveHtml = await fetchCanonicalGameHtml(slug, { siteOrigin, fetcher });
  if (!liveHtml) return false;
  const mainRef = await request('/git/ref/heads/main');
  const mainSha = mainRef?.object?.sha;
  if (!/^[a-f0-9]{40}$/i.test(String(mainSha || ''))) return false;
  const path = `games/${slug}/index.html`;
  const [page, comparison, history] = await Promise.all([
    request(`/contents/${path}?ref=${encodeURIComponent(mainSha)}`),
    request(`/compare/${encodeURIComponent(sourceSha)}...${encodeURIComponent(mainSha)}`),
    request(`/commits?sha=${encodeURIComponent(mainSha)}&path=${encodeURIComponent(path)}&per_page=1`)
  ]);
  if (!page?.content || !Array.isArray(history) || !/^[a-f0-9]{40}$/i.test(String(history[0]?.sha || ''))) return false;
  const pageCommitComparison = await request(boxArtworkOnly
    ? `/compare/${encodeURIComponent(history[0].sha)}...${encodeURIComponent(mainSha)}`
    : `/compare/${encodeURIComponent(sourceSha)}...${encodeURIComponent(history[0].sha)}`);
  const repositoryHtml = decodeRepositoryHtml(page.content);
  if (!publishedGamePageMatches(repositoryHtml, slug, siteOrigin)) return false;
  if (catalogueOnlyBaseSha) {
    const [basePage,baseComparison]=await Promise.all([
      request(`/contents/${path}?ref=${encodeURIComponent(catalogueOnlyBaseSha)}`),
      request(`/compare/${encodeURIComponent(catalogueOnlyBaseSha)}...${encodeURIComponent(mainSha)}`)
    ]);
    if (!basePage?.content || !mainContainsRevision(baseComparison) || decodeRepositoryHtml(basePage.content)!==repositoryHtml) return false;
  }
  if(thumbnailEvidence && (!thumbnailMarkupMatches(repositoryHtml,thumbnailEvidence,siteOrigin) || !thumbnailMarkupMatches(liveHtml,thumbnailEvidence,siteOrigin)))return false;
  let sourceGame;
  if (liveHtml.includes('data-ccg-box3d-prefilled=') || liveHtml.includes('data-ccg-credits-prefilled=') || liveHtml.includes('data-ccg-box3d-lookup=')) {
    let catalogue = await request('/contents/games/games.json?ref=' + encodeURIComponent(mainSha));
    if(catalogue?.encoding==='none' && /^[a-f0-9]{40}$/.test(catalogue.sha||'')) {
      const blob=await request('/git/blobs/'+catalogue.sha);
      if(blob?.sha!==catalogue.sha||blob.encoding!=='base64')return false;
      catalogue=blob;
    }
    if (!catalogue?.content) return false;
    try {
      const games = JSON.parse(decodeRepositoryHtml(catalogue.content));
      if (!Array.isArray(games)) return false;
      const matches = games.filter(game => game?.slug === slug);
      if (matches.length !== 1) return false;
      sourceGame = matches[0];
    } catch {
      return false;
    }
  }
  const evidence = { liveHtml, repositoryHtml, comparison, pageCommitComparison, slug, sourceGame };
  return boxArtworkOnly
    ? mainContainsRevision(pageCommitComparison) && revisionAndHtmlMatch(evidence)
    : savedRevisionMatchesLive(evidence);
}

function normaliseCreditValue(value) {
  if (!value) return '';
  if (Array.isArray(value)) {
    const cleaned = value.map(item => String(item || '').trim()).filter(Boolean);
    return cleaned.length ? cleaned.join(', ') : '';
  }
  return String(value || '').trim();
}
function normaliseCreditTokens(value) {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value])
    .map(item => String(item || '').trim())
    .filter(Boolean)
    .map(item => item.replace(/\s+/g, ' ').toLowerCase());
}
function tokensMatch(source, target) {
  if (!source.length || !target.length || source.length !== target.length) return false;
  const sourceSet = new Set(source);
  const targetSet = new Set(target);
  return sourceSet.size === targetSet.size &&
    Array.from(sourceSet).every(token => targetSet.has(token));
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}
export function creditsMarkup(game) {
  if (!game) return '';
  const credits = (game.credits && typeof game.credits === 'object') ? game.credits : null;
  const publisherTokens = normaliseCreditTokens(credits?.publisher);
  const developerTokens = normaliseCreditTokens(credits?.developer ?? game.developer);
  const entries = [
    ['Publisher', publisherTokens.length ? normaliseCreditValue(credits?.publisher) : ''],
    ['Developer', developerTokens.length && !tokensMatch(publisherTokens, developerTokens)
      ? normaliseCreditValue(credits?.developer ?? game.developer) : ''],
    ['Producer', normaliseCreditValue(credits?.producer)],
    ['Design', normaliseCreditValue(credits?.design)],
    ['Programmer', normaliseCreditValue(credits?.coder)],
    ['Graphics', normaliseCreditValue(credits?.graphics)],
    ['Music', normaliseCreditValue(credits?.musician)],
    ['Re-release', normaliseCreditValue(credits?.re_releaser)]
  ].filter(([, value]) => value);
  if (!entries.length) return '';
  return [
    '<section class="ccg-behind-pixels-inline" data-ccg-credits-prefilled="true">',
    '    <h2 class="ccg-behind-pixels-inline__title">Game Credits</h2>',
    '    <dl class="ccg-behind-pixels-inline__list">',
    ...entries.map(([label, value]) =>
      '        <div class="ccg-behind-pixels-inline__item"><dt>' + escapeHtml(label) +
      '</dt><dd>' + escapeHtml(value) + '</dd></div>'),
    '    </dl>',
    '</section>'
  ].join('\n');
}

// Deployment performs a narrowly scoped, deterministic first-paint rewrite
// for a game's 3D box and verified credits. Reverse only those known changes before
// comparing the deployed HTML to the committed revision. Do not strip arbitrary
// HTML or ignore changes to editorial content, ratings or navigation.
// The two-page font pilot is the only allowed stylesheet substitution.
// Normalise the exact pair of link hrefs, never remove other markup or
// accept a partial/duplicate pilot. The caller still compares every byte.
function reverseGameFontPilot(html, slug) {
  const originalFont = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700&family=Roboto:wght@300;400;500;700&display=swap';
  const combinedFont = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Roboto:wght@300;400;500;700&display=swap';
  const master = '/resources/css/ccg-master.css';
  const pilot = '/resources/css/ccg-master-game-font-pilot.css';
  if (!html.includes(combinedFont) && !html.includes(pilot)) return html;
  if (!['20-tons','zeewolf'].includes(slug)) return null;
  const headEnd = html.indexOf('</head>');
  if (headEnd < 0) return null;
  const head = html.slice(0,headEnd);
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(match => ({
    tag:match[0], index:match.index,
    href:match[0].match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] || '',
    rel:match[0].match(/\brel\s*=\s*(["'])(.*?)\1/i)?.[2] || ''
  }));
  const fonts = links.filter(link=>link.rel==='stylesheet'&&[originalFont,combinedFont].includes(link.href));
  const masters = links.filter(link=>link.rel==='stylesheet'&&[master,pilot].includes(link.href));
  if (fonts.length!==1 || masters.length!==1 || fonts[0].href!==combinedFont || masters[0].href!==pilot ||
      fonts[0].index>masters[0].index || html.split(combinedFont).length!==2 || html.split(pilot).length!==2) return null;
  return head.replace(fonts[0].tag,fonts[0].tag.replace(combinedFont,originalFont))
    .replace(masters[0].tag,masters[0].tag.replace(pilot,master))+html.slice(headEnd);
}

export function normaliseDeployedGameHtml(liveHtml, slug, sourceGame) {
  let html = reverseGameFontPilot(String(liveHtml || ''), slug);
  if (html === null) return null;
  // Reverse only the canonical staging marker, bound to the same catalogue
  // slug and the actual reserved image state. All other bytes still compare.
  if (html.includes('data-ccg-box3d-lookup=')) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || '')) || sourceGame?.slug !== slug) return null;
    const markers = [...html.matchAll(/data-ccg-prefilled="true" data-ccg-box3d-lookup="([^"]+)"/g)];
    if (markers.length !== 1 || html.split('data-ccg-box3d-lookup=').length !== 2) return null;
    const value = markers[0][1];
    const names = [slug, slug[0].toUpperCase() + slug.slice(1), slug.toUpperCase()];
    if (value === slug + ':none') {
      if (html.includes('data-ccg-box3d-prefilled=') ||
          html.split('class="game-hero__box3d" hidden').length !== 2 ||
          !/<img class="game-hero__box3d-img"\s+alt=""/.test(html)) return null;
    } else {
      const name = names.find(candidate => value === slug + ':' + candidate + '.webp');
      if (!name || !html.includes('data-ccg-box3d-prefilled="true"') ||
          !html.includes('src="/resources/images/games/boxes-3d/' + name + '.webp"')) return null;
    }
    html = html.replace(markers[0][0], 'data-ccg-prefilled="true"');
  }
  const hasCredits = html.includes('data-ccg-credits-prefilled=');
  if (!html.includes('data-ccg-box3d-prefilled="true"')) return hasCredits ? null : html;
  // Only reverse the exact source-owned credits at their exact staging location.
  // Never discard an arbitrary section or accept edited credit values.
  if (sourceGame && sourceGame.slug !== slug) return null;
  const credits = creditsMarkup(sourceGame);
  if (hasCredits || credits) {
    if (!credits) return null;
    const actions = /<div class="game-hero__actions ccg-share"[^>]*>[\s\S]*?<\/div>/g;
    const matches = [...html.matchAll(actions)];
    if (matches.length !== 1 || html.split('data-ccg-credits-prefilled=').length !== 2) return null;
    const staged = matches[0][0] + '\n\n                    ' + credits;
    if (html.split(staged).length !== 2) return null;
    html = html.replace(staged, () => matches[0][0]);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || ''))) return null;

  const stagedHero = '<section class="game-hero game-hero--has-box3d" data-ccg-box3d-prefilled="true">';
  const sourceHero = '<section class="game-hero">';
  const stagedSlot = 'class="game-hero__box3d"';
  const sourceSlot = 'class="game-hero__box3d" hidden';
  if (html.split(stagedHero).length !== 2 || html.split(stagedSlot).length !== 2) return null;

  const imgPattern = /(<img class="game-hero__box3d-img"\s*)src="(\/resources\/images\/games\/boxes-3d\/([^"]+)\.webp)" alt="([^"]*)"/g;
  const matches = [...html.matchAll(imgPattern)];
  if (matches.length !== 1) return null;
  const filenames = [slug, slug[0].toUpperCase() + slug.slice(1), slug.toUpperCase()];
  const expectedAlt = '3D box artwork for ' + slug.replaceAll('-', ' ');
  if (!filenames.includes(matches[0][3]) || matches[0][4] !== expectedAlt) return null;

  html = html.replace(stagedHero, sourceHero).replace(stagedSlot, sourceSlot);
  return html.replace(imgPattern, (_all, prefix) => prefix + 'alt=""');
}

// Existing-game recovery must prove the deployed bytes are the current main output
// and that the saved source revision is an ancestor of that main commit.
export function savedRevisionMatchesLive({
  liveHtml = '',
  repositoryHtml = '',
  comparison = null,
  pageCommitComparison = null,
  slug = '',
  sourceGame
} = {}) {
  // Existing-game edits already have a page at the canonical URL. Its last
  // committed generated revision must be *after* the saved source commit.
  // Comparing only current-main HTML to live HTML can otherwise match the
  // old version even though the edit has not been published.
  const pageStatus = String(pageCommitComparison?.status || '').toLowerCase();
  const pageBehind = Number(pageCommitComparison?.behind_by);
  const pageAhead = Number(pageCommitComparison?.ahead_by);
  const pageRebuiltAfterSource = pageStatus === 'ahead' && pageBehind === 0 && pageAhead >= 1;
  return pageRebuiltAfterSource && revisionAndHtmlMatch({ liveHtml, repositoryHtml, comparison, slug, sourceGame });
}

function mainContainsRevision(comparison) {
  const status = String(comparison?.status || '').toLowerCase();
  return (status === 'ahead' || status === 'identical') && comparison?.behind_by === 0;
}

function revisionAndHtmlMatch({ liveHtml, repositoryHtml, comparison, slug, sourceGame }) {
  return mainContainsRevision(comparison) && Boolean(liveHtml) && Boolean(repositoryHtml) &&
    (String(liveHtml) === String(repositoryHtml) ||
      normaliseDeployedGameHtml(liveHtml, slug, sourceGame) === String(repositoryHtml));
}
