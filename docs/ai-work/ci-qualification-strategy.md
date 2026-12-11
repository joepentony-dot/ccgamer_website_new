## 8 December 2026 — P0 Stage 3 artwork-only qualification candidate

- Master Control claim 7526204324; #3270 complete on c60625e (7/7 premerge, 5/5 postmerge including Pages and all six Chromium shards). Candidate scope: existing regular raster leaf modifications only under thumbnails/all or games/boxes-3d, maximum 20, plus exact monotonic code cache literal; PR only. Conservative tracked Dungeon/alias/shared/package source reference screen and owning raster/Lighthouse workflow checks fail closed. Retain focused browser, Node, cache regressions and owning tests; main push/manual/explicit visual baseline, unknown changes, metadata/generated HTML, added/deleted/renamed files and functional worker changes remain full. Six actual-classifier V8 assertions with simulated Git inputs passed; added real Git fixture tests. Actual repository audit and CI pending; no positive reduction or savings claim until real eligible test. No public runtime or artwork changed.

## 8 December 2026 — P0 Stage 3 visual-baseline override candidate

- Master Control claim 7524606987: Aliens #3264 CI-qualified but formally parked pending actual rendered acceptance. Preserve its exact 22-file candidate. Stage 2 remains complete. Stage 3 safety correction: explicit `[ccg-visual-baseline]` PR body marker forces full qualification before cache-only/E11 exemptions; non-string non-null PR body also fails closed. All prior classifier scopes, workflow paths, required contexts and checks unchanged. Marker must be present when an eligible PR workflow event is emitted; editing the body alone does not trigger these existing path-filtered workflows. Manual dispatch remains full. Five isolated V8 assertions using actual classifier with simulated Git inputs passed; added actual Git-fixture Node regression for cache-only and E11, awaiting CI. No expanded catalogue exemption, source/runtime changes or new savings claimed.

## R97 release blocker investigation — 2 October 2026, 22:20 UTC

- Candidate #2485 / `codex/dungeon-r97-rpg-sprites-soundtrack` has not merged; main remains R96 `f38b84f0985d642f5daf7259cba633018a01814d`. Exact candidate `60bf03a56d3a012aa94a96f468d8243f5837febb` passed all non-Full-Qualification checks and the actual-PNG desktop/mobile plus delayed admin-soundtrack integration.
- Full Qualification run 37069421288 initially failed R53's sword target HP difference (3 vs expected 1) and R51's sword-start wait. One unchanged failed-job retry passed R53 but reproduced the R51 timeout at line 171. No further unchanged retry is justified. The release remains blocked.
- Add R51 to the focused PR browser smoke and log actual mode/player/input/FIRE trace when its unchanged sword-start assertion fails. This diagnoses the blocker earlier; no timeout, attack assertion, runtime combat or six-shard coverage is weakened. Actual signed-in and anonymous RLS verification both read all 16 enabled uploaded music tracks; no access/storage mutation was made.

# CCG CI Qualification Strategy

This document records the intended CI split for C64 Dungeon Carnage and shared-site regression checks.

## PR qualification

Dungeon Carnage pull requests run a fast qualification path:

- canonical route and structure checks
- JavaScript and test syntax checks
- retained Node regression contracts
- one focused Chromium job using a single browser installation
- high-value browser smoke coverage for loading, campaign loading, current live defects, bug reporting, and shop feedback
- deterministic itch.io staging plus a browser boot of the staged supported modes in that same Chromium job, so package-only breakage is caught before merge without installing Chromium twice

The PR path is intended to catch likely regressions without running the complete browser matrix after every small game edit.

## Full Dungeon Carnage qualification

The existing legacy-path workflow file, `.github/workflows/lost-sizzler-load-safety.yml`, remains in place to avoid risky path churn. Its displayed workflow name is **C64 Dungeon Carnage Full Qualification**.

The full qualification includes the complete retained Chromium matrix split across six shards. It runs:

- automatically **before merge** when a PR changes high-risk Dungeon Carnage engine/gameplay surfaces
- automatically after relevant changes reach `main`
- manually through `workflow_dispatch` when a full pre-merge or release qualification is wanted

### Risk-based pre-merge rule

Small and isolated changes stay on the fast PR path. Examples include copy, documentation, artwork/audio assets, and CSS-only presentation work that does not modify the Dungeon runtime.

Every JavaScript file under `arcade/lost-sizzler/js/**` is treated as high risk by default. This deliberately avoids filename-based gaps: newly named or versioned gameplay modules cannot silently bypass the full gate. A PR also receives the full six-shard pre-merge qualification when it touches the Dungeon entry page, tests, service-worker/PWA loading code, or the qualification workflows themselves.

The high-risk runtime surface includes areas such as:

- game engine/runtime and bootstrap code
- enemy AI
- combat, attack, projectile or ownership code
- player state and inventory architecture
- saving/loading and cloud state
- progression
- floor, room, biome, zone or procedural generation
- campaign or encounter logic
- networking
- the Dungeon Carnage browser/Node qualification tests themselves
- service-worker/PWA code that can affect game loading

This is enforced by the workflow path rules rather than relying on a manual decision. The fast path therefore remains available for non-runtime assets, copy, documentation and CSS-only work, while runtime JavaScript defaults to the complete pre-merge matrix.

## Native mouse-wheel contract

The native mouse-wheel contract is scoped to shared/global site CSS and JavaScript plus the specific site pages exercised by the audit. Isolated Dungeon Carnage runtime JavaScript no longer starts this site-wide browser contract.

The contract itself is unchanged and can still be run manually.

## CCG Site Safety

Full CCG Site Safety no longer runs on pull requests whose changes are isolated to `arcade/lost-sizzler/**`. It still runs on every push to `main`, and it still runs on PRs that change the shared site surfaces covered by its path filters.

## itch.io package

Routine Dungeon gameplay changes retain deterministic temporary package staging, structural verification and supported-mode browser boot in the focused Dungeon Carnage PR Chromium job. The separate full itch.io ZIP and Windows installer workflows run automatically when their packaging inputs or workflow definitions change, or manually for an explicit exact-revision release candidate. The full distribution jobs, security checks, browser smoke and artifact integrity verification are retained. Final commercial release requires both complete distribution builds on the exact accepted revision, independent of any earlier artifact. Do not dispatch chargeable jobs or bypass a mandatory check.

## Safety principle

The optimisation changes when expensive tests run; it does not delete the full regression suites. High-risk changes retain full pre-merge qualification, small changes use the faster targeted path, and the integrated main branch receives the final full qualification.
