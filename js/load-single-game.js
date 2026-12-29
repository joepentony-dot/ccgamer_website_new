// Canonical /games/<slug>/ pages are generated with their primary content already present.
function isPreloadedSingleGame() {
    return hasPrefilledSingleGameContent();
}

/* ============================================================
   CCG LOAD SINGLE GAME — OMEGA STABLE + SG-E4.2
   ------------------------------------------------------------
   • Correct games.json path (LOCKED)
   • URL-safe ID decoding
   • FULL renderGame restored
   • Related-games smart fallback
   • SG-E2: Downloads panel
   • SG-E3: Modal viewer
   • SG-E4.1: Screenshot modal navigation (NEXT / PREV)
   • SG-E4.2: On-screen modal arrows
   • SG-E5: Related Games carousel behaviour
============================================================ */

let CCG_SINGLE_ALL_GAMES = [];
let CCG_SCREENSHOTS = [];
let CCG_SCREENSHOT_INDEX = 0;
let CCG_GAME_RESOLVED = false;
let CCG_SINGLE_RENDERED = false;
let resolved = false;
let CCG_MODAL_KEY_HANDLER = null;
let CCG_MODAL_TOUCH_START = null;
let CCG_SCROLL_PROGRESS_READY = false;
let CCG_BACK_TO_TOP_READY = false;
let CCG_GAME_BACK_READY = false;
let CCG_QUICK_ACTIONS_READY = false;
let CCG_RELATED_OBSERVER = null;
let CCG_FAVOURITES_INIT = false;
let CCG_FAVOURITES_LOADING = false;
const CCG_BOX3D_PATH_CACHE = new Map();
const CCG_BOX3D_SLUG_CACHE = new Map();
const CCG_GAME_MUSIC_PATH_CACHE = new Map();
const CCG_RENDER_GATE = {
    container: null,
    locked: false,
};
const CCG_MOBILE_SCROLL_FIX = {
    initialized: false,
    lastAppliedMobile: null,
};

const CCG_DEBUG_SCROLL = {
    initialized: false,
};

function hasPrefilledSingleGameContent() {
    const container = document.querySelector(".ccg-page--single-game");
    if (!container) return false;
    if (container.getAttribute("data-ccg-prefilled") === "true") return true;
    const heroTitle = document.getElementById("gameHeroTitle");
    return !!(heroTitle && heroTitle.textContent.trim());
}

function lockSingleGameRender() {
    if (hasPrefilledSingleGameContent()) return;

    if (CCG_RENDER_GATE.locked) return;

    CCG_RENDER_GATE.container =
        document.querySelector(".ccg-page--single-game");

    if (CCG_RENDER_GATE.container) {
        CCG_RENDER_GATE.container.style.opacity = "0";
        CCG_RENDER_GATE.container.style.pointerEvents = "none";
    }

    document.body?.classList.remove("ccg-loading-single");
    document.body?.classList.add("ccg-single-ready");

    CCG_RENDER_GATE.locked = true;
}

function unlockSingleGameRender() {
    if (!CCG_RENDER_GATE.locked) return;

    if (CCG_RENDER_GATE.container) {
        CCG_RENDER_GATE.container.style.opacity = "";
        CCG_RENDER_GATE.container.style.pointerEvents = "";
        CCG_RENDER_GATE.container.removeAttribute("hidden");
    }

    document.body?.classList.remove("ccg-loading-single");
    document.body?.classList.add("ccg-single-ready");

    CCG_RENDER_GATE.locked = false;
}

function isSingleGameMobileViewport() {
    if (typeof window === "undefined") return false;
    return window.matchMedia("(max-width: 768px)").matches;
}

function applyMobileSingleScrollFix() {
    if (!isSingleGameMobileViewport()) {
        CCG_MOBILE_SCROLL_FIX.lastAppliedMobile = false;
        return;
    }

    /*
     * The single-game mobile scroll contract is now fully first-paint CSS-owned
     * in resources/css/games.css. Re-applying the same height/overflow/position
     * rules here after DOMContentLoaded forced synchronous layout and produced
     * large CLS across the generated game archive. Keep this compatibility hook
     * for existing callers, but do not mutate page geometry at runtime.
     */
    CCG_MOBILE_SCROLL_FIX.lastAppliedMobile = true;
}

function scheduleMobileSingleScrollFix() {
    if (!isSingleGameMobileViewport()) return;
    requestAnimationFrame(() => {
        applyMobileSingleScrollFix();
    });
}

function isSingleGamePage() {
    const pageFlag = document.documentElement?.getAttribute("data-ccg-page");
    return pageFlag === "single-game" || !!document.querySelector(".ccg-page--single-game");
}

function shouldDebugSingleGameScroll() {
    if (typeof window === "undefined") return false;
    const params = new URLSearchParams(window.location.search);
    return params.get("ccgDebugScroll") === "1";
}

function getElementScrollLabel(element) {
    if (!(element instanceof Element)) return String(element);
    const id = element.id ? `#${element.id}` : "";
    const classList = element.classList && element.classList.length
        ? `.${Array.from(element.classList).join(".")}`
        : "";
    return `${element.tagName.toLowerCase()}${id}${classList}`;
}

function logSingleGameScrollDiagnostics() {
    if (!isSingleGamePage() || !shouldDebugSingleGameScroll()) return;
    if (CCG_DEBUG_SCROLL.initialized) return;
    CCG_DEBUG_SCROLL.initialized = true;

    const scrollingElement = document.scrollingElement;
    const candidates = Array.from(document.querySelectorAll("*")).filter((element) => {
        const style = window.getComputedStyle(element);
        const overflowY = style.overflowY;
        if (overflowY !== "auto" && overflowY !== "scroll") return false;
        return element.scrollHeight > element.clientHeight;
    });

    console.groupCollapsed("[CCG DEBUG] Single-game scroll containers");
    console.log("document.scrollingElement:", getElementScrollLabel(scrollingElement));
    console.table(candidates.map((element) => {
        const style = window.getComputedStyle(element);
        return {
            element: getElementScrollLabel(element),
            position: style.position,
            height: style.height,
            maxHeight: style.maxHeight,
            overflowY: style.overflowY,
            overscrollBehavior: style.overscrollBehavior || style.overscrollBehaviorY,
            webkitOverflowScrolling: style.webkitOverflowScrolling || style.WebkitOverflowScrolling,
        };
    }));
    console.groupEnd();
}

// Legacy slug fallback (SEO preservation)
const LEGACY_SLUG_MAP = {
    "10-out": "x-out",
    "5-the-computer-game": "v:_the_computer_game",
    "alcazar_the_forgotten_fortress": "alcazar:_the_forgotten_fortress",
    "aliens_the_computer_game": "aliens:_the_computer_game",
    "apollo_18_mission_to_the_moon": "apollo_18:_mission_to_the_moon",
    "archon_the_light_and_the_dark": "archon:_the_light_and_the_dark",
    "barbarian-2-the-dungeon-of-drax": "barbarian_ii:_the_dungeon_of_drax",
    "barbarian_ii_the_dungeon_of_drax": "barbarian_ii:_the_dungeon_of_drax",
    "barbarian_the_ultimate_warrior": "barbarian:_the_ultimate_warrior",
    "batman_the_caped_crusader": "batman:_the_caped_crusader",
    "batman_the_movie": "batman:_the_movie",
    "bc-2-grogs-revenge": "b.c._ii:_grog's_revenge",
    "bc_bill": "b.c._bill",
    "bc_ii_grogs_revenge": "b.c._ii:_grog's_revenge",
    "bcs_quest_for_tires": "b.c.'s_quest_for_tires",
    "beach-head-2": "beach-head_ii",
    "beach_head": "beach-head",
    "beach_head_ii": "beach-head_ii",
    "blood_n_guts": "blood_'n_guts",
    "bozos_night_out": "bozo's_night_out",
    "bullys_sporting_darts": "bully's_sporting_darts",
    "cauldron-2-the-pumpkin-strikes-back": "cauldron_ii:_the_pumpkin_strikes_back",
    "cauldron_ii_the_pumpkin_strikes_back": "cauldron_ii:_the_pumpkin_strikes_back",
    "caveman_ugh_lympics": "caveman_ugh-lympics",
    "chase_hq": "chase_h.q.",
    "cops_n_robbers": "cops_'n'_robbers",
    "creatures-ii-torture-trouble": "creatures_2:_torture_trouble",
    "creatures_2_torture_trouble": "creatures_2:_torture_trouble",
    "d_generation": "d/generation",
    "daley_thompsons_decathlon": "daley_thompson's_decathlon",
    "dan-dare-2-mekons-revenge": "dan_dare_ii:_mekon's_revenge",
    "dan_dare_ii_mekons_revenge": "dan_dare_ii:_mekon's_revenge",
    "dan_dare_pilot_of_the_future": "dan_dare:_pilot_of_the_future",
    "davy_king_of_the_wild_frontier": "davy:_king_of_the_wild_frontier",
    "double-dragon-2-the-revenge": "double_dragon_ii:_the_revenge",
    "double_dragon_ii_the_revenge": "double_dragon_ii:_the_revenge",
    "dragons-lair-2-escape-from-singes-castle": "dragon's_lair_ii_:_escape_from_singe's_castle",
    "dragons_lair": "dragon's_lair",
    "dragons_lair_ii_escape_from_singes_castle": "dragon's_lair_ii_:_escape_from_singe's_castle",
    "ducktales_the_quest_for_gold": "ducktales:_the_quest_for_gold",
    "dune-2-the-battle-for-arrakis": "dune_ii:_the_battle_for_arrakis",
    "dune_ii_the_battle_for_arrakis": "dune_ii:_the_battle_for_arrakis",
    "eve-of-the-beholder-2-the-legend-of-darkmoon": "eve_of_the_beholder_ii:_the_legend_of_darkmoon",
    "eve_of_the_beholder_ii_the_legend_of_darkmoon": "eve_of_the_beholder_ii:_the_legend_of_darkmoon",
    "everyones_a_wally": "everyone's_a_wally",
    "face_off": "face_off!",
    "fiendish_freddys_big_top_o_fun": "fiendish_freddy's_big_top_o'_fun",
    "fist-2-the-legend-continues": "fist_ii:_the_legend_continues",
    "fist_ii_the_legend_continues": "fist_ii:_the_legend_continues",
    "flashback_the_quest_for_identity": "flashback:_the_quest_for_identity",
    "flimbos_quest": "flimbo's_quest",
    "gary_linekers_superstar_soccer": "gary_lineker's_superstar_soccer",
    "ghosts_n_goblins": "ghosts_'n_goblins",
    "gribblys_day_out": "gribbly's_day_out",
    "he_man_and_the_masters_of_the_universe_the_ilearth_stone": "he-man_and_the_masters_of_the_universe:_the_ilearth_stone",
    "he_man_and_the_masters_of_the_universe_the_movie": "he-man_and_the_masters_of_the_universe:_the_movie",
    "henrys_house": "henry's_house",
    "herberts_dummy_run": "herbert's_dummy_run",
    "ik_amiga": "ik+_amiga",
    "ik_c64": "ik+_c64",
    "indiana_jones_and_the_last_crusade_adventure": "indiana_jones_and_the_last_crusade_(adventure)",
    "indiana_jones_and_the_last_crusade_the_action_game": "indiana_jones_and_the_last_crusade:_the_action_game",
    "into_the_eagles_nest": "into_the_eagle's_nest",
    "invade_a_load": "invade-a-load",
    "ivan_ironman_stewarts_super_off_road": "ivan_'ironman'_stewart's_super_off_road",
    "jack-the-nipper-2-in-coconut-capers": "jack_the_nipper_ii:_in_coconut_capers",
    "jack_the_nipper_ii_in_coconut_capers": "jack_the_nipper_ii:_in_coconut_capers",
    "james_pond_underwater_agent": "james_pond:_underwater_agent",
    "jimmy_whites_whirlwind_snooker": "jimmy_white's_whirlwind_snooker",
    "kane-kane-ii": "kane_&_kane_2",
    "kane_kane_2": "kane_&_kane_2",
    "kings_bounty": "king's_bounty",
    "kung_fu_master": "kung-fu_master",
    "last-ninja-ii-back-with-a-vengeance": "last_ninja_2:_back_with_a_vengeance",
    "last_ninja_2_back_with_a_vengeance": "last_ninja_2:_back_with_a_vengeance",
    "marias_christmas_box": "maria's_christmas_box",
    "montezumas_revenge": "montezuma's_revenge",
    "moonstone_a_hard_days_knight": "moonstone:_a_hard_days_knight",
    "mountie_micks_death_ride": "mountie_mick's_death_ride",
    "myth_history_in_the_making": "myth:_history_in_the_making",
    "nightbreed_the_action_game": "nightbreed:_the_action_game",
    "north_south": "north_&_south",
    "pit_fighter": "pit-fighter",
    "pitfall-2-lost-caverns": "pitfall_ii:_lost_caverns",
    "pitfall_ii_lost_caverns": "pitfall_ii:_lost_caverns",
    "project-10": "project-x",
    "project_x": "project-x",
    "push_over": "push-over",
    "rambo-first-blood-part-2": "rambo:_first_blood_part_ii",
    "rambo_first_blood_part_ii": "rambo:_first_blood_part_ii",
    "rescue_on_fractalus": "rescue_on_fractalus!",
    "rockn_wrestle": "rock'n_wrestle",
    "saboteur-2-avenging-angel": "saboteur_ii:_avenging_angel",
    "saboteur_ii_avenging_angel": "saboteur_ii:_avenging_angel",
    "samurai_warrior_the_battles_of_usagi_yojimbo": "samurai_warrior:_the_battles_of_usagi_yojimbo",
    "santas_xmas_caper": "santa's_xmas_caper",
    "seek_destroy": "seek_&_destroy",
    "shao_lins_road": "shao-lin's_road",
    "shoot_out": "shoot-out",
    "sid_meiers_pirates": "sid_meier's_pirates!",
    "skull_crossbones": "skull_&_crossbones",
    "smash_t_5": "smash_tv",
    "spartacus_the_swordslayer": "spartacus:_the_swordslayer",
    "speedball-ii-brutal-deluxe": "speedball_2:_brutal_deluxe",
    "speedball_2_brutal_deluxe": "speedball_2:_brutal_deluxe",
    "spy-vs-spy-2-the-island-caper": "spy_vs_spy_ii:_the_island_caper",
    "spy-vs-spy-3-arctic-antics": "spy_vs_spy_iii:_arctic_antics",
    "spy_vs_spy_ii_the_island_caper": "spy_vs_spy_ii:_the_island_caper",
    "spy_vs_spy_iii_arctic_antics": "spy_vs_spy_iii:_arctic_antics",
    "star_wars_droids": "star_wars:_droids",
    "strip_poker_a_sizzling_game_of_chance": "strip_poker:_a_sizzling_game_of_chance",
    "target_renegade": "target:_renegade",
    "teenage_mutant_hero_turtles_the_coin_op": "teenage_mutant_hero_turtles:_the_coin-op",
    "terminator-ii-judgment-day": "terminator_2:_judgment_day",
    "terminator_2_judgment_day": "terminator_2:_judgment_day",
    "the_castles_of_dr_creep": "the_castles_of_dr._creep",
    "the_dolphins_rune": "the_dolphin's_rune",
    "the_train_escape_to_normandy": "the_train:_escape_to_normandy",
    "track_field": "track_&_field",
    "turrican-2-the-final-fight": "turrican_ii:_the_final_fight",
    "turrican_ii_the_final_fight": "turrican_ii:_the_final_fight",
    "ultima-1-the-first-age-of-darkness": "ultima_i:_the_first_age_of_darkness",
    "ultima_i_the_first_age_of_darkness": "ultima_i:_the_first_age_of_darkness",
    "upn_down": "up'n_down",
    "v_the_computer_game": "v:_the_computer_game",
    "x_out": "x-out",
    "yie_ar_kung_fu": "yie_ar_kung-fu"
};

const LEGACY_COMPARE_MAP = buildLegacyCompareMap(LEGACY_SLUG_MAP);
const CCG_SINGLE_HYDRATION = {
    started: false,
};

/* ============================================================
   INIT
============================================================ */

lockSingleGameRender();

