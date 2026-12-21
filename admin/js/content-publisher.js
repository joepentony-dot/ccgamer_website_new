import { RETIREMENT_SOURCES, planContentRetirement, verifyRetirementDeployment } from './content-publisher-retirement.mjs?v=20261220-retirement';
import { validateGamePublisherSource } from './content-publisher-source-preflight.mjs?v=publisher-20260924-completion-guard';
import { setSourceReceiptAccount, sourceReceipts, checkSourceReceipt, planSourceRollback, awardsDeploymentMatches, isProduction, fileBytes, resolveReceiptContent, GAME_PATH } from './content-publisher-source-receipts.mjs?v=publisher-20261220-feature-related-strict';
import { reviewIdentity, inspectPublisherReview, ensurePublisherReview } from './content-publisher-review.mjs?v=20261220-receipts';
import { openFeatureReceipts, checkFeatureReceipt } from './content-publisher-feature-receipts.mjs?v=publisher-20261220-feature-related-strict';
import { ensureRole, startAccessMonitor } from './guard.js';
import { installPublisherDrafts, installExistingGameDrafts, installExistingFeatureDrafts } from './content-publisher-drafts.mjs?v=20261220-feature-edit';
import { getExistingGameDraftBaseline, isGamePublisherBusy, configurePublisherRecovery, resumeVerifiedIntake } from './content-publisher-status-reconciler.js?v=publisher-20261220-feature-related-strict';
import { FEATURE_TYPES, featureKey, prepareFeatureWrite, parseYoutubeReference, publishedFeatureMatches, planFeatureRollback } from './content-publisher-feature-identity.mjs?v=publisher-20261220-feature-related-strict';
import { readPublishingHead, advancePublishingRef, sameGameRecord } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';
import { preflightExistingGame } from './content-publisher-existing-game-update.js?v=publisher-20261220-feature-related-strict';
import { validateGameArtwork, isSafePublisherThumbnailPath } from './content-publisher-asset-preflight.mjs';
import { verifyPublishedGameRevision, verifyPublishedBoxArtworkRevision, verifyPublishedThumbnailArtworkRevision, verifyPublishedCatalogueOnlyRevision } from './content-publisher-live-verification.mjs?v=publisher-20261220-feature-related-strict';

const SITE_ORIGIN = 'https://www.cheekycommodoregamer.co.uk';
const DEFAULT_GITHUB_OWNER = 'joepentony-dot';
const DEFAULT_GITHUB_REPO = 'ccgamer_website_new';
const DEFAULT_GITHUB_BRANCH = 'main';
const WORKFLOW_POLL_INTERVAL_MS = 6000;
// Independent publishing validation and Codex review can take longer than four minutes.
const WORKFLOW_POLL_TIMEOUT_MS = 60 * 60 * 1000;
const RETRO_SPECIAL_MAX_SLUG_LENGTH = 55;
const ALLOWED_THUMBNAIL_PREFIX = 'resources/images/thumbnails/all/';
const BOX3D_PREFIX = 'resources/images/games/boxes-3d/';
const NEW_GAME_THUMBNAIL_MAX_BYTES = 500 * 1024;
const NEW_GAME_BOX3D_MAX_BYTES = 500 * 1024;
const ZZAP_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

const STORAGE_KEYS = {
  owner: 'ccg_publisher_github_owner',
  repo: 'ccg_publisher_github_repo',
  branch: 'ccg_publisher_github_branch',
  token: 'ccg_publisher_github_token',
  legacyToken: 'ccg_retro_github_token'
};

const SOURCE_PATHS = {
  games: 'games/games.json',
  'retro-specials': 'data/retro-specials.json',
  'retro-events': 'data/retro-events.json',
  'amiga-demo-music': 'data/amiga-demo-music.json'
};

const LIVE_PATHS = {
  games: '/games/games.json',
  'retro-specials': '/data/retro-specials.json',
  'retro-events': '/data/retro-events.json',
  'amiga-demo-music': '/data/amiga-demo-music.json',
  metadata: '/data/video-metadata.json'
};

const FEATURE_LABELS = {
  'retro-specials': 'Retro Special',
  'retro-events': 'Retro Event',
  'amiga-demo-music': 'Amiga Demo / Music'
};

const preflightGeneration = { game: 0, feature: 0, zzap: 0 };
const state = {
  games: [],
  sections: {
    'retro-specials': [],
    'retro-events': [],
    'amiga-demo-music': []
  },
  videoMetadata: {},
  unverifiedIds: [],
  gameSlugTouched: false,
  gameIdTouched: false,
  featureSlugTouched: false,
  featureEditBaseline: null,
  publisherUserId: null,
  featureBusy: false,
  featureEditVersion: 0,
  currentTab: 'overview',
  lastPublish: null,
  gameDescriptionTouched: false
};

const el = {
  tabs: Array.from(document.querySelectorAll('[data-tab]')),
  panels: Array.from(document.querySelectorAll('[data-panel]')),
  refresh: document.querySelector('[data-action="refresh"]'),
  showUnverified: document.querySelector('[data-action="show-unverified"]'),
  unverifiedList: document.querySelector('[data-unverified-list]'),
  connectionBadge: document.querySelector('[data-connection-badge]'),
  healthSummary: document.querySelector('[data-health-summary]'),
  statGames: document.querySelector('[data-stat="games"]'),
  statRetroPublic: document.querySelector('[data-stat="retro-public"]'),
  statVideoIds: document.querySelector('[data-stat="video-ids"]'),
  statVerified: document.querySelector('[data-stat="verified"]'),
  gameForm: document.querySelector('[data-game-form]'),
  featureForm: document.querySelector('[data-feature-form]'),
  featureMode: document.querySelector('[data-feature-edit-mode]'),
  featureSelect: document.querySelector('[data-feature-edit-select]'),
  featureReload: document.querySelector('[data-feature-edit-reload]'),
  featureEditMessage: document.querySelector('[data-feature-edit-message]'),
  zzapForm: document.querySelector('[data-zzap-form]'),
  zzapValidation: document.querySelector('[data-zzap-validation]'),
  zzapPreview: document.querySelector('[data-zzap-preview]'),
  zzapVideoSlug: document.querySelector('[data-zzap-video-slug]'),
  gameGenres: document.querySelector('[data-game-genres]'),
  gameCollections: document.querySelector('[data-game-collections]'),
  gameCanonicalPreview: document.querySelector('[data-game-canonical-preview]'),
  gameThumbnailFile: document.querySelector('[data-game-thumbnail-file]'),
  gameBox3dFile: document.querySelector('[data-game-box3d-file]'),
  gameValidation: document.querySelector('[data-game-validation]'),
  featureValidation: document.querySelector('[data-feature-validation]'),
  resetGame: document.querySelector('[data-action="reset-game"]'),
  generateGameDescription: document.querySelector('[data-action="generate-game-description"]'),
  resetVideo: document.querySelector('[data-action="reset-video"]'),
  resetZzap: document.querySelector('[data-action="reset-zzap"]'),
  githubOwner: document.querySelector('[data-github-owner]'),
  githubRepo: document.querySelector('[data-github-repo]'),
  githubBranch: document.querySelector('[data-github-branch]'),
  githubToken: document.querySelector('[data-github-token]'),
  rememberToken: document.querySelector('[data-remember-token]'),
  testGithub: document.querySelector('[data-action="test-github"]'),
  clearToken: document.querySelector('[data-action="clear-token"]'),
  githubStatus: document.querySelector('[data-github-status]'),
  clearLog: document.querySelector('[data-action="clear-log"]'),
  log: document.querySelector('[data-publisher-log]'),
  pipeline: Array.from(document.querySelectorAll('[data-pipeline-step]'))
};

init();

async function init() {
  try {
    const access = await ensureRole(['editor', 'admin', 'superadmin']);
    if (!access) return;
    await startAccessMonitor();
    state.publisherUserId = access.session?.user?.id || null;
    setSourceReceiptAccount(state.publisherUserId);

    hydrateGithubConfig();
    configurePublisherRecovery(verifySavedGameJob);
    bindEvents();
    activateTab(tabFromHash());
    await refreshLiveData();
    resetGameForm();
    resetFeatureForm();
    resetZzapForm();
    installPublisherDrafts({
      userId: access.session?.user?.id,
      forms: { game: el.gameForm, feature: el.featureForm, zzap: el.zzapForm },
      canUseGameDraft: () => document.querySelector('[data-game-edit-mode]')?.value !== 'edit',
      gameMode: document.querySelector('[data-game-edit-mode]'),
      canUseFeatureDraft: () => el.featureMode?.value !== 'edit',
      featureMode: el.featureMode,
      onRestore(kind) {
        invalidatePreflight(kind);
        if (kind === 'game') {
          state.gameSlugTouched = true; state.gameIdTouched = true; state.gameDescriptionTouched = true;
          updateGameCanonicalPreview(); renderVideoPreview('game');
          document.querySelector('[data-game-field="description"]')?.dispatchEvent(new Event('input', { bubbles: true }));
        } else if (kind === 'feature') {
          state.featureSlugTouched = true; renderVideoPreview('feature');
        } else updateZzapPreview();
      }
    });
    // Returning to create mode must not leave the last edited record in the new-game form.
    document.querySelector('[data-game-edit-mode]')?.addEventListener('change', event => {
      if (event.currentTarget.value === 'create') resetGameForm();
    });
    installExistingGameDrafts({
      userId: access.session?.user?.id,
      form: el.gameForm,
      getBaseline: getExistingGameDraftBaseline,
      onRestore() {
        invalidatePreflight('game');
        state.gameSlugTouched = true; state.gameIdTouched = true; state.gameDescriptionTouched = true;
        updateGameCanonicalPreview(); renderVideoPreview('game');
        document.querySelector('[data-game-field="description"]')?.dispatchEvent(new Event('input', { bubbles: true }));
      }
    });
    installExistingFeatureDrafts({
      userId: access.session?.user?.id, form: el.featureForm,
      getBaseline: getFeatureEditBaseline,
      onRestore() { invalidatePreflight('feature'); state.featureEditVersion++; state.featureSlugTouched = true; renderVideoPreview('feature'); }
    });
    // Reset only after the creation-draft mode listener flushes its old snapshot.
    el.featureMode?.addEventListener('change', () => {
      if (el.featureMode.value === 'create') resetFeatureForm();
    });
    renderFeatureReceiptOptions();
    renderSourceReceiptOptions();
    renderDashboard();
    document.body.dataset.publisherReady = 'true';
  } catch (error) {
    document.body.dataset.publisherReady = 'true';
    writeLog(`Publisher failed to initialise: ${error.message}`, true);
    setHealthBadge('Initialisation error', 'warning');
  }
}

function bindEvents() {
  el.tabs.forEach((button) => {
    button.addEventListener('click', () => activateTab(button.dataset.tab || 'game'));
  });

  document.querySelectorAll('[data-open-publisher-tab]').forEach(button => button.addEventListener('click', () => activateTab(button.dataset.openPublisherTab)));
  document.querySelectorAll('[data-preflight]').forEach(button => button.addEventListener('click', () => void runPublishingPreflight(button.dataset.preflight)));
  for (const kind of ['game', 'feature', 'zzap']) {
    for (const event of ['input', 'change', 'reset']) el[kind + 'Form']?.addEventListener(event, () => invalidatePreflight(kind));
  }
  document.addEventListener('ccg:game-edit-selection', () => invalidatePreflight('game'));
  document.addEventListener('ccg:feature-edit-selection', () => invalidatePreflight('feature'));
  for (const node of [el.githubOwner, el.githubRepo, el.githubBranch, el.githubToken]) node?.addEventListener('input', () => { for (const kind of ['game','feature','zzap']) invalidatePreflight(kind); renderDashboard(); });
  document.querySelector('[data-action="rollback-feature-receipt"]')?.addEventListener('click', () => void rollbackSelectedFeature());
  document.querySelector('[data-action="check-source-receipt"]')?.addEventListener('click', () => void inspectSelectedSource(false));
  document.querySelector('[data-action="resume-source-intake"]')?.addEventListener('click', () => void inspectSelectedSource(true));
  document.querySelector('[data-action="rollback-source-receipt"]')?.addEventListener('click', () => void rollbackSelectedSource());
  document.querySelector('[data-action="forget-source-receipt"]')?.addEventListener('click', forgetSelectedSource);
  document.querySelector('[data-action="audit-retirement"]')?.addEventListener('click',() => void auditSelectedRetirement());
  document.querySelector('[data-action="verify-retirement"]')?.addEventListener('click',() => void verifySelectedRetirement());
  for(const node of document.querySelectorAll('[data-retirement-type],[data-retirement-slug],[data-retirement-pr],[data-github-token],[data-github-owner],[data-github-repo],[data-github-branch]')){
    node.addEventListener('input',clearRetirementAudit);node.addEventListener('change',clearRetirementAudit);
  }
  document.querySelector('[data-source-receipt-select]')?.addEventListener('change', renderSourceReceiptDetails);
  document.addEventListener('ccg:source-receipts-changed', () => renderSourceReceiptOptions());
  document.addEventListener('ccg:source-verify-after-build',event => void autoVerifyGameReceipt(event.detail));
  el.refresh?.addEventListener('click', refreshLiveData);
  el.showUnverified?.addEventListener('click', toggleUnverifiedList);
  el.resetGame?.addEventListener('click', resetGameForm);
  el.generateGameDescription?.addEventListener('click', () => {
    if ((state.gameDescriptionTouched || getExistingGameDraftBaseline()) && gameValue('description') && !window.confirm('Replace the current description with a new factual draft?')) return;
    state.gameDescriptionTouched = false;
    syncAutoGameDescription(true);
    document.querySelector('[data-game-field="description"]')?.dispatchEvent(new Event('input', { bubbles: true }));
  });
  el.resetVideo?.addEventListener('click', () => {
    if (state.featureBusy) return;
    if (el.featureMode) el.featureMode.value = 'create';
    setFeatureEditMode();
    resetFeatureForm();
  });
  el.featureMode?.addEventListener('change', setFeatureEditMode);
  el.featureSelect?.addEventListener('change', selectFeatureForEdit);
  el.featureReload?.addEventListener('click', () => void reloadFeatureFromGithub());
  for (const event of ['input', 'change', 'reset']) el.featureForm?.addEventListener(event, () => { state.featureEditVersion++; });
  el.resetZzap?.addEventListener('click', resetZzapForm);
  el.gameForm?.addEventListener('submit', publishGame);
  el.featureForm?.addEventListener('submit', publishFeature);
  el.zzapForm?.addEventListener('submit', publishZzapAwards);
  document.querySelector('[data-zzap-field="year"]')?.addEventListener('input', updateZzapPreview);
  document.querySelector('[data-zzap-field="records"]')?.addEventListener('input', updateZzapPreview);
  el.testGithub?.addEventListener('click', testGithubConnection);
  el.clearToken?.addEventListener('click', clearSavedToken);
  document.querySelector('[data-action="check-feature-receipt"]')?.addEventListener('click', () => void checkSelectedFeatureReceipt());
  document.querySelector('[data-action="forget-feature-receipt"]')?.addEventListener('click', forgetSelectedFeatureReceipt);
  document.querySelector('[data-feature-receipt-select]')?.addEventListener('change', () => { try { renderFeatureReceiptDetails(); } catch (error) { setFeatureReceiptMessage(error.message); } });
  el.clearLog?.addEventListener('click', () => {
    if (el.log) el.log.textContent = 'Publisher log cleared.';
  });

  document.querySelector('[data-game-field="title"]')?.addEventListener('input', onGameTitleInput);
  document.querySelector('[data-game-field="description"]')?.addEventListener('input', () => {
    state.gameDescriptionTouched = true;
  });
  ['system', 'year', 'publisher', 'developer'].forEach((name) => {
    const node = document.querySelector(`[data-game-field="${name}"]`);
    node?.addEventListener('input', syncAutoGameDescription);
    node?.addEventListener('change', syncAutoGameDescription);
  });
  el.gameGenres?.addEventListener('change', syncAutoGameDescription);
  document.querySelector('[data-game-field="slug"]')?.addEventListener('input', () => {
    state.gameSlugTouched = true;
    updateGameCanonicalPreview();
  });
  document.querySelector('[data-game-field="id"]')?.addEventListener('input', () => {
    state.gameIdTouched = true;
  });
  document.querySelector('[data-game-field="youtubeUrl"]')?.addEventListener('input', () => syncYoutubeFromUrl('game'));
  document.querySelector('[data-game-field="videoId"]')?.addEventListener('input', () => renderVideoPreview('game'));

  document.querySelector('[data-feature-field="title"]')?.addEventListener('input', onFeatureTitleInput);
  document.querySelector('[data-feature-field="slug"]')?.addEventListener('input', () => {
    state.featureSlugTouched = true;
  });
  document.querySelector('[data-feature-field="youtubeUrl"]')?.addEventListener('input', () => syncYoutubeFromUrl('feature'));
  document.querySelector('[data-feature-field="youtubeId"]')?.addEventListener('input', () => renderVideoPreview('feature'));

  [el.githubOwner, el.githubRepo, el.githubBranch].forEach((node) => {
    node?.addEventListener('change', () => { persistGithubConfig(); renderFeatureReceiptOptions(); renderSourceReceiptOptions(); configurePublisherRecovery(verifySavedGameJob); });
  });
  el.githubToken?.addEventListener('change', persistGithubToken);
  el.rememberToken?.addEventListener('change', persistGithubToken);

  window.addEventListener('hashchange', () => activateTab(tabFromHash(), false));
}

