import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

const registerPage = fs.readFileSync('auth/register.html', 'utf8');
const authCore = fs.readFileSync('js/ccg-auth-core.js', 'utf8');
const migration = fs.readFileSync(
  'supabase/migrations/20261006104000_fix_signup_profile_trigger_schema_drift.sql',
  'utf8'
);
const pgcryptoFix = fs.readFileSync(
  'supabase/migrations/20261006105000_fix_signup_pgcrypto_schema.sql',
  'utf8'
);

test('standalone registration uses shared identity validation, requires a public username and protects native submission', () => {
  assert.match(registerPage, /<form id="registerForm" method="post" hidden>/);
  assert.match(registerPage, /id="username" type="text" minlength="2" maxlength="96" autocomplete="username" required/);
  assert.equal((registerPage.match(/minlength="10" autocomplete="new-password" required/g)||[]).length, 2);
  assert.doesNotMatch(registerPage, /<input[^>]+\bname=|auth\.signUp|innerHTML/);
  assert.match(registerPage, /registerUser\(email, password, preferences, username, displayName\)/);
  assert.match(registerPage, /validatePublicName\(username\)/);
  assert.match(registerPage, /signupEmailIsAdmissible\(email\)/);
  assert.match(registerPage, /password !== byId\('confirmPassword'\)\.value/);
  assert.match(registerPage, /Check your email for the confirmation link before signing in/);
  const community = fs.readFileSync('js/ccg-community-auth.js', 'utf8');
  assert.match(community, /minlength="10" autocomplete="new-password"/);
  assert.doesNotMatch(community, /minlength="6" autocomplete="new-password"/);
});

test('auth core surfaces weak-password errors instead of generic authentication failure', () => {
  assert.match(authCore, /category = 'weak_password'/);
  assert.match(authCore, /Password must be at least/);
  assert.match(authCore, /password should be at least/);
});

test('browser profile bootstrap only writes columns present in the current profiles schema', () => {
  for (const retiredColumn of [
    'points',
    'newsletter_monthly',
    'notify_c64',
    'notify_amiga',
    'newsletter_opt_in',
    'notify_new_games_opt_in',
    'notify_platform_c64',
    'notify_platform_amiga',
    'email_confirmed'
  ]) {
    assert.ok(
      !authCore.includes(retiredColumn),
      `auth bootstrap still references retired profile column: ${retiredColumn}`
    );
  }

  for (const currentColumn of [
    'notify_new_games',
    'notify_newsletter',
    'notify_new_games_choice_recorded',
    'notify_newsletter_choice_recorded',
    'notification_preferences_updated_at',
    'unsub_token'
  ]) {
    assert.ok(authCore.includes(currentColumn), `auth bootstrap missing current profile column: ${currentColumn}`);
  }
});

test('signup trigger migration targets the current profile contract', () => {
  assert.match(migration, /create or replace function public\.handle_new_user_profile\(\)/);
  assert.match(migration, /after insert on auth\.users/);
  assert.match(migration, /notify_new_games,/);
  assert.match(migration, /notify_newsletter,/);
  assert.match(migration, /notification_preferences_updated_at,/);
});


test('signup trigger qualifies pgcrypto in Supabase extensions schema', () => {
  assert.match(pgcryptoFix, /extensions\.gen_random_bytes\(24\)/);
  assert.match(pgcryptoFix, /set search_path = public/);
  assert.match(pgcryptoFix, /revoke execute on function public\.handle_new_user_profile\(\) from public, anon, authenticated/);
});


test('shared auth core rejects short registration passwords with an explicit message', () => {
  assert.match(authCore, /safePassword\.length < 10/);
  assert.match(authCore, /Password must be at least 10 characters\./);
  assert.match(authCore, /category: 'weak_password'/);
});


async function checkRegistrationReadiness(page, getRegistrationReadiness, newGames=false, newsletter=false) {
  let submitHandler;
  let requests = 0;
  let submittedPreferences;
  const button = {disabled:true};
  const form = {hidden:true, querySelector:()=>button, addEventListener:(_name,handler)=>{submitHandler=handler;}};
  const message = {text:'',kind:''};
  const module = page.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^\s*import .*;\s*$/gm,'');
  const run = new Function('byId','setMessage','getRegistrationReadiness','registerUser','validatePublicName','signupEmailIsAdmissible','logoutUser','return (async()=>{'+module+'})()');
  const fields={email:{value:'member@fixture.invalid'},username:{value:'RetroFan64'},displayName:{value:''},password:{value:'fixture-password'},confirmPassword:{value:'fixture-password'},notifyNewGames:{checked:newGames},notifyNewsletter:{checked:newsletter}};
  await run(id=>id==='registerForm'?form:id==='formMessage'?message:fields[id], (target,text,kind)=>{target.text=text;target.kind=kind;},getRegistrationReadiness,async(_email,_password,preferences)=>{requests++;submittedPreferences=preferences;return {error:{message:'Fixture rejection'}};},()=>true,()=>true,async()=>{throw Error('unexpected logout');});
  const state={hidden:form.hidden,disabled:button.disabled,text:message.text,kind:message.kind};
  await submitHandler({preventDefault(){}});
  return {...state,requests,submittedPreferences};
}

