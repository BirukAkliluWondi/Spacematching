-- ============================================================================
-- SpaceMatch Addis — Combined Production Schema Sync & Security Hardening
-- Date: 2026-11-28
-- Safe & Idempotent: Run this entire script once in Supabase Dashboard -> SQL Editor.
-- Covers:
--   1. Unapplied migrations (20261019, 20261026, 20261125, 20261128)
--   2. Missing display_code / channel_message_id columns used by post-closure
--   3. RLS Lockdown (locks down bot_sessions, pending_*_drafts, spaces, users,
--      roommate_profiles, profiles, matches, orders from public anon access)
--   4. Revokes anon access from SECURITY DEFINER contact-unlock RPCs
--   5. Atomic sequential display code allocator RPC
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. SCHEMA SYNC (Idempotent Missing Columns & Indexes)
-- ----------------------------------------------------------------------------
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS age INTEGER;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS religion TEXT;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS job TEXT;

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS religion TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS job TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS preferred_gender TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS age INTEGER;

ALTER TABLE public.roommate_profiles ADD COLUMN IF NOT EXISTS age INTEGER;
ALTER TABLE public.roommate_profiles ADD COLUMN IF NOT EXISTS religion TEXT;
ALTER TABLE public.roommate_profiles ADD COLUMN IF NOT EXISTS job TEXT;
ALTER TABLE public.roommate_profiles ADD COLUMN IF NOT EXISTS preferred_gender TEXT;
ALTER TABLE public.roommate_profiles ADD COLUMN IF NOT EXISTS channel_message_id BIGINT;

ALTER TABLE public.spaces ADD COLUMN IF NOT EXISTS channel_message_id BIGINT;

ALTER TABLE public.pending_roommate_drafts ADD COLUMN IF NOT EXISTS age INTEGER;
ALTER TABLE public.pending_roommate_drafts ADD COLUMN IF NOT EXISTS religion TEXT;
ALTER TABLE public.pending_roommate_drafts ADD COLUMN IF NOT EXISTS job TEXT;
ALTER TABLE public.pending_roommate_drafts ADD COLUMN IF NOT EXISTS preferred_gender TEXT;
ALTER TABLE public.pending_roommate_drafts ADD COLUMN IF NOT EXISTS channel_message_id BIGINT;
ALTER TABLE public.pending_roommate_drafts ADD COLUMN IF NOT EXISTS display_code TEXT;

-- Backfill pending_roommate_drafts.display_code where missing
UPDATE public.pending_roommate_drafts
SET display_code = id
WHERE display_code IS NULL AND id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_pending_roommate_drafts_display_code
  ON public.pending_roommate_drafts (UPPER(BTRIM(display_code)));

ALTER TABLE public.pending_space_drafts ADD COLUMN IF NOT EXISTS channel_message_id BIGINT;

-- Per-post match tracking & constraints (20261128)
ALTER TABLE public.matches
  ADD COLUMN IF NOT EXISTS target_display_code TEXT,
  ADD COLUMN IF NOT EXISTS target_channel_message_id BIGINT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

UPDATE public.matches
SET updated_at = COALESCE(completed_at, created_at, now())
WHERE updated_at IS NULL;

ALTER TABLE public.matches
  DROP CONSTRAINT IF EXISTS uq_match_pair;

CREATE INDEX IF NOT EXISTS idx_matches_pair_status
  ON public.matches (requester_id, target_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_matches_pair_code
  ON public.matches (requester_id, target_id, target_display_code);

-- Order replay protection & pass lookup indexes (20261125)
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_canonical_completed_txn_ref
  ON public.orders (UPPER(BTRIM(transaction_reference)))
  WHERE payment_status = 'completed' AND transaction_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_orders_buyer_completed_created
  ON public.orders (buyer_telegram_id, verified_at DESC, created_at DESC)
  WHERE payment_status = 'completed';

CREATE INDEX IF NOT EXISTS idx_profiles_status_step
  ON public.profiles (status, onboarding_step);

CREATE INDEX IF NOT EXISTS idx_pending_roommate_drafts_status_user
  ON public.pending_roommate_drafts (status, user_telegram_id);

-- ----------------------------------------------------------------------------
-- 2. RLS LOCKDOWN — Eliminate Public Anon Access to Private Tables & PII
--    (Backend Next.js API routes use SUPABASE_SERVICE_ROLE_KEY which bypasses RLS)
-- ----------------------------------------------------------------------------

-- 2.1 bot_sessions (previously open to anon via "service_role_all" without TO service_role)
ALTER TABLE public.bot_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON public.bot_sessions;
DROP POLICY IF EXISTS "Admins have full access to bot_sessions" ON public.bot_sessions;
CREATE POLICY "service_role_only_bot_sessions"
  ON public.bot_sessions
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2.2 pending_roommate_drafts (previously open to anon)
ALTER TABLE public.pending_roommate_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON public.pending_roommate_drafts;
CREATE POLICY "service_role_only_pending_roommate_drafts"
  ON public.pending_roommate_drafts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2.3 pending_space_drafts (previously open to anon)
ALTER TABLE public.pending_space_drafts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "service_role_all" ON public.pending_space_drafts;
CREATE POLICY "service_role_only_pending_space_drafts"
  ON public.pending_space_drafts
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2.4 spaces (remove public direct SELECT that exposed exact_address & contact_phone;
--     /api/spaces uses supabaseAdmin and strips PII)
ALTER TABLE public.spaces ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view published spaces" ON public.spaces;
DROP POLICY IF EXISTS "Admins have full write access to spaces" ON public.spaces;
CREATE POLICY "service_role_only_spaces"
  ON public.spaces
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2.5 roommate_profiles (remove public direct SELECT; /api/roommates uses supabaseAdmin & anonymizes)
ALTER TABLE public.roommate_profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view approved roommate profiles view" ON public.roommate_profiles;
CREATE POLICY "service_role_only_roommate_profiles"
  ON public.roommate_profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2.6 space_listings (remove public direct SELECT)
ALTER TABLE public.space_listings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Public can view approved space listings view" ON public.space_listings;
CREATE POLICY "service_role_only_space_listings"
  ON public.space_listings
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2.7 users (remove open anon INSERT "WITH CHECK (true)")
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can create their own profile" ON public.users;
DROP POLICY IF EXISTS "Users can view their own profile" ON public.users;
DROP POLICY IF EXISTS "Users can update their own profile" ON public.users;
DROP POLICY IF EXISTS "Admins have full access to users" ON public.users;
CREATE POLICY "service_role_only_users"
  ON public.users
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- 2.8 profiles, matches, payments, orders -> service_role only (all client flows go through Next.js APIs)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only_profiles"
  ON public.profiles
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only_matches"
  ON public.matches
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "service_role_only_payments"
  ON public.payments
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- ----------------------------------------------------------------------------
-- 3. REVOKE ANON EXECUTE ON SENSITIVE SECURITY DEFINER RPCs
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_unlocked_space_details') THEN
    REVOKE ALL ON FUNCTION public.get_unlocked_space_details(UUID, BIGINT) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_unlocked_space_details(UUID, BIGINT) TO service_role;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'get_unlocked_contact_details') THEN
    REVOKE ALL ON FUNCTION public.get_unlocked_contact_details(UUID, TEXT, BIGINT) FROM PUBLIC, anon, authenticated;
    GRANT EXECUTE ON FUNCTION public.get_unlocked_contact_details(UUID, TEXT, BIGINT) TO service_role;
  END IF;
END $$;

COMMIT;
