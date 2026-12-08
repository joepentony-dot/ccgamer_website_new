#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
const gameOutputUtils = require("./game-output-utils");
const { buildSnippet, editionPageTitle } = require("../js/ccg-game-seo-snippet.js");

const SITE_ROOT = gameOutputUtils.SITE_ORIGIN;

const repoRoot = path.resolve(__dirname, "..");
const gamesDir = path.join(repoRoot, "games");
const gamesJsonPath = path.join(gamesDir, "games.json");
const thumbnailsDir = path.join(repoRoot, "resources", "images", "thumbnails", "all");
const RESERVED_GAME_DIRS = new Set(["collections", "genres"]);
const REMOVE_STALE_GAME_OUTPUTS = process.env.CCG_REMOVE_STALE_GAME_OUTPUTS === "1";

function toGameId(slug) {
    return gameOutputUtils.slugToGameId(slug).replace(/-/g, "_");
}

function stripHtml(text) {
    return String(text || "").replace(/<[^>]*>/g, "").trim();
}

function escapeHtml(text) {
    return String(text || "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/\"/g, "&quot;")
        .replace(/'/g, "&#39;");
}

// The authoritative SEO generator owns the Google description. Reuse its
// decoded text for social cards rather than replacing it with generic copy.
function decodeHtmlDescription(value) {
    const named = { amp: "&", quot: '"', apos: "'", lt: "<", gt: ">", nbsp: " " };
    return String(value || "").replace(/&(#x[0-9a-f]+|#[0-9]+|amp|quot|apos|lt|gt|nbsp);/gi, (entity, code) => {
        if (code[0] === "#") {
            const hex = code[1].toLowerCase() === "x";
            const number = Number.parseInt(code.slice(hex ? 2 : 1), hex ? 16 : 10);
            return Number.isInteger(number) && number >= 0 && number <= 0x10ffff &&
                !(number >= 0xd800 && number <= 0xdfff)
                ? String.fromCodePoint(number)
                : entity;
        }
        return named[code.toLowerCase()] || entity;
    });
}

function existingMetaDescription(html) {
    for (const found of String(html || "").matchAll(/<meta\b[^>]*>/gi)) {
        const attributes = {};
        for (const attr of found[0].matchAll(/([^\s=/>]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)) {
            attributes[attr[1].toLowerCase()] = attr[2] ?? attr[3] ?? attr[4] ?? "";
        }
        if (String(attributes.name || "").toLowerCase() === "description") {
            return decodeHtmlDescription(attributes.content).trim();
        }
    }
    return "";
}

function normalizeSlug(game) {
    return gameOutputUtils.normalizeGameSlug(game.slug, game.title);
}

function detectPlatform(game) {
    const raw = String(game.system || game.platform || "").trim().toLowerCase();
    if (raw === "amiga" || raw.includes("amiga")) return "Amiga";
    return "Commodore 64";
}

function normalizePlatformShort(game) {
    const raw = String(game.system || game.platform || "").trim().toLowerCase();
    if (raw === "amiga" || raw.includes("amiga")) return "Amiga";
    return "C64";
}

function buildDescription(game, title, platform) {
    const raw = stripHtml(game.description || game.desc || "");
    if (raw) return raw.length <= 300 ? raw : `${raw.slice(0, 297).trim()}...`;
    return `${title} is a retro ${platform} title featured on Cheeky Commodore Gamer with screenshots, game information, manual links and video coverage.`;
}

function getThumbnailFilename(game, slug) {
    const raw = String(game.thumbnail || "").trim();
    const fallback = `${slug.replace(/-/g, "_")}_europe.jpg`;
    if (!raw) return fallback;
    return raw.includes("/") ? path.basename(raw) : raw;
}

function getImageMetadata(filePath) {
    const extension = path.extname(filePath).toLowerCase();
    const mimeByExtension = {
        ".jpg": "image/jpeg",
        ".jpeg": "image/jpeg",
        ".png": "image/png",
        ".gif": "image/gif",
        ".webp": "image/webp"
    };
    const metadata = {
        mimeType: mimeByExtension[extension] || "image/jpeg",
        width: 0,
        height: 0
    };

    if (!fs.existsSync(filePath)) return metadata;

    const buffer = fs.readFileSync(filePath);
    const isPng = buffer.length >= 24 &&
        buffer[0] === 0x89 &&
        buffer.toString("ascii", 1, 4) === "PNG";
    const isGif = buffer.length >= 10 &&
        (buffer.toString("ascii", 0, 6) === "GIF87a" || buffer.toString("ascii", 0, 6) === "GIF89a");
    const isWebp = buffer.length >= 30 &&
        buffer.toString("ascii", 0, 4) === "RIFF" &&
        buffer.toString("ascii", 8, 12) === "WEBP";
    const isJpeg = buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8;

    // Dimensions are detected from the actual bytes. MIME follows the public
    // filename because GitHub Pages derives its Content-Type from that suffix.
    if (isPng) {
        metadata.width = buffer.readUInt32BE(16);
        metadata.height = buffer.readUInt32BE(20);
        return metadata;
    }
    if (isGif) {
        metadata.width = buffer.readUInt16LE(6);
        metadata.height = buffer.readUInt16LE(8);
        return metadata;
    }
    if (isWebp) {
        const chunkType = buffer.toString("ascii", 12, 16);
        if (chunkType === "VP8X") {
            metadata.width = 1 + buffer.readUIntLE(24, 3);
            metadata.height = 1 + buffer.readUIntLE(27, 3);
            return metadata;
        }
        // Ordinary browser-generated WebP files often use the VP8 lossy
        // bitstream, rather than the extended VP8X container.
        if (chunkType === "VP8 " && buffer.length >= 30 &&
            buffer[23] === 0x9d && buffer[24] === 0x01 && buffer[25] === 0x2a) {
            metadata.width = buffer.readUInt16LE(26) & 0x3fff;
            metadata.height = buffer.readUInt16LE(28) & 0x3fff;
            return metadata;
        }
        if (chunkType === "VP8L" && buffer.length >= 25 && buffer[20] === 0x2f) {
            const dimensions = buffer.readUInt32LE(21);
            metadata.width = 1 + (dimensions & 0x3fff);
            metadata.height = 1 + ((dimensions >>> 14) & 0x3fff);
            return metadata;
        }
    }
    if (isJpeg) {
        let offset = 2;
        while (offset + 9 < buffer.length) {
            if (buffer[offset] !== 0xff) {
                offset += 1;
                continue;
            }
            const marker = buffer[offset + 1];
            const segmentLength = buffer.readUInt16BE(offset + 2);
            if (segmentLength < 2) break;
            if (
                (marker >= 0xc0 && marker <= 0xc3) ||
                (marker >= 0xc5 && marker <= 0xc7) ||
                (marker >= 0xc9 && marker <= 0xcb) ||
                (marker >= 0xcd && marker <= 0xcf)
            ) {
                metadata.height = buffer.readUInt16BE(offset + 5);
                metadata.width = buffer.readUInt16BE(offset + 7);
                return metadata;
            }
            offset += 2 + segmentLength;
        }
    }
    return metadata;
}

function validateForGeneration(game, slug, gamesBySlug) {
    const issues = [];

    if (!slug) issues.push("missing slug");
    if (!game.title) issues.push("missing title");
    if (!gamesBySlug.has(slug)) issues.push("games.json entry lookup failed for slug");

    const thumbnailFile = getThumbnailFilename(game, slug);
    const expectedThumbnail = thumbnailFile;
    const canonicalUrl = gameOutputUtils.getGameCanonicalUrl(slug, SITE_ROOT);
    const ogImage = `${SITE_ROOT}/resources/images/thumbnails/all/${expectedThumbnail}`;
    const thumbnailPath = path.join(thumbnailsDir, expectedThumbnail);
    const imageMetadata = getImageMetadata(thumbnailPath);

    if (!thumbnailFile) issues.push('missing thumbnail');
    if (!fs.existsSync(thumbnailPath)) issues.push(`missing thumbnail file ${expectedThumbnail}`);
    if (fs.existsSync(thumbnailPath) && (!imageMetadata.width || !imageMetadata.height)) {
        issues.push(`unreadable thumbnail dimensions for ${expectedThumbnail}`);
    }
    if (!canonicalUrl.endsWith(`/games/${slug}/`)) issues.push("canonical URL mismatch");
    if (!ogImage.endsWith(`/resources/images/thumbnails/all/${expectedThumbnail}`)) issues.push("OpenGraph image path mismatch");

    return {
        issues,
        expectedThumbnail,
        canonicalUrl,
        ogImage,
        imageMetadata
    };
}

function validateGamesForGeneration(games) {
    const errors = [];
    const slugMap = new Map();

    if (!Array.isArray(games)) {
        errors.push("games.json must contain a top-level array.");
        return errors;
    }

    for (let index = 0; index < games.length; index += 1) {
        const game = games[index] || {};
        const title = stripHtml(game.title || "");
        const slug = normalizeSlug(game);
        const thumbnail = getThumbnailFilename(game, slug);

        if (!slug) {
            errors.push(`Entry ${index + 1} (${title || "untitled"}) is missing a valid slug.`);
        } else {
            if (!slugMap.has(slug)) slugMap.set(slug, []);
            slugMap.get(slug).push({ index: index + 1, title });
        }

        if (!thumbnail) {
            errors.push(`Entry ${index + 1} (${title || slug || "unknown"}) is missing thumbnail.`);
            continue;
        }

        const thumbnailPath = path.join(thumbnailsDir, thumbnail);
        if (!fs.existsSync(thumbnailPath)) {
            errors.push(`Missing thumbnail for ${title || slug || "unknown"}: resources/images/thumbnails/all/${thumbnail}`);
        }
    }

    for (const [slug, entries] of slugMap.entries()) {
        if (entries.length > 1) {
            const detail = entries
                .map((entry) => `#${entry.index}${entry.title ? ` (${entry.title})` : ""}`)
                .join(", ");
            errors.push(`Duplicate slug "${slug}" found in entries: ${detail}`);
        }
    }

    return errors;
}

function extractTagValue(html, pattern) {
    const match = String(html || "").match(pattern);
    return match ? match[1].trim() : "";
}

function normalizeHtmlForComparison(html) {
    return String(html || "").replace(/\r\n/g, "\n").trim();
}

function buildRedirectStubHtml(slug, canonicalUrl, title = "Game", description = "") {
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="robots" content="noindex,follow">
<meta http-equiv="refresh" content="0; url=/games/${escapeHtml(slug)}/">
<script>
(function(){
  window.location.replace(
    "/games/${escapeHtml(slug)}/" +
    window.location.search +
    window.location.hash
  );
})();
</script>
<title>${escapeHtml(title)} | Cheeky Commodore Gamer</title>
<meta name="description" content="${escapeHtml(description)}">
<link rel="canonical" href="${escapeHtml(canonicalUrl)}">
</head>
<body></body>
</html>
`;
}

function getExpectedPageArtifacts(game, slug, validation, canonicalPath) {
    const title = stripHtml(game.title || "Game");
    const platformLong = detectPlatform(game);
    const schemaDescription = buildDescription(game, title, platformLong);
    const existingHtml = fs.existsSync(canonicalPath)
        ? fs.readFileSync(canonicalPath, "utf8")
        : "";
    const fallbackDescription = `${title} on ${platformLong} — screenshots, manual, downloads and video.`;

    return {
        title,
        description: fallbackDescription,
        canonicalHtml: buildCanonicalHtml({
            slug,
            game,
            title,
            schemaDescription,
            canonicalUrl: validation.canonicalUrl,
            ogImage: validation.ogImage,
            platformLong,
            imageMetadata: validation.imageMetadata,
            existingHtml
        }),
        redirectStubHtml: buildRedirectStubHtml(
            slug,
            validation.canonicalUrl,
            title,
            fallbackDescription
        )
    };
}

function getCanonicalRewriteReason(filePath, expected) {
    if (!fs.existsSync(filePath)) return "missing canonical page";
    const html = fs.readFileSync(filePath, "utf8");
    if (normalizeHtmlForComparison(html) !== normalizeHtmlForComparison(expected.canonicalHtml)) {
        return "canonical wrapper changed";
    }
    return "";
}

function getRedirectStubRewriteReason(filePath, _expectedHtml) {
    if (!fs.existsSync(filePath)) return "missing redirect stub";
    return "";
}

function toTokenList(value) {
    if (Array.isArray(value)) {
        return value.map(item => String(item || "").trim()).filter(Boolean);
    }
    return String(value || "")
        .split(",")
        .map(item => item.trim())
        .filter(Boolean);
}

function firstNonEmpty(values) {
    for (const value of values) {
        const text = String(value || "").trim();
        if (text) return text;
    }
    return "";
}

function buildVideoGameSchema({
    game,
    title,
    description,
    canonicalUrl,
    ogImage,
    year,
    platformLong
}) {
    const schema = {
        "@type": "VideoGame",
        "@id": `${canonicalUrl}#game`,
        name: title,
        description,
        url: canonicalUrl
    };

    if (String(year || "").trim()) schema.datePublished = String(year).trim();
    if (String(platformLong || "").trim()) schema.gamePlatform = String(platformLong).trim();

    const genres = toTokenList(game?.genres);
    if (genres.length === 1) schema.genre = genres[0];
    if (genres.length > 1) schema.genre = genres;

    const publisherName = firstNonEmpty([
        ...(Array.isArray(game?.credits?.publisher)
            ? game.credits.publisher
            : [game?.credits?.publisher]),
        game?.publisher
    ]);
    if (publisherName) {
        schema.publisher = {
            "@type": "Organization",
            name: publisherName
        };
    }

    if (String(ogImage || "").trim()) schema.image = ogImage;
    return schema;
}

function buildVideoObjectSchema({ title, description, videoId, canonicalUrl }) {
    if (!videoId) return null;
    return {
        "@type": "VideoObject",
        name: `${title} Gameplay Video`,
        description,
        thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        embedUrl: `https://www.youtube.com/embed/${videoId}`,
        url: canonicalUrl
    };
}

function buildBreadcrumbSchema({ canonicalUrl, title }) {
    return {
        "@type": "BreadcrumbList",
        "@id": `${canonicalUrl}#breadcrumb`,
        itemListElement: [
            {
                "@type": "ListItem",
                position: 1,
                name: "Home",
                item: SITE_ROOT
            },
            {
                "@type": "ListItem",
                position: 2,
                name: "Games",
                item: `${SITE_ROOT}/games/`
            },
            {
                "@type": "ListItem",
                position: 3,
                name: title,
                item: canonicalUrl
            }
        ]
    };
}

function buildGameSchemaGraph(args) {
    return {
        "@context": "https://schema.org",
        "@graph": [
            buildVideoGameSchema(args),
            buildBreadcrumbSchema(args)
        ]
    };
}

function serializeSchemaForHtml(schema) {
    return JSON.stringify(schema)
        .replace(/</g, "\\u003c")
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");
}

function buildSocialMetaBlock({
    title,
    description,
    canonicalUrl,
    ogImage,
    imageMetadata
}) {
    const imageAlt = `${title} game preview on Cheeky Commodore Gamer`;
    const width = Number(imageMetadata?.width || 0);
    const height = Number(imageMetadata?.height || 0);
    const mimeType = String(imageMetadata?.mimeType || "image/jpeg");

    return [
        `    <meta property="og:type" content="website">`,
        `    <meta property="og:site_name" content="Cheeky Commodore Gamer">`,
        `    <meta property="og:url" id="game-og-url" content="${escapeHtml(canonicalUrl)}">`,
        `    <meta property="og:title" id="game-og-title" content="${escapeHtml(title)}">`,
        `    <meta property="og:description" id="game-og-description" content="${escapeHtml(description)}">`,
        `    <meta property="og:image" id="game-og-image" content="${escapeHtml(ogImage)}">`,
        `    <meta property="og:image:secure_url" content="${escapeHtml(ogImage)}">`,
        `    <meta property="og:image:type" content="${escapeHtml(mimeType)}">`,
        ...(width ? [`    <meta property="og:image:width" content="${width}">`] : []),
        ...(height ? [`    <meta property="og:image:height" content="${height}">`] : []),
        `    <meta property="og:image:alt" content="${escapeHtml(imageAlt)}">`,
        `    <meta name="twitter:card" content="summary_large_image">`,
        `    <meta name="twitter:title" id="game-twitter-title" content="${escapeHtml(title)}">`,
        `    <meta name="twitter:description" id="game-twitter-description" content="${escapeHtml(description)}">`,
        `    <meta name="twitter:image" id="game-twitter-image" content="${escapeHtml(ogImage)}">`,
        `    <meta name="twitter:image:alt" content="${escapeHtml(imageAlt)}">`,
        `    <meta name="twitter:url" content="${escapeHtml(canonicalUrl)}">`
    ].join("\n");
}

function upsertSocialMeta(html, socialMetaBlock) {
    const managedKeys = [
        ["property", "og:type"],
        ["property", "og:site_name"],
        ["property", "og:url"],
        ["property", "og:title"],
        ["property", "og:description"],
        ["property", "og:image"],
        ["property", "og:image:secure_url"],
        ["property", "og:image:type"],
        ["property", "og:image:width"],
        ["property", "og:image:height"],
        ["property", "og:image:alt"],
        ["name", "twitter:card"],
        ["name", "twitter:title"],
        ["name", "twitter:description"],
        ["name", "twitter:image"],
        ["name", "twitter:image:alt"],
        ["name", "twitter:url"]
    ];
    let output = String(html || "");
    for (const [attribute, key] of managedKeys) {
        const escapedKey = key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const pattern = new RegExp(
            `^[ \\t]*<meta\\b(?=[^>]*\\b${attribute}\\s*=\\s*(["'])${escapedKey}\\1)[^>]*>\\s*\\n?`,
            "gim"
        );
        output = output.replace(pattern, "");
    }
    const schemaMarker = /^[ \\t]*<script\\b(?=[^>]*data-ccg-schema\\s*=\\s*(["'])game-graph\\1)/im;
    if (schemaMarker.test(output)) {
        return output.replace(schemaMarker, `${socialMetaBlock}\n$&`);
    }
    return output.replace(/<\/head>/i, `${socialMetaBlock}\n</head>`);
}

function buildCanonicalHtml({
    slug,
    game,
    title,
    schemaDescription,
    canonicalUrl,
    ogImage,
    platformLong,
    imageMetadata,
    existingHtml
}) {
    const gameId = String(game?.id || toGameId(slug)).trim();
    const target = `/games/game.html?id=${gameId}`;
    const schemaJson = serializeSchemaForHtml(buildGameSchemaGraph({
        game,
        title,
        description: schemaDescription,
        canonicalUrl,
        ogImage,
        year: game?.year,
        platformLong
    }));
    const schemaScript = `    <script type="application/ld+json" data-ccg-schema="game-graph">${schemaJson}</script>`;
    const current = String(existingHtml || "");
    const editionTitle = editionPageTitle(game, title);

    if (current.trim()) {
        const existingDescription = existingMetaDescription(current);
        const socialDescription = existingDescription || buildSnippet(game, title);
        const year = String(game?.year || "").trim();
        const socialTitle = editionTitle || `${title}${year ? ` (${year})` : ""} – ${normalizePlatformShort(game)} | Review, Screens & History`;
        let canonicalHtml = existingDescription ? current : current.replace(/<\/head>/i,
            `    <meta name="description" content="${escapeHtml(socialDescription)}">\n</head>`);
        if (editionTitle) canonicalHtml = canonicalHtml.replace(/(<title\b[^>]*>)[\s\S]*?(<\/title>)/i, (_match, opening, closing) => `${opening}${escapeHtml(editionTitle)}${closing}`);
        let updated = upsertSocialMeta(canonicalHtml, buildSocialMetaBlock({
            title: socialTitle,
            description: socialDescription,
            canonicalUrl,
            ogImage,
            imageMetadata
        }));
        const existingSchema = /^[ \t]*<script\b(?=[^>]*type\s*=\s*(["'])application\/ld\+json\1)(?=[^>]*data-ccg-schema\s*=\s*(["'])game-graph\2)[^>]*>.*?<\/script>[ \t]*$/im;
        if (existingSchema.test(updated)) {
            return updated.replace(existingSchema, schemaScript);
        }
        const charset = /^[ \t]*<meta charset=(["'])UTF-8\1\s*\/>[ \t]*$/im;
        if (charset.test(updated)) {
            return updated.replace(charset, `${schemaScript}\n$&`);
        }
        return updated.replace(/<\/head>/i, `${schemaScript}\n</head>`);
    }

    const metaDescription = buildSnippet(game, title);
    const year = String(game?.year || "").trim();
    const socialTitle = editionTitle || `${title}${year ? ` (${year})` : ""} – ${normalizePlatformShort(game)} | Review, Screens & History`;
    const socialMetaBlock = buildSocialMetaBlock({
        title: socialTitle,
        description: metaDescription,
        canonicalUrl,
        ogImage,
        imageMetadata
    });
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <title>${editionTitle ? escapeHtml(editionTitle) : `${escapeHtml(title)} | Cheeky Commodore Gamer`}</title>
    <meta name="description" content="${escapeHtml(metaDescription)}">
    <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
${socialMetaBlock}
${schemaScript}
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <script src="/js/analytics.js" defer></script>
    <meta http-equiv="refresh" content="0; url=${escapeHtml(target)}">

    <style>
        html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            height: 100%;
            background: #000;
            overflow: hidden;
        }
    </style>

    <script>
        (function () {
            if (typeof window !== "undefined") {
                window.location.replace("${escapeHtml(target)}");
            }
        })();
    </script>
</head>
<body></body>
</html>
`;
}

function writeTextFileIfChanged(filePath, content) {
    const next = String(content);
    const previous = fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : null;
    if (previous === next) return false;
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    fs.writeFileSync(filePath, next, "utf8");
    return true;
}

function findStaleGameOutputs(activeSlugs) {
    const stale = [];
    fs.readdirSync(gamesDir, { withFileTypes: true }).forEach((entry) => {
        if (entry.name === "index.html" || entry.name === "games.json" || entry.name === "games-index.json" || entry.name === "games-search.json") return;
        if (entry.isDirectory()) {
            if (RESERVED_GAME_DIRS.has(entry.name)) return;
            if (!activeSlugs.has(entry.name)) {
                stale.push({ type: "canonical", slug: entry.name, filePath: path.join(gamesDir, entry.name) });
            }
            return;
        }
        if (!entry.isFile() || !entry.name.endsWith(".html")) return;
        const slug = entry.name.replace(/\.html$/i, "");
        if (activeSlugs.has(slug)) return;
        stale.push({ type: "stub", slug, filePath: path.join(gamesDir, entry.name) });
    });
    return stale;
}

function planChangedGames(games) {
    const preflightErrors = validateGamesForGeneration(games);
    if (preflightErrors.length > 0) {
        const error = new Error(`Generation aborted. games.json validation failed:\n - ${preflightErrors.join("\n - ")}`);
        error.validationErrors = preflightErrors;
        throw error;
    }

    const gamesBySlug = new Map();
    for (const game of games) {
        const slug = normalizeSlug(game);
        if (slug) gamesBySlug.set(slug, game);
    }

    const planned = [];
    for (const game of games) {
        const slug = normalizeSlug(game);
        const outputDir = path.join(gamesDir, slug);
        const canonicalPath = path.join(outputDir, "index.html");
        const redirectStubPath = path.join(gamesDir, `${slug}.html`);
        const validation = validateForGeneration(game, slug, gamesBySlug);

        if (validation.issues.length) {
            const error = new Error(`${slug || game.title || "unknown"}: ${validation.issues.join("; ")}`);
            error.validationErrors = validation.issues;
            throw error;
        }

        const expected = getExpectedPageArtifacts(game, slug, validation, canonicalPath);
        const canonicalReason = getCanonicalRewriteReason(canonicalPath, { ...validation, ...expected, slug });
        const redirectStubReason = getRedirectStubRewriteReason(redirectStubPath, expected.redirectStubHtml);
        if (!canonicalReason && !redirectStubReason) continue;

        planned.push({
            game,
            slug,
            outputDir,
            canonicalPath,
            redirectStubPath,
            canonicalReason,
            redirectStubReason,
            ...validation,
            ...expected
        });
    }

    return {
        planned,
        stale: REMOVE_STALE_GAME_OUTPUTS ? findStaleGameOutputs(new Set(gamesBySlug.keys())) : []
    };
}

function processChangedGamesOnly(games) {
    const { planned, stale } = planChangedGames(games);
    let written = 0;
    let removed = 0;

    for (const item of stale) {
        fs.rmSync(item.filePath, { recursive: true, force: true });
        removed += 1;
        console.log(`[REMOVE] ${path.relative(repoRoot, item.filePath).split(path.sep).join("/")} (removed from games.json)`);
    }

    for (const item of planned) {
        fs.mkdirSync(item.outputDir, { recursive: true });

        if (item.canonicalReason && writeTextFileIfChanged(item.canonicalPath, item.canonicalHtml)) {
            written += 1;
            console.log(`[WRITE] games/${item.slug}/index.html (${item.canonicalReason})`);
        }

        if (item.redirectStubReason && writeTextFileIfChanged(item.redirectStubPath, item.redirectStubHtml)) {
            written += 1;
            const reason = item.redirectStubReason || "redirect stub";
            console.log(`[WRITE] games/${item.slug}.html (${reason})`);
        }
    }

    return { planned: planned.length, written, removed };
}

function readGamesFromDisk() {
    try {
        return JSON.parse(fs.readFileSync(gamesJsonPath, "utf8"));
    } catch (err) {
        console.error(`[ERROR] Failed to read games.json: ${err.message}`);
        process.exit(1);
    }
}

function main() {
    let result;
    try {
        result = processChangedGamesOnly(readGamesFromDisk());
    } catch (error) {
        console.error(`[ERROR] ${error.message}`);
        process.exit(1);
    }

    console.log(`\nSummary:\nProcessed slugs: ${result.planned}\nFiles written: ${result.written}\nStale outputs removed: ${result.removed}`);
}

if (require.main === module) {
    main();
}

module.exports = {
    buildCanonicalHtml,
    buildDescription,
    buildSocialMetaBlock,
    getImageMetadata,
    upsertSocialMeta,
    getCanonicalRewriteReason,
    getExpectedPageArtifacts,
    normalizeSlug,
    planChangedGames,
    processChangedGamesOnly,
    validateForGeneration,
    validateGamesForGeneration
};
