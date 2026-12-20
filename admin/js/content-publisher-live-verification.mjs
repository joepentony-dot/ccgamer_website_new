import { isSafePublisherThumbnailPath } from './content-publisher-asset-preflight.mjs';
// A 200 response is not enough to confirm publication: SPA/fallback routes
// can serve unrelated HTML. Require the generated canonical and OG route.
export function publishedGamePageMatches(html, slug, siteOrigin = 'https://www.cheekycommodoregamer.co.uk') {
  const safeSlug = String(slug || '').trim();
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(safeSlug)) return false;
  const expected = `${siteOrigin}/games/${safeSlug}/`;
  const markup = String(html || '');
  const attributes = (tag) => {
    const result = {};
    for (const match of tag.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      result[match[1].toLowerCase()] = match[2] ?? match[3] ?? '';
    }
    return result;
  };
  const htmlTag = markup.match(/<html\b[^>]*>/i);
  if (!htmlTag || attributes(htmlTag[0])['data-ccg-page'] !== 'single-game') return false;
  const links = [...markup.matchAll(/<link\b[^>]*>/gi)].map(match => attributes(match[0]));
  const metas = [...markup.matchAll(/<meta\b[^>]*>/gi)].map(match => attributes(match[0]));
  if (metas.some(attrs => attrs['http-equiv']?.toLowerCase() === 'refresh')) return false;
  const robots = metas.filter(attrs => attrs.name?.toLowerCase() === 'robots');
  if (robots.length !== 1 || !robots[0].content?.toLowerCase().split(/[\s,]+/).includes('index') ||
      /(?:^|[\s,])noindex(?:$|[\s,])/i.test(robots[0].content || '')) return false;
  const canonical = links.filter(attrs => attrs.rel?.toLowerCase() === 'canonical');
  const social = metas.filter(attrs => attrs.property?.toLowerCase() === 'og:url');
  const headings = [...markup.matchAll(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/gi)]
    .filter(match => attributes(match[1]).id === 'gameHeroTitle');
  return canonical.length === 1 && canonical[0].href === expected &&
    social.length === 1 && social[0].content === expected &&
    headings.length === 1 && Boolean(headings[0][2].replace(/<[^>]*>/g, '').trim());
}

// A direct canonical request must not traverse even a successful redirect.
// The HTML contract and saved revision checks are also necessary: a fallback
// or a stale page may return HTTP 200 at the requested address.
export async function fetchCanonicalGameHtml(slug, {
  siteOrigin = 'https://www.cheekycommodoregamer.co.uk', fetcher = fetch
} = {}) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || ''))) return null;
  const expected = new URL(`${siteOrigin}/games/${slug}/`);
  const url = new URL(expected);
  url.searchParams.set('publisher_check', String(Date.now()));
  try {
    const response = await fetcher(url.href, { cache: 'no-store', redirect: 'error' });
    if (!response.ok || response.redirected || !response.url) return null;
    const final = new URL(response.url);
    if (final.origin !== expected.origin || final.pathname !== expected.pathname) return null;
    const html = await response.text();
    return publishedGamePageMatches(html, slug, siteOrigin) ? html : null;
  } catch {
    return null;
  }
}

function decodeGitHubHtml(value) {
  return new TextDecoder().decode(Uint8Array.from(atob(String(value).replace(/\s/g, '')), ch => ch.charCodeAt(0)));
}

// Shared owner for initial publication, existing-game updates and recovery.
// No successful HTTP request alone can mark a saved source revision live.
export function verifyPublishedGameRevision(options) {
  return verifyCanonicalRevision(options, false);
}

// Only the verified box-art-only receipt path may use this entry point.
// Its caller has already checked the immutable catalogue and exact image bytes.
// The actual saved/merged revision must still be on main; only the requirement
// for a newer generated HTML commit is replaced by current-page ancestry.
export function verifyPublishedBoxArtworkRevision(options) {
  return verifyCanonicalRevision(options, true);
}

// The thumbnail path is narrower: the old and new WebP must have the same
// intrinsic dimensions, and the current canonical HTML must actually embed
// that exact path and dimensions (including the generated social metadata).
export function verifyPublishedThumbnailArtworkRevision(options) {
  const proof=options?.thumbnailEvidence;
  if (!proof || !isSafePublisherThumbnailPath(proof.path) || !/\.webp$/i.test(proof.path) ||
      ![proof.width,proof.height].every(n=>Number.isInteger(n)&&n>0&&n<=16384)) return Promise.resolve(false);
  return verifyCanonicalRevision(options, true, proof);
}

