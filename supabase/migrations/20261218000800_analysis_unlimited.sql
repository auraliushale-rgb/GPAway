-- Grants attach to verified account IDs, never to a client-supplied email.
create table if not exists public.gpaway_analysis_unlimited (
 user_id uuid primary key references auth.users(id) on delete cascade
);
alter table public.gpaway_analysis_unlimited enable row level security;
revoke all on public.gpaway_analysis_unlimited from public, anon, authenticated, service_role;

create or replace function public.gpaway_analysis_quota(p_user uuid,p_action text,p_request uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 today date := (now() at time zone 'Asia/Shanghai')::date;
 entry public.gpaway_analysis_usage%rowtype;
 exempt boolean := exists(select 1 from public.gpaway_analysis_unlimited where user_id=p_user);
 result text := 'ok';
begin
 if p_action='status' then
   select * into entry from public.gpaway_analysis_usage where user_id=p_user and day_key=today;
   return jsonb_build_object('unlimited',exempt,'remaining',case when exempt then 5 else 5-coalesce(entry.used,0) end,'busy',coalesce(entry.expires_at>now(),false));
 end if;
 if p_request is null or p_action not in ('reserve','finish','cancel') then raise exception 'Invalid action'; end if;
 insert into public.gpaway_analysis_usage(user_id,day_key) values(p_user,today) on conflict do nothing;
 select * into strict entry from public.gpaway_analysis_usage where user_id=p_user for update;
 if p_action='reserve' then
   if entry.day_key<>today then
     entry.used:=0; entry.day_key:=today; entry.reservation:=null; entry.expires_at:=null;
   end if;
   if not exempt and entry.used >= 5 then result:='limit';
   elsif entry.expires_at>now() then result:='busy';
   else entry.reservation:=p_request; entry.expires_at:=now()+interval '90 seconds';
   end if;
 elsif entry.reservation is distinct from p_request then result:='expired';
 else
   if p_action='finish' and not exempt then entry.used:=least(5,entry.used+1); end if;
   entry.reservation:=null; entry.expires_at:=null;
 end if;
 update public.gpaway_analysis_usage set day_key=entry.day_key,used=entry.used,
   reservation=entry.reservation,expires_at=entry.expires_at where user_id=p_user;
 return jsonb_build_object('status',result,'unlimited',exempt,'remaining',case when not exempt and entry.day_key=today then 5-entry.used else 5 end);
end $$;
revoke all on function public.gpaway_analysis_quota(uuid,text,uuid) from public,anon,authenticated;
grant execute on function public.gpaway_analysis_quota(uuid,text,uuid) to service_role;
