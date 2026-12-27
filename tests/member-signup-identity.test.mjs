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

test('canonically equivalent chosen names normalize before validation and length checks', () => {
  assert.equal(auth.validatePublicName('Se\u0301amus64'), 'Séamus64');
  assert.equal(auth.validatePublicName('Séamus64'), 'Séamus64');
  assert.equal(auth.validatePublicName('e\u0301'.repeat(24)), 'é'.repeat(24));
  assert.equal(auth.validatePublicName('e\u0301'.repeat(25)), null);
  assert.equal(auth.validatePublicName('Joe\u{E0061}Retro'), null);
  assert.equal(auth.validateProfileUsername('Se\u0301amus64', 'Séamus64'), 'Séamus64');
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
  assert.match(community, /name="username" required minlength="2" maxlength="96"/);
  assert.match(community, /core\.registerUser\(email, password, preferences, username, displayName\)/);
  assert.doesNotMatch(community, /auth\.signUp|Math\.random\(\)|metadata\.full_name/);
  assert.match(community, /if \(!selectedUsername\) return null;/);
  assert.match(community, /\.insert\(payload\)/);
  assert.match(community, /error\.code === '23505'.*fetchProfile/);
});

test('standalone login rejects external, ambiguous and self-referential return paths', () => {
  const page=fs.readFileSync('auth/login.html','utf8');
  const fn=page.match(/    function getSafeReturnPath\(\) \{[\s\S]*?\n    \}(?=\n\n    function redirectAfterLogin)/)?.[0];
  assert.ok(fn);
  const run=(value)=>new Function('window','URL','URLSearchParams',fn+'\nreturn getSafeReturnPath();')({
    location:{origin:'https://www.cheekycommodoregamer.co.uk',pathname:'/auth/login.html',
      search:'?returnTo='+encodeURIComponent(value)}
  },URL,URLSearchParams);
  for(const value of ['//outside.invalid','/\\outside.invalid','/\t/outside.invalid','https://outside.invalid','/../..//outside.invalid','/auth/login.html?retry=1','/auth/./login.html','#bad']) assert.equal(run(value),'/',value);
  for(const value of ['/games/wasteland/','/admin/?view=videos#results','/games/../home.html']) assert.equal(run(value),new URL(value,'https://www.cheekycommodoregamer.co.uk').pathname+new URL(value,'https://www.cheekycommodoregamer.co.uk').search+new URL(value,'https://www.cheekycommodoregamer.co.uk').hash);
  assert.match(page,/window\.location\.replace\(getSafeReturnPath\(\)\)/);
});

test('reset minimum matches signup, existing short login passwords remain supported and structured errors are actionable', async () => {
  const updates=[],logins=[];
  let loginError={code:'email_not_confirmed'};
  let updateError=null;
  globalThis.window={ccgSupabase:{getClient:()=>({auth:{
    updateUser:async payload=>{updates.push(payload);return {error:updateError}},
    signInWithPassword:async payload=>{logins.push(payload);return {error:loginError}}
  }})}};
  try {
    const reset=fs.readFileSync('auth/reset.html','utf8');
    assert.equal((reset.match(/minlength="10"/g)||[]).length,2);
    assert.match(reset,/password\.length < 10/);
    for(const password of ['','short','123456789']) assert.ok((await auth.updatePassword(password)).error);
    assert.equal(updates.length,0);
    assert.equal((await auth.updatePassword('1234567890')).error,null);
    assert.equal(updates.length,1);
    updateError={code:'weak_password'};
    assert.match((await auth.updatePassword('another-good-password')).error.message,/stronger password/);
    updateError={code:'weak_password',message:'Password should be at least 14 characters'};
    assert.match((await auth.updatePassword('another-good-password')).error.message,/14 characters/);
    assert.match((await auth.loginUser('person@gmail.com','old')).error.message,/confirm your email/);
    assert.equal(logins[0].password,'old');
    loginError={code:'invalid_credentials'};
    assert.match((await auth.loginUser('person@gmail.com','old')).error.message,/Invalid email or password/);
  } finally { delete globalThis.window; }
});


