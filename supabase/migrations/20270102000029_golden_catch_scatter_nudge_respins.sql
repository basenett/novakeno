-- ============================================================================
-- Golden Catch: Server-Authoritative 2-Scatter Hold & Nudge Respin Upgrade
-- When 2 Scatter symbols land above the bottom row (row 0 or row 1):
--   - Both in row 0 (top): 2 automatic nudge respins (0->1, then 1->2)
--   - One in row 0 & one in row 1, or both in row 1: 1 automatic nudge respin
--   - Held scatter reels lock and nudge DOWN 1 row; the other 3 reels respin
--   - Stops immediately and triggers Free Spins if a 3rd+ Scatter lands
--   - Returns initial_base_grid and nudge_respin_steps for client animation
-- Also preserves all existing security, wallet math, idempotency, and RTP.
-- ============================================================================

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
  v_initial_syms   text[];
  v_initial_mults  integer[];
  v_nudge_steps    jsonb := '[]'::jsonb;
  v_held_reels     integer[];
  v_max_sc_row     integer;
  v_total_steps    integer;
  v_nstep          integer;
  v_moved_sc       jsonb;
  v_step_sc_pos    jsonb;
  v_next_syms      text[];
  v_next_mults     integer[];
  v_from_r         integer;
  v_to_r           integer;
  v_hit_third      boolean;
  v_respin_sc_ch   double precision := 0.088;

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

  v_bet_usd := round(coalesce(p_bet_usd, 0), 2);
  IF v_bet_usd < 0.10 OR v_bet_usd > 250.00 THEN
    RAISE EXCEPTION 'INVALID_BET_USD: allowed range $0.10 to $250.00';
  END IF;

  SELECT * INTO v_cfg FROM public.casino_settings WHERE id = 'default';
  IF NOT FOUND THEN
    INSERT INTO public.casino_settings (id) VALUES ('default') RETURNING * INTO v_cfg;
  END IF;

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

  SELECT balance INTO v_bal_cur FROM public.wallets WHERE user_id = v_uid FOR UPDATE;
  IF v_bal_cur IS NULL OR v_bal_cur < v_cost_iqd THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE';
  END IF;

  v_rtp_pct := least(99.00, greatest(20.00, coalesce(v_cfg.nova_catch_rtp, 75.00)));
  v_rtp := v_rtp_pct::double precision / 100.0;
  IF v_rtp < 0.50 THEN
    v_wild_base := 0.90 + 1.38 * v_rtp;
  ELSE
    v_wild_base := 1.28 + 0.62 * v_rtp;
  END IF;
  v_fish_base := 12.0 + 3.0 * v_rtp;
  v_mod_scale := 0.55 + 0.45 * v_rtp;
  v_sc_chance := 0.088;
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

  v_initial_syms := v_syms;
  v_initial_mults := v_mults;

  -- Authentic 2-Scatter Hold & Nudge Re-spin on base spins
  IF NOT v_buy_bonus AND coalesce(array_length(v_scatter_reels, 1), 0) = 2 THEN
    v_max_sc_row := -1;
    FOR v_c IN 0..4 LOOP
      FOR v_r IN 0..2 LOOP
        IF v_syms[v_c * 3 + v_r + 1] = 'scatter' AND v_r > v_max_sc_row THEN
          v_max_sc_row := v_r;
        END IF;
      END LOOP;
    END LOOP;

    IF v_max_sc_row >= 0 AND v_max_sc_row < 2 THEN
      v_total_steps := 2 - v_max_sc_row; -- 2 chances if both in row 0, 1 chance if in rows 0/1 or 1/1
      FOR v_nstep IN 1..v_total_steps LOOP
        v_held_reels := '{}'::integer[];
        v_moved_sc := '[]'::jsonb;
        v_next_syms := v_syms;
        v_next_mults := v_mults;

        -- Hold & nudge scatter reels DOWN by 1 row
        FOR v_c IN 0..4 LOOP
          FOR v_r IN 0..2 LOOP
            IF v_syms[v_c * 3 + v_r + 1] = 'scatter' THEN
              v_held_reels := array_append(v_held_reels, v_c);
              v_from_r := v_r;
              v_to_r := least(2, v_from_r + 1);
              v_next_syms[v_c * 3 + 3] := v_syms[v_c * 3 + 2];
              v_next_mults[v_c * 3 + 3] := v_mults[v_c * 3 + 2];
              v_next_syms[v_c * 3 + 2] := v_syms[v_c * 3 + 1];
              v_next_mults[v_c * 3 + 2] := v_mults[v_c * 3 + 1];
              v_next_syms[v_c * 3 + 1] := public._nc_pick_symbol(false, 11.0, 0.0);
              v_next_mults[v_c * 3 + 1] := CASE WHEN v_next_syms[v_c * 3 + 1] = 'fish' THEN public._nc_roll_fish_mult() ELSE 0 END;
              v_moved_sc := v_moved_sc || jsonb_build_array(jsonb_build_object(
                'reel', v_c,
                'fromRow', v_from_r,
                'toRow', v_to_r
              ));
            END IF;
          END LOOP;
        END LOOP;

        -- Re-spin ONLY the remaining non-held reels
        FOR v_c IN 0..4 LOOP
          IF v_c = ANY(v_held_reels) THEN
            CONTINUE;
          END IF;
          FOR v_r IN 0..2 LOOP
            v_idx := v_c * 3 + v_r + 1;
            v_next_syms[v_idx] := public._nc_pick_symbol(false, 11.0, 0.0);
            v_next_mults[v_idx] := CASE WHEN v_next_syms[v_idx] = 'fish' THEN public._nc_roll_fish_mult() ELSE 0 END;
          END LOOP;
          IF public._casino_rand() < v_respin_sc_ch THEN
            v_r := floor(public._casino_rand() * 3)::integer;
            v_idx := v_c * 3 + v_r + 1;
            v_next_syms[v_idx] := 'scatter';
            v_next_mults[v_idx] := 0;
          END IF;
        END LOOP;

        v_syms := v_next_syms;
        v_mults := v_next_mults;

        v_step_sc_pos := '[]'::jsonb;
        FOR v_c IN 0..4 LOOP
          FOR v_r IN 0..2 LOOP
            IF v_syms[v_c * 3 + v_r + 1] = 'scatter' THEN
              v_step_sc_pos := v_step_sc_pos || jsonb_build_array(jsonb_build_object('reel', v_c, 'row', v_r));
            END IF;
          END LOOP;
        END LOOP;

        v_hit_third := jsonb_array_length(v_step_sc_pos) >= 3;
        v_nudge_steps := v_nudge_steps || jsonb_build_array(jsonb_build_object(
          'step', v_nstep,
          'totalSteps', v_total_steps,
          'heldReels', to_jsonb(v_held_reels),
          'movedScatters', v_moved_sc,
          'grid', public._nc_grid_json(v_syms, v_mults),
          'scatterPositions', v_step_sc_pos,
          'hitThirdScatter', v_hit_third
        ));

        EXIT WHEN v_hit_third;
      END LOOP;
    ELSIF public._casino_rand() < 0.06 THEN
      -- Classic rare Hook Rescue when one Scatter is already on the bottom row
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
    'nudgeRespins', jsonb_array_length(v_nudge_steps),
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
    'initial_base_grid', public._nc_grid_json(v_initial_syms, v_initial_mults),
    'base_grid', public._nc_grid_json(v_syms, v_mults),
    'base_line_wins', v_base_eval->'lineWins',
    'base_line_win_usd', v_base_line_usd,
    'scatter_positions', v_sc_positions,
    'base_rescue_event', v_base_rescue,
    'nudge_respin_steps', v_nudge_steps,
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
