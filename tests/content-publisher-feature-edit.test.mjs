import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FEATURE_TYPES, featureKey, prepareFeatureWrite, parseYoutubeReference, publishedFeatureMatches, publishedRelatedFeaturesMatch } from '../admin/js/content-publisher-feature-identity.mjs';
import { openDraftSlot, installExistingFeatureDrafts } from '../admin/js/content-publisher-drafts.mjs';

const catalogues = () => Object.fromEntries(FEATURE_TYPES.map(type => [type, JSON.parse(fs.readFileSync(`data/${type}.json`, 'utf8'))]));
const formEntry = original => ({
  type: original.type, slug: original.slug, id: original.slug, title: original.title.trim(), youtubeId: original.youtubeId,
  thumbnail: `https://img.youtube.com/vi/${original.youtubeId}/hqdefault.jpg`, membersOnly: original.membersOnly,
  summary: original.summary.trim(), description: original.description.trim(),
  seo: { title: original.seo.title.trim(), description: original.seo.description.trim() },
  created_at: 'new-date', order: 0, collection: original.type,
  relatedSlugs: original.relatedSlugs?.length ? original.relatedSlugs.join(', ').split(/[\n,]/).map(x => x.trim()).filter(Boolean) : undefined,
  relatedGameSlugs: original.relatedGameSlugs?.length ? original.relatedGameSlugs.join(', ').split(/[\n,]/).map(x => x.trim()).filter(Boolean) : undefined
});

