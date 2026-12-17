-- Must precede 20261211125500 on an empty project.
create table if not exists public.gpaway_user_totp (
 user_id uuid primary key references auth.users(id) on delete cascade,
 enabled boolean not null default false, totp_secrets jsonb not null default '[]',
 pending_secret text, pending_label text, pending_expires_at timestamptz,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
alter table public.gpaway_admins
 add column if not exists totp_secret text,
 add column if not exists totp_secrets jsonb not null default '[]',
 add column if not exists totp_enabled boolean not null default false,
 add column if not exists totp_last_step bigint,
 add column if not exists totp_pending_secret text,
 add column if not exists totp_pending_expires_at timestamptz;
alter table public.gpaway_user_totp enable row level security;
alter table public.gpaway_admins enable row level security;
revoke all on public.gpaway_user_totp, public.gpaway_admins from public, anon, authenticated;
grant select,insert,update,delete on public.gpaway_user_totp to service_role;
grant select,insert,update on public.gpaway_admins to service_role;