async function hydrateSingleGamePage() {
    if (CCG_SINGLE_HYDRATION.started) return;
    CCG_SINGLE_HYDRATION.started = true;

    lockSingleGameRender();

    ensureDirectNavLinks();
    if (!CCG_MOBILE_SCROLL_FIX.initialized) {
        CCG_MOBILE_SCROLL_FIX.initialized = true;
        applyMobileSingleScrollFix();
        window.addEventListener("resize", scheduleMobileSingleScrollFix, { passive: true });
        window.addEventListener("orientationchange", scheduleMobileSingleScrollFix, { passive: true });
    }

    const params = new URLSearchParams(window.location.search);
    const preloaded = isPreloadedSingleGame();
    // Regression note: slug routing was skipped for /games/<slug>/index.html because the
    // ".html" guard blocked slug parsing, leaving the render gate locked and the page blank.
    // We now normalize slug tokens from the pathname first, then query params, then legacy IDs.
    const safeDecode = (value) => {
        if (!value) return "";
        try {
            return decodeURIComponent(value);
        } catch (error) {
            console.warn("[CCG SINGLE] Failed to decode URL parameter.", error);
            return String(value);
        }
    };

    const rawGameId = (params.get("id") || "").toString().trim();
    const rawSlugParam = (params.get("slug") || "").toString().trim();
    let gameId = safeDecode(rawGameId).trim();
    const slugRoutingAllowed = isSlugRoutingAllowed();
    const slugParam = rawSlugParam ? safeDecode(rawSlugParam).trim() : "";
    const pathSlug = slugRoutingAllowed ? getSlugFromPath() : "";
    const candidateSlug = pathSlug || slugParam;
    let resolvedGame = null;
    let resolvedGameId = gameId;
    let renderAction = null;

    const setRenderAction = (action) => {
        if (renderAction) return;
        renderAction = action;
    };

    const finalizeRenderGate = () => {
        requestAnimationFrame(() => {
            unlockSingleGameRender();
        });
    };

    const finalizeRenderOnce = () => {
        if (CCG_SINGLE_RENDERED) return;
        CCG_SINGLE_RENDERED = true;
        resolved = true;
        CCG_GAME_RESOLVED = true;
        if (renderAction) {
            renderAction();
        }
        applyMobileSingleScrollFix();
        requestAnimationFrame(() => {
            logSingleGameScrollDiagnostics();
        });
        finalizeRenderGate();
    };

    try {
        const { games, source } = await fetchGamesLibrary({
            includeDescriptionEnrichments: !preloaded,
            cacheMode: preloaded ? "no-cache" : "no-store"
        });
        CCG_SINGLE_ALL_GAMES = games;

        if (isDevMode()) {
            console.info("[CCG SINGLE] Loaded games library from", source);
        }

        if (typeof window !== "undefined" && typeof window.ccgRegisterGameSlugs === "function") {
            window.ccgRegisterGameSlugs(CCG_SINGLE_ALL_GAMES);
        }

        const idIndex = buildIdIndex(CCG_SINGLE_ALL_GAMES);
        const slugIndex = buildSlugIndex(CCG_SINGLE_ALL_GAMES);

        const resolveByToken = (token) => {
            if (!token) return null;
            const slugKey = normalizeSlugKey(token);
            const idKey = normalizeIdKey(token);
            return slugIndex.get(slugKey) || idIndex.get(idKey) || null;
        };

        const resolveLegacyId = (token) => {
            if (!token) return "";
            return LEGACY_COMPARE_MAP[normaliseCompareKey(token)] || "";
        };

        const queryToken = slugParam || gameId;
        const resolutionQueue = [candidateSlug, queryToken];

        for (const token of resolutionQueue) {
            if (resolvedGame) break;
            resolvedGame = resolveByToken(token);
            if (resolvedGame) {
                resolvedGameId = String(resolvedGame.id);
            }
        }

        if (!resolvedGame) {
            const legacyCandidate = resolveLegacyId(candidateSlug || queryToken);
            if (legacyCandidate) {
                resolvedGame = resolveByToken(legacyCandidate);
                if (resolvedGame) {
                    resolvedGameId = String(resolvedGame.id);
                }
            }
        }

        runSlugAudit(CCG_SINGLE_ALL_GAMES, slugIndex);

        if (!resolvedGame) {
            console.warn("[CCG SINGLE] Game not resolved.", {
                id: resolvedGameId,
                slug: candidateSlug
            });
            setRenderAction(() => renderGameNotFound(resolvedGameId, candidateSlug));
        } else {
            setRenderAction(() => {
                renderGame(resolvedGame);
            });
        }

    } catch (err) {
        console.warn("[CCG SINGLE] Failed to load games.json or resolve game.", err);
        setRenderAction(() => renderGameNotFound(resolvedGameId, candidateSlug));
    }

    finalizeRenderOnce();
}

function queueSingleGameHydration() {
    if (CCG_SINGLE_HYDRATION.started) return;

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", hydrateSingleGamePage, { once: true });
        window.addEventListener("load", hydrateSingleGamePage, { once: true });
        return;
    }

    void hydrateSingleGamePage();
}

queueSingleGameHydration();

/* ============================================================
   RESOLVERS (LOCKED)
============================================================ */

function normaliseCompareKey(input) {
    if (!input) return "";
    let key = String(input).toLowerCase();
    key = key.replace(/[^a-z0-9]/g, "");
    key = key.replace(/iii/g, "3").replace(/iv/g, "4").replace(/ii/g, "2");
    return key;
}

function buildIdIndex(games) {
    const index = new Map();
    games.forEach(game => {
        const key = normalizeIdKey(game?.id);
        if (key && !index.has(key)) {
            index.set(key, game);
        }
    });
    return index;
}

function buildSlugIndex(games) {
    const index = new Map();
    games.forEach(game => {
        const key = normalizeSlugKey(game?.slug);
        if (key && !index.has(key)) {
            index.set(key, game);
        }

        if (key === "smash-t-5" || key === "smash-t-v") {
            index.set("smash-tv", game);
        }
    });
    return index;
}

function normalizeSlugKey(value) {
    if (!value) return "";
    return String(value)
        .trim()
        .toLowerCase()
        .replace(/_+/g, "-")
        .replace(/\/+$/g, "");
}

function normalizeIdKey(value) {
    if (!value) return "";
    return String(value)
        .trim()
        .toLowerCase()
        .replace(/-+/g, "_");
}

function setGameRobotsDirective(content) {
    let robotsMeta = document.querySelector('meta[name="robots"]');

    if (!content) {
        if (robotsMeta) robotsMeta.remove();
        return;
    }

    if (!robotsMeta) {
        robotsMeta = document.createElement('meta');
        robotsMeta.setAttribute('name', 'robots');
        document.head.appendChild(robotsMeta);
    }

    robotsMeta.setAttribute('content', content);
}

function shouldNoindexCurrentGameRoute() {
    const pathname = getNormalizedPathname().toLowerCase();
    return pathname === '/games/game.html' || pathname === '/games/game.html/';
}

function buildLegacyCompareMap(legacyMap) {
    const compareMap = {};
    Object.entries(legacyMap).forEach(([slug, id]) => {
        const key = normaliseCompareKey(slug);
        if (key) compareMap[key] = id;
    });
    return compareMap;
}

function runSlugAudit(games, slugIndex) {
    if (!isDevMode()) return;

    const missing = [];
    const duplicates = [];
    const counts = new Map();

    games.forEach(game => {
        const slug = String(game?.slug ?? "").trim();
        if (!slug) {
            missing.push(game?.id ?? "unknown");
            return;
        }
        counts.set(slug, (counts.get(slug) || 0) + 1);
    });

    counts.forEach((count, slug) => {
        if (count > 1) duplicates.push(slug);
    });

    if (missing.length || duplicates.length) {
        console.warn("[CCG SLUG AUDIT]", {
            totalChecked: games.length,
            missing,
            duplicates
        });
    }
}

function isDevMode() {
    const host = window.location.hostname || "";
    return host === "localhost"
        || host === "127.0.0.1"
        || host.endsWith(".local")
        || (window.location.pathname || "").includes("/ccgamer_website_new/");
}

function resolveGamesDataUrl() {
    const root = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
        ? window.ccgGetSiteRoot()
        : "/";
    return `${root}games/games.json`;
}

function normalizeGame(game) {
    const entry = (game && typeof game === "object") ? game : {};
    return {
        ...entry,
        genres: Array.isArray(entry.genres) ? entry.genres : [],
        collections: Array.isArray(entry.collections) ? entry.collections : [],
        disk: Array.isArray(entry.disk) ? entry.disk : (entry.disk ? [entry.disk] : []),
        lemon: Array.isArray(entry.lemon) ? entry.lemon : (entry.lemon ? [entry.lemon] : []),
        zzap: Array.isArray(entry.zzap) ? entry.zzap : (entry.zzap ? [entry.zzap] : []),
        music: Array.isArray(entry.music) ? entry.music : (entry.music ? [entry.music] : []),
    };
}

function resolveGamesDataFallbackUrls() {
    const urls = [];
    const pushUnique = (value) => {
        const candidate = String(value || "").trim();
        if (!candidate) return;
        if (!urls.includes(candidate)) urls.push(candidate);
    };

    pushUnique(resolveGamesDataUrl());
    pushUnique("/games/games.json");
    pushUnique("../games.json");
    pushUnique("games.json");
    pushUnique("https://www.cheekycommodoregamer.co.uk/games/games.json");

    if (typeof window !== "undefined") {
        const origin = window.location?.origin || "";
        if (origin) {
            pushUnique(new URL("/games/games.json", origin).toString());
        }
    }

    return urls;
}

async function fetchGamesLibrary(options = {}) {
    const urls = resolveGamesDataFallbackUrls();
    const includeDescriptionEnrichments = options.includeDescriptionEnrichments !== false;
    const cacheMode = options.cacheMode === "no-cache" ? "no-cache" : "no-store";
    let lastError = null;
    // Dynamic/query-string routes still need runtime editorial enrichment. Canonical
    // generated pages already contain that copy, so avoid downloading it a second time.
    // When enrichment is needed, keep both network paths overlapped.
    const enrichmentsPromise = includeDescriptionEnrichments
        ? fetchGameDescriptionEnrichments()
        : Promise.resolve({});

    // Canonical single-game pages share one catalogue fetch with the related
    // game and archive-schema modules, avoiding two extra full JSON transfers.
    if (typeof window !== "undefined" && typeof window.ccgLoadSharedGames === "function") {
        try {
            const payload = await window.ccgLoadSharedGames();
            const sharedEnrichments = await enrichmentsPromise;
            return {
                games: payload.map(game => normalizeGame(mergeGameDescriptionEnrichment(game, sharedEnrichments))),
                source: resolveGamesDataUrl()
            };
        } catch (error) {
            lastError = error;
            // Retain the original relative and canonical URL fallback chain.
        }
    }

    for (const url of urls) {
        try {
            const response = await fetch(url, { cache: cacheMode });
            if (!response.ok) {
                lastError = new Error(`games.json ${response.status} via ${url}`);
                continue;
            }

            const payload = await response.json();
            const enrichments = await enrichmentsPromise;
            return {
                games: Array.isArray(payload)
                    ? payload.map(game => normalizeGame(mergeGameDescriptionEnrichment(game, enrichments)))
                    : [],
                source: url
            };
        } catch (error) {
            lastError = error;
        }
    }

    throw lastError || new Error("Unable to load games.json from known paths.");
}

function resolveGameDescriptionEnrichmentUrls() {
    const root = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
        ? window.ccgGetSiteRoot()
        : "/";
    const urls = [];
    const pushUnique = value => {
        const candidate = String(value || "").trim();
        if (candidate && !urls.includes(candidate)) urls.push(candidate);
    };

    pushUnique(`${root}data/game-description-enrichments.json`);
    pushUnique("/data/game-description-enrichments.json");
    pushUnique("../../data/game-description-enrichments.json");
    pushUnique("../data/game-description-enrichments.json");
    return urls;
}

async function fetchGameDescriptionEnrichments() {
    for (const url of resolveGameDescriptionEnrichmentUrls()) {
        try {
            const response = await fetch(url, { cache: "no-cache" });
            if (!response.ok) continue;
            const payload = await response.json();
            return payload?.games && typeof payload.games === "object"
                ? payload.games
                : (payload || {});
        } catch (error) {
            // Static fallbacks remain usable when the enrichment layer is unavailable.
        }
    }
    return {};
}

function mergeGameDescriptionEnrichment(game, enrichments) {
    const entry = enrichments?.[String(game?.slug || "").trim()];
    const description = String(entry?.description || "").trim();
    if (!description) return game;
    return {
        ...game,
        description,
        _ccgEnrichedDescription: true
    };
}

function resolveSingleGameThumbBasePath() {
    let pathname = window.location.pathname || "";
    const repoMarker = "/ccgamer_website_new/";
    if (pathname.includes(repoMarker)) {
        pathname = pathname.slice(pathname.indexOf(repoMarker) + repoMarker.length);
    }

    const isTrailingSlashPath = pathname.endsWith("/") || pathname.endsWith("index.html");
    pathname = pathname.replace(/^\/+|\/+$/g, "");
    const segments = pathname ? pathname.split("/") : [];
    const isPrettyGamePath = segments[0] === "games"
        && segments.length >= 2
        && !segments[1].includes(".html");
    const isDirectoryPath = isTrailingSlashPath || isPrettyGamePath;
    const depth = Math.max(segments.length - (isDirectoryPath ? 0 : 1), 0);
    const prefix = "../".repeat(depth || 1);

    return `${prefix}resources/images/thumbnails/all/`;
}

function resolveGameThumb(raw) {
    const basePath = resolveSingleGameThumbBasePath();
    let filename = "1942.jpg";

    if (raw) {
        filename = String(raw).trim().replace(/^\/+/, "");
        filename = filename.replace("resources/images/thumbnails/all/", "")
            .replace("resources/images/thumbnails/", "")
            .replace("resources/images/", "");
    }

    return `${basePath}${filename}`;
}

function resolveVideoId(game) {
    return (
        game.videoid ||
        game.video ||
        game.youtube ||
        ""
    ).toString().trim();
}

function resolvePrimaryLink(value) {
    if (Array.isArray(value) && value.length) {
        return value.find(Boolean) || "";
    }
    if (typeof value === "string") return value.trim();
    return "";
}

