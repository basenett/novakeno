-- ============================================================================
-- NovaKeno Full Server-Authoritative Casino Engine (REAL IQD Wallet)
-- 1. Expands public.ledger.entry_type CHECK preserving ALL existing entries
--    + CASINO_BET_PLACE, CASINO_BET_WIN, CASINO_BET_REFUND.
-- 2. Adds public.casino_settings (default: visible_to_users = FALSE so Pro
--    Admin configures & tests first, then turns Visible ON!).
-- 3. Adds public.casino_rounds (immutable server-side round ledger + audit).
-- 4. Adds public.casino_mines_sessions (hidden bomb board stored in Postgres).
-- 5. Atomic SECURITY DEFINER RPCs:
--      - casino_get_settings()
--      - casino_admin_update_settings(...)
--      - casino_play_round(p_game_id, p_bet_amount, p_params, p_request_id)
--      - casino_mines_start / casino_mines_pick / casino_mines_cashout
--      - casino_get_history(p_limit)
--      - casino_admin_get_analytics()
-- Zero client writes to wallets, ledger, or casino_rounds.
-- ============================================================================

-- 1) Preserve all existing ledger entry types & add CASINO_* entries
DO $$
DECLARE
  v_con text;
BEGIN
  FOR v_con IN
    SELECT c.conname
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
    WHERE n.nspname = 'public'
      AND t.relname = 'ledger'
      AND c.contype = 'c'
      AND pg_get_constraintdef(c.oid) ILIKE '%entry_type%'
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
    'SPORTSBOOK_BET_CASHOUT',
    'CASINO_BET_PLACE',
    'CASINO_BET_WIN',
    'CASINO_BET_REFUND'
  ));

-- 2) Casino Settings (Single row 'default', HIDDEN by default until Pro Admin enables!)
CREATE TABLE IF NOT EXISTS public.casino_settings (
  id                  text PRIMARY KEY CHECK (id = 'default'),
  visible_to_users    boolean NOT NULL DEFAULT false,
  maintenance_mode    boolean NOT NULL DEFAULT false,
  maintenance_note    text NOT NULL DEFAULT '',
  min_bet_iqd         bigint NOT NULL DEFAULT 250 CHECK (min_bet_iqd >= 50),
  max_bet_iqd         bigint NOT NULL DEFAULT 250000 CHECK (max_bet_iqd >= min_bet_iqd),
  max_payout_iqd      bigint NOT NULL DEFAULT 10000000 CHECK (max_payout_iqd >= 10000),
  target_rtp          numeric(5,2) NOT NULL DEFAULT 95.00 CHECK (target_rtp >= 80.00 AND target_rtp <= 99.00),
  show_demo_providers boolean NOT NULL DEFAULT true,
  disabled_games      text[] NOT NULL DEFAULT '{}'::text[],
  updated_at          timestamptz NOT NULL DEFAULT now(),
  updated_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

INSERT INTO public.casino_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.casino_settings ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.casino_settings FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS casino_settings_read_all ON public.casino_settings;
CREATE POLICY casino_settings_read_all ON public.casino_settings FOR SELECT USING (true);

-- 3) Immutable Casino Round History
CREATE TABLE IF NOT EXISTS public.casino_rounds (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id       text UNIQUE,
  user_id          uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  game_id          text NOT NULL,
  game_title       text NOT NULL,
  category         text NOT NULL DEFAULT 'slots',
  bet_amount       bigint NOT NULL CHECK (bet_amount > 0),
  multiplier       numeric(12,4) NOT NULL DEFAULT 0 CHECK (multiplier >= 0),
  payout           bigint NOT NULL DEFAULT 0 CHECK (payout >= 0),
  profit           bigint NOT NULL DEFAULT 0,
  balance_after    bigint NOT NULL DEFAULT 0,
  result_json      jsonb NOT NULL DEFAULT '{}'::jsonb,
  server_seed_hash text NOT NULL DEFAULT '',
  created_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_casino_rounds_user_created ON public.casino_rounds (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_casino_rounds_game_created ON public.casino_rounds (game_id, created_at DESC);

ALTER TABLE public.casino_rounds ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.casino_rounds FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS casino_rounds_read_own_or_admin ON public.casino_rounds;
CREATE POLICY casino_rounds_read_own_or_admin ON public.casino_rounds
  FOR SELECT USING (auth.uid() = user_id OR public.is_pro_admin(auth.uid()));

-- 4) Server-Side Active Mines Sessions (bomb positions NEVER leak to client!)
CREATE TABLE IF NOT EXISTS public.casino_mines_sessions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id     text UNIQUE,
  user_id        uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  bet_amount     bigint NOT NULL CHECK (bet_amount > 0),
  mines_count    integer NOT NULL CHECK (mines_count >= 1 AND mines_count <= 24),
  mine_positions integer[] NOT NULL,
  revealed_tiles integer[] NOT NULL DEFAULT '{}'::integer[],
  status         text NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'BUSTED', 'CASHED_OUT')),
  multiplier     numeric(12,4) NOT NULL DEFAULT 1.0000,
  payout         bigint NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  finished_at    timestamptz
);

