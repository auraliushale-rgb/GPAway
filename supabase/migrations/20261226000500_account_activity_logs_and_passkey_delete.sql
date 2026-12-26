-- Upgrade account activity logging, login source tracking, and passkey deletion code purpose.

ALTER TABLE public.gpaway_user_totp_codes
  DROP CONSTRAINT IF EXISTS gpaway_user_totp_codes_purpose_check;
ALTER TABLE public.gpaway_user_totp_codes
  ADD CONSTRAINT gpaway_user_totp_codes_purpose_check
  CHECK (purpose IN ('bind', 'disable', 'login_fallback', 'passkey_bind', 'passkey_disable', 'passkey_delete'));

ALTER TABLE public.gpaway_login_logs
  ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'main',
  ADD COLUMN IF NOT EXISTS login_method text;

DROP FUNCTION IF EXISTS public.gpaway_record_login_log(uuid, text, text, text, text, text, text);
CREATE OR REPLACE FUNCTION public.gpaway_record_login_log(
  p_user_id uuid,
  p_email text,
  p_event_type text,
  p_provider text,
  p_ip_address text,
  p_location text,
  p_user_agent text,
  p_source text DEFAULT 'main',
  p_login_method text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
DECLARE
  v_exists boolean;
  v_source text := CASE WHEN p_source IN ('main', 'privacy') THEN p_source ELSE 'main' END;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('gpaway_login_log:' || p_user_id::text || ':' || v_source));

  SELECT EXISTS (
    SELECT 1
    FROM public.gpaway_login_logs
    WHERE user_id = p_user_id
      AND event_type = p_event_type
      AND source = v_source
      AND created_at > now() - interval '30 seconds'
  ) INTO v_exists;

  IF v_exists THEN
    RETURN false;
  END IF;

  INSERT INTO public.gpaway_login_logs (
    user_id, email, event_type, provider, ip_address, location, user_agent, source, login_method
  ) VALUES (
    p_user_id, p_email, p_event_type, p_provider, p_ip_address, p_location, p_user_agent, v_source, p_login_method
  );

  RETURN true;
END;
$function$;
REVOKE ALL ON FUNCTION public.gpaway_record_login_log(uuid, text, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_record_login_log(uuid, text, text, text, text, text, text, text, text) TO service_role;

CREATE TABLE IF NOT EXISTS public.gpaway_account_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('login', 'security', 'privacy', 'ai')),
  action text NOT NULL,
  source text NOT NULL DEFAULT 'main' CHECK (source IN ('main', 'privacy', 'admin', 'system')),
  method text,
  detail jsonb NOT NULL DEFAULT '{}'::jsonb,
  ip_address text,
  location text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_gpaway_account_activity_logs_user_created
  ON public.gpaway_account_activity_logs (user_id, created_at DESC);
ALTER TABLE public.gpaway_account_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gpaway_account_activity_logs FORCE ROW LEVEL SECURITY;
REVOKE ALL ON public.gpaway_account_activity_logs FROM anon, authenticated;
GRANT SELECT, INSERT, DELETE ON public.gpaway_account_activity_logs TO service_role;
