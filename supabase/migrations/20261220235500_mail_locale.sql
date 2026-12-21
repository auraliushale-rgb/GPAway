create table public.gpaway_mail_locale (
  user_id uuid primary key references auth.users(id) on delete cascade,
  recipient_hash text not null,
  language text not null check (language in ('zh','zh-Hant','en')),
  updated_at timestamptz not null default now()
);
create index gpaway_mail_recipient on public.gpaway_mail_locale(recipient_hash);
alter table public.gpaway_mail_locale enable row level security;
revoke all on public.gpaway_mail_locale from public, anon, authenticated;
grant select, insert, update on public.gpaway_mail_locale to service_role;
