-- User Passkeys, WebAuthn Challenges, Recovery Codes & Email Lookup RPC
create table if not exists public.gpaway_user_passkeys (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  credential_id text not null unique,
  public_key_spki text not null,
  algorithm integer not null,
  sign_count bigint not null default 0,
  transports text[] not null default '{}',
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists idx_gpaway_user_passkeys_user_active
  on public.gpaway_user_passkeys (user_id)
  where revoked_at is null;

alter table public.gpaway_user_passkeys enable row level security;

revoke all on table public.gpaway_user_passkeys from public, anon, authenticated;
grant all on table public.gpaway_user_passkeys to service_role;

create table if not exists public.gpaway_user_passkey_challenges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  purpose text not null check (purpose in ('register', 'login', 'recovery_reset')),
  challenge text not null,
  ip text,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_gpaway_user_passkey_challenges_expires
  on public.gpaway_user_passkey_challenges (expires_at);

create index if not exists idx_gpaway_user_passkey_challenges_active
  on public.gpaway_user_passkey_challenges (user_id, purpose)
  where consumed_at is null;

alter table public.gpaway_user_passkey_challenges enable row level security;

revoke all on table public.gpaway_user_passkey_challenges from public, anon, authenticated;
grant all on table public.gpaway_user_passkey_challenges to service_role;

create table if not exists public.gpaway_user_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null,
  source text not null default 'totp' check (source in ('totp', 'passkey')),
  created_at timestamptz not null default now(),
  used_at timestamptz,
  unique (user_id, code_hash)
);

create index if not exists idx_gpaway_user_recovery_codes_unused
  on public.gpaway_user_recovery_codes (user_id)
  where used_at is null;

alter table public.gpaway_user_recovery_codes enable row level security;

revoke all on table public.gpaway_user_recovery_codes from public, anon, authenticated;
grant all on table public.gpaway_user_recovery_codes to service_role;

create or replace function public.gpaway_lookup_auth_user_by_email(p_email text)
returns table(id uuid, email text)
language sql
stable
security definer
set search_path = ''
as $$
  select u.id, u.email::text
  from auth.users u
  where lower(u.email) = lower(trim(p_email))
  limit 1;
$$;

revoke all on function public.gpaway_lookup_auth_user_by_email(text) from public, anon, authenticated;
grant execute on function public.gpaway_lookup_auth_user_by_email(text) to service_role;
