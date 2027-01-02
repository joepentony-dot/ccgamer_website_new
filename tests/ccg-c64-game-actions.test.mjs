import test from "node:test";
import assert from "node:assert/strict";
import { KEY_MAP } from "../js/ccg-c64/core/cia.js";
import { actionKeys, defaultActions, fireCaption, padKeys, padLabel, gameActions, gamePorts, validateActions } from "../js/ccg-c64/game-actions.js";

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

test("flight, puzzle and menu layouts match only the mounted editions", () => {
  const keys = {
    "more-thrust": ["Space", "ShiftLeft", "F5", "F7"],
    "more-head-over-heels": ["F10", "ArrowDown", "F5", "F3", "ShiftLeft"],
    "more-arkanoid": ["KeyJ", "Digit1", "Digit2"],
    "more-jumpman-junior": ["Digit1", "Digit2", "Digit3", "Digit4", "Digit5"],
    "more-xevious": ["F1", "F3", "F5"], "more-cauldron": [],
    "robotron-2084": ["F1", "F3", "F5", "F7"],
    "more-bruce-lee": ["Jump", "F7", "F3", "F5", "Space"],
    "more-fort-apocalypse": ["F3", "F5", "F7"],
    "more-archon": ["F7", "F3", "F5", "F9"],
    "more-spindizzy": ["Space", "F1", "F3", "F5", "F7"],
    "more-exolon": ["Digit1", "Digit4", "Digit5"],
    "more-sanxion": ["F1", "F3", "F5", "F9"],
    "more-raid-on-bungeling-bay": ["F9"], "more-airwolf": ["Space", "F10"],
    "more-starquake": ["F3"], "more-spy-vs-spy": ["F9"],
  };
  for (const [name, expected] of Object.entries(keys)) {
    const key = cartridge(name);
    const buttons = defaultActions(key);
    assert.deepEqual(codes(buttons), expected, name);
    assert.deepEqual(validateActions(key, buttons), buttons);
    assert.equal(fireCaption(key), ["more-jumpman-junior", "more-head-over-heels"].includes(name) ? "JUMP" : "FIRE");
    assert.deepEqual(codes(defaultActions(key + "-demo")), ["Jump"]);
  }
  const ports = gamePorts(() => null);
  assert.equal(ports.select(id("bruce-lee"), 2), 1);
  assert.equal(ports.select(id("archon"), 1), 1);
  assert.equal(ports.select(cartridge("robotron-2084"), 1), 1);
  assert.equal(ports.select(id("jumpman-junior"), 1), 2);
  assert.equal(ports.select(id("head-over-heels"), 2), 1);
  assert.equal(ports.select(id("cauldron"), 1), 2);
  assert.equal(ports.select(null, 2), 2);
});

test("Thrust translates the touch pad and respects other keyboard holders", async () => {
  const { readFileSync } = await import("node:fs");
  const { runInNewContext } = await import("node:vm");
  const app = readFileSync(new URL("../js/ccg-c64/app.js", import.meta.url), "utf8");
  const keys = padKeys(id("thrust"));
  assert.deepEqual(keys, [[1, "ShiftLeft"], [2, "Space"], [4, "KeyA"], [8, "KeyS"], [16, "Enter"]]);
  for (const name of [null, id("thrust-ii"), cartridge("thrust"), id("dropzone")]) assert.equal(padKeys(name), null);
  const down = new Set();
  const heldMatrixKeys = new Map();
  const touchHeldButtons = new Map();
  const ctx = {
    KEY_MAP, keys, fireButton: {}, touchDpadDirections: new Map([1,2,4,8].map(bit => [bit, {}])),
    touchHeldButtons, touchFunctionKeyHolds: new Map(), mobileVirtualHeld: new Map(),
    touchHeldMask: 0, touchJoyByte: 255, heldMatrixKeys, shiftLeftPhysical: false, shiftRightPhysical: false,
    pollGamepad() {}, applyJoystickInput() {},
    machine: { cia1: { setKey(col, row, pressed) {
      const bit = col + "," + row;
      if (pressed) down.add(bit);
      else down.delete(bit);
    } } },
  };
  runInNewContext(app.slice(app.indexOf("function syncMobileMatrixBit("), app.indexOf("function releaseMobileVirtualKeys(")) +
    app.slice(app.indexOf("let activePadKeys ="), app.indexOf("const touchProfiles =")) +
    "\nactivePadKeys = keys;", ctx);
  const step = (mask, ...codes) => {
    touchHeldButtons.set("pad", {mask});
    ctx.syncTouchJoystick();
    assert.deepEqual(down, new Set(codes.map(code => KEY_MAP[code].join(","))));
    assert.equal(ctx.touchJoyByte, 255);
  };
  step(5, "KeyA", "ShiftLeft");
  step(25, "KeyS", "ShiftLeft", "Enter");
  step(2, "Space");
  heldMatrixKeys.set("Space", {col: 7, row: 4});
  step(0, "Space");
  heldMatrixKeys.clear();
  ctx.syncMobileMatrixBit(7, 4);
  assert.equal(down.size, 0);
  assert.equal(ctx.touchFunctionKeyHolds.size, 0);
  runInNewContext("activePadKeys = null; syncTouchJoystick();", ctx);
  touchHeldButtons.set("pad", {mask: 9});
  ctx.syncTouchJoystick();
  assert.equal(ctx.touchJoyByte, 246);
  assert.equal(down.size, 0);
});

