import { sourceReceipts, isProduction, resolveReceiptContent } from './content-publisher-source-receipts.mjs?v=publisher-20261220-feature-related-strict';
import { validateGameArtwork, isSafePublisherThumbnailPath } from './content-publisher-asset-preflight.mjs';
import { reviewIdentity, inspectPublisherReview, ensurePublisherReview } from './content-publisher-review.mjs?v=20261220-receipts';
import { parseYoutubeReference } from './content-publisher-feature-identity.mjs?v=publisher-20261220-feature-related-strict';
import { readPublishingHead, advancePublishingRef, requireCurrentGameBaseline, updatedSourceUrls } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';
import { verifyPublishedGameRevision } from './content-publisher-live-verification.mjs?v=publisher-20261220-feature-related-strict';
const CCG_EDIT_SITE_ORIGIN = 'https://www.cheekycommodoregamer.co.uk';
const DEFAULT_OWNER = 'joepentony-dot';
const DEFAULT_REPO = 'ccgamer_website_new';
const DEFAULT_BRANCH = 'main';
const CCG_EDIT_SOURCE_PATH = 'games/games.json';
const CCG_EDIT_BOX_PREFIX = 'resources/images/games/boxes-3d/';
const CCG_EDIT_THUMB_PREFIX = 'resources/images/thumbnails/all/';
const CCG_EDIT_POLL_MS = 6000;
const CCG_EDIT_TIMEOUT_MS = 75 * 60 * 1000;

