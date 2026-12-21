-- Waitlist membership never grants entitlements. Only a future billing service
-- can populate subscriptions. Email is resolved from auth.users at send time.
create table public.gpaway_subscription_waitlist (
 user_id uuid primary key references auth.users(id) on delete cascade,
 tier text not null check(tier in ('plus','pro')),
 language text not null check(language in ('zh','zh-Hant','en')),
 joined_at timestamptz not null default now(),
 status text not null default 'waiting' check(status in ('waiting','notified','cancelled'))
);
create table public.gpaway_subscriptions (
 user_id uuid primary key references auth.users(id) on delete cascade,
 tier text not null check(tier in ('plus','pro')),
 expires_at timestamptz not null
);
alter table public.gpaway_subscription_waitlist enable row level security;
alter table public.gpaway_subscriptions enable row level security;
revoke all on public.gpaway_subscription_waitlist,public.gpaway_subscriptions from public,anon,authenticated,service_role;
grant select on public.gpaway_subscription_waitlist,public.gpaway_subscriptions to service_role;
create function public.gpaway_subscription_state(p_user uuid,p_action text,p_tier text,p_language text)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended(p_user::text, 41));
 if p_action='join' then
   insert into public.gpaway_subscription_waitlist as w(user_id,tier,language)
   values(p_user,p_tier,p_language)
   on conflict(user_id) do update set tier=excluded.tier,language=excluded.language,
    joined_at=clock_timestamp(),status='waiting'
   where w.tier<>excluded.tier or w.status<>'waiting';
 elsif p_action='cancel' then
   update public.gpaway_subscription_waitlist set status='cancelled'
   where user_id=p_user and status='waiting';
 elsif p_action<>'status' then raise exception 'Invalid action';
 end if;
 return jsonb_build_object('waitlist',(select to_jsonb(r) from
  (select tier,language,joined_at,status from public.gpaway_subscription_waitlist where user_id=p_user) r),
  'current',coalesce((select tier from public.gpaway_subscriptions where user_id=p_user and expires_at>now()),'free'));
end $$;
revoke all on function public.gpaway_subscription_state(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.gpaway_subscription_state(uuid,text,text,text) to service_role;

alter table public.gpaway_analysis_logs add column cost_nano_cny bigint not null default 0 check(cost_nano_cny>=0);
create function public.gpaway_monthly_usage(p_user uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('tier',s.tier,'spent',(
   select coalesce(sum(cost_nano_cny),0) from public.gpaway_analysis_logs
   where user_id=p_user and created_at >= date_trunc('month',now(),'Asia/Shanghai')))
 from public.gpaway_subscriptions s where s.user_id=p_user and expires_at>now()
$$;
revoke all on function public.gpaway_monthly_usage(uuid) from public,anon,authenticated;
grant execute on function public.gpaway_monthly_usage(uuid) to service_role;
