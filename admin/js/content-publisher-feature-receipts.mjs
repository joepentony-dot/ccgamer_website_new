// Durable browser-local receipt of exact feature commit objects. No tokens,
// artwork, descriptions or authorisation to make repository changes are stored.
import { reviewIdentity, readSavedPublisherReview } from './content-publisher-review.mjs?v=20261220-receipts';
import { sameGameRecord, readPublishingHead } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';
import { featureKey } from './content-publisher-feature-identity.mjs?v=publisher-20261220-feature-related-strict';
const SHA = /^[a-f0-9]{40}$/;
const ID = /^[A-Za-z0-9_-]{11}$/;
const STATES = ['prepared', 'accepted', 'review', 'unconfirmed', 'live'];
const SCHEMA = 1;

function cleanReceipt(value) {
  if (!value || value.version !== SCHEMA || !SHA.test(value.sourceSha || '') || !SHA.test(value.baseSha || '') ||
      !SHA.test(value.treeSha || '') || !ID.test(value.videoId || '') || !STATES.includes(value.status) ||
      !Number.isFinite(value.createdAt) || !Number.isFinite(value.updatedAt)) return null;
  let identity;
  try { identity = reviewIdentity('feature', value.slug, value.type); } catch { return null; }
  if (value.identity !== identity || (value.prNumber != null && (!Number.isSafeInteger(value.prNumber) || value.prNumber < 1))) return null;
  if (value.rollbackOf != null && !SHA.test(value.rollbackOf)) return null;
  return { version: SCHEMA, identity, type: value.type, slug: value.slug, videoId: value.videoId,
    sourceSha: value.sourceSha, baseSha: value.baseSha, treeSha: value.treeSha, status: value.status,
    createdAt: value.createdAt, updatedAt: value.updatedAt, ...(value.prNumber ? { prNumber: value.prNumber } : {}), ...(value.rollbackOf ? { rollbackOf: value.rollbackOf } : {}) };
}
function safeScope(userId, config) {
  if (!userId || !/^[A-Za-z0-9-]+$/.test(config?.owner || '') || !/^[A-Za-z0-9_.-]+$/.test(config?.repo || '') ||
      typeof config.branch !== 'string' || !config.branch || config.branch.length > 250) throw new Error('Cannot identify the account and repository for publication recovery.');
  return `ccg_feature_receipt_v1:${encodeURIComponent(userId)}:${encodeURIComponent((config.owner + '/' + config.repo).toLowerCase())}:${encodeURIComponent(config.branch)}:`;
}
export function openFeatureReceipts({ storage, userId, config, now = Date.now }) {
  const scope = safeScope(userId, config);
  const key = (type, slug) => scope + encodeURIComponent(reviewIdentity('feature', slug, type));
  const read = (type, slug) => {
    const raw = storage.getItem(key(type, slug));
    if (raw === null) return null;
    let parsed;
    try { parsed = cleanReceipt(JSON.parse(raw)); } catch { /* refuse corrupt state */ }
    if (!parsed || parsed.type !== type || parsed.slug !== slug) throw new Error('A local publication receipt is unreadable. Inspect GitHub before submitting this feature again.');
    return parsed;
  };
  return {
    get: read,
    list() {
      const receipts = [];
      for (let index = 0; index < storage.length; index++) {
        const name = storage.key(index);
        if (!name?.startsWith(scope)) continue;
        try {
          const parsed = cleanReceipt(JSON.parse(storage.getItem(name)));
          if (parsed && key(parsed.type, parsed.slug) === name) receipts.push(parsed);
        } catch { /* corrupt receipts are not trusted */ }
      }
      return receipts.sort((a, b) => b.updatedAt - a.updatedAt);
    },
    prepare({ entry, sourceSha, baseSha, treeSha }) {
      const prior = read(entry.type, entry.slug);
      if (prior && prior.status !== 'live') throw new Error('A previous publication receipt is unresolved. Check it in Publishing Status before submitting again.');
      const time = now();
      const record = cleanReceipt({ version: SCHEMA, identity: reviewIdentity('feature', entry.slug, entry.type),
        type: entry.type, slug: entry.slug, videoId: entry.youtubeId, sourceSha, baseSha, treeSha, status: 'prepared', createdAt: time, updatedAt: time });
      if (!record) throw new Error('Cannot record the exact prepared publication revision.');
      storage.setItem(key(record.type, record.slug), JSON.stringify(record));
      // A failed storage write must stop the Git ref operation.
      if (read(record.type, record.slug)?.sourceSha !== sourceSha) throw new Error('Could not retain the publication receipt. No Git ref was updated.');
      return record;
    },
    // The caller must first prove the original exact source is still current.
    // Persist the rollback revision before creating its review branch, retaining
    // the original commit pointer for audit and recovery.
    prepareRollback(prior, { entry, sourceSha, baseSha, treeSha }) {
      const latest = read(prior.type, prior.slug);
      if (!latest || latest.sourceSha !== prior.sourceSha || latest.baseSha !== prior.baseSha || latest.treeSha !== prior.treeSha ||
          entry.type !== prior.type || entry.slug !== prior.slug) throw new Error('The selected publication receipt changed. Reopen it before rollback.');
      const time = now();
      const record = cleanReceipt({ version: SCHEMA, identity: prior.identity, type: prior.type, slug: prior.slug,
        videoId: entry.youtubeId, sourceSha, baseSha, treeSha, status: 'prepared', createdAt: time, updatedAt: time, rollbackOf: prior.sourceSha });
      if (!record) throw new Error('Cannot retain the exact rollback revision.');
      storage.setItem(key(record.type, record.slug), JSON.stringify(record));
      if (read(record.type, record.slug)?.sourceSha !== sourceSha) throw new Error('Could not retain rollback receipt. No Git ref was updated.');
      return record;
    },
    update(record, status, prNumber = record.prNumber) {
      const latest = read(record.type, record.slug);
      if (!latest || latest.sourceSha !== record.sourceSha || latest.baseSha !== record.baseSha || latest.treeSha !== record.treeSha) throw new Error('The stored publication receipt changed. Reopen the latest receipt.');
      if (latest.status === 'live' && status !== 'live') return latest;
      const updated = cleanReceipt({ ...latest, status, prNumber, updatedAt: now() });
      if (!updated) throw new Error('Invalid publication receipt status.');
      storage.setItem(key(record.type, record.slug), JSON.stringify(updated));
      return updated;
    },
    forget(record) {
      const latest = read(record.type, record.slug);
      if (!latest || latest.sourceSha !== record.sourceSha) throw new Error('The stored publication receipt changed. Reopen the latest receipt.');
      storage.removeItem(key(record.type, record.slug));
    }
  };
}

