// Browser-local drafts: only approved content fields, no credentials, files or publishing authority.
const SCHEMA = Object.freeze({
  game: ['title','system','year','ccg_rating','slug','id','description','youtubeUrl','videoId','thumbnail','pdf','lemonUrl','downloadStatus','disk','publisher','developer','coder','graphics','musician','producer','reReleaser','ccg_rating_reason'],
  feature: ['type','title','slug','membersOnly','youtubeUrl','youtubeId','summary','description','seoTitle','seoDescription','relatedSlugs','relatedGameSlugs'],
  zzap: ['year','records']
});
const MAX_BYTES = 120000;
const MAX_FIELD = 80000;
const DRAFT_VERSION = 1;
const keyFor = (userId, kind) => `ccg_publisher_draft_v1:${encodeURIComponent(userId)}:${kind}`;

function sanitize(kind, value) {
  if (!Object.hasOwn(SCHEMA, kind) || !value || typeof value !== 'object') return null;
  const fields = {};
  for (const field of SCHEMA[kind]) {
    const v = value.fields?.[field];
    if (field === 'membersOnly') {
      if (typeof v !== 'boolean') return null;
    } else if (typeof v !== 'string' || v.length > MAX_FIELD) return null;
    fields[field] = v;
  }
  const choices = {};
  if (kind === 'game') {
    for (const name of ['genres','collections']) {
      const list = value.choices?.[name];
      if (!Array.isArray(list) || list.length > 128 || list.some(v => typeof v !== 'string' || v.length > 256)) return null;
      choices[name] = [...new Set(list)];
    }
  }
  const result = { fields, choices };
  return JSON.stringify(result).length <= MAX_BYTES ? result : null;
}

const validDigest = value => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

function decode(raw, kind, edit = false) {
  try {
    const value = JSON.parse(raw);
    if (value?.version !== DRAFT_VERSION || value.kind !== kind || !Number.isFinite(value.savedAt)) return null;
    const data = sanitize(kind, value.data);
    if (edit && !validDigest(value.baselineDigest)) return null;
    return data ? { savedAt: value.savedAt, data, ...(edit ? { baselineDigest: value.baselineDigest } : {}) } : null;
  } catch { return null; }
}

/** Existing drafts must be explicitly restored or discarded before replacement. */
export function openDraftSlot({ storage, userId, kind, now = Date.now, gameSlug, featureIdentity, baselineDigest }) {
  if (!userId || !Object.hasOwn(SCHEMA, kind)) throw new Error('Invalid draft identity.');
  const edit = gameSlug !== undefined || featureIdentity !== undefined;
  const identity = kind === 'game' && featureIdentity === undefined && typeof gameSlug === 'string' && gameSlug.trim() ? gameSlug
    : kind === 'feature' && gameSlug === undefined && typeof featureIdentity === 'string' && /^(retro-specials|retro-events|amiga-demo-music):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(featureIdentity) ? featureIdentity : null;
  if (edit && (!identity || !validDigest(baselineDigest))) throw new Error('Invalid existing-record draft identity.');
  const key = keyFor(userId, kind) + (edit ? ':edit:' + encodeURIComponent(identity) : '');
  let expected = storage.getItem(key);
  let armed = expected === null;
  const current = () => storage.getItem(key);
  const check = () => {
    const latest = current();
    if (latest !== expected) { expected = latest; armed = false; throw new Error('Draft changed in another tab. Restore the latest draft or reload before saving.'); }
  };
  return {
    get saved() { return expected !== null; },
    get armed() { return armed; },
    get draft() { return decode(expected, kind, edit); },
    get stale() { return edit && expected !== null && this.draft?.baselineDigest !== baselineDigest; },
    pause() { armed = expected === null; },
    save(data) {
      if (!armed) return false;
      check();
      const clean = sanitize(kind, data);
      if (!clean) throw new Error('Draft contains unsupported data or exceeds the local size limit.');
      const value = JSON.stringify({ version: DRAFT_VERSION, kind, savedAt: now(), data: clean, ...(edit ? { baselineDigest } : {}) });
      storage.setItem(key, value);
      expected = value;
      return true;
    },
    restore() {
      expected = current();
      armed = false;
      const candidate = decode(expected, kind, edit);
      if (!candidate) throw new Error('No valid recoverable draft. Discard the invalid draft explicitly to start again.');
      if (edit && candidate.baselineDigest !== baselineDigest) throw new Error('The catalogue record changed since this edit was saved. View the saved edit and manually reapply only the intended changes; automatic restore is blocked.');
      // Caller arms only after all controls are successfully restored.
      return candidate;
    },
    resume() { check(); if (edit && expected !== null && this.stale) throw new Error('Cannot resume a stale edit draft.'); armed = true; },
    discard() { check(); storage.removeItem(key); expected = null; armed = true; }
  };
}

