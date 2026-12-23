-- ============================================================================
-- NovaKeno / NovvaBet — Migration #7
-- Fixes:
--   1. Allow target_rtp 0.00..1.00 (0% to 100% House Profit / Player RTP)
--   2. Add payment method categories (IRAQI_BANK, CRYPTO, CARD_TOPUP, INTL_BANK, WALLET)
--      + network column + expand account_number length to 160 chars (USDT/IBAN/SWIFT)
--   3. Make place_bet accept either 'selected_numbers' or 'picks' (100% compatible)
--   4. Recalculate real user P/L stats (total_wagered, total_won, games_played, games_won)
--   5. Ensure live round advance & auto-draw cron runs cleanly
-- ============================================================================

-- 1) Expand config.target_rtp CHECK constraint to allow 0.00 .. 1.00 (0%..100%)
DO $$
DECLARE
  v_con text;
BEGIN
  FOR v_con IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.config'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%target_rtp%'
  LOOP
    EXECUTE format('ALTER TABLE public.config DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;
END $$;

ALTER TABLE public.config
  ADD CONSTRAINT chk_config_target_rtp_0_100 CHECK (target_rtp >= 0.00 AND target_rtp <= 1.00);

-- 2) Payment method categories + long crypto/IBAN addresses (up to 160 chars)
ALTER TABLE public.payment_methods
  ADD COLUMN IF NOT EXISTS method_type text NOT NULL DEFAULT 'IRAQI_BANK',
  ADD COLUMN IF NOT EXISTS network text;

DO $$
DECLARE
  v_con text;
