-- Token balances start at zero. Keep old call counters for historical analytics.
create table public.gpaway_token_limits (
  singleton boolean primary key default true check(singleton),
  free integer not null check(free between 0 and 1000000000),
  plus integer not null check(plus between 0 and 1000000000),
  pro integer not null check(pro between 0 and 1000000000),
  updated_by text, updated_at timestamptz default now()
);
insert into public.gpaway_token_limits(free,plus,pro) values(150000,500000,1500000);
alter table public.gpaway_token_limits enable row level security;
revoke all on public.gpaway_token_limits from public,anon,authenticated;
grant select,update on public.gpaway_token_limits to service_role;
-- Each successful response expires independently. day_key only tracks call analytics.
create table public.gpaway_token_charges (
  request_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  charged_at timestamptz not null default now(),
  tokens integer not null check(tokens > 0)
);
create index gpaway_token_charges_window on public.gpaway_token_charges(user_id,charged_at);
alter table public.gpaway_token_charges enable row level security;
revoke all on public.gpaway_token_charges from public,anon,authenticated;
create function public.gpaway_tokens_24h(uid uuid) returns integer language sql stable set search_path='' as $$
  select coalesce(sum(tokens),0)::integer from public.gpaway_token_charges
    where user_id=uid and charged_at > now()-interval '24 hours';
$$;
revoke all on function public.gpaway_tokens_24h(uuid) from public,anon,authenticated;
grant execute on function public.gpaway_tokens_24h(uuid) to service_role;
alter table public.gpaway_analysis_quotas rename column daily_limit to legacy_call_limit;
alter table public.gpaway_analysis_quotas add column daily_limit integer check(daily_limit between 0 and 1000000000);
-- Preserve disabled accounts and unlimited grants. Positive call overrides have no token equivalent.
update public.gpaway_analysis_quotas set daily_limit=0 where legacy_call_limit=0;

create function public.gpaway_token_default(t text) returns integer language sql stable set search_path='' as $$
  select case t when 'pro' then pro when 'plus' then plus else free end from public.gpaway_token_limits;
$$;
revoke all on function public.gpaway_token_default(text) from public,anon,authenticated;
grant execute on function public.gpaway_token_default(text) to service_role;

