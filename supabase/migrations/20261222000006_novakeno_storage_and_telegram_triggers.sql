-- ============================================================================
-- NovaKeno / Nova Bet — Migration 6: Storage Buckets + Automatic Telegram Alerts
-- ============================================================================
-- Run this once in Supabase Dashboard -> SQL Editor -> New Query -> Run.
--
-- What this sets up (100% server-side inside PostgreSQL — zero Edge CLI needed):
--   1. 4 Storage Buckets with strict 5 MB limit & image-only MIME allowlist:
--        * deposit-receipts  (user deposit transfer screenshots)
--        * withdraw-qrs      (user withdrawal QR images)
--        * payment-assets    (admin payment method logos & QR codes)
--        * avatars           (user profile avatars)
--   2. Row Level Security policies on storage.objects for every bucket.
--   3. Automatic Telegram Bot alerts via pg_net triggers on:
--        * EVERY new Deposit request   (public.deposits)
--        * EVERY new Withdraw request  (public.withdrawals)
--        * EVERY new User Live Support Chat message (public.support_messages)
--      Reads bot_token & chat_id from public.integration_settings (id = 'telegram')
--      which Pro Admin configures directly inside the Admin Panel -> Telegram!
--   4. public.send_test_telegram() RPC (Pro Admin only) to test bot connectivity.
-- ============================================================================

-- 1. Enable pg_net for async non-blocking HTTPS requests to Telegram Bot API
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- 2. Extend integration_settings with notify_support toggle & seed singleton row
ALTER TABLE public.integration_settings
  ADD COLUMN IF NOT EXISTS notify_support boolean NOT NULL DEFAULT true;

INSERT INTO public.integration_settings (
  id, enabled, bot_token, chat_id, notify_deposit, notify_withdraw, notify_support
) VALUES (
  'telegram', false, '', '', true, true, true
)
ON CONFLICT (id) DO NOTHING;

-- 3. Create 4 Supabase Storage Buckets (idempotent)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'deposit-receipts',
    'deposit-receipts',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'withdraw-qrs',
    'withdraw-qrs',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'payment-assets',
    'payment-assets',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  ),
  (
    'avatars',
    'avatars',
    true,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  )
ON CONFLICT (id) DO UPDATE SET
  public             = EXCLUDED.public,
  file_size_limit    = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 4. Strict Row Level Security Policies on storage.objects
--    * Users can ONLY upload/update/delete inside their own folder: <auth.uid()>/...
--    * ONLY Pro Admin can upload/update/delete inside payment-assets
--    * Public read allows instant display in Web, Android & Telegram sendPhoto

-- 4a. deposit-receipts
DROP POLICY IF EXISTS "nk_storage_deposit_receipts_read"   ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_deposit_receipts_insert" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_deposit_receipts_update" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_deposit_receipts_delete" ON storage.objects;

CREATE POLICY "nk_storage_deposit_receipts_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'deposit-receipts');

CREATE POLICY "nk_storage_deposit_receipts_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'deposit-receipts'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

CREATE POLICY "nk_storage_deposit_receipts_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'deposit-receipts'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

CREATE POLICY "nk_storage_deposit_receipts_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'deposit-receipts'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

-- 4b. withdraw-qrs
DROP POLICY IF EXISTS "nk_storage_withdraw_qrs_read"   ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_withdraw_qrs_insert" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_withdraw_qrs_update" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_withdraw_qrs_delete" ON storage.objects;

CREATE POLICY "nk_storage_withdraw_qrs_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'withdraw-qrs');

CREATE POLICY "nk_storage_withdraw_qrs_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'withdraw-qrs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

CREATE POLICY "nk_storage_withdraw_qrs_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'withdraw-qrs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

CREATE POLICY "nk_storage_withdraw_qrs_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'withdraw-qrs'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

-- 4c. payment-assets (Logos & QR codes — Pro Admin write ONLY, public read)
DROP POLICY IF EXISTS "nk_storage_payment_assets_read"   ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_payment_assets_insert" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_payment_assets_update" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_payment_assets_delete" ON storage.objects;

CREATE POLICY "nk_storage_payment_assets_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'payment-assets');

CREATE POLICY "nk_storage_payment_assets_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'payment-assets'
    AND public.is_pro_admin(auth.uid())
  );

CREATE POLICY "nk_storage_payment_assets_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'payment-assets'
    AND public.is_pro_admin(auth.uid())
  );

CREATE POLICY "nk_storage_payment_assets_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'payment-assets'
    AND public.is_pro_admin(auth.uid())
  );