test("arcade presets and extra controls are limited to exact cartridge identities", () => {
  const keys = {
    "spy-hunter": ["KeyZ", "KeyK", "KeyN", "KeyE", "Space"],
    "more-davids-midnight-magic": ["F10", "Space", "KeyZ", "KeyM", "F1"],
    "ms-pac-man": ["F1", "F3", "F5"], "jungle-hunt": ["F1", "F3", "F5"],
    battlezone: ["F1"], popeye: ["Digit1", "Digit2"], "q-bert": ["Digit1", "Digit2"],
    "radar-rat-race": ["F1", "KeyS"], "jupiter-lander": [],
    "gateway-to-apshai": ["F3", "F5", "F7"], beamrider: ["F1", "F9"],
    "star-trek": ["F1", "F7"], "star-wars": ["Space", "F9"],
    tapper: ["KeyJ", "Digit1", "Digit2", "KeyA", "KeyE"],
    "more-uridium-14770873b1ee": ["F1", "F3", "F7"],
  };
  for (const [name, expected] of Object.entries(keys)) {
    const key = cartridge(name);
    const controls = defaultActions(key);
    assert.deepEqual(codes(controls), expected, name);
    assert.deepEqual(validateActions(key, controls), controls);
    assert.deepEqual(codes(defaultActions(key + "-alt")), ["Jump"]);
  }
  const spy = cartridge("spy-hunter");
  const pinball = id("davids-midnight-magic");
  assert.equal(fireCaption(spy), "FRONT");
  assert.equal(fireCaption(pinball), "RIGHT");
  assert.equal(fireCaption(cartridge("jupiter-lander")), "THRUST");
  assert.deepEqual(padKeys(spy), [[1,"KeyI"],[2,"KeyK"],[4,"KeyJ"],[8,"KeyL"],[16,"KeyA"]]);
  assert.deepEqual(padKeys(pinball), [[1,"F5"],[2,"F7"],[4,"F10"],[8,"ShiftRight"],[16,"ShiftRight"]]);
  assert.match(padLabel(pinball), /flippers/);
  assert.match(padLabel(spy), /steer/);
  assert.match(padLabel(null), /joystick/);
  assert.equal(padKeys(id("spy-hunter")), null);
  assert.deepEqual(codes(defaultActions(id("uridium"))), ["Jump"]);
  const ports = gamePorts(() => null);
  for (const name of ["ms-pac-man", "jungle-hunt", "jupiter-lander", "radar-rat-race", "popeye", "q-bert", "star-wars"]) {
    assert.equal(ports.select(cartridge(name), 2), 1);
    assert.equal(ports.select(null, 1), 2);
  }
  for (const name of ["gateway-to-apshai", "tapper"]) {
    assert.equal(ports.select(cartridge(name), 1), 2);
    assert.equal(ports.select(null, 2), 1);
  }
});

test("mobile game buttons name the action and omit unused JUMP controls", () => {
  const layouts = [
    [id("dropzone"), "FIRE", [["Space", "BOMB"], ["KeyC", "CLOAK"]]],
    [id("commando"), "FIRE", [["Space", "GRENADE"]]],
    [id("operation-wolf"), "FIRE", [["F3", "STICK"], ["Space", "GRENADE"]]],
    ["library:owner-crt-pole-position", "FIRE", [["F1", "START"], ["F3", "LAPS"], ["F5", "TRACK"]]],
    ["library:owner-crt-spy-hunter", "FRONT", [
      ["KeyZ", "REAR"], ["KeyK", "KEY"], ["KeyN", "NOVICE"], ["KeyE", "EXPERT"], ["Space", "SKIP"],
    ]],
  ];
  const actions = gameActions(() => null);
  for (const [key, primary, extras] of layouts) {
    assert.equal(fireCaption(key), primary, key);
    assert.deepEqual(actions.read(key).map(({code, label}) => [code, label]), extras, key);
  }
});