export function captureDraft(form, kind) {
  const fields = {};
  for (const name of SCHEMA[kind]) {
    const node = form.querySelector(`[data-${kind}-field="${name}"]`);
    fields[name] = name === 'membersOnly' ? Boolean(node?.checked) : String(node?.value ?? '');
  }
  const choices = {};
  if (kind === 'game') {
    for (const name of ['genres','collections']) {
      choices[name] = Array.from(form.querySelectorAll(`[data-game-${name}] input:checked`), node => node.value);
    }
  }
  return { fields, choices };
}

export function restoreDraft(form, kind, data) {
  const clean = sanitize(kind, data);
  if (!clean) throw new Error('Invalid draft.');
  // Validate the entire restore target before modifying the form.
  const fields = Object.entries(clean.fields).map(([name, value]) => {
    const node = form.querySelector(`[data-${kind}-field="${name}"]`);
    if (!node || (node.tagName === 'SELECT' && !Array.from(node.options).some(option => option.value === value))) {
      throw new Error(`The saved field "${name}" is no longer available. The original draft was retained.`);
    }
    return [node, value];
  });
  const choiceGroups = Object.entries(clean.choices).map(([name, values]) => {
    const nodes = Array.from(form.querySelectorAll(`[data-game-${name}] input`));
    if (values.some(value => !nodes.some(node => node.value === value))) {
      throw new Error(`Some saved ${name} are unavailable. Refresh catalogue data and try again; draft retained.`);
    }
    return [nodes, values];
  });
  for (const [node, value] of fields) {
    if (typeof value === 'boolean') node.checked = value; else node.value = value;
  }
  for (const [nodes, values] of choiceGroups) for (const node of nodes) node.checked = values.includes(node.value);
}

