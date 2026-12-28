-- ============================================================================
-- Migration #19: API-Football v3 Regions & Validated Allowed League IDs
-- Target: Supabase Dashboard -> SQL Editor -> New Query -> Run
-- Safe & idempotent: preserves all existing users, wallets, Keno & sportsbook data.
-- NO API keys are ever stored in this migration or public tables.
-- ============================================================================
BEGIN;

-- 1. Extend sportsbook_settings with region & validated API-Football league ID filters
ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS allowed_league_ids integer[] NOT NULL DEFAULT ARRAY[
    39, 40, 41, 42, 45,
    140, 141, 135, 136, 78, 79, 61, 62, 2, 3, 848, 88, 94, 179, 144, 203,
    542, 307, 305, 301, 233, 200,
    98, 292, 169, 17,
    71, 72, 253, 239
  ]::integer[];

ALTER TABLE IF EXISTS public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS active_regions text[] NOT NULL DEFAULT ARRAY[
    'middle_east', 'asia', 'europe', 'england', 'brazil', 'usa', 'colombia'
  ]::text[];

UPDATE public.sportsbook_settings
SET provider_primary = 'api_football'
WHERE id = 'default' AND (provider_primary IS NULL OR provider_primary IN ('espn_public', 'oddsrelay'));

-- 2. Extend public non-secret config RPC to return allowed_league_ids & active_regions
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
      'real_money_enabled', true,
      'maintenance_mode', false,
      'provider_primary', 'api_football',
      'provider_mode', 'live',
      'active_regions', ARRAY['middle_east', 'asia', 'europe', 'england', 'brazil', 'usa', 'colombia'],
      'allowed_league_ids', ARRAY[39,40,41,42,45,140,141,135,136,78,79,61,62,2,3,848,88,94,179,144,203,542,307,305,301,233,200,98,292,169,17,71,72,253,239],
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
    'live_enabled', coalesce(v_cfg.live_enabled, true),
    'upcoming_enabled', coalesce(v_cfg.upcoming_enabled, true),
    'refresh_interval_seconds', coalesce(v_cfg.refresh_interval_seconds, 20),
    'featured_match_ids', coalesce(v_cfg.featured_match_ids, '{}'::text[]),
    'disabled_sports', v_cfg.disabled_sports,
    'disabled_countries', v_cfg.disabled_countries,
    'disabled_leagues', v_cfg.disabled_leagues,
    'disabled_matches', v_cfg.disabled_matches,
    'disabled_markets', v_cfg.disabled_markets,
    'active_regions', coalesce(v_cfg.active_regions, ARRAY['middle_east','asia','europe','england','brazil','usa','colombia']::text[]),
    'allowed_league_ids', coalesce(v_cfg.allowed_league_ids, '{}'::integer[]),
    'provider_primary', coalesce(v_cfg.provider_primary, 'api_football'),
    'provider_mode', CASE WHEN v_is_pro THEN v_cfg.provider_mode ELSE 'live' END,
    'updated_at', v_cfg.updated_at
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sportsbook_get_public_config() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sportsbook_get_public_config() TO anon, authenticated;

