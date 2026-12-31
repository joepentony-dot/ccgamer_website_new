// Standalone qualification. Never connects to an existing or remote database.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';

if (process.argv.length !== 3 || process.argv[2] !== '--run-isolated') {
  throw new Error('Explicit --run-isolated required; creates a disposable local Docker PostgreSQL 17 container.');
}
const name = 'ccg-announcement-test-' + randomUUID();
const actor = '00000000-0000-4000-8000-000000000001';
const member = '00000000-0000-4000-8000-000000000002';
const migration = readFileSync(new URL('../supabase/migrations/20260806150000_reliable_content_announcements.sql', import.meta.url), 'utf8');
const proposal = readFileSync(new URL('../docs/ai-work/announcement-atomic-reservation-proposal.sql', import.meta.url), 'utf8');
const preflightSource = readFileSync(new URL('../docs/ai-work/announcement-release-preflight-20261227.sql', import.meta.url), 'utf8');
const docker = (args, input) => execFileSync('docker', args, {
  input, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024,
  stdio: ['pipe', 'pipe', 'pipe']
}).trim();
const psqlArgs = app => ['exec','-i','-e','PGAPPNAME='+app,name,'psql','-X','-qAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-U','postgres','-d','postgres'];
const sql = (s, app='ccg_inspector') => docker(psqlArgs(app), s);
// Run the actual read-only release verifier, never an imitation of its predicates.
function expectPreflight(state, guard, rows) {
  const values = sql(preflightSource).split('|');
  assert.equal(values.length, 8, 'unexpected preflight output shape: '+values.join('|'));
  assert.equal(values[0], state);
  assert.equal(values[3], guard ? 't' : 'f');
  if (state === 'BEFORE') assert.deepEqual(values.slice(1,3), ['t','f']);
  if (state === 'AFTER') assert.deepEqual(values.slice(1,3), ['f','t']);
  assert.equal(Number(values[6]), Number(rows));
}
const role = s => 'set role service_role;\n'+s;
const literal = s => "'" + s.replaceAll("'", "''") + "'";
const claim = (slug, id=actor) => 'select public.ccg_reserve_member_announcement('+literal(JSON.stringify({
  actor_user_id:id,content_type:'game',content_category:'c64',content_slug:slug,
  content_title:'Synthetic fixture',content_url:'https://example.invalid/fixture',
  mode:'new_content',recipient_scope:'members',preference_column:'notify_new_games',
  status:'processing',subject:'Synthetic fixture'
}))+'::jsonb);';
const legacy = (slug, scope='members') => "insert into public.content_announcements(actor_user_id,content_type,content_category,content_slug,content_title,content_url,mode,recipient_scope,preference_column,status,subject) values ("+literal(actor)+",'game','c64',"+literal(slug)+",'Synthetic fixture','https://example.invalid/fixture','new_content',"+literal(scope)+",'notify_new_games','processing','Synthetic fixture') returning id;";
const count = slug => Number(sql("select count(*) from public.content_announcements where recipient_scope='members' and content_slug="+literal(slug)+";"));
function reject(s, code) {
  assert.throws(() => sql(s), e => String(e.stderr).includes(code));
}
function session(app, initial, closeInput) {
  const child=spawn('docker',psqlArgs(app),{stdio:['pipe','pipe','pipe']});
  let out='',err='';
  child.stdout.setEncoding('utf8').on('data', x=>out+=x);
  child.stderr.setEncoding('utf8').on('data', x=>err+=x);
  const result=new Promise((resolve,reject)=> {
    child.once('error',reject);
    child.once('close',code=>resolve({code,out,err}));
  });
  // Avoid uncaught EPIPE if PostgreSQL rejects a session before the next command.
  child.stdin.on('error',()=>{});
  child.stdin.write(initial+'\n');
  if(closeInput) child.stdin.end();
  return {child,result,finish:s=>child.stdin.end(s+'\n')};
}
async function until(predicate, label, timeoutMs=12000) {
  const deadline=Date.now()+timeoutMs;
  while(Date.now()<deadline) {
    if(predicate()) return;
    await delay(100);
  }
  throw new Error('Timed out observing '+label);
}
const lock = (app, granted) => sql("select exists(select 1 from pg_catalog.pg_locks l join pg_catalog.pg_stat_activity a on a.pid=l.pid where a.application_name="+literal(app)+" and l.locktype='advisory' and l.granted="+(granted?'true':'false')+");")==='t';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const processes=[];
let owned=false;
let passed=0;
const pass=label=>{passed++;console.log('PASS '+label);};
async function race(slug, first, second, rollback) {
  const a=session('ccg_first',role('begin;\n'+first),false);processes.push(a.child);
  await until(()=>lock('ccg_first',true),'first transaction holding advisory lock');
  const b=session('ccg_second',role(second),true);processes.push(b.child);
  await until(()=>lock('ccg_second',false),'second transaction blocked on advisory lock');
  // Different key must complete while the first lock remains held.
  assert.match(sql(role(claim(slug+'-other'))),uuid);
  assert.equal(count(slug+'-other'),1);
  a.finish(rollback?'rollback;':'commit;');
  const bounded = async promise => {
    let timer;
    try { return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error('Session completion timeout')),12000);})]); }
    finally { clearTimeout(timer); }
  };
  const [ar,br]=await bounded(Promise.all([a.result,b.result]));
  assert.equal(ar.code,0,ar.err);
  if(rollback){assert.equal(br.code,0,br.err);assert.match(br.out.trim(),uuid);}
  else{assert.notEqual(br.code,0);assert.match(br.err,/PCC01/);}
  assert.equal(count(slug),1);
  pass(slug+' (observed contention, distinct key, '+(rollback?'rollback':'commit')+')');
}
try {
  // Random container identity, no published ports, no host mounts, no external network,
  // no host credentials or connection strings. Trust auth exists solely inside the disposable container.
  docker(['run','-d','--rm','--network','none','--name',name,
    '--label','ccg.test=announcement-reservation','-e','POSTGRES_HOST_AUTH_METHOD=trust','postgres:17']);
  owned=true;
  await until(()=>{try{
    // TCP readiness excludes the entrypoint's temporary socket-only bootstrap server.
    docker(['exec',name,'pg_isready','-h','127.0.0.1','-U','postgres','-d','postgres']);
    return sql('select 1;')==='1';
  }catch{return false;}},'PostgreSQL startup',60000);
  const version=Number(sql('show server_version_num;'));
  assert.ok(version>=170000&&version<180000,'PostgreSQL 17 required');
  console.log('PostgreSQL server_version_num='+version);
  sql("create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select null::uuid$$; create table public.profiles(id uuid primary key references auth.users(id),role text); insert into auth.users values ('"+actor+"'),('"+member+"'); insert into public.profiles values ('"+actor+"','admin'),('"+member+"','member');");
  sql(migration);
  // Synthetic stand-in for the deployed Supabase service grants: actual production parity remains a separate gate.
  sql('grant usage on schema public to service_role; grant select,insert,update on public.content_announcements to service_role;');
  expectPreflight('BEFORE',true,0);
  pass('actual release verifier recognizes intact baseline');
  sql(proposal);
  pass('actual checked-in base migration and exact proposal apply to synthetic PG17 fixture');
  expectPreflight('AFTER',true,0);
  pass('actual release verifier recognizes installed proposal');
  // Deliberate catalog mutations exist only in the random, isolated Docker fixture.
  sql('alter table public.content_announcements disable trigger ccg_member_announcement_claim_guard;');
  expectPreflight('MISMATCH_STOP',true,0);
  sql('alter table public.content_announcements enable trigger ccg_member_announcement_claim_guard;');
  expectPreflight('AFTER',true,0);
  pass('release verifier rejects a disabled claim trigger');
  sql('create policy ccg_test_extra_policy on public.content_announcements for select to authenticated using (true);');
  expectPreflight('MISMATCH_STOP',false,0);
  sql('drop policy ccg_test_extra_policy on public.content_announcements;');
  expectPreflight('AFTER',true,0);
  pass('release verifier rejects an extra permissive audit policy');
  sql('grant select (id) on public.content_announcements to anon;');
  expectPreflight('MISMATCH_STOP',false,0);
  sql('revoke select (id) on public.content_announcements from anon;');
  expectPreflight('AFTER',true,0);
  pass('release verifier rejects an anonymous column-only grant');
  const originalHelper = sql("select pg_get_functiondef('public.ccg_is_admin(uuid)'::regprocedure);");
  sql("create or replace function public.ccg_is_admin(p_user_id uuid) returns boolean language sql stable security definer set search_path=public as $ccg_compromised$select true$ccg_compromised$;");
  expectPreflight('MISMATCH_STOP',false,0);
  sql(originalHelper+';');
  expectPreflight('AFTER',true,0);
  pass('release verifier rejects a compromised admin helper and accepts the restored definition');
  // Isolated schema fixture for the opt-out path. No real identities, addresses or deliveries.
  sql(`alter table auth.users add column email text, add column email_confirmed_at timestamptz, add column deleted_at timestamptz;
    alter table public.profiles add column notify_new_games boolean default true,
      add column notify_new_games_choice_recorded boolean default false,
      add column notify_newsletter_choice_recorded boolean default false,
      add column notification_preferences_updated_at timestamptz,
      add column notify_weekly_challenge boolean default true;
    create table public.email_subscriptions(profile_id uuid, status text);
    update auth.users set email=id::text || '@fixture.invalid',email_confirmed_at=now();
    update public.profiles set notify_newsletter=true;`);
  const optoutCheck=readFileSync(new URL('../docs/ai-work/announcement-optout-preflight.sql',import.meta.url),'utf8');
  const verifyOptout=state=>assert.equal(sql(optoutCheck),state);
  const installOptout=readFileSync(new URL('../docs/ai-work/announcement-optout-proposal.sql', import.meta.url), 'utf8');
  const legacySource=readFileSync(new URL('../supabase/migrations/20260227_omega_admin_members_phase2_safe.sql', import.meta.url),'utf8');
  const guard=legacySource.match(/create or replace function public\.ccg_guard_profile_sensitive_fields\(\)[\s\S]*?execute function public\.ccg_guard_profile_sensitive_fields\(\);/i)?.[0];
  assert.ok(guard,'use the actual repository profile guard');
  const removeFixtureGuard='drop trigger trg_ccg_guard_profile_sensitive_fields on public.profiles; drop function public.ccg_guard_profile_sensitive_fields();';
  // Model the deployed name-only trigger without using any live identities.
  sql(`alter table public.profiles add column username text, add column display_name text;
    create function public.fixture_names() returns trigger language plpgsql as $$
    begin raise exception 'unexpected name change'; end $$;
    create trigger ccg_validate_profile_names before insert or update of username,display_name
      on public.profiles for each row execute function public.fixture_names();`);
  verifyOptout('BEFORE');
  sql(guard);
  verifyOptout('MISMATCH_STOP');
  reject(installOptout,'PCC03');
  assert.equal(sql("select to_regnamespace('ccg_announcement_private') is null;"),'t');
  sql(removeFixtureGuard);
  verifyOptout('BEFORE');
  pass('reject incompatible profile guards before installation without changing their protections');
  sql('create schema ccg_announcement_private;');
  verifyOptout('MISMATCH_STOP');
  sql('drop schema ccg_announcement_private;');
  pass('opt-out preflight distinguishes missing and incomplete installation');
  sql(installOptout);
  verifyOptout('AFTER');
  const issued='public.ccg_issue_announcement_link(uuid,text,text)';
  const stopped='public.ccg_stop_announcements(text)';
  const restoreStop=sql("select pg_get_functiondef('"+stopped+"'::regprocedure);");
  for(const [label,change,repair] of [
    ['issuer grant','grant execute on function '+issued+' to anon','revoke execute on function '+issued+' from anon'],
    ['disabled protection','alter table ccg_announcement_private.links disable row level security','alter table ccg_announcement_private.links enable row level security'],
    ['column access','grant select(email_hash) on ccg_announcement_private.links to authenticated','revoke select(email_hash) on ccg_announcement_private.links from authenticated'],
    ['schema access','grant usage on schema ccg_announcement_private to public','revoke usage on schema ccg_announcement_private from public'],
    ['unsafe search path','alter function '+stopped+' set search_path=public',restoreStop],
    ['changed body','create or replace function public.ccg_stop_announcements(p_token text) returns boolean language plpgsql security definer set search_path=\'\' as $$begin return false; end $$',restoreStop],
    ['unexpected overload','create function public.ccg_stop_announcements(uuid) returns boolean language sql as $$select false$$','drop function public.ccg_stop_announcements(uuid)']
  ]){
    sql(change+';');
    verifyOptout('MISMATCH_STOP');
    sql(repair+';');
    verifyOptout('AFTER');
    pass('opt-out preflight rejects '+label+' and accepts the restored state');
  }
  const issue = (address=member+'@fixture.invalid',channel='notify_new_games') =>
    "select public.ccg_issue_announcement_link("+literal(member)+","+literal(address)+","+literal(channel)+");";
  const stop = key => "select public.ccg_stop_announcements("+literal(key)+");";
  const preferences = id => sql("select notify_new_games,notify_newsletter,notify_weekly_challenge from public.profiles where id="+literal(id));
  for(const client of ['anon','authenticated']){
    reject('set role '+client+';'+issue(),'42501');
    reject('set role '+client+'; select * from ccg_announcement_private.links;','42501');
    assert.equal(sql('set role '+client+';'+stop('a'.repeat(64))),'f');
  }
  assert.equal(sql(role(issue('wrong@fixture.invalid'))),'');
  assert.equal(sql(role(issue(undefined,'invalid'))),'');
  sql("insert into public.email_subscriptions values ("+literal(member)+",'unsubscribed');");
  assert.equal(sql(role(issue())),'');
  sql('truncate public.email_subscriptions;');
  pass('private issuance, member binding, legacy opt-out and role isolation');
  const key1=sql(role(issue())),key2=sql(role(issue(undefined,'notify_newsletter')));
  assert.match(key1,/^[a-f0-9]{64}$/);assert.match(key2,/^[a-f0-9]{64}$/);assert.notEqual(key1,key2);
  assert.equal(sql("set role anon;"+stop(sql("select unsub_token from public.profiles where id="+literal(member)))),'f');
  sql("update auth.users set email='changed@fixture.invalid' where id="+literal(member));
  assert.equal(sql('set role authenticated;'+stop(key1)),'f');
  assert.equal(preferences(member),'t|t|t');
  sql("update auth.users set email=id::text || '@fixture.invalid' where id="+literal(member));
  // Reproduce a schema change after installation. Reject promotion and prove
  // rollback preserves both private links until the compatible fixture returns.
  sql(guard);
  verifyOptout('MISMATCH_STOP');
  reject('set role anon;'+stop(key1),'not_authorized');
  assert.equal(preferences(member),'t|t|t');
  assert.equal(sql('select count(*) from ccg_announcement_private.links;'),'2');
  sql(removeFixtureGuard);
  sql('create trigger fixture_preference_guard before update of notify_newsletter on public.profiles for each row execute function public.fixture_names();');
  verifyOptout('MISMATCH_STOP');
  sql('drop trigger fixture_preference_guard on public.profiles;');
  verifyOptout('AFTER');
  pass('profile guard drift rolls back anonymous opt-out and preserves both links');
  // A later trigger may silently undo a preference instead of throwing.
  // The application must not consume either private link in that situation.
  sql(`create function public.fixture_silent_preference() returns trigger language plpgsql as $fixture$
    begin new.notify_newsletter := true; return new; end $fixture$;
    create trigger fixture_silent_preference before update of notify_newsletter on public.profiles
      for each row execute function public.fixture_silent_preference();`);
  verifyOptout('MISMATCH_STOP');
  reject('set role anon;'+stop(key1),'PCC04');
  assert.equal(preferences(member),'t|t|t');
  assert.equal(sql('select count(*) from ccg_announcement_private.links;'),'2');
  sql('drop trigger fixture_silent_preference on public.profiles; drop function public.fixture_silent_preference();');
  verifyOptout('AFTER');
  // Also detect a statement-complete row changed by an AFTER trigger.
  sql(`create function public.fixture_silent_choice() returns trigger language plpgsql as $fixture$
    begin update public.profiles set notify_newsletter_choice_recorded=false where id=new.id; return null; end $fixture$;
    create trigger fixture_silent_choice after update of notify_newsletter on public.profiles
      for each row execute function public.fixture_silent_choice();`);
  verifyOptout('MISMATCH_STOP');
  reject('set role authenticated;'+stop(key2),'PCC04');
  assert.equal(preferences(member),'t|t|t');
  assert.equal(sql('select count(*) from ccg_announcement_private.links;'),'2');
  sql('drop trigger fixture_silent_choice on public.profiles; drop function public.fixture_silent_choice();');
  verifyOptout('AFTER');
  pass('silent before and after trigger rewrites reject opt-out and preserve both links');
  assert.equal(sql('begin; set role anon;'+stop(key1)+'rollback;'),'t');
  assert.equal(preferences(member),'t|t|t');
  assert.equal(sql('set role anon;'+stop(key1)),'t');
  assert.equal(preferences(member),'f|f|t');
  assert.equal(preferences(actor),'t|t|t');
  assert.equal(sql(role(issue())),'');
  pass('private links require the correct address, work transactionally and affect only two intended choices');
  sql("update public.profiles set notify_new_games=true where id="+literal(member));
  assert.equal(sql('set role authenticated;'+stop(key1)),'f');
  assert.equal(sql('set role anon;'+stop(key2)),'f');
  assert.equal(preferences(member),'t|f|t');
  const nextLink=sql(role(issue()));
  assert.equal(sql('set role authenticated;'+stop(nextLink)),'t');
  assert.equal(preferences(member),'f|f|t');
  pass('retired links cannot override a later opt-in, fresh links work signed in');
  sql('begin; drop function public.ccg_stop_announcements(text); drop function public.ccg_issue_announcement_link(uuid,text,text); drop table ccg_announcement_private.links; drop schema ccg_announcement_private; commit;');
  assert.equal(preferences(member),'f|f|t');
  verifyOptout('BEFORE');
  pass('isolated removal preserves opt-outs');
  await race('rpc-rpc',claim('rpc-rpc'),claim('rpc-rpc'),false);
  await race('legacy-rpc',legacy('legacy-rpc'),claim('legacy-rpc'),false);
  await race('rpc-legacy',claim('rpc-legacy'),legacy('rpc-legacy'),false);
  await race('legacy-legacy',legacy('legacy-legacy'),legacy('legacy-legacy'),false);
  await race('rollback-rpc',claim('rollback-rpc'),claim('rollback-rpc'),true);
  await race('rollback-legacy',legacy('rollback-legacy'),legacy('rollback-legacy'),true);
  for(const status of ['processing','failed','partial','sent']){
    const slug='status-'+status;
    assert.match(sql(role(claim(slug))),uuid);
    sql("update public.content_announcements set status="+literal(status)+",created_at=clock_timestamp()-interval '1 hour' where content_slug="+literal(slug)+";");
    if(status==='sent'){assert.match(sql(role(claim(slug))),uuid);assert.equal(count(slug),2);}
    else{reject(role(claim(slug)),'PCC01');assert.equal(count(slug),1);}
    pass('old '+status+' policy');
  }
  // A send which took longer than the duplicate interval still needs a full cooldown after completion.
  assert.match(sql(role(claim('slow-sent'))),uuid);
  sql("update public.content_announcements set status='sent',created_at=clock_timestamp()-interval '1 hour',completed_at=clock_timestamp() where content_slug='slow-sent';");
  reject(role(claim('slow-sent')),'PCC01');assert.equal(count('slow-sent'),1);pass('slow successful send blocked after recent completion');
  sql("update public.content_announcements set completed_at=clock_timestamp()-interval '11 minutes' where content_slug='slow-sent';");
  assert.match(sql(role(claim('slow-sent'))),uuid);assert.equal(count('slow-sent'),2);pass('completed success expires after cooldown');
  assert.match(sql(role(claim('fresh-sent'))),uuid);
  sql("update public.content_announcements set status='sent' where content_slug='fresh-sent';");
  reject(role(claim('fresh-sent')),'PCC01');assert.equal(count('fresh-sent'),1);pass('fresh sent blocked');
  assert.match(sql(role(legacy('test-scope','test'))),uuid);
  assert.match(sql(role(claim('test-scope'))),uuid);
  assert.match(sql(role(legacy('test-scope','test'))),uuid);assert.equal(count('test-scope'),1);pass('test-only isolation');
  for(const r of ['anon','authenticated']){
    assert.equal(sql("select has_function_privilege("+literal(r)+",'public.ccg_reserve_member_announcement(jsonb)','execute');"),'f');
    reject('set role '+r+';\n'+claim('denied-'+r),'42501');
    assert.equal(count('denied-'+r),0);
  }
  reject(role(claim('nonadmin',member)),'42501');assert.equal(count('nonadmin'),0);
  sql("update public.profiles set role='member' where id="+literal(actor)+";");
  reject(role(claim('demoted')),'42501');assert.equal(count('demoted'),0);
  sql("update public.profiles set role='admin' where id="+literal(actor)+";");
  pass('role permissions and revoked admin identity');
  reject(role('begin isolation level repeatable read;\n'+claim('rr')),'PCC02');assert.equal(count('rr'),0);
  reject(role('begin isolation level serializable;\n'+legacy('serial')),'PCC02');assert.equal(count('serial'),0);
  pass('non-READ-COMMITTED fails closed');
  const before=sql('select count(*) from public.content_announcements;');
  sql('begin; drop function public.ccg_reserve_member_announcement(jsonb); drop trigger ccg_member_announcement_claim_guard on public.content_announcements; drop function public.ccg_guard_member_announcement_claim(); commit;');
  assert.equal(sql('select count(*) from public.content_announcements;'),before);
  assert.equal(sql("select to_regprocedure('public.ccg_reserve_member_announcement(jsonb)') is null;"),'t');
  assert.equal(sql("select count(*) from pg_catalog.pg_trigger where tgname='ccg_member_announcement_claim_guard';"),'0');
  assert.equal(sql("select to_regprocedure('public.ccg_guard_member_announcement_claim()') is null;"),'t');
  pass('rollback preserves audit rows and removes proposal objects');
  expectPreflight('BEFORE',true,before);
  pass('actual release verifier recognizes rollback and preserved audit row count');
  console.log('PASS '+passed+' qualification groups; synthetic disposable PostgreSQL only; no provider calls.');
} finally {
  for(const p of processes) if(p.exitCode===null) p.kill();
  if(owned) docker(['rm','-f',name]);
}
