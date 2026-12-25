CREATE OR REPLACE FUNCTION public.gpaway_check_consent()
RETURNS trigger LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF coalesce(new.terms_version, '') NOT IN ('v2.1', 'v2.2', 'v2.3', 'v2.4')
     OR new.privacy_version IS DISTINCT FROM new.terms_version THEN
    RAISE EXCEPTION 'Unsupported agreement version';
  END IF;
  RETURN new;
END $$;

DROP FUNCTION IF EXISTS public.gpaway_admin_ai_recent_logs(integer);
CREATE FUNCTION public.gpaway_admin_ai_recent_logs(p_limit integer DEFAULT 50)
RETURNS TABLE(
  id bigint, request_id uuid, user_id uuid, email text,
  provider text, task_type text, model text, model_version text, effort text,
  online boolean, has_scan boolean, has_attachment boolean, status text,
  fallback_from text, fallback_reason text, tool_calls jsonb,
  prompt_tokens integer, completion_tokens integer, reasoning_tokens integer, cache_hit_tokens integer,
  total_tokens integer, cost_nano_cny bigint, cost_usd_micros bigint,
  original_cost numeric, original_currency text, pricing_source text,
  latency_ms integer, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT
    l.id, l.request_id, l.user_id, coalesce(u.email::text, '') AS email,
    coalesce(nullif(l.provider, ''), 'deepseek') AS provider,
    coalesce(nullif(l.task_type, ''), 'student_chat') AS task_type,
    l.model, l.model_version, l.effort, l.online, l.has_scan, coalesce(l.has_attachment, false), l.status,
    l.fallback_from, l.fallback_reason, coalesce(l.tool_calls, '[]'::jsonb),
    l.prompt_tokens, l.completion_tokens, l.reasoning_tokens, l.cache_hit_tokens,
    l.total_tokens, coalesce(l.cost_nano_cny, 0), coalesce(l.cost_usd_micros, 0),
    l.original_cost, coalesce(nullif(l.original_currency, ''), 'CNY'), coalesce(nullif(l.pricing_source, ''), 'official_rate'),
    l.latency_ms, l.created_at
  FROM public.gpaway_analysis_logs l
  LEFT JOIN auth.users u ON u.id = l.user_id
  ORDER BY l.created_at DESC, l.id DESC
  LIMIT least(greatest(coalesce(p_limit, 50), 1), 100);
$$;
REVOKE ALL ON FUNCTION public.gpaway_admin_ai_recent_logs(integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_admin_ai_recent_logs(integer) TO service_role;

DROP FUNCTION IF EXISTS public.gpaway_admin_ai_user_logs(uuid, integer);
CREATE FUNCTION public.gpaway_admin_ai_user_logs(p_user_id uuid, p_limit integer DEFAULT 100)
RETURNS TABLE(
  id bigint, request_id uuid,
  provider text, task_type text, model text, model_version text, effort text,
  online boolean, has_scan boolean, has_attachment boolean, status text,
  fallback_from text, fallback_reason text, tool_calls jsonb,
  prompt_tokens integer, completion_tokens integer, reasoning_tokens integer, cache_hit_tokens integer,
  total_tokens integer, cost_nano_cny bigint, cost_usd_micros bigint,
  original_cost numeric, original_currency text, pricing_source text,
  latency_ms integer, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT
    l.id, l.request_id,
    coalesce(nullif(l.provider, ''), 'deepseek') AS provider,
    coalesce(nullif(l.task_type, ''), 'student_chat') AS task_type,
    l.model, l.model_version, l.effort, l.online, l.has_scan, coalesce(l.has_attachment, false), l.status,
    l.fallback_from, l.fallback_reason, coalesce(l.tool_calls, '[]'::jsonb),
    l.prompt_tokens, l.completion_tokens, l.reasoning_tokens, l.cache_hit_tokens,
    l.total_tokens, coalesce(l.cost_nano_cny, 0), coalesce(l.cost_usd_micros, 0),
    l.original_cost, coalesce(nullif(l.original_currency, ''), 'CNY'), coalesce(nullif(l.pricing_source, ''), 'official_rate'),
    l.latency_ms, l.created_at
  FROM public.gpaway_analysis_logs l
  WHERE l.user_id = p_user_id
  ORDER BY l.created_at DESC, l.id DESC
  LIMIT least(greatest(coalesce(p_limit, 100), 1), 200);
$$;
REVOKE ALL ON FUNCTION public.gpaway_admin_ai_user_logs(uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_admin_ai_user_logs(uuid, integer) TO service_role;

CREATE OR REPLACE FUNCTION public.gpaway_ai_week()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH recent AS (SELECT * FROM public.gpaway_ai_quality WHERE created_at >= now() - interval '7 days'),
  stats AS (
    SELECT
      coalesce(nullif(provider, ''), CASE WHEN model = 'local' THEN 'local' ELSE 'deepseek' END) AS provider,
      model,
      count(*) AS calls,
      count(*) FILTER (WHERE fallback OR fallback_from IS NOT NULL) AS fallbacks,
      count(*) FILTER (WHERE failed) AS failures,
      count(*) FILTER (WHERE vote_value = 1) AS likes,
      count(*) FILTER (WHERE vote_value = -1) AS dislikes,
      percentile_disc(0.5) WITHIN GROUP (ORDER BY latency_ms) AS p50,
      percentile_disc(0.95) WITHIN GROUP (ORDER BY latency_ms) AS p95,
      percentile_disc(0.5) WITHIN GROUP (ORDER BY tokens) AS tokens50,
      percentile_disc(0.95) WITHIN GROUP (ORDER BY tokens) AS tokens95,
      sum(tokens) AS tokens
    FROM recent GROUP BY 1, 2
  ),
  pool AS (
    SELECT kind, count(*) FILTER (WHERE approved IS NULL) AS pending, bool_or(approved) AS accepted,
      max(created_at) FILTER (WHERE approved IS NULL) AS cutoff
    FROM public.gpaway_ai_quality WHERE voted GROUP BY kind
  )
  SELECT jsonb_build_object(
    'stats', (SELECT coalesce(jsonb_agg(stats), '[]'::jsonb) FROM stats),
    'pool', (SELECT coalesce(jsonb_agg(pool), '[]'::jsonb) FROM pool),
    'rules', (SELECT coalesce(jsonb_object_agg(rule, n), '{}'::jsonb) FROM (SELECT rule, count(*) n FROM recent GROUP BY rule) r)
  );
$$;
REVOKE ALL ON FUNCTION public.gpaway_ai_week() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_ai_week() TO service_role;;