-- 3. Extend sportsbook_admin_update_settings RPC to persist active_regions & allowed_league_ids
CREATE OR REPLACE FUNCTION public.sportsbook_admin_update_settings(p_patch jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid       uuid := auth.uid();
  v_cur       public.sportsbook_settings%ROWTYPE;
  v_cfg       public.sportsbook_settings%ROWTYPE;
  v_min_stake bigint;
  v_max_stake bigint;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' THEN
    RAISE EXCEPTION 'INVALID_SETTINGS_PATCH';
  END IF;

  SELECT * INTO v_cur FROM public.sportsbook_settings WHERE id = 'default' FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.sportsbook_settings (id) VALUES ('default') RETURNING * INTO v_cur;
  END IF;

  v_min_stake := CASE WHEN p_patch ? 'min_stake_iqd' THEN greatest(100, least(1000000, (p_patch->>'min_stake_iqd')::bigint)) ELSE v_cur.min_stake_iqd END;
  v_max_stake := CASE WHEN p_patch ? 'max_stake_iqd' THEN greatest(1000, least(100000000, (p_patch->>'max_stake_iqd')::bigint)) ELSE v_cur.max_stake_iqd END;
  IF v_max_stake < v_min_stake THEN
    RAISE EXCEPTION 'INVALID_STAKE_BOUNDS';
  END IF;

  UPDATE public.sportsbook_settings SET
    enabled                   = coalesce((p_patch->>'enabled')::boolean, enabled),
    visible_to_users          = coalesce((p_patch->>'visible_to_users')::boolean, visible_to_users),
    real_money_enabled        = coalesce((p_patch->>'real_money_enabled')::boolean, real_money_enabled),
    maintenance_mode          = coalesce((p_patch->>'maintenance_mode')::boolean, maintenance_mode),
    maintenance_note          = CASE WHEN p_patch ? 'maintenance_note' THEN left(coalesce(p_patch->>'maintenance_note', ''), 240) ELSE maintenance_note END,
    provider_mode             = CASE WHEN p_patch->>'provider_mode' IN ('live', 'demo') THEN p_patch->>'provider_mode' ELSE provider_mode END,
    house_margin_pct          = CASE WHEN p_patch ? 'house_margin_pct' THEN greatest(2.00, least(30.00, (p_patch->>'house_margin_pct')::numeric)) ELSE house_margin_pct END,
    combo_correlation_penalty = CASE WHEN p_patch ? 'combo_correlation_penalty' THEN greatest(0.50, least(1.00, (p_patch->>'combo_correlation_penalty')::numeric)) ELSE combo_correlation_penalty END,
    max_combo_odds            = CASE WHEN p_patch ? 'max_combo_odds' THEN greatest(5.00, least(5000.00, (p_patch->>'max_combo_odds')::numeric)) ELSE max_combo_odds END,
    min_stake_iqd             = v_min_stake,
    max_stake_iqd             = v_max_stake,
    max_payout_iqd            = CASE WHEN p_patch ? 'max_payout_iqd' THEN greatest(10000, least(1000000000, (p_patch->>'max_payout_iqd')::bigint)) ELSE max_payout_iqd END,
    max_daily_payout_iqd      = CASE WHEN p_patch ? 'max_daily_payout_iqd' THEN greatest(10000, least(5000000000, (p_patch->>'max_daily_payout_iqd')::bigint)) ELSE max_daily_payout_iqd END,
    max_open_bets_per_user    = CASE WHEN p_patch ? 'max_open_bets_per_user' THEN greatest(1, least(200, (p_patch->>'max_open_bets_per_user')::integer)) ELSE max_open_bets_per_user END,
    odds_format               = CASE WHEN p_patch->>'odds_format' IN ('decimal', 'american', 'fractional') THEN p_patch->>'odds_format' ELSE odds_format END,
    accept_policy             = CASE WHEN p_patch->>'accept_policy' IN ('ask', 'higher_only', 'any') THEN p_patch->>'accept_policy' ELSE accept_policy END,
    auto_suspend_on_goal      = coalesce((p_patch->>'auto_suspend_on_goal')::boolean, auto_suspend_on_goal),
    auto_suspend_on_var       = coalesce((p_patch->>'auto_suspend_on_var')::boolean, auto_suspend_on_var),
    auto_suspend_on_red       = coalesce((p_patch->>'auto_suspend_on_red')::boolean, auto_suspend_on_red),
    auto_suspend_on_penalty   = coalesce((p_patch->>'auto_suspend_on_penalty')::boolean, auto_suspend_on_penalty),
    suspend_cooldown_seconds  = CASE WHEN p_patch ? 'suspend_cooldown_seconds' THEN greatest(10, least(300, (p_patch->>'suspend_cooldown_seconds')::integer)) ELSE suspend_cooldown_seconds END,
    stale_feed_seconds        = CASE WHEN p_patch ? 'stale_feed_seconds' THEN greatest(15, least(600, (p_patch->>'stale_feed_seconds')::integer)) ELSE stale_feed_seconds END,
    live_enabled              = coalesce((p_patch->>'live_enabled')::boolean, live_enabled),
    upcoming_enabled          = coalesce((p_patch->>'upcoming_enabled')::boolean, upcoming_enabled),
    refresh_interval_seconds  = CASE WHEN p_patch ? 'refresh_interval_seconds' THEN greatest(5, least(300, (p_patch->>'refresh_interval_seconds')::integer)) ELSE refresh_interval_seconds END,
    featured_match_ids        = CASE WHEN jsonb_typeof(p_patch->'featured_match_ids') = 'array' THEN ARRAY(SELECT trim(x) FROM jsonb_array_elements_text(p_patch->'featured_match_ids') x WHERE trim(x) <> '') ELSE featured_match_ids END,
    disabled_sports           = CASE WHEN jsonb_typeof(p_patch->'disabled_sports') = 'array' THEN ARRAY(SELECT lower(trim(x)) FROM jsonb_array_elements_text(p_patch->'disabled_sports') x WHERE trim(x) <> '') ELSE disabled_sports END,
    disabled_countries        = CASE WHEN jsonb_typeof(p_patch->'disabled_countries') = 'array' THEN ARRAY(SELECT trim(x) FROM jsonb_array_elements_text(p_patch->'disabled_countries') x WHERE trim(x) <> '') ELSE disabled_countries END,
    disabled_leagues          = CASE WHEN jsonb_typeof(p_patch->'disabled_leagues') = 'array' THEN ARRAY(SELECT trim(x) FROM jsonb_array_elements_text(p_patch->'disabled_leagues') x WHERE trim(x) <> '') ELSE disabled_leagues END,
    disabled_matches          = CASE WHEN jsonb_typeof(p_patch->'disabled_matches') = 'array' THEN ARRAY(SELECT trim(x) FROM jsonb_array_elements_text(p_patch->'disabled_matches') x WHERE trim(x) <> '') ELSE disabled_matches END,
    disabled_markets          = CASE WHEN jsonb_typeof(p_patch->'disabled_markets') = 'array' THEN ARRAY(SELECT upper(trim(x)) FROM jsonb_array_elements_text(p_patch->'disabled_markets') x WHERE trim(x) <> '') ELSE disabled_markets END,
    active_regions            = CASE WHEN jsonb_typeof(p_patch->'active_regions') = 'array' THEN ARRAY(SELECT lower(trim(x)) FROM jsonb_array_elements_text(p_patch->'active_regions') x WHERE lower(trim(x)) IN ('middle_east','asia','europe','england','brazil','usa','colombia')) ELSE active_regions END,
    allowed_league_ids        = CASE WHEN jsonb_typeof(p_patch->'allowed_league_ids') = 'array' THEN ARRAY(SELECT (trim(x))::integer FROM jsonb_array_elements_text(p_patch->'allowed_league_ids') x WHERE trim(x) ~ '^\d+$' AND (trim(x))::integer > 0) ELSE allowed_league_ids END,
    updated_by                = v_uid
  WHERE id = 'default'
  RETURNING * INTO v_cfg;

  RETURN to_jsonb(v_cfg);
END;
$$;

REVOKE ALL ON FUNCTION public.sportsbook_admin_update_settings(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_admin_update_settings(jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
