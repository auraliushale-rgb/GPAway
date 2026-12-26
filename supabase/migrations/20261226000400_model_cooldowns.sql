begin;
create table public.gpaway_ai_model_cooldowns (
  slug text primary key,
  status integer not null check(status in (401,403,404,429,502,503,504)),
  retry_at timestamptz not null
);
alter table public.gpaway_ai_model_cooldowns enable row level security;
revoke all on public.gpaway_ai_model_cooldowns from public,anon,authenticated;
grant select,insert,update,delete on public.gpaway_ai_model_cooldowns to service_role;
-- Authorization failures stay suppressed until a successful configured-model check.
insert into public.gpaway_ai_model_cooldowns(slug,status,retry_at)
values ('scnet:GLM-5.4',401,'infinity'),('scnet:Kimi-K3.1-Pro',401,'infinity');
commit;