// Only an immutable receipt proving an allowlisted runtime-only edit may use this
// path. Require the actual canonical HTML at its saved parent to match the
// current repository page, as well as source and page ancestry and live HTML.
export function verifyPublishedCatalogueOnlyRevision(options) {
  const baseSha=options?.catalogueOnlyBaseSha;
  if (!/^[a-f0-9]{40}$/i.test(String(baseSha || ''))) return Promise.resolve(false);
  return verifyCanonicalRevision(options, true, null, baseSha);
}

function thumbnailMarkupMatches(html, {path,width,height}, siteOrigin) {
  const parse = tag => {
    const result = new Map();
    for (const match of tag.matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const key=match[1].toLowerCase();
      if (result.has(key)) return null;
      result.set(key,match[2]??match[3]??'');
    }
    return result;
  };
  const images=[...html.matchAll(/<img\b[^>]*>/gi)].map(match=>parse(match[0]));
  const metas=[...html.matchAll(/<meta\b[^>]*>/gi)].map(match=>parse(match[0]));
  if (images.includes(null)||metas.includes(null)) return false;
  const hero=images.filter(attrs=>attrs.get('id')==='gameHeroThumb');
  const relative=escapeHtml('/'+path), absolute=escapeHtml(siteOrigin+'/'+path);
  if (hero.length!==1||hero[0].get('src')!==relative||
      hero[0].get('width')!==String(width)||hero[0].get('height')!==String(height)) return false;
  const meta=(key,name,value)=>{
    const entries=metas.filter(attrs=>attrs.get(key)?.toLowerCase()===name);
    return entries.length===1&&entries[0].get('content')===value;
  };
  return meta('property','og:image',absolute)&&meta('property','og:image:secure_url',absolute)&&
    meta('property','og:image:type','image/webp')&&meta('property','og:image:width',String(width))&&
    meta('property','og:image:height',String(height))&&meta('name','twitter:image',absolute);
}

async function verifyCanonicalRevision({
  slug, sourceSha, request, fetcher = fetch, decodeRepositoryHtml = decodeGitHubHtml,
  siteOrigin = 'https://www.cheekycommodoregamer.co.uk'
} = {}, boxArtworkOnly, thumbnailEvidence=null, catalogueOnlyBaseSha=null) {
  if (!/^[a-f0-9]{40}$/i.test(String(sourceSha || '')) || typeof request !== 'function') return false;
  const liveHtml = await fetchCanonicalGameHtml(slug, { siteOrigin, fetcher });
  if (!liveHtml) return false;
  const mainRef = await request('/git/ref/heads/main');
  const mainSha = mainRef?.object?.sha;
  if (!/^[a-f0-9]{40}$/i.test(String(mainSha || ''))) return false;
  const path = `games/${slug}/index.html`;
  const [page, comparison, history] = await Promise.all([
    request(`/contents/${path}?ref=${encodeURIComponent(mainSha)}`),
    request(`/compare/${encodeURIComponent(sourceSha)}...${encodeURIComponent(mainSha)}`),
    request(`/commits?sha=${encodeURIComponent(mainSha)}&path=${encodeURIComponent(path)}&per_page=1`)
  ]);
  if (!page?.content || !Array.isArray(history) || !/^[a-f0-9]{40}$/i.test(String(history[0]?.sha || ''))) return false;
  const pageCommitComparison = await request(boxArtworkOnly
    ? `/compare/${encodeURIComponent(history[0].sha)}...${encodeURIComponent(mainSha)}`
    : `/compare/${encodeURIComponent(sourceSha)}...${encodeURIComponent(history[0].sha)}`);
  const repositoryHtml = decodeRepositoryHtml(page.content);
  if (!publishedGamePageMatches(repositoryHtml, slug, siteOrigin)) return false;
  if (catalogueOnlyBaseSha) {
    const [basePage,baseComparison]=await Promise.all([
      request(`/contents/${path}?ref=${encodeURIComponent(catalogueOnlyBaseSha)}`),
      request(`/compare/${encodeURIComponent(catalogueOnlyBaseSha)}...${encodeURIComponent(mainSha)}`)
    ]);
    if (!basePage?.content || !mainContainsRevision(baseComparison) || decodeRepositoryHtml(basePage.content)!==repositoryHtml) return false;
  }
  if(thumbnailEvidence && (!thumbnailMarkupMatches(repositoryHtml,thumbnailEvidence,siteOrigin) || !thumbnailMarkupMatches(liveHtml,thumbnailEvidence,siteOrigin)))return false;
  let sourceGame;
  if (liveHtml.includes('data-ccg-box3d-prefilled=') || liveHtml.includes('data-ccg-credits-prefilled=') || liveHtml.includes('data-ccg-box3d-lookup=')) {
    let catalogue = await request('/contents/games/games.json?ref=' + encodeURIComponent(mainSha));
    if(catalogue?.encoding==='none' && /^[a-f0-9]{40}$/.test(catalogue.sha||'')) {
      const blob=await request('/git/blobs/'+catalogue.sha);
      if(blob?.sha!==catalogue.sha||blob.encoding!=='base64')return false;
      catalogue=blob;
    }
    if (!catalogue?.content) return false;
    try {
      const games = JSON.parse(decodeRepositoryHtml(catalogue.content));
      if (!Array.isArray(games)) return false;
      const matches = games.filter(game => game?.slug === slug);
      if (matches.length !== 1) return false;
      sourceGame = matches[0];
    } catch {
      return false;
    }
  }
  const evidence = { liveHtml, repositoryHtml, comparison, pageCommitComparison, slug, sourceGame };
  return boxArtworkOnly
    ? mainContainsRevision(pageCommitComparison) && revisionAndHtmlMatch(evidence)
    : savedRevisionMatchesLive(evidence);
}

