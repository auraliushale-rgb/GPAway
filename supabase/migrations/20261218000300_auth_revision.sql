alter table public.gpaway_user_totp add column if not exists auth_revision bigint not null default 0;
alter table public.gpaway_admins add column if not exists auth_revision bigint not null default 0;
create or replace function public.gpaway_advance_auth_revision()
returns trigger language plpgsql set search_path='' as $$
begin
 new.auth_revision := old.auth_revision + 1;
 return new;
end $$;
drop trigger if exists auth_revision on public.gpaway_user_totp;
create trigger auth_revision before update on public.gpaway_user_totp
 for each row execute function public.gpaway_advance_auth_revision();
drop trigger if exists auth_revision on public.gpaway_admins;
create trigger auth_revision before update on public.gpaway_admins
 for each row execute function public.gpaway_advance_auth_revision();
revoke execute on function public.gpaway_get_suspension_status() from authenticated,anon,public;
create or replace function public.gpaway_guard_consent_session()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and (not public.gpaway_session_allowed() or public.gpaway_is_suspended()) then
  raise exception 'Session not verified';
 end if;
 return new;
end $$;
drop trigger if exists consent_session on public.gpaway_agreement_consents;
create trigger consent_session before insert or update on public.gpaway_agreement_consents
 for each row execute function public.gpaway_guard_consent_session();
