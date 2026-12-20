-- Per-account AI quota overrides, call/token telemetry logs, and admin AI management RPCs.

alter table public.gpaway_analysis_usage
  drop constraint if exists gpaway_analysis_usage_used_check;
alter table public.gpaway_analysis_usage
  add constraint gpaway_analysis_usage_used_check check (used >= 0);

create table if not exists public.gpaway_analysis_quotas (
  user_id uuid primary key references auth.users(id) on delete cascade,
  unlimited boolean not null default false,
  daily_limit integer check (daily_limit is null or (daily_limit >= 0 and daily_limit <= 100000)),
  updated_by text,
  updated_at timestamptz not null default now(),
  note text check (note is null or length(note) <= 240)
);
alter table public.gpaway_analysis_quotas enable row level security;
revoke all on public.gpaway_analysis_quotas from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.gpaway_analysis_quotas to service_role;

create table if not exists public.gpaway_analysis_logs (
  id bigint generated always as identity primary key,
  request_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  model text not null,
  effort text not null default 'off',
  online boolean not null default false,
  has_scan boolean not null default false,
  status text not null check (status in ('ok', 'notice', 'filtered', 'timeout', 'funds', 'error')),
  prompt_tokens integer not null default 0 check (prompt_tokens >= 0),
  completion_tokens integer not null default 0 check (completion_tokens >= 0),
  reasoning_tokens integer not null default 0 check (reasoning_tokens >= 0),
  cache_hit_tokens integer not null default 0 check (cache_hit_tokens >= 0),
  total_tokens integer not null default 0 check (total_tokens >= 0),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  created_at timestamptz not null default now()
);
alter table public.gpaway_analysis_logs enable row level security;
revoke all on public.gpaway_analysis_logs from public, anon, authenticated, service_role;
grant select, insert on public.gpaway_analysis_logs to service_role;
grant usage, select on sequence public.gpaway_analysis_logs_id_seq to service_role;

create index if not exists gpaway_analysis_logs_user_created_idx
  on public.gpaway_analysis_logs (user_id, created_at desc);
create index if not exists gpaway_analysis_logs_created_idx
  on public.gpaway_analysis_logs (created_at desc);

