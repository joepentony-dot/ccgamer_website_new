#!/usr/bin/env node

"use strict";

const fs = require("fs");
const path = require("path");
const core = require("./normalize-public-header-shell-core.js");

const MUSIC_PAGE_PATTERN = /^music(?:-|$)/i;
const MUSIC_GLOBAL_FIRST_PAINT_STYLES = Object.freeze([
  "/resources/css/ccg-mode-identity.css",
  "/resources/css/ccg-responsive-safety.css",
  "/resources/css/ccg-responsive-page-polish.css",
  "/resources/css/ccg-sitewide-layout-optimization.css"
]);
const PUBLIC_HEADER_FOUNDATION_STYLES = Object.freeze([
  "/resources/css/ccg-master.css"
]);
const PUBLIC_HEADER_FIRST_PAINT_STYLES = Object.freeze([
  "/resources/css/ccg-nav-viewport-overlay.css",
  "/resources/css/ccg-inner-page-density.css",
  "/resources/css/ccg-scroll-authority.css",
  "/resources/css/ccg-global-search.css",
  "/resources/css/ccg-mode-identity.css",
  "/resources/css/ccg-amiga-mode.css",
  "/resources/css/ccg-amiga-mobile-fix.css",
  "/resources/css/ccg-ui-regression-fixes.css",
  "/resources/css/ccg-engagement-engine.css",
  "/resources/css/ccg-amiga-identity.css",
  "/resources/css/ccg-amiga-mobile-alignment.css",
  "/resources/css/ccg-responsive-safety.css",
  "/resources/css/ccg-responsive-page-polish.css",
  "/resources/css/ccg-sitewide-layout-optimization.css",
  "/resources/css/ccg-nav-labelled-bridge.css"
]);
const MODE_BODY_BOOTSTRAP = '<script data-ccg-first-paint-mode="true">(function(){var mode=document.documentElement.getAttribute("data-ccg-mode");if(mode==="c64"||mode==="amiga"){document.body.setAttribute("data-ccg-mode",mode);document.body.setAttribute("data-mode",mode);}})();</script>';
const PUBLIC_HEADER_EXCLUDED_TOP_LEVEL = new Set(["arcade"]);
const PUBLIC_HEADER_EXCLUDED_FILES = new Set(["index.html", "app-launch.html", "offline.html"]);

function parseArgs(argv) {
  const args = { root: ".", check: false };
  for (let index = 0; index < argv.length; index += 1) {
    const value = argv[index];
    if (value === "--root") {
      args.root = argv[index + 1] || args.root;
      index += 1;
    } else if (value === "--check") {
      args.check = true;
    } else if (value === "--help" || value === "-h") {
      args.help = true;
    } else {
      throw new Error(`Unknown argument: ${value}`);
    }
  }
  return args;
}

