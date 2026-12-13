create table public.gpaway_privacy_login_log (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  login_at timestamptz not null,
  user_agent text,
  ip_address inet,
  city text
);

create index gpaway_privacy_login_log_user_time_idx
  on public.gpaway_privacy_login_log (user_id, login_at desc);

alter table public.gpaway_privacy_login_log enable row level security;
revoke all on public.gpaway_privacy_login_log from public, anon, authenticated;

create function public.gpaway_read_login_log(
  account_id uuid,
  current_session_id uuid,
  observed_ip inet,
  observed_city text
) returns table (login_at timestamptz, user_agent text, ip_address text, city text)
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from auth.sessions s
    where s.id = current_session_id and s.user_id = account_id
  ) then
    return;
  end if;

  insert into public.gpaway_privacy_login_log as log
    (session_id, user_id, login_at, user_agent, ip_address, city)
  select s.id, s.user_id, s.created_at, pg_catalog.left(s.user_agent, 1024), s.ip,
    case when s.ip = observed_ip then pg_catalog.left(observed_city, 120) end
  from auth.sessions s
  where s.id = current_session_id and s.user_id = account_id
  on conflict (session_id) do update
    set city = excluded.city
    where log.city is null and excluded.city is not null and log.user_id = account_id;

  return query
  select l.login_at, l.user_agent, pg_catalog.host(l.ip_address), l.city
  from public.gpaway_privacy_login_log l
  where l.user_id = account_id
  order by l.login_at desc, l.session_id
  limit 50;
end;
$$;

revoke all on function public.gpaway_read_login_log(uuid, uuid, inet, text) from public, anon, authenticated;
grant execute on function public.gpaway_read_login_log(uuid, uuid, inet, text) to service_role;
