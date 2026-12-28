-- Migration #17: App-Wide Configurable Support Button (Telegram / WhatsApp / Custom Logo / ON-OFF)
-- Safe & idempotent: adds public.config.support_channel JSONB column (inherits existing public SELECT + Pro Admin UPDATE RLS).

ALTER TABLE public.config
  ADD COLUMN IF NOT EXISTS support_channel jsonb NOT NULL DEFAULT jsonb_build_object(
    'enabled', true,
    'preset', 'telegram',
    'label', 'Telegram Support',
    'handle', '@Novvabetsupport',
    'url', 'https://t.me/Novvabetsupport',
    'logo_url', ''
  );

COMMENT ON COLUMN public.config.support_channel IS
  'Admin-configurable external support CTA (enabled, preset, label, handle, url, logo_url) displayed across Home, Sign-In, Dashboard, Deposit, Withdraw, Social bar, and Side Drawer.';
