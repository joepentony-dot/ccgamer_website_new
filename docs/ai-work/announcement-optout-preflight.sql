-- Companion to the member reservation checks. Run both, using a trusted operator.
-- Read only. No table contents, member data, tokens or calls to application functions.
-- A partial installation, overload or unexpected access must stop promotion.
begin transaction read only;
set local search_path = pg_catalog;
-- An anonymous link cannot satisfy a JWT owner guard. Never bypass profile
-- protection or impersonate a user. Stop on unqualified UPDATE triggers,
-- including disabled ones. Name-only triggers do not cover the five columns.
with objects as (
  select (with prefs as (
    select attnum from pg_catalog.pg_attribute
    where attrelid='public.profiles'::regclass and not attisdropped
      and attname in ('notify_new_games','notify_newsletter','notify_new_games_choice_recorded',
        'notify_newsletter_choice_recorded','notification_preferences_updated_at')
  )
  select count(*)=5 and not exists (
    select from pg_catalog.pg_trigger t
    where t.tgrelid='public.profiles'::regclass and not t.tgisinternal
      and (t.tgtype & 16)<>0
      and (pg_catalog.cardinality(t.tgattr::smallint[])=0
        or t.tgattr::smallint[] && array(select attnum from prefs))
  ) from prefs) as compatible,
    to_regnamespace('ccg_announcement_private') as ns,
    to_regclass('ccg_announcement_private.links') as links,
    to_regprocedure('public.ccg_issue_announcement_link(uuid,text,text)') as issue,
    to_regprocedure('public.ccg_stop_announcements(text)') as stop,
    (select count(*) from pg_proc where pronamespace='public'::regnamespace
       and proname in ('ccg_issue_announcement_link','ccg_stop_announcements')) as routines
), checked as (
  select compatible, ns is null and routines=0 as absent,
    routines=2 and issue is not null and stop is not null
    and (select count(*)=2 and bool_and((
      p.prokind='f' and p.prosecdef and not p.proisstrict and not p.proretset
      and p.provolatile='v' and p.proconfig=array['search_path=""']
      and p.proowner='postgres'::regrole and l.lanname='plpgsql'
      and p.pronargdefaults=0 and not p.proleakproof
      and case when p.oid=issue then p.prorettype='text'::regtype
          and p.proargnames=array['p_member','p_address','p_channel']
          and p.prosrc=$issue$
declare
  secret text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  perform 1 from public.profiles p join auth.users u on u.id=p.id
    where p.id=p_member and not p.banned and u.email=p_address and u.email_confirmed_at is not null
      and u.deleted_at is null
      and ((p_channel='notify_new_games' and p.notify_new_games)
        or (p_channel='notify_newsletter' and p.notify_newsletter))
      and not exists (select from public.email_subscriptions s where s.profile_id=p.id and s.status='unsubscribed')
    for update of p;
  if not found then return null; end if;
  insert into ccg_announcement_private.links(token_hash,member_id,email_hash)
    values(sha256(convert_to(secret,'UTF8')), p_member, sha256(convert_to(p_address,'UTF8')));
  return secret;
end $issue$
        else p.prorettype='boolean'::regtype and p.proargnames=array['p_token']
          and p.prosrc=$stop$
declare
  target uuid;
  key_hash bytea;
  stopped_at timestamptz;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return false; end if;
  key_hash := sha256(convert_to(p_token,'UTF8'));
  select p.id into target from ccg_announcement_private.links l
    join public.profiles p on p.id=l.member_id
    join auth.users u on u.id=p.id
    where l.token_hash=key_hash and l.email_hash=sha256(convert_to(u.email,'UTF8'))
      and u.deleted_at is null for update of p;
  if not found then return false; end if;
  delete from ccg_announcement_private.links where token_hash=key_hash and member_id=target;
  if not found then return false; end if;
  delete from ccg_announcement_private.links where member_id=target;
  stopped_at := clock_timestamp();
  update public.profiles set notify_new_games=false, notify_newsletter=false,
    notify_new_games_choice_recorded=true, notify_newsletter_choice_recorded=true,
    notification_preferences_updated_at=stopped_at where id=target;
  if not found then raise exception 'Preference update unavailable'; end if;
  -- A changed trigger can silently rewrite the update without raising an error.
  -- Read the final row after statement triggers have run; never retire links
  -- and report success unless the exact intended preference update persisted.
  perform 1 from public.profiles p where p.id=target
    and p.notify_new_games is false and p.notify_newsletter is false
    and p.notify_new_games_choice_recorded is true and p.notify_newsletter_choice_recorded is true
    and p.notification_preferences_updated_at=stopped_at;
  if not found then
    raise exception 'Preference update unavailable' using errcode='PCC04';
  end if;
  return true;
end $stop$ end
      and not exists (
        select from aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a
        where a.grantee<>p.proowner and (a.is_grantable or
          case when p.oid=issue then a.grantee<>'service_role'::regrole
          else a.grantee not in ('anon'::regrole,'authenticated'::regrole) end)
      )
    ) is true) from pg_proc p join pg_language l on l.oid=p.prolang where p.oid in (issue,stop))
    and exists (select from pg_namespace n where n.oid=ns and n.nspowner='postgres'::regrole
      and not exists (select from aclexplode(coalesce(n.nspacl,acldefault('n',n.nspowner))) a where a.grantee<>n.nspowner))
    and exists (select from pg_class c where c.oid=links and c.relkind='r' and c.relpersistence='p'
      and c.relowner='postgres'::regrole and c.relrowsecurity
      and not exists (select from pg_policy where polrelid=links)
      and not exists (select from pg_trigger where tgrelid=links and not tgisinternal)
      and not exists (select from aclexplode(coalesce(c.relacl,acldefault('r',c.relowner))) a where a.grantee<>c.relowner))
    and (select array_agg(attname::text order by attnum)=array['token_hash','member_id','email_hash','issued_at']
      and array_agg(atttypid order by attnum)=array['bytea'::regtype::oid,'uuid'::regtype::oid,'bytea'::regtype::oid,'timestamptz'::regtype::oid]
      and bool_and(attnotnull and coalesce(cardinality(attacl),0)=0 and attgenerated='' and atthasdef=(attnum=4))
      from pg_attribute where attrelid=links and attnum>0 and not attisdropped)
    and exists (select from pg_attrdef where adrelid=links and adnum=4 and pg_get_expr(adbin,adrelid)='clock_timestamp()')
    and exists (select from pg_constraint where conrelid=links and contype='p' and conkey=array[1]::smallint[])
    and exists (select from pg_constraint where conrelid=links and contype='f' and convalidated
      and conkey=array[2]::smallint[] and confrelid='public.profiles'::regclass and confdeltype='c'
      and confkey=array[(select attnum from pg_attribute where attrelid='public.profiles'::regclass and attname='id')])
    and (select count(*)=3 and bool_and(
      not has_schema_privilege(r.oid,ns,'USAGE,CREATE')
      and not has_table_privilege(r.oid,links,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
      and not has_any_column_privilege(r.oid,links,'SELECT,INSERT,UPDATE,REFERENCES')
      and has_function_privilege(r.oid,issue,'EXECUTE')=(r.rolname='service_role')
      and has_function_privilege(r.oid,stop,'EXECUTE')=(r.rolname<>'service_role')
    ) from pg_roles r where r.rolname in ('anon','authenticated','service_role')) as installed
  from objects
)
select case when compatible is not true then 'MISMATCH_STOP' when absent then 'BEFORE' when installed then 'AFTER' else 'MISMATCH_STOP' end as optout_state
from checked;
rollback;
