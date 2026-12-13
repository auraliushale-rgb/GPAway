begin;

-- 1. Agreement consent audit table
create table if not exists public.gpaway_agreement_consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  terms_version text not null,
  privacy_version text not null,
  accepted_at timestamptz not null default now(),
  user_agent text
);
create unique index if not exists gpaway_agreement_consents_unique
  on public.gpaway_agreement_consents(user_id, terms_version, privacy_version);
create index if not exists gpaway_agreement_consents_user_idx
  on public.gpaway_agreement_consents(user_id, accepted_at desc);

alter table public.gpaway_agreement_consents enable row level security;
revoke all on public.gpaway_agreement_consents from public, anon, authenticated, service_role;
grant select on public.gpaway_agreement_consents to authenticated;
grant select, insert, delete on public.gpaway_agreement_consents to service_role;

drop policy if exists "Users can view own agreement consents" on public.gpaway_agreement_consents;
create policy "Users can view own agreement consents"
  on public.gpaway_agreement_consents for select to authenticated
  using ((select auth.uid()) = user_id);

create or replace function public.gpaway_record_agreement_consent(
  p_terms_version text,
  p_privacy_version text,
  p_user_agent text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_accepted_at timestamptz := now();
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if nullif(btrim(p_terms_version), '') is null or nullif(btrim(p_privacy_version), '') is null then
    raise exception 'Agreement versions are required' using errcode = '22023';
  end if;

  insert into public.gpaway_agreement_consents (user_id, terms_version, privacy_version, accepted_at, user_agent)
  values (v_uid, btrim(p_terms_version), btrim(p_privacy_version), v_accepted_at, left(coalesce(p_user_agent, ''), 512))
  on conflict (user_id, terms_version, privacy_version) do update
    set accepted_at = excluded.accepted_at,
        user_agent = coalesce(excluded.user_agent, gpaway_agreement_consents.user_agent);

  update auth.users
    set raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object(
      'gpaway_agreement', btrim(p_terms_version),
      'gpaway_privacy_version', btrim(p_privacy_version),
      'gpaway_agreement_accepted_at', to_char(v_accepted_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
    )
    where id = v_uid;

  return jsonb_build_object(
    'ok', true,
    'termsVersion', btrim(p_terms_version),
    'privacyVersion', btrim(p_privacy_version),
    'acceptedAt', v_accepted_at
  );
end;
$$;
revoke all on function public.gpaway_record_agreement_consent(text, text, text) from public, anon, authenticated;
grant execute on function public.gpaway_record_agreement_consent(text, text, text) to authenticated, service_role;

-- 2. Suspension status lookup + updated major change commit
create or replace function public.gpaway_get_suspension_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_row public.gpaway_account_suspensions%rowtype;
begin
  if v_uid is null then
    return jsonb_build_object('suspended', false);
  end if;
  select * into v_row
    from public.gpaway_account_suspensions
    where user_id = v_uid and released_at is null
    order by suspended_at desc
    limit 1;
  if not found then
    return jsonb_build_object('suspended', false);
  end if;
  return jsonb_build_object(
    'suspended', true,
    'id', v_row.id,
    'reason', v_row.reason,
    'suspendedAt', v_row.suspended_at,
    'email', v_row.email
  );
end;
$$;
revoke all on function public.gpaway_get_suspension_status() from public, anon, authenticated;
grant execute on function public.gpaway_get_suspension_status() to authenticated, service_role;

create or replace function public.gpaway_commit_verified_major_change(
  account_id uuid, address text, next_state jsonb, expected_revision bigint, proof text
)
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
  new_suspension_id uuid;
  new_suspended_at timestamptz;
  checked_at timestamptz := statement_timestamp();
begin
  select email, banned_until into account_email, account_ban
    from auth.users where id = account_id for update;
  if not found or account_email is distinct from address or account_email is null then
    raise exception 'Account unavailable' using errcode = '42501';
  end if;
  if account_ban > checked_at or exists (select 1 from public.gpaway_account_suspensions where user_id = account_id and released_at is null) then
    select id, suspended_at into new_suspension_id, new_suspended_at
      from public.gpaway_account_suspensions
      where user_id = account_id and released_at is null
      order by suspended_at desc limit 1;
    return jsonb_build_object('status', 'suspended', 'suspensionId', new_suspension_id, 'suspendedAt', new_suspended_at);
  end if;

  select revision, state into prior_revision, prior_state
    from public.gpaway_account_state where user_id = account_id for update;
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
    insert into public.gpaway_account_suspensions(user_id, email, reason, suspended_at)
      values (account_id, account_email, 'repeat_major_change', checked_at)
      returning id, suspended_at into new_suspension_id, new_suspended_at;
    return jsonb_build_object(
      'status', 'suspended',
      'suspensionId', new_suspension_id,
      'suspendedAt', new_suspended_at,
      'email', account_email
    );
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

-- 3. Appeals table
create table if not exists public.gpaway_appeals (
  id uuid primary key default gen_random_uuid(),
  suspension_id uuid not null references public.gpaway_account_suspensions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  suspension_reason text not null,
  suspended_at timestamptz not null,
  appeal_reason text not null check (length(btrim(appeal_reason)) > 0 and length(appeal_reason) <= 4000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  handled_status text not null default 'unprocessed' check (handled_status in ('unprocessed', 'processed')),
  handled_by text,
  handled_at timestamptz,
  decision_reason text,
  created_at timestamptz not null default now()
);
create unique index if not exists gpaway_appeals_one_pending_per_suspension
  on public.gpaway_appeals(suspension_id) where status = 'pending';
create index if not exists gpaway_appeals_user_idx
  on public.gpaway_appeals(user_id, created_at desc);
create index if not exists gpaway_appeals_handled_idx
  on public.gpaway_appeals(handled_status, created_at desc);

alter table public.gpaway_appeals enable row level security;
revoke all on public.gpaway_appeals from public, anon, authenticated, service_role;
grant select on public.gpaway_appeals to authenticated;
grant select, insert, update, delete on public.gpaway_appeals to service_role;

drop policy if exists "Users can view own appeals" on public.gpaway_appeals;
create policy "Users can view own appeals"
  on public.gpaway_appeals for select to authenticated
  using ((select auth.uid()) = user_id);

-- 4. Data Export Requests table + private storage bucket
create table if not exists public.gpaway_export_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'failed')),
  storage_path text,
  expires_at timestamptz,
  error_message text,
  handled_status text not null default 'unprocessed' check (handled_status in ('unprocessed', 'processed')),
  handled_by text,
  handled_at timestamptz,
  handled_note text,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create index if not exists gpaway_export_requests_user_idx
  on public.gpaway_export_requests(user_id, created_at desc);
create index if not exists gpaway_export_requests_handled_idx
  on public.gpaway_export_requests(handled_status, created_at desc);

alter table public.gpaway_export_requests enable row level security;
revoke all on public.gpaway_export_requests from public, anon, authenticated, service_role;
grant select on public.gpaway_export_requests to authenticated;
grant select, insert, update, delete on public.gpaway_export_requests to service_role;

drop policy if exists "Users can view own export requests" on public.gpaway_export_requests;
create policy "Users can view own export requests"
  on public.gpaway_export_requests for select to authenticated
  using ((select auth.uid()) = user_id);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gpaway-exports', 'gpaway-exports', false, 10485760, array['application/json', 'application/zip'])
on conflict (id) do update set public = false;

-- 5. Account deletion codes & minimal non-PII deletion audit log
create table if not exists public.gpaway_deletion_codes (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  digest text not null,
  issued_at timestamptz not null,
  window_start timestamptz not null,
  sent_count integer not null default 1,
  attempts integer not null default 0,
  consumed boolean not null default false
);
alter table public.gpaway_deletion_codes enable row level security;
revoke all on public.gpaway_deletion_codes from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.gpaway_deletion_codes to service_role;

create table if not exists public.gpaway_deletion_audit (
  id uuid primary key default gen_random_uuid(),
  deleted_at timestamptz not null default now(),
  google_linked boolean not null default false,
  google_revoke_status text not null check (google_revoke_status in ('revoked', 'not_held_or_expired', 'failed', 'not_applicable')),
  google_revoke_detail text
);
alter table public.gpaway_deletion_audit enable row level security;
revoke all on public.gpaway_deletion_audit from public, anon, authenticated, service_role;
grant select, insert on public.gpaway_deletion_audit to service_role;

-- 6. Automated email idempotency & custom templates
create table if not exists public.gpaway_email_events (
  event_key text primary key,
  event_type text not null,
  recipient_hash text not null,
  resend_id text,
  status text not null default 'sent',
  created_at timestamptz not null default now()
);
alter table public.gpaway_email_events enable row level security;
revoke all on public.gpaway_email_events from public, anon, authenticated, service_role;
grant select, insert, update on public.gpaway_email_events to service_role;

create table if not exists public.gpaway_email_templates (
  event_type text primary key,
  display_name text not null,
  from_address text not null default 'GPAway <no-reply@gpaway.cn>',
  subject text not null,
  html_body text not null,
  variables jsonb not null default '[]'::jsonb,
  resend_template_id text,
  updated_by text,
  updated_at timestamptz not null default now()
);
alter table public.gpaway_email_templates enable row level security;
revoke all on public.gpaway_email_templates from public, anon, authenticated, service_role;
grant select, insert, update on public.gpaway_email_templates to service_role;

-- 7. Independent Admin Auth tables
create table if not exists public.gpaway_admins (
  id uuid primary key default gen_random_uuid(),
  username text not null unique check (username ~ '^[a-zA-Z0-9_.-]{3,40}$'),
  password_hash text not null,
  verified_approver_email text not null,
  created_at timestamptz not null default now(),
  last_login_at timestamptz
);
alter table public.gpaway_admins enable row level security;
revoke all on public.gpaway_admins from public, anon, authenticated, service_role;
grant select, insert, update on public.gpaway_admins to service_role;

create table if not exists public.gpaway_admin_setup_codes (
  id uuid primary key default gen_random_uuid(),
  approver_email text not null,
  digest text not null,
  issued_at timestamptz not null,
  attempts integer not null default 0,
  consumed boolean not null default false
);
alter table public.gpaway_admin_setup_codes enable row level security;
revoke all on public.gpaway_admin_setup_codes from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.gpaway_admin_setup_codes to service_role;

create table if not exists public.gpaway_admin_sessions (
  token_hash text primary key,
  admin_id uuid not null references public.gpaway_admins(id) on delete cascade,
  username text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists gpaway_admin_sessions_admin_idx on public.gpaway_admin_sessions(admin_id);
alter table public.gpaway_admin_sessions enable row level security;
revoke all on public.gpaway_admin_sessions from public, anon, authenticated, service_role;
grant select, insert, delete on public.gpaway_admin_sessions to service_role;

create table if not exists public.gpaway_admin_login_attempts (
  key text primary key,
  attempts integer not null default 0,
  window_start timestamptz not null default now(),
  locked_until timestamptz
);
alter table public.gpaway_admin_login_attempts enable row level security;
revoke all on public.gpaway_admin_login_attempts from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.gpaway_admin_login_attempts to service_role;

grant select on public.gpaway_major_change_activity to service_role;
grant select, insert, update on public.gpaway_account_suspensions to service_role;

commit;