export async function ccgUpdateExistingGame(baseline) {
  const originalSlug = String(document.querySelector('[data-game-edit-select]')?.value || '').trim();
  if (!originalSlug || baseline?.slug !== originalSlug) return ccgEditValidation(['Choose an existing game before updating.']);

  let config, receipts, prepared;
  try { config = ccgEditGithubConfig(); receipts = sourceReceipts(config); receipts.assertAvailable('game-edit',originalSlug); }
  catch (error) { return ccgEditValidation([error.message]); }

  // Capture the selection, form and files synchronously before any repository request.
  const entry = ccgBuildEditedGame(baseline);
  const youtubeUrl = ccgGameValue('youtubeUrl');
  const thumbnailFile = document.querySelector('[data-game-thumbnail-file]')?.files?.[0] || null;
  const boxFile = document.querySelector('[data-game-box3d-file]')?.files?.[0] || null;
  const button = document.querySelector('[data-publish-game]');
  ccgEditButton(button, true, 'Updating…');
  ccgEditResetPipeline();
  ccgEditStep('source', 'running', 'Checking');
  document.querySelector('[data-tab="status"]')?.click();
  ccgEditLog(`Preparing game update: ${ccgGameValue('title') || originalSlug} (${originalSlug})`);

  try {
    const baseSha = await readPublishingHead(endpoint => ccgEditRequest(config, endpoint), config.branch);
    const { source, index, original } = await checkExistingGame({ baseline, config, baseSha, originalSlug, entry, thumbnailFile, boxFile, youtubeUrl });
    ccgEditValidation([]);
    const sourceChanged = JSON.stringify(entry) !== JSON.stringify(original);
    const files = [];
    if (sourceChanged) {
      const games = source.data.slice();
      games[index] = entry;
      games.sort(ccgCompareGames);
      files.push({ path: CCG_EDIT_SOURCE_PATH, text: `${JSON.stringify(games, null, 2)}\n` });
    }

    if (thumbnailFile) {
      files.push({ path: entry.thumbnail, base64: await ccgFileBase64(thumbnailFile) });
    }

    const boxPath = `${CCG_EDIT_BOX_PREFIX}${ccgSlugify(entry.slug)}.webp`;
    if (boxFile) files.push({ path: boxPath, base64: await ccgFileBase64(boxFile) });

    if (!files.length) {
      ccgEditStep('source', 'ok', 'No changes');
      ccgEditNotNeeded();
      ccgEditStep('live', 'running', 'Not reverified');
      ccgEditLog('No game data or asset changes were detected. Nothing was committed.');
      return;
    }

    let result = { mode: 'noop', commitSha: '' };
    if (files.length) result = await ccgEditCommit(config, files, `Update ${entry.title} via CCG Content Publisher`, entry.slug, baseSha, originalSlug, revision => {
      prepared = receipts.prepare({kind:'game-edit',slug:originalSlug,videoId:entry.videoid,assets:files.filter(file=>file.path!==CCG_EDIT_SOURCE_PATH).map(file=>file.path),...revision});
      document.dispatchEvent(new Event('ccg:source-receipts-changed'));
    });
    if (prepared) { prepared=receipts.update(prepared,result.mode==='pr'?'review':'accepted',result.prNumber); document.dispatchEvent(new Event('ccg:source-receipts-changed')); }

    if (result.mode === 'pr') {
      ccgEditStep('source', 'ok', 'PR opened');
      ccgEditLog(`Pull request created: ${result.prUrl}`);
      ['metadata', 'pages', 'library', 'sitemaps', 'validation', 'live'].forEach((step) => ccgEditStep(step, 'running', 'Merge PR first'));
      return;
    }

    if (result.mode === 'noop') {
      ccgEditStep('source', 'ok', 'No Git change');
      if (files.length) ccgEditLog('Repository files already match this update. No empty Git commit was created.');
    } else {
      ccgEditStep('source', 'ok', 'Updated');
      ccgEditLog(`Source commit created: ${result.commitSha}`);
    }

    if (result.mode === 'noop') {
      ccgEditNotNeeded();
      ccgEditStep('live', 'running', 'Not reverified');
      return;
    }

    // The authoritative scoped receipt above survives reload and ambiguous responses.
    // The older status monitor is a convenience, never a substitute for receipt verification.
    document.dispatchEvent(new CustomEvent('ccg:game-edit-saved',{detail:{title:entry.title,slug:entry.slug,videoId:entry.videoid,sourceSha:result.commitSha,config:{owner:config.owner,repo:config.repo,branch:config.branch}}}));
    if (!isProduction(config)) { ccgEditLog('Source saved outside production main; production verification not attempted.'); return; }

    if (!sourceChanged) {
      ccgEditNotNeeded();
      ccgEditStep('live','running','Check receipt');
      ccgEditLog('Artwork committed. Check the saved game receipt to compare every deployed artwork byte, catalogue and canonical page.');
      return;
    }

    await ccgMonitorEditWorkflow(config, result.commitSha, entry.slug);
  } catch (error) {
    if (prepared) { document.dispatchEvent(new Event('ccg:source-receipts-changed')); ccgEditLog('Exact edit receipt retained. Check Publishing Status before retrying.',true); }
    ccgEditStep('source', 'error', 'Update failed');
    ccgEditValidation([error.message]);
    ccgEditLog(`Game update failed: ${error.message}`, true);
  } finally {
    ccgEditButton(button, false, 'Update Game');
    if (prepared?.status==='accepted') document.dispatchEvent(new CustomEvent('ccg:source-verify-after-build',{detail:{slug:prepared.slug,sourceSha:prepared.sourceSha}}));
  }
}

// The submit path and the dashboard preflight share these pinned-read checks.
export async function preflightExistingGame(baseline, config, baseSha) {
  const originalSlug = String(document.querySelector('[data-game-edit-select]')?.value || '').trim();
  if (!baseline || baseline.slug !== originalSlug) throw new Error('Choose an existing game before updating.');
  return checkExistingGame({
    baseline, config, baseSha, originalSlug,
    entry: ccgBuildEditedGame(baseline),
    youtubeUrl: ccgGameValue('youtubeUrl'),
    thumbnailFile: document.querySelector('[data-game-thumbnail-file]')?.files?.[0] || null,
    boxFile: document.querySelector('[data-game-box3d-file]')?.files?.[0] || null
  });
}