function tabFromHash() {
  const value = String(window.location.hash || '').replace(/^#/, '').toLowerCase();
  if (['overview','game','video','zzap','status'].includes(value)) return value;
  return 'overview';
}

function activateTab(tabName, updateHash = true) {
  const tab = ['overview','game', 'video', 'zzap', 'status'].includes(tabName) ? tabName : 'overview';
  state.currentTab = tab;
  if (tab === 'overview') renderDashboard();

  el.tabs.forEach((button) => {
    const active = button.dataset.tab === tab;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-selected', active ? 'true' : 'false');
  });

  el.panels.forEach((panel) => {
    const active = panel.dataset.panel === tab;
    panel.hidden = !active;
    panel.classList.toggle('is-active', active);
  });

  if (updateHash && window.location.hash !== `#${tab}`) {
    window.history.replaceState(null, '', `#${tab}`);
  }
}

function hydrateGithubConfig() {
  if (el.githubOwner) el.githubOwner.value = localStorage.getItem(STORAGE_KEYS.owner) || DEFAULT_GITHUB_OWNER;
  if (el.githubRepo) el.githubRepo.value = localStorage.getItem(STORAGE_KEYS.repo) || DEFAULT_GITHUB_REPO;
  if (el.githubBranch) el.githubBranch.value = localStorage.getItem(STORAGE_KEYS.branch) || DEFAULT_GITHUB_BRANCH;

  const sessionToken = sessionStorage.getItem(STORAGE_KEYS.token) || '';
  const rememberedToken = localStorage.getItem(STORAGE_KEYS.token) || '';
  const legacyToken = localStorage.getItem(STORAGE_KEYS.legacyToken) || '';
  const token = sessionToken || rememberedToken || legacyToken;

  if (el.githubToken) el.githubToken.value = token;
  if (el.rememberToken) el.rememberToken.checked = Boolean(rememberedToken || legacyToken);
  setHealthBadge(token ? 'Publisher ready' : 'GitHub token needed', token ? 'ok' : 'warning');
}

function persistGithubConfig() {
  if (el.githubOwner) localStorage.setItem(STORAGE_KEYS.owner, el.githubOwner.value.trim());
  if (el.githubRepo) localStorage.setItem(STORAGE_KEYS.repo, el.githubRepo.value.trim());
  if (el.githubBranch) localStorage.setItem(STORAGE_KEYS.branch, el.githubBranch.value.trim());
}

function persistGithubToken() {
  const token = String(el.githubToken?.value || '').trim();
  sessionStorage.setItem(STORAGE_KEYS.token, token);

  if (el.rememberToken?.checked && token) {
    localStorage.setItem(STORAGE_KEYS.token, token);
  } else {
    localStorage.removeItem(STORAGE_KEYS.token);
  }

  setHealthBadge(token ? 'Publisher ready' : 'GitHub token needed', token ? 'ok' : 'warning');
}

function clearSavedToken() {
  sessionStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.token);
  localStorage.removeItem(STORAGE_KEYS.legacyToken);
  if (el.githubToken) el.githubToken.value = '';
  if (el.rememberToken) el.rememberToken.checked = false;
  setGithubStatus('Saved GitHub publishing token cleared from this browser.', false);
  setHealthBadge('GitHub token needed', 'warning');
  for (const kind of ['game','feature','zzap']) invalidatePreflight(kind);
  renderDashboard();
}

function getGithubConfig() {
  const config = {
    owner: String(el.githubOwner?.value || '').trim(),
    repo: String(el.githubRepo?.value || '').trim(),
    branch: String(el.githubBranch?.value || '').trim(),
    token: String(el.githubToken?.value || '').trim()
  };

  if (!config.owner || !config.repo || !config.branch || !config.token) {
    throw new Error('Open “GitHub publishing connection” and enter the repository token before publishing.');
  }

  return config;
}

async function refreshLiveData() {
  setHealthBadge('Refreshing…', '');
  if (el.healthSummary) el.healthSummary.textContent = 'Refreshing current source and verified video metadata…';

  try {
    const [games, specials, events, demoMusic, metadata] = await Promise.all([
      fetchJson(LIVE_PATHS.games),
      fetchJson(LIVE_PATHS['retro-specials']),
      fetchJson(LIVE_PATHS['retro-events']),
      fetchJson(LIVE_PATHS['amiga-demo-music']),
      fetchJson(LIVE_PATHS.metadata)
    ]);

    state.games = Array.isArray(games) ? games : [];
    state.sections['retro-specials'] = Array.isArray(specials) ? specials : [];
    state.sections['retro-events'] = Array.isArray(events) ? events : [];
    state.sections['amiga-demo-music'] = Array.isArray(demoMusic) ? demoMusic : [];
    state.videoMetadata = metadata?.videos && typeof metadata.videos === 'object' ? metadata.videos : {};

    renderDynamicOptions();
    renderFeatureEditOptions();
    renderHealth();
    renderVideoPreview('game');
    renderVideoPreview('feature');
    setHealthBadge('Live data loaded', 'ok');
    document.querySelector('[data-dashboard-refresh]').textContent = 'Public data refreshed ' + new Date().toLocaleString();
  } catch (error) {
    setHealthBadge('Live data error', 'warning');
    document.querySelector('[data-dashboard-refresh]').textContent = 'Public data refresh failed; displayed counts may be stale.';
    if (el.healthSummary) el.healthSummary.textContent = `Could not refresh one or more data files: ${error.message}`;
    writeLog(`Live data refresh failed: ${error.message}`, true);
  }
}

async function fetchJson(url) {
  const separator = url.includes('?') ? '&' : '?';
  const response = await fetch(`${url}${separator}t=${Date.now()}`, { cache: 'no-store' });
  if (!response.ok) throw new Error(`${url} returned HTTP ${response.status}`);
  return response.json();
}

function renderHealth() {
  const retroEntries = Object.values(state.sections).flat();
  const publicRetro = retroEntries.filter((entry) => !entry?.membersOnly);
  const ids = new Set();

  state.games.forEach((game) => {
    const id = normalizeYoutubeId(game?.videoid || game?.videoId || '');
    if (id) ids.add(id);
  });
  retroEntries.forEach((entry) => {
    const id = normalizeYoutubeId(entry?.youtubeId || entry?.videoid || '');
    if (id) ids.add(id);
  });

  const verifiedIds = new Set(Object.keys(state.videoMetadata));
  state.unverifiedIds = [...ids].filter((id) => !verifiedIds.has(id)).sort();

  if (el.statGames) el.statGames.textContent = String(state.games.length);
  if (el.statRetroPublic) el.statRetroPublic.textContent = String(publicRetro.length);
  if (el.statVideoIds) el.statVideoIds.textContent = String(ids.size);
  if (el.statVerified) el.statVerified.textContent = String([...ids].filter((id) => verifiedIds.has(id)).length);

  if (el.healthSummary) {
    if (!state.unverifiedIds.length) {
      el.healthSummary.textContent = `All ${ids.size} current site video IDs have verified YouTube metadata.`;
    } else {
      el.healthSummary.textContent = `${ids.size - state.unverifiedIds.length} of ${ids.size} current site video IDs have verified metadata; ${state.unverifiedIds.length} are pending (including scheduled/private videos) and will be retried automatically.`;
    }
  }

  if (el.unverifiedList) {
    el.unverifiedList.textContent = state.unverifiedIds.length
      ? state.unverifiedIds.join(', ')
      : 'No unverified video IDs were found.';
  }
}

function toggleUnverifiedList() {
  if (!el.unverifiedList) return;
  el.unverifiedList.hidden = !el.unverifiedList.hidden;
}

function setHealthBadge(text, stateName) {
  if (!el.connectionBadge) return;
  el.connectionBadge.textContent = text;
  el.connectionBadge.classList.remove('is-ok', 'is-warning');
  if (stateName === 'ok') el.connectionBadge.classList.add('is-ok');
  if (stateName === 'warning') el.connectionBadge.classList.add('is-warning');
}

function renderDynamicOptions() {
  const genres = [...new Set(state.games.flatMap((game) => Array.isArray(game?.genres) ? game.genres : []).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));
  const collections = [...new Set(state.games.flatMap((game) => Array.isArray(game?.collections) ? game.collections : []).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b));

  renderChipOptions(el.gameGenres, 'genre', genres);
  renderChipOptions(el.gameCollections, 'collection', collections);
}

function renderChipOptions(container, type, values) {
  if (!container) return;
  const selected = new Set(
    Array.from(container.querySelectorAll('input:checked')).map((input) => input.value)
  );
  container.innerHTML = '';

  values.forEach((value) => {
    const label = document.createElement('label');
    label.className = 'publisher-chip';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.value = value;
    input.dataset.optionType = type;
    input.checked = selected.has(value);
    const span = document.createElement('span');
    span.textContent = value;
    label.append(input, span);
    container.appendChild(label);
  });
}

function onGameTitleInput() {
  const title = gameValue('title');
  if (!state.gameSlugTouched) setGameValue('slug', slugify(title));
  if (!state.gameIdTouched) setGameValue('id', idify(title));
  updateGameCanonicalPreview();
}

function onFeatureTitleInput() {
  if (state.featureSlugTouched || el.featureMode?.value === 'edit') return;
  setFeatureValue('slug', slugify(featureValue('title')));
}

function updateGameCanonicalPreview() {
  const slug = slugify(gameValue('slug'));
  if (el.gameCanonicalPreview) el.gameCanonicalPreview.textContent = slug ? `/games/${slug}/` : '/games/…/';
}

function syncYoutubeFromUrl(kind) {
  const url = kind === 'game' ? gameValue('youtubeUrl') : featureValue('youtubeUrl');
  const id = extractYoutubeId(url);
  if (kind === 'game') setGameValue('videoId', id);
  else setFeatureValue('youtubeId', id);
  renderVideoPreview(kind);
}

function renderVideoPreview(kind) {
  const id = normalizeYoutubeId(kind === 'game' ? gameValue('videoId') : featureValue('youtubeId'));
  const image = document.querySelector(`[data-video-thumb="${kind}"]`);
  const status = document.querySelector(`[data-video-status="${kind}"]`);
  const detail = document.querySelector(`[data-video-detail="${kind}"]`);

  if (!image || !status || !detail) return;
  if (!id) {
    image.hidden = true;
    image.removeAttribute('src');
    status.textContent = 'Paste a YouTube URL to begin.';
    detail.textContent = kind === 'game'
      ? 'The secure GitHub Action will fetch the official upload date, duration, title, thumbnail and chapters after publishing.'
      : 'If the YouTube description contains timestamps, the next SEO run can turn them into visible chapters and Clip Key Moments.';
    return;
  }

  image.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
  image.hidden = false;

  const metadata = state.videoMetadata[id];
  if (metadata) {
    const chapters = countTimestampLines(metadata.description || '');
    status.textContent = `Verified YouTube metadata already exists for ${id}.`;
    detail.textContent = [
      metadata.title || '',
      metadata.uploadDate ? `Uploaded ${formatDate(metadata.uploadDate)}` : '',
      metadata.duration ? `Duration ${formatIsoDuration(metadata.duration)}` : '',
      chapters ? `${chapters} timestamp chapter${chapters === 1 ? '' : 's'} detected` : 'No timestamp chapters detected in the current YouTube description'
    ].filter(Boolean).join(' · ');
  } else {
    status.textContent = `New/unverified YouTube ID: ${id}`;
    detail.textContent = 'This is expected for a newly added or scheduled/private video. Publishing will continue normally. GitHub Actions will retry YouTube Data API v3 automatically; VideoObject markup stays withheld until YouTube exposes verified metadata.';
  }
}

function resetGameForm() {
  invalidatePreflight('game');
  el.gameForm?.reset();
  state.gameSlugTouched = false;
  state.gameIdTouched = false;
  state.gameDescriptionTouched = false;
  setGameValue('ccg_rating', '6');
  if (el.gameThumbnailFile) el.gameThumbnailFile.value = '';
  if (el.gameBox3dFile) el.gameBox3dFile.value = '';
  el.gameGenres?.querySelectorAll('input').forEach((input) => { input.checked = false; });
  el.gameCollections?.querySelectorAll('input').forEach((input) => { input.checked = false; });
  clearValidation(el.gameValidation);
  updateGameCanonicalPreview();
  renderVideoPreview('game');
}

