# R490 locked threshold pickup qualification — 21 December 2026

Development-only successor checkpoint, not a production patch. Source base R489 PR #3431 exact head f9b0d926d2e2dde79e8fc1f9f89c55afc9993149. Preserve current release hold until R489 is safely merged and verified live; then rebase and transfer sprite and safety work into one focused successor. This work composes with the existing shared safe emergency gallery patch at 622a9a81d6da12d09327acf940b5e8e3379c8e84, not the older standalone emergency fallback prototype.

The old actual R425 block leaves locked roomless doorway pickups untouched. New r490RepairDoorwayPickups uses proven start reachability through a copied door view that treats only ordinary unlocked doors as open. It excludes occupied/forbidden cells, protects optional/Sigil rooms, preserves explicit gated reward ownership (including jackpot items), never mutates lock state or dungeon topology, and records an unresolved diagnostic rather than guessing a side when access is impossible/ambiguous. Normal mandatory keys and bronze keys move to the accessible side. The legacy loop cannot retry an unresolved doorway through a progression gate. Also runs at final generated world boundary after furniture and sanctuary placement, before authored training/pending-save loot restoration. No score, inventory, identity, or balance changes.

Reproduction: obtain 13 actual exact-head JS inputs listed below in FLAT_INPUT, copy systems.js, game-core.js and Stage6 file to TREE_INPUT/arcade/lost-sizzler/js/, then use the existing checkpoint's prepare-safe-emergency-gallery.mjs with TREE_INPUT and STAGED. Import patchLockedThresholdPickups and patchFinalWorldDoorwayRepair from prepare-locked-threshold-pickups.mjs and apply to STAGED/arcade/lost-sizzler/js/systems.js and game-core.js respectively. These guards reject changed R425 or final placement anchors. Do not blindly apply to changed source. Run node --check on all three staged JS files, then:
node qualify-locked-threshold-pickups.mjs FLAT_INPUT STAGED/arcade/lost-sizzler/js

Native Node 24.24.0, actual CCGWorld and CCGSystems, original bug red, 28 targeted cases green (including inaccessible/ambiguous and gated reward tests), actual composed directors Stage6/R15/Stage7/R115/R94, 30 composed generated floors, 80 galleries, 1241 doorways, 18 naturally repaired threshold pickups, 292 injected locked-door key/bronze-key placements corrected, zero unresolved in census, no pickup overlap or lock changes, count/type diversity and actual door clearance verified. Synthetic impossible cases deliberately fail closed and retain the item rather than remove or move through a lock. No claim to have resolved all pathological worlds, browser/campaign acceptance, or live deployment. Full original qualification and independent exact-head review required.

Staged combined source Git blob SHAs:
- systems.js: 8e22efa58cb6640c0b56742ef8374d315be300a9
- game-core.js: 760b94a3b20e6084c521f5ed9450765e5478b7f9
- v10-42-stage6-zone-gameplay.js: 89043f54bb17da4511973f7a2158bbaed84d7ca8

Input hashes:
a7320d81817b56468aa970cf48025bcc1d7d9a0b config.js
e642c31ac7099c8316ea0c465d9d6d24bb26c88e progression.js
6f30da7d2118b615db04e3fabad8872bdf79dc1a world.js
abcf0299d3c1027288638ce265298dc72861ea5f v10-42-r7-room-objective-director.js
6ae9990dc7c060ce3abfb7f1fab74d65bde2a1e8 v10-42-r8-breakable-interaction-director.js
701bf00bf8400a8343166eaf9cebdc036052578b v10-42-r10-breakable-objective-runtime.js
c92715fc220d9602760813b08a349cfc1cd43b81 systems.js
6c3e2b04e86d7841e132b3a3c4a3c3defb965aa1 game-core.js
e4033356a8fb398c3608315468cd036d107143fe v10-42-stage6-zone-gameplay.js
ac4a3e131ea837f2a5a803cc6b5bab5fb6564e8a v10-42-r15-npc-expansion.js
3cef46fad20f8f8fc6c0541b6b10d0ce43f4c5ea v10-42-stage7-npc-merchant.js
6510318e6680a4b671dd171f03db1f61fbbee685 v10-42-r115-floor-trials.js
39351dbabd6c4224cc4575961aad6dfcdf921cff v10-42-r94-enemy-identity.js

No public activation, incurred expense, or merge of checkpoint.
