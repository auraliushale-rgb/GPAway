-- 1. Shared Knowledge Base documents (admin-managed, never student private files)
CREATE TABLE IF NOT EXISTS public.gpaway_kb_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 240),
  doc_type text NOT NULL DEFAULT 'general' CHECK (doc_type IN (
    'university_ranking', 'grad_program', 'admission_requirement', 'prerequisite_map',
    'syllabus', 'curriculum_plan', 'policy', 'general'
  )),
  category text NOT NULL DEFAULT 'general',
  file_name text,
  mime_type text,
  file_size integer CHECK (file_size IS NULL OR file_size >= 0),
  storage_path text,
  source_url text,
  applicable_year text,
  summary text,
  tags text[] NOT NULL DEFAULT ARRAY[]::text[],
  status text NOT NULL DEFAULT 'uploaded' CHECK (status IN ('uploaded', 'processing', 'indexed', 'failed', 'archived')),
  review_status text NOT NULL DEFAULT 'pending_review' CHECK (review_status IN ('pending_review', 'approved', 'rejected', 'published', 'draft')),
  risk_level text NOT NULL DEFAULT 'medium' CHECK (risk_level IN ('low', 'medium', 'high')),
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version > 0),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  conflict_flags jsonb NOT NULL DEFAULT '[]'::jsonb,
  missing_fields text[] NOT NULL DEFAULT ARRAY[]::text[],
  created_by text,
  updated_by text,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  deleted_at timestamptz
);
CREATE INDEX IF NOT EXISTS idx_kb_documents_status ON public.gpaway_kb_documents (review_status, status, updated_at DESC) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_kb_documents_type ON public.gpaway_kb_documents (doc_type) WHERE deleted_at IS NULL;
ALTER TABLE public.gpaway_kb_documents ENABLE ROW LEVEL SECURITY;

-- 2. Version history & rollback
CREATE TABLE IF NOT EXISTS public.gpaway_kb_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.gpaway_kb_documents(id) ON DELETE CASCADE,
  version_no integer NOT NULL CHECK (version_no > 0),
  storage_path text,
  raw_text text,
  parsed_json jsonb NOT NULL DEFAULT '{}'::jsonb,
  summary text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  change_note text,
  created_by text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_no)
);
ALTER TABLE public.gpaway_kb_versions ENABLE ROW LEVEL SECURITY;

-- 3. Structured KB records (exact lookups: institution, program, GPA threshold, prereqs)
CREATE TABLE IF NOT EXISTS public.gpaway_kb_structured_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.gpaway_kb_documents(id) ON DELETE CASCADE,
  version_no integer NOT NULL DEFAULT 1,
  record_type text NOT NULL,
  institution text,
  program_name text,
  major_field text,
  applicable_year text,
  course_code text,
  wku_candidate_code text,
  gpa_requirement_raw text,
  gpa_4_scale numeric(3, 2),
  gpa_conversion_source text,
  confidence numeric(4, 3),
  verification_status text NOT NULL DEFAULT 'pending_review' CHECK (verification_status IN ('verified', 'pending_review', 'unverified', 'conflict')),
  source_url text,
  page_ref text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kb_structured_pub_type ON public.gpaway_kb_structured_records (published, record_type);
