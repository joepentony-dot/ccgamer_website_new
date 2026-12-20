import { publisherScope, publisherAccount, isProduction, resolveReceiptContent, sourceReceipts } from './content-publisher-source-receipts.mjs?v=publisher-20261220-feature-related-strict';
import { ccgUpdateExistingGame } from './content-publisher-existing-game-update.js?v=publisher-20261220-feature-related-strict';
import { readPublishingHead } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';
import { GENERATED_OUTPUT_STEP, classifyGeneratedOutputFailure, storedPublicationMessage, latestPublicationLogTransition, isCurrentPublication } from './content-publisher-recovery-state.mjs?v=20261220-feature-edit';
import { decideGamePublishingRetry, selectSourceWorkflowRun } from './content-publisher-retry-guard.mjs';

const DEFAULT_OWNER = 'joepentony-dot';
const DEFAULT_REPO = 'ccgamer_website_new';
const DEFAULT_BRANCH = 'main';
const SITE_ORIGIN = 'https://www.cheekycommodoregamer.co.uk';
const SOURCE_PATH = 'games/games.json';
const THUMBNAIL_PREFIX = 'resources/images/thumbnails/all/';
const STORAGE_KEY = 'ccg_publisher_last_game_publication_v2';
const SOURCE_MIN_WORDS = 40;
const WORKFLOW_POLL_MS = 12000;
// Generated-output qualification can wait up to 45 minutes for an independent
// review, followed by deployment. A four-minute timeout was a false failure.
const WORKFLOW_TIMEOUT_MS = 75 * 60 * 1000;

const log = document.querySelector('[data-publisher-log]');
const gameForm = document.querySelector('[data-game-form]');
const recoveryState = {
  games: [],
  mode: 'create',
  originalGame: null,
  originalLemonValue: '',
  originalZzapValue: '',
  monitorBusy: false,
  retryBusy: false,
  editBusy: false,
  reloadBusy: false,
  resumeBusy: false,
  editVersion: 0,
};

export function isGamePublisherBusy() {
  return recoveryState.monitorBusy || recoveryState.retryBusy || recoveryState.editBusy || recoveryState.reloadBusy || recoveryState.resumeBusy;
}
function setRecoveryConnectionLocked(locked) {
  for(const selector of ['[data-github-owner]','[data-github-repo]','[data-github-branch]','[data-github-token]','[data-action="clear-token"]']) {
    const node=document.querySelector(selector); if(node) node.disabled=locked;
  }
}
function mainPublisherBusy() { return Boolean(document.body?.dataset.publisherOperation); }
function nonGamePublisherBusy() { return ['feature', 'zzap', 'preflight', 'rollback','source-recovery'].includes(document.body?.dataset.publisherOperation); }

if (log && typeof MutationObserver === 'function') {
  installPublishingStatusReconciler(log);
  installPublicationPersistence(log);
}

if (gameForm) {
  installGameEditControls(gameForm);
  installGameSubmitGuard(gameForm);
  installRecoveryControls();
  void refreshEditableGames();
  // Restore only after authenticated account and repository configuration are available.
  // The browser may have been closed while GitHub completed the publication.
  // Reconcile the public page when the admin returns without requiring a retry.
  let lastLiveCheck = 0;
  const refreshOnReturn = () => {
    if (mainPublisherBusy()) return;
    const job = readStoredJob();
    if (!job?.slug || job.status === 'live' || Date.now() - lastLiveCheck < 30000) return;
    let config = null;
    try { config = getGithubConfig(); } catch (_error) { return; }
    lastLiveCheck = Date.now();
    void refreshStoredLivePublication(job, config);
  };
  window.addEventListener('focus', refreshOnReturn);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refreshOnReturn();
  });
}

document.addEventListener('ccg:game-intake-saved', (event) => {
  const job = { ...event.detail, intake: true, branch: 'main', status: 'pending', updatedAt: new Date().toISOString() };
  saveStoredJob(job);
  void resumeGameIntake(job, false);
});

document.addEventListener('ccg:game-edit-saved',event => {
  const {config,...job}=event.detail || {};
  try { if (publisherScope(publisherAccount(),config)!==publisherScope(publisherAccount(),getGithubConfig())) return; }
  catch { return; }
  saveStoredJob({...job,branch:config.branch,status:'pending',updatedAt:new Date().toISOString()});
});
let verifyExactGameReceipt=null;
export function configurePublisherRecovery(verifyReceipt) {
  verifyExactGameReceipt=typeof verifyReceipt==='function'?verifyReceipt:null;
  updateRecoveryCard();
  if (publisherAccount()) restoreStoredPublication();
}
export async function resumeVerifiedIntake(receipt, config) {
  if (mainPublisherBusy() || isGamePublisherBusy() || receipt.kind!=='game-intake') return;
  if (!isProduction(config)) return setRecoveryMessage('Only the production main intake can dispatch the publishing workflow.',true);
  const existing=readSavedIntakeJob(receipt.sourceSha) || readStoredJob();
  // Preserve ambiguous dispatch marker if resuming the same receipt.
  const job=existing?.sourceSha===receipt.sourceSha ? existing : {slug:receipt.slug,videoId:receipt.videoId,sourceSha:receipt.sourceSha,branch:config.branch,intake:true,status:'pending',updatedAt:new Date().toISOString()};
  saveStoredJob(job);
  await resumeGameIntake(job,false);
}

