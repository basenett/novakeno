-- ============================================================================
-- Golden Catch • Dual-Mode Slot Engine (Real Play Server RPC + Admin Pro RTP)
-- File: supabase/migrations/20261231000026_golden_catch_dual_mode.sql
--
-- Fully self-contained & idempotent! Safe to run whether or not 025 was run.
--
-- Features:
-- 1. Ensures public.casino_settings has:
--      - nova_catch_rtp    numeric(5,2) DEFAULT 75.00  (20.00..99.00, 75% = 25% profit)
--      - iqd_per_100_usd   bigint       DEFAULT 168000 (168,000 IQD per $100 USD = 1,680/$1)
--      - maintenance_games text[]       DEFAULT '{}'   (per-game maintenance toggles)
--      - max_bonus_buy_iqd bigint       DEFAULT 50000000
-- 2. Widens target_rtp CHECK to 20.00..99.00 & sets safe min_bet_iqd / max_payout_iqd.
-- 3. Updates casino_get_settings(), casino_admin_update_settings(), casino_admin_get_analytics().
--    * Analytics returns BOTH gc_* and nc_* keys summing ('golden_catch', 'nova_catch').
-- 4. Adds full server-authoritative Golden Catch 5x3 slot RPCs:
--      - public.casino_golden_catch_spin(p_bet_usd, p_buy_bonus, p_request_id)
--      - public.casino_golden_catch_history(p_limit)
--    * Free Play ($100,000 reset-on-refresh) runs strictly in memory on client, zero DB calls.
--    * Real Play uses real Supabase wallets, atomic _apply_wallet_delta(), & idempotency.
--    * Records game_id = 'golden_catch', game_title = 'Golden Catch'.
--    * Checks disabled_games / maintenance_games for 'golden_catch' & 'provider:goldencatch'.
-- 5. Provides thin compatibility aliases for casino_nova_catch_spin/history so any cached tab keeps working.
-- ============================================================================

-- 1) Extend public.casino_settings safely (idempotent)
ALTER TABLE public.casino_settings
  ADD COLUMN IF NOT EXISTS nova_catch_rtp    numeric(5,2) NOT NULL DEFAULT 75.00,
  ADD COLUMN IF NOT EXISTS iqd_per_100_usd   bigint       NOT NULL DEFAULT 168000,
  ADD COLUMN IF NOT EXISTS maintenance_games text[]       NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS max_bonus_buy_iqd bigint       NOT NULL DEFAULT 50000000;

-- Drop & widen CHECK constraints so RTP 20..99 (e.g. 75% = 25% house edge) works cleanly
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
      AND t.relname = 'casino_settings'
      AND c.contype = 'c'
      AND (
        pg_get_constraintdef(c.oid) ILIKE '%target_rtp%'
        OR pg_get_constraintdef(c.oid) ILIKE '%nova_catch_rtp%'
        OR pg_get_constraintdef(c.oid) ILIKE '%iqd_per_100_usd%'
        OR pg_get_constraintdef(c.oid) ILIKE '%max_bonus_buy_iqd%'
      )
  LOOP
    EXECUTE format('ALTER TABLE public.casino_settings DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;
END $$;

ALTER TABLE public.casino_settings
  ADD CONSTRAINT chk_casino_target_rtp     CHECK (target_rtp >= 20.00 AND target_rtp <= 99.00),
  ADD CONSTRAINT chk_casino_nc_rtp         CHECK (nova_catch_rtp >= 20.00 AND nova_catch_rtp <= 99.00),
  ADD CONSTRAINT chk_casino_iqd_per_100    CHECK (iqd_per_100_usd >= 10000 AND iqd_per_100_usd <= 10000000),
  ADD CONSTRAINT chk_casino_max_bonus_buy  CHECK (max_bonus_buy_iqd >= 10000);

INSERT INTO public.casino_settings (id) VALUES ('default') ON CONFLICT (id) DO NOTHING;

-- Allow $0.10 bet (= 168 IQD at 168,000/$100) and large Bonus Buy wins safely
UPDATE public.casino_settings
   SET min_bet_iqd    = CASE WHEN min_bet_iqd = 250 THEN 100 ELSE least(min_bet_iqd, 100) END,
       max_bet_iqd    = greatest(max_bet_iqd, 500000),
       max_payout_iqd = CASE WHEN max_payout_iqd = 10000000 THEN 500000000 ELSE max_payout_iqd END
 WHERE id = 'default';

-- 2) Updated public.casino_get_settings()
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
      'min_bet_iqd', 100,
      'max_bet_iqd', 500000,
      'max_payout_iqd', 500000000,
      'max_bonus_buy_iqd', 50000000,
      'target_rtp', 95.0,
      'nova_catch_rtp', 75.0,
      'iqd_per_100_usd', 168000,
      'show_demo_providers', true,
      'disabled_games', '[]'::jsonb,
      'maintenance_games', '[]'::jsonb
    );
  END IF;
  RETURN jsonb_build_object(
    'visible_to_users', v_cfg.visible_to_users,
    'maintenance_mode', v_cfg.maintenance_mode,
    'maintenance_note', v_cfg.maintenance_note,
    'min_bet_iqd', v_cfg.min_bet_iqd,
    'max_bet_iqd', v_cfg.max_bet_iqd,
    'max_payout_iqd', v_cfg.max_payout_iqd,
    'max_bonus_buy_iqd', v_cfg.max_bonus_buy_iqd,
    'target_rtp', v_cfg.target_rtp,
    'nova_catch_rtp', v_cfg.nova_catch_rtp,
    'iqd_per_100_usd', v_cfg.iqd_per_100_usd,
    'show_demo_providers', v_cfg.show_demo_providers,
    'disabled_games', to_jsonb(coalesce(v_cfg.disabled_games, '{}'::text[])),
    'maintenance_games', to_jsonb(coalesce(v_cfg.maintenance_games, '{}'::text[])),
    'updated_at', v_cfg.updated_at
  );
END;
$$;
REVOKE ALL ON FUNCTION public.casino_get_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.casino_get_settings() TO anon, authenticated;

-- 3) Drop old 9-arg signature to prevent PostgREST overload ambiguity
DROP FUNCTION IF EXISTS public.casino_admin_update_settings(boolean, boolean, text, bigint, bigint, bigint, numeric, boolean, text[]);

