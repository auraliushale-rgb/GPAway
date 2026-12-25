CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- 1. Dynamic model configurations (SCNet overrides, DeepSeek, custom endpoints)
CREATE TABLE IF NOT EXISTS public.gpaway_ai_model_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (length(btrim(slug)) BETWEEN 2 AND 100),
  display_name text NOT NULL CHECK (length(btrim(display_name)) BETWEEN 1 AND 120),
  provider text NOT NULL CHECK (provider IN ('scnet', 'deepseek', 'custom')),
  base_url text,
  model_id text NOT NULL CHECK (length(btrim(model_id)) BETWEEN 1 AND 160),
  api_key_enc text,
  use_case text NOT NULL DEFAULT 'chat' CHECK (use_case IN ('chat', 'admin_archive', 'embedding')),
  enabled boolean NOT NULL DEFAULT true,
  is_default boolean NOT NULL DEFAULT false,
  capabilities jsonb NOT NULL DEFAULT '{}'::jsonb,
  version_label text,
  override_of text,
  sort_order integer NOT NULL DEFAULT 100,
  last_test_ok boolean,
  last_tested_at timestamptz,
  last_test_error text,
  updated_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.gpaway_ai_model_configs ENABLE ROW LEVEL SECURITY;

-- 2. Cached dynamically discovered model catalogs per provider
CREATE TABLE IF NOT EXISTS public.gpaway_ai_models_cache (
  provider text PRIMARY KEY,
  models jsonb NOT NULL DEFAULT '[]'::jsonb,
  fetched_at timestamptz NOT NULL DEFAULT now(),
  error text
);
ALTER TABLE public.gpaway_ai_models_cache ENABLE ROW LEVEL SECURITY;

