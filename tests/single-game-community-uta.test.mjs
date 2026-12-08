import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import {
  buildUtaMapping,
  matchGameToUta,
  normalizePublisher,
  parseCuratedApprovals,
  parseUtaIndex,
  parseUtaIndexWithDiagnostics
} from "../scripts/generate-uta-map.mjs";

const sampleIndex = `
<html><body>
<a href="Ace_of_Aces_(1986_U.S._Gold)_[730]/">Ace of Aces</a>
<a href="Ace_of_Aces_(1988_Kixx)_[1258]/">Ace of Aces Kixx</a>
<a href="Ace_of_Aces_(1984_Random_Label)_[9999]/">Wrong publisher</a>
<a href="1942_(1986_Elite_Systems_Ltd)_[951]/">1942 Elite</a>
<a href="1942_(1989_Encore)_[10797]/">1942 Encore</a>
<a href="Bangkok_Knights_(0_Summit)_[8568]/">Bangkok Knights Summit</a>
<a href="Bangkok_Knights_(1987_Activision)_[3551]/">Bangkok Knights Activision</a>
</body></html>`;

const ace = {
  system: "C64",
  slug: "ace-of-aces",
  title: "Ace Of Aces",
  year: 1986,
  credits: { publisher: ["Accolade", "US Gold"], re_releaser: ["Kixx"] }
};

const amiga = {
  system: "AMIGA",
  slug: "agony",
  title: "Agony",
  year: 1992,
  credits: { publisher: ["Psygnosis"], re_releaser: [] }
};

test("UTA parser accepts decade-unknown 199x releases without inventing a year", () => {
  const parsed = parseUtaIndex(`
<a href="Ivan_'Ironman'_Stewart's_Super_Off_Road_(199x_Tronix)_[99901]/">Ivan Ironman Stewart</a>
`);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].yearLabel, "199x");
  assert.equal(parsed[0].year, null);
  assert.equal(parsed[0].publisher, "Tronix");
});

test("UTA parser diagnostics expose release-looking directories that would otherwise be silently skipped", () => {
  const parsed = parseUtaIndexWithDiagnostics(`
<a href="Valid_Game_(1989_Ocean_Software_Ltd)_[99902]/">Valid</a>
<a href="Future_Format_(unknown_Label)_[99903]/">Future</a>
`);
  assert.equal(parsed.releases.length, 1);
  assert.deepEqual(parsed.rejectedReleaseDirectories, ["Future_Format_(unknown_Label)_[99903]"]);
});

test("UTA parser preserves distinct release directories even when UTA reuses an archive ID", () => {
  const releases = parseUtaIndex(`
<a href="Solomon's_Key_(1987_ERBE_Software)_[1987]/">Solomon's Key</a>
<a href="Spy_vs_Spy_II-_The_Island_Caper_(19xx_HiTEC_Software)_[1987]/">Spy vs Spy II</a>
<a href="Spy_vs_Spy_II-_The_Island_Caper_(19xx_HiTEC_Software)_[1987]/">Duplicate href</a>
`);

  assert.equal(releases.length, 2);
  assert.deepEqual(
    releases.map((release) => [release.title, release.archiveId]),
    [["Solomon's Key", "1987"], ["Spy vs Spy II- The Island Caper", "1987"]]
  );
});

test("UTA parser preserves multiple releases and normalises known publisher variants", () => {
  const releases = parseUtaIndex(sampleIndex);
  assert.equal(releases.length, 7);
  assert.equal(normalizePublisher("U.S. Gold"), normalizePublisher("US Gold"));
  assert.equal(normalizePublisher("Elite Systems Ltd"), normalizePublisher("Elite"));
});

test("UTA publisher normalisation covers common C64 label variants without title-only guessing", () => {
  assert.equal(normalizePublisher("Firebird Silver"), normalizePublisher("Firebird"));
  assert.equal(normalizePublisher("CBS Software"), normalizePublisher("CBS Electronics Software"));
  assert.equal(normalizePublisher("Virgin Games"), normalizePublisher("Virgin"));
  assert.equal(normalizePublisher("Ultimate Play The Game"), normalizePublisher("Ultimate"));
  assert.equal(normalizePublisher("Mastertronic Added Dimension"), normalizePublisher("Mastertronic"));
  assert.equal(normalizePublisher("MAD (Mastertronic)"), normalizePublisher("Mastertronic"));
  assert.equal(normalizePublisher("Rack-It (Hewson)"), normalizePublisher("Hewson (Rack IT)"));
  assert.equal(normalizePublisher("HiTEC Software"), normalizePublisher("Hi-Tec Software"));
  assert.equal(normalizePublisher("Atlantis Gold"), normalizePublisher("Atlantis Software"));
  assert.equal(normalizePublisher("M.C. Lothlorien"), normalizePublisher("MC Lothlorien"));
});