CREATE OR REPLACE FUNCTION public.casino_admin_update_settings(
  p_visible_to_users    boolean  DEFAULT NULL,
  p_maintenance_mode    boolean  DEFAULT NULL,
  p_maintenance_note    text     DEFAULT NULL,
  p_min_bet_iqd         bigint   DEFAULT NULL,
  p_max_bet_iqd         bigint   DEFAULT NULL,
  p_max_payout_iqd      bigint   DEFAULT NULL,
  p_target_rtp          numeric  DEFAULT NULL,
  p_show_demo_providers boolean  DEFAULT NULL,
  p_disabled_games      text[]   DEFAULT NULL,
  p_nova_catch_rtp      numeric  DEFAULT NULL,
  p_iqd_per_100_usd     bigint   DEFAULT NULL,
  p_maintenance_games   text[]   DEFAULT NULL,
  p_max_bonus_buy_iqd   bigint   DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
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
         target_rtp          = least(99.00, greatest(20.00, coalesce(p_target_rtp, target_rtp))),
         nova_catch_rtp      = least(99.00, greatest(20.00, coalesce(p_nova_catch_rtp, nova_catch_rtp))),
         iqd_per_100_usd     = least(10000000, greatest(10000, coalesce(p_iqd_per_100_usd, iqd_per_100_usd))),
         show_demo_providers = coalesce(p_show_demo_providers, show_demo_providers),
         disabled_games      = coalesce(p_disabled_games, disabled_games),
         maintenance_games   = coalesce(p_maintenance_games, maintenance_games),
         max_bonus_buy_iqd   = greatest(10000, coalesce(p_max_bonus_buy_iqd, max_bonus_buy_iqd)),
         updated_at          = now(),
         updated_by          = v_uid
   WHERE id = 'default';

  RETURN public.casino_get_settings();
END;
$$;
REVOKE ALL ON FUNCTION public.casino_admin_update_settings(boolean, boolean, text, bigint, bigint, bigint, numeric, boolean, text[], numeric, bigint, text[], bigint) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_admin_update_settings(boolean, boolean, text, bigint, bigint, bigint, numeric, boolean, text[], numeric, bigint, text[], bigint) TO authenticated;

-- 4) Internal RNG / Symbol / Payline helpers (NOT callable by clients)
CREATE OR REPLACE FUNCTION public._nc_pick_symbol(
  p_is_bonus boolean,
  p_fish_w   double precision,
  p_wild_w   double precision
)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_total double precision;
  v_r     double precision;
BEGIN
  IF p_is_bonus THEN
    v_total := 90.0 + p_fish_w + p_wild_w;
    v_r := public._casino_rand() * v_total;
    IF v_r < 6.0 THEN RETURN 'yacht'; END IF; v_r := v_r - 6.0;
    IF v_r < 5.0 THEN RETURN 'rod';   END IF; v_r := v_r - 5.0;
    IF v_r < 6.0 THEN RETURN 'lure';  END IF; v_r := v_r - 6.0;
    IF v_r < 6.0 THEN RETURN 'tackle'; END IF; v_r := v_r - 6.0;
    IF v_r < p_fish_w THEN RETURN 'fish'; END IF; v_r := v_r - p_fish_w;
    IF v_r < 14.0 THEN RETURN 'A'; END IF; v_r := v_r - 14.0;
    IF v_r < 14.0 THEN RETURN 'K'; END IF; v_r := v_r - 14.0;
    IF v_r < 13.0 THEN RETURN 'Q'; END IF; v_r := v_r - 13.0;
    IF v_r < 13.0 THEN RETURN 'J'; END IF; v_r := v_r - 13.0;
    IF v_r < 13.0 THEN RETURN '10'; END IF;
    RETURN 'wild';
  ELSE
    v_r := public._casino_rand() * 101.0;
    IF v_r < 6.0  THEN RETURN 'yacht';  END IF; v_r := v_r - 6.0;
    IF v_r < 5.0  THEN RETURN 'rod';    END IF; v_r := v_r - 5.0;
    IF v_r < 6.0  THEN RETURN 'lure';   END IF; v_r := v_r - 6.0;
    IF v_r < 6.0  THEN RETURN 'tackle'; END IF; v_r := v_r - 6.0;
    IF v_r < 11.0 THEN RETURN 'fish';   END IF; v_r := v_r - 11.0;
    IF v_r < 14.0 THEN RETURN 'A';      END IF; v_r := v_r - 14.0;
    IF v_r < 14.0 THEN RETURN 'K';      END IF; v_r := v_r - 14.0;
    IF v_r < 13.0 THEN RETURN 'Q';      END IF; v_r := v_r - 13.0;
    IF v_r < 13.0 THEN RETURN 'J';      END IF;
    RETURN '10';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._nc_pick_symbol(boolean, double precision, double precision) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._nc_roll_fish_mult()
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_total double precision := 102.8535;
  v_r     double precision;
BEGIN
  v_r := public._casino_rand() * v_total;
  IF v_r < 54.0   THEN RETURN 2;    END IF; v_r := v_r - 54.0;
  IF v_r < 27.0   THEN RETURN 5;    END IF; v_r := v_r - 27.0;
  IF v_r < 11.0   THEN RETURN 10;   END IF; v_r := v_r - 11.0;
  IF v_r < 4.2    THEN RETURN 15;   END IF; v_r := v_r - 4.2;
  IF v_r < 2.2    THEN RETURN 20;   END IF; v_r := v_r - 2.2;
  IF v_r < 0.9    THEN RETURN 25;   END IF; v_r := v_r - 0.9;
  IF v_r < 0.4    THEN RETURN 50;   END IF; v_r := v_r - 0.4;
  IF v_r < 0.12   THEN RETURN 100;  END IF; v_r := v_r - 0.12;
  IF v_r < 0.03   THEN RETURN 200;  END IF; v_r := v_r - 0.03;
  IF v_r < 0.01   THEN RETURN 500;  END IF; v_r := v_r - 0.01;
  IF v_r < 0.002  THEN RETURN 1666; END IF; v_r := v_r - 0.002;
  IF v_r < 0.001  THEN RETURN 2500; END IF;
  RETURN 5000;
