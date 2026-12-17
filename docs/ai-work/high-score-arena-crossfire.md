## 17 December 2026 — bounded native failure and collision windows

- Run50109487946 on3865b14 completed11/11. Downloaded/parsed artifact17144063650: bounded stop avoids permanent hold, native third failure2730 frame15761, exact terminal RAM hash ca483630ea37cf2e61947da485da84decf535f53b537219e8d1e0cbeee7571f4; losses14057/14864/15081/15417/15732. Added mandatory exact bounded failure anchor and 16 pre-loss frames plus loss frame VIC coordinate/enable/input snapshots, cold replay checked, no register reads with side effects or memory writes. Existing bounded route now also tries repeated physical RUN/STOP after the pinned final, matching the two successful restart strategies; this third restart remains exploratory. 17/17 isolated tests passed, probe syntax parsed. Existing matrix remains11 jobs, no runtime/admission changes; native execution outstanding.

## 17 December 2026 — consecutive native regression and bounded Temple stopping

- Combined run50092197599 on251c6a0: all11 jobs passed. Both same-cabinet second positive finishes10, frames16612/16746, stable25, retained100, hashes pinned as mandatory alongside the restart anchors. Obstacle-only artifact17134944231: replayMatched=true, first active13911, one death14057, last input change LEFT at14595 through24000, score2660, no terminal or stage4 entry. New bounded test route limits continuous LEFT to24 frames and enforces12 neutral frames; original stop-only route still callable but replaced in the 11-job matrix to avoid another job. 15/15 isolated policy tests passed and probe syntax parsed. New native execution pending; no runtime/admission changes or expenditure.

## 17 December 2026 — same-cabinet consecutive native attempts

- Extended the two verified Temple restart routes beyond the pinned fresh-entry hash, on the same native machine and cabinet, using only the remainder of the normal FIRE pulse and neutral joystick for up to1800 frames. Require no previous final or premature result; compare any new first-gauntlet candidate with same cabinet score, frame offset939, stable25, local-only eligibility and lower score; reject duplicates and verify 100 retained frames. Positive lower second finish is reported separately as secondAttemptQualified, not assumed from workflow success; zero/no candidate remains unqualified. Existing anchors unchanged, 13/13 isolated policy tests passed and probe syntax parsed, native execution pending. No extra matrix job, production or admission changes, dispatch or expenditure.

## 17 December 2026 — Temple obstacle-aware evidence route

- Inspected original stage-three native artifact17131430962 (frame14000 screenshot and sprite traces). Player sprites0/1 paired; auto-run 3px and obstacles falling up to9px per update, parked at y234. Added a bounded read-only falling-hazard-stop hypothesis using normal LEFT or neutral joystick only; tests archived geometry, malformed and parked hazards. Existing four routes and both mandatory restart anchors unchanged. New route adds one matrix job on the existing manual workflow, no dispatch until free allowance verified. 12/12 isolated policy tests passed, native probe structural parse passed; no native clear claim, runtime/admission changes or paid expenditure.

## 17 December 2026 — mandatory native restart regression

- Run50081739061 on 7a2ed1a: 10/10 green. Alternate-timing and stop-and-jump native restart qualified, exact cold replay, artifact17128479182/17129414428. Preserve score2690/2700, stable zero frames16091/16221, cabinet clear on same frame, fresh entry16214/16344 and exact full-RAM hashes. Both known routes now fail the native probe if these anchors no longer reproduce. Negative control routes remain exploratory; no change to cabinet runtime, ranking or submission eligibility. 10/10 isolated policy tests passed, native probe syntax parsed; mandatory new assertions not yet executed against native emulator. No new dispatch or cost.

## 17 December 2026 — next checkpoint: instrument native Temple restart

- V324 immutable ce7645a5 manual run50076720635 had 8/10 jobs successful, remaining two running at inspection. Third stop-and-jump route reproduced 2700 at frame15213, stable25; no restart or fourth-stage entry. New evidence-only reset trace records changed native state, actual key/joystick transitions and 100-frame heartbeat through a bounded 6000-frame window. Neutral and jump-pulse retain the original single-pulse control; other routes test bounded repeated RUN/STOP, never overlapping F1, ceasing keyboard probes after genuine zero card. No relaxed score guards or game runtime changes. 8/8 isolated policy tests passed; probe structural syntax checked only, new native execution pending. Old V324 run remains pinned to ce7645a5, no duplicate dispatch. £0.

## 17 December 2026 — preserve settled receipt through session teardown

- Shared run suppresses board publication when a synchronous diagnostic callback closes the session, and preserves a definitive receipt instead of issuing an erroneous unknown diagnostic after closure. Both new regressions failed on the previous source; all 34 isolated lifecycle tests passed. Three direct host import revisions advanced. No backend, admission or public flag changes. Full Node/CI and hosted qualification outstanding. £0.

## 17 December 2026 — session teardown during synchronous score callbacks

- Shared admitted-game lifecycle now guards against synchronous teardown from score diagnostics or status callbacks: no new finish after closure and no stale terminal state reopening a closed run. Two regressions reproduced the previous issue, all 32 isolated lifecycle tests passed. Three direct host import revisions updated together. No admission, backend, public flags or production changes; native/hosted qualification still required. £0.

## 17 December 2026 — hosted evidence excludes zero-score finishes

- Existing read-only acceptance collector now rejects zero-point finish observations, including status-only recovery, matching the actual Crossfire lifecycle which cancels zero losses. Historic public/private zero-score reads remain valid; cancellation does not block a later distinct positive run. Original defect reproduced; 16/16 isolated collector checks passed. No production runtime, backend or score admission changes. Native hosted acceptance pending. £0.

## 17 December 2026 — hosted acceptance unreadable receipt recovery

- Existing read-only browser evidence runner now records null data for malformed or unreadable response bodies rather than silently dropping the observed response. A matching subsequent authoritative terminal status plus fresh board/best reads is still required; no retries, score approval, requests, or production behaviour added. Two new focused tests and all 14 isolated collector tests passed. Actual hosted browser run remains outstanding. £0.

## 17 December 2026 — local Aztec restart signature protection

- Positive retained final now clears only after 25 valid zero first-level single-player card frames with the original score-code signatures intact. Interrupted or two-player sequences cannot clear it; non-running observations do not advance the count. Two new regressions: original code mutation failed against prior implementation; all 23 isolated exact-source assertions pass after fix. Native cartridge/browser qualification still required; no score admission changes. Active V323 unchanged. £0.

## 17 December 2026 — archived native score-reader regression

- Verified all 13 full third-stage RAM hashes from original-cartridge artifact17119048976 before extracting relevant windows into existing regression tests. Two isolated source tests passed: 13 sparse snapshots decode expected values/null; modified code signature, invalid BCD and fifth-loss mode reject. First hex transcription failed length validation and was discarded; compact base64 windows passed. Sparse samples are not consecutive replay or score admission evidence. Active V323 unchanged. £0.

## 17 December 2026 — native reset evidence must include actual cabinet

- Temple exploration now drives the actual local cabinet observer from the same normal input sequence as the native route. Neutral-control must retain the native terminal score. RUN/STOP reset checks the same cabinet instance stays locked until genuine zero single-player level-one card; then verifies fresh gameplay. A reset result is qualified only if both the fresh observer and original cabinet demonstrate reset; a fourth-level entry is recorded as evidence only, never as full fourth-stage qualification. Structural JS parse passed; no cartridge execution performed on this successor. Existing active V323 unchanged. No public admission or production changes.

## 17 December 2026 — native cabinet first-failure integration gate

- Extend existing original-cartridge qualification scripts (no new workflow or replay route) to drive the actual local cabinet presentation adapter alongside the native observer. Require identical first-failure kind/score and absolute frame, no premature lock during successful progression or two-player gameplay, local-only status, and retained first failure on every subsequent native frame in archived continuation fixtures. Stage-three native test requires the exact 2700 cabinet terminal at frame15124. Both cold runs must match; no RAM writes, score admission or backend calls. Source changes prepared and structurally checked; new integration assertions not yet executed against original cartridges. Preserve active V323 release and all prior V324 work. £0.

## 17 December 2026 — Aztec local cabinet first-failure lock

- Active V323 491497c5 all six Arena jobs and 20/21 workflows pass; shared Dungeon gate pending, preserve active head. Successor adds a local-only score presentation adapter wrapping the native evidence observer. Freeze first terminal score and display FIRST FAILURE SCORE / LOCAL FINAL · NOT SUBMITTED on desktop and mobile. Continued original game, paused frames and later scores cannot overwrite it. Positive terminal score clears only on 25 consecutive exact zero level-one single-player card frames, with zero packed score; ambiguous zero terminal requires fresh cabinet reset until native RUN/STOP evidence is qualified. No native input interception, public admission, or RPC. Three new isolated source regressions pass (19/19 total). Actual cabinet/native integration and reset qualification pending. Future cabinet app import and local module revision advanced; proposed cache v324 requires shared coordination before merge. Preserve checkpoint and other games. No DB writes or paid expenditure.

## 17 December 2026 — hosted lower-score and real reload evidence