function resolveManualUrl(game) {
    const candidate = resolvePrimaryLink(game.pdf || game.manual || game.manuals);
    if (!candidate || !/^https:\/\//i.test(candidate)) return "";
    const isDriveFile = /https?:\/\/drive\.google\.com\/file\/d\/[^/]+\//i.test(candidate);
    const isPdfPath = /\.pdf(?:[?#].*)?$/i.test(candidate);
    return (isDriveFile || isPdfPath) ? candidate : "";
}

function normaliseManualUrl(url) {
    if (!url) return "";
    const trimmed = String(url).trim();

    const driveMatch = trimmed.match(/https?:\/\/drive\.google\.com\/file\/d\/([^/]+)\//i);
    if (driveMatch && driveMatch[1]) {
        // Preview-friendly embed that works without extra clicks
        return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;
    }

    return trimmed;
}

function resolveDiskUrl(game) {
    const status = String(game?.download_status || "").trim().toLowerCase();
    if (!["authorised", "public-domain", "freeware"].includes(status)) return "";
    return resolvePrimaryLink(game.disk || game.tape || game.download);
}

const CCG_ZZAP_REVIEW_INDEX_URL = "/data/zzap64-review-links.json";
let CCG_ZZAP_REVIEW_DATA_PROMISE = null;
let CCG_ZZAP_MATCHER_PROMISE = null;

function normaliseZzapReviewUrl(value, metadata = {}) {
    const raw = String(value || "").trim();
    if (!raw) return null;

    try {
        const url = new URL(raw);
        const host = url.hostname.replace(/^www\./i, "").toLowerCase();
        const issue = Number(url.searchParams.get("issue"));
        const page = Number(url.searchParams.get("page"));
        if (url.protocol !== "https:" || host !== "zzap64.co.uk") return null;
        if (url.pathname.toLowerCase() !== "/cgi-bin/displaypage.pl") return null;
        if (!Number.isInteger(issue) || issue < 1 || !Number.isInteger(page) || page < 1) return null;

        return {
            ...metadata,
            issue,
            page,
            precision: "page",
            url: `https://www.zzap64.co.uk/cgi-bin/displaypage.pl?issue=${issue}&page=${page}`
        };
    } catch {
        return null;
    }
}

function resolveZzapLinks(game) {
    const raw = game?.zzap || game?.zzap64 || game?.zzapReviewUrl || game?.zzapReviewUrls;
    if (!raw) return [];
    const values = Array.isArray(raw) ? raw : [raw];
    return values
        .map((item) => {
            if (item && typeof item === "object") {
                return normaliseZzapReviewUrl(item.url || item.href, item);
            }
            return normaliseZzapReviewUrl(item, { source: "game-data" });
        })
        .filter(Boolean);
}

function ensureZzapMatcher() {
    if (window.CCGZzap64Matcher) return Promise.resolve(window.CCGZzap64Matcher);
    if (CCG_ZZAP_MATCHER_PROMISE) return CCG_ZZAP_MATCHER_PROMISE;

    CCG_ZZAP_MATCHER_PROMISE = new Promise((resolve, reject) => {
        const src = "/js/ccg-zzap64-matcher.js";
        const existing = document.querySelector('script[src="/js/ccg-zzap64-matcher.js"], script[src$="/js/ccg-zzap64-matcher.js"]');
        const finish = () => {
            if (window.CCGZzap64Matcher) resolve(window.CCGZzap64Matcher);
            else reject(new Error("Zzap title matcher did not initialise"));
        };

        if (existing) {
            existing.addEventListener("load", finish, { once: true });
            existing.addEventListener("error", () => reject(new Error("Zzap title matcher failed to load")), { once: true });
            window.setTimeout(() => {
                if (window.CCGZzap64Matcher) resolve(window.CCGZzap64Matcher);
            }, 0);
            return;
        }

        const script = document.createElement("script");
        script.src = src;
        script.defer = true;
        script.addEventListener("load", finish, { once: true });
        script.addEventListener("error", () => reject(new Error("Zzap title matcher failed to load")), { once: true });
        document.head.appendChild(script);
    });

    return CCG_ZZAP_MATCHER_PROMISE;
}

function zzapEntryFromIndex(key, row) {
    const parts = String(key || "").split("|");
    if (parts.length < 4 || !row || typeof row !== "object") return null;
    const [year, month, system, ...titleParts] = parts;
    const title = titleParts.join("|").trim();
    if (!title) return null;
    return {
        year: Number(year),
        month,
        system: system === "amiga" ? "Amiga" : "C64",
        title,
        ...row
    };
}

function loadZzapReviewData() {
    if (CCG_ZZAP_REVIEW_DATA_PROMISE) return CCG_ZZAP_REVIEW_DATA_PROMISE;

    CCG_ZZAP_REVIEW_DATA_PROMISE = Promise.all([
        ensureZzapMatcher(),
        fetch(CCG_ZZAP_REVIEW_INDEX_URL, { cache: "default" }).then((response) => {
            if (!response.ok) throw new Error(`Zzap review index HTTP ${response.status}`);
            return response.json();
        })
    ]).then(([matcher, data]) => {
        const entries = Object.entries(data?.entries || {})
            .map(([key, row]) => zzapEntryFromIndex(key, row))
            .filter(Boolean);
        return { matcher, entries };
    }).catch((error) => {
        console.warn("[CCG] Zzap review links are unavailable on this visit.", error);
        return { matcher: null, entries: [] };
    });

    return CCG_ZZAP_REVIEW_DATA_PROMISE;
}

async function resolveAutomaticZzapLinks(game) {
    const { matcher, entries } = await loadZzapReviewData();
    if (!matcher || !entries.length || !game) return [];

    const matches = matcher.findAwardsForGame(game, entries, [game]);
    return matches
        .map((entry) => normaliseZzapReviewUrl(entry.url, entry))
        .filter(Boolean);
}

function dedupeZzapReviewRecords(records) {
    const seen = new Set();
    return records.filter((record) => {
        const key = String(record?.url || "").trim();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    }).sort((a, b) => Number(a.issue || 0) - Number(b.issue || 0) || Number(a.page || 0) - Number(b.page || 0));
}

function appendFurtherReadingButton(container, href, label, title) {
    if (!container || !href) return;
    const anchor = document.createElement("a");
    anchor.className = "game-pill";
    anchor.href = href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer external";
    anchor.textContent = label;
    if (title) anchor.title = title;
    container.appendChild(anchor);
}

function resolveCreditsEntries(game) {
    const credits = (game?.credits && typeof game.credits === "object") ? game.credits : null;

    const normaliseCreditValue = (value) => {
        if (!value) return "";
        if (Array.isArray(value)) {
            const cleaned = value.map(item => String(item || "").trim()).filter(Boolean);
            return cleaned.length ? cleaned.join(", ") : "";
        }
        return String(value || "").trim();
    };

    const normaliseCreditTokens = (value) => {
        if (!value) return [];
        const values = Array.isArray(value) ? value : [value];
        return values
            .map(item => String(item || "").trim())
            .filter(Boolean)
            .map(item => item.replace(/\s+/g, " ").toLowerCase());
    };

    const publisherTokens = normaliseCreditTokens(credits?.publisher);
    const developerTokens = normaliseCreditTokens(credits?.developer ?? game?.developer);

    const tokensMatch = (source, target) => {
        if (!source.length || !target.length) return false;
        if (source.length !== target.length) return false;
        const sourceSet = new Set(source);
        const targetSet = new Set(target);
        if (sourceSet.size !== targetSet.size) return false;
        return Array.from(sourceSet).every(token => targetSet.has(token));
    };

    const showPublisher = publisherTokens.length > 0;
    const showDeveloper = developerTokens.length > 0 && !tokensMatch(publisherTokens, developerTokens);

    const entries = [
        { label: "Publisher", value: showPublisher ? normaliseCreditValue(credits?.publisher) : "" },
        { label: "Developer", value: showDeveloper ? normaliseCreditValue(credits?.developer ?? game?.developer) : "" },
        { label: "Producer", value: normaliseCreditValue(credits?.producer) },
        { label: "Design", value: normaliseCreditValue(credits?.design) },
        { label: "Programmer", value: normaliseCreditValue(credits?.coder) },
        { label: "Graphics", value: normaliseCreditValue(credits?.graphics) },
        { label: "Music", value: normaliseCreditValue(credits?.musician) },
        { label: "Re-release", value: normaliseCreditValue(credits?.re_releaser) }
    ];

    return entries.filter(entry => entry.value);
}

function insertAfter(target, node) {
    if (!target) return;
    const parent = target.parentNode;
    if (!parent) return;
    if (parent.contains(target)) {
        parent.insertBefore(node, target.nextSibling);
    } else {
        parent.appendChild(node);
    }
}

function ensureGameResourceSection({ id, title, modifier, card, after }) {
    if (!card) return null;

    let section = document.getElementById(id);
    if (!section) {
        section = document.createElement("section");
        section.id = id;
        section.className = `game-section ccg-game-resource-section ${modifier}`;
        section.hidden = true;
        section.innerHTML = `
            <h2 class="game-section__title">${title}</h2>
            <div class="ccg-game-resource-section__body"></div>
        `;
    }

    const body = section.querySelector(".ccg-game-resource-section__body") || section;
    if (!body.contains(card)) body.appendChild(card);

    const cardTitle = card.querySelector(".ccg-utility-card__title");
    if (cardTitle) cardTitle.hidden = true;

    if (after) insertAfter(after, section);
    return section;
}

function resolveGenres(game) {
    const raw = game?.genres || game?.genre || [];
    if (Array.isArray(raw)) return raw.map(item => String(item || "").trim()).filter(Boolean);
    if (typeof raw === "string") {
        return raw.split(",").map(item => item.trim()).filter(Boolean);
    }
    return [];
}

function resolveCollections(game) {
    const raw = game?.collections || game?.collection || [];
    if (Array.isArray(raw)) return raw.map(item => String(item || "").trim()).filter(Boolean);
    if (typeof raw === "string") {
        return raw.split(",").map(item => item.trim()).filter(Boolean);
    }
    return [];
}

function hasTopPickGenre(game) {
    return resolveGenres(game).some(genre => genre.toLowerCase() === "top picks");
}

function formatRatingValue(value) {
    const numeric = Number(value);
    if (!Number.isFinite(numeric)) return "";
    if (Number.isInteger(numeric)) return `${numeric}/10`;
    return `${numeric.toFixed(1)}/10`;
}

function resolveGameIdFromSlug(slug) {
    if (!slug) return "";
    return String(slug).trim().toLowerCase().replace(/-+/g, "-").replace(/-/g, "_");
}

function resolveGameSlug(gameId) {
    if (typeof window !== "undefined" && typeof window.ccgGameSlugFromId === "function") {
        return window.ccgGameSlugFromId(gameId);
    }
    return "";
}

function resolvePrettyGameUrl(game) {
    let slug = String(game?.slug ?? "").trim() || resolveGameSlug(game?.id);
    if (slug === "smash-t-5" || slug === "smash-t-v") slug = "smash-tv";
    if (!slug) return "";
    return resolveCanonicalGamePath(slug);
}

function resolveCanonicalGameTitle(game) {
    const title = String(game?.title || "").trim();
    const slug = String(game?.slug || "").trim();
    const id = String(game?.id || "").trim();
    if (title.toLowerCase() === "smash t.v." || slug === "smash-t-5" || slug === "smash-t-v" || id === "smash_t_5" || id === "smash_tv") {
        return "Smash TV";
    }
    return title || "Game";
}

function getSlugFromPath() {
    let pathname = window.location.pathname || "";
    const repoMarker = "/ccgamer_website_new/";
    if (pathname.includes(repoMarker)) {
        pathname = pathname.slice(pathname.indexOf(repoMarker) + repoMarker.length);
    }
    pathname = pathname.replace(/^\/+|\/+$/g, "");
    if (!pathname.startsWith("games/")) return "";

    let slug = pathname.slice("games/".length);
    slug = slug.replace(/index\.html$/i, "").replace(/\.html$/i, "");
    slug = slug.replace(/\/+$/g, "");
    if (slug === "game") return "";
    if (slug.startsWith("genres/") || slug.startsWith("collections/")) return "";
    return slug;
}

function resolveCanonicalGamePath(slug) {
    const root = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
        ? window.ccgGetSiteRoot()
        : "/";
    return `${root}games/${slug}/`;
}

function resolveMusicSlugFromPath() {
    return normalizeSlugKey(getSlugFromPath());
}

function normalizeComposerKey(value) {
    return String(value || "")
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}

const CANONICAL_COMPOSER_NAMES = new Map([
    ["rob hubbard", "Rob Hubbard"],
    ["r hubbard", "Rob Hubbard"],
    ["r. hubbard", "Rob Hubbard"],
    ["martin galway", "Martin Galway"],
    ["ben daglish", "Ben Daglish"],
    ["matt gray", "Matt Gray"],
    ["matthew del gray", "Matt Gray"],
    ["david whittaker", "David Whittaker"],
    ["jeroen tel", "Jeroen Tel"],
    ["fred gray", "Fred Gray"],
    ["chris huelsbeck", "Chris Hülsbeck"],
    ["chris hulsbeck", "Chris Hülsbeck"],
    ["chris hülsbeck", "Chris Hülsbeck"],
    ["christopher hülsbeck", "Chris Hülsbeck"]
]);

function canonicalizeComposerName(value) {
    const key = normalizeComposerKey(value);
    if (!key) return "";
    if (CANONICAL_COMPOSER_NAMES.has(key)) return CANONICAL_COMPOSER_NAMES.get(key);
    return key.replace(/\b\w/g, (char) => char.toUpperCase());
}

function normalizeComposerNames(game) {
    const names = [];

    const pushMany = (value) => {
        if (Array.isArray(value)) {
            value.forEach((item) => names.push(item));
            return;
        }
        if (value) names.push(value);
    };

    pushMany(game?.music);
    pushMany(game?.composer);
    pushMany(game?.credits?.musician);

    const seen = new Set();
    return names
        .map((name) => String(name || "").trim())
        .filter(Boolean)
        .filter((name) => !/\.mp3$/i.test(name))
        .map((name) => canonicalizeComposerName(name))
        .filter(Boolean)
        .filter((name) => {
            const key = normalizeComposerKey(name);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
}


function getComposerArchiveUrl(name, composerSlug) {
    const root = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
        ? window.ccgGetSiteRoot()
        : "/";
    const normalizedRoot = root.endsWith("/") ? root : `${root}/`;
    const safeName = String(name || "").trim();
    const safeSlug = String(composerSlug || "").trim();

    if (safeSlug) {
        return `${normalizedRoot}music/${safeSlug}/`;
    }

    const params = new URLSearchParams();
    params.set("name", safeName);
    return `${normalizedRoot}music/composer.html?${params.toString()}`;
}

const APPROVED_COMPOSER_SLUGS = new Map([
    ["rob hubbard", "rob-hubbard"],
    ["martin galway", "martin-galway"],
    ["ben daglish", "ben-daglish"],
    ["matt gray", "matt-gray"],
    ["david whittaker", "david-whittaker"],
    ["jeroen tel", "jeroen-tel"],
    ["fred gray", "fred-gray"],
    ["chris hülsbeck", "chris-huelsbeck"],
    ["chris huelsbeck", "chris-huelsbeck"],
    ["chris hulsbeck", "chris-huelsbeck"],
    ["christopher hülsbeck", "chris-huelsbeck"]
]);

function resolveComposerSlug(name) {
    const key = normalizeComposerKey(name);
    const approved = APPROVED_COMPOSER_SLUGS.get(key);
    if (approved) return approved;
    const credits = CCG_SINGLE_ALL_GAMES.reduce((total, entry) => {
        return total + (normalizeComposerNames(entry).some((composer) => normalizeComposerKey(composer) === key) ? 1 : 0);
    }, 0);
    return credits >= 5 ? key.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") : "";
}

async function renderGameMusicSection(game) {
    const tracks = document.getElementById("gameMusicTracks");
    const musicSection =
        document.getElementById("gameMusicSection") ||
        (tracks ? tracks.closest(".game-music-section") : null);

    if (!tracks || !musicSection || !game || !game.slug) return false;

    tracks.innerHTML = "";

    const hasComposerInfo = !!musicSection.querySelector(
        ".composer-chip, .music-by, [data-composer], .more-games-by, .ccg-music-composer, .ccg-music-related, .ccg-music-composer__hint"
    );

    let rendered = false;

    if (
        window.CCGSharedMusicPlayer &&
        typeof window.CCGSharedMusicPlayer.renderIfPlayableOnGamePage === "function"
    ) {
        rendered = await window.CCGSharedMusicPlayer.renderIfPlayableOnGamePage(
            tracks,
            game.slug,
            { logCtx: `[game:${game.slug}]` }
        );
    }

    if (!rendered) {
        tracks.innerHTML = "";

        if (hasComposerInfo) {
            const unavailable = document.createElement("p");
            unavailable.className = "ccg-music-track-unavailable";
            unavailable.textContent = "● TRACK NOT YET UPLOADED";
            tracks.appendChild(unavailable);
            console.log(`[CCG MUSIC] no playable MP3, composer info kept [game:${game.slug}]`);
        } else {
            musicSection.style.display = "none";
            console.log(`[CCG MUSIC] hid GAME MUSIC section [game:${game.slug}]`);
        }
    } else {
        musicSection.style.display = "";
    }

    return rendered;
}

function renderGameMusicCard({ game, musicArchiveSection }) {
    const musicCard = document.getElementById("game-music-card");
    const musicSection = document.getElementById("gameMusicSection");
    const musicMetaEl = document.getElementById("gameMusicMeta");
    const musicTracksEl = document.getElementById("gameMusicTracks");
    if (!musicCard || !musicSection || !musicMetaEl || !musicTracksEl) {
        if (musicArchiveSection) musicArchiveSection.hidden = true;
        return;
    }

    musicCard.hidden = true;
    musicSection.style.display = "";
    musicMetaEl.innerHTML = "";
    musicTracksEl.innerHTML = "";

    const composers = normalizeComposerNames(game);

    if (composers.length) {
        const composerLine = document.createElement("p");
        composerLine.className = "ccg-music-composer";

        const composerLabel = document.createElement("span");
        composerLabel.className = "ccg-music-composer__label";
        composerLabel.textContent = "Music by";
        composerLine.appendChild(composerLabel);

        const composerList = document.createElement("span");
        composerList.className = "ccg-music-composer__list";

        composers.forEach((name) => {
            const composerSlug = resolveComposerSlug(name);
            const composerLink = document.createElement("a");
            composerLink.href = getComposerArchiveUrl(name, composerSlug);
            composerLink.className = "ccg-composer-button";
            composerLink.textContent = name;
            composerList.appendChild(composerLink);
        });

        composerLine.appendChild(composerList);
        musicMetaEl.appendChild(composerLine);

        const hint = document.createElement("p");
        hint.className = "ccg-music-composer__hint";
        hint.textContent = "Tap a composer chip to open their archive page.";
        musicMetaEl.appendChild(hint);

        const primaryComposer = composers[0];
        const root = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
            ? window.ccgGetSiteRoot()
            : "/";
        const relatedByComposer = CCG_SINGLE_ALL_GAMES
            .filter((candidate) => candidate && candidate.id !== game?.id)
            .filter((candidate) => normalizeComposerNames(candidate).some((name) => normalizeComposerKey(name) === normalizeComposerKey(primaryComposer)))
            .slice(0, 4);

        if (relatedByComposer.length) {
            const relatedWrap = document.createElement("div");
            relatedWrap.className = "ccg-music-related";
            const label = document.createElement("p");
            label.className = "ccg-music-related__label";
            label.textContent = `More games with music by ${primaryComposer}`;
            relatedWrap.appendChild(label);

            const list = document.createElement("div");
            list.className = "ccg-music-related__list";
            relatedByComposer.forEach((candidate) => {
                const link = document.createElement("a");
                link.className = "ccg-composer-button";
                const candidateSlug = String(candidate.slug || "").trim();
                link.href = candidateSlug ? `${root}games/${candidateSlug}/` : `${root}games/`;
                link.textContent = String(candidate.title || candidate.slug || "Game");
                list.appendChild(link);
            });
            relatedWrap.appendChild(list);
            musicMetaEl.appendChild(relatedWrap);
        }
    }

    const finalizeMusicVisibility = () => {
        const hasPlayer = !!musicTracksEl.querySelector("audio");
        const hasUnavailableNotice = !!musicTracksEl.querySelector(".ccg-music-track-unavailable");
        const hasMetadata = !!musicMetaEl.querySelector(".ccg-music-composer, .ccg-music-related, .ccg-music-composer__hint");
        const hasMusicContent = hasPlayer || hasMetadata || hasUnavailableNotice;
        musicSection.style.display = hasMusicContent ? "" : "none";
        musicCard.hidden = !hasMusicContent;
        if (musicArchiveSection) musicArchiveSection.hidden = !hasMusicContent;
    };

    finalizeMusicVisibility();

    if (game?.slug) {
        Promise.resolve(renderGameMusicSection(game))
            .catch((error) => {
                console.warn(`[CCG MUSIC] failed to render game music [game:${game.slug}]`, error);
            })
            .finally(() => {
                finalizeMusicVisibility();
            });
    } else {
        finalizeMusicVisibility();
    }
}

function updatePrettyUrlAfterResolve(game) {
    if (!isSlugRoutingAllowed()) return;
    const pretty = resolvePrettyGameUrl(game);
    if (!pretty) return;

    const url = new URL(pretty, window.location.origin);
    if (getNormalizedPathname() !== url.pathname) {
        window.history.replaceState({}, "", url.pathname);
    }
}

function getNormalizedPathname() {
    let pathname = window.location.pathname || "";
    const repoMarker = "/ccgamer_website_new/";
    if (pathname.includes(repoMarker)) {
        pathname = pathname.slice(pathname.indexOf(repoMarker) + repoMarker.length - 1);
    }
    return pathname;
}

function isSlugRoutingAllowed() {
    const pathname = getNormalizedPathname().toLowerCase();
    if (!pathname.startsWith("/games/")) return false;

    const tail = pathname.replace(/^\/+/, "").slice("games/".length);
    if (!tail) return false;

    if (tail.startsWith("genres") || tail.startsWith("collections")) return false;
    if (tail.endsWith(".html") && tail !== "game.html" && !tail.endsWith("/index.html")) return false;

    return true;
}

function ensureDirectNavLinks() {
    const header = document.querySelector("[data-ccg-header]");
    if (!header) return;
    const siteRoot = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
        ? window.ccgGetSiteRoot()
        : "/";
    const rootPrefix = siteRoot.endsWith("/") ? siteRoot : `${siteRoot}/`;

    header.querySelectorAll("a[href]").forEach(link => {
        const href = link.getAttribute("href") || "";
        if (!href || href.startsWith("#") || href.startsWith("http") || href.startsWith("mailto:")) {
            return;
        }
        if (href.startsWith("/")) return;
        const cleaned = href.replace(/^(\.\/|(\.\.\/)+)/, "");
        if (!cleaned) return;
        link.setAttribute("href", `${rootPrefix}${cleaned}`);
    });
}

/* ============================================================
   RENDER GAME
============================================================ */



function renderAffiliateSection(game) {
    const affiliateSection = document.getElementById("affiliate-products-section");
    if (!affiliateSection) return;

    const resolvedSlug = String(game?.slug || "").trim();
    if (resolvedSlug) {
        affiliateSection.dataset.gameSlug = resolvedSlug;
    }

    const gameId = String(game?.id || "").trim().toLowerCase();
    if (gameId && !affiliateSection.dataset.gameId) {
        affiliateSection.dataset.gameId = gameId;
    }

    const system = String(game?.system || "").trim();
    if (system) {
        affiliateSection.dataset.gameSystem = system;
    }

    const genres = resolveGenres(game).map(item => String(item || "").trim()).filter(Boolean);
    if (genres.length) {
        affiliateSection.dataset.gameGenres = genres.join(",");
    }

    const collections = resolveCollections(game).map(item => String(item || "").trim()).filter(Boolean);
    if (collections.length) {
        affiliateSection.dataset.gameCollections = collections.join(",");
    }
}

function ensureGameVideoFacadeShell(videoEmbed) {
    if (!videoEmbed) return { facade: null, poster: null };

    let stage = videoEmbed.closest(".game-video__stage");
    if (!stage) {
        stage = document.createElement("div");
        stage.className = "game-video__stage";
        const parent = videoEmbed.parentNode;
        if (parent) {
            parent.insertBefore(stage, videoEmbed);
            stage.appendChild(videoEmbed);
        }
    }

    let facade = document.getElementById("game-video-facade");
    if (!facade) {
        facade = document.createElement("button");
        facade.id = "game-video-facade";
        facade.className = "game-video__facade";
        facade.type = "button";
        facade.hidden = true;

        const play = document.createElement("span");
        play.className = "game-video__play";
        play.setAttribute("aria-hidden", "true");
        play.textContent = "▶";

        const label = document.createElement("span");
        label.className = "game-video__play-label";
        label.textContent = "Play video";

        facade.append(play, label);
        stage.insertBefore(facade, videoEmbed);
    } else if (facade.parentElement !== stage) {
        stage.insertBefore(facade, videoEmbed);
    }

    let poster = document.getElementById("game-video-poster");
    if (!poster) {
        poster = document.createElement("img");
        poster.id = "game-video-poster";
        poster.className = "game-video__poster";
        poster.alt = "";
        poster.width = 480;
        poster.height = 360;
        poster.loading = "lazy";
        poster.decoding = "async";
        facade.insertBefore(poster, facade.firstChild);
    }

    return { facade, poster };
}

function renderGame(game) {

    const preloaded = isPreloadedSingleGame();
    updatePrettyUrlAfterResolve(game);

    // Canonical generated pages already carry authoritative title, description,
    // canonical/social metadata and JSON-LD. Do not replace that richer build-time
    // output with the lighter runtime record from games.json.
    if (!preloaded) {
        updateMeta(game);

        if (typeof window.ccgSchemaGame === 'function') {
            window.ccgSchemaGame(game);
        }
        if (typeof window.ccgSchemaBreadcrumb === 'function') {
            window.ccgSchemaBreadcrumb([
                { name: 'Home', url: 'https://www.cheekycommodoregamer.co.uk/' },
                { name: 'Games', url: 'https://www.cheekycommodoregamer.co.uk/games/' },
                { name: resolveCanonicalGameTitle(game), url: `https://www.cheekycommodoregamer.co.uk/games/${game.slug}/` }
            ]);
        }
    }

    /* HERO */
    const thumb = resolveGameThumb(game.thumbnail || game.thumb || game.cover);
    const heroBg = document.getElementById("gameHeroBG");
    const heroThumb = document.getElementById("gameHeroThumb");
    const heroTitle = document.getElementById("gameHeroTitle");
    // Generated canonical pages now carry the hero background in source. Keep this
    // fallback for legacy/unregenerated pages and the dynamic query-string route.
    if (heroBg && !heroBg.style.backgroundImage) {
        heroBg.style.backgroundImage = `url('${thumb}')`;
    }
    if (!preloaded || !(heroTitle && heroTitle.textContent.trim())) {
        if (heroThumb) {
            heroThumb.src = thumb;
            heroThumb.alt = `${resolveCanonicalGameTitle(game)} cover art`;
            heroThumb.loading = "eager";
            heroThumb.decoding = "async";
            heroThumb.fetchPriority = "high";
        }
        if (heroTitle) heroTitle.textContent = resolveCanonicalGameTitle(game);
    }
    renderHeroMeta();
    renderGameRating();
    renderHeroBadges(game);
    normaliseHeroIdentityLayout();
    void renderFavouriteAction(game);
    void renderHeroBox3d(game);

    /* DESCRIPTION */
    const descriptionSection = document.getElementById("game-description-section");
    const descriptionEl = document.getElementById("gameDescription");
    const descriptionFilled = descriptionEl && descriptionEl.textContent.trim();
    if (game._ccgEnrichedDescription && descriptionEl) {
        descriptionEl.textContent = game.description;
        if (descriptionSection) descriptionSection.hidden = false;
    } else if (!preloaded || !descriptionFilled) {
        if (game.description && descriptionEl) {
            descriptionEl.innerHTML = game.description;
            if (descriptionSection) descriptionSection.hidden = false;
        } else if (descriptionSection) {
            descriptionSection.hidden = true;
        }
    }
    if (descriptionSection) {
        const kicker = descriptionSection.querySelector(".game-section__kicker");
        const title = descriptionSection.querySelector(".game-section__title");
        if (kicker) kicker.textContent = "Game Overview";
        if (title) title.textContent = "About the Game";
    }
    let hasOverview = !!(descriptionSection && !descriptionSection.hidden);

    renderCreditsPanel(game);
    const legacyVerdict = document.getElementById("gameVerdictSection");
    if (legacyVerdict) legacyVerdict.remove();
    moveSpotlightSection();
    renderDiscoveryLinks(game);

    /* VIDEO */
    const vid = resolveVideoId(game);
    const videoSection = document.getElementById("game-video-section");
    const videoEmbed = document.getElementById("game-video-embed");
    const videoShell = ensureGameVideoFacadeShell(videoEmbed);
    const videoFacade = videoShell.facade;
    const videoPoster = videoShell.poster;
    const videoActions = videoSection ? videoSection.querySelector(".game-video__actions") : null;
    const videoBtn = document.getElementById("gameVideoBtn");
    const isDriveVideoGame = game.id === "the_happiest_days_of_your_life";
    const hasVideo = !!vid || isDriveVideoGame;

    if (isDriveVideoGame) {
        if (videoFacade) {
            videoFacade.hidden = true;
            videoFacade.onclick = null;
        }
        if (videoEmbed) {
            videoEmbed.src = "https://drive.google.com/file/d/1QgikSUH8QDdAE7k42IylKkUGuivxhEct/preview";
            videoEmbed.hidden = false;
        }
        if (videoBtn) videoBtn.hidden = true;
        if (videoActions) videoActions.hidden = false;
        toggleGameEmptyMessage(videoSection, "video", "");
    } else if (hasVideo) {
        const embedUrl = `https://www.youtube-nocookie.com/embed/${vid}`;
        if (videoEmbed) {
            videoEmbed.removeAttribute("src");
            videoEmbed.dataset.videoSrc = embedUrl;
            videoEmbed.hidden = true;
        }
        if (videoPoster) {
            videoPoster.src = `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`;
            videoPoster.alt = "";
        }
        if (videoFacade) {
            const titleText = String(game.title || "game").trim();
            videoFacade.setAttribute("aria-label", `Play ${titleText} video`);
            videoFacade.hidden = false;
            videoFacade.onclick = (event) => {
                if (!videoEmbed) return;
                // Native pointer clicks can also focus a button. Only keyboard
                // or accessibility-generated clicks (detail 0) transfer focus
                // into the revealed iframe when hiding the active Play button.
                const transferKeyboardFocus = event.detail === 0 && document.activeElement === videoFacade;
                const src = videoEmbed.dataset.videoSrc || embedUrl;
                const requested = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("t") : null;
                const chapterLinks = requested !== null ? Array.from(videoSection?.querySelectorAll("[data-ccg-game-chapter]") || []) : [];
                const startParam = requested !== null && /^\d+$/.test(requested) && chapterLinks.some((link) => link.dataset.ccgGameChapter === requested) ? `&start=${requested}` : "";
                videoEmbed.src = src.includes("?") ? `${src}&autoplay=1${startParam}` : `${src}?autoplay=1${startParam}`;
                videoEmbed.hidden = false;
                videoFacade.hidden = true;
                if (transferKeyboardFocus) {
                    videoEmbed.tabIndex = 0;
                    try {
                        videoEmbed.focus({ preventScroll: true });
                    } catch (error) {
                        videoEmbed.focus();
                    }
                }
            };
        }
        if (videoSection) {
            for (const link of videoSection.querySelectorAll("[data-ccg-game-chapter]")) {
                link.onclick = (event) => {
                    if (!videoEmbed || !videoFacade || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
                    const start = link.dataset.ccgGameChapter;
                    if (!/^\d+$/.test(start)) return;
                    event.preventDefault();
                    const url = new URL(embedUrl);
                    url.searchParams.set("autoplay", "1");
                    url.searchParams.set("start", start);
                    videoEmbed.src = url.toString();
                    videoEmbed.hidden = false;
                    videoFacade.hidden = true;
                };
            }
        }
        if (videoBtn) {
            videoBtn.href = `https://www.youtube.com/watch?v=${vid}`;
            videoBtn.hidden = false;
        }
        if (videoActions) videoActions.hidden = false;
        toggleGameEmptyMessage(videoSection, "video", "");
    } else {
        if (videoFacade) {
            videoFacade.hidden = true;
            videoFacade.onclick = null;
        }
        if (videoPoster) {
            videoPoster.removeAttribute("src");
            videoPoster.alt = "";
        }
        if (videoEmbed) {
            videoEmbed.removeAttribute("src");
            delete videoEmbed.dataset.videoSrc;
            videoEmbed.hidden = true;
        }
        if (videoBtn) videoBtn.hidden = true;
        if (videoActions) videoActions.hidden = true;
        toggleGameEmptyMessage(videoSection, "video", "");
    }

    if (videoSection) {
        videoSection.hidden = !hasVideo;
        const kicker = videoSection.querySelector(".game-section__kicker");
        if (kicker && hasVideo) kicker.textContent = "Video Archive";
    }

    const videoDescription = videoSection?.querySelector("[data-ccg-video-description]");
    if (videoDescription) {
        const overview = String(game.description || "").trim();
        const prefilledVideoDescription = preloaded && videoDescription.textContent.trim();
        if (prefilledVideoDescription) {
            videoDescription.hidden = false;
        } else if (hasVideo && overview) {
            if (game._ccgEnrichedDescription) videoDescription.textContent = overview;
            else videoDescription.innerHTML = overview;
            videoDescription.hidden = false;
        } else {
            videoDescription.textContent = "";
            videoDescription.hidden = true;
        }
    }
    const videoIncludesOverview = !!(videoDescription && !videoDescription.hidden && videoDescription.textContent.trim());
    // Progressive enhancement only: preserve complete crawlable HTML and no-JS copy.
    // On pages with long editorial text, give readers an explicit, accessible choice
    // to expand it instead of filling the first screen with a very tall paragraph.
    if (hasVideo && videoIncludesOverview && videoDescription.textContent.trim().length > 420 &&
        !videoDescription.closest(".ccg-game-overview")) {
        const overview = document.createElement("div");
        overview.className = "ccg-game-overview";
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "ccg-game-overview__toggle";
        toggle.textContent = "Read full overview";
        toggle.setAttribute("aria-expanded", "false");
        if (!videoDescription.id) videoDescription.id = "ccg-game-video-overview";
        toggle.setAttribute("aria-controls", videoDescription.id);
        videoDescription.parentNode.insertBefore(overview, videoDescription);
        overview.appendChild(videoDescription);
        overview.appendChild(toggle);
        toggle.addEventListener("click", () => {
            const expanded = overview.classList.toggle("is-expanded");
            toggle.setAttribute("aria-expanded", String(expanded));
            toggle.textContent = expanded ? "Show less" : "Read full overview";
        });
    }
    if (hasVideo && videoIncludesOverview && descriptionSection) {
        descriptionSection.hidden = true;
        hasOverview = false;
    }

    if (hasVideo && videoSection && descriptionSection && descriptionSection.parentNode === videoSection.parentNode) {
        descriptionSection.parentNode.insertBefore(videoSection, descriptionSection);
    }

    /* PLAY / LISTEN / DOWNLOAD HUB */
    const utilityHubSection = document.getElementById("game-utility-hub-section");
    const manualCard = document.getElementById("game-manual-card");
    const downloadCard = document.getElementById("game-download-card");
    const readingCard = document.getElementById("game-reading-card");
    const musicCard = document.getElementById("game-music-card");
    const downloadSection = ensureGameResourceSection({
        id: "game-download-section",
        title: "Authorised Game Download",
        modifier: "ccg-game-resource-section--download",
        card: downloadCard,
        after: utilityHubSection
    });
    const readingSection = ensureGameResourceSection({
        id: "game-reading-section",
        title: "Magazine Reviews",
        modifier: "ccg-game-resource-section--reading",
        card: readingCard,
        after: downloadSection || utilityHubSection
    });
    ensureMagazineReviewDisclosure();
    const musicArchiveSection = ensureGameResourceSection({
        id: "game-music-archive-section",
        title: "Game Music",
        modifier: "ccg-game-resource-section--music",
        card: musicCard,
        after: readingSection || downloadSection || utilityHubSection
    });

    const rawManual = resolveManualUrl(game);
    const manual = (typeof rawManual === "string" && rawManual.trim())
        ? normaliseManualUrl(rawManual)
        : "";
    const manualBtn = document.getElementById("gameManualBtn");
    const hasManual = !!manual;
    if (manualBtn) {
        ensureActionButtonIcon(manualBtn, "/resources/images/icons/pdf.png", "PDF");
        if (hasManual) {
            manualBtn.href = manual;
            manualBtn.target = "_blank";
            manualBtn.rel = "noopener";
            manualBtn.hidden = false;
            manualBtn.dataset.manualUrl = manual;
            manualBtn.setAttribute("aria-expanded", "false");
            wireManualModal(manualBtn);
        } else {
            manualBtn.hidden = true;
            manualBtn.dataset.manualUrl = "";
            manualBtn.setAttribute("aria-expanded", "false");
        }
    }
    if (manualCard) {
        manualCard.hidden = !hasManual;
    }

    const disk = resolveDiskUrl(game);
    const diskBtn = document.getElementById("gameDiskBtn");
    const hasDisk = !!disk;
    if (diskBtn) {
        ensureActionButtonIcon(diskBtn, "/resources/images/icons/download.PNG", "Download");
        if (hasDisk) {
            diskBtn.href = disk;
            diskBtn.target = "_blank";
            diskBtn.rel = "noopener";
            diskBtn.hidden = false;
        } else {
            diskBtn.hidden = true;
        }
    }
    if (downloadCard) {
        downloadCard.hidden = !hasDisk;
    }
    if (downloadSection) downloadSection.hidden = !hasDisk;

    // Magazine review records are rendered by magazine-game-reviews-runtime.js.
    // Keep this loader independent of external review databases.
    if (readingCard) readingCard.hidden = true;
    if (readingSection) readingSection.hidden = true;
    if (utilityHubSection) {
        utilityHubSection.hidden = !hasManual;
        const kicker = utilityHubSection.querySelector(".game-section__kicker");
        const title = utilityHubSection.querySelector(".game-section__title");
        if (kicker) kicker.hidden = true;
        if (title) title.textContent = "Game Manual";
    }
    const manualCardTitle = manualCard?.querySelector(".ccg-utility-card__title");
    if (manualCardTitle) manualCardTitle.hidden = hasManual;
    void renderGameMusicCard({ game, musicArchiveSection });

    renderAffiliateSection(game);

    /* SCREENSHOTS */
    const shots = Array.isArray(game.screenshots) ? game.screenshots : [];
    if (shots.length) {
        const gallery = document.getElementById("gameScreenshotsStrip");
        if (!preloaded || (gallery && !gallery.children.length)) {
            gallery.innerHTML = "";
        }
        CCG_SCREENSHOTS = shots;
        if (!preloaded || (gallery && !gallery.children.length)) {
            shots.forEach((src, i) => {
                const img = document.createElement("img");
                img.src = src;
                img.alt = `${resolveCanonicalGameTitle(game)} screenshot ${i + 1}`;
                img.className = "game-screenshot-thumb";
                img.loading = i === 0 ? "eager" : "lazy";
                img.decoding = "async";
                img.addEventListener("click", () => {
                    CCG_SCREENSHOT_INDEX = i;
                    openScreenshotModal(i);
                });
                gallery.appendChild(img);
            });
        }
        const screenshotsSection = document.querySelector(".game-screenshots");
        if (screenshotsSection) screenshotsSection.hidden = false;
    } else {
        const screenshotsSection = document.querySelector(".game-screenshots");
        if (screenshotsSection) screenshotsSection.hidden = true;
    }

    /* RELATED GAMES */
    renderRelatedGames(game);

    const screenshotsSection = document.querySelector(".game-screenshots");
    const relatedSection = document.querySelector(".game-section--related");
    const discoverySection = document.getElementById("game-discovery-links");
    const hasScreenshots = !!(screenshotsSection && !screenshotsSection.hidden);
    const hasRelated = !!(relatedSection && !relatedSection.hidden);
    const hasRating = !!document.querySelector(".game-hero__badges .game-badge--rating");

    if (discoverySection && !discoverySection.hidden) {
        const discoveryAnchor = (hasRelated && relatedSection)
            || (hasScreenshots && screenshotsSection)
            || musicArchiveSection
            || readingSection
            || downloadSection
            || utilityHubSection
            || document.querySelector(".game-hero");
        if (discoveryAnchor) insertAfter(discoveryAnchor, discoverySection);
    }

    try {
        initSingleGameUX({
            hasVideo,
            hasManual,
            hasDisk,
            hasOverview,
            hasScreenshots,
            hasRelated,
            hasRating
        });
    } catch (error) {
        console.warn("[CCG SINGLE] Optional UX enhancements skipped.", error);
    }

    if (!preloaded) {
        injectGameSchema(game);
    }

    if (typeof document !== "undefined" && document.body) {
        const slug = String(game?.slug || "").trim();
        if (slug) {
            document.body.setAttribute("data-game-slug", slug);
        }
        const gameId = String(game?.id || "").trim();
        if (gameId) {
            document.body.setAttribute("data-game-id", gameId);
        }

        const system = String(game?.system || "").trim();
        if (system) {
            document.body.setAttribute("data-game-system", system);
        }

        const genres = resolveGenres(game);
        if (genres.length) {
            document.body.setAttribute("data-game-genres", genres.join(","));
        }

        const collections = resolveCollections(game);
        if (collections.length) {
            document.body.setAttribute("data-game-collections", collections.join(","));
        }
    }

    if (typeof window !== "undefined") {
        window.CCG_SINGLE_GAME_READY = true;
        window.dispatchEvent(new CustomEvent("ccg:game-loaded", {
            detail: {
                game: game || null,
                gameId: game?.id || null,
                gameSlug: game?.slug || null,
                title: game?.title || null
            }
        }));
    }
}

function slugifyBrowseToken(value) {
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/&/g, "and")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
}

const COLLECTION_ARCHIVE_SLUGS = Object.freeze({
    bpjs: "bpjs-indexed-games",
    cartridge: "cartridge-games",
    licensed: "licensed-games"
});

function collectionArchiveSlug(value) {
    const slug = slugifyBrowseToken(value);
    return COLLECTION_ARCHIVE_SLUGS[slug] || slug;
}

function renderDiscoveryLinks(game) {
    const section = document.getElementById("game-discovery-links");
    const genreWrap = document.getElementById("gameGenreLinks");
    const collectionWrap = document.getElementById("gameCollectionLinks");
    if (!genreWrap && !collectionWrap) return;

    const genres = resolveGenres(game).map(item => String(item || "").trim()).filter(Boolean);
    const collections = resolveCollections(game).map(item => String(item || "").trim()).filter(Boolean);

    if (section) {
        const kicker = section.querySelector(".game-section__kicker");
        const title = section.querySelector(".game-section__title");
        const intro = section.querySelector(".ccg-section__intro");
        if (kicker) kicker.textContent = "Continue Exploring";
        if (title) title.textContent = "Browse Related Archives";
        if (intro) {
            intro.innerHTML = 'Browse this game\'s genres and collections, or return to the <a href="/games/index.html">full games library</a>.';
        }
    }

    if (genreWrap) {
        genreWrap.innerHTML = genres.slice(0, 4).map((genre) => (
            `<a class="ccg-btn ccg-btn--secondary" href="/games/genres/${slugifyBrowseToken(genre)}-games.html">${genre} games</a>`
        )).join("");
    }

    if (collectionWrap) {
        collectionWrap.innerHTML = collections.slice(0, 4).map((collection) => (
            `<a class="ccg-btn ccg-btn--ghost" href="/games/collections/${collectionArchiveSlug(collection)}.html">${collection}</a>`
        )).join("");
    }

    if (section) section.hidden = !(genres.length || collections.length);
}

async function getFavouriteSupabaseClient() {
    if (!(window.ccgSupabase && typeof window.ccgSupabase.getClient === "function")) {
        return null;
    }
    try {
        return await window.ccgSupabase.getClient();
    } catch (error) {
        console.error("[CCG FAVOURITES] Supabase client unavailable", error);
        return null;
    }
}

let CCG_FAVOURITE_LOGIN_NOTICE_TIMER = null;
const FAVOURITE_DEFAULT_LABEL = "Add to favourites";
const FAVOURITE_LOGIN_REQUIRED_LABEL = "🔒 Login to add favourites";
const FAVOURITE_LOGIN_REQUIRED_SUBTEXT = "Create a free account to save games";

function setFavouriteLoginRequiredState(button, enabled) {
    if (!button) return;

    const label = button.querySelector(".ccg-btn__label");
    let meta = button.querySelector(".ccg-btn__meta");

    button.classList.toggle("ccg-btn--login-required", enabled);
    button.dataset.loginRequired = enabled ? "true" : "false";

    if (!label) return;

    if (enabled) {
        label.textContent = FAVOURITE_LOGIN_REQUIRED_LABEL;
        button.setAttribute("aria-label", `${FAVOURITE_LOGIN_REQUIRED_LABEL}. Open join page.`);
        if (!meta) {
            meta = document.createElement("span");
            meta.className = "ccg-btn__meta";
            button.appendChild(meta);
        }
        meta.textContent = FAVOURITE_LOGIN_REQUIRED_SUBTEXT;
    } else {
        if (meta) meta.remove();
        button.removeAttribute("aria-label");
        label.textContent = FAVOURITE_DEFAULT_LABEL;
    }
}

function showFavouriteLoginNotice(button) {
    setFavouriteLoginRequiredState(button, true);

    if (CCG_FAVOURITE_LOGIN_NOTICE_TIMER) {
        clearTimeout(CCG_FAVOURITE_LOGIN_NOTICE_TIMER);
    }

    CCG_FAVOURITE_LOGIN_NOTICE_TIMER = setTimeout(() => {
        setFavouriteLoginRequiredState(button, false);
        CCG_FAVOURITE_LOGIN_NOTICE_TIMER = null;
    }, 3000);
}

function resolveCurrentGameSlug(game) {
    const explicit = String(game?.slug || "").trim();
    if (explicit) return explicit;
    return normalizeSlugKey(game?.id) || normalizeSlugKey(getSlugFromPath()) || "";
}

function ensureFavouriteButton() {
    const row = document.querySelector(".game-hero__actions") || document.querySelector(".game-hero__title-row");
    if (!row) return null;

    let button = row.querySelector("[data-ccg-favourite-btn]");
    if (button) return button;

    button = document.createElement("button");
    button.type = "button";
    button.className = "ccg-btn ccg-btn--share";
    button.setAttribute("data-ccg-favourite-btn", "true");
    button.innerHTML = '<span class="ccg-btn__icon" aria-hidden="true">⭐</span><span class="ccg-btn__label">Add to favourites</span>';
    row.appendChild(button);
    return button;
}

function setFavouriteButtonState(button, { isFavourite = false, disabled = false } = {}) {
    if (!button) return;
    const label = button.querySelector(".ccg-btn__label");
    setFavouriteLoginRequiredState(button, false);
    button.disabled = disabled;
    button.setAttribute("aria-pressed", isFavourite ? "true" : "false");
    button.classList.toggle("is-active", isFavourite);
    if (label) {
        label.textContent = isFavourite ? "Remove from favourites" : FAVOURITE_DEFAULT_LABEL;
    }
}

async function fetchFavouriteState(supabase, profileId, gameSlug) {
    const { data, error } = await supabase
        .from("profile_favourites")
        .select("id")
        .eq("profile_id", profileId)
        .eq("game_slug", gameSlug)
        .maybeSingle();

    if (error) {
        console.error("[CCG FAVOURITES] Failed to read favourite state", error, { profileId, gameSlug });
        return false;
    }
    return Boolean(data?.id);
}

async function toggleFavouriteState({ supabase, profileId, gameSlug, isFavourite }) {
    if (isFavourite) {
        const { error } = await supabase
            .from("profile_favourites")
            .delete()
            .eq("profile_id", profileId)
            .eq("game_slug", gameSlug);
        if (error) {
            console.error("[CCG FAVOURITES] Failed to remove favourite", error, { profileId, gameSlug });
            return false;
        }
        return true;
    }

    const { error } = await supabase
        .from("profile_favourites")
        .insert({ profile_id: profileId, game_slug: gameSlug });

    if (error) {
        if (String(error.code || "") === "23505") {
            return true;
        }
        console.error("[CCG FAVOURITES] Failed to add favourite", error, { profileId, gameSlug });
        return false;
    }
    return true;
}

async function renderFavouriteAction(game) {
    const button = ensureFavouriteButton();
    if (!button) return;

    const gameSlug = resolveCurrentGameSlug(game);
    if (!gameSlug) {
        button.hidden = true;
        return;
    }
    button.hidden = false;
    button.dataset.gameSlug = gameSlug;

    const supabase = await getFavouriteSupabaseClient();
    if (!supabase) {
        setFavouriteButtonState(button, { isFavourite: false, disabled: false });
        return;
    }

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError) {
        console.error("[CCG FAVOURITES] Unable to resolve user", authError);
    }
    const user = authData?.user || null;

    if (!user) {
        setFavouriteButtonState(button, { isFavourite: false, disabled: false });
    } else {
        const isFavourite = await fetchFavouriteState(supabase, user.id, gameSlug);
        setFavouriteButtonState(button, { isFavourite, disabled: false });
    }

    if (CCG_FAVOURITES_INIT) return;

    // Foundation favourite action: private per-user toggle, no public counters yet.
    button.addEventListener("click", async () => {
        if (CCG_FAVOURITES_LOADING) return;

        const targetSlug = String(button.dataset.gameSlug || "").trim();
        if (!targetSlug) return;

        const client = await getFavouriteSupabaseClient();
        if (!client) return;

        const { data, error } = await client.auth.getUser();
        if (error) {
            console.error("[CCG FAVOURITES] Unable to resolve user before toggle", error);
            return;
        }

        const currentUser = data?.user || null;
        if (!currentUser) {
            if (button.dataset.loginRequired === "true") {
                window.location.assign("/join.html");
                return;
            }
            showFavouriteLoginNotice(button);
            return;
        }

        CCG_FAVOURITES_LOADING = true;
        button.classList.add("is-busy");

        const currentlyFavourite = button.getAttribute("aria-pressed") === "true";
        const success = await toggleFavouriteState({
            supabase: client,
            profileId: currentUser.id,
            gameSlug: targetSlug,
            isFavourite: currentlyFavourite
        });

        if (success) {
            setFavouriteButtonState(button, { isFavourite: !currentlyFavourite, disabled: false });
        }

        button.classList.remove("is-busy");
        CCG_FAVOURITES_LOADING = false;
    });

    CCG_FAVOURITES_INIT = true;
}

function renderGameRating() {
    const heroRating = document.getElementById("gameHeroRating");
    if (heroRating) heroRating.remove();
}

function renderHeroMeta() {
    const meta = document.querySelector(".game-hero__meta");
    if (meta) meta.remove();
}

function renderHeroBadges(game) {
    const heroContent = document.querySelector(".game-hero__content");
    if (!heroContent) return;

    let badgeWrap = heroContent.querySelector(".game-hero__badges");
    if (!badgeWrap) {
        badgeWrap = document.createElement("div");
        badgeWrap.className = "game-hero__badges";
    }

    const titleRow = heroContent.querySelector(".game-hero__title-row");
    if (titleRow) {
        insertAfter(titleRow, badgeWrap);
    } else if (!heroContent.contains(badgeWrap)) {
        heroContent.prepend(badgeWrap);
    }

    badgeWrap.innerHTML = "";

    const system = String(game?.system || "").trim();
    const year = String(game?.year || "").trim();
    const ratingData = typeof window.ccgResolveRatingValue === "function"
        ? window.ccgResolveRatingValue(game)
        : { value: Number(game?.ccg_rating), isRated: Number.isFinite(Number(game?.ccg_rating)) };
    const ratingLabel = ratingData.isRated ? formatRatingValue(ratingData.value) : "";
    const topPick = hasTopPickGenre(game);

    const addBadge = (text, className) => {
        if (!text) return null;
        const badge = document.createElement("span");
        badge.className = `game-badge ${className || ""}`.trim();
        badge.textContent = text;
        badgeWrap.appendChild(badge);
        return badge;
    };

    addBadge(system, "game-badge--system");
    addBadge(year, "game-badge--year");
    const ratingBadge = addBadge(ratingLabel, "game-badge--rating");
    if (ratingBadge) {
        ratingBadge.setAttribute("aria-label", `Cheeky Commodore Gamer rating: ${ratingLabel}`);
        ratingBadge.title = "Cheeky Commodore Gamer rating";
    }
    if (topPick) {
        addBadge("Top Picks", "game-badge--top");
    }

    badgeWrap.hidden = badgeWrap.children.length === 0;
}

function normaliseHeroIdentityLayout() {
    const heroContent = document.querySelector(".game-hero__content");
    const titleRow = heroContent?.querySelector(".game-hero__title-row");
    if (!heroContent || !titleRow) return;

    let actions = heroContent.querySelector(".game-hero__actions");
    if (!actions) {
        actions = document.createElement("div");
        actions.className = "game-hero__actions ccg-share";
        actions.setAttribute("data-ccg-share", "");
    }

    const shareButton = titleRow.querySelector("[data-ccg-share-btn]");
    const shareStatus = titleRow.querySelector("[data-ccg-share-status]");
    const favouriteButton = titleRow.querySelector("[data-ccg-favourite-btn]");
    [shareButton, favouriteButton, shareStatus].forEach((element) => {
        if (element) actions.appendChild(element);
    });

    titleRow.classList.remove("ccg-share");
    titleRow.removeAttribute("data-ccg-share");

    const badgeWrap = heroContent.querySelector(".game-hero__badges");
    insertAfter(badgeWrap || titleRow, actions);
}

function resolveBox3dSlug(game) {
    return normalizeSlugKey(game?.slug) || normalizeSlugKey(getSlugFromPath());
}

function resolveBox3dPath(slug) {
    const root = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
        ? window.ccgGetSiteRoot()
        : "/";
    const safeRoot = root.endsWith("/") ? root : `${root}/`;
    return `${safeRoot}resources/images/games/boxes-3d/${slug}.webp`;
}

async function checkBox3dExists(path) {
    if (CCG_BOX3D_PATH_CACHE.has(path)) {
        return CCG_BOX3D_PATH_CACHE.get(path);
    }
    try {
        const response = await fetch(path, { method: "HEAD", cache: "force-cache" });
        const exists = response.ok;
        CCG_BOX3D_PATH_CACHE.set(path, exists);
        return exists;
    } catch (error) {
        CCG_BOX3D_PATH_CACHE.set(path, false);
        return false;
    }
}

function resolveBox3dCandidateSlugs(slug) {
    const normalized = normalizeSlugKey(slug);
    if (!normalized) return [];
    const capitalized = normalized.charAt(0).toUpperCase() + normalized.slice(1);
    const upper = normalized.toUpperCase();
    const candidates = [normalized, capitalized, upper];
    return [...new Set(candidates.filter(Boolean))];
}

function resolveStagedBox3dAssetPath(slug) {
    const marker = document.querySelector(".ccg-page--single-game")?.getAttribute("data-ccg-box3d-lookup");
    if (!marker) return undefined;
    if (marker === slug + ":none") return null;
    for (const candidate of resolveBox3dCandidateSlugs(slug)) {
        if (marker === slug + ":" + candidate + ".webp") return resolveBox3dPath(candidate);
    }
    // Unknown marker, legacy route or a changed game identity: use the original
    // case-sensitive fallback. Never use a marker's arbitrary path as a URL.
    return undefined;
}

async function resolveBox3dAssetPath(slug) {
    if (!slug) return null;
    const staged = resolveStagedBox3dAssetPath(slug);
    if (staged !== undefined) return staged;
    if (CCG_BOX3D_SLUG_CACHE.has(slug)) {
        return CCG_BOX3D_SLUG_CACHE.get(slug);
    }
    const candidates = resolveBox3dCandidateSlugs(slug);
    for (const candidate of candidates) {
        const path = resolveBox3dPath(candidate);
        const exists = await checkBox3dExists(path);
        if (exists) {
            CCG_BOX3D_SLUG_CACHE.set(slug, path);
            return path;
        }
    }
    CCG_BOX3D_SLUG_CACHE.set(slug, null);
    return null;
}

function clearHeroBox3d(hero) {
    if (!hero) return;
    const existing = hero.querySelector(".game-hero__box3d");
    if (existing) {
        const img = existing.querySelector("img");
        if (img) {
            img.removeAttribute("src");
            img.removeAttribute("alt");
        }
        existing.hidden = true;
    }
    hero.classList.remove("game-hero--has-box3d");
    delete hero.dataset.box3dSlug;
}

function openHeroBox3dModal(sourceImage) {
    const modal = document.getElementById("ccgModal");
    const frame = document.getElementById("ccgModalFrame");
    const content = modal?.querySelector(".ccg-modal-content");
    if (!modal || !frame || !content || !sourceImage?.src) return;

    let modalImage = content.querySelector("[data-ccg-box3d-modal-image]");
    if (!modalImage) {
        modalImage = document.createElement("img");
        modalImage.className = "ccg-box3d-modal-image";
        modalImage.setAttribute("data-ccg-box3d-modal-image", "true");
        content.appendChild(modalImage);
    }

    frame.hidden = true;
    modalImage.src = sourceImage.currentSrc || sourceImage.src;
    modalImage.alt = sourceImage.alt || "Game box artwork";
    modalImage.hidden = false;
    modal.classList.add("open", "ccg-modal--box3d");
    modal.setAttribute("aria-hidden", "false");
    attachModalKeyboardControls();
}

function bindHeroBox3dZoom(box, image) {
    if (!box || !image) return;
    box.setAttribute("role", "button");
    box.setAttribute("tabindex", "0");
    box.setAttribute("aria-label", `Enlarge ${image.alt || "game box artwork"}`);
    if (box.dataset.ccgBox3dZoomBound === "true") return;

    box.addEventListener("click", () => openHeroBox3dModal(image));
    box.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        openHeroBox3dModal(image);
    });
    box.dataset.ccgBox3dZoomBound = "true";
}

// The box dialog is owned by the single-game runtime so unrelated public pages
// do not parse or register its interaction handlers. This script is deferred on
// both the dynamic game shell and materialised canonical game pages, before a
// user can interact with rendered box artwork.
let boxDialogReturnFocus = null;
let boxDialogScrollState = null;

function lockBoxDialogPageScroll() {
    if (!document.body || boxDialogScrollState) return;

    boxDialogScrollState = {
        htmlOverflow: document.documentElement.style.overflow,
        bodyOverflow: document.body.style.overflow
    };

    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
}

function restoreBoxDialogPageScroll() {
    if (!document.body || !boxDialogScrollState) return;

    document.documentElement.style.overflow = boxDialogScrollState.htmlOverflow;
    document.body.style.overflow = boxDialogScrollState.bodyOverflow;
    boxDialogScrollState = null;
}

function restoreBoxDialogFocus() {
    const returnFocus = boxDialogReturnFocus;
    boxDialogReturnFocus = null;
    if (!returnFocus || typeof returnFocus.focus !== "function") return;

    requestAnimationFrame(() => {
        try {
            returnFocus.focus({ preventScroll: true });
        } catch (error) {
            returnFocus.focus();
        }
    });
}

function closeDedicatedBoxDialog() {
    const dialog = document.querySelector("[data-ccg-box-dialog]");
    if (!dialog || !dialog.open) return;
    dialog.close();
}

function ensureDedicatedBoxDialog() {
    if (!document.body) return null;

    let dialog = document.querySelector("[data-ccg-box-dialog]");
    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.className = "ccg-box-dialog";
    dialog.setAttribute("data-ccg-box-dialog", "true");
    dialog.setAttribute("aria-label", "Enlarged game box artwork");
    dialog.innerHTML = `
        <div class="ccg-box-dialog__content">
            <button class="ccg-box-dialog__close" type="button" aria-label="Close enlarged game box">&times;</button>
            <img class="ccg-box-dialog__image" alt="" decoding="async">
        </div>
    `;
    document.body.appendChild(dialog);

    dialog.addEventListener("click", (event) => {
        const closeButton = event.target instanceof Element
            ? event.target.closest(".ccg-box-dialog__close")
            : null;
        if (closeButton || event.target === dialog) closeDedicatedBoxDialog();
    });
    dialog.addEventListener("close", () => {
        restoreBoxDialogPageScroll();
        restoreBoxDialogFocus();
    });

    return dialog;
}

function resetLegacyBoxModal() {
    const legacyModal = document.getElementById("ccgModal");
    if (!legacyModal) return;

    legacyModal.classList.remove("open", "active", "ccg-modal--box3d");
    legacyModal.setAttribute("aria-hidden", "true");

    const legacyImage = legacyModal.querySelector("[data-ccg-box3d-modal-image]");
    if (legacyImage) legacyImage.hidden = true;

    const frame = document.getElementById("ccgModalFrame");
    if (frame) frame.hidden = false;
}

function openDedicatedBoxDialog(box) {
    const sourceImage = box?.querySelector(".game-hero__box3d-img, img");
    const source = sourceImage?.currentSrc || sourceImage?.src || "";
    if (!source) return false;

    const dialog = ensureDedicatedBoxDialog();
    const enlargedImage = dialog?.querySelector(".ccg-box-dialog__image");
    const closeButton = dialog?.querySelector(".ccg-box-dialog__close");
    if (!dialog || !enlargedImage || typeof dialog.showModal !== "function") return false;

    resetLegacyBoxModal();
    if (dialog.open) dialog.close();

    boxDialogReturnFocus = box;
    enlargedImage.src = source;
    enlargedImage.alt = sourceImage?.alt || "Game box artwork";
    lockBoxDialogPageScroll();

    try {
        dialog.showModal();
    } catch (error) {
        restoreBoxDialogPageScroll();
        boxDialogReturnFocus = null;
        console.warn("[CCG] Unable to open game box dialog.", error);
        return false;
    }

    requestAnimationFrame(() => {
        if (!closeButton || typeof closeButton.focus !== "function") return;
        try {
            closeButton.focus({ preventScroll: true });
        } catch (error) {
            closeButton.focus();
        }
    });

    return true;
}

function bindDedicatedBoxDialog() {
    const root = document.documentElement;
    if (root.getAttribute("data-ccg-page") !== "single-game") return;
    if (root.dataset.ccgDedicatedBoxDialogBound === "true") return;

    // Capture before the legacy screenshot-modal handler. The native dialog's
    // top layer keeps box art tied to the live viewport.
    document.addEventListener("click", (event) => {
        const target = event.target instanceof Element ? event.target : null;
        const box = target?.closest(".game-hero__box3d");
        if (!box || !openDedicatedBoxDialog(box)) return;

        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
    }, true);

    document.addEventListener("keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        const target = event.target instanceof Element ? event.target : null;
        const box = target?.closest(".game-hero__box3d");
        if (!box || !openDedicatedBoxDialog(box)) return;

        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation?.();
    }, true);

    root.dataset.ccgDedicatedBoxDialogBound = "true";
}

async function renderHeroBox3d(game) {
    const hero = document.querySelector(".game-hero");
    if (!hero) return;
    const heroInner = hero.querySelector(".game-hero__inner");
    if (!heroInner) return;

    const slug = resolveBox3dSlug(game);
    if (!slug) {
        clearHeroBox3d(hero);
        return;
    }

    hero.dataset.box3dSlug = slug;
    const path = await resolveBox3dAssetPath(slug);
    if (hero.dataset.box3dSlug !== slug) return;

    if (!path) {
        clearHeroBox3d(hero);
        return;
    }

    let box = hero.querySelector(".game-hero__box3d");
    let img = box ? box.querySelector("img") : null;
    if (!box) {
        box = document.createElement("div");
        box.className = "game-hero__box3d";
        img = document.createElement("img");
        img.className = "game-hero__box3d-img";
        img.loading = "lazy";
        img.decoding = "async";
        img.width = 600;
        img.height = 900;
        img.sizes = "(max-width: 900px) 55vw, (max-width: 1200px) 22vw, 220px";
        box.appendChild(img);
        heroInner.appendChild(box);
    }
    if (img) {
        img.src = path;
        img.alt = `${game?.title || "Game"} 3D box art`;
        bindHeroBox3dZoom(box, img);
    }
    box.hidden = false;
    hero.classList.add("game-hero--has-box3d");
}

function renderCreditsPanel(game) {
    const entries = resolveCreditsEntries(game);
    const heroContent = document.querySelector(".game-hero__content");
    if (!heroContent) return;

    const legacySection = document.getElementById("gameCreditsSection");
    if (legacySection) legacySection.remove();

    let inlineCredits = heroContent.querySelector(".ccg-behind-pixels-inline");
    if (!inlineCredits) {
        inlineCredits = document.createElement("section");
        inlineCredits.className = "ccg-behind-pixels-inline";
        inlineCredits.hidden = true;
        inlineCredits.innerHTML = `
            <h2 class="ccg-behind-pixels-inline__title">Game Credits</h2>
            <dl class="ccg-behind-pixels-inline__list"></dl>
        `;
    }

    const list = inlineCredits.querySelector(".ccg-behind-pixels-inline__list");
    if (!list) return;

    list.innerHTML = "";

    if (!entries.length) {
        inlineCredits.hidden = true;
    } else {
        entries.forEach(entry => {
            const item = document.createElement("div");
            item.className = "ccg-behind-pixels-inline__item";
            const term = document.createElement("dt");
            term.textContent = entry.label;
            const detail = document.createElement("dd");
            detail.textContent = entry.value;
            item.appendChild(term);
            item.appendChild(detail);
            list.appendChild(item);
        });

        inlineCredits.hidden = false;
    }

    if (!heroContent.contains(inlineCredits)) {
        heroContent.appendChild(inlineCredits);
    }

    const anchor = heroContent.querySelector(".game-hero__actions") || heroContent.querySelector(".game-hero__badges");
    if (anchor) {
        insertAfter(anchor, inlineCredits);
    }
}

function moveSpotlightSection() {
    // Keep the hero focused on the game's identity, artwork and rating.
    // The overview remains in the page flow, immediately after the video.
}

function toggleGameEmptyMessage(section, key, message) {
    if (!section) return;
    const existing = section.querySelector(`[data-game-empty="${key}"]`);
    if (!message) {
        if (existing) existing.hidden = true;
        return;
    }
    const box = existing || (() => {
        const el = document.createElement("div");
        el.className = "game-empty";
        el.dataset.gameEmpty = key;
        section.appendChild(el);
        return el;
    })();
    box.textContent = message;
    box.hidden = false;
}

function updateDownloadsFallback(section, hasManual, hasDisk) {
    if (!section) return;
    if (hasManual && hasDisk) {
        toggleGameEmptyMessage(section, "downloads", "");
        return;
    }
    const messages = [];
    if (!hasManual) messages.push("Manual being archived…");
    if (!hasDisk) messages.push("No authorised download is listed.");
    toggleGameEmptyMessage(section, "downloads", messages.join(" "));
}

function ensureActionButtonIcon(button, iconSrc, iconAlt) {
    if (!button || !iconSrc) return;
    if (button.dataset.ccgIconReady === "true") return;

    const labelText = button.textContent.trim();
    button.textContent = "";

    const icon = document.createElement("span");
    icon.className = "ccg-btn__icon";
    icon.setAttribute("aria-hidden", "true");

    const iconImage = document.createElement("img");
    iconImage.src = iconSrc;
    iconImage.alt = iconAlt;
    iconImage.loading = "lazy";
    icon.appendChild(iconImage);

    const label = document.createElement("span");
    label.className = "ccg-btn__label";
    label.textContent = labelText;

    button.appendChild(icon);
    button.appendChild(label);
    button.dataset.ccgIconReady = "true";
}

function ensureManualModalAtDocumentRoot(modal) {
    if (!modal || !document.body) return false;
    if (modal.parentElement === document.body) return true;
    document.body.appendChild(modal);
    return modal.parentElement === document.body;
}

function setDocumentScrollLock(locked) {
    const body = document.body;
    if (!body) return;

    if (locked) {
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        body.dataset.modalScrollTop = String(scrollTop);
        body.classList.add("modal-open");

        if (window.CSS && window.CSS.supports && window.CSS.supports("(-webkit-touch-callout: none)")) {
            body.style.top = `-${scrollTop}px`;
        }
        return;
    }

    const previousScrollTop = Number.parseInt(body.dataset.modalScrollTop || "0", 10) || 0;
    body.classList.remove("modal-open");
    body.style.top = "";
    delete body.dataset.modalScrollTop;
    window.scrollTo({ top: previousScrollTop, behavior: "auto" });
}

function closeManualModal() {
    const modal = document.getElementById("manualModal");
    const button = document.getElementById("gameManualBtn");
    const frame = document.getElementById("gameManualEmbed");
    const status = document.getElementById("manualModalStatus");
    if (!modal) return;

    modal.classList.remove("open", "active");
    modal.setAttribute("aria-hidden", "true");
    setDocumentScrollLock(false);

    if (frame) {
        frame.src = "";
        frame.removeAttribute("data-manual-loaded");
    }
    if (status) {
        status.textContent = "Loading manual…";
        status.hidden = false;
    }
    if (button) button.setAttribute("aria-expanded", "false");
}

function wireManualModal(button) {
    if (!button) return;

    const modal = document.getElementById("manualModal");
    const frame = document.getElementById("gameManualEmbed");
    const closeButton = document.getElementById("manualModalClose");
    const status = document.getElementById("manualModalStatus");
    if (!modal || !frame || !closeButton) return;

    ensureManualModalAtDocumentRoot(modal);

    if (frame.dataset.manualFrameBound !== "true") {
        frame.addEventListener("load", () => {
            if (!status) return;
            status.hidden = true;
            frame.dataset.manualLoaded = "true";
        });
        frame.addEventListener("error", () => {
            if (!status) return;
            status.hidden = false;
            status.textContent = "Manual failed to load. Open in a new tab if this persists.";
        });
        frame.dataset.manualFrameBound = "true";
    }

    if (modal.dataset.manualCloseBound !== "true") {
        closeButton.addEventListener("click", closeManualModal);
        modal.addEventListener("click", (event) => {
            if (event.target === modal) closeManualModal();
        });
        document.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && modal.classList.contains("open")) {
                closeManualModal();
            }
        });
        modal.dataset.manualCloseBound = "true";
    }

    if (button.dataset.manualBound !== "true") {
        button.addEventListener("click", (event) => {
            const manualUrl = String(button.dataset.manualUrl || button.getAttribute("href") || "").trim();
            if (!manualUrl) return;

            event.preventDefault();
            ensureManualModalAtDocumentRoot(modal);

            window.scrollTo({ top: 0, behavior: "auto" });
            setDocumentScrollLock(true);

            if (status) {
                status.textContent = "Loading manual…";
                status.hidden = false;
            }
            frame.removeAttribute("data-manual-loaded");
            frame.src = manualUrl;

            modal.classList.add("open", "active");
            modal.setAttribute("aria-hidden", "false");
            button.setAttribute("aria-expanded", "true");
        });
        button.dataset.manualBound = "true";
    }
}

