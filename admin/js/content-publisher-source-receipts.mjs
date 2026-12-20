// Immutable, account-scoped recovery for games and award years. No token,
// description, image data or authority to mutate a ref is persisted here.
import { reviewIdentity, readSavedPublisherReview } from './content-publisher-review.mjs?v=20261220-receipts';
import { readPublishingHead, sameGameRecord } from './content-publisher-write-guard.mjs?v=20261220-edit-baseline';
import { isSafePublisherThumbnailPath, validateGameArtwork } from './content-publisher-asset-preflight.mjs';
const SHA = /^[a-f0-9]{40}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID = /^[A-Za-z0-9_-]{11}$/;
const STATES = ['prepared', 'intake', 'review', 'accepted', 'unconfirmed', 'live'];
const PRODUCTION = 'joepentony-dot/ccgamer_website_new';
export const GAME_PATH = 'games/games.json';
const BOX = 'resources/images/games/boxes-3d/';
let account = null;
export function setSourceReceiptAccount(userId) { account = userId || null; }
export function publisherAccount() { return account; }
export function publisherScope(userId, config) {
  if (!userId || !/^[A-Za-z0-9-]+$/.test(config?.owner || '') || !/^[A-Za-z0-9_.-]+$/.test(config?.repo || '') ||
      typeof config.branch !== 'string' || !config.branch || config.branch.length > 250) throw new Error('Cannot identify the account and repository for publishing recovery.');
  return [userId, (config.owner + '/' + config.repo).toLowerCase(), config.branch].map(encodeURIComponent).join(':') + ':';
}
export const isProduction = config => config?.branch === 'main' && (config.owner + '/' + config.repo).toLowerCase() === PRODUCTION;
const assetPath = path => typeof path === 'string' && /\.webp$/i.test(path) && (isSafePublisherThumbnailPath(path) || /^resources\/images\/games\/boxes-3d\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/.test(path));
const keyFor = (kind, slug) => kind === 'awards' ? reviewIdentity('awards', slug) : SLUG.test(slug || '') && slug.length <= 180 ? 'game/' + slug : '';
function clean(row) {
  if (!row || row.version !== 1 || !['game-intake','game-edit','awards'].includes(row.kind) ||
      !SHA.test(row.sourceSha || '') || !SHA.test(row.baseSha || '') || !SHA.test(row.treeSha || '') ||
      !STATES.includes(row.status) || !Number.isFinite(row.updatedAt) ||
      !Array.isArray(row.assets) || row.assets.length > 2 || new Set(row.assets).size !== row.assets.length || row.assets.some(path => !assetPath(path))) return null;
  if (row.kind === 'awards') {
    if (!/^\d{4}$/.test(row.slug) || Number(row.slug) < 1985 || Number(row.slug) > 2100 || row.assets.length || row.videoId) return null;
  } else if (!SLUG.test(row.slug || '') || row.slug.length > 180 || !ID.test(row.videoId || '')) return null;
  if (row.rollbackOf != null && (!SHA.test(row.rollbackOf) || row.kind === 'game-intake')) return null;
  if (row.prNumber != null && (!Number.isSafeInteger(row.prNumber) || row.prNumber < 1)) return null;
  return { version: 1, kind: row.kind, slug: row.slug, ...(row.videoId ? { videoId: row.videoId } : {}),
    sourceSha: row.sourceSha, baseSha: row.baseSha, treeSha: row.treeSha, assets: row.assets.slice(),
    status: row.status, updatedAt: row.updatedAt, ...(row.prNumber ? { prNumber: row.prNumber } : {}),
    ...(row.rollbackOf ? { rollbackOf: row.rollbackOf } : {}) };
}
export function openSourceReceipts({ storage, userId, config, now = Date.now }) {
  const prefix = 'ccg_source_receipt_v1:' + publisherScope(userId, config);
  const key = (kind, slug) => { const id = keyFor(kind, slug); if (!id) throw new Error('Invalid source receipt identity.'); return prefix + encodeURIComponent(id); };
  const get = (kind, slug) => {
    const raw = storage.getItem(key(kind, slug)); if (raw === null) return null;
    let row; try { row = clean(JSON.parse(raw)); } catch { /* fail closed */ }
    if (!row || key(row.kind, row.slug) !== key(kind, slug)) throw new Error('Saved source receipt is unreadable. Inspect GitHub before submitting again.');
    return row;
  };
  const requireLatest = row => {
    const latest = get(row.kind, row.slug);
    if (!latest || latest.sourceSha !== row.sourceSha || latest.baseSha !== row.baseSha || latest.treeSha !== row.treeSha) throw new Error('The receipt changed. Reopen the latest publication.');
    return latest;
  };
  const write = row => {
    const cleaned = clean(row);
    if (!cleaned) throw new Error('Cannot persist the exact source receipt.');
    storage.setItem(key(cleaned.kind, cleaned.slug), JSON.stringify(cleaned));
    if (get(cleaned.kind, cleaned.slug)?.sourceSha !== cleaned.sourceSha) throw new Error('Receipt was not retained. No Git ref may be updated.');
    return cleaned;
  };
  return {
    get,
    list() {
      const rows = [];
      for (let i = 0; i < storage.length; i++) {
        const name = storage.key(i); if (!name?.startsWith(prefix)) continue;
        try { const row = clean(JSON.parse(storage.getItem(name))); if (row && key(row.kind, row.slug) === name) rows.push(row); } catch { /* corrupt state is not trusted */ }
      }
      return rows.sort((a,b) => b.updatedAt - a.updatedAt);
    },
    assertAvailable(kind, slug) {
      const previous = get(kind, slug);
      if (previous && previous.status !== 'live') throw new Error('An earlier publication is unresolved. Check saved game / award receipts in Publishing Status before submitting again.');
    },
    prepare(revision) {
      this.assertAvailable(revision.kind, revision.slug);
      return write({ ...revision, version: 1, status: 'prepared', updatedAt: now() });
    },
    prepareRollback(prior, revision) {
      requireLatest(prior);
      if (prior.kind === 'game-intake' || prior.rollbackOf || revision.kind !== prior.kind || revision.slug !== prior.slug) throw new Error('This rollback requires a separate reviewed change.');
      return write({ ...revision, version: 1, status: 'prepared', rollbackOf: prior.sourceSha, updatedAt: now() });
    },
    update(row, status, prNumber = row.prNumber) {
      const latest = requireLatest(row);
      return write({ ...latest, status, prNumber, updatedAt: now() });
    },
    forget(row) { requireLatest(row); storage.removeItem(key(row.kind, row.slug)); }
  };
}
export function sourceReceipts(config) { return openSourceReceipts({ storage: window.localStorage, userId: account, config }); }

