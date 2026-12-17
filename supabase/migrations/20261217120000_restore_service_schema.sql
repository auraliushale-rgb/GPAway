create table if not exists public.gpaway_login_logs (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  email text not null,
  event_type text not null,
  provider text default 'email'::text not null,
  ip_address text,
  user_agent text,
  created_at timestamp with time zone default now() not null,
  location text,
  constraint gpaway_login_logs_event_type_check CHECK ((event_type = ANY (ARRAY['register'::text, 'login'::text]))),
  constraint gpaway_login_logs_pkey PRIMARY KEY (id),
  constraint gpaway_login_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.gpaway_login_logs enable row level security;
revoke all on public.gpaway_login_logs from public, anon, authenticated;
grant select,insert,update,delete on public.gpaway_login_logs to service_role;
CREATE INDEX IF NOT EXISTS idx_gpaway_login_logs_user_created ON public.gpaway_login_logs USING btree (user_id, created_at DESC);

create table if not exists public.gpaway_inbox_replies (
  id uuid default gen_random_uuid() not null,
  received_email_id text not null,
  mailbox text not null,
  recipient_email text not null,
  subject text not null,
  body_text text not null,
  replied_by text not null,
  resend_email_id text,
  created_at timestamp with time zone default now() not null,
  constraint gpaway_inbox_replies_mailbox_check CHECK ((mailbox = ANY (ARRAY['support@gpaway.cn'::text, 'privacy@gpaway.cn'::text]))),
  constraint gpaway_inbox_replies_pkey PRIMARY KEY (id)
);
alter table public.gpaway_inbox_replies enable row level security;
revoke all on public.gpaway_inbox_replies from public, anon, authenticated;
grant select,insert,update,delete on public.gpaway_inbox_replies to service_role;
CREATE INDEX IF NOT EXISTS idx_gpaway_inbox_replies_received_email_id ON public.gpaway_inbox_replies USING btree (received_email_id, created_at);

create table if not exists public.gpaway_hidden_inbox_emails (
  received_email_id text not null,
  deleted_by text,
  deleted_at timestamp with time zone default now() not null,
  constraint gpaway_hidden_inbox_emails_pkey PRIMARY KEY (received_email_id)
);
alter table public.gpaway_hidden_inbox_emails enable row level security;
revoke all on public.gpaway_hidden_inbox_emails from public, anon, authenticated;
grant select,insert,update,delete on public.gpaway_hidden_inbox_emails to service_role;


create table if not exists public.gpaway_user_totp_codes (
  id uuid default gen_random_uuid() not null,
  user_id uuid not null,
  purpose text not null,
  digest text not null,
  issued_at timestamp with time zone default now() not null,
  attempts integer default 0 not null,
  consumed boolean default false not null,
  constraint gpaway_user_totp_codes_pkey PRIMARY KEY (id),
  constraint gpaway_user_totp_codes_purpose_check CHECK ((purpose = ANY (ARRAY['bind'::text, 'disable'::text, 'login_fallback'::text]))),
  constraint gpaway_user_totp_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE
);
alter table public.gpaway_user_totp_codes enable row level security;
revoke all on public.gpaway_user_totp_codes from public, anon, authenticated;
grant select,insert,update,delete on public.gpaway_user_totp_codes to service_role;
CREATE INDEX IF NOT EXISTS idx_gpaway_user_totp_codes_lookup ON public.gpaway_user_totp_codes USING btree (user_id, purpose, issued_at DESC);

CREATE OR REPLACE FUNCTION public.gpaway_record_login_log(p_user_id uuid, p_email text, p_event_type text, p_provider text, p_ip_address text, p_location text, p_user_agent text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_exists boolean;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('gpaway_login_log:' || p_user_id::text));

  SELECT EXISTS (
    SELECT 1
    FROM public.gpaway_login_logs
    WHERE user_id = p_user_id
      AND event_type = p_event_type
      AND created_at > now() - interval '30 seconds'
  ) INTO v_exists;

  IF v_exists THEN
    RETURN false;
  END IF;

  INSERT INTO public.gpaway_login_logs (
    user_id, email, event_type, provider, ip_address, location, user_agent
  ) VALUES (
    p_user_id, p_email, p_event_type, p_provider, p_ip_address, p_location, p_user_agent
  );

  RETURN true;
END;
$function$
;
revoke all on function public.gpaway_record_login_log(uuid,text,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.gpaway_record_login_log(uuid,text,text,text,text,text,text) to service_role;
