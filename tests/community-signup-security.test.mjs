import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';

const coreSource = fs.readFileSync(new URL('../js/ccg-auth-core.js', import.meta.url), 'utf8');
const core = await import('data:text/javascript;base64,' + Buffer.from(coreSource).toString('base64'));
const source = fs.readFileSync(new URL('../js/ccg-community-auth.js', import.meta.url), 'utf8');
// Substitute only the browser's module-loading boundary; execute the real shared core.
const moduleLoad = "import('/js/ccg-auth-core.js')";
assert.equal(source.split(moduleLoad).length, 2);
const modalSource = source.replace(moduleLoad, 'Promise.resolve(testAuthCore)');

function setup(initialProfile) {
  const handlers = {}, message = { dataset: {} }, button = { disabled: false };
  const forms = {};
  const writes = [], recoveryInput = {value:''};
  const user = {id:'fc18fb47-0000-4000-8000-000000000001'};
  let profile = initialProfile === undefined ? undefined : { id: user.id, ...initialProfile };
  let recoveryUpdateMatched = true;
  const updates = [];
  const calls = [], fields = {username:'RetroFan64',display_name:"Seán O'Brien",email:'retro@gmail.com',password:'long-password'};
  let resets = 0, response = async () => ({data:{user:{id:'fixture-signup'},session:null},error:null});
  const signinCalls = [];
  let signinResponse = async () => ({data:null,error:{message:'Invalid login credentials'}});
  for (const id of ['ccg-signin-form','ccg-signup-form','ccg-username-form']) {
    forms[id] = { addEventListener:(e,fn)=>{handlers[id]=fn},querySelector:()=>button,reset(){resets++} };
  }
  const modal = {setAttribute(){},addEventListener(){},querySelector:id=>id === '#ccg-username-form input[name="username"]' ? recoveryInput : forms[id.slice(1)]};
  const document = {createElement:()=>modal,body:{appendChild(){}},getElementById:()=>message,querySelectorAll:()=>[],addEventListener(){}};
  const window = {location:{pathname:'/'},addEventListener(){},ccgSupabase:{
    waitForAuth:async()=>initialProfile === undefined ? null : {user},
    resolveAuthReadyContext(){},
    getClient:async()=>({
      auth:{signUp:async payload=>{calls.push(payload);return response()},signInWithPassword:async payload=>{signinCalls.push(payload);return signinResponse()}},
      from(table){
        assert.equal(table,'profiles');
        assert.notEqual(initialProfile,undefined,'confirmation pending must not access profiles');
        return {
          select:()=>({eq:()=>({maybeSingle:async()=>({data:profile,error:null})})}),
          upsert:async payload=>{
            // Match the live BEFORE INSERT check: a long existing name cannot use upsert.
            if (Array.from(payload.username).length > 24) return {error:{message:'Please choose a meaningful username.'}};
            writes.push(payload);profile={...profile,...payload};return {error:null};
          },
          update:payload=>({eq:(key,id)=>{
            assert.equal(key,'id'); assert.equal(id,user.id);
            return {eq:(nameKey,username)=>{
              assert.equal(nameKey,'username');
              return {select:()=>({maybeSingle:async()=>{
                updates.push({payload,id,username});
                if(!recoveryUpdateMatched || username!==profile.username) return {data:null,error:null};
                profile={...profile,...payload};return {data:{id},error:null};
              }})};
            }};
          }})
        };
      }
    })
  }};
  globalThis.window = window;
  vm.runInNewContext(modalSource,{window,document,testAuthCore:core,console:{error(){}},FormData:class{get(key){return fields[key]}}});
  window.ccgCommunityAuth.openAuthModal('signup');
  return {submit:()=>handlers['ccg-signup-form']({preventDefault(){}}),fields,calls,message,button,setResponse:fn=>{response=fn},resets:()=>resets,
    signin:()=>handlers['ccg-signin-form']({preventDefault(){}}), signinCalls, setSigninResponse:fn=>{signinResponse=fn},
    refresh:()=>window.ccgCommunityAuth.getProfileReady(),
    save:()=>handlers['ccg-username-form']({preventDefault(){}}), writes,updates,recoveryInput,user,setUpdateMatched:value=>{recoveryUpdateMatched=value}};
}
test.afterEach(()=>{delete globalThis.window});

