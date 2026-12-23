-- ============================================================================
-- NovaKeno / NovvaBet — Migration #8
-- Fixes & Upgrades:
--   1. Direct SQL RPC admin_create_user_direct() so Admin Pro / Normal Admin
--      can create players & sub-admins with INSTANT email confirmation
--      (fixes username/password login & Users list sync immediately, even
--       without deploying an Edge Function!)
--   2. Confirm any unconfirmed @novakeno.app accounts created earlier
--   3. Add keno_maintenance column to public.config & enforce full / deposit /
--      withdraw / live-keno maintenance checks server-side (Pro Admin bypass)
--   4. High-concurrency performance indexes for 1,000+ simultaneous mobile users
--   5. Keeps the 20-ball draw 100% fair CSPRNG (never inspects player bets!)
-- ============================================================================

-- Ensure pgcrypto is available for bcrypt password hashing
CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1) Add keno_maintenance column to public.config
ALTER TABLE public.config
  ADD COLUMN IF NOT EXISTS keno_maintenance boolean NOT NULL DEFAULT false;

-- 2) Auto-confirm any previously created synthetic @novakeno.app accounts
--    (fixes accounts like rrr1 created before Edge Function was deployed)
UPDATE auth.users
   SET email_confirmed_at = coalesce(email_confirmed_at, now()),
       confirmation_token = coalesce(confirmation_token, ''),
       recovery_token = coalesce(recovery_token, ''),
       email_change_token_new = coalesce(email_change_token_new, ''),
       email_change = coalesce(email_change, '')
 WHERE lower(email) LIKE '%@novakeno.app'
   AND email_confirmed_at IS NULL;

