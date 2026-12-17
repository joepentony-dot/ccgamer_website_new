# Desktop game artwork overlays — isolated development candidate

Scope: C64 video-linked games in games/games.json. Desktop only (fine pointer, hover, at least 960px). Existing Arena overlays, mobile layout, game media, scoring, inputs, cache and emulator core remain unchanged.

Baseline main: bbbe924dcd3c8cec154af73fc9df1df532b02330. Catalogue audit: 564 C64 video entries; 453 have existing links according to the generated pending report; four existing Arena games; 449 additional target games. 440 have exactly one case-insensitive slug-matched existing WebP box asset. Nine need art reconciliation: 20-tons, android-nim, bismark, karateka, knightmare, mule, night-driver, sid-meiers-pirates, smash-tv. Counts are source availability, not finished overlays.

Run the candidate builder outside the repository, with Python 3, Pillow and a licensed installed bold font:
```
python scripts/build-desktop-game-overlays.py --output /path/to/new-candidate-directory --font /path/to/installed-bold-font.ttf --only 1942 720-degrees
node --test tests/desktop-game-artwork-cabinet.test.mjs
python -m unittest discover -s tests -p test_desktop_game_overlay_routes.py
```
Omit --only to audit/render all eligible entries. The builder requires agreement between each canonical game page’s sole marked Play in C64 Emulator link, the generated play-links.json entry, the catalogue video ID and canonical fallback path. Ambiguous query parameters, invalid marked links, duplicate route slugs and mismatched identities fail closed. It never fuzzy matches and reports missing or inconsistent links, missing art and shared IDs. Candidate reports now bind each exact emulator ID to its declared media SHA-256 and format across approved direct, packed and active cartridge catalogues. Conflicting or missing identities are excluded and stale PRG archive readiness fails closed. This is catalogue metadata evidence, not independently verified ROM bytes or artwork approval. It preserves sources, writes new candidate WebP files and a checksum report only outside the repository.

The initial layout is a prototype using existing box art, not a claim of original clear-logo artwork or bespoke artistic approval. Original LaunchBox cover/logo candidates need platform, title, edition, region, source URL and reuse permission checked before importing. Do not hotlink or bulk copy without authorisation. The production manifest is intentionally empty. Only reviewed, approved artwork with verified media identity may enter it. The visual adapter and scoped CSS are not wired into app.js yet: coordinate the shared load/dispose hook, cache revision and CI with Master Control and the active Arena PRs before doing so. No per-frame work, no mobile fetch, no live change.

Next: run pilot renderer on actual art, inspect design and gameplay fit at desktop widths, resolve shared IDs and nine missing art matches, add approved clear logos and original art where rights allow, optimise WebP byte sizes, integrate the adapter into verified game load and teardown paths, test resize/fullscreen/rapid switching and Arena exclusion, then qualify and release in reviewed batches. No paid expenditure.

The cabinet aperture is 4:3, but the actual PAL canvas is 384:272. The candidate CSS centres the native picture inside the opening with black clearance above and below, without stretching it. The normal inline FIT width is overridden only while this optional cabinet is active. Native geometry qualification uses the actual checked-in stage markup, base stylesheet and FIT function at five desktop sizes plus touch and Arena exclusions; actual full emulator integration and visual acceptance are still outstanding.