test('deliberate distinct public username and display name reach actual shared signup API', async()=>{
  const x=setup(); await x.submit();
  assert.equal(x.calls.length,1);
  assert.equal(x.calls[0].options.data.username,'RetroFan64');
  assert.equal(x.calls[0].options.data.display_name,"Seán O'Brien");
  assert.match(x.message.textContent,/confirmation link/);
  assert.equal(x.resets(),1);
});

test('signup sends canonical usernames and display names and handles username conflict safely', async()=> {
  const x=setup();
  x.fields.username='Se\u0301amus64';
  x.fields.display_name='Se\u0301amus 64';
  x.setResponse(async()=>({error:{code:'23505',message:'duplicate key value violates unique constraint "ccg_profiles_username_canonical_key"'}}));
  await x.submit();
  assert.equal(x.calls[0].options.data.username,'Séamus64');
  assert.equal(x.calls[0].options.data.display_name,'Séamus 64');
  assert.match(x.message.textContent,/public username is already in use/);
  assert.doesNotMatch(x.message.textContent,/ccg_profiles_username_canonical_key/);
  assert.equal(x.resets(),0);
  assert.equal(x.button.disabled,false);
});

test('optional display name uses the deliberately selected username, never the private email',async()=>{
  const x=setup(); x.fields.display_name=''; await x.submit();
  assert.equal(x.calls[0].options.data.display_name,'RetroFan64');
});

test('reject placeholder, ID, email-derived display name and weak password before request',async()=>{
  for(const [key,bad] of [['username','fc18fb47'],['username','player-cfg123'],['display_name','Member'],['display_name','name@example.com'],['display_name','12345678'],['password','short']]){
    const x=setup();x.fields[key]=bad;await x.submit();
    assert.equal(x.calls.length,0,key+': '+bad);
    assert.equal(x.message.dataset.type,'error');
    assert.equal(x.button.disabled,false);
  }
});

test('double submit before module load and during request is bounded, rejected request restores controls',async()=>{
  const x=setup();let finish;
  x.setResponse(()=>new Promise(r=>{finish=r}));
  const work=x.submit();
  assert.equal(x.button.disabled,true);
  await x.submit();
  for(let i=0;i<20&&!finish;i++) await new Promise(r=>setImmediate(r));
  assert.equal(typeof finish,'function');
  await x.submit();
  assert.equal(x.calls.length,1);
  assert.equal(x.button.disabled,true);
  finish({error:{message:'Please register with a valid, permanent email address.'}});
  await work;
  assert.equal(x.button.disabled,false);
  assert.equal(x.resets(),0);
  assert.match(x.message.textContent,/permanent email/);
  x.setResponse(async()=>({data:{user:{id:'fixture-retry'},session:null},error:null}));
  await x.submit();
  assert.equal(x.calls.length,2);
});

test('network rejection restores controls',async()=>{
  const x=setup();x.setResponse(async()=>{throw Error('Failed to fetch')});
  await x.submit();assert.equal(x.button.disabled,false);assert.equal(x.message.dataset.type,'error');
});

test('malformed, reserved and known disposable addresses fail before request in both modal and shared core',async()=>{
  for(const email of ['bad-address','x@localhost','x@some.invalid','x@example.com','x@sub.YOPMAIL.COM','x@MAILINATOR.COM','x@-bad.co.uk','x@bad-.co.uk','x@@gmail.com','x y@gmail.com','a'.repeat(65)+'@gmail.com','x@'+'a'.repeat(64)+'.com']){
    const x=setup();x.fields.email=email;await x.submit();
    assert.equal(x.calls.length,0,email);assert.equal(x.message.dataset.type,'error');assert.match(x.message.textContent,/permanent email/);
    const direct=await core.registerUser(email,'long-password',{},'RetroFan64');
    assert.equal(direct.error.category,'invalid_email');assert.equal(x.calls.length,0,email);
  }
});