async function resumeGameIntake(job, retry = false) {
  if (recoveryState.monitorBusy || !isCurrentPublication(job, readStoredJob())) return;
  recoveryState.monitorBusy = true; setRecoveryConnectionLocked(true);
  try {
    const config = getGithubConfig();
    if (!isProduction(config)) throw new Error('Select production main in the publishing connection to resume this game.');
    const intake = `${job.slug}:${job.sourceSha}`;
    const title = `Game intake ${intake}`;
    await refreshStoredLivePublication(job, config);
    if (!isCurrentPublication(job, readStoredJob()) || readStoredJob().status === 'live') return;
    setPublisherPipelineStep('source', 'ok', 'Source saved');
    const lookup = async () => {
      const payload = await githubRequest(config, '/actions/workflows/games-publishing.yml/runs?branch=main&event=workflow_dispatch&per_page=100');
      return payload.workflow_runs.find(run => run.display_title === title);
    };
    let run = await lookup();
    if (retry && run?.status === 'completed' && run.conclusion !== 'success') {
      const existingOutput = await lookupGeneratedOutputPr(config, run);
      if (existingOutput?.state === 'open' || existingOutput?.merged_at) {
        await monitorWorkflowRun(config, run.id, job);
        return;
      }
    }
    const retryable = run?.status === 'completed' && run.conclusion !== 'success';
    if (!run || (retry && retryable)) {
      if (job.dispatchRequestedAt && (!run || run.id===job.dispatchPriorRunId)) {
        setRecoveryMessage('A previous workflow dispatch is unconfirmed. Inspect GitHub Actions before retrying. No duplicate build was dispatched.',true); return;
      }
      const priorId = run?.id;
      const ref = await githubRequest(config, `/git/ref/heads/admin/intake-${encodeURIComponent(job.slug)}`);
      if (ref?.object?.sha !== job.sourceSha) throw new Error('The saved intake reference no longer matches this game.');
      // Retain dispatch intention before mutation; a lost HTTP response must not trigger a duplicate.
      const marked={...readStoredJob(),dispatchRequestedAt:new Date().toISOString(),dispatchPriorRunId:priorId||null};
      if(!isCurrentPublication(job,marked))throw new Error('Saved intake changed before dispatch.');
      saveStoredJob(marked,true);
      if(readStoredJob()?.dispatchRequestedAt!==marked.dispatchRequestedAt)throw new Error('Cannot retain the dispatch receipt; no workflow started.');
      await githubRequest(config, '/actions/workflows/games-publishing.yml/dispatches', {
        method: 'POST', body: { ref: 'main', inputs: { intake } }
      });
      setPublisherPipelineStep('pages', 'running', 'Build queued');
      writePublisherLog('Build queued from the saved game source.');
      const deadline = Date.now() + 120000;
      do {
        await sleep(3000);
        run = await lookup();
        if (run && run.id !== priorId) break;
      } while (Date.now() < deadline);
      if (!run || run.id === priorId) {
        setRecoveryMessage('Source saved. GitHub has not listed the queued build yet. Use Resume to check again.', false);
        return;
      }
    }
    await monitorWorkflowRun(config, run.id, job);
  } catch (error) {
    setRecoveryMessage(`Source saved. Publication status could not be confirmed: ${error.message}`, true);
  } finally {
    recoveryState.monitorBusy = false; setRecoveryConnectionLocked(false);
    document.dispatchEvent(new CustomEvent('ccg:source-verify-after-build',{detail:{slug:job.slug,sourceSha:job.sourceSha}}));
  }
}

async function refreshEnrichmentStatus(job) {
  try {
    const response = await fetch('/data/publisher-enrichment-pending.json', { cache: 'no-store' });
    if (!response.ok) return;
    const report = await response.json();
    if (report.version !== 1 || !Array.isArray(report.entries)) return;
    const entry = report.entries.find(item => item.key === 'c64:' + job.slug || item.key === 'amiga:' + job.slug);
    if (!nonGamePublisherBusy()) setPublisherPipelineStep('metadata', entry ? 'running' : 'ok', entry ? 'Enrichment pending' : 'Enrichment checked');
    if (entry) setRecoveryMessage(`Deployed live. Optional enrichment pending · ${entry.reasons.join(' · ')}`, false);
  } catch (_error) {
    // The verified deployment state survives a temporary status lookup failure.
  }
}

function installPublishingStatusReconciler(logNode) {
  let inFlight = false;
  let lastReconciledSha = '';

  const reconcile = async () => {
    if (inFlight || nonGamePublisherBusy()) return;

    const text = String(logNode.textContent || '');
    const failureIndex = text.lastIndexOf('Automated publishing check failed: Reliable Games Publishing finished with failure.');
    if (failureIndex < 0) return;

    const sourceMatches = [...text.matchAll(/Source commit created:\s*([0-9a-f]{40})/gi)];
    const sourceSha = sourceMatches.at(-1)?.[1] || '';
    const latestStartIndex = Math.max(
      text.lastIndexOf('Preparing new game:'),
      text.lastIndexOf('Preparing game update:'),
      text.lastIndexOf('Preparing new feature:'),
      text.lastIndexOf('Preparing feature update:'),
      text.lastIndexOf('Preparing Zzap!64 award year:')
    );

    if (!sourceSha || failureIndex < latestStartIndex || sourceSha === lastReconciledSha) return;

    lastReconciledSha = sourceSha;
    inFlight = true;

    try {
      await reconcileReliableGamesWorkflow(sourceSha);
    } catch (_error) {
      setPublisherPipelineStep('metadata', 'running', 'Not confirmed');
      setPublisherPipelineStep('pages', 'error', 'Workflow failed');
      setLaterStagesNotConfirmed();
    } finally {
      inFlight = false;
    }
  };

  const observer = new MutationObserver(() => { void reconcile(); });
  observer.observe(logNode, { childList: true, subtree: true, characterData: true });
  void reconcile();
}

async function reconcileReliableGamesWorkflow(sourceSha) {
  const owner = String(document.querySelector('[data-github-owner]')?.value || DEFAULT_OWNER).trim() || DEFAULT_OWNER;
  const repo = String(document.querySelector('[data-github-repo]')?.value || DEFAULT_REPO).trim() || DEFAULT_REPO;
  const branch = currentBranch();
  const repositoryUrl = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  const runsResponse = await fetch(`${repositoryUrl}/actions/workflows/games-publishing.yml/runs?branch=${encodeURIComponent(branch)}&per_page=20`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (!runsResponse.ok) throw new Error(`Workflow lookup returned HTTP ${runsResponse.status}.`);

  const runsPayload = await runsResponse.json();
  const run = (Array.isArray(runsPayload?.workflow_runs) ? runsPayload.workflow_runs : [])
    .find((item) => item?.head_sha === sourceSha);
  if (!run?.id) throw new Error('Matching Reliable Games Publishing run was not found.');

  const jobsResponse = await fetch(`${repositoryUrl}/actions/runs/${run.id}/jobs`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store'
  });
  if (!jobsResponse.ok) throw new Error(`Workflow jobs lookup returned HTTP ${jobsResponse.status}.`);

  const jobsPayload = await jobsResponse.json();
  const steps = (Array.isArray(jobsPayload?.jobs) ? jobsPayload.jobs : [])
    .flatMap((job) => Array.isArray(job?.steps) ? job.steps : []);
  const metadataStep = steps.find((step) => step?.name === 'Sync verified YouTube metadata');
  const publishStep = steps.find((step) => step?.name === 'Run authoritative publishing command');

  applyWorkflowStepResult('metadata', metadataStep, 'Sync complete', 'Sync failed');

  if (publishStep?.conclusion === 'failure') {
    setPublisherPipelineStep('pages', 'error', 'Build failed');
    setLaterStagesNotConfirmed();
    return;
  }

  if (publishStep?.conclusion === 'success') {
    setPublisherPipelineStep('pages', 'ok', 'Generated');
    setPublisherPipelineStep('library', 'ok', 'Updated');
    setPublisherPipelineStep('sitemaps', 'ok', 'Updated');
    setPublisherPipelineStep('validation', 'ok', 'Passed');
    return;
  }

  setPublisherPipelineStep('pages', 'running', 'Not confirmed');
  setLaterStagesNotConfirmed();
}