test("Wonder Boy resolves both the Activision original and Hit Squad cassette re-release", () => {
  const releases = parseUtaIndex(`
<a href="Wonder_Boy_(1987_Activision)_[6764]/">Wonder Boy Activision</a>
<a href="Wonder_Boy_(1991_Hit_Squad)_[1677]/">Wonder Boy Hit Squad</a>
`);
  const wonderBoy = {
    system: "C64",
    slug: "wonder-boy",
    title: "Wonder Boy",
    year: 1987,
    credits: { publisher: ["Activision"], re_releaser: ["The Hit Squad"] }
  };
  const result = matchGameToUta(wonderBoy, releases);
  assert.deepEqual(result.releases.map((row) => row.archiveId), ["6764", "1677"]);
  assert.deepEqual(result.releases.map((row) => row.sourceRole), ["publisher", "re-release"]);
  assert.deepEqual(result.review, []);
});

test("full-catalogue title normalisation recovers verified punctuation, numeral and subtitle variants", () => {
  const releases = parseUtaIndex(`
<a href="720_(1987_U.S._Gold)_[729]/">720 US Gold</a>
<a href="Cops'n'Robbers_(1985_Atlantis_Gold)_[2857]/">Cops n Robbers</a>
<a href="Cybernoid-_The_Fighting_Machine_(19xx_Kixx)_[1273]/">Cybernoid Kixx</a>
<a href="Hunchback_II_(1985_Ocean_Software_Ltd)_[9001]/">Hunchback II</a>
`);

  const cases = [
    {
      game: { system: "C64", slug: "720-degrees", title: "720 Degrees", year: 1987, credits: { publisher: ["US Gold"], re_releaser: ["Kixx"] } },
      expected: "729"
    },
    {
      game: { system: "C64", slug: "cops-n-robbers", title: "Cops 'N' Robbers", year: 1985, credits: { publisher: ["Atlantis Software"], re_releaser: [] } },
      expected: "2857"
    },
    {
      game: { system: "C64", slug: "cybernoid", title: "Cybernoid", year: 1988, credits: { publisher: ["Hewson"], re_releaser: ["Kixx"] } },
      expected: "1273"
    },
    {
      game: { system: "C64", slug: "hunchback-2-quasimodos-revenge", title: "Hunchback 2", year: 1985, credits: { publisher: ["Ocean Software"], re_releaser: [] } },
      expected: "9001"
    }
  ];

  for (const { game, expected } of cases) {
    const result = matchGameToUta(game, releases);
    assert.equal(result.releases.some((row) => row.archiveId === expected), true, game.slug);
  }
});

test("full-catalogue matching tolerates safe word-spacing variants with publisher evidence", () => {
  const releases = parseUtaIndex(`
<a href="Bad_Dudes_vs_Dragon_Ninja_(1989_Imagine)_[4305]/">Bad Dudes</a>
<a href="Bad_Dudes_vs_Dragon_Ninja_(1991_Hit_Squad)_[1152]/">Bad Dudes Hit Squad</a>
<a href="Newzealand_Story,_The_(1989_Ocean_Software_Ltd)_[2154]/">New Zealand Story</a>
<a href="Night_Breed_(1992_Hit_Squad)_[1544]/">Night Breed</a>
<a href="Hero_Quest_(1991_Gremlin_Graphics)_[3167]/">Hero Quest</a>
<a href="Highnoon_(1984_Ocean_Software_Ltd)_[2141]/">Highnoon</a>
<a href="Micro_Mouse_Goes_De-Bugging_(1983_M.C._Lothlorien)_[291]/">Micro Mouse Goes De-Bugging</a>
<a href="Storm_Bringer_(1987_Mastertronic_Added_Dimension)_[3201]/">Storm Bringer</a>
<a href="Switch_Blade_(1992_Gremlin_Graphics_(GBH))_[3202]/">Switch Blade</a>
`);

  const cases = [
    {
      game: { system: "C64", slug: "bad-dudes-vs-dragonninja", title: "Bad Dudes Vs Dragonninja", year: 1989, credits: { publisher: ["Imagine"], re_releaser: ["The Hit Squad"] } },
      expected: ["4305", "1152"]
    },
    {
      game: { system: "C64", slug: "the-new-zealand-story", title: "The New Zealand Story", year: 1989, credits: { publisher: ["Ocean"], re_releaser: ["The Hit Squad"] } },
      expected: ["2154"]
    },
    {
      game: { system: "C64", slug: "nightbreed-the-action-game", title: "Nightbreed: The Action Game", sorttitle: "Nightbreed", year: 1990, credits: { publisher: ["Ocean"], re_releaser: ["The Hit Squad"] } },
      expected: ["1544"]
    },
    {
      game: { system: "C64", slug: "heroquest", title: "Heroquest", year: 1991, credits: { publisher: ["Gremlin Graphics"], re_releaser: [] } },
      expected: ["3167"]
    },
    {
      game: { system: "C64", slug: "high-noon", title: "High Noon", year: 1984, credits: { publisher: ["Ocean"], re_releaser: [] } },
      expected: ["2141"]
    },
    {
      game: { system: "C64", slug: "micro-mouse-goes-debugging", title: "Micro Mouse Goes Debugging", year: 1983, credits: { publisher: ["MC Lothlorien"], re_releaser: [] } },
      expected: ["291"]
    },
    {
      game: { system: "C64", slug: "stormbringer", title: "Stormbringer", year: 1987, credits: { publisher: ["MAD (Mastertronic)"], re_releaser: [] } },
      expected: ["3201"]
    },
    {
      game: { system: "C64", slug: "switchblade", title: "Switchblade", year: 1991, credits: { publisher: ["Gremlin Graphics"], re_releaser: ["GBH"] } },
      expected: ["3202"]
    }
  ];

  for (const { game, expected } of cases) {
    const result = matchGameToUta(game, releases);
    assert.deepEqual(result.releases.map((row) => row.archiveId), expected, game.slug);
  }
});

