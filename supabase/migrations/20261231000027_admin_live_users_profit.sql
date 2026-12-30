-- ============================================================================
-- Migration #27: Admin Pro Live Monitor, Site Visits, Online Users,
--                User Registration Source Registry & Per-User Profit/Loss
--                (Casino + Sportsbook + Live Keno)
-- ============================================================================
-- Run this in Supabase SQL Editor. Idempotent and strictly Pro-Admin gated.
-- Zero mock/simulated data: all counts & P/L come directly from real tables.
-- ============================================================================

-- 1) Live Online Presence (1 row per authenticated user, updated via heartbeat RPC)
CREATE TABLE IF NOT EXISTS public.site_presence (
  user_id      uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username     text NOT NULL DEFAULT '',
  email        text NOT NULL DEFAULT '',
  current_page text NOT NULL DEFAULT 'home' CHECK (char_length(current_page) <= 48),
  last_seen_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_presence_last_seen
  ON public.site_presence (last_seen_at DESC);

ALTER TABLE public.site_presence ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.site_presence FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS site_presence_admin_read ON public.site_presence;
CREATE POLICY site_presence_admin_read ON public.site_presence
  FOR SELECT USING (public.is_pro_admin(auth.uid()));

-- 2) Real Site Visits (1 row per browser session key — prevents refresh inflation)
CREATE TABLE IF NOT EXISTS public.site_visits (
  id          bigserial PRIMARY KEY,
  session_key text NOT NULL UNIQUE CHECK (char_length(session_key) BETWEEN 8 AND 128),
  user_id     uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  page        text NOT NULL DEFAULT 'home' CHECK (char_length(page) <= 48),
  visited_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_visits_visited_at
  ON public.site_visits (visited_at DESC);

CREATE INDEX IF NOT EXISTS idx_site_visits_user_id
  ON public.site_visits (user_id)
  WHERE user_id IS NOT NULL;

ALTER TABLE public.site_visits ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.site_visits FROM PUBLIC, anon, authenticated;
DROP POLICY IF EXISTS site_visits_admin_read ON public.site_visits;
CREATE POLICY site_visits_admin_read ON public.site_visits
  FOR SELECT USING (public.is_pro_admin(auth.uid()));

-- Fast helper indexes for Admin Pro live open bets & per-user profit scans
CREATE INDEX IF NOT EXISTS idx_sb_bets_open_created
  ON public.sportsbook_bets (created_at DESC)
  WHERE status = 'OPEN';

CREATE INDEX IF NOT EXISTS idx_casino_rounds_created_user
  ON public.casino_rounds (created_at DESC, user_id);

-- ----------------------------------------------------------------------------
-- 3) Client RPC: Record a single unique session visit (anon + authenticated)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.track_site_visit(
  p_session_key text,
  p_page        text DEFAULT 'home'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_key  text := left(trim(coalesce(p_session_key, '')), 128);
  v_page text := left(coalesce(nullif(trim(p_page), ''), 'home'), 48);
  v_uid  uuid := auth.uid();
BEGIN
  IF char_length(v_key) < 8 THEN
    RETURN;
  END IF;

  INSERT INTO public.site_visits (session_key, user_id, page, visited_at)
  VALUES (v_key, v_uid, v_page, now())
  ON CONFLICT (session_key) DO UPDATE
    SET user_id = coalesce(public.site_visits.user_id, EXCLUDED.user_id),
        page    = EXCLUDED.page
    WHERE public.site_visits.user_id IS NULL AND EXCLUDED.user_id IS NOT NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.track_site_visit(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.track_site_visit(text, text) TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 4) Client RPC: Authenticated user online presence heartbeat
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.heartbeat_presence(
  p_page text DEFAULT 'home'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid      uuid := auth.uid();
  v_page     text := left(coalesce(nullif(trim(p_page), ''), 'home'), 48);
  v_username text := '';
  v_email    text := '';
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  SELECT
    coalesce(nullif(p.username, ''), nullif(p.display_name, ''), split_part(coalesce(p.email, ''), '@', 1), 'Player'),
    coalesce(p.email, '')
  INTO v_username, v_email
  FROM public.profiles p
  WHERE p.id = v_uid;

  INSERT INTO public.site_presence (user_id, username, email, current_page, last_seen_at)
  VALUES (v_uid, coalesce(v_username, 'Player'), coalesce(v_email, ''), v_page, now())
  ON CONFLICT (user_id) DO UPDATE
    SET username     = EXCLUDED.username,
        email        = EXCLUDED.email,
        current_page = EXCLUDED.current_page,
        last_seen_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.heartbeat_presence(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.heartbeat_presence(text) TO authenticated;

-- ----------------------------------------------------------------------------
-- 5) Pro-Admin RPC: Live Monitor Overview
--    (Online Users, Visits Today/Week/Month, Total Open Sportsbook Bets + Username)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_pro_get_live_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid            uuid := auth.uid();
  v_now            timestamptz := now();
  v_online_cutoff  timestamptz := v_now - interval '3 minutes';
  v_day_start      timestamptz := date_trunc('day', v_now);
  v_week_start     timestamptz := v_now - interval '7 days';
  v_month_start    timestamptz := v_now - interval '30 days';
  v_online_count   integer := 0;
  v_online_users   jsonb := '[]'::jsonb;
  v_visits_today   bigint := 0;
  v_visits_week    bigint := 0;
  v_visits_month   bigint := 0;
  v_unique_today   bigint := 0;
  v_unique_week    bigint := 0;
  v_unique_month   bigint := 0;
  v_open_count     integer := 0;
  v_open_stake     bigint := 0;
  v_open_potential bigint := 0;
  v_open_bets      jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  -- Online users (heartbeat within last 3 minutes)
  SELECT
    count(*)::integer,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'user_id', sp.user_id,
          'username', coalesce(nullif(p.username, ''), nullif(sp.username, ''), p.display_name, 'Player'),
          'display_name', coalesce(p.display_name, sp.username, 'Player'),
          'email', coalesce(p.email, sp.email, ''),
          'current_page', sp.current_page,
          'last_seen_at', sp.last_seen_at
        )
        ORDER BY sp.last_seen_at DESC
      ),
      '[]'::jsonb
    )
  INTO v_online_count, v_online_users
  FROM (
    SELECT * FROM public.site_presence
    WHERE last_seen_at >= v_online_cutoff
    ORDER BY last_seen_at DESC
    LIMIT 100
  ) sp
  LEFT JOIN public.profiles p ON p.id = sp.user_id;

  -- Real visit counters
  SELECT
    count(*) FILTER (WHERE visited_at >= v_day_start)::bigint,
    count(*) FILTER (WHERE visited_at >= v_week_start)::bigint,
    count(*) FILTER (WHERE visited_at >= v_month_start)::bigint,
    count(DISTINCT coalesce(user_id::text, session_key)) FILTER (WHERE visited_at >= v_day_start)::bigint,
    count(DISTINCT coalesce(user_id::text, session_key)) FILTER (WHERE visited_at >= v_week_start)::bigint,
    count(DISTINCT coalesce(user_id::text, session_key)) FILTER (WHERE visited_at >= v_month_start)::bigint
  INTO
    v_visits_today,
    v_visits_week,
    v_visits_month,
    v_unique_today,
    v_unique_week,
    v_unique_month
  FROM public.site_visits
  WHERE visited_at >= v_month_start;

  -- Total open sportsbook bets summary (REAL + VIRTUAL clearly labeled)
  SELECT
    count(*)::integer,
    coalesce(sum(sb.stake), 0)::bigint,
    coalesce(sum(sb.potential_payout), 0)::bigint
  INTO v_open_count, v_open_stake, v_open_potential
  FROM public.sportsbook_bets sb
  WHERE sb.status = 'OPEN';

  -- Detailed open bets list with username & selections summary
  SELECT coalesce(
    jsonb_agg(row_json ORDER BY row_created DESC),
    '[]'::jsonb
  )
  INTO v_open_bets
  FROM (
    SELECT
      sb.created_at AS row_created,
      jsonb_build_object(
        'id', sb.id,
        'bet_code', sb.bet_code,
        'user_id', sb.user_id,
        'username', coalesce(nullif(p.username, ''), p.display_name, split_part(coalesce(p.email, ''), '@', 1), 'Player'),
        'display_name', coalesce(p.display_name, 'Player'),
        'email', coalesce(p.email, ''),
        'wallet_mode', sb.wallet_mode,
        'bet_type', sb.bet_type,
        'currency', sb.currency,
        'stake', sb.stake::bigint,
        'combined_odds', sb.combined_odds,
        'potential_payout', sb.potential_payout::bigint,
        'selections_count', coalesce(sel.cnt, 0),
        'selections_summary', coalesce(sel.summary, ''),
        'created_at', sb.created_at
      ) AS row_json
    FROM public.sportsbook_bets sb
    LEFT JOIN public.profiles p ON p.id = sb.user_id
    LEFT JOIN LATERAL (
      SELECT
        count(*)::integer AS cnt,
        string_agg(
          concat(s.home_name, ' vs ', s.away_name, ' [', s.market_key, ': ', s.selection_key, ']'),
          ' • '
        ) AS summary
      FROM (
        SELECT home_name, away_name, market_key, selection_key
        FROM public.sportsbook_bet_selections
        WHERE bet_id = sb.id
        LIMIT 4
      ) s
    ) sel ON true
    WHERE sb.status = 'OPEN'
    ORDER BY sb.created_at DESC
    LIMIT 100
  ) q;

  RETURN jsonb_build_object(
    'online_count', v_online_count,
    'online_users', v_online_users,
    'visits_today', v_visits_today,
    'visits_week', v_visits_week,
    'visits_month', v_visits_month,
    'unique_today', v_unique_today,
    'unique_week', v_unique_week,
    'unique_month', v_unique_month,
    'open_bets_count', v_open_count,
    'open_bets_stake', v_open_stake,
    'open_bets_potential', v_open_potential,
    'open_bets', v_open_bets,
    'generated_at', v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_pro_get_live_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pro_get_live_overview() TO authenticated;

-- ----------------------------------------------------------------------------
-- 6) Pro-Admin RPC: User Registration & Sign-In Method Registry
--    Joins public.profiles + auth.users + auth.identities to reveal:
--    registered_at, last_sign_in_at, and auth_method ('google' | 'admin' | 'email')
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_pro_get_user_registrations(
  p_search text DEFAULT '',
  p_method text DEFAULT 'all',
  p_limit  integer DEFAULT 150
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
DECLARE
  v_uid          uuid := auth.uid();
  v_search       text := lower(trim(coalesce(p_search, '')));
  v_method       text := lower(trim(coalesce(p_method, 'all')));
  v_limit        integer := greatest(1, least(coalesce(p_limit, 150), 300));
  v_total_users  bigint := 0;
  v_google_count bigint := 0;
  v_email_count  bigint := 0;
  v_admin_count  bigint := 0;
  v_rows         jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  WITH base AS (
    SELECT
      p.id AS user_id,
      coalesce(nullif(p.username, ''), p.display_name, split_part(coalesce(p.email, u.email, ''), '@', 1), 'Player') AS username,
      coalesce(p.display_name, 'Player') AS display_name,
      coalesce(nullif(p.email, ''), u.email, '') AS email,
      coalesce(p.role, 'player') AS role,
      coalesce(p.status, 'active') AS status,
      coalesce(p.created_by_admin, false) AS created_by_admin,
      coalesce(w.balance, 0)::bigint AS balance,
      coalesce(u.created_at, p.created_at) AS registered_at,
      u.last_sign_in_at,
      CASE
        WHEN coalesce(p.created_by_admin, false) = true OR p.created_by_uid IS NOT NULL THEN 'admin'
        WHEN coalesce(u.raw_app_meta_data->>'provider', '') = 'google'
          OR EXISTS (
            SELECT 1 FROM auth.identities iden
            WHERE iden.user_id = p.id AND lower(iden.provider) = 'google'
          ) THEN 'google'
        ELSE 'email'
      END AS auth_method
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.wallets w ON w.user_id = p.id
  )
  SELECT
    count(*)::bigint,
    count(*) FILTER (WHERE auth_method = 'google')::bigint,
    count(*) FILTER (WHERE auth_method = 'email')::bigint,
    count(*) FILTER (WHERE auth_method = 'admin')::bigint
  INTO v_total_users, v_google_count, v_email_count, v_admin_count
  FROM base;

  WITH base AS (
    SELECT
      p.id AS user_id,
      coalesce(nullif(p.username, ''), p.display_name, split_part(coalesce(p.email, u.email, ''), '@', 1), 'Player') AS username,
      coalesce(p.display_name, 'Player') AS display_name,
      coalesce(nullif(p.email, ''), u.email, '') AS email,
      coalesce(p.role, 'player') AS role,
      coalesce(p.status, 'active') AS status,
      coalesce(p.created_by_admin, false) AS created_by_admin,
      coalesce(w.balance, 0)::bigint AS balance,
      coalesce(u.created_at, p.created_at) AS registered_at,
      u.last_sign_in_at,
      CASE
        WHEN coalesce(p.created_by_admin, false) = true OR p.created_by_uid IS NOT NULL THEN 'admin'
        WHEN coalesce(u.raw_app_meta_data->>'provider', '') = 'google'
          OR EXISTS (
            SELECT 1 FROM auth.identities iden
            WHERE iden.user_id = p.id AND lower(iden.provider) = 'google'
          ) THEN 'google'
        ELSE 'email'
      END AS auth_method
    FROM public.profiles p
    LEFT JOIN auth.users u ON u.id = p.id
    LEFT JOIN public.wallets w ON w.user_id = p.id
  ),
  filtered AS (
    SELECT *
    FROM base
    WHERE (v_method = 'all' OR auth_method = v_method)
      AND (
        v_search = ''
        OR lower(username) LIKE '%' || v_search || '%'
        OR lower(display_name) LIKE '%' || v_search || '%'
        OR lower(email) LIKE '%' || v_search || '%'
      )
    ORDER BY registered_at DESC NULLS LAST
    LIMIT v_limit
  )
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'user_id', user_id,
        'username', username,
        'display_name', display_name,
        'email', email,
        'role', role,
        'status', status,
        'balance', balance,
        'auth_method', auth_method,
        'registered_at', registered_at,
        'last_sign_in_at', last_sign_in_at
      )
      ORDER BY registered_at DESC NULLS LAST
    ),
    '[]'::jsonb
  )
  INTO v_rows
  FROM filtered;

  RETURN jsonb_build_object(
    'total_users', v_total_users,
    'google_count', v_google_count,
    'email_count', v_email_count,
    'admin_count', v_admin_count,
    'users', v_rows,
    'generated_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_pro_get_user_registrations(text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pro_get_user_registrations(text, text, integer) TO authenticated;

-- ----------------------------------------------------------------------------
-- 7) Pro-Admin RPC: Per-User Profit & Loss Breakdown
--    Separately aggregates Casino (casino_rounds), Sportsbook (REAL settled),
--    and Live Keno (bets settled), plus combined Total House Profit / User P&L
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_pro_get_user_profits(
  p_period text DEFAULT 'month',
  p_search text DEFAULT '',
  p_limit  integer DEFAULT 120
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid    uuid := auth.uid();
  v_period text := lower(trim(coalesce(p_period, 'month')));
  v_search text := lower(trim(coalesce(p_search, '')));
  v_limit  integer := greatest(1, least(coalesce(p_limit, 120), 300));
  v_since  timestamptz := NULL;
  v_totals jsonb := '{}'::jsonb;
  v_rows   jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  IF v_period = 'day' THEN
    v_since := date_trunc('day', now());
  ELSIF v_period = 'week' THEN
    v_since := now() - interval '7 days';
  ELSIF v_period = 'month' THEN
    v_since := now() - interval '30 days';
  ELSE
    v_since := NULL;
  END IF;

  WITH keno_agg AS (
    SELECT
      b.user_id,
      coalesce(sum(b.stake), 0)::bigint AS wagered,
      coalesce(sum(b.payout), 0)::bigint AS payout,
      count(*)::bigint AS rounds
    FROM public.bets b
    WHERE b.status IN ('WIN', 'LOST', 'SETTLED')
      AND (v_since IS NULL OR coalesce(b.settled_at, b.created_at) >= v_since)
    GROUP BY b.user_id
  ),
  casino_agg AS (
    SELECT
      cr.user_id,
      coalesce(sum(cr.bet_amount), 0)::bigint AS wagered,
      coalesce(sum(cr.payout), 0)::bigint AS payout,
      count(*)::bigint AS rounds
    FROM public.casino_rounds cr
    WHERE (v_since IS NULL OR cr.created_at >= v_since)
    GROUP BY cr.user_id
  ),
  sb_agg AS (
    SELECT
      sb.user_id,
      coalesce(sum(sb.stake), 0)::bigint AS wagered,
      coalesce(sum(sb.payout), 0)::bigint AS payout,
      count(*)::bigint AS rounds
    FROM public.sportsbook_bets sb
    WHERE sb.wallet_mode = 'REAL'
      AND sb.status IN ('WON', 'LOST', 'VOID', 'CASHOUT')
      AND (v_since IS NULL OR coalesce(sb.settled_at, sb.created_at) >= v_since)
    GROUP BY sb.user_id
  ),
  active_uids AS (
    SELECT user_id FROM keno_agg
    UNION
    SELECT user_id FROM casino_agg
    UNION
    SELECT user_id FROM sb_agg
  ),
  combined AS (
    SELECT
      a.user_id,
      coalesce(nullif(p.username, ''), p.display_name, split_part(coalesce(p.email, ''), '@', 1), 'Player') AS username,
      coalesce(p.display_name, 'Player') AS display_name,
      coalesce(p.email, '') AS email,
      coalesce(w.balance, 0)::bigint AS balance,
      coalesce(k.wagered, 0)::bigint AS keno_wagered,
      coalesce(k.payout, 0)::bigint AS keno_payout,
      (coalesce(k.wagered, 0) - coalesce(k.payout, 0))::bigint AS keno_house_profit,
      coalesce(k.rounds, 0)::bigint AS keno_rounds,
      coalesce(c.wagered, 0)::bigint AS casino_wagered,
      coalesce(c.payout, 0)::bigint AS casino_payout,
      (coalesce(c.wagered, 0) - coalesce(c.payout, 0))::bigint AS casino_house_profit,
      coalesce(c.rounds, 0)::bigint AS casino_rounds,
      coalesce(s.wagered, 0)::bigint AS sb_wagered,
      coalesce(s.payout, 0)::bigint AS sb_payout,
      (coalesce(s.wagered, 0) - coalesce(s.payout, 0))::bigint AS sb_house_profit,
      coalesce(s.rounds, 0)::bigint AS sb_rounds,
      (coalesce(k.wagered, 0) + coalesce(c.wagered, 0) + coalesce(s.wagered, 0))::bigint AS total_wagered,
      (coalesce(k.payout, 0) + coalesce(c.payout, 0) + coalesce(s.payout, 0))::bigint AS total_payout,
      ((coalesce(k.wagered, 0) + coalesce(c.wagered, 0) + coalesce(s.wagered, 0))
       - (coalesce(k.payout, 0) + coalesce(c.payout, 0) + coalesce(s.payout, 0)))::bigint AS total_house_profit
    FROM active_uids a
    LEFT JOIN public.profiles p ON p.id = a.user_id
    LEFT JOIN public.wallets w ON w.user_id = a.user_id
    LEFT JOIN keno_agg k ON k.user_id = a.user_id
    LEFT JOIN casino_agg c ON c.user_id = a.user_id
    LEFT JOIN sb_agg s ON s.user_id = a.user_id
    WHERE (
      v_search = ''
      OR lower(coalesce(p.username, '')) LIKE '%' || v_search || '%'
      OR lower(coalesce(p.display_name, '')) LIKE '%' || v_search || '%'
      OR lower(coalesce(p.email, '')) LIKE '%' || v_search || '%'
    )
  )
  SELECT
    jsonb_build_object(
      'users_count', count(*)::bigint,
      'keno_house_profit', coalesce(sum(keno_house_profit), 0)::bigint,
      'casino_house_profit', coalesce(sum(casino_house_profit), 0)::bigint,
      'sb_house_profit', coalesce(sum(sb_house_profit), 0)::bigint,
      'total_house_profit', coalesce(sum(total_house_profit), 0)::bigint,
      'total_wagered', coalesce(sum(total_wagered), 0)::bigint,
      'total_payout', coalesce(sum(total_payout), 0)::bigint
    ),
    coalesce(
      (
        SELECT jsonb_agg(r ORDER BY (r->>'total_house_profit')::bigint DESC)
        FROM (
          SELECT jsonb_build_object(
            'user_id', user_id,
            'username', username,
            'display_name', display_name,
            'email', email,
            'balance', balance,
            'keno_wagered', keno_wagered,
            'keno_payout', keno_payout,
            'keno_house_profit', keno_house_profit,
            'keno_rounds', keno_rounds,
            'casino_wagered', casino_wagered,
            'casino_payout', casino_payout,
            'casino_house_profit', casino_house_profit,
            'casino_rounds', casino_rounds,
            'sb_wagered', sb_wagered,
            'sb_payout', sb_payout,
            'sb_house_profit', sb_house_profit,
            'sb_rounds', sb_rounds,
            'total_wagered', total_wagered,
            'total_payout', total_payout,
            'total_house_profit', total_house_profit
          ) AS r
          FROM combined
          ORDER BY total_house_profit DESC, total_wagered DESC
          LIMIT v_limit
        ) limited
      ),
      '[]'::jsonb
    )
  INTO v_totals, v_rows
  FROM combined;

  RETURN jsonb_build_object(
    'period', v_period,
    'totals', v_totals,
    'users', v_rows,
    'generated_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_pro_get_user_profits(text, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_pro_get_user_profits(text, text, integer) TO authenticated;
