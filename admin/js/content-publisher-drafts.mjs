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

function decode(raw, kind) {
  try {
    const value = JSON.parse(raw);
    if (value?.version !== DRAFT_VERSION || value.kind !== kind || !Number.isFinite(value.savedAt)) return null;
    const data = sanitize(kind, value.data);
    return data ? { savedAt: value.savedAt, data } : null;
  } catch { return null; }
}

/** Existing drafts must be explicitly restored or discarded before replacement. */
export function openDraftSlot({ storage, userId, kind, now = Date.now }) {
  if (!userId || !Object.hasOwn(SCHEMA, kind)) throw new Error('Invalid draft identity.');
  const key = keyFor(userId, kind);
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
    get draft() { return decode(expected, kind); },
    pause() { armed = expected === null; },
    save(data) {
      if (!armed) return false;
      check();
      const clean = sanitize(kind, data);
      if (!clean) throw new Error('Draft contains unsupported data or exceeds the local size limit.');
      const value = JSON.stringify({ version: DRAFT_VERSION, kind, savedAt: now(), data: clean });
      storage.setItem(key, value);
      expected = value;
      return true;
    },
    restore() {
      expected = current();
      const candidate = decode(expected, kind);
      if (!candidate) throw new Error('No valid recoverable draft. Discard the invalid draft explicitly to start again.');
      // Caller arms only after all controls are successfully restored.
      armed = false;
      return candidate;
    },
    resume() { check(); armed = true; },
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

export function installPublisherDrafts({ userId, forms, onRestore, canUseGameDraft = () => true, gameMode }) {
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
    const allowed = () => kind !== 'game' || canUseGameDraft();
    const describe = message => {
      status.textContent = message;
      restore.disabled = !slot?.saved || !allowed();
      discard.disabled = !slot?.saved || !allowed();
    };
    const report = () => describe(!allowed()
      ? 'New-game drafts are separate from existing-game edits.'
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
    if (kind === 'game') gameMode?.addEventListener('change', () => {
      flush();
      if (!allowed()) fromEdit = true;
      else if (fromEdit) {
        describe('Reset the new-game form or restore its saved draft before automatic saving resumes.');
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
