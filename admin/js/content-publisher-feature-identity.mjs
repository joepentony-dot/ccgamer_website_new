// Feature identities are section-scoped slugs and globally unique YouTube IDs
// across these three collections (not across game editions).
import { sameGameRecord } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';

export const FEATURE_TYPES = ['retro-specials', 'retro-events', 'amiga-demo-music'];
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const featureKey = record => FEATURE_TYPES.includes(record?.type) && SLUG.test(record?.slug || '') ? `${record.type}:${record.slug}` : '';

function requireFeatureDatasets(datasets) {
  for (const type of FEATURE_TYPES) {
    if (!Array.isArray(datasets?.[type])) throw new Error(`Could not verify the ${type} catalogue.`);
  }
}

export function findFeatureDuplicate(entry, datasets, ignored = null) {
  if (!FEATURE_TYPES.includes(entry?.type) || !VIDEO_ID.test(entry?.youtubeId || '')) throw new Error('Invalid feature identity.');
  requireFeatureDatasets(datasets);
  for (const type of FEATURE_TYPES) {
    const records = datasets[type];
    for (let index = 0; index < records.length; index++) {
      if (ignored?.type === type && ignored.index === index) continue;
      const record = records[index];
      if (type === entry.type && String(record?.slug || '').toLowerCase() === String(entry.slug || '').toLowerCase()) return { type, record, reason: 'slug' };
      if (String(record?.youtubeId || '') === entry.youtubeId) return { type, record, reason: 'YouTube ID' };
    }
  }
  return null;
}

// Do not implicitly migrate a URL, move a section, reorder a catalogue, replace
// artwork, remove source-specific metadata, or change the original creation date.
export function mergeFeatureEdit(original, formEntry) {
  if (!featureKey(original) || featureKey(original) !== featureKey(formEntry)) throw new Error('Existing feature section and slug are fixed. Route migrations require a separate reviewed change.');
  const next = { ...original };
  for (const field of ['title', 'summary', 'description', 'membersOnly']) next[field] = formEntry[field];
  next.seo = { ...original.seo, ...formEntry.seo };
  for (const field of ['relatedSlugs', 'relatedGameSlugs']) {
    const list = formEntry[field] || [];
    if (list.length || Object.hasOwn(original, field)) next[field] = list;
  }
  if (formEntry.youtubeId !== original.youtubeId) {
    if (['chapters', 'chapterGuide', 'playAlong', 'featureEditorial'].some(key => Object.hasOwn(original, key))) {
      throw new Error('This feature has curated video-specific content. Replacing its video requires a separate reviewed update to those chapters or editorial data.');
    }
    next.youtubeId = formEntry.youtubeId;
    next.thumbnail = formEntry.thumbnail;
  }
  return next;
}

export function prepareFeatureWrite(entry, datasets, baseline = null) {
  requireFeatureDatasets(datasets);
  if (!featureKey(entry) || !VIDEO_ID.test(entry.youtubeId || '')) throw new Error('Invalid feature identity.');
  const current = datasets[entry.type];
  let ignored = null, next = entry;
  if (baseline) {
    if (featureKey(entry) !== featureKey(baseline)) throw new Error('Existing feature section and slug are fixed.');
    const matches = current.map((record, index) => record?.slug === baseline.slug ? index : -1).filter(index => index >= 0);
    if (matches.length !== 1 || !sameGameRecord(baseline, current[matches[0]])) {
      throw new Error('This feature changed since you opened it, or the original record is unavailable. Nothing was saved. Reload it from GitHub before reapplying your edits.');
    }
    ignored = { type: entry.type, index: matches[0] };
    next = mergeFeatureEdit(current[ignored.index], entry);
  }
  const duplicate = findFeatureDuplicate(next, datasets, ignored);
  if (duplicate) throw new Error(`${duplicate.reason} already exists in ${duplicate.type}: ${duplicate.record.title || duplicate.record.slug}. Nothing was saved.`);
  if (ignored) {
    if (sameGameRecord(next, current[ignored.index])) return { entry: next, nextEntries: current, changed: false };
    const nextEntries = current.slice();
    nextEntries[ignored.index] = next;
    return { entry: next, nextEntries, changed: true };
  }
  const largest = current.reduce((max, record) => Number.isFinite(record?.order) ? Math.max(max, record.order) : max, -1);
  next = { ...entry, order: largest + 1 };
  return { entry: next, nextEntries: [...current, next], changed: true };
}

export function parseYoutubeReference(value) {
  const raw = String(value || '').trim();
  if (VIDEO_ID.test(raw)) return raw;
  try {
    const url = new URL(raw);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) return '';
    const host = url.hostname.toLowerCase();
    const parts = url.pathname.split('/').filter(Boolean);
    let id = '';
    if (host === 'youtu.be') id = parts.length === 1 ? parts[0] : '';
    else if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com'].includes(host)) {
      if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
      else if (parts.length === 2 && ['shorts', 'live', 'embed'].includes(parts[0])) id = parts[1];
    } else if (['youtube-nocookie.com', 'www.youtube-nocookie.com'].includes(host) && parts.length === 2 && parts[0] === 'embed') id = parts[1];
    return VIDEO_ID.test(id) ? id : '';
  } catch { return ''; }
}

