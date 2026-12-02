import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const optimizer = fs.readFileSync('admin/js/content-publisher-image-optimizer.js', 'utf8');
const publisher = fs.readFileSync('admin/content-publisher.html', 'utf8');
const budget = fs.readFileSync('scripts/image-performance-budget.py', 'utf8');
const recentContent = fs.readFileSync('js/ccg-recent-content.js', 'utf8');

test('Content Publisher loads the isolated thumbnail optimiser', () => {
  assert.match(publisher, /content-publisher-image-optimizer\.js/);
  assert.match(publisher, /content-publisher\.js/);
  assert.match(optimizer, /data-game-thumbnail-file/);
  assert.match(optimizer, /data-publish-game/);
});

test('thumbnail optimisation is local, downward-only and WebP based', () => {
  assert.match(optimizer, /MAX_WIDTH = 1280/);
  assert.match(optimizer, /MAX_HEIGHT = 960/);
  assert.match(optimizer, /maxWidth: MAX_WIDTH, maxHeight: MAX_HEIGHT/);
  assert.match(optimizer, /Math\.min\(1, maxWidth \/ sourceWidth, maxHeight \/ sourceHeight\)/);
  assert.match(optimizer, /scale \*= 0\.8/);
  assert.match(optimizer, /canvas\.toBlob\(resolve, 'image\/webp'/);
  assert.match(optimizer, /new DataTransfer\(\)/);
  assert.match(optimizer, /new File\(\[finalBlob\]/);
  assert.doesNotMatch(optimizer, /fetch\(|XMLHttpRequest|localStorage|sessionStorage/);
});

test('publisher is disabled while a thumbnail is being transformed', () => {
  assert.match(optimizer, /activeOptimisations\.size > 0/);
  assert.match(optimizer, /publishButton\.disabled = running \|\|/);
  assert.match(optimizer, /fileInput\.disabled = running \|\|/);
  assert.match(optimizer, /boxFileInput\.disabled = running \|\|/);
  assert.match(optimizer, /setBusy\('thumbnail', true\)/);
  assert.match(optimizer, /setBusy\('box', true\)/);
  assert.match(optimizer, /data-thumbnail-optimization-status/);
});

test('performance budgets apply only to added or modified raster files', () => {
  assert.match(budget, /--diff-filter=AM/);
  assert.match(budget, /f"\{base\}\.\.\.HEAD"/);
  assert.match(budget, /THUMBNAIL_PREFIX = "resources\/images\/thumbnails\/all\/"/);
  assert.match(budget, /THUMBNAIL_MAX_BYTES = 500 \* 1024/);
  assert.match(budget, /THUMBNAIL_WARN_BYTES = 350 \* 1024/);
  assert.match(budget, /GENERAL_MAX_BYTES = 2 \* 1024 \* 1024/);
  assert.match(budget, /TOTAL_CHANGED_IMAGE_BYTES = 12 \* 1024 \* 1024/);
});

test('budget validator verifies image bytes and never mutates raster assets', () => {
  assert.match(budget, /image\.verify\(\)/);
  assert.match(budget, /extension-mismatch/);
  assert.match(budget, /pixel-count/);
  assert.doesNotMatch(budget, /Image\.save\(|\.save\([^\n]*format=|\.unlink\(|shutil\.move|shutil\.rmtree|os\.remove|Path\.rename/);
});


test('Home recent-video cards request card-sized YouTube thumbnails', () => {
  assert.match(recentContent, /function cardThumbnail\(video, id\)/);
  assert.match(recentContent, /i\\\.ytimg\\\.com\\\/vi/);
  assert.match(recentContent, /mqdefault\.jpg/);
  assert.match(recentContent, /width="320"/);
  assert.match(recentContent, /height="180"/);
  assert.doesNotMatch(recentContent, /maxresdefault\.jpg/);
});
