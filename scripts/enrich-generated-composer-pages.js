#!/usr/bin/env node

"use strict";

const fs = require("fs");
const path = require("path");

const repoRoot = process.env.CCG_REPO_ROOT
  ? path.resolve(process.env.CCG_REPO_ROOT)
  : path.resolve(__dirname, "..");
const SITE_ORIGIN = "https://www.cheekycommodoregamer.co.uk";
const metadataPath = path.join(repoRoot, "music", "composers", "composers.json");
const researchPath = path.join(repoRoot, "music", "composers", "research.json");
const reportPath = path.join(repoRoot, "docs", "seo-baseline", "phase-3c-composer-archives.md");
const staticPagesPath = path.join(repoRoot, "tools", "seo", "static-pages.json");

function fail(message) {
  console.error(`[composer-research] ${message}`);
  process.exit(1);
}

function readJson(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    fail(`Could not parse ${path.relative(repoRoot, filePath)}: ${error.message}`);
  }
}

function mergeResearchProfiles(target, document, sourceLabel, allowOverrides = false) {
  if (!document || !document.profiles || typeof document.profiles !== "object") {
    fail(`Research source is missing profiles: ${sourceLabel}`);
  }

  for (const [slug, profile] of Object.entries(document.profiles)) {
    if (!allowOverrides && Object.prototype.hasOwnProperty.call(target, slug)) {
      fail(`Duplicate research profile: ${slug}`);
    }
    target[slug] = allowOverrides
      ? { ...(target[slug] || {}), ...(profile || {}) }
      : profile;
  }
}

function loadResearchDocument(filePath) {
  const manifest = readJson(filePath);
  if (manifest && manifest.profiles && typeof manifest.profiles === "object") return manifest;
  if (!manifest || !Array.isArray(manifest.parts) || !manifest.parts.length) {
    fail("Composer research manifest must contain profiles or a non-empty parts array");
  }

  const profiles = {};
  for (const relativePart of manifest.parts) {
    const partPath = path.resolve(path.dirname(filePath), relativePart);
    const part = readJson(partPath);
    mergeResearchProfiles(profiles, part, path.relative(repoRoot, partPath));
  }

  const overrideEntries = manifest.overrides
    ? (Array.isArray(manifest.overrides) ? manifest.overrides : [manifest.overrides])
    : [];
  for (const relativeOverride of overrideEntries) {
    const overridePath = path.resolve(path.dirname(filePath), relativeOverride);
    const overrideDocument = readJson(overridePath);
    mergeResearchProfiles(
      profiles,
      overrideDocument,
      path.relative(repoRoot, overridePath),
      true
    );
  }

  return { ...manifest, profiles };
}

