import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const completionGuard = fs.readFileSync('admin/js/content-publisher-completion-guard.js', 'utf8');

test('optional enrichment leaves a verified release live', () => {
  const reconciler = fs.readFileSync('admin/js/content-publisher-status-reconciler.js', 'utf8');
  assert.doesNotMatch(completionGuard, /setPipelineStep\('live'|fetchPendingLemonSlugs/);
  assert.match(reconciler, /publisher-enrichment-pending\.json/);
  assert.match(reconciler, /Deployed live\. Optional enrichment pending/);
});
