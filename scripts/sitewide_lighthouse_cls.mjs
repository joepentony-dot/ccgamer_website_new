// Retry only an absent or invalid mobile CLS value, not a poor valid score.
// Keep all metrics from one navigation; never select the better of two scores.
export async function readLighthouseWithClsRetry(read, device) {
  const first = await read();
  const cls = first?.lhr?.audits?.["cumulative-layout-shift"]?.numericValue;
  if (device !== "mobile" || (Number.isFinite(cls) && cls >= 0)) {
    return { runner: first, attempts: 1, retry_error: null };
  }
  try {
    const second = await read();
    return { runner: second, attempts: 2, retry_error: null };
  } catch (error) {
    return { runner: first, attempts: 2, retry_error: String(error?.message || error).slice(0, 300) };
  }
}

// Bounded shift evidence for every affected route, not just worst performance.
export function compactClsEvidence(audits) {
  const modern = audits?.["layout-shifts"]?.details?.items;
  const insight = audits?.["cls-culprits-insight"]?.details?.items;
  const fallback = audits?.["layout-shift-elements"]?.details?.items;
  const tables = Array.isArray(insight) ? insight.flatMap(item =>
    item?.type === "table" && Array.isArray(item.items) ? item.items : []) : [];
  const rows = [modern, tables, fallback].find(items =>
    Array.isArray(items) && items.some(row => typeof row?.node?.selector === "string" &&
      Number.isFinite(row.score) && row.score > 0)) || [];
  return rows.filter(row => typeof row?.node?.selector === "string" &&
      Number.isFinite(row.score) && row.score > 0)
    .sort((left, right) => right.score - left.score).slice(0, 5)
    .map(row => ({
      selector: row.node.selector.slice(0, 300),
      shift_score: row.score,
      causes: (Array.isArray(row.subItems?.items) ? row.subItems.items : [])
        .filter(item => typeof item?.cause === "string").slice(0, 3)
        .map(item => item.cause.slice(0, 160)),
    }));
}

export function mobileClsQueue(results) {
  return results.filter(item => item.device === "mobile" && !item.error &&
      Number.isFinite(item.metrics?.cls) && item.metrics.cls > 0.1)
    .sort((left, right) => right.metrics.cls - left.metrics.cls || left.url.localeCompare(right.url))
    .map(item => ({
      url: item.url, family: item.family, cls: item.metrics.cls,
      priority: item.metrics.cls > 0.25 ? "poor" : "needs-improvement",
      evidence_available: Array.isArray(item.cls_evidence) && item.cls_evidence.length > 0,
      shifts: item.cls_evidence || [],
    }));
}

// Distinguish missing shards and missing scores from successful measurements.
export function mobileClsCoverage(payloads, results) {
  const mobile = payloads.filter(p => p.device === "mobile");
  const declarations = [...new Set(mobile.map(p => p.discovered_routes))];
  const shardCounts = [...new Set(mobile.map(p => p.shard_count))];
  const expected = declarations.length === 1 && Number.isInteger(declarations[0]) && declarations[0] > 0 ? declarations[0] : null;
  const expectedShards = shardCounts.length === 1 && Number.isInteger(shardCounts[0]) && shardCounts[0] > 0 ? shardCounts[0] : null;
  const shardIds = mobile.map(p => p.shard_index);
  const shardSet = new Set(shardIds);
  const rows = results.filter(r => r.device === "mobile");
  const routes = new Set(rows.map(r => r.url));
  const valid = new Set(rows.filter(r => !r.error && Number.isFinite(r.metrics?.cls) && r.metrics.cls >= 0).map(r => r.url));
  const missingShards = expectedShards === null ? null :
    Array.from({length: expectedShards}, (_, i) => i).filter(i => !shardSet.has(i));
  const duplicateRows = rows.length - routes.size;
  const duplicateShards = shardIds.length - shardSet.size;
  const complete = expected !== null && expectedShards !== null &&
    missingShards.length === 0 && duplicateShards === 0 &&
    shardIds.every(i => Number.isInteger(i) && i >= 0 && i < expectedShards) &&
    routes.size === expected && duplicateRows === 0 && valid.size === expected;
  return { complete, expected_routes: expected, observed_routes: routes.size,
    measured_routes: valid.size, unmeasured_observed_routes: routes.size - valid.size,
    missing_route_count: expected === null ? null : Math.max(0, expected - routes.size),
    expected_shards: expectedShards, observed_shards: shardSet.size,
    missing_shards: missingShards, duplicate_rows: duplicateRows, duplicate_shards: duplicateShards,
    unmeasured_urls: [...routes].filter(url => !valid.has(url)).sort() };
}
