/**
 * NovaKeno — Single Source of Truth Configuration & Math Engine
 * Shared by: Web App (app.js), Legal Pages (terms.html, privacy.html), and Node unit tests.
 * All limits, odds, RTP, and reveal timing MUST be read from this config (or Firestore overrides).
 */

export const DEFAULT_GAME_CONFIG = {
  minStake: 1000,
  maxStake: 50000,                       // total stake per bet slip
  maxBetsPerUserPerRound: 100,           // max sets per user per round
  maxStakePerUserPerRound: 500000,       // max total IQD one user can bet per round
  maxPayoutPerUserPerRound: 10000000,    // max payout per user per round
  maxPayoutPerRound: 10000000,           // max combined payout all users per draw
  targetRtp: 0.75,                       // 75% target RTP
  ballRevealSeconds: 3,                  // 20 balls x 3s = 60s draw reveal
  roundDurationSeconds: 180,             // 3-minute total cycle (60s draw + 120s betting)
  happyHourMultiplier: 1.0,
  autoDrawEnabled: true,
  proModeBannerText: 'LIVE 3-MINUTE KENO STUDIO',
  maintenanceMode: false,
  depositMaintenance: false,
  withdrawMaintenance: false,
  kenoMaintenance: false,
  maintenanceNote: '',
  minDepositIqd: 2000,
  minWithdrawIqd: 10000,
  maxWalletIqd: 5000000,
  depositProcessingTime: '5–30 minutes',
  withdrawProcessingTime: '15–60 minutes',
  contactEmail: 'support@novvabet.com',
  termsUpdatedDate: '2026-12-22',
  supportChannel: {
    enabled: true,
    preset: 'telegram',
    label: 'Telegram Support',
    handle: '@Novvabetsupport',
    url: 'https://t.me/Novvabetsupport',
    logoUrl: '',
    googleLoginEnabled: true,
    walletTelegramEnabled: true,
    sportsbookEnabled: false
  },
  // Calibrated 75% RTP Payout Table (every pick count row 1..10 is strictly within 74%-76% RTP)
  payoutTable: {
    1: { 1: 3 },
    2: { 2: 12.5 },
    3: { 2: 1.7, 3: 37 },
    4: { 3: 7.5, 4: 140 },
    5: { 3: 2.3, 4: 19, 5: 510 },
    6: { 4: 7.5, 5: 110, 6: 1550 },
    7: { 4: 5.7, 5: 23.5, 6: 195, 7: 4600 },
    8: { 5: 17.5, 6: 89, 7: 890, 8: 18000 },
    9: { 5: 9.5, 6: 34, 7: 240, 8: 2500, 9: 36000 },
    10: { 6: 28, 7: 140, 8: 920, 9: 11000, 10: 110000 }
  },
  // Aligned ~75% RTP single-outcome odds
  allInOdds: {
    1: 3, 2: 12.5, 3: 54, 4: 245, 5: 1160,
    6: 5800, 7: 30700, 8: 172000, 9: 1030000, 10: 6680000
  },
  noneInOdds: {
    1: 1.0, 2: 1.34, 3: 1.8, 4: 2.43, 5: 3.3,
    6: 4.5, 7: 6.17, 8: 8.5, 9: 11.77, 10: 16.38
  }
};

export function clonePayoutTable(src) {
  const out = {};
  const fallback = DEFAULT_GAME_CONFIG.payoutTable;
  for (let n = 1; n <= 10; n++) {
    const rawRow = (src && (src[n] || src[String(n)])) || fallback[n];
    const row = {};
    if (rawRow && typeof rawRow === 'object') {
      Object.entries(rawRow).forEach(([k, v]) => {
        const ki = Number(k);
        const mv = Number(v);
        if (Number.isInteger(ki) && ki >= 0 && ki <= n && Number.isFinite(mv) && mv > 0) {
          row[ki] = Math.round(mv * 100) / 100;
        }
      });
    }
    out[n] = Object.keys(row).length > 0 ? row : { ...fallback[n] };
  }
  return out;
}