test('valid plus-addressing, custom domains and case variants remain usable',async()=>{
  for(const email of ['test.member+ccg@gmail.com','first.last@my-custom-domain.co.uk','IrishName@OUTLOOK.COM']){
    const x=setup();x.fields.email=email;await x.submit();assert.equal(x.calls.length,1,email);assert.equal(x.calls[0].email,email);
  }
});

test('legacy display-name recovery suggests existing valid handle, requires explicit save and preserves other profile data', async()=>{
  const x=setup({username:'Séamus64',display_name:'Member',avatar_url:'fixture-avatar',role:'user'});
  await x.refresh();
  assert.equal(x.recoveryInput.value,'Séamus64');
  assert.match(x.message.textContent,/Confirm your existing public username/);
  assert.equal(x.writes.length,0);
  x.fields.username=x.recoveryInput.value;
  await x.save();
  assert.equal(x.writes.length,1);
  assert.equal(x.writes[0].id,x.user.id);
  assert.equal(x.writes[0].username,'Séamus64');
  assert.equal(x.writes[0].display_name,'Séamus64');
  assert.deepEqual(Object.keys(x.writes[0]).sort(),['display_name','id','username']);
  const recovered=await x.refresh();
  assert.equal(recovered.avatar_url,'fixture-avatar');
});

test('legacy non-ID placeholder username recovery does not invent a name or replace a valid display alias',async()=>{
  const x=setup({username:'guest',display_name:'Retro Ace',avatar_url:'fixture-avatar'});
  await x.refresh();
  assert.equal(x.recoveryInput.value,'');
  assert.match(x.message.textContent,/choose your public username/);
  assert.equal(x.writes.length,0);
  x.fields.username='RetroAce64';
  await x.save();
  assert.equal(x.writes[0].username,'RetroAce64');
  assert.equal(x.writes[0].display_name,'Retro Ace');
});

test('valid existing gaming alias is not rewritten or prompted for recovery',async()=>{
  const x=setup({username:'Syregar',display_name:'Syregar'});
  await x.refresh();
  assert.equal(x.writes.length,0);
  assert.equal(x.message.textContent,'');
});


test('unchanged long legacy handle with valid display name requires no prompt or write', async()=>{
  const name='legacy-handle-with-longer-name';
  const x=setup({username:name,display_name:'Legacy Alias'});
  const profile=await x.refresh();
  assert.equal(profile.username,name);
  assert.equal(x.message.textContent,'');
  assert.equal(x.writes.length,0);
  assert.equal(x.updates.length,0);
});

test('name recovery preserves an unchanged long handle with owner-matched display-only update', async()=>{
  const name='legacy-handle-with-longer-name';
  const x=setup({username:name,display_name:'Member',avatar_url:'fixture-avatar'});
  await x.refresh();
  assert.equal(x.recoveryInput.value,name);
  assert.match(x.message.textContent,/Confirm your existing public username/);
  assert.equal(x.writes.length+x.updates.length,0);
  x.fields.username=name;
  await x.save();
  assert.equal(x.writes.length,0,'must not invoke BEFORE INSERT through upsert');
  assert.deepEqual(JSON.parse(JSON.stringify(x.updates)),[{payload:{display_name:name},id:x.user.id,username:name}]);
  const recovered=await x.refresh();
  assert.equal(recovered.username,name);
  assert.equal(recovered.display_name,name);
  assert.equal(recovered.avatar_url,'fixture-avatar');
});

test('new, modified and raced long handles never get legacy write permission',async()=>{
  const name='legacy-handle-with-longer-name';
  for(const invalid of [name.toUpperCase(), name+'x', 'A'.repeat(25)]) {
    const x=setup({username:name,display_name:'Member'});
    await x.refresh(); x.fields.username=invalid; await x.save();
    assert.equal(x.writes.length+x.updates.length,0);
    assert.match(x.message.textContent,/meaningful public username/);
  }
  const x=setup({username:name,display_name:'Member'});
  await x.refresh(); x.fields.username=name; x.setUpdateMatched(false); await x.save();
  assert.equal(x.writes.length,0);
  assert.equal(x.updates.length,1);
  assert.match(x.message.textContent,/profile changed/i);
  x.setUpdateMatched(true); await x.save(); assert.equal(x.updates.length,2);
  const signup=setup(); signup.fields.username=name; await signup.submit();
  assert.equal(signup.calls.length,0);
  const direct=await core.registerUser('retro@gmail.com','long-password',{},name);
  assert.equal(direct.error.category,'public_name');
  const newUser=setup({username:'guest',display_name:'Member'});
  await newUser.refresh();newUser.fields.username=name;await newUser.save();
  assert.equal(newUser.writes.length+newUser.updates.length,0);
  assert.match(newUser.message.textContent,/meaningful public username/);
});

