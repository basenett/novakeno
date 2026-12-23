#!/usr/bin/env node
/**
 * NovaKeno — Stage 6 Firestore -> Supabase Migration & Wallet Reconciliation Script
 *
 * SAFETY DEFAULTS:
 *   - Runs in --dry-run mode by default (NO writes to Supabase).
 *   - NEVER guesses balances for accounts whose Firestore balance does not match
 *     their ledger sum (including R8080); lists them in UNRECONCILED_ACCOUNTS
 *     for manual Pro Admin verification.
 *   - Reads ALL secrets strictly from environment variables (never hardcoded).
 *
 * USAGE:
 *   # 1. Dry-run from an exported JSON file (recommended first step):
 *   node scripts/migrate-firestore-to-supabase.mjs --dry-run --export-file=./firestore-export.json
 *
 *   # 2. Dry-run directly from live Firestore (requires Firebase service account JSON):
 *   FIREBASE_SERVICE_ACCOUNT_JSON=./firebase-sa.json \
 *     node scripts/migrate-firestore-to-supabase.mjs --dry-run
 *
 *   # 3. Execute live migration into Supabase (after reviewing reconciliation report):
 *   SUPABASE_URL=https://gmwpcktgbmimtkhkllka.supabase.co \
 *   SUPABASE_SERVICE_ROLE_KEY=eyJ... \
 *   FIREBASE_SERVICE_ACCOUNT_JSON=./firebase-sa.json \
 *     node scripts/migrate-firestore-to-supabase.mjs --execute
 *
 *   # Optional: include unreconciled accounts ONLY if you explicitly pass
 *   # --allow-unreconciled-opening-balance (records opening_balance_unreconciled ledger row).
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const args = process.argv.slice(2);
const EXECUTE = args.includes('--execute');
const DRY_RUN = !EXECUTE || args.includes('--dry-run');
const ALLOW_UNRECONCILED = args.includes('--allow-unreconciled-opening-balance');
const EXPORT_FILE_ARG = args.find((a) => a.startsWith('--export-file='))?.split('=')[1] || '';
const REPORT_PATH = args.find((a) => a.startsWith('--report='))?.split('=')[1]
  || 'migration-reconciliation-report.json';

const SUPABASE_URL = (process.env.SUPABASE_URL || 'https://gmwpcktgbmimtkhkllka.supabase.co').replace(/\/$/, '');
const SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const BOOTSTRAP_ADMIN_EMAIL = (process.env.BOOTSTRAP_ADMIN_EMAIL || 'rayanitawfiq@gmail.com').toLowerCase();
const SYNTHETIC_DOMAIN = 'novakeno.app';

// ---------------------------------------------------------------------------
// 1. Firestore Value Decoder + Zero-Dependency Service Account OAuth2 Reader
// ---------------------------------------------------------------------------

function decodeFirestoreValue(val) {
  if (!val || typeof val !== 'object') return val;
  if ('stringValue' in val) return val.stringValue;
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    return (val.arrayValue?.values || []).map(decodeFirestoreValue);
  }
  if ('mapValue' in val) {
    const out = {};
    for (const [k, v] of Object.entries(val.mapValue?.fields || {})) {
      out[k] = decodeFirestoreValue(v);
    }
    return out;
  }
  return val;
}

function decodeFirestoreDoc(doc) {
  const id = (doc.name || '').split('/').pop();
  const data = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    data[k] = decodeFirestoreValue(v);
  }
  return { id, ...data };
}

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/datastore',
    aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600,
  }));
  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  const sig = signer.sign(sa.private_key, 'base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const resp = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: `${unsigned}.${sig}`,
    }),
  });
  const json = await resp.json();
  if (!resp.ok || !json.access_token) {
    throw new Error(`Failed to obtain Google OAuth token: ${JSON.stringify(json)}`);
  }
  return json.access_token;
}

async function fetchFirestoreCollection(projectId, accessToken, collectionPath, databaseId = '(default)') {
  const docs = [];
  let pageToken = '';
  const base = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(databaseId)}/documents/${collectionPath}`;
  do {
    const url = `${base}?pageSize=300${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`;
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (resp.status === 404) return docs;
    const json = await resp.json();
    if (!resp.ok) {
      throw new Error(`Firestore read failed on ${collectionPath} (${resp.status}): ${JSON.stringify(json)}`);
    }
    for (const d of json.documents || []) {
      docs.push(decodeFirestoreDoc(d));
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);
  return docs;
}

async function loadFirestoreSnapshot() {
  if (EXPORT_FILE_ARG) {
    const abs = path.resolve(EXPORT_FILE_ARG);
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    console.log(`[Source] Loaded Firestore export JSON from ${abs}`);
    return {
      users: raw.users || [],
      keno_rounds: raw.keno_rounds || [],
      keno_tickets: raw.keno_tickets || [],
      wallet_requests: raw.wallet_requests || [],
      balance_logs: raw.balance_logs || [],
      promo_codes: raw.promo_codes || [],
      payment_methods: raw.payment_methods || [],
      notifications: raw.notifications || [],
      support_chats: raw.support_chats || [],
      support_messages: raw.support_messages || [],
      admin_members: raw.admin_members || [],
      config: raw.config || [],
    };
  }

  const saEnv = process.env.FIREBASE_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_APPLICATION_CREDENTIALS || '';
  if (!saEnv) {
    throw new Error(
      'Missing source data. Provide --export-file=./firestore-export.json OR set FIREBASE_SERVICE_ACCOUNT_JSON=/path/to/serviceAccount.json'
    );
  }
  const sa = saEnv.trim().startsWith('{')
    ? JSON.parse(saEnv)
    : JSON.parse(fs.readFileSync(path.resolve(saEnv), 'utf8'));
  const dbId = process.env.FIRESTORE_DATABASE_ID || '(default)';
  console.log(`[Source] Exporting live Firestore project=${sa.project_id} database=${dbId}...`);
  const token = await getGoogleAccessToken(sa);

  const [
    users,
    keno_rounds,
    keno_tickets,
    wallet_requests,
    balance_logs,
    promo_codes,
    payment_methods,
    notifications,
    support_chats,
    admin_members,
    config,
  ] = await Promise.all([
    fetchFirestoreCollection(sa.project_id, token, 'users', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'keno_rounds', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'keno_tickets', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'wallet_requests', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'balance_logs', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'promo_codes', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'payment_methods', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'notifications', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'support_chats', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'admin_members', dbId),
    fetchFirestoreCollection(sa.project_id, token, 'config', dbId),
  ]);

  const support_messages = [];
  for (const chat of support_chats) {
    const msgs = await fetchFirestoreCollection(sa.project_id, token, `support_chats/${chat.id}/messages`, dbId);
    for (const m of msgs) {
      support_messages.push({ ...m, chatId: chat.id });
    }
  }

  return {
    users,
    keno_rounds,
    keno_tickets,
    wallet_requests,
    balance_logs,
    promo_codes,
    payment_methods,
    notifications,
    support_chats,
    support_messages,
    admin_members,
    config,
  };
}

// ---------------------------------------------------------------------------
// 2. Wallet vs Ledger Reconciliation Engine (NEVER guesses balances!)
// ---------------------------------------------------------------------------

function normalizeIso(ts) {
  if (!ts) return new Date().toISOString();
  if (typeof ts === 'string') {
    const d = new Date(ts);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }
  if (typeof ts === 'number') {
    return new Date(ts > 1e12 ? ts : ts * 1000).toISOString();
  }
  if (typeof ts === 'object' && ('_seconds' in ts || 'seconds' in ts)) {
    const secs = Number(ts._seconds ?? ts.seconds ?? 0);
    return new Date(secs * 1000).toISOString();
  }
  return new Date().toISOString();
}

function normalizeEmail(user) {
  const raw = String(user.email || '').trim().toLowerCase();
  if (raw && raw.includes('@')) return raw;
  const uname = String(user.username || user.displayName || user.id || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '');
  return uname ? `${uname}@${SYNTHETIC_DOMAIN}` : `${user.id}@${SYNTHETIC_DOMAIN}`;
}

function isFlaggedSpecialAccount(user) {
  const haystack = `${user.id || ''} ${user.email || ''} ${user.username || ''} ${user.displayName || ''}`.toLowerCase();
  return haystack.includes('r8080');
}

function reconcileWallets(snapshot) {
  const logsByUid = new Map();
  for (const log of snapshot.balance_logs) {
    const uid = log.userId || log.uid;
    if (!uid) continue;
    if (!logsByUid.has(uid)) logsByUid.set(uid, []);
    logsByUid.get(uid).push(log);
  }

  const ticketsByUid = new Map();
  for (const t of snapshot.keno_tickets) {
    const uid = t.userId || t.uid;
    if (!uid) continue;
    if (!ticketsByUid.has(uid)) ticketsByUid.set(uid, []);
    ticketsByUid.get(uid).push(t);
  }

  const requestsByUid = new Map();
  for (const r of snapshot.wallet_requests) {
    const uid = r.userId || r.uid;
    if (!uid) continue;
    if (!requestsByUid.has(uid)) requestsByUid.set(uid, []);
    requestsByUid.get(uid).push(r);
  }

  const reconciled = [];
  const unreconciled = [];

  for (const user of snapshot.users) {
    const uid = user.id;
    const email = normalizeEmail(user);
    const firestoreBalance = Math.trunc(Number(user.balance ?? 0));

    // Reconstruct expected net balance from ALL auditable Firestore sources:
    // 1) Admin balance logs (explicit amountChange)
    // 2) Approved deposits (+) and approved withdrawals (-)
    // 3) Non-cancelled bets (-stake) and settled payouts (+payout)
    const userLogs = (logsByUid.get(uid) || []).slice().sort(
      (a, b) => new Date(normalizeIso(a.createdAt)).getTime() - new Date(normalizeIso(b.createdAt)).getTime()
    );
    const userTickets = ticketsByUid.get(uid) || [];
    const userReqs = requestsByUid.get(uid) || [];

    const adminLogSum = userLogs.reduce((acc, l) => acc + Math.trunc(Number(l.amountChange ?? l.amount ?? 0)), 0);
    const approvedDepositSum = userReqs
      .filter((r) => String(r.type || '').toUpperCase() === 'DEPOSIT' && String(r.status || '').toUpperCase() === 'APPROVED')
      .reduce((acc, r) => acc + Math.trunc(Number(r.amount ?? 0)), 0);
    const approvedWithdrawSum = userReqs
      .filter((r) => String(r.type || '').toUpperCase() === 'WITHDRAW' && String(r.status || '').toUpperCase() === 'APPROVED')
      .reduce((acc, r) => acc + Math.trunc(Number(r.amount ?? 0)), 0);
    const pendingWithdrawHoldSum = userReqs
      .filter((r) => String(r.type || '').toUpperCase() === 'WITHDRAW' && String(r.status || '').toUpperCase() === 'PENDING')
      .reduce((acc, r) => acc + Math.trunc(Number(r.amount ?? 0)), 0);

    const activeBetsStakeSum = userTickets
      .filter((t) => String(t.status || '').toUpperCase() !== 'CANCELLED')
      .reduce((acc, t) => acc + Math.trunc(Number(t.stake ?? 0)), 0);
    const settledPayoutSum = userTickets
      .filter((t) => ['WON', 'SETTLED'].includes(String(t.status || '').toUpperCase()))
      .reduce((acc, t) => acc + Math.trunc(Number(t.payout ?? 0)), 0);

    // Note: in legacy Firestore, admin approvals sometimes also wrote a balance_log,
    // so we compute BOTH pure-event sum and balance_logs-only sum and check exact matches.
    const derivedFromEvents = approvedDepositSum - approvedWithdrawSum - pendingWithdrawHoldSum - activeBetsStakeSum + settledPayoutSum + adminLogSum;
    const derivedWithoutDupAdmin = approvedDepositSum - approvedWithdrawSum - pendingWithdrawHoldSum - activeBetsStakeSum + settledPayoutSum;

    const latestLogAfter = userLogs.length > 0
      ? Math.trunc(Number(userLogs[userLogs.length - 1].newBalance ?? NaN))
      : null;

    const reasons = [];
    if (firestoreBalance < 0) {
      reasons.push(`NEGATIVE_BALANCE (${firestoreBalance})`);
    }
    if (isFlaggedSpecialAccount(user)) {
      reasons.push('MANDATORY_MANUAL_AUDIT_R8080 (historical flicker account)');
    }

    const exactEventMatch = (firestoreBalance === derivedFromEvents) || (firestoreBalance === derivedWithoutDupAdmin);
    const zeroCleanAccount = firestoreBalance === 0 && userLogs.length === 0 && userTickets.length === 0 && userReqs.length === 0;

    if (!exactEventMatch && !zeroCleanAccount) {
      reasons.push(
        `BALANCE_MISMATCH: firestore=${firestoreBalance}, events+logs=${derivedFromEvents}, eventsOnly=${derivedWithoutDupAdmin}, latestLogAfter=${latestLogAfter}`
      );
    }

    const entry = {
      firebaseUid: uid,
      email,
      displayName: user.displayName || user.username || email.split('@')[0],
      firestoreBalance,
      derivedFromEvents,
      derivedWithoutDupAdmin,
      deltaFromEvents: firestoreBalance - derivedFromEvents,
      adminLogCount: userLogs.length,
      ticketCount: userTickets.length,
      walletRequestCount: userReqs.length,
      reasons,
    };

    if (reasons.length > 0) {
      unreconciled.push(entry);
    } else {
      reconciled.push(entry);
    }
  }

  return { reconciled, unreconciled };
}

// ---------------------------------------------------------------------------
// 3. Supabase Admin REST Helpers (Service Role ONLY via env var)
// ---------------------------------------------------------------------------

async function supabaseAdminFetch(endpoint, { method = 'GET', body, prefer } = {}) {
  const headers = {
    apikey: SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
    'Content-Type': 'application/json',
  };
  if (prefer) headers.Prefer = prefer;
  const resp = await fetch(`${SUPABASE_URL}${endpoint}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await resp.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  if (!resp.ok) {
    throw new Error(`Supabase ${method} ${endpoint} failed (${resp.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

async function listAllSupabaseAuthUsersByEmail() {
  const byEmail = new Map();
  let page = 1;
  while (true) {
    const res = await supabaseAdminFetch(`/auth/v1/admin/users?page=${page}&per_page=200`);
    const users = res?.users || [];
    for (const u of users) {
      if (u.email) byEmail.set(u.email.toLowerCase(), u);
    }
    if (users.length < 200) break;
    page++;
  }
  return byEmail;
}

async function ensureSupabaseAuthUser(existingByEmail, user) {
  const email = normalizeEmail(user);
  const existing = existingByEmail.get(email);
  if (existing) return existing.id;

  const tempPassword = `Nova_${crypto.randomBytes(16).toString('hex')}!`;
  const created = await supabaseAdminFetch('/auth/v1/admin/users', {
    method: 'POST',
    body: {
      email,
      password: tempPassword,
      email_confirm: true,
      user_metadata: {
        full_name: user.displayName || email.split('@')[0],
        avatar_url: user.avatarUrl || null,
        legacy_firebase_uid: user.id,
      },
    },
  });
  const newId = created?.id || created?.user?.id;
  if (!newId) throw new Error(`Failed to create Supabase Auth user for ${email}`);
  existingByEmail.set(email, { id: newId, email });
  return newId;
}

async function upsertRows(table, rows, onConflict) {
  if (!rows.length) return;
  const chunkSize = 200;
  for (let i = 0; i < rows.length; i += chunkSize) {
    const chunk = rows.slice(i, i + chunkSize);
    const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
    await supabaseAdminFetch(`/rest/v1/${table}${qs}`, {
      method: 'POST',
      prefer: 'resolution=merge-duplicates,return=minimal',
      body: chunk,
    });
  }
}

// ---------------------------------------------------------------------------
// 4. Main Runner
// ---------------------------------------------------------------------------

async function main() {
  console.log('====================================================================');
  console.log(`NovaKeno Firestore -> Supabase Migration (${DRY_RUN ? 'DRY-RUN MODE' : 'LIVE EXECUTE MODE'})`);
  console.log('====================================================================');

  const snapshot = await loadFirestoreSnapshot();
  console.log('[Snapshot Counts]', {
    users: snapshot.users.length,
    keno_rounds: snapshot.keno_rounds.length,
    keno_tickets: snapshot.keno_tickets.length,
    wallet_requests: snapshot.wallet_requests.length,
    balance_logs: snapshot.balance_logs.length,
    promo_codes: snapshot.promo_codes.length,
    payment_methods: snapshot.payment_methods.length,
    notifications: snapshot.notifications.length,
    support_chats: snapshot.support_chats.length,
    support_messages: snapshot.support_messages.length,
    admin_members: snapshot.admin_members.length,
    config: snapshot.config.length,
  });

  const { reconciled, unreconciled } = reconcileWallets(snapshot);
  const report = {
    generatedAt: new Date().toISOString(),
    mode: DRY_RUN ? 'dry-run' : 'execute',
    summary: {
      totalUsers: snapshot.users.length,
      reconciledCount: reconciled.length,
      unreconciledCount: unreconciled.length,
      totalReconciledIqd: reconciled.reduce((s, r) => s + r.firestoreBalance, 0),
      totalUnreconciledIqd: unreconciled.reduce((s, r) => s + r.firestoreBalance, 0),
    },
    unreconciledAccounts: unreconciled,
    reconciledAccounts: reconciled,
  };

  fs.writeFileSync(path.resolve(REPORT_PATH), JSON.stringify(report, null, 2));
  console.log(`\n[Reconciliation] Reconciled: ${reconciled.length} | Unreconciled (needs review): ${unreconciled.length}`);
  console.log(`[Reconciliation] Full report written to: ${path.resolve(REPORT_PATH)}`);

  if (unreconciled.length > 0) {
    console.log('\n!!! ACCOUNTS THAT CANNOT BE RECONCILED AUTOMATICALLY (DO NOT GUESS) !!!');
    for (const acc of unreconciled) {
      console.log(
        `  - ${acc.displayName} <${acc.email}> (firebaseUid=${acc.firebaseUid}) | firestore=${acc.firestoreBalance} IQD | derived=${acc.derivedFromEvents} IQD | delta=${acc.deltaFromEvents} | ${acc.reasons.join('; ')}`
      );
    }
  }

  if (DRY_RUN) {
    console.log('\n[DRY-RUN COMPLETE] Zero rows written to Supabase.');
    console.log('Review the reconciliation report above, resolve any flagged accounts (including R8080),');
    console.log('then re-run with --execute (and SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY in env).');
    return;
  }

  if (!SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY env var is required for --execute mode.');
  }

  console.log('\n[Execute] Syncing Supabase Auth users by email...');
  const authByEmail = await listAllSupabaseAuthUsersByEmail();
  const uidMap = new Map();
  const unreconciledSet = new Set(unreconciled.map((u) => u.firebaseUid));

  for (const user of snapshot.users) {
    const sbUid = await ensureSupabaseAuthUser(authByEmail, user);
    uidMap.set(user.id, sbUid);
  }
  console.log(`[Execute] Mapped ${uidMap.size} users to Supabase Auth UUIDs.`);

  // 4.1 Profiles & Roles
  const profileRows = [];
  const roleRows = [];
  const adminByUid = new Map(snapshot.admin_members.map((a) => [a.uid || a.id, a]));

  for (const user of snapshot.users) {
    const sbUid = uidMap.get(user.id);
    const email = normalizeEmail(user);
    profileRows.push({
      id: sbUid,
      email,
      display_name: user.displayName || email.split('@')[0],
      username: user.username || null,
      avatar_url: user.avatarUrl || null,
      date_of_birth: user.dateOfBirth || null,
      legacy_firebase_uid: user.id,
      is_blocked: Boolean(user.isBlocked),
      created_at: normalizeIso(user.createdAt),
    });

    const am = adminByUid.get(user.id);
    if (email === BOOTSTRAP_ADMIN_EMAIL || String(user.role || '').toLowerCase() === 'pro_admin') {
      roleRows.push({ user_id: sbUid, role: 'pro_admin', normal_admin_balance: 0 });
    } else if (am && String(am.role || '').toLowerCase() === 'normal_admin') {
      roleRows.push({
        user_id: sbUid,
        role: 'normal_admin',
        normal_admin_balance: Math.trunc(Number(am.adminBalance ?? 0)),
      });
    } else if (am && String(am.role || '').toLowerCase() === 'pro_admin') {
      roleRows.push({ user_id: sbUid, role: 'pro_admin', normal_admin_balance: 0 });
    }
  }
  await upsertRows('profiles', profileRows, 'id');
  await upsertRows('user_roles', roleRows, 'user_id');

  // 4.2 Wallets + Opening Ledger Entry (strictly reconciled unless explicitly overridden)
  const walletRows = [];
  const openingLedgerRows = [];
  for (const user of snapshot.users) {
    const sbUid = uidMap.get(user.id);
    const isUnreconciled = unreconciledSet.has(user.id);
    if (isUnreconciled && !ALLOW_UNRECONCILED) {
      // Leave wallet at 0 IQD until Pro Admin verifies & credits exact reconciled amount.
      walletRows.push({ user_id: sbUid, balance: 0, version: 1 });
      continue;
    }
    const bal = Math.max(0, Math.trunc(Number(user.balance ?? 0)));
    walletRows.push({ user_id: sbUid, balance: bal, version: 1 });
    if (bal > 0) {
      openingLedgerRows.push({
        user_id: sbUid,
        type: isUnreconciled ? 'migration_unreconciled_opening' : 'migration_opening',
        amount: bal,
        balance_before: 0,
        balance_after: bal,
        ref_id: `migration:opening:${user.id}`,
        note: isUnreconciled
          ? 'Imported opening balance (flagged unreconciled during migration)'
          : 'Reconciled opening balance migrated from Firestore',
        created_at: new Date().toISOString(),
      });
    }
  }
  await upsertRows('wallets', walletRows, 'user_id');
  await upsertRows('ledger', openingLedgerRows, 'ref_id');

  // 4.3 Rounds
  const roundRows = snapshot.keno_rounds
    .filter((r) => Number(r.roundNumber || r.id) > 0 && Array.isArray(r.drawnNumbers) && r.drawnNumbers.length === 20)
    .map((r) => {
      const roundNum = Math.trunc(Number(r.roundNumber || r.id));
      const drawnAt = normalizeIso(r.drawnAt || r.createdAt);
      return {
        id: roundNum,
        status: 'settled',
        starts_at: drawnAt,
        locks_at: drawnAt,
        draws_at: drawnAt,
        numbers: r.drawnNumbers.map((n) => Math.trunc(Number(n))),
        boost_multiplier: Number(r.boostMultiplier ?? 1),
      };
    });
  await upsertRows('rounds', roundRows, 'id');

  // 4.4 Bets (historical tickets — mapped to existing Supabase users)
  const betRows = [];
  for (const t of snapshot.keno_tickets) {
    const sbUid = uidMap.get(t.userId);
    if (!sbUid) continue;
    const statusMap = {
      PENDING: 'open',
      WON: 'settled',
      LOST: 'settled',
      CANCELLED: 'cancelled',
      SETTLED: 'settled',
    };
    betRows.push({
      user_id: sbUid,
      round_id: Math.trunc(Number(t.roundNumber || 0)),
      picks: Array.isArray(t.selectedNumbers) ? t.selectedNumbers.map((n) => Math.trunc(Number(n))) : [],
      bet_type: String(t.betType || 'NORMAL').toUpperCase(),
      stake: Math.trunc(Number(t.stake ?? 0)),
      status: statusMap[String(t.status || 'SETTLED').toUpperCase()] || 'settled',
      payout: Math.trunc(Number(t.payout ?? 0)),
      hits: Math.trunc(Number(t.hits ?? 0)),
      request_id: `legacy_ticket:${t.id}`,
      created_at: normalizeIso(t.createdAt),
    });
  }
  await upsertRows('bets', betRows, 'request_id');

  // 4.5 Deposits & Withdrawals
  const depositRows = [];
  const withdrawalRows = [];
  for (const r of snapshot.wallet_requests) {
    const sbUid = uidMap.get(r.userId);
    if (!sbUid) continue;
    const status = String(r.status || 'PENDING').toLowerCase();
    const base = {
      user_id: sbUid,
      amount: Math.trunc(Number(r.amount ?? 0)),
      method: r.paymentMethodName || r.method || 'Bank/Wallet',
      account_info: r.accountNumber || r.senderAccount || '',
      receipt_url: r.receiptImageUrl || r.receiptBase64 || null,
      status: ['pending', 'approved', 'rejected'].includes(status) ? status : 'pending',
      admin_note: r.adminNote || null,
      request_id: `legacy_req:${r.id}`,
      created_at: normalizeIso(r.createdAt),
    };
    if (String(r.type || '').toUpperCase() === 'WITHDRAW') {
      withdrawalRows.push(base);
    } else {
      depositRows.push(base);
    }
  }
  await upsertRows('deposits', depositRows, 'request_id');
  await upsertRows('withdrawals', withdrawalRows, 'request_id');

  // 4.6 Promo Codes & Payment Methods
  const promoRows = snapshot.promo_codes.map((p) => ({
    code: String(p.code || p.id).trim().toUpperCase(),
    reward_amount: Math.trunc(Number(p.rewardAmount ?? p.amount ?? 0)),
    max_uses: Math.trunc(Number(p.maxUses ?? 100)),
    used_count: Math.trunc(Number(p.usedCount ?? 0)),
    is_active: p.isActive !== false,
    expires_at: p.expiresAt ? normalizeIso(p.expiresAt) : null,
  }));
  await upsertRows('promo_codes', promoRows, 'code');

  const pmRows = snapshot.payment_methods.map((pm) => ({
    id: pm.id,
    name: pm.name || 'Method',
    account_holder: pm.accountHolder || '',
    account_number: pm.accountNumber || '',
    logo_url: pm.logoUrl || null,
    qr_url: pm.qrUrl || null,
    notes: pm.notes || '',
    deposit_enabled: pm.depositEnabled !== false,
    withdraw_enabled: pm.withdrawEnabled !== false,
    is_active: pm.isActive !== false,
  }));
  await upsertRows('payment_methods', pmRows, 'id');

  // 4.7 Game Config & Telegram Integration Settings
  for (const cfgDoc of snapshot.config) {
    if (cfgDoc.id === 'game_settings') {
      const { id: _id, ...rest } = cfgDoc;
      await supabaseAdminFetch('/rest/v1/config?key=eq.game_settings', {
        method: 'PATCH',
        prefer: 'return=minimal',
        body: { value: rest, updated_at: new Date().toISOString() },
      });
    } else if (cfgDoc.id === 'telegram_bot') {
      const { id: _id, ...rest } = cfgDoc;
      await upsertRows('integration_settings', [{ key: 'telegram_bot', value: rest }], 'key');
    }
  }

  // 4.8 Post-migration Postgres integrity verification
  const verify = await supabaseAdminFetch('/rest/v1/rpc/check_all_wallet_mismatches', {
    method: 'POST',
    body: {},
  });
  console.log('\n[Execute] Migration finished! Post-migration mismatch check:', verify);
  if (unreconciled.length > 0 && !ALLOW_UNRECONCILED) {
    console.log(
      `[Reminder] ${unreconciled.length} unreconciled account(s) were initialized to 0 IQD so no balances were guessed. Verify each in ${REPORT_PATH} and credit exact amounts via Admin Panel.`
    );
  }
}

main().catch((err) => {
  console.error('[Migration Error]', err.message || err);
  process.exit(1);
});
