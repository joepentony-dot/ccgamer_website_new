import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import { openDraftSlot, captureDraft, restoreDraft, installPublisherDrafts } from '../admin/js/content-publisher-drafts.mjs';
import { findFeatureDuplicate } from '../admin/js/content-publisher-feature-identity.mjs';

const store = () => { const map = new Map(); return { map, getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) }; };
const award = (records = 'January | Example') => ({ fields: { year: '1995', records }, choices: {} });
const slot = (storage, userId = 'owner', kind = 'zzap') => openDraftSlot({ storage, userId, kind, now: () => 100 });
test('automatic saves persist and existing drafts cannot be overwritten until restored', () => {
  const storage = store(), first = slot(storage);
  assert.equal(first.save(award()), true);
  const next = slot(storage);
  assert.equal(next.saved, true);
  assert.equal(next.armed, false);
  assert.equal(next.save(award('different')), false);
  assert.deepEqual(next.restore().data, award());
  next.resume();
  assert.equal(next.save(award('updated')), true);
  assert.deepEqual(slot(storage).draft.data, award('updated'));
});
test('drafts are isolated by account and form; credential-shaped extras are discarded', () => {
  const storage = store();
  slot(storage).save({ ...award(), token: 'secret', fields: { ...award().fields, githubToken: 'secret' } });
  assert.equal(slot(storage, 'another').saved, false);
  assert.equal(slot(storage, 'owner', 'game').saved, false);
  assert.doesNotMatch([...storage.map.values()][0], /secret|githubToken/);
});
test('another tab changing draft prevents stale save or discard', () => {
  const storage = store(), first = slot(storage), other = slot(storage);
  first.save(award('one'));
  assert.throws(() => other.save(award('two')), /another tab/);
  assert.equal(other.saved, true);
  assert.equal(other.armed, false);
  assert.deepEqual(other.restore().data, award('one'));
  other.resume();
  other.discard();
  assert.equal(slot(storage).saved, false);
});
test('reset suspends autosave until explicit restore or discard without deleting draft', () => {
  const storage = store(), current = slot(storage);
  current.save(award());
  current.pause();
  assert.equal(current.save(award('empty')), false);
  assert.deepEqual(current.draft.data, award());
  current.discard();
  assert.equal(current.save(award('new')), true);
});
test('malformed and oversized drafts fail closed', () => {
  const storage = store(), current = slot(storage);
  assert.throws(() => current.save(award('x'.repeat(80001))), /size limit/);
  storage.map.set('ccg_publisher_draft_v1:owner:zzap', '{broken');
  const invalid = slot(storage);
  assert.equal(invalid.saved, true);
  assert.throws(() => invalid.restore(), /No valid/);
  invalid.discard();
  assert.equal(slot(storage).saved, false);
});
test('capture and restore use only approved controls and never submit', () => {
  const controls = { year: { value: '1995', tagName: 'INPUT' }, records: { value: 'example', tagName: 'TEXTAREA' }, password: { value: 'secret' } };
  const form = { querySelector: selector => controls[selector.match(/"([^"]+)"/)?.[1]] || null };
  assert.deepEqual(captureDraft(form, 'zzap'), award('example'));
  restoreDraft(form, 'zzap', award('restored'));
  assert.equal(controls.records.value, 'restored');
  assert.equal(controls.password.value, 'secret');
});
test('missing restore target does not partially modify the form', () => {
  const year = { value: 'old', tagName: 'INPUT' };
  const form = { querySelector: selector => selector.includes('"year"') ? year : null };
  assert.throws(() => restoreDraft(form, 'zzap', award()), /no longer available/);
  assert.equal(year.value, 'old');
});
const feature = { type: 'retro-specials', slug: 'example', youtubeId: 'abcdefghijk' };
const datasets = () => ({ 'retro-specials': [], 'retro-events': [], 'amiga-demo-music': [] });
test('feature duplicate check covers three source catalogues and preserves case-sensitive YouTube identity', () => {
  for (const type of Object.keys(datasets())) {
    const data = datasets();
    data[type] = [{ slug: 'different', youtubeId: feature.youtubeId }];
    assert.equal(findFeatureDuplicate(feature, data).reason, 'YouTube ID');
    assert.equal(findFeatureDuplicate(feature, data).type, type);
    data[type][0].youtubeId = 'Abcdefghijk';
    assert.equal(findFeatureDuplicate(feature, data), null);
  }
});
test('feature slug uniqueness is scoped to section and fails closed on unavailable data', () => {
  const data = datasets();
  data['retro-events'] = [{ slug: 'EXAMPLE', youtubeId: 'zzzzzzzzzzz' }];
  assert.equal(findFeatureDuplicate(feature, data), null);
  data['retro-specials'] = data['retro-events'];
  assert.equal(findFeatureDuplicate(feature, data).reason, 'slug');
  assert.throws(() => findFeatureDuplicate({ ...feature, type: 'games' }, datasets()), /Invalid feature/);
  assert.throws(() => findFeatureDuplicate(feature, { 'retro-specials': [] }), /Could not verify/);
});
test('authenticated integration installs draft controls only after role guard, and duplicate preflight precedes write', () => {
  const js = fs.readFileSync('admin/js/content-publisher.js', 'utf8');
  const html = fs.readFileSync('admin/content-publisher.html', 'utf8');
  assert.ok(js.indexOf('if (!access) return;') < js.indexOf('installPublisherDrafts({'));
  assert.match(js, /userId: access.session\?\.user\?\.id/);
  assert.equal([...html.matchAll(/data-publisher-draft>/g)].length, 3);
  const featureWriter = js.slice(js.indexOf('async function publishFeature'), js.indexOf('function buildAutoGameDescription'));
  assert.match(featureWriter, /fetchGithubJsonFile\(snapshot, SOURCE_PATHS\[type\]\)/);
  assert.ok(featureWriter.indexOf('findFeatureDuplicate(entry, datasets)') < featureWriter.indexOf('await commitFiles'));
});

test('draft controls restore and discard saved content without publishing', async () => {
  const storage = store(), events = new Map();
  const createNode = (value = '') => ({
    value, tagName: 'INPUT', checked: false, disabled: false,
    handlers: {},
    addEventListener(name, fn) { this.handlers[name] = fn; },
    fire(name) { this.handlers[name]?.(); }
  });
  const year = createNode('1995'), records = createNode('manual draft');
  const status = { textContent: '' }, restore = createNode(), discard = createNode();
  const panel = { querySelector: selector => ({ '[data-draft-status]': status, '[data-draft-restore]': restore, '[data-draft-discard]': discard }[selector]) };
  const form = {
    handlers: {}, querySelector: selector => ({ '[data-publisher-draft]': panel, '[data-zzap-field="year"]': year, '[data-zzap-field="records"]': records }[selector]),
    querySelectorAll: () => [],
    addEventListener(name, fn) { this.handlers[name] = fn; },
    fire(name) { this.handlers[name]?.(); }
  };
  let restored = 0;
  const originalWindow = globalThis.window;
  globalThis.window = { localStorage: storage, confirm: () => true, addEventListener: (name, fn) => events.set(name, fn) };
  try {
    installPublisherDrafts({ userId: 'owner', forms: { zzap: form }, onRestore: () => { restored++; } });
    assert.equal(restore.disabled, true);
    form.fire('input');
    await Promise.resolve();
    events.get('pagehide')();
    assert.equal(restore.disabled, false);
    assert.match(status.textContent, /Draft saved locally/);
    form.fire('reset');
    year.value = ''; records.value = '';
    form.fire('input');
    await Promise.resolve();
    events.get('pagehide')();
    assert.deepEqual(slot(storage).draft.data, award('manual draft'));
    restore.fire('click');
    assert.equal(restored, 1);
    assert.equal(records.value, 'manual draft');
    discard.fire('click');
    assert.equal(slot(storage).saved, false);
    assert.equal(records.value, 'manual draft');
    assert.equal(restore.disabled, true);
  } finally { globalThis.window = originalWindow; }
});
