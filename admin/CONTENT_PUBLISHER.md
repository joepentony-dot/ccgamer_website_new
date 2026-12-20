# CCG Content Publisher

## Purpose

`/admin/content-publisher.html` is the preferred front end for adding new C64/Amiga games and new CCG video features. It saves authoritative game data and approved artwork to a per-game intake branch. Existing repository automation remains responsible for generated pages, archives, structured data, the Video Library and sitemap output.

The legacy Game Builder and Retro Video Builder remain available as fallbacks.

## Security model

- The YouTube Data API v3 key is **never** exposed to this browser page.
- Verified YouTube metadata is read from `/data/video-metadata.json` for health/preview information.
- New video IDs are verified later by the existing GitHub Actions secret `YOUTUBE_API_KEY`.
- The publisher currently uses the same browser-side GitHub token model as the legacy Retro Video Builder. By default the token is kept for the browser session only. The user can explicitly choose to remember it on that browser.
- If a direct update to `main` is rejected, the publisher creates a review branch and pull request instead of forcing the ref.

## Concurrent publishing safety

Video additions, historical award additions and existing-game edits read the authoritative data at an immutable Git commit SHA. Their replacement is constructed against that same revision. New game intake keeps its separate staged branch, and its existing artwork checks use the same source revision. If the target branch changes before or during a direct write, publication stops rather than replacing a newer source file. Review current content before retrying.

A lost response is reconciled against the exact commit at the target ref. Only a definite protected-main rejection on the original revision can use the existing pull-request fallback; ambiguous failures do not create another submission. Git ref updates are never forced. Existing-game edits also compare the full original selected record with the pinned GitHub record before writing. If any field changed, save a copy of your draft and use **Reload selected game from GitHub** to explicitly discard and reload the latest fields and artwork. Unchanged source URL lists are retained. Switching games clears selected art and prevents old asynchronous image conversions from restoring it. This is transaction and stale-form protection, not yet full draft or cross-session editing recovery.

## Recovering new-content drafts

New-game, video-feature and award forms automatically save allowlisted text and selections in this browser after the normal admin role check. Use **Restore draft** to load the saved form or **Discard saved draft** to remove it without changing the current form. Restore requires confirmation and does not submit anything. Selected artwork files and authentication credentials are not saved; reselect artwork before submitting. Drafts remain until explicitly discarded, even after publishing. Existing-game edits use the original-record safety check and are not yet autosaved. Browser storage can be cleared by the browser or user and is not a server backup. If it is unavailable, keep a separate copy. Other-tab modifications are detected before normal writes; this is not an atomic storage lock.

New video features must have a unique YouTube ID across Retro Specials, Retro Events, and Amiga Demo/Music, with a unique slug within the selected collection. All three sources are checked at one pinned GitHub revision; unavailable data stops publication rather than allowing a duplicate. Existing game-video association and edition handling are unchanged.

## Adding a game

The game form collects the authoritative fields used by `games/games.json`:

- title, system, year, slug and ID
- genres and collections
- description and CCG rating
- YouTube URL / ID
- thumbnail path and optional local thumbnail upload
- manual/PDF and authorised disk URLs
- optional direct Lemon64/Lemon Amiga source override for magazine-review recovery
- publisher/developer/programmer/graphics/musician/producer/re-release credits

Lemon64 and Lemon Amiga are not required publishing inputs. For a new C64 or Amiga game, Reliable Games Publishing tries verified live/archive source candidates and imports available magazine-review records. C64 games also refresh the Ultimate Tape Archive mapping using title, publisher/re-release and release-year evidence. External source outages and unverified YouTube metadata leave optional enrichment pending. The scheduled SEO workflow hands pending enrichment back to Reliable Games Publishing for another attempt. Curated magazine records and official Zzap!64 sources remain supported independently in the repository.

The publisher refreshes the current GitHub `games/games.json` immediately before writing, rejects duplicate slug/ID values, rejects thumbnail path collisions and creates an atomic Git commit containing:

