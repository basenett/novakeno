-- ============================================================================
-- Migration 16: OddsRelay Global Football Discovery, Coverage & Sync Audit
-- Idempotent: Zero DROP TABLE, TRUNCATE, or DELETE.
-- Strict RLS: Secret ODDSRELAY_KEY lives ONLY in Supabase Edge Function Secrets.
-- ============================================================================

BEGIN;

-- 1. Extend public.sportsbook_settings safely for OddsRelay global coverage
ALTER TABLE public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS oddsrelay_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS oddsrelay_regions text[] NOT NULL DEFAULT ARRAY['global','uk','eu','us']::text[],
  ADD COLUMN IF NOT EXISTS oddsrelay_daily_audit_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS oddsrelay_last_audit_at timestamptz NULL,
  ADD COLUMN IF NOT EXISTS bet_builder_real_money_enabled boolean NOT NULL DEFAULT false;

-- 2. Discovered OddsRelay Regions
CREATE TABLE IF NOT EXISTS public.oddsrelay_regions (
  region_code text PRIMARY KEY,
  name text NOT NULL DEFAULT '',
  scope text NOT NULL DEFAULT 'regional', -- 'global' | 'regional'
  authorized boolean NOT NULL DEFAULT true,
  bookmaker_count integer NOT NULL DEFAULT 0,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_synced_at timestamptz NOT NULL DEFAULT now()
);