function formatFactValue(value) {
    if (!value) return "";
    if (Array.isArray(value)) {
        return value.map(item => String(item || "").trim()).filter(Boolean).join(", ");
    }
    if (typeof value === "number") return String(value);
    return String(value || "").trim();
}

function ensureSectionId(section, fallbackId) {
    if (!section || typeof section !== "object") return "";

    const existingId = String(section.id || "").trim();
    if (existingId) return existingId;

    const id = String(fallbackId || "").trim();
    if (!id) return "";

    section.id = id;
    return id;
}

function smoothScrollTo(target) {
    if (!target || typeof target.scrollIntoView !== "function") return;

    try {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
        target.scrollIntoView();
    }
}

function resolveCreditValue(game, key) {
    const credits = (game?.credits && typeof game.credits === "object") ? game.credits : null;
    return formatFactValue(credits?.[key] || game?.[key]);
}

function ensureMagazineReviewDisclosure() {
    const card = document.getElementById("game-reading-card");
    const container = document.getElementById("gameMagazineReviews")
        || document.getElementById("gameLemonLinks");
    if (!card || !container) return null;

    let disclosure = document.getElementById("game-reading-disclosure");
    if (!disclosure) {
        disclosure = document.createElement("details");
        disclosure.id = "game-reading-disclosure";
        disclosure.className = "ccg-game-resource-disclosure";

        const summary = document.createElement("summary");
        summary.className = "ccg-game-resource-disclosure__summary";

        const title = document.createElement("span");
        title.className = "ccg-game-resource-disclosure__title";
        title.textContent = "Magazine Reviews";

        const meta = document.createElement("span");
        meta.className = "ccg-game-resource-disclosure__meta";
        meta.textContent = "Scores, issue details and original review links";

        const existingTitle = container.querySelector(".ccg-magazine-reviews__title")?.textContent?.trim();
        const existingMeta = container.querySelector(".ccg-magazine-reviews__summary")?.textContent?.trim();
        if (existingTitle) title.textContent = existingTitle;
        if (existingMeta) meta.textContent = existingMeta;

        summary.append(title, meta);

        const body = document.createElement("div");
        body.className = "ccg-game-resource-disclosure__body";

        container.parentNode.insertBefore(disclosure, container);
        body.appendChild(container);
        disclosure.append(summary, body);
    }

    const summaryTitle = disclosure.querySelector(".ccg-game-resource-disclosure__title");
    const summaryMeta = disclosure.querySelector(".ccg-game-resource-disclosure__meta");
    const panelTitle = container.querySelector(".ccg-magazine-reviews__title")?.textContent?.trim();
    const panelMeta = container.querySelector(".ccg-magazine-reviews__summary")?.textContent?.trim();
    if (summaryTitle && panelTitle) summaryTitle.textContent = panelTitle;
    if (summaryMeta && panelMeta) summaryMeta.textContent = panelMeta;

    const legacyTitle = card.querySelector(":scope > .ccg-utility-card__title");
    if (legacyTitle) legacyTitle.hidden = true;
    return disclosure;
}