- `games/games.json`
- the optional local thumbnail at `resources/images/thumbnails/all/...`

It does **not** write generated game pages or sitemap files itself.

The game form deliberately does **not** expose a game-music uploader. Game audio remains outside `games.json` and is managed separately until a production upload path is available and verified end to end.

For a new game, the publisher dispatches Reliable Games Publishing on main with the saved intake identity. The workflow validates the intake, builds the catalogue and dependent output together, and opens one reviewable release snapshot. The existing game-edit and video-feature paths retain their existing source workflow.

1. Reliable Games Publishing refreshes verified magazine metadata and, for C64 games, the Ultimate Tape Archive mapping.
2. A completion gate checks new/enrichment-relevant changed games and stops publication from being marked complete if known magazine or UTA enrichment is unresolved.
3. Reliable Games Publishing rebuilds canonical game routes, archives, search/index data and normal sitemap coverage.
4. SEO Automation securely refreshes verified YouTube metadata.
5. Video SEO generates verified `VideoObject` data where YouTube supplies an upload date.
6. The Video Library and video sitemaps are regenerated.
7. Sitemap/SEO/protected-file validation runs.
8. The publisher polls the matching workflow runs and then checks the final live URL.
9. The site-wide GoatCounter publishing safeguard runs on the final `_site` artifact after the protected game-page parity audit. It adds tracking only where missing, checks every complete HTML page (including newly generated game pages), and stops deployment if any page cannot be safely instrumented. The new-game `games/game.html` template already contains the approved tracker; no analytics checkbox or manual game-entry step is needed. No visitor API credential belongs in a generated game page.

## Site visitor and game view counters

The final GitHub Pages staging owner runs `node scripts/ensure-goatcounter-coverage.js --root _site` followed by `--check`. This enforces one approved GoatCounter tracker and one copy of `/js/ccg-visitor-metrics.js` on every complete HTML document, including every new game emitted by Reliable Games Publishing. The admin editor does not require any additional field or manual step.

- **Archive visits** on `/home.html` use a shared `ccg-archive-session` GoatCounter event with **one count per browser every rolling 60 minutes** across the entire public website. A local browser timestamp prevents repeats during that hour; the event uses `no_session: true` to bypass GoatCounter's fixed eight-hour deduplication window. This does not establish unique humans across browsers or devices, and storage-blocked browsers do not send the hourly event. The new event starts from deployment; historical pageviews cannot be converted to unique visitors.
- **Game views** on `/games/<slug>/` use each canonical game's existing GoatCounter page count, displayed **at the bottom of the game footer**. The publishing safeguard sets `no_session: true` on canonical game-page tracking only, so every recognised page load and refresh increments that game's count regardless of the site-wide eight-hour Sessions setting. Prior data remains historic session-deduplicated counts, while newly recorded game views count page loads. Counters may be cached.
- Both displays use GoatCounter's public, token-free `/counter/...`.json endpoint, which may be cached by GoatCounter for up to four hours. Missing stats, blocked calls or a disabled public counter show `—` instead of invented values.
- Site owner must enable **Settings → Site settings → Allow adding visitor counts on your website**. GoatCounter **Sessions** can remain enabled for normal non-game page visit reporting; the hourly event and game page loads explicitly bypass GoatCounter session deduplication. This account setting cannot be modified by GitHub deployment. The dashboard itself should remain private.
- **Security:** no API bearer tokens may appear in public HTML/JS. Any token previously exposed in Git history must be revoked in the GoatCounter account and cannot be secured merely by changing the source file.
- The staging safeguard applies to the deployed copy *after* approved game-page SEO/emulator parity checks; it does not rewrite the source game files or protected intro stack. The reader-facing game-count styling stays in `resources/css/game-pages.css`.

## Lighthouse performance contract for new games

