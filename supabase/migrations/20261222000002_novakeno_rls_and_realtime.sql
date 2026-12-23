-- ============================================================================
-- NovaKeno / Nova Bet — Strict RLS, Privilege Hardening & Realtime (Stage 2, Migration 2)
-- ============================================================================
-- Security guarantees:
--   1. RLS enabled & default-deny on EVERY table in public schema
--   2. Direct INSERT/UPDATE/DELETE revoked on all money/game-state tables
--      (wallets, ledger, bets, user_round_stats, deposits, withdrawals,
--       promo_redemptions, rounds, reconciliation_runs) — ONLY SECURITY DEFINER
--      RPCs (Stage 3) and server cron/service_role can mutate them
--   3. SECURITY DEFINER helper functions prevent RLS recursion
--   4. Column-level BEFORE UPDATE trigger on profiles blocks self-escalation
--   5. Telegram bot_token restricted strictly to Pro Admin / service_role
--   6. Minimal Supabase Realtime publication (no admin whole-table fan-out!)
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Non-recursive Role & Account Status Helpers (SECURITY DEFINER)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_pro_admin(p_uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
  SELECT p_uid IS NOT NULL AND (
    EXISTS (
      SELECT 1
      FROM auth.users u
      WHERE u.id = p_uid
        AND lower(coalesce(u.email, '')) = 'rayanitawfiq@gmail.com'
        AND u.email_confirmed_at IS NOT NULL
    )
    OR EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = p_uid
        AND ur.admin_tier = 'pro'
        AND ur.disabled = false
    )
  );
$$;

CREATE OR REPLACE FUNCTION public.is_normal_admin(p_uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p_uid IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = p_uid
      AND ur.admin_tier = 'normal'
      AND ur.disabled = false
  );
$$;

CREATE OR REPLACE FUNCTION public.is_any_admin(p_uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT public.is_pro_admin(p_uid) OR public.is_normal_admin(p_uid);
$$;

CREATE OR REPLACE FUNCTION public.is_active_user(p_uid uuid DEFAULT auth.uid())
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT p_uid IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = p_uid
        AND p.status = 'active'
    )
    AND NOT EXISTS (
      SELECT 1
      FROM public.deleted_users du
      WHERE du.user_id = p_uid
    );
$$;