function getFeatureEditBaseline() {
  const baseline = state.featureEditBaseline;
  return el.featureMode?.value === 'edit' && baseline && featureKey(baseline) === el.featureSelect?.value ? baseline : null;
}

function notifyFeatureEditSelection() {
  document.dispatchEvent(new Event('ccg:feature-edit-selection'));
}

function setFeatureEditMessage(message) {
  if (el.featureEditMessage) el.featureEditMessage.textContent = message;
}

function renderFeatureEditOptions() {
  if (!el.featureSelect) return;
  const selected = el.featureSelect.value;
  el.featureSelect.replaceChildren(new Option('Select a feature…', ''));
  for (const type of FEATURE_TYPES) {
    const group = document.createElement('optgroup');
    group.label = FEATURE_LABELS[type];
    const records = (state.sections[type] || []).slice().sort((a, b) => String(a.title || a.slug).localeCompare(String(b.title || b.slug), 'en-GB'));
    for (const record of records) {
      const key = featureKey(record);
      if (key) group.append(new Option(record.title || record.slug, key));
    }
    el.featureSelect.append(group);
  }
  el.featureSelect.value = selected;
  if (!el.featureSelect.value && state.featureEditBaseline) {
    state.featureEditBaseline = null; notifyFeatureEditSelection();
    setFeatureEditMessage('The selected feature is no longer available. Select another record.');
  }
  updateFeatureEditControls();
}

function updateFeatureEditControls() {
  const editing = el.featureMode?.value === 'edit';
  document.querySelector('[data-feature-edit-picker]')?.toggleAttribute('hidden', !editing);
  if (el.featureMode) el.featureMode.disabled = state.featureBusy;
  if (el.featureSelect) el.featureSelect.disabled = state.featureBusy;
  if (el.featureReload) { el.featureReload.hidden = !editing; el.featureReload.disabled = state.featureBusy || !getFeatureEditBaseline(); }
  if (el.resetVideo) el.resetVideo.disabled = state.featureBusy;
  const section = document.querySelector('[data-feature-field="type"]');
  const slug = document.querySelector('[data-feature-field="slug"]');
  if (section) section.disabled = editing;
  if (slug) slug.readOnly = editing;
  const button = document.querySelector('[data-publish-feature]');
  if (button) {
    button.disabled = state.featureBusy || (editing && !getFeatureEditBaseline());
    button.textContent = state.featureBusy ? 'Working…' : editing ? 'Update Video / Feature' : 'Publish Video / Feature';
  }
}

function setFeatureEditMode() {
  if (state.featureBusy) return;
  state.featureEditBaseline = null;
  if (el.featureSelect) el.featureSelect.value = '';
  notifyFeatureEditSelection();
  updateFeatureEditControls();
  clearValidation(el.featureValidation);
  setFeatureEditMessage(el.featureMode?.value === 'edit' ? 'Select an existing feature. Its section and page address cannot be changed here.' : 'Add a new video or feature.');
}

function loadFeatureForEdit(record) {
  state.featureEditBaseline = structuredClone(record);
  state.featureSlugTouched = true;
  const fields = {
    type: record.type, title: record.title, slug: record.slug, youtubeId: record.youtubeId,
    youtubeUrl: record.youtubeId ? `https://www.youtube.com/watch?v=${record.youtubeId}` : '',
    summary: record.summary, description: record.description, seoTitle: record.seo?.title, seoDescription: record.seo?.description,
    relatedSlugs: record.relatedSlugs?.join(', '), relatedGameSlugs: record.relatedGameSlugs?.join(', ')
  };
  for (const [name, value] of Object.entries(fields)) setFeatureValue(name, value ?? '');
  const visibility = document.querySelector('[data-feature-field="membersOnly"]');
  if (visibility) visibility.checked = Boolean(record.membersOnly);
  clearValidation(el.featureValidation);
  renderVideoPreview('feature');
  updateFeatureEditControls();
  notifyFeatureEditSelection();
  setFeatureEditMessage(`Editing ${record.title || record.slug}. Existing editorial and catalogue fields are retained.`);
}

function selectFeatureForEdit() {
  if (state.featureBusy || el.featureMode?.value !== 'edit') return;
  const record = Object.values(state.sections).flat().find(item => featureKey(item) === el.featureSelect?.value);
  if (record) loadFeatureForEdit(record);
  else { state.featureEditBaseline = null; notifyFeatureEditSelection(); updateFeatureEditControls(); }
}

async function reloadFeatureFromGithub() {
  const original = getFeatureEditBaseline();
  if (state.featureBusy || !original || !window.confirm('Reload this feature from GitHub? Unsaved form values will be replaced.')) return;
  const version = state.featureEditVersion;
  state.featureBusy = true; updateFeatureEditControls();
  try {
    const config = getGithubConfig();
    const baseSha = await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch);
    const records = await fetchGithubJsonFile({ ...config, branch: baseSha }, SOURCE_PATHS[original.type]);
    if (!Array.isArray(records)) throw new Error('Invalid feature catalogue returned by GitHub.');
    const matches = records.filter(record => featureKey(record) === featureKey(original));
    if (matches.length !== 1) throw new Error('The selected feature is missing or ambiguous in GitHub.');
    if (getFeatureEditBaseline() !== original || state.featureEditVersion !== version) {
      setFeatureEditMessage('Reload ignored because the selection or form changed. Your newer edits were retained.'); return;
    }
    state.sections[original.type] = records;
    renderFeatureEditOptions();
    loadFeatureForEdit(matches[0]);
    setFeatureEditMessage(`Loaded authoritative feature revision ${baseSha.slice(0, 8)}. Review your changes before updating.`);
  } catch (error) { setFeatureEditMessage(`Could not reload: ${error.message}`); }
  finally { state.featureBusy = false; updateFeatureEditControls(); }
}

function resetFeatureForm() {
  invalidatePreflight('feature');
  el.featureForm?.reset();
  state.featureSlugTouched = false;
  setFeatureValue('type', 'retro-specials');
  clearValidation(el.featureValidation);
  renderVideoPreview('feature');
}

function resetZzapForm() {
  invalidatePreflight('zzap');
  el.zzapForm?.reset();
  clearValidation(el.zzapValidation);
  updateZzapPreview();
}

function zzapValue(name) {
  return String(document.querySelector(`[data-zzap-field="${name}"]`)?.value || '').trim();
}

function canonicalMonth(value) {
  const raw = String(value || '').trim().toLowerCase();
  return ZZAP_MONTHS.find((month) => month.toLowerCase() === raw) || '';
}

function normalizeZzapAward(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw.includes('gold')) return 'Gold Medal';
  if (raw.includes('silver')) return 'Silver Medal';
  if (raw.includes('sizzler')) return 'Sizzler';
  return '';
}

function normalizeZzapSystem(value) {
  const raw = String(value || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (raw === 'C64' || raw === 'COMMODORE64') return 'C64';
  if (raw === 'AMIGA' || raw === 'COMMODOREAMIGA') return 'AMIGA';
  return '';
}

function parseCsvLine(line) {
  const values = [];
  let current = '';
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    if (char === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      values.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }
  values.push(current.trim());
  return values;
}

function splitZzapRow(line) {
  if (line.includes('\t')) return line.split('\t').map((part) => part.trim());
  if (line.includes('|')) return line.split('|').map((part) => part.trim());
  if (line.includes(';')) return line.split(';').map((part) => part.trim());
  return parseCsvLine(line);
}

function normaliseZzapRecord(raw, year, rowNumber) {
  const source = Array.isArray(raw)
    ? { month: raw[0], title: raw[1], award: raw[2], score: raw[3], system: raw[4] }
    : {
        month: raw?.month,
        title: raw?.title || raw?.game,
        award: raw?.award,
        score: raw?.score,
        system: raw?.system || raw?.platform
      };

  const month = canonicalMonth(source.month);
  const title = String(source.title || '').trim();
  const award = normalizeZzapAward(source.award);
  const system = normalizeZzapSystem(source.system);
  const rawScore = source.score;
  const score = rawScore === null || rawScore === undefined || String(rawScore).trim() === ''
    ? null
    : Number(String(rawScore).replace('%', '').trim());

  const errors = [];
  if (!month) errors.push(`row ${rowNumber}: invalid month “${source.month || ''}”`);
  if (!title) errors.push(`row ${rowNumber}: title is missing`);
  if (!award) errors.push(`row ${rowNumber}: award must be Sizzler, Gold Medal or Silver Medal`);
  if (!system) errors.push(`row ${rowNumber}: system must be C64 or Amiga`);
  if (score !== null && (!Number.isInteger(score) || score < 0 || score > 100)) errors.push(`row ${rowNumber}: score must be 0–100 or blank`);

  return {
    record: { year, month, title, award, score, system },
    errors
  };
}

function parseZzapAwardsInput(text, year) {
  const input = String(text || '').trim();
  const errors = [];
  if (!Number.isInteger(year) || year < 1985 || year > 2100) return { records: [], errors: ['Enter a valid magazine year from 1985 onwards.'] };
  if (!input) return { records: [], errors: ['Paste the Zzap!64 award records for this year.'] };

  let rows;
  if (input.startsWith('[') || input.startsWith('{')) {
    try {
      const parsed = JSON.parse(input);
      rows = Array.isArray(parsed) ? parsed : (Array.isArray(parsed?.entries) ? parsed.entries : parsed?.awards);
      if (!Array.isArray(rows)) throw new Error('JSON must be an array or contain an entries/awards array.');
    } catch (error) {
      return { records: [], errors: [`JSON could not be parsed: ${error.message}`] };
    }
  } else {
    rows = input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line && !line.startsWith('#'))
      .map(splitZzapRow)
      .filter((fields, index) => !(index === 0 && String(fields[0] || '').toLowerCase() === 'month'));
  }

  const records = [];
  rows.forEach((row, index) => {
    const result = normaliseZzapRecord(row, year, index + 1);
    errors.push(...result.errors);
    if (!result.errors.length) records.push(result.record);
  });

  const seen = new Set();
  records.forEach((record) => {
    const key = [record.month.toLowerCase(), record.system, record.title.toLowerCase()].join('|');
    if (seen.has(key)) errors.push(`duplicate entry: ${record.month} · ${record.system} · ${record.title}`);
    seen.add(key);
  });

  records.sort((a, b) => ZZAP_MONTHS.indexOf(a.month) - ZZAP_MONTHS.indexOf(b.month)
    || a.title.localeCompare(b.title, 'en-GB', { numeric: true })
    || a.system.localeCompare(b.system));

  return { records, errors: [...new Set(errors)] };
}

function updateZzapPreview() {
  const year = Number(zzapValue('year'));
  const result = parseZzapAwardsInput(zzapValue('records'), year);
  const displayYear = Number.isInteger(year) && year >= 1985 ? year : 1990;
  if (el.zzapVideoSlug) el.zzapVideoSlug.textContent = `/retro-specials/zzap64-gold-medals-sizzlers-${displayYear}/`;
  if (!el.zzapPreview) return;

  if (!zzapValue('records')) {
    el.zzapPreview.innerHTML = '<strong>Paste the year\'s award list to preview it.</strong><p>No magazine page numbers are required here; those are verified automatically against the official Zzap Bible.</p>';
    return;
  }

  if (result.errors.length) {
    el.zzapPreview.innerHTML = `<strong>Preview needs attention.</strong><p>${escapeHtml(result.errors.slice(0, 3).join(' · '))}${result.errors.length > 3 ? ' …' : ''}</p>`;
    return;
  }

  const months = new Set(result.records.map((record) => record.month));
  const c64 = result.records.filter((record) => record.system === 'C64').length;
  const amiga = result.records.filter((record) => record.system === 'AMIGA').length;
  el.zzapPreview.innerHTML = `<strong>${result.records.length} award records ready for ${displayYear}.</strong><p>${months.size} months represented · C64 ${c64} · Amiga ${amiga}. Direct Zzap scan pages will be resolved after publish.</p>`;
}

async function publishZzapAwards(event) {
  event.preventDefault();
  if (document.body.dataset.publisherOperation || isGamePublisherBusy()) return renderValidation(el.zzapValidation, ['Another publication is being processed in this admin tab. Check Publishing Status before starting another.']);
  const year = Number(zzapValue('year'));
  const parsed = parseZzapAwardsInput(zzapValue('records'), year);
  renderValidation(el.zzapValidation, parsed.errors);
  if (parsed.errors.length) return;

  let config;
  try {
    config = getGithubConfig();
  } catch (error) {
    renderValidation(el.zzapValidation, [error.message]);
    return;
  }

  let receipts, prepared;
  try { receipts = sourceReceipts(config); receipts.assertAvailable('awards',String(year)); }
  catch (error) { return renderValidation(el.zzapValidation,[error.message]); }
  const sourcePath = `data/zzap64-awards/${year}.json`;
  const publishButton = document.querySelector('[data-publish-zzap]');
  document.body.dataset.publisherOperation = 'zzap';
  setButtonBusy(publishButton, true, 'Publishing…');
  resetPipeline();
  setPipelineStep('source', 'running', 'Checking');
  activateTab('status');
  writeLog(`Preparing Zzap!64 award year ${year}: ${parsed.records.length} records.`);

  try {
    const baseSha = await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch);
    if (await githubFileExists({ ...config, branch: baseSha }, sourcePath)) {
      throw new Error(`${sourcePath} already exists. This publisher refuses to overwrite an existing historical award year automatically.`);
    }

    const result = await commitFiles(config, [{
      path: sourcePath,
      text: `${JSON.stringify(parsed.records, null, 2)}\n`
    }], `Add Zzap64 ${year} award archive via CCG Content Publisher`, `zzap64-${year}`, { baseSha, identity: reviewIdentity('awards', String(year)), onPrepared: revision => { prepared = receipts.prepare({kind:'awards',slug:String(year),assets:[],...revision}); renderSourceReceiptOptions(prepared); } });
    prepared = receipts.update(prepared,result.mode === 'pr' ? 'review' : 'accepted',result.prNumber);
    renderSourceReceiptOptions(prepared);

    state.lastPublish = { type: 'zzap', year, records: parsed.records, result };
    setPipelineStep('source', 'ok', result.mode === 'direct' ? 'Committed' : 'PR opened');
    setPipelineStep('metadata', 'ok', 'Not applicable');
    setPipelineStep('library', 'ok', 'Not applicable');
    setPipelineStep('sitemaps', 'ok', 'Existing sitemap');

    writeLog(result.mode === 'direct'
      ? `Zzap ${year} source committed: ${result.commitSha}`
      : `Direct main update was unavailable. Pull request created: ${result.prUrl}`);

    if (result.mode === 'pr') {
      markPipelineWaitingForMerge();
      return;
    }

    setPipelineStep('pages', 'running', 'Refreshing archive');
    setPipelineStep('validation', 'running', 'Resolving scans');
    setPipelineStep('live', 'running', 'Deploy pending');
    if (isProduction(config) && await monitorZzapAwardsLive(year, parsed.records)) {
      const checked = await checkSourceReceipt({receipt:prepared,config,request:endpoint=>githubRequest(config,endpoint),verifyAwards:verifyAwardsLive});
      prepared = receipts.update(prepared,checked.status,checked.prNumber); renderSourceReceiptOptions(prepared);
      setPipelineStep('live',checked.status==='live'?'ok':'running',checked.status==='live'?'Verified live':'Check receipt');
    }
  } catch (error) {
    setPipelineStep('source', 'error', 'Failed');
    if (prepared) { renderSourceReceiptOptions(prepared); writeLog('Exact award receipt retained. Check Publishing Status before retrying.',true); }
    writeLog(`Zzap award publish failed: ${error.message}`, true);
  } finally {
    delete document.body.dataset.publisherOperation;
    setButtonBusy(publishButton, false, 'Publish Zzap Awards Year');
  }
}

