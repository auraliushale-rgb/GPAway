alter table public.gpaway_admin_sessions add column if not exists last_seen_at timestamptz not null default now();
grant update(last_seen_at) on public.gpaway_admin_sessions to service_role;
create or replace function public.gpaway_reserve_attempt(p_key text)
returns integer language plpgsql security definer set search_path='' as $$
declare n integer;
begin
 insert into public.gpaway_admin_login_attempts as a(key,attempts,window_start)
 values(p_key,1,now()) on conflict(key) do update set
 attempts=case when a.window_start<=now()-interval '15 minutes' then 1 else least(a.attempts+1,6) end,
 window_start=case when a.window_start<=now()-interval '15 minutes' then now() else a.window_start end
 returning attempts into n;
 return n;
end $$;
revoke all on function public.gpaway_reserve_attempt(text) from public,anon,authenticated;
grant execute on function public.gpaway_reserve_attempt(text) to service_role;
create or replace function public.gpaway_revoke_admin_sessions()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if old.totp_enabled is distinct from new.totp_enabled or old.totp_secret is distinct from new.totp_secret or
    (select array_agg(v->>'secret' order by v->>'secret') from jsonb_array_elements(old.totp_secrets) v)
    is distinct from (select array_agg(v->>'secret' order by v->>'secret') from jsonb_array_elements(new.totp_secrets) v)
 then delete from public.gpaway_admin_sessions where admin_id=new.id; end if;
 return new;
end $$;
drop trigger if exists admin_credentials_changed on public.gpaway_admins;
create trigger admin_credentials_changed after update on public.gpaway_admins
 for each row execute function public.gpaway_revoke_admin_sessions();
revoke execute on function public.gpaway_delete_own_account() from public,anon,authenticated;
create or replace function public.gpaway_check_consent()
returns trigger language plpgsql set search_path='' as $$
begin
 if new.terms_version is distinct from 'v2.1' or new.privacy_version is distinct from 'v2.1' then
  raise exception 'Unsupported agreement version';
 end if;
 return new;
end $$;
drop trigger if exists consent_versions on public.gpaway_agreement_consents;
create trigger consent_versions before insert or update on public.gpaway_agreement_consents
 for each row execute function public.gpaway_check_consent();
-- Resolve existing duplicates manually before applying. Never auto-delete requests.
create unique index if not exists gpaway_one_open_export on public.gpaway_export_requests(user_id)
 where handled_status='unprocessed' and status in ('processing','pending','completed');

create or replace function public.gpaway_decide_appeal(p_id uuid,p_approve boolean,p_actor text,p_reason text)
returns boolean language plpgsql security definer set search_path='' as $$
declare sid uuid;
begin
 update public.gpaway_appeals a set status=case when p_approve then 'approved' else 'rejected' end,
 handled_status='processed',handled_by=p_actor,handled_at=now(),decision_reason=p_reason
 where a.id=p_id and a.status='pending' and a.handled_status='unprocessed'
 and exists(select 1 from public.gpaway_account_suspensions s where s.id=a.suspension_id and s.user_id=a.user_id and s.released_at is null)
 returning a.suspension_id into sid;
 if not found then return false; end if;
 if p_approve then perform public.gpaway_release_suspension(sid,'admin:'||p_actor||':'||p_id); end if;
 return true;
end $$;
revoke all on function public.gpaway_decide_appeal(uuid,boolean,text,text) from public,anon,authenticated;
grant execute on function public.gpaway_decide_appeal(uuid,boolean,text,text) to service_role;
