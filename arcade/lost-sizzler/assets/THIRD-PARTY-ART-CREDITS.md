# C64 Dungeon Carnage — Third-party artwork credits

The artwork listed below is used in the current R118 build of **C64 Dungeon Carnage**. Thanks to the artists who made these resources available for independent games.

| Creator | Artwork included | Source | Permission |
| --- | --- | --- | --- |
| **0x72 (Robert Norenberg)** | Four animated wall-torch frames; stone crate and column props | [16×16 Dungeon Tileset](https://0x72.itch.io/16x16-dungeon-tileset) and [DungeonTileset II](https://0x72.itch.io/dungeontileset-ii) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Niji** | Gold key sprite | [Dungeon Tileset II Extended](https://nijikokun.itch.io/dungeontileset-ii-extended) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Kenney** | Barrel sprite from Tiny Dungeon | [Tiny Dungeon](https://kenney.nl/assets/tiny-dungeon) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Pixel_Poem** | Animated gold-score coins, four animation phases | [2D Pixel Dungeon Asset Pack](https://pixel-poem.itch.io/dungeon-assetpuck) | Creator permits use and modification in commercial games; **not CC0**. The standalone asset pack may not be resold/redistributed. |

**Original game art:** Other artwork remains part of the game's existing author-designed and previously accepted visual presentation, including the bookcase graphic.

## What is deliberately not included

The itch.io package excludes ten additional sprite candidates kept in the source repository for future development. It also excludes artwork from unidentified-rights source archives, the noncommercial-only Minifantasy free version, and paid-only expansions. These assets are **not part of the distributed R118 playable build**.

## Developer verification

This credits page is descriptive, not a grant of new rights. Exact source URLs, archive hashes, atlas positions, original file hashes, commercial-permission evidence and release inclusion/exclusion rules are recorded in:

- `assets/asset-manifest.json`
- `assets/pixel/user-r118/PROVENANCE.md`
- `docs/ai-work/dungeon-carnage-r118-assets.md` (source repository)

All third-party names remain the property of their respective owners. The artists do not endorse or sponsor C64 Dungeon Carnage.

## R134 supplemental artwork (released in R134)

| Creator | Artwork included | Source | Permission |
| --- | --- | --- | --- |
| **Stealthix** | A 32×32 retracted/safe frame and three extended/active frame slots from the supplied 14-frame sheet; damaging spikes always look raised | [Animated Traps](https://stealthix.itch.io/animated-traps) | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) |
| **Indie_Vova (Vladimir Ivanov)** | One 32×32 blue mana potion PNG drawn from the free *Dungeons & Pixels* demo, recompressed losslessly for the existing mana item slot | [Dungeons & Pixels Free Demo](https://indie-vova.itch.io/dungeons-and-pixels-starter-pack) | Creator's free-demo licence expressly allows commercial games and modification; **not CC0**, and does not allow standalone asset-pack redistribution. |

The updated sprite files have exact SHA-256/source-frame provenance in `assets/pixel/user-r134/PROVENANCE.md`. This is a candidate PR; the adjusted frame selection requires fresh exact-head Chromium/CI and owner live visual acceptance.


## R135 supplemental artwork (included in R135 candidate)

| Creator | Artwork included | Source | Licence |
| --- | --- | --- | --- |
| **Will Tice** | Original 32×32 dark-outline `chest_large` frames `frame0000`, `frame0003`, `frame0007` from the free Super Pixel Objects Sample; unchanged PNG bytes, three renderer slots | [Super Pixel Objects Sample](https://untiedgames.itch.io/super-pixel-objects-sample) | Free commercial game use with creator credit; **not CC0**, and no standalone asset-pack redistribution. |

R135 includes only the original no-cost free commercial-use sample with the required creator attribution. Original 0x72 and V10.34 assets remain available as fallback. Exact-frame original-source fingerprint details: `assets/pixel/user-r135/PROVENANCE.md`.


## R237 nature animation

Pixel-boy / Sparklin Labs — original Superpowers Ninja Adventure flower, plant, flag and three waterfall animations. CC0; [publisher repository](https://github.com/sparklinlabs/superpowers-asset-packs). Source frames are losslessly assembled into a local PNG atlas. See `assets/pixel/visual-overhaul/pixel-boy/PROVENANCE.md`.

## R245 sanctuary fish and red carpet
DawnLike v1.81 by DragonDePlatino, DawnBringer (palette); individual named tiles extracted by tommyettinger. CC BY 4.0: https://creativecommons.org/licenses/by/4.0/ . Original pack: https://opengameart.org/content/dawnlike-16x16-universal-rogue-like-tileset-v10 ; extracted tiles: https://github.com/tommyettinger/DawnLikeAtlas . Two original frames each for catfish, red snapper and fighting fish; renderer supplies direction and swimming movement. R284 included the fish atlas; R285 adds nine original red carpet tiles packed unchanged into a transparent local atlas. The existing provenance-r245.json records both sets. Runtime room-aware selection and scaling are adaptations.

## R247 sanctuary tree
“Pixel Art Tree 48x48px” by overcrafted, published 3 May 2017. https://opengameart.org/content/pixel-art-tree-48x48px — OGA-BY 3.0 https://opengameart.org/content/oga-by-30 . Original PNG recovered from https://github.com/sharya2/valleyday-game/blob/main/assets/texture/tree.png ; 561 bytes, git blob 1c62ea5a061f4784462ec5f4f7d47f385c4881ba. Source pixels unchanged. Runtime scaling, anchored wind shear and shadow are adaptations; no claim of artist-authored animation frames.

## R262 sanctuary water
DawnLike v1.81 by DragonDePlatino, DawnBringer (palette), tommyettinger (extraction). CC BY 4.0: https://creativecommons.org/licenses/by/4.0/ . Source https://github.com/tommyettinger/DawnLikeAtlas at b5898187c2253d9213e4ae02d7228e81cdace302 . Deep and shallow water textures and two pebble tiles packed unchanged into one atlas; rendered ripples and bank clipping are adaptations. See provenance-r262.json.

## R246 stone and masonry artwork

Eight original DawnLike v1.81 tiles by DragonDePlatino (art) and DawnBringer (palette), named/extracted by tommyettinger: https://opengameart.org/content/dawnlike-16x16-universal-rogue-like-tileset-v181 ; CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Individual originals: https://github.com/tommyettinger/DawnLikeAtlas/tree/master/renamed . Source pixel values unchanged; packed into a local two-row atlas. Runtime scaling, material selection and existing floor colour tinting are adaptations. Exact filenames and hashes in provenance-r246.json.

## R248 animated hazard artwork

DawnLike by DragonDePlatino (art), DawnBringer (palette), tommyettinger (individual named tile extraction), under CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Source: https://github.com/tommyettinger/DawnLikeAtlas/tree/master/renamed . Four original flame frames and one crossbow bolt packed unchanged into a local 80x16 atlas; timing, clipping and rendering are adaptations. Exact source files and hashes in provenance-r248.json. Existing blade artwork uses reduced-motion-aware rotation; no new blade sprite is claimed.

## R242 rolling stone

Pixel-boy / Sparklin Labs, Superpowers Ninja Adventure, CC0: https://github.com/sparklinlabs/superpowers-asset-packs/blob/master/LICENSE.txt . Original sheet: https://github.com/sparklinlabs/superpowers-asset-packs/blob/master/ninja-adventure/background-elements/tileset.png . Exact 29x27 stone crop; rotation, shadow and dust are renderer adaptations. See pixel-boy/PROVENANCE.md.

## R269 decorative fixtures

DragonDePlatino (DawnLike), DawnBringer (palette), tommyettinger (extraction). CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Original named tiles from https://github.com/tommyettinger/DawnLikeAtlas at b5898187c2253d9213e4ae02d7228e81cdace302 . Five web tiles, two ornate candle frames and a brass lantern packed unchanged. Scaling, glow and placement are runtime adaptations; see provenance-r269.json.

## R241 stone monuments
Pixel-boy / Sparklin Labs, two original CC0 Ninja Adventure temple monument sprites; see pixel-boy/PROVENANCE.md. Rendered overhang adapted to room visibility and space.

## R236 empty chest frames
0x72, DungeonTileset II v1.7, CC0: https://0x72.itch.io/dungeontileset-ii . Three unchanged 16x16 original empty chest frames; provenance in 0x72/PROVENANCE.md.

## R286 destructible ceramics and barrel wreckage
DawnLike by DragonDePlatino, DawnBringer (palette), tommyettinger (named tile extraction), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Six original 16x16 sprites from https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302/renamed ; unchanged PNG files in dawnlike/scenery-r286, see provenance.json. Position, scaling and broken-state presentation are runtime adaptations.

## R286 hazard mechanism artwork
DawnLike by DragonDePlatino, DawnBringer (palette), tommyettinger (named tile extraction), CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ . Original crossbow, spikes and bear trap PNGs from pinned DawnLikeAtlas b5898187c2253d9213e4ae02d7228e81cdace302. Opposing crossbow fixtures are composed by the renderer; static spikes provide an active-only visual fallback for existing animated spike traps. Bear trap remains reserved artwork, not an enabled trap. See dawnlike/hardware-r286/provenance.json.

## R286 original animated merchant and Scout sheet

0x72, DungeonTileset II v1.7, CC0 1.0 Universal (https://creativecommons.org/publicdomain/zero/1.0/); official creator page https://0x72.itch.io/dungeontileset-ii . Original unmodified 512x512 PNG from pinned mirror https://github.com/marceloferreira357/bun-crawler-client/blob/2a00fd56341cb2278bc66350d5f71f4abfadef32/public/sprites/0x72_DungeonTilesetII_v1.7/0x72_DungeonTilesetII_v1.7.png ; Git blob `54201200af9d1ce3be3208e2a9aeadc908cc7594`. Source rectangles from the accompanying tile_list_v1.7: knight_f (Bex), dwarf_m (Nix), wizzard_m (Orin), wizzard_f (Alchemist), dwarf_f (generic merchant), elf_m (Scout). Frame selection, direction, scaling and shadow are renderer adaptations; existing procedural fallback retained.

## R286 dedicated ember-bed artwork

DawnLike by DragonDePlatino and DawnBringer (CC BY 4.0, https://creativecommons.org/licenses/by/4.0/), atlas extraction by tommyettinger. Original unmodified lava spatter frames from https://opengameart.org/content/dawnlike-16x16-universal-rogue-like-tileset-v181 ; pinned atlas source https://github.com/tommyettinger/DawnLikeAtlas/tree/b5898187c2253d9213e4ae02d7228e81cdace302/renamed . `ember-bed-0.png` ← lava spatter_0.png (Git blob 22c962fca82053c01894c77d94c515077c75a56a); `ember-bed-1.png` ← lava spatter_1.png (Git blob f8f48eb9af0e2255f8bf59c5e9dd467797b2515f). Renderer scales and fades these source images; no gameplay changes.
