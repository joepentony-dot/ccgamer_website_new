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

## 13:45 GMT continuation — reconcile the separate Uridium retention correction

Actual published baseline 7d9fb99d02234a29755da31f1c2baa4d290803ab
(#3481). Existing reader development tip e52bfb91487266a4fa0739dac01ba5c9c9056f99.
The comparison was diverged only by #3481's protected squash ancestry; all
common changed file blobs on the two trees were byte-identical except the
three cumulative native reader/test files and the four new native test
scripts (plus this separate development receipt). No shared documentation,
runtime entry points, CSS, service worker, release workflows or Arena
paths were changed by this continuation.

Integrate the existing fix 61be553188e5b4c47c8e905b749cad4b3ec5207a
into the cumulative reader registry, without replacing the Defender,
Pitfall, Q-Bert or Omega Race registrations/decoders. Only the exact
Uridium registration receives the distinct-PAL-frame sampler guard and
non-decreasing confirmed game-high protection while the HUD remains valid.
The other readers keep their previously qualified behavior; in particular
Pitfall's score can decrease and Omega Race's native game high is not
silently subjected to Uridium's rules. Invalid HUD, new score owner,
reset and disposal retain their existing clear behavior. No score service,
storage, public ranking, user account or pilot change.

Evidence, Node v24.24.0, actual published native emulator sources restored
and checked against 34 exact dependency blobs; exact selected catalogue,
firmware and CRT hashes checked. No media/ROM/artwork bytes, game memory
or screenshots are part of this source-only checkpoint.

- `node --test tests/cabinet-scores.test.mjs`: 12/12 pass, including both
  retention regressions from 61be5531. Negative control against uncorrected
  e52bfb9 registry: 10/12 pass, exactly the two Uridium cases fail;
  reproducible 12,000 -> 2,000 and repeated same-frame false confirmation.
- `node tests/uridium-native-display.mjs`: 1,420 genuine PAL frames,
  score 0 -> 10 -> 110, confirmed native high 12,000 retained across every
  subsequent valid HUD. Both component panel mocks sampled twice each
  frame, plus a sparse held-frame sequence matching the new browser focus
  probe (560, 999/1000, 1084/1085, 1164/1165). A real cold reset clears
  values; all timer/DOM owners cleaned up on disposal. Existing frame
  assertions retained. This is native execution plus component mocks,
  not browser or physical-device qualification.
- Actual play commands for `defender-native-display.mjs`,
  `pitfall-native-display.mjs`, `qbert-native-display.mjs` and
  `omega-race-native-display.mjs` all return exit 0 using exact media
  and previously checked replay assertions; no decoder was changed.
- Existing browser suite retains all artwork/geometry/CSP/control/
  rotation/cleanup assertions and all four prior focus options.
  Added checkout-only `--uridium-native`: replay real port-two inputs,
  hold the same native PAL frame across two sampler ticks, require
  confirmation on the next frame, retain 12,000 through score changes
  and portrait restoration on the three existing profiles.
  Syntax check passes. Exact staged frame sequence reproduced in native
  component test as above. Actual Chromium is still blocked locally:
  /usr/bin/chromium exits 127, /usr/lib/chromium/chromium absent, no
  bundled executable present. No browser result or physical-phone
  acceptance claimed. Require actual focused browser qualification
  with existing zero-cost runner before Master Control integration.
- Radar Rat Race remains NOT TRACKED. The exact approved CRT
  d42eb347789689daab789adc0b5501b4453413744a261ea177c4fad624e8d835
  was probed in 4,000 normal PAL frames with inputs and 4,000 idle
  frames. The apparent 100 field exists even in the unattended title
  alongside the instructions, the 20,000 native high and displayed
  zero current score. The tested gameplay inputs entered the maze but
  did not provide a verified scored transition; cannot use 100 as a
  player's score. No guessed registration or rank added.

Keep five native candidate selections, 443 other cabinet selections
explicitly untracked, independent of the four priority Arena boards.
No repeated 448 live census, releases, PRs or review requests. Keep
FaceOff excluded; original authorised 1541 DOS 2.6 firmware remains
unavailable. The separate keyboard candidate f189ea33fcc39b353998593e7bb329c68eeaa4f7
must be preserved: it also touches the browser harness, so combine
both independent test extensions at Master Control's actual integration
point. This development checkpoint deliberately allocates no v368+
cache slot and does not change keyboard or release files. Master Control
owns publishing failure recovery and the Uridium/keyboard cache/release
sequence. Production still on the verified #3481 baseline during
preparation. £0.

## 14:46 GMT continuation — Wizard of Wor (yellow HUD only)

Parent of this development-only successor:
`b9d19ac7303c116a65995a9bc57e8b85b448a559`. Actual main at preflight
`21e4bb257f51515169c95f0c4f4f583491d23a55` (#3484 generated archive,
following #3483 publishing recovery). Compared with #3481, these
production updates affect publishing workflow, documentation and
sitemaps, not the native cabinet code or catalogue. #3482 remains
separate, active draft at `2c28732138d5be3ef6111cc880ec7106794947af`
when inspected. Do not overwrite its keyboard/viewport/browser changes.
Master Control must reconcile the combined browser test and cache
version from actual main at its integration slot. No PR or release
from this development job.

Concrete new native evidence from previously retained Wizard of Wor
play snapshots showed the right yellow HUD increase while the left
blue HUD remained zero. The exact approved selection is
`owner-crt-wizard-of-wor`, original 16K CRT, 16,464 bytes,
SHA-256 `bde1e911b7a41ffe8149c0289fd6a6bb58222267422724bfd03ceefdaef55b60`.
Existing artwork, 46,326 bytes, independently verified SHA-256
`5ed82816d831555b1a45661663eee5b9489d8f38bbb4504206641b36213c926a`.
Exact current main catalogue/manifest blob identities, native core
machine blob identity, original firmware hashes, cartridge hardware 0 and
media identity checked. No game, firmware, artwork, framebuffer or RAM
bytes are added to this checkpoint.

- New read-only **YELLOW SCORE** field, not PLAYER 1, high, PB, rank,
  or a server score. Check the native maze video mode and game state,
  radar surround, score-box boundaries, and the actual yellow decimal
  mirror against both visible glyph halves. Leading blanks are guarded.
  The exact native artwork/media registration is mandatory. Blue's
  separate score remains untracked: do not infer its control ownership
  or represent the yellow value as the current account's score.
- Native Node v24.24.0 play: 5,000 PAL frames, real keyboard matrix and
  joystick port 1, initial title withheld, 4,149 valid maze frames,
  0 at 852, 100 at 1064, 200 at 2573, 300 at 2899. No points were
  injected. The earlier expected title return at 3500 was disproved by
  the independent native trace (the game still had a live 300 HUD);
  corrected that test to the observed stable 300 at 3500 and 4800,
  reran and passed. Cold reset clears the field.
- Port 2 negative control: 5,000 PAL frames, enters genuine maze at
  852, 3,313 valid frames of unscored yellow 0; title return at 4165
  and all frames from 4800 withheld. Exact final replay passed.
- Idle: 5,000 untouched title/instructions/hi-score display frames,
  none accepted; cold reset clear. Together 15,000 replay frames.
  The tested scored range was 0–300; higher scores, blue field, full
  two-player mode, complete scored game-over/restart, physical touch
  and browser timing are not qualified.
- `node --test tests/cabinet-scores.test.mjs` 14/14 passed, including
  all previous Uridium retention and cross-selection lifecycle tests
  unchanged in meaning; new exact-media isolation, both panel mocks,
  malformed mirror/glyph, title, wrong edition, and disposal checks.
  Syntax checks of new native replay and cabinet browser harness pass.
  Checkout-only `--wizard-of-wor-native` uses the proven first 1,100
  native frames, expected 100, all existing geometry, control bounds,
  CSP, restored portrait and cleanup assertions across three profiles.
  No actual Chromium here: launcher still lacks executable binary.
  Require focused actual browser qualification and normal release gates.
  No new full artwork census, public deployment or score service access.

Cumulative native **candidate** readers: six selected editions (Uridium,
Defender, Pitfall, Q-Bert, Omega Race, Wizard of Wor yellow HUD). All five
earlier readers, the separate Uridium retention fix and its tests remain.
442 other artwork selections still untracked, independent of the four
priority Arena leaderboards. Keep FaceOff excluded, owner-only firmware
authorization outstanding, all existing safeguards and £0 expenditure.

## 15:46 GMT continuation — Gorf native local display

Development parent 48d5cf87f5f13d3641fc6441ffced00d2d5f87a2.
At preflight main remained 21e4bb257f51515169c95f0c4f4f583491d23a55
(#3484). Actual comparison from #3481 showed only seven publishing,
continuation and sitemap paths; no cabinet or native core changes.
Preserve Master Control's separate Uridium retention and keyboard
release, existing candidate readers, four Arena priority and FaceOff
exclusion; no cache, PR, release, production or access changes here.

The exact approved Gorf selection, owner-crt-gorf, original 16K CRT,
16,464 bytes, SHA-256
c6ed057da40040fb7dbace9924880aaa2c7ceeadd0c6bc2e92f2f43fdc1fdf14,
has actual scored native play. Its approved artwork, 62,320 bytes,
SHA-256 2464932b49a131dfb32b5b547f8a7426a171a11467d800b84f47c804716d0a60,
was checked; existing 34 native core dependency Git blobs, media,
firmware hashes and catalogue/manifest identities matched the exact
development parent. Source-only changes, no new media or artwork.

- Read-only GAME SCORE, not PB, game high, rank or server score.
  Require exact CRT identity, gameplay/VIC mode, visible score/HSCORE
  labels, a nonempty contiguous native reserve-ship strip and matching
  six decimal glyphs and three packed-decimal mirror bytes. The native
  attract demo activates the same video/game state and shows the score
  HUD with zero reserves. Last ship with zero reserves and the Hall of
  Fame therefore remain deliberately unavailable; no fabricated final
  or game-high value. Native framebuffer at frame 1000 visually showed
  SCORE 000100, five reserves and HSCORE 000000. At frame 3500 the
  distinct native Hall of Fame showed 700; deliberately not accepted
  by this conservative reader.
- Node v24.24.0, tests/gorf-native-display.mjs play: PASS, 6,000 PAL
  frames of actual keyboard/joystick port 1 input; 2,287 valid frames,
  score 0 at frame 671, 50 at 774, 100 at 949, 150 at 1751, 200 at
  2335, 250 at 2495, 300 at 2527, 350 at 2623, 400 at 2731, 450 at
  2767, 500 at 2781, 550 at 2847, unavailable after 2958. No score
  injection. Real cold reset clears.
- Port2 control: PASS, 6,000 PAL frames; genuine started game,
  1,755 valid frames and only 0, withheld after 2426. Idle: PASS,
  6,000 actual unattended frames including the native attract sequence,
  zero accepted. Both cold resets clear. Total 18,000 native replay
  frames; no full multi-stage or physical handset qualification.
- node --test tests/cabinet-scores.test.mjs: 16/16 PASS, all previous
  Uridium, Defender, Pitfall, Q-Bert, Omega Race and Wizard of Wor
  tests retained, exact selection across both panel mocks, malformed
  glyphs and mirror, attract-like state, stale cleanup and no
  cross-title identity bleed. Syntax checks of source, native test and
  cabinet browser harness passed. New checkout-only --gorf-native
  focus uses the verified sequence through frame 1000 for real score
  100, keeps existing CSP, media/art, layout, control, portrait
  restoration and cleanup checks on all three existing profiles.
  Actual Chromium remains unavailable locally, so no browser or
  physical handset claim and no repeat published 448 census.
- Wizard of Wor blue HUD remains withheld: new direct port-two and
  both-port 8,500 frame exploratory traces never showed a positive
  blue score. The previously verified yellow reader is unchanged.

Seven selected editions have locally native-tested candidate readers.
441 other artwork selections remain explicitly untracked, separate
from the four primary Arena leaderboards. Preserve all prior safeguards;
Master Control alone reconciles the browser harness with the separate
keyboard correction and allocates a future cache slot. No PR, release,
score write, pilot or public access change and £0 expenditure.

## 16:52 GMT continuation — Tapper and the actual keyboard release

New development-only checkpoint base: exact current published main
`4e70a385442313e83e96f041766a4d2e713cf754` (#3482, cache v368).
Cumulative score parent `068d7ebe9524558526df0d91be82598684846c7e`
contains Gorf, Wizard of Wor, Omega Race, Q-Bert, Pitfall, Defender and
the distinct-frame Uridium retention correction. All seven decoders
and native replay source files retained; no cache slot allocated.

The published Pages job is 161847544194. Its nine postpush workflows
have eight successes, but cabinet job 161852936695 (52330355679) failed:
published 448 WebP hashes, desktop 448, 390x844 portrait 448 and three
keyboard screen/RETURN/pan checks passed; 844x390 real touch pan timed
out at the negative-scroll assertion. Master Control already owns
the corrective follow-up `d7f904bceae739f8725b414a9b2ed9eee218dcf9`
and the held release slot. No reruns, PR, release, review requests,
or keyboard CSS/markup modifications here.

Reconciled browser harness using the exact published #3482 test as
one side, #3481 as common base, and the cumulative Gorf checkpoint
as the other. Conflict-free; all six published keyboard sizes,
real CDP swipe, RETURN matrix, restored geometry, CSP, controls and
previous score focus modes preserved. Added only the new Tapper
focus replay/label checks. Browser syntax passed. A further
conflict-free **source-only rehearsal** of the existing Master Control
keyboard correction with this eight-reader harness is durable blob
`f975f0294b6e796cab7f1c065e4d09785c937f8f` (syntax checked, exact
Git blob identity). It preserves the corrective settled-layout/hit-test
and timeout diagnostic as well as the genuine touch pan gate.
Do NOT use it ahead of actual corrective acceptance, replace
Master Control's work, allocate v369 or treat rehearsal as proof.
Reconcile again on actual current main at the authorised integration
slot. Current candidate leaves the v368 release and publishing files
unchanged. The local Chromium wrapper still exits 127 because the
executable target is absent, so no new actual browser claim.

### Tapper — read-only PLAYER 1 field

- Exact approved cabinet row/entry `owner-crt-tapper`, original 16K
  CRT, 16,464 bytes, SHA-256
  `d1bc6c1b9e0b2cd981c84922d375fc0107d4616465c1ee5829dd6ecc8804cf89`.
  Approved artwork 65,506 bytes SHA-256
  `d9f8a8fdf940287526a8157f0afeba696831603d6e94f2dc351ebabe24810504`.
- Exact catalogue Git blob `4d50e86f548c1c574cc7f2fc556ce73458a2e074`,
  manifest `af43db3c41b5ee9b56736c97eee8293fcc61df68`, 34 native source
  dependency blobs and all three original firmware SHA-256 values
  checked against actual main. Existing media/firmware/art are unchanged
  and never included in this source-only checkpoint.
- Native reader is deliberately limited to the observed first-saloon
  Player 1 UP HUD: exact VIC mode, visible player ownership and fixed
  saloon markers; seven unpacked decimal mirror digits validated
  against all four native character quadrants, including leading
  blanks. The separate high-digit glyph block was identified from
  the existing native character set and boundary-tested synthetically;
  only the native played range 0–250 was observed. Withhold extra
  scenes, player 2, demo, OUT and malformed or partial transitions.
  Do not infer a game-high, PB, rank, leaderboard, current account or
  terminal score. The demonstration can genuinely score 2,000;
  never accept it as a player's value.
- Node v24.24.0 `node tests/tapper-native-display.mjs play`: PASS,
  4,000 actual PAL frames, 2,821 accepted native HUD frames, real
  keyboard matrix and port-two joystick sequence only. 0 at 726,
  50 at 858, 100 at 1581, 150 at 2195, 200 at 2780, 250 at 3393;
  field cleared at 3419 (native OUT seen at 3500), new game 0 at
  3617 then 50 at 3980. Temporary transitions also withheld.
  Native visual inspection independently confirmed 50 and the
  OUT/restart HUD; cold reset clears.
- Idle negative control: 4,000 actual frames, zero accepted;
  1,235 frames with a nonzero native decimal mirror in the demo
  video mode (including visually inspected demonstration and
  separate bonus scene). Wrong-port control: 4,000 actual frames,
  3,147 legitimate unscored Player 1 HUD frames, only 0. Both
  cold resets clear. Total 12,000 new qualification frames;
  no score injection. Separate earlier exploratory snapshots were
  not uploaded and are not qualification frames.
- `node --test tests/cabinet-scores.test.mjs`: 19/19 PASS using
  the exact current published manifest (both desktop and portrait
  component mock arrangements across every approved selection),
  all prior reader/Uridium retention cases, exact-media isolation,
  malformed mirror/quadrants, demo/Player 2/OUT and stale owner,
  plus explicitly synthetic high-digit parser boundary. Source and
  browser harness syntax pass. Checkout-only `--tapper-native`
  replays the proven input to frame 1000 and expects 50 with
  original geometry, control, CSP, restored portrait and disposal
  checks; the new keyboard checks remain in the harness. Actual
  Chromium still required on the existing zero-cost runner.
  Real two-player mode, later scenes and physical handset acceptance
  remain unqualified.

Cumulative native candidates: eight exact selected editions
(Uridium, Defender, Pitfall, Q-Bert, Omega Race, Wizard of Wor yellow,
Gorf, Tapper). 440 other artwork selections remain untracked, separate
from the four primary Arena leaderboards. Only Uridium's original
local display is live; its retention correction and other readers
remain development-only until coordinated release. No account, score
write, ranking, new PR, branch/ref change, release or expenditure.
FaceOff remains excluded and authorised reference firmware outstanding.

## 17:51 GMT continuation — Lazarian native local score

Cumulative development parent 12806d9541b00da1adad75b2b7e004fc90f66264
(tree 8ee9774b22da2e1dba48e908ba612de23b233538). All 12 parent
source/test/documentation paths read back and their local Git blob
identities matched. Preserve all eight earlier readers and the
Uridium retention correction, including the published #3482 keyboard
gate verbatim from checkKeyboardReading through end of file.

The actual shared main has advanced to #3485
9695a367592efac3600aee3a9d11aad3e929437a, v369. Pages job 161907785531
verified that exact live SHA at 17:32:24 GMT. Its separate published
cabinet run 52347925385 job 161909589680 failed at 17:39:35:
all 448 published WebP identities, 448 desktop and 448 390x844
portrait geometry passed, but 844x390 reported a DIV hit outside the
stage, with stageOverflow auto, bezelOverflow clip, action auto.
This materially differs from the prior timeout. Do not bypass it or
treat the corrective release as fully qualified. Master Control alone
owns diagnosis, release hold, cache v369+ and corrective ref. At
17:50 the full push was 5/9 successful, three active, one failure.
The independent native score checkpoint deliberately remains descended
from the exact #3482 baseline and does NOT replace #3485 or claim
zero behind main. Reconcile all cumulative code with the actual
accepted keyboard repair at the authorised integration slot. No
new repeat census, PR, ref, review request or release.

Lazarian exact approved selection: owner-crt-lazarian, 16K original
CRT (16,464 bytes), SHA-256
61bae5417576006d35f272e5377c01e8ff0b66deb655f4c15909d01c26400976.
Approved artwork 78,834 bytes, SHA-256
324913d323a7b4aa045d136f6c43c8c98407335ebeb56dfbef31a11b50ccaff7.
Both existing files fetched through the owner-authorised repository
at actual #3485, exact Git blob identities matched. All source core
and firmware files retained from the exact previously verified
checkout; comparison of #3482 to #3485 shows only seven unrelated
keyboard/CSS/cache/docs/test paths, no core/catalogue/artwork changes.
Manifest and catalogue Git identities remain
af43db3c41b5ee9b56736c97eee8293fcc61df68 and
4d50e86f548c1c574cc7f2fc556ce73458a2e074. No game media,
artwork, firmware, RAM or framebuffer added.

- Read-only GAME SCORE for the exact cartridge, not game high,
  PB, rank or a leaderboard. Require live mode, IRQ/VIC signatures,
  actual HUD FUEL and HIGH markers, six decimal characters, and
  matching three packed-decimal pairs. The low pair is verified to
  change with the HUD; the upper pairs were observed as zero only.
  The conservative parser withholds a mismatch, and higher native
  scores and later scenes remain unqualified. Idle demo uses the
  Commodore logo instead of FUEL and a different native mode.
- Node v24.24.0 final source replay tests (each 4,000 PAL frames):
  play PASS, 3,249 accepted native frames, score 0 from frame 750,
  40 from frame 1009 with temporary invalid frame transitions at
  1229 and 3298 withheld. Native framebuffer independently showed
  000040 during real play; keyboard matrix and port-one joystick
  inputs only, no score injection. Idle PASS: all frames withheld,
  1,729 actual demo gameplay frames. Port-two negative control PASS:
  3,251 genuine unscored game HUD frames, no positive score. All
  cold resets clear. Total 12,000 final-source qualification frames;
  exploratory replays and earlier decoder check not double counted.
- Cumulative cabinet-scores unit suite 21/21 PASS across exact selected
  identities and both component panel arrangements; all eight prior
  reader assertions and Uridium retention preserved. Newly added
  malformed leading digits, mode, heading, three mirror pairs, invalid
  edition and stale cleanup checks. Syntax checks of score module,
  native test and checkout-only browser harness PASS. Focus
  --lazarian-native replays the proven 1,250 PAL frames and checks
  score 40 plus existing geometry/restoration/CSP/control/disposal.
  Actual Chromium remains unavailable locally, so this is not browser
  or physical handset acceptance. Complete actual browser qualification
  with the existing zero-cost runner before release. Game-over/restart
  beyond cold reset, higher score ranges and other scenes not qualified.
- Exploratory Spy Hunter and Tooth Invaders exact selected cartridge
  runs not registered: Spy Hunter's idle demo itself showed 1,050
  and GAME OVER, and active driving score not safely distinguished;
  Tooth Invaders showed zero in both idle and input probes. Do not
  infer a reader or rank, or repeat the same probes without new evidence.

Cumulative native candidates: NINE exact selected editions (Uridium,
Defender, Pitfall, Q-Bert, Omega Race, Wizard of Wor yellow, Gorf,
Tapper and Lazarian). 439 other artwork selections remain untracked,
separate from the four priority Arena leaderboards. Only original
Uridium local display is live; retention and other readers remain
development-only. FaceOff excluded, owner-authorised reference DOS
firmware remains unavailable. No public score, permission, pilot,
backend, cache, branch/ref or production changes; £0.

## 18:47 GMT continuation — Le Mans and real Chromium score diagnostics

Development parent dbc7b007e40267d8134faffcf7171b9d148234ae,
tree 81c7fab68a051e32ca56fedc5f3bcc23ba3100d5. All 13 exact source/test/doc
paths were read from GitHub and local Git blob identities matched.
All nine previous readers and Uridium's distinct-native-frame high
retention are preserved. The #3482 keyboard function and its mandatory
invoke remain byte-identical in the cumulative release harness.

Shared production coordination: #3485 (9695a367592efac3600aee3a9d11aad3e929437a)
finished 8/9, the known published keyboard geometry failure remains.
Master Control has since merged #3486, actual main
7c8e790ffad1ef4b7b4b7aea04ac689c778b6871. Pages 52359861649 job
161948715832 verified that exact served release at 18:42:44 GMT.
The first cabinet push run 52359861670 job 161948715147 failed before
browser evaluation because the published CSS was still the prior SHA
after five waits; expected a09d5d78c27259e59147f909adb2dd7c36e4bef5d0bb87c316e0104b20f219a2,
actual afebe8ab0c9fa0219a93c9ea8265f8071716274137e51f9a73e2df2da55d925c.
At 18:46 the same run had a new active job 161952113495 post-deployment,
not started by this job. Keep healthy work under Master Control.
Do not treat the publication delay as a geometry result or claim
the keyboard correction is accepted until the actual full gate passes.
The native-reader branchless checkpoint intentionally remains based on
#3482 and two main revisions behind. Reconcile on actual accepted main
only, preserve all later keyboard/CSS/cache files. No release/cache
allocation, PR, ref, review request, account or ranking change.

### New real Chromium examination of the nine previously native-tested readers

A runnable existing local Chromium became available: Chromium 158.0.8127.0,
Playwright 1.62.1, Node 24.24.0. Reconstructed actual #3482 checkout
fixtures, matching 18 source/art/media Git blob identities plus 34 core,
catalogue/manifest and three firmware identities (39/39). Actual approved
selected media/artwork SHA-256 and byte lengths checked by the harness.
For independent score-component diagnosis only, copied the unchanged
cumulative browser test into an ephemeral same-directory diagnostic
file, with exactly this single transformation of the separate keyboard
call (NOT committed, no workflow change):

    old = '  if(mobile){\n    await page.evaluate(maps=>{window.phoneKeyMaps=maps},{KEY_MAP,CHAR_MAP});'
    new = old.replace('if(mobile)', 'if(mobile&&!focus)')
    assert original.count(old) == 1
    diagnostic = original.replace(old, new)

The original full harness Git blob was 84467f178be71bbeedf44d50ed7bc207959247cf;
the temporary diagnostic blob 065b1825c124938aca8de77690f04a018f9074f6.
Invoked `CHROME_BIN=/tmp/chromium node tests/cabinet-native-browser-diagnostic.mjs --<slug>-native`
separately for each title. All score, native-frame, selected-media,
single artwork request, DOM geometry, controls, temporary portrait
hide/restore, CSP, error and disposal assertions remained intact.
The known separate keyboard gate was intentionally NOT run in this
isolated diagnostic; it remains mandatory in the unchanged standard
harness and current hosted release. Do not count this as a full gate,
physical device test, deployed browser test or app bootstrap test.

| Candidate | Read from actual native play in DOM | 1440x900 desktop | 390x844 touch | 360x703 touch zoom 2.625x |
| --- | --- | --- | --- | --- |
| Uridium | 0 to 10 to 110, 12,000 game high retained | pass | pass | pass |
| Defender | 175 | pass | pass | pass |
| Pitfall | 1,900 | pass | pass | pass |
| Q-Bert | 175 | pass | pass | pass |
| Omega Race | 350, game high 0 | pass | pass | pass |
| Wizard of Wor | yellow 100 only | pass | pass | pass |
| Gorf | 100 | pass | pass | pass |
| Tapper | 50 | pass | pass | pass |
| Lazarian | 40 | pass | pass | pass |

All nine invocations exited 0, 27/27 actual browser/layout combinations.
Uridium precisely confirmed the distinct-frame retention guard at each
held frame and only changed after a further PAL frame. No repeat of
an old completed browser test: earlier browser starts had failed before
launch. No full 448 census repeated.

### Le Mans — new exact native score candidate

Existing approved selection owner-crt-more-le-mans, original 8K CRT,
8,272 bytes SHA-256
8f640f14ea179ce7ad5ebe6081db94605e0b66538b66f5d5cf40d21d983311c1.
Approved artwork 62,336 bytes SHA-256
feb85862a892300a908aeb8f38a97b02e00e631c085a933db9daf4be80e7c62b.
Both exact blobs obtained from actual #3485 and checked locally. Core,
firmware and catalogue were already verified as above. The actual
native game uses Paddle A; ordinary SID paddle X/Y at 128 and paddle
A fire (port-one LEFT line, not joystick FIRE) accelerate after F1.
No score injection or save-state manipulation. The title has the same
score/time/high/speed sidebar, so the reader requires game state,
correct VIC mode, all four fixed labels, nonzero consistent countdown,
right-aligned decimal glyphs and matching packed-decimal score in
native RAM. Real score increments faster than the existing two-tick
score confirmation, so only this exact reader uses immediate display of
a coherent native frame; all other readers keep prior behaviour.
Do not infer the native high, PB or any public rank: the high field is
not registered, and the post-game sidebar is deliberately withheld.
Partial updates or invalid timer state clear the local field. Observed
scored range 0–12,940; no qualification beyond that range.

- Final native replays against the new decoder (Node 24.24.0), all
  exit 0: `node tests/le-mans-native-display.mjs play` 6,000 PAL
  frames, 4,511 valid and 3,095 positively scored; sampled verified
  current scores 0, 130, 340, 1,920, 5,640, 6,640, 8,460, 10,120,
  12,000, peak 12,940. Frame 1500 withheld because the actual frame
  score glyphs and packed mirror disagree during the native update.
  Total 756 partial active race frames withheld. All 383 sampled
  terminal-state frames in the expected interval withheld. Native
  restart yielded 0 with retained **native-only** high 12,940,
  followed by 1,180 and 5,280 in the second race (831 valid restart
  zero frames, 702 valid new positive frames). The high is never
  exposed by this reader. Actual framebuffer visually inspected
  during exploratory race; display glyphs and mirror agree in the
  asserted stable replay frames, not assumed from an earlier image.
- `idle` 4,300 native frames all withheld. `port2` 4,300 frames,
  actual unscored timed race with 3,350 valid zero frames and 127
  partial frames withheld, no positive score. All three cold resets
  clear. 14,600 final-source native frames; prior exploratory and
  pre-strengthening replays excluded from this count.
- Final `node --test tests/cabinet-scores.test.mjs` 23/23 passed.
  Exact media isolation across both component arrangements and all
  448 manifest rows, prior nine readers/Uridium retention, synthetic
  malformed heading/digit/BCD/time/identity/stale owner, and new
  immediate single-sample score changes all tested. Score module,
  original browser harness and native test syntax checked. No
  existing assertion removed except changing expected NOT TRACKED
  to unavailable native field for the new exact registered ID.
- Actual new focused Chromium score diagnostic on the final new
  decoder and browser assertions: `--le-mans-native` exited 0.
  Temporary diagnostic Git blob 8bf71cba67584568852766aed94147d7878ce684,
  generated from new original harness
  9a5a2275d1adf62f8a4da0c09a8ad047e8b26d31 by the same exact
  one-site transformation recorded above. All three real Chromium
  profiles passed; native 130 at frame 950, 340 at frame 1000,
  no title value, correct GAME SCORE, validated selection/one artwork
  request, preserved screen and controls, portrait restoration and
  CSP/disposal. No keyboard acceptance claim; original release
  harness and every release gate untouched. Ten readers now have
  independent local Chromium component evidence (nine on exact
  parent, Le Mans on this successor), totaling 30/30 profile
  invocations. Normal exact-head browser qualification still required
  after actual accepted keyboard repair and Master Control reconciliation.
- New exploratory Jupiter Lander and Kickman cartridge runs reached
  genuine game/start/end states, but sampled player score did not
  establish a positive verified transition. Do not register either,
  or repeat the same probes without concrete new evidence.

TEN exact native-reader candidates now preserved (including original
Uridium, its separate retention correction and nine new readers).
438 remaining artwork selections explicitly untracked. Only original
Uridium local display is live; the other nine and retention improvement
remain developmental. Four primary Arena boards keep priority; no
PB/account/rank or backend changes. FaceOff excluded, owner-authorised
reference firmware still outstanding. All existing requirements,
desktop/portrait/zoom/controls, no score submission, no paid expenditure,
no new PR/ref/branch or production change. Source/test/docs only.

## 28 December 2026, 19:44 GMT — accepted keyboard repair reconciliation and eleventh candidate

Fresh actual #3486 main 7c8e790ffad1ef4b7b4b7aea04ac689c778b6871
was checked before reconciliation: all nine push workflow families
completed successfully, including Pages 52359861649, published cabinet
coverage 52359861670 (postpublication job 161952113495), Dungeon Full
52359862169 and site-wide Lighthouse 52359861675. Actual published
coverage had verified 448 WebPs, every desktop/portrait/zoom layout,
and all six real touch keyboard pan/RETURN cases. No repeat of that
census or change to production.

Reconciled predecessor 80e8d665bac681e7f48226cacf886be194e53129
from actual shared ancestor #3482 (4e70a385442313e83e96f041766a4d2e713cf754)
using a clean three-way merge of the sole overlapping path,
tests/cabinet-coverage-browser.mjs. Original #3482 harness blob
9e16728c2755c22ef41099632c3eb99344602f1f; #3486 harness
77b2ce1e22654345beb0f6cbcf06e61ce6231e5d; old candidate
9a5a2275d1adf62f8a4da0c09a8ad047e8b26d31; reconciled original
816ff5a7e3bd940871a057a693a690264585beee. Every new #3486 header
fixture/suppression/restoration, settled geometry, actual hit-test,
native touch swipe threshold/time and diagnostics assertion retained
without alteration. Actual #3486 CSS blob
945525b426ff2a6097055b8fb586d9324a02d4e9 and emulator HTML
85f028184d2ed9edf33765dea45505ce73a1e2f9 are unchanged. No cache,
CSS, app, entry point, release workflow or other project modification.
All prior ten native replay source paths were read back unchanged.
Unmodified focused checkout harness (NOT the old reduced diagnostic),
Chromium 158.0.8127.0 / Playwright 1.62.1 / Node 24.24.0:
`CHROME_BIN=/tmp/chromium node tests/cabinet-coverage-browser.mjs --le-mans-native`
exited 0, native score 130→340, 3/3 profiles, complete keyboard
pan/RETURN checks at 390x844, 320x568, 568x320, 844x390,
360x703 and 703x360, including real CDP touch, header restoration
and normal CSP/disposal/portrait restoration checks. Stripped-script
checkout component fixture, not full release/app bootstrap, installed
physical phone, or full 448 candidate census.

### Miner 2049'er — exact selected CRT native local score

Owner-approved original selected 16K CRT `owner-crt-miner-2049er`,
16,464 bytes SHA-256
675939894152a172e1767cfba583900b2bc9ee866e97704a00edc3e8a4cbb3af;
approved existing WebP 90,002 bytes SHA-256
be45969dad65763d57fb293c72303caf15243673132c86ac067929969903bb42.
Both actual #3486 Git blobs (cb6f05a8eae123c2a081cc00a5a3c661aab6d184,
bf76a73b2bd317a41c37fb7ba01f886ff30480ed) downloaded from authorised
existing repository and independently checked against manifest and
library. No media changes or new artwork. This CRT's demonstration
genuinely moves and accrues points: distinguish its native mode, not
whether the screen happens to contain digits. Actual native board
screens, VIC registers, active state, time display and six unpacked
decimal mirror digits are required. Verified right-aligned formatted
HUD string including comma and leading spaces; only four observed
active board backgrounds accepted. Conservative withholding on
death/blank/partial transitions and unverified states. No high,
personal best, ranking, account, backend or score-writing logic.
The parser can handle comma formatting, but positive player scores
actually observed were only 0–105; higher player totals or other
board backgrounds remain unqualified. Game demo did show higher
values, including 4,045, and they never become player points.

Final source `node tests/miner-2049er-native-display.mjs play|idle|port2`
three separate invocations, all zero exit. Real keyboard and joystick
input only; no RAM injection or forced score in native qualification.
12,900 PAL frames total:
- Play 4,300: 1,990 accepted, 1,364 positive, peak 105. Actual
  frames 950/1000 zero, 1250=15, 1500 death transition withheld,
  1750=25, 2000 withheld, 2500=65, 3000=105, 3500 fresh zero,
  4000 blank transition withheld. 522 demo mode frames (473
  positively scored demo frames) all withheld; 200 blank transitions
  all withheld.
- Idle 4,300: zero accepted, 3,353 native demo frames, 3,255
  positively scored native demo frames withheld, 88 blank
  transitions withheld.
- Port 2 4,300: genuine native unscored play, 2,922 accepted zero
  frames, zero positives; 522 demo frames (473 positive) and 136
  blank transitions withheld. Every mode clears after cold reset.
- Final `node --test tests/cabinet-scores.test.mjs` 25/25.
  Existing full 448 per-edition isolation, stale owner, malformed
  state, native guard, both layouts and Uridium retention assertions
  preserved; Miner checks exact selected ID/hash/size, mode flags,
  board/timer/glyph/mirror consistency, synthetic comma-parser
  boundary (not a native gameplay result), cleanup and unknown media.
  Existing one-field unsupported expectation changed only for the
  newly verified Miner entry. Syntax passes for decoder and both tests.
- Final actual Chromium original reconciled harness:
  `CHROME_BIN=/tmp/chromium node tests/cabinet-coverage-browser.mjs --miner-2049er-native`
  exited 0; genuine scored demo at frame 250 withheld, verified
  15 at frame 1250 displayed as GAME SCORE, intact approved art,
  native identity, controls and score panel, all three desktop/
  portrait/2.625x zoom profiles, preservation on hide/restore,
  complete six keyboard pans/RETURN, actual header hide/restore,
  CSP and disposal. Original final harness
  990214c964c3b82da9c5cd210ca3d459996aa798, no isolated diagnostic
  transformation. This is focused checkout coverage, not public
  release or physical handset acceptance.
- Exploratory River Raid (actual selected 16K CRT hash
  8e594de9d07938274211f9a1cc9c5c8ef1c0978471a284102a2870e109d821e6)
  play1/play2/idle 4,000 PAL frames each, no verified player score
  transition. Remain NOT TRACKED, no repeat of same probes absent
  new evidence.

New main #3487 R505 advanced during the run, actual
5a2d240191a5d82707c1c544f6ac9bc7f477ad77, 27 paths exclusively
Dungeon and its documentation/central continuation. No cabinet
overlap. Pages 52370676425, Dungeon production smoke 52370676463,
SEO 52370676704 passed, but Full 52370676396 and Site Safety
52370676445 still active as observed 19:43 GMT. Candidate stays
anchored to accepted actual #3486 until newest actual baseline
clears; never publish speculative ancestry. Master Control retains
release/cache ownership.

ELEVEN exact native display candidates (ten including Uridium
preserved plus Miner). 437 artwork selections remain untracked.
Only original Uridium local display is live. No production gates,
PRs, branch refs, Arena ranks/pilot, permissions, firmware, ROM,
game assets or expenditure changed. FaceOff remains excluded
pending owner-authorised reference firmware. Existing browser and
physical-device release constraints retained.

- Uridium distinct-native-frame regression on final integrated original
  harness: `CHROME_BIN=/tmp/chromium node tests/cabinet-coverage-browser.mjs --uridium-native`
  exited 0, all three actual checkout profiles including all six
  keyboard pan/RETURN sizes and header restoration. Native score
  0→10→110, retained 12,000 high, no double confirmation while held
  at one frame, appropriate change only after another PAL frame,
  no lost native panels on temporary hide/restore. This is new
  qualification on the materially changed accepted keyboard baseline,
  not repeat of the earlier isolated score-component diagnostic.
  Together the Le Mans, Miner and Uridium unmodified focused harness
  invocations passed 9/9 profile runs and 18/18 keyboard-size cases.
  The eight other reader component diagnoses remain the preserved
  prior evidence; full candidate 448 release workflow still required.

## 20:50 GMT continuation — accepted R505 baseline and Mutant Camels

R505 #3487 actual main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77
has all five push workflows completed successfully (Pages 52370676425,
Dungeon smoke 52370676463, Full 52370676396, Safety 52370676445,
SEO 52370676704). Its 27 paths are exclusively Dungeon/central
documentation and do not overlap the cabinet reader candidate.
Preserved all fifteen candidate path blobs from df965906c371a757497f0f6a8b0edb286b91758e
in detached two-parent c4dd7f2f23ec582211ebafdb44f2caa8f4076f57
(tree d25fb0794564d19891fe6673d217fe09b780c70b);
exact compare on actual accepted R505: 15 candidate paths, 0 behind.
Unchanged current actual CSS, HTML, library, manifest, app and central
Dungeon documents independently read back. Local staged CSS, HTML,
library, manifest, app, core machine/memory and both cabinet mount
modules match actual R505 Git blob hashes. No repeat of the previously
accepted native reader replays or the published 448 census.

### Attack of the Mutant Camels — exact selected native local score

Owner-approved current selected 8K CRT
`owner-crt-attack-of-the-mutant-camels` (8,272 bytes, SHA-256
bc44a7007c8df7477f4b94ff71bd61493860cee028c2ca9daee56d9e06481ba1,
actual R505 Git blob 9e81f8a0b19f1b9aabe55b854c49034534790381).
Existing approved WebP 37,086 bytes SHA-256
19e03e17d71da1194ec4ec95ceb7ebc9114b3c38af1fd6975c7eb0359654760d,
Git blob 4fa39d6d24e0a4f0441399ed915b715e583dc2f4; both exact authorised
repository files checked against manifest and library. No added media.
The actual visible seven-digit current native HUD appears on the title
and through zone/death screens. Use exact VIC bank/mode, native state,
IRQ, five-to-one remaining lives, exact HUD markers and yellow digit
colors, observed blue grid (650 or more cells) plus actual green ship
glyph in the native gameplay grid. Native frame 7000 proved the ship
may be high in the grid; decoder intentionally does not restrict it to
the bottom. Conservative withholding of missing ship, incomplete grid,
invalid digits/colors, title, zone transfer, terminal zero lives.
No independent numeric mirror was established; this reads the actual
visible score field and retains the existing repeated-sample display
guard. No machine high, personal best, rank, authentication, backend,
score writing, media change or eligibility change. Other variants and
unverified game modes remain untracked.

Two other new exploratory exact selections, 4,000 natural PAL frames
each for port1, port2 and idle (12,000 apiece): Donkey Kong exact selected
16K CRT SHA-256
54b2068d68f5bb71cb6292a1d5d601f405396bc052c68e413374588d4b5a3940,
native 1UP zero during gameplay, 100 at frame 4000 already GAME OVER;
positive active-score transition not yet established. Target new
3500–4000 evidence/inputs if subsequently investigated, not the same
completed probes. Toy Bizarre exact selected 16K CRT SHA-256
e447d93281f2ac097ab575cd3f200d4acb2b5c57da83f23e0542766e6d3b169f
remained at title/attract under these inputs. Both remain NOT TRACKED;
no guessed reader, game alteration, or repeat of identical probes.

Final exact reader and native replay (all three separate processes,
exit 0), `node tests/attack-of-the-mutant-camels-native-display.mjs play|idle|port2`.
26,000 PAL frames total, genuine keyboard and joystick only:
- Play 14,000: 7,831 score-bearing frames, 7,643 positive, peak 10,060.
  Confirmed frames 1250=0, 1500=210, 1750/2000 withheld,
  2500=820, 3000=1,230, 3500=2,750, 4000 withheld, 4500=3,750,
  5000=4,560, 5500/6000 withheld, 6500=6,000, 7000=6,800 with
  actual green ship high in the grid, 7500=8,340, 8000 withheld,
  8500=8,340, 9000 withheld, 9500=8,750. 1,783 zone-mode frames
  withheld, 627 blank-grid and 3,298 absent-ship cases withheld
  (categories may overlap), all 171 zero-life terminal frames
  had retained positive HUD points and were withheld. One fresh
  zero after positive play; no other accepted score decrease.
- Idle 5,000: 4,912 observed native title frames; all 5,000 withheld.
- Alternate port 2 7,000: actual unscored gameplay, 1,320 accepted
  zero frames, zero positive, 1,569 zone-mode and 2,309 terminal
  zero-life frames withheld. All three modes clear on cold reset.
- Final 27/27 unit tests pass; source and both tests pass syntax.
  Prior eleven readers, exact media identity, two layouts, full 448
  isolation, stale owner, disposal and Uridium retention unchanged.
  Additional negative checks cover malformed HUD glyph/colour, mode,
  incomplete grid, absent ship, title, and known upper-grid ship.
  This decoder is qualified only against the observed native states
  and actual player points up to 10,060, not other modes/boards/higher scores.
- Final original reconciled Chromium harness (not a stripped test
  copy): Chromium 158.0.8127.0, Playwright 1.62.1,
  `CHROME_BIN=/tmp/chromium node tests/cabinet-coverage-browser.mjs --attack-of-the-mutant-camels-native`
  exit 0, checkout exact artwork and native media, all 3 profiles
  (1440x900 desktop, 390x844 portrait, 360x703 portrait 2.625x zoom).
  Actual menu withholding, native 0→210→withheld during death/zone
  transfer→820→6,800, score label, artwork/native identity, CSP,
  control/score geometry, temporary hide/restore, cleanup and all six
  real keyboard CDP pans and matrix RETURN checks, including 844x390.
  Browser harness Git blob 8a9fd79e31965ae1f207a26b2c39bea3f48daedb.
  The complete previously accepted header and keyboard checks remain
  unchanged. This is focused checkout qualification, NOT full 448
  candidate qualification, actual public release or physical handset.
  Previous eleven readers' evidence is preserved without repeating
  their completed same-baseline checks.

TWELVE exact native score readers in the detached candidate; 436 other
artwork selections remain untracked. Only original Uridium score
display is live; the four Arena priority boards are a separate
workstream. FaceOff remains excluded, missing owner-authorised
reference 1541 DOS firmware. No PR, ref, merge, service-worker/cache,
permission, ranking, score write, game/media asset or expenditure
changes. Master Control alone owns integration/release.

## 21:55 GMT continuation — Donkey Kong active bitmap score

Fresh actual main remains accepted R505 #3487
5a2d240191a5d82707c1c544f6ac9bc7f477ad77, all five completed push
workflows successful (52370676396 Full, 52370676425 Pages,
52370676463 Smoke, 52370676445 Safety and 52370676704 SEO).
Previous detached d18c5951d6184e0cde0b074c0d174af31a713cf0
(tree c8920d4e20ca81208792f2660ab6198e01fd153b) was read back
16/16 exact local source/test/docs blobs, 0 behind actual main.
All twelve previous native-reader implementations and replay blobs
remain preserved, including Uridium distinct native frame retention.

### Actual selected Donkey Kong 16K CRT

Exact selected media `owner-crt-donkey-kong`, 16,464 bytes,
SHA-256 54b2068d68f5bb71cb6292a1d5d601f405396bc052c68e413374588d4b5a3940,
actual main Git blob 0de2aaa49228b00d1fd78af16bc410e8d0f153c9.
Existing approved WebP, 64,558 bytes, SHA-256
36e07b6114000ec48f64c170480de0c943c7a53a115124d38ffddcf7d5df3171
and Git blob 73c6b5daee49f11e4d21412db7d6990dd3935914.
Both exact local authorised repository files, library and cabinet manifest
were independently read back on the actual accepted main. Native score
is a six-digit bitmap 1UP HUD; the bonus counter differs from player
points. Non-reversible fingerprints of the visible native digit patterns
(verified zero and one in the score; all ten from the visible bonus
countdown) are checked against the three-byte native packed-decimal
score mirror. No original bitmap, cartridge, firmware or game asset is
embedded in the source or tests. Require active native mode, first
observed level, IRQ, HUD colours, exact 1UP fingerprint, and coherent
visible digits. No game high, personal best, rank, score submission or
authentication change. Other stages and scores above actual 100
remain unqualified, although every digit recognizer is checked.

The previous coarse exploration only captured 100 already at GAME OVER.
New 4,300-frame dense exploration and two new 5,500-frame input patterns
targeted the actual active score. A separate new fine-grained 3,800-frame
native diagnostic showed the 1UP field changes in genuine play: rendered
zero through frame 3595, incomplete score update at 3596–3597 withheld,
100 at 3598–3653, then actual GAME OVER at 3654 retaining the score.
The native `$40` active flag remains set until the terminal transition.
The first candidate's overly conservative `$5a=1` filter accepted only
11 individual positive frames and 341 total in its 8,000-frame replay;
the original aggregate assertion independently FAILED (not waived).
A new 1-frame-density diagnostic established `$5a` cycles 1,0,4,3,2
through genuine stable play, so the repaired reader accepts only the
observed 0..4 phase range in conjunction with all independent guards.
The fine-grained replay now has 56 contiguous positive native frames,
not just one sample in each five-frame cycle. The original native
minimums of 40 positive, 1,000 valid and 200 terminal frames remain
mandatory; also require 14 contiguous positive frames, test malformed
read-only snapshot copies, and assert exact boundary frames. No emulator
RAM writes, altered input injection beyond normal keyboard/joystick, or
fake progression. A fresh in-game restart was NOT established in the
exploratory 8,000-frame run; the mandatory cold reset is checked.

Final repaired-source native tests all exited 0 (19,000 PAL frames;
four separate fresh processes):
`node tests/donkey-kong-native-display.mjs play|idle|port2|varied`.
- Play 4,500 frames, 1,705 valid, 56 positive contiguous frames,
  peak 100, first positive frame 3598, 565 retained-positive terminal
  frames all withheld, 849 total withheld frames with retained score
  mirror, 2,561 inactive frames withheld. Exact 0 / partial update /
  100 / native GAME OVER boundaries, malformed read-only snapshot
  controls, cold reset PASS. No in-game fresh restart or higher scored
  play claimed.
- Idle 4,500 frames, all 4,500 withheld; port 2 4,500 frames,
  all 4,500 withheld, no positive scores in either controls.
- New varied port-one input 5,500 frames, 2,892 score-bearing zero
  frames, no positive or invented score. All ten fingerprints
  independently confirmed in actual native bonus countdown. This is
  a digit-recognition calibration, not a claim of those digits having
  been achieved as player scores.
- Final source/test syntax PASS, 28/28 node unit tests passed, including
  both layouts, exact media isolation, previous readers' 448-selection
  isolation and wrong/unapproved media, disposal, stale ownership and
  Uridium retention. Native replay additional malformed read-only
  mirror, HUD, mode and IRQ controls passed.

Final repaired-source full original focused checkout Chromium invocation,
not a reduced score diagnostic:
`CHROME_BIN=/tmp/chromium node tests/cabinet-coverage-browser.mjs --donkey-kong-native`.
Chromium 158.0.8127.0 / Playwright 1.62.1, exit 0, all three profiles
(1440x900 desktop, 390x844 touch portrait, 360x703 portrait forced
2.625x zoom). Native title withheld, 0 → transition withheld → 0 →
transition withheld → 0 → 100, score preserved on temporary portrait
hide/restore, retained GAME OVER score then withheld on every profile.
Exact selected native media/WebP, control and score geometry, CSP and
cleanup passed. Six complete actual CDP keyboard pan/matrix RETURN
cases (390x844, 320x568, 568x320, 844x390, 360x703, 703x360);
original header hide/restore assertions unchanged. Final focused harness
Git blob e29f2f740ae8d9da5f1fdbc0824726017ed4d9de. This is not full
448 candidate release qualification, live publication or physical
phone acceptance.

THIRTEEN exact native display readers in the new detached candidate,
including all twelve prior readers unchanged; 435 remaining artwork
selections still untracked. Only original Uridium is currently live.
Toy Bizarre remains untracked; no repeat of its identical prior probes.
Four Arena boards remain higher priority, with no permission, scoring
or ledger changes. FaceOff still excluded pending owner-authorised
reference 1541 firmware. No branch/ref/PR/production/cache/media
changes or expenditure; Master Control remains sole release owner.

## 22:56 GMT continuation — Pole Position qualifying race

Fresh main remains accepted R505 #3487
5a2d240191a5d82707c1c544f6ac9bc7f477ad77, all five exact push workflows
completed successfully. Previous detached de66893fee48d64f23d6c79affa4b6537123ba97
(tree 9fc10d99d96238c71fdde81f090a589422b1be48) was recovered 17/17 exact
source/test/docs Git blobs; all thirteen reader implementations, twelve
prior added replay files and original Uridium replay/retention preserved.
Ten relevant original main files (catalogue, manifest, main app, both CSS,
emulator index, native machine and CIA and both cabinet mount modules)
were matched by Git blob readback. No actual production path outside
this isolated score-reader accumulation changed.

### Exact Pole Position selected 16K CRT
- Owner-approved library entry `owner-crt-pole-position`, 16,464 bytes,
  SHA-256 575bd0898ca9432eac48a45554cc79c00c6db83114f5e2ab30d1e9d917ed2e9a,
  actual main Git blob 0624170abfa00beb9136ca827bc86d0885af71be.
- Existing approved WebP 56,566 bytes, SHA-256
  a9bde52955a2994e90e031603d5c8529b9ddbfc6df00ee4eb48d1193ae20d85e,
  Git blob e8f799c2084ed00d2010e9bddb0c6de46df3d78f. Exact local user
  repository files only; no new media, game memory, screenshots or ROM
  bytes in this source checkpoint.
- Genuine visible SCORE uses separate right-aligned native glyphs from
  TOP, TIME, LAP and SPEED. The same HUD exists during PREPARE TO QUALIFY;
  require the active qualification state, native raster registers/IRQ,
  five fixed HUD headings and colors, nonzero timer and coherent decimal
  glyphs. Two observed active track phases ($7f = $27 and $ab); the
  second was confirmed visually around frame 4250. No independent score
  mirror identified; no artificial top/PB/rank or score submission.
- Initial exploration: natural port-one/port-two 4,000 frames each,
  followed by fresh detailed 9,000 frame native traces each of actual play,
  unattended title and alternate joystick with keyboard start. Actual
  player score 100 at frame 1750, 220 at 2500, 490 at 4000, 590 at 4250,
  1,000 at 6500, 1,030 at 7000; actual GAME OVER at 7250 retained 1,100
  in both TOP and SCORE with time zero. Neither is displayed after
  expiration. Score and native state verified through actual rendered
  frame observations; no RAM injection, altered media or fake progression.

Final-source native replay `node tests/pole-position-native-display.mjs
play|idle|port2` produced all required assertions and results (17,500 PAL
frames; three fresh native processes):
- Play 8,500 frames, 5,510 valid, 5,380 positive, peak verified active
  score 1,030, first positive 10 at 1576; 130 accepted zero frames.
  981 preparation and 1,436 retained-positive terminal frames all
  withheld. 2,931 valid frames in the second track phase. All ten
  digit values observed in actual player's score; no score regression
  in the active run; cold reset and malformed read-only RAM/color
  snapshot controls passed.
- Idle 4,500 frames, every frame withheld.
- Port-two 4,500 frames, every frame withheld, including 4,071 real
  PREPARE TO QUALIFY frames, not a claimed score of zero.
- Score boundary checks, exact CRT/WebP/firmware and approved manifest
  identity, source syntax and 30/30 unit tests passed. No in-game fresh
  restart, other circuit, qualified full race or higher score qualified.
- Extended ORIGINAL focused browser harness `--pole-position-native`
  (blob adc171a93f17c51abf464b1737c692dedd0980a8) for title/preparation
  suppression, 0 -> 100 -> 350 -> 590 -> 1,000 on the actual native
  machine, portrait hide/restore and terminal suppression. Preserved
  all existing three-profile geometry/controls/CSP, real six-size CDP
  keyboard pan/RETURN, cleanup and 448 manifest gates. Syntax passed;
  actual focused invocation verified the one checkout artwork/module
  group then failed at Chromium launch, because this environment's
  /usr/bin/chromium wrapper has no /usr/lib/chromium/chromium target
  (exit 127; installed Playwright package 1.57.0). No bundled binary
  found, unlike previous 21:59 environment. No browser test was
  bypassed or claimed; run original focused harness in the available
  existing Chromium environment before integration. No live or
  physical-handset acceptance.

### New Congo Bongo material evidence, still NOT TRACKED
The exact approved original 16K CRT `owner-crt-congo-bongo`, SHA-256
69ebaf90fbb5b19d55602fb5470eeb21058f4f8ec4099c138fdfd35a82083b80,
main Git blob e6d879af586388c6c3ada20d697aef88fa138ab7, is distinct
from all registered readers. Earlier coarse input did not enter
main gameplay. On actual menu observation, the second selection asks
J for joystick or K for keyboard, not a difficulty number. New two
6,000-frame observations with one normal Digit1 press frames 850–879,
KeyJ 1300–1329, fire 1750–1789 and 1900–1939 plus from 1700
alternating fire (i%24<12) with direction cycle i%800 <300 up,
<500 right, <650 left, else down. Correct control is port two in this
new trace: visible six-digit field at $0400 uses digits $50..$59,
actual score 0 at 1500, 10 at 1750–2500, 70 at 3000, 130 at 3500,
180 at 4000, 200 at 4250–4500. Native title after last life at 4750
and high 200 at 5000. Port one trace all observed points zero.
This is promising reproducible *exploration*, not an implemented
reader: independent play/terminal guard, full native replay, exact
artwork readback, focused browser and independent release checks
still required. Do not repeat earlier identical coarse probes.
H.E.R.O., Jungle Hunt, Choplifter, Lode Runner had no verified positive
player points in their sampled exploratory runs; no guessed registration.
Toy Bizarre and remaining unsupported selections stay untracked.

FOURTEEN candidate readers in this source accumulation (prior thirteen
preserved, new Pole Position native/unit qualified but browser blocked),
434 other selections untracked. Only original Uridium is live. Four
Arena boards still priority and FaceOff excluded, missing authorised
1541 reference DOS firmware. £0; no PR/ref/production/cache/permissions/
ranking/score/media changes. Master Control alone owns release.

## 23:51 GMT continuation — Congo Bongo native score reader

Fresh main remains accepted R505 #3487
5a2d240191a5d82707c1c544f6ac9bc7f477ad77. All five completed exact
push workflows were independently re-read: 52370676463 smoke,
52370676425 Pages, 52370676704 SEO, 52370676445 Site Safety and
52370676396 full. Recovered parent checkpoint
2f6f7d146d201638dc9033d408ce717b05add1fe, tree
5bf4cae8053a926a357884d2552feed68dd3509f, and all 18 cumulative
paths by exact Git blob. Parent 30/30 unit tests passed; all 14
prior readers and their replay files retained. Recovered exact
native core tree (including 44 source modules), existing catalogue,
manifest, original local owner-approved firmware/media and artwork
by Git blob and SHA-256 readback. No raw game assets, machine RAM
or screenshots added to this source-only candidate.

### Selected original Congo Bongo 16K CRT

- Approved entry `owner-crt-congo-bongo`, 16,464 bytes, SHA-256
  69ebaf90fbb5b19d55602fb5470eeb21058f4f8ec4099c138fdfd35a82083b80,
  actual Git blob e6d879af586388c6c3ada20d697aef88fa138ab7.
- Existing approved cabinet WebP 98,230 bytes, SHA-256
  b96bf6c6fbda392a8fcaaf5b58e1e916aa5c64b631ff83a1fa078ac75cec91df,
  actual Git blob 2dab8b9471b740fcc2eed555dbfedf75edba6a9e.
- New native observations: three fresh 6,500 PAL-frame traces
  (port two, port one, no input). Normal Digit1 at 850–879, J at
  1300–1329, alternate fire and direction from 1700. This input
  variation reached 60 rather than the previous exploratory 200;
  200 is NOT counted as qualified in this implementation.
- Confirmed actual six-digit HUD at $0400..$0405, decimal glyphs
  $50..$59 and a distinct unpacked native mirror $71..$76.
  Two visible spare-life slots agree with the remaining-spares
  field; during death the retained visible points remain but sprite
  mask changes from $fd to $01. Last active life (zero spares) is
  valid, not confused with terminal $ff; terminal state changes to
  $47=2 with retained score even after return to title. Require
  original first-board HUD, exact video/IRQ, active flags, mask,
  score/lives colour and mirror agreement. No high/PB/rank.
  Other boards, fresh in-game restart and scores above 90 are not
  qualified; cold reset is tested. The reader is presentation only,
  and wrong/unapproved media remains untracked.

Actual repaired-source replay tests (24,000 PAL frames across
four independent fresh processes; exact positive-play assertions
then repeated on the same source with strengthened boundary
assertions for another 13,000 frames, not counted in 24,000):
`node tests/congo-bongo-native-display.mjs play|varied|idle|port1`.
- Play: 6,500 frames, 1,443 valid and 997 positive; 0 at 1303,
  10 at 1749, 20 at 2562, 30 at 2613, 40 at 2755, 50 at 2805,
  60 at 2878. 468 positive retained death HUD frames withheld;
  3,303 terminal retained-mirror frames withheld (categories may
  overlap). Verified death suppression at 1850/2350, active
  restoration at 1900/2500, 60 at 2950 and terminal withheld
  at 2975/3200. Malformed read-only mirror/HUD/life/mode/colour
  snapshots rejected, original native RAM unmodified.
- Varied: 6,500 frames, 1,675 valid, 1,229 positive, peak 90
  (first positive 1749, 90 at 3134), all ten digit values observed
  in actual score progression. 465 positive retained death HUD
  frames and 1,894 terminal retained-mirror frames withheld.
- Idle: 4,500 frames, every frame withheld.
- Port-one control: 6,500 frames, 4,402 legitimate score-bearing
  zero frames following normal keyboard start, zero positive scores.
  No invented score. All four cold-reset assertions passed.
- 32/32 final unit tests, including all 448 approved entries in
  both layouts, exact selection isolation, wrong-media/approval
  controls, active/death/terminal/mirror and stale-owner behavior.
  Syntax passes (reader, native replay, original browser harness).
- Added checkout-only `--congo-bongo-native` to the ORIGINAL
  focused browser harness (Git blob 226f868b5d8d70233f026d66d676ffde6a59a6dd):
  title → 0 → 10 → withheld → 10 → withheld → 10 → 30 → 50 → 60,
  portrait restoration and retained terminal suppression. All prior
  focus branches, three geometry profiles, keyboard six-size
  CDP pan/RETURN and header assertions, CSP, exact media checks and
  cleanup remain intact. The environment still lacks the actual
  /usr/lib/chromium/chromium binary; do not repeat the known wrapper
  failure with no material change. Neither Pole Position nor Congo
  Bongo has actually run its original Chromium focus yet.
  Mandatory actual browser and independent release qualification
  are outstanding; no full 448 candidate, live or physical
  handset claim.

### New Zenji exploration (not tracked)

Exact approved owner-crt-zenji, 16,464 bytes, SHA-256
29e211658311377fddf8dd4a7084c0b960cfa740512281e22c57108c1a1d11ac,
Git blob b8ae00f80d961ca242f1606c6e1a55971a197665. Two distinct
4,500-frame normal PAL traces (one port each), with F1 at 350–364,
Digit1 530–544, Space 650–664, Enter 810–824, fire 750–789 and
920–959, then from 1000 alternate fire i%24<12 and direction
i%600<150 right, <300 left, <450 up, otherwise down. The visible
GAME 1/FACES HUD uses paired custom glyphs at $4400, current zero
pair $4d/$4e at $4418; FACES 4 became 3 and later 2 in observations,
and timer elapsed, but **no positive score** was identified.
Do not confuse countdown or lives with points; keep Zenji NOT
TRACKED until a genuinely scored progression is observed from
new input, do not repeat these exact probes. No screen image or
game material added to the repository.

Cumulative FIFTEEN candidate native readers (433 remaining selections
untracked); only original Uridium currently live. All 14 prior native
reader implementations and 14 replay files remain intact. £0,
no PR, ref, production/cache, score, rank, permissions or media changes.
Master Control remains sole integration/release owner; four Arena
boards retain priority. FaceOff remains excluded pending
owner-authorised reference 1541 DOS firmware.

## Sixteenth reader — BC's Quest for Tires (29 December 2026 00:07 GMT)

Exact source continuation from detached Congo Bongo checkpoint
295a9e657b703a290b1ea7c15ccd284ff081d74b, tree
aa461360953d7a4be4a9e98c41a37f8340c679b7; still zero behind
accepted #3487 R505 main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77
(5/5 actual push workflows). Prior 15 reader implementations retained.

- Approved selected 16,464-byte owner-crt-bcs-quest-for-tires, SHA-256
  c3e16e34157e2f3cf5e8eedf86e98a118aae272385ca84fc986c1c666c8ea40e,
  exact Git blob 260a7b61b5c0f38c97fc03201dca8cae1e868ed8.
  Existing approved overlay SHA-256
  c429f998a19db0ab4edcbd48a9af029fb8faadf57b590c243cea2f953877f31e,
  Git blob 605f2f28a68d5dd38a3c83f7073106c788ae87b4.
- Actual visible white WHEELS / SPEED / SCORE / HIGH-SCORE and
  PLAYER1 / PLAYER2 HUD at screen $0400, rows 21–23.
  Five native player digits $0786..$078a (screen offsets 902..906).
  Require exact VIC/IRQ, observed sprite masks, HUD labels and
  white glyphs, remaining wheels 00..04, active decimal speed,
  inactive player two zero and blank player-two speed. GAME / OVER
  replaces the speed when terminal; native score clears while
  HIGH-SCORE can retain a positive prior score. Do not display
  HIGH-SCORE, personal best or rank. No independent native score
  mirror established. This is the observed single-player board;
  two-player, higher scores, alternate visual stages and isolated
  death-animation semantics were not independently qualified.
- Exploratory first inputs (4,500 frames per port): F1 350–364,
  Digit1 530–544, Space 650–664, Enter 810–824, fire 750–789 and
  920–959, from 1000 alternate fire i%24<12 and direction
  i%600<150 right, <300 left, <450 up, otherwise down. Port two
  game started but no positive scores; alternate port stayed
  GAME OVER. Three new 6,500-frame port-two variants kept the
  startup and changed only input from 1000: up i%70<35 plus right
  (zero), up i%100<50 plus fire i%50<25 (0→10→20→30, restart
  0→10→20→30→40→50→60→0), right plus up i%85<12 (10).
  All normal joystick/keyboard, no RAM writes in gameplay.
- Final original exact source replay
  `node tests/bcs-quest-for-tires-native-display.mjs play|steady|idle|port1`
  passed **20,000 native PAL frames**:
  play 6,500/5,544 valid/3,541 positive, peak 60; first positive
  frame 2559, 20 at 2657, 30 at 3156, fresh 0 at 3524,
  10 at 3722, 20 at 3820, 30 at 4465, 40 at 5025, 50 at 5560,
  60 at 6156, fresh 0 at 6475. 335 GAME OVER frames withheld,
  74 with retained positive native high. Steady 4,500/2,393 valid/
  2,124 positive, peak 10 (first 1043); 1,563 GAME OVER frames
  withheld incl 1,302 retained positive high. Idle and alternate
  port 4,500 each every frame withheld (4,010 and 4,009 actual
  GAME OVER respectively). All four cold resets withheld.
  Malformed HUD/color/speed/wheel/alternate-player/IRQ copies
  rejected on actual positive frame 2700, native original intact.
  34/34 units including all 448 exact catalogue selections in both
  layouts, exact media/approval restrictions, restart, stale
  owner and retained high exclusion. Reader/replay/browser syntax passed.
- Original focused browser harness now has
  `--bcs-quest-for-tires-native` (blob 5a064f08699cf078587a24ba6cc8cb6e9eecd054);
  exact final replay samples confirmed all ten planned native
  score boundaries independently: 700 withheld, 1000 zero,
  2600 10, 2700 20, 3200 30, 3500 withheld, 3600 zero with
  retained high, 3900 20, 6200 60, 6500 zero. The actual focused
  browser case uses the first eight and restores portrait at 30
  before checking terminal/restart. All prior focus, actual
  six-size CDP keyboard and header assertions, full 448 image
  geometry/CSP and cleanup remain unchanged. Chromium wrapper target
  still missing; Pole Position, Congo Bongo and BC require actual
  original focused Chromium execution before integration. No full
  candidate 448, live or physical-device qualification claimed.

### Gateway to Apshai exploration (still not tracked)

Exact selected authorised 16,464-byte owner-crt-gateway-to-apshai,
SHA-256 84c4e2545a0f934e877fe3b067af17adcdcba3a05828bcf3a9de5ad83b9b7065,
Git blob 3846aba84c46333de6027ea6bc30d1aae6b20177.
Existing overlay SHA-256 b4812693a8d788658be5fb8daaac488bd98f73d10260b817d01844970b7f3501,
Git blob 6a7ada003f57ace00ee128612081c599fa61b26a.
Two 4,500-frame exploratory normal-input runs using the same
initial input sequence above: port one remained HIT TRIGGER TO
GO ON, port two opened equipment and entered a genuine level-01
room, time decreased to 89 in visible HUD (frame 4000), score
000000. New distinct 6,500-frame port-two variant uses the
same startup, from 1000 direction i%1000<250 right, <500 up,
<750 left, else down, fire i%40<20 and F3 i%250<20.
Entered room and moved player; frame 6500 visible level 01,
time 78, score 000000. No genuine positive points verified;
neither time nor level is a score. Keep untracked; avoid
repeating these exact exploratory probes. No raw media,
firmware, original game art or screenshots added.

Cumulative SIXTEEN candidate readers, 432 remaining NOT TRACKED;
only original Uridium live. No PR, ref, cache, production,
permission, score, rank or media changes, £0. Master Control
remains sole release owner; four Arena boards priority. FaceOff
remains excluded pending authorised reference 1541 DOS firmware.

## Seventeenth reader — Arkanoid (29 December 2026 00:46 GMT)

Detached continuation from e10ae9c7f41b54fe9e29dd49fa94d769a7f96bf6,
tree 2f0e047d67a0f186db97b81f81507a091762412d, on accepted actual R505
main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77, zero behind.
Preserve all sixteen previous readers and their replays.

- Exact existing authorised selected owner-crt-more-arkanoid,
  90,352-byte hardware-type-19 banked CRT, SHA-256
  9a4a94db737546c13473dbe7d772aa8fb85b878b534e9397e4fa60db336a5040,
  Git blob 8cc4b52972fffb1cbb6586661d17e3164e735716.
  Approved overlay 19,316 bytes, SHA-256
  94c9dc1900ead4bb0dd9baa18cd14e764abe1bdec4e4aca2d49f8b4f5fb77306,
  Git blob 61e0d4e8c4e5a26dfaa79eec02aa0ade9afe526d.
- Genuine native round-one single-player SCORE, seven visible decimal
  glyphs at $c187..$c18d, native white color RAM, exact bank/video,
  active byte $09=ff, observed $10=d8/d9/da, two distinct SCORE,
  LIVES and ROUND panels, player-two zero and blank lives. Zero
  spare lives may still be valid. Terminal state $09 changes away
  from ff while positive HUD still retained. No independent score
  mirror, high/PB, rank or score submission. Alternate rounds,
  multiplayer, higher values, restart and physical handset not
  qualified (cold reset checked). Conservative withholding during
  intermediate native states. No assumption that either joystick is a
  negative control: both input traces genuinely score on this HUD.
- Exploratory port-one, port-two and idle 5,000 frames each: normal
  F1 350–364, Digit1 530–544, Space 650–664, Enter 810–824,
  fire 750–789 and 920–959, then from 1000 fire i%24<18 and
  direction i%600<150 right, <300 left, <450 up, else down.
  No native RAM gameplay writes. Port one reaches 1,000, returns
  to input menu; port two reaches 2,880 by 5000; unattended
  remains title. Real rendered framebuffer inspected, no material
  from it committed.

Final exact native replay `node tests/arkanoid-native-display.mjs port1|port2|idle`
passed **16,000 PAL frames**:
- Port one 5,000/1,970 valid/1,761 positive, peak 1,000; first zero
  1328, first positive 1537 (110), 310 at 1910, 580 at 2391,
  780 at 2772, 1,000 at 3164. 161 inactive HUD frames withheld
  incl 155 positive retained. All ten actual decimal digits observed.
- Port two 6,500/3,183 valid/2,847 positive, peak 2,880 at 4898;
  first positive 1664 (110), 1,220 at 1898, 1,330 at 1995,
  2,160 at 3950, 2,790 at 4786. 676 inactive HUD frames withheld
  incl 670 positive retained; all ten native digits observed.
- Idle 4,500 all withheld. No pretend score; cold reset in all three
  processes withheld. Actual 1600 positive frame malformed read-only
  state/HUD/color/round/other-player copies rejected, original intact.
- Final 36/36 units including both layouts for 448 selectors, exact
  media identity, format/approval, active/terminal/other-round/other-player
  guard and stale lifecycle. Reader, native replay and browser syntax
  passed. Original focused harness `--arkanoid-native` exact Git blob
  3cb8b69e1c747cb09e2caf24c1ee2a904de5fa3a prepared;
  9/9 expected native point/withheld boundaries matched final port-one
  replay independently (1000 withheld, 1400 zero, 1600 110, 2000 310,
  2400 580, 2800 780, 3200 1,000, 3400 retained points withheld,
  3600 menu withheld). Portrait restore at 1,000. All prior focus
  and six-size actual keyboard CDP assertions, geometry, CSS/CSP and
  cleanup preserved. Chromium executable still absent; actual original
  focused Arkanoid, BC, Congo Bongo and Pole Position browser runs remain
  mandatory, not claimed. No new full 448 or physical/live qualification.

### Concrete exploratory evidence for next two selections (not tracked)

All traces use the above exact normal keyboard and joystick pattern,
5,000 PAL frames each, hardware type 19, actual firmware hashes checked.
No commits of media, images or firmware.

- Commando exact selected 90,352-byte owner-crt-more-commando,
  SHA-256 7a63ec284863e5201f1843c88d85f27311c4623cdb21af2f87148b77be90d7df,
  Git blob da9854f421771178efb6292679ba8c4b8d927138. Port-two native
  visual SCORE 0 at 800/1600, 600 at 2600, 1,200 at 4000/5000
  (MEN 03 then 01); idle and port-one title by 5000, no positive
  player HUD. Current sampled VIC screen $e000 is gameplay map,
  not score HUD; raster-split HUD independent address/state evidence
  is needed, along with actual retained terminal after frame 5000.
  Next probe should extend/change inputs and sample both screen
  regions, not merely repeat these identical three 5,000-frame runs.
- Crazy Comets exact selected 65,728-byte owner-crt-more-crazy-comets,
  SHA-256 3191baa254b69515889a768d02476d7811adcfb7e16bcc6df87f6840ebd79f8c,
  Git blob 828ffed6185aa6c6b59990dd9a35e2e4ff4c375a. One
  5,000-frame port-two trace. Actual left score in $6800 screen
  offsets 43..47: 33 at 1000, 63 at 1200, 66 at 1800,
  266 at 2600, 466 at 2800; right also reached 200 later,
  retained on GALACTIC HALL OF FAME at 4000. Native active IRQ
  $9036, title $61f5, hall-of-fame $87e3, but active IRQ alone is
  insufficient (retained terminal while IRQ $9036). Native middle
  high 466 at fresh left-score zero (4200); left 100 and right 9
  at 5000. Actual port-one/idle and independent left/right ownership,
  active/death/terminal guards mandatory. No guessed rank/score
  registration.

Cumulative SEVENTEEN native-tested candidate readers, 431 other selections
still untracked, only original Uridium live. £0, no PR/ref/production/
permissions/cache/score/media changes. Master Control sole integration
and release owner. Four Arena boards retain priority; FaceOff excluded
without authorised reference 1541 DOS firmware.

## 29 December 2026 — Reconcile interactive Arkanoid and Commando candidate

The 00:40 development run initially recovered 20/20 exact paths of
e10ae9c7f41b54fe9e29dd49fa94d769a7f96bf6. The interactive session
independently advanced to 344c45cef1841b18d2c07d80a25c69b9bd1aade0
(tree bedb7ec8cea16a2ff6d29ffd198a77980c9c2138). Recovered **all
21/21 exact** source/test/docs paths of that checkpoint before combining,
including its independently native-qualified Arkanoid and exact replay
blob 786152aaeba1fc655b72068e0b75ddf4c595dacc. Use that interactive
checkpoint as parent; preserve earlier evidence and all sixteen previous
reader implementations and seventeen prior replay files. Do not replace
the interactive work with a sibling. Actual main rechecked as
5a2d240191a5d82707c1c544f6ac9bc7f477ad77, accepted R505 5/5
push workflows, no competing production changes.

### Commando (exact selected Magic Desk conversion)

Selected owner-crt-more-commando (90352 bytes, hardware type 19), media
SHA-256 7a63ec284863e5201f1843c88d85f27311c4623cdb21af2f87148b77be90d7df,
Git blob da9854f421771178efb6292679ba8c4b8d927138. Existing approved
WebP SHA-256 69da4fcea29de1281126e5efb6e40d945578892f750ba4ca38504e32736dccef,
Git blob 9c2693ba45b6ed7b6ba5346db07a0d161fc7fa0f.
No source media or artwork change. Exact library and manifest blobs
4d50e86f548c1c574cc7f2fc556ce73458a2e074 /
af43db3c41b5ee9b56736c97eee8293fcc61df68 verified.

- Distinct extended 12,000-frame port-two probe, idle and port-one
  6,000 each, plus 6,500 varied port-two frames. Real framebuffer
  corroborates visible single raster HUD: SCORE, grenades, MEN, HI.
  Confirmed white native character row $e348..$e36f in VIC bank $c000.
  Six score glyphs $e34e..$e353 use $21..$2a and are coherent with
  $04f7..$04f9 packed decimal, middle pair changing (00, 03, 06, 09,
  12, 15, 25, 28, 31, 34, 37, 40); outer pairs zero throughout.
  Since outer pair order unproven, require both zero, no extrapolation
  above 9,900. Grenade and men digits agree with raw values $04ff/$0500;
  positive men 1..5, grenades 0..8. Require exact observed raster
  mode, IRQ, white row and fixed labels; transitional partial HUD,
  zero men, attract screen, malformed mirrors and other media withheld.
  HI 009000 is not the player's points, no display of high, PB or rank.
- Final replay `node tests/commando-native-display.mjs play|varied|idle|port1|terminal`
  observed **42,500 PAL frames** (no RAM writes, actual native input).
  Standard inputs same as prior 5,000-frame probe; extended to 12,000
  with real score transitions 0 at 753, 300 at 1639, 600 at 2477,
  900 at 3145, 1,200 at 3800, 1,500 at 5140, 2,500 at 5500,
  2,800 at 7394, 3,100 at 7979, 3,400 at 10657, 3,700 at 10925,
  4,000 at 11579. 11,233 valid / 10,348 positive, 17 invalid HUD
  frames withheld. Actual positive frame 4000 1,200; all 11 malformed
  state / mirror / label / glyph copies and color copy withheld.
  Varied 6,500 frames, from frame 1000 hold up with fire i%80<20:
  5,732 valid zero, 18 invalid HUD frames withheld. Idle and alternate
  port 6,000 each all withheld, 2 invalid HUD frames each.
  Terminal 12,000 frames follows standard input through 5499, then
  up only 5500–9999, then up + fire i%80<20: 7,966 valid, 7,081 positive,
  peak 1,500, 22 invalid HUD including four actual zero-men frames
  with retained positive points all withheld. At 10000 and 12000 no
  score displayed; no fresh restart was observed. Cold reset blocked
  in all five modes. This is a conservative local score reader, not
  validated ranking or full gameplay certification. A terminal count
  and both late null samples are now explicitly required by regression.
  After adding those mandatory gates, the exact final terminal replay
  was executed again (12,000 frames); exit zero and byte-identical
  summary receipt. These additional frames are not double-counted in
  the 42,500 distinct-frame qualification total. Final replay blob
  6ac28abefb71ec6106ace546ff5c01bd04a41bb5.
- 38/38 cumulative units after combining both candidates, including
  the complete 448-selector isolation checks for both viewport types,
  approval/format/edition, malformed state, stale owner and cleanup.
  Syntax passes. Commando focus 500 withheld, 800 zero, 1800 300,
  2600 600, 4000 1,200; all five native replay samples exact.

### Recover original browser qualification

The system /usr/bin/chromium wrapper had no target. A local older
Chromium 140 / Playwright 1.55.0 actual original focused run failed
all three old candidates at desktop mount: with exact COOP/COEP
headers, both hover and fine pointer false even though viewport 1440.
Separate diagnostic only confirmed this with headers present and
without, not an acceptance test. Restored all exact files and headers,
no bypass or weakened media condition. Installed local scratch-only
@sparticuz/chromium 158.0.1 (actual Chromium 158.0.8127.0), Playwright
1.62.1; extracted to isolated executable, no paid runner. Verified
exact CPU media/firmware and browser module source, HTML, CSS,
manifest and CSP pins, no changed shared stage or production.

- The exact ORIGINAL e10ae9 browser harness blob
  5a064f08699cf078587a24ba6cc8cb6e9eecd054 passed the previously
  blocked Pole Position, Congo Bongo and BC's Quest for Tires focuses:
  9/9 browser profiles, 18/18 full original CDP keyboard pan and
  matrix RETURN cases. Existing terminal and rotation assertions passed.
- The additive Commando focus passed before sibling reconciliation,
  using the identical subsequently combined Commando reader/frames/
  fixtures and prior original harness assertions: three profiles,
  six real keyboard pan/RETURN cases, native title-to-1,200 and
  portrait preservation. Commando terminal suppression verified
  natively, not separately asserted in this browser focus.
- Combined harness blob 8b5f08d40d6589f23457e8947a9135f9b19fa4af
  (only additive Commando changes vs interactive Arkanoid harness)
  passed the complete original Arkanoid focus, three profiles and
  six real keyboard pan/RETURN cases, actual title, score progression,
  terminal/menu suppression and restoration.
- Total five genuine focused exit-zero runs, **15/15** browser profiles
  (1440x900 desktop, 390x844 portrait and 360x703 2.625x zoom on),
  **30/30** actual CDP keyboard viewport cases: 390x844, 320x568,
  568x320, 844x390, 360x703, 703x360 each. Each kept header hide/
  restore, geometry, input matrix RETURN, artwork hash and CSP,
  no additional media requests, lifecycle cleanup. No complete
  448-selection candidate browser run, hosted independent reviews,
  production deploy, physical handset or authentication claim.

Cumulative EIGHTEEN local native-tested candidate readers, 430 other
selections untracked, only original Uridium live. Crazy Comets
remains untracked; its separately verified two-score ownership must
be resolved, no repeat earlier identical probes. No PR, ref, cache,
production, permission, score/rank, game or media changes. Master
Control sole release owner; four Arena boards priority, FaceOff
still excluded until owner-authorised 1541 DOS firmware. £0.

## 29 December 2026 — single release batch (owner authorised; not live)

The owner prioritised completing the existing eighteen-reader batch rather than
adding more unreleased readers. Freeze new reader development until live
acceptance. Reuse the existing development branch with exact source checkpoint
`234dec129e1be308995341a41b568ac4583518e7` (tree
`e68171515dddb5802e55e872921a2337c8b9336c`), accepted actual main
`5a2d240191a5d82707c1c544f6ac9bc7f477ad77` (#3487, 5/5 postpush).
The only integration changes are the public code cache v370 to v371 and
these continuation notes. Keep all 18 reader implementations, 18 native
replay files, 38 local unit results and original focused browser evidence
unchanged; no repeat exploratory replay or new workflow. The existing full
448-selection desktop, portrait and forced-zoom browser workflow, all other
applicable exact-head CI, independent code/security reviews and renewed
ready review remain mandatory, followed by guarded coordinated squash,
exact Pages publication, published cabinet gate and live gameplay smoke.
Only Uridium is live at preparation. No public score/rank/permission,
media, game, Arena, geometry or physical handset claim; FaceOff stays
excluded. Master Control alone owns the production release slot. £0.

### Hosted release qualification — narrow cache pin correction

Original PR #3489 head 4d8e040d748b3fbf42370fb194b9bf3f37cc2db0:
job 162162521761 passed checkout 448 WebPs, 448 each desktop, portrait
and forced-zoom profiles, all six actual keyboard travel/RETURN sizes.
Independent code and security receipts 8170096229 and 8170115058 clean.
Shared Arena job 162162522649 failed the final import-chain contract
because it expected v370 while the intentional cache advancement is
v371. Its preceding ten assertions passed. Change only that exact
literal in tests/high-score-arena-owner-d64-boot.test.mjs; all import
and cache assertions remain. Targeted actual Node test
`node --test --test-name-pattern='local disk release pins the complete emulator and Aztec import chain' tests/high-score-arena-owner-d64-boot.test.mjs`
passed 1/1. No reader, browser, service worker or native replay change.
Retain old healthy jobs, require the fresh corrected head's normal CI
and independent reviews, then actual publication verification. Not live.

## 29 December 2026 · Bomb Jack and Radar Rat Race

Batch 2 on development/cabinet-native-scores-batch2-20261229 follows the 18 local readers published with #3489. The only overlap with R508 is the central log. Both additions require the approved cartridge ID, size, format and digest in the reader registry. Both show only the current game's score during recognised first-round play. Later rounds, alternate editions, multiplayer and physical handsets remain unqualified. There are no new media files or changes to competition eligibility, scores or rankings.

- Bomb Jack on port 2 reached 0, 10, 150, 570 and 590. The visible six digits must agree with the packed decimal value and the play interrupt vector must still be active. Of 2,600 PAL frames, 1,424 were accepted including 1,355 positive frames. All 301 frames from 2300 through 2600 withheld the retained 590.
- Radar Rat Race on port 1 reached 0 and 100, then restarted at 0. It requires the first-round maze, a complete player facing glyph and the space-padded score field. There is no separate verified score mirror. Of 3,150 PAL frames, 1,451 were accepted including 74 positive frames. All 251 frames from 2550 through 2800 withheld retained points during death and title. Incomplete player graphics also suppress points.
- Separate idle captures sampled every 50 frames yielded no values across 4,200 Bomb Jack frames and 3,400 Radar Rat Race frames. The alternate port samples yielded no Bomb Jack readings and only zero during recognised Radar Rat Race play.

The following commands passed against the checkout with the existing approved media and firmware. Both Chromium 158 runs with Playwright 1.62.1 covered desktop, portrait, forced 2.625× zoom, rotation restoration, terminal clearing, disposal and all six keyboard sizes. The score suite passed 42/42 and the cache assertion passed 1/1. Hosted coverage and publication remain release checks.

```sh
node --test tests/cabinet-scores.test.mjs
node --test --test-name-pattern='local disk release pins the complete emulator and Aztec import chain' tests/high-score-arena-owner-d64-boot.test.mjs
node tests/cabinet-batch2-native-display.mjs bomb-jack
node tests/cabinet-batch2-native-display.mjs radar-rat-race
node tests/cabinet-coverage-browser.mjs --bomb-jack-native
node tests/cabinet-coverage-browser.mjs --radar-rat-race-native
```

## 29 December 2026 · R508 test timing in #3493

Workflow 52490821426 jobs 162400220149 and 162410167559 failed the Banishment button assertion at line 102. The first shop opening waited for the transform to finish. Reopening did not. A local Chromium 158 timing probe on the actual R508 panel at 320×568 measured 43.857px after 67ms and 44px after 160ms. The centre hit the button throughout and scrollTop remained zero. The test requires 43.9px. This reproduces an early measurement failure, though the hosted log contains no animation timestamp.

After the immediate scroll reset assertion, wait for the same transform condition as on first opening. No altered threshold, timeout, automatic scrolling, gameplay or styling. The amended test passed 844×390, 390×844, 320×568, 568×320 and 768×354 plus both native swipes, practice trades, reopening and Alchemist feedback on a local checkout of the required scripts and styles. Hosted qualification remains mandatory.

`CHROMIUM_PATH=/path/to/chrome node arcade/lost-sizzler/tests/browser/v10-42-r508-mobile-shop.mjs`

## 29 December 2026 · Bruce Lee and Bubble Bobble

#3493 shipped 20 readers. Pages job 162455030799 and the postpublication cabinet job 162457115311 verified the release. All ten push workflows ultimately passed. Batch 3 starts from R510 on 703d978bd598636e84a06996b3b788e030185b9d. Two new PLAYER 1 displays use the existing timer, cabinet and cleanup paths. Exact approved cartridge ID, length, format and SHA-256 are required. No new requests, artwork, game bytes, score writes, storage, rankings or Arena changes.

Seven input-only PAL replays on the selected CRTs totalled 24,450 frames. The test checks existing ROM, media and artwork hashes before booting.

- Bruce Lee, 90,352 bytes, port 1. Visible six-digit score must agree with the binary player total. Real play reached 0, 75, 350, 425, 500 and 1,025 over 2,450 frames. In a separate 3,500-frame run the life transition hid 350 at frame 3300 and restored it at 3500. The 4,000-frame attract sequence scored 125 on its own. Every demo and two-player frame was withheld, including 198 observations of that 125 and all 2,000 frames of the F3 selection. Only observed play states with 01–04 falls remaining are supported. Zero falls, later areas and a complete restart are unqualified.
- Bubble Bobble, 82,144 bytes, port 2. The active screen alternates between two buffers. Require the 1UP field, native packed score in tens, play state, round and first single-player credit. Over 4,800 frames the game reached 10,450 across three rounds. All 151 frames from 2750 through 2900 suppressed the retained 5,190. A separate 4,200-frame game withheld 100 throughout frames 3950–4050 at GAME OVER. All 3,500 multiplayer frames were withheld, including 1,740 samples with second-player points and the observed two-credit state. Later rounds and subsequent credits remain unsupported.

All 46 score tests and the import-chain cache assertion passed. The local Chromium launcher exited 127 before opening a page because /usr/lib/chromium/chromium was missing. The existing 448-selection pass now exercises both new native cases on checkout and against the published module with checkout media, within each original layout. Require Chromium success, all existing keyboard checks and release safeguards. No physical handset claim.

```sh
node --test tests/cabinet-scores.test.mjs
node --test --test-name-pattern='local disk release pins the complete emulator and Aztec import chain' tests/high-score-arena-owner-d64-boot.test.mjs
for mode in play life demo pair; do node tests/cabinet-batch3-native-display.mjs bruce-lee "$mode"; done
for mode in play over pair; do node tests/cabinet-batch3-native-display.mjs bubble-bobble "$mode"; done
```
