# About profile refresh — 21 December 2026

## Candidate (branch only, not live)

- Owner request: add supplied portrait and materially improve the About Me page and the photo presentation. Branch `feature/about-profile-refresh-20261221` from pinned main `05377a0633c8735de78bd6e41e02f4c532ac260e`. Open PR inventory checked: no existing About-profile owner or competing About change identified. Other workstreams remain independent.
- Isolated editorial layout: prominent user-supplied portrait (exact original WebP, SHA-256 a39294a8d6f393791cc87fc2cbf43fde619a0a0f4ffe63a47dbdae007c10c1ec), story/family, Jonathan gallery, studio/favourites/SID player, father dedication, Legends & Heroes and community navigation. Preserve existing public shell/auth/nav/footer, canonical and structured data, all existing photo originals, audio URL and social destinations. Full photo framing; per-image display-only brightness/contrast/saturation, not fabricated replacements of family or guest images. Studio received documented AI-assisted restoration (new optimized 1200×654 WebP, 191204 bytes) which can differ in fine details; caption identifies it and links to exact original. Every archival shot links to its original. All 17 rendered image dimensions match actual bytes; portrait 148840 bytes eager/high priority, others lazy/async, native audio preload none.
- Actual local checks: `node --test tests/about-page-profile.test.mjs` 3/3. Isolated native Chromium using repository page HTML, retrieved primary/shared CSS and scripts, original GitHub photos and supplied portrait: 1440 and 390 C64, 768 and 320 Amiga; 17/17 images loaded each, no About-content horizontal overflow. Visually inspected desktop overview and desktop, tablet and mobile hero. Shared runtime dependencies/external requests partially unavailable or blocked in this fixture; this is not full deployed site or Lighthouse evidence. Site Safety now explicitly runs the focused regression. Public code cache v351→v352; recheck against fresh main before release.
- No production writes or paid services. Require fresh exact-head CI including performance/cache/site safety, independent review, current-main reconciliation and authorised guarded merge; verify actual production desktop/mobile and Lighthouse after deployment. No change to other ongoing workstreams or original photo binaries.

## 21 December 2026 — owner-authorised release continuation

- Previous exact head `885328b1692a18abfab1b7d45ad0d8e83977ae45` independent Codex review completed clean. Hosted Social Metadata Validation caught the page title differing from the old Open Graph title; no gate bypassed. Aligned both Open Graph and Twitter title with the page title, added a focused regression; 4/4 native Node checks and exact repository social validator on isolated About HTML passed (0 unexpected issues). The user explicitly authorised guarded merge only after all checks pass.
- Reconciled fresh main `7dc6841d46655533ff7d66ffb38f61e08dbd1dce` by preserving its three unrelated Aztec qualification paths byte-for-byte, with both prior head and fresh main as parents. Main public-code cache remains v351 and candidate remains v352. Full fresh exact-head hosted qualification and independent review still required; not live.

## 31 December 2026 · Close and Back for expanded photographs

Branch fix/about-photo-close-back-20261231 from bb35a11f72. In isolated touch Chromium, the first photo previously opened a new tab with one history entry and zero buttons. All 26 photo and archive links now fall back to same-tab navigation. A native modal on enhanced browsers keeps the original source, provides a 48px Close control and dismisses via Back, Escape or background. Restore scroll and focus after fragment navigation. Preserve modified clicks, all originals, lazy delivery and CTA audio.

Local checks on the candidate

- node --check js/about.js and node --check service-worker.js passed.
- node --test tests/about-page-profile.test.mjs passed 7/7. node --test tests/high-score-arena-owner-d64-boot.test.mjs passed 11/11 with the provisional v384 cache pin.
- Isolated Playwright Chromium 143, local page, repository CSS, selected scripts and original photos. All 26 links at 390×844, four representative links each at 844×390, 320×568 and desktop 1440×900. Passed image decode, button visibility, dismissal, focus, scroll, single tab, Forward and subsequent section navigation. External resources and account services excluded. Physical handset, hosted CI, independent reviews, deployment and production checks including Lighthouse remain separate.

Owner authorised the PR, both reviews and protected release once cleared at £0. Preserve Master Control release order. Allocate a fresh worker version and matching test on actual main if a preceding release consumes v384. Recheck CI and both reviews on the final commit, then verify production and the installed site.