New games are subject to the permanent repository contract in `docs/LIGHTHOUSE-PERFORMANCE-PROTOCOL.md`.

The unified publisher now treats performance as part of publication correctness:

- a newly published game thumbnail must use WebP;
- the browser optimiser targets 350 KB and refuses a thumbnail above the 500 KB hard limit;
- optional 3D box uploads are converted to WebP and must remain at or below 500 KB;
- the authoritative rebuild validates the generated canonical route for reserved hero dimensions, eager/high-priority LCP artwork, deferred shared runtime and non-eager source markup for the video iframe;
- Reliable Games Publishing compares a newly added game with the previous source revision and rejects a new thumbnail that bypasses the WebP/size contract.

Existing legacy artwork is not mass-rewritten merely because it predates the rule. If an existing asset is replaced, the normal changed-image budget applies.

This contract is not permission to reduce visual quality. Artwork should remain visually faithful while avoiding needless bytes and dimensions.

## Fail-closed artwork preflight and recovery

Before a new game is committed, the browser checks the actual image bytes, not just a filename. It accepts standard lossy VP8, lossless VP8L and extended VP8X WebP artwork with readable intrinsic dimensions and enforces the 500 KB image budget. It checks any uploaded thumbnail/3D box and reuses existing matching GitHub artwork after verifying its contents. A missing required thumbnail or an unreadable image stops publication **before** adding the game to `games.json`. The optional 3D box is not required.

The game-page generator is regression-tested against all three WebP flavours, including the ordinary VP8 container used by Gloom. The Content Publisher validation workflow executes the same artwork tests before changes can be accepted.

The generated-output writer still owns page creation, library indexes, archived credits and sitemaps. Independent checks and a completed exact-head Codex review remain mandatory before merging generated output. These checks can take up to 45 minutes. The admin's recovery monitor allows enough time to observe them and labels the wait as an independent-review stage, not an immediate publishing failure.

If a workflow fails during its merge/review stage, do not create the game again or blindly dispatch another build. The existing source record remains committed and the status panel identifies the failed step. Review the generated-output pull request and its findings, then resume or retry only after the blocker is resolved. A game may only be marked live when its canonical URL responds.

The **Retry game publishing on current main** control now checks the authoritative game source record, the corresponding original failed workflow, newer successful runs, active or queued workflow runs, the exact generated-output PR and whether the canonical game page already exists on main. It refuses duplicate work when the game is already generated, merged, awaiting review, or its state cannot be verified. A retry does not add another record to `games.json`. The admin cannot invent an automatic fix for a failed code review or deterministic build defect; those are reported and retained for inspection.

On returning to the admin, the Status panel independently checks whether the saved game's canonical HTML and OpenGraph URL have appeared on the public domain. It reconciles an older failed browser status to **Live** only when the exact game page is verified; an unrelated HTTP 200 or redirect shell is not accepted. Historic log errors must never override a later successful publication.

## Adding a video / feature

Supported source datasets are:

- `data/retro-specials.json` (including Zzap!64 long-form videos)
- `data/retro-events.json`
- `data/amiga-demo-music.json`

Paste a normal YouTube URL, youtu.be URL, Shorts URL, live URL or embed URL. The publisher extracts the 11-character video ID and previews the YouTube thumbnail.

If the video is already present in verified metadata, the form displays its title, upload date, duration and the number of timestamp-style chapter lines currently detected in its YouTube description.

For a new video, the browser deliberately does not call the YouTube Data API. After the source commit reaches `main`, SEO Automation uses the GitHub secret to retrieve the official metadata. If YouTube does not return the video, the generators withhold `VideoObject` markup rather than inventing dates or durations.

## Publishing status

The Status tab tracks:

1. source commit
2. verified YouTube metadata
3. generated page and structured data
4. `/videos/` library
5. existing sitemaps
6. validation
7. live canonical URL

This is a browser view of the repository automation; the GitHub workflow results remain the source of truth.

## Legacy tools

