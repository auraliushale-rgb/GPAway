create table if not exists public.gpaway_analysis_pro (
  user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.gpaway_analysis_pro enable row level security;
revoke all on public.gpaway_analysis_pro from public, anon, authenticated, service_role;
grant select on public.gpaway_analysis_pro to service_role;