REVOKE ALL ON FUNCTION public.is_pro_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_normal_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_any_admin(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_user(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_pro_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_normal_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_any_admin(uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.is_active_user(uuid) TO authenticated, service_role;

-- ----------------------------------------------------------------------------
-- 2. Column-level Guard Trigger on public.profiles (prevents privilege escalation)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.tg_profiles_guard_self_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- Allow service_role / postgres internal RPCs and Pro Admins full updates
  IF current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR coalesce(auth.role(), '') = 'service_role'
     OR public.is_pro_admin(auth.uid()) THEN
    RETURN NEW;
  END IF;

  -- Normal Admin may only toggle status of players they created
  IF public.is_normal_admin(auth.uid())
     AND OLD.created_by_uid = auth.uid()
     AND OLD.role = 'player'
     AND NEW.role = 'player' THEN
    IF NEW.id <> OLD.id
       OR NEW.email <> OLD.email
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.display_name <> OLD.display_name
       OR NEW.avatar_url IS DISTINCT FROM OLD.avatar_url
       OR NEW.total_wagered <> OLD.total_wagered
       OR NEW.total_won <> OLD.total_won
       OR NEW.games_played <> OLD.games_played
       OR NEW.games_won <> OLD.games_won
       OR NEW.best_multiplier <> OLD.best_multiplier
       OR NEW.created_by_admin <> OLD.created_by_admin
       OR NEW.created_by_uid IS DISTINCT FROM OLD.created_by_uid
       OR NEW.legacy_firebase_uid IS DISTINCT FROM OLD.legacy_firebase_uid THEN
      RAISE EXCEPTION 'Normal admins may only update status on their created players';
    END IF;
    RETURN NEW;
  END IF;

  -- Regular signed-in user updating own profile: lock all privileged & stat columns
  IF auth.uid() = OLD.id THEN
    IF NEW.id <> OLD.id
       OR NEW.legacy_firebase_uid IS DISTINCT FROM OLD.legacy_firebase_uid
       OR NEW.email <> OLD.email
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.role <> OLD.role
       OR NEW.status <> OLD.status
       OR NEW.total_wagered <> OLD.total_wagered
       OR NEW.total_won <> OLD.total_won
       OR NEW.games_played <> OLD.games_played
       OR NEW.games_won <> OLD.games_won
       OR NEW.best_multiplier <> OLD.best_multiplier
       OR NEW.created_by_admin <> OLD.created_by_admin
       OR NEW.created_by_uid IS DISTINCT FROM OLD.created_by_uid
       OR NEW.force_password_reset <> OLD.force_password_reset
       OR NEW.last_redeemed_code IS DISTINCT FROM OLD.last_redeemed_code
       OR NEW.email_verified_at IS DISTINCT FROM OLD.email_verified_at
       OR (OLD.date_of_birth IS NOT NULL AND NEW.date_of_birth IS DISTINCT FROM OLD.date_of_birth)
       OR (OLD.age_verified_at IS NOT NULL AND NEW.age_verified_at IS DISTINCT FROM OLD.age_verified_at) THEN
      RAISE EXCEPTION 'Protected profile fields cannot be modified directly';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Unauthorized profile update';
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_guard_self_update ON public.profiles;
CREATE TRIGGER trg_profiles_guard_self_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.tg_profiles_guard_self_update();

-- ----------------------------------------------------------------------------
-- 3. Enable RLS on EVERY Table
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deleted_users        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wallets              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.config               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rounds               ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bets                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_round_stats     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deposits             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.withdrawals          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_codes          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promo_redemptions    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_chats        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_messages     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.integration_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reconciliation_runs  ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. Defense-in-Depth Table Privileges (revoke direct client writes on money tables)
-- ----------------------------------------------------------------------------
REVOKE INSERT, UPDATE, DELETE ON public.wallets             FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.ledger              FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.bets                FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.user_round_stats    FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.deposits            FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.withdrawals         FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.promo_redemptions   FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.rounds              FROM anon, authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.reconciliation_runs FROM anon, authenticated;

-- ----------------------------------------------------------------------------
-- 5. RLS Policies (Per Table)
-- ----------------------------------------------------------------------------

-- 5.1 profiles
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_pro_admin()
    OR (public.is_normal_admin() AND created_by_uid = auth.uid())
  );

DROP POLICY IF EXISTS profiles_update ON public.profiles;
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (
    (id = auth.uid() AND public.is_active_user())
    OR public.is_pro_admin()
    OR (public.is_normal_admin() AND created_by_uid = auth.uid() AND role = 'player')
  )
  WITH CHECK (
    (id = auth.uid() AND public.is_active_user())
    OR public.is_pro_admin()
    OR (public.is_normal_admin() AND created_by_uid = auth.uid() AND role = 'player')
  );

DROP POLICY IF EXISTS profiles_delete ON public.profiles;
CREATE POLICY profiles_delete ON public.profiles
  FOR DELETE TO authenticated
  USING (public.is_pro_admin());

-- 5.2 user_roles
DROP POLICY IF EXISTS user_roles_select ON public.user_roles;
CREATE POLICY user_roles_select ON public.user_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

DROP POLICY IF EXISTS user_roles_insert ON public.user_roles;
CREATE POLICY user_roles_insert ON public.user_roles
  FOR INSERT TO authenticated
  WITH CHECK (public.is_pro_admin());

DROP POLICY IF EXISTS user_roles_update ON public.user_roles;
CREATE POLICY user_roles_update ON public.user_roles
  FOR UPDATE TO authenticated
  USING (public.is_pro_admin())
  WITH CHECK (public.is_pro_admin());

DROP POLICY IF EXISTS user_roles_delete ON public.user_roles;
CREATE POLICY user_roles_delete ON public.user_roles
  FOR DELETE TO authenticated
  USING (public.is_pro_admin());

-- 5.3 deleted_users
DROP POLICY IF EXISTS deleted_users_select ON public.deleted_users;
CREATE POLICY deleted_users_select ON public.deleted_users
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

DROP POLICY IF EXISTS deleted_users_admin_write ON public.deleted_users;
CREATE POLICY deleted_users_admin_write ON public.deleted_users
  FOR ALL TO authenticated
  USING (public.is_pro_admin())
  WITH CHECK (public.is_pro_admin());

-- 5.4 wallets (SELECT ONLY — mutations exclusively via SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS wallets_select ON public.wallets;
CREATE POLICY wallets_select ON public.wallets
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_pro_admin()
    OR (
      public.is_normal_admin()
      AND EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = wallets.user_id AND p.created_by_uid = auth.uid()
      )
    )
  );

-- 5.5 ledger (SELECT ONLY — append-only via SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS ledger_select ON public.ledger;
CREATE POLICY ledger_select ON public.ledger
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_pro_admin()
    OR (public.is_normal_admin() AND actor_id = auth.uid())
  );

-- 5.6 config (public SELECT for live_settings so pre-login maintenance/legal pages work; Pro Admin UPDATE)
DROP POLICY IF EXISTS config_select_public ON public.config;
CREATE POLICY config_select_public ON public.config
  FOR SELECT TO anon, authenticated
  USING (id = 'live_settings');

DROP POLICY IF EXISTS config_update_admin ON public.config;
CREATE POLICY config_update_admin ON public.config
  FOR UPDATE TO authenticated
  USING (public.is_pro_admin())
  WITH CHECK (public.is_pro_admin());

-- 5.7 rounds (SELECT for signed-in users; server/cron writes via service_role/SECURITY DEFINER)
DROP POLICY IF EXISTS rounds_select ON public.rounds;
CREATE POLICY rounds_select ON public.rounds
  FOR SELECT TO authenticated
  USING (true);

-- 5.8 bets (SELECT ONLY — placed/cancelled/settled exclusively via SECURITY DEFINER RPCs)
DROP POLICY IF EXISTS bets_select ON public.bets;
CREATE POLICY bets_select ON public.bets
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

-- 5.9 user_round_stats (SELECT ONLY)
DROP POLICY IF EXISTS user_round_stats_select ON public.user_round_stats;
CREATE POLICY user_round_stats_select ON public.user_round_stats
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

-- 5.10 payment_methods (signed-in read; Pro Admin CRUD)
DROP POLICY IF EXISTS payment_methods_select ON public.payment_methods;
CREATE POLICY payment_methods_select ON public.payment_methods
  FOR SELECT TO authenticated
  USING (true);

DROP POLICY IF EXISTS payment_methods_admin_write ON public.payment_methods;
CREATE POLICY payment_methods_admin_write ON public.payment_methods
  FOR ALL TO authenticated
  USING (public.is_pro_admin())
  WITH CHECK (public.is_pro_admin());

-- 5.11 deposits (SELECT ONLY — created/approved/rejected via RPCs)
DROP POLICY IF EXISTS deposits_select ON public.deposits;
CREATE POLICY deposits_select ON public.deposits
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

-- 5.12 withdrawals (SELECT ONLY — created/approved/rejected via RPCs)
DROP POLICY IF EXISTS withdrawals_select ON public.withdrawals;
CREATE POLICY withdrawals_select ON public.withdrawals
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

-- 5.13 promo_codes (Pro Admin CRUD; regular users redeem via apply_promo RPC so codes can't be scraped)
DROP POLICY IF EXISTS promo_codes_admin_all ON public.promo_codes;
CREATE POLICY promo_codes_admin_all ON public.promo_codes
  FOR ALL TO authenticated
  USING (public.is_pro_admin())
  WITH CHECK (public.is_pro_admin());

-- 5.14 promo_redemptions (SELECT ONLY — created via apply_promo RPC)
DROP POLICY IF EXISTS promo_redemptions_select ON public.promo_redemptions;
CREATE POLICY promo_redemptions_select ON public.promo_redemptions
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

-- 5.15 notifications (own or ALL read; Pro Admin create/delete)
DROP POLICY IF EXISTS notifications_select ON public.notifications;
CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (
    public.is_pro_admin()
    OR target_type = 'ALL'
    OR target_uid = auth.uid()
  );

DROP POLICY IF EXISTS notifications_insert_admin ON public.notifications;
CREATE POLICY notifications_insert_admin ON public.notifications
  FOR INSERT TO authenticated
  WITH CHECK (public.is_pro_admin() AND sender_uid = auth.uid());

DROP POLICY IF EXISTS notifications_delete_admin ON public.notifications;
CREATE POLICY notifications_delete_admin ON public.notifications
  FOR DELETE TO authenticated
  USING (public.is_pro_admin());

-- 5.16 support_chats (owner own chat LIVE mode or Pro Admin)
DROP POLICY IF EXISTS support_chats_select ON public.support_chats;
CREATE POLICY support_chats_select ON public.support_chats
  FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin());

DROP POLICY IF EXISTS support_chats_insert ON public.support_chats;
CREATE POLICY support_chats_insert ON public.support_chats
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_pro_admin()
    OR (chat_id = auth.uid() AND user_id = auth.uid() AND public.is_active_user() AND mode = 'LIVE')
  );

