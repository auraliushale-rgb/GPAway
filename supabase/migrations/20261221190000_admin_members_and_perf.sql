-- GPAway: Admin Membership Management Center, membership-aligned dual AI quotas (Flash/Pro), and fast single-user AI summary RPC
-- Run once in Supabase SQL Editor (idempotent / safe to re-run).

-- 1. Optional audit columns on public.gpaway_subscriptions (non-breaking)
alter table public.gpaway_subscriptions
  add column if not exists updated_by text,
  add column if not exists updated_at timestamptz not null default now(),
  add column if not exists note text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'gpaway_subscriptions_note_check'
      and conrelid = 'public.gpaway_subscriptions'::regclass
  ) then
    alter table public.gpaway_subscriptions
      add constraint gpaway_subscriptions_note_check
      check (note is null or length(note) <= 240);
  end if;
end $$;

-- 1b. Separate daily Pro usage counter matching membership plan cards (Free 30/3, Plus 100/15, Pro 300/50)
alter table public.gpaway_analysis_usage
  add column if not exists pro_used integer not null default 0;

-- 2. Performance indexes
create index if not exists idx_gpaway_subscriptions_expires
  on public.gpaway_subscriptions (expires_at);
create index if not exists idx_gpaway_subscription_waitlist_status
  on public.gpaway_subscription_waitlist (status, joined_at desc);

-- 3. Wire active membership tiers into gpaway_analysis_quota with separate Flash & Pro daily buckets
-- Drop legacy 3-arg signature to prevent PostgREST overload ambiguity
drop function if exists public.gpaway_analysis_quota(uuid, text, uuid);