function normaliseCreditValue(value) {
  if (!value) return '';
  if (Array.isArray(value)) {
    const cleaned = value.map(item => String(item || '').trim()).filter(Boolean);
    return cleaned.length ? cleaned.join(', ') : '';
  }
  return String(value || '').trim();
}
function normaliseCreditTokens(value) {
  if (!value) return [];
  return (Array.isArray(value) ? value : [value])
    .map(item => String(item || '').trim())
    .filter(Boolean)
    .map(item => item.replace(/\s+/g, ' ').toLowerCase());
}
function tokensMatch(source, target) {
  if (!source.length || !target.length || source.length !== target.length) return false;
  const sourceSet = new Set(source);
  const targetSet = new Set(target);
  return sourceSet.size === targetSet.size &&
    Array.from(sourceSet).every(token => targetSet.has(token));
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}
export function creditsMarkup(game) {
  if (!game) return '';
  const credits = (game.credits && typeof game.credits === 'object') ? game.credits : null;
  const publisherTokens = normaliseCreditTokens(credits?.publisher);
  const developerTokens = normaliseCreditTokens(credits?.developer ?? game.developer);
  const entries = [
    ['Publisher', publisherTokens.length ? normaliseCreditValue(credits?.publisher) : ''],
    ['Developer', developerTokens.length && !tokensMatch(publisherTokens, developerTokens)
      ? normaliseCreditValue(credits?.developer ?? game.developer) : ''],
    ['Producer', normaliseCreditValue(credits?.producer)],
    ['Design', normaliseCreditValue(credits?.design)],
    ['Programmer', normaliseCreditValue(credits?.coder)],
    ['Graphics', normaliseCreditValue(credits?.graphics)],
    ['Music', normaliseCreditValue(credits?.musician)],
    ['Re-release', normaliseCreditValue(credits?.re_releaser)]
  ].filter(([, value]) => value);
  if (!entries.length) return '';
  return [
    '<section class="ccg-behind-pixels-inline" data-ccg-credits-prefilled="true">',
    '    <h2 class="ccg-behind-pixels-inline__title">Game Credits</h2>',
    '    <dl class="ccg-behind-pixels-inline__list">',
    ...entries.map(([label, value]) =>
      '        <div class="ccg-behind-pixels-inline__item"><dt>' + escapeHtml(label) +
      '</dt><dd>' + escapeHtml(value) + '</dd></div>'),
    '    </dl>',
    '</section>'
  ].join('\n');
}

