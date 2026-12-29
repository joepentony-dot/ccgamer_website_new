## 29 December 2026 — #3422 after R513 and Uridium

Joe approved a guarded release at £0. All five non-cache base files still match the R512 originals. The Uridium candidate 894e283937 and the older Ko-fi candidate both use public-code-v376. Preserve Uridium's files and allocate v377 to both the service worker and its matching assertion here. The four homepage, contract and test blobs from 7bf465476a remain unchanged. Verify against the actual merged tree, refresh independent reviews and run required checks on the new head. After release verify both Buy Joe a Beer links, support artwork, separate links, served cache and deployment.

## 29 December 2026 — #3422 reconciliation after R512

Actual main `697a0eb23211c7805b8c4cafee3914a0a959e0b8` (#3500) passed all five push workflows, including Dungeon Full Qualification `52583044257`, Pages `52583044157` and production smoke `52583044193`. #3412 is merged. All five non-cache baseline blobs on main match the original #3422 merge base exactly. Preserve the four functional homepage/guard/browser/test candidate blobs; allocate v376 from main v375 and update the paired existing Arena import-chain assertion together, retaining all main runtime content. Prior #3422 qualification had an Arena failure; fresh exact-head hosted tests and independent review remain required. No change to scoring, member access, other payment links or layout. No live claim before protected merge and actual desktop/mobile link acceptance. £0.

## 20 December 2026 — owner-requested homepage Ko-fi destination (candidate only)

Change the existing desktop artwork hotspot and mobile Buy Joe a Beer links from PayPal to `https://ko-fi.com/cheekycommodoregamer`. Keep the existing hotspot positioning class, artwork, separate Patreon/YouTube/More links and other site PayPal links unchanged; update CTA revenue tracking and desktop accessible donation label. Strict comparison normalizes only the exact approved pair of anchors; native Site Safety now expects Ko-fi on both layouts. Local `node --check`, Python syntax, Phase 4D search/home comparison, exact destination/source checks and eight negative mutations passed. Public code cache v344→v345, subject to reconciliation against fresh main and the existing production merge hold. Exact-head CI, independent review, guarded merge and live acceptance remain outstanding. £0 additional expenditure.

## 18 December 2026 — live homepage support and CCG Games Home follow-up (candidate only)

Owner screenshots show the mobile CCG Games hub lacks a direct top Home button, and the original homepage support artwork has disappeared. Fresh main `8455a8bf0779b2886ea9818bfd04022cce4bbd7b` (#3361) has all 13 observed push workflow families successful, including Pages. The existing mobile-launchpad stylesheet deliberately hid the support canvas at <=520px; the original 2172x724 local WebP remains intact and was decoded/visually inspected. Restore its central C64/pint/joystick artwork as a reserved mobile crop, with accessible visible four-link card, identical approved URLs/tracking, C64/Amiga styling and desktop original/hotspots unchanged. Add a normal-flow 44px page-local Home anchor immediately before CCG Games hero, retaining canonical header/drawer. No catalogue, intro, Arena, Dungeon or backend changes.

First candidate `fd8564b900acf6cdd9b39fe1cf951bdf7ef88477` passed all 16 local existing homepage/merch/render-blocking source tests and independent review, but native Game Page Release Safeguards rejected the changed Home copy prefix at `sitewide-cls-repair.test.mjs:175`. The precise reversible support heading/prefix normalization is added to the existing strict `home-cls-contract.js`; three new actual mutation checks reject unapproved heading, injected executable and changed support link. Local direct before/after comparison and all three mutation probes pass. New exact-head CI/review and rendered visual checks remain mandatory; no merge or live claim.

Branch `fix/home-support-games-return-20261218` from the verified main. Public code cache advances v324→v325; reconcile other pending cache-owning PRs before release, never overwrite a newer namespace. Local Python test syntax checked; local Chromium binary missing (launcher exists, executable absent), so no local rendered result claimed. Existing Site Safety gains actual source HTML/CSS/artwork browser test at 320/390/430/600/1440 in both modes, four exact links, tap/focus/geometry and real Home click, blocking scripts/external services; captures retained. Require exact-head CI, independent review, fresh-main alignment and guarded merge/deployed review. No paid expenditure.

# CCG Fourthwall merchandising — 15 October 2026

## Owner request
Expose the established GBP Fourthwall store at https://cheeky-commodore-gamer-shop.fourthwall.com/en-gbp on the CCG website, then arrange YouTube Shopping linked-store visibility without risking the site's Omega design, indexability or speed.

## Scope and owner
Single draft PR #2787, branch `feat/fourthwall-merch-20261015`, from main. The intended net patch adds a responsive, lightweight homepage merch panel after the community section and before the unchanged support artwork; its button opens the original Fourthwall store in a separate tab. Checkout, product inventory, payments, printing, delivery and order queries stay with Fourthwall; no embedded cart, live product feed, vendor JavaScript or product imagery on the homepage.

The permanent shared navigation was explicitly left unchanged after the original attempt failed canonical-header normalization. Adding Merch to the sitewide menu in future requires a separate complete, generator-owned, guarded change; do not revive ad hoc header edits.

## Contract corrections
- `scripts/validate-search-home-contract.js` permits only the byte-equivalent approved merch panel and exact deferred stylesheet pair before the existing strict baseline comparison; all index/follow and other home content checks remain in force.
- `service-worker.js` bumps the public-code namespace for the new CSS, using the then-current main cache version +1; recheck main before merge.
- `tests/fourthwall-merch-integration.test.mjs` is executed in the existing CCG Site Safety workflow. Home-only CSS preserves desktop/mobile layout without fixed overlays or extra network work.

## Release protocol
Do not merge on the strength of previous-head checks. Require exact current-branch CI including Phase 4D home baseline, public code cache, Lighthouse, Site Safety, native mouse wheel, and navigation/SEO checks; check branch freshness and code-review notes. The user expressly authorised implementation and guarded merge on 15 October 2026. Compare live deployed `/home.html` and the actual Fourthwall link after deployment before claiming production publication.

## YouTube follow-up
Native YouTube Shopping linkage requires an eligible channel and account-side authorization in Fourthwall/YouTube Studio. This repository alone cannot authorize that connection; do not claim it is linked until verified in the owner's account. Keep direct description/channel merch links as an immediate fallback.

## 15 October 2026 — reported inactive merch-panel links, focused follow-up
- Site owner reports homepage merchandise hyperlink access not working. Source audit found the previous homepage panel's title, brand and description were non-clickable; only the small EXPLORE MERCH control was an anchor. Existing revenue-click analytics observes but does not prevent default navigation. The direct store URL was supplied by owner; the external Fourthwall storefront could not be reliably fetched from inspection tools, so checkout/product-link functionality there is NOT independently confirmed.
- Narrow fix branch `fix/fourthwall-clickable-home-panel-20261015` from refreshed main: retain semantic section, wrap the entire visual panel content in one accessible external anchor with keyboard focus and hover treatment; no nested anchors, scripts, extra shopping embeds, logo changes or global navigation changes. Keep destination `https://cheeky-commodore-gamer-shop.fourthwall.com/en-gbp` unchanged.
- Maintain the strict homepage search/SEO guard by matching **both** prior baseline panel and new current panel byte-equivalently, disallowing arbitrary content. Add full-card anchor/focus regression to existing Site Safety test and increment public code cache v146 → v147 (recheck current main before merge).
- The change remains unmerged until exact-head CI and guarded latest-main comparison; normal GitHub Pages post-merge deployment and live end-to-end destination confirmation must follow. YouTube Shopping remains postponed per owner instruction.


## Mobile navigation discoverability — 15 October 2026
- Owner could not see the merch link on mobile. Root cause: the previous PRs put the shop only in a homepage feature **below** featured content; the canonical mobile navigation drawer did not include merchandise at all.
- Single-scope repair `fix/fourthwall-mobile-drawer-link-20261015`: append one Fourthwall `Merch Shop` link at the start of the existing **Menu → Explore more** drawer section in `js/ccg-global.js`. It has standard anchor behaviour, opens the existing GBP shop in a new tab, and is rebuilt idempotently with each drawer rendering. Style only this drawer link in `resources/css/ccg-nav.css` with a 44px tap target and visible focus. No changes to canonical public header, first-paint nav lists, homepage hero or intro.
- Extend the existing Fourthwall integration regression test already run by Site Safety, and advance the public-code cache namespace v147 → v148 (reconfirm current main before merge).
- User-facing expectation: on mobile, tap **Menu**, then **Merch Shop** is the **first option** in **Explore more**. Existing full-card homepage link remains as secondary discovery.
- Guarded merge requires exact-head CI with site safety, navigation, PWA, cache and Lighthouse and latest-main freshness; website publishing/real mobile menu click verification follows. YouTube Shopping remains deferred.