/** A read-only check. Even a closed/merged PR is not deployment evidence.
 * Read the candidate's immutable JSON, compare the current authoritative
 * source, then verify the deployed source and generated page. */
export async function checkFeatureReceipt({ receipt, config, request, fetchRecords, verifyLive, productionRepo = 'joepentony-dot/ccgamer_website_new' }) {
  if (!cleanReceipt(receipt)) throw new Error('Invalid publication receipt.');
  const commit = await request('/git/commits/' + receipt.sourceSha);
  if (commit?.sha !== receipt.sourceSha || commit.tree?.sha !== receipt.treeSha ||
      commit.parents?.length !== 1 || commit.parents[0].sha !== receipt.baseSha) throw new Error('The prepared commit could not be verified. Inspect GitHub before submitting this feature again.');
  const intendedRecords = await fetchRecords(receipt.type, receipt.sourceSha);
  if (!Array.isArray(intendedRecords)) throw new Error('Prepared catalogue could not be read.');
  const matches = intendedRecords.filter(record => featureKey(record) === receipt.type + ':' + receipt.slug);
  if (matches.length !== 1 || matches[0].youtubeId !== receipt.videoId) throw new Error('The prepared record does not match its publication receipt.');
  const entry = matches[0];
  const head = await readPublishingHead(request, config.branch);
  const currentRecords = await fetchRecords(receipt.type, head);
  if (!Array.isArray(currentRecords)) throw new Error('Current catalogue could not be read.');
  const current = currentRecords.filter(record => featureKey(record) === featureKey(entry));
  if (current.length === 1 && sameGameRecord(entry, current[0])) {
    if (config.branch !== 'main' || (config.owner + '/' + config.repo).toLowerCase() !== productionRepo.toLowerCase()) return { status: 'accepted', message: 'The exact source is saved on the configured repository and branch. This is not the production main deployment.' };
    if (await verifyLive(entry, currentRecords)) {
      if(await readPublishingHead(request,config.branch)!==head)return {status:'accepted',message:'Main changed during live verification. Recheck the saved receipt before submitting again.'};
      return { status: 'live', message: 'Exact current source and public watch page verified live.' };
    }
    return { status: 'accepted', message: 'Exact source is saved on main; public deployment is still unconfirmed. Do not submit again.' };
  }
  if (config.branch === 'main') {
    const review = await readSavedPublisherReview({ request, config, identity: receipt.identity, baseSha: receipt.baseSha, treeSha: receipt.treeSha });
    if (review.state === 'open') return { status: 'review', prNumber: review.prNumber, message: `Review #${review.prNumber} is open. Independent review and merge are still required.` };
    if (review.state === 'branch-saved') return { status: 'unconfirmed', message: 'The exact review branch exists, but no open pull request was confirmed. Inspect GitHub; recovery does not create or merge a PR.' };
    if (review.state === 'closed') return { status: 'unconfirmed', prNumber: review.prNumber, message: 'The earlier review is closed and the exact source is not current on main. Inspect the PR and newer catalogue changes.' };
  }
  return { status: 'unconfirmed', message: 'The exact prepared source is not current on the configured branch. Inspect GitHub before retrying; recovery makes no writes.' };
}
