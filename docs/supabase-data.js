// NovaKeno Supabase Data Layer (Web)
// Replaces Firestore listeners & client-side transactions with:
//   1. Single version-guarded BalanceStore (ONE wallet subscription, zero localStorage/SW balance cache)
//   2. Minimal scoped Realtime channels (own wallet, active rounds, live config, own bets, own alerts)
//   3. Server-synchronized countdown clock (ONE get_server_time RPC + local ticks)
//   4. Atomic, idempotent PostgreSQL SECURITY DEFINER RPCs for all money operations
//   5. Lazy-loaded, paginated Dashboard & Admin queries (20-50 rows on demand)

import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import {
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  BOOTSTRAP_ADMIN_EMAIL,
  USERNAME_SYNTHETIC_DOMAIN,
  isSupabaseConfigured
} from './supabase-config.js?v=2';
import { DEFAULT_GAME_CONFIG, normalizeGameConfig, normalizeSupportChannel } from './keno-config.js?v=22';

export { SUPABASE_URL, BOOTSTRAP_ADMIN_EMAIL, USERNAME_SYNTHETIC_DOMAIN, isSupabaseConfigured };

// --- DEADLOCK-PROOF IN-PROCESS AUTH LOCK (Fixes Safari iOS navigator.locks hangs) ---
function createSafeAuthLock(timeoutMs = 4500) {
  const queues = new Map();
  return async (name, _acquireTimeout, fn) => {
    const prev = queues.get(name) || Promise.resolve();
    let release;
    const next = new Promise((resolve) => { release = resolve; });
    queues.set(name, prev.then(() => next, () => next));

    // Wait for prior holder, capped so a stalled lock can never permanently freeze login
    await Promise.race([
      prev.catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, timeoutMs))
    ]);

    try {
      return await fn();
    } finally {
      release();
      if (queues.get(name) === next) {
        queues.delete(name);
      }
    }
  };
}

// Wrap localStorage safely for strict Safari private/quota edge cases
const safeAuthStorage = (() => {
  const mem = new Map();
  return {
    getItem(key) {
      try {
        if (typeof localStorage !== 'undefined') return localStorage.getItem(key);
      } catch (_) {}
      return mem.has(key) ? mem.get(key) : null;
    },
    setItem(key, value) {
      try {
        if (typeof localStorage !== 'undefined') localStorage.setItem(key, value);
      } catch (_) {}
      mem.set(key, String(value));
    },
    removeItem(key) {
      try {
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      } catch (_) {}
      mem.delete(key);
    }
  };
})();

const EXPLICIT_SIGNOUT_KEY = 'novakeno_explicit_signout_v1';

// Main browser Supabase client (persists Auth JWT session only — NEVER caches balance)
// Preserves default storageKey (`sb-gmwpcktgbmimtkhkllka-auth-token`) so existing users stay signed in.
export const supabase = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storage: safeAuthStorage,
        lock: createSafeAuthLock(4500)
      },
      realtime: {
        params: { eventsPerSecond: 5 }
      }
    })
  : null;

// Non-persisted worker client used only as fallback if admin-create-user Edge Function is not deployed yet
const workerClient = isSupabaseConfigured()
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'novakeno_admin_worker_ephemeral',
        lock: createSafeAuthLock(4500)
      }
    })
  : null;

// --- TIMESTAMP COMPATIBILITY ADAPTER (keeps all existing UI date formatters untouched) ---
export function toCompatTimestamp(isoOrDate) {
  if (!isoOrDate) return null;
  if (typeof isoOrDate === 'object' && typeof isoOrDate.toMillis === 'function') return isoOrDate;
  const ms = isoOrDate instanceof Date ? isoOrDate.getTime() : Date.parse(String(isoOrDate));
  if (!Number.isFinite(ms)) return null;
  return {
    seconds: Math.floor(ms / 1000),
    nanoseconds: (ms % 1000) * 1_000_000,
    toMillis: () => ms,
    toDate: () => new Date(ms)
  };
}

