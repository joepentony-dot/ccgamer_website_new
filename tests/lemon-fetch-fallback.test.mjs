import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url);
const {
  fetchLemonHtml,
  validateLemonGameHtml,
  parseWaybackSnapshot,
  waybackAvailabilityUrl,
  waybackRawUrl
} = require('../scripts/lemon-fetch.js');

test('Lemon archive fallback asks Wayback for the exact original game URL', () => {
  assert.equal(
    waybackAvailabilityUrl('https://www.lemonamiga.com/game/road-rash'),
    'https://archive.org/wayback/available?url=https%3A%2F%2Fwww.lemonamiga.com%2Fgame%2Froad-rash'
  );
});

test('Lemon archive fallback accepts only an available HTTP 200 snapshot', () => {
  assert.deepEqual(
    parseWaybackSnapshot({
      archived_snapshots: {
        closest: {
          available: true,
          status: '200',
          timestamp: '20260901012345',
          url: 'http://web.archive.org/web/20260901012345/https://www.lemonamiga.com/game/road-rash'
        }
      }
    }),
    {
      url: 'http://web.archive.org/web/20260901012345/https://www.lemonamiga.com/game/road-rash',
      timestamp: '20260901012345'
    }
  );

  assert.equal(parseWaybackSnapshot({ archived_snapshots: {} }), null);
  assert.equal(parseWaybackSnapshot({ archived_snapshots: { closest: { available: true, status: '404', url: 'x' } } }), null);
});

test('Lemon archive fallback converts a Wayback capture to raw id_ HTML', () => {
  assert.equal(
    waybackRawUrl('http://web.archive.org/web/20260901012345/https://www.lemonamiga.com/game/road-rash'),
    'https://web.archive.org/web/20260901012345id_/https://www.lemonamiga.com/game/road-rash'
  );
  assert.equal(waybackRawUrl('https://example.com/not-wayback'), '');
});

const gameUrl = 'https://www.lemonamiga.com/game/dungeon-master';
const gameHtml = '<html><head><link rel="canonical" href="' + gameUrl + '"></head><body>' + 'game '.repeat(150) + '</body></html>';
const softError = '<html><head><title>Access denied</title></head><body>' + 'blocked '.repeat(150) + '</body></html>';

test('rejects HTTP 200 non-game documents and cross-platform canonicals', () => {
  assert.equal(validateLemonGameHtml(softError, gameUrl), false);
  assert.equal(validateLemonGameHtml(gameHtml.replace('lemonamiga.com', 'lemon64.com'), gameUrl), false);
  assert.equal(validateLemonGameHtml(gameHtml.replace('/game/dungeon-master', '/'), gameUrl), false);
  assert.equal(validateLemonGameHtml(gameHtml, gameUrl), true);
  assert.equal(validateLemonGameHtml(gameHtml, 'https://www.lemonamiga.com/game/dungeonmaster'), true);
});

test('HTTP 200 soft error triggers archived game recovery', async (context) => {
  const capture = 'https://web.archive.org/web/20260901012345/' + gameUrl;
  const calls = [];
  context.mock.method(globalThis, 'fetch', async (url) => {
    calls.push(String(url));
    if (calls.length === 1) return new Response(softError);
    if (calls.length === 2) return Response.json({ archived_snapshots: { closest: { available: true, status: '200', url: capture } } });
    return new Response(gameHtml);
  });
  const result = await fetchLemonHtml(gameUrl, { retries: 1 });
  assert.equal(result.source, 'wayback');
  assert.equal(result.html, gameHtml);
  assert.deepEqual(calls, [gameUrl, waybackAvailabilityUrl(gameUrl), waybackRawUrl(capture)]);
});

test('invalid live and archived documents fail closed', async (context) => {
  const capture = 'https://web.archive.org/web/20260901012345/' + gameUrl;
  context.mock.method(globalThis, 'fetch', async (url) => String(url).startsWith('https://archive.org/')
    ? Response.json({ archived_snapshots: { closest: { available: true, status: '200', url: capture } } })
    : new Response(softError));
  await assert.rejects(fetchLemonHtml(gameUrl, { retries: 1 }), /live source failed.*archived fallback failed/);
});
