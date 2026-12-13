begin;

create table public.gpaway_account_state (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  revision bigint not null default 1 check (revision > 0),
  updated_at timestamptz not null default now(),
  state jsonb not null check (
    jsonb_typeof(state) = 'object' and octet_length(state::text) <= 524288
  )
);

alter table public.gpaway_account_state enable row level security;
revoke all on public.gpaway_account_state from public, anon, authenticated;
grant select on public.gpaway_account_state to authenticated;
grant insert (user_id, state) on public.gpaway_account_state to authenticated;
grant update (state) on public.gpaway_account_state to authenticated;

create policy "Read own GPAway state" on public.gpaway_account_state
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "Create own GPAway state" on public.gpaway_account_state
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "Update own GPAway state" on public.gpaway_account_state
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create function public.gpaway_bump_account_state_revision()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.revision := old.revision + 1;
  new.updated_at := now();
  return new;
end;
$$;

revoke execute on function public.gpaway_bump_account_state_revision() from public, anon, authenticated;

create trigger gpaway_account_state_revision
before update on public.gpaway_account_state
for each row execute function public.gpaway_bump_account_state_revision();

commit;