async function verifyAwardsLive(year, expected) {
  const suffix = '?publisher_check=' + Date.now();
  const [sourceResponse,reviewResponse] = await Promise.all([
    fetch(SITE_ORIGIN + '/data/zzap64-awards/' + year + '.json' + suffix,{cache:'no-store'}),
    fetch(SITE_ORIGIN + '/data/zzap64-review-links.json' + suffix,{cache:'no-store'})
  ]);
  if (!reviewResponse.ok || (expected === null ? ![404,410].includes(sourceResponse.status) : !sourceResponse.ok)) return false;
  return awardsDeploymentMatches(year,expected,expected === null ? null : await sourceResponse.json(),await reviewResponse.json());
}
async function monitorZzapAwardsLive(year, expected) {
  for (let attempt = 0; attempt < 24; attempt++) {
    try {
      if (await verifyAwardsLive(year,expected)) {
        setPipelineStep('pages','ok','Archive updated'); setPipelineStep('validation','ok','Direct scans verified'); setPipelineStep('live','running','Checking current source');
        writeLog('Zzap '+year+' exact public archive and direct review keys match; checking current source.'); return true;
      }
    } catch { /* deployment may still be processing */ }
    await sleep(5000);
  }
  writeLog('Award source saved, but exact public archive is not yet confirmed. Check its saved receipt.');
  return false;
}

async function publishGame(event) {
  event.preventDefault();
  if (document.body.dataset.publisherOperation || isGamePublisherBusy()) return renderValidation(el.gameValidation, ['Another publication is being processed in this admin tab. Check Publishing Status before starting another.']);
  const entry = buildGameEntry();
  const errors = validateGameEntry(entry);
  renderValidation(el.gameValidation, errors);
  if (errors.length) return;

  let config;
  try {
    config = getGithubConfig();
  } catch (error) {
    renderValidation(el.gameValidation, [error.message]);
    return;
  }

  let receipts, prepared;
  try { receipts = sourceReceipts(config); receipts.assertAvailable('game-intake',entry.slug); }
  catch(error) { return renderValidation(el.gameValidation,[error.message]); }
  const thumbnailFile = el.gameThumbnailFile?.files?.[0] || null;
  const box3dFile = el.gameBox3dFile?.files?.[0] || null;
  const publishButton = document.querySelector('[data-publish-game]');
  document.body.dataset.publisherOperation = 'game';
  setButtonBusy(publishButton, true, 'Publishing…');
  resetPipeline();
  setPipelineStep('source', 'running', 'Committing');
  activateTab('status');
  writeLog(`Preparing new game: ${entry.title} (${entry.slug})`);

  try {
    if (config.branch !== 'main') throw new Error('Select main in the publishing connection for a new game.');
    const sourceBase = await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch);
    const files = await prepareNewGameFiles(config, sourceBase, entry, thumbnailFile, box3dFile);
    const result = await commitFiles(config, files, `Add ${entry.title} via CCG Content Publisher`, entry.slug, { sourceBase,
      onPrepared: revision => { prepared = receipts.prepare({kind:'game-intake',slug:entry.slug,videoId:entry.videoid,assets:files.filter(file=>file.path!==SOURCE_PATHS.games).map(file=>file.path),...revision}); renderSourceReceiptOptions(prepared); }
    });
    prepared = receipts.update(prepared,'intake'); renderSourceReceiptOptions(prepared);
    state.lastPublish = { type: 'game', entry, result };
    setPipelineStep('source', 'ok', 'Source saved');
    writeLog(`Game source saved for build: ${result.commitSha}`);
    if (sameConnection(config)) document.dispatchEvent(new CustomEvent('ccg:game-intake-saved', {
      detail: { title: entry.title, slug: entry.slug, videoId: entry.videoid, sourceSha: result.commitSha }
    }));
  } catch (error) {
    setPipelineStep('source', 'error', 'Failed');
    if (prepared) { renderSourceReceiptOptions(prepared); writeLog('Exact game intake receipt retained. Check Publishing Status before retrying.',true); }
    writeLog(`Game publish failed: ${error.message}`, true);
  } finally {
    delete document.body.dataset.publisherOperation;
    setButtonBusy(publishButton, false, 'Publish Game');
  }
}

async function prepareNewGameFiles(config, sourceBase, entry, thumbnailFile, box3dFile) {
    if (entry.thumbnail !== ALLOWED_THUMBNAIL_PREFIX + entry.slug + '.webp') throw new Error('New game intake requires its canonical slug-based WebP thumbnail path.');
    const latestGames = await fetchGithubJsonFile({ ...config, branch: sourceBase }, SOURCE_PATHS.games);
    if (!Array.isArray(latestGames)) throw new Error('GitHub games/games.json is not an array.');

    const liveDuplicate = latestGames.find((game) =>
      String(game?.slug || '').toLowerCase() === entry.slug.toLowerCase() ||
      String(game?.id || '').toLowerCase() === entry.id.toLowerCase()
    );
    if (liveDuplicate) throw new Error(`The slug or ID already exists in the current GitHub games.json (${liveDuplicate.title || liveDuplicate.slug}).`);

    const thumbnailCollision = latestGames.find((game) => String(game?.thumbnail || '') === entry.thumbnail);
    if (thumbnailCollision) throw new Error(`Thumbnail path is already used by ${thumbnailCollision.title || thumbnailCollision.slug}. Choose a unique thumbnail path.`);

    const mergedGames = [...latestGames, entry].sort(compareGameEntries);
    const files = [
      {
        path: SOURCE_PATHS.games,
        text: `${JSON.stringify(mergedGames, null, 2)}\n`
      }
    ];

    if (thumbnailFile) {
      await validateSelectedArtwork(thumbnailFile, entry.thumbnail, NEW_GAME_THUMBNAIL_MAX_BYTES, 'Thumbnail');
      files.push({
        path: entry.thumbnail,
        base64: await fileToBase64(thumbnailFile)
      });
    } else {
      await validateRepositoryArtwork({ ...config, branch: sourceBase }, entry.thumbnail, NEW_GAME_THUMBNAIL_MAX_BYTES, 'Thumbnail', true);
    }

    const boxPath = box3dPathForSlug(entry.slug);
    if (box3dFile) {
      await validateSelectedArtwork(box3dFile, boxPath, NEW_GAME_BOX3D_MAX_BYTES, '3D box');
      files.push({ path: boxPath, base64: await fileToBase64(box3dFile) });
    } else {
      // Optional: existing slug-based box artwork is discovered by the public page.
      await validateRepositoryArtwork({ ...config, branch: sourceBase }, boxPath, NEW_GAME_BOX3D_MAX_BYTES, '3D box', false);
    }
    return files;
}

function box3dPathForSlug(slug) {
  return `${BOX3D_PREFIX}${slugify(slug)}.webp`;
}

async function publishFeature(event) {
  event.preventDefault();
  if (document.body.dataset.publisherOperation || isGamePublisherBusy()) return renderValidation(el.featureValidation, ['Another publication is being processed in this admin tab. Check Publishing Status before starting another.']);
  if (state.featureBusy) return;
  const editing = el.featureMode?.value === 'edit';
  const baseline = getFeatureEditBaseline();
  if (editing && !baseline) return renderValidation(el.featureValidation, ['Choose an existing feature before updating.']);
  let entry = buildFeatureEntry();
  const errors = validateFeatureEntry(entry, baseline);
  renderValidation(el.featureValidation, errors);
  if (errors.length) return;
  if (baseline && (entry.youtubeId !== baseline.youtubeId || entry.membersOnly !== baseline.membersOnly) &&
      !window.confirm('This edit changes the YouTube video or members-only flag. Confirm the new video and intended visibility before continuing.')) return;

  let config;
  try { config = getGithubConfig(); }
  catch (error) { renderValidation(el.featureValidation, [error.message]); return; }

  let receipts;
  try {
    receipts = openFeatureReceipts({ storage: window.localStorage, userId: state.publisherUserId, config });
    const prior = receipts.get(entry.type, entry.slug);
    if (prior && prior.status !== 'live') throw new Error('An earlier publication for this feature is unresolved. Check its receipt in Publishing Status before submitting again.');
  } catch (error) { renderValidation(el.featureValidation, [error.message]); return; }
  let prepared = null;
  state.featureBusy = true; document.body.dataset.publisherOperation = 'feature'; updateFeatureEditControls();
  resetPipeline();
  setPipelineStep('source', 'running', 'Checking');
  activateTab('status');
  writeLog(`Preparing ${editing ? 'feature update' : 'new feature'}: ${entry.title} (${entry.slug})`);

  try {
    const sourcePath = SOURCE_PATHS[entry.type];
    const baseSha = await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch);
    const snapshot = { ...config, branch: baseSha };
    const datasets = Object.fromEntries(await Promise.all(Object.keys(FEATURE_LABELS).map(async type => [type, await fetchGithubJsonFile(snapshot, SOURCE_PATHS[type])])));
    const planned = prepareFeatureWrite(entry, datasets, baseline);
    if (!planned.changed) {
      setPipelineStep('source', 'ok', 'No changes');
      writeLog('The saved feature already matches this edit. No Git commit or publishing workflow was created.');
      return;
    }
    entry = planned.entry;
    const files = [{ path: sourcePath, text: `${JSON.stringify(planned.nextEntries, null, 2)}\n` }];
    const result = await commitFiles(config, files, `${editing ? 'Update' : 'Add'} ${entry.title} via CCG Content Publisher`, entry.slug, {
      baseSha, identity: reviewIdentity('feature', entry.slug, entry.type),
      onPrepared: revision => { prepared = receipts.prepare({ entry, ...revision }); renderFeatureReceiptOptions(prepared.identity); }
    });
    state.lastPublish = { type: 'feature', entry, result };
    prepared = receipts.update(prepared, result.mode === 'pr' ? 'review' : 'accepted', result.prNumber);
    renderFeatureReceiptOptions(prepared.identity);
    setPipelineStep('source', 'ok', result.mode === 'direct' ? 'Committed' : 'PR opened');
    writeLog(result.mode === 'direct'
      ? `Feature source committed: ${result.commitSha}`
      : `Feature pull request created: ${result.prUrl}`);

    if (result.mode === 'pr') { markPipelineWaitingForMerge(); return; }
    if (config.branch !== 'main' || config.owner.toLowerCase() !== DEFAULT_GITHUB_OWNER.toLowerCase() || config.repo.toLowerCase() !== DEFAULT_GITHUB_REPO.toLowerCase()) { writeLog('Source saved outside the production repository/main; production verification was not attempted.'); return; }
    const live = await monitorPublish(config, {
      type: 'feature', entry, receipt:prepared,
      sourceSha: result.commitSha,
      liveUrl: `${SITE_ORIGIN}/${entry.type}/${entry.slug}/`,
      videoId: entry.youtubeId
    });
    if (live && sameConnection(config)) prepared = receipts.update(prepared, 'live');
    renderFeatureReceiptOptions(prepared.identity);
  } catch (error) {
    setPipelineStep('source', 'error', prepared ? 'Check receipt' : 'Failed');
    if (prepared) {
      writeLog('A prepared commit receipt was saved. Check Publishing Status before another attempt; the ref or PR may already exist.', true);
      renderFeatureReceiptOptions(prepared.identity);
    }
    renderValidation(el.featureValidation, [error.message]);
    writeLog(`Feature publish failed: ${error.message}`, true);
  } finally { delete document.body.dataset.publisherOperation; state.featureBusy = false; updateFeatureEditControls(); }
}