function applyWorkflowStepResult(stepName, workflowStep, successText, failureText) {
  if (workflowStep?.conclusion === 'success') {
    setPublisherPipelineStep(stepName, 'ok', successText);
    return;
  }
  if (workflowStep?.conclusion === 'failure') {
    setPublisherPipelineStep(stepName, 'error', failureText);
    return;
  }
  setPublisherPipelineStep(stepName, 'running', 'Not confirmed');
}

function setLaterStagesNotConfirmed() {
  ['library', 'sitemaps', 'validation'].forEach((step) => {
    setPublisherPipelineStep(step, 'running', 'Not confirmed');
  });
}

function installGameEditControls(form) {
  if (document.querySelector('[data-game-edit-controls]')) return;
  for (const event of ['input', 'change', 'reset']) form.addEventListener(event, () => { recoveryState.editVersion++; });

  const card = document.createElement('div');
  card.className = 'publisher-card publisher-card--subtle';
  card.dataset.gameEditControls = 'true';
  card.innerHTML = `
    <h3>Add or edit a game</h3>
    <p data-game-edit-message>Add a new record, or reopen an existing games.json record and update it without creating a duplicate.</p>
    <div class="publisher-grid publisher-grid--2">
      <label>Game action
        <select data-game-edit-mode>
          <option value="create">Add a new game</option>
          <option value="edit">Edit an existing game</option>
        </select>
      </label>
      <label data-game-edit-search-wrap hidden>Find existing game
        <input type="search" data-game-edit-search placeholder="Type a title or slug" autocomplete="off" />
      </label>
      <label data-game-edit-select-wrap hidden>Existing game
        <select data-game-edit-select><option value="">Select a game…</option></select>
      </label>
      <button type="button" class="ccg-btn ccg-btn--secondary" data-game-edit-reload hidden>Reload selected game from GitHub</button>
    </div>`;
  form.insertAdjacentElement('beforebegin', card);

  const mode = card.querySelector('[data-game-edit-mode]');
  mode?.addEventListener('change', () => setGameMode(mode.value));
  card.querySelector('[data-game-edit-search]')?.addEventListener('input', (event) => renderGameOptions(event.currentTarget.value));
  card.querySelector('[data-game-edit-select]')?.addEventListener('change', (event) => {
    const game = recoveryState.games.find((item) => String(item?.slug || '') === String(event.currentTarget.value || ''));
    if (game) loadExistingGame(game);
    else { recoveryState.originalGame = null; notifyEditSelection(); }
  });
  card.querySelector('[data-game-edit-reload]')?.addEventListener('click', () => void reloadSelectedGame());
  document.querySelector('[data-action="reset-game"]')?.addEventListener('click', () => {
    if (mode) mode.value = 'create';
    setGameMode('create');
  });
}

function installGameSubmitGuard(form) {
  form.addEventListener('submit', (event) => {
    if (recoveryState.monitorBusy || recoveryState.retryBusy || recoveryState.editBusy || recoveryState.reloadBusy || recoveryState.resumeBusy || mainPublisherBusy()) {
      event.preventDefault();
      event.stopImmediatePropagation();
      renderGameValidation(['A saved game is being monitored. Use the Status tab to follow its release before submitting another game.']);
      return;
    }
    if (recoveryState.mode === 'edit') {
      event.preventDefault();
      event.stopImmediatePropagation();
      recoveryState.editBusy = true; setRecoveryConnectionLocked(true);
      void ccgUpdateExistingGame(recoveryState.originalGame).finally(() => { recoveryState.editBusy = false; setRecoveryConnectionLocked(false); });
      return;
    }

    const words = wordCount(gameValue('description'));
    if (words < SOURCE_MIN_WORDS) {
      event.preventDefault();
      event.stopImmediatePropagation();
      renderGameValidation([
        `Description must contain at least ${SOURCE_MIN_WORDS} words so publishing can continue if YouTube metadata is temporarily unavailable. Current count: ${words}.`
      ]);
      return;
    }

    const videoId = normalizeYoutubeId(gameValue('videoId'));
    const currentStatus = String(document.querySelector('[data-video-status="game"]')?.textContent || '');
    if (videoId && !currentStatus.includes('Verified YouTube metadata')) {
      setRecoveryMessage(`YouTube ID ${videoId} is not currently verified. The source description is long enough to provide the archive fallback, so the game can still be published safely.`, false);
    }
  }, { capture: true });
}

function installRecoveryControls() {
  const pipeline = document.querySelector('[data-panel="status"] [data-pipeline]');
  if (!pipeline || document.querySelector('[data-publisher-recovery]')) return;

  const card = document.createElement('div');
  card.className = 'publisher-card publisher-card--subtle';
  card.dataset.publisherRecovery = 'true';
  card.innerHTML = `
    <h3>Publication recovery</h3>
    <p data-publisher-recovery-message>No recent game publication is stored in this browser.</p>
    <div class="publisher-header-actions">
      <button class="ccg-btn ccg-btn--secondary" type="button" data-action="resume-game-publication">Resume last publication</button>
      <button class="ccg-btn ccg-btn--secondary" type="button" data-action="retry-games-publishing">Retry game publishing on current main</button>
    </div>
    <small>A retry is allowed only for a traceable failed build after verifying that no game page, active publishing run or unresolved output PR already exists. It never creates another game record.</small>`;
  pipeline.insertAdjacentElement('beforebegin', card);

  card.querySelector('[data-action="resume-game-publication"]')?.addEventListener('click', () => void resumeStoredPublication());
  card.querySelector('[data-action="retry-games-publishing"]')?.addEventListener('click', () => void retryCurrentGamesPublishing());
}

