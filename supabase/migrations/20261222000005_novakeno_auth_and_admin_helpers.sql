-- ============================================================================
-- NovaKeno / Nova Bet — Auth & Admin Utility RPCs (Stage 4, Migration 5)
-- ============================================================================
-- Covers remaining non-money auth/admin flows safely without exposing PII:
--   * is_username_available(p_username): privacy-safe boolean check for Sign Up
--   * admin_delete_user(p_target_user_id, p_reason): atomic user deletion + ban registry
--   * admin_grant_role(...): atomic Pro/Normal Admin role assignment & pool update
-- ============================================================================

-- 1. Privacy-safe username availability check (returns ONLY true/false, zero PII)
CREATE OR REPLACE FUNCTION public.is_username_available(p_username text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_clean text := lower(trim(coalesce(p_username, '')));
BEGIN
  IF char_length(v_clean) < 3 OR char_length(v_clean) > 32 OR v_clean !~ '^[a-z0-9._-]+$' THEN
    RETURN false;
  END IF;

  RETURN NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE lower(p.username) = v_clean
       OR lower(p.email) = v_clean || '@novakeno.app'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_username_available(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_username_available(text) TO anon, authenticated;

-- 2. Atomic Pro Admin user deletion (adds to deleted_users + disables role + bans profile)
CREATE OR REPLACE FUNCTION public.admin_delete_user(
  p_target_user_id uuid,
  p_reason         text DEFAULT 'Deleted by administrator'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_prof      public.profiles%ROWTYPE;
BEGIN
  IF NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_target_user_id IS NULL OR p_target_user_id = v_admin_uid THEN
    RAISE EXCEPTION 'CANNOT_DELETE_SELF';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;
  IF lower(v_prof.email) = 'rayanitawfiq@gmail.com' THEN
    RAISE EXCEPTION 'CANNOT_DELETE_OWNER';
  END IF;

  INSERT INTO public.deleted_users (user_id, legacy_firebase_uid, email, deleted_by, reason)
  VALUES (
    v_prof.id,
    v_prof.legacy_firebase_uid,
    v_prof.email,
    v_admin_uid,
    left(coalesce(nullif(trim(p_reason), ''), 'Deleted by administrator'), 240)
  )
  ON CONFLICT (user_id) DO UPDATE
    SET deleted_by = EXCLUDED.deleted_by,
        reason     = EXCLUDED.reason,
        deleted_at = now();

  UPDATE public.user_roles
     SET disabled = true
   WHERE user_id = p_target_user_id;

  UPDATE public.profiles
     SET status = 'banned',
         role   = 'player'
   WHERE id = p_target_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'deleted_user_id', p_target_user_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_delete_user(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(uuid, text) TO authenticated;

-- 3. Atomic Pro Admin role management (grant/update Pro or Normal Admin + credit pool)
CREATE OR REPLACE FUNCTION public.admin_upsert_role(
  p_target_user_id uuid,
  p_admin_tier     text DEFAULT 'pro',
  p_admin_balance  bigint DEFAULT 0,
  p_disabled       boolean DEFAULT false
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid uuid := auth.uid();
  v_prof      public.profiles%ROWTYPE;
  v_tier      text := lower(trim(coalesce(p_admin_tier, 'pro')));
  v_bal       bigint := greatest(0, least(100000000000, coalesce(p_admin_balance, 0)));
BEGIN
  IF NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF v_tier NOT IN ('pro', 'normal') THEN
    RAISE EXCEPTION 'INVALID_ADMIN_TIER';
  END IF;

  SELECT * INTO v_prof FROM public.profiles WHERE id = p_target_user_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;

  INSERT INTO public.user_roles (
    user_id, email, display_name, username, admin_tier, admin_balance, disabled, granted_by
  ) VALUES (
    v_prof.id, v_prof.email, v_prof.display_name, v_prof.username, v_tier, v_bal, coalesce(p_disabled, false), v_admin_uid
  )
  ON CONFLICT (user_id) DO UPDATE
    SET admin_tier    = EXCLUDED.admin_tier,
        admin_balance = EXCLUDED.admin_balance,
        disabled      = EXCLUDED.disabled,
        display_name  = EXCLUDED.display_name,
        username      = EXCLUDED.username;

  UPDATE public.profiles
     SET role = CASE WHEN coalesce(p_disabled, false) THEN 'player' ELSE 'admin' END
   WHERE id = p_target_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', p_target_user_id,
    'admin_tier', v_tier,
    'admin_balance', v_bal,
    'disabled', coalesce(p_disabled, false)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_role(uuid, text, bigint, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_upsert_role(uuid, text, bigint, boolean) TO authenticated;
