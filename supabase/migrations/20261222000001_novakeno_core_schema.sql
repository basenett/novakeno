-- ============================================================================
-- NovaKeno / Nova Bet — Supabase PostgreSQL Core Schema (Stage 2, Migration 1)
-- ============================================================================
-- Architecture:
--   * Single source of truth for money: public.wallets (versioned) + public.ledger (immutable append-only)
--   * Invariant: wallets.balance = COALESCE(SUM(ledger.amount), 0) for every user at all times
--   * Preserves 100% of existing NovaKeno limits, 75% RTP payout tables, and feature fields
--   * Indexed for 1,000+ daily active users (~480 rounds/day, concurrent bets & settlements)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- ----------------------------------------------------------------------------
-- Shared trigger helper: keep updated_at fresh on mutable tables
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tg_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. User Profiles (identity, preferences, lifetime stats — NO wallet balance here)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id                   uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  legacy_firebase_uid  text UNIQUE,
  display_name         text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 80),
  username             text CHECK (username IS NULL OR char_length(username) BETWEEN 1 AND 40),
  email                text NOT NULL CHECK (char_length(email) <= 120),
  avatar_url           text CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 1024),
  role                 text NOT NULL DEFAULT 'player' CHECK (role IN ('player', 'admin')),
  status               text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'banned')),
  total_wagered        bigint NOT NULL DEFAULT 0 CHECK (total_wagered >= 0),
  total_won            bigint NOT NULL DEFAULT 0 CHECK (total_won >= 0),
  games_played         bigint NOT NULL DEFAULT 0 CHECK (games_played >= 0),
  games_won            bigint NOT NULL DEFAULT 0 CHECK (games_won >= 0),
  best_multiplier      numeric(14, 2) NOT NULL DEFAULT 0 CHECK (best_multiplier >= 0 AND best_multiplier <= 7200000),
  created_by_admin     boolean NOT NULL DEFAULT false,
  created_by_uid       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  force_password_reset boolean NOT NULL DEFAULT false,
  last_redeemed_code   text CHECK (last_redeemed_code IS NULL OR char_length(last_redeemed_code) <= 24),
  notifs_read_at_ms    bigint NOT NULL DEFAULT 0 CHECK (notifs_read_at_ms >= 0),
  terms_accepted_at    timestamptz,
  date_of_birth        text CHECK (date_of_birth IS NULL OR date_of_birth ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  age_verified_at      timestamptz,
  email_verified_at    timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (lower(email))
  WHERE email <> '';

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL AND username <> '';

CREATE INDEX IF NOT EXISTS idx_profiles_created_by_uid
  ON public.profiles (created_by_uid)
  WHERE created_by_uid IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_created_at_desc
  ON public.profiles (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_profiles_status
  ON public.profiles (status);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Authoritative Admin Roles (Pro Admin & Normal Sub-Admin with credit pool)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id         uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email           text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 120),
  display_name    text CHECK (display_name IS NULL OR char_length(display_name) <= 80),
  username        text CHECK (username IS NULL OR char_length(username) <= 40),
  admin_tier      text NOT NULL DEFAULT 'pro' CHECK (admin_tier IN ('pro', 'normal')),
  admin_balance   bigint NOT NULL DEFAULT 0 CHECK (admin_balance >= 0 AND admin_balance <= 100000000000),
  disabled        boolean NOT NULL DEFAULT false,
  granted_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  last_tx_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_roles_tier_active
  ON public.user_roles (admin_tier, disabled);

DROP TRIGGER IF EXISTS trg_user_roles_updated_at ON public.user_roles;
CREATE TRIGGER trg_user_roles_updated_at
  BEFORE UPDATE ON public.user_roles
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Deleted Users Registry (blocks stale tokens / re-entry after admin delete)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deleted_users (
  user_id             uuid PRIMARY KEY,
  legacy_firebase_uid text,
  email               text,
  deleted_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  reason              text NOT NULL DEFAULT 'Deleted by administrator',
  deleted_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deleted_users_email_lower
  ON public.deleted_users (lower(email))
  WHERE email IS NOT NULL AND email <> '';

-- ----------------------------------------------------------------------------
-- 4. Wallets (SINGLE SOURCE OF TRUTH for IQD balance — versioned to end flicker)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wallets (
  user_id    uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  balance    bigint NOT NULL DEFAULT 0 CHECK (balance >= 0 AND balance <= 100000000000),
  version    bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_wallets_updated_at_desc
  ON public.wallets (updated_at DESC);

-- ----------------------------------------------------------------------------
-- 5. Double-Entry Ledger (append-only, immutable audit trail of EVERY IQD move)
--    Invariant: wallets.balance == COALESCE(SUM(ledger.amount), 0)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ledger (
  id             bigserial PRIMARY KEY,
  user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  entry_type     text NOT NULL CHECK (entry_type IN (
    'BET_PLACE',
    'BET_CANCEL_REFUND',
    'BET_WIN',
    'DEPOSIT',
    'WITHDRAW_HOLD',
    'WITHDRAW_REJECT_REFUND',
    'PROMO_BONUS',
    'ADMIN_ADJUST',
    'USER_CREATE_GRANT',
    'MIGRATION_OPENING'
  )),
  amount         bigint NOT NULL CHECK (amount <> 0 AND amount BETWEEN -100000000000 AND 100000000000),
  balance_before bigint NOT NULL CHECK (balance_before >= 0),
  balance_after  bigint NOT NULL CHECK (balance_after >= 0 AND balance_after = balance_before + amount),
  wallet_version bigint NOT NULL CHECK (wallet_version >= 1),
  ref_type       text CHECK (ref_type IS NULL OR char_length(ref_type) <= 40),
  ref_id         text CHECK (ref_id IS NULL OR char_length(ref_id) <= 128),
  request_id     text CHECK (request_id IS NULL OR char_length(request_id) <= 128),
  actor_id       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email    text NOT NULL DEFAULT '' CHECK (char_length(actor_email) <= 120),
  note           text NOT NULL DEFAULT '' CHECK (char_length(note) <= 240),
  metadata       jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_ledger_user_created_desc
  ON public.ledger (user_id, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_ledger_created_desc
  ON public.ledger (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_ledger_ref
  ON public.ledger (ref_type, ref_id)
  WHERE ref_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_ledger_actor_created_desc
  ON public.ledger (actor_id, created_at DESC)
  WHERE actor_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_ledger_idempotency
  ON public.ledger (user_id, entry_type, request_id)
  WHERE request_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.tg_ledger_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'public.ledger is append-only; UPDATE and DELETE are forbidden';
END;
$$;

DROP TRIGGER IF EXISTS trg_ledger_no_update ON public.ledger;
CREATE TRIGGER trg_ledger_no_update
  BEFORE UPDATE OR DELETE ON public.ledger
  FOR EACH ROW EXECUTE FUNCTION public.tg_ledger_immutable();

-- ----------------------------------------------------------------------------
-- 6. Global Live Game Config (singleton 'live_settings' — exact existing values)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.config (
  id                          text PRIMARY KEY DEFAULT 'live_settings' CHECK (id = 'live_settings'),
  round_duration_seconds      integer NOT NULL DEFAULT 180 CHECK (round_duration_seconds BETWEEN 30 AND 300),
  happy_hour_multiplier       numeric(5, 2) NOT NULL DEFAULT 1.00 CHECK (happy_hour_multiplier BETWEEN 1.00 AND 5.00),
  auto_draw_enabled           boolean NOT NULL DEFAULT true,
  pro_mode_banner_text        text NOT NULL DEFAULT 'LIVE 3-MINUTE KENO STUDIO' CHECK (char_length(pro_mode_banner_text) <= 120),
  maintenance_mode            boolean NOT NULL DEFAULT false,
  deposit_maintenance         boolean NOT NULL DEFAULT false,
  withdraw_maintenance        boolean NOT NULL DEFAULT false,
  maintenance_note            text NOT NULL DEFAULT '' CHECK (char_length(maintenance_note) <= 240),
  min_stake                   bigint NOT NULL DEFAULT 1000 CHECK (min_stake BETWEEN 100 AND 1000000),
  max_stake                   bigint NOT NULL DEFAULT 50000 CHECK (max_stake BETWEEN 100 AND 10000000),
  max_bets_per_user_per_round integer NOT NULL DEFAULT 100 CHECK (max_bets_per_user_per_round BETWEEN 1 AND 500),
  max_stake_per_user_per_round bigint NOT NULL DEFAULT 500000 CHECK (max_stake_per_user_per_round BETWEEN 100 AND 100000000),
  max_payout_per_user_per_round bigint NOT NULL DEFAULT 10000000 CHECK (max_payout_per_user_per_round BETWEEN 1000 AND 1000000000),
  max_payout_per_round        bigint NOT NULL DEFAULT 10000000 CHECK (max_payout_per_round BETWEEN 1000 AND 1000000000),
  target_rtp                  numeric(4, 2) NOT NULL DEFAULT 0.75 CHECK (target_rtp BETWEEN 0.10 AND 0.99),
  ball_reveal_seconds         integer NOT NULL DEFAULT 3 CHECK (ball_reveal_seconds BETWEEN 1 AND 10),
  min_deposit_iqd             bigint NOT NULL DEFAULT 2000 CHECK (min_deposit_iqd BETWEEN 500 AND 50000000),
  min_withdraw_iqd            bigint NOT NULL DEFAULT 10000 CHECK (min_withdraw_iqd BETWEEN 500 AND 50000000),
  max_wallet_iqd              bigint NOT NULL DEFAULT 5000000 CHECK (max_wallet_iqd BETWEEN 1000 AND 100000000),
  deposit_processing_time     text NOT NULL DEFAULT '5–30 minutes' CHECK (char_length(deposit_processing_time) <= 80),
  withdraw_processing_time    text NOT NULL DEFAULT '15–60 minutes' CHECK (char_length(withdraw_processing_time) <= 80),
  contact_email               text NOT NULL DEFAULT 'support@novvabet.com' CHECK (char_length(contact_email) <= 120),
  terms_updated_date          text NOT NULL DEFAULT '2026-12-22' CHECK (char_length(terms_updated_date) <= 40),
  payout_table                jsonb NOT NULL,
  all_in_odds                 jsonb NOT NULL,
  none_in_odds                jsonb NOT NULL,
  updated_by                  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_config_stake_bounds CHECK (max_stake >= min_stake AND max_stake_per_user_per_round >= max_stake),
  CONSTRAINT chk_config_payout_bounds CHECK (max_payout_per_round >= max_payout_per_user_per_round)
);

DROP TRIGGER IF EXISTS trg_config_updated_at ON public.config;
CREATE TRIGGER trg_config_updated_at
  BEFORE UPDATE ON public.config
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- Seed exact existing DEFAULT_GAME_CONFIG (idempotent — preserves admin edits on re-run)
INSERT INTO public.config (
  id,
  round_duration_seconds,
  happy_hour_multiplier,
  auto_draw_enabled,
  pro_mode_banner_text,
  maintenance_mode,
  deposit_maintenance,
  withdraw_maintenance,
  maintenance_note,
  min_stake,
  max_stake,
  max_bets_per_user_per_round,
  max_stake_per_user_per_round,
  max_payout_per_user_per_round,
  max_payout_per_round,
  target_rtp,
  ball_reveal_seconds,
  min_deposit_iqd,
  min_withdraw_iqd,
  max_wallet_iqd,
  deposit_processing_time,
  withdraw_processing_time,
  contact_email,
  terms_updated_date,
  payout_table,
  all_in_odds,
  none_in_odds
) VALUES (
  'live_settings',
  180,
  1.00,
  true,
  'LIVE 3-MINUTE KENO STUDIO',
  false,
  false,
  false,
  '',
  1000,
  50000,
  100,
  500000,
  10000000,
  10000000,
  0.75,
  3,
  2000,
  10000,
  5000000,
  '5–30 minutes',
  '15–60 minutes',
  'support@novvabet.com',
  '2026-12-22',
  '{
    "1":  {"1": 3},
    "2":  {"2": 12.5},
    "3":  {"2": 1.7, "3": 37},
    "4":  {"3": 7.5, "4": 140},
    "5":  {"3": 2.3, "4": 19, "5": 510},
    "6":  {"4": 7.5, "5": 110, "6": 1550},
    "7":  {"4": 5.7, "5": 23.5, "6": 195, "7": 4600},
    "8":  {"5": 17.5, "6": 89, "7": 890, "8": 18000},
    "9":  {"5": 9.5, "6": 34, "7": 240, "8": 2500, "9": 36000},
    "10": {"6": 28, "7": 140, "8": 920, "9": 11000, "10": 110000}
  }'::jsonb,
  '{
    "1": 3, "2": 12.5, "3": 54, "4": 245, "5": 1160,
    "6": 5800, "7": 30700, "8": 172000, "9": 1030000, "10": 6680000
  }'::jsonb,
  '{
    "1": 1.0, "2": 1.34, "3": 1.8, "4": 2.43, "5": 3.3,
    "6": 4.5, "7": 6.17, "8": 8.5, "9": 11.77, "10": 16.38
  }'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 7. Global Synchronized Live Keno Rounds (server-generated only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rounds (
  round_number     bigint PRIMARY KEY CHECK (round_number >= 1),
  drawn_numbers    smallint[] NOT NULL DEFAULT '{}'::smallint[],
  status           text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DRAWING', 'COMPLETED')),
  boost_multiplier numeric(5, 2) NOT NULL DEFAULT 1.00 CHECK (boost_multiplier BETWEEN 1.00 AND 5.00),
  total_pool       bigint NOT NULL DEFAULT 0 CHECK (total_pool >= 0),
  total_bets_count integer NOT NULL DEFAULT 0 CHECK (total_bets_count >= 0),
  total_payout     bigint NOT NULL DEFAULT 0 CHECK (total_payout >= 0),
  opens_at         timestamptz NOT NULL DEFAULT now(),
  closes_at        timestamptz NOT NULL DEFAULT (now() + interval '3 minutes'),
  draw_started_at  timestamptz,
  settled_at       timestamptz,
  rng_seed_hash    text,
  created_by       uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_rounds_drawn_length CHECK (
    (status = 'OPEN' AND coalesce(array_length(drawn_numbers, 1), 0) = 0) OR
    (status = 'DRAWING' AND coalesce(array_length(drawn_numbers, 1), 0) IN (0, 20)) OR
    (status = 'COMPLETED' AND coalesce(array_length(drawn_numbers, 1), 0) = 20)
  )
);

CREATE INDEX IF NOT EXISTS idx_rounds_status_number_desc
  ON public.rounds (status, round_number DESC);

CREATE INDEX IF NOT EXISTS idx_rounds_closes_at
  ON public.rounds (closes_at DESC);

DROP TRIGGER IF EXISTS trg_rounds_updated_at ON public.rounds;
CREATE TRIGGER trg_rounds_updated_at
  BEFORE UPDATE ON public.rounds
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 8. Bets / Keno Tickets (replaces users/{uid}/tickets — RPC-managed only)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.bets (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_ticket_id  text UNIQUE,
  user_id           uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  round_number      bigint NOT NULL CHECK (round_number >= 1),
  request_id        text CHECK (request_id IS NULL OR char_length(request_id) <= 128),
  batch_index       integer NOT NULL DEFAULT 0 CHECK (batch_index >= 0),
  selected_numbers  smallint[] NOT NULL CHECK (array_length(selected_numbers, 1) BETWEEN 1 AND 10),
  drawn_numbers     smallint[] NOT NULL DEFAULT '{}'::smallint[] CHECK (coalesce(array_length(drawn_numbers, 1), 0) IN (0, 20)),
  matched_numbers   smallint[] NOT NULL DEFAULT '{}'::smallint[] CHECK (coalesce(array_length(matched_numbers, 1), 0) <= 10),
  stake             bigint NOT NULL CHECK (stake >= 100 AND stake <= 10000000),
  multiplier        numeric(14, 2) NOT NULL DEFAULT 0 CHECK (multiplier >= 0 AND multiplier <= 7200000),
  bet_type          text NOT NULL DEFAULT 'SYSTEM' CHECK (bet_type IN ('SYSTEM', 'ALL_IN', 'NONE_IN')),
  payout            bigint NOT NULL DEFAULT 0 CHECK (payout >= 0),
  raw_payout        bigint NOT NULL DEFAULT 0 CHECK (raw_payout >= 0),
  reduction_percent numeric(6, 2) NOT NULL DEFAULT 0 CHECK (reduction_percent BETWEEN 0 AND 100),
  combinations      integer NOT NULL DEFAULT 1 CHECK (combinations BETWEEN 1 AND 252),
  stake_per_combo   bigint NOT NULL DEFAULT 0 CHECK (stake_per_combo >= 0 AND stake_per_combo <= 10000000),
  group_size        integer NOT NULL DEFAULT 0 CHECK (group_size BETWEEN 0 AND 10),
  status            text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SETTLED', 'WIN', 'LOST', 'CANCELLED')),
  settled_at        timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);

-- Fast user history pagination (last 20)
CREATE INDEX IF NOT EXISTS idx_bets_user_created_desc
  ON public.bets (user_id, created_at DESC, id DESC);

-- Fast per-round settlement scan (only PENDING rows!)
CREATE INDEX IF NOT EXISTS idx_bets_round_pending
  ON public.bets (round_number, user_id)
  WHERE status = 'PENDING';

-- Fast user active sets lookup for a round
CREATE INDEX IF NOT EXISTS idx_bets_user_round
  ON public.bets (user_id, round_number DESC);

-- Batch idempotency guard: same (user_id, request_id, batch_index) cannot place duplicate bets
CREATE UNIQUE INDEX IF NOT EXISTS idx_bets_user_request_batch
  ON public.bets (user_id, request_id, batch_index)
  WHERE request_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_bets_updated_at ON public.bets;
CREATE TRIGGER trg_bets_updated_at
  BEFORE UPDATE ON public.bets
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 9. Per-User Per-Round Limit Counters (O(1) enforcement of 100 sets / 500k IQD)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_round_stats (
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  round_number bigint NOT NULL CHECK (round_number >= 1),
  bets_count   integer NOT NULL DEFAULT 0 CHECK (bets_count >= 0),
  total_stake  bigint NOT NULL DEFAULT 0 CHECK (total_stake >= 0),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, round_number)
);

CREATE INDEX IF NOT EXISTS idx_user_round_stats_round
  ON public.user_round_stats (round_number);

-- ----------------------------------------------------------------------------
-- 10. Payment Methods (Admin-managed Deposit & Withdraw channels)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id                  text PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name                text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  account_holder_name text NOT NULL DEFAULT '' CHECK (char_length(account_holder_name) <= 80),
  account_number      text NOT NULL CHECK (char_length(account_number) BETWEEN 1 AND 80),
  logo_data_url       text CHECK (logo_data_url IS NULL OR char_length(logo_data_url) <= 250000),
  qr_data_url         text CHECK (qr_data_url IS NULL OR char_length(qr_data_url) <= 250000),
  notes               text CHECK (notes IS NULL OR char_length(notes) <= 300),
  deposit_enabled     boolean NOT NULL DEFAULT true,
  withdraw_enabled    boolean NOT NULL DEFAULT true,
  updated_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_payment_methods_created_desc
  ON public.payment_methods (created_at DESC);

DROP TRIGGER IF EXISTS trg_payment_methods_updated_at ON public.payment_methods;
CREATE TRIGGER trg_payment_methods_updated_at
  BEFORE UPDATE ON public.payment_methods
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 11. Deposits (IQD Deposit Requests — RPC-managed, atomic approval)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.deposits (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_request_id   text UNIQUE,
  user_id             uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name           text NOT NULL CHECK (char_length(user_name) BETWEEN 1 AND 80),
  user_email          text NOT NULL DEFAULT '' CHECK (char_length(user_email) <= 120),
  request_id          text CHECK (request_id IS NULL OR char_length(request_id) <= 128),
  method_id           text REFERENCES public.payment_methods(id) ON DELETE SET NULL,
  method_name         text NOT NULL CHECK (char_length(method_name) BETWEEN 1 AND 60),
  amount              bigint NOT NULL CHECK (amount BETWEEN 500 AND 50000000),
  amount_sent         bigint CHECK (amount_sent IS NULL OR (amount_sent BETWEEN 0 AND 50000000)),
  account_number      text NOT NULL CHECK (char_length(account_number) BETWEEN 1 AND 80),
  account_holder_name text CHECK (account_holder_name IS NULL OR char_length(account_holder_name) <= 80),
  sender_account_name text CHECK (sender_account_name IS NULL OR char_length(sender_account_name) <= 80),
  transfer_reference  text CHECK (transfer_reference IS NULL OR char_length(transfer_reference) <= 80),
  screenshot_data_url text CHECK (screenshot_data_url IS NULL OR char_length(screenshot_data_url) <= 250000),
  note                text NOT NULL DEFAULT '' CHECK (char_length(note) <= 240),
  admin_note          text CHECK (admin_note IS NULL OR char_length(admin_note) <= 240),
  status              text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  processed_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  processed_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_deposits_user_created_desc
  ON public.deposits (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_deposits_status_created_desc
  ON public.deposits (status, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_deposits_user_request_id
  ON public.deposits (user_id, request_id)
  WHERE request_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_deposits_updated_at ON public.deposits;
CREATE TRIGGER trg_deposits_updated_at
  BEFORE UPDATE ON public.deposits
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 12. Withdrawals (IQD Withdraw Requests — atomic hold on request, refund on reject)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.withdrawals (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_request_id   text UNIQUE,
  user_id             uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name           text NOT NULL CHECK (char_length(user_name) BETWEEN 1 AND 80),
  user_email          text NOT NULL DEFAULT '' CHECK (char_length(user_email) <= 120),
  request_id          text CHECK (request_id IS NULL OR char_length(request_id) <= 128),
  method_id           text REFERENCES public.payment_methods(id) ON DELETE SET NULL,
  method_name         text NOT NULL CHECK (char_length(method_name) BETWEEN 1 AND 60),
  amount              bigint NOT NULL CHECK (amount BETWEEN 500 AND 50000000),
  account_number      text NOT NULL CHECK (char_length(account_number) BETWEEN 1 AND 80),
  account_holder_name text CHECK (account_holder_name IS NULL OR char_length(account_holder_name) <= 80),
  user_qr_data_url    text CHECK (user_qr_data_url IS NULL OR char_length(user_qr_data_url) <= 250000),
  note                text NOT NULL DEFAULT '' CHECK (char_length(note) <= 240),
  admin_note          text CHECK (admin_note IS NULL OR char_length(admin_note) <= 240),
  status              text NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
  processed_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  processed_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user_created_desc
  ON public.withdrawals (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_withdrawals_status_created_desc
  ON public.withdrawals (status, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_withdrawals_user_request_id
  ON public.withdrawals (user_id, request_id)
  WHERE request_id IS NOT NULL;

DROP TRIGGER IF EXISTS trg_withdrawals_updated_at ON public.withdrawals;
CREATE TRIGGER trg_withdrawals_updated_at
  BEFORE UPDATE ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 13. Promo Codes & One-Time Redemptions
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.promo_codes (
  code         text PRIMARY KEY CHECK (char_length(code) BETWEEN 3 AND 24 AND code = upper(code)),
  reward_coins bigint NOT NULL CHECK (reward_coins BETWEEN 1000 AND 5000000),
  max_uses     integer NOT NULL CHECK (max_uses BETWEEN 1 AND 10000),
  used_count   integer NOT NULL DEFAULT 0 CHECK (used_count >= 0 AND used_count <= max_uses),
  active       boolean NOT NULL DEFAULT true,
  created_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_promo_codes_active_created_desc
  ON public.promo_codes (active, created_at DESC);

DROP TRIGGER IF EXISTS trg_promo_codes_updated_at ON public.promo_codes;
CREATE TRIGGER trg_promo_codes_updated_at
  BEFORE UPDATE ON public.promo_codes
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE IF NOT EXISTS public.promo_redemptions (
  user_id      uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code         text NOT NULL REFERENCES public.promo_codes(code) ON DELETE CASCADE,
  reward_coins bigint NOT NULL CHECK (reward_coins BETWEEN 1000 AND 5000000),
  created_at   timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, code)
);

CREATE INDEX IF NOT EXISTS idx_promo_redemptions_user_created_desc
  ON public.promo_redemptions (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 14. App Notifications (Wallet status alerts + Admin broadcasts)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notifications (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_notif_id    text UNIQUE,
  target_type        text NOT NULL CHECK (target_type IN ('ALL', 'USER')),
  target_uid         uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  target_name        text NOT NULL DEFAULT '' CHECK (char_length(target_name) <= 80),
  category           text NOT NULL CHECK (category IN ('WALLET_STATUS', 'AD', 'PROMO', 'ANNOUNCEMENT', 'ALERT')),
  title              text NOT NULL CHECK (char_length(title) BETWEEN 1 AND 100),
  body               text NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
  badge_text         text CHECK (badge_text IS NULL OR char_length(badge_text) <= 32),
  related_request_id text CHECK (related_request_id IS NULL OR char_length(related_request_id) <= 128),
  wallet_type        text CHECK (wallet_type IS NULL OR wallet_type IN ('DEPOSIT', 'WITHDRAW')),
  wallet_status      text CHECK (wallet_status IS NULL OR wallet_status IN ('APPROVED', 'REJECTED')),
  amount             bigint CHECK (amount IS NULL OR (amount BETWEEN 0 AND 100000000000)),
  method             text CHECK (method IS NULL OR char_length(method) <= 60),
  sender_uid         uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_notifications_target CHECK (
    (target_type = 'ALL' AND target_uid IS NULL) OR
    (target_type = 'USER' AND target_uid IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_notifications_all_created_desc
  ON public.notifications (created_at DESC)
  WHERE target_type = 'ALL';

CREATE INDEX IF NOT EXISTS idx_notifications_user_created_desc
  ON public.notifications (target_uid, created_at DESC)
  WHERE target_type = 'USER';

-- ----------------------------------------------------------------------------
-- 15. Customer Support Chats & Messages
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.support_chats (
  chat_id          uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  user_id          uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  user_name        text NOT NULL DEFAULT '' CHECK (char_length(user_name) <= 80),
  user_email       text NOT NULL DEFAULT '' CHECK (char_length(user_email) <= 120),
  avatar_url       text CHECK (avatar_url IS NULL OR char_length(avatar_url) <= 1024),
  platform         text NOT NULL DEFAULT 'Web' CHECK (platform IN ('Android', 'Web')),
  mode             text NOT NULL DEFAULT 'LIVE' CHECK (mode IN ('AI', 'LIVE')),
  status           text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED')),
  last_message     text NOT NULL DEFAULT '' CHECK (char_length(last_message) <= 500),
  last_sender_role text NOT NULL DEFAULT 'USER' CHECK (last_sender_role IN ('USER', 'AI', 'ADMIN', 'SYSTEM')),
  unread_for_admin integer NOT NULL DEFAULT 0 CHECK (unread_for_admin BETWEEN 0 AND 10000),
  unread_for_user  integer NOT NULL DEFAULT 0 CHECK (unread_for_user BETWEEN 0 AND 10000),
  live_requested_at timestamptz,
  closed_at        timestamptz,
  closed_by        uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_support_chat_owner CHECK (chat_id = user_id)
);

CREATE INDEX IF NOT EXISTS idx_support_chats_updated_desc
  ON public.support_chats (updated_at DESC);

DROP TRIGGER IF EXISTS trg_support_chats_updated_at ON public.support_chats;
CREATE TRIGGER trg_support_chats_updated_at
  BEFORE UPDATE ON public.support_chats
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

CREATE TABLE IF NOT EXISTS public.support_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  legacy_msg_id text UNIQUE,
  chat_id     uuid NOT NULL REFERENCES public.support_chats(chat_id) ON DELETE CASCADE,
  sender_uid  uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sender_role text NOT NULL CHECK (sender_role IN ('USER', 'AI', 'ADMIN', 'SYSTEM')),
  sender_name text NOT NULL DEFAULT '' CHECK (char_length(sender_name) <= 80),
  text        text NOT NULL CHECK (char_length(text) BETWEEN 1 AND 2000),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_support_messages_chat_created_desc
  ON public.support_messages (chat_id, created_at DESC, id DESC);

-- ----------------------------------------------------------------------------
-- 16. Integration Settings (Telegram alerts — Pro Admin & server-only!)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.integration_settings (
  id              text PRIMARY KEY CHECK (id = 'telegram'),
  enabled         boolean NOT NULL DEFAULT false,
  bot_token       text NOT NULL DEFAULT '' CHECK (char_length(bot_token) <= 140),
  chat_id         text NOT NULL DEFAULT '' CHECK (char_length(chat_id) <= 64),
  notify_deposit  boolean NOT NULL DEFAULT true,
  notify_withdraw boolean NOT NULL DEFAULT true,
  updated_by      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at      timestamptz NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_integration_settings_updated_at ON public.integration_settings;
CREATE TRIGGER trg_integration_settings_updated_at
  BEFORE UPDATE ON public.integration_settings
  FOR EACH ROW EXECUTE FUNCTION public.tg_set_updated_at();

-- ----------------------------------------------------------------------------
-- 17. Wallet Reconciliation Audit Log (hourly & on-demand balance invariant check)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.reconciliation_runs (
  id             bigserial PRIMARY KEY,
  checked_users  integer NOT NULL DEFAULT 0,
  mismatch_count integer NOT NULL DEFAULT 0,
  mismatches     jsonb NOT NULL DEFAULT '[]'::jsonb,
  triggered_by   text NOT NULL DEFAULT 'cron',
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reconciliation_runs_created_desc
  ON public.reconciliation_runs (created_at DESC);

-- ----------------------------------------------------------------------------
-- 18. Auth Signup Trigger: auto-create profile + 0-IQD wallet on auth.users INSERT
--     Also auto-provisions bootstrap Pro Admin for verified rayanitawfiq@gmail.com
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email        text := lower(trim(coalesce(NEW.email, '')));
  v_meta         jsonb := coalesce(NEW.raw_user_meta_data, '{}'::jsonb);
  v_display_name text;
  v_username     text;
  v_avatar       text;
  v_is_bootstrap boolean;
BEGIN
  v_display_name := left(
    coalesce(
      nullif(trim(v_meta->>'display_name'), ''),
      nullif(trim(v_meta->>'full_name'), ''),
      nullif(trim(v_meta->>'name'), ''),
      nullif(split_part(v_email, '@', 1), ''),
      'Nova Player'
    ),
    80
  );

  v_username := nullif(left(trim(coalesce(v_meta->>'username', '')), 40), '');
  IF v_username IS NULL AND v_email LIKE '%@novakeno.app' THEN
    v_username := left(split_part(v_email, '@', 1), 40);
  END IF;

  v_avatar := nullif(left(trim(coalesce(v_meta->>'avatar_url', v_meta->>'picture', '')), 1024), '');
  v_is_bootstrap := (v_email = 'rayanitawfiq@gmail.com' AND NEW.email_confirmed_at IS NOT NULL);

  INSERT INTO public.profiles (
    id, display_name, username, email, avatar_url, role, status, email_verified_at
  ) VALUES (
    NEW.id,
    v_display_name,
    v_username,
    v_email,
    v_avatar,
    CASE WHEN v_is_bootstrap THEN 'admin' ELSE 'player' END,
    'active',
    NEW.email_confirmed_at
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (NEW.id, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  IF v_is_bootstrap THEN
    INSERT INTO public.user_roles (user_id, email, display_name, admin_tier, admin_balance, disabled)
    VALUES (NEW.id, v_email, v_display_name, 'pro', 0, false)
    ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();
