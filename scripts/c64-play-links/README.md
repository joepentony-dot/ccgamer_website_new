# C64 direct-play publishing

`build-play-links.cjs` is the recovered V3 owner, unchanged. `publish-adapter.cjs` is the recovered committed-ownership adapter, unchanged. The authoritative rebuild invokes it after approved game-page anchors are generated, then checks it again at completion. Never hand-edit generated routes or adopt foreign namespace files. A removed historical slug needs explicit reconciliation; a removed approved anchor keeps an existing route as a game-page fallback.

Run `node scripts/c64-play-links/test.cjs` and `node --test scripts/c64-play-links/*.test.cjs`. `browser-test.py` verifies actual browser redirects to fixture destinations on desktop/mobile and with JavaScript disabled; it does not certify real gameplay. Production links still need live verification.

`youtube-snapshot.mjs OUTPUT` reads public metadata using the existing publishing API key. It never writes metadata and never prints the key. `description-plan.cjs` only prepares a reversible description change, holding unresolved editions, missing/repeated anchors, unknown prior links and oversized descriptions. Actual channel updates require preserved fresh originals and live readback, through the connected channel. Existing 16-video backups remain authoritative. The two edition holds are Master of Magic and Wonder Boy; never infer gameplay equivalence from a redirect.
