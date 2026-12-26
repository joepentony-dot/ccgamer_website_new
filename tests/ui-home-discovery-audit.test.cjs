'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const audit = 'scripts/audit-ui-regression-fixes.js';
const fixturePaths = [
    audit,
    'home.html',
    'js/ccg-mode-engine.js',
    'tests/mode-engine-runtime.test.cjs',
    'js/ccg-nav-core.js',
    'js/ccg-ui-regression-fixes.js',
    'resources/css/ccg-ui-regression-fixes.css',
    'zzap64/index.html',
    'games/publishers/index.html',
    'terms.html', 'privacy.html', 'cookies.html', 'affiliate-disclosure.html',
    'resources/audio/mode/lemmings-lets-go.mp3'
];

const home = fs.readFileSync(path.join(root, 'home.html'), 'utf8');
const launchpad = home.match(/<nav class="home-archive-launchpad"[^>]*>[\s\S]*?<\/nav>/)?.[0];
const panel = home.match(/<div class="home-discovery-platforms__routes">[\s\S]*?<\/div>/)?.[0];
assert.ok(launchpad, 'expected approved launchpad fixture');
assert.ok(panel, 'expected approved Commodore Years route panel fixture');

function runAudit(html) {
    const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'ccg-home-discovery-audit-'));
    try {
        for (const rel of fixturePaths) {
            const destination = path.join(temp, rel);
            fs.mkdirSync(path.dirname(destination), { recursive: true });
            fs.copyFileSync(path.join(root, rel), destination);
        }
        fs.writeFileSync(path.join(temp, 'home.html'), html);
        const result = spawnSync(process.execPath, [path.join(temp, audit)], {
            cwd: temp, encoding: 'utf8', timeout: 10000
        });
        assert.ifError(result.error);
        return result;
    } finally {
        fs.rmSync(temp, { recursive: true, force: true });
    }
}

function expectRejected(mutation, message) {
    assert.notEqual(mutation, home, 'mutation must change the fixture');
    const result = runAudit(mutation);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stderr.includes(message), result.stderr);
}

test('the real approved homepage passes the complete UI audit', () => {
    const result = runAudit(home);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.match(result.stdout, /UI regression audit passed/);
});

for (const [href, label] of [
    ['/games/years/', 'Browse by Year'],
    ['/games/genres/', 'Browse by Genre'],
    ['/community/top-rated.html', 'Top Rated Games'],
    ['/games/collections/', 'Game Collections'],
    ['/zzap64/', 'Zzap!64 Archive']
]) {
    test('the audit rejects removal of the actual discovery panel link ' + href, () => {
        const token = `<a href="${href}">${label}</a>`;
        assert.ok(panel.includes(token), 'route must be present in the panel fixture');
        const changed = home.replace(panel, panel.replace(token, ''));
        if (['/games/genres/', '/games/collections/', '/zzap64/'].includes(href)) {
            assert.ok(changed.includes('href="' + href + '"'), 'a header link remains, but must not mask the missing panel route');
        }
        expectRejected(changed, 'Homepage Commodore Years route is missing or duplicated: ' + href);
    });
}

for (const label of ['Games', 'Find Me a Game', 'Choose Your Own Adventure', 'Retro Quiz', 'Publishers', 'Music Hub', 'Retro Specials']) {
    test('the audit rejects a changed launchpad card title ' + label, () => {
        const token = '<strong class="home-archive-route__title">' + label + '</strong>';
        assert.ok(launchpad.includes(token), 'title must be present in the launchpad fixture');
        expectRejected(home.replace(launchpad, launchpad.replace(token, '<strong class="home-archive-route__title">Incorrect title</strong>')),
            'is missing: ' + token);
    });
}

test('the audit rejects a duplicated discovery-panel link', () => {
    const token = '<a href="/games/genres/">Browse by Genre</a>';
    assert.ok(panel.includes(token));
    expectRejected(home.replace(panel, panel.replace(token, token + token)),
        'Homepage Commodore Years route is missing or duplicated: /games/genres/');
});

test('the audit rejects a missing discovery panel even when header links remain', () => {
    const changed = home.replace(panel, '');
    for (const href of ['/games/genres/', '/games/collections/', '/zzap64/']) {
        assert.ok(changed.includes('href="' + href + '"'), 'header route must remain in negative fixture');
    }
    expectRejected(changed, 'Homepage Commodore Years discovery routes are missing.');
});
