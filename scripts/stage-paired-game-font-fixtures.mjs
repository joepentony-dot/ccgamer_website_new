#!/usr/bin/env node
// Prepare the existing paired Lighthouse samples using the same owned
// first-paint transforms, in the same order, as the Pages release.
// Both inputs are independent exact checkouts; no generated file is committed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const require = createRequire(import.meta.url);
const BOX_DIR = 'resources/images/games/boxes-3d';
const routeFor = slug => `games/${slug}/index.html`;
const SHA = data => createHash('sha256').update(data).digest('hex');
const boxCandidates = slug => [...new Set([slug, slug[0].toUpperCase() + slug.slice(1), slug.toUpperCase()])].map(name => name + '.webp');

function validateSlugs(slugs) {
  if (!slugs.length || slugs.length > 4 || new Set(slugs).size !== slugs.length ||
      slugs.some(slug => !/^[a-z0-9-]+$/.test(slug))) throw Error('Unexpected bounded benchmark routes');
}

export async function buildPairedFontStage(root, slugs) {
  validateSlugs(slugs);
  root = path.resolve(root);
  const owner = require(path.join(root, 'scripts/normalize-public-header-shell.js'));
  const { creditsMarkup } = await import(pathToFileURL(path.join(root, 'admin/js/content-publisher-live-verification.mjs')).href);
  const stage = fs.mkdtempSync(path.join(os.tmpdir(), 'ccg-font-pilot-'));
  const selected = slugs.map(routeFor);
  // The original first font-pilot route supports deriving the owner's CSS.
  // A verified artwork guard keeps the production generator's --check useful
  // even when all measured routes happen to have no box artwork.
  const stagedRoutes = [...new Set([...selected, ...(owner.GAME_FONT_PILOT_ROUTES || []).slice(0, 1), routeFor('ace-of-aces')])];
  const copy = relative => {
    const destination = path.join(stage, relative);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.copyFileSync(path.join(root, relative), destination);
  };
  try {
    if (!fs.statSync(path.join(root, BOX_DIR)).isDirectory()) throw Error('Missing source box-art directory');
    for (const relative of ['resources/css/ccg-master.css', 'games/games.json', ...stagedRoutes]) copy(relative);
    fs.mkdirSync(path.join(stage, BOX_DIR), { recursive: true });
    const assets = new Map();
    for (const relative of stagedRoutes) {
      const slug = relative.split('/')[1];
      const names = boxCandidates(slug).filter(name => fs.existsSync(path.join(root, BOX_DIR, name)));
      for (const name of names) copy(path.join(BOX_DIR, name));
      assets.set(slug, names[0] || null);
    }
    if (!assets.get('ace-of-aces')) throw Error('Verified artwork guard absent');
    const games = JSON.parse(fs.readFileSync(path.join(stage, 'games/games.json'), 'utf8'));
    if (!Array.isArray(games)) throw Error('Expected source catalogue array');
    const bySlug = new Map(games.map(game => [String(game?.slug || ''), game]));
    const files = new Map();
    const pilot = typeof owner.prepareGameFontPilot === 'function';
    if (pilot) {
      if (!owner.prepareGameFontPilot(stage)) throw Error('Pilot failed to stage');
      owner.prepareGameFontPilot(stage, true);
      const relative = owner.GAME_FONT_PILOT_MASTER.slice(1);
      files.set(relative, fs.readFileSync(path.join(stage, relative)));
    }
    for (const relative of selected) {
      const source = fs.readFileSync(path.join(stage, relative), 'utf8');
      const normalised = owner.normaliseHtml(source, { root, relativePath: relative });
      if (normalised.malformed || !normalised.applicable) throw Error('Invalid canonical shell: ' + relative);
      const output = pilot ? owner.applyGameFontPilot(normalised.html, relative) : normalised.html;
      fs.writeFileSync(path.join(stage, relative), output);
    }

    // This is the production owning generator (not substitute markup).
    // Its independent check enforces idempotence on the exact staged subset.
    const generator = path.join(root, 'scripts/prefill-canonical-game-boxes.mjs');
    const run = args => JSON.parse(execFileSync(process.execPath, [generator, '--root', stage, ...args], { encoding: 'utf8' }).trim());
    const generated = run([]);
    const checked = run(['--check']);
    if (checked.check !== true || checked.changed !== 0 || checked.eligible < 1) throw Error('Staged first-paint generator check failed');

    const rows = [];
    for (const slug of slugs) {
      const relative = routeFor(slug);
      if (!bySlug.has(slug)) throw Error('Sample absent from source catalogue: ' + slug);
      const data = fs.readFileSync(path.join(stage, relative));
      const html = data.toString('utf8');
      const filename = assets.get(slug);
      const marker = `data-ccg-box3d-lookup="${slug}:${filename || 'none'}"`;
      if (html.split(marker).length !== 2) throw Error('Missing/duplicate verified box lookup: ' + slug);
      const credits = filename ? creditsMarkup(bySlug.get(slug)) : '';
      if (filename && (!html.includes('data-ccg-box3d-prefilled="true"') ||
          html.includes('class="game-hero__box3d" hidden') ||
          !html.includes('src="/' + BOX_DIR + '/' + filename + '"'))) throw Error('Incorrect staged visible artwork: ' + slug);
      if (!filename && (!html.includes('class="game-hero__box3d" hidden') ||
          html.includes('data-ccg-box3d-prefilled="true"'))) throw Error('Incorrect staged missing artwork: ' + slug);
      if (credits && !html.includes(credits)) throw Error('Incorrect staged source-owned credits: ' + slug);
      files.set(relative, data);
      rows.push({ slug, box: filename, creditsPrefilled: Boolean(credits), sourceSha256: SHA(fs.readFileSync(path.join(root, relative))), stagedSha256: SHA(data) });
    }
    return { files, receipt: { generator: SHA(fs.readFileSync(generator)), generated, checked, routes: rows } };
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

async function main() {
  const [baseline, candidate, ...slugs] = process.argv.slice(2);
  if (!baseline || !candidate || path.resolve(baseline) === path.resolve(candidate) ||
      path.basename(path.resolve(baseline)) !== 'baseline' || path.basename(path.resolve(candidate)) !== 'candidate') {
    throw Error('Use distinct disposable baseline and candidate benchmark checkouts');
  }
  // Build both exact outputs before modifying either disposable checkout.
  const b = await buildPairedFontStage(baseline, slugs);
  const c = await buildPairedFontStage(candidate, slugs);
  for (const [root, output] of [[baseline, b], [candidate, c]]) {
    for (const [relative, data] of output.files) fs.writeFileSync(path.join(root, relative), data);
  }
  const receipt = { baseline: b.receipt, candidate: c.receipt };
  fs.mkdirSync('font-pilot-reports', { recursive: true });
  fs.writeFileSync('font-pilot-reports/paired-stage-receipt.json', JSON.stringify(receipt, null, 2) + '\n');
  console.log(JSON.stringify(receipt));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) await main();