// Deployment performs a narrowly scoped, deterministic first-paint rewrite
// for a game's 3D box and verified credits. Reverse only those known changes before
// comparing the deployed HTML to the committed revision. Do not strip arbitrary
// HTML or ignore changes to editorial content, ratings or navigation.
// The bounded game font rollout is the only allowed stylesheet substitution.
// Normalise the exact pair of link hrefs, never remove other markup or
// accept a partial/duplicate pilot. The caller still compares every byte.
// Exact audited deployment snapshot; parity tests cover every route.
const GAME_FONT_ROLLOUT_SLUGS = new Set([
  "20-tons", "zeewolf", "1942", "another-world", "720-degrees", "a-nightmare-on-elm-street", "a-question-of-sport", "accolades-comics",
  "ace-of-aces", "action-biker", "action-service", "after-burner", "agony", "airborne-ranger", "airwolf", "aladdin",
  "alcatraz", "alcazar-the-forgotten-fortress", "alien", "alien-breed", "aliens-the-computer-game", "alleykat", "alter-ego", "american-3d-pool",
  "android-2", "android-nim", "andy-capp", "ant-attack", "antheads-it-came-from-the-desert-2", "apocalypse", "apollo-18-mission-to-the-moon", "arachnophobia",
  "arcade-classics", "arcade-flight-simulator", "arcade-pool", "archon-the-light-and-the-dark", "arctic-shipwreck", "arkanoid", "army-moves", "arnie",
  "asterix-and-the-magic-cauldron", "attack-of-the-mutant-camels", "auf-wiedersehen-monty", "aussie-games", "automania", "aztec-challenge", "back-to-reality", "back-to-the-future",
  "bad-dudes-vs-dragonninja", "badlands", "bangkok-knights", "barbarian-2-the-dungeon-of-drax", "barbarian-the-ultimate-warrior", "barry-mcguigan-world-championship-boxing", "batman-the-caped-crusader", "batman-the-movie",
  "battle-chess", "bc-bill", "bc2-grogs-revenge", "bcs-quest-for-tires", "beach-head", "beach-head-2", "below-the-root", "beneath-a-steel-sky",
  "benefactor", "beyond-the-forbidden-forest", "big-trouble-in-little-china", "bionic-commando", "bionic-granny", "bismark", "black-hawk", "black-knight",
  "black-tiger", "blackwyche", "blade-runner", "blades-of-steel", "blagger", "blagger-goes-to-hollywood", "blockbusters", "blood-n-guts",
  "bloodwych", "blue-max", "bmx-kidz", "bmx-simulator", "bocce", "bomb-jack", "booty", "boulder-dash",
  "bounces", "bounder", "bozos-night-out", "breakdance", "breakthru", "brian-bloodaxe", "brian-jacks-superstar-challenge", "bruce-lee",
  "brutal-sports-football", "bubble-bobble", "buggy-boy", "bullys-sporting-darts", "by-fair-means-or-foul", "cabal", "cadaver", "california-games",
  "cannon-fodder", "cannon-fodder-2", "card-sharks", "castle-master", "cauldron", "cauldron-2-the-pumpkin-strikes-back", "cave-of-the-word-wizard", "cavelon",
  "caveman-ugh-lympics", "celtic-legends", "championship-wrestling", "chase-h-q", "chiller", "chimera", "china-miner", "chomp",
  "choplifter", "chopper", "chuckie-egg", "civilization", "cliff-hanger", "cobra", "combat-school", "commando",
  "congo-bongo", "cops-n-robbers", "cosmic-convoy", "cosmic-tunnels", "countdown-to-meltdown", "crazy-comets", "creatures", "creatures-2-torture-trouble",
  "crossfire", "crystal-castles", "crystal-dragon", "curse-of-ra", "curse-of-the-azure-bonds", "cybernoid", "d-generation", "daley-thompsons-decathlon",
  "dan-dare-2-mekons-revenge", "dan-dare-iii-the-escape", "dan-dare-pilot-of-the-future", "dancing-monster", "danny-sullivans-indy-heat", "darkseed", "davy-king-of-the-wild-frontier", "deactivators",
  "defender", "defender-of-the-crown", "defenders-of-the-earth", "deflektor", "delta", "derby-day", "desert-strike", "die-hard",
  "dino-eggs", "dizzy", "doctor-who-and-the-mines-of-terror", "donald-ducks-playground", "donkey-kong", "doriath", "double-dare", "double-dragon",
  "double-dragon-2-the-revenge", "dragon-skulle", "dragons-lair", "dragons-lair-2-escape-from-singes-castle", "dragonstone", "dreamweb", "dropzone", "ducktales-the-quest-for-gold",
  "dune", "dune-2-the-battle-for-arrakis", "dungeon-master", "dynablaster", "dynamite-dan", "eddie-kidd-jump-challenge", "elidon", "elite",
  "emlyn-hughes-international-soccer", "entombed", "escape-from-colditz", "escape-from-the-planet-of-the-robot-monsters", "everyones-a-wally", "exile", "eye-of-the-beholder-2-the-legend-of-darkmoon", "face-off",
  "falcon-patrol", "fernandez-must-die", "feud", "fiendish-freddys-big-top-o-fun", "fighting-warrior", "final-fight", "finders-keepers", "fire-ant",
  "fire-king", "firelord", "first-samurai", "fist-2-the-legend-continues", "flash-gordon", "flashback-the-quest-for-identity", "flimbos-quest", "flip-and-flop",
  "floor-13", "floyd-of-the-jungle", "flunky", "flying-feathers", "forbidden-forest", "force-seven", "fort-apocalypse", "frak",
  "frankie-goes-to-hollywood", "freak-factory", "friday-the-13th", "fright-night", "frightmare", "fruit-machine-simulator", "future-wars", "galactic-gardener",
  "gary-linekers-superstar-soccer", "gateway-to-apshai", "gauntlet", "gemstone-warrior", "ghetto-blaster", "ghost-hunters", "ghostbusters", "ghostbusters-2",
  "ghosts-n-goblins", "give-my-regards-to-broad-street", "gloom", "go-for-the-gold", "gobliiins", "gods", "golden-axe", "gorf",
  "grand-prix-circuit", "grand-prix-simulator", "grange-hill", "grannys-garden", "green-beret", "gribblys-day-out", "gryzor", "guzzler",
  "gyropod", "hacker", "halls-of-the-things", "hawkeye", "he-man-and-the-masters-of-the-universe-the-ilearth-stone", "he-man-and-the-masters-of-the-universe-the-movie", "head-over-heels", "heart-of-africa",
  "heartland", "heimdall", "henrys-house", "herberts-dummy-run", "hero", "hero-of-the-golden-talisman", "heroquest", "high-noon",
  "highlander", "hollywood-or-bust", "home-alone", "hostages", "hover-bovver", "how-to-be-a-complete-bastard", "hudson-hawk", "hunchback",
  "hunchback-2-quasimodos-revenge", "hunchback-at-the-olympics", "hunter", "hyper-sports", "ik-amiga", "ik-c64", "ikari-warriors", "impossible-mission",
  "indiana-jones-and-the-fate-of-atlantis", "indiana-jones-and-the-last-crusade-adventure", "indiana-jones-and-the-last-crusade-the-action-game", "indiana-jones-and-the-temple-of-doom", "indiana-jones-in-the-lost-kingdom", "infernal-runner", "infiltrator", "insects-in-space",
  "international-basketball", "international-soccer", "international-tennis", "into-the-eagles-nest", "invade-a-load", "iridis-alpha", "it-came-from-the-desert", "ivan-ironman-stewarts-super-off-road",
  "jack-the-nipper", "jack-the-nipper-2-in-coconut-capers", "james-pond-underwater-agent", "jammin", "jet-set-willy", "jimmy-whites-whirlwind-snooker", "joe-blade", "joe-blade-2",
  "judge-dredd", "jumpman", "jungle-hunt", "jupiter-lander", "kamikaze", "kane-kane-2", "karateka", "kawasaki-rhythm-rocker",
  "kgb", "kickman", "kikstart-2", "kingpin", "kings-bounty", "klax", "knight-games", "knight-tyme",
  "knightmare", "kobyashi-naru", "koronis-rift", "kung-fu-master", "labyrinth", "las-vegas-casino", "laser-squad", "last-ninja-2-back-with-a-vengeance",
  "law-of-the-west", "lazarian", "lazy-jones", "le-mans", "leader-board", "legacy-of-the-ancients", "lemmings", "little-computer-people",
  "live-and-let-die", "lode-runner", "loom", "lotus-turbo-challenge-2", "lure-of-the-temptress", "mad-doctor", "mad-nurse", "magic-carpet",
  "mail-order-monsters", "maniac-mansion", "manic-miner", "marias-christmas-box", "master-of-magic", "master-of-the-lamps", "match-day-2", "max-headroom",
  "mean-streets", "mega-lo-mania", "miami-vice", "micro-mouse-goes-debugging", "microprose-soccer", "midnight-resistance", "mike-reads-computer-pop-quiz", "mikie",
  "milk-race", "miner-2049er", "monkey-island-2-lechucks-revenge", "montezumas-revenge", "monty-on-the-run", "moon-shuttle", "moonstone-a-hard-days-knight", "mountie-micks-death-ride",
  "mr-robot-and-his-robot-factory", "mr-weems-and-the-she-vampires", "mule", "murder-on-the-mississippi", "mutant-monty", "myth-history-in-the-making", "narc", "nebulus",
  "nemesis", "nemesis-the-warlock", "neuromancer", "nexus", "night-driver", "nightbreed-the-action-game", "nightbreed-the-interactive-movie", "nightshade",
  "ninja", "ninja-massacre", "ninja-rabbits", "nippon-safes-inc", "nodes-of-yesod", "north-south", "nosferatu-the-vampyre", "olli-and-lissa",
  "ollie-s-follies", "omega-race", "one-man-and-his-droid", "operation-wolf", "orc-attack", "outlaws", "painterboy", "paperboy",
  "paradroid", "park-patrol", "pinball-dreams", "pit-fighter", "pitfall", "pitfall-2-lost-caverns", "pitstop-2", "platoon",
  "pneumatic-hammers", "pole-position", "popeye-c64", "popeye-c64-popeye-donpriestley", "populous", "poster-paster", "power-drift", "predator",
  "premiere", "prince-clumsy", "prince-of-persia", "project-firestart", "project-stealth-fighter", "project-x", "psycho-hopper", "psycho-santa",
  "push-over", "pyjamarama", "q-bert", "quick-draw-mcgraw", "quinx", "radar-rat-race", "raging-beast", "rags-to-riches",
  "raid-on-bungeling-bay", "raid-over-moscow", "rainbow-islands", "rambo-first-blood-part-2", "rampage", "rampart", "rastan", "realm-of-impossibility",
  "rebel", "red-heat", "renegade", "rescue-on-fractalus", "revenge-of-the-mutant-camels", "rick-dangerous", "river-raid", "road-rash",
  "road-runner", "robin-of-the-wood", "robinsons-requiem", "robocop", "robocop-3", "rock-n-wrestle", "rock-star-ate-my-hamster", "rocket-ball",
  "rocket-ranger", "rodland", "roller-coaster-rumbler", "rolling-thunder", "rtype", "ruff-n-tumble", "saboteur", "saboteur-2-avenging-angel",
  "saint-dragon", "samantha-fox-strip-poker", "samurai-warrior-the-battles-of-usagi-yojimbo", "santas-xmas-caper", "sanxion", "sas-combat-simulator", "savage-pond", "scarabaeus",
  "schizofrenia", "seaside-special", "seek-destroy", "sensible-golf", "sensible-soccer", "serenade", "shadow-dancer", "shadow-fighter",
  "shadow-of-the-beast", "shao-lins-road", "sheep-in-space", "shinobi", "shoot-out", "short-circuit", "sid-meiers-pirates", "silent-service",
  "silkworm", "simcity", "simon-the-sorcerer", "skate-or-die", "skate-rock", "skidmarks", "skool-daze", "skull-crossbones",
  "slaine", "slalom", "slicks", "smash-tv", "soccer-boss", "son-of-blagger", "southern-belle", "space-harrier",
  "space-hulk", "space-taxi", "spartacus-the-swordslayer", "speed-king", "speedball-2-brutal-deluxe", "spellbound", "spelunker", "spiky-harold",
  "spitting-image", "split-personalities", "spy-hunter", "spy-vs-spy", "spy-vs-spy-2-the-island-caper", "spy-vs-spy-3-arctic-antics", "stairways", "stalag-1",
  "star-wars", "star-wars-droids", "stardust", "starquake", "stifflip-and-co", "stormbringer", "street-fighter", "street-hassle",
  "strider", "strip-poker-a-sizzling-game-of-chance", "strontium-dog-and-the-death-gauntlet", "stunt-car-racer", "summer-games", "summer-games-2", "super-cars-2", "super-cycle",
  "super-gran-the-adventure", "super-gridder", "super-pipeline", "super-robin-hood", "super-trolley", "superfrog", "switchblade", "swiv",
  "syndicate", "system-15000", "tales-of-the-arabian-nights", "tapper", "target-renegade", "tau-ceti", "teenage-mutant-hero-turtles", "teenage-mutant-hero-turtles-the-coin-op",
  "terminator-2-judgment-day", "terror-of-the-deep", "thanatos", "the-activision-decathlon", "the-adventures-of-robin-hood", "the-captive", "the-castles-of-dr-creep", "the-chaos-engine",
  "the-dolphins-rune", "the-eidolon", "the-evil-dead", "the-faces-of-haarne", "the-goonies", "the-great-escape", "the-great-giana-sisters", "the-guild-of-thieves",
  "the-hitchhikers-guide-to-the-galaxy", "the-human-race", "the-immortal", "the-last-ninja", "the-last-v8", "the-lords-of-midnight", "the-lost-patrol", "the-movie-monster-game",
  "the-muncher", "the-neverending-story", "the-new-zealand-story", "the-official-father-christmas", "the-prince", "the-rats", "the-real-ghostbusters", "the-rocky-horror-show",
  "the-running-man", "the-sacred-armour-of-antiriad", "the-secret-of-monkey-island", "the-sentinel", "the-settlers", "the-smiths-are-dead", "the-snowman", "the-staff-of-karnath",
  "the-sword-of-fargoal", "the-three-stooges", "the-train-escape-to-normandy", "the-transformers", "the-trap-door", "the-untouchables", "the-way-of-the-exploding-fist", "the-willow-pattern-adventure",
  "the-wombles", "the-young-ones", "theme-park", "they-stole-a-million", "thing-on-a-spring", "through-the-trap-door", "thrusta", "thunder-blade",
  "thunderbirds", "thundercats", "tilt", "time-tunnel", "times-of-lore", "tir-na-nog", "to-be-on-top", "toki",
  "tooth-invaders", "top-gun", "total-carnage", "total-recall", "tour-de-france", "toy-bizarre", "track-field", "traffic",
  "trains", "trashman", "trolls-and-tribulations", "turbo-out-run", "turrican", "turrican-2-the-final-fight", "tusker", "uchi-mata",
  "ultima-1-the-first-age-of-darkness", "underwurlde", "up-n-down", "up-up-and-away", "uridium", "uuno-turhapuro-muuttaa-maalle", "v-the-computer-game", "vendetta",
  "vigilante", "visible-solar-system", "walker", "wasteland", "water-polo", "ween-the-prophecy", "weird-dreams", "west-bank",
  "who-dares-wins-2", "wings", "wings-of-fury", "winter-games", "wizard", "wizard-of-wor", "wizball", "wonder-boy",
  "world-games", "wwf-wrestlemania", "x-out", "xybots", "yie-ar-kung-fu", "yogi-bear", "zak-mckracken-and-the-alien-mindbenders", "zamzara",
  "zaxxon", "zenji", "zone-trooper", "zork-trilogy", "zorro"
]);
function reverseGameFontPilot(html, slug) {
  const originalFont = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700&family=Roboto:wght@300;400;500;700&display=swap';
  const combinedFont = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Roboto:wght@300;400;500;700&display=swap';
  const master = '/resources/css/ccg-master.css';
  const pilot = '/resources/css/ccg-master-game-font-pilot.css';
  if (!html.includes(combinedFont) && !html.includes(pilot)) return html;
  if (!GAME_FONT_ROLLOUT_SLUGS.has(slug)) return null;
  const headEnd = html.indexOf('</head>');
  if (headEnd < 0) return null;
  const head = html.slice(0,headEnd);
  const canonical = [...head.matchAll(/<link\b[^>]*>/gi)].filter(match=>/\brel=["']canonical["']/i.test(match[0]));
  if (canonical.length!==1 || !canonical[0][0].includes('href="https://www.cheekycommodoregamer.co.uk/games/'+slug+'/"')) return null;
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(match => ({
    tag:match[0], index:match.index,
    href:match[0].match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] || '',
    rel:match[0].match(/\brel\s*=\s*(["'])(.*?)\1/i)?.[2] || ''
  }));
  const fonts = links.filter(link=>link.rel==='stylesheet'&&[originalFont,combinedFont].includes(link.href));
  const masters = links.filter(link=>link.rel==='stylesheet'&&[master,pilot].includes(link.href));
  if (fonts.length!==1 || masters.length!==1 || fonts[0].href!==combinedFont || masters[0].href!==pilot ||
      fonts[0].index>masters[0].index || html.split(combinedFont).length!==2 || html.split(pilot).length!==2) return null;
  return head.replace(fonts[0].tag,fonts[0].tag.replace(combinedFont,originalFont))
    .replace(masters[0].tag,masters[0].tag.replace(pilot,master))+html.slice(headEnd);
}

export function normaliseDeployedGameHtml(liveHtml, slug, sourceGame) {
  let html = reverseGameFontPilot(String(liveHtml || ''), slug);
  if (html === null) return null;
  // Reverse only the canonical staging marker, bound to the same catalogue
  // slug and the actual reserved image state. All other bytes still compare.
  if (html.includes('data-ccg-box3d-lookup=')) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || '')) || sourceGame?.slug !== slug) return null;
    const markers = [...html.matchAll(/data-ccg-prefilled="true" data-ccg-box3d-lookup="([^"]+)"/g)];
    if (markers.length !== 1 || html.split('data-ccg-box3d-lookup=').length !== 2) return null;
    const value = markers[0][1];
    const names = [slug, slug[0].toUpperCase() + slug.slice(1), slug.toUpperCase()];
    if (value === slug + ':none') {
      if (html.includes('data-ccg-box3d-prefilled=') ||
          html.split('class="game-hero__box3d" hidden').length !== 2 ||
          !/<img class="game-hero__box3d-img"\s+alt=""/.test(html)) return null;
    } else {
      const name = names.find(candidate => value === slug + ':' + candidate + '.webp');
      if (!name || !html.includes('data-ccg-box3d-prefilled="true"') ||
          !html.includes('src="/resources/images/games/boxes-3d/' + name + '.webp"')) return null;
    }
    html = html.replace(markers[0][0], 'data-ccg-prefilled="true"');
  }
  const hasCredits = html.includes('data-ccg-credits-prefilled=');
  if (!html.includes('data-ccg-box3d-prefilled="true"')) return hasCredits ? null : html;
  // Only reverse the exact source-owned credits at their exact staging location.
  // Never discard an arbitrary section or accept edited credit values.
  if (sourceGame && sourceGame.slug !== slug) return null;
  const credits = creditsMarkup(sourceGame);
  if (hasCredits || credits) {
    if (!credits) return null;
    const actions = /<div class="game-hero__actions ccg-share"[^>]*>[\s\S]*?<\/div>/g;
    const matches = [...html.matchAll(actions)];
    if (matches.length !== 1 || html.split('data-ccg-credits-prefilled=').length !== 2) return null;
    const staged = matches[0][0] + '\n\n                    ' + credits;
    if (html.split(staged).length !== 2) return null;
    html = html.replace(staged, () => matches[0][0]);
  }
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(slug || ''))) return null;

  const stagedHero = '<section class="game-hero game-hero--has-box3d" data-ccg-box3d-prefilled="true">';
  const sourceHero = '<section class="game-hero">';
  const stagedSlot = 'class="game-hero__box3d"';
  const sourceSlot = 'class="game-hero__box3d" hidden';
  if (html.split(stagedHero).length !== 2 || html.split(stagedSlot).length !== 2) return null;

  const imgPattern = /(<img class="game-hero__box3d-img"\s*)src="(\/resources\/images\/games\/boxes-3d\/([^"]+)\.webp)" alt="([^"]*)"/g;
  const matches = [...html.matchAll(imgPattern)];
  if (matches.length !== 1) return null;
  const filenames = [slug, slug[0].toUpperCase() + slug.slice(1), slug.toUpperCase()];
  const expectedAlt = '3D box artwork for ' + slug.replaceAll('-', ' ');
  if (!filenames.includes(matches[0][3]) || matches[0][4] !== expectedAlt) return null;

  html = html.replace(stagedHero, sourceHero).replace(stagedSlot, sourceSlot);
  return html.replace(imgPattern, (_all, prefix) => prefix + 'alt=""');
}

// Existing-game recovery must prove the deployed bytes are the current main output
// and that the saved source revision is an ancestor of that main commit.
export function savedRevisionMatchesLive({
  liveHtml = '',
  repositoryHtml = '',
  comparison = null,
  pageCommitComparison = null,
  slug = '',
  sourceGame
} = {}) {
  // Existing-game edits already have a page at the canonical URL. Its last
  // committed generated revision must be *after* the saved source commit.
  // Comparing only current-main HTML to live HTML can otherwise match the
  // old version even though the edit has not been published.
  const pageStatus = String(pageCommitComparison?.status || '').toLowerCase();
  const pageBehind = Number(pageCommitComparison?.behind_by);
  const pageAhead = Number(pageCommitComparison?.ahead_by);
  const pageRebuiltAfterSource = pageStatus === 'ahead' && pageBehind === 0 && pageAhead >= 1;
  return pageRebuiltAfterSource && revisionAndHtmlMatch({ liveHtml, repositoryHtml, comparison, slug, sourceGame });
}

function mainContainsRevision(comparison) {
  const status = String(comparison?.status || '').toLowerCase();
  return (status === 'ahead' || status === 'identical') && comparison?.behind_by === 0;
}

function revisionAndHtmlMatch({ liveHtml, repositoryHtml, comparison, slug, sourceGame }) {
  return mainContainsRevision(comparison) && Boolean(liveHtml) && Boolean(repositoryHtml) &&
    (String(liveHtml) === String(repositoryHtml) ||
      normaliseDeployedGameHtml(liveHtml, slug, sourceGame) === String(repositoryHtml));
}
