create table public.gpaway_legal_documents (
  doc_key text primary key check (doc_key in ('terms', 'privacy', 'portal')),
  blocks jsonb not null check (jsonb_typeof(blocks) = 'object'),
  revision integer not null check (revision > 0),
  updated_at timestamptz not null default now()
);

alter table public.gpaway_legal_documents enable row level security;
revoke all on table public.gpaway_legal_documents from public, anon, authenticated, service_role;
grant select, insert, update on table public.gpaway_legal_documents to service_role;