function buildGameSectionNav(state) {
    const hero = document.querySelector(".game-hero");
    if (!hero || !hero.parentNode) return null;

    let nav = document.querySelector("[data-game-section-nav]");
    if (!nav) {
        nav = document.createElement("nav");
        nav.className = "ccg-game-section-nav";
        nav.setAttribute("data-game-section-nav", "");
        nav.setAttribute("aria-label", "Jump to game page section");
        insertAfter(hero, nav);
    }

    const candidates = [
        { label: "Video", target: document.getElementById("game-video-section"), enabled: !!state?.hasVideo },
        { label: "Overview", target: document.getElementById("game-description-section"), enabled: !!state?.hasOverview },
        { label: "Credits", target: document.querySelector(".ccg-behind-pixels-inline"), enabled: true, id: "game-credits" },
        { label: "Manual", target: document.getElementById("game-utility-hub-section"), enabled: !!state?.hasManual },
        { label: "Reviews", target: document.getElementById("game-reading-section"), enabled: true },
        { label: "Music", target: document.getElementById("game-music-archive-section"), enabled: true },
        { label: "Tape", target: document.getElementById("game-tape-archive-section"), enabled: true },
        { label: "Gallery", target: document.querySelector(".game-screenshots"), enabled: !!state?.hasScreenshots, id: "game-gallery" },
        { label: "Similar", target: document.querySelector(".game-section--related"), enabled: !!state?.hasRelated, id: "game-related" },
        { label: "Community", target: document.querySelector(".ccg-community-game-section"), enabled: true, id: "game-community" }
    ];

    const active = candidates.filter((item) => {
        if (!item.enabled || !item.target) return false;
        return item.target.hidden !== true;
    });

    if (!active.length) {
        nav.hidden = true;
        nav.replaceChildren();
        return nav;
    }

    const label = document.createElement("span");
    label.className = "ccg-game-section-nav__label";
    label.textContent = "Explore";

    const links = document.createElement("div");
    links.className = "ccg-game-section-nav__links";

    active.forEach((item, index) => {
        const id = ensureSectionId(item.target, item.id || `game-section-${index + 1}`);
        if (!id) return;

        const link = document.createElement("a");
        link.className = "ccg-game-section-nav__link";
        link.href = `#${id}`;
        link.textContent = item.label;
        link.addEventListener("click", (event) => {
            event.preventDefault();
            smoothScrollTo(item.target);
            if (window.history && typeof window.history.replaceState === "function") {
                window.history.replaceState(null, "", `#${id}`);
            }
        });
        links.appendChild(link);
    });

    nav.replaceChildren(label, links);
    nav.hidden = links.childElementCount === 0;
    return nav;
}