function featureReceiptConnection() {
  return { owner: el.githubOwner?.value.trim(), repo: el.githubRepo?.value.trim(), branch: el.githubBranch?.value.trim() };
}
function featureReceiptStore(config = featureReceiptConnection()) {
  return openFeatureReceipts({ storage: window.localStorage, userId: state.publisherUserId, config });
}
function setFeatureReceiptMessage(message) {
  const status = document.querySelector('[data-feature-receipt-status]');
  if (status) status.textContent = message;
}
function renderFeatureReceiptOptions(preferred) {
  const select = document.querySelector('[data-feature-receipt-select]');
  if (!select) return;
  try {
    const selected = preferred || select.value;
    const rows = featureReceiptStore().list();
    select.replaceChildren(new Option('Select saved feature publication…', ''));
    for (const row of rows) select.add(new Option(`${row.type} / ${row.slug} · ${row.rollbackOf ? 'rollback · ' : ''}${row.status}`, row.identity));
    select.value = rows.some(row => row.identity === selected) ? selected : rows[0]?.identity || '';
    renderFeatureReceiptDetails();
  } catch (error) { setFeatureReceiptMessage(`Local publication recovery unavailable: ${error.message}`); }
}
function selectedFeatureReceipt(store = featureReceiptStore()) {
  const identity = document.querySelector('[data-feature-receipt-select]')?.value;
  return store.list().find(row => row.identity === identity) || null;
}
function renderFeatureReceiptDetails() {
  renderDashboard();
  const rollback = document.querySelector('[data-action="rollback-feature-receipt"]');
  const rollbackLink = document.querySelector('[data-feature-rollback-link]');
  if (rollbackLink) rollbackLink.hidden = true;
  const check = document.querySelector('[data-action="check-feature-receipt"]');
  const forget = document.querySelector('[data-action="forget-feature-receipt"]');
  const link = document.querySelector('[data-feature-receipt-link]');
  const row = selectedFeatureReceipt();
  if (rollback) rollback.disabled = !row;
  if (check) check.disabled = !row;
  if (forget) forget.disabled = !row;
  if (link) {
    link.hidden = !row;
    if (row) {
      const config = featureReceiptConnection();
      link.href = `https://github.com/${config.owner}/${config.repo}/${row.prNumber ? 'pull/' + row.prNumber : 'commit/' + row.sourceSha}`;
      link.textContent = row.prNumber ? 'Open saved review' : 'Open prepared commit';
    }
  }
  setFeatureReceiptMessage(row ? `Saved revision ${row.sourceSha.slice(0, 8)} · ${row.status}${row.rollbackOf ? ' · rollback of ' + row.rollbackOf.slice(0, 8) : ''}. Check the current GitHub source and live page without submitting again.` : 'No feature publication receipt is saved for this account and repository.');
}
async function checkSelectedFeatureReceipt() {
  if (document.body.dataset.publisherOperation || isGamePublisherBusy() || state.featureBusy) return setFeatureReceiptMessage('Another publishing operation is active. Wait before checking this receipt.');
  let store, row, config;
  try { config = getGithubConfig(); store = featureReceiptStore(config); row = selectedFeatureReceipt(store); }
  catch (error) { setFeatureReceiptMessage(error.message); return; }
  if (!row) return;
  document.body.dataset.publisherOperation = 'feature';
  setFeatureReceiptMessage('Checking immutable source, current branch and public page…');
  try {
    const result = await checkFeatureReceipt({
      receipt: row, config, request: endpoint => githubRequest(config, endpoint),
      fetchRecords: (type, sha) => fetchGithubJsonFile({ ...config, branch: sha }, SOURCE_PATHS[type]),
      verifyLive: verifyFeatureLiveOnce
    });
    store.update(row, result.status, result.prNumber);
    const current = featureReceiptConnection();
    if (current.owner.toLowerCase() === config.owner.toLowerCase() && current.repo.toLowerCase() === config.repo.toLowerCase() && current.branch === config.branch) {
      renderFeatureReceiptOptions(row.identity); setFeatureReceiptMessage(result.message);
    }
  } catch (error) { setFeatureReceiptMessage(`Not confirmed: ${error.message}. The saved receipt was retained.`); }
  finally { delete document.body.dataset.publisherOperation; }
}
async function rollbackSelectedFeature() {
  if (document.body.dataset.publisherOperation || isGamePublisherBusy() || state.featureBusy) return setFeatureReceiptMessage('Another publishing operation is active.');
  let config, row, store, prepared;
  try {
    config = getGithubConfig();
    store = featureReceiptStore(config);
    row = selectedFeatureReceipt(store);
    if (!row) throw new Error('Select a saved feature receipt.');
    if (config.branch !== 'main' || config.owner.toLowerCase() !== DEFAULT_GITHUB_OWNER || config.repo.toLowerCase() !== DEFAULT_GITHUB_REPO) throw new Error('Rollback is restricted to the production repository main.');
  } catch (error) { return setFeatureReceiptMessage(error.message); }
  document.body.dataset.publisherOperation = 'rollback';
  const button = document.querySelector('[data-action="rollback-feature-receipt"]');
  button.disabled = true;
  try {
    setFeatureReceiptMessage('Checking prior, prepared and current immutable revisions…');
    const commit = await githubRequest(config, '/git/commits/' + row.sourceSha);
    if (commit?.sha !== row.sourceSha || commit.tree?.sha !== row.treeSha || commit.parents?.length !== 1 || commit.parents[0].sha !== row.baseSha) throw new Error('The saved commit identity could not be verified.');
    const baseSha = await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch);
    const fetchRecords = (type, sha) => fetchGithubJsonFile({ ...config, branch: sha }, SOURCE_PATHS[type]);
    const [previousRecords, preparedRecords, datasets] = await Promise.all([
      fetchRecords(row.type, row.baseSha), fetchRecords(row.type, row.sourceSha),
      Promise.all(FEATURE_TYPES.map(async type => [type, await fetchRecords(type, baseSha)])).then(Object.fromEntries)
    ]);
    const plan = planFeatureRollback({ receipt: row, previousRecords, preparedRecords, datasets });
    if (selectedFeatureReceipt()?.sourceSha !== row.sourceSha || !sameConnection(config)) throw new Error('The selected receipt or connection changed. Reopen it before continuing.');
    if (!window.confirm('Open a reviewed rollback for "' + plan.submitted.title + '" to restore "' + plan.previous.title + '" (previous video ' + plan.previous.youtubeId + ')? Only this record is restored. Newer or unrelated changes are never reverted. Nothing will merge automatically.')) {
      setFeatureReceiptMessage('Rollback cancelled. No changes were made.'); return;
    }
    const result = await commitFiles(config, [{ path: SOURCE_PATHS[row.type], text: JSON.stringify(plan.nextEntries, null, 2) + '\n' }],
      'Rollback feature edit: ' + row.slug, row.slug, { baseSha, identity: row.identity, reviewOnly: true, onPrepared: revision => {
        prepared = store.prepareRollback(row, { entry: plan.previous, ...revision });
      } });
    if (result.mode !== 'pr') throw new Error('A reviewed rollback was not confirmed.');
    prepared = store.update(prepared, 'review', result.prNumber);
    if (sameConnection(config)) {
      renderFeatureReceiptOptions(prepared.identity);
      const link = document.querySelector('[data-feature-rollback-link]');
      link.href = result.prUrl; link.hidden = false;
      setFeatureReceiptMessage('Rollback review opened. Main and the live website have not been changed by this action. Independent review and deployment verification are required.');
    }
    writeLog('Feature rollback review: ' + result.prUrl);
  } catch (error) {
    if (prepared && sameConnection(config)) renderFeatureReceiptOptions(prepared.identity);
    setFeatureReceiptMessage('Rollback not confirmed: ' + error.message + (prepared ? ' The exact rollback receipt was retained.' : '') + ' Inspect GitHub before retrying.');
  }
  finally { delete document.body.dataset.publisherOperation; button.disabled = false; }
}

function forgetSelectedFeatureReceipt() {
  if (document.body.dataset.publisherOperation) return;
  try {
    const store = featureReceiptStore(), row = selectedFeatureReceipt(store);
    if (!row || !window.confirm('Forget only this browser receipt? This does not cancel a GitHub pull request, undo a source commit or roll back the website. Inspect any unresolved publication first.')) return;
    store.forget(row); renderFeatureReceiptOptions();
  } catch (error) { setFeatureReceiptMessage(error.message); }
}

function buildAutoGameDescription() {
  const title = gameValue('title');
  const system = gameValue('system').toUpperCase();
  const year = Number(gameValue('year'));
  const publishers = parseCommaList(gameValue('publisher'));
  const developer = gameValue('developer');
  const genres = selectedChipValues(el.gameGenres);

  if (!title || !['C64', 'AMIGA'].includes(system) || !Number.isInteger(year) || !publishers.length) return '';

  const platform = system === 'C64' ? 'Commodore 64' : 'Amiga';
  const genreText = genres.length
    ? `${genres.slice(0, 3).join(', ').replace(/, ([^,]*)$/, ' and $1').toLowerCase()} `
    : '';
  const publisherText = publishers.join(', ');
  const developerText = developer && !publishers.some((publisher) => publisher.toLowerCase() === developer.toLowerCase())
    ? ` and developed by ${developer}`
    : '';

  return `${title} is a ${year} ${platform} ${genreText}game published by ${publisherText}${developerText}. This archive entry brings together verified credits, video coverage, magazine review links and preservation resources where available.`;
}

function syncAutoGameDescription(force = false) {
  if (force !== true && (state.gameDescriptionTouched || getExistingGameDraftBaseline())) return;
  const description = buildAutoGameDescription();
  if (description) setGameValue('description', description);
}

function buildGameEntry() {
  const title = gameValue('title');
  const slug = slugify(gameValue('slug') || title);
  const id = idify(gameValue('id') || title);
  const thumbnail = normalizeThumbnailPath(gameValue('thumbnail'), slug);
  const developer = gameValue('developer');

  const entry = {
    system: gameValue('system').toUpperCase(),
    id,
    slug,
    title,
    sorttitle: title,
    year: Number(gameValue('year')),
    genres: selectedChipValues(el.gameGenres),
    collections: selectedChipValues(el.gameCollections),
    videoid: normalizeYoutubeId(gameValue('videoId')),
    thumbnail,
    pdf: gameValue('pdf'),
    disk: parseLines(gameValue('disk')),
    download_status: gameValue('downloadStatus'),
    lemon: gameValue('lemonUrl') ? [gameValue('lemonUrl')] : [],
    zzap: gameValue('zzapUrl') ? [gameValue('zzapUrl')] : [],
    description: gameValue('description') || buildAutoGameDescription(),
    ccg_rating: Number(gameValue('ccg_rating')),
    ccg_rating_reason: gameValue('ccg_rating_reason'),
    credits: {
      publisher: parseCommaList(gameValue('publisher')),
      producer: gameValue('producer'),
      coder: parseCommaList(gameValue('coder')),
      graphics: parseCommaList(gameValue('graphics')),
      musician: parseCommaList(gameValue('musician')),
      re_releaser: parseCommaList(gameValue('reReleaser')),
      developer
    },
    developer,
    _ccg_enforced: false,
    _ccg_migrated: false
  };
  return entry;
}

function validateGameEntry(entry) {
  const errors = [];
  if (!entry.title) errors.push('Title is required.');
  if (!['C64', 'AMIGA'].includes(entry.system)) errors.push('System must be C64 or AMIGA.');
  if (!Number.isInteger(entry.year) || entry.year < 1970 || entry.year > 2100) errors.push('Year must be between 1970 and 2100.');
  if (!entry.slug || entry.slug !== gameValue('slug')) errors.push('Slug must be lowercase kebab-case with no extra characters.');
  if (!entry.id || entry.id !== gameValue('id')) errors.push('ID must be lowercase snake_case.');
  if (!entry.description || entry.description.length < 70) errors.push('Description should be at least 70 characters for useful page/search copy.');
  if (!entry.videoid || !isYoutubeId(entry.videoid)) errors.push('A valid 11-character YouTube video ID is required.');
  if (gameValue('youtubeUrl') && parseYoutubeReference(gameValue('youtubeUrl')) !== entry.videoid) errors.push('The YouTube URL and ID must match a supported YouTube address.');
  if (!entry.thumbnail || !isSafeThumbnailPath(entry.thumbnail)) errors.push(`Thumbnail must be an image inside ${ALLOWED_THUMBNAIL_PREFIX}`);
  if (entry.thumbnail && !/\.webp$/i.test(entry.thumbnail)) {
    errors.push('New game thumbnails must use WebP so the published page stays inside the Lighthouse image-delivery budget.');
  }
  const selectedThumbnail = el.gameThumbnailFile?.files?.[0] || null;
  if (selectedThumbnail && selectedThumbnail.type !== 'image/webp') {
    errors.push('Thumbnail optimisation must finish as WebP before publishing.');
  }
  if (selectedThumbnail && selectedThumbnail.size > NEW_GAME_THUMBNAIL_MAX_BYTES) {
    errors.push(`Optimised thumbnail is ${Math.ceil(selectedThumbnail.size / 1024)} KB; the new-game Lighthouse hard limit is 500 KB.`);
  }
  const selectedBox3d = el.gameBox3dFile?.files?.[0] || null;
  if (selectedBox3d && selectedBox3d.size > NEW_GAME_BOX3D_MAX_BYTES) {
    errors.push(`Optimised 3D box is ${Math.ceil(selectedBox3d.size / 1024)} KB; the new-game Lighthouse hard limit is 500 KB.`);
  }
  if (!el.gameThumbnailFile?.files?.[0] && !gameValue('thumbnail')) {
    errors.push('Select a thumbnail image, or enter an existing repository thumbnail path.');
  }
  if (!Array.isArray(entry.genres) || !entry.genres.length) errors.push('Choose at least one genre.');
  if (!entry.credits.publisher.length) errors.push('Publisher is required.');
  if (!Number.isInteger(entry.ccg_rating) || entry.ccg_rating < 1 || entry.ccg_rating > 10) errors.push('CCG rating must be an integer from 1 to 10.');
  if (entry.pdf && !isHttpUrl(entry.pdf)) errors.push('PDF/manual URL is not valid.');
  entry.disk.forEach((url) => { if (!isHttpUrl(url)) errors.push(`Invalid disk/download URL: ${url}`); });
  if (entry.disk.length && !['authorised', 'public-domain', 'freeware'].includes(entry.download_status)) {
    errors.push('Select an authorised download permission before publishing download URLs.');
  }
  if (entry.download_status && !['authorised', 'public-domain', 'freeware'].includes(entry.download_status)) {
    errors.push('Download permission is invalid.');
  }
  entry.lemon.forEach((url) => { if (!isHttpUrl(url)) errors.push(`Invalid Lemon64 URL: ${url}`); });
  entry.zzap.forEach((url) => { if (!isValidZzapReviewUrl(url)) errors.push(`Zzap!64 review URL must be a direct zzap64.co.uk displaypage link: ${url}`); });

  if (state.games.some((game) => String(game?.slug || '').toLowerCase() === entry.slug.toLowerCase())) errors.push('Slug already exists in the loaded games library.');
  if (state.games.some((game) => String(game?.id || '').toLowerCase() === entry.id.toLowerCase())) errors.push('ID already exists in the loaded games library.');
  return errors;
}

function buildFeatureEntry() {
  const type = featureValue('type') || 'retro-specials';
  const title = featureValue('title');
  const slug = slugify(featureValue('slug') || title);
  const youtubeId = normalizeYoutubeId(featureValue('youtubeId'));
  const summary = featureValue('summary');
  const description = featureValue('description');
  const seoTitle = featureValue('seoTitle') || buildFeatureSeoTitle(title, type);
  const seoDescription = featureValue('seoDescription') || buildFeatureSeoDescription(summary, description);

  const entry = {
    id: slug,
    slug,
    type,
    title,
    youtubeId,
    thumbnail: youtubeId ? `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg` : '',
    membersOnly: Boolean(document.querySelector('[data-feature-field="membersOnly"]')?.checked),
    order: 0,
    summary,
    description,
    collection: type,
    seo: {
      title: seoTitle,
      description: seoDescription
    },
    created_at: new Date().toISOString()
  };

  const relatedSlugs = parseCommaList(featureValue('relatedSlugs'));
  if (relatedSlugs.length) entry.relatedSlugs = relatedSlugs;

  const relatedGameSlugs = parseCommaList(featureValue('relatedGameSlugs'));
  if (relatedGameSlugs.length) entry.relatedGameSlugs = relatedGameSlugs;

  return entry;
}

