# NovaKeno — Supabase Deployment, Secrets, GitHub Push & Rollback Guide

## 1. Where Every Secret Goes (CRITICAL SECURITY RULE)

| Key / Secret | Where to Put It | NEVER Put It Here |
| --- | --- | --- |
| `SUPABASE_URL` (`https://gmwpcktgbmimtkhkllka.supabase.co`) | Public Web (`docs/supabase-config.js`) + AI Studio **Secrets panel** + GitHub Repo Secrets | Safe everywhere (public URL) |
| `SUPABASE_ANON_KEY` (public `anon` / `publishable` key) | Public Web (`docs/supabase-config.js`) + AI Studio **Secrets panel** + `.env` (local) | Safe in client apps ONLY because PostgreSQL **RLS** protects every table |
| `SUPABASE_SERVICE_ROLE_KEY` (secret admin key!) | **ONLY** inside Supabase Dashboard → **Edge Functions → Secrets** (auto-injected by Supabase) AND your local terminal env when running `scripts/migrate-firestore-to-supabase.mjs` | **NEVER** put in `docs/`, `app/`, `.env.example`, Android APK, or commit to GitHub! |
| `CRON_SECRET` (random 32+ char string) | Supabase Dashboard → **Edge Functions → Secrets** + `pg_cron` job header | **NEVER** put in client code or commit to GitHub |

---

## 2. Exact Setup Order (Deploy Checklist)

### Step A — SQL Migrations (Already Done!)
You already ran `000001` through `000005` in Supabase SQL Editor. Verify in **Supabase Dashboard → Table Editor** that `profiles`, `wallets`, `ledger`, `rounds`, `bets`, `deposits`, `withdrawals`, `promo_codes`, `payment_methods`, `notifications`, `support_chats`, `support_messages`, `config`, `integration_settings`, and `user_roles` all exist with **RLS enabled**.

### Step B — Configure Google Sign-In (Web + Android)
1. Open **Google Cloud Console → APIs & Services → Credentials** and select your Web OAuth 2.0 Client ID.
2. Add this **Authorized redirect URI**:
   ```
   https://gmwpcktgbmimtkhkllka.supabase.co/auth/v1/callback
   ```
3. Add **Authorized JavaScript origins**:
   ```
   https://novvabet.com
   https://gmwpcktgbmimtkhkllka.supabase.co
   ```
4. Open **Supabase Dashboard → Authentication → Providers → Google**:
   - Toggle **Enable Sign in with Google** = ON.
   - Paste your Google **Client ID** and **Client Secret**.
   - Enable **Skip nonce checks** (required for Android Credential Manager `GetSignInWithGoogleOption` ID tokens).
5. Open **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL:** `https://novvabet.com`
   - **Redirect URLs:** add `https://novvabet.com` and `https://novvabet.com/`

### Step C — Deploy Supabase Edge Functions + Server Secrets
In Supabase Dashboard (**Edge Functions → Secrets**) or via Supabase CLI:
- Note: Supabase automatically provides `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` to every Edge Function — you do **NOT** even have to manually add `SUPABASE_SERVICE_ROLE_KEY` unless using a custom secret name!
- Add `CRON_SECRET` in **Edge Functions → Secrets** (any random 32+ character password).
- Deploy the 3 functions:
  ```bash
  supabase login
  supabase link --project-ref gmwpcktgbmimtkhkllka
  supabase functions deploy round-tick --no-verify-jwt
  supabase functions deploy notify-telegram --no-verify-jwt
  supabase functions deploy admin-create-user --no-verify-jwt
  ```
  *(Each function verifies caller JWT or `CRON_SECRET` internally.)*

### Step D — Verify `pg_cron` Round Scheduler & Keep-Alive
1. In **Supabase Dashboard → Database → Extensions**, confirm `pg_cron` and `pg_net` are enabled.
2. In **Supabase Dashboard → Integrations → Cron**, confirm the 3-minute round draw/settlement job and the keep-alive job from `000004` / `000005` are active so your Nano project never pauses.

### Step E — What To Do When Pushing to GitHub (`basenett/novakeno`)
Your existing `.github/workflows/build-and-deploy.yml` deploys `docs/` directly to GitHub Pages (`novvabet.com`) and compiles `app-debug.apk`.
1. Open `docs/supabase-config.js` and replace `'YOUR_SUPABASE_ANON_KEY'` with your **public `anon` / `publishable` key** from Supabase Dashboard → **Project Settings → API** (NEVER `service_role`!).
2. In **AI Studio Secrets panel** (for Android builds in AI Studio), set:
   - `SUPABASE_URL` = `https://gmwpcktgbmimtkhkllka.supabase.co`
   - `SUPABASE_ANON_KEY` = your public `anon` key
3. If you build the Android APK inside GitHub Actions too, note that `.github/workflows/build-and-deploy.yml` reads `.env.example` (or `.env`) via the Secrets Gradle Plugin. Because the public `anon` key is safe to ship in client builds (RLS enforces all security), either:
   - Put the public `anon` key in `.env.example` (`SUPABASE_ANON_KEY=...`) **ONLY if it is the public `anon` key** (never `service_role`), OR
   - Create a `.env` step in your workflow using GitHub Repo Secret `SUPABASE_ANON_KEY` (Settings → Secrets and variables → Actions).
4. Push to `main` on GitHub — GitHub Pages automatically updates `https://novvabet.com/` within ~1 minute.

---

## 3. Running Data Migration (Dry-Run First!) & Load Test

```bash
# 1. Always run DRY-RUN first to inspect R8080 and any mismatched accounts:
FIREBASE_SERVICE_ACCOUNT_JSON=./firebase-service-account.json \
  node scripts/migrate-firestore-to-supabase.mjs --dry-run

# 2. Inspect migration-reconciliation-report.json before writing anything!

# 3. Execute live migration (using service_role ONLY in your local terminal env):
SUPABASE_URL=https://gmwpcktgbmimtkhkllka.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key \
FIREBASE_SERVICE_ACCOUNT_JSON=./firebase-service-account.json \
  node scripts/migrate-firestore-to-supabase.mjs --execute

# 4. Run 1,000-user capacity estimate + live 100-concurrent-bets verification:
node scripts/load-test-1000-users.mjs
SUPABASE_URL=https://gmwpcktgbmimtkhkllka.supabase.co \
SUPABASE_ANON_KEY=your_anon_key \
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key \
  node scripts/load-test-1000-users.mjs --live
```

---

## 4. Rollback Plan (Instant Return to Firebase)

Your Firebase project, `app/google-services.json`, `app/build.gradle.kts`, and Git history were left intact. To roll back at any time:
1. Checkout the pre-migration commit/branch (or restore the backed-up Firebase files documented in `backup-firebase/README.md`: `docs/app.js`, `app/src/main/java/com/example/data/NovaKenoRepository.kt`, `GoogleAuthHelper.kt`, `MainActivity.kt`, `AuthScreen.kt`, `NovaKenoViewModel.kt`).
2. Push to `main` — GitHub Pages and the Android build revert cleanly with zero UI or Gradle changes needed.
3. Pause Supabase `pg_cron` jobs if you temporarily stop using Supabase.
