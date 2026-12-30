import test from "node:test";
import assert from "node:assert/strict";
import { KEY_MAP } from "../js/ccg-c64/core/cia.js";
import { actionKeys, defaultActions, fireCaption, gameActions, gamePorts, validateActions } from "../js/ccg-c64/game-actions.js";

const id = name => "library:owner-crt-more-" + name;
const codes = actions => actions.map(item => item.code);

test("presets apply only to exact game IDs and use real C64 keys", () => {
  const expected = {
    dropzone: ["Space", "KeyC"], commando: ["Space"], "green-beret": ["Jump", "Space"],
    "operation-wolf": ["F3", "Space"], "rambo-first-blood-part-ii": ["Space"],
    "last-ninja-the": ["Space", "F3", "F5"],
    "skool-daze": ["KeyN", "KeyW", "KeyS", "KeyH", "KeyJ"],
    armalyte: ["Space", "F1"], "project-firestart": ["KeyI", "KeyC", "KeyP"],
    "bionic-commando": ["F10"], paradroid: ["F9"],
    "greatgianasistersthe-77353deddc75": ["Jump", "Digit2"],
    hawkeye: ["Jump", "F1", "F3", "F5", "F7"], nemesis: ["ShiftRight", "Space"],
    "raid-over-moscow": ["Space", "F7", "F1", "F3", "F5"],
    cybernoid: ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"],
    "dropzone-demo": ["Jump"], "commando-2": ["Jump"],
  };
  for (const [name, keys] of Object.entries(expected)) {
    const defaults = defaultActions(id(name));
    assert.deepEqual(codes(defaults), keys);
    assert.deepEqual(validateActions(id(name), defaults), defaults);
  }
  assert.deepEqual(codes(defaultActions("library:owner-crt-ghostbusters")), ["F1", "F3", "Enter"]);
  assert.deepEqual(codes(defaultActions(id("ghostbusters"))), ["Jump"]);
  for (const code of actionKeys.keys()) if (code !== "Jump") assert.ok(KEY_MAP[code], code);
});

test("edits persist separately per title, allow FIRE only and restore defaults", () => {
  const data = new Map();
  const storage = () => ({
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  });
  const game = id("dropzone");
  const custom = [{code:"KeyP", label:"PAUSE"}, {code:"Enter", label:""}];
  const profiles = gameActions(storage);
  assert.ok(profiles.save(game, custom));
  assert.ok(profiles.save(id("other"), []));
  const restored = gameActions(storage);
  assert.deepEqual(restored.read(game).map(item => item.label), ["PAUSE", "RETURN"]);
  assert.deepEqual(codes(restored.read(id("other"))), []);
  assert.deepEqual(codes(restored.read(id("new"))), ["Jump"]);
  assert.ok(restored.save(game, null));
  assert.deepEqual(codes(gameActions(storage).read(game)), ["Space", "KeyC"]);
});

test("reject duplicate, unknown, oversized or malformed mappings without losing valid settings", () => {
  const game = id("commando");
  const profiles = gameActions(() => { throw Error("denied"); });
  const key = {code:"KeyS", label:"START"};
  assert.equal(profiles.save(game, [key]), false);
  for (const bad of [[key,key], [null], [{code:"constructor",label:"X"}], Array(6).fill(key),
    [{code:"KeyX", label:"<html>"}], [{code:"KeyY",label:"LONGTEXT"}]]) {
    assert.throws(() => profiles.save(game,bad));
    assert.deepEqual(codes(profiles.read(game)), ["KeyS"]);
    const corrupted = gameActions(() => ({getItem: () => JSON.stringify(bad)}));
    assert.deepEqual(codes(corrupted.read(game)), ["Space"]);
  }
});

const cartridge = name => "library:owner-crt-" + name;

test("cartridge menu keys are edition-specific and validated through the editor", () => {
  const keys = {
    defender: ["Space", "F1", "F3", "F5"],
    "donkey-kong": ["F1", "F3", "F5"],
    "dig-dug": ["F1", "F3", "F5", "Space"],
    "pac-man": ["F1", "F3", "F5"],
    centipede: ["F1", "F3"],
    galaxian: ["F1", "F3", "F5", "Space"],
    "pole-position": ["F1", "F3", "F5"],
    "moon-patrol": ["Jump", "F1", "F3", "Space"],
    gyruss: ["F1", "F5"], pitfall: ["F1"], "h-e-r-o": ["F1", "F3"],
    "river-raid": ["F1", "F3"], "international-soccer": ["F5", "F1", "F3"],
    "wizard-of-wor": ["F9"], choplifter: ["F9"], gorf: [], frogger: [],
    "more-forbidden-forest": ["F1", "F3", "F5", "F7"],
  };
  for (const [name, expected] of Object.entries(keys)) {
    const game = cartridge(name);
    const controls = defaultActions(game);
    assert.deepEqual(codes(controls), expected, name);
    assert.deepEqual(validateActions(game, controls), controls);
    assert.equal(fireCaption(game), ["donkey-kong", "pitfall"].includes(name) ? "JUMP" : "FIRE");
  }
  assert.deepEqual(codes(defaultActions(id("frogger-64"))), ["Jump"]);
  assert.equal(fireCaption(id("donkeykongocean-cb1f1ec24afc")), "FIRE");
  assert.equal(fireCaption(null), "FIRE");
});

test("switches are remembered per cartridge while other game and desktop ports stay independent", () => {
  const data = new Map();
  const storage = () => ({
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value),
  });
  const ports = gamePorts(storage);
  const defender = cartridge("defender");
  assert.equal(ports.select(defender, 2), 1);
  assert.equal(data.size, 0);
  ports.save(2);
  assert.equal(data.has("ccg.emulator.c64.joystickPort"), false);
  assert.equal(ports.select(defender, 2), 2);
  assert.equal(ports.select(cartridge("pitfall"), 2), 1);
  assert.equal(ports.select(null, 1), 2);
  assert.equal(gamePorts(storage).select(defender, 1), 2);
  assert.equal(ports.select(id("operation-wolf"), 1), 2);
  assert.equal(ports.select(cartridge("centipede"), 2), 2);
  assert.equal(ports.select(id("other"), 2), 1);
  assert.equal(ports.select(id("crossfiresierraonline-0c60e852f438"), 1), 1);
  const denied = gamePorts(() => { throw Error("blocked"); });
  assert.equal(denied.select(defender, 2), 1);
  denied.save(2);
  assert.equal(denied.select(null, 2), 2);
  assert.equal(denied.select(defender, 1), 2);
});