-- Precedence:
--   gpaway_analysis_quotas.unlimited = true -> Flash & Pro unlimited
--   gpaway_analysis_quotas.daily_limit not null -> overrides Flash limit
--   active gpaway_subscriptions: pro = 300 Flash / 50 Pro, plus = 100 Flash / 15 Pro
--   default free: 30 Flash / 3 Pro (auto-planning); gpaway_analysis_pro whitelist grants 50 Pro
create or replace function public.gpaway_analysis_quota(
  p_user uuid,
  p_action text,
  p_request uuid,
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
  v_has_pro_grant boolean := false;
  v_default_limit integer := 30;
  v_pro_limit integer := 3;
  v_unlimited boolean := false;
  v_limit integer := 30;
  v_used integer := 0;
  v_pro_used integer := 0;
  v_is_pro boolean := (coalesce(p_model, 'flash') = 'pro');
  result text := 'ok';
begin
  select s.tier into v_sub_tier
    from public.gpaway_subscriptions s
    where s.user_id = p_user and s.expires_at > now();

  select exists(
    select 1 from public.gpaway_analysis_pro p where p.user_id = p_user
  ) into v_has_pro_grant;

  if v_sub_tier = 'pro' then
    v_default_limit := 300;
    v_pro_limit := 50;
  elsif v_sub_tier = 'plus' then
    v_default_limit := 100;
    v_pro_limit := 15;
  else
    v_default_limit := 30;
    v_pro_limit := case when v_has_pro_grant then 50 else 3 end;
  end if;

  select * into quota_row from public.gpaway_analysis_quotas where user_id = p_user;
  if found then
    v_unlimited := coalesce(quota_row.unlimited, false);
    if v_unlimited then
      v_limit := null;
      v_pro_limit := null;
    else
      v_limit := coalesce(quota_row.daily_limit, v_default_limit);
    end if;
  else
    v_unlimited := false;
    v_limit := v_default_limit;
  end if;

  if p_action = 'status' then
    select * into entry from public.gpaway_analysis_usage where user_id = p_user and day_key = today;
    v_used := coalesce(entry.used, 0);
    v_pro_used := coalesce(entry.pro_used, 0);
    return jsonb_build_object(
      'tier', coalesce(v_sub_tier, 'free'),
      'unlimited', v_unlimited,
      'limit', v_limit,
      'used', v_used,
      'remaining', case when v_unlimited then null else greatest(0, v_limit - v_used) end,
      'proLimit', v_pro_limit,
      'proUsed', v_pro_used,
      'proRemaining', case when v_unlimited then null else greatest(0, v_pro_limit - v_pro_used) end,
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
      entry.used := 0;
      entry.pro_used := 0;
      entry.day_key := today;
      entry.reservation := null;
      entry.expires_at := null;
    end if;
    if not v_unlimited and v_is_pro and entry.pro_used >= v_pro_limit then
      result := 'pro_limit';
    elsif not v_unlimited and not v_is_pro and entry.used >= v_limit then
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

  v_used := case when entry.day_key = today then entry.used else 0 end;
  v_pro_used := case when entry.day_key = today then entry.pro_used else 0 end;
  return jsonb_build_object(
    'status', result,
    'tier', coalesce(v_sub_tier, 'free'),
    'unlimited', v_unlimited,
    'limit', v_limit,
    'used', v_used,
    'remaining', case when v_unlimited then null else greatest(0, v_limit - v_used) end,
    'proLimit', v_pro_limit,
    'proUsed', v_pro_used,
    'proRemaining', case when v_unlimited then null else greatest(0, v_pro_limit - v_pro_used) end
  );
end $function$;

-- 4. Update gpaway_admin_ai_summary to include active subscription_tier, free=30/3, and Pro daily usage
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
   today_remaining integer,
   today_pro_used integer,
   today_pro_remaining integer,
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
    case when us.day_key = (select d from today_ref) then coalesce(us.used, 0) else 0 end as today_used,
    case
      when coalesce(q.unlimited, false) then null
      else greatest(
        0,
        coalesce(
          q.daily_limit,
          case
            when s.expires_at > now() and s.tier = 'pro' then 300
            when s.expires_at > now() and s.tier = 'plus' then 100
            else 30
          end
        ) - (case when us.day_key = (select d from today_ref) then coalesce(us.used, 0) else 0 end)
      )
    end as today_remaining,
    case when us.day_key = (select d from today_ref) then coalesce(us.pro_used, 0) else 0 end as today_pro_used,
    case
      when coalesce(q.unlimited, false) then null
      else greatest(
        0,
        (case
          when s.expires_at > now() and s.tier = 'pro' then 50
          when s.expires_at > now() and s.tier = 'plus' then 15
          when p.user_id is not null then 50
          else 3
        end) - (case when us.day_key = (select d from today_ref) then coalesce(us.pro_used, 0) else 0 end)
      )
    end as today_pro_remaining,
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
   today_remaining integer,
   today_pro_used integer,
   today_pro_remaining integer,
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
    case when us.day_key = (select d from today_ref) then coalesce(us.used, 0) else 0 end as today_used,
    case
      when coalesce(q.unlimited, false) then null
      else greatest(
        0,
        coalesce(
          q.daily_limit,
          case
            when s.expires_at > now() and s.tier = 'pro' then 300
            when s.expires_at > now() and s.tier = 'plus' then 100
            else 30
          end
        ) - (case when us.day_key = (select d from today_ref) then coalesce(us.used, 0) else 0 end)
      )
    end as today_remaining,
    case when us.day_key = (select d from today_ref) then coalesce(us.pro_used, 0) else 0 end as today_pro_used,
    case
      when coalesce(q.unlimited, false) then null
      else greatest(
        0,
        (case
          when s.expires_at > now() and s.tier = 'pro' then 50
          when s.expires_at > now() and s.tier = 'plus' then 15
          when p.user_id is not null then 50
          else 3
        end) - (case when us.day_key = (select d from today_ref) then coalesce(us.pro_used, 0) else 0 end)
      )
    end as today_pro_remaining,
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

-- 6. Admin Membership Management Center RPCs
create or replace function public.gpaway_admin_members_summary()
 returns table(
   user_id uuid,
   email text,
   account_created_at timestamp with time zone,
   last_sign_in_at timestamp with time zone,
   tier text,
   expires_at timestamp with time zone,
   is_permanent boolean,
   updated_by text,
   updated_at timestamp with time zone,
   note text,
   waitlist_tier text,
   waitlist_status text,
   waitlist_joined_at timestamp with time zone,
   monthly_spent_nano_cny bigint
 )
 language sql
 stable security definer
 set search_path to ''
as $function$
  with month_ref as (
    select (date_trunc('month', now() at time zone 'Asia/Shanghai') at time zone 'Asia/Shanghai') as start_at
  ),
  spend as (
    select
      l.user_id,
      coalesce(sum(l.cost_nano_cny), 0)::bigint as spent
    from public.gpaway_analysis_logs l
    where l.created_at >= (select start_at from month_ref)
    group by l.user_id
  )
  select
    u.id as user_id,
    coalesce(u.email::text, '') as email,
    u.created_at as account_created_at,
    u.last_sign_in_at,
    case when s.expires_at > now() then s.tier else 'free' end as tier,
    case when s.expires_at > now() then s.expires_at else null end as expires_at,
    coalesce(s.expires_at > now() and s.expires_at >= '2090-01-01T00:00:00Z'::timestamptz, false) as is_permanent,
    case when s.expires_at > now() then s.updated_by else null end as updated_by,
    case when s.expires_at > now() then s.updated_at else null end as updated_at,
    case when s.expires_at > now() then s.note else null end as note,
    w.tier as waitlist_tier,
    w.status as waitlist_status,
    w.joined_at as waitlist_joined_at,
    coalesce(sp.spent, 0)::bigint as monthly_spent_nano_cny
  from auth.users u
  left join public.gpaway_subscriptions s on s.user_id = u.id
  left join public.gpaway_subscription_waitlist w on w.user_id = u.id
  left join spend sp on sp.user_id = u.id
  where u.deleted_at is null
    and (u.email_confirmed_at is not null or u.last_sign_in_at is not null)
  order by
    case
      when s.expires_at > now() and s.tier = 'pro' then 0
      when s.expires_at > now() and s.tier = 'plus' then 1
      when w.status = 'waiting' then 2
      else 3
    end asc,
    u.created_at desc
  limit 500;
$function$;

create or replace function public.gpaway_admin_set_membership(
  p_admin_username text,
  p_user_id uuid,
  p_tier text,
  p_duration_days integer default null,
  p_expires_at timestamp with time zone default null,
  p_permanent boolean default false,
  p_note text default null
)
 returns jsonb
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare
  v_admin text := left(coalesce(nullif(btrim(p_admin_username), ''), 'admin'), 60);
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 240), '');
  v_now timestamptz := now();
  v_expires timestamptz;