export function cloneOddsMap(src, fallback) {
  const out = {};
  for (let n = 1; n <= 10; n++) {
    const v = Number((src && (src[n] ?? src[String(n)])) ?? fallback[n]);
    out[n] = Number.isFinite(v) && v > 0 ? Math.round(v * 100) / 100 : fallback[n];
  }
  return out;
}

export function normalizeGameConfig(raw = {}) {
  const d = DEFAULT_GAME_CONFIG;
  const minStake = Math.max(100, Math.round(Number(raw.minStake ?? d.minStake)));
  const maxStake = Math.max(minStake, Math.round(Number(raw.maxStake ?? d.maxStake)));
  const maxBets = Math.max(1, Math.min(500, Math.round(Number(raw.maxBetsPerUserPerRound ?? d.maxBetsPerUserPerRound))));
  const maxStakePerRound = Math.max(maxStake, Math.round(Number(raw.maxStakePerUserPerRound ?? d.maxStakePerUserPerRound)));
  const maxPayoutPerUser = Math.max(1000, Math.round(Number(raw.maxPayoutPerUserPerRound ?? d.maxPayoutPerUserPerRound)));
  const maxPayoutRound = Math.max(maxPayoutPerUser, Math.round(Number(raw.maxPayoutPerRound ?? d.maxPayoutPerRound)));
  const targetRtpRaw = Number(raw.targetRtp ?? d.targetRtp);
  const targetRtp = Number.isFinite(targetRtpRaw) && targetRtpRaw >= 0 && targetRtpRaw <= 1 ? Math.round(targetRtpRaw * 10000) / 10000 : d.targetRtp;
  const ballRevealSeconds = Math.max(1, Math.min(10, Math.round(Number(raw.ballRevealSeconds ?? d.ballRevealSeconds))));
  const roundDurationSeconds = Math.max(
    Math.max(60, 20 * ballRevealSeconds + 15),
    Math.min(300, Math.round(Number(raw.roundDurationSeconds ?? d.roundDurationSeconds)))
  );
  const minDepositIqd = Math.max(500, Math.round(Number(raw.minDepositIqd ?? d.minDepositIqd)));
  const minWithdrawIqd = Math.max(500, Math.round(Number(raw.minWithdrawIqd ?? d.minWithdrawIqd)));
  const maxWalletIqd = Math.max(Math.max(minDepositIqd, minWithdrawIqd), Math.round(Number(raw.maxWalletIqd ?? d.maxWalletIqd)));

  return {
    minStake,
    maxStake,
    maxBetsPerUserPerRound: maxBets,
    maxStakePerUserPerRound: maxStakePerRound,
    maxPayoutPerUserPerRound: maxPayoutPerUser,
    maxPayoutPerRound: maxPayoutRound,
    targetRtp,
    ballRevealSeconds,
    roundDurationSeconds,
    happyHourMultiplier: Math.max(1, Math.min(1.15, Number(raw.happyHourMultiplier ?? d.happyHourMultiplier) || 1)),
    autoDrawEnabled: raw.autoDrawEnabled !== false,
    proModeBannerText: String(raw.proModeBannerText || d.proModeBannerText).slice(0, 100),
    maintenanceMode: Boolean(raw.maintenanceMode),
    depositMaintenance: Boolean(raw.depositMaintenance),
    withdrawMaintenance: Boolean(raw.withdrawMaintenance),
    kenoMaintenance: Boolean(raw.kenoMaintenance),
    maintenanceNote: String(raw.maintenanceNote || '').trim().slice(0, 240),
    minDepositIqd,
    minWithdrawIqd,
    maxWalletIqd,
    depositProcessingTime: String(raw.depositProcessingTime || d.depositProcessingTime),
    withdrawProcessingTime: String(raw.withdrawProcessingTime || d.withdrawProcessingTime),
    contactEmail: String(raw.contactEmail || d.contactEmail).trim(),
    termsUpdatedDate: String(raw.termsUpdatedDate || d.termsUpdatedDate).trim(),
    supportChannel: normalizeSupportChannel(raw.supportChannel ?? raw.support_channel ?? d.supportChannel),
    payoutTable: clonePayoutTable(raw.payoutTable),
    allInOdds: cloneOddsMap(raw.allInOdds, d.allInOdds),
    noneInOdds: cloneOddsMap(raw.noneInOdds, d.noneInOdds)
  };
}

