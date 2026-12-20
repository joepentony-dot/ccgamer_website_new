## 20 December 2026 — Content Publisher native browser qualification and exact deployment gating (PR #3407, not live)

- Recovered exact `c116486f4999c54a267bce013cf6928f03623aa8` (clean independent review 7887550183). Found and corrected older last-game recovery path that previously verified only canonical HTML: now shares immutable scoped source receipt verification, including deployed catalogue record, each artwork byte, generated revision ancestry, canonical page parity, and a final current-main check. Old unproven stored live flags are downgraded; exact receipt confirmation is required. Feature verification also rejects redirects and rechecks current main after public verification; direct monitoring uses the same full saved receipt.
- **160/160 Node regressions passed**. **Native local Chromium 143: 10/10 isolated browser scenarios passed**, real admin HTML/modules, all network intercepted: anonymous/member denial; award draft/review/public verification/rollback/absence; video edit/review/watch page/reviewed rollback; new video review/watch page; game edit/invalid source rejection/WebP 3D box/review/rollback; new game/WebP thumbnail/intake/lost dispatch recovery; successful generated-output merge ancestry and staged deployment (canonical page first, stale catalogue/artwork prevented live confirmation, then exact source/artwork and all seven stages confirmed including verified YouTube metadata); read-only retirement audit and unmerged review rejection; mobile overview/recovery navigation. Seven synthetic review requests and one simulated workflow dispatch; zero real writes, submissions or paid expenditure. Kept strict completion guard: reachable content or unverified metadata is not a fully completed pipeline.
- Remaining acceptance gates: fresh exact-head independent review and hosted CI, fresh-main alignment, explicit owner merge authorisation, protected merge, deployment verification, and approved real authenticated game/video publication with end-to-end checks (no synthetic catalogue additions to production). No production modification, no catalogue/assets/intro/public design or ownership change. £0 additional expenditure. Keep this register authoritative.

## 20 December 2026 — Thumbnail publication metadata safeguard (PR #3407, not live)

Follow-up to concurrent head `fd732e31a5092cb1bdf959c0960e5a45e60dc01c`: same-dimension thumbnail recovery must also prove current canonical hero, OpenGraph image/secure URL/type/intrinsic dimensions and Twitter image metadata on both pinned repository and live HTML. The prior hero-only verifier incorrectly accepted stale identical repository/live social metadata; the generated Gloom regression failed on that head and passed with the tightened verifier. Ordinary catalogue/dimension edits and the separate retirement review flow are unchanged. All 159 local publisher tests passed; native browser CI and independent review remain required.

## 20 December 2026 — Content Publisher guarded retirement candidate (PR #3407, not live)

- Recovered exact head `3f1a9b3db629cbe23d82b4fcaa80ddeb22047f42`; 7887270616 independent review reported no major findings on that head, but earlier P2 4993083201 identified same-path/same-dimension thumbnail replacement receipt verification. Added narrowly classified immutable asset-only thumbnail evidence: unchanged full catalogue and selected current record, exactly one changed asset path, prior and replacement valid same-size WebP, exact current deployed catalogue and image bytes, actual saved/merged SHA on main, and current canonical hero path/dimensions and HTML parity. Changed-size/metadata edits still require generated HTML advancement. Regressions cover stale/different dimensions, missing prior bytes and divergent ancestry. Module cache bust synchronized.
- Implemented read-only retirement audit in Publishing Status, pinned to current production main, blocking unresolved receipts and changed source/connection. Checks game/feature identities and all four authoritative catalogues for dependencies. Offline `scripts/plan-content-retirement.mjs TYPE SLUG` audits tracked repository text, canonical/redirect ownership and extra route files. Only exact explicit `--prepare TYPE/SLUG@HEAD` on a clean dedicated `admin/publisher-retirement/TYPE/SLUG` branch can prepare an uncommitted local patch removing one record and exact owned route pair. Preserves artwork, ROMs, manuals, metadata and other workstreams. Conservative references (including generated indexes) block preparation until coordinated separately; no global stale cleanup. Existing publisher validation includes dedicated retirement review diff verification pinned to PR base/head, exact sibling preservation and no extra changes. Game catalogue changes trigger existing workflow for this gate.
- Read-only post-merge verification requires exact dedicated merged review, ancestry, immutable pre-merge source, absent current source and committed route pair, exact public catalogue parity, 404/410 canonical and legacy responses and absence from all listed official sitemaps. Unmerged/wrong reviews, stale source and redirects fail closed. Browser fixture adds read-only audit/unmerged rejection. Native execution attempted again but Chromium wrapper lacks executable /usr/lib/chromium/chromium. **159/159 local publisher tests passed**, including real temporary Git repo preparation, stale/dirty/linked/unowned rejection, exact-diff gate and simulated absence. Browser syntax passes; hosted native execution, actual authenticated end-to-end publishing, independent exact-head review, required CI and explicit merge authorisation remain outstanding. No live deletion, production writes, deployment, paid service or ownership changes; £0 additional expenditure.

## 20 December 2026 — Content Publisher qualification candidate (PR #3407, not live)

- Recovered candidate 8 `29f67660e1f3139a67ba46a5001f3d9d92c2b416`. Concurrent Master Control candidate `bcdb432d716cf30026c77475062284eab8e62ab2` had already incorporated main `634c45fde2add3672c731c10ec9aacb6f3fb1f83`, fixed review comment 4992957409 with a dedicated box-only verifier and added large GitHub blob resolution. Retained that implementation and its regressions byte-for-byte; no competing rewrite, no generated/public catalogue or unrelated changes.
- Added read-only game preflight parity with the actual submit-time description/source validator (word bounds, final sentence, release year, safe Lemon source URL). Corrected malformed recovery action selector, added regressions and synchronized module cache-busting.
- Added native Chromium acceptance fixture to the existing read-only publisher workflow using the repository's pinned Playwright runner pattern. Real admin HTML/modules/auth guards with all network requests intercepted, synthetic accounts, Git refs/reviews/source and public deployment only. Covers anonymous/member denial, award draft reload and review/rollback verification, feature review/recovery, game edit invalid preflight and WebP box, synthetic generated deployment and reviewed game field/artwork rollback, new intake ambiguous dispatch recovery and mobile navigation. Syntax checked; local Chromium executable unavailable. Native browser rehearsal is NOT yet passed; CI must execute it successfully.
- Local publisher Node regressions on combined candidate: 149/149 passed. Exact-head independent review, required CI, explicit protected-main merge authorization, authenticated LIVE acceptance with genuine approved content and public deployment verification remain outstanding. Published new-game route removal and new feature deletion remain separate dependency-aware reviewed changes, never automatic destructive removal. No live writes, no expenditure or ownership changes.

## 20 December 2026 — Content Publisher reliability candidate 8 (PR #3407, not live)