BEGIN
  FOR v_con IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.payment_methods'::regclass
      AND contype = 'c'
      AND (pg_get_constraintdef(oid) ILIKE '%account_number%' OR pg_get_constraintdef(oid) ILIKE '%method_type%')
  LOOP
    EXECUTE format('ALTER TABLE public.payment_methods DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;

  FOR v_con IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.deposits'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%account_number%'
  LOOP
    EXECUTE format('ALTER TABLE public.deposits DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;

  FOR v_con IN
    SELECT conname FROM pg_constraint
    WHERE conrelid = 'public.withdrawals'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%account_number%'
  LOOP
    EXECUTE format('ALTER TABLE public.withdrawals DROP CONSTRAINT IF EXISTS %I', v_con);
  END LOOP;
END $$;

ALTER TABLE public.payment_methods
  ADD CONSTRAINT chk_pm_method_type CHECK (method_type IN ('IRAQI_BANK', 'CRYPTO', 'CARD_TOPUP', 'INTL_BANK', 'WALLET')),
  ADD CONSTRAINT chk_pm_account_number_len CHECK (char_length(account_number) BETWEEN 1 AND 160);

ALTER TABLE public.deposits
  ADD CONSTRAINT chk_deposits_account_number_len CHECK (char_length(account_number) BETWEEN 1 AND 160);

ALTER TABLE public.withdrawals
  ADD CONSTRAINT chk_withdrawals_account_number_len CHECK (char_length(account_number) BETWEEN 1 AND 160);

-- 3) Bulletproof place_bet: accepts BOTH 'selected_numbers' AND 'picks' keys
CREATE OR REPLACE FUNCTION public.place_bet(
  p_round_number bigint,
  p_bets         jsonb,
  p_request_id   text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid           uuid := auth.uid();
  v_cfg           public.config%ROWTYPE;
  v_req_id        text := nullif(trim(coalesce(p_request_id, '')), '');
  v_wallet        record;
  v_existing_bets jsonb;
  v_cur_round     bigint;
  v_round_status  text;
  v_item          jsonb;
  v_raw_arr       jsonb;
  v_nums          smallint[];
  v_unique_cnt    integer;
  v_bet_type      text;
  v_stake         bigint;
  v_combos        integer;
  v_spc           bigint;
  v_group_size    integer;
  v_added_sets    integer := 0;
  v_total_stake   bigint := 0;
  v_stats_count   integer := 0;
  v_stats_stake   bigint := 0;
  v_duration      integer;
  v_opens_at      timestamptz;
  v_closes_at     timestamptz;
  v_email         text := '';
  v_delta         record;
  v_idx           integer := 0;
  v_bet_row       public.bets%ROWTYPE;
  v_inserted_bets jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;
  IF NOT public.is_active_user(v_uid) THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE';
  END IF;
  IF p_bets IS NULL OR jsonb_typeof(p_bets) <> 'array' OR jsonb_array_length(p_bets) = 0 THEN
    RAISE EXCEPTION 'EMPTY_SLIP';
  END IF;

  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  IF v_cfg.maintenance_mode THEN
    RAISE EXCEPTION 'MAINTENANCE_MODE';
  END IF;

  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (v_uid, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT w.balance, w.version INTO v_wallet
  FROM public.wallets w
  WHERE w.user_id = v_uid
  FOR UPDATE;

  IF v_req_id IS NOT NULL THEN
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
  END IF;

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

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_bets) LOOP
    v_raw_arr := coalesce(v_item->'selected_numbers', v_item->'picks', '[]'::jsonb);
    IF jsonb_typeof(v_raw_arr) <> 'array' THEN
      RAISE EXCEPTION 'INVALID_PICKS';
    END IF;

    SELECT array_agg(DISTINCT (x::integer)::smallint ORDER BY (x::integer)::smallint)
      INTO v_nums
    FROM jsonb_array_elements_text(v_raw_arr) AS t(x)
    WHERE x ~ '^[0-9]+$' AND (x::integer) BETWEEN 1 AND 80;

    v_unique_cnt := coalesce(array_length(v_nums, 1), 0);
    IF v_unique_cnt < 1 OR v_unique_cnt > 10 OR v_unique_cnt <> jsonb_array_length(v_raw_arr) THEN
      RAISE EXCEPTION 'INVALID_PICKS';
    END IF;

    v_bet_type := upper(coalesce(v_item->>'bet_type', 'SYSTEM'));
    IF v_bet_type NOT IN ('SYSTEM', 'ALL_IN', 'NONE_IN') THEN
      RAISE EXCEPTION 'INVALID_BET_TYPE';
    END IF;

    v_stake := round(coalesce(nullif(v_item->>'stake', '')::numeric, 0))::bigint;
    IF v_stake < v_cfg.min_stake THEN
      RAISE EXCEPTION 'MIN_STAKE:%', v_cfg.min_stake;
    END IF;
    IF v_stake > v_cfg.max_stake THEN
      RAISE EXCEPTION 'MAX_STAKE:%', v_cfg.max_stake;
    END IF;

    v_added_sets := v_added_sets + 1;
    v_total_stake := v_total_stake + v_stake;
  END LOOP;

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

  SELECT * INTO v_delta
  FROM public._apply_wallet_delta(
    p_user_id     := v_uid,
    p_entry_type  := 'BET_PLACE',
    p_amount      := -v_total_stake,
    p_ref_type    := 'round',
    p_ref_id      := p_round_number::text,
    p_request_id  := coalesce(v_req_id, gen_random_uuid()::text),
    p_actor_id    := v_uid,
    p_actor_email := v_email,
    p_note        := format('Placed %s set(s) on round KN%s', v_added_sets, p_round_number),
    p_metadata    := jsonb_build_object('round_number', p_round_number, 'sets', v_added_sets)
  );

  v_idx := 0;
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_bets) LOOP
    v_raw_arr := coalesce(v_item->'selected_numbers', v_item->'picks', '[]'::jsonb);
    SELECT array_agg(DISTINCT (x::integer)::smallint ORDER BY (x::integer)::smallint)
      INTO v_nums
    FROM jsonb_array_elements_text(v_raw_arr) AS t(x);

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

-- 4) Recalculate real historical player P/L stats from actual bets table
UPDATE public.profiles p
SET
  total_wagered = coalesce(s.wagered, 0),
  total_won     = coalesce(s.won, 0),
  games_played  = coalesce(s.played, 0),
  games_won     = coalesce(s.wins, 0),
  best_multiplier = greatest(coalesce(p.best_multiplier, 0), coalesce(s.best_m, 0))
FROM (
  SELECT
    user_id,
    sum(stake) FILTER (WHERE status <> 'CANCELLED')::bigint AS wagered,
    sum(payout) FILTER (WHERE status IN ('WIN', 'SETTLED'))::bigint AS won,
    count(*) FILTER (WHERE status IN ('WIN', 'LOST', 'SETTLED'))::bigint AS played,
    count(*) FILTER (WHERE status IN ('WIN', 'SETTLED') AND payout > 0)::bigint AS wins,
    max(multiplier) FILTER (WHERE status IN ('WIN', 'SETTLED') AND payout > 0) AS best_m
  FROM public.bets
  GROUP BY user_id
) s
WHERE p.id = s.user_id;

-- 5) Ensure live round engine runs right now & pg_cron is active
SELECT public.advance_live_rounds();