export const DEFAULT_SUPPORT_CHANNEL = {
  enabled: true,
  preset: 'telegram',
  label: 'Telegram Support',
  handle: '@Novvabetsupport',
  url: 'https://t.me/Novvabetsupport',
  logoUrl: '',
  googleLoginEnabled: true,
  walletTelegramEnabled: true,
  sportsbookEnabled: false
};

const ALLOWED_SUPPORT_PRESETS = new Set([
  'telegram', 'whatsapp', 'instagram', 'facebook', 'messenger', 'viber', 'phone', 'headset', 'custom'
]);

export function sanitizeSupportUrl(raw, fallback = '') {
  const s = String(raw ?? '').trim();
  if (!s) return fallback;
  if (/^@(?:[a-zA-Z0-9_]{3,64})$/.test(s)) return `https://t.me/${s.slice(1)}`;
  if (/^\+?\d[\d\s-]{6,20}$/.test(s)) return `https://wa.me/${s.replace(/[^\d]/g, '')}`;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'mailto:' || u.protocol === 'tel:') {
      return u.toString();
    }
  } catch (_) {}
  if (/^[a-z0-9.-]+\.[a-z]{2,}(\/[^\s]*)?$/i.test(s)) {
    return `https://${s}`;
  }
  return fallback;
}

export function sanitizeSupportLogoUrl(raw) {
  const s = String(raw ?? '').trim();
  if (!s || s.length > 260000) return '';
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(s)) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch (_) {}
  return '';
}

export function normalizeSupportChannel(raw = {}) {
  const src = (raw && typeof raw === 'object') ? raw : {};
  const presetRaw = String(src.preset || 'telegram').trim().toLowerCase();
  const preset = ALLOWED_SUPPORT_PRESETS.has(presetRaw) ? presetRaw : 'telegram';
  const enabled = src.enabled !== false;
  const label = String(src.label ?? '').trim().slice(0, 60);
  const handle = String(src.handle ?? '').trim().slice(0, 80);
  const urlRaw = String(src.url ?? '').trim();
  const url = sanitizeSupportUrl(urlRaw, enabled && !urlRaw ? DEFAULT_SUPPORT_CHANNEL.url : '');
  const logoUrl = sanitizeSupportLogoUrl(src.logoUrl ?? src.logo_url ?? '');
  const rawGoogle = src.googleLoginEnabled ?? src.google_login_enabled;
  const googleLoginEnabled = rawGoogle === undefined ? true : Boolean(rawGoogle !== false && rawGoogle !== 'false' && rawGoogle !== 0);
  const rawWalletTg = src.walletTelegramEnabled ?? src.wallet_telegram_enabled;
  const walletTelegramEnabled = rawWalletTg === undefined ? true : Boolean(rawWalletTg !== false && rawWalletTg !== 'false' && rawWalletTg !== 0);
  const rawSb = src.sportsbookEnabled ?? src.sportsbook_enabled;
  const sportsbookEnabled = rawSb === undefined ? false : Boolean(rawSb !== false && rawSb !== 'false' && rawSb !== 0);
  return { enabled, preset, label, handle, url, logoUrl, googleLoginEnabled, walletTelegramEnabled, sportsbookEnabled };
}

export function formatIqdConfig(n) {
  return `${Math.round(Number(n || 0)).toLocaleString('en-US')} IQD`;
}

export function formatNumConfig(n) {
  return Math.round(Number(n || 0)).toLocaleString('en-US');
}

export function binomial(n, k) {
  if (k < 0 || k > n) return 0;
  let r = 1;
  const kk = Math.min(k, n - k);
  for (let i = 1; i <= kk; i++) {
    r = (r * (n - i + 1)) / i;
  }
  return r;
}

export function countCombinations(n, k) {
  return Math.round(binomial(n, k));
}

export function hitProbability(picks, hits) {
  if (hits < 0 || hits > picks || picks < 1 || picks > 10) return 0;
  return (binomial(20, hits) * binomial(60, picks - hits)) / binomial(80, picks);
}

