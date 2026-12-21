alter table public.gpaway_user_passkeys
  add column if not exists enabled boolean not null default true;
