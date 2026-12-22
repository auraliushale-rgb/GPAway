create function public.gpaway_refill_on_upgrade() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if new.expires_at <= now() or new.tier not in ('plus','pro') then return new; end if;
  if tg_op = 'UPDATE' and old.expires_at > now()
     and (old.tier = new.tier or old.tier = 'pro') then return new; end if;

  -- Serialize with AI settlement and expire both cycles without deleting charges.
  perform 1 from public.gpaway_analysis_usage where user_id = new.user_id for update;
  update public.gpaway_token_charges
     set day_end = least(day_end,now()), month_end = least(month_end,now())
   where user_id = new.user_id and (day_end > now() or month_end > now());
  return new;
end;
$$;
revoke all on function public.gpaway_refill_on_upgrade() from public,anon,authenticated;
create trigger gpaway_refill_on_upgrade after insert or update of tier,expires_at
on public.gpaway_subscriptions for each row execute function public.gpaway_refill_on_upgrade();