export function calculateRowRtp(picks, row) {
  if (!row || typeof row !== 'object') return 0;
  let rtp = 0;
  Object.entries(row).forEach(([k, m]) => {
    const hits = Number(k);
    const mult = Number(m);
    if (Number.isFinite(hits) && Number.isFinite(mult) && mult > 0) {
      rtp += hitProbability(picks, hits) * mult;
    }
  });
  return rtp;
}

export function calculateAllRtps(payoutTable) {
  const out = {};
  for (let n = 1; n <= 10; n++) {
    out[n] = calculateRowRtp(n, payoutTable[n] || payoutTable[String(n)]);
  }
  return out;
}

export function scalePayoutTableToRtp(targetRtp, baseTable = DEFAULT_GAME_CONFIG.payoutTable) {
  const clamped = Math.max(0, Math.min(1, Number(targetRtp ?? 0.75)));
  const out = {};
  for (let n = 1; n <= 10; n++) {
    const srcRow = (baseTable && (baseTable[n] || baseTable[String(n)])) || DEFAULT_GAME_CONFIG.payoutTable[n];
    const baseRtp = calculateRowRtp(n, srcRow);
    const factor = baseRtp > 0 ? clamped / baseRtp : 0;
    const row = {};
    Object.entries(srcRow).forEach(([k, v]) => {
      const scaled = Math.max(0, Math.round(Number(v) * factor * 100) / 100);
      row[k] = clamped === 0 ? 0 : Math.max(0.01, scaled);
    });
    out[n] = row;
  }
  return out;
}

export function getMultiplier(cfg, picksCount, hits, betType = 'SYSTEM', boost = 1.0, finished = true) {
  const safeBoost = Math.max(1.0, Math.min(1.15, Number(boost) || 1.0));
  const table = cfg.payoutTable || DEFAULT_GAME_CONFIG.payoutTable;
  const allIn = cfg.allInOdds || DEFAULT_GAME_CONFIG.allInOdds;
  const noneIn = cfg.noneInOdds || DEFAULT_GAME_CONFIG.noneInOdds;
  let base = 0;
  if (betType === 'SYSTEM') {
    const row = table[picksCount] || table[String(picksCount)];
    base = row ? Number(row[hits] ?? row[String(hits)] ?? 0) : 0;
  } else if (betType === 'ALL_IN') {
    base = hits === picksCount ? Number(allIn[picksCount] ?? allIn[String(picksCount)] ?? 0) : 0;
  } else if (betType === 'NONE_IN') {
    base = finished && hits === 0 ? Number(noneIn[picksCount] ?? noneIn[String(picksCount)] ?? 0) : 0;
  }
  if (!Number.isFinite(base) || base <= 0) return 0;
  return Math.round(Math.min(7200000, base * safeBoost) * 100) / 100;
}

export function getMaxMultiplier(cfg, picksCount, betType = 'SYSTEM', boost = 1.0) {
  const safeBoost = Math.max(1.0, Math.min(1.15, Number(boost) || 1.0));
  const table = cfg.payoutTable || DEFAULT_GAME_CONFIG.payoutTable;
  const allIn = cfg.allInOdds || DEFAULT_GAME_CONFIG.allInOdds;
  const noneIn = cfg.noneInOdds || DEFAULT_GAME_CONFIG.noneInOdds;
  let base = 0;
  if (betType === 'SYSTEM') {
    const row = table[picksCount] || table[String(picksCount)] || {};
    base = Math.max(0, ...Object.values(row).map((v) => Number(v) || 0));
  } else if (betType === 'ALL_IN') {
    base = Number(allIn[picksCount] ?? allIn[String(picksCount)] ?? 0);
  } else if (betType === 'NONE_IN') {
    base = Number(noneIn[picksCount] ?? noneIn[String(picksCount)] ?? 0);
  }
  return Math.round(Math.min(7200000, base * safeBoost) * 100) / 100;
}

export function calcCappedMaxWin(cfg, stake, maxMult) {
  const raw = Math.round(Math.max(0, Number(stake || 0)) * Math.max(0, Number(maxMult || 0)));
  return Math.min(raw, cfg.maxPayoutPerUserPerRound || DEFAULT_GAME_CONFIG.maxPayoutPerUserPerRound);
}

