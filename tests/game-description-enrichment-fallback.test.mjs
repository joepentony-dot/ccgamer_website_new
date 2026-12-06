import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { buildGameSeoPreview } from '../admin/js/content-publisher-source-preflight.mjs';

const require = createRequire(import.meta.url);
const { selectDescription, wordCount } = require('../scripts/build-game-description-enrichments.js');

test('uses games.json description when verified YouTube metadata is unavailable', () => {
  const description = "Ruff ’n’ Tumble is a superb 1994 Commodore Amiga run-and-gun platformer from Wunderkind Software and Renegade. Guide Ruff Rodgers through 16 action-packed stages filled with Tinheads, weapon upgrades, hidden routes and demanding platforming, all backed by detailed OCS/ECS graphics and a memorable Jason Page soundtrack.";
  assert.equal(wordCount(description), 45);
  const selected = selectDescription({ slug: 'ruff-n-tumble', description }, null, null);
  assert.equal(selected.sourceKind, 'games-json');
  assert.equal(selected.description, description);
});

test('keeps verified YouTube editorial copy ahead of the source fallback', () => {
  const youtubeDescription = Array.from({ length: 95 }, (_, index) => `word${index + 1}`).join(' ') + '.';
  const selected = selectDescription(
    {
      slug: 'verified-game',
      description: 'This source description is deliberately long enough to be a fallback. It contains enough additional wording to satisfy the minimum word requirement if the verified metadata ever disappears temporarily from the metadata store during a future publishing run. The fallback remains safe, finished copy for the archive.'
    },
    { description: youtubeDescription },
    null
  );
  assert.equal(selected.sourceKind, 'youtube');
});

test('rejects an unavailable video when the source description is also too short', () => {
  assert.throws(
    () => selectDescription({ slug: 'too-short', description: 'Too short.' }, null, null),
    /Add at least 40 words of finished source copy/
  );
});

test('five curated C64 editorial fixes survive repeatable YouTube enrichment', () => {
  const { curatedGameOverrides, selectDescription, wordCount } =
    require('../scripts/build-game-description-enrichments.js');
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const source = JSON.parse(readFileSync(join(import.meta.dirname, '../data/game-description-enrichments.json'), 'utf8'));
  for (const slug of ["asterix-and-the-magic-cauldron","barbarian-2-the-dungeon-of-drax","cybernoid","donald-ducks-playground","the-new-zealand-story"]) {
    const override = curatedGameOverrides[slug];
    assert.ok(override?.description, slug + ' must remain in the authoritative generator');
    assert.ok(wordCount(override.description) >= 90 && wordCount(override.description) <= 165, slug);
    assert.ok(override.sources.length >= 2, slug + ' must retain video and independent fact-check sources');
    const result = selectDescription(
      { slug, description: 'A generic source fallback must not be selected.' },
      { description: Array.from({ length: 105 }, () => 'unverified').join(' ') + '.' },
      override
    );
    assert.equal(result.sourceKind, 'override', slug);
    assert.equal(result.description, source.games[slug].description, slug + ' publisher source diverged');
    assert.deepEqual(override.sources, source.games[slug].sources, slug + ' citation links lost');
  }
});

test('Who Dares Wins II video stays on the approved upload with a valid SEO fallback', () => {
  const games = require('../games/games.json');
  const matches = games.filter(game => game.system === 'C64' && game.slug === 'who-dares-wins-2');
  assert.equal(matches.length, 1, 'there must be exactly one C64 Who Dares Wins II record');
  const game = matches[0];
  assert.equal(game.videoid, 'T-WeyFyllec', 'do not restore the previous YouTube uploads');
  assert.ok(wordCount(game.description) >= 40, 'retain the verified source fallback when video metadata is missing');
  const selected = selectDescription(game, null, null);
  assert.equal(selected.sourceKind, 'games-json', 'the archive must publish without YouTube metadata');
  assert.equal(selected.description, game.description);
});


test('Dungeon Master retains the antagonist name in source and YouTube enrichment', () => {
  const games = require('../games/games.json');
  const game = games.find(entry => entry.slug === 'dungeon-master');
  assert.ok(game, 'Dungeon Master must exist');
  const fallback = selectDescription(game, null, null);
  assert.match(fallback.description, /\bLord Chaos\b/);
  assert.doesNotMatch(fallback.description, /Lord mayhem/i);
  const { curatedGameOverrides } = require('../scripts/build-game-description-enrichments.js');
  const metadata = require('../data/video-metadata.json').videos[game.videoid];
  assert.ok(metadata?.description, 'verified Dungeon Master metadata must be present');
  const override = curatedGameOverrides[game.slug];
  assert.ok(override, 'preserve the curated archive description after YouTube refresh');
  const approved = "Dungeon Master is a groundbreaking first-person fantasy role-playing game released for the Commodore Amiga in 1988, developed by FTL Games and distributed in the UK by Mirrorsoft. Players select four champions from 24 available adventurers before exploring 14 dungeon levels filled with monsters, hidden passages, teleporters and intricate puzzles. Featuring real-time combat, rune-based spellcasting, character progression, potion brewing and atmospheric stereo sound effects, Dungeon Master revolutionised the dungeon-crawling RPG genre. Players must manage food, water, light and equipment whilst developing their champions' abilities and attempting to defeat Lord Chaos. Awarded a Zzap!64 Gold Medal and an outstanding 98% overall rating in April 1989, Dungeon Master influenced numerous subsequent role-playing games, including Eye of the Beholder, Black Crypt and Legend of Grimrock. It remains a landmark title in Commodore Amiga gaming history.";
  assert.equal(override.description, approved);
  assert.deepEqual(override.sources, []);
  assert.equal(fallback.description, approved);
  const selected = selectDescription(game, metadata, override);
  assert.equal(selected.sourceKind, 'override');
  assert.equal(selected.description, approved);
  const enriched = { ...game, description: selected.description };
  const snippet = require('../js/ccg-game-seo-snippet.js');
  const routes = require('../scripts/prepare-seo-game-routes.js');
  const expected = "Dungeon Master: Players must manage food, water, light and equipment whilst developing their champions' abilities and attempting to defeat Lord Chaos.";
  assert.equal(snippet.buildSnippet(enriched, game.title), expected);
  assert.equal(routes.buildRuntimeDescription(enriched, game.title), expected);
  assert.equal(buildGameSeoPreview(enriched, snippet).description, expected);
  const { buildVideoSitemap } = require('../scripts/generate-video-seo.js');
  const { readFileSync } = require('node:fs');
  const { join } = require('node:path');
  const sitemap = readFileSync(join(import.meta.dirname, '../sitemap-videos.xml'), 'utf8');
  const generatedSitemap = buildVideoSitemap([{ game: enriched, videoId: game.videoid, metadata }]);
  const rowFor = (xml) => [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>[\s\S]*?<\/url>/g)]
    .filter(match => match[1].endsWith('/games/dungeon-master/')).map(match => match[0]);
  assert.equal(rowFor(generatedSitemap).length, 1);
  assert.deepEqual(rowFor(sitemap), rowFor(generatedSitemap), 'committed video sitemap must match the curated enrichment and verified video metadata');
  const { normalizeText } = require('../scripts/build-game-description-enrichments.js');
  assert.equal(normalizeText('Defeat Lord Chaos. The Chaos Engine remains intact.'), 'Defeat Lord Chaos. The Chaos Engine remains intact.');
});