-- 3. Discovered OddsRelay Bookmakers (global vs country-specific)
CREATE TABLE IF NOT EXISTS public.oddsrelay_bookmakers (
  bookmaker_key text PRIMARY KEY,
  title text NOT NULL DEFAULT '',
  region_codes text[] NOT NULL DEFAULT ARRAY[]::text[],
  is_global boolean NOT NULL DEFAULT false,
  is_exchange boolean NOT NULL DEFAULT false,
  sports_keys text[] NOT NULL DEFAULT ARRAY[]::text[],
  active boolean NOT NULL DEFAULT true,
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_synced_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Discovered Global Football Competitions (Country -> League -> Competition)
CREATE TABLE IF NOT EXISTS public.oddsrelay_competitions (
  competition_key text PRIMARY KEY,
  sport_group text NOT NULL DEFAULT 'Soccer',
  country text NOT NULL DEFAULT 'International',
  country_region text NOT NULL DEFAULT 'international', -- europe | middle_east_asia | americas | africa | international | other
  title text NOT NULL,
  active boolean NOT NULL DEFAULT true,
  is_priority boolean NOT NULL DEFAULT false,
  availability_status text NOT NULL DEFAULT 'available_no_events'
    CHECK (availability_status IN ('available_with_events', 'available_no_events', 'unavailable')),
  has_live_events boolean NOT NULL DEFAULT false,
  has_upcoming_events boolean NOT NULL DEFAULT false,
  live_event_count integer NOT NULL DEFAULT 0,
  upcoming_event_count integer NOT NULL DEFAULT 0,
  available_markets text[] NOT NULL DEFAULT ARRAY[]::text[],
  regions text[] NOT NULL DEFAULT ARRAY[]::text[],
  bookmakers text[] NOT NULL DEFAULT ARRAY[]::text[],
  meta jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_synced_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_or_comp_country ON public.oddsrelay_competitions (country, title);
CREATE INDEX IF NOT EXISTS idx_or_comp_status ON public.oddsrelay_competitions (availability_status, has_live_events DESC, upcoming_event_count DESC);
CREATE INDEX IF NOT EXISTS idx_or_comp_region ON public.oddsrelay_competitions (country_region, is_priority DESC);

-- 5. Sync State (ETag / cursor / updated_since / token accounting) — Admin Pro & service_role ONLY
CREATE TABLE IF NOT EXISTS public.oddsrelay_sync_state (
  sync_key text PRIMARY KEY,
  endpoint text NOT NULL DEFAULT '',
  etag text NULL,
  next_cursor text NULL,
  updated_since timestamptz NULL,
  tokens_last_cost numeric NULL,
  tokens_remaining numeric NULL,
  tokens_limit numeric NULL,
  tokens_reset_at text NULL,
  last_status integer NULL,
  last_error text NULL,
  last_synced_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Daily Coverage Audit History — Admin Pro & service_role ONLY
CREATE TABLE IF NOT EXISTS public.oddsrelay_coverage_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  triggered_by text NOT NULL DEFAULT 'manual', -- 'manual' | 'daily_cron' | 'discovery'
  provider_status text NOT NULL DEFAULT 'unknown',
  total_countries integer NOT NULL DEFAULT 0,
  total_competitions integer NOT NULL DEFAULT 0,
  available_with_events integer NOT NULL DEFAULT 0,
  available_no_events integer NOT NULL DEFAULT 0,
  priority_available integer NOT NULL DEFAULT 0,
  priority_unavailable integer NOT NULL DEFAULT 0,
  live_event_count integer NOT NULL DEFAULT 0,
  upcoming_event_count integer NOT NULL DEFAULT 0,
  regions_count integer NOT NULL DEFAULT 0,
  bookmakers_count integer NOT NULL DEFAULT 0,
  global_bookmakers_count integer NOT NULL DEFAULT 0,
  market_keys text[] NOT NULL DEFAULT ARRAY[]::text[],
  tokens_cost numeric NULL,
  tokens_remaining numeric NULL,
  summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_or_audits_created ON public.oddsrelay_coverage_audits (created_at DESC);

-- 7. Strict Row-Level Security
ALTER TABLE public.oddsrelay_regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oddsrelay_bookmakers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oddsrelay_competitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oddsrelay_sync_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oddsrelay_coverage_audits ENABLE ROW LEVEL SECURITY;

-- Non-secret catalog readable by authenticated & anon sportsbook viewers
DROP POLICY IF EXISTS or_regions_read ON public.oddsrelay_regions;
CREATE POLICY or_regions_read ON public.oddsrelay_regions
  FOR SELECT USING (true);

DROP POLICY IF EXISTS or_bookmakers_read ON public.oddsrelay_bookmakers;
CREATE POLICY or_bookmakers_read ON public.oddsrelay_bookmakers
  FOR SELECT USING (true);

DROP POLICY IF EXISTS or_competitions_read ON public.oddsrelay_competitions;
CREATE POLICY or_competitions_read ON public.oddsrelay_competitions
  FOR SELECT USING (true);

-- Sync state & audit logs strictly Admin Pro only (zero public exposure of usage/errors)
DROP POLICY IF EXISTS or_sync_state_pro_read ON public.oddsrelay_sync_state;
CREATE POLICY or_sync_state_pro_read ON public.oddsrelay_sync_state
  FOR SELECT USING (public.is_pro_admin());

DROP POLICY IF EXISTS or_audits_pro_read ON public.oddsrelay_coverage_audits;
CREATE POLICY or_audits_pro_read ON public.oddsrelay_coverage_audits
  FOR SELECT USING (public.is_pro_admin());

-- All mutations reserved for Edge Function service_role (no client write policies)

-- 8. RPC: Admin Pro reads latest OddsRelay coverage & audit summary
CREATE OR REPLACE FUNCTION public.admin_get_oddsrelay_coverage()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_latest jsonb;
  v_sync jsonb;
  v_regions jsonb;
  v_bookmakers jsonb;
  v_comps jsonb;
BEGIN
  IF NOT public.is_pro_admin() THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  SELECT to_jsonb(a) INTO v_latest
  FROM public.oddsrelay_coverage_audits a
  ORDER BY a.created_at DESC
  LIMIT 1;

  SELECT COALESCE(jsonb_agg(to_jsonb(s) ORDER BY s.updated_at DESC), '[]'::jsonb) INTO v_sync
  FROM public.oddsrelay_sync_state s;

  SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY r.scope, r.region_code), '[]'::jsonb) INTO v_regions
  FROM public.oddsrelay_regions r;

  SELECT COALESCE(jsonb_agg(to_jsonb(b) ORDER BY b.is_global DESC, b.title), '[]'::jsonb) INTO v_bookmakers
  FROM public.oddsrelay_bookmakers b;

  SELECT COALESCE(jsonb_agg(to_jsonb(c) ORDER BY c.country, c.title), '[]'::jsonb) INTO v_comps
  FROM public.oddsrelay_competitions c;

  RETURN jsonb_build_object(
    'ok', true,
    'latest_audit', v_latest,
    'sync_state', v_sync,
    'regions', v_regions,
    'bookmakers', v_bookmakers,
    'competitions', v_comps
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_oddsrelay_coverage() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_get_oddsrelay_coverage() TO authenticated;

-- 9. Schedule automatic daily coverage audit marker (runs safely only if pg_cron exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('oddsrelay-daily-coverage-audit')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'oddsrelay-daily-coverage-audit');

    PERFORM cron.schedule(
      'oddsrelay-daily-coverage-audit',
      '15 3 * * *',
      $cron$
        INSERT INTO public.oddsrelay_coverage_audits (triggered_by, provider_status, summary)
        SELECT
          'daily_cron',
          CASE WHEN oddsrelay_enabled THEN 'scheduled_pending_proxy_sync' ELSE 'disabled' END,
          jsonb_build_object(
            'note', 'Daily audit marker recorded. Run Edge Function action=oddsrelay_discover (or scheduled HTTP trigger) to refresh live OddsRelay catalog.',
            'regions', oddsrelay_regions,
            'daily_audit_enabled', oddsrelay_daily_audit_enabled
          )
        FROM public.sportsbook_settings
        WHERE id = 'default' AND oddsrelay_daily_audit_enabled = true;
        UPDATE public.sportsbook_settings SET oddsrelay_last_audit_at = now() WHERE id = 'default';
      $cron$
    );
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Never block migration if pg_cron permissions differ on hosted tier
  RAISE NOTICE 'Skipped pg_cron schedule for oddsrelay-daily-coverage-audit: %', SQLERRM;
END;
$$;

COMMIT;
