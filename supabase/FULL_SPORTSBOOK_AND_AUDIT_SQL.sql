-- ============================================================================
-- NOVAKENO / NOVVABET — COMPLETE SELF-CONTAINED SUPABASE SQL SCRIPT
-- ============================================================================
-- Target: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Website: https://novvabet.com
--
-- SAFE & IDEMPOTENT:
--   * Preserves ALL existing users, auth records, wallets, ledger entries,
--     TIER_SURPRISE_BONUS, Keno rounds/tickets, admin accounts, and settings.
--   * Zero DROP TABLE, TRUNCATE, DELETE, or data resets.
--   * Wrapped in BEGIN ... COMMIT for atomic execution.
--
-- INCLUDES:
--   1. Core Audit Repairs (config.keno_maintenance, ledger CHECK constraint
--      preserving TIER_SURPRISE_BONUS, canonical 4-param admin_upsert_role,
--      direct client write locks on wallets & ledger)
--   2. Complete Sportsbook Schema aligned with docs/supabase-data.js,
--      docs/app.js, docs/football-data.js, and sportsbook-proxy:
--        - public.sportsbook_settings
--        - public.sportsbook_market_states
--        - public.sportsbook_virtual_wallets  (isolated vIQD balance)
--        - public.sportsbook_bets
--        - public.sportsbook_bet_selections
--        - public.sportsbook_settlement_records (immutable settlement audit)
--        - public.sportsbook_favorites
--        - public.sportsbook_provider_logs
--        - public.sportsbook_suspension_logs
--        - public.sportsbook_security_logs
--      (Note: Countries, leagues, matches, and live odds are fetched live from
--       ESPN via sportsbook-proxy and are intentionally not duplicated here.)
--   3. Strict Row Level Security (RLS), explicit GRANT / REVOKE, safe
--      SECURITY DEFINER search_path = public, pg_temp
--   4. All 7 Server-Authoritative Sportsbook RPCs:
--        - sportsbook_get_public_config
--        - sportsbook_place_bet
--        - sportsbook_settle_bet
--        - sportsbook_admin_update_settings
--        - sportsbook_admin_set_market_state
--        - sportsbook_get_user_bets
--        - sportsbook_admin_get_monitoring
--   5. PostgREST schema cache reload notification
--   6. Read-only verification SELECT queries at the end
--
-- IMPORTANT NOTE:
--   Running SQL does NOT deploy Edge Functions (sportsbook-proxy) or publish
--   updated frontend files from /docs/. Those remain separate actions.
-- ============================================================================

BEGIN;

-- ============================================================================
-- 0. Extensions & Pre-Flight Safety Checks
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

DO $$
BEGIN
  IF to_regclass('public.profiles') IS NULL
     OR to_regclass('public.user_roles') IS NULL
     OR to_regclass('public.wallets') IS NULL
     OR to_regclass('public.ledger') IS NULL
     OR to_regclass('public.config') IS NULL THEN
    RAISE EXCEPTION 'CORE_SCHEMA_MISSING: Existing NovaKeno tables (profiles, user_roles, wallets, ledger, config) must exist before running this script.';
  END IF;

  IF to_regprocedure('public.is_pro_admin(uuid)') IS NULL
     OR to_regprocedure('public.is_active_user(uuid)') IS NULL
     OR to_regprocedure('public.tg_set_updated_at()') IS NULL THEN
    RAISE EXCEPTION 'CORE_HELPERS_MISSING: Existing helper functions (is_pro_admin, is_active_user, tg_set_updated_at) must exist before running this script.';
  END IF;
END $$;

-- ============================================================================
-- 1. Core Audit Repairs (Keno Preservation + Wallet/Ledger Lock + Role RPC)
-- ============================================================================
ALTER TABLE public.config
  ADD COLUMN IF NOT EXISTS keno_maintenance boolean NOT NULL DEFAULT false;

-- Safely replace entry_type CHECK constraint while preserving ALL existing
-- Keno / wallet / TIER_SURPRISE_BONUS types and adding Sportsbook types.
DO $$
DECLARE
  v_con text;
