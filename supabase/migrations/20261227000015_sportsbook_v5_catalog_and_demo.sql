-- ============================================================================
-- NovaBet / NovaKeno Sportsbook V5 — Normalized Catalog, Settings & Demo Flags
-- Target: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Safe & idempotent: preserves ALL existing users, wallets, ledger, Keno,
-- TIER_SURPRISE_BONUS, sportsbook_bets, sportsbook_provider_secrets & logs.
-- Zero DROP TABLE, TRUNCATE, or DELETE.
-- ============================================================================
BEGIN;

-- 1. Extend existing public.sportsbook_settings with V5 controls (no duplicates)
ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS live_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS upcoming_enabled boolean NOT NULL DEFAULT true;

ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS refresh_interval_seconds integer NOT NULL DEFAULT 20
  CHECK (refresh_interval_seconds BETWEEN 5 AND 300);

ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS featured_match_ids text[] NOT NULL DEFAULT '{}'::text[];

-- Ensure provider_mode check supports both 'demo' and 'live'
ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS provider_mode text NOT NULL DEFAULT 'live';

-- 2. Normalized Sportsbook Catalog Tables (non-secret read-only for clients,
--    writes strictly restricted to service_role / Edge Functions / Pro Admin)
CREATE TABLE IF NOT EXISTS public.sportsbook_sports (
  slug          text PRIMARY KEY CHECK (char_length(slug) BETWEEN 2 AND 40),
  name_en       text NOT NULL,
  name_ar       text NOT NULL,
  name_ckb      text NOT NULL,
  name_kmr      text NOT NULL,
  sort_order    integer NOT NULL DEFAULT 100,
  enabled       boolean NOT NULL DEFAULT true,
  has_draw      boolean NOT NULL DEFAULT false,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sportsbook_countries (
  code          text PRIMARY KEY CHECK (char_length(code) BETWEEN 2 AND 60),
  name_en       text NOT NULL,
  flag          text NOT NULL DEFAULT '',
  enabled       boolean NOT NULL DEFAULT true,
  sort_order    integer NOT NULL DEFAULT 100,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sportsbook_leagues (
  slug          text PRIMARY KEY CHECK (char_length(slug) BETWEEN 2 AND 80),
  sport_slug    text NOT NULL REFERENCES public.sportsbook_sports(slug) ON DELETE RESTRICT,
  country_code  text REFERENCES public.sportsbook_countries(code) ON DELETE SET NULL,
  name          text NOT NULL,
  external_id   text,
  provider      text NOT NULL DEFAULT 'api_football',
  is_top        boolean NOT NULL DEFAULT false,
  enabled       boolean NOT NULL DEFAULT true,
  sort_order    integer NOT NULL DEFAULT 100,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sportsbook_teams (
  id            text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 80),
  sport_slug    text NOT NULL REFERENCES public.sportsbook_sports(slug) ON DELETE RESTRICT,
  name          text NOT NULL,
  short_name    text NOT NULL DEFAULT '',
  country_code  text,
  logo_url      text NOT NULL DEFAULT '',
  provider      text NOT NULL DEFAULT 'api_football',
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.sportsbook_events (
  id            text PRIMARY KEY CHECK (char_length(id) BETWEEN 1 AND 80),
  sport_slug    text NOT NULL REFERENCES public.sportsbook_sports(slug) ON DELETE RESTRICT,
  league_slug   text NOT NULL REFERENCES public.sportsbook_leagues(slug) ON DELETE CASCADE,
  home_team_id  text REFERENCES public.sportsbook_teams(id) ON DELETE SET NULL,
  away_team_id  text REFERENCES public.sportsbook_teams(id) ON DELETE SET NULL,
  home_name     text NOT NULL,
  away_name     text NOT NULL,
  state         text NOT NULL DEFAULT 'pre' CHECK (state IN ('pre', 'in', 'post', 'cancelled', 'postponed')),
  status_detail text NOT NULL DEFAULT '',
  clock         text NOT NULL DEFAULT '',
  home_score    integer,
  away_score    integer,
  kickoff_at    timestamptz,
  venue         text NOT NULL DEFAULT '',
  is_featured   boolean NOT NULL DEFAULT false,
  is_demo       boolean NOT NULL DEFAULT false,
  provider      text NOT NULL DEFAULT 'api_football',
  provider_ref  text,
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sb_events_sport_state_kickoff
  ON public.sportsbook_events (sport_slug, state, kickoff_at);
CREATE INDEX IF NOT EXISTS idx_sb_events_league_state
  ON public.sportsbook_events (league_slug, state);
CREATE INDEX IF NOT EXISTS idx_sb_events_featured
  ON public.sportsbook_events (is_featured, state) WHERE is_featured = true;

CREATE TABLE IF NOT EXISTS public.sportsbook_markets (
  id            bigserial PRIMARY KEY,
  event_id      text NOT NULL REFERENCES public.sportsbook_events(id) ON DELETE CASCADE,
  market_key    text NOT NULL CHECK (char_length(market_key) BETWEEN 1 AND 64),
  category      text NOT NULL DEFAULT 'main' CHECK (category IN ('main', 'goals', 'corners', 'cards', 'half', 'props', 'builder', 'scorers', 'period')),
  title         text NOT NULL,
  line          numeric(8, 2),
  suspended     boolean NOT NULL DEFAULT false,
  suspend_reason text NOT NULL DEFAULT '',
  is_live       boolean NOT NULL DEFAULT false,
  is_demo       boolean NOT NULL DEFAULT false,
  provider      text NOT NULL DEFAULT 'api_football',
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, market_key, provider)
);

CREATE INDEX IF NOT EXISTS idx_sb_markets_event
  ON public.sportsbook_markets (event_id, category);

CREATE TABLE IF NOT EXISTS public.sportsbook_odds (
  id            bigserial PRIMARY KEY,
  market_id     bigint NOT NULL REFERENCES public.sportsbook_markets(id) ON DELETE CASCADE,
  event_id      text NOT NULL REFERENCES public.sportsbook_events(id) ON DELETE CASCADE,
  selection_key text NOT NULL CHECK (char_length(selection_key) BETWEEN 1 AND 64),
  label         text NOT NULL,
  line          numeric(8, 2),
  decimal_odds  numeric(10, 4) NOT NULL CHECK (decimal_odds >= 1.01 AND decimal_odds <= 1000),
  suspended     boolean NOT NULL DEFAULT false,
  is_live       boolean NOT NULL DEFAULT false,
  is_demo       boolean NOT NULL DEFAULT false,
  provider      text NOT NULL DEFAULT 'api_football',
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (market_id, selection_key)
);

CREATE INDEX IF NOT EXISTS idx_sb_odds_event
  ON public.sportsbook_odds (event_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.sportsbook_match_stats (
  event_id      text PRIMARY KEY REFERENCES public.sportsbook_events(id) ON DELETE CASCADE,
  stats_json    jsonb NOT NULL DEFAULT '[]'::jsonb,
  timeline_json jsonb NOT NULL DEFAULT '[]'::jsonb,
  lineups_json  jsonb NOT NULL DEFAULT '{}'::jsonb,
  corners_json  jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_demo       boolean NOT NULL DEFAULT false,
  provider      text NOT NULL DEFAULT 'api_football',
  updated_at    timestamptz NOT NULL DEFAULT now()
);

-- 3. Strict Row Level Security (RLS) on all new catalog tables
ALTER TABLE public.sportsbook_sports      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_countries   ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_leagues     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_teams       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_events      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_markets     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_odds        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sportsbook_match_stats ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.sportsbook_sports      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_countries   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_leagues     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_teams       FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_events      FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_markets     FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_odds        FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.sportsbook_match_stats FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.sportsbook_sports      TO anon, authenticated;
GRANT SELECT ON public.sportsbook_countries   TO anon, authenticated;
GRANT SELECT ON public.sportsbook_leagues     TO anon, authenticated;
GRANT SELECT ON public.sportsbook_teams       TO anon, authenticated;
GRANT SELECT ON public.sportsbook_events      TO authenticated;
GRANT SELECT ON public.sportsbook_markets     TO authenticated;
GRANT SELECT ON public.sportsbook_odds        TO authenticated;
GRANT SELECT ON public.sportsbook_match_stats TO authenticated;

-- Public read policies (no writes for anon/authenticated — Edge Function uses service_role)
DROP POLICY IF EXISTS sb_sports_read ON public.sportsbook_sports;
CREATE POLICY sb_sports_read ON public.sportsbook_sports FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS sb_countries_read ON public.sportsbook_countries;
CREATE POLICY sb_countries_read ON public.sportsbook_countries FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS sb_leagues_read ON public.sportsbook_leagues;
CREATE POLICY sb_leagues_read ON public.sportsbook_leagues FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS sb_teams_read ON public.sportsbook_teams;
CREATE POLICY sb_teams_read ON public.sportsbook_teams FOR SELECT TO anon, authenticated USING (true);

DROP POLICY IF EXISTS sb_events_read ON public.sportsbook_events;
CREATE POLICY sb_events_read ON public.sportsbook_events FOR SELECT TO authenticated
  USING (
    (is_demo = false)
    OR public.is_pro_admin()
  );

DROP POLICY IF EXISTS sb_markets_read ON public.sportsbook_markets;
CREATE POLICY sb_markets_read ON public.sportsbook_markets FOR SELECT TO authenticated
  USING (
    (is_demo = false)
    OR public.is_pro_admin()
  );

DROP POLICY IF EXISTS sb_odds_read ON public.sportsbook_odds;
CREATE POLICY sb_odds_read ON public.sportsbook_odds FOR SELECT TO authenticated
  USING (
    (is_demo = false)
    OR public.is_pro_admin()
  );

DROP POLICY IF EXISTS sb_match_stats_read ON public.sportsbook_match_stats;
CREATE POLICY sb_match_stats_read ON public.sportsbook_match_stats FOR SELECT TO authenticated
  USING (
    (is_demo = false)
    OR public.is_pro_admin()
  );

-- Pro Admin write policies on catalog metadata toggles only
GRANT INSERT, UPDATE ON public.sportsbook_sports TO authenticated;
DROP POLICY IF EXISTS sb_sports_pro_write ON public.sportsbook_sports;
CREATE POLICY sb_sports_pro_write ON public.sportsbook_sports
  FOR ALL TO authenticated
  USING (public.is_pro_admin())
  WITH CHECK (public.is_pro_admin());

-- 4. Seed the 7 canonical sports (idempotent ON CONFLICT DO NOTHING)
INSERT INTO public.sportsbook_sports (slug, name_en, name_ar, name_ckb, name_kmr, sort_order, enabled, has_draw) VALUES
  ('football',     'Football',     'كرة القدم',     'تۆپی پێ',        'تۆپا پێی',      10, true,  true),
  ('basketball',   'Basketball',   'كرة السلة',     'باسکەتبۆڵ',      'باسکەتبۆڵ',     20, true,  false),
  ('tennis',       'Tennis',       'تنس',           'تێنس',           'تێنس',          30, true,  false),
  ('volleyball',   'Volleyball',   'الكرة الطائرة', 'ڤۆڵیبۆڵ',        'ڤۆڵیبۆڵ',       40, true,  false),
  ('hockey',       'Hockey',       'الهوكي',        'هۆکی',           'هۆکی',          50, true,  true),
  ('cricket',      'Cricket',      'الكريكت',       'کریکیت',         'کریکیت',        60, true,  false),
  ('table_tennis', 'Table Tennis', 'تنس الطاولة',   'تێنسی سەر مێز',  'تێنسا مێزێ',    70, true,  false)
ON CONFLICT (slug) DO NOTHING;

-- 5. Update sportsbook_get_public_config() to include V5 safe flags (NEVER leaks secrets!)
CREATE OR REPLACE FUNCTION public.sportsbook_get_public_config()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_cfg public.sportsbook_settings%ROWTYPE;
  v_uid uuid := auth.uid();
  v_is_pro boolean := false;
BEGIN
  IF v_uid IS NOT NULL THEN
    SELECT EXISTS (
      SELECT 1 FROM public.user_roles r
      WHERE r.user_id = v_uid AND r.disabled = false AND r.admin_tier = 'pro'
    ) INTO v_is_pro;
  END IF;

  SELECT * INTO v_cfg FROM public.sportsbook_settings WHERE id = 'default';
  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'enabled', true,
      'visible_to_users', false,
      'real_money_enabled', false,
      'maintenance_mode', false,
      'live_enabled', true,
      'upcoming_enabled', true,
      'refresh_interval_seconds', 20,
      'featured_match_ids', '[]'::jsonb,
      'provider_mode', 'live',
      'min_stake_iqd', 1000,
      'max_stake_iqd', 100000,
      'max_payout_iqd', 5000000,
      'max_daily_payout_iqd', 25000000
    );
  END IF;

  RETURN jsonb_build_object(
    'enabled', v_cfg.enabled,
    'visible_to_users', v_cfg.visible_to_users,
    'real_money_enabled', v_cfg.real_money_enabled,
    'maintenance_mode', v_cfg.maintenance_mode,
    'maintenance_note', v_cfg.maintenance_note,
    'live_enabled', v_cfg.live_enabled,
    'upcoming_enabled', v_cfg.upcoming_enabled,
    'refresh_interval_seconds', v_cfg.refresh_interval_seconds,
    'featured_match_ids', coalesce(to_jsonb(v_cfg.featured_match_ids), '[]'::jsonb),
    'house_margin_pct', v_cfg.house_margin_pct,
    'combo_correlation_penalty', v_cfg.combo_correlation_penalty,
    'max_combo_odds', v_cfg.max_combo_odds,
    'min_stake_iqd', v_cfg.min_stake_iqd,
    'max_stake_iqd', v_cfg.max_stake_iqd,
    'max_payout_iqd', v_cfg.max_payout_iqd,
    'max_daily_payout_iqd', v_cfg.max_daily_payout_iqd,
    'max_open_bets_per_user', v_cfg.max_open_bets_per_user,
    'odds_format', v_cfg.odds_format,
    'accept_policy', v_cfg.accept_policy,
    'auto_suspend_on_goal', v_cfg.auto_suspend_on_goal,
    'auto_suspend_on_var', v_cfg.auto_suspend_on_var,
    'auto_suspend_on_red', v_cfg.auto_suspend_on_red,
    'auto_suspend_on_penalty', v_cfg.auto_suspend_on_penalty,
    'suspend_cooldown_seconds', v_cfg.suspend_cooldown_seconds,
    'stale_feed_seconds', v_cfg.stale_feed_seconds,
    'disabled_sports', v_cfg.disabled_sports,
    'disabled_countries', v_cfg.disabled_countries,
    'disabled_leagues', v_cfg.disabled_leagues,
    'disabled_matches', v_cfg.disabled_matches,
    'disabled_markets', v_cfg.disabled_markets,
    'provider_primary', v_cfg.provider_primary,
    'provider_mode', CASE WHEN v_is_pro THEN v_cfg.provider_mode ELSE 'live' END,
    'updated_at', v_cfg.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sportsbook_get_public_config() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sportsbook_get_public_config() TO anon, authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