END;
$$;
REVOKE ALL ON FUNCTION public._nc_roll_fish_mult() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._nc_sym_pay(p_sym text, p_count integer)
RETURNS numeric
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_sym
    WHEN 'yacht'  THEN CASE p_count WHEN 5 THEN 200 WHEN 4 THEN 20 WHEN 3 THEN 5 WHEN 2 THEN 0.5 ELSE 0 END
    WHEN 'wild'   THEN CASE p_count WHEN 5 THEN 200 WHEN 4 THEN 20 WHEN 3 THEN 5 WHEN 2 THEN 0.5 ELSE 0 END
    WHEN 'rod'    THEN CASE p_count WHEN 5 THEN 100 WHEN 4 THEN 15 WHEN 3 THEN 3 ELSE 0 END
    WHEN 'lure'   THEN CASE p_count WHEN 5 THEN 50  WHEN 4 THEN 10 WHEN 3 THEN 2 ELSE 0 END
    WHEN 'tackle' THEN CASE p_count WHEN 5 THEN 50  WHEN 4 THEN 10 WHEN 3 THEN 2 ELSE 0 END
    WHEN 'fish'   THEN CASE p_count WHEN 5 THEN 20  WHEN 4 THEN 5  WHEN 3 THEN 1 ELSE 0 END
    WHEN 'A'      THEN CASE p_count WHEN 5 THEN 10  WHEN 4 THEN 2.5 WHEN 3 THEN 0.2 ELSE 0 END
    WHEN 'K'      THEN CASE p_count WHEN 5 THEN 10  WHEN 4 THEN 2.5 WHEN 3 THEN 0.2 ELSE 0 END
    WHEN 'Q'      THEN CASE p_count WHEN 5 THEN 5   WHEN 4 THEN 1  WHEN 3 THEN 0.2 ELSE 0 END
    WHEN 'J'      THEN CASE p_count WHEN 5 THEN 5   WHEN 4 THEN 1  WHEN 3 THEN 0.2 ELSE 0 END
    WHEN '10'     THEN CASE p_count WHEN 5 THEN 5   WHEN 4 THEN 1  WHEN 3 THEN 0.2 ELSE 0 END
    ELSE 0
  END::numeric;
$$;
REVOKE ALL ON FUNCTION public._nc_sym_pay(text, integer) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._nc_eval_paylines(p_syms text[], p_bet_usd numeric)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_lines integer[][] := ARRAY[
    ARRAY[1,1,1,1,1],
    ARRAY[0,0,0,0,0],
    ARRAY[2,2,2,2,2],
    ARRAY[0,1,2,1,0],
    ARRAY[2,1,0,1,2],
    ARRAY[0,0,1,2,2],
    ARRAY[2,2,1,0,0],
    ARRAY[1,2,2,2,1],
    ARRAY[1,0,0,0,1],
    ARRAY[1,0,1,2,1]
  ];
  v_colors text[] := ARRAY[
    '#facc15','#38bdf8','#4ade80','#fb7185','#c084fc',
    '#fb923c','#2dd4bf','#f472b6','#a3e635','#60a5fa'
  ];
  v_targets text[] := ARRAY['yacht','rod','lure','tackle','fish','A','K','Q','J','10'];
  v_li integer;
  v_ti integer;
  v_ri integer;
  v_row integer;
  v_s text;
  v_cnt integer;
  v_mult numeric;
  v_pay numeric;
  v_best_sym text;
  v_best_cnt integer;
  v_best_mult numeric;
  v_best_pay numeric;
  v_pos jsonb;
  v_wins jsonb := '[]'::jsonb;
  v_total_mult numeric := 0;
  v_total_usd numeric := 0;
BEGIN
  FOR v_li IN 1..10 LOOP
    v_best_pay := 0;
    v_best_mult := 0;
    v_best_sym := NULL;
    v_best_cnt := 0;

    FOR v_ti IN 1..10 LOOP
      v_cnt := 0;
      FOR v_ri IN 0..4 LOOP
        v_row := v_lines[v_li][v_ri + 1];
        v_s := p_syms[v_ri * 3 + v_row + 1];
        IF v_s = v_targets[v_ti] OR v_s = 'wild' THEN
          v_cnt := v_cnt + 1;
        ELSE
          EXIT;
        END IF;
      END LOOP;
      v_mult := public._nc_sym_pay(v_targets[v_ti], v_cnt);
      IF v_mult > 0 THEN
        v_pay := round(p_bet_usd * v_mult, 2);
        IF v_pay > v_best_pay THEN
          v_best_pay := v_pay;
          v_best_mult := v_mult;
          v_best_sym := v_targets[v_ti];
          v_best_cnt := v_cnt;
        END IF;
      END IF;
    END LOOP;

    v_cnt := 0;
    FOR v_ri IN 0..4 LOOP
      v_row := v_lines[v_li][v_ri + 1];
      v_s := p_syms[v_ri * 3 + v_row + 1];
      IF v_s = 'wild' THEN
        v_cnt := v_cnt + 1;
      ELSE
        EXIT;
      END IF;
    END LOOP;
    v_mult := public._nc_sym_pay('wild', v_cnt);
    IF v_mult > 0 THEN
      v_pay := round(p_bet_usd * v_mult, 2);
      IF v_pay > v_best_pay THEN
        v_best_pay := v_pay;
        v_best_mult := v_mult;
        v_best_sym := 'wild';
        v_best_cnt := v_cnt;
      END IF;
    END IF;

    IF v_best_pay > 0 THEN
      v_pos := '[]'::jsonb;
      FOR v_ri IN 0..(v_best_cnt - 1) LOOP
        v_pos := v_pos || jsonb_build_array(jsonb_build_object('reel', v_ri, 'row', v_lines[v_li][v_ri + 1]));
      END LOOP;
      v_wins := v_wins || jsonb_build_array(jsonb_build_object(
        'lineId', v_li,
        'color', v_colors[v_li],
        'symbol', v_best_sym,
        'count', v_best_cnt,
        'multiplier', v_best_mult,
        'payout', v_best_pay,
        'positions', v_pos
      ));
      v_total_mult := v_total_mult + v_best_mult;
      v_total_usd := round(v_total_usd + v_best_pay, 2);
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'lineWins', v_wins,
    'totalLineMult', v_total_mult,
    'totalLineUsd', v_total_usd
  );
END;
$$;
REVOKE ALL ON FUNCTION public._nc_eval_paylines(text[], numeric) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public._nc_grid_json(p_syms text[], p_mults integer[])
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_grid jsonb := '[]'::jsonb;
  v_col jsonb;
  v_c integer;
  v_r integer;
  v_idx integer;
