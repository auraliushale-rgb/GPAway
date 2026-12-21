-- 1. Admin Cost & Resource Dashboard RPC
CREATE OR REPLACE FUNCTION public.gpaway_admin_cost_dashboard()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_today_start timestamptz := (date_trunc('day', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai');
  v_month_start timestamptz := (date_trunc('month', now() AT TIME ZONE 'Asia/Shanghai') AT TIME ZONE 'Asia/Shanghai');
  v_supabase jsonb;
  v_ai jsonb;
  v_email jsonb;
  v_accounts jsonb;
  v_top_tables jsonb;
  v_ai_by_model jsonb;
  v_total_accounts bigint;
  v_pro_count bigint;
  v_plus_count bigint;
BEGIN
  SELECT coalesce(jsonb_agg(t), '[]'::jsonb)
  INTO v_top_tables
  FROM (
    SELECT c.relname AS name, pg_total_relation_size(c.oid) AS bytes
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC
    LIMIT 6
  ) t;

  SELECT jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'db_limit_bytes', 524288000::bigint,
    'top_tables', v_top_tables,
    'storage_bytes', coalesce((
      SELECT sum((metadata->>'size')::bigint)
      FROM storage.objects
      WHERE (metadata->>'size') ~ '^[0-9]+$'
    ), 0),
    'storage_objects_count', (SELECT count(*) FROM storage.objects),
    'storage_limit_bytes', 1073741824::bigint,
    'auth_users_total', (SELECT count(*) FROM auth.users WHERE deleted_at IS NULL),
    'auth_mau_30d', (SELECT count(*) FROM auth.users WHERE deleted_at IS NULL AND last_sign_in_at >= now() - interval '30 days'),
    'auth_mau_limit', 50000
  ) INTO v_supabase;

  SELECT coalesce(jsonb_agg(m ORDER BY m.cost_nano_cny DESC, m.calls DESC), '[]'::jsonb)
  INTO v_ai_by_model
  FROM (
    SELECT
      coalesce(nullif(model, ''), 'unknown') AS model,
      count(*) AS calls,
      coalesce(sum(total_tokens), 0) AS total_tokens,
      coalesce(sum(cost_nano_cny), 0) AS cost_nano_cny
    FROM public.gpaway_analysis_logs
    WHERE created_at >= v_month_start
    GROUP BY coalesce(nullif(model, ''), 'unknown')
  ) m;

  SELECT jsonb_build_object(
    'today', (
      SELECT jsonb_build_object(
        'calls', count(*),
        'ok_calls', count(*) FILTER (WHERE status = 'ok'),
        'error_calls', count(*) FILTER (WHERE status <> 'ok'),
        'prompt_tokens', coalesce(sum(prompt_tokens), 0),
        'completion_tokens', coalesce(sum(completion_tokens), 0),
        'cache_hit_tokens', coalesce(sum(cache_hit_tokens), 0),
        'total_tokens', coalesce(sum(total_tokens), 0),
        'cost_nano_cny', coalesce(sum(cost_nano_cny), 0)
      )
      FROM public.gpaway_analysis_logs
      WHERE created_at >= v_today_start
    ),
    'month', (
      SELECT jsonb_build_object(
        'calls', count(*),
        'ok_calls', count(*) FILTER (WHERE status = 'ok'),
        'error_calls', count(*) FILTER (WHERE status <> 'ok'),
        'prompt_tokens', coalesce(sum(prompt_tokens), 0),
        'completion_tokens', coalesce(sum(completion_tokens), 0),
        'cache_hit_tokens', coalesce(sum(cache_hit_tokens), 0),
        'total_tokens', coalesce(sum(total_tokens), 0),
        'cost_nano_cny', coalesce(sum(cost_nano_cny), 0)
      )
      FROM public.gpaway_analysis_logs
      WHERE created_at >= v_month_start
    ),
    'total', (
      SELECT jsonb_build_object(
        'calls', count(*),
        'ok_calls', count(*) FILTER (WHERE status = 'ok'),
        'error_calls', count(*) FILTER (WHERE status <> 'ok'),
        'prompt_tokens', coalesce(sum(prompt_tokens), 0),
        'completion_tokens', coalesce(sum(completion_tokens), 0),
        'cache_hit_tokens', coalesce(sum(cache_hit_tokens), 0),
        'total_tokens', coalesce(sum(total_tokens), 0),
        'cost_nano_cny', coalesce(sum(cost_nano_cny), 0)
      )
      FROM public.gpaway_analysis_logs
    ),
    'by_model', v_ai_by_model,
    'active_users_total', (SELECT count(DISTINCT user_id) FROM public.gpaway_analysis_logs WHERE user_id IS NOT NULL),
    'quota_overrides', jsonb_build_object(
      'unlimited_count', (SELECT count(*) FROM public.gpaway_analysis_quotas WHERE unlimited = true),
      'custom_count', (SELECT count(*) FROM public.gpaway_analysis_quotas WHERE unlimited = false AND daily_limit IS NOT NULL)
    )
  ) INTO v_ai;

  SELECT jsonb_build_object(
    'aliyun_today', (SELECT count(*) FROM public.gpaway_email_events WHERE created_at >= v_today_start AND status <> 'failed'),
    'aliyun_month', (SELECT count(*) FROM public.gpaway_email_events WHERE created_at >= v_month_start AND status <> 'failed'),
    'aliyun_total', (SELECT count(*) FROM public.gpaway_email_events WHERE status <> 'failed'),
    'aliyun_daily_limit', 200,
    'resend_replies_month', (SELECT count(*) FROM public.gpaway_inbox_replies WHERE created_at >= v_month_start),
    'resend_replies_total', (SELECT count(*) FROM public.gpaway_inbox_replies),
    'resend_monthly_limit', 3000
  ) INTO v_email;

  SELECT count(*) INTO v_total_accounts
  FROM auth.users
  WHERE deleted_at IS NULL AND (email_confirmed_at IS NOT NULL OR last_sign_in_at IS NOT NULL);

  SELECT count(DISTINCT user_id) INTO v_pro_count
  FROM public.gpaway_subscriptions
  WHERE tier = 'pro' AND expires_at > now();

  SELECT count(DISTINCT user_id) INTO v_plus_count
  FROM public.gpaway_subscriptions
  WHERE tier = 'plus' AND expires_at > now();

  SELECT jsonb_build_object(
    'total', v_total_accounts,
    'suspended', (SELECT count(DISTINCT user_id) FROM public.gpaway_account_suspensions WHERE released_at IS NULL),
    'members', jsonb_build_object(
      'pro', v_pro_count,
      'plus', v_plus_count,
      'free', greatest(0, v_total_accounts - v_pro_count - v_plus_count),
      'waitlist_plus', (SELECT count(*) FROM public.gpaway_subscription_waitlist WHERE status = 'waiting' AND tier = 'plus'),
      'waitlist_pro', (SELECT count(*) FROM public.gpaway_subscription_waitlist WHERE status = 'waiting' AND tier = 'pro')
    ),
    'pending', jsonb_build_object(
      'appeals', (SELECT count(*) FROM public.gpaway_appeals WHERE handled_status = 'unprocessed'),
      'exports', (SELECT count(*) FROM public.gpaway_export_requests WHERE handled_status = 'unprocessed')
    )
  ) INTO v_accounts;

  RETURN jsonb_build_object(
    'generated_at', now(),
    'supabase', v_supabase,
    'ai', v_ai,
    'email', v_email,
    'accounts', v_accounts
  );
END;
$$;

REVOKE ALL ON FUNCTION public.gpaway_admin_cost_dashboard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_admin_cost_dashboard() TO service_role;

-- 2. Admin Passkey Audit Table & RPCs
CREATE TABLE IF NOT EXISTS public.gpaway_admin_passkey_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id uuid NOT NULL,
  user_id uuid NOT NULL,
  operation text NOT NULL CHECK (operation IN ('disable', 'remove')),
  passkey_id uuid,
  reason text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gpaway_admin_passkey_audit ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.gpaway_admin_list_passkeys(p_offset integer DEFAULT 0)
RETURNS TABLE(
  user_id uuid,
  email text,
  enabled boolean,
  passkey_count integer,
  created_at timestamptz,
  last_used_at timestamptz,
  passkeys jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    p.user_id,
    u.email::text,
    bool_or(p.enabled) AS enabled,
    count(*)::integer AS passkey_count,
    min(p.created_at) AS created_at,
    max(p.last_used_at) AS last_used_at,
    jsonb_agg(
      jsonb_build_object(
        'id', p.id,
        'enabled', p.enabled,
        'createdAt', p.created_at,
        'lastUsedAt', p.last_used_at,
        'transports', coalesce(p.transports, ARRAY[]::text[]),
        'signCount', p.sign_count
      )
      ORDER BY p.created_at DESC
    ) AS passkeys
  FROM public.gpaway_user_passkeys p
  JOIN auth.users u ON u.id = p.user_id
  WHERE p.revoked_at IS NULL
  GROUP BY p.user_id, u.email
  ORDER BY max(coalesce(p.last_used_at, p.created_at)) DESC, p.user_id
  LIMIT 51 OFFSET greatest(coalesce(p_offset, 0), 0);
$$;

REVOKE ALL ON FUNCTION public.gpaway_admin_list_passkeys(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_admin_list_passkeys(integer) TO service_role;

CREATE OR REPLACE FUNCTION public.gpaway_admin_manage_passkey(
  p_admin_id uuid,
  p_user_id uuid,
  p_operation text,
  p_passkey_id uuid DEFAULT NULL,
  p_reason text DEFAULT ''
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_affected integer := 0;
BEGIN
  IF p_admin_id IS NULL OR p_user_id IS NULL OR p_operation IS NULL
     OR p_operation NOT IN ('disable', 'remove')
     OR p_reason IS NULL OR length(btrim(p_reason)) NOT BETWEEN 1 AND 300 THEN
    RETURN 'invalid';
  END IF;

  IF p_operation = 'disable' THEN
    UPDATE public.gpaway_user_passkeys
    SET enabled = false
    WHERE user_id = p_user_id
      AND revoked_at IS NULL
      AND (p_passkey_id IS NULL OR id = p_passkey_id);
    GET DIAGNOSTICS v_affected = ROW_COUNT;
    IF v_affected = 0 THEN
      RETURN 'missing';
    END IF;
  ELSE
    UPDATE public.gpaway_user_passkeys
    SET revoked_at = now(), enabled = false
    WHERE user_id = p_user_id
      AND revoked_at IS NULL
      AND (p_passkey_id IS NULL OR id = p_passkey_id);
    GET DIAGNOSTICS v_affected = ROW_COUNT;
    IF v_affected = 0 THEN
      RETURN 'missing';
    END IF;
  END IF;

  INSERT INTO public.gpaway_admin_passkey_audit(admin_id, user_id, operation, passkey_id, reason)
  VALUES (p_admin_id, p_user_id, p_operation, p_passkey_id, btrim(p_reason));

  RETURN 'ok';
END;
$$;

REVOKE ALL ON FUNCTION public.gpaway_admin_manage_passkey(uuid, uuid, text, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_admin_manage_passkey(uuid, uuid, text, uuid, text) TO service_role;