test('standalone registration stays locked unless auth preflight positively establishes a signed-out state', async () => {
  const cases = [
    ['anonymous',async()=>({data:{user:null},error:null}),false,1],
    ['signed in',async()=>({data:{user:{id:'fixture'}},error:null}),true,0],
    ['provider error',async()=>({data:{user:null},error:{message:'private fixture error'}}),true,0],
    ['provider error with user',async()=>({data:{user:{id:'fixture'}},error:{message:'private fixture error'}}),true,0],
    ['thrown failure',async()=>{throw Error('private fixture error');},true,0],
    ['missing response',async()=>null,true,0],
    ['missing user field',async()=>({data:{},error:null}),true,0],
    ['undefined user',async()=>({data:{user:undefined},error:null}),true,0],
    ['false user',async()=>({data:{user:false},error:null}),true,0],
    ['empty user string',async()=>({data:{user:''},error:null}),true,0],
    ['invalid user object',async()=>({data:{user:{}},error:null}),true,0]
  ];
  for (const [label,probe,locked,requests] of cases) {
    const result = await checkRegistrationReadiness(registerPage,probe);
    assert.equal(result.hidden,locked,label);
    assert.equal(result.disabled,locked,label);
    assert.equal(result.requests,requests,label);
    assert.doesNotMatch(result.text,/private fixture error/,label);
    if(locked && label!=='signed in') assert.match(result.text,/currently unavailable/,label);
  }
});

test('standalone registration preserves all four explicit notification choices without preselection', async () => {
  for(const id of ['notifyNewGames','notifyNewsletter']) {
    assert.match(registerPage, new RegExp('<input id="'+id+'" type="checkbox"\\s*/>'));
  }
  for (const newGames of [false,true]) for (const newsletter of [false,true]) {
    const result=await checkRegistrationReadiness(registerPage,async()=>({data:{user:null},error:null}),newGames,newsletter);
    assert.deepEqual(result.submittedPreferences,{notifyNewGames:newGames,notifyNewsletter:newsletter,choiceRecorded:true});
  }
});

const recoveryForms = [
  { path:'auth/login.html', id:'loginForm', fields:['email','password'], action:'loginUser' },
  { path:'auth/forgot.html', id:'forgotForm', fields:['email'], action:'sendPasswordReset' },
  { path:'auth/reset.html', id:'resetForm', fields:['password','confirmPassword'], action:'updatePassword' }
];

test('login and recovery forms cannot serialize credentials into a native request before their JS handler loads', () => {
  for (const {path,id,fields} of recoveryForms) {
    const html = fs.readFileSync(path,'utf8');
    const form = html.match(new RegExp('<form id="'+id+'"[^>]*>[\\s\\S]*?<\\/form>'))?.[0];
    assert.ok(form,path);
    assert.match(form, /<form\b[^>]*\bmethod="post"/,path);
    assert.match(form, /<button\b[^>]*\btype="submit"[^>]*\bdisabled(?:\s|>)/,path);
    assert.doesNotMatch(form,/<input\b[^>]*\bname=/,path);
    for (const field of fields) assert.match(form,new RegExp('<input[^>]*\\bid="'+field+'"'),path);
  }
});

test('login and recovery unlock only after the submit handler is bound, retain credential semantics and release the submission lock on rejection', async () => {
  for (const {path,id,action} of recoveryForms) {
    const html=fs.readFileSync(path,'utf8');
    let handler, prevented=0, calls=[], registered=false, unlockedBeforeHandler=false;
    const button={
      value:true,
      get disabled(){return this.value;},
      set disabled(value){if(!value&&!registered) unlockedBeforeHandler=true;this.value=value;}
    };
    const form={querySelector:()=>button,addEventListener:(event,fn)=>{assert.equal(event,'submit');handler=fn;registered=true;}};
    const message={text:'loading'};
    const fields={email:{value:'test@fixture.invalid'},password:{value:path.includes('login')?'old':'fixture-password'},confirmPassword:{value:'fixture-password'}};
    const byId=(field)=>field===id?form:field==='formMessage'?message:(fields[field]??{});
    const reject=(...args)=>{calls.push(args);return Promise.resolve({error:{message:'fixture provider error'}});};
    const script=html.match(/<script type="module">([\s\S]*?)<\/script>/)[1].replace(/^\s*import .*;\s*$/gm,'');
    const execute=new Function('byId','setMessage','attachPasswordToggle','initAuthBadge','getCurrentUser','loginUser','sendPasswordReset','updatePassword','window',script);
    execute(byId,(target,text)=>{target.text=text;},()=>{},()=>{},async()=>({data:{user:null}}),reject,reject,reject,{location:{replace:()=>{throw Error('unexpected redirect');}}});
    assert.equal(typeof handler,'function',path);
    assert.equal(unlockedBeforeHandler,false,path);
    assert.equal(button.disabled,false,path);
    await handler({preventDefault(){prevented++;}});
    assert.equal(prevented,1,path);
    assert.equal(calls.length,1,path);
    const expected=action==='loginUser'?['test@fixture.invalid','old']:action==='sendPasswordReset'?['test@fixture.invalid','https://www.cheekycommodoregamer.co.uk/auth/reset.html']:['fixture-password'];
    assert.deepEqual(calls[0],expected,path);
    assert.equal(button.disabled,false,path);
    assert.match(message.text,/fixture provider error/,path);
  }
});
