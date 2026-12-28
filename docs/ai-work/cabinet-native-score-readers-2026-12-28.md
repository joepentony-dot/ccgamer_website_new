# Cabinet native score readers — separate development checkpoint

28 December 2026. Development only, no release, no review requests, no PR
against main, no changes to the interactive owner's #3481 or R504 #3480.
Parent: #3481 8fbc24c25208044b606f227b5aa35789e946fd09.
Main at preparation: 7c957bc554169001402106f0edbeded323cffb76.
The four Arena cabinets keep their independent ownership and priority;
FaceOff remains excluded. No paid expenditure and no score-service calls.

## Defender — original selected 16K CRT

- Slug `defender`, catalogue entry `owner-crt-defender`, approved CRT,
  16,464 bytes. Exact media SHA-256:
  `17a7fa9458c1192902757ced6a2af13c4052d2eec8c3ef16a44a384fe6ec8c38`.
- Existing approved artwork, 42,998 bytes, local SHA-256 independently
  checked: `11ecea1ba29dacef8005ea836ae6d04720f7272a9b723b635331b03b73b466fe`.
  No raster/artwork, controls, geometry, cache, or launch changes.
- Repository catalogue and manifest read at exact parent, native core
  sources and existing firmware restored locally with Git blob identity
  verification. No media, firmware, RAM dumps or game images added.
- Added a read-only current `GAME SCORE` field for this exact approved
  edition only. Digits are native visible HUD glyphs, guarded by the
  correct VIC bank/registers, radar and score separators, and observed
  gameplay-state signatures. No claimed game-high, personal best, rank,
  leaderboard, storage, score-service or account integration.
- The native reader deliberately withholds uncertain and malformed
  states. The visible score belongs to the game, not an Arena record.
  Two-player, prolonged attract, game-over/restart and physical touch
  behaviour are not qualified.

## Actual evidence

Commands (checkout root; Node v24.24.0):

- `node tests/defender-native-display.mjs play` — PASS. Normal native
  PAL frames, F1/Space via actual keyboard matrix and port 1 joystick
  direction/FIRE only. Frames 300/400/650/800 withheld; frame 900
  score 0, 1250 score 25, 1500 score 175, 1750 score 325, 1800 score
  475, 2000 score 500, 2400 score 525. Cold reset returned null.
  The 175 HUD was also visually inspected in the native framebuffer.
- `node tests/defender-native-display.mjs idle` — PASS, all 2,000
  untouched intro/difficulty frames withheld.
- `node tests/defender-native-display.mjs wrong-port` — PASS, all
  1,500 wrong-port keyboard/joystick menu frames withheld.
- `node --test tests/cabinet-scores.test.mjs` — 4/4 pass. Both
  desktop and portrait panel mocks for every approved row, cross-game
  isolation using each native fixture, wrong SHA/ID/length/format,
  unapproved media, malformed digits, invalid states, and cleanup.
  This is a unit lifecycle test, not another artwork/browser census.
- Existing Uridium native run passed, 0 → 10 → 110, game high 12,000.
- `node --check tests/cabinet-coverage-browser.mjs` — PASS.
  The existing full 448-row coverage retains its regular behaviour
  with the Defender-specific expected label. New checkout-only
  `--defender-native` focus mode verifies selected media, exact
  artwork, native score 175 mounted in the existing cabinet component
  and unchanged geometry across desktop and both portrait profiles.
  Attempted the focus mode locally; exact WebP and modules loaded,
  but Chromium could not launch (system executable target missing,
  Playwright bundled binary absent). No native browser assertion has
  run; no browser or physical handset acceptance claimed. Run this
  focused command on an available existing zero-cost Chromium runner
  before proposing integration. Do not weaken the existing full gate.

## Cumulative status

Of the 448 artwork selections, 2 have locally native-tested candidate
readers (Uridium + Defender), 446 remain explicitly untracked. This
is not a public scoring activation. Commando and Donkey Kong were
briefly probed from their exact approved CRTs but no verified score
transition was obtained, so neither was added. Keep all artwork and
the four-game Arena priority separate. Reconcile upon eventual
actual #3481/R504 release in coordination with Master Control before
requesting review/qualification or release. Verify portrait score
restoration after temporary hidden bands/rotation, switching, and
native restarts. No new cache version allocated.

## 11:52 GMT continuation — Pitfall and Q-Bert