function validateFeatureEntry(entry, baseline = null) {
  const errors = [];
  if (!Object.hasOwn(FEATURE_LABELS, entry.type)) errors.push('Choose a supported video section.');
  if (!entry.title) errors.push('Title is required.');
  if (baseline && featureKey(entry) !== featureKey(baseline)) errors.push('Existing feature section and slug are fixed.');
  if (!entry.slug || entry.slug !== featureValue('slug')) errors.push('Slug must be lowercase kebab-case.');
  if (entry.type === 'retro-specials' && entry.slug.length > RETRO_SPECIAL_MAX_SLUG_LENGTH) errors.push(`Retro Special slugs must be ${RETRO_SPECIAL_MAX_SLUG_LENGTH} characters or fewer.`);
  if (!entry.youtubeId || !isYoutubeId(entry.youtubeId)) errors.push('A valid 11-character YouTube video ID is required.');
  if (featureValue('youtubeUrl') && parseYoutubeReference(featureValue('youtubeUrl')) !== entry.youtubeId) errors.push('The YouTube URL and ID must match a supported YouTube address.');
  if (!entry.summary || entry.summary.length < 30) errors.push('Summary should be at least 30 characters.');
  if (!entry.description || entry.description.length < 70) errors.push('Description should be at least 70 characters.');
  if (!entry.seo.title || (entry.seo.title.length > 110 && entry.seo.title !== baseline?.seo?.title)) errors.push('SEO title is missing or unusually long.');
  if (!entry.seo.description || entry.seo.description.length < 70 || entry.seo.description.length > 180) errors.push('SEO description should be between 70 and 180 characters.');

  const current = state.sections[entry.type] || [];
  if (!baseline && current.some((item) => String(item?.slug || '').toLowerCase() === entry.slug.toLowerCase())) errors.push('Slug already exists in the selected video section.');
  return errors;
}

function buildFeatureSeoTitle(title, type) {
  const label = FEATURE_LABELS[type] || 'Retro Video';
  const suffix = ` | ${label} | Cheeky Commodore Gamer`;
  const maxBase = Math.max(25, 105 - suffix.length);
  const base = title.length > maxBase ? `${title.slice(0, maxBase - 1).trim()}…` : title;
  return `${base}${suffix}`;
}

function buildFeatureSeoDescription(summary, description) {
  const source = String(summary || description || '').trim().replace(/\s+/g, ' ');
  if (!source) return '';
  if (source.length >= 70 && source.length <= 170) return source;
  if (source.length > 170) return `${source.slice(0, 167).trim()}…`;
  const expanded = `${source} Watch this Cheeky Commodore Gamer video feature with supporting retro gaming context.`;
  return expanded.length > 170 ? `${expanded.slice(0, 167).trim()}…` : expanded;
}

function compareGameEntries(a, b) {
  const left = String(a?.sorttitle || a?.title || a?.slug || a?.id || '').toLowerCase();
  const right = String(b?.sorttitle || b?.title || b?.slug || b?.id || '').toLowerCase();
  return left.localeCompare(right, 'en', { numeric: true, sensitivity: 'base' });
}



async function testGithubConnection() {
  try {
    const config = getGithubConfig();
    const repo = await githubRequest(config, '');
    if (!repo?.full_name) throw new Error('Unexpected GitHub repository response.');
    persistGithubConfig();
    persistGithubToken();
    setGithubStatus(`Connected to ${repo.full_name}.`, false);
    setHealthBadge('GitHub connected', 'ok');
  } catch (error) {
    setGithubStatus(`GitHub connection failed: ${error.message}`, true);
    setHealthBadge('GitHub connection failed', 'warning');
  }
}

async function fetchGithubJsonFile(config, path) {
  const metadata = await githubRequest(config, `/contents/${encodePath(path)}?ref=${encodeURIComponent(config.branch)}`);
  const payload = await resolveReceiptContent(endpoint=>githubRequest(config,endpoint),metadata,path);
  const text = decodeBase64Utf8(payload.content);
  return JSON.parse(text);
}

async function githubFileExists(config, path) {
  try {
    await githubRequest(config, `/contents/${encodePath(path)}?ref=${encodeURIComponent(config.branch)}`);
    return true;
  } catch (error) {
    if (error.status === 404) return false;
    throw error;
  }
}

async function validateSelectedArtwork(file, path, maxBytes, label) {
  const result = validateGameArtwork(new Uint8Array(await file.arrayBuffer()), { path, maxBytes });
  if (!result.ok) {
    throw new Error(`${label} cannot publish: ${result.errors.join(' ')} Please select a valid, optimised WebP image.`);
  }
  writeLog(`${label} preflight passed: ${result.width}×${result.height}, ${Math.ceil(result.byteLength / 1024)} KB.`);
}

async function validateRepositoryArtwork(config, path, maxBytes, label, required) {
  let asset;
  try {
    asset = await githubRequest(config, `/contents/${encodePath(path)}?ref=${encodeURIComponent(config.branch)}`);
  } catch (error) {
    if (error.status === 404) {
      if (required) throw new Error(`${label} does not exist at ${path}. Upload it to GitHub or select a local WebP before publishing.`);
      return;
    }
    throw error;
  }

  if (asset?.encoding !== 'base64' || typeof asset.content !== 'string') {
    throw new Error(`${label} at ${path} could not be verified from GitHub. Publishing stopped before the game record was committed.`);
  }
  const data = atob(asset.content.replace(/\s+/g, ''));
  const bytes = Uint8Array.from(data, (character) => character.charCodeAt(0));
  const result = validateGameArtwork(bytes, { path, maxBytes });
  if (!result.ok) {
    throw new Error(`Existing ${label.toLowerCase()} at ${path} cannot publish: ${result.errors.join(' ')} Repair the image in GitHub before adding the game.`);
  }
  writeLog(`Existing ${label.toLowerCase()} verified in GitHub: ${result.width}×${result.height}, ${Math.ceil(result.byteLength / 1024)} KB; no duplicate upload needed.`);
}

async function commitFiles(config, files, message, slugHint, { sourceBase, baseSha, identity, onPrepared, reviewOnly = false } = {}) {
  if (reviewOnly && (sourceBase || config.branch !== 'main')) throw new Error('Reviewed changes must target main and cannot use intake.');
  const headSha = sourceBase || baseSha;
  if (!headSha) throw new Error(`Could not resolve ${config.branch} head commit.`);

  const headCommit = await githubRequest(config, `/git/commits/${headSha}`);
  const baseTreeSha = headCommit?.tree?.sha;
  if (!baseTreeSha) throw new Error('Could not resolve the GitHub base tree.');

  const treeEntries = [];
  for (const file of files) {
    if (file.delete || file.blobSha) {
      if (!reviewOnly || (file.blobSha && !/^[a-f0-9]{40}$/.test(file.blobSha))) throw new Error('Restoring existing Git blobs requires a reviewed rollback.');
      treeEntries.push({path:file.path,mode:'100644',type:'blob',sha:file.delete ? null : file.blobSha});
      continue;
    }
    const blob = await githubRequest(config, '/git/blobs', {
      method: 'POST',
      body: file.base64
        ? { content: file.base64, encoding: 'base64' }
        : { content: String(file.text || ''), encoding: 'utf-8' }
    });
    if (!blob?.sha) throw new Error(`Could not create GitHub blob for ${file.path}.`);
    treeEntries.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  const tree = await githubRequest(config, '/git/trees', {
    method: 'POST',
    body: { base_tree: baseTreeSha, tree: treeEntries }
  });
  const commit = await githubRequest(config, '/git/commits', {
    method: 'POST',
    body: { message, tree: tree.sha, parents: [headSha] }
  });

  if (sourceBase) {
    const intakeRef = `refs/heads/admin/intake-${slugHint}`;
    const readIntake = async () => {
      try {
        const ref = await githubRequest(config,'/git/ref/heads/admin/intake-'+slugHint);
        if (ref.ref !== intakeRef || !/^[a-f0-9]{40}$/.test(ref.object?.sha || '')) throw new Error('Saved intake ref could not be verified.');
        const saved = await githubRequest(config,'/git/commits/'+ref.object.sha);
        if (saved.sha!==ref.object.sha || saved.tree?.sha!==tree.sha || saved.parents?.length!==1 || saved.parents[0].sha!==headSha) throw new Error('A different submission with this slug is already saved. Inspect its build instead of overwriting it.');
        return saved.sha;
      } catch(error) { if (error.status===404) return null; throw error; }
    };
    const existing = await readIntake();
    const chosen = existing || commit.sha;
    if(!sameConnection(config))throw new Error('Publishing connection changed before intake preparation.');
    onPrepared?.({sourceSha:chosen,baseSha:headSha,treeSha:tree.sha});
    if (!existing) {
      if (await readPublishingHead(endpoint=>githubRequest(config,endpoint),config.branch)!==headSha) throw new Error('Main changed before intake was saved. Check the retained receipt.');
      try { await githubRequest(config,'/git/refs',{method:'POST',body:{ref:intakeRef,sha:chosen}}); }
      catch(error) { if (await readIntake()!==chosen) throw new Error('Intake save could not be confirmed. Check retained receipt before retrying.',{cause:error}); }
    }
    if (await readIntake()!==chosen) throw new Error('The saved intake does not match the retained receipt.');
    return {mode:'intake',commitSha:chosen};
  }
  const request = (endpoint, options) => githubRequest(config, endpoint, options);
  const review = { request, config, identity, baseSha: headSha, treeSha: tree.sha, commitSha: commit.sha, title: message };
  const existing = config.branch === 'main' ? await inspectPublisherReview(review) : null;
  // The receipt must be durable before any mutable ref or review operation.
  if(!sameConnection(config))throw new Error('Publishing connection changed before source preparation.');
  onPrepared?.({ sourceSha: commit.sha, baseSha: headSha, treeSha: tree.sha });
  if (reviewOnly || existing) return ensurePublisherReview(review);
  return advancePublishingRef({
    request, branch: config.branch, baseSha: headSha, commitSha: commit.sha,
    fallback: () => ensurePublisherReview(review)
  });
}

async function githubRequest(config, endpoint, options = {}) {
  const method = options.method || 'GET';
  const url = `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}${endpoint}`;
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${config.token}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      ...(options.body ? { 'Content-Type': 'application/json' } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });

  if (!response.ok) {
    const text = await response.text();
    const error = new Error(`GitHub ${method} ${endpoint} returned ${response.status}: ${text.slice(0, 220)}`);
    error.status = response.status;
    throw error;
  }

  if (response.status === 204) return null;
  return response.json();
}

async function monitorPublish(config, job) {
  setPipelineStep('metadata', 'running', 'Waiting for SEO');
  setPipelineStep('pages', 'running', 'Waiting for build');
  setPipelineStep('library', 'running', 'Waiting for build');
  setPipelineStep('sitemaps', 'running', 'Waiting for build');
  setPipelineStep('validation', 'running', 'Waiting for checks');
  writeLog('Source commit accepted. Waiting for the automated publishing workflows…');

  try {
    const seoPromise = waitForWorkflow(config, 'seo.yml', job.sourceSha);
    const gamesPromise = job.type === 'game'
      ? waitForWorkflow(config, 'games-publishing.yml', job.sourceSha)
      : Promise.resolve({ conclusion: 'success', synthetic: true });

    const [seoRun, gamesRun] = await Promise.all([seoPromise, gamesPromise]);

    if (seoRun.conclusion !== 'success') {
      throw new Error(`SEO Automation finished with ${seoRun.conclusion || 'an unknown result'}.`);
    }
    if (gamesRun.conclusion !== 'success') {
      throw new Error(`Reliable Games Publishing finished with ${gamesRun.conclusion || 'an unknown result'}.`);
    }

    setPipelineStep('metadata', 'running', 'Checking live metadata');
    setPipelineStep('pages', 'ok', 'Generated');
    setPipelineStep('library', 'ok', 'Updated');
    setPipelineStep('sitemaps', 'ok', 'Updated');

    setPipelineStep('validation', 'ok', 'Build checks passed');
    writeLog('Automated metadata, page, library, sitemap and validation workflows completed successfully.');
    await sleep(8000);
    const live = await waitForLiveUrl(job.liveUrl, job, config);
    setPipelineStep('live', live ? 'ok' : 'running', live ? 'Live' : 'Deploy pending');
    if (live) writeLog(job.type === 'feature' ? `Feature live page confirmed: ${job.liveUrl}` : `Live page confirmed: ${job.liveUrl}`);
    await refreshLiveData();
    const metadata = state.videoMetadata[job.videoId];
    if (metadata) {
      setPipelineStep('metadata', 'ok', 'Verified');
      const chapterCount = countTimestampLines(metadata.description || '');
      writeLog(`YouTube verified: ${metadata.title || job.videoId}${metadata.duration ? ` · ${formatIsoDuration(metadata.duration)}` : ''}${chapterCount ? ` · ${chapterCount} chapters detected` : ''}`);
    } else {
      setPipelineStep('metadata', 'running', 'Awaiting YouTube verification');
      writeLog(`YouTube metadata pending for ${job.videoId}. Scheduled/private videos are accepted and do not block publishing; automatic retries will add VideoObject metadata after YouTube exposes the video.`);
    }
    return live;
  } catch (error) {
    ['metadata', 'pages', 'library', 'sitemaps', 'validation'].forEach((step) => {
      const node = pipelineNode(step);
      if (node && !node.classList.contains('is-ok')) setPipelineStep(step, 'error', 'Check failed');
    });
    writeLog(job.type === 'feature' ? `Feature automation failed: ${error.message}` : `Automated publishing check failed: ${error.message}`, true);
    return false;
  }
}

async function waitForWorkflow(config, workflowFile, sourceSha) {
  const started = Date.now();
  while (Date.now() - started < WORKFLOW_POLL_TIMEOUT_MS) {
    const payload = await githubRequest(config, `/actions/workflows/${encodeURIComponent(workflowFile)}/runs?branch=${encodeURIComponent(config.branch)}&per_page=20`);
    const runs = Array.isArray(payload?.workflow_runs) ? payload.workflow_runs : [];
    const run = runs.find((item) => item?.head_sha === sourceSha);

    if (run) {
      writeLog(`${run.name || workflowFile}: ${run.status}${run.conclusion ? ` / ${run.conclusion}` : ''}`);
      if (run.status === 'completed') return run;
    }

    await sleep(WORKFLOW_POLL_INTERVAL_MS);
  }

  throw new Error(`${workflowFile} was not confirmed within ${Math.round(WORKFLOW_POLL_TIMEOUT_MS / 60000)} minutes.`);
}

async function verifyFeatureLiveOnce(entry, expectedRecords) {
  const url = `${SITE_ORIGIN}/${entry.type}/${entry.slug}/`;
  const [response, records] = await Promise.all([
    fetch(`${url}?publisher_check=${Date.now()}`, { cache: 'no-store', redirect:'error' }), fetchJson(LIVE_PATHS[entry.type])
  ]);
  return response.ok && !response.redirected && new URL(response.url).origin === SITE_ORIGIN && new URL(response.url).pathname === new URL(url).pathname &&
    publishedFeatureMatches({ entry, records, expectedRecords, html: await response.text(), siteOrigin: SITE_ORIGIN });
}

