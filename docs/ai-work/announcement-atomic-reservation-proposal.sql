-- SOURCE-ONLY PROPOSAL. NOT AN APPLIED MIGRATION. PostgreSQL 17 qualification required.
-- Quiesce announcement delivery for deployment; retain audit data and existing RLS.
-- Trigger protects legacy service inserts too, including concurrent old edge invocations.
begin;

create function public.ccg_guard_member_announcement_claim()
returns trigger
language plpgsql
volatile
security invoker
set search_path = ''
as $guard$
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
$guard$;
revoke all on function public.ccg_guard_member_announcement_claim() from public, anon, authenticated;
grant execute on function public.ccg_guard_member_announcement_claim() to service_role;

create trigger ccg_member_announcement_claim_guard
before insert on public.content_announcements
for each row execute function public.ccg_guard_member_announcement_claim();

create function public.ccg_reserve_member_announcement(p_claim jsonb)
returns uuid
language plpgsql
volatile
security invoker
set search_path = ''
as $claim$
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
$claim$;
revoke all on function public.ccg_reserve_member_announcement(jsonb) from public, anon, authenticated;
grant execute on function public.ccg_reserve_member_announcement(jsonb) to service_role;
commit;

-- Rollback proposal (separate transaction, only with member delivery disabled and in-flight requests drained):
-- drop function public.ccg_reserve_member_announcement(jsonb);
-- drop trigger ccg_member_announcement_claim_guard on public.content_announcements;
-- drop function public.ccg_guard_member_announcement_claim();
-- No audit data deletion. Do not restore unsafe live legacy delivery.
