import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { webcrypto } from 'node:crypto';

const source = fs.readFileSync('js/ccg-auth-core.js', 'utf8');
const auth = await import('data:text/javascript;base64,' + Buffer.from(source).toString('base64'));
const community = fs.readFileSync('js/ccg-community-auth.js', 'utf8');

test('public-name policy allows meaningful international gaming aliases but rejects private identities and placeholders', () => {
  for (const name of ['Syregar', 'Cheeky Commodore Gamer', 'Ó Sé', '玩家', 'C64_Fan']) {
    assert.equal(auth.validatePublicName(name), name);
  }
  for (const name of [null, '', 'member', 'player', 'Guest', 'anonymous', 'unknown', 'CCG Member', '1a2b3c4d', 'player-abc123', 'joe@example.net', '12345', 'a', 'A'.repeat(25), 'joe\u200bbloggs', 'bad<name', 'bad\u0001name']) {
    assert.equal(auth.validatePublicName(name), null, String(name));
  }
  assert.equal(auth.validatePublicName('A'.repeat(64), 64), 'A'.repeat(64));
});

test('legacy profile compatibility is limited to the exact previously accepted handle', () => {
  const long='legacy-handle-with-longer-name';
  assert.equal(auth.validatePublicName(long),null);
  assert.equal(auth.validateProfileUsername(long,long), long);
  assert.equal(auth.validateProfileUsername(long,null), null);
  assert.equal(auth.validateProfileUsername(long.toUpperCase(),long), null);
  assert.equal(auth.validateProfileUsername(long+'x',long), null);
  assert.equal(auth.validateProfileUsername('a'.repeat(32),'a'.repeat(32)), null);
  assert.equal(auth.validateProfileUsername('player-abc123','player-abc123'), null);
  assert.equal(auth.validateProfileUsername('a'.repeat(25)+'@mail.com','a'.repeat(25)+'@mail.com'), null);
  assert.equal(auth.validateProfileUsername('玩家',long), '玩家');
});

test('signup sends only the selected public name, preserves optional preferences, and waits for confirmation before profile writes', async () => {
  const calls = [];
  globalThis.window = { ccgSupabase: { getClient: () => ({
    auth: { signUp: async payload => { calls.push(payload); return { data: { user: { id: 'synthetic' }, session: null }, error: null }; } },
    from() { throw new Error('profile write before authentication'); }
  }) } };
  try {
    const bad = await auth.registerUser('person@gmail.com', 'good-password', {}, 'guest');
    assert.equal(bad.error.category, 'public_name');
    const short = await auth.registerUser('person@gmail.com', 'short', {}, 'Syregar');
    assert.equal(short.error.category, 'weak_password');
    assert.equal(calls.length, 0);
    const valid = await auth.registerUser('person@gmail.com', 'good-password', { notifyNewGames: true, choiceRecorded: true }, 'Syregar');
    assert.equal(valid.error, null);
    assert.deepEqual(calls[0].options.data, { username: 'Syregar', display_name: 'Syregar', notify_new_games: true, notify_newsletter: false, notification_preferences_presented: true });
    await auth.registerUser('person@gmail.com', 'good-password');
    assert.equal('username' in calls[1].options.data, false);
  } finally { delete globalThis.window; }
});

test('profile bootstrap never publishes an email local-part and preserves selected metadata', async () => {
  const rows = [];
  let user = { id: 'synthetic', email: 'private.email@gmail.com', user_metadata: { full_name: 'Private name' } };
  globalThis.crypto ||= webcrypto;
  globalThis.window = { ccgSupabase: { getClient: () => ({
    auth: { signInWithPassword: async () => ({ data: { user }, error: null }) },
    from() { return { select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: null }) }) }), insert: async payload => { rows.push(payload); return { error: null }; } }; }
  }) } };
  try {
    await auth.loginUser(user.email, 'good-password');
    assert.equal(rows[0].username, null);
    assert.equal(rows[0].display_name, null);
    user = { ...user, user_metadata: { username: 'Syregar', display_name: 'Syregar' } };
    await auth.loginUser(user.email, 'good-password');
    assert.equal(rows[1].username, 'Syregar');
    assert.equal(rows[1].display_name, 'Syregar');
  } finally { delete globalThis.window; }
});

test('community signup requires a public name and uses shared auth; fallback writes do not overwrite existing profiles', () => {
  assert.match(community, /name="username" required minlength="2" maxlength="24"/);
  assert.match(community, /core\.registerUser\(email, password, \{\}, username, displayName\)/);
  assert.doesNotMatch(community, /auth\.signUp|Math\.random\(\)|metadata\.full_name/);
  assert.match(community, /if \(!selectedUsername\) return null;/);
  assert.match(community, /\.insert\(payload\)/);
  assert.match(community, /error\.code === '23505'.*fetchProfile/);
});