async function waitForLiveUrl(url, job = null, config = null) {
  const attempts = 6;
  for (let index = 0; index < attempts; index += 1) {
    try {
      if (job?.type === 'game') {
        if (config && await verifyPublishedGameRevision({ slug: job.slug, sourceSha: job.sourceSha,
          request: endpoint => githubRequest(config, endpoint), siteOrigin: SITE_ORIGIN })) return true;
      } else if (job?.type === 'feature' && job.receipt && config && sameConnection(config)) {
        const checked=await checkFeatureReceipt({receipt:job.receipt,config,request:endpoint=>githubRequest(config,endpoint),
          fetchRecords:(type,sha)=>fetchGithubJsonFile({...config,branch:sha},SOURCE_PATHS[type]),verifyLive:verifyFeatureLiveOnce});
        if(checked.status==='live'&&sameConnection(config))return true;
      }
    } catch (_error) {
      // Retry below.
    }
    await sleep(5000);
  }
  return false;
}

function markPipelineWaitingForMerge() {
  ['metadata', 'pages', 'library', 'sitemaps', 'validation', 'live'].forEach((step) => setPipelineStep(step, 'running', 'Merge PR first'));
}

function resetPipeline() {
  el.pipeline.forEach((node) => {
    node.classList.remove('is-running', 'is-ok', 'is-error');
    const status = node.querySelector('b');
    if (status) status.textContent = 'Waiting';
  });
}

function setPipelineStep(step, statusName, text) {
  const node = pipelineNode(step);
  if (!node) return;
  node.classList.remove('is-running', 'is-ok', 'is-error');
  if (statusName === 'running') node.classList.add('is-running');
  if (statusName === 'ok') node.classList.add('is-ok');
  if (statusName === 'error') node.classList.add('is-error');
  const status = node.querySelector('b');
  if (status) status.textContent = text;
}

function pipelineNode(step) {
  return el.pipeline.find((node) => node.dataset.pipelineStep === step) || null;
}

function writeLog(message, isError = false) {
  if (!el.log) return;
  const current = el.log.textContent === 'No publishing job has been started in this session.' ? '' : el.log.textContent;
  const prefix = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  el.log.textContent = `${current}${current ? '\n' : ''}[${prefix}] ${isError ? 'ERROR: ' : ''}${message}`;
  el.log.scrollTop = el.log.scrollHeight;
}

function renderValidation(node, errors) {
  if (!node) return;
  if (!errors.length) {
    node.hidden = false;
    node.classList.add('is-ok');
    node.innerHTML = '<strong>Validation passed.</strong>';
    return;
  }
  node.hidden = false;
  node.classList.remove('is-ok');
  node.innerHTML = `<strong>Fix these items before publishing:</strong><ul>${errors.map((error) => `<li>${escapeHtml(error)}</li>`).join('')}</ul>`;
}

function clearValidation(node) {
  if (!node) return;
  node.hidden = true;
  node.classList.remove('is-ok');
  node.innerHTML = '';
}

function setGithubStatus(message, isError) {
  if (!el.githubStatus) return;
  el.githubStatus.textContent = message;
  el.githubStatus.classList.toggle('is-error', Boolean(isError));
  el.githubStatus.classList.toggle('is-ok', !isError);
}

function setButtonBusy(button, busy, label) {
  if (!button) return;
  button.disabled = busy;
  button.textContent = label;
}

function gameValue(name) {
  return String(document.querySelector(`[data-game-field="${name}"]`)?.value || '').trim();
}

function featureValue(name) {
  return String(document.querySelector(`[data-feature-field="${name}"]`)?.value || '').trim();
}

function setGameValue(name, value) {
  const node = document.querySelector(`[data-game-field="${name}"]`);
  if (node) node.value = value;
}

function setFeatureValue(name, value) {
  const node = document.querySelector(`[data-feature-field="${name}"]`);
  if (node) node.value = value;
}

function selectedChipValues(container) {
  if (!container) return [];
  return Array.from(container.querySelectorAll('input:checked')).map((input) => input.value);
}

function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '');
}

function idify(value) {
  return slugify(value).replace(/-/g, '_');
}

function normalizeThumbnailPath(value, slug) {
  const raw = String(value || '').trim().replace(/^\/+/, '');
  if (!raw) return `${ALLOWED_THUMBNAIL_PREFIX}${slug}.webp`;
  if (raw.startsWith(ALLOWED_THUMBNAIL_PREFIX)) return raw;
  if (!raw.includes('/')) return `${ALLOWED_THUMBNAIL_PREFIX}${raw}`;
  return raw;
}

function isSafeThumbnailPath(value) {
  return isSafePublisherThumbnailPath(value);
}

function extractYoutubeId(value) {
  return parseYoutubeReference(value);
}

function normalizeYoutubeId(value) {
  const raw = String(value || '').trim().replace(/[?&].*$/, '');
  return isYoutubeId(raw) ? raw : '';
}

function isYoutubeId(value) {
  return /^[A-Za-z0-9_-]{11}$/.test(String(value || '').trim());
}

function parseLines(value) {
  return String(value || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

function parseCommaList(value) {
  return String(value || '').split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_error) {
    return false;
  }
}

function isValidZzapReviewUrl(value) {
  try {
    const url = new URL(value);
    const host = url.hostname.replace(/^www\./i, '').toLowerCase();
    const issue = Number(url.searchParams.get('issue'));
    const page = Number(url.searchParams.get('page'));
    return url.protocol === 'https:'
      && host === 'zzap64.co.uk'
      && url.pathname.toLowerCase() === '/cgi-bin/displaypage.pl'
      && Number.isInteger(issue)
      && issue > 0
      && Number.isInteger(page)
      && page > 0;
  } catch (_error) {
    return false;
  }
}

function countTimestampLines(description) {
  return String(description || '')
    .split(/\r?\n/)
    .filter((line) => /^\s*(?:\d{1,2}:)?\d{1,2}:\d{2}\s+\S/.test(line))
    .length;
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value || '') : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatIsoDuration(value) {
  const match = String(value || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/i);
  if (!match) return String(value || '');
  const hours = Number(match[1] || 0);
  const minutes = Number(match[2] || 0);
  const seconds = Number(match[3] || 0);
  return hours ? `${hours}h ${minutes}m ${seconds}s` : `${minutes}m ${seconds}s`;
}

async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      resolve(result.includes(',') ? result.split(',')[1] : result);
    };
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    reader.readAsDataURL(file);
  });
}

function decodeBase64Utf8(value) {
  const normalized = String(value || '').replace(/\s+/g, '');
  const binary = atob(normalized);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function encodePath(path) {
  return String(path || '').split('/').map(encodeURIComponent).join('/');
}

function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function preflightResult(kind, stateName, message) {
  const result = document.querySelector('[data-preflight-result="' + kind + '"]');
  if (result) { result.dataset.state = stateName; result.textContent = message; }
}
function invalidatePreflight(kind) {
  if (!Object.hasOwn(preflightGeneration, kind)) return;
  preflightGeneration[kind]++;
  preflightResult(kind, 'stale', 'Not checked for the current form. Run preflight again.');
}
function sameConnection(config) {
  try { const now = getGithubConfig(); return ['owner','repo','branch','token'].every(key => config[key] === now[key]); } catch { return false; }
}
function formSnapshot(kind) {
  return JSON.stringify(Array.from(el[kind + 'Form']?.querySelectorAll('input, select, textarea') || []).map(node =>
    [node.value, node.checked, Array.from(node.selectedOptions || []).map(option => option.value)]));
}
function renderDashboard() {
  const connection = document.querySelector('[data-dashboard-connection]');
  if (connection) {
    const target = featureReceiptConnection();
    const token = el.githubToken?.value.trim();
    connection.textContent = (target.owner || DEFAULT_GITHUB_OWNER) + '/' + (target.repo || DEFAULT_GITHUB_REPO) + ' · ' + (target.branch || DEFAULT_GITHUB_BRANCH) + ' · ' + (token ? 'Token entered (not verified)' : 'No token entered');
  }
  const activity = document.querySelector('[data-dashboard-activity]');
  if (activity) {
    try { const rows = featureReceiptStore().list(); const sources = sourceReceipts(featureReceiptConnection()).list(); const all = [...rows,...sources]; activity.textContent = all.length + ' saved publication receipt(s); ' + all.filter(row => row.status !== 'live').length + ' not confirmed live.'; }
    catch { activity.textContent = 'Saved receipts unavailable for this connection.'; }
  }
}
let retirementGeneration=0;
function clearRetirementAudit() {
  retirementGeneration++;
  const command=document.querySelector('[data-retirement-command]');
  if(command){command.value='';command.hidden=true;}
  const status=document.querySelector('[data-retirement-status]');
  if(status)status.textContent='Run a fresh retirement audit. Nothing has been removed.';
  const verification=document.querySelector('[data-retirement-verify-status]');
  if(verification)verification.textContent='Run a fresh verification after the reviewed removal.';
}
async function auditSelectedRetirement() {
  if(document.body.dataset.publisherOperation||isGamePublisherBusy()||state.featureBusy)return;
  clearRetirementAudit();
  const generation=retirementGeneration;
  const status=document.querySelector('[data-retirement-status]'),command=document.querySelector('[data-retirement-command]');
  const button=document.querySelector('[data-action="audit-retirement"]');
  const type=document.querySelector('[data-retirement-type]').value,slug=document.querySelector('[data-retirement-slug]').value.trim();
  document.body.dataset.publisherOperation='retirement-audit';button.disabled=true;
  try {
    const config=getGithubConfig();
    if(!isProduction(config))throw new Error('Select production main to audit the existing catalogue.');
    if(type==='game')sourceReceipts(config).assertAvailable('game-edit',slug);
    else if(featureReceiptStore(config).get(type,slug)?.status && featureReceiptStore(config).get(type,slug).status!=='live')throw new Error('Resolve the saved feature publication before retirement.');
    status.textContent='Checking immutable catalogue and dependencies. No writes…';
    const head=await readPublishingHead(endpoint=>githubRequest(config,endpoint),config.branch);
    const datasets=Object.fromEntries(await Promise.all(Object.entries(RETIREMENT_SOURCES).map(async ([name,path])=>[name,await fetchGithubJsonFile({...config,branch:head},path)])));
    const plan=planContentRetirement({type,slug,head,datasets});
    if(!sameConnection(config)||generation!==retirementGeneration||await readPublishingHead(endpoint=>githubRequest(config,endpoint),config.branch)!==head)throw new Error('Source or selection changed. Run a fresh audit.');
    status.textContent=plan.record.title+' · '+plan.route+' · '+plan.dependencies.length+' catalogue dependency/dependencies. '+(plan.dependencies.length?'Blocked by '+plan.dependencies.map(row=>row.type+'/'+row.slug).join(', ')+'. ':'Catalogue-only check complete. ')+'Repository audit and review are required; nothing deleted.';
    command.value='node scripts/plan-content-retirement.mjs '+type+' '+slug;
    command.hidden=false;
  }catch(error){if(generation===retirementGeneration)status.textContent='Retirement blocked: '+error.message;}
  finally{delete document.body.dataset.publisherOperation;button.disabled=false;}
}

async function verifySelectedRetirement() {
  if(document.body.dataset.publisherOperation||isGamePublisherBusy()||state.featureBusy)return;
  const generation=retirementGeneration,status=document.querySelector('[data-retirement-verify-status]'),button=document.querySelector('[data-action="verify-retirement"]');
  const type=document.querySelector('[data-retirement-type]').value,slug=document.querySelector('[data-retirement-slug]').value.trim(),prNumber=Number(document.querySelector('[data-retirement-pr]').value);
  document.body.dataset.publisherOperation='retirement-verify';button.disabled=true;
  try {
    if(!Object.hasOwn(RETIREMENT_SOURCES,type)||!/^([a-z0-9]+-)*[a-z0-9]+$/.test(slug)||slug.length>180||!Number.isSafeInteger(prNumber)||prNumber<1)throw new Error('Enter a valid exact slug and merged review number.');
    const config=getGithubConfig();if(!isProduction(config))throw new Error('Select production main.');
    const repo=(config.owner+'/'+config.repo).toLowerCase(),branch='admin/publisher-retirement/'+type+'/'+slug;
    const pr=await githubRequest(config,'/pulls/'+prNumber);
    if(pr?.merged!==true||pr.state!=='closed'||pr.head?.ref!==branch||pr.head?.repo?.full_name?.toLowerCase()!==repo||pr.base?.ref!=='main'||pr.base?.repo?.full_name?.toLowerCase()!==repo||!/^([a-f0-9]{40})$/.test(pr.merge_commit_sha||'')||!/^([a-f0-9]{40})$/.test(pr.base.sha||'')||!/^([a-f0-9]{40})$/.test(pr.head.sha||''))throw new Error('The exact retirement review has not been verified as merged.');
    const head=await readPublishingHead(endpoint=>githubRequest(config,endpoint),config.branch),pinned={...config,branch:head};
    const ancestry=await githubRequest(config,'/compare/'+pr.merge_commit_sha+'...'+head);
    if(ancestry?.behind_by!==0||!['ahead','identical'].includes(ancestry.status))throw new Error('The reviewed retirement is not an ancestor of current main.');
    const sourcePath=RETIREMENT_SOURCES[type],route=(type==='game'?'games':type)+'/'+slug;
    const merged=await githubRequest(config,'/git/commits/'+pr.merge_commit_sha);
    const previous=merged?.parents?.[0]?.sha;
    if(merged?.sha!==pr.merge_commit_sha||!/^([a-f0-9]{40})$/.test(previous||''))throw new Error('The immutable pre-merge parent could not be verified.');
    const [before,submitted,current]=await Promise.all([previous,pr.head.sha,head].map(sha=>fetchGithubJsonFile({...config,branch:sha},sourcePath)));
    if(!Array.isArray(before)||before.filter(row=>row?.slug===slug).length!==1||!Array.isArray(submitted)||submitted.some(row=>String(row?.slug||'').toLowerCase()===slug)||!Array.isArray(current)||current.some(row=>String(row?.slug||'').toLowerCase()===slug))throw new Error('The reviewed source removal cannot be confirmed.');
    for(const file of [route+'/index.html',route+'.html'])if(await githubFileExists(pinned,file))throw new Error('A committed route still exists: '+file);
    status.textContent='Checking public catalogue, retired routes and sitemap index…';
    const live=await verifyRetirementDeployment({type,slug,expectedRecords:current});
    if(generation!==retirementGeneration||!sameConnection(config)||await readPublishingHead(endpoint=>githubRequest(config,endpoint),config.branch)!==head)throw new Error('Source or selection changed during verification.');
    status.textContent=live?'Reviewed retirement verified: current public catalogue, both route responses and all listed sitemaps confirm removal.':'Public retirement is not yet confirmed. Inspect deployment and sitemap; do not repeat deletion.';
  }catch(error){if(generation===retirementGeneration)status.textContent='Retirement not verified: '+error.message;}
  finally{delete document.body.dataset.publisherOperation;button.disabled=false;}
}

async function runPublishingPreflight(kind) {
  if (document.body.dataset.publisherOperation || isGamePublisherBusy() || state.featureBusy) return preflightResult(kind, 'blocked', 'Wait for the active publishing operation.');
  const button = document.querySelector('[data-preflight="' + kind + '"]');
  const revision = ++preflightGeneration[kind];
  const snapshot = formSnapshot(kind);
  const gameBaseline = getExistingGameDraftBaseline();
  const featureBaseline = getFeatureEditBaseline();
  const thumbnailFile = el.gameThumbnailFile?.files?.[0];
  const boxFile = el.gameBox3dFile?.files?.[0];
  let config;
  document.body.dataset.publisherOperation = 'preflight';
  button.disabled = true;
  preflightResult(kind, 'pending', 'Checking form and immutable GitHub source. No writes…');
  try {
    config = getGithubConfig();
    const head = await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch);
    const pinned = { ...config, branch: head };
    let detail;
    if (kind === 'game') {
      const sourceErrors=validateGamePublisherSource({system:gameValue('system'),year:gameValue('year'),description:gameValue('description'),thumbnail:gameValue('thumbnail'),lemonUrl:gameValue('lemonUrl')});
      if(sourceErrors.length)throw new Error(sourceErrors.join(' '));
      if (document.querySelector('[data-game-edit-mode]')?.value === 'edit') {
        if (!gameBaseline) throw new Error('Choose an existing game first.');
        sourceReceipts(config).assertAvailable('game-edit',gameBaseline.slug);
        await preflightExistingGame(gameBaseline, config, head);
        detail = 'Existing record baseline, fields, duplicates and changed artwork checked.';
      } else {
        if (config.branch !== 'main') throw new Error('Select main for a new game.');
        const entry = buildGameEntry();
        sourceReceipts(config).assertAvailable('game-intake',entry.slug);
        const errors = validateGameEntry(entry);
        if (errors.length) throw new Error(errors.join(' '));
        await prepareNewGameFiles(config, head, entry, thumbnailFile, boxFile);
        detail = 'Required fields, catalogue identity and WebP artwork checked.';
      }
    } else if (kind === 'feature') {
      if (el.featureMode?.value === 'edit' && !featureBaseline) throw new Error('Choose an existing feature first.');
      const entry = buildFeatureEntry();
      const errors = validateFeatureEntry(entry, featureBaseline);
      if (errors.length) throw new Error(errors.join(' '));
      const prior = featureReceiptStore(config).get(entry.type, entry.slug);
      if (prior && prior.status !== 'live') throw new Error('An unresolved receipt exists. Inspect Publishing Status first.');
      const datasets = Object.fromEntries(await Promise.all(FEATURE_TYPES.map(async type => [type, await fetchGithubJsonFile(pinned, SOURCE_PATHS[type])])));
      const planned = prepareFeatureWrite(entry, datasets, featureBaseline);
      detail = planned.changed ? 'Fields, current baseline, cross-section duplicates and receipt checked.' : 'No source changes detected.';
    } else if (kind === 'zzap') {
      const year = Number(zzapValue('year'));
      sourceReceipts(config).assertAvailable('awards',String(year));
      const parsed = parseZzapAwardsInput(zzapValue('records'), year);
      if (parsed.errors.length) throw new Error(parsed.errors.join(' '));
      if (await githubFileExists(pinned, 'data/zzap64-awards/' + year + '.json')) throw new Error('This historical award year already exists. No overwrite is allowed.');
      detail = parsed.records.length + ' award records checked; year is not present at this revision.';
    }
    if (await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch) !== head) throw new Error('The source changed during preflight. Run it again.');
    if (revision !== preflightGeneration[kind] || snapshot !== formSnapshot(kind) || !sameConnection(config) ||
        (kind === 'game' && (gameBaseline !== getExistingGameDraftBaseline() || thumbnailFile !== el.gameThumbnailFile?.files?.[0] || boxFile !== el.gameBox3dFile?.files?.[0])) ||
        (kind === 'feature' && featureBaseline !== getFeatureEditBaseline())) throw new Error('Form or connection changed during preflight. Run it again.');
    preflightResult(kind, 'pass', 'Preflight passed at ' + head.slice(0, 8) + '. ' + detail + ' Metadata, review, deployment and live checks still follow submission.');
  } catch (error) { if (revision === preflightGeneration[kind]) preflightResult(kind, 'blocked', 'Preflight blocked: ' + error.message); }
  finally { delete document.body.dataset.publisherOperation; button.disabled = false; }
}