/**
 * Generates all k-sized combinations of an array (used when system/group bets specify a groupSize < selectedNumbers.length).
 */
export function generateCombinations(items, k) {
  if (k <= 0 || k > items.length) return [];
  if (k === items.length) return [items.slice()];
  const result = [];
  const walk = (start, acc) => {
    if (acc.length === k) {
      result.push(acc.slice());
      return;
    }
    for (let i = start; i <= items.length - (k - acc.length); i++) {
      acc.push(items[i]);
      walk(i + 1, acc);
      acc.pop();
    }
  };
  walk(0, []);
  return result;
}

export function evaluateTicketRawPayout(cfg, ticket, drawnNumbers, boost = 1.0) {
  const drawSet = new Set(drawnNumbers || []);
  const picks = Array.isArray(ticket.selectedNumbers) ? ticket.selectedNumbers : [];
  const betType = ticket.betType || 'SYSTEM';
  const groupSize = Number(ticket.groupSize || 0);
  const stake = Math.max(0, Math.round(Number(ticket.stake || 0)));

  if (betType === 'SYSTEM' && groupSize >= 1 && groupSize < picks.length && picks.length <= 10) {
    const combos = generateCombinations(picks, groupSize);
    const stakePerCombo = Math.round(Number(ticket.stakePerCombo || (combos.length > 0 ? stake / combos.length : stake)));
    let rawTotal = 0;
    let bestMult = 0;
    for (const c of combos) {
      const hits = c.filter((n) => drawSet.has(n)).length;
      const m = getMultiplier(cfg, groupSize, hits, 'SYSTEM', boost, true);
      if (m > bestMult) bestMult = m;
      rawTotal += Math.round(stakePerCombo * m);
    }
    return {
      rawPayout: rawTotal,
      multiplier: bestMult,
      matchedNumbers: picks.filter((n) => drawSet.has(n)),
      combinations: combos.length
    };
  }

  const matchedNumbers = picks.filter((n) => drawSet.has(n));
  const multiplier = getMultiplier(cfg, picks.length, matchedNumbers.length, betType, boost, true);
  const rawPayout = multiplier > 0 ? Math.round(stake * multiplier) : 0;
  return { rawPayout, multiplier, matchedNumbers, combinations: 1 };
}

/**
 * Validates a bet slip purchase against ALL configured limits.
 * Returns { ok: true, totalStake, addedSets } OR { ok: false, code, remainingStake, remainingSets, limit }.
 */
export function validateBetPlacement(cfgInput, {
  drafts = [],
  existingRoundBetsCount = 0,
  existingRoundStake = 0,
  balance = 0
} = {}) {
  const cfg = normalizeGameConfig(cfgInput);
  if (!Array.isArray(drafts) || drafts.length === 0) {
    return { ok: false, code: 'EMPTY_SLIP' };
  }

  let totalStake = 0;
  let addedSets = 0;
  for (const d of drafts) {
    const picks = Array.isArray(d.selectedNumbers) ? d.selectedNumbers : [];
    if (picks.length < 1 || picks.length > 10) {
      return { ok: false, code: 'INVALID_PICKS' };
    }
    const stake = Math.round(Number(d.stake || 0));
    if (!Number.isFinite(stake) || stake < cfg.minStake) {
      return { ok: false, code: 'MIN_STAKE', limit: cfg.minStake };
    }
    if (stake > cfg.maxStake) {
      return { ok: false, code: 'MAX_STAKE', limit: cfg.maxStake };
    }
    const combos = Number(d.combinations || 1);
    totalStake += stake;
    addedSets += Math.max(1, Math.round(combos >= 1 ? 1 : 1));
  }

  const remainingSets = Math.max(0, cfg.maxBetsPerUserPerRound - existingRoundBetsCount);
  const remainingStake = Math.max(0, cfg.maxStakePerUserPerRound - existingRoundStake);

  if (existingRoundBetsCount + addedSets > cfg.maxBetsPerUserPerRound) {
    return {
      ok: false,
      code: 'MAX_SETS_PER_ROUND',
      limit: cfg.maxBetsPerUserPerRound,
      remainingSets,
      remainingStake
    };
  }
  if (existingRoundStake + totalStake > cfg.maxStakePerUserPerRound) {
    return {
      ok: false,
      code: 'MAX_STAKE_PER_ROUND',
      limit: cfg.maxStakePerUserPerRound,
      remainingSets,
      remainingStake
    };
  }
  if (totalStake > balance) {
    return {
      ok: false,
      code: 'INSUFFICIENT_BALANCE',
      limit: balance,
      required: totalStake,
      remainingSets,
      remainingStake
    };
  }

  return { ok: true, totalStake, addedSets, remainingSets: remainingSets - addedSets, remainingStake: remainingStake - totalStake };
}