function initGameSectionNav(state) {
    const nav = buildGameSectionNav(state);
    if (!nav || nav.dataset.visibilityObserver === "true") return;

    const dynamicSections = [
        document.getElementById("game-reading-section"),
        document.getElementById("game-music-archive-section"),
        document.getElementById("game-tape-archive-section"),
        document.querySelector(".ccg-community-game-section")
    ].filter(Boolean);

    if (!dynamicSections.length || !("MutationObserver" in window)) return;

    const observer = new MutationObserver(() => buildGameSectionNav(state));
    dynamicSections.forEach((section) => {
        observer.observe(section, { attributes: true, attributeFilter: ["hidden"] });
    });
    nav.dataset.visibilityObserver = "true";
}

function initCompactCommunityShell() {
    const community = document.querySelector(".ccg-community-game-section");
    if (!community) return;

    let shell = community.querySelector(".ccg-community-compact-shell");
    const rating = document.getElementById("ccg-community-rating-panel");
    const comments = document.getElementById("ccg-community-comments-panel");

    if (!shell) {
        shell = document.createElement("details");
        shell.className = "ccg-community-compact-shell";
        shell.id = "ccg-community-compact-panel";

        const summary = document.createElement("summary");
        summary.className = "ccg-community-compact-summary";
        summary.innerHTML =
            '<span class="ccg-community-compact-icon" aria-hidden="true">★</span>' +
            '<span class="ccg-community-compact-copy"><strong id="ccg-community-game-title">CCG Community Rating &amp; Review</strong><small>See what other retro gamers think.</small></span>' +
            '<span class="ccg-community-compact-score" id="ccg-community-compact-score" hidden></span>' +
            '<span class="ccg-community-compact-chevron" aria-hidden="true">⌄</span>';

        const body = document.createElement("div");
        body.className = "ccg-community-compact-body";

        const intro = community.querySelector(":scope > .ccg-section__intro");
        if (intro) {
            intro.textContent = "Everyone can read ratings and reviews; members must log in to rate or comment.";
            body.appendChild(intro);
        }

        if (rating) body.appendChild(rating);
        if (comments) body.appendChild(comments);

        community.querySelectorAll(":scope > .game-section__kicker, :scope > .game-section__title").forEach((node) => node.remove());
        shell.append(summary, body);
        community.appendChild(shell);
    }

    // Preserve a panel the visitor opened while the game data was loading.
    if (shell.dataset.communityRouting) return;
    shell.dataset.communityRouting = "true";
    function openCommunityTarget() {
        const hash = window.location.hash;
        const target = hash === "#ccg-community-comments-panel" ? comments
            : hash === "#ccg-community-rating-panel" || hash === "#ccg-community-game-title" ? rating : null;
        if (!target) return;
        shell.open = true;
        target.open = true;
        requestAnimationFrame(() => {
            if (location.hash === hash && target.open) target.scrollIntoView({block: "start"});
        });
    }
    window.addEventListener("hashchange", openCommunityTarget);
    openCommunityTarget();
}