function installPublicationPersistence(logNode) {
  let lastHandledTransitionIndex = -1;
  const reconcile = () => {
    const text = String(logNode.textContent || '');
    const starts = [...text.matchAll(/Preparing new game:\s*(.+?)\s*\(([^)]+)\)/g)];
    const sourceMatches = [...text.matchAll(/Source commit created:\s*([0-9a-f]{40})/gi)];
    const latestStart = starts.at(-1);
    const latestCommit = sourceMatches.at(-1);
    const latestOtherStart = Math.max(text.lastIndexOf('Preparing game update:'), text.lastIndexOf('Preparing new feature:'),
      text.lastIndexOf('Preparing feature update:'), text.lastIndexOf('Preparing Zzap!64 award year:'));
    const sourceSha = latestCommit?.[1] || '';

    // Never associate an old game's commit with a new form submission.
    if (latestStart && latestStart.index > latestOtherStart && sourceSha && latestCommit.index > latestStart.index) {
      const current = readStoredJob();
      if (!current || current.sourceSha !== sourceSha) {
        saveStoredJob({
          title: latestStart[1],
          slug: latestStart[2],
          videoId: normalizeYoutubeId(gameValue('videoId')),
          sourceSha,
          branch: currentBranch(),
          status: 'pending',
          updatedAt: new Date().toISOString()
        });
      }
    }

    const transition = latestPublicationLogTransition(text);
    if (!transition) lastHandledTransitionIndex = -1;
    else if (transition.index !== lastHandledTransitionIndex && (transition.status!=='live'||hasVerifiedGameReceipt(readStoredJob()))) {
      lastHandledTransitionIndex = transition.index;
      updateStoredJob({
        status: transition.status,
        recoveryMessage: '',
        updatedAt: new Date().toISOString()
      });
    }
    if (!nonGamePublisherBusy() && /YouTube did not provide verified metadata for\s+[A-Za-z0-9_-]{11}/i.test(text)) {
      setPublisherPipelineStep('metadata', 'running', 'Unavailable / withheld');
    }
    updateRecoveryCard();
  };

  const observer = new MutationObserver(reconcile);
  observer.observe(logNode, { childList: true, subtree: true, characterData: true });
  reconcile();
}

