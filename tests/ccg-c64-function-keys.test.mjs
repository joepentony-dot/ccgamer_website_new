#!/usr/bin/env node
"use strict";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import { CIA, KEY_MAP } from "../js/ccg-c64/core/cia.js";

const html = fs.readFileSync("emulator/c64/index.html", "utf8");
const app = fs.readFileSync("js/ccg-c64/app.js", "utf8");
const css = fs.readFileSync("resources/css/ccg-c64-emulator.css", "utf8");
const names = ["F1", "F3", "F5", "F7"];
const rows = [4, 5, 6, 3];
const cia = new CIA(1);
cia.write(0x02, 0xff); // drive selected CIA keyboard columns as outputs
cia.write(0x03, 0x00); // keyboard rows are inputs
cia.write(0x00, 0xfe); // select keyboard column 0, active low
for (let i = 0; i < names.length; i++) {
  const [col, row] = KEY_MAP[names[i]];
  assert.equal(col, 0);
  assert.equal(row, rows[i]);
  assert(html.includes(`data-c64-fkey="${names[i]}"`), `${names[i]} touchscreen button missing`);
  cia.setKey(col, row, true);
  assert.equal(cia.read(1) & (1 << row), 0, `${names[i]} must drive CIA keyboard matrix low`);
  cia.setKey(col, row, false);
  assert.notEqual(cia.read(1) & (1 << row), 0, `${names[i]} must release CIA keyboard matrix`);
}
assert(css.includes("touch-action: none;"), "Touch buttons must not trigger page gestures");

class FakeButton {
  constructor(name) {
    this.name = name;
    this.listeners = {};
    this.attributes = { "data-c64-fkey": name };
    this.pressed = false;
    this.classList = {
      add: () => { this.pressed = true; },
      remove: () => { this.pressed = false; },
    };
  }
  getAttribute(key) { return this.attributes[key]; }
  addEventListener(name, callback) { (this.listeners[name] ||= []).push(callback); }
  dispatch(name) {
    const event = { pointerId: 1, preventDefault() {} };
    for (const callback of this.listeners[name] || []) callback(event);
  }
  setPointerCapture() {}
}
const sierraStart = new FakeButton("F1");
const buttons = [...names.map(name => new FakeButton(name)), sierraStart];
const start = app.indexOf("// On phones, make short taps long enough");
const end = app.indexOf("void refreshVaultGameList();", start);
assert(start >= 0 && end > start, "Touch function-key handlers must be installed");
let now = 1000;
let nextTimer = 0;
let gamepadSamples = 0;
const timers = new Map();
const ctx = vm.createContext({
  document: { querySelectorAll: selector => {
    assert.equal(selector, "[data-c64-fkey]");
    return buttons;
  } },
  KEY_MAP, machine: { cia1: cia }, running: true, paused: false,
  setup: { hidden: true }, inputStatus: { textContent: "" },
  performance: { now: () => now }, keyboardPriorityUntil: 0,
  applyJoystickInput() {}, pollGamepad() { gamepadSamples++; },
  touchFunctionKeyHolds: new Map(), heldMatrixKeys: new Map(), mobileVirtualHeld: new Map(),
  shiftLeftPhysical: false, shiftRightPhysical: false,
  setTimeout: fn => { const id = ++nextTimer; timers.set(id, fn); return id; },
  clearTimeout: id => timers.delete(id),
});
const matrixStart = app.indexOf("function syncMobileMatrixBit(");
const matrixEnd = app.indexOf("function releaseMobileVirtualKeys(", matrixStart);
assert(matrixStart > 0 && matrixEnd > matrixStart);
vm.runInContext(app.slice(matrixStart, matrixEnd) + app.slice(start, end), ctx);
const f3 = buttons[1];
f3.dispatch("pointerdown");
assert.equal(gamepadSamples, 1, "F3 must sample controller on the same input event");
assert.equal(cia.read(1) & (1 << 5), 0, "F3 pointerdown must reach CIA matrix");
f3.dispatch("pointerup");
assert.equal(cia.read(1) & (1 << 5), 0, "Quick tap must stay down long enough to scan");
now += 130;
for (const [id, callback] of [...timers]) { timers.delete(id); callback(); }
assert.notEqual(cia.read(1) & (1 << 5), 0, "F3 must release after a tap");

const f5 = buttons[2];
f5.dispatch("pointerdown");
assert.equal(cia.read(1) & (1 << 6), 0);
f5.dispatch("pointercancel");
now += 130;
for (const [id, callback] of [...timers]) { timers.delete(id); callback(); }
assert.notEqual(cia.read(1) & (1 << 6), 0, "Cancelled F5 must not remain stuck");

const f7 = buttons[3];
f7.dispatch("pointerdown");
ctx.heldMatrixKeys.set("F7", {col: 0, row: 3});
now += 130;
f7.dispatch("pointerup");
assert.equal(cia.read(1) & (1 << 3), 0, "Physical F7 hold must survive touch release");
ctx.heldMatrixKeys.clear();
cia.setKey(0, 3, false);
assert.equal(cia.read(1), 0xff, "All function keys must be released");

// The Crossfire mobile START button is another F1 touch-function key, not a
// joystick-UP action. Exercise the actual pointer listeners, timer and observer.
const f1Lifecycle = [];
ctx.activeArenaPreview = {
  cancelOneClick: () => f1Lifecycle.push("cancel-auto"),
  armFromUserF1: () => f1Lifecycle.push("arm-local")
};
sierraStart.dispatch("pointerdown");
assert.deepEqual(f1Lifecycle, ["cancel-auto", "arm-local"]);
assert.equal(cia.read(1) & (1 << KEY_MAP.F1[1]), 0,
  "Mobile Crossfire START must hold the real C64 F1 matrix key");
sierraStart.dispatch("pointerup");
assert.equal(cia.read(1) & (1 << KEY_MAP.F1[1]), 0,
  "A quick START tap must survive the C64 scan");
now += 130;
for (const [id, callback] of [...timers]) { timers.delete(id); callback(); }
assert.equal(cia.read(1), 0xff,
  "Mobile Crossfire START must release F1 and leave no stuck key");
console.log("PASS: C64 physical function-key matrix and mobile pointer press/tap/cancel/release");

// BOMB and GRENADE use genuine Space even when the host maps Space to FIRE.
// CLOAK cannot trigger Space or F1. Physical and soft keys may share a bit.
for (const code of ["Space", "KeyC"]) {
  const action = new FakeButton(code);
  const [col,row] = KEY_MAP[code];
  ctx.bindTouchMatrixKey(action,code);
  action.dispatch("pointerdown");
  assert(cia.isKeyDown(col,row));
  assert(!cia.isKeyDown(...KEY_MAP.F1));
  assert(!cia.isKeyDown(...KEY_MAP[code === "Space" ? "KeyC" : "Space"]));
  ctx.mobileVirtualHeld.set("test",{col,row});
  action.dispatch("pointercancel");
  assert(cia.isKeyDown(col,row));
  ctx.mobileVirtualHeld.clear();
  ctx.syncMobileMatrixBit(col,row);
  assert(!cia.isKeyDown(col,row));
  action.dispatch("pointerdown");
  now += 130;
  action.dispatch("lostpointercapture");
  assert(!cia.isKeyDown(col,row));
}
assert.deepEqual(f1Lifecycle, ["cancel-auto", "arm-local"]);