function initSingleGameUX(state) {
    initCompactCommunityShell();
    initGameBackNavigation();
    initScrollProgress();
    initBackToTop();
    initScreenshotModalEnhancements();
    initGameSectionNav(state);
    initQuickActions(state);
}

function initScrollProgress() {
    if (CCG_SCROLL_PROGRESS_READY) return;
    const progress = document.querySelector("[data-ccg-scroll-progress] span");
    if (!progress) return;
    CCG_SCROLL_PROGRESS_READY = true;

    const update = () => {
        const docHeight = document.documentElement.scrollHeight - window.innerHeight;
        const ratio = docHeight > 0 ? window.scrollY / docHeight : 0;
        progress.style.width = `${Math.min(100, Math.max(0, ratio * 100))}%`;
    };

    let ticking = false;
    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            update();
            ticking = false;
        });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
}

function initGameBackNavigation() {
    if (CCG_GAME_BACK_READY) return;
    const button = document.querySelector("[data-ccg-game-back]");
    if (!button) return;
    CCG_GAME_BACK_READY = true;

    button.addEventListener("click", () => {
        const fallbackUrl = "/games/";

        try {
            const referrer = document.referrer ? new URL(document.referrer) : null;
            const cameFromThisSite = referrer && referrer.origin === window.location.origin;
            const cameFromDifferentPage = cameFromThisSite && referrer.href !== window.location.href;

            if (cameFromDifferentPage && window.history.length > 1) {
                window.history.back();
                return;
            }
        } catch (_error) {}

        window.location.assign(fallbackUrl);
    });
}

function initBackToTop() {
    if (CCG_BACK_TO_TOP_READY) return;
    const button = document.querySelector("[data-ccg-back-to-top]");
    const wrap = document.querySelector("[data-ccg-back-to-top-wrap]");
    if (!button && !wrap) return;
    CCG_BACK_TO_TOP_READY = true;

    if (wrap) {
        wrap.hidden = false;
    } else if (button) {
        button.hidden = false;
    }

    button?.addEventListener("click", () => {
        const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollTo({ top: 0, behavior: prefersReduced ? "auto" : "smooth" });
    });

    const updateVisibility = () => {
        const scrollBottom = window.scrollY + window.innerHeight;
        const docHeight = document.documentElement.scrollHeight;
        const show = scrollBottom >= docHeight - 80;
        if (wrap) {
            wrap.classList.toggle("is-visible", show);
        } else if (button) {
            button.classList.toggle("is-visible", show);
        }
    };

    let ticking = false;
    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            updateVisibility();
            ticking = false;
        });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    updateVisibility();
}

function initQuickActions(state) {
    const quickActions = document.querySelector("[data-game-quick-actions]");
    if (!quickActions) return;

    const actionState = {
        video: !!state?.hasVideo,
        share: true,
        subscribe: true,
        support: true
    };

    quickActions.querySelectorAll("button[data-action]").forEach(btn => {
        const key = btn.dataset.action;
        const enabled = !!actionState[key];
        btn.disabled = !enabled;
        btn.classList.toggle("is-disabled", !enabled);
    });

    const hasAny = Object.values(actionState).some(Boolean);
    quickActions.dataset.available = hasAny ? "true" : "false";

    if (!CCG_QUICK_ACTIONS_READY) {
        quickActions.addEventListener("click", e => {
            const target = e.target.closest("button[data-action]");
            if (!target || target.disabled) return;
            const action = target.dataset.action;
            handleQuickAction(action);
        });
        CCG_QUICK_ACTIONS_READY = true;
    }

    const hero = document.querySelector(".game-hero");
    if (hero) {
        setupQuickActionsObserver(hero, quickActions);
    }

    setupQuickActionsFooterGuard(quickActions);
}

function setupQuickActionsObserver(hero, quickActions) {
    if (!hero || !quickActions) return;
    const shouldShow = () => quickActions.dataset.available === "true";

    if ("IntersectionObserver" in window) {
        if (quickActions.dataset.observed === "true") return;
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!shouldShow()) {
                    quickActions.hidden = true;
                    return;
                }
                quickActions.hidden = entry.isIntersecting;
            });
        }, { rootMargin: "0px 0px -20% 0px", threshold: 0.1 });
        observer.observe(hero);
        quickActions.dataset.observed = "true";
    } else {
        const onScroll = () => {
            if (!shouldShow()) {
                quickActions.hidden = true;
                return;
            }
            const heroBottom = hero.getBoundingClientRect().bottom;
            quickActions.hidden = heroBottom > 0;
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        onScroll();
    }
}

function setupQuickActionsFooterGuard(quickActions) {
    if (!quickActions || quickActions.dataset.footerGuard === "true") return;
    const footer = document.querySelector(".ccg-footer");
    if (!footer) return;

    let ticking = false;
    const updateFooterVisibility = () => {
        const footerRect = footer.getBoundingClientRect();
        const viewportHeight = window.innerHeight || document.documentElement.clientHeight || 0;
        // The previous lift moved the toolbar directly across the support
        // message sitting above the footer. Retire the toolbar near the footer
        // instead; the hero and website still expose the same actions.
        // The editorial support prompt sits above the footer rather than
        // inside it. Check its real link visibility instead of guessing the
        // height of intervening sections or pushing the bar over that prompt.
        const supportPromptVisible = Array.from(document.querySelectorAll('a[href$="/support.html"]'))
            .some(link => {
                const rect = link.getBoundingClientRect();
                return rect.bottom > 0 && rect.top < viewportHeight;
            });
        const approachingFooter = footerRect.top <= viewportHeight + 80 || supportPromptVisible;
        quickActions.classList.toggle("is-near-footer", approachingFooter);
        quickActions.style.removeProperty("--ccg-quick-actions-lift");
    };

    const onScroll = () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
            updateFooterVisibility();
            ticking = false;
        });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    updateFooterVisibility();
    quickActions.dataset.footerGuard = "true";
}

function handleQuickAction(action) {
    const videoSection = document.getElementById("game-video-section");
    const screenshotsSection = document.querySelector(".game-screenshots");
    const relatedSection = document.querySelector(".game-section--related");
    const ratingSection = document.querySelector(".game-hero");
    const shareBtn = document.querySelector("[data-ccg-share-btn]");
    const subscribeUrl = "https://www.youtube.com/@CheekyCommodoreGamer";
    const supportUrl = "https://www.paypal.com/donate/?hosted_button_id=LGG86ZV9P4YKL";

    switch (action) {
        case "video":
            smoothScrollTo(videoSection);
            break;
        case "share":
            if (shareBtn) {
                shareBtn.click();
            } else {
                smoothScrollTo(document.querySelector(".ccg-share"));
            }
            break;
        case "subscribe":
            window.open(subscribeUrl, "_blank", "noopener");
            break;
        case "support":
            window.open(supportUrl, "_blank", "noopener");
            break;
        default:
            smoothScrollTo(screenshotsSection || relatedSection || ratingSection);
            break;
    }
}

function initScreenshotModalEnhancements() {
    const modal = document.getElementById("ccgModal");
    if (!modal || modal.dataset.enhanced === "true") return;

    modal.addEventListener("touchstart", e => {
        if (!modal.classList.contains("open")) return;
        if (!e.touches || !e.touches.length) return;
        const touch = e.touches[0];
        CCG_MODAL_TOUCH_START = { x: touch.clientX, y: touch.clientY };
    }, { passive: true });

    modal.addEventListener("touchend", e => {
        if (!modal.classList.contains("open")) return;
        if (!CCG_MODAL_TOUCH_START || !e.changedTouches || !e.changedTouches.length) return;
        const touch = e.changedTouches[0];
        const deltaX = touch.clientX - CCG_MODAL_TOUCH_START.x;
        const deltaY = touch.clientY - CCG_MODAL_TOUCH_START.y;
        CCG_MODAL_TOUCH_START = null;
        if (Math.abs(deltaX) < 50 || Math.abs(deltaX) < Math.abs(deltaY)) return;
        if (deltaX > 0) {
            showPrevScreenshot();
        } else {
            showNextScreenshot();
        }
    }, { passive: true });

    modal.dataset.enhanced = "true";
}

/* ============================================================
   META
============================================================ */

function resolveSeoPublisher(game) {
    const publisher = resolveCreditValue(game, "publisher");
    if (publisher) return publisher;

    const developer = resolveCreditValue(game, "developer") || String(game?.developer || "").trim();
    return developer;
}

function buildSeoDescription(game, fallbackTitle) {
    const baseTitle = fallbackTitle || "This game";
    const year = String(game?.year || "").trim();
    const publisher = resolveSeoPublisher(game);

    const introParts = [];
    if (year) introParts.push(`${baseTitle} (${year})`);
    else introParts.push(baseTitle);
    if (publisher) introParts.push(`from ${publisher}`);

    const strippedDescription = String(game?.description || "")
        .replace(/<[^>]*>/g, "")
        .replace(/\s+/g, " ")
        .trim();

    const hook = strippedDescription
        ? strippedDescription.slice(0, 95)
        : "retro gameplay, screenshots, reviews and Commodore history.";

    const description = `${introParts.join(" ")} — ${hook}`;
    return description.slice(0, 160);
}

function updateMeta(game) {
    const gameTitle = resolveCanonicalGameTitle(game);
    const platform = String(game?.system || "Commodore 64").trim();
    const title = `${gameTitle} – ${platform} | Review, Screens & History`;
    document.title = title;

    const desc = buildSeoDescription(game, gameTitle);

    const metaDesc = document.querySelector("meta[name='description']");
    if (metaDesc) metaDesc.setAttribute("content", desc);

    const canonicalPath = resolvePrettyGameUrl(game);
    const canonicalUrl = canonicalPath
        ? new URL(canonicalPath, "https://www.cheekycommodoregamer.co.uk").toString()
        : "https://www.cheekycommodoregamer.co.uk/games/";

    const imagePath = String(game?.thumbnail || "").trim();
    const imageUrl = imagePath
        ? new URL(imagePath.replace(/^\/+/, ""), "https://www.cheekycommodoregamer.co.uk/").toString()
        : "";

    const canonicalLink = document.getElementById("game-canonical");
    if (canonicalLink) canonicalLink.setAttribute("href", canonicalUrl);

    setGameRobotsDirective(shouldNoindexCurrentGameRoute() ? "noindex,follow" : "index,follow");

    const ogTitle = document.getElementById("game-og-title");
    if (ogTitle) ogTitle.setAttribute("content", title);

    const ogDesc = document.getElementById("game-og-description");
    if (ogDesc) ogDesc.setAttribute("content", desc);

    const ogUrl = document.getElementById("game-og-url");
    if (ogUrl) ogUrl.setAttribute("content", canonicalUrl);

    const ogImage = document.getElementById("game-og-image");
    if (ogImage && imageUrl) ogImage.setAttribute("content", imageUrl);

    const twitterTitle = document.getElementById("game-twitter-title");
    if (twitterTitle) twitterTitle.setAttribute("content", title);

    const twitterDesc = document.getElementById("game-twitter-description");
    if (twitterDesc) twitterDesc.setAttribute("content", desc);

    const twitterImage = document.getElementById("game-twitter-image");
    if (twitterImage && imageUrl) twitterImage.setAttribute("content", imageUrl);

}

