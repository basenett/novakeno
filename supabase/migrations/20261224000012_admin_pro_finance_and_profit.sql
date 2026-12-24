-- ============================================================================
-- Migration #12: Admin Pro Finance Overview (2 Balance Boxes + Normal Admin
--                User Breakdown) & Site / Normal Admin Profit Analytics
-- ============================================================================
-- Run this in Supabase SQL Editor. Idempotent and strictly Pro-Admin gated.
-- ============================================================================

-- Index to keep settled-bet profit analytics fast across Day / 7d / 30d / All-Time
CREATE INDEX IF NOT EXISTS idx_bets_settled_profit_scan
  ON public.bets (coalesce(settled_at, created_at) DESC, user_id)
  WHERE status IN ('WIN', 'LOST', 'SETTLED');

-- ----------------------------------------------------------------------------
-- 1) Pro-Admin RPC: Finance Overview (2 Balance Boxes + Every Normal Admin's
--    Created Users & Their Live Wallet Balances)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_finance_overview()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_normal_admins_count integer := 0;
  v_normal_admins_active_count integer := 0;
  v_normal_admins_limit_total bigint := 0;
  v_normal_admins_wallet_total bigint := 0;
  v_normal_admins_users_count integer := 0;
  v_normal_admins_users_balance_total bigint := 0;
  v_direct_players_count integer := 0;
  v_direct_players_balance_total bigint := 0;
  v_normal_admins_json jsonb := '[]'::jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  -- Aggregate Normal Admins limits & own wallets
  SELECT
    count(*)::integer,
    count(*) FILTER (WHERE NOT coalesce(ur.disabled, false))::integer,
    coalesce(sum(coalesce(ur.admin_balance, 0)), 0)::bigint,
    coalesce(sum(coalesce(w.balance, 0)), 0)::bigint
  INTO
    v_normal_admins_count,
    v_normal_admins_active_count,
    v_normal_admins_limit_total,
    v_normal_admins_wallet_total
  FROM public.user_roles ur
  LEFT JOIN public.wallets w ON w.user_id = ur.user_id
  WHERE ur.admin_tier = 'normal';

  -- Aggregate Normal Admins' created players (role = 'player', created_by_uid is a normal admin)
  SELECT
    count(*)::integer,
    coalesce(sum(coalesce(w.balance, 0)), 0)::bigint
  INTO
    v_normal_admins_users_count,
    v_normal_admins_users_balance_total
  FROM public.profiles p
  LEFT JOIN public.wallets w ON w.user_id = p.id
  WHERE p.role = 'player'
    AND p.created_by_uid IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = p.created_by_uid
        AND ur.admin_tier = 'normal'
    );

  -- Aggregate Direct Platform Players (role = 'player', NOT created by a normal admin, NOT an admin themselves)
  SELECT
    count(*)::integer,
    coalesce(sum(coalesce(w.balance, 0)), 0)::bigint
  INTO
    v_direct_players_count,
    v_direct_players_balance_total
  FROM public.profiles p
  LEFT JOIN public.wallets w ON w.user_id = p.id
  WHERE p.role = 'player'
    AND NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur_self
      WHERE ur_self.user_id = p.id
    )
    AND (
      p.created_by_uid IS NULL
      OR NOT EXISTS (
        SELECT 1
        FROM public.user_roles ur_creator
        WHERE ur_creator.user_id = p.created_by_uid
          AND ur_creator.admin_tier = 'normal'
      )
    );

  -- Detailed breakdown for each Normal Admin + all users they created with live balances
  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'uid', ur.user_id,
        'email', coalesce(ur.email, p_admin.email, ''),
        'display_name', coalesce(nullif(ur.display_name, ''), p_admin.display_name, ur.username, ur.email, 'Normal Admin'),
        'username', coalesce(ur.username, p_admin.username),
        'admin_balance', coalesce(ur.admin_balance, 0)::bigint,
        'own_wallet_balance', coalesce(w_admin.balance, 0)::bigint,
        'disabled', coalesce(ur.disabled, false),
        'created_at', ur.created_at,
        'users_count', coalesce(cu.users_count, 0),
        'users_balance_total', coalesce(cu.users_balance_total, 0)::bigint,
        'total_pool_iqd', (coalesce(ur.admin_balance, 0) + coalesce(cu.users_balance_total, 0))::bigint,
        'users', coalesce(cu.users_list, '[]'::jsonb)
      )
      ORDER BY coalesce(ur.disabled, false) ASC, ur.created_at DESC
    ),
    '[]'::jsonb
  )
  INTO v_normal_admins_json
  FROM public.user_roles ur
  LEFT JOIN public.profiles p_admin ON p_admin.id = ur.user_id
  LEFT JOIN public.wallets w_admin ON w_admin.user_id = ur.user_id
  LEFT JOIN LATERAL (
    SELECT
      count(*)::integer AS users_count,
      coalesce(sum(coalesce(w_u.balance, 0)), 0)::bigint AS users_balance_total,
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'user_id', p_u.id,
            'display_name', coalesce(p_u.display_name, 'Player'),
            'username', p_u.username,
            'email', coalesce(p_u.email, ''),
            'status', coalesce(p_u.status, 'active'),
            'balance', coalesce(w_u.balance, 0)::bigint,
            'games_played', coalesce(p_u.games_played, 0)::bigint,
            'total_wagered', coalesce(p_u.total_wagered, 0)::bigint,
            'total_won', coalesce(p_u.total_won, 0)::bigint,
            'created_at', p_u.created_at
          )
          ORDER BY coalesce(w_u.balance, 0) DESC, p_u.created_at DESC
        ),
        '[]'::jsonb
      ) AS users_list
    FROM public.profiles p_u
    LEFT JOIN public.wallets w_u ON w_u.user_id = p_u.id
    WHERE p_u.created_by_uid = ur.user_id
      AND p_u.role = 'player'
      AND p_u.id <> ur.user_id
  ) cu ON true
  WHERE ur.admin_tier = 'normal';

  RETURN jsonb_build_object(
    'normal_admins_count', v_normal_admins_count,
    'normal_admins_active_count', v_normal_admins_active_count,
    'normal_admins_limit_total', v_normal_admins_limit_total,
    'normal_admins_wallet_total', v_normal_admins_wallet_total,
    'normal_admins_users_count', v_normal_admins_users_count,
    'normal_admins_users_balance_total', v_normal_admins_users_balance_total,
    'normal_admins_combined_total', (v_normal_admins_limit_total + v_normal_admins_users_balance_total)::bigint,
    'direct_players_count', v_direct_players_count,
    'direct_players_balance_total', v_direct_players_balance_total,
    'all_players_balance_total', (v_direct_players_balance_total + v_normal_admins_users_balance_total)::bigint,
    'grand_total_iqd', (v_normal_admins_limit_total + v_direct_players_balance_total + v_normal_admins_users_balance_total)::bigint,
    'normal_admins', v_normal_admins_json,
    'generated_at', now()
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_finance_overview() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_finance_overview() TO authenticated;

-- ----------------------------------------------------------------------------
-- 2) Pro-Admin RPC: Site-Wide & Per-Normal-Admin Profit Analytics
--    (Day / Week 7d / Month 30d / All-Time + Profit Margin %)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.admin_get_profit_analytics()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid         uuid := auth.uid();
  v_now         timestamptz := now();
  v_day_start   timestamptz := date_trunc('day', v_now);
  v_week_start  timestamptz := v_now - interval '7 days';
  v_month_start timestamptz := v_now - interval '30 days';
  v_site        jsonb;
  v_direct      jsonb;
  v_na_total    jsonb;
  v_na_rows     jsonb;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN_PRO_ADMIN_ONLY';
  END IF;

  WITH normal_admins AS (
    SELECT
      ur.user_id,
      coalesce(ur.email, p.email, '') AS email,
      coalesce(nullif(ur.display_name, ''), p.display_name, ur.username, ur.email, 'Normal Admin') AS display_name,
      coalesce(ur.username, p.username) AS username,
      coalesce(ur.admin_balance, 0)::bigint AS admin_balance,
      coalesce(ur.disabled, false) AS disabled,
      ur.created_at
    FROM public.user_roles ur
    LEFT JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.admin_tier = 'normal'
  ),
  na_user_stats AS (
    SELECT
      p.created_by_uid AS admin_uid,
      count(*)::integer AS users_count,
      coalesce(sum(coalesce(w.balance, 0)), 0)::bigint AS users_balance_total
    FROM public.profiles p
    LEFT JOIN public.wallets w ON w.user_id = p.id
    WHERE p.role = 'player'
      AND p.created_by_uid IN (SELECT user_id FROM normal_admins)
      AND p.id <> p.created_by_uid
    GROUP BY p.created_by_uid
  ),
  settled_bets AS (
    SELECT
      b.round_number,
      b.stake::numeric AS stake,
      b.payout::numeric AS payout,
      coalesce(b.settled_at, b.created_at) AS ts,
      CASE
        WHEN p.role = 'player' AND p.created_by_uid IN (SELECT user_id FROM normal_admins) AND p.id <> p.created_by_uid
          THEN p.created_by_uid
        ELSE NULL
      END AS owner_normal_admin_uid
    FROM public.bets b
    LEFT JOIN public.profiles p ON p.id = b.user_id
    WHERE b.status IN ('WIN', 'LOST', 'SETTLED')
  ),
  site_agg AS (
    SELECT
      jsonb_build_object(
        'day', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE ts >= v_day_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE ts >= v_day_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE ts >= v_day_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_day_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE ts >= v_day_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE ts >= v_day_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_day_start), 0)) * 100.0) / sum(stake) FILTER (WHERE ts >= v_day_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE ts >= v_day_start),
          'rounds_count', count(DISTINCT round_number) FILTER (WHERE ts >= v_day_start)
        ),
        'week', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE ts >= v_week_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE ts >= v_week_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE ts >= v_week_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_week_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE ts >= v_week_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE ts >= v_week_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_week_start), 0)) * 100.0) / sum(stake) FILTER (WHERE ts >= v_week_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE ts >= v_week_start),
          'rounds_count', count(DISTINCT round_number) FILTER (WHERE ts >= v_week_start)
        ),
        'month', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE ts >= v_month_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE ts >= v_month_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE ts >= v_month_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_month_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE ts >= v_month_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE ts >= v_month_start), 0) - coalesce(sum(payout) FILTER (WHERE ts >= v_month_start), 0)) * 100.0) / sum(stake) FILTER (WHERE ts >= v_month_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE ts >= v_month_start),
          'rounds_count', count(DISTINCT round_number) FILTER (WHERE ts >= v_month_start)
        ),
        'all', jsonb_build_object(
          'stakes', coalesce(sum(stake), 0)::bigint,
          'payouts', coalesce(sum(payout), 0)::bigint,
          'profit', (coalesce(sum(stake), 0) - coalesce(sum(payout), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake), 0) > 0
            THEN round(((coalesce(sum(stake), 0) - coalesce(sum(payout), 0)) * 100.0) / sum(stake), 2)
            ELSE NULL END,
          'bets_count', count(*),
          'rounds_count', count(DISTINCT round_number)
        )
      ) AS site_json,
      jsonb_build_object(
        'day', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_day_start)
        ),
        'week', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_week_start)
        ),
        'month', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NULL AND ts >= v_month_start)
        ),
        'all', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NULL), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NULL), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NULL)
        )
      ) AS direct_json,
      jsonb_build_object(
        'day', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_day_start)
        ),
        'week', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_week_start)
        ),
        'month', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NOT NULL AND ts >= v_month_start)
        ),
        'all', jsonb_build_object(
          'stakes', coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 0)::bigint,
          'payouts', coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 0)::bigint,
          'profit', (coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 0))::bigint,
          'profit_rate', CASE WHEN coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 0) > 0
            THEN round(((coalesce(sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 0) - coalesce(sum(payout) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 0)) * 100.0) / sum(stake) FILTER (WHERE owner_normal_admin_uid IS NOT NULL), 2)
            ELSE NULL END,
          'bets_count', count(*) FILTER (WHERE owner_normal_admin_uid IS NOT NULL)
        )
      ) AS na_total_json
    FROM settled_bets
  ),
  per_na_bets AS (
    SELECT
      owner_normal_admin_uid AS admin_uid,
      coalesce(sum(stake) FILTER (WHERE ts >= v_day_start), 0)::bigint AS day_stakes,
      coalesce(sum(payout) FILTER (WHERE ts >= v_day_start), 0)::bigint AS day_payouts,
      count(*) FILTER (WHERE ts >= v_day_start) AS day_bets,
      coalesce(sum(stake) FILTER (WHERE ts >= v_week_start), 0)::bigint AS week_stakes,
      coalesce(sum(payout) FILTER (WHERE ts >= v_week_start), 0)::bigint AS week_payouts,
      count(*) FILTER (WHERE ts >= v_week_start) AS week_bets,
      coalesce(sum(stake) FILTER (WHERE ts >= v_month_start), 0)::bigint AS month_stakes,
      coalesce(sum(payout) FILTER (WHERE ts >= v_month_start), 0)::bigint AS month_payouts,
      count(*) FILTER (WHERE ts >= v_month_start) AS month_bets,
      coalesce(sum(stake), 0)::bigint AS all_stakes,
      coalesce(sum(payout), 0)::bigint AS all_payouts,
      count(*) AS all_bets
    FROM settled_bets
    WHERE owner_normal_admin_uid IS NOT NULL
    GROUP BY owner_normal_admin_uid
  ),
  na_list AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'uid', na.user_id,
          'email', na.email,
          'display_name', na.display_name,
          'username', na.username,
          'admin_balance', na.admin_balance,
          'disabled', na.disabled,
          'users_count', coalesce(us.users_count, 0),
          'users_balance_total', coalesce(us.users_balance_total, 0)::bigint,
          'day', jsonb_build_object(
            'stakes', coalesce(pb.day_stakes, 0),
            'payouts', coalesce(pb.day_payouts, 0),
            'profit', (coalesce(pb.day_stakes, 0) - coalesce(pb.day_payouts, 0)),
            'profit_rate', CASE WHEN coalesce(pb.day_stakes, 0) > 0
              THEN round(((coalesce(pb.day_stakes, 0) - coalesce(pb.day_payouts, 0))::numeric * 100.0) / pb.day_stakes::numeric, 2)
              ELSE NULL END,
            'bets_count', coalesce(pb.day_bets, 0)
          ),
          'week', jsonb_build_object(
            'stakes', coalesce(pb.week_stakes, 0),
            'payouts', coalesce(pb.week_payouts, 0),
            'profit', (coalesce(pb.week_stakes, 0) - coalesce(pb.week_payouts, 0)),
            'profit_rate', CASE WHEN coalesce(pb.week_stakes, 0) > 0
              THEN round(((coalesce(pb.week_stakes, 0) - coalesce(pb.week_payouts, 0))::numeric * 100.0) / pb.week_stakes::numeric, 2)
              ELSE NULL END,
            'bets_count', coalesce(pb.week_bets, 0)
          ),
          'month', jsonb_build_object(
            'stakes', coalesce(pb.month_stakes, 0),
            'payouts', coalesce(pb.month_payouts, 0),
            'profit', (coalesce(pb.month_stakes, 0) - coalesce(pb.month_payouts, 0)),
            'profit_rate', CASE WHEN coalesce(pb.month_stakes, 0) > 0
              THEN round(((coalesce(pb.month_stakes, 0) - coalesce(pb.month_payouts, 0))::numeric * 100.0) / pb.month_stakes::numeric, 2)
              ELSE NULL END,
            'bets_count', coalesce(pb.month_bets, 0)
          ),
          'all', jsonb_build_object(
            'stakes', coalesce(pb.all_stakes, 0),
            'payouts', coalesce(pb.all_payouts, 0),
            'profit', (coalesce(pb.all_stakes, 0) - coalesce(pb.all_payouts, 0)),
            'profit_rate', CASE WHEN coalesce(pb.all_stakes, 0) > 0
              THEN round(((coalesce(pb.all_stakes, 0) - coalesce(pb.all_payouts, 0))::numeric * 100.0) / pb.all_stakes::numeric, 2)
              ELSE NULL END,
            'bets_count', coalesce(pb.all_bets, 0)
          )
        )
        ORDER BY (coalesce(pb.month_stakes, 0) - coalesce(pb.month_payouts, 0)) DESC, na.created_at DESC
      ),
      '[]'::jsonb
    ) AS rows_json
    FROM normal_admins na
    LEFT JOIN na_user_stats us ON us.admin_uid = na.user_id
    LEFT JOIN per_na_bets pb ON pb.admin_uid = na.user_id
  )
  SELECT site_agg.site_json, site_agg.direct_json, site_agg.na_total_json, na_list.rows_json
  INTO v_site, v_direct, v_na_total, v_na_rows
  FROM site_agg, na_list;

  RETURN jsonb_build_object(
    'site', v_site,
    'direct_players', v_direct,
    'normal_admins_total', v_na_total,
    'normal_admins', v_na_rows,
    'generated_at', v_now
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_get_profit_analytics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_get_profit_analytics() TO authenticated;

NOTIFY pgrst, 'reload schema';