test("the editor only reports a saved layout when the browser persisted it", async () => {
  const { readFileSync } = await import("node:fs");
  const { runInNewContext } = await import("node:vm");
  const app = readFileSync(new URL("../js/ccg-c64/app.js", import.meta.url), "utf8");
  // Include the emulator's memory fallback. It works for the current session
  // but a write to it must not look like a successful browser save.
  const mount = window => runInNewContext(
    app.slice(app.indexOf("const localStorage ="), app.indexOf("const vault =")) +
    app.slice(app.indexOf("const touchProfiles ="), app.indexOf("const touchPorts =")) +
    "\ntouchProfiles;", { window, gameActions });
  const game = id("dropzone");
  const custom = [{code:"KeyP", label:"PAUSE"}];
  const blocked = { get localStorage() { throw new Error("Storage denied"); } };
  const session = mount(blocked);
  assert.equal(session.save(game, custom), false);
  assert.deepEqual(codes(session.read(game)), ["KeyP"]);
  assert.deepEqual(codes(session.read(id("commando"))), ["Space"]);
  assert.deepEqual(codes(mount(blocked).read(game)), ["Space", "KeyC"]);

  const data = new Map();
  const browser = { localStorage: {
    getItem: key => data.get(key),
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  } };
  assert.equal(mount(browser).save(game, custom), true);
  browser.localStorage.setItem = () => { throw new Error("Quota exceeded"); };
  const full = mount(browser);
  assert.deepEqual(codes(full.read(game)), ["KeyP"]);
  assert.equal(full.save(game, []), false);
  assert.deepEqual(codes(full.read(game)), []);
  assert.deepEqual(codes(mount(browser).read(game)), ["KeyP"]);
  assert.equal(full.save(game, null), true);
  assert.deepEqual(codes(mount(browser).read(game)), ["Space", "KeyC"]);
});

for (const end of ["pointerup", "pointercancel", "lostpointercapture"]) {
  test("two contacts on one action stay independent through " + end, async () => {
    const { readFileSync } = await import("node:fs");
    const { runInNewContext } = await import("node:vm");
    const app = readFileSync(new URL("../js/ccg-c64/app.js", import.meta.url), "utf8");
    const start = app.indexOf('for (const button of document.querySelectorAll("[data-joy-mask]"))');
    const handlers = app.slice(start, app.indexOf("configureJump(null);", start));
    const sync = app.slice(app.indexOf("let activePadKeys ="), app.indexOf("const touchProfiles ="));
    for (const mask of [16, 1]) {
      const events = new Map(), states = [];
      const button = {
        getAttribute: () => String(mask),
        addEventListener: (name, fn) => events.set(name, fn),
        setPointerCapture() {},
      };
      const pad = { contains: () => false };
      const holds = new Map([[pad, {mask: 4}]]);
      const ctx = {
        document: {querySelectorAll: () => [button]}, touchDpad: pad,
        touchHeldButtons: holds, touchHeldMask: 4, touchJoyByte: 0xfb, inputStatus: null,
        pollGamepad() {}, applyJoystickInput() { states.push(ctx.touchJoyByte); },
      };
      runInNewContext(sync + "\n" + handlers, ctx);
      const emit = (name, pointerId) => events.get(name)({pointerId, preventDefault() {}});
      for (const first of [2, 1]) {
        states.length = 0;
        emit("pointerdown", 1);
        emit("pointerdown", 2);
        emit(end, first);
        emit("lostpointercapture", first);
        assert.equal(ctx.touchJoyByte, 0xfb & ~mask, "keep the other contact and steering");
        emit("pointerup", 3 - first);
        assert.deepEqual(states, [0xfb & ~mask, 0xfb], "one press, one release");
        assert.equal(holds.has(button), false);
      }
    }
  });
}


