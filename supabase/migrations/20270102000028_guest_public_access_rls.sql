-- ============================================================================
-- NovaKeno: Guest-First Public Read Access & Strict Anon Lockdown
-- ============================================================================
-- Guarantees:
--   1. Guests (anon) can ONLY read:
--        - public.config row id = 'live_settings' (read-only)
--        - safe public columns of public.rounds (round_number, drawn_numbers,
--          status, boost_multiplier, opens_at, closes_at, draw_started_at,
--          settled_at, created_at, updated_at) — never total_pool,
--          total_bets_count, total_payout, rng_seed_hash, or created_by
--        - public.get_server_time() (for synchronized live countdown)
--   2. Guests (anon) have ZERO access to wallets, ledger, bets,
--      user_round_stats, deposits, withdrawals, promo_codes,
--      promo_redemptions, notifications, profiles, user_roles,
--      support_chats, support_messages, integration_settings,
--      reconciliation_runs, payment_methods, or admin/money RPCs.
--   3. All writes and money/account/admin RPCs reject unauthenticated calls.
-- ============================================================================

-- 1. Enforce read-only public access on public.rounds (safe columns only for anon)
ALTER TABLE public.rounds ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.rounds FROM PUBLIC, anon;
GRANT SELECT (
  round_number,
  drawn_numbers,
  status,
  boost_multiplier,
  opens_at,
  closes_at,
  draw_started_at,
  settled_at,
  created_at,
  updated_at
) ON TABLE public.rounds TO anon;
GRANT SELECT ON TABLE public.rounds TO authenticated;

DROP POLICY IF EXISTS rounds_select ON public.rounds;
CREATE POLICY rounds_select ON public.rounds
  FOR SELECT TO anon, authenticated
  USING (true);

-- 2. Re-affirm read-only public config (live_settings row only)
ALTER TABLE public.config ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE public.config FROM PUBLIC, anon;
GRANT SELECT ON TABLE public.config TO anon, authenticated;

DROP POLICY IF EXISTS config_select_public ON public.config;
CREATE POLICY config_select_public ON public.config
  FOR SELECT TO anon, authenticated
  USING (id = 'live_settings');

-- 3. Explicit defense-in-depth revoke of ALL privileges from anon on private/money/admin tables
DO $$
DECLARE
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY ARRAY[
    'wallets',
    'ledger',
    'bets',
    'user_round_stats',
    'deposits',
    'withdrawals',
    'promo_codes',
    'promo_redemptions',
    'notifications',
    'profiles',
    'user_roles',
    'support_chats',
    'support_messages',
    'integration_settings',
    'reconciliation_runs',
    'payment_methods',
    'deleted_users',
    'tier_surprise_claims'
  ] LOOP
    IF to_regclass('public.' || v_tbl) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', v_tbl);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon', v_tbl);
    END IF;
  END LOOP;
END;
$$;

-- 4. Explicit defense-in-depth revoke of EXECUTE from PUBLIC, anon on all money/account/admin RPCs
DO $$
DECLARE
  r record;
  v_protected text[] := ARRAY[
    'place_bet',
    'cancel_bet',
    'settle_round',
    'ensure_round_synced',
    'request_deposit',
    'approve_deposit',
    'reject_deposit',
    'request_withdraw',
    'approve_withdraw',
    'reject_withdraw',
    'apply_promo',
    'admin_adjust_balance',
    'verify_user_balance',
    'check_all_wallet_mismatches',
    'admin_set_maintenance_controls',
    'admin_upsert_role',
    'get_user_tier_vault',
    'claim_tier_surprise',
    'get_user_unified_transactions',
    'sportsbook_place_bet',
    'sportsbook_settle_bet',
    'sportsbook_admin_update_settings',
    'sportsbook_admin_set_market_state',
    'sportsbook_get_user_bets',
    'sportsbook_admin_get_monitoring',
    'casino_admin_update_settings',
    'casino_play_round',
    'casino_mines_start',
    'casino_mines_pick',
    'casino_mines_cashout',
    'casino_get_history',
    'casino_golden_catch_spin',
    'casino_golden_catch_history',
    'casino_nova_catch_spin',
    'casino_nova_catch_history',
    'casino_admin_get_analytics',
    'heartbeat_presence',
    'admin_pro_get_live_overview',
    'admin_pro_get_user_registrations',
    'admin_pro_get_user_profits'
  ];
BEGIN
  FOR r IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname = ANY(v_protected)
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', r.sig);
  END LOOP;
END;
$$;

-- 5. Keep synchronized server clock available to guests (returns timestamp only)
DO $$
BEGIN
  IF to_regprocedure('public.get_server_time()') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION public.get_server_time() TO anon, authenticated, service_role;
  END IF;
END;
$$;
