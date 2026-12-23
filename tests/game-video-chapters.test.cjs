"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { verifiedGameChapters, enhanceGameGraph } = require("../scripts/generate-video-seo");
const metadata = { verifiedBy: "youtube-data-api-v3", duration: "PT1M", uploadDate: "2026-12-01", description: "0:00 Intro\n0:20 Gameplay\n0:40 Verdict" };
test("verified chapters have contiguous bounded offsets", () => {
  assert.deepEqual(verifiedGameChapters(metadata).map(({start,end}) => [start,end]), [[0,20],[20,40],[40,60]]);
});
test("unverified, invalid, duplicate and short chapters fail closed", () => {
  for (const candidate of [
    {...metadata, verifiedBy: ""},
    {...metadata, duration: "PT30S"},
    {...metadata, description: "0:00 Intro\n0:20 Gameplay\n0:20 Duplicate"},
    {...metadata, description: "0:00 Intro\n0:05 Gameplay\n0:40 Verdict"},
    {...metadata, description: "0:10 Intro\n0:20 Gameplay\n0:40 Verdict"},
    {...metadata, description: "0:00 Intro\n0:20 Gameplay\n0:60 Verdict"}
  ]) assert.deepEqual(verifiedGameChapters(candidate), []);
});
test("game graph exposes chapter clips only for a supported facade", () => {
  const graph = '<script type="application/ld+json" data-ccg-schema="game-graph">{"@graph":[{"@type":"VideoGame"}]}</script>';
  const game = {slug:"test-game",title:"Test Game"};
  const result = enhanceGameGraph(graph + '<button id="game-video-facade"></button>', game, "abcdefghijk", metadata);
  const data = JSON.parse(result.match(/<script[^>]*>([\s\S]*?)<\/script>/)[1]);
  const clips = data["@graph"].find(x => x["@type"] === "VideoObject").hasPart;
  assert.equal(clips.length, 3);
  assert.equal(clips[1].url, "https://www.cheekycommodoregamer.co.uk/games/test-game/?t=20#game-video-section");
  assert.equal(clips[2].endOffset, 60);
  assert.doesNotMatch(enhanceGameGraph(graph, game, "abcdefghijk", metadata), /"hasPart"/);
});
