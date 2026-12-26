# CCG — Retro Gaming Showdown: permanent development and acceptance register

## 26 December 2026 — initial offline candidate (branch only)
Owner approved the permanent project and £0 spending limit. Sole candidate branch `feature/ccg-retro-gaming-showdown`, based on inspected main `1dea45b702a99837c30379a5a1744283df3d1932`. No matching tournament PR/branch found before creation; historical #3022 is an unrelated video page. Source/test commits 8d10a09c273c32f1bba3f4c6f34ee901cef55acf and bf683dc859b8b10bac48daa1c711d2b9b295deb2. No PR, release slot, public route, deployment, schedule, account write, or paid service enabled. Coordinate with existing Master Control register #3216; never claim or transfer its exclusive release slot without its current coordination.

### Acceptance matrix
| Capability | Status and evidence |
|---|---|
| Genre catalogue and 16/32/64 bracket | Offline engine implemented; pinned main 669 records, all 15 genres checked, 30 enough-entrant genre-size combinations before eligibility/media-rights filters. Explicit curated entrant ordering; no automatic seeding or rights claim. |
| Voting | Pure tally across one or two confirmed video IDs. One earliest valid unedited top-level exact A/B comment per channel, case/whitespace normalization, deterministic timestamp tie-break, duplicate suppression. Trusted snapshot/receipt contract only, not a live API. |
| Deadlines/rematches | Default 48h, integer configuration 1–168h, half-open count window; 24h rematches after confirmed publication, repeated tie remains unresolved (including zero votes); no arbitrary winner. |
| Progression/final/third place | Automatic winner/semifinal loser progression and completed podium, immutable input; fixture tests. |
| Durable concurrent settlement and audit | Pending; server-side transaction, state version, authoritative clock, trusted verified complete paginated snapshot including moderation/deletion policy, publication receipt, no duplicate jobs or cross-tournament reuse. Client inputs must never prove authority. |
| Premium animated bracket / desktop/mobile hub | Pending; scoped Omega assets, no eager embeds, performance protocol, accessibility, real browser qualification. |
| Media artwork and footage / production templates | Pending rights verification per asset; reuse approved footage/artwork only; coordinate reusable Music Challenge infrastructure before building new tooling. |
| Shorts/landscape, thumbnails, titles, descriptions, pinned comments | Pending shared production workflow, API permissions/quotas and private dry runs; one coordinated publish authority. No automated upload/post or scheduling enabled. |
| Results reveals, history, Hall of Fame, Champion of Champions | Pending permanent records and presentation. |
| Predictions, achievements, personal statistics | Pending shared existing member/achievement interfaces, privacy and backend security review. |
| Admin dashboard, OBS, Streamer.bot | Pending; existing authentication and read-only overlays; authorized controls only. |
| Qualification and release | Local Node 24.24.0 `node --test scripts/showdown/engine.test.mjs`: 9/9 tests passed, including complete 16/32/64 tournaments, ties and dedupe; separate pinned real catalogue candidate audit passed all 15 genres/30 feasible combinations. No hosted CI, review, browser or live verification. £0. |

### Next safe action
Recover this exact branch and reconcile with fresh main, coordinate Master Control queue and inspect existing backend/achievement and publishing owners. Add trusted publication/snapshot adapter and durable idempotency design with fixtures, API permission/quota verification and no live writes. Confirm proposed first-valid, unedited-comment, repeated-tie and explicit seed-order policies before live use. No second schedule, no competing codebase, no merge until all applicable CI, independent review, current-main, protected release and production acceptance gates pass. Never equate offline tests to genuine YouTube voting, video publishing or live deployment.
