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
export async function verifyPublishedGameRevision({
  slug, sourceSha, request, fetcher = fetch, decodeRepositoryHtml = decodeGitHubHtml,
  siteOrigin = 'https://www.cheekycommodoregamer.co.uk'
} = {}) {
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
  const pageCommitComparison = await request(`/compare/${encodeURIComponent(sourceSha)}...${encodeURIComponent(history[0].sha)}`);
  const repositoryHtml = decodeRepositoryHtml(page.content);
  if (!publishedGamePageMatches(repositoryHtml, slug, siteOrigin)) return false;
  return savedRevisionMatchesLive({ liveHtml, repositoryHtml, comparison, pageCommitComparison, slug });
}

// Deployment performs a narrowly scoped, deterministic first-paint rewrite
// for a game's 3D box. Reverse only those three known substitutions before
// comparing the deployed HTML to the committed revision. Do not strip arbitrary
// HTML or ignore changes to editorial content, ratings or navigation.
export function normaliseDeployedGameHtml(liveHtml, slug) {
  let html = String(liveHtml || '');
  if (!html.includes('data-ccg-box3d-prefilled="true"')) return html;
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
  slug = ''
} = {}) {
  const status = String(comparison?.status || '').toLowerCase();
  const behindBy = Number(comparison?.behind_by);
  const sourceIsInMain = (status === 'ahead' || status === 'identical') && behindBy === 0;
  // Existing-game edits already have a page at the canonical URL. Its last
  // committed generated revision must be *after* the saved source commit.
  // Comparing only current-main HTML to live HTML can otherwise match the
  // old version even though the edit has not been published.
  const pageStatus = String(pageCommitComparison?.status || '').toLowerCase();
  const pageBehind = Number(pageCommitComparison?.behind_by);
  const pageAhead = Number(pageCommitComparison?.ahead_by);
  const pageRebuiltAfterSource = pageStatus === 'ahead' && pageBehind === 0 && pageAhead >= 1;
  return sourceIsInMain && pageRebuiltAfterSource && Boolean(liveHtml) && Boolean(repositoryHtml) &&
    (String(liveHtml) === String(repositoryHtml) ||
      normaliseDeployedGameHtml(liveHtml, slug) === String(repositoryHtml));
}
