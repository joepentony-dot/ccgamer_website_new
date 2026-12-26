# CCG Showdown — recovered footage preparation
26 December 2026. Owner confirmed original gameplay masters are not saved locally. The existing CCG review IDs in [pilot asset review](showdown-pilot-media-review.md) are references only.

## Recovery (owner action, no automated retrieval)
- Use the official [YouTube Studio creator export](https://support.google.com/youtube/answer/56100?hl=en-GB) or Google Takeout for **your own eligible uploads**. Supply the recovered files through an authorised local or connected file library. No third-party video downloader or API transport is provided. Existing uploads do not by themselves establish reuse permissions; verify the underlying game visuals and capture/edit rights, intended scope and rights horizon.
- Use separate owner-only local directories for source masters and prepared clips, outside the website repository and its deployment storage. Never commit the source or prepared MP4s. Do not download protected music; the editor outputs no original audio.
- For each eligible source, the rights reviewer must record the actual source SHA-256, relative path (e.g. `media/export.mp4`), canonical game key, verified scopes, duration and selected start, and opaque evidence/holder/reviewer references in the existing rights ledger. No fabricated approval. The preparation command refuses absent, revoked, stale, ambiguous or mismatched grants. Approved duration must be a whole number of seconds, 16–120 seconds, inside the source duration. Source master cap 512 MiB, prepared clip cap 64 MiB. These are local safety limits, not upload limits.
- From the existing repository, run the private CLI with the reviewed entry and real review horizon, for example:

  `node scripts/showdown/prepare-footage-local.mjs games/games.json C64:1942 /absolute/private/source /absolute/private/clips 2027-01-20T00:00:00.000Z`

  The date is an example only; use an independently verified actual horizon. Both directories must already exist, be separate and owner-only.

## Result and reuse
The shared helper uses the existing digest-bound scoped byte preflight, one verified local source clip range, H.264 30fps MP4 with original audio/chapters/metadata stripped, and FFprobe exact-duration and zero-audio checks. The local cache is keyed by project, game, source digest, approved clip range and normalization version. Identical requests verify the cached bytes and replay the receipt; source/rights changes block editing. Preserve original exports, and contain all media outside the website. No automatic production upload, new schedule, rights grant or publication occurs.

The prepared clip and digest manifest are a **candidate derivative, not permission**. A qualified reviewer must validate actual edit/use rights, exact derived bytes, visual suitability (gameplay rather than narration screens), and replace/update the existing footage grant only through the controlled rights workflow. For the derived local clip, a new exact approved range starts at zero and binds its own digest. Reuse that authorised single clip across tournament rounds via the existing planner; remove or revoke stale source/derivative grant as appropriate so ambiguous active grants cannot enter rendering. Never copy the private cache into deployment storage.

Current pilot: no recovered files supplied, no true media grants, no active voting or publication. This workflow is qualified with synthetic local video only.