-- 3) Direct Admin User Creation RPC (works 100% without Edge Function!)
CREATE OR REPLACE FUNCTION public.admin_create_user_direct(
  p_email         text,
  p_password      text,
  p_display_name  text DEFAULT NULL,
  p_username      text DEFAULT NULL,
  p_role          text DEFAULT 'player',
  p_admin_tier    text DEFAULT NULL,
  p_start_balance bigint DEFAULT 0,
  p_request_id    text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
  v_caller_uid     uuid := auth.uid();
  v_is_pro         boolean := false;
  v_is_normal      boolean := false;
  v_caller_bal     bigint := 0;
  v_email          text := lower(trim(coalesce(p_email, '')));
  v_display_name   text;
  v_username       text;
  v_role           text;
  v_tier           text;
  v_start_bal      bigint := greatest(0, least(100000000000, coalesce(p_start_balance, 0)));
  v_is_normal_tgt  boolean := false;
  v_new_uid        uuid := gen_random_uuid();
  v_enc_pw         text;
  v_req_id         text := nullif(trim(coalesce(p_request_id, '')), '');
  v_bal_res        jsonb;
BEGIN
  IF v_caller_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  v_is_pro := public.is_pro_admin(v_caller_uid);
  v_is_normal := (NOT v_is_pro) AND public.is_normal_admin(v_caller_uid);

  IF NOT v_is_pro AND NOT v_is_normal THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF v_email = '' OR position('@' IN v_email) = 0 OR char_length(v_email) > 120 THEN
    RAISE EXCEPTION 'INVALID_EMAIL';
  END IF;
  IF p_password IS NULL OR char_length(p_password) < 6 THEN
    RAISE EXCEPTION 'PASSWORD_TOO_SHORT';
  END IF;

  v_username := nullif(lower(trim(coalesce(p_username, ''))), '');
  IF v_username IS NULL AND v_email LIKE '%@novakeno.app' THEN
    v_username := left(split_part(v_email, '@', 1), 40);
  END IF;
  v_username := left(v_username, 40);

  v_display_name := left(coalesce(nullif(trim(coalesce(p_display_name, '')), ''), v_username, split_part(v_email, '@', 1), 'Nova Player'), 80);

  -- Only Pro Admin may create sub-admins
  IF v_is_pro AND lower(coalesce(p_role, 'player')) = 'admin' THEN
    v_role := 'admin';
    v_tier := CASE WHEN lower(coalesce(p_admin_tier, 'pro')) = 'normal' THEN 'normal' ELSE 'pro' END;
  ELSE
    v_role := 'player';
    v_tier := NULL;
  END IF;
  v_is_normal_tgt := (v_role = 'admin' AND v_tier = 'normal');

  IF v_is_normal THEN
    SELECT coalesce(ur.admin_balance, 0) INTO v_caller_bal
    FROM public.user_roles ur
    WHERE ur.user_id = v_caller_uid AND ur.disabled = false;
    IF v_start_bal > v_caller_bal THEN
      RAISE EXCEPTION 'INSUFFICIENT_ADMIN_BALANCE';
    END IF;
  END IF;

  -- Duplicate check (email or username)
  IF EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = v_email) THEN
    RAISE EXCEPTION 'EMAIL_ALREADY_EXISTS';
  END IF;
  IF v_username IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles p WHERE lower(coalesce(p.username, '')) = v_username) THEN
    RAISE EXCEPTION 'USERNAME_ALREADY_EXISTS';
  END IF;

  v_enc_pw := crypt(p_password, gen_salt('bf'));

  -- Insert into auth.users with non-NULL GoTrue token fields & immediate email confirmation
  INSERT INTO auth.users (
    instance_id,
    id,
    aud,
    role,
    email,
    encrypted_password,
    email_confirmed_at,
    confirmation_token,
    recovery_token,
    email_change_token_new,
    email_change,
    raw_app_meta_data,
    raw_user_meta_data,
    is_super_admin,
    created_at,
    updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000'::uuid,
    v_new_uid,
    'authenticated',
    'authenticated',
    v_email,
    v_enc_pw,
    now(),
    '',
    '',
    '',
    '',
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object(
      'display_name', v_display_name,
      'full_name', v_display_name,
      'username', v_username,
      'email_verified', true
    ),
    false,
    now(),
    now()
  );

  -- Insert email identity row so GoTrue signInWithPassword works cleanly
  INSERT INTO auth.identities (
    id,
    user_id,
    provider,
    provider_id,
    identity_data,
    last_sign_in_at,
    created_at,
    updated_at
  ) VALUES (
    gen_random_uuid(),
    v_new_uid,
    'email',
    v_new_uid::text,
    jsonb_build_object(
      'sub', v_new_uid::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    now(),
    now(),
    now()
  );

  -- Upsert/update profile with admin-creator metadata
  INSERT INTO public.profiles (
    id, display_name, username, email, role, status,
    created_by_admin, created_by_uid, email_verified_at
  ) VALUES (
    v_new_uid, v_display_name, v_username, v_email, v_role, 'active',
    true, v_caller_uid, now()
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name      = EXCLUDED.display_name,
    username          = coalesce(EXCLUDED.username, public.profiles.username),
    email             = EXCLUDED.email,
    role              = EXCLUDED.role,
    status            = 'active',
    created_by_admin  = true,
    created_by_uid    = EXCLUDED.created_by_uid,
    email_verified_at = coalesce(public.profiles.email_verified_at, now());

  -- Ensure wallet exists
  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (v_new_uid, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  -- Assign admin role if requested by Pro Admin
  IF v_role = 'admin' THEN
    INSERT INTO public.user_roles (
      user_id, email, display_name, username, admin_tier, admin_balance, disabled, granted_by
    ) VALUES (
      v_new_uid, v_email, v_display_name, v_username, v_tier,
      CASE WHEN v_is_normal_tgt THEN v_start_bal ELSE 0 END,
      false, v_caller_uid
    )
    ON CONFLICT (user_id) DO UPDATE SET
      admin_tier    = EXCLUDED.admin_tier,
      admin_balance = EXCLUDED.admin_balance,
      disabled      = false,
      display_name  = EXCLUDED.display_name,
      username      = EXCLUDED.username;
  END IF;

  -- Credit starting player balance atomically using existing admin_adjust_balance RPC
  IF v_start_bal > 0 AND NOT v_is_normal_tgt THEN
    v_bal_res := public.admin_adjust_balance(
      p_target_user_id := v_new_uid,
      p_delta          := v_start_bal,
      p_note           := CASE WHEN v_is_pro THEN 'Starting balance (Admin Pro)' ELSE 'Starting balance (Normal Admin)' END,
      p_request_id     := coalesce(v_req_id, 'cu_' || v_new_uid::text)
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'userId', v_new_uid,
    'email', v_email,
    'displayName', v_display_name,
    'username', v_username,
    'role', v_role,
    'balance', CASE WHEN v_is_normal_tgt THEN 0 ELSE v_start_bal END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_user_direct(text, text, text, text, text, text, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_user_direct(text, text, text, text, text, text, bigint, text) TO authenticated, service_role;

-- 4) Enforce keno_maintenance + full maintenance_mode server-side in place_bet
--    (Pro Admin bypass allowed; everyone else strictly blocked!)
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
  v_is_pro        boolean := false;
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

  v_is_pro := public.is_pro_admin(v_uid);
  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  IF (coalesce(v_cfg.maintenance_mode, false) OR coalesce(v_cfg.keno_maintenance, false)) AND NOT v_is_pro THEN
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

-- 5) Enforce full maintenance_mode + deposit/withdraw maintenance server-side (Pro Admin bypass)
CREATE OR REPLACE FUNCTION public.tg_enforce_deposit_maintenance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.config%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR public.is_pro_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;
  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  IF coalesce(v_cfg.maintenance_mode, false) OR coalesce(v_cfg.deposit_maintenance, false) THEN
    RAISE EXCEPTION 'DEPOSIT_MAINTENANCE';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.tg_enforce_withdraw_maintenance()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.config%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL OR public.is_pro_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;
  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  IF coalesce(v_cfg.maintenance_mode, false) OR coalesce(v_cfg.withdraw_maintenance, false) THEN
    RAISE EXCEPTION 'WITHDRAW_MAINTENANCE';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_deposits_maintenance_guard ON public.deposits;
CREATE TRIGGER trg_deposits_maintenance_guard
  BEFORE INSERT ON public.deposits
  FOR EACH ROW EXECUTE FUNCTION public.tg_enforce_deposit_maintenance();

DROP TRIGGER IF EXISTS trg_withdrawals_maintenance_guard ON public.withdrawals;
CREATE TRIGGER trg_withdrawals_maintenance_guard
  BEFORE INSERT ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.tg_enforce_withdraw_maintenance();

-- 6) High-concurrency performance indexes for 1,000+ simultaneous mobile users
CREATE INDEX IF NOT EXISTS idx_profiles_username_lower
  ON public.profiles (lower(username))
  WHERE username IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower
  ON public.profiles (lower(email));

CREATE INDEX IF NOT EXISTS idx_bets_user_status_round_desc
  ON public.bets (user_id, status, round_number DESC);

CREATE INDEX IF NOT EXISTS idx_bets_round_status
  ON public.bets (round_number, status);

CREATE INDEX IF NOT EXISTS idx_deposits_user_status_created_desc
  ON public.deposits (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_withdrawals_user_status_created_desc
  ON public.withdrawals (user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_target_created_desc
  ON public.notifications (target_type, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_uid_created_desc
  ON public.notifications (target_uid, created_at DESC)
  WHERE target_uid IS NOT NULL;

-- 7) Refresh planner stats for instant query plans
ANALYZE public.profiles;
ANALYZE public.wallets;
ANALYZE public.bets;
ANALYZE public.rounds;
ANALYZE public.deposits;
ANALYZE public.withdrawals;
ANALYZE public.config;
