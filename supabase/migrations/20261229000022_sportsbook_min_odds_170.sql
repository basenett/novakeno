-- ============================================================================
-- NovaKeno Sportsbook: Enforce Strict Minimum Combined Odds >= 1.70
-- ============================================================================
-- Blocks placing any SINGLE, COMBO, or BET_BUILDER ticket whose final
-- combined odds (after correlation adjustment) is strictly below 1.70.
-- Safe to run multiple times (idempotent CREATE OR REPLACE).
-- ============================================================================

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

  -- STRICT MINIMUM ODDS ENFORCEMENT (>= 1.70)
  IF v_combined_odds < 1.70 THEN
    RAISE EXCEPTION 'MIN_ODDS_NOT_MET';
  END IF;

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

NOTIFY pgrst, 'reload schema';