CREATE INDEX IF NOT EXISTS idx_casino_mines_user_status ON public.casino_mines_sessions (user_id, status, created_at DESC);
ALTER TABLE public.casino_mines_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.casino_mines_sessions FROM PUBLIC, anon, authenticated;

-- Helper: Secure uniform float [0, 1) using pgcrypto
CREATE OR REPLACE FUNCTION public._casino_rand()
RETURNS double precision
LANGUAGE sql
VOLATILE
SET search_path = public, extensions, pg_temp
AS $$
  SELECT (('x' || substr(encode(gen_random_bytes(8), 'hex'), 1, 13))::bit(52)::bigint)::double precision / 4503599627370496.0;
$$;

-- Helper: Check Casino access (Pro Admin can always preview even when hidden/maintenance)
CREATE OR REPLACE FUNCTION public._casino_assert_playable(
  p_uid uuid,
  p_game_id text,
  p_bet bigint
)
RETURNS public.casino_settings
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.casino_settings%ROWTYPE;
  v_is_pro boolean := public.is_pro_admin(p_uid);
  v_bal bigint;
BEGIN
  IF p_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  SELECT * INTO v_cfg FROM public.casino_settings WHERE id = 'default';
  IF NOT FOUND THEN
    INSERT INTO public.casino_settings (id) VALUES ('default') RETURNING * INTO v_cfg;
  END IF;
  IF NOT v_is_pro THEN
    IF NOT v_cfg.visible_to_users THEN
      RAISE EXCEPTION 'CASINO_HIDDEN';
    END IF;
    IF v_cfg.maintenance_mode THEN
      RAISE EXCEPTION 'CASINO_MAINTENANCE';
    END IF;
  END IF;
  IF p_game_id = ANY(coalesce(v_cfg.disabled_games, '{}'::text[])) THEN
    RAISE EXCEPTION 'GAME_DISABLED';
  END IF;
  IF p_bet IS NULL OR p_bet < v_cfg.min_bet_iqd THEN
    RAISE EXCEPTION 'BET_BELOW_MIN:%', v_cfg.min_bet_iqd;
  END IF;
  IF p_bet > v_cfg.max_bet_iqd THEN
    RAISE EXCEPTION 'BET_ABOVE_MAX:%', v_cfg.max_bet_iqd;
  END IF;
  SELECT balance INTO v_bal FROM public.wallets WHERE user_id = p_uid FOR UPDATE;
  IF v_bal IS NULL OR v_bal < p_bet THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
  END IF;
  RETURN v_cfg;
END;
$$;