begin
  if p_user_id is null or not exists (select 1 from auth.users where id = p_user_id and deleted_at is null) then
    return jsonb_build_object('error', 'missing');
  end if;
  if p_tier not in ('free', 'plus', 'pro') then
    return jsonb_build_object('error', 'invalid');
  end if;

  if p_tier = 'free' then
    delete from public.gpaway_subscriptions where user_id = p_user_id;
    return jsonb_build_object(
      'ok', true,
      'user_id', p_user_id,
      'tier', 'free',
      'expires_at', null,
      'is_permanent', false,
      'updated_by', v_admin,
      'updated_at', v_now,
      'note', v_note
    );
  end if;

  if coalesce(p_permanent, false) then
    v_expires := '2099-12-31T15:59:59Z'::timestamptz;
  elsif p_expires_at is not null then
    if p_expires_at <= v_now then
      return jsonb_build_object('error', 'invalid_expiry');
    end if;
    v_expires := p_expires_at;
  elsif p_duration_days is not null then
    if p_duration_days < 1 or p_duration_days > 36500 then
      return jsonb_build_object('error', 'invalid_duration');
    end if;
    v_expires := v_now + make_interval(days => p_duration_days);
  else
    v_expires := v_now + interval '30 days';
  end if;

  insert into public.gpaway_subscriptions(user_id, tier, expires_at, updated_by, updated_at, note)
  values (p_user_id, p_tier, v_expires, v_admin, v_now, v_note)
  on conflict (user_id) do update set
    tier = excluded.tier,
    expires_at = excluded.expires_at,
    updated_by = excluded.updated_by,
    updated_at = excluded.updated_at,
    note = excluded.note;

  return jsonb_build_object(
    'ok', true,
    'user_id', p_user_id,
    'tier', p_tier,
    'expires_at', v_expires,
    'is_permanent', v_expires >= '2090-01-01T00:00:00Z'::timestamptz,
    'updated_by', v_admin,
    'updated_at', v_now,
    'note', v_note
  );
