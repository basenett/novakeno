-- ============================================================================
-- NovaKeno / NovvaBet — Stage 2 Migration #9
-- Target RTP Audit Logs, Pro Admin RTP RPC, Live Analytics & Public Stats
-- ============================================================================
-- FAIRNESS GUARANTEE:
--   public.draw_twenty_numbers_csprng() remains 100% fair and independent of
--   placed player bets. Target RTP (0%..100%) drives expected returns
--   mathematically through the payout_table multipliers starting on the next
--   round — never by inspecting or rigging draws against players.
-- ============================================================================

-- 1) Widen config.target_rtp to numeric(5,3) for exact 0.5% steps (e.g. 0.755)
--    and enforce 0.000 .. 1.000 CHECK idempotently.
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
  ALTER COLUMN target_rtp TYPE numeric(5, 3) USING round(target_rtp::numeric, 3),
  ADD CONSTRAINT chk_config_target_rtp_0_100
    CHECK (target_rtp >= 0.000 AND target_rtp <= 1.000);

-- 2) Immutable RTP Change Audit Log (Pro Admin SELECT only; trigger/RPC write)
CREATE TABLE IF NOT EXISTS public.rtp_audit_logs (
  id          bigserial PRIMARY KEY,
  actor_uid   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_email text NOT NULL DEFAULT '' CHECK (char_length(actor_email) <= 120),
  old_rtp     numeric(5, 3) CHECK (old_rtp IS NULL OR (old_rtp >= 0.000 AND old_rtp <= 1.000)),
  new_rtp     numeric(5, 3) NOT NULL CHECK (new_rtp >= 0.000 AND new_rtp <= 1.000),
  note        text NOT NULL DEFAULT '' CHECK (char_length(note) <= 240),
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_rtp_audit_logs_created_desc
  ON public.rtp_audit_logs (created_at DESC, id DESC);

ALTER TABLE public.rtp_audit_logs ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rtp_audit_logs FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.rtp_audit_logs TO authenticated;

DROP POLICY IF EXISTS rtp_audit_logs_pro_admin_select ON public.rtp_audit_logs;
CREATE POLICY rtp_audit_logs_pro_admin_select
  ON public.rtp_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_pro_admin(auth.uid()));

-- 3) Automatic Audit Trigger on public.config.target_rtp changes
CREATE OR REPLACE FUNCTION public.tg_config_rtp_audit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_uid   uuid := coalesce(auth.uid(), NEW.updated_by);
  v_actor_email text := '';
  v_note        text := left(trim(coalesce(current_setting('app.rtp_change_note', true), '')), 240);
