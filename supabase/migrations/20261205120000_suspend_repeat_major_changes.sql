begin;

create table public.gpaway_major_change_activity (
  user_id uuid primary key references auth.users(id) on delete cascade,
  previous_change_at timestamptz,
  last_change_at timestamptz
);
create table public.gpaway_account_suspensions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  reason text not null,
  suspended_at timestamptz not null default now(),
  released_at timestamptz,
  appeal_reference text,
  notification_sent_at timestamptz
);
create unique index gpaway_one_active_suspension
  on public.gpaway_account_suspensions(user_id) where released_at is null;
alter table public.gpaway_major_change_activity enable row level security;
alter table public.gpaway_account_suspensions enable row level security;
revoke all on public.gpaway_major_change_activity, public.gpaway_account_suspensions
  from public, anon, authenticated, service_role;
grant select, update (notification_sent_at) on public.gpaway_account_suspensions to service_role;

create function public.gpaway_is_suspended()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.gpaway_account_suspensions
    where user_id = auth.uid() and released_at is null
  );
$$;
revoke all on function public.gpaway_is_suspended() from public, anon, authenticated;
grant execute on function public.gpaway_is_suspended() to authenticated;

create policy "Suspended accounts cannot access GPAway state"
on public.gpaway_account_state as restrictive for all to authenticated
using (not (select public.gpaway_is_suspended()))
with check (not (select public.gpaway_is_suspended()));

create or replace function public.gpaway_guard_major_change()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if current_user = 'authenticated' and (
    new.state->>'majorChange' is distinct from old.state->>'majorChange'
    or (old.state->>'major' is not null
        and new.state->>'major' is distinct from old.state->>'major')
  ) then
    raise exception 'Submit a verified major change request' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function public.gpaway_commit_major_change(next_state jsonb, expected_revision bigint)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid := auth.uid();
  account_email text;
  account_ban timestamptz;
  previous_change timestamptz;
  prior_revision bigint;
  prior_state jsonb;
  saved_revision bigint;
  checked_at timestamptz := statement_timestamp();
begin
  perform public.gpaway_require_recent_otp();
  select email, banned_until into account_email, account_ban
    from auth.users where id = account_id for update;
  if not found or account_email is null then
    raise exception 'Account unavailable' using errcode = '42501';
  end if;
  if public.gpaway_is_suspended() or account_ban > checked_at then
    return jsonb_build_object('status', 'suspended');
  end if;

  select revision, state into prior_revision, prior_state
    from public.gpaway_account_state where user_id = account_id for update;
  -- A retry of an already committed request returns success without counting again.
  if next_state->>'majorChange' is not null and next_state->>'majorChange' = prior_state->>'majorChange'
     and next_state = prior_state then
    return jsonb_build_object('status', 'saved', 'revision', prior_revision);
  end if;
  if prior_revision is distinct from expected_revision then
    return jsonb_build_object('status', 'conflict');
  end if;
  if next_state->>'major' is null or next_state->>'majorChange' is null
     or next_state->>'major' = coalesce(prior_state->>'major', 'finance') then
    raise exception 'A different major is required' using errcode = '22023';
  end if;

  select previous_change_at into previous_change
    from public.gpaway_major_change_activity where user_id = account_id;
  if previous_change > checked_at - interval '30 days' then
    insert into public.gpaway_account_suspensions(user_id, email, reason)
      values (account_id, account_email, 'repeat_major_change');
    update auth.users set banned_until = timestamptz '9999-12-31 00:00:00+00'
      where id = account_id;
    delete from auth.sessions where user_id = account_id;
    return jsonb_build_object('status', 'suspended');
  end if;

  insert into public.gpaway_account_state (user_id, state) values (account_id, next_state)
    on conflict (user_id) do update set state = excluded.state
    returning revision into saved_revision;
  insert into public.gpaway_major_change_activity (user_id, last_change_at)
    values (account_id, checked_at)
    on conflict (user_id) do update
      set previous_change_at = gpaway_major_change_activity.last_change_at,
          last_change_at = excluded.last_change_at;
  return jsonb_build_object('status', 'saved', 'revision', saved_revision);
end;
$$;
revoke all on function public.gpaway_commit_major_change(jsonb, bigint) from public, anon, authenticated;
grant execute on function public.gpaway_commit_major_change(jsonb, bigint) to authenticated;

create function public.gpaway_release_suspension(suspension_id uuid, reviewed_appeal text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid;
begin
  if nullif(btrim(reviewed_appeal), '') is null or length(reviewed_appeal) > 200 then
    raise exception 'A reviewed appeal reference is required' using errcode = '22023';
  end if;
  select user_id into account_id from public.gpaway_account_suspensions where id = suspension_id;
  if not found then return false; end if;
  perform 1 from auth.users where id = account_id for update;
  update public.gpaway_account_suspensions
    set released_at = now(), appeal_reference = btrim(reviewed_appeal)
    where id = suspension_id and released_at is null;
  if not found then return false; end if;
  update auth.users set banned_until = null
    where id = account_id and banned_until = timestamptz '9999-12-31 00:00:00+00';
  delete from public.gpaway_major_change_activity where user_id = account_id;
  return true;
end;
$$;
revoke all on function public.gpaway_release_suspension(uuid, text) from public, anon, authenticated;
grant execute on function public.gpaway_release_suspension(uuid, text) to service_role;

commit;
