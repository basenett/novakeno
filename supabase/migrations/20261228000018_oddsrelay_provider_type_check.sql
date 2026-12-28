-- ============================================================================
-- Migration #18: Allow 'oddsrelay' in sportsbook_provider_secrets.provider_type
-- ============================================================================
DO $$
DECLARE
  con_name text;
BEGIN
  SELECT c.conname INTO con_name
  FROM pg_constraint c
  JOIN pg_class t ON t.oid = c.conrelid
  JOIN pg_namespace n ON n.oid = t.relnamespace
  WHERE n.nspname = 'public'
    AND t.relname = 'sportsbook_provider_secrets'
    AND c.contype = 'c'
    AND pg_get_constraintdef(c.oid) ILIKE '%provider_type%'
  LIMIT 1;

  IF con_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.sportsbook_provider_secrets DROP CONSTRAINT %I', con_name);
  END IF;

  ALTER TABLE public.sportsbook_provider_secrets
    ADD CONSTRAINT sportsbook_provider_secrets_provider_type_check
    CHECK (provider_type IN ('auto', 'espn_public', 'oddsrelay', 'api_football', 'the_odds_api', 'football_data_org', 'custom'));
END $$;