test("UTA comma-article subtitle notation matches the canonical leading-article title", () => {
  const releases = parseUtaIndex(`
<a href="Train,_The-_Escape_to_Normandy_(1988_Electronic_Arts)_[5396]/">The Train</a>
`);
  const game = {
    system: "C64",
    slug: "the-train-escape-to-normandy",
    title: "The Train: Escape To Normandy",
    year: 1987,
    credits: { publisher: ["Accolade", "Electronic Arts"], re_releaser: [] }
  };
  const result = matchGameToUta(game, releases);
  assert.deepEqual(result.releases.map((row) => row.archiveId), ["5396"]);
});

test("publisher-qualified prefix matching does not collapse numbered sequels into the wrong game", () => {
  const releases = parseUtaIndex(`
<a href="Dragon's_Lair_(1986_Software_Projects)_[9100]/">Dragon's Lair</a>
`);
  const game = {
    system: "C64",
    slug: "dragons-lair-2-escape-from-singes-castle",
    title: "Dragon's Lair II: Escape From Singe's Castle",
    year: 1987,
    credits: { publisher: ["Software Projects"], re_releaser: ["Encore"] }
  };
  const result = matchGameToUta(game, releases);
  assert.deepEqual(result.releases, []);
});

test("composite UTA publisher credits can match either catalogue publisher component", () => {
  const releases = parseUtaIndex(`
<a href="Switch_Blade_(1992_Gremlin_Graphics_(GBH))_[3202]/">Switch Blade</a>
`);
  const game = {
    system: "C64",
    slug: "switchblade",
    title: "Switchblade",
    year: 1991,
    credits: { publisher: ["Gremlin Graphics"], re_releaser: ["GBH"] }
  };
  const result = matchGameToUta(game, releases);
  assert.deepEqual(result.releases.map((row) => row.archiveId), ["3202"]);
  assert.equal(result.releases[0].sourceRole, "re-release");
});

test("composite re-release credits expose each explicit label component to UTA matching", () => {
  const releases = parseUtaIndex(`
<a href="Silkworm_(1992_Tronix)_[5873]/">Silkworm Tronix</a>
<a href="Silkworm_(1989_Virgin)_[9783]/">Silkworm Virgin</a>
`);
  const game = {
    system: "C64",
    slug: "silkworm",
    title: "Silkworm",
    year: 1989,
    credits: { publisher: ["The Sales Curve"], re_releaser: ["Tronix (Virgin Games)"] }
  };
  const result = matchGameToUta(game, releases);
  assert.deepEqual(result.releases.map((row) => row.archiveId), ["9783", "5873"]);
  assert.ok(result.releases.every((row) => row.sourceRole === "re-release"));
});

test("later tapes from an explicitly known publisher are retained instead of being dropped by an arbitrary one-year ceiling", () => {
  const releases = parseUtaIndex(`
<a href="Choplifter!_(1984_Ariolasoft)_[4263]/">Choplifter Ariolasoft</a>
<a href="Soccer_Boss_(1987_Alternative_Software)_[24133]/">Soccer Boss Alternative</a>
`);
  const choplifter = matchGameToUta({
    system: "C64",
    slug: "choplifter",
    title: "Choplifter",
    year: 1982,
    credits: { publisher: ["Ariolasoft", "Brøderbund"], re_releaser: [] }
  }, releases);
  assert.deepEqual(choplifter.releases.map((row) => row.archiveId), ["4263"]);

  const soccerBoss = matchGameToUta({
    system: "C64",
    slug: "soccer-boss",
    title: "Soccer Boss",
    year: 1984,
    credits: { publisher: ["Alternative Software"], re_releaser: ["Alternative Software"] }
  }, releases);
  assert.deepEqual(soccerBoss.releases.map((row) => row.archiveId), ["24133"]);
  assert.equal(soccerBoss.releases[0].sourceRole, "re-release");
});