/**
 * Exact proportional settlement order required by spec:
 *   a) raw payout per slip = stake x multiplier (per combo for system/group bets)
 *   b) per user: cap total at MAX_PAYOUT_PER_USER_PER_ROUND (proportional if multiple slips)
 *   c) per round: if total across all users > MAX_PAYOUT_PER_ROUND, scale every payout
 *      by MAX_PAYOUT_PER_ROUND / total (proportional, rounded down via Math.floor).
 */
export function settleRoundPayouts(cfgInput, tickets, drawnNumbers, boost = 1.0) {
  const cfg = normalizeGameConfig(cfgInput);
  const userCap = cfg.maxPayoutPerUserPerRound;
  const roundCap = cfg.maxPayoutPerRound;

  // Step (a): compute raw payout per ticket
  const evaluated = tickets.map((t) => {
    const res = evaluateTicketRawPayout(cfg, t, drawnNumbers, boost);
    return {
      ticket: t,
      id: t.id,
      userId: t.userId,
      rawPayout: res.rawPayout,
      multiplier: res.multiplier,
      matchedNumbers: res.matchedNumbers,
      combinations: res.combinations,
      afterUserCap: res.rawPayout,
      finalPayout: res.rawPayout,
      reductionPercent: 0
    };
  });

  // Step (b): cap each user's total at MAX_PAYOUT_PER_USER_PER_ROUND
  const byUser = new Map();
  for (const e of evaluated) {
    if (!byUser.has(e.userId)) byUser.set(e.userId, []);
    byUser.get(e.userId).push(e);
  }

  let totalAfterUserCap = 0;
  for (const [, userItems] of byUser.entries()) {
    const userRaw = userItems.reduce((s, x) => s + x.rawPayout, 0);
    if (userRaw > userCap && userRaw > 0) {
      const scale = userCap / userRaw;
      for (const x of userItems) {
        x.afterUserCap = Math.floor(x.rawPayout * scale);
        x.finalPayout = x.afterUserCap;
      }
    }
    totalAfterUserCap += userItems.reduce((s, x) => s + x.afterUserCap, 0);
  }

  // Step (c): if combined payout across all users > MAX_PAYOUT_PER_ROUND, scale proportionally rounded down
  let roundReductionPercent = 0;
  if (totalAfterUserCap > roundCap && totalAfterUserCap > 0) {
    const roundScale = roundCap / totalAfterUserCap;
    roundReductionPercent = (1 - roundScale) * 100;
    for (const e of evaluated) {
      e.finalPayout = Math.floor(e.afterUserCap * roundScale);
    }
  }

  // Compute exact reduction % per ticket compared to its rawPayout
  let totalRaw = 0;
  let totalFinal = 0;
  for (const e of evaluated) {
    totalRaw += e.rawPayout;
    totalFinal += e.finalPayout;
    if (e.rawPayout > 0 && e.finalPayout < e.rawPayout) {
      e.reductionPercent = Math.round(((e.rawPayout - e.finalPayout) / e.rawPayout) * 10000) / 100;
    } else {
      e.reductionPercent = 0;
    }
  }

  return {
    items: evaluated,
    summary: {
      totalRaw,
      totalAfterUserCap,
      totalFinal,
      roundCapApplied: totalAfterUserCap > roundCap,
      roundReductionPercent: Math.round(roundReductionPercent * 100) / 100
    }
  };
}
