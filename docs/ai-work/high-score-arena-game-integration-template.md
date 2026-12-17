# CCG High Score Arena game integration — current community Top Five

The active website uses the existing Supabase member session and shared Arena transport, not the historical HelioHost manual moderation pilot. Valid submissions settle automatically; no owner approval queue. Community scores are not independently verified against server replay.

| Game | Registry key | Current deployment state (16 Dec 2026) |
| --- | --- | --- |
| Crossfire Sierra CRT | c64-crossfire-sierra-online | Read/intake enabled; genuine new hosted acceptance outstanding |
| Dropzone CRT | c64-dropzone | Registered, disabled; native host qualified |
| Paradroid CRT | c64-paradroid | Registered, disabled; native host qualified |
| Aztec Challenge CRT | c64-aztec-challenge (proposed; verify registry profile before admission) | Not registered; later stage qualification outstanding |

Use the exact shared source profile and loaded media hash, not a title-only match. Retain original media, game-specific observers and the four-to-three gameplay geometry. Preserve the existing member identity, one-time per-account participation consent, native start boundary, one-use receipt, authenticated finish, game-specific score limits and 25 stable terminal frames. Valid scores update the private personal best even off the public Top Five; invalid attempts reject automatically. No manually fabricated score or owner moderation requirement.

## Controlled hosted acceptance

1. Verify exact current main and Pages release; confirm the intended game is enabled for the authorized pilot. Never force flags or bypass the admission gate merely to run a test.
2. Use an existing eligible test account through the ordinary site sign-in. No credentials or storage-state exports in GitHub, chat or artifacts.
3. On a trusted workstation/Work browser, observe a real native start and game over through the original CRT. Use normal keyboard/joystick inputs only. Do not call scoring RPCs directly or inject RAM, scores, or receipts.
4. Optional local evidence collector, using the existing Playwright installation: `node scripts/high-score-arena/observe-hosted-acceptance.mjs crossfire NEW_REPORT.json`. It opens an isolated headed browser for normal sign-in and play, reads only the matching Arena RPC responses, and records a redacted summary. It does not authenticate for the operator, modify requests, or certify native input by itself. Do not attach to somebody else's session. Exit after accepted receipt and refresh; it fails closed if these are not observed. For recovery after a lost response or consecutive attempts use additional genuine controlled acceptance; this collector intentionally requires a directly observed accepted finish.
5. Confirm accepted receipt, private best and public board outcome, then reload and verify persistent best. Exercise a lower valid score and a second attempt. Check desktop/mobile input and logout without manually entering scores. Confirm no duplicates or cross-account disclosure. Keep evidence aggregate and private.
6. Keep Dropzone and Paradroid default-off until their authorized controlled hosted acceptance and coordinated flag/rollback plan are satisfied. Aztec requires single-player first five-life failure across stages; do not activate on level-two-only evidence.

Zero paid expenditure. Independent exact-head review, applicable CI, fresh-main guarded merge and actual production deployment verification remain mandatory.

[Current Arena checkpoint](high-score-arena-crossfire.md)
