(function () {
  // Music hub and composer profiles do not use the normal analytics bootstrap.
  // Bind the browser-menu guard at once; load the existing rights-aware notice
  // separately without changing page flow or composer layout.
  try {
    if (typeof window !== 'undefined' && typeof document !== 'undefined' &&
        String(window.location && window.location.pathname || '').indexOf('/music/') === 0 &&
        typeof document.addEventListener === 'function') {
      document.addEventListener('contextmenu', function (event) {
        if (!event.target || !event.target.closest ||
            !event.target.closest('[data-ccg-allow-contextmenu]')) {
          event.preventDefault();
        }
      }, { capture: true });
      if (document.head && typeof document.createElement === 'function') {
        var noticeCss = document.createElement('link');
        noticeCss.rel = 'stylesheet';
        noticeCss.href = '/resources/css/ccg-copyright-notice.css';
        document.head.appendChild(noticeCss);
        var noticeJs = document.createElement('script');
        noticeJs.src = '/js/ccg-copyright-notice.js';
        noticeJs.async = true;
        document.head.appendChild(noticeJs);
      }
    }
  } catch (_copyrightError) {
    // Composer content must remain available if optional protection cannot load.
  }

  const PROFILE_DATA = {
    "allister-brimble": { name: "Allister Brimble", slug: "allister-brimble", bio: "Allister Brimble is a British game composer known for work on home computers and 16-bit platforms, including projects on Commodore systems and beyond." },
    "barry-leitch": { name: "Barry Leitch", slug: "barry-leitch", bio: "Barry Leitch is a game composer associated with Amiga-era releases and later soundtrack work across multiple platforms." },
    "ben-daglish": { name: "Ben Daglish", slug: "ben-daglish", born: "1966-07-31", birthplace: "London, England", bio: "Ben Daglish was an English composer and musician whose work became a major part of 1980s home-computer gaming. He is best known for C64 scores including The Last Ninja, Krakout and Deflektor, and he also wrote music for Amiga releases." },
    "chris-huelsbeck": { name: "Chris Hülsbeck", slug: "chris-huelsbeck", aliases: ["Chris Hulsbeck"], born: "1968-03-02", birthplace: "Kassel, Germany", bio: "Chris Hülsbeck is a German game composer known for European home-computer soundtracks including The Great Giana Sisters and the Turrican series across C64 and Amiga eras." },
    "dave-thomas": { name: "Dave Thomas", slug: "dave-thomas", bio: "Dave Thomas is credited on Commodore 64 game soundtracks in the archive catalogue." },
    "david-dunn": { name: "Julie Dunn", slug: "david-dunn", aliases: ["David Dunn"], born: "1949-06-16", bio: "Julie Dunn is an English former composer, sound designer and programmer whose Commodore 64 work includes Chiller, Finders Keepers, High Noon, The Trap Door and music programming and arrangement for Elite. Her original 1980s game credits appeared under the name David Dunn." },
    "david-whittaker": { name: "David Whittaker", slug: "david-whittaker", born: "1957-04-24", birthplace: "Bury, Lancashire, England", bio: "David Whittaker is an English video-game composer whose music spans major home-computer formats from the 1980s and early 1990s, including notable C64 and Amiga work." },
    "fred-gray": { name: "Fred Gray", slug: "fred-gray", bio: "Fred Gray is an English game composer known for Commodore 64 and Amiga-era music, with credits including Shadowfire and Mutants." },
    "jeroen-tel": { name: "Jeroen Tel", slug: "jeroen-tel", born: "1972-05-19", birthplace: "Eindhoven, Netherlands", bio: "Jeroen Tel is a Dutch composer known for late-1980s and early-1990s computer game music, including C64 and Amiga releases and his work with Maniacs of Noise." },
    "jonathan-dunn": { name: "Jonathan Dunn", slug: "jonathan-dunn", bio: "Jonathan Dunn is known for distinctive Commodore 64 music and sound design, including well-known Ocean Software-era credits." },
    "keith-tinman": { name: "Keith Tinman", slug: "keith-tinman", bio: "Keith Tinman is credited on classic C64 game music releases in this archive." },
    "mark-cooksey": { name: "Mark Cooksey", slug: "mark-cooksey", bio: "Mark Cooksey is a British composer known for C64 and Amiga game themes in the late 1980s and early 1990s." },
    "martin-galway": { name: "Martin Galway", slug: "martin-galway", born: "1966-01-03", birthplace: "Belfast, Northern Ireland", bio: "Martin Galway is a British composer strongly associated with Commodore 64 game music, particularly Ocean-era scores and loader tracks." },
    "matt-furniss": { name: "Matt Furniss", slug: "matt-furniss", bio: "Matt Furniss is an English composer known for prolific game music work spanning C64, Amiga, and later console generations." },
    "matt-gray": { name: "Matt Gray", slug: "matt-gray", born: "1970-05", birthplace: "Kent, England", bio: "Matt Gray is a British producer and composer known for Commodore 64 music, especially his soundtrack work on Last Ninja 2." },
    "neil-brennan": { name: "Neil Brennan", slug: "neil-brennan", bio: "Neil Brennan is credited on Commodore 64 game music releases represented in the archive." },
    "paul-hodgson": { name: "Paul Hodgson", slug: "paul-hodgson", bio: "Paul Hodgson is credited on C64-era game soundtracks in this collection." },
    "richard-joseph": { name: "Richard Joseph", slug: "richard-joseph", bio: "Richard Joseph was a British game composer and audio director known for C64 and Amiga-era scores." },
    "rob-hubbard": { name: "Rob Hubbard", slug: "rob-hubbard", born: "1955", birthplace: "Kingston upon Hull, England", bio: "Rob Hubbard is a British composer and programmer best known for influential Commodore 64 game music in the 1980s, including Commando, Monty on the Run, and International Karate." },
    "russell-lieblich": { name: "Russell Lieblich", slug: "russell-lieblich", bio: "Russell Lieblich is known for SID music work on the Commodore 64, including his score for Mutants." }
  };

  const ARCHIVE_DIRECTORY_CSS = "/resources/css/ccg-archive-directory.css";

  function enableArchiveDirectory() {
    if (!document.querySelector('link[href="' + ARCHIVE_DIRECTORY_CSS + '"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = ARCHIVE_DIRECTORY_CSS;
      link.dataset.ccgArchiveDirectoryStyle = "true";
      document.head.appendChild(link);
    }

    const pageId = String(document.documentElement.getAttribute("data-ccg-page") || "").toLowerCase();
    document.body.dataset.ccgDirectory = pageId.startsWith("music-hub") ? "music-index" : "music-record";
  }

  const ASSET_EXISTS_CACHE = new Map();
  const COMPOSER_IMAGE_CACHE = new Map();
  const DEDICATED_COMPOSER_SLUGS = new Set(Object.keys(PROFILE_DATA));
  const FEATURED_COMPOSER_URLS = {
    "allister brimble": "/music/allister-brimble/",
    "barry leitch": "/music/barry-leitch/",
    "ben daglish": "/music/ben-daglish/",
    "chris hulsbeck": "/music/chris-huelsbeck/",
    "david whittaker": "/music/david-whittaker/",
    "fred gray": "/music/fred-gray/",
    "martin galway": "/music/martin-galway/",
    "rob hubbard": "/music/rob-hubbard/",
    "steve turner": "/music/steve-turner/"
  };
  const FEATURED_PRIORITY = Object.keys(FEATURED_COMPOSER_URLS);
  const ESSENTIAL_TRACKS = {
    "allister brimble": "danny-sullivans-indy-heat",
    "barry leitch": "lotus-turbo-challenge-2",
    "ben daglish": "the-last-ninja",
    "chris hülsbeck": "x-out",
    "chris hulsbeck": "x-out",
    "david whittaker": "lazy-jones",
    "fred gray": "robin-of-the-wood",
    "martin galway": "wizball",
    "rob hubbard": "master-of-magic",
    "russell lieblich": "ghostbusters",
    "jeroen tel": "cybernoid",
    "jonathan dunn": "platoon",
    "keith tinman": "heartland",
    "mark cooksey": "airwolf",
    "matt furniss": "escape-from-the-planet-of-the-robot-monsters",
    "neil brennan": "fist-2-the-legend-continues",
    "richard joseph": "cannon-fodder"
  };

  function normalizeComposerKey(value) {
    if (typeof window.normalizeComposerName === "function") {
      return window.normalizeComposerName(value);
    }

    return String(value || "")
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  // Catalogue credits are editable: escape values before inserting HTML templates.
  function escapeComposerMarkup(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function getCanonicalComposerName(value) {
    if (typeof window.getCanonicalComposer === "function") {
      return window.getCanonicalComposer(value);
    }

    return String(value || "").trim();
  }

  function slugifyName(value) {
    return normalizeComposerKey(getCanonicalComposerName(value))
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  }

  function normaliseName(value) {
    return normalizeComposerKey(value);
  }


function compareComposerDisplayNames(a, b) {
  if (typeof window.compareComposerNames === "function") {
    return window.compareComposerNames(a, b);
  }
  return normaliseName(a).localeCompare(normaliseName(b));
}

function composerSortLetter(name) {
  if (typeof window.getComposerSortLetter === "function") {
    return window.getComposerSortLetter(name);
  }
  const normalized = normaliseName(name);
  const parts = normalized.split(/\s+/).filter(Boolean);
  const candidate = parts.length > 1 ? parts[parts.length - 1] : normalized;
  const first = candidate.charAt(0).toUpperCase();
  return /^[A-Z]$/.test(first) ? first : "#";
}


  function toComposerList(value) {
    if (Array.isArray(value)) {
      return value;
    }
    if (typeof value === "string" && value.trim()) {
      return [value];
    }
    return [];
  }

  function getComposerNamesFromGame(game) {
    if (!game || typeof game !== "object") {
      return [];
    }

    const credits = game.credits && typeof game.credits === "object" ? game.credits : null;
    const fromCredits = toComposerList(credits?.musician);
    const fromMusicBy = toComposerList(game.musicBy);
    const fromComposers = toComposerList(game.composers);
    const fromComposer = toComposerList(game.composer);
    const fromLegacyMusicNames = Array.isArray(game.music)
      ? game.music.filter((item) => typeof item === "string" && /[a-zA-Z]/.test(item) && !/\.(mp3|ogg|wav|flac|sid|mod|xm|s3m)$/i.test(item))
      : [];

    return [...fromCredits, ...fromMusicBy, ...fromComposers, ...fromComposer, ...fromLegacyMusicNames]
      .map((name) => getCanonicalComposerName(name))
      .filter(Boolean);
  }

  function buildComposerIndex(games) {
    const composers = {};

    games.forEach((game) => {
      const names = getComposerNamesFromGame(game);
      names.forEach((name) => {
        const normalized = normalizeComposerKey(name);
        const canonical = getCanonicalComposerName(name);

        if (!normalized || /\.(mp3|ogg|wav|flac)$/i.test(canonical)) {
          return;
        }

        if (!composers[normalized]) {
          composers[normalized] = {
            name: canonical,
            slug: slugifyName(canonical),
            games: []
          };
        }

        composers[normalized].games.push(game);
        composers[normalized].games = [
          ...new Map(
            composers[normalized].games.map((g) => [g.slug, g])
          ).values()
        ];
      });
    });

    return composers;
  }

  function createComposerRegistry(games) {
    const composersFromGames = buildComposerIndex(games);
    const composerMap = new Map();
    const profileKeyToSlug = new Map();

    Object.values(PROFILE_DATA).forEach((profile) => {
      const composer = {
        ...profile,
        slug: profile.slug || slugifyName(profile.name),
        aliases: Array.isArray(profile.aliases) ? profile.aliases : [],
        games: []
      };
      composerMap.set(composer.slug, composer);
      profileKeyToSlug.set(normaliseName(composer.name), composer.slug);
      composer.aliases.forEach((alias) => profileKeyToSlug.set(normaliseName(alias), composer.slug));
    });

    Object.values(composersFromGames).forEach((entry) => {
      const normalizedName = normaliseName(entry.name);
      const slug = profileKeyToSlug.get(normalizedName) || slugifyName(entry.slug || entry.name);
      const existing = composerMap.get(slug);
      if (existing) {
        existing.games = entry.games;
        if (!existing.name) {
          existing.name = entry.name;
        }
      } else {
        composerMap.set(slug, {
          name: entry.name,
          slug,
          aliases: [],
          games: entry.games
        });
      }
    });

    const composers = Array.from(composerMap.values()).sort((a, b) =>
      compareComposerDisplayNames(a.name, b.name)
    );

    const byKey = new Map();
    const bySlug = new Map();

    composers.forEach((composer) => {
      bySlug.set(composer.slug, composer);
      byKey.set(normaliseName(composer.name), composer);
      composer.aliases.forEach((alias) => byKey.set(normaliseName(alias), composer));
    });

    return { composers, byKey, bySlug };
  }

  function resolveSiteRoot() {
    const root = (typeof window !== "undefined" && typeof window.ccgGetSiteRoot === "function")
      ? window.ccgGetSiteRoot()
      : "/";
    return root.endsWith("/") ? root : `${root}/`;
  }

  function getGameUrl(slug) {
    return `${resolveSiteRoot()}games/${slug}/`;
  }

  function getFallbackComposerUrl(name) {
    const params = new URLSearchParams();
    params.set("name", name);
    return `${resolveSiteRoot()}music/composer.html?${params.toString()}`;
  }

  function getFeaturedComposerUrl(name) {
    const featuredPath = FEATURED_COMPOSER_URLS[normaliseName(name)];
    if (!featuredPath) {
      return "";
    }

    const siteRoot = resolveSiteRoot().replace(/\/$/, "");
    return `${siteRoot}${featuredPath}`;
  }

  function getComposerUrl(composerOrSlug, composerName, options = {}) {
    const knownComposer = typeof composerOrSlug === "object" && composerOrSlug;
    const slug = knownComposer
      ? slugifyName(composerOrSlug.slug || composerOrSlug.name)
      : slugifyName(composerOrSlug);
    const name = knownComposer
      ? String(composerOrSlug.name || composerName || "").trim()
      : String(composerName || "").trim();
    const { allowDedicated = false } = options;
    const featuredUrl = getFeaturedComposerUrl(name || composerName || composerOrSlug || slug);

    if (featuredUrl) {
      return featuredUrl;
    }

    if (slug && (knownComposer || allowDedicated || DEDICATED_COMPOSER_SLUGS.has(slug))) {
      return `${resolveSiteRoot()}music/${slug}/`;
    }

    return getFallbackComposerUrl(name || composerName || composerOrSlug || slug);
  }

  function getComposerImageCandidates(slug) {
    const base = `/resources/images/composers/${slug}`;
    return [`${base}.jpg`, `${base}.jpeg`, `${base}.png`, `${base}.webp`];
  }

  function resolveThumbnailPath(game) {
    const raw = String(game?.thumbnail || game?.thumb || game?.cover || "").trim();
    if (!raw) {
      return "";
    }

    const cleaned = raw
      .replace(/^\/+/, "")
      .replace(/^resources\/images\/thumbnails\/all\//, "")
      .replace(/^resources\/images\/thumbnails\//, "")
      .replace(/^resources\/images\//, "");

    if (!cleaned) {
      return "";
    }

    return `/resources/images/thumbnails/all/${cleaned}`;
  }

  function getPlatformLabel(systems) {
    const values = Array.from(systems || [])
      .map((value) => String(value || "").trim().toUpperCase())
      .filter(Boolean);

    const hasC64 = values.some((value) => value.includes("C64") || value.includes("COMMODORE 64"));
    const hasAmiga = values.some((value) => value.includes("AMIGA"));

    const labels = [];
    if (hasAmiga) labels.push("AMIGA");
    if (hasC64) labels.push("C64");

    return labels.length ? labels.join(" / ") : "";
  }

  async function assetExists(path) {
    if (!path) {
      return false;
    }
    if (ASSET_EXISTS_CACHE.has(path)) {
      return ASSET_EXISTS_CACHE.get(path);
    }

    const request = fetch(path, { method: "HEAD", cache: "force-cache" })
      .then((response) => response.ok)
      .catch(() => false);

    ASSET_EXISTS_CACHE.set(path, request);
    const exists = await request;
    ASSET_EXISTS_CACHE.set(path, exists);
    return exists;
  }

  async function getComposerImagePath(slug) {
    if (COMPOSER_IMAGE_CACHE.has(slug)) {
      return COMPOSER_IMAGE_CACHE.get(slug);
    }

    for (const candidate of getComposerImageCandidates(slug)) {
      if (await assetExists(candidate)) {
        COMPOSER_IMAGE_CACHE.set(slug, candidate);
        return candidate;
      }
    }

    COMPOSER_IMAGE_CACHE.set(slug, "");
    return "";
  }

  async function resolveGameMusicUrl(slug) {
    const resolver = window.CCGMusic && typeof window.CCGMusic.resolveGameMusicUrl === "function"
      ? window.CCGMusic.resolveGameMusicUrl
      : async () => "";
    return resolver(slug);
  }

  function collectComposerStats(registry) {
    const stats = new Map();

    registry.composers.forEach((composer) => {
      const systems = new Set();
      composer.games.forEach((game) => {
        const systemLabel = String(game.system || "").trim().toUpperCase();
        if (systemLabel) {
          systems.add(systemLabel);
        }
      });

      stats.set(composer.slug, {
        games: [...composer.games],
        systems
      });
    });

    return stats;
  }

  function buildFeaturedSet(imageLookups, stats) {
    const existingFeatured = imageLookups.filter((item) => Boolean(item.imagePath)).slice(0, 6);
    const priorityFeatured = FEATURED_PRIORITY
      .map((priorityName) => imageLookups.find((item) => normaliseName(item.composer.name) === priorityName))
      .filter(Boolean);

    const featuredMap = new Map();
    [...existingFeatured, ...priorityFeatured].forEach((item) => {
      featuredMap.set(normaliseName(item.composer.name), item);
    });

    const extendedFeatured = imageLookups.filter((item) => {
      const bucket = stats.get(item.composer.slug);
      const trackCount = bucket ? bucket.games.length : 0;
      return Boolean(item.imagePath) && trackCount >= 5;
    });

    extendedFeatured.forEach((item) => {
      const key = normaliseName(item.composer.name);
      if (!featuredMap.has(key)) {
        featuredMap.set(key, item);
      }
    });

    return Array.from(featuredMap.values());
  }

  function hasCompleteStaticMusicHub() {
    const pageId = String(document.documentElement.getAttribute("data-ccg-page") || "").toLowerCase();
    if (pageId !== "music-hub") return false;

    const featuredGrid = document.querySelector(
      '.composer-grid-featured[data-static-composer-fallback="true"]'
    );
    const accordion = document.querySelector(
      '#composer-discovery-accordion[data-static-composer-fallback="true"]'
    );
    if (!featuredGrid || !accordion) return false;

    const statsText = String(document.getElementById("music-hub-stats")?.textContent || "");
    const expectedComposerCount = Number.parseInt(statsText.match(/\d+/)?.[0] || "0", 10);
    const staticChipCount = accordion.querySelectorAll(".ccg-composer-chip").length;
    const staticGroupCount = accordion.querySelectorAll(".composer-accordion__group").length;

    return expectedComposerCount > 0
      && staticChipCount >= expectedComposerCount
      && staticGroupCount > 0
      && featuredGrid.querySelectorAll(".composer-card--featured").length > 0;
  }

  function getSortedComposers(registry) {
    return [...registry.composers].sort((a, b) => compareComposerDisplayNames(a.name, b.name));
  }

  function cardMarkup(composer, imagePath, stats, compact) {
    const bucket = stats.get(composer.slug);
    const trackCount = bucket ? bucket.games.length : 0;
    const systemLabel = getPlatformLabel(bucket && bucket.systems);
    const cardClass = compact ? "composer-card composer-card--compact" : "composer-card composer-card--featured";

    const cardImagePath = imagePath.replace("/resources/images/composers/", "/resources/images/composers/hub/");

    return `
      <a href="${escapeComposerMarkup(getComposerUrl(composer, composer.name, { allowDedicated: !compact }))}" class="${cardClass}" data-slug="${escapeComposerMarkup(composer.slug)}">
        ${compact ? "" : `<div class="composer-thumb"><img src="${escapeComposerMarkup(cardImagePath)}" alt="${escapeComposerMarkup(composer.name)}" loading="lazy" decoding="async" fetchpriority="low" width="400" height="400"></div>`}
        <div class="composer-info">
          <h3>${escapeComposerMarkup(composer.name)}</h3>
          <p class="composer-platform">${escapeComposerMarkup(systemLabel)}</p>
          <p class="composer-count">${trackCount} Tracks</p>
        </div>
      </a>
    `;
  }

  function renderHubAccordion(allComposers, stats) {
    const searchInput = document.getElementById("composer-discovery-search");
    const accordion = document.getElementById("composer-discovery-accordion");
    if (!searchInput || !accordion) {
      return;
    }

    const groups = new Map();
    allComposers.forEach((composer) => {
      const key = composerSortLetter(composer.name);
      if (!groups.has(key)) {
        groups.set(key, []);
      }
      groups.get(key).push(composer);
    });

    const orderedLetters = ["#", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("")]
      .filter((letter) => groups.has(letter));

    let openSet = new Set();

    const draw = () => {
      // The shared Music Hub handler owns letter clicks. Read its persisted
      // group state before rebuilding filtered search results.
      const existingGroups = Array.from(accordion.querySelectorAll(".composer-accordion__group"));
      existingGroups.forEach((group) => {
        const letter = group.getAttribute("data-letter") || "";
        if (group.dataset.ccgUserOpen === "true") {
          openSet.add(letter);
        } else {
          openSet.delete(letter);
        }
      });
      const query = normaliseName(searchInput.value);
      const hasQuery = query.length > 0;

      const sections = orderedLetters.map((letter) => {
        const matches = groups.get(letter).filter((composer) =>
          [composer.name, ...(Array.isArray(composer.aliases) ? composer.aliases : [])]
            .some((value) => normaliseName(value).includes(query))
        );
        if (!matches.length) {
          return "";
        }

        const shouldOpen = hasQuery || openSet.has(letter);
        const chips = matches
          .map((composer) => `<a class="ccg-btn ccg-btn--secondary ccg-composer-chip" href="${escapeComposerMarkup(getComposerUrl(composer, composer.name))}">${escapeComposerMarkup(composer.name)}<span>${stats.get(composer.slug)?.games.length || 0}</span></a>`)
          .join("");

        return `
          <section class="composer-accordion__group ${shouldOpen ? "is-open" : ""}" data-letter="${letter}" data-ccg-user-open="${openSet.has(letter) ? "true" : "false"}">
            <button class="composer-accordion__header" type="button" aria-expanded="${shouldOpen ? "true" : "false"}">
              <span class="composer-accordion__letter">${letter}</span>
              <span class="composer-accordion__count">${matches.length}</span>
            </button>
            <div class="composer-accordion__body" ${shouldOpen ? "" : "hidden"}>
              <div class="ccg-composer-chip-list">${chips}</div>
            </div>
          </section>
        `;
      });

      accordion.innerHTML = sections.filter(Boolean).join("") || "<p class='composer-accordion__empty'>No composers match this search.</p>";

      // Shared delegated handler retains the focused button and updates
      // data-ccg-user-open; do not register a second click listener.
      window.CCGMusicHubOmega?.refreshAccordion?.();
    };

    searchInput.addEventListener("input", draw);
    draw();
  }

  async function renderHubCards(composers, stats) {
    // The generated Music Hub page carries a complete static archive for
    // first paint. Keep that authoritative fallback intact when it is
    // complete; generated/partial variants still use the dynamic renderer.
    if (hasCompleteStaticMusicHub()) return;

    const containerFeatured = document.querySelector(".composer-grid-featured, .composer-grid-featured-omega");
    if (!containerFeatured) {
      return;
    }

    containerFeatured.classList.add("composer-grid-featured-omega");

    const composerList = Object.values(composers).sort((a, b) =>
      compareComposerDisplayNames(a.name, b.name)
    );
    const imageLookups = await Promise.all(
      composerList.map(async (composer) => ({ composer, imagePath: await getComposerImagePath(composer.slug) }))
    );

    const featured = buildFeaturedSet(imageLookups, stats);
    // Keep the first scroll responsive: show four fully rendered featured cards
    // initially, without discarding any other featured composer or A-Z links.
    const initialFeatured = featured.slice(0, 4);
    const remainingFeatured = featured.slice(initialFeatured.length);
    containerFeatured.innerHTML = initialFeatured
      .map(({ composer, imagePath }) => cardMarkup(composer, imagePath, stats, false))
      .join("");

    if (remainingFeatured.length) {
      const showMore = document.createElement("button");
      showMore.type = "button";
      showMore.className = "ccg-btn ccg-btn--secondary composer-featured-more";
      showMore.textContent = `Show ${remainingFeatured.length} more featured composers`;
      containerFeatured.appendChild(showMore);
      showMore.addEventListener("click", () => {
        showMore.insertAdjacentHTML("beforebegin", remainingFeatured
          .map(({ composer, imagePath }) => cardMarkup(composer, imagePath, stats, false))
          .join(""));
        const firstNewCard = containerFeatured.querySelectorAll(".composer-card--featured")[initialFeatured.length];
        showMore.remove();
        firstNewCard?.focus({ preventScroll: true });
      }, { once: true });
    }

    // The page ready boundary must mean the initial portrait raster work is
    // complete. decode() honours the async image contract above and prevents
    // the first real wheel gesture from becoming the decode trigger.
    await Promise.all(Array.from(containerFeatured.querySelectorAll(".composer-card--featured img"))
      .map((image) => typeof image.decode === "function" ? image.decode().catch(() => {}) : Promise.resolve()));

    renderHubAccordion(composerList, stats);

    const totalsLabel = document.getElementById("music-hub-stats");
    if (totalsLabel) {
      const totalTracks = Array.from(stats.values()).reduce((sum, bucket) => sum + bucket.games.length, 0);
      totalsLabel.textContent = `${composerList.length} composers • ${totalTracks} linked game credits`;
    }
  }

  async function renderComposerProfile(composer, bucket) {
    const content = document.getElementById("composer-content");
    if (!content) {
      return;
    }

    const systemLabel = getPlatformLabel(bucket.systems);
    const gameCount = bucket.games.length;
    const researchedProfile = content.querySelector('[data-ccg-research-profile="true"]');
    if (researchedProfile) {
      // An existing first-paint portrait needs no asynchronous file discovery.
      // Keep the same fallback for profiles without an initial image.
      const imagePath = researchedProfile.querySelector(".ccg-composer-profile__image")
        ? "" : await getComposerImagePath(composer.slug);
      if (imagePath && !researchedProfile.querySelector(".ccg-composer-profile__image")) {
        const image = document.createElement("img");
        image.src = imagePath;
        image.alt = composer.name;
        image.className = "ccg-composer-profile__image";
        image.loading = "lazy";
        researchedProfile.classList.remove("ccg-composer-profile--text-only");
        researchedProfile.insertAdjacentElement("afterbegin", image);
      }

      const subtitle = document.querySelector(".ccg-composer-subtitle");
      if (subtitle) {
        subtitle.textContent = systemLabel
          ? `${gameCount} linked game credits across ${systemLabel}`
          : `${gameCount} linked game credits`;
      }
      return;
    }

    const imagePath = await getComposerImagePath(composer.slug);

    content.innerHTML = `
      <article class="ccg-composer-profile ${imagePath ? "" : "ccg-composer-profile--text-only"}">
        ${imagePath ? `<img src="${escapeComposerMarkup(imagePath)}" alt="${escapeComposerMarkup(composer.name)}" class="ccg-composer-profile__image" loading="lazy">` : ""}
        <div>
          <h2 class="ccg-composer-profile__title">${escapeComposerMarkup(composer.name)}</h2>
          ${systemLabel ? `<p class="ccg-composer-profile__platform">${escapeComposerMarkup(systemLabel)}</p>` : ""}
          <p class="ccg-composer-profile__facts">${gameCount} linked game credits</p>
          ${composer.born ? `<p class="ccg-composer-profile__factline"><strong>Born:</strong> ${escapeComposerMarkup(composer.born)}</p>` : ""}
          ${composer.birthplace ? `<p class="ccg-composer-profile__factline"><strong>Birthplace:</strong> ${escapeComposerMarkup(composer.birthplace)}</p>` : ""}
          ${composer.bio ? `<p class="ccg-composer-profile__bio">${escapeComposerMarkup(composer.bio)}</p>` : ""}
        </div>
      </article>
    `;

    const subtitle = document.querySelector(".ccg-composer-subtitle");
    if (subtitle) {
      subtitle.textContent = systemLabel
        ? `${gameCount} linked game credits across ${systemLabel}`
        : `${gameCount} linked game credits`;
    }
  }

  async function createEssentialTrack(bucket, composerName) {
    const key = composerName.toLowerCase();
    const slug = ESSENTIAL_TRACKS[key];

    if (!slug || !window.CCGSharedMusicPlayer || typeof window.CCGSharedMusicPlayer.createAudioPlayer !== "function") {
      return null;
    }

    const musicSrc = await resolveGameMusicUrl(slug);
    if (!musicSrc) {
      return null;
    }

    const matchedGame = Array.isArray(bucket?.games)
      ? bucket.games.find((game) => game?.slug === slug)
      : null;
    const displayTitle = matchedGame?.title || slug.replace(/-/g, " ");
    const displayMeta = [matchedGame?.year, matchedGame?.system ? String(matchedGame.system).toUpperCase() : ""]
      .filter(Boolean)
      .join(" • ");

    const essential = document.createElement("div");
    essential.className = "ccg-essential-track";
    essential.innerHTML = `
      <h2>🔥 Essential Track</h2>
      <p class="ccg-essential-track__title"></p>
      ${displayMeta ? `<p class="ccg-essential-track__meta">${escapeComposerMarkup(displayMeta)}</p>` : ""}
    `;

    const title = essential.querySelector(".ccg-essential-track__title");
    if (title) {
      const titleLink = document.createElement("a");
      titleLink.href = getGameUrl(slug);
      titleLink.textContent = displayTitle;
      title.appendChild(titleLink);
    }

    const audioPlayer = window.CCGSharedMusicPlayer.createAudioPlayer({
      src: musicSrc,
      playerClass: "ccg-composer-essential-player",
      wrapperClass: "ccg-essential-track__player-wrap",
      slotClass: "ccg-essential-track__player-slot"
    });

    if (!audioPlayer) {
      return null;
    }

    essential.appendChild(audioPlayer);
    return essential;
  }

  async function renderEssentialTrack(bucket, composer) {
    const container = document.querySelector(".ccg-composer-page");
    if (!container) {
      return;
    }

    container.querySelectorAll(".ccg-essential-track").forEach((node) => node.remove());

    const essential = await createEssentialTrack(bucket, composer?.name || "");
    if (!essential) {
      return;
    }

    const header = container.querySelector(".ccg-composer-intro, .ccg-composer-subtitle, .ccg-composer-title");
    if (header && header.parentNode) {
      header.insertAdjacentElement("afterend", essential);
      return;
    }

    container.prepend(essential);
  }

  async function renderComposerGames(bucket, requestedName) {
    const gamesList = document.getElementById("composer-games");
    if (!gamesList) {
      return;
    }

    const sortedGames = [...bucket.games].sort((a, b) => (a.title || "").localeCompare(b.title || ""));

    if (!sortedGames.length) {
      const safeName = requestedName ? escapeComposerMarkup(requestedName) : "this composer";
      gamesList.innerHTML = `<li class="ccg-composer-games__item">No linked games found for ${safeName} yet. Try the <a href="/music/index.html">music hub</a> to browse the full archive.</li>`;
      return;
    }

    const rows = await Promise.all(sortedGames.map(async (game) => {
      const thumbSrc = resolveThumbnailPath(game);
      const hasThumb = thumbSrc ? await assetExists(thumbSrc) : false;
      const card = document.createElement("li");
      card.className = `ccg-composer-games__item ${hasThumb ? "" : "ccg-composer-games__item--no-thumb"}`.trim();

      const cardShell = document.createElement("div");
      cardShell.className = "ccg-composer-game-card-shell";

      const gameLink = document.createElement("a");
      gameLink.className = "ccg-composer-game-link";
      gameLink.href = getGameUrl(game.slug);

      if (hasThumb) {
        const thumbWrap = document.createElement("span");
        thumbWrap.className = "ccg-composer-game-thumb-wrap";

        const image = document.createElement("img");
        image.className = "ccg-composer-game-thumb";
        image.loading = "lazy";
        image.src = thumbSrc;
        image.alt = game.title || "Game thumbnail";
        thumbWrap.appendChild(image);

        const overlay = document.createElement("span");
        overlay.className = "ccg-composer-game-thumb-overlay";
        overlay.setAttribute("aria-hidden", "true");
        overlay.innerHTML = '<span class="ccg-composer-game-thumb-overlay__icon"></span><span class="ccg-composer-game-thumb-overlay__label">Preview track</span>';
        thumbWrap.appendChild(overlay);

        gameLink.appendChild(thumbWrap);
      }

      const content = document.createElement("span");
      content.className = "ccg-composer-game-content";

      const statusRow = document.createElement("span");
      statusRow.className = "ccg-composer-game-status-row";
      const statusBadge = document.createElement("span");
      statusBadge.className = "ccg-composer-game-status";
      statusBadge.textContent = "Track ready";
      statusBadge.dataset.readyLabel = "Track ready";
      statusBadge.dataset.playingLabel = "Now playing";
      statusRow.appendChild(statusBadge);
      content.appendChild(statusRow);

      const meta = document.createElement("span");
      meta.className = "ccg-composer-game-meta";

      const title = document.createElement("span");
      title.className = "ccg-composer-game-title";
      title.textContent = game.title || "Untitled game";
      meta.appendChild(title);

      const tagRow = document.createElement("span");
      tagRow.className = "ccg-composer-game-tags";

      const appendTag = (value, extraClass = "") => {
        if (!value) return;
        const tag = document.createElement("span");
        tag.className = `ccg-composer-game-tag ${extraClass}`.trim();
        tag.textContent = value;
        tagRow.appendChild(tag);
      };

      appendTag(game.year, "ccg-composer-game-tag--year");
      appendTag(game.system ? String(game.system).toUpperCase() : "", "ccg-composer-game-tag--system");

      if (tagRow.childElementCount) {
        meta.appendChild(tagRow);
      }

      if (game.publisher) {
        const minor = document.createElement("span");
        minor.className = "ccg-composer-game-minor";
        minor.textContent = game.publisher;
        meta.appendChild(minor);
      }

      content.appendChild(meta);
      gameLink.appendChild(content);

      const action = document.createElement("span");
      action.className = "ccg-composer-game-action";
      action.innerHTML = '<span>Open game page</span><span aria-hidden="true">↗</span>';
      gameLink.appendChild(action);

      cardShell.appendChild(gameLink);
      card.appendChild(cardShell);

      const musicSrc = await resolveGameMusicUrl(game.slug);
      const playerFactory = window.CCGSharedMusicPlayer && typeof window.CCGSharedMusicPlayer.createAudioPlayer === "function"
        ? window.CCGSharedMusicPlayer.createAudioPlayer
        : null;
      if (musicSrc && playerFactory) {
        const audioWrap = document.createElement("div");
        audioWrap.className = "ccg-composer-audio-wrap";
        const audioPlayer = playerFactory({
              src: musicSrc,
              playerClass: "ccg-composer-mini-player",
              wrapperClass: "ccg-composer-game-utility composer-player-row",
              slotClass: "ccg-composer-game-player-slot",
              onError() {
                audioWrap.remove();
                card.classList.remove("ccg-composer-games__item--has-audio");
              }
            });

        if (audioPlayer) {
          const audioEl = audioPlayer.querySelector("audio");
          card.classList.add("ccg-composer-games__item--has-audio");
          audioWrap.appendChild(audioPlayer);
          cardShell.appendChild(audioWrap);

          if (audioEl) {
            const syncPlayingState = (isPlaying) => {
              card.classList.toggle("is-playing", isPlaying);
              statusBadge.textContent = isPlaying ? (statusBadge.dataset.playingLabel || "Now playing") : (statusBadge.dataset.readyLabel || "Track ready");
            };

            audioEl.addEventListener("play", () => {
              document.querySelectorAll(".ccg-composer-games__item.is-playing").forEach((item) => {
                if (item !== card) {
                  item.classList.remove("is-playing");
                  const badge = item.querySelector(".ccg-composer-game-status");
                  if (badge) {
                    badge.textContent = badge.dataset.readyLabel || "Track ready";
                  }
                  const otherAudio = item.querySelector("audio");
                  if (otherAudio && !otherAudio.paused) {
                    otherAudio.pause();
                  }
                }
              });
              syncPlayingState(true);
            });
            audioEl.addEventListener("pause", () => syncPlayingState(false));
            audioEl.addEventListener("ended", () => syncPlayingState(false));

            if (hasThumb) {
              const thumbToggle = gameLink.querySelector(".ccg-composer-game-thumb-wrap");
              if (thumbToggle) {
                thumbToggle.setAttribute("role", "button");
                thumbToggle.setAttribute("tabindex", "0");
                thumbToggle.setAttribute("aria-label", `Play or pause music sample for ${game.title || "this game"}`);
                const togglePlayback = (event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  if (audioEl.paused) {
                    audioEl.play().catch(() => {});
                  } else {
                    audioEl.pause();
                  }
                };
                thumbToggle.addEventListener("click", togglePlayback);
                thumbToggle.addEventListener("keydown", (event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    togglePlayback(event);
                  }
                });
              }
            }
          }
        }
      }

      return card;
    }));

    gamesList.innerHTML = "";
    rows.forEach((row) => gamesList.appendChild(row));
  }

  function renderComposerChips(registry, stats, currentSlug) {
    const featured = document.getElementById("composer-featured-list");
    if (!featured) {
      return;
    }

    const sorted = getSortedComposers(registry);
    const featuredPriority = FEATURED_PRIORITY
      .map((name) => sorted.find((composer) => normaliseName(composer.name) === name))
      .filter(Boolean);

    const fallback = sorted
      .filter((composer) => !featuredPriority.some((item) => item.slug === composer.slug))
      .sort((a, b) => (stats.get(b.slug)?.games.length || 0) - (stats.get(a.slug)?.games.length || 0));

    const featuredSet = [...featuredPriority, ...fallback]
      .filter((composer) => composer.slug !== currentSlug)
      .slice(0, 8);

    featured.innerHTML = featuredSet
      .map((composer) => `<a class="ccg-btn ccg-btn--secondary ccg-composer-chip" href="${escapeComposerMarkup(getComposerUrl(composer, composer.name))}">${escapeComposerMarkup(composer.name)}</a>`)
      .join("");
  }

  async function loadGames() {
    const response = await fetch("/games/games.json", { cache: "no-store" });
    if (!response.ok) {
      throw new Error(`Failed to load games.json (${response.status})`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error("games.json returned a non-array payload");
    }

    return data;
  }

  function getCurrentComposerSelection(registry) {
    const pageRoot = document.querySelector("[data-composer-slug], [data-composer-name]");
    const params = new URLSearchParams(window.location.search);
    const slugFromQuery = slugifyName(params.get("slug") || "");
    const nameFromQuery = String(params.get("name") || "").trim();

    const slugFromAttr = pageRoot ? slugifyName(pageRoot.getAttribute("data-composer-slug") || "") : "";
    const nameFromAttr = pageRoot ? String(pageRoot.getAttribute("data-composer-name") || "").trim() : "";

    if (slugFromAttr && registry.bySlug.has(slugFromAttr)) {
      return { slug: slugFromAttr, requestedName: nameFromAttr || registry.bySlug.get(slugFromAttr)?.name || "" };
    }

    if (slugFromQuery && registry.bySlug.has(slugFromQuery)) {
      return { slug: slugFromQuery, requestedName: nameFromQuery || registry.bySlug.get(slugFromQuery)?.name || "" };
    }

    const requestedName = nameFromQuery || nameFromAttr;
    const key = normaliseName(requestedName || "");
    const composer = key ? registry.byKey.get(key) : null;
    return {
      slug: composer ? composer.slug : (slugFromAttr || slugFromQuery || slugifyName(requestedName || "")),
      requestedName
    };
  }

  function updateComposerMetadata(composer, bucket, requestedName) {
    const name = composer?.name || requestedName || "Composer";
    const gameCount = bucket?.games?.length || 0;
    const title = composer
      ? `${name} — C64 & Amiga Music Composer | Cheeky Commodore Gamer`
      : `${name} — Composer Archive Search | Cheeky Commodore Gamer`;
    const description = composer
      ? `Explore C64 and Amiga games featuring music by ${name}, with archive links back to each game page on Cheeky Commodore Gamer.`
      : `Browse the Cheeky Commodore Gamer music archive for ${name} and discover matching game soundtrack credits.`;
    const canonical = composer
      ? `https://www.cheekycommodoregamer.co.uk${getComposerUrl(composer, composer.name, { allowDedicated: true })}`
      : `https://www.cheekycommodoregamer.co.uk/music/composer.html?name=${encodeURIComponent(name)}`;

    document.title = title;

    const mappings = {
      'meta[name="description"]': description,
      'meta[property="og:title"]': title,
      'meta[property="og:description"]': description,
      'meta[property="og:url"]': canonical,
      'meta[name="twitter:title"]': title,
      'meta[name="twitter:description"]': description
    };

    Object.entries(mappings).forEach(([selector, value]) => {
      const node = document.querySelector(selector);
      if (node) {
        node.setAttribute("content", value);
      }
    });

    const canonicalNode = document.querySelector('link[rel="canonical"]');
    if (canonicalNode) {
      canonicalNode.setAttribute("href", canonical);
    }

    const heading = document.querySelector(".ccg-composer-title");
    if (heading && !heading.closest('[data-composer-slug], [data-composer-name]')) {
      heading.textContent = composer
        ? `${name} — C64 & Amiga Music`
        : `${name} — Composer Archive`;
    }

    const intro = document.querySelector(".ccg-composer-intro");
    if (intro) {
      intro.textContent = composer
        ? `Explore soundtrack contributions from ${name}, with linked game pages and playable tracks where available.`
        : `Search the archive for ${name} and browse any matching C64 or Amiga soundtrack credits below.`;
    }

    const gamesHeading = document.querySelector(".ccg-composer-section-title");
    if (gamesHeading) {
      gamesHeading.textContent = composer
        ? `Games featuring ${name}`
        : `Games matching ${name}`;
    }

    const subtitle = document.querySelector(".ccg-composer-subtitle");
    if (subtitle && !composer) {
      subtitle.textContent = gameCount
        ? `${gameCount} linked game credits found for ${name}`
        : `No linked game credits found for ${name}`;
    }
  }

  function ensureBackButton() {
    const pageRoot = document.querySelector(".ccg-composer-page");
    if (!pageRoot || document.querySelector(".back-button")) {
      return;
    }

    const buttonWrap = document.createElement("div");
    buttonWrap.className = "back-button";
    buttonWrap.innerHTML = '<a href="/music/index.html" class="ccg-btn ccg-btn--secondary">← Back to Music Hub</a>';

    const breadcrumbs = pageRoot.querySelector(".ccg-composer-breadcrumbs");
    if (breadcrumbs) {
      breadcrumbs.insertAdjacentElement("afterend", buttonWrap);
    } else {
      pageRoot.insertAdjacentElement("afterbegin", buttonWrap);
    }
  }

  function initMusicScrollPerfPause() {
    const root = document.documentElement;
    const pageId = String(root?.getAttribute("data-ccg-page") || "").toLowerCase();
    if (!pageId.startsWith("music-") || root.dataset.ccgMusicScrollPerf === "ready") {
      return;
    }

    // Chromium traces showed that the first native wheel is delayed while the
    // shared logo filter and aurora pseudo-element animations are running.
    // No images, fonts, stylesheets, long tasks or meaningful layout work were
    // pending. Pause only those three decorative animations before the first
    // wheel, then restore their normal playback after the wheel settles.
    root.dataset.ccgMusicScrollPerf = "ready";

    const pauseAttribute = "data-ccg-music-scroll-perf-paused";
    const pauseStyle = document.createElement("style");
    pauseStyle.dataset.ccgMusicScrollPerf = "targeted";
    pauseStyle.textContent = [
      "[" + pauseAttribute + "] a.ccg-brand::before",
      "[" + pauseAttribute + "] a.ccg-brand::after",
      "[" + pauseAttribute + "] img.ccg-brand__logo",
      "{ animation-play-state: paused !important; }"
    ].join(",");
    (document.head || root).appendChild(pauseStyle);

    const animationNames = new Set(["ccgAurora", "ccgLogoGlow"]);
    let pausedAnimations = [];
    let wheelStarted = false;
    let wheelResumeTimer = 0;
    let nonWheelResumeTimer = 0;

    const decorativeAnimations = () => {
      if (!document.getAnimations) return [];

      return Array.from(document.getAnimations()).filter((animation) => {
        // These names are unique to the shared Music header's logo effects;
        // filtering by name also covers pseudo-element targets.
        return animationNames.has(animation.animationName);
      });
    };

    const pauseDecorativeAnimations = () => {
      document.querySelectorAll("[data-ccg-header]").forEach((header) => {
        header.setAttribute(pauseAttribute, "true");
      });

      const animations = decorativeAnimations();
      pausedAnimations = animations;
      animations.forEach((animation) => {
        try {
          animation.pause();
        } catch {
          // A dynamically removed animation may no longer be pausable.
        }
      });
    };

    const resumeDecorativeAnimations = () => {
      if (nonWheelResumeTimer) {
        window.clearTimeout(nonWheelResumeTimer);
        nonWheelResumeTimer = 0;
      }
      document.querySelectorAll("[" + pauseAttribute + "]").forEach((header) => {
        header.removeAttribute(pauseAttribute);
      });

      const animations = pausedAnimations;
      pausedAnimations = [];
      animations.forEach((animation) => {
        try {
          if (animation.playState === "paused") animation.play();
        } catch {
          // Ignore an animation removed while the page was changing.
        }
      });
    };

    const scheduleNonWheelResume = () => {
      if (nonWheelResumeTimer) window.clearTimeout(nonWheelResumeTimer);
      // Do not leave the logo paused for a read-only visit. Interaction paths
      // below restore it sooner; this bounded fallback covers visitors who
      // never send wheel input at all.
      nonWheelResumeTimer = window.setTimeout(() => {
        nonWheelResumeTimer = 0;
        if (!wheelStarted) resumeDecorativeAnimations();
      }, 5000);
    };

    const onNonWheelInteraction = () => {
      if (!wheelStarted) resumeDecorativeAnimations();
    };

    const onWheel = () => {
      wheelStarted = true;
      if (nonWheelResumeTimer) {
        window.clearTimeout(nonWheelResumeTimer);
        nonWheelResumeTimer = 0;
      }
      pauseDecorativeAnimations();
      if (wheelResumeTimer) window.clearTimeout(wheelResumeTimer);
      wheelResumeTimer = window.setTimeout(() => {
        wheelResumeTimer = 0;
        if (wheelStarted) resumeDecorativeAnimations();
      }, 180);
    };

    // A passive wheel observer records the first real interaction and schedules
    // animation restoration. It never owns, cancels or replaces native scrolling.
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("pointerdown", onNonWheelInteraction, { passive: true });
    window.addEventListener("touchstart", onNonWheelInteraction, { passive: true });
    window.addEventListener("keydown", onNonWheelInteraction, { passive: true });

    const waitForMusicHeader = () => new Promise((resolve) => {
      if (document.querySelector("[data-ccg-header]")) {
        resolve();
        return;
      }

      const observer = new MutationObserver(() => {
        if (!document.querySelector("[data-ccg-header]")) return;
        observer.disconnect();
        resolve();
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
      window.setTimeout(() => {
        observer.disconnect();
        resolve();
      }, 2500);
    });

    // The shared header can be injected after DOMContentLoaded on either Music
    // route. The scoped attribute covers it as soon as it enters the document.
    pauseDecorativeAnimations();
    scheduleNonWheelResume();
    void Promise.all([waitForMusicNavigationReady(), waitForMusicHeader()])
      .then(() => {
        if (wheelStarted) return;
        pauseDecorativeAnimations();
        scheduleNonWheelResume();
      });
  }

  function waitForMusicNavigationReady() {
    const pageId = String(document.documentElement.getAttribute("data-ccg-page") || "").toLowerCase();
    if (pageId !== "music-hub") return Promise.resolve();

    const waitForSignal = (ready, promise, eventName) => {
      if (ready === true) return Promise.resolve();
      const timeout = new Promise((resolve) => window.setTimeout(resolve, 2500));
      const event = new Promise((resolve) => {
        document.addEventListener(eventName, resolve, { once: true });
      });
      return Promise.race([promise || event, event, timeout]);
    };

    return Promise.all([
      waitForSignal(
        window.CCG_MUSIC_NAVIGATION_INITIALIZED,
        window.CCG_MUSIC_NAVIGATION_READY_PROMISE,
        "ccg:music-navigation-ready"
      ),
      waitForSignal(
        window.CCG_HEADER_AUTH_INITIALIZED,
        window.CCG_HEADER_AUTH_READY_PROMISE,
        "ccg:header-auth-ready"
      )
    ]);
  }

  function initBackToTop() {
    const wrap = document.querySelector("[data-ccg-back-to-top-wrap]");
    const button = document.querySelector("[data-ccg-back-to-top]");
    if (!wrap || !button) {
      return;
    }

    wrap.hidden = false;
    const toggle = () => {
      const visible = window.scrollY > 220;
      wrap.classList.toggle("is-visible", visible);
    };

    button.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });

    window.addEventListener("scroll", toggle, { passive: true });
    toggle();
  }

  // On mobile the static portrait competes with catalogue JSON and subsequent
  // thumbnail/audio probes. Give visible research profiles a first-paint
  // opportunity before optional enhancement, without blocking page rendering.
  async function waitForInitialComposerPaint() {
    if (document.hidden || !window.matchMedia("(max-width: 760px)").matches) return;
    const portrait = document.querySelector('[data-ccg-research-profile="true"] .ccg-composer-profile__image');
    if (!portrait || typeof portrait.decode !== "function") return;
    await new Promise(resolve => {
      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        window.clearTimeout(timer);
        resolve();
      };
      const timer = window.setTimeout(finish, 1200);
      Promise.resolve().then(() => portrait.decode()).then(
        () => window.requestAnimationFrame(() => window.requestAnimationFrame(finish)),
        finish
      );
    });
  }

  document.addEventListener("DOMContentLoaded", async () => {
    enableArchiveDirectory();
    initMusicScrollPerfPause();
    initBackToTop();
    ensureBackButton();

    try {
      if (hasCompleteStaticMusicHub()) {
        console.info("[music] Using the complete static Music Hub archive.");
        return;
      }

      await waitForInitialComposerPaint();
      const games = await loadGames();
      const registry = createComposerRegistry(games);
      const stats = collectComposerStats(registry);

      if (document.querySelector(".composer-grid-featured, .composer-grid-featured-omega") && document.getElementById("composer-discovery-accordion")) {
        await renderHubCards(registry.composers, stats);
      }

      const selection = getCurrentComposerSelection(registry);
      if (selection.slug || selection.requestedName) {
        const composer = registry.bySlug.get(selection.slug) || registry.byKey.get(normaliseName(selection.requestedName || ""));
        const bucket = composer ? (stats.get(composer.slug) || { games: [], systems: new Set() }) : { games: [], systems: new Set() };
        updateComposerMetadata(composer || null, bucket, selection.requestedName);

        if (composer) {
          await renderComposerProfile(composer, bucket);
          await renderEssentialTrack(bucket, composer);
          await renderComposerGames(bucket, composer.name);
          renderComposerChips(registry, stats, composer.slug);

          if (typeof window.ccgSchemaComposer === "function") {
            window.ccgSchemaComposer(composer.name, bucket.games);
          }
          if (typeof window.ccgSchemaBreadcrumb === "function") {
            window.ccgSchemaBreadcrumb([
              { name: "Home", url: "https://www.cheekycommodoregamer.co.uk/" },
              { name: "Music Hub", url: "https://www.cheekycommodoregamer.co.uk/music/" },
              { name: composer.name, url: `https://www.cheekycommodoregamer.co.uk${getComposerUrl(composer, composer.name)}` }
            ]);
          }
        } else {
          await renderEssentialTrack(bucket, composer);
          await renderComposerGames(bucket, selection.requestedName || "this composer");
          renderComposerChips(registry, stats, "");
        }
      }

      console.info(`[music] Loaded ${registry.composers.length} composers and ${games.length} games.`);
    } catch (error) {
      console.error("[music] Unable to load composer archive", error);

      const hubStats = document.getElementById("music-hub-stats");
      if (hubStats) {
        hubStats.textContent = "Unable to load archive data right now.";
      }

      const gamesList = document.getElementById("composer-games");
      if (gamesList) {
        gamesList.innerHTML = "<li class='ccg-composer-games__item'>Unable to load game archive data. Please try again later.</li>";
      }
    } finally {
      if (window.CCG_MUSIC_HUB_PORTRAITS_READY) {
        await window.CCG_MUSIC_HUB_PORTRAITS_READY;
      }
      await waitForMusicNavigationReady();
      // The wheel contract starts timing immediately after this boundary.
      // Wait for the dynamically loaded Music Hub stylesheet as well as two
      // paint frames, so the first physical wheel is not competing with the
      // page's final style/layout flush.
      await new Promise((resolve) => {
        const stylesheets = Array.from(document.querySelectorAll(
          'link[data-ccg-music-hub-omega], link[data-ccg-archive-directory-style]'
        ));
        const pending = stylesheets.filter((stylesheet) => !stylesheet.sheet);
        if (!pending.length) {
          resolve();
          return;
        }
        let remaining = pending.length;
        let settled = false;
        const finish = () => {
          if (settled) return;
          remaining -= 1;
          if (remaining > 0) return;
          settled = true;
          resolve();
        };
        pending.forEach((stylesheet) => {
          stylesheet.addEventListener("load", finish, { once: true });
          stylesheet.addEventListener("error", finish, { once: true });
        });
        setTimeout(() => {
          if (settled) return;
          settled = true;
          resolve();
        }, 1200);
      });
      await new Promise((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(resolve));
      });
      window.CCG_MUSIC_PAGE_READY = true;
    }
  });
})();
