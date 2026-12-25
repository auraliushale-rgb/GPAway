-- Tier-gated customizable AI quick prompts (Free: 0, Plus: 10, Pro: unlimited)
create table if not exists public.gpaway_ai_shortcuts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 1 and 60),
  prompt text not null check (char_length(trim(prompt)) between 1 and 500),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_gpaway_ai_shortcuts_user_order
  on public.gpaway_ai_shortcuts (user_id, sort_order, created_at);

alter table public.gpaway_ai_shortcuts enable row level security;

drop policy if exists gpaway_ai_shortcuts_select_own on public.gpaway_ai_shortcuts;
create policy gpaway_ai_shortcuts_select_own
  on public.gpaway_ai_shortcuts for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists gpaway_ai_shortcuts_insert_own on public.gpaway_ai_shortcuts;
create policy gpaway_ai_shortcuts_insert_own
  on public.gpaway_ai_shortcuts for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists gpaway_ai_shortcuts_update_own on public.gpaway_ai_shortcuts;
create policy gpaway_ai_shortcuts_update_own
  on public.gpaway_ai_shortcuts for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists gpaway_ai_shortcuts_delete_own on public.gpaway_ai_shortcuts;
create policy gpaway_ai_shortcuts_delete_own
  on public.gpaway_ai_shortcuts for delete
  to authenticated
  using ((select auth.uid()) = user_id);