function htmlEscape(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeHtml(value) {
  return String(value || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function platformLabel(route) {
  if (route.c64Count && route.amigaCount) return "C64 & Amiga";
  if (route.c64Count) return "Commodore 64";
  if (route.amigaCount) return "Amiga";
  return "C64 & Amiga";
}

function validStructuredDate(value) {
  return typeof value === "string" && /^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value);
}

function exactSource(source) {
  if (!source || typeof source.url !== "string") return false;
  try {
    const parsed = new URL(source.url);
    return parsed.protocol.startsWith("http") && parsed.pathname && parsed.pathname !== "/";
  } catch {
    return false;
  }
}

function extractGameTitles(html) {
  return Array.from(html.matchAll(/<span\s+class="ccg-composer-game-title">([\s\S]*?)<\/span>/gi))
    .map((match) => decodeHtml(match[1].replace(/<[^>]+>/g, "").trim()))
    .filter(Boolean);
}

const MAX_COMPOSER_DESCRIPTION = 158;

// Source-led composer snippets must never finish with cut-off punctuation.
function firstSentence(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  for (const match of text.matchAll(/[.!?]+(?=["'’”]?\s|$)/g)) {
    if (match[0].includes("...")) continue;
    return text.slice(0, match.index + match[0].length).trim();
  }
  return text;
}

function isCompleteSnippet(text) {
  return text.length <= MAX_COMPOSER_DESCRIPTION
    && /[.!?]["'’”]?$/.test(text)
    && !/(?:…|\.\.\.)/.test(text)
    && !/\b(?:and|with|or)\s*[.!?]$/i.test(text);
}

function completeSourcedSnippet(value) {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (!text) return "";
  const sentence = firstSentence(text);
  const finished = /[.!?]["'’”]?$/.test(sentence) ? sentence : sentence + ".";
  if (isCompleteSnippet(finished)) return finished;

  // Drop subordinate clauses only at grammatical boundaries established by
  // the supplied biography, never at a fixed character offset.
  const clause = sentence.match(/^(.{35,}?)(?:\s+(?:whose|who|which)\b|,\s+)/i);
  if (clause) {
    const concise = clause[1].replace(/[\s,;:.!-]+$/g, "") + ".";
    if (isCompleteSnippet(concise)) return concise;
  }
  return "";
}

function buildDescription(route, profile, titles) {
  const name = String(route?.name || "").trim();
  const firstTitle = String(titles?.[0] || "").trim();
  const label = platformLabel(route);
  const titleCredit = firstTitle
    ? name + " " + label + " game-music credits include " + firstTitle + "."
    : "";
  const neutral = name + " " + label + " game-music credits, linked releases and playable tracks where available.";
  const fallback = completeSourcedSnippet(titleCredit)
    || completeSourcedSnippet(name + " has " + (Number(route?.count) || 0) + " linked " + label + " game-music credits.")
    || completeSourcedSnippet(neutral);

  if (profile?.seoDescription) {
    const explicit = completeSourcedSnippet(profile.seoDescription);
    if (explicit) return explicit;
  }

  if (profile?.bio) {
    let text = firstSentence(profile.bio);
    if (text && name && !text.toLowerCase().includes(name.toLowerCase())) {
      text = name + ": " + text;
    }
    const sourced = completeSourcedSnippet(text);
    if (sourced) {
      if (sourced.length < 112 && firstTitle) {
        const combined = sourced + " Game-music credits include " + firstTitle + ".";
        if (isCompleteSnippet(combined)) return combined;
      }
      return sourced;
    }
  }
  return fallback;
}

function buildProfileMarkup(route, profile) {
  const label = platformLabel(route);
  const sources = profile && Array.isArray(profile.sources)
    ? profile.sources.filter(exactSource).slice(0, 6)
    : [];
  const aliases = profile && Array.isArray(profile.aliases) ? profile.aliases.filter(Boolean) : [];
  const researchLevel = profile ? "verified" : "credit-only";
  const gameWord = route.count === 1 ? "credit" : "credits";

  const sourceMarkup = sources.length
    ? `<p class="ccg-composer-profile__factline"><strong>Sources:</strong> ${sources.map((source) => `<a href="${htmlEscape(source.url)}" target="_blank" rel="noopener noreferrer">${htmlEscape(source.title || "Source")}</a>`).join(" · ")}</p>`
    : "";

  // Use the two verified existing portraits before first paint. All other
  // composer profiles retain the current runtime image-discovery behaviour.
  const portrait = ["david-whittaker", "matt-furniss"].includes(route.slug)
    && fs.existsSync(path.join(repoRoot, "resources", "images", "composers", `${route.slug}.webp`))
    ? `/resources/images/composers/${route.slug}.webp` : "";
  const portraitMarkup = portrait
    ? `\n        <img src="${htmlEscape(portrait)}" alt="${htmlEscape(route.name)}" class="ccg-composer-profile__image" loading="eager" fetchpriority="high">` : "";

  return `<article class="ccg-composer-profile${portrait ? "" : " ccg-composer-profile--text-only"}" data-ccg-research-profile="true" data-research-level="${researchLevel}">${portraitMarkup}
        <div>
          <h2 class="ccg-composer-profile__title">${htmlEscape(route.name)}</h2>
          <p class="ccg-composer-profile__platform">${htmlEscape(label)}</p>
          <p class="ccg-composer-profile__facts">${route.count} linked game ${gameWord}</p>
          ${profile?.birthDate ? `<p class="ccg-composer-profile__factline"><strong>Born:</strong> ${htmlEscape(profile.birthDate)}</p>` : ""}
          ${profile?.birthPlace ? `<p class="ccg-composer-profile__factline"><strong>Birthplace:</strong> ${htmlEscape(profile.birthPlace)}</p>` : ""}
          ${profile?.deathDate ? `<p class="ccg-composer-profile__factline"><strong>Died:</strong> ${htmlEscape(profile.deathDate)}</p>` : ""}
          ${profile?.nationality ? `<p class="ccg-composer-profile__factline"><strong>Nationality:</strong> ${htmlEscape(profile.nationality)}</p>` : ""}
          ${aliases.length ? `<p class="ccg-composer-profile__factline"><strong>Also known as:</strong> ${htmlEscape(aliases.join(", "))}</p>` : ""}
          ${profile?.bio ? `<p class="ccg-composer-profile__bio">${htmlEscape(profile.bio)}</p>` : ""}
          ${sourceMarkup}
        </div>
      </article>`;
}

function buildEntitySchema(route, profile) {
  const url = `${SITE_ORIGIN}/music/${route.slug}/`;
  const entityType = profile?.entityType === "MusicGroup" ? "MusicGroup" : "Person";
  const entity = {
    "@type": entityType,
    "@id": `${url}#${entityType === "MusicGroup" ? "group" : "person"}`,
    name: profile?.name || route.name,
    url
  };

  const entityDescription = profile?.bio || profile?.seoDescription || "";
  if (entityDescription) entity.description = entityDescription;

  if (entityType === "Person") {
    if (profile?.birthDate && validStructuredDate(profile.birthDate)) entity.birthDate = profile.birthDate;
    if (profile?.birthPlace) entity.birthPlace = { "@type": "Place", name: profile.birthPlace };
    if (profile?.deathDate && validStructuredDate(profile.deathDate)) entity.deathDate = profile.deathDate;
    if (profile?.nationality) entity.nationality = profile.nationality;
  }
  if (Array.isArray(profile?.aliases) && profile.aliases.length) entity.alternateName = profile.aliases;
  if (Array.isArray(profile?.sameAs) && profile.sameAs.length) entity.sameAs = profile.sameAs;
  return entity;
}

function neutralPageDescription(route) {
  return `Explore ${platformLabel(route)} game-music credits for ${route.name}, with linked releases and playable tracks where available.`;
}

function replaceJsonLd(html, route, profile) {
  const scriptPattern = /<script\s+type="application\/ld\+json">\s*([\s\S]*?)\s*<\/script>/i;
  const match = html.match(scriptPattern);
  if (!match) return html;

  try {
    const schema = JSON.parse(match[1]);
    if (!schema || !Array.isArray(schema["@graph"])) return html;

    const entity = buildEntitySchema(route, profile);
    const graph = schema["@graph"].filter((node) => !(
      node &&
      typeof node === "object" &&
      typeof node["@id"] === "string" &&
      /#(?:person|group)$/.test(node["@id"])
    ));

    const page = graph.find((node) => node && node["@type"] === "CollectionPage");
    if (page) {
      page.description = neutralPageDescription(route);
      page.about = { "@id": entity["@id"] };
    }

    const itemList = graph.find((node) => node && node["@type"] === "ItemList");
    if (itemList) itemList.name = `${route.name} ${platformLabel(route)} game-music credits`;

    graph.push(entity);
    schema["@graph"] = graph;
    const replacement = `<script type="application/ld+json">\n${JSON.stringify(schema, null, 2).replace(/</g, "\\u003c")}\n  </script>`;
    return html.replace(scriptPattern, replacement);
  } catch (error) {
    console.warn(`[composer-research] Could not enrich schema for ${route.slug}: ${error.message}`);
    return html;
  }
}

// Both curated and generated composer pages share one idempotent metadata
// writer, so search and social excerpts cannot silently diverge.
function replaceMetaDescription(html, description) {
  const safe = htmlEscape(description);
  let next = String(html || "");
  const standard = '<meta name="description" content="' + safe + '">';
  if (/<meta\s+name="description"\s+content="[^"]*">/i.test(next)) {
    next = next.replace(/<meta\s+name="description"\s+content="[^"]*">/i, standard);
  } else {
    next = next.replace(/<\/head>/i, standard + "\n</head>");
  }

  for (const [kind, selector] of [
    ["property", "og:description"],
    ["name", "twitter:description"]
  ]) {
    const pattern = new RegExp('<meta\\s+' + kind + '="' + selector + '"\\s+content="[^"]*">', 'i');
    const tag = '<meta ' + kind + '="' + selector + '" content="' + safe + '">';
    if (pattern.test(next)) {
      next = next.replace(pattern, tag);
    } else {
      next = next.replace(standard, standard + "\n" + tag);
    }
  }
  return next;
}

function replaceComposerIntro(html, route) {
  const intro = `<p class="ccg-composer-intro">Explore ${htmlEscape(platformLabel(route))} game-music credits for ${htmlEscape(route.name)}, linked releases and playable tracks where available.</p>`;
  return html.replace(/<p\s+class="ccg-composer-intro">[\s\S]*?<\/p>/i, intro);
}

function replaceProfile(html, markup) {
  const hostPattern = /(<div\s+id="composer-content">\s*)([\s\S]*?)(\s*<\/div>\s*\n\s*<div\s+class="ccg-composer-support">)/i;
  if (!hostPattern.test(html)) return null;
  return html.replace(hostPattern, `$1\n      ${markup}\n    $3`);
}

function main() {
  if (!fs.existsSync(metadataPath)) fail("music/composers/composers.json is missing");
  if (!fs.existsSync(researchPath)) fail("music/composers/research.json is missing");

  const metadata = readJson(metadataPath);
  const researchDoc = loadResearchDocument(researchPath);
  const profiles = researchDoc && typeof researchDoc.profiles === "object" ? researchDoc.profiles : {};
  if (!Array.isArray(metadata)) fail("Composer metadata must be an array");

  let generated = 0;
  let researched = 0;
  let creditOnly = 0;
  let changed = 0;
  let seoIndexOverrides = 0;
  let metadataChanged = false;
  const overrideStaticEntries = new Set();

  for (const route of metadata) {
    if (!route || !route.generated || !route.slug) continue;
    generated += 1;
    const filePath = path.join(repoRoot, "music", route.slug, "index.html");
    if (!fs.existsSync(filePath)) fail(`Missing generated composer page: ${route.slug}`);
    let html = fs.readFileSync(filePath, "utf8");
    if (!html.includes('data-generated-composer="true"')) fail(`Refusing to enrich non-generated page: ${route.slug}`);

    const profile = profiles[route.slug] || null;
    if (profile) researched += 1;
    else creditOnly += 1;

    const titles = extractGameTitles(html);
    const markup = buildProfileMarkup(route, profile);
    let next = replaceProfile(html, markup);
    if (!next) fail(`Could not locate composer-content on ${route.slug}`);
    next = replaceComposerIntro(next, route);
    next = replaceMetaDescription(next, buildDescription(route, profile, titles));
    next = replaceJsonLd(next, route, profile);

    if (profile?.seoIndex === true && !route.indexable) {
      next = next.replace(/<meta\s+name="robots"\s+content="noindex,follow">/i, '<meta name="robots" content="index,follow">');
      route.indexable = true;
      metadataChanged = true;
      seoIndexOverrides += 1;
      overrideStaticEntries.add(`music/${route.slug}/index.html`);
    }

    if (next !== html) {
      fs.writeFileSync(filePath, next, "utf8");
      changed += 1;
    }
  }

  if (metadataChanged) {
    fs.writeFileSync(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`, "utf8");
  }

  if (overrideStaticEntries.size) {
    if (!fs.existsSync(staticPagesPath)) fail("tools/seo/static-pages.json is missing");
    const staticPages = readJson(staticPagesPath);
    if (!Array.isArray(staticPages)) fail("tools/seo/static-pages.json must contain an array");
    const seen = new Set(staticPages);
    overrideStaticEntries.forEach((entry) => {
      if (!seen.has(entry)) {
        staticPages.push(entry);
        seen.add(entry);
      }
    });
    fs.writeFileSync(staticPagesPath, `${JSON.stringify(staticPages, null, 2)}\n`, "utf8");
  }

  if (fs.existsSync(reportPath)) {
    let report = fs.readFileSync(reportPath, "utf8");
    report = report
      .replace(
        "- Static research-backed composer profiles, archive summaries and Person/MusicGroup entity data on generated routes.",
        "- Static research-backed composer profiles, source references and Person/MusicGroup entity data on generated routes."
      )
      .replace(
        "- Composer biographies and personal facts are included only where backed by the research registry; unsupported facts are not invented.",
        "- Composer biographies and personal facts are included only where backed by specific research sources; unsupported profiles remain credit-only."
      )
      .replace(
        "- No composer biographies, birth details or personal facts were invented.",
        "- Composer biographies and personal facts are included only where backed by specific research sources; unsupported profiles remain credit-only."
      );

    const feature = "- Static research-backed composer profiles, source references and Person/MusicGroup entity data on generated routes.";
    if (!report.includes(feature)) {
      report = report.replace(
        "## Explicit exclusions",
        `${feature}\n\n## Research enrichment\n\n- Externally researched generated profiles: **${researched}**\n- Credit-only generated profiles: **${creditOnly}**\n- Research registry: \`music/composers/research.json\`\n- Research-backed single-credit SEO overrides: **${seoIndexOverrides}**\n\n## Explicit exclusions`
      );
    } else {
      report = report
        .replace(/- Externally researched generated profiles: \*\*\d+\*\*/, `- Externally researched generated profiles: **${researched}**`)
        .replace(/- Archive-only generated profiles: \*\*\d+\*\*/, `- Credit-only generated profiles: **${creditOnly}**`)
        .replace(/- Credit-only generated profiles: \*\*\d+\*\*/, `- Credit-only generated profiles: **${creditOnly}**`)
        .replace(/- Research-backed single-credit SEO overrides: \*\*\d+\*\*/, `- Research-backed single-credit SEO overrides: **${seoIndexOverrides}**`);
    }
    fs.writeFileSync(reportPath, report, "utf8");
  }

  console.log(JSON.stringify({
    generatedRoutes: generated,
    externallyResearched: researched,
    creditOnly,
    seoIndexOverrides,
    changed
  }, null, 2));
}

if (require.main === module) main();

module.exports = {
  buildDescription,
  buildEntitySchema,
  buildProfileMarkup,
  replaceMetaDescription,
  exactSource,
  loadResearchDocument,
  neutralPageDescription,
  replaceComposerIntro,
  replaceJsonLd,
  replaceProfile,
  validStructuredDate
};