function pageType(html) {
  const htmlTag = String(html || "").match(/<html\b[^>]*>/i)?.[0] || "";
  return core.attributeFromTag
    ? core.attributeFromTag(htmlTag, "data-ccg-page")
    : (htmlTag.match(/\bdata-ccg-page\s*=\s*(["'])(.*?)\1/i)?.[2] || "");
}

function isMusicPage(html) {
  return MUSIC_PAGE_PATTERN.test(pageType(html));
}

function hasPublicHeader(html) {
  return /<header\b[^>]*\bdata-ccg-header\b/i.test(String(html || ""));
}

function hasModeIdentityBar(html) {
  return /\bid\s*=\s*(["'])ccgModeIdentityBar\1/i.test(String(html || ""));
}

function isImmediateRedirectShell(html) {
  return /<meta\b(?=[^>]*\bhttp-equiv\s*=\s*(["'])refresh\1)[^>]*>/i.test(String(html || ""));
}

function isSourceRepositoryRoot(root) {
  const absoluteRoot = path.resolve(root);
  return fs.existsSync(path.join(absoluteRoot, ".git"))
    && fs.existsSync(path.join(absoluteRoot, "scripts", "normalize-public-header-shell-core.js"))
    && fs.existsSync(path.join(absoluteRoot, "js", "ccg-music-navigation.js"));
}

function normaliseRelativePath(relativePath) {
  return String(relativePath || "")
    .replace(/\\/g, "/")
    .replace(/^\.\//, "")
    .replace(/^\/+/, "");
}

function shouldInjectPublicHeader(relativePath, html) {
  if (hasPublicHeader(html)) return false;
  if (!/<body\b[^>]*>/i.test(String(html || ""))) return false;
  if (/\bdata-ccg-no-public-header\b/i.test(String(html || ""))) return false;
  if (isImmediateRedirectShell(html)) return false;

  const relative = normaliseRelativePath(relativePath);
  if (!relative) return true;
  if (core.shouldExclude(relative)) return false;
  if (PUBLIC_HEADER_EXCLUDED_FILES.has(relative.toLowerCase())) return false;

  const topLevel = relative.split("/", 1)[0].toLowerCase();
  return !PUBLIC_HEADER_EXCLUDED_TOP_LEVEL.has(topLevel);
}

function resolveMusicHeaderSource(root) {
  const requestedRoot = path.resolve(root);
  const repositoryRoot = path.resolve(__dirname, "..");
  const candidates = [
    path.join(requestedRoot, "js", "ccg-music-navigation.js"),
    path.join(repositoryRoot, "js", "ccg-music-navigation.js")
  ];
  return candidates.find((candidate, index) => fs.existsSync(candidate) && candidates.indexOf(candidate) === index) || "";
}

function readMusicNavigationSource(root) {
  const sourcePath = resolveMusicHeaderSource(root);
  if (!sourcePath) {
    throw new Error(`Music navigation source is missing for staged root: ${path.resolve(root)}`);
  }
  return fs.readFileSync(sourcePath, "utf8");
}

function extractMusicHeaderMarkup(root) {
  const source = readMusicNavigationSource(root);
  const match = source.match(/function\s+headerMarkup\s*\(\)\s*\{\s*return\s*`([\s\S]*?)`;\s*\}/);
  if (!match) {
    throw new Error("Could not extract the canonical Music header markup from js/ccg-music-navigation.js.");
  }

  return match[1]
    .replace(
      'class="ccg-header ccg-header--music-injected" data-ccg-header data-ccg-music-header',
      'class="ccg-header ccg-header--music-static" data-ccg-header data-ccg-music-header data-ccg-music-static-header="true"'
    );
}

function extractMusicStylePaths(root) {
  const source = readMusicNavigationSource(root);
  const match = source.match(/const\s+STYLES\s*=\s*\[([\s\S]*?)\];/);
  if (!match) {
    throw new Error("Could not extract the Music stylesheet contract from js/ccg-music-navigation.js.");
  }

  const styles = Array.from(match[1].matchAll(/["'](\/resources\/css\/[^"']+\.css)["']/g), (entry) => entry[1]);
  if (!styles.length) {
    throw new Error("The Music stylesheet contract is empty.");
  }
  return Array.from(new Set(styles));
}

function rootAbsoluteUrl(value) {
  const raw = String(value || "").trim();
  if (!raw || /^(?:[a-z][a-z0-9+.-]*:|\/\/|\/|#|\?)/i.test(raw)) return raw;
  return `/${raw.replace(/^(?:(?:\.\.\/)+|\.\/)/, "")}`;
}

function rootAbsoluteSrcset(value) {
  return String(value || "")
    .split(",")
    .map((candidate) => {
      const trimmed = candidate.trim();
      if (!trimmed) return trimmed;
      const parts = trimmed.split(/\s+/);
      parts[0] = rootAbsoluteUrl(parts[0]);
      return parts.join(" ");
    })
    .join(", ");
}

function absolutiseMasterHeaderMarkup(markup) {
  return String(markup || "")
    .replace(/\b(href|src)\s*=\s*(["'])([^"']*)\2/gi, (_match, attribute, quote, value) => {
      return `${attribute}=${quote}${rootAbsoluteUrl(value)}${quote}`;
    })
    .replace(/\bsrcset\s*=\s*(["'])([^"']*)\1/gi, (_match, quote, value) => {
      return `srcset=${quote}${rootAbsoluteSrcset(value)}${quote}`;
    });
}

function extractMasterHeaderMarkup(root) {
  const sourcePath = path.join(path.resolve(root), "home.html");
  if (!fs.existsSync(sourcePath)) {
    throw new Error(`Canonical home header source is missing for staged root: ${sourcePath}`);
  }

  const source = fs.readFileSync(sourcePath, "utf8");
  const match = source.match(/<header\b[^>]*\bdata-ccg-header\b[^>]*>[\s\S]*?<\/header\s*>/i);
  if (!match) {
    throw new Error("Could not extract the canonical public header from home.html.");
  }
  return absolutiseMasterHeaderMarkup(match[0]);
}

function buildModeIdentityMarkup() {
  return `<aside id="ccgModeIdentityBar" class="ccg-mode-identity" role="status" aria-live="polite" aria-label="Current Commodore display mode" data-mode="c64" data-ccg-music-static-mode-identity="true">
  <div class="ccg-mode-identity__inner">
    <div class="ccg-mode-identity__name">
      <span class="ccg-mode-identity__icon" aria-hidden="true">
        <span class="ccg-mode-identity__c64-mark"><i></i><i></i><i></i><i></i></span>
        <span class="ccg-mode-identity__amiga-mark"><i></i></span>
      </span>
      <span class="ccg-mode-identity__eyebrow">COMMODORE 64 MODE</span>
      <span class="ccg-mode-identity__primary">READY.</span>
    </div>
    <div class="ccg-mode-identity__details">
      <span class="ccg-mode-identity__secondary">64K RAM SYSTEM</span>
      <span class="ccg-mode-identity__separator">•</span>
      <span class="ccg-mode-identity__tertiary">C64 ARCHIVE ONLINE</span>
    </div>
  </div>
</aside>`;
}

function insertAfterBodyOpen(html, markup) {
  const body = String(html || "").match(/<body\b[^>]*>/i);
  if (!body || typeof body.index !== "number") return html;
  const insertAt = body.index + body[0].length;
  return `${html.slice(0, insertAt)}\n${markup}\n${html.slice(insertAt)}`;
}

function insertIntoPageShellOrAfterBody(html, markup) {
  const source = String(html || "");
  const shell = source.match(/<div\b(?=[^>]*\bclass\s*=\s*(["'])[^"']*\bccg-page\b[^"']*\1)[^>]*>/i);
  if (!shell || typeof shell.index !== "number") return insertAfterBodyOpen(source, markup);
  const insertAt = shell.index + shell[0].length;
  return `${source.slice(0, insertAt)}\n${markup}\n${source.slice(insertAt)}`;
}

function insertAfterPublicHeader(html, markup) {
  const source = String(html || "");
  const headerStart = source.search(/<header\b[^>]*\bdata-ccg-header\b[^>]*>/i);
  if (headerStart < 0) return html;
  const headerEndMatch = source.slice(headerStart).match(/<\/header\s*>/i);
  if (!headerEndMatch || typeof headerEndMatch.index !== "number") return html;
  const insertAt = headerStart + headerEndMatch.index + headerEndMatch[0].length;
  return `${source.slice(0, insertAt)}\n${markup}\n${source.slice(insertAt)}`;
}

function insertBeforeHeadClose(html, markup) {
  const closingHead = String(html || "").search(/<\/head\s*>/i);
  if (closingHead < 0) return html;
  return `${html.slice(0, closingHead)}  ${markup}\n${html.slice(closingHead)}`;
}

function hasDirectStylesheet(html, href) {
  const escaped = href.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`<link\\b(?=[^>]*\\brel\\s*=\\s*(["'])[^"']*stylesheet[^"']*\\1)(?=[^>]*\\bhref\\s*=\\s*(["'])${escaped}(?:[?#][^"']*)?\\2)[^>]*>`, "i");
  return pattern.test(String(html || ""));
}

function ensureStyles(html, stylePaths, marker) {
  let output = html;
  stylePaths.forEach((href) => {
    if (hasDirectStylesheet(output, href)) return;
    output = insertBeforeHeadClose(
      output,
      `<link rel="stylesheet" href="${href}" ${marker}="true">`
    );
  });
  return output;
}

function ensureMusicFirstPaintStyles(html, stylePaths) {
  return ensureStyles(html, stylePaths, "data-ccg-music-first-paint-style");
}

function ensurePublicHeaderFoundationStyles(html) {
  return ensureStyles(html, PUBLIC_HEADER_FOUNDATION_STYLES, "data-ccg-public-header-foundation-style");
}

function ensurePublicHeaderFirstPaintStyles(html) {
  if (!hasPublicHeader(html)) return html;
  const links = [...html.matchAll(/<link\b[^>]*>/gi)].map(match => ({
    tag: match[0], index: match.index,
    href: core.normaliseAssetPath(match[0].match(/href=["']([^"']+)/i)?.[1])
  }));
  const owned = links.filter(link => PUBLIC_HEADER_FIRST_PAINT_STYLES.includes(link.href));
  const lastOtherStyle = Math.max(-1, ...links.filter(link =>
    !PUBLIC_HEADER_FIRST_PAINT_STYLES.includes(link.href) && (/rel=["']stylesheet["']/.test(link.tag) || (/rel=["']preload["']/.test(link.tag) && /as=["']style["']/.test(link.tag)))
  ).map(link => link.index));
  if (owned.length === PUBLIC_HEADER_FIRST_PAINT_STYLES.length
      && owned.every((link, index) => link.href === PUBLIC_HEADER_FIRST_PAINT_STYLES[index]
        && /rel="stylesheet"/.test(link.tag) && /data-ccg-public-header-first-paint-style="true"/.test(link.tag))
      && owned[0].index > lastOtherStyle) return html;
  // Scripts/JSON-LD may be enriched later without changing CSS precedence.
  // Preserve their placement when the final stylesheet order is already exact.
  // A preloaded/noscript copy is not an active first-paint dependency. Rebuild
  // this existing final stack in a deterministic order in disposable staging.
  let output = html;
  for (const href of PUBLIC_HEADER_FIRST_PAINT_STYLES) {
    output = output.replace(/<noscript>\s*<link\b[^>]*>\s*<\/noscript>/gi, (tag) =>
      core.normaliseAssetPath(tag.match(/href=["']([^"']+)/i)?.[1]) === href ? "" : tag);
    output = output.replace(/[ \t]*<link\b[^>]*>[ \t]*(?:\r?\n)?/gi, (tag) =>
      core.normaliseAssetPath(tag.match(/href=["']([^"']+)/i)?.[1]) === href ? "" : tag);
  }
  // Remove only blank lines left by the owned tags; retain surrounding HTML.
  output = output.replace(/^[ \t]+$/gm, "");
  return ensureStyles(output, PUBLIC_HEADER_FIRST_PAINT_STYLES, "data-ccg-public-header-first-paint-style");
}

function prepareMusicFirstPaintShell(html, options = {}) {
  if (!isMusicPage(html)) {
    return {
      html,
      applicable: false,
      changed: false,
      headerInserted: false,
      modeIdentityInserted: false
    };
  }

  const root = options.root || path.resolve(__dirname, "..");
  const musicStyles = options.musicStylePaths || extractMusicStylePaths(root);
  const stylePaths = Array.from(new Set([...musicStyles, ...MUSIC_GLOBAL_FIRST_PAINT_STYLES]));
  let output = ensureMusicFirstPaintStyles(html, stylePaths);
  let headerInserted = false;
  let modeIdentityInserted = false;

  if (!hasPublicHeader(output)) {
    const headerMarkup = options.musicHeaderMarkup || extractMusicHeaderMarkup(root);
    output = insertAfterBodyOpen(output, headerMarkup);
    headerInserted = true;
  }

  if (!hasPublicHeader(output)) {
    throw new Error("Music page has no usable <body> element for first-paint header insertion.");
  }

  if (!hasModeIdentityBar(output)) {
    output = insertAfterPublicHeader(output, buildModeIdentityMarkup());
    modeIdentityInserted = true;
  }

  if (!hasModeIdentityBar(output)) {
    throw new Error("Music page has no usable public header for first-paint mode identity insertion.");
  }

  return {
    html: output,
    applicable: true,
    changed: output !== html,
    headerInserted,
    modeIdentityInserted
  };
}

function preparePublicFirstPaintShell(html, options = {}) {
  const relativePath = options.relativePath || "";
  if (!shouldInjectPublicHeader(relativePath, html)) {
    return {
      html,
      applicable: hasPublicHeader(html),
      changed: false,
      headerInserted: false
    };
  }

  const root = options.root || path.resolve(__dirname, "..");
  const headerMarkup = options.masterHeaderMarkup || extractMasterHeaderMarkup(root);
  let output = ensurePublicHeaderFoundationStyles(html);
  output = insertIntoPageShellOrAfterBody(output, headerMarkup);

  if (!hasPublicHeader(output)) {
    throw new Error(`Public page has no usable insertion point for the canonical header: ${relativePath || "<inline HTML>"}`);
  }

  return {
    html: output,
    applicable: true,
    changed: output !== html,
    headerInserted: true
  };
}

// Preserve the existing publisher record HTML and activate its already-used
// directory styling before first paint. Index and unrelated page types are excluded.
function applyPublisherRecordFirstPaint(html) {
  if (pageType(html) !== "publisher-single") return html;
  const body = html.match(/<body\b[^>]*>/i)?.[0];
  if (!body || !/\bdata-publisher=["'][^"']+["']/.test(body) ||
      !/\bid=["']publisherGameGrid["']/.test(html) ||
      !/\bclass=["'][^"']*\bccg-publisher-single\b/.test(body)) {
    throw new Error("Publisher first-paint record contract missing");
  }
  const marker = body.match(/\bdata-ccg-directory\s*=\s*(["'])(.*?)\1/);
  if (marker && marker[2] !== "publisher-record") throw new Error("Unexpected publisher directory kind");
  let output = marker ? html : html.replace(body, body.slice(0,-1) + ' data-ccg-directory="publisher-record">');
  // Reuse the existing publisher-only thumbnail frame. Legacy generated cards
  // used __media while the owning stylesheet targets __image.
  output = output.replace(/<article\b[^>]*\bdata-publisher-game-card\b[^>]*>[\s\S]*?<\/article>/gi, card =>
    card.replace(/class="ccg-publisher-game-card__media"/g, 'class="ccg-publisher-game-card__media ccg-publisher-game-card__image"'));
  const fontHints = "<link rel=\"preconnect\" href=\"https://fonts.googleapis.com\">\n    <link rel=\"preconnect\" href=\"https://fonts.gstatic.com\" crossorigin>";
  const existingHints = [...output.matchAll(/<link\b[^>]*>/gi)].filter(m => /\brel=["\']preconnect["\']/i.test(m[0]) && /\bhref=["\']https:\/\/fonts\.(?:googleapis|gstatic)\.com["\']/i.test(m[0]));
  if (existingHints.length === 0) {
    const master = /<link\b[^>]*href=["\']\/resources\/css\/ccg-master\.css["\'][^>]*>/i;
    if (!master.test(output)) throw new Error("Publisher master stylesheet missing");
    output = output.replace(master, match => fontHints + "\n    " + match);
  } else if (existingHints.length !== 2 || !output.includes(fontHints)) {
    throw new Error("Ambiguous publisher font preconnect hints");
  }
  const href = "/resources/css/ccg-archive-directory.css";
  const links = [...output.matchAll(/<link\b[^>]*>/gi)].filter(m => core.normaliseAssetPath(m[0].match(/href=["']([^"']+)/i)?.[1]) === href);
  if (links.length > 1 || (links.length === 1 && !hasDirectStylesheet(output,href))) throw new Error("Ambiguous publisher directory stylesheet");
  if (links.length === 0) output = insertBeforeHeadClose(output, '<link rel="stylesheet" href="' + href + '" data-ccg-archive-directory-style="true">');
  return output;
}

function normaliseHtml(html, options = {}) {
  const stagedMusic = prepareMusicFirstPaintShell(html, options);
  let output = stagedMusic.changed ? stagedMusic.html : html;
  const stagedPublic = preparePublicFirstPaintShell(output, options);
  if (stagedPublic.changed) output = stagedPublic.html;

  const result = core.normaliseHtml(output);
  let finalHtml = result.html;
  if (result.applicable && hasPublicHeader(finalHtml)) {
    if (["home", "single-game"].includes(pageType(finalHtml)) && !finalHtml.includes('data-ccg-first-paint-mode="true"')) {
      finalHtml = insertAfterBodyOpen(finalHtml, MODE_BODY_BOOTSTRAP);
    }
    if (["home", "single-game"].includes(pageType(finalHtml)) && !hasModeIdentityBar(finalHtml)) {
      finalHtml = insertAfterPublicHeader(finalHtml, buildModeIdentityMarkup());
    }
    if (pageType(finalHtml) === "single-game") {
      const title = finalHtml.match(/<h1\b[^>]*id=["']gameHeroTitle["'][^>]*>([^<]+)<\/h1>/i)?.[1];
      if (title && !finalHtml.includes('data-ccg-engagement-breadcrumbs="true"')) {
        const crumbs = `<nav class="ccg-engagement-breadcrumbs" aria-label="Breadcrumb" data-ccg-engagement-breadcrumbs="true"><ol class="ccg-engagement-breadcrumbs__list"><li class="ccg-engagement-breadcrumbs__item"><a href="/home.html" data-ccg-breadcrumb="Home">Home</a></li><li class="ccg-engagement-breadcrumbs__item"><a href="/games/" data-ccg-breadcrumb="Games">Games</a></li><li class="ccg-engagement-breadcrumbs__item"><span aria-current="page">${title}</span></li></ol></nav>`;
        finalHtml = finalHtml.replace(/(<main\b[^>]*>)/i, `$1${crumbs}`);
      }
    }
    if (options.publisherRecordFirstPaint) finalHtml = applyPublisherRecordFirstPaint(finalHtml);
    finalHtml = ensurePublicHeaderFirstPaintStyles(finalHtml);
  }

  return {
    ...result,
    html: finalHtml,
    changed: finalHtml !== html,
    musicStaticHeaderInserted: stagedMusic.headerInserted,
    musicStaticModeIdentityInserted: stagedMusic.modeIdentityInserted,
    publicHeaderInserted: stagedPublic.headerInserted
  };
}

// Catalogue-wide first-paint font rollout: exact audited snapshot, not a
// wildcard. Newly published routes remain on the original CSS until audited.
// Keep the admin reversal allowlist in sync (tested against every route).
const GAME_FONT_PILOT_ROUTES = Object.freeze([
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
].map(slug => "games/" + slug + "/index.html"));
const GAME_FONT_PILOT_MASTER = "/resources/css/ccg-master-game-font-pilot.css";
const GAME_FONT_ORIGINAL_LINK = "https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700&family=Roboto:wght@300;400;500;700&display=swap";
const GAME_FONT_COMBINED_LINK = "https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&family=Roboto:wght@300;400;500;700&display=swap";
const GAME_FONT_MASTER_IMPORT = "@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700;800;900&display=swap');";

function deriveGameFontPilotCss(masterCss) {
  // Fail closed on a changed font contract rather than silently drop weights.
  if (masterCss.split(GAME_FONT_MASTER_IMPORT).length !== 2
      || (masterCss.match(/@import\b/gi) || []).length !== 1) {
    throw new Error("Game font pilot: master import contract changed.");
  }
  return masterCss.replace(GAME_FONT_MASTER_IMPORT, "");
}

function prepareGameFontPilot(root, check = false) {
  if (isSourceRepositoryRoot(root)) return false;
  const routes = GAME_FONT_PILOT_ROUTES.filter(route => fs.existsSync(path.join(root, route)));
  if (!routes.length) return false;
  const css = deriveGameFontPilotCss(fs.readFileSync(path.join(root, "resources/css/ccg-master.css"), "utf8"));
  const destination = path.join(root, GAME_FONT_PILOT_MASTER.slice(1));
  const prior = fs.existsSync(destination) ? fs.readFileSync(destination, "utf8") : null;
  if (prior !== css) {
    if (check) throw new Error("Game font pilot: generated master copy missing or stale.");
    fs.writeFileSync(destination, css, "utf8");
  }
  return true;
}

function applyGameFontPilot(html, relativePath) {
  if (!GAME_FONT_PILOT_ROUTES.includes(relativePath)) return html;
  if (pageType(html) !== "single-game" || !hasPublicHeader(html)) {
    throw new Error("Game font pilot: unexpected canonical page " + relativePath);
  }
  const headEnd = html.indexOf("</head>");
  if (headEnd < 0) throw new Error("Game font pilot: missing head " + relativePath);
  const head = html.slice(0, headEnd);
  const links = [...head.matchAll(/<link\b[^>]*>/gi)].map(match => ({
    tag: match[0],
    href: match[0].match(/\bhref\s*=\s*(["'])(.*?)\1/i)?.[2] || "",
    rel: match[0].match(/\brel\s*=\s*(["'])(.*?)\1/i)?.[2] || "",
    index: match.index
  }));
  const fontLinks = links.filter(link => link.rel === "stylesheet" && [GAME_FONT_ORIGINAL_LINK, GAME_FONT_COMBINED_LINK].includes(link.href));
  const masterLinks = links.filter(link => link.rel === "stylesheet" && ["/resources/css/ccg-master.css", GAME_FONT_PILOT_MASTER].includes(link.href));
  if (fontLinks.length !== 1 || masterLinks.length !== 1
      || fontLinks[0].index > masterLinks[0].index
      || links.some(link => link.rel === "stylesheet" && link.href.startsWith("https://fonts.googleapis.com/") && link !== fontLinks[0])) {
    throw new Error("Game font pilot: ambiguous font or master links " + relativePath);
  }
  const font = fontLinks[0], master = masterLinks[0];
  const original = font.href === GAME_FONT_ORIGINAL_LINK && master.href === "/resources/css/ccg-master.css";
  const applied = font.href === GAME_FONT_COMBINED_LINK && master.href === GAME_FONT_PILOT_MASTER;
  if (!original && !applied) throw new Error("Game font pilot: partially applied " + relativePath);
  if (applied) return html;
  return head.replace(font.tag, font.tag.replace(GAME_FONT_ORIGINAL_LINK, GAME_FONT_COMBINED_LINK))
    .replace(master.tag, master.tag.replace("/resources/css/ccg-master.css", GAME_FONT_PILOT_MASTER))
    + html.slice(headEnd);
}

function walkHtmlFiles(root) {
  const files = [];
  const stack = [root];
  while (stack.length) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    entries.forEach((entry) => {
      const absolute = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(absolute);
      else if (entry.isFile() && entry.name.toLowerCase().endsWith(".html")) files.push(absolute);
    });
  }
  return files.sort();
}

function processRoot(root, { check = false } = {}) {
  const absoluteRoot = path.resolve(root);
  if (!fs.existsSync(absoluteRoot) || !fs.statSync(absoluteRoot).isDirectory()) {
    throw new Error(`Root directory does not exist: ${absoluteRoot}`);
  }

  const sourceRepositoryRoot = isSourceRepositoryRoot(absoluteRoot);
  const gameFontPilot = !sourceRepositoryRoot && prepareGameFontPilot(absoluteRoot, check);
  const publisherRecordFirstPaint = !sourceRepositoryRoot && fs.existsSync(path.join(absoluteRoot, 'games/publishers/publishers.json'));
  const summary = {
    scanned: 0,
    applicable: 0,
    changed: 0,
    musicHeadersInserted: 0,
    musicModeIdentitiesInserted: 0,
    publicHeadersInserted: 0,
    malformed: [],
    excluded: 0
  };

  let musicHeaderMarkup = "";
  let musicStylePaths = null;
  let masterHeaderMarkup = "";
  walkHtmlFiles(absoluteRoot).forEach((filePath) => {
    const relative = path.relative(absoluteRoot, filePath).replace(/\\/g, "/");
    summary.scanned += 1;
    if (core.shouldExclude(relative)) {
      summary.excluded += 1;
      return;
    }

    const original = fs.readFileSync(filePath, "utf8");
    const stagedMusicPage = !sourceRepositoryRoot && isMusicPage(original);
    if (stagedMusicPage && !musicStylePaths) {
      musicStylePaths = extractMusicStylePaths(absoluteRoot);
      musicHeaderMarkup = extractMusicHeaderMarkup(absoluteRoot);
    }

    const stagedGenericPage = !sourceRepositoryRoot
      && !stagedMusicPage
      && shouldInjectPublicHeader(relative, original);
    if (stagedGenericPage && !masterHeaderMarkup) {
      masterHeaderMarkup = extractMasterHeaderMarkup(absoluteRoot);
    }

    const result = sourceRepositoryRoot
      ? core.normaliseHtml(original)
      : normaliseHtml(original, {
          root: absoluteRoot,
          relativePath: relative,
          publisherRecordFirstPaint: publisherRecordFirstPaint && /^games\/publishers\/[a-z0-9][a-z0-9-]*\/index\.html$/.test(relative),
          masterHeaderMarkup: stagedGenericPage ? masterHeaderMarkup : undefined,
          musicHeaderMarkup: stagedMusicPage ? musicHeaderMarkup : undefined,
          musicStylePaths: stagedMusicPage ? musicStylePaths : undefined
        });

    if (result.malformed) {
      summary.malformed.push(relative);
      return;
    }
    if (!result.applicable) return;

    summary.applicable += 1;
    if (result.musicStaticHeaderInserted) summary.musicHeadersInserted += 1;
    if (result.musicStaticModeIdentityInserted) summary.musicModeIdentitiesInserted += 1;
    if (result.publicHeaderInserted) summary.publicHeadersInserted += 1;
    const stagedHtml = gameFontPilot ? applyGameFontPilot(result.html, relative) : result.html;
    if (stagedHtml === original) return;
    summary.changed += 1;
    if (!check) fs.writeFileSync(filePath, stagedHtml, "utf8");
  });

  if (summary.malformed.length) {
    throw new Error(`Shared-header pages missing a replaceable nav/actions contract: ${summary.malformed.join(", ")}`);
  }

  return summary;
}

function printSummary(summary, check) {
  const mode = check ? "check" : "normalise";
  console.log(
    `Public header shell ${mode}: scanned ${summary.scanned} HTML files; ${summary.applicable} shared-header pages; ` +
    `${summary.publicHeadersInserted} site-wide public header insertions; ` +
    `${summary.musicHeadersInserted} Music first-paint header insertions; ` +
    `${summary.musicModeIdentitiesInserted} Music first-paint mode identity insertions; ` +
    `${summary.changed} ${check ? "would change" : "changed"}; ${summary.excluded} excluded.`
  );
}

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log("Usage: node scripts/normalize-public-header-shell.js [--root <directory>] [--check]");
    return;
  }

  const summary = processRoot(args.root, { check: args.check });
  printSummary(summary, args.check);
  if (args.check && summary.changed > 0) {
    console.error(`Public header shell is not canonical on ${summary.changed} staged page(s).`);
    process.exitCode = 1;
  }
}

module.exports = {
  applyPublisherRecordFirstPaint,
  ...core,
  MUSIC_GLOBAL_FIRST_PAINT_STYLES,
  MODE_BODY_BOOTSTRAP,
  PUBLIC_HEADER_FOUNDATION_STYLES,
  PUBLIC_HEADER_FIRST_PAINT_STYLES,
  PUBLIC_HEADER_EXCLUDED_TOP_LEVEL,
  PUBLIC_HEADER_EXCLUDED_FILES,
  isMusicPage,
  hasPublicHeader,
  hasModeIdentityBar,
  isImmediateRedirectShell,
  isSourceRepositoryRoot,
  normaliseRelativePath,
  shouldInjectPublicHeader,
  resolveMusicHeaderSource,
  readMusicNavigationSource,
  extractMusicHeaderMarkup,
  extractMusicStylePaths,
  rootAbsoluteUrl,
  rootAbsoluteSrcset,
  absolutiseMasterHeaderMarkup,
  extractMasterHeaderMarkup,
  buildModeIdentityMarkup,
  ensureMusicFirstPaintStyles,
  ensurePublicHeaderFoundationStyles,
  ensurePublicHeaderFirstPaintStyles,
  prepareMusicFirstPaintShell,
  preparePublicFirstPaintShell,
  normaliseHtml,
  GAME_FONT_PILOT_ROUTES,
  GAME_FONT_PILOT_MASTER,
  GAME_FONT_ORIGINAL_LINK,
  GAME_FONT_COMBINED_LINK,
  GAME_FONT_MASTER_IMPORT,
  deriveGameFontPilotCss,
  prepareGameFontPilot,
  applyGameFontPilot,
  processRoot
};

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`Public header shell normalisation failed: ${error.message}`);
    process.exit(1);
  }
}