BEGIN
  FOR v_c IN 0..4 LOOP
    v_col := '[]'::jsonb;
    FOR v_r IN 0..2 LOOP
      v_idx := v_c * 3 + v_r + 1;
      v_col := v_col || jsonb_build_array(jsonb_build_object(
        'symbol', p_syms[v_idx],
        'moneyMult', CASE WHEN p_syms[v_idx] = 'fish' THEN to_jsonb(p_mults[v_idx]) ELSE 'null'::jsonb END
      ));
    END LOOP;
    v_grid := v_grid || jsonb_build_array(v_col);
  END LOOP;
  RETURN v_grid;
END;
$$;
REVOKE ALL ON FUNCTION public._nc_grid_json(text[], integer[]) FROM PUBLIC, anon, authenticated;

-- 5) MAIN REAL-MONEY SERVER-AUTHORITATIVE RPC: public.casino_golden_catch_spin
CREATE OR REPLACE FUNCTION public.casino_golden_catch_spin(
  p_bet_usd    numeric,
  p_buy_bonus  boolean DEFAULT false,
  p_request_id text    DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_uid            uuid := auth.uid();
  v_is_pro         boolean := public.is_pro_admin(v_uid);
  v_cfg            public.casino_settings%ROWTYPE;
  v_existing       public.casino_rounds%ROWTYPE;
  v_req_id         text := nullif(trim(coalesce(p_request_id, '')), '');
  v_bet_usd        numeric(12,2);
  v_buy_bonus      boolean := coalesce(p_buy_bonus, false);
  v_iqd_per_100    bigint;
  v_iqd_per_usd    numeric;
  v_cost_usd       numeric(12,2);
  v_cost_iqd       bigint;
  v_bal_cur        bigint;
  v_bal_after      bigint;
  v_rtp_pct        numeric(5,2);
  v_rtp            double precision;
  v_wild_base      double precision;
  v_fish_base      double precision;
  v_mod_scale      double precision;
  v_seed_hash      text;
  v_round_id       uuid := gen_random_uuid();

  -- Base grid
  v_syms           text[] := array_fill('10'::text, ARRAY[15]);
  v_mults          integer[] := array_fill(0, ARRAY[15]);
  v_c              integer;
  v_r              integer;
  v_idx            integer;
  v_scatter_reels  integer[] := '{}'::integer[];
  v_avail_reels    integer[];
  v_pick_i         integer;
  v_pick_reel      integer;
  v_sc_target      integer := 0;
  v_sc_chance      double precision;
  v_sc_positions   jsonb := '[]'::jsonb;
  v_base_rescue    jsonb := 'null'::jsonb;
  v_base_eval      jsonb;
  v_base_line_usd  numeric(12,2) := 0;
  v_base_mult      numeric(12,4) := 0;
  v_triggered      boolean := false;
  v_init_spins     integer := 0;
  v_base_spins     integer := 0;

  -- Free Spins Bonus state
  v_mod_pool       text[] := ARRAY['more_fish','start_lvl2','extra_spins','more_tools','more_wilds'];
  v_mod_rolls      jsonb := '[]'::jsonb;
  v_active_mods    text[] := '{}'::text[];
  v_has_more_fish  boolean := false;
  v_has_more_wilds boolean := false;
  v_has_more_tools boolean := false;
  v_has_extra_sp   boolean := false;
  v_has_start_l2   boolean := false;
  v_extra_batch    integer := 10;
  v_lvl            integer := 1;
  v_act_mult       integer := 1;
  v_wilds_col      integer := 0;
  v_awarded_lvls   integer := 1;
  v_pending_retrig integer := 0;
  v_spins_left     integer := 0;
  v_total_win_usd  numeric(14,2) := 0;
  v_max_win_usd    numeric(14,2);
  v_max_capped     boolean := false;
  v_bonus_steps    jsonb := '[]'::jsonb;
  v_step_idx       integer := 0;
  v_b_syms         text[];
  v_b_mults        integer[];
  v_b_wild_pos     jsonb;
  v_b_fish_pos     jsonb;
  v_b_wild_cnt     integer;
  v_b_fish_cnt     integer;
  v_b_fish_sum     numeric;
  v_b_rescue       jsonb;
  v_b_eval         jsonb;
  v_b_line_usd     numeric;
  v_b_collect_usd  numeric;
  v_b_step_usd     numeric;
  v_b_added_usd    numeric;
  v_b_collect_evs  jsonb;
  v_b_retrig_ev    jsonb;
  v_fish_w         double precision;
  v_wild_w         double precision;
  v_add_cnt        integer;
  v_tries          integer;
  v_target_lvls    integer;
  v_payout_iqd     bigint;
  v_profit_iqd     bigint;
  v_total_mult     numeric(12,4);
  v_summary_json   jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;

  -- Idempotency check (safe retry without double debit)
  IF v_req_id IS NOT NULL AND length(v_req_id) >= 6 THEN
    SELECT * INTO v_existing
    FROM public.casino_rounds
    WHERE request_id = v_req_id AND user_id = v_uid;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'round_id', v_existing.id,
        'bet_amount_iqd', v_existing.bet_amount,
        'payout_iqd', v_existing.payout,
        'balance_after_iqd', v_existing.balance_after,
        'summary', v_existing.result_json
      );
    END IF;
  END IF;

  -- Validate bet USD
  v_bet_usd := round(coalesce(p_bet_usd, 0), 2);
  IF v_bet_usd < 0.10 OR v_bet_usd > 250.00 THEN
    RAISE EXCEPTION 'INVALID_BET_USD: allowed range $0.10 to $250.00';
  END IF;

  -- Load live Casino settings
  SELECT * INTO v_cfg FROM public.casino_settings WHERE id = 'default';
  IF NOT FOUND THEN
    INSERT INTO public.casino_settings (id) VALUES ('default') RETURNING * INTO v_cfg;
  END IF;

  -- Access checks (Pro Admin may preview hidden/maintenance games)
  IF NOT v_is_pro THEN
    IF NOT coalesce(v_cfg.visible_to_users, false) THEN
      RAISE EXCEPTION 'CASINO_HIDDEN';
    END IF;
    IF coalesce(v_cfg.maintenance_mode, false) THEN
      RAISE EXCEPTION 'CASINO_MAINTENANCE';
    END IF;
    IF 'golden_catch' = ANY(coalesce(v_cfg.maintenance_games, '{}'::text[])) THEN
      RAISE EXCEPTION 'GAME_MAINTENANCE:golden_catch';
    END IF;
  END IF;

  IF 'golden_catch' = ANY(coalesce(v_cfg.disabled_games, '{}'::text[]))
     OR 'provider:goldencatch' = ANY(coalesce(v_cfg.disabled_games, '{}'::text[])) THEN
    RAISE EXCEPTION 'GAME_DISABLED:golden_catch';
  END IF;

  -- Exchange rate: iqd_per_100_usd (default 168,000 IQD = $100 -> 1,680 IQD per $1.00)
  v_iqd_per_100 := coalesce(v_cfg.iqd_per_100_usd, 168000);
  v_iqd_per_usd := v_iqd_per_100::numeric / 100.0;
  v_cost_usd := CASE WHEN v_buy_bonus THEN round(v_bet_usd * 100.0, 2) ELSE v_bet_usd END;
  v_cost_iqd := greatest(1, round(v_cost_usd * v_iqd_per_usd)::bigint);

  IF NOT v_buy_bonus THEN
    IF v_cost_iqd < v_cfg.min_bet_iqd THEN
      RAISE EXCEPTION 'BET_BELOW_MIN:%', v_cfg.min_bet_iqd;
    END IF;
    IF v_cost_iqd > v_cfg.max_bet_iqd THEN
      RAISE EXCEPTION 'BET_ABOVE_MAX:%', v_cfg.max_bet_iqd;
    END IF;
  ELSE
    IF v_cost_iqd > coalesce(v_cfg.max_bonus_buy_iqd, 50000000) THEN
      RAISE EXCEPTION 'BONUS_BUY_ABOVE_MAX:%', coalesce(v_cfg.max_bonus_buy_iqd, 50000000);
    END IF;
  END IF;

  -- Lock wallet & verify real balance
  SELECT balance INTO v_bal_cur FROM public.wallets WHERE user_id = v_uid FOR UPDATE;
  IF v_bal_cur IS NULL OR v_bal_cur < v_cost_iqd THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
  END IF;

  -- Dynamic Admin Pro RTP calibration
  v_rtp_pct := least(99.00, greatest(20.00, coalesce(v_cfg.nova_catch_rtp, 75.00)));
  v_rtp := v_rtp_pct::double precision / 100.0;
  IF v_rtp < 0.50 THEN
    v_wild_base := 0.90 + 1.38 * v_rtp;
  ELSE
    v_wild_base := 1.28 + 0.62 * v_rtp;
  END IF;
  v_fish_base := 12.0 + 3.0 * v_rtp;
  v_mod_scale := 0.55 + 0.45 * v_rtp;
  v_sc_chance := 0.098;
  v_max_win_usd := round(v_bet_usd * 5000.0, 2);
  v_seed_hash := encode(digest(gen_random_bytes(32), 'sha256'), 'hex');

  -- Generate Base 5x3 grid
  FOR v_c IN 0..4 LOOP
    FOR v_r IN 0..2 LOOP
      v_idx := v_c * 3 + v_r + 1;
      v_syms[v_idx] := public._nc_pick_symbol(false, 11.0, 0.0);
      v_mults[v_idx] := CASE WHEN v_syms[v_idx] = 'fish' THEN public._nc_roll_fish_mult() ELSE 0 END;
    END LOOP;
  END LOOP;

  -- Place Scatters (max 1 per reel)
  IF v_buy_bonus THEN
    v_pick_i := floor(public._casino_rand() * 100)::integer;
    v_sc_target := CASE WHEN v_pick_i < 2 THEN 5 WHEN v_pick_i < 12 THEN 4 ELSE 3 END;
    v_avail_reels := ARRAY[0,1,2,3,4];
    WHILE coalesce(array_length(v_scatter_reels, 1), 0) < v_sc_target LOOP
      v_pick_i := 1 + floor(public._casino_rand() * array_length(v_avail_reels, 1))::integer;
      v_pick_reel := v_avail_reels[v_pick_i];
      v_scatter_reels := array_append(v_scatter_reels, v_pick_reel);
      v_avail_reels := array_remove(v_avail_reels, v_pick_reel);
    END LOOP;
  ELSE
    FOR v_c IN 0..4 LOOP
      IF public._casino_rand() < v_sc_chance THEN
        v_scatter_reels := array_append(v_scatter_reels, v_c);
      END IF;
    END LOOP;
  END IF;

  IF coalesce(array_length(v_scatter_reels, 1), 0) > 0 THEN
    FOR v_pick_i IN 1..array_length(v_scatter_reels, 1) LOOP
      v_c := v_scatter_reels[v_pick_i];
      v_r := floor(public._casino_rand() * 3)::integer;
      v_idx := v_c * 3 + v_r + 1;
      v_syms[v_idx] := 'scatter';
      v_mults[v_idx] := 0;
    END LOOP;
  END IF;

  -- Occasional authentic 2-Scatter Hook Rescue on base spins
  IF NOT v_buy_bonus AND coalesce(array_length(v_scatter_reels, 1), 0) = 2 AND public._casino_rand() < 0.06 THEN
    v_avail_reels := ARRAY[0,1,2,3,4];
    FOR v_pick_i IN 1..array_length(v_scatter_reels, 1) LOOP
      v_avail_reels := array_remove(v_avail_reels, v_scatter_reels[v_pick_i]);
    END LOOP;
    IF coalesce(array_length(v_avail_reels, 1), 0) > 0 THEN
      v_pick_i := 1 + floor(public._casino_rand() * array_length(v_avail_reels, 1))::integer;
      v_c := v_avail_reels[v_pick_i];
      v_r := floor(public._casino_rand() * 3)::integer;
      v_idx := v_c * 3 + v_r + 1;
      v_syms[v_idx] := 'scatter';
      v_mults[v_idx] := 0;
      v_scatter_reels := array_append(v_scatter_reels, v_c);
      v_base_rescue := jsonb_build_object('type', 'hook_scatter', 'reel', v_c, 'row', v_r);
    END IF;
  END IF;

  FOR v_c IN 0..4 LOOP
    FOR v_r IN 0..2 LOOP
      IF v_syms[v_c * 3 + v_r + 1] = 'scatter' THEN
        v_sc_positions := v_sc_positions || jsonb_build_array(jsonb_build_object('reel', v_c, 'row', v_r));
      END IF;
    END LOOP;
  END LOOP;

  -- Evaluate Base Paylines
  v_base_eval := public._nc_eval_paylines(v_syms, v_bet_usd);
  v_base_line_usd := least(v_max_win_usd, coalesce((v_base_eval->>'totalLineUsd')::numeric, 0));
  v_base_mult := coalesce((v_base_eval->>'totalLineMult')::numeric, 0);
  v_total_win_usd := v_base_line_usd;

  v_triggered := jsonb_array_length(v_sc_positions) >= 3;
  IF v_triggered THEN
    v_base_spins := CASE
      WHEN jsonb_array_length(v_sc_positions) >= 5 THEN 20
      WHEN jsonb_array_length(v_sc_positions) = 4  THEN 15
      ELSE 10
    END;

    -- Roll 5 Pre-Bonus Hook Modifiers
    FOR v_pick_i IN 0..4 LOOP
      v_sc_chance := (CASE v_pick_i WHEN 0 THEN 0.35 WHEN 1 THEN 0.24 WHEN 2 THEN 0.14 WHEN 3 THEN 0.06 ELSE 0.02 END) * v_mod_scale;
      IF coalesce(array_length(v_mod_pool, 1), 0) > 0 AND public._casino_rand() < v_sc_chance THEN
        v_c := 1 + floor(public._casino_rand() * array_length(v_mod_pool, 1))::integer;
        v_active_mods := array_append(v_active_mods, v_mod_pool[v_c]);
        v_mod_rolls := v_mod_rolls || jsonb_build_array(jsonb_build_object('hooked', true, 'id', v_mod_pool[v_c]));
        v_mod_pool := array_remove(v_mod_pool, v_mod_pool[v_c]);
      ELSE
        v_mod_rolls := v_mod_rolls || jsonb_build_array(jsonb_build_object('hooked', false, 'id', NULL));
      END IF;
    END LOOP;

    v_has_more_fish  := 'more_fish'   = ANY(v_active_mods);
    v_has_more_wilds := 'more_wilds'  = ANY(v_active_mods);
    v_has_more_tools := 'more_tools'  = ANY(v_active_mods);
    v_has_extra_sp   := 'extra_spins' = ANY(v_active_mods);
    v_has_start_l2   := 'start_lvl2'  = ANY(v_active_mods);

    v_extra_batch := CASE WHEN v_has_extra_sp THEN 12 ELSE 10 END;
    v_lvl         := CASE WHEN v_has_start_l2 THEN 2 ELSE 1 END;
    v_act_mult    := CASE WHEN v_lvl = 2 THEN 2 ELSE 1 END;
    v_wilds_col   := CASE WHEN v_lvl = 2 THEN 4 ELSE 0 END;
    v_awarded_lvls := v_lvl;
    v_init_spins  := v_base_spins + CASE WHEN v_has_extra_sp THEN 2 ELSE 0 END;
    v_spins_left  := v_init_spins;

    v_fish_w := v_fish_base + CASE WHEN v_has_more_fish THEN 2.8 ELSE 0.0 END;
    v_wild_w := v_wild_base + CASE WHEN v_has_more_wilds THEN 0.22 ELSE 0.0 END;

    WHILE v_spins_left > 0 AND v_step_idx < 120 AND NOT v_max_capped LOOP
      v_step_idx := v_step_idx + 1;
      v_spins_left := v_spins_left - 1;
      v_b_syms := array_fill('10'::text, ARRAY[15]);
      v_b_mults := array_fill(0, ARRAY[15]);
      v_b_wild_cnt := 0;
      v_b_fish_cnt := 0;
      v_b_rescue := 'null'::jsonb;
      v_b_retrig_ev := 'null'::jsonb;

      FOR v_c IN 0..4 LOOP
        FOR v_r IN 0..2 LOOP
          v_idx := v_c * 3 + v_r + 1;
          v_b_syms[v_idx] := public._nc_pick_symbol(true, v_fish_w, v_wild_w);
          IF v_b_syms[v_idx] = 'fish' THEN
            v_b_mults[v_idx] := public._nc_roll_fish_mult();
            v_b_fish_cnt := v_b_fish_cnt + 1;
          ELSIF v_b_syms[v_idx] = 'wild' THEN
            v_b_wild_cnt := v_b_wild_cnt + 1;
          END IF;
        END LOOP;
      END LOOP;

      IF v_b_wild_cnt > 0 AND v_b_fish_cnt = 0 AND public._casino_rand() < (CASE WHEN v_has_more_tools THEN 0.22 ELSE 0.10 END) THEN
        IF public._casino_rand() < 0.32 THEN
          FOR v_c IN 0..4 LOOP
            FOR v_r IN 0..2 LOOP
              v_idx := v_c * 3 + v_r + 1;
              IF v_b_syms[v_idx] <> 'wild' AND public._casino_rand() < 0.30 THEN
                v_b_syms[v_idx] := 'fish';
                v_b_mults[v_idx] := public._nc_roll_fish_mult();
              END IF;
            END LOOP;
          END LOOP;
          v_b_rescue := jsonb_build_object('type', 'blaster', 'label', 'SONIC BLASTER!');
        ELSE
          v_add_cnt := 2 + floor(public._casino_rand() * 2)::integer;
          v_tries := 0;
          WHILE v_add_cnt > 0 AND v_tries < 18 LOOP
            v_tries := v_tries + 1;
            v_c := floor(public._casino_rand() * 5)::integer;
            v_r := floor(public._casino_rand() * 3)::integer;
            v_idx := v_c * 3 + v_r + 1;
            IF v_b_syms[v_idx] <> 'wild' AND v_b_syms[v_idx] <> 'fish' THEN
              v_b_syms[v_idx] := 'fish';
              v_b_mults[v_idx] := public._nc_roll_fish_mult();
              v_add_cnt := v_add_cnt - 1;
            END IF;
          END LOOP;
          v_b_rescue := jsonb_build_object('type', 'dynamite', 'label', 'DEPTH CHARGE!');
        END IF;
      ELSIF v_b_fish_cnt > 0 AND v_b_wild_cnt = 0 AND public._casino_rand() < (CASE WHEN v_has_more_tools THEN 0.055 ELSE 0.025 END) THEN
        v_c := floor(public._casino_rand() * 5)::integer;
        v_r := floor(public._casino_rand() * 3)::integer;
        v_idx := v_c * 3 + v_r + 1;
        v_b_syms[v_idx] := 'wild';
        v_b_mults[v_idx] := 0;
        v_b_rescue := jsonb_build_object('type', 'hook_wild', 'label', 'CAPTAIN HOOK!', 'reel', v_c, 'row', v_r);
      END IF;

      v_b_wild_pos := '[]'::jsonb;
      v_b_fish_pos := '[]'::jsonb;
      v_b_wild_cnt := 0;
      v_b_fish_cnt := 0;
      v_b_fish_sum := 0;
      FOR v_c IN 0..4 LOOP
        FOR v_r IN 0..2 LOOP
          v_idx := v_c * 3 + v_r + 1;
          IF v_b_syms[v_idx] = 'wild' THEN
            v_b_wild_cnt := v_b_wild_cnt + 1;
            v_b_wild_pos := v_b_wild_pos || jsonb_build_array(jsonb_build_object('reel', v_c, 'row', v_r));
          ELSIF v_b_syms[v_idx] = 'fish' THEN
            v_b_fish_cnt := v_b_fish_cnt + 1;
            v_b_fish_sum := v_b_fish_sum + round(v_bet_usd * v_b_mults[v_idx], 2);
            v_b_fish_pos := v_b_fish_pos || jsonb_build_array(jsonb_build_object('reel', v_c, 'row', v_r, 'moneyMult', v_b_mults[v_idx]));
          END IF;
        END LOOP;
      END LOOP;

      v_b_eval := public._nc_eval_paylines(v_b_syms, v_bet_usd);
      v_b_line_usd := coalesce((v_b_eval->>'totalLineUsd')::numeric, 0);
      v_b_collect_usd := 0;
      v_b_collect_evs := '[]'::jsonb;

      IF v_b_wild_cnt > 0 AND v_b_fish_cnt > 0 THEN
        FOR v_pick_i IN 0..(v_b_wild_cnt - 1) LOOP
          v_b_collect_usd := round(v_b_collect_usd + round(v_b_fish_sum * v_act_mult, 2), 2);
          v_b_collect_evs := v_b_collect_evs || jsonb_build_array(jsonb_build_object(
            'wildPos', v_b_wild_pos->v_pick_i,
            'collectedAmount', round(v_b_fish_sum * v_act_mult, 2),
            'multiplier', v_act_mult
          ));
        END LOOP;
      END IF;

      IF v_b_wild_cnt > 0 AND v_wilds_col < 12 THEN
        v_wilds_col := least(12, v_wilds_col + v_b_wild_cnt);
        v_target_lvls := 1 + floor(v_wilds_col / 4.0)::integer;
        WHILE v_awarded_lvls < v_target_lvls AND v_awarded_lvls < 4 LOOP
          v_awarded_lvls := v_awarded_lvls + 1;
          v_pending_retrig := v_pending_retrig + 1;
        END LOOP;
      END IF;

      v_b_step_usd := round(v_b_line_usd + v_b_collect_usd, 2);
      v_b_added_usd := least(v_max_win_usd - v_total_win_usd, v_b_step_usd);
      v_total_win_usd := round(v_total_win_usd + v_b_added_usd, 2);
      IF v_total_win_usd >= v_max_win_usd THEN
        v_max_capped := true;
      END IF;

      IF v_spins_left = 0 AND v_pending_retrig > 0 AND NOT v_max_capped THEN
        v_pending_retrig := v_pending_retrig - 1;
        v_lvl := least(4, v_lvl + 1);
        v_act_mult := CASE v_lvl WHEN 1 THEN 1 WHEN 2 THEN 2 WHEN 3 THEN 3 ELSE 10 END;
        v_spins_left := v_extra_batch;
        v_b_retrig_ev := jsonb_build_object(
          'nextLevel', v_lvl,
          'nextMultiplier', v_act_mult,
          'extraSpins', v_extra_batch
        );
      END IF;

      v_bonus_steps := v_bonus_steps || jsonb_build_array(jsonb_build_object(
        'step', v_step_idx,
        'spinsLeftAfter', v_spins_left,
        'grid', public._nc_grid_json(v_b_syms, v_b_mults),
        'lineWins', v_b_eval->'lineWins',
        'wilds', v_b_wild_pos,
        'fish', v_b_fish_pos,
        'collectEvents', v_b_collect_evs,
        'rescueEvent', v_b_rescue,
        'stepWinUsd', v_b_added_usd,
        'runningTotalUsd', v_total_win_usd,
        'wildsCollected', v_wilds_col,
        'awardedLevels', v_awarded_lvls,
        'retriggerEvent', v_b_retrig_ev
      ));
    END LOOP;
  END IF;

  -- Final atomic wallet settlement
  v_payout_iqd := least(coalesce(v_cfg.max_payout_iqd, 500000000), greatest(0, round(v_total_win_usd * v_iqd_per_usd)::bigint));
  v_profit_iqd := v_payout_iqd - v_cost_iqd;
  v_total_mult := CASE WHEN v_cost_usd > 0 THEN round(v_total_win_usd / v_cost_usd, 4) ELSE 0 END;

  SELECT d.balance_after INTO v_bal_after
  FROM public._apply_wallet_delta(
    v_uid,
    'CASINO_BET_PLACE',
    -v_cost_iqd,
    'casino_round',
    v_round_id::text,
    'gc_bet_' || v_round_id::text,
    v_uid,
    '',
    CASE WHEN v_buy_bonus THEN 'Golden Catch Bonus Buy ($' || v_cost_usd || ')' ELSE 'Golden Catch Spin ($' || v_cost_usd || ')' END,
    jsonb_build_object('game_id', 'golden_catch', 'bet_usd', v_bet_usd, 'buy_bonus', v_buy_bonus, 'iqd_per_100_usd', v_iqd_per_100)
  ) d;

  IF v_payout_iqd > 0 THEN
    SELECT d.balance_after INTO v_bal_after
    FROM public._apply_wallet_delta(
      v_uid,
      'CASINO_BET_WIN',
      v_payout_iqd,
      'casino_round',
      v_round_id::text,
      'gc_win_' || v_round_id::text,
      v_uid,
      '',
      'Golden Catch WIN ($' || v_total_win_usd || ')',
      jsonb_build_object('game_id', 'golden_catch', 'total_win_usd', v_total_win_usd, 'multiplier', v_total_mult, 'buy_bonus', v_buy_bonus)
    ) d;
  END IF;

  v_summary_json := jsonb_build_object(
    'betUsd', v_bet_usd,
    'costUsd', v_cost_usd,
    'winUsd', v_total_win_usd,
    'iqdPer100Usd', v_iqd_per_100,
    'rtpUsed', v_rtp_pct,
    'isBonus', v_triggered,
    'isBonusBuy', v_buy_bonus,
    'scatters', jsonb_array_length(v_sc_positions),
    'modifiers', to_jsonb(v_active_mods),
    'bonusStepsCount', jsonb_array_length(v_bonus_steps),
    'maxWinCapped', v_max_capped
  );

  INSERT INTO public.casino_rounds (
    id, request_id, user_id, game_id, game_title, category,
    bet_amount, multiplier, payout, profit, balance_after,
    result_json, server_seed_hash
  ) VALUES (
    v_round_id, v_req_id, v_uid, 'golden_catch', 'Golden Catch', 'slots',
    v_cost_iqd, v_total_mult, v_payout_iqd, v_profit_iqd, v_bal_after,
    v_summary_json, v_seed_hash
  );

  RETURN jsonb_build_object(
    'ok', true,
    'round_id', v_round_id,
    'bet_usd', v_bet_usd,
    'cost_usd', v_cost_usd,
    'cost_iqd', v_cost_iqd,
    'total_win_usd', v_total_win_usd,
    'total_win_iqd', v_payout_iqd,
    'balance_after_iqd', v_bal_after,
    'iqd_per_100_usd', v_iqd_per_100,
    'rtp_used', v_rtp_pct,
    'is_bonus', v_triggered,
    'is_bonus_buy', v_buy_bonus,
    'base_grid', public._nc_grid_json(v_syms, v_mults),
    'base_line_wins', v_base_eval->'lineWins',
    'base_line_win_usd', v_base_line_usd,
    'scatter_positions', v_sc_positions,
    'base_rescue_event', v_base_rescue,
    'modifiers', to_jsonb(v_active_mods),
    'modifier_rolls', v_mod_rolls,
    'initial_spins', v_init_spins,
    'extra_per_batch', v_extra_batch,
    'start_level', CASE WHEN v_has_start_l2 THEN 2 ELSE 1 END,
    'bonus_steps', v_bonus_steps,
    'max_win_capped', v_max_capped,
    'server_seed_hash', v_seed_hash
  );
