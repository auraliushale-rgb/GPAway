begin;
alter table public.gpaway_ai_sessions add column archived boolean not null default false;
create or replace function public.gpaway_archive_search(p_user uuid,p_query text,p_offset integer)
returns setof public.gpaway_ai_sessions language sql stable security invoker set search_path='' as $$
  select s.* from public.gpaway_ai_sessions s
  where not s.archived and s.user_id=p_user and s.deleted_at is null and (s.expires_at is null or s.expires_at>now())
    and exists(select 1 from public.gpaway_subscriptions where user_id=p_user and tier='pro' and expires_at>now())
    and (strpos(lower(s.title),lower(p_query))>0 or exists(
      select 1 from public.gpaway_ai_messages m where m.user_id=p_user and m.session_id=s.id
        and strpos(lower(m.content),lower(p_query))>0))
  order by s.pinned desc,s.updated_at desc,s.id limit 51 offset greatest(0,p_offset)
$$;
revoke all on function public.gpaway_archive_search(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.gpaway_archive_search(uuid,text,integer) to service_role;

create function public.gpaway_guard_archived_chat() returns trigger language plpgsql set search_path='' as $$
begin
  perform 1 from public.gpaway_ai_sessions where id=new.session_id and user_id=new.user_id
    and not archived and deleted_at is null and (expires_at is null or expires_at>now()) for share;
  if not found then raise exception 'session unavailable'; end if;
  return new;
end $$;
create trigger guard_archived_chat before insert on public.gpaway_ai_messages
for each row execute function public.gpaway_guard_archived_chat();
commit;
