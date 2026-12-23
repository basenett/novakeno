-- ============================================================================
-- NovaKeno / NovvaBet — Migration #11
-- Fixes & Hardening for Normal Admin Limits, User Creation & Strict Scoping:
--   1. public.admin_upsert_role: canonical 4-param RPC for Pro Admin to
--      grant/update/add/reduce/set Normal Admin IQD limit & enable/disable.
--   2. public.admin_adjust_balance: returns remaining_admin_balance + delta,
--      strictly enforces Normal Admin can ONLY adjust players they created
--      (created_by_uid = auth.uid() AND role = 'player'), atomic pool check.
--   3. public.admin_create_user_direct: allows Normal Admin to create players
--      under their own created_by_uid with starting balance deducted from
--      their admin_balance limit, returning remaining_admin_balance.
--   4. RLS hardening on public.profiles and public.wallets so Normal Admin
--      NEVER sees any user except players they themselves created (plus own row).
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions;

-- 1) Canonical Pro-Admin role & Normal Admin limit RPC (4 parameters)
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
  v_disabled  boolean := coalesce(p_disabled, false);
BEGIN
  IF v_admin_uid IS NULL OR NOT public.is_pro_admin(v_admin_uid) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF v_tier NOT IN ('pro', 'normal') THEN
    RAISE EXCEPTION 'INVALID_ADMIN_TIER';
  END IF;

  SELECT * INTO v_prof
  FROM public.profiles
  WHERE id = p_target_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;

  INSERT INTO public.user_roles (
    user_id, email, display_name, username, admin_tier, admin_balance, disabled, granted_by
  ) VALUES (
    v_prof.id, v_prof.email, v_prof.display_name, v_prof.username, v_tier, v_bal, v_disabled, v_admin_uid
  )
  ON CONFLICT (user_id) DO UPDATE
    SET email         = EXCLUDED.email,
        display_name  = EXCLUDED.display_name,
        username      = EXCLUDED.username,
        admin_tier    = EXCLUDED.admin_tier,
        admin_balance = EXCLUDED.admin_balance,
        disabled      = EXCLUDED.disabled,
        updated_at    = now();

  UPDATE public.profiles
     SET role = CASE WHEN v_disabled THEN 'player' ELSE 'admin' END
   WHERE id = p_target_user_id;

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', p_target_user_id,
    'admin_tier', v_tier,
    'admin_balance', v_bal,
    'disabled', v_disabled
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_upsert_role(uuid, text, bigint, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_role(uuid, text, bigint, boolean) TO authenticated;

-- 2) Atomic Balance Adjustment RPC (Pro Admin & Normal Admin pool + strict scope)
CREATE OR REPLACE FUNCTION public.admin_adjust_balance(
  p_target_user_id uuid,
  p_delta          bigint,
  p_note           text DEFAULT '',
  p_log_type       text DEFAULT 'ADMIN_ADJUST',
  p_request_id     text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_admin_uid     uuid := auth.uid();
  v_is_pro        boolean := public.is_pro_admin(v_admin_uid);
  v_is_normal     boolean := (NOT v_is_pro) AND public.is_normal_admin(v_admin_uid);
  v_admin_email   text := '';
  v_admin_role    public.user_roles%ROWTYPE;
  v_remaining_bal bigint := NULL;
  v_target_prof   public.profiles%ROWTYPE;
  v_entry_type    text;
  v_delta_res     record;
BEGIN
  IF v_admin_uid IS NULL OR (NOT v_is_pro AND NOT v_is_normal) THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;
  IF p_delta IS NULL OR p_delta = 0 OR abs(p_delta) > 100000000000 THEN
    RAISE EXCEPTION 'INVALID_AMOUNT';
  END IF;

  SELECT * INTO v_target_prof
  FROM public.profiles
  WHERE id = p_target_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'USER_NOT_FOUND';
  END IF;

  SELECT coalesce(email, '') INTO v_admin_email
  FROM public.profiles
  WHERE id = v_admin_uid;

  -- Normal Sub-Admin strict scoping & credit pool enforcement
  IF v_is_normal THEN
    IF v_target_prof.id = v_admin_uid
       OR v_target_prof.created_by_uid IS DISTINCT FROM v_admin_uid
       OR v_target_prof.role <> 'player' THEN
      RAISE EXCEPTION 'FORBIDDEN_OUTSIDE_AGENT_SCOPE';
    END IF;

    SELECT * INTO v_admin_role
    FROM public.user_roles
    WHERE user_id = v_admin_uid
      AND admin_tier = 'normal'
      AND disabled = false
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'FORBIDDEN';
    END IF;

    IF p_delta > 0 THEN
      IF v_admin_role.admin_balance < p_delta THEN
        RAISE EXCEPTION 'INSUFFICIENT_ADMIN_POOL:%', v_admin_role.admin_balance;
      END IF;
      v_remaining_bal := v_admin_role.admin_balance - p_delta;
    ELSE
      v_remaining_bal := least(100000000000, v_admin_role.admin_balance + abs(p_delta));
    END IF;

    UPDATE public.user_roles
       SET admin_balance   = v_remaining_bal,
           last_tx_user_id = p_target_user_id,
           updated_at      = now()
     WHERE user_id = v_admin_uid;
  END IF;

  v_entry_type := CASE
    WHEN upper(coalesce(p_log_type, '')) = 'USER_CREATE' THEN 'USER_CREATE_GRANT'
    ELSE 'ADMIN_ADJUST'
  END;

  -- If p_delta < 0 and player has insufficient balance, _apply_wallet_delta raises
  -- INSUFFICIENT_BALANCE and Postgres rolls back the user_roles refund automatically.
  SELECT * INTO v_delta_res
  FROM public._apply_wallet_delta(
    p_user_id     := p_target_user_id,
    p_entry_type  := v_entry_type,
    p_amount      := p_delta,
    p_ref_type    := 'admin',
    p_ref_id      := v_admin_uid::text,
    p_request_id  := nullif(trim(coalesce(p_request_id, '')), ''),
    p_actor_id    := v_admin_uid,
    p_actor_email := v_admin_email,
    p_note        := coalesce(nullif(trim(p_note), ''), 'Admin balance adjustment'),
    p_metadata    := jsonb_build_object('log_type', coalesce(p_log_type, 'ADMIN_ADJUST'))
  );

  RETURN jsonb_build_object(
    'ok', true,
    'user_id', p_target_user_id,
    'delta', p_delta,
    'balance_before', v_delta_res.balance_before,
    'balance_after', v_delta_res.balance_after,
    'wallet_version', v_delta_res.wallet_version,
    'ledger_id', v_delta_res.ledger_id,
    'remaining_admin_balance', v_remaining_bal
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_adjust_balance(uuid, bigint, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_adjust_balance(uuid, bigint, text, text, text) TO authenticated;

-- 3) Direct Admin User Creation RPC (returns remaining_admin_balance for Normal Admin)
CREATE OR REPLACE FUNCTION public.admin_create_user_direct(
  p_email         text,
  p_password      text,
  p_display_name  text DEFAULT NULL,
  p_username      text DEFAULT NULL,
  p_role          text DEFAULT 'player',
  p_admin_tier    text DEFAULT NULL,
  p_start_balance bigint DEFAULT 0,
  p_request_id    text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, extensions, pg_temp
AS $$
DECLARE
  v_caller_uid     uuid := auth.uid();
  v_is_pro         boolean := false;
  v_is_normal      boolean := false;
  v_caller_bal     bigint := 0;
  v_rem_admin_bal  bigint := NULL;
  v_email          text := lower(trim(coalesce(p_email, '')));
  v_display_name   text;
  v_username       text;
  v_role           text;
  v_tier           text;
  v_start_bal      bigint := greatest(0, least(100000000000, coalesce(p_start_balance, 0)));
  v_is_normal_tgt  boolean := false;
  v_new_uid        uuid := gen_random_uuid();
  v_enc_pw         text;
  v_req_id         text := nullif(trim(coalesce(p_request_id, '')), '');
  v_bal_res        jsonb;
BEGIN
  IF v_caller_uid IS NULL THEN
    RAISE EXCEPTION 'UNAUTHENTICATED';
  END IF;

  v_is_pro := public.is_pro_admin(v_caller_uid);
  v_is_normal := (NOT v_is_pro) AND public.is_normal_admin(v_caller_uid);

  IF NOT v_is_pro AND NOT v_is_normal THEN
    RAISE EXCEPTION 'FORBIDDEN';
  END IF;

  IF v_email = '' OR position('@' IN v_email) = 0 OR char_length(v_email) > 120 THEN
    RAISE EXCEPTION 'INVALID_EMAIL';
  END IF;
  IF p_password IS NULL OR char_length(p_password) < 6 THEN
    RAISE EXCEPTION 'PASSWORD_TOO_SHORT';
  END IF;

  v_username := nullif(lower(trim(coalesce(p_username, ''))), '');
  IF v_username IS NULL AND v_email LIKE '%@novakeno.app' THEN
    v_username := left(split_part(v_email, '@', 1), 40);
  END IF;
  v_username := left(v_username, 40);

  v_display_name := left(coalesce(nullif(trim(coalesce(p_display_name, '')), ''), v_username, split_part(v_email, '@', 1), 'Nova Player'), 80);

  -- Only Pro Admin may create sub-admins; Normal Admin ALWAYS creates players
  IF v_is_pro AND lower(coalesce(p_role, 'player')) = 'admin' THEN
    v_role := 'admin';
    v_tier := CASE WHEN lower(coalesce(p_admin_tier, 'pro')) = 'normal' THEN 'normal' ELSE 'pro' END;
  ELSE
    v_role := 'player';
    v_tier := NULL;
  END IF;
  v_is_normal_tgt := (v_role = 'admin' AND v_tier = 'normal');

  IF v_is_normal THEN
    SELECT coalesce(ur.admin_balance, 0) INTO v_caller_bal
    FROM public.user_roles ur
    WHERE ur.user_id = v_caller_uid
      AND ur.admin_tier = 'normal'
      AND ur.disabled = false;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'FORBIDDEN';
    END IF;
    IF v_start_bal > v_caller_bal THEN
      RAISE EXCEPTION 'INSUFFICIENT_ADMIN_POOL:%', v_caller_bal;
    END IF;
    v_rem_admin_bal := v_caller_bal;
  END IF;

  IF EXISTS (SELECT 1 FROM auth.users u WHERE lower(u.email) = v_email) THEN
    RAISE EXCEPTION 'EMAIL_ALREADY_EXISTS';
  END IF;
  IF v_username IS NOT NULL AND EXISTS (SELECT 1 FROM public.profiles p WHERE lower(coalesce(p.username, '')) = v_username) THEN
    RAISE EXCEPTION 'USERNAME_ALREADY_EXISTS';
  END IF;

  v_enc_pw := extensions.crypt(p_password, extensions.gen_salt('bf'));

  INSERT INTO auth.users (
    instance_id, id, aud, role, email, encrypted_password,
    email_confirmed_at, confirmation_token, recovery_token,
    email_change_token_new, email_change,
    raw_app_meta_data, raw_user_meta_data,
    is_super_admin, created_at, updated_at
  ) VALUES (
    '00000000-0000-0000-0000-000000000000'::uuid,
    v_new_uid, 'authenticated', 'authenticated', v_email, v_enc_pw,
    now(), '', '', '', '',
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    jsonb_build_object(
      'display_name', v_display_name,
      'full_name', v_display_name,
      'username', v_username,
      'email_verified', true
    ),
    false, now(), now()
  );

  INSERT INTO auth.identities (
    id, user_id, provider, provider_id, identity_data,
    last_sign_in_at, created_at, updated_at
  ) VALUES (
    gen_random_uuid(), v_new_uid, 'email', v_new_uid::text,
    jsonb_build_object(
      'sub', v_new_uid::text,
      'email', v_email,
      'email_verified', true,
      'phone_verified', false
    ),
    now(), now(), now()
  );

  INSERT INTO public.profiles (
    id, display_name, username, email, role, status,
    created_by_admin, created_by_uid, email_verified_at
  ) VALUES (
    v_new_uid, v_display_name, v_username, v_email, v_role, 'active',
    true, v_caller_uid, now()
  )
  ON CONFLICT (id) DO UPDATE SET
    display_name      = EXCLUDED.display_name,
    username          = coalesce(EXCLUDED.username, public.profiles.username),
    email             = EXCLUDED.email,
    role              = EXCLUDED.role,
    status            = 'active',
    created_by_admin  = true,
    created_by_uid    = v_caller_uid,
    email_verified_at = coalesce(public.profiles.email_verified_at, now());

  INSERT INTO public.wallets (user_id, balance, version)
  VALUES (v_new_uid, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  IF v_role = 'admin' THEN
    INSERT INTO public.user_roles (
      user_id, email, display_name, username, admin_tier, admin_balance, disabled, granted_by
    ) VALUES (
      v_new_uid, v_email, v_display_name, v_username, v_tier,
      CASE WHEN v_is_normal_tgt THEN v_start_bal ELSE 0 END,
      false, v_caller_uid
    )
    ON CONFLICT (user_id) DO UPDATE SET
      admin_tier    = EXCLUDED.admin_tier,
      admin_balance = EXCLUDED.admin_balance,
      disabled      = false,
      display_name  = EXCLUDED.display_name,
      username      = EXCLUDED.username;
  END IF;

  IF v_start_bal > 0 AND NOT v_is_normal_tgt THEN
    v_bal_res := public.admin_adjust_balance(
      p_target_user_id := v_new_uid,
      p_delta          := v_start_bal,
      p_note           := CASE WHEN v_is_pro THEN 'Starting balance (Admin Pro)' ELSE 'Starting balance (Normal Admin)' END,
      p_log_type       := 'USER_CREATE',
      p_request_id     := coalesce(v_req_id, 'cu_' || v_new_uid::text)
    );
    IF v_is_normal AND v_bal_res ? 'remaining_admin_balance' THEN
      v_rem_admin_bal := (v_bal_res->>'remaining_admin_balance')::bigint;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'userId', v_new_uid,
    'email', v_email,
    'displayName', v_display_name,
    'username', v_username,
    'role', v_role,
    'balance', CASE WHEN v_is_normal_tgt THEN 0 ELSE v_start_bal END,
    'remaining_admin_balance', v_rem_admin_bal
  );
END;
$$;

REVOKE ALL ON FUNCTION public.admin_create_user_direct(text, text, text, text, text, text, bigint, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_user_direct(text, text, text, text, text, text, bigint, text) TO authenticated, service_role;

-- 4) Enforce strict RLS isolation for Normal Admin (can ONLY view own profile + players they created)
DROP POLICY IF EXISTS profiles_select ON public.profiles;
CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (
    id = auth.uid()
    OR public.is_pro_admin()
    OR (public.is_normal_admin() AND created_by_uid = auth.uid() AND role = 'player')
  );

DROP POLICY IF EXISTS wallets_select ON public.wallets;
CREATE POLICY wallets_select ON public.wallets
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_pro_admin()
    OR (
      public.is_normal_admin()
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = wallets.user_id
          AND p.created_by_uid = auth.uid()
          AND p.role = 'player'
      )
    )
  );

-- 5) Reload PostgREST schema cache immediately
NOTIFY pgrst, 'reload schema';
