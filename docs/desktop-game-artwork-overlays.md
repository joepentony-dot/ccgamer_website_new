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

Visual inspection of the original pilot artifact identified duplicate cover imagery and a crowded low-contrast footer. The revised prototype retains one intact original box, uses a separate exact catalogue thumbnail (labelled GAME PREVIEW, not represented as original box art), displays existing credited publisher/year/music, and constrains all labels to safe panel bounds. Both original source hashes are retained. This is a template refinement only; bespoke official artwork and final visual approval remain outstanding.

## 20 December — source reconciliation

Existing repository WebP covers visually inspected and matched against current C64 catalogue title, publisher and year: `mule` → `m-u-l-e.webp` (M.U.L.E., Electronic Arts, 1983), `night-driver` → `night-driver+.webp` (explicit Commodore 64, Commodore, 1982) and `sid-meiers-pirates` → `sid-meier-s-pirates.webp` (explicit Commodore 64/128K, MicroProse, 1987). These three source aliases are individual exact metadata + SHA-256 pins, not a general filename heuristic. All three have distinct current play-link IDs; the builder still requires matching canonical page, video, active declared media identity, no shared ID, valid source and candidate checksums. Exact/alias collisions, wrong platform/title/year or changed source bytes fail closed. Six of the nine historical source matches remain unresolved: 20-tons, android-nim, bismark, karateka, knightmare, smash-tv. This is source reconciliation only, not a full current catalogue render, rights approval, live release or integration. CI expands the isolated pilot to six titles. The production manifest remains empty.

## Full catalogue candidate expansion — 20 December

Fresh main e484c1e2b9636a61725c3ab2eac8d87480ca5c21 and candidate baseline adad41a3eac4fd3a5d14941c5eccee282b16398e agree: 669 game records, 564 C64 video entries, 453 active generated play routes, 111 pending matches, and 449 additional linked titles beyond the four existing Arena games. The generated route inventory exposes one shared runtime ID: `turrican-trilogy`, used by Turrican and Turrican 2; keep both excluded until the runtime can distinguish their active title. Filename availability alone does not certify 443 artworks.

The same candidate builder now supports `--audit-only` without rendering or a font. It records every non-Arena C64 video title and gives explicit exclusion reasons, exact IDs and source/media hashes for eligible titles. It also counts protected Arena routes and unselected titles when detecting ambiguous shared IDs, so a selected batch cannot bypass that gate. The existing native six-pilot workflow now inventories the full catalogue, saves a separate audit, renders all eligible existing-source candidates outside the checkout, and checks correspondence, dimensions, aperture, unique media IDs, source and output hashes for every result. The full batch is an ephemeral unapproved artifact; production manifest and shared runtime remain unchanged. A renderer failure is a qualification failure, not an approved overlay. The 111 pending links are tracked but receive no art. Native full-batch execution and per-image visual review are still required.

### LaunchBox research for the remaining artwork gaps

These are reference records for edition checking, not downloaded assets or permissions. Do not change catalogue metadata or publish third-party artwork solely on this evidence.

| CCG slug | Candidate source and disposition |
|---|---|
| 20-tons | https://gamesdb.launchbox-app.com/games/images/86410-20-tons — C64 1985; European box front, logo, gameplay capture. Verify whether the cover is the correct tape/compilation edition. |
| android-nim | No verified matching C64 LaunchBox entry for Pete Gerrard's 1985 64 Tape Computing variant found in research. Do not substitute Apple II/PET/other Android Nim releases. Existing CCG thumbnail and https://www.lemon64.com/game/android-nim-argus corroborate title/variant; seek authorised source or original text-only cabinet for a later design review. |
| bismark | https://gamesdb.launchbox-app.com/games/details/88372-bismark — C64 Argus Press Software entry; LaunchBox says 1983 and lists a compilation-associated box, screenshot and logo. CCG records 1984; reconcile actual emulator gameplay/edition before importing. |
| karateka | https://gamesdb.launchbox-app.com/games/images/6840-karateka — C64 Brøderbund North American and European media; LaunchBox lists 1984, CCG 1985. Verify edition (CCG uses a USA thumbnail) without changing metadata here. |
| knightmare | https://gamesdb.launchbox-app.com/games/images/34262-knightmare-activision — C64 Activision 1987, European boxes/logos and gameplay. Explicitly reject the separate 1984 Romik Software version. |
| smash-tv | https://gamesdb.launchbox-app.com/games/images/6269-smash-tv — C64 1991 LaunchBox entry credits The Hit Squad/Acclaim, while CCG lists Codemasters 1992; confirm actual release/publisher and variant before importing. |

