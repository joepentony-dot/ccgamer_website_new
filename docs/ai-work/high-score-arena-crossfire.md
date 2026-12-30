## 30 December 2026 · Replay after a closed score connection

On #3508 a103925a28, loss of the original session could destroy the private receipt at finish, during status recovery or when settling a zero. All six new closed-session cases failed. Both ordinary lost-reply controls passed. For Dropzone and Paradroid only, end the wait with the existing score-not-confirmed message when the transport is permanently closed. Keep the receipt uncertain. Never cancel or replay an ambiguous finish. A new game needs a fresh admission. Keep the existing recovery window and status-only polling when the connection remains usable.

Node 24, external fetch denied. The affected transport, ranked run, Dropzone host and Paradroid native controller suites passed 296/296. Two additional native host fixtures passed separately. Both rearmed after a closed receipt and confirmed a second finish with a new simulated admission. No live scores, changes to admission, validator, leaderboard switches or proof of the historical 75-point loss. Preserve this change and both tests alongside the earlier tie fix when reconciling after #3507 and #3509. Keep this PR in draft, allocate the public code version on the accepted parent, require current CI, both reviews, release authority and live signed-in acceptance.

## 30 December 2026 · Accepted ties and lost finish responses

Read-only inspection of the active scoreboard contract showed that equal or lower finishes for a player already on the board return not-ranked when the board does not change. The previous 75 then 75 fixture claimed two public updates. The revised test verifies the actual distinction and one finish per attempt. Added four consecutive simulated games per title with opposing input, a lost reply on a tie, status-only recovery, a lower score and an improved best. Confirm the private best, public board and finish count at each step.

Node 24 passed all 18 cases in tests/high-score-arena-paradroid-native-controller.test.mjs on ad09057dbd and the combined 82d7f265d6 with the revised tests. Only test and checkpoint changes. No public writes, controller changes or live acceptance. Preserve this test when integrating after guest prompts and controls. The existing combined reference predates it. Require current main, qualification, independent reviews and genuine signed-in rounds before declaring the issue resolved.

## 30 December 2026 · Dropzone and Paradroid simultaneous inputs

Candidate on fix/arena-resolve-opposing-inputs-20261230 against #3507 fa1a74c156. The reported 75-point loss cannot be attributed to a specific cause from the retained receipts. On website main 9b49536ea4 the active-low combination of gamepad, touch and keyboard could produce opposite directions on a single axis. Four new cases failed on that source. Both adapters retired the game before final submission. Resolve a conflicting axis to neutral on the actual port only with a mounted FIRE gate for Dropzone or Paradroid. Never rewrite a recorded mask. The existing rejects for impossible input, failed frames and invalid terminal evidence remain mandatory.

