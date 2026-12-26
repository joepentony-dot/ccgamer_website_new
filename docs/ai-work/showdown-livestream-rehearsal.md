# CCG Showdown — local OBS and Streamer.bot rehearsal
26 December 2026. Private synthetic bracket and presentation only; no actual live tournament data, YouTube votes, awards or public access.

## Single existing relay
From the repository on the streaming computer, run:
`node scripts/showdown/broadcast-server.mjs`

The relay prints its loopback URL, browser-source URL, operator token and a separate restricted action token. Use only a trusted local computer; do not display the console or tokens on stream. Tokens expire on relay restart. No firewall exposure, external proxy or schedule is required.

- Open the operator URL in a local browser; enter the **operator** token in the relay field and connect.
- In OBS add a Browser Source using the printed `/overlay` URL; 1920×1080 is the starting landscape canvas. Its background is transparent and it hides on blank or disconnection. No native OBS test has been performed.
- Simulate a match to its settled result in the existing admin rehearsal. Select the match, then use **Stage selected match / hold result**. The relay now holds an exact result internally, sends a redacted pending scene to OBS, and displays the current revision. The operation does not settle or change any match in the tournament engine.
- Reveal using the operator **Reveal on broadcast** button or a restricted Streamer.bot process action, not both on the same revision. A tie displays the rematch instruction, not a winner.

## Restricted Streamer.bot command
Configure a local process action to run Node with the existing script and arguments (adapt paths and port to the streaming PC):
`node scripts/showdown/broadcast-action.mjs http://127.0.0.1:8766 reveal 3`

The port and revision here are examples, **not fixed values**. Read the staged revision from the admin status or local read-only `GET /snapshot`. Supply the printed restricted token to the process through local environment variable `CCG_SHOWDOWN_ACTION_TOKEN`; do not put it in command arguments, public files or screenshots. No token is printed by the command. The only allowed actions are `hold`, `reveal` and `clear`; those require the exact current revision and an operator-staged result. They cannot supply vote counts, replace a winner, stage matches, or alter the bracket. A stale, cleared or replaced cue fails closed and requires review, not automatic retry. The operator must explicitly stage again after a rematch or new tournament. Reconnect the admin after a Streamer.bot action to refresh its revision. Clear the scene when resetting or ending a rehearsal.

The existing authenticated local operator can still send exercise-only non-result scenes using `/cue`; this invalidates the staged-result automation. No raw result is available via the read-only snapshot before explicit reveal. The relay is loopback-only, ephemeral, in-memory and synthetic, **not** production authentication, durable settlement, streamer machine configuration or proof of actual OBS/Streamer.bot acceptance.

Acceptance: actual local HTTP and child-process adapter tests, including restricted scope, hidden results, exact revision, concurrent reveal conflict, clear and tie/rematch. Native browser/OBS/Streamer.bot physical acceptance remains separate.