test("curated exact archive IDs approve verified releases without weakening title or publisher safeguards", () => {
  const releases = parseUtaIndex(`
<a href="Karateka_(1985_Ariolasoft)_[2866]/">Karateka Ariolasoft</a>
<a href="Karateka_(1985_Random_Label)_[9999]/">Karateka random label</a>
<a href="Karateka_Championship_(1985_Ariolasoft)_[7777]/">Karateka Championship</a>
`);
  const game = {
    system: "C64",
    slug: "karateka",
    title: "Karateka",
    year: 1985,
    credits: { publisher: ["Brøderbund"], re_releaser: [] }
  };
  const curated = parseCuratedApprovals({
    entries: [{ gameSlug: "karateka", archiveIds: ["2866", "7777"] }]
  });
  const result = buildUtaMapping([game], releases, curated);

  assert.deepEqual(result.mapping.games.karateka.releases.map((row) => row.archiveId), ["2866"]);
  assert.equal(result.mapping.games.karateka.releases[0].sourceRole, "verified-release");
  assert.equal(result.mapping.games.karateka.releases[0].verification, "curated-archive-id");
  assert.ok(result.manualReview.entries.some((entry) =>
    entry.gameSlug === "karateka"
      && entry.excludedCandidates.some((row) => row.archiveId === "9999")
  ));
  assert.ok(result.manualReview.entries.some((entry) =>
    entry.gameSlug === "karateka"
      && entry.excludedCandidates.some((row) => row.archiveId === "7777")
  ));
});

test("curated semantic title aliases remain archive-ID scoped", () => {
  const releases = parseUtaIndex(`
<a href="Australian_Games_(1990_ERBE_Software)_[20824]/">Australian Games ERBE</a>
<a href="Australian_Games_(1990_Random_Label)_[20825]/">Australian Games random</a>
`);
  const game = {
    system: "C64",
    slug: "aussie-games",
    title: "Aussie Games",
    year: 1989,
    credits: { publisher: ["Mindscape"], re_releaser: [] }
  };
  const curated = parseCuratedApprovals({
    entries: [{
      gameSlug: "aussie-games",
      archiveIds: ["20824"],
      titleAliases: ["Australian Games"]
    }]
  });
  const result = buildUtaMapping([game], releases, curated);

  assert.deepEqual(result.mapping.games["aussie-games"].releases.map((row) => row.archiveId), ["20824"]);
  assert.equal(result.mapping.games["aussie-games"].releases[0].titleMatch, "curated-title-alias");
  assert.equal(result.mapping.games["aussie-games"].releases[0].sourceRole, "verified-release");
  assert.ok(!result.mapping.games["aussie-games"].releases.some((row) => row.archiveId === "20825"));
});

test("residual catalogue reconciliation keeps Spy vs Spy II releases distinct and accepts only verified aliases", () => {
  const releases = parseUtaIndex(`
<a href="Solomon's_Key_(1987_ERBE_Software)_[1987]/">Solomon's Key</a>
<a href="Spy_vs_Spy_II-_The_Island_Caper_(19xx_HiTEC_Software)_[1987]/">Spy vs Spy II HiTEC</a>
<a href="Spy_vs_Spy-_The_Island_Caper_(1985_Beyond)_[3935]/">Spy vs Spy Beyond</a>
<a href="Spy_vs_Spy_II-_The_Island_Caper_(1985_Random_Label)_[93935]/">Unverified exact title</a>
<a href="Spy_vs_Spy-_The_Island_Caper_(1985_Random_Label)_[93936]/">Unverified alias</a>
`);
  const game = {
    system: "C64",
    slug: "spy-vs-spy-2-the-island-caper",
    title: "Spy Vs Spy II: The Island Caper",
    sorttitle: "Spy Vs Spy 2",
    year: 1985,
    credits: {
      publisher: ["First Star Software"],
      re_releaser: ["Beyond", "Hi-Tec Software"]
    }
  };
  const curated = parseCuratedApprovals({
    entries: [{
      gameSlug: "spy-vs-spy-2-the-island-caper",
      archiveIds: ["3935"],
      titleAliases: ["Spy vs Spy: The Island Caper"]
    }]
  });
  const result = buildUtaMapping([game], releases, curated);

  assert.deepEqual(result.mapping.games[game.slug].releases.map((row) => row.archiveId), ["3935", "1987"]);
  assert.equal(result.mapping.games[game.slug].releases.find((row) => row.archiveId === "1987").sourceRole, "re-release");
  assert.equal(result.mapping.games[game.slug].releases.find((row) => row.archiveId === "3935").verification, "curated-archive-id");
  assert.ok(result.manualReview.entries.some((entry) =>
    entry.gameSlug === game.slug
      && entry.excludedCandidates.some((row) => row.archiveId === "93935")
  ));
  assert.ok(!result.mapping.games[game.slug].releases.some((row) => row.archiveId === "93936"));
  assert.ok(!result.mapping.games[game.slug].releases.some((row) => row.title === "Solomon's Key"));
});