END;
$$;
REVOKE ALL ON FUNCTION public.casino_golden_catch_spin(numeric, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_golden_catch_spin(numeric, boolean, text) TO authenticated;

-- 6) Own Golden Catch History RPC (includes earlier nova_catch rows seamlessly)
CREATE OR REPLACE FUNCTION public.casino_golden_catch_history(p_limit integer DEFAULT 30)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_lim integer := greatest(1, least(60, coalesce(p_limit, 30)));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'AUTH_REQUIRED';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object(
      'id', r.id,
      'cost_iqd', r.bet_amount,
      'payout_iqd', r.payout,
      'profit_iqd', r.profit,
      'multiplier', r.multiplier,
      'bet_usd', coalesce((r.result_json->>'betUsd')::numeric, 0),
      'cost_usd', coalesce((r.result_json->>'costUsd')::numeric, 0),
      'win_usd', coalesce((r.result_json->>'winUsd')::numeric, 0),
      'is_bonus', coalesce((r.result_json->>'isBonus')::boolean, false),
      'is_bonus_buy', coalesce((r.result_json->>'isBonusBuy')::boolean, false),
      'scatters', coalesce((r.result_json->>'scatters')::integer, 0),
      'steps', coalesce((r.result_json->>'bonusStepsCount')::integer, 0),
      'created_at', r.created_at
    ) ORDER BY r.created_at DESC)
    FROM (
      SELECT * FROM public.casino_rounds
      WHERE user_id = v_uid AND game_id IN ('golden_catch', 'nova_catch')
      ORDER BY created_at DESC
      LIMIT v_lim
    ) r
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.casino_golden_catch_history(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_golden_catch_history(integer) TO authenticated;

-- 7) Thin backward-compatibility aliases (for any already-cached client tab)
CREATE OR REPLACE FUNCTION public.casino_nova_catch_spin(
  p_bet_usd    numeric,
  p_buy_bonus  boolean DEFAULT false,
  p_request_id text    DEFAULT NULL
)
RETURNS jsonb
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
  SELECT public.casino_golden_catch_spin(p_bet_usd, p_buy_bonus, p_request_id);
