begin;

create table public.gpaway_suspended_request_codes (
  suspension_id uuid primary key references public.gpaway_account_suspensions(id) on delete cascade,
  purpose text not null,
  digest text not null,
  issued_at timestamptz not null,
  send_window_started timestamptz not null,
  send_count integer not null default 1,
  attempts integer not null default 0,
  consumed boolean not null default false
);
alter table public.gpaway_suspended_request_codes enable row level security;
revoke all on public.gpaway_suspended_request_codes from public, anon, authenticated, service_role;

create table public.gpaway_support_requests (
  id uuid primary key default gen_random_uuid(),
  suspension_id uuid not null references public.gpaway_account_suspensions(id) on delete cascade,
  email text not null,
  purpose text not null check (purpose in ('appeal', 'export')),
  reason text not null check (length(reason) <= 2000),
  details text not null check (length(details) <= 4000),
  created_at timestamptz not null default now()
);
alter table public.gpaway_support_requests enable row level security;
revoke all on public.gpaway_support_requests from public, anon, authenticated, service_role;
grant select on public.gpaway_support_requests to service_role;

create function public.gpaway_suspended_request(
  address text, request_purpose text, code_digest text, issue_code boolean,
  request_reason text default '', request_details text default ''
)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  account_id uuid;
  ticket_id uuid;
  suspension public.gpaway_account_suspensions%rowtype;
  challenge public.gpaway_suspended_request_codes%rowtype;
  checked_at timestamptz := clock_timestamp();
begin
  if request_purpose not in ('appeal', 'export', 'delete') or code_digest !~ '^[a-f0-9]{64}$' then
    return null;
  end if;

  select id into account_id from auth.users where lower(email) = address for update;
  if not found then return null; end if;
  select * into suspension from public.gpaway_account_suspensions
    where user_id = account_id and released_at is null and lower(email) = address;
  if not found then return null; end if;

  select * into challenge from public.gpaway_suspended_request_codes
    where suspension_id = suspension.id;
  if issue_code then
    if challenge.issued_at > checked_at - interval '60 seconds' then return null; end if;
    if challenge.send_window_started > checked_at - interval '1 hour' and challenge.send_count >= 5 then
      return null;
    end if;
    insert into public.gpaway_suspended_request_codes
      (suspension_id, purpose, digest, issued_at, send_window_started, send_count)
      values (suspension.id, request_purpose, code_digest, checked_at,
        case when challenge.send_window_started > checked_at - interval '1 hour'
          then challenge.send_window_started else checked_at end,
        case when challenge.send_window_started > checked_at - interval '1 hour'
          then challenge.send_count + 1 else 1 end)
      on conflict (suspension_id) do update set purpose = excluded.purpose,
        digest = excluded.digest, issued_at = excluded.issued_at,
        send_window_started = excluded.send_window_started, send_count = excluded.send_count,
        attempts = 0, consumed = false;
  else
    if challenge.suspension_id is null or challenge.purpose <> request_purpose
       or challenge.consumed or challenge.attempts >= 5
       or challenge.issued_at <= checked_at - interval '5 minutes' then return null; end if;
    update public.gpaway_suspended_request_codes
      set attempts = attempts + 1, consumed = (digest = code_digest)
      where suspension_id = suspension.id;
    if challenge.digest <> code_digest then return null; end if;
    if request_purpose = 'delete' then
      delete from auth.users where id = suspension.user_id;
    else
      insert into public.gpaway_support_requests (suspension_id, email, purpose, reason, details)
        values (suspension.id, suspension.email, request_purpose, request_reason, request_details)
        returning id into ticket_id;
    end if;
  end if;

  return jsonb_build_object('email', suspension.email, 'reference', suspension.id, 'ticket', ticket_id);
end;
$$;
revoke execute on function public.gpaway_suspended_request(text,text,text,boolean,text,text)
  from public, anon, authenticated;
grant execute on function public.gpaway_suspended_request(text,text,text,boolean,text,text) to service_role;

commit;