function buildAbsoluteGameUrl(path) {
    const cleaned = String(path || "").trim().replace(/^\/+/, "");
    if (!cleaned) return "";
    if (/^https?:\/\//i.test(cleaned)) return cleaned;
    return `https://www.cheekycommodoregamer.co.uk/${cleaned}`;
}

function normaliseSchemaValue(value) {
    if (Array.isArray(value)) {
        const items = value
            .map(item => String(item || "").trim())
            .filter(Boolean);
        return items.length ? items : undefined;
    }

    if (value && typeof value === "object") {
        Object.keys(value).forEach((key) => {
            const normalised = normaliseSchemaValue(value[key]);
            if (normalised === undefined) {
                delete value[key];
            } else {
                value[key] = normalised;
            }
        });
        return Object.keys(value).length ? value : undefined;
    }

    if (value === undefined || value === null) return undefined;

    const text = String(value).trim();
    return text ? text : undefined;
}

function injectGameSchema(game) {
    if (!game) return;

    // Canonical game routes already contain the authoritative generated JSON-LD
    // graph. Do not add a second runtime VideoGame/VideoObject graph on top of it.
    const staticGameGraph = document.querySelector(
        'script[type="application/ld+json"][data-ccg-schema="game-graph"]'
    );
    if (staticGameGraph) return;

    const existing = document.getElementById('ccg-schema');
    if (existing) existing.remove();

    const schema = {
        "@context": "https://schema.org",
        "@type": ["VideoGame", "CreativeWork"],
        "name": game.title,
        "url": `https://www.cheekycommodoregamer.co.uk/games/${game.slug}/`,
        "image": game.thumbnail
            ? buildAbsoluteGameUrl(game.thumbnail)
            : undefined,
        "datePublished": game.year ? String(game.year) : undefined,
        "genre": Array.isArray(game.genres) ? game.genres : [],
        "gamePlatform": game.system || "Commodore 64",
        "publisher": game.credits?.publisher || [],
        "author": game.credits?.musician || [],
        "description": game.description || "",
        "aggregateRating": game.ccg_rating
            ? {
                "@type": "AggregateRating",
                "ratingValue": String(game.ccg_rating),
                "bestRating": "10",
                "ratingCount": "1"
            }
            : undefined
    };

    Object.keys(schema).forEach((key) => {
        const normalised = normaliseSchemaValue(schema[key]);
        if (normalised === undefined) {
            delete schema[key];
        } else {
            schema[key] = normalised;
        }
    });

    const fallback = document.getElementById('ccg-schema-fallback');
    if (fallback) {
        fallback.type = 'application/ld+json';
        fallback.removeAttribute('data-schema-placeholder');
        fallback.textContent = JSON.stringify(schema);
        return;
    }

    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'ccg-schema';
    script.textContent = JSON.stringify(schema);

    document.head.appendChild(script);
}

function normaliseTokenValue(value) {
    return String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
}

function normaliseTokenList(value) {
    if (!value) return [];
    if (Array.isArray(value)) {
        return value.map(item => normaliseTokenValue(item)).filter(Boolean);
    }
    return String(value || "")
        .split(",")
        .map(item => normaliseTokenValue(item))
        .filter(Boolean);
}

function resolvePublisherCandidates(game) {
    const credits = (game?.credits && typeof game.credits === "object") ? game.credits : null;
    const candidates = [
        credits?.publisher,
        game?.publisher
    ];

    const combined = candidates.reduce((acc, value) => {
        normaliseTokenList(value).forEach(item => acc.add(item));
        return acc;
    }, new Set());

    return Array.from(combined);
}

function resolveDeveloperCandidates(game) {
    const credits = (game?.credits && typeof game.credits === "object") ? game.credits : null;
    const candidates = [
        credits?.developer,
        game?.developer
    ];

    const combined = candidates.reduce((acc, value) => {
        normaliseTokenList(value).forEach(item => acc.add(item));
        return acc;
    }, new Set());

    return Array.from(combined);
}

function resolveCollectionCandidates(game) {
    return resolveCollections(game).map(item => normaliseTokenValue(item)).filter(Boolean);
}

function resolveGenreCandidates(game) {
    return resolveGenres(game).map(item => normaliseTokenValue(item)).filter(Boolean);
}

function hasTokenMatch(source, target) {
    if (!source.length || !target.length) return false;
    const targetSet = new Set(target);
    return source.some(value => targetSet.has(value));
}

function resolvePrimaryGenre(game) {
    const genres = resolveGenres(game)
        .map(genre => String(genre || "").trim())
        .filter(Boolean);
    if (!genres.length) return "";
    const primary = genres.find(genre => genre.toLowerCase() !== "top picks") || genres[0];
    return String(primary || "").trim().toLowerCase();
}

function resolveYearValue(game) {
    const year = Number(String(game?.year || "").trim());
    return Number.isFinite(year) ? year : null;
}

function resolveRatingValue(game) {
    const ratingData = typeof window.ccgResolveRatingValue === "function"
        ? window.ccgResolveRatingValue(game?.ccg_rating)
        : { value: Number(game?.ccg_rating), isRated: Number.isFinite(Number(game?.ccg_rating)) };
    return ratingData?.isRated ? ratingData.value : null;
}

function createPopularityComparator() {
    // One cache per sort: catalogue records and scoring rules remain unchanged.
    // Avoid recomputing the same genre, rating and year for every comparison.
    const scores = new Map();
    const score = (game) => {
        if (!scores.has(game)) scores.set(game, getPopularityScore(game));
        return scores.get(game);
    };
    return (a, b) => {
        const scoreDiff = score(b) - score(a);
        if (scoreDiff !== 0) return scoreDiff;
        const titleA = String(a?.title || "").toLowerCase();
        const titleB = String(b?.title || "").toLowerCase();
        return titleA.localeCompare(titleB);
    };
}

function getPopularityScore(game) {
    const rating = resolveRatingValue(game);
    const year = resolveYearValue(game);
    const topPickBoost = hasTopPickGenre(game) ? 1 : 0;
    return (topPickBoost * 1000) + (rating ?? 0) * 10 + (year ?? 0) / 10;
}

function buildSuggestedGames(game, limit = 10) {
    const candidates = [];
    const seen = new Set();

    CCG_SINGLE_ALL_GAMES.forEach((candidate) => {
        if (!candidate || candidate.id === game?.id) return;
        if (seen.has(candidate.id)) return;
        seen.add(candidate.id);
        candidates.push(candidate);
    });

    const primaryGenre = resolvePrimaryGenre(game);
    const currentYear = resolveYearValue(game);
    const currentRating = resolveRatingValue(game);

    const suggestions = [];
    const used = new Set();

    const addMatches = (filter) => {
        if (suggestions.length >= limit) return;
        candidates
            .filter(filter)
            .sort(createPopularityComparator())
            .forEach((candidate) => {
                if (suggestions.length >= limit) return;
                if (used.has(candidate.id)) return;
                used.add(candidate.id);
                suggestions.push(candidate);
            });
    };

    if (primaryGenre) {
        addMatches(candidate => resolvePrimaryGenre(candidate) === primaryGenre);
    }

    if (currentYear !== null) {
        addMatches((candidate) => {
            const year = resolveYearValue(candidate);
            return year !== null && Math.abs(year - currentYear) <= 3;
        });
    }

    if (currentRating !== null) {
        addMatches((candidate) => {
            const rating = resolveRatingValue(candidate);
            return rating !== null && Math.abs(rating - currentRating) <= 1;
        });
    }

    addMatches(() => true);

    return suggestions.slice(0, limit);
}

/* ============================================================
   RELATED GAMES (SG-E5)
============================================================ */

function buildRelatedMatches(game, limit = 12) {
    const candidates = CCG_SINGLE_ALL_GAMES.filter(candidate => candidate && candidate.id !== game?.id);
    const used = new Set();
    const matches = [];

    const currentPublisher = normaliseTokenValue(resolveCreditValue(game, "publisher"));
    const currentGenre = resolvePrimaryGenre(game);

    const addGroup = (reason, filter) => {
        if (matches.length >= limit) return;
        candidates
            .filter(candidate => !used.has(candidate.id) && filter(candidate))
            .sort(createPopularityComparator())
            .forEach(candidate => {
                if (matches.length >= limit) return;
                used.add(candidate.id);
                matches.push({
                    game: candidate,
                    reason
                });
            });
    };

    if (currentPublisher) {
        addGroup("publisher", candidate => normaliseTokenValue(resolveCreditValue(candidate, "publisher")) === currentPublisher);
    }

    if (matches.length < limit && currentGenre) {
        addGroup("genre", candidate => resolvePrimaryGenre(candidate) === currentGenre);
    }

    return {
        items: matches.slice(0, limit),
        publisher: resolveCreditValue(game, "publisher"),
        genre: resolvePrimaryGenre(game)
    };
}

function resolveRelatedCopy(game, result) {
    const publisher = resolveCreditValue(game, "publisher");
    const genreLabel = result.genre
        ? result.genre.replace(/\b\w/g, char => char.toUpperCase())
        : "";
    const hasGenreMatches = Array.isArray(result?.items)
        && result.items.some(item => item?.reason === "genre");
    const genreQualifier = hasGenreMatches && genreLabel
        ? ` — or other ${genreLabel} titles`
        : "";

    return {
        kicker: "RELATED BY PUBLISHER + GENRE",
        title: publisher
            ? `More from ${publisher} & Similar Titles${genreQualifier}`
            : `More from this Publisher & Similar Titles${genreQualifier}`
    };
}

function renderRelatedCardMeta(relGame, reason, currentPublisher) {
    const meta = document.createElement("div");
    meta.className = "related-card__meta";

    const genre = resolvePrimaryGenre(relGame);
    if (genre) {
        const genreTag = document.createElement("span");
        genreTag.className = "related-card__tag";
        genreTag.textContent = genre.replace(/\b\w/g, char => char.toUpperCase());
        meta.appendChild(genreTag);
    }

    const platform = String(relGame?.system || "C64").trim();
    const year = resolveYearValue(relGame);
    if (platform || year) {
        const platformTag = document.createElement("span");
        platformTag.className = "related-card__tag";
        platformTag.textContent = [platform, year].filter(Boolean).join(" • ");
        meta.appendChild(platformTag);
    }

    const publisher = resolveCreditValue(relGame, "publisher");
    if (publisher && normaliseTokenValue(publisher) === normaliseTokenValue(currentPublisher)) {
        const publisherTag = document.createElement("span");
        publisherTag.className = "related-card__tag";
        publisherTag.textContent = publisher;
        meta.appendChild(publisherTag);
    }

    const reasonTag = document.createElement("span");
    reasonTag.className = "related-card__tag related-card__tag--reason";
    reasonTag.textContent = reason === "publisher" ? "Same Publisher" : "Same Genre";
    reasonTag.title = reason === "publisher"
        ? "Matched by exact publisher"
        : "Matched by genre fallback";
    meta.appendChild(reasonTag);

    return meta;
}

function resolveRelatedStep(scrollEl) {
    const firstCard = scrollEl.querySelector(".related-card");
    if (!firstCard) return Math.max(220, scrollEl.clientWidth * 0.8);
    const styles = window.getComputedStyle(scrollEl);
    const gap = parseFloat(styles.columnGap || styles.gap || "0") || 0;
    return Math.round(firstCard.getBoundingClientRect().width + gap);
}

function alignScrollToCard(scrollEl, direction) {
    const step = resolveRelatedStep(scrollEl);
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    const next = Math.max(0, Math.min(maxScroll, Math.round((scrollEl.scrollLeft + (direction * step)) / step) * step));
    scrollEl.scrollTo({ left: next, behavior: "smooth" });
}

function getRelatedCarouselParts() {
    const track = document.getElementById("relatedGamesTrack");
    const carousel = track ? track.closest(".related-carousel") : null;
    const prevBtn = carousel ? carousel.querySelector(".related-carousel__nav--prev") : null;
    const nextBtn = carousel ? carousel.querySelector(".related-carousel__nav--next") : null;
    const viewport = carousel ? carousel.querySelector(".related-carousel__viewport") : null;
    return { track, carousel, prevBtn, nextBtn, viewport };
}

function updateRelatedButtons(scrollEl, prevBtn, nextBtn) {
    const maxScroll = Math.max(0, scrollEl.scrollWidth - scrollEl.clientWidth);
    const atStart = scrollEl.scrollLeft <= 2;
    const atEnd = scrollEl.scrollLeft >= maxScroll - 2;

    prevBtn.disabled = atStart;
    nextBtn.disabled = atEnd;
    prevBtn.setAttribute("aria-disabled", String(atStart));
    nextBtn.setAttribute("aria-disabled", String(atEnd));
}

function bindRelatedCarousel() {
    const { track, prevBtn, nextBtn, viewport } = getRelatedCarouselParts();
    const scrollEl = viewport || track;
    if (!track || !scrollEl || !prevBtn || !nextBtn) return;
    if (track.dataset.carouselBound === "true") return;
    track.dataset.carouselBound = "true";

    const refresh = () => requestAnimationFrame(() => updateRelatedButtons(scrollEl, prevBtn, nextBtn));

    prevBtn.addEventListener("click", event => {
        event.preventDefault();
        alignScrollToCard(scrollEl, -1);
    });

    nextBtn.addEventListener("click", event => {
        event.preventDefault();
        alignScrollToCard(scrollEl, 1);
    });

    [prevBtn, nextBtn].forEach(button => {
        button.addEventListener("touchstart", event => {
            event.stopPropagation();
        }, { passive: true });
        button.addEventListener("dragstart", event => event.preventDefault());
    });

    scrollEl.addEventListener("scroll", refresh, { passive: true });
    window.addEventListener("resize", refresh);
}

function observeRelatedSection(section) {
    if (!section) return;
    if (!("IntersectionObserver" in window)) {
        initRelatedCarousel();
        return;
    }

    if (!CCG_RELATED_OBSERVER) {
        CCG_RELATED_OBSERVER = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                initRelatedCarousel();
                CCG_RELATED_OBSERVER.unobserve(entry.target);
            });
        }, { threshold: 0.2 });
    }

    CCG_RELATED_OBSERVER.observe(section);
}

function renderRelatedGames(game) {
    const container = document.getElementById("relatedGamesTrack");
    const section = document.querySelector(".game-section--related");
    const kicker = document.getElementById("relatedGamesKicker");
    const titleEl = document.getElementById("relatedGamesTitle");

    if (!container || !section) return;
    if (container.dataset.relatedFor === String(game?.id || "")) return;

    const isDesktop = window.matchMedia("(min-width: 1024px)").matches;
    const desiredCount = isDesktop ? 10 : 12;
    const result = buildRelatedMatches(game, desiredCount);
    const items = result.items;

    if (!items.length) {
        section.hidden = true;
        container.innerHTML = "";
        return;
    }

    container.innerHTML = "";

    const copy = resolveRelatedCopy(game, result);
    if (kicker) kicker.textContent = copy.kicker;
    if (titleEl) titleEl.textContent = copy.title;

    items.forEach(item => {
        const rel = item.game;
        const card = document.createElement("a");
        card.className = "related-card";
        card.href = resolvePrettyGameUrl(rel);
        card.setAttribute("aria-label", `View ${rel.title || "game"}`);

        const img = document.createElement("img");
        img.src = resolveGameThumb(rel.thumbnail || rel.thumb || rel.cover);
        img.alt = rel.title || "Game";
        img.loading = "lazy";
        img.decoding = "async";
        img.width = 320;
        img.height = 180;

        const title = document.createElement("span");
        title.className = "related-card__title";
        title.textContent = rel.title || "Unknown";

        card.appendChild(img);
        card.appendChild(title);
        card.appendChild(renderRelatedCardMeta(rel, item.reason, result.publisher));
        container.appendChild(card);
    });

    container.dataset.relatedFor = String(game?.id || "");
    section.hidden = false;
    bindRelatedCarousel();
    initRelatedCarousel();
    observeRelatedSection(section);
}

function initRelatedCarousel() {
    const { track, prevBtn, nextBtn, viewport } = getRelatedCarouselParts();
    const scrollEl = viewport || track;

    if (!track || !scrollEl || !prevBtn || !nextBtn) return;
    scrollEl.style.overflowX = "auto";
    scrollEl.style.overflowY = "hidden";
    scrollEl.style.scrollBehavior = "smooth";
    scrollEl.style.touchAction = "pan-x";
    scrollEl.style.webkitOverflowScrolling = "touch";

    const refreshButtons = () => requestAnimationFrame(() => updateRelatedButtons(scrollEl, prevBtn, nextBtn));

    track.querySelectorAll("img").forEach(img => {
        if (img.complete) return;
        img.addEventListener("load", refreshButtons, { once: true });
        img.addEventListener("error", refreshButtons, { once: true });
    });

    updateRelatedButtons(scrollEl, prevBtn, nextBtn);
}



/* ============================================================
   SCREENSHOT MODAL (SG-E3+)
============================================================ */

function openScreenshotModal(index) {
    const modal = document.getElementById("ccgModal");
    const frame = document.getElementById("ccgModalFrame");

    if (!modal || !frame) return;

    const src = CCG_SCREENSHOTS[index];
    if (!src) return;

    CCG_SCREENSHOT_INDEX = index;
    frame.src = src;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    attachModalKeyboardControls();
    updateModalCounter();
}

function closeScreenshotModal() {
    const modal = document.getElementById("ccgModal");
    const frame = document.getElementById("ccgModalFrame");
    const counter = document.querySelector("[data-ccg-modal-counter]");
    const box3dImage = modal?.querySelector("[data-ccg-box3d-modal-image]");

    if (!modal || !frame) return;

    modal.classList.remove("open");
    modal.classList.remove("ccg-modal--box3d");
    modal.setAttribute("aria-hidden", "true");
    frame.src = "";
    frame.hidden = false;
    if (box3dImage) {
        box3dImage.hidden = true;
        box3dImage.removeAttribute("src");
    }
    if (counter) counter.hidden = true;
    detachModalKeyboardControls();
}

function showNextScreenshot() {
    if (!CCG_SCREENSHOTS.length) return;
    CCG_SCREENSHOT_INDEX = (CCG_SCREENSHOT_INDEX + 1) % CCG_SCREENSHOTS.length;
    openScreenshotModal(CCG_SCREENSHOT_INDEX);
}

function showPrevScreenshot() {
    if (!CCG_SCREENSHOTS.length) return;
    CCG_SCREENSHOT_INDEX =
        (CCG_SCREENSHOT_INDEX - 1 + CCG_SCREENSHOTS.length) % CCG_SCREENSHOTS.length;
    openScreenshotModal(CCG_SCREENSHOT_INDEX);
}

function updateModalCounter() {
    const counter = document.querySelector("[data-ccg-modal-counter]");
    if (!counter || !CCG_SCREENSHOTS.length) return;
    counter.textContent = `${CCG_SCREENSHOT_INDEX + 1} / ${CCG_SCREENSHOTS.length}`;
    counter.hidden = false;
}

function attachModalKeyboardControls() {
    if (CCG_MODAL_KEY_HANDLER) return;
    CCG_MODAL_KEY_HANDLER = (event) => {
        // ADMIN INPUT SAFETY LOCK — DO NOT REMOVE
        // Prevents quiz/hotkey logic from blocking form typing
        const tag = event.target?.tagName?.toLowerCase();
        const isEditable = tag === "input" || tag === "textarea" || event.target?.isContentEditable === true;
        if (isEditable) return;

        if (event.key === "Escape") {
            closeScreenshotModal();
            return;
        }
        if (event.key === "ArrowRight") {
            showNextScreenshot();
        }
        if (event.key === "ArrowLeft") {
            showPrevScreenshot();
        }
    };
    document.addEventListener("keydown", CCG_MODAL_KEY_HANDLER);
}

function detachModalKeyboardControls() {
    if (!CCG_MODAL_KEY_HANDLER) return;
    document.removeEventListener("keydown", CCG_MODAL_KEY_HANDLER);
    CCG_MODAL_KEY_HANDLER = null;
}

/* ============================================================
   NOT FOUND
============================================================ */

function renderGameNotFound(gameId, slug) {
    if (!resolved) return;

    setGameRobotsDirective("noindex,follow");
    const canonicalLink = document.getElementById("game-canonical");
    if (canonicalLink) canonicalLink.setAttribute("href", "https://www.cheekycommodoregamer.co.uk/404.html");
    document.title = "Game not found | Cheeky Commodore Gamer";
    const hero = document.querySelector(".game-hero");
    if (hero) hero.style.display = "none";

    const section = document.getElementById("gameNotFound");
    if (section) {
        section.hidden = false;
        section.style.display = "block";
        const idEl = document.getElementById("notFoundId");
        if (idEl) {
            const fallback = slug || gameId || "Unknown";
            idEl.textContent = fallback;
        }
    } else {
        console.warn("[CCG SINGLE] Game not found panel is missing.");
    }
}

/* ============================================================
   EVENT LISTENERS
============================================================ */

bindDedicatedBoxDialog();

document.querySelector("#ccgModal .ccg-modal-close")
    ?.addEventListener("click", closeScreenshotModal);

document.querySelector(".ccg-modal-nav--next")
    ?.addEventListener("click", showNextScreenshot);

document.querySelector(".ccg-modal-nav--prev")
    ?.addEventListener("click", showPrevScreenshot);

// Close modal on background click
const screenshotModal = document.getElementById("ccgModal");
if (screenshotModal) {
    screenshotModal.addEventListener("click", e => {
        if (e.target === screenshotModal) closeScreenshotModal();
    });
}