test('every current feature can be opened and submitted unchanged without a commit or catalogue mutation', () => {
  const data = catalogues(), before = structuredClone(data);
  for (const type of FEATURE_TYPES) for (const record of data[type]) {
    const planned = prepareFeatureWrite(formEntry(record), data, structuredClone(record));
    assert.equal(planned.changed, false, featureKey(record));
    assert.equal(planned.nextEntries, data[type]);
  }
  assert.deepEqual(data, before);
});
test('editing each section updates only selected record and preserves IDs, dates, order, curated extras and nested SEO', () => {
  const data = catalogues();
  for (const type of FEATURE_TYPES) {
    const original = data[type][0];
    original.seo.custom = { preserve: true };
    const planned = prepareFeatureWrite({ ...formEntry(original), title: 'Updated title' }, data, structuredClone(original));
    assert.equal(planned.changed, true);
    assert.deepEqual(planned.entry, { ...original, title: 'Updated title' });
    assert.deepEqual(planned.nextEntries.slice(1), data[type].slice(1));
    assert.notEqual(planned.nextEntries, data[type]);
  }
  const editorial = data['retro-specials'].find(record => record.featureEditorial && record.chapters);
  const revised = prepareFeatureWrite({ ...formEntry(editorial), summary: 'An explicitly updated summary for this feature.' }, data, structuredClone(editorial));
  assert.deepEqual(revised.entry.featureEditorial, editorial.featureEditorial);
  assert.deepEqual(revised.entry.chapters, editorial.chapters);
  assert.deepEqual(revised.entry.chapterGuide, editorial.chapterGuide);
});
test('same slug in another section is independent, but duplicate YouTube IDs and stale/ambiguous targets fail closed', () => {
  const data = catalogues(), original = structuredClone(data['retro-events'][0]);
  const changed = { ...formEntry(original), title: 'New title' };
  data['retro-events'][0].seo.title = 'Concurrent edit';
  assert.throws(() => prepareFeatureWrite(changed, data, original), /changed since/);
  data['retro-events'][0] = original;
  data['retro-events'].push(structuredClone(original));
  assert.throws(() => prepareFeatureWrite(changed, data, original), /changed since/);
  data['retro-events'].pop();
  assert.throws(() => prepareFeatureWrite({ ...changed, youtubeId: data['amiga-demo-music'][0].youtubeId }, data, original), /YouTube ID already exists/);
  assert.throws(() => prepareFeatureWrite({ ...changed, type: 'retro-specials' }, data, original), /section and slug are fixed/);
  assert.throws(() => prepareFeatureWrite({ ...changed, slug: 'different-route' }, data, original), /section and slug are fixed/);
  assert.throws(() => prepareFeatureWrite(changed, { ...data, 'amiga-demo-music': null }, original), /Could not verify/);
});
test('video replacement preserves unrelated fields but rejects changes that would orphan curated chapters', () => {
  const data = catalogues(), original = data['amiga-demo-music'][0];
  const revised = prepareFeatureWrite({ ...formEntry(original), youtubeId: 'newID012345', thumbnail: 'https://img.youtube.com/vi/newID012345/hqdefault.jpg' }, data, original);
  assert.equal(revised.entry.youtubeId, 'newID012345');
  assert.equal(revised.entry.composer, original.composer);
  assert.equal(revised.entry.created_at, original.created_at);
  const chaptered = data['retro-specials'].find(record => record.chapters);
  assert.throws(() => prepareFeatureWrite({ ...formEntry(chaptered), youtubeId: 'newID012345' }, data, chaptered), /curated video-specific content/);
});
test('creating a feature appends one record and refuses a repeated submission', () => {
  const data = catalogues(), original = data['retro-events'][0];
  const entry = { ...formEntry(original), slug: 'new-feature', id: 'new-feature', youtubeId: 'newID012345' };
  const planned = prepareFeatureWrite(entry, data);
  assert.equal(planned.entry.order, Math.max(...data['retro-events'].map(record => record.order)) + 1);
  assert.deepEqual(planned.nextEntries.slice(0, -1), data['retro-events']);
  data['retro-events'] = planned.nextEntries;
  assert.throws(() => prepareFeatureWrite(entry, data), /slug already exists/);
});
test('YouTube reference extraction accepts supported formats and rejects lookalike hosts and invalid protocols', () => {
  const id = 'QHYAdbqWzoY';
  for (const url of [id, `https://youtu.be/${id}?si=abc`, `https://www.youtube.com/watch?v=${id}&t=1`, `https://m.youtube.com/shorts/${id}`, `https://youtube.com/live/${id}`, `https://www.youtube-nocookie.com/embed/${id}`]) assert.equal(parseYoutubeReference(url), id);
  for (const url of [`https://notyoutube.com/watch?v=${id}`, `https://youtube.com.evil.test/watch?v=${id}`, `https://evil.test/?v=${id}`, `ftp://youtube.com/watch?v=${id}`, `https://youtube.com:444/watch?v=${id}`, `https://user@youtube.com/watch?v=${id}`, `https://youtube.com/watch?v=${id}extra`, 'garbage']) assert.equal(parseYoutubeReference(url), '', url);
});
test('existing feature draft identity includes account, section, original slug and baseline', () => {
  const map = new Map(), storage = { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k) };
  const slot = (featureIdentity, baselineDigest = 'a'.repeat(64), userId = 'user') => openDraftSlot({ storage, kind: 'feature', userId, featureIdentity, baselineDigest });
  const data = { fields: { type: 'retro-specials', slug: 'same', title: 'Edited', membersOnly: false, youtubeUrl: '', youtubeId: '', summary: '', description: '', seoTitle: '', seoDescription: '', relatedSlugs: '', relatedGameSlugs: '' }, choices: {} };
  slot('retro-specials:same').save(data);
  assert.equal(slot('retro-events:same').saved, false);
  assert.equal(slot('retro-specials:same', 'a'.repeat(64), 'other').saved, false);
  assert.equal(openDraftSlot({ storage, kind: 'feature', userId: 'user' }).saved, false);
  const stale = slot('retro-specials:same', 'b'.repeat(64));
  assert.equal(stale.stale, true);
  assert.throws(() => stale.restore(), /catalogue record changed/);
  assert.deepEqual(stale.draft.data, data);
});
test('real generated watch pages match their exact source; stale body/SEO/video, wrong route and source drift are rejected', () => {
  const data = catalogues();
  const examples = FEATURE_TYPES.flatMap(type=>data[type].map(record=>featureKey(record)));
  assert.ok(examples.length>0);
  for (const key of examples) {
    const [type, slug] = key.split(':');
    const entry = data[type].find(record => record.slug === slug);
    const html = fs.readFileSync(`${type}/${slug}/index.html`, 'utf8');
    const verify = (record = entry, markup = html, records = data[type]) => publishedFeatureMatches({ entry: record, records, html: markup });
    assert.equal(verify(), true, key);
    assert.equal(verify(entry, '<html><body>HTTP 200 fallback</body></html>'), false);
    assert.equal(verify(entry, html.replace(`/${type}/${slug}/`, '/wrong/page/')), false);
    assert.equal(verify(entry, html.replace(`embed/${entry.youtubeId}`, 'embed/newID012345')), false);
    const updated = { ...entry, description: 'Updated description that the stale deployed HTML cannot contain.' };
    assert.equal(verify(updated, html, data[type].map(record => record === entry ? updated : record)), false);
    assert.equal(verify(updated), false);
    const updatedSeo = { ...entry, seo: { ...entry.seo, title: 'New SEO title' } };
    assert.equal(verify(updatedSeo, html, data[type].map(record => record === entry ? updatedSeo : record)), false);
    const toggled = { ...entry, membersOnly: !entry.membersOnly };
    assert.equal(verify(toggled, html, data[type].map(record => record === entry ? toggled : record)), false);
  }
});
test('publisher editor uses pinned catalogue reads and no-op before Git writes; deployment verifies actual source and page', () => {
  const source = fs.readFileSync('admin/js/content-publisher.js', 'utf8'), html = fs.readFileSync('admin/content-publisher.html', 'utf8');
  const publish = source.slice(source.indexOf('async function publishFeature'), source.indexOf('function buildAutoGameDescription'));
  assert.match(publish, /if \(state.featureBusy\) return/);
  assert.match(publish, /readPublishingHead/);
  assert.match(publish, /fetchGithubJsonFile\(snapshot, SOURCE_PATHS\[type\]\)/);
  assert.ok(publish.indexOf('if (!planned.changed)') < publish.indexOf('await commitFiles'));
  assert.match(publish, /await monitorPublish/);
  assert.match(source, /publishedFeatureMatches\(\{ entry, records, expectedRecords, html:/);
  assert.match(source, /installExistingFeatureDrafts\(/);
  assert.match(html, /data-feature-edit-mode/);
  assert.match(html, /data-existing-feature-draft hidden/);
});

test('feature edit autosave restores exact record and refuses stale or tampered route identities', async () => {
  const data = catalogues(), original = data['retro-events'][0];
  const entries = new Map(), storage = { getItem: k => entries.get(k) ?? null, setItem: (k, v) => entries.set(k, v), removeItem: k => entries.delete(k) };
  const callbacks = new Map(), windowEvents = new Map();
  const node = value => ({ value, checked: false, hidden: false, disabled: false, tagName: 'INPUT', textContent: '', addEventListener(name, fn) { this[name] = fn; } });
  const fields = Object.fromEntries(['type','title','slug','membersOnly','youtubeUrl','youtubeId','summary','description','seoTitle','seoDescription','relatedSlugs','relatedGameSlugs'].map(name => [name, node('')]));
  fields.type.value = original.type; fields.slug.value = original.slug; fields.title.value = original.title;
  const status = node(''), restore = node(''), view = node(''), discard = node(''), savedText = node('');
  const panel = { hidden: false, querySelector: selector => ({ '[data-edit-draft-status]': status, '[data-edit-draft-restore]': restore, '[data-edit-draft-view]': view, '[data-edit-draft-discard]': discard, '[data-edit-draft-text]': savedText }[selector]) };
  const form = { querySelector: selector => selector === '[data-existing-feature-draft]' ? panel : fields[selector.match(/"([^"]+)"/)?.[1]], querySelectorAll: () => [], addEventListener: (name, fn) => callbacks.set(name, fn) };
  let baseline = original, restoreCount = 0;
  const previousWindow = globalThis.window, previousDocument = globalThis.document;
  globalThis.window = { localStorage: storage, confirm: () => true, addEventListener: (name, fn) => windowEvents.set(name, fn) };
  globalThis.document = { addEventListener: (name, fn) => callbacks.set(name, fn) };
  try {
    installExistingFeatureDrafts({ userId: 'owner', form, getBaseline: () => baseline, getDigest: async record => record.title === original.title ? 'a'.repeat(64) : 'b'.repeat(64), onRestore: () => restoreCount++ });
    await Promise.resolve();
    fields.title.value = 'Saved feature title';
    callbacks.get('input')({ target: { matches: () => true } });
    windowEvents.get('pagehide')();
    baseline = structuredClone(original); callbacks.get('ccg:feature-edit-selection')(); await Promise.resolve();
    fields.title.value = 'Unsaved';
    restore.click();
    assert.equal(fields.title.value, 'Saved feature title');
    assert.equal(restoreCount, 1);
    baseline = { ...original, title: 'New source title' }; callbacks.get('ccg:feature-edit-selection')(); await Promise.resolve();
    fields.title.value = baseline.title;
    assert.equal(restore.disabled, true);
    restore.click();
    assert.equal(fields.title.value, baseline.title);
    view.click();
    assert.match(savedText.value, /Saved feature title/);
    discard.click();
    assert.equal(restore.disabled, true);
  } finally { globalThis.window = previousWindow; globalThis.document = previousDocument; }
});

test('a late GitHub reload cannot overwrite the reopened game or feature, or newer form inputs', async () => {
  const gameSource = fs.readFileSync('admin/js/content-publisher-status-reconciler.js', 'utf8');
  const featureSource = fs.readFileSync('admin/js/content-publisher.js', 'utf8');
  for (const kind of ['game', 'feature']) {
    const game = kind === 'game';
    const code = game ? gameSource.slice(gameSource.indexOf('async function reloadSelectedGame'), gameSource.indexOf('async function resumeStoredPublication'))
      : featureSource.slice(featureSource.indexOf('async function reloadFeatureFromGithub'), featureSource.indexOf('function resetFeatureForm'));
    const fnName = game ? 'reloadSelectedGame' : 'reloadFeatureFromGithub';
    for (const change of ['reopen', 'input', 'none']) {
      const original = { slug: 'example', type: 'retro-events' };
      let baseline = original, resolveRead, started, loaded = 0, message = '';
      const ready = new Promise(resolve => { started = resolve; });
      const state = game ? { reloadBusy: false, editBusy: false, mode: 'edit', editVersion: 0 } : { featureBusy: false, featureEditVersion: 0, sections: {} };
      const selector = { value: 'example' };
      const dependencies = {
        recoveryState: state, state,
        document: { querySelector: () => selector },
        window: { confirm: () => true },
        getExistingGameDraftBaseline: () => baseline, getFeatureEditBaseline: () => baseline,
        getGithubConfig: () => ({ branch: 'main' }), readPublishingHead: async () => 'a'.repeat(40),
        githubRequest: () => {}, SOURCE_PATH: 'games/games.json', SOURCE_PATHS: { 'retro-events': 'data/retro-events.json' },
        fetchGithubJsonFile: () => { started(); return new Promise(resolve => { resolveRead = resolve; }); },
        featureKey: record => record?.type + ':' + record?.slug,
        loadExistingGame: () => loaded++, loadFeatureForEdit: () => loaded++,
        setEditMessage: text => { message = text; }, setFeatureEditMessage: text => { message = text; },
        renderFeatureEditOptions: () => {}, updateFeatureEditControls: () => {}
      };
      const reload = new Function(...Object.keys(dependencies), code + '\nreturn ' + fnName)(...Object.values(dependencies));
      const pending = reload(); await ready;
      if (change === 'reopen') baseline = structuredClone(original);
      if (change === 'input') state[game ? 'editVersion' : 'featureEditVersion']++;
      resolveRead(game ? { data: [original] } : [original]); await pending;
      assert.equal(loaded, change === 'none' ? 1 : 0, kind + ' ' + change);
      if (change !== 'none') assert.match(message, /newer edits were retained/);
    }
  }
});

test('Toolbox manuals caption cannot satisfy the primary feature description check', () => {
  const records = catalogues()['retro-specials'];
  const entry = records.find(record => record.slug === 'light-fantastic-toolbox');
  const html = fs.readFileSync('retro-specials/light-fantastic-toolbox/index.html', 'utf8');
  assert.equal(publishedFeatureMatches({ entry, records, html }), true);
  const primary = html.match(/<h2>About this feature<\/h2>\s*<p class="retro-video-page__description">([\s\S]*?)<\/p>/)[1];
  const moved = html.replace(primary, 'Stale primary description').replace('Read the original user guides alongside the video.', primary);
  assert.equal(publishedFeatureMatches({ entry, records, html: moved }), false);
});


test('related-card verification matches the real generator across all current features and fallback cases', async()=>{
  const {createRequire}=await import('node:module');
  const {buildRelatedItems}=createRequire(import.meta.url)('../scripts/generate-retro-pages.js');
  const data=catalogues();
  let checked=0;
  for(const type of FEATURE_TYPES) for(const original of data[type]){
    for(const relatedSlugs of [original.relatedSlugs,[],[original.slug,'nonexistent'],data[type].filter(record=>record!==original).slice(-5).map(record=>record.slug).reverse()]){
      const entry={...original,relatedSlugs},records=data[type].map(record=>record===original?entry:record);
      const html=buildRelatedItems(records,entry.slug,'/'+type+'/');
      assert.equal(publishedRelatedFeaturesMatch({entry,records,html}),true,type+':'+entry.slug);
      checked++;
    }
  }
  assert.equal(checked,4*FEATURE_TYPES.reduce((count,type)=>count+data[type].length,0));
  const entry=data['retro-specials'][0];
  assert.equal(publishedRelatedFeaturesMatch({entry,records:[entry],html:''}),true);
  assert.equal(publishedRelatedFeaturesMatch({entry,records:[entry],html:buildRelatedItems(data[entry.type],entry.slug,'/'+entry.type+'/')}),false);
  assert.equal(publishedRelatedFeaturesMatch({entry,records:[entry,entry],html:''}),false);
  assert.equal(publishedRelatedFeaturesMatch({entry,records:[entry,null],html:''}),false);
});

test('related-only edit refuses stale generated HTML, ordered href drift, stale related source and missing or duplicated card markup',async()=>{
  const {createRequire}=await import('node:module');
  const {buildRelatedItems}=createRequire(import.meta.url)('../scripts/generate-retro-pages.js');
  const records=catalogues()['retro-specials'],before=records[0],type=before.type,prefix='/'+type+'/';
  const oldHtml=fs.readFileSync(type+'/'+before.slug+'/index.html','utf8');
  const entry={...before,relatedSlugs:['light-fantastic-toolbox','sid-chip-story','x-copy-amiga-history']};
  const revised=records.map(record=>record===before?entry:record);
  const oldSection=buildRelatedItems(records,before.slug,prefix),nextSection=buildRelatedItems(revised,entry.slug,prefix);
  assert.notEqual(oldSection,nextSection);assert.ok(oldHtml.includes(oldSection));
  const nextHtml=oldHtml.replace(oldSection,nextSection);
  const verify=(html=nextHtml,publicRecords=revised,pinned=revised)=>publishedFeatureMatches({entry,records:publicRecords,expectedRecords:pinned,html});
  assert.equal(verify(oldHtml),false);
  assert.equal(verify(),true);
  const reverse=revised.map(record=>record===entry?{...entry,relatedSlugs:[...entry.relatedSlugs].reverse()}:record);
  assert.equal(verify(oldHtml.replace(oldSection,buildRelatedItems(reverse,entry.slug,prefix))),false);
  const sibling=revised.find(record=>record.slug===entry.relatedSlugs[0]);
  const changed=revised.map(record=>record===sibling?{...sibling,title:'Updated related title'}:record);
  assert.equal(verify(nextHtml,revised,changed),false);
  assert.equal(verify(nextHtml,changed,revised),false);
  const unrelated=revised.find(record=>record!==entry && !entry.relatedSlugs.includes(record.slug));
  const unrelatedChanged=revised.map(record=>record===unrelated?{...unrelated,title:'Unrelated newer title'}:record);
  assert.equal(verify(nextHtml,revised,unrelatedChanged),true);
  for(const section of [
    '',nextSection+nextSection,
    nextSection.replace('href="'+prefix+entry.relatedSlugs[0]+'/"','href="/wrong-route/"'),
    nextSection.replace('retro-video-page__related-title">','retro-video-page__related-title">Stale: '),
    nextSection.replace('retro-video-page__related-summary">','retro-video-page__related-summary">Stale: '),
    nextSection.replace(/<img src="[^"]+"/,'<img src="https://example.org/stale.webp"')
  ]) assert.equal(verify(oldHtml.replace(oldSection,section)),false);
});

test('related-card proof rejects ambiguous duplicate attributes and extra grid links',()=>{
  const records=catalogues()['retro-specials'];
  const entry=records.find(record=>record.slug==='50-essential-commodore-64-games');
  const html=fs.readFileSync(entry.type+'/'+entry.slug+'/index.html','utf8');
  const section=html.match(/<section class="retro-video-page__related">[\s\S]*?<\/section>/)[0];
  const verify=part=>publishedFeatureMatches({entry,records,expectedRecords:records,html:html.replace(section,()=>part)});
  assert.equal(verify(section),true);
  for (const invalid of [
    section.replace(/<a class="retro-video-page__related-card" href="([^"]+)"/,'<a class="retro-video-page__related-card" href="/wrong/" HREF="$1"'),
    section.replace(/<img src="([^"]+)"/,'<img src="/wrong.webp" SRC="$1"'),
    section.replace(/<a class="retro-video-page__related-card" href="([^"]+)"/,'<a class="retro-video-page__related-card" href=/wrong/ HREF="$1"'),
    section.replace('</ul>','<li><a href="/unexpected/">Unverified extra link</a></li></ul>')
  ]) {
    assert.notEqual(invalid,section);
    assert.equal(verify(invalid),false);
  }
});
