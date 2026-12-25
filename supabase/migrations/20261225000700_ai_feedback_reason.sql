ALTER TABLE public.gpaway_ai_messages
  ADD COLUMN IF NOT EXISTS feedback_reason text,
  ADD COLUMN IF NOT EXISTS feedback_note text;