$$;
REVOKE ALL ON FUNCTION public.casino_nova_catch_spin(numeric, boolean, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_nova_catch_spin(numeric, boolean, text) TO authenticated;

CREATE OR REPLACE FUNCTION public.casino_nova_catch_history(p_limit integer DEFAULT 30)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.casino_golden_catch_history(p_limit);
$$;
REVOKE ALL ON FUNCTION public.casino_nova_catch_history(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_nova_catch_history(integer) TO authenticated;

-- 8) Enhanced Admin Pro Analytics (returns BOTH gc_* and nc_* summing golden_catch + nova_catch)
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
  v_gc  jsonb;
  v_cnt bigint;
  v_wag numeric;
  v_pay numeric;
  v_prf numeric;
  v_rtp numeric;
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

  SELECT
    coalesce(count(*), 0),
    coalesce(sum(bet_amount), 0),
    coalesce(sum(payout), 0),
    coalesce(sum(bet_amount - payout), 0),
    CASE WHEN coalesce(sum(bet_amount), 0) > 0
      THEN round((sum(payout)::numeric / sum(bet_amount)::numeric) * 100.0, 2)
      ELSE 0 END
  INTO v_cnt, v_wag, v_pay, v_prf, v_rtp
  FROM public.casino_rounds
  WHERE game_id IN ('golden_catch', 'nova_catch');

  v_gc := jsonb_build_object(
    'gc_rounds', v_cnt,
    'gc_wagered', v_wag,
    'gc_payout', v_pay,
    'gc_profit', v_prf,
    'gc_actual_rtp', v_rtp,
    'nc_rounds', v_cnt,
    'nc_wagered', v_wag,
    'nc_payout', v_pay,
    'nc_profit', v_prf,
    'nc_actual_rtp', v_rtp
  );

  RETURN coalesce(v_res, '{}'::jsonb) || coalesce(v_gc, '{}'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.casino_admin_get_analytics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.casino_admin_get_analytics() TO authenticated;

NOTIFY pgrst, 'reload schema';
