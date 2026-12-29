-- ============================================================================
-- NovaKeno Sportsbook — Global Admin Settlement RPC & Resilient Settle Engine
-- 1. Adds public.sportsbook_admin_get_open_bets(p_limit) so Pro Admin can
--    check and settle ALL users' OPEN/PENDING bets automatically.
-- 2. Upgrades public.sportsbook_settle_bet(...) so outcome maps match by
--    selection id OR match_id fallback, accept WIN/WON/LOST/VOID, handle both
--    OPEN & PENDING bets, credit v_bet.user_id atomically with zero double-payout.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.sportsbook_admin_get_open_bets(p_limit integer DEFAULT 100)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_lim integer := greatest(1, least(200, coalesce(p_limit, 100)));
  v_res jsonb;
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  SELECT coalesce(jsonb_agg(row_obj ORDER BY created_at DESC), '[]'::jsonb)
    INTO v_res
  FROM (
    SELECT
      b.created_at,
      jsonb_build_object(
        'id', b.id,
        'user_id', b.user_id,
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
        'owner_email', coalesce(p.email, ''),
        'owner_name', coalesce(p.display_name, ''),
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
    LEFT JOIN public.profiles p ON p.id = b.user_id
    WHERE upper(b.status) IN ('OPEN', 'PENDING')
    ORDER BY b.created_at DESC
    LIMIT v_lim
  ) sub;

  RETURN v_res;
END;
$$;

REVOKE ALL ON FUNCTION public.sportsbook_admin_get_open_bets(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_admin_get_open_bets(integer) TO authenticated;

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
  v_raw_res      text;
  v_res          text;
  v_any_lost     boolean := false;
  v_any_pending  boolean := false;
  v_all_void     boolean := true;
  v_eff_odds     numeric := 1.0;
  v_final_status text;
  v_payout       bigint := 0;
  v_new_balance  bigint;
  v_v_bal        bigint;
  v_sel_count    integer := 0;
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

  IF upper(v_bet.status) NOT IN ('OPEN', 'PENDING') THEN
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
    v_sel_count := v_sel_count + 1;
    v_raw_res := coalesce(
      p_outcome_map->>v_sel.id::text,
      p_outcome_map->>coalesce(v_sel.match_id, ''),
      v_sel.result,
      'PENDING'
    );
    v_res := upper(trim(v_raw_res));
    IF v_res = 'WON' THEN v_res := 'WIN'; END IF;
    IF v_res = 'LOSS' OR v_res = 'LOSE' THEN v_res := 'LOST'; END IF;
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

  IF v_sel_count = 0 THEN
    RETURN jsonb_build_object('ok', false, 'status', 'OPEN', 'error', 'NO_SELECTIONS');
  END IF;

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
  )
  ON CONFLICT (bet_id) DO NOTHING;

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
    jsonb_build_object('bet_id', v_bet.id, 'bet_code', v_bet.bet_code, 'user_id', v_bet.user_id, 'wallet_mode', v_bet.wallet_mode, 'status', v_final_status, 'payout', v_payout)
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

NOTIFY pgrst, 'reload schema';
