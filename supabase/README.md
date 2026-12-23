# NovaKeno Supabase SQL Setup Guide

Run these 5 SQL migration files **in order** inside **Supabase Dashboard → SQL Editor → New query** (or push to GitHub with Supabase Branching enabled):

1. `supabase/migrations/20261222000001_novakeno_core_schema.sql`
   - All 19 tables, double-entry immutable `ledger`, versioned `wallets`, exact `DEFAULT_GAME_CONFIG` (75% RTP payout table & limits), signup trigger, and indexes for 1,000+ users.
2. `supabase/migrations/20261222000002_novakeno_rls_and_realtime.sql`
   - Strict RLS on every table, write revocations on money/game tables, profile column guard trigger, and minimal scoped Realtime publication.
3. `supabase/migrations/20261222000003_novakeno_money_rpcs.sql`
   - Atomic `SECURITY DEFINER` RPCs (`place_bet`, `cancel_bet`, `settle_round`, `request_deposit`, `approve_deposit`, `reject_deposit`, `request_withdraw`, `approve_withdraw`, `reject_withdraw`, `apply_promo`, `admin_adjust_balance`, `verify_user_balance`, `check_all_wallet_mismatches`, `get_server_time`).
4. `supabase/migrations/20261222000004_novakeno_round_engine_and_cron.sql`
   - Unbiased server-side CSPRNG 20-ball draw, automated 3-minute round engine preserving the 60s (20 × 3s) ball-reveal window, and `pg_cron` 1-minute tick + hourly wallet reconciliation.
5. `supabase/migrations/20261222000005_novakeno_auth_and_admin_helpers.sql`
   - Privacy-safe `is_username_available`, atomic `admin_delete_user`, and `admin_upsert_role`.

## Optional Quick Checks After Running SQL
1. In **Supabase → Database → Extensions**, ensure **`pg_cron`** is enabled (if it wasn't enabled before running file #4, re-run file #4 once after enabling `pg_cron`).
2. Verify in SQL Editor:
   ```sql
   SELECT public.get_server_time();
   SELECT round_number, status, array_length(drawn_numbers, 1) AS balls FROM public.rounds ORDER BY round_number DESC LIMIT 5;
   SELECT public.check_all_wallet_mismatches('manual');
   ```
