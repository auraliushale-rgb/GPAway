begin;

create table public.gpaway_major_change_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  destination text not null,
  digest text not null,
  issued_at timestamptz not null,
  window_start timestamptz not null,
  sent_count integer not null,
  attempts integer not null default 0,
  consumed boolean not null default false
);
alter table public.gpaway_major_change_codes enable row level security;
revoke all on public.gpaway_major_change_codes from public, anon, authenticated, service_role;

create function public.gpaway_issue_major_change_code(account_id uuid, address text, destination text, proof text)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  challenge public.gpaway_major_change_codes%rowtype;
  checked_at timestamptz := clock_timestamp();
begin
  perform 1 from auth.users where id = account_id and email = address and email_confirmed_at is not null
    and (banned_until is null or banned_until <= checked_at) for update;
  if not found or exists (select 1 from public.gpaway_account_suspensions where user_id = account_id and released_at is null)
    or destination = coalesce((select state->>'major' from public.gpaway_account_state where user_id = account_id), 'finance')
    then return false; end if;

  select * into challenge from public.gpaway_major_change_codes where user_id = account_id;
  if challenge.issued_at > checked_at - interval '60 seconds'
    or (challenge.window_start > checked_at - interval '1 hour' and challenge.sent_count >= 5) then
    return false;
  end if;

  insert into public.gpaway_major_change_codes (user_id, email, destination, digest, issued_at, window_start, sent_count)
    values (account_id, address, destination, proof, checked_at,
      case when challenge.window_start > checked_at - interval '1 hour' then challenge.window_start else checked_at end,
      case when challenge.window_start > checked_at - interval '1 hour' then challenge.sent_count + 1 else 1 end)
    on conflict (user_id) do update set email = excluded.email, destination = excluded.destination,
      digest = excluded.digest, issued_at = excluded.issued_at, window_start = excluded.window_start,
      sent_count = excluded.sent_count, attempts = 0, consumed = false;
  return true;
end;
$$;
revoke all on function public.gpaway_issue_major_change_code(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.gpaway_issue_major_change_code(uuid, text, text, text) to service_role;

create function public.gpaway_commit_verified_major_change(account_id uuid, address text, next_state jsonb, expected_revision bigint, proof text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  challenge public.gpaway_major_change_codes%rowtype;
  account_email text;
  account_ban timestamptz;
  previous_change timestamptz;
  prior_revision bigint;
  prior_state jsonb;
  saved_revision bigint;
  checked_at timestamptz := statement_timestamp();
begin
  select email, banned_until into account_email, account_ban
    from auth.users where id = account_id for update;
  if not found or account_email is distinct from address or account_email is null then
    raise exception 'Account unavailable' using errcode = '42501';
  end if;
  if account_ban > checked_at or exists (select 1 from public.gpaway_account_suspensions where user_id = account_id and released_at is null) then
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

  select * into challenge from public.gpaway_major_change_codes where user_id = account_id;
  if not found or challenge.email <> account_email or challenge.destination <> (next_state->>'major')
    or challenge.issued_at <= checked_at - interval '5 minutes' or challenge.attempts >= 5
    or challenge.consumed or proof is null then
    return jsonb_build_object('status', 'invalid_code');
  end if;
  if challenge.digest <> proof then
    update public.gpaway_major_change_codes set attempts = attempts + 1 where user_id = account_id;
    return jsonb_build_object('status', 'invalid_code');
  end if;
  update public.gpaway_major_change_codes set consumed = true where user_id = account_id;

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
revoke all on function public.gpaway_commit_verified_major_change(uuid, text, jsonb, bigint, text) from public, anon, authenticated;
grant execute on function public.gpaway_commit_verified_major_change(uuid, text, jsonb, bigint, text) to service_role;

revoke execute on function public.gpaway_commit_major_change(jsonb, bigint) from authenticated;

commit;