function sourceReceiptMessage(message) { const node=document.querySelector('[data-source-receipt-status]'); if(node) node.textContent=message; }
function receiptRowKey(row) { return row.kind+':'+row.slug; }
function selectedSourceReceipt(store=sourceReceipts(featureReceiptConnection())) {
  const value=document.querySelector('[data-source-receipt-select]')?.value;
  return store.list().find(row=>receiptRowKey(row)===value) || null;
}
function renderSourceReceiptOptions(preferred) {
  const select=document.querySelector('[data-source-receipt-select]'); if(!select)return;
  try {
    const previous=preferred ? receiptRowKey(preferred) : select.value;
    const rows=sourceReceipts(featureReceiptConnection()).list();
    select.replaceChildren(new Option('Select saved publication…',''));
    for(const row of rows) select.add(new Option(row.kind+' / '+row.slug+' · '+(row.rollbackOf?'rollback · ':'')+row.status,receiptRowKey(row)));
    select.value=rows.some(row=>receiptRowKey(row)===previous)?previous:rows[0]?receiptRowKey(rows[0]):'';
    renderSourceReceiptDetails(); renderDashboard();
  } catch(error) { select.replaceChildren(new Option('Saved receipts unavailable','')); for(const action of ['check-source-receipt','resume-source-intake','rollback-source-receipt','forget-source-receipt'])document.querySelector('[data-action="'+action+'"]').disabled=true;document.querySelector('[data-source-receipt-link]').hidden=true;sourceReceiptMessage('Local recovery unavailable: '+error.message); }
}
function renderSourceReceiptDetails() {
  let row; try { row=selectedSourceReceipt(); } catch(error) {sourceReceiptMessage(error.message);return;}
  for(const action of ['check-source-receipt','forget-source-receipt']) document.querySelector('[data-action="'+action+'"]').disabled=!row;
  document.querySelector('[data-action="resume-source-intake"]').disabled=row?.kind!=='game-intake'||row.status==='live';
  document.querySelector('[data-action="rollback-source-receipt"]').disabled=!row||row.kind==='game-intake'||Boolean(row.rollbackOf);
  const link=document.querySelector('[data-source-receipt-link]'); link.hidden=!row;
  if(row) {
    const config=featureReceiptConnection();
    link.href='https://github.com/'+config.owner+'/'+config.repo+'/'+(row.prNumber?'pull/'+row.prNumber:'commit/'+row.sourceSha);
    link.textContent=row.prNumber?'Open saved review':'Open saved commit';
  }
  sourceReceiptMessage(row?'Saved revision '+row.sourceSha.slice(0,8)+' · '+row.status+(row.rollbackOf?' · rollback of '+row.rollbackOf.slice(0,8):'')+'. Check current source and deployment without submitting again.':'No scoped game or awards receipts are saved.');
}
function forgetSelectedSource() {
  if(document.body.dataset.publisherOperation||isGamePublisherBusy())return;
  try {
    const store=sourceReceipts(featureReceiptConnection()),row=selectedSourceReceipt(store);
    if(row && window.confirm('Forget only this browser receipt? GitHub commits, reviews, saved builds and live content will not be cancelled or rolled back. Inspect unresolved work first.')) { store.forget(row);renderSourceReceiptOptions(); }
  } catch(error){sourceReceiptMessage(error.message);}
}
async function verifyGameReceiptLive(config,{receipt,revision,expected,assets,boxArtworkOnly,thumbnailArtworkOnly,catalogueOnlyBaseSha}) {
  // Verify exact deployed catalogue and every newly supplied/rolled-back image.
  const publicGames=await fetchJson('/games/games.json');
  const matches=Array.isArray(publicGames)?publicGames.filter(game=>game?.slug===receipt.slug):[];
  if(matches.length!==1 || !sameGameRecord(expected,matches[0]))return false;
  for(const asset of assets) {
    const response=await fetch(SITE_ORIGIN+'/'+asset.path.split('/').map(encodeURIComponent).join('/')+'?publisher_check='+Date.now(),{cache:'no-store'});
    if(!asset.file) {if(![404,410].includes(response.status))return false;continue;}
    if(!response.ok)return false;
    const expectedBytes=fileBytes(asset.file),live=new Uint8Array(await response.arrayBuffer());
    if(live.length!==expectedBytes.length||!live.every((byte,index)=>byte===expectedBytes[index]))return false;
  }
  // Artwork-only receipts retain the actual saved/merged revision as the
  // ancestry anchor. A narrowly verified runtime-only edit can also have
  // unchanged HTML; all other catalogue edits require a newer generated page.
  const verify = thumbnailArtworkOnly ? verifyPublishedThumbnailArtworkRevision : boxArtworkOnly ? verifyPublishedBoxArtworkRevision : verifyPublishedGameRevision;
  const options={slug:receipt.slug,sourceSha:revision,thumbnailEvidence:thumbnailArtworkOnly,catalogueOnlyBaseSha,request:endpoint=>githubRequest(config,endpoint),siteOrigin:SITE_ORIGIN};
  if (await verify(options)) return true;
  return Boolean(catalogueOnlyBaseSha && !boxArtworkOnly && !thumbnailArtworkOnly &&
    await verifyPublishedCatalogueOnlyRevision(options));
}
async function inspectSelectedSource(resume) {
  if(document.body.dataset.publisherOperation||isGamePublisherBusy())return sourceReceiptMessage('Another publishing operation is active.');
  let config,store,row,result;
  try {config=getGithubConfig();store=sourceReceipts(config);row=selectedSourceReceipt(store);if(!row)return;}
  catch(error){sourceReceiptMessage(error.message);return;}
  document.body.dataset.publisherOperation='source-recovery';
  try {
    sourceReceiptMessage('Checking immutable commit, current source, review and public deployment…');
    result=await checkSourceReceipt({receipt:row,config,request:endpoint=>githubRequest(config,endpoint),verifyGame:options=>verifyGameReceiptLive(config,options),verifyAwards:verifyAwardsLive});
    store.update(row,result.status,result.prNumber);
    if(sameConnection(config)) { renderSourceReceiptOptions(row);sourceReceiptMessage(result.message); }
  } catch(error) { sourceReceiptMessage('Recovery not confirmed: '+error.message+' Receipt retained.'); }
  finally {delete document.body.dataset.publisherOperation;}
  if(resume && result?.resume && sameConnection(config) && selectedSourceReceipt()?.sourceSha===row.sourceSha) {
    if(!window.confirm('Resume the exact saved game intake? Existing workflow and review safeguards still apply.')) return;
    await resumeVerifiedIntake(row,config);
  }
}
async function rollbackSelectedSource() {
  if(document.body.dataset.publisherOperation||isGamePublisherBusy())return sourceReceiptMessage('Another publishing operation is active.');
  let config,store,row,prepared;
  try {
    config=getGithubConfig();store=sourceReceipts(config);row=selectedSourceReceipt(store);
    if(!row||!isProduction(config))throw new Error('Select a receipt for production main.');
  }catch(error){sourceReceiptMessage(error.message);return;}
  document.body.dataset.publisherOperation='rollback';
  try {
    const baseSha=await readPublishingHead(endpoint=>githubRequest(config,endpoint),config.branch);
    const plan=await planSourceRollback({receipt:row,request:endpoint=>githubRequest(config,endpoint),head:baseSha});
    if(!sameConnection(config)||selectedSourceReceipt()?.sourceSha!==row.sourceSha)throw new Error('Receipt or connection changed. Reopen it.');
    if(!window.confirm(plan.title+'? Open a reviewed rollback only. No automatic merge or deployment; unrelated records stay unchanged.')) {sourceReceiptMessage('Rollback cancelled.');return;}
    const result=await commitFiles(config,plan.files,'Reviewed publisher rollback: '+row.slug,row.slug,{baseSha,identity:reviewIdentity(row.kind,row.slug),reviewOnly:true,
      onPrepared:revision=>{prepared=store.prepareRollback(row,{kind:row.kind,slug:row.slug,videoId:plan.videoId,assets:plan.files.filter(file=>file.path!==GAME_PATH&&row.kind!=='awards').map(file=>file.path),...revision});}
    });
    if(result.mode!=='pr')throw new Error('Rollback review not confirmed.');
    prepared=store.update(prepared,'review',result.prNumber);
    if(sameConnection(config)){renderSourceReceiptOptions(prepared);sourceReceiptMessage('Reviewed rollback opened. Main and live website are unchanged; check receipt after independent review and deployment.');}
    writeLog('Reviewed rollback: '+result.prUrl);
  }catch(error) {if(prepared&&sameConnection(config))renderSourceReceiptOptions(prepared);sourceReceiptMessage('Rollback not confirmed: '+error.message+(prepared?' Exact rollback receipt retained.':'')+' Inspect GitHub before retrying.');}
  finally{delete document.body.dataset.publisherOperation;}
}

// The last-game monitor may report 'live' only after the same scoped,
// immutable receipt checks as the explicit recovery controls, including
// exact deployed catalogue and artwork bytes. Canonical HTML alone is not enough.
async function verifySavedGameJob(job,config) {
  if(!job?.sourceSha || !job.slug || !isProduction(config) || !sameConnection(config))return false;
  const store=sourceReceipts(config),row=store.get('game-edit',job.slug);
  if(!row||row.sourceSha!==job.sourceSha)return false;
  const checked=await checkSourceReceipt({receipt:row,config,request:endpoint=>githubRequest(config,endpoint),verifyGame:options=>verifyGameReceiptLive(config,options),verifyAwards:verifyAwardsLive});
  if(!sameConnection(config))return false;
  const current=store.get('game-edit',job.slug);
  if(current?.sourceSha!==row.sourceSha)return false;
  const updated=store.update(row,checked.status,checked.prNumber);
  renderSourceReceiptOptions(updated);
  if(selectedSourceReceipt()?.sourceSha===updated.sourceSha)sourceReceiptMessage(checked.message);
  if(!document.body.dataset.publisherOperation && !isGamePublisherBusy() && checked.status==='live')setPipelineStep('live','ok','Verified live');
  return checked.status==='live';
}
async function autoVerifyGameReceipt(job) {
  try { await verifySavedGameJob(job,getGithubConfig()); }
  catch { /* receipt retained for explicit check; no write to GitHub */ }
}
