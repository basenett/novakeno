-- ============================================================================
-- NovaKeno / Nova Bet — Automated 3-Minute Round Engine & Cron (Stage 4, Migration 4)
-- ============================================================================
-- Eliminates client-side RNG races and 1-second read storms forever:
--   * CSPRNG 20-number draw generated exclusively on the Postgres server
--     using OpenSSL gen_random_bytes() (pgcrypto) with rejection sampling (zero modulo bias)
--   * pg_cron runs advance_live_rounds() every 1 minute:
--       - Ensures current OPEN round exists with exact 3-minute opens_at/closes_at
--       - Draws 20 numbers for closed round immediately at boundary (status='COMPLETED')
--       - Waits for the 60s ball-reveal window (20 x 3s) before running settle_round()
--         so the existing 3-second ball reveal UX & win timing stay 100% identical!
--       - Also acts as a built-in free-tier keep-alive
--   * pg_cron runs hourly wallet/ledger reconciliation (check_all_wallet_mismatches)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Unbiased Server-Side CSPRNG 20-Number Keno Draw (1..80, preserving order)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.draw_twenty_numbers_csprng()
RETURNS smallint[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_pool      smallint[];
  v_drawn     smallint[] := '{}'::smallint[];
  v_pool_len  integer := 80;
  v_limit     bigint;
  v_rand_u32  bigint;
  v_bytes     bytea;
  v_idx       integer;
  v_pick      smallint;
  v_step      integer;
BEGIN
  SELECT array_agg(g::smallint) INTO v_pool FROM generate_series(1, 80) AS g;

  FOR v_step IN 1..20 LOOP
    -- Unbiased rejection sampling over uint32 space [0, 2^32 - 1]
    v_limit := (4294967296::bigint / v_pool_len) * v_pool_len;
    LOOP
      v_bytes := gen_random_bytes(4);
      v_rand_u32 := (get_byte(v_bytes, 0)::bigint * 16777216)
                  + (get_byte(v_bytes, 1)::bigint * 65536)
                  + (get_byte(v_bytes, 2)::bigint * 256)
                  +  get_byte(v_bytes, 3)::bigint;
      EXIT WHEN v_rand_u32 < v_limit;
    END LOOP;

    v_idx := (v_rand_u32 % v_pool_len)::integer + 1; -- 1-based PG array index
    v_pick := v_pool[v_idx];
    v_drawn := array_append(v_drawn, v_pick);

    -- Remove picked element while keeping compact pool
    v_pool[v_idx] := v_pool[v_pool_len];
    v_pool_len := v_pool_len - 1;
  END LOOP;

  RETURN v_drawn;
END;
$$;

REVOKE ALL ON FUNCTION public.draw_twenty_numbers_csprng() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 2. Master Round Engine: create current OPEN round, draw closed rounds, settle
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.advance_live_rounds()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, pg_temp
AS $$
DECLARE
  v_cfg              public.config%ROWTYPE;
  v_duration         integer;
  v_reveal_sec       integer;
  v_draw_window_sec  integer;
  v_now_epoch        double precision;
  v_current_round    bigint;
  v_just_closed      bigint;
  v_opens_at         timestamptz;
  v_closes_at        timestamptz;
  v_closed_opens     timestamptz;
  v_closed_closes    timestamptz;
  v_drawn            smallint[];
  v_seed_hash        text;
  v_r                record;
  v_drawn_rounds     bigint[] := '{}'::bigint[];
  v_settled_rounds   bigint[] := '{}'::bigint[];
BEGIN
  -- Serialize all concurrent tick invocations (pg_cron + Edge Function + fallback)
  IF NOT pg_try_advisory_xact_lock(hashtext('novakeno_advance_live_rounds')) THEN
    RETURN jsonb_build_object('ok', true, 'skipped', 'lock_busy');
  END IF;

  SELECT * INTO v_cfg FROM public.config WHERE id = 'live_settings';
  v_duration := greatest(60, least(300, coalesce(v_cfg.round_duration_seconds, 180)));
  v_reveal_sec := greatest(1, least(10, coalesce(v_cfg.ball_reveal_seconds, 3)));
  v_draw_window_sec := least(20 * v_reveal_sec, greatest(20, v_duration - 4));

  v_now_epoch := extract(epoch FROM now());
  v_current_round := floor(v_now_epoch / v_duration)::bigint + 839850;
  v_just_closed := v_current_round - 1;

  -- 1) Ensure current OPEN round row exists
  v_opens_at := to_timestamp(((v_current_round - 839850) * v_duration)::double precision);
  v_closes_at := to_timestamp(((v_current_round - 839850 + 1) * v_duration)::double precision);

  INSERT INTO public.rounds (
    round_number, drawn_numbers, status, boost_multiplier, total_pool, total_bets_count, opens_at, closes_at
  ) VALUES (
    v_current_round, '{}'::smallint[], 'OPEN', coalesce(v_cfg.happy_hour_multiplier, 1.0), 0, 0, v_opens_at, v_closes_at
  )
  ON CONFLICT (round_number) DO NOTHING;

  -- If auto_draw is disabled or maintenance mode is on, do not generate new draws
  IF NOT coalesce(v_cfg.auto_draw_enabled, true) OR coalesce(v_cfg.maintenance_mode, false) THEN
    RETURN jsonb_build_object(
      'ok', true,
      'current_round', v_current_round,
      'auto_draw_paused', true
    );
  END IF;

  -- 2) Ensure just_closed round is drawn immediately (so clients reveal 20 balls x 3s)
  v_closed_opens := to_timestamp(((v_just_closed - 839850) * v_duration)::double precision);
  v_closed_closes := to_timestamp(((v_just_closed - 839850 + 1) * v_duration)::double precision);

  IF NOT EXISTS (
    SELECT 1 FROM public.rounds WHERE round_number = v_just_closed AND status = 'COMPLETED'
  ) THEN
    v_drawn := public.draw_twenty_numbers_csprng();
    v_seed_hash := encode(
      digest(
        convert_to(v_just_closed::text || ':' || array_to_string(v_drawn, ',') || ':' || v_now_epoch::text, 'UTF8'),
        'sha256'
      ),
      'hex'
    );

    INSERT INTO public.rounds (
      round_number, drawn_numbers, status, boost_multiplier,
      opens_at, closes_at, draw_started_at, rng_seed_hash
    ) VALUES (
      v_just_closed, v_drawn, 'COMPLETED', coalesce(v_cfg.happy_hour_multiplier, 1.0),
      v_closed_opens, v_closed_closes, v_closed_closes, v_seed_hash
    )
    ON CONFLICT (round_number) DO UPDATE
      SET drawn_numbers   = EXCLUDED.drawn_numbers,
          status          = 'COMPLETED',
          draw_started_at = coalesce(public.rounds.draw_started_at, EXCLUDED.draw_started_at),
          rng_seed_hash   = coalesce(public.rounds.rng_seed_hash, EXCLUDED.rng_seed_hash)
    WHERE public.rounds.status <> 'COMPLETED';

    v_drawn_rounds := array_append(v_drawn_rounds, v_just_closed);
  END IF;

  -- 3) Also complete any older past rounds that still have PENDING bets (e.g. after downtime)
  FOR v_r IN
    SELECT DISTINCT b.round_number
    FROM public.bets b
    LEFT JOIN public.rounds r ON r.round_number = b.round_number
    WHERE b.status = 'PENDING'
      AND b.round_number <= v_just_closed
      AND (r.round_number IS NULL OR r.status <> 'COMPLETED')
    ORDER BY b.round_number ASC
    LIMIT 10
  LOOP
    v_drawn := public.draw_twenty_numbers_csprng();
    v_seed_hash := encode(
      digest(
        convert_to(v_r.round_number::text || ':' || array_to_string(v_drawn, ',') || ':' || v_now_epoch::text, 'UTF8'),
        'sha256'
      ),
      'hex'
    );

    INSERT INTO public.rounds (
      round_number, drawn_numbers, status, boost_multiplier,
      opens_at, closes_at, draw_started_at, rng_seed_hash
    ) VALUES (
      v_r.round_number,
      v_drawn,
      'COMPLETED',
      coalesce(v_cfg.happy_hour_multiplier, 1.0),
      to_timestamp(((v_r.round_number - 839850) * v_duration)::double precision),
      to_timestamp(((v_r.round_number - 839850 + 1) * v_duration)::double precision),
      to_timestamp(((v_r.round_number - 839850 + 1) * v_duration)::double precision),
      v_seed_hash
    )
    ON CONFLICT (round_number) DO UPDATE
      SET drawn_numbers   = EXCLUDED.drawn_numbers,
          status          = 'COMPLETED',
          draw_started_at = coalesce(public.rounds.draw_started_at, EXCLUDED.draw_started_at),
          rng_seed_hash   = coalesce(public.rounds.rng_seed_hash, EXCLUDED.rng_seed_hash)
    WHERE public.rounds.status <> 'COMPLETED';

    v_drawn_rounds := array_append(v_drawn_rounds, v_r.round_number);
  END LOOP;

  -- 4) Settle every COMPLETED round whose 60s ball-reveal window has finished and still has PENDING bets
  FOR v_r IN
    SELECT DISTINCT b.round_number
    FROM public.bets b
    JOIN public.rounds r ON r.round_number = b.round_number
    WHERE b.status = 'PENDING'
      AND r.status = 'COMPLETED'
      AND (
        b.round_number < v_just_closed
        OR now() >= r.closes_at + make_interval(secs => v_draw_window_sec)
      )
    ORDER BY b.round_number ASC
    LIMIT 10
  LOOP
    PERFORM public.settle_round(v_r.round_number);
    v_settled_rounds := array_append(v_settled_rounds, v_r.round_number);
  END LOOP;

  RETURN jsonb_build_object(
    'ok', true,
    'current_round', v_current_round,
    'just_closed_round', v_just_closed,
    'drawn_rounds', v_drawn_rounds,
    'settled_rounds', v_settled_rounds
  );