BEGIN
  IF OLD.target_rtp IS DISTINCT FROM NEW.target_rtp THEN
    IF v_actor_uid IS NOT NULL THEN
      SELECT coalesce(p.email, '') INTO v_actor_email
      FROM public.profiles p
      WHERE p.id = v_actor_uid;
    END IF;
    IF v_actor_email = '' THEN
      v_actor_email := coalesce(nullif(auth.jwt() ->> 'email', ''), 'system');
    END IF;

    INSERT INTO public.rtp_audit_logs (
      actor_uid,
      actor_email,
      old_rtp,
      new_rtp,
      note
    ) VALUES (
      v_actor_uid,
      left(v_actor_email, 120),
      OLD.target_rtp,
      NEW.target_rtp,
      v_note
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_config_rtp_audit ON public.config;
CREATE TRIGGER trg_config_rtp_audit
  AFTER UPDATE OF target_rtp ON public.config
  FOR EACH ROW
  EXECUTE FUNCTION public.tg_config_rtp_audit();

-- 4) Pro-Admin-only RPC: atomically update target_rtp with server validation
CREATE OR REPLACE FUNCTION public.admin_set_target_rtp(
  p_target_rtp numeric,
  p_note       text DEFAULT ''
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid   uuid := auth.uid();
  v_old   numeric(5, 3);
  v_new   numeric(5, 3);
  v_note  text := left(trim(coalesce(p_note, '')), 240);
  v_ts    timestamptz := now();
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  IF p_target_rtp IS NULL OR p_target_rtp < 0.000 OR p_target_rtp > 1.000 THEN
    RAISE EXCEPTION 'INVALID_TARGET_RTP: must be between 0.000 and 1.000';
  END IF;

  v_new := round(p_target_rtp::numeric, 3);

  SELECT c.target_rtp INTO v_old
  FROM public.config c
  WHERE c.id = 'live_settings'
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CONFIG_NOT_FOUND';
  END IF;

  PERFORM set_config('app.rtp_change_note', v_note, true);

  UPDATE public.config
     SET target_rtp = v_new,
         updated_by = v_uid,
         updated_at = v_ts
   WHERE id = 'live_settings';

  RETURN jsonb_build_object(
    'ok', true,
    'old_rtp', v_old,
    'new_rtp', v_new,
    'note', v_note,
    'updated_at', v_ts
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_set_target_rtp(numeric, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_set_target_rtp(numeric, text) TO authenticated;

-- 5) Admin-only RPC: Realized RTP analytics (Today, 7d, 30d + daily chart series)
CREATE OR REPLACE FUNCTION public.admin_get_rtp_analytics(
  p_days integer DEFAULT 30
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid        uuid := auth.uid();
  v_days       integer := greatest(1, least(90, coalesce(p_days, 30)));
  v_target_rtp numeric(5, 3) := 0.750;
  v_now        timestamptz := now();
  v_today_start timestamptz := date_trunc('day', v_now);
  v_week_start timestamptz := v_now - interval '7 days';
  v_month_start timestamptz := v_now - interval '30 days';
  v_win_start  date := (v_now - ((v_days - 1) || ' days')::interval)::date;
  v_today      jsonb;
  v_week       jsonb;
  v_month      jsonb;
  v_total      jsonb;
  v_series     jsonb;
BEGIN
  IF v_uid IS NULL OR NOT (public.is_pro_admin(v_uid) OR public.is_normal_admin(v_uid)) THEN
    RAISE EXCEPTION 'FORBIDDEN_ADMIN_ONLY';
  END IF;

  SELECT c.target_rtp INTO v_target_rtp
  FROM public.config c
  WHERE c.id = 'live_settings';

  WITH settled AS (
    SELECT
      b.round_number,
      b.stake::numeric AS stake,
      b.payout::numeric AS payout,
      coalesce(b.settled_at, b.created_at) AS ts
    FROM public.bets b
    WHERE b.status IN ('WIN', 'LOST', 'SETTLED')
      AND coalesce(b.settled_at, b.created_at) >= least(v_month_start, v_win_start::timestamptz)
  )
  SELECT
    jsonb_build_object(
      'stakes',       coalesce(sum(stake)  FILTER (WHERE ts >= v_today_start), 0)::bigint,
      'payouts',      coalesce(sum(payout) FILTER (WHERE ts >= v_today_start), 0)::bigint,
      'profit',       (coalesce(sum(stake) FILTER (WHERE ts >= v_today_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_today_start), 0))::bigint,
      'bets_count',   count(*) FILTER (WHERE ts >= v_today_start),
      'rounds_count', count(DISTINCT round_number) FILTER (WHERE ts >= v_today_start),
      'rtp', CASE WHEN coalesce(sum(stake) FILTER (WHERE ts >= v_today_start), 0) > 0
                  THEN round(coalesce(sum(payout) FILTER (WHERE ts >= v_today_start), 0) / sum(stake) FILTER (WHERE ts >= v_today_start), 4)
                  ELSE NULL END
    ),
    jsonb_build_object(
      'stakes',       coalesce(sum(stake)  FILTER (WHERE ts >= v_week_start), 0)::bigint,
      'payouts',      coalesce(sum(payout) FILTER (WHERE ts >= v_week_start), 0)::bigint,
      'profit',       (coalesce(sum(stake) FILTER (WHERE ts >= v_week_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_week_start), 0))::bigint,
      'bets_count',   count(*) FILTER (WHERE ts >= v_week_start),
      'rounds_count', count(DISTINCT round_number) FILTER (WHERE ts >= v_week_start),
      'rtp', CASE WHEN coalesce(sum(stake) FILTER (WHERE ts >= v_week_start), 0) > 0
                  THEN round(coalesce(sum(payout) FILTER (WHERE ts >= v_week_start), 0) / sum(stake) FILTER (WHERE ts >= v_week_start), 4)
                  ELSE NULL END
    ),
    jsonb_build_object(
      'stakes',       coalesce(sum(stake)  FILTER (WHERE ts >= v_month_start), 0)::bigint,
      'payouts',      coalesce(sum(payout) FILTER (WHERE ts >= v_month_start), 0)::bigint,
      'profit',       (coalesce(sum(stake) FILTER (WHERE ts >= v_month_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_month_start), 0))::bigint,
      'bets_count',   count(*) FILTER (WHERE ts >= v_month_start),
      'rounds_count', count(DISTINCT round_number) FILTER (WHERE ts >= v_month_start),
      'rtp', CASE WHEN coalesce(sum(stake) FILTER (WHERE ts >= v_month_start), 0) > 0
                  THEN round(coalesce(sum(payout) FILTER (WHERE ts >= v_month_start), 0) / sum(stake) FILTER (WHERE ts >= v_month_start), 4)
                  ELSE NULL END
    ),
    jsonb_build_object(
      'stakes',       coalesce(sum(stake)  FILTER (WHERE ts::date >= v_win_start), 0)::bigint,
      'payouts',      coalesce(sum(payout) FILTER (WHERE ts::date >= v_win_start), 0)::bigint,
      'profit',       (coalesce(sum(stake) FILTER (WHERE ts::date >= v_win_start), 0) - coalesce(sum(payout) FILTER (WHERE ts::date >= v_win_start), 0))::bigint,
      'bets_count',   count(*) FILTER (WHERE ts::date >= v_win_start),
      'rounds_count', count(DISTINCT round_number) FILTER (WHERE ts::date >= v_win_start),
      'rtp', CASE WHEN coalesce(sum(stake) FILTER (WHERE ts::date >= v_win_start), 0) > 0
                  THEN round(coalesce(sum(payout) FILTER (WHERE ts::date >= v_win_start), 0) / sum(stake) FILTER (WHERE ts::date >= v_win_start), 4)
                  ELSE NULL END
    )
  INTO v_today, v_week, v_month, v_total
  FROM settled;

  WITH days AS (
    SELECT generate_series(v_win_start, v_now::date, interval '1 day')::date AS day
  ),
  agg AS (
    SELECT
      coalesce(b.settled_at, b.created_at)::date AS day,
      sum(b.stake)::numeric AS stakes,
      sum(b.payout)::numeric AS payouts,
      count(*)::integer AS bets_count,
      count(DISTINCT b.round_number)::integer AS rounds_count
    FROM public.bets b
    WHERE b.status IN ('WIN', 'LOST', 'SETTLED')
      AND coalesce(b.settled_at, b.created_at)::date >= v_win_start
    GROUP BY 1
  )
  SELECT coalesce(jsonb_agg(
    jsonb_build_object(
      'day',          to_char(d.day, 'YYYY-MM-DD'),
      'stakes',       coalesce(a.stakes, 0)::bigint,
      'payouts',      coalesce(a.payouts, 0)::bigint,
      'profit',       (coalesce(a.stakes, 0) - coalesce(a.payouts, 0))::bigint,
      'bets_count',   coalesce(a.bets_count, 0),
      'rounds_count', coalesce(a.rounds_count, 0),
      'rtp', CASE WHEN coalesce(a.stakes, 0) > 0
                  THEN round(a.payouts / a.stakes, 4)
                  ELSE NULL END
    )
    ORDER BY d.day
  ), '[]'::jsonb)
  INTO v_series
  FROM days d
  LEFT JOIN agg a ON a.day = d.day;

  RETURN jsonb_build_object(
    'target_rtp',    coalesce(v_target_rtp, 0.750),
    'window_days',   v_days,
    'today',         v_today,
    'week',          v_week,
    'month',         v_month,
    'total_stakes',  (v_total->>'stakes')::bigint,
    'total_payouts', (v_total->>'payouts')::bigint,
    'house_profit',  (v_total->>'profit')::bigint,
    'realized_rtp',  v_total->'rtp',
    'bets_count',    (v_total->>'bets_count')::integer,
    'rounds_count',  (v_total->>'rounds_count')::integer,
    'daily_series',  v_series,
    'generated_at',  v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_rtp_analytics(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_rtp_analytics(integer) TO authenticated;

-- 6) Public aggregate-only RPC for Terms transparency box (NO bets, NO PII)
CREATE OR REPLACE FUNCTION public.get_public_rtp_stats()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_target_rtp  numeric(5, 3) := 0.750;
  v_updated_at  timestamptz := now();
  v_stakes      numeric := 0;
  v_payouts     numeric := 0;
  v_rounds_30d  integer := 0;
BEGIN
  SELECT c.target_rtp, c.updated_at
    INTO v_target_rtp, v_updated_at
  FROM public.config c
  WHERE c.id = 'live_settings';

  SELECT
    coalesce(sum(b.stake), 0),
    coalesce(sum(b.payout), 0),
    count(DISTINCT b.round_number)::integer
  INTO v_stakes, v_payouts, v_rounds_30d
  FROM public.bets b
  WHERE b.status IN ('WIN', 'LOST', 'SETTLED')
    AND coalesce(b.settled_at, b.created_at) >= now() - interval '30 days';

  RETURN jsonb_build_object(
    'target_rtp',       coalesce(v_target_rtp, 0.750),
    'realized_rtp_30d', CASE WHEN v_stakes > 0 THEN round(v_payouts / v_stakes, 4) ELSE NULL END,
    'rounds_30d',       coalesce(v_rounds_30d, 0),
    'updated_at',       coalesce(v_updated_at, now())
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_public_rtp_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_rtp_stats() TO anon, authenticated;

-- Refresh PostgREST schema cache so RPC endpoints are active immediately
NOTIFY pgrst, 'reload schema';
