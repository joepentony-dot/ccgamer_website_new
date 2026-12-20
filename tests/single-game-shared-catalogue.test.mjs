import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";

const read = (path) => fs.readFileSync(path, "utf8");
const globalJs = read("js/ccg-global.js");
const start = globalJs.indexOf('    if (document.documentElement.getAttribute("data-ccg-page") === "single-game") {');
const end = globalJs.indexOf("    /* ======================================================", start);
assert.ok(start > 0 && end > start, "Shared request code remains self-contained");
const fixture = globalJs.slice(start, end);

function setup(fetch, page = "single-game") {
    const window = { ccgGetSiteRoot: () => "/" };
    const document = { documentElement: { getAttribute: () => page } };
    vm.runInNewContext(fixture, { window, document, fetch });
    return window;
}

test("single game shares one full catalogue transfer and one parse", async () => {
    let requests = 0;
    let parses = 0;
    const window = setup((url, options) => {
        requests++;
        assert.equal(url, "/games/games.json");
        assert.equal(options.cache, "no-store");
        return Promise.resolve({ ok: true, json: () => { parses++; return Promise.resolve([{ slug: "wasteland" }]); } });
    });
    const [a, b, c] = await Promise.all([
        window.ccgLoadSharedGames(), window.ccgLoadSharedGames(), window.ccgLoadSharedGames()
    ]);
    assert.equal(requests, 1);
    assert.equal(parses, 1);
    assert.equal(a, b);
    assert.equal(b, c);
    assert.equal(a[0].slug, "wasteland");
});

test("failed first request does not permanently poison catalogue load", async () => {
    let attempts = 0;
    const window = setup(() => {
        attempts++;
        return Promise.resolve(attempts === 1
            ? { ok: false, status: 503 }
            : { ok: true, json: () => Promise.resolve([{ slug: "1942" }]) });
    });
    await assert.rejects(window.ccgLoadSharedGames());
    assert.equal((await window.ccgLoadSharedGames())[0].slug, "1942");
    assert.equal(attempts, 2);
});

test("catalogue helper is single-game-only and legacy fallbacks remain", () => {
    assert.equal(setup(() => { throw Error("Should not fetch"); }, "genre-index").ccgLoadSharedGames, undefined);
    const game = read("js/load-single-game.js");
    const smart = read("js/ccg-smart-discovery.js");
    const archive = read("js/ccg-archive-schema.js");
    assert.match(game, /await window\.ccgLoadSharedGames\(\)/);
    assert.match(game, /for \(const url of urls\)/);
    assert.match(smart, /window\.ccgLoadSharedGames\(\)/);
    assert.match(smart, /fetch\(DATA_PATH, \{ cache: "force-cache" \}\)/);
    assert.match(archive, /window\.ccgLoadSharedGames\(\)/);
    assert.match(archive, /fetch\(GAME_DATA_PATH, \{ cache: "force-cache" \}\)/);
});


const engagement = read("js/ccg-engagement-engine.js");
const resolverStart = engagement.indexOf("    async function resolveSingleGame(suppliedGame) {");
const resolverEnd = engagement.indexOf("    async function enhanceSingleGame", resolverStart);
assert.ok(resolverStart > 0 && resolverEnd > resolverStart);
const findStart = engagement.indexOf("    function findGame(games, suppliedGame) {");
const findEnd = engagement.indexOf("    function genreHref", findStart);
const resolverFixture = engagement.slice(findStart, findEnd)
    + engagement.slice(resolverStart, resolverEnd) + "\nresolveSingleGame;";
const fallbackGame = { slug: "20-tons", title: "20 Tons", publisher: ["Search fallback"] };
const sharedGame = { slug: "20-tons", title: "20 Tons", credits: { publisher: ["Canonical"] } };
const pageGame = { slug: "20-tons", title: "20 Tons", credits: { publisher: ["Updated"] } };

function engagementSetup({ shared, pageId = "single-game", fallback = async () => [fallbackGame] } = {}) {
    const state = { currentGame: null };
    let requests = 0;
    const resolve = vm.runInNewContext(resolverFixture, {
        pageId, state, window: shared ? { ccgLoadSharedGames: shared } : {},
        currentGameSlug: () => "20-tons",
        slugify: (value) => String(value || "").toLowerCase(),
        loadGames: () => { requests++; return fallback(); }
    });
    return { resolve, state, requests: () => requests };
}

test("engagement uses the already-loaded canonical catalogue instead of the search index", async () => {
    let catalogueRequests = 0;
    const window = setup(async () => {
        catalogueRequests++;
        return { ok: true, json: async () => [sharedGame] };
    });
    const engine = engagementSetup({ shared: window.ccgLoadSharedGames });
    const [catalogue, game] = await Promise.all([window.ccgLoadSharedGames(), engine.resolve(null)]);
    assert.equal(game, catalogue[0]);
    assert.equal(catalogueRequests, 1);
    assert.equal(engine.requests(), 0);
});

test("engagement preserves search-index fallback on legacy and helperless routes", async () => {
    const legacy = engagementSetup({ pageId: "legacy", shared: () => { throw Error("unexpected helper"); } });
    const helperless = engagementSetup();
    for (const engine of [legacy, helperless]) {
        assert.equal(await engine.resolve(null), fallbackGame);
        assert.equal(engine.requests(), 1);
    }
});

test("engagement preserves fallback if shared catalogue rejects, is malformed, or lacks current game", async () => {
    for (const shared of [
        async () => { throw Error("unavailable"); },
        async () => ({ games: [] }),
        async () => [{ slug: "other-game" }]
    ]) {
        const engine = engagementSetup({ shared });
        assert.equal(await engine.resolve(null), fallbackGame);
        assert.equal(engine.requests(), 1);
    }
});

test("game-loaded metadata bypasses both requests and stays authoritative", async () => {
    const engine = engagementSetup({ shared: () => { throw Error("unexpected helper"); } });
    assert.equal(await engine.resolve(pageGame), pageGame);
    assert.equal(await engine.resolve(null), pageGame);
    assert.equal(engine.requests(), 0);
});

test("canonical event wins while the shared catalogue is pending", async () => {
    let finish;
    const engine = engagementSetup({ shared: () => new Promise((resolve) => { finish = resolve; }) });
    const early = engine.resolve(null);
    assert.equal(await engine.resolve(pageGame), pageGame);
    finish([sharedGame]);
    assert.equal(await early, pageGame);
    assert.equal(engine.requests(), 0);
});

test("canonical event arriving during a failed shared request prevents fallback download", async () => {
    let reject;
    const engine = engagementSetup({ shared: () => new Promise((resolve, fail) => { reject = fail; }) });
    const early = engine.resolve(null);
    assert.equal(await engine.resolve(pageGame), pageGame);
    reject(Error("unavailable"));
    assert.equal(await early, pageGame);
    assert.equal(engine.requests(), 0);
});

test("canonical event wins while search-index fallback is pending", async () => {
    let finish;
    const engine = engagementSetup({ fallback: () => new Promise((resolve) => { finish = resolve; }) });
    const early = engine.resolve(null);
    assert.equal(await engine.resolve(pageGame), pageGame);
    finish([fallbackGame]);
    assert.equal(await early, pageGame);
    assert.equal(engine.requests(), 1);
    assert.match(engagement, /const game = state\.currentGame \|\| resolvedGame;/);
});
