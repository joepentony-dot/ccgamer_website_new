# Colditz Exploration Edition — isolated development pilot

## 20 December 2026
Owner explicitly requested a separate CCG Games PR, automatic all-items cheat, normal safeguards and zero expenditure. Branch `feature/colditz-exploration-pilot-20261220` based on verified main `92e029189299ad72faecab858d79e5ad33d8d766`. Existing PR inventory inspected: no competing Colditz work; Dungeon #3401, Arena, overlays #3338, admin #3407 and performance/SEO remain independent.

### Implementation
- Candidate route `/games/ccg-games/colditz-exploration/` is unlinked, noindex, nofollow and explicitly **not playable on CCG yet**. No public hub, catalogue, service worker, account, backend, deployment, protected shared files or other PR changes. No unauthorised claim of private access protection; this is a source-only draft, not a deployed preview.
- Dedicated, local-only folder preparation/verification: exact SHA-256 and sizes for the 48 original v1.3 archive entries needed for the package, ignoring documentation and unrelated files. A clean extraction is required. The original EXE is patched in memory using the exact same validated byte edits as the owner's separate fixed Windows EXE. The final digest is independently pinned; archive includes that fixed EXE (not original EXE) and existing game data supplied by the user. The game, engine, artwork, music and binary data are not recreated or committed.
- ZIP generated in memory by a bounded, allowlist-based STORE writer. No file uploads, API, payments, analytics, localStorage or external script/iframe; CSP disables network connections. Optional explicitly clicked external ExeBrowser compatibility-test link only; third-party privacy claim not independently verified. The runtime is not yet embedded and does not start automatically.
- Upstream engine: https://github.com/aperture-software/colditz-escape/tree/v1.3 (GPLv3); original game assets require separate redistribution clearance. Runtime candidate: https://www.boxedwine.org/ and https://exebrowser.com/load-exe/; check respect of licences and performance before vendoring or loading anything on CCG. No game files or EXEs are added to the public repository.

### Evidence
- `node --test tests/colditz-exploration.test.mjs`: three standalone tests plus actual local integration when COLDITZ_ORIGINAL_FOLDER is set. Local test used the owner's clean extracted Windows build, all four test groups passed. Negative controls rejected modified, incomplete, duplicate and wrong-folder inputs; unrelated files were not read.
- Python ZIP verification confirmed 48 exact expected entries, no CRC errors, and executable bytes exactly equal to the previously supplied FIXED build (SHA-256 `79daf9e6ac587615ea4f3d073877cfb53e5af2363cb7c0295723f890e023a29a`).
- Syntax checks passed. Local Playwright could not launch because the Chromium executable was absent behind the installed launcher. No rendered browser or emulator gameplay claim.
- No hosted service paid for or deployment made. No production cache version change in this first sandbox-only draft; before a PR becomes release eligible, reconcile current main, run standard cache validator and if required advance via the exclusive cache owner, not a parallel stale bump.

### Release gates
1. Keep draft unmerged. Verify local folder picker, package download and zero external requests at desktop/mobile widths in real Chromium.
2. Qualify a browser emulator runtime against the exact fixed EXE with owner-supplied assets, startup/audio/OpenGL, four prisoners and item quantities, no rapid inventory cycling, keyboard, fullscreen, save export/import and performance. External handoff is not browser integration or an acceptance pass.
3. Audit licence/redistribution and runtime supply chain. If clearance for original game data is absent, keep only explicit local user-supplied file handling; no bundled game assets. Prefer a same-origin independently reviewed runtime with no eager third-party payload or file transmission.
4. Only after compatibility and rights gates: integrate the CCG Games card under third-party games (not CCG Originals), normal performance/cache contract, navigation/SEO/CI, exact-head independent review, owner approval and protected expected-head merge. Verify live deployment separately. No High Score Arena ranking for the cheat mode.