test("residual curated decisions remain source-evidenced and exact-ID scoped", () => {
  const curated = JSON.parse(fs.readFileSync("data/uta-curated-release-overrides.json", "utf8"));
  const bySlug = new Map(curated.entries.map((entry) => [entry.gameSlug, entry]));
  const expected = new Map([
    ["action-biker", ["6254"]],
    ["barbarian-2-the-dungeon-of-drax", ["5918"]],
    ["boulder-dash", ["411"]],
    ["by-fair-means-or-foul", ["2952"]],
    ["dragons-lair-2-escape-from-singes-castle", ["395", "5078"]],
    ["give-my-regards-to-broad-street", ["8446"]],
    ["flunky", ["5141"]],
    ["international-soccer", ["3215"]],
    ["leader-board", ["6678"]],
    ["live-and-let-die", ["2954"]],
    ["nebulus", ["6721"]],
    ["nightbreed-the-action-game", ["1544"]],
    ["ninja", ["2849"]],
    ["spy-vs-spy-2-the-island-caper", ["3935"]],
    ["strip-poker-a-sizzling-game-of-chance", ["7489", "513"]],
    ["super-pipeline", ["6490"]],
    ["the-sword-of-fargoal", ["7724"]]
  ]);

  for (const [slug, archiveIds] of expected) {
    const entry = bySlug.get(slug);
    assert.ok(entry, slug);
    assert.deepEqual(entry.archiveIds, archiveIds, slug);
    assert.ok(Array.isArray(entry.evidence) && entry.evidence.length > 0, slug);
    assert.ok(entry.evidence.every((item) => /^https?:\/\//.test(item.url || "")), slug);
  }
});

test("residual review classifies every baseline unmatched C64 record exactly once", () => {
  const audit = JSON.parse(fs.readFileSync("data/uta-audit.json", "utf8"));
  const review = JSON.parse(fs.readFileSync("data/uta-residual-review-2026-09-23.json", "utf8"));
  const addenda = JSON.parse(fs.readFileSync("data/uta-residual-review-addenda.json", "utf8"));
  const currentMapping = JSON.parse(fs.readFileSync("data/uta-game-matches.json", "utf8"));
  const allReviewed = [...review.entries, ...addenda.entries];
  const allowed = new Set([
    "verified-additional-tape",
    "catalogue-metadata-correction",
    "different-c64-version",
    "genuinely-no-uta-release"
  ]);

  // The 2026-09-23 snapshot remains immutable. Later games are reviewed
  // through dated addenda, and the combined inventory must still be exact.
  assert.equal(review.entries.length, 146);
  assert.ok(Array.isArray(addenda.entries) && addenda.entries.length > 0);
  assert.equal(new Set(review.entries.map((entry) => entry.gameSlug)).size, 146);
  assert.equal(new Set(allReviewed.map((entry) => entry.gameSlug)).size, allReviewed.length);
  assert.deepEqual(
    allReviewed.map((entry) => entry.gameSlug).sort(),
    audit.unmatched.map((entry) => entry.slug).sort()
  );
  assert.ok(allReviewed.every((entry) => allowed.has(entry.classification)));
  for (const entry of addenda.entries) {
    const source = audit.unmatched.find((item) => item.slug === entry.gameSlug);
    assert.ok(source, `Unmatched UTA audit record missing for ${entry.gameSlug}`);
    assert.equal(entry.title, source.title);
    assert.equal(entry.year, source.year);
    assert.deepEqual(entry.publishers, source.publishers);
    assert.equal(entry.originalAuditStatus, source.status);
    assert.match(entry.reviewedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(String(entry.reason || "").length >= 40, entry.gameSlug);
    assert.equal(currentMapping.games?.[entry.gameSlug], undefined,
      `${entry.gameSlug} has a verified UTA mapping: update the review instead of retaining an unmatched classification`);
  }
  assert.deepEqual(review.summary.classifications, {
    "verified-additional-tape": 0,
    "catalogue-metadata-correction": 4,
    "different-c64-version": 11,
    "genuinely-no-uta-release": 131
  });
  assert.equal(review.summary.verifiedAdditionalTapeReleases, 0);
  assert.ok(review.entries
    .filter((entry) => entry.classification === "verified-additional-tape")
    .every((entry) => Array.isArray(entry.archiveIds) && entry.archiveIds.length > 0));
});

test("curated approvals remain scoped to the named game slug", () => {
  const releases = parseUtaIndex(`
<a href="Karateka_(1985_Ariolasoft)_[2866]/">Karateka Ariolasoft</a>
`);
  const game = {
    system: "C64",
    slug: "karateka-copy",
    title: "Karateka",
    year: 1985,
    credits: { publisher: ["Brøderbund"], re_releaser: [] }
  };
  const curated = parseCuratedApprovals({
    entries: [{ gameSlug: "karateka", archiveIds: ["2866"] }]
  });
  const result = buildUtaMapping([game], releases, curated);

  assert.equal(result.mapping.games["karateka-copy"], undefined);
  assert.equal(result.audit.summary.matchedGames, 0);
  assert.equal(result.audit.summary.manualReviewGames, 1);
});

test("C64 matching requires title plus known publisher/re-release evidence and uses year confidence", () => {
  const releases = parseUtaIndex(sampleIndex);
  const result = matchGameToUta(ace, releases);

  assert.deepEqual(result.releases.map((row) => row.archiveId), ["730", "1258"]);
  assert.equal(result.releases[0].sourceRole, "publisher");
  assert.equal(result.releases[1].sourceRole, "re-release");
  assert.ok(result.review[0].excludedCandidates.some((row) => row.archiveId === "9999"));
});

test("Amiga games are excluded from UTA mapping", () => {
  const result = matchGameToUta(amiga, parseUtaIndex(sampleIndex));
  assert.deepEqual(result.releases, []);
  assert.deepEqual(result.review, []);
});

test("build mapping keeps ambiguous title-only matches out of public data", () => {
  const games = [
    ace,
    {
      system: "C64",
      slug: "1942",
      title: "1942",
      year: 1986,
      credits: { publisher: ["Elite"], re_releaser: [] }
    },
    {
      system: "C64",
      slug: "bangkok-knights",
      title: "Bangkok Knights",
      year: 1987,
      credits: { publisher: ["System 3"], re_releaser: ["Summit"] }
    }
  ];
  const result = buildUtaMapping(games, parseUtaIndex(sampleIndex));

  assert.deepEqual(result.mapping.games["1942"].releases.map((row) => row.archiveId), ["951"]);
  assert.deepEqual(result.mapping.games["bangkok-knights"].releases.map((row) => row.archiveId), ["8568"]);
  assert.ok(result.manualReview.entries.some((entry) =>
    entry.gameSlug === "1942" && entry.excludedCandidates.some((row) => row.archiveId === "10797")
  ));
  assert.equal(result.audit.summary.c64Games, 3);
  assert.equal(result.audit.summary.matchedGames, 3);
  assert.equal(result.audit.summary.unmatchedGames, 0);
});

test("seed mapping covers match, multiple releases, no-match and Amiga exclusion cases", () => {
  const mapping = JSON.parse(fs.readFileSync("data/uta-game-matches.json", "utf8"));
  assert.equal(mapping.games["bangkok-knights"].releases.length, 1);
  assert.equal(mapping.games["ace-of-aces"].releases.length, 2);
  assert.equal(mapping.games["20-tons"], undefined);
  assert.equal(mapping.games.agony, undefined);
});

test("committed UTA mapping is wired into every mapped canonical C64 page", () => {
  const games = JSON.parse(fs.readFileSync("games/games.json", "utf8"));
  const mapping = JSON.parse(fs.readFileSync("data/uta-game-matches.json", "utf8"));
  const audit = JSON.parse(fs.readFileSync("data/uta-audit.json", "utf8"));
  const gamesBySlug = new Map(games.map((game) => [game.slug, game]));
  const mappedEntries = Object.entries(mapping.games || {});

  assert.equal(mappedEntries.length, audit.summary.matchedGames);

  for (const [slug, record] of mappedEntries) {
    const game = gamesBySlug.get(slug);
    assert.ok(game, `${slug}: mapping must reference a current game record`);
    assert.match(String(game.system || ""), /^(?:C64|Commodore 64)$/i, `${slug}: UTA mapping must remain C64-only`);
    assert.ok(Array.isArray(record.releases) && record.releases.length > 0, `${slug}: mapping must contain at least one release`);

    const pagePath = `games/${slug}/index.html`;
    assert.ok(fs.existsSync(pagePath), `${slug}: canonical generated page must exist`);
    const page = fs.readFileSync(pagePath, "utf8");
    assert.match(page, /id="game-tape-archive-section"/, `${slug}: canonical page must contain the UTA mount`);
    assert.match(page, /\/js\/ccg-uta-archive\.js/, `${slug}: canonical page must load the UTA runtime`);
    assert.match(page, /\/js\/load-single-game\.js/, `${slug}: canonical page must load the game runtime`);
    assert.ok(
      page.indexOf("/js/ccg-uta-archive.js") < page.indexOf("/js/load-single-game.js"),
      `${slug}: UTA listener must load before the game-loaded event owner`
    );

    for (const release of record.releases) {
      assert.match(String(release.archiveId || ""), /^\d+$/, `${slug}: archive ID must be numeric`);
      assert.match(
        String(release.url || ""),
        /^https:\/\/uta\.pokefinder\.org\/Ultimate_Tape_Archive\/.+\/$/,
        `${slug}: release must point at the Ultimate Tape Archive`
      );
    }
  }

  assert.deepEqual(
    mapping.games["gary-linekers-superstar-soccer"].releases.map((release) => release.archiveId),
    ["5074", "1286"]
  );
});

test("single-game community runtime uses compact aggregate/read RPCs and preserves write paths", () => {
  const ratings = fs.readFileSync("js/ccg-community-ratings.js", "utf8");
  const comments = fs.readFileSync("js/ccg-community-comments.js", "utf8");
  const migration = fs.readFileSync("supabase/migrations/20260922003000_single_game_community_read_models.sql", "utf8");

  assert.match(ratings, /rpc\('ccg_game_rating_summary'/);
  assert.match(ratings, /ccg-rating-choice-grid/);
  assert.doesNotMatch(ratings, /<select required name="rating"/);
  assert.match(ratings, /upsert\(\{ user_id: activeUser\.id, game_key: slug, rating: rating \}/);
  assert.match(ratings, /Log in to rate/);

  assert.match(comments, /rpc\('ccg_game_reviews'/);
  assert.match(comments, /Most Helpful/);
  assert.match(comments, /Highest Rating/);
  assert.match(comments, /Lowest Rating/);
  assert.match(comments, /ccg-review-pagination/);
  assert.match(comments, /ccg-review-rating/);
  assert.doesNotMatch(comments, /game_slug: slug/);
  assert.match(comments, /data-action="edit"/);
  assert.match(comments, /data-action="delete"/);
  assert.match(comments, /data-action="report"/);
  assert.match(comments, /data-action="helpful"/);
  assert.match(comments, /from\('comments'\)\.insert/);
  assert.match(comments, /from\('comment_reports'\)\.insert/);
  assert.match(comments, /rpc\('submit_helpful_vote'/);
  assert.match(comments, /Log in to post a review/);
  assert.match(comments, /Anyone can read reviews/);

  assert.match(migration, /security invoker/gi);
  assert.match(migration, /create table if not exists public\.comment_helpful_votes/);
  assert.match(migration, /create or replace function public\.submit_helpful_vote/);
  assert.match(migration, /comment_reports_owner_read/);
});

test("shared community and tape styles retain compact desktop and mobile layouts", () => {
  const communityCss = fs.readFileSync("resources/css/ccg-community.css", "utf8");
  const gameCss = fs.readFileSync("resources/css/game-pages.css", "utf8");

  assert.match(communityCss, /\.ccg-rating-choice-grid\s*\{[\s\S]*grid-template-columns:\s*repeat\(10,/);
  assert.match(communityCss, /@media \(max-width:\s*760px\)[\s\S]*\.ccg-rating-choice-grid\s*\{[\s\S]*repeat\(5,/);
  assert.match(communityCss, /\.ccg-review-pagination/);

  assert.match(gameCss, /\.ccg-uta-release-list/);
  assert.match(gameCss, /@media \(max-width:\s*620px\)[\s\S]*\.ccg-uta-release\s*\{[\s\S]*grid-template-columns:\s*1fr/);
});

test("shared template and runtime keep UTA C64-only and hidden without a confident map entry", () => {
  const template = fs.readFileSync("games/game.html", "utf8");
  const runtime = fs.readFileSync("js/ccg-uta-archive.js", "utf8");
  const loader = fs.readFileSync("js/load-single-game.js", "utf8");

  assert.match(template, /id="game-tape-archive-section"/);
  assert.doesNotMatch(template, /ccg-community-rating-panel" open/);
  assert.match(template, /ccg-uta-archive\.js/);
  assert.ok(template.indexOf("ccg-uta-archive.js") < template.indexOf("load-single-game.js"));

  assert.match(runtime, /if \(!game \|\| !isC64\(game\)\)/);
  assert.match(runtime, /loadData\(\)/);
  assert.match(runtime, /cache:\s*"no-cache"/);
  assert.doesNotMatch(runtime, /cache:\s*"force-cache"/);
  assert.ok(runtime.indexOf("if (!game || !isC64(game))") < runtime.indexOf("const data = await loadData()"));
  assert.match(runtime, /if \(!record\) \{/);
  assert.match(loader, /label: "Tape"/);
});

test("single-game runtime defers to generated schema and never invents a video upload date from the game release year", () => {
  const loader = fs.readFileSync("js/load-single-game.js", "utf8");
  const validator = fs.readFileSync("scripts/validate-video-seo.js", "utf8");

  assert.match(loader, /data-ccg-schema="game-graph"/);
  assert.match(loader, /if \(staticGameGraph\) return/);
  assert.doesNotMatch(loader, /"uploadDate":\s*game\.year/);
  assert.doesNotMatch(loader, /\$\{game\.year\}-01-01/);

  assert.match(validator, /\(\?:Z\|\[\+\-\]\\d\{2\}:\\d\{2\}\)/);
});


test("UTA runtime omits unknown release years instead of displaying archive sentinel values", () => {
  const runtime = fs.readFileSync("js/ccg-uta-archive.js", "utf8");
  assert.match(runtime, /makeMeta\("Year", release\.year\)/);
  assert.doesNotMatch(runtime, /release\.year \|\| release\.yearLabel/);
});


test("single-game presentation keeps primary content compact and secondary sections collapsed", () => {
  const template = fs.readFileSync("games/game.html", "utf8");
  const loader = fs.readFileSync("js/load-single-game.js", "utf8");
  const ratings = fs.readFileSync("js/ccg-community-ratings.js", "utf8");
  const affiliate = fs.readFileSync("js/affiliate-products.js", "utf8");
  const gameCss = fs.readFileSync("resources/css/game-pages.css", "utf8");
  const communityCss = fs.readFileSync("resources/css/ccg-community.css", "utf8");
  const affiliateCss = fs.readFileSync("resources/css/ccg-affiliate-showcase.css", "utf8");

  assert.match(template, /data-ccg-video-description hidden/);
  assert.doesNotMatch(template, /ccg-community-rating-panel" open/);
  assert.match(loader, /if \(hasVideo && overview\)/);
  assert.match(loader, /videoDescription\.hidden = false/);

  assert.match(gameCss, /SINGLE-GAME COMPACT CONTENT FLOW/);
  assert.match(gameCss, /grid-template-areas:[\s\S]*"description video"/);
  assert.match(gameCss, /aspect-ratio:\s*4\s*\/\s*3/);
  assert.match(gameCss, /#game-utility-hub-section:not\(\[hidden\]\)/);
  assert.match(gameCss, /#game-discovery-links:not\(\[hidden\]\)/);

  assert.match(communityCss, /SINGLE-GAME COMPACT COMMUNITY ACCORDION/);
  assert.match(ratings, /panel\.open = false/);
  assert.match(ratings, /meta\.hidden = true/);
  assert.match(ratings, /toFixed\(1\) \+ '\/10'/);

  assert.match(affiliate, /const communitySection = document\.querySelector\("\.ccg-community-game-section"\)/);
  assert.match(affiliate, /panel\.hidden = true/);
  assert.match(affiliate, /toggle\.hidden = false/);
  assert.match(affiliateCss, /SINGLE-GAME COMPACT AMAZON ACCORDION/);
  assert.match(affiliateCss, /\.ccg-hardware-panel\[hidden\]/);
});


test("Aliens UK cassette mapping excludes exact Alternative Software US edition", () => {
  const game = JSON.parse(fs.readFileSync("games/games.json", "utf8")).find(row => row.slug === "aliens-the-computer-game");
  const map = JSON.parse(fs.readFileSync("data/uta-game-matches.json", "utf8")).games[game.slug];
  assert.deepEqual(map.releases.map(row => row.archiveId), ["2609"]);
  const releases = parseUtaIndex(`<a href="Aliens_-_The_Computer_Game_(1988_Ricochet)_[2609]/">UK</a><a href="Aliens_-_The_Computer_Game_(US_Version)_(1989_Alternative_Software)_[6251]/">US</a>`);
  assert.equal(releases.length, 2);
  assert.deepEqual(matchGameToUta(game, releases).releases.map(row => row.archiveId), ["2609"]);
  const stale = {...game, credits: {...game.credits, re_releaser: ["Ricochet", "Alternative Software"]}};
  assert.deepEqual(matchGameToUta(stale, releases, { archiveIds: new Set(["6251"]) }).releases.map(row => row.archiveId), ["2609"]);
});


test("Aliens UK deep links prefer canonical credits and can replace stale search-index links", () => {
  const engine = fs.readFileSync("js/ccg-engagement-engine.js", "utf8");
  const game = JSON.parse(fs.readFileSync("games/games.json", "utf8")).find(row => row.slug === "aliens-the-computer-game");
  const index = JSON.parse(fs.readFileSync("games/games-search.json", "utf8")).find(row => row.slug === game.slug);
  assert.deepEqual(index.publisher, ["Electric Dreams"]);
  assert.deepEqual(index.composer, []);
  assert.equal(index.year, 1987);
  const start = engine.indexOf("    function buildGameDiscoveryLinks(game)");
  const end = engine.indexOf("    function renderGameDiscoveryLinks(game)", start);
  assert.ok(start >= 0 && end > start);
  const norm = value => String(value || "").toLowerCase();
  const list = value => Array.isArray(value) ? value : value ? [value] : [];
  const slug = value => norm(value).replace(/\s+/g, "-");
  const model = new Function("normalize", "toArray", "slugify", "titleCase", "genreHref", engine.slice(start, end) + ";return buildGameDiscoveryLinks;")(norm, list, slug, String, value => "/games/genres/" + value);
  const links = model({...game, publisher:["Activision","Electric Dreams"], composer:["Russell Lieblich"]});
  assert.deepEqual(links.filter(row => row.type === "publisher").map(row => row.value), ["Electric Dreams"]);
  assert.deepEqual(links.filter(row => row.type === "composer"), []);
  assert.equal(links.find(row => row.type === "year").value, "1987");
  assert.equal(links.find(row => row.type === "publisher").href, "/games/publishers/electric-dreams/");
  assert.equal(links.find(row => row.type === "year").href, "/games/years/1987/");
  assert.match(engine, /existing\.replaceWith\(section\)/);
  assert.match(engine, /state\.currentGame \|\| suppliedGame/);
  const runtime = fs.readFileSync("js/ccg-uta-archive.js", "utf8");
  assert.match(runtime, /game\.slug === "aliens-the-computer-game" && String\(release\.archiveId\) === "6251"/);
});