- Recovered candidate 7 `0f1fc05ec091d511f7813e242293669a4269a292` and unchanged main `e484c1e2b9636a61725c3ab2eac8d87480ca5c21`. Candidate 7 workflows all queued/pending and no new inline review finding at inspection. Fresh independent review remains mandatory.
- Added one account/repository/branch-scoped immutable source receipt family for game intake, existing-game edits and award years. Records commit/tree/parent, logical identity and artwork paths before ref mutation; no credential or content payload is retained. New game intake rechecks exact saved ref and parent/tree, reconciles ambiguous ref creation without competing writes, and retains an unresolved receipt rather than replaying an unsafe submit. Game edits and intake share the logical game key. Preflight also respects unresolved receipts and canonical intake thumbnail requirements.
- New Publishing Status panel supports inspecting multiple game/award receipts, read-only current-source and review/status reconciliation, separately confirmed resume of the exact saved intake, and source rollback via existing reviewed PR guard. Existing last-game status now uses account and destination scope; retains (does not silently adopt or dispatch) old unscoped data. Connection locked during legacy game monitoring. Persist per-intake dispatch intent before workflow POST; do not blindly redispatch when response is ambiguous or previous run is still the only visible run.
- Game-edit rollback performs a guarded three-way comparison of edited top-level fields against the saved parent/current main, preserves later unrelated enrichment and sibling records, blocks newer changes to those fields/route migration/duplicates, and restores prior exact WebP artwork blobs or removes newly introduced artwork only if current bytes match and no other game references it. Review-only, explicit confirmation, prepared rollback receipt before ref mutation. New game identity/route deletion is intentionally excluded: generator stale-output cleanup is opt-in; a separate reviewed dependency/route migration is required to avoid orphaned pages. Existing game editor now rejects unreviewed route/id/system migration.
- Award-year rollback removes only an unchanged newly created year (previous file absent) through a reviewed PR; existing award refresh workflow watches the path and discovers archive years from files. Award live check requires exact deployed source, exact per-year review keys and verified direct scan URL/page/issue fields (not mere counts); deletion check requires deployed year file absent and no year/review keys in the generated map. No review, rollback or deployment was actually executed against production.
- Game receipt recovery checks intended source, changed/reused artwork bytes, deployed catalogue parity and existing canonical-page ancestry/HTML verification. Added safe immutable Git blob fallback for Contents API catalogue growth beyond 1 MiB. Automatic read-only verification attempts after game builds; explicit Check saved publication remains available if not confirmed. Scope production verification to production main.
- Local targeted suites: 122/122 passed including 14 new source receipt, rollback, dispatch, duplicate, artwork, catalogue growth and exact awards checks. Node syntax checked changed publisher modules. Full repository integration fixtures and authenticated desktop/mobile/end-to-end test not run; CI and independent review pending. Zero expenditure. No merge authorization for #3407. Remaining acceptance: full CI/review, actual admin rehearsal, controlled real publication plus recovery/rollback verification, separately reviewed removal of newly added public game routes if required.
- Follow-up independent P2 correction: classify only verified immutable box-only edits (including reviewed removal) without catalogue change; keep the actual receipt/merged revision as the ancestry anchor. Require exact live catalogue and image bytes, canonical/OG/robots/title, exact current-main HTML or the established strict deployment reversal, and current page ancestry on pinned main. Normal game publications still require a page rebuilt after source. Synchronized all versioned stateful module imports. Local regression tests include stale/foreign ancestry, edited catalogue, non-box artwork, rollback and mismatched live content. Fresh CI and owner approval remain required.


## 20 December 2026 — Content Publisher reliability candidate 7 (PR #3407, not live)

- Recovered candidate 6 `6ebfa6c39973d55dcd0188c031465d7f29b365dd` on the existing branch; main remains `e484c1e2b9636a61725c3ab2eac8d87480ca5c21`. Candidate 6 review requested; no new inline finding had appeared at inspection. No review waiver.
- Implemented default Overview dashboard with responsive navigation, public catalogue refresh status, configured destination (no token exposure) and scoped saved feature receipt summary. Existing hash routes remain available.
- Added read-only preflight on games (create/edit), video/features (create/edit) and award-year creation. Checks current pinned repository data, exact edit baselines, duplicates, historical year existence, unresolved feature receipt and changed artwork; verifies source head again before presenting success. Form/selection/connection changes invalidate preflight. Actual submit still independently revalidates; preflight cannot commit or grant permission.
- Existing game edits share pinned read validation with preflight. New/changed artwork is verified as WebP at <=500 KiB; unchanged legacy artwork remains untouched. Reject traversal, escaped separators and invalid artwork paths. No-op edit no longer claims live without verification.
- Feature edit rollback restores exactly one prior record only when the immutable receipt parent/tree and current main record match, preserves current sibling catalogue records, blocks duplicates and newer changes, refuses deletion of new features, requires explicit confirmation and a normal review PR (never direct main mutation). Persists exact rollback receipt before mutable operations, retains prior commit pointer, and uses existing shared review identity/branch reconciliation. The same receipt checker verifies eventual source + public page.
- Local targeted regression suite: 108/108 passed (dashboard/rollback/path cases, existing publisher suites and retry guard). Additional live-verification suite: eight passed, two could not run to completion because full checkout fixtures (games/games.json and normalize-public-header-shell.js) are absent from this sparse local workspace; full CI remains mandatory. Node syntax checked for modified main/editor modules. No authenticated end-to-end browser publish, production merge, deployment, rollback execution or expenditure.
- Remaining acceptance gates: fresh independent review, full GitHub workflows and actual authenticated desktop/mobile browser rehearsal; scoped durable recovery for game/award publications and reviewed rollback beyond feature edits (including artwork), exact live checks and manual acceptance on approved real content. Do not claim completion.

## 20 December 2026 — Content Publisher reliability candidate 6 (PR #3407, not live)

Prior head `d3b874806d235025f960de367dbf532f8ec7821a` independent review completed with P2 4992811189: the actual Light Fantastic Toolbox watch page uses the description CSS class both in the primary feature and the manuals caption. Scope exact description verification to the uniquely titled primary About this feature block; retain source, canonical, video, body, SEO and visibility checks. Tested the real Toolbox generated page and rejected a stale primary description even when the correct description appears in the manual caption. Main remains `e484c1e2b9636a61725c3ab2eac8d87480ca5c21`; all eleven prior native PR workflow runs were still queued/pending.

Replaced timestamp-based fallback review branches for feature submissions, Zzap awards and existing-game updates with stable logical-record plus immutable-base identity. Confirm the exact single-parent tree and inspect active or unfinished branches/PRs, including old timestamp-style open reviews, before any direct main ref advance or fallback. Exact concurrent/repeated requests and ambiguous branch/PR POST responses recover the existing branch/PR instead of generating another. Conflicting content, changed base, ambiguous identities, inconsistent branch/PR SHA or closed current-base review fail closed. Prior closed reviews on older bases are retained, never force-updated, reopened, deleted or merged. API matching-ref read on the real repository returned an empty array for the unused example prefix; no open publisher refs were found in the 17 open PRs inspected. GitHub ref/source guards continue to be authoritative; this is not a distributed atomic lock across distinct base revisions.

Added account/repository/branch/feature-scoped browser publication receipts: the prepared commit SHA, base/tree SHA and video identity are written and read back before any mutable ref or PR creation. No token, artwork or description stored. Publishing Status can reopen the latest receipt for each feature, inspect its immutable source and current branch, and verify the exact production page only for main. Existing open review, saved branch without PR, unconfirmed source, and unverified deployment stay distinct; checking is read-only in GitHub and never dispatches, recreates or merges. A previous unresolved receipt blocks another feature submission for that identity until checked/resolved or explicitly forgotten; forgetting the local copy does not cancel reviews, undo commits or rollback deployment. Browser-local storage is best-effort and not a server-side backup; source and stable review identity remain independently checked. A feature commit outside the configured CCG production repository/main is never labelled production live.

Local Node v24.24.0 syntax and 92/92 focused tests passed, including concurrent mocked GitHub calls, lost branch/PR responses, distinct content/base blocking, legacy review, closed historical review, local receipt isolation/storage failure, read-only verification, non-main branch, and actual Toolbox primary-versus-manual fixture. Validation workflow now includes new modules/tests. No actual protected-main publish attempt, authenticated admin acceptance, production write or merge performed. Game/awards receipt history, guarded rollback, fuller preflight/dashboard, metadata/enrichment qualification and live verification still outstanding. No catalogue, generated page, public cache, protected intro, Arena, Dungeon, registration or other owner changes. Fresh exact-head CI and independent review, explicit owner merge approval, production and authenticated acceptance required. £0.

## 20 December 2026 — Content Publisher reliability candidate 5 (PR #3407, not live)

Prior head `f5ad11e249682e4c5929f056e3a497ef2f7b3c56` independent review completed with one P2: an asynchronous game reload could overwrite a reselected game when the slug matched again. Corrected by capturing the exact original baseline reference and form mutation version, rejecting delayed results after selection or form changes. The feature editor uses the same principle. Executed a delayed-response regression for game and feature reloads covering a reopened identical slug, input changes, and unchanged selection. Prior nine native workflows remained queued/pending at inspection; no CI pass claimed. Main remains `e484c1e2b9636a61725c3ab2eac8d87480ca5c21`.