async function exerciseStandaloneAuthPage(page, operation) {
  let handler, calls=0, release, reject, mode='pending';
  const states=[], button={disabled:false};
  const form={querySelector:()=>button, addEventListener:(_name,fn)=>{handler=fn;}};
  const fields={email:{value:'person@example.invalid'},password:{value:'good-password'},confirmPassword:{value:'good-password'},formMessage:{}};
  const module=page.match(/<script type="module">([\s\S]*?)<\/script>/)?.[1].replace(/^\s*import .*;\s*$/gm,'');
  if(!module) throw Error('missing module');
  const request=async()=>{calls++; if(mode==='pending')return new Promise((res,rej)=>{release=res;reject=rej;});if(mode==='throw')throw Error('offline');return {error:{message:'Provider rejected request.'}};};
  const win={location:{search:'',origin:'https://www.cheekycommodoregamer.co.uk',pathname:'/auth/login.html',replace(){}}};
  new Function('byId','setMessage','attachPasswordToggle','initAuthBadge','getCurrentUser','loginUser','sendPasswordReset','updatePassword','window',module)(
    id=>id.endsWith('Form')?form:fields[id]||{},(_target,message,kind)=>states.push({message,kind}),()=>{},()=>{},async()=>({data:{user:null}}),request,request,request,win);
  const event={preventDefault(){}};
  const checks=[];
  const first=handler(event);
  const duplicate=handler(event);
  checks.push([operation+' pending single flight',calls===1&&button.disabled]);
  if(calls!==1){release({error:{message:'Rejected'}});return checks;}
  release({error:{message:'Rejected'}});
  await Promise.all([first,duplicate]);
  checks.push([operation+' unlock after provider rejection',!button.disabled&&states.at(-1)?.kind==='error']);
  mode='throw'; await handler(event);
  checks.push([operation+' unlock after thrown failure',calls===2&&!button.disabled&&states.at(-1)?.kind==='error']);
  mode='reject';await handler(event);
  checks.push([operation+' retry after failure',calls===3&&!button.disabled&&states.at(-1)?.kind==='error']);
  return checks;
}

test('standalone login, forgot and reset prevent duplicate in-flight auth requests and recover after failures', async () => {
  for (const operation of ['login','forgot','reset']) {
    const page=fs.readFileSync('auth/'+operation+'.html','utf8');
    for (const [label,passed] of await exerciseStandaloneAuthPage(page,operation)) assert.ok(passed,label);
  }
});

test('structured provider security and recovery errors remain actionable without exposing provider details', async () => {
  let error;
  const cases = [
  [
    "captcha_failed",
    "login",
    "captcha",
    "Security verification"
  ],
  [
    "email_address_invalid",
    "register",
    "invalid_email",
    "permanent email"
  ],
  [
    "signup_disabled",
    "register",
    "registration_disabled",
    "currently unavailable"
  ],
  [
    "email_provider_disabled",
    "register",
    "registration_disabled",
    "currently unavailable"
  ],
  [
    "same_password",
    "update-password",
    "weak_password",
    "different from"
  ],
  [
    "reauthentication_needed",
    "update-password",
    "session",
    "fresh password reset"
  ],
  [
    "session_not_found",
    "update-password",
    "session",
    "recovery session has expired"
  ],
  [
    "flow_state_expired",
    "update-password",
    "session",
    "recovery session has expired"
  ],
  [
    "flow_state_not_found",
    "update-password",
    "session",
    "recovery session has expired"
  ],
  [
    "over_request_rate_limit",
    "login",
    "rate_limit",
    "Too many attempts"
  ],
  [
    "email_not_confirmed",
    "login",
    "credentials",
    "confirm your email"
  ]
];
  globalThis.window = { ccgSupabase: { getClient: () => ({ auth: {
    signUp: async () => ({error}),
    signInWithPassword: async () => ({error}),
    updateUser: async () => ({error})
  } }) } };
  try {
    for (const [code, context, category, fragment] of cases) {
      error = {code};
      const result = context === 'register'
        ? await auth.registerUser('person@gmail.com','good-password',{},'RetroFan64')
        : context === 'update-password'
          ? await auth.updatePassword('new-good-password')
          : await auth.loginUser('person@gmail.com','old');
      assert.equal(result.error.category,category,code);
      assert.ok(result.error.message.includes(fragment),code);
    }
  } finally { delete globalThis.window; }
});

test('unexpected authenticated signup fails closed before profile bootstrap, without signing out other devices', async () => {
  for (const mode of ['success','error','throw']) {
    const logoutCalls = [];
    let profileCalls = 0;
    globalThis.window = { ccgSupabase: { getClient: () => ({
      auth: {
        signUp: async () => ({data:{user:{id:'fixture'},session:{user:{id:'fixture'}}},error:null}),
        signOut: async options => {
          logoutCalls.push(options);
          if (mode === 'throw') throw Error('synthetic transport failure');
          return {error:mode === 'error' ? {message:'synthetic transport failure'} : null};
        }
      },
      from() { profileCalls++; throw Error('unexpected profile access'); }
    }) } };
    try {
      const result = await auth.registerUser('person@gmail.com','good-password',{},'RetroFan64');
      assert.equal(result.data,null);
      assert.equal(result.error.category,'registration_confirmation_required');
      assert.deepEqual(logoutCalls,[{scope:'local'}]);
      assert.equal(profileCalls,0);
      assert.match(result.error.message,/email verification/);
      assert.doesNotMatch(result.error.message,/synthetic transport/);
      if (mode !== 'success') assert.match(result.error.message,/Sign out before continuing/);
    } finally { delete globalThis.window; }
  }
});