DROP POLICY IF EXISTS support_chats_update ON public.support_chats;
CREATE POLICY support_chats_update ON public.support_chats
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() OR public.is_pro_admin())
  WITH CHECK (
    public.is_pro_admin()
    OR (chat_id = auth.uid() AND user_id = auth.uid() AND public.is_active_user() AND mode = 'LIVE')
  );

DROP POLICY IF EXISTS support_chats_delete ON public.support_chats;
CREATE POLICY support_chats_delete ON public.support_chats
  FOR DELETE TO authenticated
  USING (public.is_pro_admin());

-- 5.17 support_messages
DROP POLICY IF EXISTS support_messages_select ON public.support_messages;
CREATE POLICY support_messages_select ON public.support_messages
  FOR SELECT TO authenticated
  USING (chat_id = auth.uid() OR public.is_pro_admin());

DROP POLICY IF EXISTS support_messages_insert ON public.support_messages;
CREATE POLICY support_messages_insert ON public.support_messages
  FOR INSERT TO authenticated
  WITH CHECK (
    sender_uid = auth.uid()
    AND (
      public.is_pro_admin()
      OR (chat_id = auth.uid() AND public.is_active_user() AND sender_role IN ('USER', 'SYSTEM'))
    )
  );

DROP POLICY IF EXISTS support_messages_delete ON public.support_messages;
CREATE POLICY support_messages_delete ON public.support_messages
  FOR DELETE TO authenticated
  USING (public.is_pro_admin());

-- 5.18 integration_settings (Pro Admin ONLY — Telegram bot_token never exposed to players!)
DROP POLICY IF EXISTS integration_settings_admin_all ON public.integration_settings;
CREATE POLICY integration_settings_admin_all ON public.integration_settings
  FOR ALL TO authenticated
  USING (public.is_pro_admin())
  WITH CHECK (public.is_pro_admin());

-- 5.19 reconciliation_runs (Pro Admin read-only audit log)
DROP POLICY IF EXISTS reconciliation_runs_select_admin ON public.reconciliation_runs;
CREATE POLICY reconciliation_runs_select_admin ON public.reconciliation_runs
  FOR SELECT TO authenticated
  USING (public.is_pro_admin());

-- ----------------------------------------------------------------------------
-- 6. Minimal Scoped Realtime Publication (only tables that need live push)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    FOREACH v_tbl IN ARRAY ARRAY[
      'wallets',
      'rounds',
      'config',
      'bets',
      'notifications',
      'support_chats',
      'support_messages'
    ] LOOP
      IF NOT EXISTS (
        SELECT 1
        FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = v_tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', v_tbl);
      END IF;
    END LOOP;
  END IF;
END;
$$;
