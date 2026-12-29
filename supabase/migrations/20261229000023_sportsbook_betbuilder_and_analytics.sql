-- ============================================================================
-- NovaKeno Sportsbook — Bet Builder Live Pricing, 24h Booking Codes &
-- Admin Pro Players/Admins Profit-Loss Analytics RPC
-- ============================================================================

-- 1) Ensure all Sportsbook settings columns exist & enable real-money Bet Builder
ALTER TABLE public.sportsbook_settings
  ADD COLUMN IF NOT EXISTS live_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS upcoming_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS refresh_interval_seconds integer NOT NULL DEFAULT 20,
  ADD COLUMN IF NOT EXISTS featured_match_ids text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS disabled_matches text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS disabled_markets text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS bet_builder_real_money_enabled boolean NOT NULL DEFAULT true;

UPDATE public.sportsbook_settings
SET bet_builder_real_money_enabled = true
WHERE bet_builder_real_money_enabled IS DISTINCT FROM true;

-- 2) Ensure booking codes table exists with 24-hour default expiry
CREATE TABLE IF NOT EXISTS public.sportsbook_booking_codes (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  code text UNIQUE NOT NULL,
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  selections jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours')
);

ALTER TABLE public.sportsbook_booking_codes
  ALTER COLUMN expires_at SET DEFAULT (now() + interval '24 hours');

ALTER TABLE public.sportsbook_booking_codes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "booking_codes_read_all" ON public.sportsbook_booking_codes;
CREATE POLICY "booking_codes_read_all"
  ON public.sportsbook_booking_codes FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "booking_codes_insert_auth" ON public.sportsbook_booking_codes;
CREATE POLICY "booking_codes_insert_auth"
  ON public.sportsbook_booking_codes FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- 3) Admin Pro Sportsbook Players & Admins Profit/Loss Analytics RPC
