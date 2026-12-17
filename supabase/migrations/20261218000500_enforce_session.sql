do $$ declare rel text;
begin
 foreach rel in array array['gpaway_account_state','gpaway_agreement_consents','gpaway_export_requests','gpaway_appeals'] loop
  execute format('drop policy if exists session_gate on public.%I',rel);
  execute format('create policy session_gate on public.%I as restrictive for all to authenticated using ((select public.gpaway_session_allowed())) with check ((select public.gpaway_session_allowed()))',rel);
 end loop;
end $$;

drop trigger if exists consent_session on public.gpaway_agreement_consents;
create trigger consent_session before insert or update on public.gpaway_agreement_consents
 for each row execute function public.gpaway_guard_consent_session();
