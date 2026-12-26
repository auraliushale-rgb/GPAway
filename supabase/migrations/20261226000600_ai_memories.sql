begin;
create table if not exists public.gpaway_ai_memories (
  user_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  summary text not null default '' check (char_length(summary) <= 2000),
  consent_version text,
  enabled_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.gpaway_ai_memories enable row level security;
revoke all on public.gpaway_ai_memories from public, anon, authenticated;
grant select, insert, update, delete on public.gpaway_ai_memories to service_role;
commit;