BEGIN
  FOR v_con IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.ledger'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%entry_type%'
  LOOP
    EXECUTE format('ALTER TABLE public.ledger DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;
END $$;

ALTER TABLE public.ledger
  ADD CONSTRAINT chk_ledger_entry_type CHECK (entry_type IN (
    'BET_PLACE',
    'BET_CANCEL_REFUND',
    'BET_WIN',
    'DEPOSIT',
    'WITHDRAW_HOLD',
    'WITHDRAW_REJECT_REFUND',
    'PROMO_BONUS',
    'TIER_SURPRISE_BONUS',
    'ADMIN_ADJUST',
    'USER_CREATE_GRANT',
    'MIGRATION_OPENING',
    'SPORTSBOOK_BET_PLACE',
    'SPORTSBOOK_BET_WIN',
    'SPORTSBOOK_BET_VOID_REFUND',
    'SPORTSBOOK_BET_CASHOUT'
  ));

-- Enforce zero direct client writes on wallets & ledger (single-writer model)
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.wallets FROM PUBLIC, anon, authenticated;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.ledger  FROM PUBLIC, anon, authenticated;

-- Canonical 4-parameter public.admin_upsert_role matching docs/supabase-data.js
CREATE OR REPLACE FUNCTION public.admin_upsert_role(
  p_target_user_id uuid,
  p_admin_tier     text DEFAULT 'pro',
  p_admin_balance  bigint DEFAULT 0,
  p_disabled       boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_prof      public.profiles%ROWTYPE;
  v_tier      text := lower(trim(coalesce(p_admin_tier, 'pro')));
  v_bal       bigint := greatest(0, least(100000000000, coalesce(p_admin_balance, 0)));
  v_disabled  boolean := coalesce(p_disabled, false);
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;
  IF p_target_user_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_TARGET_USER';
  END IF;
  IF v_tier NOT IN ('pro', 'normal') THEN
    RAISE EXCEPTION 'INVALID_ADMIN_TIER';
  END IF;

  SELECT * INTO v_prof
  FROM public.profiles
  WHERE id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;

  -- Prevent a Pro Admin from accidentally disabling or demoting themselves
  IF p_target_user_id = v_admin_uid AND (v_disabled OR v_tier <> 'pro') THEN
    RAISE EXCEPTION 'CANNOT_DEMOTE_OR_DISABLE_SELF';
  END IF;

  INSERT INTO public.user_roles (
    user_id, email, display_name, username, admin_tier, admin_balance, disabled, granted_by
  ) VALUES (
    v_prof.id, v_prof.email, v_prof.display_name, v_prof.username, v_tier, v_bal, v_disabled, v_admin_uid
  )
  ON CONFLICT (user_id) DO UPDATE
    SET email         = EXCLUDED.email,
        display_name  = EXCLUDED.display_name,
        username      = EXCLUDED.username,
        admin_tier    = EXCLUDED.admin_tier,
        admin_balance = EXCLUDED.admin_balance,
        disabled      = EXCLUDED.disabled,
        updated_at    = now();

  UPDATE public.profiles
     SET role = CASE WHEN v_disabled THEN 'player' ELSE 'admin' END
   WHERE id = p_target_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', p_target_user_id,
    'admin_tier', v_tier,
    'admin_balance', v_bal,
    'disabled', v_disabled
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_role(uuid, text, bigint, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_role(uuid, text, bigint, boolean) TO authenticated;

-- ============================================================================
-- 2. Sportsbook Database Schema
-- ============================================================================

-- 2.1 Master Settings Singleton (ON/OFF, Visibility, Real/Virtual, Limits, Auto-Suspend)
CREATE TABLE IF NOT EXISTS public.sportsbook_settings (
  id                         text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  enabled                    boolean NOT NULL DEFAULT true,
  visible_to_users           boolean NOT NULL DEFAULT false,
  real_money_enabled         boolean NOT NULL DEFAULT false,
  maintenance_mode           boolean NOT NULL DEFAULT false,
  maintenance_note           text NOT NULL DEFAULT '' CHECK (char_length(maintenance_note) <= 240),
  house_margin_pct           numeric(5, 2) NOT NULL DEFAULT 8.50 CHECK (house_margin_pct BETWEEN 2.00 AND 30.00),
  combo_correlation_penalty  numeric(4, 2) NOT NULL DEFAULT 0.86 CHECK (combo_correlation_penalty BETWEEN 0.50 AND 1.00),
  max_combo_odds             numeric(10, 2) NOT NULL DEFAULT 250.00 CHECK (max_combo_odds BETWEEN 5.00 AND 5000.00),
  min_stake_iqd              bigint NOT NULL DEFAULT 1000 CHECK (min_stake_iqd BETWEEN 100 AND 1000000),
  max_stake_iqd              bigint NOT NULL DEFAULT 100000 CHECK (max_stake_iqd BETWEEN 1000 AND 100000000),
  max_payout_iqd             bigint NOT NULL DEFAULT 5000000 CHECK (max_payout_iqd BETWEEN 10000 AND 1000000000),
  max_open_bets_per_user     integer NOT NULL DEFAULT 20 CHECK (max_open_bets_per_user BETWEEN 1 AND 200),
  odds_format                text NOT NULL DEFAULT 'decimal' CHECK (odds_format IN ('decimal', 'american', 'fractional')),
  accept_policy              text NOT NULL DEFAULT 'ask' CHECK (accept_policy IN ('ask', 'higher_only', 'any')),
  auto_suspend_on_goal       boolean NOT NULL DEFAULT true,
  auto_suspend_on_var        boolean NOT NULL DEFAULT true,
  auto_suspend_on_red        boolean NOT NULL DEFAULT true,
  auto_suspend_on_penalty    boolean NOT NULL DEFAULT true,
  suspend_cooldown_seconds   integer NOT NULL DEFAULT 45 CHECK (suspend_cooldown_seconds BETWEEN 10 AND 300),
  stale_feed_seconds         integer NOT NULL DEFAULT 90 CHECK (stale_feed_seconds BETWEEN 15 AND 600),
  disabled_sports            text[] NOT NULL DEFAULT '{}'::text[],
  disabled_countries         text[] NOT NULL DEFAULT '{}'::text[],
  disabled_leagues           text[] NOT NULL DEFAULT '{}'::text[],
  disabled_matches           text[] NOT NULL DEFAULT '{}'::text[],
  disabled_markets           text[] NOT NULL DEFAULT '{}'::text[],
  provider_primary           text NOT NULL DEFAULT 'espn_public' CHECK (char_length(provider_primary) <= 60),
  updated_by                 uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at                 timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_sb_stake_bounds CHECK (max_stake_iqd >= min_stake_iqd)
);

DROP TRIGGER IF EXISTS trg_sportsbook_settings_updated_at ON public.sportsbook_settings;
CREATE TRIGGER trg_sportsbook_settings_updated_at
  BEFORE UPDATE ON public.sportsbook_settings
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

INSERT INTO public.sportsbook_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

-- 2.2 Market Suspension / Lock State
CREATE TABLE IF NOT EXISTS public.sportsbook_market_states (
  match_id           text NOT NULL CHECK (char_length(match_id) BETWEEN 1 AND 64),
  market_key         text NOT NULL CHECK (char_length(market_key) BETWEEN 1 AND 64),
  status             text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'SUSPENDED', 'LOCKED', 'SETTLED')),
  reason             text NOT NULL DEFAULT '' CHECK (char_length(reason) <= 120),
  suspended_until    timestamptz,
  provider_event_ref text CHECK (provider_event_ref IS NULL OR char_length(provider_event_ref) <= 120),
  updated_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (match_id, market_key)
);

CREATE INDEX IF NOT EXISTS idx_sb_market_states_status
  ON public.sportsbook_market_states (status, updated_at DESC);

-- 2.3 Isolated Virtual (vIQD) Wallets — NEVER mixes with real public.wallets / public.ledger
CREATE TABLE IF NOT EXISTS public.sportsbook_virtual_wallets (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance    bigint NOT NULL DEFAULT 1000000 CHECK (balance >= 0 AND balance <= 100000000000),
  version    bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_sportsbook_virtual_wallets_updated_at ON public.sportsbook_virtual_wallets;
CREATE TRIGGER trg_sportsbook_virtual_wallets_updated_at
  BEFORE UPDATE ON public.sportsbook_virtual_wallets
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- 2.4 Bets
CREATE TABLE IF NOT EXISTS public.sportsbook_bets (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bet_code           text NOT NULL UNIQUE,
  user_id            uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_mode        text NOT NULL DEFAULT 'VIRTUAL' CHECK (wallet_mode IN ('VIRTUAL', 'REAL')),
  bet_type           text NOT NULL DEFAULT 'SINGLE' CHECK (bet_type IN ('SINGLE', 'COMBO', 'BET_BUILDER')),
  stake              bigint NOT NULL CHECK (stake BETWEEN 100 AND 100000000),
  combined_odds      numeric(12, 4) NOT NULL CHECK (combined_odds >= 1.01 AND combined_odds <= 10000),
  potential_payout   bigint NOT NULL CHECK (potential_payout >= stake),
  payout             bigint NOT NULL DEFAULT 0 CHECK (payout >= 0),
  currency           text NOT NULL DEFAULT 'vIQD' CHECK (currency IN ('IQD', 'vIQD')),
  status             text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'WON', 'LOST', 'VOID', 'CASHOUT', 'REJECTED')),
  house_margin_pct   numeric(5, 2) NOT NULL DEFAULT 8.50,
  accept_policy      text NOT NULL DEFAULT 'ask' CHECK (accept_policy IN ('ask', 'higher_only', 'any')),
  request_id         text NOT NULL CHECK (char_length(request_id) BETWEEN 4 AND 128),
  match_snapshot     jsonb NOT NULL DEFAULT '{}'::jsonb,
  provider_ref       text CHECK (provider_ref IS NULL OR char_length(provider_ref) <= 120),
  settled_by         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  settled_at         timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_sb_bets_user_req UNIQUE (user_id, request_id),
  CONSTRAINT chk_sb_mode_currency CHECK (
    (wallet_mode = 'VIRTUAL' AND currency = 'vIQD')
    OR (wallet_mode = 'REAL' AND currency = 'IQD')
  )
);

