-- ============================================================================
-- NovaKeno Sportsbook V4 — Server-Side Provider Secrets & Daily Payout Limits
-- Safe, idempotent, preserves ALL existing Keno/wallet/auth/admin tables.
-- ============================================================================
BEGIN;

-- 1. Add max_daily_payout_iqd and provider_mode cleanly to sportsbook_settings
ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS max_daily_payout_iqd bigint NOT NULL DEFAULT 25000000;

ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS provider_mode text NOT NULL DEFAULT 'live'
  CHECK (provider_mode IN ('demo', 'live'));

-- 2. Dedicated server-only provider secrets table (NO client access ever)
CREATE TABLE IF NOT EXISTS public.sportsbook_provider_secrets (
  id                  text PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  provider_type       text NOT NULL DEFAULT 'espn_public'
                      CHECK (provider_type IN ('auto', 'espn_public', 'api_football', 'the_odds_api', 'football_data_org', 'custom')),
  sports_api_key      text NOT NULL DEFAULT '',
  live_api_key        text NOT NULL DEFAULT '',
  sports_base_url     text NOT NULL DEFAULT '',
  live_base_url       text NOT NULL DEFAULT '',
  updated_by          uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at          timestamptz NOT NULL DEFAULT now()
);

-- Strict zero-trust lockdown: ONLY service_role (Edge Function) may read/write keys
ALTER TABLE public.sportsbook_provider_secrets ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sportsbook_provider_secrets FROM PUBLIC, anon, authenticated;

-- 3. Extend sportsbook_public_config response cleanly (NEVER leaks keys!)
CREATE OR REPLACE FUNCTION public.sportsbook_get_public_config()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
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
      'real_money_enabled', true,
      'maintenance_mode', false,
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

-- 4. Booking Codes table (shareable slip codes like video "OHOL4")
CREATE TABLE IF NOT EXISTS public.sportsbook_booking_codes (
  code         text PRIMARY KEY CHECK (char_length(code) BETWEEN 4 AND 12),
  created_by   uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  selections   jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  expires_at   timestamptz NOT NULL DEFAULT (now() + interval '7 days')
);

ALTER TABLE public.sportsbook_booking_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.sportsbook_booking_codes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.sportsbook_booking_codes TO authenticated;

DROP POLICY IF EXISTS sb_booking_select ON public.sportsbook_booking_codes;
CREATE POLICY sb_booking_select ON public.sportsbook_booking_codes
  FOR SELECT TO authenticated
  USING (expires_at > now());

DROP POLICY IF EXISTS sb_booking_insert ON public.sportsbook_booking_codes;
CREATE POLICY sb_booking_insert ON public.sportsbook_booking_codes
  FOR INSERT TO authenticated
  WITH CHECK (created_by = auth.uid());

-- 5. Daily payout tracking helper (enforced server-side before settlement credit)
CREATE OR REPLACE FUNCTION public.sportsbook_user_daily_payout(p_user_id uuid)
RETURNS bigint
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(SUM(payout), 0)::bigint
  FROM public.sportsbook_bets
  WHERE user_id = p_user_id
    AND wallet_mode = 'REAL'
    AND status IN ('WON', 'WIN')
    AND settled_at >= date_trunc('day', now());
$$;

REVOKE ALL ON FUNCTION public.sportsbook_user_daily_payout(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_user_daily_payout(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