Local Node 24 ran node --test tests/*.test.mjs in a focused checkout of 17 suites. Both the main-based fix and the integration with #3507 passed 643/643, including 32,768 combinations per title, two simulated 75-point finals, consecutive Dropzone scores and two native Dropzone CRT games with mock RPCs. No real account or online score. Preserve #3507's invitation, the stronger cache checks and coherent module pins. Provisional worker v380.

Verify the accepted #3507 tree, current main and unclaimed cache version. Reconcile onto main after that release, preserving R515 and independent email work. Requalify CI, code and security reviews and the deployment slot. Confirm both games with genuine signed-in consecutive play. Do not submit fixtures, reissue old runs or change production switches.

## 30 December 2026 · Arena guest registration prompts

On 9b49536ea4 the Crossfire and Dropzone phone sheets covered the account controls. Move the existing controls into SCORE and restore them above desktop play. Place guest controls before the Paradroid readout on short screens. Show REGISTER on the collapsed guest key and a prompt in available lower bezel space. Both account links leave the game open. Require a fresh game after sign-in and opt-in. No changes to consent, eligibility, scores, server or release flags. Public code v379 and the Arena import chain move together.

Local checks passed at £0 using Node 24 and Chromium 158 with simulated sessions, media and board responses.

- node --test for arena-public-release, arena-supabase-result-cache, high-score-arena-participation, high-score-arena-paradroid-ranked-cabinet, desktop-artwork-production-bootstrap and desktop-game-artwork-runtime passed 178 tests.
- Seven focused guest, member and mobile cases in high-score-arena-sierra-heliohost-ui plus the local disk release pins case passed. Focused guest cases also passed after the scroll reset.
- tests/arena-guest-links.cjs exercised 15 layouts across Crossfire, Dropzone and Paradroid at 320×568, 390×844, 568×320, 844×390 and 1280×800. Checked hit targets, Dropzone GAME OVER at 2,030, the closed SCORE cue, portrait bezel, rank ten and a fresh opening after scrolling. Each mount issued one fixture board read and no submission.

Await hosted checks, review, owner release clearance and live verification. This change does not confirm production score acceptance or recover earlier guest games.

## 29 December 2026 · Unified Arena result imports

Job 162833757949 identified a mixed-version import graph. Keep the full result graph on one revision, including all dormant Aztec imports without activating that game. Verify stale cache rejection with the v377 predecessor and replay URLs alongside earlier fixtures. All 40 focused import, worker and release-scope checks passed locally. No scoring logic or permissions changed in this correction.

## 29 December 2026 · #3504 desktop fixture correction

Workflow 52617380061 found a stale desktop cabinet import in the runtime test. Match the new pinned URL and check stylesheet removal with or without a version query. All six lifecycle tests passed locally. No product change. Ko-fi served release d07f8f7a98 verified. Backend #57 merged after four checks and independent reviews. Its release operation has not opened scoring.

## 29 December 2026 · Community boards and public qualification

The owner requested public Dropzone and Paradroid for eligible signed-in players without a new private window. Crossfire stays enabled. Uridium has no qualified terminal detector or server profile and stays local. Aztec remains off. Ordinary local scores cannot be adopted as receipts. Reuse the shared Arena compact board and automatic participation panel for future leaderboard titles.

The standalone emulator omits the community profile modal. Reproduced stalled membership with a simulated signed-in session. If the helper is absent on the production origin, the existing client reads only the signed-in member ID and display name, rechecking the session before showing a choice. The standalone browser fixture now shows local play, opt-in and personal best with no attempt on opening. All 19 participation tests passed.

Integrated the side-panel palette and two-axis sizing from cdd58b26f5, keeping expanded and mobile rules distinct. All 54 isolated desktop layouts passed on the combined CSS, including ten for the closed Uridium board. No new arcade media, network client or charge.

This candidate follows Ko-fi #3422. It enables the two exact website switches, updates the release allow-list test, separates closed and unavailable play, and keeps member consent ahead of the scrolling phone Top 10. The public observer now uses the pinned manual LOAD URLs without a pilot. The original pilot diagnostics remain separately tested. No database change is made by this website release.

Local checks covered guest-only board reads and access to row ten and Close Score in Chromium at 320 × 568, 390 × 844, 568 × 320 and 844 × 390. The short landscape sheet uses the space below Close Score. Native Dropzone and Crossfire UI qualification used mocked RPCs. Closed or missing admission at game over retains the number as local only. No live member acceptance is claimed.

Require current CI, code and security review, shared release clearance and exact Pages verification. Coordinate the separate reviewed database operation and verify both public read paths. For rollback close both games server-side before reverting the website. Preserve all PBs and scores. Continue monitoring real member starts, consecutive finishes, best retention and recovery without creating synthetic live results.

## 29 December 2026 · #3497 pre-release owner links

Used Chromium 140.0.7339.0 at 1440 × 900 with local responses for the two owner links below. No live navigation or account. Both selected the original named CRT, made no cartridge request until clicking LOAD, fetched just the chosen cartridge and mounted its own artwork. Both showed SCORING CLOSED and returned to normal speed with video active. The screenshots showed the two respective title screens. No page errors, CSP violations, missing local requests, score API requests or non-GETs. This is a desktop launch check only. Signed-in scoring, private testing and mobile acceptance remain separate.

Run from a local checkout of 4c50e27a50 with Playwright, Chromium at /tmp/chromium and detached runner blob dc1efe98a4c1f13f3b8e273e1f2e32e5ef1fa844 saved as owner.mjs. Run `node owner.mjs`. This used a partial checkout, the candidate entry and changed modules, the repository headers, actual catalogue, original media and firmware. Network routing fulfilled same-origin requests from disk and blocked external Google Fonts. Service workers were blocked for the route fixture. Initially the local browser rendered generic fonts at zero height even on an isolated text page. Set browser font families using CDP to installed Liberation Sans, Liberation Serif and DejaVu Sans Mono. No stylesheet or app edits.

## 29 December 2026 · #3497 hosted blockers at 13:12 GMT

Read GitHub PR heads, changed paths and existing Node 22 job logs. On draft 7778e581cfa510c34e60373d3f572d67881109f7, 21 of 24 workflows passed. Arena and both Dungeon workflows failed. All six full Chromium shards finished, only shard 3 failed. The downstream scope gate reported CORE and MANIFEST success and BROWSER failure. No reruns, review requests or branch updates. The Dropzone cleanup and delivery guard are together in detached 4c50e27a5080c9fefb01c734b2384e77d7b33340 (tree 68b9e4706d8d73b547b16fd1bdb95237cbccb7ab). They still need hosted confirmation.

- [Dungeon focused smoke](https://github.com/joepentony-dot/ccgamer_website_new/actions/runs/52521632194/job/162501103491) lost the desktop page execution context at v10-42-r492-quest-journal.mjs line 209 on starting quest-basics. Portrait passed there. [Full shard 1](https://github.com/joepentony-dot/ccgamer_website_new/actions/runs/52521632305/job/162504262993) passed the same desktop script in 13 seconds.
- [Full shard 3](https://github.com/joepentony-dot/ccgamer_website_new/actions/runs/52521632305/job/162504262988) failed v10-42-r494-merchant-guidance.mjs lines 132 and 149 on rotating the Alchemist shop to 844×390. The card failed the viewport bounds check. The single list and 276 px height passed. [R511 shard 3](https://github.com/joepentony-dot/ccgamer_website_new/actions/runs/52520751133/job/162499501159) passed that script on dbb4d1675e. Neither pass clears a failed gate. No Dungeon paths changed in the 30-file Arena diff. Cause unconfirmed.

GitHub and Master Control confirm #3495 merged first at 13:06:52 GMT. Actual main 8e73b484e9dfd8328a9f94ee162c20f08d3c88be overlaps Arena only in docs/AI-CONTINUATION-STATE.md. Keep production verification and #3490 with Master Control. Wait for ratings to land, then check the accepted main and PR head. Do not use an unmerged ratings parent. At this audit #3490 276bd490 changed only the version in the two overlapping code/test files relative to R510. Keep Arena import checks in high-score-arena-owner-d64-boot.test.mjs, align its version with service-worker.js, preserve both histories in the shared log and keep the Arena log. Revalidate the delivery pins below against merged inputs.

Use one expected-head, nonforce update on #3497. Require all fresh hosted gates, both refreshed reviews, resolved threads and renewed ready review before Master Control release. No owner acceptance, scoring or pilot changes.

## 29 December 2026 · #3497 delivery and owner test

The proposed ratings release uses code cache v374. The earlier guard only checked for movement past v373, so it could accept a repeat of v374. The upgrade test now seeds both v373 and v374 and requires a newer version. The focused test passed on provisional v375. A scratch copy pointing at the actual #3490 v374 worker failed the version assertion as expected. No runtime changes.

Using Node v24.24.0 offline, compared 17 Git blobs per side on #3490 276bd490f66501e5091c9ff051fd64f65e65de29 and #3497 b64aef87a05db5c82f08abc76807117e1521a160. The worker bodies differ only by version. The runner traced revisioned URLs from each HTML entry. In each direction, v374 to v375 and back, both manual game routes returned the expected entry and 15 modules matched on first fetch and offline replay. The 15 obsolete URLs returned 504 offline. Activation dropped the three old caches and kept assets, public data and an unrelated marker. This is a simulated worker and network, with no browser installation, live grant or submission. Compare all pins with the accepted predecessor and final PR before relying on these results. The two proposals are separate and no unmerged parent was used.

Reproduction uses detached Git blobs. Save db235927342e1cf79291f3a7d9e1b5d516f0eef2 as delivery3497.mjs, c8b616fd84e2edab579087323dc222a3f2a62317 as arena-prev/pins.json and 6287d9cd294bde0d5a8374f5bff537217901c459 as arena-stage/pins.json. Under each directory populate the listed paths from their pinned blobs. The preload throws on any real fetch.

```sh
printf "globalThis.fetch=()=>{throw Error('Network disabled')};\n" > offline.mjs
node --permission --allow-fs-read=. --import ./offline.mjs delivery3497.mjs
# From the candidate checkout with the same preload
node --permission --allow-fs-read=. --import ./offline.mjs --test --test-isolation=none --test-name-pattern='Arena upgrade discards' tests/arena-supabase-result-cache.test.mjs
```

### After deployment

- [Dropzone](https://www.cheekycommodoregamer.co.uk/emulator/c64/?game=owner-crt-more-dropzone) — choose LOAD, use joystick port 2 and press FIRE at the title.
- [Paradroid](https://www.cheekycommodoregamer.co.uk/emulator/c64/?game=owner-crt-more-paradroid) — choose LOAD and press FIRE at the mission briefing.

Each link selects the original hosted cartridge without autoplay. Finish a local round and start another without reloading. Check the local score against the game, the new attempt and the correct artwork after switching games. Scoring should stay closed. A normal signed-in session cannot exercise private submissions. Ranked receipts, Top 10 and account best updates require a separately authorised test. Preserve the existing Crossfire access and keep both new boards and the pilot off.

## 29 December 2026 · #3497 Dropzone test isolation

Job 162492255243 on 7778e581cf failed cases 147 and 149 in high-score-arena-sierra-heliohost-ui.test.mjs. Both missed the first busy retry. The exact four refusal and transient tests reproduced 2 failures on Node 24.24.0. The delayed case passed in isolation. A diagnostic trace showed the previous attempt's asynchronous cancellation clearing a timer after the next mocked clock started. With the original teardown, the next retry was scheduled but did not fire during either clock advance.

Await one event-loop turn after disposal in the refusal test cleanup. This lets the fixture finish its outstanding cancellation while it still owns its timers. The four cases passed together, then the expanded adjacent set passed 22/22. No production files, timing thresholds, assertions, simulated replies or request counts changed. Require hosted Node 22 confirmation, both refreshed reviews and normal release gates. The original independent reviews covered the earlier commit only.

```sh
node --test --test-name-pattern='Dropzone (settled timeout|auth deadline|membership retry|ranked wait|receipt clock rollback|unsaved result|transient busy)' tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

## 29 December 2026 · Dropzone and Paradroid staging for review

Branch development/arena-replay-dropzone-paradroid-20261229 preserves the offline candidate 1a0812f6420fa3f23ab994b08b4c4e99bbb959bb on R510. Of the 30 candidate paths, 26 retain their exact blobs. Both logs incorporate this handoff. The provisional worker and its paired test move to v375 to follow the ratings v374 proposal. The previously recorded worker simulation covered v374 on v373 only. Recheck actual upgrade and rollback for the eventual release versions. The affected import contract passed on the staged copy with Node v24.24.0.

```sh
node --test --test-name-pattern='local disk release pins the complete emulator and Aztec import chain' tests/high-score-arena-owner-d64-boot.test.mjs
```

Read-only production check on 29 December found Crossfire read and intake on with four board entries, Dropzone and Paradroid both off with zero and one respectively, no active pilot and no Aztec game row. No access, backend, media or score changes. Aztec changes only carry shared module import revisions. Joe has deferred further Aztec work. Do not install the earlier cartridge SQL or make this release depend on solving the D64 gameplay issues.

The approved scope is the disabled rollout of client fixes for membership and replay handling, result recovery, personal best and board refresh. Require the current full CI, independent code and security reviews, clean threads, renewed ready review, coordinated protected merge and live checks. Keep separate owner approval and signed-in qualification for any pilot or public activation. Continue preserving the existing Crossfire board and all 20 published local readers. £0.

## 29 December 2026 · Arena reconciled with merged #3493 and rollback rehearsed

At 12:01 GMT main c9f1ef9d6c9d5b63b7a916802c7fa4e62d082629 matched the cabinet base used for rehearsal. Detached candidate a632b1c530c3199e05523d055034900a0f43767d recreated the exact 30-file Arena delta from 852fe3d34c12ed02b8b6f5bdc29db40adb28217d with that single main parent. The previous v373 to provisional v374 upgrade evidence applies to the same tree. The reverse file operation restored the exact main tree. In a new offline simulation the restored v373 worker served the emulator entry and all 15 scoped modules twice, including once offline. A missing cleanup control failed as intended.

Next present the 30-file delta for Master Control qualification after confirming fresh main and worker. Preserve full CI, independent code and security reviews, renewed ready review, performance, rollback and deployment gates. Crossfire alone public per prior evidence. Dropzone and Paradroid need genuine signed-in gameplay and separate activation authority. Pilot off, Aztec deferred. No PR, branch, production, account, score, database or access changes.

### Offline release evidence

GitHub recorded #3493 merged at 11:26:23 GMT. The squash matched head 2ce13f9669402c6d68d3e724f9846221f6e3d558 at tree c5ae756a30d3c6e75877bbe22f997117cf6a523d. Applied the 30 saved blob IDs on the protected base with GitHub create_tree. The result 37ea3010faa642e551aefda591af13effe8e95d1 matched the prior rehearsal. Compare returned one ahead and zero behind with every filename, status and line count identical to the rehearsed delta. Restoring the 30 main blob IDs to that candidate tree returned c5ae756a30d3c6e75877bbe22f997117cf6a523d. These are detached tree operations only. Reconcile intervening releases before any actual revert.

The new check covers the reverse direction only. Node v24.24.0, temporary directory arena29-rollback, global fetch denied. Used git hash-object against the GitHub blob IDs for 34 source copies. Each tree contributed the worker, emulator/c64/index.html and the 15 changed JS or MJS modules outside the deferred game directory. The local runner read the revisioned import URLs starting at each entry and checked all 15 were reachable with no conflicting URL per path. It did not run a game.

- Seed the candidate shell, pages and code stores with v374 entries. Retain asset, public data and unrelated markers. Execute the exact v373 worker in a Node VM with in-memory Cache Storage and local response bodies. Activation removed all three candidate stores, retained all three markers and claimed clients once.
- Navigation and 15 first module reads matched the restored sources. Each module required one reload request. Deny further simulated fetches and repeat navigation and module reads. All 16 responses matched. Each of the 15 superseded revision URLs returned 504 offline.
- In a scratch copy alone, omit the activation call to deleteOldCaches. The control failed on the surviving v374 shell. No worker change is included in this evidence update.
- This tests worker activation and delivery with a simulated network. It does not establish browser installation, live rollback, game acceptance or release approval. No unchanged forward test or prior gameplay suite repeated. £0.

```sh
node --permission --allow-fs-read=. --import ./offline.mjs rollback.mjs
node --permission --allow-fs-read=. --import ./offline.mjs control/test.mjs
sha256sum rollback.mjs rollback.log control/result.log
```

Local SHA-256 values

- Runner `7b811feacc27e6eab374f725234c5fff90239bdcffe9ca6b9d937b8bd8e84f6a`
- Success `ffd7d64df2e236d1527041aff666b5c22e784ef3cfb864718af6ead6428e9d8c`
- Negative control `53d78a94062d259e847404d8c0be0a199978233c9ce3017175f5d21c8b588b25`

## 29 December 2026 · Offline Arena and cabinet cache compatibility

R509 candidate 4b0cd3b218993cb0ccb3c769ec06a09a280f2d15 preserves the Dropzone and Paradroid work in e18ed6006a01a240770cc7a67473fe35f5b2921b on 61bb7964727ef51901cb99d2ceb65ce137d4b379. Its provisional v372 worker is too old to follow cabinet #3493. At 11:00 GMT #3493 was open at 2ce13f9669402c6d68d3e724f9846221f6e3d558. This detached rehearsal uses that exact head, a v373 predecessor and provisional v374. The new guard refused v372, and the simulated v373 to v374 upgrade passed. No PR edits, release, live requests or access changes. Crossfire alone public per prior receipt. Pilot off. Aztec parked.

Next compare the actual merged cabinet tree, main and worker before Master Control integration. Reuse this rehearsal only for matching inputs. Keep hosted CI, independent code and security review, renewed ready review, performance, rollback and deployment checks. Genuine signed-in gameplay and separate per-game authorisation remain outstanding.

### Scope and evidence

- GitHub compare from e35077c928b343429d51a242443c93b3a1e5a99a to R509 showed 23 changed files. Only the continuation log overlapped. Rebuilt from each side to tree 041c8dc6b938a028270452641ca99f43802afd75, read back the combined history and matched the same 30 Arena paths, statuses and line counts as before. No new gameplay tests.
- Rebuilt cabinet tree c5ae756a30d3c6e75877bbe22f997117cf6a523d from R509 plus the ten PR blobs. Its three overlaps are the continuation log, service worker and a static worker version assertion. The two code-related cabinet changes were solely version substitutions in those files. Preserved Arena import checks, updated the assertion to the same provisional v374 and kept the cabinet readers unchanged. No D64 execution or media.
- The old upgrade check could pass with a different but older worker because activation removes all other code cache names. Require forward movement from v373 before checking cache eviction. The previous bootstrap and Arena query revisions still match the PR. Used the exact cabinet module 0910239326f66589570f3ee33755422430423922 with the candidate sources. The fixture checks stale entries, old and new tab URLs, first fetch and replay, preserved unrelated caches and exclusion of sensitive requests.
- Node v24.24.0 with a fetch-denying preload. The previous v372 candidate failed the new assertion as expected. With only the worker advanced to v374 the same selected test passed. The network was simulated locally. No posted scores, production queries, branch updates or hosted runs. £0.

```sh
node --check service-worker.js
node --check tests/arena-supabase-result-cache.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Arena upgrade discards' tests/arena-supabase-result-cache.test.mjs
```

Local log SHA-256

- Rejected v372 `daf8a70ee1699aab2a7f74284c96463c3d054592e7956723f654b78bd00a5cfe`
- Passed v374 `c9625e794a993ad075adaf2b08f74c97fe136274314931c861700b170dd67019`

If the merged tree matches, transplant only the Arena delta onto the protected merge commit and compare the resulting tree. If the head or worker changed, reconcile the changed files and check the affected delivery path first. Neither detached commit is a release or permission to merge.

## 29 December 2026 · Dropzone and Paradroid Top 10 cooldown

Offline follow-up to eb141e697aec0e3ba9870ad6815295131082a92d. A device clock correction could silence Top 10 refresh for an hour or let focus trigger a second read too soon. Both games now use elapsed browser time for the existing ten-second cooldown. Eight new mounted cases failed on the parent and passed with the fix. All 26 affected checks passed. No public flag, pilot, account, submission, Crossfire or Aztec code changes.

Main e35077c928b343429d51a242443c93b3a1e5a99a still used worker v371 at 09:59 GMT. Candidate v372 remains provisional. Crossfire alone public per last receipt. Next compare the worker and import paths with fresh main before Master Control integration. Preserve hosted CI, independent code and security review, renewed ready review, performance, rollback and deployment checks. Genuine signed-in play and separate per-game authorisation remain outstanding.

### Offline checks

The guest fixtures moved the device clock by one hour during a read, before a click, before focus or before a poll. Verified manual refresh at ten seconds, no extra focus read at 9,999 ms and the next automatic read at 30 seconds. Only public board reads reached the in-memory transport. The existing refresh component takes an injected clock, so no new timer, request path or shared module revision was needed.

Node v24.24.0 with external fetch denied. Compared the two mounts and test against the parent before editing. The shared refresh source and eleven accompanying Arena JavaScript files matched their saved versions. The adjacent selection included both games with a manual refresh during a replay, guest duplicate clicks, repeat FIRE, late replies and recovery from busy responses. No live operation, release, branch move or Aztec test. £0.

```sh
node --check js/ccg-c64/arena/games/dropzone/preview.mjs
node --check js/ccg-c64/arena/games/paradroid/ranked-cabinet.mjs
node --check tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Top 10 cooldown /' tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='^(both community boards|both cabinet leaderboard|shared board updates|immersive tablet|Dropzone closed boards|Dropzone consecutive FIRE|Paradroid FIRE rearms|Paradroid paused final|[Dd]ropzone out-of-order|Paradroid pending cabinet refresh after (dispose|sign out))|^(Dropzone|Paradroid) (auth deadline|transient busy|.*manual refresh)' tests/high-score-arena-sierra-heliohost-ui.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
```

Local log SHA-256

- Parent reproduction 8 failures `260d163128b4479aa5f404e8b287b17bb73fbc6a7d8a8c61a5214650d6135d31`
- Corrected 8/8 `835d6349730d57d644ac38bd1b35b29ad195edc80c9240088ecc462839b3aa42`
- Related 26/26 `7929c9b9dbda8a30e543b6f6281d42fe6d6464646d2eb0e611b4ec38fcb277b9`

## 29 December 2026 · Dropzone and Paradroid private best after a failed refresh

Detached Arena checkpoint ea3268863cda21a0ff45cff00ab408a2d8ff1775 reconciles 8441e1bcb2f80ed7fc7f5ad0451e7ba3e99aed4b with R508 main e35077c928b343429d51a242443c93b3a1e5a99a. Only the continuation log overlapped. Both tree constructions matched 0f8a45de9b55f948c54672f989df3cf4be6bf00e. All 30 Arena paths carried over, including provisional worker v372 over v371.

The follow-up preserves the last confirmed personal best as a lower bound when a refresh returns no usable result. Both games hide the number until a qualifying private read arrives. Changing members clears the bound. Six stale responses reproduced the fault before the fix. All eight new cases and 128 related checks passed offline. Crossfire alone public per prior evidence. Pilot off, no Aztec runs, no production or access changes. Next recheck main and the worker before Master Control integration, then qualify the candidate with all required CI, reviews and release gates. Genuine signed-in gameplay and separate activation authority remain outstanding.

### Evidence for the refresh fix

At 09:08 GMT main remained e35077c928b343429d51a242443c93b3a1e5a99a. Compared with f55acfc58a13a8e06c0abe5e1fedf868fdb23747, nine paths changed on main. Retained the eight non-overlapping R508 blobs and prepended only the existing Arena notes to the updated shared log. The candidate kept the same 30 paths, statuses and line counts relative to its refreshed base. No branch or PR moved.

In both games, a missing private read after a confirmed best allowed a lower value through on focus, after a lower replay, or from a delayed settlement callback. The two pending higher score controls already passed. The fix reuses the existing per-member bound and never presents that bound as a score. The new cases cover recovery at the bound, an improvement, a different member with the same display name and a lower best, and sign-out. Both the panel and the board-facing property clear on an empty response. Existing submission, Top 10 and admission logic are unchanged.

Node v24.24.0 with network denied and the local fetch guard. Syntax checks passed. The final focused selection passed 8/8 and the related selection passed 128/128, including 32 names mentioning Crossfire or Sierra. No real accounts, score writes, database work, live checks or native replays. Keep independent code and security review, renewed ready review, fresh main, performance, rollback, post-deployment and genuine owner acceptance gates.

```sh
node --check tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --check js/ccg-c64/arena/view/arena-entry-panel.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='best refresh gap /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='[Bb]est|[Ff]ocus|[Pp]ersonal|[Gg]uest|[Ss]ign.out|[Mm]ember change|[Aa]ccount|[Ss]ettled timeout|[Rr]eplay|[Pp]articipation|[Aa]utomatic panel' --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|best refresh gap /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

Local log SHA-256 values

- Initial reproduction `beb978ddab3f4fe96fd06360aaf2dfa2db71889166f945a9f4cc2356171ac014`
- Focused fix `b4194f87ce01d9f2b03f20f5368f9f94d053efd5d1400e87647435c23072cf17`
- Related checks `7f30c124e223d00e9b22a8dc40c13872f316a40044d4aa7d9493d2ed61863982`

## 29 December 2026 · Dropzone and Paradroid results before another FIRE

Offline fix 258f4fd4ea890a43a66ad4d693f9bf5b7cb961f7 follows 04d3dd9e946de547e1b4a495ad7c7253840cffa7. Both games now ask the player to wait while the result is pending and explain a confirmed unsaved score before the next FIRE. A temporary busy reply followed by acceptance cleared the wait and refreshed the Top 10 and personal best once each. Eight new cases and 119 related checks passed across the revisions. No change to admission, retry policy or score submission.

At 08:02 GMT main was still f55acfc58a13a8e06c0abe5e1fedf868fdb23747 with worker v371. The detached candidate keeps the same 30 paths and provisional v372. Crossfire alone public per prior evidence. Pilot off. No branch changes, production activity, access changes or Aztec runs. Next compare fresh main and cache with this candidate for Master Control qualification. Retain all hosted checks, independent code and security reviews, renewed ready review, performance, rollback, post-deployment verification and separate genuine gameplay and activation gates.

### Follow-up evidence

The five runtime and test files from the first checkpoint were read back with the workstream log and matched exactly. Ran the adjacent selection against 258f4fd4ea890a43a66ad4d693f9bf5b7cb961f7, Node v24.24.0 and existing fetch-denying preload. All 117 passed including 17 test names mentioning Crossfire or Sierra. Confirmed that a delayed result still belongs to its own game and that an explicit busy refusal followed by a successful retry updates the board and private best exactly once in each game. Four more cases passed, including two new transient busy cases. The last change adds only tests and evidence. Syntax checks passed on both edited tests.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='[Rr]eceipt|[Pp]aused final|[Rr]anked wait|[Ss]ettled timeout|[Aa]uth deadline|[Mm]embership retry|[Bb]usy|[Gg]uest|[Rr]eplay|[Cc]onsecutive|[Cc]ancel|[Ss]tatus|[Ll]ower.score|[Ss]ign.out|[Aa]utomatic panel' --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|unsaved result /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='transient busy /|mounted Dropzone delayed ranked result|mounted Crossfire keeps prior pending' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

Log SHA-256 values in order were e32663954de6b5fb58ed11792b9fb65e9aab48a08de5f87dc33b5e0e5967d608 and 976a627d0f034be7b6bd3c568264e3038f7d33018d84b4094c75710e9858d2fe. All fixtures were local. Prior gameplay evidence is preserved and no new live acceptance is claimed.

## 29 December 2026 · Showing the outcome of an unsaved game

Offline on 04d3dd9e946de547e1b4a495ad7c7253840cffa7. The Dropzone and Paradroid panels prompted players to press FIRE while a result was pending. Paradroid also described a confirmed busy cancellation as local play. Both now distinguish waiting, a confirmed busy cancellation and another confirmed cancellation. Only the current ranked receipt gets wait and restart instructions. The next press belongs at the Dropzone title or Paradroid briefing. No change to controls, retries, consent, score handling, service worker or public access.

Node v24.24.0 with global fetch denied using the preload documented below. All six new mounted cases failed on the parent. Five passed after the fix. Dropzone's delayed busy assertion missed the notice on the first combined run. An isolated trace saw the expected status and display. Replaced the single-turn assumption with explicit waits for the pending and confirmed states, checked FIRE during and after recovery and ran the two affected cases. Both passed. Six distinct passing cases overall. All five edited modules passed node --check.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='unsaved result /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Dropzone unsaved result / (delayed busy|cancelled)' tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

The three log SHA-256 digests were e0491335bf3b2bdc048ab9d6845c960b218dcff51acf06247c4107cd42835bca, d3b3f61d4fa3c9e61dd2df3ad514910bc0a1c27fb7b634e36425e5e3bf375047 and 334b37536113b65793cfab0436722ef62406b677223cb7f19a42706733e62feb. Next check adjacent status, membership and replay paths and confirm candidate scope against main. No branch change, hosted job, pilot, production write or Aztec run.

## 29 December 2026 · Lost reply recovery across device clock changes

Offline fix edcfad6f6a58be09c5756e2aecec30695e304ba4 on 4a28b8a5aa77961a6532e4905714517b84cfd198. After an uncertain finish, changing the clock backwards could strand both Dropzone and Paradroid in receipt checking and prevent a fresh game. Both now recover through status reads or end the wait unconfirmed at the existing deadline. No finish resubmission. Six mounted cases, four timing cases and 131 adjacent checks passed. The timing tests are the only additional path beyond the prior 29.

At 07:04 GMT main was still f55acfc58a13a8e06c0abe5e1fedf868fdb23747, worker v371. Candidate v372 remains provisional. Crossfire is the only public leaderboard per existing evidence. Pilot off and Aztec deferred. No access, production, shared branch or workflow change. Next verify fresh main and the shared cache number for Master Control and present the 30-path candidate for coordinated qualification. Preserve all hosted checks, performance, independent code and security reviews, renewed ready review, rollback and post-deployment checks. Genuine signed-in acceptance and separate per-game activation approval are outstanding.

### Evidence for edcfad6f6a58be09c5756e2aecec30695e304ba4

Used Node v24.24.0, existing mounted fixtures and the fetch-denying preload. After the six cases below, ran the affected selection with no gameplay replays. The 131 passing checks included 17 naming Sierra or Crossfire and covered unknown finishes, late replies, rejection, sign-out, busy handling, expiry, refresh and teardown. Log SHA-256 68bd52a2037c3013ad4d90b42caf14756f52c02ddccf88bb55fbf8350d17f7a8.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='[Uu]nknown|[Aa]mbiguous|[Uu]ncertain|[Rr]eceipt|[Rr]ecover|[Ss]tatus|[Bb]usy|[Pp]aused final|[Ss]ettled timeout|[Aa]uth deadline|[Ll]ost rejection|[Ss]ign out|[Ee]xpir(y|ed)|[Tt]erminal zero' --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|receipt clock rollback /' tests/arena-supabase-ranked-run.test.mjs tests/arena-supabase-transport.test.mjs tests/high-score-arena-result-diagnostics.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

Four additional timing cases passed on an exact copy of tests/arena-supabase-ranked-run.test.mjs with the cases appended as tests/receipt-bounds.local.mjs. The same bytes are saved under the original test path. During simulated sleep, one hour of wall time with a paused monotonic clock stopped checks without a request. After a two-hour clock rollback, two manual checks every simulated second produced 70 status calls per game within the existing 72-check ceiling and the 5, 15 and 60 second intervals. Each game stopped after an hour, closed once and issued one finish, no cancellation and no board publication. No live database was contacted. Log SHA-256 fc5260c7f1fbbe1a2f9626dda4e0cf20a743596c41c1e4118a54f17800bcd5b3.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='receipt timing bounds /' tests/arena-supabase-ranked-run.test.mjs
```

The service worker differs from main only by the provisional code cache number. The implementation checkpoint keeps the existing 29 paths and this follow-up adds only the timing test path to that set.

## 29 December 2026 · Dropzone and Paradroid receipt checks after clock adjustment

Offline on 4a28b8a5aa77961a6532e4905714517b84cfd198. With a lost finish reply and a two-hour backwards clock correction, both games could stop polling while still blocking replay. The ranked run now measures receipt intervals with the monotonic browser clock in these two games and bounds elapsed time with both clocks. The transport also uses the monotonic clock for its five-second minimum. Authentication, grant expiry, server admission and the one-hour and 72-check ceilings are unchanged. On timeout the cabinet says the score is unconfirmed and points to the next FIRE boundary.

Mounted Node v24.24.0 fixtures using the fetch-denying preload documented below. Four cases failed on the parent and two teardown controls passed. All six passed after the fix. Both games recovered via status only and refreshed the board and private best, or reached the one-hour deadline without another finish and accepted a fresh FIRE. Closing Paradroid or signing out of Dropzone stopped retries. No genuine player session or production call. Ran node --check for the six changed modules and the following selection.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='receipt clock rollback /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

Initial log SHA-256 40c3232256089a671f756f4de57661d24673aad8acacdccb462ad9e36d99c089 and corrected log b1daa0d58bbc2face3e472e095069ed3a982d982176e3cc142c2495efb472ac2. Next check adjacent receipt, recovery and session safeguards, then confirm the base and cache before any Master Control coordination. No branch movement, pilot, release or Aztec work.

## 29 December 2026 · Arena reconciled after cabinet #3489

Cabinet #3489 merged at 05:53:38 GMT as f55acfc58a13a8e06c0abe5e1fedf868fdb23747. The actual tree matched 1582dd360fec336dcebfa550fb7ef4685699d18a. Detached Arena commit 00d44d531459b4440a500e1242fe37b0db97bcbe uses that squash as its only parent. All 29 paths from 854c4e30396eb5282c1bff128729ca1243f4e531 reproduced the exact candidate tree d3cd990d8706bce174e2df89f605f64beae2da9a. This replaces the pending cabinet dependency in earlier notes.

Offline only. Expanded the delivery test for older tabs and the updated Dropzone and Paradroid panel. Four checks passed and a stale response control was caught. No further runtime change, branch movement, release, hosted jobs, score or access changes. Crossfire alone public per previous evidence. Pilot off, Aztec deferred.

Next compare fresh main with f55acfc58a13a8e06c0abe5e1fedf868fdb23747 and check the shared cache number before Master Control integration. If either changed, reconcile the delta first. Keep v372 provisional. Preserve required CI, independent code and security reviews, renewed ready review, performance, rollback, exact deployment and postpush checks. Genuine signed-in play and separate activation authority remain outstanding for both games.

### Reconciliation evidence at 06:06 GMT

Read #3489 head 8d2705611c8a312dfbeb93bfa3f1fc4f3464a856, merged SHA and current main via GitHub. Retaining the worker blob at mode 100644 on the merged base gave the expected tree. Rebuilt from that tree using the 29 candidate blob IDs. The new comparison was one ahead and zero behind. The complete sorted file entries and change counts matched the original comparison. Both continuation histories were preserved. The worker delta was solely 2026-12-29-public-code-v371 to 2026-12-29-public-code-v372. No Aztec route, score or media tests ran.

Checked local blob identities with git hash-object. The route list matched the 15 non-deferred JavaScript paths in the comparison. The offline worker fixture now loads those plus the unchanged cabinet reader. After activation the current cache contains earlier query revisions as if an older tab were still open. The 16 current URLs each needed one reload, replay used cache, and requests with authorization, no-store, POST or a session query bypassed it. The shared panel import checks cover both game entries and transport. This is a simulated cache check, with no live browser acceptance claim.

Node v24.24.0 with the fetch-denying preload documented below. The initial invocation omitted in-process isolation and Node refused to spawn a child before running tests. Kept the permissions and used the in-process runner.

```sh
node --check tests/arena-supabase-result-cache.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Arena upgrade|dropzone/preview.mjs loads .*arena-entry-panel|paradroid/ranked-cabinet.mjs loads .*arena-entry-panel|arena-entry-panel.mjs loads .*arena-supabase-transport' tests/arena-supabase-result-cache.test.mjs
```

Four passed, log SHA-256 2556dddead65e51f7712ee3409c198a900affd249d427fdb2c594a48ef43d65e. For a negative control only in a scratch copy, changed ignoreSearch to true in cacheFirstCodeAsset and selected Arena upgrade alone. The new test rejected the stale coi-bootstrap.js response as expected, log SHA-256 e685c4c002de85c2d08a1ecfa4a4e8fe792fd6788a822286c22cf0b2133897ae. No change to the actual worker. Existing gameplay, retry, receipt and refresh evidence is retained against the identical runtime blobs.

## 29 December 2026 · Ranked start waits in Dropzone and Paradroid

Detached work following 909ae4a6c8a2b5d6ccd7c797cb747fb00bb828ca. Checkpoint 3b36cc1eb2a477424454484a416b4d5dd6ed7479 corrected stale retry notices. The final refinement shows TRY AGAIN SHORTLY during the last 30 seconds and accounts for a backwards clock correction. Expiry prompts a new FIRE and never starts a game, grants access, retries a request or submits a score. The server still decides admission. Ten focused and 167 related offline cases passed across the two revisions, including Crossfire regression coverage.

Main was 6ffbcc6687454f2e3e5e465bed829871cd02fe19 at 05:05 GMT. Cabinet #3489 was still open on 8d2705611c8a312dfbeb93bfa3f1fc4f3464a856 at dependency check. Next compare its actual merged tree with 1582dd360fec336dcebfa550fb7ef4685699d18a. If identical and still current, reconcile the candidate with the real main parent and verify the 29 paths and provisional v372 cache. If different, review the dependency delta first. Preserve all mandatory hosted checks, independent code and security review, ready review, performance, rollback, Master Control release coordination and post-deployment checks. Genuine signed-in qualification and separate per-game activation approval remain outstanding. Crossfire alone public per prior evidence, private pilot off, Aztec deferred. No release, branch change, hosted run, score or access write.

### Offline verification

Node v24.24.0 with the same fetch-denying preload and local transport fixtures. Related tests on 3b36cc1eb2a477424454484a416b4d5dd6ed7479 passed 167/167 including 44 test names mentioning Crossfire or Sierra. Both new short-wait cases initially failed on that checkpoint. Changed only the wait display timing and its tests since then. Used elapsed wall and monotonic time so suspension can count and turning the clock back does not prolong the notice. A five-second limit and a one-minute limit with a one-hour backwards clock correction both cleared at the expected deadline without another request. All ten focused cases passed on the final code. The two related cases using this timer passed again after the timing change and are counted once. Remaining adjacent evidence was reused. Syntax checks passed for both revised modules.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='[Rr]ate limit|[Rr]anked cap|[Ss]tart|[Ff]ocus|[Gg]uest|[Rr]efresh|[Ss]ign.out|[Mm]ember|[Pp]aused final|[Pp]articipation|[Ss]ettled timeout|[Aa]uth deadline|[Rr]eplay|[Bb]est' --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|ranked wait /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='ranked wait / short notice' tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='ranked wait /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid rate limit notice|Crossfire and Dropzone retain explicit ranked cap notice' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

The corresponding log SHA-256 digests in order are cd95ddd0ecb8f70ad2045b94021b234d09771f60f48e64aaa1b1e17bae2ecad2, de967c258247265bc3362795aeb253ca0edf5378f3e11c361e3074a79e107b15, 2b26fe4b1f88ce5eb1f0717ca45fd0c03bfecb256eff7b1bcd765e7c622889ce and 7f64a2becaae8d70dfe125696f065afd12074629f71c4893447101df6a2221d1. For reproduction, the temporary preflight/offline.mjs contains the following code.

```js
let calls=0;
globalThis.fetch=()=>{calls++;throw new Error('External fetch denied');};
process.on('exit',()=>{if(calls){console.error('Unexpected fetch',calls);process.exitCode=1;}});
```

## 29 December 2026 · Dropzone and Paradroid ranked retry guidance

Offline on 909ae4a6c8a2b5d6ccd7c797cb747fb00bb828ca. Both cabinets kept the original ranked limit notice indefinitely. The automatic panel now uses the validated server delay to update the rounded minutes at each boundary, offers local play via opt-out and asks for a fresh FIRE at expiry. Dropzone mirrors the panel on its secondary display. Replaced waits, superseding results, reset and disposal cancel the timer. Expiry cannot grant a start, replay input or send a score. The server decides every retry.

Node v24.24.0 with global fetch denied and local cabinet fixtures. The eight new mounted cases reproduced five failures on the parent. Seven passed after the patch. The remaining Dropzone expiry assertion used Array.some on the fake DOM collection. Switched it to the fixture's find and ran only that case, which passed. Eight distinct passes overall and node --check passed on all five modules. Commands used the following selections.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='ranked wait /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Dropzone ranked wait / expires' tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

The temporary preflight/offline.mjs preload throws on global fetch and fails the process if called. The SHA-256 digests for the initial failures, first fix run and isolated fixture correction were dafee4e63f562e9a52147a1023adb6d05999f730a060f27fc3b1dc972248d104, a7c727da2cdcc89a7edcdbeab4370338e7d6e28d90090691e3e985371229564a and 50f5e887b4c4530774da4b6bede154121487a1dbb1898c499c9990690d05d05a.

Next check related cabinet status and refresh tests only. Cabinet #3489 still open on 8d2705611c8a312dfbeb93bfa3f1fc4f3464a856 at the dependency check. Reconcile against its actual merged tree before integration. No ref moves, production calls, changes to access or pilot, or Aztec runs. Crossfire remains the only public leaderboard. Genuine signed-in qualification and separate approval remain outstanding.

## 29 December 2026 · Private best verification after rapid replay

Offline fix 3f42fed36f966ad16fe89a466a39b1c274abab25 on 07f75436b54c9d34e7a9dbed638c257778109453. Ten focused tests and 145 adjacent checks passed, including 38 Crossfire cases. Both mounted games preserved the better private result when a lower replay completed first, without another request. A score receipt alone never supplies a displayed personal best.

Main remained 6ffbcc6687454f2e3e5e465bed829871cd02fe19 at 04:02 GMT. This detached series depends on unmerged cabinet #3489 at 8d2705611c8a312dfbeb93bfa3f1fc4f3464a856. Compare its actual squash tree with 1582dd360fec336dcebfa550fb7ef4685699d18a before integration. If still identical and current, use the candidate tree with the real main parent and recheck the 29 paths and cache. Otherwise reconcile the changed dependencies. Master Control owns release coordination. Preserve hosted checks, independent reviews, ready review, performance, rollback, deployment verification, genuine gameplay and separate activation approval. No grant, score write, branch movement or live change. Crossfire alone public per prior receipt. Aztec deferred.

Exact readback matched the five changed files in tree 970c855bec1120198b16be2d16db908be4d7befe. Relative to the cabinet base, two commits ahead and zero behind over the existing 29 paths. The changed module uses the provisional replay revision and worker v372, neither deployed. Node --check passed on arena-entry-panel.mjs and both updated tests. Additional selection on Node v24.24.0 with global fetch denied, excluding the ten new tests and native media replays

`node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='[Bb]est|[Ff]ocus|[Rr]eplay|[Gg]uest|[Rr]efresh|[Ss]ign.out|[Mm]ember|[Pp]aused final|[Pp]articipation|[Ss]ettled timeout|[Aa]uth deadline' --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|lower replay before first best|retained best during replay' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs`

145 passed, zero failed. Local log SHA-256 12f5fac7f4293afb521a54886e006ca8e8ac5a5bb91e02c31f228d76fb00f277. These results cover the offline components only.

## 29 December 2026 · Delayed private best across a lower replay

Offline on 07f75436b54c9d34e7a9dbed638c257778109453, cabinet base 8d2705611c8a312dfbeb93bfa3f1fc4f3464a856 still open on main 6ffbcc6687454f2e3e5e465bed829871cd02fe19 at 03:59 GMT. A lower second finish or a zero followed by focus could let a stale read replace the pending first personal best. Reproduced in both cabinets. For Dropzone and Paradroid only, keep a member-specific lower bound from a confirmed result until a matching or higher private read arrives. It cannot populate the display. Membership changes clear the bound. No additional reads or writes. New tests 10/10 offline. No real scores, access changes, pilot, deployment or Aztec gameplay.

Next check adjacent personal best, guest, focus and replay behaviour. Master Control owns all releases. Compare the actual cabinet merge tree before any use. No hosted verification, signed-in acceptance or activation implied.

Node v24.24.0 with fetch denied via local preload, in-memory replies and fixture frames. `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='lower replay before first best|retained best during replay' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs` failed 6 of 10 cases before the change and passed 10/10 afterwards. Local SHA-256 logs cfcd1b7f2875be20d8f8b11948f112d02dc4887ca7053d9d0f8dc5c2c940c8f0 and fa2fcc4e4bd27c7dac93ae578ef32015d14a67694214764cd5fe172bad1a49a4. Mounted Dropzone retained the 930 private reply after the next game's stale 200. Paradroid retained 350. Both preserved the current receipt, diagnostic and exact request counts. Cases also covered returning from sign-out, a newer private improvement and a later higher finish.

## 29 December 2026 · Membership retry on the R506 cabinet base

Standalone Arena a897099694e58ee5058cab94403f5198c459ac85 adds FIRE recovery when membership is stuck checking. Dropzone and Paradroid no longer need a tab switch to retry. A retry cannot start play. A fresh FIRE press after recovery still goes through the normal guest, consent and session gates. Offline checks passed 9 new, 205 adjacent and 5 delivery checks.

At 03:07 GMT main 6ffbcc6687454f2e3e5e465bed829871cd02fe19 had R506 and cabinet #3489 was open at 8d2705611c8a312dfbeb93bfa3f1fc4f3464a856. This detached candidate is based on that unmerged cabinet head. No shared branch moved. Crossfire alone public per prior verified receipt. No access change, pilot, score writes or Aztec gameplay.

Next compare the actual merged cabinet tree with 1582dd360fec336dcebfa550fb7ef4685699d18a. If the observed tree matches and is still current, reuse only the candidate tree on a new single parent at real main after verifying the delta and cache. Otherwise reconcile changed dependencies first. Do not promote this detached commit itself. Master Control owns releases. Preserve mandatory CI, performance, independent code, security and renewed ready reviews, rollback and deployment checks. Genuine signed-in qualification and per-game approval remain outstanding.

Standalone parent 2b508d10e919db2bf2139e043d77d05f7d2ada1b. Compared old cabinet dcdbde52109091891c89e332140b346549cd0d1a with current #3489. All 75 changed paths belong to the newer base and only the continuation state overlapped the previous 28 Arena paths. Carried over all unchanged Arena files from 9591f7818d984bad3b27c32cd0ce6084159f1582 including the v372 worker and exact import pin. Preserved both continuation histories and added participation unit coverage as the 29th path. No cabinet reader or Dungeon edits. The v371 predecessor fingerprint was measured by retaining its identical worker blob and mode in a tree based on the cabinet head.

After the nine new cases below, ran these separate affected selections in the offline fixtures with external fetch denied

- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|membership retry /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs tests/high-score-arena-participation.test.mjs` passed 205/205. SHA-256 f6f36150dfc9d282f43c34006e78610b5f5ebf72dfba454d82c0b3489f945433.
- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Arena upgrade|alternate paths|dropzone/preview.mjs loads .*arena-participation|paradroid/ranked-cabinet.mjs loads .*arena-participation|arena-participation.mjs loads .*arena-supabase-transport' tests/arena-supabase-result-cache.test.mjs` passed 5/5 on the cabinet rehearsal with the changed modules. SHA-256 01126c0036786e8d5242a5208abaadd829cdebf1f5add991fdf26c22cf93bac4.

These are local results only. No hosted job, browser acceptance or production test claimed.

## 29 December 2026 · Recover a failed membership check on FIRE

Offline Arena work on 2b508d10e919db2bf2139e043d77d05f7d2ada1b. Dropzone offered a retry but only read the existing checking state. Paradroid also stayed blocked until an external refresh. At the start boundary a fresh FIRE edge now asks participation to recheck a failed lookup. A healthy pending read has ten seconds before it may be superseded. Manual retries are limited to one per second. A later FIRE press is required, with the ordinary session and consent checks. No timer, automatic start, access change or new endpoint.

Nine new offline checks passed, including a guest and opted-out member staying local, both games completing a ranked fixture and refreshing after recovery, stale answers at four lookup steps, sign-out and throttling. No real gameplay or scoring. Pilot off and Aztec work deferred. Reconcile with current main 6ffbcc6687454f2e3e5e465bed829871cd02fe19 and the changed cabinet head before hosted qualification. Keep all release gates.

Node v24.24.0, external fetch denied, local fixtures only. Command `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='membership retry /' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs tests/high-score-arena-participation.test.mjs`. Before implementation four cabinet cases reproduced the missing retry and five unit cases lacked the new method. After implementation 9/9 passed. SHA-256 of failed and fixed local logs 41eb794916abe505c2ebafa5154cdaa5582b59896f90661eb5ac91b4183c2024 and b6d0c535d3acc00e5c305aa60f4031bfd657c4499ede6812d7e3eaa51616ed89. Syntax checked all six changed source and test files with node --check. No release branch advanced. Next run only affected adjacent tests and transfer the existing cabinet rehearsal 9591f7818d984bad3b27c32cd0ce6084159f1582 onto the changed base in isolation.

## 29 December 2026 · Arena delivery after the cabinet cache change

Detached rehearsal 440e801ac7ac683cdfeb405fedb91053abfc9654 combined Arena 2b508d10e919db2bf2139e043d77d05f7d2ada1b with #3489 dcdbde52109091891c89e332140b346549cd0d1a. At 02:03 GMT #3489 was still open on main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. All 50 paths matched. Provisional v372 removed the v371 code, shell and page caches, fetched six current modules once apiece and reused all six on replay. Static import and cache pin passed. No branch changes, PR, release, pilot, production reads or writes. Crossfire alone public per prior verified receipt. Dropzone and Paradroid remain disabled and Aztec gameplay is parked.

Next compare the actual landed cabinet tree to 503070723eba0930dd271c4e1621cd34505be562 before preparing the Arena change on real main. Do not advance a branch to the rehearsal. Master Control owns release coordination. Keep the hosted, performance, independent code and security, renewed ready, rollback and deployment checks. Activation separately requires genuine native and authenticated gameplay and owner approval.

The original Arena series remains rooted on 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. Continue from 2b508d10e919db2bf2139e043d77d05f7d2ada1b for standalone work while the cabinet predecessor is pending. The previous 452 targeted results belong to that exact Arena candidate, not a new release. No duplicate gameplay run.

### Reconciliation

- Both parents had zero commits behind the same main. The two nominal v371 strings differ by date. The worker contents collide at the same declaration despite distinct keys. Reused cabinet v371 as a negative control only. The rehearsal changes only CODE_CACHE_VERSION in the worker to 2026-12-29-public-code-v372. The pre-existing exact cache assertion follows that value. Preserved the Arena module revision, both continuation histories and all cabinet readers.
- Tree 6371dc022608c20d2bae00cfc5a713ee97e7fa3f. GitHub comparisons showed exactly 28 Arena paths relative to the cabinet parent and 25 cabinet paths relative to Arena. Three overlap. Readback matched all 47 non-overlapping blobs and all three reconciled texts. This follow-up adds only the worker regression in the existing result-cache test and the two Arena checkpoint updates.
- Cabinet tree fingerprint from create_tree on the exact head retaining the identical worker blob and mode. After a squash compare the actual Git tree, not commit IDs. On an exact match use the resulting candidate tree with the real main as parent, verify the 28 paths and current cache again. If either side moves, compare changed files, reconcile shared imports, notes and cache anew. Do not merge the detached parent history into main.

### Offline proof

Node v24.24.0 with network fetch denied and a local VM cache double. The preload throws on global fetch and fails on exit if called. Worker requests stay in memory. Commands from the candidate root

- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Arena upgrade' tests/arena-supabase-result-cache.test.mjs` passed. Six modules include both games, board reader, ranked run, transport and the unversioned cabinet reader. Twelve requests carrying authorization or no-store bypassed the worker. Asset, data and unrelated caches survived. In an isolated copy substituting only the cabinet worker the same check failed as expected on the retained v371 shell.
- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='local disk release pins the complete emulator' tests/high-score-arena-owner-d64-boot.test.mjs` passed the changed dependency assertion only. No original disk, emulation, route or score tests.
- `node --check` passed on service-worker.js and both changed cache test files. Local SHA-256 logs for upgrade 8b787e7eb3178ffbf4c1b0a8e257ee86535e04677ba03dab1006f53c3455e105 and import pin 4323f9edcd39c99de6a9b3e609f4dc3a993e666fbad3fb28056ef2f433c891a1.

## 29 December 2026 · Dropzone and Paradroid FIRE retry after stalled auth

Offline transport fix e05a3f5e8eefd4bbfd4479de95dea585911a9a1f on 04e6597496bc3bfe5f994a21a9875efeb748957f. After a zero finish, a missing client or session answer no longer holds ranked FIRE indefinitely. Both mounted cabinets offered retry at ten seconds, ignored the late answer and held FIRE, then accepted a fresh press and refreshed Top 10 and personal best once after the next positive finish. 452 distinct targeted offline tests passed including shared Crossfire safeguards. Main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77 at 01:04 GMT. Only Crossfire public per prior verified receipt. No live change, pilot or Aztec work.

Next reconcile the cumulative candidate and provisional cache with current main through Master Control before hosted qualification. Preserve required CI, independent code, security and ready reviews, performance, rollback, deployment checks and Joe’s genuine signed-in acceptance. Keep scoring closed for Dropzone and Paradroid pending separate authorisation.

The transport checkpoint compared one ahead and zero behind its parent. All three changed files read back exactly. Offline harness used Node v24.24.0, file reads restricted to the workspace and a preload rejecting external fetch. No real sessions, scores, accounts or access changes. The mounted tests used fixture frames and in-memory replies, including the normal 25-frame terminal confirmation. Both observed start, cancel, start, finish in order. The second start required release and a fresh press. The held-input assertions extend the original two cases and count only once. No native media replay or signed-in acceptance claimed.

- 16/16 transport cases from the preceding checkpoint.
- 2/2 mounted cabinet cases with held input via `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='auth deadline' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs`. Local log SHA-256 baeaf5b7dbabbeda7d746be3ba17eb24dbaa7d4f05c90a9d0f6f17fc8882a593.
- 434/434 remaining affected cases via `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|auth deadline' tests/arena-supabase-transport.test.mjs tests/arena-supabase-ranked-run.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs tests/high-score-arena-participation.test.mjs`. Local log SHA-256 a339b27e747d0e1b6936b4458cb85274a8902497af883bede4c07f959212b3b0.
- node --check passed for the transport and three changed test files.

Scope is RPC authentication after participation is available. The shared provider can still be pending independently. This change abandons only that RPC wait. It neither interrupts the shared sign-in operation nor automatically resends a finish.

## 29 December 2026 · Bound session waits during ranked FIRE

Detached work on 04e6597496bc3bfe5f994a21a9875efeb748957f, main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. Shared transport RPCs now stop waiting for the client and session on close or the same ten-second deadline as fetch. Late answers cannot dispatch. A stalled finish stays status-only and a stalled personal best lookup cannot trigger the dispatched-read retry. No auth or scoring gate changed.

Node v24.24.0 offline with fetch denied by preflight/offline.mjs. `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='auth deadline' tests/arena-supabase-transport.test.mjs` reproduced 13 failures out of 16 before the change. All 16 passed after it, including timely replies at 9,999 ms and the Crossfire start guard. All sessions and RPCs were test doubles.

Next check the mounted Dropzone and Paradroid FIRE retry and automatic result reads. No live acceptance, release, access change or pilot. Crossfire alone public per prior receipt. Aztec deferred. Master Control owns release coordination and the shared cache. Genuine owner gameplay and separate approval remain required.

## 29 December 2026 · Paradroid paused receipts and cabinet departure

Offline candidate 5314e70dc0ad59e9d14c1490889daced24b001ca includes c17f7481325880d9a82a3cd9a7bced89572beda4. Paradroid now updates desktop and phone score messages when a result arrives without another frame. Dropzone and Paradroid avoid starting stale automatic reads after a switch, including a switch during session lookup. 456 distinct targeted checks passed with local fixtures. At 00:05 GMT main remained 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. No release or production changes. Crossfire alone public per prior readback, private pilot off, Aztec parked. Next reconcile main and shared cache with Master Control for a single review candidate. Hosted CI, independent reviews, rollout verification and genuine signed-in gameplay remain separate gates.

Candidate tree 637bc649585893854708126f71759045ebd3aeed at 17 ahead, zero behind main, 28 cumulative paths. Both detached changes read back exactly. Nine changed JS/MJS source and test files passed node --check since 8a6115d7b1d5b9ae58cb463af18c1c857dcb9b07. The earlier six departure cases (four host and two session-lookup cases) are excluded from the 449 below. This selection includes the eight other paused-display cases on the updated lifecycle, with status-only recovery and no extra finish. One additional scoped offline revocation check verified the changed cabinet integration. Total 456, including 14 new cases. No native gameplay, live account, score write or pilot operation. No Aztec tests.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|Dropzone leaves cabinet|switch during private result authentication|Paradroid paused final / switched' tests/arena-supabase-ranked-run.test.mjs tests/arena-supabase-transport.test.mjs tests/arena-top5-dropzone-host.test.mjs tests/high-score-arena-paradroid-native-controller.test.mjs tests/high-score-arena-paradroid-observed-host.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs tests/high-score-arena-result-diagnostics.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid authorized mount revokes' tests/high-score-arena-pilot-cabinet-mount.test.mjs
```

Preserve the prior manual receipt and disk checkpoints. Keep the provisional v371 and Arena replay URLs together pending final reconciliation. No branch move. Require exact-head checks, code, security and renewed ready review, performance, rollback and post-deployment verification before claiming any live change.

## 29 December 2026 · Late result replies after leaving a cabinet

The paused-display follow-up at c17f7481325880d9a82a3cd9a7bced89572beda4 passed automatic status-only recovery and disposal, but switching before disposal still opened a board and a private best read. Dropzone also reproduced this on direct and recovered acknowledgements, and started a private read after leaving during board dispatch. Both games could dispatch a private read if selection changed during session resolution. The current-view check now runs before each automatic read, and the settled Dropzone and Paradroid transport checks again after session lookup and before returning data. Keep status recovery, acknowledgement and cleanup independent. No new calls or access changes.

Six failed cases reproduced and fixed on Node v24.24.0 with the same offline preload. The two earlier passing controls were run with the Paradroid switched test using the first command below. The next two commands cover the four host cases and the last covers the two client cases.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid paused final / (recovered|disposed|switched)' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Dropzone leaves cabinet' tests/arena-top5-dropzone-host.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Dropzone leaves cabinet|Paradroid paused final / switched' tests/arena-top5-dropzone-host.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='switch during private result authentication' tests/arena-supabase-transport.test.mjs
```

Next check the affected host, recovery and display regressions. No pilot, production operations, public activation or branch changes.

## 29 December 2026 · Paradroid result messages while paused

Detached follow-up to 8a6115d7b1d5b9ae58cb463af18c1c857dcb9b07 above main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. With no emulated frame after GAME OVER, both the desktop and phone still showed submission or zero settlement in progress after a reply. Five failures on the parent and one passing departure control. The Paradroid bridge now asks the existing renderer to update from the retained display on a change of receipt phase. No new observation, FIRE, write or read. Existing matching-final and current-game checks still own the message.

Node v24.24.0, local fixtures and global fetch denied. Six of six passed with the fix, covering accepted, Top 10 unchanged, rejected, uncertain, zero and briefing departure. Both labels and exact request counts checked. Synthetic screens and an isolated transport only. No claim about a live score or native acceptance.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid paused final' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
```

Next verify late replies after selection changes, disposal and status-only recovery. No release, pilot, score or access changes. Preserve all Master Control and genuine gameplay gates.

## 28 December 2026 · Same-member personal best after replay

Detached fix 56220ea450115e9d6eceb23c2484f47b2c0aeca0 after 5f76f3c95e3f6e3b06ad4934302f500e9e27d901. At 23:07 GMT main remained 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. Stale private reads could lower a confirmed best or block the automatic improvement after an accepted finish. 17 regressions reproduced with the parent panel. All 20 new and 161 affected offline tests passed on the fix. No extra requests, submission or access changes. The previous live readback has only Crossfire public. Keep the pilot off and Aztec parked. Next coordinate the cumulative candidate with Master Control after fresh main and cache reconciliation. Hosted checks, independent reviews, deployment checks and genuine signed-in acceptance remain separate.

Node v24.24.0 in isolated scratch copies with read-only file permission and a preload rejecting global fetch. Commands below pair with the earlier 12 panel cases. Replacing only the panel with the parent version failed all five new mounted checks. The corrected panel passed all five. Dropzone and Crossfire each kept the private 930 value in both focus orders as the public leader changed, with one start and one finish, three boards and three member reads including the opening and focus reads. Paradroid retained 350 through a second FIRE and lower 150 result with exactly two starts, two finishes and three board/best pairs. Three additional cases confirmed a rejected score cannot suppress a valid private update and a null focus response still hides the best. Existing coverage ran before the final three tests were appended. The suites below exclude the parked game and avoid repeating the cartridge runs. Local fixtures only, no real sign-in, pilot or score activity.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='stale focus|stale lower replay best' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through|stale personal best|stale focus|stale lower replay best' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='rejected score cannot block' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --check js/ccg-c64/arena/view/arena-entry-panel.mjs
node --check tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --check tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

The unpublished v371 import URLs remain available for this candidate. No branch, PR, release or production action. Preserve manual evidence cf7d1c11fb7c1b4fdc7721dc8f45f16c300bc56f and deferred disk work 37b6e27187313deda9060066f60292958b260044. Require full CI, code and security reviews, renewed ready review, performance, rollback and exact deployment checks under Master Control.

## 28 December 2026 · Guard same-member personal best during repeat play

Detached follow-up to 5f76f3c95e3f6e3b06ad4934302f500e9e27d901 on main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. A stale private response displayed 200 instead of 600 on focus before or after the automatic read, on a later lower finish and on focus after that lower finish. Reproduced all 12 cases with in-memory fixtures across Dropzone, Paradroid and Crossfire. The panel now ignores a valid but lower best for the same member and ignores a focus value below the accepted result while waiting for the private read. It never derives a best from the local score. No new RPC, storage, board, consent or admission changes.

Node v24.24.0, local preload denies global fetch. The same command failed 12/12 with the parent panel and passed 12/12 with this fix, including a subsequent improvement, a lower best for another member with the same display name, and sign-out clearing.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='stale personal best' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
```

Next check the affected mounted UI and existing identity and ordering guards. The v371 candidate has not been deployed. Keep the pilot off, Aztec deferred, and all release and genuine acceptance gates in place. No branch moves.

## 28 December 2026 · Dropzone and Paradroid browser cache candidate

Detached Arena candidate 59ca42d728dec8cc654489a9fbdc7bb539e75fe4 on 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. The replay and automatic refresh fixes now share revision 20261228_arena_replay_v1 and provisional worker code cache v371. Offline checks passed 40/40. A local worker simulation verified five fresh loads and ten cache hits. No branch movement, deployment, score writes, pilot or access changes. Crossfire alone is public per the 21:58 GMT aggregate. Aztec remains deferred. Next compare fresh main and the worker version before coordinating a review branch with Master Control. Full CI, independent reviews, deployment verification and genuine signed-in per-game acceptance remain outstanding.

At 22:02 GMT the code candidate was 12 commits ahead and zero behind main across 27 paths. Tree 09f3780f06e296301c12afe3705b218663d40502. All 20 checkpoint paths matched their expected contents on readback. Syntax passed with `node --check` on each of the 18 changed JS/MJS files since bdea999c0fc62eba9d8c49734b5d9aed993b95af. No gameplay evidence was regenerated. The existing manual receipt and deferred disk checkpoints are separate.

Additional isolated checks on Node v24.24.0

- In three separate scratch copies of the Dropzone preview, add a backtick dynamic import of each path below individually. Run `node --permission --allow-fs-read=../.. --import ../offline.mjs --test --test-isolation=none --test-name-pattern='alternate paths' tests/arena-supabase-result-cache.test.mjs` from the scratch root under preflight. All three mutations failed the intended assertion. The first shell matcher expected a query in the error label. The test reports the query separately. Verified that failure from its log without rerunning the mutation.
  - `/js/ccg-c64/arena/client/arena-board-reader.mjs?ccg_rev=20261228_arena_refresh_v1`
  - `../../client/./arena-board-reader.mjs`
  - `../../client/arena-supabase-ranked-run.mjs?ccg_rev=20261228_arena_replay_v1#duplicate`
- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs preflight/arena-cache.mjs` ran the actual candidate worker in a VM with in-memory cache and fetch doubles. Five reloads, ten hits, old shell/page/code removed, current three plus asset/data/unrelated retained. Four requests bypassed the public worker. No browser or production claims.

<details>
<summary>Local worker probe for reproduction, SHA-256 1fa23879a27f00dfacca7affef993d9a11f32f69599d999e76bf0b869e4abce2</summary>

```js
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
const origin='https://arena.invalid';
const rev='?ccg_rev=20261228_arena_replay_v1';
const old='?ccg_rev=20261228_arena_refresh_v1';
const modules=['games/dropzone/preview.mjs','games/paradroid/ranked-cabinet.mjs',
 'client/arena-supabase-ranked-run.mjs','client/arena-supabase-transport.mjs','client/arena-board-reader.mjs'];
const paths=modules.map(m=>origin+'/js/ccg-c64/arena/'+m);
const base='2026-08-25-public-release-v10';
const code=v=>'ccg-code-2026-12-28-public-code-v'+v;
const names=v=>['ccg-shell-'+base+'-2026-12-28-public-code-v'+v,
 'ccg-pages-'+base+'-2026-12-28-public-code-v'+v,code(v)];
const preserved=['ccg-assets-'+base,'ccg-public-data-'+base,'unrelated'];
const stores=new Map([...names(370),...names(371),...preserved].map(n=>[n,new Map()]));
for(const path of paths){
 stores.get(code(370)).set(path+rev,'stale generation');
 stores.get(code(371)).set(path+old,'stale query');
}
const handlers={},requests=[];
let claimed=false;
runInNewContext(readFileSync('service-worker.js','utf8'),{
 URL, Request, Response,
 self:{location:{origin},registration:{},clients:{claim(){claimed=true}},
       addEventListener(name,fn){handlers[name]=fn}},
 caches:{keys:async()=>[...stores.keys()],delete:async n=>stores.delete(n),
  open:async n=>({match:async(r,opts)=>{
    assert.equal(opts.ignoreSearch,false);
    return stores.get(n).get(r.url);
   },put:async(r,value)=>stores.get(n).set(r.url,value)})},
 fetch:async(r,opt)=>{
   assert.equal(opt.cache,'reload');
   requests.push(r.url);
   return {url:r.url,ok:true,type:'basic',headers:new Headers(),clone(){return this}};
 }
});
const get=request=>{
 let result;
 handlers.fetch({request,respondWith(p){result=p}});
 return result;
};
for(const path of paths){
 const r=new Request(path+rev);
 assert.equal((await get(r)).url,r.url);
 assert.equal((await get(r)).url,r.url);
 assert.equal(stores.get(code(371)).get(path+old),'stale query');
 assert.equal(stores.get(code(371)).get(r.url).url,r.url);
}
assert.deepEqual(requests,paths.map(p=>p+rev));
let activation;
handlers.activate({waitUntil(p){activation=p}});
await activation;
assert.equal(claimed,true);
assert.deepEqual([...stores.keys()],[...names(371),...preserved]);
for(const path of paths) assert.equal((await get(new Request(path+rev))).url,path+rev);
assert.equal(requests.length,paths.length);
for(const request of [
 new Request(paths[0]+rev,{cache:'no-store'}),
 new Request(paths[1]+rev,{headers:{authorization:'offline'}}),
 new Request(origin+'/supabase/arena.mjs'),
 new Request('https://elsewhere.invalid/arena.mjs')
]) assert.equal(get(request),undefined);
console.log('5 reloads, 10 reuse hits, 3 old caches removed, 6 preserved, 4 bypasses');
```

</details>

Preserve performance, security, rollback, exact-head and renewed ready review requirements. Reconcile any main or cache movement before CI. No release authority here. Keep Dropzone and Paradroid disabled pending separate owner decisions.

## 28 December 2026 · Arena replay and refresh cache alignment

Offline candidate based on bdea999c0fc62eba9d8c49734b5d9aed993b95af above main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. The Dropzone and Paradroid repeat-attempt and timed-out result fixes still had the previous release's import URLs. Updated 36 references from the HTML launch through the shared board, transport and ranked-run modules to 20261228_arena_replay_v1. Provisional service worker code cache v371 replaces v370. Only the code version changes in the worker. Reversing the exact substitutions recovered all 16 runtime files byte for byte. Artwork, stylesheet, public data and asset revisions are unchanged. Shared imports and their static expectations only for the deferred disk game. No gameplay tests of that game or activation changes.

Node v24.24.0 offline with a local preload rejecting global fetch. The updated cache test alone failed 36/36 as expected on the parent runtime. The candidate passed 40/40 including both startup paths, explicit off and the additional alternate-path check.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none tests/arena-supabase-result-cache.test.mjs tests/desktop-artwork-production-bootstrap.test.mjs
```

Next verify service worker activation and stale import rejection in isolation, then recheck the base for a Master Control handoff. Keep the pilot off and scoring closed except Crossfire. No production writes, branch updates, release or authenticated acceptance.

## 28 December 2026 · Dropzone and Paradroid recovery of expired result reads

Detached fix 33ddb76a40e0ca4dd5b55df0946f3e94ae1336da, after 775ea0797bc91fb0d14a6955bd6a9dd7643686a0 on 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. One retry for a timed-out post-acceptance read. 38 new offline cases, 358 affected checks and a separate two-game original Dropzone cartridge run passed with isolated responses. The 20:59 GMT aggregate confirmed only Crossfire publicly enabled and no pilot. No production changes. Next reconcile the cumulative Arena module and worker cache versions with fresh main before independent review through Master Control. No authenticated acceptance implied.

The first 37 tests ran against the fix, then one new mounted Paradroid test with the same runtime. Its first game's board and best expired only after a second FIRE and settled zero. Exactly two starts, one positive finish, one zero cancellation, and one repeat read per expired result. All three boards and the private best updated without replacing the zero notice. Syntax checks passed on all changed JS modules and tests. Main remained 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. Unrelated release checks were left with Master Control.

Node v24.24.0, read-only filesystem and network denied. The preload additionally rejects global fetch and fails the process on use. Commands below include the final Paradroid case separately and exclude the new cases from the 358 other checks.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='settled timeout' tests/arena-supabase-transport.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid settled timeout' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-skip-pattern='settled timeout|[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through' tests/arena-supabase-transport.test.mjs tests/arena-top5-dropzone-host.test.mjs tests/high-score-arena-shared-board-reader.test.mjs tests/high-score-arena-paradroid-native-controller.test.mjs tests/high-score-arena-paradroid-observed-host.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-participation.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

The original Dropzone CRT (SHA-256 0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7) produced two native 280 finishes on the same local machine. The probe stalled only the first result reads until the real transport timers aborted them at 10,044 and 10,045 ms. Both recovered before the next admission at the restart legend, frame 997 after the first terminal. Two starts and two finishes in total. Five board requests including initial, two settlements, one timeout recovery and one manual refresh. Four best requests including initial, two settlements and one timeout recovery. The slow second automatic board did not overwrite the newer manual one. Server replies were local fixtures throughout. No member or live scores involved.

Recovery remains bounded. A second timeout or a non-timeout failure leaves that read unavailable. No changes to release permissions, registration, scoring flags, private windows, DB, cache or schedules. Preserve the native and genuine signed-in per-game gates, Master Control coordination, full hosted CI, independent code and security review, ready review, performance, rollback and real deployment checks. Keep Aztec deferred.

<details>
<summary>Local cartridge diagnostic for relevant changes only</summary>

Apply the following diff to a scratch copy alongside the UI test at 33ddb76a40e0ca4dd5b55df0946f3e94ae1336da. SHA-256 of the copy was 7ee0c17517689b177f4eb54f9c99bffcda49a6b571eeb4d488eb0ca011d14b37. This timing probe stays out of normal CI.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='actual Dropzone CRT' tests/dropzone-timeout-28.local.mjs
```

```diff
--- a/tests/high-score-arena-sierra-heliohost-ui.test.mjs
+++ b/tests/high-score-arena-sierra-heliohost-ui.test.mjs
@@ -239,6 +239,17 @@
 test('actual Dropzone CRT and integrated mounted Top 10 UI complete two consecutive zero-to-terminal runs with FIRE blocked until the restart legend with mocked RPC',async()=>{
  const x=setup(),{machine,crt}=realMachine('dropzone.crt',DROPZONE_CRT.sha256,DROPZONE_CRT.bytes);
  const checkFinalBoard=holdFinalBoard(x,2);
+ const read=x.scoreFetchImpl,counts={board:0,best:0},elapsed={};
+ x.scoreFetchImpl=async(url,opts)=>{
+  const key=url.endsWith('_board')?'board':url.endsWith('_personal_best')?'best':null;
+  if(key&&++counts[key]===2){
+   const at=performance.now();
+   return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>{
+    elapsed[key]=Math.round(performance.now()-at);reject(opts.signal.reason);
+   },{once:true}));
+  }
+  return read(url,opts);
+ };
  const c=await mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:crt,stage:x.stage,doc:x.doc,subtle:globalThis.crypto.subtle,websiteOrigin:ORIGIN,scoreFetchImpl:x.scoreFetchImpl,getMachine:()=>machine});assert(c);
  try{
   await until(()=>actions(x).length===1,'initial board');
@@ -252,17 +263,22 @@
     let sawTransition=false;
     for(let i=0;i<1850;i++){
      frame(machine,c);
+     if(i%8===0)await turn();
      if(machine.cia2.vicBank+((machine.vic2.regs[24]>>4)*1024)===0xf000){
-      if(machine.mem.ram[0xf372]===97)break;
+      if(machine.mem.ram[0xf372]===97){console.log('legend frame',i+1,elapsed,counts);break;}
       if(!sawTransition){
        sawTransition=true;
        assert.equal(c.filterNativeFire(0xef),0xff);
        c.filterNativeFire(0xff);await turn();
-       assert.deepEqual(actions(x),expected);
+       assert.equal(actions(x).filter(a=>a==='start').length,1);
       }
      }
     }
     assert(sawTransition);
+    await until(()=>entryControl(x,'PERSONAL BEST · 280 POINTS')&&x.stage.find(e=>e.className==='ccg-arena-cabinet-board').find(e=>e.tag==='strong'&&e.textContent==='280'),'both responses before replay');
+    assert(elapsed.board>=9990&&elapsed.best>=9990);
+    assert.deepEqual(counts,{board:3,best:3});expected.push('board');
+    assert.deepEqual(actions(x),expected);
    }
    await startRanked(x,c);
    await until(()=>status(x,'STARTING GAME'),'admission before fire');
@@ -273,7 +289,14 @@
     if(status(x,'RECORDING SCORE'))break;
    }
    machine.joyPort2=0xff;
-   expected.push('start','finish','board');
+   expected.push('start','finish');
+   if(expected.length===3){
+    await until(()=>counts.board===2&&counts.best===2,'both settlement reads in flight');
+    assert.equal(x.requests.at(-1).body.p_request.score,score);
+    assert.deepEqual(actions(x),expected);assert(status(x,'SCORE ACCEPTED · SEE TOP 10'));
+    continue;
+   }
+   expected.push('board');
    await until(()=>actions(x).length>=expected.length,'terminal submission and fresh board');
    assert.deepEqual(actions(x),expected);
    const finish=x.requests.at(-2).body;
@@ -282,6 +305,8 @@
    assert(status(x,'SCORE ACCEPTED · SEE TOP 10'));
   }
   await checkFinalBoard();
+  assert.deepEqual(counts,{board:5,best:4});
+  console.log('including final manual refresh',counts,actions(x).filter(a=>a!=='board'));
  }finally{c.dispose();}
 });
```

</details>

## 28 December 2026 · One read-only recovery for Dropzone and Paradroid

Detached fix following b5223cee0eb34fed2a78c298b632118e5e62cc3b. Only a dispatched result read whose own ten-second timer expired after a recorded or not-ranked receipt can recover once. This is inside the same ordered refresh. A successful sibling read is not repeated. The recovery rechecks the same member and session, consent and current cabinet. Public board requests stay anonymous and private reads keep their original scope. No new submission, cancellation, grant or status path. Non-timeout failures stay closed.

node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='settled timeout' tests/arena-supabase-transport.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs passed 37/37 in Node 24.24.0 with local fixtures, no network and a mocked clock. Includes both reply types and both games, repeated timeout cap, session and view changes, mixed consent transitions, anonymous and private projections, ambiguous finish, and mounted Dropzone replays before FIRE and after a zero. The opt-in pilot tests use only the existing isolated fixture. Next check the affected transport and cabinet contracts and real timer behaviour without submitting a real score. No deployment or activation.

## 28 December 2026 · Reproduce expired reads after an accepted finish

Detached test checkpoint from 775ea0797bc91fb0d14a6955bd6a9dd7643686a0, main still 5a2d240191a5d82707c1c544f6ac9bc7f477ad77. Node 24.24.0, network denied, existing in-memory transport fixtures and mocked timeout clock. node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='settled timeout' tests/arena-supabase-transport.test.mjs showed eight expected failures in 20 cases. In each game the board, best and paired timeout cases returned missing data. The bounded second-timeout case saw no recovery attempt. Teardown, identity and consent safeguards, rejection of malformed replies and no repeat of ambiguous finish passed. Next add a single read-only recovery limited to timed-out settlement reads on Dropzone and Paradroid. No real games, account, pilot, access or score changes.

## 28 December 2026 · Dropzone FIRE replay and delayed refresh, offline

Detached fix 759a1b9b79350a65ed97e7aa42019ed01bee7272 follows the Paradroid work at a858bb3be2006ca5d848f1134b221e8dfdffebfc. A fresh ranked start now lets one accepted game's outstanding Top 10 and private-best reads finish. Receipt text, diagnostics and admission belong to the new game. The changes reuse the ordered board reader and session-bound best capture. No extra requests, resubmissions, user records or changes to game flags.

On Node 24.24.0, 206/206 affected checks passed, including all ten mounted Dropzone quick replays and nine Paradroid pending-read cases. All four changed modules and the test file passed node --check. No Aztec exercises. The preflight preload throws on global fetch and fails the process if called. The Node permission model denied network access. In-memory RPC adapters only.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through' tests/arena-top5-dropzone-host.test.mjs tests/high-score-arena-shared-board-reader.test.mjs tests/high-score-arena-paradroid-native-controller.test.mjs tests/high-score-arena-paradroid-observed-host.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

The hash-checked original Dropzone cartridge was 0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7. An initial local probe held both reads from an immediate first acknowledgement until the restart legend. It failed before the second FIRE because both requests had already aborted. Their individual ten-second limits remain unchanged. A different probe delayed the first finish acknowledgement to separate the two server round trips. It measured 8,008 ms to that acknowledgement and 997 emulated frames (15,260 ms of host time) to the restart legend. Both signals were active at the legend and after the next admission. These are measurements on this host only. The fix allows outstanding reads to finish and does not recover a request whose timeout has already elapsed.

The delayed-acknowledgement probe passed two native 280-point completions with local RPCs. The earlier result painted after the second admission, STARTING GAME remained current, one finish per game and the older second automatic board reply could not overwrite the newer manual board. This is offline timing evidence only. No live authenticated play. The read-only aggregate on 28 December at 19:57 GMT showed Crossfire as the only game with read and intake enabled, Dropzone and Paradroid disabled, no Aztec row and no active or future pilot.

Main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77 advanced two commits from 9695a367592efac3600aee3a9d11aad3e929437a. No imported Arena changes. Preserve its shared files, including the worker, and prepend the missing detached continuation entries. No ref or PR movement. Reconcile the public cache revision and latest main again before review. Master Control retains all CI, security, performance, rollback, review and deployment gates. Native and owner-authenticated qualification and explicit per-game release authority remain mandatory. Next reproduce a timed-out read pair followed by a zero finish and verify a bounded read-only recovery with no second submission. Keep the pilot off and Aztec parked.

<details>
<summary>Reproduce only after a relevant change, using a local copy of the mounted test</summary>

Apply this diff to a scratch copy alongside the test at 759a1b9b79350a65ed97e7aa42019ed01bee7272. The resulting local file SHA-256 was ed233818fafcf78c4232afb3b86941ef2f598811d74f0b4871e4b99f1290ee85. The host-time probe stays outside mandatory CI. Keep the existing cartridge and firmware private.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='actual Dropzone CRT' tests/dropzone-lag-28.local.mjs
```

```diff
--- a/tests/high-score-arena-sierra-heliohost-ui.test.mjs
+++ b/tests/high-score-arena-sierra-heliohost-ui.test.mjs
@@ -239,6 +239,20 @@
 test('actual Dropzone CRT and integrated mounted Top 10 UI complete two consecutive zero-to-terminal runs with FIRE blocked until the restart legend with mocked RPC',async()=>{
  const x=setup(),{machine,crt}=realMachine('dropzone.crt',DROPZONE_CRT.sha256,DROPZONE_CRT.bytes);
  const checkFinalBoard=holdFinalBoard(x,2);
+ let at=0;
+ const ack=Promise.withResolvers();
+ const pause=Promise.withResolvers(),read=x.scoreFetchImpl,held=[];
+ x.scoreFetchImpl=async(url,options)=>{
+  const response=await read(url,options);
+  if(JSON.parse(options.body).p_request?.action==='finish'&&!at){
+   at=performance.now();await ack.promise;
+   console.log('first acknowledgement ms',Math.round(performance.now()-at),'aborted',options.signal.aborted);
+  }
+  if(x.requests.filter(r=>r.action==='finish').length===1&&(url.endsWith('_board')||url.endsWith('_personal_best'))){
+   held.push(options.signal);await pause.promise;
+  }
+  return response;
+ };
  const c=await mountDropzoneArenaPreview({entry:{...DROPZONE_CRT,approved:true},bytes:crt,stage:x.stage,doc:x.doc,subtle:globalThis.crypto.subtle,websiteOrigin:ORIGIN,scoreFetchImpl:x.scoreFetchImpl,getMachine:()=>machine});assert(c);
  try{
   await until(()=>actions(x).length===1,'initial board');
@@ -248,24 +262,46 @@
    else{
     assert.equal(c.filterNativeFire(0xef),0xff);
     c.filterNativeFire(0xff);await turn();
-    assert.deepEqual(actions(x),expected);
-    let sawTransition=false;
+    assert.deepEqual(actions(x),expected.slice(0,-1));
+    let sawTransition=false;let released=false;
+    const releaseFinish=async()=>{
+     ack.resolve();released=true;
+     await until(()=>held.length===2,'both reads after first acknowledgement');
+     assert.deepEqual(actions(x),expected);
+     assert(status(x,'SCORE ACCEPTED · SEE TOP 10'));
+    };
     for(let i=0;i<1850;i++){
      frame(machine,c);
+     if(i%12===0)await turn();
+     if(!released&&performance.now()-at>=8000)await releaseFinish();
      if(machine.cia2.vicBank+((machine.vic2.regs[24]>>4)*1024)===0xf000){
-      if(machine.mem.ram[0xf372]===97)break;
+      if(machine.mem.ram[0xf372]===97){
+       console.log('legend relative frames',i+1,'ms',Math.round(performance.now()-at));
+       if(!released)await releaseFinish();
+       break;
+      }
       if(!sawTransition){
        sawTransition=true;
        assert.equal(c.filterNativeFire(0xef),0xff);
        c.filterNativeFire(0xff);await turn();
-       assert.deepEqual(actions(x),expected);
+       assert.deepEqual(actions(x),released?expected:expected.slice(0,-1));
       }
      }
     }
     assert(sawTransition);
+    console.log('restart legend reached',held.length,held.map(s=>s.aborted));
+    assert.equal(held.length,2);
+    assert(held.every(s=>!s.aborted));
    }
    await startRanked(x,c);
    await until(()=>status(x,'STARTING GAME'),'admission before fire');
+   if(expected.length>1){
+    assert(held.every(s=>!s.aborted));
+    assert(!entryControl(x,'PERSONAL BEST · 280 POINTS'));
+    pause.resolve();
+    await until(()=>entryControl(x,'PERSONAL BEST · 280 POINTS')&&x.stage.find(e=>e.className==='ccg-arena-cabinet-board').find(e=>e.tag==='strong'&&e.textContent==='280'),'both pending results visible after second FIRE');
+    assert(status(x,'STARTING GAME'));console.log('previous reads painted after admission');
+   }
    await turn();assert(!entryControl(x,'PLAY & COMPETE'));
    for(let i=0;i<4900;i++){
     machine.joyPort2=c.filterNativeFire(0xff);
@@ -274,15 +310,20 @@
    }
    machine.joyPort2=0xff;
    expected.push('start','finish','board');
+   if(expected.length===4){
+    await until(()=>at>0,'first finish sent');assert.equal(x.requests.at(-1).body.p_request.score,score);
+    continue;
+   }
    await until(()=>actions(x).length>=expected.length,'terminal submission and fresh board');
    assert.deepEqual(actions(x),expected);
    const finish=x.requests.at(-2).body;
    assert.equal(finish.p_game_key,'c64-dropzone');
    assert.equal(finish.p_request.score,score);
    assert(status(x,'SCORE ACCEPTED · SEE TOP 10'));
+   await until(()=>x.bestReads.length===3,'third private read');
   }
   await checkFinalBoard();
- }finally{c.dispose();}
+ }finally{ack.resolve();pause.resolve();c.dispose();}
 });
 
 test('mobile Arena keeps a compact score strip and an independently scrolling expanded panel',async()=>{
```

</details>

## 28 December 2026 · Dropzone quick replay repair, offline

Follows reproduction dca639d2e3b7694739fd98d4a99fa30b20781879. The existing board reader now owns the single accepted refresh previously retained by the Paradroid host. Dropzone can also let that read pair finish at the next admitted FIRE, with the current epoch still required for messages, diagnostics and input. A newer successful board paint or member best takes priority. No extra requests, submission changes, activation or cache revision.

The initial eight mounted cases passed after the repair. Added same-session notification and opt-out during the following zero cancellation. The first opt-out assertion incorrectly treated the still-signed-in member's new profile read as a retired response. Holding the new read separately verified both old signals abort and neither old response paints. The fresh private read still works while automatic scoring is off. Both additional cases passed separately. Next run the final mounted fixture and the affected host and reader contracts. Production remains untouched.

## 28 December 2026 · Dropzone rapid restart reproduction

Detached after a858bb3be2006ca5d848f1134b221e8dfdffebfc, on 9695a367592efac3600aee3a9d11aad3e929437a. Compared with current main 5a2d240191a5d82707c1c544f6ac9bc7f477ad77, no overlapping runtime or fixture changes. Reconcile shared docs, cache and the main release state before integration. This is a failing test checkpoint only.

Node 24.24.0, read-only filesystem, no network, throwing fetch guard. node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Dropzone quick replay' tests/high-score-arena-sierra-heliohost-ui.test.mjs. Mounted Dropzone with the existing local screen and RPC fixture. Five of eight new checks failed. A fresh FIRE after the legend closed both accepted reads, leaving a stale board or private best on either reply order, after a zero, after manual refresh and at third FIRE. Newer finish, disposal and sign-out protected the display. Next share the bounded Paradroid handling and retain all three protections. No pilot or live changes.

## 28 December 2026 · Paradroid automatic refresh during rapid FIRE replay

Detached Arena fix 2c6630d11530c64738281ac9b7a105ab5a6920ea follows 696facc65fbe9fefaf19bb4d04361167e5b6512c on 9695a367592efac3600aee3a9d11aad3e929437a. Nine mounted cases and 228 related checks passed offline. Only Crossfire was publicly enabled at the 19:03 GMT aggregate read. Dropzone and Paradroid remain disabled. No pilot, release, real account play or production writes. Next check Dropzone's own host for the same interruption at the restart legend. Preserve the separate manual evidence and parked Aztec work.

The third FIRE case adds a second blocked refresh before the next admission. It confirms that only one previous read pair can finish, the older transport closes once, old replies do not repaint and no score is resubmitted. Test fixture only. No original media, user data or live RPCs used. On Node 24.24.0, filesystem read-only with network denied and an additional global fetch guard, the final mounted fixture passed 9/9. The other 228 checks ran on 2c6630d11530c64738281ac9b7a105ab5a6920ea with identical runtime. No cartridge replay or claim of native or signed-in acceptance.

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid mounted replay' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs
node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|Paradroid mounted replay|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through' tests/arena-supabase-ranked-run.test.mjs tests/high-score-arena-shared-board-reader.test.mjs tests/high-score-arena-paradroid-native-controller.test.mjs tests/high-score-arena-paradroid-observed-host.test.mjs tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-sierra-heliohost-ui.test.mjs
```

node --check also passed for all five changed modules and the mounted test. Current main 7c8e790ffad1ef4b7b4b7aea04ac689c778b6871 changes no imported module here. Its service worker, mobile layout and shared documents must be reconciled at integration. The isolated patch does not change cache versions. Preserve full CI, independent code and security review, readiness, rollback and deployment checks through Master Control. Genuine gameplay and distinct per-game authorisation remain required. No access changes or spending.

## 28 December 2026 · Preserve accepted reads across Paradroid FIRE

Detached change after e7e1d312cbe544f430325d80d6f9f9ee4a8c7c14. Only an accepted Paradroid game with a pending refresh can retain one read-only predecessor. Each new FIRE still requires its own admission. The original settlement performs both reads once. The ordered reader rejects older public rows after a newer paint. A private result can only raise the same member's best with no intervening successful best read. No earlier status or diagnostic can replace the next game's. Invalidation, member changes, disposal, completion and replacement close the retained transport.

node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid mounted replay' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs passed 8/8 offline with the original controller and isolated frame and network fixtures. Covers both response orders, zero finish, later higher final, newer manual board, disposal and account changes while playing and settling. Next check affected lifecycle and refresh contracts on this snapshot. No activation, cache bump or branch movement.

## 28 December 2026 · Paradroid rapid replay regression, offline reproduction

Parent 696facc65fbe9fefaf19bb4d04361167e5b6512c on 9695a367592efac3600aee3a9d11aad3e929437a. Main advanced to 7c8e790ffad1ef4b7b4b7aea04ac689c778b6871 with no change to these runtime or test dependencies. Reconcile the service worker and shared docs before any release. Detached reproduction only. Do not integrate this failing test checkpoint by itself.

Node 24.24.0, filesystem read-only with network and fetch denied. node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test --test-isolation=none --test-name-pattern='Paradroid mounted replay' tests/high-score-arena-paradroid-ranked-cabinet.test.mjs. Mounted the actual controller with the existing screen fixture and an in-memory transport. Three cases failed when the first accepted game's board or best arrived during the second game or after its zero finish. Next FIRE closed the accepted transport before the reads completed. A later higher finish, disposal and account replacement correctly protected the display. Preserve those guards and let only the previous accepted reads finish without delaying FIRE or resubmitting. Pilot off. No production changes.

## 28 December 2026 · Arena repeat-play receipt qualification, offline only

On 9695a367592efac3600aee3a9d11aad3e929437a, detached change 384f6ace4b9b03fc5fae660f22caad1cce0ed4f7 separates a previous ranked receipt from a later local game during a delayed personal-best refresh. 137 selected UI and controller cases and 2 cartridge integrations passed offline. The strengthened mounted Dropzone assertion also passed separately. No release, pilot, flags, score writes or registration changes. Only Crossfire public. Keep Aztec parked. Next cover the delayed private response across a mounted Paradroid briefing and FIRE replay. Preserve all release and genuine acceptance gates.

Node v24.24.0 with --permission --allow-fs-read=. --test --test-isolation=none, global fetch replaced by an error and a nonzero exit on use. Only local in-memory RPC fixtures. Source base 9695a367592efac3600aee3a9d11aad3e929437a matched main at the dependency check. No workflow or production probe was used for these tests.

- On the unmodified runtime with current imports, --test-name-pattern='late best refresh' failed all seven new assertions for stale notices. Six shared panel cases include identical scores across attempts and a later ranked game. The mounted Dropzone case holds back the second game's private best while a third, local game completes.
- On 384f6ace4b9b03fc5fae660f22caad1cce0ed4f7, 137/137 selected cases passed in tests/high-score-arena-paradroid-ranked-cabinet.test.mjs and tests/high-score-arena-sierra-heliohost-ui.test.mjs with --test-skip-pattern='[Aa]ztec|Paradroid pending cabinet refresh after switch|actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through'. This includes the seven new cases, account changes, FIRE after a lower and a zero score in the Paradroid controller, and competing public and private refreshes. The mounted case now waits for the actual best paint instead of two event-loop turns. This stronger case alone passed with --test-name-pattern='Dropzone late best refresh keeps'. The receipt appears as previous in both notices before the read returns. One subsequent paint retains the prior best. Two starts, two finishes, three board reads and three private reads, with no additional work for local play.
- Syntax checks passed for all five changed source and test files.
- 2/2 separately selected with --test-name-pattern='actual (Dropzone|Sierra) CRT' in tests/high-score-arena-sierra-heliohost-ui.test.mjs. Original hash-checked cartridges, one Sierra F1 run and two consecutive Dropzone FIRE runs with restart held until the legend. Each finish triggered one automatic board read. A slower automatic response did not repaint over a newer manual refresh. The board request was anonymous. The backend was mocked throughout. No signed-in production acceptance is implied.

Read-only aggregate at approximately 18:05 GMT showed Crossfire read and intake enabled, Dropzone and Paradroid disabled, no Aztec row and no active or scheduled pilot. Do not open a window. No release cache changes in this isolated work. Reconcile main, cache and shared documents before integration via Master Control, with all CI, code, security, ready review, rollback and deployment gates retained. Public activation still needs genuine native and owner-authenticated qualification and separate authority per game.

## 28 December 2026 — Receipt ownership during a local replay

Detached offline work on 9695a367592efac3600aee3a9d11aad3e929437a. A new game could display an earlier SCORE ACCEPTED notice as current while awaiting a private best read. When the read arrived it could add UNCHANGED BY THIS GAME to the new local run. The shared automatic panel now marks the receipt as previous when play restarts and retains the member best without carrying the earlier game's explanation forward. Dropzone and Crossfire mirror the notice on their secondary status lines. No changes to requests, admission, persistence or flags.

Node 24.24.0 under read-only filesystem permissions with network and fetch denied. --test --test-isolation=none --test-name-pattern='late best refresh' on high-score-arena-paradroid-ranked-cabinet.test.mjs and high-score-arena-sierra-heliohost-ui.test.mjs reproduced seven incorrect best labels, then seven stale notices with the earlier assertion added. All seven passed after the fix. Includes mounted Dropzone with the final private read delayed across a local replay, and shared panel cases for Dropzone, Paradroid and Crossfire. In-memory fixtures only.

Next qualify the shared UI, identity changes, and prior pending receipt behaviour. Keep this detached checkpoint separate from manual evidence cf7d1c11fb7c1b4fdc7721dc8f45f16c300bc56f and parked disk work 37b6e27187313deda9060066f60292958b260044. No release cache bump here. Reconcile real main, cache and all release gates via Master Control before any integration. Private pilot off.

## 28 December 2026 · #3481 qualification

#3481 integrated R504 9a76236ac5 at 9f80572a2e. R504 passed 22 checks and both independent reviews plus ready review. Pages 161713215406 verified the exact deployment and smoke 161713215465 confirmed V10.42 r504 with the access gate closed. #3481 job 161714850475 verified 448 artwork selections on each of three browser profiles including Uridium restoration after rotation, 161714848325 verified the Sierra Crossfire route. Job 161714849262 passed 257/259 in its Supabase/Top Five group but the separate result-cache test expected the older Arena token on the two launch edges. Reproduced 33/35 locally and changed only these two expectations. Node 24 passed all 35 result-cache checks and three isolated negative controls each rejected a wrong version at the HTML, bootstrap or app layer. No runtime or score changes. Require fresh CI, independent code and security reviews, ready review, R504 postpush and current main before conditional release. Keep public and pilot restrictions unchanged.

## 28 December 2026 · Cabinet score and launch candidate

After #3478, separate candidate arena/cabinet-scores-uridium-direct-launch. Uridium is an unranked display only. Native exact cartridge and PAL joystick probe tests/uridium-native-display.mjs, with no writes or account access. Existing four Arena paths unchanged except direct Sierra link. Aztec CRT remains ordinary play only. D64 intake, member pilot, registration and scoring flags untouched. Preserve all independent work and validate again on integration.

## 28 December 2026 — Cabinet switch and disposal protection

Integrate 9f78c699d684642d277d0541af618bc01817dbb1 with R503 bb2f2e9e76715a74470790cc5b68a878d1ccc549. Only the shared continuation log overlapped the 25-path Arena change. Preserve main's newer D64 test and service worker. Advance the complete Arena import chain to 20261228_arena_refresh_v1 and the numeric public code cache from v365 to v366. Recheck if main changes.

Mounted Paradroid and staged Aztec with their actual controllers and isolated in-memory board transports. Start a focus read, then dispose or switch to the other game on the same desktop, phone and lower boards. A delayed higher score must not replace any existing element. Check Top 10 limits and single transport cleanup. These cases do not enable the CRT or qualify the local D64.

Node 24.24.0, filesystem reads only and a local fetch-denying preload. Ran node --test-isolation=none --test on tests/arena-supabase-result-cache.test.mjs, tests/desktop-artwork-production-bootstrap.test.mjs and tests/high-score-arena-owner-d64-boot.test.mjs. 49 passed, one lacked local input JSON. Retrieved the four pinned repository fixtures, then ran only the missing owner disk stage-progression case successfully. Ran --test-name-pattern='pending cabinet refresh' on tests/high-score-arena-paradroid-ranked-cabinet.test.mjs, 4/4 passed. node --check and git diff --check passed for the integration edits. Prior offline results are separate from current hosted acceptance.

Production read-only game settings showed Crossfire read/intake enabled, Dropzone and Paradroid disabled and no Aztec row. No active pilots. Old #51 targets the CRT and must not be installed for the D64. Preserve all scores. Await coordinated current-head reviews, CI and verification. Real authenticated gameplay, private test readiness and per-game activation remain separate.

## 28 December 2026 — Original Crossfire and consecutive Dropzone refresh checks passed

Offline checkpoint bc2512b4907a9eda53a7cd20762cf509b8173826. `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern='actual (Sierra|Dropzone) CRT' tests/high-score-arena-sierra-heliohost-ui.test.mjs` passed both tests. Crossfire completed a positive run after one F1 press/release. Dropzone completed consecutive 280s from fresh zero with the early FIRE guard intact. In both cabinets the final automatic board was held back. The private best updated, a manual public read displayed the native score, and releasing the earlier snapshot caused no additional repaint or submission. The tests use original pinned CRTs and in-memory RPC only. Across the three commands, 546 checks passed. Compared 19 test files and 72 static JS dependencies to Git blobs at this checkpoint, all 91 matched. The optional live configuration module was not loaded.

Local log SHA-256

```
cdc84881d4a882b3769d72c6117c38dc306decc0002dd12438dcbc0ed9755834  preflight/shared.log
bfdb9f1f013a2c41475e262441ea697f01464a074d3d96c1b86f9e8960db4a3e  preflight/uiRegression.log
8bbd2ba55ce460b9d5118b47934447b9396aba2a4220a0a79f8b1c262796c8d6  preflight/refresh-native.log
```

Next extend the mounted late-refresh cases to the Paradroid and Aztec CRT displays, especially disposal and pending reads when switching games. The shared code checks used test boundaries on those games this round. The original Aztec D64 stays local only. Genuine authenticated acceptance is still outstanding. No backend, registration, access, pilot, score storage, deployment or ref changes. Preserve newer main and recalculate the entire Arena cache chain before any future authorised production integration with independent review, CI and Master Control.

## 28 December 2026 — Mounted refresh proof and native preparation

At c2f8fe649efdcbc55adef46e7a76459c83bb15f9 the following local commands passed with the global fetch guard. Counts include the new ordering tests.

- 444/444 shared, lifecycle and cache tests. `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test tests/arena-{supabase-{ranked-run,transport,result-cache},top5-host,top5-dropzone-host}.test.mjs tests/high-score-arena-{participation,aztec-staged-integration,aztec-private-pilot,paradroid-*,pilot-cabinet-mount,native-*,shared-board-reader,auto-refresh}.test.mjs`
- 100/100 selected cabinet and diagnostic tests. `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-skip-pattern='actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through' tests/high-score-arena-sierra-heliohost-ui.test.mjs tests/high-score-arena-result-diagnostics.test.mjs`

Extended the two existing positive original cartridge tests to delay the final automatic board while allowing the member best to arrive. The manual refresh must render the original score, then the older response must cause no additional cabinet repaint even for identical values. No gameplay, thresholds or admission changes. Syntax passed. Next run `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern='actual (Sierra|Dropzone) CRT' tests/high-score-arena-sierra-heliohost-ui.test.mjs` to qualify the new check, still isolated with no external access.

## 28 December 2026 — Order successful refreshes across Arena hosts

Detached offline work only. The board reader now allocates a sequence when a settlement or other refresh starts. A later successful response wins in either arrival order, including valid empty boards. Failed reads do not supersede successful reads. The automatic entry panel retains its per-member and per-attempt checks and lets later focus reads settle independently. No new requests, no active flags or scoring policy changes.

- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern="overlapping|out-of-order|pending private" tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-shared-board-reader.test.mjs` passed 40/40 after the fix.
- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern="newer focus snapshot" tests/high-score-arena-sierra-heliohost-ui.test.mjs` passed 6/6 through the mounted Crossfire and Dropzone fixtures. The same new tests against the original runtime in preflight/before failed 4/6 (930 replaced or obscured 1250), with both sign-outs passing. An initial symlink to that runtime was denied by the sandbox, so the comparison used a local copy.
- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern=arena-board-reader tests/arena-supabase-result-cache.test.mjs` reproduced three stale imports, then passed 3/3 after aligning the reader to the existing detached Arena revision. All six changed modules passed node --check. This is not a release revision. Recalculate all imports and service worker on a separately approved future integration with real main.

Next run the shared, UI and diagnostic regressions with external fetch disabled. Signed-in production acceptance, the closed games and original local-only Aztec disk remain separate.

## 28 December 2026 — Offline board and personal best ordering failures

Detached parent 18ebf662d7c24570922e6b369ac0c775898964ba. Main remains e4eedf7955dba620b4738d9aa0cd4e6719d726eb. Matched eight related files to the parent. Added in-memory timing tests across four game profiles, using the real three hosts and shared panel. Synthetic test boundaries only, with no production calls, eligibility or score writes.

`node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern="overlapping|out-of-order|pending private" tests/high-score-arena-paradroid-ranked-cabinet.test.mjs tests/high-score-arena-shared-board-reader.test.mjs` produced 20 passes and 20 failures before any implementation change. In each game a slower automatic board could replace a newer manual result, including an empty board. If the automatic reply arrived first it could suppress the later manual result. A delayed settlement personal best could overwrite a fresher focus read or invalidate it before delivery. Sign-out and member replacement tests passed. Next order by request start and successful delivery, preserve failure recovery and member isolation, then qualify related local suites. No branch movement or release.

## 28 December 2026 — Paradroid consecutive games passed offline

Tested detached 04bda8266c23d28d65010f5856711b134e5f737f, Node v24.24.0. Matched 58 loaded JS dependencies to that tree by Git blob ID and verified that reinserting the extracted helper reproduces the prior qualification script byte for byte. Pinned Paradroid CRT SHA-256 996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8. Both scenarios used normal joystick input, a single cold boot each, original record-entry menus and a fresh receipt at the second briefing. Same-session token rotation and repeat sign-in notifications preserved both runs.

| Mode | First stable final at PAL 5004 | Fresh GAME ON at 6633 | Second stable final at 19984 | Local request sequence |
| --- | --- | --- | --- | --- |
| --repeat | 50 accepted | 0 | 75 accepted | start, finish, start, finish |
| --repeat-withdraw | 50 local only | 0 after opt-in | 75 accepted | start, cancel, start, finish |

Both exited 0. The second case silently changed stored consent after a positive display, without a storage or focus notification. Receipt one was cancelled once without a score. Re-enabling never adopted the old result. Each accepted score refreshed the three Top 10 views and private personal best exactly once. The test checked anonymous board vs authenticated private requests, current session, receipt identity, nonce, score and 25 stable frames. All RPC responses were in memory.

Commands from isolated workspace with this local preflight (global fetch denied, any attempted call fails the process):

```js
let calls=0;
globalThis.fetch=()=>{calls++;throw new Error('External fetch denied');};
process.on('exit',()=>{if(calls){console.error('Unexpected fetch',calls);process.exitCode=1;}});
```

```sh
node --permission --allow-fs-read=. --import ./preflight/offline.mjs scripts/high-score-arena/qualify-interrupted-fire.mjs paradroid --repeat
node --permission --allow-fs-read=. --import ./preflight/offline.mjs scripts/high-score-arena/qualify-interrupted-fire.mjs paradroid --repeat-withdraw
```

Local SHA-256 evidence

```
88c103952829db6c523dc6e70fd5f6d9c00fcaa32858cea809778d123a62bf23  preflight/repeat.log
b47a7ed7240c1439a7fb0d44f154c25ee10feacf233f261ecf710a1a721d55dd  preflight/repeat-withdraw.log
1cbf356aeba69d6ca0eb4f3d6905a828e12f3b85044f8c166dc53775297b1e5d  preflight/offline.mjs
```

Next offline case to check is an earlier delayed board refresh returning after a consecutive game has already refreshed the board, with a member change during a pending private best read. Preserve the public rows and clear private state. Genuine member acceptance remains separate. No hosted gameplay, enrollment, pilot, database actions, access, production scores, branch or cadence changes. Keep the original Aztec D64 strictly local and reconcile main, documentation and cache at any future coordinated integration.

## 28 December 2026 — Paradroid two-game offline replay prepared

Detached from a8d5340d5f7120566d680ab85696782690c16e49. Main e4eedf7955dba620b4738d9aa0cd4e6719d726eb advanced one commit from d13a07e6 with no Arena, C64 or service worker paths. This older development chain must never replace intervening main work. No ref, deployment, backend, account or access changes.

Extracted the existing joystick heuristic unchanged into paradroid-offline-input.mjs. Added two modes to qualify-interrupted-fire.mjs to measure two original CRT finals, fresh zero, same-session rotation and opt-out without an event. The real cabinet and transport use an in-memory RPC fixture. No account, stored scores or machine state injection. All three scripts passed node --check. Native evidence pending. Next run `node --permission --allow-fs-read=. --import ./preflight/offline.mjs scripts/high-score-arena/qualify-interrupted-fire.mjs paradroid` with each of `--repeat` and `--repeat-withdraw` in the isolated workspace with global fetch denied. Keep authenticated acceptance and the original Aztec disk separate.

## 27 December 2026 — late withdrawal verified offline

Runtime f0713b3b4973ac123dfa506325de136ce662c4db. Added four replacement-session safeguards to the UI tests and assertions distinguishing observed, submitted and uncertain scores. Final command `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-skip-pattern='actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through' tests/high-score-arena-sierra-heliohost-ui.test.mjs tests/high-score-arena-result-diagnostics.test.mjs` passed 94/94, including 20 silent withdrawal cases. The earlier 88 are included. The separate 369 shared tests also passed. A changed account or new session stopped cleanup at the session read. No cancellation was sent through the replacement identity. An already dispatched, unconfirmed finish retained status-only recovery. All client calls were confined to local fixtures.

- Original Crossfire and Dropzone CRTs passed the two native opt-out variants described at 20a6b18b. Used separate Node processes with --test-name-pattern='native Crossfire opt-out' and 'native Dropzone opt-out'. Both first games stayed local and required fresh input after re-enabling. Each second game produced one fixture finish and one board refresh. Dropzone reached 280 twice with only the fresh result shown as the best. Sign-out cleared that private display and retained the public projection.
- Original Paradroid and Aztec CRTs passed --withdraw at 529c1b718945deac704a855fd14df206f6af1ac8. Both delayed first replies led to cancellation of the correct receipt with no pulse. After re-enabling and a new press, Paradroid entered gameplay on PAL 1000 and cancelled on focus at 1050. This run did not reach Paradroid game over. Aztec started at 1170 and retained a first local final of 10 on frame 1536 after 25 confirmations. Neither published any result. Replay log SHA-256 b29a135fb525396af3390e3c119ade190ba9a56ee1081e5d447da9b71c8b4cbc and 3e2983c81de3b1959672d74a3e4d01d0906f91c9a7ba2872f081a0a26356538d respectively.

Next verify the original Paradroid positive terminal and repeat-play route against the updated transport under delayed preference changes. Keep the original D64 local-only. The new browser preference check covers ordinary participation transports. No new private pilot qualification is implied. Preserve separate scoped admission and server controls. No real member acceptance, credentials, production access, scoring, registration, ref, release or schedule changes. Reconcile intervening main changes and cache revisions before any separately coordinated review and release.

## 27 December 2026 — delayed consent replay for Paradroid and Aztec

Added --withdraw to the pinned mounted CRT replay. Use separate in-memory receipt identifiers for late admission, fresh FIRE and cleanup. The first attempted start silently loses consent before its reply. Check that the old press is discarded, the controls return to local play and only a new press can start a game. Check Aztec through a native first final with participation switched off and exercise focus cleanup during active Paradroid play. No real accounts, disk image, new access paths or score storage. Node syntax passed. Next run `node --permission --allow-fs-read=. --import ./preflight/offline.mjs scripts/high-score-arena/qualify-interrupted-fire.mjs paradroid --withdraw` and the equivalent aztec-challenge case. Crossfire and Dropzone silent withdrawal runs use the preceding temporary test copy with each game selected separately.

## 27 December 2026 — before native withdrawal checks

At f0713b3b4973ac123dfa506325de136ce662c4db the 16 shared suites passed 369/369 and the mounted Crossfire/Dropzone cases passed 88/88 including the 16 targeted tests. Commands with Node 24 and a local fetch-denying preload:

- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test tests/arena-{supabase-{ranked-run,transport},top5-host,top5-dropzone-host}.test.mjs tests/high-score-arena-{participation,aztec-staged-integration,aztec-private-pilot,paradroid-*,pilot-cabinet-mount,native-*,shared-board-reader,auto-refresh}.test.mjs`
- `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-skip-pattern='actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through' tests/high-score-arena-sierra-heliohost-ui.test.mjs`

Next exercise native input with the original verified Crossfire and Dropzone CRTs. Temporary offline copy of the mounted suite at tests/offline-withdrawal.mjs, SHA-256 6dd77579f8dfed9d782d7e806dee0ba0626dfe2446399c01caac9909bc1733b8. In the two native opt-out tests only, omit the focus dispatch and immediate wait for cancellation directly after setting the preference to no. Verified four lines removed. Retain all completion, cancellation, fresh input, refresh and result assertions. Run `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern='native (Crossfire|Dropzone) opt-out' tests/offline-withdrawal.mjs`. Do not ship a second copy of the suite. This is a silent withdrawal variant, separate from the original focus cases.

## 27 December 2026 — consent between request and reply

Detached from a79a2e12b5e51fb9df5ab43e97d7adea36c705f1. Website main d13a07e6cdd3f629eceae1816be78ee27c090807 adds one change since d04bc7dc with no C64 or service worker overlap. Keep the separate main history, documentation, cache and releases intact.

The first 12 mounted Crossfire and Dropzone tests reproduced 10 failures before this change. A silent opt-out or storage failure let a delayed reply release F1 or FIRE. Withdrawal at game over, during the final session lookup, or after a definitive busy refusal let a finish or retry go out to the fixture. Both already-sent positive controls passed. Rechecked participation on receipt and before scoring, including after asynchronous session reads. Only a local pre-dispatch decision or an explicit busy refusal permits a withheld finish to retire the original receipt. No additional per-frame reads. Scoped pilot factories and access flags unchanged.

`node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern='silent withdrawal' tests/high-score-arena-sierra-heliohost-ui.test.mjs` now passes 16/16 including lost and malformed replies that stay status-only. No hosted requests. Next run affected shared regressions and pinned native replays for late opt-out and a fresh press. Still offline only.

## 27 December 2026 — offline session and original disk results

At 840fa96266ddc572e3ce281b3c3d63cd830b6f4f, --reset-overlap passed with the command below. Two real RESET calls shared a stage. A late first stylesheet was removed once at frame 1683, leaving the second cabinet and both local displays intact. Frame 1684 confirmed the first local final of 10 at 25 frames. Another RESET mounted a clean cabinet. The local D64 stayed write-protected with its pinned digest, scoring closed. Log SHA-256 827623ff6b2cdc5e208f086bb649acb3e731702a46300373a3bf759e5e67475f.

- The earlier mounted UI process on 4d460b4f passed 77/77. Command `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern='^(?!actual |native .*opt-out|Dropzone early FIRE)' tests/high-score-arena-sierra-heliohost-ui.test.mjs`. The negative filter also matched via suite context, so five native tests actually ran, including Crossfire F1 and opt-out, Dropzone early input, two consecutive completions with board refresh, and opt-out with fresh FIRE. The transport responses were in memory.
- After restoring the private factory, `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-skip-pattern='actual (Sierra|Dropzone) CRT|native (Crossfire|Dropzone) opt-out|Dropzone early FIRE through' tests/high-score-arena-sierra-heliohost-ui.test.mjs` passed 72/72. Those cases overlap the 77 and do not add to them. The five long UI cartridge cases were on the earlier variant only. Separately the corrected runtime passed the 364 shared tests, five new retry cases and both original Paradroid/Aztec CRT --session replays recorded below. All fetched code and test changes were read back against the detached tree. This is offline evidence, with no hosted calls from the game tests.

Next investigate a consent withdrawal after dispatch but before a delayed acknowledgement when focus and storage events have not yet arrived. Distinguish pre-dispatch prevention from safe disposal of a confirmed receipt. Retain the approved scoped transport, closed non-Crossfire gates, local-only D64 and separate signed-in acceptance. Future integration must reconcile current main, documentation and cache imports and obtain independent review, CI and Master Control coordination. No refs, deployment, registration, database, scores, access, pilot or schedule changes.

## 27 December 2026 — overlapping local Aztec RESET mounts

New --reset-overlap harness case. Hold the first real cabinet's stylesheet promise across a second RESET on the same stage and deliver it on confirmation 24. Check stale disposal and the second cabinet's frame 25 on both surfaces. Original local disk remains write-protected, ineligible and outside the repository. Syntax passed. Next run `node --permission --allow-fs-read=. --allow-fs-read='../disk27-private/Aztec Challenge.d64' --import ./preflight/offline.mjs scripts/high-score-arena/qualify-aztec-owner-d64-local-loader.mjs '../disk27-private/Aztec Challenge.d64' --reset-overlap`. This only changes the offline script. The newer main's D64 test pins v365. Never carry over the old detached cache or overwrite that test.

## 27 December 2026 — mounted session replay and busy retries

Candidate 14e61206fc76203d22ac946cf1adf02bcad6bcaf passed `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test tests/arena-{supabase-{ranked-run,transport},top5-host,top5-dropzone-host}.test.mjs tests/high-score-arena-{participation,aztec-staged-integration,aztec-private-pilot,paradroid-*,pilot-cabinet-mount,native-*,shared-board-reader,auto-refresh}.test.mjs` (364/364, 16 suites matching the parent, including the private Paradroid identity assertion). Added five retry cases to tests/high-score-arena-participation.test.mjs, 5/5 with --test-name-pattern='pending start retry'. A definitive busy reply allowed a repeat only for unchanged participation. Silent opt-out, opt-out then opt-in, rename and disposal all prevented it. A mismatched display name was refused before dispatch.

Node 24, fetch denied, `node --permission --allow-fs-read=. --import ./preflight/offline.mjs scripts/high-score-arena/qualify-interrupted-fire.mjs paradroid --session` and the same for aztec-challenge. Original verified CRTs with the actual emulator, mounted controllers and transport, local DOM, fixture sessions and in-memory responses. No wire request from the first press when a different session resolved. A fresh press survived rotation and repeated sign-in. One start with the refreshed token and eight request fields. Observed gameplay at PAL 985 (Paradroid) and 1155 (Aztec). Same-session renewal stayed active. Replacement of the session for the same member returned each host to idle, no finish or cancel under the new session, no board result or best over the next 100 frames. Output SHA-256 04a8f255777e69ebc2440e46f778773cdc4889951c43522ccc73d7f3108d801c and f81b2d385b2c41d4ed38a8c6851850e8fe0fc60e9e92b5afa941e356dbaa4371 respectively.

Pending mounted Crossfire/Dropzone suite from 4d460b4f, including genuine CRT input against in-memory replies. Preserve separate pilot and game eligibility requirements. No production or authenticated acceptance.

## 27 December 2026 — preserve the separately bound private transport

Offline candidate 4d460b4f8233f3af4a9eb13b80c9a3fdf5598f94 passed 363/364 shared tests. The private Paradroid cabinet contract requires forwarding its exact scoped transport. Restored the original private factory for all three closed cabinets and removed changes inside openArenaHostedPilot. The new start binding is confined to ordinary cabinet starts. The original scoped path already enforces the admitted session. The unchanged private transport check and all 12 new pending-read cases passed together with --test-name-pattern='private Paradroid cabinet|pending membership'.

Added optional --session replay to scripts/high-score-arena/qualify-interrupted-fire.mjs using the actual client transport with in-memory fetch, inert identities and pinned original CRTs. Syntax passed. Next verify held input across a silent session change, token renewal before and after dispatch and mid-game replacement, then rerun the affected lifecycle tests. This remains offline evidence only.

## 27 December 2026 — session ownership at native start, before cartridge replay

Detached from 67fc5138ef5dbb2e9531af003356e341582005e9. Compared 71325ee8 to d04bc7dcdf2e184a3b1431fab30fd35ec91653b6, two newer commits, no overlap in the six Arena runtime files or this UI suite. Main has independent cache, D64 test and documentation changes. Preserve them separately. No branch or access changes.

The mounted Crossfire and Dropzone fixtures each lost a valid press to a repeat sign-in or refresh before getSession resolved. Each also sent an in-memory start request for a different account, replacement session, late sign-out or silent opt-out. No server acceptance implied. The four cabinets now capture participation at transport creation. The transport binds before waiting and rechecks before each start dispatch, keeping prior receipt cleanup and server admission intact. No credentials added to payloads, diagnostics or state.

Node 24 with the fetch-denying preload, `node --permission --allow-fs-read=. --import ./preflight/offline.mjs --test-isolation=none --test --test-name-pattern='pending membership' tests/high-score-arena-sierra-heliohost-ui.test.mjs` failed 12/12 on the prior code, then passed 12/12. Next test token rotation and replacement in mounted original CRTs and check lifecycle, private admission and settlement regressions. No production qualification, service worker version, pilot, score or signup changes.

## 27 December 2026 — interrupted FIRE and mounted cabinet results

Detached candidate 2727b2c150cf93d69282164d75ea29f3073fe633 on the earlier offline consent work. No ref changes. Replayed the repository's verified original CRTs and ROMs through the actual emulator, automatic participation panel and controller with a minimal document, local fixture account and in-memory transport. No real authentication or native browser layout claim.

- Paradroid reached GAME ON at zero on frame 986. After a consent change, the late first reply was cancelled once and the held press stayed suppressed. A release and fresh press started the second game. Opting out in play cancelled it. No finish, board publication or restart in the following 90 frames. Log SHA-256 5e36b8508d83cc570280d95c1d50e7b9b7dde1cc3bfb4ed38d49a3b346ad4ba7.
- Aztec Challenge CRT stayed on the card after eight input frames. The updated staged panel prompted a hold. A deliberate physical hold on the second reservation reached gameplay by frame 1155. One five-loss finish refreshed three Top 10 displays and personal best once. The retained first final was 10 while native continuation reached 20 at frame 2098. No third start. Log SHA-256 2a3bc6332cc1ef05d2e37b0ed35d790d00bcb7fdf7bdd73170c8a5ebbdcd15a9.
- Shared host revision e9330aa4 passed 125/125, including the four formerly failing cases. Verified all 75 local C64 JavaScript modules and nine suites against that tree. With the later cabinet update, six focused cases passed including the three new prompt tests. The two additional delayed settlement regressions from d83ff318d00500f434e077a3eb2eac6da54d9dc0 also passed with the updated host. Keep those test files as comparison sources only when integrating.

Local commands used Node 24 with `--permission --allow-fs-read=. --import ./preflight/offline.mjs` and a local fetch-denying preload. Run `node scripts/high-score-arena/qualify-interrupted-fire.mjs paradroid` and the same with `aztec-challenge`. The shared regression command was `node --test-isolation=none --test tests/high-score-arena-{paradroid*,aztec-staged*,aztec-private*,native*,pilot*}.test.mjs`. The mounted harness, native fixture scripts and staged tests do not grant pilot access.

Next check native Paradroid start continuity under delayed same-session refresh and hard session replacement. Keep the original D64 local-only, independent of the disabled CRT path. For any future release reconcile main, consent work and cache chain, obtain independent review and full CI and coordinate with Master Control. Live signed-in play and separate activation remain outside this offline checkpoint.

## 27 December 2026 — staged Aztec FIRE prompt before mounted cartridge replay

With 01c280748ccaec05f79d03dc99dc78b0519622a8 a separate deliberate FIRE hold started the original Aztec cartridge by PAL frame 1155. The local first five-loss final stayed at 10 through a continuation to 20. Only the fresh request reached the fixture finish, board and member best. The first delayed request was cancelled. No automatic retry was added.

Three new cabinet tests initially failed because an acknowledged reservation displayed active scoring while the native game was waiting. The detached cabinet now displays HOLD FIRE TO START THE GAME until the observer detects gameplay. Retry, timeout and opt-out passed 3/3 using `node --test --test-name-pattern="Aztec pending FIRE prompt" tests/high-score-arena-aztec-staged-integration.test.mjs`. Native score rules, timeout and physical controls are unchanged.

Extended the read-only native replay to use both actual cabinet adapters, local document fixtures and window focus. Syntax passed. Next verify real cartridge frames, prompt change, disposal of stale requests and mirrored board updates. Offline only. No eligibility, access, release or media changes.

## 27 December 2026 — native short FIRE result and explicit retry probe

e9330aa4df2bf5390db5c6ae362cb098f8983ddb passed 125/125 Node tests across nine suites for the shared observed host and its adapters. Original Paradroid passed, reaching GAME ON zero at frame 986 on the new request. A second opt-out during play cancelled the new receipt, leaving 90 frames free of automatic restart. The first delayed reply had already been cancelled exactly once.

The Aztec CRT rejected the same short tap sequence. The native observer armed but the cartridge stayed on its zero card from PAL 1028 through timeout at 1628. The receipt cancelled, no finish. An isolated diagnostic replay reproduced this, trace SHA-256 ec15e61657ecb81a8aed96d9d303bcbcd6d58ae11554b9620e2477691da99d0e. Next test a deliberate second physical hold after 60 neutral frames with no automatic pulse or new reservation. Keep the eight-frame failure visible and preserve disabled scoring. No hosted activity.

## 27 December 2026 — pending FIRE correction before native runs

Detached follow-up to cd14aaba6f5e15ce26041e749def7f95e2139a4d. The shared Paradroid and Aztec host now invalidates a starting or booting reservation if the observer ceases to be ready before arming. The original four failing tests now pass 4/4. Each checks a single cancel, no injected FIRE and a fresh start on a new press. Acknowledged finishes are outside this change. No hosted or account actions.

Added `scripts/high-score-arena/qualify-interrupted-fire.mjs` with pinned original cartridges and ROMs, the existing controllers and participation code, a fixture identity and disposable in-memory transport. Syntax passed. Next run with each game name and check that a delayed reply cannot start either game even after re-enabling. Check Paradroid opt-out during play and Aztec continuation after the first five losses. No claim of genuine member or public qualification. No cache change or release.

## 27 December 2026 — Paradroid delayed FIRE regression, isolated

Current main 71325ee89ac392f8eccef89e1ea6a53b643f2409. Continuing from detached 7d5d9f266b48569a68ba95521c16c3b6fdbd919d. In the staged Paradroid controller a delayed reservation can survive an interrupted briefing if another 25 ready frames arrive before its acknowledgement. All four new fixture cases failed. After gameplay, terminal, score change or unreadable input the old request reported ranked start and injected FIRE (239 with physical input 255). No production incident inferred.

Run `node --test --test-name-pattern="Paradroid stale admission" tests/high-score-arena-paradroid-native-controller.test.mjs` with Node 24 read-only and fetch blocked. Failure log SHA-256 de1f83ceec037bf20eb929fae6e04e18dbee8b48881bf11e9b168a66e8c88f50. Next retire an unarmed reservation when its qualified boundary is lost, preserve valid starts and qualify both controllers with original media offline. No refs, deployment, pilot or live account activity.

## 27 December 2026 — Aztec SWAP DISK at 24 confirmations passed offline

Ran detached 7f2708e4741618ce42bb32462a4a34076aa619e2 with Node 24 read-only permissions, an external fetch blocker and the private image supplied locally. Command `node scripts/high-score-arena/qualify-aztec-owner-d64-local-loader.mjs <private-d64> --swap-boundary`. Used the actual app loader, SWAP DISK, frame observer and RESET with the local document and module fixtures.

After PAL frame 1683, the original D64 had 24 confirmations. Reinserting the same bytes created a new disk object, preserved RAM and cleared the local cabinet. On frame 1684 an independent observer reached 25 with a local 10. Neither the disposed desktop nor phone panel adopted it, including a deliberately delayed callback. RESET did not remount the cabinet or queue an automatic start. The image remained f9157e8ddcf63f01c0266ee7ca80a4efa6b481ec08896c7271a2ae1aa69c0e94. Log SHA-256 137344f3e17c2f565029a6bf6fc132efebf586acc92306b88ed58b6643757597.

Keep this detached. The D64 remains local-only and this does not establish eligibility or fair play. The focus correction still needs fresh cache reconciliation, review, CI and Master Control coordination before any release. Next offline work can check interrupted native FIRE admission on the Paradroid and Aztec CRT controllers. Genuine signed-in acceptance remains outstanding. No hosted calls from the tests, database or registration work, pilot, score writes or changes to refs.

## 27 December 2026 — Dropzone replay passed, original Aztec disk swap prepared

Native test from 9837cbe99109a9fd575ee3c38d90da33e51c9e68 passed on the original Dropzone cartridge. Eight FIRE frames per start, first receipt cancelled on focus during activity, first GAME OVER local, early FIRE blocked, no adoption on re-enable, fresh FIRE at the legend and one fixture finish for the second 280. The public row remained while sign-out cleared the personal best. Log SHA-256 2cbae1efbe4be4f0c785f9995bc163e5ae4220e4eb3d963cfb724db7f5137650.

Two new delayed admission cases passed for Crossfire and Dropzone. Restoring consent before a late reply gave one cancellation and no stale native input. All four member display tests passed for old focus replies arriving after a new member signed in. One compact board test passed for withholding private and closed projections. These use a local document, fixture sessions and RPC and inspect the cabinet event data, without testing actual browser layout.

Node 24 with read-only permissions and a fetch-denying preload. Run node --test with --test-name-pattern='native Dropzone opt-out|delayed admission cannot start|cabinet paint cannot|compact cabinet drops' on tests/high-score-arena-sierra-heliohost-ui.test.mjs. The native test ran separately before the seven short tests were appended.

Next use the previous offline D64 harness with the new --swap-boundary option. Node syntax passed. Test a same-byte reinsertion before the decisive PAL frame and RESET after the swap. No image or firmware included. All 75 locally loaded C64 JS and MJS sources checked against main 71325ee89ac392f8eccef89e1ea6a53b643f2409, with just the detached participation fix different. No release or live gameplay qualification.

## 27 December 2026 — offline Dropzone consent replay prepared

Detached on 71325ee89ac392f8eccef89e1ea6a53b643f2409. Carried the participation correction and focused tests from d83ff318d00500f434e077a3eb2eac6da54d9dc0. The previous UI and participation suites were append-only against this baseline. Kept current cabinet views and new display events. Added a two-game original Dropzone CRT replay to check focus opt-out, local completion, restart gating, a fresh FIRE, refresh and personal best clearing. Node syntax passed and the 82,144-byte CRT matches SHA-256 0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7.

Next run the new case in the read-only Node harness with external fetch denied. Simulated member and RPC only. No production changes, registration, pilot, hosted jobs or branch updates. This comparison object has no release cache revisions and must stay offline. Real signed-in qualification remains outstanding.

## 27 December 2026 — Responsive cabinet artwork, PR #3453 (branch only)

Presentation only on #3453. The compact board supplies its public model and the existing automatic participation panel supplies its validated personal best for the active game. No added score service, account lookup, eligibility or submission change. Private and closed models are withheld. No authoritative personal rank field is available, so no personal rank is inferred. Chromium mobile-bezel-browser.mjs passed with fixture scores including member clearing and private withdrawal. Reconcile app.js, arena-entry-panel.mjs and cache with #3470 before protected release. Live signed-in acceptance remains outstanding.

## 27 December 2026 — Arena #3470 cabinet startup qualification

On e66f11babf, hosted run 52141477131 failed at the exact desktop bootstrap URL. HTML and bootstrap already use 20261227_arena_results_v1. Reproduced the stale URL failure under Node 24.24.0 using those three actual runtime files. Updated only the two expected URLs in the desktop artwork bootstrap test. The exact import, off switch, compatibility and protected-game checks passed 4/4 locally. No production code, admission policy, media or scoring changes in this correction. Keep all hosted checks and obtain fresh reviews for the final commit. Check main and v363 again before release.

## 27 December 2026 — checkpoint for the next coordinated Arena release

Continue on the existing `fix/arena-dropzone-board-status` branch. Source checkpoint `3423ba0bdb778c82148865141d8805f5f02a21e1` followed by `692992bf41bc1b083a0eae9104626e6db964d595`, which only renames the unchanged cache test so the existing CI filter and command pick it up. Relative to website main `0431cfba876b86287c538b70a9f3f6d13f5c56d0`, the rehearsal covers 24 paths including this workstream record. Keep the isolated v361 and prior v363 numbers out of release decisions. Recompute against real main and preserve every intervening change after Master Control confirms live readiness. No registration work or release action in this checkpoint.

Offline checks used Node 24 with filesystem reads only, test isolation disabled and a preload denying and counting global fetch attempts. Counts below overlap and must not be added together.

- The existing `node --test tests/arena-supabase-*.test.mjs tests/arena-top5-*.test.mjs` selection passed 256/256 locally, including all 32 cache tests. No workflow change.
- Host, participation, cabinet admission, result diagnostics, preview integration, automatic refresh, native FIRE/start and board-reader checks passed 54/54.
- The mounted Sierra/Dropzone UI, Paradroid ranked cabinet and Aztec staged integration suites passed 135/135 with zero unexpected global fetch calls. This includes one original Crossfire and two consecutive original Dropzone cartridge runs with mocked scoring, guest F1, personal-best and logout coverage. The prior 28 blocked calls are resolved. Local run log SHA-256 `ee62d4c9a6de41db3477ec245a0b73006103972cc76d93bb2f77712b06b7dedd`.

Read-only comparison matched all three installed games against the client profiles for media, catalogue, final type, score bounds, rules and terminal frames. No duplicate owner per game, invalid slot or score above the corresponding best. No score or access mutations.

For manual LOAD after separate eligibility and consent, the catalogue selections are `/emulator/c64/?game=owner-crt-more-dropzone` and `/emulator/c64/?game=owner-crt-more-paradroid`. A qualified private test would also require exactly one `arena-pilot=1` parameter and a valid server grant. The Aztec catalogue link `/emulator/c64/?game=owner-crt-more-aztec-challenge` selects the closed CRT, never the local-only D64. No qualified signed-in Aztec route yet. No autoplay, grants or game starts on production during this check.

Next verify fresh main and cache compatibility in the coordinated slot, obtain full CI and independent review on the real candidate and verify the protected merge and served assets. Separate genuine signed-in attempts and physical-device evidence remain outstanding. No automatic pilot, public enablement or incompatible database installation.

## 27 December 2026 — isolate member best reads with the existing score client

At `cf1ab7b73ea546a7fa25eb2e84c2994262307e7d`, 175/175 focused tests passed including the cache, staged cabinets, D64 and controller tests. The earlier `f1a7b3d15eee48ed0c0d67d04b799cddcab05c85` five-suite pass of 268 assertions was **not clean**. The offline guard blocked 28 global fetch calls and exited 1. Reproduced on both Crossfire and Dropzone. A trace identified the entry panel's private personal-best read outside the injected score client.

Passed each preview's existing fetch implementation through the automatic panel. Preserve the normal default transport and the separate pilot factory. Added a private-best fixture separate from public board data, member-only initial and focus-read assertions, logout and guest checks, and checks of PB labels on consecutive higher and lower finishes. The two new reader tests failed before the change and passed afterwards. Both consecutive-game PB cases passed with the new assertions. Next run the modified mounted suite including original cartridges with global fetch denied, then reconcile before release. No live submissions, approvals, grants or flag changes.

## 27 December 2026 — complete the observed-game import chain

On `f1a7b3d15eee48ed0c0d67d04b799cddcab05c85` the new offline session and guest cases passed 83/83. Extending the cache test then exposed nine stale or unversioned imports on the two staged routes (23/32 passed before repair). Pinned Paradroid and Aztec cabinet/controller paths through the shared observed host to the same result modules as Crossfire and Dropzone. All 32 cache cases now pass. No new eager dependency, scoring flag, media or admission changes. Next check the staged and local-only cabinets and controllers with the network denied.

Live guest check on the existing site at 1363 CSS pixels wide used the catalogue game links without autoplay, then manual LOAD. Crossfire showed the local-score guest notice and both boards had 4 filled slots of 10 including the known score. REFRESH TOP 10 showed a pending state, then cooldown and re-enabled with both boards intact and no horizontal overflow. Dropzone, Paradroid and Aztec each displayed SCORING CLOSED in both views. The Aztec catalogue link selects CRT, separate from local D64. These checks cover the deployed baseline only. The protected backend uses the authenticated member and session proof, restricts private best reads to the same member, and replaces the best on improvement within a matching media and rules version. Live signed-in play remains unverified.

## 27 December 2026 — Arena result refresh and ownership rehearsal

Detached checkpoint only. Website main `0431cfba876b86287c538b70a9f3f6d13f5c56d0` has no Arena or service-worker overlap across the 31 intervening commits since #3443. Reconciled all 18 paths of `ac0ea2536f42cc7db5d5c4d9180b509395c88ab0` by Git blob with main. Main is v360. Use v361 only for this standalone comparison. Discard that number and recalculate from actual main after the coordinated release. The earlier isolated v363 result (216 tests) included an unmerged dependency and cannot qualify this commit.

Added offline coverage for rapid guest F1 across two Crossfire games and bound parallel board and personal-best reads on Dropzone and Paradroid. Distinct receipt IDs and nonces cover old responses arriving on either side of a new refresh, prior finish replay, recovery by status only and replacement sessions. Both modified suites pass Node syntax checks. Next run targeted tests with external network denied.

Read-only Supabase checks found all four expected pre-Aztec function source hashes, four RLS tables, no direct table privileges for anon or authenticated, and no active pilot. Under anon, limits 10/1/0/100 gave Crossfire 4/1/0/4 rows and zero for each other game. The known Crossfire and Paradroid scores remain stored. The Aztec registry and migration are absent. #3443 is a closed local D64 path. Do not install the incompatible CRT candidate or grant access. No real signed-in completion evidence added. Release still needs fresh main and cache reconciliation, Master Control coordination, exact-head review, CI and served checks.

## 26 December 2026 — fresh-main reconciliation and all-three native consecutive evidence (branch only)

Fresh website main `1dcc3ddfbb8e6761d7ba4bdf8235a30237fe74b5` includes Master Control #3461 storage exclusions. Backend main remains `8e22d34e586ef9cd109ae8f788724cd608579c05`. Storage changes affect seven workflow/script/document paths only; no Arena runtime changes. Prepared two-parent reconciliations #3387 `41f216561657f10722e213ab0fba088f77206ee0`, #3458 `69318402a6b94f7e3ae72b6167f42f2cd9f1fc46`, #3443 `453b28d61f3b24ff4c6e4a1afe387ab1877283d3`. Actual Git compares against new main contain exactly the original 14, 7 and 2 intended paths respectively; compares against old candidate heads contain precisely the seven storage paths. Shared continuation doc was an exact independent prepend on each side; combined both unchanged prefixes plus identical historical suffix. PR refs remain held while old hosted workflows run; fresh reviews and exact new-head qualification still required. Do not overwrite the Master Control storage release or restart already-running expensive CI. Fresh main postpush deployment pending; #3387 must precede #3443. Current #3387 18/23 hosted success, #3458 5/6, #3443 4/4 on prior reviewed heads; no failures at capture. No protected merge/deployment in this continuation.

| Game | New local original-media evidence (no production network or scores) | Production/acceptance |
| --- | --- | --- |
| Crossfire | Approved catalogue original 65728-byte CRT SHA-256 0c60e852f438ab9b6b325a1ecedb69ae1bbff9d1519584e52d6bb31df26c14ab, pinned firmware. Mounted existing preview and entirely inert injected/default RPC; two consecutive 90 then 150, actual frames 1801/3272. Distinct receipt identifiers/nonces, rapid F1 gated before reservation, during play and pending settlement, exactly two native F1 presses/releases and start/finish pairs, same-session refresh, PB upgraded to 150, three Top 10 reads/ten ranks. Supplemental network-isolated local harness exit 0, log SHA-256 5c5a565f3571682c0e5fb638ef7541f74a547af28bb37763abc153b1350b0ee6. | Live existing public Top 10 and guest registration prompt previously verified on desktop; authentic signed-in production attempts and devices unverified. |
| Dropzone | Approved SHA-256 0bed973b322510b8a8b717fc7305ec54246dc3b00c0aa0f701702864c92253c7; original terminal and RAM-only 280, frame 4566, 25 stable frames, matching RAM hash. Actual mounted two consecutive 280 then 280, unique receipts/nonces, real restart legend, token refresh, fixture PB100 replaced, equal second accepted/not-ranked retains timestamp, board three reads and ten rows, local mobile toggle. Log SHA-256 3a487bed6302a60a99e08f0a830cf75e9e31868d2730462a446cdd6c323b6f62. | Public scoring remains deliberately disabled; no private window or authentic production submission. |
| Paradroid | Re-ran existing `node scripts/high-score-arena/qualify-paradroid-positive.mjs <local-output> --terminal --boundaries --mounted` with exact approved SHA-256 996dce6db737481d2df473cc61247499cb19ce1c33597f4a01e3cf75314a18d8. Exit 0; genuine first final 50 frame 5004 with 25 stable frames, no score regression; actual native record-flow restart, fresh zero, second actual 75 and terminal 75, PB improves from 50 to 75, 2 starts and 2 finishes with board/best refresh. Independent cold replay exactly matches mounted receipt and original boundary evidence. Local-only manifest SHA-256 fc5585e30b0d1fd11aabb6942cb5042c697811134a6a2e73cdf5f00adc88685b. No claim of live auth/token refresh in this specific harness. | Public scoring remains deliberately disabled; no private window or genuine hosted submission. |
| Aztec Challenge | Previously qualified native local CRT first-failure up through seventh-stage/tested first-final and consecutive simulated receipts preserved; D64 candidate rejected. | No fair authorized original replacement qualified; disabled backend #51 must not be applied for wrong media, even though #51/#52 are merged repository-only. No public or private activation. |

**Actual new source checkpoint:** existing `fix/arena-dropzone-board-status` advanced non-force onto fresh main and then exact `cd6ca095fdc0f00a1d5e4dc74624cfc89a185522`, preserving prior Dropzone fix and adding the matching Crossfire closed-vs-outage correction in the existing preview owner. New exact Crossfire runtime blob `0b9f33807f4b07baf07f8d78ec2bec592fca73c2`, existing UI suite blob `5692b283dc858cd1b730e3159b51583b96b20945`. Reproduced Crossfire baseline inconsistent CLOSED/UNAVAILABLE; local existing mounted preview test after correction: both CLOSED when disabled with zero reads, both UNAVAILABLE during genuine injected outage with one read, each 10 ranks. Both exact repository regressions ran together and passed 2/2 with default network fetch explicitly denied and zero unexpected calls. No flag, score, admission, RPC contract, CSS/layout, registration or backend changes. Checkpoint only; reconcile existing cache revision with #3387 and Master Control before opening qualification/release. Not merged, deployed or live-verified. Local supplemental harness files/logs are workspace-only, not new runtime or duplicate production architecture.

All four games retain separate implemented/tested/qualified/merged/deployed/live-verified/full-acceptance states. No full acceptance yet: private scoring closed until explicit fresh owner confirmation; genuine production auth/score round trips, physical tablet/mobile and fair replacement media required. £0; no automation cadence or other project changes.

## 26 December 2026 — consolidated Codex resumption and completion register (branch only)

Fresh website main `1dea45b702a99837c30379a5a1744283df3d1932`; backend main `8e22d34e586ef9cd109ae8f788724cd608579c05`. Two independent draft recoveries of isolated `0ed3217df015747781a5b14e873d02c0269386d5` (exact child of current main) overlapped. Canonical recovery PR #3458 retains parent head `5ed28da3efc4fe795b33094b78ebf6500ca2303b` and integrates #3459 exact head `1af674bd4706fd045c8252f97d4c306c903678b1` as another parent; prior histories and review receipts remain evidence, not permission to merge. Both had byte-identical workflow and CLI runtime (read-only competing finish conflict handling and explicit fresh LOAD); #3458 uniquely verifies unchanged UTC achievement time for equal/lower personal bests (six regressions), #3459 uniquely adds six browser observer CLI competing finish event-order tests and identifier-redaction assertions. Keep both unique improvements; exact #3459 CLI test blob `f4037c24b786b8d9dac3751102035644710d3afb` combined with #3458 observer/evidence tests passed 85/85 local (baseline 73/73; each branch 79/79). Reproduce: `node --test tests/high-score-arena-hosted-acceptance-evidence.test.mjs tests/high-score-arena-observer-cli.test.mjs`. The existing hosted workflow invokes both suites, no new schedule. No runtime, production scoring, flags, identities, media, cache, backend or other project change. Do not merge #3459 separately; qualify consolidated head, obtain exact independent review and coordinate fresh main before protected merge.

### Cumulative release and acceptance register

| Component | Implementation/testing | Merge/deployment/live acceptance |
| --- | --- | --- |
| #3458 / #3459 observer tooling | Consolidated and 85/85 local mocked/CLI regressions; fresh exact review and hosted CI required | Draft, not merged, no runtime change, not authentic production acceptance |
| #3387 D6 native score fairness | Reconciled `f390f802444c257d8a5d7aae2af098bca0f97d6b` on current main; concurrent independent 154/154 focused checks and clean old-head review. Exact new head `0d7c15c34b5ce80ead46841181898437fccd3709` fixes stale 2-line desktop bootstrap test cache pin (4/4 desktop guards, 74/74 combined). 23 prior hosted workflows included desktop pin failure; fresh exact-head gates and review required. | Draft, proposed v358 not reserved. Runtime/flags unchanged by test fix; no ranking activation. |
| #3387 original native D6 replay | Exact cold original cartridge/ROM and artifact 17442153085 trace SHA 952f26a4edafdce91f28e22933b3cdf6fc6521cf8c3a53ca14fbbf7fad81d73a. 316 inputs, all 1,774 trace comparisons and 21,295 frames; D6 genuine entry 19032, fifth loss 21267, one local 3230 final 21295 after 25 stable frames, terminal RAM 85d2e85bcdcf6c0d8bb78252a5e0e7e2e63b43d8eb68ab2534e280ad925fcda3, eligibility false. | Exit 0 local, not public or authenticated qualification. |
| #3387 original native cabinet | Exact existing lower --pilot replay exit 0, 300 final at frame 8279 accepted not-ranked, existing simulated 6450 PB retained, 10 rows mirrored desktop/below/mobile, logout and one start/finish passed. Three cold candidate replays in same simulated login exit 0: 10 -> native F1/FIRE continuation reached 20 with first final 10 and no new submission; fresh 20 -> PB replaces; fresh 10 -> PB 20 retained. Distinct receipts/nonces, same-session token refresh, automatic board read and mirrored labels confirmed. Exact high-score --pilot cold cabinet replay also EXIT 0: 29,161 frames; 6,440 live at 28,000, single 6,450 final at 29,040, simulated recorded receipt and PB/board 6,450 confirmed, one start/finish, exact final RAM, logout/disposal. No network. | Real browser library LOAD, actual authenticated backend/production verification and acceptable original source still required. No production scores created. |
| #3440 / current production | Exact merge `23b7ef74f764bb286cc24b7b7201892bf0e4dc28` postpush 9/9 success, including Pages. Previously verified Pages `aee6b6f44c821c72e8b0981ed593d8e39a413fd4`, actual signed-out Chromium Aztec CRT normal LOAD shows GAME STARTED, local display, both 10-empty-rank boards SCORING CLOSED. | Merged/deployed and guest smoke live verified; not fully authenticated acceptance. |
| #3443 D64 intake | Reconciled exact `f5243ee9559bb6cec6d09d6c525fe9ce2946288f`, two offline-only probe/evidence paths, old pilot-switch preserved in history. Owner-supplied 174848-byte disk rejected after two cold runs (modified-release credit frame 130, BASIC loader error frame 360; unchanged disk, no game bytes committed), public/private eligibility false. | Draft/hold; old CRT backend #51 installation must NOT proceed while replacement media/fairness selection unresolved. #3387 first in dependency/release order. |
| Backend #51/#52 | Repository-only merges, exact four disposable checks/review each, generated SQL --check and read-only predecessor fingerprints, RLS/permissions/counts verified. Crossfire intake/read enabled, four score/PB rows (high 4180); Dropzone disabled, zero rows; Paradroid disabled, retained 175 one score/PB; Aztec absent; zero active private grants. | No disabled Aztec installation, no new scores, no grants. Existing account/registration restrictions and owner authorisation preserved. |
| All four games | Automated native/offline evidence is distinct from actual signed-in play; automatic score submission, valid consecutive attempts, PB replacement and retention, duplicate/invalid score protection, and desktop/tablet/mobile live acceptance remain required. | No full acceptance claim. Crossfire active but remaining production acceptance still needed; other three not activated. |

Master Control release coordination #3216 recorded: reconcile actual current main/cache after preceding releases, preserve desktop artwork and independent Dungeon Carnage. Registration #3406 head behind main; security review remains required and owner reports registration/email blocker, Master Control notified; no Arena account mutation. No new scoring windows without fresh explicit owner confirmation. No public Aztec leaderboard until fair finite scoring and requested original media are accepted. Zero paid expenditure; no duplicate schedules. Previous detailed histories of both recovery branches are retained in both merge parents. No superseding branch or competing implementation.

## 21 December 2026 — post-Top 10 native fifth-challenge replay confirmed

The complete cold original-media `verify-aztec-hopaztec-final.mjs` replay passed all 28,582 native frames with the revised closed Top 10 cabinet assertions. The only diagnostic variation was progress logging every 5,000 frames in a temporary runner; the original test assertions and runtime remained unchanged. One local fifth-challenge first final at frame 27633, score 4680, 25 stable frames, `verified:false`, `eligibleForSubmission:false`; native continuation score 4740 at frame 28469 and end card at 28582, while the cabinet remains 4680. Pinned original CRT/firmware, joystick-only fixture and expected death transitions were asserted; terminal RAM SHA-256 747a614648150a284b5791778c01190150fae9a6c4a58e4f68e919e50407e635. No second first-final, no rank, no submission. Together with the post-Top 10 native sixth-challenge 5260, mixed Vermin 3930, power-cycle and independent fresh-load runs, this completes the rehearsed native local final-boundary regression set through stage six. Unsupported seventh-challenge progression, multiplayer, browser and authenticated ranked qualification remain outside this local evidence. Combined Aztec/cabinet/PWA/member-login/Paradroid focused tests passed 104/104. Rehearsal against the proposed publisher/registration release verified exactly 27 intended paths and an unchanged level-three native fixture. Keep draft and v351 provisional until actual preceding releases are protected-merged and verified live; reconcile the real main, repeat exact-head qualification and independent review. No production or backend writes and no paid expenditure.

## 20 December 2026 — post-Top 10 native sixth-challenge replay confirmed

In the local integration rehearsal against the verified Master Control v349 release and proposed registration v350, the cold original-cartridge/ROM `verify-aztec-sixth-final.mjs` replay passed with the revised closed Top 10 desktop/below-cabinet assertions. The native observer emitted one local first-final evidence event: score 5260, frame 26977, 25 stable frames, `verified:false`, `eligibleForSubmission:false`. After continuation to frame 31518, the native card was 5270 and the cabinet retained 5260; no second final, rank or score submission. Exact pinned media/firmware, input route, all expected death transitions, RAM hashes and nonterminal clearance evidence were asserted by the script. Post-Top 10 native same-mounted power-cycle regression also passed (first final 10; fresh independent final 20), and the mixed Vermin replay preserved one local final 3930 with 2035 active transitions and exact native hashes. The separate native fresh-load test also passed: first final 10 persisted when continuation reached 20; a genuine new load emitted only its own independent 20 final at frame 1641, with pinned RAM SHA-256 409b395211b924a91ba6c780fa47c53f9cdebb08cc81448740b54abc8d171e47. The shared closed-board test helper is assertion-only; its negative tests reject tampered or missing rows. The prospective Aztec cache v351 is only a rehearsal, not a reserved or deployed version: first merge and verify #3424, then reconcile against actual current main, rerun qualification and obtain fresh independent review. No public ranking admission, private pilot, backend write or paid expenditure. Unsupported stage-seven progression and multiplayer remain unqualified.

## 20 December 2026 — native Hopaztec clear reproduced; sixth-challenge first-failure candidate

Cold pinned original-media cabinet replay (scripts/high-score-arena/verify-aztec-hopaztec-clear.mjs) passed from genuine normal F1/joystick controls: Vermin 4350/4 losses, Hopaztec one loss, level-six 5250 card from 24354, verified stable 25-frame nonterminal evidence at 24378, exact final checkpoint RAM SHA-256 8e4ad6972b676229f92b10a724174ac1bffe2626dccc309d5be6dfbf319191fc at 24458; no premature first final, no rank or submission. Independent cold native trace of the same route plus 30 FIRE + 3500 neutral: entry 24463 D8/1C, stage 0x36, deaths 24951/25450/25950/26449/26949, fifth return D8/14 at 26949, reset C8/14 at 26951, native card 5260 at 26953; stable end frame 27988 RAM SHA-256 5b9553d04a6fbb12e1ce33790b151e4179e57069dbc29075522e935495024db3. This supports exact single-player sixth-level active, success entry, fifth-loss return and matching card detection; the cabinet continuation regression scripts/high-score-arena/verify-aztec-sixth-final.mjs is running, not yet a passing assertion. Candidate runtime and 4 added regression tests (49/49 combined local) now preserved here. The sixth-completion-to-seventh route is not established; fail closed under unsupported modes, two players, skipped or mismatched cards, malformed counters/score or incomplete frame continuity. Never submit these local evidence values, retain the first-final rule, keep draft. No paid expenditure. Cache remains v343 and must follow frontend #3400 v342; review and exact-head qualification required.

## 20 December 2026 — cold Hopaztec first-final replay, native reset and fresh level-six evidence

Cold original-media verification of the prior 146-block Hopaztec first-final fixture succeeded: first final 4680 at frame 27633 (25 stable frames), continuation card 4740 at frame 28469, cabinet still 4680, final only once and no submission. Exact original cartridge and ROM hashes verified. The same-mounted real C64Machine.reset() test independently passed: initial final 10 at 1425, cold reset via the emulator API, initial 0 card at 1000, second final 20 at 1641 and end RAM SHA-256 409b395211b924a91ba6c780fa47c53f9cdebb08cc81448740b54abc8d171e47; no old final leakage, no browser or authenticated rearm claim. Reproduce: node scripts/high-score-arena/verify-aztec-native-power-cycle.mjs.

Fresh successful continuous original-media route recorded in tests/fixtures/aztec-hopaztec-clear.txt (158 joystick blocks, SHA-256 d63801a6d79eb24c07f75f6ad296e12a89f162e3b636029827840cf257ea4761), from the established 13787-frame native level-three input fixture. Vermin cleared with four losses, score 4350 at level five; five-life boundary never reached. Hopaztec cleared with one loss: frame 24350 D8/14 unchanged death count, 24352 stage 0x36 C8/14 reset, level-six 5250 card at 24354, final replay checkpoint frame 24458 RAM SHA-256 8e4ad6972b676229f92b10a724174ac1bffe2626dccc309d5be6dfbf319191fc. This recorded route is evidence only, pending independent cold cabinet replay and native sixth-failure verification. In the local worktree the proposed Hopaztec success/sixth-failure observer passes 49 tests but is intentionally NOT included in this evidence commit until authentic qualification. Keep draft, no rank, no activation or submissions; seventh challenge and authenticated backend still unqualified. PR #3400 / cache v342 precedes this v343 draft; no production merge on this checkpoint. Review and CI required on exact head. No paid expenditure.

## 20 December 2026 — Hopaztec fifth-failure boundary and expanded exact-head qualification

Both previous Vermin clearance profiles reproduced from cold original-media load, with exact expected RAM hashes, stable stage-five card and no final event: adaptive 4350, four losses, frame 21864 stable; predictive 4570, two losses, frame 21118 stable. Independent Codex clean review receipt on 1034fde42a. The native stage-five scorecard waits for joystick input; a 30-frame fire press entered Hopaztec at frame 21239 (D011 27, D016 216, D018 28, stage 0x35, unchanged packed score and zero losses). Normal repeated up presses caused genuine fifth loss at 27605 in D8/14, reset to zero at 27607 C8/14, stable same-level 4680 card starting 27609. After continuation, native first-failure card ended at 27645 and a second five-life failure at 28465 yielded 4740 at 28469. Exact original CRT/ROM, no snapshots, level skips, memory writes, network or ranking. Recorded full 146-block input fixture sha256 47002c9aacb0a45e5839139ac55fff5fe40f573ebde6211746bd0b065c00f3e2; final exploratory RAM at 28582 sha256 747a614648150a284b5791778c01190150fae9a6c4a58e4f68e919e50407e635. New strict local reader and boundary require the exact stage-five mode, original score routines, continuous monotonic packed score, five losses, observed return/reset modes and 25 stable matching card frames. Subsequent score cannot replace first final; unsupported clearance still fails closed. Focused 45/45 tests passed. Cold original-media repeat with mounted real cabinet and exact native events underway via node scripts/high-score-arena/verify-aztec-hopaztec-final.mjs; report verified result separately against the exact candidate. No admission, ranking, authentication, transport, responsive layout or cache version changes.

Separate #3400 release candidate 140a9fb6739a1629449034a49cc3288fe59f4ee6: recovered exact Git-blob-verified JS/test dependency closure (70 files), CSS and original CRT/ROM, ran four changed suites, 123/123 local tests green (90 lifecycle/transport/Paradroid, 33 mounted Crossfire/Dropzone including one native Crossfire and two consecutive native Dropzone zero-to-terminal runs with mocked RPC). Not authenticated production qualification. Recorded evidence on PR #3400; exact-head review already clean, CI still pending. Release v342 before v343; no backend #47 installation or merge until prerequisites and protections satisfied.

## 20 December 2026 — Vermin clearance breakthrough and first-final display

Corrected the local Aztec cabinet's prominent desktop and phone score so that after the first evidenced five-life failure it shows FIRST FINAL SCORE and the original final, not a later continuation score. The earlier implementation fails the new regression. Focused cabinet and stage-boundary suite 42/42 passed. Repeated exact native restart qualification: first final 10 at frame 1425 remains 10 through F1/fire continuation with native score 20; separate cold cartridge and cabinet load produces final 20 at 1641 with matching previous RAM hashes. Two original-cartridge RUN/STOP host-key probes (return-card and active continuation) did not demonstrate a genuine reset; do not claim same-instance rearm qualification.

Two new distinct joystick-only original CRT routes clear Vermin without a fifth loss: adaptive 4350 (four losses at 16142, 17140, 17367, 17723; D7/14 return at 21836, stage 0x35 and death reset at 21838, card at 21840); predictive 4570 (two losses at 16146, 17016; same D7/14 return at 21090, stage 0x35/reset at 21092, card at 21094). No memory writes, snapshot restore or level skips. Final exploratory RAM hashes d5ef16d0e486f5d9c250bafd111742cc39487c4936133d5ae12d0343a7f00a83 and f833616e27f76524501226024e78e3b0e763f0855e0a7e21291234b30cd32080. Input fixtures stored as tests/fixtures/aztec-vermin-clear.txt and aztec-vermin-predictive-clear.txt. Implemented fail-closed dedicated success transitions: unchanged loss count and exact D7/14 return, distinct reset into stage five, unchanged matching single-player phase-one card for 25 frames; success produces local evidence only, never a final. Existing fifth-loss route still distinct. Stage-five active modes remain unqualified. Repeat cold tests with node scripts/high-score-arena/verify-aztec-vermin-clear.mjs adaptive and predictive; qualification runs underway at this checkpoint, results to be recorded against exact commit. No backend calls, ranking flag, other games or cache changes. Candidate still draft and gated behind v342, full CI, fresh independent review, release protections and later-stage/native authenticated qualification.

## 20 December 2026 — native continuation versus fresh load

Evidence PR #3402 merged e484c1e2 after five green checks and independent clean review; Pages deployment passed actual public pages/emulator-link/artwork/font verification. Candidate #3405 retargeted to main without changing its tree (11de1e4c). Confirmed runtime modules' Git blob hashes matched local original-CRT test sources. New `node scripts/high-score-arena/verify-aztec-native-restart.mjs` test executes authentic cold cartridge loads and normal F1/fire/jump input using the real cabinet controller, minimal DOM text harness and exact media/firmware digests. First neutral attempt fifth loss 1396, settled first local final 10 at 1425. F1 on return card did not reset the score; fire continued to another five-loss card with 20, while the first final label remained 10 through frame 4500. Final RAM SHA 74acfcaa090cce9e39e110ced8918455cd049e29822ee736f1cf46c7f0798040. Then disposed first cabinet and constructed a new normal cartridge load and mount; initial display waiting and no previous score. A real early jump yielded a different final, 20 at 1641 after fifth loss 1612. Final RAM SHA 409b395211b924a91ba6c780fa47c53f9cdebb08cc81448740b54abc8d171e47. Repeat from cold matched both exact assertions. Focused 39/39 tests passed. This proves local result isolation on a genuinely fresh cartridge load, not browser same-instance ranked rearm or authenticated submission. Same-card continuation is not a new ranked attempt. No ranking enablement; later Vermin clearance remains unqualified, with a low-jump experiment extending the last life 21 frames but still yielding 4100. Preserve feedback v342 ordering before v343.

## 20 December 2026 — native cabinet integration and longer Vermin replay

The existing local cabinet controller was exercised against the exact verified original CRT and firmware in a minimal DOM harness (not a browser layout or authenticated backend test). Mixed route confirmed its first displayed final of 3930 at frame 18015; the label remained `FIRST FINAL · 3,930 · NOT SUBMITTED` through 30 idle callbacks and automatic continuation. The replay's motion, input, screen and final RAM hashes matched the earlier native baseline. A distinct longer adaptive route reached 4100: four losses at 16142/17140/17367/17723, fifth at 20815, reset 20818, same-level card 20820, stable result at 20844. Cold replay of its recorded ordinary joystick inputs matched original motion SHA 822f66c7f3690575b9cee6ae681ca92e7e04d0a561c30cd2787c75813808a591 and final RAM SHA 0330d9fd91cda349742accdfa81cffd3386c60de03f256f7d0bcfa1113547b0b (20945). All 5076 pre-fifth-loss native active transitions were readable in the eight exact modes; both scoring-code signatures matched. Cabinet confirmed exactly one 4100 local result. Independent trace verifier pins input/motion/framebuffer/RAM hashes, loss/reset/card frames, original score code and the local cabinet result; tampered cabinet label rejected. Commands: `node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-vermin-adaptive-five-losses.txt --verify-vermin-adaptive`, then `node scripts/high-score-arena/verify-aztec-vermin-cabinet-trace.mjs NEW_DIR adaptive` (also supports mixed). Focused tests 39/39. This is additional test/evidence only; no new runtime changes relative to 9875cd00, no new public code cache version, no ranking admission, no score writes. Vermin itself and later stages remain uncleared/unqualified. The two parent-branch sitemap updates are included unchanged.

## 20 December 2026 — active Vermin input, alternate return/reset

A mixed FIRE/high/low original cartridge replay exposed D016=212 (genuine eighth scroll mode), and a direct C0 fifth-loss return to C8 with reset deaths, without intermediate death=5/C8. Both previous candidate restrictions would fail closed during actual jumping. Corrected exact supported modes and the reset transition only after the genuine fifth loss. `node --test tests/high-score-arena-aztec-stage-boundary.test.mjs tests/future-cabinet.test.mjs` passed 39/39. `node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-vermin-mixed-five-losses.txt --verify-vermin-mixed` matched baseline original cartridge motion SHA 55239ec2dc3a852ce28235680d0f91b3096c7270674946ee600e0146a5dc7abe and terminal RAM SHA 02a0661c3b9d45a2b89ffdc26b26bb6ec1d9c365d7ff7ce0e936e7a383b799ab (18390). All 2393 observed active stage-four transitions live-readable; both full score-code signatures remained unchanged. Fifth loss 17986, reset 17988, same-stage card 3930 at 17991, one local final at 18015, continued automatically at 18028 with no second event. Gameplay motion, input and framebuffer byte-identical. Keep draft, no ranking, no backend changes or additional cache version until shared release ordering. Stage-five and later remain unqualified.

## 20 December 2026 — Vermin local score and one-shot final candidate

Evidence branch #3402 extended to all five Vermin losses. Candidate now distinguishes a verified Temple clear from failure, validates exact level-four scroll modes and original score routines, allows only the observed fifth loss C0-to-C8 return/reset sequence and waits 25 same-level stable card frames. `node --test tests/high-score-arena-aztec-stage-boundary.test.mjs tests/future-cabinet.test.mjs` passed 38/38. `node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-vermin-five-losses.txt --verify-vermin` passed direct native observer assertions from cold; live 3760 through all 2109 observed scroll transitions, Temple clearance at 15157, exactly one non-submittable 3910 final at 17937, final RAM and motion/image identical with baseline. No eligibility flags or backend changes. Candidate public code v343 is reserved pending Master Control and #3400 v342, fresh merge-base reconciliation, exact-head CI, independent review and deployment verification. The remaining later stages are unqualified; keep ranked Aztec closed.

## 20 December 2026 — Vermin fifth loss and return bonus

Original CRT from cold: two runs matched motion.jsonl SHA 828db81a38072df6d09b5cbb7c3598f6e1960de8e187e18e58af68b343fbdc8b and final RAM SHA 0145d6973cd2c79c87d9a464d81ebf3a5f5107f822f6f76d9a8e247e6c2a16c0 at frame 20390. Extended native fixture to five losses; fourth at 17502, fifth at 17908 with D016 C0 D018 14, 3760 points. At 17910 card mode C8 and 3780; 17911 loss reset and 3910; 17913 same-level card, remains stable. Full score routine signatures matched in all stage-four transitions. Run `node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-vermin-five-losses.txt --trace-score-code` then `node scripts/high-score-arena/verify-aztec-vermin-trace.mjs NEW_DIR --five-losses`. Both baseline and extended candidate traces passed evidence verification, original three-loss verifier also passed. This PR is evidence only; separate local observer candidate confirmed one final at 17937 and will require runtime qualification, review and cache coordination. No ranked or backend changes.

## 20 December 2026 — Vermin scrolling and three losses

#3399 merged 9e97ff95 with five green workflows and clean review. Replayed the exact original CRT from cold using `node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-vermin-three-losses.txt`. Temple final RAM at 15151 matches the pinned hash; card 3760, level 4 phase 1, no losses. Vermin starts 15316; $60–$67 remain 96,55,0,0,0,0,0,0 and the active VIC tuple is D011=27 D018=30 with observed D016 208,209,210,211,213,214,216. Native losses 16075, 16470, 17096, terminal not reached; frame 17390 RAM a1f5fb380668642819eb57c2d11e90c06b6bbf4e534c10aff7118591e313d8f4. `node scripts/high-score-arena/verify-aztec-vermin-trace.mjs NEW_DIR` passed on genuine trace; altered loss sequence rejected. Reader currently misses scrolling; do not infer fifth-death behavior or score-change qualification from constant packed bytes. Extend neutral input until all five losses, confirm stable return card and code signatures, then qualify the observer. No runtime, backend, ranking or cache changes.

## 20 December 2026 — Level 6 fifth loss and bonus evidence

Reused the existing Hopaztec route. Cold replay on the local emulator using main's trace-aztec-temple.mjs with tests/fixtures/aztec-level6-five-losses.txt --trace-score-code matched all 21190 movement rows, final RAM and all Level 6 transitions. Only 5508 Level 4 live-ram labels differed between the two full traces. node scripts/high-score-arena/verify-aztec-level6.mjs NEW_DIR accepted both originals and rejected four altered copies. Level 6 entered with 5400, fifth loss at 34831, return card 5410 from 34835, stable through 34977. Use 34859 for the 25th frame test. Continue Level 5 and 6 observer qualification after #3405, extend the tracer's 35000 frame limit before Level 7. No live writes or runtime changes.

## 20 December 2026 — Hosted attempt diagnostics

Read-only checks confirmed a saved Paradroid best matching its board entry and a cancelled Dropzone receipt without a best. The browser observer now distinguishes unconfirmed start, acknowledged start, cancellation, unconfirmed finish and recovered settlement. These describe observed replies only. Runner syntax and 81 local hosted evidence and ranked tests passed. Preserve #3415 launch links and #3417 board limits during integration. No live mutations.

## 20 December 2026 — Private admission diagnostics

#3414 merged 92e02918 after five successful workflows, clean review and local replay verification. Read-only aggregate inspection found active Dropzone and Paradroid pilots with no ranked receipts since grant. Observe pilot_admitted separately from start and settlement. Report unobserved, unavailable, denied or admitted without exporting account details. Use the exact launch routes from #3415. Runner syntax check and 78 local hosted evidence and ranked tests passed. Genuine signed-in gameplay and refresh still required.

## 20 December 2026 — Overlapping hosted refresh evidence

#3399 Temple fixture is on main 39ad8b75. Vermin exploration already in progress separately. Fixed the read-only hosted observer so older Top Five and personal-best replies cannot restore failed evidence or invalidate a newer recovery. Each channel follows its own request order. Late HTTP errors remain counted. node --test tests/high-score-arena-hosted-acceptance-evidence.test.mjs reproduced six failures on main and passed 38/38 with the fix across Crossfire, Dropzone and Paradroid. Merged main e484c1e2 into #3408 to preserve the Vermin entries. Added late private-best teardown coverage for three admitted game profiles. node --test tests/arena-supabase-ranked-run.test.mjs tests/high-score-arena-hosted-acceptance-evidence.test.mjs passed 76/76 using simulated responses. No runtime, score writes or pilot changes. Still require genuine hosted consecutive runs, higher PB and lower-score retention. Aztec remains gated.

## 20 December 2026 — Temple cleared with all five lives

#3398 merged 55f785e6 with five green workflows. Run node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-temple-clear.txt. Two original cartridge cold boots matched all 1364 motion rows, six transitions and frame 15151 RAM b5afb210c674d5e92b57b4ffffc5ef67a559ccc2b249b65ef44a3d7f61f7e661. Third jumps clear the exit pits in rooms six and nine. At 15128 screen mode changes, 15130 stage becomes 0x34 and 2660 becomes 3760, 15133 level 4 phase 1 card appears. A third boot with additional blocks (6 0, 8 16, 40 0, 100 0, 30 16, 55 0) held the card through 15314, entered Vermin at 15316 and lost the local score display during scrolling (D016 D3, D018 1E at 15390). Next qualify Temple clearance as nonterminal and trace Vermin scrolling and fifth loss before extending the reader. 176 local tests passed. No runtime changes, hosted qualification or production writes.

## 20 December 2026 — Temple sixth room with five lives

#3397 merged 46b3e469 after five green workflows and clean review. node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-temple-sixth-room.txt reached frame 14570 with zero losses and 2660 points on the original CRT. Cold replay matched all 783 motion.jsonl rows and RAM hash 88bc1769ed1f2a9c0fdec2bc69aa50e7ad6275d93ffd8f71003d9499633d87e6. Rows record frame, mask, stage byte, loss count and enabled sprite slot/X/Y triples. Three timed jumps cleared the spikes, UP for 25 frames before jumping avoided the fourth exit arrow. Holding RIGHT after 14570 landed in the second pit. Next delay the second jump. This is still challenge three. 174 selected non-native tests passed. No production score writes.

## 20 December 2026 — Timed Temple inputs

#3396 merged d5c88aa9 after six successful workflows and clean review. New local exploration command node scripts/high-score-arena/trace-aztec-temple.mjs NEW_DIR tests/fixtures/aztec-temple-first-spikes.txt reproduces the verified Stairs clearance and reaches the third Temple room without loss at 14115. The last three RIGHT blocks hit spikes. At 14333 one loss, RAM hash 26bb282e8f4c5a9a44b9fbcf9dc96fd15ed8d456daf1060188d2ab7ab73ccc13. Two clean boots produced byte-identical trace.json and current.ppm. Existing directory refusal tested. Omit input file to stream frame counts and masks. Next vary the 52-frame neutral block to jump earlier at x42 before spikes at x80,160,255. No snapshot, score submission or stage-four claim.

## 20 December 2026 — Stage-three local tracker qualification

#3395 merged d86e659d after six successful workflows and clean review. Extended node scripts/high-score-arena/probe-aztec-third-stage.mjs to exercise the cabinet's local tracker from boot, check no premature final, confirm non-submittable score and preserve loss frames. Default and --mixed both passed cold replay with 2700 and 2750 respectively. Mixed live entry pinned to 13803. Separate joystick exploration held RIGHT to 14887 then UP through 18187, neutral to 18837 and FIRE through 19787. UP held player at x33 y192 for over 3000 frames without another loss. RIGHT causes repeated jumps. Try timed stops and jumps instead of holding directions. No stage-four entry or hosted acceptance claim.

## 20 December 2026 — Directional Aztec stage-three entry

#3394 merged 9c42e875 after six successful workflows and clean review. Both Dungeon Carnage workflows passed on #3393. Ran node scripts/high-score-arena/probe-aztec-third-stage.mjs with separate output directories for default and --mixed. Both matched cold replays. RIGHT from 13788 started stage three at 13803 before FIRE at 13887. The prior FIRE-based sampling missed this. Do not rely on FIRE alone for admission. Mixed five losses froze 2750 once at 16494 versus 2700 at 15124 idle. Stage four not reached. Next investigate jumping floor gaps and avoiding falling arrows. Evidence only, no submission.

## 20 December 2026 — Native Aztec cabinet display

#3393 merged e08c08fe after 15 successful workflows and clean review. Live v341 worker and local-attempt module matched the merge byte for byte. Extended node scripts/high-score-arena/probe-aztec-restart.mjs to mount the verified CRT cabinet with a minimal DOM. Desktop and mobile text passed on two boots and a remount after reset. Zero at 960, no early final at 1424, first final 10 at 1425 through idle, live 20 and first final 10 at 2130. Local only, no submitted score. Selected node --test suite passed 174 plus separate native Sierra and Dropzone tests with mocked RPC. Physical device layout, later Aztec stages and authenticated production acceptance remain open.

## 20 December 2026 — Retain confirmed Aztec final on idle frames

#3391 and #3392 merged. Live v340 worker, local attempt, future cabinet and arena-preview matched 492a342c. Reproduced a confirmed final disappearing on ran=false. Preserve only an already confirmed single-player result. Incomplete evidence still invalidates and two-player mode clears it. Regression failed before correction. node --test --test-skip-pattern='actual (Sierra|Dropzone)' tests/*.test.mjs passed 174 selected tests. node scripts/high-score-arena/probe-aztec-restart.mjs passed two cold boots and a mounted reset with first final 10 and continuation 20. Candidate v341 awaits review. No ranked activation or live score writes. Later stages and authenticated production acceptance remain open.

## 19 December 2026 — Aztec first failure in the cabinet

#3388 merged with five workflows green. The 10-point event was explicitly ineligible for submission. Wire the existing five-life detector into the verified Aztec cabinet for local display only. Keep the first final alongside the continuing score. node scripts/high-score-arena/probe-aztec-restart.mjs passed two cold boots and one mounted reset with the same local tracker across reset, 10 retained alongside 20 and no premature final after fresh zero. node --test --test-skip-pattern='actual (Sierra|Dropzone)' tests/*.test.mjs passed 170 selected tests. Candidate v339 awaits review. Later stages and authenticated acceptance remain open. No network scoring or automatic reset added.

## 19 December 2026 — Aztec mounted reset

Recovered main 5abfe139 with #3383 and #3386 merged. Public v338 worker, arena-preview.js and arena-supabase-ranked-run.mjs matched main byte for byte. Local node --test --test-skip-pattern='actual (Sierra|Dropzone)' tests/*.test.mjs passed 170 selected tests including F1, auth continuity and board checks. Extended node scripts/high-score-arena/probe-aztec-restart.mjs. After the 20-point continuation, the same machine's reset() with cartridge still mounted reproduced the independent zero card, sampled RAM hashes, loss frames and single 10-point final of both cold boots. Use this path for an explicit fresh attempt with a new observer. Ordinary FIRE remains a continuation. No live writes or automatic resets. Integrated restart, later stages and hosted member qualification remain open.

## 19 December 2026 — Aztec continuation versus fresh attempt

#3382 merged 3f50932a after 15 green workflows and clean review. Live v336 worker and entry panel matched GitHub exactly. node scripts/high-score-arena/probe-aztec-restart.mjs reproduced two cold boots with identical sampled hashes. First five losses yield one 10-point final at frame 1425. F1 at 1500 retains 10 and FIRE at 1700 continues to 20 at 2106. Neither the original nor a newly attached observer emits a second final. Use a verified fresh boot and zero card for a new ranked attempt. Never treat this continuation as a fresh game. Local node --test tests/*.test.mjs passed all 164 selected tests. No live writes. Later stages, integrated fresh starts and authenticated qualification still open.

## 19 December 2026 — Preserve the personal best explanation on focus

#3380 merged 2900495a after six green workflows and clean revised review. Returning to the tab erased UNCHANGED BY THIS GAME when the private best read returned the identical score. Reproduced in all three registered profiles. Preserve the settled label for identical reads and continue rendering changed values and clearing on account changes. Regression covers 930 then 280, focus, then a refreshed 1250. Local node --test --test-skip-pattern='actual (Sierra|Dropzone)' tests/*.test.mjs passed 162 selected tests. v336 candidate pending checks. No write or entitlement change. Hosted member acceptance and Aztec later stages remain open.

## 19 December 2026 — Malformed board recovery

#3380 review identified a null row dereference despite six successful workflows. Reproduced TypeError before correction. Validate before row lookups and clear stale board evidence on malformed or oversized responses. Test covers null first and fifth rows, wrong response types, six rows and successful recovery without duplicate confirmation. Local node --test --test-skip-pattern='actual (Sierra|Dropzone)' tests/*.test.mjs passed 159 selected tests. Fresh review pending. No public or backend change.

## 19 December 2026 — Retained best and public board

#3379 merged 9e611a9e after 15 successful workflows and clean review. Live v335 worker and Aztec observer matched GitHub byte for byte. Hosted verifier previously accepted a 500 public row after 930 then 280 with private best still 930. Require the retained score or a full board whose fifth score explains exclusion. Six new regression cases failed before correction. Local node --test on selected tests/*.test.mjs passed 158 excluding actual Sierra and Dropzone, then both native tests passed separately with mocked RPC. No live score writes. Hosted acceptance, Aztec progression beyond stage three and restart remain open.

## 19 December 2026 — Aztec Gauntlet clearance consistency

Live Dropzone preview and service worker v334 matched 659554ed byte for byte. #3377 merged e9d67b73 after clean review and six successful workflows. Main had only an unrelated video feed refresh. Gauntlet clearance previously accepted a contradictory first Stairs card. Require the stage byte and packed score to match from first card through confirmation and departure. Regression failed on old code. node --test --test-skip-pattern='actual (Sierra|Dropzone)' tests/*.test.mjs in the selected Arena workspace passed 152 tests including 18 Aztec tests. node scripts/high-score-arena/probe-aztec-third-stage.mjs /tmp/aztec-verify reproduced the same transitions and hashes on two original CRT cold boots, 2660 at 13787 and one 2700 final at 15124 after five losses. Candidate v335 pending review. No submission. Stages four through seven, restart and authenticated acceptance remain open.

## 19 December 2026 — Hosted receipt media checks

#3376 merged 659554ed after 16 successful workflows including both Dungeon Carnage checks and clean revised review. Initial production reads still showed v333. Recheck v334 and Dropzone preview against 659554ed. Hosted observer previously counted incomplete requests. Require exact registered start media, rules and board, plus matching 25-frame final diagnostics for Crossfire, Dropzone and Paradroid before counting a receipt or recovering a lost reply. Local node --test tests/*hosted* tests/arena-supabase-transport.test.mjs passed 61/61. Evidence remains client-reported and cannot establish identity or native gameplay. No member data, live attempts or eligibility changes. Aztec still outside hosted registration.

## 19 December 2026 — Dropzone FIRE release during replay wait

#3376 at 27eb8663 passed 16 workflows including both Dungeon Carnage checks. Review identified a missed release when FIRE was held through completion. Reproduced the failed second admission before fixing the filter to track edges while masking FIRE. The title guard still blocks early reservations. Local node --test on tests/high-score-arena-sierra-heliohost-ui.test.mjs with --test-name-pattern='Dropzone|dropzone|both community|both cabinet|F1' passed 17/17 including two native 280 finishes. Added guest pulse coverage and reran 'Dropzone guest release|Dropzone consecutive|F1' 4/4. A held transition press cannot trigger automatic replay. Isolated transport only. Await fresh head review and checks before merge. No project ownership or eligibility changes.

## 19 December 2026 — Dropzone early restart admission

#3375 merged 969025a1 after five green workflows and clean review. Native trace after first 280 showed terminal video clear at +685, RAM clear +689, HUD gone +692 and $F000 +703. Admission at that switch still produced zero active frames. Wait for the original CRT's man/planter/android labels before allowing another FIRE receipt. Latch through later attract screens. No fixed delay or score/auth changes. Native trial and final replay each scored 280 twice. Final node --test --test-name-pattern='Dropzone|dropzone|both community|both cabinet' tests/high-score-arena-sierra-heliohost-ui.test.mjs passed 15/15 including no receipt during GAME OVER or early title transition, automatic board reads and synthetic best replacement. Mocked transport only. Cache v334 candidate pending review and hosted qualification. Check alternate endings including high score entry before enabling public play.

## 19 December 2026 — Dropzone restart timing

#3374 merged at 956a1f14 after clean head review and six successful workflows. Original Dropzone CRT on one mounted cabinet with isolated RPC produced 280 twice with 1850 settling frames before each FIRE. Each finish refreshed the board. Local node --test --test-name-pattern='actual Dropzone|Dropzone consecutive' tests/high-score-arena-sierra-heliohost-ui.test.mjs passed both tests including synthetic best replacement. Immediate second FIRE and a 450-frame wait both admitted a second start without a finish within 4400 and 7200 frames respectively. Next trace native readiness and fresh zero before changing the gate. No arbitrary production delay. Hosted acceptance remains open and pilot eligibility unchanged.

## 19 December 2026 — Two consecutive original Paradroid finishes

#3373 merged at 110211e6 with six workflows green, clean review and successful Pages. Extend the existing native restart trial using ordinary directional input towards nearby targets. Original and cold replay both produced 50 then 75, second terminal 11469 frames after stable positive, RAM hash 8dd21d94ac83c1683d131cd9fe8f5e9f7b0684e40f91ad77e17c7e9e7865ea16. Two distinct starts and finishes, exactly two board reads and two private best reads on isolated transport. Fixed patrol alone timed out. Final candidate removes exploratory captures, labels the restart as started and explicitly requires improvement. Exact CI pending. Read-only backend check found Crossfire enabled with four bests and no inconsistent board rows, Dropzone and Paradroid disabled with no active pilot, Aztec unregistered. No production writes. Hosted acceptance remains open.

## 19 December 2026 — Native Paradroid second score

#3372 merged 5f91c34e, Pages successful, all five public modules and v333 worker matched GitHub. Two cold boots of the verified original Paradroid CRT reproduced a 50-point first finish, simulated board and private best reads, second FIRE admission, then a 25-frame stable 75 at offset 1881 (RAM SHA256 d2d049f6d3cd1b2675f6e129872b83fe05a05d1dd0273cb6ce8c63819bf00771). An initial transient 1 at offset 1635 is insufficient. Two exploratory 18000-frame runs with idle and patrol did not obtain a second terminal. Next investigate normal approach movement. One simulated finish only, no hosted or public admission claims.

## 19 December 2026 — Refresh identity continuity

#3371 merged at 95e54ec7 after 15 successful checks and clean independent review. #3367 deployed with v331 and production module matched GitHub blob ba294649c183c0d164bd507f373d8da4e268f025. New regression tests reproduced a pilot handle remaining open and a Dropzone finish proceeding after a refresh notification carrying a different session. Validate supplied refresh identity with the existing account and session matcher. Preserve normal token rotation and legacy notifications without session data. Transport still validates every authenticated request. No new public admission. Continue native Aztec progression and authenticated receipt qualification separately.

## 18 December 2026 — First Gauntlet score consistency

Crossfire #3367 merged 6d199442 after 15 successful workflows including six Dungeon Chromium shards and clean exact review. Qualification #3370 merged ad7988c7 after six successful workflows, clean exact review and disjoint main comparison. First Gauntlet previously accepted a contradictory packed score on a fifth-loss return. Require the stage byte and packed score to match the displayed card throughout all 25 frames. Twelve first/middle/last-frame corruptions covered. Combined 145 local Node tests passed excluding two native cartridge cases. Require native 300-point run and later-stage qualification before merge. No Aztec admission or new backend access.

## 18 December 2026 — Paradroid consecutive FIRE qualification

#3370 exercises the native controller, actual screen reader and shared receipt lifecycle against synthetic screens with isolated transport. 350, 100, 0, 600 produced three board and best refreshes, one zero cancellation and no duplicate finish. The hosted collector also breaks continuity after an unreadable admission or when the next start precedes prior refresh confirmation. Combined local #3367 and #3370 Node run passed 144 checks, excluding the two binary-dependent CRT cases. Neither native hardware nor hosted account acceptance is inferred. No flag changes.

## 18 December 2026 — Consecutive hosted acceptance

#3351 merged at 7c578532 and Pages succeeded. #3367 aligned to that main at dff59365, v331. The separate read-only browser verifier now requires adjacent positive receipts with fresh board and private best evidence, both replacement and lower-score retention. The first observed best is the baseline. Account continuity and original cartridge gameplay still require independent verification. No public flag, server, credential or scoring changes. All 16 hosted evidence tests passed locally, including interrupted sequences and stale personal bests. Real hosted sessions are still outstanding. Aztec remains excluded pending native qualification.

## 18 December 2026 — Session continuity and Dropzone regression on #3351

Based on cc1fa0a5, continuing dbe126df without replacing pilot or mobile work. Ignore repeated SIGNED_IN only for a matching valid account and session binding. Participation rechecks profile and consent. Authenticated RPCs retain existing validation. Mounted Dropzone FIRE sequence 930 → 280 → 1250 verifies three submissions, automatic refresh and best retention. Added invalidation cases and pilot revocation cases. Paradroid tests now locate the best label independently of the CLOSE button. Local Node on six suites with mocked RPC passed 123 tests excluding two binary CRT cases. No public activation. Keep #3367 F1 release isolated, then reconcile main and cache before release. Require native cartridge checks, backend qualification, mobile acceptance, independent review and hosted verification. Aztec progression and first-failure admission remain outstanding.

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