Implemented unified existing video/feature editing for Retro Specials, Retro Events and Amiga Demo/Music. Select by section and original slug, open the existing record, explicitly reload from an immutable GitHub revision, and update using the same pinned three-catalogue write guard. Existing section, slug, ID, order, creation date, custom artwork, nested SEO extras, and unedited editorial/demo credits remain intact. Compare complete original record with current source before creating Git objects; identical updates create no commit. A changed video ID is duplicate-checked across all three catalogues and separately confirmed along with visibility changes. Video replacement is rejected when authored chapters, chapter guides, play-along, or feature editorial data need a separate reviewed migration. Existing overlong curated SEO title can remain unchanged; changed title remains validated. Strict YouTube reference parser rejects lookalike hosts and mismatching URL/ID in both game writers and features. Preserve existing YouTube verification/retry and review/merge policies.

Feature-edit draft recovery reuses the existing browser draft system, keyed by account, section and original slug, with the whole-record fingerprint and no auto-restore after source drift. New-content and edit drafts stay separate. Native hidden state is enforced only within publisher CSS. Same-tab publication operation guard prevents overlapping main publisher jobs and existing-game activity; existing immutable ref safeguards still apply across tabs. Feature receipts no longer use game log markers, preventing a previous game recovery from being associated with a feature commit or status. The feature live check verifies the public source record and exact canonical/OG/video/SEO/title/summary/description and displayed membership flag; HTTP 200 alone is not accepted, and metadata remains pending if not verified. This does not assert that a members-only flag enforces access to the public source or YouTube.

Local Node v24.24.0 syntax and 78/78 focused Node cases passed across publisher, drafts, feature editor, immutable write guard, artwork, completion and recovery. Tested all 50 existing feature records as unchanged no-op writes and matching five real repository-generated watch pages spanning all three sections, a members-only example and authored chapter content; negative cases include stale page body/SEO/visibility, fallback route, duplicate IDs, ambiguous and changed baseline, unsafe video replacement, wrong URL host, draft isolation and delayed reloads. Tests operate on local source/fixtures, not real authenticated publishing. The feature monitor is same-tab only; durable feature publication recovery, guarded fallback idempotency, fuller preflight/dashboard and authenticated acceptance remain open. Fresh exact-head CI and independent review, explicit owner merge authorisation, and actual deployment verification required. No catalogue, generated pages, public cache, intro, Arena, Dungeon, registration or other owner changes. £0.

## 20 December 2026 — Content Publisher reliability candidate 4 (PR #3407, not live)

Candidate 3 exact head `0c01890cf859354bb98b175f789dca2f81a220a7` received a clean independent Codex review; all nine native PR workflow runs were still queued when checked. Current main remains `e484c1e2b9636a61725c3ab2eac8d87480ca5c21` and no intervening source changes require integration.

Existing-game edits now receive separate account-and-original-slug-scoped browser draft slots. A SHA-256 fingerprint covers the entire original JSON record (including hidden metadata and array order, ignoring object key order). Automatic restoration is not permitted when the record has changed; the saved data remains viewable as inert read-only text for manual comparison. Restore and discard require explicit action. Capture the edit snapshot before a selection switch; a pending fingerprint can finish saving the old captured edit without touching the new game. Existing draft conflict detection and the independent pinned-source baseline check still apply. Artwork and credentials are not persisted. Browser localStorage remains local and best-effort; it is not atomic cross-tab or server-synced, and a browser closed during fingerprinting may not save its newest edit.

Preserve curated descriptions: DOM input/change events no longer bypass the intended description lock; loaded descriptions and identity controls are marked as touched. Explicit regeneration asks confirmation before replacing a curated description. Returning from editing to creation resets the form without discarding saved drafts. Search retains the current selected game; delayed chip loading cannot mutate another game's selection. No change to the source data, public website, generated outputs, intro, cache or other workstream owners.

Local Node v24 syntax and 59/59 focused tests passed, including original-slug/account isolation, whole-record fingerprinting, stale draft rejection and manual recovery, fast switching during async fingerprinting, and curated-description protection. No authenticated live interface, actual upload or source publication tested in this pass. Require fresh exact-head independent review, all relevant CI, explicit owner merge approval, production verification and authenticated end-to-end acceptance. £0.

## 20 December 2026 — Content Publisher reliability candidate 3 (PR #3407, not live)

Prior head `fb56b9267f0442b4e2f8b18b746932685b82afe4` independently reviewed with no findings; eight of nine native workflows successful, Site Safety running at the last check. Main advanced to `e484c1e2b9636a61725c3ab2eac8d87480ca5c21` via #3402; inspected all five intervening paths, exclusively Arena traces/fixtures and Arena workstream documentation. Retain unchanged.

New content draft recovery: account-ID and form-scoped localStorage after the existing role gate, allowlisted text/checkbox/genre/collection values only, bounded payload and schema validation, explicit restore/discard, no automatic publish, no persisted credentials or file bytes, preservation across refresh and explicit confirmation on restore. Existing unreviewed drafts cannot be overwritten automatically; compare observed browser value before saves/deletes to detect intervening tabs (best effort, not a cross-tab atomic lock). New-game draft autosave is suspended during existing-game editing and until reset or explicit restore after returning. Selected files must be reselected after restore. Drafts deliberately stay until explicitly discarded, even after source submission; duplicate/preflight guards remain mandatory. Existing-game edit drafts are not yet persisted, because their original-record baseline must also be retained safely. No server synchronization or encrypted storage is claimed.

Feature publishing now reads all three authoritative feature JSON files at one immutable repository revision before writing, rejects duplicate case-sensitive YouTube IDs across sections and case-insensitive slugs within their own section, rejects unsupported feature types and stops on unavailable source. Inspected all 50 current feature records: zero duplicate IDs. Game edition/video reuse remains intentionally separate from feature identity. Capture selected new-game thumbnail and box synchronously before repository requests, as existing-game edits already do.

Native local Node v24 syntax checks and 54/54 focused cases passed: 11 added draft, UI simulation and video identity cases; existing immutable-revision wiring test updated to verify single pinned snapshot used for all feature reads. No authenticated live browser execution, real upload or production mutation. Fresh exact-head CI and independent review, explicit merge approval and deployment qualification still required. £0.

## 20 December 2026 — Content Publisher reliability overhaul (candidate 2, not live)

Continue existing PR #3407, prior head `c725541f79ec1843cfa6527fcca7d3ca0ad1bd7b` had a completed independent Codex review with no findings; at inspection three of nine native workflows had passed, two running and four queued. Main advanced to `789e027f62bc2f1704716084c9557a7379432801` through #3404; inspected intervening diff, only sitemap-pages.xml and sitemap.xml changed. Preserve both. Candidate 2 contains no public data or generated output change.

Confirmed two different edit submit handlers were installed by the optimiser bootstrap; the earlier interceptor could bypass the status reconciler's busy/recovery guard, while the latter contained a separate stale writer. Retain the existing game-update module as the sole writer, call it from the reconciler with the original selected record, remove the older duplicate writer, and compare the whole original JSON record to the pinned current GitHub source before creating any Git objects. Array order and unknown/curated fields remain significant; object property order alone does not block. Capture input and selected artwork before asynchronous lookup. Busy or recovery operations block another submission. Add explicit “Reload selected game from GitHub” action, with confirmation before discarding unsaved fields or files. Preserve all original verified Lemon/Zzap URLs when their first URL is unchanged. Clear artwork on changing the game and prevent delayed image conversion from restoring cleared files. Preserve existing preflight, optional enrichment, guard and deployment policies.

Local Node v24 syntax checks and 43/43 focused tests passed (publisher, write guard, 3D-box optimiser and completion guard); six new cases cover stale baseline, preserved URLs, single owner and asynchronous cleared artwork. No actual authenticated UI or live content write. New exact-head CI and independent review mandatory; owner merge authorisation still required. £0.

## 20 December 2026 — permanent Content Publisher reliability overhaul (candidate 1)