// The watch-page generator HTML-escapes text and attribute values. Check both
// the actual public source record and the generated canonical/video/SEO fields.
const escapeHtml = value => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
function attributes(tag) {
  const values = {};
  for (const match of String(tag || '').matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) values[match[1].toLowerCase()] = match[2] ?? match[3];
  return values;
}

export function publishedFeatureMatches({ entry, records, html, siteOrigin = 'https://www.cheekycommodoregamer.co.uk' }) {
  if (!featureKey(entry) || !VIDEO_ID.test(entry.youtubeId || '') || !Array.isArray(records)) return false;
  const matching = records.filter(record => record?.slug === entry.slug);
  if (matching.length !== 1 || !sameGameRecord(entry, matching[0])) return false;
  const markup = String(html || '');
  const head = markup.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
  const root = attributes(markup.match(/<html\b[^>]*>/i)?.[0]);
  if (root['data-ccg-page'] !== 'retro-video' || root['data-ccg-video-watch'] !== 'true') return false;
  const url = `${siteOrigin}/${entry.type}/${entry.slug}/`;
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(match => attributes(match[0]));
  const metas = [...head.matchAll(/<meta\b[^>]*>/gi)].map(match => attributes(match[0]));
  const exactMeta = (key, name, value) => {
    const found = metas.filter(meta => meta[key] === name);
    return found.length === 1 && found[0].content === escapeHtml(value);
  };
  const exactText = (tag, className, value, scope = markup) => {
    const pattern = new RegExp(`<${tag}\\b([^>]*)>([\\s\\S]*?)<\\/${tag}>`, 'gi');
    const found = [...scope.matchAll(pattern)].filter(match => attributes('<' + tag + match[1] + '>').class?.split(/\s+/).includes(className));
    return found.length === 1 && found[0][2].trim() === escapeHtml(value);
  };
  // The manuals section reuses the description CSS class. Only the
  // generator's uniquely labelled primary About this feature block proves
  // deployed editorial content; secondary captions cannot satisfy it.
  const primary = [...markup.matchAll(/<section\b([^>]*)>([\s\S]*?)<\/section>/gi)].filter(match =>
    attributes('<section' + match[1] + '>').class?.split(/\s+/).includes('retro-video-page__description-block') &&
    /<h2>About this feature<\/h2>/.test(match[2]));
  const membersLabel = [...markup.matchAll(/<p\b([^>]*)>Members only<\/p>/gi)].some(match => attributes('<p' + match[1] + '>').class?.split(/\s+/).includes('game-tag'));
  const canonicals = links.filter(link => link.rel === 'canonical');
  return canonicals.length === 1 && canonicals[0].href === url &&
    exactMeta('property', 'og:url', url) &&
    exactMeta('property', 'og:video', `https://www.youtube.com/embed/${entry.youtubeId}`) &&
    exactMeta('property', 'og:title', entry.seo?.title) &&
    exactMeta('name', 'description', entry.seo?.description) &&
    exactMeta('property', 'og:description', entry.seo?.description) &&
    String(head.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '') === escapeHtml(entry.seo?.title) &&
    exactText('h1', 'retro-video-page__title', entry.title) &&
    exactText('p', 'retro-video-page__summary', entry.summary) &&
    primary.length === 1 && exactText('p', 'retro-video-page__description', entry.description, primary[0][2]) &&
    membersLabel === Boolean(entry.membersOnly);
}


// Restore only the specific edited record, never replace a whole historical catalogue.
export function planFeatureRollback({ receipt, previousRecords, preparedRecords, datasets }) {
  requireFeatureDatasets(datasets);
  const key = receipt.type + ':' + receipt.slug;
  if (!Array.isArray(previousRecords) || !Array.isArray(preparedRecords)) throw new Error('Both immutable catalogue revisions are required.');
  const before = previousRecords.filter(record => featureKey(record) === key);
  const submitted = preparedRecords.filter(record => featureKey(record) === key);
  if (before.length !== 1) throw new Error('No unique previous record exists. Removing newly created features requires a separate reviewed change.');
  if (submitted.length !== 1 || submitted[0].youtubeId !== receipt.videoId ||
      before[0].id !== submitted[0].id || sameGameRecord(before[0], submitted[0])) throw new Error('The saved revision is not a verified feature edit.');
  const current = datasets[receipt.type];
  const indexes = current.map((record, index) => featureKey(record) === key ? index : -1).filter(index => index >= 0);
  if (indexes.length !== 1 || !sameGameRecord(current[indexes[0]], submitted[0])) throw new Error('The current feature differs from the saved edit. Rollback would overwrite newer work; nothing was changed.');
  const duplicate = findFeatureDuplicate(before[0], datasets, { type: receipt.type, index: indexes[0] });
  if (duplicate) throw new Error('Restoring this record would create a duplicate ' + duplicate.reason + '.');
  const nextEntries = current.slice();
  nextEntries[indexes[0]] = before[0];
  return { previous: before[0], submitted: submitted[0], nextEntries };
}
