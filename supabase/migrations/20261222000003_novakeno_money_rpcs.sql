-- ============================================================================
-- NovaKeno / Nova Bet — Atomic Money & Game RPC Functions (Stage 3, Migration 3)
-- ============================================================================
-- Guarantees:
--   * Every IQD balance change runs inside a SECURITY DEFINER Postgres transaction
--   * SELECT ... FOR UPDATE row locking prevents lost updates & negative balances
--   * Every IQD change writes an immutable row in public.ledger & increments wallets.version
--   * Invariant: wallets.balance == COALESCE(SUM(ledger.amount), 0) at all times
--   * Unique request_id makes place_bet / deposits / withdrawals / promos 100% idempotent
--   * Exact 75% RTP payout table & 3-step proportional settlement preserved from keno-config.js
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Server Round Clock Helpers (exact formula from app.js & NovaKenoViewModel)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.server_round_duration()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT coalesce(
    (SELECT round_duration_seconds FROM public.config WHERE id = 'live_settings'),
    180
  );
$$;

CREATE OR REPLACE FUNCTION public.server_current_round()
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT floor(extract(epoch FROM now()) / public.server_round_duration())::bigint + 839850;
$$;

CREATE OR REPLACE FUNCTION public.server_round_start_ms(p_round_number bigint)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (p_round_number - 839850) * public.server_round_duration()::bigint * 1000;
$$;

CREATE OR REPLACE FUNCTION public.server_round_end_ms(p_round_number bigint)
RETURNS bigint
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT (p_round_number - 839850 + 1) * public.server_round_duration()::bigint * 1000;
$$;

-- Lightweight single-call server clock sync (replaces per-second Firestore reads)
CREATE OR REPLACE FUNCTION public.get_server_time()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg          public.config%ROWTYPE;
  v_now_ms       bigint;
  v_cycle_ms     bigint;
  v_round_num    bigint;
  v_elapsed_ms   bigint;
  v_remaining    integer;