async function checkExistingGame({ baseline, config, baseSha, originalSlug, entry, thumbnailFile, boxFile, youtubeUrl }) {
  const snapshot = { ...config, branch: baseSha };
  const source = await ccgEditFetchJsonFile(snapshot, CCG_EDIT_SOURCE_PATH);
  if (!Array.isArray(source.data)) throw new Error('The current game catalogue is not an array.');
  const indexes = source.data.map((game, index) => String(game?.slug || '').toLowerCase() === originalSlug.toLowerCase() ? index : -1).filter(index => index >= 0);
  if (indexes.length !== 1) throw new Error('The selected game is missing or duplicated in GitHub.');
  const index = indexes[0], original = source.data[index];
  requireCurrentGameBaseline(baseline, original, originalSlug);
  if (entry.slug !== original.slug || entry.id !== original.id || entry.system !== original.system) throw new Error('Changing the route, game ID or system requires a separate reviewed migration.');
  const errors = ccgValidateEditedGame(entry, source.data, index, youtubeUrl);
  if (errors.length) throw new Error(errors.join(' '));
  // Existing legacy artwork remains unchanged; new/changed artwork must obey today's budget.
  if (thumbnailFile) await verifyEditArtwork(entry.thumbnail, thumbnailFile);
  else if (entry.thumbnail !== original.thumbnail) {
    const payload = await ccgEditRequest(snapshot, '/contents/' + ccgEncodePath(entry.thumbnail) + '?ref=' + encodeURIComponent(baseSha));
    if (payload?.encoding !== 'base64' || typeof payload.content !== 'string') throw new Error('Changed thumbnail bytes could not be verified.');
    const bytes = Uint8Array.from(atob(payload.content.replace(/\s+/g, '')), char => char.charCodeAt(0));
    validateEditArtworkBytes(entry.thumbnail, bytes);
  }
  if (boxFile) await verifyEditArtwork(CCG_EDIT_BOX_PREFIX + ccgSlugify(entry.slug) + '.webp', boxFile);
  return { source, index, original };
}
function validateEditArtworkBytes(path, bytes) {
  const result = validateGameArtwork(bytes, { path, maxBytes: 500 * 1024 });
  if (!result.ok) throw new Error('Changed artwork cannot publish: ' + result.errors.join(' '));
}
async function verifyEditArtwork(path, file) {
  if (file.type !== 'image/webp') throw new Error('Wait until changed artwork is optimised as WebP.');
  validateEditArtworkBytes(path, new Uint8Array(await file.arrayBuffer()));
}

function ccgBuildEditedGame(original) {
  const developer = ccgGameValue('developer');
  const entry = {
    ...original,
    system: ccgGameValue('system').toUpperCase(),
    id: ccgGameValue('id'),
    slug: ccgGameValue('slug'),
    title: ccgGameValue('title'),
    sorttitle: original?.title === ccgGameValue('title') ? (original?.sorttitle || ccgGameValue('title')) : ccgGameValue('title'),
    year: Number(ccgGameValue('year')),
    genres: ccgChecked('[data-game-genres]'),
    collections: ccgChecked('[data-game-collections]'),
    videoid: ccgYoutubeId(ccgGameValue('videoId')),
    thumbnail: ccgGameValue('thumbnail'),
    pdf: ccgGameValue('pdf'),
    disk: ccgLines(ccgGameValue('disk')),
    download_status: ccgGameValue('downloadStatus'),
    description: ccgGameValue('description'),
    ccg_rating: Number(ccgGameValue('ccg_rating')),
    ccg_rating_reason: ccgGameValue('ccg_rating_reason'),
    credits: {
      ...(original?.credits || {}),
      publisher: ccgList(ccgGameValue('publisher')),
      producer: ccgGameValue('producer'),
      coder: ccgList(ccgGameValue('coder')),
      graphics: ccgList(ccgGameValue('graphics')),
      musician: ccgList(ccgGameValue('musician')),
      re_releaser: ccgList(ccgGameValue('reReleaser')),
      developer
    },
    developer
  };

  if (document.querySelector('[data-game-field="lemonUrl"]')) entry.lemon = updatedSourceUrls(original?.lemon, ccgGameValue('lemonUrl'));
  if (document.querySelector('[data-game-field="zzapUrl"]')) entry.zzap = updatedSourceUrls(original?.zzap, ccgGameValue('zzapUrl'));
  return entry;
}