CREATE INDEX IF NOT EXISTS idx_sb_bets_user_created
  ON public.sportsbook_bets (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sb_bets_status_created
  ON public.sportsbook_bets (status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sb_bets_wallet_mode_status
  ON public.sportsbook_bets (wallet_mode, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_sportsbook_bets_updated_at ON public.sportsbook_bets;
CREATE TRIGGER trg_sportsbook_bets_updated_at
  BEFORE UPDATE ON public.sportsbook_bets
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- 2.5 Bet Selections (legs)
CREATE TABLE IF NOT EXISTS public.sportsbook_bet_selections (
  id                   bigserial PRIMARY KEY,
  bet_id               uuid NOT NULL REFERENCES public.sportsbook_bets(id) ON DELETE CASCADE,
  match_id             text NOT NULL CHECK (char_length(match_id) BETWEEN 1 AND 64),
  league_slug          text NOT NULL CHECK (char_length(league_slug) BETWEEN 1 AND 64),
  country              text NOT NULL DEFAULT '' CHECK (char_length(country) <= 64),
  home_name            text NOT NULL CHECK (char_length(home_name) <= 120),
  away_name            text NOT NULL CHECK (char_length(away_name) <= 120),
  market_key           text NOT NULL CHECK (char_length(market_key) BETWEEN 1 AND 64),
  selection_key        text NOT NULL CHECK (char_length(selection_key) BETWEEN 1 AND 64),
  line                 numeric(8, 2),
  accepted_odds        numeric(10, 4) NOT NULL CHECK (accepted_odds >= 1.01 AND accepted_odds <= 1000),
  odds_source          text NOT NULL DEFAULT 'MODEL_ESTIMATE' CHECK (odds_source IN ('PROVIDER_ODDS', 'MODEL_ESTIMATE', 'MANUAL_ADMIN')),
  match_clock_at_bet   text NOT NULL DEFAULT '' CHECK (char_length(match_clock_at_bet) <= 40),
  home_score_at_bet    integer,
  away_score_at_bet    integer,
  result               text NOT NULL DEFAULT 'PENDING' CHECK (result IN ('PENDING', 'WIN', 'LOST', 'VOID')),
  created_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_sb_bet_match_market UNIQUE (bet_id, match_id, market_key)
);

CREATE INDEX IF NOT EXISTS idx_sb_selections_bet_id
  ON public.sportsbook_bet_selections (bet_id);
CREATE INDEX IF NOT EXISTS idx_sb_selections_match_id
  ON public.sportsbook_bet_selections (match_id, result);

-- 2.6 Append-Only Settlement Audit Records (prevents double settlement & tracks payout provenance)
CREATE TABLE IF NOT EXISTS public.sportsbook_settlement_records (
  id             bigserial PRIMARY KEY,
  bet_id         uuid NOT NULL UNIQUE REFERENCES public.sportsbook_bets(id) ON DELETE CASCADE,
  bet_code       text NOT NULL,
  user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_mode    text NOT NULL CHECK (wallet_mode IN ('VIRTUAL', 'REAL')),
  final_status   text NOT NULL CHECK (final_status IN ('WON', 'LOST', 'VOID', 'CASHOUT')),
  stake          bigint NOT NULL CHECK (stake >= 0),
  payout         bigint NOT NULL CHECK (payout >= 0),
  effective_odds numeric(12, 4) NOT NULL DEFAULT 1.0000,
  outcome_map    jsonb NOT NULL DEFAULT '{}'::jsonb,
  provider_ref   text NOT NULL DEFAULT '' CHECK (char_length(provider_ref) <= 120),
  settled_by     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  settled_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sb_settlements_settled_at
  ON public.sportsbook_settlement_records (settled_at DESC);

CREATE OR REPLACE FUNCTION public.tg_sb_settlement_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'public.sportsbook_settlement_records is append-only; UPDATE and DELETE are forbidden';
END;
$$;

DROP TRIGGER IF EXISTS trg_sb_settlement_immutable ON public.sportsbook_settlement_records;
CREATE TRIGGER trg_sb_settlement_immutable
  BEFORE UPDATE OR DELETE ON public.sportsbook_settlement_records
  FOR EACH ROW EXECUTE FUNCTION public.tg_sb_settlement_immutable();

-- 2.7 User Favorites (matches & leagues)
CREATE TABLE IF NOT EXISTS public.sportsbook_favorites (
  user_id    uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  fav_type   text NOT NULL CHECK (fav_type IN ('MATCH', 'LEAGUE')),
  ref_id     text NOT NULL CHECK (char_length(ref_id) BETWEEN 1 AND 80),
  label      text NOT NULL DEFAULT '' CHECK (char_length(label) <= 160),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, fav_type, ref_id)
);

-- 2.8 Provider Telemetry Logs (written by sportsbook-proxy service role)
CREATE TABLE IF NOT EXISTS public.sportsbook_provider_logs (
  id               bigserial PRIMARY KEY,
  provider         text NOT NULL DEFAULT 'espn_public',
  endpoint_action  text NOT NULL CHECK (char_length(endpoint_action) <= 60),
  league_slug      text CHECK (league_slug IS NULL OR char_length(league_slug) <= 64),
  status_code      integer,
  latency_ms       integer,
  cache_hit        boolean NOT NULL DEFAULT false,
  live_match_count integer,
  error_msg        text CHECK (error_msg IS NULL OR char_length(error_msg) <= 300),
  created_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sb_provider_logs_created
  ON public.sportsbook_provider_logs (created_at DESC);

-- 2.9 Market Suspension Audit Logs
CREATE TABLE IF NOT EXISTS public.sportsbook_suspension_logs (
  id           bigserial PRIMARY KEY,
  match_id     text NOT NULL,
  market_key   text NOT NULL,
  prev_status  text,
  new_status   text NOT NULL,
  reason       text NOT NULL DEFAULT '',
  event_ref    text,
  actor_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sb_suspension_logs_created
  ON public.sportsbook_suspension_logs (created_at DESC);

-- 2.10 Security & Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.sportsbook_security_logs (
  id             bigserial PRIMARY KEY,
  event_type     text NOT NULL CHECK (char_length(event_type) <= 80),
  severity       text NOT NULL DEFAULT 'INFO' CHECK (severity IN ('INFO', 'WARN', 'CRITICAL')),
  user_id        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  path_or_action text NOT NULL DEFAULT '' CHECK (char_length(path_or_action) <= 120),
  detail         jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_sb_security_logs_created
  ON public.sportsbook_security_logs (created_at DESC);

-- ============================================================================
-- 3. Strict Row Level Security (RLS) & Table Grants
-- ============================================================================
ALTER TABLE public.sportsbook_settings           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_market_states      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_virtual_wallets    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_bets               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_bet_selections     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_settlement_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_favorites          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_provider_logs      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_suspension_logs    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_security_logs      ENABLE ROW LEVEL SECURITY;

-- Block all direct client mutations except user-scoped favorites
REVOKE ALL ON public.sportsbook_settings           FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_market_states      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_virtual_wallets    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_bets               FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_bet_selections     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_settlement_records FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_provider_logs      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_suspension_logs    FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_security_logs      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_favorites          FROM PUBLIC, anon;

GRANT SELECT ON public.sportsbook_settings           TO authenticated;
GRANT SELECT ON public.sportsbook_market_states      TO authenticated;
GRANT SELECT ON public.sportsbook_virtual_wallets    TO authenticated;
GRANT SELECT ON public.sportsbook_bets               TO authenticated;
GRANT SELECT ON public.sportsbook_bet_selections     TO authenticated;
GRANT SELECT ON public.sportsbook_settlement_records TO authenticated;
GRANT SELECT ON public.sportsbook_provider_logs      TO authenticated;
GRANT SELECT ON public.sportsbook_suspension_logs    TO authenticated;
GRANT SELECT ON public.sportsbook_security_logs      TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sportsbook_favorites TO authenticated;

-- RLS Policies
DROP POLICY IF EXISTS sb_settings_select ON public.sportsbook_settings;
CREATE POLICY sb_settings_select ON public.sportsbook_settings
  FOR SELECT TO authenticated
  USING (public.is_pro_admin());

DROP POLICY IF EXISTS sb_market_states_select ON public.sportsbook_market_states;
CREATE POLICY sb_market_states_select ON public.sportsbook_market_states
  FOR SELECT TO authenticated
  USING (
    public.is_pro_admin()
    OR EXISTS (
      SELECT 1 FROM public.sportsbook_settings s
      WHERE s.id = 'default'
        AND s.enabled = true
        AND s.visible_to_users = true
        AND s.maintenance_mode = false
    )
  );

DROP POLICY IF EXISTS sb_virtual_wallets_select ON public.sportsbook_virtual_wallets;
CREATE POLICY sb_virtual_wallets_select ON public.sportsbook_virtual_wallets
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

DROP POLICY IF EXISTS sb_bets_select ON public.sportsbook_bets;
CREATE POLICY sb_bets_select ON public.sportsbook_bets
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

DROP POLICY IF EXISTS sb_selections_select ON public.sportsbook_bet_selections;
CREATE POLICY sb_selections_select ON public.sportsbook_bet_selections
  FOR SELECT TO authenticated
  USING (
    public.is_pro_admin()
    OR EXISTS (
      SELECT 1 FROM public.sportsbook_bets b
      WHERE b.id = sportsbook_bet_selections.bet_id
        AND b.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS sb_settlements_select ON public.sportsbook_settlement_records;
CREATE POLICY sb_settlements_select ON public.sportsbook_settlement_records
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

-- Favorites policies (including FOR UPDATE so Supabase .upsert() succeeds!)
DROP POLICY IF EXISTS sb_favorites_select ON public.sportsbook_favorites;
CREATE POLICY sb_favorites_select ON public.sportsbook_favorites
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS sb_favorites_insert ON public.sportsbook_favorites;
CREATE POLICY sb_favorites_insert ON public.sportsbook_favorites
  FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS sb_favorites_update ON public.sportsbook_favorites;
CREATE POLICY sb_favorites_update ON public.sportsbook_favorites
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS sb_favorites_delete ON public.sportsbook_favorites;
CREATE POLICY sb_favorites_delete ON public.sportsbook_favorites
  FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- Monitoring / Audit logs: Admin Pro SELECT only
DROP POLICY IF EXISTS sb_provider_logs_select ON public.sportsbook_provider_logs;
CREATE POLICY sb_provider_logs_select ON public.sportsbook_provider_logs
  FOR SELECT TO authenticated
  USING (public.is_pro_admin());

DROP POLICY IF EXISTS sb_suspension_logs_select ON public.sportsbook_suspension_logs;
CREATE POLICY sb_suspension_logs_select ON public.sportsbook_suspension_logs
  FOR SELECT TO authenticated
  USING (public.is_pro_admin());

DROP POLICY IF EXISTS sb_security_logs_select ON public.sportsbook_security_logs;
CREATE POLICY sb_security_logs_select ON public.sportsbook_security_logs
  FOR SELECT TO authenticated
  USING (public.is_pro_admin());

-- ============================================================================
-- 4. Server-Authoritative Sportsbook RPC Functions (All 7 Required RPCs)
-- ============================================================================

-- 4.1 sportsbook_get_public_config()
CREATE OR REPLACE FUNCTION public.sportsbook_get_public_config()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid    uuid := auth.uid();
  v_is_pro boolean := CASE WHEN v_uid IS NULL THEN false ELSE public.is_pro_admin(v_uid) END;
  v_cfg    public.sportsbook_settings%ROWTYPE;
BEGIN
  SELECT * INTO v_cfg FROM public.sportsbook_settings WHERE id = 'default';
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'enabled', false,
      'visible_to_users', false,
      'real_money_enabled', false,
      'maintenance_mode', false,
      'can_access', v_is_pro,
      'is_pro', v_is_pro,
      'server_time', now()
    );
  END IF;

  RETURN jsonb_build_object(
    'enabled', v_cfg.enabled,
    'visible_to_users', v_cfg.visible_to_users,
    'real_money_enabled', v_cfg.real_money_enabled,
    'maintenance_mode', v_cfg.maintenance_mode,
    'maintenance_note', v_cfg.maintenance_note,
    'house_margin_pct', v_cfg.house_margin_pct,
    'combo_correlation_penalty', v_cfg.combo_correlation_penalty,
    'max_combo_odds', v_cfg.max_combo_odds,
    'min_stake_iqd', v_cfg.min_stake_iqd,
    'max_stake_iqd', v_cfg.max_stake_iqd,
    'max_payout_iqd', v_cfg.max_payout_iqd,
    'max_open_bets_per_user', v_cfg.max_open_bets_per_user,
    'odds_format', v_cfg.odds_format,
    'accept_policy', v_cfg.accept_policy,
    'auto_suspend_on_goal', v_cfg.auto_suspend_on_goal,
    'auto_suspend_on_var', v_cfg.auto_suspend_on_var,
    'auto_suspend_on_red', v_cfg.auto_suspend_on_red,
    'auto_suspend_on_penalty', v_cfg.auto_suspend_on_penalty,
    'suspend_cooldown_seconds', v_cfg.suspend_cooldown_seconds,
    'stale_feed_seconds', v_cfg.stale_feed_seconds,
    'disabled_sports', v_cfg.disabled_sports,
    'disabled_countries', v_cfg.disabled_countries,
    'disabled_leagues', v_cfg.disabled_leagues,
    'disabled_matches', v_cfg.disabled_matches,
    'disabled_markets', v_cfg.disabled_markets,
    'provider_primary', v_cfg.provider_primary,
    'can_access', v_is_pro OR (v_cfg.enabled AND v_cfg.visible_to_users AND NOT v_cfg.maintenance_mode),
    'is_pro', v_is_pro,
    'server_time', now()
  );
END;
$$;
REVOKE ALL ON FUNCTION public.sportsbook_get_public_config() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sportsbook_get_public_config() TO anon, authenticated;

-- 4.2 sportsbook_place_bet(...) — atomic, idempotent, isolated VIRTUAL vs REAL
CREATE OR REPLACE FUNCTION public.sportsbook_place_bet(
  p_request_id     text,
  p_wallet_mode    text,
  p_bet_type       text,
  p_stake          bigint,
  p_accept_policy  text,
  p_selections     jsonb,
  p_match_snapshot jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid             uuid := auth.uid();
  v_is_pro          boolean := false;
  v_user_email      text := '';
  v_cfg             public.sportsbook_settings%ROWTYPE;
  v_existing        public.sportsbook_bets%ROWTYPE;
  v_wallet_mode     text := upper(trim(coalesce(p_wallet_mode, 'VIRTUAL')));
  v_bet_type        text := upper(trim(coalesce(p_bet_type, 'SINGLE')));
  v_accept_policy   text := lower(trim(coalesce(p_accept_policy, 'ask')));
  v_req_id          text := trim(coalesce(p_request_id, ''));
  v_sel_count       integer := 0;
  v_open_count      integer := 0;
  v_combined_odds   numeric := 1.0;
  v_potential       bigint := 0;
  v_bet_id          uuid;
  v_bet_code        text;
  v_currency        text;
  v_new_balance     bigint;
  v_wallet_ver      bigint;
  v_sel             jsonb;
  v_match_id        text;
  v_league          text;
  v_country         text;
  v_sport           text;
  v_market          text;
  v_sel_key         text;
  v_match_state     text;
  v_fetched_at_txt  text;
  v_fetched_at      timestamptz;
  v_odds            numeric;
  v_odds_src        text;
  v_mkt_state       public.sportsbook_market_states%ROWTYPE;
  v_match_ids_seen  text[] := '{}'::text[];
  v_leg_keys_seen   text[] := '{}'::text[];
  v_leg_key         text;
  v_same_match      boolean := false;
  v_v_bal           bigint;
  v_v_ver           bigint;
BEGIN
  IF v_uid IS NULL OR NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'UNAUTHORIZED_ACTIVE_USER_REQUIRED';
  END IF;

  v_is_pro := public.is_pro_admin(v_uid);
  SELECT coalesce(email, '') INTO v_user_email FROM public.profiles WHERE id = v_uid;

  SELECT * INTO v_cfg FROM public.sportsbook_settings WHERE id = 'default';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'SPORTSBOOK_NOT_CONFIGURED';
  END IF;

  IF NOT v_is_pro AND (NOT v_cfg.enabled OR NOT v_cfg.visible_to_users OR v_cfg.maintenance_mode) THEN
    INSERT INTO public.sportsbook_security_logs (event_type, severity, user_id, path_or_action, detail)
    VALUES ('UNAUTHORIZED_BET_ATTEMPT', 'WARN', v_uid, 'sportsbook_place_bet', jsonb_build_object('reason', 'disabled_or_hidden'));
    RAISE EXCEPTION 'SPORTSBOOK_DISABLED';
  END IF;

  IF char_length(v_req_id) < 4 OR char_length(v_req_id) > 128 THEN
    RAISE EXCEPTION 'INVALID_REQUEST_ID';
  END IF;

  -- Idempotent replay check (prevents duplicate bet placement / double debit)
  SELECT * INTO v_existing
  FROM public.sportsbook_bets
  WHERE user_id = v_uid AND request_id = v_req_id;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent_replay', true,
      'bet_id', v_existing.id,
      'bet_code', v_existing.bet_code,
      'status', v_existing.status,
      'wallet_mode', v_existing.wallet_mode,
      'currency', v_existing.currency,
      'stake', v_existing.stake,
      'combined_odds', v_existing.combined_odds,
      'potential_payout', v_existing.potential_payout
    );
  END IF;

  IF v_wallet_mode NOT IN ('VIRTUAL', 'REAL') THEN
    RAISE EXCEPTION 'INVALID_WALLET_MODE';
  END IF;
  IF v_wallet_mode = 'REAL' AND NOT v_cfg.real_money_enabled THEN
    RAISE EXCEPTION 'REAL_MONEY_SPORTSBOOK_DISABLED';
  END IF;
  IF v_accept_policy NOT IN ('ask', 'higher_only', 'any') THEN
    v_accept_policy := v_cfg.accept_policy;
  END IF;
  IF p_stake IS NULL OR p_stake < v_cfg.min_stake_iqd OR p_stake > v_cfg.max_stake_iqd THEN
    RAISE EXCEPTION 'STAKE_OUT_OF_BOUNDS';
  END IF;
  IF p_selections IS NULL OR jsonb_typeof(p_selections) <> 'array' THEN
    RAISE EXCEPTION 'INVALID_SELECTIONS';
  END IF;

  v_sel_count := jsonb_array_length(p_selections);
  IF v_sel_count < 1 OR v_sel_count > 12 THEN
    RAISE EXCEPTION 'INVALID_SELECTIONS_COUNT';
  END IF;

  SELECT count(*)::integer INTO v_open_count
  FROM public.sportsbook_bets
  WHERE user_id = v_uid AND status = 'OPEN';

  IF v_open_count >= v_cfg.max_open_bets_per_user THEN
    RAISE EXCEPTION 'MAX_OPEN_BETS_REACHED';
  END IF;

  -- Validate every selection server-side before debiting any balance
  FOR v_sel IN SELECT * FROM jsonb_array_elements(p_selections) LOOP
    v_match_id := trim(coalesce(v_sel->>'match_id', ''));
    v_league   := trim(coalesce(v_sel->>'league_slug', ''));
    v_country  := trim(coalesce(v_sel->>'country', ''));
    v_sport    := lower(trim(coalesce(v_sel->>'sport', 'football')));
    v_market   := upper(trim(coalesce(v_sel->>'market_key', '')));
    v_sel_key  := upper(trim(coalesce(v_sel->>'selection_key', '')));
    v_match_state := lower(trim(coalesce(v_sel->>'match_state', '')));
    v_fetched_at_txt := trim(coalesce(v_sel->>'fetched_at', ''));
    v_odds     := CASE
      WHEN (v_sel->>'odds') ~ '^\d+(\.\d+)?$' THEN (v_sel->>'odds')::numeric
      ELSE 0
    END;
    v_odds_src := upper(trim(coalesce(v_sel->>'odds_source', 'MODEL_ESTIMATE')));

    IF v_match_id = '' OR v_league = '' OR v_market = '' OR v_sel_key = ''
       OR v_odds < 1.01 OR v_odds > 250 THEN
      RAISE EXCEPTION 'INVALID_SELECTION';
    END IF;

    IF v_odds_src NOT IN ('PROVIDER_ODDS', 'MODEL_ESTIMATE', 'MANUAL_ADMIN') THEN
      RAISE EXCEPTION 'INVALID_ODDS_SOURCE';
    END IF;

    -- Prevent duplicate / conflicting selection on the same match + market
    v_leg_key := v_match_id || '::' || v_market;
    IF v_leg_key = ANY(v_leg_keys_seen) THEN
      RAISE EXCEPTION 'INVALID_DUPLICATE_SELECTION';
    END IF;
    v_leg_keys_seen := array_append(v_leg_keys_seen, v_leg_key);

    -- Reject closed matches if match_state is supplied
    IF v_match_state IN ('post', 'ended', 'completed', 'ft', 'final', 'cancelled', 'postponed') THEN
      RAISE EXCEPTION 'MATCH_CLOSED';
    END IF;

    -- Reject stale provider data if fetched_at timestamp is supplied
    IF v_fetched_at_txt <> '' THEN
      BEGIN
        v_fetched_at := v_fetched_at_txt::timestamptz;
        IF v_fetched_at < now() - make_interval(secs => v_cfg.stale_feed_seconds) THEN
          RAISE EXCEPTION 'STALE_ODDS_EXPIRED';
        END IF;
      EXCEPTION
        WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow THEN
          RAISE EXCEPTION 'INVALID_FETCHED_AT';
      END;
    END IF;

    -- Admin disable lists (sport / country / league / match / market)
    IF v_sport = ANY(v_cfg.disabled_sports)
       OR v_match_id = ANY(v_cfg.disabled_matches)
       OR v_league = ANY(v_cfg.disabled_leagues)
       OR (v_country <> '' AND v_country = ANY(v_cfg.disabled_countries))
       OR v_market = ANY(v_cfg.disabled_markets) THEN
      RAISE EXCEPTION 'MARKET_OR_MATCH_DISABLED';
    END IF;

    -- Live market suspension / lock check
    SELECT * INTO v_mkt_state
    FROM public.sportsbook_market_states
    WHERE match_id = v_match_id
      AND market_key IN (v_market, 'ALL')
      AND status IN ('SUSPENDED', 'LOCKED', 'SETTLED')
      AND (suspended_until IS NULL OR suspended_until > now())
    ORDER BY updated_at DESC
    LIMIT 1;

    IF FOUND THEN
      RAISE EXCEPTION 'MARKET_SUSPENDED';
    END IF;

    IF v_match_id = ANY(v_match_ids_seen) THEN
      v_same_match := true;
    ELSE
      v_match_ids_seen := array_append(v_match_ids_seen, v_match_id);
    END IF;

    v_combined_odds := v_combined_odds * v_odds;
  END LOOP;

  -- Compute bet type, correlation adjustment, combined odds cap, potential payout cap
  IF v_sel_count > 1 AND (v_bet_type = 'BET_BUILDER' OR v_same_match) THEN
    v_combined_odds := greatest(1.05, v_combined_odds * v_cfg.combo_correlation_penalty);
    v_bet_type := 'BET_BUILDER';
  ELSIF v_sel_count > 1 THEN
    v_bet_type := 'COMBO';
  ELSE
    v_bet_type := 'SINGLE';
  END IF;

  v_combined_odds := least(round(v_combined_odds, 4), v_cfg.max_combo_odds);
  v_potential     := least(round(p_stake::numeric * v_combined_odds)::bigint, v_cfg.max_payout_iqd);
  v_currency      := CASE WHEN v_wallet_mode = 'REAL' THEN 'IQD' ELSE 'vIQD' END;
  v_bet_code      := 'SB-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));

  -- Strictly isolated debit:
  --   REAL    -> public.wallets + public.ledger via atomic _apply_wallet_delta()
  --   VIRTUAL -> public.sportsbook_virtual_wallets (NEVER touches real IQD!)
  IF v_wallet_mode = 'REAL' THEN
    IF to_regprocedure('public._apply_wallet_delta(uuid,text,bigint,text,text,text,uuid,text,text,jsonb)') IS NULL THEN
      RAISE EXCEPTION 'WALLET_ENGINE_MISSING';
    END IF;
    SELECT d.balance_after, d.wallet_version
      INTO v_new_balance, v_wallet_ver
    FROM public._apply_wallet_delta(
      v_uid,
      'SPORTSBOOK_BET_PLACE',
      -p_stake,
      'sportsbook_bet',
      v_bet_code,
      'sb_place_' || v_req_id,
      v_uid,
      v_user_email,
      'Sportsbook bet ' || v_bet_code,
      jsonb_build_object('bet_type', v_bet_type, 'legs', v_sel_count, 'odds', v_combined_odds)
    ) d;
  ELSE
    INSERT INTO public.sportsbook_virtual_wallets (user_id, balance, version)
    VALUES (v_uid, 1000000, 0)
    ON CONFLICT (user_id) DO NOTHING;

    SELECT balance, version INTO v_v_bal, v_v_ver
    FROM public.sportsbook_virtual_wallets
    WHERE user_id = v_uid
    FOR UPDATE;

    IF v_v_bal < p_stake THEN
      RAISE EXCEPTION 'INSUFFICIENT_VIRTUAL_BALANCE';
    END IF;

    UPDATE public.sportsbook_virtual_wallets
       SET balance = v_v_bal - p_stake,
           version = v_v_ver + 1,
           updated_at = now()
     WHERE user_id = v_uid
     RETURNING balance, version INTO v_v_bal, v_v_ver;
  END IF;

  INSERT INTO public.sportsbook_bets (
    bet_code, user_id, wallet_mode, bet_type, stake, combined_odds,
    potential_payout, currency, status, house_margin_pct, accept_policy,
    request_id, match_snapshot
  ) VALUES (
    v_bet_code, v_uid, v_wallet_mode, v_bet_type, p_stake, v_combined_odds,
    v_potential, v_currency, 'OPEN', v_cfg.house_margin_pct, v_accept_policy,
    v_req_id, coalesce(p_match_snapshot, '{}'::jsonb)
  )
  RETURNING id INTO v_bet_id;

  INSERT INTO public.sportsbook_bet_selections (
    bet_id, match_id, league_slug, country, home_name, away_name,
    market_key, selection_key, line, accepted_odds, odds_source,
    match_clock_at_bet, home_score_at_bet, away_score_at_bet
  )
  SELECT
    v_bet_id,
    trim(s->>'match_id'),
    trim(s->>'league_slug'),
    left(coalesce(s->>'country', ''), 64),
    left(coalesce(s->>'home_name', 'Home'), 120),
    left(coalesce(s->>'away_name', 'Away'), 120),
    upper(trim(s->>'market_key')),
    upper(trim(s->>'selection_key')),
    CASE WHEN (s->>'line') ~ '^-?\d+(\.\d+)?$' THEN (s->>'line')::numeric ELSE NULL END,
    round((s->>'odds')::numeric, 4),
    CASE
      WHEN upper(coalesce(s->>'odds_source', '')) IN ('PROVIDER_ODDS', 'MODEL_ESTIMATE', 'MANUAL_ADMIN')
        THEN upper(s->>'odds_source')
      ELSE 'MODEL_ESTIMATE'
    END,
    left(coalesce(s->>'match_clock', ''), 40),
    CASE WHEN (s->>'home_score') ~ '^\d+$' THEN (s->>'home_score')::integer ELSE NULL END,
    CASE WHEN (s->>'away_score') ~ '^\d+$' THEN (s->>'away_score')::integer ELSE NULL END
  FROM jsonb_array_elements(p_selections) AS s;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent_replay', false,
    'bet_id', v_bet_id,
    'bet_code', v_bet_code,
    'wallet_mode', v_wallet_mode,
    'currency', v_currency,
    'bet_type', v_bet_type,
    'stake', p_stake,
    'combined_odds', v_combined_odds,
    'potential_payout', v_potential,
    'status', 'OPEN',
    'balance_after', v_new_balance,
    'wallet_version', v_wallet_ver,
    'virtual_balance_after', v_v_bal
  );
END;
$$;
REVOKE ALL ON FUNCTION public.sportsbook_place_bet(text, text, text, bigint, text, jsonb, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_place_bet(text, text, text, bigint, text, jsonb, jsonb) TO authenticated;

-- 4.3 sportsbook_settle_bet(...) — Admin Pro only, row-locked, zero double-payout
CREATE OR REPLACE FUNCTION public.sportsbook_settle_bet(
  p_bet_id       uuid,
  p_outcome_map  jsonb,
  p_provider_ref text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid    uuid := auth.uid();
  v_bet          public.sportsbook_bets%ROWTYPE;
  v_cfg          public.sportsbook_settings%ROWTYPE;
  v_sel          public.sportsbook_bet_selections%ROWTYPE;
  v_res          text;
  v_any_lost     boolean := false;
  v_any_pending  boolean := false;
  v_all_void     boolean := true;
  v_eff_odds     numeric := 1.0;
  v_final_status text;
  v_payout       bigint := 0;
  v_new_balance  bigint;
  v_v_bal        bigint;
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  SELECT * INTO v_cfg FROM public.sportsbook_settings WHERE id = 'default';

  SELECT * INTO v_bet
  FROM public.sportsbook_bets
  WHERE id = p_bet_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'BET_NOT_FOUND';
  END IF;

  IF v_bet.status <> 'OPEN' THEN
    RETURN jsonb_build_object(
      'ok', true,
      'already_settled', true,
      'status', v_bet.status,
      'payout', v_bet.payout
    );
  END IF;

  FOR v_sel IN
    SELECT * FROM public.sportsbook_bet_selections
    WHERE bet_id = p_bet_id
    ORDER BY id ASC
  LOOP
    v_res := upper(trim(coalesce(p_outcome_map->>v_sel.id::text, v_sel.result, 'PENDING')));
    IF v_res NOT IN ('PENDING', 'WIN', 'LOST', 'VOID') THEN
      v_res := 'PENDING';
    END IF;

    UPDATE public.sportsbook_bet_selections
       SET result = v_res
     WHERE id = v_sel.id;

    IF v_res = 'LOST' THEN
      v_any_lost := true;
      v_all_void := false;
    ELSIF v_res = 'PENDING' THEN
      v_any_pending := true;
      v_all_void := false;
    ELSIF v_res = 'WIN' THEN
      v_all_void := false;
      v_eff_odds := v_eff_odds * v_sel.accepted_odds;
    END IF;
  END LOOP;

  IF v_any_lost THEN
    v_final_status := 'LOST';
    v_payout := 0;
  ELSIF v_any_pending THEN
    RETURN jsonb_build_object('ok', true, 'status', 'OPEN', 'pending', true);
  ELSIF v_all_void THEN
    v_final_status := 'VOID';
    v_payout := v_bet.stake;
  ELSE
    IF v_bet.bet_type = 'BET_BUILDER' THEN
      v_eff_odds := greatest(1.05, v_eff_odds * coalesce(v_cfg.combo_correlation_penalty, 0.86));
    END IF;
    v_eff_odds := least(v_eff_odds, coalesce(v_cfg.max_combo_odds, 250.00));
    v_final_status := 'WON';
    v_payout := least(round(v_bet.stake::numeric * v_eff_odds)::bigint, coalesce(v_cfg.max_payout_iqd, 5000000));
  END IF;

  UPDATE public.sportsbook_bets
     SET status       = v_final_status,
         payout       = v_payout,
         provider_ref = left(coalesce(p_provider_ref, ''), 120),
         settled_by   = v_admin_uid,
         settled_at   = now()
   WHERE id = p_bet_id;

  -- Immutable settlement audit record (UNIQUE bet_id blocks double settlement)
  INSERT INTO public.sportsbook_settlement_records (
    bet_id, bet_code, user_id, wallet_mode, final_status, stake, payout,
    effective_odds, outcome_map, provider_ref, settled_by
  ) VALUES (
    v_bet.id, v_bet.bet_code, v_bet.user_id, v_bet.wallet_mode, v_final_status,
    v_bet.stake, v_payout, round(v_eff_odds, 4), coalesce(p_outcome_map, '{}'::jsonb),
    left(coalesce(p_provider_ref, ''), 120), v_admin_uid
  );

  IF v_payout > 0 THEN
    IF v_bet.wallet_mode = 'REAL' THEN
      SELECT d.balance_after INTO v_new_balance
      FROM public._apply_wallet_delta(
        v_bet.user_id,
        CASE WHEN v_final_status = 'VOID' THEN 'SPORTSBOOK_BET_VOID_REFUND' ELSE 'SPORTSBOOK_BET_WIN' END,
        v_payout,
        'sportsbook_bet',
        v_bet.bet_code,
        'sb_settle_' || v_bet.id::text,
        v_admin_uid,
        '',
        'Sportsbook ' || v_final_status || ' ' || v_bet.bet_code,
        jsonb_build_object('bet_id', v_bet.id, 'final_status', v_final_status)
      ) d;
    ELSE
      INSERT INTO public.sportsbook_virtual_wallets (user_id, balance, version)
      VALUES (v_bet.user_id, 1000000, 0)
      ON CONFLICT (user_id) DO NOTHING;

      UPDATE public.sportsbook_virtual_wallets
         SET balance = least(100000000000, balance + v_payout),
             version = version + 1,
             updated_at = now()
       WHERE user_id = v_bet.user_id
       RETURNING balance INTO v_v_bal;
    END IF;
  END IF;

  INSERT INTO public.sportsbook_security_logs (event_type, severity, user_id, path_or_action, detail)
  VALUES (
    'SPORTSBOOK_SETTLED',
    'INFO',
    v_admin_uid,
    'sportsbook_settle_bet',
    jsonb_build_object('bet_id', v_bet.id, 'bet_code', v_bet.bet_code, 'wallet_mode', v_bet.wallet_mode, 'status', v_final_status, 'payout', v_payout)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'bet_id', v_bet.id,
    'bet_code', v_bet.bet_code,
    'status', v_final_status,
    'payout', v_payout,
    'balance_after', v_new_balance,
    'virtual_balance_after', v_v_bal
  );
END;
$$;
REVOKE ALL ON FUNCTION public.sportsbook_settle_bet(uuid, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_settle_bet(uuid, jsonb, text) TO authenticated;

-- 4.4 sportsbook_admin_update_settings(...) — Admin Pro only
CREATE OR REPLACE FUNCTION public.sportsbook_admin_update_settings(p_patch jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_cur       public.sportsbook_settings%ROWTYPE;
  v_cfg       public.sportsbook_settings%ROWTYPE;
  v_min_stake bigint;
  v_max_stake bigint;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' THEN
    RAISE EXCEPTION 'INVALID_SETTINGS_PATCH';
  END IF;

  SELECT * INTO v_cur FROM public.sportsbook_settings WHERE id = 'default' FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.sportsbook_settings (id) VALUES ('default') RETURNING * INTO v_cur;
  END IF;

  v_min_stake := CASE WHEN p_patch ? 'min_stake_iqd' THEN greatest(100, least(1000000, (p_patch->>'min_stake_iqd')::bigint)) ELSE v_cur.min_stake_iqd END;
  v_max_stake := CASE WHEN p_patch ? 'max_stake_iqd' THEN greatest(1000, least(100000000, (p_patch->>'max_stake_iqd')::bigint)) ELSE v_cur.max_stake_iqd END;
  IF v_max_stake < v_min_stake THEN
    RAISE EXCEPTION 'INVALID_STAKE_BOUNDS';
  END IF;

  UPDATE public.sportsbook_settings SET
    enabled                   = coalesce((p_patch->>'enabled')::boolean, enabled),
    visible_to_users          = coalesce((p_patch->>'visible_to_users')::boolean, visible_to_users),
    real_money_enabled        = coalesce((p_patch->>'real_money_enabled')::boolean, real_money_enabled),
    maintenance_mode          = coalesce((p_patch->>'maintenance_mode')::boolean, maintenance_mode),
    maintenance_note          = CASE WHEN p_patch ? 'maintenance_note' THEN left(coalesce(p_patch->>'maintenance_note', ''), 240) ELSE maintenance_note END,
    house_margin_pct          = CASE WHEN p_patch ? 'house_margin_pct' THEN greatest(2.00, least(30.00, (p_patch->>'house_margin_pct')::numeric)) ELSE house_margin_pct END,
    combo_correlation_penalty = CASE WHEN p_patch ? 'combo_correlation_penalty' THEN greatest(0.50, least(1.00, (p_patch->>'combo_correlation_penalty')::numeric)) ELSE combo_correlation_penalty END,
    max_combo_odds            = CASE WHEN p_patch ? 'max_combo_odds' THEN greatest(5.00, least(5000.00, (p_patch->>'max_combo_odds')::numeric)) ELSE max_combo_odds END,
    min_stake_iqd             = v_min_stake,
    max_stake_iqd             = v_max_stake,
    max_payout_iqd            = CASE WHEN p_patch ? 'max_payout_iqd' THEN greatest(10000, least(1000000000, (p_patch->>'max_payout_iqd')::bigint)) ELSE max_payout_iqd END,
    max_open_bets_per_user    = CASE WHEN p_patch ? 'max_open_bets_per_user' THEN greatest(1, least(200, (p_patch->>'max_open_bets_per_user')::integer)) ELSE max_open_bets_per_user END,
    odds_format               = CASE WHEN p_patch->>'odds_format' IN ('decimal', 'american', 'fractional') THEN p_patch->>'odds_format' ELSE odds_format END,
    accept_policy             = CASE WHEN p_patch->>'accept_policy' IN ('ask', 'higher_only', 'any') THEN p_patch->>'accept_policy' ELSE accept_policy END,
    auto_suspend_on_goal      = coalesce((p_patch->>'auto_suspend_on_goal')::boolean, auto_suspend_on_goal),
    auto_suspend_on_var       = coalesce((p_patch->>'auto_suspend_on_var')::boolean, auto_suspend_on_var),
    auto_suspend_on_red       = coalesce((p_patch->>'auto_suspend_on_red')::boolean, auto_suspend_on_red),
    auto_suspend_on_penalty   = coalesce((p_patch->>'auto_suspend_on_penalty')::boolean, auto_suspend_on_penalty),
    suspend_cooldown_seconds  = CASE WHEN p_patch ? 'suspend_cooldown_seconds' THEN greatest(10, least(300, (p_patch->>'suspend_cooldown_seconds')::integer)) ELSE suspend_cooldown_seconds END,
    stale_feed_seconds        = CASE WHEN p_patch ? 'stale_feed_seconds' THEN greatest(15, least(600, (p_patch->>'stale_feed_seconds')::integer)) ELSE stale_feed_seconds END,
    disabled_sports           = CASE WHEN jsonb_typeof(p_patch->'disabled_sports') = 'array' THEN ARRAY(SELECT lower(trim(x)) FROM jsonb_array_elements_text(p_patch->'disabled_sports') x WHERE trim(x) <> '') ELSE disabled_sports END,
    disabled_countries        = CASE WHEN jsonb_typeof(p_patch->'disabled_countries') = 'array' THEN ARRAY(SELECT trim(x) FROM jsonb_array_elements_text(p_patch->'disabled_countries') x WHERE trim(x) <> '') ELSE disabled_countries END,
    disabled_leagues          = CASE WHEN jsonb_typeof(p_patch->'disabled_leagues') = 'array' THEN ARRAY(SELECT trim(x) FROM jsonb_array_elements_text(p_patch->'disabled_leagues') x WHERE trim(x) <> '') ELSE disabled_leagues END,
    disabled_matches          = CASE WHEN jsonb_typeof(p_patch->'disabled_matches') = 'array' THEN ARRAY(SELECT trim(x) FROM jsonb_array_elements_text(p_patch->'disabled_matches') x WHERE trim(x) <> '') ELSE disabled_matches END,
    disabled_markets          = CASE WHEN jsonb_typeof(p_patch->'disabled_markets') = 'array' THEN ARRAY(SELECT upper(trim(x)) FROM jsonb_array_elements_text(p_patch->'disabled_markets') x WHERE trim(x) <> '') ELSE disabled_markets END,
    updated_by                = v_uid
  WHERE id = 'default'
  RETURNING * INTO v_cfg;

  INSERT INTO public.sportsbook_security_logs (event_type, severity, user_id, path_or_action, detail)
  VALUES ('SPORTSBOOK_SETTINGS_UPDATED', 'INFO', v_uid, 'sportsbook_admin_update_settings', p_patch);

  RETURN to_jsonb(v_cfg);
END;
$$;
REVOKE ALL ON FUNCTION public.sportsbook_admin_update_settings(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_admin_update_settings(jsonb) TO authenticated;

-- 4.5 sportsbook_admin_set_market_state(...) — Admin Pro only
CREATE OR REPLACE FUNCTION public.sportsbook_admin_set_market_state(
  p_match_id         text,
  p_market_key       text,
  p_status           text,
  p_reason           text DEFAULT 'MANUAL_ADMIN',
  p_cooldown_seconds integer DEFAULT NULL,
  p_event_ref        text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_prev  text;
  v_mid   text := trim(coalesce(p_match_id, ''));
  v_mkt   text := upper(trim(coalesce(p_market_key, 'ALL')));
  v_st    text := upper(trim(coalesce(p_status, 'SUSPENDED')));
  v_until timestamptz := CASE
    WHEN p_cooldown_seconds IS NOT NULL AND p_cooldown_seconds > 0
      THEN now() + make_interval(secs => least(3600, p_cooldown_seconds))
    ELSE NULL
  END;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;
  IF v_mid = '' THEN
    RAISE EXCEPTION 'INVALID_MATCH_ID';
  END IF;
  IF v_st NOT IN ('OPEN', 'SUSPENDED', 'LOCKED', 'SETTLED') THEN
    RAISE EXCEPTION 'INVALID_MARKET_STATUS';
  END IF;

  SELECT status INTO v_prev
  FROM public.sportsbook_market_states
  WHERE match_id = v_mid AND market_key = v_mkt;

  INSERT INTO public.sportsbook_market_states (
    match_id, market_key, status, reason, suspended_until, provider_event_ref, updated_by, updated_at
  ) VALUES (
    v_mid, v_mkt, v_st, left(coalesce(p_reason, ''), 120), v_until,
    CASE WHEN p_event_ref IS NULL THEN NULL ELSE left(p_event_ref, 120) END, v_uid, now()
  )
  ON CONFLICT (match_id, market_key) DO UPDATE
    SET status             = EXCLUDED.status,
        reason             = EXCLUDED.reason,
        suspended_until    = EXCLUDED.suspended_until,
        provider_event_ref = EXCLUDED.provider_event_ref,
        updated_by         = EXCLUDED.updated_by,
        updated_at         = now();

  INSERT INTO public.sportsbook_suspension_logs (
    match_id, market_key, prev_status, new_status, reason, event_ref, actor_id
  ) VALUES (
    v_mid, v_mkt, v_prev, v_st, left(coalesce(p_reason, ''), 120), p_event_ref, v_uid
  );

  RETURN jsonb_build_object(
    'ok', true,
    'match_id', v_mid,
    'market_key', v_mkt,
    'status', v_st,
    'suspended_until', v_until
  );
END;
$$;
REVOKE ALL ON FUNCTION public.sportsbook_admin_set_market_state(text, text, text, text, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_admin_set_market_state(text, text, text, text, integer, text) TO authenticated;

-- 4.6 sportsbook_get_user_bets(...) — strictly scoped to auth.uid()
CREATE OR REPLACE FUNCTION public.sportsbook_get_user_bets(p_limit integer DEFAULT 40)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lim integer := greatest(1, least(100, coalesce(p_limit, 40)));
  v_res jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED';
  END IF;

  SELECT coalesce(jsonb_agg(row_obj ORDER BY created_at DESC), '[]'::jsonb)
    INTO v_res
  FROM (
    SELECT
      b.created_at,
      jsonb_build_object(
        'id', b.id,
        'bet_code', b.bet_code,
        'wallet_mode', b.wallet_mode,
        'bet_type', b.bet_type,
        'stake', b.stake,
        'combined_odds', b.combined_odds,
        'potential_payout', b.potential_payout,
        'payout', b.payout,
        'currency', b.currency,
        'status', b.status,
        'created_at', b.created_at,
        'settled_at', b.settled_at,
        'selections', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'id', s.id,
            'match_id', s.match_id,
            'league_slug', s.league_slug,
            'home_name', s.home_name,
            'away_name', s.away_name,
            'market_key', s.market_key,
            'selection_key', s.selection_key,
            'line', s.line,
            'accepted_odds', s.accepted_odds,
            'odds_source', s.odds_source,
            'result', s.result
          ) ORDER BY s.id ASC)
          FROM public.sportsbook_bet_selections s
          WHERE s.bet_id = b.id
        ), '[]'::jsonb)
      ) AS row_obj
    FROM public.sportsbook_bets b
    WHERE b.user_id = v_uid
    ORDER BY b.created_at DESC
    LIMIT v_lim
  ) sub;

  RETURN v_res;
END;
$$;
REVOKE ALL ON FUNCTION public.sportsbook_get_user_bets(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_get_user_bets(integer) TO authenticated;

-- 4.7 sportsbook_admin_get_monitoring() — Admin Pro only
-- Returns EXACT keys read by docs/app.js (real_stakes_total, real_profit,
-- failed_requests_1h, recent_suspensions) plus descriptive aliases.
CREATE OR REPLACE FUNCTION public.sportsbook_admin_get_monitoring()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid               uuid := auth.uid();
  v_cfg               public.sportsbook_settings%ROWTYPE;
  v_real_stakes       bigint;
  v_real_payouts      bigint;
  v_real_profit       bigint;
  v_failed_1h         bigint;
  v_recent_susp       jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  SELECT * INTO v_cfg FROM public.sportsbook_settings WHERE id = 'default';

  SELECT coalesce(sum(stake), 0)::bigint
    INTO v_real_stakes
  FROM public.sportsbook_bets
  WHERE wallet_mode = 'REAL';

  SELECT coalesce(sum(payout), 0)::bigint
    INTO v_real_payouts
  FROM public.sportsbook_bets
  WHERE wallet_mode = 'REAL' AND status IN ('WON', 'VOID', 'CASHOUT');

  SELECT coalesce(sum(stake) - sum(payout), 0)::bigint
    INTO v_real_profit
  FROM public.sportsbook_bets
  WHERE wallet_mode = 'REAL' AND status IN ('WON', 'LOST');

  SELECT count(*)
    INTO v_failed_1h
  FROM public.sportsbook_provider_logs
  WHERE status_code >= 400 AND created_at > now() - interval '1 hour';

  SELECT coalesce(jsonb_agg(t), '[]'::jsonb)
    INTO v_recent_susp
  FROM (
    SELECT match_id, market_key, prev_status, new_status, reason, event_ref, created_at
    FROM public.sportsbook_suspension_logs
    ORDER BY created_at DESC
    LIMIT 15
  ) t;

  RETURN jsonb_build_object(
    'settings', to_jsonb(v_cfg),
    'stats', jsonb_build_object(
      'open_bets', (SELECT count(*) FROM public.sportsbook_bets WHERE status = 'OPEN'),
      'real_open_bets', (SELECT count(*) FROM public.sportsbook_bets WHERE status = 'OPEN' AND wallet_mode = 'REAL'),
      'real_stakes_total', v_real_stakes,
      'real_total_stakes', v_real_stakes,
      'real_total_payouts', v_real_payouts,
      'real_profit', v_real_profit,
      'real_house_profit', v_real_profit,
      'virtual_open_bets', (SELECT count(*) FROM public.sportsbook_bets WHERE status = 'OPEN' AND wallet_mode = 'VIRTUAL'),
      'suspended_markets', (
        SELECT count(*) FROM public.sportsbook_market_states
        WHERE status IN ('SUSPENDED', 'LOCKED')
          AND (suspended_until IS NULL OR suspended_until > now())
      ),
      'failed_requests_1h', v_failed_1h,
      'failed_provider_requests_1h', v_failed_1h,
      'avg_latency_ms_1h', (
        SELECT coalesce(round(avg(latency_ms)), 0)::integer
        FROM public.sportsbook_provider_logs
        WHERE latency_ms IS NOT NULL AND created_at > now() - interval '1 hour'
      ),
      'last_provider_update', (
        SELECT max(created_at) FROM public.sportsbook_provider_logs WHERE error_msg IS NULL
      )
    ),
    'recent_provider_logs', coalesce((
      SELECT jsonb_agg(t) FROM (
        SELECT provider, endpoint_action, league_slug, status_code, latency_ms, cache_hit, live_match_count, error_msg, created_at
        FROM public.sportsbook_provider_logs
        ORDER BY created_at DESC LIMIT 15
      ) t
    ), '[]'::jsonb),
    'recent_suspensions', v_recent_susp,
    'recent_suspension_logs', v_recent_susp,
    'recent_security_logs', coalesce((
      SELECT jsonb_agg(t) FROM (
        SELECT event_type, severity, path_or_action, detail, created_at
        FROM public.sportsbook_security_logs
        ORDER BY created_at DESC LIMIT 15
      ) t
    ), '[]'::jsonb),
    'generated_at', now()
  );
END;
$$;
REVOKE ALL ON FUNCTION public.sportsbook_admin_get_monitoring() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_admin_get_monitoring() TO authenticated;

-- Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';

COMMIT;

-- ============================================================================
-- 5. Post-Run Verification Queries (Read-Only)
-- ============================================================================
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename LIKE 'sportsbook_%'
ORDER BY tablename;

SELECT p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS arguments
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'admin_upsert_role',
    'sportsbook_get_public_config',
    'sportsbook_place_bet',
    'sportsbook_settle_bet',
    'sportsbook_admin_update_settings',
    'sportsbook_admin_set_market_state',
    'sportsbook_get_user_bets',
    'sportsbook_admin_get_monitoring'
  )
ORDER BY p.proname;

SELECT id, enabled, visible_to_users, real_money_enabled, maintenance_mode,
       house_margin_pct, combo_correlation_penalty, max_combo_odds,
       min_stake_iqd, max_stake_iqd, max_payout_iqd, stale_feed_seconds
FROM public.sportsbook_settings;