BEGIN
  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  v_now_ms := floor(extract(epoch FROM now()) * 1000)::bigint;
  v_cycle_ms := coalesce(v_cfg.round_duration_seconds, 180)::bigint * 1000;
  v_round_num := (v_now_ms / v_cycle_ms) + 839850;
  v_elapsed_ms := v_now_ms % v_cycle_ms;
  v_remaining := greatest(1, coalesce(v_cfg.round_duration_seconds, 180) - (v_elapsed_ms / 1000)::integer);

  RETURN jsonb_build_object(
    'server_time_ms', v_now_ms,
    'round_number', v_round_num,
    'round_duration_seconds', coalesce(v_cfg.round_duration_seconds, 180),
    'ball_reveal_seconds', coalesce(v_cfg.ball_reveal_seconds, 3),
    'opens_at_ms', (v_round_num - 839850) * v_cycle_ms,
    'closes_at_ms', (v_round_num - 839850 + 1) * v_cycle_ms,
    'seconds_remaining', v_remaining
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Internal Atomic Wallet Mutator (SINGLE WRITER to wallets + ledger)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._apply_wallet_delta(
  p_user_id    uuid,
  p_entry_type text,
  p_amount     bigint,
  p_ref_type   text DEFAULT NULL,
  p_ref_id     text DEFAULT NULL,
  p_request_id text DEFAULT NULL,
  p_actor_id   uuid DEFAULT NULL,
  p_actor_email text DEFAULT '',
  p_note       text DEFAULT '',
  p_metadata   jsonb DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  balance_before bigint,
  balance_after  bigint,
  wallet_version bigint,
  ledger_id      bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cur_balance bigint;
  v_cur_version bigint;
  v_new_balance bigint;
  v_new_version bigint;
  v_ledger_id   bigint;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'INVALID_USER_ID';
  END IF;
  IF p_amount IS NULL OR p_amount = 0 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;

  -- Ensure wallet row exists, then acquire exclusive row lock
  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (p_user_id, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT w.balance, w.version
    INTO v_cur_balance, v_cur_version
  FROM public.wallets w
  WHERE w.user_id = p_user_id
  FOR UPDATE;

  v_new_balance := v_cur_balance + p_amount;
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE: available %, delta %', v_cur_balance, p_amount;
  END IF;
  IF v_new_balance > 100000000000 THEN
    RAISE EXCEPTION 'BALANCE_CAP_EXCEEDED';
  END IF;

  v_new_version := v_cur_version + 1;

  UPDATE public.wallets
     SET balance = v_new_balance,
         version = v_new_version,
         updated_at = now()
   WHERE user_id = p_user_id;

  INSERT INTO public.ledger (
    user_id,
    entry_type,
    amount,
    balance_before,
    balance_after,
    wallet_version,
    ref_type,
    ref_id,
    request_id,
    actor_id,
    actor_email,
    note,
    metadata
  ) VALUES (
    p_user_id,
    p_entry_type,
    p_amount,
    v_cur_balance,
    v_new_balance,
    v_new_version,
    p_ref_type,
    p_ref_id,
    p_request_id,
    p_actor_id,
    left(coalesce(p_actor_email, ''), 120),
    left(coalesce(p_note, ''), 240),
    coalesce(p_metadata, '{}'::jsonb)
  )
  RETURNING id INTO v_ledger_id;

  RETURN QUERY SELECT v_cur_balance, v_new_balance, v_new_version, v_ledger_id;
END;
$$;

-- Never expose _apply_wallet_delta directly to client roles!
REVOKE ALL ON FUNCTION public._apply_wallet_delta(uuid, text, bigint, text, text, text, uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 3. Exact Keno Math Helpers (100% parity with docs/keno-config.js)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._nck(p_n integer, p_k integer)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_kk integer;
  v_r  bigint := 1;
  v_i  integer;
BEGIN
  IF p_k < 0 OR p_k > p_n THEN
    RETURN 0;
  END IF;
  v_kk := least(p_k, p_n - p_k);
  FOR v_i IN 1..v_kk LOOP
    v_r := (v_r * (p_n - v_i + 1)) / v_i;
  END LOOP;
  RETURN v_r::integer;
END;
$$;

CREATE OR REPLACE FUNCTION public._get_keno_multiplier(
  p_cfg         public.config,
  p_picks_count integer,
  p_hits        integer,
  p_bet_type    text,
  p_boost       numeric
)
RETURNS numeric
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_safe_boost numeric := least(1.15, greatest(1.0, coalesce(p_boost, 1.0)));
  v_base       numeric := 0;
  v_raw        text;
BEGIN
  IF p_bet_type = 'SYSTEM' THEN
    v_raw := p_cfg.payout_table -> p_picks_count::text ->> p_hits::text;
    v_base := coalesce(v_raw::numeric, 0);
  ELSIF p_bet_type = 'ALL_IN' THEN
    IF p_hits = p_picks_count THEN
      v_raw := p_cfg.all_in_odds ->> p_picks_count::text;
      v_base := coalesce(v_raw::numeric, 0);
    END IF;
  ELSIF p_bet_type = 'NONE_IN' THEN
    IF p_hits = 0 THEN
      v_raw := p_cfg.none_in_odds ->> p_picks_count::text;
      v_base := coalesce(v_raw::numeric, 0);
    END IF;
  END IF;

  IF v_base IS NULL OR v_base <= 0 THEN
    RETURN 0;
  END IF;
  RETURN round(least(7200000::numeric, v_base * v_safe_boost), 2);
END;
$$;

CREATE OR REPLACE FUNCTION public._evaluate_ticket_raw_payout(
  p_cfg              public.config,
  p_selected_numbers smallint[],
  p_bet_type         text,
  p_stake            bigint,
  p_group_size       integer,
  p_stake_per_combo  bigint,
  p_drawn_numbers    smallint[],
  p_boost            numeric
)
RETURNS TABLE (
  raw_payout      bigint,
  multiplier      numeric,
  matched_numbers smallint[]
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
DECLARE
  v_picks_len       integer := coalesce(array_length(p_selected_numbers, 1), 0);
  v_matched         smallint[];
  v_hits            integer;
  v_combos          integer;
  v_spc             bigint;
  v_k               integer;
  v_min_k           integer;
  v_max_k           integer;
  v_combo_count     integer;
  v_m               numeric;
  v_best_mult       numeric := 0;
  v_raw_total       bigint := 0;
BEGIN
  SELECT coalesce(array_agg(n ORDER BY ord), '{}'::smallint[])
    INTO v_matched
  FROM unnest(p_selected_numbers) WITH ORDINALITY AS s(n, ord)
  WHERE n = ANY(p_drawn_numbers);

  v_hits := coalesce(array_length(v_matched, 1), 0);

  IF p_bet_type = 'SYSTEM'
     AND p_group_size >= 1
     AND p_group_size < v_picks_len
     AND v_picks_len <= 10 THEN
    v_combos := public._nck(v_picks_len, p_group_size);
    v_spc := CASE
      WHEN p_stake_per_combo > 0 THEN p_stake_per_combo
      WHEN v_combos > 0 THEN round(p_stake::numeric / v_combos)::bigint
      ELSE p_stake
    END;
    v_min_k := greatest(0, p_group_size - (v_picks_len - v_hits));
    v_max_k := least(p_group_size, v_hits);
    FOR v_k IN v_min_k..v_max_k LOOP
      v_combo_count := public._nck(v_hits, v_k) * public._nck(v_picks_len - v_hits, p_group_size - v_k);
      IF v_combo_count > 0 THEN
        v_m := public._get_keno_multiplier(p_cfg, p_group_size, v_k, 'SYSTEM', p_boost);
        IF v_m > v_best_mult THEN
          v_best_mult := v_m;
        END IF;
        IF v_m > 0 THEN
          v_raw_total := v_raw_total + (v_combo_count::bigint * round(v_spc::numeric * v_m)::bigint);
        END IF;
      END IF;
    END LOOP;
    RETURN QUERY SELECT v_raw_total, v_best_mult, v_matched;
    RETURN;
  END IF;

  v_m := public._get_keno_multiplier(p_cfg, v_picks_len, v_hits, p_bet_type, p_boost);
  IF v_m > 0 THEN
    v_raw_total := round(p_stake::numeric * v_m)::bigint;
  ELSE
    v_raw_total := 0;
  END IF;

  RETURN QUERY SELECT v_raw_total, v_m, v_matched;
END;
$$;

REVOKE ALL ON FUNCTION public._nck(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._get_keno_multiplier(public.config, integer, integer, text, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public._evaluate_ticket_raw_payout(public.config, smallint[], text, bigint, integer, bigint, smallint[], numeric) FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4. RPC: place_bet (Batched multi-set bet slip in ONE atomic transaction)
--    p_bets: JSON array of objects:
--      [{ "selected_numbers": [6,7,67,77], "bet_type": "SYSTEM", "stake": 1000,
--         "combinations": 1, "stake_per_combo": 0, "group_size": 0 }, ...]
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.place_bet(
  p_round_number bigint,
  p_bets         jsonb,
  p_request_id   text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid           uuid := auth.uid();
  v_req_id        text := nullif(trim(coalesce(p_request_id, '')), '');
  v_cfg           public.config%ROWTYPE;
  v_cur_round     bigint;
  v_round_status  text;
  v_existing_bets jsonb;
  v_wallet        record;
  v_stats_count   integer := 0;
  v_stats_stake   bigint := 0;
  v_item          jsonb;
  v_idx           integer := 0;
  v_nums          smallint[];
  v_unique_cnt    integer;
  v_bet_type      text;
  v_stake         bigint;
  v_combos        integer;
  v_spc           bigint;
  v_group_size    integer;
  v_added_sets    integer := 0;
  v_total_stake   bigint := 0;
  v_inserted_bets jsonb := '[]'::jsonb;
  v_bet_row       public.bets%ROWTYPE;
  v_delta         record;
  v_email         text := '';
  v_duration      integer;
  v_opens_at      timestamptz;
  v_closes_at     timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;
  IF NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE';
  END IF;
  IF v_req_id IS NULL OR char_length(v_req_id) > 128 THEN
    RAISE EXCEPTION 'INVALID_REQUEST_ID';
  END IF;
  IF p_bets IS NULL OR jsonb_typeof(p_bets) <> 'array' OR jsonb_array_length(p_bets) = 0 THEN
    RAISE EXCEPTION 'EMPTY_SLIP';
  END IF;

  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  IF v_cfg.maintenance_mode THEN
    RAISE EXCEPTION 'MAINTENANCE_MODE';
  END IF;

  -- Serialize same-user wallet & idempotency checks first
  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (v_uid, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT w.balance, w.version INTO v_wallet
  FROM public.wallets w
  WHERE w.user_id = v_uid
  FOR UPDATE;

  -- Idempotency check: if request_id was already committed, return exact prior result
  SELECT jsonb_agg(to_jsonb(b) ORDER BY b.batch_index)
    INTO v_existing_bets
  FROM public.bets b
  WHERE b.user_id = v_uid
    AND b.request_id = v_req_id;

  IF v_existing_bets IS NOT NULL THEN
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'round_number', (v_existing_bets->0->>'round_number')::bigint,
      'balance', v_wallet.balance,
      'wallet_version', v_wallet.version,
      'bets', v_existing_bets
    );
  END IF;

  -- Validate round window
  v_cur_round := public.server_current_round();
  IF p_round_number < v_cur_round OR p_round_number > v_cur_round + 1 THEN
    RAISE EXCEPTION 'ROUND_CLOSED: requested %, current %', p_round_number, v_cur_round;
  END IF;

  SELECT r.status INTO v_round_status
  FROM public.rounds r
  WHERE r.round_number = p_round_number;

  IF v_round_status IS NOT NULL AND v_round_status <> 'OPEN' THEN
    RAISE EXCEPTION 'ROUND_CLOSED';
  END IF;

  -- Validate every draft in the batch before writing anything
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_bets) LOOP
    SELECT array_agg(DISTINCT (x::integer)::smallint ORDER BY (x::integer)::smallint)
      INTO v_nums
    FROM jsonb_array_elements_text(coalesce(v_item->'selected_numbers', '[]'::jsonb)) AS t(x)
    WHERE x ~ '^[0-9]+$' AND (x::integer) BETWEEN 1 AND 80;

    v_unique_cnt := coalesce(array_length(v_nums, 1), 0);
    IF v_unique_cnt < 1 OR v_unique_cnt > 10 THEN
      RAISE EXCEPTION 'INVALID_PICKS';
    END IF;
    IF v_unique_cnt <> jsonb_array_length(coalesce(v_item->'selected_numbers', '[]'::jsonb)) THEN
      RAISE EXCEPTION 'INVALID_PICKS';
    END IF;

    v_bet_type := upper(coalesce(v_item->>'bet_type', 'SYSTEM'));
    IF v_bet_type NOT IN ('SYSTEM', 'ALL_IN', 'NONE_IN') THEN
      RAISE EXCEPTION 'INVALID_BET_TYPE';
    END IF;

    v_stake := coalesce((v_item->>'stake')::bigint, 0);
    IF v_stake < v_cfg.min_stake THEN
      RAISE EXCEPTION 'MIN_STAKE:%', v_cfg.min_stake;
    END IF;
    IF v_stake > v_cfg.max_stake THEN
      RAISE EXCEPTION 'MAX_STAKE:%', v_cfg.max_stake;
    END IF;

    v_added_sets := v_added_sets + 1;
    v_total_stake := v_total_stake + v_stake;
  END LOOP;

  -- Lock per-user per-round limit stats
  INSERT INTO public.user_round_stats (user_id, round_number, bets_count, total_stake)
  VALUES (v_uid, p_round_number, 0, 0)
  ON CONFLICT (user_id, round_number) DO NOTHING;

  SELECT s.bets_count, s.total_stake
    INTO v_stats_count, v_stats_stake
  FROM public.user_round_stats s
  WHERE s.user_id = v_uid AND s.round_number = p_round_number
  FOR UPDATE;

  IF v_stats_count + v_added_sets > v_cfg.max_bets_per_user_per_round THEN
    RAISE EXCEPTION 'MAX_SETS_PER_ROUND:%', v_cfg.max_bets_per_user_per_round;
  END IF;
  IF v_stats_stake + v_total_stake > v_cfg.max_stake_per_user_per_round THEN
    RAISE EXCEPTION 'MAX_STAKE_PER_ROUND:%', v_cfg.max_stake_per_user_per_round;
  END IF;
  IF v_total_stake > v_wallet.balance THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE:%', v_wallet.balance;
  END IF;

  -- Ensure OPEN round row exists so pool stats are tracked cleanly
  v_duration := coalesce(v_cfg.round_duration_seconds, 180);
  v_opens_at := to_timestamp(((p_round_number - 839850) * v_duration)::double precision);
  v_closes_at := to_timestamp(((p_round_number - 839850 + 1) * v_duration)::double precision);

  INSERT INTO public.rounds (
    round_number, drawn_numbers, status, boost_multiplier, total_pool, total_bets_count, opens_at, closes_at
  ) VALUES (
    p_round_number, '{}'::smallint[], 'OPEN', coalesce(v_cfg.happy_hour_multiplier, 1.0), 0, 0, v_opens_at, v_closes_at
  )
  ON CONFLICT (round_number) DO NOTHING;

  SELECT coalesce(p.email, '') INTO v_email FROM public.profiles p WHERE p.id = v_uid;

  -- Atomic debit + ledger entry (ONE entry per bet batch)
  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_uid,
    p_entry_type  := 'BET_PLACE',
    p_amount      := -v_total_stake,
    p_ref_type    := 'round',
    p_ref_id      := p_round_number::text,
    p_request_id  := v_req_id,
    p_actor_id    := v_uid,
    p_actor_email := v_email,
    p_note        := format('Placed %s set(s) on round KN%s', v_added_sets, p_round_number),
    p_metadata    := jsonb_build_object('round_number', p_round_number, 'sets', v_added_sets)
  );

  -- Insert all bet rows
  v_idx := 0;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_bets) LOOP
    SELECT array_agg(DISTINCT (x::integer)::smallint ORDER BY (x::integer)::smallint)
      INTO v_nums
    FROM jsonb_array_elements_text(v_item->'selected_numbers') AS t(x);

    v_bet_type := upper(coalesce(v_item->>'bet_type', 'SYSTEM'));
    v_stake := round(coalesce(nullif(v_item->>'stake', '')::numeric, 0))::bigint;
    v_combos := greatest(1, least(252, round(coalesce(nullif(v_item->>'combinations', '')::numeric, 1))::integer));
    v_spc := greatest(0, least(10000000, round(coalesce(nullif(v_item->>'stake_per_combo', '')::numeric, 0))::bigint));
    v_group_size := greatest(0, least(10, round(coalesce(nullif(v_item->>'group_size', '')::numeric, 0))::integer));

    INSERT INTO public.bets (
      user_id, round_number, request_id, batch_index,
      selected_numbers, stake, bet_type,
      combinations, stake_per_combo, group_size, status
    ) VALUES (
      v_uid, p_round_number, v_req_id, v_idx,
      v_nums, v_stake, v_bet_type,
      v_combos, v_spc, v_group_size, 'PENDING'
    )
    RETURNING * INTO v_bet_row;

    v_inserted_bets := v_inserted_bets || jsonb_build_array(to_jsonb(v_bet_row));
    v_idx := v_idx + 1;
  END LOOP;

  -- Update per-user round stats, lifetime wagered, and round pool
  UPDATE public.user_round_stats
     SET bets_count = bets_count + v_added_sets,
         total_stake = total_stake + v_total_stake,
         updated_at = now()
   WHERE user_id = v_uid AND round_number = p_round_number;

  UPDATE public.profiles
     SET total_wagered = total_wagered + v_total_stake
   WHERE id = v_uid;

  UPDATE public.rounds
     SET total_pool = total_pool + v_total_stake,
         total_bets_count = total_bets_count + v_added_sets
   WHERE round_number = p_round_number;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'round_number', p_round_number,
    'added_sets', v_added_sets,
    'total_stake', v_total_stake,
    'balance', v_delta.balance_after,
    'wallet_version', v_delta.wallet_version,
    'bets', v_inserted_bets
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. RPC: cancel_bet (Pre-draw cancellation strictly >= 5s before draw closes)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cancel_bet(
  p_bet_id     uuid,
  p_request_id text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_bet        public.bets%ROWTYPE;
  v_round_st   text;
  v_now_ms     bigint;
  v_end_ms     bigint;
  v_wallet     record;
  v_delta      record;
  v_email      text := '';
  v_req_id     text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;
  IF NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE';
  END IF;

  SELECT * INTO v_bet
  FROM public.bets
  WHERE id = p_bet_id
  FOR UPDATE;

  IF NOT FOUND OR v_bet.user_id <> v_uid THEN
    RAISE EXCEPTION 'BET_NOT_FOUND';
  END IF;

  -- Idempotent return if already cancelled
  IF v_bet.status = 'CANCELLED' THEN
    SELECT balance, version INTO v_wallet FROM public.wallets WHERE user_id = v_uid;
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'bet_id', v_bet.id,
      'refunded_stake', 0,
      'balance', coalesce(v_wallet.balance, 0),
      'wallet_version', coalesce(v_wallet.version, 0)
    );
  END IF;

  IF v_bet.status <> 'PENDING' THEN
    RAISE EXCEPTION 'BET_ALREADY_SETTLED';
  END IF;

  SELECT r.status INTO v_round_st FROM public.rounds r WHERE r.round_number = v_bet.round_number;
  IF v_round_st IS NOT NULL AND v_round_st <> 'OPEN' THEN
    RAISE EXCEPTION 'CANCEL_WINDOW_CLOSED';
  END IF;

  v_now_ms := floor(extract(epoch FROM now()) * 1000)::bigint;
  v_end_ms := public.server_round_end_ms(v_bet.round_number);
  IF v_now_ms > v_end_ms - 5000 THEN
    RAISE EXCEPTION 'CANCEL_WINDOW_CLOSED';
  END IF;

  v_req_id := coalesce(nullif(trim(coalesce(p_request_id, '')), ''), 'cancel_bet_' || v_bet.id::text);
  SELECT coalesce(p.email, '') INTO v_email FROM public.profiles p WHERE p.id = v_uid;

  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_uid,
    p_entry_type  := 'BET_CANCEL_REFUND',
    p_amount      := v_bet.stake,
    p_ref_type    := 'bet',
    p_ref_id      := v_bet.id::text,
    p_request_id  := v_req_id,
    p_actor_id    := v_uid,
    p_actor_email := v_email,
    p_note        := format('Cancelled bet on round KN%s', v_bet.round_number),
    p_metadata    := jsonb_build_object('bet_id', v_bet.id, 'round_number', v_bet.round_number)
  );

  UPDATE public.bets
     SET status = 'CANCELLED'
   WHERE id = v_bet.id;

  UPDATE public.user_round_stats
     SET bets_count = greatest(0, bets_count - 1),
         total_stake = greatest(0, total_stake - v_bet.stake),
         updated_at = now()
   WHERE user_id = v_uid AND round_number = v_bet.round_number;

  UPDATE public.profiles
     SET total_wagered = greatest(0, total_wagered - v_bet.stake)
   WHERE id = v_uid;

  UPDATE public.rounds
     SET total_pool = greatest(0, total_pool - v_bet.stake),
         total_bets_count = greatest(0, total_bets_count - 1)
   WHERE round_number = v_bet.round_number;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'bet_id', v_bet.id,
    'refunded_stake', v_bet.stake,
    'balance', v_delta.balance_after,
    'wallet_version', v_delta.wallet_version
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 6. RPC: settle_round (Server/Pro-Admin atomic settlement — exact 3-step caps)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.settle_round(p_round_number bigint)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_server     boolean := (current_user IN ('postgres', 'supabase_admin', 'service_role') OR coalesce(auth.role(), '') = 'service_role');
  v_round         public.rounds%ROWTYPE;
  v_cfg           public.config%ROWTYPE;
  v_pending_cnt   integer := 0;
  v_total_after_u bigint := 0;
  v_round_scale   numeric := 1;
  v_total_payout  bigint := 0;
  v_winners_cnt   integer := 0;
  v_u_rec         record;
BEGIN
  IF NOT v_is_server AND NOT public.is_pro_admin(auth.uid()) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  -- Advisory transaction lock guarantees only ONE settlement ever executes per round
  PERFORM pg_advisory_xact_lock(hashtext('novakeno_settle_round:' || p_round_number::text));

  SELECT * INTO v_round
  FROM public.rounds
  WHERE round_number = p_round_number
  FOR UPDATE;

  IF NOT FOUND OR v_round.status <> 'COMPLETED' OR coalesce(array_length(v_round.drawn_numbers, 1), 0) <> 20 THEN
    RAISE EXCEPTION 'ROUND_NOT_COMPLETED';
  END IF;

  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';

  -- Build temporary per-ticket evaluation table inside this transaction
  CREATE TEMP TABLE IF NOT EXISTS _tmp_settle_items (
    bet_id            uuid PRIMARY KEY,
    user_id           uuid NOT NULL,
    raw_payout        bigint NOT NULL,
    after_user_cap    bigint NOT NULL,
    final_payout      bigint NOT NULL,
    multiplier        numeric(14, 2) NOT NULL,
    matched_numbers   smallint[] NOT NULL,
    reduction_percent numeric(6, 2) NOT NULL DEFAULT 0
  ) ON COMMIT DROP;

  TRUNCATE TABLE _tmp_settle_items;

  -- Step (a): evaluate raw payout per PENDING ticket (lock rows FOR UPDATE)
  INSERT INTO _tmp_settle_items (
    bet_id, user_id, raw_payout, after_user_cap, final_payout, multiplier, matched_numbers
  )
  SELECT
    b.id,
    b.user_id,
    ev.raw_payout,
    ev.raw_payout,
    ev.raw_payout,
    ev.multiplier,
    ev.matched_numbers
  FROM (
    SELECT *
    FROM public.bets
    WHERE round_number = p_round_number
      AND status = 'PENDING'
    ORDER BY user_id, id
    FOR UPDATE
  ) b
  CROSS JOIN LATERAL public._evaluate_ticket_raw_payout(
    v_cfg,
    b.selected_numbers,
    b.bet_type,
    b.stake,
    b.group_size,
    b.stake_per_combo,
    v_round.drawn_numbers,
    v_round.boost_multiplier
  ) ev;

  GET DIAGNOSTICS v_pending_cnt = ROW_COUNT;

  IF v_pending_cnt = 0 THEN
    IF v_round.settled_at IS NULL THEN
      UPDATE public.rounds SET settled_at = now() WHERE round_number = p_round_number;
    END IF;
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'round_number', p_round_number,
      'settled_bets', 0,
      'winners_count', 0,
      'total_payout', v_round.total_payout
    );
  END IF;

  -- Step (b): per-user proportional cap (max_payout_per_user_per_round)
  WITH user_totals AS (
    SELECT user_id, sum(raw_payout)::bigint AS user_raw
    FROM _tmp_settle_items
    GROUP BY user_id
    HAVING sum(raw_payout) > v_cfg.max_payout_per_user_per_round
  )
  UPDATE _tmp_settle_items t
     SET after_user_cap = floor(t.raw_payout::numeric * (v_cfg.max_payout_per_user_per_round::numeric / ut.user_raw::numeric))::bigint,
         final_payout   = floor(t.raw_payout::numeric * (v_cfg.max_payout_per_user_per_round::numeric / ut.user_raw::numeric))::bigint
  FROM user_totals ut
  WHERE t.user_id = ut.user_id;

  -- Step (c): per-round combined proportional cap (max_payout_per_round)
  SELECT coalesce(sum(after_user_cap), 0)::bigint INTO v_total_after_u FROM _tmp_settle_items;
  IF v_total_after_u > v_cfg.max_payout_per_round AND v_total_after_u > 0 THEN
    v_round_scale := v_cfg.max_payout_per_round::numeric / v_total_after_u::numeric;
    UPDATE _tmp_settle_items
       SET final_payout = floor(after_user_cap::numeric * v_round_scale)::bigint;
  END IF;

  -- Compute exact reduction_percent per ticket
  UPDATE _tmp_settle_items
     SET reduction_percent = CASE
       WHEN raw_payout > 0 AND final_payout < raw_payout
         THEN round(((raw_payout - final_payout)::numeric / raw_payout::numeric) * 100, 2)
       ELSE 0
     END;

  -- Persist all settled ticket outcomes in ONE set-based UPDATE
  UPDATE public.bets b
     SET drawn_numbers     = v_round.drawn_numbers,
         matched_numbers   = t.matched_numbers,
         multiplier        = t.multiplier,
         payout            = t.final_payout,
         raw_payout        = t.raw_payout,
         reduction_percent = t.reduction_percent,
         status            = CASE WHEN t.final_payout > 0 THEN 'WIN' ELSE 'LOST' END,
         settled_at        = now()
  FROM _tmp_settle_items t
  WHERE b.id = t.bet_id;

  -- Credit winning wallets & update player stats in deterministic user_id order (deadlock-free)
  FOR v_u_rec IN
    SELECT
      t.user_id,
      count(*)::bigint AS games_played_inc,
      count(*) FILTER (WHERE t.final_payout > 0)::bigint AS games_won_inc,
      coalesce(sum(t.final_payout), 0)::bigint AS user_payout,
      coalesce(max(t.multiplier), 0)::numeric(14, 2) AS best_mult
    FROM _tmp_settle_items t
    GROUP BY t.user_id
    ORDER BY t.user_id ASC
  LOOP
    IF v_u_rec.user_payout > 0 THEN
      PERFORM public._apply_wallet_delta(
        p_user_id     := v_u_rec.user_id,
        p_entry_type  := 'BET_WIN',
        p_amount      := v_u_rec.user_payout,
        p_ref_type    := 'round',
        p_ref_id      := p_round_number::text,
        p_request_id  := 'settle_round_' || p_round_number::text,
        p_actor_id    := NULL,
        p_actor_email := 'system@novvabet.com',
        p_note        := format('Round KN%s payout (%s winning set(s))', p_round_number, v_u_rec.games_won_inc),
        p_metadata    := jsonb_build_object(
          'round_number', p_round_number,
          'games_played', v_u_rec.games_played_inc,
          'games_won', v_u_rec.games_won_inc
        )
      );
      v_winners_cnt := v_winners_cnt + 1;
      v_total_payout := v_total_payout + v_u_rec.user_payout;
    END IF;

    UPDATE public.profiles
       SET games_played    = games_played + v_u_rec.games_played_inc,
           games_won       = games_won + v_u_rec.games_won_inc,
           total_won       = total_won + v_u_rec.user_payout,
           best_multiplier = greatest(best_multiplier, v_u_rec.best_mult)
     WHERE id = v_u_rec.user_id;
  END LOOP;

  UPDATE public.rounds
     SET total_payout = total_payout + v_total_payout,
         settled_at   = now()
   WHERE round_number = p_round_number;

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'round_number', p_round_number,
    'settled_bets', v_pending_cnt,
    'winners_count', v_winners_cnt,
    'total_payout', v_total_payout
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 7. RPCs: Deposits (request_deposit, approve_deposit, reject_deposit)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_deposit(
  p_amount              bigint,
  p_method_id           text,
  p_method_name         text,
  p_account_number      text,
  p_account_holder_name text DEFAULT NULL,
  p_sender_account_name text DEFAULT NULL,
  p_transfer_reference  text DEFAULT NULL,
  p_amount_sent         bigint DEFAULT NULL,
  p_screenshot_data_url text DEFAULT NULL,
  p_note                text DEFAULT '',
  p_request_id          text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_cfg      public.config%ROWTYPE;
  v_prof     public.profiles%ROWTYPE;
  v_req_id   text := nullif(trim(coalesce(p_request_id, '')), '');
  v_existing public.deposits%ROWTYPE;
  v_created  public.deposits%ROWTYPE;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF NOT public.is_active_user(v_uid) THEN RAISE EXCEPTION 'ACCOUNT_INACTIVE'; END IF;

  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  IF v_cfg.deposit_maintenance THEN RAISE EXCEPTION 'DEPOSIT_MAINTENANCE'; END IF;
  IF p_amount IS NULL OR p_amount < v_cfg.min_deposit_iqd OR p_amount > v_cfg.max_wallet_iqd THEN
    RAISE EXCEPTION 'INVALID_DEPOSIT_AMOUNT';
  END IF;

  IF v_req_id IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.deposits
    WHERE user_id = v_uid AND request_id = v_req_id;
    IF FOUND THEN
      RETURN jsonb_build_object('ok', true, 'idempotent', true, 'deposit', to_jsonb(v_existing));
    END IF;
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.deposits (
    user_id, user_name, user_email, request_id,
    method_id, method_name, amount, amount_sent,
    account_number, account_holder_name, sender_account_name,
    transfer_reference, screenshot_data_url, note, status
  ) VALUES (
    v_uid,
    left(coalesce(v_prof.display_name, 'Nova Player'), 80),
    left(coalesce(v_prof.email, ''), 120),
    v_req_id,
    (SELECT pm.id FROM public.payment_methods pm WHERE pm.id = nullif(trim(coalesce(p_method_id, '')), '')),
    left(trim(coalesce(p_method_name, 'ZainCash')), 60),
    p_amount,
    p_amount_sent,
    left(trim(coalesce(p_account_number, '')), 80),
    nullif(left(trim(coalesce(p_account_holder_name, '')), 80), ''),
    nullif(left(trim(coalesce(p_sender_account_name, '')), 80), ''),
    nullif(left(trim(coalesce(p_transfer_reference, '')), 80), ''),
    p_screenshot_data_url,
    left(trim(coalesce(p_note, '')), 240),
    'PENDING'
  )
  RETURNING * INTO v_created;

  RETURN jsonb_build_object('ok', true, 'idempotent', false, 'deposit', to_jsonb(v_created));
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_deposit(
  p_deposit_id uuid,
  p_admin_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid   uuid := auth.uid();
  v_admin_email text := '';
  v_dep         public.deposits%ROWTYPE;
  v_delta       record;
  v_wallet      record;
BEGIN
  IF NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT * INTO v_dep FROM public.deposits WHERE id = p_deposit_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DEPOSIT_NOT_FOUND'; END IF;

  IF v_dep.status = 'APPROVED' THEN
    SELECT balance, version INTO v_wallet FROM public.wallets WHERE user_id = v_dep.user_id;
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'deposit_id', v_dep.id,
      'balance', coalesce(v_wallet.balance, 0),
      'wallet_version', coalesce(v_wallet.version, 0)
    );
  END IF;
  IF v_dep.status <> 'PENDING' THEN
    RAISE EXCEPTION 'DEPOSIT_ALREADY_PROCESSED';
  END IF;

  SELECT coalesce(email, '') INTO v_admin_email FROM public.profiles WHERE id = v_admin_uid;

  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_dep.user_id,
    p_entry_type  := 'DEPOSIT',
    p_amount      := v_dep.amount,
    p_ref_type    := 'deposit',
    p_ref_id      := v_dep.id::text,
    p_request_id  := 'approve_deposit_' || v_dep.id::text,
    p_actor_id    := v_admin_uid,
    p_actor_email := v_admin_email,
    p_note        := coalesce(nullif(trim(p_admin_note), ''), format('Deposit approved (%s)', v_dep.method_name)),
    p_metadata    := jsonb_build_object('deposit_id', v_dep.id, 'method', v_dep.method_name)
  );

  UPDATE public.deposits
     SET status = 'APPROVED',
         admin_note = nullif(left(trim(coalesce(p_admin_note, '')), 240), ''),
         processed_by = v_admin_uid,
         processed_at = now()
   WHERE id = v_dep.id;

  INSERT INTO public.notifications (
    target_type, target_uid, target_name, category, title, body,
    badge_text, related_request_id, wallet_type, wallet_status, amount, method, sender_uid
  ) VALUES (
    'USER', v_dep.user_id, v_dep.user_name, 'WALLET_STATUS',
    'Deposit Approved',
    format('%s IQD via %s has been added to your wallet.', to_char(v_dep.amount, 'FM999,999,999,999'), v_dep.method_name),
    'APPROVED', v_dep.id::text, 'DEPOSIT', 'APPROVED', v_dep.amount, v_dep.method_name, v_admin_uid
  );

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'deposit_id', v_dep.id,
    'balance', v_delta.balance_after,
    'wallet_version', v_delta.wallet_version
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_deposit(
  p_deposit_id uuid,
  p_admin_note text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_dep       public.deposits%ROWTYPE;
BEGIN
  IF NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT * INTO v_dep FROM public.deposits WHERE id = p_deposit_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'DEPOSIT_NOT_FOUND'; END IF;
  IF v_dep.status = 'REJECTED' THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'deposit_id', v_dep.id);
  END IF;
  IF v_dep.status <> 'PENDING' THEN
    RAISE EXCEPTION 'DEPOSIT_ALREADY_PROCESSED';
  END IF;

  UPDATE public.deposits
     SET status = 'REJECTED',
         admin_note = nullif(left(trim(coalesce(p_admin_note, '')), 240), ''),
         processed_by = v_admin_uid,
         processed_at = now()
   WHERE id = v_dep.id;

  INSERT INTO public.notifications (
    target_type, target_uid, target_name, category, title, body,
    badge_text, related_request_id, wallet_type, wallet_status, amount, method, sender_uid
  ) VALUES (
    'USER', v_dep.user_id, v_dep.user_name, 'WALLET_STATUS',
    'Deposit Rejected',
    coalesce(nullif(trim(p_admin_note), ''), format('Your deposit request of %s IQD via %s was rejected.', to_char(v_dep.amount, 'FM999,999,999,999'), v_dep.method_name)),
    'REJECTED', v_dep.id::text, 'DEPOSIT', 'REJECTED', v_dep.amount, v_dep.method_name, v_admin_uid
  );

  RETURN jsonb_build_object('ok', true, 'idempotent', false, 'deposit_id', v_dep.id);
END;
$$;

-- ----------------------------------------------------------------------------
-- 8. RPCs: Withdrawals (request_withdraw with atomic hold, approve, reject+refund)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.request_withdraw(
  p_amount              bigint,
  p_method_id           text,
  p_method_name         text,
  p_account_number      text,
  p_account_holder_name text DEFAULT NULL,
  p_user_qr_data_url    text DEFAULT NULL,
  p_note                text DEFAULT '',
  p_request_id          text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_cfg      public.config%ROWTYPE;
  v_prof     public.profiles%ROWTYPE;
  v_req_id   text := nullif(trim(coalesce(p_request_id, '')), '');
  v_existing public.withdrawals%ROWTYPE;
  v_created  public.withdrawals%ROWTYPE;
  v_wallet   record;
  v_delta    record;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF NOT public.is_active_user(v_uid) THEN RAISE EXCEPTION 'ACCOUNT_INACTIVE'; END IF;

  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  IF v_cfg.withdraw_maintenance THEN RAISE EXCEPTION 'WITHDRAW_MAINTENANCE'; END IF;
  IF p_amount IS NULL OR p_amount < v_cfg.min_withdraw_iqd OR p_amount > v_cfg.max_wallet_iqd THEN
    RAISE EXCEPTION 'INVALID_WITHDRAW_AMOUNT';
  END IF;

  -- Lock wallet first to serialize concurrent withdraw taps
  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (v_uid, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT balance, version INTO v_wallet FROM public.wallets WHERE user_id = v_uid FOR UPDATE;

  IF v_req_id IS NOT NULL THEN
    SELECT * INTO v_existing
    FROM public.withdrawals
    WHERE user_id = v_uid AND request_id = v_req_id;
    IF FOUND THEN
      RETURN jsonb_build_object(
        'ok', true,
        'idempotent', true,
        'withdrawal', to_jsonb(v_existing),
        'balance', v_wallet.balance,
        'wallet_version', v_wallet.version
      );
    END IF;
  END IF;

  IF v_wallet.balance < p_amount THEN
    RAISE EXCEPTION 'INSUFFICIENT_BALANCE:%', v_wallet.balance;
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = v_uid;

  INSERT INTO public.withdrawals (
    user_id, user_name, user_email, request_id,
    method_id, method_name, amount,
    account_number, account_holder_name, user_qr_data_url, note, status
  ) VALUES (
    v_uid,
    left(coalesce(v_prof.display_name, 'Nova Player'), 80),
    left(coalesce(v_prof.email, ''), 120),
    v_req_id,
    (SELECT pm.id FROM public.payment_methods pm WHERE pm.id = nullif(trim(coalesce(p_method_id, '')), '')),
    left(trim(coalesce(p_method_name, 'ZainCash')), 60),
    p_amount,
    left(trim(coalesce(p_account_number, '')), 80),
    nullif(left(trim(coalesce(p_account_holder_name, '')), 80), ''),
    p_user_qr_data_url,
    left(trim(coalesce(p_note, '')), 240),
    'PENDING'
  )
  RETURNING * INTO v_created;

  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_uid,
    p_entry_type  := 'WITHDRAW_HOLD',
    p_amount      := -p_amount,
    p_ref_type    := 'withdrawal',
    p_ref_id      := v_created.id::text,
    p_request_id  := coalesce(v_req_id, 'withdraw_hold_' || v_created.id::text),
    p_actor_id    := v_uid,
    p_actor_email := coalesce(v_prof.email, ''),
    p_note        := format('Withdrawal request hold (%s)', v_created.method_name),
    p_metadata    := jsonb_build_object('withdrawal_id', v_created.id, 'method', v_created.method_name)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'withdrawal', to_jsonb(v_created),
    'balance', v_delta.balance_after,
    'wallet_version', v_delta.wallet_version
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.approve_withdraw(
  p_withdrawal_id uuid,
  p_admin_note    text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_wd        public.withdrawals%ROWTYPE;
BEGIN
  IF NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT * INTO v_wd FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'WITHDRAWAL_NOT_FOUND'; END IF;
  IF v_wd.status = 'APPROVED' THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'withdrawal_id', v_wd.id);
  END IF;
  IF v_wd.status <> 'PENDING' THEN
    RAISE EXCEPTION 'WITHDRAWAL_ALREADY_PROCESSED';
  END IF;

  UPDATE public.withdrawals
     SET status = 'APPROVED',
         admin_note = nullif(left(trim(coalesce(p_admin_note, '')), 240), ''),
         processed_by = v_admin_uid,
         processed_at = now()
   WHERE id = v_wd.id;

  INSERT INTO public.notifications (
    target_type, target_uid, target_name, category, title, body,
    badge_text, related_request_id, wallet_type, wallet_status, amount, method, sender_uid
  ) VALUES (
    'USER', v_wd.user_id, v_wd.user_name, 'WALLET_STATUS',
    'Withdrawal Approved',
    format('Your withdrawal of %s IQD via %s has been approved.', to_char(v_wd.amount, 'FM999,999,999,999'), v_wd.method_name),
    'APPROVED', v_wd.id::text, 'WITHDRAW', 'APPROVED', v_wd.amount, v_wd.method_name, v_admin_uid
  );

  RETURN jsonb_build_object('ok', true, 'idempotent', false, 'withdrawal_id', v_wd.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.reject_withdraw(
  p_withdrawal_id uuid,
  p_admin_note    text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid   uuid := auth.uid();
  v_admin_email text := '';
  v_wd          public.withdrawals%ROWTYPE;
  v_delta       record;
  v_wallet      record;
BEGIN
  IF NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT * INTO v_wd FROM public.withdrawals WHERE id = p_withdrawal_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'WITHDRAWAL_NOT_FOUND'; END IF;

  IF v_wd.status = 'REJECTED' THEN
    SELECT balance, version INTO v_wallet FROM public.wallets WHERE user_id = v_wd.user_id;
    RETURN jsonb_build_object(
      'ok', true,
      'idempotent', true,
      'withdrawal_id', v_wd.id,
      'balance', coalesce(v_wallet.balance, 0),
      'wallet_version', coalesce(v_wallet.version, 0)
    );
  END IF;
  IF v_wd.status <> 'PENDING' THEN
    RAISE EXCEPTION 'WITHDRAWAL_ALREADY_PROCESSED';
  END IF;

  SELECT coalesce(email, '') INTO v_admin_email FROM public.profiles WHERE id = v_admin_uid;

  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_wd.user_id,
    p_entry_type  := 'WITHDRAW_REJECT_REFUND',
    p_amount      := v_wd.amount,
    p_ref_type    := 'withdrawal',
    p_ref_id      := v_wd.id::text,
    p_request_id  := 'reject_withdraw_' || v_wd.id::text,
    p_actor_id    := v_admin_uid,
    p_actor_email := v_admin_email,
    p_note        := coalesce(nullif(trim(p_admin_note), ''), format('Withdrawal rejected & refunded (%s)', v_wd.method_name)),
    p_metadata    := jsonb_build_object('withdrawal_id', v_wd.id, 'method', v_wd.method_name)
  );

  UPDATE public.withdrawals
     SET status = 'REJECTED',
         admin_note = nullif(left(trim(coalesce(p_admin_note, '')), 240), ''),
         processed_by = v_admin_uid,
         processed_at = now()
   WHERE id = v_wd.id;

  INSERT INTO public.notifications (
    target_type, target_uid, target_name, category, title, body,
    badge_text, related_request_id, wallet_type, wallet_status, amount, method, sender_uid
  ) VALUES (
    'USER', v_wd.user_id, v_wd.user_name, 'WALLET_STATUS',
    'Withdrawal Rejected (Refunded)',
    coalesce(nullif(trim(p_admin_note), ''), format('Your withdrawal of %s IQD via %s was rejected and refunded to your wallet.', to_char(v_wd.amount, 'FM999,999,999,999'), v_wd.method_name)),
    'REJECTED', v_wd.id::text, 'WITHDRAW', 'REJECTED', v_wd.amount, v_wd.method_name, v_admin_uid
  );

  RETURN jsonb_build_object(
    'ok', true,
    'idempotent', false,
    'withdrawal_id', v_wd.id,
    'balance', v_delta.balance_after,
    'wallet_version', v_delta.wallet_version
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 9. RPC: apply_promo (Atomic one-time promo redemption with max_uses guard)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_promo(p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_code  text := upper(trim(coalesce(p_code, '')));
  v_promo public.promo_codes%ROWTYPE;
  v_email text := '';
  v_delta record;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'UNAUTHENTICATED'; END IF;
  IF NOT public.is_active_user(v_uid) THEN RAISE EXCEPTION 'ACCOUNT_INACTIVE'; END IF;
  IF char_length(v_code) < 3 OR char_length(v_code) > 24 THEN
    RAISE EXCEPTION 'PROMO_NOT_FOUND';
  END IF;

  SELECT * INTO v_promo
  FROM public.promo_codes
  WHERE code = v_code
  FOR UPDATE;

  IF NOT FOUND OR NOT v_promo.active THEN
    RAISE EXCEPTION 'PROMO_NOT_FOUND';
  END IF;
  IF v_promo.used_count >= v_promo.max_uses THEN
    RAISE EXCEPTION 'PROMO_EXHAUSTED';
  END IF;

  BEGIN
    INSERT INTO public.promo_redemptions (user_id, code, reward_coins)
    VALUES (v_uid, v_code, v_promo.reward_coins);
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'PROMO_ALREADY_REDEEMED';
  END;

  UPDATE public.promo_codes
     SET used_count = used_count + 1
   WHERE code = v_code;

  UPDATE public.profiles
     SET last_redeemed_code = v_code
   WHERE id = v_uid;

  SELECT coalesce(email, '') INTO v_email FROM public.profiles WHERE id = v_uid;

  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_uid,
    p_entry_type  := 'PROMO_BONUS',
    p_amount      := v_promo.reward_coins,
    p_ref_type    := 'promo',
    p_ref_id      := v_code,
    p_request_id  := 'promo_' || v_code,
    p_actor_id    := v_uid,
    p_actor_email := v_email,
    p_note        := format('Promo code %s redeemed', v_code),
    p_metadata    := jsonb_build_object('code', v_code)
  );

  RETURN jsonb_build_object(
    'ok', true,
    'code', v_code,
    'reward_coins', v_promo.reward_coins,
    'balance', v_delta.balance_after,
    'wallet_version', v_delta.wallet_version
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 10. RPC: admin_adjust_balance (Supports Pro Admin & Normal Sub-Admin pool!)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_adjust_balance(
  p_target_user_id uuid,
  p_delta          bigint,
  p_note           text DEFAULT '',
  p_log_type       text DEFAULT 'ADMIN_ADJUST',
  p_request_id     text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid   uuid := auth.uid();
  v_is_pro      boolean := public.is_pro_admin(v_admin_uid);
  v_is_normal   boolean := public.is_normal_admin(v_admin_uid);
  v_admin_email text := '';
  v_admin_role  public.user_roles%ROWTYPE;
  v_target_prof public.profiles%ROWTYPE;
  v_entry_type  text;
  v_delta_res   record;
BEGIN
  IF NOT v_is_pro AND NOT v_is_normal THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_delta IS NULL OR p_delta = 0 OR abs(p_delta) > 100000000000 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;

  SELECT * INTO v_target_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'USER_NOT_FOUND'; END IF;

  SELECT coalesce(email, '') INTO v_admin_email FROM public.profiles WHERE id = v_admin_uid;

  -- Normal Sub-Admin scoping & credit pool atomic enforcement
  IF NOT v_is_pro AND v_is_normal THEN
    IF v_target_prof.created_by_uid IS DISTINCT FROM v_admin_uid OR v_target_prof.role <> 'player' THEN
      RAISE EXCEPTION 'FORBIDDEN_OUTSIDE_AGENT_SCOPE';
    END IF;

    SELECT * INTO v_admin_role
    FROM public.user_roles
    WHERE user_id = v_admin_uid
    FOR UPDATE;

    IF p_delta > 0 THEN
      IF v_admin_role.admin_balance < p_delta THEN
        RAISE EXCEPTION 'INSUFFICIENT_ADMIN_POOL:%', v_admin_role.admin_balance;
      END IF;
      UPDATE public.user_roles
         SET admin_balance = admin_balance - p_delta,
             last_tx_user_id = p_target_user_id
       WHERE user_id = v_admin_uid;
    ELSE
      UPDATE public.user_roles
         SET admin_balance = least(100000000000, admin_balance + abs(p_delta)),
             last_tx_user_id = p_target_user_id
       WHERE user_id = v_admin_uid;
    END IF;
  END IF;

  v_entry_type := CASE
    WHEN upper(coalesce(p_log_type, '')) = 'USER_CREATE' THEN 'USER_CREATE_GRANT'
    ELSE 'ADMIN_ADJUST'
  END;

  SELECT * INTO v_delta_res
  FROM public._apply_wallet_delta(
    p_user_id     := p_target_user_id,
    p_entry_type  := v_entry_type,
    p_amount      := p_delta,
    p_ref_type    := 'admin',
    p_ref_id      := v_admin_uid::text,
    p_request_id  := nullif(trim(coalesce(p_request_id, '')), ''),
    p_actor_id    := v_admin_uid,
    p_actor_email := v_admin_email,
    p_note        := coalesce(nullif(trim(p_note), ''), 'Admin balance adjustment'),
    p_metadata    := jsonb_build_object('log_type', coalesce(p_log_type, 'ADMIN_ADJUST'))
  );

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', p_target_user_id,
    'balance_before', v_delta_res.balance_before,
    'balance_after', v_delta_res.balance_after,
    'wallet_version', v_delta_res.wallet_version,
    'ledger_id', v_delta_res.ledger_id
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 11. Admin Data-Only Verification & Reconciliation RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_user_balance(p_target_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_wallet_bal  bigint := 0;
  v_wallet_ver  bigint := 0;
  v_ledger_sum  bigint := 0;
  v_ledger_cnt  bigint := 0;
  v_last_50     jsonb := '[]'::jsonb;
BEGIN
  IF NOT public.is_pro_admin(auth.uid()) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT coalesce(w.balance, 0), coalesce(w.version, 0)
    INTO v_wallet_bal, v_wallet_ver
  FROM public.wallets w
  WHERE w.user_id = p_target_user_id;

  SELECT coalesce(sum(l.amount), 0)::bigint, count(*)::bigint
    INTO v_ledger_sum, v_ledger_cnt
  FROM public.ledger l
  WHERE l.user_id = p_target_user_id;

  SELECT coalesce(jsonb_agg(to_jsonb(sub)), '[]'::jsonb)
    INTO v_last_50
  FROM (
    SELECT id, entry_type, amount, balance_before, balance_after, wallet_version,
           ref_type, ref_id, actor_email, note, created_at
    FROM public.ledger
    WHERE user_id = p_target_user_id
    ORDER BY created_at DESC, id DESC
    LIMIT 50
  ) sub;

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', p_target_user_id,
    'wallet_balance', coalesce(v_wallet_bal, 0),
    'wallet_version', coalesce(v_wallet_ver, 0),
    'ledger_sum', v_ledger_sum,
    'diff', coalesce(v_wallet_bal, 0) - v_ledger_sum,
    'is_consistent', coalesce(v_wallet_bal, 0) = v_ledger_sum,
    'ledger_count', v_ledger_cnt,
    'last_50_entries', v_last_50
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.check_all_wallet_mismatches(p_triggered_by text DEFAULT 'cron')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_is_server    boolean := (current_user IN ('postgres', 'supabase_admin', 'service_role') OR coalesce(auth.role(), '') = 'service_role');
  v_checked      integer := 0;
  v_mismatches   jsonb := '[]'::jsonb;
  v_mismatch_cnt integer := 0;
BEGIN
  IF NOT v_is_server AND NOT public.is_pro_admin(auth.uid()) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  SELECT count(*)::integer INTO v_checked FROM public.wallets;

  WITH ledger_sums AS (
    SELECT user_id, coalesce(sum(amount), 0)::bigint AS ledger_sum
    FROM public.ledger
    GROUP BY user_id
  ),
  diffs AS (
    SELECT
      w.user_id,
      p.email,
      p.display_name,
      w.balance AS wallet_balance,
      coalesce(ls.ledger_sum, 0) AS ledger_sum,
      (w.balance - coalesce(ls.ledger_sum, 0)) AS diff
    FROM public.wallets w
    LEFT JOIN ledger_sums ls ON ls.user_id = w.user_id
    LEFT JOIN public.profiles p ON p.id = w.user_id
    WHERE w.balance <> coalesce(ls.ledger_sum, 0)
  )
  SELECT coalesce(jsonb_agg(to_jsonb(diffs)), '[]'::jsonb), count(*)::integer
    INTO v_mismatches, v_mismatch_cnt
  FROM diffs;

  INSERT INTO public.reconciliation_runs (checked_users, mismatch_count, mismatches, triggered_by)
  VALUES (v_checked, v_mismatch_cnt, v_mismatches, left(coalesce(p_triggered_by, 'cron'), 40));

  RETURN jsonb_build_object(
    'ok', true,
    'checked_users', v_checked,
    'mismatch_count', v_mismatch_cnt,
    'mismatches', v_mismatches
  );
END;
$$;

-- ----------------------------------------------------------------------------
-- 12. Explicit EXECUTE Grants for RPCs
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.place_bet(bigint, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.cancel_bet(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.settle_round(bigint) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_deposit(bigint, text, text, text, text, text, text, bigint, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_deposit(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reject_deposit(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.request_withdraw(bigint, text, text, text, text, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.approve_withdraw(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.reject_withdraw(uuid, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.apply_promo(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.admin_adjust_balance(uuid, bigint, text, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.verify_user_balance(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.check_all_wallet_mismatches(text) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.place_bet(bigint, jsonb, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_bet(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.settle_round(bigint) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.request_deposit(bigint, text, text, text, text, text, text, bigint, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_deposit(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_deposit(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdraw(bigint, text, text, text, text, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.approve_withdraw(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reject_withdraw(uuid, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.apply_promo(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_adjust_balance(uuid, bigint, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.verify_user_balance(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.check_all_wallet_mismatches(text) TO authenticated, service_role;