Owner request and Master Control scope claim [7885294301](https://github.com/joepentony-dot/ccgamer_website_new/pull/3216#issuecomment-7885294301). Base `39ad8b759faf45eec5c907090c8eff1339d83620`; single ordinary admin candidate `fix/admin-publishing-reliability-20261220`. Preserve prior independent review, publishing/Pages ownership, all generated output, intro, catalogue, mobile performance, and registration/Arena/Dungeon owners. The private backend was previously paused; do not reinstate dormant music or duplicate the existing publishing chain. No paid expenditure.

**Confirmed code defect:** feature and awards source reads and existing-game edit reads used mutable branch names; commit construction could subsequently read a newer head and parent a stale full-file replacement on it. New game intake already pinned its source but repository artwork checks still used the mutable branch. Pin all these reads and writes to their original revision, keep non-force ref update, and allow existing fallback PR only on definite 403/422 rejection while the head still equals the original revision. Reconcile a lost PATCH response if exact new commit is already head; changed/unknown heads stop without fallback. Existing source-owned new-game intake remains separate. No source records or artwork written by this candidate.

### Cumulative acceptance register (single owner)

| Requirement | State and remaining acceptance |
| --- | --- |
| Concurrent repository changes / atomic transaction | Candidate 1: pinned game-edit, game artwork, video and award checks; 9 focused tests pass, native exact-head CI and review pending. Candidate 2 also blocks stale selected game baseline and provides explicit GitHub reload; native/browser acceptance pending. |
| Duplicate submission / idempotency | Existing new-game intake keeps deterministic branch; candidate guards uncertain ref updates; candidate 2 consolidates competing edit handlers and gates in-flight edits; candidate 3 blocks duplicate feature IDs across all three pinned source collections; cross-session repeated-submit and recovery after PR creation still open. |
| Organised dashboard, wizard, progressive validation and previews | Existing unified publisher recovered; actual authenticated desktop/mobile UX audit and redesign open. |
| Game/video add and update | Existing new-game, game-edit and new-feature routes retained; feature editing, real end-to-end transaction, cross-dataset association acceptance open. |
| Verified credits, magazine reviews, UTA, YouTube | Existing enrichers retained; validate actual fixtures including source outage, wrong edition and unavailable video. No invented data. |
| Curated descriptions and SEO | #3242 regression repaired and reviewed on exact `0b93c120`; retain three consumers and sitemap owner parity; run fresh end-to-end regression. |
| Artwork / WebP | Existing image optimiser and new-game byte/dimension budget preserved, reads pinned; candidate 2 prevents old asynchronous artwork from reappearing after changing games; edit-media budget/verification and full real upload test open. |
| Draft persistence/recovery and retries | Existing publication recovery retained; candidate 3 implements local account-scoped new-game, feature and award text drafts with explicit restore/discard. Existing-game baseline-aware drafts, actual image persistence and cross-refresh idempotency open. |
| Secure publishing | Existing role guard/token separation preserved; server-authoritative least-privilege broker design and authenticated negative testing open; do not expose secrets. |
| Validation and generated output | Existing workflows untouched except focused validation suite; actual new-game build, feature build, catalogue and archive parity pending. |
| Deploy verification and rollback | Existing live verification and guarded deployment unchanged; exact-revision feature/asset proof and rollback exercise open. |
| Lighthouse / protected files | No public CSS, site runtime, cache namespace, source/generated data or intro modifications; existing performance safeguards remain mandatory. |
| Final owner acceptance | NOT COMPLETE, NOT LIVE. Require fully qualified exact-head CI, fresh independent review, explicit merge authority and genuine authenticated end-to-end publish/edit/recovery on approved content. |

Local Node v24: syntax checks on publisher, existing-game update and optimiser passed; `node --test tests/content-publisher.test.mjs tests/content-publisher-write-guard.test.mjs` **31/31 passed** against pinned source copies. No browser or production write occurred. Existing CI now runs the focused suite. Admin module versions updated without changing public service-worker cache. Fresh main verified before staging. No claim of complete overhaul or live reliability.

## 11 December 2026 — Stalag 1 publisher recovery

Master Control handoff [7609376241](https://github.com/joepentony-dot/ccgamer_website_new/pull/3216#issuecomment-7609376241) parks Arena #3293 at its existing draft head. This candidate recovers the original Stalag source and artwork in `77fe3b45f58f5c650ad3e3d3a65d3c7c6e7d495b`. It adds the original Your 64 issue 2 page 42 review (65%), pins the approved Stalag I CRT, and generates game, archive, search, structured data, sitemap and direct-play output with the normal builders. New submissions save off main and use the existing guarded publisher to release source and generated output together. The existing scheduled SEO workflow retries optional pending metadata. The catalogue stayed at 669 entries. The 73-stage rebuild, 123 focused Node tests, catalogue/index parity and local Chromium launch of the real Stalag cartridge passed. Independent exact-head qualification, guarded merge and live verification follow this checkpoint. No paid expenditure.

## 8 December 2026 — Aliens UK follow-up partial candidate (not live)

- Owner priority register7507196879 and foreground claim7507222413. #3261 merged and Pages47993589915 successful; follow-up still required. Main 7c2467ce45a3430ddec893c334b22bd9e660d154. Source verified against Lemon64 UK entry: Mark Eyles Design, Electric Dreams 1987, Ricochet, Software Studios, four coders and Nick Cook. One-record exact design credit, static/runtime display parity, bounded exact PWA transition. UTA stale generated map contained explicit US Version Alternative Software1989 archive6251; actual matcher now rejects this exact relationship even if publisher/curated data drifts, retains Ricochet2609 and excludes wrong match to review. 26 isolated exact-source assertions pass; actual Node and browser/CI pending. New code cache v292. Legacy Zzap US scan removal and owner's Keep Exploring report still need integration/actual rendered diagnosis, not assumed fixed. Three verified UK magazine records remain intact. Manual/emulator variant acceptance also outstanding. Do not merge until all follow-up scope and fresh qualification complete. Existing hourly schedule updated to keep Aliens sole priority, no other production work or spend.

## 7 December 2026 — #3257 recovered Actions; SID metadata contract correction

- Existing #3257 candidate `47b64816bf288c15f469a0179f76aeee87bd7430` remains based on main `6019b07ae96569faba4246e0b09584814c22e548`. Owner-authenticated inspection found Actions enabled, no owner rerun control on the startup failure, and no need to change permissions or paid budgets. GitHub confirmed its Actions/Pages outage resolved at 20:09 UTC. One normal PR close/reopen re-emitted checks after service recovery; supported exact-branch links dispatch `47917217272` passed, and twelve PR workflows actually executed. No startup gate bypass or paid review.
- Retro/Quiz run `47917345497`, job `146970742035`, exposed a stale SID documentary assertion at test line 65: committed watch page now contains a verified `youtube-data-api-v3` upload date `2026-11-17T18:30:34Z`, but the old test demanded the unverified-schema placeholder forever. Update only the contract to require exactly one VideoObject with the exact verified date, video identity, canonical URL and duration when trusted metadata exists; retain no-VideoObject/no-date assertions otherwise. The metadata-free generation and library-enrichment fixture explicitly rejects invented dates. No generated page, metadata, runtime, route or analytics edits.
- Local Node syntax check passed for the corrected test; actual full test/CI requalification is pending at this commit. Earlier seven Node and all 452 filesystem/453 simulated HTTP checks remain historical exact-source evidence; fresh CI is mandatory. Merge only after relevant current-head checks pass, fresh-main expected-head squash and real production receipt. Sole-owner optional external review is waived; active repository ruleset requires zero approving reviews and no review threads were present.
- Recovered canonical YouTube ledger version 5 unchanged: 452 originals, 450 ready, two verified prior writes, 448 pending and two edition holds. Actual live metadata artifact `16104241307` (run `47917217272`, fetched 20:57:40 UTC) matched all 452 expected descriptions and original title/tags/category/language/channel/status fields. No channel writes before production acceptance. Private V14 candidate exact SHA-256 `e4e58faa533cbe7a29f8586f27f91ec12c50ffb8fc14045ad09d896e50b08066` and existing runner v1.1 recovered; included browser package is absent and system Chromium launcher lacks its executable, so actual private gameplay remains unperformed. Preserve live R213 and all V14 payload; no alternative hosting, new utility or commercial release.

## 6 December 2026 — held-description anchor preservation follow-up

- #3245 is merged as `71a0546b072e5557866472a9b440f1b813db7e17`, identical qualified tree. All 16 premerge workflows and exact-head independent review passed; Pages, custom-domain navigation, postmerge Site Safety and all other completed checks passed. The existing Reliable Games Publishing owner created #3246 and is applying its eight-check independent guard. Retain its ownership; no manual bypass.
- Actual live metadata snapshot returned 452/452 public videos on the exact channel. A second live response matched all saved snippet/status originals. One durable rollback/plan/write-ledger file exists at `/CCG MASTER CONTROL/CCG-YouTube-Shortlinks-Rollout-State.json` (`libfile_1205e8a5bdd48191a2802de9e83dbb7a`, version 0 before writes). Both earlier 16-video Drive originals are retained. No description writes yet at this source checkpoint. Live route crawl remains in progress; do not infer per-game gameplay from HTTP checks.
- Exact description preflight exposed five safe anchor variations: Legacy of the Ancients, Speed King and Traffic use the same canonical path without a trailing slash (actual HTTP 200); Insects in Space and Ollie's Follies retain two obsolete game-info URLs (actual 404). This bounded planner follow-up accepts canonical paths with/without slash and pins those two obsolete anchors to their exact current catalogue video IDs. It preserves every original character, including existing URLs, and inserts only the correct new direct-play line. It does not certify the obsolete URLs as redirects or edit existing links. Missing, repeated, mismatched-video, unknown-link and overflow guards remain fail-closed.
- Six planner regression cases pass, including reversible/idempotent insertions, exact prior-long-link migration, slash variants, two pinned legacy video IDs, negative identity controls and the unchanged two edition holds. Actual 452-record preflight now has 450 ready/2 held; all previously qualified 445 descriptions remain byte-identical. The five additional records require fresh exact-head CI/review before external writes. Master of Magic and Wonder Boy remain held pending actual edition/gameplay proof; the live Master of Magic link selects the recorded D64, but that alone does not clear the hold.
- Superseded generated drafts #3240, #3241 and #3243 were closed without merge, retaining their branches. All changed paths are covered by retained #3246; all 721 video records match except top-level timestamp, old canonical HTML/video JSON/game/video sitemaps are byte-identical, all 647 page URLs and six child sitemaps retain equal/newer dates. Current source inventory has one generated publisher vehicle plus this bounded same-branch follow-up. No media, catalogue, emulator runtime, protected intro, schedule or live R210 change. V14 remains private and its browser/gameplay gate remains open.

## 6 December 2026 — direct-play short-link integration candidate

- The original nine-PR queue is 9/9 merged. Final retention-only #2813 merged as `584012a12bdc500c126b2cb0dbcd24c3987e9951`, identical qualified/merged tree; all four postmerge workflows and live custom-domain navigation passed. All 202 originals remain intact. Publisher desktop 12 checks (register 7460907706) and actual GitHub-hosted Pixel 7 mobile 12 checks (47685220212/job146195101501/artifact16002526431) complete; no physical-device/gameplay certification inferred.
- Recovered immutable V3 package SHA-256 `1effba00ae18e4c92651b7a804bbff6426b8a19b02e7e493e216c4b772653704`, current adapter `6f282505156b4c3ab9546ed63401543b06abb4c82008de4ed8c10fe16a25f012`, and its test suite `5dfce16a583a1411121cff2a5faea27df6a3f6d91c883a60234df547a5b35e08`. Original 452-record rollout plan recovered, including two unresolved edition holds (Master of Magic and Wonder Boy). Source copies preserve the recovered generator and adapter; browser fixture now uses the installed Playwright Chromium.
- New source lives under `scripts/c64-play-links/`. Actual current-checkout generation and exact check produced 452 routes / 111 exclusions; all 452 video IDs, short URLs and requested generated-anchor IDs match the recovered plan. Four recorded runtime aliases remain distinct from requested IDs; no guessed edition substitutions. Rebuild calls the adapter after the existing approved anchor owner and checks it at completion; Games Publishing stages its owned output, and existing Phase6B/link workflows cover inputs, outputs and original suites. Initial generated namespace is included in the reviewed commit so deterministic rebuilds and synthetic detached worktrees have committed prior ownership. No media or catalogue changes.
- Actual local validation: original V3 fixture assertions; adapter 16/16; description planner 4/4; Lighthouse protocol 4/4; YAML/Python/Node syntax and diff checks. Full exact-head repository CI, browser redirect/fallback execution, independent review, guarded merge and live route qualification remain mandatory. No route is live yet.
- Windsor account 152802/channel `UCHROCLVcatA449Gg-PoqlKw` exposes description-only updates, but reads returned a cache warning and on-demand refresh is unavailable. A read-only public metadata receipt uses the existing publishing API key; no token is printed and no external write occurs. Both original 16-video Drive backups are retained unchanged. Fresh originals, durable rollback preservation, unique canonical anchors, idempotence, 5000-character/byte bounds and exact readback remain rollout gates. The pure planner and all website jobs perform zero YouTube writes. Missing key/fresh readback is a technical blocker, not an authorisation question. Future game publication automatically updates the same stable route manifest.
- V14 private package remains recovered and unmodified; private actual gameplay acceptance across 15 floors remains pending. Live R210 and all original media are preserved. Three open generated SEO drafts remain separately owned. No schedule or paid-plan change.

## 5 December 2026 — #3242 independent review sitemap correction

- Exact prior head `586b6d18` passed 12/12 CI including real Phase 6B 120 Node tests and twice-repeated 69-stage deterministic rebuild. Genuine Codex review identified one P2 drift in `sitemap-videos.xml` (finding `4808349451`); passing CI alone was insufficient.
- Executed committed `buildVideoSitemap` and `mergeGameDescriptionEnrichments` against all 668 actual records with current verified metadata: full regenerated sitemap equals approved main blob `c2e0a0a18b6d729cd31724e9e52695c6732f6800` byte-for-byte; only Dungeon Master changed, zero missing entries, verified duration `PT10M4S` retained. Stage exact generated output, not manual XML edits. Extend existing regression to compare committed Dungeon Master sitemap row with the real owner's output and actual metadata. Fresh CI/independent review before guarded merge; live acceptance still pending. Central claim `7429943259`.

## 5 December 2026 — #3242 generated candidate restored, real qualification required

- Existing source/test commit `6a180642` retains the exact approved Dungeon Master override and three-consumer regression. Its CI completed 11/13 workflows; Phase 6B and SEO route validation both failed on the stale generated enrichment before the full owning chain could execute.
- Executed the committed enrichment producer against the exact current 668-record catalogue and video metadata in an isolated V8 filesystem adapter: sole changed record `dungeon-master`, output byte-identical to the approved base blob `e07f30fed3eb11e69c85f8f540045a26b162f01e`. Restore this owner-produced blob and the exact previously generated Dungeon Master page blob `ef3f735c16c120d218203e9c4abe4b6b8c6df21f` (no hand-edited HTML); prior native page diff touched only the six description fields. Keep the current verified video metadata and sitemap changes intact. This is a staged recovery, not proof of a full Node rebuild. Fresh existing Phase 6B owning chain, deterministic regeneration, SEO validation and independent exact-head review are required before merge; inspect any real generated drift. Live #3230 Top Picks/BPJS acceptance remains outstanding. Central claim #3216 comment `7429685056`; no main write, new workflow, branch, PR, schedule or YouTube change.

## 5 December 2026 — #3242 source repair staged, regeneration pending

- Existing generated-output branch aligned with main `f90005e4`. Both Phase 6B and SEO route qualification rejected the new Dungeon Master generic snippet. Preserve the exact previously approved catalogue-derived enrichment via the existing override map; extend the existing regression to cover current verified video metadata and all three snippet consumers. Prior isolated V8 proof is recorded in Master Control #3216 comment `7425713519`. Source-only staging is not a qualified release; full authoritative regeneration, actual Node tests, fresh CI and independent exact-head review remain mandatory. No generated page hand edits, main writes or new branches/PRs.

## 4 December 2026 — Who Dares Wins II Top Picks release #3230

- R210 #3235, indexability #3237 and Dungeon Master metadata #3234 are merged and production-verified. Current main `c558c30f5c9c35e70977be66d7b65e7f3f523586` normally merges into the existing #3230 branch, preserving both main and prepared catalogue change. #3234 Pages `47425526392` and five live metadata/schema/sitemap/library GETs passed; all 713 library IDs remain present.
- Exact complete catalogue comparison confirms all 668 records/order/other fields preserved. Only Who Dares Wins II (`who-dares-wins-2`, video `T-WeyFyllec`) gains `top-picks`, retaining `bpjs`. Source validation and 13 existing collection/Lighthouse checks passed. An initial verification lookup used the display numeral rather than the real slug; corrected the lookup using the existing stable video ID, with no source/test changes.
- Authoritative publishing/Pages retain ownership of generated archives. Fresh exact-head CI, final independent review, guarded merge and live Top Picks membership verification remain pending. Remaining ordered PRs: #3079, #3105, #2867, #2816, #2813; short-link V3/452-description rollout remains queued. Existing branches, schedules, backups and source records preserved.

## 4 December 2026 — existing #3237 release reconciliation

- R210 #3235 is merged and production-verified at main `3d76675b5d19fe9c81b3c8b72d64830d7c248ca6`. Reconcile this existing branch by normal Git merge; preserve its complete indexability/deduplication candidate and all current-main files. Resolve only the continuation-document overlap by retaining both histories. No competing implementation branch or schedule.
- Real focused Node command `node --test tests/generated-publishing-guard.test.mjs tests/live-game-indexability.test.mjs tests/lighthouse-performance-protocol.test.mjs` passed 22/22. Fresh exact-head CI, full URL-level live audit, independent review and production verification remain required. No indexing or #3237 deployment claim; the recovered short-link/452-description rollout remains queued.

## 3 December 2026 — consolidated indexability and publisher integrity candidate (DRAFT, NOT LIVE)

- Central assignment #3216 comment 7381026635; #3079 parked (subsequent 23/23 workflows green, independent review outstanding). Closed redundant #3236, retained #3234. Fresh-main-only full-postimage dedup fallback requires exact shared changed HTML; allows only valid related sitemap dates and generated metadata timestamp, rejects unrelated changes. Old strict fallback retained. Detached synthetic positive/negative tests pass; actual Git/Node qualification pending.
- Extend existing SEO Game Route Validation with independent public GET of all canonical catalogue pages, sitemap/archive inventory, robots/status/redirect, header/meta noindex, canonical and static content markers. Bounded two-worker crawl, URL-level artifact, real visible failure if findings. Not Google index status. No catalogue/intro/routing changes; Joe Blade correction through publisher, GSC export and effective-host evidence still required; do not remove redirects speculatively. Exact-head CI, independent review and live release verification required.

## 7 November 2026 — existing #3034 held on demonstrated publisher filter defect

Final browser gate on `ee24bb29c6a3353673a5aa74d54129066fb18bc7` found31 rendered Firebird cards but a zero runtime count/search result. Verified the same existing generator/runtime marker mismatch in served production HTML. Correct the owner to include the runtime's existing `data-publisher-game` and `data-system` attributes, preserving existing markup/metadata/source order and all cards. Added real generated-catalogue/runtime regression: old generator fails `0 !== 31`, corrected producer passes. Regenerate via the full owner; repeat final exact-head CI, independent review, staging/browser/performance and guarded release. Previous-head successes remain historical. Detailed defect evidence is in the Games Archive record. No second implementation branch or weaker check.

## 7 November 2026 — chapter source repair released; generated output qualification active

- #3035 guarded-merged as `47cbfd4ee649f9cf96056ebbe475a56cad0d32ba` after 17 native workflow groups, 86 tests, staged/browser/performance gates and clean independent review; Pages `42415063658` / live navigation `42415253857`, all 99 served artifact hashes and 34 live desktop/mobile watch cases passed (receipt `6713217864`, zero production Supabase requests). Full commands/variance/fixture diagnostics are in the SEO record.
- Existing #3034 normally reconciled at `a326e7cc15b3239105db7045b324c9044a8b6d0f`; two offline 69-stage full rebuilds passed identically. Preserved newer native metadata's author correction rather than silently replacing it with older output. All original IDs/verified dates/access/source ordering and source-owned quiz/guide chapters remain intact. New native #3036/#3037 are preserved drafts with complete-patch audit addendum; #3037 parent failed closed on draft after successful generation, no unchanged retry. Final #3034 exact-head qualification/review/guarded release/production proof remain pending; no schedules or competing automation changed.

## 6 November 2026 — complete generated backlog audit / published chapter preservation

- Audited all 43 open generated SEO/game/publisher PRs against main `c3cad3bfff8c1ed8f8786eac947d1ed126e29a6f`, plus separately preserved #2816 source research. Full binary-patch identities, stale bases, conflicts, already-main payloads and native check states are recorded in `generated-backlog-audit-20261106.md`. Matching titles are not duplicates: only #2929/#2928 and #2895/#2893/#2890 match as complete patches. No PR closed or branch discarded.
- Existing newest generated #3034 (`cb0614b5a4f3c0d8d2d135709bdc948ea859b299`, 279 files, zero behind) and prior #3033 are drafts pending semantic qualification. They retain every staged artifact. Bot PR events are action-required/unexecuted; eight separate explicit validation successes do not make those event runs executed. Independent exact-head review and every applicable release safeguard remain necessary. No automatic main push or unchanged parent retry is authorised by this checkpoint.
- Source/publishing blocker reproduced: Pages omitted library discovery after rebuilding watch pages (live ZX guide zero versus seven in main), and the companion publisher flattened the source-owned C64-v-Amiga grouped challenge in #3034. One source correction reuses the existing guide builder, pins the existing three quiz chapter sets in their authoritative source, and runs the existing library generator/validator during Pages staging. All original URLs/video IDs/access flags/order and the deferred challenge player remain intact. No manually edited generated output, weaker validator, new runtime dependency or schedule. Full details and qualification in the SEO workstream; source repair must release before existing generated output is reconciled and qualified.

## 1 November 2026 — generated branch confirmation consistency fix (BRANCH ONLY)

- Confirmed post-merge SEO Automation run **41281701712** failed in `Commit generated SEO artifacts` after a successful non-force push updated the existing #2981 generated branch from `20753f271` to `af69ad2c2`. Immediate GitHub PR REST read lagged behind the Git ref and falsely reported that the head was not confirmed. Subsequent independent REST/ref reads both showed `af69ad2c2`; no duplicate PR was opened and no sitemap was merged.
- One bounded source follow-up `fix/generated-dedup-remote-confirmation-20261101` verifies the actual remote Git branch via `git ls-remote` after push, with five bounded checks and fail-closed mismatches; it does not trust eventually consistent PR metadata. Adds real local bare-remote fast-forward regression and negative ref/sha cases to the existing suite. Preserve current #2981 draft, all owner approval/CI gates, main protection, public site and catalogue. **BRANCH ONLY; new-head CI/merge/deployment pending.**

## 1 November 2026 — stale identical generated-output PR reuse (BRANCH ONLY)

- Source-level recurrence confirmed: closed #2979 and current #2981 contained byte-identical sitemap output, but the prior deduplication guard deliberately ignored #2979 once main advanced. A fresh generated PR was created instead of safely refreshing the existing draft. No native approval, release or public sitemap claim is inferred from this.
- Single ACTIVE bounded candidate `fix/generated-publishing-stale-pr-fast-forward-20261101`: when a same-repository open generated DRAFT PR has an exact complete binary patch match but stale main ancestry, build a two-parent commit with the staged current-main tree, verify exact patch parity and both ancestors, then update only that same generated PR branch by an ordinary non-force fast-forward. Recheck PR identity, head and main before push; abort on races, non-draft PRs, mismatches or denied writes. Preserve existing generated merge/review/CI gates, all public assets, game catalogue, Omega and Dungeon. Add real temporary-Git fixture to existing generated-publishing guard suite and ensure publishing-integrity CI triggers for this script. No automatic main merge, branch deletion or release qualification bypass.
- **BRANCH ONLY / NOT TESTED BY REMOTE CI / NOT MERGED / NOT DEPLOYED.** Require focused Node regression, exact-head publishing integrity, SEO, Site Safety and applicable full matrix, fresh main, guarded merge and Pages/live verification. Generated #2981 stays parked on native Actions approval; no attempt to bypass it.

## 31 October 2026 — exact-patch generated publishing PR deduplication (BRANCH ONLY)

- Generated output #2967 is blocked solely on the repository's independent Codex receipt after eight completed exact-head validation workflows. Its existing review request is pending; do not create a replacement PR merely to repeat the same generated patch.
- On the sole active ordinary-site source branch `fix/generated-publishing-identical-pr-dedup-20261031`, add `scripts/deduplicate-generated-publishing.mjs`, integrate it after staging in `.github/workflows/games-publishing.yml`, and extend `tests/generated-publishing-guard.test.mjs`. Match only exact complete staged binary diffs against same-repository open generated PRs whose branch contains current main; any differing sitemap/SEO bytes or stale branch requires a fresh candidate. The existing eight-workflow + genuine external Codex receipt + atomic merge gate remains unchanged. GitHub CI, browser/production qualification and guarded merge remain pending; no generated PR or main change has been made by this branch.
- This reduces unnecessary generated PR churn when publication remains blocked without suppressing genuine changed output. Do not claim a release or remove old PRs solely from matching titles.

## 20 October 2026 — Generated-output publisher merge guard (PR #2864, staged)
- The user confirmed both live Home and Games Archive layout improvements work. PR #2862 passed 20/20 workflows and merged as `4d447d6214de151dee24c6683ab8d4c43289c476`; later generated-output PR #2863 merged as `c9fadfc6fb5aad2f161afbdfc5b63f3679e2df1e`.
- PR #2863 auto-merged before independent pull-request qualification. Ten failed PR-event checks had **zero jobs** rather than executed tests. Parent Reliable Games Publishing run `39345293586`, final Omega Pages deployment, Cloudflare build and live navigation passed; this does NOT qualify the unexecuted PR checks.
- Branch `codex/guarded-generated-archive-publishing-20261020` / PR #2864 introduces `scripts/qualify-generated-publishing.mjs` plus Node regression, replacing immediate `gh pr merge` with independently dispatched read-only validation, zero-job detection, exact-head no-findings Codex review, immutable pinned-main SHA, ancestry, and a non-force fast-forward merge commit with the qualified head as second parent (atomic protection against a changed base). Generated-branch cleanup requires an explicit SHA lease. Failure leaves the generated PR open and does not dispatch deployment. `seo.yml` and Phase4D are deliberately excluded from validation-only dispatch because their manual workflows can write content.
- First Codex P1 found that comparing mutable PR base against mutable main could permit merging behind the originally qualified base. The next candidate pins initial main and verifies both immutable base and merge ancestry throughout qualification. New exact-head CI and reviewer clearance are required; #2864 is not merged or live at this checkpoint.
- Do not change protected Omega intro, `games/games.json`, or unrelated generated pages as part of this release. Follow the existing guard gates and report staged, qualified, merged and deployed separately.

## Generated-output custom-domain verification handoff — 25 September 2026

- The first live generated release after #2355 proved the Omega deployment handoff: Reliable Games Publishing merged #2356 as `b3b9a22b5ebb1bcb4f461cf2970273d38d9ba6fe` and explicitly started Omega Stable run `36155903573` by `workflow_dispatch`.
- That deployed run passed, but the existing `workflow_run`-based **Live Public Navigation Verification** follower did not start. This matches GitHub's `GITHUB_TOKEN` recursion rule: explicit `workflow_dispatch` is allowed, while the subsequent workflow-completion event is not guaranteed to start another workflow when the chain originated from `GITHUB_TOKEN`.
- Bounded repair: Omega Stable gains `actions: write` and, only when its own event is `workflow_dispatch`, explicitly dispatches `live-public-navigation.yml` on `main` after deployed-page verification succeeds. Ordinary push deployments retain the existing `workflow_run` follower and therefore do not gain a duplicate explicit dispatch.
- The publishing-automation integrity audit now guards this final handoff. No public site payload, generated archive content, Dungeon runtime, Quest runtime, backend/auth code, cache namespace, or protected intro-loader file changes here.
- Exact-head qualification remains mandatory before merge.

## Post-consolidation generated-output deployment handoff — 25 September 2026

- Live follow-through on current main `e61bc047c31bfd9226f5b8edeeefb1bfc041fcce` found that Reliable Games Publishing run `36151892128` correctly rebuilt and merged generated output as #2354, including the repaired 662-game Games Index.
- The generated PR is created and merged with `github.token`. That merge produced GitHub's branch-based Pages run but did not trigger the authoritative **Deploy GitHub Pages (Omega Stable)** push workflow, whose staging step regenerates/validates canonical routes and sitemaps and whose deployment is followed by the custom-domain navigation audit.
- Current-main repair: Reliable Games Publishing retains its existing validated generated-output PR flow, then explicitly dispatches `deploy-github-pages-omega-stable.yml` on `main` after a successful generated-output merge. The workflow receives only the additional `actions: write` permission required for that dispatch.
- `scripts/audit-publishing-automation.js` now fails if the explicit post-merge Omega deployment handoff or required permission is removed. No game data, generated output, Dungeon runtime, Quest runtime, auth/backend code, or protected intro-loader file changes in this repair.
- Qualification must prove the publishing-automation audit and all triggered repository checks on the exact candidate head before merge.

## Active Wonder Boy enrichment regression repair — 22 September 2026

- Draft PR #2262 on `codex/fix-wonder-boy-enrichment-and-uta-audit` repairs the new Wonder Boy source record from the incorrect 1979 year to the verified 1987 C64 release and pins its Lemon64 game source so magazine-review import has an explicit authoritative input.
- Content Publisher preflight now recognises wording such as “1987 conversion/port/release/version”, preventing a mistyped year from silently defeating downstream magazine and tape matching.
- The publisher no longer treats the GitHub workflows alone as proof that a game is complete: after they pass it re-checks the pending magazine-source queue, the materialised magazine-review chunk, the C64 UTA mapping and the UTA manual-review queue. A missing required enrichment is surfaced as **Archive enrichment incomplete** rather than a false success.
- Reliable Games Publishing now requires a fresh full UTA mapping run instead of treating UTA refresh as best-effort. Ambiguous title matches remain excluded to the manual-review queue.
- Qualification is in progress; do not merge until the exact head is green and the user explicitly authorises merge.

## Retiring a video-less game — #2734 (14 October 2026)

- The owner requested retiring `/games/the-happiest-days-of-your-life/` while its YouTube/Drive video is unavailable. The existing PR #2734 removes exactly one catalogue entry, stale video override, static canonical/legacy pages, and generated archive/sitemap entries; all other games, manuals, backups and media remain intact.
- Source audit found `_redirects` still force-rewrote the deleted canonical route into `/games/game.html?slug=the-happiest-days-of-your-life`, defeating the intended removal. This same existing PR removes that one obsolete rule and strengthens `scripts/audit-legacy-game-routes.js` to reject orphaned forced game rewrites for ANY removed title.
- At this review-head preflight the authoritative catalogue contained 665 games and 649 explicit game rewrites, including exactly one orphan for the retired title. After removing that single rule, 648 rewrites remain, with no orphan; 17 active titles continue to use their physical folders (existing allowed warning). No shared redirect rules or live routes for other games were modified.
- This is a guarded candidate, NOT merged or deployed. Reconcile latest main changes, rerun exact-head Node/SEO/sitemap/route-publishing/site-safety/Workers tests, review changed generated output ownership and independently inspect the retired URL behavior before merging. Do not replace owner-retained manuals or originals.
# Content publishing and game music

## Scope

Content Publisher administration, asset optimisation, music upload, R2/Worker routing, publishing guardrails, and supporting docs/tests. Key paths include `admin/`, `workers/game-music-upload/`, `tests/`, and `docs/content-publisher-r2-music-setup.md`.

## Verified checkpoint — 2026-09-18

Repository state for this workstream has been reconciled through the Content Publisher magazine/no-music repair on current `main`. Always refresh live GitHub before acting.

- #2103 **MERGED** — switched the dedicated game-music Worker to its `workers.dev` deployment path while retaining `GAME_MUSIC -> game-music` and `keep_vars = true`.
- #2105 **MERGED** — current-main 3D-box WebP optimiser repair.
- #2073 **CLOSED / SUPERSEDED** — do not revive or merge it after #2105.
- #2109 **MERGED** — authoritative game/archive publication output for that scope.
- #2110 **CLOSED / SUPERSEDED** — the old game-music endpoint follow-up is intentionally unmerged after the unified Content Publisher removed game-music upload.
- #2150 **MERGED** as `5223f5053bceee18e70e70440992f31ff2510c7d` — resilient magazine-source recovery, Road Rash review materialisation, and removal of game-music upload from the unified Content Publisher.
- #2157 **MERGED** as `bde682be7311c5206b390a4bcfbd52891bc83fbc` — authoritative generated game/archive output after #2150; Road Rash materialises 21 magazine-review records with source links.
- #2159 **MERGED** as `13311f9e8b7a0a9376bbd5ca84451eb37d908a40` — fixes the successful Lemon refresh counter path and adds regression coverage.

## Dormant game-music Worker status

Verified production Worker URL:

`https://ccgamer-website-new.joepentony.workers.dev`

The Worker source/configuration is designed to:

- accept `POST` and `OPTIONS`
- require `GAME_MUSIC`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `SUPABASE_SERVICE_ROLE_KEY`
- validate the browser bearer token with Supabase Auth
- read the caller's authoritative `user_roles.role` server-side
- allow only `editor`, `admin`, and `superadmin`
- accept only `.mp3` / `audio/mpeg`, maximum 25 MiB
- write exactly `<slug>.mp3` to the `GAME_MUSIC` binding
- restrict CORS to the exact configured `ALLOWED_ADMIN_ORIGIN`

Expected account-side configuration:

- `GAME_MUSIC` -> `game-music`
- `SUPABASE_URL` = the site's existing Supabase project URL
- `SUPABASE_PUBLISHABLE_KEY` = the site's public Supabase publishable/anon key
- `ALLOWED_ADMIN_ORIGIN=https://www.cheekycommodoregamer.co.uk`
- `SUPABASE_SERVICE_ROLE_KEY` stored only as a Cloudflare Worker secret

Production probes on 2026-09-16 show the deployment is **not ready for publisher traffic**:

- `OPTIONS` from `https://www.cheekycommodoregamer.co.uk` returned HTTP 204 but no `Access-Control-Allow-Origin`
- unauthenticated `POST` returned HTTP 503 `server_not_configured` instead of the expected authentication rejection
- public HEAD for `legacy-of-the-ancients.mp3` returned HTTP 404

Therefore at least one required runtime binding/variable/secret was missing and `ALLOWED_ADMIN_ORIGIN` was missing or mismatched at that checkpoint. This no longer blocks the unified Content Publisher because #2150 removed the game-music upload surface. #2110 is closed unmerged; any future audio-uploader project must be treated as a separate, newly authorised workstream rather than reviving that PR.

Never expose the service-role secret while verifying it.

## Historical #2110 repository scope

At the audit checkpoint its net diff is exactly three files:

- `admin/js/content-publisher.js`
- `admin/js/content-publisher-existing-game-update.js`
- `tests/content-publisher.test.mjs`

Both new-game and existing-game MP3 upload paths are changed from `/api/admin/game-music` to the verified production Worker URL, and regression assertions require both paths to use that URL. The temporary branch-only patch workflow previously used during repair has been removed.

Focused syntax and publisher/Worker tests passed before the final temporary-workflow cleanup; the production environment blocker, not repository logic, was what prevented merge at that time. #2110 is now closed unmerged.

## Cloudflare connected-build isolation

The Cloudflare Git integration has been building unrelated repository branches. The intended account-side isolation remains:

1. production branch: `main`
2. disable builds for non-production branches
3. root directory: `workers/game-music-upload`
4. build watch include paths: `workers/game-music-upload/*`
5. no broad repository-wide deployment fallback unless Cloudflare Workers Builds cannot express the supported filter

Do not move website DNS to Cloudflare merely for this Worker. No authenticated Cloudflare account connector is available in this repository session, so account-side build filtering and runtime variable/secret correction cannot be completed from GitHub. Do not request Cloudflare secrets or API tokens in chat.

## Legacy of the Ancients upload boundary

Required R2 object name:

`legacy-of-the-ancients.mp3`

Expected public playback URL:

`https://pub-2f6ac7261f6347f59524930d84e71a92.r2.dev/legacy-of-the-ancients.mp3`

No actual `legacy-of-the-ancients.mp3` source file is present in the repository/project material available to this workstream. Do not fabricate an upload with unrelated audio.

That sequence is no longer an active Content Publisher action. If game-audio upload is revisited later, start from current `main`, re-verify the Worker/R2/account configuration, and design it as a separate feature without restoring a broken control to the unified game-publishing form.

## Guardrails and next action

Do not alter Dungeon Carnage runtime, Commodore Quest, protected intro-loader files, unrelated deployment systems, or generated game data as part of this workstream.

**Current state: COMPLETE for the requested Content Publisher scope.** New-game publishing no longer depends on the game-music Worker. Magazine enrichment is best-effort and retryable, while canonical game publication continues when Lemon64/Lemon Amiga is temporarily unreachable.

## Session log

- 2026-09-16: #2103 merged and its production Worker deployment succeeded.
- 2026-09-16: #2105 merged; superseded #2073 is now closed without merge.
- 2026-09-16: Verified the production Worker hostname and opened #2110 for both new-game and existing-game upload endpoints.
- 2026-09-16: Production probes found missing/mismatched CORS/runtime configuration; #2110 remains blocked and draft.
- 2026-09-16: Removed an accidentally retained temporary patch workflow from #2110; current net delta is three publisher/test files only at the audit checkpoint.
- 2026-09-16: Post-#2104 reconciliation stabilized the checkpoint wording; no Content Publisher implementation was changed.

## Completed Content Publisher repair — 2026-09-18

PR #2150 (`codex/content-publisher-magazine-reliability-no-music-current-main`) was qualified and merged as `5223f5053bceee18e70e70440992f31ff2510c7d`. The generated publishing chain then merged #2157 as `bde682be7311c5206b390a4bcfbd52891bc83fbc`. A post-merge review found a success-path counter shadowing bug in `refresh-lemon-game-cache.js`; #2159 fixed it and merged as `13311f9e8b7a0a9376bbd5ca84451eb37d908a40` after the full triggered PR matrix passed, with one unrelated Site Safety WebDriver timeout passing on unchanged retry.

Road Rash exposed two separate admin defects:

- magazine enrichment still depended on GitHub Actions being able to fetch Lemon Amiga directly; the live Road Rash source returned HTTP 403 to Actions, so no local cache/review records were created and the later "Require new-game enrichment completion" guard contradicted the documented best-effort/non-blocking source policy;
- the game form still exposed an MP3 upload control even though the production upload path remains unverified and blocked by Cloudflare account-side configuration.

PR #2150 therefore:

- removes the game-music control and all associated new-game/existing-game/completion-state upload code from the unified Content Publisher while leaving the dormant Worker infrastructure untouched;
- keeps 3D-box upload behaviour unchanged;
- adds a shared Lemon fetch helper that tries the live source first and then an Internet Archive Wayback snapshot;
- keeps exact title/platform/original-year/original-publisher validation before any automatic source is trusted;
- removes the hard workflow gate that let an external source outage fail the entire new-game publication;
- preserves unresolved sources as retryable enrichment rather than a canonical publishing blocker;
- adds a verified 21-row Road Rash magazine-review supplement and records the exact Lemon Amiga provenance URL;
- repairs the Road Rash SEO description and the truncated `ccg_rating_reason`;
- adds focused regressions for the archived-source fallback, non-blocking publishing contract, Road Rash review set, and absence of the game-music control.

Current verified result: the admin game form has no game-music upload control; Road Rash is generated with 21 magazine-review records and review links; external Lemon availability no longer blocks canonical publishing; successful live/Wayback refreshes increment their result counter correctly. #2110 is closed unmerged and must not be revived merely to restore the removed uploader.

- 2026-09-18: #2150 merged after exact-head qualification; #2157 materialised Road Rash and its 21 magazine review records; #2110 closed unmerged as superseded.
- 2026-09-18: #2159 merged after all triggered checks passed; its first Site Safety attempt hit an unrelated WebDriver timeout and the unchanged rerun passed.
