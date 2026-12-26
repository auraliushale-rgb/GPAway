begin;
grant select,update(state) on public.gpaway_account_state to service_role;
grant select,insert,update,delete on public.gpaway_ai_plan_snapshots,public.gpaway_ai_sessions,public.gpaway_ai_attachments,public.gpaway_ai_messages to service_role;
alter table public.gpaway_ai_sessions add column if not exists favorite boolean not null default false;
create or replace function public.gpaway_plan_change(p_user uuid,p_revision bigint,p_added jsonb,p_undo uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  a public.gpaway_account_state;
  s public.gpaway_ai_plan_snapshots;
  regs jsonb;
  item jsonb;
begin
  select * into a from public.gpaway_account_state where user_id=p_user for update;
  if not found or a.revision<>p_revision then return null; end if;
  if p_undo is not null then
    update public.gpaway_ai_plan_snapshots set reverted_at=now()
      where id=p_undo and user_id=p_user and reverted_at is null
      and previous_revision+1=a.revision and applied_patch->>'version'='2'
      returning * into s;
    if not found then return null; end if;
    a.state:=s.previous_state;
  else
    insert into public.gpaway_ai_plan_snapshots(user_id,previous_state,previous_revision,applied_patch)
    values(p_user,a.state,a.revision,jsonb_build_object('version',2,'added',p_added)) returning * into s;
    regs:=coalesce(a.state->'registrations','{}'::jsonb);
    for item in select * from jsonb_array_elements(p_added) loop
      regs:=jsonb_set(regs,array[item->>'term'],coalesce(regs->(item->>'term'),'[]'::jsonb)||jsonb_build_array(item->>'code'));
    end loop;
    a.state:=jsonb_set(a.state,'{registrations}',regs);
  end if;
  update public.gpaway_account_state set state=a.state where user_id=p_user returning * into a;
  return jsonb_build_object('state',a.state,'revision',a.revision,'snapshotId',s.id);
end $$;
revoke all on function public.gpaway_plan_change(uuid,bigint,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.gpaway_plan_change(uuid,bigint,jsonb,uuid) to service_role;

revoke insert,update,delete on public.gpaway_ai_shortcuts from public,anon,authenticated;
grant select,insert,update,delete on public.gpaway_ai_shortcuts to service_role;
create or replace function public.gpaway_shortcut_guard()
returns trigger language plpgsql set search_path='' as $$
declare t text;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text,0));
  select tier into t from public.gpaway_subscriptions where user_id=new.user_id and expires_at>now();
  if t is null or (t='plus' and (select count(*) from public.gpaway_ai_shortcuts where user_id=new.user_id and id<>new.id)>=10)
    then raise exception 'shortcut limit'; end if;
  return new;
end $$;
create trigger gpaway_shortcut_limit before insert or update on public.gpaway_ai_shortcuts
for each row execute function public.gpaway_shortcut_guard();

create or replace function public.gpaway_archive_search(p_user uuid,p_query text,p_offset integer)
returns setof public.gpaway_ai_sessions language sql stable security invoker set search_path='' as $$
  select s.* from public.gpaway_ai_sessions s
  where s.user_id=p_user and s.deleted_at is null and (s.expires_at is null or s.expires_at>now())
    and exists(select 1 from public.gpaway_subscriptions where user_id=p_user and tier='pro' and expires_at>now())
    and (strpos(lower(s.title),lower(p_query))>0 or exists(
      select 1 from public.gpaway_ai_messages m where m.user_id=p_user and m.session_id=s.id
        and strpos(lower(m.content),lower(p_query))>0))
  order by s.pinned desc,s.updated_at desc,s.id limit 51 offset greatest(0,p_offset)
$$;
revoke all on function public.gpaway_archive_search(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.gpaway_archive_search(uuid,text,integer) to service_role;
create table public.gpaway_ai_course_notes(
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code text not null check(code ~ '^[A-Z]{2,8} [0-9]{4}[A-Z]?$'),
  favorite boolean not null default false,
  note text not null default '' check(char_length(note)<=1000),
  unique(user_id,code)
);
alter table public.gpaway_ai_course_notes enable row level security;
revoke all on public.gpaway_ai_course_notes from public,anon,authenticated;
grant select,insert,update,delete on public.gpaway_ai_course_notes to service_role;
commit;
