create table public.gpaway_admin_totp_audit (
  id bigint generated always as identity primary key,
  admin_id uuid not null,
  user_id uuid not null,
  operation text not null check (operation in ('disable', 'remove')),
  authenticator_id text,
  reason text not null,
  created_at timestamptz not null default now()
);
alter table public.gpaway_admin_totp_audit enable row level security;
revoke all on public.gpaway_admin_totp_audit from public, anon, authenticated, service_role;
grant select on public.gpaway_admin_totp_audit to service_role;

create function public.gpaway_admin_list_authenticators(p_offset integer)
returns table (user_id uuid, email text, enabled boolean, updated_at timestamptz, authenticators jsonb)
language sql stable security definer set search_path = ''
as $$
  select t.user_id, u.email::text, t.enabled, t.updated_at,
    (select jsonb_agg(jsonb_build_object(
      'id',a->>'id','label',a->>'label','provider',a->>'provider','createdAt',a->>'created_at'
    )) from jsonb_array_elements(t.totp_secrets) a)
  from public.gpaway_user_totp t
  join auth.users u on u.id=t.user_id
  where jsonb_array_length(t.totp_secrets)>0
  order by t.updated_at desc, t.user_id
  limit 51 offset greatest(p_offset,0);
$$;

create function public.gpaway_admin_manage_authenticator(
  p_admin_id uuid, p_user_id uuid, p_operation text, p_authenticator_id text,
  p_expected_at timestamptz, p_reason text
)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  current_row public.gpaway_user_totp%rowtype;
  remaining jsonb;
begin
  if p_admin_id is null or p_expected_at is null or p_operation is null or p_operation not in ('disable','remove')
    or p_reason is null or length(btrim(p_reason)) not between 3 and 240 then
    return 'invalid';
  end if;
  select * into current_row from public.gpaway_user_totp where user_id=p_user_id for update;
  if not found then return 'missing'; end if;
  if current_row.updated_at is distinct from p_expected_at then return 'conflict'; end if;
  if p_operation='disable' then
    if not current_row.enabled then return 'unchanged'; end if;
    update public.gpaway_user_totp set enabled=false, updated_at=now()
      where user_id=p_user_id;
  else
    if p_authenticator_id is null or not exists (
      select 1 from jsonb_array_elements(current_row.totp_secrets) a where a->>'id'=p_authenticator_id
    ) then return 'missing'; end if;
    select coalesce(jsonb_agg(a order by i),'[]'::jsonb) into remaining
    from jsonb_array_elements(current_row.totp_secrets) with ordinality as x(a,i)
    where a->>'id' is distinct from p_authenticator_id;
    update public.gpaway_user_totp
      set totp_secrets=remaining, enabled=current_row.enabled and jsonb_array_length(remaining)>0, updated_at=now()
      where user_id=p_user_id;
  end if;
  insert into public.gpaway_admin_totp_audit(admin_id,user_id,operation,authenticator_id,reason)
  values (p_admin_id,p_user_id,p_operation,case when p_operation='remove' then p_authenticator_id end,btrim(p_reason));
  return 'ok';
end;
$$;

revoke all on function public.gpaway_admin_list_authenticators(integer) from public, anon, authenticated;
grant execute on function public.gpaway_admin_list_authenticators(integer) to service_role;
revoke all on function public.gpaway_admin_manage_authenticator(uuid,uuid,text,text,timestamptz,text) from public, anon, authenticated;
grant execute on function public.gpaway_admin_manage_authenticator(uuid,uuid,text,text,timestamptz,text) to service_role;