function ccgValidateEditedGame(entry, games, index, youtubeUrl) {
  const errors = [];
  if (!entry.title) errors.push('Title is required.');
  if (!['C64', 'AMIGA'].includes(entry.system)) errors.push('System must be C64 or AMIGA.');
  if (!Number.isInteger(entry.year) || entry.year < 1970 || entry.year > 2100) errors.push('Year must be between 1970 and 2100.');
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(entry.slug)) errors.push('Slug must be lowercase kebab-case.');
  if (!/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(entry.id)) errors.push('ID must be lowercase snake_case.');
  const words = String(entry.description || '').trim().split(/\s+/).filter(Boolean).length;
  if (words < 40) errors.push(`Description must contain at least 40 words. Current count: ${words}.`);
  if (words > 165) errors.push('Description must be 165 words or fewer.');
  if (!/[.!?][”"']?$/.test(entry.description)) errors.push('Description must end at a sentence boundary.');
  if (!/^[A-Za-z0-9_-]{11}$/.test(entry.videoid)) errors.push('A valid 11-character YouTube video ID is required.');
  if (youtubeUrl && parseYoutubeReference(youtubeUrl) !== entry.videoid) errors.push('The YouTube URL and ID must match a supported YouTube address.');
  if (!isSafePublisherThumbnailPath(entry.thumbnail)) errors.push(`Thumbnail must be inside ${CCG_EDIT_THUMB_PREFIX}`);
  if (!entry.genres.length) errors.push('Choose at least one genre.');
  if (!entry.credits.publisher.length) errors.push('Publisher is required.');
  if (!Number.isInteger(entry.ccg_rating) || entry.ccg_rating < 1 || entry.ccg_rating > 10) errors.push('CCG rating must be 1–10.');
  if (entry.pdf && !ccgHttpUrl(entry.pdf)) errors.push('PDF/manual URL is not valid.');
  entry.disk.forEach((url) => { if (!ccgHttpUrl(url)) errors.push(`Invalid download URL: ${url}`); });
  if (entry.disk.length && !['authorised', 'public-domain', 'freeware'].includes(entry.download_status)) errors.push('Select an authorised download permission before publishing download URLs.');
  const duplicate = games.find((game, i) => i !== index && (String(game?.slug || '').toLowerCase() === entry.slug.toLowerCase() || String(game?.id || '').toLowerCase() === entry.id.toLowerCase()));
  if (duplicate) errors.push(`The updated slug or ID is already used by ${duplicate.title || duplicate.slug}.`);
  const collision = games.find((game, i) => i !== index && String(game?.thumbnail || '') === entry.thumbnail);
  if (collision) errors.push(`Thumbnail path is already used by ${collision.title || collision.slug}.`);
  return errors;
}

async function ccgEditCommit(config, files, message, slugHint, headSha, originalSlug = slugHint, onPrepared) {
  if (!headSha) throw new Error('Missing original source revision. Refresh before retrying.');
  const headCommit = await ccgEditRequest(config, `/git/commits/${headSha}`);
  const baseTree = headCommit?.tree?.sha;
  if (!headSha || !baseTree) throw new Error(`Could not resolve ${config.branch}.`);

  const treeEntries = [];
  for (const file of files) {
    const blob = await ccgEditRequest(config, '/git/blobs', { method: 'POST', body: file.base64 ? { content: file.base64, encoding: 'base64' } : { content: String(file.text || ''), encoding: 'utf-8' } });
    treeEntries.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  const tree = await ccgEditRequest(config, '/git/trees', { method: 'POST', body: { base_tree: baseTree, tree: treeEntries } });
  if (tree?.sha === baseTree) {
    if (await readPublishingHead(endpoint => ccgEditRequest(config, endpoint), config.branch) !== headSha) {
      throw new Error('The repository changed while checking this update. Refresh and review before retrying.');
    }
    return { mode: 'noop', commitSha: headSha };
  }

  const commit = await ccgEditRequest(config, '/git/commits', { method: 'POST', body: { message, tree: tree.sha, parents: [headSha] } });
  const request = (endpoint, options) => ccgEditRequest(config, endpoint, options);
  const review = { request, config, identity: reviewIdentity('game-edit', originalSlug), baseSha: headSha, treeSha: tree.sha, commitSha: commit.sha, title: message };
  const existing = config.branch === 'main' ? await inspectPublisherReview(review) : null;
  onPrepared?.({sourceSha:commit.sha,baseSha:headSha,treeSha:tree.sha});
  if (existing) return ensurePublisherReview(review);
  return advancePublishingRef({
    request, branch: config.branch, baseSha: headSha, commitSha: commit.sha,
    fallback: () => ensurePublisherReview(review)
  });
}

async function ccgMonitorEditWorkflow(config, sha, slug) {
  ['metadata', 'pages', 'library', 'sitemaps', 'validation'].forEach((step) => ccgEditStep(step, 'running', 'Checking'));
  ccgEditStep('live', 'running', 'Waiting');
  try {
    const started = Date.now();
    let run = null;
    while (Date.now() - started < CCG_EDIT_TIMEOUT_MS && !run) {
      const payload = await ccgEditRequest(config, `/actions/workflows/games-publishing.yml/runs?branch=${encodeURIComponent(config.branch)}&per_page=30`);
      run = (payload?.workflow_runs || []).find((item) => item?.head_sha === sha) || null;
      if (!run) await ccgSleep(CCG_EDIT_POLL_MS);
    }
    if (!run) throw new Error(`Reliable Games Publishing was not found for source ${sha.slice(0, 8)}.`);

    while (Date.now() - started < CCG_EDIT_TIMEOUT_MS) {
      run = await ccgEditRequest(config, `/actions/runs/${run.id}`);
      if (run?.status === 'completed') break;
      await ccgSleep(CCG_EDIT_POLL_MS);
    }
    if (run?.status !== 'completed') throw new Error('Reliable Games Publishing is still pending after 75 minutes. The saved game must not be submitted again.');
    if (run.conclusion !== 'success') throw new Error(`Reliable Games Publishing finished with ${run.conclusion || 'an unknown result'}.`);

    ['metadata', 'pages', 'library', 'sitemaps', 'validation'].forEach((step) => ccgEditStep(step, 'ok', 'Complete'));
    let live = false;
    for (let attempt = 0; attempt < 8 && !live; attempt += 1) {
      try {
        live = await verifyPublishedGameRevision({ slug, sourceSha: sha,
          request: endpoint => ccgEditRequest(config, endpoint), siteOrigin: CCG_EDIT_SITE_ORIGIN });
      } catch (_error) { /* deployment may still be catching up */ }
      if (!live) await ccgSleep(5000);
    }
    ccgEditStep('live', 'running', live ? 'Checking receipt' : 'Deploy pending');
    ccgEditLog(live ? `Canonical page matched: /games/${slug}/; checking exact receipt and artwork.` : 'Publishing finished; live deployment is still catching up.');
  } catch (error) {
    ccgEditLog(`Publication check failed: ${error.message} The source update is saved; use Publication recovery instead of resubmitting.`, true);
  }
}

function ccgEditGithubConfig() {
  const config = {
    owner: String(document.querySelector('[data-github-owner]')?.value || DEFAULT_OWNER).trim() || DEFAULT_OWNER,
    repo: String(document.querySelector('[data-github-repo]')?.value || DEFAULT_REPO).trim() || DEFAULT_REPO,
    branch: String(document.querySelector('[data-github-branch]')?.value || DEFAULT_BRANCH).trim() || DEFAULT_BRANCH,
    token: String(document.querySelector('[data-github-token]')?.value || '').trim()
  };
  if (!config.token) throw new Error('Open “GitHub publishing connection” and enter the repository token first.');
  return config;
}

async function ccgEditFetchJsonFile(config, path) {
  const metadata = await ccgEditRequest(config, `/contents/${ccgEncodePath(path)}?ref=${encodeURIComponent(config.branch)}`);
  const payload=await resolveReceiptContent(endpoint=>ccgEditRequest(config,endpoint),metadata,path);
  return { data: JSON.parse(ccgDecode(payload.content)), sha: payload.sha };
}

async function ccgEditRequest(config, endpoint, options = {}) {
  const method = options.method || 'GET';
  const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}${endpoint}`, {
    method,
    headers: { Authorization: `Bearer ${config.token}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', ...(options.body ? { 'Content-Type': 'application/json' } : {}) },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  if (!response.ok) {
    const detail = await response.text();
    const error = new Error(`GitHub ${method} ${endpoint} returned ${response.status}: ${detail.slice(0, 180)}`);
    error.status = response.status;
    throw error;
  }
  return response.status === 204 ? null : response.json();
}