CREATE INDEX IF NOT EXISTS idx_kb_structured_inst_trgm ON public.gpaway_kb_structured_records USING gin (coalesce(institution, '') extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_kb_structured_prog_trgm ON public.gpaway_kb_structured_records USING gin (coalesce(program_name, '') extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_kb_structured_course ON public.gpaway_kb_structured_records (course_code) WHERE course_code IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_kb_structured_doc_ver ON public.gpaway_kb_structured_records (document_id, version_no);
ALTER TABLE public.gpaway_kb_structured_records ENABLE ROW LEVEL SECURITY;

-- 4. Chunks with hybrid keyword + embedding vector index (model-isolated!)
CREATE TABLE IF NOT EXISTS public.gpaway_kb_chunks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.gpaway_kb_documents(id) ON DELETE CASCADE,
  version_no integer NOT NULL DEFAULT 1,
  chunk_index integer NOT NULL,
  content text NOT NULL,
  token_count integer NOT NULL DEFAULT 0,
  page_ref text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  embedding extensions.vector,
  embedding_model text,
  embedding_dim integer,
  search_tsv tsvector GENERATED ALWAYS AS (to_tsvector('simple', coalesce(content, ''))) STORED,
  published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_tsv ON public.gpaway_kb_chunks USING gin (search_tsv);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_trgm ON public.gpaway_kb_chunks USING gin (content extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_doc_ver ON public.gpaway_kb_chunks (document_id, version_no);
CREATE INDEX IF NOT EXISTS idx_kb_chunks_pub_embed ON public.gpaway_kb_chunks (published, embedding_model, embedding_dim);
ALTER TABLE public.gpaway_kb_chunks ENABLE ROW LEVEL SECURITY;

-- 5. Persistent background processing jobs (idempotent, retryable, real progress)
CREATE TABLE IF NOT EXISTS public.gpaway_kb_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid REFERENCES public.gpaway_kb_documents(id) ON DELETE CASCADE,
  idempotency_key text UNIQUE,
  job_type text NOT NULL CHECK (job_type IN ('ingest', 'reparse', 'reindex', 'reindex_all', 'replace')),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed', 'cancelled')),
  progress_pct integer NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
  stage text NOT NULL DEFAULT 'queued',
  stage_message text,
  attempts integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 3,
  error_message text,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  locked_at timestamptz,
  started_at timestamptz,
  finished_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_kb_jobs_status_created ON public.gpaway_kb_jobs (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_kb_jobs_doc ON public.gpaway_kb_jobs (document_id, created_at DESC);
ALTER TABLE public.gpaway_kb_jobs ENABLE ROW LEVEL SECURITY;

-- 6. Admin auto-archive & review rules
CREATE TABLE IF NOT EXISTS public.gpaway_kb_rules (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  auto_archive boolean NOT NULL DEFAULT true,
  auto_publish_low_risk boolean NOT NULL DEFAULT false,
  require_review_categories text[] NOT NULL DEFAULT ARRAY['admission_requirement', 'prerequisite_map', 'grad_program']::text[],
  require_review_on_conflict boolean NOT NULL DEFAULT true,
  require_review_on_privacy boolean NOT NULL DEFAULT true,
  active_embedding_model text,
  active_embedding_dim integer,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.gpaway_kb_rules (singleton) VALUES (true) ON CONFLICT (singleton) DO NOTHING;
ALTER TABLE public.gpaway_kb_rules ENABLE ROW LEVEL SECURITY;

-- 7. Hybrid Search RPC (ONLY published, current-version, non-deleted docs; NEVER mixes vector models)
CREATE OR REPLACE FUNCTION public.gpaway_kb_hybrid_search(
  p_query_text text,
  p_query_embedding extensions.vector DEFAULT NULL,
  p_embedding_model text DEFAULT NULL,
  p_embedding_dim integer DEFAULT NULL,
  p_doc_types text[] DEFAULT NULL,
  p_limit integer DEFAULT 8
)
RETURNS TABLE(
  chunk_id uuid,
  document_id uuid,
  version_no integer,
  title text,
  doc_type text,
  category text,
  source_url text,
  applicable_year text,
  review_status text,
  page_ref text,
  content text,
  score double precision,
  match_mode text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = 'public', 'extensions'
AS $$
  WITH base AS (
    SELECT
      c.id AS chunk_id,
      c.document_id,
      c.version_no,
      d.title,
      d.doc_type,
      d.category,
      d.source_url,
      d.applicable_year,
      d.review_status,
      c.page_ref,
      c.content,
      CASE
        WHEN nullif(btrim(coalesce(p_query_text, '')), '') IS NOT NULL THEN
          greatest(
            ts_rank_cd(c.search_tsv, plainto_tsquery('simple', p_query_text)),
            similarity(c.content, p_query_text) * 0.8 + similarity(d.title, p_query_text) * 1.2
          )::double precision
        ELSE 0.0
      END AS kw_score,
      CASE
        WHEN p_query_embedding IS NOT NULL
             AND p_embedding_model IS NOT NULL
             AND c.embedding IS NOT NULL
             AND c.embedding_model = p_embedding_model
             AND c.embedding_dim = p_embedding_dim
        THEN (1.0 - (c.embedding <=> p_query_embedding))::double precision
        ELSE NULL
      END AS vec_score
    FROM public.gpaway_kb_chunks c
    JOIN public.gpaway_kb_documents d ON d.id = c.document_id
    WHERE d.deleted_at IS NULL
      AND d.review_status = 'published'
      AND c.published = true
      AND c.version_no = d.current_version
      AND (p_doc_types IS NULL OR array_length(p_doc_types, 1) IS NULL OR d.doc_type = ANY(p_doc_types))
  )
  SELECT
    b.chunk_id,
    b.document_id,
    b.version_no,
    b.title,
    b.doc_type,
    b.category,
    b.source_url,
    b.applicable_year,
    b.review_status,
    b.page_ref,
    b.content,
    (coalesce(b.vec_score, 0.0) * 0.65 + b.kw_score * 0.35)::double precision AS score,
    CASE
      WHEN b.vec_score IS NOT NULL AND b.kw_score > 0.05 THEN 'hybrid'
      WHEN b.vec_score IS NOT NULL THEN 'semantic'
      ELSE 'keyword'
    END AS match_mode
  FROM base b
  WHERE (b.vec_score IS NOT NULL AND b.vec_score > 0.25) OR b.kw_score > 0.05
  ORDER BY score DESC
  LIMIT least(greatest(coalesce(p_limit, 8), 1), 30);
$$;

REVOKE ALL ON FUNCTION public.gpaway_kb_hybrid_search(text, extensions.vector, text, integer, text[], integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.gpaway_kb_hybrid_search(text, extensions.vector, text, integer, text[], integer) TO service_role;
;