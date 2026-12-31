-- Disposable qualification only. Requires independent backend review before release.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '10s';
-- An anonymous link cannot satisfy a JWT owner guard. Never bypass profile
-- protection or impersonate a user. Stop on unqualified UPDATE triggers,
-- including disabled ones. Name-only triggers do not cover the five columns.
lock table public.profiles in share update exclusive mode;
do $compat$
begin
  if not (with prefs as (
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
  ) from prefs) then
    raise exception 'Unqualified announcement preference update path' using errcode='PCC03';
  end if;
end $compat$;
create schema ccg_announcement_private;
revoke all on schema ccg_announcement_private from public, anon, authenticated, service_role;
create table ccg_announcement_private.links (
  token_hash bytea primary key,
  member_id uuid not null references public.profiles(id) on delete cascade,
  email_hash bytea not null,
  issued_at timestamptz not null default clock_timestamp()
);
alter table ccg_announcement_private.links enable row level security;
revoke all on ccg_announcement_private.links from public, anon, authenticated, service_role;

-- Recheck the delivery address and chosen channel at the sending boundary.
create function public.ccg_issue_announcement_link(p_member uuid, p_address text, p_channel text)
returns text language plpgsql security definer set search_path = '' as $$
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
end $$;
revoke all on function public.ccg_issue_announcement_link(uuid,text,text) from public,anon,authenticated;
grant execute on function public.ccg_issue_announcement_link(uuid,text,text) to service_role;

-- One deliberate click cancels both announcement channels and retires sibling links.
-- No account identifier, address or current preference is accepted from the browser.
create function public.ccg_stop_announcements(p_token text)
returns boolean language plpgsql security definer set search_path = '' as $$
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
end $$;
revoke all on function public.ccg_stop_announcements(text) from public, service_role;
grant execute on function public.ccg_stop_announcements(text) to anon, authenticated;
commit;
