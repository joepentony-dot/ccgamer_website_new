import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const gate = fs.readFileSync("js/ccg-play-maintenance-owner-gate.js", "utf8");
const register = fs.readFileSync("auth/register.html", "utf8");
const authCss = fs.readFileSync("resources/css/auth.css", "utf8");

test("Dungeon public overlay announces development instead of member login", () => {
  const start = gate.indexOf('  function showMemberGate(publicReason = "") {');
  const end = gate.indexOf("  async function checkAccess()", start);
  assert.ok(start >= 0 && end > start);
  const overlay = gate.slice(start, end);
  assert.match(overlay, /C64 Dungeon Carnage Is In Development/);
  assert.match(overlay, /Public gameplay is temporarily unavailable/);
  assert.match(overlay, /Stay tuned/);
  assert.doesNotMatch(overlay, /Current Members Only|SIGN IN AS AN ASSIGNED MEMBER|auth\/login\.html/);
  assert.match(overlay, /ccg-member-beta-access-gate/);
  assert.match(overlay, /aria-labelledby/);
  assert.match(overlay, /ccg-member-beta-exit/);
});

test("protected runtime and owner preview access are preserved", () => {
  assert.match(gate, /async function resolveAccountAccess\(/);
  assert.match(gate, /async function resolvePublicPlaytestAccess\(/);
  assert.match(gate, /ccg_validate_dungeon_carnage_public_playtest/);
  assert.match(gate, /isOwnerProfile\(access\?\.profile\)/);
  assert.match(gate, /dispatchAllowed\("owner"\)/);
  assert.match(gate, /dispatchAllowed\("public-24h-playtest"\)/);
  assert.match(gate, /if \(!runtimeAccessGranted\)/);
  assert.match(gate, /showMemberGate\(publicReason/);
});

test("registration is fail-closed until shared authenticated readiness and never serializes credentials natively", () => {
  assert.match(register, /<meta name="robots" content="noindex,follow"/);
  assert.match(register, /href="\.\/login\.html"/);
  assert.match(register, /<form id="registerForm" method="post" hidden>/);
  assert.match(register, /<button type="submit" class="auth-btn" disabled>/);
  assert.doesNotMatch(register, /<input[^>]+\bname\s*=|<form[^>]+\baction\s*=|auth\.signUp\s*\(/i);
  assert.match(register, /from '\.\.\/js\/ccg-auth-core\.js'/);
  assert.match(register, /event\.preventDefault\(\)/);
  assert.match(register, /if \(!ready \|\| pending \|\| complete\) return;/);
  assert.ok(register.indexOf("form.addEventListener('submit'") < register.indexOf("await getRegistrationReadiness()"));
  assert.match(register, /current\.data\.user !== null/);
  assert.match(register, /ready = true;\s*form\.hidden = false;\s*submit\.disabled = false;/);
  assert.match(register, /Registration is currently unavailable/);
  assert.match(register, /result\.data\.session[\s\S]*?await logoutUser\(\)/);
  assert.match(register, /Check your email for the confirmation link before signing in/);
  assert.match(authCss, /\.auth-notifications/);
  assert.match(authCss, /\.auth-maintenance-note/);
  assert.match(authCss, /\.auth-maintenance-actions/);
});