Parent of this checkpoint: `57bae9b02b05b55da310f7e2b36ccbb7cadf1c1c`.
At preflight #3481 is still draft at 8fbc24c25208044b606f227b5aa35789e946fd09.
It remains under interactive Master Control; no changes to that PR, R504,
the primary Arena games, any public gate, cache version or release slot.

Two additional exact approved selections now have development-only local
score readers using the existing desktop/mobile component:

| Selection | Selected CRT | Bytes | Media SHA-256 | Existing artwork SHA-256 |
| --- | --- | ---: | --- | --- |
| Pitfall | owner-crt-pitfall | 8,272 | c1e7b85ae1079acaaa572e7f16a2d5ac33ded6c8761cd4532bf310b8cb378ed5 | 70589a57333c53d08ed66d499381c9bcac54168234b9c893e198462e1c561f23 |
| Q-Bert | owner-crt-q-bert | 16,464 | aeec62ef660e783252a9ef86b232f15d5019f6196c6d5efb506888f74fad5cf7 | 14baf06c4aa7ff8196352f6189ccc75138c2fcc13162fae20e4c5072ee9c85ab |

Exact catalogue ID, manifest, media size/hash, artwork size/hash
(46,744 and 34,462 bytes respectively), original firmware hashes and
native CRT hardware type were checked. These media and artwork are
unchanged; no game/firmware bytes or game RAM/framebuffer exports are
included in this commit. All native play used the repository's existing
PAL machine, physical keyboard matrix and joystick directions/FIRE.

- **Pitfall** — GAME SCORE, packed decimal score separated from countdown;
  title/attract has apparent 2,000 but the reader refuses it. The native
  replay enters real port-1 play and shows score 2,000 at frame 1000,
  then 1,900 at 1200, 1500 and 2200 after the game's own deduction.
  The native display at 1000/1200 was visually inspected. No
  game-high or personal-best interpretation.
- **Q-Bert** — PLAYER 1, conservatively limited to single-player mode.
  The native Digit1 start and joystick port-1 movement produced scores
  0, 50, 75, 125, 175, 225 at the tested frames; the native HUD was
  visually inspected at stable 175 and 225. The reader validates the
  player/mode and video/HUD signatures and equal native decimal field
  copies. The game-over native final 225 persists until the title
  clears; a subsequent two-player game is deliberately untracked.
  No game-high reading or guessing which player owns an active score.

### Local qualification

- `node tests/pitfall-native-display.mjs play`, `idle`, `wrong-port`:
  PASS, 3,000 frames per case (9,000 total), exact native inputs,
  all attract and wrong-port frames withheld, native cold reset clears.
- `node tests/qbert-native-display.mjs play`, `idle`, `two-player`:
  PASS, 4,000 frames per case (12,000 total), including actual entry
  into the two-player native game and all its frames withheld; title,
  level intro, game-over transition, new mode and cold reset checked.
- `node --test tests/cabinet-scores.test.mjs`: 8/8 PASS, including
  cross-title/cross-edition isolation across the approved manifest
  on both panel arrangements, invalid identities/formats/checksums/
  lengths, malformed digits/copies, mode guard and lifecycle cleanup.
  These are component unit mocks, not physical devices or a new full
  artwork census.
- Existing `node tests/uridium-native-display.mjs` and
  `node tests/defender-native-display.mjs play`: PASS.
- `node --check tests/cabinet-coverage-browser.mjs`: PASS. Dedicated
  checkout-only focus commands `--pitfall-native` and `--q-bert-native`
  retain all previous geometry, control, byte identity, CSP and disposal
  assertions. Both were attempted; each verified its exact WebP and
  modules before Chromium exited 127 because the executable target
  was absent. No local browser assertion was executed. Use the
  existing zero-cost Chromium runner when available; do not bypass
  full normal 448-row gate or treat syntax checks as browser acceptance.

Actual native states above are not exhaustive for arbitrary later levels,
scores above the observed values, complete playthroughs, or physical touch.
Pitfall game-over/restart beyond native cold reset still needs checking.
Q-Bert two-player support remains intentionally withheld. Further River
Raid probing reached attract footage only, with no genuine player score
transition: no reader or false status was added.

**Latest cumulative count supersedes the earlier count:** 4 locally
native-tested candidate artwork selections (Uridium, Defender, Pitfall,
Q-Bert); 444 other selections still explicitly untracked. No production
deployment, public ranking, score writes, account requests, new PR or
review request. FaceOff hold preserved. Reconcile on actual #3481/R504
release in coordination with Master Control and retain primary Arena
priority. No additional expenditure.

## 12:52 GMT continuation — Omega Race and current #3481 reconciliation

