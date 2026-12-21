-- GPAway Admin: Passkey + TOTP dual-factor auth, single-use passkey enrollment, and offline recovery codes
-- Idempotent / safe to re-run in Supabase SQL Editor.

-- 1. Add enrollment / lockdown state columns to public.gpaway_admins
alter table public.gpaway_admins
  add column if not exists auth_mode text not null default 'enrolling',
  add column if not exists passkey_setup_allowed boolean not null default true;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'gpaway_admins_auth_mode_check'
      and conrelid = 'public.gpaway_admins'::regclass
  ) then
    alter table public.gpaway_admins
      add constraint gpaway_admins_auth_mode_check
      check (auth_mode in ('enrolling', 'locked'));
  end if;
end $$;

-- 2. Registered WebAuthn Passkeys for administrators
create table if not exists public.gpaway_admin_passkeys (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.gpaway_admins(id) on delete cascade,
  credential_id text not null unique,
  public_key_spki text not null,
  algorithm integer not null,
  sign_count bigint not null default 0,
  transports jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  revoked_at timestamptz
);

create index if not exists idx_gpaway_admin_passkeys_admin_active
  on public.gpaway_admin_passkeys (admin_id, revoked_at);

-- 3. Ephemeral WebAuthn / 2FA stage / recovery challenges (stores SHA-256 hash only)
create table if not exists public.gpaway_admin_auth_challenges (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.gpaway_admins(id) on delete cascade,
  kind text not null check (kind in ('passkey_reg', 'passkey_auth', 'totp_stage', 'recovery_stage')),
  challenge_hash text not null unique,
  payload jsonb not null default '{}'::jsonb,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_gpaway_admin_auth_challenges_lookup
  on public.gpaway_admin_auth_challenges (admin_id, kind, expires_at);

-- 4. Offline single-use recovery codes (stores HMAC-SHA256 hash only)
create table if not exists public.gpaway_admin_recovery_codes (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid not null references public.gpaway_admins(id) on delete cascade,
  code_hash text not null unique,
  created_at timestamptz not null default now(),
  used_at timestamptz
);

create index if not exists idx_gpaway_admin_recovery_codes_unused
  on public.gpaway_admin_recovery_codes (admin_id, used_at);

-- 5. Strict service_role-only RLS & privileges (zero anon/authenticated access)
alter table public.gpaway_admin_passkeys enable row level security;
alter table public.gpaway_admin_auth_challenges enable row level security;
alter table public.gpaway_admin_recovery_codes enable row level security;

revoke all on table public.gpaway_admin_passkeys from public, anon, authenticated;
grant select, insert, update, delete on table public.gpaway_admin_passkeys to service_role;

revoke all on table public.gpaway_admin_auth_challenges from public, anon, authenticated;
grant select, insert, update, delete on table public.gpaway_admin_auth_challenges to service_role;

revoke all on table public.gpaway_admin_recovery_codes from public, anon, authenticated;
grant select, insert, update, delete on table public.gpaway_admin_recovery_codes to service_role;

-- 6. Ensure existing admin starts in Phase 1 enrollment mode with one-time passkey grant (never unlocks a locked admin)
update public.gpaway_admins
  set auth_mode = 'enrolling',
      passkey_setup_allowed = true
  where auth_mode is distinct from 'locked';