END;
$$;

-- Safe client-callable boundary fallback: if a user arrives right at :00 before pg_cron fires,
-- this runs the exact same server-side CSPRNG + advisory lock (never client RNG!) and returns the latest rounds.
CREATE OR REPLACE FUNCTION public.ensure_round_synced()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_res jsonb;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;
  v_res := public.advance_live_rounds();
  RETURN v_res;
END;
$$;

REVOKE ALL ON FUNCTION public.advance_live_rounds() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.advance_live_rounds() TO service_role;

REVOKE ALL ON FUNCTION public.ensure_round_synced() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ensure_round_synced() TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 3. Automated pg_cron Jobs (1-minute round engine + keep-alive, hourly wallet audit)
--    Safe block: enables pg_cron if permitted; skips gracefully if not yet enabled
-- ----------------------------------------------------------------------------
DO $$
BEGIN
  BEGIN
    CREATE EXTENSION IF NOT EXISTS pg_cron;
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'pg_cron extension not enabled automatically (%). Enable Database -> Extensions -> pg_cron in Supabase Dashboard.', SQLERRM;
  END;

  IF EXISTS (SELECT 1 FROM pg_namespace WHERE nspname = 'cron') THEN
    -- Remove prior copies if re-running migration
    PERFORM cron.unschedule(jobid)
    FROM cron.job
    WHERE jobname IN ('novakeno-round-engine', 'novakeno-hourly-reconcile');

    -- Every 1 minute: advance 3-minute rounds, CSPRNG draw, settle after 60s reveal, keep DB warm
    PERFORM cron.schedule(
      'novakeno-round-engine',
      '* * * * *',
      $job$SELECT public.advance_live_rounds();$job$
    );

    -- Every hour at :00: verify wallets.balance == SUM(ledger.amount) for ALL users
    PERFORM cron.schedule(
      'novakeno-hourly-reconcile',
      '0 * * * *',
      $job$SELECT public.check_all_wallet_mismatches('cron');$job$
    );
  END IF;
END;
$$;

-- Run once immediately on migration install so current + previous round exist right away
SELECT public.advance_live_rounds();