test('sign-in locks before client initialization and during request; legacy short passwords are still accepted for login', async()=>{
  const x=setup(); x.fields.password='old';
  let finish; x.setSigninResponse(()=>new Promise(resolve=>{finish=resolve}));
  const pending=x.signin();
  assert.equal(x.button.disabled,true);
  await x.signin();
  for(let i=0;i<20&&!finish;i++) await new Promise(r=>setImmediate(r));
  assert.equal(typeof finish,'function');
  await x.signin(); assert.equal(x.signinCalls.length,1);
  assert.equal(x.signinCalls[0].password,'old');
  finish({error:{code:'email_not_confirmed'}});
  await pending; assert.equal(x.button.disabled,false);
  assert.match(x.message.textContent,/confirm your email/i);
  x.setSigninResponse(async()=>({error:{message:'Invalid login credentials'}}));
  await x.signin(); assert.equal(x.signinCalls.length,2);
  assert.match(x.message.textContent,/Invalid email or password/);
});

test('provider rate-limit errors with missing message or structured code have actionable guidance on both forms', async()=>{
  for(const error of [{status:429},{code:'over_email_send_rate_limit',message:'Please retry later'}]){
    const x=setup();
    x.setResponse(async()=>({error}));
    await x.submit(); assert.match(x.message.textContent,/Too many attempts/);
    assert.equal(x.button.disabled,false);
    x.setSigninResponse(async()=>({error}));
    await x.signin(); assert.match(x.message.textContent,/Too many attempts/);
    assert.equal(x.button.disabled,false);
  }
});

test('thrown sign-in network error restores controls for a legitimate retry', async()=>{
  const x=setup(); x.setSigninResponse(async()=>{throw Error('Failed to fetch')});
  await x.signin(); assert.equal(x.button.disabled,false);
  assert.match(x.message.textContent,/try again/i);
  x.setSigninResponse(async()=>({error:{message:'Invalid login credentials'}}));
  await x.signin(); assert.equal(x.signinCalls.length,2);
});


test('incomplete provider signup results cannot claim email confirmation or reset the modal', async()=>{
  for(const data of [null, {}, {session:null}, {session:null,user:{}},
    {session:null,user:{id:''}}, {session:null,user:{id:' '}},
    {session:null,user:{id:42}}, {user:{id:'fixture'}},
    {session:false,user:{id:'fixture'}}]) {
    const x=setup();
    x.setResponse(async()=>({data,error:null}));
    await x.submit();
    assert.equal(x.calls.length,1);
    assert.equal(x.resets(),0);
    assert.equal(x.message.dataset.type,'error');
    assert.match(x.message.textContent,/could not be confirmed/);
    assert.equal(x.button.disabled,false);
  }
});

test('modal preserves all four explicit notification choices; unchecked preferences never opt in', async()=>{
  for(const newGames of [false,true]) for(const newsletter of [false,true]) {
    const x=setup();
    if(newGames) x.fields.notify_new_games='yes';
    if(newsletter) x.fields.notify_newsletter='yes';
    await x.submit();
    assert.equal(x.calls.length,1);
    const data=x.calls[0].options.data;
    assert.equal(data.notify_new_games,newGames);
    assert.equal(data.notify_newsletter,newsletter);
    assert.equal(data.notification_preferences_presented,true);
  }
  assert.match(source, /type="checkbox" name="notify_new_games" value="yes">/);
  assert.match(source, /type="checkbox" name="notify_newsletter" value="yes">/);
});