- `/admin/games-editor.html`
- `/admin/retro-events-editor.html`

The legacy Retro Video Builder now links prominently to the unified publisher so existing admin navigation still leads users to the new workflow.


## Recovering an interrupted edit

New-game, feature and awards drafts are saved locally after role validation. Existing-game drafts are separate and tied to the signed-in account and the originally selected game. Reopen the same game and choose **Restore saved edit**. Recovery restores approved form fields, not artwork files; reselect artwork and review the form before submitting. Drafts never publish automatically.

When the catalogue record has changed, the old draft cannot be restored automatically. Choose **View saved edit**, compare it to the current catalogue record, and manually reapply only the intended changes. Use **Discard saved edit** to remove the browser copy once it is no longer needed. Browser storage is not a server backup; a different device, cleared storage, or a browser closed before a pending save completes may not retain recent changes.

When editing an existing game, metadata changes do not regenerate its curated description. **Regenerate factual description** is an explicit operation and confirms replacement of existing manually edited or loaded copy.


## Editing an existing video or feature

Open **Videos / Features**, choose **Edit an existing video or feature**, and select its title in the appropriate section. The form preserves the section, page slug, original catalogue ID and order, and existing authored content and credits not represented by editable fields. Use **Reload selected feature from GitHub** to obtain an authoritative current version. An edit is refused if the underlying source record changed; review the latest record and reapply only your intended changes. An unchanged edit does not create a commit.

Local feature edit drafts are isolated by account, section and original slug, and stale drafts can be viewed for manual comparison but cannot be restored automatically. The publisher confirms a video or members-only flag change before submission. Replacing a video with authored chapters, chapter guides, play-along or editorial metadata requires a separate reviewed update, to avoid invalidating that work. Changing a page address or section also requires a separate reviewed route migration.

After source acceptance the publisher waits for existing SEO automation, then verifies the exact publicly deployed source entry and matching canonical watch page, YouTube ID, SEO fields, title and descriptive copy. It reports pending rather than declaring a feature live on the basis of a generic HTTP success. Verified video metadata remains separate from publication: newly scheduled/private video metadata may still be pending. The displayed members-only label is checked, not the accessibility of the video or enforcement of a paywall.

Only one main publisher operation may use the shared status panel in a tab while it is active. This is not a distributed lock; immutable source and ref checks still protect repository writes.


## Interrupted feature publications and protected-main reviews

Open **Publishing Status → Saved video / feature publications**. The browser records the immutable prepared feature commit, source base and resulting tree before attempting a mutable Git reference or review creation. Select the saved receipt and choose **Check saved publication** to read the prepared source, current configured GitHub branch and exact public page. This does not create a commit, rerun an automation, open another pull request or merge anything. A saved branch or open/closed PR is not proof of deployment. Non-main branches and other repositories never receive a production-live result. The browser must be signed in to the same account and connected to the same repository and branch; clearing local storage or changing devices loses the browser receipt.

If a feature has an unresolved local receipt, inspect it before another submission. **Forget local receipt** deletes only the browser record after confirmation; it does not cancel a review, undo source, or roll back the website. If GitHub refused a direct main update, the publisher uses a stable review branch scoped to the logical record and immutable source base. Exact retries and uncertain responses reconcile the existing branch/PR and retain all normal review gates. A different pending submission is blocked rather than overwritten; inspect the identified existing GitHub review. Existing timestamp-style open reviews are also detected. Review branch names are intentionally not automatically deleted, force-updated, reopened or merged.


## Overview, preflight and feature-edit rollback (candidate 7)

Overview links to games, features, awards and publishing status. The destination label is configuration only, not a verified credential. Run **read-only preflight** on the chosen form to verify its current source revision; repeat if the form or connection changes. This is not permission to publish and does not waive independent review, metadata enrichment, validation or live verification. The writer always checks current source independently. Existing edits preserve unchanged legacy artwork; newly selected or changed artwork must satisfy WebP and 500 KiB limits.