export function newRequestId(prefix = 'req') {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

// --- SERVER CLOCK OFFSET (1 RPC per session, local countdown afterwards) ---
let serverClockOffsetMs = 0;
let serverClockSyncedAtMs = 0;

export async function syncServerClock(force = false) {
  if (!supabase) return serverClockOffsetMs;
  const now = Date.now();
  if (!force && serverClockSyncedAtMs > 0 && now - serverClockSyncedAtMs < 5 * 60 * 1000) {
    return serverClockOffsetMs;
  }
  try {
    const t0 = Date.now();
    const { data, error } = await supabase.rpc('get_server_time');
    const t1 = Date.now();
    if (!error && data && Number.isFinite(Number(data.epoch_ms))) {
      const rttHalf = Math.round((t1 - t0) / 2);
      serverClockOffsetMs = Number(data.epoch_ms) + rttHalf - t1;
      serverClockSyncedAtMs = t1;
    }
  } catch (_) {}
  return serverClockOffsetMs;
}

export function getServerNowMs() {
  return Date.now() + serverClockOffsetMs;
}

// --- SINGLE VERSION-GUARDED BALANCE STORE (Eliminates all balance flicker) ---
class BalanceStore {
  constructor() {
    this._userId = null;
    this._balance = 0;
    this._version = -1;
    this._pendingDelta = 0;
    this._listeners = new Set();
    this._channel = null;
  }

  get balance() {
    return Math.max(0, Math.round(this._balance + this._pendingDelta));
  }

  get serverBalance() {
    return this._balance;
  }

  get version() {
    return this._version;
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit() {
    const snap = {
      balance: this.balance,
      serverBalance: this._balance,
      version: this._version,
      pendingDelta: this._pendingDelta
    };
    this._listeners.forEach((fn) => {
      try { fn(snap); } catch (_) {}
    });
  }

  reset() {
    this.stop();
    this._userId = null;
    this._balance = 0;
    this._version = -1;
    this._pendingDelta = 0;
    this._emit();
  }

  // Authoritative server value — rejects stale older versions!
  applyServer(balance, version) {
    const numBal = Math.max(0, Math.round(Number(balance ?? 0)));
    const numVer = Number.isFinite(Number(version)) ? Number(version) : this._version;
    if (this._version >= 0 && numVer < this._version) {
      return false; // Drop stale out-of-order snapshot
    }
    this._balance = numBal;
    this._version = Math.max(this._version, numVer);
    this._pendingDelta = 0;
    this._emit();
    return true;
  }

  // Temporary pending optimistic delta — always replaced by applyServer() or cleared on error
  setPendingDelta(delta) {
    this._pendingDelta = Math.round(Number(delta || 0));
    this._emit();
  }

  clearPendingDelta() {
    if (this._pendingDelta !== 0) {
      this._pendingDelta = 0;
      this._emit();
    }
  }

  async start(userId) {
    this.stop();
    this._userId = userId;
    this._version = -1;
    this._pendingDelta = 0;
    if (!supabase || !userId) return;

    const { data } = await supabase
      .from('wallets')
      .select('balance, version')
      .eq('user_id', userId)
      .maybeSingle();

    if (data && this._userId === userId) {
      this.applyServer(data.balance, data.version);
    }

    this._channel = supabase
      .channel(`wallet_self_${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'wallets',
          filter: `user_id=eq.${userId}`
        },
        (payload) => {
          const row = payload?.new;
          if (row && row.user_id === this._userId) {
            this.applyServer(row.balance, row.version);
          }
        }
      )
      .subscribe();
  }

  async refresh() {
    if (!supabase || !this._userId) return;
    const { data } = await supabase
      .from('wallets')
      .select('balance, version')
      .eq('user_id', this._userId)
      .maybeSingle();
    if (data) {
      this.applyServer(data.balance, data.version);
    }
  }

  stop() {
    if (this._channel && supabase) {
      supabase.removeChannel(this._channel).catch(() => {});
    }
    this._channel = null;
  }
}

export const balanceStore = new BalanceStore();

// --- ROW MAPPERS (Postgres snake_case -> existing Web camelCase model) ---
export function mapAuthUser(sbUser) {
  if (!sbUser) return null;
  const meta = sbUser.user_metadata || {};
  const appMeta = sbUser.app_metadata || {};
  const primaryProvider = String(appMeta.provider || '').toLowerCase();
  const providerList = Array.isArray(appMeta.providers)
    ? appMeta.providers.map((p) => String(p || '').toLowerCase()).filter(Boolean)
    : (Array.isArray(sbUser.identities)
        ? sbUser.identities.map((i) => String(i?.provider || '').toLowerCase()).filter(Boolean)
        : []);
  const hasEmailIdentity = primaryProvider === 'email'
    || providerList.includes('email')
    || (Array.isArray(sbUser.identities) && sbUser.identities.some((i) => String(i?.provider || '').toLowerCase() === 'email'));
  const isGoogleOnly = (primaryProvider === 'google' || providerList.includes('google')) && !hasEmailIdentity;
  return {
    uid: sbUser.id,
    id: sbUser.id,
    email: sbUser.email || '',
    displayName: meta.full_name || meta.name || meta.display_name || (sbUser.email || '').split('@')[0] || 'Nova Player',
    photoURL: meta.avatar_url || meta.picture || null,
    emailVerified: Boolean(sbUser.email_confirmed_at || sbUser.confirmed_at),
    provider: primaryProvider,
    providers: providerList,
    hasPasswordProvider: Boolean(hasEmailIdentity && !isGoogleOnly)
  };
}

export function mapProfileRow(row, walletBalance = null, roleRow = null) {
  if (!row) return null;
  return {
    userId: row.id,
    id: row.id,
    displayName: row.display_name || 'Nova Player',
    username: row.username || null,
    email: row.email || '',
    avatarUrl: row.avatar_url || null,
    role: row.role || 'player',
    status: row.status || 'active',
    balance: walletBalance != null ? Math.max(0, Number(walletBalance)) : Math.max(0, Number(row.wallet_balance ?? row.wallets?.balance ?? 0)),
    totalWagered: Number(row.total_wagered || 0),
    totalWon: Number(row.total_won || 0),
    gamesPlayed: Number(row.games_played || 0),
    gamesWon: Number(row.games_won || 0),
    bestMultiplier: Number(row.best_multiplier || 0),
    lastRedeemedCode: row.last_redeemed_code || null,
    createdByAdmin: Boolean(row.created_by_admin),
    createdByUid: row.created_by_uid || null,
    adminTier: roleRow?.admin_tier || null,
    adminBalance: roleRow ? Number(roleRow.admin_balance || 0) : 0,
    notifsReadAtMs: Number(row.notifs_read_at_ms || 0),
    termsAcceptedAt: toCompatTimestamp(row.terms_accepted_at),
    dateOfBirth: row.date_of_birth || null,
    ageVerifiedAt: toCompatTimestamp(row.age_verified_at),
    emailVerifiedAt: toCompatTimestamp(row.email_verified_at),
    forcePasswordReset: Boolean(row.force_password_reset),
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapAdminRoleRow(row) {
  if (!row) return null;
  return {
    id: row.user_id,
    uid: row.user_id,
    userId: row.user_id,
    email: row.email || '',
    displayName: row.display_name || '',
    username: row.username || null,
    adminTier: row.admin_tier || 'pro',
    adminBalance: Number(row.admin_balance || 0),
    disabled: Boolean(row.disabled),
    lastTxUserId: row.last_tx_user_id || null,
    grantedBy: row.granted_by || null,
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapConfigRow(row) {
  if (!row) return normalizeGameConfig(DEFAULT_GAME_CONFIG);
  return normalizeGameConfig({
    ...DEFAULT_GAME_CONFIG,
    roundDurationSeconds: row.round_duration_seconds,
    happyHourMultiplier: Number(row.happy_hour_multiplier),
    autoDrawEnabled: row.auto_draw_enabled,
    proModeBannerText: row.pro_mode_banner_text,
    maintenanceMode: row.maintenance_mode,
    depositMaintenance: row.deposit_maintenance,
    withdrawMaintenance: row.withdraw_maintenance,
    kenoMaintenance: Boolean(row.keno_maintenance),
    maintenanceNote: row.maintenance_note,
    minStake: Number(row.min_stake),
    maxStake: Number(row.max_stake),
    maxBetsPerUserPerRound: Number(row.max_bets_per_user_per_round),
    maxStakePerUserPerRound: Number(row.max_stake_per_user_per_round),
    maxPayoutPerUserPerRound: Number(row.max_payout_per_user_per_round),
    maxPayoutPerRound: Number(row.max_payout_per_round),
    targetRtp: Number(row.target_rtp),
    ballRevealSeconds: Number(row.ball_reveal_seconds),
    minDepositIqd: Number(row.min_deposit_iqd),
    minWithdrawIqd: Number(row.min_withdraw_iqd),
    maxWalletIqd: Number(row.max_wallet_iqd),
    depositProcessingTime: row.deposit_processing_time,
    withdrawProcessingTime: row.withdraw_processing_time,
    contactEmail: row.contact_email,
    termsUpdatedDate: row.terms_updated_date,
    supportChannel: row.support_channel ? normalizeSupportChannel(row.support_channel) : DEFAULT_GAME_CONFIG.supportChannel,
    payoutTable: row.payout_table,
    allInOdds: row.all_in_odds,
    noneInOdds: row.none_in_odds
  });
}

export function mapRoundRow(row) {
  if (!row) return null;
  const rawDrawn = Array.isArray(row.drawn_numbers) ? row.drawn_numbers : (Array.isArray(row.numbers) ? row.numbers : []);
  return {
    id: `round_${row.round_number}`,
    roundNumber: Number(row.round_number),
    drawnNumbers: rawDrawn.map(Number),
    status: row.status || 'OPEN',
    boostMultiplier: Number(row.boost_multiplier || 1.0),
    totalPool: Number(row.total_pool || 0),
    totalPayout: Number(row.total_payout || 0),
    startsAt: toCompatTimestamp(row.opens_at || row.starts_at),
    locksAt: toCompatTimestamp(row.closes_at || row.locks_at),
    drawsAt: toCompatTimestamp(row.draw_started_at || row.draws_at),
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapBetRow(row) {
  if (!row) return null;
  const rawPicks = Array.isArray(row.selected_numbers) ? row.selected_numbers : (Array.isArray(row.picks) ? row.picks : []);
  return {
    id: row.id,
    userId: row.user_id,
    roundNumber: Number(row.round_number),
    selectedNumbers: rawPicks.map(Number),
    drawnNumbers: Array.isArray(row.drawn_numbers) ? row.drawn_numbers.map(Number) : [],
    matchedNumbers: Array.isArray(row.matched_numbers) ? row.matched_numbers.map(Number) : [],
    stake: Number(row.stake || 0),
    multiplier: Number(row.multiplier || 0),
    betType: row.bet_type || 'SYSTEM',
    payout: Number(row.payout || 0),
    rawPayout: Number(row.raw_payout || 0),
    reductionPercent: Number(row.reduction_percent || 0),
    combinations: Number(row.combinations || 1),
    stakePerCombo: Number(row.stake_per_combo || row.stake || 0),
    groupSize: Number(row.group_size || 0),
    status: row.status || 'PENDING',
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapPaymentMethodRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name || '',
    methodType: row.method_type || 'IRAQI_BANK',
    network: row.network || '',
    logoDataUrl: row.logo_data_url || null,
    accountHolderName: row.account_holder_name || '',
    accountNumber: row.account_number || '-',
    qrDataUrl: row.qr_data_url || null,
    notes: row.notes || null,
    depositEnabled: row.deposit_enabled !== false,
    withdrawEnabled: row.withdraw_enabled !== false,
    updatedByUid: row.updated_by || row.updated_by_uid || '',
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapDepositRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    requestId: row.request_id || row.legacy_request_id || String(row.id || '').slice(0, 8),
    userId: row.user_id,
    userName: row.user_name || 'Nova Player',
    userEmail: row.user_email || '',
    type: 'DEPOSIT',
    methodId: row.method_id || null,
    method: row.method_name || '',
    amount: Number(row.amount || 0),
    amountSent: Number(row.amount_sent || row.amount || 0),
    senderAccountName: row.sender_account_name || null,
    accountNumber: row.account_number || '',
    screenshotDataUrl: row.screenshot_data_url || null,
    note: row.note || '',
    adminNote: row.admin_note || null,
    processedByUid: row.processed_by_uid || null,
    status: row.status || 'PENDING',
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapWithdrawalRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    requestId: row.request_id || row.legacy_request_id || String(row.id || '').slice(0, 8),
    userId: row.user_id,
    userName: row.user_name || 'Nova Player',
    userEmail: row.user_email || '',
    type: 'WITHDRAW',
    methodId: row.method_id || null,
    method: row.method_name || '',
    amount: Number(row.amount || 0),
    accountHolderName: row.account_holder_name || null,
    accountNumber: row.account_number || '',
    userQrDataUrl: row.user_qr_data_url || null,
    note: row.note || '',
    adminNote: row.admin_note || null,
    processedByUid: row.processed_by_uid || null,
    status: row.status || 'PENDING',
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapLedgerRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name || 'Player',
    delta: Number(row.amount || 0),
    balanceBefore: Number(row.balance_before || 0),
    balanceAfter: Number(row.balance_after || 0),
    note: row.note || row.type || '',
    logType: row.type || 'ADMIN_ADJUST',
    adminUid: row.actor_id || row.actor_uid || '',
    adminEmail: row.actor_email || '',
    createdAt: toCompatTimestamp(row.created_at)
  };
}

export function mapPromoRedemptionRow(row) {
  if (!row) return null;
  return {
    id: row.id || row.code,
    userId: row.user_id,
    code: row.code,
    rewardCoins: Number(row.reward_coins || 0),
    createdAt: toCompatTimestamp(row.created_at)
  };
}

export function mapNotificationRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    targetType: row.target_type || 'ALL',
    targetUid: row.target_uid || '',
    targetName: row.target_name || '',
    category: row.category || 'ALERT',
    title: row.title || '',
    body: row.body || '',
    badgeText: row.badge_text || null,
    relatedRequestId: row.related_request_id || null,
    walletType: row.wallet_type || null,
    walletStatus: row.wallet_status || null,
    amount: row.amount != null ? Number(row.amount) : null,
    method: row.method || null,
    senderUid: row.sender_uid || '',
    createdAt: toCompatTimestamp(row.created_at)
  };
}

export function mapSupportChatRow(row) {
  if (!row) return null;
  const cid = row.chat_id || row.id || row.user_id || '';
  return {
    id: cid,
    chatId: cid,
    userId: row.user_id || cid,
    userName: row.user_name || 'Player',
    userEmail: row.user_email || '',
    avatarUrl: row.avatar_url || null,
    platform: row.platform || 'Web',
    mode: row.mode || 'LIVE',
    status: row.status || 'OPEN',
    lastMessage: row.last_message || '',
    lastSenderRole: row.last_sender_role || 'USER',
    unreadForAdmin: Number(row.unread_for_admin || 0),
    unreadForUser: Number(row.unread_for_user || 0),
    liveRequestedAt: toCompatTimestamp(row.live_requested_at),
    closedAt: toCompatTimestamp(row.closed_at),
    closedByUid: row.closed_by || row.closed_by_uid || null,
    createdAt: toCompatTimestamp(row.created_at),
    updatedAt: toCompatTimestamp(row.updated_at)
  };
}

export function mapSupportMessageRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    chatId: row.chat_id,
    senderUid: row.sender_uid,
    senderRole: row.sender_role || 'USER',
    senderName: row.sender_name || '',
    text: row.text || '',
    createdAt: toCompatTimestamp(row.created_at)
  };
}

// --- STATIC CONFIG MEMORY + NON-BALANCE LOCAL CACHE (Instant shell paint + 1 Realtime subscription) ---
const CFG_CACHE_KEY = 'novakeno_cfg_cache_v1';
let cachedConfig = (() => {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(CFG_CACHE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return normalizeGameConfig({ ...DEFAULT_GAME_CONFIG, ...parsed });
    }
  } catch (_) {}
  return normalizeGameConfig(DEFAULT_GAME_CONFIG);
})();
let configLoadedOnce = false;
let configChannel = null;
const configListeners = new Set();

function persistPublicConfigCache(cfg) {
  try {
    if (typeof localStorage === 'undefined' || !cfg) return;
    localStorage.setItem(CFG_CACHE_KEY, JSON.stringify({
      roundDurationSeconds: cfg.roundDurationSeconds,
      happyHourMultiplier: cfg.happyHourMultiplier,
      autoDrawEnabled: cfg.autoDrawEnabled,
      proModeBannerText: cfg.proModeBannerText,
      maintenanceMode: Boolean(cfg.maintenanceMode),
      depositMaintenance: Boolean(cfg.depositMaintenance),
      withdrawMaintenance: Boolean(cfg.withdrawMaintenance),
      kenoMaintenance: Boolean(cfg.kenoMaintenance),
      maintenanceNote: String(cfg.maintenanceNote || ''),
      minStake: cfg.minStake,
      maxStake: cfg.maxStake,
      ballRevealSeconds: cfg.ballRevealSeconds,
      targetRtp: cfg.targetRtp,
      ...(cfg.supportChannel ? {
        supportChannel: {
          enabled: cfg.supportChannel.enabled !== false,
          preset: cfg.supportChannel.preset || 'telegram',
          label: cfg.supportChannel.label || '',
          handle: cfg.supportChannel.handle || '',
          url: cfg.supportChannel.url || '',
          logoUrl: (cfg.supportChannel.logoUrl && cfg.supportChannel.logoUrl.length <= 80000) ? cfg.supportChannel.logoUrl : '',
          googleLoginEnabled: cfg.supportChannel.googleLoginEnabled !== false,
          walletTelegramEnabled: cfg.supportChannel.walletTelegramEnabled !== false,
          sportsbookEnabled: cfg.supportChannel.sportsbookEnabled === true
        }
      } : {})
    }));
  } catch (_) {}
}

export function getCachedConfig() {
  return cachedConfig;
}

export function subscribeConfigOnce(onUpdate) {
  if (typeof onUpdate === 'function') {
    configListeners.add(onUpdate);
    onUpdate(cachedConfig);
  }
  if (!supabase) return () => configListeners.delete(onUpdate);

  if (!configChannel) {
    supabase
      .from('config')
      .select('*')
      .eq('id', 'live_settings')
      .maybeSingle()
      .then(({ data }) => {
        if (data) {
          cachedConfig = mapConfigRow(data);
          configLoadedOnce = true;
          persistPublicConfigCache(cachedConfig);
          configListeners.forEach((fn) => { try { fn(cachedConfig); } catch (_) {} });
        }
      })
      .catch(() => {});

    configChannel = supabase
      .channel('public_live_config')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'config', filter: 'id=eq.live_settings' },
        (payload) => {
          if (payload?.new) {
            cachedConfig = mapConfigRow(payload.new);
            configLoadedOnce = true;
            persistPublicConfigCache(cachedConfig);
            configListeners.forEach((fn) => { try { fn(cachedConfig); } catch (_) {} });
          }
        }
      )
      .subscribe();
  }

  return () => {
    configListeners.delete(onUpdate);
  };
}

// --- AUTH OPERATIONS ---
const authSessionListeners = new Set();

function readStoredAuthSessionFallback() {
  try {
    if (typeof localStorage === 'undefined') return null;
    if (safeAuthStorage.getItem(EXPLICIT_SIGNOUT_KEY) === '1') return null;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !/^sb-.*-auth-token$/.test(k)) continue;
      const raw = safeAuthStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const sess = parsed?.currentSession || parsed;
      const userObj = sess?.user || parsed?.user || null;
      const token = sess?.access_token || parsed?.access_token || sess?.refresh_token || parsed?.refresh_token || '';
      if (userObj?.id && typeof userObj.id === 'string' && token) {
        return { user: userObj, access_token: sess?.access_token || parsed?.access_token || '', refresh_token: sess?.refresh_token || parsed?.refresh_token || '' };
      }
    }
  } catch (_) {}
  return null;
}

function getCleanAuthRedirectUrl() {
  try {
    const origin = String(window.location?.origin || '');
    let pathname = String(window.location?.pathname || '/');
    // Strip client-side sportsbook sub-routes so OAuth/reset redirects always match allowed root URL
    if (/\/(overview|livefootbalsport|sportsbook)\/?$/i.test(pathname)) {
      pathname = pathname.replace(/\/(overview|livefootbalsport|sportsbook)\/?$/i, '/') || '/';
    }
    return `${origin}${pathname || '/'}`;
  } catch (_) {
    return 'https://novvabet.com/';
  }
}

export function consumePendingAuthUrlError() {
  try {
    if (typeof window === 'undefined') return null;
    const url = new URL(window.location.href);
    const searchErr = url.searchParams.get('error_description') || url.searchParams.get('error');
    const rawHash = String(url.hash || '').replace(/^#/, '');
    const hashParams = rawHash.includes('=') && !rawHash.startsWith('/') ? new URLSearchParams(rawHash) : null;
    const hashErr = hashParams ? (hashParams.get('error_description') || hashParams.get('error')) : '';
    const msg = String(searchErr || hashErr || '').replace(/\+/g, ' ').trim();
    if (!msg) return null;
    let changed = false;
    ['error', 'error_code', 'error_description'].forEach((k) => {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    });
    if (hashErr) {
      url.hash = '';
      changed = true;
    }
    if (changed && window.history?.replaceState) {
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
    return msg;
  } catch (_) {
    return null;
  }
}

function withAuthTimeout(promise, timeoutMs = 15000, errorCode = 'AUTH_TIMEOUT') {
  let timer = null;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const err = new Error(errorCode);
      err.code = errorCode;
      reject(err);
    }, timeoutMs);
  });
  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function broadcastAuthSession(sessionOrUser, { force = false } = {}) {
  const rawUser = sessionOrUser?.user || (sessionOrUser?.id ? sessionOrUser : null);
  const mapped = rawUser ? (rawUser.uid ? rawUser : mapAuthUser(rawUser)) : null;
  authSessionListeners.forEach((entry) => {
    try {
      entry.emit(mapped, force);
    } catch (_) {}
  });
}

export function syncAuthSessionNow(sessionOrUser) {
  if (sessionOrUser) {
    safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
  }
  broadcastAuthSession(sessionOrUser, { force: true });
}

function isAuthInvalidSessionError(err) {
  const msg = String(err?.message || err || '').toLowerCase();
  return /invalid refresh token|refresh token not found|jwt expired|session not found|user banned|invalid grant/.test(msg);
}

export function onAuthSessionChanged(callback) {
  if (!supabase) {
    callback(null);
    return () => {};
  }

  let lastUid = undefined;
  let lastForceTs = 0;
  let settledFromServer = false;

  const entry = {
    emit(mapped, force = false) {
      const nextUid = mapped?.uid || null;
      const now = Date.now();
      if (!force && nextUid === lastUid) return;
      if (force && nextUid === lastUid && now - lastForceTs < 150) return;
      lastUid = nextUid;
      if (force) lastForceTs = now;
      callback(mapped);
    }
  };
  authSessionListeners.add(entry);

  // Instant frame-0 recovery from stored session token if user did not explicitly sign out
  const storedFallback = readStoredAuthSessionFallback();
  if (storedFallback?.user) {
    const mappedStored = mapAuthUser(storedFallback.user);
    if (mappedStored?.uid) {
      queueMicrotask(() => {
        if (lastUid === undefined) {
          entry.emit(mappedStored, false);
        }
      });
    }
  }

  // Reconcile with Supabase auth state, capped so a slow/stalled request can never trap the user on Sign In
  withAuthTimeout(supabase.auth.getSession(), 4000, 'GET_SESSION_TIMEOUT')
    .then(({ data, error }) => {
      settledFromServer = true;
      const session = data?.session || null;
      if (session?.user) {
        safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
        entry.emit(mapAuthUser(session.user), false);
        return;
      }
      if (error && !isAuthInvalidSessionError(error) && storedFallback?.user) {
        // Transient network/server glitch: preserve valid stored session instead of dumping to Sign In
        entry.emit(mapAuthUser(storedFallback.user), false);
        return;
      }
      entry.emit(null, false);
    })
    .catch((err) => {
      settledFromServer = true;
      if (storedFallback?.user && !isAuthInvalidSessionError(err) && safeAuthStorage.getItem(EXPLICIT_SIGNOUT_KEY) !== '1') {
        entry.emit(mapAuthUser(storedFallback.user), false);
      } else {
        entry.emit(null, false);
      }
    });

  // Safety guard: if neither getSession nor onAuthStateChange resolved within 4.5s and no stored user exists, show Sign In cleanly
  const fallbackTimer = setTimeout(() => {
    if (!settledFromServer && lastUid === undefined) {
      const latestStored = readStoredAuthSessionFallback();
      entry.emit(latestStored?.user ? mapAuthUser(latestStored.user) : null, false);
    }
  }, 4500);

  const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
    settledFromServer = true;
    clearTimeout(fallbackTimer);
    if (event === 'TOKEN_REFRESHED') {
      if (session?.user) safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
      return; // Never tear down listeners on token refresh
    }
    if (event === 'SIGNED_OUT') {
      lastUid = undefined;
      entry.emit(null, true);
      return;
    }
    if (session?.user) {
      safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
      entry.emit(mapAuthUser(session.user), event === 'SIGNED_IN');
      return;
    }
    if (event === 'INITIAL_SESSION' && storedFallback?.user && safeAuthStorage.getItem(EXPLICIT_SIGNOUT_KEY) !== '1') {
      // Wait for getSession() or explicit SIGNED_OUT before clearing a valid stored session
      return;
    }
    entry.emit(null, false);
  });

  return () => {
    clearTimeout(fallbackTimer);
    authSessionListeners.delete(entry);
    sub?.subscription?.unsubscribe?.();
  };
}

let _resumeRecheckInFlight = false;
let _lastResumeRecheckAt = 0;

// Fast, deadlock-proof session check when returning from background / switching apps / BFCache restore
export async function recheckAuthSessionOnResume({ force = false } = {}) {
  if (!supabase) return null;
  if (safeAuthStorage.getItem(EXPLICIT_SIGNOUT_KEY) === '1') return null;

  const stored = readStoredAuthSessionFallback();
  if (stored?.user) {
    // Emit immediately from local token so UI enters the account instantaneously without waiting on network
    broadcastAuthSession(stored.user, { force: false });
  }

  const now = Date.now();
  if (!force && (_resumeRecheckInFlight || now - _lastResumeRecheckAt < 1200)) {
    return stored?.user ? mapAuthUser(stored.user) : null;
  }
  _resumeRecheckInFlight = true;
  _lastResumeRecheckAt = now;
  try {
    const { data, error } = await withAuthTimeout(supabase.auth.getSession(), 4000, 'RESUME_SESSION_TIMEOUT');
    const session = data?.session || null;
    if (session?.user) {
      safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
      const mapped = mapAuthUser(session.user);
      broadcastAuthSession(mapped, { force: false });
      return mapped;
    }
    if (error && isAuthInvalidSessionError(error)) {
      broadcastAuthSession(null, { force: false });
      return null;
    }
    if (!stored?.user) {
      return null;
    }
    return mapAuthUser(stored.user);
  } catch (_) {
    // Preserve valid stored session on transient network failure during wake-up
    return stored?.user ? mapAuthUser(stored.user) : null;
  } finally {
    _resumeRecheckInFlight = false;
  }
}

export async function signInWithGoogleOAuth() {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
  const redirectTo = getCleanAuthRedirectUrl();
  const { error } = await withAuthTimeout(
    supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { prompt: 'select_account' }
      }
    }),
    15000,
    'AUTH_TIMEOUT'
  );
  if (error) throw error;
}

export async function signInWithEmailPassword(email, password) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await withAuthTimeout(
    supabase.auth.signInWithPassword({ email, password }),
    15000,
    'AUTH_TIMEOUT'
  );
  if (error) throw error;
  safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
  const mapped = mapAuthUser(data?.user || data?.session?.user || null);
  if (mapped) {
    broadcastAuthSession(mapped, { force: true });
  }
  return mapped;
}

export async function signOutSession() {
  safeAuthStorage.setItem(EXPLICIT_SIGNOUT_KEY, '1');
  balanceStore.reset();
  if (supabase) {
    await withAuthTimeout(supabase.auth.signOut({ scope: 'local' }), 4000, 'SIGNOUT_TIMEOUT').catch(() => {});
  }
  broadcastAuthSession(null, { force: true });
}

export async function sendPasswordReset(email) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error } = await withAuthTimeout(
    supabase.auth.resetPasswordForEmail(email, {
      redirectTo: getCleanAuthRedirectUrl()
    }),
    15000,
    'AUTH_TIMEOUT'
  );
  if (error) throw error;
}

export async function signUpWithEmailPassword({ email, password, fullName = '', username = '' }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(fullName || '').trim().slice(0, 50);
  const cleanUsername = String(username || '').trim().toLowerCase().slice(0, 32);
  const { data, error } = await withAuthTimeout(
    supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: getCleanAuthRedirectUrl(),
        data: {
          display_name: cleanName || cleanUsername || cleanEmail.split('@')[0],
          full_name: cleanName || cleanUsername || cleanEmail.split('@')[0],
          username: cleanUsername || null
        }
      }
    }),
    15000,
    'AUTH_TIMEOUT'
  );
  if (error) throw error;
  const mapped = mapAuthUser(data?.user || data?.session?.user || null);
  if (data?.session && mapped) {
    safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
    broadcastAuthSession(mapped, { force: true });
  }
  return {
    user: mapped,
    hasSession: Boolean(data?.session),
    needsEmailConfirm: !data?.session
  };
}

function normalizeOtpDigits(raw) {
  return String(raw || '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/\D+/g, '');
}

export async function verifyEmailOtp(email, token, type = 'signup') {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanToken = normalizeOtpDigits(token);
  if (!cleanEmail || cleanToken.length < 6) {
    throw new Error('INVALID_OTP_CODE');
  }
  const { data, error } = await withAuthTimeout(
    supabase.auth.verifyOtp({
      email: cleanEmail,
      token: cleanToken,
      type
    }),
    15000,
    'AUTH_TIMEOUT'
  );
  if (error) throw error;
  const mapped = mapAuthUser(data?.user || data?.session?.user || null);
  if (data?.session && mapped) {
    safeAuthStorage.removeItem(EXPLICIT_SIGNOUT_KEY);
    broadcastAuthSession(mapped, { force: true });
  }
  return {
    user: mapped,
    hasSession: Boolean(data?.session)
  };
}

export async function resendSignupOtp(email) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const { error } = await withAuthTimeout(
    supabase.auth.resend({
      type: 'signup',
      email: cleanEmail,
      options: {
        emailRedirectTo: getCleanAuthRedirectUrl()
      }
    }),
    15000,
    'AUTH_TIMEOUT'
  );
  if (error) throw error;
}

export async function updateAuthenticatedPassword(newPassword) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) throw error;
}

export async function changeOwnPassword({ currentPassword, newPassword }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data: userData, error: userErr } = await supabase.auth.getUser();
  if (userErr || !userData?.user?.email) throw new Error('NOT_SIGNED_IN');
  const email = userData.user.email;
  const { error: verifyErr } = await supabase.auth.signInWithPassword({
    email,
    password: String(currentPassword || '')
  });
  if (verifyErr) throw new Error('INVALID_CURRENT_PASSWORD');
  const { error: updErr } = await supabase.auth.updateUser({ password: String(newPassword || '') });
  if (updErr) throw updErr;
  return true;
}

export async function checkUsernameAvailable(username) {
  if (!supabase) return true;
  const { data, error } = await supabase.rpc('is_username_available', { p_username: username });
  if (error) return false;
  return Boolean(data);
}

// --- PROFILE & ROLE OPERATIONS ---
export async function fetchUserProfileAndRole(uid) {
  if (!supabase || !uid) return { deleted: false, profile: null, roleRow: null };
  const [delRes, profRes, walletRes, roleRes] = await Promise.all([
    supabase.from('deleted_users').select('user_id').eq('user_id', uid).maybeSingle(),
    supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
    supabase.from('wallets').select('balance, version').eq('user_id', uid).maybeSingle(),
    supabase.from('user_roles').select('*').eq('user_id', uid).maybeSingle()
  ]);

  if (delRes.data) {
    return { deleted: true, profile: null, roleRow: null };
  }
  if (walletRes.data) {
    balanceStore.applyServer(walletRes.data.balance, walletRes.data.version);
  }
  const roleRow = roleRes.data ? mapAdminRoleRow(roleRes.data) : null;
  const profile = profRes.data ? mapProfileRow(profRes.data, walletRes.data?.balance ?? balanceStore.serverBalance, roleRes.data) : null;
  return { deleted: false, profile, roleRow };
}

export async function updateOwnProfileFields(uid, patch) {
  if (!supabase || !uid) throw new Error('Not signed in.');
  const row = {};
  if (patch.displayName !== undefined) row.display_name = String(patch.displayName).trim().slice(0, 50);
  if (patch.dateOfBirth !== undefined) row.date_of_birth = patch.dateOfBirth;
  if (patch.ageVerifiedAt !== undefined) row.age_verified_at = new Date().toISOString();
  if (patch.termsAcceptedAt !== undefined) row.terms_accepted_at = new Date().toISOString();
  if (patch.notifsReadAtMs !== undefined) row.notifs_read_at_ms = Math.max(0, Math.floor(Number(patch.notifsReadAtMs || 0)));
  if (patch.avatarUrl !== undefined) row.avatar_url = patch.avatarUrl;
  const { error } = await supabase.from('profiles').update(row).eq('id', uid);
  if (error) throw error;
}

// --- SCOPED REALTIME SUBSCRIPTIONS (1 per data type, zero duplicate channels) ---
let _activeRoundsCh = null;
let _activeBetsCh = null;
let _activeNotifsCh = null;

const PUBLIC_ROUND_COLUMNS = 'round_number,drawn_numbers,status,boost_multiplier,opens_at,closes_at,draw_started_at,settled_at,created_at,updated_at';

export function subscribeRounds(onRounds) {
  if (!supabase) return () => {};
  if (_activeRoundsCh) {
    supabase.removeChannel(_activeRoundsCh).catch(() => {});
    _activeRoundsCh = null;
  }
  let current = [];
  const load = async () => {
    const { data } = await supabase
      .from('rounds')
      .select(PUBLIC_ROUND_COLUMNS)
      .order('round_number', { ascending: false })
      .limit(20);
    if (Array.isArray(data)) {
      current = data.map(mapRoundRow);
      onRounds(current);
    }
  };
  load().catch(() => {});

  const ch = supabase
    .channel('live_rounds_scoped')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'rounds' }, (payload) => {
      const mapped = mapRoundRow(payload?.new);
      if (!mapped) return;
      const idx = current.findIndex((r) => r.roundNumber === mapped.roundNumber);
      if (idx >= 0) current[idx] = mapped;
      else current.unshift(mapped);
      current.sort((a, b) => b.roundNumber - a.roundNumber);
      current = current.slice(0, 20);
      onRounds([...current]);
    })
    .subscribe();
  _activeRoundsCh = ch;

  return () => {
    if (_activeRoundsCh === ch) _activeRoundsCh = null;
    supabase.removeChannel(ch).catch(() => {});
  };
}

export function subscribeUserBets(uid, onBets, pageLimit = 20) {
  if (!supabase || !uid) return () => {};
  if (_activeBetsCh) {
    supabase.removeChannel(_activeBetsCh).catch(() => {});
    _activeBetsCh = null;
  }
  let current = [];
  const load = async () => {
    const { data } = await supabase
      .from('bets')
      .select('*')
      .eq('user_id', uid)
      .order('created_at', { ascending: false })
      .limit(pageLimit);
    if (Array.isArray(data)) {
      current = data.map(mapBetRow);
      onBets(current);
    }
  };
  load().catch(() => {});

  const ch = supabase
    .channel(`bets_self_${uid}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'bets', filter: `user_id=eq.${uid}` },
      (payload) => {
        const mapped = mapBetRow(payload?.new);
        if (!mapped) return;
        const idx = current.findIndex((b) => b.id === mapped.id);
        if (idx >= 0) current[idx] = mapped;
        else current.unshift(mapped);
        current.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
        current = current.slice(0, Math.max(pageLimit, 40));
        onBets([...current]);
      }
    )
    .subscribe();
  _activeBetsCh = ch;

  return () => {
    if (_activeBetsCh === ch) _activeBetsCh = null;
    supabase.removeChannel(ch).catch(() => {});
  };
}

export function subscribeUserNotifications(uid, onAlerts) {
  if (!supabase || !uid) return () => {};
  if (_activeNotifsCh) {
    supabase.removeChannel(_activeNotifsCh).catch(() => {});
    _activeNotifsCh = null;
  }
  let own = [];
  let all = [];
  let initialLoaded = false;

  const emit = (isLive) => {
    const byId = new Map();
    [...own, ...all].forEach((n) => { if (n?.id) byId.set(n.id, n); });
    const merged = Array.from(byId.values())
      .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      .slice(0, 30);
    onAlerts(merged, isLive);
  };

  Promise.all([
    supabase.from('notifications').select('*').eq('target_uid', uid).order('created_at', { ascending: false }).limit(20),
    supabase.from('notifications').select('*').eq('target_type', 'ALL').order('created_at', { ascending: false }).limit(20)
  ]).then(([r1, r2]) => {
    own = (r1.data || []).map(mapNotificationRow);
    all = (r2.data || []).map(mapNotificationRow);
    initialLoaded = true;
    emit(false);
  }).catch(() => {});

  const ch = supabase
    .channel(`notifs_self_${uid}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `target_uid=eq.${uid}` }, (payload) => {
      const m = mapNotificationRow(payload?.new);
      if (m) {
        own = [m, ...own.filter((x) => x.id !== m.id)].slice(0, 20);
        emit(initialLoaded);
      }
    })
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'target_type=eq.ALL' }, (payload) => {
      const m = mapNotificationRow(payload?.new);
      if (m) {
        all = [m, ...all.filter((x) => x.id !== m.id)].slice(0, 20);
        emit(initialLoaded);
      }
    })
    .subscribe();
  _activeNotifsCh = ch;

  return () => {
    if (_activeNotifsCh === ch) _activeNotifsCh = null;
    supabase.removeChannel(ch).catch(() => {});
  };
}

// --- ON-DEMAND / PAGINATED LOADERS (No permanent subscriptions!) ---
let cachedPaymentMethods = null;

export async function loadPaymentMethods(force = false) {
  if (!supabase) return [];
  if (!force && cachedPaymentMethods) return cachedPaymentMethods;
  const { data } = await supabase
    .from('payment_methods')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(40);
  cachedPaymentMethods = (data || []).map(mapPaymentMethodRow);
  return cachedPaymentMethods;
}

export async function loadUserDashboardData(uid) {
  if (!supabase || !uid) return { walletRequests: [], userBalanceLogs: [], userRedeemedPromos: [] };
  const [depRes, wdRes, ledgerRes, promoRes] = await Promise.all([
    supabase.from('deposits').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(20),
    supabase.from('withdrawals').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(20),
    supabase.from('ledger').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50),
    supabase.from('promo_redemptions').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(20)
  ]);

  const walletRequests = [
    ...(depRes.data || []).map(mapDepositRow),
    ...(wdRes.data || []).map(mapWithdrawalRow)
  ].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

  const userBalanceLogs = (ledgerRes.data || [])
    .filter((l) => ['ADMIN_ADJUST', 'ADMIN_CREDIT', 'ADMIN_DEBIT', 'TIER_SURPRISE_BONUS', 'MIGRATION_OPENING'].includes(l.entry_type || l.type))
    .map(mapLedgerRow);

  const userRedeemedPromos = (promoRes.data || []).map(mapPromoRedemptionRow);
  return { walletRequests, userBalanceLogs, userRedeemedPromos };
}

export async function loadUserBetsPage(uid, offset = 0, limitCount = 20) {
  if (!supabase || !uid) return [];
  const { data } = await supabase
    .from('bets')
    .select('*')
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
    .range(offset, offset + limitCount - 1);
  return (data || []).map(mapBetRow);
}

export async function loadUserTransactionsPage({
  uid,
  type = 'DEPOSIT',
  startIso = '',
  endIso = '',
  search = '',
  offset = 0,
  limitCount = 20
} = {}) {
  const empty = {
    rows: [],
    totalCount: 0,
    summary: { totalAmount: 0, approvedAmount: 0, pendingAmount: 0, count: 0 }
  };
  if (!supabase || !uid) return empty;
  const isWithdraw = String(type || '').toUpperCase() === 'WITHDRAW';
  const table = isWithdraw ? 'withdrawals' : 'deposits';
  const mapper = isWithdraw ? mapWithdrawalRow : mapDepositRow;

  const cleanSearch = String(search || '')
    .replace(/[,()%*\\]/g, ' ')
    .trim()
    .slice(0, 60);
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanSearch);

  const applyFilters = (q) => {
    let query = q.eq('user_id', uid);
    if (startIso) query = query.gte('created_at', startIso);
    if (endIso) query = query.lte('created_at', endIso);
    if (cleanSearch) {
      const ors = [
        `method_name.ilike.%${cleanSearch}%`,
        `status.ilike.%${cleanSearch}%`,
        `request_id.ilike.%${cleanSearch}%`,
        `account_number.ilike.%${cleanSearch}%`
      ];
      if (isUuid) ors.push(`id.eq.${cleanSearch}`);
      query = query.or(ors.join(','));
    }
    return query;
  };

  const pageQuery = applyFilters(
    supabase.from(table).select('*', { count: 'exact' })
  )
    .order('created_at', { ascending: false })
    .range(offset, offset + Math.max(1, limitCount) - 1);

  const summaryQuery = applyFilters(
    supabase.from(table).select('amount, status')
  ).limit(2000);

  const [pageRes, sumRes] = await Promise.all([pageQuery, summaryQuery]);
  if (pageRes.error) throw pageRes.error;
  if (sumRes.error) throw sumRes.error;

  const rows = (pageRes.data || []).map(mapper).filter(Boolean);
  const totalCount = Number(pageRes.count || 0);
  let totalAmount = 0;
  let approvedAmount = 0;
  let pendingAmount = 0;
  for (const r of sumRes.data || []) {
    const amt = Math.max(0, Number(r.amount || 0));
    const st = String(r.status || '').toUpperCase();
    totalAmount += amt;
    if (st === 'APPROVED') approvedAmount += amt;
    else if (st === 'PENDING') pendingAmount += amt;
  }

  return {
    rows,
    totalCount,
    summary: {
      totalAmount,
      approvedAmount,
      pendingAmount,
      count: totalCount
    }
  };
}

// --- ROUNDS & MONEY RPCs (100% SERVER-AUTHORITATIVE, IN-FLIGHT DEDUPED) ---
const _roundRpcInFlight = new Map();
export async function fetchOrSyncRound(roundNumber, { allowSync = true } = {}) {
  if (!supabase) return null;
  const rn = Number(roundNumber);
  if (_roundRpcInFlight.has(rn)) return _roundRpcInFlight.get(rn);

  const work = (async () => {
    const extractDrawn = (row) => {
      if (!row) return null;
      const arr = Array.isArray(row.drawn_numbers) ? row.drawn_numbers : (Array.isArray(row.numbers) ? row.numbers : []);
      return arr.length === 20 ? mapRoundRow(row) : null;
    };
    const { data } = await supabase
      .from('rounds')
      .select(PUBLIC_ROUND_COLUMNS)
      .eq('round_number', rn)
      .maybeSingle();
    const ready = extractDrawn(data);
    if (ready || !allowSync) return ready;

    // Safe boundary trigger fallback (authenticated only — server generates CSPRNG 20 numbers if round time reached)
    await supabase.rpc('ensure_round_synced').catch(() => {});
    const { data: retry } = await supabase
      .from('rounds')
      .select(PUBLIC_ROUND_COLUMNS)
      .eq('round_number', rn)
      .maybeSingle();
    return extractDrawn(retry);
  })();

  _roundRpcInFlight.set(rn, work);
  try {
    return await work;
  } finally {
    _roundRpcInFlight.delete(rn);
  }
}

export async function placeBetsBatchedRpc(roundNumber, drafts) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const requestId = newRequestId('bet');
  const payload = drafts.map((d) => ({
    selected_numbers: d.selectedNumbers,
    stake: Math.round(Number(d.stake)),
    bet_type: d.betType || 'SYSTEM',
    combinations: Number(d.combinations || 1),
    stake_per_combo: Number(d.stakePerCombo || d.stake),
    group_size: Number(d.groupSize || 0)
  }));

  const { data, error } = await supabase.rpc('place_bet', {
    p_round_number: Number(roundNumber),
    p_bets: payload,
    p_request_id: requestId
  });
  if (error) throw error;
  const nextBal = data?.balance ?? data?.new_balance;
  if (nextBal !== undefined && nextBal !== null) {
    balanceStore.applyServer(nextBal, data.wallet_version);
  }
  return data;
}

export async function cancelBetRpc(betId) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('cancel_bet', {
    p_bet_id: betId,
    p_request_id: newRequestId('cancel')
  });
  if (error) throw error;
  const nextBal = data?.balance ?? data?.new_balance;
  if (nextBal !== undefined && nextBal !== null) {
    balanceStore.applyServer(nextBal, data.wallet_version);
  }
  return data;
}

export async function settleRoundRpc(roundNumber, isProAdmin = false) {
  if (!supabase) return null;
  if (isProAdmin) {
    const { data, error } = await supabase.rpc('settle_round', {
      p_round_number: Number(roundNumber)
    });
    if (!error) {
      await balanceStore.refresh();
      return data;
    }
  }
  // Safe server-authoritative settlement for all players (advance_live_rounds settles completed rounds)
  const { data } = await supabase.rpc('ensure_round_synced');
  await balanceStore.refresh();
  return data;
}

export async function applyPromoRpc(code) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('apply_promo', {
    p_code: String(code || '').trim().toUpperCase()
  });
  if (error) throw error;
  const nextBal = data?.balance ?? data?.new_balance;
  if (nextBal !== undefined && nextBal !== null) {
    balanceStore.applyServer(nextBal, data.wallet_version);
  }
  return Number(data?.reward_coins || 0);
}

// --- SUPABASE STORAGE HELPER (uploads compressed images to Storage buckets with safe DataURL fallback) ---
function dataUrlToBlob(dataUrl) {
  const m = String(dataUrl || '').match(/^data:([^;]+);base64,(.+)$/);
  if (!m) return null;
  const contentType = m[1] || 'image/jpeg';
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return { blob: new Blob([bytes], { type: contentType }), contentType };
}

export async function uploadImageToStorageBucket(bucket, folder, dataUrlOrUrl) {
  const raw = String(dataUrlOrUrl || '').trim();
  if (!raw) return null;
  if (raw.startsWith('https://') || raw.startsWith('http://')) return raw;
  if (!supabase || !raw.startsWith('data:image/')) return raw;
  try {
    const parsed = dataUrlToBlob(raw);
    if (!parsed) return raw;
    const ext = parsed.contentType.includes('png') ? 'png' : parsed.contentType.includes('webp') ? 'webp' : 'jpg';
    const cleanFolder = String(folder || 'shared').replace(/[^a-zA-Z0-9_-]/g, '');
    const fileName = `${cleanFolder}/${Date.now()}_${Math.random().toString(36).slice(2, 10)}.${ext}`;
    const { error } = await supabase.storage
      .from(bucket)
      .upload(fileName, parsed.blob, { contentType: parsed.contentType, upsert: false });
    if (error) {
      console.warn(`Storage upload (${bucket}) fallback to inline image:`, error.message);
      return raw;
    }
    const { data: pub } = supabase.storage.from(bucket).getPublicUrl(fileName);
    return pub?.publicUrl || raw;
  } catch (err) {
    console.warn(`Storage upload (${bucket}) fallback:`, err?.message || err);
    return raw;
  }
}

export async function requestDepositRpc({ methodId, methodName, amount, amountSent, senderAccountName, accountNumber, screenshotDataUrl, note = '' }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id || 'user';
  const uploadedScreenshot = screenshotDataUrl
    ? await uploadImageToStorageBucket('deposit-receipts', uid, screenshotDataUrl)
    : null;
  const { data, error } = await supabase.rpc('request_deposit', {
    p_method_id: methodId || null,
    p_method_name: methodName,
    p_amount: Math.round(Number(amount)),
    p_amount_sent: Math.round(Number(amountSent || amount)),
    p_sender_account_name: senderAccountName || '',
    p_account_number: accountNumber,
    p_screenshot_data_url: uploadedScreenshot || null,
    p_note: note || '',
    p_request_id: newRequestId('dep')
  });
  if (error) throw error;
  return data;
}

export async function requestWithdrawRpc({ methodId, methodName, amount, accountHolderName, accountNumber, userQrDataUrl = null, note = '' }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data: authData } = await supabase.auth.getUser();
  const uid = authData?.user?.id || 'user';
  const uploadedQr = userQrDataUrl
    ? await uploadImageToStorageBucket('withdraw-qrs', uid, userQrDataUrl)
    : null;
  const { data, error } = await supabase.rpc('request_withdraw', {
    p_method_id: methodId || null,
    p_method_name: methodName,
    p_amount: Math.round(Number(amount)),
    p_account_holder_name: accountHolderName,
    p_account_number: accountNumber,
    p_user_qr_data_url: uploadedQr || null,
    p_note: note || '',
    p_request_id: newRequestId('wd')
  });
  if (error) throw error;
  const nextBal = data?.balance ?? data?.new_balance;
  if (nextBal !== undefined && nextBal !== null) {
    balanceStore.applyServer(nextBal, data.wallet_version);
  }
  return data;
}

export async function resolveWalletRequestRpc(reqType, reqId, nextStatus, adminNote = '') {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const isDeposit = String(reqType).toUpperCase() === 'DEPOSIT';
  const isApproved = String(nextStatus).toUpperCase() === 'APPROVED';
  const rpcName = isDeposit
    ? (isApproved ? 'approve_deposit' : 'reject_deposit')
    : (isApproved ? 'approve_withdraw' : 'reject_withdraw');
  const paramKey = isDeposit ? 'p_deposit_id' : 'p_withdrawal_id';
  const { data, error } = await supabase.rpc(rpcName, {
    [paramKey]: reqId,
    p_admin_note: adminNote || null
  });
  if (error) throw error;
  return data;
}

// --- TELEGRAM RELAY (Deposits, Withdrawals & Live Support Chat are sent automatically by Postgres pg_net triggers) ---
export async function relayTelegramAlert({ kind, text, imageDataUrl = '' }) {
  if (!supabase) return;
  const k = String(kind || '').toUpperCase();
  // DEPOSIT, WITHDRAW, and SUPPORT are automatically delivered by DB triggers in Migration 6 (zero duplicates)
  if (k === 'DEPOSIT' || k === 'WITHDRAW' || k === 'SUPPORT') return;
  try {
    if (k === 'TEST') {
      await supabase.rpc('send_test_telegram');
      return;
    }
    await supabase.functions.invoke('notify-telegram', {
      body: { kind, text, imageDataUrl }
    });
  } catch (err) {
    console.warn('Telegram relay skipped:', err?.message || err);
  }
}

// --- SUPPORT CHAT (On-demand + single active thread subscription) ---
export async function loadUserSupportChat(uid) {
  if (!supabase || !uid) return { chat: null, messages: [] };
  const [chatRes, msgRes] = await Promise.all([
    supabase.from('support_chats').select('*').eq('chat_id', uid).maybeSingle(),
    supabase.from('support_messages').select('*').eq('chat_id', uid).order('created_at', { ascending: true }).limit(80)
  ]);
  return {
    chat: chatRes.data ? mapSupportChatRow(chatRes.data) : null,
    messages: (msgRes.data || []).map(mapSupportMessageRow)
  };
}

export function subscribeSupportThread(chatId, onMessages, onChatUpdate = null) {
  if (!supabase || !chatId) return () => {};
  let msgs = [];
  supabase
    .from('support_messages')
    .select('*')
    .eq('chat_id', chatId)
    .order('created_at', { ascending: true })
    .limit(100)
    .then(({ data }) => {
      msgs = (data || []).map(mapSupportMessageRow);
      onMessages(msgs);
    })
    .catch(() => {});

  const ch = supabase
    .channel(`support_thread_${chatId}_${Date.now()}`)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'support_messages', filter: `chat_id=eq.${chatId}` }, (payload) => {
      const m = mapSupportMessageRow(payload?.new);
      if (m && !msgs.some((x) => x.id === m.id)) {
        msgs = [...msgs, m].slice(-120);
        onMessages(msgs);
      }
    });

  if (typeof onChatUpdate === 'function') {
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'support_chats', filter: `chat_id=eq.${chatId}` }, (payload) => {
      if (payload?.new) onChatUpdate(mapSupportChatRow(payload.new));
    });
  }

  ch.subscribe();
  return () => { supabase.removeChannel(ch).catch(() => {}); };
}

export async function upsertSupportChat(chatId, patch) {
  if (!supabase || !chatId) throw new Error('Not signed in.');
  const cleanPatch = { ...patch };
  if ('closed_by_uid' in cleanPatch) {
    cleanPatch.closed_by = cleanPatch.closed_by_uid;
    delete cleanPatch.closed_by_uid;
  }
  const { error } = await supabase.from('support_chats').upsert({ chat_id: chatId, user_id: chatId, ...cleanPatch }, { onConflict: 'chat_id' });
  if (error) throw error;
}

export async function updateSupportChat(chatId, patch) {
  if (!supabase || !chatId) throw new Error('Not signed in.');
  const cleanPatch = { ...patch };
  if ('closed_by_uid' in cleanPatch) {
    cleanPatch.closed_by = cleanPatch.closed_by_uid;
    delete cleanPatch.closed_by_uid;
  }
  const { error } = await supabase.from('support_chats').update(cleanPatch).eq('chat_id', chatId);
  if (error) throw error;
}

export async function insertSupportMessage({ chatId, senderUid, senderRole, senderName, text }) {
  if (!supabase || !chatId) throw new Error('Not signed in.');
  const { data, error } = await supabase
    .from('support_messages')
    .insert({
      chat_id: chatId,
      sender_uid: senderUid,
      sender_role: senderRole,
      sender_name: senderName,
      text
    })
    .select('id')
    .single();
  if (error) throw error;
  return data?.id || '';
}

// --- ADMIN DATA LAYER (Paginated, on-demand, zero permanent listeners!) ---
export async function loadAdminUsersPage({ isPro, adminUid, limitCount = 50, offset = 0 } = {}) {
  if (!supabase) return [];
  let q = supabase
    .from('profiles')
    .select('*')
    .order('created_at', { ascending: false })
    .range(offset, offset + limitCount - 1);
  if (!isPro && adminUid) {
    q = q.eq('created_by_uid', adminUid).eq('role', 'player').neq('id', adminUid);
  }
  const { data: profiles, error: profErr } = await q;
  if (profErr) {
    console.error('loadAdminUsersPage error:', profErr);
    throw profErr;
  }
  if (!Array.isArray(profiles) || !profiles.length) return [];

  const ids = profiles.map((p) => p.id);
  const [walletsRes, rolesRes] = await Promise.all([
    supabase.from('wallets').select('user_id, balance, version').in('user_id', ids),
    isPro ? supabase.from('user_roles').select('*').in('user_id', ids) : Promise.resolve({ data: [] })
  ]);
  const wMap = new Map((walletsRes.data || []).map((w) => [w.user_id, w.balance]));
  const rMap = new Map((rolesRes.data || []).map((r) => [r.user_id, r]));
  return profiles.map((p) => mapProfileRow(p, wMap.get(p.id) ?? 0, rMap.get(p.id) || null));
}

export async function loadAdminMembers(limitCount = 50) {
  if (!supabase) return [];
  const { data } = await supabase.from('user_roles').select('*').order('created_at', { ascending: false }).limit(limitCount);
  return (data || []).map(mapAdminRoleRow);
}

export async function fetchOwnAdminRoleRow(uid) {
  if (!supabase || !uid) return null;
  const { data } = await supabase.from('user_roles').select('*').eq('user_id', uid).maybeSingle();
  return data ? mapAdminRoleRow(data) : null;
}

export async function loadAdminWalletRequests(limitCount = 40) {
  if (!supabase) return [];
  const [depRes, wdRes] = await Promise.all([
    supabase.from('deposits').select('*').order('created_at', { ascending: false }).limit(limitCount),
    supabase.from('withdrawals').select('*').order('created_at', { ascending: false }).limit(limitCount)
  ]);
  return [
    ...(depRes.data || []).map(mapDepositRow),
    ...(wdRes.data || []).map(mapWithdrawalRow)
  ].sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
}

export async function loadAdminLedgerLogs({ isPro, adminUid, limitCount = 50 } = {}) {
  if (!supabase) return [];
  let q = supabase.from('ledger').select('*').order('created_at', { ascending: false }).limit(limitCount);
  if (!isPro && adminUid) {
    q = q.eq('actor_id', adminUid);
  }
  const { data } = await q;
  return (data || []).map(mapLedgerRow);
}

export async function loadAdminNotifications(limitCount = 50) {
  if (!supabase) return [];
  const { data } = await supabase.from('notifications').select('*').order('created_at', { ascending: false }).limit(limitCount);
  return (data || []).map(mapNotificationRow);
}

export async function loadAdminSupportChats(limitCount = 40) {
  if (!supabase) return [];
  const { data } = await supabase.from('support_chats').select('*').order('updated_at', { ascending: false }).limit(limitCount);
  return (data || []).map(mapSupportChatRow);
}

export async function loadTelegramSettings() {
  if (!supabase) return null;
  const { data } = await supabase.from('integration_settings').select('*').eq('id', 'telegram').maybeSingle();
  if (!data) return null;
  return {
    enabled: Boolean(data.enabled),
    botToken: String(data.bot_token || ''),
    chatId: String(data.chat_id || ''),
    notifyDeposit: data.notify_deposit !== false,
    notifyWithdraw: data.notify_withdraw !== false,
    notifySupport: data.notify_support !== false
  };
}

export async function saveTelegramSettings({ enabled, botToken, chatId, notifyDeposit, notifyWithdraw, notifySupport = true, updatedByUid }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const payload = {
    id: 'telegram',
    enabled: Boolean(enabled),
    bot_token: String(botToken || '').slice(0, 140),
    chat_id: String(chatId || '').slice(0, 64),
    notify_deposit: Boolean(notifyDeposit),
    notify_withdraw: Boolean(notifyWithdraw),
    notify_support: Boolean(notifySupport),
    updated_by: updatedByUid || null,
    updated_at: new Date().toISOString()
  };
  let { error } = await supabase.from('integration_settings').upsert(payload, { onConflict: 'id' });
  if (error && /notify_support/i.test(String(error.message || ''))) {
    const legacy = { ...payload };
    delete legacy.notify_support;
    ({ error } = await supabase.from('integration_settings').upsert(legacy, { onConflict: 'id' }));
  }
  if (error) throw error;
}

export async function saveGameConfigRow(cfg, updatedByUid) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const payload = {
    id: 'live_settings',
    round_duration_seconds: cfg.roundDurationSeconds,
    happy_hour_multiplier: cfg.happyHourMultiplier,
    auto_draw_enabled: cfg.autoDrawEnabled !== false,
    pro_mode_banner_text: cfg.proModeBannerText,
    maintenance_mode: Boolean(cfg.maintenanceMode),
    deposit_maintenance: Boolean(cfg.depositMaintenance),
    withdraw_maintenance: Boolean(cfg.withdrawMaintenance),
    keno_maintenance: Boolean(cfg.kenoMaintenance),
    maintenance_note: String(cfg.maintenanceNote || '').slice(0, 240),
    min_stake: cfg.minStake,
    max_stake: cfg.maxStake,
    max_bets_per_user_per_round: cfg.maxBetsPerUserPerRound,
    max_stake_per_user_per_round: cfg.maxStakePerUserPerRound,
    max_payout_per_user_per_round: cfg.maxPayoutPerUserPerRound,
    max_payout_per_round: cfg.maxPayoutPerRound,
    target_rtp: cfg.targetRtp,
    ball_reveal_seconds: cfg.ballRevealSeconds,
    min_deposit_iqd: cfg.minDepositIqd,
    min_withdraw_iqd: cfg.minWithdrawIqd,
    max_wallet_iqd: cfg.maxWalletIqd,
    contact_email: cfg.contactEmail,
    terms_updated_date: cfg.termsUpdatedDate || new Date().toISOString().slice(0, 10),
    ...(cfg.supportChannel ? {
      support_channel: {
        enabled: cfg.supportChannel.enabled !== false,
        preset: cfg.supportChannel.preset || 'telegram',
        label: cfg.supportChannel.label || '',
        handle: cfg.supportChannel.handle || '',
        url: cfg.supportChannel.url || '',
        logo_url: cfg.supportChannel.logoUrl || '',
        google_login_enabled: cfg.supportChannel.googleLoginEnabled !== false,
        wallet_telegram_enabled: cfg.supportChannel.walletTelegramEnabled !== false,
        sportsbook_enabled: cfg.supportChannel.sportsbookEnabled === true
      }
    } : {}),
    payout_table: cfg.payoutTable,
    all_in_odds: cfg.allInOdds,
    none_in_odds: cfg.noneInOdds,
    updated_by: updatedByUid || null,
    updated_at: new Date().toISOString()
  };
  // Use UPDATE (NOT upsert) because public.config RLS grants Pro Admin UPDATE policy only
  const { id: _id, ...updatePayload } = payload;
  let { data: updatedRows, error } = await supabase
    .from('config')
    .update(updatePayload)
    .eq('id', 'live_settings')
    .select('*');
  if (error && /keno_maintenance|support_channel/i.test(String(error.message || ''))) {
    const legacyPayload = { ...updatePayload };
    if (/keno_maintenance/i.test(String(error.message || ''))) delete legacyPayload.keno_maintenance;
    if (/support_channel/i.test(String(error.message || ''))) delete legacyPayload.support_channel;
    ({ data: updatedRows, error } = await supabase
      .from('config')
      .update(legacyPayload)
      .eq('id', 'live_settings')
      .select('*'));
  }
  if (error) throw error;
  if (Array.isArray(updatedRows) && updatedRows[0]) {
    cachedConfig = mapConfigRow(updatedRows[0]);
  } else {
    cachedConfig = normalizeGameConfig(cfg);
  }
  persistPublicConfigCache(cachedConfig);
  configListeners.forEach((fn) => { try { fn(cachedConfig); } catch (_) {} });
}

export async function saveSupportChannelRow(channel, updatedByUid) {
  const norm = normalizeSupportChannel(channel);
  let uploadedLogo = norm.logoUrl || '';
  if (supabase && uploadedLogo.startsWith('data:image/')) {
    try {
      const url = await uploadImageToStorageBucket('payment-assets', 'support', uploadedLogo);
      if (url) uploadedLogo = url;
    } catch (_) {
      // Keep compressed data URL fallback if Storage upload fails
    }
  }
  const finalChannel = normalizeSupportChannel({ ...norm, logoUrl: uploadedLogo });
  const dbPayload = {
    enabled: finalChannel.enabled,
    preset: finalChannel.preset,
    label: finalChannel.label,
    handle: finalChannel.handle,
    url: finalChannel.url,
    logo_url: finalChannel.logoUrl,
    google_login_enabled: finalChannel.googleLoginEnabled !== false,
    wallet_telegram_enabled: finalChannel.walletTelegramEnabled !== false,
    sportsbook_enabled: finalChannel.sportsbookEnabled === true
  };
  let savedToDb = false;
  if (supabase) {
    const { data: updatedRows, error } = await supabase
      .from('config')
      .update({
        support_channel: dbPayload,
        updated_by: updatedByUid || null,
        updated_at: new Date().toISOString()
      })
      .eq('id', 'live_settings')
      .select('*');
    if (error) {
      if (/support_channel|column .* does not exist|schema cache/i.test(String(error.message || ''))) {
        savedToDb = false;
      } else {
        throw error;
      }
    } else if (Array.isArray(updatedRows) && updatedRows[0]) {
      savedToDb = true;
      cachedConfig = mapConfigRow(updatedRows[0]);
      persistPublicConfigCache(cachedConfig);
      configListeners.forEach((fn) => { try { fn(cachedConfig); } catch (_) {} });
    }
  }
  return { savedToDb, supportChannel: finalChannel };
}

export async function savePaymentMethodRow(pm, updatedByUid) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const [uploadedLogo, uploadedQr] = await Promise.all([
    pm.logoDataUrl ? uploadImageToStorageBucket('payment-assets', 'logos', pm.logoDataUrl) : Promise.resolve(null),
    pm.qrDataUrl ? uploadImageToStorageBucket('payment-assets', 'qrs', pm.qrDataUrl) : Promise.resolve(null)
  ]);
  const basePayload = {
    name: pm.name,
    logo_data_url: uploadedLogo || null,
    account_holder_name: pm.accountHolderName || '',
    account_number: pm.accountNumber || '-',
    qr_data_url: uploadedQr || null,
    notes: pm.notes || null,
    deposit_enabled: pm.depositEnabled !== false,
    withdraw_enabled: pm.withdrawEnabled !== false,
    updated_by: updatedByUid || null,
    updated_at: new Date().toISOString()
  };
  const extendedPayload = {
    ...basePayload,
    method_type: pm.methodType || 'IRAQI_BANK',
    network: pm.network || null
  };
  const runWrite = async (row) => {
    if (pm.id) {
      return supabase.from('payment_methods').update(row).eq('id', pm.id);
    }
    return supabase.from('payment_methods').insert(row);
  };
  let { error } = await runWrite(extendedPayload);
  if (error && String(error.message || '').match(/method_type|network|column/i)) {
    ({ error } = await runWrite(basePayload));
  }
  if (error) throw error;
  cachedPaymentMethods = null;
}

export async function deletePaymentMethodRow(pmId) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error } = await supabase.from('payment_methods').delete().eq('id', pmId);
  if (error) throw error;
  cachedPaymentMethods = null;
}

export async function createPromoCodeRow({ code, rewardCoins, maxUses = 100, createdByUid }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error } = await supabase.from('promo_codes').upsert({
    code,
    reward_coins: rewardCoins,
    max_uses: maxUses,
    used_count: 0,
    active: true,
    created_by: createdByUid || null,
    updated_at: new Date().toISOString()
  }, { onConflict: 'code' });
  if (error) throw error;
}

export async function adminAdjustBalanceRpc({ targetUid, delta, note = '' }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('admin_adjust_balance', {
    p_target_user_id: targetUid,
    p_delta: Math.round(Number(delta)),
    p_note: note || '',
    p_request_id: newRequestId('adj')
  });
  if (error) throw error;
  return data;
}

export async function adminSetUserStatusRow(targetUid, status) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error } = await supabase.from('profiles').update({ status }).eq('id', targetUid);
  if (error) throw error;
}

export async function adminUpsertRoleRpc({ targetUid, tier, adminBalance, disabled = false }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('admin_upsert_role', {
    p_target_user_id: targetUid,
    p_admin_tier: tier || 'pro',
    p_admin_balance: Math.max(0, Math.round(Number(adminBalance || 0))),
    p_disabled: Boolean(disabled)
  });
  if (error) throw error;
  return data;
}

export async function adminRemoveRoleRow(targetUid) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error: e1 } = await supabase.from('user_roles').delete().eq('user_id', targetUid);
  if (e1) throw e1;
  await supabase.from('profiles').update({ role: 'player' }).eq('id', targetUid).catch(() => {});
}

export async function adminDeleteUserRpc(targetUid, reason = 'Deleted by admin') {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('admin_delete_user', {
    p_target_user_id: targetUid,
    p_reason: reason
  });
  if (error) throw error;
  return data;
}

export async function adminCreateUserAccount({ email, password, displayName, username, role = 'player', adminTier = null, startBalance = 0 }) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const requestId = newRequestId('create_user');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanDisplay = String(displayName || username || cleanEmail.split('@')[0] || 'Nova Player').trim().slice(0, 50);
  const cleanUser = String(username || '').trim().toLowerCase().slice(0, 40) || null;
  const cleanRole = role === 'admin' ? 'admin' : 'player';
  const cleanTier = cleanRole === 'admin' ? (adminTier === 'normal' ? 'normal' : 'pro') : null;
  const cleanBal = Math.max(0, Math.round(Number(startBalance || 0)));

  // 1) Primary path: Direct SECURITY DEFINER Postgres RPC (instant email_confirm, zero Edge Function needed)
  const { data: rpcData, error: rpcErr } = await supabase.rpc('admin_create_user_direct', {
    p_email: cleanEmail,
    p_password: String(password || ''),
    p_display_name: cleanDisplay,
    p_username: cleanUser,
    p_role: cleanRole,
    p_admin_tier: cleanTier,
    p_start_balance: cleanBal,
    p_request_id: requestId
  });
  if (!rpcErr && rpcData?.ok) {
    return rpcData;
  }

  // If the RPC EXISTS and returned a real domain error (duplicate email/username, forbidden, etc.), surface it immediately!
  const rpcMsg = String(rpcErr?.message || '');
  const rpcMissing = rpcErr?.code === 'PGRST202' || /admin_create_user_direct.*does not exist|could not find the function/i.test(rpcMsg);
  if (rpcErr && !rpcMissing) {
    if (/EMAIL_ALREADY_EXISTS/i.test(rpcMsg)) throw new Error('This email/username is already registered.');
    if (/USERNAME_ALREADY_EXISTS/i.test(rpcMsg)) throw new Error('This username is already taken.');
    if (/INSUFFICIENT_ADMIN_(BALANCE|POOL)/i.test(rpcMsg)) throw new Error('Insufficient admin balance limit.');
    if (/PASSWORD_TOO_SHORT/i.test(rpcMsg)) throw new Error('Password must be at least 6 characters.');
    if (/FORBIDDEN/i.test(rpcMsg)) throw new Error('Admin privileges required.');
    throw rpcErr;
  }

  // 2) Secondary path: Edge Function (only if Migration #8 RPC isn't installed yet)
  const { data: edgeData, error: edgeErr } = await supabase.functions.invoke('admin-create-user', {
    body: {
      email: cleanEmail,
      password: String(password || ''),
      displayName: cleanDisplay,
      username: cleanUser,
      role: cleanRole,
      adminTier: cleanTier,
      startBalance: cleanBal,
      requestId
    }
  });
  if (!edgeErr && edgeData?.ok) {
    return edgeData;
  }
  if (edgeData?.error) {
    throw new Error(String(edgeData.error));
  }
  // Never silently return undefined and fake success!
  throw new Error('Please run SQL Migration #8 in Supabase SQL Editor to enable instant user creation.');
}

export async function sendNotificationRow(payload) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error } = await supabase.from('notifications').insert({
    target_type: payload.targetType,
    target_uid: payload.targetUid || null,
    target_name: payload.targetName || '',
    category: payload.category || 'ALERT',
    title: payload.title,
    body: payload.body,
    badge_text: payload.badgeText || null,
    related_request_id: payload.relatedRequestId || null,
    wallet_type: payload.walletType || null,
    wallet_status: payload.walletStatus || null,
    amount: payload.amount ?? null,
    method: payload.method || null,
    sender_uid: payload.senderUid || null
  });
  if (error) throw error;
}

export async function deleteNotificationRow(id) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { error } = await supabase.from('notifications').delete().eq('id', id);
  if (error) throw error;
}

// --- STAGE E DATA-ONLY ADMIN VERIFICATION & RECONCILIATION ---
export async function verifyUserBalanceRpc(targetUid) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('verify_user_balance', {
    p_user_id: targetUid
  });
  if (error) throw error;
  return data;
}

export async function checkAllWalletMismatchesRpc() {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('check_all_wallet_mismatches');
  if (error) throw error;
  return data;
}

// --- STAGE 2: ADMIN PRO TARGET RTP RPC, ANALYTICS & AUDIT LOGS ---
export async function adminSetTargetRtpRpc(targetRtp, note = '') {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const num = Number(targetRtp);
  if (!Number.isFinite(num) || num < 0 || num > 1) {
    throw new Error('Target RTP must be between 0% and 100%.');
  }
  const rounded = Math.round(num * 1000) / 1000;
  const { data, error } = await supabase.rpc('admin_set_target_rtp', {
    p_target_rtp: rounded,
    p_note: String(note || '').trim().slice(0, 240)
  });
  if (error) throw error;
  return data;
}

export async function loadAdminRtpAnalytics(days = 30) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const safeDays = Math.max(1, Math.min(90, Math.round(Number(days) || 30)));
  const { data, error } = await supabase.rpc('admin_get_rtp_analytics', {
    p_days: safeDays
  });
  if (error) throw error;
  return data;
}

export async function loadAdminRtpAuditLogs(limitCount = 30) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const safeLimit = Math.max(1, Math.min(100, Math.round(Number(limitCount) || 30)));
  const { data, error } = await supabase
    .from('rtp_audit_logs')
    .select('id, actor_uid, actor_email, old_rtp, new_rtp, note, created_at')
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(safeLimit);
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

// --- MIGRATION #10: ATOMIC MAINTENANCE CONTROLS, TIER VAULT & UNIFIED TRANSACTIONS ---
export async function adminSetMaintenanceControlsRpc({
  maintenanceMode = false,
  depositMaintenance = false,
  withdrawMaintenance = false,
  kenoMaintenance = false,
  maintenanceNote = '',
  updatedByUid = null
} = {}) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const noteClean = String(maintenanceNote || '').trim().slice(0, 240);
  const rpcRes = await supabase.rpc('admin_set_maintenance_controls', {
    p_full: Boolean(maintenanceMode),
    p_deposit: Boolean(depositMaintenance),
    p_withdraw: Boolean(withdrawMaintenance),
    p_keno: Boolean(kenoMaintenance),
    p_note: noteClean
  });

  if (!rpcRes.error && rpcRes.data) {
    cachedConfig = normalizeGameConfig({
      ...cachedConfig,
      maintenanceMode: Boolean(rpcRes.data.maintenance_mode),
      depositMaintenance: Boolean(rpcRes.data.deposit_maintenance),
      withdrawMaintenance: Boolean(rpcRes.data.withdraw_maintenance),
      kenoMaintenance: Boolean(rpcRes.data.keno_maintenance),
      maintenanceNote: String(rpcRes.data.maintenance_note ?? noteClean)
    });
    persistPublicConfigCache(cachedConfig);
    configListeners.forEach((fn) => { try { fn(cachedConfig); } catch (_) {} });
    return cachedConfig;
  }

  // Fallback to direct UPDATE if Migration #10 RPC isn't executed yet (never upsert!)
  const updateBody = {
    maintenance_mode: Boolean(maintenanceMode),
    deposit_maintenance: Boolean(depositMaintenance),
    withdraw_maintenance: Boolean(withdrawMaintenance),
    keno_maintenance: Boolean(kenoMaintenance),
    maintenance_note: noteClean,
    updated_by: updatedByUid || null,
    updated_at: new Date().toISOString()
  };
  let { data, error } = await supabase
    .from('config')
    .update(updateBody)
    .eq('id', 'live_settings')
    .select('*');
  if (error && /keno_maintenance/i.test(String(error.message || ''))) {
    const { keno_maintenance: _skip, ...legacyBody } = updateBody;
    ({ data, error } = await supabase
      .from('config')
      .update(legacyBody)
      .eq('id', 'live_settings')
      .select('*'));
  }
  if (error) throw error;
  if (Array.isArray(data) && data[0]) {
    cachedConfig = mapConfigRow(data[0]);
  } else {
    cachedConfig = normalizeGameConfig({
      ...cachedConfig,
      maintenanceMode: Boolean(maintenanceMode),
      depositMaintenance: Boolean(depositMaintenance),
      withdrawMaintenance: Boolean(withdrawMaintenance),
      kenoMaintenance: Boolean(kenoMaintenance),
      maintenanceNote: noteClean
    });
  }
  persistPublicConfigCache(cachedConfig);
  configListeners.forEach((fn) => { try { fn(cachedConfig); } catch (_) {} });
  return cachedConfig;
}

export async function getUserTierVaultRpc(uid = null) {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const { data, error } = await supabase.rpc('get_user_tier_vault', uid ? { p_user_id: uid } : {});
  if (!error && data) return data;

  // Read-only fallback computing tier progress from approved deposits if Migration #10 not run yet
  const targetUid = uid;
  if (!targetUid) throw error || new Error('Tier vault unavailable');
  const { data: deps, error: depErr } = await supabase
    .from('deposits')
    .select('amount, status')
    .eq('user_id', targetUid)
    .eq('status', 'APPROVED')
    .limit(2000);
  if (depErr) throw depErr;
  const totalDep = (deps || []).reduce((acc, r) => acc + Math.max(0, Number(r.amount || 0)), 0);
  const milestone = 1000000;
  let tier = 'Bronze', nextTier = 'Gold', tierFloor = 0, nextThresh = 1000000;
  if (totalDep >= 40000000) { tier = 'Ace'; nextTier = null; tierFloor = 40000000; nextThresh = null; }
  else if (totalDep >= 15000000) { tier = 'Diamond'; nextTier = 'Ace'; tierFloor = 15000000; nextThresh = 40000000; }
  else if (totalDep >= 5000000) { tier = 'Platinum'; nextTier = 'Diamond'; tierFloor = 5000000; nextThresh = 15000000; }
  else if (totalDep >= 1000000) { tier = 'Gold'; nextTier = 'Platinum'; tierFloor = 1000000; nextThresh = 5000000; }
  const totalMs = Math.floor(totalDep / milestone);
  return {
    tier,
    next_tier: nextTier,
    tier_floor: tierFloor,
    next_tier_threshold: nextThresh,
    total_approved_deposits: totalDep,
    milestone_size: milestone,
    total_milestones: totalMs,
    claimed_count: 0,
    claimable_count: totalMs,
    has_unrevealed_surprise: totalMs > 0,
    progress_to_next_milestone: totalDep % milestone,
    remaining_to_next_milestone: milestone - (totalDep % milestone),
    claims: [],
    needsMigration: true
  };
}

export async function claimTierSurpriseRpc() {
  if (!supabase) throw new Error('Supabase client is not configured yet.');
  const reqId = newRequestId('tier');
  const { data, error } = await supabase.rpc('claim_tier_surprise', { p_request_id: reqId });
  if (error) throw error;
  if (data?.balance !== undefined && data?.wallet_version !== undefined) {
    balanceStore.applyServer(data.balance, data.wallet_version);
  } else {
    await balanceStore.refresh();
  }
  return data;
}

export async function loadUserUnifiedTransactionsRpc({
  uid,
  type = 'ALL',
  startIso = '',
  endIso = '',
  search = '',
  offset = 0,
  limitCount = 20
} = {}) {
  const empty = { rows: [], totalCount: 0, summary: { totalAmount: 0, approvedAmount: 0, count: 0 } };
  if (!supabase || !uid) return empty;
  const normType = String(type || 'ALL').toUpperCase();

  try {
    const { data, error } = await supabase.rpc('get_user_unified_transactions', {
      p_type: normType,
      p_start: startIso || null,
      p_end: endIso || null,
      p_search: String(search || '').trim().slice(0, 60),
      p_limit: Math.max(1, Math.min(100, Number(limitCount) || 20)),
      p_offset: Math.max(0, Number(offset) || 0)
    });
    if (!error && data && Array.isArray(data.rows)) {
      return {
        rows: data.rows.map((r) => ({
          ...r,
          createdAt: toCompatTimestamp(r.createdAt)
        })),
        totalCount: Number(data.totalCount || 0),
        summary: data.summary || { totalAmount: 0, approvedAmount: 0, count: 0 }
      };
    }
  } catch (_) {}

  // Fallback for DEPOSIT / WITHDRAW if Migration #10 RPC isn't executed yet
  if (normType === 'DEPOSIT' || normType === 'WITHDRAW') {
    return loadUserTransactionsPage({ uid, type: normType, startIso, endIso, search, offset, limitCount });
  }

  // Fallback reading deposits + withdrawals + ledger client-side for ALL/BET/WIN/PROMO/REWARD
  const cleanSearch = String(search || '').trim().toLowerCase();
  const buildFilter = (q) => {
    let query = q.eq('user_id', uid);
    if (startIso) query = query.gte('created_at', startIso);
    if (endIso) query = query.lte('created_at', endIso);
    return query;
  };
  const [depRes, wdRes, ledRes] = await Promise.all([
    (normType === 'ALL' || normType === 'DEPOSIT')
      ? buildFilter(supabase.from('deposits').select('*')).order('created_at', { ascending: false }).limit(200)
      : Promise.resolve({ data: [] }),
    (normType === 'ALL' || normType === 'WITHDRAW')
      ? buildFilter(supabase.from('withdrawals').select('*')).order('created_at', { ascending: false }).limit(200)
      : Promise.resolve({ data: [] }),
    (normType !== 'DEPOSIT' && normType !== 'WITHDRAW')
      ? buildFilter(supabase.from('ledger').select('*')).order('created_at', { ascending: false }).limit(400)
      : Promise.resolve({ data: [] })
  ]);

  const items = [];
  for (const r of depRes.data || []) {
    items.push({
      id: r.id,
      requestId: r.request_id || r.id,
      category: 'DEPOSIT',
      type: 'DEPOSIT',
      method: r.method_name || 'Deposit',
      status: String(r.status || 'PENDING').toUpperCase(),
      amount: Math.max(0, Number(r.amount || 0)),
      signedAmount: Math.max(0, Number(r.amount || 0)),
      note: r.note || '',
      createdAt: toCompatTimestamp(r.created_at)
    });
  }
  for (const r of wdRes.data || []) {
    items.push({
      id: r.id,
      requestId: r.request_id || r.id,
      category: 'WITHDRAW',
      type: 'WITHDRAW',
      method: r.method_name || 'Withdrawal',
      status: String(r.status || 'PENDING').toUpperCase(),
      amount: Math.max(0, Number(r.amount || 0)),
      signedAmount: -Math.max(0, Number(r.amount || 0)),
      note: r.note || '',
      createdAt: toCompatTimestamp(r.created_at)
    });
  }
  const ledgerLabels = {
    BET_PLACE: 'Live Keno Bet',
    BET_CANCEL_REFUND: 'Bet Refund',
    BET_WIN: 'Live Keno Win',
    PROMO_BONUS: 'Promo Bonus',
    TIER_SURPRISE_BONUS: 'Surprise Vault',
    ADMIN_ADJUST: 'Balance Adjustment',
    USER_CREATE_GRANT: 'Welcome Balance',
    MIGRATION_OPENING: 'Opening Balance'
  };
  for (const l of ledRes.data || []) {
    const et = String(l.entry_type || l.type || '').toUpperCase();
    if (!ledgerLabels[et]) continue;
    const cat = et === 'BET_WIN' ? 'WIN'
      : (et === 'PROMO_BONUS' ? 'PROMO'
        : ((et === 'BET_PLACE' || et === 'BET_CANCEL_REFUND') ? 'BET' : 'REWARD'));
    if (normType !== 'ALL' && cat !== normType) continue;
    items.push({
      id: `led_${l.id}`,
      requestId: l.ref_id || l.request_id || String(l.id),
      category: cat,
      type: et,
      method: ledgerLabels[et],
      status: et === 'BET_CANCEL_REFUND' ? 'REFUNDED' : 'COMPLETED',
      amount: Math.abs(Number(l.amount || 0)),
      signedAmount: Number(l.amount || 0),
      note: l.note || '',
      createdAt: toCompatTimestamp(l.created_at)
    });
  }

  const filtered = cleanSearch
    ? items.filter((it) =>
        `${it.method} ${it.status} ${it.requestId} ${it.note} ${it.type}`.toLowerCase().includes(cleanSearch)
      )
    : items;
  filtered.sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));

  let totalAmount = 0, approvedAmount = 0;
  for (const it of filtered) {
    totalAmount += Math.max(0, Number(it.amount || 0));
    if (it.status === 'APPROVED' || it.status === 'COMPLETED') approvedAmount += Math.max(0, Number(it.amount || 0));
  }
  const paged = filtered.slice(offset, offset + Math.max(1, limitCount));
  return {
    rows: paged,
    totalCount: filtered.length,
    summary: { totalAmount, approvedAmount, count: filtered.length }
  };
}

// --- MIGRATION #12: ADMIN PRO FINANCE OVERVIEW (2 BALANCE BOXES + NORMAL ADMIN USERS) & PROFIT ANALYTICS ---
export async function loadAdminFinanceOverview() {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_get_finance_overview');
  if (!error && data && typeof data === 'object') {
    return data;
  }

  // Graceful fallback if Migration #12 SQL hasn't been applied yet (aggregates directly via RLS-authorized Pro Admin queries)
  const msg = String(error?.message || '');
  const isMissingRpc = error?.code === 'PGRST202' || /admin_get_finance_overview|could not find the function/i.test(msg);
  if (error && !isMissingRpc) throw error;

  const [rolesRes, profilesRes, walletsRes] = await Promise.all([
    supabase.from('user_roles').select('*').order('created_at', { ascending: false }).limit(500),
    supabase.from('profiles').select('id, display_name, username, email, role, status, created_by_uid, games_played, total_wagered, total_won, created_at').limit(2000),
    supabase.from('wallets').select('user_id, balance').limit(2000)
  ]);

  const roles = Array.isArray(rolesRes.data) ? rolesRes.data : [];
  const profiles = Array.isArray(profilesRes.data) ? profilesRes.data : [];
  const walletMap = new Map((walletsRes.data || []).map((w) => [w.user_id, Number(w.balance || 0)]));
  const profileMap = new Map(profiles.map((p) => [p.id, p]));
  const allAdminIds = new Set(roles.map((r) => r.user_id));
  const normalRoles = roles.filter((r) => String(r.admin_tier || '').toLowerCase() === 'normal');
  const normalAdminIds = new Set(normalRoles.map((r) => r.user_id));

  let normalLimitTotal = 0;
  let normalWalletTotal = 0;
  let normalActiveCount = 0;
  let normalUsersCount = 0;
  let normalUsersBalTotal = 0;
  let directPlayersCount = 0;
  let directPlayersBalTotal = 0;

  const usersByNormalAdmin = new Map();
  for (const p of profiles) {
    if (p.role !== 'player') continue;
    const bal = Math.max(0, Number(walletMap.get(p.id) || 0));
    if (p.created_by_uid && normalAdminIds.has(p.created_by_uid) && p.id !== p.created_by_uid) {
      normalUsersCount += 1;
      normalUsersBalTotal += bal;
      const arr = usersByNormalAdmin.get(p.created_by_uid) || [];
      arr.push({
        user_id: p.id,
        display_name: p.display_name || 'Player',
        username: p.username || null,
        email: p.email || '',
        status: p.status || 'active',
        balance: bal,
        games_played: Number(p.games_played || 0),
        total_wagered: Number(p.total_wagered || 0),
        total_won: Number(p.total_won || 0),
        created_at: p.created_at
      });
      usersByNormalAdmin.set(p.created_by_uid, arr);
    } else if (!allAdminIds.has(p.id)) {
      directPlayersCount += 1;
      directPlayersBalTotal += bal;
    }
  }

  const normalAdmins = normalRoles.map((r) => {
    const pAdmin = profileMap.get(r.user_id);
    const lim = Math.max(0, Number(r.admin_balance || 0));
    const ownW = Math.max(0, Number(walletMap.get(r.user_id) || 0));
    normalLimitTotal += lim;
    normalWalletTotal += ownW;
    if (!r.disabled) normalActiveCount += 1;
    const uList = (usersByNormalAdmin.get(r.user_id) || []).sort((a, b) => (b.balance - a.balance));
    const uBal = uList.reduce((s, u) => s + Number(u.balance || 0), 0);
    return {
      uid: r.user_id,
      email: r.email || pAdmin?.email || '',
      display_name: r.display_name || pAdmin?.display_name || r.username || r.email || 'Normal Admin',
      username: r.username || pAdmin?.username || null,
      admin_balance: lim,
      own_wallet_balance: ownW,
      disabled: Boolean(r.disabled),
      created_at: r.created_at,
      users_count: uList.length,
      users_balance_total: uBal,
      total_pool_iqd: lim + uBal,
      users: uList
    };
  });

  return {
    normal_admins_count: normalRoles.length,
    normal_admins_active_count: normalActiveCount,
    normal_admins_limit_total: normalLimitTotal,
    normal_admins_wallet_total: normalWalletTotal,
    normal_admins_users_count: normalUsersCount,
    normal_admins_users_balance_total: normalUsersBalTotal,
    normal_admins_combined_total: normalLimitTotal + normalUsersBalTotal,
    direct_players_count: directPlayersCount,
    direct_players_balance_total: directPlayersBalTotal,
    all_players_balance_total: directPlayersBalTotal + normalUsersBalTotal,
    grand_total_iqd: normalLimitTotal + directPlayersBalTotal + normalUsersBalTotal,
    normal_admins: normalAdmins,
    fallbackMode: true,
    generated_at: new Date().toISOString()
  };
}

export async function loadAdminProfitAnalytics() {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('admin_get_profit_analytics');
  if (!error && data && typeof data === 'object') {
    return data;
  }

  const msg = String(error?.message || '');
  const isMissingRpc = error?.code === 'PGRST202' || /admin_get_profit_analytics|could not find the function/i.test(msg);
  if (error && !isMissingRpc) throw error;

  // Fallback: pull site-wide day/week/month from admin_get_rtp_analytics if available, and compute lifetime per-normal-admin from profiles
  const [rtpRes, finRes] = await Promise.all([
    supabase.rpc('admin_get_rtp_analytics', { p_days: 30 }).then((r) => (r.error ? null : r.data)).catch(() => null),
    loadAdminFinanceOverview().catch(() => null)
  ]);

  const toBucket = (src) => {
    const stakes = Number(src?.stakes || 0);
    const payouts = Number(src?.payouts || 0);
    const profit = stakes - payouts;
    return {
      stakes,
      payouts,
      profit,
      profit_rate: stakes > 0 ? Math.round((profit * 10000) / stakes) / 100 : null,
      bets_count: Number(src?.bets_count || 0),
      rounds_count: Number(src?.rounds_count || 0)
    };
  };
  const emptyBucket = () => ({ stakes: 0, payouts: 0, profit: 0, profit_rate: null, bets_count: 0, rounds_count: 0 });

  const normalAdmins = (finRes?.normal_admins || []).map((na) => {
    const allStakes = (na.users || []).reduce((s, u) => s + Number(u.total_wagered || 0), 0);
    const allPayouts = (na.users || []).reduce((s, u) => s + Number(u.total_won || 0), 0);
    const allProfit = allStakes - allPayouts;
    const allB = {
      stakes: allStakes,
      payouts: allPayouts,
      profit: allProfit,
      profit_rate: allStakes > 0 ? Math.round((allProfit * 10000) / allStakes) / 100 : null,
      bets_count: (na.users || []).reduce((s, u) => s + Number(u.games_played || 0), 0)
    };
    return {
      uid: na.uid,
      email: na.email,
      display_name: na.display_name,
      username: na.username,
      admin_balance: na.admin_balance,
      disabled: na.disabled,
      users_count: na.users_count,
      users_balance_total: na.users_balance_total,
      day: emptyBucket(),
      week: emptyBucket(),
      month: emptyBucket(),
      all: allB
    };
  });

  return {
    site: {
      day: toBucket(rtpRes?.today),
      week: toBucket(rtpRes?.week),
      month: toBucket(rtpRes?.month),
      all: toBucket(rtpRes?.month)
    },
    direct_players: { day: emptyBucket(), week: emptyBucket(), month: emptyBucket(), all: emptyBucket() },
    normal_admins_total: { day: emptyBucket(), week: emptyBucket(), month: emptyBucket(), all: emptyBucket() },
    normal_admins: normalAdmins,
    migrationNeeded: true,
    generated_at: new Date().toISOString()
  };
}

export function normalizeHttpsBaseUrl(raw) {
  let s = String(raw ?? '').trim().replace(/\s+/g, '');
  if (!s) return '';
  if (/^http:\/\//i.test(s)) {
    s = `https://${s.slice(7)}`;
  } else if (!/^https:\/\//i.test(s)) {
    if (!/^[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(s)) return '';
    s = `https://${s}`;
  }
  try {
    const u = new URL(s);
    if (u.protocol !== 'https:') return '';
    return u.toString().replace(/\/+$/, '');
  } catch (_) {
    return '';
  }
}

function formatProxyError(raw, fallback = 'Sportsbook proxy error', depth = 0) {
  if (!raw || depth > 3) return fallback;
  if (typeof raw === 'string') {
    const t = raw.trim();
    return (t && t !== '[object Object]') ? t : fallback;
  }
  if (typeof raw === 'object') {
    const code = typeof raw.code === 'string' ? raw.code.trim() : '';
    const nested = raw.message ?? raw.detail ?? raw.description ?? raw.reason ?? raw.error ?? raw.errors;
    const msg = nested !== undefined ? formatProxyError(nested, '', depth + 1) : '';
    if (code && msg && msg !== code) return `${code}: ${msg}`;
    if (msg) return msg;
    if (code) return code;
    try {
      const s = JSON.stringify(raw);
      if (s && s !== '{}' && s !== '[]') return s.slice(0, 260);
    } catch (_) {}
  }
  const str = String(raw);
  return (str && str !== '[object Object]') ? str : fallback;
}

const _sbProxyCache = new Map();
const _sbProxyInFlight = new Map();
const _SB_BACKOFF_MS = [5_000, 15_000, 35_000, 60_000];
const _SB_AUTH_PAUSE_MS = 30_000;
const _sbCircuit = {
  failCount: 0,
  openUntil: 0,
  authBlockedUntil: 0,
  lastStatus: 0,
  lastError: '',
  lastTokenHash: ''
};
const _sbProxyCacheTtls = {
  config: 60_000,
  'get-provider-status': 60_000,
  'check-config': 60_000,
  'get-config': 60_000,
  'proxy-config': 60_000,
  endpoints: 60_000,
  'list-endpoints': 60_000,
  'provider-status': 60_000,
  info: 60_000,
  health: 5 * 60_000,
  status: 5 * 60_000,
  quota: 5 * 60_000,
  'check-quota': 5 * 60_000,
  usage: 5 * 60_000,
  'check-key': 5 * 60_000,
  leagues: 24 * 60 * 60_000,
  'list-leagues': 24 * 60 * 60_000,
  fixtures: 3 * 60_000,
  scoreboard: 3 * 60_000,
  live: 45_000,
  odds: 5 * 60_000,
  'live-odds': 45_000,
  'list-odds-preview': 60_000,
  standings: 6 * 60 * 60_000
};

function _hashTokenTail(token) {
  const s = String(token || '');
  return s ? `${s.length}:${s.slice(-12)}` : '';
}

function _recordCircuitFailure(status, message, isAuth = false) {
  _sbCircuit.lastStatus = Number(status || 0);
  _sbCircuit.lastError = String(message || '').slice(0, 220);
  if (isAuth) {
    _sbCircuit.authBlockedUntil = Date.now() + _SB_AUTH_PAUSE_MS;
    return;
  }
  const idx = Math.min(_sbCircuit.failCount, _SB_BACKOFF_MS.length - 1);
  _sbCircuit.failCount = Math.min(_sbCircuit.failCount + 1, _SB_BACKOFF_MS.length);
  _sbCircuit.openUntil = Date.now() + _SB_BACKOFF_MS[idx];
}

function _recordCircuitSuccess(status = 200) {
  _sbCircuit.failCount = 0;
  _sbCircuit.openUntil = 0;
  _sbCircuit.authBlockedUntil = 0;
  _sbCircuit.lastStatus = Number(status || 200);
  _sbCircuit.lastError = '';
}

export function getSportsbookProxyCircuitState() {
  const now = Date.now();
  const circuitRemainingMs = Math.max(0, _sbCircuit.openUntil - now);
  const authRemainingMs = Math.max(0, _sbCircuit.authBlockedUntil - now);
  return {
    circuitOpen: circuitRemainingMs > 0,
    circuitRemainingMs,
    authPaused: authRemainingMs > 0,
    authRemainingMs,
    failCount: _sbCircuit.failCount,
    lastStatus: _sbCircuit.lastStatus,
    lastError: _sbCircuit.lastError,
    inFlightCount: _sbProxyInFlight.size
  };
}

export function resetSportsbookProxyCircuit() {
  _sbCircuit.failCount = 0;
  _sbCircuit.openUntil = 0;
  _sbCircuit.authBlockedUntil = 0;
  _sbCircuit.lastStatus = 0;
  _sbCircuit.lastError = '';
}

export function clearSportsbookProxyCache() {
  _sbProxyCache.clear();
  _sbProxyInFlight.clear();
  resetSportsbookProxyCircuit();
}

export async function invokeSportsbookProxy(payload = {}) {
  if (!supabase) {
    const err = new Error('Supabase client is not configured.');
    err.code = 'PROXY_UNAVAILABLE';
    err.status = 503;
    throw err;
  }
  const { data: sessionRes } = await supabase.auth.getSession();
  const accessToken = sessionRes?.session?.access_token;
  if (!accessToken) {
    _recordCircuitFailure(401, 'Authentication required for Sportsbook.', true);
    const err = new Error('Authentication required for Sportsbook. Please sign in again.');
    err.status = 401;
    err.code = 'PROXY_AUTH_PAUSED';
    throw err;
  }
  const tokHash = _hashTokenTail(accessToken);
  if (_sbCircuit.lastTokenHash && tokHash !== _sbCircuit.lastTokenHash) {
    // User refreshed or re-authenticated with a new JWT — lift auth pause automatically.
    _sbCircuit.authBlockedUntil = 0;
  }
  _sbCircuit.lastTokenHash = tokHash;

  // Never mutate caller object, never send any API key/secret from the browser.
  const body = { ...(payload || {}) };
  for (const k of Object.keys(body)) {
    if (/api.?key|secret|token/i.test(k)) delete body[k];
  }
  const act = String(body.action || '').toLowerCase().replace(/_/g, '-');
  const forceFresh = Boolean(body.forceFresh);
  const manualProbeAllowed = forceFresh && (
    act === 'config' || act === 'check-config' || act === 'get-provider-status' ||
    act === 'health' || act === 'quota' || act === 'check-quota' || act === 'status'
  );

  // Respect auth pause & exponential backoff circuit breaker to prevent request storms
  const now = Date.now();
  if (!manualProbeAllowed && _sbCircuit.authBlockedUntil > now) {
    const waitSec = Math.max(1, Math.ceil((_sbCircuit.authBlockedUntil - now) / 1000));
    const err = new Error(`Session check paused (${waitSec}s cooldown) after HTTP ${_sbCircuit.lastStatus || 401}. Please sign in again.`);
    err.code = 'PROXY_AUTH_PAUSED';
    err.status = _sbCircuit.lastStatus || 401;
    throw err;
  }
  if (!manualProbeAllowed && _sbCircuit.openUntil > now) {
    const waitSec = Math.max(1, Math.ceil((_sbCircuit.openUntil - now) / 1000));
    const err = new Error(`Sportsbook proxy cooling down (${waitSec}s left) after HTTP ${_sbCircuit.lastStatus || 502}.`);
    err.code = 'PROXY_CIRCUIT_OPEN';
    err.status = _sbCircuit.lastStatus || 502;
    throw err;
  }

  const ttlMs = _sbProxyCacheTtls[act] || 0;
  const reqKey = `${act}:${String(body.date || '')}:${String(body.region || '')}:${String(body.league || '')}:${String(body.leagueIds || body.league_ids || '')}:${String(body.fixtureId || body.fixture || body.eventId || '')}:${String(body.search || '')}:${body.live ? '1' : '0'}:${body.all ? '1' : '0'}:${body.includeLive ? '1' : '0'}`;
  const cacheKey = ttlMs > 0 ? reqKey : '';

  if (cacheKey && !forceFresh) {
    const hit = _sbProxyCache.get(cacheKey);
    if (hit && Date.now() < hit.exp) return hit.data;
  }

  // Deduplicate concurrent in-flight requests for the exact same query key
  if (_sbProxyInFlight.has(reqKey)) {
    return _sbProxyInFlight.get(reqKey);
  }

  const workPromise = (async () => {
    const { data, error } = await supabase.functions.invoke('sportsbook-proxy', {
      body,
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (error) {
      const status = Number(error?.context?.status || error?.status || 0);
      let bodyErr = '';
      let bodyJson = null;
      try {
        if (error?.context && typeof error.context.json === 'function') {
          bodyJson = await error.context.json();
          bodyErr = formatProxyError(bodyJson?.error ?? bodyJson?.message ?? bodyJson, '');
        }
      } catch (_) {}
      const outErr = new Error(bodyErr || formatProxyError(error.message, 'Sportsbook proxy error'));
      if (status) outErr.status = status;
      if (bodyJson && typeof bodyJson === 'object') outErr.details = bodyJson;
      if (status === 401 || status === 403 || /FORBIDDEN|UNAUTHORIZED/i.test(bodyErr)) {
        outErr.code = status === 401 ? 'PROXY_AUTH_PAUSED' : 'FORBIDDEN_PRO_ADMIN_ONLY';
        _recordCircuitFailure(status || 401, outErr.message, true);
      } else if (status >= 500 || /502|503|504|Bad Gateway|FunctionsFetchError|Failed to send a request|network|timeout/i.test(`${bodyErr} ${error.message || ''}`)) {
        outErr.status = status || 502;
        outErr.code = status === 404 ? 'PROXY_UNAVAILABLE' : 'PROXY_BAD_GATEWAY';
        outErr.message = `HTTP ${outErr.status} from sportsbook-proxy (${outErr.message || 'Bad Gateway / unreachable'}). Backing off automatically.`;
        _recordCircuitFailure(outErr.status, outErr.message, false);
      } else if (
        status === 404 ||
        /NOT_FOUND|Requested function was not found|not found/i.test(
          `${bodyErr} ${bodyJson?.code || ''} ${error.message || ''}`
        )
      ) {
        outErr.code = 'PROXY_UNAVAILABLE';
        if (!outErr.status) outErr.status = 404;
        outErr.message =
          'Edge Function "sportsbook-proxy" returned 404 (NOT_FOUND). Confirm it is deployed under exact slug "sportsbook-proxy" (with "s") on gmwpcktgbmimtkhkllka.';
        _recordCircuitFailure(404, outErr.message, false);
      } else if (bodyErr) {
        outErr.code = bodyErr.slice(0, 64);
      }
      throw outErr;
    }

    if (data && data.ok === false) {
      const rawErr = data.error;
      const isOldProxy = rawErr === '[object Object]';
      const errText = isOldProxy
        ? 'Old sportsbook-proxy code is still deployed on Supabase. Open Supabase Dashboard -> Edge Functions -> sportsbook-proxy -> replace index.ts with the new code -> click Deploy.'
        : formatProxyError(rawErr, 'Sportsbook proxy denied');
      const hintText = data.hint && typeof data.hint === 'string' ? ` — ${data.hint}` : '';
      const verTag = data.proxy_version ? ` [${data.proxy_version}]` : '';
      const fullMsg = `${errText}${verTag}${hintText}`;
      const outErr = new Error(fullMsg);
      const safeStatus = Number(data.http_status || 200);
      outErr.code = isOldProxy
        ? 'OLD_PROXY_DEPLOYED'
        : (/INTERNAL_SAFE_ERROR/i.test(errText)
          ? 'INTERNAL_SAFE_ERROR'
          : (/INVALID_ACTION/i.test(errText)
            ? 'INVALID_ACTION'
            : (/INVALID_LEAGUE/i.test(errText)
              ? 'INVALID_LEAGUE'
              : (/API_FOOTBALL_KEY_NOT_CONFIGURED/i.test(errText)
                ? 'API_FOOTBALL_KEY_NOT_CONFIGURED'
                : (/FORBIDDEN/i.test(errText) ? 'FORBIDDEN_PRO_ADMIN_ONLY' : errText.slice(0, 64))))));
      outErr.status = outErr.code === 'FORBIDDEN_PRO_ADMIN_ONLY' ? 403 : (outErr.code === 'INTERNAL_SAFE_ERROR' ? 500 : safeStatus);
      outErr.details = data;
      if (outErr.code === 'INTERNAL_SAFE_ERROR') {
        _recordCircuitFailure(500, fullMsg, false);
      } else if (outErr.code === 'FORBIDDEN_PRO_ADMIN_ONLY') {
        _recordCircuitFailure(403, fullMsg, true);
      }
      throw outErr;
    }

    const okStatus = Number(data?.http_status || 200);
    _recordCircuitSuccess(okStatus);
    if (data && typeof data === 'object' && !('http_status' in data)) {
      data.http_status = okStatus;
    }
    if (cacheKey && ttlMs > 0 && data && data.ok !== false) {
      if (_sbProxyCache.size > 120) {
        const oldest = _sbProxyCache.keys().next().value;
        if (oldest) _sbProxyCache.delete(oldest);
      }
      _sbProxyCache.set(cacheKey, { data, exp: Date.now() + ttlMs });
    }
    if (act === 'save-provider-config' || act === 'save-keys') {
      _sbProxyCache.clear();
      resetSportsbookProxyCircuit();
    }
    return data;
  })();

  _sbProxyInFlight.set(reqKey, workPromise);
  try {
    return await workPromise;
  } finally {
    if (_sbProxyInFlight.get(reqKey) === workPromise) {
      _sbProxyInFlight.delete(reqKey);
    }
  }
}

// --- API-FOOTBALL v3 CONVENIENCE HELPERS (via sportsbook-proxy, server secret only) ---
export async function fetchSportsbookProxyConfig(forceFresh = false) {
  return await invokeSportsbookProxy({ action: 'config', forceFresh: Boolean(forceFresh) });
}

export async function fetchApiFootballHealth(forceFresh = false) {
  return await invokeSportsbookProxy({ action: 'health', forceFresh: Boolean(forceFresh) });
}

export async function fetchApiFootballLeagues({ region = '', leagueIds = '', search = '', current = true, forceFresh = false } = {}) {
  return await invokeSportsbookProxy({ action: 'leagues', region, leagueIds, search, current, forceFresh: Boolean(forceFresh) });
}

export async function fetchApiFootballFixtures({ date = '', region = '', league = '', leagueIds = '', forceFresh = false } = {}) {
  return await invokeSportsbookProxy({ action: 'fixtures', date, region, league, leagueIds, forceFresh: Boolean(forceFresh) });
}

export async function fetchApiFootballLive({ region = '', league = '', leagueIds = '', forceFresh = false } = {}) {
  return await invokeSportsbookProxy({ action: 'live', region, league, leagueIds, forceFresh: Boolean(forceFresh) });
}

export async function fetchApiFootballOdds(fixtureId, forceFresh = false) {
  return await invokeSportsbookProxy({ action: 'odds', fixtureId: String(fixtureId || '').trim(), forceFresh: Boolean(forceFresh) });
}

export async function fetchApiFootballLiveOdds(fixtureId = '', forceFresh = false) {
  const payload = { action: 'live-odds', forceFresh: Boolean(forceFresh) };
  if (fixtureId) payload.fixtureId = String(fixtureId).trim();
  return await invokeSportsbookProxy(payload);
}

// --- SPORTSBOOK ENGINE RPCs (Server-Authoritative — API-Football v3 Only) ---
export async function fetchSportsbookPublicConfig() {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('sportsbook_get_public_config');
  if (error) return null;
  return data || null;
}

export async function placeSportsbookBetRpc({
  requestId,
  walletMode = 'VIRTUAL',
  betType = 'SINGLE',
  stake,
  acceptPolicy = 'ask',
  selections = [],
  matchSnapshot = {}
}) {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase.rpc('sportsbook_place_bet', {
    p_request_id: String(requestId || newRequestId('sb')),
    p_wallet_mode: String(walletMode || 'VIRTUAL').toUpperCase(),
    p_bet_type: String(betType || 'SINGLE').toUpperCase(),
    p_stake: Math.round(Number(stake || 0)),
    p_accept_policy: String(acceptPolicy || 'ask').toLowerCase(),
    p_selections: selections,
    p_match_snapshot: matchSnapshot || {}
  });
  if (error) throw error;
  if (data?.wallet_mode === 'REAL' && data?.balance_after !== undefined && data?.balance_after !== null) {
    balanceStore.applyServer(data.balance_after, data.wallet_version);
  }
  return data;
}

export async function settleSportsbookBetRpc(betId, outcomeMap, providerRef = '') {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase.rpc('sportsbook_settle_bet', {
    p_bet_id: betId,
    p_outcome_map: outcomeMap || {},
    p_provider_ref: String(providerRef || '')
  });
  if (error) throw error;
  if (data?.balance_after !== undefined && data?.balance_after !== null) {
    try { await balanceStore.refresh(); } catch (_) {}
  }
  return data;
}

export async function fetchUserSportsbookBetsRpc(limit = 50) {
  if (!supabase) return [];
  const { data, error } = await supabase.rpc('sportsbook_get_user_bets', {
    p_limit: Math.max(1, Math.min(100, Number(limit || 50)))
  });
  if (error) throw error;
  return Array.isArray(data) ? data : [];
}

export async function fetchAllOpenSportsbookBetsAdminRpc(limit = 100) {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('sportsbook_admin_get_open_bets', {
    p_limit: Math.max(1, Math.min(200, Number(limit || 100)))
  });
  if (error) {
    const msg = String(error.message || '');
    if (/could not find the function|does not exist|42883|PGRST202/i.test(msg)) return null;
    throw error;
  }
  return Array.isArray(data) ? data : [];
}

export async function adminUpdateSportsbookSettingsRpc(patch = {}) {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const payload = { ...(patch || {}) };
  const missingCols = [];
  let lastErr = null;
  for (let attempt = 0; attempt < 8; attempt++) {
    const { data, error } = await supabase.rpc('sportsbook_admin_update_settings', {
      p_patch: payload
    });
    if (!error) {
      if (data && typeof data === 'object') {
        return { ...data, _missingCols: missingCols };
      }
      return data;
    }
    const msg = String(error.message || '');
    const colMatch = msg.match(/column\s+"?([a-z0-9_]+)"?\s+(?:of relation\s+"?[a-z0-9_]+"?\s+)?does not exist/i);
    if (colMatch && colMatch[1] && Object.prototype.hasOwnProperty.call(payload, colMatch[1])) {
      missingCols.push(colMatch[1]);
      delete payload[colMatch[1]];
      lastErr = error;
      if (!Object.keys(payload).length) break;
      continue;
    }
    throw error;
  }
  throw lastErr || new Error('Failed to save sportsbook settings.');
}

export async function adminSetSportsbookMarketStateRpc({
  matchId,
  marketKey = 'ALL',
  status = 'SUSPENDED',
  reason = 'MANUAL_ADMIN',
  cooldownSeconds = null,
  eventRef = null
}) {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase.rpc('sportsbook_admin_set_market_state', {
    p_match_id: String(matchId || ''),
    p_market_key: String(marketKey || 'ALL'),
    p_status: String(status || 'SUSPENDED'),
    p_reason: String(reason || ''),
    p_cooldown_seconds: cooldownSeconds ? Number(cooldownSeconds) : null,
    p_event_ref: eventRef ? String(eventRef) : null
  });
  if (error) throw error;
  return data;
}

export async function adminGetSportsbookMonitoringRpc() {
  if (!supabase) throw new Error('Supabase client is not configured.');
  const { data, error } = await supabase.rpc('sportsbook_admin_get_monitoring');
  if (error) throw error;
  return data;
}

export async function fetchSportsbookAdminAnalyticsRpc(limit = 300) {
  if (!supabase) return null;
  const { data, error } = await supabase.rpc('sportsbook_admin_get_player_analytics', {
    p_limit: Math.max(20, Math.min(1000, Number(limit || 300)))
  });
  if (error) {
    const msg = String(error.message || '');
    if (/could not find the function|does not exist|42883|PGRST202/i.test(msg)) return null;
    throw error;
  }
  return data || null;
}

export async function fetchSportsbookFavorites() {
  if (!supabase) return [];
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess?.session?.user?.id;
  if (!uid) return [];
  const { data, error } = await supabase
    .from('sportsbook_favorites')
    .select('fav_type, ref_id, label, created_at')
    .eq('user_id', uid)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) return [];
  return Array.isArray(data) ? data : [];
}

export async function toggleSportsbookFavoriteRpc({ favType = 'MATCH', refId, label = '', add = true }) {
  if (!supabase) return false;
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess?.session?.user?.id;
  if (!uid || !refId) return false;
  if (add) {
    const { error } = await supabase
      .from('sportsbook_favorites')
      .upsert({
        user_id: uid,
        fav_type: String(favType).toUpperCase() === 'LEAGUE' ? 'LEAGUE' : 'MATCH',
        ref_id: String(refId).slice(0, 80),
        label: String(label || '').slice(0, 160)
      });
    return !error;
  }
  const { error } = await supabase
    .from('sportsbook_favorites')
    .delete()
    .eq('user_id', uid)
    .eq('fav_type', String(favType).toUpperCase() === 'LEAGUE' ? 'LEAGUE' : 'MATCH')
    .eq('ref_id', String(refId).slice(0, 80));
  return !error;
}

export async function saveSportsbookBookingCodeRpc(code, selections = [], expiresAtIso = null) {
  if (!supabase) return false;
  const { data: sess } = await supabase.auth.getSession();
  const uid = sess?.session?.user?.id;
  if (!uid || !code || !Array.isArray(selections) || !selections.length) return false;
  const cleanCode = String(code).trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (cleanCode.length < 4) return false;
  const expiresAt = expiresAtIso || new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  let { error } = await supabase
    .from('sportsbook_booking_codes')
    .insert({
      code: cleanCode,
      created_by: uid,
      selections,
      expires_at: expiresAt
    });
  if (error && /column.*expires_at.*does not exist/i.test(String(error.message || ''))) {
    const retry = await supabase
      .from('sportsbook_booking_codes')
      .insert({ code: cleanCode, created_by: uid, selections });
    error = retry.error;
  }
  return !error;
}

export async function loadSportsbookBookingCodeRpc(code) {
  if (!supabase) return null;
  const cleanUpper = String(code || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  if (cleanUpper.length < 4) return null;
  let { data, error } = await supabase
    .from('sportsbook_booking_codes')
    .select('code, selections, created_at, expires_at')
    .in('code', [cleanUpper, cleanUpper.toLowerCase()])
    .maybeSingle();
  if (error && /column.*created_at.*does not exist/i.test(String(error.message || ''))) {
    const retry = await supabase
      .from('sportsbook_booking_codes')
      .select('code, selections, expires_at')
      .in('code', [cleanUpper, cleanUpper.toLowerCase()])
      .maybeSingle();
    data = retry.data;
    error = retry.error;
  }
  if (error || !data || !Array.isArray(data.selections)) return null;
  return data;
}

// Expose data-only reconciliation tools on window for admin diagnostics without altering UI markup
if (typeof window !== 'undefined') {
  window.NovaKenoAdmin = {
    verifyUserBalance: verifyUserBalanceRpc,
    checkAllWalletMismatches: checkAllWalletMismatchesRpc,
    getBalanceSnapshot: () => ({
      balance: balanceStore.balance,
      serverBalance: balanceStore.serverBalance,
      version: balanceStore.version
    })
  };
}