create or replace function public.gpaway_analysis_quota(p_user uuid, p_action text, p_request uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Shanghai')::date;
  entry public.gpaway_analysis_usage%rowtype;
  quota_row public.gpaway_analysis_quotas%rowtype;
  v_unlimited boolean := false;
  v_limit integer := 5;
  v_used integer := 0;
  result text := 'ok';
begin
  select * into quota_row from public.gpaway_analysis_quotas where user_id = p_user;
  if found then
    v_unlimited := coalesce(quota_row.unlimited, false);
    v_limit := case when v_unlimited then null else coalesce(quota_row.daily_limit, 5) end;
  end if;

  if p_action = 'status' then
    select * into entry from public.gpaway_analysis_usage where user_id = p_user and day_key = today;
    v_used := coalesce(entry.used, 0);
    return jsonb_build_object(
      'unlimited', v_unlimited,
      'limit', v_limit,
      'used', v_used,
      'remaining', case when v_unlimited then null else greatest(0, v_limit - v_used) end,
      'busy', coalesce(entry.expires_at > now(), false)
    );
  end if;

  if p_request is null or p_action not in ('reserve', 'finish', 'cancel') then
    raise exception 'Invalid action';
  end if;

  insert into public.gpaway_analysis_usage(user_id, day_key) values (p_user, today) on conflict do nothing;
  select * into strict entry from public.gpaway_analysis_usage where user_id = p_user for update;

  if p_action = 'reserve' then
    if entry.day_key <> today then
      entry.used := 0; entry.day_key := today; entry.reservation := null; entry.expires_at := null;
    end if;
    if not v_unlimited and entry.used >= v_limit then
      result := 'limit';
    elsif entry.expires_at > now() then
      result := 'busy';
    else
      entry.reservation := p_request;
      entry.expires_at := now() + interval '90 seconds';
    end if;
  elsif entry.reservation is distinct from p_request or entry.expires_at <= now() then
    result := 'expired';
  else
    if p_action = 'finish' then
      entry.used := entry.used + 1;
    end if;
    entry.reservation := null;
    entry.expires_at := null;
  end if;

  update public.gpaway_analysis_usage
    set day_key = entry.day_key, used = entry.used,
        reservation = entry.reservation, expires_at = entry.expires_at
    where user_id = p_user;

  v_used := case when entry.day_key = today then entry.used else 0 end;
  return jsonb_build_object(
    'status', result,
    'unlimited', v_unlimited,
    'limit', v_limit,
    'used', v_used,
    'remaining', case when v_unlimited then null else greatest(0, v_limit - v_used) end
  );
end $$;
revoke all on function public.gpaway_analysis_quota(uuid, text, uuid) from public, anon, authenticated;
grant execute on function public.gpaway_analysis_quota(uuid, text, uuid) to service_role;

create or replace function public.gpaway_admin_ai_summary()
returns table (
  user_id uuid,
  email text,
  account_created_at timestamptz,
  last_sign_in_at timestamptz,
  has_pro boolean,
  unlimited boolean,
  daily_limit integer,
  quota_updated_by text,
  quota_updated_at timestamptz,
  quota_note text,
  today_used integer,
  today_remaining integer,
  total_calls bigint,
  success_calls bigint,
  error_calls bigint,
  flash_calls bigint,
  pro_calls bigint,
  prompt_tokens bigint,
  completion_tokens bigint,
  reasoning_tokens bigint,
  cache_hit_tokens bigint,
  total_tokens bigint,
  first_call_at timestamptz,
  last_call_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  with today_ref as (
    select (now() at time zone 'Asia/Shanghai')::date as d
  ),
  agg as (
    select
      l.user_id,
      count(*)::bigint as total_calls,
      count(*) filter (where l.status = 'ok')::bigint as success_calls,
      count(*) filter (where l.status <> 'ok')::bigint as error_calls,
      count(*) filter (where l.model = 'deepseek-flash')::bigint as flash_calls,
      count(*) filter (where l.model = 'deepseek-v4-pro')::bigint as pro_calls,
      coalesce(sum(l.prompt_tokens), 0)::bigint as prompt_tokens,
      coalesce(sum(l.completion_tokens), 0)::bigint as completion_tokens,
      coalesce(sum(l.reasoning_tokens), 0)::bigint as reasoning_tokens,
      coalesce(sum(l.cache_hit_tokens), 0)::bigint as cache_hit_tokens,
      coalesce(sum(l.total_tokens), 0)::bigint as total_tokens,
      min(l.created_at) as first_call_at,
      max(l.created_at) as last_call_at
    from public.gpaway_analysis_logs l
    group by l.user_id
  )
  select
    u.id as user_id,
    coalesce(u.email::text, '') as email,
    u.created_at as account_created_at,
    u.last_sign_in_at,
    (p.user_id is not null) as has_pro,
    coalesce(q.unlimited, false) as unlimited,
    q.daily_limit,
    q.updated_by as quota_updated_by,
    q.updated_at as quota_updated_at,
    q.note as quota_note,
    case when us.day_key = (select d from today_ref) then coalesce(us.used, 0) else 0 end as today_used,
    case
      when coalesce(q.unlimited, false) then null
      else greatest(0, coalesce(q.daily_limit, 5) - (case when us.day_key = (select d from today_ref) then coalesce(us.used, 0) else 0 end))
    end as today_remaining,
    coalesce(a.total_calls, 0) as total_calls,
    coalesce(a.success_calls, 0) as success_calls,
    coalesce(a.error_calls, 0) as error_calls,
    coalesce(a.flash_calls, 0) as flash_calls,
    coalesce(a.pro_calls, 0) as pro_calls,
    coalesce(a.prompt_tokens, 0) as prompt_tokens,
    coalesce(a.completion_tokens, 0) as completion_tokens,
    coalesce(a.reasoning_tokens, 0) as reasoning_tokens,
    coalesce(a.cache_hit_tokens, 0) as cache_hit_tokens,
    coalesce(a.total_tokens, 0) as total_tokens,
    a.first_call_at,
    a.last_call_at
  from auth.users u
  left join public.gpaway_analysis_pro p on p.user_id = u.id
  left join public.gpaway_analysis_quotas q on q.user_id = u.id
  left join public.gpaway_analysis_usage us on us.user_id = u.id
  left join agg a on a.user_id = u.id
  where u.deleted_at is null
    and (u.email_confirmed_at is not null or u.last_sign_in_at is not null)
  order by a.last_call_at desc nulls last, coalesce(a.total_calls, 0) desc, u.created_at desc
  limit 500;
$$;
revoke all on function public.gpaway_admin_ai_summary() from public, anon, authenticated;
grant execute on function public.gpaway_admin_ai_summary() to service_role;

create or replace function public.gpaway_admin_ai_user_logs(p_user_id uuid, p_limit integer default 100)
returns table (
  id bigint,
  request_id uuid,
  model text,
  effort text,
  online boolean,
  has_scan boolean,
  status text,
  prompt_tokens integer,
  completion_tokens integer,
  reasoning_tokens integer,
  cache_hit_tokens integer,
  total_tokens integer,
  latency_ms integer,
  created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select
    l.id, l.request_id, l.model, l.effort, l.online, l.has_scan, l.status,
    l.prompt_tokens, l.completion_tokens, l.reasoning_tokens, l.cache_hit_tokens,
    l.total_tokens, l.latency_ms, l.created_at
  from public.gpaway_analysis_logs l
  where l.user_id = p_user_id
  order by l.created_at desc, l.id desc
  limit least(greatest(coalesce(p_limit, 100), 1), 200);
$$;
revoke all on function public.gpaway_admin_ai_user_logs(uuid, integer) from public, anon, authenticated;
grant execute on function public.gpaway_admin_ai_user_logs(uuid, integer) to service_role;

create or replace function public.gpaway_admin_ai_recent_logs(p_limit integer default 50)
returns table (
  id bigint,
  request_id uuid,
  user_id uuid,
  email text,
  model text,
  effort text,
  online boolean,
  has_scan boolean,
  status text,
  prompt_tokens integer,
  completion_tokens integer,
  reasoning_tokens integer,
  cache_hit_tokens integer,
  total_tokens integer,
  latency_ms integer,
  created_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  select
    l.id, l.request_id, l.user_id, coalesce(u.email::text, '') as email,
    l.model, l.effort, l.online, l.has_scan, l.status,
    l.prompt_tokens, l.completion_tokens, l.reasoning_tokens, l.cache_hit_tokens,
    l.total_tokens, l.latency_ms, l.created_at
  from public.gpaway_analysis_logs l
  left join auth.users u on u.id = l.user_id
  order by l.created_at desc, l.id desc
  limit least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
revoke all on function public.gpaway_admin_ai_recent_logs(integer) from public, anon, authenticated;
grant execute on function public.gpaway_admin_ai_recent_logs(integer) to service_role;

create or replace function public.gpaway_admin_set_ai_quota(
  p_admin_username text,
  p_user_id uuid,
  p_mode text,
  p_daily_limit integer,
  p_reset_today boolean default false,
  p_note text default null
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  today date := (now() at time zone 'Asia/Shanghai')::date;
  v_unlimited boolean;
  v_limit integer;
  v_note text;
  v_used integer := 0;
  v_updated_at timestamptz := now();
begin
  if p_user_id is null or not exists (select 1 from auth.users where id = p_user_id and deleted_at is null) then
    return jsonb_build_object('error', 'missing');
  end if;
  if p_mode not in ('default', 'custom', 'unlimited') then
    return jsonb_build_object('error', 'invalid');
  end if;
  if p_mode = 'custom' then
    if p_daily_limit is null or p_daily_limit < 0 or p_daily_limit > 100000 then
      return jsonb_build_object('error', 'invalid');
    end if;
    v_unlimited := false;
    v_limit := p_daily_limit;
  elsif p_mode = 'unlimited' then
    v_unlimited := true;
    v_limit := null;
  else
    v_unlimited := false;
    v_limit := null;
  end if;

  v_note := nullif(left(btrim(coalesce(p_note, '')), 240), '');

  insert into public.gpaway_analysis_quotas(user_id, unlimited, daily_limit, updated_by, updated_at, note)
  values (p_user_id, v_unlimited, v_limit, left(coalesce(p_admin_username, 'admin'), 60), v_updated_at, v_note)
  on conflict (user_id) do update set
    unlimited = excluded.unlimited,
    daily_limit = excluded.daily_limit,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at,
    note = excluded.note;

  if coalesce(p_reset_today, false) then
    update public.gpaway_analysis_usage
      set used = 0, day_key = today, reservation = null, expires_at = null
      where user_id = p_user_id;
  end if;

  select case when day_key = today then coalesce(used, 0) else 0 end
    into v_used
    from public.gpaway_analysis_usage
    where user_id = p_user_id;
  v_used := coalesce(v_used, 0);

  return jsonb_build_object(
    'ok', true,
    'unlimited', v_unlimited,
    'daily_limit', v_limit,
    'today_used', v_used,
    'today_remaining', case when v_unlimited then null else greatest(0, coalesce(v_limit, 5) - v_used) end,
    'updated_at', v_updated_at,
    'updated_by', left(coalesce(p_admin_username, 'admin'), 60),
    'note', v_note
  );
end $$;
revoke all on function public.gpaway_admin_set_ai_quota(text, uuid, text, integer, boolean, text) from public, anon, authenticated;
grant execute on function public.gpaway_admin_set_ai_quota(text, uuid, text, integer, boolean, text) to service_role;