test('registration readiness checks explicit client session result rather than fail-open cached hydration', async () => {
  const cases = [
    ['signed out', () => ({data:{session:null},error:null}), null, false],
    ['signed in', () => ({data:{session:{user:{id:'fixture'}}},error:null}), 'fixture', false],
    ['returned provider error', () => ({data:{session:null},error:{message:'private fixture error'}}), null, true],
    ['error plus session', () => ({data:{session:{user:{id:'fixture'}}},error:{message:'private fixture error'}}), null, true],
    ['throw', () => {throw Error('private fixture error');}, null, true],
    ['missing result', () => null, null, true],
    ['missing session', () => ({data:{},error:null}), null, true],
    ['undefined session', () => ({data:{session:undefined},error:null}), null, true],
    ['false session', () => ({data:{session:false},error:null}), null, true],
    ['no session user', () => ({data:{session:{}},error:null}), null, true],
    ['empty user id', () => ({data:{session:{user:{id:''}}},error:null}), null, true],
    ['blank user id', () => ({data:{session:{user:{id:' '}}},error:null}), null, true],
    ['client unavailable', null, null, true]
  ];
  for (const [label, response, id, fails] of cases) {
    let sessionCalls=0, cachedContextCalls=0, writes=0;
    globalThis.window={ccgSupabase:{
      getCurrentUserContext:async()=>{cachedContextCalls++;return {user:null};},
      getClient:async()=>{if(!response) throw Error('private fixture error');return {
        auth:{getSession:async()=>{sessionCalls++;return response();},signUp:async()=>{writes++;throw Error('unexpected signup');}},
        from(){writes++;throw Error('unexpected profile access');}
      };}
    }};
    try {
      const result=await auth.getRegistrationReadiness();
      assert.equal(Boolean(result.error),fails,label);
      assert.equal(result.data?.user?.id||null,id,label);
      assert.equal(result.data?.user===null,!fails&&id===null,label);
      assert.equal(sessionCalls,response?1:0,label);
      assert.equal(cachedContextCalls,0,label);
      assert.equal(writes,0,label);
      if(fails){assert.equal(result.data,null,label);assert.match(result.error.message,/currently unavailable/,label);assert.doesNotMatch(JSON.stringify(result.error),/private fixture error/,label);}
    } finally {delete globalThis.window;}
  }
});


test('chosen public identities reject default-ignorable code points before normalization or trimming', () => {
  const ranges = [[0xad,0xad],[0x34f,0x34f],[0x61c,0x61c],[0x115f,0x1160],[0x17b4,0x17b5],[0x180b,0x180f],[0x200b,0x200f],[0x202a,0x202e],[0x2060,0x206f],[0x3164,0x3164],[0xfe00,0xfe0f],[0xfeff,0xfeff],[0xffa0,0xffa0],[0xfff0,0xfff8],[0x1bca0,0x1bca3],[0x1d173,0x1d17a],[0xe0000,0xe0fff]];
  for (const [lo,hi] of ranges) for(let cp=lo;cp<=hi;cp++) {
    const mark=String.fromCodePoint(cp);
    for(const name of [mark+'RetroFan','Retro'+mark+'Fan','RetroFan'+mark]) {
      assert.equal(auth.validatePublicName(name),null,'U+'+cp.toString(16));
      assert.equal(auth.validatePublicName(name,64),null);
      assert.equal(auth.validateProfileUsername(name,'RetroFan'),null);
    }
  }
  for(const name of ['Séamus64','玩家','Retro Fan','कुमार','C64_Fan']) assert.equal(auth.validatePublicName(name),name);
  assert.equal(auth.validatePublicName('Se\u0301amus64'),'Séamus64');
});

test('compatibility spellings share a handle before validation and signup', async () => {
  for (const alias of ['𝖲yregar', 'Ｓｙｒｅｇａｒ', 'Ⓢyregar', 'Syregar']) {
    assert.equal(auth.validatePublicName(alias), 'Syregar');
    assert.equal(auth.validateProfileUsername(alias, 'OtherRetro'), 'Syregar');
  }
  for (const blocked of ['Ｇｕｅｓｔ', 'ＡＢ＠Ｃ', 'ﬃ'.repeat(9), '＜Joe＞']) {
    assert.equal(auth.validatePublicName(blocked), null);
  }
  let sent;
  globalThis.window = { ccgSupabase: { getClient: () => ({
    auth: { signUp: async payload => {
      sent = payload.options.data;
      return { data: null, error: { code: '23505', constraint: 'ccg_profiles_username_nfkc_key' } };
    } }
  }) } };
  try {
    const result = await auth.registerUser('person@gmail.com', 'good-password', {}, '𝖲yregar', 'Ｓｙｒｅｇａｒ');
    assert.equal(sent.username, 'Syregar');
    assert.equal(sent.display_name, 'Syregar');
    assert.equal(result.error.category, 'public_name');
  } finally { delete globalThis.window; }
});