drop function public.gpaway_analysis_quota(uuid,text,uuid,text);
create or replace function public.gpaway_analysis_quota(
  p_user uuid,
  p_action text,
  p_request uuid,
  p_tokens integer,
  p_model text default 'flash'
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  today date := (now() at time zone 'Asia/Shanghai')::date;
  entry public.gpaway_analysis_usage%rowtype;
  quota_row public.gpaway_analysis_quotas%rowtype;
  v_sub_tier text := null;
  v_unlimited boolean := false;
  v_limit integer;
  v_used integer := 0;
  v_is_pro boolean := (coalesce(p_model, 'flash') = 'pro');
  result text := 'ok';
begin
  select s.tier into v_sub_tier
    from public.gpaway_subscriptions s
    where s.user_id = p_user and s.expires_at > now();

  select * into quota_row from public.gpaway_analysis_quotas where user_id=p_user;
  v_unlimited := coalesce(quota_row.unlimited,false);
  if not v_unlimited then
    v_limit := coalesce(quota_row.daily_limit,public.gpaway_token_default(v_sub_tier));
  end if;

  if p_action = 'status' then
    select * into entry from public.gpaway_analysis_usage where user_id = p_user;
    v_used := public.gpaway_tokens_24h(p_user);
    return jsonb_build_object(
      'tier', coalesce(v_sub_tier, 'free'),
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

  v_used := public.gpaway_tokens_24h(p_user);
  if p_action = 'reserve' then
    if entry.day_key <> today then
      entry.used := 0;
      entry.pro_used := 0;
      entry.day_key := today;
    end if;
    if not v_unlimited and v_used >= v_limit then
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
      if p_tokens is null or p_tokens <= 0 then raise exception 'Missing token usage'; end if;
      delete from public.gpaway_token_charges where user_id=p_user and charged_at <= now()-interval '24 hours';
      insert into public.gpaway_token_charges(request_id,user_id,tokens) values(p_request,p_user,p_tokens);
      v_used := v_used + p_tokens;
      if v_is_pro then
        entry.pro_used := entry.pro_used + 1;
      else
        entry.used := entry.used + 1;
      end if;
    end if;
    entry.reservation := null;
    entry.expires_at := null;
  end if;

  update public.gpaway_analysis_usage
    set day_key = entry.day_key,
        used = entry.used,
        pro_used = entry.pro_used,
        reservation = entry.reservation,
        expires_at = entry.expires_at
    where user_id = p_user;

  return jsonb_build_object(
    'status', result,
    'tier', coalesce(v_sub_tier, 'free'),
    'unlimited', v_unlimited,
    'limit', v_limit,
    'used', v_used,
    'remaining', case when v_unlimited then null else greatest(0, v_limit - v_used) end
  );
end $function$;
drop function if exists public.gpaway_admin_ai_summary();
create function public.gpaway_admin_ai_summary()
 returns table(
   user_id uuid,
   email text,
   account_created_at timestamp with time zone,
   last_sign_in_at timestamp with time zone,
   has_pro boolean,
   subscription_tier text,
   unlimited boolean,
   daily_limit integer,
   quota_updated_by text,
   quota_updated_at timestamp with time zone,
   quota_note text,
   today_used integer,
   today_calls integer,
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
   first_call_at timestamp with time zone,
   last_call_at timestamp with time zone
 )
 language sql
 stable security definer
 set search_path to ''
as $function$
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
    ((p.user_id is not null) or (s.tier in ('plus', 'pro') and s.expires_at > now())) as has_pro,
    case when s.expires_at > now() then s.tier else 'free' end as subscription_tier,
    coalesce(q.unlimited, false) as unlimited,
    q.daily_limit,
    q.updated_by as quota_updated_by,
    q.updated_at as quota_updated_at,
    q.note as quota_note,
    public.gpaway_tokens_24h(u.id) as today_used,
    case when us.day_key = (select d from today_ref) then us.used + us.pro_used else 0 end as today_calls,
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
  left join public.gpaway_subscriptions s on s.user_id = u.id
  left join public.gpaway_analysis_quotas q on q.user_id = u.id
  left join public.gpaway_analysis_usage us on us.user_id = u.id
  left join agg a on a.user_id = u.id
  where u.deleted_at is null
    and (u.email_confirmed_at is not null or u.last_sign_in_at is not null)
  order by a.last_call_at desc nulls last, coalesce(a.total_calls, 0) desc, u.created_at desc
  limit 500;
$function$;

-- 5. Fast single-user AI summary RPC (uses gpaway_analysis_logs_user_created_idx)
drop function if exists public.gpaway_admin_ai_user_summary(uuid);
create function public.gpaway_admin_ai_user_summary(p_user_id uuid)
 returns table(
   user_id uuid,
   email text,
   account_created_at timestamp with time zone,
   last_sign_in_at timestamp with time zone,
   has_pro boolean,
   subscription_tier text,
   unlimited boolean,
   daily_limit integer,
   quota_updated_by text,
   quota_updated_at timestamp with time zone,
   quota_note text,
   today_used integer,
   today_calls integer,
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
   first_call_at timestamp with time zone,
   last_call_at timestamp with time zone
 )
 language sql
 stable security definer
 set search_path to ''
as $function$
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
    where l.user_id = p_user_id
    group by l.user_id
  )
  select
    u.id as user_id,
    coalesce(u.email::text, '') as email,
    u.created_at as account_created_at,
    u.last_sign_in_at,
    ((p.user_id is not null) or (s.tier in ('plus', 'pro') and s.expires_at > now())) as has_pro,
    case when s.expires_at > now() then s.tier else 'free' end as subscription_tier,
    coalesce(q.unlimited, false) as unlimited,
    q.daily_limit,
    q.updated_by as quota_updated_by,
    q.updated_at as quota_updated_at,
    q.note as quota_note,
    public.gpaway_tokens_24h(u.id) as today_used,
    case when us.day_key = (select d from today_ref) then us.used + us.pro_used else 0 end as today_calls,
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
  left join public.gpaway_subscriptions s on s.user_id = u.id
  left join public.gpaway_analysis_quotas q on q.user_id = u.id
  left join public.gpaway_analysis_usage us on us.user_id = u.id
  left join agg a on a.user_id = u.id
  where u.id = p_user_id and u.deleted_at is null
  limit 1;
$function$;
create or replace function public.gpaway_admin_set_ai_quota(
  p_admin_username text,
  p_user_id uuid,
  p_mode text,
  p_daily_limit integer,
  p_reset_today boolean default false,
  p_note text default null::text
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  today date := (now() at time zone 'Asia/Shanghai')::date;
  v_unlimited boolean;
  v_limit integer;
  v_sub_tier text := null;
  v_default_limit integer;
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
    if p_daily_limit is null or p_daily_limit < 0 or p_daily_limit > 1000000000 then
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

  select s.tier into v_sub_tier
    from public.gpaway_subscriptions s
    where s.user_id = p_user_id and s.expires_at > now();

  v_default_limit := public.gpaway_token_default(v_sub_tier);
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
    perform 1 from public.gpaway_analysis_usage where user_id=p_user_id for update;
    delete from public.gpaway_token_charges where user_id=p_user_id;
  end if;

  v_used := public.gpaway_tokens_24h(p_user_id);
  return jsonb_build_object(
    'ok', true,
    'unlimited', v_unlimited,
    'daily_limit', v_limit,
    'effective_limit', case when v_unlimited then null else coalesce(v_limit, v_default_limit) end,
    'subscription_tier', coalesce(v_sub_tier, 'free'),
    'today_used', v_used,
    'today_remaining', case when v_unlimited then null else greatest(0, coalesce(v_limit, v_default_limit) - v_used) end,
    'updated_at', v_updated_at,
    'updated_by', left(coalesce(p_admin_username, 'admin'), 60),
    'note', v_note
  );
end $function$;
revoke all on function public.gpaway_analysis_quota(uuid, text, uuid, integer, text) from public, anon, authenticated;
grant execute on function public.gpaway_analysis_quota(uuid, text, uuid, integer, text) to service_role;

revoke all on function public.gpaway_admin_ai_summary() from public, anon, authenticated;
grant execute on function public.gpaway_admin_ai_summary() to service_role;

revoke all on function public.gpaway_admin_ai_user_summary(uuid) from public, anon, authenticated;
grant execute on function public.gpaway_admin_ai_user_summary(uuid) to service_role;