export async function verifyReceiptCommit(request, receipt) {
  if (!clean(receipt)) throw new Error('Invalid source receipt.');
  const commit = await request('/git/commits/' + receipt.sourceSha);
  if (commit?.sha !== receipt.sourceSha || commit.tree?.sha !== receipt.treeSha ||
      commit.parents?.length !== 1 || commit.parents[0]?.sha !== receipt.baseSha) throw new Error('The immutable receipt commit could not be verified.');
  const comparison=await request('/compare/'+receipt.baseSha+'...'+receipt.sourceSha);
  const allowed=new Set(receipt.kind==='awards'?['data/zzap64-awards/'+receipt.slug+'.json']:[GAME_PATH,...receipt.assets]);
  if (comparison?.ahead_by!==1 || comparison.behind_by!==0 || !Array.isArray(comparison.files) || !comparison.files.length ||
      comparison.files.some(file=>!allowed.has(file.filename)||file.previous_filename) ||
      (receipt.kind==='game-intake'&&!comparison.files.some(file=>file.filename===GAME_PATH))) throw new Error('Prepared commit changes paths outside the selected publication or could not be verified.');
  return comparison;
}
export async function readReceiptFile(request, path, sha) {
  try {
    const file = await request('/contents/' + path.split('/').map(encodeURIComponent).join('/') + '?ref=' + encodeURIComponent(sha));
    if (file?.type !== 'file' || !SHA.test(file.sha || '')) throw new Error('Unable to verify file identity: ' + path);
    return resolveReceiptContent(request,file,path);
  } catch (error) { if (error.status === 404) return null; throw error; }
}
// GitHub Contents omits inline bytes above 1 MiB. Resolve the exact blob
// instead of making catalogue growth break the publishing pipeline.
export async function resolveReceiptContent(request,file,path) {
  if(file?.encoding==='base64'&&typeof file.content==='string'&&file.content)return file;
  if(file?.encoding==='none'&&SHA.test(file.sha||'')) {
    const blob=await request('/git/blobs/'+file.sha);
    if(blob?.sha===file.sha&&blob.encoding==='base64'&&typeof blob.content==='string'&&blob.content)return {...file,encoding:blob.encoding,content:blob.content};
  }
  throw new Error('Unable to verify file bytes: '+path);
}
export function fileBytes(file) {
  if (!file) return null;
  return Uint8Array.from(atob(file.content.replace(/\s+/g, '')), char => char.charCodeAt(0));
}
export function fileJson(file) {
  if (!file) return null;
  return JSON.parse(new TextDecoder().decode(fileBytes(file)));
}
const uniqueGame = (games, slug) => {
  if (!Array.isArray(games)) throw new Error('Game catalogue could not be verified.');
  const found = games.filter(game => String(game?.slug || '').toLowerCase() === slug.toLowerCase());
  if (found.length > 1) throw new Error('Game identity is duplicated.');
  return found[0] || null;
};
const ownEqual = (a,b,key) => Object.hasOwn(a,key) === Object.hasOwn(b,key) && sameGameRecord(a[key],b[key]);
// Explicitly allow only fields that do not affect generated canonical HTML
// (including the static editorial rating stage). Unknown fields remain strict.
const RUNTIME_ONLY_GAME_FIELDS = new Set(['collections','pdf','disk','download_status','lemon','zzap']);
const editedKeys = (before, intended) => [...new Set([...Object.keys(before),...Object.keys(intended)])].filter(key => !ownEqual(before,intended,key));
export function gameEditMatches(before, intended, current) {
  return Boolean(before && intended && current && ['slug','id','system'].every(key => ownEqual(before,intended,key) && ownEqual(intended,current,key)) &&
    editedKeys(before,intended).every(key => ownEqual(intended,current,key)));
}
function gameIntakeMatches(intended, current) {
  if(!intended||!current)return false;
  // Enrichment may append verified magazine/source links or new credit fields,
  // but it must not erase supplied source links or editorial values.
  return Object.keys(intended).every(key => {
    if(['lemon','zzap'].includes(key)&&Array.isArray(intended[key])&&Array.isArray(current[key])) return intended[key].every(value=>current[key].some(other=>sameGameRecord(value,other)));
    if(key==='credits'&&intended.credits&&current.credits) return Object.keys(intended.credits).every(field=>ownEqual(intended.credits,current.credits,field));
    return ownEqual(intended,current,key);
  });
}
export function planGameEditRollback({ receipt, previous, submitted, current }) {
  if (receipt.kind !== 'game-edit' || receipt.rollbackOf) throw new Error('Only the original existing-game edit can be rolled back here. Removal of a newly added route requires separate review.');
  const before = uniqueGame(previous, receipt.slug), intended = uniqueGame(submitted, receipt.slug), latest = uniqueGame(current, receipt.slug);
  if (!before || !intended || intended.videoid !== receipt.videoId || !gameEditMatches(before,intended,latest)) throw new Error('Current edited fields differ from the saved revision. Rollback would overwrite newer work or migrate a route.');
  const restored = { ...latest };
  for (const key of editedKeys(before,intended)) {
    if (Object.hasOwn(before,key)) Object.defineProperty(restored,key,{value:before[key],enumerable:true,writable:true,configurable:true});
    else delete restored[key];
  }
  if (current.some(game => game !== latest && (String(game?.slug || '').toLowerCase() === String(restored.slug).toLowerCase() ||
      String(game?.id || '').toLowerCase() === String(restored.id).toLowerCase() || game.thumbnail === restored.thumbnail))) throw new Error('Restoring the prior game would conflict with another record.');
  return { before, intended, latest, restored, records: current.map(game => game === latest ? restored : game), changed: !sameGameRecord(restored, latest) };
}
export function planAwardsRollback({ receipt, before, intended, current }) {
  if (receipt.kind !== 'awards' || receipt.rollbackOf || before !== null || !Array.isArray(intended) || !intended.length ||
      !intended.every(row => Number(row?.year) === Number(receipt.slug)) || !sameGameRecord(intended,current)) throw new Error('The award year is not an unchanged newly added year. Nothing can be removed automatically.');
  return { path: 'data/zzap64-awards/' + receipt.slug + '.json', recordCount: intended.length };
}
export function awardKey(row) { return [Number(row.year), String(row.month).toLowerCase(), String(row.system).toLowerCase(), String(row.title).trim()].join('|'); }
export function awardsDeploymentMatches(year, expected, source, reviewMap) {
  const prefix = year + '|';
  if (!reviewMap || !Array.isArray(reviewMap.years) || !reviewMap.entries || typeof reviewMap.entries !== 'object') return false;
  const keys = Object.keys(reviewMap.entries).filter(key => key.startsWith(prefix));
  if (expected === null) return source === null && !reviewMap.years.map(Number).includes(Number(year)) && keys.length === 0;
  if (!Array.isArray(expected) || !expected.length || !sameGameRecord(expected,source) || !reviewMap.years.map(Number).includes(Number(year))) return false;
  const wanted = expected.map(awardKey);
  return new Set(wanted).size === wanted.length && keys.length === wanted.length && wanted.every(key => {
    const row = reviewMap.entries[key];
    if (row?.precision !== 'page') return false;
    try {
      const url = new URL(row.url);
      return url.protocol === 'https:' && ['www.zzap64.co.uk','zzap64.co.uk'].includes(url.hostname) &&
        !url.username && !url.password && !url.port && url.pathname === '/cgi-bin/displaypage.pl' &&
        /^\d+$/.test(url.searchParams.get('issue') || '') && /^\d+$/.test(url.searchParams.get('page') || '') &&
        Number(url.searchParams.get('issue')) === Number(row.issue) && Number(url.searchParams.get('page')) === Number(row.page);
    } catch { return false; }
  });
}
const shaOf = file => file?.sha || null;
function permittedGameAssets(before, intended, assets) {
  const allowed = new Set([before?.thumbnail, intended?.thumbnail, BOX + intended?.slug + '.webp']);
  if (assets.some(path => !allowed.has(path))) throw new Error('Receipt artwork is outside the selected game.');
}
export async function planSourceRollback({ receipt, request, head }) {
  await verifyReceiptCommit(request, receipt);
  if (receipt.kind === 'game-intake' || receipt.rollbackOf) throw new Error('New game route removal or a second rollback needs a separate reviewed change.');
  if (receipt.kind === 'awards') {
    const path = 'data/zzap64-awards/' + receipt.slug + '.json';
    const [before,intended,current] = await Promise.all([receipt.baseSha,receipt.sourceSha,head].map(sha => readReceiptFile(request,path,sha).then(fileJson)));
    const plan = planAwardsRollback({receipt,before,intended,current});
    return { files:[{path, delete:true}], title:'Remove newly added award year ' + receipt.slug + ' (' + plan.recordCount + ' records)', videoId:undefined };
  }
  const [previous,submitted,current] = await Promise.all([receipt.baseSha,receipt.sourceSha,head].map(sha => readReceiptFile(request,GAME_PATH,sha).then(fileJson)));
  const plan = planGameEditRollback({receipt,previous,submitted,current});
  permittedGameAssets(plan.before,plan.intended,receipt.assets);
  const files = plan.changed ? [{path:GAME_PATH,text:JSON.stringify(plan.records,null,2)+'\n'}] : [];
  for (const path of receipt.assets) {
    const [before,intended,latest] = await Promise.all([receipt.baseSha,receipt.sourceSha,head].map(sha => readReceiptFile(request,path,sha)));
    if (!intended || shaOf(latest) !== shaOf(intended)) throw new Error('Current artwork differs from the saved edit: ' + path);
    if (shaOf(before) === shaOf(intended)) continue;
    if (plan.records.some(game => game.slug !== receipt.slug && game.thumbnail === path)) throw new Error('Another game now uses this artwork: ' + path);
    if (before) {
      if (!validateGameArtwork(fileBytes(before), {path,maxBytes:500*1024}).ok) throw new Error('Prior artwork no longer meets the WebP budget. Separate review required: ' + path);
      files.push({path,blobSha:before.sha});
    } else {
      if (plan.restored.thumbnail === path) throw new Error('Restored catalogue still references artwork that would be removed.');
      files.push({path,delete:true});
    }
  }
  if (!files.length) throw new Error('No reversible changes were detected.');
  return {files,title:'Restore prior fields and artwork for ' + plan.restored.title,videoId:plan.restored.videoid};
}
export async function checkSourceReceipt({receipt,config,request,verifyGame,verifyAwards}) {
  const preparedComparison=await verifyReceiptCommit(request, receipt);
  const head = await readPublishingHead(request,config.branch);
  let matches = false, expected, assets = [], boxArtworkOnly = false, thumbnailArtworkOnly = null, catalogueOnlyBaseSha = null;
  if (receipt.kind === 'awards') {
    const path = 'data/zzap64-awards/' + receipt.slug + '.json';
    expected = fileJson(await readReceiptFile(request,path,receipt.sourceSha));
    if (receipt.rollbackOf ? expected !== null : !Array.isArray(expected) || !expected.length || !expected.every(row=>Number(row.year)===Number(receipt.slug))) throw new Error('Prepared award year does not match the receipt.');
    matches = sameGameRecord(expected,fileJson(await readReceiptFile(request,path,head)));
  } else {
    const [previous,submitted,current] = await Promise.all([receipt.baseSha,receipt.sourceSha,head].map(sha=>readReceiptFile(request,GAME_PATH,sha).then(fileJson)));
    const before=uniqueGame(previous,receipt.slug), intended=uniqueGame(submitted,receipt.slug), latest=uniqueGame(current,receipt.slug);
    if (!intended || intended.videoid !== receipt.videoId) throw new Error('Prepared game does not match the receipt.');
    permittedGameAssets(before,intended,receipt.assets);
    matches = receipt.kind === 'game-intake' ? !before && gameIntakeMatches(intended,latest) : gameEditMatches(before,intended,latest);
    expected=latest;
    // Some runtime catalogue fields do not change canonical HTML. This
    // proof is limited to a nonempty, allowlisted single-record edit with
    // exact current source, unchanged sibling records and no asset mutation.
    // It does not waive publishing workflow or metadata validation.
    const changedFields=before && intended ? editedKeys(before,intended) : [];
    if (receipt.kind === 'game-edit' && before && intended && matches &&
        sameGameRecord(intended,latest) && receipt.assets.length === 0 &&
        preparedComparison.files.length === 1 && preparedComparison.files[0].filename === GAME_PATH &&
        changedFields.length > 0 && changedFields.every(key=>RUNTIME_ONLY_GAME_FIELDS.has(key)) &&
        sameGameRecord(previous.filter(game=>game!==before),submitted.filter(game=>game!==intended))) {
      catalogueOnlyBaseSha=receipt.baseSha;
    }
    const verifyPaths=new Set(receipt.assets);
    if(receipt.kind==='game-intake' || before?.thumbnail!==intended.thumbnail) {
      if(!isSafePublisherThumbnailPath(intended.thumbnail))throw new Error('Prepared thumbnail path is invalid.');
      verifyPaths.add(intended.thumbnail);
    }
    if(receipt.kind==='game-intake') {
      const optional=BOX+receipt.slug+'.webp';
      // Reused artwork is not a changed Git path but still requires parity.
      if(await readReceiptFile(request,optional,receipt.sourceSha))verifyPaths.add(optional);
    }
    for (const path of verifyPaths) {
      const [wanted,now] = await Promise.all([receipt.sourceSha,head].map(sha=>readReceiptFile(request,path,sha)));
      if (shaOf(wanted)!==shaOf(now) || (path===intended.thumbnail && !wanted)) matches=false;
      assets.push({path,file:wanted});
    }
    // A box-only edit creates no source HTML revision. Classify it from the
    // verified immutable source snapshots, never from mutable UI fields.
    boxArtworkOnly = receipt.kind === 'game-edit' && sameGameRecord(previous,submitted) &&
      assets.length === 1 && assets[0].path === BOX + receipt.slug + '.webp' &&
      preparedComparison.files.some(file=>file.filename===assets[0].path) &&
      Boolean(assets[0].file || receipt.rollbackOf);
    // A same-path, same-dimension replacement of an existing WebP may leave
    // the canonical HTML unchanged. Only an exact asset-only immutable diff
    // can use this path; the live verifier also checks the hero dimensions.
    if (receipt.kind === 'game-edit' && sameGameRecord(previous,submitted) && sameGameRecord(intended,latest) &&
        assets.length === 1 && assets[0].file && assets[0].path === intended.thumbnail &&
        preparedComparison.files.length === 1 && preparedComparison.files[0].filename === intended.thumbnail) {
      const prior = await readReceiptFile(request,intended.thumbnail,receipt.baseSha);
      if (prior && prior.sha !== assets[0].file.sha) {
        const oldImage=validateGameArtwork(fileBytes(prior),{path:intended.thumbnail});
        const newImage=validateGameArtwork(fileBytes(assets[0].file),{path:intended.thumbnail});
        if(oldImage.ok && newImage.ok && oldImage.width===newImage.width && oldImage.height===newImage.height)
          thumbnailArtworkOnly={path:intended.thumbnail,width:newImage.width,height:newImage.height};
      }
    }
    if (receipt.kind === 'game-intake' && !matches && !latest) {
      try {
        const ref=await request('/git/ref/heads/admin/intake-'+receipt.slug);
        if (ref?.object?.sha===receipt.sourceSha && ref.ref==='refs/heads/admin/intake-'+receipt.slug) {
          if (current.some(game=>String(game.id||'').toLowerCase()===String(intended.id||'').toLowerCase()||game.thumbnail===intended.thumbnail)) throw new Error('Current catalogue conflicts with the saved intake.');
          const ancestry=await request('/compare/'+receipt.baseSha+'...'+head);
          if(ancestry?.behind_by!==0)throw new Error('Saved intake parent is not an ancestor of current main. Inspect GitHub before dispatch.');
          if(!isProduction(config))return {status:'intake',message:'Exact intake is saved outside production. Workflow dispatch is disabled.'};
          return {status:'intake',resume:true,message:'Exact intake branch is saved. Resume the existing build; do not submit a new game.'};
        }
      } catch(error) { if(error.status!==404) throw error; }
    }
  }
  let revision=receipt.sourceSha, review;
  if (receipt.kind !== 'game-intake' && config.branch==='main') {
    const identity=reviewIdentity(receipt.kind,receipt.slug);
    // Even a merged review is not live evidence. Its merge revision can be used
    // only when the PR still identifies the exact prepared tree and parent.
    review=await readSavedPublisherReview({request,config,identity,baseSha:receipt.baseSha,treeSha:receipt.treeSha});
    if (review.state==='open') return {status:'review',prNumber:review.prNumber,message:'Review is open; independent review and merge are still required.'};
    if (review.state==='closed' && matches) {
      const pr=await request('/pulls/'+review.prNumber);
      if (pr?.merged===true && SHA.test(pr.merge_commit_sha||'') &&
          pr.head?.sha && pr.base?.ref==='main' && pr.base?.repo?.full_name?.toLowerCase()===(config.owner+'/'+config.repo).toLowerCase()) {
        const commit=await request('/git/commits/'+pr.head.sha);
        if (commit?.sha===pr.head.sha && commit.tree?.sha===receipt.treeSha && commit.parents?.length===1 && commit.parents[0]?.sha===receipt.baseSha) revision=pr.merge_commit_sha;
      }
    }
  }
  if (matches) {
    if (!isProduction(config)) return {status:'accepted',message:'Exact intended source saved outside production main. Live verification not attempted.'};
    const live=receipt.kind==='awards' ? await verifyAwards(receipt.slug,expected) : await verifyGame({receipt,revision,expected,assets,boxArtworkOnly,thumbnailArtworkOnly,catalogueOnlyBaseSha});
    if (live && await readPublishingHead(request,config.branch)===head) return {status:'live',message:'Current source and public deployment verified.'};
    return {status:'accepted',message:'Intended source matches current main. Public deployment is not yet confirmed.'};
  }
  return {status:'unconfirmed',prNumber:review?.prNumber,message:'Exact intended source not confirmed. Inspect GitHub; no ref or workflow was changed.'};
}
