begin;

create function public.gpaway_require_recent_otp()
returns void
language plpgsql
set search_path = ''
as $$
begin
  if auth.uid() is null
    or coalesce(auth.jwt()->>'email', '') = ''
    or not exists (
      select 1
      from jsonb_array_elements(
        case when jsonb_typeof(auth.jwt()->'amr') = 'array'
          then auth.jwt()->'amr' else '[]'::jsonb end
      ) as method
      where method->>'method' = 'otp'
        and case when jsonb_typeof(method->'timestamp') = 'number'
          then (method->>'timestamp')::numeric between
            extract(epoch from statement_timestamp()) - 300
            and extract(epoch from statement_timestamp()) + 5
          else false end
    )
  then
    raise exception 'Recent email verification is required' using errcode = '42501';
  end if;
end;
$$;

revoke execute on function public.gpaway_require_recent_otp() from public, anon, authenticated;
grant execute on function public.gpaway_require_recent_otp() to authenticated;

create or replace function public.gpaway_delete_own_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.gpaway_require_recent_otp();
  delete from auth.users where id = auth.uid();
end;
$$;

create function public.gpaway_guard_major_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.state->>'majorChange' is distinct from old.state->>'majorChange'
    or (old.state->>'major' is not null
        and new.state->>'major' is distinct from old.state->>'major')
  then
    perform public.gpaway_require_recent_otp();
  end if;
  return new;
end;
$$;

revoke execute on function public.gpaway_guard_major_change() from public, anon, authenticated;

create trigger gpaway_guard_major_change
before update of state on public.gpaway_account_state
for each row execute function public.gpaway_guard_major_change();

commit;