async function refreshEditableGames() {
  try {
    const response = await fetch(`/games/games.json?publisher_edit=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = await response.json();
    recoveryState.games = Array.isArray(payload) ? payload : [];
    renderGameOptions('');
  } catch (error) {
    setEditMessage(`Existing games could not be loaded: ${error.message}`);
  }
}

export function getExistingGameDraftBaseline() {
  const original = recoveryState.originalGame;
  return recoveryState.mode === 'edit' && original?.slug === document.querySelector('[data-game-edit-select]')?.value ? original : null;
}

function notifyEditSelection() {
  document.dispatchEvent(new Event('ccg:game-edit-selection'));
}

function setGameMode(value) {
  recoveryState.mode = value === 'edit' ? 'edit' : 'create';
  const editing = recoveryState.mode === 'edit';
  recoveryState.originalGame = null;
  const select = document.querySelector('[data-game-edit-select]');
  if (select) select.value = '';
  document.querySelector('[data-game-edit-reload]')?.toggleAttribute('hidden', !editing);
  document.querySelector('[data-game-edit-search-wrap]')?.toggleAttribute('hidden', !editing);
  document.querySelector('[data-game-edit-select-wrap]')?.toggleAttribute('hidden', !editing);
  const button = document.querySelector('[data-publish-game]');
  if (button) button.textContent = editing ? 'Update Game' : 'Publish Game';
  if (!editing) {
    recoveryState.originalGame = null;
    setEditMessage('Add a new record, or choose “Edit an existing game” to reopen a saved games.json record.');
  } else {
    setEditMessage('Choose a saved game. Updating replaces that source record and runs the publishing chain without creating a duplicate.');
  }
  notifyEditSelection();
}

function renderGameOptions(filterValue) {
  const select = document.querySelector('[data-game-edit-select]');
  if (!select) return;
  const filter = String(filterValue || '').trim().toLowerCase();
  const selected = select.value;
  const games = recoveryState.games
    .filter((game) => game?.slug === selected || !filter || [game?.title, game?.slug, game?.id, game?.system].some((value) => String(value || '').toLowerCase().includes(filter)))
    .sort((a, b) => String(a?.title || '').localeCompare(String(b?.title || ''), 'en-GB', { numeric: true }));
  select.innerHTML = '<option value="">Select a game…</option>';
  games.forEach((game) => {
    const option = document.createElement('option');
    option.value = String(game?.slug || '');
    option.textContent = `${game?.title || game?.slug} · ${game?.system || ''} · ${game?.year || ''}`;
    select.appendChild(option);
  });
  if (games.some((game) => game?.slug === selected)) select.value = selected;
}

function loadExistingGame(game) {
  // Files from a prior game must never be uploaded against the new selection.
  for (const selector of ['[data-game-thumbnail-file]', '[data-game-box3d-file]']) {
    const input = document.querySelector(selector);
    if (input) { input.value = ''; input.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  recoveryState.originalGame = clone(game);
  recoveryState.originalLemonValue = Array.isArray(game?.lemon) ? String(game.lemon[0] || '') : '';
  recoveryState.originalZzapValue = Array.isArray(game?.zzap) ? String(game.zzap[0] || '') : '';

  const values = {
    title: game?.title,
    system: game?.system,
    year: game?.year,
    ccg_rating: game?.ccg_rating ?? 6,
    slug: game?.slug,
    id: game?.id,
    description: game?.description,
    videoId: game?.videoid || game?.videoId,
    youtubeUrl: (game?.videoid || game?.videoId) ? `https://www.youtube.com/watch?v=${game.videoid || game.videoId}` : '',
    thumbnail: game?.thumbnail,
    pdf: game?.pdf,
    lemonUrl: recoveryState.originalLemonValue,
    zzapUrl: recoveryState.originalZzapValue,
    downloadStatus: game?.download_status,
    disk: Array.isArray(game?.disk) ? game.disk.join('\n') : '',
    publisher: Array.isArray(game?.credits?.publisher) ? game.credits.publisher.join(', ') : '',
    developer: game?.developer || game?.credits?.developer,
    coder: Array.isArray(game?.credits?.coder) ? game.credits.coder.join(', ') : '',
    graphics: Array.isArray(game?.credits?.graphics) ? game.credits.graphics.join(', ') : '',
    musician: Array.isArray(game?.credits?.musician) ? game.credits.musician.join(', ') : '',
    producer: game?.credits?.producer,
    reReleaser: Array.isArray(game?.credits?.re_releaser) ? game.credits.re_releaser.join(', ') : '',
    ccg_rating_reason: game?.ccg_rating_reason
  };
  Object.entries(values).forEach(([name, value]) => setGameValue(name, value ?? ''));
  applyChipSelections('[data-game-genres]', game?.genres || []);
  applyChipSelections('[data-game-collections]', game?.collections || []);
  for (const name of ['id', 'description']) document.querySelector(`[data-game-field="${name}"]`)?.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('[data-game-field="slug"]')?.dispatchEvent(new Event('input', { bubbles: true }));
  document.querySelector('[data-game-field="videoId"]')?.dispatchEvent(new Event('input', { bubbles: true }));
  setEditMessage(`Editing ${game?.title || game?.slug}. Save with “Update Game”.`);
  renderGameValidation([]);
  notifyEditSelection();
}

function applyChipSelections(selector, values) {
  const baseline = recoveryState.originalGame;
  const wanted = new Set((Array.isArray(values) ? values : []).map(String));
  let attempt = 0;
  const apply = () => {
    if (baseline !== recoveryState.originalGame) return;
    const inputs = Array.from(document.querySelectorAll(`${selector} input[type="checkbox"]`));
    if (!inputs.length && attempt < 20) {
      attempt += 1;
      setTimeout(apply, 150);
      return;
    }
    inputs.forEach((input) => { input.checked = wanted.has(input.value); });
  };
  apply();
}

async function reloadSelectedGame() {
  if (recoveryState.editBusy || recoveryState.reloadBusy) return;
  const select = document.querySelector('[data-game-edit-select]');
  const slug = String(select?.value || '');
  const baseline = getExistingGameDraftBaseline();
  if (!slug || !baseline) return setEditMessage('Choose a game before reloading.');
  if (!window.confirm('Reload this game from GitHub? Unsaved fields and selected artwork will be discarded.')) return;
  const version = recoveryState.editVersion;
  const button = document.querySelector('[data-game-edit-reload]');
  recoveryState.reloadBusy = true;
  if (button) button.disabled = true;
  try {
    const config = getGithubConfig();
    const base = await readPublishingHead(endpoint => githubRequest(config, endpoint), config.branch);
    const source = await fetchGithubJsonFile({ ...config, branch: base }, SOURCE_PATH);
    if (!Array.isArray(source.data)) throw new Error('GitHub returned invalid game data.');
    const game = source.data.find(item => item?.slug === slug);
    if (!game) throw new Error('This game no longer exists on the configured branch.');
    if (getExistingGameDraftBaseline() !== baseline || recoveryState.editVersion !== version) {
      setEditMessage('Reload ignored because the selection or form changed. Your newer edits were retained.');
      return;
    }
    recoveryState.games = source.data;
    loadExistingGame(game);
    setEditMessage(`Loaded ${game.title || slug} from GitHub revision ${base.slice(0, 8)}. Review the fields before updating.`);
  } catch (error) {
    setEditMessage(`Could not reload the game: ${error.message}`);
  } finally {
    recoveryState.reloadBusy = false;
    if (button) button.disabled = false;
  }
}

async function resumeStoredPublication() {
  if (mainPublisherBusy() || isGamePublisherBusy()) return;
  recoveryState.resumeBusy = true; setRecoveryConnectionLocked(true);
  try { await resumeStoredPublicationInternal(); }
  finally { recoveryState.resumeBusy = false; setRecoveryConnectionLocked(false); }
}

async function resumeStoredPublicationInternal() {
  const job = reconcileStoredLiveFlag(readStoredJob());
  if (!job?.sourceSha) {
    setRecoveryMessage('No saved source commit is available in this browser. Recovery requires the original committed game record; do not add it again.', true);
    return;
  }
  if (job.intake && job.status !== 'live') return resumeGameIntake(job);
  if (job.status === 'live') {
    setPublisherPipelineStep('live', 'ok', 'Verified live');
    setRecoveryMessage(`The saved game ${job.title || job.slug} is already confirmed live. No rebuilding is necessary.`, false);
    await refreshEnrichmentStatus(job);
    return;
  }
  try {
    const config = getGithubConfig();
    // A closed browser can miss the successful merge and deployment. Verify
    // the actual canonical page and exact saved revision before replaying old
    // failed-run status.
    await refreshStoredLivePublication(job, config);
    if (readStoredJob()?.status === 'live') {
      setRecoveryMessage(`The saved game ${job.title || job.slug} has already been published. No rebuild is necessary.`, false);
      return;
    }
    activateStatusTab();
    setPublisherPipelineStep('source', 'ok', 'Source saved');
    await monitorPublication(config, job);
  } catch (error) {
    setRecoveryMessage(error.message, true);
  }
}

async function retryCurrentGamesPublishing() {
  if (mainPublisherBusy() || isGamePublisherBusy()) return;
  const saved = readStoredJob();
  if (saved?.intake && saved.status !== 'live') return resumeGameIntake(saved, true);
  recoveryState.retryBusy = true; setRecoveryConnectionLocked(true);
  const button = document.querySelector('[data-action="retry-games-publishing"]');
  try {
    const config = getGithubConfig();
    setButtonBusy(button, true, 'Checking existing publication…');
    activateStatusTab();
    const decision = await preflightGamePublishingRetry(config, readStoredJob());
    if (!decision.allow) {
      writePublisherLog(`Publishing retry avoided: ${decision.message}`);
      setRecoveryMessage(decision.message, false);
      return;
    }
    resetPipeline();
    setPublisherPipelineStep('source', 'ok', 'Already saved');
    ['metadata', 'pages', 'library', 'sitemaps', 'validation'].forEach((step) => setPublisherPipelineStep(step, 'running', 'Retry queued'));
    setPublisherPipelineStep('live', 'running', 'Waiting');
    const startedAt = Date.now();
    await githubRequest(config, '/actions/workflows/games-publishing.yml/dispatches', { method: 'POST', body: { ref: config.branch } });
    writePublisherLog('Verified failed source rebuild re-dispatched. The existing games.json record is reused without creating another game.');
    const run = await waitForDispatchedRun(config, startedAt);
    await monitorWorkflowRun(config, run.id, readStoredJob());
  } catch (error) {
    writePublisherLog(`Publishing recovery could not be safely started: ${error.message}`, true);
    setRecoveryMessage(`Recovery preflight failed: ${error.message}. No new game record was created.`, true);
  } finally {
    recoveryState.retryBusy = false; setRecoveryConnectionLocked(false);
    setButtonBusy(button, false, 'Retry game publishing on current main');
  }
}

async function preflightGamePublishingRetry(config, job) {
  if (!job?.sourceSha || !job?.slug) {
    return decideGamePublishingRetry({ branch: config.branch, job });
  }
  if (!isProduction(config)) return {allow:false,message:'Retry is restricted to production main.'};
  const [source, runsPayload, generatedPageExists] = await Promise.all([
    fetchGithubJsonFile(config, SOURCE_PATH),
    githubRequest(config, '/actions/workflows/games-publishing.yml/runs?branch=main&per_page=100'),
    githubFileExists(config, `games/${job.slug}/index.html`)
  ]);
  const record = Array.isArray(source.data) ? source.data.find((item) =>
    String(item?.slug || '') === job.slug &&
    (!job.videoId || String(item?.videoid || '') === job.videoId)
  ) : null;
  const runs = Array.isArray(runsPayload?.workflow_runs) ? runsPayload.workflow_runs : null;
  const sourceRun = selectSourceWorkflowRun(runs, job.sourceSha);
  const generatedPr = sourceRun ? await lookupGeneratedOutputPr(config, sourceRun) : null;
  return decideGamePublishingRetry({
    branch: config.branch, job, runs,
    sourceExists: Boolean(record),
    generatedPageExists,
    generatedPr
  });
}

async function monitorPublication(config, job) {
  if (recoveryState.monitorBusy || !job?.sourceSha) return;
  recoveryState.monitorBusy = true;
  try {
    ['metadata', 'pages', 'library', 'sitemaps', 'validation'].forEach((step) => setPublisherPipelineStep(step, 'running', 'Checking'));
    setPublisherPipelineStep('live', 'running', 'Waiting');
    const run = await waitForWorkflowBySha(config, job.sourceSha);
    await monitorWorkflowRun(config, run.id, job);
  } catch (error) {
    if (readStoredJob()?.status !== 'live') {
      updateStoredJob({ status: 'failed', recoveryMessage: `Publication check failed: ${error.message}`, updatedAt: new Date().toISOString() });
      setRecoveryMessage(`Publication check failed: ${error.message}`, true);
    }
  } finally {
    recoveryState.monitorBusy = false;
    updateRecoveryCard();
  }
}

async function monitorWorkflowRun(config, runId, job) {
  const run = await waitForRunCompletion(config, runId);
  // Deployment may have finished in another tab while GitHub status was
  // being polled. Never replace verified live state with an older failure.
  if (!isCurrentPublication(job, readStoredJob()) || readStoredJob().status === 'live') return;
  const payload = await githubRequest(config, `/actions/runs/${runId}/jobs?per_page=100`);
  if (!isCurrentPublication(job, readStoredJob())) return;
  const steps = (payload?.jobs || []).flatMap((item) => item?.steps || []);
  const metadata = steps.find((step) => step?.name === 'Sync verified YouTube metadata');
  const publish = steps.find((step) => step?.name === 'Run authoritative publishing command');
  const canonical = steps.find((step) => step?.name === 'Confirm generated public HTML is canonical');
  const diff = steps.find((step) => step?.name === 'Verify generated publishing diff');
  const protectedFiles = steps.find((step) => step?.name === 'Confirm protected files are unchanged');

  if (metadata?.conclusion === 'success') {
    const verified = job?.videoId ? await fetchVerifiedVideo(job.videoId) : null;
    if (!isCurrentPublication(job, readStoredJob())) return;
    setPublisherPipelineStep('metadata', verified ? 'ok' : 'running', verified ? 'Verified' : 'Enrichment pending');
  } else {
    setPublisherPipelineStep('metadata', 'running', 'Enrichment pending');
  }

  if (publish?.conclusion === 'failure') {
    setPublisherPipelineStep('pages', 'error', 'Build failed');
    setLaterStagesNotConfirmed();
    setPublisherPipelineStep('live', 'running', 'Source saved');
    updateStoredJob({ status: 'failed', runId, updatedAt: new Date().toISOString() });
    setRecoveryMessage('Source is saved. The authoritative publishing command failed. Check the GitHub Actions log for the build step before retrying.', true);
    return;
  }

  if (publish?.conclusion === 'success') {
    setPublisherPipelineStep('pages', 'ok', 'Generated');
    setPublisherPipelineStep('library', 'ok', 'Updated');
    setPublisherPipelineStep('sitemaps', 'ok', 'Updated');
  }

  const validationPassed = [canonical, diff, protectedFiles].every((step) => step?.conclusion === 'success');
  setPublisherPipelineStep('validation', validationPassed ? 'ok' : 'running', validationPassed ? 'Passed' : 'Not confirmed');

  if (run.conclusion !== 'success') {
    const failedStep = steps.find((step) => step?.conclusion === 'failure');
    let generatedPr = null;
    if (failedStep?.name === GENERATED_OUTPUT_STEP) {
      try { generatedPr = await lookupGeneratedOutputPr(config, run); }
      catch (_error) { /* Unknown merge state must not be guessed. */ }
    }
    if (!isCurrentPublication(job, readStoredJob())) return;
    const diagnosis = classifyGeneratedOutputFailure({
      failedStep: failedStep?.name || '',
      pullRequest: generatedPr,
      runId
    });
    updateStoredJob({
      status: diagnosis.status,
      runId,
      recoveryMessage: diagnosis.message,
      reviewUrl: generatedPr?.html_url || '',
      updatedAt: new Date().toISOString()
    });
    setPublisherPipelineStep(diagnosis.stage, 'error', diagnosis.label);
    if (diagnosis.stage !== 'live') {
      setPublisherPipelineStep('live', 'running', 'Not confirmed');
    }
    setRecoveryMessage(diagnosis.message, true);
    return;
  }

  updateStoredJob({ status: 'published', runId, updatedAt: new Date().toISOString() });
  if (job?.slug) {
    const live = await waitForLiveUrl(`${SITE_ORIGIN}/games/${job.slug}/`, config, job);
    if (!isCurrentPublication(job, readStoredJob())) return;
    setPublisherPipelineStep('live', live ? 'ok' : 'running', live ? 'Live' : 'Deploy pending');
    if (live) updateStoredJob({ status: 'live', updatedAt: new Date().toISOString() });
  } else {
    setPublisherPipelineStep('live', 'running', 'Check live site');
  }
  setRecoveryMessage(readStoredJob()?.status==='live'?'Build complete. Exact source, artwork and live page verified.':'Build complete. Exact source, artwork and public deployment remain unconfirmed.', false);
  if (job?.slug && readStoredJob()?.status === 'live') await refreshEnrichmentStatus(job);
}

async function lookupGeneratedOutputPr(config, run) {
  const attempt = Number.isSafeInteger(run?.run_attempt) && run.run_attempt > 0 ? run.run_attempt : 1;
  const branch = `automation/games-publishing-${run.id}-${attempt}`;
  const head = `${config.owner}:${branch}`;
  const result = await githubRequest(config, `/pulls?state=all&head=${encodeURIComponent(head)}&per_page=10`);
  return Array.isArray(result) ? result.find((pr) => pr?.head?.ref === branch) || null : null;
}

async function waitForWorkflowBySha(config, sourceSha) {
  const started = Date.now();
  while (Date.now() - started < WORKFLOW_TIMEOUT_MS) {
    const payload = await githubRequest(config, `/actions/workflows/games-publishing.yml/runs?branch=${encodeURIComponent(config.branch)}&per_page=30`);
    const run = (payload?.workflow_runs || []).find((item) => item?.head_sha === sourceSha);
    if (run) return run;
    await sleep(WORKFLOW_POLL_MS);
  }
  throw new Error(`Reliable Games Publishing was not found for source ${sourceSha.slice(0, 8)}. Check GitHub Actions before attempting another publication.`);
}

async function waitForDispatchedRun(config, startedAt) {
  const started = Date.now();
  while (Date.now() - started < WORKFLOW_TIMEOUT_MS) {
    const payload = await githubRequest(config, `/actions/workflows/games-publishing.yml/runs?branch=${encodeURIComponent(config.branch)}&event=workflow_dispatch&per_page=20`);
    const run = (payload?.workflow_runs || []).find((item) => new Date(item?.created_at || 0).getTime() >= startedAt - 5000);
    if (run) return run;
    await sleep(WORKFLOW_POLL_MS);
  }
  throw new Error('The requested Reliable Games Publishing run could not be located. Check GitHub Actions before starting another run.');
}

async function waitForRunCompletion(config, runId) {
  const started = Date.now();
  while (Date.now() - started < WORKFLOW_TIMEOUT_MS) {
    const run = await githubRequest(config, `/actions/runs/${runId}`);
    if (run?.status === 'completed') return run;
    // Report the lengthy, legitimate independent-review stage as pending.
    if (Date.now() - started > 60000 && Date.now() - started < WORKFLOW_TIMEOUT_MS) {
      try {
        const payload = await githubRequest(config, `/actions/runs/${runId}/jobs?per_page=100`);
        const steps = (payload?.jobs || []).flatMap((item) => item?.steps || []);
        if (steps.some((step) => step.name === 'Open and merge generated output pull request' && step.status === 'in_progress')) {
          setPublisherPipelineStep('pages', 'ok', 'Generated');
          setPublisherPipelineStep('validation', 'running', 'Independent review');
          setPublisherPipelineStep('live', 'running', 'Awaiting merge');
          setRecoveryMessage('Page generation completed. Independent validation and Codex review are running; the game has not deployed yet.', false);
          updateStoredJob({ status: 'awaiting-review', runId, updatedAt: new Date().toISOString() });
        }
      } catch (_error) {
        // A status lookup should not fail an otherwise healthy publishing run.
      }
    }
    await sleep(WORKFLOW_POLL_MS);
  }
  throw new Error('Reliable Games Publishing is still pending after 75 minutes. Check the GitHub Actions run; the saved game record must not be submitted again.');
}

async function fetchVerifiedVideo(videoId) {
  try {
    const response = await fetch(`/data/video-metadata.json?publisher_recovery=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) return null;
    return (await response.json())?.videos?.[videoId] || null;
  } catch (_error) {
    return null;
  }
}

async function verifyCanonicalLiveGame(slug, config = null, job = null) {
  if (!job?.sourceSha || !config || !isProduction(config)) return false;
  if(job.slug!==slug||!verifyExactGameReceipt)return false;
  return verifyExactGameReceipt(job,config);
}

async function waitForLiveUrl(url, config = null, job = null) {
  const match = String(url || '').match(/\/games\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?(?:\?|$)/);
  if (!match) return false;
  for (let attempt = 0; attempt < 8; attempt += 1) {
    try {
      if (await verifyCanonicalLiveGame(match[1], config, job)) return true;
    } catch (_error) {
      // Deployment may still be catching up.
    }
    await sleep(5000);
  }
  return false;
}

async function refreshStoredLivePublication(job, config = null) {
  if (!job?.slug || job.status === 'live') return;
  try {
    if (!(await verifyCanonicalLiveGame(job.slug, config, job))) return;
    const current = readStoredJob();
    if (!current || current.slug !== job.slug || current.sourceSha !== job.sourceSha) return;
    updateStoredJob({ status: 'live', recoveryMessage: '', updatedAt: new Date().toISOString() });
    if (!nonGamePublisherBusy()) {
      setPublisherPipelineStep('pages', 'ok', 'Deployed');
      setPublisherPipelineStep('live', 'ok', 'Verified live');
    }
    writePublisherLog(`Exact source, artwork and live game page confirmed from a previously saved publication: ${SITE_ORIGIN}/games/${job.slug}/`);
    await refreshEnrichmentStatus(job);
  } catch (_error) {
    // A temporary network error must not erase the original recovery state.
  }
}

function hasVerifiedGameReceipt(job) {
  try {
    const config=getGithubConfig(),row=sourceReceipts(config).get('game-edit',job?.slug);
    return isProduction(config)&&row?.sourceSha===job?.sourceSha&&row?.status==='live';
  }catch{return false;}
}
function reconcileStoredLiveFlag(job) {
  // A pre-upgrade cached canonical-only flag is not receipt evidence.
  if(job?.status==='live'&&!hasVerifiedGameReceipt(job)){
    updateStoredJob({status:'published',recoveryMessage:'The saved canonical page still needs exact source and artwork verification.',updatedAt:new Date().toISOString()});
    return readStoredJob();
  }
  return job;
}
function restoreStoredPublication() {
  const job = reconcileStoredLiveFlag(readStoredJob());
  updateRecoveryCard();
  if (!job?.sourceSha) return;
  setPublisherPipelineStep('source', 'ok', 'Source saved');
  if (job.status === 'failed') {
    setPublisherPipelineStep('pages', 'error', 'Previous build failed');
    setLaterStagesNotConfirmed();
  }
  if (job.status === 'live') {
    setPublisherPipelineStep('live', 'ok', 'Verified live');
    void refreshEnrichmentStatus(job);
  }
  else {
    let config = null;
    try { config = getGithubConfig(); } catch (_error) { /* token may not be hydrated yet */ }
    if (config) void refreshStoredLivePublication(job, config);
  }
}

function updateRecoveryCard() {
  const message = storedPublicationMessage(readStoredJob());
  let suffix='';
  try { if(!readStoredJob() && localStorage.getItem(STORAGE_KEY)) suffix=' An older unscoped browser job was retained; inspect its original GitHub source manually. It will not be dispatched automatically.'; }catch{}
  setRecoveryMessage(message.text+suffix, message.error);
}

function scopedJobKey() {
  return STORAGE_KEY + ':' + publisherScope(publisherAccount(),{
    owner:String(document.querySelector('[data-github-owner]')?.value||DEFAULT_OWNER).trim(),
    repo:String(document.querySelector('[data-github-repo]')?.value||DEFAULT_REPO).trim(),branch:currentBranch()
  });
}
function saveStoredJob(job,required=false) {
  try {
    const key=scopedJobKey();
    localStorage.setItem(key,JSON.stringify(job));
    if(job?.intake && job.sourceSha) localStorage.setItem(key+job.sourceSha,JSON.stringify(job));
    if(required && readStoredJob()?.sourceSha!==job.sourceSha)throw new Error('Scoped recovery write could not be verified.');
  } catch(error){if(required)throw error;}
  updateRecoveryCard();
}
function updateStoredJob(patch) {
  const current=readStoredJob();
  if(current)saveStoredJob({...current,...patch});
}
function readStoredJob() {
  try { const raw=localStorage.getItem(scopedJobKey());return raw?JSON.parse(raw):null; }
  catch { return null; }
}
function readSavedIntakeJob(sha) {
  try { const raw=localStorage.getItem(scopedJobKey()+sha);return raw?JSON.parse(raw):null; }catch{return null;}
}
function getGithubConfig() {
  const config = {
    owner: String(document.querySelector('[data-github-owner]')?.value || DEFAULT_OWNER).trim() || DEFAULT_OWNER,
    repo: String(document.querySelector('[data-github-repo]')?.value || DEFAULT_REPO).trim() || DEFAULT_REPO,
    branch: currentBranch(),
    token: String(document.querySelector('[data-github-token]')?.value || '').trim()
  };
  if (!config.token) throw new Error('Open “GitHub publishing connection” and enter the repository token first.');
  return config;
}

async function fetchGithubJsonFile(config, path) {
  const metadata = await githubRequest(config, `/contents/${encodePath(path)}?ref=${encodeURIComponent(config.branch)}`);
  const payload=await resolveReceiptContent(endpoint=>githubRequest(config,endpoint),metadata,path);
  return { data: JSON.parse(decodeBase64Utf8(payload.content)), sha: payload.sha };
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

async function githubRequest(config, endpoint, options = {}) {
  const method = options.method || 'GET';
  const response = await fetch(`https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}${endpoint}`, {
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

function setPublisherPipelineStep(step, state, text) {
  const node = document.querySelector(`[data-pipeline-step="${step}"]`);
  if (!node) return;
  node.classList.remove('is-running', 'is-ok', 'is-error');
  if (state === 'running') node.classList.add('is-running');
  if (state === 'ok') node.classList.add('is-ok');
  if (state === 'error') node.classList.add('is-error');
  const status = node.querySelector('b');
  if (status) status.textContent = text;
}

function resetPipeline() {
  document.querySelectorAll('[data-pipeline-step]').forEach((node) => {
    node.classList.remove('is-running', 'is-ok', 'is-error');
    const status = node.querySelector('b');
    if (status) status.textContent = 'Waiting';
  });
}

function activateStatusTab() {
  document.querySelector('[data-tab="status"]')?.click();
}

function writePublisherLog(message, isError = false) {
  const node = document.querySelector('[data-publisher-log]');
  if (!node) return;
  const current = node.textContent === 'No publishing job has been started in this session.' ? '' : node.textContent;
  const prefix = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  node.textContent = `${current}${current ? '\n' : ''}[${prefix}] ${isError ? 'ERROR: ' : ''}${message}`;
  node.scrollTop = node.scrollHeight;
}

function renderGameValidation(errors) {
  const node = document.querySelector('[data-game-validation]');
  if (!node) return;
  node.hidden = false;
  node.classList.toggle('is-ok', !errors.length);
  node.innerHTML = errors.length
    ? `<strong>Fix these items before publishing:</strong><ul>${errors.map((error) => `<li>${escapeHtml(error)}</li>`).join('')}</ul>`
    : '<strong>Validation passed.</strong>';
}

function setEditMessage(message) {
  const node = document.querySelector('[data-game-edit-message]');
  if (node) node.textContent = message;
}

function setRecoveryMessage(message, isError) {
  const node = document.querySelector('[data-publisher-recovery-message]');
  if (!node) return;
  node.textContent = message;
  node.classList.toggle('is-error', Boolean(isError));
}

function setButtonBusy(button, busy, label) {
  if (!button) return;
  button.disabled = busy;
  button.textContent = label;
}

function gameValue(name) {
  return String(document.querySelector(`[data-game-field="${name}"]`)?.value || '').trim();
}

function setGameValue(name, value) {
  const node = document.querySelector(`[data-game-field="${name}"]`);
  if (node) node.value = value ?? '';
}

function checkedValues(selector) {
  return Array.from(document.querySelectorAll(`${selector} input:checked`)).map((input) => input.value);
}

function currentBranch() {
  return String(document.querySelector('[data-github-branch]')?.value || DEFAULT_BRANCH).trim() || DEFAULT_BRANCH;
}

function wordCount(value) {
  return String(value || '').trim().split(/\s+/).filter(Boolean).length;
}

function normalizeYoutubeId(value) {
  const raw = String(value || '').trim().replace(/[?&].*$/, '');
  return /^[A-Za-z0-9_-]{11}$/.test(raw) ? raw : '';
}

function parseLines(value) {
  return String(value || '').split(/\r?\n/).map((item) => item.trim()).filter(Boolean);
}

function parseCommaList(value) {
  return String(value || '').split(/[\n,]/).map((item) => item.trim()).filter(Boolean);
}

function compareGames(a, b) {
  const left = String(a?.sorttitle || a?.title || a?.slug || a?.id || '').toLowerCase();
  const right = String(b?.sorttitle || b?.title || b?.slug || b?.id || '').toLowerCase();
  return left.localeCompare(right, 'en', { numeric: true, sensitivity: 'base' });
}

function isHttpUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch (_error) {
    return false;
  }
}

function clone(value) {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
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
  const binary = atob(String(value || '').replace(/\s+/g, ''));
  return new TextDecoder().decode(Uint8Array.from(binary, (char) => char.charCodeAt(0)));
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
