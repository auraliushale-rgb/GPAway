create table public.gpaway_ai_quality (
 id uuid primary key default gen_random_uuid(),
 created_at timestamptz not null default now(),
 kind text not null check(kind in ('planning','progress','privacy','web','scan','course')),
 rule text not null check(rule in ('model','notice','boundary','injection','unknown','citation','invalid','missing','timeout','filtered','error','limit','busy','funds','unavailable')),
 model text not null check(model in ('local','flash','pro')),
 latency_ms int not null, remaining int, unlimited boolean not null,
 fallback boolean not null, failed boolean not null,
 tokens int not null, voted boolean not null default false, approved boolean
);
create index on public.gpaway_ai_quality(created_at);
create index on public.gpaway_ai_quality(kind) where voted;
alter table public.gpaway_ai_quality enable row level security;
revoke all on public.gpaway_ai_quality from public,anon,authenticated;
grant select,insert,update(voted,approved) on public.gpaway_ai_quality to service_role;
create function public.gpaway_ai_week() returns jsonb language sql stable security invoker set search_path='' as $$
 with recent as (select * from public.gpaway_ai_quality where created_at>=now()-interval '7 days'),
 stats as (select model,count(*) calls,count(*) filter(where fallback) fallbacks,count(*) filter(where failed) failures,
 percentile_disc(0.5) within group(order by latency_ms) p50,
 percentile_disc(0.95) within group(order by latency_ms) p95,
 percentile_disc(0.5) within group(order by tokens) tokens50,
 percentile_disc(0.95) within group(order by tokens) tokens95,
 sum(tokens) tokens from recent group by model),
 pool as (select kind,count(*) filter(where approved is null) pending,bool_or(approved) accepted,
 max(created_at) filter(where approved is null) cutoff from public.gpaway_ai_quality where voted group by kind)
 select jsonb_build_object('stats',(select jsonb_agg(stats) from stats),'pool',(select jsonb_agg(pool) from pool),
 'rules',(select jsonb_object_agg(rule,n) from (select rule,count(*) n from recent group by rule) r))
$$;
revoke all on function public.gpaway_ai_week() from public,anon,authenticated;
grant execute on function public.gpaway_ai_week() to service_role;