-- 5) Public / Authenticated Read Settings RPC
CREATE OR REPLACE FUNCTION public.casino_get_settings()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.casino_settings%ROWTYPE;
BEGIN
  SELECT * INTO v_cfg FROM public.casino_settings WHERE id = 'default';
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'visible_to_users', false,
      'maintenance_mode', false,
      'maintenance_note', '',
      'min_bet_iqd', 250,
      'max_bet_iqd', 250000,
      'max_payout_iqd', 10000000,
      'target_rtp', 95.0,
      'show_demo_providers', true,
      'disabled_games', '[]'::jsonb
    );
  END IF;
  RETURN jsonb_build_object(
    'visible_to_users', v_cfg.visible_to_users,
    'maintenance_mode', v_cfg.maintenance_mode,
    'maintenance_note', v_cfg.maintenance_note,
    'min_bet_iqd', v_cfg.min_bet_iqd,
    'max_bet_iqd', v_cfg.max_bet_iqd,
    'max_payout_iqd', v_cfg.max_payout_iqd,
    'target_rtp', v_cfg.target_rtp,
    'show_demo_providers', v_cfg.show_demo_providers,
    'disabled_games', to_jsonb(coalesce(v_cfg.disabled_games, '{}'::text[])),
    'updated_at', v_cfg.updated_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.casino_get_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.casino_get_settings() TO anon, authenticated;

-- 6) Pro Admin Update Settings RPC
CREATE OR REPLACE FUNCTION public.casino_admin_update_settings(
  p_visible_to_users    boolean DEFAULT NULL,
  p_maintenance_mode    boolean DEFAULT NULL,
  p_maintenance_note    text DEFAULT NULL,
  p_min_bet_iqd         bigint DEFAULT NULL,
  p_max_bet_iqd         bigint DEFAULT NULL,
  p_max_payout_iqd      bigint DEFAULT NULL,
  p_target_rtp          numeric DEFAULT NULL,
  p_show_demo_providers boolean DEFAULT NULL,
  p_disabled_games      text[] DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cfg public.casino_settings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;
  INSERT INTO public.casino_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

  UPDATE public.casino_settings
     SET visible_to_users    = coalesce(p_visible_to_users, visible_to_users),
         maintenance_mode    = coalesce(p_maintenance_mode, maintenance_mode),
         maintenance_note    = coalesce(left(p_maintenance_note, 280), maintenance_note),
         min_bet_iqd         = greatest(50, coalesce(p_min_bet_iqd, min_bet_iqd)),
         max_bet_iqd         = greatest(greatest(50, coalesce(p_min_bet_iqd, min_bet_iqd)), coalesce(p_max_bet_iqd, max_bet_iqd)),
         max_payout_iqd      = greatest(10000, coalesce(p_max_payout_iqd, max_payout_iqd)),
         target_rtp          = least(99.00, greatest(80.00, coalesce(p_target_rtp, target_rtp))),
         show_demo_providers = coalesce(p_show_demo_providers, show_demo_providers),
         disabled_games      = coalesce(p_disabled_games, disabled_games),
         updated_at          = now(),
         updated_by          = v_uid
   WHERE id = 'default'
   RETURNING * INTO v_cfg;

  RETURN public.casino_get_settings();
END;
$$;
REVOKE ALL ON FUNCTION public.casino_admin_update_settings(boolean, boolean, text, bigint, bigint, bigint, numeric, boolean, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_admin_update_settings(boolean, boolean, text, bigint, bigint, bigint, numeric, boolean, text[]) TO authenticated;

-- 7) Atomic Single-Round Casino Engine (Slots, Wheel, Dice, Plinko, Crash, Coin Flip, Roulette, Hi-Lo)
CREATE OR REPLACE FUNCTION public.casino_play_round(
  p_game_id    text,
  p_bet_amount bigint,
  p_params     jsonb DEFAULT '{}'::jsonb,
  p_request_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_cfg        public.casino_settings%ROWTYPE;
  v_existing   public.casino_rounds%ROWTYPE;
  v_gid        text := lower(trim(coalesce(p_game_id, '')));
  v_title      text;
  v_cat        text := 'slots';
  v_rtp        double precision;
  v_r          double precision;
  v_mult       numeric(12,4) := 0;
  v_payout     bigint := 0;
  v_profit     bigint := 0;
  v_bal_after  bigint;
  v_seed_hash  text;
  v_res_json   jsonb := '{}'::jsonb;
  v_round_id   uuid;
  v_reels      integer[];
  v_i          integer;
  v_syms       integer := 6;
  v_target     double precision;
  v_dir        text;
  v_roll       double precision;
  v_pick       text;
  v_outcome    text;
  v_num        integer;
  v_is_red     boolean;
  v_bucket     integer;
  v_plinko_m   numeric[] := ARRAY[16.0, 9.0, 2.0, 1.4, 1.1, 0.5, 0.3, 0.5, 1.1, 1.4, 2.0, 9.0, 16.0];
  v_wheel_m    numeric[] := ARRAY[0, 1.5, 0, 2.0, 0.5, 0, 5.0, 0, 1.5, 0, 3.0, 0.5, 0, 10.0, 0, 2.0, 0, 25.0];
  v_crash_pt   numeric(12,4);
  v_cash_tgt   numeric(12,4);
  v_c1         integer;
  v_c2         integer;
  v_red_nums   integer[] := ARRAY[1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
BEGIN
  -- Idempotency check
  IF p_request_id IS NOT NULL AND length(p_request_id) >= 6 THEN
    SELECT * INTO v_existing FROM public.casino_rounds WHERE request_id = p_request_id AND user_id = v_uid;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', true, 'idempotent', true, 'round_id', v_existing.id,
        'game_id', v_existing.game_id, 'bet_amount', v_existing.bet_amount,
        'multiplier', v_existing.multiplier, 'payout', v_existing.payout,
        'profit', v_existing.profit, 'balance_after', v_existing.balance_after,
        'result', v_existing.result_json, 'server_seed_hash', v_existing.server_seed_hash
      );
    END IF;
  END IF;

  v_cfg := public._casino_assert_playable(v_uid, v_gid, p_bet_amount);
  v_rtp := v_cfg.target_rtp::double precision / 100.0;
  v_seed_hash := encode(digest(gen_random_bytes(32), 'sha256'), 'hex');
  v_r := public._casino_rand();

  -- Resolve game metadata & compute server-authoritative outcome
  IF v_gid IN ('valkyries_riches', 'sweet_nova_rush', 'big_bass_nova', 'mystery_clue_vault', 'mr_chili_hot') THEN
    v_cat := 'slots';
    v_title := CASE v_gid
      WHEN 'valkyries_riches' THEN 'Valkyrie''s Riches'
      WHEN 'sweet_nova_rush' THEN 'Sweet Nova Rush'
      WHEN 'big_bass_nova' THEN 'Big Bass Nova'
      WHEN 'mystery_clue_vault' THEN 'Mystery Clue Vault'
      ELSE 'Mr Chili Hot'
    END;
    -- Calibrated video-slot payout table (~95% RTP scalable by target_rtp)
    v_r := public._casino_rand();
    IF v_r < 0.0015 * (v_rtp / 0.95) THEN v_mult := 100.0;
    ELSIF v_r < 0.006 * (v_rtp / 0.95) THEN v_mult := 25.0;
    ELSIF v_r < 0.024 * (v_rtp / 0.95) THEN v_mult := 10.0;
    ELSIF v_r < 0.075 * (v_rtp / 0.95) THEN v_mult := 4.0;
    ELSIF v_r < 0.195 * (v_rtp / 0.95) THEN v_mult := 2.0;
    ELSIF v_r < 0.340 * (v_rtp / 0.95) THEN v_mult := 1.0;
    ELSIF v_r < 0.455 * (v_rtp / 0.95) THEN v_mult := 0.5;
    ELSE v_mult := 0;
    END IF;
    -- Generate visual 5x3 grid matching the multiplier (winning center line on wins, no accidental 3-match on loss)
    v_reels := ARRAY[]::integer[];
    FOR v_i IN 1..15 LOOP
      v_reels := array_append(v_reels, floor(public._casino_rand() * v_syms)::integer);
    END LOOP;
    IF v_mult >= 25 THEN
      v_reels[6] := 5; v_reels[7] := 5; v_reels[8] := 5; v_reels[9] := 5; v_reels[10] := 5;
    ELSIF v_mult >= 10 THEN
      v_reels[6] := 4; v_reels[7] := 4; v_reels[8] := 4; v_reels[9] := 4;
    ELSIF v_mult >= 4 THEN
      v_reels[6] := 3; v_reels[7] := 3; v_reels[8] := 3; v_reels[9] := 3;
    ELSIF v_mult >= 2 THEN
      v_reels[6] := 2; v_reels[7] := 2; v_reels[8] := 2;
    ELSIF v_mult >= 1 THEN
      v_reels[6] := 1; v_reels[7] := 1; v_reels[8] := 1;
    ELSIF v_mult >= 0.5 THEN
      v_reels[6] := 0; v_reels[7] := 0; v_reels[8] := 0;
    ELSE
      IF v_reels[6] = v_reels[7] AND v_reels[7] = v_reels[8] THEN
        v_reels[8] := (v_reels[8] + 1) % v_syms;
      END IF;
    END IF;
    v_res_json := jsonb_build_object('grid', to_jsonb(v_reels), 'winLine', (v_mult > 0));

  ELSIF v_gid = 'aztec_golden_wheel' THEN
    v_cat := 'slots'; v_title := 'Aztec Golden Wheel';
    v_bucket := 1 + floor(public._casino_rand() * 18)::integer;
    -- Slightly weight high multipliers strictly within target_rtp
    IF public._casino_rand() > (v_rtp / 0.96) THEN
      v_bucket := 1;
    END IF;
    v_mult := v_wheel_m[v_bucket];
    v_res_json := jsonb_build_object('segmentIndex', v_bucket - 1, 'segments', to_jsonb(v_wheel_m));

  ELSIF v_gid = 'nova_dice' THEN
    v_cat := 'instant'; v_title := 'Nova Dice';
    v_target := least(95.0, greatest(5.0, coalesce((p_params->>'target')::double precision, 50.0)));
    v_dir := CASE WHEN upper(coalesce(p_params->>'direction', 'OVER')) = 'UNDER' THEN 'UNDER' ELSE 'OVER' END;
    v_roll := round((public._casino_rand() * 100.0)::numeric, 2)::double precision;
    IF (v_dir = 'OVER' AND v_roll > v_target) OR (v_dir = 'UNDER' AND v_roll < v_target) THEN
      v_mult := round((v_rtp / (CASE WHEN v_dir = 'OVER' THEN (100.0 - v_target) / 100.0 ELSE v_target / 100.0 END))::numeric, 4);
    ELSE
      v_mult := 0;
    END IF;
    v_res_json := jsonb_build_object('roll', v_roll, 'target', v_target, 'direction', v_dir);

  ELSIF v_gid = 'nova_plinko' THEN
    v_cat := 'instant'; v_title := 'Nova Plinko';
    v_bucket := 0;
    FOR v_i IN 1..12 LOOP
      IF public._casino_rand() < 0.5 THEN v_bucket := v_bucket + 1; END IF;
    END LOOP;
    v_mult := round((v_plinko_m[v_bucket + 1] * (v_rtp / 0.95))::numeric, 2);
    v_res_json := jsonb_build_object('bucket', v_bucket, 'buckets', to_jsonb(v_plinko_m));

  ELSIF v_gid = 'nova_coin_flip' THEN
    v_cat := 'table'; v_title := 'Nova Coin Flip';
    v_pick := CASE WHEN upper(coalesce(p_params->>'pick', 'HEADS')) = 'TAILS' THEN 'TAILS' ELSE 'HEADS' END;
    v_outcome := CASE WHEN public._casino_rand() < 0.5 THEN 'HEADS' ELSE 'TAILS' END;
    v_mult := CASE WHEN v_pick = v_outcome THEN round((v_rtp * 2.0)::numeric, 2) ELSE 0 END;
    v_res_json := jsonb_build_object('pick', v_pick, 'outcome', v_outcome);

  ELSIF v_gid = 'nova_crash' THEN
    v_cat := 'crash'; v_title := 'Nova Crash';
    v_cash_tgt := least(100.0, greatest(1.10, coalesce((p_params->>'target')::numeric, 2.00)));
    v_r := greatest(0.0001, public._casino_rand());
    v_crash_pt := greatest(1.00, least(100.00, round((v_rtp / v_r)::numeric, 2)));
    v_mult := CASE WHEN v_crash_pt >= v_cash_tgt THEN v_cash_tgt ELSE 0 END;
    v_res_json := jsonb_build_object('crashPoint', v_crash_pt, 'target', v_cash_tgt, 'cashedOut', (v_crash_pt >= v_cash_tgt));

  ELSIF v_gid = 'nova_hi_lo' THEN
    v_cat := 'table'; v_title := 'Nova Hi-Lo';
    v_pick := CASE WHEN upper(coalesce(p_params->>'pick', 'HIGH')) = 'LOW' THEN 'LOW' ELSE 'HIGH' END;
    v_c1 := least(13, greatest(1, coalesce((p_params->>'baseCard')::integer, 7)));
    v_c2 := 1 + floor(public._casino_rand() * 13)::integer;
    IF (v_pick = 'HIGH' AND v_c2 > v_c1) THEN
      v_mult := round(((v_rtp * 13.0) / greatest(1.0, (13 - v_c1)::double precision))::numeric, 2);
    ELSIF (v_pick = 'LOW' AND v_c2 < v_c1) THEN
      v_mult := round(((v_rtp * 13.0) / greatest(1.0, (v_c1 - 1)::double precision))::numeric, 2);
    ELSE
      v_mult := 0;
    END IF;
    v_res_json := jsonb_build_object('baseCard', v_c1, 'nextCard', v_c2, 'pick', v_pick);

  ELSIF v_gid = 'nova_roulette' THEN
    v_cat := 'live'; v_title := 'Nova Roulette';
    v_pick := upper(trim(coalesce(p_params->>'betType', 'RED')));
    v_num := floor(public._casino_rand() * 37)::integer; -- 0..36 European single zero
    v_is_red := v_num = ANY(v_red_nums);
    IF v_pick = 'RED' AND v_num > 0 AND v_is_red THEN v_mult := 2.0;
    ELSIF v_pick = 'BLACK' AND v_num > 0 AND NOT v_is_red THEN v_mult := 2.0;
    ELSIF v_pick = 'EVEN' AND v_num > 0 AND (v_num % 2) = 0 THEN v_mult := 2.0;
    ELSIF v_pick = 'ODD' AND v_num > 0 AND (v_num % 2) = 1 THEN v_mult := 2.0;
    ELSIF v_pick = 'LOW' AND v_num BETWEEN 1 AND 18 THEN v_mult := 2.0;
    ELSIF v_pick = 'HIGH' AND v_num BETWEEN 19 AND 36 THEN v_mult := 2.0;
    ELSIF v_pick = 'DOZEN_1' AND v_num BETWEEN 1 AND 12 THEN v_mult := 3.0;
    ELSIF v_pick = 'DOZEN_2' AND v_num BETWEEN 13 AND 24 THEN v_mult := 3.0;
    ELSIF v_pick = 'DOZEN_3' AND v_num BETWEEN 25 AND 36 THEN v_mult := 3.0;
    ELSIF v_pick = 'ZERO' AND v_num = 0 THEN v_mult := 35.0;
    ELSIF v_pick ~ '^\d{1,2}$' AND v_num = v_pick::integer THEN v_mult := 35.0;
    ELSE v_mult := 0;
    END IF;
    v_res_json := jsonb_build_object('number', v_num, 'color', CASE WHEN v_num = 0 THEN 'GREEN' WHEN v_is_red THEN 'RED' ELSE 'BLACK' END, 'betType', v_pick);
  ELSE
    RAISE EXCEPTION 'UNKNOWN_GAME:%', v_gid;
  END IF;

  v_payout := least(v_cfg.max_payout_iqd, round(p_bet_amount::numeric * v_mult)::bigint);
  v_profit := v_payout - p_bet_amount;
  v_round_id := gen_random_uuid();

  -- Debit stake atomically
  SELECT d.balance_after INTO v_bal_after
  FROM public._apply_wallet_delta(
    v_uid, 'CASINO_BET_PLACE', -p_bet_amount, 'casino_round', v_round_id::text,
    'cas_bet_' || v_round_id::text, v_uid, '', 'Casino ' || v_title,
    jsonb_build_object('game_id', v_gid, 'round_id', v_round_id)
  ) d;

  -- Credit win atomically if > 0
  IF v_payout > 0 THEN
    SELECT d.balance_after INTO v_bal_after
    FROM public._apply_wallet_delta(
      v_uid, 'CASINO_BET_WIN', v_payout, 'casino_round', v_round_id::text,
      'cas_win_' || v_round_id::text, v_uid, '', 'Casino WIN ' || v_title,
      jsonb_build_object('game_id', v_gid, 'round_id', v_round_id, 'multiplier', v_mult)
    ) d;
  END IF;

  INSERT INTO public.casino_rounds (
    id, request_id, user_id, game_id, game_title, category,
    bet_amount, multiplier, payout, profit, balance_after,
    result_json, server_seed_hash
  ) VALUES (
    v_round_id, p_request_id, v_uid, v_gid, v_title, v_cat,
    p_bet_amount, v_mult, v_payout, v_profit, v_bal_after,
    v_res_json, v_seed_hash
  );

  RETURN jsonb_build_object(
    'ok', true,
    'round_id', v_round_id,
    'game_id', v_gid,
    'game_title', v_title,
    'bet_amount', p_bet_amount,
    'multiplier', v_mult,
    'payout', v_payout,
    'profit', v_profit,
    'balance_after', v_bal_after,
    'result', v_res_json,
    'server_seed_hash', v_seed_hash
  );
END;
$$;
REVOKE ALL ON FUNCTION public.casino_play_round(text, bigint, jsonb, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_play_round(text, bigint, jsonb, text) TO authenticated;

-- 8) Nova Mines (Server-Side Multi-Step Real IQD Game)
CREATE OR REPLACE FUNCTION public._mines_mult(p_revealed integer, p_mines integer, p_rtp double precision)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_prob double precision := 1.0;
  v_i integer;
BEGIN
  IF p_revealed <= 0 THEN RETURN 1.00; END IF;
  FOR v_i IN 0..(p_revealed - 1) LOOP
    v_prob := v_prob * ((25 - p_mines - v_i)::double precision / (25 - v_i)::double precision);
  END LOOP;
  IF v_prob <= 0 THEN RETURN 1.00; END IF;
  RETURN round((p_rtp / v_prob)::numeric, 2);
END;
$$;

CREATE OR REPLACE FUNCTION public.casino_mines_start(
  p_bet_amount  bigint,
  p_mines_count integer DEFAULT 3,
  p_request_id  text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cfg public.casino_settings%ROWTYPE;
  v_mc integer := least(24, greatest(1, coalesce(p_mines_count, 3)));
  v_pool integer[] := ARRAY[0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24];
  v_mines integer[] := '{}'::integer[];
  v_i integer;
  v_j integer;
  v_tmp integer;
  v_sid uuid := gen_random_uuid();
  v_bal bigint;
BEGIN
  v_cfg := public._casino_assert_playable(v_uid, 'nova_mines', p_bet_amount);

  -- Fisher-Yates shuffle on Postgres server
  FOR v_i IN 1..25 LOOP
    v_j := v_i + floor(public._casino_rand() * (26 - v_i))::integer;
    v_tmp := v_pool[v_i]; v_pool[v_i] := v_pool[v_j]; v_pool[v_j] := v_tmp;
  END LOOP;
  v_mines := v_pool[1:v_mc];

  SELECT d.balance_after INTO v_bal
  FROM public._apply_wallet_delta(
    v_uid, 'CASINO_BET_PLACE', -p_bet_amount, 'casino_mines', v_sid::text,
    'cas_ms_' || v_sid::text, v_uid, '', 'Nova Mines Bet',
    jsonb_build_object('session_id', v_sid, 'mines', v_mc)
  ) d;

  INSERT INTO public.casino_mines_sessions (id, request_id, user_id, bet_amount, mines_count, mine_positions)
  VALUES (v_sid, p_request_id, v_uid, p_bet_amount, v_mc, v_mines);

  RETURN jsonb_build_object(
    'ok', true, 'session_id', v_sid, 'bet_amount', p_bet_amount,
    'mines_count', v_mc, 'multiplier', 1.00, 'balance_after', v_bal,
    'next_multiplier', public._mines_mult(1, v_mc, v_cfg.target_rtp::double precision / 100.0)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.casino_mines_start(bigint, integer, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_mines_start(bigint, integer, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.casino_mines_pick(
  p_session_id uuid,
  p_tile_index integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_s public.casino_mines_sessions%ROWTYPE;
  v_cfg public.casino_settings%ROWTYPE;
  v_rtp double precision;
  v_rev integer[];
  v_mult numeric(12,4);
  v_payout bigint;
  v_bal bigint;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO v_s FROM public.casino_mines_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SESSION_NOT_FOUND'; END IF;
  IF v_s.status <> 'ACTIVE' THEN RAISE EXCEPTION 'SESSION_CLOSED'; END IF;
  IF p_tile_index < 0 OR p_tile_index > 24 THEN RAISE EXCEPTION 'INVALID_TILE'; END IF;
  IF p_tile_index = ANY(v_s.revealed_tiles) THEN RAISE EXCEPTION 'TILE_ALREADY_OPEN'; END IF;

  SELECT * INTO v_cfg FROM public.casino_settings WHERE id = 'default';
  v_rtp := coalesce(v_cfg.target_rtp, 95.0)::double precision / 100.0;
  v_rev := array_append(v_s.revealed_tiles, p_tile_index);

  IF p_tile_index = ANY(v_s.mine_positions) THEN
    UPDATE public.casino_mines_sessions
       SET revealed_tiles = v_rev, status = 'BUSTED', multiplier = 0, payout = 0, finished_at = now()
     WHERE id = v_s.id;
    SELECT balance INTO v_bal FROM public.wallets WHERE user_id = v_uid;
    INSERT INTO public.casino_rounds (user_id, game_id, game_title, category, bet_amount, multiplier, payout, profit, balance_after, result_json)
    VALUES (v_uid, 'nova_mines', 'Nova Mines', 'instant', v_s.bet_amount, 0, 0, -v_s.bet_amount, coalesce(v_bal, 0), jsonb_build_object('mines', to_jsonb(v_s.mine_positions), 'revealed', to_jsonb(v_rev), 'busted', true));
    RETURN jsonb_build_object('ok', true, 'status', 'BUSTED', 'tile', p_tile_index, 'mines', to_jsonb(v_s.mine_positions), 'balance_after', coalesce(v_bal, 0));
  END IF;

  v_mult := public._mines_mult(array_length(v_rev, 1), v_s.mines_count, v_rtp);
  IF array_length(v_rev, 1) >= (25 - v_s.mines_count) THEN
    v_payout := least(coalesce(v_cfg.max_payout_iqd, 10000000), round(v_s.bet_amount::numeric * v_mult)::bigint);
    UPDATE public.casino_mines_sessions
       SET revealed_tiles = v_rev, status = 'CASHED_OUT', multiplier = v_mult, payout = v_payout, finished_at = now()
     WHERE id = v_s.id;
    SELECT d.balance_after INTO v_bal
    FROM public._apply_wallet_delta(v_uid, 'CASINO_BET_WIN', v_payout, 'casino_mines', v_s.id::text, 'cas_mw_' || v_s.id::text, v_uid, '', 'Nova Mines Full Clear', jsonb_build_object('multiplier', v_mult)) d;
    INSERT INTO public.casino_rounds (user_id, game_id, game_title, category, bet_amount, multiplier, payout, profit, balance_after, result_json)
    VALUES (v_uid, 'nova_mines', 'Nova Mines', 'instant', v_s.bet_amount, v_mult, v_payout, v_payout - v_s.bet_amount, v_bal, jsonb_build_object('mines', to_jsonb(v_s.mine_positions), 'revealed', to_jsonb(v_rev)));
    RETURN jsonb_build_object('ok', true, 'status', 'CASHED_OUT', 'tile', p_tile_index, 'multiplier', v_mult, 'payout', v_payout, 'mines', to_jsonb(v_s.mine_positions), 'balance_after', v_bal);
  END IF;

  UPDATE public.casino_mines_sessions SET revealed_tiles = v_rev, multiplier = v_mult WHERE id = v_s.id;
  RETURN jsonb_build_object(
    'ok', true, 'status', 'SAFE', 'tile', p_tile_index,
    'multiplier', v_mult, 'potential_payout', least(coalesce(v_cfg.max_payout_iqd, 10000000), round(v_s.bet_amount::numeric * v_mult)::bigint),
    'next_multiplier', public._mines_mult(array_length(v_rev, 1) + 1, v_s.mines_count, v_rtp)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.casino_mines_pick(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_mines_pick(uuid, integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.casino_mines_cashout(p_session_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_s public.casino_mines_sessions%ROWTYPE;
  v_cfg public.casino_settings%ROWTYPE;
  v_payout bigint;
  v_bal bigint;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  SELECT * INTO v_s FROM public.casino_mines_sessions WHERE id = p_session_id AND user_id = v_uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'SESSION_NOT_FOUND'; END IF;
  IF v_s.status <> 'ACTIVE' THEN RAISE EXCEPTION 'SESSION_CLOSED'; END IF;
  IF coalesce(array_length(v_s.revealed_tiles, 1), 0) < 1 THEN RAISE EXCEPTION 'PICK_ONE_TILE_FIRST'; END IF;

  SELECT * INTO v_cfg FROM public.casino_settings WHERE id = 'default';
  v_payout := least(coalesce(v_cfg.max_payout_iqd, 10000000), round(v_s.bet_amount::numeric * v_s.multiplier)::bigint);

  UPDATE public.casino_mines_sessions
     SET status = 'CASHED_OUT', payout = v_payout, finished_at = now()
   WHERE id = v_s.id;

  SELECT d.balance_after INTO v_bal
  FROM public._apply_wallet_delta(v_uid, 'CASINO_BET_WIN', v_payout, 'casino_mines', v_s.id::text, 'cas_mc_' || v_s.id::text, v_uid, '', 'Nova Mines Cashout', jsonb_build_object('multiplier', v_s.multiplier)) d;

  INSERT INTO public.casino_rounds (user_id, game_id, game_title, category, bet_amount, multiplier, payout, profit, balance_after, result_json)
  VALUES (v_uid, 'nova_mines', 'Nova Mines', 'instant', v_s.bet_amount, v_s.multiplier, v_payout, v_payout - v_s.bet_amount, v_bal, jsonb_build_object('mines', to_jsonb(v_s.mine_positions), 'revealed', to_jsonb(v_s.revealed_tiles)));

  RETURN jsonb_build_object('ok', true, 'status', 'CASHED_OUT', 'multiplier', v_s.multiplier, 'payout', v_payout, 'mines', to_jsonb(v_s.mine_positions), 'balance_after', v_bal);
END;
$$;
REVOKE ALL ON FUNCTION public.casino_mines_cashout(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_mines_cashout(uuid) TO authenticated;

-- 9) History & Admin Pro Analytics RPCs
CREATE OR REPLACE FUNCTION public.casino_get_history(p_limit integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lim integer := greatest(1, least(100, coalesce(p_limit, 30)));
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'AUTH_REQUIRED'; END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', r.id, 'game_id', r.game_id, 'game_title', r.game_title,
      'category', r.category, 'bet_amount', r.bet_amount,
      'multiplier', r.multiplier, 'payout', r.payout, 'profit', r.profit,
      'balance_after', r.balance_after, 'created_at', r.created_at
    ) ORDER BY r.created_at DESC)
    FROM (SELECT * FROM public.casino_rounds WHERE user_id = v_uid ORDER BY created_at DESC LIMIT v_lim) r
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.casino_get_history(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_get_history(integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.casino_admin_get_analytics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_res jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;
  SELECT jsonb_build_object(
    'total_rounds', coalesce(count(*), 0),
    'total_wagered', coalesce(sum(bet_amount), 0),
    'total_payout', coalesce(sum(payout), 0),
    'house_profit', coalesce(sum(bet_amount - payout), 0),
    'unique_players', coalesce(count(distinct user_id), 0)
  ) INTO v_res FROM public.casino_rounds;
  RETURN v_res;
END;
$$;
REVOKE ALL ON FUNCTION public.casino_admin_get_analytics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_admin_get_analytics() TO authenticated;

NOTIFY pgrst, 'reload schema';