function matrixContactCases(app, runInNewContext, test, assert) {
  const matrix = app.slice(app.indexOf("function syncMobileMatrixBit("), app.indexOf("function releaseMobileVirtualKeys("));
  const start = app.indexOf("const MIN_TOUCH_FUNCTION_KEY_MS");
  const bindings = app.slice(start, app.indexOf("void refreshVaultGameList();", start));
  function fixture(code) {
    let now = 0, sequence = 0, down = false, nativeF1 = 0, arms = 0;
    const timers = new Map(), holds = new Map(), handlers = new Map(), writes = [], captures = [], physical = new Map();
    const button = {addEventListener: (name, fn) => handlers.set(name, fn),
      setPointerCapture: id => captures.push(id), classList: {add(){}, remove(){}}};
    const keys = {Space: [7,4], KeyC: [2,4], F1: [0,4]};
    const ctx = {document: {querySelectorAll: () => []}, KEY_MAP: keys,
      touchFunctionKeyHolds: holds, heldMatrixKeys: physical, mobileVirtualHeld: new Map(),
      shiftLeftPhysical: false, shiftRightPhysical: false,
      performance: {now: () => now}, setTimeout: (fn, ms) => {
        timers.set(++sequence, {fn, at: now + ms}); return sequence;
      }, clearTimeout: id => timers.delete(id), running: true, paused: false,
      setup: {hidden: true}, pollGamepad(){}, inputStatus: null,
      machine: {cia1: {setKey(col, row, value){down = value; writes.push(value)}}},
      activeArenaPreview: {requestNativeF1(){nativeF1++; return false}, armFromUserF1(){arms++}}};
    runInNewContext(matrix + "\n" + bindings + "\nbindTouchMatrixKey(button, code);", {...ctx, button, code});
    return {emit: (name,id) => handlers.get(name)({pointerId:id, preventDefault(){}}),
      tick: t => {now=t; for(const [id,v] of [...timers]) if(v.at<=now){timers.delete(id);v.fn();}},
      state: () => down, writes, captures, holds, timers, physical,
      nativeF1: () => nativeF1, arms: () => arms, key: keys[code]};
  }
  for (const key of ["Space","KeyC","F1"]) for (const end of ["pointerup","pointercancel","lostpointercapture"]) for (const first of [1,2]) {
    test("matrix action "+key+" two contacts "+end+" first="+first, () => {
      const f=fixture(key);
      f.emit("pointerdown",1); f.tick(10); f.emit("pointerdown",2); f.tick(130);
      f.emit(end,first); f.emit("lostpointercapture",first);
      assert.equal(f.state(),true); assert.deepEqual(f.writes,[true]); assert.deepEqual(f.captures,[1,2]);
      f.emit("pointerup",3-first);
      assert.equal(f.state(),false); assert.deepEqual(f.writes,[true,false]); assert.equal(f.holds.size,0);
      assert.equal(f.nativeF1(),key==="F1"?1:0); assert.equal(f.arms(),key==="F1"?1:0);
    });
  }
  test("matrix action single quick tap retains the 120 ms scan window", () => {
    const f=fixture("Space"); f.emit("pointerdown",1); f.tick(5); f.emit("pointerup",1);
    f.emit("lostpointercapture",1); f.tick(119); assert.equal(f.state(),true);
    f.tick(120); assert.equal(f.state(),false); assert.deepEqual(f.writes,[true,false]); assert.equal(f.timers.size,0);
  });
  test("matrix action cancellation immediately clears the last contact", () => {
    const f=fixture("KeyC"); f.emit("pointerdown",1); f.tick(5); f.emit("pointercancel",1);
    assert.equal(f.state(),false); assert.equal(f.holds.size,0); assert.equal(f.timers.size,0);
  });
  test("matrix action does not release a physically held matching key", () => {
    const f=fixture("Space"); f.emit("pointerdown",1); f.tick(130);
    f.physical.set("Space",{col:f.key[0],row:f.key[1]}); f.emit("pointerup",1);
    assert.equal(f.state(),true); assert.equal(f.holds.size,0);
  });
}

test("matrix action contact ownership and minimum pulse", async (t) => {
  const {readFileSync} = await import("node:fs");
  const {runInNewContext} = await import("node:vm");
  const app = readFileSync(new URL("../js/ccg-c64/app.js", import.meta.url), "utf8");
  const cases = [];
  matrixContactCases(app, runInNewContext, (name, fn) => cases.push([name,fn]), assert);
  for (const [name,fn] of cases) await t.test(name,fn);
});
