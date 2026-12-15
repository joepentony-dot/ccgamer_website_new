import fs from 'node:fs';
import path from 'node:path';

export const REPORT_PATH = 'data/publisher-enrichment-pending.json';
const validSlug = value => typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
function platform(game) {
  const value = String(game?.system || '').trim().toUpperCase();
  if (value === 'C64' || value === 'COMMODORE 64') return 'c64';
  if (value === 'AMIGA') return 'amiga';
  throw new Error(`Unsupported game platform: ${value}`);
}
function slug(game) {
  if (!validSlug(game?.slug)) throw new Error(`Invalid catalogue slug: ${game?.slug}`);
  return game.slug;
}
export function key(game) { return `${platform(game)}:${slug(game)}`; }
export function readPendingReport(root = '.') {
  const file = path.join(root, REPORT_PATH);
  if (!fs.existsSync(file)) return [];
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  if (data?.version !== 1 || !Array.isArray(data.entries)) throw new Error('Invalid enrichment pending report');
  const seen = new Set();
  for (const row of data.entries) {
    if (!/^(c64|amiga):[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row?.key || '') || seen.has(row.key) ||
        !Array.isArray(row.reasons) || !row.reasons.length || row.reasons.some(x => typeof x !== 'string' || !x.trim())) {
      throw new Error('Invalid or duplicate pending enrichment entry');
    }
    seen.add(row.key);
  }
  return data.entries;
}
export function missingCanonical(game, root = '.') {
  return !fs.existsSync(path.join(root, 'games', slug(game), 'index.html'));
}
export function selectPublicationTargets(current, changed, previousPending, lemonPending, root = '.') {
  if (!Array.isArray(current) || !Array.isArray(changed)) throw new Error('Invalid catalogue input');
  const ids = new Set([...changed.map(key), ...previousPending.map(row => row.key)]);
  const seen = new Set();
  return current.filter(game => {
    const id = key(game);
    if (seen.has(id)) throw new Error(`Duplicate catalogue identity: ${id}`);
    seen.add(id);
    return ids.has(id) || lemonPending.has(slug(game)) || missingCanonical(game, root);
  });
}
export function buildPendingEntries(targets, assess, external = {}) {
  return targets.flatMap(game => {
    const id = key(game);
    const result = assess(game);
    if (!result || !Array.isArray(result.issues)) throw new Error(`Invalid enrichment assessment: ${id}`);
    const reasons = [...result.issues];
    // An outage is not evidence that a matching source does not exist. Keep the
    // affected intake in the durable queue, without manufacturing any review.
    if (external.lemonUnavailable && !external.hasReview?.(game)) reasons.push('Lemon source lookup unavailable; retry required');
    if (external.utaUnavailable && platform(game) === 'c64') reasons.push('UTA source unavailable; retry required');
    if (external.videoPending?.(game)) reasons.push('YouTube metadata pending verification');
    return reasons.length ? [{key: id, reasons: [...new Set(reasons)].sort()}] : [];
  }).sort((a, b) => a.key.localeCompare(b.key, 'en'));
}
export function writePendingReport(entries, root = '.') {
  const file = path.join(root, REPORT_PATH);
  // A stable empty report clears old state. No timestamps or untrusted HTML.
  const next = JSON.stringify({version: 1, entries}, null, 2) + '\n';
  if (fs.existsSync(file) && fs.readFileSync(file, 'utf8') === next) return;
  fs.mkdirSync(path.dirname(file), {recursive:true});
  const temp = `${file}.${process.pid}.tmp`;
  try { fs.writeFileSync(temp, next, {flag:'wx'}); fs.renameSync(temp, file); }
  finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}
