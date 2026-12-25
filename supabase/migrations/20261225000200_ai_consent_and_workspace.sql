-- 1. Independent AI first-time enablement consent
CREATE TABLE IF NOT EXISTS public.gpaway_ai_consents (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  consent_version text NOT NULL,
  status text NOT NULL CHECK (status IN ('granted', 'withdrawn')),
  scopes jsonb NOT NULL DEFAULT '{}'::jsonb,
  allow_vision_raw_image boolean NOT NULL DEFAULT true,
  authorized_providers text[] NOT NULL DEFAULT ARRAY['scnet', 'deepseek']::text[],
  granted_at timestamptz,
  withdrawn_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.gpaway_ai_consents ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.gpaway_ai_consent_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('grant', 'withdraw', 'reconfirm')),
  consent_version text NOT NULL,
  scopes jsonb NOT NULL DEFAULT '{}'::jsonb,
  user_agent text,
  ip_hash text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_consent_audit_user ON public.gpaway_ai_consent_audit (user_id, created_at DESC);
ALTER TABLE public.gpaway_ai_consent_audit ENABLE ROW LEVEL SECURITY;

-- 2. Server-side chat sessions (Free 1 day, Plus 1 year, Pro long-term)
CREATE TABLE IF NOT EXISTS public.gpaway_ai_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL DEFAULT '新对话' CHECK (length(title) <= 200),
  pinned boolean NOT NULL DEFAULT false,
  last_model text,
  last_provider text,
  message_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz,
  expires_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_ai_sessions_user_updated ON public.gpaway_ai_sessions (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_sessions_expires ON public.gpaway_ai_sessions (expires_at) WHERE expires_at IS NOT NULL;
ALTER TABLE public.gpaway_ai_sessions ENABLE ROW LEVEL SECURITY;

-- 3. Server-side chat messages with structured cards, real execution steps, sources & attachments
CREATE TABLE IF NOT EXISTS public.gpaway_ai_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id uuid NOT NULL REFERENCES public.gpaway_ai_sessions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  provider text,
  model text,
  model_label text,
  model_version text,
  fallback_info jsonb,
  steps jsonb NOT NULL DEFAULT '[]'::jsonb,
  cards jsonb NOT NULL DEFAULT '[]'::jsonb,
  sources jsonb NOT NULL DEFAULT '[]'::jsonb,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  usage jsonb,
  feedback_id uuid,
  vote smallint CHECK (vote IS NULL OR vote IN (-1, 1)),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_messages_session_created ON public.gpaway_ai_messages (session_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_ai_messages_user_created ON public.gpaway_ai_messages (user_id, created_at DESC);
ALTER TABLE public.gpaway_ai_messages ENABLE ROW LEVEL SECURITY;

-- 4. Private student AI attachments (strictly isolated from shared KB)
CREATE TABLE IF NOT EXISTS public.gpaway_ai_attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.gpaway_ai_sessions(id) ON DELETE SET NULL,
  message_id uuid REFERENCES public.gpaway_ai_messages(id) ON DELETE SET NULL,
  kind text NOT NULL CHECK (kind IN ('image', 'file')),
  file_name text NOT NULL CHECK (length(file_name) <= 255),
  mime_type text NOT NULL,
  file_size integer NOT NULL CHECK (file_size >= 0 AND file_size <= 15728640),
  storage_path text NOT NULL,
  extracted_text text,
  parse_status text NOT NULL DEFAULT 'pending' CHECK (parse_status IN ('pending', 'ready', 'failed')),
  parse_error text,
  privacy_mode text NOT NULL DEFAULT 'original' CHECK (privacy_mode IN ('original', 'text_only')),
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_ai_attachments_user_created ON public.gpaway_ai_attachments (user_id, created_at DESC);
ALTER TABLE public.gpaway_ai_attachments ENABLE ROW LEVEL SECURITY;

-- 5. Undo snapshots for AI-confirmed academic plan changes
CREATE TABLE IF NOT EXISTS public.gpaway_ai_plan_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  session_id uuid REFERENCES public.gpaway_ai_sessions(id) ON DELETE SET NULL,
  message_id uuid,
  previous_state jsonb NOT NULL,
  previous_revision bigint,
  applied_patch jsonb NOT NULL,
  reverted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ai_plan_snapshots_user ON public.gpaway_ai_plan_snapshots (user_id, created_at DESC);
ALTER TABLE public.gpaway_ai_plan_snapshots ENABLE ROW LEVEL SECURITY;

-- 6. Private Storage Buckets
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES
  ('gpaway-ai-kb', 'gpaway-ai-kb', false, 26214400),
  ('gpaway-ai-attachments', 'gpaway-ai-attachments', false, 15728640)
ON CONFLICT (id) DO NOTHING;
;