function ccgEditNotNeeded() { ['metadata', 'pages', 'library', 'sitemaps', 'validation'].forEach((step) => ccgEditStep(step, 'ok', 'Not needed')); }
function ccgGameValue(name) { return String(document.querySelector(`[data-game-field="${name}"]`)?.value || '').trim(); }
function ccgChecked(selector) { return Array.from(document.querySelectorAll(`${selector} input:checked`)).map((input) => input.value); }
function ccgLines(value) { return String(value || '').split(/\r?\n/).map((v) => v.trim()).filter(Boolean); }
function ccgList(value) { return String(value || '').split(/[\n,]/).map((v) => v.trim()).filter(Boolean); }
function ccgYoutubeId(value) { const raw = String(value || '').trim().replace(/[?&].*$/, ''); return /^[A-Za-z0-9_-]{11}$/.test(raw) ? raw : ''; }
function ccgSlugify(value) { return String(value || '').trim().toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
function ccgCompareGames(a, b) { return String(a?.sorttitle || a?.title || a?.slug || '').toLowerCase().localeCompare(String(b?.sorttitle || b?.title || b?.slug || '').toLowerCase(), 'en', { numeric: true, sensitivity: 'base' }); }
function ccgHttpUrl(value) { try { const url = new URL(value); return url.protocol === 'http:' || url.protocol === 'https:'; } catch (_error) { return false; } }
function ccgDecode(value) { const binary = atob(String(value || '').replace(/\s+/g, '')); return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0))); }
function ccgEncodePath(path) { return String(path || '').split('/').map(encodeURIComponent).join('/'); }
function ccgSleep(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function ccgFileBase64(file) { return new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => { const value = String(reader.result || ''); resolve(value.includes(',') ? value.split(',')[1] : value); }; reader.onerror = () => reject(new Error(`Could not read ${file.name}.`)); reader.readAsDataURL(file); }); }
function ccgEditButton(button, busy, label) { if (button) { button.disabled = busy; button.textContent = label; } }
function ccgEditResetPipeline() { document.querySelectorAll('[data-pipeline-step]').forEach((node) => { node.classList.remove('is-running', 'is-ok', 'is-error'); const status = node.querySelector('b'); if (status) status.textContent = 'Waiting'; }); }
function ccgEditStep(step, state, text) { const node = document.querySelector(`[data-pipeline-step="${step}"]`); if (!node) return; node.classList.remove('is-running', 'is-ok', 'is-error'); if (state === 'running') node.classList.add('is-running'); if (state === 'ok') node.classList.add('is-ok'); if (state === 'error') node.classList.add('is-error'); const status = node.querySelector('b'); if (status) status.textContent = text; }
function ccgEditValidation(errors) { const node = document.querySelector('[data-game-validation]'); if (!node) return; node.hidden = false; node.classList.toggle('is-ok', !errors.length); node.innerHTML = errors.length ? `<strong>Fix these items before publishing:</strong><ul>${errors.map((error) => `<li>${ccgEscape(error)}</li>`).join('')}</ul>` : '<strong>Validation passed.</strong>'; }
function ccgEscape(value) { return String(value || '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;'); }
function ccgEditLog(message, isError = false) { const node = document.querySelector('[data-publisher-log]'); if (!node) return; const current = node.textContent === 'No publishing job has been started in this session.' ? '' : node.textContent; const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }); node.textContent = `${current}${current ? '\n' : ''}[${time}] ${isError ? 'ERROR: ' : ''}${message}`; node.scrollTop = node.scrollHeight; }