export function installPublisherDrafts({ userId, forms, onRestore, canUseGameDraft = () => true, gameMode, canUseFeatureDraft = () => true, featureMode }) {
  if (!userId) return;
  for (const [kind, form] of Object.entries(forms)) {
    if (!form) continue;
    const controls = form.querySelector('[data-publisher-draft]');
    const status = controls?.querySelector('[data-draft-status]');
    const restore = controls?.querySelector('[data-draft-restore]');
    const discard = controls?.querySelector('[data-draft-discard]');
    if (!status || !restore || !discard) continue;
    let slot;
    let pending = null;
    let timer;
    let fromEdit = false;
    const allowed = () => kind === 'game' ? canUseGameDraft() : kind === 'feature' ? canUseFeatureDraft() : true;
    const describe = message => {
      if (kind !== 'zzap') controls.hidden = !allowed();
      status.textContent = message;
      restore.disabled = !slot?.saved || !allowed();
      discard.disabled = !slot?.saved || !allowed();
    };
    const report = () => describe(!allowed()
      ? 'New-content drafts are separate from existing-record edits.'
      : slot.saved ? (slot.armed ? 'Draft saved locally. Artwork files must be selected again after reload.' : 'Saved draft available. Restore or discard it before starting another draft.')
      : 'New content is saved automatically in this browser as you type; files are not saved.');
    try { slot = openDraftSlot({ storage: window.localStorage, userId, kind }); }
    catch { describe('Browser storage is unavailable. Draft recovery is disabled; keep a separate copy of your content.'); continue; }
    const flush = () => {
      clearTimeout(timer);
      if (!pending) return;
      const data = pending; pending = null;
      try {
        if (slot.save(data)) report();
      } catch (error) { describe(error.message); }
    };
    const schedule = () => {
      // Existing field-automation listeners may finish in a microtask.
      queueMicrotask(() => {
        if (!allowed() || !slot.armed || fromEdit) return;
        pending = captureDraft(form, kind);
        clearTimeout(timer);
        timer = setTimeout(flush, 300);
      });
    };
    form.addEventListener('input', schedule);
    form.addEventListener('change', schedule);
    form.addEventListener('reset', () => {
      flush(); slot.pause(); fromEdit = false;
      report();
    });
    const mode = kind === 'game' ? gameMode : kind === 'feature' ? featureMode : null;
    mode?.addEventListener('change', () => {
      flush();
      if (!allowed()) fromEdit = true;
      else if (fromEdit) {
        describe('Reset the new-content form or restore its saved draft before automatic saving resumes.');
        return;
      }
      report();
    });
    window.addEventListener('pagehide', flush);
    restore.addEventListener('click', () => {
      if (!allowed() || !window.confirm('Restore saved content into this form? Unsaved fields and selected files will be replaced.')) return;
      flush();
      try {
        const draft = slot.restore();
        restoreDraft(form, kind, draft.data);
        for (const input of form.querySelectorAll('input[type="file"]')) {
          input.value = ''; input.dispatchEvent(new Event('change', { bubbles: true }));
        }
        onRestore(kind);
        slot.resume(); fromEdit = false;
        describe('Draft restored. Review the fields and reselect any artwork before publishing.');
      } catch (error) { describe(error.message); }
    });
    discard.addEventListener('click', () => {
      if (!allowed() || !window.confirm('Delete only the saved browser draft? The current form will remain unchanged.')) return;
      flush();
      try { slot.discard(); report(); } catch (error) { describe(error.message); }
    });
    report();
  }
}

