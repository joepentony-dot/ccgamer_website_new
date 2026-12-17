import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const source = readFileSync(new URL("../js/ccg-mode-engine.js", import.meta.url), "utf8");

function harness({ mobile = true, page = "single-game" } = {}) {
  const created = [];
  const pending = [];
  const timers = new Map();
  let nextTimer = 0;
  function element(attrs = {}) {
    return { getAttribute: k => attrs[k] ?? null, setAttribute: (k,v) => { attrs[k] = v; } };
  }
  class Audio {
    constructor(path) { this.path = path; this.readyState = 0; this.currentTime = 0; this.pauses = 0; created.push(this); }
    load() {}
    pause() { this.pauses++; }
    play() { return new Promise((resolve,reject) => pending.push({ audio: this, resolve, reject })); }
  }
  const root = element({ "data-ccg-page": page });
  const body = element({ "data-ccg-mode": "c64" });
  const document = { documentElement: root, body, readyState: "complete",
    getElementById: () => ({}), querySelector: () => ({}), querySelectorAll: () => [], addEventListener() {} };
  const window = { Audio, location: { pathname: "/games/20-tons/" },
    matchMedia: () => ({ matches: mobile }), clearTimeout: id => timers.delete(id),
    setTimeout: (fn, ms) => { const id = ++nextTimer; timers.set(id, { fn, ms }); return id; } };
  vm.runInNewContext(source, { window, document, localStorage: { getItem: () => null, setItem() {} }, console: { warn() {} } });
  const change = mode => window.CCGModeEngine.applyMode(mode, { animate: false, announce: false, sound: true });
  return { created, pending, timers, change, engine: window.CCGModeEngine };
}

test("mobile game navigation fetches neither optional mode cue until an actual switch", async () => {
  const h = harness();
  assert.equal(h.engine.getMode(), "c64");
  assert.equal(h.created.length, 0);
  h.change("c64");
  assert.equal(h.created.length, 0);
  h.change("amiga");
  assert.equal(h.created.length, 1);
  assert.match(h.created[0].path, /lemmings-lets-go/);
  h.pending[0].resolve();
  await Promise.resolve();
  h.change("c64");
  assert.equal(h.created.length, 2);
  assert.match(h.created[1].path, /c64_speech/);
  assert.equal(h.timers.size, 0);
  h.pending[1].resolve();
  await Promise.resolve();
  assert.equal([...h.timers.values()][0].ms, 1350);
  h.change("amiga");
  assert.equal(h.created.length, 2);
  assert.equal(h.timers.size, 0);
});

test("desktop and other page families retain both warm-up cues", () => {
  for (const h of [harness({ mobile: false }), harness({ page: "home" })]) {
    assert.equal(h.created.length, 2);
    h.change("amiga");
    h.change("c64");
    assert.equal(h.timers.size, 1, "preloaded C64 cutoff retains its synchronous scheduling contract");
    assert.equal([...h.timers.values()][0].ms, 1350);
  }
});

test("stale delayed play completions cannot truncate a later cue", async () => {
  const h = harness();
  h.change("amiga");
  h.change("c64");
  h.change("amiga");
  h.change("c64");
  h.pending[1].resolve();
  await Promise.resolve();
  assert.equal(h.timers.size, 0);
  h.pending[3].resolve();
  await Promise.resolve();
  assert.equal(h.timers.size, 1);
  const audio = h.created[1];
  const pauses = audio.pauses;
  [...h.timers.values()][0].fn();
  assert.equal(audio.pauses, pauses + 1);
});

test("rejected first playback does not arm the C64 stop timer", async () => {
  const h = harness();
  h.change("amiga");
  h.change("c64");
  h.pending[1].reject(new Error("blocked"));
  await Promise.resolve();
  assert.equal(h.timers.size, 0);
  h.change("amiga");
  h.change("c64");
  h.pending[3].resolve();
  await Promise.resolve();
  assert.equal(h.timers.size, 1);
});