Previous development tip: `52435c0dc3a6fba178ff84ecf74363bf71fcae66`.
Current checkout base for this work: #3481 draft
`04cabb2e495f6b608b10740d190e1a22f54a4d0d` on actual R504 main
`9a76236ac5073853df96d133fc08e3bcdce3ab67`. The separate development
branch preserves the previous two checkpoints and integrates the latest
cabinet changes, including Master Control's temporary-portrait-hide
restoration fix and its existing qualification assertion. No writes to
#3481, its reviews, main, public access, Arena or backend; no cache
slot allocation and no new branch/PR.

### Omega Race — local GAME SCORE and GAME HIGH

- Slug `omega-race`, selected catalogue ID `owner-crt-omega-race`,
  approved original 8K CRT, 8,272 bytes, native cartridge hardware 0.
  Exact media SHA-256:
  `4affc7f58df912e7294b53a37c20ea46c4730e5a581cd3c38cb3b1241d67602a`.
- Existing artwork independently verified, 43,276 bytes, SHA-256
  `f27cfffdfda4ca2a6e88a2abe4ecc63fd700a3bda51e732059a9a0a5f6ae1f78`.
  All 44 copied native core source blobs matched the exact current
  #3481 head; the selected manifest and original firmware hashes
  matched as well. No copyrighted media, ROM, art, memory dump or
  screenshot is added; only source and tests.
- Native screen glyphs at the two distinct center HUD rows are decoded
  as decimal numbers, after checking the proper video state, surrounding
  labels and borders, current-score packed-decimal mirror and spare-ship
  glyphs. The observed native 0xff game-over state still permits valid
  final scores. The demo can draw the same score/high panel: a 0-current,
  no-spares state is withheld rather than presenting an attract score.
  Accordingly a real last-life or finished game with zero points is
  conservatively unavailable; other reserve counts above the two
  observed spare icons are also withheld pending native verification.
  No claim of rank, personal best or server validation.

Qualification with Node v24.24.0:

- `node tests/omega-race-native-display.mjs play` — PASS, 6,500 actual
  native frames. C64 keyboard matrix and port 1 joystick only. Intro
  withheld; live 0, 350, 1,350, 2,350, 3,850, 4,850; the actual
  game-over high changes to 4,850, score disappears on return to
  attract even while the high remains visible in-game, and a fresh
  F1 start returns score 0 / native high 4,850. Cold reset clears.
  Score and high HUD visually inspected in the native framebuffer
  during exploratory play; no points injected. The first qualification
  exposed the native game-over life sentinel; corrected and reran both
  tests, rather than waiving the failed assertion.
- `node tests/omega-race-native-display.mjs idle` — PASS, 6,500
  unattended native frames, including more than 1,000 real attract
  score-board frames, all withheld; reset clear.
- `node --test tests/cabinet-scores.test.mjs` — 10/10 PASS, both panel
  arrangements, each of the five registered readers isolated from
  every other approved artwork selection, malformed glyphs and mirror,
  missing HUD, bad media identity, invalid lifecycle and cleanup.
- `node --check tests/cabinet-coverage-browser.mjs` and new reader /
  native replay syntax — PASS. Checkout-only
  `--omega-race-native` focus mode prepares the same actual native
  replay, exact media/artwork/firmware checks, score 350/high 0, CSP,
  desktop and both portrait geometry, control bounds, temporary hidden
  bands and disposal. Preserved existing #3481 Uridium portrait
  restoration check and extended it to focused native candidates.
  Chromium remains unavailable locally (system wrapper's executable
  target absent; Playwright bundled binary absent). No browser or
  physical device acceptance, no repeated 448-image census; run
  the focused modes on an available existing zero-cost runner before
  proposing integrated qualification. Existing public full gate intact.

**Cumulative:** 5/448 artwork selections now have candidate native
readers (Uridium, Defender, Pitfall, Q-Bert, Omega Race), 443 remain
explicitly untracked, independent of the four primary Arena cabinets.
Additional native exploration: Radar Rat Race produced a visible 100
and later 0 after new play on the exact approved cartridge; investigate
its title/attract vs actual play guard next. Wizard of Wor showed separate
yellow/blue HUD scores, not yet attributed to player/mode. H.E.R.O.,
Jungle Hunt and Congo Bongo did not yield a verified score transition
under these inputs; none of these five is registered. Continue only
verified isolated development, preserve FaceOff hold, £0, and primary
Arena priority. Independent qualification and Master Control release
remain required. No public deployment, score write or access change.