LaunchBox documents artwork downloads for local libraries, not blanket public republication rights (https://feedback.launchbox-app.com/en/help/articles/7997304-using-games-database-media-in-launchbox). Obtain applicable permission/attribution and bind exact media/source hashes before importing or publishing; no new third-party downloads, hotlinks or rights assumptions in this change. Keep this PR draft pending complete actual gameplay integration, visual review, cache coordination, current-head independent review, automated checks and hosted acceptance.

## Runtime wiring and owner-authorised source intake — 20 December

The owner explicitly confirmed permission to republish new LaunchBox artwork. This is an owner attestation, not independent visual or edition approval. Two exact title/platform/year/publisher-matched LaunchBox records are now separately staged for candidate generation: 20 Tons (C64/1985/64 Tape Computing) and Knightmare (C64/1987/Activision, not the 1984 Romik title). Explicit HTTPS image URLs and expected formats/dimensions for the European cover and clear-logo assets are hardcoded in the restricted intake register. Downloads are bounded, reject redirects/other hosts, preserve the original source bytes, record SHA-256 and owner permission, and reverify the exact intake before rendering. The candidate header uses the sourced clear logo instead of the plain text title; the source cover is labelled RELEASE ARTWORK pending visual/compilation edition inspection. No hotlinks, catalogue file overwrites or public uploads are made by intake. If either source fails, the existing-source batch still runs; the final qualification gate fails. Bismark, Karateka and Smash TV need release reconciliation and Android Nim still lacks an exact C64 LaunchBox match. Turrican and Turrican 2 remain excluded because the actual compilation program does not distinguish the selected title at the runtime entry boundary.

The actual emulator app now calls the isolated optional desktop adapter only after a successful known-library load (including deferred ROM setup), and clears it on power-off, reset, replacement media, local disk swap, cartridge ejection, vault restore attempt and pagehide. No Arena handler, scoring/input path or mobile CSS was modified. The global reviewed release gate `CCG_DESKTOP_CABINETS_ENABLED` must be explicitly true, otherwise no import or fetch; it is **not enabled** in production or this draft. Fine-pointer desktop checks happen both before lazy import and inside the adapter; protected titles/IDs are excluded independently. The adapter verifies the actual selected media bytes, requires an approved matching media format/hash and candidate image size/SHA-256, decodes the exact hashed WebP bytes at 1600×900 via a revocable object URL, then applies scoped CSS. Teardown aborts pending requests, removes styling and revokes image URLs so late responses cannot affect later games. Missing/mismatched/oversize or unavailable assets fail closed to ordinary gameplay. No per-frame artwork work. Reset, vault restoration, and bfcache return deliberately leave optional art absent until a new verified library load; no restored unverified media is promoted.

The approval manifest remains empty. Before activation we still need real full-emulator browser acceptance (including blob rendering and CSP), 449-title candidate coverage/status, per-image review, the remaining source/edition reconciliation, shared compilation disambiguation, current-head independent review, fresh-main/cache coordination (v342 remains reserved only; no new version increment in this draft pass) and guarded production verification. The source image intake and batch qualification are not evidence of completed artwork until the native job/artifacts have been checked. No paid expenditure.

## 20 December — remaining-source candidates and shared cartridge selection

The remaining linked titles now have explicit candidate paths, subject to actual source staging/full-batch qualification:

- **Karateka**: North American C64 cover and clear logo, matching the existing USA-labelled CCG preview. LaunchBox lists 1984 while the CCG record states 1985; preserve the existing metadata and require edition review.
- **Smash T.V.**: European C64 cover and worldwide clear logo from the exact C64 LaunchBox record. The logo was visually matched to the CCG thumbnail. Contemporary C64 release history identifies Ocean (1991) and the Hit Squad budget release (late 1992); the CCG record credits Codemasters/1992. This is a candidate, not proof of the catalogue's release edition. Reference: https://computerhits.org/smashtv/ and https://www.mobygames.com/game/9633/smash-tv/releases/. No catalogue data change.
- **Android Nim**: no verified LaunchBox entry for the specific Pete Gerrard C64 version; other platform releases are incorrect substitutes. **Bismark**: the LaunchBox C64 entry describes a ship-placement Battleship game, whereas the exact existing CCG video thumbnail visibly shows the naval force-selection strategy variant. The original 30 Games compilation cover is not accepted as this game's original standalone artwork. Both titles instead have explicit, SHA-256-pinned existing CCG preview candidates labelled CCG GAME PREVIEW. They use the exact corresponding local thumbnail once, not a duplicated preview, fabricated box/logo, unrelated platform or representation of original packaging. These are substitutes for visual review, not LaunchBox source matches. Actual 1600×900 fallback renders were inspected and their 832×624 black aperture verified; Android Nim 92,436 bytes and Bismark 94,056 bytes.
- Source intake now retains each successfully verified title independently, recording failed source sets and removing incomplete sets. A partial intake still renders all verified candidates, but the final gate requires all four LaunchBox source sets. Every output remains unapproved.

The original Turrican Trilogy cartridge (SHA-256 b5f78050c95a74ca03c4727ecfffa772a21e35568139fe166cc247aae74c1636) was executed in the actual checked-in C64Machine with the checked-in firmware, not a fixture or separate replacement. The native test boots the menu, sends the genuine number-key input for each of the three choices, checks that menu/loading is not identified, and checks two separate short RAM-window hashes together with the cartridge's disabled-mapping state at two later samples. Slot 1 reached bank 55, slot 2 bank 52, slot 3 bank 18. The first title reached a blank display and PC c3cf; the second and third reached trainer screens. This distinguishes the loaded programs, but does not prove the first title is playable or that selection remains distinguishable through gameplay/reset. No media, core, inputs, routes or game metadata were altered.

The offline builder now permits the exact two pinned catalogue titles sharing that exact CRT to generate separate, explicitly slot-labelled **unapproved candidates**, only when both and no other competing canonical routes identify the compilation. All other shared IDs still fail closed. The adapter independently blocks this compilation even if someone supplies a single apparently approved manifest row; no automatic montage, wrong-title rendering or live identification based on the clicked game page. Full gameplay and safely qualified runtime selection switching remain outstanding. CI now executes native selection qualification, verifies both slot candidates, both preview substitutes and all four external source candidates, and requires exactly 449 rendered linked-title candidates with valid aperture, hashes and maximum 1 MiB size. Actual full-batch generation, title-by-title visual acceptance, exact production manifest promotion, review, fresh-main reconciliation and production safeguards remain mandatory. The production manifest is empty and release flag off. £0 expenditure.

## Complete local batch and native automatic selection — 20 December

A complete exact-head checkout subset was recovered from commit `87a78e69307f3894b1ef35f0f660eaeaff988a4a`: 1,345 actual canonical pages, boxes and thumbnails were downloaded and individually verified against Git blob SHA-1s in that commit's non-truncated tree, together with the catalogue, route and media metadata. All four individually sourced LaunchBox cover/logo sets were downloaded, decoded, inspected, and pinned to their verified original SHA-256 bytes. The 20 Tons box is visibly the 30 Games compilation and is labelled COMPILATION ARTWORK, not standalone packaging; the Smash T.V. box visibly credits Acclaim/Ocean, so the existing catalogue credit discrepancy remains documented, not silently corrected. Compact clear logos now retain their original pixels and use a readable adjacent title, preserving the aperture. Android Nim and Bismark remain explicitly CCG preview substitutes, not verified original LaunchBox artwork.

Actual offline audit: 449 eligible linked titles, 111 pending links, four existing Arena titles excluded. The first full rendering pass produced 430 candidates and exposed 19 long-credit layout failures. The measured two-line credit layout preserves all publisher/musician names at no less than the existing minimum font size and does not alter the single-line rendering path. All 19 were actually rerendered and visually inspected; the four refined logo cabinets were also rerendered. Final local result: **449/449** distinct WebPs, 121,944,904 bytes in aggregate (largest 364,472 bytes), zero failed renders, exact 1600×900 decode, 832×624 untouched black aperture and each source/output hash reverified. Source coverage: 440 exact-slug existing covers, three individually verified aliases, four LaunchBox candidates and two CCG preview substitutes. The complete per-title local source/media/output hashes are recorded in `docs/desktop-artwork-local-candidate-evidence.json`. This is local Pillow 13.0.0/font evidence, not a claim of byte-identical CI output (CI uses its pinned image environment). The generated 116 MiB are intentionally not added to public production paths or the production approval manifest; CI retains its full candidate artifact for review. Every artwork still requires title/edition visual acceptance before promotion.

The earlier Turrican I apparent freeze was the original long blank-display SID sample, not a stalled CPU. Extended real-core testing followed its RAM sample pointer advancing and the normal program naturally reached its trainer (bank 46), title image and level 1. Turrican II also reached its genuine trainer, title and level 1; normal joystick input changed the gameplay image. No media, emulator core, input remapping, speed or game metadata changes were needed.

New isolated desktop compilation observer checks the original cartridge bytes before polling, waits for two exact SHA-256 RAM-window fingerprints plus bank/mapping and screen identity for the genuine compilation menu and each trainer, and never infers selection from URL, route or key presses. The native test exercised actual menu, loading, first title and level, reset to menu, second title and level, third title exclusion, session disposal and exactly one art request per listed title using the actual adapter and an in-memory DOM transport. The app re-arms only the exact known library compilation after its reset, cancels on its existing ownership/teardown paths, and the 250ms observer is desktop/feature-gated only. Both manifest rows must specify exact distinct slot, correct slug, original CRT hash, artwork checksum, size and explicit runtime approval; an ordinary mount still cannot choose the shared ID. The production manifest is intentionally empty and feature flag off. A new real Chromium qualification exercises both actual candidate WebPs with the actual core; local Chromium wrapper lacked its binary, so that browser run is pending CI. Local tests and native selection passed; current-head independent review, live CSP/desktop verification, all-title individual visual approval, fresh-main reconciliation and deployment remain outstanding. Zero additional expenditure.

## Full Chromium decode and catalogue visual triage — 20 December

All 23 preliminary contact sheets of the first 449-image batch were visually triaged. This checks apparent title/art pairing and identifies source-classification problems; it does not establish every regional edition or approve any production image. The earlier "ORIGINAL RELEASE" label on reused catalogue boxes overstated what a slug match proves, so it is now "CATALOGUE ARTWORK". Three existing covers were individually reconciled with the exact C64 LaunchBox records:

- Rags To Riches (1985, record 105961): LaunchBox's North American 463×630 cover is visibly the Valueware **The Entertainer 3** compilation, listing the exact game, not standalone packaging. The verified cover and clear logo replace the existing mock-style candidate only, with explicit COMPILATION ARTWORK label.
- Invade-A-Load (1987, record 106589): LaunchBox classifies the 720×968 cover as Fanart - Box - Front; the original is a loader minigame, not a standalone box. Use that exact fan art and clear logo with FAN ART COVER label. LaunchBox credits SilverTime and the catalogue credits Mastertronic; no catalogue metadata changes are made.
- Serenade (1986, record 166820): LaunchBox classifies the matching 798×1072 cover as Fanart - Box - Front and lists no clear logo. Use the exact fan art, plain catalogue title and FAN ART COVER label; no invented logo.

The three replacements are permitted only for the individually pinned existing exact-slug box SHA-256 and unchanged catalogue title/platform/year/publisher; missing or changed original bytes fail closed. The original repository assets remain untouched. Source intake requires all seven exact C64 records, supports a cover-only record only when explicitly registered (Serenade), and rejects unexpected source roles. The two preview substitutes Android Nim and Bismark remain pending exact LaunchBox artwork or explicit owner acceptance as substitutes. The 437 existing exact-slug covers and three aliases match the catalogue but are not independently verified LaunchBox provenance. The 20 Tons compilation and Smash TV edition/publisher limitations remain. Catalogue metadata, media, scoring and mobile behavior are unchanged.

**Actual revised batch**: all 449 candidates rerendered offline (437 exact-slug catalogue covers, 3 pinned aliases, 7 LaunchBox candidates, 2 CCG preview substitutes); 111 unresolved emulator links remain outside the target. Total 122,114,846 bytes, maximum 364,930 bytes; all 449 SHA-256-unique source and output images, byte counts and exact 1600×900/832×624 opaque black aperture verified. `docs/desktop-artwork-refined-candidate-evidence.json` contains the latest local candidate digest ledger and review sheet hashes; the previous per-title evidence file is retained as historical evidence rather than overwritten. All 23 updated candidate-only sheets and pending decision rows were regenerated against the revised full report. The review script never writes a production manifest or assets, refuses repository output, requires exact distinct hashes, validates path and image bytes, and binds review entries to the source/media/candidate digests. The CI job retains the sheets and full candidate images separately.

A real local Chrome for Testing 143.0.7499.4 executable was recovered, allowing actual Chromium runs instead of awaiting CI. The exact checked-in emulator markup, CSS and fit function passed five desktop resolutions (960, 1280, 1600, 1920, 1100 pixels) and restored ordinary geometry with touch/Arena exclusion. The ordinary runtime fixture passed actual candidate decode, one request, blob CSS and teardown; Turrican I/II passed actual native core selection and correct real image switching, menu/reset/third selection exclusion and viewport teardown. Both now exercise unchanged checked-in `_headers` CSP and scoped emulator isolation headers, observing zero violations. A separate new Chromium test actually fetched, SHA-256-verified, decoded and painted every one of the 449 revised WebPs, individually inspected every aperture pixel, verified exactly one same-origin request per image, and observed no CSP violations. It does not imply 449 playable ROMs were executed; actual media bytes remain verified at mount time by the adapter. The hosted commit preview returned HTTP 405 to both HEAD and GET from this environment; deployed response policy and end-to-end site acceptance remain unverified. No public artwork approval, release flag, Arena code, shared cache bump or production merge. All source/edition exceptions and fresh-main/independent review remain mandatory. £0 expenditure.

## Owner design correction — immersive arcade bezels (20 December)

**Supersedes the visual direction of the earlier 449 catalogue-panel candidates.**
The owner supplied the existing Crossfire cabinet as the visual example:
full-bleed, title-specific artwork integrated into an arcade frame, prominent
game logo, unobstructed live emulator picture; no separate box-cover, preview,
publisher or credit panels. Existing Crossfire/Aztec Challenge/Dropzone/Paradroid
Arena cabinets and score widgets are unchanged. Non-Arena bezels have no scoring
widgets. Desktop-only gates, source permissions, exact active media identity,
1 MiB runtime limit and empty production manifest/disabled release flag remain.

New `scripts/build-desktop-immersive-overlays.py` renders the first three
corrected design candidates using checked, hash-pinned C64 LaunchBox backgrounds
and original clear-logo images (1942, Turrican, Turrican II). Per-title crop
choices preserve recognisable aircraft or characters in the side regions; the
original images are neither stretched into cards nor duplicated as thumbnails.
The custom chassis leaves the exact 832×624 aperture opaque black. Candidate
WebPs retain exact media identity, full original source URL/sha/dimensions,
LaunchBox C64 record and metadata ID. Regional/publisher release differences
remain review items; the three records are C64 fan-art backgrounds, not claims
of original commercial packaging. No paid resources or production changes.

`scripts/audit-desktop-launchbox-immersive.py` audits an operator-supplied
official LaunchBox Metadata.zip against the 449 eligible media-linked titles.
Use the exact prior identity report and the catalogue snapshot. The streaming
parser restricts matches to Commodore 64, retains differing editions and
ambiguous titles, and inventories image types without downloading bulk artwork.
The website page ID is not interchangeable with metadata DatabaseID; the three
pilot assets were verified against both. Actual discovery on the official
archive: 449 titles; 156 exact name/year/publisher leads, 135 publisher-review,
55 year-review, 51 alternate-title review, 14 ambiguous C64 titles and 38 manual
title research. 150 unique-title records have a fanart background and clear
logo; 1 background only; 246 have box/flyer artwork; 52 need manual artwork
research (including no unique record). These are leads, not cleared artwork.
The complete per-title status, archive and candidate hashes are in
`docs/desktop-immersive-source-audit.json`. Do not use catalogue-panel artefacts
or preview fallbacks as substitutes for verified corrected-style bezels.

Local verification: three actual corrected WebPs rendered; exact image geometry,
black opening, pinned source digest and runtime byte budget checked. Chromium
ordinary mount/decode/resize/touch checks passed using 1942's corrected asset.
Both Turrican WebPs passed real native CRT selection, automatic switching,
reset, third-title/menu exclusion, touch/resize teardown and CSP checks.
Native fixture screenshots show the real loaded trainer/start screens in the
correct bezels (not a full gameplay playthrough). Five new Python tests passed.
The workflow retains the corrected pilot separately and clearly marks the old
catalogue layouts as legacy. Final individual composition, visual approval,
all-449 corrected-style rendering and qualification, fresh-main alignment,
independent review and production merge remain outstanding. No production
enablement. £0 additional expenditure.

## Immersive batch expansion — 20 December

396 additional actual immersive bezel WebPs have been rendered (total corrected
candidates **399/449**, including the three prior pilots). The original artwork
source is the owner-authorised official LaunchBox Commodore 64 metadata record:
each selected source file was downloaded from the official image CDN, matched
against its published CRC32, decoded, SHA-256 pinned and verified. The 396 new
cabinets comprise 152 fanart backgrounds and 244 integrated cropped cover,
reconstructed-cover, flyer or fan-cover illustrations, each paired with a
transparent Clear Logo. Source records, region, dimensions, per-title
compositions, unchanged media identity and output digests are retained.
The earlier pilot renderer's exact geometry and Arena exclusions persist.
The revised focal-subject placement prevents centred figures on simple
backgrounds from disappearing completely behind the live gameplay rectangle.
Original illustration crops are candidates, not automatically accepted;
portrait-cover crops may still show a portion of title/publisher marks, and
individual artistic composition/edition review remains mandatory.

The official metadata research manually reconciled 48 previously unresolved
record identities (e.g. original Boulder Dash versus Plus, System 3 Last Ninja
versus the Ion homonym). 39 of these produced fully checksum-verified source
pairs and actual WebPs. Four unresolved records are deliberately held
(Android Nim missing verified source, Bionic Commando PAL/NTSC variant,
Congo Bongo differing conversions and Face-Off media identity). 38 source
intakes failed, largely source CRC differences, and 12 titles still require
record or clear-logo resolution; the exact 50 outstanding slugs and source
errors are retained in the evidence ledger. No title is substituted with
another platform or unrelated art. The 396 new renders occupy 215,481,630
bytes; each is at most 1 MiB. All 396 passed real Chromium SHA-256, decode,
opaque-black 832×624 aperture pixels and checked-in CSP with exactly one
image request. This does not constitute a 396-game playthrough, owner visual
approval or proof of all editions. 142 are exact title/year/publisher metadata
leads; 254 require edition or manual record review.

The immutable original audit and individually curated manual-record list feed
a hash-checked, sharded registry in `docs/desktop-immersive-source-pins/`.
`scripts/build-desktop-immersive-batch.py` reacquires only the pinned source
bytes outside the repository and reproduces per-title crops and palette, with
current 449-target route/media/sharing checks and failure on altered sources.
The separate review-only candidate workflow renders and browser-qualifies the
batch from that registry and retains the resulting assets, without changing
the live production manifest, feature gate, mobile UI, protected Arena
cabinets or scoring. It uses standard public repository CI only; no purchased
resources, external paid service or production activation. Exact local render
hashes, pending source decisions and browser result:
`docs/desktop-immersive-batch-evidence.json`. Independent review, fresh-main
alignment, visual acceptance and qualification of the remaining 50 are still
required before promotion or merge. £0 additional expenditure.

## Exceptional-source recovery and refinement — 20 December

The review-only render scope is now **448/449** (447 LaunchBox cabinets,
one expressly owner-authorised CCG artwork exception), including 49 newly
rendered games and revised composition across all 399 previous designs.
The 444-title batch retains strict source SHA-256, actual CRC, image format,
dimensions, exact repository route/media identity and source crop bounds.
The three earlier pilot cabinets were rerendered. Review-only sources remain
outside production; desktop-only gating and the empty production manifest
are unchanged.

Forty-eight held LaunchBox sources were recovered from exact Commodore 64
image pages. The live recovery ledger retains image ID, page hash, exact
filename, displayed size/type, original archive CRC and observed SHA/CRC
separately. Changed/new bytes required two matching downloads. Every
ordinary recovery retains an archived UUID; Spellbound (MAD) has an
explicit, separate publisher/year/coder and C64-platform reconciliation.
Packaging title crops are specifically pinned, including the correctly
rotated Kung-Fu Master lettering. No substitute game or platform artwork
was accepted. Painterboy's actual title is cropped from its original
front cover instead of using the mislabelled publisher mascot as a logo.

Native cartridge execution confirms the PAL GO!/Software Creations
edition of Bionic Commando and the 1983 Sega cartridge Congo Bongo, not
the different disk release. Android Nim is the single owner-authorised
non-LaunchBox exception: exact existing CCG catalogue artwork hash,
original C64 robot imagery corroborated by native execution and the
Lemon64 catalogue; the CCG title words are rearranged in the marquee.
It is not represented as original release packaging. The separate
builder cannot accept other titles.

Face Off! remains fail-closed. CCG's 1989 Activision hockey entry links
to archive-02972, a 4,092-byte PRG whose actual native loading screen
matches the published COMPUTE! air-hockey program. The catalogue has
only that matching archive title. Its wrong-game artwork must not be
activated; correct media must be identified and reviewed by the emulator
workstream before a cabinet is rendered. No production media was edited.

All 444 refined batch WebPs and the Android exception passed actual
Chromium SHA-256/dimensions/opaque 832x624 aperture/CSP/single-fetch
qualification; the three pilot renders and actual native Turrican
automatic switching passed targeted Chromium tests. Source-bound
composition, runtime regression tests and the production-empty guard
remain intact. Final owner visual inspection, fresh-main reconciliation,
independent review, CI and separately authorised live activation remain
required. No new service, paid artwork or expenditure was authorised.

### FaceOff! artwork-only completion and explicit media hold

The 449th design has now been rendered separately using the exact
Commodore 64 GameStar/MindSpan **FaceOff!** LaunchBox record (public
100120, archived metadata 150120). Its 545x700 front cover explicitly
states Commodore 64/128 and disk-drive requirements; the clear logo
is 603x271. Both exact official UUIDs, image IDs, live-page hash and
downloaded SHA-256/CRC match the archived metadata. LaunchBox lists
1987 while CCG lists 1989 with Activision; the year/publisher
discrepancy is documented rather than edited.

**449 designs exist; only 448 are media-identity-bound review
candidates.** The FaceOff! builder verifies the currently known
incorrect archive-02972 PRG and deliberately creates no normal
candidate-report, no images/slug/overlay.webp path, and no approved
runtime binding. The isolated preview has passed actual Chromium
decode, digest, aperture, same-origin review path, and unchanged
CSP qualification. The four dedicated hold tests and unchanged
immersive regression suite pass. The existing production manifest
remains empty.

The exact authorized C64 ice-hockey disk image still needs to be
provided or identified within owner-approved media, verified by
actual native gameplay and addressed through separate emulator
qualification. No media, catalogue metadata, Arena behavior,
mobile layout or live configuration has changed. The draft PR
has not been approved or deployed.