// Canonicalise object keys, but preserve every value and array order, including
// non-editable catalogue metadata. Persist only its fingerprint, never the record.
function canonicalRecord(value) {
  if (Array.isArray(value)) return '[' + value.map(canonicalRecord).join(',') + ']';
  if (value !== null && typeof value === 'object') {
    return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonicalRecord(value[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}

export async function fingerprintGameBaseline(record) {
  if (!record?.slug || typeof record !== 'object') throw new Error('Choose an existing game first.');
  const bytes = new TextEncoder().encode(canonicalRecord(record));
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

/** Capture only the selected edit. Switching games flushes its captured snapshot,
 * never the newly loaded form; a changed source record requires manual reapplication. */
export function installExistingGameDrafts(options) { return installRecordDrafts({ ...options, kind: 'game' }); }
export function installExistingFeatureDrafts(options) { return installRecordDrafts({ ...options, kind: 'feature' }); }

function installRecordDrafts({ userId, form, getBaseline, onRestore, getDigest = fingerprintGameBaseline, kind }) {
  const isGame = kind === 'game';
  const noun = isGame ? 'game' : 'feature';
  if (!userId || !form) return;
  const panel = form.querySelector(`[data-existing-${kind}-draft]`);
  const status = panel?.querySelector('[data-edit-draft-status]');
  const restore = panel?.querySelector('[data-edit-draft-restore]');
  const view = panel?.querySelector('[data-edit-draft-view]');
  const discard = panel?.querySelector('[data-edit-draft-discard]');
  const savedText = panel?.querySelector('[data-edit-draft-text]');
  if (!status || !restore || !view || !discard || !savedText) return;
  let active = null, restoring = false;
  const describe = message => {
    const slot = active?.slot;
    status.textContent = message;
    restore.disabled = !slot?.saved || slot.stale || !slot.draft;
    view.disabled = !slot?.draft;
    discard.disabled = !slot?.saved;
  };
  const report = () => {
    const slot = active?.slot;
    if (!slot) return;
    if (slot.saved && !slot.draft) return describe('Saved edit is unreadable. Discard it explicitly to start again.');
    if (slot.saved && slot.stale) return describe(`This ${noun} changed since the saved edit. View the draft and reapply intended changes manually; automatic recovery is blocked.`);
    describe(slot.saved ? (slot.armed ? 'Edit saved locally. Artwork files are not saved.' : 'Saved edit available. Restore or discard it before autosaving another edit.')
      : `Changes to this ${noun} autosave locally.${isGame ? ' Artwork files are not saved.' : ''}`);
  };
  const flush = (context = active) => {
    if (!context) return;
    clearTimeout(context.timer);
    if (!context.pending || !context.slot) return;
    const data = context.pending; context.pending = null;
    try { if (context.slot.save(data) && context === active) report(); }
    catch (error) { if (context === active) describe(error.message); }
  };
  const activate = async () => {
    const baseline = getBaseline();
    if (baseline === (active?.baseline ?? null)) return;
    flush();
    const context = baseline ? { baseline, slot: null, pending: null, timer: null } : null;
    active = context;
    savedText.hidden = true; savedText.value = '';
    panel.hidden = !baseline;
    if (!context) return;
    describe(`Checking recovery for this ${noun}…`);
    try {
      const digest = await getDigest(baseline);
      // If you typed and switched while the hash was pending, retain that
      // captured edit, but do not touch the newly selected game's UI or slot.
      if (context !== active && !context.pending) return;
      context.slot = openDraftSlot({ storage: window.localStorage, userId, kind, ...(isGame ? { gameSlug: baseline.slug } : { featureIdentity: `${baseline.type}:${baseline.slug}` }), baselineDigest: digest });
      if (!context.slot.armed) context.pending = null;
      if (context === active) report();
      flush(context);
    } catch {
      if (context === active) describe('Browser storage or fingerprinting unavailable. Keep a separate copy of your edit.');
    }
  };
  const schedule = event => {
    const context = active;
    if (restoring || !context || context.baseline !== getBaseline() || (context.slot && !context.slot.armed)) return;
    if (!event.target?.matches?.(isGame ? '[data-game-field], [data-game-genres] input, [data-game-collections] input' : '[data-feature-field]')) return;
    context.pending = captureDraft(form, kind);
    clearTimeout(context.timer); context.timer = setTimeout(() => flush(context), 300);
  };
  form.addEventListener('input', schedule);
  form.addEventListener('change', schedule);
  form.addEventListener('reset', () => { flush(); active?.slot?.pause(); report(); });
  document.addEventListener(`ccg:${kind}-edit-selection`, () => void activate());
  window.addEventListener('pagehide', () => flush());
  restore.addEventListener('click', () => {
    const slot = active?.slot;
    if (!slot || active.baseline !== getBaseline() || !window.confirm(`Restore this ${noun}’s saved edit? Unsaved fields${isGame ? ' and artwork selections' : ''} will be replaced.`)) return;
    flush(); restoring = true;
    try {
      const draft = slot.restore();
      if (!isGame && (draft.data.fields.type !== active.baseline.type || draft.data.fields.slug !== active.baseline.slug)) throw new Error('The saved edit has a different feature identity. The draft was retained.');
      restoreDraft(form, kind, draft.data);
      for (const input of form.querySelectorAll('input[type="file"]')) {
        input.value = ''; input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      onRestore(); slot.resume(); savedText.hidden = true;
      describe(`Saved edit restored. Review the fields${isGame ? ' and reselect artwork' : ''} before updating.`);
    } catch (error) { describe(error.message); }
    finally { restoring = false; }
  });
  view.addEventListener('click', () => {
    const slot = active?.slot;
    if (!slot?.draft || active.baseline !== getBaseline()) return;
    savedText.value = JSON.stringify(slot.draft.data, null, 2);
    savedText.hidden = false;
  });
  discard.addEventListener('click', () => {
    const slot = active?.slot;
    if (!slot || active.baseline !== getBaseline() || !window.confirm(`Discard only this ${noun}’s saved browser edit? Current form fields will remain unchanged.`)) return;
    flush();
    try { slot.discard(); savedText.hidden = true; savedText.value = ''; report(); }
    catch (error) { describe(error.message); }
  });
  void activate();
}
