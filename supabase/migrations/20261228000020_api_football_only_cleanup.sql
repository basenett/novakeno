-- ============================================================================
-- Migration #20: API-Football v3 Only — Permanent Legacy Provider Cleanup
-- Target: Supabase Dashboard -> SQL Editor -> New Query -> Run
--
-- What this does (safe & idempotent — preserves users, wallets, Keno & bets):
-- 1. Removes legacy OddsRelay cron job, RPC, tables & unused columns.
-- 2. Enforces provider_primary = 'api_football' only (zero ESPN / OddsRelay).
-- 3. Ensures pinned leagues ALWAYS include 140 (La Liga) and 542 (Iraq),
--    plus Middle East, Asia, Europe, England, Brazil, USA (MLS), and Colombia.
-- 4. Never stores API keys in database tables (strictly Edge Function Secrets:
--    API_FOOTBALL_KEY, fallback APIFOOTBALL_KEY / APISPORTS_KEY).
-- ============================================================================
BEGIN;

-- 1. Unschedule legacy OddsRelay daily cron job (if pg_cron exists)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('oddsrelay-daily-coverage-audit')
    WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'oddsrelay-daily-coverage-audit');
  END IF;
EXCEPTION WHEN OTHERS THEN
  RAISE NOTICE 'Skipped unschedule oddsrelay-daily-coverage-audit: %', SQLERRM;
END;
$$;

-- 2. Remove legacy OddsRelay RPC & tables permanently
DROP FUNCTION IF EXISTS public.admin_get_oddsrelay_coverage();
DROP TABLE IF EXISTS public.oddsrelay_coverage_audits;
DROP TABLE IF EXISTS public.oddsrelay_sync_state;
DROP TABLE IF EXISTS public.oddsrelay_competitions;
DROP TABLE IF EXISTS public.oddsrelay_bookmakers;
DROP TABLE IF EXISTS public.oddsrelay_regions;

-- 3. Drop legacy OddsRelay columns from sportsbook_settings (if present)
ALTER TABLE IF EXISTS public.sportsbook_settings
  DROP COLUMN IF EXISTS oddsrelay_enabled,
  DROP COLUMN IF EXISTS oddsrelay_regions,
  DROP COLUMN IF EXISTS oddsrelay_daily_audit_enabled,
  DROP COLUMN IF EXISTS oddsrelay_last_audit_at;

-- 4. Enforce API-Football v3 as the sole provider and pin 140 (La Liga) & 542 (Iraq)
ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS allowed_league_ids integer[] NOT NULL DEFAULT ARRAY[
    140, 542,
    39, 40, 41, 42, 45,
    141, 135, 136, 78, 79, 61, 62, 2, 3, 848, 88, 94, 179, 144, 203,
    307, 305, 301, 233, 200,
    98, 292, 169, 17,
    71, 72, 253, 239
  ]::integer[];

ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS active_regions text[] NOT NULL DEFAULT ARRAY[
    'middle_east', 'asia', 'europe', 'england', 'brazil', 'usa', 'colombia'
  ]::text[];

UPDATE public.sportsbook_settings
SET
  provider_primary = 'api_football',
  allowed_league_ids = (
    SELECT ARRAY(
      SELECT DISTINCT x
      FROM unnest(coalesce(allowed_league_ids, ARRAY[]::integer[]) || ARRAY[140, 542]::integer[]) AS x
      ORDER BY x
    )
  ),
  active_regions = CASE
    WHEN coalesce(array_length(active_regions, 1), 0) = 0
      THEN ARRAY['middle_east', 'asia', 'europe', 'england', 'brazil', 'usa', 'colombia']::text[]
    ELSE active_regions
  END
WHERE id = 'default';

-- Lock provider_primary constraint to 'api_football' only
ALTER TABLE IF EXISTS public.sportsbook_settings
  DROP CONSTRAINT IF EXISTS sportsbook_settings_provider_primary_check;

ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD CONSTRAINT sportsbook_settings_provider_primary_check
  CHECK (provider_primary = 'api_football');

-- Clear any legacy provider secrets rows & restrict provider_type to 'api_football' only
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'sportsbook_provider_secrets'
  ) THEN
    DELETE FROM public.sportsbook_provider_secrets
    WHERE provider_type IS DISTINCT FROM 'api_football';

    UPDATE public.sportsbook_provider_secrets
    SET
      sports_api_key = '',
      live_api_key = '',
      sports_base_url = 'https://v3.football.api-sports.io',
      live_base_url = 'https://v3.football.api-sports.io'
    WHERE true;

    ALTER TABLE public.sportsbook_provider_secrets
      DROP CONSTRAINT IF EXISTS sportsbook_provider_secrets_provider_type_check;

    ALTER TABLE public.sportsbook_provider_secrets
      ADD CONSTRAINT sportsbook_provider_secrets_provider_type_check
      CHECK (provider_type = 'api_football');
  END IF;
END;
$$;

-- 5. Refresh PostgREST schema cache
NOTIFY pgrst, 'reload schema';
COMMIT;