CREATE OR REPLACE FUNCTION public.sportsbook_admin_get_player_analytics(p_limit integer DEFAULT 300)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_lim integer := greatest(20, least(1000, coalesce(p_limit, 300)));
  v_summary jsonb;
  v_users jsonb;
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  WITH recent_bets AS (
    SELECT
      b.id,
      b.user_id,
      b.bet_code,
      upper(coalesce(b.wallet_mode, 'REAL')) AS wallet_mode,
      b.bet_type,
      coalesce(b.stake, 0)::bigint AS stake,
      coalesce(b.combined_odds, 1)::numeric AS combined_odds,
      coalesce(b.potential_payout, 0)::bigint AS potential_payout,
      coalesce(b.payout, 0)::bigint AS payout,
      coalesce(b.currency, 'IQD') AS currency,
      upper(coalesce(b.status, 'OPEN')) AS status,
      b.created_at,
      b.settled_at,
      CASE
        WHEN public.is_pro_admin(b.user_id) THEN 'PRO_ADMIN'
        WHEN public.is_normal_admin(b.user_id) THEN 'ADMIN'
        ELSE 'PLAYER'
      END AS role_tag,
      coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'match_id', s.match_id,
          'home_name', s.home_name,
          'away_name', s.away_name,
          'market_key', s.market_key,
          'selection_key', s.selection_key,
          'line', s.line,
          'accepted_odds', s.accepted_odds,
          'result', s.result
        ) ORDER BY s.id ASC)
        FROM public.sportsbook_bet_selections s
        WHERE s.bet_id = b.id
      ), '[]'::jsonb) AS selections
    FROM public.sportsbook_bets b
    WHERE upper(coalesce(b.wallet_mode, 'REAL')) = 'REAL'
    ORDER BY b.created_at DESC
    LIMIT v_lim
  )
  SELECT jsonb_build_object(
    'total_admins_betting', count(DISTINCT user_id) FILTER (WHERE role_tag IN ('PRO_ADMIN', 'ADMIN')),
    'total_players_betting', count(DISTINCT user_id) FILTER (WHERE role_tag = 'PLAYER'),
    'total_users_betting', count(DISTINCT user_id),
    'total_bets', count(*),
    'open_bets', count(*) FILTER (WHERE status IN ('OPEN', 'PENDING')),
    'won_bets', count(*) FILTER (WHERE status IN ('WON', 'WIN')),
    'lost_bets', count(*) FILTER (WHERE status IN ('LOST', 'LOSS')),
    'total_staked', coalesce(sum(stake), 0),
    'open_stake', coalesce(sum(stake) FILTER (WHERE status IN ('OPEN', 'PENDING')), 0),
    'total_payout', coalesce(sum(payout) FILTER (WHERE status NOT IN ('OPEN', 'PENDING')), 0),
    'house_profit', coalesce(sum(stake) FILTER (WHERE status NOT IN ('OPEN', 'PENDING')), 0)
                  - coalesce(sum(payout) FILTER (WHERE status NOT IN ('OPEN', 'PENDING')), 0)
  )
  INTO v_summary
  FROM recent_bets;

  WITH recent_bets AS (
    SELECT
      b.id,
      b.user_id,
      b.bet_code,
      b.bet_type,
      coalesce(b.stake, 0)::bigint AS stake,
      coalesce(b.combined_odds, 1)::numeric AS combined_odds,
      coalesce(b.potential_payout, 0)::bigint AS potential_payout,
      coalesce(b.payout, 0)::bigint AS payout,
      coalesce(b.currency, 'IQD') AS currency,
      upper(coalesce(b.status, 'OPEN')) AS status,
      b.created_at,
      b.settled_at,
      CASE
        WHEN public.is_pro_admin(b.user_id) THEN 'PRO_ADMIN'
        WHEN public.is_normal_admin(b.user_id) THEN 'ADMIN'
        ELSE 'PLAYER'
      END AS role_tag,
      coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'match_id', s.match_id,
          'home_name', s.home_name,
          'away_name', s.away_name,
          'market_key', s.market_key,
          'selection_key', s.selection_key,
          'line', s.line,
          'accepted_odds', s.accepted_odds,
          'result', s.result
        ) ORDER BY s.id ASC)
        FROM public.sportsbook_bet_selections s
        WHERE s.bet_id = b.id
      ), '[]'::jsonb) AS selections
    FROM public.sportsbook_bets b
    WHERE upper(coalesce(b.wallet_mode, 'REAL')) = 'REAL'
    ORDER BY b.created_at DESC
    LIMIT v_lim
  ),
  grouped AS (
    SELECT
      rb.user_id,
      max(rb.role_tag) AS role_tag,
      coalesce(p.display_name, split_part(coalesce(p.email, 'User'), '@', 1)) AS display_name,
      coalesce(p.email, '') AS email,
      count(*) AS total_bets,
      count(*) FILTER (WHERE rb.status IN ('OPEN', 'PENDING')) AS open_bets,
      count(*) FILTER (WHERE rb.status IN ('WON', 'WIN')) AS won_bets,
      count(*) FILTER (WHERE rb.status IN ('LOST', 'LOSS')) AS lost_bets,
      coalesce(sum(rb.stake), 0) AS total_staked,
      coalesce(sum(rb.stake) FILTER (WHERE rb.status IN ('OPEN', 'PENDING')), 0) AS open_stake,
      coalesce(sum(rb.payout) FILTER (WHERE rb.status NOT IN ('OPEN', 'PENDING')), 0) AS total_payout,
      coalesce(sum(rb.payout) FILTER (WHERE rb.status NOT IN ('OPEN', 'PENDING')), 0)
        - coalesce(sum(rb.stake) FILTER (WHERE rb.status NOT IN ('OPEN', 'PENDING')), 0) AS player_profit,
      max(rb.created_at) AS last_bet_at,
      jsonb_agg(jsonb_build_object(
        'id', rb.id,
        'bet_code', rb.bet_code,
        'bet_type', rb.bet_type,
        'stake', rb.stake,
        'combined_odds', rb.combined_odds,
        'potential_payout', rb.potential_payout,
        'payout', rb.payout,
        'currency', rb.currency,
        'status', rb.status,
        'created_at', rb.created_at,
        'selections', rb.selections
      ) ORDER BY rb.created_at DESC) AS bets
    FROM recent_bets rb
    LEFT JOIN public.profiles p ON p.id = rb.user_id
    GROUP BY rb.user_id, p.display_name, p.email
  )
  SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY g.open_bets DESC, g.last_bet_at DESC), '[]'::jsonb)
    INTO v_users
  FROM grouped g;

  RETURN jsonb_build_object(
    'summary', coalesce(v_summary, '{}'::jsonb),
    'users', coalesce(v_users, '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.sportsbook_admin_get_player_analytics(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sportsbook_admin_get_player_analytics(integer) TO authenticated;