-- 4d. avatars (User own folder write, public read)
DROP POLICY IF EXISTS "nk_storage_avatars_read"   ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_avatars_insert" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_avatars_update" ON storage.objects;
DROP POLICY IF EXISTS "nk_storage_avatars_delete" ON storage.objects;

CREATE POLICY "nk_storage_avatars_read"
  ON storage.objects FOR SELECT
  USING (bucket_id = 'avatars');

CREATE POLICY "nk_storage_avatars_insert"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

CREATE POLICY "nk_storage_avatars_update"
  ON storage.objects FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

CREATE POLICY "nk_storage_avatars_delete"
  ON storage.objects FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.is_pro_admin(auth.uid())
    )
  );

-- 5. Internal Server-Side Telegram Sender (uses pg_net asynchronously — NEVER blocks DB)
CREATE OR REPLACE FUNCTION public.send_telegram_internal(
  p_kind      text,
  p_text      text,
  p_image_url text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net, pg_temp
AS $$
DECLARE
  v_cfg   public.integration_settings%ROWTYPE;
  v_url   text;
  v_body  jsonb;
  v_img   text := nullif(trim(coalesce(p_image_url, '')), '');
BEGIN
  SELECT * INTO v_cfg
  FROM public.integration_settings
  WHERE id = 'telegram';

  IF NOT FOUND OR NOT v_cfg.enabled THEN
    RETURN;
  END IF;

  IF trim(coalesce(v_cfg.bot_token, '')) = '' OR trim(coalesce(v_cfg.chat_id, '')) = '' THEN
    RETURN;
  END IF;

  IF p_kind = 'DEPOSIT' AND NOT v_cfg.notify_deposit THEN
    RETURN;
  END IF;
  IF p_kind = 'WITHDRAW' AND NOT v_cfg.notify_withdraw THEN
    RETURN;
  END IF;
  IF p_kind = 'SUPPORT' AND NOT coalesce(v_cfg.notify_support, true) THEN
    RETURN;
  END IF;

  IF v_img IS NOT NULL AND v_img LIKE 'https://%' THEN
    v_url := 'https://api.telegram.org/bot' || trim(v_cfg.bot_token) || '/sendPhoto';
    v_body := jsonb_build_object(
      'chat_id', trim(v_cfg.chat_id),
      'photo',   v_img,
      'caption', left(coalesce(p_text, ''), 1000)
    );
  ELSE
    v_url := 'https://api.telegram.org/bot' || trim(v_cfg.bot_token) || '/sendMessage';
    v_body := jsonb_build_object(
      'chat_id', trim(v_cfg.chat_id),
      'text',    left(coalesce(p_text, ''), 3800)
    );
  END IF;

  PERFORM net.http_post(
    url     := v_url,
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body    := v_body
  );
EXCEPTION WHEN OTHERS THEN
  -- Never block or roll back user financial/support operations if Telegram is unreachable
  NULL;
END;
$$;

REVOKE ALL ON FUNCTION public.send_telegram_internal(text, text, text) FROM PUBLIC, anon, authenticated;

-- 6. Automatic Trigger: New Deposit Request -> Telegram Bot (with Receipt Photo!)
CREATE OR REPLACE FUNCTION public.tg_notify_telegram_deposit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net, pg_temp
AS $$
DECLARE
  v_msg text;
BEGIN
  v_msg :=
    '💰 NEW DEPOSIT REQUEST' || E'\n' ||
    'Player: ' || coalesce(NEW.user_name, 'Player') ||
      CASE WHEN coalesce(NEW.user_email, '') <> '' THEN ' (' || NEW.user_email || ')' ELSE '' END || E'\n' ||
    'Amount: IQD ' || to_char(NEW.amount, 'FM999,999,999,999') || E'\n' ||
    'Method: ' || coalesce(NEW.method_name, '-') || E'\n' ||
    'Account: ' || coalesce(NEW.account_number, '-') ||
      CASE WHEN coalesce(NEW.sender_account_name, '') <> '' THEN E'\n' || 'Sender: ' || NEW.sender_account_name ELSE '' END ||
      CASE WHEN coalesce(NEW.note, '') <> '' THEN E'\n' || 'Note: ' || NEW.note ELSE '' END || E'\n' ||
    'ID: ' || NEW.id::text;

  PERFORM public.send_telegram_internal('DEPOSIT', v_msg, NEW.screenshot_data_url);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_deposits_telegram_notify ON public.deposits;
CREATE TRIGGER trg_deposits_telegram_notify
  AFTER INSERT ON public.deposits
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_telegram_deposit();

-- 7. Automatic Trigger: New Withdraw Request -> Telegram Bot (with User QR Photo!)
CREATE OR REPLACE FUNCTION public.tg_notify_telegram_withdrawal()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net, pg_temp
AS $$
DECLARE
  v_msg text;
BEGIN
  v_msg :=
    '💸 NEW WITHDRAW REQUEST' || E'\n' ||
    'Player: ' || coalesce(NEW.user_name, 'Player') ||
      CASE WHEN coalesce(NEW.user_email, '') <> '' THEN ' (' || NEW.user_email || ')' ELSE '' END || E'\n' ||
    'Amount: IQD ' || to_char(NEW.amount, 'FM999,999,999,999') || E'\n' ||
    'Method: ' || coalesce(NEW.method_name, '-') || E'\n' ||
    'Account: ' || coalesce(NEW.account_number, '-') ||
      CASE WHEN coalesce(NEW.account_holder_name, '') <> '' THEN E'\n' || 'Holder: ' || NEW.account_holder_name ELSE '' END ||
      CASE WHEN coalesce(NEW.note, '') <> '' THEN E'\n' || 'Note: ' || NEW.note ELSE '' END || E'\n' ||
    'ID: ' || NEW.id::text;

  PERFORM public.send_telegram_internal('WITHDRAW', v_msg, NEW.user_qr_data_url);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_withdrawals_telegram_notify ON public.withdrawals;
CREATE TRIGGER trg_withdrawals_telegram_notify
  AFTER INSERT ON public.withdrawals
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_telegram_withdrawal();

-- 8. Automatic Trigger: New User Live Support Chat Message -> Telegram Bot
CREATE OR REPLACE FUNCTION public.tg_notify_telegram_support_message()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net, pg_temp
AS $$
DECLARE
  v_chat public.support_chats%ROWTYPE;
  v_msg  text;
BEGIN
  IF upper(coalesce(NEW.sender_role, '')) <> 'USER' THEN
    RETURN NEW;
  END IF;

  SELECT * INTO v_chat
  FROM public.support_chats
  WHERE chat_id = NEW.chat_id;

  v_msg :=
    '💬 LIVE SUPPORT MESSAGE' || E'\n' ||
    'Player: ' || coalesce(nullif(NEW.sender_name, ''), v_chat.user_name, 'Player') ||
      CASE WHEN coalesce(v_chat.user_email, '') <> '' THEN ' (' || v_chat.user_email || ')' ELSE '' END || E'\n' ||
    'Platform: ' || coalesce(v_chat.platform, 'Web') || E'\n' ||
    'Message: ' || left(coalesce(NEW.text, ''), 1200);

  PERFORM public.send_telegram_internal('SUPPORT', v_msg, NULL);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_support_messages_telegram_notify ON public.support_messages;
CREATE TRIGGER trg_support_messages_telegram_notify
  AFTER INSERT ON public.support_messages
  FOR EACH ROW EXECUTE FUNCTION public.tg_notify_telegram_support_message();

-- 9. Pro Admin RPC to Test Telegram Bot Directly from Postgres (no Edge Function needed)
CREATE OR REPLACE FUNCTION public.send_test_telegram()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions, net, pg_temp
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cfg public.integration_settings%ROWTYPE;
BEGIN
  IF v_uid IS NULL OR NOT public.is_pro_admin(v_uid) THEN
    RAISE EXCEPTION 'Only Pro Admin can send Telegram test messages';
  END IF;

  SELECT * INTO v_cfg
  FROM public.integration_settings
  WHERE id = 'telegram';

  IF NOT FOUND OR trim(coalesce(v_cfg.bot_token, '')) = '' OR trim(coalesce(v_cfg.chat_id, '')) = '' THEN
    RAISE EXCEPTION 'Save your Telegram Bot Token and Chat ID first';
  END IF;

  PERFORM net.http_post(
    url     := 'https://api.telegram.org/bot' || trim(v_cfg.bot_token) || '/sendMessage',
    headers := '{"Content-Type":"application/json"}'::jsonb,
    body    := jsonb_build_object(
      'chat_id', trim(v_cfg.chat_id),
      'text',    '✅ NovaKeno Telegram Bot Connected! Deposits, Withdrawals & Live Support Chat alerts are active.'
    )
  );

  RETURN jsonb_build_object('ok', true);
END;
$$;

REVOKE ALL ON FUNCTION public.send_test_telegram() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_test_telegram() TO authenticated;
