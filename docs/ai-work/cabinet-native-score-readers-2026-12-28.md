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