end $function$;

-- 7. Update gpaway_admin_set_ai_quota so default-mode remaining reflects active subscription tier (30/100/300) and resets both buckets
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
  v_has_pro_grant boolean := false;
  v_default_limit integer := 30;
  v_pro_limit integer := 3;
  v_note text;
  v_used integer := 0;
  v_pro_used integer := 0;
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

  select s.tier into v_sub_tier
    from public.gpaway_subscriptions s
    where s.user_id = p_user_id and s.expires_at > now();

  select exists(
    select 1 from public.gpaway_analysis_pro p where p.user_id = p_user_id
  ) into v_has_pro_grant;

  v_default_limit := case
    when v_sub_tier = 'pro' then 300
    when v_sub_tier = 'plus' then 100
    else 30
  end;

  v_pro_limit := case
    when v_sub_tier = 'pro' then 50
    when v_sub_tier = 'plus' then 15
    when v_has_pro_grant then 50
    else 3
  end;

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
      set used = 0, pro_used = 0, day_key = today, reservation = null, expires_at = null
      where user_id = p_user_id;
  end if;

  select
    case when day_key = today then coalesce(used, 0) else 0 end,
    case when day_key = today then coalesce(pro_used, 0) else 0 end
    into v_used, v_pro_used
    from public.gpaway_analysis_usage
    where user_id = p_user_id;
  v_used := coalesce(v_used, 0);
  v_pro_used := coalesce(v_pro_used, 0);

  return jsonb_build_object(
    'ok', true,
    'unlimited', v_unlimited,
    'daily_limit', v_limit,
    'effective_limit', case when v_unlimited then null else coalesce(v_limit, v_default_limit) end,
    'subscription_tier', coalesce(v_sub_tier, 'free'),
    'today_used', v_used,
    'today_remaining', case when v_unlimited then null else greatest(0, coalesce(v_limit, v_default_limit) - v_used) end,
    'today_pro_used', v_pro_used,
    'today_pro_remaining', case when v_unlimited then null else greatest(0, v_pro_limit - v_pro_used) end,
    'updated_at', v_updated_at,
    'updated_by', left(coalesce(p_admin_username, 'admin'), 60),
    'note', v_note
  );
end $function$;

-- 8. Lock down all RPC privileges strictly to service_role
revoke all on function public.gpaway_analysis_quota(uuid, text, uuid, text) from public, anon, authenticated;
grant execute on function public.gpaway_analysis_quota(uuid, text, uuid, text) to service_role;

revoke all on function public.gpaway_admin_ai_summary() from public, anon, authenticated;
grant execute on function public.gpaway_admin_ai_summary() to service_role;

revoke all on function public.gpaway_admin_ai_user_summary(uuid) from public, anon, authenticated;
grant execute on function public.gpaway_admin_ai_user_summary(uuid) to service_role;

revoke all on function public.gpaway_admin_members_summary() from public, anon, authenticated;
grant execute on function public.gpaway_admin_members_summary() to service_role;

revoke all on function public.gpaway_admin_set_membership(text, uuid, text, integer, timestamptz, boolean, text) from public, anon, authenticated;
grant execute on function public.gpaway_admin_set_membership(text, uuid, text, integer, timestamptz, boolean, text) to service_role;

revoke all on function public.gpaway_admin_set_ai_quota(text, uuid, text, integer, boolean, text) from public, anon, authenticated;
grant execute on function public.gpaway_admin_set_ai_quota(text, uuid, text, integer, boolean, text) to service_role;
