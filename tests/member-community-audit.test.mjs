import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const audit = 'scripts/audit-member-community.js';
const files = [
  "supabase/migrations/20260805_member_hub_public_profiles.sql",
  "resources/js/auth/member-community.js",
  "resources/js/auth/public-member.js",
  "community/member.html",
  "resources/css/member-community.css",
  "js/ccg-member-community-loader.js",
  "js/ccg-nav-core.js",
  "js/ccg-auth-core.js"
];
const cases = [
  [
    "resources/js/auth/member-community.js",
    "return validateProfileUsername(value, state.profile?.username);",
    "return value;",
    "Shared member identity contract (hubModule)"
  ],
  [
    "resources/js/auth/member-community.js",
    "const validName = selectedPublicUsername(username);",
    "const validName = username;",
    "Shared member identity contract (hubModule)"
  ],
  [
    "resources/js/auth/member-community.js",
    "const url = publicProfileUrl(validName);",
    "const url = publicProfileUrl(username);",
    "Shared member identity contract (hubModule)"
  ],
  [
    "resources/js/auth/member-community.js",
    "const username = selectedPublicUsername(document.getElementById('memberPublicUsername')?.value);",
    "const username = document.getElementById('memberPublicUsername')?.value;",
    "Both public-profile save and copy"
  ],
  [
    "resources/js/auth/member-community.js",
    "openLink.removeAttribute('href');",
    "openLink.href = '#';",
    "Shared member identity contract (hubModule)"
  ],
  [
    "resources/js/auth/member-community.js",
    "if (copyButton) copyButton.disabled = true;",
    "if (copyButton) copyButton.disabled = false;",
    "Shared member identity contract (hubModule)"
  ],
  [
    "resources/js/auth/public-member.js",
    "const username = validatePublicName(suppliedName)",
    "const username = suppliedName",
    "Shared member identity contract (publicModule)"
  ],
  [
    "resources/js/auth/public-member.js",
    "client.rpc('get_my_public_profile_preview')",
    "client.rpc('get_public_member_profile')",
    "Shared member identity contract (publicModule)"
  ],
  [
    "resources/js/auth/public-member.js",
    "client.rpc('get_public_member_profile', { member_handle: username })",
    "client.rpc('get_my_public_profile_preview')",
    "Shared member identity contract (publicModule)"
  ],
  [
    "js/ccg-auth-core.js",
    "value !== existingUsername",
    "false",
    "Shared member identity contract (authCore)"
  ],
  [
    "js/ccg-auth-core.js",
    "return validatePublicName(value, 31);",
    "return value;",
    "Shared member identity contract (authCore)"
  ],
  [
    "supabase/migrations/20260805_member_hub_public_profiles.sql",
    "is_public boolean not null default false",
    "is_public boolean not null default true",
    "Member Community migration"
  ],
  [
    "supabase/migrations/20260805_member_hub_public_profiles.sql",
    "where p.is_public = true",
    "where true",
    "Member Community migration"
  ]
];

function withFixture(callback) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'ccg-member-audit-'));
  try {
    for (const file of [audit, ...files]) {
      const target = path.join(tmp, file);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.copyFileSync(path.join(root, file), target);
    }
    return callback(tmp);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
function runAudit(tmp) {
  const result = spawnSync(process.execPath, [path.join(tmp, audit)], {
    cwd: tmp, encoding: 'utf8', timeout: 10000
  });
  assert.ifError(result.error);
  assert.equal(result.signal, null);
  return result;
}
test('real member audit accepts the exact unmodified checkout', () => withFixture(tmp => {
  const result = runAudit(tmp);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Member Community audit passed/);
}));
for (const [file, before, after, expected] of cases) {
  test('real member audit rejects removal of ' + before, () => withFixture(tmp => {
    const target = path.join(tmp, file);
    const original = fs.readFileSync(target, 'utf8');
    assert.ok(original.includes(before), 'mutation must exercise an existing guard');
    fs.writeFileSync(target, original.replace(before, after));
    const result = runAudit(tmp);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.ok(result.stderr.includes(expected), result.stderr);
  }));
}