- Extended read-only acceptance collector to require two distinct confirmed receipts, lower score than prior confirmed personal best with matching unchanged score/timestamp, and fresh board + identical personal best after exact emulator main-document reload (navigation timing type). Runner asks operator to keep same account and original cartridge; evidence cannot independently establish identity or native gameplay, and a display-name match is not identity linking. No credentials, raw payloads, names or identifiers exported. 12/12 isolated source-level collector tests passed including three new cases; actual Playwright/native/hosted execution outstanding. Conservative reload marker can miss early reads; explicit fresh board/PB refresh required. No score admission or production changes. Preserve active V323 qualification; successor only.

## 17 December 2026 — Temple exploration and native reset qualification successor

- Active V323 491497c5 exact independent Codex review 7806840986 clean; 15/21 workflows successful at inspection, six outstanding. Do not disturb the active PR head. Archived original cartridge artifact 17079962937 (SHA256 2e8d1ad7b1e7cd0dc51b4d3fd61a1d49dee1c7f3cea511d3d39991e5bbfd3f9c) rechecked: stable third-stage 2700 after five losses, 618 samples. Original manual pp6–7 (https://c64online.com/wp-content/uploads/2021/03/Aztec-Challenge-user-manual.pdf) confirms RUN/STOP restart, left stop/right high jump. New four bounded route hypotheses, deterministic normal-input native probe, separate fresh-observer restart check, five isolated policy tests passed. New native execution NOT performed; route success/reset not claimed. Future CI adds focused policy check and a bounded exploration matrix on existing Arena workflow (standard public GitHub-hosted runners), records unsuccessful outcomes as evidence only. No memory mutation, level skip, ranking admission, production DB change or paid expenditure. Preserve successor on existing checkpoint; reconcile after V323 release.

## 17 December 2026 — third challenge live score and first-failure observer

- Inspected exact native CI artifact 17079962937 ZIP SHA256 2e8d1ad7b1e7cd0dc51b4d3fd61a1d49dee1c7f3cea511d3d39991e5bbfd3f9c: 618 sparse state samples, 13 full RAM captures all match both original score code signatures. Stage 0x33 single-player gameplay exact base 1024 VIC 27/216/28 from frame13911. Losses at 14090/14354/14763/14946; fifth loss at 15095 return mode 27/216/20; reset card mode 15097 score2700; stable same-level card15124. Added exact mode local live reader and fail-closed third-stage observer, requires consecutive frames, monotonic BCD, five losses, reset, stable25 card; unknown modes, stage4, two players rejected. Strengthened native replay script to require actual one-shot third-stage event and live reader, retains original card RAM hash. 16 isolated V8 source-level tests passed (not Node CI or native rerun). Still evidence-only; no rank admission. New main a5fa002b contains 23 disjoint category files preserved by exact blobs. Keep #3351 retry uninterrupted and reconcile before publishing; no flags, DB writes or paid expenditure.

## 17 December 2026 — reconcile V323 without interrupting V322 qualification

- Exact V322 035bb86543b75c7c0cf2d2b060c6a1f6d4d5480a: native Arena transport run 49974079206 all six jobs successful. Native Aztec job 154039133990 confirms stage-three card 2660 at frame13787, entry and fifth loss, 2700 return card at frame15124 stable25, exact replay matched. Evidence artifact 17079962937. First live sample null; this is evidence-only, not qualified general stage-three observer or ranked admission.
- V322 14/15 workflow families successful; Dungeon shared Chromium shard 4 job154043683618 failed R57 live trap crossing 3000ms timeout; failed-only retry requested on public standard GitHub-hosted Ubuntu workflow 49974079119. Do not bypass. Existing PR head unchanged. V323 reconciliation uses exact existing pilot blobs plus V322 native correction and both histories; no new full build or production flags. Hosted test-member enrollment still requires explicit approval; no member or score data accessed. £0.

## 17 December 2026 — fix native successful Stairs scrolling qualification

- Independent review of e9df9f51 reproduced actual native replay failure at frame8415: D011 0x91 missing from observer. Inspected preserved artifact 17071722043 ZIP SHA256 618a4e3f650d9ad23eb5f2f30dce1e41b9a317be5f58ad4292115d0e6abc4c12, target-300-timed-cross-trace.json with 6112 recorded changes. Exact stage 0x32 / base0x400 / D016 216 / D018 30 observed D011 16–23,145,146,149–151; new values at 8415 (one loss) and 9991 (two losses), once each. Add only these two observed values to both observer and reader; retain all stage/player/code/score/life checks and original stable level3 assertion. First invalid phase now reports exact frame/mode/score bytes, not a weakened test.
- 13/13 isolated source-level observer/reader checks passed (not original-cartridge replay). New regression covers both post-loss modes and rejects other unobserved register values. Exact native replay and fresh CI/review required. Existing V323 checkpoint branch remains preserved; carry this fix forward on the next cumulative reconciliation. No ranked admission or live changes. £0.

## 17 December 2026 — hosted acceptance runner and ambiguous finish evidence

- Backend #43 merged 98843b657e29b75004986b35ea1a76a14be43b28 and exact default-off migration installed/verified live; no enrolment, no public activation, existing Crossfire score/PB preserved. V321 Pages deployed, V322 reconciled e9df9f51 pending exact CI.
- Detached V323 acceptance runner now opens the explicit pilot URL for Dropzone/Paradroid, ordinary URL for Crossfire, records failed network requests and requires two distinct accepted runs with fresh board/PB evidence. Lost finish response alone never qualifies; matching later authoritative terminal status required. Distinct attempt identifiers deduplicated transiently, no identifiers/credentials exported. Nine isolated collector tests passed. Not a live gameplay test; runner itself not executed. No runtime flags, DB writes, or paid expenditure during this pass.

## 17 December 2026 — cabinet mount and immediate revocation regressions

- V322 #3351 exact 2f05d52a: independent review clean, 5/15 workflow families passed, remainder queued or running at last read. Backend #43 15761240 review clean, CI queued.
- Pilot Dropzone rejects stale non-null board responses, removes refresh action and entry on revocation, native input passes through and local score label resets. Paradroid local score status immediately resets even with no following emulator frame. Explicit loader seams preserve production defaults; mock cabinet integration checks cover denied/default-off, admitted/revoked and Aztec non-admission. Added exact CI test path. New tests authored; execution pending. No production grants or flags. Detached successor only, reconcile after V322 merge.

## 17 December 2026 — focused pilot scope qualification

- Exact V322 2f05d52a and backend #43 corrected 15761240 both independent code reviews clean, CI queued/in progress. Preserve active heads.
- Pilot scoped close idempotent; a late private result is suppressed after logout, cabinet departure or explicit transport disposal. New timer/focus mock regressions and Paradroid scoped cabinet test. Five scope tests passed isolated V8 with mocked transport and browser primitives (not Node CI, native or actual hosted browser). Additional transport/Paradroid mount tests authored, not yet executed.
- No activation, enrollment or production write. Detached successor pending V322. £0.

## 17 December 2026 — restricted pilot cabinet wiring

- Backend #43 corrected literal SQL fixture helper delimiters at 15761240155c5d680194aad79bca07b86ca2612a; finding resolved, CI/re-review outstanding. V322 #3351 exact 2f05d52a still in CI queue, independent review clean.
- Detached successor mounts only exact SHA-verified Dropzone/Paradroid on explicit pilot URL and server-confirmed scoped entitlement, normal public flags unchanged. Existing native FIRE gates, existing membership consent, existing shared submission and personal-best panel reused; all pilot transports scoped to admitted session and authenticated board. On logout/revocation/failed periodic or focus recheck, remove private panel/board data, stop scoped ranking, retain local gameplay; polling at 30s only in explicit pilot, server authoritative at expiry. No production grant, public flag or database write.
- New cabinet wiring and timer paths not yet executed; require dedicated mock mounting/revocation regression, normal nonpilot regression, Node CI and exact independent review. Proposed cache v323; reconcile with then-current main only after V322. No paid expenditure.

## 17 December 2026 — scoped hosted pilot client candidate

- Backend #43 candidate 11cd8eb79263da743d53c68b28ea0e7d1ef49a89 provides default-off bounded Dropzone/Paradroid entitlement and private reads; SQL fixture and security review outstanding. No live grant or flags changed.
- Detached website successor implements explicit /emulator/c64/?arena-pilot=1 entry, exact game/global flag/disabled public flag, existing session and server boolean entitlement, same member and session recheck, authenticated pilot board, normal public board remains anonymous, closes scoped transports on auth changes. Every scoped operation also checks current cabinet selection before use. No mounting integration or public flags yet; caller must clear private UI synchronously on revocation and check gate before native reserve. Backend expiry authoritative.
- New Node regression source authored; not executed yet. Active V322 #3351 exact 2f05d52a remains unchanged, clean independent review, CI queued. Do not publish detached successor until reconcile after qualification; revise imports/cache and implement cabinet mounting/clearing first. No production writes or paid expenditure.

## 17 December 2026 — V321 merged and shared receipt cleanup successor

- #3347 head 7021e3e85984296c03827f05dfa3ed58dfd5189b: all 17 workflows passed and exact independent review clean. Squash merged 77373511849d68baf83aadb737e2e0326bd5b8c5; main verified identical; deployment not yet confirmed at checkpoint.
- Read-only production aggregate from preceding continuation showed one cancelled Crossfire receipt, confirming admission reached server; cause unknown. Shared lifecycle close previously aborted a pending start or unfinished known receipt without cancellation, including a repeated invalidate/close cleanup race. Retain pending acknowledgement long enough to cancel an unfinished known nonce exactly once, only via existing session-bound transport; do not cancel or retry an in-flight/ambiguous finish. No assertion that this explains reported production symptom. Cannot recover lost acknowledgement or cancellation after actual tab/network termination; server expiry remains safety fallback.
- Five focused isolated V8 regression cases passed for all three admitted games, close during admission, ambiguous start, invalidation/cancellation race and close during finish; full Node/CI pending. Three shared host imports revised, proposed cache v322. Preserves prior Aztec native replay/observer and hosted collector work. No production DB writes or public activation; actual signed-in acceptance still outstanding. £0.

## 17 December 2026 — harden hosted acceptance evidence

- V321 7021e3e8 exact Arena transport and native first-failure/Dropzone/Paradroid jobs green; later-stage Aztec and unrelated full Dungeon check outstanding at last read. Independent review clean.
- Read-only hosted observer hardened against late pre-settlement board/PB responses: request and response event order, sequential response processing, exact receipt UUID/nonce and shape, strict board rows and game bounds, actual post-receipt private best. For a not-ranked receipt require own existing equal/higher public row or full board with qualifying cutoff, not arbitrary empty array. Count distinct fully confirmed runs without exporting identity, nonces or credentials. Conservative false negatives possible under concurrent board changes; not a proof of native gameplay. No login automation or direct RPCs.
- Six targeted regression cases authored and run with isolated V8 assertion shim before publishing detached successor. Actual headed browser acceptance and native third-stage validation remain outstanding. No runtime changes beyond previously recorded offline Aztec observer. No production writes or activation. £0.

## 17 December 2026 — native Stairs success boundary implementation

- Recovered actual original artifact 17071722043: at 13757 stage 0x32, two losses, score 1060, VIC 151/216/30; 13758 same loss count in return mode 151/216/20; 13760 counter resets in card mode; 13761 stage byte 0x33; 13763 card level3 score2660, 13787 stable25 and exact RAM hash. The terminal card RAM BCD matches 2660, both original score code signatures remain checked.
- Extend evidence-stage observer to distinguish Stairs success from fifth-loss failure. Require bounded transition, same death count before reset, next stage byte, stable 25-frame card, matching monotonic BCD and single player. Keep first stage milestone and second-stage terminal semantics. Preserve no final on success and fail closed entering unqualified third-stage. New unit regression and actual third-stage native replay assertion. No new rank admission or browser wiring. This observer is evidence-stage only; review any code-cache implications before release.
- Candidate remains detached atop preserved fef03ce7, pending V321 qualification. No deployment, backend writes or paid expenditure.

## 17 December 2026 — preserve successful native Stairs trace and qualify next challenge

- V321 #3347 exact 20b9fd5b passed Arena workflow 49961570037 and 16/17 workflow families; unrelated full Dungeon queued. New head 7021e3e85984296c03827f05dfa3ed58dfd5189b reconciles current main 0fce1333 and retains all eight Arena paths. Do not supersede or interrupt this qualification to publish offline evidence.
- Retrieved actual artifact 17071722043 (ZIP SHA256 618a4e3f650d9ad23eb5f2f30dce1e41b9a317be5f58ad4292115d0e6abc4c12), successful-input-trace.json SHA256 b8b0d775b3b544a5a540ade35b5bea0ca82b549a63567489baf90b51dbba4636. Preserve all 175 normal port-2 mask transitions plus F1 timing as a pinned fixture, not an injected state. Replay from original CRT boot; require exact stable level-three 2660 card at frame13787, then native FIRE and bounded neutral third-stage observation, independently repeated from cold boot. Save actual RAM/video/mode/death/score transitions; do not claim qualification until executed. Existing original first-stage/second-stage checks retained, replace repeated exploratory Stairs search with pinned replay and third-stage evidence. No score submission, runtime or public activation changes. Detached successor pending V321 qualification; reconcile before publishing. £0.

## 17 December 2026 — Aztec Stairs breakthrough and V321 scoring feedback candidate

- Exact #3346 f613ae122fed639df9fdae52e9d5078bbeb5f405 all six workflow families and independent Codex review passed. Merged 1c1dbb05c7095ab159db134fc3ea40cce10a36d1; push deployment not yet verified at this checkpoint.
- Native job 153975966282 logged level3Qualified=true at 02:08:53 UTC. Original normal input target300/clearance32 timed-cross yielded level3 phase1 at frame13787, score2660, stable25, two losses, no fifth loss, exact cold replay passed. RAM SHA256 2a3f2fde5d7d7b3669f021eb2e1c284368a9e6446703b09fc4343898e01027b7. Artifact 17071722043. Preserve successful-input-trace.json for later-stage qualification. Not full ranked admission.
- V321 candidate retains detached 44e4c8ac3d1da57600dd34395d4d748b94c67a28 six-file implementation: valid not-ranked feedback explicitly accepted; confirmed private best lower/equal outcome differentiated independently from community board, stale/account-switch guards and no duplicate request. Reconcile on merged main, exact cache v321. New regression source not yet executed. Crossfire enabled; Dropzone and Paradroid still disabled pending genuine authenticated hosted acceptance. No production database or activation changes; no manual approval. Zero paid expenditure.

## 17 December 2026 — native trace investigation after #3345

- Exact 28cd86a3 passed all six workflows and Codex re-review; merged fb5563bf878cfe96d9e0e999b62e24d1c0fc44c5; Pages 49953494501 job 153970890271 passed and all four push workflows successful. No runtime flag change.
- Retrieved native artifact 17069419041. In target174/140/48 trace after first death at 8214, reset player x144 and blocks x48/96/160; at 8512 blocks y14/18/22, player x144; ordinary left input moves x128 by 8518 and stays until collision; subsequent deaths 8632/9051/9470/9889 repeat same pattern. This is actual frame evidence, not successful completion. Previous best 1250 remains.
- New evidence-only timed crossing strategy models conservative arrival time and early crossing clearance; three new targets, previous eight routes preserved via --historical. Unit regression covers observed early/late geometry and single-player exclusion. Native qualification still required; no activation.
- Read-only last-24-hour API log aggregate: 14 attempt POSTs and 7 board POSTs HTTP 200, 1 private-best POST HTTP 401; OPTIONS counts excluded. HTTP 200 does not prove an accepted receipt; no response body/account identifiers read. Root cause not established. Genuine authenticated browser acceptance remains required.

## 17 December 2026 — independent acceptance and Aztec native evidence candidate

- V320 remains live, fresh main 6b677e00. Read-only aggregate: Crossfire one public row and one PB, no retained accepted receipts; Dropzone/Paradroid registered and disabled. No individual data inspected and no production writes. Genuine authorized hosted browser acceptance remains outstanding.
- Exact acceptance collector/test blobs 66692ae687ee8f79425e77f5e2f43e82e2784cd2 and f437a584f21be6d41929dbab384b6f81a4d94c83 verified locally using Git hash-object; Node 22 three focused tests passed. Browser runner unexecuted.
- Extend existing offline Aztec Stairs probe with bounded continuous gap escape (including boxed-in fallback); three distinct new routes, exact normal-input cold replay required for success. Old five unsuccessful routes remain reproducible using --historical; latest 1250 result is not level-three qualification. Existing workflow runs only the three new routes rather than repeating all five. Additional policy regression written; execute before claiming native progress. No public runtime, activation or cache changes. No manual score approval or paid expenditure.

## 16 December 2026 — V320 deployed and remaining acceptance

- #3344 exact reviewed head 665f44e9351ea4a9f160bb81f00f8b4304219f4e passed 16/16 workflows, resolved duplicate PB finding; squash main 6b677e0036b398d86ae1f69800bc8ff4620cec9e. Pages run 49931838455 job 153897155037 public-domain release contract passed at 23:30:51 UTC. Individual served Arena asset hashes not separately verified for V320.
- Native Dropzone 280 at frame4566, 25 stable frames, matching video/RAM and simulated receipt. Paradroid native positive/terminal/restart qualified. Aztec 1250 second-stage result, all five lives lost, level3Qualified=false. No claim of hosted acceptance.
- Supabase reviewed #40–42 migrations and #39 disabled Paradroid registration deployed; Crossfire read/intake enabled, Dropzone/Paradroid disabled. Automated rejection and private best storage active. No new accepted live receipt demonstrated. Preserve held activation patch 8d89999b; reconcile with latest main before publishing.
- New optional local hosted acceptance observer and regression source staged; requires normal authenticated browser play, no direct RPCs or credentials exported. It records only aggregate receipt/board/PB evidence, not proof of native input or cross-session persistence. No flags or public runtime changes. Source tests not yet executed. No owner score approval; zero paid expenditure.

## 15 December 2026 — Aztec Challenge and Paradroid visual cabinet candidate

- Master Control register PR #3216 comment 7735198059 allocates this bounded visual release. Run the exact approved hosted CRTs `owner-crt-more-aztec-challenge` and `owner-crt-more-paradroid` through their existing canonical links. V3 handoff SHA-256 `92b9a0485ce9757733359922184cd7340f0a31018c781ad43a553062bbb1bcc0`. Installer dry run and apply succeeded against main `e619ad467bc28f0aff74782f72f75c03ed4df2c2`; all four base and candidate source pins and five addition hashes matched. Both original supplied WebP blobs are unchanged, and public code cache advances to v307.
- The cabinets use a dedicated visual controller with the existing generation and disposal boundary. Qualification command `node --test tests/future-cabinet.test.mjs tests/high-score-arena-auto-mount.test.mjs tests/high-score-arena-preview-integration.test.mjs tests/arena-top5-dropzone-host.test.mjs tests/arena-top5-host.test.mjs` passed 47 tests. Browser geometry, genuine input, cleanup, remote CI, exact-head review, merge and live checks remain release gates.
- Current/final score, stable game-over and restart detection, Aztec player ownership, existing Supabase Top Five and guarded authenticated submissions follow genuine original-CRT evidence. Prepared read-only probe blob `201dade6bbf438bc7dc98948eafa09e91ce383a6`. Keep public ranking and score writes disabled for both new games. Crossfire/Dropzone #3293 already deployed; genuine signed-in Dropzone submission remains outstanding.

## 26 November 2026 — live member acceptance and sign-out candidate

- Production one-address signup created the member, Resend delivered one verification email, and the owner verified it. MariaDB confirmed activation with no unused proof. Secure sign-in redirected to the Sierra CRT emulator, which still showed a signed-in session after a full refresh. Signup, temporary member API and all score release flags were switched back off. No score was submitted.
- The scoped member sign-in page adds an explicit Arena sign-out button. It calls the existing protected logout endpoint only upon user action and reports success only after the identity endpoint returns HTTP 401. No eager API calls or changes to the shared site login. Public code cache advances to v276.
- Local checks: `node --check resources/js/auth/heliohost-score-login.js` and `node --test tests/high-score-arena-sierra-member-login.test.mjs` passed all 10 tests on Node 24.22.3. Exact-head CI and required merge gates, deployed sign-out, and the genuine Crossfire score through moderation and leaderboard retrieval are outstanding. Dropzone follows Crossfire.

## 25 November 2026 — private scoped signup package deployed

- Production database readiness and the actual application grants had already
  passed. The owner received the private Resend delivery check.
- [Backend PR #21](https://github.com/joepentony-dot/ccg-backend-independence/pull/21)
  restricts enrollment rehearsal to a nominated address and passed local
  SQLite enrollment, proof expiry/replay and post-activation authentication.
- [Deployment PR #26](https://github.com/joepentony-dot/ccg-backend-heliohost-deploy/pull/26)
  passed both deployment workflows, was pulled and deployed in Plesk, and the
  one-off gateway task returned `PASS_INERT_RUNTIME_PIN_REFRESH`.
- Member signup, scoring and both boards remain gated. Hosted signup and
  session acceptance, genuine Crossfire intake, approval and durable public
  display remain outstanding. Crossfire is first. Retain the separate
  Dropzone release switches and the shipped mobile LOAD safeguards.

## 18 November 2026 — Mobile Sierra Arena access treatment (unmerged)

- PR #3099 is merged and desktop live normal-load verification is complete: the Sierra CRT search result loads, mounts the empty Arena, and explicitly shows score submissions disabled.
- The coarse-pointer CSS intentionally hid the full panel during immersive touch play. New branch `fix/c64-mobile-arena-access-20261118` adds a playbar ARENA toggle and fixed, dismissible panel so the board is reachable without shifting the screen, fixed touch controls or mobile layout.
- Scope remains visual-only: no Sierra score forensics, auth, HelioHost reads/writes, member submissions or Supabase changes. Real Chromium mobile geometry assertions cover panel open/close and unchanged touch-control bounds.
- Qualification required: exact-head CI, independent review and deployed mobile browser verification.

## 17 November 2026 — OWNER CORRECTION: Sierra Online CRT only (PR #3097, BRANCH ONLY)

- The owner's real mobile emulator search showed four titles. Required visible result when the trusted cartridge manifest is available: **Crossfire (Sierra Online) — CRT** and the distinct **Crossfire - Tron — PRG**, with exact-title **Crossfire — PRG** and **Cross Fire — PRG** suppressed from the displayed library. Archive bytes, original catalogue IDs, deep links and every unrelated game remain preserved; absent or changed verified CRT manifest fails back to original options, not missing games.
- Exact owner manifest CRT: `owner-crt-more-crossfiresierraonline-0c60e852f438`, 65,728 bytes, SHA-256 `0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab`. The opt-in C64 Arena presentation now verifies this metadata plus *loaded bytes* digest before attaching the existing 4:3 frame and EMPTY blue neon ALL-TIME/CHALLENGE panels. The old `archive-02121` special PRG reinsertion/launch path is removed; no Arcade/Tron or plain-name fallback can enable Arena.
- **Security / accuracy caveat:** Atlantis/Pantheon `archive-02121` PRG and Sierra Online CRT are different editions. The real-world PRG RAM HUD and game-over observer, and the independent HelioHost PR #2 pilot schema, are NOT certified for Sierra's CRT. Do not reuse them to claim Sierra scores. CRT preview has no observer, no HelioHost board read, no member handshake and no automatic submission. Future CRT-specific headless game-over/score forensics, independent reviewer and backend edition migration are prerequisites. Existing PRG forensic tests and binary archives stay in source but are disconnected from runtime Arena.
- Targeted source files: `js/ccg-c64/game-catalog.js`, `app.js`, `arena-preview.js`, `arena/arena-game-profiles.mjs`; startup/autoload/profile/preview/catalogue regression tests plus emulator bootstrap URL and public code cache bump to v242. Isolated draft website PR #3097 based on main f66d988507d90be70f73f1529259e3ec6096bbbf; not merged/live as of this checkpoint. Require all exact-head CI, independent review, guarded merge and actual Pages/phone-browser acceptance. Preserve Omega/intro/site catalogue and PR #3095 generated work.

# CCG — HIGH SCORE ARENA: Crossfire PRG Pilot

## Status — 16 November 2026

**Pilot scope is strictly Crossfire (C64 PRG), not every C64 game.** This isolated source branch contains an exact-PRG integrity checker, a synthetic-data RAM candidate analyser and a read-only headless C64 gameplay probe. It does not enable scoring, use production Supabase, change the live emulator, or alter site appearance.

The owner requests (1) an all-time leaderboard for the exact Crossfire edition, (2) limited-time challenges in parallel, and (3) a Crossfire-specific gameplay overlay that switches automatically at game launch and displays current leaderboard ranks and scores using blue neon, pinball-style numerals. The supplied Crossfire-themed art frame and blue LED numeric display are visual references. Preserve an unobstructed, correctly proportioned 4:3 emulated gameplay display; rank and score must not conceal game content. Avoid deliberate flashes/strobes. No generated or fabricated leaderboard data.

## Verified catalogue facts

Source `emulator/c64/media/prg-archive/catalog.json`, read from main on 16 November 2026:

- `archive-02121`: **Crossfire**, `prg`
- Pack: `emulator/c64/media/prg-archive/pack-10.bin`
- Record range: byte offset **208062**, length **23637**
- Exact extracted PRG SHA-256: `ddc3ab84c98fc065fd39e69bfe68b7ee6de38ebab4b51b607bbcea64cad570a9`
- Distinct adjacent game: `archive-02122`, **Crossfire - Tron**, `prg`, not eligible for this leaderboard.

The pack bytes are binary, and connector text reads could not retrieve them as usable UTF-8. **The PRG bytes, memory score location, score encoding and game-over indicator have not yet been verified in a running emulator.** `scripts/high-score-arena/inspect-crossfire-prg.mjs` provides an independent read-only checksum and PRG-header gate on a checked-out repository containing the existing approved binary pack. Do not claim this gate has passed until its actual output has been obtained.

## Existing emulator integration points

- `js/ccg-c64/app.js` retains `activeLibraryEntryId`, `currentSessionGame`, the game-load paths and its normal RAF loop.
- `js/ccg-c64/core/machine.js` exposes `C64Machine.mem`; `core/memory.js` implements `ram` and non-side-effect memory peeks.
- Use the exact selected catalogue **ID and verified media digest**, not merely a game title, to engage challenge mode.
- Isolate new score observations from ordinary game play. Do not scan all 64KB on every frame, and avoid any extra network work when Crossfire is not active.
- Game Vault snapshots, power cycling, resets, disk/tape load, controller updates, warp and user-loaded files must retain established behaviour.

## Delivery stages

1. **PRG identity**: execute forensic checker against checked-out pack; verify whole-pack and entry checksums, load address and byte bounds.
2. **Empirical score investigation**: run the exact game in the website's C64 emulator, capture controlled before/after RAM observations at several known on-screen scores, identify the real score encoding, and demonstrate a reliable fresh-run/game-over boundary. Test restarts and corrupted/edited data. Do not invent score offsets.
3. **Crossfire-only observer**: fail closed if media or runtime state changes; detect a single qualified final score without interfering with game execution. Preserve full-file code-change discipline.
4. **Backend**: separate per-game high-score schema and score-event audit with authenticated users, reasonable submissions-per-session, server-side validation and score moderation. Reuse account infrastructure carefully, not the unrelated CCQ scoring rules. Distinguish verified versus unverified scores and document client-side anti-cheat limits.
5. **Overlay**: adapt supplied original Crossfire-themed frame as a challenge-only presentation and render read-only live leaderboard data in blue neon pinball digits. Do not overlay leaderboard content on top of the emulator picture. Include loading/offline states, mobile rendering and an accessible text equivalent.
6. **Acceptance**: run actual C64 game + scoring behaviour and leaderboard persistence, check false positives, game changes, reset/save-state integrity, then the required emulator browser, auth/RLS, PWA/cache, safety, performance/Lighthouse and other applicable CI. Seek independent review and use guarded PR merge. Production deployment and score validity are NOT established by this branch.

## Repository boundaries

Read `AGENTS.md`, `docs/AI-CONTINUATION-STATE.md`, `docs/ai-work/browser-c64-emulator.md`, and `docs/LIGHTHOUSE-PERFORMANCE-PROTOCOL.md` before changing runtime/web files. No updates to other PRG entries, the game pack or catalogue, `games/games.json`, protected intro files, website header, existing sitewide CSS or active unrelated workstreams. This first branch touches source inspection only.

## Current blocker

Automated score capture cannot be certified without the exact Crossfire binary executed in a suitable emulator runtime and reproducible on-screen scoring examples. PRG existence alone does not establish a usable memory address or end-of-game trigger. Keep challenge and submission services disabled until this evidence is obtained.

## 16 November 2026 — first-pass forensic test evidence

- Existing exact-source PRG forensic workflow **passed** at head `2c4aa46e0c27122d603da10b9d9ad091be12fe58`, GitHub Actions run `43911950805`, job `133455889725`. The actual job log reported `Crossfire PRG forensic gate passed: archive-02121 0x0801`. The other four observed workflow groups on that head also succeeded. This establishes pack/PRG identity and load address only, **not** a valid score memory offset or game-over detector.
- Added `scripts/high-score-arena/analyse-crossfire-score-ram.mjs` for **offline, read-only, provisional RAM candidate** analysis. It requires four full 64KB captures from the exact Crossfire media digest with at least three distinct human-observed displayed scores, including zero. It checks possible little/big-endian binary values, packed BCD and decimal ASCII, and reports only addresses whose contents match all samples. It does not connect to a running emulator, infer actual addresses from fabricated data or certify score verification.
- Added `tests/high-score-arena-crossfire-ram-analysis.test.mjs` with **four local passing Node 22 tests** using deliberately synthetic memory solely to exercise encodings and fail-closed media/length/lifecycle handling. These synthetic addresses must NEVER be mistaken for real Crossfire addresses. Integrated source syntax and the test file into the existing scoped forensic CI workflow. The newly updated head must pass GitHub Actions before this extension is qualified.
- Remaining empirical gate: obtain controlled screenshots plus same-frame full-memory captures during real Crossfire gameplay for several known scores and game-over/restart states. Validate candidates independently, then proceed to score submission, persistence, and overlay implementation as separate reviewed stages. No production website/runtime/backend or public leaderboard changes in this branch.


## 16 November 2026 — real Crossfire runtime and edition correction

- Headless probe script `scripts/high-score-arena/probe-crossfire-boot.mjs` and isolated `.github/workflows/crossfire-headless-probe.yml` were added on draft PR #3089. They run the actual 23,637-byte approved packed PRG using the repository's original C64 firmware and unchanged C64Machine, record CPU/RAM/video hashes, and save short-retention 384×272 PNG and raw 64KB RAM evidence artifacts. The original `emulator/c64/` runtime and user-loaded media remain untouched.
- CI run `43918075223` passed: genuine C64 BASIC reached READY after 115 PAL frames; exact Crossfire PRG checksum and real boot were verified. Subsequent headless run IDs `43918580418`, `43918921251`, `43919333853`, `43919700192`, `43920193713`, `43920557675`, `43921236380`, `43921796904` passed their scoped probe jobs. These are HEADLESS EMULATOR diagnostics, not human gameplay acceptance or scoring validation. Broader PR checks and independent reviews remain separate.
- The source file is a **trained/cracked archive edition**, not an untouched retail executable. Captured screens show an FBR 2001 intro, a Doughnut Cracking Service scroller and an Atlantis credit/trainer menu. No trainer was intentionally enabled by the probe.
- Game identification is **Crossfire from Pantheon Software, published by Atlantis Software**, NOT the different 1983 Sierra On-Line Crossfire. The authentic captured title screen shows the Pantheon/Atlantis credit, `F3... ENTER NAME`, `FIRE TO PLAY`, and an in-game top-five `Chicago Cops` record panel. Independent public records: Centre for Computing History (https://www.computinghistory.org.uk/det/33047/Crossfire/) and MobyGames (https://www.mobygames.com/game/69691/crossfire/) describe the Atlantis/Pantheon C64 title as 1989, whereas Lemon64 (https://www.lemon64.com/game/crossfire-atlantis-software) currently uses 1991. Preserve the edition distinction and do not automatically transfer Sierra controls or claims.
- Verified progression through the archived edition's menus: Space exits the second intro; `Endless lives?` -> `N`; `Endless time?` -> `N`; `Starting level (1-9)?` -> `1`; then `FIRE TO PLAY` at the game title. Recorded screenshots reached `LEVEL 1 / DOWNTOWN CHICAGO`, a numerically rendered HUD, an active street scene and a return to the level screen after losing a life. The no-cheat sequence must be revalidated for any leaderboard-eligible run.
- The rendered HUD has a visible score field, but **no controlled positive score change and corresponding RAM address / encoding have been validated**, and the game-over completion signal is unknown. Do not infer those from the screenshot, timestamp, altered RAM hash or fabricated tests. Do not post leaderboard scores or enable the neon overlay without genuine authenticated leaderboard data.
- Source branch head after the latest gameplay diagnostic: `73226c9a91ed1470bd6d8bd00d2a4b3baedfd4f0` before this documentation update. PR #3089 remains DRAFT, unmerged and non-production. No game pack, runtime, public website assets, profile data or Supabase changes were made.

### Next empirical gate

Use repeatable active gameplay with the exact no-cheat launch route to produce at least four same-frame screen + full-RAM observations with a zero-score baseline and at least two distinct positive visible scores, then validate real memory candidates and a reliable final-life/game-over boundary. A trained binary and client-controlled emulator memory mean anti-cheat limits must be documented; consider a separately verified untrained edition for competitive scores rather than pretending N key presses are tamper-proof.

## 16 November 2026 — first real positive score evidence and decoder

- Original C64Machine gameplay test `43929867793` / job `133519085893` passed on `0e9abab0` and produced four same-origin experiments from a single restored Level 1 no-trainer state. Before firing, the numeric HUD showed six zeros. Separate lower-left and lower-right shots at the mob windows each produced a visibly changed target and **000775** displayed score. The paired 64KB RAM captures show both reproducible score transitions; upper-left shots did NOT increase the score.
- On the observed active-game screen, VIC screen RAM begins at `$7400`; the six digits are stored as 12 adjacent tile codes at `$7443`–`$744e`. The zero digit is `$04,$05`; the observed 7 digit is `$20,$21`; the observed 5 digit is `$18,$19`. The identical values recurred on both lower-window shots. This is evidence of **readable HUD score glyphs**, not yet evidence of a hidden internal score variable or reliable game-over boundary.
- Added `scripts/high-score-arena/read-crossfire-screen-score.mjs`, a **read-only, fail-closed diagnostic** for the exact observed HUD layout. It makes no account/network calls. Added real-capture `tests/high-score-arena-crossfire-screen-score.test.mjs` (zero, 775 on both independent shots, invalid-screen rejects) and added it to existing forensic CI. Integrated provisional score logging into the headless script.
- **Scope limit:** observed digits 0, 5 and 7 have direct runtime evidence. Other digits are inferred from the tile-code progression and require actual positive-score validation; phase detection, life count and final score submission remain UNVERIFIED. The read-only decoder must never be used as an authenticated leaderboard submission contract on its own. The archived cracked/trained PRG still creates a fairness risk despite choosing normal options.
- No changes to game media, live C64 launcher, Supabase, public overlays or other game titles; PR #3089 stays a DRAFT. The new tree needs fresh exact-head GitHub Actions and independent review.

## 16 November 2026 — exact cumulative scoring and game-over evidence

- Controlled headless run \`43937476289\` / job \`133545758198\` used the exact, no-trainer Crossfire PRG and proved three positive scores on separate lives: **775**, **1550**, **2325**. The HUD life digit changed **2 → 1 → 0**, and the score persisted through life-loss transitions. A HUD count of 0 marks the **last playable life**, not game over.
- The third death replaced the HUD with the actual memorial/grave artwork ("HE WAS A GREAT COP"), still present 650 frames later; the old score was no longer visibly rendered. The last observed gameplay score was 2325.
- Fixed-delay zero-score route in \`43938806727\` did not reach game over; revised lives-counter route \`43939600523\` proved that a single-frame HUD disappearance can occur while still playing — **never** infer game over merely from missing HUD. The final version \`43940211417\` / job \`133555418817\` required the **same 80-byte grave screen pattern for 20 consecutive frames** and reproduced the identical artwork after a score-0, three-life game. The actual title screen has a different pattern.
- Added a **diagnostic-only** run observer that reads current score and lives, requires a fresh 0-score / 2-lives start, observes 1 then 0 lives, and emits a **single** candidate after a sustained final grave screen. Added real capture fixtures for 0, 775, 1550, 2325, all lives, title and both grave outcomes, plus invalid-session, wrong-game, transient-frame and duplicate-report tests. Headless probe now asserts final 2325 using this observer during actual emulation; it cannot send data to a backend.
- **Remaining acceptance:** an untrained and unchanged edition / anti-cheat eligibility, actual account and RLS design, server-side score integrity, moderation, no save-state cheating, reliable browser/game resets, 4:3 overlay with live Supabase data, gameplay/review/browser qualification. The client-only observer is NOT evidence of tamper-proof submissions. Do not activate public scoring or deploy based on this alone.


## 16 November 2026 — isolated leaderboard schema and Postgres security contract

- Existing CCG Supabase project was inspected **read-only**. \`public.profiles\` supports member accounts and existing \`ccq_weekly_attempts\` / \`ccq_weekly_leaderboard\` provide a separate score model. None were altered; no High Score Arena tables exist in production.
- Staged \`scripts/high-score-arena/sql/crossfire-arena-schema-candidate.sql\` inside the **existing draft PR #3089**. It is deliberately **NOT** a versioned Supabase migration and has **NOT** been applied to production. The Supabase CLI is not installed in the available local runtime, and the attempted \`npx supabase --version\` timed out; formal migration generation must follow a reviewed CLI/database process after eligibility and API checks.
- Seven new table candidates have been designed: exact media-identity \`ccg_arena_games\`, schedule-bounded \`ccg_arena_challenges\`, private \`ccg_arena_attempts\`, private \`ccg_arena_personal_bests\`, public \`ccg_arena_alltime_public\`, private \`ccg_arena_challenge_bests\`, and public \`ccg_arena_challenge_public\`. All seven enable RLS. Browser roles can only **SELECT** the safe public tables; they have **zero** read/write grants on attempts and private bests. Server-only writes are reserved for \`service_role\`.
- The public best-score projections store only a public display name, score, game/challenge IDs and dates, not user IDs, emails, review evidence or session secrets. Composite FKs bind a private best to the original account+game attempt; public results follow the corresponding private best. Crossfire \`archive-02121\` is seeded with the exact verified PRG digest, but \`status='pilot'\` hides it and all linked rankings. Challenges remain hidden until publication; retiring a game hides its scores without deleting evidence.
- Added \`tests/high-score-arena-postgres-contract.sql\` and isolated \`.github/workflows/high-score-arena-postgres-contract.yml\`. GitHub Actions run **43974322449**, on commit \`4bb0924cd7d29ff6119118b4ac7dba7a04501231\`, passed in an **ephemeral PostgreSQL 17 Docker service**, verifying schema execution, seven RLS tables, browser write denials, private attempt read denials, pilot invisibility, public-only publication and retired-game visibility gating.
- **No user scores have been accepted.** This is a secure schema *candidate* for later review, not a server scoring endpoint or a live leaderboard. There is no anti-cheat authentication yet: forged/browser-manipulated scores, trained PRGs, snapshot restores and unfair challenge attempts must remain blocked until an independently reviewed server-based eligibility and moderation flow exists. Do not mark public scoring LIVE.
- Next work: add a read-only response contract/future Edge API for the public projections, then a separately secured challenge attempt/score-validation service. Once approved, create a real Supabase migration through the current CLI and stage/deploy safely. The owner-supplied original Crossfire frame/blue neon score reference may be used in a **separate, nonproduction overlay preview**; protect the 4:3 game viewport and avoid fabricated real scores.


## 17 November 2026 — shared read-only leaderboard, per-game reuse and responsive preview

- Crossfire remains the **only verified and registered C64 pilot**; the owner's intent is to finish it fully, then reuse the resulting architecture for additional *individually verified* games. Reuse leaderboard logic and layout, not unverified memory offsets or Crossfire's artwork.
- Added \`supabase/functions/ccg-arena-leaderboard/contract.mjs\` and \`index.ts\` as a **non-deployed read-only API candidate**. It queries only the public RLS-protected game registry, challenge selection and approved score projections through the **public Supabase key**, never the service-role secret. It has strict game/challenge selectors, same-origin CCG CORS, bounded request bodies, five-record maximum and empty/error states. It never reads private attempts or accepts score submissions. \`tests/high-score-arena-read-contract.test.mjs\` verifies input rejection, public-only fields, score bounds and unavailable/pilot states.
- Added \`scripts/high-score-arena/arena-game-profiles.mjs\` and genuine-media \`tests/high-score-arena-game-profiles.test.mjs\`: the only supported entry is Atlantis/Pantheon Crossfire PRG (\`archive-02121\`, exact SHA and 23,637 bytes), using its own read-only observer; \`archive-02122\` Crossfire – Tron and other titles cannot inherit it. **\`publicSubmissionEnabled:false\`** remains enforced. \`docs/ai-work/high-score-arena-game-integration-template.md\` defines the verification gates, edition and game-specific skin obligations for the next game.
- Added inert reusable **blue seven-segment leaderboard renderer** and scoped CSS, plus tests of 000000 / 000775 / 001550 / 002325 formatting, backend game/challenge identity validation, no invented records and private-field exclusion. The first placement under \`js/\` and \`resources/css/\` triggered the expected Public Code Cache guard: **run 43985669675 FAILED** because cached public source changed without a service-worker namespace increment. Instead of bumping the live cache for unused code, moved both files to \`scripts/high-score-arena/view/\` and updated tests/CI in **\`e8ed1b46\`**. They are now **non-public, unreferenced, isolated development assets**; do not reintroduce public paths until integration qualifies, at which point perform the normal cache/version bump.
- Existing user-supplied Crossfire artwork and prototype were inspected in local Chromium at 1600×900 and 390×844. The original desktop render (643×482 4:3 game, ~220×510 blue board) was sound; mobile shrank the board to ~60px wide, which was not usable. Created a **separate** full-file \`CCG_Crossfire_Challenge_Overlay_V2_RESPONSIVE.html\` in the High Score Arena Library. Desktop frame and gameplay/board geometry are unchanged; mobile uses a 374×280.5 game and 374px-wide readable leaderboard underneath. Confirmed in actual local Chromium at both sizes with five empty slots, zero horizontal page overflow and working All-Time/Challenge tabs. The original Library prototype was **not overwritten**. V2 is **standalone and NOT live**; no actual emulator feed or database connection.
- Supabase \`public\` tables were inspected read-only. **No production schema or account records changed**; the seven-table SQL draft remains undeployed. A real server admission / moderation layer, anti-cheat eligibility, source-art packaging, existing account auth, original emulator browser lifecycle, Lighthouse and independent review are required before any public launch.
- Draft PR **#3089** is still unmerged. Last source head before this documentation commit: \`e8ed1b46301edaee51e37d6cbfafff309351ab40\`; full exact-head CI must pass after the latest work. No new PRs or implementation workstreams, no game packs modified, no live launch.


## 17 November 2026 — opt-in C64 launcher Crossfire pilot, on existing draft #3089

- Work continued **on the existing draft PR #3089**, branch \`feature/high-score-arena-crossfire-prg-forensics-20261116\`, from fresh main \`b85d1876267cc241cbe4f742f2529ccfc18ec3fb\` (no main drift at start). The opt-in pilot is now **wired into the real C64 launcher source** \`js/ccg-c64/app.js\` behind URL query \`?ccg_arena_preview=crossfire\`. Without that explicit query, the new module and CSS do not load, and other games are unchanged.
- A successful library launch of the **exact** \`archive-02121\` PRG may load \`js/ccg-c64/arena-preview.js\`. The module independently checks the actual loaded 23,637-byte program SHA-256 against \`ddc3ab84c98fc065fd39e69bfe68b7ee6de38ebab4b51b607bbcea64cad570a9\` in addition to catalogue identity; Crossfire–Tron, D64 and other media fail closed. The preview observes actual PAL frames via the existing Crossfire diagnostic observer, but **never submits or stores a score**.
- The interface uses the inert blue seven-segment renderer from \`scripts/high-score-arena/view/arena-board.mjs\` and on-demand CSS \`resources/css/ccg-high-score-arena-preview.css\` (which imports the scoped board CSS). Displays five empty slots until there are approved backend records, All-Time/Challenge toggles, and a separately labelled local diagnostic score that is **NOT** a ranked result. No Supabase calls, personal data or public submission endpoints.
- Reset, power off, changing media, Game Vault restore and pagehide explicitly dispose the observer and panel. The C64 engine, original PRG/media, cartridge/disk/tape routing, catalogue, intro and other live site assets are untouched. The opt-in panel currently appears **below** the existing emulator picture, not as the final user-supplied Crossfire artwork. The responsive, art-framed standalone V2 is preserved in the project Library; its original 1672×941 transparent artwork was extracted into a separate lossless WebP for later reviewed integration. This asset is not in the GitHub PR yet.
- Public Code Cache was legitimately bumped from \`2026-11-12-public-code-v234\` to \`2026-11-17-public-code-v235\` because real public launcher code changed. An earlier \`-arena-preview\` suffix failed the archive directory Site Safety regex; it was removed without weakening any check. The source regression in \`tests/high-score-arena-preview-integration.test.mjs\` and \`.github/workflows/high-score-arena-read-contract.yml\` checks exact media, wrong game, SHA mismatch, full five-rank DOM mount, tabs, disposal and no score writes.
- Two test corrections were made: a mistaken escaped regular expression in the first test caused syntax failure, then the test exposed a real empty-challenge state missing \`challengeSlug:null\` in the preview module, which was fixed. Source head after corrections is **\`823a752fc695ec856de17b1471bae3f5c9d404bf\`** before this documentation commit. On that head, the dedicated Arena read/preview contract, code cache, PostgreSQL, Crossfire forensic, C64 catalogue, first paint, PWA and Lighthouse contract groups had passed; the broader browser/safety/headless and other full-site workflows were still in progress at last check. **Do not claim total CI green.**
- Remaining: full actual Chromium validation of the opted-in and normal launch, mobile/fullscreen/CRT/game controls, deployable original Crossfire artwork and performance, existing member authentication, a reviewed Supabase migration, secure server-side eligibility/moderation and untrained/fair-game admission. The local observer is **not anti-cheat**; browser memory, trainer options and save states make unreviewed automatic rankings unsafe. No merge, live database change, user-visible release or accepted public scores.

## 17 November 2026 — HELIOHOST BACKEND TARGET CORRECTION

**Owner decision:** High Score Arena must use the independent **HelioHost PHP 8.5 / MariaDB 12.3** backend, NOT Supabase. Source-of-truth backend repository is `joepentony-dot/ccg-backend-independence`. New **draft backend PR #2** (`feature/high-score-arena-crossfire-heliohost-pilot-20261117`) contains a separate MariaDB pilot schema, PHP score-attempt service and private-only pending-review ranking model; its focused PHP source CI passed. The live HelioHost release repo `joepentony-dot/ccg-backend-heliohost-deploy` and staging MariaDB `ccgbackend_stage` remain untouched.

Earlier Arena-specific **Supabase Edge read/submit functions, PostgreSQL schema and related CI fixtures are withdrawn from this unmerged website PR**, not deployed, to prevent accidental investment in the outgoing backend. No existing live site Supabase dependencies were changed; the site still needs them until migration acceptance. New non-public `scripts/high-score-arena/client/heliohost-attempt.mjs` is **disabled by default** and defines a future cookie+CSRF-protected same-origin-account API call to `https://api.cheekycommodoregamer.co.uk/v1/arena/crossfire/attempt`. It submits the real observer's terminal diagnostic automatically, never a manually entered score; receives **pending-review** only and cannot post public rankings. The route does **not exist yet** and the existing emulator does **not import the transport**. A guarded Node contract test validates no network when disabled, exact payload, one-time finish and cancellation.

The existing Crossfire local score observer and opt-in neon preview remain intact on website PR #3089. A production route, completed member authentication migration, MariaDB installation, approved score admission, anti-cheat and independent browser testing remain release gates. Source commit on website branch before this change: `301614e89b8e5045f9da6615c680cca0665699bf`. No merges or live deployments authorised or performed.

## 17 November 2026 — Original artwork in the browser emulator

The checksum-verified opt-in preview applies the original WebP as a responsive frame around the existing 4:3 canvas on desktop. The scoreboard sits below the stage and retains both all-time and challenge modes. Desktop fullscreen and immersive touch play retain their native stage geometry. The preview removes its frame and panel when disposed. Public code cache is v238.

All 48 Arena Node tests and the local exact-PRG forensic and headless gameplay probes passed. The real headless run emitted a 2,325-point candidate after 20 grave frames and a separate zero-score run also reached the final grave state. The existing Chromium qualification test now starts the actual archive entry with and without the preview and checks artwork alignment and challenge selection. The work container could not launch Chromium because socket creation was denied, so rendered acceptance is pending GitHub CI.

## 17 November 2026 — Select the exact archived edition

Chromium run 43999548038 found that the normal library suppresses the Crossfire archive PRG because BLAST already contains a different PRG under the same title. An exact opted-in Arena deep link now selects the archive entry after catalogue verification, while the ordinary BLAST launch keeps its existing path. Browser qualification exercises both editions.

## 17 November 2026 — Pages packaging review fix

The real Chromium launch passed at 4038a0df, but review found that its repository-root fixture still served browser imports from scripts/, which Pages removes. The Arena browser modules and board CSS now live under js/ccg-c64/arena/. The Chromium fixture rejects scripts/, tests/ and docs/ URLs. The 54 targeted Node tests passed, and rendered acceptance must run again at the new head. The separate navigation audit failed twice while opening the More menu, at different viewport widths.


## 17 November 2026 — Member handshake lifetime

If the emulator changes media or resets while verifying the PRG, the obsolete launch exits before requesting a member session. A launch invalidated during an existing handshake also exits before attaching the board or frame. The new regression reproduced one stale session request on the previous revision and passed after the fix. All 70 targeted Arena and navigation Node tests passed. Public code cache advances to v241. The desktop More browser audit failure still requires browser qualification.


## 18 November 2026 — Sierra CRT Arena auto-mount candidate (source branch)

- Owner confirmed that the High Score Arena must appear when the user **normally loads** the Sierra Online Crossfire CRT; a special `ccg_arena_preview` URL is not acceptable for normal play. The existing catalogue route already pins ID, format, byte length and SHA-256; the LOAD path verifies actual cartridge bytes before queueing, and the visual module independently verifies them again.
- This targeted change removes only the URL preview gate, so a successful ordinary LOAD of the exact verified Sierra CRT automatically mounts the original frame and five-slot blue neon board. All other games, including Crossfire – Tron, retain their normal emulator behaviour with no Arena imports. Existing reset/media-change/Game Vault cancellation remains intact. The visual board remains explicitly **unranked/empty** until Sierra-specific score/game-over forensics, proper independent member identity, verified PHP/MariaDB backend, moderation and security release acceptance are complete. Never transfer Atlantis/Pantheon PRG RAM offsets or leaderboard records to Sierra.
- New executable synthetic actual-LOAD harness tests automatic mount, wrong edition, wrong digest and unsuccessful queue. Public code cache advances to v243; emulator bootstrap and lazy visual imports are versioned. The game media, owner site catalogue, Omega intro, protected page templates and backend are unchanged. This is an **unmerged** candidate until its exact-head CI, independently reviewed PR and live browser confirmation.

## 18 November 2026 — Mobile Arena F1 instruction (PR #3103)

- After owner observed the Sierra CRT Arena on desktop but not mobile, PR #3103 added an immersive-play ARENA/CLOSE ARENA toggle while preserving the existing fixed joystick/gameplay and 320/360/390px narrow controls. This branch now also adds a visible `PRESS F1 TO START` instruction to the Arena panel, styles it consistently on mobile and desktop, and asserts its presence in the existing DOM regression.
- Updated versioned lazy Arena CSS, emulator app/bootstrap, the C64 HTML entry and public code cache v245 so the revised display is not held behind old browser service-worker assets.
- This PR remains VISUAL AND READ-ONLY: no score detection, member handshake, public board retrieval, or submission. Concurrent independent draft #3105 researches real Sierra CRT screen score memory and game-over conditions. The two branches must be reconciled on current main before any later score activation, without transferring Atlantis/Pantheon PRG backend records.
- The amended PR #3103 head requires fresh exact-head CI and independent review of both the narrow mobile controls and F1 display, followed by guarded merge and a deployed phone-browser acceptance test before claiming it live.


## 18 November 2026 — Sierra CRT live LOCAL score, dependent follow-up

- Owner wants score read automatically and eventually admitted to authenticated HelioHost rankings. Forensic research PR #3105 produced two actual 000010 score captures with matching high score on original Sierra CRT, Actions run 44340060196: joystick up+fire at 59 frames and left+fire at 26 frames. Media SHA256 0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab. Early zero-score tests pressed F1 during SierraVision credits and thus missed the player start.
- This isolated follow-up branch feature/sierra-crt-live-local-score-20261118 is based on mobile/F1 PR #3103 head 21793b6db2978264fcddd71815b373159dca41f0. It adds the Sierra-only real VIC screen glyph decoder as a lazy browser module; the verified media Arena PAL-frame callback displays only a LOCAL, UNVERIFIED score, and never sends network traffic or inserts ranked records. All other games, particularly Crossfire - Tron and Atlantis/Pantheon PRG, are excluded.
- New browser-UI regression checks actual captured 000000/000010 RAM display strips, invalid memory refusal, empty ranks and session invalidate/dispose. Service-worker code cache advances to v246 and versioned C64 entry/bootstrap/lazy import.
- This does not establish end-of-run validity or allow public scores. Dependency: PR #3103 requires complete exact-head CI, independently resolved narrow-screen finding, guarded merge and actual phone-browser deployment acceptance; then reconcile/retarget this dependent PR onto current main. This branch separately requires its own exact-head CI and independent review. Draft forensic PR #3105 game-over heuristics and Atlantis/Pantheon-specific backend PR #2 must NOT be imported as an approved Sierra score-submission route. Backend identity, game-over and moderation qualification remain outstanding.


## 18 November 2026 — Sierra one-click shareable start link

- The C64 emulator ALREADY supports a game-link `?game=...&autoplay=1` with one-time SHA-verification and cartridge mounting. New optional `&start=1` extends that only for the exact Sierra Online Crossfire CRT, not all games.
- **Future public URL, only once deployed:** `https://www.cheekycommodoregamer.co.uk/emulator/c64/?game=owner-crt-more-crossfiresierraonline-0c60e852f438&autoplay=1&start=1`. The link opens the existing emulator, verifies and loads the 65,728-byte cartridge (SHA-256 `0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab`), detects 25 stable genuine game-over PAL frames, then presses/releases C64 F1 once. For the 4-second emulator warp and first-time firmware setup, it waits for the normal emulator loading path. Manual input always has precedence.
- A pure lazy-module guards the exact one-click query string including duplicate selectors, wrong CRT IDs and missing autoplay. An F1 controller uses emulated-frame timing, 2000-frame maximum wait, 8-frame key hold and cancellation on manual key, media change, reset, disposal, or invalidated machine generation. The request is consumed **once per page navigation** after a successful Sierra mount: a subsequent user-driven LOAD on the same page cannot silently re-press F1. Public code cache v248. No generic keyboard injection, homepage structure changes, network access or scoreboard writes.
- The eventual homepage, Crossfire game page or campaign can use a simple `Play Crossfire` anchor to that exact URL. Leave the Omega homepage and templates unchanged for now. Existing legacy `?game=` and `?autoplay=1` links for all other C64 games remain as before.
- Added original-CRT 170/150-point run histories and non-submittable local game-over observer, with physical/mobile F1 support and independent regression tests. The result remains a local diagnostic, NOT a public ranked submission.
- Prerequisite: PR #3103 mobile Arena/F1 must complete independent review and deploy first. Dependent PR #3106 must complete its own full exact-head CI/browser acceptance and be retargeted to main when the dependency merges. Do not claim this URL already auto-presses F1 on the live site before the feature is released.

## 18 November 2026 — Sierra HelioHost pending-score client (future, not active)

- Future Sierra-specific HelioHost PHP/MariaDB server source is backend draft PR #9 stacked on backend PR #2; unrelated Atlantis game key, media identity and API paths must not be reused.
- This **stacked, source-only website branch** adds `arena/client/sierra-heliohost-attempt.mjs` (exact SHA-256 media contract, member `/v1/member/me` and CSRF handshake, Origin/CORS-safe pending start/finish/cancel with one-use nonce and in-flight reset cancellation) and `arena/client/sierra-heliohost-board.mjs` (approved-only public GET model with strict Sierra game key). It remains unimported by production emulator: there is no score POST, member call or board GET added to runtime.
- Exact game key: `c64-crossfire-sierra-online`; CRT entry `owner-crt-more-crossfiresierraonline-0c60e852f438`; 65,728 bytes; SHA `0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab`. All score diagnostics must remain labelled `unverified-client-session`, pending owner-reviewed admission.
- New JS tests verify no network when disabled, exact media differentiation from `c64-crossfire-atlantis`/Tron, signed-in member handshake, CSRF header, one-use pending finish (170 and 150 representative data), late nonce cancellation after reset, malformed inputs and approved-only public projection. Existing Atlantis tests remain unchanged.
- Release requires website mobile PR #3103, score and one-click PR #3106, and backend PRs #2/#9 passing CI plus independent security review, encrypted backup/restore and HelioHost authenticated staging acceptance. Public game/score writes and live account migration are NOT authorised by simply merging this source-only branch.

## 18 November 2026 — Opt-in Sierra CRT automatic score submission wiring

- Owner requested score submission through HelioHost. The verified 65,728-byte Sierra CRT already has one-click loading, real RAM score, F1 start and 25-frame game-over detector on main; independent Sierra HelioHost member/client source is also on main, but was previously not connected.
- New website branch `feature/sierra-heliohost-score-submit-opt-in-20261118` adds a user-intent-gated browser bridge (`js/ccg-c64/arena/client/sierra-browser-score-bridge.mjs`) and integrates it into the verified Sierra-only Arena. The URL opt-in is `https://www.cheekycommodoregamer.co.uk/emulator/c64/?game=owner-crt-more-crossfiresierraonline-0c60e852f438&autoplay=1&start=1&scores=1`. Ineligible editions, wrong origin, missing opt-in or duplicate selectors never start a HelioHost score request.
- The bridge obtains the member session and CSRF token from the independent API, then requests a server nonce at the first authentic 000000 gameplay frame after deliberate F1. After 25 real stable GAME OVER frames, it sends the unverified final score **once** via the Sierra-only endpoint. Only a successful validated server `pending-review` acknowledgement changes the UI to `SCORE ... RECEIVED · PENDING REVIEW`. The local-score display still works offline or unauthenticated, and no client score ever appears directly on a public leaderboard. Score data is edition-bound; Atlantis/Pantheon PRG and Crossfire-Tron remain excluded.
- This is **opt-in source integration only**: no HelioHost release flags, production member login, hosted MariaDB schema, authenticated migration or public write routes are activated by merging this branch. Backend PR #2 and stacked Sierra PR #9 are still unmerged and require secure staged acceptance, independent security review and operator activation. The Sierra database row remains pilot until separately qualified.
- Tests exercise allowed/denied URL, wrong origin, disabled host/member auth, real F1-to-000170 screen flow with mocked authenticated HelioHost receipts, missing server ACK, reset/cancellation and non-mutation of unrelated leaderboards. C64 website PWA code cache advances to v249.
- When backend activation and site sign-in are complete, the opt-in link will enable automatic submission to a **private pending-review queue**, not automatic placement in global rankings. Repeat games currently require a page reload for a fresh authenticated nonce. Full mobile/desktop gameplay and live verified-member acceptance are still required before making this the default.

## 18 November 2026 — PR #3108 mobile layout and sign-in fallback

- Reconciled with main's Nightbreed catalogue correction. Keep the existing Sierra branch and independent release gates.
- The old fixed expanded Arena overlapped the screen and touch deck. Compact and expanded panels now occupy a separate row above the touch controls in portrait and sit beside the game in landscape. The stage sizes the 4:3 display to the remaining room, and the leaderboard scrolls within its own bounds. The existing Chromium test exercises the pinned mobile autoplay route and measures all four Arena/zoom states at 320, 360 and 390px in both orientations.
- The standalone HelioHost login has no native credential fields for fallback serialization and remains disabled unless its script sets up the API handler. Removed analytics from this credential page and advanced the public cache to v251.
- Browser acceptance depends on the new CI run because this shell cannot start Chromium. The physical Android and full HelioHost receipt, private moderation and ranking checks remain outstanding.

- First rendered CI run reached real Sierra mobile play and found the shared inline native-PAL width could distort the 4:3 picture with the board open at 320px. Sierra now limits both dimensions to the stage and uses a scoped width override. Cache advances to v252 for the correction. The acceptance test still checks every layout state and now reports the picture and stage dimensions on failure.

- Independent review identified that a six-digit HUD also appears in attract mode. The rendered acceptance now requires the real local observer to reach running and the one-shot F1 controller to finish its key release. The DOM attributes mirror those states only on transitions. Cache v253.

- Rendered Chromium passed the narrow portrait cases and 680×320, then caught the desktop loading instructions taking over the mobile landscape grid above 760px. Hide that duplicated loading help only in Sierra immersive landscape. Capture the rendered desktop and mobile layouts in the existing Chromium job. Cache v254.

- Chromium passed all six geometries, but its saved screenshots exposed the emulator header and site navigation painted on top of the landscape playbar. Suppressed those two rows during Sierra immersive play, with a rendered hit-test for the playbar, joystick, FIRE/JUMP and save-state buttons. Cache v255.

## 24 November 2026 — Crossfire score flow on Dropzone PR #3116

- The Sierra quick-start releases F1 on verified local PAL timing even while the member check is pending. A late session can arm only while that run is still at zero. If points were already earned, F1 on a later game can start a fresh attempt.
- After a pending-review receipt settles, another genuine F1 start can acquire a new one-use attempt in the same page. A run begun while the previous receipt is outstanding stays local. Receiving a pending score does not refresh the public board.
- The focused Arena Node suite passed. Pages and hosted member, score and publication acceptance remain pending.

- The existing Dropzone branch now reads its own approved-only HelioHost board with seven-digit rendering and uses the same authenticated, one-use attempt transport as Sierra. The original Dropzone observer requires an active zero-to-positive score transition and 25 GAME OVER frames. Requests need an explicit score-enabled canonical link and the server can only return pending review.
- Backend source PR #16 passed its isolated MariaDB lifecycle and merged. The website Arena suite exercised two consecutive Dropzone runs using the captured CRT frames and a simulated endpoint. The Dropzone release flags and hosted verification remain pending.
