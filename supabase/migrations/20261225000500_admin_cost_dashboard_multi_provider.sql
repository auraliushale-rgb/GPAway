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
  v_kb jsonb;
  v_top_tables jsonb;
  v_ai_by_model jsonb;
  v_ai_by_provider jsonb;
  v_ai_by_task jsonb;
  v_provider_states jsonb;
  v_total_accounts bigint;
  v_pro_count bigint;
  v_plus_count bigint;
BEGIN
  SELECT coalesce(jsonb_agg(t), '[]'::jsonb) INTO v_top_tables
  FROM (
    SELECT c.relname AS name, pg_total_relation_size(c.oid) AS bytes
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
    ORDER BY pg_total_relation_size(c.oid) DESC LIMIT 6
  ) t;

  SELECT jsonb_build_object(
    'db_bytes', pg_database_size(current_database()),
    'db_limit_bytes', 524288000::bigint,
    'top_tables', v_top_tables,
    'storage_bytes', coalesce((SELECT sum((metadata->>'size')::bigint) FROM storage.objects WHERE (metadata->>'size') ~ '^[0-9]+$'), 0),
    'storage_objects_count', (SELECT count(*) FROM storage.objects),
    'storage_limit_bytes', 1073741824::bigint,
    'auth_users_total', (SELECT count(*) FROM auth.users WHERE deleted_at IS NULL),
    'auth_mau_30d', (SELECT count(*) FROM auth.users WHERE deleted_at IS NULL AND last_sign_in_at >= now() - interval '30 days'),
    'auth_mau_limit', 50000
  ) INTO v_supabase;

  SELECT coalesce(jsonb_agg(m ORDER BY m.cost_usd_micros DESC, m.cost_nano_cny DESC, m.calls DESC), '[]'::jsonb) INTO v_ai_by_model
  FROM (
    SELECT coalesce(nullif(provider, ''), 'deepseek') AS provider, coalesce(nullif(model, ''), 'unknown') AS model,
      count(*) AS calls, coalesce(sum(total_tokens), 0) AS total_tokens,
      coalesce(sum(prompt_tokens), 0) AS prompt_tokens, coalesce(sum(completion_tokens), 0) AS completion_tokens,
      coalesce(sum(reasoning_tokens), 0) AS reasoning_tokens, coalesce(sum(cache_hit_tokens), 0) AS cache_hit_tokens,
      coalesce(sum(cost_nano_cny), 0) AS cost_nano_cny, coalesce(sum(cost_usd_micros), 0) AS cost_usd_micros
    FROM public.gpaway_analysis_logs GROUP BY 1, 2
  ) m;

  SELECT coalesce(jsonb_agg(p ORDER BY p.calls DESC), '[]'::jsonb) INTO v_ai_by_provider
  FROM (
    SELECT coalesce(nullif(provider, ''), 'deepseek') AS provider,
      count(*) AS calls, count(*) FILTER (WHERE status = 'ok') AS ok_calls,
      count(*) FILTER (WHERE status <> 'ok') AS error_calls,
      count(*) FILTER (WHERE fallback_from IS NOT NULL) AS fallback_calls,
      coalesce(sum(total_tokens), 0) AS total_tokens,
      coalesce(sum(cost_nano_cny), 0) AS cost_nano_cny, coalesce(sum(cost_usd_micros), 0) AS cost_usd_micros
    FROM public.gpaway_analysis_logs GROUP BY 1
  ) p;

  SELECT coalesce(jsonb_agg(tk ORDER BY tk.calls DESC), '[]'::jsonb) INTO v_ai_by_task
  FROM (
    SELECT coalesce(nullif(task_type, ''), 'student_chat') AS task_type,
      count(*) AS calls, coalesce(sum(total_tokens), 0) AS total_tokens,
      coalesce(sum(cost_nano_cny), 0) AS cost_nano_cny, coalesce(sum(cost_usd_micros), 0) AS cost_usd_micros
    FROM public.gpaway_analysis_logs GROUP BY 1
  ) tk;

  SELECT coalesce(jsonb_agg(ps), '[]'::jsonb) INTO v_provider_states
  FROM (
    SELECT provider, enabled, budget_limit_usd, budget_currency, spent_usd_micros, reserved_usd_micros,
      voucher_status, voucher_note, voucher_amount_original, voucher_currency, voucher_expires_at,
      fx_rate_cny_per_usd, fx_source, fx_updated_at, auto_stop_on_budget,
      default_chat_model, default_archive_model, default_embedding_model, updated_at
    FROM public.gpaway_ai_provider_state
  ) ps;

  SELECT jsonb_build_object(
    'today', (SELECT jsonb_build_object('calls', count(*), 'ok_calls', count(*) FILTER (WHERE status = 'ok'),
      'error_calls', count(*) FILTER (WHERE status <> 'ok'), 'prompt_tokens', coalesce(sum(prompt_tokens), 0),
      'completion_tokens', coalesce(sum(completion_tokens), 0), 'reasoning_tokens', coalesce(sum(reasoning_tokens), 0),
      'cache_hit_tokens', coalesce(sum(cache_hit_tokens), 0), 'total_tokens', coalesce(sum(total_tokens), 0),
      'cost_nano_cny', coalesce(sum(cost_nano_cny), 0), 'cost_usd_micros', coalesce(sum(cost_usd_micros), 0))
      FROM public.gpaway_analysis_logs WHERE created_at >= v_today_start),
    'month', (SELECT jsonb_build_object('calls', count(*), 'ok_calls', count(*) FILTER (WHERE status = 'ok'),
      'error_calls', count(*) FILTER (WHERE status <> 'ok'), 'prompt_tokens', coalesce(sum(prompt_tokens), 0),
      'completion_tokens', coalesce(sum(completion_tokens), 0), 'reasoning_tokens', coalesce(sum(reasoning_tokens), 0),
      'cache_hit_tokens', coalesce(sum(cache_hit_tokens), 0), 'total_tokens', coalesce(sum(total_tokens), 0),
      'cost_nano_cny', coalesce(sum(cost_nano_cny), 0), 'cost_usd_micros', coalesce(sum(cost_usd_micros), 0))
      FROM public.gpaway_analysis_logs WHERE created_at >= v_month_start),
    'total', (SELECT jsonb_build_object('calls', count(*), 'ok_calls', count(*) FILTER (WHERE status = 'ok'),
      'error_calls', count(*) FILTER (WHERE status <> 'ok'), 'prompt_tokens', coalesce(sum(prompt_tokens), 0),
      'completion_tokens', coalesce(sum(completion_tokens), 0), 'reasoning_tokens', coalesce(sum(reasoning_tokens), 0),
      'cache_hit_tokens', coalesce(sum(cache_hit_tokens), 0), 'total_tokens', coalesce(sum(total_tokens), 0),
      'cost_nano_cny', coalesce(sum(cost_nano_cny), 0), 'cost_usd_micros', coalesce(sum(cost_usd_micros), 0))
      FROM public.gpaway_analysis_logs),
    'by_model', v_ai_by_model, 'by_provider', v_ai_by_provider, 'by_task_type', v_ai_by_task,
    'provider_states', v_provider_states,
    'active_users_total', (SELECT count(DISTINCT user_id) FROM public.gpaway_analysis_logs WHERE user_id IS NOT NULL),
    'quota_overrides', jsonb_build_object(
      'unlimited_count', (SELECT count(*) FROM public.gpaway_analysis_quotas WHERE unlimited = true),
      'custom_count', (SELECT count(*) FROM public.gpaway_analysis_quotas WHERE unlimited = false AND daily_limit IS NOT NULL)
    )
  ) INTO v_ai;

  SELECT jsonb_build_object(
    'published_docs', (SELECT count(*) FROM public.gpaway_kb_documents WHERE deleted_at IS NULL AND review_status = 'published'),
    'pending_review', (SELECT count(*) FROM public.gpaway_kb_documents WHERE deleted_at IS NULL AND review_status = 'pending_review'),
    'failed_docs', (SELECT count(*) FROM public.gpaway_kb_documents WHERE deleted_at IS NULL AND status = 'failed'),
    'total_docs', (SELECT count(*) FROM public.gpaway_kb_documents WHERE deleted_at IS NULL),
    'published_chunks', (SELECT count(*) FROM public.gpaway_kb_chunks WHERE published = true),
    'structured_records', (SELECT count(*) FROM public.gpaway_kb_structured_records WHERE published = true)
  ) INTO v_kb;

  SELECT jsonb_build_object(
    'aliyun_today', (SELECT count(*) FROM public.gpaway_email_events WHERE created_at >= v_today_start AND status <> 'failed'),
    'aliyun_month', (SELECT count(*) FROM public.gpaway_email_events WHERE created_at >= v_month_start AND status <> 'failed'),
    'aliyun_total', (SELECT count(*) FROM public.gpaway_email_events WHERE status <> 'failed'),
    'aliyun_daily_limit', 200,
    'resend_replies_month', (SELECT count(*) FROM public.gpaway_inbox_replies WHERE created_at >= v_month_start),
    'resend_replies_total', (SELECT count(*) FROM public.gpaway_inbox_replies),
    'resend_monthly_limit', 3000
  ) INTO v_email;

  SELECT count(*) INTO v_total_accounts FROM auth.users WHERE deleted_at IS NULL AND (email_confirmed_at IS NOT NULL OR last_sign_in_at IS NOT NULL);
  SELECT count(DISTINCT user_id) INTO v_pro_count FROM public.gpaway_subscriptions WHERE tier = 'pro' AND expires_at > now();
  SELECT count(DISTINCT user_id) INTO v_plus_count FROM public.gpaway_subscriptions WHERE tier = 'plus' AND expires_at > now();

  SELECT jsonb_build_object(
    'total', v_total_accounts,
    'suspended', (SELECT count(DISTINCT user_id) FROM public.gpaway_account_suspensions WHERE released_at IS NULL),
    'members', jsonb_build_object(
      'pro', v_pro_count, 'plus', v_plus_count,
      'free', greatest(0, v_total_accounts - v_pro_count - v_plus_count),
      'waitlist_plus', (SELECT count(*) FROM public.gpaway_subscription_waitlist WHERE status = 'waiting' AND tier = 'plus'),
      'waitlist_pro', (SELECT count(*) FROM public.gpaway_subscription_waitlist WHERE status = 'waiting' AND tier = 'pro')
    ),
    'pending', jsonb_build_object(
      'appeals', (SELECT count(*) FROM public.gpaway_appeals WHERE handled_status = 'unprocessed'),
      'exports', (SELECT count(*) FROM public.gpaway_export_requests WHERE handled_status = 'unprocessed')
    )
  ) INTO v_accounts;

  RETURN jsonb_build_object('generated_at', now(), 'supabase', v_supabase, 'ai', v_ai, 'kb', v_kb, 'email', v_email, 'accounts', v_accounts);
END;
$$;
REVOKE ALL ON FUNCTION public.gpaway_admin_cost_dashboard() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_admin_cost_dashboard() TO service_role;;