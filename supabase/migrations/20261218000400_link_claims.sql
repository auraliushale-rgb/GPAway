create table if not exists public.gpaway_link_claims (
 digest text primary key, used_at timestamptz not null default now()
);
alter table public.gpaway_link_claims enable row level security;
revoke all on public.gpaway_link_claims from public,anon,authenticated;
grant select,insert,delete on public.gpaway_link_claims to service_role;
