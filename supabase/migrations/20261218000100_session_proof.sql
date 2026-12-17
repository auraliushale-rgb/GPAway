create table if not exists public.gpaway_session_proofs (
 session_id uuid primary key references auth.sessions(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 verified_at timestamptz not null default now()
);
alter table public.gpaway_session_proofs enable row level security;
revoke all on public.gpaway_session_proofs from public,anon,authenticated;
grant select,insert,update,delete on public.gpaway_session_proofs to service_role;
create or replace function public.gpaway_session_allowed()
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from auth.sessions s where s.id=(auth.jwt()->>'session_id')::uuid
   and s.user_id=auth.uid() and (s.not_after is null or s.not_after>now())
   and (not exists(select 1 from public.gpaway_user_totp t where t.user_id=s.user_id and t.enabled)
     or exists(select 1 from public.gpaway_session_proofs p where p.user_id=s.user_id and p.session_id=s.id
                and p.verified_at > now()-interval '24 hours')))
$$;
revoke all on function public.gpaway_session_allowed() from public,anon;
grant execute on function public.gpaway_session_allowed() to authenticated;
do $$ declare rel text;
begin
 foreach rel in array array['gpaway_account_state','gpaway_agreement_consents','gpaway_export_requests','gpaway_appeals'] loop
  execute format('drop policy if exists session_gate on public.%I',rel);
  execute format('create policy session_gate on public.%I as restrictive for all to authenticated using ((select public.gpaway_session_allowed())) with check ((select public.gpaway_session_allowed()))',rel);
 end loop;
end $$;