In Publishing Status, select a saved feature publication and choose **Prepare reviewed edit rollback**. The publisher checks the immutable prepared commit and parent, restores only a uniquely identified previous record, and refuses if the current record was changed since publication, the prior record is absent, or its video ID now conflicts. Confirm the proposal to create a normal review PR, never a direct main update. The exact proposed rollback receipt is saved before ref creation and links the original revision for audit. Use **Check saved publication** after review/merge to verify exact source and the deployed page. Do not forget a receipt merely to retry. Game edit and unchanged newly added award year rollback are available in Publishing Status (reviewed only, see below). Deletion of newly created features or published game routes requires a separate reviewed change; no automatic destructive rollback is provided.


## Game and awards receipts (candidate 8)

Publishing Status retains scoped exact source receipts for multiple games and award years. Check saved publication is read-only. Resume verified game intake is separately confirmed and refuses duplicate or ambiguous workflow dispatch; inspect GitHub Actions if a dispatch cannot be confirmed. Existing game edits do not permit silent route/ID/system migration. Prepare reviewed rollback restores only changed existing-game fields and exact previous artwork where current values/bytes still match, or removes a newly added unchanged award year. Each rollback persists its revision and original commit reference before creating a review branch. It never merges or deploys automatically. Deletion of published game routes needs separate dependency and stale-generated-output review. The prior unscoped last-game recovery record is retained, not silently adopted. The exact receipt, not a successful workflow or HTTP status by itself, is the source of current verification.

## Qualification and exact-source checks (candidate 9)

Run preflight before submission. Games now use the same factual description/source checks as the final submit guard. For a box-only replacement, live verification compares exact published catalogue and WebP bytes, then verifies the current canonical page without requiring regeneration of unchanged HTML. The saved source revision must still be accepted by main. Other changes require a later canonical page commit matching the current live HTML. Native browser qualification is gated in Content Publisher Validation with synthetic read-only production boundaries; it does not replace the authenticated post-merge acceptance check.

## Guarded retirement of games and video features

In Publishing Status, enter the exact type and canonical slug, then choose **Audit removal (read-only)**. This checks a pinned main revision and all four authoritative catalogues, not the entire repository. Run the displayed repository audit command in a checkout. The planner conservatively reports every tracked text reference and unexpected route file; dependencies, including generated archives/sitemaps, require separate owner-coordinated review. Artwork, manuals, ROMs and shared metadata are preserved. Never use global stale-output deletion as a shortcut.

If the repository audit is clean, a maintainer on the exact dedicated review branch may use `--prepare TYPE/SLUG@HEAD` with the exact proof printed by the audit. This produces only an uncommitted local patch. Inspect the diff, run the existing publishing jobs and obtain independent review and explicit merge approval. Content Publisher Validation qualifies dedicated retirement review diffs; it rejects unrelated changes and unresolved dependencies. No removal is automatic. After a separately authorised merge/deployment, enter the merged review number and choose **Verify reviewed removal** to check pinned source, both retired routes (404/410), public catalogue parity and official sitemap absence. A failed check is not a reason to repeat deletion.

A same-path WebP thumbnail replacement at the same intrinsic dimensions can verify against an existing canonical page only after exact asset-only source proof, deployed bytes, current-source ancestry and canonical hero dimensions match. Changed dimensions require a newer generated page.

## Verified publication versus complete pipeline

Publishing Status now uses the same exact saved game receipt for both Resume last publication and Check saved receipt. A reachable canonical game page is insufficient: the current source record, artwork bytes, immutable repository history and public HTML must agree. Older cached live flags are rechecked. Video receipts verify the current authoritative record and the canonical watch page, then confirm main has not moved during inspection. The pipeline still requires all upstream stages (including verified YouTube metadata) to be complete before showing overall success. Optional or unavailable enrichment is reported rather than invented. A receipt check never submits duplicate content or merges a PR.
