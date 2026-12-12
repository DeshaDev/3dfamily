-- Hikaya & Game (حكاية ولعبة لطفلك) — Supabase Schema
-- Run this once in your Supabase Dashboard -> SQL Editor.
-- All tables enable Row Level Security (RLS) with zero public/anon policies so
-- child data and private share tokens are ONLY accessible through your backend server
-- using SUPABASE_SECRET_KEY.

CREATE TABLE IF NOT EXISTS public.parent_profiles (
  profile_key_hash TEXT PRIMARY KEY,
  child_json TEXT NOT NULL,
  prepaid_credits INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  profile_key_hash TEXT NOT NULL,
  product_id TEXT NOT NULL,
  offer_id TEXT NOT NULL,
  currency TEXT NOT NULL,
  amount_minor INTEGER NOT NULL,
  amount_formatted TEXT NOT NULL,
  payment_provider TEXT NOT NULL,
  payment_status TEXT NOT NULL,
  stripe_session_id TEXT,
  experience_id TEXT,
  draft_payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  paid_at TEXT
);

CREATE TABLE IF NOT EXISTS public.experiences (
  id TEXT PRIMARY KEY,
  access_token TEXT NOT NULL,
  profile_key_hash TEXT NOT NULL,
  order_id TEXT,
  payment_status TEXT NOT NULL,
  currency TEXT NOT NULL,
  amount_formatted TEXT NOT NULL,
  product_id TEXT NOT NULL,
  offer_id TEXT NOT NULL,
  includes_game INTEGER NOT NULL,
  title_ar TEXT NOT NULL,
  learning_goal_ar TEXT NOT NULL,
  is_custom_personalized INTEGER NOT NULL,
  story_source TEXT NOT NULL DEFAULT 'template',
  story_source_note_ar TEXT,
  auto_generate_child_scenes INTEGER NOT NULL DEFAULT 0,
  child_json TEXT NOT NULL,
  story_pages_json TEXT NOT NULL,
  custom_scenarios_json TEXT,
  page_scene_urls_json TEXT NOT NULL,
  page_audio_urls_json TEXT NOT NULL,
  parent_summary_json TEXT NOT NULL,
  completed_story INTEGER NOT NULL DEFAULT 0,
  completed_game INTEGER NOT NULL DEFAULT 0,
  game_score INTEGER,
  game_max_score INTEGER,
  chosen_branch TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

-- Fallback media table (used automatically if private Storage bucket creation is restricted)
CREATE TABLE IF NOT EXISTS public.media_blobs (
  filename TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  data_base64 TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_experiences_profile_hash
  ON public.experiences (profile_key_hash, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_stripe_session
  ON public.orders (stripe_session_id);

-- Strict Row Level Security: block all direct browser/anon access by default.
-- Only the server-side SUPABASE_SECRET_KEY (which bypasses RLS) accesses these tables.
ALTER TABLE public.parent_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.media_blobs ENABLE ROW LEVEL SECURITY;
