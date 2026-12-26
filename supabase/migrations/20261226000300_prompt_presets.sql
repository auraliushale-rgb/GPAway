begin;
create table public.gpaway_ai_prompt_presets(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  position smallint not null check(position between 0 and 4),
  title text not null check(length(title)<=40),
  prompt text not null check(length(prompt)<=500),
  hidden boolean not null default false,
  unique(user_id,position)
);
alter table public.gpaway_ai_prompt_presets enable row level security;
revoke all on public.gpaway_ai_prompt_presets from public,anon,authenticated;
grant select,insert,update,delete on public.gpaway_ai_prompt_presets to service_role;
revoke execute on function public.gpaway_archive_search(uuid,text,integer) from service_role;
commit;
