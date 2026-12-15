import { execFileSync } from 'node:child_process';
import { isDeepStrictEqual } from 'node:util';
import fs from 'node:fs';
import { validateGameArtwork } from '../admin/js/content-publisher-asset-preflight.mjs';

const catalogue = 'games/games.json';
const git = (args, options = {}) => execFileSync('git', args, {
  encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, ...options
});
const readCatalogue = ref => JSON.parse(git(['show', ref + ':' + catalogue]));
const identity = value => String(value ?? '').toLowerCase();

const [slug, sha, extra] = (process.env.CCG_GAME_INTAKE || '').split(':');
if (extra !== undefined || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) ||
    slug.length > 100 || !/^[a-f0-9]{40}$/.test(sha || '')) {
  throw Error('Expected the saved game slug and exact source SHA.');
}

git(['fetch', '--no-tags', 'origin', 'refs/heads/admin/intake-' + slug]);
if (git(['rev-parse', 'FETCH_HEAD']).trim() !== sha) throw Error('Saved intake revision changed.');
const [commit, parent, ...parents] = git(['rev-list', '--parents', '-n', '1', sha]).trim().split(' ');
if (commit !== sha || !parent || parents.length) throw Error('Expected one saved intake commit.');
git(['merge-base', '--is-ancestor', parent, 'HEAD']);

const base = readCatalogue(parent);
const saved = readCatalogue(sha);
const entries = saved.filter(game => identity(game.slug) === slug);
const entry = entries[0];
const unchanged = new Map(base.map(game => [identity(game.slug), game]));
if (entries.length !== 1 || saved.length !== base.length + 1 || unchanged.size !== base.length ||
    unchanged.has(slug) || new Set(saved.map(game => identity(game.slug))).size !== saved.length || saved.some(game => game !== entry && !isDeepStrictEqual(unchanged.get(identity(game.slug)), game))) {
  throw Error('Saved intake must add exactly one game and preserve every existing record.');
}

const thumbnail = 'resources/images/thumbnails/all/' + slug + '.webp';
const box = 'resources/images/games/boxes-3d/' + slug + '.webp';
if (entry.thumbnail !== thumbnail) throw Error('Saved intake does not use its canonical thumbnail.');
const assetLimits = new Map([[thumbnail, 500 * 1024], [box, 500 * 1024]]);
const paths = git(['diff', '--no-renames', '--name-only', '-z', parent, sha]).split('\0').filter(Boolean);
if (!paths.includes(catalogue) || paths.some(path => path !== catalogue && !assetLimits.has(path))) {
  throw Error('Saved intake contains paths outside the game and its artwork.');
}

const current = readCatalogue('HEAD');
const published = current.find(game => identity(game.slug) === slug ||
  identity(game.id) === identity(entry.id) || game.thumbnail === thumbnail);
if (published) {
  if (!isDeepStrictEqual(published, entry) || !fs.existsSync('games/' + slug + '/index.html')) {
    throw Error('Current main already uses this slug, game ID or thumbnail. Resolve the conflict before retrying.');
  }
  console.log('This saved intake already has a canonical game page on main.');
  fs.appendFileSync(process.env.GITHUB_OUTPUT, 'already_published=true\n');
  process.exit(0);
}

for (const [path, maxBytes] of assetLimits) {
  if (!paths.includes(path)) continue;
  const savedTree = git(['ls-tree', sha, '--', path]).trim();
  const currentTree = git(['ls-tree', 'HEAD', '--', path]).trim();
  if (!savedTree.startsWith('100644 blob ') || (currentTree && currentTree !== savedTree)) {
    throw Error('Artwork is missing, unsafe or conflicts with current main: ' + path);
  }
  const bytes = git(['show', sha + ':' + path], { encoding: 'buffer' });
  const result = validateGameArtwork(bytes, { path, maxBytes });
  if (!result.ok) throw Error('Invalid saved artwork: ' + result.errors.join(' '));
  git(['restore', '--source=' + sha, '--staged', '--worktree', '--', path]);
}

const sortTitle = game => String(game.sorttitle || game.title || game.slug || game.id || '').toLowerCase();
current.push(entry);
current.sort((a, b) => sortTitle(a).localeCompare(sortTitle(b), 'en', { numeric: true, sensitivity: 'base' }));
fs.writeFileSync(catalogue, JSON.stringify(current, null, 2) + '\n');
fs.appendFileSync(process.env.GITHUB_OUTPUT, 'sha=' + sha + '\n');
console.log('Applied saved game intake for ' + slug + ' to the isolated build.');
