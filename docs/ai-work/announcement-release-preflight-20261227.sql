-- CCG announcement schema-state read-only preflight (not a migration).
-- Expected source: e9934a7b8e61a1ddd7ec4fc8e5749c5de141e1be, proposal blob 07529e619c2ee71d0db5f1c4cbda77b514a7eed6.
-- No personal data or recipient details returned. Run with a trusted read-only operator.
-- Neither a green schema result nor zero processing rows proves dispatch is quiesced.
-- Never use this result as a substitute for an independently restored private backup.
begin transaction read only;
with objects as (
 select to_regprocedure('public.ccg_guard_member_announcement_claim()') as guard_oid,
        to_regprocedure('public.ccg_reserve_member_announcement(jsonb)') as claim_oid
), audit as (
 select count(*) filter (where recipient_scope='members' and status='processing') as processing,
        count(*) filter (where recipient_scope='members' and status in ('failed','partial')) as uncertain,
        count(*) as audit_rows
 from public.content_announcements
), checks as (
 select
  guard_oid is null and claim_oid is null
    and not exists (select 1 from pg_trigger where tgrelid='public.content_announcements'::regclass and tgname='ccg_member_announcement_claim_guard') as before_schema,
  coalesce((select prosrc = $expectedguard$
begin
  if new.recipient_scope <> 'members' then
    return new;
  end if;
  if pg_catalog.current_setting('transaction_isolation') <> 'read committed' then
    raise exception using errcode = 'PCC02', message = 'Announcement claim isolation unavailable';
  end if;
  if new.status <> 'processing' or new.actor_user_id is null
     or not public.ccg_is_admin(new.actor_user_id) then
    raise exception using errcode = '42501', message = 'Invalid member announcement claim';
  end if;
  -- Serialize the exact existing content-type/slug key. Hash collisions only serialize unrelated keys.
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(
      pg_catalog.jsonb_build_array('ccg.member.announcement.v1', new.content_type, new.content_slug)::text, 0
    )
  );
  -- VOLATILE + READ COMMITTED: a separate SQL command after the lock sees the committed prior claim.
  -- Active or uncertain sends never expire automatically. Successful sends retain ten minutes after completion.
  -- Older successful audit rows without a completion timestamp fall back to their creation timestamp.
  if exists (
    select 1 from public.content_announcements a
    where a.recipient_scope = 'members'
      and a.content_type = new.content_type and a.content_slug = new.content_slug
      and (a.status in ('processing','failed','partial')
           or (a.status = 'sent' and greatest(a.created_at, coalesce(a.completed_at, a.created_at)) >= pg_catalog.clock_timestamp() - interval '10 minutes'))
  ) then
    raise exception using errcode = 'PCC01', message = 'Announcement already reserved or requires reconciliation';
  end if;
  new.created_at := pg_catalog.clock_timestamp();
  return new;
end;
$expectedguard$ and not prosecdef and provolatile='v' and proconfig @> array['search_path=""'] and prorettype='trigger'::regtype from pg_proc where oid=guard_oid), false)
  and coalesce((select prosrc = $expectedclaim$
declare
  claim_id uuid;
begin
  if p_claim->>'recipient_scope' is distinct from 'members'
     or p_claim->>'status' is distinct from 'processing'
     or not coalesce(public.ccg_is_admin((p_claim->>'actor_user_id')::uuid), false) then
    raise exception using errcode = '42501', message = 'Invalid member announcement claim';
  end if;
  insert into public.content_announcements
    (actor_user_id, content_type, content_category, content_slug, content_title, content_url,
     mode, recipient_scope, preference_column, status, subject)
  values
    ((p_claim->>'actor_user_id')::uuid, p_claim->>'content_type', p_claim->>'content_category',
     p_claim->>'content_slug', p_claim->>'content_title', p_claim->>'content_url',
     p_claim->>'mode', 'members', p_claim->>'preference_column', 'processing', p_claim->>'subject')
  returning id into claim_id;
  return claim_id;
end;
$expectedclaim$ and not prosecdef and provolatile='v' and proconfig @> array['search_path=""'] and prorettype='uuid'::regtype from pg_proc where oid=claim_oid), false)
  and exists (select 1 from pg_trigger where tgrelid='public.content_announcements'::regclass and tgname='ccg_member_announcement_claim_guard' and tgfoid=guard_oid and tgtype=7 and tgenabled='O' and not tgisinternal)
  and coalesce(has_function_privilege('service_role',guard_oid,'EXECUTE') and has_function_privilege('service_role',claim_oid,'EXECUTE')
  and not has_function_privilege('anon',guard_oid,'EXECUTE') and not has_function_privilege('anon',claim_oid,'EXECUTE')
  and not has_function_privilege('authenticated',guard_oid,'EXECUTE') and not has_function_privilege('authenticated',claim_oid,'EXECUTE'),false) as after_schema,
  (select relrowsecurity from pg_class where oid='public.content_announcements'::regclass)
  -- Pin the authorization helper used by both the RLS policy and the reservation functions.
  -- Existing production helper uses CRLF; normalize only line endings, not SQL semantics.
  and coalesce((select replace(p.prosrc, chr(13)||chr(10), chr(10)) = $expectedadmin$
  select exists (
    select 1
    from public.profiles p
    where p.id = p_user_id
      and lower(coalesce(p.role, '')) in ('admin', 'superadmin')
  )
$expectedadmin$
    and p.prosecdef and p.provolatile='s' and p.proconfig=array['search_path=public']
    and p.prorettype='boolean'::regtype and p.proargnames=array['p_user_id']
    and l.lanname='sql'
    from pg_proc p join pg_language l on l.oid=p.prolang
    where p.oid=to_regprocedure('public.ccg_is_admin(uuid)')), false)
  and has_table_privilege('service_role','public.content_announcements','SELECT')
  and has_table_privilege('service_role','public.content_announcements','INSERT')
  and has_table_privilege('service_role','public.content_announcements','UPDATE')
  -- Require the exact admin-only SELECT policy, not merely an enabled RLS flag.
  and (select count(*)=1 from pg_policy where polrelid='public.content_announcements'::regclass)
  and exists (
    select 1 from pg_policy
    where polrelid='public.content_announcements'::regclass
      and polname='content_announcements_admin_select'
      and polcmd='r' and polpermissive
      and polroles=array[(select oid from pg_roles where rolname='authenticated')]
      and pg_get_expr(polqual,polrelid) in ('ccg_is_admin(auth.uid())','public.ccg_is_admin(auth.uid())')
      and polwithcheck is null
  )
  and (select count(*)=2 and bool_and(not rolbypassrls and not rolsuper)
       from pg_roles where rolname in ('anon','authenticated'))
  and not has_table_privilege('anon','public.content_announcements','SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  and not has_any_column_privilege('anon','public.content_announcements','SELECT,INSERT,UPDATE,REFERENCES')
  and has_table_privilege('authenticated','public.content_announcements','SELECT')
  and not has_table_privilege('authenticated','public.content_announcements','INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER')
  and not has_any_column_privilege('authenticated','public.content_announcements','INSERT,UPDATE,REFERENCES') as audit_access_guard
 from objects
)
select case when before_schema and audit_access_guard then 'BEFORE'
            when after_schema and audit_access_guard then 'AFTER'
            else 'MISMATCH_STOP' end as schema_state,
       before_schema,after_schema,audit_access_guard,processing,uncertain,audit_rows,
       processing=0 and uncertain=0 as no_recorded_unresolved_member_claims
from checks cross join audit;
rollback;