-- 3. Provider state & cumulative budget control (SCNet 100 USD cumulative stage cap)
CREATE TABLE IF NOT EXISTS public.gpaway_ai_provider_state (
  provider text PRIMARY KEY CHECK (provider IN ('scnet', 'deepseek', 'custom')),
  enabled boolean NOT NULL DEFAULT true,
  budget_limit_usd numeric(14, 6),
  budget_currency text NOT NULL DEFAULT 'USD',
  spent_usd_micros bigint NOT NULL DEFAULT 0 CHECK (spent_usd_micros >= 0),
  reserved_usd_micros bigint NOT NULL DEFAULT 0 CHECK (reserved_usd_micros >= 0),
  voucher_status text NOT NULL DEFAULT 'unverified' CHECK (voucher_status IN ('unverified', 'active', 'exhausted', 'expired')),
  voucher_note text,
  voucher_amount_original numeric(14, 4),
  voucher_currency text,
  voucher_expires_at timestamptz,
  official_balance jsonb,
  fx_rate_cny_per_usd numeric(10, 6),
  fx_source text,
  fx_updated_at timestamptz,
  auto_stop_on_budget boolean NOT NULL DEFAULT true,
  default_chat_model text,
  default_archive_model text,
  default_embedding_model text,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.gpaway_ai_provider_state ENABLE ROW LEVEL SECURITY;

INSERT INTO public.gpaway_ai_provider_state (provider, enabled, budget_limit_usd, budget_currency, voucher_status, voucher_note, auto_stop_on_budget)
VALUES
  ('scnet', true, 100, 'USD', 'unverified', '本阶段 SCNet 累计预算 100 USD（非每月重置）。无法自动核实官方代金券状态时启用保守预算控制。', true),
  ('deepseek', true, NULL, 'CNY', 'unverified', 'DeepSeek 官方备用模型服务（支持官方余额接口实时查询）。', false)
ON CONFLICT (provider) DO NOTHING;

-- 4. Cumulative budget ledger for idempotent reserve / settle / release
CREATE TABLE IF NOT EXISTS public.gpaway_ai_budget_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL UNIQUE,
  provider text NOT NULL,
  model text NOT NULL,
  task_type text NOT NULL CHECK (task_type IN ('student_chat', 'admin_archive', 'kb_embedding', 'admin_test')),
  user_id uuid,
  admin_username text,
  status text NOT NULL CHECK (status IN ('reserved', 'settled', 'released')),
  reserved_usd_micros bigint NOT NULL DEFAULT 0 CHECK (reserved_usd_micros >= 0),
  actual_usd_micros bigint NOT NULL DEFAULT 0 CHECK (actual_usd_micros >= 0),
  original_cost numeric(18, 8) NOT NULL DEFAULT 0,
  original_currency text NOT NULL DEFAULT 'USD',
  fx_rate numeric(10, 6),
  fx_source text,
  pricing_source text NOT NULL DEFAULT 'conservative_estimate',
  prompt_tokens integer NOT NULL DEFAULT 0,
  completion_tokens integer NOT NULL DEFAULT 0,
  reasoning_tokens integer NOT NULL DEFAULT 0,
  cache_hit_tokens integer NOT NULL DEFAULT 0,
  total_tokens integer NOT NULL DEFAULT 0,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '120 seconds'),
  created_at timestamptz NOT NULL DEFAULT now(),
  settled_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_ai_budget_ledger_provider_created ON public.gpaway_ai_budget_ledger (provider, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_budget_ledger_status_exp ON public.gpaway_ai_budget_ledger (status, expires_at) WHERE status = 'reserved';
ALTER TABLE public.gpaway_ai_budget_ledger ENABLE ROW LEVEL SECURITY;

-- 5. Extend gpaway_analysis_logs for multi-provider, fallback, tools, admin tasks & USD/original cost
ALTER TABLE public.gpaway_analysis_logs ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE public.gpaway_analysis_logs
  ADD COLUMN IF NOT EXISTS provider text NOT NULL DEFAULT 'deepseek',
  ADD COLUMN IF NOT EXISTS task_type text NOT NULL DEFAULT 'student_chat',
  ADD COLUMN IF NOT EXISTS model_version text,
  ADD COLUMN IF NOT EXISTS fallback_from text,
  ADD COLUMN IF NOT EXISTS fallback_reason text,
  ADD COLUMN IF NOT EXISTS tool_calls jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS cost_usd_micros bigint NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS original_cost numeric(18, 8),
  ADD COLUMN IF NOT EXISTS original_currency text NOT NULL DEFAULT 'CNY',
  ADD COLUMN IF NOT EXISTS fx_rate numeric(10, 6),
  ADD COLUMN IF NOT EXISTS pricing_source text NOT NULL DEFAULT 'official_rate',
  ADD COLUMN IF NOT EXISTS session_id uuid,
  ADD COLUMN IF NOT EXISTS has_attachment boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_analysis_logs_provider_created ON public.gpaway_analysis_logs (provider, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_analysis_logs_task_created ON public.gpaway_analysis_logs (task_type, created_at DESC);

-- 6. Extend gpaway_ai_quality to allow dynamic model IDs & upvote/downvote
ALTER TABLE public.gpaway_ai_quality DROP CONSTRAINT IF EXISTS gpaway_ai_quality_model_check;
ALTER TABLE public.gpaway_ai_quality
  ADD COLUMN IF NOT EXISTS provider text,
  ADD COLUMN IF NOT EXISTS fallback_from text,
  ADD COLUMN IF NOT EXISTS tools_used text[] NOT NULL DEFAULT ARRAY[]::text[],
  ADD COLUMN IF NOT EXISTS vote_value smallint CHECK (vote_value IS NULL OR vote_value IN (-1, 1)),
  ADD COLUMN IF NOT EXISTS session_id uuid;

-- 7. Atomic SCNet cumulative budget RPCs
CREATE OR REPLACE FUNCTION public.gpaway_scnet_budget_reserve(
  p_request_id uuid,
  p_task_type text,
  p_model text,
  p_estimated_usd_micros bigint,
  p_limit_usd_micros bigint DEFAULT NULL,
  p_user_id uuid DEFAULT NULL,
  p_admin text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_state public.gpaway_ai_provider_state%rowtype;
  v_existing public.gpaway_ai_budget_ledger%rowtype;
  v_expired_sum bigint := 0;
  v_limit bigint;
  v_est bigint := greatest(coalesce(p_estimated_usd_micros, 0), 1000);
BEGIN
  IF p_request_id IS NULL THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'invalid_request');
  END IF;

  INSERT INTO public.gpaway_ai_provider_state (provider, enabled, budget_limit_usd, budget_currency)
  VALUES ('scnet', true, 100, 'USD')
  ON CONFLICT (provider) DO NOTHING;

  SELECT * INTO v_state
  FROM public.gpaway_ai_provider_state
  WHERE provider = 'scnet'
  FOR UPDATE;

  -- Idempotency check
  SELECT * INTO v_existing FROM public.gpaway_ai_budget_ledger WHERE request_id = p_request_id;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'allowed', v_existing.status IN ('reserved', 'settled'),
      'reason', CASE WHEN v_existing.status = 'released' THEN 'released' ELSE 'ok' END,
      'idempotent', true,
      'spent_usd_micros', v_state.spent_usd_micros,
      'reserved_usd_micros', v_state.reserved_usd_micros
    );
  END IF;

  -- Reclaim expired reservations to prevent deadlocked budget
  WITH reclaimed AS (
    UPDATE public.gpaway_ai_budget_ledger
    SET status = 'released', settled_at = now()
    WHERE provider = 'scnet' AND status = 'reserved' AND expires_at <= now()
    RETURNING reserved_usd_micros
  )
  SELECT coalesce(sum(reserved_usd_micros), 0)::bigint INTO v_expired_sum FROM reclaimed;

  IF v_expired_sum > 0 THEN
    v_state.reserved_usd_micros := greatest(0, v_state.reserved_usd_micros - v_expired_sum);
    UPDATE public.gpaway_ai_provider_state
    SET reserved_usd_micros = v_state.reserved_usd_micros, updated_at = now()
    WHERE provider = 'scnet';
  END IF;

  IF NOT v_state.enabled THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'provider_disabled',
      'spent_usd_micros', v_state.spent_usd_micros, 'reserved_usd_micros', v_state.reserved_usd_micros);
  END IF;

  IF v_state.voucher_status = 'exhausted' THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'voucher_exhausted',
      'spent_usd_micros', v_state.spent_usd_micros, 'reserved_usd_micros', v_state.reserved_usd_micros);
  END IF;

  IF v_state.voucher_status = 'expired' OR (v_state.voucher_expires_at IS NOT NULL AND v_state.voucher_expires_at <= now()) THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'voucher_expired',
      'spent_usd_micros', v_state.spent_usd_micros, 'reserved_usd_micros', v_state.reserved_usd_micros);
  END IF;

  v_limit := coalesce(
    p_limit_usd_micros,
    CASE WHEN v_state.budget_limit_usd IS NOT NULL THEN round(v_state.budget_limit_usd * 1000000)::bigint ELSE 100000000::bigint END
  );

  IF v_state.auto_stop_on_budget AND (v_state.spent_usd_micros + v_state.reserved_usd_micros + v_est > v_limit) THEN
    RETURN jsonb_build_object(
      'allowed', false,
      'reason', 'budget_limit_reached',
      'limit_usd_micros', v_limit,
      'spent_usd_micros', v_state.spent_usd_micros,
      'reserved_usd_micros', v_state.reserved_usd_micros,
      'remaining_usd_micros', greatest(0, v_limit - v_state.spent_usd_micros - v_state.reserved_usd_micros)
    );
  END IF;

  INSERT INTO public.gpaway_ai_budget_ledger (
    request_id, provider, model, task_type, user_id, admin_username, status,
    reserved_usd_micros, expires_at
  ) VALUES (
    p_request_id, 'scnet', coalesce(nullif(p_model, ''), 'unknown'),
    CASE WHEN p_task_type IN ('student_chat', 'admin_archive', 'kb_embedding', 'admin_test') THEN p_task_type ELSE 'student_chat' END,
    p_user_id, left(p_admin, 60), 'reserved',
    v_est, now() + interval '150 seconds'
  );

  UPDATE public.gpaway_ai_provider_state
  SET reserved_usd_micros = reserved_usd_micros + v_est, updated_at = now()
  WHERE provider = 'scnet';

  RETURN jsonb_build_object(
    'allowed', true,
    'reason', 'ok',
    'limit_usd_micros', v_limit,
    'spent_usd_micros', v_state.spent_usd_micros,
    'reserved_usd_micros', v_state.reserved_usd_micros + v_est,
    'remaining_usd_micros', greatest(0, v_limit - v_state.spent_usd_micros - v_state.reserved_usd_micros - v_est)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.gpaway_scnet_budget_settle(
  p_request_id uuid,
  p_actual_usd_micros bigint,
  p_original_cost numeric,
  p_original_currency text,
  p_fx_rate numeric,
  p_fx_source text,
  p_pricing_source text,
  p_prompt integer,
  p_completion integer,
  p_reasoning integer,
  p_cache integer,
  p_total integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ledger public.gpaway_ai_budget_ledger%rowtype;
  v_actual bigint := greatest(coalesce(p_actual_usd_micros, 0), 0);
  v_state public.gpaway_ai_provider_state%rowtype;
BEGIN
  SELECT * INTO v_state FROM public.gpaway_ai_provider_state WHERE provider = 'scnet' FOR UPDATE;
  SELECT * INTO v_ledger FROM public.gpaway_ai_budget_ledger WHERE request_id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'reason', 'missing');
  END IF;
  IF v_ledger.status = 'settled' THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'spent_usd_micros', v_state.spent_usd_micros);
  END IF;

  IF v_ledger.status = 'reserved' THEN
    UPDATE public.gpaway_ai_provider_state
    SET reserved_usd_micros = greatest(0, reserved_usd_micros - v_ledger.reserved_usd_micros),
        spent_usd_micros = spent_usd_micros + v_actual,
        updated_at = now()
    WHERE provider = 'scnet'
    RETURNING * INTO v_state;
  ELSE
    -- Was released earlier due to timeout but upstream succeeded; still reconcile spend.
    UPDATE public.gpaway_ai_provider_state
    SET spent_usd_micros = spent_usd_micros + v_actual,
        updated_at = now()
    WHERE provider = 'scnet'
    RETURNING * INTO v_state;
  END IF;

  UPDATE public.gpaway_ai_budget_ledger
  SET status = 'settled',
      actual_usd_micros = v_actual,
      original_cost = coalesce(p_original_cost, 0),
      original_currency = coalesce(nullif(p_original_currency, ''), 'USD'),
      fx_rate = p_fx_rate,
      fx_source = p_fx_source,
      pricing_source = coalesce(nullif(p_pricing_source, ''), 'conservative_estimate'),
      prompt_tokens = greatest(coalesce(p_prompt, 0), 0),
      completion_tokens = greatest(coalesce(p_completion, 0), 0),
      reasoning_tokens = greatest(coalesce(p_reasoning, 0), 0),
      cache_hit_tokens = greatest(coalesce(p_cache, 0), 0),
      total_tokens = greatest(coalesce(p_total, 0), 0),
      settled_at = now()
  WHERE request_id = p_request_id;

  RETURN jsonb_build_object(
    'ok', true,
    'spent_usd_micros', v_state.spent_usd_micros,
    'reserved_usd_micros', v_state.reserved_usd_micros
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.gpaway_scnet_budget_release(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_ledger public.gpaway_ai_budget_ledger%rowtype;
BEGIN
  PERFORM 1 FROM public.gpaway_ai_provider_state WHERE provider = 'scnet' FOR UPDATE;
  SELECT * INTO v_ledger FROM public.gpaway_ai_budget_ledger WHERE request_id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', true, 'missing', true);
  END IF;
  IF v_ledger.status <> 'reserved' THEN
    RETURN jsonb_build_object('ok', true, 'status', v_ledger.status);
  END IF;

  UPDATE public.gpaway_ai_provider_state
  SET reserved_usd_micros = greatest(0, reserved_usd_micros - v_ledger.reserved_usd_micros),
      updated_at = now()
  WHERE provider = 'scnet';

  UPDATE public.gpaway_ai_budget_ledger
  SET status = 'released', settled_at = now()
  WHERE request_id = p_request_id;

  RETURN jsonb_build_object('ok', true, 'released', true);
END;
$$;

REVOKE ALL ON FUNCTION public.gpaway_scnet_budget_reserve(uuid, text, text, bigint, bigint, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_scnet_budget_reserve(uuid, text, text, bigint, bigint, uuid, text) TO service_role;

REVOKE ALL ON FUNCTION public.gpaway_scnet_budget_settle(uuid, bigint, numeric, text, numeric, text, text, integer, integer, integer, integer, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_scnet_budget_settle(uuid, bigint, numeric, text, numeric, text, text, integer, integer, integer, integer, integer) TO service_role;

REVOKE ALL ON FUNCTION public.gpaway_scnet_budget_release(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_scnet_budget_release(uuid) TO service_role;
;