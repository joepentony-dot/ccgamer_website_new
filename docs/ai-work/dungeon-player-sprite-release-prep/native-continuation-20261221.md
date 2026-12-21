# Native R490 successor continuation — 21 December 2026

Checkpoint only; do not merge to main or enable public access. R489 PR #3431 was reconciled to main bb0506eb7e100d7303a803c08a97d883713a484f by f9b0d926d2e2dde79e8fc1f9f89c55afc9993149, preserving 21 candidate blob hashes and integrating 130 unrelated cabinet files. Prior exact head passed nine workflows and all six Chromium shards; fresh exact-head review is clean; fresh workflows must all pass before release.

## Native R490 sprite preparation
- Recovered all 13 exact input hashes in sources.json and 15 preparation source files from the existing checkpoint. Rebuilt all seven staged runtime outputs; each SHA matched staged-output-hashes.json (key order ignored).
- Native Node tests: 3,168 base frames, 7,308 animation frames, 1,488 protection frames; zero clipping/unsafe frames; 25 distinct gear identities, four directions, four melee and six firearm identities; bounded cache.
- Actual patched renderer in native Skia Canvas2D: 148 complete player draws, no old overlays in normal path, three legacy fallbacks, matching torch origin, no failure, 89 generated frames within 160 cache limit. Owner custom sheet and special modes retained. Gear: 100 identity checks, 12 real isolated equip/unequip/torch transitions, ordinary armour, checkpoint, full inventory safeguard.
- Protected loader: both routes, 4 unauthorized rejection cases, 2 authorized deferred loads, 2 parser-order checks, exact itch index transform. Full package and campaign not executed.
- Local Playwright Chromium could not launch: system wrapper's binary and cached Playwright binary missing. No paid download or insecure TLS workaround. Existing hosted full-game browser draft remains outstanding.

## Safe emergency gallery follow-up
Run after the sprite preparation against a reconciled R489 baseline:
  node prepare-safe-emergency-gallery.mjs INPUT STAGED_OUTPUT
  node qualify-safe-emergency-gallery.mjs INPUT STAGED_OUTPUT

Input SHA guards enforce exact three runtime files. The new shared Systems owner replaces unsafe Stage6 and final startWorld emergency fallback. A single bounded ember tile is selected only in an eligible room, with two-tile threshold/locked-door protection, no occupied/forbidden footprint or quest/rescue/sanctuary/start/exit room, and a clear walkable eight-neighbour ring. The mechanism stays a canonical ember rather than being relabelled as arrows. If no safe layout exists, record omission instead of forcing a trap onto protected terrain. Existing and cleared galleries remain unchanged. No topology changes. Core caller syntactically checked; actual Stage6 and Systems fixture test reproduced old unsafe placement and passed 16 scenarios across both callers, including no safe room, cleared/existing, door clearance, compact, corridor and occupied room.
Native actual generated-hazards suite with staged Systems and Stage6: 18 floor-census cases passed, plus 30 composed dungeon worlds / 80 galleries / nine types, no audited placement overlaps. Syntax checks for all three patched JS files passed.
This is targeted safety work, not proof of all placement requirements. A full host, real browser, locked-threshold checks on ordinary galleries, all original contract suites and release packaging remain necessary. Existing old emergency-guarantee assertions may need evidence-based reconciliation: never relax acceptance to permit an unsafe trap. No live changes or expenses.

### Doorway follow-up
The canonical gallery planner now reserves the two-tile Manhattan radius of every actual door (including locked doors before their topology exposes a walkable threshold). The original complete generated-hazards suite and an additive test checking every gallery tile against every actual door both passed: 18 base floor census cases plus 30 composed worlds, 80 galleries, nine distinct types, zero door clearance violations or audited overlaps. The full test with additive assertion is staged as qualify-generated-door-clearance.mjs: move that test to the normal R464 location only after reconciling upstream source, not as a substitute for the rest of the hosted suite. This does not yet resolve every possible locked-threshold pickup or full-game fault.
