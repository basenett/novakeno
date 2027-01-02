import {
  BOOTSTRAP_ADMIN_EMAIL,
  USERNAME_SYNTHETIC_DOMAIN,
  balanceStore,
  syncServerClock,
  getServerNowMs,
  subscribeConfigOnce,
  onAuthSessionChanged,
  signInWithGoogleOAuth,
  signInWithEmailPassword,
  signUpWithEmailPassword,
  verifyEmailOtp,
  resendSignupOtp,
  updateAuthenticatedPassword,
  changeOwnPassword,
  checkUsernameAvailable,
  signOutSession,
  sendPasswordReset,
  fetchUserProfileAndRole,
  updateOwnProfileFields,
  subscribeRounds,
  subscribeUserBets,
  subscribeUserNotifications,
  loadPaymentMethods,
  loadUserDashboardData,
  loadUserTransactionsPage,
  fetchOrSyncRound,
  placeBetsBatchedRpc,
  cancelBetRpc,
  settleRoundRpc,
  applyPromoRpc,
  requestDepositRpc,
  requestWithdrawRpc,
  resolveWalletRequestRpc,
  relayTelegramAlert,
  loadUserSupportChat,
  subscribeSupportThread,
  upsertSupportChat,
  updateSupportChat,
  insertSupportMessage,
  loadAdminUsersPage,
  loadAdminMembers,
  fetchOwnAdminRoleRow,
  loadAdminWalletRequests,
  loadAdminLedgerLogs,
  loadAdminNotifications,
  loadAdminSupportChats,
  loadTelegramSettings,
  saveTelegramSettings,
  saveGameConfigRow,
  savePaymentMethodRow,
  deletePaymentMethodRow,
  createPromoCodeRow,
  adminAdjustBalanceRpc,
  adminSetUserStatusRow,
  adminUpsertRoleRpc,
  adminRemoveRoleRow,
  adminDeleteUserRpc,
  adminCreateUserAccount,
  adminSetTargetRtpRpc,
  adminSetMaintenanceControlsRpc,
  getUserTierVaultRpc,
  claimTierSurpriseRpc,
  loadUserUnifiedTransactionsRpc,
  loadAdminRtpAnalytics,
  loadAdminRtpAuditLogs,
  loadAdminFinanceOverview,
  loadAdminProfitAnalytics,
  sendNotificationRow,
  deleteNotificationRow,
  toCompatTimestamp,
  fetchSportsbookPublicConfig,
  placeSportsbookBetRpc,
  settleSportsbookBetRpc,
  fetchUserSportsbookBetsRpc,
  fetchAllOpenSportsbookBetsAdminRpc,
  adminUpdateSportsbookSettingsRpc,
  adminSetSportsbookMarketStateRpc,
  adminGetSportsbookMonitoringRpc,
  fetchSportsbookAdminAnalyticsRpc,
  fetchSportsbookFavorites,
  toggleSportsbookFavoriteRpc,
  saveSportsbookBookingCodeRpc,
  loadSportsbookBookingCodeRpc,
  normalizeHttpsBaseUrl,
  newRequestId,
  saveSupportChannelRow,
  uploadImageToStorageBucket,
  consumePendingAuthUrlError,
  syncAuthSessionNow,
  recheckAuthSessionOnResume
} from './supabase-data.js?v=33';
import { KenoStudioRenderer } from './keno-studio.js?v=13';
import { KenoAudioEngine } from './audio.js?v=7';
import { AUTH_I18N } from './auth-i18n.js?v=3';
import {
  DEFAULT_GAME_CONFIG,
  DEFAULT_SUPPORT_CHANNEL,
  normalizeGameConfig,
  normalizeSupportChannel,
  formatIqdConfig,
  formatNumConfig,
  calculateAllRtps,
  scalePayoutTableToRtp,
  getMultiplier,
  getMaxMultiplier,
  calcCappedMaxWin,
  validateBetPlacement,
  settleRoundPayouts
} from './keno-config.js?v=22';
import {
  FOOTBALL_LEAGUES,
  FOOTBALL_API_STATUS,
  DEFAULT_SPORTSBOOK_SETTINGS,
  getFootballCountries,
  todayIsoDate,
  loadCachedFootballBoard,
  fetchFootballScoreboard,
  fetchMatchDetail,
  fetchMatchInsights,
  fetchMatchResultForSettlement,
  fetchLeagueStandings,
  formatOdds,
  getCountryFlag,
  buildSportsbookMarkets,
  getLeaguePriorityRank,
  getDisplayFootballMoneyline,
  isLive1x2SaneForScore,
  evaluateBetBuilderOdds,
  evaluateSingleMatchBetBuilder,
  evaluateBetBuilderGroups,
  loadFootballSimState,
  saveFootballSimState,
  resetFootballSimBalance,
  evaluateSimulatedBet,
  createVirtualBetId
} from './football-data.js?v=33';
import {
  SPORTSBOOK_SPORTS,
  getDemoAdapterMatches,
  evaluateSystemBets,
  generateBookingCode,
  createSportsbookAdapter
} from './sportsbook-adapter.js?v=5';
import {
  initCasinoEngine,
  isCasinoVisibleToUsers,
  refreshCasinoSettings,
  refreshCasinoAnalytics,
  fetchCasinoHistory,
  renderCasinoLobby,
  syncCasinoBalanceUi,
  renderCasinoAdminCard,
  openCasinoGame,
  findCasinoGameById
} from './casino-engine.js?v=11';
import {
  resolveTeamLogoUrl,
  resolveLeagueLogoUrl,
  sofaLogoFallbackUrl,
  translateLeagueName,
  translateCountryName,
  translateTeamName,
  translatePickLabel,
  translateFallbackMarketTitle,
  translateMarketTitle,
  warmLiveSportsLogos,
  hydrateMissingLogos
} from './sportsbook-i18n.js?v=6';
import {
  initAdminProAnalytics,
  applyAdminProAnalyticsLanguage,
  refreshLiveMonitor,
  refreshUserRegistry,
  refreshPerUserProfits,
  sendPresenceHeartbeat
} from './admin-pro-analytics.js?v=5';

// iOS Safari double-tap zoom guard (never blocks inputs or scrollable containers)
(function installDoubleTapGuard() {
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (ev) => {
    const target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    if (target.closest('button, a, label, input, textarea, select, [role="button"], [contenteditable="true"], .add-set-btn, .q-chip, .rules-modal-body, .legal-modal-body, .staged-list, .ledger-list, .support-messages-box, .keno-grid-scroll')) {
      return;
    }
    const now = Date.now();
    if (now - lastTouchEnd > 0 && now - lastTouchEnd < 300) {
      ev.preventDefault();
    }
    lastTouchEnd = now;
  }, { passive: false });
})();

// Global runtime guards so stray Safari/audio/font errors never crash or destabilize the game
window.addEventListener('unhandledrejection', (ev) => {
  try {
    console.warn('NovaKeno unhandled rejection:', ev?.reason?.message || ev?.reason);
    ev.preventDefault?.();
  } catch (_) {}
});
window.addEventListener('error', (ev) => {
  try {
    if (ev?.message && !String(ev.message).includes('Script error')) {
      console.warn('NovaKeno runtime warning:', ev.message);
    }
  } catch (_) {}
});

// Shared Supabase Backend (PostgreSQL + RLS + Atomic RPCs synced 1:1 with NovaKeno Android)
// Single source of truth live limits & odds come from keno-config.js + Supabase public.config
const MAX_BOOST_MULTIPLIER = 1.15;
const getCfg = () => state.config || DEFAULT_GAME_CONFIG;

const roundNumbersCache = new Map(); // roundNumber -> number[20]
const roundFetchInFlight = new Set();
const roundFetchCooldownUntil = new Map(); // roundNumber -> epoch ms (prevents per-second retry storms)
const settledRoundsDone = new Set();
const settlingRoundsInFlight = new Set();
let activeSessionGen = 0;

const state = {
  user: null,
  profile: null,
  pendingRedirect: null,
  guestOpenedAuth: false,
  isAdmin: false,
  isProAdmin: false,
  isNormalAdmin: false,
  adminBalance: 0,
  adminDoc: null,
  adminMembers: [],
  adminFinanceOverview: null,
  adminProfitAnalytics: null,
  adminProfitPeriod: 'month',
  adminProfitSearch: '',
  expandedNormalAdminUids: new Set(),
  adminNormalSearch: '',
  naBalModalTargetUid: null,
  adminListenersAttached: false,
  adminListenerMode: '',
  tickets: [],
  rounds: [],
  paymentMethods: [],
  walletRequests: [],
  userBalanceLogs: [],
  userRedeemedPromos: [],
  adminWalletRequests: [],
  adminUsers: [],
  balanceLogs: [],
  userNotificationsOwn: [],
  userNotificationsAll: [],
  notifications: [],
  adminNotifications: [],
  notificationsSyncedOwn: false,
  notificationsSyncedAll: false,
  notifToastTimer: null,
  config: normalizeGameConfig(DEFAULT_GAME_CONFIG),
  lastObservedRound: null,
  displayedBalance: 0,
  balAnimRaf: null,
  pendingTermsDrafts: null,
  globalRoundNumber: 839859,
  drawingRoundNumber: null,
  secondsRemaining: 180,
  selectedNumbers: new Set([6, 7, 67, 77]),
  randomCount: 5,
  betType: 'SYSTEM',
  stake: 1000,
  stagedDrafts: [],
  oneClickBet: false,
  isPlacingBet: false,
  isDrawing: false,
  queueBalls: [],
  revealedBalls: [],
  lastPopBall: null,
  outcomeTab: 'table',
  historyTab: 'bets',
  dashPage: 'overview',
  depositMethodId: '',
  withdrawMethodId: '',
  depositScreenshotDataUrl: '',
  withdrawQrDataUrl: '',
  pmLogoDataUrl: '',
  pmQrDataUrl: '',
  adminPage: 'hub',
  adminSportsbookPreview: false,
  adminDepStatusFilter: 'ALL',
  adminWdStatusFilter: 'ALL',
  adminBalSearch: '',
  adminReqStatusFilter: 'ALL',
  adminReqTypeFilter: 'ALL',
  adminUserSearch: '',
  balanceModalTargetUid: null,
  pastSetsFilter: 'ALL',
  txFilter: 'ALL',
  telegramConfig: {
    enabled: false,
    botToken: '',
    chatId: '',
    notifyDeposit: true,
    notifyWithdraw: true,
    notifySupport: true
  },
  showTop3: false,
  zoomCam: false,
  studioFullscreen: false,
  activeSetsExpanded: false,
  activeNavTab: 'arena',
  pendingSignupName: null,
  pendingPromoCode: null,
  supportChat: null,
  supportMessages: [],
  supportClearedAtMs: 0,
  supportClearedIds: [],
  supportSessionCleared: false,
  depositHistoryExpanded: false,
  withdrawHistoryExpanded: false,
  adminSupportChats: [],
  selectedAdminChatId: '',
  adminSupportMessages: [],
  adminSupportTab: 'OPEN',
  adminSupportSearch: '',
  supportThreadUnsub: null,
  adminThreadUnsub: null,
  userSupportUnsub: null,
  supportPendingImageDataUrl: '',
  supportPendingImageName: '',
  adminSupportPendingImageDataUrl: '',
  adminSupportPendingImageName: '',
  supportCompactDesktop: false,
  unsubs: [],
  adminUnsubs: []
};

let studioRenderer = null;
const kenoAudio = new KenoAudioEngine();

function updateAudioToggleUi() {
  const btn = document.getElementById('btn-toggle-audio');
  if (!btn) return;
  const muted = kenoAudio.isMuted;
  btn.querySelector('.icon-sound-on')?.classList.toggle('hidden', muted);
  btn.querySelector('.icon-sound-off')?.classList.toggle('hidden', !muted);
  btn.classList.toggle('muted', muted);
  btn.classList.toggle('active', !muted);
  btn.setAttribute('aria-pressed', String(muted));
  btn.title = muted ? 'Unmute Sound' : 'Mute Sound';
  btn.setAttribute('aria-label', btn.title);
}

function updateStudioDockUi() {
  const zoomBtn = document.getElementById('btn-toggle-zoom');
  if (zoomBtn) {
    zoomBtn.classList.toggle('active', Boolean(state.zoomCam));
    zoomBtn.setAttribute('aria-pressed', String(Boolean(state.zoomCam)));
  }
  const fsBtn = document.getElementById('btn-toggle-fullscreen');
  if (fsBtn) {
    const fsActive = Boolean(state.studioFullscreen);
    fsBtn.classList.toggle('active', fsActive);
    fsBtn.setAttribute('aria-pressed', String(fsActive));
    fsBtn.querySelector('.icon-fs-enter')?.classList.toggle('hidden', fsActive);
    fsBtn.querySelector('.icon-fs-exit')?.classList.toggle('hidden', !fsActive);
  }
}

function setStudioFullscreenState(active) {
  state.studioFullscreen = Boolean(active);
  const wrapper = document.getElementById('studio-stage-wrapper');
  wrapper?.classList.toggle('studio-fullscreen-active', state.studioFullscreen);
  document.body.style.overflow = state.studioFullscreen ? 'hidden' : '';
  updateStudioDockUi();
}

async function toggleStudioFullscreen() {
  const wrapper = document.getElementById('studio-stage-wrapper');
  if (!wrapper) return;
  const isNativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  const nextActive = !(state.studioFullscreen || isNativeFs);
  if (nextActive) {
    setStudioFullscreenState(true);
    try {
      if (wrapper.requestFullscreen) {
        await wrapper.requestFullscreen();
      } else if (wrapper.webkitRequestFullscreen) {
        wrapper.webkitRequestFullscreen();
      }
    } catch (_) {
      // CSS fixed fullscreen fallback already active (e.g., iPhone Safari)
    }
  } else {
    setStudioFullscreenState(false);
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch (_) {}
  }
}

function syncAudioState() {
  const arenaActive = Boolean(state.user) && state.activeNavTab === 'arena';
  kenoAudio.setArenaActive(arenaActive);
  kenoAudio.setDrawingActive(Boolean(state.isDrawing));
  try {
    studioRenderer?.setActive?.(arenaActive);
  } catch (_) {}
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatIqd(amount) {
  return `${Number(amount || 0).toLocaleString('en-US')} IQD`;
}

const PRO_ADMIN_MAX_BALANCE_IQD = 100000000000;

function secureRandomInt(maxExclusive) {
  if (maxExclusive <= 1) return 0;
  if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
    let val = 0;
    do {
      window.crypto.getRandomValues(arr);
      val = arr[0];
    } while (val >= limit);
    return val % maxExclusive;
  }
  return Math.floor(Math.random() * maxExclusive);
}

function drawTwentyInOrder() {
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  const out = [];
  for (let i = 0; i < 20; i++) {
    const idx = secureRandomInt(pool.length);
    out.push(pool.splice(idx, 1)[0]);
  }
  return out;
}

function clampBoost(boost = 1) {
  const num = Number(boost || 1);
  return Math.max(1.0, Math.min(MAX_BOOST_MULTIPLIER, Number.isFinite(num) ? num : 1.0));
}

function calcTicketPayout(stake, mult) {
  if (!mult || mult <= 0 || !stake || stake <= 0) return 0;
  return calcCappedMaxWin(getCfg(), stake, mult);
}

function maxMultiplierFor(picksCount, betType, boost = 1) {
  return getMaxMultiplier(getCfg(), picksCount, betType, clampBoost(boost));
}

function calcMultiplier(picksCount, hits, betType, boost = 1, finished = true) {
  return getMultiplier(getCfg(), picksCount, hits, betType, clampBoost(boost), finished);
}

const RULES_I18N = {
  en: {
    rulesBtn: 'Rules',
    rulesTitle: 'Game Rules & Limits',
    fullTerms: 'Full Terms',
    gotIt: 'Got it',
    ageFooter: '18+ · Play responsibly',
    termsAcceptTitle: '18+ & Terms Acceptance',
    termsAcceptCopy: 'Before placing your first bet, confirm that you are 18+ and accept the NovaKeno Terms & Conditions and Privacy Policy.',
    termsAcceptLabel: 'I am 18+ and accept the Terms',
    termsAcceptErr: 'Please check the box to confirm you are 18+ and accept the Terms.',
    confirmContinue: 'Confirm & Continue',
    capNote: (c) => `Total payouts per draw across all players are capped at ${formatIqdConfig(c.maxPayoutPerRound)}. If exceeded, winning payouts are scaled proportionally (rounded down).`,
    stakeRange: (c) => `(Min ${formatNumConfig(c.minStake)} – ${formatNumConfig(c.maxStake)} IQD)`,
    remainingHint: (remAmt, remSets) => `Remaining this round: ${formatIqdConfig(remAmt)} or ${remSets} sets`,
    errMinStake: (c) => `Minimum stake per slip is ${formatIqdConfig(c.minStake)}.`,
    errMaxStake: (c) => `Maximum stake per slip is ${formatIqdConfig(c.maxStake)}.`,
    errMaxSets: (c) => `Sorry, you cannot buy more than ${c.maxBetsPerUserPerRound} sets.`,
    errMaxRoundStake: (c, remAmt, remSets) => `Round limit (${formatIqdConfig(c.maxStakePerUserPerRound)}) exceeded. You can still bet ${formatIqdConfig(remAmt)} or ${remSets} more sets.`,
    errLowBal: (req, remAmt, remSets) => `Insufficient balance (need ${formatIqdConfig(req)}). Remaining allowance this round: ${formatIqdConfig(remAmt)} or ${remSets} sets.`,
    reducedLine: (raw, pct, paid) => `Original win: ${formatIqdConfig(raw)} • Pool cap reduction: -${pct}% • Paid: ${formatIqdConfig(paid)}`,
    kpiMinMax: 'Slip Min / Max',
    kpiSets: 'Max Sets / Round',
    kpiRoundStake: 'Max Stake / User',
    kpiUserCap: 'Max Payout / User',
    kpiRoundCap: 'Max Payout / Draw',
    kpiReveal: 'Draw Timing',
    picksCol: 'Picks',
    multsCol: 'Hits → Multiplier',
    rulesIntro: (c) => `Each draw selects 20 random numbers out of 80 (${c.ballRevealSeconds}s per ball = ${20 * c.ballRevealSeconds}s draw inside a ${c.roundDurationSeconds}s cycle). System/group bets evaluate every combination using the same payout table.`
  },
  ckb: {
    rulesBtn: 'یاساکان',
    rulesTitle: 'یاسا و سنوورەکانی یاری',
    fullTerms: 'مەرجی تەواو',
    gotIt: 'باشە',
    ageFooter: '١٨+ · بە بەرپرسیاری یاری بکە',
    termsAcceptTitle: 'تەمەنی ١٨+ و پەسەندکردنی مەرجەکان',
    termsAcceptCopy: 'پێش دانانی یەکەم گرەو، دڵنیا ببەرەوە کە تەمەنت ١٨ ساڵ یان زیاترە و مەرج و سیاسەتی نهێنی NovaKeno پەسەند دەکەیت.',
    termsAcceptLabel: 'تەمەنم ١٨+ ساڵە و مەرجەکان پەسەند دەکەم',
    termsAcceptErr: 'تکایە چوارگۆشەکە هەڵبژێرە بۆ پەسەندکردنی تەمەنی ١٨+ و مەرجەکان.',
    confirmContinue: 'دڵنیاکردنەوە و بەردەوامبوون',
    capNote: (c) => `کۆی پارەی بردنەوە بۆ هەموو یاریزانان لە هەر گەڕێکدا سنووردارە بە ${formatIqdConfig(c.maxPayoutPerRound)}. ئەگەر زیاتر بوو، بە شێوەی ڕێژەیی کەم دەکرێتەوە.`,
    stakeRange: (c) => `(${formatNumConfig(c.minStake)} – ${formatNumConfig(c.maxStake)} دینار)`,
    remainingHint: (remAmt, remSets) => `ماوەی ئەم گەڕە: ${formatIqdConfig(remAmt)} یان ${remSets} سێت`,
    errMinStake: (c) => `کەمترین بڕی هەر سێتێک ${formatIqdConfig(c.minStake)} ـە.`,
    errMaxStake: (c) => `زۆرترین بڕی هەر سێتێک ${formatIqdConfig(c.maxStake)} ـە.`,
    errMaxSets: (c) => `ببورە، ناتوانیت لە ${c.maxBetsPerUserPerRound} سێت زیاتر بکڕیت.`,
    errMaxRoundStake: (c, remAmt, remSets) => `سنووری گەڕ (${formatIqdConfig(c.maxStakePerUserPerRound)}) تێپەڕێنرا. دەتوانیت هێشتا ${formatIqdConfig(remAmt)} یان ${remSets} سێتی تر بکڕیت.`,
    errLowBal: (req, remAmt, remSets) => `باڵانس بەش ناکات (پێویستە ${formatIqdConfig(req)}). ماوەی ڕێگەپێدراو: ${formatIqdConfig(remAmt)} یان ${remSets} سێت.`,
    reducedLine: (raw, pct, paid) => `بردنەوەی بنەڕەتی: ${formatIqdConfig(raw)} • کەمکردنەوەی سنوور: -${pct}% • وەرگیراو: ${formatIqdConfig(paid)}`,
    kpiMinMax: 'کەمترین / زۆرترین',
    kpiSets: 'زۆرترین سێت',
    kpiRoundStake: 'زۆرترین گرەوی بەکارهێنەر',
    kpiUserCap: 'زۆرترین بردنەوە/بەکارهێنەر',
    kpiRoundCap: 'زۆرترین بردنەوە/گەڕ',
    kpiReveal: 'کاتی دەرکەوتنی تۆپ',
    picksCol: 'هەڵبژاردە',
    multsCol: 'بەرکەوتن → چەند جارە',
    rulesIntro: (c) => `لە هەر گەڕێکدا ٢٠ ژمارە لە ٨٠ هەڵدەبژێردرێت (${c.ballRevealSeconds} چرکە بۆ هەر تۆپێک = ${20 * c.ballRevealSeconds} چرکە کێشان لە خولی ${c.roundDurationSeconds} چرکەیی).`
  },
  kmr: {
    rulesBtn: 'یاسا',
    rulesTitle: 'یاسا و سنوورێت یاریێ',
    fullTerms: 'مەرجێن تەمام',
    gotIt: 'باشە',
    ageFooter: '١٨+ · ب بەرپرسیاری یاری بکە',
    termsAcceptTitle: '١٨+ و قەبوولکرنا مەرجان',
    termsAcceptCopy: 'بەری یەکەم گرەوا خۆ پشتراست بکە کو تەمەنێ تە ١٨+ سالە و تو مەرج و سیاسەتا نهێنی یا NovaKeno قەبوول دکەی.',
    termsAcceptLabel: 'تەمەنێ من ١٨+ سالە و مەرجان قەبوول دکەم',
    termsAcceptErr: 'هیڤییە چارگۆشەیێ هەلبژێرە بۆ پشتراستکرنا ١٨+ و مەرجان.',
    confirmContinue: 'پشتراستکرن و بەردەوامبوون',
    capNote: (c) => `کۆمێ خەلاتێن هەمی یاریزانان د هەر گەڕەکێدا ل ${formatIqdConfig(c.maxPayoutPerRound)} راوەستیایە. ئەگەر زێدەتر بیت ب رێژەیی دێ هێتە کێمکرن.`,
    stakeRange: (c) => `(${formatNumConfig(c.minStake)} – ${formatNumConfig(c.maxStake)} دینار)`,
    remainingHint: (remAmt, remSets) => `ماوێ ڤێ گەڕێ: ${formatIqdConfig(remAmt)} یان ${remSets} سێت`,
    errMinStake: (c) => `کێمترین گرەو بۆ هەر سێتەکێ ${formatIqdConfig(c.minStake)} یە.`,
    errMaxStake: (c) => `زۆرترین گرەو بۆ هەر سێتەکێ ${formatIqdConfig(c.maxStake)} یە.`,
    errMaxSets: (c) => `ببورە، تو نەشێی ژ ${c.maxBetsPerUserPerRound} سێتان پتر بکڕی.`,
    errMaxRoundStake: (c, remAmt, remSets) => `سنوورێ گەڕێ (${formatIqdConfig(c.maxStakePerUserPerRound)}) تێپەڕ بوو. تو هێشتا دشێی ${formatIqdConfig(remAmt)} یان ${remSets} سێتێن دی بکڕی.`,
    errLowBal: (req, remAmt, remSets) => `باڵانس تێرێ ناکەت (پێدڤی ب ${formatIqdConfig(req)}). ماوێ ڤێ گەڕێ: ${formatIqdConfig(remAmt)} یان ${remSets} سێت.`,
    reducedLine: (raw, pct, paid) => `بردنا ئەسلی: ${formatIqdConfig(raw)} • کێمکرنا سنووری: -${pct}% • وەرگرتی: ${formatIqdConfig(paid)}`,
    kpiMinMax: 'کێمترین / زۆرترین',
    kpiSets: 'زۆرترین سێت',
    kpiRoundStake: 'زۆرترین گرەو/کەس',
    kpiUserCap: 'زۆرترین خەلات/کەس',
    kpiRoundCap: 'زۆرترین خەلات/گەڕ',
    kpiReveal: 'دەمێ تەپکان',
    picksCol: 'هەلبژاردن',
    multsCol: 'بەرکەتن → لێکدەر',
    rulesIntro: (c) => `ل هەر گەڕەکێدا ٢٠ ژمارە ژ ٨٠ دهێنە دەرئێخستن (${c.ballRevealSeconds} چرکە بۆ هەر تەپکەکێ = ${20 * c.ballRevealSeconds} چرکە د گەڕا ${c.roundDurationSeconds} چرکەییدا).`
  },
  ar: {
    rulesBtn: 'القواعد',
    rulesTitle: 'قواعد وحدود اللعبة',
    fullTerms: 'الشروط الكاملة',
    gotIt: 'حسناً',
    ageFooter: '١٨+ · العب بمسؤولية',
    termsAcceptTitle: '١٨+ والموافقة على الشروط',
    termsAcceptCopy: 'قبل وضع رهانك الأول، يرجى التأكيد أن عمرك 18 عاماً أو أكثر وأنك توافق على شروط NovaKeno وسياسة الخصوصية.',
    termsAcceptLabel: 'عمري 18+ وأوافق على الشروط',
    termsAcceptErr: 'يرجى تحديد المربع لتأكيد أن عمرك 18+ والموافقة على الشروط.',
    confirmContinue: 'تأكيد ومتابعة',
    capNote: (c) => `الحد الأقصى لإجمالي الجوائز لجميع اللاعبين في كل جولة هو ${formatIqdConfig(c.maxPayoutPerRound)}. إذا تجاوز الإجمالي هذا الحد، يتم تقليل الجوائز بالتناسب (مع التقريب للأسفل).`,
    stakeRange: (c) => `(${formatNumConfig(c.minStake)} – ${formatNumConfig(c.maxStake)} د.ع)`,
    remainingHint: (remAmt, remSets) => `المتبقي لهذه الجولة: ${formatIqdConfig(remAmt)} أو ${remSets} مجموعات`,
    errMinStake: (c) => `الحد الأدنى لكل قسيمة هو ${formatIqdConfig(c.minStake)}.`,
    errMaxStake: (c) => `الحد الأقصى لكل قسيمة هو ${formatIqdConfig(c.maxStake)}.`,
    errMaxSets: (c) => `عذراً، لا يمكنك شراء أكثر من ${c.maxBetsPerUserPerRound} مجموعة.`,
    errMaxRoundStake: (c, remAmt, remSets) => `تم تجاوز حد الجولة (${formatIqdConfig(c.maxStakePerUserPerRound)}). لا يزال بإمكانك الرهان بمبلغ ${formatIqdConfig(remAmt)} أو ${remSets} مجموعات إضافية.`,
    errLowBal: (req, remAmt, remSets) => `الرصيد غير كافٍ (المطلوب ${formatIqdConfig(req)}). الحد المتبقي في هذه الجولة: ${formatIqdConfig(remAmt)} أو ${remSets} مجموعات.`,
    reducedLine: (raw, pct, paid) => `الربح الأصلي: ${formatIqdConfig(raw)} • تخفيض الحد: -${pct}% • المدفوع: ${formatIqdConfig(paid)}`,
    kpiMinMax: 'الحد الأدنى / الأقصى',
    kpiSets: 'أقصى مجموعات',
    kpiRoundStake: 'أقصى رهان/لاعب',
    kpiUserCap: 'أقصى ربح/لاعب',
    kpiRoundCap: 'أقصى ربح/جولة',
    kpiReveal: 'توقيت الكرات',
    picksCol: 'الاختيارات',
    multsCol: 'المطابقات → المضاعف',
    rulesIntro: (c) => `يتم سحب ٢٠ رقماً عشوائياً من ٨٠ في كل جولة (${c.ballRevealSeconds} ثوانٍ لكل كرة = ${20 * c.ballRevealSeconds} ثانية ضمن دورة ${c.roundDurationSeconds} ثانية).`
  }
};
const rTr = () => RULES_I18N[currentLang] || RULES_I18N.en;

function getUserRoundTotals(roundNum) {
  const rn = Number(roundNum);
  const matching = state.tickets.filter((t) => Number(t.roundNumber) === rn && t.status !== 'CANCELLED');
  return {
    count: matching.length,
    stake: matching.reduce((s, t) => s + Number(t.stake || 0), 0)
  };
}

function animateDisplayedBalance(targetBal) {
  const target = Math.max(0, Math.round(Number(targetBal ?? balanceStore.balance ?? 0)));
  const els = [
    document.getElementById('arena-balance'),
    document.getElementById('dash-top-balance'),
    document.getElementById('dash-balance'),
    document.getElementById('deposit-current-balance'),
    document.getElementById('withdraw-current-balance')
  ].filter(Boolean);
  if (!els.length) {
    state.displayedBalance = target;
    return;
  }
  const start = Number.isFinite(state.displayedBalance) ? state.displayedBalance : target;
  if (state.balAnimRaf) {
    cancelAnimationFrame(state.balAnimRaf);
    state.balAnimRaf = null;
  }
  if (start === target) {
    els.forEach((el) => { el.textContent = formatIqd(target); });
    return;
  }
  const cls = target > start ? 'bal-up' : 'bal-down';
  els.forEach((el) => el.classList.add(cls));
  const startTime = performance.now();
  const duration = 220;
  const step = (now) => {
    const t = Math.min(1, (now - startTime) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    const val = Math.round(start + (target - start) * eased);
    state.displayedBalance = val;
    els.forEach((el) => { el.textContent = formatIqd(val); });
    if (t < 1) {
      state.balAnimRaf = requestAnimationFrame(step);
    } else {
      state.displayedBalance = target;
      state.balAnimRaf = null;
      setTimeout(() => els.forEach((el) => el.classList.remove('bal-up', 'bal-down')), 280);
    }
  };
  state.balAnimRaf = requestAnimationFrame(step);
}

function clearBoardSelectionAndStake() {
  state.selectedNumbers.clear();
  const cfg = getCfg();
  state.stake = cfg.minStake;
  const input = document.getElementById('slip-stake-input');
  if (input) input.value = formatNumConfig(cfg.minStake);
}

function setBanner(msg, isError = false, meta = null) {
  const el = document.getElementById('arena-status-banner');
  if (!msg) {
    state.bannerKind = '';
    state.bannerRound = null;
    if (el) {
      el.classList.add('hidden');
      el.classList.remove('is-error');
      el.textContent = '';
    }
    return;
  }
  state.bannerKind = meta?.kind || '';
  state.bannerRound = meta?.round != null ? Number(meta.round) : null;
  if (!el) return;
  const looksErr = Boolean(isError) || /connection problem|network|failed|could not|unable|permission|denied|not enough|insufficient|error/i.test(String(msg));
  el.textContent = msg;
  el.classList.toggle('is-error', looksErr);
  el.classList.remove('hidden');
}

function clearStaleRoundBanner(targetRound) {
  if (!state.bannerKind) return;
  const activeTarget = Number(targetRound || (typeof getTargetBetRound === 'function' ? getTargetBetRound() : state.globalRoundNumber || 0));
  if (!activeTarget) return;
  if (state.bannerKind === 'bet_locked') {
    const bRound = Number(state.bannerRound || 0);
    if (bRound !== activeTarget) {
      setBanner(null);
      return;
    }
    const realCount = (state.tickets || []).filter(
      (t) => Number(t.roundNumber) === bRound && t.status !== 'CANCELLED' && t.status !== 'REFUNDED'
    ).length;
    if (Array.isArray(state.tickets) && state.tickets.length > 0 && realCount === 0) {
      setBanner(null);
    }
  } else if (state.bannerKind === 'round_won') {
    const bRound = Number(state.bannerRound || 0);
    if (bRound > 0 && bRound < activeTarget - 2) {
      setBanner(null);
    }
  }
}

function setSlipError(msg) {
  const el = document.getElementById('slip-error-msg');
  if (!el) return;
  if (!msg) {
    el.classList.add('hidden');
    el.textContent = '';
  } else {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

// --- I18N (ENGLISH, KURDISH SORANI, KURDISH BADINI, ARABIC) & DARK/LIGHT THEME ---
const I18N = {
  en: {
    dir: 'ltr',
    shortLabel: 'EN',
    darkLabel: 'Dark',
    lightLabel: 'Light',
    headlineHtml: 'Live Keno.<br />Every 3 minutes.',
    subtitle: 'Pick your numbers and play live IQD draws.',
    continueGoogle: 'Continue with Google',
    newHereBonus: 'New here? Create account & apply promo',
    footerPrefix: '18+ · Play responsibly · ',
    terms: 'Terms',
    privacy: 'Privacy',
    bonusTitle: 'Create Account',
    bonusCopy: 'New accounts start with 0 IQD. Enter an optional nickname or promo code before continuing.',
    nicknamePlaceholder: 'Nickname (Optional)',
    promoPlaceholder: 'Promo Code (Optional)',
    termsTitle: 'Terms & Conditions',
    privacyTitle: 'Privacy Policy',
    termsBodyHtml: `
      <h4>18+ Age Requirement</h4>
      <p>NovaKeno is strictly forbidden for anyone under 18 years of age. Play responsibly.</p>
      <h4>Real Keno Gameplay</h4>
      <p>Place IQD wagers (1,000 to 250,000 IQD) and win IQD payouts in synchronized 3-minute studio rounds.</p>
      <p style="color:#8e8e93">© 2026 NovaKeno. All Rights Reserved.</p>
    `,
    privacyBodyHtml: `
      <h4>Google Identity</h4>
      <p>NovaKeno authenticates solely via Google Sign-In and Firebase Authentication without storing passwords.</p>
      <h4>Data Sync &amp; Protection</h4>
      <p>Your profile, IQD balance, and ticket records are encrypted and synced in Cloud Firestore across Android and Web. Users under 18 are prohibited.</p>
      <p style="color:#8e8e93">© 2026 NovaKeno. All Rights Reserved.</p>
    `,
    done: 'Done',
    navArena: 'Live Keno',
    navDashboard: 'Dashboard',
    navAdmin: 'Admin Pro',
    balancePrefix: 'BALANCE:',
    promoChip: 'PROMO',
    liveSyncPill: 'LIVE 3M SYNC',
    liveNowPill: 'LIVE NOW',
    zoomCamBtn: 'ZOOM CAM',
    phasePlaceBets: 'PLACE YOUR BETS',
    phaseDrawing: 'DRAWING IN PROGRESS',
    liveDrawLabel: 'LIVE DRAW',
    lastGameResult: 'LAST GAME RESULT',
    totalLabel: 'TOTAL',
    noWinsYet: 'No wins recorded yet.',
    activeSetsTitle: (count) => `★ MY ACTIVE SETS (${count}) • AUTO-SORTED BY LUCK`,
    activeSetsCompactTitle: (count) => `★ MY ACTIVE SETS (${count})`,
    showAllSets: (count) => `Show All (${count}) ▾`,
    hideSets: 'Hide ▴',
    winWord: 'WIN',
    hitsWord: 'Hits',
    selectNumbers: 'SELECT NUMBERS',
    slipChip: (n) => `SLIP (${n})`,
    betSystem: 'SYSTEM BET',
    betAllIn: 'ALL TO BE DRAWN',
    betNoneIn: 'ALL NOT TO BE DRAWN',
    quickRandom: 'RANDOM',
    quickCount: 'COUNT',
    quickPerimeter: 'PERIMETER',
    quickCenter: 'CENTER',
    clearBtn: 'CLEAR',
    confirmBtn: (n) => `CONFIRM (${n})`,
    betOneClickBtn: (amt) => `BET (${amt})`,
    tabTable: 'TABLE',
    tabOdds: 'ODDS',
    tabStats: 'STATS',
    ballsWord: 'Balls',
    allLabel: 'ALL',
    noneLabel: 'NONE',
    emptyStats: 'Play or wait for 1+ live round to populate stats.',
    tabBetHistory: 'BET HISTORY',
    tabLastResults: 'LAST RESULTS',
    tabLastWins: 'LAST WINS',
    emptyBets: 'No bets placed yet (min 1,000 IQD).',
    emptyWins: 'No wins yet.',
    statusPending: 'PENDING',
    statusApproved: 'APPROVED',
    statusRejected: 'REJECTED',
    slipTitle: (n) => `BET SLIP (${n} SETS)`,
    addAnotherSet: '+ ADD SELECTION (BUY ANOTHER SET)',
    oneClickBet: 'One-click Bet',
    stakeRangeHint: '(Min 1,000 - 250,000 IQD)',
    totalStakeLabel: (amt) => `Total Stake: ${amt}`,
    maxWinLabel: (amt) => `Max Win: ${amt}`,
    placeBetBtn: 'PLACE A BET',
    placingBtn: 'PLACING...',
    acceptedOnRound: (r) => `Accepted on Round KN${r}`,
    maxMultLabel: (m) => `Max x${m}`,
    promoModalTitle: 'Redeem Promo Code',
    promoModalCopy: 'Enter a NovaKeno promo code to claim bonus virtual IQD.',
    closeBtn: 'Close',
    redeemBtn: 'Redeem',
    creditedSuffix: 'credited!',
    redeemFailed: 'Redeem failed',
    dashOverview: 'Overview',
    dashDeposit: 'Deposit',
    dashWithdraw: 'Withdraw',
    dashPrefsTitle: 'Language & Theme',
    dashRedeemPromo: 'Redeem Promo',
    dashSignOut: 'Sign Out',
    roleProPlayer: 'PRO PLAYER',
    editNameTitle: 'Edit Display Name',
    displayNameLabel: 'Display Name',
    saveNameBtn: 'Save',
    savingNameBtn: 'Saving…',
    nameEmptyErr: 'Please enter a valid name.',
    nameSavedMsg: 'Display name updated!',
    roleAdminPro: 'ADMIN PRO',
    roleAdminNormal: 'NORMAL ADMIN',
    dashPastSetsTitle: 'View Past Sets',
    dashPastSetsSub: 'Wins, losses & ticket details',
    dashTransactionsTitle: 'Transactions',
    dashTransactionsSub: 'Deposits, withdraws, bonuses & admin',
    tileNormalAdmins: 'Normal Admins',
    subNormalAdmins: 'limited admins',
    normalAdminBalLabel: 'MY ADMIN BALANCE (LIMIT)',
    normalAdminUsersLabel: 'MY CREATED USERS',
    normalAdminLimitHint: 'You can only add funds to players you created up to your remaining admin balance.',
    dashBalance: 'IQD Balance',
    dashWinRate: 'Win Rate',
    dashBestMult: 'Best Mult',
    dashNet: 'Net P/L',
    dashWalletHistoryTitle: 'Recent Deposit & Withdraw',
    dashLedgerTitle: 'Ticket Ledger',
    emptyWalletReq: 'No deposit or withdraw requests yet.',
    emptyDepositReq: 'No deposit history yet.',
    emptyWithdrawReq: 'No withdrawal history yet.',
    emptyTickets: 'No Keno tickets yet.',
    typeDeposit: 'DEPOSIT',
    typeWithdraw: 'WITHDRAW',
    depositTitle: 'Deposit IQD',
    depositCopy: 'Min deposit 2,000 IQD. Choose amount, select a payment method, send funds, and upload your transfer screenshot.',
    depositBalLabel: 'Current Balance',
    depositAmtLabel: 'Amount (IQD • Min 2,000)',
    depositChooseMethod: 'Choose Payment Method',
    depositSentLabel: 'Amount Sent (IQD)',
    depositSenderNameLabel: 'Sender Account Name',
    depositSenderNamePlaceholder: 'Your wallet / bank account name',
    depositAcctLabel: 'Sender Phone / Wallet Number',
    depositShotLabel: 'Transaction Screenshot (Required)',
    depositShotBtnText: '+ Upload Screenshot',
    depositNoteLabel: 'Note (Optional)',
    depositNotePlaceholder: 'Extra transfer note',
    depositSubmitBtn: 'Submit Deposit Request',
    depositHistoryTitle: 'Deposit History',
    withdrawTitle: 'Withdraw IQD',
    withdrawCopy: 'Min withdraw 10,000 IQD. Funds are held immediately while your payout request is reviewed.',
    withdrawBalLabel: 'Available to Withdraw',
    withdrawAmtLabel: 'Withdraw Amount (IQD • Min 10,000)',
    withdrawChooseMethod: 'Choose Payout Method',
    withdrawHolderLabel: 'Recipient Account Holder Name',
    withdrawHolderPlaceholder: 'Full name on wallet / bank',
    withdrawAcctLabel: 'Recipient Wallet / Phone Number',
    withdrawQrLabel: 'Your QR Code Image (Optional)',
    withdrawQrBtnText: '+ Upload Your QR Code',
    withdrawNoteLabel: 'Note (Optional)',
    withdrawNotePlaceholder: 'Optional payout note',
    withdrawSubmitBtn: 'Request Withdrawal',
    withdrawHistoryTitle: 'Withdrawal History',
    backBtn: '← Back',
    installAdTitle: 'Add NovaKeno to Home Screen',
    installAdSub: 'Fast shortcut for iPhone & Android',
    installAdBtn: 'Install',
    installModalTitle: 'Install NovaKeno App',
    installModalCopy: 'Add NovaKeno directly to your Home Screen with its custom icon on iPhone or Samsung / Android.',
    installTriggerBtn: '⊕ Add to Home Screen Now',
    installIosTitle: 'iPhone / iPad (Safari)',
    installIosStepsHtml: '<li>Tap the <b>Share</b> button (□↑) at the bottom/top of Safari.</li><li>Scroll down and tap <b>Add to Home Screen</b>.</li><li>Tap <b>Add</b> in the top corner.</li>',
    installSamsungTitle: 'Samsung / Android (Chrome / Samsung Internet)',
    installSamsungStepsHtml: '<li>Tap the browser menu (<b>⋮</b> or <b>≡</b>).</li><li>Tap <b>Install app</b> or <b>Add page to → Home screen</b>.</li><li>Tap <b>Install / Add</b> to create the shortcut.</li>',
    adminHeading: 'Admin Pro Command',
    adminSubheading: 'Live Studio • Promo Codes • Player Economy',
    adminDurLabel: 'Round Cycle Duration (30s - 300s):',
    adminBoostLabel: 'Pro Boost Multiplier',
    adminSaveBtn: 'Save Live Settings',
    adminWalletReqTitle: 'Deposit & Withdraw Requests',
    adminNoWalletReq: 'No deposit or withdraw requests.',
    adminApprove: 'Approve',
    adminReject: 'Reject',
    adminPromoTitle: 'Create IQD Promo Code',
    adminPromoBtn: 'Publish Promo Code',
    adminPlayersTitle: 'Players',
    gamesWord: 'Games',
    grant5kBtn: '+5,000 IQD',
    errMaxNumbers: 'Maximum 10 numbers per set',
    errSelectRange: 'Select 1 to 10 numbers first',
    errSignInFirst: 'Please sign in with Google first.',
    errProfileSyncing: 'Player profile is still syncing. Try again in a moment.',
    errMaintenance: 'Studio is currently in Maintenance Mode.',
    errAddSetFirst: 'Add at least 1 number set before placing a bet.',
    errSetCountRange: 'Each set must contain 1 to 10 numbers.',
    errStakeRange: 'Stake must be between 1,000 and 250,000 IQD per set.',
    errInsufficientNeed: (amt) => `Insufficient balance (Need ${amt}).`,
    errBetFailed: 'Bet failed',
    msgSetsLocked: (count, r) => `${count} set(s) locked for Round KN${r}!`,
    msgRoundWon: (r, amt) => `Round KN${r} Won ${amt}!`,
    errDepositRange: 'Deposit amount must be 2,000 – 5,000,000 IQD.',
    errValidSenderAcct: 'Enter a valid sender phone / wallet number (min 4 chars).',
    msgDepositSent: (amt) => `Deposit request (${amt}) submitted! Status: PENDING`,
    errDepositFailed: 'Deposit request failed',
    errWithdrawRange: 'Withdraw amount must be 10,000 – 5,000,000 IQD.',
    errInsufficientAvail: (amt) => `Insufficient balance (Available: ${amt}).`,
    errValidRecipientAcct: 'Enter a valid recipient wallet / phone number.',
    msgWithdrawSent: (amt) => `Withdrawal request (${amt}) sent! Reserved & pending approval.`,
    errWithdrawFailed: 'Withdrawal failed',
    msgWalletResolved: (st) => `Wallet request ${st}`,
    msgAdminSaved: 'Admin Live Settings saved',
    msgPromoPublished: (code, amt) => `Promo ${code} (${amt}) published!`,
    msgGranted5k: 'Granted +5,000 IQD',
    statusWin: 'WIN',
    statusLost: 'LOST',
    lockedForRound: (r) => `Locked for Round KN${r}`,
    drawingLockForRound: (drawR, nextR) => `Drawing KN${drawR} • Next bets Locked for Round KN${nextR}`,
    pendingSetsTitle: 'Pending Sets',
    ticketHistoryTitle: 'Ticket History',
    signInUsername: 'Sign in with Username & Password',
    chooseMethodFirst: 'Please select a payment method first.',
    errScreenshotReq: 'Please upload your transaction screenshot first.',
    errTransferRefReq: 'Enter your transfer reference / receipt ID.',
    errHolderReq: 'Enter recipient account holder name.',
    copiedLabel: 'Copied!',
    copyBtn: 'Copy',
    noMethodsAvailable: 'No payment methods enabled yet. Ask Admin to add one in Admin Pro.',
    tileDeposit: 'Deposit',
    tileWithdraw: 'Withdraw',
    tilePayments: 'Payment Edit',
    tileUsers: 'Users',
    tileBalance: 'Balance',
    tileGame: 'Game Edit',
    tilePromos: 'Promo Codes',
    tileTelegram: 'Telegram Bot',
    subPayments: 'Methods & QR',
    subBalance: 'Add / Reduce IQD',
    subGame: 'Timer & Boost',
    subPromos: 'Bonus IQD',
    subTelegram: 'Instant alerts',
    pendingWord: 'pending',
    accountsWord: 'accounts',
    adminDepPageTitle: 'Deposit Requests',
    adminWdPageTitle: 'Withdraw Requests',
    adminBalancePageTitle: 'Balance Manager',
    adminGamePageTitle: 'Live Game Settings',
    adminTgTitle: 'Telegram Bot Alerts',
    adminTgCopy: 'Receive instant notifications in your Telegram bot whenever a player submits a Deposit or Withdraw request.',
    adminTgTokenLbl: 'Bot Token (@BotFather)',
    adminTgChatLbl: 'Admin Chat ID / Group ID',
    adminTgEnabledLbl: 'Alerts Enabled',
    adminTgDepLbl: 'Deposit Requests',
    adminTgWdLbl: 'Withdraw Requests',
    adminTgSaveBtn: 'Save Telegram Bot',
    adminTgTestBtn: 'Send Test Alert',
    tileNotify: 'Notify / Ad',
    tileNotifLogs: 'Sent Alerts',
    subNotify: 'All or custom user',
    subNotifLogs: 'Broadcast history',
    adminNotifPageTitle: 'Send Notification / Ad',
    adminNotifPageCopy: 'Broadcast an Ad, Promo, or Alert to all users or target a specific user directly inside the app and website.',
    adminNotifTargetLbl: 'Target Audience',
    adminNotifCatLbl: 'Type / Category',
    adminNotifUserLbl: 'Select Custom User',
    adminNotifBadgeLbl: 'Tag / Badge Label (Optional)',
    adminNotifTitleLbl: 'Notification Title',
    adminNotifBodyLbl: 'Message / Ad Content',
    adminNotifSendBtn: 'Send Notification Now',
    adminNotifLogsTitle: 'Sent Notifications & Status Alerts',
    notifModalTitle: 'Notifications',
    markAllReadBtn: 'Mark all read',
    notifEmpty: 'No notifications yet.',
    notifAllAudience: 'All Users',
    notifSentSuccess: 'Notification sent successfully!',
    notifNotePrefix: 'Note:',
    notifToPrefix: 'To:',
    notifDeleteBtn: 'Delete',
    notifBadgeApproved: 'APPROVED',
    notifBadgeRejected: 'REJECTED',
    notifBadgePending: 'PENDING',
    notifBadgeAd: 'AD',
    notifBadgePromo: 'PROMO',
    notifBadgeNews: 'NEWS',
    notifBadgeAlert: 'ALERT',
    notifDepApprovedTitle: 'Deposit Approved',
    notifDepApprovedBody: 'Your deposit of {amount} ({method}) has been approved and added to your balance.',
    notifDepRejectedTitle: 'Deposit Rejected',
    notifDepRejectedBody: 'Your deposit of {amount} ({method}) was rejected.',
    notifWdApprovedTitle: 'Withdrawal Approved',
    notifWdApprovedBody: 'Your withdrawal of {amount} ({method}) has been approved and processed.',
    notifWdRejectedTitle: 'Withdrawal Rejected',
    notifWdRejectedBody: 'Your withdrawal of {amount} ({method}) was rejected and refunded to your balance.',
    dashSupportTitle: 'Customer Support',
    dashSupportSub: '24/7 Live Admin Support',
    dashSupportCta: 'Chat Now',
    tileSupportOpen: 'Support Live',
    tileSupportClosed: 'Closed Chats',
    subSupportOpen: 'open chats',
    subSupportClosed: 'ended history',
    adminSupportTitle: 'Customer Support Desk',
    supportTabOpenLabel: 'Open Chats',
    supportTabClosedLabel: 'Closed Chats',
    supportEndChatBtn: 'End Chat',
    supportModalTitle: 'Live Support',
    supportModeLive: 'LIVE SUPPORT',
    supportStatusOpen: 'OPEN',
    supportStatusClosed: 'CLOSED',
    supportInputPlaceholder: 'Write a message to Live Admin Support...',
    supportAdminReplyPlaceholder: 'Write reply to player...',
    supportSendBtn: 'Send',
    supportLiveConnectedMsg: 'You are now connected with Live Admin Support. Please write your message.',
    supportChatClosedMsg: 'This support chat has been ended by support. Send a message anytime to reopen.',
    supportUserClosedMsg: 'This support chat has been ended. Send a message anytime to reopen.',
    supportSenderSupport: 'Live Support',
    supportEmptyMessages: 'Send a message to talk directly with our Live Admin Support team.',
    supportNoOpenChats: 'No open support conversations.',
    supportNoClosedChats: 'No closed support conversations yet.',
    supportSelectChatHint: 'Select a user conversation to view messages and reply.',
    statusCancelled: 'CANCELLED',
    cancelBetBtn: 'Cancel',
    cancelLockedHint: 'Locked (5s)',
    cancelRefundSuccess: (amt) => `Ticket cancelled & ${amt} refunded!`
  },
  ckb: {
    dir: 'rtl',
    shortLabel: 'سۆرانی',
    darkLabel: 'تاریک',
    lightLabel: 'ڕووناک',
    headlineHtml: 'کینۆی ڕاستەوخۆ.<br />هەر ٣ خولەک جارێک.',
    subtitle: 'ژمارەکانت هەڵبژێرە و یاری ڕاکێشانی ڕاستەوخۆی دینار بکە.',
    continueGoogle: 'بەردەوامبە لەگەڵ گووگڵ',
    newHereBonus: 'نوێیت؟ هەژمار دروست بکە یان پرۆمۆ کۆد بەکاربهێنە',
    footerPrefix: '١٨+ · بەرپرسانە یاری بکە · ',
    terms: 'مەرجەکان',
    privacy: 'نهێنی',
    bonusTitle: 'دروستکردنی هەژمار',
    bonusCopy: 'هەژمارە نوێیەکان بە 0 دینار دەستپێدەکەن. دەتوانیت نازناو یان پرۆمۆ کۆد بنووسیت.',
    nicknamePlaceholder: 'نازناو (گەر هەبیت)',
    promoPlaceholder: 'کۆدی پرۆمۆ (گەر هەبیت)',
    termsTitle: 'مەرج و ڕێساکان',
    privacyTitle: 'سیاسەتی نهێنی',
    termsBodyHtml: `
      <h4>مەرجی تەمەنی ١٨+</h4>
      <p>بەکارهێنانی NovaKeno بە تەواوی قەدەغەیە بۆ کەسانی خوار تەمەنی ١٨ ساڵ. بەرپرسانە یاری بکە.</p>
      <h4>یاری ڕاستەقینەی کینۆ</h4>
      <p>بە دیناری عێراقی (١,٠٠٠ تا ٢٥٠,٠٠٠ دینار) گرەو بکە و لە گەڕە ٣ خولەکییە هاوکاتەکاندا ببەرەوە.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەموو مافەکان پارێزراون.</p>
    `,
    privacyBodyHtml: `
      <h4>ناسنامەی گووگڵ</h4>
      <p>NovaKeno تەنها لە ڕێگەی Google Sign-In و Firebase Authentication کاردەکات و هیچ وشەی نهێنییەک هەڵناگرێت.</p>
      <h4>هاوکاتکردن و پاراستنی زانیاری</h4>
      <p>پرۆفایل، باڵانسی دینار و بلیتەکانت لە Cloud Firestore پارێزراون لە نێوان ئەندرۆید و وێبدا. خوار ١٨ ساڵ قەدەغەیە.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەموو مافەکان پارێزراون.</p>
    `,
    done: 'تەواو',
    navArena: 'کینۆی ڕاستەوخۆ',
    navDashboard: 'داشبۆرد',
    navAdmin: 'ئەدمین پرۆ',
    balancePrefix: 'باڵانس:',
    promoChip: 'پرۆمۆ',
    liveSyncPill: 'هاوکاتی ٣ خولەک',
    liveNowPill: 'ئێستا ڕاستەوخۆ',
    zoomCamBtn: 'کامێرای زووم',
    phasePlaceBets: 'گرەوەکانت بکە',
    phaseDrawing: 'ڕاکێشان بەردەوامە',
    liveDrawLabel: 'ڕاکێشانی ڕاستەوخۆ',
    lastGameResult: 'ئەنجامی گەڕی پێشوو',
    totalLabel: 'کۆی گشتی',
    noWinsYet: 'هێشتا هیچ بردنەوەیەک نییە.',
    activeSetsTitle: (count) => `★ سێتە چالاکەکانم (${count}) • ڕیزبەندی بەخت`,
    activeSetsCompactTitle: (count) => `★ سێتە چالاکەکانم (${count})`,
    showAllSets: (count) => `پیشاندانی هەمووی (${count}) ▾`,
    hideSets: 'شاردنەوە ▴',
    winWord: 'بردنەوە',
    hitsWord: 'لێدان',
    selectNumbers: 'ژمارەکان هەڵبژێرە',
    slipChip: (n) => `بلیت (${n})`,
    betSystem: 'گرەوی سیستەم',
    betAllIn: 'هەموویان دەربچن',
    betNoneIn: 'هیچیان دەرنەچن',
    quickRandom: 'هەڕەمەکی',
    quickCount: 'ژمارە',
    quickPerimeter: 'چوارچێوە',
    quickCenter: 'ناوەڕاست',
    clearBtn: 'سڕینەوە',
    confirmBtn: (n) => `دڵنیاکردنەوە (${n})`,
    betOneClickBtn: (amt) => `گرەو (${amt})`,
    tabTable: 'خشتە',
    tabOdds: 'نرخەکان',
    tabStats: 'ئامار',
    ballsWord: 'تۆپ',
    allLabel: 'هەمووی',
    noneLabel: 'هیچی',
    emptyStats: 'گەڕێک یاری بکە یان چاوەڕێ بکە بۆ بینینی ئامارەکان.',
    tabBetHistory: 'مێژووی گرەو',
    tabLastResults: 'دوایین ئەنجامەکان',
    tabLastWins: 'دوایین بردنەوەکان',
    emptyBets: 'هێشتا هیچ گرەوێک نەکراوە (کەمترین ١,٠٠٠ دینار).',
    emptyWins: 'هێشتا هیچ بردنەوەیەک نییە.',
    statusPending: 'چاوەڕوان',
    statusApproved: 'پەسەندکراو',
    statusRejected: 'ڕەتکراوە',
    slipTitle: (n) => `بلیتی گرەو (${n} سێت)`,
    addAnotherSet: '+ سێتێکی تر زیاد بکە',
    oneClickBet: 'گرەوی یەک کلیک',
    stakeRangeHint: '(١,٠٠٠ – ٢٥٠,٠٠٠ دینار)',
    totalStakeLabel: (amt) => `کۆی گرەو: ${amt}`,
    maxWinLabel: (amt) => `زۆرترین بردنەوە: ${amt}`,
    placeBetBtn: 'گرەو بکە',
    placingBtn: 'دەنێردرێت...',
    acceptedOnRound: (r) => `پەسەندکراو بۆ گەڕی KN${r}`,
    maxMultLabel: (m) => `زۆرترین x${m}`,
    promoModalTitle: 'کۆدی پرۆمۆ بەکاربهێنە',
    promoModalCopy: 'کۆدی پرۆمۆی NovaKeno بنووسە بۆ وەرگرتنی دیاری دینار.',
    closeBtn: 'داخستن',
    redeemBtn: 'چالاککردن',
    creditedSuffix: 'خرایە سەر باڵانس!',
    redeemFailed: 'چالاککردن سەرکەوتوو نەبوو',
    dashOverview: 'گشتی',
    dashDeposit: 'پارەدانان',
    dashWithdraw: 'ڕاکێشان',
    dashPrefsTitle: 'زمان و ڕووکار',
    dashRedeemPromo: 'کۆدی پرۆمۆ',
    dashSignOut: 'دەرچوون',
    roleProPlayer: 'یاریزانی پرۆ',
    editNameTitle: 'گۆڕینی ناوی پیشاندراو',
    displayNameLabel: 'ناوی پیشاندراو',
    saveNameBtn: 'پاشەکەوتکردن',
    savingNameBtn: 'پاشەکەوت دەکرێت…',
    nameEmptyErr: 'تکایە ناوێکی دروست بنووسە.',
    nameSavedMsg: 'ناو بە سەرکەوتوویی نوێکرایەوە!',
    roleAdminPro: 'ئەدمین پرۆ',
    roleAdminNormal: 'ئەدمین نورمال',
    dashPastSetsTitle: 'سێتەکانی پێشتر ببینە',
    dashPastSetsSub: 'بردنەوە، دۆڕان و وردەکاری بلیتەکان',
    dashTransactionsTitle: 'مامەڵەکان',
    dashTransactionsSub: 'پارەدانان، ڕاکێشان، بۆنس و ئەدمین',
    tileNormalAdmins: 'ئەدمینە ئاساییەکان',
    subNormalAdmins: 'ئەدمینی سنووردار',
    normalAdminBalLabel: 'باڵانسی ئەدمینەکەم (سنوور)',
    normalAdminUsersLabel: 'بەکارهێنەرەکانم',
    normalAdminLimitHint: 'دەتوانیت تەنها تا سنووری باڵانسی خۆت پارە بۆ ئەو یاریزانانە زیاد بکەیت کە دروستت کردوون.',
    dashBalance: 'باڵانسی دینار',
    dashWinRate: 'ڕێژەی بردنەوە',
    dashBestMult: 'باشترین لێکدان',
    dashNet: 'قازانج / زیان',
    dashWalletHistoryTitle: 'دوایین پارەدانان و ڕاکێشانەکان',
    dashLedgerTitle: 'تۆماری بلیتەکان',
    emptyWalletReq: 'هێشتا هیچ داواکارییەکی پارەدانان یان ڕاکێشان نییە.',
    emptyDepositReq: 'هێشتا مێژووی پارەدانان نییە.',
    emptyWithdrawReq: 'هێشتا مێژووی ڕاکێشان نییە.',
    emptyTickets: 'هێشتا هیچ بلیتێکی کینۆ نییە.',
    typeDeposit: 'پارەدانان',
    typeWithdraw: 'ڕاکێشان',
    depositTitle: 'پارەدانان (دینار)',
    depositCopy: 'کەمترین پارەدانان ٢,٠٠٠ دینارە. بڕ و ڕێگای پارەدان هەڵبژێرە، پارە بنێرە و وێنەی پسوڵە باربکە.',
    depositBalLabel: 'باڵانسی ئێستا',
    depositAmtLabel: 'بڕ (دینار • کەمترین ٢,٠٠٠)',
    depositChooseMethod: 'ڕێگای پارەدان هەڵبژێرە',
    depositSentLabel: 'بڕی نێردراو (دینار)',
    depositSenderNameLabel: 'ناوی هەژماری نێرەر',
    depositSenderNamePlaceholder: 'ناوی جزدان یان هەژماری بانکیت',
    depositAcctLabel: 'ژمارەی مۆبایل / جزدانەکەت',
    depositShotLabel: 'وێنەی پسوڵەی ناردن (پێویستە)',
    depositShotBtnText: '+ بارکردنی وێنەی پسوڵە',
    depositNoteLabel: 'تێبینی (گەر هەبیت)',
    depositNotePlaceholder: 'تێبینی زیاتر',
    depositSubmitBtn: 'ناردنی داواکاری پارەدانان',
    depositHistoryTitle: 'مێژووی پارەدانان',
    withdrawTitle: 'ڕاکێشانی پارە (دینار)',
    withdrawCopy: 'کەمترین ڕاکێشان ١٠,٠٠٠ دینارە. بڕەکە ڕاستەوخۆ ڕادەگیرێت تا پەسەند دەکرێت.',
    withdrawBalLabel: 'بەردەست بۆ ڕاکێشان',
    withdrawAmtLabel: 'بڕی ڕاکێشان (دینار • کەمترین ١٠,٠٠٠)',
    withdrawChooseMethod: 'ڕێگای وەرگرتن هەڵبژێرە',
    withdrawHolderLabel: 'ناوی خاوەن هەژماری وەرگر',
    withdrawHolderPlaceholder: 'ناوی تەواو لەسەر جزدان / بانک',
    withdrawAcctLabel: 'ژمارەی مۆبایل / جزدانی وەرگر',
    withdrawQrLabel: 'وێنەی QR کۆدەکەت (گەر هەبیت)',
    withdrawQrBtnText: '+ بارکردنی QR کۆدەکەت',
    withdrawNoteLabel: 'تێبینی (گەر هەبیت)',
    withdrawNotePlaceholder: 'تێبینی (گەر هەبیت)',
    withdrawSubmitBtn: 'ناردنی داواکاری ڕاکێشان',
    withdrawHistoryTitle: 'مێژووی ڕاکێشان',
    backBtn: '→ گەڕانەوە',
    installAdTitle: 'NovaKeno بخەرە سەر شاشە',
    installAdSub: 'شۆرتکەتی خێرا بۆ ئایفۆن و ئەندرۆید',
    installAdBtn: 'دامەزراندن',
    installModalTitle: 'دامەزراندنی ئەپی NovaKeno',
    installModalCopy: 'ئەپی وێبی NovaKeno بە ئایکۆنی تایبەتی خۆی بخەرە سەر شاشەی سەرەکی ئایفۆن یان سامسۆنگ و ئەندرۆید.',
    installTriggerBtn: '⊕ زیادکردن بۆ شاشەی سەرەکی',
    installIosTitle: 'ئایفۆن / ئایپاد (Safari)',
    installIosStepsHtml: '<li>لە خوارەوە یان سەرەوەی Safari دوگمەی <b>Share</b> (□↑) دابگرە.</li><li>بڕۆ خوارەوە و <b>Add to Home Screen</b> هەڵبژێرە.</li><li>لە سەرەوە <b>Add</b> دابگرە.</li>',
    installSamsungTitle: 'سامسۆنگ / ئەندرۆید (Chrome / Samsung Internet)',
    installSamsungStepsHtml: '<li>لیستی وێبگەڕەکە (<b>⋮</b> یان <b>≡</b>) بکەرەوە.</li><li><b>Install app</b> یان <b>Add page to → Home screen</b> هەڵبژێرە.</li><li><b>Install / Add</b> دابگرە بۆ دروستکردنی شۆرتکەت.</li>',
    adminHeading: 'پانێڵی ئەدمین پرۆ',
    adminSubheading: 'ستۆدیۆی ڕاستەوخۆ • پرۆمۆ کۆد • ئابووری یاری',
    adminDurLabel: 'ماوەی گەڕ (٣٠ – ٣٠٠ چرکە):',
    adminBoostLabel: 'زیادکردنی لێکدان (Boost)',
    adminSaveBtn: 'پاشەکەوتکردنی ڕێکخستنەکان',
    adminWalletReqTitle: 'داواکاری پارەدانان و ڕاکێشان',
    adminNoWalletReq: 'هیچ داواکارییەک نییە.',
    adminApprove: 'پەسەندکردن',
    adminReject: 'ڕەتکردنەوە',
    adminPromoTitle: 'دروستکردنی کۆدی پرۆمۆ',
    adminPromoBtn: 'بڵاوکردنەوەی کۆدی پرۆمۆ',
    adminPlayersTitle: 'یاریزانەکان',
    gamesWord: 'یاری',
    grant5kBtn: '+٥,٠٠٠ دینار',
    errMaxNumbers: 'زۆرترین ١٠ ژمارە بۆ هەر سێتێک',
    errSelectRange: 'سەرەتا ١ تا ١٠ ژمارە هەڵبژێرە',
    errSignInFirst: 'تکایە سەرەتا بە گووگڵ بچۆ ژوورەوە.',
    errProfileSyncing: 'پرۆفایل خەریکە هاوکات دەبێت، کەمێکی تر هەوڵ بدەوە.',
    errMaintenance: 'ستۆدیۆ لە دۆخی چاکسازیدایە.',
    errAddSetFirst: 'لانیکەم ١ سێتی ژمارە زیاد بکە پێش گرەوکردن.',
    errSetCountRange: 'هەر سێتێک دەبێت ١ تا ١٠ ژمارە لەخۆ بگرێت.',
    errStakeRange: 'گرەو دەبێت لە نێوان ١,٠٠٠ تا ٢٥٠,٠٠٠ دینار بێت.',
    errInsufficientNeed: (amt) => `باڵانس بەش ناکات (پێویستت بە ${amt} هەیە).`,
    errBetFailed: 'گرەو سەرکەوتوو نەبوو',
    msgSetsLocked: (count, r) => `${count} سێت بۆ گەڕی KN${r} تۆمارکرا!`,
    msgRoundWon: (r, amt) => `لە گەڕی KN${r} بڕی ${amt} ت بردەوە!`,
    errDepositRange: 'بڕی پارەدانان دەبێت ٢,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.',
    errValidSenderAcct: 'ژمارەی مۆبایل یان جزدانی دروست بنووسە (کەمترین ٤ پیت/ژمارە).',
    msgDepositSent: (amt) => `داواکاری پارەدانان (${amt}) نێردرا! دۆخ: چاوەڕوان`,
    errDepositFailed: 'ناردنی داواکاری پارەدانان سەرکەوتوو نەبوو',
    errWithdrawRange: 'بڕی ڕاکێشان دەبێت ١٠,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بێت.',
    errInsufficientAvail: (amt) => `باڵانس بەش ناکات (بەردەست: ${amt}).`,
    errValidRecipientAcct: 'ژمارەی جزدانی وەرگر یان مۆبایل بنووسە.',
    msgWithdrawSent: (amt) => `داواکاری ڕاکێشان (${amt}) نێردرا! لە چاوەڕوانی پەسەندکردندایە.`,
    errWithdrawFailed: 'ڕاکێشان سەرکەوتوو نەبوو',
    msgWalletResolved: (st) => `دۆخی داواکاری جزدان: ${st}`,
    msgAdminSaved: 'ڕێکخستنە ڕاستەوخۆکانی ئەدمین پاشەکەوت کران',
    msgPromoPublished: (code, amt) => `کۆدی ${code} (${amt}) بڵاوکرایەوە!`,
    msgGranted5k: '+٥,٠٠٠ دینار بەخشرا',
    statusWin: 'بردنەوە',
    statusLost: 'دۆڕان',
    lockedForRound: (r) => `تۆماردەکرێت بۆ گەڕی KN${r}`,
    drawingLockForRound: (drawR, nextR) => `ڕاکێشانی KN${drawR} • گرەوی نوێ بۆ گەڕی KN${nextR} تۆماردەکرێت`,
    pendingSetsTitle: 'سێتە چاوەڕوانەکان',
    ticketHistoryTitle: 'مێژووی تیکتەکان',
    signInUsername: 'چوونەژوورەوە بە ناوی بەکارهێنەر و وشەی نهێنی',
    chooseMethodFirst: 'تکایە سەرەتا ڕێگای پارەدان هەڵبژێرە.',
    errScreenshotReq: 'تکایە وێنەی پسوڵەی ناردنەکە باربکە.',
    errTransferRefReq: 'ژمارەی پسوڵە یان کۆدی حەواڵە بنووسە.',
    errHolderReq: 'ناوی خاوەن هەژماری وەرگر بنووسە.',
    copiedLabel: 'کۆپی کرا!',
    copyBtn: 'کۆپی',
    noMethodsAvailable: 'هێشتا هیچ ڕێگایەکی پارەدان زیادنەکراوە.',
    tileDeposit: 'پارەدانان',
    tileWithdraw: 'ڕاکێشان',
    tilePayments: 'شێوازی پارەدان',
    tileUsers: 'بەکارهێنەران',
    tileBalance: 'باڵانس',
    tileGame: 'ڕێکخستنی یاری',
    tilePromos: 'پرۆمۆ کۆد',
    tileTelegram: 'بۆتی تیلیگرام',
    subPayments: 'ڕێگا و QR کۆد',
    subBalance: 'زیادکردن / کەمکردن',
    subGame: 'کات و لێکدان',
    subPromos: 'دیاری دینار',
    subTelegram: 'ئاگادارکردنەوەی خێرا',
    pendingWord: 'چاوەڕوان',
    accountsWord: 'هەژمار',
    adminDepPageTitle: 'داواکاری پارەدانان',
    adminWdPageTitle: 'داواکاری ڕاکێشان',
    adminBalancePageTitle: 'بەڕێوەبردنی باڵانس',
    adminGamePageTitle: 'ڕێکخستنی یاری ڕاستەوخۆ',
    adminTgTitle: 'ئاگادارکردنەوەی بۆتی تیلیگرام',
    adminTgCopy: 'هەر کاتێک یاریزانێک داواکاری پارەدانان یان ڕاکێشان بنێرێت، ڕاستەوخۆ بۆ بۆتی تیلیگرامەکەت دێت.',
    adminTgTokenLbl: 'تۆکنی بۆت (@BotFather)',
    adminTgChatLbl: 'ئایدی چاتی ئەدمین (Chat ID)',
    adminTgEnabledLbl: 'ئاگادارکردنەوە چالاکە',
    adminTgDepLbl: 'داواکاری پارەدانان',
    adminTgWdLbl: 'داواکاری ڕاکێشان',
    adminTgSaveBtn: 'پاشەکەوتکردنی تیلیگرام',
    adminTgTestBtn: 'ناردنی نامەی تاقیکردنەوە',
    tileNotify: 'ئاگاداری / ڕیکلام',
    tileNotifLogs: 'مێژووی نێردراو',
    subNotify: 'هەموو یان کەسێک',
    subNotifLogs: 'پەیام و ڕیکلامەکان',
    adminNotifPageTitle: 'ناردنی ئاگاداری / ڕیکلام',
    adminNotifPageCopy: 'ڕیکلام یان ئاگاداری بنێرە بۆ هەموو یاریزانەکان یان بەکارهێنەرێکی دیاریکراو لە ناو ئەپ و وێبسایتدا.',
    adminNotifTargetLbl: 'ئاراستەکراو',
    adminNotifCatLbl: 'جۆر / پۆلێن',
    adminNotifUserLbl: 'بەکارهێنەر هەڵبژێرە',
    adminNotifBadgeLbl: 'ناونیشانی بچووک (گەر هەبیت)',
    adminNotifTitleLbl: 'سەردێڕی ئاگاداری',
    adminNotifBodyLbl: 'دەقی پەیام / ڕیکلام',
    adminNotifSendBtn: 'ناردنی ئاگاداری ئێستا',
    adminNotifLogsTitle: 'ئاگاداری و پەیامە نێردراوەکان',
    notifModalTitle: 'ئاگادارکردنەوەکان',
    markAllReadBtn: 'هەمووی خوێندرایەوە',
    notifEmpty: 'هێشتا هیچ ئاگادارکردنەوەیەک نییە.',
    notifAllAudience: 'هەموو بەکارهێنەران',
    notifSentSuccess: 'ئاگادارکردنەوەکە بە سەرکەوتوویی نێردرا!',
    notifNotePrefix: 'تێبینی:',
    notifToPrefix: 'بۆ:',
    notifDeleteBtn: 'سڕینەوە',
    notifBadgeApproved: 'پەسەندکراو',
    notifBadgeRejected: 'ڕەتکراوە',
    notifBadgePending: 'چاوەڕوان',
    notifBadgeAd: 'ڕیکلام',
    notifBadgePromo: 'پرۆمۆ',
    notifBadgeNews: 'ئاگاداری',
    notifBadgeAlert: 'گرنگ',
    notifDepApprovedTitle: 'پارەدانان پەسەندکرا',
    notifDepApprovedBody: 'پارەدانانەکەت بە بڕی {amount} ({method}) پەسەندکرا و بۆ باڵانسەکەت زیادکرا.',
    notifDepRejectedTitle: 'پارەدانان ڕەتکرایەوە',
    notifDepRejectedBody: 'پارەدانانەکەت بە بڕی {amount} ({method}) ڕەتکرایەوە.',
    notifWdApprovedTitle: 'ڕاکێشان پەسەندکرا',
    notifWdApprovedBody: 'داواکاری ڕاکێشانەکەت بە بڕی {amount} ({method}) پەسەندکرا و جێبەجێکرا.',
    notifWdRejectedTitle: 'ڕاکێشان ڕەتکرایەوە',
    notifWdRejectedBody: 'داواکاری ڕاکێشانەکەت بە بڕی {amount} ({method}) ڕەتکرایەوە و گەڕێندرایەوە سەر باڵانسەکەت.',
    dashSupportTitle: 'پشتگیری کڕیار',
    dashSupportSub: 'چاتی ڕاستەوخۆ لەگەڵ ئەدمین ٢٤/٧',
    dashSupportCta: 'دەستپێبکە',
    tileSupportOpen: 'پشتگیری ڕاستەوخۆ',
    tileSupportClosed: 'چاتە داخراوەکان',
    subSupportOpen: 'چاتی کراوە',
    subSupportClosed: 'مێژووی داخراو',
    adminSupportTitle: 'مێزی پشتگیری کڕیار',
    supportTabOpenLabel: 'چاتە کراوەکان',
    supportTabClosedLabel: 'چاتە داخراوەکان',
    supportEndChatBtn: 'کۆتایی هێنان',
    supportModalTitle: 'پشتگیری ڕاستەوخۆ',
    supportModeLive: 'پشتگیری ڕاستەوخۆ',
    supportStatusOpen: 'کراوە',
    supportStatusClosed: 'داخراو',
    supportInputPlaceholder: 'نامە بنووسە بۆ پشتگیری ڕاستەوخۆی ئەدمین...',
    supportAdminReplyPlaceholder: 'وەڵام بۆ یاریزان بنووسە...',
    supportSendBtn: 'ناردن',
    supportLiveConnectedMsg: 'ئێستا پەیوەندیت بە پشتگیری ڕاستەوخۆی ئەدمینەوە هەیە. تکایە پرسیارەکەت بنووسە.',
    supportChatClosedMsg: 'ئەم چاتە لەلایەن تیمی پشتگیرییەوە داخرا. هەر کاتێک نامە بنێریت دووبارە دەکرێتەوە.',
    supportUserClosedMsg: 'ئەم چاتە کۆتایی هات. هەر کاتێک نامە بنێریت دووبارە دەکرێتەوە.',
    supportSenderSupport: 'پشتگیری ڕاستەوخۆ',
    supportEmptyMessages: 'نامە بنێرە بۆ گفتوگۆکردن ڕاستەوخۆ لەگەڵ تیمی پشتگیری ئەدمین.',
    supportNoOpenChats: 'هیچ چاتێکی کراوە نییە.',
    supportNoClosedChats: 'هیچ چاتێکی داخراو نییە.',
    supportSelectChatHint: 'گفتوگۆی بەکارهێنەرێک هەڵبژێرە بۆ بینین و وەڵامدانەوە.',
    statusCancelled: 'هەڵوەشایەوە',
    cancelBetBtn: 'هەڵوەشاندنەوە',
    cancelLockedHint: 'داخرا (٥چ)',
    cancelRefundSuccess: (amt) => `بلیتەکە هەڵوەشایەوە و ${amt} گەڕێندرایەوە!`
  },
  kmr: {
    dir: 'rtl',
    shortLabel: 'بادینی',
    darkLabel: 'تاری',
    lightLabel: 'ڕوناهی',
    headlineHtml: 'کێنۆیا لایڤ،<br />هەر ٣ خولەکان جارەکێ!',
    subtitle: 'ژمارێن خۆ هەلبژێرە و ئەنجامێ یاریێ ب شێوەیێ ڕاستەوخۆ ببینە.',
    continueGoogle: 'دگەل گۆگڵ بەردەوام بە',
    newHereBonus: 'دروستکرنا هەژمارێ',
    footerPrefix: '١٨+ · بەرپرسانە یاریێ بکە · ',
    terms: 'مەرج',
    privacy: 'نهێنی',
    bonusTitle: 'دروستکرنا هەژمارێ',
    bonusCopy: 'هەژمارێن نوی ب 0 دیناران دەستپێدکەن. دشێی ناسناڤ یان پرۆمۆ کۆد بنڤیسی.',
    nicknamePlaceholder: 'نازناڤ (گەر هەبیت)',
    promoPlaceholder: 'کۆدێ پرۆمۆ (گەر هەبیت)',
    termsTitle: 'مەرج و یاسا',
    privacyTitle: 'پاراستنا نهێنیان',
    termsBodyHtml: `
      <h4>مەرجێ ژییێ ١٨+</h4>
      <p>بکارئینانا NovaKeno بۆ کەسێن ژ ١٨ سالیێ کێمتر ب تەمامی قەدەغەیە. بەرپرسانە یاری بکە.</p>
      <h4>یاریا کینۆیا دروست</h4>
      <p>ب دینارێ عێراقی (١,٠٠٠ هەتا ٢٥٠,٠٠٠ دینار) یاریێ بکە د گەڕێن ٣ خولەکی یێن لایڤ دا.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەمی ماف پاراستینە.</p>
    `,
    privacyBodyHtml: `
      <h4>ناسناما گۆگڵ</h4>
      <p>NovaKeno ب تنێ ب ڕێکا Google Sign-In و Firebase Authentication تە داخل دکەت بێی هەلگرتنا پەیڤا نهێنی.</p>
      <h4>پاراستنا زانیاریان</h4>
      <p>پرۆفایل، پارێ دیناری و تۆمارا سێتێن تە د Cloud Firestore دا ل سەر ئەندرۆید و وێبسایتی دهێنە پاراستن. ژ ١٨ سالیێ کێمتر قەدەغەیە.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. هەمی ماف پاراستینە.</p>
    `,
    done: 'باشە',
    navArena: 'کینۆیا لایڤ',
    navDashboard: 'داشبۆرد',
    navAdmin: 'ئەدمین پرۆ',
    balancePrefix: 'باڵانس:',
    promoChip: 'پرۆمۆ',
    liveSyncPill: 'لایف ٣ خولەک',
    liveNowPill: 'نۆکە لایڤ',
    zoomCamBtn: 'زۆم کام',
    phasePlaceBets: 'گرەوێ خو بکە',
    phaseDrawing: 'کێشان بەردەوامە',
    liveDrawLabel: 'کێشانا لایڤ',
    lastGameResult: 'ئەنجامێ گەڕا بوری',
    totalLabel: 'سەرجەم',
    noWinsYet: 'هێشتا چ بردن نینن.',
    activeSetsTitle: (count) => `★ سێتێن من یێن کارا (${count}) • ڕێزبەندا بەختی`,
    activeSetsCompactTitle: (count) => `★ سێتێن من یێن کارا (${count})`,
    showAllSets: (count) => `هەمیان نیشان بدە (${count}) ▾`,
    hideSets: 'ڤەشارتن ▴',
    winWord: 'بردن',
    hitsWord: 'لێدان',
    selectNumbers: 'ژماران هەلبژێرە',
    slipChip: (n) => `بلیت (${n})`,
    betSystem: 'گرەوێ سیستەم',
    betAllIn: 'هەمی دەربکەڤن',
    betNoneIn: 'چ ژ وان دەرنەکەڤن',
    quickRandom: 'هەڕەمەکی',
    quickCount: 'ژمارە',
    quickPerimeter: 'چوارچێوە',
    quickCenter: 'ناڤەڕاست',
    clearBtn: 'ژێبرن',
    confirmBtn: (n) => `پشتڕاستکرن (${n})`,
    betOneClickBtn: (amt) => `گرەو (${amt})`,
    tabTable: 'خشتە',
    tabOdds: 'ڕێژە',
    tabStats: 'ئامار',
    ballsWord: 'تۆپ',
    allLabel: 'هەمی',
    noneLabel: 'چنە',
    emptyStats: 'گەڕەکێ یاری بکە یان چاڤەڕێ بە دا ئامار دیار بن.',
    tabBetHistory: 'تۆمارا گرەوان',
    tabLastResults: 'دوماهی ئەنجام',
    tabLastWins: 'دوماهی بردن',
    emptyBets: 'هێشتا چ گرەو نەهاتینە کرن (کێمترین ١,٠٠٠ دینار).',
    emptyWins: 'هێشتا چ بردن نینن.',
    statusPending: 'ل هێڤیێ',
    statusApproved: 'پەسەندکری',
    statusRejected: 'ڕەتکری',
    slipTitle: (n) => `سلیپا گرەوی (${n} سێت)`,
    addAnotherSet: '+ سێتەکێ دی زێدە بکە',
    oneClickBet: 'گرەو ب ئێک کلیک',
    stakeRangeHint: '(١,٠٠٠ – ٢٥٠,٠٠٠ دینار)',
    totalStakeLabel: (amt) => `کۆمێ گرەوی: ${amt}`,
    maxWinLabel: (amt) => `زۆرترین بردن: ${amt}`,
    placeBetBtn: 'گرەوی بکە',
    placingBtn: 'دهێتە هنارتن...',
    acceptedOnRound: (r) => `قەبیلکری بۆ گەڕا KN${r}`,
    maxMultLabel: (m) => `زۆرترین x${m}`,
    promoModalTitle: 'کۆدێ پرۆمۆ بکاربینە',
    promoModalCopy: 'کۆدێ پرۆمۆیێ NovaKeno بنڤیسە بۆ وەرگرتنا دیاریا دیناری.',
    closeBtn: 'گرتن',
    redeemBtn: 'چالاککرن',
    creditedSuffix: 'هاتە زێدەکرن!',
    redeemFailed: 'چالاککرن سەرنەکەفت',
    dashOverview: 'گشتی',
    dashDeposit: 'پارەدانان',
    dashWithdraw: 'ڕاکێشان',
    dashPrefsTitle: 'زمان و شێوە',
    dashRedeemPromo: 'کۆدێ پرۆمۆ',
    dashSignOut: 'دەرکەتن',
    roleProPlayer: 'یاریزانێ پرۆ',
    editNameTitle: 'گوهرینا ناڤێ یاریزانی',
    displayNameLabel: 'ناڤێ دیارکری',
    saveNameBtn: 'تۆمارکرن',
    savingNameBtn: 'دهێتە تۆمارکرن…',
    nameEmptyErr: 'تکایە ناڤەکێ دروست بنڤیسە.',
    nameSavedMsg: 'ناڤ ب سەرکەفتی هاتە نویکرن!',
    roleAdminPro: 'ئەدمین پرۆ',
    roleAdminNormal: 'ئەدمین نورمال',
    dashPastSetsTitle: 'سێتێن بەرێ ببینە',
    dashPastSetsSub: 'بردن، دۆڕان و تەفاسیلێن بلێتان',
    dashTransactionsTitle: 'مامەلە و هەژمار',
    dashTransactionsSub: 'پارەدانان، راکێشان، بۆنس و ئەدمین',
    tileNormalAdmins: 'ئەدمینێن نورمال',
    subNormalAdmins: 'ئەدمینێ سنوردارکری',
    normalAdminBalLabel: 'بەلانسا ئەدمینێ من (حەد)',
    normalAdminUsersLabel: 'یوسەرێن من چێکرین',
    normalAdminLimitHint: 'تو دشێی بتنێ هەتا بەلانسا خو پارەی بو وان یوسەران زێدە بکەی ئەڤێن تە چێکرین.',
    dashBalance: 'باڵانسێ دینار',
    dashWinRate: 'ڕێژا بردنێ',
    dashBestMult: 'باشترین زێدەبوون',
    dashNet: 'قازانج / زیان',
    dashWalletHistoryTitle: 'دوایین پارەدانان و ڕاکێشان',
    dashLedgerTitle: 'تۆمارا سێتێن من',
    emptyWalletReq: 'هێشتا چ داخوازا پارەدانان یان ڕاکێشانێ نینە.',
    emptyDepositReq: 'هێشتا تۆمارا پارەدانانێ نینە.',
    emptyWithdrawReq: 'هێشتا تۆمارا ڕاکێشانێ نینە.',
    emptyTickets: 'هێشتا چ بلیتێن کینۆ نینن.',
    typeDeposit: 'پارەدانان',
    typeWithdraw: 'ڕاکێشان',
    depositTitle: 'پارەدانان (دینار)',
    depositCopy: 'کێمترین پارەدانان ٢,٠٠٠ دینارە. بڕ و ڕێکا پارەدانێ هەلبژێرە و وێنێ پسۆلێ باربکە.',
    depositBalLabel: 'باڵانسێ نوکە',
    depositAmtLabel: 'بڕ (دینار • کێمترین ٢,٠٠٠)',
    depositChooseMethod: 'ڕێکا پارەدانێ هەلبژێرە',
    depositSentLabel: 'بڕێ هنارتی (دینار)',
    depositSenderNameLabel: 'ناڤێ هەژمارا هنێری',
    depositSenderNamePlaceholder: 'ناڤێ جزدانێ یان هەژمارا تە یا بانکی',
    depositAcctLabel: 'ژمارا مۆبایل / جزدانێ تە',
    depositShotLabel: 'وێنێ پسۆلا هنارتنێ (پێدڤییە)',
    depositShotBtnText: '+ بارکرنا وێنێ پسۆلێ',
    depositNoteLabel: 'تێبینی (گەر هەبیت)',
    depositNotePlaceholder: 'تێبینییا زێدە',
    depositSubmitBtn: 'ناردنا داخوازا پارەدانانێ',
    depositHistoryTitle: 'تۆمارا پارەدانانێ',
    withdrawTitle: 'ڕاکێشانا پارەی (دینار)',
    withdrawCopy: 'کێمترین ڕاکێشان ١٠,٠٠٠ دینارە. پارە دێ هێتە گرتن هەتا پەسەندبیت.',
    withdrawBalLabel: 'بەردەست بۆ ڕاکێشانێ',
    withdrawAmtLabel: 'بڕێ ڕاکێشانێ (دینار • کێمترین ١٠,٠٠٠)',
    withdrawChooseMethod: 'ڕێکا وەرگرتنێ هەلبژێرە',
    withdrawHolderLabel: 'ناڤێ خودانێ هەژمارا وەرگری',
    withdrawHolderPlaceholder: 'ناڤێ تەمام ل سەر جزدانێ / بانکی',
    withdrawAcctLabel: 'ژمارا مۆبایل / جزدانێ وەرگری',
    withdrawQrLabel: 'وێنێ QR کۆدێ تە (گەر هەبیت)',
    withdrawQrBtnText: '+ بارکرنا QR کۆدێ تە',
    withdrawNoteLabel: 'تێبینی (گەر هەبیت)',
    withdrawNotePlaceholder: 'تێبینی (گەر هەبیت)',
    withdrawSubmitBtn: 'ناردنا داخوازا ڕاکێشانێ',
    withdrawHistoryTitle: 'تۆمارا ڕاکێشانێ',
    backBtn: '→ زڤڕین',
    installAdTitle: 'NovaKeno بخە سەر شاشەیێ',
    installAdSub: 'شۆرتکەتێ بلەز بۆ ئایفۆن و سامسونگ',
    installAdBtn: 'ئینستالکرن',
    installModalTitle: 'ئینستالکرنا ئەپێ NovaKeno',
    installModalCopy: 'ئەپێ وێبی یێ NovaKeno ب لوگۆیێ خو یێ جوان بخە سەر شاشا سەرەکی ل سەر ئایفۆن یان سامسونگ و ئەندرۆید.',
    installTriggerBtn: '⊕ زێدەکرن بۆ شاشا سەرەکی',
    installIosTitle: 'ئایفۆن / ئایپاد (Safari)',
    installIosStepsHtml: '<li>ل Safari بوتونێ <b>Share</b> (□↑) لێبدە.</li><li>وەرە خوارێ و <b>Add to Home Screen</b> هەلبژێرە.</li><li>ل سەری <b>Add</b> لێبدە دا ل سەر شاشێ دروست ببیت.</li>',
    installSamsungTitle: 'سامسونگ / ئەندرۆید (Chrome / Samsung Internet)',
    installSamsungStepsHtml: '<li>لیستا بڕاوزەری (<b>⋮</b> یان <b>≡</b>) ڤەکە.</li><li><b>Install app</b> یان <b>Add page to → Home screen</b> هەلبژێرە.</li><li><b>Install / Add</b> لێبدە بۆ دروستکرنا شۆرتکەتی.</li>',
    adminHeading: 'پانێڵا ئەدمین پرۆ',
    adminSubheading: 'ستۆدیۆیا لایڤ • کۆدێن پرۆمۆ • ئابووریا یاریێ',
    adminDurLabel: 'دەمێ گەڕێ (٣٠ – ٣٠٠ چرکە):',
    adminBoostLabel: 'زێدەکرنا قازانجێ (Boost)',
    adminSaveBtn: 'هەلگرتنا ڕێکخستنان',
    adminWalletReqTitle: 'داخوازێن پارەدانان و ڕاکێشانێ',
    adminNoWalletReq: 'چ داخواز نینن.',
    adminApprove: 'پەسەندکرن',
    adminReject: 'ڕەتکرن',
    adminPromoTitle: 'دروستکرنا کۆدێ پرۆمۆ',
    adminPromoBtn: 'بەلاڤکرنا کۆدێ پرۆمۆ',
    adminPlayersTitle: 'یاریزان',
    gamesWord: 'یاری',
    grant5kBtn: '+٥,٠٠٠ دینار',
    errMaxNumbers: 'زۆرترین ١٠ ژمارە بۆ هەر سێتەکێ',
    errSelectRange: 'بەری هینگێ ١ هەتا ١٠ ژماران هەلبژێرە',
    errSignInFirst: 'تکایە بەری هینگێ ب گۆگڵ وەرە ژوور.',
    errProfileSyncing: 'پرۆفایل خەریکە دگونجیت، پاش کێمەکێ دووبارە بکە.',
    errMaintenance: 'ستۆدیۆ نوکە د دۆخێ چاککرنێ دایە.',
    errAddSetFirst: 'بەری گرەوکرنێ ل کێمترین ١ سێت زێدە بکە.',
    errSetCountRange: 'هەر سێتەک دڤێت ١ هەتا ١٠ ژماران تێدا بن.',
    errStakeRange: 'گرەو دڤێت د ناڤبەرا ١,٠٠٠ و ٢٥٠,٠٠٠ دیناران دا بیت.',
    errInsufficientNeed: (amt) => `باڵانس بەس نینە (${amt} پێدڤییە).`,
    errBetFailed: 'گرەو سەرنەکەفت',
    msgSetsLocked: (count, r) => `${count} سێت بۆ گەڕا KN${r} هاتنە تۆمارکرن!`,
    msgRoundWon: (r, amt) => `د گەڕا KN${r} دا تە ${amt} بر!`,
    errDepositRange: 'بڕێ پارەدانانێ دڤێت ٢,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.',
    errValidSenderAcct: 'ژمارا مۆبایل یان جزدانێ دروست بنڤیسە (کێمترین ٤ پیت).',
    msgDepositSent: (amt) => `داخوازا پارەدانانێ (${amt}) هاتە هنارتن! ل هێڤیێ یە`,
    errDepositFailed: 'داخوازا پارەدانانێ سەرنەکەفت',
    errWithdrawRange: 'بڕێ ڕاکێشانێ دڤێت ١٠,٠٠٠ – ٥,٠٠٠,٠٠٠ دینار بیت.',
    errInsufficientAvail: (amt) => `باڵانس بەس نینە (بەردەست: ${amt}).`,
    errValidRecipientAcct: 'ژمارا جزدانێ وەرگری یان مۆبایلێ بنڤیسە.',
    msgWithdrawSent: (amt) => `داخوازا ڕاکێشانێ (${amt}) هاتە هنارتن! ل هێڤییا پەسەندکرنێ یە.`,
    errWithdrawFailed: 'ڕاکێشان سەرنەکەفت',
    msgWalletResolved: (st) => `داخوازا جزدانێ: ${st}`,
    msgAdminSaved: 'ڕێکخستنێن ئەدمین هاتنە هەلگرتن',
    msgPromoPublished: (code, amt) => `پرۆمۆ ${code} (${amt}) هاتە بەلاڤکرن!`,
    msgGranted5k: '+٥,٠٠٠ دینار هاتە دان',
    statusWin: 'بردن',
    statusLost: 'دۆڕان',
    lockedForRound: (r) => `تۆماردبیت بۆ گەڕا KN${r}`,
    drawingLockForRound: (drawR, nextR) => `کێشانا KN${drawR} • گرەوێن نوی بۆ گەڕا KN${nextR} دهێنە تۆمارکرن`,
    pendingSetsTitle: 'سێتێن ل هێڤیێ',
    ticketHistoryTitle: 'مێژوویا بلیتان',
    signInUsername: 'چوونا ژوور ب ناڤێ بەکارهێنەری و پەیڤا نهێنی',
    chooseMethodFirst: 'تکایە بەری هینگێ ڕێکا پارەدانێ هەلبژێرە.',
    errScreenshotReq: 'تکایە وێنێ پسۆلا هنارتنێ باربکە.',
    errTransferRefReq: 'ژمارا پسۆلێ یان کۆدێ حەواڵێ بنڤیسە.',
    errHolderReq: 'ناڤێ خودانێ هەژمارێ بنڤیسە.',
    copiedLabel: 'هاتە کۆپیکرن!',
    copyBtn: 'کۆپی',
    noMethodsAvailable: 'هێشتا چ ڕێکێن پارەدانێ نەهاتینە زێدەکرن.',
    tileDeposit: 'پارەدانان',
    tileWithdraw: 'ڕاکێشان',
    tilePayments: 'ڕێکێن پارەدانێ',
    tileUsers: 'بکارهێنەر',
    tileBalance: 'باڵانس',
    tileGame: 'ڕێکخستنا یاریێ',
    tilePromos: 'پرۆمۆ کۆد',
    tileTelegram: 'بۆتێ تیلیگرامێ',
    subPayments: 'ڕێک و QR کۆد',
    subBalance: 'زێدەکرن / کێمکرن',
    subGame: 'دەم و زێدەکرن',
    subPromos: 'دیاریا دیناری',
    subTelegram: 'ئاگەهداریا ڕاستەوخۆ',
    pendingWord: 'ل هێڤیێ',
    accountsWord: 'هەژمار',
    adminDepPageTitle: 'داخوازێن پارەدانانێ',
    adminWdPageTitle: 'داخوازێن ڕاکێشانێ',
    adminBalancePageTitle: 'ڕێڤەبرنا باڵانسی',
    adminGamePageTitle: 'ڕێکخستنێن یاریا لایڤ',
    adminTgTitle: 'ئاگەهداریا بۆتێ تیلیگرامێ',
    adminTgCopy: 'هەر دەمێ یاریزانەک داخوازا پارەدانانێ یان ڕاکێشانێ بهنێریت، ڕاستەوخۆ دێ بۆ بۆتێ تە یێ تیلیگرامێ هێت.',
    adminTgTokenLbl: 'تۆکنێ بۆتی (@BotFather)',
    adminTgChatLbl: 'Chat ID یێ ئەدمینی',
    adminTgEnabledLbl: 'ئاگەهداری کارایە',
    adminTgDepLbl: 'داخوازێن پارەدانانێ',
    adminTgWdLbl: 'داخوازێن ڕاکێشانێ',
    adminTgSaveBtn: 'هەلگرتنا تیلیگرامێ',
    adminTgTestBtn: 'هنارتنا تێستێ',
    tileNotify: 'نوتیفیکەیشن / ڕیکلام',
    tileNotifLogs: 'مێژوویا نوتیفیکەیشن',
    subNotify: 'هەمی یان کەسەک',
    subNotifLogs: 'پەیام و ڕیکلامێن هنارتی',
    adminNotifPageTitle: 'هنارتنا نوتیفیکەیشن / ڕیکلام',
    adminNotifPageCopy: 'ڕیکلام یان ئاگاداریەکێ بهنێرە بو هەمی یوسەران یان کەسەکێ تایبەت د ناڤ ئەپێ و وێبسایتی دا.',
    adminNotifTargetLbl: 'ئاراستەکرن',
    adminNotifCatLbl: 'جور / پۆل',
    adminNotifUserLbl: 'یوسەرەکی هەلبژێرە',
    adminNotifBadgeLbl: 'تاگ / نیشان (گەر هەبیت)',
    adminNotifTitleLbl: 'سەردێڕێ نوتیفیکەیشنێ',
    adminNotifBodyLbl: 'ناڤەڕۆکا پەیامێ / ڕیکلامێ',
    adminNotifSendBtn: 'نۆکە بهنێرە',
    adminNotifLogsTitle: 'نوتیفیکەیشن و ئاگەهداریێن هنارتی',
    notifModalTitle: 'نوتیفیکەیشن',
    markAllReadBtn: 'هەمی خواند',
    notifEmpty: 'هێشتا چ نوتیفیکەیشن نینن.',
    notifAllAudience: 'هەمی یوسەر',
    notifSentSuccess: 'نوتیفیکەیشن ب سەرکەفتی هاتە هنارتن!',
    notifNotePrefix: 'تێبینی:',
    notifToPrefix: 'بو:',
    notifDeleteBtn: 'ژێبرن',
    notifBadgeApproved: 'پەسەندکری',
    notifBadgeRejected: 'ڕەتکری',
    notifBadgePending: 'چاڤەڕێ',
    notifBadgeAd: 'ڕیکلام',
    notifBadgePromo: 'پرۆمۆ',
    notifBadgeNews: 'ئاگەهداری',
    notifBadgeAlert: 'گرنگ',
    notifDepApprovedTitle: 'پارەدانان هاتە پەسەندکرن',
    notifDepApprovedBody: 'پارەدانانا تە ب بڕێ {amount} ({method}) هاتە پەسەندکرن و لسەر بالانسێ تە هاتە زێدەکرن.',
    notifDepRejectedTitle: 'پارەدانان هاتە ڕەتکرن',
    notifDepRejectedBody: 'پارەدانانا تە ب بڕێ {amount} ({method}) هاتە ڕەتکرن.',
    notifWdApprovedTitle: 'پارەکێشان هاتە پەسەندکرن',
    notifWdApprovedBody: 'داخوازیا پارەکێشانا تە ب بڕێ {amount} ({method}) هاتە پەسەندکرن و تمام بوو.',
    notifWdRejectedTitle: 'پارەکێشان هاتە ڕەتکرن',
    notifWdRejectedBody: 'داخوازیا پارەکێشانا تە ب بڕێ {amount} ({method}) هاتە ڕەتکرن و بو بالانسێ تە زڤڕی.',
    dashSupportTitle: 'پشتگیری و سەپۆرت',
    dashSupportSub: 'ئاخفتن دگەل سەپۆرتا لایڤ یا ئەدمینی',
    dashSupportCta: 'ئاخفتن',
    tileSupportOpen: 'سەپۆرتا لایڤ',
    tileSupportClosed: 'چاتێن گرتی',
    subSupportOpen: 'چاتێن ڤەکری',
    subSupportClosed: 'مێژوویا گرتی',
    adminSupportTitle: 'مێزا پشتگیری و سەپۆرتێ',
    supportTabOpenLabel: 'چاتێن ڤەکری',
    supportTabClosedLabel: 'چاتێن گرتی',
    supportEndChatBtn: 'گرتنا چاتی',
    supportModalTitle: 'سەپۆرتا لایڤ',
    supportModeLive: 'سەپۆرتا لایڤ',
    supportStatusOpen: 'ڤەکری',
    supportStatusClosed: 'گرتی',
    supportInputPlaceholder: 'نامە بنڤیسە بو سەپۆرتا لایڤ یا ئەدمینی...',
    supportAdminReplyPlaceholder: 'بەرسڤا یاریزانی بنڤیسە...',
    supportSendBtn: 'هنارتن',
    supportLiveConnectedMsg: 'نوکە تو دگەل سەپۆرتا لایڤ یا ئەدمینی گرێدایی. هیڤیدارین پسیارا خو بنڤیسە.',
    supportChatClosedMsg: 'ئەڤ چاتە ژ لایێ سەپۆرتێ ڤە هاتە گرتن. هەر دەمێ نامەیەکێ بهنێری دێ ڤەبیتەڤە.',
    supportUserClosedMsg: 'ئەڤ چاتە ب دوماهی هات. هەر دەمێ نامەیەکێ بهنێری دێ ڤەبیتەڤە.',
    supportSenderSupport: 'سەپۆرتا لایڤ',
    supportEmptyMessages: 'نامەیەکێ بنڤیسە دا ڕاستەوخۆ دگەل سەپۆرتا لایڤ یا ئەدمینی باخڤی.',
    supportNoOpenChats: 'چ چاتێن ڤەکری نینن.',
    supportNoClosedChats: 'چ چاتێن گرتی نینن.',
    supportSelectChatHint: 'چاتێ یوسەرەکی هەلبژێرە بۆ دیتن و بەرسڤدانێ.',
    statusCancelled: 'کانسل بوو',
    cancelBetBtn: 'کانسل',
    cancelLockedHint: 'گرتی (٥چ)',
    cancelRefundSuccess: (amt) => `سێت هاتە کانسلکرن و ${amt} زڤڕی!`
  },
  ar: {
    dir: 'rtl',
    shortLabel: 'عربي',
    darkLabel: 'داكن',
    lightLabel: 'فاتح',
    headlineHtml: 'كينو مباشر.<br />كل ٣ دقائق.',
    subtitle: 'اختر أرقامك والعب سحوبات الدينار المباشرة.',
    continueGoogle: 'المتابعة باستخدام جوجل',
    newHereBonus: 'جديد هنا؟ أنشئ حساباً أو أدخل رمزاً ترويجياً',
    footerPrefix: '١٨+ · العب بمسؤولية · ',
    terms: 'الشروط',
    privacy: 'الخصوصية',
    bonusTitle: 'إنشاء حساب',
    bonusCopy: 'تبدأ الحسابات الجديدة برصيد 0 دينار. يمكنك إدخال اسم مستعار أو رمز ترويجي اختياري.',
    nicknamePlaceholder: 'الاسم المستعار (اختياري)',
    promoPlaceholder: 'رمز الترويج (اختياري)',
    termsTitle: 'الشروط والأحكام',
    privacyTitle: 'سياسة الخصوصية',
    termsBodyHtml: `
      <h4>شرط العمر ١٨+</h4>
      <p>يُمنع منعاً باتاً استخدام NovaKeno لمن هم دون سن ١٨ عاماً. العب بمسؤولية.</p>
      <h4>لعبة كينو حقيقية</h4>
      <p>راهن بالدينار العراقي (من ١,٠٠٠ إلى ٢٥٠,٠٠٠ دينار) واربح في جولات متزامنة كل ٣ دقائق.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. جميع الحقوق محفوظة.</p>
    `,
    privacyBodyHtml: `
      <h4>هوية جوجل</h4>
      <p>يعتمد NovaKeno على تسجيل الدخول عبر جوجل وFirebase Authentication دون حفظ أي كلمات مرور.</p>
      <h4>مزامنة وحماية البيانات</h4>
      <p>تتم مزامنة ملفك ورصيدك بالدينار وتذاكرك بأمان عبر Cloud Firestore على أندرويد والويب. يُحظر الاستخدام لمن هم دون ١٨ عاماً.</p>
      <p style="color:#8e8e93">© ٢٠٢٦ NovaKeno. جميع الحقوق محفوظة.</p>
    `,
    done: 'تم',
    navArena: 'كينو مباشر',
    navDashboard: 'لوحة التحكم',
    navAdmin: 'الإدارة',
    balancePrefix: 'الرصيد:',
    promoChip: 'برومو',
    liveSyncPill: 'مباشر ٣ دقائق',
    liveNowPill: 'مباشر الآن',
    zoomCamBtn: 'زوم الكاميرا',
    phasePlaceBets: 'ضع رهاناتك',
    phaseDrawing: 'السحب جارٍ الآن',
    liveDrawLabel: 'السحب المباشر',
    lastGameResult: 'نتيجة الجولة السابقة',
    totalLabel: 'المجموع',
    noWinsYet: 'لا توجد أرباح مسجلة بعد.',
    activeSetsTitle: (count) => `★ تذاكري النشطة (${count}) • مرتبة حسب الحظ`,
    activeSetsCompactTitle: (count) => `★ تذاكري النشطة (${count})`,
    showAllSets: (count) => `عرض الكل (${count}) ▾`,
    hideSets: 'إخفاء ▴',
    winWord: 'ربح',
    hitsWord: 'إصابات',
    selectNumbers: 'اختر الأرقام',
    slipChip: (n) => `القسيمة (${n})`,
    betSystem: 'رهان النظام',
    betAllIn: 'ظهور الكل',
    betNoneIn: 'عدم ظهور الكل',
    quickRandom: 'عشوائي',
    quickCount: 'العدد',
    quickPerimeter: 'المحيط',
    quickCenter: 'الوسط',
    clearBtn: 'مسح',
    confirmBtn: (n) => `تأكيد (${n})`,
    betOneClickBtn: (amt) => `رهان (${amt})`,
    tabTable: 'الجدول',
    tabOdds: 'المضاعفات',
    tabStats: 'الإحصائيات',
    ballsWord: 'كرات',
    allLabel: 'الكل',
    noneLabel: 'لا شيء',
    emptyStats: 'العب أو انتظر جولة مباشرة لعرض الإحصائيات.',
    tabBetHistory: 'سجل الرهانات',
    tabLastResults: 'آخر النتائج',
    tabLastWins: 'آخر الأرباح',
    emptyBets: 'لا توجد رهانات بعد (الحد الأدنى ١,٠٠٠ د.ع).',
    emptyWins: 'لا توجد أرباح بعد.',
    statusPending: 'قيد الانتظار',
    statusApproved: 'مقبول',
    statusRejected: 'مرفوض',
    slipTitle: (n) => `قسيمة الرهان (${n} مجموعات)`,
    addAnotherSet: '+ إضافة اختيار آخر',
    oneClickBet: 'رهان بنقرة واحدة',
    stakeRangeHint: '(١,٠٠٠ – ٢٥٠,٠٠٠ د.ع)',
    totalStakeLabel: (amt) => `إجمالي الرهان: ${amt}`,
    maxWinLabel: (amt) => `أقصى ربح: ${amt}`,
    placeBetBtn: 'تأكيد الرهان',
    placingBtn: 'جاري الإرسال...',
    acceptedOnRound: (r) => `مقبولة في الجولة KN${r}`,
    maxMultLabel: (m) => `أقصى x${m}`,
    promoModalTitle: 'استبدال رمز الترويج',
    promoModalCopy: 'أدخل رمز NovaKeno الترويجي للحصول على رصيد إضافي بالدينار.',
    closeBtn: 'إغلاق',
    redeemBtn: 'تفعيل',
    creditedSuffix: 'تمت إضافتها للرصيد!',
    redeemFailed: 'فشل تفعيل الرمز',
    dashOverview: 'نظرة عامة',
    dashDeposit: 'إيداع',
    dashWithdraw: 'سحب',
    dashPrefsTitle: 'اللغة والمظهر',
    dashRedeemPromo: 'تفعيل رمز',
    dashSignOut: 'تسجيل الخروج',
    roleProPlayer: 'لاعب محترف',
    editNameTitle: 'تعديل الاسم الظاهر',
    displayNameLabel: 'الاسم الظاهر',
    saveNameBtn: 'حفظ',
    savingNameBtn: 'جارٍ الحفظ…',
    nameEmptyErr: 'يرجى إدخال اسم صحيح.',
    nameSavedMsg: 'تم تحديث الاسم بنجاح!',
    roleAdminPro: 'إدارة برو',
    roleAdminNormal: 'أدمن عادي',
    dashPastSetsTitle: 'عرض الجولات السابقة',
    dashPastSetsSub: 'الربح والخسارة وتفاصيل التذاكر',
    dashTransactionsTitle: 'المعاملات',
    dashTransactionsSub: 'الإيداع والسحب والمكافآت وتعديلات الإدارة',
    tileNormalAdmins: 'المدراء العاديون',
    subNormalAdmins: 'مدراء محدودون',
    normalAdminBalLabel: 'رصيد الأدمن (الحد)',
    normalAdminUsersLabel: 'المستخدمون الذين أنشأتهم',
    normalAdminLimitHint: 'يمكنك إضافة الرصيد فقط للاعبين الذين أنشأتهم وبما لا يتجاوز رصيدك المتبقي.',
    dashBalance: 'الرصيد بالدينار',
    dashWinRate: 'نسبة الفوز',
    dashBestMult: 'أعلى مضاعف',
    dashNet: 'صافي الربح/الخسارة',
    dashWalletHistoryTitle: 'أحدث عمليات الإيداع والسحب',
    dashLedgerTitle: 'سجل التذاكر',
    emptyWalletReq: 'لا توجد طلبات إيداع أو سحب بعد.',
    emptyDepositReq: 'لا يوجد سجل إيداعات بعد.',
    emptyWithdrawReq: 'لا يوجد سجل سحوبات بعد.',
    emptyTickets: 'لا توجد تذاكر كينو بعد.',
    typeDeposit: 'إيداع',
    typeWithdraw: 'سحب',
    depositTitle: 'إيداع دينار عراقي',
    depositCopy: 'الحد الأدنى للإيداع ٢,٠٠٠ د.ع. اختر المبلغ وطريقة الدفع وأرفق صورة الإيصال.',
    depositBalLabel: 'الرصيد الحالي',
    depositAmtLabel: 'المبلغ (د.ع • الحد الأدنى ٢,٠٠٠)',
    depositChooseMethod: 'اختر طريقة الدفع',
    depositSentLabel: 'المبلغ المرسل (د.ع)',
    depositSenderNameLabel: 'اسم حساب المرسل',
    depositSenderNamePlaceholder: 'اسم محفظتك أو حسابك البنكي',
    depositAcctLabel: 'رقم الهاتف / المحفظة المرسلة',
    depositShotLabel: 'صورة إيصال التحويل (مطلوبة)',
    depositShotBtnText: '+ رفع صورة الإيصال',
    depositNoteLabel: 'ملاحظة (اختياري)',
    depositNotePlaceholder: 'ملاحظة إضافية',
    depositSubmitBtn: 'إرسال طلب الإيداع',
    depositHistoryTitle: 'سجل الإيداعات',
    withdrawTitle: 'سحب دينار عراقي',
    withdrawCopy: 'الحد الأدنى للسحب ١٠,٠٠٠ د.ع. يتم حجز المبلغ فورياً لحين مراجعة الطلب.',
    withdrawBalLabel: 'المتاح للسحب',
    withdrawAmtLabel: 'مبلغ السحب (د.ع • الحد الأدنى ١٠,٠٠٠)',
    withdrawChooseMethod: 'اختر طريقة السحب',
    withdrawHolderLabel: 'اسم صاحب الحساب المستلم',
    withdrawHolderPlaceholder: 'الاسم الكامل في المحفظة أو البنك',
    withdrawAcctLabel: 'رقم الهاتف / المحفظة المستلمة',
    withdrawQrLabel: 'صورة رمز QR الخاصة بك (اختياري)',
    withdrawQrBtnText: '+ رفع رمز QR الخاص بك',
    withdrawNoteLabel: 'ملاحظة (اختياري)',
    withdrawNotePlaceholder: 'ملاحظة السحب (اختياري)',
    withdrawSubmitBtn: 'إرسال طلب السحب',
    withdrawHistoryTitle: 'سجل السحوبات',
    backBtn: '→ رجوع',
    installAdTitle: 'أضف NovaKeno للشاشة الرئيسية',
    installAdSub: 'اختصار سريع للآيفون وأندرويد',
    installAdBtn: 'تثبيت',
    installModalTitle: 'تثبيت تطبيق NovaKeno',
    installModalCopy: 'أضف NovaKeno إلى الشاشة الرئيسية بأيقونته على الآيفون أو سامسونج وأندرويد.',
    installTriggerBtn: '⊕ إضافة للشاشة الرئيسية الآن',
    installIosTitle: 'آيفون / آيباد (Safari)',
    installIosStepsHtml: '<li>اضغط على زر <b>المشاركة</b> (□↑) في سفاري.</li><li>مرر للأسفل واختر <b>إضافة إلى الصفحة الرئيسية</b>.</li><li>اضغط <b>إضافة</b> في الأعلى.</li>',
    installSamsungTitle: 'سامسونج / أندرويد (Chrome / Samsung Internet)',
    installSamsungStepsHtml: '<li>افتح قائمة المتصفح (<b>⋮</b> أو <b>≡</b>).</li><li>اختر <b>تثبيت التطبيق</b> أو <b>إضافة الصفحة إلى ← الشاشة الرئيسية</b>.</li><li>اضغط <b>تثبيت / إضافة</b>.</li>',
    adminHeading: 'لوحة الإدارة برو',
    adminSubheading: 'الاستوديو المباشر • رموز الترويج • اقتصاد اللاعبين',
    adminDurLabel: 'مدة الجولة (٣٠ – ٣٠٠ ثانية):',
    adminBoostLabel: 'مضاعف التعزيز (Boost)',
    adminSaveBtn: 'حفظ الإعدادات المباشرة',
    adminWalletReqTitle: 'طلبات الإيداع والسحب',
    adminNoWalletReq: 'لا توجد طلبات إيداع أو سحب.',
    adminApprove: 'موافقة',
    adminReject: 'رفض',
    adminPromoTitle: 'إنشاء رمز ترويجي بالدينار',
    adminPromoBtn: 'نشر رمز الترويج',
    adminPlayersTitle: 'اللاعبون',
    gamesWord: 'ألعاب',
    grant5kBtn: '+٥,٠٠٠ د.ع',
    errMaxNumbers: 'الحد الأقصى ١٠ أرقام لكل مجموعة',
    errSelectRange: 'اختر من ١ إلى ١٠ أرقام أولاً',
    errSignInFirst: 'يرجى تسجيل الدخول بحساب جوجل أولاً.',
    errProfileSyncing: 'جاري مزامنة الملف الشخصي، حاول بعد لحظة.',
    errMaintenance: 'الاستوديو في وضع الصيانة حالياً.',
    errAddSetFirst: 'أضف مجموعة أرقام واحدة على الأقل قبل الرهان.',
    errSetCountRange: 'يجب أن تحتوي كل مجموعة على ١ إلى ١٠ أرقام.',
    errStakeRange: 'الرهان يجب أن يكون بين ١,٠٠٠ و ٢٥٠,٠٠٠ د.ع.',
    errInsufficientNeed: (amt) => `الرصيد غير كافٍ (المطلوب ${amt}).`,
    errBetFailed: 'فشل إرسال الرهان',
    msgSetsLocked: (count, r) => `تم تثبيت ${count} تذكرة للجولة KN${r}!`,
    msgRoundWon: (r, amt) => `ربحت ${amt} في الجولة KN${r}!`,
    errDepositRange: 'يجب أن يكون مبلغ الإيداع ٢,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع.',
    errValidSenderAcct: 'أدخل رقم هاتف أو محفظة صحيحاً (٤ أحرف على الأقل).',
    msgDepositSent: (amt) => `تم إرسال طلب الإيداع (${amt})! الحالة: قيد الانتظار`,
    errDepositFailed: 'فشل إرسال طلب الإيداع',
    errWithdrawRange: 'يجب أن يكون مبلغ السحب ١٠,٠٠٠ – ٥,٠٠٠,٠٠٠ د.ع.',
    errInsufficientAvail: (amt) => `الرصيد غير كافٍ (المتاح: ${amt}).`,
    errValidRecipientAcct: 'أدخل رقم المحفظة أو الهاتف المستلم الصحيح.',
    msgWithdrawSent: (amt) => `تم إرسال طلب السحب (${amt})! قيد المراجعة.`,
    errWithdrawFailed: 'فشل طلب السحب',
    msgWalletResolved: (st) => `تحديث طلب المحفظة: ${st}`,
    msgAdminSaved: 'تم حفظ إعدادات الاستوديو المباشر',
    msgPromoPublished: (code, amt) => `تم نشر الرمز ${code} (${amt})!`,
    msgGranted5k: 'تمت إضافة +٥,٠٠٠ د.ع',
    statusWin: 'فوز',
    statusLost: 'خسارة',
    lockedForRound: (r) => `مثبت للجولة KN${r}`,
    drawingLockForRound: (drawR, nextR) => `سحب KN${drawR} جارٍ • الرهانات الجديدة للجولة KN${nextR}`,
    pendingSetsTitle: 'التذاكر المعلقة',
    ticketHistoryTitle: 'سجل التذاكر',
    signInUsername: 'تسجيل الدخول باسم المستخدم وكلمة المرور',
    chooseMethodFirst: 'يرجى اختيار طريقة الدفع أولاً.',
    errScreenshotReq: 'يرجى رفع صورة إيصال التحويل أولاً.',
    errTransferRefReq: 'أدخل رقم الحوالة أو الإيصال.',
    errHolderReq: 'أدخل اسم صاحب الحساب المستلم.',
    copiedLabel: 'تم النسخ!',
    copyBtn: 'نسخ',
    noMethodsAvailable: 'لا توجد طرق دفع مفعّلة بعد.',
    tileDeposit: 'الإيداع',
    tileWithdraw: 'السحب',
    tilePayments: 'طرق الدفع',
    tileUsers: 'المستخدمون',
    tileBalance: 'الرصيد',
    tileGame: 'إعدادات اللعبة',
    tilePromos: 'رموز الترويج',
    tileTelegram: 'بوت تيليجرام',
    subPayments: 'الطرق و QR',
    subBalance: 'إضافة / خصم د.ع',
    subGame: 'الوقت والمضاعف',
    subPromos: 'رصيد إضافي',
    subTelegram: 'إشعارات فورية',
    pendingWord: 'قيد الانتظار',
    accountsWord: 'حساب',
    adminDepPageTitle: 'طلبات الإيداع',
    adminWdPageTitle: 'طلبات السحب',
    adminBalancePageTitle: 'إدارة الأرصدة',
    adminGamePageTitle: 'إعدادات اللعبة المباشرة',
    adminTgTitle: 'إشعارات بوت تيليجرام',
    adminTgCopy: 'استلم إشعارات فورية في بوت تيليجرام فور إرسال أي طلب إيداع أو سحب.',
    adminTgTokenLbl: 'رمز البوت (Bot Token)',
    adminTgChatLbl: 'معرف الدردشة (Chat ID)',
    adminTgEnabledLbl: 'تفعيل الإشعارات',
    adminTgDepLbl: 'طلبات الإيداع',
    adminTgWdLbl: 'طلبات السحب',
    adminTgSaveBtn: 'حفظ إعدادات تيليجرام',
    adminTgTestBtn: 'إرسال رسالة تجريبية',
    tileNotify: 'إشعار / إعلان',
    tileNotifLogs: 'سجل الإشعارات',
    subNotify: 'للجميع أو لمستخدم محدد',
    subNotifLogs: 'الإعلانات والتنبيهات',
    adminNotifPageTitle: 'إرسال إشعار / إعلان',
    adminNotifPageCopy: 'أرسل إعلاناً أو عرضاً أو تنبيهاً لجميع المستخدمين أو لمستخدم محدد مباشرة داخل التطبيق والموقع.',
    adminNotifTargetLbl: 'الجمهور المستهدف',
    adminNotifCatLbl: 'النوع / الفئة',
    adminNotifUserLbl: 'اختر المستخدم',
    adminNotifBadgeLbl: 'شارة مميزة (اختياري)',
    adminNotifTitleLbl: 'عنوان الإشعار',
    adminNotifBodyLbl: 'نص الرسالة / الإعلان',
    adminNotifSendBtn: 'إرسال الإشعار الآن',
    adminNotifLogsTitle: 'الإشعارات وتنبيهات الحالة المرسلة',
    notifModalTitle: 'الإشعارات',
    markAllReadBtn: 'تحديد الكل كمقروء',
    notifEmpty: 'لا توجد إشعارات بعد.',
    notifAllAudience: 'جميع المستخدمين',
    notifSentSuccess: 'تم إرسال الإشعار بنجاح!',
    notifNotePrefix: 'ملاحظة:',
    notifToPrefix: 'إلى:',
    notifDeleteBtn: 'حذف',
    notifBadgeApproved: 'مقبول',
    notifBadgeRejected: 'مرفوض',
    notifBadgePending: 'قيد الانتظار',
    notifBadgeAd: 'إعلان',
    notifBadgePromo: 'عرض',
    notifBadgeNews: 'إشعار',
    notifBadgeAlert: 'تنبيه',
    notifDepApprovedTitle: 'تم قبول الإيداع',
    notifDepApprovedBody: 'تمت الموافقة على إيداعك بمبلغ {amount} ({method}) وإضافته إلى رصيدك.',
    notifDepRejectedTitle: 'تم رفض الإيداع',
    notifDepRejectedBody: 'تم رفض طلب الإيداع بمبلغ {amount} ({method}).',
    notifWdApprovedTitle: 'تم قبول السحب',
    notifWdApprovedBody: 'تمت الموافقة على طلب السحب بمبلغ {amount} ({method}) وتم تنفيذه.',
    notifWdRejectedTitle: 'تم رفض السحب',
    notifWdRejectedBody: 'تم رفض طلب السحب بمبلغ {amount} ({method}) وتم إرجاع المبلغ إلى رصيدك.',
    dashSupportTitle: 'الدعم الفني',
    dashSupportSub: 'دعم مباشر مع الأدمن ٢٤/٧',
    dashSupportCta: 'تحدث الآن',
    tileSupportOpen: 'الدعم المباشر',
    tileSupportClosed: 'المحادثات المغلقة',
    subSupportOpen: 'محادثات مفتوحة',
    subSupportClosed: 'السجل المغلق',
    adminSupportTitle: 'مكتب دعم العملاء',
    supportTabOpenLabel: 'المحادثات المفتوحة',
    supportTabClosedLabel: 'المحادثات المغلقة',
    supportEndChatBtn: 'إنهاء المحادثة',
    supportModalTitle: 'الدعم المباشر',
    supportModeLive: 'دعم مباشر',
    supportStatusOpen: 'مفتوحة',
    supportStatusClosed: 'مغلقة',
    supportInputPlaceholder: 'اكتب رسالتك لفريق الدعم المباشر...',
    supportAdminReplyPlaceholder: 'اكتب ردك للاعب...',
    supportSendBtn: 'إرسال',
    supportLiveConnectedMsg: 'أنت الآن متصل بموظف الدعم المباشر. تفضل بطرح سؤالك.',
    supportChatClosedMsg: 'تم إنهاء هذه المحادثة من قبل فريق الدعم. أرسل رسالة في أي وقت لإعادة فتحها.',
    supportUserClosedMsg: 'تم إنهاء هذه المحادثة. أرسل رسالة في أي وقت لإعادة فتحها.',
    supportSenderSupport: 'الدعم المباشر',
    supportEmptyMessages: 'أرسل رسالة للتحدث مباشرة مع فريق الدعم المباشر.',
    supportNoOpenChats: 'لا توجد محادثات دعم مفتوحة.',
    supportNoClosedChats: 'لا توجد محادثات مغلقة بعد.',
    supportSelectChatHint: 'اختر محادثة مستخدم لعرض الرسائل والرد.',
    statusCancelled: 'ملغي',
    cancelBetBtn: 'إلغاء',
    cancelLockedHint: 'مغلق (٥ث)',
    cancelRefundSuccess: (amt) => `تم إلغاء التذكرة وإرجاع ${amt}!`
  }
};

const LANG_MANUAL_KEY = 'novakeno_lang_manual';
const GEO_LANG_CACHE_KEY = 'novakeno_geo_lang_v1';
const GEO_LANG_TS_KEY = 'novakeno_geo_lang_ts_v1';
const GEO_LANG_TTL_MS = 24 * 60 * 60 * 1000;
const ARAB_COUNTRY_CODES = new Set([
  'AE', 'BH', 'DJ', 'DZ', 'EG', 'IQ', 'JO', 'KM', 'KW', 'LB', 'LY',
  'MA', 'MR', 'OM', 'PS', 'QA', 'SA', 'SD', 'SO', 'SY', 'TN', 'YE'
]);
const ARAB_TZ_RE = /Baghdad|Riyadh|Dubai|Amman|Kuwait|Qatar|Bahrain|Muscat|Beirut|Damascus|Gaza|Hebron|Aden|Cairo|Tripoli|Tunis|Algiers|Casablanca|Khartoum|Nouakchott|Mogadishu|Djibouti|Comoro/i;
const BADINI_REGION_HINTS = ['duhok', 'dohuk', 'dahuk', 'zakho', 'amedi', 'amadiyah', 'akre', 'aqrah', 'sumel', 'semel', 'shekhan', 'bardarash', 'دهۆک', 'دهوك', 'زاخۆ', 'زاخو'];
const SORANI_REGION_HINTS = ['erbil', 'hawler', 'arbil', 'irbil', 'sulaymaniyah', 'sulaimaniyah', 'sulaimani', 'slemani', 'halabja', 'koya', 'soran', 'ranya', 'chamchamal', 'kalar', 'darbandikhan', 'raparin', 'penjwen', 'kirkuk', 'kurdistan', 'krg', 'هەولێر', 'اربيل', 'أربيل', 'سلێمانی', 'السليمانية', 'هەڵەبجە', 'کەرکووک', 'كركوك', 'کوردستان'];

function mapBrowserLocaleTag(rawTag) {
  const tag = String(rawTag || '').trim().toLowerCase();
  if (!tag) return null;
  if (tag.startsWith('kmr') || tag.startsWith('sdh') || tag.startsWith('ku-latn')) return 'kmr';
  if (tag.startsWith('ckb') || tag.startsWith('ku')) return 'ckb';
  if (tag.startsWith('ar')) return 'ar';
  if (tag.startsWith('en')) return 'en';
  return null;
}

function resolveRegionLang(countryCode, region, city, timezone) {
  const text = `${region || ''} ${city || ''}`.toLowerCase();
  if (BADINI_REGION_HINTS.some((h) => text.includes(h))) return 'kmr';
  if (SORANI_REGION_HINTS.some((h) => text.includes(h))) return 'ckb';
  if (ARAB_COUNTRY_CODES.has(String(countryCode || '').toUpperCase())) return 'ar';
  if (ARAB_TZ_RE.test(String(timezone || ''))) return 'ar';
  return null;
}

function getPrimaryBrowserLang() {
  const langs = (Array.isArray(navigator.languages) && navigator.languages.length)
    ? navigator.languages
    : [navigator.language || ''];
  return mapBrowserLocaleTag(langs[0]);
}

function detectDefaultWebLang() {
  try {
    const isManual = localStorage.getItem(LANG_MANUAL_KEY) === '1';
    const saved = localStorage.getItem('novakeno_lang');
    if (isManual && saved && I18N[saved]) return saved;

    const cachedGeo = localStorage.getItem(GEO_LANG_CACHE_KEY);
    const primary = getPrimaryBrowserLang();
    if (primary === 'kmr' || primary === 'ckb') return primary;
    if (cachedGeo === 'kmr' || cachedGeo === 'ckb') return cachedGeo;
    if (primary === 'ar' || primary === 'en') return primary;

    const langs = Array.isArray(navigator.languages) ? navigator.languages : [];
    for (let i = 1; i < langs.length; i++) {
      const m = mapBrowserLocaleTag(langs[i]);
      if (m) return m;
    }
    if (cachedGeo === 'ar') return 'ar';
    const tz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (_) { return ''; } })();
    if (ARAB_TZ_RE.test(tz)) return 'ar';
    return (saved && I18N[saved]) ? saved : 'en';
  } catch (_) {
    return 'en';
  }
}

let currentLang = detectDefaultWebLang();

let currentTheme = (() => {
  try {
    const saved = localStorage.getItem('novakeno_theme');
    return saved === 'light' ? 'light' : 'dark';
  } catch (_) {
    return 'dark';
  }
})();

function updateChromeThemeState() {
  const isLight = currentTheme === 'light';
  const onAuth = !state.user;
  document.documentElement.classList.toggle('light-mode', isLight);
  document.body.classList.toggle('light-mode', isLight);
  document.documentElement.classList.toggle('auth-active', onAuth);
  document.body.classList.toggle('auth-active', onAuth);
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute(
      'content',
      isLight ? (onAuth ? '#EEF3FF' : '#F5F5F7') : (onAuth ? '#0B1026' : '#090A0D')
    );
  }
}

function applyTheme(theme) {
  currentTheme = theme === 'light' ? 'light' : 'dark';
  updateChromeThemeState();
  try { localStorage.setItem('novakeno_theme', currentTheme); } catch (_) {}

  const t = I18N[currentLang] || I18N.en;
  const iconChar = currentTheme === 'dark' ? '☀' : '☾';
  const targetLabel = currentTheme === 'dark' ? t.lightLabel : t.darkLabel;

  const iconEl = document.getElementById('theme-toggle-icon');
  const labelEl = document.getElementById('theme-toggle-label');
  if (iconEl) iconEl.textContent = iconChar;
  if (labelEl) labelEl.textContent = targetLabel;

  const dIcon = document.getElementById('dash-theme-icon');
  const dLabel = document.getElementById('dash-theme-label');
  if (dIcon) dIcon.textContent = iconChar;
  if (dLabel) dLabel.textContent = targetLabel;

  const drIcon = document.getElementById('drawer-theme-icon');
  const drLabel = document.getElementById('drawer-theme-label');
  if (drIcon) drIcon.textContent = iconChar;
  if (drLabel) drLabel.textContent = targetLabel;
}

function betTypeLabel(type, t) {
  if (type === 'ALL_IN') return t.betAllIn;
  if (type === 'NONE_IN') return t.betNoneIn;
  return t.betSystem;
}

function statusLabel(st, t) {
  const s = (st || 'PENDING').toUpperCase();
  if (s === 'APPROVED') return t.statusApproved;
  if (s === 'REJECTED') return t.statusRejected;
  if (s === 'WIN') return t.statusWin || 'WIN';
  if (s === 'LOST') return t.statusLost || 'LOST';
  if (s === 'CANCELLED') return t.statusCancelled || 'CANCELLED';
  return t.statusPending;
}

const MAINT_COPY = {
  en: {
    badge: 'UNDER MAINTENANCE',
    fullTitle: 'Site & App Under Maintenance',
    fullMessage: 'We are currently updating and improving NovaKeno. Please wait — we will be back online shortly.',
    depositTitle: 'Deposits Under Maintenance',
    depositMessage: 'The deposit service is temporarily under maintenance. Please wait and try again shortly.',
    withdrawTitle: 'Withdrawals Under Maintenance',
    withdrawMessage: 'The withdrawal service is temporarily under maintenance. Please wait and try again shortly.',
    kenoTitle: 'Live Keno Under Maintenance',
    kenoMessage: 'Live Keno is temporarily under maintenance. Please wait — rounds will resume shortly.',
    waitLabel: 'Please wait...',
    adminAccessBtn: 'Pro Admin Access',
    signOutBtn: 'Sign Out',
    nonAdminNote: 'Access is currently restricted to Pro Admin only during maintenance.',
    proBannerFull: 'Full Maintenance is ON — visible & editable only by Pro Admin',
    proBannerPartial: 'Module Maintenance is ON — visible only to Pro Admin',
    turnOffBtn: 'Turn OFF',
    adminOverridePill: 'Maintenance ON (visible only to Pro Admin)',
    adminCardTitle: 'Maintenance Mode Controls',
    adminCardDesc: 'Pro Admin only. When ON, only you can view and use the site & app — nobody else.',
    liveBadge: 'LIVE',
    maintBadge: 'MAINTENANCE',
    fullLabel: 'Full Site & App Maintenance',
    fullSub: 'Locks all screens for users & normal admins',
    depLabel: 'Deposit Maintenance',
    depSub: 'Locks deposit screen & submissions',
    wdLabel: 'Withdraw Maintenance',
    wdSub: 'Locks withdrawal screen & submissions',
    kenoLabel: 'Live Keno Maintenance',
    kenoSub: 'Locks Live Keno arena & betting',
    noteLabel: 'Optional Custom Message',
    notePlaceholder: 'e.g. Updating servers, back in 15 minutes...',
    applyBtn: 'Apply Maintenance Status',
    savedOn: 'Maintenance mode enabled — only Pro Admin has access.',
    savedOff: 'Maintenance mode turned OFF — site & app are live.'
  },
  kmr: {
    badge: 'د دۆخێ چاککرنێدایە',
    fullTitle: 'سایت و ئەپ کار لسەر دهێتە کرن',
    fullMessage: 'سایت و ئەپ نوکە کار لسەر دهێتە کرن و چاککرن. هیڤیە چاڤەرێ بە — دێ ب زوترین دەم ڤەگەڕین.',
    depositTitle: 'پارە دانان کار لسەر دهێتە کرن',
    depositMessage: 'بەشێ پارە دانانێ نوکە د دۆخێ چاککرنێدایە. هیڤیە چاڤەرێ بە و پاشی دوبارە هەول بدە.',
    withdrawTitle: 'پارە راکێشان کار لسەر دهێتە کرن',
    withdrawMessage: 'بەشێ پارە راکێشانێ نوکە د دۆخێ چاککرنێدایە. هیڤیە چاڤەرێ بە و پاشی دوبارە هەول بدە.',
    kenoTitle: 'یاریا لایف کینو د دۆخێ چاککرنێدایە',
    kenoMessage: 'یاریا لایف کینو نوکە د دۆخێ چاککرنێدایە. هیڤیە چاڤەرێ بە — دێ ب زوترین دەم ڤەبیت.',
    waitLabel: 'هیڤیە چاڤەرێ بە...',
    adminAccessBtn: 'چوونە ژوور یا ئەدمین پرو',
    signOutBtn: 'دەرکەفتن',
    nonAdminNote: 'ل دەمێ چاککرنێدا بەس ئەدمین پرو دشێت بچیتە د ناف سایت و ئەپی دا.',
    proBannerFull: 'مەینتێنەنس چالاکە — بەس ئەدمین پرو دشێت ببینیت و دەستکاریێ بکەت',
    proBannerPartial: 'چاککرنا بەشەکی چالاکە — بەس ئەدمین پرو دشێت ببینیت',
    turnOffBtn: 'گرتن (OFF)',
    adminOverridePill: 'چاککرن چالاکە (بەس بو ئەدمین پرو دیارە)',
    adminCardTitle: 'کونترۆلا مەینتێنەنسێ (چاککرن)',
    adminCardDesc: 'بەس بو ئەدمین پرو. دەمێ چالاک بیت کەسێ دی نەشێت ببینیت و دەستکاریێ بکەت.',
    liveBadge: 'ڤەکریە',
    maintBadge: 'چاککرن',
    fullLabel: 'مەینتێنەنس بو هەمی سایت و ئەپی',
    fullSub: 'هەمی سکرینان بو یوسەر و ئەدمینێ نورمال دگریت',
    depLabel: 'چاککرنا پارە دانانێ',
    depSub: 'سکرینا پارە دانانێ و ناردنێ دگریت',
    wdLabel: 'چاککرنا پارە راکێشانێ',
    wdSub: 'سکرینا راکێشانێ و ناردنێ دگریت',
    kenoLabel: 'چاککرنا یاریا لایف کینو',
    kenoSub: 'یاریا لایف کینو و کرینا سێتان دگریت',
    noteLabel: 'نامەیا تایبەت (ئارەزومەندانە)',
    notePlaceholder: 'نموونە: دێ پشتی ١٥ دەقان ڤەگەڕین...',
    applyBtn: 'جێبەجێکرنا دۆخێ چاککرنێ',
    savedOn: 'دۆخێ چاککرنێ چالاک بوو — بەس ئەدمین پرو دشێت ببینیت.',
    savedOff: 'دۆخێ چاککرنێ هاتە گرتن — سایت و ئەپ ڤەبوون.'
  },
  ckb: {
    badge: 'لەژێر چاککردنەوەدایە',
    fullTitle: 'سایت و ئەپ کار لەسەر دەکرێت',
    fullMessage: 'سایت و ئەپ لە ئێستادا لەژێر چاککردنەوە و پەرەپێدانن. تکایە چاوەڕێ بە — بە زووترین کات دەگەڕێینەوە.',
    depositTitle: 'دانانی پارە کار لەسەر دەکرێت',
    depositMessage: 'بەشی دانانی پارە لە ئێستادا لەژێر چاککردنەوەدایە. تکایە چاوەڕێ بە و دواتر دووبارە هەوڵبدەرەوە.',
    withdrawTitle: 'ڕاکێشانی پارە کار لەسەر دەکرێت',
    withdrawMessage: 'بەشی ڕاکێشانی پارە لە ئێستادا لەژێر چاککردنەوەدایە. تکایە چاوەڕێ بە و دواتر دووبارە هەوڵبدەرەوە.',
    kenoTitle: 'یاری لایڤ کینۆ لەژێر چاککردنەوەدایە',
    kenoMessage: 'یاری لایڤ کینۆ لە ئێستادا لەژێر چاککردنەوەدایە. تکایە چاوەڕێ بە — بە زووترین کات دەکرێتەوە.',
    waitLabel: 'تکایە چاوەڕێ بە...',
    adminAccessBtn: 'چوونەژوورەوەی ئەدمین پرۆ',
    signOutBtn: 'چوونەدەرەوە',
    nonAdminNote: 'لە کاتی چاککردنەوەدا تەنها ئەدمین پرۆ دەتوانێت بچێتە ناو سایت و ئەپ.',
    proBannerFull: 'دۆخی چاککردنەوە چالاکە — تەنها ئەدمین پرۆ دەتوانێت بیبینێت',
    proBannerPartial: 'چاککردنەوەی بەشەکان چالاکە — تەنها ئەدمین پرۆ دەتوانێت بیبینێت',
    turnOffBtn: 'داخستن (OFF)',
    adminOverridePill: 'چاککردنەوە چالاکە (تەنها بۆ ئەدمین پرۆ دیارە)',
    adminCardTitle: 'کۆنتڕۆڵی چاککردنەوە',
    adminCardDesc: 'تەنها بۆ ئەدمین پرۆ. کاتێک چالاک بێت تەنها تۆ سایت و ئەپ دەبینیت.',
    liveBadge: 'کراوەیە',
    maintBadge: 'چاککردنەوە',
    fullLabel: 'چاککردنەوەی تەواوی سایت و ئەپ',
    fullSub: 'هەموو شاشەکان بۆ بەکارهێنەر و ئەدمینی ئاسایی دادەخات',
    depLabel: 'چاککردنەوەی دانانی پارە',
    depSub: 'شاشەی دانانی پارە دادەخات',
    wdLabel: 'چاککردنەوەی ڕاکێشانی پارە',
    wdSub: 'شاشەی ڕاکێشانی پارە دادەخات',
    kenoLabel: 'چاککردنەوەی لایڤ کینۆ',
    kenoSub: 'شاشەی یاری لایڤ کینۆ و گرەوکردن دادەخات',
    noteLabel: 'پەیامی تایبەت (ئارەزوومەندانە)',
    notePlaceholder: 'نموونە: دوای ١٥ خولەکی تر دەگەڕێینەوە...',
    applyBtn: 'جێبەجێکردنی دۆخی چاککردنەوە',
    savedOn: 'دۆخی چاککردنەوە چالاک کرا — تەنها ئەدمین پرۆ دەیبینێت.',
    savedOff: 'دۆخی چاککردنەوە داخرا — سایت و ئەپ کرانەوە.'
  },
  ar: {
    badge: 'تحت الصيانة',
    fullTitle: 'الموقع والتطبيق قيد الصيانة',
    fullMessage: 'نعمل حالياً على تحديث وتطوير الموقع والتطبيق. يرجى الانتظار — سنعود إليكم في أقرب وقت.',
    depositTitle: 'الإيداع قيد الصيانة',
    depositMessage: 'خدمة الإيداع متوقفة مؤقتاً للصيانة. يرجى الانتظار والمحاولة لاحقاً.',
    withdrawTitle: 'السحب قيد الصيانة',
    withdrawMessage: 'خدمة السحب متوقفة مؤقتاً للصيانة. يرجى الانتظار والمحاولة لاحقاً.',
    kenoTitle: 'كينو المباشر قيد الصيانة',
    kenoMessage: 'لعبة كينو المباشر متوقفة مؤقتاً للصيانة. يرجى الانتظار — سنعود قريباً.',
    waitLabel: 'يرجى الانتظار...',
    adminAccessBtn: 'دخول الأدمن برو',
    signOutBtn: 'تسجيل الخروج',
    nonAdminNote: 'الوصول مقتصر حالياً على الأدمن برو فقط أثناء الصيانة.',
    proBannerFull: 'وضع الصيانة مفعّل — مرئي ومتاح للأدمن برو فقط',
    proBannerPartial: 'صيانة أحد الأقسام مفعّلة — مرئية للأدمن برو فقط',
    turnOffBtn: 'إيقاف (OFF)',
    adminOverridePill: 'الصيانة مفعّلة (مرئي للأدمن برو فقط)',
    adminCardTitle: 'إعدادات وضع الصيانة',
    adminCardDesc: 'للأدمن برو فقط. عند التفعيل لا يرى الموقع والتطبيق إلا أنت فقط.',
    liveBadge: 'متاح',
    maintBadge: 'صيانة',
    fullLabel: 'صيانة كاملة للموقع والتطبيق',
    fullSub: 'يخفي جميع الشاشات عن المستخدمين والأدمن العادي',
    depLabel: 'صيانة الإيداع',
    depSub: 'يغلق صفحة الإيداع وإرسال الطلبات',
    wdLabel: 'صيانة السحب',
    wdSub: 'يغلق صفحة السحب وإرسال الطلبات',
    kenoLabel: 'صيانة كينو المباشر',
    kenoSub: 'يغلق شاشة لعبة كينو المباشر والمراهنة',
    noteLabel: 'رسالة مخصصة (اختياري)',
    notePlaceholder: 'مثال: نعود خلال 15 دقيقة...',
    applyBtn: 'تطبيق حالة الصيانة',
    savedOn: 'تم تفعيل وضع الصيانة — متاح للأدمن برو فقط.',
    savedOff: 'تم إيقاف وضع الصيانة — الموقع والتطبيق متاحان للجميع.'
  }
};

function getMaintCopy() {
  return MAINT_COPY[currentLang] || MAINT_COPY.en;
}

function renderMaintenanceUi() {
  const c = getCfg();
  const mc = getMaintCopy();
  const isPro = Boolean(state.isProAdmin);
  const fullOn = Boolean(c.maintenanceMode);
  const depOn = Boolean(c.depositMaintenance);
  const wdOn = Boolean(c.withdrawMaintenance);
  const kenoOn = Boolean(c.kenoMaintenance);
  const note = String(c.maintenanceNote || '').trim();
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };

  // Language pills inside overlay
  document.querySelectorAll('[data-maint-lang]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.maintLang === currentLang);
  });

  // Full-screen overlay: blocks EVERYONE except Pro Admin
  const lockAll = fullOn && !isPro;
  const overlay = document.getElementById('maintenance-overlay');
  const authView = document.getElementById('auth-view');
  const shellView = document.getElementById('shell-view');
  if (overlay) {
    overlay.classList.toggle('hidden', !lockAll);
    overlay.classList.toggle('maint-is-open', lockAll);
    overlay.style.display = lockAll ? 'flex' : 'none';
    overlay.dir = (I18N[currentLang] || I18N.en).dir;
  }
  if (authView) authView.style.visibility = lockAll ? 'hidden' : '';
  if (shellView) shellView.style.visibility = lockAll ? 'hidden' : '';
  if (lockAll) {
    try { kenoAudio.setArenaActive(false); } catch (_) {}
  }

  setText('maint-badge', mc.badge);
  setText('maint-title', mc.fullTitle);
  setText('maint-message', mc.fullMessage);
  setText('maint-wait-label', mc.waitLabel);
  setText('maint-admin-signin-label', mc.adminAccessBtn);

  const noteBox = document.getElementById('maint-note-box');
  if (noteBox) {
    noteBox.textContent = note;
    noteBox.classList.toggle('hidden', !note);
  }

  const adminSignInBtn = document.getElementById('btn-maint-admin-signin');
  const signOutBtn = document.getElementById('btn-maint-signout');
  const signedInNote = document.getElementById('maint-signed-in-note');
  if (state.user && !isPro) {
    adminSignInBtn?.classList.add('hidden');
    signOutBtn?.classList.remove('hidden');
    if (signOutBtn) signOutBtn.textContent = mc.signOutBtn;
    if (signedInNote) {
      signedInNote.textContent = mc.nonAdminNote;
      signedInNote.classList.remove('hidden');
    }
  } else {
    adminSignInBtn?.classList.remove('hidden');
    signOutBtn?.classList.add('hidden');
    signedInNote?.classList.add('hidden');
  }

  // Pro Admin thin amber reminder banner
  const proBanner = document.getElementById('pro-admin-maint-banner');
  const anyMaint = fullOn || depOn || wdOn || kenoOn;
  if (proBanner) {
    const showProBanner = Boolean(isPro && anyMaint);
    proBanner.classList.toggle('hidden', !showProBanner);
    proBanner.classList.toggle('maint-is-open', showProBanner);
    proBanner.style.display = showProBanner ? 'flex' : 'none';
    setText('pro-maint-banner-text', fullOn ? mc.proBannerFull : mc.proBannerPartial);
    setText('btn-pro-maint-turn-off', mc.turnOffBtn);
  }

  // Inline Live Keno Maintenance card
  const kenoLock = kenoOn && !isPro;
  document.getElementById('keno-maint-card')?.classList.toggle('hidden', !kenoLock);
  document.getElementById('keno-arena-content')?.classList.toggle('hidden', kenoLock);
  document.getElementById('keno-admin-maint-pill')?.classList.toggle('hidden', !(kenoOn && isPro));
  setText('keno-admin-maint-pill', mc.adminOverridePill);
  setText('keno-maint-badge', mc.badge);
  setText('keno-maint-title', mc.kenoTitle);
  setText('keno-maint-message', mc.kenoMessage);
  const kenoNote = document.getElementById('keno-maint-note');
  if (kenoNote) { kenoNote.textContent = note; kenoNote.classList.toggle('hidden', !note); }
  if (kenoLock) {
    try { kenoAudio.setArenaActive(false); } catch (_) {}
  }

  // Inline Deposit Maintenance card
  const depLock = depOn && !isPro;
  document.getElementById('deposit-maint-card')?.classList.toggle('hidden', !depLock);
  document.getElementById('deposit-form-card')?.classList.toggle('hidden', depLock);
  document.getElementById('deposit-admin-maint-pill')?.classList.toggle('hidden', !(depOn && isPro));
  setText('deposit-admin-maint-pill', mc.adminOverridePill);
  setText('deposit-maint-badge', mc.badge);
  setText('deposit-maint-title', mc.depositTitle);
  setText('deposit-maint-message', mc.depositMessage);
  const depNote = document.getElementById('deposit-maint-note');
  if (depNote) { depNote.textContent = note; depNote.classList.toggle('hidden', !note); }

  // Inline Withdraw Maintenance card
  const wdLock = wdOn && !isPro;
  document.getElementById('withdraw-maint-card')?.classList.toggle('hidden', !wdLock);
  document.getElementById('withdraw-form-card')?.classList.toggle('hidden', wdLock);
  document.getElementById('withdraw-admin-maint-pill')?.classList.toggle('hidden', !(wdOn && isPro));
  setText('withdraw-admin-maint-pill', mc.adminOverridePill);
  setText('withdraw-maint-badge', mc.badge);
  setText('withdraw-maint-title', mc.withdrawTitle);
  setText('withdraw-maint-message', mc.withdrawMessage);
  const wdNote = document.getElementById('withdraw-maint-note');
  if (wdNote) { wdNote.textContent = note; wdNote.classList.toggle('hidden', !note); }

  // Pro Admin Maintenance Control Card labels & live badge
  setText('admin-maint-card-title', mc.adminCardTitle);
  setText('admin-maint-card-desc', mc.adminCardDesc);
  setText('admin-lbl-maint-full', mc.fullLabel);
  setText('admin-sub-maint-full', mc.fullSub);
  setText('admin-lbl-maint-deposit', mc.depLabel);
  setText('admin-sub-maint-deposit', mc.depSub);
  setText('admin-lbl-maint-withdraw', mc.wdLabel);
  setText('admin-sub-maint-withdraw', mc.wdSub);
  setText('admin-lbl-maint-keno', mc.kenoLabel);
  setText('admin-sub-maint-keno', mc.kenoSub);
  setText('admin-lbl-maint-note', mc.noteLabel);
  const noteInput = document.getElementById('cfg-maint-note');
  if (noteInput) noteInput.placeholder = mc.notePlaceholder;
  setText('btn-admin-save-maint', mc.applyBtn);
  const liveBadge = document.getElementById('admin-maint-live-badge');
  if (liveBadge) {
    liveBadge.textContent = anyMaint ? mc.maintBadge : mc.liveBadge;
    liveBadge.className = `maint-chip ${anyMaint ? 'on' : 'off'}`;
  }
}

async function saveMaintenanceSettings({ maintenanceMode, depositMaintenance, withdrawMaintenance, kenoMaintenance, maintenanceNote }) {
  if (!state.isProAdmin || !state.user) return;
  const mc = getMaintCopy();
  const cur = getCfg();
  const btn = document.getElementById('btn-admin-save-maint');
  const fb = document.getElementById('admin-maint-feedback');
  const showMaintFb = (msg, isErr) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.classList.toggle('error', Boolean(isErr));
    fb.classList.remove('hidden');
  };

  const payload = {
    maintenanceMode: Boolean(maintenanceMode),
    depositMaintenance: Boolean(depositMaintenance),
    withdrawMaintenance: Boolean(withdrawMaintenance),
    kenoMaintenance: Boolean(kenoMaintenance),
    maintenanceNote: String(maintenanceNote ?? cur.maintenanceNote ?? '').trim().slice(0, 240),
    updatedByUid: state.user.uid
  };

  if (btn) btn.disabled = true;
  if (fb) fb.classList.add('hidden');
  try {
    const savedCfg = await adminSetMaintenanceControlsRpc(payload);
    state.config = savedCfg || normalizeGameConfig({ ...cur, ...payload });
    populateAdminConfigInputs();
    renderMaintenanceUi();
    const anyOn = Boolean(
      state.config.maintenanceMode ||
      state.config.depositMaintenance ||
      state.config.withdrawMaintenance ||
      state.config.kenoMaintenance
    );
    const doneMsg = anyOn ? mc.savedOn : mc.savedOff;
    showMaintFb(doneMsg, false);
    setBanner(doneMsg, false);
  } catch (err) {
    const errMsg = formatFriendlyError(err, 'save');
    showMaintFb(errMsg, true);
    setBanner(errMsg, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

// --- APP-WIDE CONFIGURABLE SUPPORT BUTTON CONSTANTS (hoisted before subscribeConfigOnce to avoid TDZ) ---
const SUPPORT_CHANNEL_LS_KEY = 'novakeno_support_channel_v1';
const GOOGLE_LOGIN_LS_KEY = 'novakeno_google_login_enabled_v1';
const HIDE_SB_NAV_KEY = 'novakeno_hide_sportsbook_nav_v1';

function isWalletTelegramEnabled() {
  const sc = state.config?.supportChannel || readSupportChannelCache();
  if (sc && typeof sc.walletTelegramEnabled === 'boolean') return sc.walletTelegramEnabled;
  return true;
}

function syncWalletTelegramAdminToggleUi() {
  const enabled = isWalletTelegramEnabled();
  const chk = document.getElementById('cfg-wallet-tg-enabled');
  if (chk && document.activeElement !== chk) chk.checked = enabled;
  const badge = document.getElementById('admin-wallet-tg-badge');
  if (badge) {
    const visText = {
      en: enabled ? 'VISIBLE' : 'HIDDEN',
      kmr: enabled ? 'دیارە' : 'ڤەشارتییە',
      ckb: enabled ? 'دیارە' : 'شاراوەیە',
      ar: enabled ? 'ظاهر' : 'مخفي'
    }[currentLang] || (enabled ? 'VISIBLE' : 'HIDDEN');
    badge.textContent = visText;
    badge.classList.toggle('on', !enabled);
    badge.classList.toggle('off', enabled);
  }
  const copy = {
    en: {
      title: 'Telegram Button on Deposit & Withdraw',
      sub: 'Hide or show the Telegram button on Deposit and Withdraw pages'
    },
    kmr: {
      title: 'بوتونێ تیلیگرام ل دیپۆست و وێدراو',
      sub: 'ڤەشارتن یان دیارکرنا بوتونێ تیلیگرام ل پەیچێن دیپۆست و وێدراو بتنێ'
    },
    ckb: {
      title: 'دوگمەی تێلێگرام لە دیپۆست و وێدراو',
      sub: 'شاردنەوە یان پیشاندانی دوگمەی تێلێگرام لە پەڕەکانی دیپۆست و وێدراو تەنها'
    },
    ar: {
      title: 'زر تيليجرام في الإيداع والسحب',
      sub: 'إخفاء أو إظهار زر تيليجرام في صفحتي الإيداع والسحب فقط'
    }
  }[currentLang] || null;
  if (copy) {
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('admin-lbl-wallet-tg', copy.title);
    setT('admin-sub-wallet-tg', copy.sub);
  }
}

function isGoogleLoginEnabled() {
  if (!state._cfgHydrated) {
    try {
      const flag = localStorage.getItem(GOOGLE_LOGIN_LS_KEY);
      if (flag === '0') return false;
      if (flag === '1') return true;
    } catch (_) {}
  }
  const sc = state.config?.supportChannel;
  if (sc && typeof sc.googleLoginEnabled === 'boolean') return sc.googleLoginEnabled;
  return true;
}

function applyGoogleLoginVisibilityUi() {
  const enabled = isGoogleLoginEnabled();
  try {
    document.documentElement.classList.toggle('google-login-hidden', !enabled);
    localStorage.setItem(GOOGLE_LOGIN_LS_KEY, enabled ? '1' : '0');
  } catch (_) {}
  const btn = document.getElementById('btn-google-signin');
  const btnSu = document.getElementById('btn-google-signup');
  const div = document.querySelector('#auth-signin-modal .auth-or-divider');
  if (btn) btn.classList.toggle('hidden', !enabled);
  if (btnSu) btnSu.classList.toggle('hidden', !enabled);
  if (div) div.classList.toggle('hidden', !enabled);
  syncGoogleLoginAdminToggleUi();
}

function syncGoogleLoginAdminToggleUi() {
  const enabled = isGoogleLoginEnabled();
  const chk = document.getElementById('cfg-google-login-enabled');
  if (chk && document.activeElement !== chk) chk.checked = enabled;
  const badge = document.getElementById('admin-google-login-badge');
  if (badge) {
    const visText = {
      en: enabled ? 'VISIBLE' : 'HIDDEN',
      kmr: enabled ? 'دیارە' : 'ڤەشارتییە',
      ckb: enabled ? 'دیارە' : 'شاراوەیە',
      ar: enabled ? 'ظاهر' : 'مخفي'
    }[currentLang] || (enabled ? 'VISIBLE' : 'HIDDEN');
    badge.textContent = visText;
    badge.classList.toggle('on', !enabled);
    badge.classList.toggle('off', enabled);
  }
  const copy = {
    en: {
      title: 'Visibility, Sportsbook & Casino Controls',
      desc: 'Hide or show Google Sign-In, Sportsbook, and Casino across the entire app from one place.',
      glTitle: 'Google Sign-In Button',
      glSub: 'Show or completely hide Google Login for all users',
      testOtp: 'Test 6-Digit OTP Verification Screen'
    },
    kmr: {
      title: 'کۆنترۆلا دیارکرن، سپۆرتبووک و کاسینۆ',
      desc: 'بوتونێ Google، سپۆرتبووک و کاسینۆ ل سەر هەمی سایتی ل ڤێرێ ڤەشێرە یان دیار بکە.',
      glTitle: 'بوتونێ چوونا ژوور ب Google',
      glSub: 'دیارکرن یان ڤەشارتنا تەمام یا چوونا ژوور ب Google بو هەمی بکارئینەران',
      testOtp: 'تاقیکرنا پەیچێ کۆدێ ٦ ژمارەی (OTP Test)'
    },
    ckb: {
      title: 'کۆنترۆڵی پیشاندان، سپۆرتبووک و کاسینۆ',
      desc: 'دوگمەی Google، سپۆرتبووک و کاسینۆ لە تەواوی سایتەکە لێرە بشارەوە یان پیشانی بدە.',
      glTitle: 'دوگمەی چوونەژوورەوە بە Google',
      glSub: 'پیشاندان یان شاردنەوەی تەواوی چوونەژوورەوە بە Google بۆ هەموو بەکارهێنەران',
      testOtp: 'تاقیکردنەوەی پەڕەی کۆدی ٦ ژمارەیی (OTP Test)'
    },
    ar: {
      title: 'التحكم بالإظهار وسبورت بوك والكازينو',
      desc: 'إخفاء أو إظهار زر جوجل وسبورت بوك والكازينو في كامل الموقع من مكان واحد.',
      glTitle: 'زر تسجيل الدخول عبر Google',
      glSub: 'إظهار أو إخفاء تسجيل الدخول عبر جوجل بالكامل لجميع المستخدمين',
      testOtp: 'تجربة شاشة رمز التحقق (6 أرقام)'
    }
  }[currentLang] || null;
  if (copy) {
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('admin-vis-card-title', copy.title);
    setT('admin-vis-card-desc', copy.desc);
    setT('admin-lbl-google-login', copy.glTitle);
    setT('admin-sub-google-login', copy.glSub);
    setT('btn-admin-test-otp-modal', copy.testOtp);
  }
  syncWalletTelegramAdminToggleUi();
}

const SUPPORT_PRESET_SVGS = {
  telegram: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.18-4.94-4.37-.14-.19-1.18-1.57-1.18-2.99 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.77-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.82 2 .89 2.14.07.14.12.31.02.5-.1.19-.15.31-.29.48-.15.17-.31.38-.44.51-.15.14-.3.3-.13.59.17.29.75 1.24 1.61 2.01 1.11.99 2.04 1.29 2.33 1.44.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.08.12.08.7-.16 1.38z"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.413c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.235 2.686.235v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>',
  messenger: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M12 2C6.48 2 2 6.14 2 11.24c0 2.91 1.44 5.5 3.7 7.19V22l3.38-1.86c.92.25 1.9.39 2.92.39 5.52 0 10-4.14 10-9.24S17.52 2 12 2zm1.07 12.44l-2.55-2.72-4.97 2.72 5.47-5.81 2.61 2.72 4.91-2.72-5.47 5.81z"/></svg>',
  viber: '<svg viewBox="0 0 24 24" width="17" height="17" fill="currentColor"><path d="M18.9 5.2C17.1 3.5 14.6 2.8 11.9 2.8c-5.4 0-9 3.6-9 8.7 0 2.5.9 4.7 2.6 6.2V21l3.2-1.8c1 .3 2.1.4 3.2.4 5.4 0 9-3.5 9-8.5 0-2.3-.8-4.4-2-5.9zm-3.2 10.6c-.4.4-1.2.6-1.8.3-2.5-1.1-4.5-3.1-5.6-5.6-.3-.6-.1-1.4.3-1.8l.9-.8c.3-.3.7-.2.9.1l1.1 1.6c.2.3.1.7-.2.9l-.6.5c.6 1.2 1.6 2.2 2.8 2.8l.5-.6c.2-.3.6-.4.9-.2l1.6 1.1c.3.2.4.6.1.9l-.9.8z"/></svg>',
  phone: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>',
  headset: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
  custom: '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>'
};

const SUPPORT_PRESET_LABELS = {
  telegram:  { en: 'Telegram Support',  kmr: 'پشتەڤانیا تیلیگرام',  ckb: 'پشتگیری تێلێگرام',  ar: 'دعم تيليجرام' },
  whatsapp:  { en: 'WhatsApp Support',  kmr: 'پشتەڤانیا واتسئاپ',   ckb: 'پشتگیری واتسئاپ',   ar: 'دعم واتساب' },
  instagram: { en: 'Instagram Support', kmr: 'پشتەڤانیا ئینستاگرام', ckb: 'پشتگیری ئینستاگرام', ar: 'دعم إنستغرام' },
  facebook:  { en: 'Facebook Support',  kmr: 'پشتەڤانیا فەیسبووک',  ckb: 'پشتگیری فەیسبووک',  ar: 'دعم فيسبوك' },
  messenger: { en: 'Messenger Support', kmr: 'پشتەڤانیا مەسنجەر',   ckb: 'پشتگیری مەسنجەر',   ar: 'دعم ماسنجر' },
  viber:     { en: 'Viber Support',     kmr: 'پشتەڤانیا ڤایبەر',    ckb: 'پشتگیری ڤایبەر',    ar: 'دعم فايبر' },
  phone:     { en: 'Call Support',      kmr: 'پەیوەندیا پشتەڤانیێ', ckb: 'پەیوەندی پشتگیری',  ar: 'اتصل بالدعم' },
  headset:   { en: 'Live Support',      kmr: 'پشتەڤانیا ڕاستەوخۆ',  ckb: 'پشتگیری ڕاستەوخۆ',  ar: 'الدعم المباشر' },
  custom:    { en: 'Support',           kmr: 'پشتەڤانی',            ckb: 'پشتگیری',           ar: 'الدعم' }
};

// Single shared real-time maintenance/config listener (cached in memory, runs even when signed out!)
try {
  subscribeConfigOnce((cfg) => {
    state._cfgHydrated = true;
    state.config = cfg;
    state.stake = Math.max(cfg.minStake, Math.min(cfg.maxStake, state.stake));
    renderMaintenanceUi();
    if (typeof applySupportChannelUi === 'function') applySupportChannelUi(currentLang);
    if (typeof applyGoogleLoginVisibilityUi === 'function') applyGoogleLoginVisibilityUi();
    if (typeof applySportsbookVisibilityUi === 'function') applySportsbookVisibilityUi();
    if (state.user) {
      populateAdminConfigInputs();
      renderOutcomeSection();
      renderBetSlipControls();
      if (state.adminPage === 'telegram' && typeof renderAdminSupportChannelForm === 'function') {
        renderAdminSupportChannelForm();
      }
    }
  });
} catch (_) {}

const AUTH_API_BASE = (window.NOVAKENO_AUTH_API_BASE || '').trim().replace(/\/+$/, '');
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_RE = /^[a-z0-9._-]{3,32}$/;
const authFlow = {
  regPending: null, // { fullName, username, email, dateOfBirth, password, promoCode }
  regCountdown: 0,
  regTimerId: null,
  forgotEmail: '',
  forgotResetToken: '',
  forgotCountdown: 0,
  forgotTimerId: null,
  adminOtpPreview: false
};

function aTr() {
  return AUTH_I18N[currentLang] || AUTH_I18N.en;
}

function applyLanguage(lang, isManual = true) {
  currentLang = I18N[lang] ? lang : 'en';
  const t = I18N[currentLang];
  try {
    localStorage.setItem('novakeno_lang', currentLang);
    if (isManual) localStorage.setItem(LANG_MANUAL_KEY, '1');
  } catch (_) {}

  document.documentElement.dir = t.dir;
  document.documentElement.lang = currentLang;
  renderMaintenanceUi();

  const setText = (id, val) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  };
  const headlineEl = document.getElementById('ios-headline');
  if (headlineEl) headlineEl.innerHTML = t.headlineHtml;
  setText('ios-subtitle', t.subtitle);
  setText('google-btn-text', t.continueGoogle);
  setText('btn-new-here-bonus', t.newHereBonus);
  setText('btn-open-username-signin', t.signInUsername || 'Sign in with Username & Password');
  setText('footer-age-prefix', t.footerPrefix);
  setText('btn-open-terms', t.terms);
  setText('btn-open-privacy', t.privacy);
  setText('lang-short-label', t.shortLabel);
  setText('bonus-modal-title', t.bonusTitle);
  setText('bonus-modal-copy', t.bonusCopy);
  setText('btn-google-signup', t.continueGoogle);
  setText('btn-accept-legal', t.done);

  const nickInput = document.getElementById('signup-nickname');
  if (nickInput) nickInput.placeholder = t.nicknamePlaceholder;
  const promoInput = document.getElementById('signup-promo');
  if (promoInput) promoInput.placeholder = t.promoPlaceholder;
  applyAuthSuiteLanguage();

  const navArena = document.querySelector('[data-nav="arena"]');
  const navSports = document.getElementById('nav-tab-sportsbook');
  const navCasino = document.getElementById('nav-tab-casino');
  const navDash = document.querySelector('[data-nav="dashboard"]');
  const navAdminLabel = document.getElementById('nav-tab-admin-label');
  const drawerAdminLabel = document.getElementById('drawer-lbl-admin-pro');
  const casinoLabels = { en: 'Casino', kmr: 'کاسینو', ckb: 'کاسینۆ', ar: 'كازينو' };
  if (navArena) navArena.textContent = t.navArena;
  if (navSports && typeof getFbCopy === 'function') navSports.textContent = getFbCopy(currentLang).navSportsbook || 'Sportsbook';
  if (navCasino) navCasino.textContent = casinoLabels[currentLang] || 'Casino';
  if (navDash) navDash.textContent = t.navDashboard;
  if (navAdminLabel) navAdminLabel.textContent = t.navAdmin;
  if (drawerAdminLabel) drawerAdminLabel.textContent = t.navAdmin || 'Admin Pro';
  setText('admin-back-label', t.navAdmin);
  if (typeof renderCasinoAdminCard === 'function' && state.isAdmin && state.isProAdmin) renderCasinoAdminCard();
  if (state.activeNavTab === 'casino' && typeof renderCasinoLobby === 'function') renderCasinoLobby();

  // Arena, Studio, Grid & Slip localization
  setText('arena-bal-label', t.balancePrefix);
  setText('btn-open-promo', t.promoChip);
  setText('edit-name-modal-title', t.editNameTitle || 'Edit Display Name');
  setText('edit-name-input-label', t.displayNameLabel || 'Display Name');
  setText('btn-save-edit-name', t.saveNameBtn || 'Save');
  setText('btn-close-edit-name', t.closeLabel || 'Close');
  setText('select-numbers-title', t.selectNumbers);
  setText('opt-bet-system', t.betSystem);
  setText('opt-bet-all', t.betAllIn);
  setText('opt-bet-none', t.betNoneIn);
  setText('lbl-quick-random', t.quickRandom);
  setText('lbl-quick-count', t.quickCount);
  setText('lbl-quick-perimeter', t.quickPerimeter);
  setText('lbl-quick-center', t.quickCenter);
  setText('btn-clear-board', t.clearBtn);
  setText('tab-outcome-table', t.tabTable);
  setText('tab-outcome-odds', t.tabOdds);
  setText('tab-outcome-stats', t.tabStats);
  setText('tab-history-bets', t.tabBetHistory);
  setText('tab-history-results', t.tabLastResults);
  setText('tab-history-wins', t.tabLastWins);
  setText('btn-add-another-set', t.addAnotherSet);
  setText('slip-one-click-label', t.oneClickBet);
  setText('slip-stake-range', rTr().stakeRange(getCfg()));
  setText('btn-open-rules-label', rTr().rulesBtn);
  setText('arena-footer-age', rTr().ageFooter);
  setText('dash-footer-age', rTr().ageFooter);
  setText('rules-modal-title', rTr().rulesTitle);
  setText('rules-full-terms-link', rTr().fullTerms);
  setText('btn-done-rules', rTr().gotIt);
  setText('terms-accept-title', rTr().termsAcceptTitle);
  setText('terms-accept-copy', rTr().termsAcceptCopy);
  setText('terms-accept-label', rTr().termsAcceptLabel);
  setText('btn-confirm-terms-accept', rTr().confirmContinue);
  document.querySelectorAll('[data-legal-link="terms"]').forEach((el) => { el.textContent = t.terms; });
  document.querySelectorAll('[data-legal-link="privacy"]').forEach((el) => { el.textContent = t.privacy; });
  if (!state.isPlacingBet) setText('btn-place-all-bets', t.placeBetBtn);
  setText('promo-modal-title', t.promoModalTitle);
  setText('promo-modal-copy', t.promoModalCopy);
  setText('btn-close-promo', t.closeBtn);
  setText('btn-redeem-promo', t.redeemBtn);

  // Dashboard & Deposit/Withdraw localization
  setText('dash-hero-bal-label', t.dashBalance);
  setText('dash-live-keno-text', t.navArena);
  setText('dash-nav-overview', t.dashOverview);
  setText('dash-nav-deposit', t.dashDeposit);
  setText('dash-nav-withdraw', t.dashWithdraw);
  setText('btn-open-deposit-page', `+ ${t.dashDeposit}`);
  setText('btn-open-withdraw-page', t.dashWithdraw);
  setText('btn-dash-promo', t.dashRedeemPromo);
  setText('btn-sign-out', t.dashSignOut);
  setText('dash-prefs-title', t.dashPrefsTitle);
  setText('dash-lbl-balance', t.dashBalance);
  setText('dash-lbl-winrate', t.dashWinRate);
  setText('dash-lbl-bestmult', t.dashBestMult);
  setText('dash-lbl-net', t.dashNet);
  const pwCopyMap = {
    en: { title: 'Change Password', sub: 'Enter your current password and choose a new password (min 6 characters).', cur: 'Current Password', nw: 'New Password', cf: 'Confirm New Password', btn: 'Update Password' },
    kmr: { title: 'گوهۆڕینا پاسوردێ', sub: 'پاسوردێ کەڤن و دوو جار پاسوردێ نوی بنڤیسە (کێمتر ژ ٦ پیتان نەبیت).', cur: 'پاسوردێ کەڤن', nw: 'پاسوردێ نوی', cf: 'دوپاتکرنا پاسوردێ نوی', btn: 'گوهۆڕینا پاسوردێ' },
    ckb: { title: 'گۆڕینی وشەی نهێنی', sub: 'وشەی نهێنی کۆن و دوو جار وشەی نهێنی نوێ بنووسە (لانیکەم ٦ پیت).', cur: 'وشەی نهێنی کۆن', nw: 'وشەی نهێنی نوێ', cf: 'دووبارەکردنەوەی وشەی نهێنی نوێ', btn: 'نوێکردنەوەی وشەی نهێنی' },
    ar: { title: 'تغيير كلمة المرور', sub: 'أدخل كلمة المرور الحالية ثم كلمة المرور الجديدة مرتين (6 أحرف على الأقل).', cur: 'كلمة المرور الحالية', nw: 'كلمة المرور الجديدة', cf: 'تأكيد كلمة المرور الجديدة', btn: 'تحديث كلمة المرور' }
  };
  const pwCopy = pwCopyMap[currentLang] || pwCopyMap.en;
  setText('dash-pw-title', pwCopy.title);
  setText('dash-pw-sub', pwCopy.sub);
  setText('btn-change-password-submit', pwCopy.btn);
  const pwCurEl = document.getElementById('dash-pw-current');
  if (pwCurEl) pwCurEl.placeholder = pwCopy.cur;
  const pwNewEl = document.getElementById('dash-pw-new');
  if (pwNewEl) pwNewEl.placeholder = pwCopy.nw;
  const pwCfEl = document.getElementById('dash-pw-confirm');
  if (pwCfEl) pwCfEl.placeholder = pwCopy.cf;
  setText('dash-btn-past-sets-title', t.dashPastSetsTitle || 'View Past Sets');
  setText('dash-btn-past-sets-sub', t.dashPastSetsSub || 'Wins, losses & ticket details');
  setText('past-sets-modal-title', t.dashPastSetsTitle || 'View Past Sets');
  setText('dash-btn-transactions-title', t.dashTransactionsTitle || 'Transactions');
  setText('dash-btn-transactions-sub', t.dashTransactionsSub || 'Deposits, withdraws, bonuses & admin');
  setText('transactions-modal-title', t.dashTransactionsTitle || 'Transactions');
  setText('tile-title-normal-admins', t.tileNormalAdmins || 'Normal Admins');
  setText('normal-admin-bal-label', t.normalAdminBalLabel || 'MY ADMIN BALANCE (LIMIT)');
  setText('normal-admin-users-label', t.normalAdminUsersLabel || 'MY CREATED USERS');
  setText('normal-admin-limit-hint', t.normalAdminLimitHint || '');
  if (typeof applyProFinanceLanguage === 'function') applyProFinanceLanguage(currentLang);
  if (typeof applyFootballLanguage === 'function') applyFootballLanguage(currentLang);
  if (typeof applyAdminProAnalyticsLanguage === 'function') applyAdminProAnalyticsLanguage();

  setText('install-ad-title', t.installAdTitle || 'Add NovaKeno to Home Screen');
  setText('install-ad-sub', t.installAdSub || 'Fast shortcut for iPhone & Android');
  setText('btn-install-toast-open', t.installAdBtn || 'Install');
  setText('install-modal-title', t.installModalTitle || 'Install NovaKeno App');
  setText('install-modal-copy', t.installModalCopy || '');
  setText('btn-trigger-pwa-install', t.installTriggerBtn || '⊕ Add to Home Screen Now');
  setText('install-iphone-title', t.installIosTitle || 'iPhone / iPad (Safari)');
  const iosStepsEl = document.getElementById('install-iphone-steps');
  if (iosStepsEl && t.installIosStepsHtml) iosStepsEl.innerHTML = t.installIosStepsHtml;
  setText('install-samsung-title', t.installSamsungTitle || 'Samsung / Android (Chrome / Samsung Internet)');
  const samStepsEl = document.getElementById('install-samsung-steps');
  if (samStepsEl && t.installSamsungStepsHtml) samStepsEl.innerHTML = t.installSamsungStepsHtml;
  setText('btn-done-install-modal', t.done || 'Done');

  setText('deposit-page-title', t.depositTitle);
  setText('deposit-page-copy', t.depositCopy);
  setText('deposit-bal-label', t.depositBalLabel);
  setText('deposit-amt-label', t.depositAmtLabel);
  setText('deposit-choose-method-label', t.depositChooseMethod);
  setText('deposit-sent-label', t.depositSentLabel);
  setText('deposit-sender-name-label', t.depositSenderNameLabel);
  const depSenderInp = document.getElementById('deposit-sender-name-input');
  if (depSenderInp && t.depositSenderNamePlaceholder) depSenderInp.placeholder = t.depositSenderNamePlaceholder;
  setText('deposit-acct-label', t.depositAcctLabel);
  setText('deposit-shot-label', t.depositShotLabel);
  setText('deposit-shot-btn-text', t.depositShotBtnText);
  setText('btn-submit-deposit', t.depositSubmitBtn);
  setText('deposit-history-title', t.depositHistoryTitle);
  setText('btn-deposit-back', t.backBtn);

  setText('withdraw-page-title', t.withdrawTitle);
  setText('withdraw-page-copy', t.withdrawCopy);
  setText('withdraw-bal-label', t.withdrawBalLabel);
  setText('withdraw-amt-label', t.withdrawAmtLabel);
  setText('withdraw-choose-method-label', t.withdrawChooseMethod);
  setText('withdraw-holder-label', t.withdrawHolderLabel);
  const wdHolderInp = document.getElementById('withdraw-holder-input');
  if (wdHolderInp && t.withdrawHolderPlaceholder) wdHolderInp.placeholder = t.withdrawHolderPlaceholder;
  setText('withdraw-acct-label', t.withdrawAcctLabel);
  setText('withdraw-qr-label', t.withdrawQrLabel);
  setText('withdraw-qr-btn-text', t.withdrawQrBtnText);
  setText('withdraw-note-label', t.withdrawNoteLabel);
  const wdNoteInp = document.getElementById('withdraw-note-input');
  if (wdNoteInp) wdNoteInp.placeholder = t.withdrawNotePlaceholder;
  setText('btn-submit-withdraw', t.withdrawSubmitBtn);
  setText('withdraw-history-title', t.withdrawHistoryTitle);
  setText('btn-withdraw-back', t.backBtn);

  // Admin Pro Bento localization
  setText('admin-heading', t.adminHeading);
  setText('admin-subheading', t.adminSubheading);
  setText('tile-title-deposit', t.tileDeposit);
  setText('tile-title-withdraw', t.tileWithdraw);
  setText('tile-title-payments', t.tilePayments);
  setText('tile-title-users', t.tileUsers);
  setText('tile-title-balance', t.tileBalance);
  setText('tile-title-game', t.tileGame);
  setText('tile-title-promos', t.tilePromos);
  setText('tile-title-telegram', t.tileTelegram);
  setText('sub-admin-payments', t.subPayments);
  setText('sub-admin-balance', t.subBalance);
  setText('sub-admin-game', t.subGame);
  setText('sub-admin-promos', t.subPromos);
  setText('sub-admin-telegram', t.subTelegram);
  setText('admin-dep-page-title', t.adminDepPageTitle);
  setText('admin-wd-page-title', t.adminWdPageTitle);
  setText('admin-balance-page-title', t.adminBalancePageTitle);
  setText('admin-game-page-title', t.adminGamePageTitle);
  setText('admin-lbl-duration', t.adminDurLabel);
  setText('admin-lbl-boost', t.adminBoostLabel);
  setText('btn-admin-save-config', t.adminSaveBtn);
  setText('admin-promo-title', t.adminPromoTitle);
  setText('btn-admin-create-promo', t.adminPromoBtn);
  setText('admin-players-title', t.adminPlayersTitle);
  setText('admin-tg-title', t.adminTgTitle);
  setText('admin-tg-copy', t.adminTgCopy);
  setText('admin-tg-token-lbl', t.adminTgTokenLbl);
  setText('admin-tg-chat-lbl', t.adminTgChatLbl);
  setText('admin-tg-enabled-lbl', t.adminTgEnabledLbl);
  setText('admin-tg-dep-lbl', t.adminTgDepLbl);
  setText('admin-tg-wd-lbl', t.adminTgWdLbl);
  setText('admin-tg-support-lbl', {
    en: 'Support Messages',
    kmr: 'نامەیێن پشتەڤانیێ',
    ckb: 'نامەکانی پشتگیری',
    ar: 'رسائل الدعم'
  }[currentLang] || 'Support Messages');
  setText('btn-admin-save-tg', t.adminTgSaveBtn);
  setText('btn-admin-test-tg', t.adminTgTestBtn);
  setText('tile-title-notify', t.tileNotify || 'Notify / Ad');
  setText('tile-title-notif-logs', t.tileNotifLogs || 'Sent Alerts');
  setText('sub-admin-notify', t.subNotify || 'All or custom user');
  setText('sub-admin-notif-logs', t.subNotifLogs || 'Broadcast history');
  setText('admin-notif-page-title', t.adminNotifPageTitle || 'Send Notification / Ad');
  setText('admin-notif-page-copy', t.adminNotifPageCopy || '');
  setText('admin-notif-target-lbl', t.adminNotifTargetLbl || 'Target Audience');
  setText('admin-notif-cat-lbl', t.adminNotifCatLbl || 'Type / Category');
  setText('admin-notif-user-lbl', t.adminNotifUserLbl || 'Select Custom User');
  setText('admin-notif-badge-lbl', t.adminNotifBadgeLbl || 'Tag / Badge Label (Optional)');
  setText('admin-notif-title-lbl', t.adminNotifTitleLbl || 'Notification Title');
  setText('admin-notif-body-lbl', t.adminNotifBodyLbl || 'Message / Ad Content');
  setText('btn-admin-send-notif', t.adminNotifSendBtn || 'Send Notification Now');
  setText('admin-notif-logs-title', t.adminNotifLogsTitle || 'Sent Notifications & Status Alerts');
  setText('notif-modal-title', t.notifModalTitle || 'Notifications');
  setText('btn-mark-all-notifs-read', t.markAllReadBtn || 'Mark all read');

  // Support Chat localization (Live Admin Support only)
  setText('dash-support-title', t.dashSupportTitle || 'Customer Support');
  setText('dash-support-sub', t.dashSupportSub || '24/7 Live Admin Support');
  setText('dash-support-cta', t.dashSupportCta || 'Chat Now');
  setText('tile-title-support-open', t.tileSupportOpen || 'Support Live');
  setText('tile-title-support-closed', t.tileSupportClosed || 'Closed Chats');
  setText('admin-support-title', t.adminSupportTitle || 'Customer Support Desk');
  setText('btn-admin-end-chat', t.supportEndChatBtn || 'End Chat');
  setText('btn-user-end-support', { en: 'End', kmr: 'دویماهی', ckb: 'کۆتایی', ar: 'إنهاء' }[currentLang] || 'End');
  setText('support-modal-title', { en: 'LIVE CHAT', kmr: 'چاتا ڕاستەوخۆ', ckb: 'چاتی ڕاستەوخۆ', ar: 'الدردشة المباشرة' }[currentLang] || 'LIVE CHAT');
  setText('support-back-label', { en: 'BACK', kmr: 'زڤڕین', ckb: 'گەڕانەوە', ar: 'رجوع' }[currentLang] || 'BACK');
  setText('support-online-label', { en: 'Online', kmr: 'ئۆنلاین', ckb: 'ئۆنلاین', ar: 'متصل' }[currentLang] || 'Online');
  setText('support-attach-hint', {
    en: 'Tap send to share with Nova Team',
    kmr: 'کلیک لسەر فرێکرنێ بکە دا بگەهیتە تیمێ نوڤا',
    ckb: 'کلیک لە ناردن بکە بۆ ناردنی بۆ تیمی نوڤا',
    ar: 'اضغط إرسال لمشاركتها مع فريق نوفا'
  }[currentLang] || 'Tap send to share with Nova Team');
  const sendLabel = t.supportSendBtn || 'Send';
  const uSendBtn = document.getElementById('btn-send-support-msg');
  if (uSendBtn) { uSendBtn.setAttribute('aria-label', sendLabel); uSendBtn.setAttribute('title', sendLabel); }
  const aSendBtn = document.getElementById('btn-admin-send-support');
  if (aSendBtn) { aSendBtn.setAttribute('aria-label', sendLabel); aSendBtn.setAttribute('title', sendLabel); }
  const sInp = document.getElementById('support-chat-input');
  if (sInp) {
    sInp.placeholder = {
      en: 'Type your message...',
      kmr: 'نامەیا خۆ بنڤیسە...',
      ckb: 'نامەکەت بنووسە...',
      ar: 'اكتب رسالتك...'
    }[currentLang] || 'Type your message...';
  }
  const aSInp = document.getElementById('admin-support-reply-input');
  if (aSInp) {
    aSInp.placeholder = {
      en: 'Type your reply...',
      kmr: 'بەرسڤا خۆ بنڤیسە...',
      ckb: 'وەڵامەکەت بنووسە...',
      ar: 'اكتب ردك...'
    }[currentLang] || 'Type your reply...';
  }
  const tabOpen = document.getElementById('tab-support-open');
  if (tabOpen) {
    const cOpen = state.adminSupportChats.filter((c) => c.status !== 'CLOSED').length;
    tabOpen.innerHTML = `${escapeHtml(t.supportTabOpenLabel || 'Open Chats')} (<span id="count-support-open">${cOpen}</span>)`;
  }
  const tabClosed = document.getElementById('tab-support-closed');
  if (tabClosed) {
    const cClosed = state.adminSupportChats.filter((c) => c.status === 'CLOSED').length;
    tabClosed.innerHTML = `${escapeHtml(t.supportTabClosedLabel || 'Closed Chats')} (<span id="count-support-closed">${cClosed}</span>)`;
  }

  document.querySelectorAll('.ios-lang-option, .dash-lang-chip, .drawer-lang-chip').forEach((opt) => {
    opt.classList.toggle('active', opt.dataset.lang === currentLang);
  });

  if (typeof applyStage1Language === 'function') applyStage1Language(currentLang);
  if (typeof applyStage2Language === 'function') applyStage2Language(currentLang);
  applyTheme(currentTheme);
  updateAudioToggleUi();

  if (state.profile) {
    renderAll();
    renderAdminHubBadges();
    renderAdminWalletRequests();
    renderAdminPaymentMethods();
    renderAdminUsers();
    renderAdminBalancePage();
    renderUserNotificationsUi();
    renderAdminNotificationsList();
    renderUserSupportUi();
    renderAdminSupportInbox();
  }
}

const langToggleBtn = document.getElementById('btn-lang-toggle');
const langMenu = document.getElementById('lang-menu');
langToggleBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = !langMenu?.classList.contains('hidden');
  langMenu?.classList.toggle('hidden', isOpen);
  langToggleBtn.setAttribute('aria-expanded', String(!isOpen));
});

document.querySelectorAll('.ios-lang-option').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    applyLanguage(btn.dataset.lang);
    langMenu?.classList.add('hidden');
    langToggleBtn?.setAttribute('aria-expanded', 'false');
  });
});

document.querySelectorAll('.dash-lang-chip').forEach((btn) => {
  btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
});

document.addEventListener('click', () => {
  if (langMenu && !langMenu.classList.contains('hidden')) {
    langMenu.classList.add('hidden');
    langToggleBtn?.setAttribute('aria-expanded', 'false');
  }
});

document.getElementById('btn-theme-toggle')?.addEventListener('click', () => {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
});
document.getElementById('btn-dash-theme-toggle')?.addEventListener('click', () => {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
});

applyLanguage(currentLang, false);

(async function autoDetectGeoLanguage() {
  try {
    if (localStorage.getItem(LANG_MANUAL_KEY) === '1') return;
    const now = Date.now();
    const cachedTs = Number(localStorage.getItem(GEO_LANG_TS_KEY) || 0);
    let geoLang = localStorage.getItem(GEO_LANG_CACHE_KEY);
    if (!geoLang || !I18N[geoLang] || (now - cachedTs) > GEO_LANG_TTL_MS) {
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), 3500) : null;
      try {
        const res = await fetch('https://get.geojs.io/v1/ip/geo.json', {
          signal: controller ? controller.signal : undefined,
          headers: { Accept: 'application/json' }
        });
        if (!res.ok) return;
        const data = await res.json();
        geoLang = resolveRegionLang(data.country_code, data.region, data.city, data.timezone) || 'en';
        localStorage.setItem(GEO_LANG_CACHE_KEY, geoLang);
        localStorage.setItem(GEO_LANG_TS_KEY, String(now));
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    if (localStorage.getItem(LANG_MANUAL_KEY) === '1') return;
    const primary = getPrimaryBrowserLang();
    const shouldSwitch = (
      (primary !== 'kmr' && primary !== 'ckb' && (geoLang === 'kmr' || geoLang === 'ckb')) ||
      (!primary && geoLang === 'ar')
    );
    if (shouldSwitch && I18N[geoLang] && geoLang !== currentLang) {
      applyLanguage(geoLang, false);
    }
  } catch (_) {}
})();

// --- UTILITY HELPERS ---
function normalizeUsernameToEmail(rawInput) {
  const clean = String(rawInput || '').trim();
  if (!clean) return '';
  if (clean.includes('@')) return clean.toLowerCase();
  const slug = clean.toLowerCase().replace(/[^a-z0-9._-]/g, '');
  return slug ? `${slug}@${USERNAME_SYNTHETIC_DOMAIN}` : '';
}

function getTargetBetRound() {
  const baseRound = Math.floor(state.globalRoundNumber || 839850);
  const existingCur = state.rounds.find((r) => Number(r.roundNumber) === baseRound);
  if (state.secondsRemaining <= 2 || (existingCur && existingCur.status !== 'OPEN')) {
    return baseRound + 1;
  }
  return baseRound;
}

function formatDateTime(ts) {
  try {
    const ms = ts?.toMillis ? ts.toMillis() : (typeof ts === 'number' ? ts : 0);
    if (!ms) return '';
    return new Date(ms).toLocaleString([], {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (_) {
    return '';
  }
}

async function fileToCompressedDataUrl(file, maxDim = 760, maxChars = 190000) {
  if (!file) return '';
  const rawUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read selected image'));
    reader.readAsDataURL(file);
  });
  const img = await new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Invalid image file'));
    image.src = rawUrl;
  });
  let scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  for (let attempt = 0; attempt < 5; attempt++) {
    canvas.width = Math.max(1, Math.round((img.width || 1) * scale));
    canvas.height = Math.max(1, Math.round((img.height || 1) * scale));
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const quality = Math.max(0.45, 0.84 - attempt * 0.12);
    const out = canvas.toDataURL('image/jpeg', quality);
    if (out.length <= maxChars) return out;
    scale *= 0.72;
  }
  const fallback = canvas.toDataURL('image/jpeg', 0.4);
  if (fallback.length > 240000) throw new Error('Image is too large even after compression.');
  return fallback;
}

function openImageLightbox(src, caption = '') {
  if (!src) return;
  const modal = document.getElementById('image-lightbox-modal');
  const img = document.getElementById('lightbox-img');
  const cap = document.getElementById('lightbox-caption');
  if (img) img.src = src;
  if (cap) cap.textContent = caption;
  modal?.classList.remove('hidden');
}

// --- MINIMAL AUTH FLOW & MODALS (FRIENDLY 4-LANGUAGE ERRORS, ZERO INTERNAL LEAKS) ---
const FRIENDLY_ERRORS = {
  en: {
    signIn: 'Unable to sign in right now. Please try again.',
    network: 'Connection problem. Please check your internet and try again.',
    popupClosed: 'Sign-in was cancelled before completing.',
    popupBlocked: 'Sign-in window was blocked. Please allow pop-ups and try again.',
    unauthorizedDomain: 'Sign-in is temporarily unavailable on this address. Please try again later.',
    invalidCredentials: 'Incorrect username, email, or password.',
    invalidLoginInput: 'Please enter a valid username or email and password (at least 6 characters).',
    emailInUse: 'This username or email is already registered.',
    weakPassword: 'Please choose a stronger password (at least 6 characters).',
    tooManyRequests: 'Too many attempts. Please wait a moment and try again.',
    accountDisabled: 'This account is currently disabled. Please contact live support.',
    permissionDenied: 'You do not have permission to perform this action.',
    timeout: 'The request took too long. Please try again.',
    save: 'Could not save changes right now. Please try again.',
    sync: 'Unable to refresh data right now. Please try again shortly.',
    action: 'Could not complete this action right now. Please try again.',
    upload: 'File upload failed. Please choose a smaller image and try again.',
    bet: 'Could not place your bet right now. Please try again.',
    deposit: 'Could not submit deposit request. Please try again.',
    withdraw: 'Could not submit withdrawal request. Please try again.',
    support: 'Could not send your message right now. Please try again.',
    telegram: 'Could not send Telegram alert. Please check your bot settings.',
    generic: 'Something went wrong. Please try again.'
  },
  kmr: {
    signIn: 'نوکە نەشیا بچیە ژوور. هیڤیە دوبارە هەول بدە.',
    network: 'کێشە د هێلا ئینتەرنێتێ دا هەیە. هیڤیە ئینتەرنێتا خۆ ب پشکنە و دوبارە هەول بدە.',
    popupClosed: 'چوونا ژوور بەری تەمام ببیت هاتە هەلوەشاندن.',
    popupBlocked: 'پەنجەرەیا چوونا ژوور هاتە گرتن. هیڤیە رێکێ بدە popup و دوبارە هەول بدە.',
    unauthorizedDomain: 'چوونا ژوور نوکە ل سەر ڤی ناونیشانی بەردەست نینە. هیڤیە پاشی هەول بدە.',
    invalidCredentials: 'ناڤێ بکارئینەری، ئیمێل یان پەیڤا نهێنی خەلەتە.',
    invalidLoginInput: 'هیڤیە ناڤێ بکارئینەری/ئیمێلەکی درست و پەیڤا نهێنی بنڤیسە (کێمتر نەبیت ژ ٦ پیتان).',
    emailInUse: 'ئەڤ ناڤێ بکارئینەری یان ئیمێلە پێشتر هاتیە تۆمارکرن.',
    weakPassword: 'هیڤیە پەیڤەکا نهێنی یا بهێزتر هەلبژێرە (کێمتر نەبیت ژ ٦ پیتان).',
    tooManyRequests: 'تە گەلەک جاران هەولدا. هیڤیە پیچەکی چاڤەرێ بە و دوبارە هەول بدە.',
    accountDisabled: 'ئەڤ هەژمارە نوکە هاتیە راگرتن. هیڤیە دگەل سەپورتا لایف باخڤە.',
    permissionDenied: 'تە دەستهەلات نینە بو ئەنجامدانا ڤێ کارە.',
    timeout: 'داخوازیا تە گەلەک دەم بر. هیڤیە دوبارە هەول بدە.',
    save: 'نوکە نەشیا گورانکاریان تۆمار بکەت. هیڤیە دوبارە هەول بدە.',
    sync: 'نوکە نەشیا زانیاریان نویکەتەڤە. هیڤیە پیچەکی چاڤەرێ بە.',
    action: 'نوکە ئەڤ کارە سەرکەفتی نەبوو. هیڤیە دوبارە هەول بدە.',
    upload: 'بلندکرنا وێنەی سەرکەفتی نەبوو. هیڤیە وێنەکی بچیكتر هەلبژێرە.',
    bet: 'نوکە نەشیا سێت بهێتە کرین. هیڤیە دوبارە هەول بدە.',
    deposit: 'ناردنا داخوازا پارە دانانێ سەرکەفتی نەبوو. هیڤیە دوبارە هەول بدە.',
    withdraw: 'ناردنا داخوازا پارە راکێشانێ سەرکەفتی نەبوو. هیڤیە دوبارە هەول بدە.',
    support: 'نوکە نەشیا نامە بهێتە ناردن. هیڤیە دوبارە هەول بدە.',
    telegram: 'ناردنا ئاگەهداریا تێلێگرام سەرکەفتی نەبوو. زانیاریێن بوتی ب پشکنە.',
    generic: 'کێشەیەک چێبوو. هیڤیە دوبارە هەول بدە.'
  },
  ckb: {
    signIn: 'لە ئێستادا نەتوانرا بچیتە ژوورەوە. تکایە دووبارە هەوڵبدەرەوە.',
    network: 'کێشە لە هێڵی ئینتەرنێت هەیە. تکایە ئینتەرنێتەکەت بپشکنە و دووبارە هەوڵبدەرەوە.',
    popupClosed: 'چوونەژوورەوە پێش تەواوبوون هەڵوەشێندرایەوە.',
    popupBlocked: 'پەنجەرەی چوونەژوورەوە بلۆک کرا. تکایە ڕێگە بە popup بدە و دووبارە هەوڵبدەرەوە.',
    unauthorizedDomain: 'چوونەژوورەوە لە ئێستادا لەم ناونیشانەدا بەردەست نییە. تکایە دواتر هەوڵبدەرەوە.',
    invalidCredentials: 'ناوی بەکارهێنەر، ئیمەیڵ یان وشەی نهێنی هەڵەیە.',
    invalidLoginInput: 'تکایە ناوی بەکارهێنەر/ئیمەیڵی دروست و وشەی نهێنی بنووسە (لانیکەم ٦ پیت).',
    emailInUse: 'ئەم ناوی بەکارهێنەرە یان ئیمەیڵە پێشتر تۆمارکراوە.',
    weakPassword: 'تکایە وشەی نهێنی بەهێزتر هەڵبژێرە (لانیکەم ٦ پیت).',
    tooManyRequests: 'هەوڵی زۆر دراوە. تکایە کەمێک چاوەڕێ بە و دووبارە هەوڵبدەرەوە.',
    accountDisabled: 'ئەم هەژمارە لە ئێستادا ڕاگیراوە. تکایە پەیوەندی بە پشتگیری لایڤ بکە.',
    permissionDenied: 'مۆڵەتت نییە بۆ ئەنجامدانی ئەم کارە.',
    timeout: 'داواکارییەکە کاتی زۆری خایاند. تکایە دووبارە هەوڵبدەرەوە.',
    save: 'لە ئێستادا نەتوانرا گۆڕانکارییەکان پاشەکەوت بکرێن. تکایە دووبارە هەوڵبدەرەوە.',
    sync: 'لە ئێستادا نەتوانرا زانیارییەکان نوێ بکرێنەوە. تکایە کەمێکی تر هەوڵبدەرەوە.',
    action: 'ئەم کارە سەرکەوتوو نەبوو. تکایە دووبارە هەوڵبدەرەوە.',
    upload: 'بارکردنی وێنە سەرکەوتوو نەبوو. تکایە وێنەیەکی بچووکتر هەڵبژێرە.',
    bet: 'لە ئێستادا نەتوانرا بلیت بکڕدرێت. تکایە دووبارە هەوڵبدەرەوە.',
    deposit: 'ناردنی داواکاری دانانی پارە سەرکەوتوو نەبوو. تکایە دووبارە هەوڵبدەرەوە.',
    withdraw: 'ناردنی داواکاری ڕاکێشانی پارە سەرکەوتوو نەبوو. تکایە دووبارە هەوڵبدەرەوە.',
    support: 'لە ئێستادا نەتوانرا پەیام بنێردرێت. تکایە دووبارە هەوڵبدەرەوە.',
    telegram: 'ناردنی ئاگاداری تێلێگرام سەرکەوتوو نەبوو. ڕێکخستنی بۆت بپشکنە.',
    generic: 'هەڵەیەک ڕوویدا. تکایە دووبارە هەوڵبدەرەوە.'
  },
  ar: {
    signIn: 'تعذّر تسجيل الدخول حالياً. يرجى المحاولة مرة أخرى.',
    network: 'مشكلة في الاتصال بالإنترنت. يرجى التحقق من الشبكة والمحاولة مرة أخرى.',
    popupClosed: 'تم إلغاء تسجيل الدخول قبل إكماله.',
    popupBlocked: 'تم حظر نافذة تسجيل الدخول. يرجى السماح بالنوافذ المنبثقة والمحاولة مجدداً.',
    unauthorizedDomain: 'تسجيل الدخول غير متاح حالياً على هذا العنوان. يرجى المحاولة لاحقاً.',
    invalidCredentials: 'اسم المستخدم أو البريد الإلكتروني أو كلمة المرور غير صحيحة.',
    invalidLoginInput: 'يرجى إدخال اسم مستخدم/بريد صحيح وكلمة مرور (6 أحرف على الأقل).',
    emailInUse: 'اسم المستخدم أو البريد الإلكتروني مسجل مسبقاً.',
    weakPassword: 'يرجى اختيار كلمة مرور أقوى (6 أحرف على الأقل).',
    tooManyRequests: 'محاولات كثيرة جداً. يرجى الانتظار قليلاً والمحاولة مرة أخرى.',
    accountDisabled: 'هذا الحساب معطّل حالياً. يرجى التواصل مع الدعم المباشر.',
    permissionDenied: 'ليس لديك صلاحية لتنفيذ هذا الإجراء.',
    timeout: 'انتهت مهلة الطلب. يرجى المحاولة مرة أخرى.',
    save: 'تعذّر حفظ التغييرات حالياً. يرجى المحاولة مرة أخرى.',
    sync: 'تعذّر تحديث البيانات حالياً. يرجى المحاولة بعد قليل.',
    action: 'تعذّر إتمام هذا الإجراء حالياً. يرجى المحاولة مرة أخرى.',
    upload: 'فشل رفع الصورة. يرجى اختيار صورة أصغر حجماً والمحاولة مجدداً.',
    bet: 'تعذّر إتمام الرهان حالياً. يرجى المحاولة مرة أخرى.',
    deposit: 'تعذّر إرسال طلب الإيداع. يرجى المحاولة مرة أخرى.',
    withdraw: 'تعذّر إرسال طلب السحب. يرجى المحاولة مرة أخرى.',
    support: 'تعذّر إرسال الرسالة حالياً. يرجى المحاولة مرة أخرى.',
    telegram: 'تعذّر إرسال تنبيه تيليجرام. يرجى التحقق من إعدادات البوت.',
    generic: 'حدث خطأ غير متوقع. يرجى المحاولة مرة أخرى.'
  }
};

function getFriendlyErrDict() {
  return FRIENDLY_ERRORS[currentLang] || FRIENDLY_ERRORS.en;
}

function isTechnicalErrorText(raw) {
  const s = String(raw || '').toLowerCase();
  if (!s) return false;
  return /firebase|firestore|auth\/|googleapis|gstatic|gen-lang|firebaseapp|novakeno-7555|missing or insufficient|permission[-_ ]?denied|quota|resource-exhausted|exception|stack|typeerror|referenceerror|syntaxerror|failed to fetch|networkerror|load failed|abort|timeout|deadline-exceeded|internal error|http\s*\d{3}|status\s*code|json|token|bearer|credential|unauthenticated|already exists|not-found|invalid-argument|precondition|cancelled|unavailable|err_|0x[0-9a-f]+|api[-_ ]?key/.test(s);
}

function formatFriendlyError(err, fallbackKey = 'generic', customFallback = '') {
  const dict = getFriendlyErrDict();
  const code = String(err?.code || '').toLowerCase();
  const raw = String(err?.message || (typeof err === 'string' ? err : '')).trim();
  const low = raw.toLowerCase();

  if (code === 'auth/network-request-failed' || code === 'unavailable' || low.includes('network-request-failed') || low.includes('failed to fetch') || low.includes('networkerror') || low.includes('offline') || low.includes('load failed')) {
    return dict.network;
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request' || low.includes('popup-closed-by-user') || low.includes('cancelled-popup-request')) {
    return dict.popupClosed;
  }
  if (code === 'auth/popup-blocked' || low.includes('popup-blocked')) {
    return dict.popupBlocked;
  }
  if (code === 'auth/unauthorized-domain' || low.includes('unauthorized-domain')) {
    return dict.unauthorizedDomain;
  }
  if (code === 'invalid_otp_code' || code === 'otp_expired' || low.includes('invalid_otp_code') || low.includes('token has expired or is invalid') || low.includes('token is invalid') || low.includes('invalid otp') || (low.includes('otp') && (low.includes('invalid') || low.includes('incorrect') || low.includes('wrong')))) {
    return aTr().errOtpInvalid;
  }
  if (low.includes('otp_expired') || low.includes('otp expired') || low.includes('token has expired')) {
    return aTr().errOtpExpired;
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found' || code === 'auth/invalid-email' || code === 'auth/invalid-login-credentials' || low.includes('invalid login credentials') || low.includes('invalid email or password')) {
    return dict.invalidCredentials;
  }
  if (code === 'auth/email-already-in-use') {
    return dict.emailInUse;
  }
  if (code === 'auth/weak-password') {
    return dict.weakPassword;
  }
  if (code === 'auth/too-many-requests' || code === 'resource-exhausted' || low.includes('too-many-requests')) {
    return dict.tooManyRequests;
  }
  if (code === 'auth/user-disabled') {
    return dict.accountDisabled;
  }
  if (code === 'permission-denied' || low.includes('permission-denied') || low.includes('missing or insufficient')) {
    return dict.permissionDenied;
  }
  if (low.includes('insufficient_admin_pool') || low.includes('insufficient_admin_balance')) {
    const m = raw.match(/insufficient_admin_pool:(\d+)/i);
    return m ? `Insufficient admin limit. Remaining: ${formatIqd(Number(m[1]))}` : 'Insufficient admin balance limit.';
  }
  if (low.includes('forbidden_outside_agent_scope')) {
    return 'You can only manage players that you created.';
  }
  if (low.includes('insufficient_balance')) {
    return 'Player does not have enough balance for this deduction.';
  }
  if (code === 'deadline-exceeded' || code === 'auth_timeout' || code === 'get_session_timeout' || low.includes('deadline-exceeded') || low.includes('timed out') || low.includes('auth_timeout')) {
    return dict.timeout;
  }

  // Never expose raw Firebase/backend/system strings to users
  if (!raw || isTechnicalErrorText(raw)) {
    return customFallback || dict[fallbackKey] || dict.generic;
  }
  // Safe domain validation messages thrown directly by app code
  return raw;
}

function formatAuthError(err) {
  return formatFriendlyError(err, 'signIn');
}

function formatOtpVerifyError(err) {
  const code = String(err?.code || '').toLowerCase();
  const raw = String(err?.message || (typeof err === 'string' ? err : '')).trim();
  const low = raw.toLowerCase();
  if (
    code === 'auth/network-request-failed' || code === 'unavailable' ||
    low.includes('failed to fetch') || low.includes('networkerror') ||
    low.includes('offline') || low.includes('load failed')
  ) {
    return getFriendlyErrDict().network;
  }
  if (code === 'auth_timeout' || low.includes('timed out') || low.includes('auth_timeout')) {
    return getFriendlyErrDict().timeout;
  }
  if (code === 'auth/too-many-requests' || low.includes('too many') || low.includes('rate limit')) {
    return getFriendlyErrDict().tooManyRequests;
  }
  return aTr().errOtpInvalid;
}

async function handleGoogleLogin(isSignup = false) {
  if (!isGoogleLoginEnabled()) {
    applyGoogleLoginVisibilityUi();
    return;
  }
  const errBox = document.getElementById('auth-error-box');
  if (errBox) errBox.classList.add('hidden');
  if (isSignup) {
    state.pendingSignupName = document.getElementById('signup-nickname')?.value.trim() || null;
    state.pendingPromoCode = document.getElementById('signup-promo')?.value.trim().toUpperCase() || null;
  } else {
    state.pendingSignupName = null;
    state.pendingPromoCode = null;
  }

  try {
    sessionStorage.setItem('novakeno_pending_name', state.pendingSignupName || '');
    sessionStorage.setItem('novakeno_pending_promo', state.pendingPromoCode || '');
  } catch (_) {}

  try {
    await signInWithGoogleOAuth();
    document.getElementById('bonus-modal')?.classList.add('hidden');
  } catch (err) {
    if (errBox) {
      errBox.textContent = formatAuthError(err);
      errBox.classList.remove('hidden');
    }
  }
}

// --- COMPLETE AUTH MODAL SUITE (4-LANGUAGE, 18+ DOB, SUPABASE AUTH + OPTIONAL OTP API) ---

function calcAgeYearsClient(dobStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dobStr || '').trim());
  if (!m) return -1;
  const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return -1;
  const now = new Date();
  let age = now.getUTCFullYear() - y;
  const md = now.getUTCMonth() - (mo - 1);
  if (md < 0 || (md === 0 && now.getUTCDate() < d)) age--;
  return age;
}

function setAuthPill(id, msg, show = true) {
  const el = document.getElementById(id);
  if (!el) return;
  if (!show || !msg) {
    el.textContent = '';
    el.classList.add('hidden');
  } else {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

function mapAuthApiError(code, extra = {}) {
  const at = aTr();
  switch (String(code || '')) {
    case 'EMAIL_SERVICE_NOT_CONFIGURED': return at.errEmailServiceNotReady;
    case 'INVALID_NAME': return at.errFullName;
    case 'INVALID_USERNAME': return at.errUsername;
    case 'INVALID_EMAIL': return at.errEmail;
    case 'WEAK_PASSWORD': return at.errPasswordLen;
    case 'TERMS_REQUIRED': return at.errTermsRequired;
    case 'UNDERAGE_18': return at.errUnder18;
    case 'EMAIL_IN_USE': return at.errEmailInUse;
    case 'USERNAME_IN_USE': return at.errUsernameInUse;
    case 'INVALID_OTP': return at.errOtpInvalid;
    case 'OTP_EXPIRED': return at.errOtpExpired;
    case 'OTP_MAX_ATTEMPTS': return at.errOtpMaxAttempts;
    case 'RESEND_COOLDOWN': return at.errCooldown(extra.retryAfter || 60);
    case 'RATE_LIMITED': return getFriendlyErrDict().tooManyRequests;
    default: return at.errServer;
  }
}

async function postAuthApi(path, payload) {
  if (!AUTH_API_BASE) {
    return { ok: false, error: 'EMAIL_SERVICE_NOT_CONFIGURED' };
  }
  try {
    const resp = await fetch(`${AUTH_API_BASE}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload || {})
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) return { ok: false, error: data.error || 'SERVER_ERROR', retryAfter: data.retryAfter };
    return { ok: true, ...data };
  } catch (_) {
    return { ok: false, error: 'SERVER_ERROR' };
  }
}

function hideAllAuthModals() {
  ['auth-signin-modal', 'auth-register-modal', 'auth-otp-modal', 'auth-forgot-modal'].forEach((id) => {
    document.getElementById(id)?.classList.add('hidden');
  });
}

function openAuthModal(id) {
  hideAllAuthModals();
  applyAuthSuiteLanguage();
  document.getElementById(id)?.classList.remove('hidden');
}

function applyAuthSuiteLanguage() {
  const at = aTr();
  const t = I18N[currentLang] || I18N.en;
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const setPh = (id, val) => { const el = document.getElementById(id); if (el) el.placeholder = val; };
  applyGoogleLoginVisibilityUi();

  setText('home-signin-btn-text', at.homeSignInBtn);
  setText('btn-new-here-bonus', at.homeCreateAccount);
  setText('auth-signin-title', at.signInTitle);
  setText('auth-signin-subtitle', at.signInSubtitle);
  setPh('login-username-input', at.usernameOrEmail);
  setPh('login-password-input', at.password);
  setText('btn-signin-submit', at.signInTitle);
  setText('btn-open-forgot-modal', at.forgotPasswordLink);
  setText('btn-switch-to-register', at.createAccountLink);
  setText('auth-or-label', at.orDivider);
  setText('google-btn-text', at.continueWithGoogle);

  setText('auth-register-title', at.registerTitle);
  setText('auth-register-subtitle', at.registerSubtitle);
  setPh('reg-fullname', at.fullName);
  setPh('reg-username', at.username);
  setPh('reg-email', at.emailAddress);
  setText('reg-dob-label', at.dateOfBirth);
  setPh('reg-password', at.password);
  setPh('reg-confirm-password', at.confirmPassword);
  setPh('reg-promo', at.promoOptional);
  setText('reg-terms-prefix', at.termsAgreePrefix);
  setText('reg-terms-and', at.andWord);
  setText('btn-register-submit', at.createAccountBtn);
  setText('btn-switch-to-signin', at.haveAccountLink);

  setText('auth-otp-title', at.otpTitle);
  setText('auth-otp-message', at.otpMessage);
  setText('btn-otp-verify-submit', at.otpVerifyBtn);
  setText('btn-otp-back', at.otpBackBtn);
  const regResend = document.getElementById('btn-otp-resend');
  if (regResend) {
    regResend.textContent = authFlow.regCountdown > 0 ? at.otpResendIn(authFlow.regCountdown) : at.otpResendBtn;
  }

  setText('auth-forgot-title', at.forgotTitle);
  setText('forgot-step1-sub', at.forgotStep1Sub);
  setPh('forgot-email-input', at.emailAddress);
  setText('btn-forgot-send-otp', at.forgotSendBtn);
  setText('forgot-step2-sub', at.forgotStep2Sub);
  setText('btn-forgot-verify-otp', at.otpVerifyBtn);
  const fgResend = document.getElementById('btn-forgot-resend');
  if (fgResend) {
    fgResend.textContent = authFlow.forgotCountdown > 0 ? at.otpResendIn(authFlow.forgotCountdown) : at.otpResendBtn;
  }
  setText('forgot-step3-sub', at.forgotStep3Sub);
  setPh('forgot-new-pass', at.newPassword);
  setPh('forgot-confirm-pass', at.confirmNewPassword);
  setText('btn-forgot-save-pass', at.saveNewPasswordBtn);

  setText('auth-dob-title', at.dobGateTitle);
  setText('auth-dob-sub', at.dobGateSub);
  setText('dob-gate-label', at.dateOfBirth);
  setText('btn-dob-gate-confirm', at.dobGateConfirmBtn);
  setText('btn-dob-gate-signout', at.dobGateSignOutBtn);

  setText('rebet-btn-title', at.rebetTitle);
  document.querySelectorAll('[data-legal-link="terms"]').forEach((el) => { el.textContent = t.terms; });
  document.querySelectorAll('[data-legal-link="privacy"]').forEach((el) => { el.textContent = t.privacy; });
}

function normalizeOtpInputDigits(raw) {
  return String(raw || '')
    .replace(/[\u0660-\u0669]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[\u06F0-\u06F9]/g, (d) => String(d.charCodeAt(0) - 0x06F0))
    .replace(/\D/g, '');
}

function wireOtpBoxGroup(containerId, submitBtnId = '') {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  const boxes = Array.from(wrap.querySelectorAll('.otp-digit-box'));
  const maybeAutoSubmit = () => {
    if (!submitBtnId) return;
    const code = boxes.map((b) => normalizeOtpInputDigits(b.value)).join('');
    if (code.length === boxes.length) {
      const btn = document.getElementById(submitBtnId);
      if (btn && !btn.disabled) btn.click();
    }
  };
  boxes.forEach((box, idx) => {
    box.addEventListener('input', () => {
      const digits = normalizeOtpInputDigits(box.value);
      if (digits.length > 1) {
        digits.slice(0, boxes.length).split('').forEach((d, i) => {
          if (boxes[i]) boxes[i].value = d;
        });
        boxes[Math.min(digits.length - 1, boxes.length - 1)]?.focus();
        maybeAutoSubmit();
        return;
      }
      box.value = digits;
      if (digits && idx < boxes.length - 1) boxes[idx + 1].focus();
      maybeAutoSubmit();
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && idx > 0) {
        boxes[idx - 1].value = '';
        boxes[idx - 1].focus();
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        e.preventDefault();
        boxes[idx - 1].focus();
      } else if (e.key === 'ArrowRight' && idx < boxes.length - 1) {
        e.preventDefault();
        boxes[idx + 1].focus();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        maybeAutoSubmit();
      }
    });
    box.addEventListener('paste', (e) => {
      e.preventDefault();
      const text = (e.clipboardData || window.clipboardData)?.getData('text') || '';
      const digits = normalizeOtpInputDigits(text).slice(0, boxes.length);
      digits.split('').forEach((d, i) => {
        if (boxes[i]) boxes[i].value = d;
      });
      if (digits.length) boxes[Math.min(digits.length - 1, boxes.length - 1)].focus();
      maybeAutoSubmit();
    });
  });
}

function readOtpValue(containerId) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return '';
  return Array.from(wrap.querySelectorAll('.otp-digit-box')).map((b) => normalizeOtpInputDigits(b.value)).join('');
}

function clearOtpBoxes(containerId) {
  const wrap = document.getElementById(containerId);
  if (!wrap) return;
  wrap.querySelectorAll('.otp-digit-box').forEach((b) => { b.value = ''; });
}

function startCountdown(kind, seconds = 60) {
  const isReg = kind === 'reg';
  if (isReg && authFlow.regTimerId) clearInterval(authFlow.regTimerId);
  if (!isReg && authFlow.forgotTimerId) clearInterval(authFlow.forgotTimerId);
  if (isReg) authFlow.regCountdown = seconds;
  else authFlow.forgotCountdown = seconds;

  const updateBtn = () => {
    const at = aTr();
    const btn = document.getElementById(isReg ? 'btn-otp-resend' : 'btn-forgot-resend');
    const left = isReg ? authFlow.regCountdown : authFlow.forgotCountdown;
    if (!btn) return;
    btn.disabled = left > 0;
    btn.textContent = left > 0 ? at.otpResendIn(left) : at.otpResendBtn;
  };
  updateBtn();
  const id = setInterval(() => {
    if (isReg) {
      authFlow.regCountdown = Math.max(0, authFlow.regCountdown - 1);
      if (authFlow.regCountdown === 0) { clearInterval(id); authFlow.regTimerId = null; }
    } else {
      authFlow.forgotCountdown = Math.max(0, authFlow.forgotCountdown - 1);
      if (authFlow.forgotCountdown === 0) { clearInterval(id); authFlow.forgotTimerId = null; }
    }
    updateBtn();
  }, 1000);
  if (isReg) authFlow.regTimerId = id;
  else authFlow.forgotTimerId = id;
}

wireOtpBoxGroup('reg-otp-boxes', 'btn-otp-verify-submit');
wireOtpBoxGroup('forgot-otp-boxes', 'btn-forgot-verify-otp');

// Password visibility toggles
document.querySelectorAll('.auth-eye-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById(btn.dataset.togglePass);
    if (!inp) return;
    inp.type = inp.type === 'password' ? 'text' : 'password';
  });
});

// Close buttons & backdrop click
document.getElementById('btn-open-signin-modal')?.addEventListener('click', () => {
  setAuthPill('auth-signin-error', '', false);
  setAuthPill('auth-signin-success', '', false);
  openAuthModal('auth-signin-modal');
});
document.getElementById('btn-new-here-bonus')?.addEventListener('click', () => {
  setAuthPill('auth-register-error', '', false);
  openAuthModal('auth-register-modal');
});
document.getElementById('btn-close-signin-modal')?.addEventListener('click', hideAllAuthModals);
document.getElementById('btn-close-register-modal')?.addEventListener('click', hideAllAuthModals);
document.getElementById('btn-close-otp-modal')?.addEventListener('click', () => {
  const wasPreview = Boolean(authFlow.adminOtpPreview);
  authFlow.adminOtpPreview = false;
  hideAllAuthModals();
  if (wasPreview && state.isAdmin && state.isProAdmin) {
    switchNavTab('admin');
    switchAdminPage('game');
  }
});
document.getElementById('btn-close-forgot-modal')?.addEventListener('click', hideAllAuthModals);
document.getElementById('btn-switch-to-register')?.addEventListener('click', () => {
  setAuthPill('auth-register-error', '', false);
  openAuthModal('auth-register-modal');
});
document.getElementById('btn-switch-to-signin')?.addEventListener('click', () => {
  setAuthPill('auth-signin-error', '', false);
  openAuthModal('auth-signin-modal');
});
document.getElementById('btn-open-forgot-modal')?.addEventListener('click', () => {
  document.getElementById('forgot-step-1')?.classList.remove('hidden');
  document.getElementById('forgot-step-2')?.classList.add('hidden');
  document.getElementById('forgot-step-3')?.classList.add('hidden');
  setAuthPill('auth-forgot-error', '', false);
  openAuthModal('auth-forgot-modal');
});
document.getElementById('btn-otp-back')?.addEventListener('click', () => {
  if (authFlow.adminOtpPreview) {
    authFlow.adminOtpPreview = false;
    hideAllAuthModals();
    if (state.isAdmin && state.isProAdmin) {
      switchNavTab('admin');
      switchAdminPage('game');
    }
    return;
  }
  openAuthModal('auth-register-modal');
});
document.getElementById('btn-google-signin')?.addEventListener('click', () => {
  if (!isGoogleLoginEnabled()) { applyGoogleLoginVisibilityUi(); return; }
  hideAllAuthModals();
  handleGoogleLogin(false);
});
document.getElementById('btn-close-bonus')?.addEventListener('click', () => document.getElementById('bonus-modal')?.classList.add('hidden'));
document.getElementById('btn-google-signup')?.addEventListener('click', () => handleGoogleLogin(true));

// Sign In submit (supports username or email, Enter key, and deterministic home-screen transition)
async function performSignInSubmit() {
  setAuthPill('auth-signin-error', '', false);
  setAuthPill('auth-signin-success', '', false);
  const rawUser = document.getElementById('login-username-input')?.value.trim() || '';
  const pass = document.getElementById('login-password-input')?.value || '';
  if (!rawUser || pass.length < 6) {
    setAuthPill('auth-signin-error', getFriendlyErrDict().invalidLoginInput, true);
    return;
  }
  const btn = document.getElementById('btn-signin-submit');
  const prevLabel = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.textContent = currentLang === 'kmr' ? 'چاڤەرێ بە...' : currentLang === 'ckb' ? 'چاوەڕێ بە...' : currentLang === 'ar' ? 'جارٍ الدخول...' : 'Signing in...';
  }
  try {
    let email = normalizeUsernameToEmail(rawUser);
    if (!rawUser.includes('@') && AUTH_API_BASE) {
      const resolved = await postAuthApi('/auth/resolve-username', { username: rawUser });
      if (resolved.ok && resolved.email) email = resolved.email;
    }
    const signedInUser = await signInWithEmailPassword(email, pass);
    hideAllAuthModals();
    if (signedInUser?.uid) {
      // Deterministic shell entry even if an auth event was delayed or dropped by Safari iOS
      syncAuthSessionNow(signedInUser);
      if (state.user?.uid !== signedInUser.uid || !document.getElementById('auth-view')?.classList.contains('hidden')) {
        handleAuthSessionTransition(signedInUser);
      }
    }
  } catch (err) {
    setAuthPill('auth-signin-error', formatAuthError(err), true);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = prevLabel || aTr().signInTitle;
    }
  }
}

document.getElementById('btn-signin-submit')?.addEventListener('click', performSignInSubmit);
['login-username-input', 'login-password-input'].forEach((inpId) => {
  document.getElementById(inpId)?.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') {
      ev.preventDefault();
      performSignInSubmit();
    }
  });
});

// Create Account -> Validate 18+ DOB -> Supabase Auth signUp (or external OTP API if configured)
document.getElementById('btn-register-submit')?.addEventListener('click', async () => {
  const at = aTr();
  setAuthPill('auth-register-error', '', false);
  const fullName = document.getElementById('reg-fullname')?.value.trim() || '';
  const username = (document.getElementById('reg-username')?.value || '').trim().toLowerCase();
  const email = (document.getElementById('reg-email')?.value || '').trim().toLowerCase();
  const dateOfBirth = document.getElementById('reg-dob')?.value || '';
  const password = document.getElementById('reg-password')?.value || '';
  const confirm = document.getElementById('reg-confirm-password')?.value || '';
  const promoCode = (document.getElementById('reg-promo')?.value || '').trim().toUpperCase();
  const acceptedTerms = Boolean(document.getElementById('reg-terms-cb')?.checked);

  if (fullName.length < 2) { setAuthPill('auth-register-error', at.errFullName, true); return; }
  if (!USERNAME_RE.test(username)) { setAuthPill('auth-register-error', at.errUsername, true); return; }
  if (!EMAIL_RE.test(email)) { setAuthPill('auth-register-error', at.errEmail, true); return; }
  if (!dateOfBirth) { setAuthPill('auth-register-error', at.errDobRequired, true); return; }
  if (calcAgeYearsClient(dateOfBirth) < 18) { setAuthPill('auth-register-error', at.errUnder18, true); return; }
  if (password.length < 6) { setAuthPill('auth-register-error', at.errPasswordLen, true); return; }
  if (password !== confirm) { setAuthPill('auth-register-error', at.errPasswordMatch, true); return; }
  if (!acceptedTerms) { setAuthPill('auth-register-error', at.errTermsRequired, true); return; }

  const btn = document.getElementById('btn-register-submit');
  if (btn) btn.disabled = true;
  try {
    if (!AUTH_API_BASE) {
      const available = await checkUsernameAvailable(username);
      if (!available) {
        setAuthPill('auth-register-error', at.errUsernameInUse, true);
        return;
      }
      state.pendingSignupName = fullName;
      state.pendingPromoCode = promoCode || null;
      try {
        sessionStorage.setItem('novakeno_pending_name', fullName);
        sessionStorage.setItem('novakeno_pending_promo', promoCode || '');
      } catch (_) {}

      const result = await signUpWithEmailPassword({ email, password, fullName, username });
      if (result.hasSession && result.user?.uid) {
        await updateOwnProfileFields(result.user.uid, {
          displayName: fullName,
          dateOfBirth,
          ageVerifiedAt: true,
          termsAcceptedAt: true
        }).catch(() => {});
        authFlow.regPending = null;
        hideAllAuthModals();
        syncAuthSessionNow(result.user);
        if (!document.getElementById('auth-view')?.classList.contains('hidden')) {
          handleAuthSessionTransition(result.user);
        }
        return;
      }
      authFlow.regPending = { fullName, username, email, dateOfBirth, password, promoCode, viaSupabase: true };
      clearOtpBoxes('reg-otp-boxes');
      const pill = document.getElementById('auth-otp-email-pill');
      if (pill) pill.textContent = email;
      setAuthPill('auth-otp-error', '', false);
      openAuthModal('auth-otp-modal');
      startCountdown('reg', 60);
      document.querySelector('#reg-otp-boxes .otp-digit-box')?.focus();
      return;
    }

    const res = await postAuthApi('/auth/register/request-otp', {
      fullName, username, email, dateOfBirth, password, promoCode, acceptedTerms: true
    });
    if (!res.ok) {
      setAuthPill('auth-register-error', mapAuthApiError(res.error, res), true);
      return;
    }
    authFlow.regPending = { fullName, username, email, dateOfBirth, password, promoCode, viaSupabase: false };
    clearOtpBoxes('reg-otp-boxes');
    const pill = document.getElementById('auth-otp-email-pill');
    if (pill) pill.textContent = email;
    setAuthPill('auth-otp-error', '', false);
    openAuthModal('auth-otp-modal');
    startCountdown('reg', res.cooldownSec || 60);
    document.querySelector('#reg-otp-boxes .otp-digit-box')?.focus();
  } catch (err) {
    setAuthPill('auth-register-error', formatAuthError(err), true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

// Verify Registration OTP -> Auto sign in
document.getElementById('btn-otp-verify-submit')?.addEventListener('click', async () => {
  const at = aTr();
  const otpErrEl = document.getElementById('auth-otp-error');
  if (otpErrEl) { otpErrEl.style.color = ''; otpErrEl.style.borderColor = ''; otpErrEl.style.background = ''; }
  setAuthPill('auth-otp-error', '', false);
  const otp = readOtpValue('reg-otp-boxes');
  if (authFlow.adminOtpPreview) {
    if (otp.length !== 6) {
      setAuthPill('auth-otp-error', at.errOtpIncomplete, true);
      return;
    }
    if (otp === '123456') {
      const okMsg = {
        en: 'Test passed! Code accepted (preview mode).',
        kmr: 'تێست سەرکەفت! کۆد هاتە قەبیلکرن.',
        ckb: 'تێست سەرکەوتوو بوو! کۆد وەرگیرا.',
        ar: 'نجح الاختبار! تم قبول الرمز.'
      }[currentLang] || 'Test passed!';
      if (otpErrEl) {
        otpErrEl.style.color = '#30d158';
        otpErrEl.style.borderColor = 'rgba(48, 209, 88, 0.45)';
        otpErrEl.style.background = 'rgba(48, 209, 88, 0.14)';
      }
      setAuthPill('auth-otp-error', okMsg, true);
      return;
    }
    setAuthPill('auth-otp-error', at.errOtpInvalid, true);
    return;
  }
  if (otp.length !== 6 || !authFlow.regPending) {
    setAuthPill('auth-otp-error', at.errOtpIncomplete, true);
    return;
  }
  const btn = document.getElementById('btn-otp-verify-submit');
  if (btn) btn.disabled = true;
  try {
    if (authFlow.regPending.viaSupabase || !AUTH_API_BASE) {
      const pending = authFlow.regPending;
      const verified = await verifyEmailOtp(pending.email, otp, 'signup');
      if (verified.user?.uid) {
        await updateOwnProfileFields(verified.user.uid, {
          displayName: pending.fullName,
          dateOfBirth: pending.dateOfBirth,
          ageVerifiedAt: true,
          termsAcceptedAt: true
        }).catch(() => {});
      }
      authFlow.regPending = null;
      hideAllAuthModals();
      if (verified.user?.uid) {
        syncAuthSessionNow(verified.user);
        if (!document.getElementById('auth-view')?.classList.contains('hidden')) {
          handleAuthSessionTransition(verified.user);
        }
      }
      return;
    }
    const res = await postAuthApi('/auth/register/verify-otp', {
      email: authFlow.regPending.email,
      otp,
      password: authFlow.regPending.password
    });
    if (!res.ok || !res.customToken) {
      setAuthPill('auth-otp-error', mapAuthApiError(res.error, res), true);
      return;
    }
    const signedInUser = await signInWithEmailPassword(authFlow.regPending.email, authFlow.regPending.password);
    authFlow.regPending = null;
    hideAllAuthModals();
    if (signedInUser?.uid) {
      syncAuthSessionNow(signedInUser);
      if (!document.getElementById('auth-view')?.classList.contains('hidden')) {
        handleAuthSessionTransition(signedInUser);
      }
    }
  } catch (err) {
    setAuthPill('auth-otp-error', formatOtpVerifyError(err), true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.getElementById('btn-otp-resend')?.addEventListener('click', async () => {
  if (!authFlow.regPending || authFlow.regCountdown > 0) return;
  try {
    if (authFlow.regPending.viaSupabase || !AUTH_API_BASE) {
      await resendSignupOtp(authFlow.regPending.email);
      setAuthPill('auth-otp-error', '', false);
      startCountdown('reg', 60);
      return;
    }
    const res = await postAuthApi('/auth/register/request-otp', { ...authFlow.regPending, acceptedTerms: true });
    if (!res.ok) {
      setAuthPill('auth-otp-error', mapAuthApiError(res.error, res), true);
      return;
    }
    setAuthPill('auth-otp-error', '', false);
    startCountdown('reg', res.cooldownSec || 60);
  } catch (err) {
    setAuthPill('auth-otp-error', formatAuthError(err), true);
  }
});

// Forgot password 3-step flow (Supabase native recovery or external OTP API)
document.getElementById('btn-forgot-send-otp')?.addEventListener('click', async () => {
  const at = aTr();
  setAuthPill('auth-forgot-error', '', false);
  const email = (document.getElementById('forgot-email-input')?.value || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) { setAuthPill('auth-forgot-error', at.errEmail, true); return; }
  const btn = document.getElementById('btn-forgot-send-otp');
  if (btn) btn.disabled = true;
  try {
    if (!AUTH_API_BASE) {
      await sendPasswordReset(email);
      authFlow.forgotEmail = email;
      const pill = document.getElementById('forgot-email-pill');
      if (pill) pill.textContent = email;
      clearOtpBoxes('forgot-otp-boxes');
      document.getElementById('forgot-step-1')?.classList.add('hidden');
      document.getElementById('forgot-step-2')?.classList.remove('hidden');
      startCountdown('forgot', 60);
      document.querySelector('#forgot-otp-boxes .otp-digit-box')?.focus();
      return;
    }
    const res = await postAuthApi('/auth/reset/request-otp', { email });
    if (!res.ok) { setAuthPill('auth-forgot-error', mapAuthApiError(res.error, res), true); return; }
    authFlow.forgotEmail = email;
    const pill = document.getElementById('forgot-email-pill');
    if (pill) pill.textContent = email;
    clearOtpBoxes('forgot-otp-boxes');
    document.getElementById('forgot-step-1')?.classList.add('hidden');
    document.getElementById('forgot-step-2')?.classList.remove('hidden');
    startCountdown('forgot', res.cooldownSec || 60);
    document.querySelector('#forgot-otp-boxes .otp-digit-box')?.focus();
  } catch (err) {
    setAuthPill('auth-forgot-error', formatAuthError(err), true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.getElementById('btn-forgot-resend')?.addEventListener('click', async () => {
  if (!authFlow.forgotEmail || authFlow.forgotCountdown > 0) return;
  try {
    if (!AUTH_API_BASE) {
      await sendPasswordReset(authFlow.forgotEmail);
      setAuthPill('auth-forgot-error', '', false);
      startCountdown('forgot', 60);
      return;
    }
    const res = await postAuthApi('/auth/reset/request-otp', { email: authFlow.forgotEmail });
    if (!res.ok) { setAuthPill('auth-forgot-error', mapAuthApiError(res.error, res), true); return; }
    setAuthPill('auth-forgot-error', '', false);
    startCountdown('forgot', res.cooldownSec || 60);
  } catch (err) {
    setAuthPill('auth-forgot-error', formatAuthError(err), true);
  }
});

document.getElementById('btn-forgot-verify-otp')?.addEventListener('click', async () => {
  const at = aTr();
  setAuthPill('auth-forgot-error', '', false);
  const otp = readOtpValue('forgot-otp-boxes');
  if (otp.length !== 6) { setAuthPill('auth-forgot-error', at.errOtpIncomplete, true); return; }
  const btn = document.getElementById('btn-forgot-verify-otp');
  if (btn) btn.disabled = true;
  try {
    if (!AUTH_API_BASE) {
      await verifyEmailOtp(authFlow.forgotEmail, otp, 'recovery');
      authFlow.forgotResetToken = 'supabase_recovery';
      document.getElementById('forgot-step-2')?.classList.add('hidden');
      document.getElementById('forgot-step-3')?.classList.remove('hidden');
      return;
    }
    const res = await postAuthApi('/auth/reset/verify-otp', { email: authFlow.forgotEmail, otp });
    if (!res.ok || !res.resetToken) { setAuthPill('auth-forgot-error', mapAuthApiError(res.error, res), true); return; }
    authFlow.forgotResetToken = res.resetToken;
    document.getElementById('forgot-step-2')?.classList.add('hidden');
    document.getElementById('forgot-step-3')?.classList.remove('hidden');
  } catch (err) {
    setAuthPill('auth-forgot-error', formatOtpVerifyError(err), true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.getElementById('btn-forgot-save-pass')?.addEventListener('click', async () => {
  const at = aTr();
  setAuthPill('auth-forgot-error', '', false);
  const newPassword = document.getElementById('forgot-new-pass')?.value || '';
  const confirm = document.getElementById('forgot-confirm-pass')?.value || '';
  if (newPassword.length < 6) { setAuthPill('auth-forgot-error', at.errPasswordLen, true); return; }
  if (newPassword !== confirm) { setAuthPill('auth-forgot-error', at.errPasswordMatch, true); return; }
  const btn = document.getElementById('btn-forgot-save-pass');
  if (btn) btn.disabled = true;
  try {
    if (!AUTH_API_BASE && authFlow.forgotResetToken === 'supabase_recovery') {
      await updateAuthenticatedPassword(newPassword);
      authFlow.forgotResetToken = '';
      openAuthModal('auth-signin-modal');
      setAuthPill('auth-signin-success', at.passwordResetSuccess, true);
      return;
    }
    const res = await postAuthApi('/auth/reset/confirm', {
      email: authFlow.forgotEmail,
      resetToken: authFlow.forgotResetToken,
      newPassword
    });
    if (!res.ok) { setAuthPill('auth-forgot-error', mapAuthApiError(res.error, res), true); return; }
    authFlow.forgotResetToken = '';
    openAuthModal('auth-signin-modal');
    setAuthPill('auth-signin-success', at.passwordResetSuccess, true);
  } catch (err) {
    setAuthPill('auth-forgot-error', formatAuthError(err), true);
  } finally {
    if (btn) btn.disabled = false;
  }
});

// 18+ Date of Birth Gate for Google Sign-In & users missing dateOfBirth
document.getElementById('btn-dob-gate-confirm')?.addEventListener('click', async () => {
  const at = aTr();
  setAuthPill('auth-dob-error', '', false);
  const dob = document.getElementById('dob-gate-input')?.value || '';
  if (!dob) { setAuthPill('auth-dob-error', at.errDobRequired, true); return; }
  if (calcAgeYearsClient(dob) < 18) { setAuthPill('auth-dob-error', at.errUnder18, true); return; }
  if (!state.user) return;
  const btn = document.getElementById('btn-dob-gate-confirm');
  if (btn) btn.disabled = true;
  try {
    await updateOwnProfileFields(state.user.uid, {
      dateOfBirth: dob,
      ageVerifiedAt: true
    });
    if (state.profile) state.profile.dateOfBirth = dob;
    document.getElementById('auth-dob-modal')?.classList.add('hidden');
  } catch (err) {
    setAuthPill('auth-dob-error', formatFriendlyError(err, 'save'), true);
  } finally {
    if (btn) btn.disabled = false;
  }
});
document.getElementById('btn-dob-gate-signout')?.addEventListener('click', () => {
  document.getElementById('auth-dob-modal')?.classList.add('hidden');
  performAppSignOut();
});

try {
  const savedName = sessionStorage.getItem('novakeno_pending_name');
  const savedPromo = sessionStorage.getItem('novakeno_pending_promo');
  if (savedName) state.pendingSignupName = savedName;
  if (savedPromo) state.pendingPromoCode = savedPromo;
} catch (_) {}

// --- TERMS & CONDITIONS / PRIVACY POLICY MODAL ---
function openLegalModal(type) {
  const modal = document.getElementById('legal-modal');
  const titleEl = document.getElementById('legal-modal-title');
  const bodyEl = document.getElementById('legal-modal-body');
  if (!modal || !titleEl || !bodyEl) return;

  const t = I18N[currentLang] || I18N.en;
  if (type === 'terms') {
    titleEl.textContent = t.termsTitle;
    bodyEl.innerHTML = t.termsBodyHtml;
  } else {
    titleEl.textContent = t.privacyTitle;
    bodyEl.innerHTML = t.privacyBodyHtml;
  }
  modal.classList.remove('hidden');
}

function renderRulesSheet() {
  const body = document.getElementById('rules-modal-body');
  if (!body) return;
  const c = getCfg();
  const rt = rTr();
  const rowsHtml = Array.from({ length: 10 }, (_, i) => i + 1).map((n) => {
    const row = c.payoutTable[n] || {};
    const entries = Object.entries(row)
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([k, m]) => `${k}: <strong>${m}x</strong>`)
      .join(' · ');
    return `<tr><td class="mono"><strong>${n}</strong></td><td dir="ltr">${entries}</td></tr>`;
  }).join('');
  body.innerHTML = `
    <p style="margin:0 0 8px;">${escapeHtml(rt.rulesIntro(c))}</p>
    <div class="rules-kpi-grid">
      <div class="rules-kpi-card"><small>${escapeHtml(rt.kpiMinMax)}</small><strong class="mono">${formatNumConfig(c.minStake)} – ${formatNumConfig(c.maxStake)} IQD</strong></div>
      <div class="rules-kpi-card"><small>${escapeHtml(rt.kpiSets)}</small><strong class="mono">${c.maxBetsPerUserPerRound}</strong></div>
      <div class="rules-kpi-card"><small>${escapeHtml(rt.kpiRoundStake)}</small><strong class="mono">${formatIqdConfig(c.maxStakePerUserPerRound)}</strong></div>
      <div class="rules-kpi-card"><small>${escapeHtml(rt.kpiUserCap)}</small><strong class="mono">${formatIqdConfig(c.maxPayoutPerUserPerRound)}</strong></div>
      <div class="rules-kpi-card"><small>${escapeHtml(rt.kpiRoundCap)}</small><strong class="mono">${formatIqdConfig(c.maxPayoutPerRound)}</strong></div>
      <div class="rules-kpi-card"><small>${escapeHtml(rt.kpiReveal)}</small><strong class="mono">${c.ballRevealSeconds}s</strong></div>
    </div>
    <p class="slip-cap-note" style="margin-bottom:10px;">${escapeHtml(rt.capNote(c))}</p>
    <div class="rules-table-wrap">
      <table class="rules-payout-table">
        <thead><tr><th>${escapeHtml(rt.picksCol)}</th><th>${escapeHtml(rt.multsCol)}</th></tr></thead>
        <tbody>${rowsHtml}</tbody>
      </table>
    </div>
  `;
}

function openRulesModal() {
  renderRulesSheet();
  document.getElementById('rules-modal')?.classList.remove('hidden');
}

document.getElementById('btn-open-rules')?.addEventListener('click', openRulesModal);
document.getElementById('btn-close-rules')?.addEventListener('click', () => document.getElementById('rules-modal')?.classList.add('hidden'));
document.getElementById('btn-done-rules')?.addEventListener('click', () => document.getElementById('rules-modal')?.classList.add('hidden'));

document.getElementById('btn-cancel-terms-accept')?.addEventListener('click', () => {
  state.pendingTermsDrafts = null;
  document.getElementById('terms-accept-modal')?.classList.add('hidden');
});
document.getElementById('btn-confirm-terms-accept')?.addEventListener('click', async () => {
  const cb = document.getElementById('terms-accept-checkbox');
  const errEl = document.getElementById('terms-accept-error');
  if (!cb?.checked) {
    if (errEl) {
      errEl.textContent = rTr().termsAcceptErr;
      errEl.classList.remove('hidden');
    }
    return;
  }
  errEl?.classList.add('hidden');
  try {
    await updateOwnProfileFields(state.user.uid, { termsAcceptedAt: true });
    if (state.profile) state.profile.termsAcceptedAt = { seconds: Math.floor(Date.now() / 1000) };
    document.getElementById('terms-accept-modal')?.classList.add('hidden');
    const pending = state.pendingTermsDrafts;
    state.pendingTermsDrafts = null;
    if (pending && pending.length) {
      await placeDrafts(pending);
    }
  } catch (err) {
    if (errEl) {
      errEl.textContent = formatFriendlyError(err, 'save');
      errEl.classList.remove('hidden');
    }
  }
});

// Keep href links navigating directly to /terms.html and /privacy.html; close modal button stays wired
document.getElementById('btn-close-legal')?.addEventListener('click', () => document.getElementById('legal-modal')?.classList.add('hidden'));
document.getElementById('btn-accept-legal')?.addEventListener('click', () => document.getElementById('legal-modal')?.classList.add('hidden'));

// --- PER-USER COLD-START HYDRATION SNAPSHOT (display-only cache; Supabase RLS/RPC stays 100% authoritative) ---
const USER_SNAP_PREFIX = 'novakeno_user_snap_v1:';
const LAST_UID_KEY = 'novakeno_last_uid_v1';
let lastSnapWriteMs = 0;

function readActiveSupabaseTokenUid() {
  try {
    if (typeof localStorage === 'undefined') return null;
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (!k || !/^sb-.*-auth-token$/.test(k)) continue;
      const raw = localStorage.getItem(k);
      if (!raw) continue;
      const parsed = JSON.parse(raw);
      const uid = parsed?.user?.id || parsed?.currentSession?.user?.id || null;
      if (uid && typeof uid === 'string') return uid;
    }
  } catch (_) {}
  return null;
}

function readUserSnapshot(uid) {
  if (!uid || typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`${USER_SNAP_PREFIX}${uid}`);
    if (!raw) return null;
    const snap = JSON.parse(raw);
    if (!snap || snap.userId !== uid) return null;
    return snap;
  } catch (_) {
    return null;
  }
}

function writeUserSnapshot(uid, force = false) {
  if (!uid || typeof localStorage === 'undefined' || !state.profile) return;
  const now = Date.now();
  if (!force && now - lastSnapWriteMs < 400) return;
  lastSnapWriteMs = now;
  try {
    const p = state.profile;
    const liveBal = balanceStore.version >= 0
      ? balanceStore.balance
      : (Number.isFinite(state.displayedBalance) ? state.displayedBalance : Number(p.balance || 0));
    const settledTickets = (state.tickets || []).filter((t) => t.status === 'WIN' || t.status === 'LOST');
    const calcWagered = settledTickets.reduce((s, t) => s + Number(t.stake || 0), 0);
    const calcWon = settledTickets.reduce((s, t) => s + Number(t.payout || 0), 0);
    const calcWins = settledTickets.filter((t) => t.status === 'WIN').length;
    const calcBestMult = settledTickets.reduce((m, t) => Math.max(m, Number(t.multiplier || 0)), 0);

    const payload = {
      userId: uid,
      displayName: String(p.displayName || state.user?.displayName || 'Nova Player').slice(0, 80),
      username: p.username || null,
      email: String(p.email || state.user?.email || '').slice(0, 120),
      avatarUrl: p.avatarUrl || state.user?.photoURL || null,
      role: p.role || 'player',
      status: p.status || 'active',
      balance: Math.max(0, Math.round(Number(liveBal || 0))),
      gamesPlayed: Math.max(Number(p.gamesPlayed || 0), settledTickets.length),
      gamesWon: Math.max(Number(p.gamesWon || 0), calcWins),
      totalWagered: Math.max(Number(p.totalWagered || 0), calcWagered),
      totalWon: Math.max(Number(p.totalWon || 0), calcWon),
      bestMultiplier: Math.max(Number(p.bestMultiplier || 0), calcBestMult),
      isAdmin: Boolean(state.isAdmin),
      isProAdmin: Boolean(state.isProAdmin),
      isNormalAdmin: Boolean(state.isNormalAdmin),
      adminBalance: Math.max(0, Number(state.adminBalance || 0)),
      savedAt: now
    };
    localStorage.setItem(`${USER_SNAP_PREFIX}${uid}`, JSON.stringify(payload));
    localStorage.setItem(LAST_UID_KEY, uid);
  } catch (_) {}
}

function clearUserSnapshot(uid) {
  if (typeof localStorage === 'undefined') return;
  try {
    const target = uid || localStorage.getItem(LAST_UID_KEY);
    if (target) localStorage.removeItem(`${USER_SNAP_PREFIX}${target}`);
    localStorage.removeItem(LAST_UID_KEY);
  } catch (_) {}
}

function setDashboardHydrating(isLoading) {
  state.isHydratingUser = Boolean(isLoading);
  const dash = document.getElementById('tab-dashboard');
  if (dash) dash.classList.toggle('is-hydrating', Boolean(isLoading));
  const arenaBal = document.getElementById('arena-balance');
  if (arenaBal) arenaBal.classList.toggle('is-hydrating-text', Boolean(isLoading));
}

function applyUserSnapshotToUi(snap) {
  if (!snap || !snap.userId) return false;
  const cachedBal = Math.max(0, Math.round(Number(snap.balance || 0)));
  state.profile = {
    userId: snap.userId,
    displayName: snap.displayName || 'Nova Player',
    username: snap.username || null,
    email: snap.email || '',
    avatarUrl: snap.avatarUrl || null,
    role: snap.role || 'player',
    status: snap.status || 'active',
    balance: cachedBal,
    totalWagered: Number(snap.totalWagered || 0),
    totalWon: Number(snap.totalWon || 0),
    gamesPlayed: Number(snap.gamesPlayed || 0),
    gamesWon: Number(snap.gamesWon || 0),
    bestMultiplier: Number(snap.bestMultiplier || 0),
    fromCache: true
  };
  state.displayedBalance = cachedBal;
  state.isAdmin = Boolean(snap.isAdmin);
  state.isProAdmin = Boolean(snap.isProAdmin);
  state.isNormalAdmin = Boolean(snap.isNormalAdmin);
  state.adminBalance = Math.max(0, Number(snap.adminBalance || 0));

  document.getElementById('nav-tab-admin')?.classList.toggle('hidden', !state.isAdmin);
  setDashboardHydrating(false);
  const balText = formatIqd(cachedBal);
  ['arena-balance', 'dash-top-balance', 'dash-balance', 'deposit-current-balance', 'withdraw-current-balance', 'drawer-user-balance']
    .forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = balText;
    });
  if (typeof renderDashboard === 'function') renderDashboard();
  if (typeof applyAdminRoleUi === 'function') applyAdminRoleUi();
  return true;
}

// Frame-0 pre-hydration before async auth session resolves (prevents 0 IQD / Nova Player flash)
(() => {
  try {
    const tokenUid = readActiveSupabaseTokenUid();
    const lastUid = typeof localStorage !== 'undefined' ? localStorage.getItem(LAST_UID_KEY) : null;
    if (tokenUid && tokenUid === lastUid) {
      const snap = readUserSnapshot(tokenUid);
      if (snap) applyUserSnapshotToUi(snap);
      else setDashboardHydrating(true);
    } else if (tokenUid) {
      const snap = readUserSnapshot(tokenUid);
      if (snap) applyUserSnapshotToUi(snap);
      else setDashboardHydrating(true);
    }
  } catch (_) {}
})();

function forceKickBlockedUser(reasonText) {
  if (state.user?.uid) clearUserSnapshot(state.user.uid);
  setDashboardHydrating(false);
  resetAdminSessionStateAndDom();
  switchNavTab('arena');
  const errBox = document.getElementById('auth-error-box');
  if (errBox && reasonText) {
    errBox.textContent = reasonText;
    errBox.classList.remove('hidden');
  }
  signOutSession().catch(() => {});
}

let authInitializedForAd = false;
let prevAuthUidForAd = null;

let guestRoundsUnsub = null;

function openLoginForRedirect(target = null, noticeText = '') {
  if (target) state.pendingRedirect = target;
  state.guestOpenedAuth = true;
  const errBox = document.getElementById('auth-error-box');
  if (errBox) {
    if (noticeText) {
      errBox.textContent = noticeText;
      errBox.classList.remove('hidden');
    } else {
      errBox.textContent = '';
      errBox.classList.add('hidden');
    }
  }
  transitionToAuthView();
}

function stopGuestRoundsSubscription() {
  if (typeof guestRoundsUnsub === 'function') {
    try { guestRoundsUnsub(); } catch (_) {}
    guestRoundsUnsub = null;
  }
}

function ensureStudioRendererInstance() {
  if (studioRenderer) {
    try { studioRenderer.setActive?.(state.activeNavTab === 'arena'); } catch (_) {}
    return;
  }
  try {
    const studioCanvas = document.getElementById('keno-studio-canvas');
    if (studioCanvas) {
      studioRenderer = new KenoStudioRenderer(studioCanvas, {
        onBallLaunch: () => {
          kenoAudio.playBallLaunch();
        },
        onBallAnnounce: (_announcedCount, ballNum) => {
          if (!state.isDrawing || !state.queueBalls.length) return;
          kenoAudio.announceBallNumber(ballNum, String(state.drawingRoundNumber || state.globalRoundNumber || ''));
        },
        onRevealChange: (revealedCount, ballNum) => {
          if (!state.isDrawing || !state.queueBalls.length) return;
          const prevCount = state.revealedBalls.length;
          state.revealedBalls = state.queueBalls.slice(0, revealedCount);
          state.lastPopBall = ballNum;
          if (revealedCount > prevCount) {
            kenoAudio.playBallReveal(revealedCount);
            if (revealedCount === prevCount + 1) {
              kenoAudio.announceBallNumber(ballNum, String(state.drawingRoundNumber || state.globalRoundNumber || ''));
            }
          }
          renderStudioAndActiveSets();
          renderKenoGrid();
        },
        onBallLand: () => {
          kenoAudio.playBallClack();
        },
        onRoundAnimationComplete: async (roundNum) => {
          if (!state.user || settledRoundsDone.has(Number(roundNum))) return;
          const balls = await ensureGlobalRoundNumbers(roundNum);
          if (balls && balls.length === 20) {
            await settlePendingTickets(roundNum, balls, state.config.happyHourMultiplier || 1.0);
          }
        }
      });
      studioRenderer.setActive?.(state.activeNavTab === 'arena');
    }
  } catch (err) {
    console.warn('Studio canvas init skipped safely:', err?.message || err);
  }
}

function ensureGuestLiveEngine() {
  if (state.user) return;
  ensureStudioRendererInstance();
  try { updateStudioDockUi(); } catch (_) {}
  try { syncServerClock(true).catch(() => {}); } catch (_) {}
  if (!guestRoundsUnsub) {
    try {
      guestRoundsUnsub = subscribeRounds((rounds) => {
        if (state.user) return;
        state.rounds = rounds;
        state.rounds.forEach((r) => {
          if (Array.isArray(r.drawnNumbers) && r.drawnNumbers.length === 20) {
            roundNumbersCache.set(Number(r.roundNumber), r.drawnNumbers);
          }
        });
        renderStudioAndActiveSets();
        renderHistorySection();
        renderOutcomeSection();
      });
    } catch (_) {}
  }
  try {
    renderKenoGrid();
    renderBetSlipControls();
    renderOutcomeSection();
    renderHistorySection();
    renderStudioAndActiveSets();
    syncLiveClockTick();
  } catch (_) {}
}

function applyGuestModeUi() {
  const isGuest = !state.user;
  const isAdmin = Boolean(state.user && state.isAdmin);
  const isPro = Boolean(isAdmin && state.isProAdmin);
  const sbHidden = typeof isSportsbookNavHidden === 'function' && isSportsbookNavHidden();
  const canShowSb = isGuest ? !sbHidden : (isPro && !sbHidden);
  const canAccessSbTab = canShowSb || (isPro && Boolean(state.adminSportsbookPreview));
  const casinoVisible = !isGuest && typeof isCasinoVisibleToUsers === 'function' && isCasinoVisibleToUsers();
  const c = (typeof getStage1Copy === 'function') ? getStage1Copy(currentLang) : {};

  document.body?.classList?.toggle('guest-mode', isGuest);

  // Header & Arena account-bound elements
  document.getElementById('btn-open-notifications')?.classList.toggle('hidden', isGuest);
  document.querySelector('.wallet-strip .wallet-left')?.classList.toggle('hidden', isGuest);
  document.getElementById('btn-open-promo')?.classList.toggle('hidden', isGuest);
  document.querySelector('.jackpot-strip')?.classList.toggle('hidden', isGuest);
  if (isGuest) {
    document.getElementById('active-sets-panel')?.classList.add('hidden');
    document.getElementById('rebet-last-round-bar')?.classList.add('hidden');
  }

  // History tabs: guests see public LAST RESULTS only (no empty personal bets/wins)
  const histBets = document.getElementById('tab-history-bets');
  const histResults = document.getElementById('tab-history-results');
  const histWins = document.getElementById('tab-history-wins');
  histBets?.classList.toggle('hidden', isGuest);
  histWins?.classList.toggle('hidden', isGuest);
  if (isGuest && state.historyTab !== 'results') {
    state.historyTab = 'results';
    histBets?.classList.remove('active');
    histWins?.classList.remove('active');
    histResults?.classList.add('active');
  }

  // Bottom navigation tabs
  document.getElementById('nav-tab-login')?.classList.toggle('hidden', !isGuest);
  document.getElementById('nav-tab-dashboard')?.classList.toggle('hidden', isGuest);
  document.getElementById('nav-tab-sportsbook')?.classList.toggle('hidden', !canShowSb);
  if (!canAccessSbTab && state.activeNavTab === 'sportsbook') {
    document.getElementById('tab-sportsbook')?.classList.add('hidden');
    document.getElementById('btn-sb-fab-slip')?.classList.add('hidden');
    document.getElementById('fb-betslip-modal')?.classList.add('hidden');
    if (typeof stopFootballAutoRefresh === 'function') stopFootballAutoRefresh();
    if (typeof clearSportsbookUrlParam === 'function') clearSportsbookUrlParam();
    if (typeof switchNavTab === 'function') switchNavTab('arena', true);
  }
  document.getElementById('nav-tab-casino')?.classList.toggle('hidden', !casinoVisible);
  document.getElementById('nav-tab-admin')?.classList.toggle('hidden', isGuest || !isAdmin || casinoVisible);

  const navLoginEl = document.getElementById('nav-tab-login');
  if (navLoginEl && c.loginNav) navLoginEl.textContent = c.loginNav;

  // Sportsbook view-only controls for guests
  document.getElementById('fb-wallet-strip')?.classList.toggle('hidden', isGuest);
  document.getElementById('fb-tab-btn-bets')?.classList.toggle('hidden', isGuest);
  if (isGuest) {
    document.getElementById('fb-tab-btn-control')?.classList.add('hidden');
    document.getElementById('fb-tab-btn-monitor')?.classList.add('hidden');
  }

  // Side drawer: guests see ONLY Rules, Language, Theme, Terms, Privacy, and Login / Sign up
  document.querySelector('.side-drawer-user')?.classList.toggle('hidden', isGuest);
  document.getElementById('drawer-item-admin-pro')?.classList.toggle('hidden', isGuest || !(isAdmin && casinoVisible));
  document.getElementById('drawer-item-profile')?.classList.toggle('hidden', isGuest);
  document.getElementById('drawer-item-change-pw')?.classList.toggle('hidden', isGuest || !isCurrentUserPasswordAccount());
  document.getElementById('drawer-item-transactions')?.classList.toggle('hidden', isGuest);
  document.getElementById('drawer-item-past-sets')?.classList.toggle('hidden', isGuest);
  document.getElementById('drawer-item-support')?.classList.toggle('hidden', isGuest);
  document.getElementById('drawer-item-telegram-support')?.classList.toggle('hidden', isGuest);
  document.getElementById('drawer-item-rules')?.classList.remove('hidden');
  document.getElementById('drawer-item-login')?.classList.toggle('hidden', !isGuest);
  document.getElementById('drawer-item-logout')?.classList.toggle('hidden', isGuest);

  const loginBtnLbl = document.getElementById('drawer-lbl-login');
  if (loginBtnLbl && c.loginSignup) loginBtnLbl.textContent = c.loginSignup;
  const rulesLbl = document.getElementById('drawer-lbl-rules');
  if (rulesLbl && c.rules) rulesLbl.textContent = c.rules;
  const backKenoLbl = document.getElementById('auth-back-keno-label');
  if (backKenoLbl && c.backToLiveKeno) backKenoLbl.textContent = c.backToLiveKeno;
  const backKenoBtn = document.getElementById('btn-auth-back-keno');
  if (backKenoBtn && c.backToLiveKeno) backKenoBtn.setAttribute('aria-label', c.backToLiveKeno);
}

function transitionToShellView() {
  const authView = document.getElementById('auth-view');
  const shellView = document.getElementById('shell-view');
  try { hideAllAuthModals(); } catch (_) {}
  const errBox = document.getElementById('auth-error-box');
  if (errBox) {
    errBox.textContent = '';
    errBox.classList.add('hidden');
  }
  state.guestOpenedAuth = false;
  if (authView) authView.classList.add('hidden');
  if (shellView) shellView.classList.remove('hidden');
  document.documentElement.classList.remove('auth-active', 'auth-restoring');
  document.body?.classList.remove('auth-active');
  try { applyGuestModeUi(); } catch (_) {}
  try { updateChromeThemeState(); } catch (_) {}
}

function transitionToAuthView() {
  const authView = document.getElementById('auth-view');
  const shellView = document.getElementById('shell-view');
  if (authView) authView.classList.remove('hidden');
  if (shellView) shellView.classList.add('hidden');
  document.documentElement.classList.remove('auth-restoring');
  document.documentElement.classList.add('auth-active');
  document.body?.classList.add('auth-active');
  try { updateChromeThemeState(); } catch (_) {}
}

// Surface any OAuth redirect error cleanly on the auth screen instead of failing silently
try {
  const pendingOAuthErr = consumePendingAuthUrlError();
  if (pendingOAuthErr) {
    const errBox = document.getElementById('auth-error-box');
    if (errBox) {
      errBox.textContent = formatAuthError(pendingOAuthErr);
      errBox.classList.remove('hidden');
    }
  }
} catch (_) {}

// Recover cleanly if Safari iOS restores from bfcache or resumes from background with stale auth screen visible
function recoverShellVisibilityIfSignedIn() {
  if (!state.user) return false;
  const authView = document.getElementById('auth-view');
  const shellView = document.getElementById('shell-view');
  const stuckOnAuth = (authView && !authView.classList.contains('hidden')) || (shellView && shellView.classList.contains('hidden'));
  if (stuckOnAuth) {
    transitionToShellView();
    try { renderMaintenanceUi(); } catch (_) {}
    return true;
  }
  return false;
}

function recoverAndRecheckOnResume(fromBfcache = false) {
  try {
    if (fromBfcache && !window.__nkAppBooted) {
      window.location.reload();
      return;
    }
    if (state.user) {
      recoverShellVisibilityIfSignedIn();
      try { syncServerClock(false).catch(() => {}); } catch (_) {}
      try { balanceStore.refresh().catch(() => {}); } catch (_) {}
    } else {
      recheckAuthSessionOnResume({ force: fromBfcache }).catch(() => {});
    }
  } catch (_) {}
}

window.addEventListener('pageshow', (ev) => recoverAndRecheckOnResume(Boolean(ev?.persisted)));
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') recoverAndRecheckOnResume(false);
});
window.addEventListener('focus', () => recoverAndRecheckOnResume(false));
window.addEventListener('online', () => recoverAndRecheckOnResume(false));

async function handleAuthSessionTransition(user) {
  const myGen = ++activeSessionGen;
  try {
    state.unsubs.forEach((u) => { try { u(); } catch (_) {} });
    state.unsubs = [];
    state.adminUnsubs.forEach((u) => { try { u(); } catch (_) {} });
    state.adminUnsubs = [];
    state.adminListenersAttached = false;
    try { balanceStore.reset(); } catch (_) {}
    state.user = user || null;
    state.profile = null;
    state.isAdmin = false;
    state.isProAdmin = false;
    state.isNormalAdmin = false;
    state.adminBalance = 0;
    state.adminDoc = null;
    state.adminMembers = [];
    state.adminUsers = [];
    state.adminWalletRequests = [];
    state.balanceLogs = [];
    state.adminListenerMode = '';
    state.adminPage = 'hub';
    state.tickets = [];
    state.walletRequests = [];
    state.userBalanceLogs = [];
    state.userRedeemedPromos = [];
    state.isDrawing = false;
    state.drawingRoundNumber = null;
    state.queueBalls = [];
    state.revealedBalls = [];
    state.lastPopBall = null;
    state.userNotificationsOwn = [];
    state.userNotificationsAll = [];
    state.notifications = [];
    state.adminNotifications = [];
    state.notificationsSyncedOwn = false;
    state.notificationsSyncedAll = false;
    if (state.notifToastTimer) {
      clearTimeout(state.notifToastTimer);
      state.notifToastTimer = null;
    }
    if (typeof state.supportThreadUnsub === 'function') {
      try { state.supportThreadUnsub(); } catch (_) {}
      state.supportThreadUnsub = null;
    }
    if (typeof state.adminThreadUnsub === 'function') {
      try { state.adminThreadUnsub(); } catch (_) {}
      state.adminThreadUnsub = null;
    }
    if (typeof state.userSupportUnsub === 'function') {
      try { state.userSupportUnsub(); } catch (_) {}
      state.userSupportUnsub = null;
    }
    state.supportChat = null;
    state.supportMessages = [];
    state.supportClearedAtMs = 0;
    state.supportClearedIds = [];
    state.supportSessionCleared = false;
    state.adminSupportChats = [];
    state.selectedAdminChatId = '';
    state.adminSupportMessages = [];
    document.getElementById('app-live-notif-toast')?.classList.add('hidden');
    document.getElementById('support-chat-modal')?.classList.add('hidden');
  } catch (cleanupErr) {
    console.warn('Auth transition cleanup warning:', cleanupErr?.message || cleanupErr);
  }

  const isFreshSignIn = authInitializedForAd && Boolean(user) && user.uid !== prevAuthUidForAd;
  const signedOutUid = !user ? prevAuthUidForAd : null;
  authInitializedForAd = true;
  prevAuthUidForAd = user ? user.uid : null;

  if (!user) {
    try { clearUserSnapshot(signedOutUid); } catch (_) {}
    try { setDashboardHydrating(false); } catch (_) {}
    try { resetAdminSessionStateAndDom(); } catch (_) {}
    try { if (typeof switchDashboardPage === 'function') switchDashboardPage('overview', true); } catch (_) {}
    try { switchNavTab('arena', true); } catch (_) {}
    try { syncAudioState(); } catch (_) {}
    if (!state.guestOpenedAuth) transitionToShellView();
    try { applyGuestModeUi(); } catch (_) {}
    try { ensureGuestLiveEngine(); } catch (_) {}
    try { renderMaintenanceUi(); } catch (_) {}
    return;
  }

  // Stop guest-only rounds channel before attaching authenticated session listeners
  stopGuestRoundsSubscription();

  // Consume any intended redirect target saved before opening Login screen
  const pendingRedirect = state.pendingRedirect;
  state.pendingRedirect = null;

  // IMMEDIATELY switch to the authenticated Home Screen so NO secondary UI error can ever trap users on Sign In!
  transitionToShellView();

  try { resetAdminSessionStateAndDom(); } catch (err) { console.warn('resetAdminSessionStateAndDom warning:', err?.message || err); }
  // Preserve current URL / refresh route OR intended guest redirect!
  const _bootRoute = (typeof captureInitialBootRoute === 'function') ? captureInitialBootRoute() : null;
  window.__nkBootRoute = _bootRoute;
  window.__nkBooting = true;
  if (pendingRedirect?.type === 'tab' && pendingRedirect.tab) {
    try { if (typeof switchDashboardPage === 'function') switchDashboardPage('overview', true); } catch (_) {}
    try { switchNavTab(pendingRedirect.tab === 'admin' ? 'arena' : pendingRedirect.tab, false); } catch (_) {}
  } else if (pendingRedirect?.type === 'dash' && pendingRedirect.page) {
    try { if (typeof switchDashboardPage === 'function') switchDashboardPage(pendingRedirect.page, true); } catch (_) {}
    try { switchNavTab('dashboard', false); } catch (_) {}
  } else if (pendingRedirect?.type === 'action' && pendingRedirect.action === 'place_keno_bets') {
    try { switchNavTab('arena', false); } catch (_) {}
    if (state.stagedDrafts.length > 0) {
      setTimeout(() => {
        try {
          setSlipError(null);
          renderBetSlipControls();
          document.getElementById('bet-slip-modal')?.classList.remove('hidden');
        } catch (_) {}
      }, 250);
    }
  } else if (_bootRoute && _bootRoute.tab && _bootRoute.tab !== 'sportsbook') {
    try { if (typeof switchDashboardPage === 'function' && _bootRoute.dashPage) switchDashboardPage(_bootRoute.dashPage); } catch (_) {}
    try { switchNavTab(_bootRoute.tab === 'admin' ? 'arena' : _bootRoute.tab, true); } catch (_) {}
  } else {
    try { if (typeof switchDashboardPage === 'function') switchDashboardPage('overview'); } catch (_) {}
    try { switchNavTab('arena', true); } catch (_) {}
  }
  setTimeout(() => { window.__nkBooting = false; }, 4500);

  // Instant per-user cache-first hydration (zero 0-IQD / Nova Player / missing Admin Pro flash on reload)
  try {
    const cachedSnap = readUserSnapshot(user.uid);
    if (cachedSnap) {
      applyUserSnapshotToUi(cachedSnap);
    } else {
      setDashboardHydrating(true);
      document.getElementById('nav-tab-admin')?.classList.add('hidden');
    }
  } catch (snapErr) {
    console.warn('Snapshot hydration warning:', snapErr?.message || snapErr);
    try { setDashboardHydrating(false); } catch (_) {}
  }

  // Instant recognition for bootstrap Pro Admin so they never see a flash of Maintenance or hidden Admin tab
  try {
    if ((user.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified) {
      state.isAdmin = true;
      state.isProAdmin = true;
      document.getElementById('nav-tab-admin')?.classList.remove('hidden');
      if (typeof applyAdminRoleUi === 'function') applyAdminRoleUi();
      if (typeof ensureGlobalAutoSettleLoop === 'function') ensureGlobalAutoSettleLoop();
    }
  } catch (_) {}

  // Guarantee shell remains visible even if any helper toggled classes
  transitionToShellView();
  try { renderMaintenanceUi(); } catch (_) {}
  try { syncAudioState(); } catch (_) {}
  try { updateAudioToggleUi(); } catch (_) {}
  if (isFreshSignIn) {
    try { showInstallAdBanner(); } catch (_) {}
  }

  ensureStudioRendererInstance();
  try { updateStudioDockUi(); } catch (_) {}

  // Reconcile server clock & profile/role/wallet in parallel for fastest cold-start hydration
  try {
    const [, allowed] = await Promise.all([
      syncServerClock(true).catch(() => {}),
      ensureUserProfile(user)
    ]);
    if (!allowed || myGen !== activeSessionGen) return;
    attachListeners(user);
    syncLiveClockTick();
    try { applyGuestModeUi(); } catch (_) {}
    if (pendingRedirect?.type === 'action' && pendingRedirect.action === 'place_sportsbook_bet' && state.isAdmin && state.isProAdmin) {
      switchNavTab('sportsbook', false);
    } else if (pendingRedirect?.type === 'drawer') {
      if (pendingRedirect.action === 'profile') openProfilePage();
      else if (pendingRedirect.action === 'transactions') openTransactionsPage();
      else if (pendingRedirect.action === 'support') openSupportChatModal();
      else if (pendingRedirect.action === 'change_pw' && isCurrentUserPasswordAccount()) openChangePasswordPage();
      else if (pendingRedirect.action === 'past_sets') {
        renderPastSetsModal();
        document.getElementById('past-sets-modal')?.classList.remove('hidden');
      } else if (pendingRedirect.action === 'promo') {
        document.getElementById('promo-modal')?.classList.remove('hidden');
      }
    }
  } catch (syncErr) {
    console.warn('Session sync warning:', syncErr?.message || syncErr);
  }
}

onAuthSessionChanged((user) => {
  handleAuthSessionTransition(user).catch((err) => {
    console.warn('Auth session transition caught:', err?.message || err);
    if (user) transitionToShellView();
  });
});

// Mark app module successfully booted so the index.html wake-up watchdog stands down
try {
  window.__nkAppBooted = true;
  if (window.__nkBootWatchdog) {
    clearTimeout(window.__nkBootWatchdog);
    window.__nkBootWatchdog = null;
  }
} catch (_) {}

async function ensureUserProfile(user) {
  const cleanEmail = (user.email || '').trim().slice(0, 120);
  try {
    const { deleted, profile, roleRow } = await fetchUserProfileAndRole(user.uid);
    if (deleted) {
      clearUserSnapshot(user.uid);
      forceKickBlockedUser('This account has been deleted by an administrator.');
      return false;
    }

    if (profile) {
      state.profile = { ...profile, fromCache: false };
      if (state.profile.status === 'banned' || state.profile.status === 'suspended') {
        clearUserSnapshot(user.uid);
        forceKickBlockedUser('Your account has been banned or suspended by an administrator.');
        return false;
      }
      if (state.pendingSignupName && state.profile.displayName !== state.pendingSignupName) {
        const cleanName = state.pendingSignupName.trim().slice(0, 50);
        state.pendingSignupName = null;
        if (cleanName) {
          await updateOwnProfileFields(user.uid, { displayName: cleanName }).catch(() => {});
          state.profile.displayName = cleanName;
        }
      }
    } else if (!state.profile) {
      state.profile = {
        userId: user.uid,
        displayName: user.displayName || 'Nova Player',
        email: cleanEmail,
        role: 'player',
        status: 'active',
        balance: balanceStore.balance,
        totalWagered: 0,
        totalWon: 0,
        gamesPlayed: 0,
        gamesWon: 0,
        bestMultiplier: 0
      };
    }

    const isBootAdmin = cleanEmail.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified;
    state.adminDoc = roleRow;
    if (isBootAdmin) {
      state.isAdmin = true;
      state.isProAdmin = true;
      state.isNormalAdmin = false;
    } else if (roleRow && !roleRow.disabled) {
      state.isAdmin = true;
      state.isProAdmin = roleRow.adminTier === 'pro';
      state.isNormalAdmin = roleRow.adminTier === 'normal';
      state.adminBalance = Math.max(0, Number(roleRow.adminBalance || 0));
    } else {
      state.isAdmin = false;
      state.isProAdmin = false;
      state.isNormalAdmin = false;
      state.adminBalance = 0;
      resetAdminSessionStateAndDom();
      if (state.activeNavTab === 'admin') {
        switchNavTab('arena');
      }
    }
    state.roleResolved = true;
    document.getElementById('nav-tab-admin')?.classList.toggle('hidden', !state.isAdmin);
    applyAdminRoleUi();
    if (state.isProAdmin && typeof ensureGlobalAutoSettleLoop === 'function') {
      ensureGlobalAutoSettleLoop();
    } else if (!state.isProAdmin && typeof stopGlobalAutoSettleLoop === 'function') {
      stopGlobalAutoSettleLoop();
    }
    setDashboardHydrating(false);
    renderDashboard();
    writeUserSnapshot(user.uid, true);

    // Require 18+ Date of Birth for any non-admin Google/legacy user missing dateOfBirth
    if (!isBootAdmin && !state.profile?.dateOfBirth && !state.profile?.createdByAdmin) {
      applyAuthSuiteLanguage();
      document.getElementById('auth-dob-modal')?.classList.remove('hidden');
    } else {
      document.getElementById('auth-dob-modal')?.classList.add('hidden');
    }
  } catch (err) {
    setDashboardHydrating(false);
    setBanner(formatFriendlyError(err, 'sync'));
  }

  if (state.pendingPromoCode) {
    const code = state.pendingPromoCode;
    state.pendingPromoCode = null;
    try {
      await redeemPromoInternal(user.uid, code);
      setBanner(`Welcome bonus added via ${code}!`);
    } catch (_) {}
  }
  return true;
}

async function redeemPromoInternal(_uid, code) {
  const cleanCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (cleanCode.length < 3) throw new Error('Promo code must be 3–24 characters');
  const reward = await applyPromoRpc(cleanCode);
  refreshDashboardData().catch(() => {});
  return reward;
}

function getAdminSeenStorageKey() {
  return `novakeno_admin_seen_${state.user?.uid || 'anon'}`;
}

function getAdminSeenCounts() {
  try {
    const raw = localStorage.getItem(getAdminSeenStorageKey());
    return raw ? JSON.parse(raw) : {};
  } catch (_) {
    return {};
  }
}

function setAdminSeenCount(key, count) {
  const seen = getAdminSeenCounts();
  seen[key] = Math.max(0, Number(count || 0));
  try {
    localStorage.setItem(getAdminSeenStorageKey(), JSON.stringify(seen));
  } catch (_) {}
}

function getAdminRawBadgeCounts() {
  const pendingDeposits = state.adminWalletRequests.filter((r) => r.type === 'DEPOSIT' && r.status === 'PENDING').length;
  const pendingWithdraws = state.adminWalletRequests.filter((r) => r.type === 'WITHDRAW' && r.status === 'PENDING').length;
  const openChatsCount = state.adminSupportChats.filter((c) => c.status !== 'CLOSED').length;
  const closedChatsCount = state.adminSupportChats.filter((c) => c.status === 'CLOSED').length;
  const unreadSupportCount = state.adminSupportChats
    .filter((c) => c.status !== 'CLOSED')
    .reduce((sum, c) => sum + Math.max(0, Number(c.unreadForAdmin || 0)), 0);
  const normalAdminsCount = state.adminMembers.filter((m) => m.adminTier === 'normal').length;
  return {
    deposit: pendingDeposits,
    withdraw: pendingWithdraws,
    payments: state.paymentMethods.length,
    users: state.adminUsers.length,
    'notif-logs': state.adminNotifications.length,
    'support-open': unreadSupportCount > 0 ? unreadSupportCount : openChatsCount,
    'support-closed': closedChatsCount,
    'normal-admins': normalAdminsCount
  };
}

function getUnseenBadgeCount(key, rawVal) {
  const seen = getAdminSeenCounts();
  const prev = Number(seen[key] ?? -1);
  if (prev < 0) return rawVal;
  return rawVal > prev ? (rawVal - prev) : 0;
}

function markAdminPageSeen(page) {
  const raw = getAdminRawBadgeCounts();
  if (Object.prototype.hasOwnProperty.call(raw, page)) {
    setAdminSeenCount(page, raw[page]);
  }
}

function resetAdminSessionStateAndDom() {
  if (typeof stopGlobalAutoSettleLoop === 'function') stopGlobalAutoSettleLoop();
  state.adminPage = 'hub';
  state.adminSportsbookPreview = false;
  try { document.documentElement.classList.remove('sb-admin-preview'); } catch (_) {}
  state.adminDoc = null;
  state.adminBalance = 0;
  state.adminUsers = [];
  state.adminMembers = [];
  state.adminFinanceOverview = null;
  state.adminProfitAnalytics = null;
  state.adminProfitPeriod = 'month';
  state.adminProfitSearch = '';
  if (state.expandedNormalAdminUids?.clear) state.expandedNormalAdminUids.clear();
  state.adminWalletRequests = [];
  state.balanceLogs = [];
  state.adminNotifications = [];
  state.adminSupportChats = [];
  state.selectedAdminChatId = '';
  state.adminSupportMessages = [];
  state.adminListenerMode = '';
  state.adminListenersAttached = false;

  // Hide Admin & Sportsbook tabs and collapse all admin subpages back to hub
  document.getElementById('nav-tab-admin')?.classList.add('hidden');
  document.getElementById('nav-tab-sportsbook')?.classList.add('hidden');
  document.getElementById('tab-sportsbook')?.classList.add('hidden');
  document.getElementById('pro-finance-boxes')?.classList.add('hidden');
  document.getElementById('admin-hub-grid')?.classList.remove('hidden');
  document.getElementById('btn-admin-back-hub')?.classList.add('hidden');
  ['deposit', 'withdraw', 'payments', 'users', 'balance', 'game', 'promos', 'telegram', 'notify', 'notif-logs', 'support', 'normal-admins', 'profit'].forEach((p) => {
    document.getElementById(`admin-page-${p}`)?.classList.add('hidden');
  });

  // Wipe rendered admin lists so zero previous-admin data ever flashes
  [
    'admin-deposit-requests-list',
    'admin-withdraw-requests-list',
    'admin-pm-list',
    'admin-users-list',
    'admin-bal-users-list',
    'admin-balance-logs-list',
    'admin-rtp-audit-list',
    'admin-notif-logs-list',
    'admin-support-user-list',
    'admin-na-list',
    'admin-na-summary-strip',
    'admin-profit-site-grid',
    'admin-profit-split-grid',
    'admin-profit-na-list',
    'fb-matches-list',
    'fb-slip-items',
    'fb-bets-list',
    'fb-detail-body'
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = '';
  });
  if (typeof resetFootballHubRuntimeState === 'function') resetFootballHubRuntimeState();

  // Reset admin hub badges & subtitles
  const navBadge = document.getElementById('nav-tab-admin-badge');
  if (navBadge) {
    navBadge.textContent = '0';
    navBadge.classList.add('hidden');
  }
  [
    'badge-admin-deposit',
    'badge-admin-withdraw',
    'badge-admin-payments',
    'badge-admin-users',
    'badge-admin-notif-logs',
    'badge-admin-support-open',
    'badge-admin-support-closed',
    'badge-admin-normal-admins',
    'badge-admin-profit-rate'
  ].forEach((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.textContent = '0';
      el.classList.add('hidden');
    }
  });
  const tr = I18N[currentLang] || I18N.en;
  const subUsers = document.getElementById('sub-admin-users');
  if (subUsers) subUsers.textContent = `0 ${tr.accountsWord || 'accounts'}`;
  const subDep = document.getElementById('sub-admin-deposit');
  if (subDep) subDep.textContent = `0 ${tr.pendingWord || 'pending'}`;
  const subWd = document.getElementById('sub-admin-withdraw');
  if (subWd) subWd.textContent = `0 ${tr.pendingWord || 'pending'}`;
  const naBal = document.getElementById('normal-admin-bal-value');
  if (naBal) naBal.textContent = formatIqd(0);
  const naUsr = document.getElementById('normal-admin-users-value');
  if (naUsr) naUsr.textContent = '0';

  // Close drawer & any session/admin modals immediately
  const drawer = document.getElementById('side-drawer');
  const backdrop = document.getElementById('side-drawer-backdrop');
  if (drawer) { drawer.classList.remove('open'); drawer.classList.add('hidden'); }
  if (backdrop) { backdrop.classList.remove('open'); backdrop.classList.add('hidden'); }
  document.body?.classList?.remove('drawer-open');
  [
    'admin-balance-modal',
    'admin-normal-bal-modal',
    'admin-support-thread-modal',
    'promo-modal',
    'logout-confirm-modal',
    'rules-modal',
    'terms-accept-modal',
    'support-chat-modal',
    'fb-match-detail-modal',
    'fb-betslip-modal'
  ].forEach((id) => document.getElementById(id)?.classList.add('hidden'));
}

function isSportsbookNavHidden() {
  if (!state._cfgHydrated) {
    try {
      if (typeof localStorage !== 'undefined') {
        const flag = localStorage.getItem(HIDE_SB_NAV_KEY);
        if (flag === '1') return true;
        if (flag === '0') return false;
      }
    } catch (_) {}
  }
  const sc = state.config?.supportChannel || (typeof readSupportChannelCache === 'function' ? readSupportChannelCache() : null);
  if (sc && typeof sc.sportsbookEnabled === 'boolean') return !sc.sportsbookEnabled;
  return true;
}

function isAdminSportsbookPreviewActive() {
  return Boolean(state.user && state.isAdmin && state.isProAdmin && state.adminSportsbookPreview);
}

function canAccessSportsbookTab() {
  const isGuest = !state.user;
  const isPro = Boolean(state.user && state.isAdmin && state.isProAdmin);
  const sbHidden = isSportsbookNavHidden();
  if (isPro && state.adminSportsbookPreview) return true;
  return isGuest ? !sbHidden : (isPro && !sbHidden);
}

function syncAdminSbPreviewBannerUi() {
  const banner = document.getElementById('sb-admin-preview-banner');
  const txt = document.getElementById('sb-admin-preview-text');
  const backBtn = document.getElementById('btn-sb-exit-admin-preview');
  const show = Boolean(isAdminSportsbookPreviewActive() && isSportsbookNavHidden() && state.activeNavTab === 'sportsbook');
  try { document.documentElement.classList.toggle('sb-admin-preview', Boolean(isAdminSportsbookPreviewActive() && state.activeNavTab === 'sportsbook')); } catch (_) {}
  if (banner) banner.classList.toggle('hidden', !show);
  const copy = {
    en: { text: 'Admin Preview — Hidden from site & users', back: 'Back to Admin Pro' },
    kmr: { text: 'پێشدیتنا ئەدمین — ڤەشارتییە ل سایت و ئەپێ', back: 'زڤڕین بۆ ئەدمین پرۆ' },
    ckb: { text: 'پێشبینینی ئەدمین — شاراوەیە لە سایت و ئەپ', back: 'گەڕانەوە بۆ ئەدمین پرۆ' },
    ar: { text: 'معاينة الأدمن — مخفي عن الموقع والمستخدمين', back: 'العودة إلى أدمن برو' }
  }[currentLang] || { text: 'Admin Preview — Hidden from site & users', back: 'Back to Admin Pro' };
  if (txt) txt.textContent = copy.text;
  if (backBtn) backBtn.textContent = copy.back;
}

function applySportsbookVisibilityUi() {
  const hidden = isSportsbookNavHidden();
  if (!hidden && state.adminSportsbookPreview) {
    state.adminSportsbookPreview = false;
  }
  const previewActive = isAdminSportsbookPreviewActive();
  try {
    document.documentElement.classList.toggle('sportsbook-hidden', hidden);
    document.documentElement.classList.toggle('sb-admin-preview', previewActive && state.activeNavTab === 'sportsbook');
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HIDE_SB_NAV_KEY, hidden ? '1' : '0');
    }
  } catch (_) {}
  if (hidden) {
    document.getElementById('nav-tab-sportsbook')?.classList.add('hidden');
    if (!previewActive) {
      document.getElementById('tab-sportsbook')?.classList.add('hidden');
      document.getElementById('btn-sb-fab-slip')?.classList.add('hidden');
      document.getElementById('fb-betslip-modal')?.classList.add('hidden');
    }
  }
  syncAdminSbPreviewBannerUi();
  syncSportsbookNavToggleUi();
  if (typeof applyAdminRoleUi === 'function') {
    try { applyAdminRoleUi(); } catch (_) {}
  }
}

function syncSportsbookNavToggleUi() {
  const hidden = isSportsbookNavHidden();
  const btn = document.getElementById('btn-pro-toggle-sportsbook-nav');
  const statusEl = document.getElementById('pro-sb-nav-status');
  const cfgChk = document.getElementById('fb-cfg-hide-nav');
  if (btn) {
    btn.classList.toggle('is-hidden', hidden);
    btn.setAttribute('aria-pressed', hidden ? 'true' : 'false');
  }
  if (statusEl) {
    const label = {
      en: hidden ? 'Hidden' : 'Visible',
      kmr: hidden ? 'ڤەشارتییە' : 'دیارە',
      ckb: hidden ? 'شاراوەیە' : 'دیارە',
      ar: hidden ? 'مخفي' : 'ظاهر'
    }[currentLang] || (hidden ? 'Hidden' : 'Visible');
    statusEl.textContent = label;
  }
  if (cfgChk && document.activeElement !== cfgChk) cfgChk.checked = hidden;
}

async function setSportsbookNavHidden(hide) {
  const next = Boolean(hide);
  const nextEnabled = !next;
  try {
    document.documentElement.classList.toggle('sportsbook-hidden', next);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HIDE_SB_NAV_KEY, next ? '1' : '0');
    }
  } catch (_) {}
  const baseChannel = typeof getActiveSupportChannel === 'function'
    ? getActiveSupportChannel()
    : (state.config?.supportChannel || DEFAULT_SUPPORT_CHANNEL);
  const nextChannel = normalizeSupportChannel({
    ...baseChannel,
    sportsbookEnabled: nextEnabled
  });
  if (state.config) state.config.supportChannel = nextChannel;
  try { localStorage.setItem(SUPPORT_CHANNEL_LS_KEY, JSON.stringify(nextChannel)); } catch (_) {}
  syncSportsbookNavToggleUi();
  applyAdminRoleUi();
  if (state.isProAdmin && state.user?.uid) {
    try {
      const res = await saveSupportChannelRow(nextChannel, state.user.uid);
      if (state.config && res?.supportChannel) state.config.supportChannel = res.supportChannel;
      try { localStorage.setItem(SUPPORT_CHANNEL_LS_KEY, JSON.stringify(state.config?.supportChannel || nextChannel)); } catch (_) {}
      applySportsbookVisibilityUi();
    } catch (err) {
      console.warn('setSportsbookNavHidden save error:', err?.message || err);
    }
  }
}

function syncCasinoNavLayout() {
  if (!state.user) {
    document.body.classList.remove('casino-nav-active');
    document.getElementById('nav-tab-casino')?.classList.add('hidden');
    document.getElementById('drawer-item-admin-pro')?.classList.add('hidden');
    document.getElementById('nav-tab-admin')?.classList.add('hidden');
    return;
  }
  const isAdmin = Boolean(state.isAdmin);
  const isPro = Boolean(isAdmin && state.isProAdmin);
  const casinoVisible = typeof isCasinoVisibleToUsers === 'function' && isCasinoVisibleToUsers();
  document.body.classList.toggle('casino-nav-active', casinoVisible);
  document.getElementById('nav-tab-casino')?.classList.toggle('hidden', !casinoVisible);
  // Keep Admin Pro accessible inside Menu ☰ when Casino occupies the 4th bottom slot
  document.getElementById('drawer-item-admin-pro')?.classList.toggle('hidden', !(isAdmin && casinoVisible));
  document.getElementById('nav-tab-admin')?.classList.toggle('hidden', !isAdmin || casinoVisible);
  const drawerAdminLabel = document.getElementById('drawer-lbl-admin-pro');
  if (drawerAdminLabel) {
    const tr = I18N[currentLang] || I18N.en;
    drawerAdminLabel.textContent = (isAdmin && !isPro && state.isNormalAdmin)
      ? (tr.roleAdminNormal || 'Normal Admin')
      : (tr.navAdmin || 'Admin Pro');
  }
  if (!casinoVisible && !isPro && state.activeNavTab === 'casino') {
    document.getElementById('tab-casino')?.classList.add('hidden');
    if (typeof switchNavTab === 'function') switchNavTab('arena');
  }
}

function applyAdminRoleUi() {
  const isGuest = !state.user;
  const isAdmin = Boolean(state.user && state.isAdmin);
  const isPro = Boolean(isAdmin && state.isProAdmin);
  const isNormal = Boolean(isAdmin && state.isNormalAdmin && !isPro);
  const sbHidden = isSportsbookNavHidden();
  const canShowSb = isGuest ? !sbHidden : (isPro && !sbHidden);
  const canAccessSbTab = canAccessSportsbookTab();
  syncCasinoNavLayout();
  document.getElementById('nav-tab-sportsbook')?.classList.toggle('hidden', !canShowSb);
  syncAdminSbPreviewBannerUi();
  syncSportsbookNavToggleUi();
  try { applyGuestModeUi(); } catch (_) {}
  if (!isAdmin) {
    document.getElementById('tab-admin')?.classList.add('hidden');
    if (state.activeNavTab === 'admin') {
      switchNavTab('arena');
    }
  }
  if (!canAccessSbTab && state.activeNavTab === 'sportsbook') {
    document.getElementById('tab-sportsbook')?.classList.add('hidden');
    document.getElementById('btn-sb-fab-slip')?.classList.add('hidden');
    document.getElementById('fb-betslip-modal')?.classList.add('hidden');
    if (typeof stopFootballAutoRefresh === 'function') stopFootballAutoRefresh();
    switchNavTab('arena');
  }
  document.querySelectorAll('[data-pro-only="true"]').forEach((el) => {
    if (el.id === 'pro-finance-boxes') {
      el.classList.toggle('hidden', !(isPro && state.adminPage === 'hub'));
    } else if (el.id === 'pro-casino-admin-wrap') {
      el.classList.toggle('hidden', !(isPro && state.adminPage === 'game'));
    } else if (el.id === 'pro-unresolved-bets-wrap') {
      const hasUnres = Array.isArray(fbState?.unresolvedMatches) && fbState.unresolvedMatches.length > 0;
      el.classList.toggle('hidden', !(isPro && state.adminPage === 'game' && hasUnres));
    } else if (el.id === 'sb-unres-alert-banner') {
      const hasUnres = Array.isArray(fbState?.unresolvedMatches) && fbState.unresolvedMatches.length > 0;
      el.classList.toggle('hidden', !(isPro && hasUnres));
    } else if (el.id === 'fb-unresolved-panel') {
      const hasUnres = Array.isArray(fbState?.unresolvedMatches) && fbState.unresolvedMatches.length > 0;
      if (!isPro || !hasUnres) el.classList.add('hidden');
    } else if (el.id === 'nav-tab-sportsbook') {
      el.classList.toggle('hidden', !canShowSb);
    } else if (el.id === 'tab-sportsbook') {
      el.classList.toggle('hidden', !(canAccessSbTab && state.activeNavTab === 'sportsbook'));
    } else if (el.id === 'sb-admin-preview-banner') {
      el.classList.toggle('hidden', !(isAdminSportsbookPreviewActive() && sbHidden && state.activeNavTab === 'sportsbook'));
    } else if (el.id === 'fb-view-control') {
      const curTab = typeof fbState !== 'undefined' ? fbState.tab : 'matches';
      el.classList.toggle('hidden', !(isPro && curTab === 'control'));
    } else if (el.id === 'fb-view-monitor') {
      const curTab = typeof fbState !== 'undefined' ? fbState.tab : 'matches';
      el.classList.toggle('hidden', !(isPro && curTab === 'monitor'));
    } else if (el.id === 'btn-fb-detail-suspend') {
      const hasMatch = typeof fbState !== 'undefined' && Boolean(fbState.activeMatch);
      el.classList.toggle('hidden', !(isPro && hasMatch));
    } else {
      el.classList.toggle('hidden', !isPro);
    }
  });
  if (isPro && typeof renderCasinoAdminCard === 'function') renderCasinoAdminCard();
  if (typeof syncSbSlipFabVisibility === 'function') syncSbSlipFabVisibility();
  else document.getElementById('btn-sb-fab-slip')?.classList.toggle('hidden', !(canShowSb && state.activeNavTab === 'sportsbook'));
  // Enforce direct URL guard ONLY on initial boot or hashchange — NEVER bounce Admin Pro back to Sportsbook!
  if (typeof enforceSportsbookUrlGuard === 'function') enforceSportsbookUrlGuard(canShowSb, false);
  const roleWrap = document.getElementById('admin-cu-role-wrap');
  if (roleWrap) roleWrap.classList.toggle('hidden', !isPro);
  const naCard = document.getElementById('normal-admin-wallet-card');
  if (naCard) naCard.classList.toggle('hidden', !isNormal);
  const balEl = document.getElementById('normal-admin-bal-value');
  if (balEl) balEl.textContent = formatIqd(state.adminBalance || 0);
  const usrEl = document.getElementById('normal-admin-users-value');
  if (usrEl) usrEl.textContent = String((state.adminUsers || []).length);
  const headingEl = document.getElementById('admin-heading');
  const tr = I18N[currentLang] || I18N.en;
  if (headingEl) {
    headingEl.textContent = isNormal
      ? (tr.roleAdminNormal || 'Normal Admin')
      : (tr.adminHeading || 'Admin Pro');
  }
  const subEl = document.getElementById('admin-subheading');
  if (subEl) {
    subEl.textContent = isNormal
      ? `${formatIqd(state.adminBalance || 0)} • ${(state.adminUsers || []).length} users`
      : (tr.adminSubheading || '');
  }
  if (isNormal && state.adminPage !== 'hub' && state.adminPage !== 'users' && state.adminPage !== 'balance') {
    switchAdminPage('hub');
  }
}

function detachAdminListeners() {
  state.adminUnsubs.forEach((u) => {
    try { u(); } catch (_) {}
  });
  state.adminUnsubs = [];
  state.adminListenersAttached = false;
  state.adminListenerMode = '';
}

// Lazy on-demand paginated Admin loader (zero permanent collection listeners!)
async function refreshAdminPageData(page = 'hub') {
  if (!state.isAdmin || !state.user) return;
  const isPro = Boolean(state.isProAdmin);
  try {
    if (!isPro && state.isNormalAdmin) {
      const ownRole = await fetchOwnAdminRoleRow(state.user.uid).catch(() => null);
      if (ownRole) {
        state.adminDoc = ownRole;
        state.adminBalance = Math.max(0, Number(ownRole.adminBalance || 0));
        if (ownRole.disabled) {
          state.isAdmin = false;
          state.isNormalAdmin = false;
          resetAdminSessionStateAndDom();
          switchNavTab('arena');
          return;
        }
      }
    }
    if (page === 'hub' || page === 'users' || page === 'balance' || page === 'notify' || page === 'normal-admins') {
      const rawUsers = await loadAdminUsersPage({ isPro, adminUid: state.user.uid, limitCount: 50, offset: 0 });
      state.adminUsers = isPro
        ? rawUsers
        : rawUsers.filter((u) => u.createdByUid === state.user.uid && u.userId !== state.user.uid && u.role !== 'admin');
      applyAdminRoleUi();
      renderAdminUsers();
      renderAdminBalancePage();
      renderAdminNotificationUserSelect();
    }
    if (page === 'hub' || page === 'balance') {
      state.balanceLogs = await loadAdminLedgerLogs({ isPro, adminUid: state.user.uid, limitCount: 50 });
      renderAdminBalanceLogs();
    }
    if (isPro) {
      if (page === 'hub' || page === 'normal-admins' || page === 'users' || page === 'balance') {
        const [members, finance] = await Promise.all([
          loadAdminMembers(100),
          loadAdminFinanceOverview().catch(() => null)
        ]);
        state.adminMembers = members;
        if (finance) state.adminFinanceOverview = finance;
        if (typeof renderProFinanceBoxes === 'function') renderProFinanceBoxes();
        renderAdminNormalAdmins();
      }
      if (page === 'hub') {
        if (typeof refreshCasinoSettings === 'function') refreshCasinoSettings().catch(() => {});
        if (typeof refreshCasinoAnalytics === 'function') refreshCasinoAnalytics().catch(() => {});
      }
      if (page === 'hub' || page === 'profit') {
        const profitData = await loadAdminProfitAnalytics().catch(() => null);
        if (profitData) state.adminProfitAnalytics = profitData;
        if (typeof renderAdminProfitPage === 'function') renderAdminProfitPage();
        if (page === 'profit' && typeof refreshPerUserProfits === 'function') refreshPerUserProfits(state.adminProfitPeriod);
      }
      if (page === 'hub' || page === 'live-ops') {
        if (typeof refreshLiveMonitor === 'function') refreshLiveMonitor();
      }
      if (page === 'hub' || page === 'registry') {
        if (typeof refreshUserRegistry === 'function') refreshUserRegistry();
      }
      if (page === 'hub' || page === 'deposit' || page === 'withdraw') {
        state.adminWalletRequests = await loadAdminWalletRequests(40);
        renderAdminWalletRequests();
      }
      if (page === 'hub' || page === 'notif-logs') {
        state.adminNotifications = await loadAdminNotifications(50);
        renderAdminNotificationsList();
      }
      if (page === 'hub' || page === 'support-open' || page === 'support-closed') {
        state.adminSupportChats = await loadAdminSupportChats(40);
        renderAdminSupportInbox();
      }
      if (page === 'telegram') {
        const tg = await loadTelegramSettings();
        if (tg) state.telegramConfig = tg;
        renderAdminTelegramForm();
      }
      if (page === 'payments') {
        state.paymentMethods = await loadPaymentMethods(true);
        renderPaymentMethodSelectors();
        renderAdminPaymentMethods();
      }
      if (page === 'game') {
        if (typeof refreshAdminRtpSection === 'function') {
          await refreshAdminRtpSection();
        }
      }
    }
    renderAdminHubBadges();
  } catch (err) {
    console.warn('Admin data load warning:', err?.message || err);
  }
}

function attachAdminListeners() {
  if (!state.isAdmin || !state.user) return;
  const desiredMode = state.isProAdmin ? 'pro' : 'normal';
  if (state.adminListenersAttached && state.adminListenerMode === desiredMode) return;
  state.adminListenersAttached = true;
  state.adminListenerMode = desiredMode;
  if (state.activeNavTab === 'admin') {
    refreshAdminPageData(state.adminPage || 'hub');
  }
}

async function refreshDashboardData() {
  if (!state.user) return;
  try {
    const { walletRequests, userBalanceLogs, userRedeemedPromos } = await loadUserDashboardData(state.user.uid);
    state.walletRequests = walletRequests;
    state.userBalanceLogs = userBalanceLogs;
    state.userRedeemedPromos = userRedeemedPromos;
    renderDashboard();
  } catch (_) {}
}

function attachListeners(user) {
  // 1. SINGLE BalanceProvider/Store (1 Realtime subscription on own wallets row — zero flicker!)
  state.unsubs.push(
    balanceStore.subscribe((snap) => {
      if (state.profile) {
        state.profile.balance = snap.balance;
      }
      animateDisplayedBalance(snap.balance);
      renderBetSlipControls();
      if (typeof syncCasinoBalanceUi === 'function') syncCasinoBalanceUi();
      if (state.user?.uid && snap.version >= 0) {
        writeUserSnapshot(state.user.uid);
      }
    })
  );
  balanceStore.start(user.uid).catch(() => {});
  state.unsubs.push(() => balanceStore.stop());

  // 2. Scoped Live Rounds (1 subscription, limit 20)
  state.unsubs.push(
    subscribeRounds((rounds) => {
      state.rounds = rounds;
      state.rounds.forEach((r) => {
        if (Array.isArray(r.drawnNumbers) && r.drawnNumbers.length === 20) {
          roundNumbersCache.set(Number(r.roundNumber), r.drawnNumbers);
        }
      });
      renderStudioAndActiveSets();
      renderHistorySection();
      renderOutcomeSection();
    })
  );

  // 3. Scoped Own Bets (1 subscription filtered to user_id=eq.uid, paginated 20; RAF-coalesced render)
  let betsRenderQueued = false;
  state.unsubs.push(
    subscribeUserBets(user.uid, (bets) => {
      state.tickets = bets;
      if (betsRenderQueued) return;
      betsRenderQueued = true;
      const flush = () => {
        betsRenderQueued = false;
        clearStaleRoundBanner();
        renderStudioAndActiveSets();
        renderHistorySection();
        renderRebetLastRoundBar();
        if (state.activeNavTab === 'dashboard') renderDashboard();
      };
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(flush);
      else setTimeout(flush, 0);
    }, 20)
  );

  // 4. Scoped User Notifications (own + global ALL, limit 20 each)
  state.unsubs.push(
    subscribeUserNotifications(user.uid, (merged, isLive) => {
      state.notifications = merged;
      state.notificationsSyncedOwn = true;
      state.notificationsSyncedAll = true;
      renderUserNotificationsUi();
      if (isLive && merged.length) {
        const readSet = getIdSetFromStorage('read_notifs');
        const readAtMs = getNotifsReadAtMs();
        const newest = merged[0];
        if (newest && !isNotifRead(newest, readSet, readAtMs)) {
          showLiveNotifToast(newest);
        }
      }
    })
  );

  // 5. Payment methods cached in memory (read once at startup, no permanent listener)
  loadPaymentMethods(false).then((methods) => {
    state.paymentMethods = methods;
    renderPaymentMethodSelectors();
    renderAdminPaymentMethods();
    renderAdminHubBadges();
  }).catch(() => {});

  // 6. Support cleared local metadata + lightweight unread check (thread subscribes on open)
  const savedSupportClear = getSupportClearedState(user.uid);
  state.supportClearedAtMs = savedSupportClear.clearedAtMs;
  state.supportClearedIds = savedSupportClear.clearedIds;
  state.supportSessionCleared = false;
  loadUserSupportChat(user.uid).then(({ chat, messages }) => {
    state.supportChat = chat;
    state.supportMessages = messages;
    renderUserSupportUi();
  }).catch(() => {});

  if (state.isAdmin) attachAdminListeners();
  renderAll();
}

// --- 100% SERVER-AUTHORITATIVE EPOCH-SYNCHRONIZED LIVE DRAW ENGINE ---
async function ensureGlobalRoundNumbers(roundNum) {
  const num = Number(roundNum);
  if (roundNumbersCache.has(num)) return roundNumbersCache.get(num);
  if (roundFetchInFlight.has(num)) return null;
  const now = Date.now();
  const cooldownUntil = roundFetchCooldownUntil.get(num) || 0;
  if (now < cooldownUntil) return null;

  roundFetchInFlight.add(num);
  try {
    const round = await fetchOrSyncRound(num, { allowSync: Boolean(state.user) });
    if (round && Array.isArray(round.drawnNumbers) && round.drawnNumbers.length === 20) {
      roundNumbersCache.set(num, round.drawnNumbers);
      roundFetchCooldownUntil.delete(num);
      return round.drawnNumbers;
    }
    roundFetchCooldownUntil.set(num, Date.now() + 10_000);
  } catch (_) {
    roundFetchCooldownUntil.set(num, Date.now() + 10_000);
  } finally {
    roundFetchInFlight.delete(num);
  }
  return null;
}

async function syncLiveClockTick() {
  const cfg = getCfg();
  const dur = Math.max(60, Math.min(300, Number(cfg.roundDurationSeconds || 180)));
  const revealMs = Math.max(1000, Math.min(10000, Number(cfg.ballRevealSeconds || 3) * 1000));
  const nowMs = getServerNowMs();
  const cycleMs = dur * 1000;
  const currentRound = Math.floor(nowMs / cycleMs) + 839850;
  const elapsedMs = nowMs % cycleMs;
  const rem = Math.max(1, dur - Math.floor(elapsedMs / 1000));

  // Auto-clear selected board & stale previous-round banner when a brand-new round starts
  if (state.lastObservedRound != null && state.lastObservedRound !== currentRound) {
    clearBoardSelectionAndStake();
    if (state.bannerKind === 'bet_locked') setBanner(null);
    renderKenoGrid();
    renderBetSlipControls();
  }
  state.lastObservedRound = currentRound;

  state.globalRoundNumber = currentRound;
  state.secondsRemaining = rem;
  clearStaleRoundBanner(getTargetBetRound());

  const mins = String(Math.floor(rem / 60)).padStart(2, '0');
  const secs = String(rem % 60).padStart(2, '0');
  const cdEl = document.getElementById('countdown-text');
  if (cdEl) cdEl.textContent = `${mins}:${secs}`;

  // Continuous live draw broadcast runs during [0 .. drawWindowMs) for justClosedRound (currentRound - 1)
  // Default: 20 balls x 3s = 60s draw inside 180s cycle (120s betting & result)
  const drawWindowMs = Math.min(20 * revealMs, Math.max(20000, (dur - 4) * 1000));
  const ballIntervalMs = drawWindowMs / 20;
  const justClosedRound = currentRound - 1;
  const autoDrawActive = cfg.autoDrawEnabled !== false && !cfg.maintenanceMode;

  if (autoDrawActive && elapsedMs < drawWindowMs) {
    let targetBallCount = Math.min(20, Math.floor(elapsedMs / ballIntervalMs) + 1);
    const prevDrawRound = state.drawingRoundNumber;
    const prevQueueLen = state.queueBalls.length;
    // Start cleanly at ball 1 if entering right near the start of a draw (prevents 0 -> 2 jump after fetch delay)
    if (prevDrawRound !== justClosedRound && elapsedMs < ballIntervalMs * 2.5) {
      targetBallCount = 1;
    } else if (prevDrawRound === justClosedRound && targetBallCount > prevQueueLen + 1) {
      targetBallCount = prevQueueLen + 1;
    }
    const drawNums = await ensureGlobalRoundNumbers(justClosedRound);

    if (drawNums && drawNums.length === 20) {
      const nextQueue = drawNums.slice(0, targetBallCount);
      state.isDrawing = true;
      state.drawingRoundNumber = justClosedRound;
      state.queueBalls = nextQueue;

      // Only pre-fill prior balls if genuinely joining mid-draw (4+ balls already elapsed)
      if (prevDrawRound !== justClosedRound) {
        state.revealedBalls = targetBallCount >= 4 ? nextQueue.slice(0, targetBallCount - 1) : [];
        state.lastPopBall = null;
      }

      if (prevDrawRound !== justClosedRound || prevQueueLen !== nextQueue.length) {
        renderStudioAndActiveSets();
        renderKenoGrid();
      }
    }
  } else {
    const wasDrawing = state.isDrawing || state.revealedBalls.length > 0 || state.queueBalls.length > 0;
    state.isDrawing = false;
    state.drawingRoundNumber = null;
    state.queueBalls = [];
    state.revealedBalls = [];
    state.lastPopBall = null;

    if (autoDrawActive && state.rounds[0]?.roundNumber !== justClosedRound && !roundFetchInFlight.has(justClosedRound)) {
      ensureGlobalRoundNumbers(justClosedRound);
    }

    if (wasDrawing) {
      if (state.bannerKind === 'bet_locked' && Number(state.bannerRound) <= Number(justClosedRound)) {
        setBanner(null);
      }
      renderStudioAndActiveSets();
      renderKenoGrid();
    }
  }

  const pillEl = document.getElementById('studio-round-pill');
  if (pillEl) pillEl.textContent = `KENO KN${state.drawingRoundNumber || currentRound}`;

  renderRoundLockBanner();
  if (state.secondsRemaining <= 6 && state.tickets.some((t) => t.status === 'PENDING')) {
    renderHistorySection();
  }

  // Settle PENDING tickets ONLY after their round finishes drawing ALL 20 numbers
  const pendingFinishedRounds = new Set(
    state.tickets
      .filter((t) => {
        if (t.status !== 'PENDING') return false;
        if (Number(t.roundNumber) < justClosedRound) return true;
        if (Number(t.roundNumber) === justClosedRound && elapsedMs >= drawWindowMs) return true;
        return false;
      })
      .map((t) => Number(t.roundNumber))
  );

  if (!state.user) return;
  for (const rNum of pendingFinishedRounds) {
    if (settledRoundsDone.has(rNum) || settlingRoundsInFlight.has(rNum)) continue;
    const balls = await ensureGlobalRoundNumbers(rNum);
    if (balls && balls.length === 20) {
      await settlePendingTickets(rNum, balls, state.config.happyHourMultiplier || 1.0);
    }
  }
}

let clockTickInFlight = false;
setInterval(async () => {
  if (clockTickInFlight || document.hidden) return;
  clockTickInFlight = true;
  try {
    await syncLiveClockTick();
  } catch (err) {
    console.warn('Clock tick error ignored safely:', err?.message || err);
  } finally {
    clockTickInFlight = false;
  }
}, 1000);

async function settlePendingTickets(roundNum, balls, boost) {
  const rNum = Number(roundNum);
  if (!state.user || !state.profile || settledRoundsDone.has(rNum) || settlingRoundsInFlight.has(rNum)) return;
  const pending = state.tickets.filter((t) => Number(t.roundNumber) === rNum && t.status === 'PENDING');
  if (pending.length === 0) return;

  settlingRoundsInFlight.add(rNum);
  const cfg = getCfg();

  try {
    // Estimate player win locally only for instant audio/banner feedback; server RPC is sole writer!
    const settledPlan = settleRoundPayouts(cfg, pending, balls, clampBoost(boost));
    const estTotalWin = settledPlan.items.reduce((s, item) => s + Math.max(0, Math.floor(item.finalPayout || 0)), 0);

    await settleRoundRpc(rNum, state.isProAdmin);
    settledRoundsDone.add(rNum);
    if (estTotalWin > 0) {
      const tr = I18N[currentLang] || I18N.en;
      setBanner(tr.msgRoundWon(rNum, formatIqd(estTotalWin)), false, { kind: 'round_won', round: rNum });
      kenoAudio.playWinFanfare(estTotalWin);
    }
  } catch (err) {
    settledRoundsDone.delete(rNum);
    console.error('Settlement error:', err);
  } finally {
    settlingRoundsInFlight.delete(rNum);
  }
}

// --- MULTI-SET BETTING (SINGLE BATCHED ATOMIC RPC + VERSION-GUARDED BALANCE STORE) ---
async function placeDrafts(drafts) {
  if (state.isPlacingBet) return;
  setSlipError(null);
  const tr = I18N[currentLang] || I18N.en;
  const rt = rTr();
  const cfg = getCfg();

  if (!state.user) {
    const c = (typeof getStage1Copy === 'function') ? getStage1Copy(currentLang) : {};
    document.getElementById('bet-slip-modal')?.classList.add('hidden');
    openLoginForRedirect({ type: 'action', action: 'place_keno_bets' }, c.loginToPlaceBet || 'Log in to place your bet');
    return;
  }
  if (!state.profile) {
    const ok = await ensureUserProfile(state.user);
    if (!ok) return;
  }
  if (!state.profile) {
    setSlipError(tr.errProfileSyncing);
    return;
  }
  if (state.profile.status === 'banned' || state.profile.status === 'suspended') {
    setSlipError('Account is currently suspended.');
    return;
  }
  if ((cfg.maintenanceMode || cfg.kenoMaintenance) && !state.isProAdmin) {
    setSlipError(tr.errMaintenance);
    return;
  }
  if (drafts.length === 0) {
    setSlipError(tr.errAddSetFirst);
    return;
  }

  const sanitizedDrafts = drafts.map((d) => ({
    ...d,
    selectedNumbers: [...new Set(d.selectedNumbers)].filter((n) => n >= 1 && n <= 80).sort((a, b) => a - b),
    stake: Math.round(Number(d.stake || cfg.minStake)),
    betType: ['SYSTEM', 'ALL_IN', 'NONE_IN'].includes(d.betType) ? d.betType : 'SYSTEM'
  }));

  let betRound = getTargetBetRound();
  const totals = getUserRoundTotals(betRound);
  const check = validateBetPlacement(cfg, {
    drafts: sanitizedDrafts,
    existingRoundBetsCount: totals.count,
    existingRoundStake: totals.stake,
    balance: Number(balanceStore.balance || 0)
  });

  if (!check.ok) {
    let msg = tr.errBetFailed;
    if (check.code === 'INVALID_PICKS') msg = tr.errSetCountRange;
    else if (check.code === 'MIN_STAKE') msg = rt.errMinStake(cfg);
    else if (check.code === 'MAX_STAKE') msg = rt.errMaxStake(cfg);
    else if (check.code === 'MAX_SETS_PER_ROUND') msg = rt.errMaxSets(cfg);
    else if (check.code === 'MAX_STAKE_PER_ROUND') msg = rt.errMaxRoundStake(cfg, check.remainingStake, check.remainingSets);
    else if (check.code === 'INSUFFICIENT_BALANCE') msg = rt.errLowBal(check.required, check.remainingStake, check.remainingSets);
    setSlipError(msg);
    setBanner(msg);
    return;
  }

  const totalStake = check.totalStake;
  const btn = document.getElementById('btn-place-all-bets');
  state.isPlacingBet = true;
  if (btn) {
    btn.disabled = true;
    btn.textContent = tr.placingBtn;
  }

  // Temporary pending optimistic deduction — immediately replaced by server (new_balance, wallet_version)
  balanceStore.setPendingDelta(-totalStake);

  try {
    const res = await placeBetsBatchedRpc(betRound, sanitizedDrafts);
    const confirmedRound = Number(res?.round_number || betRound);
    const confirmedCount = Number(
      res?.placed_count ?? res?.count ?? (Array.isArray(res?.bet_ids) ? res.bet_ids.length : sanitizedDrafts.length)
    );

    // Confirmed purchase: clear board picks, counter, highlights & typed stake field
    state.stagedDrafts = [];
    clearBoardSelectionAndStake();
    document.getElementById('bet-slip-modal')?.classList.add('hidden');
    setSlipError(null);
    setBanner(tr.msgSetsLocked(confirmedCount, confirmedRound), false, { kind: 'bet_locked', round: confirmedRound });
    renderBetSlipControls();
    renderKenoGrid();
  } catch (e) {
    // Clear pending optimistic delta on error; server value stays authoritative
    balanceStore.clearPendingDelta();
    const msg = formatFriendlyError(e, 'bet', tr.errBetFailed);
    setSlipError(msg);
    setBanner(msg);
  } finally {
    state.isPlacingBet = false;
    if (btn) {
      btn.disabled = false;
      btn.textContent = (I18N[currentLang] || I18N.en).placeBetBtn;
    }
  }
}

// --- ROUND LOCK UI BANNER ---
function renderRoundLockBanner() {
  const tr = I18N[currentLang] || I18N.en;
  const targetRound = getTargetBetRound();
  const curRound = Math.floor(state.globalRoundNumber || 839850);
  const isDrawingLock = Boolean(state.isDrawing || targetRound > curRound);

  const text = isDrawingLock
    ? (tr.drawingLockForRound
        ? tr.drawingLockForRound(state.drawingRoundNumber || curRound, targetRound)
        : `Drawing KN${state.drawingRoundNumber || curRound} • Next bets Locked for Round KN${targetRound}`)
    : (tr.lockedForRound ? tr.lockedForRound(targetRound) : `Locked for Round KN${targetRound}`);

  ['bet-round-lock-banner', 'slip-lock-pill'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('drawing-lock', isDrawingLock);
  });
}

// --- PAYMENT METHODS SELECTORS & RECEIVER CARD ---
function renderMethodCardsHtml(methods, selectedId, attrName) {
  const tr = I18N[currentLang] || I18N.en;
  if (!methods.length) {
    return `<p class="panel-copy" style="grid-column:1/-1;margin:4px 0;">${escapeHtml(tr.noMethodsAvailable || 'No payment methods enabled yet.')}</p>`;
  }
  return methods.map((m) => {
    const active = m.id === selectedId ? 'active' : '';
    const letter = escapeHtml((m.name || 'P').charAt(0).toUpperCase());
    const logoHtml = m.logoDataUrl
      ? `<img src="${escapeHtml(m.logoDataUrl)}" alt="${escapeHtml(m.name)}" class="method-logo-img" />`
      : `<span class="method-logo-fallback notranslate" translate="no">${letter}</span>`;
    return `
      <button type="button" class="method-card ${active} notranslate" translate="no" ${attrName}="${escapeHtml(m.id)}">
        ${logoHtml}
        <span class="notranslate" translate="no">${escapeHtml(m.name)}</span>
      </button>
    `;
  }).join('');
}

function renderSelectedDepositMethodDetails() {
  const tr = I18N[currentLang] || I18N.en;
  const box = document.getElementById('deposit-method-details');
  if (!box) return;
  const pm = state.paymentMethods.find((m) => m.id === state.depositMethodId && m.depositEnabled !== false);
  if (!pm) {
    box.classList.add('hidden');
    box.innerHTML = '';
    return;
  }

  box.classList.remove('hidden');
  const letter = escapeHtml((pm.name || 'P').charAt(0).toUpperCase());
  const logoHtml = pm.logoDataUrl
    ? `<img src="${escapeHtml(pm.logoDataUrl)}" alt="${escapeHtml(pm.name)}" class="method-logo-img" />`
    : `<span class="method-logo-fallback notranslate" translate="no">${letter}</span>`;
  const typeCode = String(pm.methodType || 'IRAQI_BANK').toUpperCase();
  const typeBadgeInfo = PM_TYPE_META[typeCode] || PM_TYPE_META.IRAQI_BANK;
  const netLabel = pm.network ? ` • ${escapeHtml(pm.network)}` : '';

  box.innerHTML = `
    <div class="pm-detail-head">
      <div class="pm-detail-brand">
        ${logoHtml}
        <div style="min-width:0;">
          <strong class="notranslate" translate="no">${escapeHtml(pm.name)}</strong>
          <div style="margin-top:2px;"><span class="pm-type-badge ${escapeHtml(typeCode.toLowerCase())}">${escapeHtml(typeBadgeInfo.short)}${netLabel}</span></div>
          ${pm.accountHolderName ? `<div class="muted-small notranslate" translate="no">${escapeHtml(pm.accountHolderName)}</div>` : ''}
        </div>
      </div>
      ${pm.qrDataUrl ? `<img src="${escapeHtml(pm.qrDataUrl)}" alt="Payment QR" class="upload-thumb" style="flex-shrink:0;" data-lightbox-src="${escapeHtml(pm.qrDataUrl)}" data-lightbox-cap="${escapeHtml(pm.name)} QR" />` : ''}
    </div>
    ${pm.accountNumber && pm.accountNumber.trim() !== '-' ? `
    <div class="pm-account-box">
      <strong class="mono pm-account-text notranslate" translate="no">${escapeHtml(pm.accountNumber)}</strong>
      <button type="button" class="copy-mini-btn" id="btn-copy-pm-acct">${escapeHtml(tr.copyBtn || 'Copy')}</button>
    </div>` : ''}
    ${pm.notes ? `<div class="muted-small">${escapeHtml(pm.notes)}</div>` : ''}
  `;

  document.getElementById('btn-copy-pm-acct')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    try {
      await navigator.clipboard.writeText(pm.accountNumber);
      btn.textContent = tr.copiedLabel || 'Copied!';
      setTimeout(() => { btn.textContent = tr.copyBtn || 'Copy'; }, 1600);
    } catch (_) {
      setBanner(pm.accountNumber);
    }
  });
  box.querySelectorAll('[data-lightbox-src]').forEach((img) => {
    img.addEventListener('click', () => openImageLightbox(img.dataset.lightboxSrc, img.dataset.lightboxCap || ''));
  });
}

function renderPaymentMethodSelectors() {
  const depositMethods = state.paymentMethods.filter((m) => m.depositEnabled !== false);
  const withdrawMethods = state.paymentMethods.filter((m) => m.withdrawEnabled !== false);

  if (!depositMethods.some((m) => m.id === state.depositMethodId)) {
    state.depositMethodId = depositMethods[0]?.id || '';
  }
  if (!withdrawMethods.some((m) => m.id === state.withdrawMethodId)) {
    state.withdrawMethodId = withdrawMethods[0]?.id || '';
  }

  const depGrid = document.getElementById('deposit-method-grid');
  if (depGrid) {
    depGrid.innerHTML = renderMethodCardsHtml(depositMethods, state.depositMethodId, 'data-dep-method-id');
    depGrid.querySelectorAll('[data-dep-method-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.depositMethodId = btn.dataset.depMethodId;
        renderPaymentMethodSelectors();
      });
    });
  }

  const wdGrid = document.getElementById('withdraw-method-grid');
  if (wdGrid) {
    wdGrid.innerHTML = renderMethodCardsHtml(withdrawMethods, state.withdrawMethodId, 'data-wd-method-id');
    wdGrid.querySelectorAll('[data-wd-method-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.withdrawMethodId = btn.dataset.wdMethodId;
        renderPaymentMethodSelectors();
      });
    });
  }

  renderSelectedDepositMethodDetails();
}

// --- TELEGRAM BOT ALERT DISPATCHER ---
function dataUrlToBlob(dataUrl) {
  const raw = String(dataUrl || '');
  const match = raw.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1] || 'image/jpeg';
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function sendTelegramMessageDirect(botToken, chatId, text) {
  const token = String(botToken || '').trim();
  const chat = String(chatId || '').trim();
  if (!token || !chat) throw new Error('Bot Token and Chat ID are required.');
  const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      chat_id: chat,
      text,
      disable_web_page_preview: true
    })
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.ok === false) {
    throw new Error(data.description || `Telegram HTTP ${resp.status}`);
  }
  return data;
}

async function sendTelegramPhotoDirect(botToken, chatId, caption, imageDataUrl) {
  const token = String(botToken || '').trim();
  const chat = String(chatId || '').trim();
  if (!token || !chat) throw new Error('Bot Token and Chat ID are required.');
  const blob = dataUrlToBlob(imageDataUrl);
  if (!blob) {
    return sendTelegramMessageDirect(token, chat, caption);
  }
  const safeCaption = String(caption || '').slice(0, 1020);
  const form = new FormData();
  form.append('chat_id', chat);
  form.append('caption', safeCaption);
  const ext = blob.type.includes('png') ? 'png' : 'jpg';
  form.append('photo', blob, `novakeno-proof.${ext}`);

  const resp = await fetch(`https://api.telegram.org/bot${encodeURIComponent(token)}/sendPhoto`, {
    method: 'POST',
    body: form
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok || data.ok === false) {
    throw new Error(data.description || `Telegram Photo HTTP ${resp.status}`);
  }
  return data;
}

async function dispatchTelegramWalletAlert(reqInfo) {
  const isDeposit = reqInfo.type === 'DEPOSIT';
  const lines = [
    isDeposit ? '🟢 NEW DEPOSIT REQUEST' : '🔵 NEW WITHDRAW REQUEST',
    `Platform: Web`,
    `Amount: ${formatIqd(reqInfo.amount)}`,
    reqInfo.amountSent && isDeposit ? `Amount Sent: ${formatIqd(reqInfo.amountSent)}` : '',
    `Payment Method: ${reqInfo.method}`,
    `Player: ${reqInfo.userName || 'Nova Player'}`,
    reqInfo.userEmail ? `Email: ${reqInfo.userEmail}` : '',
    reqInfo.senderAccountName ? `Sender Name: ${reqInfo.senderAccountName}` : '',
    reqInfo.accountHolderName ? `Recipient Holder: ${reqInfo.accountHolderName}` : '',
    `Account / Phone: ${reqInfo.accountNumber}`,
    reqInfo.note ? `Note: ${reqInfo.note}` : '',
    `Time: ${new Date().toLocaleString()}`
  ].filter(Boolean);
  await relayTelegramAlert({
    kind: isDeposit ? 'DEPOSIT' : 'WITHDRAW',
    text: lines.join('\n'),
    imageDataUrl: reqInfo.imageDataUrl || ''
  });
}

// --- DEPOSIT & WITHDRAW (DASHBOARD WALLET PAGES) ---
async function submitDepositRequest() {
  const tr = I18N[currentLang] || I18N.en;
  const fb = document.getElementById('deposit-feedback');
  const btn = document.getElementById('btn-submit-deposit');
  const amt = parseIqdInput(document.getElementById('deposit-amount-input')?.value);
  const amountSent = amt;
  const senderName = (document.getElementById('deposit-sender-name-input')?.value || '').trim().slice(0, 80);
  const account = (document.getElementById('deposit-account-input')?.value || '').trim().slice(0, 160);
  const pm = state.paymentMethods.find((m) => m.id === state.depositMethodId && m.depositEnabled !== false);

  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };

  if (!state.user || !state.profile) {
    showFb(tr.errProfileSyncing, false);
    return;
  }
  const walletCfg = getCfg();
  if ((walletCfg.maintenanceMode || walletCfg.depositMaintenance) && !state.isProAdmin) {
    showFb(getMaintCopy().depositMessage, false);
    return;
  }
  if (!pm) {
    showFb(tr.chooseMethodFirst || 'Please select a payment method first.', false);
    return;
  }
  if (amt < walletCfg.minDepositIqd || amt > walletCfg.maxWalletIqd) {
    showFb(tr.errDepositRange, false);
    return;
  }
  if (account.length < 4) {
    showFb(tr.errValidSenderAcct, false);
    return;
  }
  if (!state.depositScreenshotDataUrl) {
    showFb(tr.errScreenshotReq || 'Please upload your transaction screenshot first.', false);
    return;
  }

  if (btn) btn.disabled = true;
  try {
    const safeSender = senderName || (state.profile.displayName || 'Nova Player').slice(0, 80);
    const safeSent = Math.max(0, Math.min(walletCfg.maxWalletIqd, amountSent || amt));
    const shotDataUrl = state.depositScreenshotDataUrl || '';
    await requestDepositRpc({
      methodId: pm.id,
      methodName: pm.name.slice(0, 60),
      amount: amt,
      amountSent: safeSent,
      senderAccountName: safeSender,
      accountNumber: account,
      screenshotDataUrl: shotDataUrl,
      note: ''
    });
    dispatchTelegramWalletAlert({
      type: 'DEPOSIT',
      amount: amt,
      amountSent: safeSent,
      method: pm.name.slice(0, 60),
      userName: state.profile.displayName || 'Nova Player',
      userEmail: state.profile.email || state.user.email || '',
      senderAccountName: safeSender,
      accountNumber: account,
      imageDataUrl: shotDataUrl
    });
    const senderNameEl = document.getElementById('deposit-sender-name-input');
    if (senderNameEl) senderNameEl.value = '';
    const acctEl = document.getElementById('deposit-account-input');
    if (acctEl) acctEl.value = '';
    state.depositScreenshotDataUrl = '';
    const shotFile = document.getElementById('deposit-screenshot-file');
    if (shotFile) shotFile.value = '';
    const shotPrev = document.getElementById('deposit-screenshot-preview');
    if (shotPrev) { shotPrev.innerHTML = ''; shotPrev.classList.add('hidden'); }
    refreshDashboardData().catch(() => {});
    showFb(tr.msgDepositSent(formatIqd(amt)), true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'deposit', tr.errDepositFailed), false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function submitWithdrawRequest() {
  const tr = I18N[currentLang] || I18N.en;
  const fb = document.getElementById('withdraw-feedback');
  const btn = document.getElementById('btn-submit-withdraw');
  const amt = parseIqdInput(document.getElementById('withdraw-amount-input')?.value);
  const holder = (document.getElementById('withdraw-holder-input')?.value || '').trim().slice(0, 80);
  const account = (document.getElementById('withdraw-account-input')?.value || '').trim().slice(0, 160);
  const note = (document.getElementById('withdraw-note-input')?.value || '').trim().slice(0, 240);
  const pm = state.paymentMethods.find((m) => m.id === state.withdrawMethodId && m.withdrawEnabled !== false);

  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };

  if (!state.user || !state.profile) {
    showFb(tr.errProfileSyncing, false);
    return;
  }
  const walletCfg = getCfg();
  if ((walletCfg.maintenanceMode || walletCfg.withdrawMaintenance) && !state.isProAdmin) {
    showFb(getMaintCopy().withdrawMessage, false);
    return;
  }
  if (!pm) {
    showFb(tr.chooseMethodFirst || 'Please select a payment method first.', false);
    return;
  }
  if (amt < walletCfg.minWithdrawIqd || amt > walletCfg.maxWalletIqd) {
    showFb(tr.errWithdrawRange, false);
    return;
  }
  if (amt > Number(state.profile.balance || 0)) {
    showFb(tr.errInsufficientAvail(formatIqd(state.profile.balance)), false);
    return;
  }
  if (holder.length < 2) {
    showFb(tr.errHolderReq || 'Enter recipient account holder name.', false);
    return;
  }
  if (account.length < 4) {
    showFb(tr.errValidRecipientAcct, false);
    return;
  }

  if (btn) btn.disabled = true;
  try {
    const wdQrDataUrl = state.withdrawQrDataUrl || '';
    await requestWithdrawRpc({
      methodId: pm.id,
      methodName: pm.name.slice(0, 60),
      amount: amt,
      accountHolderName: holder,
      accountNumber: account,
      userQrDataUrl: wdQrDataUrl || null,
      note
    });
    dispatchTelegramWalletAlert({
      type: 'WITHDRAW',
      amount: amt,
      method: pm.name.slice(0, 60),
      userName: state.profile.displayName || 'Nova Player',
      userEmail: state.profile.email || state.user.email || '',
      accountHolderName: holder,
      accountNumber: account,
      note,
      imageDataUrl: wdQrDataUrl
    });
    document.getElementById('withdraw-holder-input').value = '';
    document.getElementById('withdraw-account-input').value = '';
    document.getElementById('withdraw-note-input').value = '';
    state.withdrawQrDataUrl = '';
    const qrFile = document.getElementById('withdraw-qr-file');
    if (qrFile) qrFile.value = '';
    const qrPrev = document.getElementById('withdraw-qr-preview');
    if (qrPrev) { qrPrev.innerHTML = ''; qrPrev.classList.add('hidden'); }
    refreshDashboardData().catch(() => {});
    showFb(tr.msgWithdrawSent(formatIqd(amt)), true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'withdraw', tr.errWithdrawFailed), false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function resolveAdminWalletRequest(reqId, nextStatus, adminNoteRaw = '') {
  const tr = I18N[currentLang] || I18N.en;
  const adminNote = String(adminNoteRaw || '').trim().slice(0, 240);
  const existing = (state.adminWalletRequests || []).find((r) => r.id === reqId);
  const reqType = existing?.type || (state.adminPage === 'withdraw' ? 'WITHDRAW' : 'DEPOSIT');
  try {
    await resolveWalletRequestRpc(reqType, reqId, nextStatus, adminNote);
    await refreshAdminPageData(state.adminPage || 'hub');
    setBanner(tr.msgWalletResolved(statusLabel(nextStatus, tr)));
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

// --- IQD COMMA FORMATTERS & PAYMENT CATEGORY METADATA ---
function parseIqdInput(raw) {
  const digits = String(raw ?? '').replace(/[^0-9]/g, '');
  if (!digits) return 0;
  return Math.round(Number(digits) || 0);
}

function attachIqdCommaFormatter(id) {
  const el = document.getElementById(id);
  if (!el || el.dataset.iqdFmtBound === '1') return;
  el.dataset.iqdFmtBound = '1';
  const formatNow = () => {
    const digits = String(el.value || '').replace(/[^0-9]/g, '');
    el.value = digits ? formatNumConfig(Number(digits)) : '';
  };
  el.addEventListener('input', formatNow);
  if (el.value) formatNow();
}

const PM_TYPE_META = {
  IRAQI_BANK: { short: 'Iraqi Bank', nameLbl: 'Bank / Wallet Name', namePh: 'FIB, ZainCash, AsiaHawala, FastPay...', holderLbl: 'Account Holder Name', holderPh: 'Full name on Iraqi bank / wallet', acctLbl: 'Phone / IBAN / Account Number', acctPh: '0750 123 4567 / IQ.. IBAN', netLbl: 'Currency / Branch (Optional)', netPh: 'IQD, Erbil, Baghdad...' },
  CRYPTO: { short: 'Crypto', nameLbl: 'Coin / Token Name', namePh: 'USDT TRC20, BTC, ETH...', holderLbl: 'Exchange / Label (Optional)', holderPh: 'Binance / Trust Wallet / OKX', acctLbl: 'Wallet Address (Long supported)', acctPh: 'T... / 0x... / bc1...', netLbl: 'Network (Important)', netPh: 'TRC20, ERC20, BEP20, SOL...' },
  CARD_TOPUP: { short: 'Card Top-Up', nameLbl: 'Card / Voucher Type', namePh: 'Asiacell, Korek, Zain, Visa Gift...', holderLbl: 'Provider / Label', holderPh: 'Voucher instructions label', acctLbl: 'Instructions / Serial Note', acctPh: 'Send card code via screenshot', netLbl: 'Region / Currency', netPh: 'Iraq IQD / USD...' },
  INTL_BANK: { short: 'EU / Intl Bank', nameLbl: 'Bank Name', namePh: 'Wise, Revolut, N26, HSBC...', holderLbl: 'Beneficiary Full Name', holderPh: 'Full legal account name', acctLbl: 'IBAN / Account Number', acctPh: 'DE89 3704 0044 ...', netLbl: 'SWIFT / BIC / Currency', netPh: 'SEPA / EUR / USD / SWIFT...' },
  WALLET: { short: 'E-Wallet', nameLbl: 'Wallet Name', namePh: 'Skrill, PayPal, Payeer, PerfectMoney...', holderLbl: 'Account Name', holderPh: 'Wallet owner name', acctLbl: 'Email / Wallet ID', acctPh: 'name@email.com / U1234567', netLbl: 'Currency (Optional)', netPh: 'USD, EUR, IQD...' }
};

function applyAdminPmTypeLabels() {
  const type = String(document.getElementById('admin-pm-type')?.value || 'IRAQI_BANK').toUpperCase();
  const m = PM_TYPE_META[type] || PM_TYPE_META.IRAQI_BANK;
  const setLbl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setPh = (id, v) => { const el = document.getElementById(id); if (el) el.placeholder = v; };
  setLbl('admin-pm-name-lbl', m.nameLbl);
  setPh('admin-pm-name', m.namePh);
  setLbl('admin-pm-holder-lbl', m.holderLbl);
  setPh('admin-pm-holder', m.holderPh);
  setLbl('admin-pm-account-lbl', m.acctLbl);
  setPh('admin-pm-account', m.acctPh);
  setLbl('admin-pm-network-lbl', m.netLbl);
  setPh('admin-pm-network', m.netPh);
}

// --- ADMIN PAYMENT METHODS MANAGER ---
function resetAdminPaymentMethodForm() {
  const setVal = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.value = v;
  };
  setVal('admin-pm-id', '');
  setVal('admin-pm-type', 'IRAQI_BANK');
  setVal('admin-pm-network', '');
  setVal('admin-pm-name', '');
  setVal('admin-pm-holder', '');
  setVal('admin-pm-account', '');
  setVal('admin-pm-notes', '');
  applyAdminPmTypeLabels();
  const depChk = document.getElementById('admin-pm-deposit-enabled');
  if (depChk) depChk.checked = true;
  const wdChk = document.getElementById('admin-pm-withdraw-enabled');
  if (wdChk) wdChk.checked = true;
  state.pmLogoDataUrl = '';
  state.pmQrDataUrl = '';
  ['admin-pm-logo-file', 'admin-pm-qr-file'].forEach((id) => {
    const f = document.getElementById(id);
    if (f) f.value = '';
  });
  ['admin-pm-logo-preview', 'admin-pm-qr-preview'].forEach((id) => {
    const p = document.getElementById(id);
    if (p) { p.innerHTML = ''; p.classList.add('hidden'); }
  });
  document.getElementById('admin-pm-feedback')?.classList.add('hidden');
}

function renderUploadThumb(previewId, src, caption) {
  const box = document.getElementById(previewId);
  if (!box) return;
  if (!src) {
    box.innerHTML = '';
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  box.innerHTML = `
    <img src="${escapeHtml(src)}" alt="${escapeHtml(caption)}" class="upload-thumb" />
    <span class="muted-small">${escapeHtml(caption)}</span>
  `;
  box.querySelector('img')?.addEventListener('click', () => openImageLightbox(src, caption));
}

function editAdminPaymentMethod(pm) {
  if (!pm) return;
  document.getElementById('admin-pm-id').value = pm.id;
  const typeEl = document.getElementById('admin-pm-type');
  if (typeEl) typeEl.value = pm.methodType || 'IRAQI_BANK';
  const netEl = document.getElementById('admin-pm-network');
  if (netEl) netEl.value = pm.network || '';
  applyAdminPmTypeLabels();
  document.getElementById('admin-pm-name').value = pm.name || '';
  document.getElementById('admin-pm-holder').value = pm.accountHolderName || '';
  document.getElementById('admin-pm-account').value = pm.accountNumber && pm.accountNumber.trim() !== '-' ? pm.accountNumber : '';
  document.getElementById('admin-pm-notes').value = pm.notes || '';
  document.getElementById('admin-pm-deposit-enabled').checked = pm.depositEnabled !== false;
  document.getElementById('admin-pm-withdraw-enabled').checked = pm.withdrawEnabled !== false;
  state.pmLogoDataUrl = pm.logoDataUrl || '';
  state.pmQrDataUrl = pm.qrDataUrl || '';
  renderUploadThumb('admin-pm-logo-preview', state.pmLogoDataUrl, 'Current Logo');
  renderUploadThumb('admin-pm-qr-preview', state.pmQrDataUrl, 'Current QR');
  document.getElementById('admin-pm-name')?.focus();
}

async function saveAdminPaymentMethod() {
  const fb = document.getElementById('admin-pm-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  if (!state.isAdmin || !state.user) return;

  const existingId = (document.getElementById('admin-pm-id')?.value || '').trim();
  const methodType = String(document.getElementById('admin-pm-type')?.value || 'IRAQI_BANK').toUpperCase();
  const network = (document.getElementById('admin-pm-network')?.value || '').trim().slice(0, 40);
  const name = (document.getElementById('admin-pm-name')?.value || '').trim().slice(0, 60);
  const holder = (document.getElementById('admin-pm-holder')?.value || '').trim().slice(0, 80);
  const rawAccount = (document.getElementById('admin-pm-account')?.value || '').trim().slice(0, 160);
  const notes = (document.getElementById('admin-pm-notes')?.value || '').trim().slice(0, 300);
  const depositEnabled = Boolean(document.getElementById('admin-pm-deposit-enabled')?.checked);
  const withdrawEnabled = Boolean(document.getElementById('admin-pm-withdraw-enabled')?.checked);
  const account = rawAccount || (!depositEnabled ? '-' : '');

  if (name.length < 1) {
    showFb('Method name is required.', false);
    return;
  }
  if (depositEnabled && account.length < 1) {
    showFb('Account / address is required for deposit methods.', false);
    return;
  }

  try {
    await savePaymentMethodRow({
      id: existingId || null,
      methodType,
      network,
      name,
      logoDataUrl: state.pmLogoDataUrl || null,
      accountHolderName: holder,
      accountNumber: account,
      qrDataUrl: state.pmQrDataUrl || null,
      notes: notes || null,
      depositEnabled,
      withdrawEnabled
    }, state.user.uid);
    state.paymentMethods = await loadPaymentMethods(true);
    renderPaymentMethodSelectors();
    renderAdminPaymentMethods();
    renderAdminHubBadges();
    resetAdminPaymentMethodForm();
    showFb(`Payment method "${name}" saved!`, true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'save'), false);
  }
}

async function toggleAdminPaymentMethodFlag(pm, field) {
  if (!state.isAdmin || !state.user || !pm) return;
  const nextVal = !(pm[field] !== false);
  try {
    await savePaymentMethodRow({
      id: pm.id,
      methodType: pm.methodType || 'IRAQI_BANK',
      network: pm.network || '',
      name: pm.name,
      logoDataUrl: pm.logoDataUrl || null,
      accountHolderName: pm.accountHolderName || '',
      accountNumber: pm.accountNumber && pm.accountNumber.trim() ? pm.accountNumber : '-',
      qrDataUrl: pm.qrDataUrl || null,
      notes: pm.notes || null,
      depositEnabled: field === 'depositEnabled' ? nextVal : pm.depositEnabled !== false,
      withdrawEnabled: field === 'withdrawEnabled' ? nextVal : pm.withdrawEnabled !== false
    }, state.user.uid);
    state.paymentMethods = await loadPaymentMethods(true);
    renderPaymentMethodSelectors();
    renderAdminPaymentMethods();
    renderAdminHubBadges();
  } catch (err) {
    setBanner(formatFriendlyError(err, 'save'));
  }
}

async function deleteAdminPaymentMethod(pmId, pmName) {
  if (!state.isAdmin) return;
  if (!window.confirm(`Delete payment method "${pmName}"?`)) return;
  try {
    await deletePaymentMethodRow(pmId);
    state.paymentMethods = await loadPaymentMethods(true);
    renderPaymentMethodSelectors();
    renderAdminPaymentMethods();
    renderAdminHubBadges();
    setBanner(`Deleted payment method "${pmName}".`);
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

// --- ADMIN USER MANAGEMENT ---
async function createAdminUserDirectly() {
  const fb = document.getElementById('admin-cu-feedback');
  const btn = document.getElementById('btn-admin-create-user');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  if (!state.isAdmin || !state.user) return;

  const rawUser = (document.getElementById('admin-cu-username')?.value || '').trim();
  const password = document.getElementById('admin-cu-password')?.value || '';
  const rawRole = state.isProAdmin ? (document.getElementById('admin-cu-role')?.value || 'player') : 'player';
  const role = (rawRole === 'admin' || rawRole === 'normal_admin') ? 'admin' : 'player';
  const adminTier = rawRole === 'normal_admin' ? 'normal' : (rawRole === 'admin' ? 'pro' : null);
  const startBal = Math.max(0, Math.min(PRO_ADMIN_MAX_BALANCE_IQD, parseIqdInput(document.getElementById('admin-cu-balance')?.value)));

  const email = normalizeUsernameToEmail(rawUser);
  if (rawUser.length < 2 || !email) {
    showFb('Enter a valid username (letters/numbers) or email.', false);
    return;
  }
  if (password.length < 6) {
    showFb('Password must be at least 6 characters.', false);
    return;
  }
  if (state.isNormalAdmin && startBal > state.adminBalance) {
    showFb(`Insufficient admin balance! Remaining limit: ${formatIqd(state.adminBalance)}`, false);
    return;
  }

  const displayName = rawUser.slice(0, 50);
  const username = (rawUser.includes('@') ? rawUser.split('@')[0] : rawUser).slice(0, 40);

  if (btn) btn.disabled = true;
  try {
    const createRes = await adminCreateUserAccount({
      email: email.slice(0, 120),
      password,
      displayName,
      username,
      role,
      adminTier,
      startBalance: startBal,
      callerUid: state.user.uid
    });
    if (!createRes?.ok) {
      throw new Error('Could not confirm user creation. Please try again.');
    }
    if (createRes?.remaining_admin_balance != null && state.isNormalAdmin && !state.isProAdmin) {
      state.adminBalance = Math.max(0, Number(createRes.remaining_admin_balance));
      applyAdminRoleUi();
    }
    document.getElementById('admin-cu-username').value = '';
    document.getElementById('admin-cu-password').value = '';
    const balEl = document.getElementById('admin-cu-balance');
    if (balEl) balEl.value = '0';
    showFb(`User "${displayName}" created & active! Login ID: ${rawUser.includes('@') ? email : username}`, true);
    await refreshAdminPageData('users');
  } catch (err) {
    showFb(formatFriendlyError(err, 'action'), false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function openBalanceModal(u) {
  if (!u) return;
  state.balanceModalTargetUid = u.userId;
  const sum = document.getElementById('admin-bal-user-summary');
  const limitNote = state.isNormalAdmin && !state.isProAdmin
    ? ` • My Limit: ${formatIqd(state.adminBalance)}`
    : '';
  if (sum) sum.textContent = `${u.displayName || 'Player'} (${u.username || u.email || u.userId}) • Current: ${formatIqd(u.balance)}${limitNote}`;
  document.getElementById('admin-bal-amount').value = formatNumConfig(5000);
  document.getElementById('admin-bal-note').value = '';
  document.getElementById('admin-bal-feedback')?.classList.add('hidden');
  document.getElementById('admin-balance-modal')?.classList.remove('hidden');
}

async function adjustAdminUserBalance(isAdd) {
  const fb = document.getElementById('admin-bal-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const uid = state.balanceModalTargetUid;
  const amt = parseIqdInput(document.getElementById('admin-bal-amount')?.value);
  const note = (document.getElementById('admin-bal-note')?.value || '').trim().slice(0, 200);
  if (!uid || !state.isAdmin || amt <= 0) {
    showFb('Enter a valid amount above 0 IQD.', false);
    return;
  }

  try {
    const rawDelta = isAdd ? amt : -amt;
    const res = await adminAdjustBalanceRpc({
      targetUid: uid,
      delta: rawDelta,
      note: note || (rawDelta > 0 ? 'Admin credit' : 'Admin deduction')
    });
    const finalDelta = Number(res?.delta ?? rawDelta);
    const finalBal = Number(res?.balance_after ?? res?.new_balance ?? res?.balance ?? 0);
    if (res?.remaining_admin_balance != null && state.isNormalAdmin && !state.isProAdmin) {
      state.adminBalance = Math.max(0, Number(res.remaining_admin_balance));
      applyAdminRoleUi();
    }
    document.getElementById('admin-balance-modal')?.classList.add('hidden');
    setBanner(`Balance updated (${finalDelta > 0 ? '+' : ''}${formatIqd(finalDelta)}) → ${formatIqd(finalBal)}`);
    refreshAdminPageData('balance');
  } catch (err) {
    showFb(formatFriendlyError(err, 'action'), false);
  }
}

async function resetAllUsersBalanceToZero() {
  if (!state.isProAdmin || !state.user) return;
  const targets = (state.adminUsers || []).filter((u) => u.role !== 'admin' && Number(u.balance || 0) > 0);
  if (!targets.length) {
    setBanner('All player balances are already 0 IQD.');
    return;
  }
  if (!window.confirm(`Reset balance to 0 IQD for ${targets.length} player account(s)?`)) return;
  let updated = 0;
  try {
    for (const u of targets) {
      const curBal = Number(u.balance || 0);
      if (curBal <= 0) continue;
      await adminAdjustBalanceRpc({
        targetUid: u.userId,
        delta: -curBal,
        note: 'Admin bulk reset to 0 IQD'
      });
      updated++;
    }
    setBanner(`Reset ${updated} player balance(s) to 0 IQD.`);
    refreshAdminPageData('users');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

async function toggleBanAdminUser(u) {
  if (!state.isAdmin || !u) return;
  if (u.userId === state.user.uid) {
    setBanner('You cannot ban your own admin account.');
    return;
  }
  const nextStatus = (u.status === 'banned' || u.status === 'suspended') ? 'active' : 'banned';
  try {
    await adminSetUserStatusRow(u.userId, nextStatus);
    setBanner(`${u.displayName || 'User'} status set to ${nextStatus.toUpperCase()}.`);
    refreshAdminPageData('users');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

async function toggleRoleAdminUser(u) {
  if (!state.isAdmin || !u) return;
  if (u.userId === state.user.uid) {
    setBanner('You cannot change your own active admin role here.');
    return;
  }
  if ((u.email || '').toLowerCase() === BOOTSTRAP_ADMIN_EMAIL) {
    setBanner('Bootstrap owner role cannot be demoted.');
    return;
  }
  const nextRole = u.role === 'admin' ? 'player' : 'admin';
  try {
    if (nextRole === 'admin') {
      await adminUpsertRoleRpc({
        targetUid: u.userId,
        email: String(u.email || `${u.userId}@${USERNAME_SYNTHETIC_DOMAIN}`).slice(0, 120),
        displayName: u.displayName || '',
        username: u.username || null,
        tier: 'pro',
        adminBalance: 0,
        disabled: false
      });
    } else {
      await adminRemoveRoleRow(u.userId);
    }
    setBanner(`${u.displayName || 'User'} role updated to ${nextRole.toUpperCase()}.`);
    refreshAdminPageData('users');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

async function resetPasswordAdminUser(u) {
  if (!state.isAdmin || !u) return;
  try {
    const email = String(u.email || '');
    if (email && !email.endsWith(`@${USERNAME_SYNTHETIC_DOMAIN}`) && email.includes('@')) {
      await sendPasswordReset(email);
      setBanner(`Password reset email sent to ${email}.`);
    } else {
      setBanner(`Marked "${u.displayName || u.username}" for password reset.`);
    }
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

async function deleteAdminUser(u) {
  if (!state.isAdmin || !u) return;
  if (u.userId === state.user.uid) {
    setBanner('You cannot delete your own active admin account.');
    return;
  }
  if (!window.confirm(`Permanently delete user "${u.displayName || u.email}"?`)) return;
  try {
    await adminDeleteUserRpc(u.userId, 'Deleted by admin');
    setBanner(`Deleted user "${u.displayName || u.userId}".`);
    refreshAdminPageData('users');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

// --- RENDERERS ---
function renderAll() {
  if (!state.profile) return;
  animateDisplayedBalance(state.profile.balance);
  renderStudioAndActiveSets();
  renderKenoGrid();
  renderBetSlipControls();
  renderOutcomeSection();
  renderHistorySection();
  renderDashboard();
  renderUserNotificationsUi();
  renderMaintenanceUi();
}

function renderStudioAndActiveSets() {
  const tr = I18N[currentLang] || I18N.en;
  const phasePill = document.getElementById('studio-phase-pill');
  const titleEl = document.getElementById('result-card-title');
  const totalEl = document.getElementById('result-card-total');
  const ballBox = document.getElementById('twenty-ball-box');

  // Strict separation: during active draw, show ONLY balls revealed AFTER entering the S-tube!
  const lastCompleted = state.rounds.find((r) => Number(r.roundNumber) < state.globalRoundNumber) || state.rounds[0];
  const displayBalls = state.isDrawing
    ? state.revealedBalls
    : (lastCompleted?.drawnNumbers || []);

  if (titleEl) {
    titleEl.textContent = state.isDrawing
      ? `${tr.liveDrawLabel} • KN${state.drawingRoundNumber} (${state.revealedBalls.length}/20)`
      : `${tr.lastGameResult}${lastCompleted ? ` • KN${lastCompleted.roundNumber}` : ''}`;
  }
  if (phasePill) phasePill.textContent = state.isDrawing ? tr.phaseDrawing : tr.phasePlaceBets;
  if (totalEl) totalEl.textContent = `${tr.totalLabel} ${displayBalls.reduce((a, b) => a + b, 0)}`;

  kenoAudio.setDrawingActive(Boolean(state.isDrawing));
  if (studioRenderer) {
    studioRenderer.setState({
      queueBalls: state.isDrawing ? state.queueBalls : [],
      revealedCount: state.isDrawing ? state.revealedBalls.length : 0,
      isDrawing: state.isDrawing,
      zoomMode: state.zoomCam,
      totalLabel: tr.totalLabel,
      roundNumber: state.drawingRoundNumber || state.globalRoundNumber
    });
  }

  if (ballBox) {
    const drawnHighlightSet = state.isDrawing ? new Set(state.revealedBalls) : state.selectedNumbers;
    ballBox.innerHTML = '';
    for (let i = 0; i < 20; i++) {
      const b = displayBalls[i];
      const div = document.createElement('div');
      if (b != null) {
        const cIdx = Math.floor(Math.max(0, Math.min(79, b - 1)) / 10);
        const isPop = state.isDrawing && state.lastPopBall === b && i === displayBalls.length - 1;
        const isHit = state.selectedNumbers.has(b) && (state.isDrawing ? drawnHighlightSet.has(b) : false);
        div.className = `studio-ball c${cIdx}${isHit || (!state.isDrawing && state.selectedNumbers.has(b)) ? ' hit' : ''}${isPop ? ' pop-in' : ''}`;
        div.innerHTML = `<span>${b}</span>`;
      } else {
        div.className = 'studio-ball empty';
      }
      ballBox.appendChild(div);
    }
    if (state.isDrawing && state.lastPopBall != null) {
      state.lastPopBall = null;
    }
  }

  // Top 3 Wins
  const top3El = document.getElementById('top3-wins-box');
  if (top3El) {
    const topWins = state.tickets.filter((t) => t.payout > 0).sort((a, b) => b.payout - a.payout).slice(0, 3);
    top3El.innerHTML = topWins.length
      ? topWins.map((w, i) => `<div class="top3-row"><span class="medal" style="background:${['#ffd60a', '#d1d5db', '#d97736'][i]}">${i + 1}</span><span>${formatIqd(w.payout)}</span></div>`).join('')
      : `<p class="panel-copy">${escapeHtml(tr.noWinsYet)}</p>`;
  }

  // One-click Re-bet Last Round button (appears immediately after the 20-ball draw completes!)
  renderRebetLastRoundBar();

  // My Active Sets: compact collapsible summary BEFORE draw, auto-expanded & sorted by luck DURING live draw!
  const active = state.tickets.filter((t) => t.status === 'PENDING');
  const panel = document.getElementById('active-sets-panel');
  if (!panel) return;
  if (active.length === 0) {
    panel.classList.add('hidden');
    state.activeSetsExpanded = false;
    return;
  }
  panel.classList.remove('hidden');
  const totalActiveStake = active.reduce((s, t) => s + Number(t.stake || 0), 0);
  const isExpanded = Boolean(state.isDrawing || state.activeSetsExpanded);
  const activeSetsTitleEl = document.getElementById('active-sets-title');
  const metaEl = document.getElementById('active-sets-meta');
  const toggleBtn = document.getElementById('btn-toggle-active-sets');
  const listEl = document.getElementById('active-sets-list');

  if (activeSetsTitleEl) {
    activeSetsTitleEl.textContent = state.isDrawing
      ? tr.activeSetsTitle(active.length)
      : (tr.activeSetsCompactTitle ? tr.activeSetsCompactTitle(active.length) : tr.activeSetsTitle(active.length));
  }
  if (metaEl) {
    metaEl.textContent = formatIqd(totalActiveStake);
  }
  if (toggleBtn) {
    toggleBtn.classList.toggle('hidden', Boolean(state.isDrawing));
    toggleBtn.textContent = state.activeSetsExpanded
      ? (tr.hideSets || 'Hide ▴')
      : (tr.showAllSets ? tr.showAllSets(active.length) : `Show All (${active.length}) ▾`);
  }
  if (!listEl) return;
  listEl.classList.toggle('hidden', !isExpanded);
  if (!isExpanded) {
    listEl.innerHTML = '';
    return;
  }

  const liveRevealedSet = new Set(state.isDrawing ? state.revealedBalls : []);
  const evaluated = active.map((t) => {
    const isThisDrawRound = state.isDrawing && Number(t.roundNumber) === Number(state.drawingRoundNumber);
    const hits = isThisDrawRound ? (t.selectedNumbers || []).filter((n) => liveRevealedSet.has(n)) : [];
    const score = (isThisDrawRound ? 100000 : 0) + hits.length * 1000 + Number(t.roundNumber || 0);
    return { t, hits, isThisDrawRound, score };
  }).sort((a, b) => b.score - a.score);

  listEl.innerHTML = evaluated.map((e, idx) => `
    <div class="active-set-card ${idx === 0 && e.hits.length > 0 ? 'top-lucky' : ''}">
      <div class="card-header-row">
        <strong>#${idx + 1} • KN${e.t.roundNumber} • ${escapeHtml(betTypeLabel(e.t.betType, tr))} (${formatIqd(e.t.stake)})</strong>
        <span class="status-pill pending">${escapeHtml(tr.statusPending)} • ${escapeHtml(tr.hitsWord)}: ${e.hits.length}/${(e.t.selectedNumbers || []).length}</span>
      </div>
      <div class="mini-nums-row">
        ${(e.t.selectedNumbers || []).map((n) => `<span class="mini-num ${e.isThisDrawRound && liveRevealedSet.has(n) ? 'hit' : ''}">${n}</span>`).join('')}
      </div>
    </div>
  `).join('');
}

function renderKenoGrid() {
  const tr = I18N[currentLang] || I18N.en;
  const container = document.getElementById('keno-grid-container');
  if (!container) return;
  container.innerHTML = '';
  const drawnSet = new Set(state.isDrawing ? state.revealedBalls : []);

  for (let r = 0; r < 8; r++) {
    const rowDiv = document.createElement('div');
    rowDiv.className = 'keno-row';
    const colorClass = `r${r}`;

    for (let c = 1; c <= 10; c++) {
      const n = r * 10 + c;
      const isSel = state.selectedNumbers.has(n);
      const isDrawn = drawnSet.has(n);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `keno-cell ${colorClass}${isSel && isDrawn ? ' hit' : isSel ? ' selected' : isDrawn ? ' drawn' : ''}`;
      btn.textContent = String(n);
      btn.addEventListener('click', () => {
        if (state.selectedNumbers.has(n)) state.selectedNumbers.delete(n);
        else if (state.selectedNumbers.size < 10) state.selectedNumbers.add(n);
        else setBanner(tr.errMaxNumbers);
        renderKenoGrid();
        renderBetSlipControls();
      });
      rowDiv.appendChild(btn);
    }

    const rowBtn = document.createElement('button');
    rowBtn.type = 'button';
    rowBtn.className = 'row-circle-btn';
    rowBtn.innerHTML = '<span></span>';
    rowBtn.addEventListener('click', () => {
      const rowNums = Array.from({ length: 10 }, (_, idx) => r * 10 + idx + 1);
      const allIn = rowNums.every((n) => state.selectedNumbers.has(n));
      if (allIn) rowNums.forEach((n) => state.selectedNumbers.delete(n));
      else rowNums.forEach((n) => { if (state.selectedNumbers.size < 10) state.selectedNumbers.add(n); });
      renderKenoGrid();
      renderBetSlipControls();
    });
    rowDiv.appendChild(rowBtn);
    container.appendChild(rowDiv);
  }
}

function renderBetSlipControls() {
  const tr = I18N[currentLang] || I18N.en;
  renderRoundLockBanner();
  const targetRound = getTargetBetRound();

  const confirmBtn = document.getElementById('btn-confirm-set');
  if (confirmBtn) confirmBtn.textContent = state.oneClickBet ? tr.betOneClickBtn(formatIqd(state.stake)) : tr.confirmBtn(state.selectedNumbers.size);

  const slipChip = document.getElementById('btn-open-slip-chip');
  if (slipChip) {
    slipChip.classList.toggle('hidden', state.stagedDrafts.length === 0);
    slipChip.textContent = tr.slipChip(state.stagedDrafts.length);
  }

  const cfg = getCfg();
  const rt = rTr();
  document.getElementById('slip-title').textContent = tr.slipTitle(state.stagedDrafts.length);
  document.getElementById('slip-stake-display').textContent = formatIqd(state.stake);
  const stakeInput = document.getElementById('slip-stake-input');
  if (stakeInput && document.activeElement !== stakeInput) {
    stakeInput.value = formatNumConfig(state.stake);
  }
  const rangeEl = document.getElementById('slip-stake-range');
  if (rangeEl) rangeEl.textContent = rt.stakeRange(cfg);
  document.querySelectorAll('[data-set-stake]').forEach((chip) => {
    chip.classList.toggle('active', Number(chip.dataset.setStake) === Number(state.stake));
  });

  const total = state.stagedDrafts.reduce((s, d) => s + Number(d.stake || 0), 0);
  const rawMaxWin = state.stagedDrafts.reduce((s, d) => {
    const m = maxMultiplierFor(d.selectedNumbers.length, d.betType, cfg.happyHourMultiplier);
    return s + Math.round(Number(d.stake || 0) * m);
  }, 0);
  const maxWin = Math.min(rawMaxWin, cfg.maxPayoutPerUserPerRound);
  document.getElementById('slip-total-stake').textContent = tr.totalStakeLabel(formatIqd(total));
  document.getElementById('slip-max-win').textContent = tr.maxWinLabel(formatIqd(maxWin));

  document.getElementById('staged-drafts-list').innerHTML = state.stagedDrafts.map((d) => `
    <div class="staged-draft">
      <div>
        <div class="gold-label">${escapeHtml(tr.acceptedOnRound(targetRound))}</div>
        <div><strong>${escapeHtml(betTypeLabel(d.betType, tr))}: ${d.selectedNumbers.join(', ')}</strong></div>
        <div class="emerald-small">${formatIqd(d.stake)} • ${escapeHtml(tr.maxMultLabel(d.maxMultiplier))}</div>
      </div>
      <button class="close-btn" type="button" data-remove-draft="${escapeHtml(d.id)}">✕</button>
    </div>
  `).join('');

  document.querySelectorAll('[data-remove-draft]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.stagedDrafts = state.stagedDrafts.filter((d) => d.id !== btn.dataset.removeDraft);
      setSlipError(null);
      if (state.stagedDrafts.length === 0) document.getElementById('bet-slip-modal')?.classList.add('hidden');
      renderBetSlipControls();
    });
  });
}

function renderOutcomeSection() {
  const tr = I18N[currentLang] || I18N.en;
  const cfg = getCfg();
  const el = document.getElementById('outcome-content');
  if (!el) return;
  if (state.outcomeTab === 'table') {
    let html = '<div class="odds-grid-table">';
    html += `<div class="odds-row"><span></span>${Array.from({ length: 10 }, (_, i) => `<span style="text-align:center">${i + 1}</span>`).join('')}</div>`;
    for (let hits = 0; hits <= 10; hits++) {
      html += `<div class="odds-row"><span>${hits}</span>`;
      for (let picks = 1; picks <= 10; picks++) {
        const m = cfg.payoutTable[picks]?.[hits];
        const cls = m == null ? '' : hits % 2 === 1 ? 'gold' : 'gray';
        html += `<div class="odds-cell ${cls}">${m ?? ''}</div>`;
      }
      html += '</div>';
    }
    el.innerHTML = html + '</div>';
  } else if (state.outcomeTab === 'odds') {
    el.innerHTML = Array.from({ length: 10 }, (_, i) => i + 1).map((n) => `
      <div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px solid #262a34;font-size:12px;">
        <strong>${n} ${escapeHtml(tr.ballsWord)}</strong>
        <span class="gold-label">${escapeHtml(tr.allLabel)}: ${cfg.allInOdds[n]}x</span>
        <span class="emerald-text">${escapeHtml(tr.noneLabel)}: ${cfg.noneInOdds[n]}x</span>
      </div>
    `).join('');
  } else {
    const freq = {};
    state.rounds.forEach((r) => (r.drawnNumbers || []).forEach((n) => { freq[n] = (freq[n] || 0) + 1; }));
    const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 10);
    el.innerHTML = top.length
      ? `<div class="mini-nums-row">${top.map(([n, c]) => `<span class="mini-num hit">${n} (${c}x)</span>`).join('')}</div>`
      : `<p class="panel-copy">${escapeHtml(tr.emptyStats)}</p>`;
  }
}

function getSecondsUntilRoundDraw(roundNum) {
  const dur = Math.max(30, Math.min(300, Number(state.config.roundDurationSeconds || 180)));
  const endMs = (Number(roundNum) - 839850 + 1) * dur * 1000;
  return Math.floor((endMs - getServerNowMs()) / 1000);
}

function canCancelTicket(t) {
  if (!t || t.status !== 'PENDING') return false;
  return getSecondsUntilRoundDraw(t.roundNumber) > 5;
}

function getLastCompletedRoundTickets() {
  const prev = (state.tickets || []).filter((t) =>
    t &&
    t.status !== 'CANCELLED' &&
    Array.isArray(t.selectedNumbers) &&
    t.selectedNumbers.length > 0 &&
    Number(t.roundNumber) < Number(state.globalRoundNumber)
  );
  if (!prev.length) return [];
  const maxRound = Math.max(...prev.map((t) => Number(t.roundNumber || 0)));
  return prev.filter((t) => Number(t.roundNumber) === maxRound);
}

function renderRebetLastRoundBar() {
  const bar = document.getElementById('rebet-last-round-bar');
  const titleEl = document.getElementById('rebet-btn-title');
  const subEl = document.getElementById('rebet-btn-sub');
  const btn = document.getElementById('btn-rebet-last-round');
  if (!bar) return;

  // Show prominently right after the 20-ball draw finishes (not while drawing)
  if (state.isDrawing || !state.user) {
    bar.classList.add('hidden');
    return;
  }
  const lastSets = getLastCompletedRoundTickets();
  if (!lastSets.length) {
    bar.classList.add('hidden');
    return;
  }
  const at = aTr();
  const totalStake = lastSets.reduce((s, t) => s + Number(t.stake || 0), 0);
  if (titleEl) titleEl.textContent = at.rebetTitle;
  if (subEl) subEl.textContent = at.rebetSub(lastSets.length, formatIqd(totalStake));
  if (btn) btn.disabled = Boolean(state.isPlacingBet);
  bar.classList.remove('hidden');
}

document.getElementById('btn-rebet-last-round')?.addEventListener('click', async () => {
  if (state.isDrawing || state.isPlacingBet || !state.user) return;
  const lastSets = getLastCompletedRoundTickets();
  if (!lastSets.length) return;
  const at = aTr();
  const btn = document.getElementById('btn-rebet-last-round');
  const titleEl = document.getElementById('rebet-btn-title');
  if (btn) btn.disabled = true;
  if (titleEl) titleEl.textContent = at.rebetConfirming;
  try {
    const drafts = lastSets.map((t) => ({
      selectedNumbers: [...t.selectedNumbers],
      betType: t.betType || 'SYSTEM',
      stake: Number(t.stake || getCfg().minStake)
    }));
    await placeDrafts(drafts);
  } finally {
    if (btn) btn.disabled = false;
    if (titleEl) titleEl.textContent = at.rebetTitle;
    renderRebetLastRoundBar();
  }
});

async function cancelPendingTicket(ticketId) {
  if (!state.user || !ticketId) return;
  const tr = I18N[currentLang] || I18N.en;
  try {
    const res = await cancelBetRpc(ticketId);
    const refundedStake = Number(res?.refunded_stake || 0);
    const msg = typeof tr.cancelRefundSuccess === 'function'
      ? tr.cancelRefundSuccess(formatIqd(refundedStake))
      : `Ticket cancelled & ${formatIqd(refundedStake)} refunded!`;
    setBanner(msg);
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

function getTicketDisplayStatus(t) {
  if (t.status === 'PENDING') return 'PENDING';
  if (t.status === 'CANCELLED') return 'CANCELLED';
  if (t.status === 'WIN' || t.status === 'LOST') return t.status;
  return Number(t.payout || 0) > 0 ? 'WIN' : 'LOST';
}

function renderHistorySection() {
  const tr = I18N[currentLang] || I18N.en;
  const el = document.getElementById('history-content');
  if (!el) return;
  if (!state.user && state.historyTab !== 'results') state.historyTab = 'results';
  if (state.historyTab === 'bets') {
    el.innerHTML = state.tickets.length
      ? state.tickets.slice(0, 15).map((t) => {
        const st = getTicketDisplayStatus(t);
        const stCls = st.toLowerCase();
        const hitsCount = (t.matchedNumbers || []).length;
        const pickCount = (t.selectedNumbers || []).length;
        const isPending = st === 'PENDING';
        const secsLeft = isPending ? getSecondsUntilRoundDraw(t.roundNumber) : 0;
        const cancellable = isPending && secsLeft > 5;
        const cancelHtml = isPending
          ? `<button type="button" class="cancel-bet-btn" data-cancel-ticket="${escapeHtml(t.id)}" ${cancellable ? '' : 'disabled'}>${escapeHtml(cancellable ? (tr.cancelBetBtn || 'Cancel') : (tr.cancelLockedHint || 'Locked (5s)'))}</button>`
          : '';
        const reducedHtml = st === 'WIN' && Number(t.reductionPercent || 0) > 0 && Number(t.rawPayout || 0) > Number(t.payout || 0)
          ? `<div class="payout-reduction-note">${escapeHtml(rTr().reducedLine(t.rawPayout, t.reductionPercent, t.payout))}</div>`
          : '';
        return `
          <div class="ledger-card">
            <div class="card-header-row">
              <strong>KN${t.roundNumber} • ${escapeHtml(betTypeLabel(t.betType, tr))}</strong>
              <span class="status-pill ${stCls}">${escapeHtml(statusLabel(st, tr))}</span>
            </div>
            <div class="card-header-row" style="margin-top:5px;">
              <span class="muted-small">${(t.selectedNumbers || []).join(', ')} • ${escapeHtml(tr.hitsWord)}: ${hitsCount}/${pickCount}</span>
              <strong class="mono ${st === 'WIN' ? 'emerald-text' : st === 'LOST' || st === 'CANCELLED' ? '' : 'gold-label'}">${st === 'PENDING' || st === 'CANCELLED' ? formatIqd(t.stake) : st === 'WIN' ? `+${formatIqd(t.payout)}` : `0 IQD`}</strong>
            </div>
            ${reducedHtml}
            ${cancelHtml ? `<div class="card-header-row" style="margin-top:8px;justify-content:flex-end;">${cancelHtml}</div>` : ''}
          </div>
        `;
      }).join('')
      : `<p class="panel-copy">${escapeHtml(tr.emptyBets)}</p>`;
    el.querySelectorAll('[data-cancel-ticket]').forEach((btn) => {
      btn.addEventListener('click', () => cancelPendingTicket(btn.dataset.cancelTicket));
    });
  } else if (state.historyTab === 'results') {
    el.innerHTML = state.rounds.slice(0, 6).map((r) => `
      <div class="ledger-card">
        <div class="card-header-row"><strong>KN${r.roundNumber}</strong><span class="gold-label">${escapeHtml(tr.totalLabel)} ${(r.drawnNumbers || []).reduce((a, b) => a + b, 0)}</span></div>
        <div class="mini-nums-row">${(r.drawnNumbers || []).map((n) => `<span class="mini-num">${n}</span>`).join('')}</div>
      </div>
    `).join('');
  } else {
    const wins = state.tickets.filter((t) => t.payout > 0).sort((a, b) => b.payout - a.payout).slice(0, 3);
    el.innerHTML = wins.length
      ? wins.map((w) => `<div class="ledger-card"><strong class="emerald-text">${formatIqd(w.payout)}</strong> • KN${w.roundNumber}</div>`).join('')
      : `<p class="panel-copy">${escapeHtml(tr.emptyWins)}</p>`;
  }
}

function renderWalletReqCard(r) {
  const tr = I18N[currentLang] || I18N.en;
  const st = (r.status || 'PENDING').toLowerCase();
  const sign = r.type === 'DEPOSIT' ? '+' : '−';
  const typeText = r.type === 'DEPOSIT' ? tr.typeDeposit : tr.typeWithdraw;
  const dt = formatDateTime(r.createdAt);
  const thumbSrc = r.screenshotDataUrl || r.userQrDataUrl || '';
  return `
    <div class="ledger-card">
      <div class="card-header-row">
        <strong>${escapeHtml(typeText)} • <span class="notranslate" translate="no">${escapeHtml(r.method)}</span></strong>
        <span class="status-pill ${st}">${escapeHtml(statusLabel(r.status, tr))}</span>
      </div>
      <div class="card-header-row" style="margin-top:6px;">
        <span class="muted-small"><span class="notranslate" translate="no" dir="ltr">${escapeHtml(r.accountNumber)}</span>${r.transferReference ? ` • Ref: <span class="notranslate" translate="no" dir="ltr">${escapeHtml(r.transferReference)}</span>` : ''}${dt ? ` • <span dir="ltr">${escapeHtml(dt)}</span>` : ''}</span>
        <strong class="mono ${r.type === 'DEPOSIT' ? 'emerald-text' : 'gold-label'}" dir="ltr">${sign}${formatIqd(r.amount)}</strong>
      </div>
      ${thumbSrc ? `
        <div class="admin-req-thumbs">
          <img src="${escapeHtml(thumbSrc)}" alt="Proof" class="upload-thumb" data-lightbox-src="${escapeHtml(thumbSrc)}" data-lightbox-cap="${escapeHtml(typeText)} • ${formatIqd(r.amount)}" />
        </div>
      ` : ''}
      ${r.adminNote ? `<div class="admin-note-box ${st === 'approved' ? 'approved' : ''}">Admin Note: ${escapeHtml(r.adminNote)}</div>` : ''}
    </div>
  `;
}

function renderTicketLedgerCard(t, tr) {
  const st = getTicketDisplayStatus(t);
  const stCls = st.toLowerCase();
  const hitsCount = (t.matchedNumbers || []).length;
  const picksCount = (t.selectedNumbers || []).length;
  const matchedSet = new Set(t.matchedNumbers || []);
  const amountText = st === 'PENDING' || st === 'CANCELLED'
    ? formatIqd(t.stake)
    : st === 'WIN'
      ? `+${formatIqd(t.payout)}`
      : '0 IQD';
  const isPending = st === 'PENDING';
  const cancellable = isPending && canCancelTicket(t);
  const cancelHtml = isPending
    ? `<button type="button" class="cancel-bet-btn" data-cancel-ticket="${escapeHtml(t.id)}" ${cancellable ? '' : 'disabled'}>${escapeHtml(cancellable ? (tr.cancelBetBtn || 'Cancel') : (tr.cancelLockedHint || 'Locked (5s)'))}</button>`
    : '';

  return `
    <div class="ledger-card">
      <div class="card-header-row">
        <strong>KN${t.roundNumber} • ${escapeHtml(betTypeLabel(t.betType, tr))}</strong>
        <span class="status-pill ${stCls}">${escapeHtml(statusLabel(st, tr))}</span>
      </div>
      <div class="card-header-row" style="margin-top:6px;">
        <span class="muted-small">${escapeHtml(tr.hitsWord)}: ${hitsCount}/${picksCount} • Stake: ${formatIqd(t.stake)}</span>
        <strong class="mono ${st === 'WIN' ? 'emerald-text' : st === 'LOST' || st === 'CANCELLED' ? '' : 'gold-label'}">${amountText}</strong>
      </div>
      <div class="mini-nums-row">
        ${(t.selectedNumbers || []).map((n) => `<span class="mini-num ${matchedSet.has(n) ? 'hit' : ''}">${n}</span>`).join('')}
      </div>
      ${st === 'WIN' && Number(t.reductionPercent || 0) > 0 && Number(t.rawPayout || 0) > Number(t.payout || 0)
        ? `<div class="payout-reduction-note">${escapeHtml(rTr().reducedLine(t.rawPayout, t.reductionPercent, t.payout))}</div>`
        : ''}
      ${cancelHtml ? `<div class="card-header-row" style="margin-top:8px;justify-content:flex-end;">${cancelHtml}</div>` : ''}
    </div>
  `;
}

function renderDashboard() {
  if (!state.profile) return;
  const tr = I18N[currentLang] || I18N.en;
  const p = state.profile;
  const liveBal = balanceStore.version >= 0 ? balanceStore.balance : p.balance;
  if (!state.balAnimRaf) {
    const topBalEl = document.getElementById('dash-top-balance');
    if (topBalEl) topBalEl.textContent = formatIqd(liveBal);
  }
  document.getElementById('dash-name').textContent = p.displayName || 'Nova Player';
  document.getElementById('dash-email').textContent = p.email || state.user?.email || '';
  const avatarWrap = document.getElementById('dash-profile-avatar');
  if (avatarWrap) {
    const photo = p.avatarUrl || state.user?.photoURL || '';
    if (photo) {
      avatarWrap.innerHTML = `<img src="${escapeHtml(photo)}" alt="Profile" referrerpolicy="no-referrer" />`;
    } else {
      avatarWrap.innerHTML = `<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
    }
  }
  document.getElementById('dash-role-badge').textContent = state.isProAdmin
    ? tr.roleAdminPro
    : (state.isNormalAdmin ? (tr.roleAdminNormal || 'NORMAL ADMIN') : tr.roleProPlayer);
  if (!state.balAnimRaf) {
    document.getElementById('dash-balance').textContent = formatIqd(liveBal);
    const depBalEl = document.getElementById('deposit-current-balance');
    if (depBalEl) depBalEl.textContent = formatIqd(liveBal);
    const wdBalEl = document.getElementById('withdraw-current-balance');
    if (wdBalEl) wdBalEl.textContent = formatIqd(liveBal);
  }

  const settledTickets = (state.tickets || []).filter((t) => t.status === 'WIN' || t.status === 'LOST');
  const calcWagered = settledTickets.reduce((s, t) => s + Number(t.stake || 0), 0);
  const calcWon = settledTickets.reduce((s, t) => s + Number(t.payout || 0), 0);
  const calcWins = settledTickets.filter((t) => t.status === 'WIN').length;
  const calcBestMult = settledTickets.reduce((m, t) => Math.max(m, Number(t.multiplier || 0)), 0);

  const realGamesPlayed = Math.max(Number(p.gamesPlayed || 0), settledTickets.length);
  const realGamesWon = Math.max(Number(p.gamesWon || 0), calcWins);
  const realWagered = Math.max(Number(p.totalWagered || 0), calcWagered);
  const realWon = Math.max(Number(p.totalWon || 0), calcWon);
  const realBestMult = Math.max(Number(p.bestMultiplier || 0), calcBestMult);

  const wr = realGamesPlayed > 0 ? Math.round((realGamesWon * 100) / realGamesPlayed) : 0;
  document.getElementById('dash-winrate').textContent = `${wr}%`;
  document.getElementById('dash-bestmult').textContent = `${realBestMult}x`;
  const net = realWon - realWagered;
  const netEl = document.getElementById('dash-net');
  if (netEl) {
    netEl.textContent = net >= 0 ? `+${formatIqd(net)}` : `-${formatIqd(-net)}`;
    netEl.style.color = net >= 0 ? '#30d158' : '#ff453a';
  }
  const netSubEl = document.getElementById('dash-net-sub');
  if (netSubEl) {
    netSubEl.textContent = `${formatNumConfig(realWagered)} / +${formatNumConfig(realWon)} IQD`;
  }

  // Sync Side Drawer user block & Change Password visibility (hide strictly for Google-only sign-in)
  const isPwAccount = isCurrentUserPasswordAccount();
  document.getElementById('drawer-item-change-pw')?.classList.toggle('hidden', !isPwAccount);
  const drName = document.getElementById('drawer-user-name');
  if (drName) drName.textContent = p.displayName || 'Nova Player';
  const drEmail = document.getElementById('drawer-user-email');
  if (drEmail) drEmail.textContent = p.email || state.user?.email || '';
  const drBal = document.getElementById('drawer-user-balance');
  if (drBal && !state.balAnimRaf) drBal.textContent = formatIqd(liveBal);
  const drAvatar = document.getElementById('drawer-user-avatar');
  if (drAvatar) {
    const photo = p.avatarUrl || state.user?.photoURL || '';
    if (photo) {
      drAvatar.innerHTML = `<img src="${escapeHtml(photo)}" alt="Profile" referrerpolicy="no-referrer" />`;
    } else {
      drAvatar.innerHTML = `<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path><circle cx="12" cy="7" r="4"></circle></svg>`;
    }
  }
  const drSetsCount = document.getElementById('drawer-past-sets-count');
  if (drSetsCount) drSetsCount.textContent = String((state.tickets || []).length);

  if (state.user?.uid && !p.fromCache) {
    writeUserSnapshot(state.user.uid);
  }

  // Legacy inline card guard (if present)
  const pwCard = document.getElementById('dash-change-password-card');
  if (pwCard) pwCard.classList.toggle('hidden', !isPwAccount);

  const bindThumbs = (container) => {
    container?.querySelectorAll('[data-lightbox-src]').forEach((img) => {
      img.addEventListener('click', () => openImageLightbox(img.dataset.lightboxSrc, img.dataset.lightboxCap || ''));
    });
  };

  // Deposit & Withdraw histories ONLY inside their respective pages
  const depListEl = document.getElementById('deposit-history-list');
  const depToggleBtn = document.getElementById('btn-toggle-deposit-history');
  const depCountEl = document.getElementById('deposit-history-count');
  if (depListEl) {
    const deps = state.walletRequests.filter((r) => r.type === 'DEPOSIT');
    if (depCountEl) depCountEl.textContent = String(deps.length);
    depListEl.classList.toggle('hidden', !state.depositHistoryExpanded);
    depToggleBtn?.classList.toggle('expanded', state.depositHistoryExpanded);
    depToggleBtn?.setAttribute('aria-expanded', state.depositHistoryExpanded ? 'true' : 'false');
    depListEl.innerHTML = deps.length ? deps.map(renderWalletReqCard).join('') : `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.emptyDepositReq)}</p>`;
    bindThumbs(depListEl);
  }

  const wdListEl = document.getElementById('withdraw-history-list');
  const wdToggleBtn = document.getElementById('btn-toggle-withdraw-history');
  const wdCountEl = document.getElementById('withdraw-history-count');
  if (wdListEl) {
    const wds = state.walletRequests.filter((r) => r.type === 'WITHDRAW');
    if (wdCountEl) wdCountEl.textContent = String(wds.length);
    wdListEl.classList.toggle('hidden', !state.withdrawHistoryExpanded);
    wdToggleBtn?.classList.toggle('expanded', state.withdrawHistoryExpanded);
    wdToggleBtn?.setAttribute('aria-expanded', state.withdrawHistoryExpanded ? 'true' : 'false');
    wdListEl.innerHTML = wds.length ? wds.map(renderWalletReqCard).join('') : `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.emptyWithdrawReq)}</p>`;
    bindThumbs(wdListEl);
  }

  // Modern Dashboard button counts
  const setsCountEl = document.getElementById('dash-past-sets-count');
  if (setsCountEl) setsCountEl.textContent = String((state.tickets || []).length);
  const txTotalCount = (state.walletRequests || []).length + (state.userRedeemedPromos || []).length + (state.userBalanceLogs || []).length;
  const txCountEl = document.getElementById('dash-transactions-count');
  if (txCountEl) txCountEl.textContent = String(txTotalCount);

  if (!document.getElementById('past-sets-modal')?.classList.contains('hidden')) {
    renderPastSetsModal();
  }
  if (!document.getElementById('transactions-modal')?.classList.contains('hidden')) {
    renderTransactionsModal();
  }
}

function renderPastSetsModal() {
  const listEl = document.getElementById('past-sets-modal-list');
  if (!listEl) return;
  const tr = I18N[currentLang] || I18N.en;
  const filter = state.pastSetsFilter || 'ALL';
  const filtered = (state.tickets || []).filter((t) => {
    if (filter === 'ALL') return true;
    if (filter === 'PENDING') return t.status === 'PENDING';
    if (filter === 'WIN') return t.status === 'WIN' || Number(t.payout || 0) > 0;
    if (filter === 'LOST') return t.status !== 'PENDING' && t.status !== 'CANCELLED' && Number(t.payout || 0) <= 0;
    return true;
  });
  if (!filtered.length) {
    listEl.innerHTML = `<p class="panel-copy" style="margin:8px 0;">${escapeHtml(tr.emptyTickets || 'No sets yet.')}</p>`;
    return;
  }
  listEl.innerHTML = filtered.slice(0, 100).map((t) => renderTicketLedgerCard(t, tr)).join('');
  listEl.querySelectorAll('[data-cancel-ticket]').forEach((btn) => {
    btn.addEventListener('click', () => cancelPendingTicket(btn.dataset.cancelTicket));
  });
}

function renderTransactionsModal() {
  const listEl = document.getElementById('transactions-modal-list');
  if (!listEl) return;
  const tr = I18N[currentLang] || I18N.en;
  const filter = state.txFilter || 'ALL';
  const items = [];

  (state.walletRequests || []).forEach((r) => {
    items.push({
      kind: r.type === 'WITHDRAW' ? 'WITHDRAW' : 'DEPOSIT',
      ts: r.createdAt?.toMillis?.() || 0,
      dt: formatDateTime(r.createdAt),
      title: r.type === 'WITHDRAW' ? (tr.typeWithdraw || 'Withdraw') : (tr.typeDeposit || 'Deposit'),
      amount: r.type === 'WITHDRAW' ? -Math.abs(Number(r.amount || 0)) : Math.abs(Number(r.amount || 0)),
      status: r.status || 'PENDING',
      sub: `${r.method || ''} ${r.accountNumber ? '• ' + r.accountNumber : ''}${r.adminNote ? ' • ' + r.adminNote : ''}`,
      screenshot: r.screenshotDataUrl || r.userQrDataUrl || ''
    });
  });

  (state.userRedeemedPromos || []).forEach((p) => {
    items.push({
      kind: 'BONUS',
      ts: p.createdAt?.toMillis?.() || 0,
      dt: formatDateTime(p.createdAt),
      title: `Bonus • ${p.code || p.id || ''}`,
      amount: Math.abs(Number(p.rewardCoins || 0)),
      status: 'APPROVED',
      sub: 'Promo Code Bonus',
      screenshot: ''
    });
  });

  (state.userBalanceLogs || []).forEach((l) => {
    const d = Number(l.delta || 0);
    items.push({
      kind: 'ADMIN',
      ts: l.createdAt?.toMillis?.() || 0,
      dt: formatDateTime(l.createdAt),
      title: d >= 0 ? 'Admin Credit' : 'Admin Deduction',
      amount: d,
      status: 'APPROVED',
      sub: `${formatIqd(l.balanceBefore || 0)} → ${formatIqd(l.balanceAfter || 0)}${l.note ? ' • ' + l.note : ''}`,
      screenshot: ''
    });
  });

  items.sort((a, b) => b.ts - a.ts);
  const filtered = items.filter((it) => filter === 'ALL' || it.kind === filter);
  if (!filtered.length) {
    listEl.innerHTML = `<p class="panel-copy" style="margin:8px 0;">${escapeHtml(tr.emptyWalletReq || 'No transactions found.')}</p>`;
    return;
  }

  listEl.innerHTML = filtered.slice(0, 120).map((it) => {
    const pos = it.amount >= 0;
    const stClass = String(it.status || 'APPROVED').toLowerCase();
    const kindColor = it.kind === 'BONUS' ? '#f0c95e' : (it.kind === 'ADMIN' ? '#38bdf8' : (pos ? '#30d158' : '#ff453a'));
    return `
      <div class="ledger-card">
        <div class="card-header-row">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <strong>${escapeHtml(it.title)}</strong>
            <span class="status-pill ${stClass}">${escapeHtml(statusLabel(it.status, tr))}</span>
          </div>
          <strong class="mono" style="color:${kindColor};">${pos ? '+' : '−'}${formatIqd(Math.abs(it.amount))}</strong>
        </div>
        <div class="muted-small" style="margin-top:4px;">${escapeHtml(it.sub)}${it.dt ? ` • ${escapeHtml(it.dt)}` : ''}</div>
      </div>
    `;
  }).join('');
}

function switchAdminPage(page = 'hub') {
  if (page === 'football') {
    if (state.isAdmin && state.isProAdmin) {
      state.adminSportsbookPreview = isSportsbookNavHidden();
      try { document.documentElement.classList.toggle('sb-admin-preview', state.adminSportsbookPreview); } catch (_) {}
      switchNavTab('sportsbook', state.adminSportsbookPreview);
      if (typeof syncAdminSbPreviewBannerUi === 'function') syncAdminSbPreviewBannerUi();
    } else {
      state.adminSportsbookPreview = false;
      try { document.documentElement.classList.remove('sb-admin-preview'); } catch (_) {}
      switchNavTab('arena');
    }
    return;
  }
  const proValid = ['hub', 'deposit', 'withdraw', 'payments', 'users', 'balance', 'game', 'promos', 'telegram', 'notify', 'notif-logs', 'support-open', 'support-closed', 'normal-admins', 'profit', 'live-ops', 'registry'];
  const normalValid = ['hub', 'users', 'balance'];
  const allowed = state.isProAdmin ? proValid : normalValid;
  state.adminPage = allowed.includes(page) ? page : 'hub';

  // Clear notification badge counter once admin opens that section
  if (state.adminPage !== 'hub') {
    markAdminPageSeen(state.adminPage);
  }

  const hubEl = document.getElementById('admin-hub-grid');
  const finBoxesEl = document.getElementById('pro-finance-boxes');
  const casAdminEl = document.getElementById('pro-casino-admin-wrap');
  const unresAdminEl = document.getElementById('pro-unresolved-bets-wrap');
  const backBtn = document.getElementById('btn-admin-back-hub');
  if (hubEl) hubEl.classList.toggle('hidden', state.adminPage !== 'hub');
  if (finBoxesEl) finBoxesEl.classList.toggle('hidden', !(state.isProAdmin && state.adminPage === 'hub'));
  if (casAdminEl) casAdminEl.classList.toggle('hidden', !(state.isProAdmin && state.adminPage === 'game'));
  if (unresAdminEl) {
    const hasUnres = Array.isArray(fbState?.unresolvedMatches) && fbState.unresolvedMatches.length > 0;
    unresAdminEl.classList.toggle('hidden', !(state.isProAdmin && state.adminPage === 'game' && hasUnres));
  }
  if (backBtn) backBtn.classList.toggle('hidden', state.adminPage === 'hub');
  const isSupportPage = state.adminPage === 'support-open' || state.adminPage === 'support-closed';
  ['deposit', 'withdraw', 'payments', 'users', 'balance', 'game', 'promos', 'telegram', 'notify', 'notif-logs', 'normal-admins', 'profit', 'live-ops', 'registry'].forEach((p) => {
    document.getElementById(`admin-page-${p}`)?.classList.toggle('hidden', p !== state.adminPage);
  });
  document.getElementById('admin-page-support')?.classList.toggle('hidden', !isSupportPage);

  if (state.adminPage === 'game') {
    populateAdminConfigInputs();
    syncGoogleLoginAdminToggleUi();
    syncSportsbookNavToggleUi();
    if (state.isProAdmin && typeof renderCasinoAdminCard === 'function') renderCasinoAdminCard();
    if (typeof renderAdminRtpAnalytics === 'function') renderAdminRtpAnalytics();
    if (typeof renderAdminRtpAuditLogs === 'function') renderAdminRtpAuditLogs();
  } else if (state.adminPage === 'telegram') {
    if (typeof renderAdminSupportChannelForm === 'function') renderAdminSupportChannelForm();
    renderAdminTelegramForm();
  } else if (state.adminPage === 'balance') {
    renderAdminBalancePage();
  } else if (state.adminPage === 'notify') {
    renderAdminNotificationUserSelect();
  } else if (state.adminPage === 'notif-logs') {
    renderAdminNotificationsList();
  } else if (state.adminPage === 'normal-admins') {
    renderAdminNormalAdmins();
  } else if (state.adminPage === 'profit') {
    if (typeof renderAdminProfitPage === 'function') renderAdminProfitPage();
    if (typeof refreshPerUserProfits === 'function') refreshPerUserProfits(state.adminProfitPeriod);
  } else if (state.adminPage === 'live-ops') {
    if (typeof refreshLiveMonitor === 'function') refreshLiveMonitor();
  } else if (state.adminPage === 'registry') {
    if (typeof refreshUserRegistry === 'function') refreshUserRegistry();
  } else if (isSupportPage) {
    state.adminSupportTab = state.adminPage === 'support-closed' ? 'CLOSED' : 'OPEN';
    renderAdminSupportInbox();
  }
  renderAdminHubBadges();
  refreshAdminPageData(state.adminPage);
}

function renderAdminHubBadges() {
  const tr = I18N[currentLang] || I18N.en;
  const raw = getAdminRawBadgeCounts();
  const pendingDeposits = raw.deposit;
  const pendingWithdraws = raw.withdraw;
  const openChatsCount = state.adminSupportChats.filter((c) => c.status !== 'CLOSED').length;
  const closedChatsCount = raw['support-closed'];
  const normalAdminsCount = raw['normal-admins'];

  const unseenDep = state.isProAdmin ? getUnseenBadgeCount('deposit', pendingDeposits) : 0;
  const unseenWd = state.isProAdmin ? getUnseenBadgeCount('withdraw', pendingWithdraws) : 0;
  const unseenPm = state.isProAdmin ? getUnseenBadgeCount('payments', raw.payments) : 0;
  const unseenUsers = getUnseenBadgeCount('users', raw.users);
  const unseenNotifs = state.isProAdmin ? getUnseenBadgeCount('notif-logs', raw['notif-logs']) : 0;
  const unseenSupportOpen = state.isProAdmin ? getUnseenBadgeCount('support-open', raw['support-open']) : 0;
  const unseenSupportClosed = state.isProAdmin ? getUnseenBadgeCount('support-closed', closedChatsCount) : 0;
  const unseenNormalAdmins = state.isProAdmin ? getUnseenBadgeCount('normal-admins', normalAdminsCount) : 0;

  const totalPending = state.isProAdmin ? (unseenDep + unseenWd + unseenSupportOpen) : unseenUsers;

  const navBadge = document.getElementById('nav-tab-admin-badge');
  if (navBadge) {
    navBadge.textContent = String(totalPending);
    navBadge.classList.toggle('hidden', totalPending === 0);
  }

  const depBadge = document.getElementById('badge-admin-deposit');
  if (depBadge) {
    depBadge.textContent = String(unseenDep);
    depBadge.classList.toggle('hidden', unseenDep === 0);
  }
  const depSub = document.getElementById('sub-admin-deposit');
  if (depSub) depSub.textContent = `${pendingDeposits} ${tr.pendingWord || 'pending'}`;

  const wdBadge = document.getElementById('badge-admin-withdraw');
  if (wdBadge) {
    wdBadge.textContent = String(unseenWd);
    wdBadge.classList.toggle('hidden', unseenWd === 0);
  }
  const wdSub = document.getElementById('sub-admin-withdraw');
  if (wdSub) wdSub.textContent = `${pendingWithdraws} ${tr.pendingWord || 'pending'}`;

  const pmBadge = document.getElementById('badge-admin-payments');
  if (pmBadge) {
    pmBadge.textContent = String(unseenPm);
    pmBadge.classList.toggle('hidden', unseenPm === 0);
  }

  const uBadge = document.getElementById('badge-admin-users');
  if (uBadge) {
    uBadge.textContent = String(unseenUsers);
    uBadge.classList.toggle('hidden', unseenUsers === 0);
  }
  const uSub = document.getElementById('sub-admin-users');
  if (uSub) uSub.textContent = `${raw.users} ${tr.accountsWord || 'accounts'}`;

  const tgBadge = document.getElementById('badge-admin-telegram');
  if (tgBadge) {
    const on = Boolean(state.telegramConfig?.enabled && state.telegramConfig?.botToken && state.telegramConfig?.chatId);
    tgBadge.textContent = on ? 'ON' : 'OFF';
    tgBadge.classList.toggle('status-on', on);
    tgBadge.classList.toggle('status-off', !on);
  }

  const nBadge = document.getElementById('badge-admin-notif-logs');
  if (nBadge) {
    nBadge.textContent = String(unseenNotifs);
    nBadge.classList.toggle('hidden', unseenNotifs === 0);
  }

  const sOpenBadge = document.getElementById('badge-admin-support-open');
  if (sOpenBadge) {
    sOpenBadge.textContent = String(unseenSupportOpen);
    sOpenBadge.classList.toggle('hidden', unseenSupportOpen === 0);
  }
  const sOpenSub = document.getElementById('sub-admin-support-open');
  if (sOpenSub) sOpenSub.textContent = `${openChatsCount} ${tr.subSupportOpen || 'open chats'}`;

  const sClosedBadge = document.getElementById('badge-admin-support-closed');
  if (sClosedBadge) {
    sClosedBadge.textContent = String(unseenSupportClosed);
    sClosedBadge.classList.toggle('hidden', unseenSupportClosed === 0);
  }
  const sClosedSub = document.getElementById('sub-admin-support-closed');
  if (sClosedSub) sClosedSub.textContent = `${closedChatsCount} ${tr.subSupportClosed || 'ended history'}`;

  const naBadge = document.getElementById('badge-admin-normal-admins');
  if (naBadge) {
    naBadge.textContent = String(unseenNormalAdmins);
    naBadge.classList.toggle('hidden', unseenNormalAdmins === 0);
  }
  const naSub = document.getElementById('sub-admin-normal-admins');
  if (naSub) naSub.textContent = `${normalAdminsCount} ${tr.subNormalAdmins || 'limited admins'}`;
}

function renderWalletQueueList(containerEl, list, tr) {
  if (!containerEl) return;
  if (!list.length) {
    containerEl.innerHTML = `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.adminNoWalletReq)}</p>`;
    return;
  }

  containerEl.innerHTML = list.map((r) => {
    const st = (r.status || 'PENDING').toLowerCase();
    const isPending = r.status === 'PENDING';
    const typeText = r.type === 'DEPOSIT' ? tr.typeDeposit : tr.typeWithdraw;
    const dt = formatDateTime(r.createdAt);
    return `
      <div class="ledger-card">
        <div class="card-header-row">
          <strong>${escapeHtml(typeText)} • ${formatIqd(r.amount)}</strong>
          <span class="status-pill ${st}">${escapeHtml(statusLabel(r.status, tr))}</span>
        </div>
        <div class="muted-small" style="margin-top:4px;">
          ${escapeHtml(r.userName)} (${escapeHtml(r.userEmail)}) • <span class="notranslate" translate="no">${escapeHtml(r.method)}</span>: <span class="notranslate" translate="no">${escapeHtml(r.accountNumber)}</span>
          ${r.accountHolderName ? ` • Holder: <span class="notranslate" translate="no">${escapeHtml(r.accountHolderName)}</span>` : ''}
          ${r.senderAccountName ? ` • Sender: ${escapeHtml(r.senderAccountName)}` : ''}
          ${r.transferReference ? ` • Ref: ${escapeHtml(r.transferReference)}` : ''}
          ${r.amountSent ? ` • Sent: ${formatIqd(r.amountSent)}` : ''}
          ${dt ? ` • ${escapeHtml(dt)}` : ''}
        </div>
        ${r.note ? `<div class="muted-small">User note: ${escapeHtml(r.note)}</div>` : ''}
        ${(r.screenshotDataUrl || r.userQrDataUrl) ? `
          <div class="admin-req-thumbs">
            ${r.screenshotDataUrl ? `<img src="${escapeHtml(r.screenshotDataUrl)}" alt="Receipt Screenshot" class="upload-thumb" data-lightbox-src="${escapeHtml(r.screenshotDataUrl)}" data-lightbox-cap="Deposit Screenshot • ${escapeHtml(r.userName)}" />` : ''}
            ${r.userQrDataUrl ? `<img src="${escapeHtml(r.userQrDataUrl)}" alt="User QR" class="upload-thumb" data-lightbox-src="${escapeHtml(r.userQrDataUrl)}" data-lightbox-cap="Withdraw QR • ${escapeHtml(r.userName)}" />` : ''}
          </div>
        ` : ''}
        ${r.adminNote ? `<div class="admin-note-box ${st === 'approved' ? 'approved' : ''}">Admin Note: ${escapeHtml(r.adminNote)}</div>` : ''}
        ${isPending ? `
          <input type="text" class="apple-input" style="margin-top:8px;padding:8px 10px;font-size:12px;" maxlength="240" placeholder="Optional reason / admin note..." data-admin-note-for="${escapeHtml(r.id)}" />
          <div style="display:flex;gap:8px;margin-top:8px;">
            <button class="pill-chip emerald" data-resolve-req="${escapeHtml(r.id)}" data-resolve-status="APPROVED">${escapeHtml(tr.adminApprove)}</button>
            <button class="pill-chip gold" style="border-color:#ff453a;color:#ff453a;" data-resolve-req="${escapeHtml(r.id)}" data-resolve-status="REJECTED">${escapeHtml(tr.adminReject)}</button>
          </div>
        ` : ''}
      </div>
    `;
  }).join('');

  containerEl.querySelectorAll('[data-lightbox-src]').forEach((img) => {
    img.addEventListener('click', () => openImageLightbox(img.dataset.lightboxSrc, img.dataset.lightboxCap || ''));
  });
  containerEl.querySelectorAll('[data-resolve-req]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const reqId = btn.dataset.resolveReq;
      const noteInp = containerEl.querySelector(`[data-admin-note-for="${CSS.escape(reqId)}"]`);
      resolveAdminWalletRequest(reqId, btn.dataset.resolveStatus, noteInp?.value || '');
    });
  });
}

function renderAdminWalletRequests() {
  const tr = I18N[currentLang] || I18N.en;
  const depList = state.adminWalletRequests.filter(
    (r) => r.type === 'DEPOSIT' && (state.adminDepStatusFilter === 'ALL' || r.status === state.adminDepStatusFilter)
  );
  const wdList = state.adminWalletRequests.filter(
    (r) => r.type === 'WITHDRAW' && (state.adminWdStatusFilter === 'ALL' || r.status === state.adminWdStatusFilter)
  );
  renderWalletQueueList(document.getElementById('admin-deposit-requests-list'), depList, tr);
  renderWalletQueueList(document.getElementById('admin-withdraw-requests-list'), wdList, tr);
}

function renderAdminPaymentMethods() {
  const listEl = document.getElementById('admin-pm-list');
  if (!listEl) return;
  if (!state.paymentMethods.length) {
    listEl.innerHTML = '<p class="panel-copy" style="margin:0;">No payment methods configured yet.</p>';
    return;
  }
  const depCount = state.paymentMethods.filter((m) => m.depositEnabled !== false).length;
  const wdCount = state.paymentMethods.filter((m) => m.withdrawEnabled !== false).length;
  const summaryHtml = `
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
      <span class="status-pill active">Deposit: ${depCount}</span>
      <span class="status-pill active">Withdraw: ${wdCount}</span>
    </div>
  `;
  listEl.innerHTML = summaryHtml + state.paymentMethods.map((pm) => {
    const letter = escapeHtml((pm.name || 'P').charAt(0).toUpperCase());
    const cleanAcct = pm.accountNumber && pm.accountNumber.trim() !== '-' ? pm.accountNumber.trim() : '';
    const subParts = [pm.accountHolderName || '', cleanAcct].filter(Boolean);
    const typeCode = String(pm.methodType || 'IRAQI_BANK').toUpperCase();
    const typeBadgeInfo = PM_TYPE_META[typeCode] || PM_TYPE_META.IRAQI_BANK;
    const netLabel = pm.network ? ` • ${escapeHtml(pm.network)}` : '';
    return `
      <div class="ledger-card">
        <div class="pm-detail-head">
          <div class="pm-detail-brand">
            ${pm.logoDataUrl ? `<img src="${escapeHtml(pm.logoDataUrl)}" alt="${escapeHtml(pm.name)}" class="method-logo-img" />` : `<span class="method-logo-fallback notranslate" translate="no">${letter}</span>`}
            <div style="min-width:0;flex:1 1 auto;">
              <strong class="notranslate" translate="no">${escapeHtml(pm.name)}</strong>
              <div style="margin-top:2px;"><span class="pm-type-badge ${escapeHtml(typeCode.toLowerCase())}">${escapeHtml(typeBadgeInfo.short)}${netLabel}</span></div>
              ${subParts.length ? `<div class="muted-small notranslate" style="overflow-wrap:anywhere;word-break:break-word;" translate="no">${escapeHtml(subParts.join(' • '))}</div>` : ''}
            </div>
          </div>
          ${pm.qrDataUrl ? `<img src="${escapeHtml(pm.qrDataUrl)}" alt="QR" class="upload-thumb" style="width:42px;height:42px;flex-shrink:0;" data-lightbox-src="${escapeHtml(pm.qrDataUrl)}" data-lightbox-cap="${escapeHtml(pm.name)} QR" />` : ''}
        </div>
        ${pm.notes ? `<div class="muted-small" style="margin-top:4px;">${escapeHtml(pm.notes)}</div>` : ''}
        <div class="admin-user-actions">
          <button type="button" class="mini-action-btn ${pm.depositEnabled !== false ? 'emerald' : ''}" data-pm-toggle-dep="${escapeHtml(pm.id)}">Deposit: ${pm.depositEnabled !== false ? 'ON' : 'OFF'}</button>
          <button type="button" class="mini-action-btn ${pm.withdrawEnabled !== false ? 'blue' : ''}" data-pm-toggle-wd="${escapeHtml(pm.id)}">Withdraw: ${pm.withdrawEnabled !== false ? 'ON' : 'OFF'}</button>
          <button type="button" class="mini-action-btn blue" data-pm-edit="${escapeHtml(pm.id)}">Edit</button>
          <button type="button" class="mini-action-btn coral" data-pm-delete="${escapeHtml(pm.id)}">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-lightbox-src]').forEach((img) => {
    img.addEventListener('click', () => openImageLightbox(img.dataset.lightboxSrc, img.dataset.lightboxCap || ''));
  });
  listEl.querySelectorAll('[data-pm-toggle-dep]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pm = state.paymentMethods.find((m) => m.id === btn.dataset.pmToggleDep);
      if (pm) toggleAdminPaymentMethodFlag(pm, 'depositEnabled');
    });
  });
  listEl.querySelectorAll('[data-pm-toggle-wd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pm = state.paymentMethods.find((m) => m.id === btn.dataset.pmToggleWd);
      if (pm) toggleAdminPaymentMethodFlag(pm, 'withdrawEnabled');
    });
  });
  listEl.querySelectorAll('[data-pm-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pm = state.paymentMethods.find((m) => m.id === btn.dataset.pmEdit);
      editAdminPaymentMethod(pm);
    });
  });
  listEl.querySelectorAll('[data-pm-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pm = state.paymentMethods.find((m) => m.id === btn.dataset.pmDelete);
      if (pm) deleteAdminPaymentMethod(pm.id, pm.name);
    });
  });
}

function renderAdminUsers() {
  const tr = I18N[currentLang] || I18N.en;
  const listEl = document.getElementById('admin-users-list');
  if (!listEl) return;

  const isNormalOnly = Boolean(state.isNormalAdmin && !state.isProAdmin);
  const scopedUsers = isNormalOnly
    ? state.adminUsers.filter((u) => u.createdByUid === state.user?.uid && u.userId !== state.user?.uid && u.role !== 'admin')
    : state.adminUsers;

  const q = state.adminUserSearch.trim().toLowerCase();
  const filtered = scopedUsers.filter((u) => {
    if (!q) return true;
    return (
      String(u.displayName || '').toLowerCase().includes(q) ||
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q) ||
      String(u.userId || '').toLowerCase().includes(q)
    );
  });

  if (!filtered.length) {
    listEl.innerHTML = '<p class="panel-copy" style="margin:0;">No matching users found.</p>';
    return;
  }

  listEl.innerHTML = filtered.map((u) => {
    const isBanned = u.status === 'banned' || u.status === 'suspended';
    const isAdm = u.role === 'admin';
    return `
      <div class="ledger-card">
        <div class="card-header-row">
          <strong>${escapeHtml(u.displayName || 'Player')} ${u.username ? `<span class="muted-small">(@${escapeHtml(u.username)})</span>` : ''}</strong>
          <span class="gold-label mono">${formatIqd(u.balance)}</span>
        </div>
        <div class="card-header-row" style="margin-top:4px;">
          <span class="muted-small">${escapeHtml(u.email || '')} • ${escapeHtml(tr.gamesWord)}: ${u.gamesPlayed || 0}</span>
          <div style="display:flex;gap:4px;">
            <span class="status-pill ${isAdm ? 'admin' : 'player'}">${isAdm ? 'ADMIN' : 'PLAYER'}</span>
            <span class="status-pill ${isBanned ? 'banned' : 'active'}">${isBanned ? 'BANNED' : 'ACTIVE'}</span>
          </div>
        </div>
        <div class="admin-user-actions">
          <button type="button" class="mini-action-btn emerald" data-u-bal="${escapeHtml(u.userId)}">+ / − Balance</button>
          ${state.isProAdmin ? `<button type="button" class="mini-action-btn ${isBanned ? 'emerald' : 'gold'}" data-u-ban="${escapeHtml(u.userId)}">${isBanned ? 'Unban' : 'Ban'}</button>` : ''}
          ${state.isProAdmin ? `<button type="button" class="mini-action-btn blue" data-u-role="${escapeHtml(u.userId)}">${isAdm ? 'Make Player' : 'Make Admin'}</button>` : ''}
          ${state.isProAdmin ? `<button type="button" class="mini-action-btn" data-u-reset="${escapeHtml(u.userId)}">Reset Password</button>` : ''}
          ${state.isProAdmin ? `<button type="button" class="mini-action-btn coral" data-u-del="${escapeHtml(u.userId)}">Delete</button>` : ''}
        </div>
      </div>
    `;
  }).join('');

  const byId = new Map(state.adminUsers.map((u) => [u.userId, u]));
  listEl.querySelectorAll('[data-u-bal]').forEach((b) => b.addEventListener('click', () => openBalanceModal(byId.get(b.dataset.uBal))));
  listEl.querySelectorAll('[data-u-ban]').forEach((b) => b.addEventListener('click', () => toggleBanAdminUser(byId.get(b.dataset.uBan))));
  listEl.querySelectorAll('[data-u-role]').forEach((b) => b.addEventListener('click', () => toggleRoleAdminUser(byId.get(b.dataset.uRole))));
  listEl.querySelectorAll('[data-u-reset]').forEach((b) => b.addEventListener('click', () => resetPasswordAdminUser(byId.get(b.dataset.uReset))));
  listEl.querySelectorAll('[data-u-del]').forEach((b) => b.addEventListener('click', () => deleteAdminUser(byId.get(b.dataset.uDel))));
}

function renderAdminNormalAdmins() {
  const listEl = document.getElementById('admin-na-list');
  if (!listEl || !state.isProAdmin) return;
  const pc = getProFinCopy();
  const fin = state.adminFinanceOverview;
  const finByUid = new Map((fin?.normal_admins || []).map((row) => [row.uid, row]));

  const summaryEl = document.getElementById('admin-na-summary-strip');
  if (summaryEl) {
    const naCount = fin ? Number(fin.normal_admins_count || 0) : (state.adminMembers || []).filter((m) => m.adminTier === 'normal').length;
    const limTotal = fin ? Number(fin.normal_admins_limit_total || 0) : (state.adminMembers || []).filter((m) => m.adminTier === 'normal').reduce((s, m) => s + Number(m.adminBalance || 0), 0);
    const uCount = fin ? Number(fin.normal_admins_users_count || 0) : 0;
    const uBalTotal = fin ? Number(fin.normal_admins_users_balance_total || 0) : 0;
    summaryEl.innerHTML = `
      <div class="pro-na-stat-chip"><small>${escapeHtml(pc.naStatAdmins)}</small><strong class="mono">${naCount}</strong></div>
      <div class="pro-na-stat-chip"><small>${escapeHtml(pc.naStatLimits)}</small><strong class="mono gold-label">${formatIqd(limTotal)}</strong></div>
      <div class="pro-na-stat-chip"><small>${escapeHtml(pc.naStatUsers)}</small><strong class="mono">${uCount}</strong></div>
      <div class="pro-na-stat-chip"><small>${escapeHtml(pc.naStatUsersBal)}</small><strong class="mono emerald-text">${formatIqd(uBalTotal)}</strong></div>
    `;
  }

  const q = (state.adminNormalSearch || '').trim().toLowerCase();
  const memberSource = (fin?.normal_admins?.length)
    ? fin.normal_admins.map((row) => ({
        uid: row.uid,
        email: row.email || '',
        displayName: row.display_name || row.username || 'Normal Admin',
        username: row.username || null,
        adminTier: 'normal',
        adminBalance: Number(row.admin_balance || 0),
        disabled: Boolean(row.disabled),
        usersCount: Number(row.users_count || 0),
        usersBalanceTotal: Number(row.users_balance_total || 0),
        users: Array.isArray(row.users) ? row.users : []
      }))
    : (state.adminMembers || [])
        .filter((m) => m.adminTier === 'normal')
        .map((m) => {
          const finRow = finByUid.get(m.uid);
          const fallbackUsers = (state.adminUsers || []).filter((u) => u.createdByUid === m.uid && u.role !== 'admin');
          const users = finRow?.users || fallbackUsers.map((u) => ({
            user_id: u.userId,
            display_name: u.displayName || 'Player',
            username: u.username || null,
            email: u.email || '',
            status: u.status || 'active',
            balance: Number(u.balance || 0),
            games_played: Number(u.gamesPlayed || 0)
          }));
          return {
            ...m,
            usersCount: finRow ? Number(finRow.users_count || 0) : users.length,
            usersBalanceTotal: finRow ? Number(finRow.users_balance_total || 0) : users.reduce((s, u) => s + Number(u.balance || 0), 0),
            users
          };
        });

  const list = memberSource.filter((m) => {
    if (!q) return true;
    const matchAdmin = (
      String(m.displayName || '').toLowerCase().includes(q) ||
      String(m.username || '').toLowerCase().includes(q) ||
      String(m.email || '').toLowerCase().includes(q)
    );
    const matchChild = (m.users || []).some((u) =>
      String(u.display_name || '').toLowerCase().includes(q) ||
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q)
    );
    return matchAdmin || matchChild;
  });

  if (!list.length) {
    listEl.innerHTML = `<p class="panel-copy" style="margin:0;">${escapeHtml(pc.noNormalAdmins)}</p>`;
    return;
  }

  const expandedSet = state.expandedNormalAdminUids || new Set();
  const childUserMap = new Map();

  listEl.innerHTML = list.map((m) => {
    const isOff = Boolean(m.disabled);
    const isExpanded = expandedSet.has(m.uid);
    const childUsers = Array.isArray(m.users) ? m.users : [];
    childUsers.forEach((u) => {
      childUserMap.set(u.user_id, {
        userId: u.user_id,
        displayName: u.display_name || 'Player',
        username: u.username || null,
        email: u.email || '',
        balance: Number(u.balance || 0),
        status: u.status || 'active',
        role: 'player'
      });
    });

    const usersDrawerHtml = isExpanded
      ? `
        <div class="na-users-drawer">
          ${childUsers.length
            ? childUsers.map((u) => {
                const uBanned = u.status === 'banned' || u.status === 'suspended';
                return `
                  <div class="na-user-row">
                    <div class="na-user-row-info">
                      <div class="na-user-row-name">
                        <span>${escapeHtml(u.display_name || 'Player')}</span>
                        ${u.username ? `<span class="muted-small">(@${escapeHtml(u.username)})</span>` : ''}
                        <span class="status-pill ${uBanned ? 'banned' : 'active'}">${uBanned ? 'BANNED' : 'ACTIVE'}</span>
                      </div>
                      <div class="na-user-row-sub">${escapeHtml(u.email || '')} • ${escapeHtml(pc.gamesLabel)}: ${Number(u.games_played || 0)}</div>
                    </div>
                    <div class="na-user-row-right">
                      <strong class="gold-label mono" style="font-size:12.5px;">${formatIqd(u.balance || 0)}</strong>
                      <button type="button" class="mini-action-btn emerald" data-na-child-bal="${escapeHtml(u.user_id)}">+ / −</button>
                    </div>
                  </div>
                `;
              }).join('')
            : `<p class="panel-copy" style="margin:0;font-size:12px;">${escapeHtml(pc.noUsersForAdmin)}</p>`
          }
        </div>
      `
      : '';

    return `
      <div class="ledger-card">
        <div class="card-header-row">
          <strong>${escapeHtml(m.displayName || m.username || 'Normal Admin')} ${m.username ? `<span class="muted-small">(@${escapeHtml(m.username)})</span>` : ''}</strong>
          <span class="status-pill ${isOff ? 'banned' : 'active'}">${isOff ? 'DISABLED' : 'ACTIVE'}</span>
        </div>
        <div class="muted-small" style="margin-top:3px;">${escapeHtml(m.email || '')}</div>
        <div class="na-metrics-row">
          <div class="na-metric-box">
            <small>${escapeHtml(pc.limitLbl)}</small>
            <strong class="mono gold-label">${formatIqd(m.adminBalance || 0)}</strong>
          </div>
          <div class="na-metric-box">
            <small>${escapeHtml(pc.createdUsersLbl)}</small>
            <strong class="mono">${Number(m.usersCount || 0)}</strong>
          </div>
          <div class="na-metric-box">
            <small>${escapeHtml(pc.usersBalLbl)}</small>
            <strong class="mono emerald-text">${formatIqd(m.usersBalanceTotal || 0)}</strong>
          </div>
        </div>
        <div class="admin-user-actions">
          <button type="button" class="mini-action-btn blue" data-na-expand="${escapeHtml(m.uid)}">
            ${escapeHtml(isExpanded ? pc.hideUsersBtn(m.usersCount || 0) : pc.viewUsersBtn(m.usersCount || 0))}
          </button>
          <button type="button" class="mini-action-btn emerald" data-na-bal="${escapeHtml(m.uid)}">+ / − Limit</button>
          <button type="button" class="mini-action-btn ${isOff ? 'emerald' : 'gold'}" data-na-toggle="${escapeHtml(m.uid)}">${isOff ? 'Enable' : 'Disable'}</button>
          <button type="button" class="mini-action-btn coral" data-na-del="${escapeHtml(m.uid)}">Remove</button>
        </div>
        ${usersDrawerHtml}
      </div>
    `;
  }).join('');

  const byUid = new Map(list.map((m) => [m.uid, m]));
  listEl.querySelectorAll('[data-na-expand]').forEach((b) => {
    b.addEventListener('click', () => {
      const uid = b.dataset.naExpand;
      if (!state.expandedNormalAdminUids) state.expandedNormalAdminUids = new Set();
      if (state.expandedNormalAdminUids.has(uid)) state.expandedNormalAdminUids.delete(uid);
      else state.expandedNormalAdminUids.add(uid);
      renderAdminNormalAdmins();
    });
  });
  listEl.querySelectorAll('[data-na-child-bal]').forEach((b) => {
    b.addEventListener('click', () => {
      const u = childUserMap.get(b.dataset.naChildBal);
      if (u) openBalanceModal(u);
    });
  });
  listEl.querySelectorAll('[data-na-bal]').forEach((b) => b.addEventListener('click', () => openNormalAdminBalanceModal(byUid.get(b.dataset.naBal))));
  listEl.querySelectorAll('[data-na-toggle]').forEach((b) => b.addEventListener('click', () => toggleNormalAdminDisabled(byUid.get(b.dataset.naToggle))));
  listEl.querySelectorAll('[data-na-del]').forEach((b) => b.addEventListener('click', () => deleteNormalAdminDoc(byUid.get(b.dataset.naDel))));
}

async function createNormalAdminAccount() {
  if (!state.isProAdmin || !state.user) return;
  const fb = document.getElementById('admin-na-feedback');
  const btn = document.getElementById('btn-admin-create-na');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const rawUser = (document.getElementById('admin-na-username')?.value || '').trim();
  const password = document.getElementById('admin-na-password')?.value || '';
  const limitAmt = Math.max(0, Math.min(PRO_ADMIN_MAX_BALANCE_IQD, parseIqdInput(document.getElementById('admin-na-balance')?.value)));
  const email = normalizeUsernameToEmail(rawUser);
  if (rawUser.length < 2 || !email) {
    showFb('Enter a valid username or email.', false);
    return;
  }
  if (password.length < 6) {
    showFb('Password must be at least 6 characters.', false);
    return;
  }
  const displayName = rawUser.slice(0, 50);
  const username = (rawUser.includes('@') ? rawUser.split('@')[0] : rawUser).slice(0, 40);
  if (btn) btn.disabled = true;
  try {
    await adminCreateUserAccount({
      email: email.slice(0, 120),
      password,
      displayName,
      username,
      role: 'admin',
      adminTier: 'normal',
      startBalance: limitAmt,
      callerUid: state.user.uid
    });
    document.getElementById('admin-na-username').value = '';
    document.getElementById('admin-na-password').value = '';
    showFb(`Normal Admin "${displayName}" created with limit ${formatIqd(limitAmt)}!`, true);
    refreshAdminPageData('normal-admins');
  } catch (err) {
    showFb(formatFriendlyError(err, 'action'), false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function openNormalAdminBalanceModal(m) {
  if (!m) return;
  state.naBalModalTargetUid = m.uid;
  const sum = document.getElementById('admin-na-bal-summary');
  if (sum) sum.textContent = `${m.displayName || m.email} • Current Limit: ${formatIqd(m.adminBalance || 0)}`;
  document.getElementById('admin-na-bal-amount').value = '5000000';
  document.getElementById('admin-na-bal-note').value = '';
  document.getElementById('admin-na-bal-feedback')?.classList.add('hidden');
  document.getElementById('admin-normal-bal-modal')?.classList.remove('hidden');
}

async function adjustNormalAdminBalance(mode) {
  const fb = document.getElementById('admin-na-bal-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const uid = state.naBalModalTargetUid;
  const amt = parseIqdInput(document.getElementById('admin-na-bal-amount')?.value);
  if (!state.isProAdmin || !uid || !Number.isFinite(amt) || amt < 0 || (mode !== 'set' && amt <= 0)) {
    showFb('Enter a valid amount.', false);
    return;
  }
  try {
    const member = (state.adminMembers || []).find((m) => m.uid === uid);
    if (!member) throw new Error('Normal admin record not found');
    const cur = Number(member.adminBalance || 0);
    let nextLimit = mode === 'set' ? amt : (mode === 'add' ? cur + amt : Math.max(0, cur - amt));
    nextLimit = Math.max(0, Math.min(PRO_ADMIN_MAX_BALANCE_IQD, nextLimit));
    if (nextLimit === cur) throw new Error('No balance change.');
    await adminUpsertRoleRpc({
      targetUid: uid,
      email: member.email || '',
      displayName: member.displayName || '',
      username: member.username || null,
      tier: 'normal',
      adminBalance: nextLimit,
      disabled: Boolean(member.disabled)
    });
    document.getElementById('admin-normal-bal-modal')?.classList.add('hidden');
    setBanner(`Normal Admin limit updated → ${formatIqd(nextLimit)}`);
    refreshAdminPageData('normal-admins');
  } catch (err) {
    showFb(formatFriendlyError(err, 'save'), false);
  }
}

async function toggleNormalAdminDisabled(m) {
  if (!state.isProAdmin || !m) return;
  try {
    await adminUpsertRoleRpc({
      targetUid: m.uid,
      email: m.email || '',
      displayName: m.displayName || '',
      username: m.username || null,
      tier: m.adminTier || 'normal',
      adminBalance: Number(m.adminBalance || 0),
      disabled: !m.disabled
    });
    setBanner(`${m.displayName || m.email} ${!m.disabled ? 'disabled' : 'enabled'}.`);
    refreshAdminPageData('normal-admins');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'save'));
  }
}

async function deleteNormalAdminDoc(m) {
  if (!state.isProAdmin || !m) return;
  if (!window.confirm(`Remove normal admin "${m.displayName || m.email}"?`)) return;
  try {
    await adminRemoveRoleRow(m.uid);
    setBanner(`Removed normal admin "${m.displayName || m.email}".`);
    refreshAdminPageData('normal-admins');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

function renderAdminBalanceLogs() {
  const el = document.getElementById('admin-balance-logs-list');
  if (!el) return;
  if (!state.balanceLogs.length) {
    el.innerHTML = '<p class="panel-copy" style="margin:0;">No balance adjustment logs yet.</p>';
    return;
  }
  el.innerHTML = state.balanceLogs.slice(0, 20).map((l) => {
    const pos = Number(l.delta || 0) > 0;
    const dt = formatDateTime(l.createdAt);
    return `
      <div class="ledger-card">
        <div class="card-header-row">
          <strong>${escapeHtml(l.userName || 'Player')}</strong>
          <strong class="mono ${pos ? 'emerald-text' : ''}" style="${pos ? '' : 'color:#ff453a;'}">${pos ? '+' : '−'}${formatIqd(Math.abs(Number(l.delta || 0)))}</strong>
        </div>
        <div class="muted-small" style="margin-top:3px;">
          ${formatIqd(l.balanceBefore)} → ${formatIqd(l.balanceAfter)} • ${escapeHtml(l.note || '')}${dt ? ` • ${escapeHtml(dt)}` : ''}
        </div>
      </div>
    `;
  }).join('');
}

function renderAdminBalancePage() {
  const listEl = document.getElementById('admin-bal-users-list');
  if (!listEl) return;
  const isNormalOnly = Boolean(state.isNormalAdmin && !state.isProAdmin);
  const scopedUsers = isNormalOnly
    ? state.adminUsers.filter((u) => u.createdByUid === state.user?.uid && u.userId !== state.user?.uid && u.role !== 'admin')
    : state.adminUsers;
  const q = (state.adminBalSearch || '').trim().toLowerCase();
  const filtered = scopedUsers.filter((u) => {
    if (!q) return true;
    return (
      String(u.displayName || '').toLowerCase().includes(q) ||
      String(u.username || '').toLowerCase().includes(q) ||
      String(u.email || '').toLowerCase().includes(q)
    );
  });
  if (!filtered.length) {
    listEl.innerHTML = '<p class="panel-copy" style="margin:0;">No matching users found.</p>';
    return;
  }
  listEl.innerHTML = filtered.slice(0, 40).map((u) => `
    <div class="ledger-card">
      <div class="card-header-row">
        <div>
          <strong>${escapeHtml(u.displayName || 'Player')}</strong>
          <div class="muted-small">${escapeHtml(u.email || u.username || '')}</div>
        </div>
        <div style="display:flex;align-items:center;gap:8px;">
          <strong class="gold-label mono">${formatIqd(u.balance)}</strong>
          <button type="button" class="mini-action-btn emerald" data-bal-edit="${escapeHtml(u.userId)}">+ / −</button>
        </div>
      </div>
    </div>
  `).join('');
  const byId = new Map(state.adminUsers.map((u) => [u.userId, u]));
  listEl.querySelectorAll('[data-bal-edit]').forEach((b) => {
    b.addEventListener('click', () => openBalanceModal(byId.get(b.dataset.balEdit)));
  });
}

function renderAdminTelegramForm() {
  const cfg = state.telegramConfig || {};
  const tokenEl = document.getElementById('admin-tg-token');
  const chatEl = document.getElementById('admin-tg-chat-id');
  const enabledEl = document.getElementById('admin-tg-enabled');
  const depEl = document.getElementById('admin-tg-notify-deposit');
  const wdEl = document.getElementById('admin-tg-notify-withdraw');
  const supEl = document.getElementById('admin-tg-notify-support');
  if (tokenEl && document.activeElement !== tokenEl) tokenEl.value = cfg.botToken || '';
  if (chatEl && document.activeElement !== chatEl) chatEl.value = cfg.chatId || '';
  if (enabledEl) enabledEl.checked = Boolean(cfg.enabled);
  if (depEl) depEl.checked = cfg.notifyDeposit !== false;
  if (wdEl) wdEl.checked = cfg.notifyWithdraw !== false;
  if (supEl) supEl.checked = cfg.notifySupport !== false;
}

// --- APP-WIDE CONFIGURABLE SUPPORT BUTTON (Telegram / WhatsApp / Custom Logo / ON-OFF) ---
// (Constants SUPPORT_CHANNEL_LS_KEY, SUPPORT_PRESET_SVGS, SUPPORT_PRESET_LABELS hoisted above subscribeConfigOnce)

function readSupportChannelCache() {
  try {
    const raw = localStorage.getItem(SUPPORT_CHANNEL_LS_KEY);
    return raw ? normalizeSupportChannel(JSON.parse(raw)) : null;
  } catch (_) {
    return null;
  }
}

function getActiveSupportChannel() {
  if (state.config?.supportChannel) {
    return normalizeSupportChannel(state.config.supportChannel);
  }
  return readSupportChannelCache() || normalizeSupportChannel(DEFAULT_SUPPORT_CHANNEL);
}

function renderSupportBadgeInner(ch) {
  if (ch.logoUrl) {
    return `<img src="${escapeHtml(ch.logoUrl)}" alt="" class="sc-custom-logo-img" />`;
  }
  return SUPPORT_PRESET_SVGS[ch.preset] || SUPPORT_PRESET_SVGS.telegram;
}

function applySupportChannelUi(lang = currentLang) {
  const ch = getActiveSupportChannel();
  const visible = Boolean(ch.enabled && ch.url);
  const walletTgVisible = Boolean(visible && ch.walletTelegramEnabled !== false);
  const presetNames = SUPPORT_PRESET_LABELS[ch.preset] || SUPPORT_PRESET_LABELS.telegram;
  const label = ch.label || presetNames[lang] || presetNames.en;
  const handle = ch.handle || '';
  const depSubPrefix = { kmr: 'پێدڤی ب هاریکاریێیە بۆ دیپۆست؟', ckb: 'پێویستت بە هاوکارییە بۆ دیپۆست؟', ar: 'تحتاج مساعدة في الإيداع؟', en: 'Need help with your deposit?' }[lang] || 'Need help with your deposit?';
  const wdSubPrefix = { kmr: 'پێدڤی ب هاریکاریێیە بۆ وێدراو؟', ckb: 'پێویستت بە هاوکارییە بۆ وێدراو؟', ar: 'تحتاج مساعدة في السحب؟', en: 'Need help with your withdrawal?' }[lang] || 'Need help with your withdrawal?';
  const csLabel = { kmr: 'پشتەڤانیا کڕیاران (چات)', ckb: 'پشتگیری کڕیاران (چات)', ar: 'دعم العملاء (دردشة)', en: 'Customer Support' }[lang] || 'Customer Support';
  const csDepSub = { kmr: 'نامەکێ بۆ مە بنێرە دەمێ کێشەیەکا دیپۆست هەبیت', ckb: 'نامەمان بۆ بنێرە بۆ هاوکاری لە دیپۆست', ar: 'راسلنا مباشرة للمساعدة في الإيداع', en: 'Chat live with our team for deposit help' }[lang] || 'Chat live with our team for deposit help';
  const csWdSub = { kmr: 'نامەکێ بۆ مە بنێرە دەمێ کێشەیەکا وێدراو هەبیت', ckb: 'نامەمان بۆ بنێرە بۆ هاوکاری لە وێدراو', ar: 'راسلنا مباشرة للمساعدة في السحب', en: 'Chat live with our team for withdrawal help' }[lang] || 'Chat live with our team for withdrawal help';

  const targets = [
    'auth-telegram-support-btn',
    'dash-telegram-support-btn',
    'dash-social-support-btn',
    'deposit-telegram-support-btn',
    'withdraw-telegram-support-btn',
    'drawer-item-telegram-support'
  ];

  targets.forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const isWalletBtn = (id === 'deposit-telegram-support-btn' || id === 'withdraw-telegram-support-btn');
    const showThis = isWalletBtn ? walletTgVisible : visible;
    el.classList.toggle('hidden', !showThis);
    if (!showThis) return;
    el.setAttribute('href', ch.url);
    el.setAttribute('aria-label', label);
    el.setAttribute('data-sc-preset', ch.preset);
    if (id === 'dash-social-support-btn') {
      el.classList.toggle('has-img', Boolean(ch.logoUrl));
      el.innerHTML = renderSupportBadgeInner(ch);
      return;
    }
    const badge = el.querySelector('.tg-logo-badge, .tg-drawer-icon');
    if (badge) {
      badge.classList.toggle('has-img', Boolean(ch.logoUrl));
      badge.innerHTML = renderSupportBadgeInner(ch);
    }
  });

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText('auth-telegram-support-label', label);
  setText('drawer-lbl-telegram-support', label);
  setText('dash-telegram-support-title', label);
  setText('dash-telegram-support-sub', handle || ch.url.replace(/^https?:\/\//i, '').slice(0, 40));
  setText('deposit-telegram-support-label', label);
  setText('deposit-telegram-support-sub', handle ? `${depSubPrefix} ${handle}` : depSubPrefix);
  setText('withdraw-telegram-support-label', label);
  setText('withdraw-telegram-support-sub', handle ? `${wdSubPrefix} ${handle}` : wdSubPrefix);
  setText('deposit-customer-support-label', csLabel);
  setText('deposit-customer-support-sub', csDepSub);
  setText('withdraw-customer-support-label', csLabel);
  setText('withdraw-customer-support-sub', csWdSub);
  const depCsBtn = document.getElementById('btn-deposit-customer-support');
  const wdCsBtn = document.getElementById('btn-withdraw-customer-support');
  if (depCsBtn) depCsBtn.setAttribute('aria-label', csLabel);
  if (wdCsBtn) wdCsBtn.setAttribute('aria-label', csLabel);
  const drawerHandle = document.querySelector('#drawer-item-telegram-support .drawer-tg-handle');
  if (drawerHandle) {
    drawerHandle.textContent = handle;
    drawerHandle.classList.toggle('hidden', !handle);
  }
  syncWalletTelegramAdminToggleUi();
}

function readAdminSupportChannelDraft() {
  const urlInput = (document.getElementById('admin-sc-logo-url')?.value || '').trim();
  return normalizeSupportChannel({
    enabled: Boolean(document.getElementById('admin-sc-enabled')?.checked),
    preset: document.getElementById('admin-sc-preset')?.value || 'telegram',
    url: (document.getElementById('admin-sc-url')?.value || '').trim(),
    label: (document.getElementById('admin-sc-label')?.value || '').trim(),
    handle: (document.getElementById('admin-sc-handle')?.value || '').trim(),
    logoUrl: state.scLogoDataUrl || urlInput,
    googleLoginEnabled: isGoogleLoginEnabled(),
    walletTelegramEnabled: isWalletTelegramEnabled(),
    sportsbookEnabled: !isSportsbookNavHidden()
  });
}

function renderAdminSupportChannelPreview() {
  const box = document.getElementById('admin-sc-preview');
  const badge = document.getElementById('badge-admin-sc');
  if (!box) return;
  const ch = readAdminSupportChannelDraft();
  if (badge) {
    badge.textContent = ch.enabled ? 'ON' : 'OFF';
    badge.classList.toggle('status-on', ch.enabled);
    badge.classList.toggle('status-off', !ch.enabled);
  }
  if (!ch.enabled) {
    box.innerHTML = `<span class="sc-admin-off-badge">OFF — Support button is hidden everywhere in the app</span>`;
    return;
  }
  const presetNames = SUPPORT_PRESET_LABELS[ch.preset] || SUPPORT_PRESET_LABELS.telegram;
  const label = ch.label || presetNames[currentLang] || presetNames.en;
  box.innerHTML = `
    <span class="tg-support-pill" data-sc-preset="${escapeHtml(ch.preset)}" style="margin:0;pointer-events:none;">
      <span class="tg-logo-badge${ch.logoUrl ? ' has-img' : ''}" aria-hidden="true">${renderSupportBadgeInner(ch)}</span>
      <span>${escapeHtml(label)}</span>
    </span>
  `;
}

function renderAdminSupportChannelForm() {
  const ch = getActiveSupportChannel();
  const enEl = document.getElementById('admin-sc-enabled');
  const prEl = document.getElementById('admin-sc-preset');
  const urlEl = document.getElementById('admin-sc-url');
  const lblEl = document.getElementById('admin-sc-label');
  const hndEl = document.getElementById('admin-sc-handle');
  const logoEl = document.getElementById('admin-sc-logo-url');
  if (enEl && document.activeElement !== enEl) enEl.checked = Boolean(ch.enabled);
  if (prEl && document.activeElement !== prEl) prEl.value = ch.preset || 'telegram';
  if (urlEl && document.activeElement !== urlEl) urlEl.value = ch.url || '';
  if (lblEl && document.activeElement !== lblEl) lblEl.value = ch.label || '';
  if (hndEl && document.activeElement !== hndEl) hndEl.value = ch.handle || '';
  if (logoEl && document.activeElement !== logoEl) {
    logoEl.value = ch.logoUrl && !ch.logoUrl.startsWith('data:image/') ? ch.logoUrl : '';
  }
  renderAdminSupportChannelPreview();
}

async function saveAdminSupportChannelSettings() {
  if (!state.isAdmin || !state.user) return;
  const fb = document.getElementById('admin-sc-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const draft = readAdminSupportChannelDraft();
  if (draft.enabled && !draft.url) {
    showFb('Please enter a valid support link (e.g. https://t.me/... or https://wa.me/...) or turn it OFF.', false);
    return;
  }
  const btn = document.getElementById('btn-admin-sc-save');
  if (btn) btn.disabled = true;
  try {
    const res = await saveSupportChannelRow(draft, state.user.uid);
    const finalCh = res.supportChannel;
    if (state.config) state.config.supportChannel = finalCh;
    try { localStorage.setItem(SUPPORT_CHANNEL_LS_KEY, JSON.stringify(finalCh)); } catch (_) {}
    state.scLogoDataUrl = finalCh.logoUrl?.startsWith('data:image/') ? finalCh.logoUrl : '';
    applySupportChannelUi(currentLang);
    renderAdminSupportChannelPreview();
    if (res.savedToDb) {
      showFb(finalCh.enabled ? 'Support button saved globally for all users!' : 'Support button turned OFF globally for all users!', true);
    } else {
      showFb('Saved locally! Run SQL migration 20261228000017_support_channel_config.sql in Supabase to sync to all users.', false);
    }
  } catch (err) {
    showFb(formatFriendlyError(err, 'save'), false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function saveAdminTelegramSettings() {
  if (!state.isAdmin || !state.user) return;
  const fb = document.getElementById('admin-tg-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const botToken = (document.getElementById('admin-tg-token')?.value || '').trim().slice(0, 160);
  const chatId = (document.getElementById('admin-tg-chat-id')?.value || '').trim().slice(0, 60);
  const enabled = Boolean(document.getElementById('admin-tg-enabled')?.checked);
  const notifyDeposit = Boolean(document.getElementById('admin-tg-notify-deposit')?.checked);
  const notifyWithdraw = Boolean(document.getElementById('admin-tg-notify-withdraw')?.checked);
  const notifySupport = document.getElementById('admin-tg-notify-support')
    ? Boolean(document.getElementById('admin-tg-notify-support').checked)
    : true;

  if (enabled && (!botToken || !chatId)) {
    showFb('Enter both Bot Token and Chat ID before enabling alerts.', false);
    return;
  }

  try {
    await saveTelegramSettings({
      enabled,
      botToken,
      chatId,
      notifyDeposit,
      notifyWithdraw,
      notifySupport,
      updatedByUid: state.user.uid
    });
    state.telegramConfig = { enabled, botToken, chatId, notifyDeposit, notifyWithdraw, notifySupport };
    renderAdminHubBadges();
    showFb('Telegram bot settings saved!', true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'save'), false);
  }
}

async function testAdminTelegramBot() {
  const fb = document.getElementById('admin-tg-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const botToken = (document.getElementById('admin-tg-token')?.value || '').trim();
  const chatId = (document.getElementById('admin-tg-chat-id')?.value || '').trim();
  if (!botToken || !chatId) {
    showFb('Enter Bot Token and Chat ID first.', false);
    return;
  }
  try {
    await sendTelegramMessageDirect(
      botToken,
      chatId,
      `✅ NovaKeno Telegram Bot Connected!\nDeposit & Withdraw alerts are active.\nTime: ${new Date().toLocaleString()}`
    );
    showFb('Test message sent to your Telegram bot!', true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'telegram'), false);
  }
}

// --- IN-APP NOTIFICATIONS & ADMIN CUSTOM BROADCAST / ADS ---
function getNotifStorageKey(prefix) {
  const uid = state.user?.uid || 'anon';
  return `novakeno_${prefix}_${uid}`;
}

function getIdSetFromStorage(prefix) {
  try {
    const raw = localStorage.getItem(getNotifStorageKey(prefix));
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch (_) {
    return new Set();
  }
}

function saveIdSetToStorage(prefix, set) {
  try {
    const arr = Array.from(set).slice(-300);
    localStorage.setItem(getNotifStorageKey(prefix), JSON.stringify(arr));
  } catch (_) {}
}

function getNotifsReadAtMs() {
  const profileMs = Math.max(0, Number(state.profile?.notifsReadAtMs || 0));
  let localMs = 0;
  try {
    localMs = Math.max(0, Number(localStorage.getItem(getNotifStorageKey('read_notifs_at_ms')) || 0));
  } catch (_) {}
  return Math.max(profileMs, localMs);
}

function saveNotifsReadAtMs(tsMs) {
  const safeMs = Math.max(getNotifsReadAtMs(), Math.floor(Number(tsMs || 0)));
  try {
    localStorage.setItem(getNotifStorageKey('read_notifs_at_ms'), String(safeMs));
  } catch (_) {}
  if (state.profile) state.profile.notifsReadAtMs = safeMs;
  if (state.user) {
    updateOwnProfileFields(state.user.uid, { notifsReadAtMs: safeMs }).catch(() => {});
  }
  return safeMs;
}

function getNotifCreatedMs(n) {
  const ts = n?.createdAt;
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6);
  return 0;
}

function isNotifRead(n, readSet, readAtMs) {
  if (!n || !n.id) return true;
  if (readSet.has(n.id)) return true;
  const ms = getNotifCreatedMs(n);
  return readAtMs > 0 && ms > 0 && ms <= readAtMs;
}

function localizeNotifBadge(rawBadge, category, walletStatus, tr) {
  const b = String(rawBadge || '').trim().toUpperCase();
  const c = String(category || '').trim().toUpperCase();
  const ws = String(walletStatus || '').trim().toUpperCase();
  const key = b || ws || c;
  if (key === 'APPROVED') return tr.notifBadgeApproved || 'APPROVED';
  if (key === 'REJECTED') return tr.notifBadgeRejected || 'REJECTED';
  if (key === 'PENDING') return tr.notifBadgePending || 'PENDING';
  if (key === 'AD') return tr.notifBadgeAd || 'AD';
  if (key === 'PROMO') return tr.notifBadgePromo || 'PROMO';
  if (key === 'ANNOUNCEMENT' || key === 'NEWS') return tr.notifBadgeNews || 'NEWS';
  if (key === 'ALERT') return tr.notifBadgeAlert || 'ALERT';
  if (key === 'WALLET_STATUS') {
    if (ws === 'APPROVED') return tr.notifBadgeApproved || 'APPROVED';
    if (ws === 'REJECTED') return tr.notifBadgeRejected || 'REJECTED';
    return tr.notifBadgeAlert || 'ALERT';
  }
  return String(rawBadge || '').trim() || tr.notifBadgeAlert || 'ALERT';
}

function localizeNotification(notif) {
  const tr = I18N[currentLang] || I18N.en;
  const rawTitle = String(notif?.title || '');
  const rawBody = String(notif?.body || '');
  const tag = localizeNotifBadge(notif?.badgeText, notif?.category, notif?.walletStatus, tr);

  let walletType = String(notif?.walletType || '').toUpperCase();
  let walletStatus = String(notif?.walletStatus || '').toUpperCase();
  const isWallet = notif?.category === 'WALLET_STATUS' ||
    /^(Deposit|Withdrawal)\s+(Approved|Rejected)$/i.test(rawTitle.trim());

  if (isWallet) {
    if (!walletType) walletType = /withdraw/i.test(rawTitle) ? 'WITHDRAW' : 'DEPOSIT';
    if (!walletStatus) walletStatus = /approved/i.test(rawTitle) ? 'APPROVED' : 'REJECTED';
    const isDeposit = walletType !== 'WITHDRAW';
    const isApproved = walletStatus === 'APPROVED';

    let amountNum = Number(notif?.amount);
    let methodStr = String(notif?.method || '').trim();
    const bodyNoteMatch = rawBody.match(/\sNote:\s*([\s\S]+)$/i);
    const adminNote = bodyNoteMatch ? bodyNoteMatch[1].trim() : '';

    if (!Number.isFinite(amountNum) || amountNum <= 0 || !methodStr) {
      const m = rawBody.match(/of\s+([0-9,]+\s*IQD)\s*\(([^)]+)\)/i);
      if (m) {
        if (!Number.isFinite(amountNum) || amountNum <= 0) {
          amountNum = Number(m[1].replace(/[^0-9]/g, '')) || 0;
        }
        if (!methodStr) methodStr = m[2].trim();
      }
    }

    const amountText = amountNum > 0 ? formatIqd(amountNum) : '0 IQD';
    const title = isDeposit
      ? (isApproved ? (tr.notifDepApprovedTitle || 'Deposit Approved') : (tr.notifDepRejectedTitle || 'Deposit Rejected'))
      : (isApproved ? (tr.notifWdApprovedTitle || 'Withdrawal Approved') : (tr.notifWdRejectedTitle || 'Withdrawal Rejected'));

    const template = isDeposit
      ? (isApproved ? (tr.notifDepApprovedBody || rawBody) : (tr.notifDepRejectedBody || rawBody))
      : (isApproved ? (tr.notifWdApprovedBody || rawBody) : (tr.notifWdRejectedBody || rawBody));

    let body = String(template)
      .replace('{amount}', amountText)
      .replace('{method}', methodStr || '—');
    if (adminNote) {
      body = `${body} ${tr.notifNotePrefix || 'Note:'} ${adminNote}`;
    }
    return { title, body, tag };
  }

  return {
    title: rawTitle || tr.notifModalTitle || 'Notification',
    body: rawBody,
    tag
  };
}

function showLiveNotifToast(notif) {
  const toast = document.getElementById('app-live-notif-toast');
  if (!toast || !notif) return;
  const loc = localizeNotification(notif);
  const tagEl = document.getElementById('live-notif-tag');
  const titleEl = document.getElementById('live-notif-title');
  const bodyEl = document.getElementById('live-notif-body');
  if (tagEl) { tagEl.textContent = loc.tag; tagEl.setAttribute('dir', 'auto'); }
  if (titleEl) { titleEl.textContent = loc.title; titleEl.setAttribute('dir', 'auto'); }
  if (bodyEl) { bodyEl.textContent = loc.body; bodyEl.setAttribute('dir', 'auto'); }
  toast.classList.remove('hidden');
  if (state.notifToastTimer) clearTimeout(state.notifToastTimer);
  state.notifToastTimer = setTimeout(() => {
    toast.classList.add('hidden');
  }, 6500);
}

function mergeAndNotifyUserAlerts(canTriggerPopup = false) {
  const map = new Map();
  [...(state.userNotificationsOwn || []), ...(state.userNotificationsAll || [])].forEach((n) => {
    if (n && n.id) map.set(n.id, n);
  });
  const merged = Array.from(map.values()).sort(
    (a, b) => (b.createdAt?.toMillis?.() || Date.now()) - (a.createdAt?.toMillis?.() || Date.now())
  );
  state.notifications = merged;

  const known = getIdSetFromStorage('known_notifs');
  const read = getIdSetFromStorage('read_notifs');
  const readAtMs = getNotifsReadAtMs();

  if (!canTriggerPopup && known.size === 0 && merged.length) {
    // First load on this browser: never pop up already-read alerts; toast only genuinely unread alerts from last 10 minutes
    const nowMs = Date.now();
    const freshUnread = merged.find((n) => {
      const ms = getNotifCreatedMs(n);
      return !isNotifRead(n, read, readAtMs) && ms > 0 && nowMs - ms < 10 * 60 * 1000;
    });
    merged.forEach((n) => known.add(n.id));
    saveIdSetToStorage('known_notifs', known);
    if (freshUnread) showLiveNotifToast(freshUnread);
  } else {
    const newOnes = merged.filter((n) => !known.has(n.id) && !isNotifRead(n, read, readAtMs));
    if (newOnes.length) {
      newOnes.forEach((n) => known.add(n.id));
      saveIdSetToStorage('known_notifs', known);
      if (canTriggerPopup) {
        const top = newOnes[0];
        showLiveNotifToast(top);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            const loc = localizeNotification(top);
            new Notification(loc.title || 'NovaKeno', { body: loc.body || '', icon: './assets/app_icon_192.png' });
          } catch (_) {}
        }
      }
    } else {
      merged.forEach((n) => known.add(n.id));
      saveIdSetToStorage('known_notifs', known);
    }
  }

  renderUserNotificationsUi();
}

function renderUserNotificationsUi() {
  const tr = I18N[currentLang] || I18N.en;
  const read = getIdSetFromStorage('read_notifs');
  const readAtMs = getNotifsReadAtMs();
  const list = state.notifications || [];
  const unreadCount = list.filter((n) => !isNotifRead(n, read, readAtMs)).length;

  const badge = document.getElementById('nav-notif-badge');
  if (badge) {
    badge.textContent = unreadCount > 99 ? '99+' : String(unreadCount);
    badge.classList.toggle('hidden', unreadCount === 0);
  }

  const listEl = document.getElementById('user-notifications-list');
  if (!listEl) return;
  if (!list.length) {
    listEl.innerHTML = `<p class="panel-copy" style="margin:8px 0;">${escapeHtml(tr.notifEmpty || 'No notifications yet.')}</p>`;
    return;
  }

  listEl.innerHTML = list.map((n) => {
    const isUnread = !isNotifRead(n, read, readAtMs);
    const dt = formatDateTime(n.createdAt);
    const loc = localizeNotification(n);
    const stClass = n.walletStatus === 'APPROVED'
      ? 'approved'
      : (n.walletStatus === 'REJECTED' || n.category === 'ALERT' ? 'rejected' : 'active');
    return `
      <div class="ledger-card notif-item-card ${isUnread ? 'unread' : ''}" data-notif-read="${escapeHtml(n.id)}">
        <div class="notif-card-head">
          <div class="notif-card-title-group">
            <span class="status-pill ${stClass}" dir="auto">${escapeHtml(loc.tag)}</span>
            <strong class="notif-card-title" dir="auto">${escapeHtml(loc.title)}</strong>
          </div>
          ${dt ? `<span class="muted-small notif-card-time" dir="ltr">${escapeHtml(dt)}</span>` : ''}
        </div>
        <div class="notif-card-body" dir="auto">${escapeHtml(loc.body)}</div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-notif-read]').forEach((card) => {
    card.addEventListener('click', () => {
      const id = card.dataset.notifRead;
      if (!id) return;
      const rSet = getIdSetFromStorage('read_notifs');
      rSet.add(id);
      saveIdSetToStorage('read_notifs', rSet);
      renderUserNotificationsUi();
    });
  });
}

function renderAdminNotificationUserSelect() {
  const sel = document.getElementById('admin-notif-user-select');
  if (!sel) return;
  const prev = sel.value;
  const sorted = [...(state.adminUsers || [])].sort((a, b) =>
    String(a.displayName || '').localeCompare(String(b.displayName || ''))
  );
  if (!sorted.length) {
    sel.innerHTML = '<option value="">No users loaded</option>';
    return;
  }
  sel.innerHTML = sorted.map((u) => {
    const label = `${u.displayName || 'Player'}${u.username ? ` (@${u.username})` : ''}${u.email ? ` • ${u.email}` : ''}`;
    return `<option value="${escapeHtml(u.userId)}">${escapeHtml(label)}</option>`;
  }).join('');
  if (prev && sorted.some((u) => u.userId === prev)) sel.value = prev;
}

function renderAdminNotificationsList() {
  const tr = I18N[currentLang] || I18N.en;
  const listEl = document.getElementById('admin-notif-logs-list');
  if (!listEl) return;
  const list = state.adminNotifications || [];
  if (!list.length) {
    listEl.innerHTML = `<p class="panel-copy" style="margin:0;">${escapeHtml(tr.notifEmpty || 'No notifications sent yet.')}</p>`;
    return;
  }
  listEl.innerHTML = list.map((n) => {
    const dt = formatDateTime(n.createdAt);
    const loc = localizeNotification(n);
    const audience = n.targetType === 'ALL'
      ? (tr.notifAllAudience || 'All Users')
      : `${n.targetName || 'User'} (${String(n.targetUid || '').slice(0, 8)}…)`;
    return `
      <div class="ledger-card">
        <div class="card-header-row">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="status-pill ${n.targetType === 'ALL' ? 'admin' : 'player'}" dir="auto">${escapeHtml(loc.tag)}</span>
            <strong dir="auto">${escapeHtml(loc.title)}</strong>
          </div>
          <button type="button" class="mini-action-btn coral" data-del-notif="${escapeHtml(n.id)}">${escapeHtml(tr.notifDeleteBtn || 'Delete')}</button>
        </div>
        <div class="notif-card-body" dir="auto" style="margin-top:5px;">${escapeHtml(loc.body)}</div>
        <div class="muted-small" style="margin-top:5px;">
          ${escapeHtml(tr.notifToPrefix || 'To:')} ${escapeHtml(audience)}${dt ? ` • <span dir="ltr">${escapeHtml(dt)}</span>` : ''}
        </div>
      </div>
    `;
  }).join('');

  listEl.querySelectorAll('[data-del-notif]').forEach((btn) => {
    btn.addEventListener('click', () => deleteAdminNotification(btn.dataset.delNotif));
  });
}

async function sendAdminCustomNotification() {
  if (!state.isAdmin || !state.user) return;
  const tr = I18N[currentLang] || I18N.en;
  const fb = document.getElementById('admin-notif-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };

  const targetType = document.getElementById('admin-notif-target')?.value === 'USER' ? 'USER' : 'ALL';
  const category = String(document.getElementById('admin-notif-category')?.value || 'AD');
  const allowedCats = ['AD', 'PROMO', 'ANNOUNCEMENT', 'ALERT'];
  const safeCat = allowedCats.includes(category) ? category : 'AD';
  const badgeText = (document.getElementById('admin-notif-badge')?.value || '').trim().slice(0, 32);
  const title = (document.getElementById('admin-notif-title')?.value || '').trim().slice(0, 100);
  const body = (document.getElementById('admin-notif-body')?.value || '').trim().slice(0, 500);

  let targetUid = '';
  let targetName = 'All Users';
  if (targetType === 'USER') {
    targetUid = String(document.getElementById('admin-notif-user-select')?.value || '').trim().slice(0, 128);
    if (!targetUid) {
      showFb('Select a target user first.', false);
      return;
    }
    const found = (state.adminUsers || []).find((u) => u.userId === targetUid);
    targetName = String(found?.displayName || found?.email || 'Player').slice(0, 80);
  }

  if (!title || !body) {
    showFb('Enter both notification title and message.', false);
    return;
  }

  const btn = document.getElementById('btn-admin-send-notif');
  if (btn) btn.disabled = true;
  try {
    await sendNotificationRow({
      targetType,
      targetUid,
      targetName,
      category: safeCat,
      title,
      body,
      badgeText: badgeText || safeCat,
      senderUid: state.user.uid
    });
    const titleInp = document.getElementById('admin-notif-title');
    const bodyInp = document.getElementById('admin-notif-body');
    const badgeInp = document.getElementById('admin-notif-badge');
    if (titleInp) titleInp.value = '';
    if (bodyInp) bodyInp.value = '';
    if (badgeInp) badgeInp.value = '';
    showFb(tr.notifSentSuccess || 'Notification sent successfully!', true);
    refreshAdminPageData('notif-logs');
  } catch (err) {
    showFb(formatFriendlyError(err, 'action'), false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function deleteAdminNotification(id) {
  if (!state.isAdmin || !id) return;
  try {
    await deleteNotificationRow(id);
    refreshAdminPageData('notif-logs');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
}

// --- CUSTOMER SUPPORT CHAT (LIVE ADMIN SUPPORT DESK + TELEGRAM ALERTS) ---

function getInitials(name) {
  const parts = String(name || 'P').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return String(parts[0] || 'P').slice(0, 2).toUpperCase();
}

function setSupportError(msg) {
  const el = document.getElementById('support-chat-error');
  if (!el) return;
  if (!msg) {
    el.textContent = '';
    el.classList.add('hidden');
  } else {
    el.textContent = msg;
    el.classList.remove('hidden');
  }
}

async function dispatchTelegramSupportAlert(info) {
  const lines = [
    '💬 NEW LIVE SUPPORT CHAT',
    `Platform: ${info.platform || 'Web'}`,
    `Player: ${info.userName || 'Nova Player'}`,
    info.userEmail ? `Email: ${info.userEmail}` : '',
    info.userId ? `UID: ${info.userId}` : '',
    info.question ? `Message: ${String(info.question).slice(0, 350)}` : '',
    info.imageUrl ? `Image: ${info.imageUrl}` : '',
    `Time: ${new Date().toLocaleString()}`
  ].filter(Boolean);
  await relayTelegramAlert({
    kind: 'SUPPORT',
    text: lines.join('\n'),
    imageDataUrl: info.imageDataUrl || ''
  });
}

function syncSupportVisualViewport() {
  const vv = window.visualViewport;
  const h = vv ? Math.round(vv.height) : window.innerHeight;
  if (h > 200) {
    document.documentElement.style.setProperty('--support-vv-height', `${h}px`);
  }
}

function syncSupportFullscreenBodyLock() {
  const userOpen = !document.getElementById('support-chat-modal')?.classList.contains('hidden');
  const adminOpen = !document.getElementById('admin-support-thread-modal')?.classList.contains('hidden');
  document.body.classList.toggle('support-fullscreen-open', Boolean(userOpen || adminOpen));
  if (userOpen || adminOpen) syncSupportVisualViewport();
}

function getSupportSenderLabel(m, isViewerAdmin) {
  const tr = I18N[currentLang] || I18N.en;
  const role = String(m.senderRole || 'USER').toUpperCase();
  if (role === 'SYSTEM') return '';
  if (role === 'ADMIN') {
    if (!isViewerAdmin) return tr.supportSenderSupport || 'Live Support';
    return m.senderName || tr.supportSenderSupport || 'Live Support';
  }
  return m.senderName || m.senderRole || '';
}

function getSupportClearedStorageKey(uid) {
  return `novakeno_support_cleared_${uid}`;
}

function getSupportClearedState(uid) {
  if (!uid) return { clearedAtMs: 0, clearedIds: [] };
  try {
    const raw = localStorage.getItem(getSupportClearedStorageKey(uid));
    if (!raw) return { clearedAtMs: 0, clearedIds: [] };
    const parsed = JSON.parse(raw);
    return {
      clearedAtMs: Math.max(0, Number(parsed?.clearedAtMs || 0)),
      clearedIds: Array.isArray(parsed?.clearedIds) ? parsed.clearedIds.slice(-150) : []
    };
  } catch (_) {
    return { clearedAtMs: 0, clearedIds: [] };
  }
}

function saveSupportClearedState(uid, clearedAtMs, clearedIds) {
  if (!uid) return;
  const trimmedIds = Array.from(new Set(clearedIds || [])).slice(-150);
  state.supportClearedAtMs = Math.max(0, Number(clearedAtMs || 0));
  state.supportClearedIds = trimmedIds;
  try {
    localStorage.setItem(
      getSupportClearedStorageKey(uid),
      JSON.stringify({ clearedAtMs: state.supportClearedAtMs, clearedIds: trimmedIds })
    );
  } catch (_) {}
}

function getSupportTimestampMs(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === 'function') return ts.toMillis();
  if (typeof ts.seconds === 'number') return ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6);
  return 0;
}

function clearUserSupportSessionLocal(extraHiddenIds = []) {
  const uid = state.user?.uid;
  if (!uid) return;
  const chat = state.supportChat;
  let maxMs = Math.max(
    Number(state.supportClearedAtMs || 0),
    getSupportTimestampMs(chat?.closedAt)
  );
  const ids = [...(state.supportClearedIds || [])];
  (state.supportMessages || []).forEach((m) => {
    if (m.id) ids.push(m.id);
    const ms = getSupportTimestampMs(m.createdAt);
    if (ms > maxMs) maxMs = ms;
  });
  (extraHiddenIds || []).forEach((id) => {
    if (id) ids.push(id);
  });
  saveSupportClearedState(uid, maxMs, ids);
  state.supportSessionCleared = true;
}

function getVisibleUserSupportMessages() {
  if (state.supportSessionCleared) return [];
  const clearedAt = Number(state.supportClearedAtMs || 0);
  const clearedIdSet = new Set(state.supportClearedIds || []);
  return (state.supportMessages || []).filter((m) => {
    if (m.id && clearedIdSet.has(m.id)) return false;
    const ms = getSupportTimestampMs(m.createdAt);
    if (clearedAt > 0 && ms > 0 && ms <= clearedAt) return false;
    return true;
  });
}

const SUPPORT_IMG_TOKEN_RE = /\[\[IMG:(https?:\/\/[^\s\]]+)\]\]/i;
const SUPPORT_SEND_ICON_SVG = '<svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor" aria-hidden="true"><path d="M3.4 20.4l17.45-7.48a1 1 0 0 0 0-1.84L3.4 3.6a.993.993 0 0 0-1.39.91L2 9.12c0 .5.37.93.87.99L17 12 2.87 13.88c-.5.07-.87.5-.87 1l.01 4.61c0 .71.73 1.2 1.39.91z"></path></svg>';

function parseSupportMessageContent(rawText) {
  const txt = String(rawText || '');
  const m = txt.match(SUPPORT_IMG_TOKEN_RE);
  if (!m) return { caption: txt.trim(), imageUrl: '' };
  const imageUrl = m[1].trim();
  const caption = txt.replace(SUPPORT_IMG_TOKEN_RE, '').trim();
  return { caption, imageUrl };
}

function formatSupportPreviewText(rawText) {
  const { caption, imageUrl } = parseSupportMessageContent(rawText);
  if (imageUrl && caption) return `📷 ${caption}`;
  if (imageUrl) return '📷 Photo';
  return caption;
}

function formatSupportTime(ts) {
  const ms = getSupportTimestampMs(ts);
  if (!ms) return '';
  try {
    const d = new Date(ms);
    const now = new Date();
    const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
    const timeStr = d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    if (sameDay) return timeStr;
    const dateStr = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    return `${dateStr} • ${timeStr}`;
  } catch (_) {
    return formatDateTime(ts);
  }
}

function buildSupportWelcomeHtml() {
  return `
    <div class="novadesk-welcome-row" data-welcome-bubble="true">
      <span class="support-msg-sender" dir="auto">Nova Team</span>
      <div class="novadesk-welcome-bubble">
        <p class="novadesk-welcome-line" dir="ltr">Welcome to Nova Team. Write your question or issue here and we will reply as soon as possible.</p>
        <div class="novadesk-welcome-dots" aria-hidden="true">• • •</div>
        <p class="novadesk-welcome-line" dir="rtl">أهلاً بك في فريق نوفا. اكتب سؤالك أو مشكلتك هنا وسنقوم بالرد عليك في أقرب وقت.</p>
        <div class="novadesk-welcome-dots" aria-hidden="true">• • •</div>
        <p class="novadesk-welcome-line" dir="rtl">بەخێربێیت بۆ تیمی نوڤا. هەر پرسیار یان کێشەیەکت هەیە لێرە بینووسە، بە زووترین کات وەڵامت دەدرێتەوە.</p>
        <div class="novadesk-welcome-dots" aria-hidden="true">• • •</div>
        <p class="novadesk-welcome-line" dir="rtl">بخێرهاتی بو تیمێ نوڤا. هەر پسیار یان ئاریشەکا تە هەبیت لڤێرە بنڤیسە، ب زیترین دەم دێ بەرسڤا تە هێتە دان.</p>
      </div>
    </div>
  `;
}

function setSupportSendBusy(btnId, busy) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  btn.disabled = Boolean(busy);
  btn.innerHTML = busy ? '<span class="novadesk-spinner" aria-hidden="true"></span>' : SUPPORT_SEND_ICON_SVG;
}

function renderSupportAttachmentPreview(isAdmin = false) {
  const wrap = document.getElementById(isAdmin ? 'admin-support-attach-preview' : 'support-attachment-preview');
  const thumb = document.getElementById(isAdmin ? 'admin-support-attach-thumb' : 'support-attach-thumb');
  const nameEl = document.getElementById(isAdmin ? 'admin-support-attach-name' : 'support-attach-name');
  const dataUrl = isAdmin ? state.adminSupportPendingImageDataUrl : state.supportPendingImageDataUrl;
  const name = isAdmin ? state.adminSupportPendingImageName : state.supportPendingImageName;
  if (!wrap) return;
  if (!dataUrl) {
    wrap.classList.add('hidden');
    if (thumb) thumb.src = '';
    return;
  }
  if (thumb) thumb.src = dataUrl;
  if (nameEl) nameEl.textContent = name || 'Image ready';
  wrap.classList.remove('hidden');
}

function clearSupportAttachment(isAdmin = false) {
  if (isAdmin) {
    state.adminSupportPendingImageDataUrl = '';
    state.adminSupportPendingImageName = '';
    const f = document.getElementById('admin-support-reply-file');
    if (f) f.value = '';
  } else {
    state.supportPendingImageDataUrl = '';
    state.supportPendingImageName = '';
    const f = document.getElementById('support-chat-file');
    if (f) f.value = '';
  }
  renderSupportAttachmentPreview(isAdmin);
}

async function handleSupportFilePicked(file, isAdmin = false) {
  if (!file) return;
  if (!String(file.type || '').startsWith('image/')) {
    if (!isAdmin) setSupportError('Please select a valid image file.');
    return;
  }
  try {
    const compressed = await fileToCompressedDataUrl(file, 960, 260000);
    if (isAdmin) {
      state.adminSupportPendingImageDataUrl = compressed;
      state.adminSupportPendingImageName = file.name || 'Image';
    } else {
      state.supportPendingImageDataUrl = compressed;
      state.supportPendingImageName = file.name || 'Image';
      setSupportError('');
    }
    renderSupportAttachmentPreview(isAdmin);
  } catch (err) {
    const msg = formatFriendlyError(err, 'upload');
    if (isAdmin) setBanner(msg);
    else setSupportError(msg);
  }
}

function renderSupportMessagesInto(containerEl, messages, emptyText, isViewerAdmin = false, showWelcome = false) {
  if (!containerEl) return;
  const welcomeHtml = showWelcome ? buildSupportWelcomeHtml() : '';
  const list = Array.isArray(messages) ? messages : [];
  if (!list.length && !welcomeHtml) {
    containerEl.innerHTML = `<p class="panel-copy" dir="auto" style="margin:auto;text-align:center;padding:18px 8px;">${escapeHtml(emptyText)}</p>`;
    return;
  }
  const itemsHtml = list.map((m) => {
    const role = String(m.senderRole || 'USER').toLowerCase();
    const dt = formatSupportTime(m.createdAt);
    const displayName = role === 'admin' && !isViewerAdmin
      ? 'Nova Team'
      : getSupportSenderLabel(m, isViewerAdmin);
    const { caption, imageUrl } = parseSupportMessageContent(m.text || '');
    const safeImg = imageUrl && /^https?:\/\//i.test(imageUrl) ? imageUrl : '';
    const bubbleClass = safeImg ? 'support-msg-bubble has-image' : 'support-msg-bubble';
    const bodyHtml = safeImg
      ? `<button type="button" class="support-msg-img-btn" data-support-img="${escapeHtml(safeImg)}" data-support-cap="${escapeHtml(caption || displayName || 'Support Photo')}" aria-label="View image"><img src="${escapeHtml(safeImg)}" alt="${escapeHtml(caption || 'Attachment')}" class="support-msg-img" loading="lazy" /></button>${caption ? `<div class="support-msg-caption" dir="auto">${escapeHtml(caption)}</div>` : ''}`
      : escapeHtml(caption);
    const showSender = Boolean(displayName) && role !== 'user';
    return `
      <div class="support-msg-row ${role}">
        ${showSender ? `<span class="support-msg-sender" dir="auto">${escapeHtml(displayName)}</span>` : ''}
        <div class="${bubbleClass}" dir="auto">${bodyHtml}</div>
        ${dt && role !== 'system' ? `<span class="novadesk-msg-time" dir="ltr">${escapeHtml(dt)}</span>` : ''}
      </div>
    `;
  }).join('');

  containerEl.innerHTML = welcomeHtml + itemsHtml;
  containerEl.querySelectorAll('[data-support-img]').forEach((btn) => {
    btn.addEventListener('click', () => {
      openImageLightbox(btn.dataset.supportImg, btn.dataset.supportCap || 'Support Photo');
    });
  });
  containerEl.scrollTop = containerEl.scrollHeight;
}

function renderUserSupportUi() {
  const tr = I18N[currentLang] || I18N.en;
  const chat = state.supportChat;
  const visibleMsgs = getVisibleUserSupportMessages();
  const isFreshReset = state.supportSessionCleared || (chat?.status === 'CLOSED' && visibleMsgs.length === 0);
  const unread = Math.max(0, Number(chat?.unreadForUser || 0));
  const dashBadge = document.getElementById('dash-support-unread-badge');
  if (dashBadge) {
    dashBadge.textContent = unread > 99 ? '99+' : String(unread);
    dashBadge.classList.toggle('hidden', unread === 0);
  }
  const drBadge = document.getElementById('drawer-support-unread-badge');
  if (drBadge) {
    drBadge.textContent = unread > 99 ? '99+' : String(unread);
    drBadge.classList.toggle('hidden', unread === 0);
  }

  const modePill = document.getElementById('support-mode-pill');
  const statusPill = document.getElementById('support-status-pill');
  const endUserBtn = document.getElementById('btn-user-end-support');

  const isClosed = !isFreshReset && chat?.status === 'CLOSED';
  if (modePill) {
    modePill.textContent = tr.supportModeLive || 'LIVE SUPPORT';
  }
  if (statusPill) {
    statusPill.textContent = isClosed ? (tr.supportStatusClosed || 'CLOSED') : (tr.supportStatusOpen || 'OPEN');
    statusPill.className = `novadesk-status-pill ${isClosed ? 'closed' : 'open'}`;
  }
  if (endUserBtn) {
    endUserBtn.classList.toggle('hidden', !chat || isClosed || isFreshReset || visibleMsgs.length === 0);
  }

  renderSupportMessagesInto(
    document.getElementById('support-messages-list'),
    visibleMsgs.filter((m) => String(m.senderRole || '').toUpperCase() !== 'AI'),
    '',
    false,
    true
  );
}

async function endUserSupportChat() {
  if (!state.user || !state.supportChat || state.supportChat.status === 'CLOSED') return;
  const tr = I18N[currentLang] || I18N.en;
  const uid = state.user.uid;
  const endText = tr.supportUserClosedMsg || 'This support chat has been ended. Send a message anytime to reopen.';
  setSupportError('');
  clearUserSupportSessionLocal();
  renderUserSupportUi();
  try {
    const endMsgId = await insertSupportMessage({
      chatId: uid,
      senderUid: uid,
      senderRole: 'SYSTEM',
      senderName: 'Live Support',
      text: endText
    });
    if (endMsgId) clearUserSupportSessionLocal([endMsgId]);
    const nowIso = new Date().toISOString();
    await updateSupportChat(uid, {
      status: 'CLOSED',
      mode: 'LIVE',
      last_message: endText.slice(0, 200),
      last_sender_role: 'SYSTEM',
      unread_for_admin: 0,
      unread_for_user: 0,
      closed_at: nowIso,
      closed_by_uid: uid,
      updated_at: nowIso
    });
    if (state.supportChat) {
      state.supportChat = { ...state.supportChat, status: 'CLOSED', unreadForUser: 0, closedAt: toCompatTimestamp(nowIso) };
    }
    renderUserSupportUi();
  } catch (err) {
    setSupportError(formatFriendlyError(err, 'support'));
  }
}

async function ensureUserSupportDoc(initialText = '') {
  if (!state.user) return null;
  const uid = state.user.uid;
  const existing = state.supportChat;
  const displayName = String(state.profile?.displayName || state.user.displayName || 'Nova Player').slice(0, 80);
  const email = String(state.profile?.email || state.user.email || '').slice(0, 120);
  const avatarUrl = state.profile?.avatarUrl || state.user.photoURL || null;
  const nowIso = new Date().toISOString();

  if (!existing) {
    await upsertSupportChat(uid, {
      user_id: uid,
      user_name: displayName,
      user_email: email,
      avatar_url: avatarUrl ? String(avatarUrl).slice(0, 500) : null,
      platform: 'Web',
      mode: 'LIVE',
      status: 'OPEN',
      last_message: String(initialText || '').slice(0, 200),
      last_sender_role: 'USER',
      unread_for_admin: 0,
      unread_for_user: 0,
      live_requested_at: nowIso,
      closed_at: null,
      closed_by_uid: null,
      updated_at: nowIso
    });
    state.supportChat = {
      id: uid,
      chatId: uid,
      userId: uid,
      userName: displayName,
      userEmail: email,
      avatarUrl: avatarUrl ? String(avatarUrl).slice(0, 500) : null,
      platform: 'Web',
      mode: 'LIVE',
      status: 'OPEN',
      lastMessage: String(initialText || '').slice(0, 200),
      lastSenderRole: 'USER',
      unreadForAdmin: 0,
      unreadForUser: 0,
      liveRequestedAt: toCompatTimestamp(nowIso),
      closedAt: null,
      closedByUid: null,
      createdAt: toCompatTimestamp(nowIso),
      updatedAt: toCompatTimestamp(nowIso)
    };
  }
  return uid;
}

async function markSupportReadForUser() {
  if (!state.user || !state.supportChat || Number(state.supportChat.unreadForUser || 0) === 0) return;
  try {
    await updateSupportChat(state.user.uid, {
      unread_for_user: 0,
      updated_at: new Date().toISOString()
    });
    state.supportChat.unreadForUser = 0;
  } catch (_) {}
}

async function sendUserSupportMessage(forcedText = '') {
  if (!state.user) return;
  const inputEl = document.getElementById('support-chat-input');
  const rawText = (forcedText || inputEl?.value || '').trim().slice(0, 1500);
  const pendingImgData = forcedText ? '' : String(state.supportPendingImageDataUrl || '');
  if (!rawText && !pendingImgData) return;

  setSupportError('');
  setSupportSendBusy('btn-send-support-msg', true);

  const uid = state.user.uid;
  const wasNewOrClosed = !state.supportChat || state.supportSessionCleared || state.supportChat?.status === 'CLOSED';
  const displayName = String(state.profile?.displayName || state.user.displayName || 'Nova Player').slice(0, 80);
  state.supportSessionCleared = false;

  try {
    let uploadedUrl = '';
    if (pendingImgData) {
      uploadedUrl = await uploadImageToStorageBucket('deposit-receipts', uid, pendingImgData);
      if (!uploadedUrl || !/^https?:\/\//i.test(uploadedUrl)) {
        throw new Error('Image upload failed. Please try again.');
      }
    }

    const composedText = uploadedUrl
      ? (rawText ? `${rawText}\n[[IMG:${uploadedUrl}]]` : `[[IMG:${uploadedUrl}]]`)
      : rawText;
    const previewLastMsg = uploadedUrl
      ? (rawText ? `📷 ${rawText}` : '📷 Photo')
      : rawText;

    if (!forcedText && inputEl) inputEl.value = '';
    if (pendingImgData) clearSupportAttachment(false);

    await ensureUserSupportDoc(previewLastMsg);
    const nextUnreadAdmin = Math.max(0, Number(state.supportChat?.unreadForAdmin || 0)) + 1;
    const nowIso = new Date().toISOString();
    await updateSupportChat(uid, {
      user_name: displayName,
      user_email: String(state.profile?.email || state.user.email || '').slice(0, 120),
      avatar_url: (state.profile?.avatarUrl || state.user.photoURL) ? String(state.profile?.avatarUrl || state.user.photoURL).slice(0, 500) : null,
      platform: 'Web',
      mode: 'LIVE',
      status: 'OPEN',
      last_message: previewLastMsg.slice(0, 200),
      last_sender_role: 'USER',
      unread_for_admin: nextUnreadAdmin,
      unread_for_user: 0,
      live_requested_at: nowIso,
      closed_at: null,
      closed_by_uid: null,
      updated_at: nowIso
    });

    await insertSupportMessage({
      chatId: uid,
      senderUid: uid,
      senderRole: 'USER',
      senderName: displayName,
      text: composedText
    });

    // Dispatch on every user support message (DB trigger in Migration 6 handles server-side delivery with zero duplicates)
    dispatchTelegramSupportAlert({
      platform: 'Web',
      userName: displayName,
      userEmail: state.profile?.email || state.user.email || '',
      userId: uid,
      question: rawText || '📷 Sent a photo',
      imageUrl: uploadedUrl,
      imageDataUrl: pendingImgData,
      isNewChat: wasNewOrClosed
    });
  } catch (err) {
    setSupportError(formatFriendlyError(err, 'support'));
    renderUserSupportUi();
  } finally {
    setSupportSendBusy('btn-send-support-msg', false);
  }
}

function selectAdminSupportChat(chatId) {
  state.selectedAdminChatId = chatId || '';
  if (typeof state.adminThreadUnsub === 'function') {
    state.adminThreadUnsub();
    state.adminThreadUnsub = null;
  }
  state.adminSupportMessages = [];
  if (!state.selectedAdminChatId) {
    renderAdminSupportInbox();
    return;
  }

  const chat = state.adminSupportChats.find((c) => c.id === state.selectedAdminChatId);
  if (chat && Number(chat.unreadForAdmin || 0) > 0) {
    updateSupportChat(chat.id, { unread_for_admin: 0 }).catch(() => {});
    chat.unreadForAdmin = 0;
  }

  state.adminThreadUnsub = subscribeSupportThread(
    state.selectedAdminChatId,
    (msgs) => {
      state.adminSupportMessages = msgs;
      renderAdminSupportThread();
    },
    (updatedChat) => {
      const idx = state.adminSupportChats.findIndex((c) => c.id === updatedChat.id);
      if (idx >= 0) state.adminSupportChats[idx] = updatedChat;
      renderAdminSupportInbox();
    }
  );
  renderAdminSupportInbox();
}

function renderAdminSupportThread() {
  const tr = I18N[currentLang] || I18N.en;
  const emptyEl = document.getElementById('admin-support-thread-empty');
  const modalEl = document.getElementById('admin-support-thread-modal');
  const chat = state.adminSupportChats.find((c) => c.id === state.selectedAdminChatId);
  if (!chat) {
    if (emptyEl) {
      emptyEl.textContent = tr.supportSelectChatHint || 'Select a user conversation to view messages and reply.';
      emptyEl.classList.remove('hidden');
    }
    modalEl?.classList.add('hidden');
    syncSupportFullscreenBodyLock();
    return;
  }

  emptyEl?.classList.add('hidden');
  modalEl?.classList.remove('hidden');
  syncSupportFullscreenBodyLock();

  const avatarImg = document.getElementById('admin-support-active-avatar');
  const avatarFb = document.getElementById('admin-support-active-initials');
  if (chat.avatarUrl) {
    if (avatarImg) { avatarImg.src = chat.avatarUrl; avatarImg.classList.remove('hidden'); }
    avatarFb?.classList.add('hidden');
  } else {
    avatarImg?.classList.add('hidden');
    if (avatarFb) { avatarFb.textContent = getInitials(chat.userName); avatarFb.classList.remove('hidden'); }
  }

  const nameEl = document.getElementById('admin-support-active-name');
  if (nameEl) nameEl.textContent = chat.userName || 'Player';
  const metaEl = document.getElementById('admin-support-active-meta');
  if (metaEl) {
    metaEl.textContent = `${chat.userEmail || ''} • ${chat.platform || 'Web'} • LIVE • ${chat.status || 'OPEN'}`;
  }

  const endBtn = document.getElementById('btn-admin-end-chat');
  if (endBtn) endBtn.classList.toggle('hidden', chat.status === 'CLOSED');

  const replyBar = document.getElementById('admin-support-reply-bar');
  if (replyBar) replyBar.classList.toggle('hidden', chat.status === 'CLOSED');

  renderSupportMessagesInto(
    document.getElementById('admin-support-messages'),
    state.adminSupportMessages.filter((m) => String(m.senderRole || '').toUpperCase() !== 'AI'),
    tr.supportSelectChatHint || 'No messages yet.',
    true
  );
}

function renderAdminSupportInbox() {
  const tr = I18N[currentLang] || I18N.en;
  const openChats = state.adminSupportChats.filter((c) => c.status !== 'CLOSED');
  const closedChats = state.adminSupportChats.filter((c) => c.status === 'CLOSED');

  const cOpenEl = document.getElementById('count-support-open');
  if (cOpenEl) cOpenEl.textContent = String(openChats.length);
  const cClosedEl = document.getElementById('count-support-closed');
  if (cClosedEl) cClosedEl.textContent = String(closedChats.length);

  document.querySelectorAll('#admin-support-tabs [data-support-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.supportTab === state.adminSupportTab);
  });

  const q = (state.adminSupportSearch || '').trim().toLowerCase();
  const activePool = state.adminSupportTab === 'CLOSED' ? closedChats : openChats;
  const filtered = activePool.filter((c) => {
    if (!q) return true;
    return (
      String(c.userName || '').toLowerCase().includes(q) ||
      String(c.userEmail || '').toLowerCase().includes(q) ||
      String(c.lastMessage || '').toLowerCase().includes(q)
    );
  });

  const listEl = document.getElementById('admin-support-user-list');
  if (!listEl) return;
  if (!filtered.length) {
    const emptyText = state.adminSupportTab === 'CLOSED'
      ? (tr.supportNoClosedChats || 'No closed support conversations yet.')
      : (tr.supportNoOpenChats || 'No open support conversations.');
    listEl.innerHTML = `<p class="panel-copy" style="margin:6px 0;">${escapeHtml(emptyText)}</p>`;
  } else {
    listEl.innerHTML = filtered.map((c) => {
      const isSelected = c.id === state.selectedAdminChatId;
      const unread = Math.max(0, Number(c.unreadForAdmin || 0));
      const dt = formatDateTime(c.updatedAt);
      const avatarHtml = c.avatarUrl
        ? `<img src="${escapeHtml(c.avatarUrl)}" alt="${escapeHtml(c.userName || 'Player')}" class="support-avatar" />`
        : `<span class="support-avatar-fallback">${escapeHtml(getInitials(c.userName))}</span>`;
      return `
        <button type="button" class="support-user-row ${isSelected ? 'active' : ''} ${unread > 0 ? 'unread' : ''}" data-select-chat="${escapeHtml(c.id)}">
          ${avatarHtml}
          <div class="support-user-info">
            <div class="support-user-top">
              <strong>${escapeHtml(c.userName || 'Player')}</strong>
              ${unread > 0 ? `<span class="admin-badge-pill">${unread}</span>` : `<span class="muted-small">${escapeHtml(dt)}</span>`}
            </div>
            <div class="support-user-preview" dir="auto">${escapeHtml(formatSupportPreviewText(c.lastMessage || ''))}</div>
            <div class="support-user-pills">
              <span class="status-pill approved">LIVE</span>
              <span class="status-pill player">${escapeHtml(c.platform || 'Web')}</span>
            </div>
          </div>
        </button>
      `;
    }).join('');

    listEl.querySelectorAll('[data-select-chat]').forEach((btn) => {
      btn.addEventListener('click', () => selectAdminSupportChat(btn.dataset.selectChat));
    });
  }

  renderAdminSupportThread();
}

async function sendAdminSupportReply() {
  if (!state.isAdmin || !state.user || !state.selectedAdminChatId) return;
  const inp = document.getElementById('admin-support-reply-input');
  const rawText = (inp?.value || '').trim().slice(0, 1500);
  const pendingImgData = String(state.adminSupportPendingImageDataUrl || '');
  if (!rawText && !pendingImgData) return;

  setSupportSendBusy('btn-admin-send-support', true);
  const chatId = state.selectedAdminChatId;
  const chat = state.adminSupportChats.find((c) => c.id === chatId);
  const adminName = 'Nova Team';
  try {
    let uploadedUrl = '';
    if (pendingImgData) {
      uploadedUrl = await uploadImageToStorageBucket('deposit-receipts', state.user.uid, pendingImgData);
      if (!uploadedUrl || !/^https?:\/\//i.test(uploadedUrl)) {
        throw new Error('Image upload failed. Please try again.');
      }
    }
    const composedText = uploadedUrl
      ? (rawText ? `${rawText}\n[[IMG:${uploadedUrl}]]` : `[[IMG:${uploadedUrl}]]`)
      : rawText;
    const previewLastMsg = uploadedUrl
      ? (rawText ? `📷 ${rawText}` : '📷 Photo')
      : rawText;

    if (inp) inp.value = '';
    if (pendingImgData) clearSupportAttachment(true);

    const nowIso = new Date().toISOString();
    await insertSupportMessage({
      chatId,
      senderUid: state.user.uid,
      senderRole: 'ADMIN',
      senderName: adminName,
      text: composedText
    });
    await updateSupportChat(chatId, {
      mode: 'LIVE',
      status: 'OPEN',
      last_message: previewLastMsg.slice(0, 200),
      last_sender_role: 'ADMIN',
      unread_for_admin: 0,
      unread_for_user: Math.max(1, Number(chat?.unreadForUser || 0) + 1),
      updated_at: nowIso
    });
  } catch (err) {
    setBanner(formatFriendlyError(err, 'support'));
  } finally {
    setSupportSendBusy('btn-admin-send-support', false);
  }
}

async function endAdminSupportChat() {
  if (!state.isAdmin || !state.user || !state.selectedAdminChatId) return;
  const tr = I18N[currentLang] || I18N.en;
  const chatId = state.selectedAdminChatId;
  const endText = tr.supportChatClosedMsg || 'This support chat has been ended by support. Send a message anytime to reopen.';
  try {
    const nowIso = new Date().toISOString();
    await insertSupportMessage({
      chatId,
      senderUid: state.user.uid,
      senderRole: 'SYSTEM',
      senderName: 'NovaKeno Support',
      text: endText
    });
    await updateSupportChat(chatId, {
      status: 'CLOSED',
      mode: 'LIVE',
      last_message: endText.slice(0, 200),
      last_sender_role: 'SYSTEM',
      unread_for_admin: 0,
      closed_at: nowIso,
      closed_by_uid: state.user.uid,
      updated_at: nowIso
    });
    state.adminSupportTab = 'CLOSED';
    refreshAdminPageData('support-closed');
    renderAdminSupportInbox();
  } catch (err) {
    setBanner(formatFriendlyError(err, 'support'));
  }
}

function switchDashboardPage(page, skipUrl = false) {
  if (!state.user && page !== 'overview') {
    openLoginForRedirect({ type: 'dash', page });
    return;
  }
  state.dashPage = page;
  ['overview', 'deposit', 'withdraw'].forEach((p) => {
    document.getElementById(`dash-page-${p}`)?.classList.toggle('hidden', p !== page);
    document.getElementById(`dash-nav-${p}`)?.classList.toggle('active', p === page);
  });
  if (!skipUrl && state.activeNavTab === 'dashboard' && typeof syncAppUrlRoute === 'function') {
    syncAppUrlRoute();
  }
}

function switchNavTab(requestedTab = 'arena', skipUrl = false) {
  if (requestedTab === 'login') {
    openLoginForRedirect(state.activeNavTab === 'sportsbook' ? { type: 'tab', tab: 'sportsbook' } : { type: 'tab', tab: 'arena' });
    return;
  }
  const isGuest = !state.user;
  const sbHidden = typeof isSportsbookNavHidden === 'function' && isSportsbookNavHidden();
  if (isGuest) {
    if (requestedTab === 'dashboard') {
      openLoginForRedirect({ type: 'tab', tab: 'dashboard' });
      return;
    }
    if (requestedTab === 'admin' || requestedTab === 'casino') {
      openLoginForRedirect({ type: 'tab', tab: 'arena' });
      return;
    }
  }
  const validTabs = ['arena', 'sportsbook', 'casino', 'dashboard', 'admin'];
  let tab = validTabs.includes(requestedTab) ? requestedTab : 'arena';
  const isPro = Boolean(state.user && state.isAdmin && state.isProAdmin);
  const canShowSb = isGuest ? !sbHidden : (isPro && !sbHidden);
  const canAccessSbTab = canShowSb || (isPro && Boolean(state.adminSportsbookPreview));
  const canShowCasino = !isGuest && (isPro || (typeof isCasinoVisibleToUsers === 'function' && isCasinoVisibleToUsers()));
  if (tab === 'sportsbook' && !canAccessSbTab) {
    tab = 'arena';
  }
  if (tab !== 'sportsbook' && state.adminSportsbookPreview) {
    state.adminSportsbookPreview = false;
    try { document.documentElement.classList.remove('sb-admin-preview'); } catch (_) {}
  }
  if (tab === 'casino' && !canShowCasino) {
    tab = 'arena';
  }
  if (tab === 'admin' && !state.isAdmin) {
    tab = 'arena';
  }
  state.activeNavTab = tab;
  if (typeof syncAdminSbPreviewBannerUi === 'function') syncAdminSbPreviewBannerUi();
  document.querySelectorAll('[data-nav]').forEach((b) => {
    b.classList.toggle('active', b.dataset.nav === tab);
  });
  ['arena', 'sportsbook', 'casino', 'dashboard', 'admin'].forEach((t) => {
    document.getElementById(`tab-${t}`)?.classList.toggle('hidden', t !== tab);
  });
  if (tab !== 'sportsbook') {
    document.getElementById('fb-betslip-modal')?.classList.add('hidden');
  }
  if (typeof syncSbSlipFabVisibility === 'function') syncSbSlipFabVisibility();
  else document.getElementById('btn-sb-fab-slip')?.classList.toggle('hidden', !(canAccessSbTab && tab === 'sportsbook'));
  try {
    studioRenderer?.setActive?.(!state.guestOpenedAuth && tab === 'arena');
  } catch (_) {}
  if (typeof syncAudioState === 'function') syncAudioState();
  if (tab !== 'sportsbook' && typeof stopFootballAutoRefresh === 'function') {
    stopFootballAutoRefresh();
  }
  if (!skipUrl && !window.__nkBooting && !state.adminSportsbookPreview && typeof syncAppUrlRoute === 'function') {
    syncAppUrlRoute();
  }
  if (tab === 'sportsbook' && canAccessSbTab) {
    if (typeof warmLiveSportsLogos === 'function') warmLiveSportsLogos(fbState.sport || 'football', onBulkLogosWarmed);
    if (typeof openFootballHub === 'function') openFootballHub();
    if (typeof startFootballAutoRefresh === 'function') startFootballAutoRefresh();
    if (isGuest) return;
  }
  if (!state.user) return;
  if (typeof sendPresenceHeartbeat === 'function') {
    sendPresenceHeartbeat(tab);
  }
  if (tab === 'casino' && canShowCasino) {
    if (typeof renderCasinoLobby === 'function') renderCasinoLobby();
    if (typeof refreshCasinoSettings === 'function') refreshCasinoSettings().catch(() => {});
    const pendingGameId = window.__nkBootRoute?.casinoGameId
      || (String(window.location.hash || '').match(/^#\/casino\/game\/([a-z0-9_-]+)/i)?.[1] || '');
    if (pendingGameId && typeof findCasinoGameById === 'function' && typeof openCasinoGame === 'function') {
      const g = findCasinoGameById(decodeURIComponent(pendingGameId));
      if (g) {
        openCasinoGame(g, { fromHistory: true });
        if (window.__nkBootRoute) window.__nkBootRoute.casinoGameId = '';
      }
    }
  } else if (tab === 'dashboard' && typeof refreshDashboardData === 'function') {
    refreshDashboardData();
  } else if (tab === 'admin' && state.isAdmin && typeof refreshAdminPageData === 'function') {
    refreshAdminPageData(state.adminPage || 'hub');
  }
}

function performAppSignOut() {
  resetAdminSessionStateAndDom();
  if (typeof switchDashboardPage === 'function') switchDashboardPage('overview');
  switchNavTab('arena');
  return signOutSession().catch(() => {});
}

// --- EVENT WIRING ---
document.querySelectorAll('[data-nav]').forEach((btn) => {
  btn.addEventListener('click', () => {
    switchNavTab(btn.dataset.nav);
  });
});

document.getElementById('btn-toggle-audio')?.addEventListener('click', () => {
  kenoAudio.toggleMute();
  updateAudioToggleUi();
  syncAudioState();
});

document.querySelectorAll('[data-dash-page]').forEach((btn) => {
  btn.addEventListener('click', () => switchDashboardPage(btn.dataset.dashPage));
});
document.getElementById('btn-dash-go-live')?.addEventListener('click', () => {
  document.querySelector('[data-nav="arena"]')?.click();
});
document.getElementById('btn-open-deposit-page')?.addEventListener('click', () => switchDashboardPage('deposit'));
document.getElementById('btn-open-withdraw-page')?.addEventListener('click', () => switchDashboardPage('withdraw'));

document.querySelectorAll('[data-dep-amt]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById('deposit-amount-input');
    if (inp) inp.value = formatNumConfig(Number(btn.dataset.depAmt) || 0);
  });
});
document.querySelectorAll('[data-wd-amt]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const inp = document.getElementById('withdraw-amount-input');
    if (inp) inp.value = formatNumConfig(Number(btn.dataset.wdAmt) || 0);
  });
});
[
  'deposit-amount-input',
  'withdraw-amount-input',
  'admin-bal-amount',
  'admin-cu-balance',
  'cfg-min-stake',
  'cfg-max-stake',
  'cfg-max-stake-round',
  'cfg-max-payout-user',
  'cfg-max-payout-round',
  'cfg-min-deposit',
  'cfg-min-withdraw',
  'cfg-max-wallet',
  'admin-promo-reward'
].forEach(attachIqdCommaFormatter);
document.getElementById('admin-pm-type')?.addEventListener('change', applyAdminPmTypeLabels);
applyAdminPmTypeLabels();

document.getElementById('btn-change-password-submit')?.addEventListener('click', async () => {
  const fb = document.getElementById('dash-pw-feedback');
  const btn = document.getElementById('btn-change-password-submit');
  const curEl = document.getElementById('dash-pw-current');
  const newEl = document.getElementById('dash-pw-new');
  const cfEl = document.getElementById('dash-pw-confirm');
  const currentPassword = String(curEl?.value || '');
  const newPassword = String(newEl?.value || '');
  const confirmPassword = String(cfEl?.value || '');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const msgMap = {
    en: { curReq: 'Please enter your current password.', short: 'New password must be at least 6 characters.', mismatch: 'New passwords do not match.', ok: 'Password updated successfully!' },
    kmr: { curReq: 'هیڤیدارین پاسوردێ کەڤن بنڤیسە.', short: 'پاسوردێ نوی دڤێت کێمتر ژ ٦ پیتان نەبیت.', mismatch: 'هەردوو پاسوردێن نوی وەک ئێک نینن.', ok: 'پاسورد ب سەرکەفتی هاتە گوهۆڕین!' },
    ckb: { curReq: 'تکایە وشەی نهێنی کۆن بنووسە.', short: 'وشەی نهێنی نوێ دەبێت لانیکەم ٦ پیت بێت.', mismatch: 'وشە نهێنییە نوێیەکان وەک یەک نین.', ok: 'وشەی نهێنی بە سەرکەوتوویی گۆڕدرا!' },
    ar: { curReq: 'يرجى إدخال كلمة المرور الحالية.', short: 'يجب أن تكون كلمة المرور الجديدة 6 أحرف على الأقل.', mismatch: 'كلمتا المرور الجديدتان غير متطابقتين.', ok: 'تم تحديث كلمة المرور بنجاح!' }
  };
  const m = msgMap[currentLang] || msgMap.en;
  if (!currentPassword) { showFb(m.curReq, false); return; }
  if (newPassword.length < 6) { showFb(m.short, false); return; }
  if (newPassword !== confirmPassword) { showFb(m.mismatch, false); return; }
  if (btn) btn.disabled = true;
  try {
    await changeOwnPassword({ currentPassword, newPassword });
    if (curEl) curEl.value = '';
    if (newEl) newEl.value = '';
    if (cfEl) cfEl.value = '';
    showFb(m.ok, true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'action', err?.message || 'Failed to update password.'), false);
  } finally {
    if (btn) btn.disabled = false;
  }
});

document.getElementById('btn-submit-deposit')?.addEventListener('click', submitDepositRequest);
document.getElementById('btn-submit-withdraw')?.addEventListener('click', submitWithdrawRequest);

// Image Upload Handlers (compressed data URLs for Firestore storage & preview)
document.getElementById('deposit-screenshot-file')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    state.depositScreenshotDataUrl = await fileToCompressedDataUrl(file, 800, 190000);
    renderUploadThumb('deposit-screenshot-preview', state.depositScreenshotDataUrl, 'Screenshot Ready (Tap to Preview)');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'upload'));
  }
});
document.getElementById('withdraw-qr-file')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    state.withdrawQrDataUrl = await fileToCompressedDataUrl(file, 640, 160000);
    renderUploadThumb('withdraw-qr-preview', state.withdrawQrDataUrl, 'QR Ready (Tap to Preview)');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'upload'));
  }
});
document.getElementById('admin-pm-logo-file')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    state.pmLogoDataUrl = await fileToCompressedDataUrl(file, 240, 80000);
    renderUploadThumb('admin-pm-logo-preview', state.pmLogoDataUrl, 'Logo Ready');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'upload'));
  }
});
document.getElementById('admin-pm-qr-file')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    state.pmQrDataUrl = await fileToCompressedDataUrl(file, 640, 160000);
    renderUploadThumb('admin-pm-qr-preview', state.pmQrDataUrl, 'QR Ready');
  } catch (err) {
    setBanner(formatFriendlyError(err, 'upload'));
  }
});

// Admin Bento Hub & Game Settings Navigation, Filters, Search, PM Manager, Telegram & Balance Modal
document.querySelectorAll('#tab-admin [data-admin-page]').forEach((card) => {
  card.addEventListener('click', () => switchAdminPage(card.dataset.adminPage));
});
document.getElementById('btn-admin-back-hub')?.addEventListener('click', () => switchAdminPage('hub'));

document.querySelectorAll('#admin-dep-status-filters [data-dep-status]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.adminDepStatusFilter = btn.dataset.depStatus;
    document.querySelectorAll('#admin-dep-status-filters .filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
    renderAdminWalletRequests();
  });
});
document.querySelectorAll('#admin-wd-status-filters [data-wd-status]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.adminWdStatusFilter = btn.dataset.wdStatus;
    document.querySelectorAll('#admin-wd-status-filters .filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
    renderAdminWalletRequests();
  });
});
document.getElementById('admin-users-search')?.addEventListener('input', (e) => {
  state.adminUserSearch = e.target.value || '';
  renderAdminUsers();
});
document.getElementById('admin-na-search')?.addEventListener('input', (e) => {
  state.adminNormalSearch = e.target.value || '';
  renderAdminNormalAdmins();
});
document.getElementById('btn-admin-create-na')?.addEventListener('click', createNormalAdminAccount);
document.getElementById('btn-close-na-bal')?.addEventListener('click', () => {
  document.getElementById('admin-normal-bal-modal')?.classList.add('hidden');
});
document.getElementById('admin-normal-bal-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'admin-normal-bal-modal') e.target.classList.add('hidden');
});
document.getElementById('btn-na-bal-add')?.addEventListener('click', () => adjustNormalAdminBalance('add'));
document.getElementById('btn-na-bal-reduce')?.addEventListener('click', () => adjustNormalAdminBalance('reduce'));
document.getElementById('btn-na-bal-set')?.addEventListener('click', () => adjustNormalAdminBalance('set'));

document.getElementById('btn-open-past-sets')?.addEventListener('click', () => {
  renderPastSetsModal();
  document.getElementById('past-sets-modal')?.classList.remove('hidden');
});
document.getElementById('btn-close-past-sets')?.addEventListener('click', () => {
  document.getElementById('past-sets-modal')?.classList.add('hidden');
});
document.getElementById('past-sets-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'past-sets-modal') e.target.classList.add('hidden');
});
document.querySelectorAll('#past-sets-filter-row [data-sets-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.pastSetsFilter = btn.dataset.setsFilter;
    document.querySelectorAll('#past-sets-filter-row .filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
    renderPastSetsModal();
  });
});

document.getElementById('btn-open-transactions')?.addEventListener('click', () => {
  refreshDashboardData();
  renderTransactionsModal();
  document.getElementById('transactions-modal')?.classList.remove('hidden');
});
document.getElementById('btn-close-transactions')?.addEventListener('click', () => {
  document.getElementById('transactions-modal')?.classList.add('hidden');
});
document.getElementById('transactions-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'transactions-modal') e.target.classList.add('hidden');
});
document.querySelectorAll('#transactions-filter-row [data-tx-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.txFilter = btn.dataset.txFilter;
    document.querySelectorAll('#transactions-filter-row .filter-pill').forEach((b) => b.classList.toggle('active', b === btn));
    renderTransactionsModal();
  });
});
document.getElementById('admin-bal-users-search')?.addEventListener('input', (e) => {
  state.adminBalSearch = e.target.value || '';
  renderAdminBalancePage();
});
document.getElementById('btn-admin-save-pm')?.addEventListener('click', saveAdminPaymentMethod);
document.getElementById('btn-admin-pm-reset')?.addEventListener('click', resetAdminPaymentMethodForm);
document.getElementById('btn-admin-create-user')?.addEventListener('click', createAdminUserDirectly);
document.getElementById('btn-admin-reset-all-balances')?.addEventListener('click', resetAllUsersBalanceToZero);
document.getElementById('btn-admin-save-tg')?.addEventListener('click', saveAdminTelegramSettings);
document.getElementById('btn-admin-test-tg')?.addEventListener('click', testAdminTelegramBot);
['admin-sc-enabled', 'admin-sc-preset', 'admin-sc-url', 'admin-sc-label', 'admin-sc-handle', 'admin-sc-logo-url'].forEach((id) => {
  const el = document.getElementById(id);
  if (!el) return;
  const evt = (id === 'admin-sc-enabled' || id === 'admin-sc-preset') ? 'change' : 'input';
  el.addEventListener(evt, () => {
    if (id === 'admin-sc-logo-url') state.scLogoDataUrl = '';
    renderAdminSupportChannelPreview();
  });
});
document.getElementById('admin-sc-logo-file')?.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    state.scLogoDataUrl = await fileToCompressedDataUrl(file, 220, 72000);
    const urlInput = document.getElementById('admin-sc-logo-url');
    if (urlInput) urlInput.value = '';
    renderAdminSupportChannelPreview();
  } catch (err) {
    const fb = document.getElementById('admin-sc-feedback');
    if (fb) {
      fb.textContent = formatFriendlyError(err, 'upload');
      fb.style.color = '#ff453a';
      fb.classList.remove('hidden');
    }
  }
});
document.getElementById('btn-admin-sc-clear-logo')?.addEventListener('click', () => {
  state.scLogoDataUrl = '';
  const urlInput = document.getElementById('admin-sc-logo-url');
  const fileInput = document.getElementById('admin-sc-logo-file');
  if (urlInput) urlInput.value = '';
  if (fileInput) fileInput.value = '';
  renderAdminSupportChannelPreview();
});
document.getElementById('btn-admin-sc-save')?.addEventListener('click', saveAdminSupportChannelSettings);
document.getElementById('admin-notif-target')?.addEventListener('change', (e) => {
  const isUser = e.target.value === 'USER';
  document.getElementById('admin-notif-user-wrap')?.classList.toggle('hidden', !isUser);
  if (isUser) renderAdminNotificationUserSelect();
});
document.getElementById('btn-admin-send-notif')?.addEventListener('click', sendAdminCustomNotification);

document.getElementById('btn-open-notifications')?.addEventListener('click', () => {
  if (!state.user) {
    openLoginForRedirect({ type: 'tab', tab: 'arena' });
    return;
  }
  if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
    Notification.requestPermission().catch(() => {});
  }
  renderUserNotificationsUi();
  document.getElementById('notifications-modal')?.classList.remove('hidden');
});
document.getElementById('btn-close-notifs')?.addEventListener('click', () => {
  document.getElementById('notifications-modal')?.classList.add('hidden');
});
document.getElementById('notifications-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'notifications-modal') e.target.classList.add('hidden');
});
document.getElementById('btn-mark-all-notifs-read')?.addEventListener('click', () => {
  const read = getIdSetFromStorage('read_notifs');
  const known = getIdSetFromStorage('known_notifs');
  let maxMs = Date.now();
  (state.notifications || []).forEach((n) => {
    if (n && n.id) {
      read.add(n.id);
      known.add(n.id);
      const ms = getNotifCreatedMs(n);
      if (ms > maxMs) maxMs = ms;
    }
  });
  saveIdSetToStorage('read_notifs', read);
  saveIdSetToStorage('known_notifs', known);
  saveNotifsReadAtMs(maxMs);
  renderUserNotificationsUi();
});
document.getElementById('btn-dismiss-live-notif')?.addEventListener('click', () => {
  document.getElementById('app-live-notif-toast')?.classList.add('hidden');
});

// Customer Support Chat Event Wiring
document.getElementById('btn-toggle-deposit-history')?.addEventListener('click', () => {
  state.depositHistoryExpanded = !state.depositHistoryExpanded;
  const listEl = document.getElementById('deposit-history-list');
  const btnEl = document.getElementById('btn-toggle-deposit-history');
  listEl?.classList.toggle('hidden', !state.depositHistoryExpanded);
  btnEl?.classList.toggle('expanded', state.depositHistoryExpanded);
  btnEl?.setAttribute('aria-expanded', state.depositHistoryExpanded ? 'true' : 'false');
});
document.getElementById('btn-toggle-withdraw-history')?.addEventListener('click', () => {
  state.withdrawHistoryExpanded = !state.withdrawHistoryExpanded;
  const listEl = document.getElementById('withdraw-history-list');
  const btnEl = document.getElementById('btn-toggle-withdraw-history');
  listEl?.classList.toggle('hidden', !state.withdrawHistoryExpanded);
  btnEl?.classList.toggle('expanded', state.withdrawHistoryExpanded);
  btnEl?.setAttribute('aria-expanded', state.withdrawHistoryExpanded ? 'true' : 'false');
});

function openSupportChatModal() {
  if (!state.user) {
    openLoginForRedirect({ type: 'drawer', action: 'support' });
    return;
  }
  setSupportError('');
  if (state.user) {
    loadUserSupportChat(state.user.uid).then(({ chat, messages }) => {
      state.supportChat = chat;
      state.supportMessages = messages;
      if (state.supportChat?.status === 'CLOSED') {
        clearUserSupportSessionLocal();
      }
      renderUserSupportUi();
      markSupportReadForUser();
    }).catch(() => {});
    if (typeof state.userSupportUnsub === 'function') state.userSupportUnsub();
    state.userSupportUnsub = subscribeSupportThread(
      state.user.uid,
      (msgs) => {
        state.supportMessages = msgs;
        renderUserSupportUi();
      },
      (updatedChat) => {
        state.supportChat = updatedChat;
        renderUserSupportUi();
      }
    );
  }
  if (state.supportChat?.status === 'CLOSED') {
    clearUserSupportSessionLocal();
  }
  renderUserSupportUi();
  document.getElementById('support-chat-modal')?.classList.remove('hidden');
  syncSupportFullscreenBodyLock();
  markSupportReadForUser();
}
document.getElementById('btn-open-support-chat')?.addEventListener('click', openSupportChatModal);
document.getElementById('btn-deposit-customer-support')?.addEventListener('click', openSupportChatModal);
document.getElementById('btn-withdraw-customer-support')?.addEventListener('click', openSupportChatModal);
document.getElementById('btn-close-support-chat')?.addEventListener('click', () => {
  document.getElementById('support-chat-modal')?.classList.add('hidden');
  if (typeof state.userSupportUnsub === 'function') {
    state.userSupportUnsub();
    state.userSupportUnsub = null;
  }
  if (state.supportChat?.status === 'CLOSED') {
    clearUserSupportSessionLocal();
    renderUserSupportUi();
  }
  syncSupportFullscreenBodyLock();
});
document.getElementById('btn-user-end-support')?.addEventListener('click', endUserSupportChat);
document.getElementById('btn-send-support-msg')?.addEventListener('click', () => sendUserSupportMessage());
document.getElementById('btn-support-attach')?.addEventListener('click', () => {
  document.getElementById('support-chat-file')?.click();
});
document.getElementById('support-chat-file')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleSupportFilePicked(file, false);
});
document.getElementById('btn-support-attach-clear')?.addEventListener('click', () => clearSupportAttachment(false));
document.getElementById('btn-toggle-support-size')?.addEventListener('click', () => {
  state.supportCompactDesktop = !state.supportCompactDesktop;
  document.getElementById('support-chat-modal')?.classList.toggle('is-compact', state.supportCompactDesktop);
});
document.getElementById('support-chat-input')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendUserSupportMessage();
  }
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncSupportVisualViewport);
}

document.querySelectorAll('#admin-support-tabs [data-support-tab]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.adminSupportTab = btn.dataset.supportTab === 'CLOSED' ? 'CLOSED' : 'OPEN';
    renderAdminSupportInbox();
  });
});
document.getElementById('admin-support-search')?.addEventListener('input', (e) => {
  state.adminSupportSearch = e.target.value || '';
  renderAdminSupportInbox();
});
document.getElementById('btn-admin-close-support-thread')?.addEventListener('click', () => {
  clearSupportAttachment(true);
  selectAdminSupportChat('');
});
document.getElementById('btn-admin-end-chat')?.addEventListener('click', endAdminSupportChat);
document.getElementById('btn-admin-send-support')?.addEventListener('click', sendAdminSupportReply);
document.getElementById('btn-admin-support-attach')?.addEventListener('click', () => {
  document.getElementById('admin-support-reply-file')?.click();
});
document.getElementById('admin-support-reply-file')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (file) handleSupportFilePicked(file, true);
});
document.getElementById('btn-admin-support-attach-clear')?.addEventListener('click', () => clearSupportAttachment(true));
document.getElementById('admin-support-reply-input')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendAdminSupportReply();
  }
});

document.getElementById('btn-close-admin-bal')?.addEventListener('click', () => {
  document.getElementById('admin-balance-modal')?.classList.add('hidden');
});
document.getElementById('btn-admin-bal-add')?.addEventListener('click', () => adjustAdminUserBalance(true));
document.getElementById('btn-admin-bal-reduce')?.addEventListener('click', () => adjustAdminUserBalance(false));

document.getElementById('btn-close-lightbox')?.addEventListener('click', () => {
  document.getElementById('image-lightbox-modal')?.classList.add('hidden');
});
document.getElementById('image-lightbox-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'image-lightbox-modal') e.target.classList.add('hidden');
});

document.getElementById('btn-toggle-active-sets')?.addEventListener('click', () => {
  state.activeSetsExpanded = !state.activeSetsExpanded;
  renderStudioAndActiveSets();
});

const STUDIO_QUALITY_KEY = 'novakeno_studio_quality';
function updateStudioQualityUi(mode, resolved) {
  const badge = document.getElementById('studio-quality-badge');
  if (badge) {
    badge.textContent = mode === 'auto'
      ? String(resolved || 'auto').toUpperCase()
      : (mode === 'off' ? 'OFF' : String(mode).toUpperCase());
  }
  document.querySelectorAll('.studio-quality-option').forEach((opt) => {
    opt.classList.toggle('active', opt.dataset.quality === mode);
  });
}
function applyStudioQuality(mode) {
  if (!studioRenderer) return;
  const info = studioRenderer.setQuality(mode);
  try { localStorage.setItem(STUDIO_QUALITY_KEY, info.mode); } catch (_) {}
  updateStudioQualityUi(info.mode, info.resolved);
}
const qualityBtn = document.getElementById('btn-toggle-quality');
const qualityMenu = document.getElementById('studio-quality-menu');
qualityBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  const willOpen = qualityMenu?.classList.contains('hidden');
  qualityMenu?.classList.toggle('hidden', !willOpen);
  qualityBtn.setAttribute('aria-expanded', String(Boolean(willOpen)));
  if (studioRenderer) {
    const info = studioRenderer.getQualityInfo();
    updateStudioQualityUi(info.mode, info.resolved);
  }
});
document.querySelectorAll('.studio-quality-option').forEach((opt) => {
  opt.addEventListener('click', (e) => {
    e.stopPropagation();
    const q = opt.dataset.quality || 'auto';
    applyStudioQuality(q);
    qualityMenu?.classList.add('hidden');
    qualityBtn?.setAttribute('aria-expanded', 'false');
  });
});
document.addEventListener('click', () => {
  qualityMenu?.classList.add('hidden');
  qualityBtn?.setAttribute('aria-expanded', 'false');
});
try {
  const savedQuality = localStorage.getItem(STUDIO_QUALITY_KEY) || 'auto';
  window.setTimeout(() => {
    if (studioRenderer) applyStudioQuality(savedQuality);
  }, 150);
} catch (_) {}

document.getElementById('btn-toggle-zoom')?.addEventListener('click', () => {
  state.zoomCam = !state.zoomCam;
  updateStudioDockUi();
  renderStudioAndActiveSets();
});
document.getElementById('btn-toggle-fullscreen')?.addEventListener('click', () => {
  toggleStudioFullscreen();
});
const onNativeFsChange = () => {
  const isNativeFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
  if (!isNativeFs && state.studioFullscreen) {
    setStudioFullscreenState(false);
  }
};
document.addEventListener('fullscreenchange', onNativeFsChange);
document.addEventListener('webkitfullscreenchange', onNativeFsChange);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && state.studioFullscreen) {
    setStudioFullscreenState(false);
  }
});

// Edit Display Name Modal Wiring (matches Android Dashboard)
const openEditNameModal = () => {
  const inp = document.getElementById('edit-name-input');
  const fb = document.getElementById('edit-name-feedback');
  if (inp) inp.value = state.profile?.displayName || state.user?.displayName || '';
  if (fb) { fb.textContent = ''; fb.className = 'promo-feedback hidden'; }
  document.getElementById('edit-name-modal')?.classList.remove('hidden');
  inp?.focus();
};
const closeEditNameModal = () => {
  document.getElementById('edit-name-modal')?.classList.add('hidden');
};
document.getElementById('btn-edit-profile-name')?.addEventListener('click', openEditNameModal);
document.getElementById('btn-close-edit-name')?.addEventListener('click', closeEditNameModal);
document.getElementById('edit-name-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'edit-name-modal') closeEditNameModal();
});
document.getElementById('btn-save-edit-name')?.addEventListener('click', async () => {
  if (!state.user) return;
  const tr = I18N[currentLang] || I18N.en;
  const inp = document.getElementById('edit-name-input');
  const fb = document.getElementById('edit-name-feedback');
  const btn = document.getElementById('btn-save-edit-name');
  const nextName = (inp?.value || '').trim().slice(0, 40);
  if (!nextName) {
    if (fb) {
      fb.textContent = tr.nameEmptyErr || 'Please enter a valid name.';
      fb.className = 'promo-feedback error';
    }
    return;
  }
  if (btn) {
    btn.disabled = true;
    btn.textContent = tr.savingNameBtn || 'Saving…';
  }
  try {
    await updateOwnProfileFields(state.user.uid, { displayName: nextName });
    if (state.profile) state.profile.displayName = nextName;
    const nameEl = document.getElementById('dash-name');
    if (nameEl) nameEl.textContent = nextName;
    setBanner(tr.nameSavedMsg || 'Display name updated!');
    closeEditNameModal();
  } catch (err) {
    if (fb) {
      fb.textContent = formatFriendlyError(err, 'save');
      fb.className = 'promo-feedback error';
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = tr.saveNameBtn || 'Save';
    }
  }
});
document.getElementById('dot-balls')?.addEventListener('click', () => {
  state.showTop3 = false;
  document.getElementById('twenty-ball-box')?.classList.remove('hidden');
  document.getElementById('top3-wins-box')?.classList.add('hidden');
});
document.getElementById('dot-top3')?.addEventListener('click', () => {
  state.showTop3 = true;
  document.getElementById('twenty-ball-box')?.classList.add('hidden');
  document.getElementById('top3-wins-box')?.classList.remove('hidden');
});

document.getElementById('bet-type-select')?.addEventListener('change', (e) => { state.betType = e.target.value; });
document.getElementById('random-count-select')?.addEventListener('change', (e) => {
  state.randomCount = Number(e.target.value);
  document.getElementById('badge-random-count').textContent = String(state.randomCount);
});
document.getElementById('btn-quick-random')?.addEventListener('click', () => {
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  state.selectedNumbers = new Set();
  for (let i = 0; i < state.randomCount; i++) {
    state.selectedNumbers.add(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-quick-perimeter')?.addEventListener('click', () => {
  const border = Array.from({ length: 80 }, (_, i) => i + 1).filter((n) => {
    const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10;
    return r === 0 || r === 7 || c === 0 || c === 9;
  });
  state.selectedNumbers = new Set(border.sort(() => Math.random() - 0.5).slice(0, state.randomCount));
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-quick-center')?.addEventListener('click', () => {
  const center = Array.from({ length: 80 }, (_, i) => i + 1).filter((n) => {
    const r = Math.floor((n - 1) / 10); const c = (n - 1) % 10;
    return r >= 2 && r <= 5 && c >= 2 && c <= 7;
  });
  state.selectedNumbers = new Set(center.sort(() => Math.random() - 0.5).slice(0, state.randomCount));
  renderKenoGrid();
  renderBetSlipControls();
});
document.getElementById('btn-clear-board')?.addEventListener('click', () => {
  state.selectedNumbers.clear();
  renderKenoGrid();
  renderBetSlipControls();
});

document.getElementById('btn-confirm-set')?.addEventListener('click', () => {
  const tr = I18N[currentLang] || I18N.en;
  if (state.selectedNumbers.size === 0) { setBanner(tr.errSelectRange); return; }
  const picks = Array.from(state.selectedNumbers).sort((a, b) => a - b);
  const draft = {
    id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`),
    selectedNumbers: picks,
    betType: state.betType,
    stake: state.stake,
    maxMultiplier: maxMultiplierFor(picks.length, state.betType, state.config.happyHourMultiplier)
  };
  if (state.oneClickBet) {
    placeDrafts([draft]);
    return;
  }
  state.stagedDrafts.push(draft);
  setSlipError(null);
  document.getElementById('bet-slip-modal')?.classList.remove('hidden');
  renderBetSlipControls();
});

document.getElementById('btn-open-slip-chip')?.addEventListener('click', () => {
  setSlipError(null);
  document.getElementById('bet-slip-modal')?.classList.remove('hidden');
});
document.getElementById('btn-close-slip')?.addEventListener('click', () => document.getElementById('bet-slip-modal')?.classList.add('hidden'));
document.getElementById('toggle-one-click')?.addEventListener('change', (e) => { state.oneClickBet = e.target.checked; renderBetSlipControls(); });
document.getElementById('btn-add-another-set')?.addEventListener('click', () => {
  const count = Math.max(1, Math.min(10, Number(state.randomCount) || 5));
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  const picks = [];
  for (let i = 0; i < count; i++) {
    picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  picks.sort((a, b) => a - b);
  const draft = {
    id: (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}_${Math.random()}`),
    selectedNumbers: picks,
    betType: state.betType,
    stake: state.stake,
    maxMultiplier: maxMultiplierFor(picks.length, state.betType, state.config.happyHourMultiplier)
  };
  if (state.oneClickBet) {
    placeDrafts([draft]);
    return;
  }
  state.stagedDrafts.push(draft);
  setSlipError(null);
  document.getElementById('bet-slip-modal')?.classList.remove('hidden');
  renderBetSlipControls();
});
function applyStakeValue(nextVal, syncInput = true) {
  const cfg = getCfg();
  const bal = Number(state.profile?.balance || 0);
  const maxAllowed = bal >= cfg.minStake ? Math.min(cfg.maxStake, bal) : cfg.maxStake;
  const clamped = Math.max(cfg.minStake, Math.min(maxAllowed, Math.round(Number(nextVal) || cfg.minStake)));
  state.stake = clamped;
  state.stagedDrafts.forEach((d) => { d.stake = clamped; });
  const input = document.getElementById('slip-stake-input');
  if (syncInput && input) input.value = formatNumConfig(clamped);
  renderBetSlipControls();
}

const stakeNumericInput = document.getElementById('slip-stake-input');
stakeNumericInput?.addEventListener('input', (e) => {
  const digits = String(e.target.value || '').replace(/\D+/g, '');
  if (!digits) {
    e.target.value = '';
    return;
  }
  const num = Number(digits);
  const cfg = getCfg();
  const capped = Math.min(cfg.maxStake, num);
  e.target.value = formatNumConfig(capped);
  state.stake = capped;
  state.stagedDrafts.forEach((d) => { d.stake = capped; });
  renderBetSlipControls();
});
stakeNumericInput?.addEventListener('blur', () => {
  applyStakeValue(state.stake, true);
});

document.getElementById('btn-stake-minus')?.addEventListener('click', () => {
  applyStakeValue(state.stake - 1000, true);
});
document.getElementById('btn-stake-plus')?.addEventListener('click', () => {
  applyStakeValue(state.stake + 1000, true);
});
document.querySelectorAll('[data-set-stake]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyStakeValue(Number(btn.dataset.setStake), true);
  });
});
document.getElementById('btn-place-all-bets')?.addEventListener('click', () => placeDrafts(state.stagedDrafts));

document.querySelectorAll('[data-outcome]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-outcome]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.outcomeTab = btn.dataset.outcome;
    renderOutcomeSection();
  });
});
document.querySelectorAll('[data-history]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-history]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.historyTab = btn.dataset.history;
    renderHistorySection();
  });
});

document.getElementById('btn-sign-out')?.addEventListener('click', () => performAppSignOut());
document.getElementById('btn-open-promo')?.addEventListener('click', () => {
  if (!state.user) { openLoginForRedirect({ type: 'drawer', action: 'promo' }); return; }
  document.getElementById('promo-modal')?.classList.remove('hidden');
});
document.getElementById('btn-dash-promo')?.addEventListener('click', () => {
  if (!state.user) { openLoginForRedirect({ type: 'drawer', action: 'promo' }); return; }
  document.getElementById('promo-modal')?.classList.remove('hidden');
});
document.getElementById('btn-close-promo')?.addEventListener('click', () => document.getElementById('promo-modal')?.classList.add('hidden'));
document.getElementById('btn-redeem-promo')?.addEventListener('click', async () => {
  const tr = I18N[currentLang] || I18N.en;
  const code = document.getElementById('promo-code-input').value.trim().toUpperCase();
  const fb = document.getElementById('promo-feedback');
  fb.classList.remove('hidden');
  try {
    const reward = await redeemPromoInternal(state.user.uid, code);
    fb.textContent = `+${formatIqd(reward)} ${tr.creditedSuffix}`;
    fb.style.color = '#30d158';
  } catch (e) {
    fb.textContent = formatFriendlyError(e, 'action', tr.redeemFailed);
    fb.style.color = '#ff453a';
  }
});

function renderAdminRtpPreview(table) {
  const el = document.getElementById('cfg-rtp-preview');
  if (!el) return;
  try {
    const rtps = calculateAllRtps(table);
    el.textContent = 'Exact RTP per pick count:\n' + Array.from({ length: 10 }, (_, i) => i + 1)
      .map((n) => `${n}p:${(rtps[n] * 100).toFixed(2)}%`)
      .join('  ');
  } catch (_) {
    el.textContent = 'Invalid payout table JSON';
  }
}

function updateRtpReadoutUi(rawRtp) {
  const tr2 = typeof getStage2Copy === 'function' ? getStage2Copy(currentLang) : null;
  const num = Number(rawRtp);
  const clamped = Number.isFinite(num) ? Math.max(0, Math.min(1, num)) : 0.75;
  const pct = Math.round(clamped * 200) / 2; // exact 0.5% steps
  const housePct = Math.round((100 - pct) * 10) / 10;
  const fmtPct = (v) => `${Number(v.toFixed(1))}%`;
  const pEl = document.getElementById('cfg-player-rtp-readout');
  const hEl = document.getElementById('cfg-house-edge-readout');
  const sEl = document.getElementById('cfg-rtp-slider');
  const warnEl = document.getElementById('cfg-rtp-warning');
  if (pEl) pEl.textContent = tr2 ? tr2.playersRtp(fmtPct(pct)) : `Players RTP: ${fmtPct(pct)}`;
  if (hEl) hEl.textContent = tr2 ? tr2.houseProfitPct(fmtPct(housePct)) : `House Profit: ${fmtPct(housePct)}`;
  if (sEl && document.activeElement !== sEl) sEl.value = String(pct);
  if (warnEl) {
    const outOfRange = !Number.isFinite(num) || num < 0 || num > 1;
    const isLow = Number.isFinite(num) && num >= 0 && num < 0.5;
    if (outOfRange) {
      warnEl.textContent = tr2 ? tr2.warnRange : 'Target RTP must be between 0% and 100%.';
      warnEl.classList.remove('hidden');
      warnEl.classList.add('danger');
    } else if (isLow) {
      warnEl.textContent = tr2 ? tr2.warnLow : 'Warning: Target RTP below 50% lowers player payouts sharply.';
      warnEl.classList.remove('hidden', 'danger');
    } else {
      warnEl.classList.add('hidden');
      warnEl.classList.remove('danger');
    }
  }
}

function populateAdminConfigInputs() {
  const c = getCfg();
  const setVal = (id, v) => { const el = document.getElementById(id); if (el && document.activeElement !== el) el.value = v; };
  setVal('admin-duration-range', String(c.roundDurationSeconds));
  const dv = document.getElementById('admin-dur-val');
  if (dv) dv.textContent = `${c.roundDurationSeconds}s`;
  setVal('admin-boost-select', String(c.happyHourMultiplier));
  setVal('cfg-min-stake', formatNumConfig(c.minStake));
  setVal('cfg-max-stake', formatNumConfig(c.maxStake));
  setVal('cfg-max-bets-round', String(c.maxBetsPerUserPerRound));
  setVal('cfg-max-stake-round', formatNumConfig(c.maxStakePerUserPerRound));
  setVal('cfg-max-payout-user', formatNumConfig(c.maxPayoutPerUserPerRound));
  setVal('cfg-max-payout-round', formatNumConfig(c.maxPayoutPerRound));
  const pct = Math.round(Math.max(0, Math.min(1, Number(c.targetRtp ?? 0.75))) * 200) / 2;
  setVal('cfg-target-rtp', String(pct));
  updateRtpReadoutUi(pct / 100);
  setVal('cfg-ball-reveal', String(c.ballRevealSeconds));
  setVal('cfg-min-deposit', formatNumConfig(c.minDepositIqd));
  setVal('cfg-min-withdraw', formatNumConfig(c.minWithdrawIqd));
  setVal('cfg-max-wallet', formatNumConfig(c.maxWalletIqd));
  setVal('cfg-contact-email', String(c.contactEmail));
  setVal('cfg-payout-json', JSON.stringify(c.payoutTable, null, 2));
  if (typeof rtpJsonManuallyEdited !== 'undefined') rtpJsonManuallyEdited = false;
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  setChk('cfg-maint-full', c.maintenanceMode);
  setChk('cfg-maint-deposit', c.depositMaintenance);
  setChk('cfg-maint-withdraw', c.withdrawMaintenance);
  setChk('cfg-maint-keno', c.kenoMaintenance);
  setVal('cfg-maint-note', String(c.maintenanceNote || ''));
  renderAdminRtpPreview(c.payoutTable);
}

// Maintenance overlay & Pro Admin quick controls
document.querySelectorAll('[data-maint-lang]').forEach((btn) => {
  btn.addEventListener('click', () => {
    applyLanguage(btn.dataset.maintLang);
  });
});
document.getElementById('btn-maint-admin-signin')?.addEventListener('click', () => {
  handleGoogleLogin(false);
});
document.getElementById('btn-maint-signout')?.addEventListener('click', () => {
  performAppSignOut();
});
document.getElementById('btn-pro-maint-turn-off')?.addEventListener('click', () => {
  saveMaintenanceSettings({
    maintenanceMode: false,
    depositMaintenance: false,
    withdrawMaintenance: false,
    kenoMaintenance: false,
    maintenanceNote: getCfg().maintenanceNote || ''
  });
});
document.getElementById('btn-admin-save-maint')?.addEventListener('click', () => {
  saveMaintenanceSettings({
    maintenanceMode: Boolean(document.getElementById('cfg-maint-full')?.checked),
    depositMaintenance: Boolean(document.getElementById('cfg-maint-deposit')?.checked),
    withdrawMaintenance: Boolean(document.getElementById('cfg-maint-withdraw')?.checked),
    kenoMaintenance: Boolean(document.getElementById('cfg-maint-keno')?.checked),
    maintenanceNote: document.getElementById('cfg-maint-note')?.value || ''
  });
});

// Admin save settings & create promo (aligned 1:1 with firestore.rules -> /game_config/live_settings)
const durRange = document.getElementById('admin-duration-range');
durRange?.addEventListener('input', () => { document.getElementById('admin-dur-val').textContent = `${durRange.value}s`; });
document.getElementById('cfg-payout-json')?.addEventListener('input', (e) => {
  rtpJsonManuallyEdited = true;
  try {
    renderAdminRtpPreview(JSON.parse(e.target.value));
  } catch (_) {
    const el = document.getElementById('cfg-rtp-preview');
    if (el) el.textContent = 'Invalid JSON syntax';
  }
});
document.getElementById('cfg-rtp-slider')?.addEventListener('input', (e) => {
  const rawPct = Number(e.target.value);
  const pct = Number.isFinite(rawPct) ? Math.max(0, Math.min(100, Math.round(rawPct * 2) / 2)) : 75;
  const inp = document.getElementById('cfg-target-rtp');
  if (inp) inp.value = String(pct);
  updateRtpReadoutUi(pct / 100);
});
document.getElementById('cfg-target-rtp')?.addEventListener('input', (e) => {
  const rawStr = String(e.target.value || '').trim();
  if (!rawStr) {
    updateRtpReadoutUi(NaN);
    return;
  }
  const pct = Number(rawStr);
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
    updateRtpReadoutUi(pct / 100);
    return;
  }
  const snapped = Math.round(pct * 2) / 2;
  const slider = document.getElementById('cfg-rtp-slider');
  if (slider) slider.value = String(snapped);
  updateRtpReadoutUi(pct / 100);
});
document.getElementById('btn-scale-payout-rtp')?.addEventListener('click', () => {
  const rawPct = Number(document.getElementById('cfg-target-rtp')?.value);
  if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 100) {
    setBanner(getStage2Copy(currentLang).warnRange);
    return;
  }
  const pct = Math.round(rawPct * 2) / 2;
  const rtp = Number((pct / 100).toFixed(3));
  const scaled = scalePayoutTableToRtp(rtp, DEFAULT_GAME_CONFIG.payoutTable);
  const jsonEl = document.getElementById('cfg-payout-json');
  if (jsonEl) jsonEl.value = JSON.stringify(scaled, null, 2);
  rtpJsonManuallyEdited = false;
  renderAdminRtpPreview(scaled);
  updateRtpReadoutUi(rtp);
  const housePct = Math.round((100 - pct) * 10) / 10;
  setBanner(getStage2Copy(currentLang).scaledBanner(`${pct}%`, `${housePct}%`));
});

document.getElementById('btn-admin-save-config')?.addEventListener('click', async () => {
  const tr = I18N[currentLang] || I18N.en;
  const tr2 = getStage2Copy(currentLang);
  try {
    const rawPct = Number(document.getElementById('cfg-target-rtp')?.value);
    if (!Number.isFinite(rawPct) || rawPct < 0 || rawPct > 100) {
      setBanner(tr2.warnRange);
      return;
    }
    const nextPct = Math.round(rawPct * 2) / 2;
    const nextRtp = Number((nextPct / 100).toFixed(3));
    const prevRtp = Number(getCfg().targetRtp ?? 0.75);
    const rtpChanged = Math.abs(nextRtp - prevRtp) > 0.0004;

    let parsedTable = getCfg().payoutTable;
    const jsonEl = document.getElementById('cfg-payout-json');
    if (jsonEl && jsonEl.value.trim()) {
      parsedTable = JSON.parse(jsonEl.value);
    }
    // Keep payout table synchronized with Target RTP when Admin changes Target RTP without hand-editing JSON
    if (rtpChanged && !rtpJsonManuallyEdited) {
      parsedTable = scalePayoutTableToRtp(nextRtp, DEFAULT_GAME_CONFIG.payoutTable);
      if (jsonEl) jsonEl.value = JSON.stringify(parsedTable, null, 2);
    }

    const rtpNote = String(document.getElementById('cfg-rtp-note')?.value || '').trim().slice(0, 240);
    if (rtpChanged && state.isProAdmin) {
      try {
        await adminSetTargetRtpRpc(nextRtp, rtpNote);
      } catch (rpcErr) {
        const msg = String(rpcErr?.message || '');
        if (/FORBIDDEN/i.test(msg)) throw rpcErr;
        // Fallback smoothly if SQL #9 hasn't been run yet; saveGameConfigRow will still save target_rtp.
        console.warn('admin_set_target_rtp RPC fallback:', msg);
      }
    }

    const nextCfg = normalizeGameConfig({
      ...getCfg(),
      roundDurationSeconds: Number(durRange?.value || 180),
      happyHourMultiplier: clampBoost(document.getElementById('admin-boost-select')?.value || 1),
      maintenanceMode: Boolean(document.getElementById('cfg-maint-full')?.checked ?? getCfg().maintenanceMode),
      depositMaintenance: Boolean(document.getElementById('cfg-maint-deposit')?.checked ?? getCfg().depositMaintenance),
      withdrawMaintenance: Boolean(document.getElementById('cfg-maint-withdraw')?.checked ?? getCfg().withdrawMaintenance),
      kenoMaintenance: Boolean(document.getElementById('cfg-maint-keno')?.checked ?? getCfg().kenoMaintenance),
      maintenanceNote: String(document.getElementById('cfg-maint-note')?.value ?? getCfg().maintenanceNote ?? '').trim(),
      minStake: parseIqdInput(document.getElementById('cfg-min-stake')?.value),
      maxStake: parseIqdInput(document.getElementById('cfg-max-stake')?.value),
      maxBetsPerUserPerRound: Number(document.getElementById('cfg-max-bets-round')?.value),
      maxStakePerUserPerRound: parseIqdInput(document.getElementById('cfg-max-stake-round')?.value),
      maxPayoutPerUserPerRound: parseIqdInput(document.getElementById('cfg-max-payout-user')?.value),
      maxPayoutPerRound: parseIqdInput(document.getElementById('cfg-max-payout-round')?.value),
      targetRtp: nextRtp,
      ballRevealSeconds: Number(document.getElementById('cfg-ball-reveal')?.value),
      minDepositIqd: parseIqdInput(document.getElementById('cfg-min-deposit')?.value),
      minWithdrawIqd: parseIqdInput(document.getElementById('cfg-min-withdraw')?.value),
      maxWalletIqd: parseIqdInput(document.getElementById('cfg-max-wallet')?.value),
      contactEmail: String(document.getElementById('cfg-contact-email')?.value || 'support@novvabet.com').trim(),
      payoutTable: parsedTable
    });
    await saveGameConfigRow({
      ...nextCfg,
      autoDrawEnabled: true,
      termsUpdatedDate: new Date().toISOString().slice(0, 10)
    }, state.user.uid);
    state.config = nextCfg;
    rtpJsonManuallyEdited = false;
    const noteEl = document.getElementById('cfg-rtp-note');
    if (noteEl && rtpChanged) noteEl.value = '';
    populateAdminConfigInputs();
    renderAll();
    setBanner(rtpChanged ? tr2.savedNextRound(`${nextPct}%`) : tr.msgAdminSaved);
    if (typeof refreshAdminRtpSection === 'function') {
      await refreshAdminRtpSection();
    }
  } catch (err) {
    setBanner(formatFriendlyError(err, 'save'));
  }
});
document.getElementById('btn-admin-create-promo')?.addEventListener('click', async () => {
  const tr = I18N[currentLang] || I18N.en;
  const code = document.getElementById('admin-promo-code').value.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const reward = Math.max(1000, Math.min(5000000, parseIqdInput(document.getElementById('admin-promo-reward').value) || 5000));
  if (code.length < 3) return;
  try {
    await createPromoCodeRow({
      code,
      rewardCoins: reward,
      maxUses: 100,
      createdByUid: state.user.uid
    });
    setBanner(tr.msgPromoPublished(code, formatIqd(reward)));
  } catch (err) {
    setBanner(formatFriendlyError(err, 'action'));
  }
});

// --- PWA INSTALL 5-SECOND TEMPORARY AD BANNER (SHOWS ONLY ON OPEN / SIGN-IN) ---
let deferredInstallPrompt = null;
let installAdTimerId = null;

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => reg?.update?.().catch(() => {}))
      .catch(() => {});
  });
}

function hideInstallAdBanner() {
  if (installAdTimerId) {
    clearTimeout(installAdTimerId);
    installAdTimerId = null;
  }
  document.getElementById('install-toast-ad')?.classList.add('hidden');
  document.getElementById('install-toast-bar')?.classList.remove('running');
}

function showInstallAdBanner() {
  const isStandalone = window.matchMedia?.('(display-mode: standalone)')?.matches || window.navigator.standalone === true;
  if (isStandalone) return;
  const toast = document.getElementById('install-toast-ad');
  const bar = document.getElementById('install-toast-bar');
  if (!toast) return;
  if (installAdTimerId) clearTimeout(installAdTimerId);
  if (bar) {
    bar.classList.remove('running');
    void bar.offsetWidth;
    bar.classList.add('running');
  }
  toast.classList.remove('hidden');
  installAdTimerId = setTimeout(() => hideInstallAdBanner(), 5000);
}

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  deferredInstallPrompt = e;
  document.getElementById('btn-trigger-pwa-install')?.classList.remove('hidden');
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  hideInstallAdBanner();
  document.getElementById('btn-trigger-pwa-install')?.classList.add('hidden');
  document.getElementById('install-app-modal')?.classList.add('hidden');
});

function openInstallAppModal() {
  const modal = document.getElementById('install-app-modal');
  const triggerBtn = document.getElementById('btn-trigger-pwa-install');
  if (triggerBtn) triggerBtn.classList.toggle('hidden', !deferredInstallPrompt);
  modal?.classList.remove('hidden');
}

document.getElementById('btn-install-toast-open')?.addEventListener('click', async () => {
  hideInstallAdBanner();
  if (deferredInstallPrompt) {
    try {
      deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        deferredInstallPrompt = null;
        return;
      }
    } catch (_) {}
  }
  openInstallAppModal();
});

document.getElementById('btn-dismiss-install-toast')?.addEventListener('click', hideInstallAdBanner);

document.getElementById('btn-trigger-pwa-install')?.addEventListener('click', async () => {
  if (!deferredInstallPrompt) return;
  try {
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
  } catch (_) {}
  deferredInstallPrompt = null;
  document.getElementById('install-app-modal')?.classList.add('hidden');
});

document.getElementById('btn-close-install-modal')?.addEventListener('click', () => {
  document.getElementById('install-app-modal')?.classList.add('hidden');
});
document.getElementById('btn-done-install-modal')?.addEventListener('click', () => {
  document.getElementById('install-app-modal')?.classList.add('hidden');
});
document.getElementById('install-app-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'install-app-modal') e.target.classList.add('hidden');
});

// Show 5s install prompt once on initial website open
showInstallAdBanner();

// ============================================================================
// STAGE 1: Side Drawer Menu, Full-Screen Change Password Page,
//          Full-Screen Transactions Page + Glass Calendar Popup (4 Languages)
// ============================================================================

function getStage1Copy(lang) {
  const dict = {
    en: {
      menuLabel: 'Menu',
      closeMenu: 'Close menu',
      profile: 'Profile',
      changePw: 'Change Password',
      transactions: 'Transactions',
      pastSets: 'View Past Sets',
      support: 'Customer Support',
      language: 'Language',
      appearance: 'Appearance',
      terms: 'Terms of Use',
      privacy: 'Privacy Policy',
      logout: 'Logout',
      loginSignup: 'Login / Sign up',
      loginNav: 'Login',
      rules: 'Rules',
      loginToPlaceBet: 'Log in to place your bet',
      backToLiveKeno: 'Live Keno',
      logoutTitle: 'Logout',
      logoutCopy: 'Are you sure you want to log out of your account?',
      cancel: 'Cancel',
      back: 'Back',
      cpSub: 'Enter your current password and choose a new password (min 6 characters).',
      cpCurrent: 'Current Password',
      cpNew: 'New Password',
      cpConfirm: 'Confirm New Password',
      cpBtn: 'Update Password',
      cpCurReq: 'Please enter your current password.',
      cpShort: 'New password must be at least 6 characters.',
      cpMismatch: 'New passwords do not match.',
      cpWrongCurrent: 'Current password is incorrect.',
      cpOk: 'Password updated successfully!',
      cpFail: 'Could not update password. Please try again.',
      cpGoogleBlocked: 'Password change is only available for email/password accounts.',
      strWeak: 'Weak',
      strFair: 'Fair',
      strGood: 'Good',
      strStrong: 'Strong',
      txTitle: 'Transactions',
      txDeposit: 'Deposit',
      txWithdraw: 'Withdrawal',
      txTotalDep: 'Total Deposited',
      txTotalWd: 'Total Withdrawn',
      txApproved: 'Approved',
      txCountLbl: 'Transactions',
      txToday: 'Today',
      txWeek: 'This week',
      txMonth: 'This month',
      txCustom: 'Custom',
      txStartDate: 'Start Date',
      txEndDate: 'End Date',
      txFilter: 'Filter Results',
      txSearchPh: 'Search query',
      txClear: 'Clear',
      txColTime: 'Time',
      txColId: 'Payment ID',
      txColMethod: 'Method',
      txColStatus: 'Status',
      txColAmount: 'Amount',
      txEmpty: 'No matching records',
      txLoading: 'Loading...',
      txError: 'Could not load transactions.',
      txRecords: (n) => `${n} ${n === 1 ? 'record' : 'records'}`,
      calReset: 'Reset',
      months: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
      weekdays: ['SAT', 'SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI']
    },
    kmr: {
      menuLabel: 'مێنیو',
      closeMenu: 'گرتنا مێنیوێ',
      profile: 'پرۆفایل',
      changePw: 'گوهۆڕینا پاسوردێ',
      transactions: 'مامەلە و هەژمار',
      pastSets: 'سێتێن بەرێ ببینە',
      support: 'پشتگیری و سەپۆرت',
      language: 'زمان',
      appearance: 'ڕۆناهی / تاری',
      terms: 'مەرجێن بکارئینانێ',
      privacy: 'سیاسەتا نهێنیپارێزیێ',
      logout: 'دەرکەتن',
      loginSignup: 'چوونا ژوور / تۆمارکرن',
      loginNav: 'چوونا ژوور',
      rules: 'یاسایێن یاریێ',
      loginToPlaceBet: 'بچۆ ژوور بۆ دانانا گرەوێ خۆ',
      backToLiveKeno: 'کینۆیا لایڤ',
      logoutTitle: 'دەرکەتن',
      logoutCopy: 'تۆ پشتڕاستی کو تە دڤێت ژ ئەکاونتێ خو دەرکەڤی؟',
      cancel: 'هەلوەشاندن',
      back: 'زڤڕین',
      cpSub: 'پاسوردێ کەڤن و دوو جار پاسوردێ نوی بنڤیسە (کێمتر ژ ٦ پیتان نەبیت).',
      cpCurrent: 'پاسوردێ کەڤن',
      cpNew: 'پاسوردێ نوی',
      cpConfirm: 'دوپاتکرنا پاسوردێ نوی',
      cpBtn: 'گوهۆڕینا پاسوردێ',
      cpCurReq: 'هیڤیدارین پاسوردێ کەڤن بنڤیسە.',
      cpShort: 'پاسوردێ نوی دڤێت کێمتر ژ ٦ پیتان نەبیت.',
      cpMismatch: 'هەردوو پاسوردێن نوی وەک ئێک نینن.',
      cpWrongCurrent: 'پاسوردێ کەڤن خەلەتە.',
      cpOk: 'پاسورد ب سەرکەفتی هاتە گوهۆڕین!',
      cpFail: 'گوهۆڕینا پاسوردێ سەرنەکەفت. دوبارە هەوڵ بدە.',
      cpGoogleBlocked: 'گوهۆڕینا پاسوردێ بتنێ بۆ ئەکاونتێن ئیمێل و پاسوردە.',
      strWeak: 'لاواز',
      strFair: 'ناڤنجی',
      strGood: 'باش',
      strStrong: 'بهێز',
      txTitle: 'مامەلە و هەژمار',
      txDeposit: 'پارەدانان',
      txWithdraw: 'ڕاکێشان',
      txTotalDep: 'کۆمێ پارەدانانێ',
      txTotalWd: 'کۆمێ ڕاکێشانێ',
      txApproved: 'پەسەندکری',
      txCountLbl: 'ژمارا مامەلان',
      txToday: 'ئەڤرۆ',
      txWeek: 'ئەڤ حەفتیە',
      txMonth: 'ئەڤ هەیڤە',
      txCustom: 'دیارکری',
      txStartDate: 'ژ بەرواری',
      txEndDate: 'هەتا بەرواری',
      txFilter: 'گەڕیان و فلتەر',
      txSearchPh: 'لێگەڕیان...',
      txClear: 'پاقژکرن',
      txColTime: 'دەم',
      txColId: 'ناسناما پارەدانێ',
      txColMethod: 'شێواز',
      txColStatus: 'بارودۆخ',
      txColAmount: 'بڕ',
      txEmpty: 'هیچ تۆمارەک نینە',
      txLoading: 'دهێتە بارکرن...',
      txError: 'نەهاتنە بارکرن. دوبارە هەوڵ بدە.',
      txRecords: (n) => `${n} تۆمار`,
      calReset: 'ژ نویڤە',
      months: ['کانوونا دووێ', 'شوبات', 'ئادار', 'نیسان', 'گولان', 'حوزەیران', 'تیرمەه', 'تەباخ', 'ئەیلول', 'چریا ئێکێ', 'چریا دووێ', 'کانوونا ئێکێ'],
      weekdays: ['ش', 'ئ', 'د', 'س', 'چ', 'پ', 'ه']
    },
    ckb: {
      menuLabel: 'مێنۆ',
      closeMenu: 'داخستنی مێنۆ',
      profile: 'پرۆفایل',
      changePw: 'گۆڕینی وشەی نهێنی',
      transactions: 'مامەڵەکان',
      pastSets: 'سێتەکانی پێشوو',
      support: 'پشتگیری بەشداربووان',
      language: 'زمان',
      appearance: 'ڕووناکی / تاریک',
      terms: 'مەرجەکانی بەکارهێنان',
      privacy: 'سیاسەتی پاراستنی نهێنی',
      logout: 'چوونەدەرەوە',
      loginSignup: 'چوونەژوورەوە / خۆتۆمارکردن',
      loginNav: 'چوونەژوورەوە',
      rules: 'یاساکانی یاری',
      loginToPlaceBet: 'بچۆ ژوورەوە بۆ دانانی گرەوەکەت',
      backToLiveKeno: 'کینۆی ڕاستەوخۆ',
      logoutTitle: 'چوونەدەرەوە',
      logoutCopy: 'دڵنیایت دەتەوێت لە هەژمارەکەت بچیتە دەرەوە؟',
      cancel: 'پاشگەزبوونەوە',
      back: 'گەڕانەوە',
      cpSub: 'وشەی نهێنی کۆن و دوو جار وشەی نهێنی نوێ بنووسە (لانیکەم ٦ پیت).',
      cpCurrent: 'وشەی نهێنی کۆن',
      cpNew: 'وشەی نهێنی نوێ',
      cpConfirm: 'دووبارەکردنەوەی وشەی نهێنی نوێ',
      cpBtn: 'نوێکردنەوەی وشەی نهێنی',
      cpCurReq: 'تکایە وشەی نهێنی کۆن بنووسە.',
      cpShort: 'وشەی نهێنی نوێ دەبێت لانیکەم ٦ پیت بێت.',
      cpMismatch: 'وشە نهێنییە نوێیەکان وەک یەک نین.',
      cpWrongCurrent: 'وشەی نهێنی کۆن هەڵەیە.',
      cpOk: 'وشەی نهێنی بە سەرکەوتوویی گۆڕدرا!',
      cpFail: 'نەتوانرا وشەی نهێنی بگۆڕدرێت. دووبارە هەوڵبدەرەوە.',
      cpGoogleBlocked: 'گۆڕینی وشەی نهێنی تەنها بۆ هەژمارەکانی ئیمەیڵ و وشەی نهێنی بەردەستە.',
      strWeak: 'لاواز',
      strFair: 'مامناوەند',
      strGood: 'باش',
      strStrong: 'بەهێز',
      txTitle: 'مامەڵەکان',
      txDeposit: 'پارەدانان',
      txWithdraw: 'ڕاکێشان',
      txTotalDep: 'کۆی پارەدانان',
      txTotalWd: 'کۆی ڕاکێشان',
      txApproved: 'پەسەندکراو',
      txCountLbl: 'ژمارەی مامەڵەکان',
      txToday: 'ئەمڕۆ',
      txWeek: 'ئەم هەفتەیە',
      txMonth: 'ئەم مانگە',
      txCustom: 'دیاریکراو',
      txStartDate: 'بەرواری دەستپێک',
      txEndDate: 'بەرواری کۆتایی',
      txFilter: 'گەڕان و پاڵاوتن',
      txSearchPh: 'گەڕان...',
      txClear: 'پاککردنەوە',
      txColTime: 'کات',
      txColId: 'ناسنامەی پارەدان',
      txColMethod: 'شێواز',
      txColStatus: 'دۆخ',
      txColAmount: 'بڕ',
      txEmpty: 'هیچ تۆمارێک نییە',
      txLoading: 'چاوەڕوانبە...',
      txError: 'نەتوانرا مامەڵەکان بار بکرێن.',
      txRecords: (n) => `${n} تۆمار`,
      calReset: 'سەرەتا',
      months: ['کانوونی دووەم', 'شوبات', 'ئازار', 'نیسان', 'ئایار', 'حوزەیران', 'تەمموز', 'ئاب', 'ئەیلوول', 'تشرینی یەکەم', 'تشرینی دووەم', 'کانوونی یەکەم'],
      weekdays: ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ه']
    },
    ar: {
      menuLabel: 'القائمة',
      closeMenu: 'إغلاق القائمة',
      profile: 'الملف الشخصي',
      changePw: 'تغيير كلمة المرور',
      transactions: 'المعاملات',
      pastSets: 'المجموعات السابقة',
      support: 'دعم العملاء',
      language: 'اللغة',
      appearance: 'المظهر',
      terms: 'شروط الاستخدام',
      privacy: 'سياسة الخصوصية',
      logout: 'تسجيل الخروج',
      loginSignup: 'تسجيل الدخول / إنشاء حساب',
      loginNav: 'دخول',
      rules: 'القواعد',
      loginToPlaceBet: 'سجّل الدخول لوضع رهانك',
      backToLiveKeno: 'كينو مباشر',
      logoutTitle: 'تسجيل الخروج',
      logoutCopy: 'هل أنت متأكد من أنك تريد تسجيل الخروج من حسابك؟',
      cancel: 'إلغاء',
      back: 'رجوع',
      cpSub: 'أدخل كلمة المرور الحالية ثم كلمة المرور الجديدة مرتين (6 أحرف على الأقل).',
      cpCurrent: 'كلمة المرور الحالية',
      cpNew: 'كلمة المرور الجديدة',
      cpConfirm: 'تأكيد كلمة المرور الجديدة',
      cpBtn: 'تحديث كلمة المرور',
      cpCurReq: 'يرجى إدخال كلمة المرور الحالية.',
      cpShort: 'يجب أن تكون كلمة المرور الجديدة 6 أحرف على الأقل.',
      cpMismatch: 'كلمتا المرور الجديدتان غير متطابقتين.',
      cpWrongCurrent: 'كلمة المرور الحالية غير صحيحة.',
      cpOk: 'تم تحديث كلمة المرور بنجاح!',
      cpFail: 'تعذر تحديث كلمة المرور. يرجى المحاولة مرة أخرى.',
      cpGoogleBlocked: 'تغيير كلمة المرور متاح فقط لحسابات البريد وكلمة المرور.',
      strWeak: 'ضعيفة',
      strFair: 'متوسطة',
      strGood: 'جيدة',
      strStrong: 'قوية',
      txTitle: 'المعاملات',
      txDeposit: 'الإيداع',
      txWithdraw: 'السحب',
      txTotalDep: 'إجمالي الإيداعات',
      txTotalWd: 'إجمالي السحوبات',
      txApproved: 'مقبولة',
      txCountLbl: 'المعاملات',
      txToday: 'اليوم',
      txWeek: 'هذا الأسبوع',
      txMonth: 'هذا الشهر',
      txCustom: 'مخصص',
      txStartDate: 'تاريخ البدء',
      txEndDate: 'تاريخ الانتهاء',
      txFilter: 'تصفية النتائج',
      txSearchPh: 'بحث...',
      txClear: 'مسح',
      txColTime: 'الوقت',
      txColId: 'رقم العملية',
      txColMethod: 'الطريقة',
      txColStatus: 'الحالة',
      txColAmount: 'المبلغ',
      txEmpty: 'لا توجد سجلات مطابقة',
      txLoading: 'جاري التحميل...',
      txError: 'تعذر تحميل المعاملات.',
      txRecords: (n) => `${n} ${n === 1 ? 'سجل' : 'سجلات'}`,
      calReset: 'إعادة ضبط',
      months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
      weekdays: ['سبت', 'أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة']
    }
  };
  return dict[lang] || dict.en;
}

function isCurrentUserPasswordAccount() {
  if (!state.user) return false;
  if (typeof state.user.hasPasswordProvider === 'boolean') return state.user.hasPasswordProvider;
  const prov = String(state.user.provider || '').toLowerCase();
  if (prov === 'google') return false;
  return prov === 'email';
}

var txState = {
  tab: 'ALL',
  range: 'today',
  startDate: null,
  endDate: null,
  search: '',
  page: 1,
  pageSize: 20,
  totalCount: 0,
  loading: false,
  error: '',
  reqToken: 0,
  rows: [],
  summary: { totalAmount: 0, approvedAmount: 0, pendingAmount: 0, count: 0 },
  calTarget: 'start',
  calYear: 2026,
  calMonth: 11,
  calSelected: null
};

function toLocalDateStart(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 0, 0, 0, 0);
}
function toLocalDateEnd(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999);
}
function formatShortDate(d) {
  if (!d) return '—';
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
}
function initTxDefaultDates() {
  const now = new Date();
  if (!txState.startDate) txState.startDate = toLocalDateStart(now);
  if (!txState.endDate) txState.endDate = toLocalDateEnd(now);
}
initTxDefaultDates();

function applyStage1Language(lang) {
  const c = getStage1Copy(lang);
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const curTab = (typeof txState !== 'undefined' && txState?.tab) ? txState.tab : 'DEPOSIT';
  document.getElementById('btn-open-side-menu')?.setAttribute('aria-label', c.menuLabel);
  document.getElementById('btn-close-side-menu')?.setAttribute('aria-label', c.closeMenu);
  setText('drawer-lbl-profile', c.profile);
  setText('drawer-lbl-change-pw', c.changePw);
  setText('drawer-lbl-transactions', c.transactions);
  setText('drawer-lbl-past-sets', c.pastSets);
  setText('drawer-lbl-support', c.support);
  applySupportChannelUi(lang);
  setText('drawer-lbl-language', c.language);
  setText('drawer-lbl-theme', c.appearance);
  setText('drawer-lbl-terms', c.terms);
  setText('drawer-lbl-privacy', c.privacy);
  setText('drawer-lbl-logout', c.logout);
  setText('drawer-lbl-login', c.loginSignup);
  setText('drawer-lbl-rules', c.rules);
  setText('nav-tab-login', c.loginNav);
  setText('auth-back-keno-label', c.backToLiveKeno);
  document.getElementById('btn-auth-back-keno')?.setAttribute('aria-label', c.backToLiveKeno);

  setText('logout-confirm-title', c.logoutTitle);
  setText('logout-confirm-copy', c.logoutCopy);
  setText('btn-cancel-logout', c.cancel);
  setText('btn-confirm-logout', c.logout);

  document.getElementById('btn-close-cp-page')?.setAttribute('aria-label', c.back);
  setText('cp-page-title', c.changePw);
  setText('cp-page-sub', c.cpSub);
  setText('cp-lbl-current', c.cpCurrent);
  setText('cp-lbl-new', c.cpNew);
  setText('cp-lbl-confirm', c.cpConfirm);
  setText('btn-cp-submit', c.cpBtn);
  const cpCur = document.getElementById('cp-input-current');
  const cpNew = document.getElementById('cp-input-new');
  const cpCf = document.getElementById('cp-input-confirm');
  if (cpCur) cpCur.placeholder = c.cpCurrent;
  if (cpNew) cpNew.placeholder = c.cpNew;
  if (cpCf) cpCf.placeholder = c.cpConfirm;
  if (typeof updateCpStrengthMeter === 'function') updateCpStrengthMeter();

  document.getElementById('btn-close-tx-page')?.setAttribute('aria-label', c.back);
  setText('tx-page-title', c.txTitle);
  setText('tx-tab-deposit', c.txDeposit);
  setText('tx-tab-withdraw', c.txWithdraw);
  setText('tx-sum-total-lbl', curTab === 'WITHDRAW' ? c.txTotalWd : c.txTotalDep);
  setText('tx-sum-approved-lbl', c.txApproved);
  setText('tx-sum-count-lbl', c.txCountLbl);
  setText('tx-chip-today', c.txToday);
  setText('tx-chip-week', c.txWeek);
  setText('tx-chip-month', c.txMonth);
  setText('tx-chip-custom', c.txCustom);
  setText('tx-lbl-start', c.txStartDate);
  setText('tx-lbl-end', c.txEndDate);
  setText('tx-lbl-filter', c.txFilter);
  const txSearch = document.getElementById('tx-search-input');
  if (txSearch) txSearch.placeholder = c.txSearchPh;
  setText('btn-tx-clear', c.txClear);
  setText('tx-col-time', c.txColTime);
  setText('tx-col-id', c.txColId);
  setText('tx-col-method', c.txColMethod);
  setText('tx-col-status', c.txColStatus);
  setText('tx-col-amount', c.txColAmount);
  setText('tx-empty-state', c.txEmpty);
  setText('tx-loading', c.txLoading);
  setText('btn-tx-cal-reset', c.calReset);

  if (typeof applyTxExtraTabLabels === 'function') applyTxExtraTabLabels();
  if (typeof renderProfilePage === 'function' && !document.getElementById('profile-page')?.classList.contains('hidden')) {
    renderProfilePage();
  }
  if (typeof renderTxTable === 'function' && !document.getElementById('transactions-page')?.classList.contains('hidden')) {
    renderTxTable();
  }
  if (typeof renderTxCalendar === 'function' && !document.getElementById('tx-calendar-modal')?.classList.contains('hidden')) {
    renderTxCalendar();
  }
}

// --- SIDE DRAWER CONTROLLER ---
const sideDrawerEl = document.getElementById('side-drawer');
const sideDrawerBackdropEl = document.getElementById('side-drawer-backdrop');
const sideDrawerToggleBtn = document.getElementById('btn-open-side-menu');
let drawerCloseTimer = null;

function openSideDrawer() {
  if (!sideDrawerEl || !sideDrawerBackdropEl) return;
  if (drawerCloseTimer) { clearTimeout(drawerCloseTimer); drawerCloseTimer = null; }
  applyGuestModeUi();
  sideDrawerBackdropEl.classList.remove('hidden');
  sideDrawerEl.classList.remove('hidden');
  document.body.classList.add('drawer-open');
  sideDrawerToggleBtn?.setAttribute('aria-expanded', 'true');
  requestAnimationFrame(() => {
    sideDrawerBackdropEl.classList.add('open');
    sideDrawerEl.classList.add('open');
  });
}

function closeSideDrawer() {
  if (!sideDrawerEl || !sideDrawerBackdropEl) return;
  sideDrawerBackdropEl.classList.remove('open');
  sideDrawerEl.classList.remove('open');
  sideDrawerToggleBtn?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('drawer-open');
  if (drawerCloseTimer) clearTimeout(drawerCloseTimer);
  drawerCloseTimer = setTimeout(() => {
    sideDrawerBackdropEl.classList.add('hidden');
    sideDrawerEl.classList.add('hidden');
    drawerCloseTimer = null;
  }, 260);
}

sideDrawerToggleBtn?.addEventListener('click', (e) => {
  e.stopPropagation();
  if (sideDrawerEl?.classList.contains('open')) closeSideDrawer();
  else openSideDrawer();
});
document.getElementById('btn-close-side-menu')?.addEventListener('click', closeSideDrawer);
sideDrawerBackdropEl?.addEventListener('click', closeSideDrawer);

// Swipe-to-close on drawer (respects RTL/LTR edge direction)
let drawerTouchStartX = null;
sideDrawerEl?.addEventListener('touchstart', (e) => {
  if (e.touches.length === 1) drawerTouchStartX = e.touches[0].clientX;
}, { passive: true });
sideDrawerEl?.addEventListener('touchend', (e) => {
  if (drawerTouchStartX === null || !e.changedTouches.length) return;
  const dx = e.changedTouches[0].clientX - drawerTouchStartX;
  drawerTouchStartX = null;
  const isRtl = document.documentElement.dir === 'rtl';
  if ((!isRtl && dx > 56) || (isRtl && dx < -56)) closeSideDrawer();
}, { passive: true });

// Drawer menu item actions
document.getElementById('btn-auth-back-keno')?.addEventListener('click', () => {
  transitionToShellView();
  if (!state.user) ensureGuestLiveEngine();
});
document.getElementById('drawer-item-rules')?.addEventListener('click', () => {
  closeSideDrawer();
  openRulesModal();
});
document.getElementById('drawer-item-login')?.addEventListener('click', () => {
  closeSideDrawer();
  openLoginForRedirect(state.activeNavTab === 'sportsbook' ? { type: 'tab', tab: 'sportsbook' } : { type: 'tab', tab: 'arena' });
});
document.getElementById('drawer-item-admin-pro')?.addEventListener('click', () => {
  closeSideDrawer();
  if (!state.user) { openLoginForRedirect({ type: 'tab', tab: 'arena' }); return; }
  if (state.isAdmin) switchNavTab('admin');
});
document.getElementById('drawer-item-profile')?.addEventListener('click', () => {
  closeSideDrawer();
  if (!state.user) { openLoginForRedirect({ type: 'drawer', action: 'profile' }); return; }
  openProfilePage();
});
document.getElementById('drawer-item-change-pw')?.addEventListener('click', () => {
  closeSideDrawer();
  if (!state.user) { openLoginForRedirect({ type: 'drawer', action: 'change_pw' }); return; }
  if (!isCurrentUserPasswordAccount()) return;
  openChangePasswordPage();
});
document.getElementById('drawer-item-transactions')?.addEventListener('click', () => {
  closeSideDrawer();
  if (!state.user) { openLoginForRedirect({ type: 'drawer', action: 'transactions' }); return; }
  openTransactionsPage();
});
document.getElementById('drawer-item-past-sets')?.addEventListener('click', () => {
  closeSideDrawer();
  if (!state.user) { openLoginForRedirect({ type: 'drawer', action: 'past_sets' }); return; }
  renderPastSetsModal();
  document.getElementById('past-sets-modal')?.classList.remove('hidden');
});
document.getElementById('drawer-item-support')?.addEventListener('click', () => {
  closeSideDrawer();
  if (!state.user) { openLoginForRedirect({ type: 'drawer', action: 'support' }); return; }
  openSupportChatModal();
});
document.querySelectorAll('#drawer-lang-pills .drawer-lang-chip').forEach((btn) => {
  btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
});
document.getElementById('drawer-item-theme')?.addEventListener('click', () => {
  applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
});
document.getElementById('drawer-item-terms')?.addEventListener('click', closeSideDrawer);
document.getElementById('drawer-item-privacy')?.addEventListener('click', closeSideDrawer);

// Logout with confirm dialog
document.getElementById('drawer-item-logout')?.addEventListener('click', () => {
  closeSideDrawer();
  document.getElementById('logout-confirm-modal')?.classList.remove('hidden');
});
const closeLogoutModal = () => document.getElementById('logout-confirm-modal')?.classList.add('hidden');
document.getElementById('btn-close-logout-confirm')?.addEventListener('click', closeLogoutModal);
document.getElementById('btn-cancel-logout')?.addEventListener('click', closeLogoutModal);
document.getElementById('logout-confirm-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'logout-confirm-modal') closeLogoutModal();
});
document.getElementById('btn-confirm-logout')?.addEventListener('click', () => {
  closeLogoutModal();
  performAppSignOut();
});

// --- FULL-SCREEN CHANGE PASSWORD PAGE ---
function scorePasswordStrength(pw) {
  if (!pw) return 0;
  let score = 0;
  if (pw.length >= 6) score += 1;
  if (pw.length >= 10) score += 1;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  return Math.max(1, Math.min(4, score));
}

function updateCpStrengthMeter() {
  const wrap = document.getElementById('cp-strength-wrap');
  const lbl = document.getElementById('cp-strength-label');
  const val = String(document.getElementById('cp-input-new')?.value || '');
  const score = scorePasswordStrength(val);
  const c = getStage1Copy(currentLang);
  if (wrap) wrap.dataset.score = String(score);
  if (lbl) lbl.textContent = score === 0 ? '' : ['', c.strWeak, c.strFair, c.strGood, c.strStrong][score];
}

function openChangePasswordPage() {
  if (!state.user) {
    openLoginForRedirect({ type: 'drawer', action: 'change_pw' });
    return;
  }
  const pg = document.getElementById('change-password-page');
  if (!pg) return;
  const fb = document.getElementById('cp-feedback');
  if (fb) fb.classList.add('hidden');
  ['cp-input-current', 'cp-input-new', 'cp-input-confirm'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) { el.value = ''; el.type = 'password'; }
  });
  updateCpStrengthMeter();
  applyStage1Language(currentLang);
  pg.classList.remove('hidden');
  document.body.classList.add('fs-page-open');
}

function closeChangePasswordPage() {
  document.getElementById('change-password-page')?.classList.add('hidden');
  if (document.getElementById('transactions-page')?.classList.contains('hidden')) {
    document.body.classList.remove('fs-page-open');
  }
}

document.getElementById('btn-close-cp-page')?.addEventListener('click', closeChangePasswordPage);
document.getElementById('cp-input-new')?.addEventListener('input', updateCpStrengthMeter);
document.getElementById('btn-cp-submit')?.addEventListener('click', async () => {
  const c = getStage1Copy(currentLang);
  const fb = document.getElementById('cp-feedback');
  const btn = document.getElementById('btn-cp-submit');
  const curEl = document.getElementById('cp-input-current');
  const newEl = document.getElementById('cp-input-new');
  const cfEl = document.getElementById('cp-input-confirm');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  if (!isCurrentUserPasswordAccount()) {
    showFb(c.cpGoogleBlocked, false);
    return;
  }
  const currentPassword = String(curEl?.value || '');
  const newPassword = String(newEl?.value || '');
  const confirmPassword = String(cfEl?.value || '');
  if (!currentPassword) { showFb(c.cpCurReq, false); return; }
  if (newPassword.length < 6) { showFb(c.cpShort, false); return; }
  if (newPassword !== confirmPassword) { showFb(c.cpMismatch, false); return; }
  if (btn) btn.disabled = true;
  try {
    await changeOwnPassword({ currentPassword, newPassword });
    if (curEl) curEl.value = '';
    if (newEl) newEl.value = '';
    if (cfEl) cfEl.value = '';
    updateCpStrengthMeter();
    showFb(c.cpOk, true);
  } catch (err) {
    const msg = String(err?.message || '');
    if (msg.includes('INVALID_CURRENT_PASSWORD')) showFb(c.cpWrongCurrent, false);
    else showFb(formatFriendlyError(err, 'action', c.cpFail), false);
  } finally {
    if (btn) btn.disabled = false;
  }
});

// --- FULL-SCREEN TRANSACTIONS PAGE & GLASS CALENDAR POPUP ---
function updateTxDateLabels() {
  initTxDefaultDates();
  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setText('tx-start-date-text', formatShortDate(txState.startDate));
  setText('tx-end-date-text', formatShortDate(txState.endDate));
}

function applyTxQuickRange(rangeKey, triggerLoad = true) {
  txState.range = rangeKey;
  document.querySelectorAll('.tx-range-chip').forEach((ch) => {
    ch.classList.toggle('active', ch.dataset.txRange === rangeKey);
  });
  const now = new Date();
  if (rangeKey === 'today') {
    txState.startDate = toLocalDateStart(now);
    txState.endDate = toLocalDateEnd(now);
  } else if (rangeKey === 'week') {
    const start = new Date(now);
    const day = start.getDay();
    const diffToSat = (day + 1) % 7;
    start.setDate(start.getDate() - diffToSat);
    txState.startDate = toLocalDateStart(start);
    txState.endDate = toLocalDateEnd(now);
  } else if (rangeKey === 'month') {
    const start = new Date(now.getFullYear(), now.getMonth(), 1);
    txState.startDate = toLocalDateStart(start);
    txState.endDate = toLocalDateEnd(now);
  }
  updateTxDateLabels();
  txState.page = 1;
  if (triggerLoad) loadTransactionsPageData();
}

function getTxTabCopy(lang) {
  const map = {
    en: {
      all: 'All', bet: 'Bets', win: 'Wins', promo: 'Promos', reward: 'Rewards',
      totalAll: 'Total Volume', completed: 'Completed', refunded: 'Refunded',
      profTitle: 'Profile', profEmail: 'Email', profUsername: 'Username', profName: 'Display Name',
      profSave: 'Save Name', profSaving: 'Saving...', profSaved: 'Display name saved!', profNameReq: 'Please enter a valid display name.',
      tierTitle: 'VIP Tier Progress', tierMax: 'Max Tier Reached', tierNext: (t) => `Next: ${t}`,
      tierMilestone: (rem) => `${rem} to next surprise`,
      vaultTitle: 'Mystery Surprise Vault',
      vaultSub: 'Every 1,000,000 IQD in approved deposits unlocks a sealed surprise reward inside your vault.',
      vaultLockedTitle: 'Vault Sealed',
      vaultLockedDesc: 'Reach your next deposit milestone to unlock a hidden reward.',
      vaultReadyTitle: (n) => `${n} Sealed ${n === 1 ? 'Surprise' : 'Surprises'} Ready!`,
      vaultReadyDesc: 'Tap below to unseal your mystery reward and add it instantly to your IQD wallet.',
      vaultClaimBtn: 'Reveal & Claim Surprise',
      vaultClaiming: 'Revealing...',
      vaultClaimedMsg: (amt) => `Surprise unlocked! +${amt} added to your balance.`,
      vaultHistTitle: 'Claimed Surprises',
      vaultNoneAvail: 'No unrevealed surprise available yet.',
      vaultMigNote: 'Run SQL Migration #10 in Supabase to activate surprise claims.'
    },
    kmr: {
      all: 'هەمی', bet: 'گرەو', win: 'بردنەوە', promo: 'پرۆمۆ', reward: 'خەڵات',
      totalAll: 'کۆمێ گشتی', completed: 'تمامبوو', refunded: 'زڤڕاندن',
      profTitle: 'پرۆفایل', profEmail: 'ئیمێل', profUsername: 'ناڤێ بکارئینەری', profName: 'ناڤێ دیارکری',
      profSave: 'پاشەکەوتکرن', profSaving: 'دهێتە پاشەکەوتکرن...', profSaved: 'ناڤ هاتە گوهۆڕین!', profNameReq: 'ناڤەکێ دروست بنڤیسە.',
      tierTitle: 'ئاستێ VIP', tierMax: 'ئاستێ هەرە بلند', tierNext: (t) => `دواتر: ${t}`,
      tierMilestone: (rem) => `${rem} بو خەڵاتا دواتر`,
      vaultTitle: 'سندوقا سۆپرایز یا نهێنی',
      vaultSub: 'هەر ١٬٠٠٠٬٠٠٠ دینار پارەدانانا پەسەندکری خەڵاتەکێ نهێنی دڤەکەت.',
      vaultLockedTitle: 'سندوق گرتییە',
      vaultLockedDesc: 'بگەهە قۆناغا دواتر دا خەڵاتەکێ نهێنی ڤەبیت.',
      vaultReadyTitle: (n) => `${n} سۆپرایزێن ئامادە!`,
      vaultReadyDesc: 'کلیک بکە دا خەڵاتا نهێنی ڤەکەی و ئێکسەر زێدەی بالانسا تە ببیت.',
      vaultClaimBtn: 'ڤەکرن و وەرگرتنا سۆپرایزێ',
      vaultClaiming: 'دهێتە ڤەکرن...',
      vaultClaimedMsg: (amt) => `پیرۆزە! +${amt} زێدەی بالانسا تە بوو.`,
      vaultHistTitle: 'سۆپرایزێن وەرگرتی',
      vaultNoneAvail: 'نوکە هیچ سۆپرایزەکا ئامادە نینە.',
      vaultMigNote: 'SQL #10 د سوپابەیسێ دا جێبەجێ بکە.'
    },
    ckb: {
      all: 'هەمووی', bet: 'گرەو', win: 'بردنەوە', promo: 'پرۆمۆ', reward: 'خەڵات',
      totalAll: 'کۆی گشتی', completed: 'تەواوبوو', refunded: 'گەڕاندنەوە',
      profTitle: 'پرۆفایل', profEmail: 'ئیمەیڵ', profUsername: 'ناوی بەکارهێنەر', profName: 'ناوی پیشاندان',
      profSave: 'پاشەکەوتکردن', profSaving: 'پاشەکەوت دەکرێت...', profSaved: 'ناو نوێکرایەوە!', profNameReq: 'ناوێکی دروست بنووسە.',
      tierTitle: 'ئاستی VIP', tierMax: 'بەرزترین ئاست', tierNext: (t) => `دواتر: ${t}`,
      tierMilestone: (rem) => `${rem} بۆ خەڵاتی دواتر`,
      vaultTitle: 'سندوقی نهێنی خەڵات',
      vaultSub: 'هەر ١٬٠٠٠٬٠٠٠ دینار پارەدانانی پەسەندکراو خەڵاتێکی نهێنی دەکاتەوە.',
      vaultLockedTitle: 'سندوق داخراوە',
      vaultLockedDesc: 'بگەرە ئاستی دواتر بۆ کردنەوەی خەڵاتێکی نهێنی.',
      vaultReadyTitle: (n) => `${n} خەڵاتی نهێنی ئامادەیە!`,
      vaultReadyDesc: 'کرتە بکە بۆ کردنەوەی خەڵاتەکە و زیادکردنی دەستبەجێ بۆ باڵانسەکەت.',
      vaultClaimBtn: 'کردنەوە و وەرگرتنی خەڵات',
      vaultClaiming: 'دەکرێتەوە...',
      vaultClaimedMsg: (amt) => `پیرۆزە! +${amt} خرایە سەر باڵانسەکەت.`,
      vaultHistTitle: 'خەڵاتە وەرگیراوەکان',
      vaultNoneAvail: 'هیچ خەڵاتێکی ئامادە نییە.',
      vaultMigNote: 'SQL #10 لە سوپابەیس جێبەجێ بکە.'
    },
    ar: {
      all: 'الكل', bet: 'رهانات', win: 'أرباح', promo: 'عروض', reward: 'مكافآت',
      totalAll: 'الإجمالي', completed: 'مكتملة', refunded: 'مستردة',
      profTitle: 'الملف الشخصي', profEmail: 'البريد الإلكتروني', profUsername: 'اسم المستخدم', profName: 'الاسم الظاهر',
      profSave: 'حفظ الاسم', profSaving: 'جاري الحفظ...', profSaved: 'تم تحديث الاسم بنجاح!', profNameReq: 'يرجى إدخال اسم صحيح.',
      tierTitle: 'تقدم مستوى VIP', tierMax: 'أعلى مستوى', tierNext: (t) => `التالي: ${t}`,
      tierMilestone: (rem) => `متبقي ${rem} للمفاجأة التالية`,
      vaultTitle: 'خزنة المفاجآت السرية',
      vaultSub: 'كل 1,000,000 دينار إيداعات مقبولة تفتح لك مكافأة سرية مختومة داخل خزنتك.',
      vaultLockedTitle: 'الخزنة مغلقة',
      vaultLockedDesc: 'أكمل الإيداع التالي لفتح مكافأة سرية.',
      vaultReadyTitle: (n) => `${n} ${n === 1 ? 'مفاجأة مختومة جاهزة!' : 'مفاجآت مختومة جاهزة!'}`,
      vaultReadyDesc: 'اضغط لفتح المفاجأة وإضافتها فوراً إلى رصيدك.',
      vaultClaimBtn: 'اكشف واستلم المفاجأة',
      vaultClaiming: 'جاري الفتح...',
      vaultClaimedMsg: (amt) => `مبروك! تمت إضافة +${amt} إلى رصيدك.`,
      vaultHistTitle: 'المفاجآت المستلمة',
      vaultNoneAvail: 'لا توجد مفاجآت جاهزة حالياً.',
      vaultMigNote: 'شغّل SQL #10 في Supabase لتفعيل الاستلام.'
    }
  };
  return map[lang] || map.en;
}

function renderTxTable() {
  const c = getStage1Copy(currentLang);
  const tc = getTxTabCopy(currentLang);
  const tr = I18N[currentLang] || I18N.en;
  const tbody = document.getElementById('tx-table-body');
  const emptyEl = document.getElementById('tx-empty-state');
  const errEl = document.getElementById('tx-error-state');
  const countEl = document.getElementById('tx-records-count');
  const pageInd = document.getElementById('tx-page-indicator');
  const prevBtn = document.getElementById('btn-tx-prev');
  const nextBtn = document.getElementById('btn-tx-next');

  const setText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  const lbl = txState.tab === 'WITHDRAW' ? c.txTotalWd : (txState.tab === 'DEPOSIT' ? c.txTotalDep : tc.totalAll);
  setText('tx-sum-total-lbl', lbl);
  setText('tx-summary-total', formatIqd(txState.summary.totalAmount || 0));
  setText('tx-summary-approved', formatIqd(txState.summary.approvedAmount || 0));
  setText('tx-summary-count', String(txState.summary.count || 0));

  if (countEl) countEl.textContent = c.txRecords(txState.totalCount);
  const totalPages = Math.max(1, Math.ceil((txState.totalCount || 0) / txState.pageSize));
  if (pageInd) pageInd.textContent = `${txState.page} / ${totalPages}`;
  if (prevBtn) prevBtn.disabled = txState.page <= 1 || txState.loading;
  if (nextBtn) nextBtn.disabled = txState.page >= totalPages || txState.loading;

  if (errEl) {
    errEl.textContent = txState.error || '';
    errEl.classList.toggle('hidden', !txState.error || txState.loading);
  }

  if (!tbody) return;
  if (!txState.rows.length) {
    tbody.innerHTML = '';
    if (emptyEl) {
      emptyEl.textContent = c.txEmpty;
      emptyEl.classList.toggle('hidden', txState.loading || Boolean(txState.error));
    }
    return;
  }
  if (emptyEl) emptyEl.classList.add('hidden');
  tbody.innerHTML = txState.rows.map((r) => {
    const stRaw = String(r.status || 'PENDING').toUpperCase();
    const stClass = stRaw === 'APPROVED' ? 'approved'
      : (stRaw === 'COMPLETED' ? 'completed'
        : (stRaw === 'REFUNDED' ? 'refunded'
          : (stRaw === 'REJECTED' ? 'rejected' : 'pending')));
    const payId = escapeHtml(String(r.requestId || r.id || '').slice(0, 14));
    const methodText = escapeHtml(String(r.method || '—'));
    const timeText = escapeHtml(formatDateTime(r.createdAt) || '—');
    const signed = r.signedAmount !== undefined ? Number(r.signedAmount) : Number(r.amount || 0);
    const absAmt = formatIqd(Math.abs(Number(r.amount ?? signed ?? 0)));
    const amtPrefix = signed < 0 ? '−' : (signed > 0 && r.category !== 'WITHDRAW' ? '+' : '');
    const amtClass = signed < 0 ? 'tx-amt-neg' : (signed > 0 ? 'tx-amt-pos' : '');
    const stText = escapeHtml(
      stRaw === 'COMPLETED' ? tc.completed
        : (stRaw === 'REFUNDED' ? tc.refunded : statusLabel(stRaw, tr))
    );
    return `<tr>
      <td data-label="${escapeHtml(c.txColTime)}" class="mono">${timeText}</td>
      <td data-label="${escapeHtml(c.txColId)}" class="mono" dir="ltr">${payId}</td>
      <td data-label="${escapeHtml(c.txColMethod)}">${methodText}</td>
      <td data-label="${escapeHtml(c.txColStatus)}"><span class="tx-status-pill ${stClass}">${stText}</span></td>
      <td data-label="${escapeHtml(c.txColAmount)}" class="mono"><strong class="${amtClass}">${escapeHtml(amtPrefix + absAmt)}</strong></td>
    </tr>`;
  }).join('');
}

async function loadTransactionsPageData() {
  if (!state.user?.uid) return;
  initTxDefaultDates();
  const c = getStage1Copy(currentLang);
  const token = ++txState.reqToken;
  txState.loading = true;
  txState.error = '';
  document.getElementById('tx-loading')?.classList.remove('hidden');
  document.getElementById('tx-empty-state')?.classList.add('hidden');
  document.getElementById('tx-error-state')?.classList.add('hidden');
  try {
    const res = await loadUserUnifiedTransactionsRpc({
      uid: state.user.uid,
      type: txState.tab,
      startIso: toLocalDateStart(txState.startDate).toISOString(),
      endIso: toLocalDateEnd(txState.endDate).toISOString(),
      search: txState.search,
      offset: (txState.page - 1) * txState.pageSize,
      limitCount: txState.pageSize
    });
    if (token !== txState.reqToken) return;
    txState.rows = res.rows || [];
    txState.totalCount = Number(res.totalCount || 0);
    txState.summary = res.summary || { totalAmount: 0, approvedAmount: 0, count: 0 };
  } catch (err) {
    if (token !== txState.reqToken) return;
    txState.rows = [];
    txState.totalCount = 0;
    txState.summary = { totalAmount: 0, approvedAmount: 0, count: 0 };
    txState.error = formatFriendlyError(err, 'action', c.txError);
  } finally {
    if (token === txState.reqToken) {
      txState.loading = false;
      document.getElementById('tx-loading')?.classList.add('hidden');
      renderTxTable();
    }
  }
}

function applyTxExtraTabLabels() {
  const tc = getTxTabCopy(currentLang);
  const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  s('tx-tab-all', tc.all);
  s('tx-tab-bet', tc.bet);
  s('tx-tab-win', tc.win);
  s('tx-tab-promo', tc.promo);
  s('tx-tab-reward', tc.reward);
}

function openTransactionsPage(initialTab = 'ALL') {
  if (!state.user) {
    openLoginForRedirect({ type: 'drawer', action: 'transactions' });
    return;
  }
  const pg = document.getElementById('transactions-page');
  if (!pg) return;
  const allowed = ['ALL', 'DEPOSIT', 'WITHDRAW', 'BET', 'WIN', 'PROMO', 'REWARD'];
  txState.tab = allowed.includes(String(initialTab || '').toUpperCase()) ? String(initialTab).toUpperCase() : 'ALL';
  txState.page = 1;
  document.querySelectorAll('.tx-tab').forEach((btn) => {
    const active = btn.dataset.txTab === txState.tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', active ? 'true' : 'false');
  });
  initTxDefaultDates();
  updateTxDateLabels();
  applyStage1Language(currentLang);
  applyTxExtraTabLabels();
  pg.classList.remove('hidden');
  document.body.classList.add('fs-page-open');
  loadTransactionsPageData();
}

function closeTransactionsPage() {
  document.getElementById('transactions-page')?.classList.add('hidden');
  document.getElementById('tx-calendar-modal')?.classList.add('hidden');
  if (
    document.getElementById('change-password-page')?.classList.contains('hidden') &&
    document.getElementById('profile-page')?.classList.contains('hidden')
  ) {
    document.body.classList.remove('fs-page-open');
  }
}

document.getElementById('btn-close-tx-page')?.addEventListener('click', closeTransactionsPage);
document.querySelectorAll('.tx-tab').forEach((btn) => {
  btn.addEventListener('click', () => {
    const allowed = ['ALL', 'DEPOSIT', 'WITHDRAW', 'BET', 'WIN', 'PROMO', 'REWARD'];
    const raw = String(btn.dataset.txTab || 'ALL').toUpperCase();
    const nextTab = allowed.includes(raw) ? raw : 'ALL';
    if (txState.tab === nextTab) return;
    txState.tab = nextTab;
    txState.page = 1;
    document.querySelectorAll('.tx-tab').forEach((b) => {
      const active = b.dataset.txTab === nextTab;
      b.classList.toggle('active', active);
      b.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    loadTransactionsPageData();
  });
});

// --- FULL-SCREEN PROFILE, VIP TIER & HIDDEN SURPRISE VAULT PAGE ---
var profileVaultState = { data: null, loading: false, claiming: false };

function renderProfilePage(vaultData = null) {
  const tc = getTxTabCopy(currentLang);
  const s = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  s('profile-page-title', tc.profTitle);
  s('prof-lbl-email', tc.profEmail);
  s('prof-lbl-username', tc.profUsername);
  s('prof-lbl-display-name', tc.profName);
  s('btn-prof-save-name', tc.profSave);
  s('prof-tier-title', tc.tierTitle);
  s('prof-vault-title', tc.vaultTitle);
  s('prof-vault-sub', tc.vaultSub);
  s('prof-vault-history-title', tc.vaultHistTitle);

  const p = state.profile || {};
  const displayName = p.displayName || state.user?.displayName || 'Nova Player';
  const email = p.email || state.user?.email || '—';
  const username = p.username ? `@${p.username}` : '—';
  s('prof-header-name', displayName);
  s('prof-header-email', email);
  s('prof-val-email', email);
  s('prof-val-username', username);
  const nameInput = document.getElementById('prof-input-display-name');
  if (nameInput && !nameInput.matches(':focus')) nameInput.value = displayName;

  const v = vaultData || profileVaultState?.data || {
    tier: 'Bronze', next_tier: 'Gold', tier_floor: 0, next_tier_threshold: 1000000,
    total_approved_deposits: 0, milestone_size: 1000000, total_milestones: 0,
    claimed_count: 0, claimable_count: 0, has_unrevealed_surprise: false,
    progress_to_next_milestone: 0, remaining_to_next_milestone: 1000000, claims: []
  };

  const tierRaw = String(v.tier || 'Bronze');
  const tierKey = tierRaw.toLowerCase();
  const badge = document.getElementById('prof-tier-badge');
  if (badge) {
    badge.textContent = tierRaw;
    badge.className = `tier-badge-pill ${['bronze', 'gold', 'platinum', 'diamond', 'ace'].includes(tierKey) ? tierKey : 'bronze'}`;
  }

  const totalDep = Math.max(0, Number(v.total_approved_deposits || 0));
  const floor = Math.max(0, Number(v.tier_floor || 0));
  const nextThresh = v.next_tier_threshold ? Number(v.next_tier_threshold) : null;
  let pct = 100;
  if (nextThresh && nextThresh > floor) {
    pct = Math.max(0, Math.min(100, Math.round(((totalDep - floor) / (nextThresh - floor)) * 100)));
  }
  const fill = document.getElementById('prof-tier-progress-fill');
  if (fill) fill.style.width = `${pct}%`;
  const bar = document.getElementById('prof-tier-progressbar');
  if (bar) bar.setAttribute('aria-valuenow', String(pct));
  s('prof-tier-next-badge', v.next_tier ? tc.tierNext(v.next_tier) : tc.tierMax);
  s('prof-tier-dep-total', formatIqd(totalDep));
  s('prof-tier-milestone-text', tc.tierMilestone(formatIqd(Math.max(0, Number(v.remaining_to_next_milestone ?? 1000000)))));

  // Mystery Surprise Vault — exact reward stays hidden until claimed!
  const claimable = Math.max(0, Number(v.claimable_count || 0));
  const countPill = document.getElementById('prof-vault-count-pill');
  if (countPill) {
    countPill.textContent = String(claimable);
    countPill.className = `maint-chip ${claimable > 0 ? 'on' : 'off'} mono`;
  }
  s('prof-vault-status-title', claimable > 0 ? tc.vaultReadyTitle(claimable) : tc.vaultLockedTitle);
  s('prof-vault-status-desc', claimable > 0 ? tc.vaultReadyDesc : tc.vaultLockedDesc);
  const claimBtn = document.getElementById('btn-prof-claim-vault');
  if (claimBtn) {
    claimBtn.textContent = profileVaultState?.claiming ? tc.vaultClaiming : tc.vaultClaimBtn;
    claimBtn.disabled = claimable < 1 || !!profileVaultState?.claiming;
  }

  const histWrap = document.getElementById('prof-vault-history-wrap');
  const histList = document.getElementById('prof-vault-history-list');
  const claims = Array.isArray(v.claims) ? v.claims : [];
  if (histWrap && histList) {
    histWrap.classList.toggle('hidden', claims.length === 0);
    histList.innerHTML = claims.map((cl) => `
      <div class="vault-claim-row">
        <span class="mono">#${escapeHtml(String(cl.milestone_index || ''))}</span>
        <strong class="mono tx-amt-pos">+${escapeHtml(formatIqd(Number(cl.reward_amount || 0)))}</strong>
      </div>
    `).join('');
  }
}

async function openProfilePage() {
  if (!state.user) {
    openLoginForRedirect({ type: 'drawer', action: 'profile' });
    return;
  }
  const pg = document.getElementById('profile-page');
  if (!pg) return;
  const fb = document.getElementById('prof-save-feedback');
  const vfb = document.getElementById('prof-vault-feedback');
  if (fb) fb.classList.add('hidden');
  if (vfb) vfb.classList.add('hidden');
  renderProfilePage();
  pg.classList.remove('hidden');
  document.body.classList.add('fs-page-open');

  if (!state.user?.uid) return;
  profileVaultState.loading = true;
  try {
    const data = await getUserTierVaultRpc(state.user.uid);
    profileVaultState.data = data;
    renderProfilePage(data);
  } catch (_) {
    // Keep clean default view without throwing
  } finally {
    profileVaultState.loading = false;
  }
}

function closeProfilePage() {
  document.getElementById('profile-page')?.classList.add('hidden');
  if (
    document.getElementById('change-password-page')?.classList.contains('hidden') &&
    document.getElementById('transactions-page')?.classList.contains('hidden')
  ) {
    document.body.classList.remove('fs-page-open');
  }
}

document.getElementById('btn-close-profile-page')?.addEventListener('click', closeProfilePage);
document.getElementById('btn-prof-save-name')?.addEventListener('click', async () => {
  const tc = getTxTabCopy(currentLang);
  const inp = document.getElementById('prof-input-display-name');
  const btn = document.getElementById('btn-prof-save-name');
  const fb = document.getElementById('prof-save-feedback');
  const show = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const nextName = String(inp?.value || '').trim().slice(0, 50);
  if (nextName.length < 2) { show(tc.profNameReq, false); return; }
  if (!state.user?.uid) return;
  if (btn) { btn.disabled = true; btn.textContent = tc.profSaving; }
  try {
    await updateOwnProfileFields(state.user.uid, { displayName: nextName });
    if (state.profile) state.profile.displayName = nextName;
    const dn = document.getElementById('drawer-user-name');
    if (dn) dn.textContent = nextName;
    renderProfilePage();
    renderDashboard();
    show(tc.profSaved, true);
  } catch (err) {
    show(formatFriendlyError(err, 'save'), false);
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = tc.profSave; }
  }
});

document.getElementById('btn-prof-claim-vault')?.addEventListener('click', async () => {
  if (profileVaultState.claiming || !state.user?.uid) return;
  const tc = getTxTabCopy(currentLang);
  const vfb = document.getElementById('prof-vault-feedback');
  const show = (msg, ok) => {
    if (!vfb) return;
    vfb.textContent = msg;
    vfb.style.color = ok ? '#30d158' : '#ff453a';
    vfb.classList.remove('hidden');
  };
  profileVaultState.claiming = true;
  renderProfilePage();
  try {
    const res = await claimTierSurpriseRpc();
    if (res?.vault) profileVaultState.data = res.vault;
    const wonAmt = Number(res?.reward_amount || 35000);
    show(tc.vaultClaimedMsg(formatIqd(wonAmt)), true);
  } catch (err) {
    const raw = String(err?.message || '');
    if (raw.includes('NO_SURPRISE_AVAILABLE')) show(tc.vaultNoneAvail, false);
    else if (raw.includes('claim_tier_surprise') || raw.includes('42883') || raw.includes('PGRST202')) show(tc.vaultMigNote, false);
    else show(formatFriendlyError(err, 'action'), false);
  } finally {
    profileVaultState.claiming = false;
    renderProfilePage();
  }
});

document.querySelectorAll('.tx-range-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.txRange || 'today';
    if (key === 'custom') {
      txState.range = 'custom';
      document.querySelectorAll('.tx-range-chip').forEach((ch) => ch.classList.toggle('active', ch === btn));
      openTxCalendar('start');
      return;
    }
    applyTxQuickRange(key, true);
  });
});

let txSearchTimer = null;
document.getElementById('tx-search-input')?.addEventListener('input', (e) => {
  txState.search = String(e.target.value || '');
  txState.page = 1;
  if (txSearchTimer) clearTimeout(txSearchTimer);
  txSearchTimer = setTimeout(loadTransactionsPageData, 320);
});
document.getElementById('btn-tx-clear')?.addEventListener('click', () => {
  txState.search = '';
  txState.page = 1;
  const inp = document.getElementById('tx-search-input');
  if (inp) inp.value = '';
  loadTransactionsPageData();
});
document.getElementById('btn-tx-prev')?.addEventListener('click', () => {
  if (txState.page <= 1) return;
  txState.page -= 1;
  loadTransactionsPageData();
});
document.getElementById('btn-tx-next')?.addEventListener('click', () => {
  const totalPages = Math.max(1, Math.ceil((txState.totalCount || 0) / txState.pageSize));
  if (txState.page >= totalPages) return;
  txState.page += 1;
  loadTransactionsPageData();
});

// Glass Calendar Popup (SAT..FRI grid, Reset + Check confirm)
function openTxCalendar(target) {
  initTxDefaultDates();
  txState.calTarget = target === 'end' ? 'end' : 'start';
  const base = txState.calTarget === 'end' ? txState.endDate : txState.startDate;
  txState.calYear = base.getFullYear();
  txState.calMonth = base.getMonth();
  txState.calSelected = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  renderTxCalendar();
  document.getElementById('tx-calendar-modal')?.classList.remove('hidden');
}

function renderTxCalendar() {
  const c = getStage1Copy(currentLang);
  const titleEl = document.getElementById('tx-cal-month-label');
  const wkEl = document.getElementById('tx-cal-weekdays');
  const daysEl = document.getElementById('tx-cal-days');
  if (titleEl) titleEl.textContent = `${c.months[txState.calMonth]} ${txState.calYear}`;
  if (wkEl) wkEl.innerHTML = c.weekdays.map((d) => `<span>${escapeHtml(d)}</span>`).join('');
  if (!daysEl) return;

  const first = new Date(txState.calYear, txState.calMonth, 1);
  // Saturday-first offset (matches IMG_0544)
  const startOffset = (first.getDay() + 1) % 7;
  const daysInMonth = new Date(txState.calYear, txState.calMonth + 1, 0).getDate();
  const today = new Date();
  const cells = [];
  for (let i = 0; i < startOffset; i += 1) {
    cells.push('<span class="tx-cal-day empty" aria-hidden="true"></span>');
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const isToday = day === today.getDate() && txState.calMonth === today.getMonth() && txState.calYear === today.getFullYear();
    const isSelected = txState.calSelected
      && day === txState.calSelected.getDate()
      && txState.calMonth === txState.calSelected.getMonth()
      && txState.calYear === txState.calSelected.getFullYear();
    cells.push(`<button type="button" class="tx-cal-day${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}" data-cal-day="${day}">${day}</button>`);
  }
  daysEl.innerHTML = cells.join('');
  daysEl.querySelectorAll('[data-cal-day]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const day = Number(btn.dataset.calDay);
      txState.calSelected = new Date(txState.calYear, txState.calMonth, day);
      renderTxCalendar();
    });
  });
}

document.getElementById('btn-tx-start-date')?.addEventListener('click', () => openTxCalendar('start'));
document.getElementById('btn-tx-end-date')?.addEventListener('click', () => openTxCalendar('end'));
document.getElementById('btn-tx-cal-prev')?.addEventListener('click', () => {
  txState.calMonth -= 1;
  if (txState.calMonth < 0) { txState.calMonth = 11; txState.calYear -= 1; }
  renderTxCalendar();
});
document.getElementById('btn-tx-cal-next')?.addEventListener('click', () => {
  txState.calMonth += 1;
  if (txState.calMonth > 11) { txState.calMonth = 0; txState.calYear += 1; }
  renderTxCalendar();
});
document.getElementById('btn-tx-cal-reset')?.addEventListener('click', () => {
  const now = new Date();
  txState.calYear = now.getFullYear();
  txState.calMonth = now.getMonth();
  txState.calSelected = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  renderTxCalendar();
});
document.getElementById('btn-tx-cal-confirm')?.addEventListener('click', () => {
  if (txState.calSelected) {
    if (txState.calTarget === 'end') {
      txState.endDate = toLocalDateEnd(txState.calSelected);
      if (txState.startDate > txState.endDate) txState.startDate = toLocalDateStart(txState.calSelected);
    } else {
      txState.startDate = toLocalDateStart(txState.calSelected);
      if (txState.endDate < txState.startDate) txState.endDate = toLocalDateEnd(txState.calSelected);
    }
    txState.range = 'custom';
    document.querySelectorAll('.tx-range-chip').forEach((ch) => {
      ch.classList.toggle('active', ch.dataset.txRange === 'custom');
    });
    updateTxDateLabels();
    txState.page = 1;
    loadTransactionsPageData();
  }
  document.getElementById('tx-calendar-modal')?.classList.add('hidden');
});
document.getElementById('tx-calendar-modal')?.addEventListener('click', (e) => {
  if (e.target.id === 'tx-calendar-modal') e.target.classList.add('hidden');
});

// Escape key closes top-most Stage 1 overlay cleanly
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!document.getElementById('tx-calendar-modal')?.classList.contains('hidden')) {
    document.getElementById('tx-calendar-modal')?.classList.add('hidden');
  } else if (!document.getElementById('logout-confirm-modal')?.classList.contains('hidden')) {
    closeLogoutModal();
  } else if (!document.getElementById('transactions-page')?.classList.contains('hidden')) {
    closeTransactionsPage();
  } else if (!document.getElementById('change-password-page')?.classList.contains('hidden')) {
    closeChangePasswordPage();
  } else if (sideDrawerEl?.classList.contains('open')) {
    closeSideDrawer();
  }
});

// Ensure Stage 1 labels match initial language immediately
applyStage1Language(currentLang);

/* ============================================================================
   STAGE 2: Admin Pro Target RTP (0-100%, step 0.5), Analytics KPIs,
            Pure-SVG RTP Over Time Chart & Immutable Audit Log
   ============================================================================ */

var rtpJsonManuallyEdited = false;
var rtpAnalyticsState = {
  days: 30,
  loading: false,
  data: null,
  auditLogs: [],
  error: ''
};

function getStage2Copy(lang) {
  const dict = {
    en: {
      lblTargetRtp: 'Target RTP (0% – 100%)',
      playersRtp: (p) => `Players RTP: ${p}`,
      houseProfitPct: (p) => `House Profit: ${p}`,
      warnLow: 'Warning: Target RTP below 50% reduces player payouts sharply.',
      warnRange: 'Target RTP must be between 0% and 100%.',
      nextRoundNote: 'Takes effect from the next round. Payout multipliers scale mathematically; draws stay 100% fair and independent of placed bets.',
      noteLbl: 'Audit Log Note (optional)',
      notePh: 'e.g. Weekend adjustment',
      scaleBtn: 'Apply RTP % to Payout Table',
      scaledBanner: (p, h) => `Payout table scaled to ${p} RTP (${h} House Profit). Tap Save Live Settings to apply.`,
      savedNextRound: (p) => `Target RTP saved (${p}). Takes effect from the next round.`,
      analyticsTitle: 'RTP Analytics & Profit',
      analyticsSub: 'Live realized RTP vs Target RTP from settled rounds.',
      kpiTarget: 'Target RTP',
      kpiToday: 'Realized Today',
      kpiWeek: 'This Week (7d)',
      kpiMonth: 'This Month (30d)',
      kpiStakes: 'Total Stakes',
      kpiPayouts: 'Total Payouts',
      kpiProfit: 'House Profit',
      chartTitle: 'RTP Over Time',
      legendRealized: 'Realized',
      legendTarget: 'Target',
      chartLoading: 'Loading RTP analytics…',
      chartEmpty: 'No settled rounds in this period yet.',
      chartSqlHint: 'Run SQL Migration #9 in Supabase SQL Editor to enable RTP analytics.',
      auditTitle: 'RTP Change Audit Log',
      auditSub: 'Every Target RTP change is recorded server-side (Pro Admin only).',
      auditEmpty: 'No RTP changes recorded yet.',
      auditProOnly: 'Audit log is visible to Pro Admins only.',
      auditSqlHint: 'Run SQL Migration #9 to activate the RTP audit log.',
      roundsLbl: (n) => `${n} rounds`
    },
    kmr: {
      lblTargetRtp: 'RTP یا ئارمانج (0% – 100%)',
      playersRtp: (p) => `RTP یا یاریزانان: ${p}`,
      houseProfitPct: (p) => `قازانجێ مالێ: ${p}`,
      warnLow: 'ئاگەهداری: RTP ژ 50% کێمتر خەلاتێن یاریزانان گەلەک کێم دکەت.',
      warnRange: 'دڤێت Target RTP د ناڤبەرا 0% و 100% دا بیت.',
      nextRoundNote: 'ژ گەڕا داهاتی کارتێکرنێ دکەت. خشتێ خەلاتان ب شێوێ ماتماتیکی دهێتە گوهۆرین و دەرئێخستنا ٢٠ تەپکان ١٠٠٪ دادپەروەر و سەربەخۆ دمینیت.',
      noteLbl: 'تێبینیا تۆمارێ (بژاردەیی)',
      notePh: 'نموونە: گوهۆرینا دوماهی هەفتێ',
      scaleBtn: 'RTP % لسەر خشتێ خەلاتان جێبەجێ بکە',
      scaledBanner: (p, h) => `خشتێ خەلاتان بۆ ${p} RTP (${h} قازانج) هاتە گونجاندن. Save Live Settings دابگرە.`,
      savedNextRound: (p) => `Target RTP هاتە تۆمارکرن (${p}). ژ گەڕا داهاتی دێ کار کەت.`,
      analyticsTitle: 'شیکاریا RTP و قازانجی',
      analyticsSub: 'بەراوردکرنا RTP یا واقعی دگەل RTP یا ئارمانج ژ گەڕێن تەمامبوویی.',
      kpiTarget: 'RTP یا ئارمانج',
      kpiToday: 'یا واقعی ئەڤرۆ',
      kpiWeek: 'ئەڤ هەفتییە (7ر)',
      kpiMonth: 'ئەڤ هەیڤە (30ر)',
      kpiStakes: 'کۆمێ گرەوان',
      kpiPayouts: 'کۆمێ خەلاتان',
      kpiProfit: 'قازانجێ مالێ',
      chartTitle: 'RTP ل گۆر دەمێ',
      legendRealized: 'یا واقعی',
      legendTarget: 'یا ئارمانج',
      chartLoading: 'بارکرنا شیکاریا RTP…',
      chartEmpty: 'هێشتا هیچ گەڕەک د ڤی ماوەییدا نەهاتییە تەمامکرن.',
      chartSqlHint: 'بۆ چالاککرنا شیکاریا RTP، SQL Migration #9 د Supabase دا جێبەجێ بکە.',
      auditTitle: 'تۆمارا گوهۆرینا RTP',
      auditSub: 'هەر گوهۆرینەکا Target RTP ل سێرڤەری دهێتە تۆمارکرن (تنێ ئەدمین پرو).',
      auditEmpty: 'هێشتا هیچ گوهۆرینەکا RTP نەهاتییە تۆمارکرن.',
      auditProOnly: 'تۆمارا گوهۆرینێ تنێ بۆ ئەدمین پرو دیارە.',
      auditSqlHint: 'SQL Migration #9 جێبەجێ بکە دا تۆمارا RTP کار بکەت.',
      roundsLbl: (n) => `${n} گەڕ`
    },
    ckb: {
      lblTargetRtp: 'RTP ی ئامانج (0% – 100%)',
      playersRtp: (p) => `RTP ی یاریزانان: ${p}`,
      houseProfitPct: (p) => `قازانجی ماڵ: ${p}`,
      warnLow: 'ئاگاداری: RTP لە خوار 50% خەڵاتی یاریزانان بە شێوەیەکی بەرچاو کەم دەکاتەوە.',
      warnRange: 'دەبێت Target RTP لە نێوان 0% و 100% بێت.',
      nextRoundNote: 'لە گەڕی داهاتووەوە کار دەکات. خشتەی خەڵاتەکان بە بیرکاری دەگۆڕێت و کێشانی ٢٠ تۆپ ١٠٠٪ دادپەروەر و سەربەخۆ دەمێنێتەوە.',
      noteLbl: 'تێبینیی تۆمار (ئارەزوومەندانە)',
      notePh: 'نموونە: گۆڕینی کۆتایی هەفتە',
      scaleBtn: 'RTP % بەسەر خشتەی خەڵاتەکاندا جێبەجێ بکە',
      scaledBanner: (p, h) => `خشتەی خەڵاتەکان گونجێنرا بۆ ${p} RTP (${h} قازانج). Save Live Settings دابگرە.`,
      savedNextRound: (p) => `Target RTP پاشەکەوت کرا (${p}). لە گەڕی داهاتووەوە کار دەکات.`,
      analyticsTitle: 'شیکاریی RTP و قازانج',
      analyticsSub: 'بەراوردی RTP ی ڕاستەقینە بەرامبەر RTP ی ئامانج لە گەڕە تەواوبووەکان.',
      kpiTarget: 'RTP ی ئامانج',
      kpiToday: 'ڕاستەقینەی ئەمڕۆ',
      kpiWeek: 'ئەم هەفتەیە (7ڕ)',
      kpiMonth: 'ئەم مانگە (30ڕ)',
      kpiStakes: 'کۆی گرەوەکان',
      kpiPayouts: 'کۆی خەڵاتەکان',
      kpiProfit: 'قازانجی ماڵ',
      chartTitle: 'RTP بەپێی کات',
      legendRealized: 'ڕاستەقینە',
      legendTarget: 'ئامانج',
      chartLoading: 'بارکردنی شیکاریی RTP…',
      chartEmpty: 'هێشتا هیچ گەڕێک لەم ماوەیەدا تەواو نەبووە.',
      chartSqlHint: 'بۆ چالاککردنی شیکاریی RTP، SQL Migration #9 لە Supabase کارپێبکە.',
      auditTitle: 'تۆماری گۆڕانکاریی RTP',
      auditSub: 'هەموو گۆڕینێکی Target RTP لە سێرڤەر تۆمار دەکرێت (تەنها ئەدمین پڕۆ).',
      auditEmpty: 'هێشتا هیچ گۆڕانکارییەکی RTP تۆمار نەکراوە.',
      auditProOnly: 'تۆماری گۆڕانکاری تەنها بۆ ئەدمین پڕۆ دیارە.',
      auditSqlHint: 'SQL Migration #9 کارپێبکە بۆ چالاککردنی تۆماری RTP.',
      roundsLbl: (n) => `${n} گەڕ`
    },
    ar: {
      lblTargetRtp: 'نسبة RTP المستهدفة (0% – 100%)',
      playersRtp: (p) => `RTP للاعبين: ${p}`,
      houseProfitPct: (p) => `ربح المنصة: ${p}`,
      warnLow: 'تحذير: نسبة RTP أقل من 50% تقلل أرباح اللاعبين بشكل حاد.',
      warnRange: 'يجب أن تكون نسبة Target RTP بين 0% و 100%.',
      nextRoundNote: 'يُطبق بدءاً من الجولة القادمة. يتم تعديل جدول المضاعفات رياضياً وتبقى السحوبات عادلة 100% ومستقلة عن الرهانات.',
      noteLbl: 'ملاحظة سجل التدقيق (اختياري)',
      notePh: 'مثال: تعديل عطلة نهاية الأسبوع',
      scaleBtn: 'تطبيق نسبة RTP على جدول الأرباح',
      scaledBanner: (p, h) => `تم ضبط جدول الأرباح على ${p} RTP (${h} ربح المنصة). اضغط حفظ الإعدادات لتطبيقه.`,
      savedNextRound: (p) => `تم حفظ Target RTP (${p}). سيُطبق من الجولة القادمة.`,
      analyticsTitle: 'تحليلات RTP والأرباح',
      analyticsSub: 'مقارنة RTP الفعلي مع المستهدف من الجولات المكتملة.',
      kpiTarget: 'RTP المستهدف',
      kpiToday: 'الفعلي اليوم',
      kpiWeek: 'هذا الأسبوع (7أ)',
      kpiMonth: 'هذا الشهر (30ي)',
      kpiStakes: 'إجمالي الرهانات',
      kpiPayouts: 'إجمالي المدفوعات',
      kpiProfit: 'ربح المنصة',
      chartTitle: 'RTP عبر الزمن',
      legendRealized: 'الفعلي',
      legendTarget: 'المستهدف',
      chartLoading: 'جارٍ تحميل تحليلات RTP…',
      chartEmpty: 'لا توجد جولات مكتملة في هذه الفترة بعد.',
      chartSqlHint: 'نفّذ SQL Migration #9 في Supabase لتفعيل تحليلات RTP.',
      auditTitle: 'سجل تغييرات RTP',
      auditSub: 'يتم تسجيل كل تغيير في Target RTP على الخادم (أدمن برو فقط).',
      auditEmpty: 'لا توجد تغييرات مسجلة بعد.',
      auditProOnly: 'سجل التغييرات متاح لأدمن برو فقط.',
      auditSqlHint: 'نفّذ SQL Migration #9 لتفعيل سجل RTP.',
      roundsLbl: (n) => `${n} جولة`
    }
  };
  return dict[lang] || dict.en;
}

function applyStage2Language(lang) {
  const c = getStage2Copy(lang);
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('cfg-target-rtp-lbl', c.lblTargetRtp);
  setTxt('cfg-rtp-next-round-note', c.nextRoundNote);
  setTxt('cfg-rtp-note-lbl', c.noteLbl);
  const noteEl = document.getElementById('cfg-rtp-note');
  if (noteEl) noteEl.placeholder = c.notePh;
  setTxt('btn-scale-payout-rtp', c.scaleBtn);
  setTxt('admin-rtp-analytics-title', c.analyticsTitle);
  setTxt('admin-rtp-analytics-sub', c.analyticsSub);
  setTxt('kpi-lbl-target-rtp', c.kpiTarget);
  setTxt('kpi-lbl-rtp-today', c.kpiToday);
  setTxt('kpi-lbl-rtp-week', c.kpiWeek);
  setTxt('kpi-lbl-rtp-month', c.kpiMonth);
  setTxt('kpi-lbl-total-stakes', c.kpiStakes);
  setTxt('kpi-lbl-total-payouts', c.kpiPayouts);
  setTxt('kpi-lbl-house-profit', c.kpiProfit);
  setTxt('admin-rtp-chart-title', c.chartTitle);
  setTxt('rtp-legend-realized', c.legendRealized);
  setTxt('rtp-legend-target', c.legendTarget);
  setTxt('admin-rtp-audit-title', c.auditTitle);
  setTxt('admin-rtp-audit-sub', c.auditSub);
  const rtpInp = document.getElementById('cfg-target-rtp');
  if (rtpInp && rtpInp.value !== '') {
    updateRtpReadoutUi(Number(rtpInp.value) / 100);
  }
  renderAdminRtpAnalytics();
  renderAdminRtpAuditLogs();
}

function fmtRtpRatioPct(v) {
  if (v === null || v === undefined || v === '') return '—';
  const n = Number(v);
  if (!Number.isFinite(n)) return '—';
  return `${(n * 100).toFixed(1).replace(/\.0$/, '')}%`;
}

function renderAdminRtpChartSvg(series, targetRtp) {
  const wrap = document.getElementById('admin-rtp-chart-wrap');
  if (!wrap) return;
  const c = getStage2Copy(currentLang);
  const rows = Array.isArray(series) ? series : [];
  const validPts = rows.filter((d) => d && d.rtp !== null && d.rtp !== undefined && Number.isFinite(Number(d.rtp)));
  if (!validPts.length) {
    wrap.innerHTML = `<div class="rtp-empty-msg">${escapeHtml(c.chartEmpty)}</div>`;
    return;
  }
  const W = 520;
  const H = 190;
  const padL = 42;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;
  const targetPct = Math.max(0, Math.min(100, Number(targetRtp ?? 0.75) * 100));
  let maxPct = Math.max(100, targetPct + 5);
  validPts.forEach((d) => {
    const p = Number(d.rtp) * 100;
    if (p > maxPct) maxPct = Math.ceil(p / 20) * 20;
  });
  const yAt = (pct) => padT + plotH - (Math.max(0, Math.min(maxPct, pct)) / maxPct) * plotH;
  const xAt = (idx) => rows.length <= 1 ? padL + plotW / 2 : padL + (idx / (rows.length - 1)) * plotW;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxPct * f));
  const gridSvg = gridTicks.map((val) => {
    const y = yAt(val).toFixed(1);
    return `<line x1="${padL}" y1="${y}" x2="${W - padR}" y2="${y}" class="rtp-chart-grid-line" />`
      + `<text x="${padL - 6}" y="${Number(y) + 3}" text-anchor="end" class="rtp-chart-axis-text">${val}%</text>`;
  }).join('');

  const targetY = yAt(targetPct).toFixed(1);
  const targetLine = `<line x1="${padL}" y1="${targetY}" x2="${W - padR}" y2="${targetY}" class="rtp-chart-target-line" />`;

  const pts = [];
  rows.forEach((d, idx) => {
    if (d && d.rtp !== null && d.rtp !== undefined && Number.isFinite(Number(d.rtp))) {
      pts.push({ x: xAt(idx), y: yAt(Number(d.rtp) * 100), day: String(d.day || ''), pct: Number(d.rtp) * 100 });
    }
  });
  const polyPoints = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const baseLineY = yAt(0).toFixed(1);
  const areaPath = pts.length >= 2
    ? `M ${pts[0].x.toFixed(1)},${baseLineY} L ${pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' L ')} L ${pts[pts.length - 1].x.toFixed(1)},${baseLineY} Z`
    : '';
  const dotsSvg = pts.map((p) =>
    `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.2" class="rtp-chart-dot"><title>${escapeHtml(p.day)}: ${p.pct.toFixed(1)}%</title></circle>`
  ).join('');

  const firstDay = String(rows[0]?.day || '').slice(5);
  const midDay = String(rows[Math.floor(rows.length / 2)]?.day || '').slice(5);
  const lastDay = String(rows[rows.length - 1]?.day || '').slice(5);
  const xLabels = `<text x="${padL}" y="${H - 8}" text-anchor="start" class="rtp-chart-axis-text">${escapeHtml(firstDay)}</text>`
    + (rows.length > 2 ? `<text x="${(padL + plotW / 2).toFixed(1)}" y="${H - 8}" text-anchor="middle" class="rtp-chart-axis-text">${escapeHtml(midDay)}</text>` : '')
    + (rows.length > 1 ? `<text x="${W - padR}" y="${H - 8}" text-anchor="end" class="rtp-chart-axis-text">${escapeHtml(lastDay)}</text>` : '');

  wrap.innerHTML = `<svg class="rtp-chart-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="RTP Over Time">
    ${gridSvg}
    ${areaPath ? `<path d="${areaPath}" class="rtp-chart-area" />` : ''}
    ${targetLine}
    ${pts.length >= 2 ? `<polyline points="${polyPoints}" class="rtp-chart-line" />` : ''}
    ${dotsSvg}
    ${xLabels}
  </svg>`;
}

function renderAdminRtpAnalytics() {
  const c = getStage2Copy(currentLang);
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const rs = rtpAnalyticsState || { days: 30, loading: false, data: null, auditLogs: [], error: '' };
  const data = rs.data;
  const wrap = document.getElementById('admin-rtp-chart-wrap');
  const fallbackTarget = Number(getCfg().targetRtp ?? 0.75);

  if (rs.loading && !data) {
    setVal('kpi-val-target-rtp', fmtRtpRatioPct(fallbackTarget));
    if (wrap) wrap.innerHTML = `<div class="rtp-empty-msg">${escapeHtml(c.chartLoading)}</div>`;
    return;
  }
  if (!data) {
    setVal('kpi-val-target-rtp', fmtRtpRatioPct(fallbackTarget));
    setVal('kpi-val-rtp-today', '—');
    setVal('kpi-val-rtp-week', '—');
    setVal('kpi-val-rtp-month', '—');
    setVal('kpi-val-total-stakes', '—');
    setVal('kpi-val-total-payouts', '—');
    setVal('kpi-val-house-profit', '—');
    if (wrap) {
      wrap.innerHTML = `<div class="rtp-empty-msg">${escapeHtml(rs.error ? c.chartSqlHint : c.chartEmpty)}</div>`;
    }
    return;
  }
  const targetRtp = Number(data.target_rtp ?? fallbackTarget);
  setVal('kpi-val-target-rtp', fmtRtpRatioPct(targetRtp));
  setVal('kpi-val-rtp-today', fmtRtpRatioPct(data.today?.rtp));
  setVal('kpi-val-rtp-week', fmtRtpRatioPct(data.week?.rtp));
  setVal('kpi-val-rtp-month', fmtRtpRatioPct(data.month?.rtp));
  setVal('kpi-val-total-stakes', formatIqd(Number(data.total_stakes || 0)));
  setVal('kpi-val-total-payouts', formatIqd(Number(data.total_payouts || 0)));
  const profit = Number(data.house_profit || 0);
  const profitEl = document.getElementById('kpi-val-house-profit');
  if (profitEl) {
    profitEl.textContent = `${profit > 0 ? '+' : ''}${formatIqd(profit)}`;
    profitEl.classList.toggle('pos', profit >= 0);
    profitEl.classList.toggle('neg', profit < 0);
  }
  renderAdminRtpChartSvg(data.daily_series, targetRtp);
}

function renderAdminRtpAuditLogs() {
  const card = document.getElementById('admin-rtp-audit-card');
  const list = document.getElementById('admin-rtp-audit-list');
  const c = getStage2Copy(currentLang);
  if (!list) return;
  const rs = rtpAnalyticsState || { days: 30, loading: false, data: null, auditLogs: [], error: '' };
  if (card) card.classList.toggle('hidden', !state.isProAdmin);
  if (!state.isProAdmin) {
    list.innerHTML = `<div class="rtp-empty-msg">${escapeHtml(c.auditProOnly)}</div>`;
    return;
  }
  if (rs.error) {
    list.innerHTML = `<div class="rtp-empty-msg">${escapeHtml(c.auditSqlHint)}</div>`;
    return;
  }
  const rows = Array.isArray(rs.auditLogs) ? rs.auditLogs : [];
  if (!rows.length) {
    list.innerHTML = `<div class="rtp-empty-msg">${escapeHtml(c.auditEmpty)}</div>`;
    return;
  }
  list.innerHTML = rows.map((row) => {
    const oldPct = row.old_rtp === null || row.old_rtp === undefined ? '—' : fmtRtpRatioPct(row.old_rtp);
    const newPct = fmtRtpRatioPct(row.new_rtp);
    const actor = escapeHtml(String(row.actor_email || 'admin'));
    const note = row.note ? `<div class="rtp-audit-note">${escapeHtml(String(row.note))}</div>` : '';
    const timeStr = row.created_at ? new Date(row.created_at).toLocaleString([], { year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '';
    return `<div class="rtp-audit-row">
      <div class="rtp-audit-main">
        <div class="rtp-audit-change mono" dir="ltr">${escapeHtml(oldPct)} → ${escapeHtml(newPct)}</div>
        <div class="rtp-audit-actor" dir="ltr">${actor}</div>
        ${note}
      </div>
      <div class="rtp-audit-time mono" dir="ltr">${escapeHtml(timeStr)}</div>
    </div>`;
  }).join('');
}

async function refreshAdminRtpSection() {
  if (!state.isAdmin || !state.user) return;
  rtpAnalyticsState.loading = true;
  rtpAnalyticsState.error = '';
  renderAdminRtpAnalytics();
  try {
    const [analytics, auditLogs] = await Promise.all([
      loadAdminRtpAnalytics(rtpAnalyticsState.days),
      state.isProAdmin ? loadAdminRtpAuditLogs(30).catch(() => []) : Promise.resolve([])
    ]);
    rtpAnalyticsState.data = analytics || null;
    rtpAnalyticsState.auditLogs = Array.isArray(auditLogs) ? auditLogs : [];
  } catch (err) {
    rtpAnalyticsState.error = String(err?.message || err || 'failed');
  } finally {
    rtpAnalyticsState.loading = false;
    renderAdminRtpAnalytics();
    renderAdminRtpAuditLogs();
  }
}

document.querySelectorAll('.rtp-range-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const days = Number(btn.dataset.rtpDays || 30);
    rtpAnalyticsState.days = days;
    document.querySelectorAll('.rtp-range-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.rtpDays) === days);
    });
    refreshAdminRtpSection();
  });
});

document.getElementById('btn-admin-refresh-rtp')?.addEventListener('click', () => {
  refreshAdminRtpSection();
});

// Ensure Stage 2 labels match initial language immediately
applyStage2Language(currentLang);

// ============================================================================
// ADMIN PRO: 2-BOX BALANCE OVERVIEW & SITE / NORMAL ADMIN PROFIT ANALYTICS
// ============================================================================
function getProFinCopy(lang = currentLang) {
  const dict = {
    en: {
      boxNaTitle: 'Normal Admins Money',
      boxNaPill: (n) => `${n} admins`,
      boxNaLimits: 'Admin Limits',
      boxNaUsers: (n) => `Their Users (${n})`,
      boxPlayersTitle: 'Site Players Balance',
      boxPlayersPill: (n) => `${n} players`,
      boxPlayersNote: 'Direct site players only (excl. Normal Admins & their users)',
      boxGrandLbl: 'Grand Total (All)',
      tileProfitTitle: 'Profit & Revenue',
      tileProfitSub: 'Day • Week • Month',
      profitPageTitle: 'Site & Normal Admin Profit',
      profitPageSub: 'Live profit & profit rate % by Day, Week, and Month for the entire site and each Normal Admin.',
      profitBreakdownTitle: 'Profit Breakdown by Period',
      profitNaHeading: 'Normal Admins Profit & Rate %',
      profitSearchPh: 'Search normal admins by name or email...',
      periodDay: 'Today',
      periodWeek: '7 Days',
      periodMonth: '30 Days',
      periodAll: 'All Time',
      wageredLbl: 'Wagered',
      payoutsLbl: 'Paid Out',
      betsLbl: 'Bets',
      profitRateLbl: 'Margin',
      directPlayersProfit: 'Direct Site Players',
      directPlayersSub: 'Players not under any Normal Admin',
      normalAdminsProfit: 'All Normal Admins Total',
      normalAdminsSub: 'Combined profit from all Normal Admin players',
      naStatAdmins: 'Normal Admins',
      naStatLimits: 'Total Limits',
      naStatUsers: 'Created Users',
      naStatUsersBal: 'Users Balance',
      limitLbl: 'Remaining Limit',
      createdUsersLbl: 'Users Created',
      usersBalLbl: 'Users Balance',
      viewUsersBtn: (n) => `View Users (${n}) ▾`,
      hideUsersBtn: (n) => `Hide Users (${n}) ▴`,
      noNormalAdmins: 'No normal admins yet. Create one above.',
      noUsersForAdmin: 'This Normal Admin has not created any users yet.',
      noProfitNormalAdmins: 'No normal admins found.',
      gamesLabel: 'Games',
      migrationBanner: 'Run SQL Migration #12 in Supabase SQL Editor to enable full Day / 7d / 30d per-Normal-Admin profit breakdown.'
    },
    ckb: {
      boxNaTitle: 'پارەی ئەدمینە ئاساییەکان',
      boxNaPill: (n) => `${n} ئەدمین`,
      boxNaLimits: 'لیمیتی ئەدمینەکان',
      boxNaUsers: (n) => `بەکارهێنەرەکانیان (${n})`,
      boxPlayersTitle: 'پارەی یاریزانانی سایت',
      boxPlayersPill: (n) => `${n} یاریزان`,
      boxPlayersNote: 'تەنها یاریزانانی سایت (بەبێ ئەدمینە ئاساییەکان و یوسەرەکانیان)',
      boxGrandLbl: 'کۆی گشتی هەموو پارەکان',
      tileProfitTitle: 'قازانج و داهات',
      tileProfitSub: 'ڕۆژ • هەفتە • مانگ',
      profitPageTitle: 'قازانجی سایت و ئەدمینە ئاساییەکان',
      profitPageSub: 'قازانجی ڕاستەوخۆ و ڕێژەی قازانج بە ڕۆژ و هەفتە و مانگ بۆ هەموو سایت و هەر ئەدمینێکی ئاسایی.',
      profitBreakdownTitle: 'دابەشکردنی قازانج بەپێی ماوە',
      profitNaHeading: 'قازانج و ڕێژەی قازانجی هەر ئەدمینێکی ئاسایی',
      profitSearchPh: 'گەڕان بۆ ئەدمینی ئاسایی بە ناو یان ئیمەیڵ...',
      periodDay: 'ئەمڕۆ',
      periodWeek: '٧ ڕۆژ',
      periodMonth: '٣٠ ڕۆژ',
      periodAll: 'هەموو کات',
      wageredLbl: 'گرەو',
      payoutsLbl: 'دراوە',
      betsLbl: 'سێت',
      profitRateLbl: 'ڕێژەی قازانج',
      directPlayersProfit: 'یاریزانانی سەربەخۆی سایت',
      directPlayersSub: 'یاریزانەکان بەبێ یوسەرەکانی ئەدمینە ئاساییەکان',
      normalAdminsProfit: 'کۆی گشتی ئەدمینە ئاساییەکان',
      normalAdminsSub: 'کۆی قازانجی هەموو یوسەرەکانی ئەدمینە ئاساییەکان',
      naStatAdmins: 'ئەدمینە ئاساییەکان',
      naStatLimits: 'کۆی لیمیت',
      naStatUsers: 'یوسەری دروستکراو',
      naStatUsersBal: 'باڵانسی یوسەرەکان',
      limitLbl: 'لیمیتی ماوە',
      createdUsersLbl: 'یوسەرەکان',
      usersBalLbl: 'باڵانسی یوسەرەکان',
      viewUsersBtn: (n) => `بینینی یوسەرەکان (${n}) ▾`,
      hideUsersBtn: (n) => `شاردنەوەی یوسەرەکان (${n}) ▴`,
      noNormalAdmins: 'هێشتا هیچ ئەدمینێکی ئاسایی نییە.',
      noUsersForAdmin: 'ئەم ئەدمینە ئاساییە هێشتا هیچ یوسەرێکی دروست نەکردووە.',
      noProfitNormalAdmins: 'هیچ ئەدمینێکی ئاسایی نەدۆزرایەوە.',
      gamesLabel: 'یاری',
      migrationBanner: 'تکایە SQL Migration #12 لە Supabase SQL Editor جێبەجێ بکە بۆ دەرکەوتنی تەواوی قازانجی ڕۆژ و هەفتە و مانگ بۆ هەر ئەدمینێکی ئاسایی.'
    },
    kmr: {
      boxNaTitle: 'پارێ ئەدمینێن نورمال',
      boxNaPill: (n) => `${n} ئەدمین`,
      boxNaLimits: 'لیمیتێ ئەدمینان',
      boxNaUsers: (n) => `یوسەرێن وان (${n})`,
      boxPlayersTitle: 'پارێ یاریزانێن سایتی',
      boxPlayersPill: (n) => `${n} یاریزان`,
      boxPlayersNote: 'بتنێ یاریزانێن سایتی (نە یێن ئەدمینێن نورمال و یوسەرێن وان)',
      boxGrandLbl: 'کۆمێ گشتی یێ هەمی پاران',
      tileProfitTitle: 'قازانج و داهات',
      tileProfitSub: 'ڕۆژ • حەفتی • مەهـ',
      profitPageTitle: 'قازانجێ سایتی و ئەدمینێن نورمال',
      profitPageSub: 'قازانج و ڕێژا قازانجی ب ڕۆژ و حەفتی و مەهـ بۆ هەمی سایتی و هەر ئەدمینەکێ نورمال.',
      profitBreakdownTitle: 'دابەشکرنا قازانجی ل گۆر ماوەی',
      profitNaHeading: 'قازانج و ڕێژا قازانجێ هەر ئەدمینەکێ نورمال',
      profitSearchPh: 'گەڕیان ل ئەدمینێ نورمال ب ناڤ یان ئیمەیل...',
      periodDay: 'ئەڤڕۆ',
      periodWeek: '٧ ڕۆژ',
      periodMonth: '٣٠ ڕۆژ',
      periodAll: 'هەمی دەم',
      wageredLbl: 'گرەو',
      payoutsLbl: 'هاتیە دان',
      betsLbl: 'سێت',
      profitRateLbl: 'ڕێژا قازانجی',
      directPlayersProfit: 'یاریزانێن ڕاستەوخۆ یێن سایتی',
      directPlayersSub: 'یاریزان بێی یوسەرێن ئەدمینێن نورمال',
      normalAdminsProfit: 'کۆمێ ئەدمینێن نورمال',
      normalAdminsSub: 'کۆمێ قازانجێ هەمی یوسەرێن ئەدمینێن نورمال',
      naStatAdmins: 'ئەدمینێن نورمال',
      naStatLimits: 'کۆمێ لیمیتی',
      naStatUsers: 'یوسەرێن دروستکری',
      naStatUsersBal: 'باڵانسێ یوسەران',
      limitLbl: 'لیمیتێ مای',
      createdUsersLbl: 'یوسەر',
      usersBalLbl: 'باڵانسێ یوسەران',
      viewUsersBtn: (n) => `نیشاندانا یوسەران (${n}) ▾`,
      hideUsersBtn: (n) => `ڤەشارتنا یوسەران (${n}) ▴`,
      noNormalAdmins: 'هێشتا چ ئەدمینێن نورمال نینن.',
      noUsersForAdmin: 'ئەڤ ئەدمینێ نورمال هێشتا چ یوسەر دروست نەکرینە.',
      noProfitNormalAdmins: 'چ ئەدمینێن نورمال نەهاتنە دیتن.',
      gamesLabel: 'یاری',
      migrationBanner: 'هیڤیە SQL Migration #12 د Supabase SQL Editor دا جێبەجێ بکە دا قازانجێ ڕۆژ و حەفتی و مەهـ بۆ هەر ئەدمینەکێ نورمال ب تەمامی دیار ببیت.'
    },
    ar: {
      boxNaTitle: 'أرصدة المدراء العاديين',
      boxNaPill: (n) => `${n} مدير`,
      boxNaLimits: 'حدود المدراء',
      boxNaUsers: (n) => `مستخدموهم (${n})`,
      boxPlayersTitle: 'أرصدة لاعبي الموقع',
      boxPlayersPill: (n) => `${n} لاعب`,
      boxPlayersNote: 'لاعبو الموقع المباشرون فقط (باستثناء المدراء العاديين ومستخدميهم)',
      boxGrandLbl: 'الإجمالي الكلي للجميع',
      tileProfitTitle: 'الأرباح والإيرادات',
      tileProfitSub: 'يوم • أسبوع • شهر',
      profitPageTitle: 'أرباح الموقع والمدراء العاديين',
      profitPageSub: 'الأرباح المباشرة ونسبة الربح حسب اليوم والأسبوع والشهر للموقع ولكل مدير عادي.',
      profitBreakdownTitle: 'تفصيل الأرباح حسب الفترة',
      profitNaHeading: 'أرباح ونسبة ربح المدراء العاديين',
      profitSearchPh: 'ابحث عن مدير عادي بالاسم أو البريد...',
      periodDay: 'اليوم',
      periodWeek: '٧ أيام',
      periodMonth: '٣٠ يوماً',
      periodAll: 'كل الوقت',
      wageredLbl: 'الرهانات',
      payoutsLbl: 'المدفوعات',
      betsLbl: 'تذاكر',
      profitRateLbl: 'نسبة الربح',
      directPlayersProfit: 'لاعبو الموقع المباشرون',
      directPlayersSub: 'اللاعبون غير التابعين لأي مدير عادي',
      normalAdminsProfit: 'إجمالي المدراء العاديين',
      normalAdminsSub: 'مجموع أرباح جميع مستخدمي المدراء العاديين',
      naStatAdmins: 'المدراء العاديون',
      naStatLimits: 'مجموع الحدود',
      naStatUsers: 'المستخدمون المنشؤون',
      naStatUsersBal: 'رصيد المستخدمين',
      limitLbl: 'الحد المتبقي',
      createdUsersLbl: 'المستخدمون',
      usersBalLbl: 'رصيد المستخدمين',
      viewUsersBtn: (n) => `عرض المستخدمين (${n}) ▾`,
      hideUsersBtn: (n) => `إخفاء المستخدمين (${n}) ▴`,
      noNormalAdmins: 'لا يوجد مدراء عاديون بعد.',
      noUsersForAdmin: 'لم ينشئ هذا المدير العادي أي مستخدمين بعد.',
      noProfitNormalAdmins: 'لم يتم العثور على مدراء عاديين.',
      gamesLabel: 'الألعاب',
      migrationBanner: 'يرجى تشغيل SQL Migration #12 في Supabase SQL Editor لتفعيل تفصيل أرباح اليوم والأسبوع والشهر لكل مدير عادي.'
    }
  };
  return dict[lang] || dict.en;
}

function fmtSignedIqd(val) {
  const n = Math.round(Number(val || 0));
  if (n > 0) return `+${formatIqd(n)}`;
  if (n < 0) return `−${formatIqd(Math.abs(n))}`;
  return formatIqd(0);
}

function fmtProfitRate(rate) {
  if (rate === null || rate === undefined || Number.isNaN(Number(rate))) return '—';
  const num = Number(rate);
  return `${num >= 0 ? '' : '−'}${Math.abs(num).toFixed(1)}%`;
}

function profitToneClass(val) {
  const n = Number(val || 0);
  if (n > 0) return 'pos';
  if (n < 0) return 'neg';
  return 'flat';
}

function applyProFinanceLanguage(lang = currentLang) {
  const pc = getProFinCopy(lang);
  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  setTxt('pro-fin-na-title', pc.boxNaTitle);
  setTxt('pro-fin-na-limits-lbl', pc.boxNaLimits);
  setTxt('pro-fin-players-title', pc.boxPlayersTitle);
  setTxt('pro-fin-players-note', pc.boxPlayersNote);
  setTxt('pro-fin-grand-lbl', pc.boxGrandLbl);
  setTxt('tile-title-profit', pc.tileProfitTitle);
  setTxt('sub-admin-profit', pc.tileProfitSub);
  setTxt('admin-profit-page-title', pc.profitPageTitle);
  setTxt('admin-profit-page-sub', pc.profitPageSub);
  setTxt('admin-profit-breakdown-title', pc.profitBreakdownTitle);
  setTxt('admin-profit-na-heading', pc.profitNaHeading);
  setTxt('btn-profit-period-day', pc.periodDay);
  setTxt('btn-profit-period-week', pc.periodWeek);
  setTxt('btn-profit-period-month', pc.periodMonth);
  setTxt('btn-profit-period-all', pc.periodAll);
  const searchEl = document.getElementById('admin-profit-na-search');
  if (searchEl) searchEl.placeholder = pc.profitSearchPh;
  if (state.isProAdmin) {
    renderProFinanceBoxes();
    if (state.adminPage === 'normal-admins') renderAdminNormalAdmins();
    if (state.adminPage === 'profit') renderAdminProfitPage();
  }
}

function renderProFinanceBoxes() {
  const wrap = document.getElementById('pro-finance-boxes');
  if (!wrap) return;
  const visible = Boolean(state.isProAdmin && state.adminPage === 'hub');
  wrap.classList.toggle('hidden', !visible);
  if (!state.isProAdmin) return;

  const pc = getProFinCopy();
  const fin = state.adminFinanceOverview || {};
  const naCount = Number(fin.normal_admins_count || 0);
  const naLimitTotal = Number(fin.normal_admins_limit_total || 0);
  const naUsersCount = Number(fin.normal_admins_users_count || 0);
  const naUsersBalTotal = Number(fin.normal_admins_users_balance_total || 0);
  const naCombinedTotal = Number(fin.normal_admins_combined_total ?? (naLimitTotal + naUsersBalTotal));
  const directPlayersCount = Number(fin.direct_players_count || 0);
  const directPlayersBalTotal = Number(fin.direct_players_balance_total || 0);
  const grandTotal = Number(fin.grand_total_iqd ?? (naCombinedTotal + directPlayersBalTotal));

  const setTxt = (id, v) => {
    const el = document.getElementById(id);
    if (el) el.textContent = v;
  };
  setTxt('pro-fin-na-title', pc.boxNaTitle);
  setTxt('pro-fin-na-pill', pc.boxNaPill(naCount));
  setTxt('pro-fin-na-total', formatIqd(naCombinedTotal));
  setTxt('pro-fin-na-limits-lbl', pc.boxNaLimits);
  setTxt('pro-fin-na-limits-val', formatIqd(naLimitTotal));
  setTxt('pro-fin-na-users-lbl', pc.boxNaUsers(naUsersCount));
  setTxt('pro-fin-na-users-val', formatIqd(naUsersBalTotal));

  setTxt('pro-fin-players-title', pc.boxPlayersTitle);
  setTxt('pro-fin-players-pill', pc.boxPlayersPill(directPlayersCount));
  setTxt('pro-fin-players-total', formatIqd(directPlayersBalTotal));
  setTxt('pro-fin-players-note', pc.boxPlayersNote);
  setTxt('pro-fin-grand-lbl', pc.boxGrandLbl);
  setTxt('pro-fin-grand-val', formatIqd(grandTotal));
}

function renderAdminProfitPage() {
  if (!state.isProAdmin) return;
  const pc = getProFinCopy();
  const data = state.adminProfitAnalytics;
  const period = ['day', 'week', 'month', 'all'].includes(state.adminProfitPeriod) ? state.adminProfitPeriod : 'month';

  // Update hub tile badge & sub with live 30d profit rate
  const hubBadge = document.getElementById('badge-admin-profit-rate');
  const hubSub = document.getElementById('sub-admin-profit');
  if (data?.site?.month) {
    const mRate = data.site.month.profit_rate;
    if (hubBadge) {
      if (mRate !== null && mRate !== undefined) {
        hubBadge.textContent = fmtProfitRate(mRate);
        hubBadge.classList.remove('hidden');
      } else {
        hubBadge.classList.add('hidden');
      }
    }
    if (hubSub) {
      hubSub.textContent = `${pc.periodMonth}: ${fmtSignedIqd(data.site.month.profit || 0)}`;
    }
  }

  const migBanner = document.getElementById('admin-profit-migration-banner');
  if (migBanner) {
    if (data?.migrationNeeded) {
      migBanner.textContent = pc.migrationBanner;
      migBanner.style.color = '#f4c44e';
      migBanner.classList.remove('hidden');
    } else {
      migBanner.classList.add('hidden');
    }
  }

  const siteGrid = document.getElementById('admin-profit-site-grid');
  if (siteGrid) {
    const periods = [
      { key: 'day', label: pc.periodDay },
      { key: 'week', label: pc.periodWeek },
      { key: 'month', label: pc.periodMonth },
      { key: 'all', label: pc.periodAll }
    ];
    siteGrid.innerHTML = periods.map(({ key, label }) => {
      const b = data?.site?.[key] || { stakes: 0, payouts: 0, profit: 0, profit_rate: null, bets_count: 0 };
      const tone = profitToneClass(b.profit);
      const rateTone = b.profit_rate == null ? 'flat' : profitToneClass(b.profit_rate);
      return `
        <div class="pro-profit-card ${period === key ? 'active-period' : ''}" data-profit-card-period="${key}" style="cursor:pointer;">
          <div class="pro-profit-card-top">
            <small>${escapeHtml(label)}</small>
            <span class="profit-rate-badge mono ${rateTone}" dir="ltr">${escapeHtml(fmtProfitRate(b.profit_rate))}</span>
          </div>
          <strong class="pro-profit-val mono ${tone}" dir="ltr">${escapeHtml(fmtSignedIqd(b.profit))}</strong>
          <div class="pro-profit-meta">
            <div>${escapeHtml(pc.wageredLbl)}: <span class="mono" dir="ltr">${formatIqd(b.stakes || 0)}</span></div>
            <div>${escapeHtml(pc.payoutsLbl)}: <span class="mono" dir="ltr">${formatIqd(b.payouts || 0)}</span></div>
            <div>${escapeHtml(pc.betsLbl)}: <span class="mono">${Number(b.bets_count || 0).toLocaleString()}</span></div>
          </div>
        </div>
      `;
    }).join('');

    siteGrid.querySelectorAll('[data-profit-card-period]').forEach((card) => {
      card.addEventListener('click', () => {
        state.adminProfitPeriod = card.dataset.profitCardPeriod;
        document.querySelectorAll('[data-profit-period]').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.profitPeriod === state.adminProfitPeriod);
        });
        renderAdminProfitPage();
        if (typeof refreshPerUserProfits === 'function') refreshPerUserProfits(state.adminProfitPeriod);
      });
    });
  }

  const splitGrid = document.getElementById('admin-profit-split-grid');
  if (splitGrid) {
    const dBucket = data?.direct_players?.[period] || { stakes: 0, payouts: 0, profit: 0, profit_rate: null, bets_count: 0 };
    const naBucket = data?.normal_admins_total?.[period] || { stakes: 0, payouts: 0, profit: 0, profit_rate: null, bets_count: 0 };
    const buildSplitCard = (title, sub, b) => {
      const tone = profitToneClass(b.profit);
      const rTone = b.profit_rate == null ? 'flat' : profitToneClass(b.profit_rate);
      return `
        <div class="pro-profit-card">
          <div class="pro-profit-card-top">
            <small>${escapeHtml(title)}</small>
            <span class="profit-rate-badge mono ${rTone}" dir="ltr">${escapeHtml(pc.profitRateLbl)}: ${escapeHtml(fmtProfitRate(b.profit_rate))}</span>
          </div>
          <strong class="pro-profit-val mono ${tone}" dir="ltr">${escapeHtml(fmtSignedIqd(b.profit))}</strong>
          <div class="pro-profit-meta">${escapeHtml(sub)}</div>
          <div class="pro-profit-meta">
            ${escapeHtml(pc.wageredLbl)}: <span class="mono" dir="ltr">${formatIqd(b.stakes || 0)}</span> •
            ${escapeHtml(pc.payoutsLbl)}: <span class="mono" dir="ltr">${formatIqd(b.payouts || 0)}</span> •
            ${escapeHtml(pc.betsLbl)}: <span class="mono">${Number(b.bets_count || 0).toLocaleString()}</span>
          </div>
        </div>
      `;
    };
    splitGrid.innerHTML =
      buildSplitCard(pc.directPlayersProfit, pc.directPlayersSub, dBucket) +
      buildSplitCard(pc.normalAdminsProfit, pc.normalAdminsSub, naBucket);
  }

  const naListEl = document.getElementById('admin-profit-na-list');
  if (naListEl) {
    const q = (state.adminProfitSearch || '').trim().toLowerCase();
    const rows = (data?.normal_admins || []).filter((na) => {
      if (!q) return true;
      return (
        String(na.display_name || '').toLowerCase().includes(q) ||
        String(na.username || '').toLowerCase().includes(q) ||
        String(na.email || '').toLowerCase().includes(q)
      );
    });

    if (!rows.length) {
      naListEl.innerHTML = `<p class="panel-copy" style="margin:0;">${escapeHtml(pc.noProfitNormalAdmins)}</p>`;
      return;
    }

    rows.sort((a, b) => Number(b?.[period]?.profit || 0) - Number(a?.[period]?.profit || 0));

    naListEl.innerHTML = rows.map((na) => {
      const cur = na?.[period] || { stakes: 0, payouts: 0, profit: 0, profit_rate: null, bets_count: 0 };
      const dayB = na?.day || { profit: 0, profit_rate: null };
      const weekB = na?.week || { profit: 0, profit_rate: null };
      const monthB = na?.month || { profit: 0, profit_rate: null };
      const tone = profitToneClass(cur.profit);
      const rTone = cur.profit_rate == null ? 'flat' : profitToneClass(cur.profit_rate);
      return `
        <div class="ledger-card">
          <div class="card-header-row">
            <div>
              <strong>${escapeHtml(na.display_name || na.username || 'Normal Admin')}</strong>
              ${na.username ? `<span class="muted-small">(@${escapeHtml(na.username)})</span>` : ''}
            </div>
            <span class="profit-rate-badge mono ${rTone}" dir="ltr">${escapeHtml(pc.profitRateLbl)}: ${escapeHtml(fmtProfitRate(cur.profit_rate))}</span>
          </div>
          <div class="card-header-row" style="margin-top:5px;">
            <span class="muted-small">${escapeHtml(na.email || '')} • ${Number(na.users_count || 0)} ${escapeHtml(pc.createdUsersLbl)} • ${escapeHtml(pc.usersBalLbl)}: <strong class="mono">${formatIqd(na.users_balance_total || 0)}</strong></span>
            <strong class="pro-profit-val mono ${tone}" style="font-size:15px;" dir="ltr">${escapeHtml(fmtSignedIqd(cur.profit))}</strong>
          </div>
          <div class="pro-profit-meta" style="margin-top:4px;">
            ${escapeHtml(pc.wageredLbl)}: <span class="mono" dir="ltr">${formatIqd(cur.stakes || 0)}</span> •
            ${escapeHtml(pc.payoutsLbl)}: <span class="mono" dir="ltr">${formatIqd(cur.payouts || 0)}</span> •
            ${escapeHtml(pc.betsLbl)}: <span class="mono">${Number(cur.bets_count || 0).toLocaleString()}</span> •
            ${escapeHtml(pc.limitLbl)}: <span class="mono gold-label" dir="ltr">${formatIqd(na.admin_balance || 0)}</span>
          </div>
          <div class="pro-profit-na-mini-row">
            <div class="pro-profit-mini-chip">
              <small>${escapeHtml(pc.periodDay)} (${escapeHtml(fmtProfitRate(dayB.profit_rate))})</small>
              <strong class="mono ${profitToneClass(dayB.profit) === 'pos' ? 'emerald-text' : (profitToneClass(dayB.profit) === 'neg' ? 'coral-text' : '')}" dir="ltr">${escapeHtml(fmtSignedIqd(dayB.profit))}</strong>
            </div>
            <div class="pro-profit-mini-chip">
              <small>${escapeHtml(pc.periodWeek)} (${escapeHtml(fmtProfitRate(weekB.profit_rate))})</small>
              <strong class="mono ${profitToneClass(weekB.profit) === 'pos' ? 'emerald-text' : (profitToneClass(weekB.profit) === 'neg' ? 'coral-text' : '')}" dir="ltr">${escapeHtml(fmtSignedIqd(weekB.profit))}</strong>
            </div>
            <div class="pro-profit-mini-chip">
              <small>${escapeHtml(pc.periodMonth)} (${escapeHtml(fmtProfitRate(monthB.profit_rate))})</small>
              <strong class="mono ${profitToneClass(monthB.profit) === 'pos' ? 'emerald-text' : (profitToneClass(monthB.profit) === 'neg' ? 'coral-text' : '')}" dir="ltr">${escapeHtml(fmtSignedIqd(monthB.profit))}</strong>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }
}

// Event bindings for 2 finance boxes & profit analytics page
document.getElementById('pro-box-normal-admins')?.addEventListener('click', () => {
  if (state.isProAdmin) switchAdminPage('normal-admins');
});
document.getElementById('pro-box-direct-players')?.addEventListener('click', () => {
  if (state.isProAdmin) switchAdminPage('users');
});
document.querySelectorAll('[data-profit-period]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.adminProfitPeriod = btn.dataset.profitPeriod || 'month';
    document.querySelectorAll('[data-profit-period]').forEach((b) => {
      b.classList.toggle('active', b.dataset.profitPeriod === state.adminProfitPeriod);
    });
    renderAdminProfitPage();
    if (typeof refreshPerUserProfits === 'function') refreshPerUserProfits(state.adminProfitPeriod);
  });
});
document.getElementById('admin-profit-na-search')?.addEventListener('input', (e) => {
  state.adminProfitSearch = e.target.value || '';
  renderAdminProfitPage();
});
document.getElementById('btn-admin-refresh-profit')?.addEventListener('click', async () => {
  if (!state.isProAdmin) return;
  const [profitData, finance] = await Promise.all([
    loadAdminProfitAnalytics().catch(() => null),
    loadAdminFinanceOverview().catch(() => null),
    typeof refreshPerUserProfits === 'function' ? refreshPerUserProfits(state.adminProfitPeriod).catch(() => null) : Promise.resolve(null)
  ]);
  if (profitData) state.adminProfitAnalytics = profitData;
  if (finance) state.adminFinanceOverview = finance;
  renderProFinanceBoxes();
  renderAdminProfitPage();
});

applyProFinanceLanguage(currentLang);

// ============================================================================
// ADMIN PRO: SPORTSBOOK V2 (MATCH LIVE PITCH • MARKETS • BET BUILDER • CONTROL)
// ============================================================================
var fbState = {
  tab: 'matches',
  country: '',
  league: 'all_top',
  date: '',
  status: 'all',
  betFilter: 'open',
  betSearch: '',
  betDateFrom: '',
  betDateTo: '',
  expandedBetIds: new Set(),
  search: '',
  loading: false,
  error: '',
  matches: [],
  failedLeagues: [],
  fetchedAt: '',
  viaBackendProxy: false,
  refreshTimer: null,
  liveTimer: null,
  liveClockTimer: null,
  liveStatSnapshot: new Map(),
  livePitchTimeline: new Map(),
  seenPitchEventTs: new Map(),
  detailAccordionOpen: new Map(),
  _detailTouchBusyUntil: 0,
  _detailRenderSig: '',
  marketSearch: '',
  marketSearchOpen: false,
  detailPrevOdds: new Map(),
  detailOddsDir: new Map(),
  activeInsights: null,
  htSlideIdx: 0,
  htSlideManual: false,
  slipPollTimer: null,
  betScoresTimer: null,
  _betScoresLoading: false,
  _betScoreCacheLoaded: false,
  betScoreCache: new Map(),
  _slipVerifying: false,
  _oddsConfirmPending: false,
  consecutiveFeedFailures: 0,
  adminMatchSearch: '',
  bookingCodeViewOpen: false,
  bookingCodeExpired: false,
  bookingCodeExpiresAt: null,
  admAnalyticsData: null,
  admAnalyticsFilter: 'all',
  admAnalyticsSearch: '',
  slip: [],
  sim: { balance: 1000000, bets: [] },
  serverBets: [],
  serverBetsAvailable: false,
  settings: { ...DEFAULT_SPORTSBOOK_SETTINGS, real_money_enabled: true, bet_builder_real_money_enabled: true, provider_mode: 'live', max_daily_payout_iqd: 25000000 },
  favorites: new Set(),
  oddsHistory: new Map(),
  activeMatch: null,
  activeDetail: null,
  activeStandings: null,
  liveTab: 'markets', // 'pitch' | 'stats' | 'events' | 'lineups' | 'table' | 'markets'
  trackerTab: 'pitch', // 'pitch' | 'stats' | 'events' | 'lineups' | 'hide'
  marketCat: 'all',
  viewMode: 'home',   // 'home' (/overview, upcoming only) | 'live' (/livefootbalsport, live only)
  liveTotalCount: 0,
  manualLockedMatches: new Set(),
  liveEventLocks: new Map(),     // matchId -> { lockedUntil, reason }
  lastScoreSnapshot: new Map(),  // matchId -> { h, a, redH, redA }
  loadedUid: '',
  groupBy: 'league',
  lgTab: 'top',
  lgCollapsed: false,
  sport: 'football',
  marketView: '1x2',
  expandedMatchIds: new Set(),
  expandedDetails: new Map(),
  expandedCat: new Map(),
  providerStatus: null,
  activeBookingCode: '',
  myLeagues: new Set(),
  collapsedLeagues: new Set(),
  _leagueAutoCollapseKey: '',
  slipMode: 'multiple',
  adminLeagues: [],
  adminLeaguesFilter: 'all',
  adminLeaguesSearch: '',
  adminLeaguesLoading: false,
  adminOddsPreview: null,
  adminOddsSearch: '',
  adminOddsLoading: false
};

const sbAdapter = createSportsbookAdapter({
  getMode: () => (typeof fbState !== 'undefined' && fbState?.settings?.provider_mode) || 'live',
  liveFetchBoard: (params) => fetchFootballScoreboard(params),
  liveFetchDetail: (lg, id, fresh, hintMatch = null) => fetchMatchDetail(lg, id, fresh, hintMatch)
});

function getFbCopy(lang = currentLang) {
  const dict = {
    en: {
      navSportsbook: 'Sportsbook',
      tileTitle: 'Sportsbook',
      tileSub: 'Live Matches • Odds • Betslip',
      offlineMsg: 'You appear to be offline — showing cached matches when available.',
      staleMsg: 'Live updates delayed — odds paused briefly.',
      allCountries: '🌍 All Countries',
      pageTitle: 'Match odds',
      walletLbl: 'Balance',
      realWalletLbl: 'Balance',
      settleBtn: 'Settle',
      matrixSummary: 'Admin Provider Status Matrix',
      tabHome: 'Home',
      tabMatches: 'Home',
      tabSlip: (n) => `Slip (${n})`,
      tabBets: () => 'Bets',
      tabControl: 'Settings',
      tabMonitor: 'Monitor',
      allTopLeagues: 'Top Leagues',
      fltAll: 'All', fltLive: 'Live', fltPre: 'Today', fltPost: 'FT', fltFav: '★',
      searchPh: 'Enter Team or Championship name',
      favBarLbl: 'Favourites',
      betCodeLbl: 'Bet Code',
      betCodePh: 'kedbw',
      loadBtn: 'Open',
      byLeague: 'By League',
      byTime: 'By Time',
      topLeaguesTab: 'TOP LEAGUES',
      myLeaguesTab: 'MY LEAGUES',
      advFilters: 'Filters (Country • League • Date)',
      loading: 'Loading live matches...',
      emptyMatches: 'No matches found for this filter.',
      fetchErr: 'Could not load matches right now. Please retry.',
      retryBtn: 'Retry',
      noOdds: 'Open match for more markets.',
      moreMarketsLbl: 'Full match markets →',
      statsBtn: 'Match Live →',
      sportUnavail: (sp) => `No live feed is currently active for ${sp}.`,
      homeLbl: '1', drawLbl: 'X', awayLbl: '2',
      overLbl: (l) => `O ${l}`, underLbl: (l) => `U ${l}`,
      spHomeLbl: (l) => `H ${l > 0 ? '+' : ''}${l}`, spAwayLbl: (l) => `A ${l > 0 ? '+' : ''}${l}`,
      emptySlip: 'Tap any odds button to add selections to your betslip.',
      stakeLbl: 'Stake', oddsLbl: 'Total odds', retLbl: 'Total Win',
      totalStakeLbl: 'Total stake', acceptOddsLbl: 'Accept odds changes',
      singleMode: 'Single', multipleMode: 'Multiple', systemMode: 'System',
      clearBtn: 'Clear all', placeBtn: 'Place Bet', placeRealBtn: 'Place Bet',
      badStake: (min) => `Enter a valid stake (min ${Number(min).toLocaleString('en-US')} IQD).`,
      noBalance: 'Insufficient IQD balance for this stake.',
      betPlaced: (id) => `Bet ${id} placed successfully.`,
      savedCodeMsg: (c) => `Booking code saved: ${c}`,
      loadedCodeMsg: (c, n) => `Loaded ${n} selection(s) from code ${c}.`,
      badCodeMsg: 'Booking code not found or expired.',
      emptyBets: 'No bets yet.',
      detailTitle: 'Match Live',
      loadingDetail: 'Loading match centre...',
      halfCornersTitle: 'Corners (1H / 2H / Total)',
      chFirst: '1st Half', chSecond: '2nd Half', chTotal: 'Full Match',
      chUnavailable: '1H/2H corner split unavailable for this match.',
      chApproxNote: 'Derived from match commentary.',
      chExactNote: 'Verified from play-by-play commentary.',
      teamStatsTitle: 'Match Statistics',
      noStats: 'Statistics are not available yet.',
      eventsTitle: 'Events & Timeline',
      playersTitle: 'Player Stats',
      unavailTitle: 'Settlement Notice',
      unavailBody: 'Official results settle winning selections automatically once the match finishes. Postponed or cancelled matches are voided.',
      settledMsg: (n) => `Checked open bets: ${n} settled.`,
      demoBanner: 'DEMO MODE — Sample fixtures & virtual funds only. Real wallet is untouched.',
      demoBadge: 'DEMO',
      virtualWalletLbl: 'Demo Balance',
      sideSportsTitle: 'Sports',
      sideLeaguesTitle: 'Popular Competitions',
      byFeatured: 'Featured',
      liveDisabledMsg: 'Live betting is currently disabled by Admin Pro.',
      upcomingDisabledMsg: 'Upcoming fixtures are currently disabled by Admin Pro.',
      relatedTitle: 'Related Matches',
      slipTitle: 'BET SLIP',
      oddsChangeLbl: 'Odds Change',
      detailTabs: { pitch: 'Pitch', stats: 'Stats', events: 'Events', lineups: 'Lineups', table: 'Table', markets: 'Markets' },
      marketCats: { all: 'All', main: 'Main', builder: 'Bet Builder', goals: 'Goals', corners: 'Corners', cards: 'Cards', half: '1st / 2nd Half', scorers: 'Scorers', period: 'Periods', props: 'Props' },
      marketNames: {
        '1X2': '1x2 Match Result', MATCH_WINNER: 'Match Winner', DOUBLE_CHANCE: 'Double Chance', DC: 'Double Chance',
        DRAW_NO_BET: 'Draw No Bet', DNB: 'Draw No Bet', BTTS: 'Both Teams To Score', GOALS_OU: 'Total Goals', OU: 'Total', TOTAL: 'Total',
        ASIAN_HANDICAP: 'Asian Handicap', EUROPEAN_HANDICAP: 'European Handicap', CORRECT_SCORE: 'Correct Score',
        HT_FT: 'Half Time / Full Time', H1_RESULT: '1st Half Result', H2_RESULT: '2nd Half Result',
        CORNERS_OU: 'Total Corners', CORNERS_HANDICAP: 'Asian Corners Handicap', TEAM_HOME_CORNERS_OU: 'Home Corners', TEAM_AWAY_CORNERS_OU: 'Away Corners',
        CORNERS_H1_OU: '1st Half Corners', CORNERS_H2_OU: '2nd Half Corners', NEXT_CORNER: 'Next Corner', RACE_TO_CORNERS: 'Race to Corners', CORNER_BANDS: 'Corner Bands',
        CARDS_OU: 'Total Cards', YELLOW_CARDS_OU: 'Yellow Cards', RED_CARD_YES_NO: 'Red Card', TEAM_HOME_CARDS_OU: 'Home Cards', TEAM_AWAY_CARDS_OU: 'Away Cards',
        FIRST_CARD: 'First Card', PLAYER_CARD: 'Player to Receive Card',
        FIRST_GOAL: 'First Goal', LAST_GOAL: 'Last Goal', NEXT_GOAL_TIME: 'Next Goal Time',
        TEAM_HOME_OU: 'Home Team Total', TEAM_AWAY_OU: 'Away Team Total', H1_GOALS_OU: '1st Half Goals', H2_GOALS_OU: '2nd Half Goals',
        ANYTIME_SCORER: 'Anytime Goalscorer', FIRST_SCORER: 'First Goalscorer',
        QUARTER_WINNER: 'Quarter Winner', SET_WINNER: 'Set Winner', PERIOD_WINNER: 'Period Winner',
        CORRECT_SET_SCORE: 'Correct Set Score', TOP_BATSMAN: 'Top Batsman', TOP_BOWLER: 'Top Bowler', SPREAD: 'Handicap'
      },
      sports: { live: 'Live', football: 'Football', basketball: 'Basketball', tennis: 'Tennis', volleyball: 'Volleyball', hockey: 'Hockey', american_football: 'NFL', cricket: 'Cricket', table_tennis: 'T. Tennis' },
      statNames: {
        possession: 'Possession', corners: 'Corners', shots: 'Shots', shotsOnTarget: 'Shots on Target',
        blockedShots: 'Blocked Shots', offsides: 'Offsides', yellowCards: 'Yellow Cards',
        redCards: 'Red Cards', fouls: 'Fouls', saves: 'Saves', passes: 'Passes',
        accuratePasses: 'Accurate Passes', crosses: 'Crosses', tackles: 'Tackles',
        interceptions: 'Interceptions', clearances: 'Clearances'
      },
      featNames: {
        leagues: 'Worldwide Leagues & Standings',
        live_prematch: 'Live Matches & Prematch Fixtures',
        match_tracker: 'Live SVG Pitch Tracker',
        lineups: 'Lineups & Formations',
        match_odds: 'Provider Match Odds',
        corners_total: 'Full-Match Corners',
        corners_halves: '1st-Half & 2nd-Half Corners',
        shots: 'Shots & Shots on Target',
        offsides: 'Offsides',
        cards: 'Yellow & Red Cards',
        player_stats: 'Player Match Stats',
        props_odds: 'Derived Prop Markets',
        scorer_odds: 'Commercial Scorer Odds & Sub-Second Feed'
      }
    },
    ckb: {
      navSportsbook: 'سپۆرتسبووک',
      tileTitle: 'سپۆرتسبووک',
      tileSub: 'یارییە زیندووەکان • ئۆدز • سلیپ',
      offlineMsg: 'ئینتەرنێت نەماوە — داتای کاشکراو پیشان دەدرێت.',
      staleMsg: 'نوێکردنەوەی زیندوو دواکەوتووە — ئۆدزەکان کاتی ڕاگیراون.',
      allCountries: '🌍 هەموو وڵاتەکان',
      pageTitle: 'ئۆدزی یارییەکان',
      walletLbl: 'باڵانس',
      realWalletLbl: 'باڵانس',
      settleBtn: 'یەکلاکردنەوە',
      matrixSummary: 'دۆخی سەرچاوەکانی داتا (ئەدمین)',
      tabHome: 'سەرەکی',
      tabMatches: 'سەرەکی',
      tabSlip: (n) => `سلیپ (${n})`,
      tabBets: () => 'گرەوەکان',
      tabControl: 'ڕێکخستن',
      tabMonitor: 'چاودێری',
      allTopLeagues: 'خولە بەناوبانگەکان',
      fltAll: 'هەمووی', fltLive: 'زیندوو', fltPre: 'ئەمڕۆ', fltPost: 'کۆتایی', fltFav: '★',
      searchPh: 'ناوی تیپ یان خول بنووسە',
      favBarLbl: 'دڵخوازەکان',
      betCodeLbl: 'کۆدی گرەو',
      betCodePh: 'kedbw',
      loadBtn: 'کردنەوە',
      byLeague: 'بەپێی خول',
      byTime: 'بەپێی کات',
      topLeaguesTab: 'خولە سەرەکییەکان',
      myLeaguesTab: 'خولەکانم',
      advFilters: 'فلتەر (وڵات • خول • بەروار)',
      loading: 'یارییە زیندووەکان دەهێنرێن...',
      emptyMatches: 'هیچ یارییەک نەدۆزرایەوە.',
      fetchErr: 'ئێستا نەتوانرا یارییەکان بهێنرێن.',
      retryBtn: 'دووبارە هەوڵبدەرەوە',
      noOdds: 'یاری بکەرەوە بۆ بینینی هەموو بازاڕەکان.',
      moreMarketsLbl: 'هەموو بازاڕەکانی یاری →',
      statsBtn: 'یاریگای زیندوو →',
      sportUnavail: (sp) => `ئێستا فیدی زیندوو بۆ ${sp} بەردەست نییە.`,
      homeLbl: '1', drawLbl: 'X', awayLbl: '2',
      overLbl: (l) => `سەر ${l}`, underLbl: (l) => `بن ${l}`,
      spHomeLbl: (l) => `H ${l > 0 ? '+' : ''}${l}`, spAwayLbl: (l) => `A ${l > 0 ? '+' : ''}${l}`,
      emptySlip: 'هەر ئۆدزێک هەڵبژێرە بۆ زیادکردن بۆ سلیپ.',
      stakeLbl: 'بڕ', oddsLbl: 'کۆی ئۆدز', retLbl: 'بردنەوەی گشتی',
      totalStakeLbl: 'کۆی گرەو', acceptOddsLbl: 'قەبووڵکردنی گۆڕانی ئۆدز',
      singleMode: 'تاک', multipleMode: 'تێکەڵ', systemMode: 'سیستەم',
      clearBtn: 'سڕینەوە', placeBtn: 'گرەوکردن', placeRealBtn: 'گرەوکردن',
      badStake: (min) => `بڕێکی دروست بنووسە (لانیکەم ${Number(min).toLocaleString('en-US')} IQD).`,
      noBalance: 'باڵانسی IQD بەس نییە.',
      betPlaced: (id) => `گرەوی ${id} بە سەرکەوتوویی تۆمارکرا.`,
      savedCodeMsg: (c) => `کۆدی گرەو پاشەکەوت کرا: ${c}`,
      loadedCodeMsg: (c, n) => `${n} هەڵبژاردن لە کۆدی ${c} هێنرا.`,
      badCodeMsg: 'کۆدی گرەو نەدۆزرایەوە یان بەسەرچووە.',
      emptyBets: 'هێشتا هیچ گرەوێک نییە.',
      detailTitle: 'یاریگای زیندوو',
      loadingDetail: 'زانیارییەکانی یاری دەهێنرێن...',
      halfCornersTitle: 'کۆڕنەرەکان (گێمی ١ / گێمی ٢ / کۆ)',
      chFirst: 'گێمی ١', chSecond: 'گێمی ٢', chTotal: 'کۆی گشتی',
      chUnavailable: 'دابەشکردنی کۆڕنەر بەردەست نییە.',
      chApproxNote: 'لە ڕاپۆرتی یاری وەرگیراوە.',
      chExactNote: 'پشتڕاستکراوە لە ڕاپۆرتی فەرمی.',
      teamStatsTitle: 'ئاماری یاری',
      noStats: 'ئامار هێشتا بەردەست نییە.',
      eventsTitle: 'ڕووداوەکانی یاری',
      playersTitle: 'ئاماری یاریزانان',
      unavailTitle: 'تێبینی یەکلاکردنەوە',
      unavailBody: 'ئەنجامە فەرمییەکان دوای کۆتایی یاری گرەوەکان یەکلایی دەکەنەوە. یارییە دواخراو یان هەڵوەشاوەکان گەڕێنرێنەوە.',
      settledMsg: (n) => `${n} گرەو یەکلاکرانەوە.`,
      demoBanner: 'دۆخی دیمۆ (DEMO) — یاری و پارەی تاقیکاری تەنها. جزدانی ڕاستەقینە دەستکاری ناکرێت.',
      demoBadge: 'DEMO',
      virtualWalletLbl: 'باڵانسی دیمۆ',
      sideSportsTitle: 'وەرزشەکان',
      sideLeaguesTitle: 'خولە بەناوبانگەکان',
      byFeatured: 'دیاریکراو',
      liveDisabledMsg: 'گرەوی زیندوو ئێستا لەلایەن ئەدمینەوە داخراوە.',
      upcomingDisabledMsg: 'یارییە داهاتووەکان ئێستا لەلایەن ئەدمینەوە داخراون.',
      relatedTitle: 'یارییە پەیوەندیدارەکان',
      slipTitle: 'سلیپی گرەو',
      oddsChangeLbl: 'گۆڕانی ئۆدز',
      detailTabs: { pitch: 'یاریگا', stats: 'ئامار', events: 'ڕووداو', lineups: 'پێکهاتە', table: 'خشتە', markets: 'بازاڕەکان' },
      marketCats: { all: 'هەمووی', main: 'سەرەکی', builder: 'بێت بیڵدەر', goals: 'گۆڵەکان', corners: 'کۆڕنەر', cards: 'کارتەکان', half: 'گێمی ١ / ٢', scorers: 'گۆڵکاران', period: 'گێم/چارەک', props: 'تایبەت' },
      marketNames: {
        '1X2': 'ئەنجامی ١X٢', MATCH_WINNER: 'براوەی یاری', DOUBLE_CHANCE: 'شانسی دووانە', DC: 'شانسی دووانە',
        DRAW_NO_BET: 'بێ یەکسانبوون', DNB: 'بێ یەکسانبوون', BTTS: 'هەردوو تیپ گۆڵ تۆمار بکەن', GOALS_OU: 'کۆی گۆڵەکان', OU: 'کۆی گشتی', TOTAL: 'کۆی گشتی',
        ASIAN_HANDICAP: 'هاندیکاپی ئاسیایی', EUROPEAN_HANDICAP: 'هاندیکاپی ئەورووپی', CORRECT_SCORE: 'ئەنجامی دروست',
        HT_FT: 'گێمی یەکەم / کۆتایی', H1_RESULT: 'ئەنجامی گێمی ١', H2_RESULT: 'ئەنجامی گێمی ٢',
        CORNERS_OU: 'کۆی کۆڕنەرەکان', CORNERS_HANDICAP: 'هاندیکاپی کۆڕنەر', TEAM_HOME_CORNERS_OU: 'کۆڕنەری خاوەن یاریگا', TEAM_AWAY_CORNERS_OU: 'کۆڕنەری میوان',
        CORNERS_H1_OU: 'کۆڕنەری گێمی ١', CORNERS_H2_OU: 'کۆڕنەری گێمی ٢', NEXT_CORNER: 'کۆڕنەری داهاتوو', RACE_TO_CORNERS: 'پێشبڕکێی کۆڕنەر', CORNER_BANDS: 'مەودای کۆڕنەر',
        CARDS_OU: 'کۆی کارتەکان', YELLOW_CARDS_OU: 'کارتی زەرد', RED_CARD_YES_NO: 'کارتی سوور', TEAM_HOME_CARDS_OU: 'کارتی خاوەن یاریگا', TEAM_AWAY_CARDS_OU: 'کارتی میوان',
        FIRST_CARD: 'یەکەم کارت', PLAYER_CARD: 'کارت بۆ یاریزان',
        FIRST_GOAL: 'یەکەم گۆڵ', LAST_GOAL: 'دواین گۆڵ', NEXT_GOAL_TIME: 'کاتی گۆڵی داهاتوو',
        TEAM_HOME_OU: 'گۆڵی خاوەن یاریگا', TEAM_AWAY_OU: 'گۆڵی میوان', H1_GOALS_OU: 'گۆڵی گێمی ١', H2_GOALS_OU: 'گۆڵی گێمی ٢',
        ANYTIME_SCORER: 'گۆڵکار لە هەر کاتێک', FIRST_SCORER: 'یەکەم گۆڵکار',
        QUARTER_WINNER: 'براوەی چارەک', SET_WINNER: 'براوەی سێت', PERIOD_WINNER: 'براوەی گێم',
        CORRECT_SET_SCORE: 'ئەنجامی سێتەکان', TOP_BATSMAN: 'باشترین باتسمان', TOP_BOWLER: 'باشترین بۆوڵەر', SPREAD: 'هاندیکاپ'
      },
      sports: { live: 'زیندوو', football: 'تۆپی پێ', basketball: 'باسکەتبۆڵ', tennis: 'تێنس', volleyball: 'ڤۆڵیبۆڵ', hockey: 'هۆکی', american_football: 'فوتبۆڵی ئەمریکی', cricket: 'کریکیت', table_tennis: 'تێنسی سەر مێز' },
      statNames: {
        possession: 'کۆنترۆڵی تۆپ', corners: 'کۆڕنەر', shots: 'شوت', shotsOnTarget: 'شوت بۆ گۆڵ',
        blockedShots: 'شوتی بلۆککراو', offsides: 'ئۆفساید', yellowCards: 'کارتی زەرد',
        redCards: 'کارتی سوور', fouls: 'فوول', saves: 'سەیڤ', passes: 'پاس',
        accuratePasses: 'پاسی دروست', crosses: 'کرۆس', tackles: 'تاکڵ',
        interceptions: 'بڕینی تۆپ', clearances: 'دوورخستنەوە'
      },
      featNames: {
        leagues: 'خولەکان و خشتەی ڕیزبەندی',
        live_prematch: 'یارییە زیندوو و پێشوەختەکان',
        match_tracker: 'یاریگای زیندووی SVG',
        lineups: 'پێکهاتە و یاریزانان',
        match_odds: 'ئۆدزی سەرچاوە',
        corners_total: 'کۆی کۆڕنەر',
        corners_halves: 'کۆڕنەری گێمی ١ و ٢',
        shots: 'شوت و شوت بۆ گۆڵ',
        offsides: 'ئۆفساید',
        cards: 'کارتی زەرد و سوور',
        player_stats: 'ئاماری یاریزانان',
        props_odds: 'بازاڕەکانی تر',
        scorer_odds: 'ئۆدزی گۆڵکاری بازرگانی'
      }
    },
    kmr: {
      navSportsbook: 'سپۆرتسبووک',
      tileTitle: 'سپۆرتسبووک',
      tileSub: 'یاریێن زیندی • ئۆدز • سلیپ',
      offlineMsg: 'ئینتەرنێت نینە — داتایێن کاشکری دهێنە نیشاندان.',
      staleMsg: 'نوێکرن دواکەتیە — ئۆدز ب کاتی هاتنە ڕاگرتن.',
      allCountries: '🌍 هەمی وەلات',
      pageTitle: 'ئۆدزێن یارییان',
      walletLbl: 'باڵانس',
      realWalletLbl: 'باڵانس',
      settleBtn: 'یەکلاکرن',
      matrixSummary: 'ڕەوشا ژێدەرێن داتایێ (ئەدمین)',
      tabHome: 'سەرەکی',
      tabMatches: 'سەرەکی',
      tabSlip: (n) => `سلیپ (${n})`,
      tabBets: () => 'گرەو',
      tabControl: 'ڕێکخستن',
      tabMonitor: 'چاودێری',
      allTopLeagues: 'لیگێن سەرەکی',
      fltAll: 'هەمی', fltLive: 'زیندی', fltPre: 'ئەڤرۆ', fltPost: 'خلاس', fltFav: '★',
      searchPh: 'ناڤێ تیپێ یان لیگێ بنڤیسە',
      favBarLbl: 'دڵخواز',
      betCodeLbl: 'کۆدێ گرەوێ',
      betCodePh: 'kedbw',
      loadBtn: 'ڤەکرن',
      byLeague: 'ب لیگ',
      byTime: 'ب دەم',
      topLeaguesTab: 'لیگێن سەرەکی',
      myLeaguesTab: 'لیگێن من',
      advFilters: 'فلتەر (وەلات • لیگ • بەروار)',
      loading: 'یاریێن زیندی دهێنە ئینان...',
      emptyMatches: 'چ یاری نەهاتنە دیتن.',
      fetchErr: 'نوکە یاری نەهاتنە ئینان.',
      retryBtn: 'دوبارە هەولبدە',
      noOdds: 'یاریێ ڤەکە بو دیتنا هەمی بازاڕان.',
      moreMarketsLbl: 'هەمی بازاڕێن یاریێ →',
      statsBtn: 'یاریگایا زیندی →',
      sportUnavail: (sp) => `نوکە فیدا زیندی بو ${sp} نینە.`,
      homeLbl: '1', drawLbl: 'X', awayLbl: '2',
      overLbl: (l) => `سەر ${l}`, underLbl: (l) => `بن ${l}`,
      spHomeLbl: (l) => `H ${l > 0 ? '+' : ''}${l}`, spAwayLbl: (l) => `A ${l > 0 ? '+' : ''}${l}`,
      emptySlip: 'هەر ئۆدزەکێ هەلبژێرە بو سلیپێ.',
      stakeLbl: 'بڕ', oddsLbl: 'کۆمێ ئۆدزان', retLbl: 'بردنەوا گشتی',
      totalStakeLbl: 'کۆمێ گرەوێ', acceptOddsLbl: 'قەبوولکرنا گوهۆڕینا ئۆدزێ',
      singleMode: 'تاک', multipleMode: 'تێکەڵ', systemMode: 'سیستەم',
      clearBtn: 'پاقژکرن', placeBtn: 'گرەوکرن', placeRealBtn: 'گرەوکرن',
      badStake: (min) => `بڕەکێ دروست بنڤیسە (کێمتر ژ ${Number(min).toLocaleString('en-US')} IQD نەبیت).`,
      noBalance: 'باڵانسێ تە یێ IQD تێرا ناکەت.',
      betPlaced: (id) => `گرەوێ ${id} ب سەرکەفتی هاتە تۆمارکرن.`,
      savedCodeMsg: (c) => `کۆدێ گرەوێ هاتە پاراستن: ${c}`,
      loadedCodeMsg: (c, n) => `${n} هەلبژارتن ژ کۆدێ ${c} هاتنە ئینان.`,
      badCodeMsg: 'کۆدێ گرەوێ نەهاتە دیتن یان ب سەرڤە چوویە.',
      emptyBets: 'هێشتا چ گرەو نینن.',
      detailTitle: 'یاریگایا زیندی',
      loadingDetail: 'زانیاریێن یاریێ دهێنە ئینان...',
      halfCornersTitle: 'کۆڕنەر (نیڤا ١ / نیڤا ٢ / کۆم)',
      chFirst: 'نیڤا ١', chSecond: 'نیڤا ٢', chTotal: 'کۆم',
      chUnavailable: 'دابەشکرنا کۆڕنەران بەردەست نینە.',
      chApproxNote: 'ژ ڕاپۆرتا یاریێ.',
      chExactNote: 'پشتڕاستکری ژ ڕاپۆرتا فەرمی.',
      teamStatsTitle: 'ئامارێن یاریێ',
      noStats: 'ئامار هێشتا نینن.',
      eventsTitle: 'ڕوودانێن یاریێ',
      playersTitle: 'ئامارێن یاریزانان',
      unavailTitle: 'تێبینییا یەکلاکرنێ',
      unavailBody: 'ئەنجامێن فەرمی پشتی بدویماهیک هاتنا یاریێ گرەوان یەکلا دکەن. یاریێن پاشئێخستی یان هەلوەشاندی دێ هێنە زڤڕاندن.',
      settledMsg: (n) => `${n} گرەو هاتنە یەکلاکرن.`,
      demoBanner: 'ڕەوشا دیمۆ (DEMO) — یاری و پارێ تاقیکاری بتنێ. جزدانێ ڕاستەقینە ناهێتە گوهۆڕین.',
      demoBadge: 'DEMO',
      virtualWalletLbl: 'باڵانسێ دیمۆ',
      sideSportsTitle: 'وەرزش',
      sideLeaguesTitle: 'لیگێن بەرنیاس',
      byFeatured: 'بژارکری',
      liveDisabledMsg: 'گرەوێ زیندی نوکە ژ لایێ ئەدمینڤە هاتیە گرتن.',
      upcomingDisabledMsg: 'یاریێن داهاتی نوکە ژ لایێ ئەدمینڤە هاتینە گرتن.',
      relatedTitle: 'یاریێن پەیوەندیدار',
      slipTitle: 'سلیپا گرەوێ',
      oddsChangeLbl: 'گوهۆڕینا ئۆدزێ',
      detailTabs: { pitch: 'یاریگا', stats: 'ئامار', events: 'ڕوودان', lineups: 'پێکهاتە', table: 'خشتە', markets: 'بازاڕ' },
      marketCats: { all: 'هەمی', main: 'سەرەکی', builder: 'بێت بیڵدەر', goals: 'گۆڵ', corners: 'کۆڕنەر', cards: 'کارت', half: 'نیڤا ١ / ٢', scorers: 'گۆڵکەر', period: 'نیڤ/چارەک', props: 'تایبەت' },
      marketNames: {
        '1X2': 'ئەنجامێ ١X٢', MATCH_WINNER: 'براوەی یاریێ', DOUBLE_CHANCE: 'شانسا دووانە', DC: 'شانسا دووانە',
        DRAW_NO_BET: 'بێ وەکهەڤی', DNB: 'بێ وەکهەڤی', BTTS: 'هەردوو تیپ گۆڵ تۆمار بکەن', GOALS_OU: 'کۆمێ گۆڵان', OU: 'کۆم', TOTAL: 'کۆم',
        ASIAN_HANDICAP: 'هاندیکاپێ ئاسیایی', EUROPEAN_HANDICAP: 'هاندیکاپێ ئەورووپی', CORRECT_SCORE: 'ئەنجامێ دروست',
        HT_FT: 'نیڤا ١ / بدویماهیک', H1_RESULT: 'ئەنجامێ نیڤا ١', H2_RESULT: 'ئەنجامێ نیڤا ٢',
        CORNERS_OU: 'کۆمێ کۆڕنەران', CORNERS_HANDICAP: 'هاندیکاپێ کۆڕنەران', TEAM_HOME_CORNERS_OU: 'کۆڕنەرێن مال', TEAM_AWAY_CORNERS_OU: 'کۆڕنەرێن مێڤان',
        CORNERS_H1_OU: 'کۆڕنەرێن نیڤا ١', CORNERS_H2_OU: 'کۆڕنەرێن نیڤا ٢', NEXT_CORNER: 'کۆڕنەرێ داهاتی', RACE_TO_CORNERS: 'پێشبرکێیا کۆڕنەران', CORNER_BANDS: 'سنوورێ کۆڕنەران',
        CARDS_OU: 'کۆمێ کارتان', YELLOW_CARDS_OU: 'کارتا زەر', RED_CARD_YES_NO: 'کارتا سۆر', TEAM_HOME_CARDS_OU: 'کارتێن مال', TEAM_AWAY_CARDS_OU: 'کارتێن مێڤان',
        FIRST_CARD: 'ئێکەم کارت', PLAYER_CARD: 'کارت بو یاریزانێ',
        FIRST_GOAL: 'ئێکەم گۆڵ', LAST_GOAL: 'دووماهی گۆڵ', NEXT_GOAL_TIME: 'دەمێ گۆڵا داهاتی',
        TEAM_HOME_OU: 'گۆڵێن مال', TEAM_AWAY_OU: 'گۆڵێن مێڤان', H1_GOALS_OU: 'گۆڵێن نیڤا ١', H2_GOALS_OU: 'گۆڵێن نیڤا ٢',
        ANYTIME_SCORER: 'گۆڵکەر د هەر دەمەکی دا', FIRST_SCORER: 'ئێکەم گۆڵکەر',
        QUARTER_WINNER: 'براوەی چارەکێ', SET_WINNER: 'براوەی سێتێ', PERIOD_WINNER: 'براوەی گێمێ',
        CORRECT_SET_SCORE: 'ئەنجامێ سێتان', TOP_BATSMAN: 'باشترین باتسمان', TOP_BOWLER: 'باشترین بۆوڵەر', SPREAD: 'هاندیکاپ'
      },
      sports: { live: 'زیندی', football: 'تۆپا پێی', basketball: 'باسکەتبۆڵ', tennis: 'تێنس', volleyball: 'ڤۆڵیبۆڵ', hockey: 'هۆکی', american_football: 'فوتبۆڵا ئەمریکی', cricket: 'کریکیت', table_tennis: 'تێنسا مێزێ' },
      statNames: {
        possession: 'کۆنترۆڵا تەپێ', corners: 'کۆڕنەر', shots: 'شوت', shotsOnTarget: 'شوت بو گۆڵێ',
        blockedShots: 'شوتێن گرتی', offsides: 'ئۆفساید', yellowCards: 'کارتا زەر',
        redCards: 'کارتا سۆر', fouls: 'فوول', saves: 'سەیڤ', passes: 'پاس',
        accuratePasses: 'پاسێن دروست', crosses: 'کرۆس', tackles: 'تاکڵ',
        interceptions: 'بڕین', clearances: 'دوورکرن'
      },
      featNames: {
        leagues: 'لیگ و خشتێ ڕیزبەندیێ',
        live_prematch: 'یاریێن زیندی و پێشوەخت',
        match_tracker: 'یاریگایا SVG یا زیندی',
        lineups: 'پێکهاتە و یاریزان',
        match_odds: 'ئۆدزێن ژێدەری',
        corners_total: 'کۆمێ کۆڕنەران',
        corners_halves: 'کۆڕنەرێن نیڤا ١ و ٢',
        shots: 'شوت و شوت بو گۆڵێ',
        offsides: 'ئۆفساید',
        cards: 'کارتێن زەر و سۆر',
        player_stats: 'ئامارێن یاریزانان',
        props_odds: 'بازاڕێن دی',
        scorer_odds: 'ئۆدزێن بازرگانی یێن گۆڵکەری'
      }
    },
    ar: {
      navSportsbook: 'الرياضة',
      tileTitle: 'المراهنات الرياضية',
      tileSub: 'مباريات مباشرة • احتمالات • قسيمة',
      offlineMsg: 'لا يوجد اتصال — يتم عرض البيانات المخزنة مؤقتاً.',
      staleMsg: 'تأخر التحديث المباشر — تم إيقاف الاحتمالات مؤقتاً.',
      allCountries: '🌍 جميع الدول',
      pageTitle: 'احتمالات المباريات',
      walletLbl: 'الرصيد',
      realWalletLbl: 'الرصيد',
      settleBtn: 'تسوية',
      matrixSummary: 'حالة مزودي البيانات (للإدارة)',
      tabHome: 'الرئيسية',
      tabMatches: 'الرئيسية',
      tabSlip: (n) => `القسيمة (${n})`,
      tabBets: () => 'رهاناتي',
      tabControl: 'الإعدادات',
      tabMonitor: 'المراقبة',
      allTopLeagues: 'أبرز الدوريات',
      fltAll: 'الكل', fltLive: 'مباشر', fltPre: 'اليوم', fltPost: 'انتهت', fltFav: '★',
      searchPh: 'أدخل اسم الفريق أو البطولة',
      favBarLbl: 'المفضلة',
      betCodeLbl: 'كود الرهان',
      betCodePh: 'kedbw',
      loadBtn: 'فتح',
      byLeague: 'حسب الدوري',
      byTime: 'حسب الوقت',
      topLeaguesTab: 'أبرز الدوريات',
      myLeaguesTab: 'دورياتي',
      advFilters: 'فلاتر (الدولة • الدوري • التاريخ)',
      loading: 'جارٍ تحميل المباريات المباشرة...',
      emptyMatches: 'لا توجد مباريات مطابقة.',
      fetchErr: 'تعذر تحميل المباريات حالياً.',
      retryBtn: 'إعادة المحاولة',
      noOdds: 'افتح المباراة لعرض جميع الأسواق.',
      moreMarketsLbl: 'جميع أسواق المباراة ←',
      statsBtn: 'ملعب مباشر ←',
      sportUnavail: (sp) => `لا يوجد بث مباشر متاح حالياً لـ ${sp}.`,
      homeLbl: '1', drawLbl: 'X', awayLbl: '2',
      overLbl: (l) => `أكثر ${l}`, underLbl: (l) => `أقل ${l}`,
      spHomeLbl: (l) => `H ${l > 0 ? '+' : ''}${l}`, spAwayLbl: (l) => `A ${l > 0 ? '+' : ''}${l}`,
      emptySlip: 'اضغط على أي احتمال لإضافته إلى القسيمة.',
      stakeLbl: 'المبلغ', oddsLbl: 'إجمالي الاحتمال', retLbl: 'الربح المتوقع',
      totalStakeLbl: 'إجمالي الرهان', acceptOddsLbl: 'قبول تغيّر الاحتمالات',
      singleMode: 'فردي', multipleMode: 'متعدد', systemMode: 'نظام',
      clearBtn: 'مسح الكل', placeBtn: 'تأكيد الرهان', placeRealBtn: 'تأكيد الرهان',
      badStake: (min) => `أدخل مبلغاً صحيحاً (الحد الأدنى ${Number(min).toLocaleString('en-US')} IQD).`,
      noBalance: 'رصيد IQD غير كافٍ.',
      betPlaced: (id) => `تم تسجيل الرهان ${id} بنجاح.`,
      savedCodeMsg: (c) => `تم حفظ كود الحجز: ${c}`,
      loadedCodeMsg: (c, n) => `تم تحميل ${n} اختيار من الكود ${c}.`,
      badCodeMsg: 'كود الحجز غير موجود أو منتهي الصلاحية.',
      emptyBets: 'لا توجد رهانات بعد.',
      detailTitle: 'ملعب مباشر',
      loadingDetail: 'جارٍ تحميل تفاصيل المباراة...',
      halfCornersTitle: 'الركنيات (الشوط ١ / الشوط ٢ / الإجمالي)',
      chFirst: 'الشوط ١', chSecond: 'الشوط ٢', chTotal: 'الإجمالي',
      chUnavailable: 'تفصيل ركنيات الشوط الأول والثاني غير متوفر.',
      chApproxNote: 'مأخوذ من تعليق المباراة.',
      chExactNote: 'موثق من التعليق الرسمي.',
      teamStatsTitle: 'إحصائيات المباراة',
      noStats: 'الإحصائيات غير متوفرة بعد.',
      eventsTitle: 'أحداث المباراة',
      playersTitle: 'إحصائيات اللاعبين',
      unavailTitle: 'ملاحظة التسوية',
      unavailBody: 'تتم تسوية الرهانات تلقائياً وفق النتائج الرسمية بعد انتهاء المباراة. المباريات المؤجلة أو الملغاة تُحتسب ملغاة (Refund).',
      settledMsg: (n) => `تمت تسوية ${n} رهان.`,
      demoBanner: 'الوضع التجريبي (DEMO) — مباريات وأرصدة افتراضية فقط. المحفظة الحقيقية غير متأثرة.',
      demoBadge: 'DEMO',
      virtualWalletLbl: 'رصيد التجربة',
      sideSportsTitle: 'الرياضات',
      sideLeaguesTitle: 'البطولات الشهيرة',
      byFeatured: 'المميزة',
      liveDisabledMsg: 'المراهنة المباشرة معطلة حالياً من الإدارة.',
      upcomingDisabledMsg: 'المباريات القادمة معطلة حالياً من الإدارة.',
      relatedTitle: 'مباريات ذات صلة',
      slipTitle: 'قسيمة الرهان',
      oddsChangeLbl: 'تغيّر الاحتمال',
      detailTabs: { pitch: 'الملعب', stats: 'الإحصائيات', events: 'الأحداث', lineups: 'التشكيلات', table: 'الترتيب', markets: 'الأسواق' },
      marketCats: { all: 'الكل', main: 'الأساسية', builder: 'منشئ الرهان', goals: 'الأهداف', corners: 'الركنيات', cards: 'البطاقات', half: 'الشوط ١ / ٢', scorers: 'الهدافون', period: 'الفترات', props: 'خاصة' },
      marketNames: {
        '1X2': 'نتيجة المباراة 1X2', MATCH_WINNER: 'الفائز بالمباراة', DOUBLE_CHANCE: 'الفرصة المزدوجة', DC: 'الفرصة المزدوجة',
        DRAW_NO_BET: 'التعادل لا رهان', DNB: 'التعادل لا رهان', BTTS: 'كلا الفريقين يسجل', GOALS_OU: 'إجمالي الأهداف', OU: 'الإجمالي', TOTAL: 'الإجمالي',
        ASIAN_HANDICAP: 'الهانديكاب الآسيوي', EUROPEAN_HANDICAP: 'الهانديكاب الأوروبي', CORRECT_SCORE: 'النتيجة الصحيحة',
        HT_FT: 'الشوط الأول / النهاية', H1_RESULT: 'نتيجة الشوط ١', H2_RESULT: 'نتيجة الشوط ٢',
        CORNERS_OU: 'إجمالي الركنيات', CORNERS_HANDICAP: 'هانديكاب الركنيات', TEAM_HOME_CORNERS_OU: 'ركنيات المضيف', TEAM_AWAY_CORNERS_OU: 'ركنيات الضيف',
        CORNERS_H1_OU: 'ركنيات الشوط ١', CORNERS_H2_OU: 'ركنيات الشوط ٢', NEXT_CORNER: 'الركنية القادمة', RACE_TO_CORNERS: 'السباق للركنيات', CORNER_BANDS: 'نطاق الركنيات',
        CARDS_OU: 'إجمالي البطاقات', YELLOW_CARDS_OU: 'البطاقات الصفراء', RED_CARD_YES_NO: 'بطاقة حمراء', TEAM_HOME_CARDS_OU: 'بطاقات المضيف', TEAM_AWAY_CARDS_OU: 'بطاقات الضيف',
        FIRST_CARD: 'البطاقة الأولى', PLAYER_CARD: 'لاعب يتلقى بطاقة',
        FIRST_GOAL: 'الهدف الأول', LAST_GOAL: 'الهدف الأخير', NEXT_GOAL_TIME: 'وقت الهدف القادم',
        TEAM_HOME_OU: 'أهداف المضيف', TEAM_AWAY_OU: 'أهداف الضيف', H1_GOALS_OU: 'أهداف الشوط ١', H2_GOALS_OU: 'أهداف الشوط ٢',
        ANYTIME_SCORER: 'مسجل في أي وقت', FIRST_SCORER: 'المسجل الأول',
        QUARTER_WINNER: 'الفائز بالربع', SET_WINNER: 'الفائز بالمجموعة', PERIOD_WINNER: 'الفائز بالشوط',
        CORRECT_SET_SCORE: 'نتيجة المجموعات', TOP_BATSMAN: 'أفضل ضارب', TOP_BOWLER: 'أفضل رامي', SPREAD: 'الهانديكاب'
      },
      sports: { live: 'مباشر', football: 'كرة القدم', basketball: 'كرة السلة', tennis: 'تنس', volleyball: 'الكرة الطائرة', hockey: 'الهوكي', american_football: 'كرة القدم الأمريكية', cricket: 'الكريكت', table_tennis: 'تنس الطاولة' },
      statNames: {
        possession: 'الاستحواذ', corners: 'الركنيات', shots: 'التسديدات', shotsOnTarget: 'على المرمى',
        blockedShots: 'تسديدات مسدودة', offsides: 'التسلل', yellowCards: 'بطاقات صفراء',
        redCards: 'بطاقات حمراء', fouls: 'الأخطاء', saves: 'التصديات', passes: 'التمريرات',
        accuratePasses: 'تمريرات دقيقة', crosses: 'العرضيات', tackles: 'الافتكاك',
        interceptions: 'اعتراضات', clearances: 'إبعاد'
      },
      featNames: {
        leagues: 'الدوريات العالمية والترتيب',
        live_prematch: 'المباريات المباشرة والمجدولة',
        match_tracker: 'متتبع الملعب المباشر SVG',
        lineups: 'التشكيلات والأساسيون',
        match_odds: 'احتمالات المزود',
        corners_total: 'إجمالي الركنيات',
        corners_halves: 'ركنيات الشوط ١ و ٢',
        shots: 'التسديدات وعلى المرمى',
        offsides: 'التسلل',
        cards: 'البطاقات الصفراء والحمراء',
        player_stats: 'إحصائيات اللاعبين',
        props_odds: 'أسواق مشتقة',
        scorer_odds: 'احتمالات الهدافين التجارية'
      }
    }
  };
  return dict[lang] || dict.en;
}

function isDemoSportsbookMode() {
  return typeof fbState !== 'undefined' && fbState?.settings?.provider_mode === 'demo';
}

function isRealMoneyMode() {
  if (isDemoSportsbookMode()) return false;
  if (typeof fbState === 'undefined' || !fbState?.settings) return true;
  return fbState.settings.real_money_enabled !== false;
}

function activeCurrency() {
  return isDemoSportsbookMode() ? 'vIQD' : 'IQD';
}

function fmtMoneySb(n) {
  return `${Math.round(Number(n || 0)).toLocaleString('en-US')} ${activeCurrency()}`;
}

function activeSportsbookBalance() {
  if (isDemoSportsbookMode()) {
    return Math.max(0, Math.round(Number(fbState?.sim?.balance ?? 1000000)));
  }
  if (typeof balanceStore !== 'undefined') {
    return Math.max(0, Math.round(Number(balanceStore.balance || 0)));
  }
  return 0;
}

function recordOddsMovement(key, val) {
  const n = Number(val);
  if (!Number.isFinite(n) || n <= 1 || typeof fbState === 'undefined' || !fbState?.oddsHistory) return '';
  const prev = fbState.oddsHistory.get(key);
  fbState.oddsHistory.set(key, n);
  if (prev === undefined || Math.abs(n - prev) < 0.01) return '';
  return n > prev ? 'up' : 'down';
}

function stopFootballAutoRefresh() {
  if (typeof fbState !== 'undefined' && fbState?.refreshTimer) {
    clearInterval(fbState.refreshTimer);
    fbState.refreshTimer = null;
  }
}

function stopFootballLiveModalPolling() {
  if (typeof fbState !== 'undefined' && fbState?.liveTimer) {
    clearInterval(fbState.liveTimer);
    fbState.liveTimer = null;
  }
  if (typeof fbState !== 'undefined' && fbState?.liveClockTimer) {
    clearInterval(fbState.liveClockTimer);
    fbState.liveClockTimer = null;
  }
}

function getMatchAutoLock(matchId) {
  const rec = fbState.liveEventLocks?.get(String(matchId));
  if (!rec) return null;
  if (Date.now() >= rec.lockedUntil) {
    fbState.liveEventLocks.delete(String(matchId));
    return null;
  }
  return rec;
}

function lockMatchTemporarily(matchId, reason = 'LIVE EVENT') {
  const id = String(matchId || '');
  if (!id) return;
  const cdSec = Math.max(15, Math.min(90, Number(fbState.settings?.suspend_cooldown_seconds || 30)));
  const lockedUntil = Date.now() + cdSec * 1000;
  fbState.liveEventLocks.set(id, { lockedUntil, reason });
  // Auto-unlock UI once cooldown finishes
  setTimeout(() => {
    const cur = fbState.liveEventLocks.get(id);
    if (cur && cur.lockedUntil <= Date.now()) {
      fbState.liveEventLocks.delete(id);
      if (state.activeNavTab === 'sportsbook') renderFootballMatches();
      if (fbState.activeMatch && String(fbState.activeMatch.id) === id && !document.getElementById('fb-match-detail-modal')?.classList.contains('hidden')) {
        renderFootballLiveModal();
      }
    }
  }, cdSec * 1000 + 200);
}

function inspectLiveEventChanges(matches) {
  let triggered = false;
  const cfg = fbState.settings || {};
  for (const m of (matches || [])) {
    if (m.state !== 'in') continue;
    const id = String(m.id);
    const h = Number.isFinite(Number(m.home?.score)) ? Number(m.home.score) : 0;
    const a = Number.isFinite(Number(m.away?.score)) ? Number(m.away.score) : 0;
    const redH = Number(m.liveMeta?.redH || 0);
    const redA = Number(m.liveMeta?.redA || 0);
    const prev = fbState.lastScoreSnapshot.get(id);
    if (prev) {
      if (cfg.auto_suspend_on_goal !== false && (h > prev.h || a > prev.a)) {
        lockMatchTemporarily(id, 'GOAL');
        triggered = true;
      } else if (cfg.auto_suspend_on_red !== false && (redH > prev.redH || redA > prev.redA)) {
        lockMatchTemporarily(id, 'RED CARD');
        triggered = true;
      }
    }
    fbState.lastScoreSnapshot.set(id, { h, a, redH, redA });
  }
  if (triggered) {
    settlePendingFootballSimBets({ silent: true }).catch(() => {});
  }
}

function pushLivePitchEvent(matchId, ev) {
  const id = String(matchId);
  const arr = fbState.livePitchTimeline.get(id) || [];
  arr.push({ ...ev, ts: Date.now() });
  if (arr.length > 30) arr.splice(0, arr.length - 30);
  fbState.livePitchTimeline.set(id, arr);
}

function inspectDetailLiveEvents(match, detail) {
  if (!match || !detail || detail.state !== 'in') return;
  const id = String(match.id);
  const cfg = fbState.settings || {};
  const h = Number.isFinite(Number(detail.home?.score)) ? Number(detail.home.score) : 0;
  const a = Number.isFinite(Number(detail.away?.score)) ? Number(detail.away.score) : 0;
  const hSt = detail.rawStatsMap?.home || {};
  const aSt = detail.rawStatsMap?.away || {};
  const corH = Number.isFinite(Number(hSt.wonCorners)) ? Number(hSt.wonCorners) : 0;
  const corA = Number.isFinite(Number(aSt.wonCorners)) ? Number(aSt.wonCorners) : 0;
  const ycH = Number.isFinite(Number(hSt.yellowCards)) ? Number(hSt.yellowCards) : 0;
  const ycA = Number.isFinite(Number(aSt.yellowCards)) ? Number(aSt.yellowCards) : 0;
  const rcH = Number.isFinite(Number(hSt.redCards)) ? Number(hSt.redCards) : 0;
  const rcA = Number.isFinite(Number(aSt.redCards)) ? Number(aSt.redCards) : 0;
  const sotH = Number.isFinite(Number(hSt.shotsOnTarget)) ? Number(hSt.shotsOnTarget) : 0;
  const sotA = Number.isFinite(Number(aSt.shotsOnTarget)) ? Number(aSt.shotsOnTarget) : 0;
  const shH = Number.isFinite(Number(hSt.shotsTotal)) ? Number(hSt.shotsTotal) : 0;
  const shA = Number.isFinite(Number(aSt.shotsTotal)) ? Number(aSt.shotsTotal) : 0;
  const fkH = Number.isFinite(Number(hSt.freeKicks)) ? Number(hSt.freeKicks) : (Number.isFinite(Number(aSt.fouls)) ? Number(aSt.fouls) : 0);
  const fkA = Number.isFinite(Number(aSt.freeKicks)) ? Number(aSt.freeKicks) : (Number.isFinite(Number(hSt.fouls)) ? Number(hSt.fouls) : 0);
  const offH = Number.isFinite(Number(hSt.offsides)) ? Number(hSt.offsides) : 0;
  const offA = Number.isFinite(Number(aSt.offsides)) ? Number(aSt.offsides) : 0;
  const clk = formatDetailClockText(detail, match) || '';
  const prev = fbState.lastScoreSnapshot.get(id);
  const pStat = fbState.liveStatSnapshot.get(id);
  if (prev) {
    if (h > prev.h) {
      pushLivePitchEvent(id, { type: 'goal', label: 'GOAL!', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 92, y: 50 });
      if (cfg.auto_suspend_on_goal !== false) lockMatchTemporarily(id, 'GOAL');
      settlePendingFootballSimBets({ silent: true }).catch(() => {});
    } else if (a > prev.a) {
      pushLivePitchEvent(id, { type: 'goal', label: 'GOAL!', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 8, y: 50 });
      if (cfg.auto_suspend_on_goal !== false) lockMatchTemporarily(id, 'GOAL');
      settlePendingFootballSimBets({ silent: true }).catch(() => {});
    }
    if (rcH > prev.redH) {
      pushLivePitchEvent(id, { type: 'red', label: 'Red Card', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 38, y: 42 });
      if (cfg.auto_suspend_on_red !== false) lockMatchTemporarily(id, 'RED CARD');
    } else if (rcA > prev.redA) {
      pushLivePitchEvent(id, { type: 'red', label: 'Red Card', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 62, y: 58 });
      if (cfg.auto_suspend_on_red !== false) lockMatchTemporarily(id, 'RED CARD');
    }
  }
  if (pStat) {
    if (corH > pStat.corH) {
      pushLivePitchEvent(id, { type: 'corner', label: 'Corner Kick', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 97, y: 8 });
    } else if (corA > pStat.corA) {
      pushLivePitchEvent(id, { type: 'corner', label: 'Corner Kick', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 3, y: 92 });
    }
    if (ycH > pStat.ycH) {
      pushLivePitchEvent(id, { type: 'yellow', label: 'Yellow Card', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 42, y: 64 });
    } else if (ycA > pStat.ycA) {
      pushLivePitchEvent(id, { type: 'yellow', label: 'Yellow Card', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 58, y: 36 });
    }
    if (sotH > (pStat.sotH || 0)) {
      pushLivePitchEvent(id, { type: 'shot_on_target', label: 'Shot on Target', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 84, y: 44 });
    } else if (sotA > (pStat.sotA || 0)) {
      pushLivePitchEvent(id, { type: 'shot_on_target', label: 'Shot on Target', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 16, y: 56 });
    } else if (shH > (pStat.shH || 0)) {
      pushLivePitchEvent(id, { type: 'shot_off_target', label: 'Shot off Target', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 82, y: 34 });
    } else if (shA > (pStat.shA || 0)) {
      pushLivePitchEvent(id, { type: 'shot_off_target', label: 'Shot off Target', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 18, y: 66 });
    } else if (offH > (pStat.offH || 0)) {
      pushLivePitchEvent(id, { type: 'offside', label: 'Offside', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 76, y: 50 });
    } else if (offA > (pStat.offA || 0)) {
      pushLivePitchEvent(id, { type: 'offside', label: 'Offside', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 24, y: 50 });
    } else if (fkH > (pStat.fkH || 0)) {
      pushLivePitchEvent(id, { type: 'free_kick', label: 'Free Kick', side: 'home', clock: clk, team: match.home?.name || 'Home', x: 68, y: 42 });
    } else if (fkA > (pStat.fkA || 0)) {
      pushLivePitchEvent(id, { type: 'free_kick', label: 'Free Kick', side: 'away', clock: clk, team: match.away?.name || 'Away', x: 32, y: 58 });
    }
  }
  // Check latest play-by-play event for VAR or Penalty
  const lastEv = (detail.pitchEvents || []).slice(-1)[0];
  if (lastEv) {
    if (cfg.auto_suspend_on_var !== false && lastEv.type === 'var') lockMatchTemporarily(id, 'VAR CHECK');
    else if (cfg.auto_suspend_on_penalty !== false && lastEv.type === 'penalty') lockMatchTemporarily(id, 'PENALTY');
  }
  fbState.lastScoreSnapshot.set(id, { h, a, redH: rcH, redA: rcA });
  fbState.liveStatSnapshot.set(id, { h, a, corH, corA, ycH, ycA, rcH, rcA, sotH, sotA, shH, shA, fkH, fkA, offH, offA });
}

function startFootballAutoRefresh() {
  stopFootballAutoRefresh();
  if (!state.user || !state.isProAdmin || state.activeNavTab !== 'sportsbook') return;
  const intervalMs = fbState.viewMode === 'live' ? 6_000 : 30_000;
  fbState.refreshTimer = setInterval(() => {
    if (!state.user || !state.isProAdmin || state.activeNavTab !== 'sportsbook') {
      stopFootballAutoRefresh();
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      updateFootballOfflineBanner();
      return;
    }
    updateStaleFeedBanner();
    if (!fbState.loading && fbState.tab === 'matches') {
      loadFootballBoard(fbState.viewMode === 'live', { liveOnly: fbState.viewMode === 'live', silent: true });
    }
    // Automatic background bet settlement for EVERY open bet!
    settlePendingFootballSimBets({ silent: true }).catch(() => {});
  }, intervalMs);
}

function formatDetailClockText(detail, match) {
  const meta = detail?.matchClockMeta;
  const metaPeriod = `${meta?.period || ''} ${meta?.periodId || ''}`.toLowerCase();
  const isSecondHalf = /\b(2nd|second|2h|overtime|extra)\b/i.test(metaPeriod);
  const isMetaHt = /\b(ht|half[\s_-]*time|halftime|interval|break|pause)\b/i.test(metaPeriod)
    || (!isSecondHalf && meta && meta.running === false && Number.isFinite(meta.minute) && meta.minute >= 45 && meta.minute <= 46);
  const isLive = (detail?.state || match?.state) === 'in';
  const clockRunning = isLive && Boolean(meta?.running) && !isMetaHt;
  const isPost = !clockRunning && Boolean(detail?.completed || (detail?.state || match?.state) === 'post' || fbState.activeInsights?.isFt);
  if (isPost) return 'FT';
  if (!isLive) return match?.date ? formatShortMatchDate(match.date) : (detail?.statusDetail || match?.statusDetail || '');
  if (!clockRunning && (fbState.activeInsights?.isHt || isMetaHt || /\b(ht|half[\s_-]*time|halftime|interval|break)\b/i.test(`${detail?.clock || ''} ${detail?.statusDetail || ''} ${detail?.periodId || ''}`))) return 'HT';
  if (meta) {
    if (isMetaHt) return 'HT';
    if (Number.isFinite(meta.minute) && meta.minute >= 0) {
      const elapsedSec = meta.running ? Math.max(0, Math.floor((Date.now() - Number(meta.syncedAt || Date.now())) / 1000)) : 0;
      let totSec = (meta.minute * 60) + (Number(meta.second) || 0) + elapsedSec;
      // Keep running clock monotonic within the same half so a brief cached poll never snaps the timer backwards
      const midKey = String(detail?.id || match?.id || '');
      const halfBucket = isSecondHalf || meta.minute >= 46 ? '2H' : '1H';
      if (midKey && meta.running) {
        if (!(fbState.liveClockFloor instanceof Map)) fbState.liveClockFloor = new Map();
        const prev = fbState.liveClockFloor.get(midKey);
        if (prev && prev.half === halfBucket && (Date.now() - prev.ts) < 90_000 && prev.totSec > totSec && (prev.totSec - totSec) <= 45) {
          totSec = prev.totSec;
        }
        fbState.liveClockFloor.set(midKey, { half: halfBucket, totSec, ts: Date.now() });
      }
      const mm = Math.floor(totSec / 60);
      const ss = totSec % 60;
      const isEt = /\b(extra|et|ot|overtime)\b/i.test(metaPeriod);
      if (!isEt && mm > 90 && (isSecondHalf || mm >= 91)) {
        const stopMin = Math.min(9, mm - 90);
        return `90+${stopMin}'`;
      }
      return `${mm}:${String(ss).padStart(2, '0')}`;
    }
  }
  const rawClk = String(detail?.clock || match?.clock || 'LIVE').trim();
  const stopMatch = rawClk.match(/^90\+(\d{1,2})'?$/);
  if (stopMatch) {
    const sm = Number(stopMatch[1]);
    if (sm > 9) return `90+9'`;
  }
  return rawClk;
}

function recordDetailOddsDirections(match, detail) {
  if (!match || !detail) return;
  const groups = buildSportsbookMarkets(match, detail, fbState.settings);
  const now = Date.now();
  for (const g of groups) {
    for (const opt of (g.options || [])) {
      const key = `${match.id}|${g.marketKey}|${opt.pick}`;
      const newVal = Number(opt.odds);
      if (!Number.isFinite(newVal) || newVal <= 1) continue;
      const prevVal = fbState.detailPrevOdds.get(key);
      if (Number.isFinite(prevVal) && Math.abs(newVal - prevVal) >= 0.01) {
        fbState.detailOddsDir.set(key, { dir: newVal > prevVal ? 'up' : 'down', expiresAt: now + 6000 });
      }
      fbState.detailPrevOdds.set(key, newVal);
    }
  }
}

function startFootballLiveModalPolling() {
  stopFootballLiveModalPolling();
  const modal = document.getElementById('fb-match-detail-modal');
  if (!modal || modal.classList.contains('hidden') || !fbState.activeMatch || !state.user) return;
  // Smooth 1-second live clock ticker (exact Bet365 / Draggonbet feel)
  fbState.liveClockTimer = setInterval(() => {
    if (!fbState.activeMatch || !fbState.activeDetail || modal.classList.contains('hidden') || document.hidden) return;
    if ((fbState.activeDetail.state || fbState.activeMatch.state) !== 'in') return;
    const clkTxt = formatDetailClockText(fbState.activeDetail, fbState.activeMatch);
    const el = document.getElementById('db-live-clock-val');
    if (el) el.textContent = clkTxt;
    const el3d = document.getElementById('db-3d-clock-val');
    if (el3d) el3d.textContent = clkTxt;
  }, 1000);
  // Fast 3.5-second real-time live odds & Kambi liveStatistics polling
  let busy = false;
  fbState.liveTimer = setInterval(async () => {
    if (!state.user || !fbState.activeMatch || modal.classList.contains('hidden')) {
      stopFootballLiveModalPolling();
      return;
    }
    if (busy || document.hidden || (navigator && navigator.onLine === false)) return;
    if (fbState.activeMatch.state === 'post') return;
    busy = true;
    try {
      const fresh = await fetchMatchDetail(fbState.activeMatch.leagueSlug, fbState.activeMatch.id, fbState.activeMatch.state === 'in', fbState.activeMatch);
      recordDetailOddsDirections(fbState.activeMatch, fresh);
      fbState.activeDetail = fresh;
      const freshPeriodLow = `${fresh.matchClockMeta?.period || ''} ${fresh.periodId || ''} ${fresh.statusDetail || ''}`.toLowerCase();
      const freshRunning = fresh.state === 'in' && Boolean(fresh.matchClockMeta?.running) && !/\b(ht|half[\s_-]*time|halftime)\b/.test(freshPeriodLow);
      if (fbState.activeInsights) {
        if (freshRunning) {
          fbState.activeInsights.isHt = false;
          fbState.activeInsights.isFt = false;
          fbState.activeInsights.statusText = '';
        } else if (fresh.completed || fresh.state === 'post') {
          fbState.activeInsights.isFt = true;
          fbState.activeInsights.isHt = false;
        }
      }
      inspectDetailLiveEvents(fbState.activeMatch, fresh);
      if (fresh.home?.score !== null) fbState.activeMatch.home.score = fresh.home.score;
      if (fresh.away?.score !== null) fbState.activeMatch.away.score = fresh.away.score;
      if (fresh.clock) fbState.activeMatch.clock = fresh.clock;
      if (fresh.matchClockMeta) fbState.activeMatch.matchClockMeta = fresh.matchClockMeta;
      fbState.activeMatch.feedLagSuspended = Boolean(fresh.feedLagSuspended);
      fbState.activeMatch.feedLagReason = fresh.feedLagReason || '';
      fbState.activeMatch.state = fresh.state;
      fbState.activeMatch.completed = fresh.completed;
      const bodyEl = document.getElementById('fb-detail-body');
      const isTouching = Date.now() < (fbState._detailTouchBusyUntil || 0);
      if (isTouching && bodyEl) {
        const clkEl = document.getElementById('db-live-clock-val');
        if (clkEl) clkEl.textContent = formatDetailClockText(fresh, fbState.activeMatch);
      } else if (!patchFootballLiveModalInPlace()) {
        const prevScroll = bodyEl ? bodyEl.scrollTop : 0;
        renderFootballLiveModal();
        if (bodyEl && prevScroll > 0) bodyEl.scrollTop = prevScroll;
      }
    } catch (_) {
    } finally {
      busy = false;
    }
  }, 2500);
}

function updateFootballOfflineBanner() {
  const banner = document.getElementById('fb-offline-banner');
  const txt = document.getElementById('fb-offline-text');
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (banner) banner.classList.toggle('hidden', !isOffline);
  if (txt) txt.textContent = getFbCopy().offlineMsg;
}

function updateStaleFeedBanner() {
  const banner = document.getElementById('fb-stale-banner');
  const txt = document.getElementById('fb-stale-text');
  if (!banner) return;
  const failures = Number(fbState.consecutiveFeedFailures || 0);
  const isStale = failures >= 3 && (typeof navigator === 'undefined' || navigator.onLine !== false);
  banner.classList.toggle('hidden', !isStale);
  if (txt && isStale) txt.textContent = getFbCopy().staleMsg;
}

function updateAdminModeBadge() {
  const isDemo = isDemoSportsbookMode();
  const badge = document.getElementById('sb-admin-mode-badge');
  if (badge) {
    badge.textContent = isDemo ? 'DEMO ADAPTER' : 'LIVE MODE';
    badge.className = `fb-status-chip ${isDemo ? 'model' : 'live'}`;
  }
  const demoBanner = document.getElementById('sb-demo-mode-banner');
  const demoText = document.getElementById('sb-demo-mode-text');
  const modePill = document.getElementById('sb-wallet-mode-pill');
  if (demoBanner) demoBanner.classList.toggle('hidden', !isDemo);
  if (demoText) demoText.textContent = getFbCopy().demoBanner;
  if (modePill) {
    modePill.classList.toggle('hidden', !isDemo);
    modePill.textContent = getFbCopy().demoBadge;
  }
}

const LAST_ROUTE_STORAGE_KEY = 'novakeno_last_route_v1';

function parseAppHashRoute(rawHash = '', rawPath = '', rawSearch = '') {
  try {
    const hashClean = String(rawHash !== '' ? rawHash : (window.location?.hash || '')).replace(/^#\/?/, '').trim();
    const pathClean = String(rawPath !== '' ? rawPath : (window.location?.pathname || '')).toLowerCase();
    const params = new URLSearchParams(rawSearch !== '' ? rawSearch : (window.location?.search || ''));
    const lower = hashClean.toLowerCase();

    const matchMatch = hashClean.match(/(?:^|\/)match\/([A-Za-z0-9_-]+)/i);
    const matchId = matchMatch ? matchMatch[1] : (params.get('match') || '');

    if (lower.startsWith('livefootbalsport') || pathClean.includes('/livefootbalsport')) {
      return { tab: 'sportsbook', sbView: 'live', sbTab: 'matches', betFilter: '', dashPage: '', matchId };
    }
    if (lower.startsWith('overview') || pathClean.includes('/overview')) {
      return { tab: 'sportsbook', sbView: 'home', sbTab: 'matches', betFilter: '', dashPage: '', matchId };
    }
    if (lower.startsWith('bets')) {
      const m = lower.match(/^bets(?:\/(open|settled|won|lost|cashout))?/);
      return { tab: 'sportsbook', sbView: 'home', sbTab: 'bets', betFilter: m?.[1] || 'open', dashPage: '', matchId };
    }
    if (lower.startsWith('sportsbook') || params.get('tab') === 'sportsbook') {
      return { tab: 'sportsbook', sbView: params.get('view') === 'live' ? 'live' : 'home', sbTab: 'matches', betFilter: '', dashPage: '', matchId };
    }
    if (lower.startsWith('match/') && matchId) {
      return { tab: 'sportsbook', sbView: 'live', sbTab: 'matches', betFilter: '', dashPage: '', matchId };
    }
    if (lower.startsWith('casino')) {
      const cg = hashClean.match(/^casino\/game\/([A-Za-z0-9_-]+)/i);
      return { tab: 'casino', casinoGameId: cg ? cg[1] : '', sbView: '', sbTab: '', betFilter: '', dashPage: '', matchId: '' };
    }
    if (lower.startsWith('admin')) {
      return { tab: 'admin', sbView: '', sbTab: '', betFilter: '', dashPage: '', matchId: '' };
    }
    if (lower.startsWith('dashboard')) {
      const dm = lower.match(/^dashboard(?:\/(overview|deposit|withdraw))?/);
      return { tab: 'dashboard', sbView: '', sbTab: '', betFilter: '', dashPage: dm?.[1] || 'overview', matchId: '' };
    }
    if (lower === 'keno' || lower === 'arena') {
      return { tab: 'arena', sbView: '', sbTab: '', betFilter: '', dashPage: '', matchId: '' };
    }
    return null;
  } catch (_) {
    return null;
  }
}

function captureInitialBootRoute() {
  const fromUrl = parseAppHashRoute();
  if (fromUrl) return fromUrl;
  try {
    const saved = sessionStorage.getItem(LAST_ROUTE_STORAGE_KEY);
    if (saved) return parseAppHashRoute(saved, '', '');
  } catch (_) {}
  return null;
}

function buildCurrentRouteHash() {
  const tab = state.activeNavTab || 'arena';
  if (tab === 'sportsbook') {
    const modal = document.getElementById('fb-match-detail-modal');
    const openMatchId = (modal && !modal.classList.contains('hidden') && fbState.activeMatch?.id)
      ? String(fbState.activeMatch.id)
      : '';
    let base = '#/overview';
    if (fbState.tab === 'bets') {
      base = `#/bets/${fbState.betFilter || 'open'}`;
    } else if (fbState.viewMode === 'live') {
      base = '#/livefootbalsport';
    }
    return openMatchId ? `${base}/match/${encodeURIComponent(openMatchId)}` : base;
  }
  if (tab === 'dashboard') {
    const p = state.dashPage || 'overview';
    return p === 'overview' ? '#/dashboard' : `#/dashboard/${p}`;
  }
  if (tab === 'casino') {
    const curHash = String(window.location?.hash || '');
    if (curHash.toLowerCase().startsWith('#/casino/game/')) return curHash;
    return '#/casino';
  }
  if (tab === 'admin') return '#/admin';
  return '#/keno';
}

function syncAppUrlRoute() {
  try {
    if (typeof window === 'undefined' || !window.history?.replaceState) return;
    const nextHash = buildCurrentRouteHash();
    if (window.location.hash !== nextHash) {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}${nextHash}`);
    }
    try { sessionStorage.setItem(LAST_ROUTE_STORAGE_KEY, nextHash); } catch (_) {}
  } catch (_) {}
}

function detectSportsbookRoute() {
  const r = parseAppHashRoute();
  if (!r || r.tab !== 'sportsbook') return null;
  return r.sbView || 'home';
}

function setSportsbookPageUrl(mode) {
  if (mode === 'live' || mode === 'home') fbState.viewMode = mode;
  syncAppUrlRoute();
}

function isSportsbookUrlRequested() {
  const r = parseAppHashRoute();
  return Boolean(r && r.tab === 'sportsbook');
}

function clearSportsbookUrlParam() {
  try {
    if (typeof window === 'undefined' || !window.history?.replaceState) return;
    const url = new URL(window.location.href);
    let changed = false;
    const r = parseAppHashRoute(url.hash, url.pathname, url.search);
    if (r && r.tab === 'sportsbook') { url.hash = '#/keno'; changed = true; }
    if (url.searchParams.get('tab') === 'sportsbook') { url.searchParams.delete('tab'); changed = true; }
    if (changed) window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  } catch (_) {}
}

function buildMatchStubForRoute(matchId, hint = null) {
  const cleanId = String(matchId || '').trim();
  const hit = (fbState.matches || []).find((m) => String(m.id) === cleanId);
  if (hit) return hit;
  // Recover cached match snapshot saved when modal was opened (prevents "Home vs Away" on refresh!)
  let ssHint = null;
  try {
    const raw = sessionStorage.getItem(`nk_last_match_${cleanId}`);
    if (raw) ssHint = JSON.parse(raw);
  } catch (_) {}
  if (ssHint && ssHint.home?.name && ssHint.away?.name) {
    return { ...ssHint, id: cleanId };
  }
  // Also search user's bets for rich team names & league metadata
  let betSel = null;
  try {
    const allBets = getCombinedBetsList();
    for (const b of allBets) {
      const s = (b.selections || []).find((x) => String(x.match_id || x.matchId || '') === cleanId);
      if (s) { betSel = s; break; }
    }
  } catch (_) {}
  const homeName = hint?.homeName || hint?.home_name || betSel?.home_name || betSel?.homeName || 'Home';
  const awayName = hint?.awayName || hint?.away_name || betSel?.away_name || betSel?.awayName || 'Away';
  const scoreInfo = betSel ? getBetSelectionScoreInfo(betSel, null) : null;
  const st = hint?.state || scoreInfo?.state || 'in';
  return {
    id: cleanId,
    rawEventId: cleanId.replace(/^(kb_|sf_)/, ''),
    sport: hint?.sport || betSel?.sport || 'football',
    leagueSlug: hint?.leagueSlug || betSel?.league_slug || betSel?.leagueSlug || 'football',
    leagueName: hint?.leagueName || betSel?.league_name || 'Live Match',
    leagueCountry: hint?.leagueCountry || betSel?.country || '',
    leagueFlag: getCountryFlag(hint?.leagueCountry || betSel?.country || '', '⚽'),
    date: hint?.matchDate || betSel?.match_date || '',
    state: st,
    completed: st === 'post',
    clock: scoreInfo?.clock || '',
    statusDetail: scoreInfo?.statusDetail || '',
    home: { id: `h_${cleanId}`, name: homeName, shortName: homeName.slice(0, 16), logo: '', score: scoreInfo?.h ?? null },
    away: { id: `a_${cleanId}`, name: awayName, shortName: awayName.slice(0, 16), logo: '', score: scoreInfo?.a ?? null },
    odds: null
  };
}

function openMatchByIdFromRoute(matchId, hint = null) {
  const cleanId = String(matchId || '').trim();
  if (!cleanId || !state.isProAdmin) return;
  const stub = buildMatchStubForRoute(cleanId, hint);
  openFootballMatchDetail(stub);
}

function enforceSportsbookUrlGuard(isPro, fromRouteEvent = false) {
  const route = fromRouteEvent ? parseAppHashRoute() : (parseAppHashRoute() || window.__nkBootRoute);
  if (!route) return;
  if (route.tab === 'admin') {
    window.__sbInitialRouteHandled = true;
    window.__nkBooting = false;
    if (state.isAdmin && state.user) {
      if (state.activeNavTab !== 'admin') switchNavTab('admin');
    } else if (state.activeNavTab === 'admin') {
      switchNavTab('arena');
    }
    return;
  }
  if (route.tab === 'dashboard') {
    window.__sbInitialRouteHandled = true;
    window.__nkBooting = false;
    if (state.user) {
      if (route.dashPage) switchDashboardPage(route.dashPage, true);
      if (state.activeNavTab !== 'dashboard') switchNavTab('dashboard');
    }
    return;
  }
  if (route.tab === 'arena') {
    window.__sbInitialRouteHandled = true;
    window.__nkBooting = false;
    if (fromRouteEvent && state.activeNavTab !== 'arena') switchNavTab('arena');
    return;
  }
  if (route.tab !== 'sportsbook') return;
  const sbHidden = typeof isSportsbookNavHidden === 'function' && isSportsbookNavHidden();
  if (sbHidden && !isAdminSportsbookPreviewActive()) {
    window.__nkBooting = false;
    clearSportsbookUrlParam();
    document.getElementById('tab-sportsbook')?.classList.add('hidden');
    document.getElementById('btn-sb-fab-slip')?.classList.add('hidden');
    document.getElementById('fb-betslip-modal')?.classList.add('hidden');
    if (typeof stopFootballAutoRefresh === 'function') stopFootballAutoRefresh();
    if (state.activeNavTab === 'sportsbook') switchNavTab('arena', true);
    return;
  }
  if (route.sbView) fbState.viewMode = route.sbView;
  if (route.betFilter) fbState.betFilter = route.betFilter;
  if (isPro && state.user) {
    if (!fromRouteEvent && window.__sbInitialRouteHandled && (state.activeNavTab === 'admin' || state.activeNavTab === 'dashboard')) {
      return;
    }
    window.__sbInitialRouteHandled = true;
    window.__nkBooting = false;
    const prevTab = state.activeNavTab;
    if (prevTab !== 'sportsbook') switchNavTab('sportsbook', true);
    if (route.sbTab === 'bets') {
      fbState.betFilter = route.betFilter || fbState.betFilter || 'open';
      switchFootballTab('bets', true);
    } else if (route.sbView && (prevTab === 'sportsbook' || fromRouteEvent)) {
      activateSportsbookViewMode(route.sbView, false);
    } else if (route.sbView) {
      fbState.viewMode = route.sbView;
      if (typeof syncSportsbookPageChrome === 'function') syncSportsbookPageChrome();
      if (typeof renderSbDateStrip === 'function') renderSbDateStrip();
      loadFootballBoard(false, { liveOnly: route.sbView === 'live' });
    }
    if (route.matchId) {
      const curOpen = !document.getElementById('fb-match-detail-modal')?.classList.contains('hidden') && String(fbState.activeMatch?.id || '') === route.matchId;
      if (!curOpen) {
        setTimeout(() => openMatchByIdFromRoute(route.matchId), 120);
      }
    }
    syncAppUrlRoute();
  } else if (!state.user) {
    // Guest can only view Sportsbook when globally enabled (already checked !sbHidden above)
    window.__sbInitialRouteHandled = true;
    window.__nkBooting = false;
    if (state.activeNavTab !== 'sportsbook') switchNavTab('sportsbook', true);
  } else if (state.roleResolved) {
    // Only clear if role actually finished resolving as non-Pro!
    window.__nkBooting = false;
    clearSportsbookUrlParam();
    if (state.activeNavTab === 'sportsbook') switchNavTab('arena');
  }
}

function resetFootballHubRuntimeState() {
  stopFootballAutoRefresh();
  stopFootballLiveModalPolling();
  fbState.country = '';
  fbState.league = 'all_top';
  fbState.matches = [];
  fbState.slip = [];
  fbState.error = '';
  fbState.failedLeagues = [];
  fbState.fetchedAt = '';
  fbState.viaBackendProxy = false;
  fbState.loadedUid = '';
  fbState.serverBets = [];
  fbState.serverBetsAvailable = false;
  fbState.activeMatch = null;
  fbState.activeDetail = null;
  fbState.activeStandings = null;
  fbState.sim = { balance: 1000000, bets: [] };
  document.getElementById('fb-match-detail-modal')?.classList.add('hidden');
}

function favLocalKey() {
  return `novakeno_sb_favs_${String(state.user?.uid || 'anon').slice(0, 48)}`;
}

function myLeaguesLocalKey() {
  return `novakeno_sb_myleagues_${String(state.user?.uid || 'anon').slice(0, 48)}`;
}

function ensureFootballSimLoaded() {
  if (!state.isProAdmin || !state.user?.uid) return;
  if (fbState.loadedUid !== state.user.uid) {
    fbState.sim = loadFootballSimState(state.user.uid);
    fbState.loadedUid = state.user.uid;
    try {
      const localFavs = JSON.parse(localStorage.getItem(favLocalKey()) || '[]');
      fbState.favorites = new Set(Array.isArray(localFavs) ? localFavs : []);
    } catch (_) {
      fbState.favorites = new Set();
    }
    try {
      const savedLgs = JSON.parse(localStorage.getItem(myLeaguesLocalKey()) || '[]');
      fbState.myLeagues = new Set(Array.isArray(savedLgs) ? savedLgs : []);
    } catch (_) {
      fbState.myLeagues = new Set();
    }
  }
}

async function syncSportsbookServerData() {
  if (!state.isProAdmin || !state.user?.uid) return;
  try {
    const cfg = await fetchSportsbookPublicConfig();
    if (cfg && typeof cfg === 'object') {
      fbState.settings = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...cfg };
      renderFootballWallet();
      fillControlPanelFromSettings();
    }
  } catch (_) {}
  try {
    const favs = await fetchSportsbookFavorites();
    if (favs.length) {
      favs.forEach((f) => { if (f.fav_type === 'MATCH' && f.ref_id) fbState.favorites.add(String(f.ref_id)); });
      try { localStorage.setItem(favLocalKey(), JSON.stringify([...fbState.favorites])); } catch (_) {}
    }
  } catch (_) {}
  try {
    const bets = await fetchUserSportsbookBetsRpc(60);
    fbState.serverBets = bets;
    fbState.serverBetsAvailable = true;
    renderFootballWallet();
    if (fbState.tab === 'bets') renderFootballBetsHistory();
    const hasOpen = bets.some((b) => ['OPEN', 'PENDING'].includes(String(b.status || '').toUpperCase()));
    if (hasOpen) settlePendingFootballSimBets({ silent: true });
  } catch (_) {
    fbState.serverBetsAvailable = false;
  }
}

function populateFootballCountrySelect() {
  const sel = document.getElementById('fb-country-select');
  if (!sel) return;
  const fc = getFbCopy();
  const countries = typeof getFootballCountries === 'function' ? getFootballCountries() : [];
  sel.innerHTML = `<option value="">${escapeHtml(fc.allCountries)}</option>` +
    countries.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(translateCountryName(c, currentLang))}</option>`).join('');
  sel.value = fbState.country || '';
}

function populateFootballLeagueSelect(forceRebuild = false) {
  const sel = document.getElementById('fb-league-select');
  if (!sel || (!forceRebuild && sel.options?.length > 1)) return;
  const fc = getFbCopy();
  const source = fbState.country
    ? FOOTBALL_LEAGUES.filter((l) => l.country === fbState.country)
    : FOOTBALL_LEAGUES;
  const groups = new Map();
  source.forEach((l) => {
    if (!groups.has(l.group)) groups.set(l.group, []);
    groups.get(l.group).push(l);
  });
  const topLabel = fbState.country ? `${fc.allTopLeagues.replace(/\s*\(.*\)/, '')} — ${translateCountryName(fbState.country, currentLang)}` : fc.allTopLeagues;
  let html = `<option value="all_top">${escapeHtml(topLabel)}</option>`;
  groups.forEach((items, groupName) => {
    const trGrp = translateCountryName(groupName, currentLang);
    html += `<optgroup label="${escapeHtml(trGrp)}">`;
    items.forEach((l) => {
      html += `<option value="${escapeHtml(l.slug)}">${escapeHtml(l.flag)} ${escapeHtml(translateLeagueName(l.name, currentLang))} (${escapeHtml(translateCountryName(l.country, currentLang))})</option>`;
    });
    html += `</optgroup>`;
  });
  sel.innerHTML = html;
  const validValues = new Set(['all_top', ...source.map((l) => l.slug)]);
  if (!validValues.has(fbState.league)) fbState.league = 'all_top';
  sel.value = fbState.league;
}

function renderFootballApiMatrix() {
  const body = document.getElementById('fb-api-matrix-body');
  if (!body) return;
  const fc = getFbCopy();
  const featHtml = FOOTBALL_API_STATUS.features.map((f) => {
    const label = fc.featNames[f.key] || f.key;
    const chipCls = f.status === 'live' ? 'live' : (f.status === 'model' ? 'model' : 'unavailable');
    const chipTxt = f.status === 'live' ? 'LIVE FREE' : (f.status === 'model' ? 'MODEL' : 'UNAVAILABLE');
    return `<div class="fb-matrix-row">
      <div><strong>${escapeHtml(label)}</strong><div class="muted-small">${escapeHtml(f.detail)}</div></div>
      <span class="fb-status-chip ${chipCls}">${chipTxt}</span>
    </div>`;
  }).join('');
  const altHtml = FOOTBALL_API_STATUS.keyedAlternatives.map((a) => `
    <div class="fb-matrix-row">
      <div><strong>${escapeHtml(a.name)}</strong> — <span class="muted-small">${escapeHtml(a.freeQuota)}</span>
        <div class="muted-small">${escapeHtml(a.registration)} • ${escapeHtml(a.adds)}</div>
      </div>
      <span class="fb-status-chip keyed">NOT CONNECTED</span>
    </div>
  `).join('');
  body.innerHTML = featHtml + `<div class="muted-small" style="font-weight:700;margin-top:4px;">External APIs for Commercial/Keyed Coverage (Zero Fake Keys):</div>` + altHtml;
}

function applyFootballLanguage(lang = currentLang) {
  const fc = getFbCopy(lang);
  const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  setTxt('nav-tab-sportsbook', fc.navSportsbook);
  setTxt('tile-title-football', fc.tileTitle);
  setTxt('sub-admin-football', fc.tileSub);
  setTxt('fb-page-title', fc.pageTitle);
  setTxt('fb-wallet-lbl', fc.realWalletLbl);
  setTxt('btn-fb-settle', fc.settleBtn);
  setTxt('fb-api-matrix-summary', fc.matrixSummary);
  setTxt('sb-fav-bar-lbl', fc.favBarLbl);
  setTxt('sb-booking-lbl', fc.betCodeLbl);
  setTxt('btn-sb-load-code', fc.loadBtn);
  setTxt('btn-sb-group-league', fc.byLeague);
  setTxt('btn-sb-group-time', fc.byTime);
  setTxt('btn-sb-group-featured', fc.byFeatured);
  setTxt('sb-side-sports-title', fc.sideSportsTitle);
  setTxt('sb-side-leagues-title', fc.sideLeaguesTitle);
  setTxt('sb-dslip-title', fc.slipTitle);
  setTxt('sb-dmode-single', fc.singleMode);
  setTxt('sb-dmode-multiple', fc.multipleMode);
  setTxt('sb-dmode-system', fc.systemMode);
  setTxt('sb-dslip-stake-lbl', `${fc.stakeLbl} (${activeCurrency()})`);
  setTxt('sb-dslip-policy-lbl', fc.oddsChangeLbl);
  setTxt('sb-dslip-odds-lbl', fc.oddsLbl);
  setTxt('sb-dslip-total-lbl', fc.totalStakeLbl);
  setTxt('sb-dslip-ret-lbl', fc.retLbl);
  setTxt('btn-sb-dslip-clear', fc.clearBtn);
  setTxt('btn-sb-dslip-place', fc.placeRealBtn);
  setTxt('sb-lgtab-top', fc.topLeaguesTab);
  setTxt('sb-adv-summary', fc.advFilters);
  setTxt('sb-smode-single', fc.singleMode);
  setTxt('sb-smode-multiple', fc.multipleMode);
  setTxt('sb-smode-system', fc.systemMode);
  setTxt('sb-bs-policy-lbl', fc.acceptOddsLbl);
  setTxt('sb-sp-lbl-live', fc.sports.live);
  setTxt('sb-sp-lbl-football', fc.sports.football);
  setTxt('sb-sp-lbl-tennis', fc.sports.tennis);
  setTxt('sb-sp-lbl-basketball', fc.sports.basketball);
  setTxt('sb-sp-lbl-volleyball', fc.sports.volleyball);
  setTxt('sb-sp-lbl-hockey', fc.sports.hockey);
  setTxt('sb-sp-lbl-amf', fc.sports.american_football);
  setTxt('sb-sp-lbl-cricket', fc.sports.cricket);
  setTxt('sb-sp-lbl-tt', fc.sports.table_tennis);
  const myLgBtn = document.getElementById('sb-lgtab-my');
  if (myLgBtn) {
    const cnt = (typeof fbState !== 'undefined' && fbState?.myLeagues?.size) || 0;
    myLgBtn.innerHTML = `${escapeHtml(fc.myLeaguesTab)} <span id="sb-my-lg-count" class="sb-tl-badge">${cnt}</span>`;
  }
  const homeLbl = document.getElementById('fb-tab-btn-matches')?.querySelector('span');
  if (homeLbl) homeLbl.textContent = fc.tabHome;
  const betsTab = document.getElementById('fb-tab-btn-bets')?.querySelector('.sb-top-lbl');
  if (betsTab) betsTab.textContent = fc.tabBets();
  setTxt('fb-flt-all', fc.fltAll);
  const liveBtn = document.getElementById('fb-flt-live');
  if (liveBtn) liveBtn.innerHTML = `<span class="fb-live-dot" aria-hidden="true"></span> ${escapeHtml(fc.fltLive)}`;
  setTxt('fb-flt-pre', fc.fltPre);
  setTxt('fb-flt-post', fc.fltPost);
  setTxt('fb-flt-fav', fc.fltFav);
  const mktSel = document.getElementById('sb-market-select');
  if (mktSel) {
    const mktOptLabels = {
      en: { '1x2': '1x2', total: 'Total', dc: 'Double chance', btts: 'Both teams to score', dnb: 'Draw no bet' },
      ckb: { '1x2': '١X٢', total: 'کۆی گۆڵ', dc: 'شانسی دووانە', btts: 'هەردوو تیپ گۆڵ', dnb: 'بێ یەکسانبوون' },
      kmr: { '1x2': '١X٢', total: 'کۆمێ گۆڵان', dc: 'شانسێ دووانە', btts: 'هەردوو تیپ گۆڵ', dnb: 'بێ وەکهەڤی' },
      ar: { '1x2': '1X2', total: 'المجموع', dc: 'الفرصة المزدوجة', btts: 'كلا الفريقين يسجل', dnb: 'التعادل لا رهان' }
    }[lang] || { '1x2': '1x2', total: 'Total', dc: 'Double chance', btts: 'Both teams to score', dnb: 'Draw no bet' };
    Array.from(mktSel.options).forEach((opt) => {
      if (mktOptLabels[opt.value]) opt.textContent = mktOptLabels[opt.value];
    });
  }
  const bhTabLabels = {
    en: ['Open', 'Settled', 'Won', 'Lost', 'Cashout', 'Enter Team or Championship name', 'From', 'To', 'Check Results', 'Auto-checks results in background'],
    ckb: ['کراوە', 'یەکلاکراوە', 'براوە', 'دۆڕاو', 'کاشئاوت', 'ناوی تیپ یان خول یان کۆد بنووسە', 'لە', 'تا', 'پشکنینی ئەنجام', 'پشکنینی ئۆتۆماتیکی ئەنجامەکان'],
    kmr: ['ڤەکری', 'تمامبوی', 'بەهرەمەند', 'دۆراندی', 'کاشئاوت', 'ناڤێ تیپ یان خول یان کۆد بنڤیسە', 'ژ', 'هەتا', 'پشکنینا ئەنجامی', 'پشکنینا ئۆتۆماتیکی یا ئەنجامان'],
    ar: ['مفتوحة', 'مسوّاة', 'رابحة', 'خاسرة', 'سحب نقدي', 'ابحث عن فريق أو بطولة أو رقم', 'من', 'إلى', 'فحص النتائج', 'فحص تلقائي للنتائج بالخلفية']
  }[lang] || ['Open', 'Settled', 'Won', 'Lost', 'Cashout', 'Enter Team or Championship name', 'From', 'To', 'Check Results', 'Auto-checks results in background'];
  const setBhTabTxt = (id, v) => {
    const el = document.getElementById(id);
    if (!el) return;
    const lbl = el.querySelector('.sb-bh-tab-lbl');
    if (lbl) lbl.textContent = v;
    else el.innerHTML = `<span class="sb-bh-tab-lbl">${escapeHtml(v)}</span>`;
  };
  setBhTabTxt('fb-bflt-open', bhTabLabels[0]);
  setBhTabTxt('fb-bflt-settled', bhTabLabels[1]);
  setBhTabTxt('fb-bflt-won', bhTabLabels[2]);
  setBhTabTxt('fb-bflt-lost', bhTabLabels[3]);
  setBhTabTxt('fb-bflt-cashout', bhTabLabels[4]);
  const bhSearch = document.getElementById('fb-bets-search');
  if (bhSearch) bhSearch.placeholder = bhTabLabels[5];
  const dateLbls = document.querySelectorAll('#tab-sportsbook .sb-bh-date-lbl');
  if (dateLbls[0]) dateLbls[0].textContent = bhTabLabels[6];
  if (dateLbls[1]) dateLbls[1].textContent = bhTabLabels[7];
  setTxt('fb-slip-stake-lbl', `${fc.stakeLbl} (${activeCurrency()})`);
  setTxt('sb-bs-stake-lbl', `${fc.stakeLbl} (${activeCurrency()})`);
  setTxt('fb-slip-odds-lbl', fc.oddsLbl);
  setTxt('sb-bs-odds-lbl', fc.oddsLbl);
  setTxt('fb-slip-ret-lbl', fc.retLbl);
  setTxt('sb-bs-ret-lbl', fc.retLbl);
  setTxt('btn-fb-clear-slip', fc.clearBtn);
  const bsClearBtn = document.getElementById('btn-sb-bs-clear');
  if (bsClearBtn) {
    bsClearBtn.innerHTML = `<span>${escapeHtml(fc.clearBtn)}</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>`;
  }
  setTxt('btn-fb-place-sim', fc.placeRealBtn);
  setTxt('btn-sb-bs-place', fc.placeRealBtn);
  setTxt('fb-offline-text', fc.offlineMsg);
  setTxt('fb-stale-text', fc.staleMsg);
  const searchEl = document.getElementById('fb-team-search');
  if (searchEl) searchEl.placeholder = fc.searchPh;
  const codeEl = document.getElementById('sb-booking-input');
  if (codeEl) codeEl.placeholder = fc.betCodePh;
  const slipCount = (typeof fbState !== 'undefined' && Array.isArray(fbState?.slip)) ? fbState.slip.length : 0;
  setTxt('fb-slip-count', String(slipCount));
  setTxt('sb-bs-count-pill', String(slipCount));
  if (typeof fbState !== 'undefined' && fbState) {
    updateAdminModeBadge();
    if (state.isProAdmin && state.activeNavTab === 'sportsbook') {
      populateFootballCountrySelect();
      populateFootballLeagueSelect(true);
      renderFootballApiMatrix();
      renderSbDateStrip();
      renderSbTopLeaguesPanel();
      renderFootballWallet();
      renderFootballMatches();
      renderFootballSlip();
      renderSbBetslipModal();
      renderFootballBetsHistory();
    }
  }
}

function getCombinedBetsList() {
  if (typeof fbState === 'undefined' || !fbState) return [];
  if (isDemoSportsbookMode()) {
    return Array.isArray(fbState.sim?.bets) ? fbState.sim.bets : [];
  }
  if (fbState.serverBetsAvailable) return fbState.serverBets;
  return Array.isArray(fbState.sim?.bets) ? fbState.sim.bets : [];
}

function syncSbSlipFabVisibility() {
  const fab = document.getElementById('btn-sb-fab-slip');
  if (!fab) return;
  const canShowSb = typeof canAccessSportsbookTab === 'function' ? canAccessSportsbookTab() : Boolean(state.isProAdmin);
  const slipModal = document.getElementById('fb-betslip-modal');
  const slipOpen = Boolean(slipModal && !slipModal.classList.contains('hidden'));
  const slipCount = (typeof fbState !== 'undefined' && Array.isArray(fbState?.slip)) ? fbState.slip.length : 0;
  const inSb = Boolean(canShowSb && state.activeNavTab === 'sportsbook');
  const show = inSb && !slipOpen && (fbState.tab === 'matches' || slipCount > 0);
  fab.classList.toggle('hidden', !show);
}

function updateSbFabBadge(triggerPop = false) {
  const slip = (typeof fbState !== 'undefined' && Array.isArray(fbState?.slip)) ? fbState.slip : [];
  const slipCount = slip.length;
  const liveCount = (typeof fbState !== 'undefined' && Array.isArray(fbState?.matches))
    ? fbState.matches.filter((m) => m.state === 'in').length
    : 0;
  const fab = document.getElementById('btn-sb-fab-slip');
  const badge = document.getElementById('sb-fab-badge');
  const lblEl = document.getElementById('sb-fab-label');
  const subEl = document.getElementById('sb-fab-sub');
  const oddsEl = document.getElementById('sb-fab-odds');
  const fc = typeof getFbCopy === 'function' ? getFbCopy() : { slipTitle: 'Betslip' };
  if (badge) {
    badge.textContent = String(slipCount);
    badge.classList.remove('hidden');
  }
  if (lblEl) {
    lblEl.textContent = fc.slipTitle || 'Betslip';
  }
  if (fab) {
    fab.classList.toggle('is-empty', slipCount <= 0);
    fab.classList.toggle('has-picks', slipCount > 0);
    if (triggerPop && slipCount > 0) {
      fab.classList.remove('is-pop');
      void fab.offsetWidth;
      fab.classList.add('is-pop');
    }
  }
  if (subEl) {
    if (slipCount > 0) {
      const modeLbl = slipCount === 1
        ? (currentLang === 'ar' ? 'فردي' : (currentLang === 'kmr' || currentLang === 'ckb' ? 'تاک' : 'Single'))
        : (currentLang === 'ar' ? `متعدد • ${slipCount}` : (currentLang === 'kmr' || currentLang === 'ckb' ? `کۆمبۆ • ${slipCount}` : `Multiple • ${slipCount}`));
      subEl.textContent = modeLbl;
      subEl.classList.remove('hidden');
    } else {
      subEl.textContent = '';
      subEl.classList.add('hidden');
    }
  }
  if (oddsEl) {
    if (slipCount > 0) {
      const totOdds = Number(evaluateBetBuilderOdds(slip, fbState.settings) || 1);
      oddsEl.textContent = `${totOdds.toFixed(2)}x`;
      oddsEl.classList.remove('hidden');
    } else {
      oddsEl.classList.add('hidden');
    }
  }
  syncSbSlipFabVisibility();
  const livePill = document.getElementById('sb-live-count-pill');
  if (livePill) livePill.textContent = String(liveCount);
  const bsCount = document.getElementById('sb-bs-count-pill');
  if (bsCount) bsCount.textContent = String(slipCount);
  const slipCntSpan = document.getElementById('fb-slip-count');
  if (slipCntSpan) slipCntSpan.textContent = String(slipCount);
}

function renderFootballWallet() {
  ensureFootballSimLoaded();
  const fc = getFbCopy();
  const balEl = document.getElementById('fb-virtual-balance');
  if (balEl) balEl.textContent = fmtMoneySb(activeSportsbookBalance());
  const lblEl = document.getElementById('fb-wallet-lbl');
  if (lblEl) lblEl.textContent = isDemoSportsbookMode() ? fc.virtualWalletLbl : fc.realWalletLbl;
  const placeBtn = document.getElementById('btn-fb-place-sim');
  if (placeBtn) placeBtn.textContent = isDemoSportsbookMode() ? `${fc.placeRealBtn} (DEMO)` : fc.placeRealBtn;
  const bsPlaceBtn = document.getElementById('btn-sb-bs-place');
  if (bsPlaceBtn) bsPlaceBtn.textContent = isDemoSportsbookMode() ? `${fc.placeRealBtn} (DEMO)` : fc.placeRealBtn;
  const dPlaceBtn = document.getElementById('btn-sb-dslip-place');
  if (dPlaceBtn) dPlaceBtn.textContent = isDemoSportsbookMode() ? `${fc.placeRealBtn} (DEMO)` : fc.placeRealBtn;
  const slipLbl = document.getElementById('fb-slip-stake-lbl');
  if (slipLbl) slipLbl.textContent = `${fc.stakeLbl} (${activeCurrency()})`;
  updateAdminModeBadge();
  const bsSlipLbl = document.getElementById('sb-bs-stake-lbl');
  if (bsSlipLbl) bsSlipLbl.textContent = `${fc.stakeLbl} (${activeCurrency()})`;
  updateSbFabBadge();
}

function syncSportsbookPageChrome() {
  const isLivePage = fbState.viewMode === 'live' && fbState.tab === 'matches';
  const isHomePage = fbState.viewMode !== 'live' && fbState.tab === 'matches';
  document.getElementById('fb-tab-btn-matches')?.classList.toggle('active', isHomePage);
  document.getElementById('btn-sb-quick-live')?.classList.toggle('active', isLivePage);
  document.getElementById('sb-date-strip')?.classList.toggle('hidden', isLivePage);
  document.getElementById('btn-sb-fav-bar')?.classList.toggle('hidden', isLivePage);
  document.getElementById('sb-home-booking-wrap')?.classList.toggle('hidden', isLivePage);
  document.getElementById('sb-featured-wrap')?.classList.toggle('hidden', isLivePage || !fbState.matches.length);
  document.getElementById('sb-sport-live')?.classList.toggle('hidden', !isLivePage);
  document.getElementById('fb-view-matches')?.classList.toggle('is-live-page', isLivePage);
  const livePill = document.getElementById('sb-live-count-pill');
  if (livePill && fbState.liveTotalCount > 0) livePill.textContent = String(fbState.liveTotalCount);
}

function activateSportsbookViewMode(mode, updateUrl = true) {
  fbState.viewMode = mode === 'live' ? 'live' : 'home';
  fbState.tab = 'matches';
  fbState.status = fbState.viewMode === 'live' ? 'in' : 'pre';
  if (fbState.viewMode === 'live') {
    fbState.sport = 'live';
    fbState.date = '';
  } else {
    if (fbState.sport === 'live') fbState.sport = 'football';
    if (!fbState.date) fbState.date = todayIsoDate();
  }
  document.querySelectorAll('[data-sb-sport]').forEach((b) => b.classList.toggle('active', b.dataset.sbSport === fbState.sport));
  ['matches', 'slip', 'bets', 'control', 'monitor'].forEach((k) => {
    document.getElementById(`fb-view-${k}`)?.classList.toggle('hidden', k !== 'matches');
  });
  document.querySelectorAll('[data-fb-tab]').forEach((btn) => {
    if (btn.dataset.fbTab === 'matches') btn.classList.toggle('active', fbState.viewMode === 'home');
    else btn.classList.remove('active');
  });
  syncSbSlipFabVisibility();
  syncSportsbookPageChrome();
  renderSbDateStrip();
  if (updateUrl) setSportsbookPageUrl(fbState.viewMode);
  loadFootballBoard(false, { liveOnly: fbState.viewMode === 'live' });
}

function switchFootballTab(tab, skipUrl = false) {
  if (!state.user && tab === 'bets') {
    openLoginForRedirect({ type: 'tab', tab: 'sportsbook' });
    return;
  }
  const allowed = state.isProAdmin ? ['matches', 'slip', 'bets', 'control', 'monitor'] : (state.user ? ['matches', 'slip', 'bets'] : ['matches', 'slip']);
  fbState.tab = allowed.includes(tab) ? tab : 'matches';
  if (fbState.tab === 'matches') {
    activateSportsbookViewMode('home', !skipUrl);
    return;
  }
  document.querySelectorAll('[data-fb-tab]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.fbTab === fbState.tab);
  });
  document.getElementById('btn-sb-quick-live')?.classList.remove('active');
  ['matches', 'slip', 'bets', 'control', 'monitor'].forEach((k) => {
    document.getElementById(`fb-view-${k}`)?.classList.toggle('hidden', fbState.tab !== k);
  });
  syncSbSlipFabVisibility();
  if (!skipUrl && typeof syncAppUrlRoute === 'function') syncAppUrlRoute();
  if (fbState.tab === 'slip') renderFootballSlip();
  if (fbState.tab === 'bets') {
    renderFootballBetsHistory();
    refreshBetCardsLiveScores({ force: false });
    startBetsScorePolling();
    settlePendingFootballSimBets({ silent: true });
  } else {
    const slipModal = document.getElementById('fb-betslip-modal');
    if (!slipModal || slipModal.classList.contains('hidden')) stopBetsScorePolling();
  }
  if (fbState.tab === 'control') {
    fillControlPanelFromSettings();
    loadProviderKeyStatus();
  }
  if (fbState.tab === 'monitor') {
    loadSportsbookMonitor();
  }
}

function isSlipSelected(matchId, marketKey, pick) {
  return fbState.slip.some((s) => String(s.matchId) === String(matchId) && s.market === marketKey && s.pick === pick);
}

// Supports Bet Builder: multiple DIFFERENT markets from the SAME match allowed!
function toggleFootballSlipPick(item) {
  if (!state.isProAdmin) return;
  const exactIdx = fbState.slip.findIndex((s) => String(s.matchId) === String(item.matchId) && s.market === item.market && s.pick === item.pick);
  if (exactIdx >= 0) {
    fbState.slip.splice(exactIdx, 1);
  } else {
    // Replace only conflicting pick within the exact same match + market
    const sameMktIdx = fbState.slip.findIndex((s) => String(s.matchId) === String(item.matchId) && s.market === item.market);
    if (sameMktIdx >= 0) fbState.slip[sameMktIdx] = item;
    else fbState.slip.push(item);
  }
  renderFootballWallet();
  updateSbFabBadge(true);
  renderFootballMatches();
  renderFootballSlip();
  renderSbBetslipModal();
  renderSbDesktopSlip();
  if (fbState.activeMatch && !document.getElementById('fb-match-detail-modal')?.classList.contains('hidden')) {
    if (String(fbState.activeMatch.id) === String(item.matchId)) {
      syncDetailModalSelectionUi();
    } else {
      renderFootballLiveModal();
    }
  }
}

async function toggleMatchFavorite(match) {
  if (!match) return;
  const id = String(match.id);
  const add = !fbState.favorites.has(id);
  if (add) fbState.favorites.add(id);
  else fbState.favorites.delete(id);
  try { localStorage.setItem(favLocalKey(), JSON.stringify([...fbState.favorites])); } catch (_) {}
  renderFootballMatches();
  toggleSportsbookFavoriteRpc({ favType: 'MATCH', refId: id, label: `${match.home.shortName} vs ${match.away.shortName}`, add }).catch(() => {});
}

function toggleMyLeagueSlug(slug) {
  if (!slug) return;
  if (fbState.myLeagues.has(slug)) fbState.myLeagues.delete(slug);
  else fbState.myLeagues.add(slug);
  try { localStorage.setItem(myLeaguesLocalKey(), JSON.stringify([...fbState.myLeagues])); } catch (_) {}
  renderSbTopLeaguesPanel();
}

function renderSbDateStrip() {
  const el = document.getElementById('sb-date-strip');
  if (!el) return;
  const activeDate = fbState.date || todayIsoDate();
  const base = new Date();
  const todayLbl = { en: 'Today', ckb: 'ئەمڕۆ', kmr: 'ئەڤرۆ', ar: 'اليوم' }[currentLang] || 'Today';
  const locLocale = currentLang === 'en' ? 'en-GB' : (currentLang === 'ar' ? 'ar-IQ' : undefined);
  const chips = [];
  for (let i = 0; i < 8; i++) {
    const d = new Date(base.getTime() + i * 86400000);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const top = i === 0 ? todayLbl : d.toLocaleDateString(locLocale, { weekday: 'short' });
    const bot = String(d.getDate()).padStart(2, '0');
    chips.push({ iso, top, bot });
  }
  el.innerHTML = chips.map((c) => `
    <button type="button" class="sb-date-chip ${activeDate === c.iso ? 'active' : ''}" data-sb-date="${escapeHtml(c.iso)}">
      <span>${escapeHtml(c.top)}</span>
      <strong>${escapeHtml(c.bot)}</strong>
    </button>
  `).join('');
  el.querySelectorAll('[data-sb-date]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.viewMode = 'home';
      fbState.status = 'pre';
      if (fbState.sport === 'live') fbState.sport = 'football';
      fbState.date = btn.dataset.sbDate || todayIsoDate();
      const inp = document.getElementById('fb-date-input');
      if (inp) inp.value = fbState.date;
      fbState.collapsedLeagues.clear();
      fbState._leagueAutoCollapseKey = '';
      renderSbDateStrip();
      loadFootballBoard(false, { liveOnly: false });
    });
  });
}

function renderSbTopLeaguesPanel() {
  const listEl = document.getElementById('sb-top-leagues-list');
  const cntEl = document.getElementById('sb-my-lg-count');
  const collapseBtn = document.getElementById('btn-sb-tl-collapse');
  if (!listEl) return;
  if (cntEl) cntEl.textContent = String(fbState.myLeagues.size);
  if (collapseBtn) collapseBtn.textContent = fbState.lgCollapsed ? '+' : '−';
  listEl.classList.toggle('collapsed', Boolean(fbState.lgCollapsed));
  document.getElementById('sb-lgtab-top')?.classList.toggle('active', fbState.lgTab === 'top');
  document.getElementById('sb-lgtab-my')?.classList.toggle('active', fbState.lgTab === 'my');

  const topItems = FOOTBALL_LEAGUES.filter((l) => l.flagship).slice(0, 10);
  const myItems = FOOTBALL_LEAGUES.filter((l) => fbState.myLeagues.has(l.slug));
  const items = fbState.lgTab === 'my' ? myItems : topItems;

  if (!items.length) {
    listEl.innerHTML = `<div class="sb-tl-empty">Tap ★ next to any league to pin it here.</div>`;
    return;
  }
  const allBtn = fbState.lgTab === 'top'
    ? `<div class="sb-tl-row ${fbState.league === 'all_top' ? 'active' : ''}">
        <button type="button" class="sb-tl-row-main" data-sb-pick-lg="all_top">
          <span>🌐</span><span>All Top Leagues</span>
        </button>
      </div>`
    : '';
  listEl.innerHTML = allBtn + items.map((l) => {
    const pinned = fbState.myLeagues.has(l.slug);
    return `<div class="sb-tl-row ${fbState.league === l.slug ? 'active' : ''}">
      <button type="button" class="sb-tl-row-main" data-sb-pick-lg="${escapeHtml(l.slug)}">
        ${leagueBadgeHtml(l, 16)}<span>${escapeHtml(translateLeagueName(l.name, currentLang))} <small style="opacity:0.65;">(${escapeHtml(translateCountryName(l.country, currentLang))})</small></span>
      </button>
      <button type="button" class="sb-tl-star ${pinned ? 'active' : ''}" data-sb-pin-lg="${escapeHtml(l.slug)}" aria-label="Pin league">${pinned ? '★' : '☆'}</button>
    </div>`;
  }).join('');

  listEl.querySelectorAll('[data-sb-pick-lg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.league = btn.dataset.sbPickLg || 'all_top';
      const sel = document.getElementById('fb-league-select');
      if (sel) sel.value = fbState.league;
      renderSbTopLeaguesPanel();
      loadFootballBoard(false);
    });
  });
  listEl.querySelectorAll('[data-sb-pin-lg]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMyLeagueSlug(btn.dataset.sbPinLg);
    });
  });
}

function buildLogoImgOnError(fbUrl) {
  const escFb = String(fbUrl || '').replace(/'/g, '');
  if (escFb) {
    return `if(!this.dataset.sfTry){this.dataset.sfTry='1';this.src='${escFb}';return;}this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';`;
  }
  return `this.style.display='none';if(this.nextElementSibling)this.nextElementSibling.style.display='inline-flex';`;
}

function buildLogoImgHtml(cls, url, size, extraAttrs = '') {
  const fb = sofaLogoFallbackUrl(url);
  return `<img class="${cls}" src="${escapeHtml(url)}" alt="" width="${size}" height="${size}" style="width:${size}px;height:${size}px;" loading="eager" decoding="async" referrerpolicy="no-referrer" ${extraAttrs} onerror="${buildLogoImgOnError(fb)}" />`;
}

function teamCrestHtml(team, size = 20) {
  const rawName = String(team?.name || team?.shortName || '').trim();
  const displayName = String(team?.shortName || team?.name || 'FC').trim();
  const initials = displayName
    .replace(/[^A-Za-z0-9\u0600-\u06FF\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || 'FC';
  const palette = ['#0d626b', '#1e3a8a', '#0f766e', '#15803d', '#334155', '#0369a1', '#4338ca', '#b45309'];
  let hash = 0;
  for (let i = 0; i < displayName.length; i++) hash = ((hash << 5) - hash) + displayName.charCodeAt(i);
  const bg = palette[Math.abs(hash) % palette.length];
  const logo = resolveTeamLogoUrl(team);
  const tKey = escapeHtml(rawName.toLowerCase());
  const monoBadge = `<span class="sb-team-monogram" data-logo-team-fb="${tKey}" data-logo-size="${size}" style="width:${size}px;height:${size}px;background:${bg};display:${logo ? 'none' : 'inline-flex'};font-size:${Math.max(8, Math.round(size * 0.42))}px;" aria-hidden="true">${escapeHtml(initials)}</span>`;
  if (!logo) return monoBadge;
  return `${buildLogoImgHtml('sb-team-logo', logo, size, `data-logo-team="${tKey}"`)}${monoBadge}`;
}

function leagueBadgeHtml(matchOrLeague, size = 16) {
  const flag = getCountryFlag(matchOrLeague?.leagueCountry || matchOrLeague?.country, matchOrLeague?.leagueFlag || matchOrLeague?.flag);
  const logo = resolveLeagueLogoUrl(matchOrLeague);
  const slugKey = escapeHtml(String(matchOrLeague?.leagueSlug || matchOrLeague?.slug || '').toLowerCase());
  const lgNameKey = escapeHtml(String(matchOrLeague?.leagueName || matchOrLeague?.name || '').toLowerCase());
  const lgCoKey = escapeHtml(String(matchOrLeague?.leagueCountry || matchOrLeague?.country || '').toLowerCase());
  const dataAttrs = `data-logo-lg-slug="${slugKey}" data-logo-lg-name="${lgNameKey}" data-logo-lg-co="${lgCoKey}" data-logo-size="${size}"`;
  const flagSpan = `<span class="sb-lg-flag-fb" data-logo-lg-fb="1" ${dataAttrs} style="display:${logo ? 'none' : 'inline-flex'};align-items:center;font-size:${Math.max(11, Math.round(size * 0.85))}px;line-height:1;" aria-hidden="true">${escapeHtml(flag)}</span>`;
  if (!logo) return flagSpan;
  return `${buildLogoImgHtml('sb-league-logo', logo, size, `data-logo-lg-img="1"`)}${flagSpan}`;
}

function patchTeamLogoDom(rawName, url) {
  const key = String(rawName || '').trim().toLowerCase();
  if (!key || !url) return;
  document.querySelectorAll('[data-logo-team-fb]').forEach((span) => {
    if (span.getAttribute('data-logo-team-fb') !== key) return;
    const size = Number(span.getAttribute('data-logo-size') || 20) || 20;
    const prev = span.previousElementSibling;
    if (prev && prev.classList && prev.classList.contains('sb-team-logo')) {
      if (prev.getAttribute('src') !== url) {
        delete prev.dataset.sfTry;
        prev.src = url;
      }
      prev.style.display = 'inline-block';
      span.style.display = 'none';
      return;
    }
    const imgHtml = buildLogoImgHtml('sb-team-logo', url, size, `data-logo-team="${escapeHtml(key)}"`);
    span.insertAdjacentHTML('beforebegin', imgHtml);
    span.style.display = 'none';
  });
}

function patchLeagueLogoDom(slug, name, country, url) {
  const sKey = String(slug || '').trim().toLowerCase();
  const nKey = String(name || '').trim().toLowerCase();
  const cKey = String(country || '').trim().toLowerCase();
  if (!url || (!sKey && !nKey)) return;
  document.querySelectorAll('[data-logo-lg-fb="1"]').forEach((span) => {
    const es = span.getAttribute('data-logo-lg-slug') || '';
    const en = span.getAttribute('data-logo-lg-name') || '';
    const ec = span.getAttribute('data-logo-lg-co') || '';
    const matched = (sKey && es === sKey) || (nKey && en === nKey && (!cKey || !ec || ec === cKey));
    if (!matched) return;
    const size = Number(span.getAttribute('data-logo-size') || 16) || 16;
    const prev = span.previousElementSibling;
    if (prev && prev.classList && prev.classList.contains('sb-league-logo')) {
      if (prev.getAttribute('src') !== url) {
        delete prev.dataset.sfTry;
        prev.src = url;
      }
      prev.style.display = 'inline-block';
      span.style.display = 'none';
      return;
    }
    span.insertAdjacentHTML('beforebegin', buildLogoImgHtml('sb-league-logo', url, size, 'data-logo-lg-img="1"'));
    span.style.display = 'none';
  });
}

function applyResolvedLogoPatches(payload) {
  if (!payload) return;
  for (const t of (payload.teams || [])) {
    if (t?.name && t?.url) patchTeamLogoDom(t.name, t.url);
  }
  for (const l of (payload.leagues || [])) {
    if (l?.url) patchLeagueLogoDom(l.slug, l.name, l.country, l.url);
  }
}

function onBulkLogosWarmed() {
  // Re-patch every visible fallback monogram/flag immediately when the bulk SofaScore/ESPN index finishes
  document.querySelectorAll('[data-logo-team-fb]').forEach((span) => {
    if (span.style.display === 'none') return;
    const nm = span.getAttribute('data-logo-team-fb') || '';
    const url = resolveTeamLogoUrl({ name: nm });
    if (url) patchTeamLogoDom(nm, url);
  });
  document.querySelectorAll('[data-logo-lg-fb="1"]').forEach((span) => {
    if (span.style.display === 'none') return;
    const leagueSlug = span.getAttribute('data-logo-lg-slug') || '';
    const leagueName = span.getAttribute('data-logo-lg-name') || '';
    const leagueCountry = span.getAttribute('data-logo-lg-co') || '';
    const url = resolveLeagueLogoUrl({ leagueSlug, leagueName, leagueCountry });
    if (url) patchLeagueLogoDom(leagueSlug, leagueName, leagueCountry, url);
  });
  // Then fetch any remaining unmatched visible teams/leagues on demand
  if (Array.isArray(fbState.matches) && fbState.matches.length) {
    scheduleLogoHydration(fbState.matches);
  }
}

let _logoHydrateTimer = null;
function scheduleLogoHydration(matches) {
  if (!Array.isArray(matches) || !matches.length || typeof hydrateMissingLogos !== 'function') return;
  if (_logoHydrateTimer) clearTimeout(_logoHydrateTimer);
  _logoHydrateTimer = setTimeout(() => {
    _logoHydrateTimer = null;
    hydrateMissingLogos(matches, {
      onResolved: applyResolvedLogoPatches,
      maxTeams: 60,
      maxLeagues: 30,
      concurrency: 8
    }).catch(() => {});
  }, 60);
}

function sbMarketCatLabel(key, fallback) {
  const cats = getFbCopy()?.marketCats || {};
  if (key === 'shots') return { en: 'Shots', ckb: 'شوت', kmr: 'شوت', ar: 'التسديدات' }[currentLang] || fallback;
  if (key === 'handicap') return { en: 'Handicap', ckb: 'هاندیکاپ', kmr: 'هاندیکاپ', ar: 'الهانديكاب' }[currentLang] || fallback;
  if (key === 'specials') return { en: 'Specials', ckb: 'تایبەت', kmr: 'تایبەت', ar: 'خاصة' }[currentLang] || fallback;
  return cats[key] || fallback;
}

function humanMarketTitle(marketKey, rawTitle = '') {
  const raw = String(marketKey || '').toUpperCase().trim();
  const cleanedKey = raw.replace(/^KB_/, '');
  const map = getFbCopy()?.marketNames || {};
  if (map[raw]) return map[raw];
  if (map[cleanedKey]) return map[cleanedKey];
  if (currentLang !== 'en') {
    const tr = translateMarketTitle(rawTitle, cleanedKey, currentLang);
    if (tr) return tr;
  }
  const i18nTitle = translateFallbackMarketTitle(cleanedKey, currentLang);
  if (i18nTitle) return i18nTitle;
  return rawTitle || cleanedKey.replace(/_/g, ' ').toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}

function humanPickLabel(leg) {
  const home = translateTeamName(leg?.homeName || leg?.home_name || '', currentLang);
  const away = translateTeamName(leg?.awayName || leg?.away_name || '', currentLang);
  return translatePickLabel(leg, currentLang, home || undefined, away || undefined);
}

function safeExternalHttpUrl(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch (_) {}
  return '';
}

function getEffectiveMoneyline(m) {
  if (!m) return null;
  const det = fbState.expandedDetails?.get(String(m.id));
  const detObj = det && typeof det === 'object' ? det : null;
  return getDisplayFootballMoneyline(m, detObj, fbState.settings);
}

function renderSbFeaturedCarousel(matchById) {
  const wrap = document.getElementById('sb-featured-wrap');
  const car = document.getElementById('sb-featured-carousel');
  if (!wrap || !car) return;
  const oddsFmt = fbState.settings?.odds_format || 'decimal';
  const sportScoped = fbState.matches.filter((m) => (
    fbState.sport === 'live' ? m.state === 'in' : (m.sport || 'football') === fbState.sport
  ));
  const sortFeat = (arr) => [...arr].sort((a, b) => {
    const pa = getLeaguePriorityRank(a);
    const pb = getLeaguePriorityRank(b);
    if (pa !== pb) return pa - pb;
    return String(a.date || '').localeCompare(String(b.date || ''));
  });
  const liveFirst = [
    ...sortFeat(sportScoped.filter((m) => m.state === 'in' && getEffectiveMoneyline(m)?.bettable)),
    ...sortFeat(sportScoped.filter((m) => m.state === 'in' && !getEffectiveMoneyline(m)?.bettable)),
    ...sortFeat(sportScoped.filter((m) => m.state === 'pre' && getEffectiveMoneyline(m)?.bettable)),
    ...sortFeat(sportScoped.filter((m) => m.state === 'pre' && !getEffectiveMoneyline(m)?.bettable))
  ].slice(0, 10);
  if (!liveFirst.length) {
    wrap.classList.add('hidden');
    return;
  }
  wrap.classList.remove('hidden');
  car.innerHTML = liveFirst.map((m) => {
    matchById.set(m.id, m);
    const isLive = m.state === 'in';
    const isLocked = fbState.manualLockedMatches.has(String(m.id));
    const ml = getEffectiveMoneyline(m);
    const canBet = !isLocked && m.state !== 'post' && Boolean(ml?.bettable);
    const is3Way = ml ? ml.is3Way : (String(m.sport || 'football') === 'football');
    const mkKey = is3Way ? '1X2' : 'MATCH_WINNER';
    const flag = getCountryFlag(m.leagueCountry, m.leagueFlag);
    const rawRowClk = `${m.statusDetail || ''} ${m.periodId || ''}`;
    const isRowHt = isLive && (m.clock === 'HT' || /\b(ht|half[\s_-]*time|halftime|interval|break)\b/i.test(rawRowClk));
    const badge = isLive
      ? (isRowHt ? 'HT' : (m.clock || 'LIVE'))
      : (m.date ? new Date(m.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'PRE');
    const bkCount = Array.isArray(m.odds?.bookmakers) ? m.odds.bookmakers.length : 0;
    const pill = (pick, label, oddsVal) => {
      if (!canBet || !oddsVal) return `<button type="button" class="sb-feat-odd" disabled><small>${label}</small><strong>${oddsVal && isLive ? '🔒' : '—'}</strong></button>`;
      const sel = isSlipSelected(m.id, mkKey, pick);
      return `<button type="button" class="sb-feat-odd ${sel ? 'selected' : ''}" data-fb-pick="${escapeHtml(m.id)}|${mkKey}|${pick}|${oddsVal}||${escapeHtml(ml.source || 'PROVIDER_ODDS')}"><small>${label}</small><strong class="mono">${escapeHtml(formatOdds(oddsVal, oddsFmt))}</strong></button>`;
    };
    return `<div class="sb-feat-card">
      <div class="sb-feat-head">
        <span class="sb-feat-lg">${leagueBadgeHtml(m, 15)}<span>${escapeHtml(translateLeagueName(m.leagueName, currentLang))}</span></span>
        <span class="sb-feat-badge mono ${isLive ? '' : 'pre'}">${escapeHtml(badge)}${bkCount > 1 ? ` · ${bkCount}bk` : ''}</span>
      </div>
      <div class="sb-feat-teams" data-fb-detail="${escapeHtml(m.id)}">
        <div class="sb-feat-team-row">
          <div class="sb-feat-team-name">${teamCrestHtml(m.home, 18)}<span>${escapeHtml(translateTeamName(m.home.shortName || m.home.name, currentLang))}</span></div>
          <strong class="mono">${m.home.score !== null ? m.home.score : '—'}</strong>
        </div>
        <div class="sb-feat-team-row">
          <div class="sb-feat-team-name">${teamCrestHtml(m.away, 18)}<span>${escapeHtml(translateTeamName(m.away.shortName || m.away.name, currentLang))}</span></div>
          <strong class="mono">${m.away.score !== null ? m.away.score : '—'}</strong>
        </div>
      </div>
      <div class="sb-feat-odds ${is3Way ? '' : 'cols-2'}" dir="ltr">
        ${pill('HOME', '1', ml?.home)}
        ${is3Way ? pill('DRAW', 'X', ml?.draw) : ''}
        ${pill('AWAY', '2', ml?.away)}
      </div>
    </div>`;
  }).join('');

  car.querySelectorAll('[data-fb-pick]').forEach((btn) => {
    btn.addEventListener('click', () => handleSbPickClick(btn.dataset.fbPick, matchById));
  });
  car.querySelectorAll('[data-fb-detail]').forEach((el) => {
    el.addEventListener('click', () => {
      const m = matchById.get(el.dataset.fbDetail);
      if (m) openFootballMatchDetail(m);
    });
  });
}

function handleSbPickClick(pickToken, matchById) {
  const [matchId, market, pick, oddsStr, lineStr, source] = String(pickToken || '').split('|');
  const m = matchById.get(matchId);
  const odds = Number(oddsStr);
  if (!m || !Number.isFinite(odds) || odds <= 1) return;
  toggleFootballSlipPick({
    matchId: m.id,
    leagueSlug: m.leagueSlug,
    country: m.leagueCountry || '',
    matchDate: m.date || fbState.date,
    homeName: m.home.name,
    awayName: m.away.name,
    matchState: m.state || 'pre',
    matchClock: m.clock || '',
    homeScore: m.home.score,
    awayScore: m.away.score,
    market,
    pick,
    line: lineStr !== '' ? Number(lineStr) : null,
    odds,
    source: source || 'PROVIDER_ODDS'
  });
}

function getQuickCardMarketGroup(m, mktKey, settings) {
  const groups = buildSportsbookMarkets(m, null, settings);
  const findBy = (keys) => groups.find((g) => keys.includes(String(g.marketKey || '').toUpperCase()));
  if (mktKey === 'total') {
    const g = findBy(['GOALS_OU_2.5', 'GOALS_OU', 'TOTAL', 'OU']);
    if (!g) return null;
    const line25 = (g.options || []).filter((o) => Math.abs(Number(o.line) - 2.5) < 0.05);
    return line25.length >= 2 ? { ...g, options: line25.slice(0, 2) } : { ...g, options: (g.options || []).slice(0, 2) };
  }
  if (mktKey === 'btts') return findBy(['BTTS']) || null;
  if (mktKey === 'dc') return findBy(['DOUBLE_CHANCE', 'DC']) || null;
  if (mktKey === 'dnb') return findBy(['DRAW_NO_BET', 'DNB']) || null;
  return null;
}

function formatShortMatchDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}  ${hh}:${min}`;
}

function buildDbOddTile(m, marketKey, pick, lbl, oddsVal, line, src, oddsFmt, canBet, disabled, fullWidth = false, stackedLive = false) {
  const stackCls = stackedLive ? 'nwb-live-odd' : 'nwb-split-odd';
  if (!oddsVal || !canBet || disabled) {
    return `<button type="button" class="db-odd-btn ${stackCls} ${fullWidth ? 'full' : ''}" disabled>
      ${stackedLive
        ? `<strong class="db-odd-val mono">${disabled ? '🔒' : '—'}</strong><span class="db-odd-lbl">${escapeHtml(lbl)}</span>`
        : `<span class="db-odd-lbl">${escapeHtml(lbl)}</span><strong class="db-odd-val mono">${disabled ? '🔒' : '—'}</strong>`}
    </button>`;
  }
  const sel = isSlipSelected(m.id, marketKey, pick);
  const dir = recordOddsMovement(`${m.id}:${marketKey}:${pick}`, oddsVal);
  const arrow = dir === 'up' ? '<span class="fb-odd-arrow up">▲</span>' : (dir === 'down' ? '<span class="fb-odd-arrow down">▼</span>' : '');
  const inner = stackedLive
    ? `<strong class="db-odd-val mono" dir="ltr">${escapeHtml(formatOdds(oddsVal, oddsFmt))}${arrow}</strong><span class="db-odd-lbl">${escapeHtml(lbl)}</span>`
    : `<span class="db-odd-lbl">${escapeHtml(lbl)}</span><strong class="db-odd-val mono" dir="ltr">${escapeHtml(formatOdds(oddsVal, oddsFmt))}${arrow}</strong>`;
  return `<button type="button" class="db-odd-btn ${stackCls} ${fullWidth ? 'full' : ''} ${sel ? 'selected' : ''}" data-fb-pick="${escapeHtml(m.id)}|${escapeHtml(marketKey)}|${escapeHtml(pick)}|${oddsVal}|${escapeHtml(String(line ?? ''))}|${escapeHtml(src)}">${inner}</button>`;
}

function buildDbMarketCardHtml(m, g, oddsFmt, canBet, isOpen = true) {
  const mkKey = String(g.marketKey || '').toUpperCase();
  const isDc = mkKey === 'DOUBLE_CHANCE' || mkKey === 'DC';
  const is3 = g.options.length === 3 && !isDc;
  const colsCls = isDc ? 'cols-1' : (is3 ? 'cols-3' : 'cols-2');
  const isHomeAwayOrder = ['1X2', 'MATCH_WINNER', 'DRAW_NO_BET', 'CORNERS_1X2', '1H_1X2', '2H_1X2', 'FIRST_GOAL'].includes(mkKey);
  const locTitle = humanMarketTitle(g.marketKey, g.title) || g.title;
  return `<details class="db-mkt-card" ${isOpen ? 'open' : ''}>
    <summary class="db-mkt-head">
      <span class="db-mkt-title"><span class="db-star">★</span>${escapeHtml(currentLang === 'en' ? (g.title || locTitle) : locTitle)}</span>
      <span class="db-mkt-chev" aria-hidden="true">⌃</span>
    </summary>
    <div class="db-mkt-grid ${colsCls}"${isHomeAwayOrder ? ' dir="ltr"' : ''}>
      ${g.options.slice(0, 24).map((opt) => {
        const optLbl = currentLang === 'en'
          ? (opt.label || humanPickLabel({ market: g.marketKey, pick: opt.pick, line: opt.line, homeName: m.home?.name, awayName: m.away?.name }))
          : humanPickLabel({ market: g.marketKey, pick: opt.pick, line: opt.line, homeName: m.home?.name, awayName: m.away?.name });
        return buildDbOddTile(m, g.marketKey, opt.pick, optLbl, opt.odds, opt.line ?? '', g.source || 'PROVIDER_ODDS', oddsFmt, canBet, Boolean(g.suspended || opt.suspended), isDc);
      }).join('')}
    </div>
  </details>`;
}

function buildSbMatchRowHtml(m, matchById, fc, oddsFmt, showLeagueChip = false) {
  matchById.set(m.id, m);
  const isLive = m.state === 'in';
  const isPost = m.state === 'post';
  const isFav = fbState.favorites.has(String(m.id));
  const autoLock = getMatchAutoLock(m.id);
  const isLocked = fbState.manualLockedMatches.has(String(m.id)) || Boolean(autoLock);
  const isExpanded = fbState.expandedMatchIds.has(String(m.id));
  const isRowHt = isLive && (m.clock === 'HT' || /\b(ht|half[\s_-]*time|halftime|interval|break)\b/i.test(`${m.statusDetail || ''} ${m.periodId || ''}`));
  const timeBadge = isLive
    ? (isRowHt ? 'HT' : `${m.clock || 'LIVE'}`)
    : (formatShortMatchDate(m.date) || m.statusDetail || 'PRE');
  const ml = getEffectiveMoneyline(m);
  const canBet = !isPost && !isLocked;
  const mktView = fbState.marketView || '1x2';
  const flag = getCountryFlag(m.leagueCountry, m.leagueFlag);
  const hLabel = translateTeamName(m.home.shortName || m.home.name, currentLang);
  const aLabel = translateTeamName(m.away.shortName || m.away.name, currentLang);

  let primaryRowHtml = '';
  if (mktView === '1x2') {
    if (ml && ml.home && ml.away) {
      const mkKey = ml.is3Way ? '1X2' : 'MATCH_WINNER';
      primaryRowHtml = `<div class="db-odds-row ${ml.is3Way ? 'cols-3' : 'cols-2'}" dir="ltr">
        ${buildDbOddTile(m, mkKey, 'HOME', hLabel, ml.home, '', ml.source, oddsFmt, canBet, isLocked || !ml.bettable, false, isLive)}
        ${ml.is3Way ? buildDbOddTile(m, mkKey, 'DRAW', 'X', ml.draw, '', ml.source, oddsFmt, canBet, isLocked || !ml.bettable, false, isLive) : ''}
        ${buildDbOddTile(m, mkKey, 'AWAY', aLabel, ml.away, '', ml.source, oddsFmt, canBet, isLocked || !ml.bettable, false, isLive)}
      </div>`;
    } else {
      const uiLbl = {
        en: { susp: 'SUSPENDED', live: '● Live', up: 'Upcoming' },
        ckb: { susp: 'ڕاگیراوە', live: '● ڕاستەوخۆ', up: 'داهاتوو' },
        kmr: { susp: 'ڕاوەستیایە', live: '● لایڤ', up: 'داهاتی' },
        ar: { susp: 'موقوف', live: '● مباشر', up: 'قادم' }
      }[currentLang] || { susp: 'SUSPENDED', live: '● Live', up: 'Upcoming' };
      primaryRowHtml = `<div class="db-no-odds-line">${isLocked ? `🔒 ${escapeHtml(autoLock?.reason || uiLbl.susp)}` : (isLive ? uiLbl.live : uiLbl.up)}</div>`;
    }
  } else {
    const det = fbState.expandedDetails.get(String(m.id)) || null;
    const grp = getQuickCardMarketGroup(det ? { ...m, odds: det.odds || m.odds } : m, mktView, fbState.settings);
    if (grp && Array.isArray(grp.options) && grp.options.length) {
      const colsCls = grp.options.length === 2 ? 'cols-2' : 'cols-3';
      primaryRowHtml = `<div class="db-odds-row ${colsCls}">
        ${grp.options.slice(0, 3).map((opt) => {
          const optLbl = currentLang === 'en'
            ? opt.label
            : humanPickLabel({ market: grp.marketKey, pick: opt.pick, line: opt.line, homeName: m.home?.name, awayName: m.away?.name });
          return buildDbOddTile(m, grp.marketKey, opt.pick, optLbl, opt.odds, opt.line ?? '', grp.source || 'PROVIDER_ODDS', oddsFmt, canBet, isLocked || Boolean(grp.suspended || opt.suspended), false, isLive);
        }).join('')}
      </div>`;
    } else {
      const tapLbl = {
        en: { susp: 'Suspended', tap: 'Tap ›' },
        ckb: { susp: 'ڕاگیراوە', tap: 'داگرە ›' },
        kmr: { susp: 'ڕاوەستیایە', tap: 'دەست بدە ›' },
        ar: { susp: 'موقوف', tap: 'اضغط ›' }
      }[currentLang] || { susp: 'Suspended', tap: 'Tap ›' };
      primaryRowHtml = `<div class="db-no-odds-line">${isLocked ? `🔒 ${tapLbl.susp}` : tapLbl.tap}</div>`;
    }
  }

  let expandedHtml = '';
  if (isExpanded && !isPost) {
    const detState = fbState.expandedDetails.get(String(m.id));
    if (detState === 'loading') {
      const loadTxt = { en: 'Loading markets...', ckb: 'بارکردنی مارکێتەکان...', kmr: 'بارکرنا مارکێتان...', ar: 'جاري تحميل الأسواق...' }[currentLang] || 'Loading markets...';
      expandedHtml = `<div class="db-inline-wrap"><div class="db-inline-loading">${escapeHtml(loadTxt)}</div></div>`;
    } else {
      const detObj = detState && typeof detState === 'object' ? detState : null;
      const allMkts = buildSportsbookMarkets(m, detObj, fbState.settings);
      // Dynamically HIDE any category tab that has 0 markets (never show empty Corners/Cards/Shots!)
      const candidateTabs = [
        { key: 'all', label: sbMarketCatLabel('all', 'All') },
        { key: 'main', label: sbMarketCatLabel('main', 'Main') },
        { key: 'goals', label: sbMarketCatLabel('goals', 'Goals') },
        { key: 'corners', label: sbMarketCatLabel('corners', 'Corners') },
        { key: 'cards', label: sbMarketCatLabel('cards', 'Cards') },
        { key: 'shots', label: sbMarketCatLabel('shots', 'Shots') },
        { key: 'handicap', label: sbMarketCatLabel('handicap', 'Handicap') },
        { key: 'half', label: sbMarketCatLabel('half', '1st / 2nd Half') }
      ];
      const tabs = candidateTabs.filter((t) => {
        if (t.key === 'all') return true;
        if (t.key === 'main') return allMkts.some((g) => g.category === 'main' || ['1X2', 'GOALS_OU', 'DOUBLE_CHANCE', 'BTTS', 'DRAW_NO_BET'].includes(g.marketKey));
        return allMkts.some((g) => g.category === t.key);
      });
      let icat = fbState.expandedCat.get(String(m.id)) || 'all';
      if (!tabs.some((t) => t.key === icat)) icat = 'all';
      const vis = icat === 'all' ? allMkts : allMkts.filter((g) => g.category === icat || (icat === 'main' && ['1X2', 'GOALS_OU', 'DOUBLE_CHANCE', 'BTTS', 'DRAW_NO_BET'].includes(g.marketKey)));
      const viewAllTxt = {
        en: `View all ${allMkts.length} markets ›`,
        ckb: `بینینی هەموو ${allMkts.length} مارکێتەکان ›`,
        kmr: `دیتنا هەمی ${allMkts.length} مارکێتان ›`,
        ar: `عرض جميع الأسواق (${allMkts.length}) ›`
      }[currentLang] || `View all ${allMkts.length} markets ›`;
      expandedHtml = allMkts.length ? `<div class="db-inline-wrap">
        <div class="db-icat-strip">
          ${tabs.map((t) => `<button type="button" class="db-icat-btn ${icat === t.key ? 'active' : ''}" data-sb-icat="${escapeHtml(m.id)}|${t.key}">${escapeHtml(t.label)}</button>`).join('')}
        </div>
        ${vis.slice(0, 14).map((g, idx) => buildDbMarketCardHtml(m, g, oddsFmt, canBet, idx < 6)).join('')}
        <button type="button" class="db-more-link" data-fb-detail="${escapeHtml(m.id)}">${escapeHtml(viewAllTxt)}</button>
      </div>` : '';
    }
  }

  const scoreShown = isLive || (m.home.score !== null && m.away.score !== null);
  const trHomeFull = translateTeamName(m.home.name, currentLang);
  const trAwayFull = translateTeamName(m.away.name, currentLang);
  const trLeague = translateLeagueName(m.leagueName, currentLang);
  const trCountry = translateCountryName(m.leagueCountry, currentLang);
  const liveBoxTxt = { en: 'LIVE', ckb: 'LIVE', kmr: 'LIVE', ar: 'LIVE' }[currentLang] || 'LIVE';
  const liveRowMeta = `<span class="nwb-lg-inline">${leagueBadgeHtml(m, 14)}<span>${escapeHtml(trLeague)}${trCountry ? ` • ${escapeHtml(trCountry)}` : ''}</span></span>`;
  return `<div class="db-match-row ${isLive ? 'is-live nwb-live-card' : 'nwb-pre-card'} ${isLocked ? 'is-locked' : ''}">
    <div class="db-mrow-top" data-fb-detail="${escapeHtml(m.id)}">
      <div class="db-mrow-time mono ${isLive ? 'live' : ''}" dir="ltr">
        ${isLive ? `<span class="db-live-box">${escapeHtml(liveBoxTxt)}</span>` : ''}
        <span class="nwb-clock-txt">${escapeHtml(timeBadge)}</span>
        ${isLive ? liveRowMeta : ''}
        ${autoLock ? ` <span class="db-lock-chip">🔒 ${escapeHtml(autoLock.reason)}</span>` : ''}
      </div>
      <div class="db-mrow-icons">
        ${!isLive ? `<span class="nwb-pre-live-chip">LIVE</span>` : ''}
        <button type="button" class="sb-fav-ico ${isFav ? 'active' : ''}" data-fb-fav="${escapeHtml(m.id)}" aria-label="Favorite match">${isFav ? '★' : '☆'}</button>
        <button type="button" class="db-stat-ico" data-fb-detail="${escapeHtml(m.id)}" aria-label="Live Match Center">
          ${isLive
            ? `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="13" rx="2"></rect><path d="M8 21h8M12 17v4"></path></svg>`
            : `<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><rect x="3" y="13" width="3.5" height="8" rx="1"></rect><rect x="10" y="7" width="3.5" height="14" rx="1"></rect><rect x="17" y="10" width="3.5" height="11" rx="1"></rect></svg>`}
        </button>
      </div>
    </div>
    ${!isLive ? `<div class="db-mrow-sublg">${leagueBadgeHtml(m, 14)} <span>${escapeHtml(trLeague)}${trCountry ? ` • ${escapeHtml(trCountry)}` : ''}</span></div>` : ''}
    <div class="db-mrow-teams" data-fb-detail="${escapeHtml(m.id)}">
      ${isLive
        ? `<div class="db-mrow-tline nwb-live-tline" dir="ltr"><strong class="db-mrow-score mono">${m.home.score ?? 0}</strong><span class="db-mrow-tname" dir="auto">${escapeHtml(trHomeFull)}</span></div>
           <div class="db-mrow-tline nwb-live-tline" dir="ltr"><strong class="db-mrow-score mono">${m.away.score ?? 0}</strong><span class="db-mrow-tname" dir="auto">${escapeHtml(trAwayFull)}</span></div>`
        : `<div class="db-mrow-tline"><span class="db-mrow-tname-wrap"><span class="db-mrow-tname">${escapeHtml(trHomeFull)}</span></span>${scoreShown ? `<strong class="db-mrow-score mono">${m.home.score ?? 0}</strong>` : ''}</div>
           <div class="db-mrow-tline"><span class="db-mrow-tname-wrap"><span class="db-mrow-tname">${escapeHtml(trAwayFull)}</span></span>${scoreShown ? `<strong class="db-mrow-score mono">${m.away.score ?? 0}</strong>` : ''}</div>`}
    </div>
    <div class="db-odds-bar">
      <div class="db-odds-slot">${primaryRowHtml}</div>
      ${isLive
        ? `<button type="button" class="db-exp-btn nwb-more-btn" data-fb-detail="${escapeHtml(m.id)}" aria-label="All markets">›</button>`
        : `<button type="button" class="db-exp-btn ${isExpanded ? 'open' : ''}" data-sb-expand="${escapeHtml(m.id)}" aria-label="Quick markets" aria-expanded="${isExpanded}">${isExpanded ? '−' : '⌄'}</button>`}
    </div>
    ${expandedHtml}
  </div>`;
}

function renderFootballMatches() {
  if (!state.isProAdmin) return;
  const listEl = document.getElementById('fb-matches-list');
  const metaEl = document.getElementById('fb-feed-meta');
  if (!listEl) return;
  const fc = getFbCopy();
  const oddsFmt = fbState.settings?.odds_format || 'decimal';
  const disCountries = Array.isArray(fbState.settings?.disabled_countries) ? fbState.settings.disabled_countries : [];
  const disLeagues = Array.isArray(fbState.settings?.disabled_leagues) ? fbState.settings.disabled_leagues : [];
  const disMatches = Array.isArray(fbState.settings?.disabled_matches) ? fbState.settings.disabled_matches : [];
  const matchById = new Map();

  const favCntEl = document.getElementById('sb-fav-bar-cnt');
  if (favCntEl) favCntEl.textContent = String(fbState.favorites.size);
  const favBtn = document.getElementById('btn-sb-fav-bar');
  if (favBtn) {
    favBtn.classList.toggle('active', fbState.status === 'fav');
    favBtn.setAttribute('aria-expanded', String(fbState.status === 'fav'));
  }

  const mktSel = document.getElementById('sb-market-select');
  if (mktSel && mktSel.value !== fbState.marketView) mktSel.value = fbState.marketView;

  updateSbFabBadge();
  renderSbFeaturedCarousel(matchById);

  renderSbDesktopSidebar();
  renderSbDesktopSlip();

  const liveEnabled = fbState.settings?.live_enabled !== false;
  const upcomingEnabled = fbState.settings?.upcoming_enabled !== false;
  if (fbState.sport === 'live' && !liveEnabled) {
    listEl.innerHTML = `<div class="fb-unavail-box">${escapeHtml(fc.liveDisabledMsg)}</div>`;
    return;
  }
  const disSports = Array.isArray(fbState.settings?.disabled_sports) ? fbState.settings.disabled_sports : [];
  if (fbState.sport !== 'live' && disSports.includes(fbState.sport)) {
    listEl.innerHTML = `<p class="panel-copy" style="text-align:center;padding:20px 10px;">${escapeHtml(fc.sportUnavail(fc.sports[fbState.sport] || fbState.sport))}</p>`;
    return;
  }
  const isDemo = isDemoSportsbookMode();
  const LIVE_SUPPORTED_SPORTS = new Set(['live', 'football', 'tennis', 'basketball', 'hockey', 'american_football', 'volleyball', 'table_tennis', 'cricket']);
  if (!isDemo && !LIVE_SUPPORTED_SPORTS.has(fbState.sport)) {
    const hasAnyForSport = fbState.matches.some((m) => (m.sport || 'football') === fbState.sport);
    if (!hasAnyForSport) {
      listEl.innerHTML = `<p class="panel-copy" style="text-align:center;padding:20px 10px;">${escapeHtml(fc.sportUnavail(fc.sports[fbState.sport] || fbState.sport))}</p>`;
      return;
    }
  }
  if (!upcomingEnabled && fbState.status === 'pre') {
    listEl.innerHTML = `<div class="fb-unavail-box">${escapeHtml(fc.upcomingDisabledMsg)}</div>`;
    return;
  }

  document.getElementById('btn-sb-group-league')?.classList.toggle('active', fbState.groupBy === 'league' || !fbState.groupBy);
  document.getElementById('btn-sb-group-time')?.classList.toggle('active', fbState.groupBy === 'time');
  document.getElementById('btn-sb-group-featured')?.classList.toggle('active', fbState.groupBy === 'featured');

  if (fbState.loading && !fbState.matches.length) {
    const skel = `<div class="fb-skeleton-card" aria-hidden="true">
      <div class="fb-skel-line short"></div>
      <div class="fb-skel-line long"></div>
      <div class="fb-skel-line long"></div>
      <div class="fb-skel-row"><div class="fb-skel-btn"></div><div class="fb-skel-btn"></div><div class="fb-skel-btn"></div></div>
    </div>`;
    listEl.innerHTML = skel.repeat(4);
    return;
  }
  if (fbState.error) {
    const errDet = state.isProAdmin ? `<div class="muted-small mono" style="margin-top:6px;opacity:0.85;">${escapeHtml(fbState.error)}</div>` : '';
    listEl.innerHTML = `<div class="fb-unavail-box">${escapeHtml(fc.fetchErr)}${errDet}<div style="margin-top:10px;"><button type="button" id="btn-fb-retry-load" class="mini-action-btn emerald">${escapeHtml(fc.retryBtn || 'Retry')}</button></div></div>`;
    listEl.querySelector('#btn-fb-retry-load')?.addEventListener('click', () => loadFootballBoard(true));
    return;
  }

  const q = (fbState.search || '').trim().toLowerCase();
  const isLivePage = fbState.viewMode === 'live';
  // Strictly separate LIVE page (in-play only) from Home page (upcoming only) & hide finished!
  const filtered = fbState.matches.filter((m) => {
    if (m.state === 'post' || m.completed) return false;
    if (isLivePage && m.state !== 'in') return false;
    if (!isLivePage && fbState.status !== 'fav' && m.state !== 'pre') return false;
    if (fbState.sport !== 'live' && (m.sport || 'football') !== fbState.sport) return false;
    if (disCountries.includes(m.leagueCountry) || disLeagues.includes(m.leagueSlug) || disMatches.includes(String(m.id))) return false;
    if (fbState.status === 'fav' && !fbState.favorites.has(String(m.id))) return false;
    if (fbState.country && m.leagueCountry !== fbState.country) return false;
    if (!q) return true;
    return (
      String(m.home.name).toLowerCase().includes(q) ||
      String(m.away.name).toLowerCase().includes(q) ||
      String(m.leagueName).toLowerCase().includes(q) ||
      String(m.leagueCountry || '').toLowerCase().includes(q) ||
      translateTeamName(m.home.name, currentLang).toLowerCase().includes(q) ||
      translateTeamName(m.away.name, currentLang).toLowerCase().includes(q) ||
      translateLeagueName(m.leagueName, currentLang).toLowerCase().includes(q) ||
      translateCountryName(m.leagueCountry || '', currentLang).toLowerCase().includes(q)
    );
  });

  if (metaEl) {
    const liveMatches = fbState.matches.filter((m) => m.state === 'in');
    const liveCnt = liveMatches.length;
    const liveOddsCnt = liveMatches.filter((m) => m.hasLiveOdds || (m.odds?.isLive && m.odds?.moneyline)).length;
    const liveScoreOnlyCnt = Math.max(0, liveCnt - liveOddsCnt);
    const withOddsCnt = filtered.filter((m) => m.odds?.moneyline && (Number(m.odds.moneyline.home) > 1 || Number(m.odds.moneyline.away) > 1)).length;
    const lgCnt = new Set(filtered.map((m) => m.leagueSlug || m.leagueName)).size;
    const tStr = fbState.fetchedAt ? new Date(fbState.fetchedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '';
    const warnStr = (state.isProAdmin && Array.isArray(fbState.warnings) && fbState.warnings.length) ? ` • ⚠ ${fbState.warnings[0]}` : '';
    const liveSummary = liveCnt > 0
      ? `${liveCnt} live (${liveOddsCnt} odds / ${liveScoreOnlyCnt} score only)`
      : `0 live`;
    metaEl.textContent = `${filtered.length} matches • ${lgCnt} leagues • ${liveSummary} • ${withOddsCnt} with odds${tStr ? ` • ${tStr}` : ''}${warnStr}`;
  }

  const titleEl = document.getElementById('fb-page-title');
  if (titleEl) {
    titleEl.textContent = isLivePage ? 'LIVE' : (fbState.status === 'fav' ? fc.favBarLbl : fc.pageTitle);
  }
  syncSportsbookPageChrome();

  if (!filtered.length) {
    listEl.innerHTML = `<div style="text-align:center;padding:16px 0;"><p class="panel-copy" style="margin:0 0 10px;">${escapeHtml(fc.emptyMatches)}</p><button type="button" id="btn-fb-retry-load" class="mini-action-btn emerald">${escapeHtml(fc.retryBtn || 'Retry')}</button></div>`;
    listEl.querySelector('#btn-fb-retry-load')?.addEventListener('click', () => loadFootballBoard(true));
    return;
  }

  if (fbState.groupBy === 'time' || fbState.groupBy === 'featured') {
    const featSet = new Set((fbState.settings?.featured_match_ids || []).map(String));
    const sorted = [...filtered].sort((a, b) => {
      if (fbState.groupBy === 'featured') {
        const fa = (featSet.has(String(a.id)) || a.isFeatured) ? 0 : 1;
        const fb = (featSet.has(String(b.id)) || b.isFeatured) ? 0 : 1;
        if (fa !== fb) return fa - fb;
      }
      const rank = (x) => x.state === 'in' ? 0 : (x.state === 'pre' ? 1 : 2);
      if (rank(a) !== rank(b)) return rank(a) - rank(b);
      if (fbState.groupBy === 'featured') {
        const pa = getLeaguePriorityRank(a);
        const pb = getLeaguePriorityRank(b);
        if (pa !== pb) return pa - pb;
      }
      return String(a.date || '').localeCompare(String(b.date || ''));
    });
    listEl.innerHTML = `<div class="sb-league-acc">${sorted.map((m) => buildSbMatchRowHtml(m, matchById, fc, oddsFmt, true)).join('')}</div>`;
  } else {
    const groups = new Map();
    filtered.forEach((m) => {
      const key = m.leagueSlug || m.leagueName || 'other';
      if (!groups.has(key)) {
        groups.set(key, {
          key,
          flag: getCountryFlag(m.leagueCountry, m.leagueFlag),
          country: m.leagueCountry || '',
          name: m.leagueName || key,
          sampleMatch: m,
          priorityRank: getLeaguePriorityRank(m),
          liveCount: 0,
          items: []
        });
      }
      const g = groups.get(key);
      if (m.state === 'in') g.liveCount += 1;
      g.items.push(m);
    });

    // ALWAYS sort league groups so Pinned Leagues -> Champions League / Europa / Conference ->
    // Premier League / La Liga / Serie A / Bundesliga / Ligue 1 -> Regional Favorites come FIRST!
    const orderedGroups = [...groups.values()].sort((a, b) => {
      const pinA = fbState.myLeagues.has(a.key) ? 0 : 1;
      const pinB = fbState.myLeagues.has(b.key) ? 0 : 1;
      if (pinA !== pinB) return pinA - pinB;
      if (a.priorityRank !== b.priorityRank) return a.priorityRank - b.priorityRank;
      if (a.liveCount !== b.liveCount) return b.liveCount - a.liveCount;
      return String(a.name || '').localeCompare(String(b.name || ''));
    });

    // Sort matches inside each league (live first, then earliest kickoff)
    for (const g of orderedGroups) {
      g.items.sort((a, b) => {
        const ra = a.state === 'in' ? 0 : 1;
        const rb = b.state === 'in' ? 0 : 1;
        if (ra !== rb) return ra - rb;
        return String(a.date || '').localeCompare(String(b.date || ''));
      });
    }

    // Keep top 8 + ALL live flagship leagues expanded immediately
    const autoCollapseKey = `${fbState.sport}|${fbState.date || 'live'}|${fbState.status}|${fbState.country || ''}`;
    if (!q && orderedGroups.length > 10 && fbState._leagueAutoCollapseKey !== autoCollapseKey) {
      fbState._leagueAutoCollapseKey = autoCollapseKey;
      fbState.collapsedLeagues.clear();
      orderedGroups.forEach((g, idx) => {
        if (idx >= 8 && g.liveCount === 0 && g.priorityRank > 25) {
          fbState.collapsedLeagues.add(g.key);
        }
      });
    }

    listEl.innerHTML = orderedGroups.map((g) => {
      const isCol = !q && fbState.collapsedLeagues.has(g.key);
      const pinned = fbState.myLeagues.has(g.key);
      const trLg = translateLeagueName(g.name, currentLang);
      const trCo = translateCountryName(g.country, currentLang);
      return `<div class="sb-league-acc ${isCol ? 'collapsed' : ''}" data-sb-acc="${escapeHtml(g.key)}">
        <div class="sb-lg-acc-head-wrap">
          <button type="button" class="sb-lg-star-btn ${pinned ? 'active' : ''}" data-sb-pin-lg="${escapeHtml(g.key)}" aria-label="Pin league">${pinned ? '★' : '☆'}</button>
          <button type="button" class="sb-lg-acc-head" data-sb-acc-toggle="${escapeHtml(g.key)}" aria-expanded="${!isCol}">
            <span class="sb-lg-acc-left">
              ${leagueBadgeHtml(g.sampleMatch, 17)}
              <span class="sb-lg-acc-title">${escapeHtml(trLg)}${trCo ? ` <span class="sb-lg-country">• ${escapeHtml(trCo)}</span>` : ''}</span>
            </span>
            <span class="sb-lg-acc-right">
              ${g.liveCount > 0 ? `<span class="sb-lg-live-pill mono">${g.liveCount}</span>` : ''}
              <span class="sb-lg-chev nwb-acc-toggle">${isCol ? '▸' : '−'}</span>
            </span>
          </button>
        </div>
        <div class="sb-lg-acc-body">
          ${g.items.map((m) => buildSbMatchRowHtml(m, matchById, fc, oddsFmt, false)).join('')}
        </div>
      </div>`;
    }).join('');
  }

  listEl.querySelectorAll('[data-sb-pin-lg]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMyLeagueSlug(btn.dataset.sbPinLg);
      renderFootballMatches();
    });
  });
  listEl.querySelectorAll('[data-sb-acc-toggle]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.sbAccToggle;
      if (!k) return;
      if (fbState.collapsedLeagues.has(k)) fbState.collapsedLeagues.delete(k);
      else fbState.collapsedLeagues.add(k);
      const acc = btn.closest('.sb-league-acc');
      const isCol = fbState.collapsedLeagues.has(k);
      acc?.classList.toggle('collapsed', isCol);
      btn.setAttribute('aria-expanded', String(!isCol));
      const chev = btn.querySelector('.sb-lg-chev');
      if (chev) chev.textContent = isCol ? '▸' : '−';
    });
  });
  listEl.querySelectorAll('[data-sb-expand]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.stopPropagation();
      const id = String(btn.dataset.sbExpand || '');
      if (!id) return;
      if (fbState.expandedMatchIds.has(id)) {
        fbState.expandedMatchIds.delete(id);
        renderFootballMatches();
        return;
      }
      fbState.expandedMatchIds.add(id);
      const m = matchById.get(id);
      if (m && !fbState.expandedDetails.has(id)) {
        fbState.expandedDetails.set(id, 'loading');
        renderFootballMatches();
        try {
          const det = await sbAdapter.fetchMatchDetail(m.leagueSlug, m.id, false);
          fbState.expandedDetails.set(id, det || null);
        } catch (_) {
          fbState.expandedDetails.set(id, null);
        }
        renderFootballMatches();
        return;
      }
      renderFootballMatches();
    });
  });
  listEl.querySelectorAll('[data-sb-icat]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const [id, cat] = String(btn.dataset.sbIcat || '').split('|');
      if (!id || !cat) return;
      fbState.expandedCat.set(id, cat);
      renderFootballMatches();
    });
  });
  listEl.querySelectorAll('[data-fb-fav]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggleMatchFavorite(matchById.get(btn.dataset.fbFav));
    });
  });
  listEl.querySelectorAll('[data-fb-pick]').forEach((btn) => {
    btn.addEventListener('click', () => handleSbPickClick(btn.dataset.fbPick, matchById));
  });
  listEl.querySelectorAll('.sb-bk-link').forEach((a) => {
    a.addEventListener('click', (e) => e.stopPropagation());
  });
  listEl.querySelectorAll('[data-fb-detail]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const m = matchById.get(el.dataset.fbDetail);
      if (m) openFootballMatchDetail(m);
    });
  });

  // Immediately hydrate any real official club & league logos not yet in cache (in-place DOM swap, zero flicker!)
  if (typeof warmLiveSportsLogos === 'function') {
    warmLiveSportsLogos(fbState.sport || 'football', onBulkLogosWarmed);
  }
  scheduleLogoHydration(filtered);
}

const MIN_BET_ODDS = 1.70;

function getSlipRulesCopy(lang = currentLang) {
  const dict = {
    en: {
      openBetsTitle: (n) => `Open Bets (${n})`,
      openPill: 'OPEN',
      minOddsErr: `Minimum odds to place a bet is ${MIN_BET_ODDS.toFixed(2)}.`,
      minOddsTag: `Min ${MIN_BET_ODDS.toFixed(2)}`,
      lockedBadge: 'Locked',
      lockedErr: 'Selection locked or suspended — remove it to continue.',
      checkingLive: 'Verifying live odds & lock status...',
      oddsChanged: (changes) => `Odds changed (${changes}) — review new odds and confirm again.`,
      acceptPlace: 'Accept & Place Bet',
      matchEnded: 'Match ended',
      noLiveOdds: 'Live odds unavailable — selection locked.',
      lowOddsBadge: 'Below 1.70',
      tapToOpenBets: 'View all'
    },
    kmr: {
      openBetsTitle: (n) => `بێتێن ڤەکری (${n})`,
      openPill: 'ڤەکری',
      minOddsErr: `کێمترین ئۆدز بۆ بێت کرنێ ${MIN_BET_ODDS.toFixed(2)} یە.`,
      minOddsTag: `کێمترین ${MIN_BET_ODDS.toFixed(2)}`,
      lockedBadge: 'قفلکری',
      lockedErr: 'ئەڤ بێتە قفلکریە — ژ بێت سلیپێ لاببە دا بەردەوام بی.',
      checkingLive: 'پشکنینا ئۆدزێن راستەقینە و قفلی...',
      oddsChanged: (changes) => `ئۆدز هاتنە گوهۆڕین (${changes}) — جارەکا دی پشتڕاست بکە.`,
      acceptPlace: 'قەبول بکە و بێت بکە',
      matchEnded: 'یاری ب دوماهی هات',
      noLiveOdds: 'ئۆدزێن لایف نینن — قفلکریە.',
      lowOddsBadge: 'کێمتر ژ 1.70',
      tapToOpenBets: 'هەمییان ببینە'
    },
    ckb: {
      openBetsTitle: (n) => `بێتە کراوەکان (${n})`,
      openPill: 'کراوە',
      minOddsErr: `کەمترین ئۆدز بۆ گرەوکردن ${MIN_BET_ODDS.toFixed(2)} ـە.`,
      minOddsTag: `کەمترین ${MIN_BET_ODDS.toFixed(2)}`,
      lockedBadge: 'قفڵکراو',
      lockedErr: 'ئەم هەڵبژاردنە قفڵکراوە — لای ببە بۆ بەردەوامبوون.',
      checkingLive: 'پشکنینی ئۆدزە ڕاستەقینەکان و قفڵ...',
      oddsChanged: (changes) => `ئۆدز گۆڕا (${changes}) — دووبارە پەسەندی بکە.`,
      acceptPlace: 'قبوڵکردن و گرەوکردن',
      matchEnded: 'یاری تەواو بوو',
      noLiveOdds: 'ئۆدزی لایف بەردەست نییە — قفڵکراوە.',
      lowOddsBadge: 'کەمتر لە 1.70',
      tapToOpenBets: 'هەمووی ببینە'
    },
    ar: {
      openBetsTitle: (n) => `الرهانات المفتوحة (${n})`,
      openPill: 'مفتوح',
      minOddsErr: `الحد الأدنى للأودز للرهان هو ${MIN_BET_ODDS.toFixed(2)}.`,
      minOddsTag: `الحد الأدنى ${MIN_BET_ODDS.toFixed(2)}`,
      lockedBadge: 'مقفل',
      lockedErr: 'أحد الاختيارات مقفل أو موقوف — احذفه للمتابعة.',
      checkingLive: 'جاري التحقق من الأودز المباشرة والحالة...',
      oddsChanged: (changes) => `تغير الأودز (${changes}) — راجع الأودز الجديدة وأكد الرهان.`,
      acceptPlace: 'قبول وتأكيد الرهان',
      matchEnded: 'انتهت المباراة',
      noLiveOdds: 'الأودز المباشرة غير متوفرة — الاختيار مقفل.',
      lowOddsBadge: 'أقل من 1.70',
      tapToOpenBets: 'عرض الكل'
    }
  };
  return dict[lang] || dict.en;
}

function getSlipEvalResult() {
  const matchLookup = (id) => fbState.matches.find((m) => String(m.id) === String(id)) || null;
  return evaluateBetBuilderGroups(fbState.slip, fbState.settings, matchLookup);
}

function checkSlipMinOdds(evalRes, mode = 'multiple') {
  if (!evalRes || !evalRes.groups?.length || evalRes.hasConflict) return { ok: true, failingOdds: null };
  if (mode === 'single') {
    const low = evalRes.groups.find((g) => Number(g.odds || 0) < MIN_BET_ODDS);
    return low ? { ok: false, failingOdds: Number(low.odds || 0) } : { ok: true, failingOdds: null };
  }
  if (mode === 'system' && evalRes.groups.length >= 2) {
    const grps = evalRes.groups;
    // With 2 selections, System splits into 2 separate Singles (k=1) — suggest Multiple when combined >= 1.70
    if (grps.length === 2) {
      const low = grps.find((g) => Number(g.odds || 0) < MIN_BET_ODDS);
      const combOk = Number(evalRes.combinedOdds || 0) >= MIN_BET_ODDS;
      if (low) {
        return { ok: false, failingOdds: Number(low.odds || 0), needsMultiple: combOk, combinedOdds: Number(evalRes.combinedOdds || 0) };
      }
      return { ok: true, failingOdds: null };
    }
    const k = grps.length - 1;
    let minCombo = Infinity;
    const rec = (start, cur) => {
      if (cur.length === k) {
        const prod = cur.reduce((acc, g) => acc * Number(g.odds || 1), 1);
        if (prod < minCombo) minCombo = prod;
        return;
      }
      for (let i = start; i <= grps.length - (k - cur.length); i++) {
        cur.push(grps[i]);
        rec(i + 1, cur);
        cur.pop();
      }
    };
    rec(0, []);
    if (Number.isFinite(minCombo) && minCombo < MIN_BET_ODDS) {
      return { ok: false, failingOdds: Number(minCombo.toFixed(2)) };
    }
    return { ok: true, failingOdds: null };
  }
  const comb = Number(evalRes.combinedOdds || 0);
  return comb < MIN_BET_ODDS ? { ok: false, failingOdds: comb } : { ok: true, failingOdds: null };
}

function isLegCurrentlyLocked(leg) {
  if (!leg) return false;
  if (leg.locked || leg.matchState === 'post' || leg.finishedLocked) return true;
  if (fbState.bookingCodeExpired) return true;
  const mid = String(leg.matchId || '');
  if (fbState.manualLockedMatches.has(mid) || Boolean(getMatchAutoLock(mid))) return true;
  const liveMatch = fbState.matches.find((m) => String(m.id) === mid) || (fbState.activeMatch && String(fbState.activeMatch.id) === mid ? fbState.activeMatch : null);
  const det = fbState.activeDetail && String(fbState.activeDetail.id) === mid ? fbState.activeDetail : null;
  if (det?.completed || liveMatch?.completed || (det?.state || liveMatch?.state) === 'post') return true;
  return false;
}

function getLegLockLabel(leg) {
  const sc = getSlipRulesCopy();
  if (fbState.bookingCodeExpired || leg.lockReason === 'CODE_EXPIRED') return 'Expired (24h)';
  if (leg.lockReason === 'MATCH_ENDED' || leg.finishedLocked || leg.matchState === 'post') return sc.matchEnded || 'Finished';
  if (leg.lockReason === 'NO_LIVE_ODDS') return sc.noLiveOdds;
  const mid = String(leg.matchId || '');
  const auto = getMatchAutoLock(mid);
  if (auto?.reason) return `${sc.lockedBadge} • ${auto.reason}`;
  if (leg.lockReason && leg.lockReason !== 'LOCKED') return `${sc.lockedBadge} • ${leg.lockReason}`;
  return sc.lockedBadge;
}

async function verifyAndSyncSlipLive(opts = {}) {
  if (!fbState.slip.length) return { changed: false, locked: false, changeLabels: [] };
  if (isDemoSportsbookMode()) return { changed: false, locked: false, changeLabels: [] };
  const forceFresh = Boolean(opts.forceFresh);
  const uniqueIds = [...new Set(fbState.slip.map((s) => String(s.matchId)))];
  const detailsById = new Map();

  await Promise.all(uniqueIds.map(async (mid) => {
    const sampleLeg = fbState.slip.find((s) => String(s.matchId) === mid);
    const liveMatch = fbState.matches.find((m) => String(m.id) === mid) ||
      (fbState.activeMatch && String(fbState.activeMatch.id) === mid ? fbState.activeMatch : null);
    const hint = liveMatch || (sampleLeg ? {
      id: mid,
      leagueSlug: sampleLeg.leagueSlug,
      sport: sampleLeg.sport || 'football',
      date: sampleLeg.matchDate || '',
      state: sampleLeg.matchState || 'pre',
      home: { name: sampleLeg.homeName, score: sampleLeg.homeScore },
      away: { name: sampleLeg.awayName, score: sampleLeg.awayScore }
    } : null);
    try {
      const det = await sbAdapter.fetchMatchDetail(sampleLeg?.leagueSlug || '', mid, forceFresh, hint);
      if (det) detailsById.set(mid, det);
    } catch (_) {}
  }));

  const nowIso = new Date().toISOString();
  let changed = false;
  let anyLocked = false;
  const changeLabels = [];

  for (const s of fbState.slip) {
    const mid = String(s.matchId);
    const liveMatch = fbState.matches.find((m) => String(m.id) === mid) ||
      (fbState.activeMatch && String(fbState.activeMatch.id) === mid ? fbState.activeMatch : null);
    const det = detailsById.get(mid) || (fbState.activeDetail && String(fbState.activeDetail.id) === mid ? fbState.activeDetail : null);
    const autoLock = getMatchAutoLock(mid);

    if (autoLock || fbState.manualLockedMatches.has(mid)) {
      s.locked = true;
      s.lockReason = autoLock?.reason || 'MANUAL_LOCK';
      anyLocked = true;
      continue;
    }

    const st = det?.state || liveMatch?.state || 'pre';
    s.matchState = st;
    if (st === 'post' || det?.completed || liveMatch?.completed) {
      s.locked = true;
      s.lockReason = 'MATCH_ENDED';
      anyLocked = true;
      continue;
    }

    if (st === 'in' && (det?.feedLagSuspended || liveMatch?.feedLagSuspended)) {
      s.locked = true;
      s.lockReason = det?.feedLagReason || liveMatch?.feedLagReason || 'FEED_LAG_SYNC';
      anyLocked = true;
      continue;
    }

    const matchRef = liveMatch || (det ? { ...det, sport: det.sport || 'football', home: det.home, away: det.away } : null);
    const mkts = matchRef ? buildSportsbookMarkets(matchRef, det, fbState.settings) : [];
    if (st === 'in' && mkts.length === 0) {
      s.locked = true;
      s.lockReason = det ? 'SUSPENDED' : 'NO_LIVE_ODDS';
      anyLocked = true;
      continue;
    }
    const grp = mkts.find((g) => String(g.marketKey).toUpperCase() === String(s.market).toUpperCase());
    if (grp?.suspended) {
      s.locked = true;
      s.lockReason = grp.suspendReason || 'SUSPENDED';
      anyLocked = true;
      continue;
    }

    const liveOpt = grp?.options?.find((o) => String(o.pick).toUpperCase() === String(s.pick).toUpperCase());
    if (det && (!liveOpt || liveOpt.suspended || !Number.isFinite(Number(liveOpt.odds)) || Number(liveOpt.odds) <= 1.01)) {
      s.locked = true;
      s.lockReason = 'SUSPENDED';
      anyLocked = true;
      continue;
    }

    s.locked = false;
    s.lockReason = '';
    if (det?.home?.score !== null && det?.home?.score !== undefined) s.homeScore = det.home.score;
    if (det?.away?.score !== null && det?.away?.score !== undefined) s.awayScore = det.away.score;
    if (det?.clock) s.matchClock = det.clock;
    s.fetchedAt = nowIso;

    if (liveOpt && Number(liveOpt.odds) > 1.01) {
      const freshOdds = Number(Number(liveOpt.odds).toFixed(2));
      const oldOdds = Number(Number(s.odds).toFixed(2));
      if (Math.abs(freshOdds - oldOdds) >= 0.01) {
        s.prevOdds = oldOdds;
        s.odds = freshOdds;
        s.oddsChangedDir = freshOdds > oldOdds ? 'up' : 'down';
        changed = true;
        changeLabels.push(`${oldOdds.toFixed(2)} → ${freshOdds.toFixed(2)}`);
      }
    }
  }

  return { changed, locked: anyLocked, changeLabels };
}

const BET_SCORES_STORAGE_KEY = 'novakeno_bet_scores_v2';

function normBetScoreTeamKey(h, a) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ').trim();
  const hn = norm(h);
  const an = norm(a);
  return (hn && an) ? `t:${hn}|${an}` : '';
}

function loadBetScoreCache() {
  if (fbState._betScoreCacheLoaded) return;
  fbState._betScoreCacheLoaded = true;
  if (!(fbState.betScoreCache instanceof Map)) fbState.betScoreCache = new Map();
  try { localStorage.removeItem('novakeno_bet_scores_v1'); } catch (_) {}
  try {
    const raw = localStorage.getItem(BET_SCORES_STORAGE_KEY);
    if (!raw) return;
    const obj = JSON.parse(raw);
    if (obj && typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) {
        if (v && typeof v === 'object' && v.h !== null && v.h !== undefined && v.a !== null && v.a !== undefined) {
          fbState.betScoreCache.set(k, v);
        }
      }
    }
  } catch (_) {}
}

function saveBetScoreCache() {
  try {
    if (!(fbState.betScoreCache instanceof Map)) return;
    const entries = [...fbState.betScoreCache.entries()]
      .filter(([, v]) => v && v.h !== null && v.h !== undefined && v.a !== null && v.a !== undefined)
      .sort((a, b) => Number(b[1].updatedAt || 0) - Number(a[1].updatedAt || 0))
      .slice(0, 200);
    const out = {};
    for (const [k, v] of entries) out[k] = v;
    localStorage.setItem(BET_SCORES_STORAGE_KEY, JSON.stringify(out));
  } catch (_) {}
}

function storeBetScoreEntry(matchId, homeName, awayName, detail) {
  if (!detail) return null;
  loadBetScoreCache();
  const hRaw = detail.home?.score;
  const aRaw = detail.away?.score;
  const h = (hRaw !== null && hRaw !== undefined && hRaw !== '' && Number.isFinite(Number(hRaw))) ? Number(hRaw) : null;
  const a = (aRaw !== null && aRaw !== undefined && aRaw !== '' && Number.isFinite(Number(aRaw))) ? Number(aRaw) : null;
  if (h === null || a === null) return null;

  const hHtRaw = detail.home?.htScore;
  const aHtRaw = detail.away?.htScore;
  const htH = (hHtRaw !== null && hHtRaw !== undefined && hHtRaw !== '' && Number.isFinite(Number(hHtRaw))) ? Number(hHtRaw) : null;
  const htA = (aHtRaw !== null && aHtRaw !== undefined && aHtRaw !== '' && Number.isFinite(Number(aHtRaw))) ? Number(aHtRaw) : null;

  const rawState = String(detail.state || '').toLowerCase();
  if (rawState === 'pre' && !detail.completed) return null;
  const completed = Boolean(detail.completed || rawState === 'post');
  const state = completed ? 'post' : (rawState === 'in' ? 'in' : 'pre');
  const clock = String(detail.clock || detail.statusDetail || detail.periodId || '').trim();
  const statusDetail = String(detail.statusDetail || detail.periodId || '').trim();

  const hS = detail.rawStatsMap?.home || {};
  const aS = detail.rawStatsMap?.away || {};
  const sumStat = (k) => {
    const hv = Number(hS[k]);
    const av = Number(aS[k]);
    if (!Number.isFinite(hv) && !Number.isFinite(av)) return null;
    return (Number.isFinite(hv) ? hv : 0) + (Number.isFinite(av) ? av : 0);
  };
  const corners = sumStat('wonCorners');
  const yc = sumStat('yellowCards');
  const rc = sumStat('redCards');
  const cards = (yc !== null || rc !== null) ? ((yc || 0) + (rc || 0)) : null;
  const sot = sumStat('shotsOnTarget');
  const numOrNull = (v) => (v !== null && v !== undefined && Number.isFinite(Number(v))) ? Number(v) : null;

  const prevById = matchId ? fbState.betScoreCache.get(`id:${String(matchId)}`) : null;
  const entry = {
    h,
    a,
    htH: htH !== null ? htH : (prevById?.htH ?? null),
    htA: htA !== null ? htA : (prevById?.htA ?? null),
    clock: clock || (completed ? 'FT' : (prevById?.clock || '')),
    statusDetail: statusDetail || prevById?.statusDetail || '',
    state,
    completed,
    corners: corners !== null ? corners : (prevById?.corners ?? null),
    cornersH: numOrNull(hS.wonCorners) ?? prevById?.cornersH ?? null,
    cornersA: numOrNull(aS.wonCorners) ?? prevById?.cornersA ?? null,
    cards: cards !== null ? cards : (prevById?.cards ?? null),
    ycH: numOrNull(hS.yellowCards) ?? prevById?.ycH ?? null,
    ycA: numOrNull(aS.yellowCards) ?? prevById?.ycA ?? null,
    rcH: numOrNull(hS.redCards) ?? prevById?.rcH ?? null,
    rcA: numOrNull(aS.redCards) ?? prevById?.rcA ?? null,
    sot: sot !== null ? sot : (prevById?.sot ?? null),
    sotH: numOrNull(hS.shotsOnTarget) ?? prevById?.sotH ?? null,
    sotA: numOrNull(aS.shotsOnTarget) ?? prevById?.sotA ?? null,
    rawStatsMap: (hS && Object.keys(hS).length) || (aS && Object.keys(aS).length)
      ? { home: { ...hS }, away: { ...aS } }
      : (prevById?.rawStatsMap || null),
    updatedAt: Date.now()
  };

  if (matchId) fbState.betScoreCache.set(`id:${String(matchId)}`, entry);
  const tk = normBetScoreTeamKey(homeName, awayName);
  if (tk) fbState.betScoreCache.set(tk, entry);
  return entry;
}

function getBetSelectionScoreInfo(sel, bet) {
  loadBetScoreCache();
  const mId = String(sel?.match_id || sel?.matchId || '').trim();
  const home = String(sel?.home_name || sel?.homeName || '').trim();
  const away = String(sel?.away_name || sel?.awayName || '').trim();
  const tk = normBetScoreTeamKey(home, away);

  const cachedById = mId ? fbState.betScoreCache.get(`id:${mId}`) : null;
  const cachedByTeams = tk ? fbState.betScoreCache.get(tk) : null;
  const cached = (cachedById && cachedByTeams)
    ? (Number(cachedById.updatedAt || 0) >= Number(cachedByTeams.updatedAt || 0) ? cachedById : cachedByTeams)
    : (cachedById || cachedByTeams || null);

  const boardMatch = (fbState.matches || []).find((m) =>
    (mId && String(m.id) === mId) ||
    (tk && normBetScoreTeamKey(m.home?.name, m.away?.name) === tk)
  ) || null;

  const boardHasScore = boardMatch && boardMatch.home?.score !== null && boardMatch.home?.score !== undefined &&
    boardMatch.away?.score !== null && boardMatch.away?.score !== undefined &&
    (boardMatch.state === 'in' || boardMatch.state === 'post');

  if (boardHasScore) {
    const bState = boardMatch.completed || boardMatch.state === 'post' ? 'post' : 'in';
    const preferBoard = !cached || (bState === 'post' && cached.state !== 'post') || (cached.state === 'in' && (Date.now() - Number(cached.updatedAt || 0)) > 8000);
    if (preferBoard) {
      return {
        hasScore: true,
        h: Number(boardMatch.home.score),
        a: Number(boardMatch.away.score),
        htH: boardMatch.home?.htScore ?? cached?.htH ?? null,
        htA: boardMatch.away?.htScore ?? cached?.htA ?? null,
        clock: String(boardMatch.clock || boardMatch.statusDetail || (bState === 'post' ? 'FT' : '')).trim(),
        statusDetail: String(boardMatch.statusDetail || '').trim(),
        state: bState,
        completed: bState === 'post',
        corners: cached?.corners ?? null,
        cards: cached?.cards ?? null,
        sot: cached?.sot ?? null,
        rawStatsMap: boardMatch.rawStatsMap || cached?.rawStatsMap || null
      };
    }
  }

  if (cached && cached.h !== null && cached.a !== null) {
    return {
      hasScore: true,
      ...cached
    };
  }

  const hSel = sel?.final_home_score ?? sel?.home_score ?? sel?.homeScore;
  const aSel = sel?.final_away_score ?? sel?.away_score ?? sel?.awayScore;
  const hasSelScore = hSel !== null && hSel !== undefined && hSel !== '' && aSel !== null && aSel !== undefined && aSel !== '' &&
    Number.isFinite(Number(hSel)) && Number.isFinite(Number(aSel));
  if (hasSelScore) {
    const betCls = classifyBetStatus(bet?.status || '');
    const isFinal = betCls !== 'open';
    return {
      hasScore: true,
      h: Number(hSel),
      a: Number(aSel),
      htH: null,
      htA: null,
      clock: isFinal ? 'FT' : String(sel?.match_clock || sel?.match_clock_at_bet || '').trim(),
      statusDetail: '',
      state: isFinal ? 'post' : 'in',
      completed: isFinal,
      corners: null,
      cards: null,
      sot: null
    };
  }

  return { hasScore: false, h: null, a: null, htH: null, htA: null, clock: '', statusDetail: '', state: 'pre', completed: false, corners: null, cards: null, sot: null };
}

function formatBetScoreBadge(info, lang = currentLang) {
  if (!info || !info.hasScore) return null;
  const rawClk = String(info.clock || info.statusDetail || '').trim();
  const upClk = rawClk.toUpperCase();
  const isHt = !info.completed && /\b(HT|HALF\s*TIME|HALFTIME)\b/.test(upClk);
  const scoreStr = `${info.h} - ${info.a}`;
  if (info.completed || info.state === 'post') {
    const ftLbl = lang === 'ar' ? 'نهاية' : 'FT';
    return { cls: 'is-ft', text: `${ftLbl} • ${scoreStr}`, isLive: false, isHt: false, isFt: true, minuteText: ftLbl, scoreStr };
  }
  if (isHt) {
    const htLbl = lang === 'ar' ? 'استراحة' : 'HT';
    return { cls: 'is-ht', text: `${htLbl} • ${scoreStr}`, isLive: false, isHt: true, isFt: false, minuteText: htLbl, scoreStr };
  }
  const minClean = rawClk ? rawClk.replace(/^LIVE\s*/i, '').trim() : (lang === 'ar' ? 'مباشر' : 'LIVE');
  return { cls: 'is-live', text: `${minClean} • ${scoreStr}`, isLive: true, isHt: false, isFt: false, minuteText: minClean, scoreStr };
}

function parseBetLineUi(sel) {
  if (sel?.line !== null && sel?.line !== undefined && sel?.line !== '' && Number.isFinite(Number(sel.line))) {
    return Number(sel.line);
  }
  const txt = `${sel?.selection_key || sel?.pick || ''} ${sel?.market_key || sel?.market || ''}`;
  const m = txt.match(/(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) : NaN;
}

function formatBetLegLiveProgress(sel, info, lang = currentLang) {
  if (!info || !info.hasScore) return '';
  const mkt = String(sel?.market_key || sel?.market || sel?.market_label || '').toUpperCase();
  const pick = String(sel?.selection_key || sel?.pick || sel?.selection_label || '').toUpperCase();
  const line = parseBetLineUi(sel);
  const units = {
    en: { g: 'goals', c: 'corners', k: 'cards', s: 'SOT', ht: 'HT', bttsY: 'BTTS: YES', bttsN: 'BTTS: NO' },
    kmr: { g: 'گۆل', c: 'کۆرنەر', k: 'کارت', s: 'شوت', ht: 'HT', bttsY: 'BTTS: بەلێ', bttsN: 'BTTS: نەخێر' },
    ckb: { g: 'گۆڵ', c: 'کۆڕنەر', k: 'کارت', s: 'شوت', ht: 'HT', bttsY: 'BTTS: بەڵێ', bttsN: 'BTTS: نەخێر' },
    ar: { g: 'أهداف', c: 'ركنيات', k: 'بطاقات', s: 'تسديدات', ht: 'HT', bttsY: 'BTTS: نعم', bttsN: 'BTTS: لا' }
  }[lang] || { g: 'goals', c: 'corners', k: 'cards', s: 'SOT', ht: 'HT', bttsY: 'BTTS: YES', bttsN: 'BTTS: NO' };

  const parts = [];
  const is1H = /(1ST[_\s]*HALF|FIRST[_\s]*HALF|\bHT[_\s]|_1H\b|\b1H[_\s])/.test(mkt);
  const isCorner = mkt.includes('CORNER');
  const isCard = mkt.includes('CARD');
  const isSot = mkt.includes('SOT') || mkt.includes('SHOT');
  const isBtts = mkt.includes('BTTS') || mkt.includes('BOTH');
  const isOU = pick.includes('OVER') || pick.includes('UNDER') || /TOTAL|OVER[_\s]*UNDER|\bOU\b/.test(mkt);

  const curGoals = (is1H && info.htH !== null && info.htA !== null) ? (info.htH + info.htA) : (info.h + info.a);
  if (isCorner && info.corners !== null) {
    const split = (info.cornersH !== null && info.cornersH !== undefined && info.cornersA !== null && info.cornersA !== undefined) ? ` (${info.cornersH}-${info.cornersA})` : '';
    if (info.completed) {
      parts.push(`${info.corners} ${units.c}${split}`);
    } else if (Number.isFinite(line)) {
      const target = pick.includes('OVER') ? Math.floor(line) + 1 : Math.floor(line);
      parts.push(`${info.corners} / ${target} ${units.c}${split}`);
    } else {
      parts.push(`${info.corners} ${units.c}${split}`);
    }
  } else if (isCard && info.cards !== null) {
    const ch = (info.ycH || 0) + (info.rcH || 0);
    const ca = (info.ycA || 0) + (info.rcA || 0);
    const split = (info.ycH !== null && info.ycH !== undefined) ? ` (${ch}-${ca})` : '';
    if (info.completed) {
      parts.push(`${info.cards} ${units.k}${split}`);
    } else if (Number.isFinite(line)) {
      const target = pick.includes('OVER') ? Math.floor(line) + 1 : Math.floor(line);
      parts.push(`${info.cards} / ${target} ${units.k}${split}`);
    } else {
      parts.push(`${info.cards} ${units.k}${split}`);
    }
  } else if (isSot && info.sot !== null) {
    const split = (info.sotH !== null && info.sotH !== undefined && info.sotA !== null && info.sotA !== undefined) ? ` (${info.sotH}-${info.sotA})` : '';
    if (info.completed) {
      parts.push(`${info.sot} ${units.s}${split}`);
    } else if (Number.isFinite(line)) {
      const target = pick.includes('OVER') ? Math.floor(line) + 1 : Math.floor(line);
      parts.push(`${info.sot} / ${target} ${units.s}${split}`);
    } else {
      parts.push(`${info.sot} ${units.s}${split}`);
    }
  } else if (isBtts) {
    const bothScored = is1H && info.htH !== null && info.htA !== null
      ? (info.htH > 0 && info.htA > 0)
      : (info.h > 0 && info.a > 0);
    parts.push(bothScored ? units.bttsY : units.bttsN);
  } else if (isOU && Number.isFinite(line) && !isCorner && !isCard && !isSot) {
    if (info.completed) {
      parts.push(`${is1H ? '1H ' : ''}${curGoals} ${units.g}`);
    } else {
      const target = pick.includes('OVER') ? Math.floor(line) + 1 : Math.floor(line);
      const label = pick.includes('OVER') ? `${curGoals} / ${target} ${units.g}` : `${curGoals} / ${line} ${units.g}`;
      parts.push(is1H ? `1H ${label}` : label);
    }
  }

  if (info.htH !== null && info.htA !== null && (info.completed || !parts.length)) {
    parts.push(`${units.ht} ${info.htH}-${info.htA}`);
  }
  return parts.join(' • ');
}

function stopBetsScorePolling() {
  if (fbState.betScoresTimer) {
    clearInterval(fbState.betScoresTimer);
    fbState.betScoresTimer = null;
  }
}

function stopGlobalAutoSettleLoop() {
  if (fbState.globalAutoSettleTimer) {
    clearInterval(fbState.globalAutoSettleTimer);
    fbState.globalAutoSettleTimer = null;
  }
}

function ensureGlobalAutoSettleLoop() {
  if (!state.isProAdmin || !state.user?.uid) {
    stopGlobalAutoSettleLoop();
    return;
  }
  if (fbState.globalAutoSettleTimer) return;
  // Immediate background check once on boot / login (even if user never visits Bets tab!)
  setTimeout(() => {
    if (state.isProAdmin && state.user?.uid && !document.hidden && typeof settlePendingFootballSimBets === 'function') {
      settlePendingFootballSimBets({ silent: true }).catch(() => {});
    }
  }, 1500);
  // Global 12s auto-settlement loop across ALL pages (Live Keno, Dashboard, Sportsbook, Admin)
  fbState.globalAutoSettleTimer = setInterval(() => {
    if (!state.isProAdmin || !state.user?.uid) {
      stopGlobalAutoSettleLoop();
      return;
    }
    if (document.hidden) return;
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
    if (typeof settlePendingFootballSimBets === 'function') {
      settlePendingFootballSimBets({ silent: true }).catch(() => {});
    }
  }, 12000);
}

function startBetsScorePolling() {
  stopBetsScorePolling();
  fbState.betScoresTimer = setInterval(() => {
    if (document.hidden) return;
    const onBetsTab = state.activeNavTab === 'sportsbook' && fbState.tab === 'bets';
    const slipModal = document.getElementById('fb-betslip-modal');
    const slipOpen = slipModal && !slipModal.classList.contains('hidden');
    if (!onBetsTab && !slipOpen) {
      stopBetsScorePolling();
      return;
    }
    refreshBetCardsLiveScores({ force: false });
    if (onBetsTab && typeof settlePendingFootballSimBets === 'function') {
      settlePendingFootballSimBets({ silent: true }).catch(() => {});
    }
  }, 6000);
}

async function refreshBetCardsLiveScores(opts = {}) {
  if (fbState._betScoresLoading) return;
  loadBetScoreCache();
  const force = Boolean(opts?.force);
  const all = getCombinedBetsList();
  if (!all.length) return;

  // Prioritize OPEN bets first, then settled bets missing final score!
  const sorted = [...all].sort((a, b) => {
    const ao = classifyBetStatus(a.status) === 'open' ? 0 : 1;
    const bo = classifyBetStatus(b.status) === 'open' ? 0 : 1;
    return ao - bo;
  });

  const tasks = new Map();
  for (const bet of sorted) {
    const isOpen = classifyBetStatus(bet.status) === 'open';
    const sels = Array.isArray(bet.selections) ? bet.selections : [];
    for (const s of sels) {
      const mId = String(s.match_id || s.matchId || '').trim();
      const hName = String(s.home_name || s.homeName || '').trim();
      const aName = String(s.away_name || s.awayName || '').trim();
      if (!hName && !aName && !mId) continue;
      const key = mId ? `id:${mId}` : normBetScoreTeamKey(hName, aName);
      if (!key || tasks.has(key)) continue;

      const cached = (mId ? fbState.betScoreCache.get(`id:${mId}`) : null) ||
        (normBetScoreTeamKey(hName, aName) ? fbState.betScoreCache.get(normBetScoreTeamKey(hName, aName)) : null);
      if (!force && cached) {
        if (cached.state === 'post' && cached.h !== null && cached.a !== null) continue;
        if (!isOpen && cached.h !== null && cached.a !== null && (Date.now() - Number(cached.updatedAt || 0)) < 120000) continue;
        if (isOpen && (Date.now() - Number(cached.updatedAt || 0)) < 5000) continue;
      }
      tasks.set(key, {
        mId,
        hName,
        aName,
        matchDate: String(s.match_date || s.kickoff || bet.created_at || ''),
        betCreatedAt: String(bet.created_at || bet.placedAt || ''),
        leagueSlug: String(s.league_slug || s.leagueSlug || ''),
        sport: String(s.sport || bet.sport || 'football')
      });
      if (tasks.size >= 24) break;
    }
    if (tasks.size >= 24) break;
  }

  const queue = [...tasks.values()];
  if (!queue.length) return;

  fbState._betScoresLoading = true;
  let updatedAny = false;
  let anyJustFinishedOrScored = false;
  try {
    const worker = async () => {
      while (queue.length) {
        const item = queue.shift();
        if (!item) break;
        try {
          const prevCached = (item.mId ? fbState.betScoreCache.get(`id:${item.mId}`) : null) ||
            (normBetScoreTeamKey(item.hName, item.aName) ? fbState.betScoreCache.get(normBetScoreTeamKey(item.hName, item.aName)) : null);
          const det = await fetchMatchResultForSettlement({
            homeName: item.hName,
            awayName: item.aName,
            matchDate: item.matchDate,
            betCreatedAt: item.betCreatedAt,
            eventId: item.mId,
            leagueSlug: item.leagueSlug,
            sport: item.sport
          });
          if (det && det.state !== 'pre' && det.home?.score !== null && det.away?.score !== null) {
            const detStartMs = det.startIso ? Date.parse(det.startIso) : NaN;
            const betCreatedMs = item.betCreatedAt ? Date.parse(item.betCreatedAt) : NaN;
            const isFuture = Number.isFinite(detStartMs) && detStartMs > (Date.now() + 60_000);
            const isStaleHistorical = det.completed && Number.isFinite(detStartMs) && Number.isFinite(betCreatedMs) && detStartMs < (betCreatedMs - 4 * 3600 * 1000);
            if (!isFuture && !isStaleHistorical && storeBetScoreEntry(item.mId, item.hName, item.aName, det)) {
              updatedAny = true;
              const becamePost = (det.completed || det.state === 'post') && (!prevCached || prevCached.state !== 'post');
              const scoreChanged = prevCached && (Number(prevCached.h) !== Number(det.home.score) || Number(prevCached.a) !== Number(det.away.score));
              if (becamePost || scoreChanged) anyJustFinishedOrScored = true;
            }
          }
        } catch (_) {}
      }
    };
    const concurrency = Math.min(5, queue.length);
    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    if (updatedAny) {
      saveBetScoreCache();
      renderFootballBetsHistory();
      renderSbBetslipModal();
      renderSbDesktopSlip();
      if (anyJustFinishedOrScored && state.isProAdmin && typeof settlePendingFootballSimBets === 'function') {
        settlePendingFootballSimBets({ silent: true, force: true }).catch(() => {});
      }
    }
  } finally {
    fbState._betScoresLoading = false;
  }
}

function renderSlipOpenBetsHtml() {
  const sc = getSlipRulesCopy();
  const openBets = getCombinedBetsList().filter((b) => ['OPEN', 'PENDING'].includes(String(b.status || '').toUpperCase()));
  if (!openBets.length) return '';
  return `<div class="sb-slip-open-sec">
    <div class="sb-slip-open-head">
      <span class="sb-slip-open-title">${escapeHtml(sc.openBetsTitle(openBets.length))}</span>
      <button type="button" class="sb-slip-open-link" data-sb-goto-open-bets="1">${escapeHtml(sc.tapToOpenBets)}</button>
    </div>
    <div class="sb-slip-open-list">
      ${openBets.slice(0, 12).map((b) => {
        const sels = Array.isArray(b.selections) ? b.selections : [];
        const first = sels[0] || {};
        const matchTxt = first.home_name && first.away_name
          ? `${translateTeamName(first.home_name, currentLang)} vs ${translateTeamName(first.away_name, currentLang)}${sels.length > 1 ? ` (+${sels.length - 1})` : ''}`
          : (b.bet_type || 'BET');
        const bbTxt = { en: 'Bet Builder', ckb: 'بێت بیڵدەر', kmr: 'بێت بیڵدەر', ar: 'بناء الرهان' }[currentLang] || 'Bet Builder';
        const multTxt = { en: 'Multiple', ckb: 'تێکەڵ', kmr: 'تێکەڵ', ar: 'متعدد' }[currentLang] || 'Multiple';
        const pickTxt = sels.length > 1
          ? `${b.bet_type === 'BET_BUILDER' ? bbTxt : multTxt} (${sels.length})`
          : `${humanPickLabel({ pick: first.selection_key, market: first.market_key, line: first.line, homeName: first.home_name, awayName: first.away_name })} • ${humanMarketTitle(first.market_key || '')}`;
        const oddNum = Number(b.combined_odds || 1);
        const pot = Number(b.potential_payout || Math.round(Number(b.stake || 0) * oddNum));
        const cur = b.currency || activeCurrency();
        const scoreInfo = getBetSelectionScoreInfo(first, b);
        const scoreBadge = formatBetScoreBadge(scoreInfo, currentLang);
        const progTxt = sels.length === 1 ? formatBetLegLiveProgress(first, scoreInfo, currentLang) : '';
        const openMid = String(first.match_id || first.matchId || '').trim();
        const openHref = openMid ? `#/livefootbalsport/match/${encodeURIComponent(openMid)}` : '#/bets/open';
        return `<div class="sb-slip-open-card" data-sb-goto-open-bets="1">
          <div class="sb-so-top">
            ${openMid
              ? `<a href="${escapeHtml(openHref)}" class="sb-so-match sb-bh-leg-match-link" data-bh-open-match="${escapeHtml(openMid)}" data-bh-home="${escapeHtml(first.home_name || first.homeName || '')}" data-bh-away="${escapeHtml(first.away_name || first.awayName || '')}" data-bh-league="${escapeHtml(first.league_slug || '')}" data-bh-date="${escapeHtml(first.match_date || '')}">${escapeHtml(matchTxt)} <span class="sb-link-ext" aria-hidden="true">↗</span></a>`
              : `<strong class="sb-so-match">${escapeHtml(matchTxt)}</strong>`}
            <span class="sb-so-pill">${escapeHtml(sc.openPill)}</span>
          </div>
          ${scoreBadge ? `<div class="sb-bh-live-row is-compact">
            <span class="sb-bh-score-pill ${scoreBadge.cls} mono" dir="ltr">${scoreBadge.isLive ? '<span class="sb-bh-live-dot" aria-hidden="true"></span>' : ''}${escapeHtml(scoreBadge.text)}</span>
            ${progTxt ? `<span class="sb-bh-prog-pill mono">${escapeHtml(progTxt)}</span>` : ''}
          </div>` : ''}
          <div class="sb-so-mid">
            <span class="sb-so-pick">${escapeHtml(pickTxt)}</span>
            <strong class="sb-so-odds mono" dir="ltr">${oddNum.toFixed(2)}</strong>
          </div>
          <div class="sb-so-bot">
            <span class="mono">${Number(b.stake || 0).toLocaleString('en-US')} ${escapeHtml(cur)}</span>
            <span class="mono sb-so-win">→ ${pot.toLocaleString('en-US')} ${escapeHtml(cur)}</span>
          </div>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

function renderBetBuilderCardHtml(group, oddsFmt, stakePerTicket, maxPay, showInlineStake = true, rmAttr = 'data-sb-rm-slip') {
  const sc = getSlipRulesCopy();
  const isBuilder = group.isBuilder && group.legs.length > 1;
  const anyLegLocked = group.legs.some((l) => isLegCurrentlyLocked(l));
  const isLowSingle = Number(group.odds || 0) < MIN_BET_ODDS;
  const groupOddStr = anyLegLocked ? '🔒' : (group.conflict ? 'CONFLICT' : formatOdds(group.odds, oddsFmt));
  const groupWin = (group.conflict || anyLegLocked) ? 0 : Math.min(maxPay, Math.round(stakePerTicket * Number(group.odds || 1)));
  const rmGroupAttr = rmAttr === 'data-fb-rm-slip' ? 'data-fb-rm-group' : 'data-sb-rm-group';

  const isLegLive = (leg) => {
    if (leg.matchState === 'in') return true;
    const liveMatch = (fbState.matches || []).find((m) => String(m.id) === String(leg.matchId));
    return liveMatch?.state === 'in';
  };

  const renderOddsPill = (leg) => {
    if (isLegCurrentlyLocked(leg)) {
      return `<span class="sb-db-odds is-locked" dir="ltr">🔒</span>`;
    }
    const curStr = formatOdds(leg.odds, oddsFmt);
    if (leg.prevOdds && Math.abs(Number(leg.prevOdds) - Number(leg.odds)) >= 0.01) {
      const isUp = leg.oddsChangedDir === 'up' || Number(leg.odds) > Number(leg.prevOdds);
      const cls = isUp ? 'is-up' : 'is-down';
      const arrow = isUp ? '▴' : '▾';
      return `<span class="sb-db-odds ${cls}" dir="ltr">${escapeHtml(curStr)}<span class="sb-db-arrow">${arrow}</span></span>`;
    }
    return `<span class="sb-db-odds" dir="ltr">${escapeHtml(curStr)}</span>`;
  };

  const bbUi = {
    en: { live: 'LIVE', win: 'Win:', bb: 'Bet Builder', conflict: 'Conflicting selections in the same match — remove one leg to place this bet.', conflictShort: 'CONFLICT' },
    ckb: { live: 'ڕاستەوخۆ', win: 'بردنەوە:', bb: 'بێت بیڵدەر', conflict: 'هەڵبژاردنی دژبەیەک لە هەمان یاریدا — یەکێکیان لاببە.', conflictShort: 'دژبەیەک' },
    kmr: { live: 'لایڤ', win: 'سەرکەوتن:', bb: 'بێت بیڵدەر', conflict: 'هەلبژارتنێن دژبەئێک د هەمان یاریێ دا — ئێک ژێ لابدە.', conflictShort: 'دژبەئێک' },
    ar: { live: 'مباشر', win: 'الربح:', bb: 'بناء الرهان', conflict: 'اختيارات متعارضة في نفس المباراة — أزل أحد الاختيارات.', conflictShort: 'تعارض' }
  }[currentLang] || { live: 'LIVE', win: 'Win:', bb: 'Bet Builder', conflict: 'Conflicting selections in the same match — remove one leg to place this bet.', conflictShort: 'CONFLICT' };
  const renderClickableMatchTitle = () => {
    const firstLeg = group.legs[0] || {};
    const mid = String(group.matchId || firstLeg.matchId || '').trim();
    const label = `${translateTeamName(group.homeName, currentLang)} vs. ${translateTeamName(group.awayName, currentLang)}`;
    if (!mid) return `<span class="sb-db-match">${escapeHtml(label)}</span>`;
    return `<button type="button" class="sb-db-match-btn" data-bh-open-match="${escapeHtml(mid)}" data-bh-home="${escapeHtml(group.homeName)}" data-bh-away="${escapeHtml(group.awayName)}" data-bh-league="${escapeHtml(firstLeg.leagueSlug || '')}" data-bh-date="${escapeHtml(firstLeg.matchDate || '')}" data-bh-state="${escapeHtml(firstLeg.matchState || 'in')}" title="${escapeHtml(label)}"><span class="sb-db-match-txt">${escapeHtml(label)}</span><span class="sb-db-match-ext" aria-hidden="true">↗</span></button>`;
  };

  if (!isBuilder) {
    const leg = group.legs[0];
    const legLocked = isLegCurrentlyLocked(leg);
    const live = isLegLive(leg);
    return `<div class="sb-bb-card sb-db-row single ${legLocked ? 'is-locked' : ''}">
      <div class="sb-db-top">
        ${renderClickableMatchTitle()}
        <button type="button" class="sb-db-x" ${rmAttr}="${leg._origIdx}" aria-label="Remove selection">×</button>
      </div>
      <div class="sb-db-mkt">${escapeHtml(humanMarketTitle(leg.market))}${legLocked ? ` • 🔒 ${escapeHtml(getLegLockLabel(leg))}` : (showInlineStake && isLowSingle ? ` • ${escapeHtml(sc.lowOddsBadge)}` : '')}</div>
      <div class="sb-db-bottom">
        <div class="sb-db-pick-wrap">
          ${live ? `<span class="sb-db-live-pill">${escapeHtml(bbUi.live)}</span>` : ''}
          <span class="sb-db-pick">${escapeHtml(humanPickLabel(leg))}</span>
        </div>
        <div class="sb-db-odds-wrap">${renderOddsPill(leg)}</div>
      </div>
      ${showInlineStake && !legLocked ? `<div class="sb-db-single-stake">
        <span class="sb-bb-win-lbl">${escapeHtml(bbUi.win)} <strong class="mono">${groupWin.toLocaleString('en-US')} ${activeCurrency()}</strong></span>
        <div class="sb-bb-stake-box mono">${stakePerTicket.toLocaleString('en-US')}</div>
      </div>` : ''}
    </div>`;
  }

  const anyLive = group.legs.some((l) => isLegLive(l));
  return `<div class="sb-bb-card sb-db-row ${group.conflict ? 'conflict' : ''} ${anyLegLocked ? 'is-locked' : ''}">
    <div class="sb-db-top">
      ${renderClickableMatchTitle()}
      <button type="button" class="sb-db-x" ${rmGroupAttr}="${escapeHtml(group.matchId)}" aria-label="Remove Bet Builder">×</button>
    </div>
    <div class="sb-db-bb-hdr">
      <div class="sb-db-pick-wrap">
        ${anyLive ? `<span class="sb-db-live-pill">${escapeHtml(bbUi.live)}</span>` : ''}
        <span class="sb-db-bb-tag">${escapeHtml(bbUi.bb)} • ${group.legs.length}/10</span>
        ${anyLegLocked ? `<span class="sb-bb-lock-pill">🔒 ${escapeHtml(sc.lockedBadge)}</span>` : ''}
      </div>
      <span class="sb-db-odds ${group.conflict || anyLegLocked ? 'is-down' : ''}" dir="ltr">${escapeHtml(group.conflict ? bbUi.conflictShort : groupOddStr)}</span>
    </div>
    <div class="sb-db-bb-legs">
      ${group.legs.map((leg) => {
        const ll = isLegCurrentlyLocked(leg);
        return `<div class="sb-db-bb-leg">
          <div class="sb-db-bb-leg-txt">
            <strong>${escapeHtml(humanPickLabel(leg))}</strong>
            <small>${escapeHtml(humanMarketTitle(leg.market))}${ll ? ` • 🔒 ${escapeHtml(getLegLockLabel(leg))}` : ''}</small>
          </div>
          <button type="button" class="sb-db-x" ${rmAttr}="${leg._origIdx}" aria-label="Remove leg">×</button>
        </div>`;
      }).join('')}
    </div>
    ${group.conflict ? `<div class="sb-bb-conflict-msg">${escapeHtml(bbUi.conflict)}</div>` : ''}
    ${showInlineStake && !group.conflict && !anyLegLocked ? `<div class="sb-db-single-stake">
      <span class="sb-bb-win-lbl">${escapeHtml(bbUi.win)} <strong class="mono">${groupWin.toLocaleString('en-US')} ${activeCurrency()}</strong></span>
      <div class="sb-bb-stake-box mono">${stakePerTicket.toLocaleString('en-US')}</div>
    </div>` : ''}
  </div>`;
}

function renderFootballSlip() {
  const itemsEl = document.getElementById('fb-slip-items');
  const footerEl = document.getElementById('fb-slip-footer');
  const bannerEl = document.getElementById('fb-slip-mode-banner');
  if (!itemsEl || !footerEl) return;
  const fc = getFbCopy();
  const oddsFmt = fbState.settings?.odds_format || 'decimal';
  if (!fbState.slip.length) {
    itemsEl.innerHTML = `<p class="panel-copy" style="text-align:center;padding:16px 0;">${escapeHtml(fc.emptySlip)}</p>`;
    footerEl.classList.add('hidden');
    bannerEl?.classList.add('hidden');
    return;
  }
  footerEl.classList.remove('hidden');
  const evalRes = getSlipEvalResult();
  const stake = Math.max(0, Math.round(Number(document.getElementById('fb-slip-stake')?.value || 0)));
  const maxPay = Number(fbState.settings?.max_payout_iqd || 5000000);
  const estReturn = evalRes.hasConflict ? 0 : Math.min(maxPay, Math.round(stake * evalRes.combinedOdds));

  if (bannerEl) {
    if (evalRes.hasConflict) {
      bannerEl.textContent = 'Conflicting legs detected — remove one leg to continue.';
    } else if (evalRes.groups.some((g) => g.isBuilder)) {
      bannerEl.textContent = `Bet Builder active (${evalRes.groups.length} match${evalRes.groups.length > 1 ? 'es' : ''}) • Exact correlated odds`;
    } else {
      bannerEl.textContent = evalRes.groups.length > 1 ? `Multi-match Combo (${evalRes.groups.length} selections)` : `Single Selection • IQD`;
    }
    bannerEl.classList.remove('hidden');
  }
  itemsEl.innerHTML = evalRes.groups.map((g) => renderBetBuilderCardHtml(g, oddsFmt, stake, maxPay, false, 'data-fb-rm-slip')).join('');
  itemsEl.querySelectorAll('[data-fb-rm-slip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.slip.splice(Number(btn.dataset.fbRmSlip), 1);
      renderFootballWallet();
      renderFootballMatches();
      renderFootballSlip();
      renderSbBetslipModal();
    });
  });
  itemsEl.querySelectorAll('[data-fb-rm-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mid = String(btn.dataset.fbRmGroup || '');
      fbState.slip = fbState.slip.filter((s) => String(s.matchId) !== mid);
      renderFootballWallet();
      renderFootballMatches();
      renderFootballSlip();
      renderSbBetslipModal();
    });
  });

  const totalOddsEl = document.getElementById('fb-slip-total-odds');
  const corrEl = document.getElementById('fb-slip-corr-val');
  const potEl = document.getElementById('fb-slip-potential');
  if (totalOddsEl) totalOddsEl.textContent = evalRes.hasConflict ? 'Conflict' : `${evalRes.combinedOdds.toFixed(2)}x`;
  if (corrEl) corrEl.textContent = `Cap ${maxPay.toLocaleString('en-US')}`;
  if (potEl) potEl.textContent = fmtMoneySb(estReturn);
}

function stopSbBetslipPolling() {
  if (fbState.slipPollTimer) {
    clearInterval(fbState.slipPollTimer);
    fbState.slipPollTimer = null;
  }
}

function startSbBetslipPolling() {
  stopSbBetslipPolling();
  const modal = document.getElementById('fb-betslip-modal');
  if (!modal || modal.classList.contains('hidden')) return;
  fbState.slipPollTimer = setInterval(async () => {
    if (modal.classList.contains('hidden') || document.hidden || !fbState.slip.length || fbState._slipVerifying) return;
    const res = await verifyAndSyncSlipLive({ forceFresh: true });
    if (res.changed || res.locked) {
      renderSbBetslipModal();
      renderSbDesktopSlip();
      renderFootballSlip();
    }
  }, 10000);
}

function openSbBetslipModal() {
  if (!state.isProAdmin) return;
  const modal = document.getElementById('fb-betslip-modal');
  if (!modal) return;
  modal.classList.remove('hidden');
  syncSbSlipFabVisibility();
  renderSbBetslipModal();
  if (!isDemoSportsbookMode() && state.user?.uid) {
    fetchUserSportsbookBetsRpc(60).then((rows) => {
      if (Array.isArray(rows)) {
        fbState.serverBets = rows;
        fbState.serverBetsAvailable = true;
        renderSbBetslipModal();
        renderSbDesktopSlip();
        refreshBetCardsLiveScores({ force: false });
      }
    }).catch(() => {});
  }
  if (fbState.slip.length) {
    verifyAndSyncSlipLive({ forceFresh: true }).then(() => {
      renderSbBetslipModal();
      renderSbDesktopSlip();
      renderFootballSlip();
    }).catch(() => {});
  }
  refreshBetCardsLiveScores({ force: false });
  startSbBetslipPolling();
  startBetsScorePolling();
}

function closeSbBetslipModal() {
  stopSbBetslipPolling();
  if (fbState.tab !== 'bets') stopBetsScorePolling();
  fbState._oddsConfirmPending = false;
  const slipModal = document.getElementById('fb-betslip-modal');
  slipModal?.classList.remove('is-code-only');
  slipModal?.classList.add('hidden');
  syncSbSlipFabVisibility();
}

function bindMatchLinkButtons(container) {
  container.querySelectorAll('[data-bh-open-match]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const mid = el.dataset.bhOpenMatch || '';
      if (!mid) return;
      closeSbBetslipModal();
      if (state.activeNavTab !== 'sportsbook') switchNavTab('sportsbook', true);
      openMatchByIdFromRoute(mid, {
        homeName: el.dataset.bhHome || '',
        awayName: el.dataset.bhAway || '',
        leagueSlug: el.dataset.bhLeague || '',
        matchDate: el.dataset.bhDate || '',
        state: el.dataset.bhState || 'in'
      });
    });
  });
}

function bindSlipOpenBetLinks(container) {
  bindMatchLinkButtons(container);
  container.querySelectorAll('[data-sb-goto-open-bets]').forEach((el) => {
    el.addEventListener('click', () => {
      closeSbBetslipModal();
      if (typeof switchFootballTab === 'function') switchFootballTab('bets');
      else {
        fbState.tab = 'bets';
        document.getElementById('fb-tab-btn-bets')?.click();
      }
    });
  });
}

function renderSbBetslipModal() {
  const itemsEl = document.getElementById('sb-bs-items');
  const footerEl = document.getElementById('sb-bs-footer');
  const bannerEl = document.getElementById('sb-bs-mode-banner');
  const codeBox = document.getElementById('sb-booking-code-box');
  const codeVal = document.getElementById('sb-booking-code-val');
  const placeBtn = document.getElementById('btn-sb-bs-place');
  if (!itemsEl || !footerEl) return;
  const fc = getFbCopy();
  const sc = getSlipRulesCopy();
  const oddsFmt = fbState.settings?.odds_format || 'decimal';
  document.getElementById('sb-smode-single')?.classList.toggle('active', fbState.slipMode === 'single');
  document.getElementById('sb-smode-multiple')?.classList.toggle('active', fbState.slipMode === 'multiple');
  document.getElementById('sb-smode-system')?.classList.toggle('active', fbState.slipMode === 'system');

  const evalRes = getSlipEvalResult();
  const groupCount = evalRes.groups.length;
  const countBadge = document.getElementById('sb-bs-count-pill');
  if (countBadge) countBadge.textContent = String(groupCount || fbState.slip.length);
  updateSbFabBadge();

  const modalEl = document.getElementById('fb-betslip-modal');
  const tabsWrap = document.getElementById('sb-slip-tabs-wrap');
  const printBtn = document.getElementById('btn-sb-print-code');
  const closeXBtn = document.getElementById('btn-sb-close-x');
  const barcodeEl = document.getElementById('sb-booking-barcode');
  const hintEl = document.getElementById('sb-booking-code-hint');
  const keepBtn = document.getElementById('btn-sb-keep-selections');
  const showCodeView = Boolean(fbState.bookingCodeViewOpen && fbState.activeBookingCode && fbState.slip.length > 0);
  if (modalEl) modalEl.classList.toggle('is-code-only', showCodeView);
  if (codeBox) codeBox.classList.toggle('hidden', !showCodeView);
  if (tabsWrap) tabsWrap.classList.toggle('hidden', showCodeView);
  if (printBtn) printBtn.classList.toggle('hidden', !showCodeView);
  if (closeXBtn) closeXBtn.classList.toggle('hidden', !showCodeView);
  if (showCodeView && codeVal) {
    const upperCode = String(fbState.activeBookingCode).toUpperCase();
    codeVal.textContent = upperCode;
    if (barcodeEl) barcodeEl.innerHTML = renderCodeBarcodeSvg(upperCode);
    const codeCopy = {
      en: { lbl: 'Your code is', keep: 'Keep selections' },
      ckb: { lbl: 'کۆدەکەت بریتییە لە', keep: 'هێشتنەوەی هەڵبژاردنەکان' },
      kmr: { lbl: 'کۆدێ تە ئەڤەیە', keep: 'هێلانا هەلبژارتنان' },
      ar: { lbl: 'رمزك هو', keep: 'الاحتفاظ بالاختيارات' }
    }[currentLang] || { lbl: 'Your code is', keep: 'Keep selections' };
    const lblEl = document.getElementById('sb-booking-code-lbl');
    if (lblEl) lblEl.textContent = codeCopy.lbl;
    if (keepBtn) keepBtn.textContent = codeCopy.keep;
    itemsEl.classList.add('hidden');
    footerEl.classList.add('hidden');
    bannerEl?.classList.add('hidden');
    return;
  }
  itemsEl.classList.remove('hidden');

  // Keep Betslip 100% pure DraggonBet — NEVER inject Open Bets list inside Betslip modal
  if (!fbState.slip.length) {
    fbState.activeBookingCode = '';
    fbState.bookingCodeViewOpen = false;
    fbState.bookingCodeExpired = false;
    fbState._oddsConfirmPending = false;
    modalEl?.classList.remove('is-code-only');
    closeXBtn?.classList.add('hidden');
    itemsEl.innerHTML = `<div class="sb-empty-slip">${escapeHtml(fc.emptySlip)}</div>`;
    footerEl.classList.add('hidden');
    bannerEl?.classList.add('hidden');
    codeBox?.classList.add('hidden');
    return;
  }
  footerEl.classList.remove('hidden');

  const isSingleView = fbState.slipMode === 'single';
  const isSystemView = fbState.slipMode === 'system' && groupCount >= 2;
  const stake = Math.max(0, Math.round(Number(document.getElementById('sb-bs-stake')?.value || 0)));
  const maxPay = Number(fbState.settings?.max_payout_iqd || 5000000);
  const anyFinished = fbState.slip.some((s) => s.finishedLocked || s.matchState === 'post' || s.lockReason === 'MATCH_ENDED');
  const anyLocked = fbState.bookingCodeExpired || fbState.slip.some((s) => isLegCurrentlyLocked(s));
  const minOddsCheck = checkSlipMinOdds(evalRes, fbState.slipMode || 'multiple');

  const anyOddsChanged = fbState._oddsConfirmPending || fbState.slip.some((s) => s.prevOdds && Math.abs(Number(s.prevOdds) - Number(s.odds)) >= 0.01);
  if (bannerEl) {
    if (fbState.bookingCodeExpired || anyFinished) {
      const expMsg = {
        en: '🔒 This booking code has expired (24h) or contains finished matches — betting is locked.',
        ckb: '🔒 ئەم کۆدە بەسەرچووە (٢٤ کاتژمێر) یان یارییەکانی تەواو بوون — گرەوکردن قفڵکراوە.',
        kmr: '🔒 ئەڤ کۆدە ب سەرڤە چوویە (٢٤ دەمژمێر) یان یاری خلاس بووینە — گرەوکرن هاتیە قفڵکرن.',
        ar: '🔒 انتهت صلاحية هذا الكود (24 ساعة) أو انتهت مبارياته — الرهان مغلق.'
      }[currentLang] || '🔒 This booking code has expired (24h) or contains finished matches — betting is locked.';
      bannerEl.textContent = expMsg;
      bannerEl.classList.add('is-err');
      bannerEl.classList.remove('hidden');
    } else if (evalRes.hasConflict) {
      bannerEl.textContent = {
        en: '⚠ Conflicting selections in the same match. Remove one leg.',
        ckb: '⚠ هەڵبژاردنی دژبەیەک لە هەمان یاریدا. یەکێکیان لاببە.',
        kmr: '⚠ هەلبژارتنێن دژبەئێک د هەمان یاریێ دا. ئێک ژێ لابدە.',
        ar: '⚠ اختيارات متعارضة في نفس المباراة. أزل أحدها.'
      }[currentLang] || '⚠ Conflicting selections in the same match. Remove one leg.';
      bannerEl.classList.add('is-err');
      bannerEl.classList.remove('hidden');
    } else if (anyLocked) {
      bannerEl.textContent = `🔒 ${sc.lockedErr}`;
      bannerEl.classList.add('is-err');
      bannerEl.classList.remove('hidden');
    } else if (!minOddsCheck.ok) {
      if (minOddsCheck.needsMultiple) {
        const sysMsg = {
          en: `⚠ System splits 2 picks into singles (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < 1.70).`,
          ckb: `⚠ سیستەم ٢ هەڵبژاردن دابەش دەکات بۆ تاک (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < ١.٧٠).`,
          kmr: `⚠ سیستەم ٢ هەلبژارتنان پارڤە دکەت بو تاک (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < ١.٧٠).`,
          ar: `⚠ النظام يقسم اختيارين إلى مفرد (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < 1.70).`
        }[currentLang] || `⚠ System splits 2 picks into singles (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < 1.70).`;
        const useMultMsg = {
          en: `Use Multiple (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`,
          ckb: `تێکەڵ بەکاربهێنە (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`,
          kmr: `تێکەڵ بکاربینە (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`,
          ar: `استخدم متعدد (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`
        }[currentLang] || `Use Multiple (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`;
        bannerEl.innerHTML = `<span>${escapeHtml(sysMsg)}</span> <button type="button" class="sb-slip-switch-mult" id="btn-sb-switch-mult">${escapeHtml(useMultMsg)}</button>`;
        bannerEl.querySelector('#btn-sb-switch-mult')?.addEventListener('click', () => {
          fbState.slipMode = 'multiple';
          renderSbBetslipModal();
        });
      } else {
        bannerEl.textContent = `⚠ ${sc.minOddsErr} (${Number(minOddsCheck.failingOdds || 0).toFixed(2)})`;
      }
      bannerEl.classList.add('is-err');
      bannerEl.classList.remove('hidden');
    } else if (anyOddsChanged) {
      const chgMsg = {
        en: '⚠ Some odds have changed, please accept.',
        ckb: '⚠ هەندێک ئۆدز گۆڕاون، تکایە قەبووڵیان بکە.',
        kmr: '⚠ هندەک ئۆدز هاتنە گوهۆڕین، تکایە قەبوول بکە.',
        ar: '⚠ تغيرت بعض الاحتمالات، يرجى القبول.'
      }[currentLang] || '⚠ Some odds have changed, please accept.';
      bannerEl.textContent = chgMsg;
      bannerEl.classList.remove('is-err');
      bannerEl.classList.remove('hidden');
    } else {
      bannerEl.classList.remove('is-err');
      if (isSystemView) {
        const sys = evaluateSystemBets(evalRes.groups.map((g) => ({ odds: g.odds })), stake, fbState.settings);
        bannerEl.textContent = `${sys.label} • ${fmtMoneySb(sys.totalStake)}`;
        bannerEl.classList.remove('hidden');
      } else {
        bannerEl.classList.add('hidden');
      }
    }
  }

  const stakeLblEl = document.getElementById('sb-bs-stake-lbl');
  if (stakeLblEl) {
    stakeLblEl.textContent = isSystemView ? fc.systemMode : (isSingleView ? fc.singleMode : 'Combo');
  }
  const showInlineCardStake = isSingleView;
  itemsEl.innerHTML = evalRes.groups.map((g) => renderBetBuilderCardHtml(g, oddsFmt, stake, maxPay, showInlineCardStake, 'data-sb-rm-slip')).join('');
  bindSlipOpenBetLinks(itemsEl);

  itemsEl.querySelectorAll('[data-sb-rm-slip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.slip.splice(Number(btn.dataset.sbRmSlip), 1);
      fbState.activeBookingCode = '';
      fbState._oddsConfirmPending = false;
      renderFootballWallet();
      renderFootballMatches();
      renderFootballSlip();
      renderSbBetslipModal();
      renderSbDesktopSlip();
    });
  });
  itemsEl.querySelectorAll('[data-sb-rm-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mid = String(btn.dataset.sbRmGroup || '');
      fbState.slip = fbState.slip.filter((s) => String(s.matchId) !== mid);
      fbState.activeBookingCode = '';
      fbState._oddsConfirmPending = false;
      renderFootballWallet();
      renderFootballMatches();
      renderFootballSlip();
      renderSbBetslipModal();
      renderSbDesktopSlip();
    });
  });

  if (placeBtn) {
    placeBtn.disabled = Boolean(evalRes.hasConflict || anyLocked || !minOddsCheck.ok || fbState._slipVerifying);
    placeBtn.textContent = fbState._slipVerifying
      ? sc.checkingLive
      : (anyLocked
          ? `🔒 ${sc.lockedBadge}`
          : (!minOddsCheck.ok
              ? sc.minOddsTag
              : (fbState._oddsConfirmPending
                  ? sc.acceptPlace
                  : (isDemoSportsbookMode() ? `${fc.placeRealBtn} (DEMO)` : fc.placeRealBtn))));
  }

  const totalOddsEl = document.getElementById('sb-bs-total-odds');
  const corrEl = document.getElementById('sb-bs-corr-val');
  const potEl = document.getElementById('sb-bs-potential');
  if (evalRes.hasConflict) {
    if (totalOddsEl) totalOddsEl.textContent = 'Conflict';
    if (corrEl) corrEl.textContent = fmtMoneySb(0);
    if (potEl) potEl.textContent = fmtMoneySb(0);
  } else if (isSystemView) {
    const sys = evaluateSystemBets(evalRes.groups.map((g) => ({ odds: g.odds })), stake, fbState.settings);
    if (totalOddsEl) totalOddsEl.textContent = `${sys.combos} combos`;
    if (corrEl) corrEl.textContent = fmtMoneySb(sys.totalStake);
    if (potEl) potEl.textContent = fmtMoneySb(sys.estWin);
  } else if (isSingleView) {
    const sumRet = evalRes.groups.reduce((acc, g) => acc + Math.min(maxPay, Math.round(stake * Number(g.odds || 1))), 0);
    const totalStake = stake * groupCount;
    if (totalOddsEl) totalOddsEl.textContent = groupCount === 1 ? `${evalRes.groups[0].odds.toFixed(2)}` : `${groupCount} ticket${groupCount > 1 ? 's' : ''}`;
    if (corrEl) corrEl.textContent = fmtMoneySb(totalStake);
    if (potEl) potEl.textContent = fmtMoneySb(sumRet);
  } else {
    const estReturn = Math.min(maxPay, Math.round(stake * evalRes.combinedOdds));
    if (totalOddsEl) totalOddsEl.textContent = `${evalRes.combinedOdds.toFixed(2)}`;
    if (corrEl) corrEl.textContent = fmtMoneySb(stake);
    if (potEl) potEl.textContent = fmtMoneySb(estReturn);
  }
}

function renderSbDesktopSidebar() {
  const spList = document.getElementById('sb-side-sports-list');
  const lgList = document.getElementById('sb-side-leagues-list');
  if (!spList || !lgList) return;
  const fc = getFbCopy();
  const isDemo = isDemoSportsbookMode();
  const disSports = new Set(Array.isArray(fbState.settings?.disabled_sports) ? fbState.settings.disabled_sports : []);
  const allSports = Array.isArray(SPORTSBOOK_SPORTS) ? SPORTSBOOK_SPORTS : [];
  const demoAll = isDemo ? getDemoAdapterMatches('all') : fbState.matches;
  spList.innerHTML = allSports
    .filter((s) => s.key === 'live' || !disSports.has(s.key))
    .map((s) => {
      const cnt = s.key === 'live'
        ? demoAll.filter((m) => m.state === 'in').length
        : demoAll.filter((m) => (m.sport || 'football') === s.key).length;
      const active = fbState.sport === s.key;
      return `<button type="button" class="sb-side-item ${active ? 'active' : ''}" data-sb-side-sport="${escapeHtml(s.key)}">
        <span>${escapeHtml(fc.sports[s.key] || s.key)}</span>
        <span class="sb-side-cnt mono">${cnt}</span>
      </button>`;
    }).join('');
  spList.querySelectorAll('[data-sb-side-sport]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.sport = btn.dataset.sbSideSport || 'football';
      document.querySelectorAll('[data-sb-sport]').forEach((b) => b.classList.toggle('active', b.dataset.sbSport === fbState.sport));
      if (fbState.sport === 'live') {
        fbState.status = 'in';
        document.querySelectorAll('[data-fb-status]').forEach((b) => b.classList.toggle('active', b.dataset.fbStatus === 'in'));
      } else if (fbState.status === 'in') {
        fbState.status = 'all';
        document.querySelectorAll('[data-fb-status]').forEach((b) => b.classList.toggle('active', b.dataset.fbStatus === 'all'));
      }
      if (isDemo || !fbState.matches.length) loadFootballBoard(false);
      else renderFootballMatches();
    });
  });

  const lgMap = new Map();
  fbState.matches.forEach((m) => {
    if (fbState.sport !== 'live' && (m.sport || 'football') !== fbState.sport) return;
    const k = m.leagueSlug || m.leagueName;
    if (!k) return;
    if (!lgMap.has(k)) lgMap.set(k, { key: k, name: m.leagueName || k, sampleMatch: m, flag: getCountryFlag(m.leagueCountry, m.leagueFlag), count: 0 });
    lgMap.get(k).count += 1;
  });
  lgList.innerHTML = [...lgMap.values()].slice(0, 14).map((lg) => `
    <button type="button" class="sb-side-item ${fbState.league === lg.key ? 'active' : ''}" data-sb-side-lg="${escapeHtml(lg.key)}">
      <span style="display:inline-flex;align-items:center;gap:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${leagueBadgeHtml(lg.sampleMatch, 15)}<span>${escapeHtml(translateLeagueName(lg.name, currentLang))}</span></span>
      <span class="sb-side-cnt mono">${lg.count}</span>
    </button>
  `).join('') || `<div class="muted-small" style="padding:6px;">${escapeHtml(fc.emptyMatches)}</div>`;
  lgList.querySelectorAll('[data-sb-side-lg]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const k = btn.dataset.sbSideLg;
      fbState.league = fbState.league === k ? 'all_top' : k;
      const sel = document.getElementById('fb-league-select');
      if (sel) sel.value = fbState.league;
      loadFootballBoard(false);
    });
  });
}

function renderSbDesktopSlip() {
  const itemsEl = document.getElementById('sb-dslip-items');
  const footerEl = document.getElementById('sb-dslip-footer');
  const bannerEl = document.getElementById('sb-dslip-banner');
  const countEl = document.getElementById('sb-dslip-count');
  const placeBtn = document.getElementById('btn-sb-dslip-place');
  if (!itemsEl || !footerEl) return;
  const fc = getFbCopy();
  const sc = getSlipRulesCopy();
  const oddsFmt = fbState.settings?.odds_format || 'decimal';
  const mode = fbState.slipMode || 'multiple';
  document.getElementById('sb-dmode-single')?.classList.toggle('active', mode === 'single');
  document.getElementById('sb-dmode-multiple')?.classList.toggle('active', mode === 'multiple');
  document.getElementById('sb-dmode-system')?.classList.toggle('active', mode === 'system');
  const evalRes = getSlipEvalResult();
  const groupCount = evalRes.groups.length;
  if (countEl) countEl.textContent = String(groupCount || fbState.slip.length);
  if (!fbState.slip.length) {
    itemsEl.innerHTML = `<div class="sb-empty-slip">${escapeHtml(fc.emptySlip)}</div>`;
    footerEl.classList.add('hidden');
    bannerEl?.classList.add('hidden');
    return;
  }
  footerEl.classList.remove('hidden');
  const stake = Math.max(0, Math.round(Number(document.getElementById('sb-dslip-stake')?.value || 0)));
  const maxPay = Number(fbState.settings?.max_payout_iqd || 5000000);
  const anyLocked = fbState.slip.some((s) => isLegCurrentlyLocked(s));
  const minOddsCheck = checkSlipMinOdds(evalRes, mode);
  if (bannerEl) {
    if (evalRes.hasConflict) {
      bannerEl.textContent = {
        en: '⚠ Conflicting selections in the same match.',
        ckb: '⚠ هەڵبژاردنی دژبەیەک لە هەمان یاریدا.',
        kmr: '⚠ هەلبژارتنێن دژبەئێک د هەمان یاریێ دا.',
        ar: '⚠ اختيارات متعارضة في نفس المباراة.'
      }[currentLang] || '⚠ Conflicting selections in the same match.';
      bannerEl.classList.remove('hidden');
    } else if (anyLocked) {
      bannerEl.textContent = `🔒 ${sc.lockedErr}`;
      bannerEl.classList.remove('hidden');
    } else if (!minOddsCheck.ok) {
      if (minOddsCheck.needsMultiple) {
        const sysMsg = {
          en: `⚠ System splits 2 picks into singles (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < 1.70).`,
          ckb: `⚠ سیستەم ٢ هەڵبژاردن دابەش دەکات بۆ تاک (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < ١.٧٠).`,
          kmr: `⚠ سیستەم ٢ هەلبژارتنان پارڤە دکەت بو تاک (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < ١.٧٠).`,
          ar: `⚠ النظام يقسم اختيارين إلى مفرد (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < 1.70).`
        }[currentLang] || `⚠ System splits 2 picks into singles (${Number(minOddsCheck.failingOdds || 0).toFixed(2)} < 1.70).`;
        const useMultMsg = {
          en: `Use Multiple (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`,
          ckb: `تێکەڵ بەکاربهێنە (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`,
          kmr: `تێکەڵ بکاربینە (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`,
          ar: `استخدم متعدد (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`
        }[currentLang] || `Use Multiple (${Number(minOddsCheck.combinedOdds || 1).toFixed(2)}x)`;
        bannerEl.innerHTML = `<span>${escapeHtml(sysMsg)}</span> <button type="button" class="sb-slip-switch-mult" id="btn-sb-dswitch-mult">${escapeHtml(useMultMsg)}</button>`;
        bannerEl.querySelector('#btn-sb-dswitch-mult')?.addEventListener('click', () => {
          fbState.slipMode = 'multiple';
          renderSbDesktopSlip();
          renderSbBetslipModal();
        });
      } else {
        bannerEl.textContent = `⚠ ${sc.minOddsErr} (${Number(minOddsCheck.failingOdds || 0).toFixed(2)})`;
      }
      bannerEl.classList.remove('hidden');
    } else if (isDemoSportsbookMode()) {
      bannerEl.textContent = `${fc.demoBadge} • ${fc.virtualWalletLbl}`;
      bannerEl.classList.remove('hidden');
    } else {
      bannerEl.classList.add('hidden');
    }
  }
  itemsEl.innerHTML = evalRes.groups.map((g) => renderBetBuilderCardHtml(g, oddsFmt, stake, maxPay, mode === 'single' || groupCount === 1, 'data-sb-drm-slip')).join('');
  bindSlipOpenBetLinks(itemsEl);
  itemsEl.querySelectorAll('[data-sb-drm-slip]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.slip.splice(Number(btn.dataset.sbDrmSlip), 1);
      fbState._oddsConfirmPending = false;
      renderFootballWallet(); renderFootballMatches(); renderFootballSlip(); renderSbBetslipModal(); renderSbDesktopSlip();
    });
  });
  itemsEl.querySelectorAll('[data-sb-rm-group]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mid = String(btn.dataset.sbRmGroup || '');
      fbState.slip = fbState.slip.filter((s) => String(s.matchId) !== mid);
      fbState._oddsConfirmPending = false;
      renderFootballWallet(); renderFootballMatches(); renderFootballSlip(); renderSbBetslipModal(); renderSbDesktopSlip();
    });
  });
  if (placeBtn) {
    placeBtn.disabled = Boolean(evalRes.hasConflict || anyLocked || !minOddsCheck.ok || fbState._slipVerifying);
    placeBtn.textContent = fbState._slipVerifying
      ? sc.checkingLive
      : (anyLocked
          ? `🔒 ${sc.lockedBadge}`
          : (!minOddsCheck.ok
              ? sc.minOddsTag
              : (fbState._oddsConfirmPending
                  ? sc.acceptPlace
                  : (isDemoSportsbookMode() ? `${fc.placeRealBtn} (DEMO)` : fc.placeRealBtn))));
  }
  const oddsEl = document.getElementById('sb-dslip-total-odds');
  const totEl = document.getElementById('sb-dslip-total-stake');
  const potEl = document.getElementById('sb-dslip-potential');
  if (evalRes.hasConflict) {
    if (oddsEl) oddsEl.textContent = 'Conflict';
    if (totEl) totEl.textContent = fmtMoneySb(0);
    if (potEl) potEl.textContent = fmtMoneySb(0);
  } else if (mode === 'system' && groupCount >= 2) {
    const sys = evaluateSystemBets(evalRes.groups.map((g) => ({ odds: g.odds })), stake, fbState.settings);
    if (oddsEl) oddsEl.textContent = `${sys.combos} combos`;
    if (totEl) totEl.textContent = fmtMoneySb(sys.totalStake);
    if (potEl) potEl.textContent = fmtMoneySb(sys.estWin);
  } else if (mode === 'single') {
    const sumRet = evalRes.groups.reduce((acc, g) => acc + Math.min(maxPay, Math.round(stake * Number(g.odds || 1))), 0);
    if (oddsEl) oddsEl.textContent = `${groupCount}x`;
    if (totEl) totEl.textContent = fmtMoneySb(stake * groupCount);
    if (potEl) potEl.textContent = fmtMoneySb(sumRet);
  } else {
    if (oddsEl) oddsEl.textContent = `${evalRes.combinedOdds.toFixed(2)}`;
    if (totEl) totEl.textContent = fmtMoneySb(stake);
    if (potEl) potEl.textContent = fmtMoneySb(Math.min(maxPay, Math.round(stake * evalRes.combinedOdds)));
  }
}

function formatBhTimestamp(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${dd}/${mm} • ${hh}:${mi}`;
}

function classifyBetStatus(rawStatus) {
  const st = String(rawStatus || 'OPEN').toUpperCase();
  if (st === 'OPEN' || st === 'PENDING') return 'open';
  if (st === 'WON' || st === 'WIN') return 'won';
  if (st === 'LOST' || st === 'LOSS' || st === 'LOSE') return 'lost';
  if (st === 'CASHOUT' || st === 'CASHED_OUT' || st === 'CASH_OUT') return 'cashout';
  if (st === 'VOID' || st === 'REFUNDED' || st === 'CANCELLED' || st === 'PUSH') return 'void';
  return 'settled';
}

function resolveDisplayLegResult(sel, bet, scoreInfo) {
  const betCls = classifyBetStatus(bet?.status || '');
  const rawDb = classifyBetStatus(sel?.result || '');
  if (rawDb === 'won' || rawDb === 'lost' || rawDb === 'void') return rawDb;
  if (betCls === 'won') return 'won';
  if (betCls === 'void') return 'void';

  // In-memory verified official result cache so partial-leg FT outcomes never flicker back to OPEN
  const betId = String(bet?.id || bet?.bet_code || '');
  const selKey = String(sel?.id || sel?.match_id || sel?.matchId || '');
  if (fbState.localLegResults && betId && selKey) {
    const cached = fbState.localLegResults.get(`${betId}:${selKey}`);
    if (cached === 'won' || cached === 'lost' || cached === 'void') return cached;
  }

  // Real-time official score evaluation (read-only UI indicator until Pro Admin RPC finalizes DB payout)
  if (scoreInfo && scoreInfo.hasScore && scoreInfo.state !== 'pre' && scoreInfo.h !== null && scoreInfo.a !== null) {
    const evalRes = evaluateSimulatedBet(sel, {
      state: scoreInfo.completed ? 'post' : scoreInfo.state,
      completed: Boolean(scoreInfo.completed || scoreInfo.state === 'post'),
      clock: scoreInfo.clock || '',
      statusDetail: scoreInfo.statusDetail || '',
      periodId: scoreInfo.clock || '',
      home: { name: sel?.home_name || sel?.homeName || '', score: Number(scoreInfo.h), htScore: scoreInfo.htH ?? null },
      away: { name: sel?.away_name || sel?.awayName || '', score: Number(scoreInfo.a), htScore: scoreInfo.htA ?? null },
      rawStatsMap: scoreInfo.rawStatsMap || {
        home: { wonCorners: scoreInfo.cornersH, yellowCards: scoreInfo.ycH, redCards: scoreInfo.rcH, shotsOnTarget: scoreInfo.sotH },
        away: { wonCorners: scoreInfo.cornersA, yellowCards: scoreInfo.ycA, redCards: scoreInfo.rcA, shotsOnTarget: scoreInfo.sotA }
      }
    });
    if (evalRes === 'WIN') return 'won';
    if (evalRes === 'LOST') return 'lost';
    if (evalRes === 'VOID') return 'void';
  }
  return 'open';
}

function renderFootballBetsHistory() {
  ensureFootballSimLoaded();
  const listEl = document.getElementById('fb-bets-list');
  if (!listEl) return;
  const all = getCombinedBetsList();
  const activeTab = fbState.betFilter || 'open';
  const q = String(fbState.betSearch || '').trim().toLowerCase();
  const fromDate = fbState.betDateFrom ? new Date(`${fbState.betDateFrom}T00:00:00`).getTime() : null;
  const toDate = fbState.betDateTo ? new Date(`${fbState.betDateTo}T23:59:59.999`).getTime() : null;

  // Automatic settlement runs silently in background; no manual check status clutter.

  const bhTabFallbacks = {
    en: { open: 'Open', settled: 'Settled', won: 'Won', lost: 'Lost', cashout: 'Cashout' },
    ckb: { open: 'کراوە', settled: 'یەکلاکراوە', won: 'براوە', lost: 'دۆڕاو', cashout: 'کاشئاوت' },
    kmr: { open: 'ڤەکری', settled: 'تمامبوی', won: 'بەهرەمەند', lost: 'دۆراندی', cashout: 'کاشئاوت' },
    ar: { open: 'مفتوحة', settled: 'مسوّاة', won: 'رابحة', lost: 'خاسرة', cashout: 'سحب نقدي' }
  }[currentLang] || { open: 'Open', settled: 'Settled', won: 'Won', lost: 'Lost', cashout: 'Cashout' };

  document.querySelectorAll('[data-fb-bet-filter]').forEach((b) => {
    const key = b.dataset.fbBetFilter || '';
    b.classList.toggle('active', key === activeTab);
    const lblText = bhTabFallbacks[key];
    if (lblText) {
      const sp = b.querySelector('.sb-bh-tab-lbl');
      if (sp) {
        if (sp.textContent !== lblText) sp.textContent = lblText;
      } else {
        b.innerHTML = `<span class="sb-bh-tab-lbl">${escapeHtml(lblText)}</span>`;
      }
    }
  });
  const clearBtn = document.getElementById('btn-fb-bets-clear-dates');
  if (clearBtn) clearBtn.classList.toggle('hidden', !fbState.betDateFrom && !fbState.betDateTo);

  const filtered = all.filter((b) => {
    const cls = classifyBetStatus(b.status);
    if (activeTab === 'open' && cls !== 'open') return false;
    if (activeTab === 'settled' && cls === 'open') return false;
    if (activeTab === 'won' && cls !== 'won') return false;
    if (activeTab === 'lost' && cls !== 'lost') return false;
    if (activeTab === 'cashout' && cls !== 'cashout') return false;

    const placedRaw = b.created_at || b.placedAt || b.settled_at || '';
    if (fromDate !== null || toDate !== null) {
      const t = placedRaw ? new Date(placedRaw).getTime() : NaN;
      if (Number.isFinite(t)) {
        if (fromDate !== null && t < fromDate) return false;
        if (toDate !== null && t > toDate) return false;
      }
    }

    if (q) {
      const sels = Array.isArray(b.selections) ? b.selections : [];
      const hay = [
        b.bet_code, b.id, b.bet_type,
        ...sels.flatMap((s) => [s.home_name, s.homeName, s.away_name, s.awayName, s.league_slug, s.leagueSlug, s.market_key, s.market, s.selection_key, s.pick, humanPickLabel(s), humanMarketTitle(s.market_key || s.market)])
      ].filter(Boolean).join(' ').toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  if (!filtered.length) {
    const emptyMsgs = {
      en: { open: 'You have no open bets', settled: 'You have no settled bets', won: 'You have no won bets', lost: 'You have no lost bets', cashout: 'You have no cashed out bets' },
      ckb: { open: 'هیچ گرەوێکی کراوەت نییە', settled: 'هیچ گرەوێکی یەکلاکراوەت نییە', won: 'هیچ گرەوێکی براوەت نییە', lost: 'هیچ گرەوێکی دۆڕاوت نییە', cashout: 'هیچ گرەوێکی کاشئاوتت نییە' },
      kmr: { open: 'چ گرەوێن ڤەکری نینن', settled: 'چ گرەوێن تمامبوی نینن', won: 'چ گرەوێن بەهرەمەند نینن', lost: 'چ گرەوێن دۆراندی نینن', cashout: 'چ گرەوێن کاشئاوت نینن' },
      ar: { open: 'لا توجد رهانات مفتوحة', settled: 'لا توجد رهانات مسوّاة', won: 'لا توجد رهانات رابحة', lost: 'لا توجد رهانات خاسرة', cashout: 'لا توجد رهانات مسحوبة نقدياً' }
    };
    const msg = (emptyMsgs[currentLang] || emptyMsgs.en)[activeTab] || emptyMsgs.en.open;
    listEl.innerHTML = `<div class="sb-bh-empty">
      <svg viewBox="0 0 24 24" width="46" height="46" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8"></path>
        <path d="M3 3v5h5"></path>
        <path d="M12 7v5l3 2"></path>
      </svg>
      <p>${escapeHtml(msg)}</p>
    </div>`;
    return;
  }

  const labelsByLang = {
    en: { single: 'Single', multiple: 'Multiple', builder: 'Bet Builder', totalOdds: 'Total odds', totalStake: 'Total stake', totalWin: 'Total Win', print: 'Print ticket', stOpen: 'OPEN', stWon: 'WON', stLost: 'LOST', stVoid: 'VOID', stCashout: 'CASHOUT', liveNote: 'In progress' },
    ckb: { single: 'تاک', multiple: 'تێکەڵ', builder: 'بێت بیڵدەر', totalOdds: 'کۆی ئۆدز', totalStake: 'کۆی گرەو', totalWin: 'بردنەوەی گشتی', print: 'چاپکردن', stOpen: 'کراوە', stWon: 'براوە', stLost: 'دۆڕاو', stVoid: 'هەڵوەشاوە', stCashout: 'کاشئاوت', liveNote: 'لە یاریدایە' },
    kmr: { single: 'تاک', multiple: 'تێکەڵ', builder: 'بێت بیڵدەر', totalOdds: 'کۆی ئۆدز', totalStake: 'کۆی گرەو', totalWin: 'سەرکەوتن', print: 'چاپکرن', stOpen: 'ڤەکری', stWon: 'بەهرەمەند', stLost: 'دۆراندی', stVoid: 'بەتال', stCashout: 'کاشئاوت', liveNote: 'ل یاریێ دایە' },
    ar: { single: 'مفرد', multiple: 'متعدد', builder: 'بناء الرهان', totalOdds: 'إجمالي الاحتمالات', totalStake: 'إجمالي الرهان', totalWin: 'إجمالي الربح', print: 'طباعة', stOpen: 'مفتوح', stWon: 'رابح', stLost: 'خاسر', stVoid: 'ملغي', stCashout: 'سحب نقدي', liveNote: 'جارية الآن' }
  }[currentLang] || { single: 'Single', multiple: 'Multiple', builder: 'Bet Builder', totalOdds: 'Total odds', totalStake: 'Total stake', totalWin: 'Total Win', print: 'Print ticket', stOpen: 'OPEN', stWon: 'WON', stLost: 'LOST', stVoid: 'VOID', stCashout: 'CASHOUT', liveNote: 'In progress' };

  listEl.innerHTML = filtered.map((b) => {
    const id = String(b.id || b.bet_code || '');
    const code = String(b.bet_code || b.id || '');
    const rawSt = String(b.status || 'OPEN').toUpperCase();
    const cls = classifyBetStatus(rawSt);
    const badgeTxt = cls === 'won' ? labelsByLang.stWon : (cls === 'lost' ? labelsByLang.stLost : (cls === 'cashout' ? labelsByLang.stCashout : (cls === 'void' ? labelsByLang.stVoid : labelsByLang.stOpen)));
    const sels = Array.isArray(b.selections) ? b.selections : [];
    const uniqMatches = new Set(sels.map((s) => String(s.match_id || s.matchId || `${s.home_name || s.homeName}-${s.away_name || s.awayName}`)));
    const isBuilder = String(b.bet_type || '').toUpperCase().includes('BUILDER') || (sels.length > 1 && uniqMatches.size === 1);
    const typeLabel = isBuilder ? labelsByLang.builder : (sels.length > 1 ? labelsByLang.multiple : labelsByLang.single);
    const cOdds = Number(b.combined_odds ?? b.combinedOdds ?? 1);
    const stake = Number(b.stake || 0);
    const pot = Number(b.potential_payout ?? b.potentialReturn ?? 0);
    const payout = Number(b.payout ?? b.cashout_amount ?? 0);
    const betCur = escapeHtml(b.currency || (b.isDemo || String(b.wallet_mode || '').toUpperCase() === 'VIRTUAL' ? 'vIQD' : 'IQD'));
    const winDisplay = cls === 'won' || cls === 'cashout'
      ? `${betCur} ${payout.toLocaleString('en-US')}`
      : (cls === 'lost' ? '' : (cls === 'void' ? `${betCur} ${stake.toLocaleString('en-US')}` : `${betCur} ${pot.toLocaleString('en-US')}`));
    const tsFmt = formatBhTimestamp(b.created_at || b.placedAt || b.settled_at);
    const isExpanded = fbState.expandedBetIds.has(id);

    let collapsedPreviewHtml = '';
    if (!isExpanded && sels.length > 0) {
      const fSel = sels[0];
      const fInfo = getBetSelectionScoreInfo(fSel, b);
      const fBadge = formatBetScoreBadge(fInfo, currentLang);
      const fProg = sels.length === 1 ? formatBetLegLiveProgress(fSel, fInfo, currentLang) : '';
      if (fBadge) {
        collapsedPreviewHtml = `<div class="sb-bh-collapsed-score">
          <span class="sb-bh-cs-teams">${escapeHtml(translateTeamName(fSel.home_name || fSel.homeName || '', currentLang))} vs ${escapeHtml(translateTeamName(fSel.away_name || fSel.awayName || '', currentLang))}${sels.length > 1 ? ` (+${sels.length - 1})` : ''}</span>
          <div class="sb-bh-live-row is-compact">
            <span class="sb-bh-score-pill ${fBadge.cls} mono" dir="ltr">${fBadge.isLive ? '<span class="sb-bh-live-dot" aria-hidden="true"></span>' : ''}${escapeHtml(fBadge.text)}</span>
            ${fProg ? `<span class="sb-bh-prog-pill mono">${escapeHtml(fProg)}</span>` : ''}
          </div>
        </div>`;
      }
    }

    const legMetaList = sels.map((s) => {
      const scoreInfo = getBetSelectionScoreInfo(s, b);
      const legCls = resolveDisplayLegResult(s, b, scoreInfo);
      return { s, scoreInfo, legCls };
    });

    const legsHtml = isExpanded ? `<div class="sb-bh-legs">
      ${legMetaList.map(({ s, scoreInfo, legCls }) => {
        const legResIco = legCls === 'won'
          ? '<span class="sb-bh-leg-res-ico" aria-label="Won">✅</span>'
          : (legCls === 'lost' ? '<span class="sb-bh-leg-res-ico" aria-label="Lost">❌</span>' : '');
        const legResPill = legCls === 'won'
          ? `<span class="sb-bh-leg-res-pill is-won">${escapeHtml(labelsByLang.stWon)}</span>`
          : (legCls === 'lost'
            ? `<span class="sb-bh-leg-res-pill is-lost">${escapeHtml(labelsByLang.stLost)}</span>`
            : (legCls === 'void' ? `<span class="sb-bh-leg-res-pill is-void">${escapeHtml(labelsByLang.stVoid)}</span>` : ''));
        const home = translateTeamName(s.home_name || s.homeName || '', currentLang);
        const away = translateTeamName(s.away_name || s.awayName || '', currentLang);
        const scoreBadge = formatBetScoreBadge(scoreInfo, currentLang);
        const progTxt = formatBetLegLiveProgress(s, scoreInfo, currentLang);
        const matchLine = scoreInfo.hasScore ? `${home} ${scoreInfo.h}:${scoreInfo.a} ${away}` : `${home} vs ${away}`;
        const legOdds = Number(s.accepted_odds ?? s.odds ?? 1);
        const legTime = formatBhTimestamp(s.match_date || s.kickoff || b.created_at || b.placedAt);
        const legMatchId = String(s.match_id || s.matchId || '').trim();
        const isLegLiveOrOpen = legCls === 'open' || scoreInfo.state === 'in';
        const matchHref = legMatchId ? `#/${scoreInfo.state === 'in' ? 'livefootbalsport' : 'overview'}/match/${encodeURIComponent(legMatchId)}` : '';
        return `<div class="sb-bh-leg is-${legCls}">
          <div class="sb-bh-leg-top">
            <span class="sb-bh-leg-pick-wrap">${legResIco}<span class="sb-bh-leg-pick">${escapeHtml(humanPickLabel(s))}</span>${legResPill}</span>
            <strong class="sb-bh-leg-odds mono" dir="ltr">${legOdds.toFixed(2)}</strong>
          </div>
          <div class="sb-bh-leg-mkt">${escapeHtml(humanMarketTitle(s.market_key || s.market))}</div>
          ${scoreBadge ? `<div class="sb-bh-live-row">
            <span class="sb-bh-score-pill ${scoreBadge.cls} mono" dir="ltr">${scoreBadge.isLive ? '<span class="sb-bh-live-dot" aria-hidden="true"></span>' : ''}${escapeHtml(scoreBadge.text)}</span>
            ${progTxt ? `<span class="sb-bh-prog-pill mono">${escapeHtml(progTxt)}</span>` : ''}
          </div>` : ''}
          <div class="sb-bh-leg-bot">
            ${(legMatchId && isLegLiveOrOpen)
              ? `<a href="${escapeHtml(matchHref)}" class="sb-bh-leg-match sb-bh-leg-match-link" data-bh-open-match="${escapeHtml(legMatchId)}" data-bh-home="${escapeHtml(home)}" data-bh-away="${escapeHtml(away)}" data-bh-league="${escapeHtml(s.league_slug || s.leagueSlug || '')}" data-bh-date="${escapeHtml(s.match_date || s.kickoff || '')}" data-bh-state="${escapeHtml(scoreInfo.state || 'in')}">${escapeHtml(matchLine)} <span class="sb-link-ext" aria-hidden="true">↗</span></a>`
              : `<span class="sb-bh-leg-match">${escapeHtml(matchLine)}</span>`}
            ${legTime ? `<span class="sb-bh-leg-time mono" dir="ltr">${escapeHtml(legTime)}</span>` : ''}
          </div>
        </div>`;
      }).join('')}
    </div>` : '';

    const legIconsSummary = sels.length >= 2
      ? (() => {
          const icons = legMetaList.map(({ legCls }) => legCls === 'won' ? '✅' : (legCls === 'lost' ? '❌' : (legCls === 'void' ? '⚪' : ''))).filter(Boolean);
          return icons.length ? `<span class="sb-bh-card-icons">${icons.join('')}</span>` : '';
        })()
      : '';

    return `<article class="sb-bh-card ${isExpanded ? 'is-expanded' : ''}" data-bh-card-id="${escapeHtml(id)}">
      <div class="sb-bh-card-head" data-bh-toggle="${escapeHtml(id)}" role="button" tabindex="0" aria-expanded="${isExpanded ? 'true' : 'false'}">
        <div class="sb-bh-card-type">
          <span class="sb-bh-caret" aria-hidden="true">${isExpanded ? '−' : '▾'}</span>
          <span>${escapeHtml(typeLabel)}</span>
          ${legIconsSummary}
        </div>
        <span class="sb-bh-status ${cls}">${escapeHtml(badgeTxt)}</span>
      </div>
      ${collapsedPreviewHtml}
      ${legsHtml}
      <div class="sb-bh-summary">
        <div class="sb-bh-sum-row"><span>${escapeHtml(labelsByLang.totalOdds)}</span><strong class="mono" dir="ltr">${cOdds.toFixed(2)}</strong></div>
        <div class="sb-bh-sum-row"><span>${escapeHtml(labelsByLang.totalStake)}</span><strong class="mono" dir="ltr">${betCur} ${stake.toLocaleString('en-US')}</strong></div>
        <div class="sb-bh-sum-row"><span>${escapeHtml(labelsByLang.totalWin)}</span><strong class="mono ${cls === 'won' ? 'is-won' : (cls === 'cashout' ? 'is-cashout' : '')}" dir="ltr">${escapeHtml(winDisplay)}</strong></div>
      </div>
      <div class="sb-bh-card-foot">
        <span class="sb-bh-meta mono" dir="ltr">${tsFmt ? `${escapeHtml(tsFmt)}  ` : ''}ID: ${escapeHtml(code)}</span>
        <div class="sb-bh-foot-acts">
          <button type="button" class="sb-bh-ico-btn" data-bh-print="${escapeHtml(id)}" aria-label="${escapeHtml(labelsByLang.print)}">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 6 2 18 2 18 9"></polyline><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path><rect x="6" y="14" width="12" height="8"></rect></svg>
          </button>
          <button type="button" class="sb-bh-ico-btn" data-bh-toggle="${escapeHtml(id)}" aria-label="Toggle ticket details">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8"></circle><circle cx="12" cy="12" r="1.8"></circle><circle cx="12" cy="19" r="1.8"></circle></svg>
          </button>
        </div>
      </div>
    </article>`;
  }).join('');

  listEl.querySelectorAll('[data-bh-toggle]').forEach((el) => {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const tid = el.dataset.bhToggle || '';
      if (!tid) return;
      if (fbState.expandedBetIds.has(tid)) fbState.expandedBetIds.delete(tid);
      else fbState.expandedBetIds.add(tid);
      renderFootballBetsHistory();
    });
  });
  listEl.querySelectorAll('[data-bh-print]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const tid = btn.dataset.bhPrint || '';
      if (tid && !fbState.expandedBetIds.has(tid)) {
        fbState.expandedBetIds.add(tid);
        renderFootballBetsHistory();
      }
      document.querySelectorAll('.sb-bh-card').forEach((c) => {
        c.classList.toggle('is-print-target', c.dataset.bhCardId === tid);
      });
      document.body.classList.add('sb-printing-ticket');
      try { window.print(); } catch (_) {}
      setTimeout(() => {
        document.body.classList.remove('sb-printing-ticket');
        document.querySelectorAll('.sb-bh-card.is-print-target').forEach((c) => c.classList.remove('is-print-target'));
      }, 600);
    });
  });
  bindMatchLinkButtons(listEl);
}

// --- PRO LIVE MATCH PITCH TRACKER (100% DRAGGONBET-STYLE REAL EVENT SCENES) ---
function normalizePitchMinuteBadge(clk) {
  const s = String(clk || '').trim();
  if (!s) return '';
  if (/^HT$/i.test(s) || /^FT$/i.test(s)) return s.toUpperCase();
  const m = s.match(/(\d{1,3}(?:\+\d{1,2})?)/);
  return m ? `${m[1]}'` : s.slice(0, 6);
}

function renderCorner3dSceneSvg(side, teamName, minBadge, teamObj = null) {
  const isAway = side === 'away';
  const crestUrl = resolveTeamLogoUrl(teamObj) || '';
  const cornerLbl = { en: 'CORNER KICK', ckb: 'کۆرنەر', kmr: 'کۆرنەر', ar: 'ركلة ركنية' }[currentLang] || 'CORNER KICK';
  const trTeam = translateTeamName(teamName || '', currentLang);
  return `
  <div class="db-pitch-pro db-pitch-3d-wrap is-live is-corner-scene">
    <div class="db-pitch-3d-stage">
      <svg class="db-pitch-svg db-pitch-3d-svg" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice" aria-label="Corner kick live view">
        <defs>
          <linearGradient id="dbCorSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#07111e" />
            <stop offset="100%" stop-color="#0e2238" />
          </linearGradient>
          <linearGradient id="dbCorGrass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#14532d" />
            <stop offset="45%" stop-color="#1f7a38" />
            <stop offset="100%" stop-color="#27923f" />
          </linearGradient>
          <radialGradient id="dbCorGlow" cx="${isAway ? '18%' : '82%'}" cy="34%" r="48%">
            <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45" />
            <stop offset="55%" stop-color="#0ea5e9" stop-opacity="0.14" />
            <stop offset="100%" stop-color="#0ea5e9" stop-opacity="0" />
          </radialGradient>
          <pattern id="dbNetMesh" width="1.8" height="1.8" patternUnits="userSpaceOnUse">
            <path d="M1.8 0L0 0 0 1.8" fill="none" stroke="rgba(255,255,255,0.55)" stroke-width="0.28" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="100" height="56" fill="url(#dbCorSky)" />
        <path d="M-2,14 Q50,5 102,14 L102,21 L-2,21 Z" fill="#16283e" />
        <line x1="0" y1="19.8" x2="100" y2="19.8" stroke="rgba(56,189,248,0.55)" stroke-width="0.45" />
        <rect x="0" y="20.5" width="100" height="35.5" fill="url(#dbCorGrass)" />
        <polygon points="0,20.5 22,20.5 14,56 0,56" fill="rgba(255,255,255,0.06)" />
        <polygon points="36,20.5 54,20.5 56,56 32,56" fill="rgba(255,255,255,0.055)" />
        <polygon points="70,20.5 92,20.5 100,56 78,56" fill="rgba(255,255,255,0.06)" />
        <rect x="0" y="20.5" width="100" height="35.5" fill="url(#dbCorGlow)" />
        <g ${isAway ? 'transform="translate(100,0) scale(-1,1)"' : ''}>
          <!-- Goal area & corner quadrant perspective -->
          <g fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="0.5">
            <polygon points="10,21 90,21 98,53 2,53" />
            <polygon points="22,21 68,21 72,41 18,41" />
            <polygon points="34,21 56,21 58,31 32,31" />
            <path d="M84,21 Q82,25 89,26" stroke="#38bdf8" stroke-width="0.7" />
          </g>
          <!-- 3D Goal frame & net -->
          <g transform="translate(34,9.5)">
            <rect x="0" y="0" width="22" height="11.5" fill="url(#dbNetMesh)" stroke="#ffffff" stroke-width="0.75" />
            <polygon points="0,0 2.5,-2 24.5,-2 22,0" fill="rgba(255,255,255,0.14)" stroke="rgba(255,255,255,0.55)" stroke-width="0.3" />
          </g>
          <!-- Corner Flag -->
          <g transform="translate(88.5,21)">
            <line x1="0" y1="0" x2="0" y2="-10" stroke="#f8fafc" stroke-width="0.55" />
            <polygon points="0,-10 5.4,-8 0,-5.8" fill="#38bdf8" />
          </g>
          <!-- Curved corner delivery arc & spinning ball -->
          <path class="db-arc-dash" d="M88,21 Q70,5 46,24" fill="none" stroke="#ffffff" stroke-width="0.82" stroke-dasharray="2.1,1.3" stroke-linecap="round" />
          <ellipse cx="46" cy="24.8" rx="2.6" ry="1.05" fill="rgba(0,0,0,0.35)" />
          <g class="db-ev-ball-pop" transform="translate(46,23.5)">
            <circle cx="0" cy="0" r="2.15" fill="#ffffff" stroke="#0f172a" stroke-width="0.35" />
            <polygon points="0,-1.0 0.95,-0.3 0.58,0.8 -0.58,0.8 -0.95,-0.3" fill="#0f172a" />
          </g>
          <circle class="db-3d-ring-pulse" cx="88" cy="21" r="2.8" fill="none" stroke="#38bdf8" stroke-width="0.6" />
        </g>
      </svg>
      <div class="db-ev-banner is-corner" dir="auto">
        <div class="db-ev-banner-ico" aria-hidden="true">⚑</div>
        <div class="db-ev-banner-body">
          <div class="db-ev-banner-title">${escapeHtml(cornerLbl)}</div>
          <div class="db-ev-banner-team-row">
            ${crestUrl ? `<img src="${escapeHtml(crestUrl)}" alt="" class="db-ev-banner-crest" />` : ''}
            <span class="db-ev-banner-team">${escapeHtml(trTeam)}</span>
          </div>
        </div>
        ${minBadge ? `<span class="db-ev-banner-min mono" dir="ltr">${escapeHtml(minBadge)}</span>` : ''}
      </div>
    </div>
  </div>`;
}

function renderGoal3dSceneSvg(evType, titleTxt, subTxt, minBadge, accentCol, teamObj = null, scoringTeamName = '') {
  const isPen = evType === 'penalty';
  const crestUrl = resolveTeamLogoUrl(teamObj) || '';
  const trTeam = translateTeamName(scoringTeamName || subTxt || '', currentLang);
  const trSub = subTxt && trTeam && String(subTxt).trim().toLowerCase() !== String(scoringTeamName || '').trim().toLowerCase()
    ? String(subTxt).trim()
    : '';
  return `
  <div class="db-pitch-pro db-pitch-3d-wrap is-live ${isPen ? 'is-pen-scene' : 'is-goal-scene'}">
    <div class="db-pitch-3d-stage">
      <svg class="db-pitch-svg db-pitch-3d-svg" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice" aria-label="${escapeHtml(titleTxt)}">
        <defs>
          <linearGradient id="dbGoalSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#051610" />
            <stop offset="100%" stop-color="#0c2a1d" />
          </linearGradient>
          <linearGradient id="dbGoalGrass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#14532d" />
            <stop offset="45%" stop-color="#1e7837" />
            <stop offset="100%" stop-color="#27923f" />
          </linearGradient>
          <radialGradient id="dbGoalBurst" cx="50%" cy="32%" r="54%">
            <stop offset="0%" stop-color="${accentCol}" stop-opacity="0.62" />
            <stop offset="48%" stop-color="${accentCol}" stop-opacity="0.22" />
            <stop offset="100%" stop-color="${accentCol}" stop-opacity="0" />
          </radialGradient>
          <pattern id="dbGoalMesh" width="1.8" height="1.8" patternUnits="userSpaceOnUse">
            <path d="M1.8 0L0 0 0 1.8" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="0.28" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="100" height="56" fill="url(#dbGoalSky)" />
        <path d="M-2,13 Q50,3.5 102,13 L102,19 L-2,19 Z" fill="#0f231b" />
        <rect x="0" y="18.5" width="100" height="37.5" fill="url(#dbGoalGrass)" />
        <rect x="0" y="0" width="100" height="56" fill="url(#dbGoalBurst)" />
        <g fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="0.5">
          <line x1="0" y1="19.5" x2="100" y2="19.5" />
          <polygon points="8,19.5 92,19.5 99,54 1,54" />
          <polygon points="27,19.5 73,19.5 78,34 22,34" />
          <circle cx="50" cy="43.5" r="1.15" fill="#ffffff" stroke="none" />
        </g>
        <!-- 3D Goal Frame centered -->
        <g transform="translate(26,5.5)">
          <rect x="0" y="0" width="48" height="14.5" fill="url(#dbGoalMesh)" stroke="#ffffff" stroke-width="0.95" />
          <polygon points="0,0 4,-2 44,-2 48,0" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.45)" stroke-width="0.35" />
        </g>
        ${isPen
          ? `<path class="db-arc-dash" d="M50,43.5 Q59,26 64,13" fill="none" stroke="#facc15" stroke-width="0.88" stroke-dasharray="2.1,1.3" />
             <circle cx="50" cy="43.5" r="2.2" fill="#ffffff" stroke="#0f172a" stroke-width="0.45" />`
          : `<path class="db-arc-dash" d="M50,42 Q43,23 59,12.5" fill="none" stroke="#ffffff" stroke-width="0.86" stroke-dasharray="2,1.3" />
             <circle class="db-goal-ring" cx="59" cy="12.5" r="4.2" fill="none" stroke="${accentCol}" stroke-width="1.1" />
             <circle cx="59" cy="12.5" r="2.35" fill="#ffffff" stroke="#0f172a" stroke-width="0.45" />`}
      </svg>
      <div class="db-ev-banner ${isPen ? 'is-pen' : 'is-goal'}" dir="auto">
        <div class="db-ev-banner-ico" aria-hidden="true">${isPen ? '◎' : '⚽'}</div>
        <div class="db-ev-banner-body">
          <div class="db-ev-banner-title">${escapeHtml(titleTxt)}</div>
          <div class="db-ev-banner-team-row">
            ${crestUrl ? `<img src="${escapeHtml(crestUrl)}" alt="" class="db-ev-banner-crest" />` : ''}
            <span class="db-ev-banner-team">${escapeHtml(trTeam)}</span>
          </div>
          ${trSub ? `<div class="db-ev-banner-sub">${escapeHtml(trSub)}</div>` : ''}
        </div>
        ${minBadge ? `<span class="db-ev-banner-min mono" dir="ltr">${escapeHtml(minBadge)}</span>` : ''}
      </div>
    </div>
  </div>`;
}

function formatHtOverlayKickoff(isoStr) {
  if (!isoStr) return '';
  const dt = new Date(isoStr);
  if (Number.isNaN(dt.getTime())) return '';
  const dd = String(dt.getDate()).padStart(2, '0');
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const yy = String(dt.getFullYear()).slice(-2);
  const hh = String(dt.getHours()).padStart(2, '0');
  const mi = String(dt.getMinutes()).padStart(2, '0');
  return `${dd}-${mm}-${yy} ${hh}:${mi}`;
}

function computeImpliedWinProb(detail, match) {
  const ml = detail?.odds?.moneyline || match?.odds?.moneyline || null;
  if (!ml) return null;
  const h = Number(ml.home ?? ml['1']);
  const d = Number(ml.draw ?? ml['X']);
  const a = Number(ml.away ?? ml['2']);
  if (!(h > 1 && a > 1)) return null;
  const pH = 1 / h;
  const pD = (d > 1) ? (1 / d) : 0;
  const pA = 1 / a;
  const tot = pH + pD + pA;
  if (!(tot > 0)) return null;
  const rH = Math.round((pH / tot) * 100);
  const rA = Math.round((pA / tot) * 100);
  const rD = Math.max(0, 100 - rH - rA);
  return { home: rH, draw: rD, away: rA };
}

function renderHtInsightsOverlayHtml(detail, match, isHt, isPost) {
  const ins = fbState.activeInsights;
  const ovUi = {
    en: { ft: 'FT', ht: 'HT', vs: 'VS', winProb: 'WIN PROBABILITY', h2h: 'HEAD TO HEAD', standings: 'LEAGUE STANDINGS', draws: 'Draws', team: 'Team', pts: 'Pts' },
    ckb: { ft: 'کۆتایی', ht: 'پشوو', vs: 'دژ', winProb: 'ئەگەری بردنەوە', h2h: 'ڕووبەڕووبوونەوە', standings: 'ڕیزبەندی خول', draws: 'یەکسان', team: 'تیپ', pts: 'خاڵ' },
    kmr: { ft: 'دوماهی', ht: 'بێهنڤەدان', vs: 'دژ', winProb: 'ئەگەرا سەرکەوتنێ', h2h: 'ڕووبەڕووبوون', standings: 'ڕێزبەندا خولێ', draws: 'وەکهەڤی', team: 'تیپ', pts: 'خال' },
    ar: { ft: 'النهاية', ht: 'الاستراحة', vs: 'ضد', winProb: 'احتمالات الفوز', h2h: 'المواجهات المباشرة', standings: 'ترتيب الدوري', draws: 'تعادل', team: 'الفريق', pts: 'نقاط' }
  }[currentLang] || { ft: 'FT', ht: 'HT', vs: 'VS', winProb: 'WIN PROBABILITY', h2h: 'HEAD TO HEAD', standings: 'LEAGUE STANDINGS', draws: 'Draws', team: 'Team', pts: 'Pts' };
  const hName = translateTeamName(match.home?.name || 'Home', currentLang);
  const aName = translateTeamName(match.away?.name || 'Away', currentLang);
  const hShort = translateTeamName(match.home?.shortName || match.home?.name || 'Home', currentLang);
  const aShort = translateTeamName(match.away?.shortName || match.away?.name || 'Away', currentLang);
  const hScore = detail?.home?.score ?? ins?.score?.h ?? match.home?.score;
  const aScore = detail?.away?.score ?? ins?.score?.a ?? match.away?.score;
  const htH = detail?.home?.htScore ?? ins?.htScore?.h ?? null;
  const htA = detail?.away?.htScore ?? ins?.htScore?.a ?? null;
  const lgName = translateLeagueName(ins?.leagueName || detail?.leagueName || match.leagueName || '', currentLang);
  const koText = formatHtOverlayKickoff(detail?.kickoffIso || ins?.kickoffIso || match.date);
  const periodLbl = isPost ? ovUi.ft : (isHt ? ovUi.ht : ovUi.vs);

  const slides = [];
  // Slide 1: Match Score / HT / Kickoff (100% matching IMG_0793!)
  slides.push(`
    <div class="db-ht-slide is-score">
      <div class="db-ht-lg">${escapeHtml(lgName)}</div>
      ${koText ? `<div class="db-ht-ko mono">${escapeHtml(koText)}</div>` : ''}
      <div class="db-ht-period">${escapeHtml(periodLbl)}</div>
      <div class="db-ht-score-row" dir="ltr">
        <span class="db-ht-team" dir="auto">${escapeHtml(hName)}</span>
        <div class="db-ht-boxes mono" dir="ltr">
          <span class="db-ht-sbox">${hScore !== null && hScore !== undefined ? hScore : 0}</span>
          <span class="db-ht-colon">:</span>
          <span class="db-ht-sbox">${aScore !== null && aScore !== undefined ? aScore : 0}</span>
        </div>
        <span class="db-ht-team away" dir="auto">${escapeHtml(aName)}</span>
      </div>
      ${(htH !== null && htA !== null) ? `<div class="db-ht-sub mono" dir="ltr">${escapeHtml(ovUi.ht)} ${htH} : ${htA}</div>` : ''}
    </div>
  `);

  // Slide 2: Win Probability (real implied odds) & Head-to-Head (100% matching IMG_0794!)
  const prob = computeImpliedWinProb(detail, match);
  const h2h = ins?.h2h || null;
  if (prob || h2h) {
    const h2hTot = h2h ? (h2h.homeWins + h2h.draws + h2h.awayWins) : 0;
    const h2hH = h2hTot > 0 ? Math.round((h2h.homeWins / h2hTot) * 100) : 0;
    const h2hA = h2hTot > 0 ? Math.round((h2h.awayWins / h2hTot) * 100) : 0;
    const h2hD = h2hTot > 0 ? Math.max(0, 100 - h2hH - h2hA) : 0;
    slides.push(`
      <div class="db-ht-slide is-prob">
        ${prob ? `
          <div class="db-ht-sec-title">${escapeHtml(ovUi.winProb)}</div>
          <div class="db-prob-nums mono" dir="ltr">
            <span>${prob.home}%</span><span>${prob.draw}%</span><span>${prob.away}%</span>
          </div>
          <div class="db-prob-bar" dir="ltr">
            <span class="seg-h" style="width:${prob.home}%"></span>
            <span class="seg-d" style="width:${prob.draw}%"></span>
            <span class="seg-a" style="width:${prob.away}%"></span>
          </div>
          <div class="db-prob-lbls" dir="ltr">
            <span dir="auto">${escapeHtml(hShort)}</span>
            <span dir="auto">${escapeHtml(ovUi.draws)}</span>
            <span dir="auto">${escapeHtml(aShort)}</span>
          </div>
        ` : ''}
        ${h2hTot > 0 ? `
          <div class="db-ht-sec-title" style="margin-top:8px;">${escapeHtml(ovUi.h2h)}</div>
          <div class="db-prob-nums mono" dir="ltr">
            <span>${h2hH}%</span><span>${h2hD}%</span><span>${h2hA}%</span>
          </div>
          <div class="db-prob-bar" dir="ltr">
            <span class="seg-h" style="width:${h2hH}%"></span>
            <span class="seg-d" style="width:${h2hD}%"></span>
            <span class="seg-a" style="width:${h2hA}%"></span>
          </div>
          <div class="db-prob-lbls" dir="ltr">
            <span dir="auto">${escapeHtml(hShort)}</span>
            <span dir="auto">${escapeHtml(ovUi.draws)}</span>
            <span dir="auto">${escapeHtml(aShort)}</span>
          </div>
        ` : ''}
      </div>
    `);
  }

  // Slide 3: League Standings & Last-5 Form (100% matching IMG_0795!)
  const stRows = Array.isArray(ins?.standings) ? ins.standings : [];
  if (stRows.length) {
    slides.push(`
      <div class="db-ht-slide is-standings">
        <div class="db-ht-sec-title">${escapeHtml(ovUi.standings)}</div>
        <div class="db-st-head">
          <span>#</span><span>${escapeHtml(ovUi.team)}</span><span>±</span><span>${escapeHtml(ovUi.pts)}</span>
        </div>
        ${stRows.map((r) => `
          <div class="db-st-row">
            <span class="db-st-pos mono">${r.pos || '-'}</span>
            <div class="db-st-team-wrap">
              <div class="db-st-tname">${escapeHtml(translateTeamName(r.name, currentLang))}</div>
              <div class="db-st-form">
                ${(r.form || []).map((f) => `<span class="db-form-pill is-${f.toLowerCase()}">${f}</span>`).join('')}
              </div>
            </div>
            <span class="db-st-gd mono" dir="ltr">${r.gd > 0 ? `+${r.gd}` : (r.gd < 0 ? `−${Math.abs(r.gd)}` : '0')}</span>
            <strong class="db-st-pts mono">${r.pts}</strong>
          </div>
        `).join('')}
      </div>
    `);
  }

  if (!slides.length) return '';
  const idx = Math.max(0, Math.min(slides.length - 1, Number(fbState.htSlideIdx) || 0));
  const dotsHtml = slides.length > 1
    ? `<div class="db-ht-dots" role="tablist" aria-label="Match insights slides">
        ${slides.map((_, i) => `<button type="button" class="db-ht-dot ${i === idx ? 'active' : ''}" data-ht-slide="${i}" aria-label="Slide ${i + 1}"></button>`).join('')}
      </div>`
    : '';
  return `<div class="db-ht-overlay" id="db-ht-carousel" data-ht-count="${slides.length}">
    <div class="db-ht-card">${slides[idx]}${dotsHtml}</div>
  </div>`;
}

function project3dPitch(nx, ny) {
  // Maps logical pitch coords (nx: 0..100 left->right, ny: 0..100 top->bottom)
  // onto an angled 3D perspective trapezoid inside viewBox="0 0 100 56".
  const v = Math.max(0, Math.min(1, Number(ny) / 100));
  const u = Math.max(0, Math.min(1, Number(nx) / 100));
  // Slight perspective easing for authentic depth foreshortening
  const vp = Math.pow(v, 1.08);
  const yTop = 21.5;
  const yBot = 52.8;
  const halfTop = 36.2;
  const halfBot = 47.4;
  const y = yTop + (yBot - yTop) * vp;
  const half = halfTop + (halfBot - halfTop) * vp;
  const x = 50 + (u - 0.5) * 2 * half;
  return { x, y, s: 0.72 + 0.36 * vp };
}

function renderKitMiniSvg(primary, secondary) {
  return `<svg viewBox="0 0 24 24" width="16" height="16" class="db-3d-kit" aria-hidden="true">
    <path d="M8 4l-4 3 2 4 2-1v10h8V10l2 1 2-4-4-3c-.8 1.4-2.2 2-4 2s-3.2-.6-4-2z" fill="${primary}" stroke="rgba(15,23,42,0.35)" stroke-width="1"/>
    <path d="M12 6v14M7 11.5h10" stroke="${secondary}" stroke-width="1.6" fill="none" opacity="0.9"/>
  </svg>`;
}

function renderLivePitch3dStadium(match, detail, ctx) {
  const {
    isLive, isPost, isHomeLead, activeEv, momPhase, dotX, dotY, dotCol,
    titleLabel, subLabel, evUi, minBadge, showHtOverlay, htOverlayHtml
  } = ctx;

  // Convert top-down coords (dotX: 0..100, dotY: 0..58) into logical 0..100 pitch space
  const bx = Math.max(4, Math.min(96, Number(dotX || 50)));
  const by = Math.max(8, Math.min(92, (Number(dotY || 29) / 58) * 100));
  const pt = (x, y) => {
    const p = project3dPitch(x, y);
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
  };
  const bPt = project3dPitch(bx, by);
  const accent = activeEv?.type === 'red' ? '#ef4444'
    : (activeEv?.type === 'yellow' ? '#facc15'
    : (momPhase === 'dangerous_attack' ? '#ff453a'
    : (isHomeLead ? '#38bdf8' : '#f59e0b')));
  const dangerCol = '#ff453a';

  // Mowed alternating broadcast turf stripes (12 crisp vertical perspective bands)
  const stripes = [];
  for (let i = 0; i < 12; i++) {
    const x0 = (i * 100) / 12;
    const x1 = ((i + 1) * 100) / 12;
    const fill = i % 2 === 0 ? 'rgba(255,255,255,0.068)' : 'rgba(2,20,10,0.095)';
    stripes.push(`<polygon points="${pt(x0, 0)} ${pt(x1, 0)} ${pt(x1, 100)} ${pt(x0, 100)}" fill="${fill}" />`);
  }

  // Subtle curved seating tiers (architectural night bowl — NO ugly speckled gray dot grid!)
  const standTierPaths = [
    '<path d="M-2,14.5 Q50,5.2 102,14.5 L102,22.2 L-2,22.2 Z" fill="url(#db3dBowlUpper)" />',
    '<path d="M-2,16.8 Q50,9.5 102,16.8 L102,22.2 L-2,22.2 Z" fill="url(#db3dBowlLower)" />',
    '<path d="M-2,14.5 Q50,5.2 102,14.5" fill="none" stroke="rgba(148,163,184,0.22)" stroke-width="0.35" />',
    '<path d="M-2,16.8 Q50,9.5 102,16.8" fill="none" stroke="rgba(56,189,248,0.28)" stroke-width="0.32" />',
    '<path d="M-2,19.1 Q50,13.6 102,19.1" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="0.22" />',
    // Stadium roof structural ribs for 3D depth
    '<path d="M-2,8.5 Q50,0.4 102,8.5 L102,12.2 Q50,3.2 -2,12.2 Z" fill="url(#db3dRoof)" />',
    '<path d="M-2,12.2 Q50,3.2 102,12.2" fill="none" stroke="rgba(226,232,240,0.32)" stroke-width="0.38" />'
  ];
  for (let r = 0; r <= 8; r++) {
    const t = r / 8;
    const rxTop = 6 + t * 88;
    const rxBot = 12 + t * 76;
    const ryTop = 4.6 + Math.pow(t - 0.5, 2) * 18;
    standTierPaths.push(`<line x1="${rxTop.toFixed(1)}" y1="${ryTop.toFixed(1)}" x2="${rxBot.toFixed(1)}" y2="19.5" stroke="rgba(255,255,255,0.055)" stroke-width="0.28" />`);
  }

  // Center circle & penalty arc curves in true 3D perspective
  const ccPts = [];
  for (let a = 0; a <= 40; a++) {
    const ang = (a / 40) * Math.PI * 2;
    ccPts.push(pt(50 + Math.cos(ang) * 9.5, 50 + Math.sin(ang) * 16.5));
  }
  const arcL = [];
  const arcR = [];
  for (let a = -8; a <= 8; a++) {
    const ang = (a / 8) * 0.92;
    arcL.push(pt(11 + Math.cos(ang) * 9.5, 50 + Math.sin(ang) * 16));
    arcR.push(pt(89 - Math.cos(ang) * 9.5, 50 + Math.sin(ang) * 16));
  }

  // Pass trail & active tactical overlay in true 3D perspective
  const trailPts = (() => {
    const dir = isHomeLead ? 1 : -1;
    const p1 = project3dPitch(Math.max(8, Math.min(92, bx - dir * 24)), Math.max(14, Math.min(86, by + (by > 50 ? -18 : 18))));
    const p2 = project3dPitch(Math.max(8, Math.min(92, bx - dir * 12)), Math.max(14, Math.min(86, by + (by > 50 ? -7 : 7))));
    return { p1, p2 };
  })();

  let actionOverlay = '';
  if (!showHtOverlay && isLive) {
    if (activeEv?.type === 'free_kick' || activeEv?.type === 'goal_kick') {
      const gx = activeEv.type === 'goal_kick' ? (isHomeLead ? 4 : 96) : bx;
      const gy = activeEv.type === 'goal_kick' ? 50 : by;
      const gp = project3dPitch(gx, gy);
      const tx = isHomeLead ? 98 : 2;
      const tp = project3dPitch(tx, 50);
      const midX = (gp.x + tp.x) / 2;
      const midY = Math.min(gp.y, tp.y) - 9.5;
      actionOverlay = `<g>
        <path d="M ${gp.x.toFixed(1)},${gp.y.toFixed(1)} Q ${midX.toFixed(1)},${midY.toFixed(1)} ${tp.x.toFixed(1)},${(tp.y - 2.2).toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.92)" stroke-width="0.68" stroke-dasharray="1.8,1.2" stroke-linecap="round" class="db-arc-dash" />
        <ellipse cx="${gp.x.toFixed(1)}" cy="${gp.y.toFixed(1)}" rx="2.6" ry="1.15" fill="rgba(249,115,22,0.22)" stroke="${dangerCol}" stroke-width="0.45" />
      </g>`;
    } else if (activeEv?.type === 'shot_on_target' || activeEv?.type === 'shot_off_target') {
      const tp = project3dPitch(isHomeLead ? 100 : 0, activeEv.type === 'shot_on_target' ? 50 : (by > 50 ? 30 : 70));
      actionOverlay = `<line x1="${bPt.x.toFixed(1)}" y1="${bPt.y.toFixed(1)}" x2="${tp.x.toFixed(1)}" y2="${(tp.y - 2.4).toFixed(1)}" stroke="${dotCol}" stroke-width="0.92" stroke-dasharray="2,1.1" stroke-linecap="round" class="db-arc-dash" />`;
    } else if (activeEv?.type === 'offside') {
      const tTop = project3dPitch(bx, 0);
      const tBot = project3dPitch(bx, 100);
      actionOverlay = `<line x1="${tTop.x.toFixed(1)}" y1="${tTop.y.toFixed(1)}" x2="${tBot.x.toFixed(1)}" y2="${tBot.y.toFixed(1)}" stroke="#f97316" stroke-width="0.72" stroke-dasharray="1.8,1.2" />`;
    } else if (momPhase === 'dangerous_attack' || (!activeEv && bx > 66 && isHomeLead) || (!activeEv && bx < 34 && !isHomeLead)) {
      const gx = isHomeLead ? 100 : 0;
      const gTop = project3dPitch(gx, 18);
      const gBot = project3dPitch(gx, 82);
      const c1x = isHomeLead ? 88 : 12;
      const c2x = isHomeLead ? 93.5 : 6.5;
      actionOverlay = `<g class="db-3d-danger-cone">
        <defs>
          <linearGradient id="db3dConeGrad" x1="${isHomeLead ? 0 : 1}" y1="0" x2="${isHomeLead ? 1 : 0}" y2="0">
            <stop offset="0%" stop-color="${dangerCol}" stop-opacity="0.06" />
            <stop offset="65%" stop-color="${dangerCol}" stop-opacity="0.32" />
            <stop offset="100%" stop-color="#dc2626" stop-opacity="0.58" />
          </linearGradient>
        </defs>
        <polygon points="${bPt.x.toFixed(1)},${bPt.y.toFixed(1)} ${gTop.x.toFixed(1)},${gTop.y.toFixed(1)} ${gBot.x.toFixed(1)},${gBot.y.toFixed(1)}" fill="url(#db3dConeGrad)" />
        <polyline points="${pt(c1x, 38)} ${pt(c2x, 50)} ${pt(c1x, 62)}" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round" />
        <polyline points="${trailPts.p1.x.toFixed(1)},${trailPts.p1.y.toFixed(1)} ${trailPts.p2.x.toFixed(1)},${trailPts.p2.y.toFixed(1)} ${bPt.x.toFixed(1)},${bPt.y.toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="0.52" stroke-dasharray="1.6,1.2" class="db-arc-dash" />
        <circle cx="${trailPts.p1.x.toFixed(1)}" cy="${trailPts.p1.y.toFixed(1)}" r="0.65" fill="${accent}" opacity="0.72" />
        <circle cx="${trailPts.p2.x.toFixed(1)}" cy="${trailPts.p2.y.toFixed(1)}" r="0.82" fill="${accent}" />
      </g>`;
    } else {
      // Half-field tactical possession glow + clean curved pass trail
      const shadePoly = isHomeLead
        ? `${pt(50, 0)} ${pt(100, 0)} ${pt(100, 100)} ${pt(50, 100)}`
        : `${pt(0, 0)} ${pt(50, 0)} ${pt(50, 100)} ${pt(0, 100)}`;
      const ctrlY = Math.min(trailPts.p1.y, bPt.y) - 3.5;
      actionOverlay = `<g>
        <polygon points="${shadePoly}" fill="${isHomeLead ? 'rgba(56,189,248,0.09)' : 'rgba(245,158,11,0.09)'}" />
        <path d="M ${trailPts.p1.x.toFixed(1)},${trailPts.p1.y.toFixed(1)} Q ${trailPts.p2.x.toFixed(1)},${ctrlY.toFixed(1)} ${bPt.x.toFixed(1)},${bPt.y.toFixed(1)}" fill="none" stroke="rgba(255,255,255,0.82)" stroke-width="0.5" stroke-dasharray="1.6,1.1" class="db-arc-dash" />
        <circle cx="${trailPts.p1.x.toFixed(1)}" cy="${trailPts.p1.y.toFixed(1)}" r="0.7" fill="${accent}" opacity="0.75" />
        <circle cx="${bPt.x.toFixed(1)}" cy="${bPt.y.toFixed(1)}" r="0.5" fill="#ffffff" />
      </g>`;
    }
  }

  // Stats & synced metadata for scoreboard + momentum bar
  const stats = Array.isArray(detail?.stats) ? detail.stats : [];
  const fS = (k) => stats.find((x) => x.labelKey === k) || { homeNum: 0, awayNum: 0 };
  const sPoss = fS('possession');
  const sCor = fS('corners');
  const sYel = fS('yellowCards');
  const sRed = fS('redCards');
  const hPossPct = (Number(sPoss.homeNum) + Number(sPoss.awayNum)) > 0
    ? Math.max(15, Math.min(85, Math.round((Number(sPoss.homeNum) / (Number(sPoss.homeNum) + Number(sPoss.awayNum))) * 100)))
    : (isHomeLead ? 54 : 46);
  const aPossPct = 100 - hPossPct;
  const hScore = detail?.home?.score ?? match.home?.score ?? 0;
  const aScore = detail?.away?.score ?? match.away?.score ?? 0;
  const trHome = translateTeamName(match.home?.shortName || match.home?.name || 'Home', currentLang);
  const trAway = translateTeamName(match.away?.shortName || match.away?.name || 'Away', currentLang);
  const clkTxt = formatDetailClockText(detail, match) || (isLive ? 'LIVE' : '');

  // ZERO-OVERLAP Broadcast Event HUD Pill (anchored cleanly inside upper stadium sky — NEVER over pitch/crest!)
  const activeTeamObj = isHomeLead ? match.home : match.away;
  const activeCrestUrl = resolveTeamLogoUrl(activeTeamObj) || '';
  const labelTitle = titleLabel || (isPost ? evUi.ft : '');
  const evKindCls = activeEv?.type === 'red' ? 'is-red'
    : (activeEv?.type === 'yellow' ? 'is-yellow'
    : (momPhase === 'dangerous_attack' ? 'is-danger' : 'is-poss'));
  const hudPillHtml = (!showHtOverlay && labelTitle) ? `
    <div class="db-3d-hud-pill ${evKindCls}" dir="auto">
      <span class="db-3d-hud-dot" style="background:${accent};"></span>
      ${activeCrestUrl ? `<img src="${escapeHtml(activeCrestUrl)}" alt="" class="db-3d-hud-crest" />` : ''}
      <div class="db-3d-hud-txt">
        <strong class="db-3d-hud-title">${escapeHtml(String(labelTitle).slice(0, 26))}</strong>
        ${subLabel ? `<span class="db-3d-hud-sub">${escapeHtml(String(subLabel).slice(0, 26))}</span>` : ''}
      </div>
      ${minBadge ? `<span class="db-3d-hud-min mono" dir="ltr">${escapeHtml(minBadge)}</span>` : ''}
    </div>` : '';

  // Sync indicator pill inside top-right corner of stadium stage
  const isFeedLag = Boolean(isLive && (detail?.feedLagSuspended || match?.feedLagSuspended));
  const syncStatusLbl = isPost
    ? 'FT'
    : (isFeedLag
      ? (currentLang === 'ckb' ? 'نوێکردنەوە' : (currentLang === 'kmr' ? 'نووکرن' : (currentLang === 'ar' ? 'مزامنة' : 'SYNC')))
      : (isLive ? 'LIVE' : 'PRE'));
  const syncBadgeHtml = `<div class="db-3d-sync-badge ${isFeedLag ? 'is-sync' : (isLive ? 'is-live' : 'is-pre')} mono" dir="ltr">
    <span class="db-3d-sync-dot"></span><span>${escapeHtml(syncStatusLbl)}</span>
  </div>`;

  // Goal posts projected in 3D perspective
  const lg1 = project3dPitch(0, 38), lg2 = project3dPitch(0, 62);
  const rg1 = project3dPitch(100, 38), rg2 = project3dPitch(100, 62);

  return `
  <div class="db-pitch-pro db-pitch-3d-wrap ${isLive ? 'is-live' : ''} ${showHtOverlay ? 'has-overlay' : ''}">
    <div class="db-pitch-3d-stage">
      <svg class="db-pitch-svg db-pitch-3d-svg" viewBox="0 0 100 56" preserveAspectRatio="xMidYMid slice" aria-label="3D live match tracker">
        <defs>
          <linearGradient id="db3dSky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#07111e" />
            <stop offset="55%" stop-color="#0f2238" />
            <stop offset="100%" stop-color="#0c1b2c" />
          </linearGradient>
          <linearGradient id="db3dRoof" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e293b" />
            <stop offset="100%" stop-color="#0f172a" />
          </linearGradient>
          <linearGradient id="db3dBowlUpper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#16263a" />
            <stop offset="100%" stop-color="#0d1826" />
          </linearGradient>
          <linearGradient id="db3dBowlLower" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#1e324a" />
            <stop offset="100%" stop-color="#111d2e" />
          </linearGradient>
          <radialGradient id="db3dFloodL" cx="16%" cy="5%" r="36%">
            <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.52" />
            <stop offset="45%" stop-color="#bae6fd" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#bae6fd" stop-opacity="0" />
          </radialGradient>
          <radialGradient id="db3dFloodR" cx="84%" cy="5%" r="36%">
            <stop offset="0%" stop-color="#e0f2fe" stop-opacity="0.52" />
            <stop offset="45%" stop-color="#bae6fd" stop-opacity="0.16" />
            <stop offset="100%" stop-color="#bae6fd" stop-opacity="0" />
          </radialGradient>
          <linearGradient id="db3dTurf" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#14532d" />
            <stop offset="28%" stop-color="#1f7a38" />
            <stop offset="68%" stop-color="#27923f" />
            <stop offset="100%" stop-color="#1b6b31" />
          </linearGradient>
          <radialGradient id="db3dPitchGlow" cx="50%" cy="52%" r="54%">
            <stop offset="0%" stop-color="#86efac" stop-opacity="0.18" />
            <stop offset="70%" stop-color="#16a34a" stop-opacity="0.04" />
            <stop offset="100%" stop-color="#052e16" stop-opacity="0.28" />
          </radialGradient>
          <linearGradient id="db3dLedRibbon" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#0284c7" stop-opacity="0.55" />
            <stop offset="50%" stop-color="#22c55e" stop-opacity="0.65" />
            <stop offset="100%" stop-color="#f59e0b" stop-opacity="0.55" />
          </linearGradient>
          <pattern id="db3dNet" width="1.5" height="1.5" patternUnits="userSpaceOnUse">
            <path d="M1.5 0L0 0 0 1.5" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="0.24" />
          </pattern>
        </defs>

        <!-- 2026 Night Broadcast Stadium Bowl & Floodlights -->
        <rect x="0" y="0" width="100" height="56" fill="url(#db3dSky)" />
        ${standTierPaths.join('')}
        <!-- Volumetric Floodlight Beams -->
        <polygon points="14,6 21,6 44,44 2,44" fill="url(#db3dFloodL)" opacity="0.55" />
        <polygon points="79,6 86,6 98,44 56,44" fill="url(#db3dFloodR)" opacity="0.55" />
        <circle cx="17.5" cy="6.2" r="1.4" fill="#f8fafc" opacity="0.9" />
        <circle cx="82.5" cy="6.2" r="1.4" fill="#f8fafc" opacity="0.9" />

        <!-- Turf Surround & Dark-Glass LED Perimeter Ribbon Boards -->
        <rect x="0" y="21.0" width="100" height="35.0" fill="#103d22" />
        <polygon points="11.4,18.2 88.6,18.2 100,38.4 100,48.0 89.2,21.5 10.8,21.5 0,48.0 0,38.4" fill="#0b1220" />
        <polygon points="13.2,19.4 86.8,19.4 86.8,21.3 13.2,21.3" fill="#0f172a" stroke="rgba(255,255,255,0.12)" stroke-width="0.2" />
        <line x1="13.4" y1="20.4" x2="86.6" y2="20.4" stroke="url(#db3dLedRibbon)" stroke-width="0.55" opacity="0.88" />

        <!-- 3D Perspective Pitch Surface & 12 Mowed Emerald Stripes -->
        <polygon points="${pt(0, 0)} ${pt(100, 0)} ${pt(100, 100)} ${pt(0, 100)}" fill="url(#db3dTurf)" />
        ${stripes.join('')}
        <polygon points="${pt(0, 0)} ${pt(100, 0)} ${pt(100, 100)} ${pt(0, 100)}" fill="url(#db3dPitchGlow)" />

        <!-- Crisp Anti-Aliased White Chalk Pitch Markings -->
        <g fill="none" stroke="rgba(255,255,255,0.88)" stroke-width="0.44" stroke-linejoin="round">
          <polygon points="${pt(0, 0)} ${pt(100, 0)} ${pt(100, 100)} ${pt(0, 100)}" />
          <line x1="${project3dPitch(50, 0).x.toFixed(1)}" y1="${project3dPitch(50, 0).y.toFixed(1)}" x2="${project3dPitch(50, 100).x.toFixed(1)}" y2="${project3dPitch(50, 100).y.toFixed(1)}" />
          <polygon points="${ccPts.join(' ')}" />
          <ellipse cx="${project3dPitch(50, 50).x.toFixed(1)}" cy="${project3dPitch(50, 50).y.toFixed(1)}" rx="0.95" ry="0.48" fill="#ffffff" stroke="none" />
          <!-- Left penalty & 6-yd box + arc -->
          <polygon points="${pt(0, 20)} ${pt(16, 20)} ${pt(16, 80)} ${pt(0, 80)}" />
          <polygon points="${pt(0, 35)} ${pt(6, 35)} ${pt(6, 65)} ${pt(0, 65)}" />
          <polyline points="${arcL.join(' ')}" />
          <!-- Right penalty & 6-yd box + arc -->
          <polygon points="${pt(100, 20)} ${pt(84, 20)} ${pt(84, 80)} ${pt(100, 80)}" />
          <polygon points="${pt(100, 35)} ${pt(94, 35)} ${pt(94, 65)} ${pt(100, 65)}" />
          <polyline points="${arcR.join(' ')}" />
        </g>

        <!-- Corner Flags -->
        <g>
          <line x1="${project3dPitch(0, 0).x.toFixed(1)}" y1="${project3dPitch(0, 0).y.toFixed(1)}" x2="${project3dPitch(0, 0).x.toFixed(1)}" y2="${(project3dPitch(0, 0).y - 3.3).toFixed(1)}" stroke="#f8fafc" stroke-width="0.34" />
          <polygon points="${project3dPitch(0, 0).x.toFixed(1)},${(project3dPitch(0, 0).y - 3.3).toFixed(1)} ${(project3dPitch(0, 0).x + 1.8).toFixed(1)},${(project3dPitch(0, 0).y - 2.65).toFixed(1)} ${project3dPitch(0, 0).x.toFixed(1)},${(project3dPitch(0, 0).y - 2.0).toFixed(1)}" fill="#ef4444" />
          <line x1="${project3dPitch(100, 0).x.toFixed(1)}" y1="${project3dPitch(100, 0).y.toFixed(1)}" x2="${project3dPitch(100, 0).x.toFixed(1)}" y2="${(project3dPitch(100, 0).y - 3.3).toFixed(1)}" stroke="#f8fafc" stroke-width="0.34" />
          <polygon points="${project3dPitch(100, 0).x.toFixed(1)},${(project3dPitch(100, 0).y - 3.3).toFixed(1)} ${(project3dPitch(100, 0).x + 1.8).toFixed(1)},${(project3dPitch(100, 0).y - 2.65).toFixed(1)} ${project3dPitch(100, 0).x.toFixed(1)},${(project3dPitch(100, 0).y - 2.0).toFixed(1)}" fill="#ef4444" />
          <line x1="${project3dPitch(0, 100).x.toFixed(1)}" y1="${project3dPitch(0, 100).y.toFixed(1)}" x2="${project3dPitch(0, 100).x.toFixed(1)}" y2="${(project3dPitch(0, 100).y - 3.9).toFixed(1)}" stroke="#f8fafc" stroke-width="0.38" />
          <polygon points="${project3dPitch(0, 100).x.toFixed(1)},${(project3dPitch(0, 100).y - 3.9).toFixed(1)} ${(project3dPitch(0, 100).x + 2.0).toFixed(1)},${(project3dPitch(0, 100).y - 3.1).toFixed(1)} ${project3dPitch(0, 100).x.toFixed(1)},${(project3dPitch(0, 100).y - 2.3).toFixed(1)}" fill="#ef4444" />
          <line x1="${project3dPitch(100, 100).x.toFixed(1)}" y1="${project3dPitch(100, 100).y.toFixed(1)}" x2="${project3dPitch(100, 100).x.toFixed(1)}" y2="${(project3dPitch(100, 100).y - 3.9).toFixed(1)}" stroke="#f8fafc" stroke-width="0.38" />
          <polygon points="${project3dPitch(100, 100).x.toFixed(1)},${(project3dPitch(100, 100).y - 3.9).toFixed(1)} ${(project3dPitch(100, 100).x - 2.0).toFixed(1)},${(project3dPitch(100, 100).y - 3.1).toFixed(1)} ${project3dPitch(100, 100).x.toFixed(1)},${(project3dPitch(100, 100).y - 2.3).toFixed(1)}" fill="#ef4444" />
        </g>

        <!-- 3D Extruded Left & Right Goal Frames + Cast Ground Shadows + Cross-Hatched Nets -->
        <g>
          <polygon points="${(lg1.x - 2.8).toFixed(1)},${(lg1.y + 0.6).toFixed(1)} ${lg1.x.toFixed(1)},${(lg1.y + 0.2).toFixed(1)} ${lg2.x.toFixed(1)},${(lg2.y + 0.4).toFixed(1)} ${(lg2.x - 3.0).toFixed(1)},${(lg2.y + 0.9).toFixed(1)}" fill="rgba(0,0,0,0.28)" />
          <polygon points="${lg1.x.toFixed(1)},${(lg1.y - 4.4).toFixed(1)} ${(lg1.x - 2.4).toFixed(1)},${(lg1.y - 3.4).toFixed(1)} ${(lg2.x - 2.6).toFixed(1)},${(lg2.y - 3.4).toFixed(1)} ${lg2.x.toFixed(1)},${(lg2.y - 4.4).toFixed(1)}" fill="url(#db3dNet)" stroke="rgba(255,255,255,0.68)" stroke-width="0.28" />
          <polygon points="${lg1.x.toFixed(1)},${lg1.y.toFixed(1)} ${lg1.x.toFixed(1)},${(lg1.y - 4.4).toFixed(1)} ${lg2.x.toFixed(1)},${(lg2.y - 4.4).toFixed(1)} ${lg2.x.toFixed(1)},${lg2.y.toFixed(1)}" fill="url(#db3dNet)" stroke="#ffffff" stroke-width="0.72" />
          <polygon points="${rg1.x.toFixed(1)},${(rg1.y + 0.2).toFixed(1)} ${(rg1.x + 2.8).toFixed(1)},${(rg1.y + 0.6).toFixed(1)} ${(rg2.x + 3.0).toFixed(1)},${(rg2.y + 0.9).toFixed(1)} ${rg2.x.toFixed(1)},${(rg2.y + 0.4).toFixed(1)}" fill="rgba(0,0,0,0.28)" />
          <polygon points="${rg1.x.toFixed(1)},${(rg1.y - 4.4).toFixed(1)} ${(rg1.x + 2.4).toFixed(1)},${(rg1.y - 3.4).toFixed(1)} ${(rg2.x + 2.6).toFixed(1)},${(rg2.y - 3.4).toFixed(1)} ${rg2.x.toFixed(1)},${(rg2.y - 4.4).toFixed(1)}" fill="url(#db3dNet)" stroke="rgba(255,255,255,0.68)" stroke-width="0.28" />
          <polygon points="${rg1.x.toFixed(1)},${rg1.y.toFixed(1)} ${rg1.x.toFixed(1)},${(rg1.y - 4.4).toFixed(1)} ${rg2.x.toFixed(1)},${(rg2.y - 4.4).toFixed(1)} ${rg2.x.toFixed(1)},${rg2.y.toFixed(1)}" fill="url(#db3dNet)" stroke="#ffffff" stroke-width="0.72" />
        </g>

        ${actionOverlay}

        ${!showHtOverlay ? `
        <!-- Live 3D Soccer Ball + Soft Drop Shadow + Pulsing Tactical Radar Ring -->
        <g class="db-pitch-dot-group db-3d-ball-grp" transform="translate(${bPt.x.toFixed(1)},${bPt.y.toFixed(1)})">
          ${isLive ? `<ellipse class="db-3d-ring-pulse" cx="0" cy="0" rx="3.2" ry="1.4" fill="none" stroke="${accent}" stroke-width="0.52" />` : ''}
          <ellipse cx="0" cy="0.25" rx="1.95" ry="0.82" fill="rgba(0,0,0,0.42)" />
          <ellipse cx="0" cy="0" rx="1.55" ry="0.68" fill="${accent}" stroke="#ffffff" stroke-width="0.34" opacity="0.92" />
          <g class="db-3d-ball-bob" transform="translate(0,-2.6)">
            <circle cx="0" cy="0" r="1.7" fill="#ffffff" stroke="#0f172a" stroke-width="0.32" />
            <polygon points="0,-0.82 0.78,-0.25 0.48,0.66 -0.48,0.66 -0.78,-0.25" fill="#0f172a" />
            <circle cx="-0.55" cy="-0.6" r="0.42" fill="#ffffff" opacity="0.75" />
          </g>
        </g>` : ''}
      </svg>
      ${hudPillHtml}
      ${syncBadgeHtml}
      ${htOverlayHtml}
    </div>
  </div>`;
}

function renderLivePitchSvg(detail, match) {
  const isLive = (detail?.state || match.state) === 'in';
  const metaPeriodLow = `${detail?.matchClockMeta?.period || ''} ${detail?.periodId || ''}`.toLowerCase();
  const clockRunning = isLive && Boolean(detail?.matchClockMeta?.running) && !/\b(ht|half[\s_-]*time|halftime)\b/.test(metaPeriodLow);
  const isPost = !clockRunning && Boolean(detail?.completed || (detail?.state || match.state) === 'post');
  const rawClkCheck = `${detail?.clock || ''} ${detail?.statusDetail || ''} ${detail?.periodId || ''} ${detail?.matchClockMeta?.period || ''} ${clockRunning ? '' : (fbState.activeInsights?.statusText || '')}`.toLowerCase();
  const isHt = !isPost && !clockRunning && (/\b(ht|half[\s_-]*time|halftime)\b/.test(rawClkCheck) || Boolean(fbState.activeInsights?.isHt));
  const isPre = !isLive && !isPost && !isHt;
  const id = String(match.id);
  const now = Date.now();
  const realEvents = Array.isArray(detail?.pitchEvents) ? detail.pitchEvents : [];
  const evDisplayMs = (t) => (t === 'goal' || t === 'penalty' ? 10500 : (t === 'corner' ? 8500 : (t === 'red' || t === 'yellow' ? 8500 : 10000)));
  const deltaEvents = (fbState.livePitchTimeline?.get(id) || []).filter((e) => (now - Number(e.ts || 0)) < evDisplayMs(e.type));
  const latestDelta = deltaEvents.length ? deltaEvents[deltaEvents.length - 1] : null;
  const latestReal = realEvents.length ? realEvents[realEvents.length - 1] : null;
  const clockMetaMin = Number.isFinite(Number(detail?.matchClockMeta?.minute)) ? Number(detail.matchClockMeta.minute) : NaN;
  const parsedClkMin = Number.isFinite(clockMetaMin)
    ? clockMetaMin
    : (String(detail?.clock || match?.clock || '').match(/^(\d{1,3})/) ? Number(RegExp.$1) : NaN);
  const evMin = Number.isFinite(Number(latestReal?.minute)) ? Number(latestReal.minute) : NaN;
  let isRealFresh = false;
  if (latestReal && ['goal', 'penalty', 'red', 'yellow', 'corner', 'sub', 'var', 'throw_in', 'free_kick', 'shot_on_target', 'shot_off_target', 'offside'].includes(latestReal.type)) {
    const withinCurrentMin = !isLive || !Number.isFinite(parsedClkMin) || !Number.isFinite(evMin) || evMin >= parsedClkMin;
    if (withinCurrentMin) {
      const seenKey = `${id}:${latestReal.type}:${latestReal.clock || latestReal.minute || ''}:${latestReal.side || ''}:${latestReal.team || ''}:${latestReal.player || ''}`;
      if (!fbState.seenPitchEventTs.has(seenKey)) {
        fbState.seenPitchEventTs.set(seenKey, now);
        if (fbState.seenPitchEventTs.size > 160) {
          const oldest = fbState.seenPitchEventTs.keys().next().value;
          if (oldest) fbState.seenPitchEventTs.delete(oldest);
        }
      }
      const firstSeenAt = fbState.seenPitchEventTs.get(seenKey) || now;
      isRealFresh = (now - firstSeenAt) < evDisplayMs(latestReal.type);
    }
  }
  const activeEv = latestDelta || (isRealFresh ? latestReal : null);

  const stats = Array.isArray(detail?.stats) ? detail.stats : [];
  const findStat = (k) => stats.find((x) => x.labelKey === k) || null;
  const poss = findStat('possession');
  const hPoss = poss ? Math.max(20, Math.min(80, Number(poss.homeNum) || 50)) : 50;
  const aPoss = poss ? Math.max(20, Math.min(80, Number(poss.awayNum) || 50)) : 50;
  const mom = detail?.momentum || null;
  // Weighted live flow cycle so the pitch stays smoothly animated between poll updates (no frozen ball!)
  const cycleTick = Math.floor(now / 6500);
  const rawMomPhase = (!activeEv && isLive && mom?.phase) ? mom.phase : null;
  const possTotal = Math.max(1, hPoss + aPoss);
  const waveSide = mom?.side
    ? mom.side
    : (((cycleTick * 37) % 100) < Math.round((hPoss / possTotal) * 100) ? 'home' : 'away');
  const momPhase = (!activeEv && isLive)
    ? (rawMomPhase && rawMomPhase !== 'possession' ? rawMomPhase : (['possession', 'attack', 'possession', 'dangerous_attack'][cycleTick % 4]))
    : null;
  const isHomeLead = activeEv?.side
    ? activeEv.side === 'home'
    : (mom?.side ? mom.side === 'home' : waveSide === 'home');
  const evUi = {
    en: { goal: 'GOAL!', pen: 'Penalty', red: 'Red Card', yellow: 'Yellow Card', sub: 'Substitution', var: 'VAR Check', throwIn: 'Throw-In', freeKick: 'Free Kick', goalKick: 'Goal Kick', sot: 'Shot on Target', soff: 'Shot off Target', offside: 'Offside', danger: 'Dangerous Attack', attack: 'Attack', poss: 'In Possession', ft: 'Full Time' },
    ckb: { goal: 'گۆڵ!', pen: 'پێناڵتی', red: 'کارتی سوور', yellow: 'کارتی زەرد', sub: 'گۆڕینەوە', var: 'پشکنینی ڤار', throwIn: 'هاویشتنی دەرەوە', freeKick: 'لێدانی ڕاستەوخۆ', goalKick: 'لێدانی گۆڵ', sot: 'شوت بۆ سەر گۆڵ', soff: 'شوت دەرەوەی گۆڵ', offside: 'ئۆفساید', danger: 'هێرشی مەترسیدار', attack: 'هێرش', poss: 'تۆپ لە دەستی', ft: 'کۆتایی یاری' },
    kmr: { goal: 'گۆڵ!', pen: 'پێناڵتی', red: 'کارتا سور', yellow: 'کارتا زەر', sub: 'گوهۆڕین', var: 'پشکنینا ڤار', throwIn: 'ئاڤێتنا ژ دەرڤە', freeKick: 'لێدانا ئازاد', goalKick: 'لێدانا گۆڵێ', sot: 'شوت بۆ سەر گۆڵێ', soff: 'شوت دەرڤەی گۆڵێ', offside: 'ئۆفساید', danger: 'هێرشا مەترسیدار', attack: 'هێرش', poss: 'تۆپ ل دەستێ', ft: 'دوماهیا یاریێ' },
    ar: { goal: 'هدف!', pen: 'ركلة جزاء', red: 'بطاقة حمراء', yellow: 'بطاقة صفراء', sub: 'تبديل', var: 'فحص VAR', throwIn: 'رمية تماس', freeKick: 'ركلة حرة', goalKick: 'ركلة مرمى', sot: 'تسديدة على المرمى', soff: 'تسديدة خارج المرمى', offside: 'تسلل', danger: 'هجمة خطيرة', attack: 'هجمة', poss: 'الاستحواذ', ft: 'نهاية المباراة' }
  }[currentLang] || { goal: 'GOAL!', pen: 'Penalty', red: 'Red Card', yellow: 'Yellow Card', sub: 'Substitution', var: 'VAR Check', throwIn: 'Throw-In', freeKick: 'Free Kick', goalKick: 'Goal Kick', sot: 'Shot on Target', soff: 'Shot off Target', offside: 'Offside', danger: 'Dangerous Attack', attack: 'Attack', poss: 'In Possession', ft: 'Full Time' };
  const activeSideTeam = isHomeLead ? match.home : match.away;
  const rawTeamName = activeEv?.team || (isHomeLead ? match.home.name : match.away.name);
  const activeTeamName = translateTeamName(rawTeamName, currentLang);
  const minBadge = normalizePitchMinuteBadge(activeEv?.clock || formatDetailClockText(detail, match));

  // Dedicated 3D scenes for Corner Kick, Goal & Penalty inside unified stadium stage (auto-clears cleanly!)
  if (activeEv?.type === 'corner') {
    return renderCorner3dSceneSvg(activeEv.side || (isHomeLead ? 'home' : 'away'), rawTeamName, minBadge, activeSideTeam);
  }
  if (activeEv?.type === 'goal') {
    return renderGoal3dSceneSvg('goal', evUi.goal, activeEv.player || '', minBadge, '#22c55e', activeSideTeam, rawTeamName);
  }
  if (activeEv?.type === 'penalty') {
    return renderGoal3dSceneSvg('penalty', evUi.pen, activeEv.player || '', minBadge, '#eab308', activeSideTeam, rawTeamName);
  }

  // Top-down realistic mowed striped pitch (smooth AiScore / 365Scores motion!)
  const hasAwayShade = isLive && !isHomeLead;
  const hasHomeShade = isLive && isHomeLead;
  const laneOffset = ((cycleTick % 3) - 1) * 5.2;
  const livePosX = momPhase === 'dangerous_attack'
    ? (isHomeLead ? 76 : 24)
    : (momPhase === 'attack' ? (isHomeLead ? 64 : 36) : (isHomeLead ? 53 : 47));
  const livePosY = Math.max(16, Math.min(42, (momPhase === 'dangerous_attack' ? 27 : 29) + laneOffset));
  const dotX = activeEv ? Math.max(7, Math.min(93, Number(activeEv.x || 50))) : (isLive ? livePosX : 50);
  const dotY = activeEv ? Math.max(9, Math.min(50, (Number(activeEv.y || 50) * 0.58))) : livePosY;
  const moverCls = !activeEv && isLive
    ? (momPhase === 'dangerous_attack'
        ? (isHomeLead ? 'is-danger-home' : 'is-danger-away')
        : (momPhase === 'attack'
            ? (isHomeLead ? 'is-attack-home' : 'is-attack-away')
            : (isHomeLead ? 'is-poss-home' : 'is-poss-away')))
    : '';
  const dotCol = activeEv?.type === 'red' ? '#ef4444'
    : (activeEv?.type === 'yellow' ? '#eab308'
    : (activeEv?.type === 'sub' ? '#06b6d4'
    : (activeEv?.type === 'var' ? '#8b5cf6'
    : (activeEv?.type === 'shot_on_target' ? '#22c55e'
    : (activeEv?.type === 'shot_off_target' ? '#f59e0b'
    : (activeEv?.type === 'offside' ? '#f97316'
    : (momPhase === 'dangerous_attack' ? '#ef4444'
    : (momPhase === 'attack' ? '#f59e0b' : '#ef4444'))))))));

  const titleLabel = activeEv?.type === 'red' ? evUi.red
    : (activeEv?.type === 'yellow' ? evUi.yellow
    : (activeEv?.type === 'sub' ? evUi.sub
    : (activeEv?.type === 'var' ? evUi.var
    : (activeEv?.type === 'throw_in' ? evUi.throwIn
    : (activeEv?.type === 'free_kick' ? evUi.freeKick
    : (activeEv?.type === 'goal_kick' ? evUi.goalKick
    : (activeEv?.type === 'shot_on_target' ? evUi.sot
    : (activeEv?.type === 'shot_off_target' ? evUi.soff
    : (activeEv?.type === 'offside' ? evUi.offside
    : (isLive
      ? (momPhase === 'dangerous_attack' ? evUi.danger : (momPhase === 'attack' ? evUi.attack : evUi.poss))
      : (isPost ? evUi.ft : '')))))))))));

  const subLabel = activeEv?.player || activeTeamName;
  const showCardBadge = Boolean(activeEv && ['red', 'yellow', 'sub', 'var', 'throw_in', 'free_kick', 'goal_kick', 'shot_on_target', 'shot_off_target', 'offside'].includes(activeEv.type));
  // Smart text placement: NEVER clip text near screen edges or center circle on mobile zoom!
  const placeTextRight = dotX < 50;
  const txtX = placeTextRight ? Math.min(60, Math.max(18, dotX + 6.5)) : Math.max(40, Math.min(82, dotX - 6.5));
  const txtAnchor = placeTextRight ? 'start' : 'end';
  const barX = placeTextRight ? txtX - 1.5 : txtX + 0.9;
  const cardX = Math.max(4, Math.min(65, dotX - 15.5));
  const cardY = dotY > 36 ? dotY - 14.5 : dotY + 4;

  const extraOverlay = (() => {
    if (activeEv?.type === 'goal_kick') {
      const startX = isHomeLead ? 8.5 : 91.5;
      const endX = isHomeLead ? 46 : 54;
      const ctrlX = isHomeLead ? 27 : 73;
      return `<g class="db-goalkick-grp">
        <path d="M ${startX} 29 Q ${ctrlX} 12 ${endX} 27" fill="none" stroke="rgba(255,255,255,0.92)" stroke-width="0.65" stroke-dasharray="2.1,1.4" stroke-linecap="round" class="db-goalkick-arc" />
        <circle cx="${startX}" cy="29" r="3.4" fill="rgba(255,255,255,0.16)" stroke="rgba(255,255,255,0.72)" stroke-width="0.4" />
        <circle cx="${endX}" cy="27" r="1.4" fill="#ffffff" stroke="rgba(15,23,42,0.5)" stroke-width="0.35" />
      </g>`;
    }
    if (activeEv?.type === 'throw_in') {
      return `<path d="M ${dotX} 54 L ${Math.max(4, dotX - 12)} 42 A 16 16 0 0 1 ${Math.min(96, dotX + 12)} 42 Z" fill="rgba(15,23,20,0.36)" stroke="rgba(255,255,255,0.68)" stroke-width="0.38" />`;
    }
    if (activeEv?.type === 'free_kick') {
      return `<g>
        <circle cx="${dotX}" cy="${dotY}" r="5.8" fill="rgba(15,23,20,0.28)" stroke="rgba(255,255,255,0.75)" stroke-width="0.42" stroke-dasharray="1.4,1" />
        <path d="M ${dotX} ${dotY} Q ${(dotX + (isHomeLead ? 88 : 12)) / 2} ${Math.max(8, dotY - 12)} ${isHomeLead ? 92 : 8} 29" fill="none" stroke="rgba(255,255,255,0.8)" stroke-width="0.55" stroke-dasharray="1.8,1.3" class="db-arc-dash" />
      </g>`;
    }
    if (activeEv?.type === 'shot_on_target' || activeEv?.type === 'shot_off_target') {
      const targetX = isHomeLead ? 96.5 : 3.5;
      const targetY = activeEv.type === 'shot_on_target' ? 29 : (dotY > 29 ? 16 : 42);
      return `<line x1="${dotX}" y1="${dotY}" x2="${targetX}" y2="${targetY}" stroke="${dotCol}" stroke-width="0.7" stroke-dasharray="1.7,1.1" stroke-linecap="round" opacity="0.95" class="db-arc-dash" />`;
    }
    if (activeEv?.type === 'offside') {
      return `<line x1="${dotX}" y1="2" x2="${dotX}" y2="56" stroke="#f97316" stroke-width="0.6" stroke-dasharray="1.8,1.2" opacity="0.88" />`;
    }
    if (!activeEv && isLive && momPhase === 'dangerous_attack') {
      const passStartX = isHomeLead ? Math.max(46, dotX - 22) : Math.min(54, dotX + 22);
      const passCtrlY = dotY < 29 ? dotY + 9 : dotY - 9;
      if (isHomeLead) {
        return `<g class="db-danger-zone">
          <defs>
            <linearGradient id="dbDangerGradR" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#ef4444" stop-opacity="0.08" />
              <stop offset="65%" stop-color="#ef4444" stop-opacity="0.34" />
              <stop offset="100%" stop-color="#dc2626" stop-opacity="0.58" />
            </linearGradient>
          </defs>
          <path d="M ${dotX} 12 L 96.5 14 L 96.5 44 L ${dotX} 46 Z" fill="url(#dbDangerGradR)" />
          <path d="M ${passStartX} ${dotY + 2} Q ${(passStartX + dotX) / 2} ${passCtrlY} ${dotX} ${dotY}" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="0.55" stroke-dasharray="1.7,1.2" class="db-arc-dash" />
          <polyline class="db-chev-r1" points="82,21 86,29 82,37" fill="none" stroke="#ff3b30" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
          <polyline class="db-chev-r2" points="86.5,20 90.8,29 86.5,38" fill="none" stroke="#ff3b30" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" />
          <polyline class="db-chev-r3" points="91,19 95.5,29 91,39" fill="none" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" />
        </g>`;
      }
      return `<g class="db-danger-zone">
        <defs>
          <linearGradient id="dbDangerGradL" x1="1" y1="0" x2="0" y2="0">
            <stop offset="0%" stop-color="#ef4444" stop-opacity="0.08" />
            <stop offset="65%" stop-color="#ef4444" stop-opacity="0.34" />
            <stop offset="100%" stop-color="#dc2626" stop-opacity="0.58" />
          </linearGradient>
        </defs>
        <path d="M ${dotX} 12 L 3.5 14 L 3.5 44 L ${dotX} 46 Z" fill="url(#dbDangerGradL)" />
        <path d="M ${passStartX} ${dotY + 2} Q ${(passStartX + dotX) / 2} ${passCtrlY} ${dotX} ${dotY}" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="0.55" stroke-dasharray="1.7,1.2" class="db-arc-dash" />
        <polyline class="db-chev-l1" points="18,21 14,29 18,37" fill="none" stroke="#ff3b30" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round" />
        <polyline class="db-chev-l2" points="13.5,20 9.2,29 13.5,38" fill="none" stroke="#ff3b30" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" />
        <polyline class="db-chev-l3" points="9,19 4.5,29 9,39" fill="none" stroke="#ffffff" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" opacity="0.92" />
      </g>`;
    }
    if (!activeEv && isLive && momPhase === 'attack') {
      const tipX = isHomeLead ? Math.min(86, dotX + 14) : Math.max(14, dotX - 14);
      const wingX = isHomeLead ? tipX - 3.6 : tipX + 3.6;
      const tailX = isHomeLead ? Math.max(36, dotX - 14) : Math.min(64, dotX + 14);
      return `<g opacity="0.94">
        <path d="M ${tailX} ${dotY + 3} Q ${(tailX + dotX) / 2} ${dotY - 6} ${dotX} ${dotY}" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="0.48" stroke-dasharray="1.5,1.2" class="db-arc-dash" />
        <line x1="${dotX}" y1="${dotY}" x2="${tipX}" y2="${dotY}" stroke="#ffffff" stroke-width="0.72" stroke-dasharray="1.7,1.1" class="db-arc-dash" />
        <polyline points="${wingX},${dotY - 2.6} ${tipX},${dotY} ${wingX},${dotY + 2.6}" fill="none" stroke="#ffffff" stroke-width="0.75" stroke-linecap="round" stroke-linejoin="round" />
      </g>`;
    }
    if (!activeEv && isLive) {
      const passFromX = isHomeLead ? Math.max(18, dotX - 16) : Math.min(82, dotX + 16);
      return `<path d="M ${passFromX} ${dotY + 4} Q ${(passFromX + dotX) / 2} ${dotY - 4} ${dotX} ${dotY}" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="0.45" stroke-dasharray="1.4,1.3" class="db-arc-dash" />`;
    }
    return '';
  })();

  // DraggonBet sleek borderless floating label for Possession / Attack / Dangerous Attack (no clunky dark box!)
  const eventLabelHtml = showCardBadge
    ? `<g transform="translate(${cardX.toFixed(1)},${cardY.toFixed(1)})">
        <rect x="0" y="0" width="31" height="10.6" rx="1.7" fill="rgba(10,16,22,0.88)" stroke="rgba(255,255,255,0.16)" stroke-width="0.25" />
        ${activeEv.type === 'red' ? `<rect x="2.1" y="2.4" width="3.4" height="5.2" rx="0.45" fill="#ef4444" transform="rotate(-10 3.8 5)" />` : ''}
        ${activeEv.type === 'yellow' ? `<rect x="2.1" y="2.4" width="3.4" height="5.2" rx="0.45" fill="#facc15" transform="rotate(-10 3.8 5)" />` : ''}
        ${activeEv.type === 'sub' ? `<text x="2" y="6.8" fill="#22c55e" font-size="4.4" font-weight="900">↑</text><text x="4.4" y="6.8" fill="#ef4444" font-size="4.4" font-weight="900">↓</text>` : ''}
        <text x="${['red', 'yellow', 'sub'].includes(activeEv.type) ? '7.2' : '2.2'}" y="4.3" fill="#ffffff" font-size="2.75" font-weight="800" font-family="system-ui,-apple-system,sans-serif">${escapeHtml(titleLabel)}</text>
        <text x="${['red', 'yellow', 'sub'].includes(activeEv.type) ? '7.2' : '2.2'}" y="8" fill="rgba(255,255,255,0.78)" font-size="2.15" font-weight="600" font-family="system-ui,-apple-system,sans-serif">${escapeHtml(String(subLabel || '').slice(0, 18))}</text>
        ${minBadge ? `<rect x="23" y="1.9" width="6.2" height="6.6" rx="1.1" fill="${dotCol}" />
        <text x="26.1" y="6.2" text-anchor="middle" fill="#ffffff" font-size="2.4" font-weight="900" font-family="system-ui,-apple-system,sans-serif">${escapeHtml(minBadge)}</text>` : ''}
      </g>`
    : (titleLabel
        ? `<g>
            <rect x="${barX.toFixed(1)}" y="${(dotY - 4.1).toFixed(1)}" width="0.72" height="7.9" fill="${dotCol}" rx="0.36" />
            <text x="${txtX.toFixed(1)}" y="${(dotY - 0.8).toFixed(1)}" text-anchor="${txtAnchor}" fill="#ffffff" font-size="3.1" font-weight="900" font-family="system-ui,-apple-system,sans-serif" class="db-pitch-text-shadow">${escapeHtml(titleLabel)}</text>
            <text x="${txtX.toFixed(1)}" y="${(dotY + 3.0).toFixed(1)}" text-anchor="${txtAnchor}" fill="rgba(255,255,255,0.92)" font-size="2.45" font-weight="700" font-family="system-ui,-apple-system,sans-serif" class="db-pitch-sub-shadow">${escapeHtml(String(subLabel || '').slice(0, 24))}</text>
          </g>`
        : '');

  const showHtOverlay = isHt || isPost || (isPre && Boolean(fbState.activeInsights));
  const htOverlayHtml = showHtOverlay ? renderHtInsightsOverlayHtml(detail, match, isHt, isPost) : '';
  return renderLivePitch3dStadium(match, detail, {
    isLive, isPost, isHomeLead, activeEv, momPhase, dotX, dotY, dotCol,
    titleLabel, subLabel, evUi, minBadge, showHtOverlay, htOverlayHtml
  });
}

function renderRingGaugeSvg(label, hv, av, suffix = '') {
  const h = Number(hv) || 0;
  const a = Number(av) || 0;
  const tot = h + a;
  const pct = tot > 0 ? Math.round((h / tot) * 100) : 50;
  const r = 20;
  const circ = 2 * Math.PI * r;
  const hDash = (pct / 100) * circ;
  return `<div class="db-ring-item">
    <div class="db-ring-lbl">${escapeHtml(label)}</div>
    <div class="db-ring-row">
      <span class="db-ring-num home mono">${h}${escapeHtml(suffix)}</span>
      <svg viewBox="0 0 52 52" class="db-ring-svg" aria-hidden="true">
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="#e53935" stroke-width="5"></circle>
        <circle cx="26" cy="26" r="${r}" fill="none" stroke="#22c55e" stroke-width="5" stroke-dasharray="${hDash.toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 26 26)"></circle>
      </svg>
      <span class="db-ring-num away mono">${a}${escapeHtml(suffix)}</span>
    </div>
  </div>`;
}

function renderLiveTrackerBlock(match, d, isLive, autoLock) {
  const idStr = String(match.id);
  const nowTs = Date.now();
  const hasStats = Array.isArray(d?.stats) && d.stats.length > 0;
  const hasPitchEvents = Array.isArray(d?.pitchEvents) && d.pitchEvents.length > 0;
  const hasDeltaEvents = (fbState.livePitchTimeline?.get(idStr) || []).some((e) => (nowTs - Number(e.ts || 0)) < 26000);
  const hasKeyEvents = Array.isArray(d?.keyEvents) && d.keyEvents.length > 0;
  const hasLineups = Boolean(d?.lineups?.home?.starters?.length || d?.lineups?.away?.starters?.length);
  const hasMomentum = Boolean(d?.momentum && d.momentum.phase);
  const isPost = Boolean(d?.completed || (d?.state || match.state) === 'post');
  const rawClk = `${d?.clock || ''} ${d?.statusDetail || ''} ${d?.periodId || ''} ${d?.matchClockMeta?.period || ''}`.toLowerCase();
  const isHt = !isPost && /\b(ht|half[\s_-]*time|halftime)\b/.test(rawClk);
  const hasRealLiveData = hasStats || hasPitchEvents || hasDeltaEvents || hasKeyEvents || hasMomentum || Boolean(d?.sfEventId);

  // Keep 3D Stadium Tracker active for EVERY live football match (synced with odds clock/score/events!)
  // Only fall back to lineups when a finished/pre-match has lineups and zero live action.
  let tab = fbState.trackerTab || 'pitch';
  if (d && !isLive && !isHt && !isPost && !autoLock && !hasRealLiveData && tab === 'pitch' && hasLineups) {
    tab = 'lineups';
  }
  const trUi = {
    en: { susp: 'Market Suspended', inProg: 'In Progress', ko: 'Kickoff', today: 'Today', stats: 'STATISTICS', poss: 'Possession%', shots: 'Shots', sot: 'On Target', noStats: 'Live stats appear as soon as the match broadcasts telemetry.', noEvs: 'Waiting for live match incidents.', noLu: 'Lineups not published yet.' },
    ckb: { susp: 'مارکێت ڕاگیراوە', inProg: 'لە یاریدایە', ko: 'دەستپێک', today: 'ئەمڕۆ', stats: 'ئامارەکان', poss: 'کۆنترۆڵ٪', shots: 'شوت', sot: 'بۆ سەر گۆڵ', noStats: 'ئامارەکان دەردەکەون کاتێک یاری دەستپێدەکات.', noEvs: 'چاوەڕێی ڕووداوەکانی یاریین.', noLu: 'پێکهاتە هێشتا بڵاونەکراوەتەوە.' },
    kmr: { susp: 'مارکێت ڕاوەستیایە', inProg: 'ل یاریێ دایە', ko: 'دەستپێک', today: 'ئەڤرۆ', stats: 'ئامار', poss: 'کۆنترۆڵ٪', shots: 'شوت', sot: 'بۆ سەر گۆڵێ', noStats: 'ئامار دێ دیاربن دەمێ یاری دەستپێدکەت.', noEvs: 'چاڤەرێی ڕوودانێن یاریێینە.', noLu: 'پێکهاتە هێشتا نەهاتیە بەلاڤکرن.' },
    ar: { susp: 'السوق موقوف', inProg: 'جارية الآن', ko: 'بداية المباراة', today: 'اليوم', stats: 'الإحصائيات', poss: 'الاستحواذ٪', shots: 'التسديدات', sot: 'على المرمى', noStats: 'ستظهر الإحصائيات فور توفر بث المباراة.', noEvs: 'بانتظار أحداث المباراة المباشرة.', noLu: 'لم يتم نشر التشكيلات بعد.' }
  }[currentLang] || { susp: 'Market Suspended', inProg: 'In Progress', ko: 'Kickoff', today: 'Today', stats: 'STATISTICS', poss: 'Possession%', shots: 'Shots', sot: 'On Target', noStats: 'Live stats appear as soon as the match broadcasts telemetry.', noEvs: 'Waiting for live match incidents.', noLu: 'Lineups not published yet.' };
  const periodBarTxt = autoLock
    ? `🔒 ${trUi.susp} — ${autoLock.reason}`
    : (isLive ? (d?.statusDetail || d?.clock || trUi.inProg) : `${trUi.ko} ${formatShortMatchDate(match.date) || trUi.today}`);

  let panelHtml = '';
  if (tab === 'pitch') {
    panelHtml = renderLivePitchSvg(d, match);
  } else if (tab === 'stats') {
    const stats = Array.isArray(d?.stats) ? d.stats : [];
    const findS = (k) => stats.find((x) => x.labelKey === k) || { homeNum: 0, awayNum: 0, suffix: '' };
    const poss = findS('possession');
    const shots = findS('shots');
    const sot = findS('shotsOnTarget');
    const cor = findS('corners');
    const yel = findS('yellowCards');
    const red = findS('redCards');
    const hasStats = stats.length > 0;
    panelHtml = hasStats ? `<div class="db-stats-panel">
      <div class="db-stats-title">${escapeHtml(trUi.stats)}</div>
      <div class="db-rings-grid" dir="ltr">
        ${renderRingGaugeSvg(trUi.poss, poss.homeNum || 50, poss.awayNum || 50, '')}
        ${renderRingGaugeSvg(trUi.shots, shots.homeNum, shots.awayNum, '')}
        ${renderRingGaugeSvg(trUi.sot, sot.homeNum, sot.awayNum, '')}
      </div>
      <div class="db-card-cor-row" dir="ltr">
        <div class="db-cc-grp"><span class="mono">${red.homeNum}</span><span class="db-card-ico red"></span><span class="mono">${red.awayNum}</span></div>
        <div class="db-cc-grp"><span class="mono">${yel.homeNum}</span><span class="db-card-ico yellow"></span><span class="mono">${yel.awayNum}</span></div>
        <div class="db-cc-grp"><span class="mono">${cor.homeNum}</span><span class="db-cor-ico">⚑</span><span class="mono">${cor.awayNum}</span></div>
      </div>
    </div>` : `<div class="db-tracker-empty">${escapeHtml(trUi.noStats)}</div>`;
  } else if (tab === 'events') {
    const evs = Array.isArray(d?.keyEvents) && d.keyEvents.length ? d.keyEvents : (d?.pitchEvents || []);
    panelHtml = evs.length
      ? `<div class="db-events-list">${evs.slice(-10).reverse().map((e) => `<div class="db-ev-row"><span class="db-ev-clk mono">${escapeHtml(e.clock || '')}</span><span class="db-ev-txt">${escapeHtml(e.text || e.label || e.type || '')}</span></div>`).join('')}</div>`
      : `<div class="db-tracker-empty">${escapeHtml(trUi.noEvs)}</div>`;
  } else if (tab === 'lineups') {
    const lh = d?.lineups?.home?.starters || [];
    const la = d?.lineups?.away?.starters || [];
    panelHtml = (lh.length || la.length)
      ? `<div class="db-lineups-grid" dir="ltr">
          <div><div class="db-lu-head" dir="auto">${escapeHtml(translateTeamName(match.home.shortName || match.home.name, currentLang))} ${escapeHtml(d.lineups.home.formation || '')}</div>${lh.slice(0, 11).map((p) => `<div class="db-lu-row"><span class="mono">${escapeHtml(p.jersey)}</span> ${escapeHtml(p.name)}</div>`).join('')}</div>
          <div><div class="db-lu-head" dir="auto">${escapeHtml(translateTeamName(match.away.shortName || match.away.name, currentLang))} ${escapeHtml(d.lineups.away.formation || '')}</div>${la.slice(0, 11).map((p) => `<div class="db-lu-row"><span class="mono">${escapeHtml(p.jersey)}</span> ${escapeHtml(p.name)}</div>`).join('')}</div>
        </div>`
      : `<div class="db-tracker-empty">${escapeHtml(trUi.noLu)}</div>`;
  }

  return `<div class="db-tracker-wrap">
    ${autoLock ? `<button type="button" class="db-period-bar is-locked" data-fb-ttab="${tab === 'hide' ? 'pitch' : 'hide'}">
      <span>🔒 ${escapeHtml(autoLock.reason)}</span>
      <span aria-hidden="true">${tab === 'hide' ? '▾' : '▴'}</span>
    </button>` : ''}
    ${tab === 'hide' ? '' : panelHtml}
    <div class="db-tracker-icons">
      <button type="button" class="db-tico-btn ${tab === 'pitch' ? 'active' : ''}" data-fb-ttab="pitch" aria-label="Live Pitch">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="12" y1="5" x2="12" y2="19"></line><circle cx="12" cy="12" r="2.8"></circle></svg>
      </button>
      <button type="button" class="db-tico-btn ${tab === 'stats' ? 'active' : ''}" data-fb-ttab="stats" aria-label="Live Statistics">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><line x1="6" y1="19" x2="6" y2="12"></line><line x1="12" y1="19" x2="12" y2="6"></line><line x1="18" y1="19" x2="18" y2="9"></line></svg>
      </button>
      <button type="button" class="db-tico-btn ${tab === 'events' ? 'active' : ''}" data-fb-ttab="events" aria-label="Events Timeline">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9"></circle><polyline points="12 7 12 12 15 14"></polyline></svg>
      </button>
      <button type="button" class="db-tico-btn ${tab === 'lineups' ? 'active' : ''}" data-fb-ttab="lineups" aria-label="Lineups">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M16 4l4 3-2 4-2-1v10H8V10l-2 1-2-4 4-3a4 4 0 0 0 8 0z"></path></svg>
      </button>
      <button type="button" class="db-tico-btn ${tab === 'hide' ? 'active' : ''}" data-fb-ttab="${tab === 'hide' ? 'pitch' : 'hide'}" aria-label="Toggle Tracker">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9"><polyline points="6 9 12 15 18 9"></polyline></svg>
      </button>
    </div>
  </div>`;
}

function syncDetailModalSelectionUi() {
  const bodyEl = document.getElementById('fb-detail-body');
  const match = fbState.activeMatch;
  if (!bodyEl || !match) return;
  bodyEl.querySelectorAll('[data-fb-mpick]').forEach((btn) => {
    const [market, pick] = String(btn.dataset.fbMpick || '').split('|');
    const sel = isSlipSelected(match.id, market, pick);
    btn.classList.toggle('selected', sel);
  });
  const listWrap = bodyEl.querySelector('.db-detail-list');
  if (!listWrap) return;
  const matchLegs = fbState.slip.filter((s) => String(s.matchId) === String(match.id));
  const existingBar = bodyEl.querySelector('#db-detail-builder-bar');
  const bbDetTxt = {
    en: { bb: 'Bet Builder', slip: 'Betslip →' },
    ckb: { bb: 'بێت بیڵدەر', slip: 'پسوولە ←' },
    kmr: { bb: 'بێت بیڵدەر', slip: 'پسوولە ←' },
    ar: { bb: 'بناء الرهان', slip: 'قسيمة الرهان ←' }
  }[currentLang] || { bb: 'Bet Builder', slip: 'Betslip →' };
  if (!matchLegs.length) {
    if (existingBar) existingBar.remove();
    return;
  }
  const barInner = `<div><strong>${escapeHtml(bbDetTxt.bb)} (${matchLegs.length})</strong> • <span class="mono" dir="ltr">${evaluateBetBuilderOdds(matchLegs, fbState.settings, () => match).toFixed(2)}x</span></div>
    <button type="button" class="db-go-slip-btn" id="btn-fb-goto-slip">${escapeHtml(bbDetTxt.slip)}</button>`;
  if (existingBar) {
    existingBar.innerHTML = barInner;
  } else {
    const barEl = document.createElement('div');
    barEl.className = 'db-builder-bar';
    barEl.id = 'db-detail-builder-bar';
    barEl.innerHTML = barInner;
    listWrap.prepend(barEl);
  }
  bodyEl.querySelector('#btn-fb-goto-slip')?.addEventListener('click', () => {
    stopFootballLiveModalPolling();
    document.getElementById('fb-match-detail-modal')?.classList.add('hidden');
    openSbBetslipModal();
  });
}

function getDetailVisibleGroups(match, d) {
  const allGroups = buildSportsbookMarkets(match, d, fbState.settings);
  const candidateCats = [
    { key: 'all', label: sbMarketCatLabel('all', 'All') },
    { key: 'main', label: sbMarketCatLabel('main', 'Main') },
    { key: 'goals', label: sbMarketCatLabel('goals', 'Goals') },
    { key: 'handicap', label: sbMarketCatLabel('handicap', 'Handicap') },
    { key: 'corners', label: sbMarketCatLabel('corners', 'Corners') },
    { key: 'cards', label: sbMarketCatLabel('cards', 'Cards') },
    { key: 'shots', label: sbMarketCatLabel('shots', 'Shots') },
    { key: 'half', label: sbMarketCatLabel('half', '1st / 2nd Half') },
    { key: 'specials', label: sbMarketCatLabel('specials', 'Specials') }
  ];
  const catTabs = candidateCats.filter((c) => {
    if (c.key === 'all') return true;
    if (c.key === 'main') return allGroups.some((g) => g.category === 'main' || ['1X2', 'GOALS_OU', 'DOUBLE_CHANCE', 'BTTS', 'DRAW_NO_BET'].includes(g.marketKey));
    return allGroups.some((g) => g.category === c.key);
  });
  if (!catTabs.some((c) => c.key === fbState.marketCat)) fbState.marketCat = 'all';
  const mq = String(fbState.marketSearch || '').trim().toLowerCase();
  const visGroups = allGroups.filter((g) => {
    const catOk = fbState.marketCat === 'all'
      || g.category === fbState.marketCat
      || (fbState.marketCat === 'main' && ['1X2', 'GOALS_OU', 'DOUBLE_CHANCE', 'BTTS', 'DRAW_NO_BET'].includes(g.marketKey));
    if (!catOk) return false;
    if (!mq) return true;
    const locTitle = String(humanMarketTitle(g.marketKey, g.title) || g.title || '').toLowerCase();
    return locTitle.includes(mq) || String(g.title || '').toLowerCase().includes(mq) || String(g.marketKey || '').toLowerCase().includes(mq);
  });
  const sig = `${match.id}#${fbState.marketCat}#${mq}#${visGroups.map((g) => `${g.marketKey}:${g.options.map((o) => o.pick).join(',')}`).join('|')}`;
  return { allGroups, catTabs, visGroups, sig };
}

function patchFootballLiveModalInPlace() {
  const bodyEl = document.getElementById('fb-detail-body');
  const match = fbState.activeMatch;
  const d = fbState.activeDetail;
  if (!bodyEl || !match || !d) return false;
  if (!bodyEl.querySelector('.db-detail-list') || !bodyEl.querySelector('.db-mkt-card')) return false;

  const { visGroups, sig } = getDetailVisibleGroups(match, d);
  if (!fbState._detailRenderSig || fbState._detailRenderSig !== sig) return false;

  const oddsFmt = fbState.settings?.odds_format || 'decimal';
  const isLive = (d?.state || match.state) === 'in';
  const rawAutoLock = getMatchAutoLock(match.id);
  const feedSyncReason = (isLive && !isDemoSportsbookMode() && (d?.feedLagSuspended || match?.feedLagSuspended)) ? 'SYNCING' : '';
  const isLocked = fbState.manualLockedMatches.has(String(match.id)) || Boolean(rawAutoLock || feedSyncReason);
  const canBetDetail = !isLocked && (d?.state || match.state) !== 'post';

  // 1. Update live clock & score in-place
  const hScore = d?.home?.score ?? match.home.score;
  const aScore = d?.away?.score ?? match.away.score;
  const clkTxt = formatDetailClockText(d, match);
  const clkEl = document.getElementById('db-live-clock-val');
  if (clkEl) clkEl.textContent = clkTxt;
  const clk3d = document.getElementById('db-3d-clock-val');
  if (clk3d) clk3d.textContent = clkTxt;
  const scoreEl = bodyEl.querySelector('.db-detail-score');
  if (scoreEl && isLive) scoreEl.textContent = `${hScore !== null ? hScore : 0} : ${aScore !== null ? aScore : 0}`;

  // 2. Patch 3D tracker slot ONLY if present and not interacting
  if ((match.sport || 'football') === 'football') {
    const trackerWrap = bodyEl.querySelector('.db-tracker-wrap');
    if (trackerWrap && Date.now() >= (fbState._detailTouchBusyUntil || 0)) {
      const nextHtml = renderLiveTrackerBlock(match, d, isLive, rawAutoLock || (feedSyncReason ? { reason: feedSyncReason } : null));
      const tmp = document.createElement('div');
      tmp.innerHTML = nextHtml;
      const nextTracker = tmp.firstElementChild;
      if (nextTracker && nextTracker.innerHTML !== trackerWrap.innerHTML) {
        trackerWrap.innerHTML = nextTracker.innerHTML;
        trackerWrap.querySelectorAll('[data-ht-slide]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            e.stopPropagation();
            fbState.htSlideIdx = Number(btn.dataset.htSlide) || 0;
            fbState.htSlideManual = true;
            renderFootballLiveModal();
          });
        });
        trackerWrap.querySelectorAll('[data-fb-ttab]').forEach((btn) => {
          btn.addEventListener('click', () => {
            fbState.trackerTab = btn.dataset.fbTtab || 'pitch';
            renderFootballLiveModal();
          });
        });
      }
    }
  }

  // 3. Patch every odd button in-place WITHOUT touching <details> open/closed state!
  const optMap = new Map();
  for (const g of visGroups) {
    for (const opt of g.options) {
      optMap.set(`${g.marketKey}|${opt.pick}`, { g, opt });
    }
  }
  bodyEl.querySelectorAll('button.db-odd-btn[data-fb-mpick]').forEach((btn) => {
    const parts = String(btn.dataset.fbMpick || '').split('|');
    const mkKey = parts[0];
    const pk = parts[1];
    const rec = optMap.get(`${mkKey}|${pk}`);
    if (!rec) return;
    const { g, opt } = rec;
    const dis = !canBetDetail || Boolean(g.suspended || opt.suspended || opt.isLockedPlaceholder || !Number.isFinite(opt.odds) || opt.odds <= 1.01);
    const sel = !dis && isSlipSelected(match.id, g.marketKey, opt.pick);
    const dirRec = fbState.detailOddsDir?.get(`${match.id}|${g.marketKey}|${opt.pick}`);
    const dirCls = (!dis && dirRec && Date.now() < dirRec.expiresAt) ? `odds-${dirRec.dir}` : '';
    btn.disabled = dis;
    btn.classList.toggle('selected', sel);
    btn.classList.toggle('odds-up', dirCls === 'odds-up');
    btn.classList.toggle('odds-down', dirCls === 'odds-down');
    btn.dataset.fbMpick = `${g.marketKey}|${opt.pick}|${opt.odds}|${opt.line ?? ''}|${g.source || 'PROVIDER_ODDS'}`;
    const rightEl = btn.querySelector('.db-odd-right');
    if (rightEl) {
      const arrow = dirCls === 'odds-up' ? '<span class="db-odd-arr up" aria-hidden="true">▲</span>' : (dirCls === 'odds-down' ? '<span class="db-odd-arr down" aria-hidden="true">▼</span>' : '');
      rightEl.innerHTML = `${arrow}<strong class="db-odd-val mono" dir="ltr">${dis ? '🔒' : escapeHtml(formatOdds(opt.odds, oddsFmt))}</strong>`;
    }
  });
  return true;
}

function renderFootballLiveModal() {
  const bodyEl = document.getElementById('fb-detail-body');
  const titleEl = document.getElementById('fb-detail-title');
  const subEl = document.getElementById('fb-detail-subtitle');
  const liveBadge = document.getElementById('fb-detail-live-badge');
  const lockBtn = document.getElementById('btn-fb-detail-suspend');
  const match = fbState.activeMatch;
  const d = fbState.activeDetail;
  if (!bodyEl || !match) return;
  const prevCatScroll = bodyEl.querySelector('.db-det-cat-strip')?.scrollLeft || 0;
  const prevBodyScroll = bodyEl.scrollTop || 0;
  const oddsFmt = fbState.settings?.odds_format || 'decimal';
  const isLive = (d?.state || match.state) === 'in';
  const rawAutoLock = getMatchAutoLock(match.id);
  const feedSyncReason = (isLive && !isDemoSportsbookMode() && (d?.feedLagSuspended || match?.feedLagSuspended))
    ? (({
        en: 'SYNCING LIVE ODDS',
        ckb: 'نوێکردنەوەی ئۆدز و کاتی ڕاستەوخۆ',
        kmr: 'نووکرنا ئۆدز و دەمێ ڕاستەوخۆ',
        ar: 'مزامنة الوقت والأودز المباشر'
      }[currentLang]) || 'SYNCING LIVE ODDS')
    : '';
  const autoLock = rawAutoLock || (feedSyncReason ? { reason: feedSyncReason } : null);
  const isLocked = fbState.manualLockedMatches.has(String(match.id)) || Boolean(autoLock);

  const trHomeShort = translateTeamName(match.home.shortName || match.home.name, currentLang);
  const trAwayShort = translateTeamName(match.away.shortName || match.away.name, currentLang);
  const trHomeFull = translateTeamName(match.home.name, currentLang);
  const trAwayFull = translateTeamName(match.away.name, currentLang);
  const trLeague = translateLeagueName(match.leagueName, currentLang);
  const trCountry = translateCountryName(match.leagueCountry || 'World', currentLang);
  const spLbl = (getFbCopy()?.sports?.[match.sport || 'football']) || 'Football';

  if (titleEl) {
    titleEl.setAttribute('dir', 'ltr');
    titleEl.innerHTML = `<bdi>${escapeHtml(trHomeShort)}</bdi> vs <bdi>${escapeHtml(trAwayShort)}</bdi>`;
  }
  if (subEl) subEl.textContent = `${match.leagueFlag || ''} ${trLeague}`;

  // NetWinBet Breadcrumb Pills Row (IMG_0978): [<] [Football] [Country] [League] [Home vs. Away]
  const bcEl = document.getElementById('fb-detail-breadcrumb');
  if (bcEl) {
    bcEl.classList.remove('hidden');
    bcEl.setAttribute('dir', 'ltr');
    bcEl.innerHTML = `
      <button type="button" class="nwb-bc-pill nwb-bc-back" id="btn-nwb-bc-back" aria-label="Back">‹</button>
      <span class="nwb-bc-pill">${escapeHtml(spLbl)}</span>
      <span class="nwb-bc-pill">${escapeHtml(trCountry)}</span>
      <span class="nwb-bc-pill">${escapeHtml(trLeague)}</span>
      <span class="nwb-bc-pill active"><bdi>${escapeHtml(trHomeShort)}</bdi> vs. <bdi>${escapeHtml(trAwayShort)}</bdi></span>
    `;
    bcEl.querySelector('#btn-nwb-bc-back')?.addEventListener('click', () => {
      stopFootballLiveModalPolling();
      document.getElementById('fb-match-detail-modal')?.classList.add('hidden');
      if (typeof syncAppUrlRoute === 'function') syncAppUrlRoute();
    });
  }
  if (liveBadge) liveBadge.classList.toggle('hidden', !isLive);
  if (lockBtn) {
    lockBtn.classList.toggle('hidden', !state.isProAdmin);
    const isManLocked = fbState.manualLockedMatches.has(String(match.id));
    const lockTxt = {
      en: { lock: 'Lock', unlock: 'Unlock' },
      ckb: { lock: 'قفڵکردن', unlock: 'کردنەوە' },
      kmr: { lock: 'قفلکرن', unlock: 'ڤەکرن' },
      ar: { lock: 'قفل', unlock: 'فتح' }
    }[currentLang] || { lock: 'Lock', unlock: 'Unlock' };
    lockBtn.textContent = isManLocked ? lockTxt.unlock : lockTxt.lock;
    lockBtn.className = `mini-action-btn ${isManLocked ? 'emerald' : 'coral'}`;
  }

  const hScore = d?.home?.score ?? match.home.score;
  const aScore = d?.away?.score ?? match.away.score;
  const clockLbl = formatDetailClockText(d, match);
  const bannerHtml = `
    <div class="db-detail-banner nwb-detail-banner">
      <div class="db-detail-lg-row">${leagueBadgeHtml(match, 17)} <span>${escapeHtml(trLeague)}</span></div>
      <div class="db-detail-teams-row nwb-banner-card" dir="ltr">
        <div class="db-detail-team-wrap">${teamCrestHtml(match.home, 36)}<strong class="db-detail-team" dir="auto">${escapeHtml(trHomeFull)}</strong></div>
        <div class="db-detail-mid" dir="ltr">
          ${isLive
            ? `<div id="db-live-clock-val" class="db-detail-clock live mono" dir="ltr">${escapeHtml(clockLbl)}</div><div class="db-detail-score mono" dir="ltr">${hScore !== null ? hScore : 0} : ${aScore !== null ? aScore : 0}</div>`
            : `<div class="db-detail-today">${escapeHtml(currentLang === 'ckb' ? 'ئەمڕۆ' : (currentLang === 'kmr' ? 'ئەڤرۆ' : (currentLang === 'ar' ? 'اليوم' : 'Today')))}</div><div class="db-detail-clock mono" dir="ltr">${escapeHtml(clockLbl)}</div>`}
        </div>
        <div class="db-detail-team-wrap">${teamCrestHtml(match.away, 36)}<strong class="db-detail-team away" dir="auto">${escapeHtml(trAwayFull)}</strong></div>
      </div>
    </div>
    ${(match.sport || 'football') === 'football' ? renderLiveTrackerBlock(match, d, isLive, autoLock) : ''}
  `;

  const { allGroups, catTabs, visGroups, sig } = getDetailVisibleGroups(match, d);
  fbState._detailRenderSig = sig;
  const canBetDetail = !isLocked && (d?.state || match.state) !== 'post';

  const srchPlaceholder = { en: 'Search markets...', ckb: 'گەڕان لە مارکێتەکان...', kmr: 'گەڕیان د مارکێتان دا...', ar: 'ابحث في الأسواق...' }[currentLang] || 'Search markets...';
  const catHtml = allGroups.length
    ? `<div class="db-det-cat-strip nwb-cat-strip">
        <button type="button" class="nwb-cat-search-btn ${fbState.marketSearchOpen ? 'active' : ''}" id="btn-fb-mkt-search" aria-label="Search markets">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><path d="m21 21-4.3-4.3"></path></svg>
        </button>
        ${catTabs.map((c) => `<button type="button" class="db-det-cat-btn ${fbState.marketCat === c.key ? 'active' : ''}" data-fb-mcat="${c.key}">${escapeHtml(c.label)}</button>`).join('')}
      </div>
      ${fbState.marketSearchOpen ? `<div class="nwb-mkt-search-row"><input id="fb-mkt-search-input" type="search" class="nwb-mkt-search-input" value="${escapeHtml(fbState.marketSearch || '')}" placeholder="${escapeHtml(srchPlaceholder)}" /></div>` : ''}`
    : '';

  let contentHtml = '';
  if (!d && !allGroups.length) {
    contentHtml = `<div class="db-mkt-skel-wrap" aria-label="Loading markets">
      <div class="db-mkt-skel-card"><div class="db-mkt-skel-bar" style="width:36%"></div><div class="db-mkt-skel-grid"><div class="db-mkt-skel-btn"></div><div class="db-mkt-skel-btn"></div><div class="db-mkt-skel-btn"></div></div></div>
      <div class="db-mkt-skel-card"><div class="db-mkt-skel-bar" style="width:44%"></div><div class="db-mkt-skel-grid"><div class="db-mkt-skel-btn"></div><div class="db-mkt-skel-btn"></div><div class="db-mkt-skel-btn"></div></div></div>
    </div>`;
  } else {
    const matchLegs = fbState.slip.filter((s) => String(s.matchId) === String(match.id));
    const bbDetTxt = {
      en: { bb: 'Bet Builder', slip: 'Betslip →' },
      ckb: { bb: 'بێت بیڵدەر', slip: 'پسوولە ←' },
      kmr: { bb: 'بێت بیڵدەر', slip: 'پسوولە ←' },
      ar: { bb: 'بناء الرهان', slip: 'قسيمة الرهان ←' }
    }[currentLang] || { bb: 'Bet Builder', slip: 'Betslip →' };
    const builderBar = matchLegs.length
      ? `<div class="db-builder-bar" id="db-detail-builder-bar">
          <div><strong>${escapeHtml(bbDetTxt.bb)} (${matchLegs.length})</strong> • <span class="mono" dir="ltr">${evaluateBetBuilderOdds(matchLegs, fbState.settings, () => match).toFixed(2)}x</span></div>
          <button type="button" class="db-go-slip-btn" id="btn-fb-goto-slip">${escapeHtml(bbDetTxt.slip)}</button>
        </div>`
      : '';
    const usedAccKeys = new Set();
    const groupsHtml = visGroups.length ? visGroups.map((g, gi) => {
      const mkKey = String(g.marketKey || '').toUpperCase();
      let accKey = `${match.id}:${mkKey}`;
      if (usedAccKeys.has(accKey)) accKey = `${match.id}:${mkKey}:${gi}`;
      usedAccKeys.add(accKey);
      const isOpen = fbState.detailAccordionOpen.has(accKey) ? fbState.detailAccordionOpen.get(accKey) : (gi < 8);
      const isDc = mkKey === 'DOUBLE_CHANCE' || mkKey === 'DC';
      const isLadder = Boolean(g.isLadder) || /^(GOALS_OU|CORNERS_OU|CARDS_OU|SOT_OU|HOME_TOTAL|AWAY_TOTAL|1H_GOALS_OU|2H_GOALS_OU|1H_CORNERS_OU|2H_CORNERS_OU|1H_CARDS_OU|2H_CARDS_OU|ASIAN_HANDICAP)$/.test(mkKey);
      const is3 = !isLadder && g.options.length === 3 && !isDc;
      const colsCls = isDc ? 'cols-1' : (isLadder ? 'cols-2 nwb-ladder-grid' : (is3 ? 'cols-3' : 'cols-2'));
      const isHomeAwayOrder = ['1X2', 'MATCH_WINNER', 'DRAW_NO_BET', 'CORNERS_1X2', '1H_1X2', '2H_1X2', 'FIRST_GOAL', 'ASIAN_HANDICAP'].includes(mkKey);
      const locTitle = humanMarketTitle(g.marketKey, g.title) || g.title;
      const dispTitle = currentLang === 'en' ? (g.title || locTitle) : locTitle;
      return `<details class="db-mkt-card nwb-mkt-card" data-mkt-key="${escapeHtml(accKey)}" ${isOpen ? 'open' : ''}>
        <summary class="db-mkt-head nwb-mkt-head">
          <span class="db-mkt-title"><span class="db-star">★</span>${escapeHtml(dispTitle)}</span>
          <span class="nwb-mkt-toggle" aria-hidden="true">${isOpen ? '−' : '▾'}</span>
        </summary>
        <div class="db-mkt-grid ${colsCls}"${isHomeAwayOrder ? ' dir="ltr"' : ''}>
          ${g.options.slice(0, 36).map((opt) => {
            const isLockedPlaceholder = Boolean(opt.isLockedPlaceholder);
            const dis = !canBetDetail || Boolean(g.suspended || opt.suspended || isLockedPlaceholder || !Number.isFinite(opt.odds) || opt.odds <= 1.01);
            const sel = !dis && isSlipSelected(match.id, g.marketKey, opt.pick);
            const dirRec = fbState.detailOddsDir?.get(`${match.id}|${g.marketKey}|${opt.pick}`);
            const dirCls = (!dis && dirRec && Date.now() < dirRec.expiresAt) ? `odds-${dirRec.dir}` : '';
            const dirArrow = dirCls === 'odds-up' ? '<span class="db-odd-arr up" aria-hidden="true">▲</span>' : (dirCls === 'odds-down' ? '<span class="db-odd-arr down" aria-hidden="true">▼</span>' : '');
            const optLbl = currentLang === 'en'
              ? (opt.label || humanPickLabel({ market: g.marketKey, pick: opt.pick, line: opt.line, homeName: match.home?.name, awayName: match.away?.name }))
              : humanPickLabel({ market: g.marketKey, pick: opt.pick, line: opt.line, homeName: match.home?.name, awayName: match.away?.name });
            return `<button type="button" class="db-odd-btn nwb-split-odd ${isDc ? 'full' : ''} ${sel ? 'selected' : ''} ${dirCls}" ${dis ? 'disabled' : ''} data-fb-mpick="${escapeHtml(g.marketKey)}|${escapeHtml(opt.pick)}|${opt.odds}|${opt.line ?? ''}|${g.source || 'PROVIDER_ODDS'}">
              <span class="db-odd-lbl">${escapeHtml(optLbl)}</span>
              <span class="db-odd-right">${dirArrow}<strong class="db-odd-val mono" dir="ltr">${dis ? '🔒' : escapeHtml(formatOdds(opt.odds, oddsFmt))}</strong></span>
            </button>`;
          }).join('')}
        </div>
      </details>`;
    }).join('') : `<div class="db-mkt-card" style="padding:18px 14px;text-align:center;color:var(--muted,#94a3b8);font-weight:700;font-size:13px;">🔒 ${escapeHtml({
      en: isLive ? 'Live markets are temporarily suspended or closed for this match.' : 'Markets are currently unavailable for this match.',
      ckb: isLive ? 'مارکێتە ڕاستەوخۆکان بە شێوەیەکی کاتی ڕاگیراون یان داخراون بۆ ئەم یارییە.' : 'مارکێتەکان لە ئێستادا بەردەست نین بۆ ئەم یارییە.',
      kmr: isLive ? 'مارکێتێن لایڤ ب شێوەیەکێ کاتی ڕاوەستیاینە یان هاتینە گرتن بو ئەڤێ یاریێ.' : 'مارکێت نوکە بەردەست نینن بو ئەڤێ یاریێ.',
      ar: isLive ? 'الأسواق المباشرة موقوفة مؤقتاً أو مغلقة لهذه المباراة.' : 'الأسواق غير متاحة حالياً لهذه المباراة.'
    }[currentLang] || 'Live markets are temporarily suspended or closed for this match.')}</div>`;
    contentHtml = `${builderBar}${groupsHtml}`;
  }

  bodyEl.innerHTML = `${bannerHtml}${catHtml}<div class="db-detail-list">${contentHtml}</div>`;
  const newCatStrip = bodyEl.querySelector('.db-det-cat-strip');
  if (newCatStrip && prevCatScroll > 0) newCatStrip.scrollLeft = prevCatScroll;
  if (prevBodyScroll > 0) bodyEl.scrollTop = prevBodyScroll;

  if (!bodyEl._nkTouchGuardBound) {
    bodyEl._nkTouchGuardBound = true;
    const markBusy = () => { fbState._detailTouchBusyUntil = Date.now() + 750; };
    bodyEl.addEventListener('pointerdown', markBusy, { passive: true });
    bodyEl.addEventListener('touchstart', markBusy, { passive: true });
  }

  bodyEl.querySelectorAll('details.db-mkt-card[data-mkt-key]').forEach((detEl) => {
    detEl.addEventListener('toggle', () => {
      const k = detEl.dataset.mktKey;
      if (k) fbState.detailAccordionOpen.set(k, detEl.open);
      const tog = detEl.querySelector('.nwb-mkt-toggle');
      if (tog) tog.textContent = detEl.open ? '−' : '▾';
    });
  });
  bodyEl.querySelector('#btn-fb-mkt-search')?.addEventListener('click', () => {
    fbState.marketSearchOpen = !fbState.marketSearchOpen;
    if (!fbState.marketSearchOpen) fbState.marketSearch = '';
    renderFootballLiveModal();
    if (fbState.marketSearchOpen) {
      setTimeout(() => document.getElementById('fb-mkt-search-input')?.focus(), 40);
    }
  });
  bodyEl.querySelector('#fb-mkt-search-input')?.addEventListener('input', (e) => {
    fbState.marketSearch = e.target.value || '';
    const cursorPos = e.target.selectionStart || fbState.marketSearch.length;
    renderFootballLiveModal();
    const inp = document.getElementById('fb-mkt-search-input');
    if (inp) {
      inp.focus();
      try { inp.setSelectionRange(cursorPos, cursorPos); } catch (_) {}
    }
  });
  bodyEl.querySelectorAll('[data-ht-slide]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      fbState.htSlideIdx = Number(btn.dataset.htSlide) || 0;
      fbState.htSlideManual = true;
      renderFootballLiveModal();
    });
  });
  const htCarousel = bodyEl.querySelector('#db-ht-carousel');
  if (htCarousel) {
    let sx = 0;
    htCarousel.addEventListener('touchstart', (e) => { sx = e.touches?.[0]?.clientX || 0; }, { passive: true });
    htCarousel.addEventListener('touchend', (e) => {
      const ex = e.changedTouches?.[0]?.clientX || 0;
      const dx = ex - sx;
      const cnt = Number(htCarousel.dataset.htCount || 1);
      if (Math.abs(dx) > 36 && cnt > 1) {
        fbState.htSlideIdx = (Number(fbState.htSlideIdx || 0) + (dx < 0 ? 1 : -1) + cnt) % cnt;
        fbState.htSlideManual = true;
        renderFootballLiveModal();
      }
    }, { passive: true });
  }
  bodyEl.querySelectorAll('[data-fb-ttab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.trackerTab = btn.dataset.fbTtab || 'pitch';
      renderFootballLiveModal();
    });
  });
  bodyEl.querySelectorAll('[data-fb-mcat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      fbState.marketCat = btn.dataset.fbMcat || 'all';
      renderFootballLiveModal();
    });
  });
  bodyEl.querySelectorAll('[data-fb-mpick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      fbState._detailTouchBusyUntil = Date.now() + 500;
      const [market, pick, oddsStr, lineStr, source] = String(btn.dataset.fbMpick || '').split('|');
      const odds = Number(oddsStr);
      if (!Number.isFinite(odds) || odds <= 1) return;
      toggleFootballSlipPick({
        matchId: match.id,
        leagueSlug: match.leagueSlug,
        country: match.leagueCountry || '',
        matchDate: match.date || fbState.date,
        homeName: match.home.name,
        awayName: match.away.name,
        matchState: d?.state || match.state || 'pre',
        matchClock: d?.clock || match.clock || '',
        homeScore: d?.home?.score ?? match.home.score,
        awayScore: d?.away?.score ?? match.away.score,
        market,
        pick,
        line: lineStr !== '' ? Number(lineStr) : null,
        odds,
        source: source || 'PROVIDER_ODDS'
      });
    });
  });
  bodyEl.querySelector('#btn-fb-goto-slip')?.addEventListener('click', () => {
    stopFootballLiveModalPolling();
    document.getElementById('fb-match-detail-modal')?.classList.add('hidden');
    openSbBetslipModal();
  });
}

async function openFootballMatchDetail(match) {
  if (!state.isProAdmin) return;
  const modal = document.getElementById('fb-match-detail-modal');
  if (!modal) return;
  fbState.activeMatch = match;
  try {
    sessionStorage.setItem(`nk_last_match_${match.id}`, JSON.stringify(match));
  } catch (_) {}
  fbState.activeDetail = null;
  fbState.activeStandings = null;
  fbState.activeInsights = null;
  fbState.htSlideIdx = 0;
  fbState.htSlideManual = false;
  fbState.liveTab = 'markets';
  fbState.marketCat = 'all';
  fbState.marketSearch = '';
  fbState.marketSearchOpen = false;
  fbState._detailRenderSig = '';
  modal.classList.remove('hidden');
  if (typeof syncAppUrlRoute === 'function') syncAppUrlRoute();
  renderFootballLiveModal();
  try {
    const det = await sbAdapter.fetchMatchDetail(match.leagueSlug, match.id, false, match);
    fbState.activeDetail = det;
    // Upgrade match stub team/league names when loaded directly from URL refresh
    if (det?.home?.name && (match.home?.name === 'Home' || !match.home?.name)) {
      fbState.activeMatch = { ...fbState.activeMatch, home: { ...det.home }, away: { ...det.away }, leagueName: det.leagueName || match.leagueName, state: det.state || match.state };
    }
    renderFootballLiveModal();
    startFootballLiveModalPolling();
    // Non-blocking fetch of real Halftime/FT/H2H/Standings+Form carousel insights
    if ((match.sport || 'football') === 'football') {
      fetchMatchInsights({
        sfEventId: det?.sfEventId || '',
        sfFlipped: Boolean(det?.sfFlipped),
        homeName: det?.home?.name || match.home?.name || '',
        awayName: det?.away?.name || match.away?.name || '',
        sport: match.sport || 'football',
        matchDate: det?.kickoffIso || match.date || ''
      }).then((ins) => {
        if (ins && String(fbState.activeMatch?.id) === String(match.id)) {
          fbState.activeInsights = ins;
          renderFootballLiveModal();
        }
      }).catch(() => {});
    }
  } catch (err) {
    // Graceful fallback: always show loaded match markets/odds instead of wiping modal to an error screen!
    if (match?.home?.name && match?.away?.name) {
      fbState.activeDetail = {
        id: match.id,
        rawEventId: String(match.id || '').replace(/^(kb_|sf_)/, ''),
        sport: match.sport || 'football',
        state: match.state || 'pre',
        completed: Boolean(match.completed),
        clock: match.clock || '',
        periodId: match.periodId || '',
        statusDetail: match.statusDetail || '',
        home: { ...match.home },
        away: { ...match.away },
        provider: match.provider || 'Live Feed',
        fallbackLoaded: true,
        stats: [],
        rawStatsMap: { home: {}, away: {} },
        halfCorners: { available: false },
        pitchEvents: [],
        keyEvents: [],
        lineups: { home: { formation: '', starters: [], bench: [] }, away: { formation: '', starters: [], bench: [] } },
        relatedMatches: [],
        offerCount: match.offerCount || 0,
        odds: match.odds || null
      };
      renderFootballLiveModal();
      startFootballLiveModalPolling();
    } else {
      const bodyEl = document.getElementById('fb-detail-body');
      if (bodyEl) bodyEl.innerHTML = `<div class="fb-unavail-box">${escapeHtml(getFbCopy().fetchErr)}</div>`;
    }
  }
}

// --- ADMIN PRO MASTER CONTROL PANEL, SERVER-SIDE API KEYS & MONITORING ---
function fillControlPanelFromSettings() {
  const s = fbState.settings || DEFAULT_SPORTSBOOK_SETTINGS;
  const setChk = (id, v) => { const el = document.getElementById(id); if (el) el.checked = Boolean(v); };
  const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ''; };
  setChk('fb-cfg-hide-nav', isSportsbookNavHidden());
  setChk('fb-cfg-enabled', s.enabled);
  setChk('fb-cfg-visible', s.visible_to_users);
  setChk('fb-cfg-real-money', s.real_money_enabled !== false);
  setChk('fb-cfg-maintenance', s.maintenance_mode);
  setVal('fb-cfg-provider-mode', s.provider_mode || 'live');
  setVal('fb-cfg-maint-note', s.maintenance_note || '');
  setVal('fb-cfg-margin', s.house_margin_pct ?? 8.5);
  setVal('fb-cfg-corr', s.combo_correlation_penalty ?? 0.86);
  setVal('fb-cfg-max-odds', s.max_combo_odds ?? 250);
  setVal('fb-cfg-min-stake', s.min_stake_iqd ?? 1000);
  setVal('fb-cfg-max-stake', s.max_stake_iqd ?? 100000);
  setVal('fb-cfg-max-payout', s.max_payout_iqd ?? 5000000);
  setVal('fb-cfg-max-daily-payout', s.max_daily_payout_iqd ?? 25000000);
  setVal('fb-cfg-odds-fmt', s.odds_format || 'decimal');
  setVal('fb-cfg-accept-policy', s.accept_policy || 'ask');
  setChk('fb-cfg-susp-goal', s.auto_suspend_on_goal !== false);
  setChk('fb-cfg-susp-var', s.auto_suspend_on_var !== false);
  setChk('fb-cfg-susp-red', s.auto_suspend_on_red !== false);
  setChk('fb-cfg-susp-pen', s.auto_suspend_on_penalty !== false);
  setVal('fb-cfg-cooldown', s.suspend_cooldown_seconds ?? 45);
  setVal('fb-cfg-stale', s.stale_feed_seconds ?? 90);
  setChk('fb-cfg-live-enabled', s.live_enabled !== false);
  setChk('fb-cfg-upcoming-enabled', s.upcoming_enabled !== false);
  setVal('fb-cfg-refresh-sec', s.refresh_interval_seconds ?? 20);
  setVal('fb-cfg-featured-ids', (s.featured_match_ids || []).join(', '));
  const disSports = new Set(Array.isArray(s.disabled_sports) ? s.disabled_sports : []);
  document.querySelectorAll('[data-fb-dis-sport]').forEach((chk) => {
    chk.checked = disSports.has(chk.dataset.fbDisSport);
  });
  setVal('fb-cfg-dis-countries', (s.disabled_countries || []).join(', '));
  setVal('fb-cfg-dis-leagues', (s.disabled_leagues || []).join(', '));
  setVal('fb-cfg-dis-matches', (s.disabled_matches || []).join(', '));
  setVal('fb-cfg-dis-markets', (s.disabled_markets || []).join(', '));
  updateAdminModeBadge();
  renderAdminMatchToggles();
}

function renderAdminMatchToggles() {
  const listEl = document.getElementById('fb-cfg-match-list');
  if (!listEl) return;
  const q = String(fbState.adminMatchSearch || document.getElementById('fb-cfg-match-search')?.value || '').trim().toLowerCase();
  const disabledSet = new Set((fbState.settings?.disabled_matches || []).map((id) => String(id).trim()));
  const pool = [...(fbState.matches || [])].sort((a, b) => (a.state === 'in' ? 0 : 1) - (b.state === 'in' ? 0 : 1));
  const filtered = pool.filter((m) => {
    if (!q) return true;
    return `${m.home?.name || ''} ${m.away?.name || ''} ${m.leagueName || ''} ${m.id || ''}`.toLowerCase().includes(q);
  }).slice(0, 60);
  if (!filtered.length) {
    listEl.innerHTML = `<div class="sb-empty-slip" style="padding:14px 8px;">${q ? 'No matching fixtures.' : 'Open Sportsbook Live/Today first to load matches.'}</div>`;
    return;
  }
  listEl.innerHTML = filtered.map((m) => {
    const id = String(m.id);
    const isOff = disabledSet.has(id);
    const statusTxt = m.state === 'in' ? `LIVE ${m.clock || ''}`.trim() : (m.state === 'post' ? 'FT' : (m.date ? new Date(m.date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'PRE'));
    return `<div class="fb-cfg-match-row ${isOff ? 'is-disabled' : ''}">
      <div class="fb-cfg-match-info">
        <strong>${escapeHtml(m.home?.name || '')} vs ${escapeHtml(m.away?.name || '')}</strong>
        <small>${escapeHtml(m.leagueName || '')} • ${escapeHtml(statusTxt)}</small>
      </div>
      <button type="button" class="fb-cfg-match-toggle ${isOff ? 'is-off' : ''}" data-cfg-toggle-match="${escapeHtml(id)}">${isOff ? 'Hidden' : 'Visible'}</button>
    </div>`;
  }).join('');
  listEl.querySelectorAll('[data-cfg-toggle-match]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mid = String(btn.dataset.cfgToggleMatch || '').trim();
      if (!mid) return;
      const set = new Set((fbState.settings?.disabled_matches || []).map((id) => String(id).trim()).filter(Boolean));
      if (set.has(mid)) set.delete(mid);
      else set.add(mid);
      const next = [...set];
      fbState.settings.disabled_matches = next;
      const inp = document.getElementById('fb-cfg-dis-matches');
      if (inp) inp.value = next.join(', ');
      renderAdminMatchToggles();
      renderFootballMatches();
      saveSportsbookMasterSettings();
    });
  });
}

function showProviderFeedback(msg, tone = 'ok') {
  const el = document.getElementById('sb-provider-feedback');
  if (!el) return;
  el.textContent = msg;
  const ok = tone === true || tone === 'ok';
  const warn = tone === 'warn';
  el.style.color = ok ? '#2dd4bf' : (warn ? '#fbbf24' : '#fb7185');
  el.classList.remove('hidden');
}

function setProviderStatusBadge(label, tone = 'live') {
  const badge = document.getElementById('sb-provider-status-badge');
  if (!badge) return;
  badge.textContent = label;
  badge.className = `fb-status-chip ${tone === 'ok' ? 'live' : (tone === 'warn' ? 'model' : 'unavail')}`;
}

function normalizeUrlInputEl(inputEl) {
  if (!inputEl) return '';
  const norm = normalizeHttpsBaseUrl(inputEl.value);
  if (norm && inputEl.value.trim() !== norm) inputEl.value = norm;
  return norm;
}

async function privatePasteIntoMaskedInput(inputId, label) {
  const input = document.getElementById(inputId);
  if (!input) return;
  try {
    if (navigator.clipboard && typeof navigator.clipboard.readText === 'function') {
      const txt = String(await navigator.clipboard.readText() || '').trim();
      if (!txt) {
        showProviderFeedback('Clipboard is empty. Copy your key first, then tap Paste.', 'warn');
        return;
      }
      input.type = 'password';
      input.value = txt;
      showProviderFeedback(`${label} staged privately (${txt.length} chars, hidden). Tap "Save Keys Server-Side" — it clears right after sending.`, 'ok');
      setProviderStatusBadge('STAGED', 'warn');
      return;
    }
  } catch (_) {}
  input.type = 'password';
  input.focus();
  showProviderFeedback(`Long-press the masked field to paste ${label}. It will clear immediately after saving.`, 'warn');
}

function updateMaskedKeyHints() {
  const su = document.getElementById('fb-cfg-sports-url');
  if (su) su.value = 'eu-offering-api.kambicdn.com (ub/paf/ubuk/atg)';
  return { sportsSet: true, liveSet: true };
}

async function checkApiFootballKeyNonBlocking() {
  const t0 = Date.now();
  try {
    const res = await fetchFootballScoreboard({ sport: 'football', forceFresh: true });
    const ms = Date.now() - t0;
    const matches = res.matches || [];
    const withOdds = matches.filter((m) => m.hasOdds).length;
    const countries = new Set(matches.map((m) => m.leagueCountry)).size;
    setProviderStatusBadge('DIRECT LIVE', 'ok');
    showProviderFeedback(`OK • ${res.provider} • ${matches.length} matches (${withOdds} with odds) • ${countries} countries • ${ms}ms • Zero API key needed.`, 'ok');
    return { ok: true };
  } catch (err) {
    setProviderStatusBadge('FEED RETRY', 'warn');
    showProviderFeedback(`Feed check issue: ${err?.message || err}`, 'warn');
    return { ok: false };
  }
}

async function loadProviderKeyStatus(runKeyProbe = true) {
  if (!state.user || !state.isProAdmin) return;
  updateAdminModeBadge();
  updateMaskedKeyHints();
  setProviderStatusBadge('DIRECT LIVE', 'ok');
  if (runKeyProbe) {
    await checkApiFootballKeyNonBlocking();
  } else {
    showProviderFeedback('Direct keyless Unibet / Kambi CDN active. Zero API keys required.', 'ok');
  }
}

async function saveProviderKeys() {
  if (!state.isProAdmin) return;
  const providerMode = document.getElementById('fb-cfg-provider-mode')?.value === 'demo' ? 'demo' : 'live';
  const saveBtn = document.getElementById('btn-sb-save-keys');
  if (saveBtn) saveBtn.disabled = true;
  try {
    fbState.settings.provider_mode = providerMode;
    try {
      const saved = await adminUpdateSportsbookSettingsRpc({ provider_mode: providerMode });
      if (saved) fbState.settings = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...saved };
    } catch (_) {}
    updateAdminModeBadge();
    setProviderStatusBadge('DIRECT LIVE', 'ok');
    showProviderFeedback(`Saved mode (${providerMode}). Direct keyless Unibet / Kambi CDN active.`, 'ok');
    loadFootballBoard(true).catch(() => {});
  } finally {
    if (saveBtn) saveBtn.disabled = false;
  }
}

function parseCsvList(val) {
  return String(val || '').split(',').map((s) => s.trim()).filter(Boolean);
}

async function saveSportsbookMasterSettings() {
  if (!state.isProAdmin) return;
  const fbEl = document.getElementById('fb-ctrl-feedback');
  const showMsg = (m, ok) => {
    if (!fbEl) return;
    fbEl.textContent = m;
    fbEl.style.color = ok ? '#30d158' : '#ff453a';
    fbEl.classList.remove('hidden');
  };
  const patch = {
    enabled: Boolean(document.getElementById('fb-cfg-enabled')?.checked),
    visible_to_users: Boolean(document.getElementById('fb-cfg-visible')?.checked),
    real_money_enabled: Boolean(document.getElementById('fb-cfg-real-money')?.checked),
    maintenance_mode: Boolean(document.getElementById('fb-cfg-maintenance')?.checked),
    provider_mode: String(document.getElementById('fb-cfg-provider-mode')?.value || 'live'),
    maintenance_note: String(document.getElementById('fb-cfg-maint-note')?.value || '').trim(),
    house_margin_pct: Number(document.getElementById('fb-cfg-margin')?.value || 8.5),
    combo_correlation_penalty: Number(document.getElementById('fb-cfg-corr')?.value || 0.86),
    max_combo_odds: Number(document.getElementById('fb-cfg-max-odds')?.value || 250),
    min_stake_iqd: Math.round(Number(document.getElementById('fb-cfg-min-stake')?.value || 1000)),
    max_stake_iqd: Math.round(Number(document.getElementById('fb-cfg-max-stake')?.value || 100000)),
    max_payout_iqd: Math.round(Number(document.getElementById('fb-cfg-max-payout')?.value || 5000000)),
    max_daily_payout_iqd: Math.round(Number(document.getElementById('fb-cfg-max-daily-payout')?.value || 25000000)),
    odds_format: String(document.getElementById('fb-cfg-odds-fmt')?.value || 'decimal'),
    accept_policy: String(document.getElementById('fb-cfg-accept-policy')?.value || 'ask'),
    auto_suspend_on_goal: Boolean(document.getElementById('fb-cfg-susp-goal')?.checked),
    auto_suspend_on_var: Boolean(document.getElementById('fb-cfg-susp-var')?.checked),
    auto_suspend_on_red: Boolean(document.getElementById('fb-cfg-susp-red')?.checked),
    auto_suspend_on_penalty: Boolean(document.getElementById('fb-cfg-susp-pen')?.checked),
    suspend_cooldown_seconds: Math.round(Number(document.getElementById('fb-cfg-cooldown')?.value || 45)),
    stale_feed_seconds: Math.round(Number(document.getElementById('fb-cfg-stale')?.value || 90)),
    live_enabled: Boolean(document.getElementById('fb-cfg-live-enabled')?.checked),
    upcoming_enabled: Boolean(document.getElementById('fb-cfg-upcoming-enabled')?.checked),
    refresh_interval_seconds: Math.max(5, Math.min(300, Math.round(Number(document.getElementById('fb-cfg-refresh-sec')?.value || 20)))),
    featured_match_ids: parseCsvList(document.getElementById('fb-cfg-featured-ids')?.value),
    disabled_sports: [...document.querySelectorAll('[data-fb-dis-sport]:checked')].map((el) => String(el.dataset.fbDisSport || '').trim()).filter(Boolean),
    disabled_countries: parseCsvList(document.getElementById('fb-cfg-dis-countries')?.value),
    disabled_leagues: parseCsvList(document.getElementById('fb-cfg-dis-leagues')?.value),
    disabled_matches: parseCsvList(document.getElementById('fb-cfg-dis-matches')?.value),
    disabled_markets: parseCsvList(document.getElementById('fb-cfg-dis-markets')?.value).map((m) => m.toUpperCase())
  };
  try {
    const saved = await adminUpdateSportsbookSettingsRpc(patch);
    const missingCols = Array.isArray(saved?._missingCols) ? saved._missingCols : [];
    const cleanSaved = saved ? { ...saved } : {};
    delete cleanSaved._missingCols;
    fbState.settings = { ...DEFAULT_SPORTSBOOK_SETTINGS, ...patch, ...cleanSaved };
    updateAdminModeBadge();
    applyAdminRoleUi();
    renderFootballWallet();
    renderAdminMatchToggles();
    loadFootballBoard(true);
    renderFootballSlip();
    if (missingCols.length) {
      showMsg(`Saved to Supabase ✓ (Note: run SQL migration to persist: ${missingCols.join(', ')} — active locally right now.)`, true);
    } else {
      showMsg('Saved to Supabase sportsbook_settings ✓', true);
    }
  } catch (err) {
    fbState.settings = { ...fbState.settings, ...patch };
    updateAdminModeBadge();
    applyAdminRoleUi();
    renderFootballWallet();
    renderAdminMatchToggles();
    loadFootballBoard(true);
    showMsg(`Applied locally (${err?.message || err}). Run the Supabase SQL migration to persist.`, false);
  }
}

function renderCodeBarcodeSvg(code) {
  const s = String(code || 'R9LAI').toUpperCase();
  const bars = [];
  let x = 2;
  // Start guard
  [2, 1, 1, 2].forEach((w, i) => { if (i % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${w}" height="56" fill="#111111"/>`); x += w; });
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    const pat = [((c >> 0) & 3) + 1, ((c >> 2) & 1) + 1, ((c >> 3) & 3) + 1, ((c >> 5) & 1) + 1, ((c * 7) % 3) + 1, 1];
    pat.forEach((w, idx) => {
      if (idx % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${w}" height="56" fill="#111111"/>`);
      x += w;
    });
  }
  // Mirror filler for balanced wide barcode look like IMG_0808
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(s.length - 1 - i) ^ 0x2a;
    const pat = [((c >> 1) & 1) + 1, ((c >> 2) & 1) + 1, ((c >> 4) & 3) + 1, 1];
    pat.forEach((w, idx) => {
      if (idx % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${w}" height="56" fill="#111111"/>`);
      x += w;
    });
  }
  // End guard
  [2, 1, 2].forEach((w, i) => { if (i % 2 === 0) bars.push(`<rect x="${x}" y="0" width="${w}" height="56" fill="#111111"/>`); x += w; });
  return `<svg viewBox="0 0 ${x + 2} 56" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${bars.join('')}</svg>`;
}

function renderSportsbookAdminAnalytics() {
  const kpiEl = document.getElementById('sb-adm-analytics-kpis');
  const listEl = document.getElementById('sb-adm-analytics-list');
  const noteEl = document.getElementById('sb-adm-ana-note');
  if (!kpiEl || !listEl) return;
  const data = fbState.admAnalyticsData;
  const s = data?.summary || {};
  const users = Array.isArray(data?.users) ? data.users : [];
  if (noteEl) {
    if (data?._note) {
      noteEl.textContent = data._note;
      noteEl.classList.remove('hidden');
    } else {
      noteEl.classList.add('hidden');
    }
  }
  const hp = Number(s.house_profit || 0);
  kpiEl.innerHTML = `
    <div class="sb-adm-kpi"><small>Admins Betting</small><strong class="mono is-gold">${Number(s.total_admins_betting || 0)}</strong></div>
    <div class="sb-adm-kpi"><small>Players Betting</small><strong class="mono">${Number(s.total_players_betting || 0)}</strong></div>
    <div class="sb-adm-kpi"><small>Open Bets</small><strong class="mono is-gold">${Number(s.open_bets || 0)}</strong></div>
    <div class="sb-adm-kpi"><small>Won / Lost</small><strong class="mono">${Number(s.won_bets || 0)} / ${Number(s.lost_bets || 0)}</strong></div>
    <div class="sb-adm-kpi"><small>Total Staked</small><strong class="mono">${Number(s.total_staked || 0).toLocaleString('en-US')}</strong></div>
    <div class="sb-adm-kpi"><small>House P/L</small><strong class="mono ${hp >= 0 ? 'is-pos' : 'is-neg'}">${hp >= 0 ? '+' : ''}${hp.toLocaleString('en-US')}</strong></div>
  `;
  const flt = fbState.admAnalyticsFilter || 'all';
  const q = String(fbState.admAnalyticsSearch || '').trim().toLowerCase();
  document.querySelectorAll('[data-sb-ana-flt]').forEach((b) => {
    b.classList.toggle('active', b.dataset.sbAnaFlt === flt);
  });
  const filtered = users.filter((u) => {
    if (flt === 'admins' && u.role_tag !== 'ADMIN' && u.role_tag !== 'PRO_ADMIN') return false;
    if (flt === 'players' && u.role_tag !== 'PLAYER') return false;
    if (flt === 'open' && Number(u.open_bets || 0) <= 0) return false;
    if (flt === 'won' && Number(u.won_bets || 0) <= 0) return false;
    if (flt === 'lost' && Number(u.lost_bets || 0) <= 0) return false;
    if (q) {
      const hay = `${u.display_name || ''} ${u.email || ''} ${u.role_tag || ''} ${(u.bets || []).map((b) => b.bet_code).join(' ')}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  if (!filtered.length) {
    listEl.innerHTML = `<div class="sb-empty-slip" style="padding:18px 8px;">No matching sportsbook accounts yet.</div>`;
    return;
  }
  listEl.innerHTML = filtered.map((u) => {
    const roleCls = u.role_tag === 'PRO_ADMIN' ? 'is-pro' : (u.role_tag === 'ADMIN' ? 'is-admin' : 'is-player');
    const roleTxt = u.role_tag === 'PRO_ADMIN' ? 'PRO ADMIN' : (u.role_tag === 'ADMIN' ? 'ADMIN' : 'PLAYER');
    const pl = Number(u.player_profit || 0);
    const bets = Array.isArray(u.bets) ? u.bets : [];
    const betRows = bets.map((b) => {
      const st = String(b.status || 'OPEN').toUpperCase();
      const bCls = st === 'WON' || st === 'WIN' ? 'is-won' : (st === 'LOST' || st === 'LOSS' ? 'is-lost' : 'is-open');
      const sels = Array.isArray(b.selections) ? b.selections : [];
      const legsHtml = sels.map((sel) => `<div>• ${escapeHtml(sel.home_name || '')} vs ${escapeHtml(sel.away_name || '')} — <strong>${escapeHtml(sel.selection_key || '')}</strong> @ <span class="mono">${Number(sel.accepted_odds || 1).toFixed(2)}</span> (${escapeHtml(sel.result || 'PENDING')})</div>`).join('');
      return `<div class="sb-adm-bet-row ${bCls}">
        <div class="sb-adm-bet-top">
          <strong class="mono">${escapeHtml(b.bet_code || b.id)}</strong>
          <span class="sb-adm-st-chip ${bCls}">${escapeHtml(st)}</span>
          <span class="mono">${Number(b.stake || 0).toLocaleString('en-US')} IQD @ ${Number(b.combined_odds || 1).toFixed(2)}x</span>
        </div>
        <div class="sb-adm-bet-legs">${legsHtml || '<div>No selection details</div>'}</div>
      </div>`;
    }).join('');
    return `<details class="sb-adm-user-card">
      <summary>
        <div class="sb-adm-u-left">
          <div class="sb-adm-u-name-row">
            <span class="sb-adm-u-name">${escapeHtml(u.display_name || u.email || 'User')}</span>
            <span class="sb-adm-role-badge ${roleCls}">${roleTxt}</span>
          </div>
          <div class="sb-adm-u-badges">
            <span class="sb-adm-st-chip is-open">Open ${Number(u.open_bets || 0)}</span>
            <span class="sb-adm-st-chip is-won">Won ${Number(u.won_bets || 0)}</span>
            <span class="sb-adm-st-chip is-lost">Lost ${Number(u.lost_bets || 0)}</span>
          </div>
        </div>
        <div class="sb-adm-u-right">
          <span class="sb-adm-u-pl mono ${pl >= 0 ? 'is-pos' : 'is-neg'}">${pl >= 0 ? '+' : ''}${pl.toLocaleString('en-US')} IQD</span>
          <small class="sb-adm-u-stk mono">Stake: ${Number(u.total_staked || 0).toLocaleString('en-US')}</small>
        </div>
      </summary>
      <div class="sb-adm-u-bets">${betRows}</div>
    </details>`;
  }).join('');
}

async function loadSportsbookAdminAnalytics() {
  if (!state.isProAdmin) return;
  const listEl = document.getElementById('sb-adm-analytics-list');
  if (listEl && !fbState.admAnalyticsData) {
    listEl.innerHTML = `<div class="muted-small" style="padding:10px;">Loading players &amp; admins analytics...</div>`;
  }
  try {
    const rpc = await fetchSportsbookAdminAnalyticsRpc(300);
    if (rpc && Array.isArray(rpc.users)) {
      fbState.admAnalyticsData = rpc;
      renderSportsbookAdminAnalytics();
      return;
    }
  } catch (_) {}

  // Fallback: aggregate from open bets RPC + own user bets until SQL migration runs
  const map = new Map();
  let allBets = [];
  try {
    const openAll = await fetchAllOpenSportsbookBetsAdminRpc(200);
    if (Array.isArray(openAll)) allBets.push(...openAll);
  } catch (_) {}
  const own = Array.isArray(fbState.serverBets) ? fbState.serverBets : [];
  const seen = new Set(allBets.map((b) => String(b.id || b.bet_code)));
  own.forEach((b) => { const k = String(b.id || b.bet_code); if (!seen.has(k)) { seen.add(k); allBets.push(b); } });
  let openCnt = 0, wonCnt = 0, lostCnt = 0, totalStaked = 0, totalPayout = 0, settledStake = 0;
  for (const b of allBets) {
    const uid = String(b.user_id || state.user?.uid || 'me');
    const st = String(b.status || 'OPEN').toUpperCase();
    const stk = Number(b.stake || 0);
    const pay = Number(b.payout || 0);
    const isOpen = st === 'OPEN' || st === 'PENDING';
    const isWon = st === 'WON' || st === 'WIN';
    const isLost = st === 'LOST' || st === 'LOSS';
    totalStaked += stk;
    if (isOpen) openCnt++;
    else { settledStake += stk; totalPayout += pay; }
    if (isWon) wonCnt++;
    if (isLost) lostCnt++;
    if (!map.has(uid)) {
      map.set(uid, {
        user_id: uid,
        display_name: b.owner_name || b.owner_email || (uid === state.user?.uid ? (state.user.displayName || state.user.email) : uid.slice(0, 8)),
        email: b.owner_email || '',
        role_tag: uid === state.user?.uid ? 'PRO_ADMIN' : 'PLAYER',
        total_bets: 0, open_bets: 0, won_bets: 0, lost_bets: 0, total_staked: 0, total_payout: 0, player_profit: 0, bets: []
      });
    }
    const row = map.get(uid);
    row.total_bets++;
    row.total_staked += stk;
    if (isOpen) row.open_bets++;
    else { row.total_payout += pay; row.player_profit += (pay - stk); }
    if (isWon) row.won_bets++;
    if (isLost) row.lost_bets++;
    row.bets.push(b);
  }
  const users = [...map.values()].sort((a, b) => b.open_bets - a.open_bets || b.total_staked - a.total_staked);
  fbState.admAnalyticsData = {
    _note: 'Showing available open/recent bets. Run the new SQL migration for full cross-admin Won/Lost & Profit/Loss analytics.',
    summary: {
      total_admins_betting: users.filter((u) => u.role_tag !== 'PLAYER').length,
      total_players_betting: users.filter((u) => u.role_tag === 'PLAYER').length,
      open_bets: openCnt,
      won_bets: wonCnt,
      lost_bets: lostCnt,
      total_staked: totalStaked,
      house_profit: settledStake - totalPayout
    },
    users
  };
  renderSportsbookAdminAnalytics();
}

async function loadSportsbookMonitor() {
  if (!state.isProAdmin) return;
  loadSportsbookAdminAnalytics();
  const kpiEl = document.getElementById('fb-monitor-kpis');
  const logsEl = document.getElementById('fb-monitor-logs');
  if (!kpiEl || !logsEl) return;
  kpiEl.innerHTML = `<div class="fb-kpi-card"><small>Loading...</small><strong>—</strong></div>`;
  try {
    const m = await adminGetSportsbookMonitoringRpc();
    const s = m?.stats || {};
    kpiEl.innerHTML = `
      <div class="fb-kpi-card"><small>Open Bets</small><strong class="mono">${Number(s.open_bets || 0)}</strong></div>
      <div class="fb-kpi-card"><small>Real Stakes</small><strong class="mono">${Number(s.real_stakes_total || 0).toLocaleString('en-US')}</strong></div>
      <div class="fb-kpi-card"><small>Real Profit</small><strong class="mono ${Number(s.real_profit || 0) >= 0 ? 'emerald-text' : 'coral-text'}">${Number(s.real_profit || 0).toLocaleString('en-US')}</strong></div>
      <div class="fb-kpi-card"><small>Suspended Mkts</small><strong class="mono gold-label">${Number(s.suspended_markets || 0)}</strong></div>
      <div class="fb-kpi-card"><small>Failed Req (1h)</small><strong class="mono">${Number(s.failed_requests_1h || 0)}</strong></div>
      <div class="fb-kpi-card"><small>Avg Latency</small><strong class="mono">${s.avg_latency_ms_1h ?? '—'} ms</strong></div>
    `;
    const renderLog = (title, rows, fmt) => `<div class="fb-log-card"><strong>${escapeHtml(title)}</strong><div style="margin-top:5px;display:flex;flex-direction:column;gap:3px;">${rows.length ? rows.map(fmt).join('') : '<div class="muted-small">No entries yet.</div>'}</div></div>`;
    logsEl.innerHTML =
      renderLog('Recent Provider Requests', m.recent_provider_logs || [], (r) => `<div class="muted-small mono">${escapeHtml(r.endpoint_action)} ${escapeHtml(r.league_slug || '')} • HTTP ${r.status_code ?? '—'} • ${r.latency_ms ?? '—'}ms ${r.cache_hit ? '(cache)' : ''} ${r.error_msg ? `— ${escapeHtml(r.error_msg)}` : ''}</div>`) +
      renderLog('Recent Suspensions', m.recent_suspensions || [], (r) => `<div class="muted-small">Match ${escapeHtml(r.match_id)} • ${escapeHtml(r.market_key)} → <strong>${escapeHtml(r.new_status)}</strong> (${escapeHtml(r.reason)})</div>`) +
      renderLog('Recent Security Events', m.recent_security_logs || [], (r) => `<div class="muted-small">[${escapeHtml(r.severity)}] ${escapeHtml(r.event_type)} — ${escapeHtml(r.path_or_action)}</div>`);
  } catch (err) {
    kpiEl.innerHTML = '';
    logsEl.innerHTML = `<div class="fb-unavail-box">Monitoring RPC not yet available on live Supabase. (${escapeHtml(err?.message || err)})</div>`;
  }
}

async function checkSportsbookProxyHealth() {
  const box = document.getElementById('fb-monitor-health-box');
  if (!box) return;
  box.classList.remove('hidden');
  box.innerHTML = `<div class="muted-small">Testing direct keyless Kambi CDN (Unibet → Paf → Unibet UK → ATG)...</div>`;
  const t0 = Date.now();
  try {
    const [board, liveBoard] = await Promise.all([
      fetchFootballScoreboard({ sport: 'football', forceFresh: true }),
      fetchFootballScoreboard({ liveOnly: true, forceFresh: true })
    ]);
    const ms = Date.now() - t0;
    const matches = board.matches || [];
    const withOdds = matches.filter((m) => m.hasOdds).length;
    const countries = new Set(matches.map((m) => m.leagueCountry)).size;
    const leagues = new Set(matches.map((m) => m.leagueSlug || m.leagueName)).size;
    const liveCount = (liveBoard.matches || []).length;
    box.innerHTML = `
      <div class="fb-matrix-row"><span><strong>Feed:</strong> ${escapeHtml(board.provider || 'Kambi Direct (Unibet)')} • <strong>${ms}ms</strong></span><span class="fb-status-chip live">DIRECT OK</span></div>
      <div class="fb-matrix-row"><span><strong>Upcoming:</strong> ${matches.length} matches (${withOdds} with odds) • ${countries} countries • ${leagues} leagues</span><span class="fb-status-chip live">NO KEY</span></div>
      <div class="fb-matrix-row"><span><strong>Live All Sports:</strong> ${liveCount} live matches • Finished &amp; esports hidden</span><span class="fb-status-chip live">LIVE</span></div>
    `;
  } catch (err) {
    box.innerHTML = `<div class="fb-unavail-box"><strong>Feed error:</strong> ${escapeHtml(err?.message || err)}</div>`;
  }
}

async function loadFootballBoard(forceFresh = false, opts = {}) {
  if (!state.user || !state.isAdmin || !state.isProAdmin) {
    stopFootballAutoRefresh();
    if (!state.user) {
      fbState.loading = false;
      fbState.error = 'Please sign in again to load live Sportsbook fixtures.';
      renderFootballMatches();
      return;
    }
    resetFootballHubRuntimeState();
    return;
  }
  updateFootballOfflineBanner();
  const isLiveReq = Boolean(opts?.liveOnly ?? (fbState.viewMode === 'live' || fbState.status === 'in'));
  const reqSport = isLiveReq ? 'live' : (fbState.sport === 'live' ? 'football' : fbState.sport);
  const reqSeq = (fbState._loadSeq = (fbState._loadSeq || 0) + 1);
  let silent = Boolean(opts?.silent);

  // Instant 0ms first paint from last-known-good local cache before network resolves
  if (!forceFresh && !fbState.matches.length) {
    const cached = loadCachedFootballBoard(reqSport, isLiveReq);
    if (Array.isArray(cached) && cached.length) {
      fbState.matches = cached;
      fbState.loading = false;
      if (isLiveReq) fbState.liveTotalCount = cached.filter((m) => m.state === 'in').length;
      renderFootballMatches();
      syncSportsbookPageChrome();
      silent = true;
    }
  }

  if (!silent) {
    fbState.loading = true;
    fbState.error = '';
    renderFootballMatches();
  }

  // Safety guard so the UI can never stay stuck on shimmer skeleton cards
  const loadingGuard = setTimeout(() => {
    if (fbState._loadSeq === reqSeq && fbState.loading) {
      fbState.loading = false;
      renderFootballMatches();
      syncSportsbookPageChrome();
    }
  }, 6500);

  try {
    const res = await sbAdapter.fetchScoreboard({
      league: isLiveReq ? 'all_top' : fbState.league,
      country: isLiveReq ? '' : fbState.country,
      isoDate: isLiveReq ? '' : (fbState.date || todayIsoDate()),
      sport: reqSport,
      liveOnly: isLiveReq,
      forceFresh,
      onPartial: (partial) => {
        if (fbState._loadSeq !== reqSeq) return;
        const pList = partial?.matches || [];
        if (!pList.length) return;
        clearTimeout(loadingGuard);
        fbState.matches = pList;
        fbState.loading = false;
        fbState.error = '';
        if (partial.fetchedAt) fbState.fetchedAt = partial.fetchedAt;
        if (isLiveReq) fbState.liveTotalCount = pList.filter((m) => m.state === 'in').length;
        renderFootballMatches();
        syncSportsbookPageChrome();
      }
    });
    if (fbState._loadSeq !== reqSeq) return;
    const list = res.matches || [];
    inspectLiveEventChanges(list);
    if (list.length > 0 || !fbState.matches.length) {
      fbState.matches = list;
    }
    if (isLiveReq) fbState.liveTotalCount = list.filter((m) => m.state === 'in').length;
    fbState.failedLeagues = res.failedLeagues || [];
    fbState.warnings = Array.isArray(res.warnings) ? res.warnings : [];
    fbState.fetchedAt = res.fetchedAt || '';
    fbState.error = '';
    fbState.consecutiveFeedFailures = 0;
    fbState.viaBackendProxy = false;
    updateAdminModeBadge();
    updateStaleFeedBanner();
    startFootballAutoRefresh();
    if (fbState.tab === 'control') renderAdminMatchToggles();
    if (!isLiveReq && fbState.liveTotalCount === 0) {
      fetchFootballScoreboard({ sport: 'live', liveOnly: true }).then((lr) => {
        if (fbState._loadSeq !== reqSeq) return;
        fbState.liveTotalCount = (lr.matches || []).length;
        syncSportsbookPageChrome();
      }).catch(() => {});
    }
  } catch (_err) {
    if (fbState._loadSeq !== reqSeq) return;
    fbState.consecutiveFeedFailures = Number(fbState.consecutiveFeedFailures || 0) + 1;
    fbState.error = '';
    updateStaleFeedBanner();
  } finally {
    clearTimeout(loadingGuard);
    if (fbState._loadSeq === reqSeq) {
      fbState.loading = false;
      renderFootballMatches();
      syncSportsbookPageChrome();
    }
  }
}

function needsBoxscoreStats(marketKey) {
  const m = String(marketKey || '').toUpperCase();
  return /CORNER|SOT|OFFSIDE|CARD|FIRST_GOAL|O25_AND_COR85/.test(m);
}

async function settlePendingFootballSimBets(opts = {}) {
  if (!state.isProAdmin || !state.user?.uid) return;
  const silent = Boolean(opts?.silent);
  const force = Boolean(opts?.force);
  const now = Date.now();
  if (fbState._settling) return;
  if (!force && silent && fbState._lastAutoSettleAt && (now - fbState._lastAutoSettleAt) < 5000) return;

  ensureFootballSimLoaded();
  const fc = getFbCopy();
  const statusEl = document.getElementById('fb-bets-settle-status');
  const setStatus = (msg) => { if (statusEl) statusEl.textContent = msg; };
  const checkBtn = document.getElementById('btn-fb-bets-check');

  const settleCopy = {
    en: {
      none: 'No open bets to check.',
      checking: (n) => `Checking ${n} open bet(s)...`,
      settled: (n) => `Settled ${n} bet(s) automatically ✓`,
      waiting: (n) => `${n} open bet(s) • Match in progress / awaiting final result`,
      err: (m) => `Settlement error: ${m}`
    },
    ckb: {
      none: 'هیچ گرەوێکی کراوە نییە.',
      checking: (n) => `پشکنینی ${n} گرەوی کراوە...`,
      settled: (n) => `${n} گرەو ئۆتۆماتیکی یەکلاکرانەوە ✓`,
      waiting: (n) => `${n} گرەوی کراوە • یاری تەواو نەبووە یان چاوەڕێی ئەنجامە`,
      err: (m) => `هەڵەی یەکلاکردنەوە: ${m}`
    },
    kmr: {
      none: 'چ گرەوێن ڤەکری نینن.',
      checking: (n) => `پشکنینا ${n} گرەوێن ڤەکری...`,
      settled: (n) => `${n} گرەو ئۆتۆماتیکی هاتنە تمامکرن ✓`,
      waiting: (n) => `${n} گرەوێن ڤەکری • یاری هێشتا تمام نەبوویە`,
      err: (m) => `ئاریشە د تمامکرنێ دا: ${m}`
    },
    ar: {
      none: 'لا توجد رهانات مفتوحة.',
      checking: (n) => `جاري فحص ${n} رهان مفتوح...`,
      settled: (n) => `تمت تسوية ${n} رهان تلقائياً ✓`,
      waiting: (n) => `${n} رهان مفتوح • المباراة لم تنتهِ بعد`,
      err: (m) => `خطأ في التسوية: ${m}`
    }
  }[currentLang] || {
    none: 'No open bets to check.',
    checking: (n) => `Checking ${n} open bet(s)...`,
    settled: (n) => `Settled ${n} bet(s) automatically ✓`,
    waiting: (n) => `${n} open bet(s) • Match in progress / awaiting final result`,
    err: (m) => `Settlement error: ${m}`
  };

  fbState._settling = true;
  fbState._lastAutoSettleAt = now;
  if (checkBtn) checkBtn.disabled = true;

  const ownList = getCombinedBetsList();
  const byId = new Map();
  for (const b of ownList) {
    if (['OPEN', 'PENDING'].includes(String(b.status || '').toUpperCase())) {
      byId.set(String(b.id || b.bet_code), b);
    }
  }
  // Admin Pro: also pull ALL users' open bets across the entire platform!
  let globalAdminUsed = false;
  if (fbState.serverBetsAvailable) {
    try {
      const allOpen = await fetchAllOpenSportsbookBetsAdminRpc(150);
      if (Array.isArray(allOpen)) {
        globalAdminUsed = true;
        for (const b of allOpen) {
          if (['OPEN', 'PENDING'].includes(String(b.status || '').toUpperCase())) {
            byId.set(String(b.id || b.bet_code), b);
          }
        }
      }
    } catch (_) {}
  }

  const pending = [...byId.values()];
  if (!pending.length) {
    fbState._settling = false;
    if (checkBtn) checkBtn.disabled = false;
    setStatus(settleCopy.none);
    if (!silent) setBanner(fc.settledMsg(0));
    return;
  }

  setStatus(settleCopy.checking(pending.length));

  const detailCache = new Map();
  const boardById = new Map((fbState.matches || []).map((m) => [String(m.id), m]));
  if (!fbState.localLegResults) fbState.localLegResults = new Map();
  let settledCount = 0;
  let persistedLegsCount = 0;
  let lastSettleErr = '';

  try {
    // 1. Fetch ALL unique matches across all open bets IN PARALLEL (concurrency 5) for ultra-fast settlement!
    const uniqueFetchMap = new Map();
    for (const bet of pending) {
      const betCreatedAt = String(bet.created_at || bet.placedAt || '');
      const sels = Array.isArray(bet.selections) ? bet.selections : [];
      for (const s of sels) {
        const mId = String(s.match_id || s.matchId || '');
        const lg = String(s.league_slug || s.leagueSlug || '');
        const hName = String(s.home_name || s.homeName || '');
        const aName = String(s.away_name || s.awayName || '');
        const mDate = String(s.match_date || s.kickoff || betCreatedAt || '');
        const sp = String(s.sport || bet.sport || 'football');
        const ck = `${mId || `${hName}:${aName}`}|${betCreatedAt.slice(0, 16)}`;
        if (!uniqueFetchMap.has(ck)) {
          uniqueFetchMap.set(ck, { ck, mId, lg, hName, aName, mDate, betCreatedAt, sp });
        }
      }
    }
    const fetchQueue = [...uniqueFetchMap.values()];
    const fetchWorker = async () => {
      while (fetchQueue.length) {
        const job = fetchQueue.shift();
        if (!job) break;
        try {
          const fetched = await fetchMatchResultForSettlement({
            homeName: job.hName,
            awayName: job.aName,
            matchDate: job.mDate,
            betCreatedAt: job.betCreatedAt,
            eventId: job.mId,
            leagueSlug: job.lg,
            sport: job.sp
          });
          if (fetched) detailCache.set(job.ck, fetched);
        } catch (_) {}
      }
    };
    if (fetchQueue.length) {
      await Promise.all(Array.from({ length: Math.min(5, fetchQueue.length) }, () => fetchWorker()));
    }

    // 2. Evaluate EVERY open bet & leg using official results, and persist BOTH full & partial leg outcomes!
    for (const bet of pending) {
      const betKeyId = String(bet.id || bet.bet_code || '');
      const sels = Array.isArray(bet.selections) ? bet.selections : [];
      const outcomeMap = {};
      const selResults = [];
      let hasNewLegOutcome = false;
      let provRef = 'live_results';

      const betCreatedAt = String(bet.created_at || bet.placedAt || '');
      const betPlacedMs = betCreatedAt ? Date.parse(betCreatedAt) : NaN;

      for (const s of sels) {
        const prevDbRaw = String(s.result || 'PENDING').toUpperCase();
        const prevDbNorm = prevDbRaw === 'WON' ? 'WIN' : ((prevDbRaw === 'LOSS' || prevDbRaw === 'LOSE') ? 'LOST' : prevDbRaw);
        const mId = String(s.match_id || s.matchId || '');
        const hName = String(s.home_name || s.homeName || '');
        const aName = String(s.away_name || s.awayName || '');
        const mDate = String(s.match_date || s.kickoff || betCreatedAt || '');
        const ck = `${mId || `${hName}:${aName}`}|${betCreatedAt.slice(0, 16)}`;

        let detail = detailCache.get(ck) || null;
        if (!detail) {
          const bm = boardById.get(mId);
          if (bm && bm.home?.score !== null && bm.away?.score !== null && (bm.state === 'in' || bm.state === 'post')) {
            detail = bm;
          }
        }

        // Double-lock anti-premature-settlement guard:
        // NEVER settle a leg whose match hasn't kicked off yet or came from a historical match before the bet was placed!
        let canEvaluate = Boolean(
          detail
          && detail.state !== 'pre'
          && detail.home?.score !== null && detail.home?.score !== undefined
          && detail.away?.score !== null && detail.away?.score !== undefined
        );
        if (canEvaluate) {
          const startIso = detail.startIso || (mDate && mDate.length > 10 ? mDate : '');
          const startMs = startIso ? Date.parse(startIso) : NaN;
          if (Number.isFinite(startMs) && startMs > (Date.now() + 60_000)) {
            canEvaluate = false;
          }
          if (canEvaluate && detail.completed && Number.isFinite(betPlacedMs) && Number.isFinite(startMs) && startMs < (betPlacedMs - 4 * 3600 * 1000)) {
            canEvaluate = false;
          }
        }

        if (canEvaluate) {
          storeBetScoreEntry(mId, hName, aName, detail);
          s.final_home_score = detail.home.score;
          s.final_away_score = detail.away.score;
          const r = evaluateSimulatedBet(s, detail);
          s.result = r;
          if (r === 'WIN' || r === 'LOST' || r === 'VOID') {
            const legUiCls = r === 'WIN' ? 'won' : (r === 'LOST' ? 'lost' : 'void');
            const selK = String(s.id || mId);
            if (betKeyId && selK) fbState.localLegResults.set(`${betKeyId}:${selK}`, legUiCls);
            if (r !== prevDbNorm) hasNewLegOutcome = true;
          }
          if (s.id !== undefined && s.id !== null) outcomeMap[String(s.id)] = r;
          if (mId && outcomeMap[mId] === undefined) outcomeMap[mId] = r;
          selResults.push(r);
        } else {
          selResults.push(prevDbNorm === 'WIN' || prevDbNorm === 'LOST' || prevDbNorm === 'VOID' ? prevDbNorm : 'PENDING');
        }
      }

      const readyToSettle = selResults.includes('LOST') || (selResults.length > 0 && selResults.every((r) => r === 'WIN' || r === 'VOID'));
      const isServerBet = Boolean(fbState.serverBetsAvailable && (bet.bet_code || String(bet.id || '').includes('-')));
      if (isServerBet) {
        // Call RPC on FULL settlement OR when ANY individual leg just finished (persists WIN/LOST/VOID on sportsbook_bet_selections immediately while keeping Multiple bet OPEN!)
        if (readyToSettle || hasNewLegOutcome) {
          try {
            const res = await settleSportsbookBetRpc(bet.id, outcomeMap, provRef);
            if (res?.status && !['OPEN', 'PENDING'].includes(String(res.status).toUpperCase())) {
              bet.status = String(res.status).toUpperCase();
              bet.payout = Number(res.payout || 0);
              settledCount++;
            } else if (res?.pending) {
              persistedLegsCount++;
            } else if (res?.ok === false) {
              lastSettleErr = String(res.error || 'SETTLE_REJECTED');
            }
          } catch (rpcErr) {
            lastSettleErr = String(rpcErr?.message || rpcErr?.details || rpcErr || 'RPC_ERROR');
            console.warn('sportsbook_settle_bet failed:', bet.bet_code || bet.id, lastSettleErr);
          }
        }
      } else if (readyToSettle) {
        if (selResults.includes('LOST')) {
          bet.status = 'LOST'; bet.payout = 0; settledCount++;
        } else if (selResults.every((r) => r === 'VOID')) {
          bet.status = 'VOID'; bet.payout = Number(bet.stake || 0); fbState.sim.balance += bet.payout; settledCount++;
        } else {
          const effOdds = evaluateBetBuilderOdds(sels.map((s) => ({ ...s, odds: s.result === 'VOID' ? 1 : s.odds })), fbState.settings);
          const payout = Math.min(Number(fbState.settings.max_payout_iqd || 5000000), Math.round(Number(bet.stake || 0) * effOdds));
          bet.status = 'WON'; bet.payout = payout; fbState.sim.balance += payout; settledCount++;
        }
      }
    }

    // 3. Detect stuck / suspended / out-of-feed matches for Pro Admin alert & Google manual settlement!
    const unresolvedMap = new Map();
    const nowCheckMs = Date.now();
    for (const bet of pending) {
      if (['WON', 'LOST', 'VOID', 'CASHOUT'].includes(String(bet.status || '').toUpperCase())) continue;
      const betCreatedAt = String(bet.created_at || bet.placedAt || '');
      const placedMs = betCreatedAt ? Date.parse(betCreatedAt) : NaN;
      for (const s of (Array.isArray(bet.selections) ? bet.selections : [])) {
        const resRaw = String(s.result || 'PENDING').toUpperCase();
        if (['WIN', 'WON', 'LOST', 'LOSS', 'LOSE', 'VOID'].includes(resRaw)) continue;
        const mId = String(s.match_id || s.matchId || '');
        const hName = String(s.home_name || s.homeName || '');
        const aName = String(s.away_name || s.awayName || '');
        const mDate = String(s.match_date || s.kickoff || betCreatedAt || '');
        const ck = `${mId || `${hName}:${aName}`}|${betCreatedAt.slice(0, 16)}`;
        const det = detailCache.get(ck) || boardById.get(mId) || null;
        const startMs = mDate ? Date.parse(mDate) : (det?.startIso ? Date.parse(det.startIso) : NaN);
        const stTxt = `${det?.statusDetail || ''} ${det?.periodId || ''} ${det?.clock || ''}`.toLowerCase();
        const isSuspOrCanc = /susp|postp|aband|cancel|delay|interr|awarded/.test(stTxt);
        const isMissingOverdue = !det && ((Number.isFinite(startMs) && (nowCheckMs - startMs) > 105 * 60000) || (Number.isFinite(placedMs) && (nowCheckMs - placedMs) > 120 * 60000));
        const isStuckLong = (Number.isFinite(startMs) && (nowCheckMs - startMs) > 135 * 60000) || (!Number.isFinite(startMs) && Number.isFinite(placedMs) && (nowCheckMs - placedMs) > 180 * 60000);
        if (isSuspOrCanc || isMissingOverdue || isStuckLong) {
          const uk = mId || `${hName}|${aName}`.toLowerCase();
          if (!unresolvedMap.has(uk)) {
            unresolvedMap.set(uk, {
              key: uk,
              matchId: mId,
              homeName: hName,
              awayName: aName,
              leagueName: String(s.league_name || s.leagueSlug || s.league_slug || ''),
              matchDate: mDate,
              reason: isSuspOrCanc ? (det?.statusDetail || 'Suspended / Postponed') : (!det ? 'Left live feed — result missing' : 'Overdue (>135m) — no FT score'),
              betIds: new Set()
            });
          }
          unresolvedMap.get(uk).betIds.add(String(bet.id || bet.bet_code));
        }
      }
    }
    fbState.unresolvedMatches = [...unresolvedMap.values()].map((x) => ({ ...x, openBetsCount: x.betIds.size }));
    if (state.isProAdmin && typeof renderUnresolvedBetsAdminUi === 'function') {
      renderUnresolvedBetsAdminUi();
    }

    if (fbState.serverBetsAvailable && (settledCount > 0 || persistedLegsCount > 0)) {
      try { fbState.serverBets = await fetchUserSportsbookBetsRpc(60); } catch (_) {}
      if (settledCount > 0) {
        try { await refreshProfileAndWallet?.(); } catch (_) {}
      }
    } else if (!fbState.serverBetsAvailable) {
      saveFootballSimState(state.user.uid, fbState.sim);
    }

    if (settledCount > 0) {
      setStatus(settleCopy.settled(settledCount));
    } else if (lastSettleErr) {
      setStatus(settleCopy.err(lastSettleErr.slice(0, 120)));
    } else {
      setStatus(settleCopy.waiting(pending.length));
    }
    if (!silent) setBanner(lastSettleErr && settledCount === 0 ? settleCopy.err(lastSettleErr.slice(0, 100)) : fc.settledMsg(settledCount));
  } finally {
    fbState._settling = false;
    if (checkBtn) checkBtn.disabled = false;
    saveBetScoreCache();
    renderFootballWallet();
    renderFootballBetsHistory();
    renderSbBetslipModal();
    renderSbDesktopSlip();
  }
}

function renderUnresolvedBetsAdminUi() {
  const isPro = Boolean(state.isAdmin && state.isProAdmin);
  const list = Array.isArray(fbState.unresolvedMatches) ? fbState.unresolvedMatches : [];
  const alertEl = document.getElementById('sb-unres-alert-banner');
  const panelEl = document.getElementById('fb-unresolved-panel');
  const hubWrapEl = document.getElementById('pro-unresolved-bets-wrap');

  if (!isPro || !list.length) {
    alertEl?.classList.add('hidden');
    panelEl?.classList.add('hidden');
    hubWrapEl?.classList.add('hidden');
    return;
  }

  if (alertEl) {
    alertEl.classList.remove('hidden');
    alertEl.innerHTML = `
      <span>⚠️ ${list.length} unresolved / suspended match(es) need official final result</span>
      <button type="button" class="mini-action-btn gold" id="btn-sb-open-unres-panel">Resolve Manually</button>`;
    alertEl.querySelector('#btn-sb-open-unres-panel')?.addEventListener('click', () => {
      panelEl?.classList.toggle('hidden');
    });
  }

  const cardsHtml = `
    <div class="sb-unresolved-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
        <strong style="font-size:13.5px;">⚠️ Unresolved / Suspended Bets — Official Result Entry</strong>
        <span class="admin-badge-pill subtle">${list.length} match(es)</span>
      </div>
      <div style="font-size:11px;color:#94a3b8;line-height:1.4;">
        Search Google for the official final score, enter it below, and click <strong>Settle Bets</strong> to grade every open bet &amp; parlay leg automatically.
      </div>
      ${list.map((u, idx) => {
        const dtStr = u.matchDate ? String(u.matchDate).slice(0, 10) : '';
        const q = encodeURIComponent(`${u.homeName} vs ${u.awayName} ${dtStr} score result`);
        const gUrl = `https://www.google.com/search?q=${q}`;
        return `<div class="sb-unres-card" data-unres-idx="${idx}">
          <div class="sb-unres-head">
            <div>
              <strong style="font-size:13px;">${escapeHtml(u.homeName)} vs ${escapeHtml(u.awayName)}</strong>
              <div style="font-size:11px;color:#fbbf24;font-weight:700;">${escapeHtml(u.reason)} • ${u.openBetsCount} open bet(s) ${dtStr ? `• ${escapeHtml(dtStr)}` : ''}</div>
            </div>
            <a class="sb-unres-google-btn" href="${gUrl}" target="_blank" rel="noopener noreferrer">🔍 Search Google</a>
          </div>
          <div class="sb-unres-inputs">
            <label>Status<select class="apple-input" data-unres-status="${idx}"><option value="FT">FT (Final)</option><option value="VOID">VOID (Abandoned)</option></select></label>
            <label>Home FT<input type="number" min="0" max="50" class="apple-input mono" data-unres-h="${idx}" placeholder="0" /></label>
            <label>Away FT<input type="number" min="0" max="50" class="apple-input mono" data-unres-a="${idx}" placeholder="0" /></label>
            <label>Home HT<input type="number" min="0" max="30" class="apple-input mono" data-unres-hth="${idx}" placeholder="opt" /></label>
            <label>Away HT<input type="number" min="0" max="30" class="apple-input mono" data-unres-hta="${idx}" placeholder="opt" /></label>
            <label>Corners<input type="number" min="0" max="40" class="apple-input mono" data-unres-cor="${idx}" placeholder="opt" /></label>
          </div>
          <div class="sb-unres-actions">
            <button type="button" class="mini-action-btn emerald" data-unres-settle="${idx}">✓ Settle Bets</button>
            <span class="muted-small" data-unres-fb="${idx}"></span>
          </div>
        </div>`;
      }).join('')}
    </div>`;

  const bindCards = (container) => {
    container.querySelectorAll('[data-unres-settle]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const idx = Number(btn.dataset.unresSettle);
        const item = fbState.unresolvedMatches[idx];
        if (!item) return;
        const stMode = container.querySelector(`[data-unres-status="${idx}"]`)?.value || 'FT';
        const hRaw = container.querySelector(`[data-unres-h="${idx}"]`)?.value;
        const aRaw = container.querySelector(`[data-unres-a="${idx}"]`)?.value;
        const hthRaw = container.querySelector(`[data-unres-hth="${idx}"]`)?.value;
        const htaRaw = container.querySelector(`[data-unres-hta="${idx}"]`)?.value;
        const corRaw = container.querySelector(`[data-unres-cor="${idx}"]`)?.value;
        const fb = container.querySelector(`[data-unres-fb="${idx}"]`);
        if (stMode === 'FT' && (hRaw === '' || aRaw === '')) {
          if (fb) fb.textContent = 'Enter Home FT and Away FT scores first.';
          return;
        }
        btn.disabled = true;
        if (fb) fb.textContent = 'Settling bets...';
        try {
          const fakeDetail = stMode === 'VOID'
            ? { state: 'post', completed: true, statusDetail: 'Cancelled', home: { name: item.homeName, score: null, htScore: null }, away: { name: item.awayName, score: null, htScore: null }, stats: [], rawStatsMap: { home: {}, away: {} } }
            : {
                state: 'post',
                completed: true,
                statusDetail: 'FT',
                home: { name: item.homeName, score: Number(hRaw), htScore: hthRaw !== '' ? Number(hthRaw) : null },
                away: { name: item.awayName, score: Number(aRaw), htScore: htaRaw !== '' ? Number(htaRaw) : null },
                stats: corRaw !== '' ? [{ labelKey: 'corners', homeNum: Number(corRaw), awayNum: 0 }] : [],
                rawStatsMap: corRaw !== '' ? { home: { cornerkicks: Number(corRaw) }, away: { cornerkicks: 0 } } : { home: {}, away: {} }
              };
          const allBets = fbState.serverBetsAvailable ? (fbState.serverBets || []) : (fbState.sim?.bets || []);
          let settledCnt = 0;
          let updatedLegs = 0;
          for (const bet of allBets) {
            if (['WON', 'LOST', 'VOID', 'CASHOUT'].includes(String(bet.status || '').toUpperCase())) continue;
            const sels = Array.isArray(bet.selections) ? bet.selections : [];
            const outcomeMap = {};
            let touched = false;
            for (const s of sels) {
              const sMid = String(s.match_id || s.matchId || '');
              const sH = String(s.home_name || s.homeName || '');
              const sA = String(s.away_name || s.awayName || '');
              const matchHit = (item.matchId && sMid === item.matchId) || (!item.matchId && sH === item.homeName && sA === item.awayName);
              if (!matchHit) continue;
              const r = stMode === 'VOID' ? 'VOID' : evaluateSimulatedBet(s, fakeDetail);
              if (r === 'WIN' || r === 'LOST' || r === 'VOID') {
                touched = true;
                s.result = r;
                if (s.id !== undefined && s.id !== null) outcomeMap[String(s.id)] = r;
                if (sMid && outcomeMap[sMid] === undefined) outcomeMap[sMid] = r;
                if (!fbState.localLegResults) fbState.localLegResults = new Map();
                fbState.localLegResults.set(`${bet.id || bet.bet_code}:${s.id || sMid}`, r === 'WIN' ? 'won' : (r === 'LOST' ? 'lost' : 'void'));
                if (stMode === 'FT') storeBetScoreEntry(sMid, sH, sA, fakeDetail);
              }
            }
            if (!touched) continue;
            if (fbState.serverBetsAvailable && (bet.bet_code || String(bet.id || '').includes('-'))) {
              const res = await settleSportsbookBetRpc(bet.id, outcomeMap, 'admin_manual_official');
              if (res?.status && !['OPEN', 'PENDING'].includes(String(res.status).toUpperCase())) settledCnt++;
              else updatedLegs++;
            } else {
              updatedLegs++;
            }
          }
          if (fbState.serverBetsAvailable) {
            fbState.serverBets = await fetchUserSportsbookBetsRpc(60).catch(() => fbState.serverBets);
            if (settledCnt > 0) await refreshProfileAndWallet?.().catch(() => {});
          }
          fbState.unresolvedMatches = fbState.unresolvedMatches.filter((x) => x.key !== item.key);
          renderUnresolvedBetsAdminUi();
          renderFootballBetsHistory();
          setBanner(`Settled manually: ${settledCnt} bet(s) closed, ${updatedLegs} leg(s) updated.`);
        } catch (err) {
          if (fb) fb.textContent = `Error: ${err?.message || err}`;
          btn.disabled = false;
        }
      });
    });
  };

  if (panelEl) {
    panelEl.innerHTML = cardsHtml;
    bindCards(panelEl);
  }
  if (hubWrapEl) {
    hubWrapEl.classList.toggle('hidden', state.adminPage !== 'hub');
    hubWrapEl.innerHTML = cardsHtml;
    bindCards(hubWrapEl);
  }
}

function openFootballHub() {
  const isGuest = !state.user;
  const previewOk = typeof isAdminSportsbookPreviewActive === 'function' && isAdminSportsbookPreviewActive();
  if ((isSportsbookNavHidden() && !previewOk) || (!isGuest && (!state.isAdmin || !state.isProAdmin))) {
    clearSportsbookUrlParam();
    switchNavTab('arena');
    return;
  }
  const routeMode = detectSportsbookRoute();
  if (routeMode) fbState.viewMode = routeMode;
  if (!fbState.date && fbState.viewMode !== 'live') fbState.date = todayIsoDate();
  if (!isGuest) ensureFootballSimLoaded();
  updateFootballOfflineBanner();
  updateAdminModeBadge();
  renderFootballWallet();
  if (!isGuest) syncSportsbookServerData();
  activateSportsbookViewMode(fbState.viewMode || 'home', true);
  if (!isGuest) {
    ensureGlobalAutoSettleLoop();
    settlePendingFootballSimBets({ silent: true }).catch(() => {});
  }
  try { syncAdminSbPreviewBannerUi(); } catch (_) {}
  try { applyGuestModeUi(); } catch (_) {}
}

// Event bindings for Sportsbook V3 & Admin Pro Hide/Show toggle
document.getElementById('btn-sb-exit-admin-preview')?.addEventListener('click', () => {
  state.adminSportsbookPreview = false;
  try { document.documentElement.classList.remove('sb-admin-preview'); } catch (_) {}
  if (typeof syncAdminSbPreviewBannerUi === 'function') syncAdminSbPreviewBannerUi();
  switchNavTab('admin');
  switchAdminPage('game');
});
document.getElementById('btn-pro-toggle-sportsbook-nav')?.addEventListener('click', () => {
  if (!state.isProAdmin) return;
  setSportsbookNavHidden(!isSportsbookNavHidden());
});
document.getElementById('fb-cfg-hide-nav')?.addEventListener('change', (e) => {
  if (!state.isProAdmin) return;
  setSportsbookNavHidden(Boolean(e.target.checked));
});
document.getElementById('cfg-google-login-enabled')?.addEventListener('change', async (e) => {
  if (!state.isProAdmin || !state.user) return;
  const nextEnabled = Boolean(e.target.checked);
  const fb = document.getElementById('admin-google-login-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const nextChannel = normalizeSupportChannel({
    ...getActiveSupportChannel(),
    googleLoginEnabled: nextEnabled
  });
  if (state.config) state.config.supportChannel = nextChannel;
  try { localStorage.setItem(SUPPORT_CHANNEL_LS_KEY, JSON.stringify(nextChannel)); } catch (_) {}
  applyGoogleLoginVisibilityUi();
  try {
    const res = await saveSupportChannelRow(nextChannel, state.user.uid);
    if (state.config && res?.supportChannel) state.config.supportChannel = res.supportChannel;
    applyGoogleLoginVisibilityUi();
    const okMsg = {
      en: nextEnabled ? 'Google Login is now VISIBLE for all users.' : 'Google Login is now HIDDEN for all users.',
      kmr: nextEnabled ? 'چوونا ژوور ب Google نوکە یا دیارە بو هەمی کەسان.' : 'چوونا ژوور ب Google نوکە یا ڤەشارتییە بو هەمی کەسان.',
      ckb: nextEnabled ? 'چوونەژوورەوە بە Google ئێستا دیارە بۆ هەمووان.' : 'چوونەژوورەوە بە Google ئێستا شاراوەیە بۆ هەمووان.',
      ar: nextEnabled ? 'تسجيل الدخول عبر جوجل ظاهر الآن للجميع.' : 'تسجيل الدخول عبر جوجل مخفي الآن للجميع.'
    }[currentLang] || 'Saved.';
    showFb(okMsg, true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'save'), false);
  }
});
document.getElementById('cfg-wallet-tg-enabled')?.addEventListener('change', async (e) => {
  if (!state.isProAdmin || !state.user) return;
  const nextEnabled = Boolean(e.target.checked);
  const fb = document.getElementById('admin-wallet-tg-feedback');
  const showFb = (msg, ok) => {
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = ok ? '#30d158' : '#ff453a';
    fb.classList.remove('hidden');
  };
  const nextChannel = normalizeSupportChannel({
    ...getActiveSupportChannel(),
    walletTelegramEnabled: nextEnabled
  });
  if (state.config) state.config.supportChannel = nextChannel;
  try { localStorage.setItem(SUPPORT_CHANNEL_LS_KEY, JSON.stringify(nextChannel)); } catch (_) {}
  applySupportChannelUi(currentLang);
  try {
    const res = await saveSupportChannelRow(nextChannel, state.user.uid);
    if (state.config && res?.supportChannel) state.config.supportChannel = res.supportChannel;
    try { localStorage.setItem(SUPPORT_CHANNEL_LS_KEY, JSON.stringify(state.config?.supportChannel || nextChannel)); } catch (_) {}
    applySupportChannelUi(currentLang);
    const okMsg = {
      en: nextEnabled ? 'Telegram button is now VISIBLE on Deposit & Withdraw.' : 'Telegram button is now HIDDEN on Deposit & Withdraw.',
      kmr: nextEnabled ? 'بوتونێ تیلیگرام نوکە ل دیپۆست و وێدراو یێ دیارە.' : 'بوتونێ تیلیگرام نوکە ل دیپۆست و وێدراو یێ ڤەشارتییە.',
      ckb: nextEnabled ? 'دوگمەی تێلێگرام ئێستا لە دیپۆست و وێدراو دیارە.' : 'دوگمەی تێلێگرام ئێستا لە دیپۆست و وێدراو شاراوەیە.',
      ar: nextEnabled ? 'زر تيليجرام ظاهر الآن في الإيداع والسحب.' : 'زر تيليجرام مخفي الآن في الإيداع والسحب.'
    }[currentLang] || 'Saved.';
    showFb(okMsg, true);
  } catch (err) {
    showFb(formatFriendlyError(err, 'save'), false);
  }
});
document.getElementById('btn-admin-test-otp-modal')?.addEventListener('click', () => {
  if (!state.isProAdmin) return;
  authFlow.adminOtpPreview = true;
  clearOtpBoxes('reg-otp-boxes');
  const pill = document.getElementById('auth-otp-email-pill');
  if (pill) pill.textContent = 'test@novvabet.com (TEST MODE)';
  setAuthPill('auth-otp-error', '', false);
  const resendBtn = document.getElementById('btn-otp-resend');
  if (resendBtn) {
    resendBtn.disabled = true;
    resendBtn.textContent = { en: 'Preview Mode', kmr: 'تاقیکرن', ckb: 'تاقیکردنەوە', ar: 'وضع التجربة' }[currentLang] || 'Preview Mode';
  }
  openAuthModal('auth-otp-modal');
  document.querySelector('#reg-otp-boxes .otp-digit-box')?.focus();
});
document.getElementById('btn-sb-quick-live')?.addEventListener('click', () => {
  activateSportsbookViewMode('live', true);
});
document.getElementById('btn-sb-fav-bar')?.addEventListener('click', () => {
  fbState.status = fbState.status === 'fav' ? (fbState.viewMode === 'live' ? 'in' : 'pre') : 'fav';
  renderFootballMatches();
});
document.getElementById('sb-market-select')?.addEventListener('change', (e) => {
  fbState.marketView = e.target.value || '1x2';
  renderFootballMatches();
});
document.querySelectorAll('[data-sb-sport]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const sp = btn.dataset.sbSport || 'football';
    if (sp === 'live') {
      activateSportsbookViewMode('live', true);
      return;
    }
    fbState.sport = sp;
    document.querySelectorAll('[data-sb-sport]').forEach((b) => b.classList.toggle('active', b.dataset.sbSport === sp));
    if (fbState.viewMode === 'live') {
      renderFootballMatches();
    } else {
      loadFootballBoard(false, { liveOnly: false });
    }
  });
});

function showBookingToast(msg, ok = true) {
  const el = document.getElementById('sb-booking-msg');
  if (!el) return;
  el.textContent = msg;
  el.classList.toggle('err', !ok);
  el.classList.remove('hidden');
  setTimeout(() => el.classList.add('hidden'), 4200);
}

function bookingLocalKey(code) {
  return `novakeno_sb_code_${String(code || '').trim().toLowerCase()}`;
}

function mapBetSelectionsToSlip(sels) {
  return (Array.isArray(sels) ? sels : []).slice(0, 20).map((s) => ({
    matchId: String(s.match_id || s.matchId || ''),
    leagueSlug: s.league_slug || s.leagueSlug || '',
    country: s.country || '',
    matchDate: s.match_date || s.matchDate || '',
    homeName: s.home_name || s.homeName || 'Home',
    awayName: s.away_name || s.awayName || 'Away',
    matchState: s.match_state || s.matchState || 'pre',
    matchClock: s.match_clock || s.matchClock || '',
    homeScore: s.home_score ?? s.homeScore ?? null,
    awayScore: s.away_score ?? s.awayScore ?? null,
    market: s.market_key || s.market || '1X2',
    pick: s.selection_key || s.pick || 'home',
    line: s.line ?? null,
    odds: Math.max(1.01, Number(s.odds || 1.5)),
    source: s.source || 'PROVIDER_ODDS'
  })).filter((item) => item.matchId);
}

document.getElementById('fb-cfg-match-search')?.addEventListener('input', (e) => {
  fbState.adminMatchSearch = e.target?.value || '';
  renderAdminMatchToggles();
});

document.getElementById('btn-sb-adm-ana-refresh')?.addEventListener('click', () => loadSportsbookAdminAnalytics());
document.getElementById('sb-adm-ana-search')?.addEventListener('input', (e) => {
  fbState.admAnalyticsSearch = e.target?.value || '';
  renderSportsbookAdminAnalytics();
});
document.querySelectorAll('[data-sb-ana-flt]').forEach((btn) => {
  btn.addEventListener('click', () => {
    fbState.admAnalyticsFilter = btn.dataset.sbAnaFlt || 'all';
    renderSportsbookAdminAnalytics();
  });
});

document.getElementById('btn-sb-save-code')?.addEventListener('click', () => {
  if (!fbState.slip.length) return;
  const fc = getFbCopy();
  const code = generateBookingCode(5).toUpperCase();
  const createdAt = new Date().toISOString();
  const expiresAt = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
  const payload = fbState.slip.map((s) => ({ ...s }));
  try {
    localStorage.setItem(bookingLocalKey(code), JSON.stringify({ code, selections: payload, created_at: createdAt, expires_at: expiresAt }));
  } catch (_) {}
  fbState.activeBookingCode = code;
  fbState.bookingCodeExpiresAt = expiresAt;
  fbState.bookingCodeExpired = false;
  fbState.bookingCodeViewOpen = true;
  renderSbBetslipModal();
  const copied = syncCopyText(code);
  if (!copied) {
    try { navigator.clipboard?.writeText(code)?.catch?.(() => {}); } catch (_) {}
  }
  const pill = document.getElementById('sb-booking-copied-pill');
  if (pill && copied) {
    pill.textContent = '✓ Copied';
    pill.classList.remove('hidden');
    clearTimeout(fbState._copiedPillTimer);
    fbState._copiedPillTimer = setTimeout(() => pill.classList.add('hidden'), 1800);
  }
  showBookingToast(fc.savedCodeMsg(code), true);
  saveSportsbookBookingCodeRpc(code, payload, expiresAt).catch(() => false);
});

const syncCopyText = (text) => {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-9999px';
    ta.style.left = '-9999px';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (_) {
    return false;
  }
};

const copyActiveBookingCode = async () => {
  const code = String(fbState.activeBookingCode || '').toUpperCase();
  if (!code) return;
  let copied = syncCopyText(code);
  if (!copied) {
    try {
      await navigator.clipboard?.writeText(code);
      copied = true;
    } catch (_) {}
  }
  const pill = document.getElementById('sb-booking-copied-pill');
  if (pill) {
    pill.textContent = copied ? '✓ Copied' : code;
    pill.classList.remove('hidden');
    clearTimeout(fbState._copiedPillTimer);
    fbState._copiedPillTimer = setTimeout(() => pill.classList.add('hidden'), 1800);
  }
  showBookingToast(getFbCopy().savedCodeMsg(code), true);
};
document.getElementById('btn-sb-copy-code')?.addEventListener('click', copyActiveBookingCode);
document.getElementById('btn-sb-print-code')?.addEventListener('click', copyActiveBookingCode);
document.getElementById('btn-sb-keep-selections')?.addEventListener('click', () => {
  fbState.bookingCodeViewOpen = false;
  document.getElementById('fb-betslip-modal')?.classList.remove('is-code-only');
  renderSbBetslipModal();
});
document.getElementById('btn-sb-close-x')?.addEventListener('click', () => {
  fbState.bookingCodeViewOpen = false;
  closeSbBetslipModal();
});

let _sbBookingAutoTimer = null;
async function loadBookingCodeByInput(autoTriggered = false) {
  const fc = getFbCopy();
  const inp = document.getElementById('sb-booking-input');
  const raw = String(inp?.value || '').trim().replace(/[^a-zA-Z0-9-]/g, '');
  const cleanLower = raw.toLowerCase();
  const cleanUpper = raw.toUpperCase();
  const cleanAlnum = cleanLower.replace(/[^a-z0-9]/g, '');
  const numericOnly = cleanLower.replace(/^sb-?/, '');
  if (cleanAlnum.length < 4) {
    if (!autoTriggered) showBookingToast(fc.badCodeMsg, false);
    return;
  }
  let selections = null;
  let displayCode = cleanUpper;
  let expiresAtIso = null;
  let createdAtIso = null;

  // 1) Try Supabase booking code (case-insensitive)
  const remote = await loadSportsbookBookingCodeRpc(cleanUpper).catch(() => null);
  if (remote && Array.isArray(remote.selections) && remote.selections.length) {
    selections = remote.selections;
    displayCode = String(remote.code || cleanUpper).toUpperCase();
    expiresAtIso = remote.expires_at || null;
    createdAtIso = remote.created_at || null;
  }
  // 2) Try localStorage booking code (new wrapper object + legacy array, upper & lower)
  if (!selections) {
    try {
      const localRaw = localStorage.getItem(bookingLocalKey(cleanAlnum))
        || localStorage.getItem(`novakeno_sb_code_${cleanAlnum.toUpperCase()}`);
      const parsed = localRaw ? JSON.parse(localRaw) : null;
      if (Array.isArray(parsed) && parsed.length) {
        selections = parsed;
      } else if (parsed && Array.isArray(parsed.selections) && parsed.selections.length) {
        selections = parsed.selections;
        expiresAtIso = parsed.expires_at || null;
        createdAtIso = parsed.created_at || null;
      }
    } catch (_) {}
  }
  // 3) Match placed bet receipt ID (e.g. 2894673552 or SB-2894673552) from local/user bets
  const matchBetObj = (b) => {
    const bc = String(b?.bet_code || b?.id || '').toLowerCase();
    const bcStripped = bc.replace(/^sb-?/, '');
    return bc === cleanLower || bc === cleanAlnum || bcStripped === numericOnly || (numericOnly.length >= 6 && bcStripped.endsWith(numericOnly));
  };
  if (!selections) {
    const hitLocal = getCombinedBetsList().find(matchBetObj);
    if (hitLocal && Array.isArray(hitLocal.selections) && hitLocal.selections.length) {
      selections = mapBetSelectionsToSlip(hitLocal.selections);
      displayCode = String(hitLocal.bet_code || cleanUpper).toUpperCase();
      createdAtIso = hitLocal.created_at || null;
    }
  }
  // 4) Admin fallback: check open bets across all users
  if (!selections && state.isProAdmin && typeof fetchAllOpenSportsbookBetsAdminRpc === 'function') {
    try {
      const allOpen = await fetchAllOpenSportsbookBetsAdminRpc(150);
      const hitAdm = (Array.isArray(allOpen) ? allOpen : []).find(matchBetObj);
      if (hitAdm && Array.isArray(hitAdm.selections) && hitAdm.selections.length) {
        selections = mapBetSelectionsToSlip(hitAdm.selections);
        displayCode = String(hitAdm.bet_code || cleanUpper).toUpperCase();
        createdAtIso = hitAdm.created_at || null;
      }
    } catch (_) {}
  }
  if (!selections || !selections.length) {
    if (!autoTriggered) showBookingToast(fc.badCodeMsg, false);
    return;
  }

  // Enforce 24-hour expiry check
  const nowMs = Date.now();
  const expMs = expiresAtIso ? Date.parse(expiresAtIso) : (createdAtIso ? Date.parse(createdAtIso) + 24 * 3600 * 1000 : NaN);
  const isExpired = Number.isFinite(expMs) && nowMs > expMs;

  // Enforce finished-match auto-lock check against live scoreboard
  const mapped = selections.slice(0, 20).map((s) => {
    const mid = String(s.matchId || '');
    const live = (fbState.matches || []).find((m) => String(m.id) === mid);
    const mDateMs = s.matchDate ? Date.parse(s.matchDate) : NaN;
    const clearlyPast = Number.isFinite(mDateMs) && (nowMs - mDateMs) > (3.5 * 3600 * 1000);
    const isFinished = live ? (live.completed || live.state === 'post') : (s.matchState === 'post' || clearlyPast);
    return {
      ...s,
      matchState: live?.state || s.matchState || 'pre',
      finishedLocked: isFinished,
      locked: Boolean(isExpired || isFinished),
      lockReason: isExpired ? 'CODE_EXPIRED' : (isFinished ? 'MATCH_ENDED' : s.lockReason)
    };
  });

  fbState.slip = mapped;
  fbState.activeBookingCode = displayCode;
  fbState.bookingCodeExpired = isExpired;
  fbState.bookingCodeExpiresAt = expiresAtIso;
  fbState.bookingCodeViewOpen = false;
  if (inp) inp.value = '';
  renderFootballWallet();
  renderFootballMatches();
  renderSbBetslipModal();
  openSbBetslipModal();
  if (isExpired || mapped.some((l) => l.finishedLocked)) {
    showBookingToast('Booking code loaded (Locked: expired or match finished).', false);
  } else {
    showBookingToast(fc.loadedCodeMsg(displayCode, fbState.slip.length), true);
  }

  // Background check for any legs not present in current scoreboard to confirm FT state
  const missingIds = mapped.filter((l) => !(fbState.matches || []).some((m) => String(m.id) === String(l.matchId)));
  if (missingIds.length && typeof fetchFootballMatchDetail === 'function') {
    Promise.all(missingIds.slice(0, 5).map(async (leg) => {
      try {
        const det = await fetchFootballMatchDetail({ matchId: leg.matchId, leagueSlug: leg.leagueSlug, homeName: leg.homeName, awayName: leg.awayName, matchDate: leg.matchDate });
        if (det && (det.completed || det.state === 'post')) {
          const hit = fbState.slip.find((x) => String(x.matchId) === String(leg.matchId));
          if (hit) {
            hit.matchState = 'post';
            hit.finishedLocked = true;
            hit.locked = true;
            hit.lockReason = 'MATCH_ENDED';
          }
        }
      } catch (_) {}
    })).then(() => renderSbBetslipModal());
  }
}

document.getElementById('btn-sb-load-code')?.addEventListener('click', () => loadBookingCodeByInput(false));
document.getElementById('sb-booking-input')?.addEventListener('paste', () => {
  setTimeout(() => loadBookingCodeByInput(true), 60);
});
document.getElementById('sb-booking-input')?.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    loadBookingCodeByInput(false);
  }
});
document.getElementById('sb-booking-input')?.addEventListener('input', (e) => {
  clearTimeout(_sbBookingAutoTimer);
  const val = String(e.target?.value || '').trim().replace(/[^a-zA-Z0-9]/g, '');
  if (val.length === 5) {
    _sbBookingAutoTimer = setTimeout(() => loadBookingCodeByInput(true), 320);
  }
});

document.getElementById('sb-lgtab-top')?.addEventListener('click', () => {
  fbState.lgTab = 'top';
  fbState.lgCollapsed = false;
  renderSbTopLeaguesPanel();
});
document.getElementById('sb-lgtab-my')?.addEventListener('click', () => {
  fbState.lgTab = 'my';
  fbState.lgCollapsed = false;
  renderSbTopLeaguesPanel();
});
document.getElementById('btn-sb-tl-collapse')?.addEventListener('click', () => {
  fbState.lgCollapsed = !fbState.lgCollapsed;
  renderSbTopLeaguesPanel();
});
document.getElementById('btn-sb-group-league')?.addEventListener('click', () => {
  fbState.groupBy = 'league';
  renderFootballMatches();
});
document.getElementById('btn-sb-group-time')?.addEventListener('click', () => {
  fbState.groupBy = 'time';
  renderFootballMatches();
});
document.getElementById('btn-sb-group-featured')?.addEventListener('click', () => {
  fbState.groupBy = 'featured';
  renderFootballMatches();
});
['single', 'multiple', 'system'].forEach((md) => {
  document.getElementById(`sb-dmode-${md}`)?.addEventListener('click', () => {
    fbState.slipMode = md;
    renderSbBetslipModal();
    renderSbDesktopSlip();
  });
});
document.getElementById('sb-dslip-stake')?.addEventListener('input', () => renderSbDesktopSlip());
document.querySelectorAll('[data-sb-dqstake]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const addVal = Number(btn.dataset.sbDqstake || 1000);
    const inp = document.getElementById('sb-dslip-stake');
    if (inp) inp.value = String(Math.max(0, Math.round(Number(inp.value || 0))) + addVal);
    renderSbDesktopSlip();
  });
});
document.getElementById('btn-sb-dslip-clear')?.addEventListener('click', () => {
  fbState.slip = [];
  fbState.activeBookingCode = '';
  renderFootballWallet(); renderFootballMatches(); renderFootballSlip(); renderSbBetslipModal(); renderSbDesktopSlip();
});
document.getElementById('btn-sb-dslip-place')?.addEventListener('click', () => {
  submitSportsbookBetFromUi('sb-dslip-stake', 'sb-dslip-policy', 'sb-dslip-feedback', fbState.slipMode || 'multiple');
});
document.getElementById('btn-sb-fab-slip')?.addEventListener('click', () => openSbBetslipModal());
document.getElementById('btn-close-sb-slip')?.addEventListener('click', () => closeSbBetslipModal());
document.getElementById('fb-betslip-modal')?.addEventListener('click', (e) => {
  if (e.target?.id === 'fb-betslip-modal') closeSbBetslipModal();
});
document.getElementById('sb-smode-single')?.addEventListener('click', () => {
  fbState.slipMode = 'single';
  renderSbBetslipModal();
});
document.getElementById('sb-smode-multiple')?.addEventListener('click', () => {
  fbState.slipMode = 'multiple';
  renderSbBetslipModal();
});
document.getElementById('sb-smode-system')?.addEventListener('click', () => {
  fbState.slipMode = 'system';
  renderSbBetslipModal();
});
document.getElementById('sb-bs-stake')?.addEventListener('input', () => renderSbBetslipModal());
document.querySelectorAll('[data-sb-qstake]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const addVal = Number(btn.dataset.sbQstake || 1000);
    const inp = document.getElementById('sb-bs-stake');
    if (inp) {
      const cur = Math.max(0, Math.round(Number(inp.value || 0)));
      inp.value = String(cur + addVal);
    }
    renderSbBetslipModal();
  });
});
document.getElementById('btn-sb-bs-clear')?.addEventListener('click', () => {
  fbState.slip = [];
  fbState.activeBookingCode = '';
  renderFootballWallet();
  renderFootballMatches();
  renderFootballSlip();
  renderSbBetslipModal();
});
document.getElementById('btn-sb-save-keys')?.addEventListener('click', () => saveProviderKeys());
document.getElementById('btn-sb-check-keys')?.addEventListener('click', () => loadProviderKeyStatus(true));
document.getElementById('btn-sb-fallback-espn')?.addEventListener('click', () => loadProviderKeyStatus(false));
document.getElementById('fb-cfg-provider-mode')?.addEventListener('change', (e) => {
  if (!state.isProAdmin) return;
  fbState.settings.provider_mode = e.target.value === 'demo' ? 'demo' : 'live';
  updateAdminModeBadge();
  loadFootballBoard(true);
});
document.querySelectorAll('[data-fb-tab]').forEach((btn) => {
  btn.addEventListener('click', () => switchFootballTab(btn.dataset.fbTab));
});
document.getElementById('fb-country-select')?.addEventListener('change', (e) => {
  fbState.country = e.target.value || '';
  fbState.league = 'all_top';
  populateFootballLeagueSelect(true);
  loadFootballBoard(false);
});
document.getElementById('fb-league-select')?.addEventListener('change', (e) => {
  fbState.league = e.target.value || 'all_top';
  loadFootballBoard(false);
});
document.getElementById('fb-date-input')?.addEventListener('change', (e) => {
  fbState.date = e.target.value || '';
  loadFootballBoard(false);
});
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => {
    updateFootballOfflineBanner();
    if (state.isProAdmin && state.activeNavTab === 'sportsbook' && !fbState.loading) loadFootballBoard(true);
  });
  window.addEventListener('offline', () => updateFootballOfflineBanner());
  window.addEventListener('hashchange', () => {
    const sbHidden = typeof isSportsbookNavHidden === 'function' && isSportsbookNavHidden();
    const canShow = !state.user ? !sbHidden : Boolean(state.isAdmin && state.isProAdmin && !sbHidden);
    enforceSportsbookUrlGuard(canShow, true);
  });
}
if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.isProAdmin) {
      ensureGlobalAutoSettleLoop();
      settlePendingFootballSimBets({ silent: true, force: true }).catch(() => {});
      if (state.activeNavTab === 'sportsbook' && !fbState.loading) loadFootballBoard(false);
    }
  });
}
document.querySelectorAll('[data-fb-status]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const prevStatus = fbState.status;
    fbState.status = btn.dataset.fbStatus || 'all';
    document.querySelectorAll('[data-fb-status]').forEach((b) => b.classList.toggle('active', b.dataset.fbStatus === fbState.status));
    if (fbState.status === 'in') {
      loadFootballBoard(false, { liveOnly: true });
    } else if (prevStatus === 'in' && (fbState.status === 'all' || fbState.status === 'pre' || fbState.status === 'post')) {
      loadFootballBoard(false, { liveOnly: false });
    } else {
      renderFootballMatches();
    }
  });
});
document.querySelectorAll('[data-fb-bet-filter]').forEach((btn) => {
  btn.addEventListener('click', () => {
    fbState.betFilter = btn.dataset.fbBetFilter || 'open';
    document.querySelectorAll('[data-fb-bet-filter]').forEach((b) => b.classList.toggle('active', b.dataset.fbBetFilter === fbState.betFilter));
    if (typeof syncAppUrlRoute === 'function') syncAppUrlRoute();
    renderFootballBetsHistory();
  });
});
document.getElementById('fb-bets-search')?.addEventListener('input', (e) => {
  fbState.betSearch = e.target.value || '';
  renderFootballBetsHistory();
});
document.getElementById('fb-bets-date-from')?.addEventListener('change', (e) => {
  fbState.betDateFrom = e.target.value || '';
  renderFootballBetsHistory();
});
document.getElementById('fb-bets-date-to')?.addEventListener('change', (e) => {
  fbState.betDateTo = e.target.value || '';
  renderFootballBetsHistory();
});
document.getElementById('btn-fb-bets-clear-dates')?.addEventListener('click', () => {
  fbState.betDateFrom = '';
  fbState.betDateTo = '';
  const f = document.getElementById('fb-bets-date-from');
  const t = document.getElementById('fb-bets-date-to');
  if (f) f.value = '';
  if (t) t.value = '';
  renderFootballBetsHistory();
});
document.getElementById('fb-team-search')?.addEventListener('input', (e) => {
  fbState.search = e.target.value || '';
  renderFootballMatches();
});
document.getElementById('btn-fb-refresh')?.addEventListener('click', () => loadFootballBoard(true));
document.getElementById('btn-fb-settle')?.addEventListener('click', () => settlePendingFootballSimBets({ silent: false, force: true }));
document.getElementById('btn-fb-bets-check')?.addEventListener('click', () => settlePendingFootballSimBets({ silent: false, force: true }));
document.getElementById('btn-close-fb-detail')?.addEventListener('click', () => {
  stopFootballLiveModalPolling();
  document.getElementById('fb-match-detail-modal')?.classList.add('hidden');
  fbState.activeInsights = null;
  if (typeof syncAppUrlRoute === 'function') syncAppUrlRoute();
});
document.getElementById('btn-fb-detail-suspend')?.addEventListener('click', async () => {
  if (!state.isProAdmin || !fbState.activeMatch) return;
  const id = String(fbState.activeMatch.id);
  const nextLocked = !fbState.manualLockedMatches.has(id);
  if (nextLocked) fbState.manualLockedMatches.add(id);
  else fbState.manualLockedMatches.delete(id);
  renderFootballLiveModal();
  renderFootballMatches();
  adminSetSportsbookMarketStateRpc({
    matchId: id,
    marketKey: 'ALL',
    status: nextLocked ? 'SUSPENDED' : 'OPEN',
    reason: nextLocked ? 'MANUAL_PRO_LOCK' : 'MANUAL_PRO_UNLOCK'
  }).catch(() => {});
});
document.getElementById('fb-slip-stake')?.addEventListener('input', () => renderFootballSlip());
document.getElementById('btn-fb-clear-slip')?.addEventListener('click', () => {
  fbState.slip = [];
  renderFootballWallet();
  renderFootballMatches();
  renderFootballSlip();
  renderSbBetslipModal();
});
document.getElementById('btn-fb-save-cfg')?.addEventListener('click', () => saveSportsbookMasterSettings());
document.getElementById('btn-fb-reload-cfg')?.addEventListener('click', () => syncSportsbookServerData());
document.getElementById('btn-fb-refresh-monitor')?.addEventListener('click', () => loadSportsbookMonitor());
document.getElementById('btn-fb-check-health')?.addEventListener('click', () => checkSportsbookProxyHealth());

async function submitSportsbookBetFromUi(stakeInputId, policySelectId, feedbackElId, modeOverride = 'multiple') {
  if (!state.user?.uid) {
    const c = (typeof getStage1Copy === 'function') ? getStage1Copy(currentLang) : {};
    document.getElementById('fb-betslip-modal')?.classList.add('hidden');
    openLoginForRedirect({ type: 'action', action: 'place_sportsbook_bet' }, c.loginToPlaceBet || 'Log in to place your bet');
    return;
  }
  if (!state.isProAdmin) return;
  if (fbState._slipVerifying) return;
  ensureFootballSimLoaded();
  const fc = getFbCopy();
  const sc = getSlipRulesCopy();
  const fbEl = document.getElementById(feedbackElId);
  const showFb = (msg, ok) => {
    if (!fbEl) return;
    fbEl.textContent = msg;
    fbEl.style.color = ok ? '#2dd4bf' : '#fb7185';
    fbEl.classList.remove('hidden');
  };
  const stake = Math.round(Number(document.getElementById(stakeInputId)?.value || 0));
  const minStake = Number(fbState.settings?.min_stake_iqd || 1000);
  const maxStake = Number(fbState.settings?.max_stake_iqd || 100000);
  if (!fbState.slip.length || !Number.isFinite(stake) || stake < minStake || stake > maxStake) {
    showFb(fc.badStake(minStake), false);
    return;
  }

  let evalRes = getSlipEvalResult();
  if (evalRes.hasConflict) {
    showFb({
      en: 'Conflicting selections in the same match — remove one leg first.',
      ckb: 'هەڵبژاردنی دژبەیەک لە هەمان یاریدا — یەکەم دانەیەکیان لاببە.',
      kmr: 'هەلبژارتنێن دژبەئێک د هەمان یاریێ دا — ئێک ژێ لابدە.',
      ar: 'اختيارات متعارضة في نفس المباراة — أزل أحدها أولاً.'
    }[currentLang] || 'Conflicting selections in the same match — remove one leg first.', false);
    return;
  }

  const policy = String(document.getElementById(policySelectId)?.value || fbState.settings?.accept_policy || 'ask');
  const skipConfirm = Boolean(fbState._oddsConfirmPending);
  fbState._oddsConfirmPending = false;

  // REAL-TIME PRE-BET VERIFICATION (fresh odds + lock check BEFORE deducting money!)
  if (!isDemoSportsbookMode()) {
    fbState._slipVerifying = true;
    showFb(sc.checkingLive, true);
    renderSbBetslipModal();
    renderSbDesktopSlip();
    try {
      const check = await verifyAndSyncSlipLive({ forceFresh: true });
      evalRes = getSlipEvalResult();
      if (check.locked || fbState.slip.some((s) => isLegCurrentlyLocked(s))) {
        showFb(`🔒 ${sc.lockedErr}`, false);
        return;
      }
      if (check.changed) {
        const droppedOnly = fbState.slip.some((s) => s.oddsChangedDir === 'down');
        const needsConfirm = policy === 'ask' || (policy === 'higher_only' && droppedOnly);
        if (needsConfirm && !skipConfirm) {
          fbState._oddsConfirmPending = true;
          showFb(sc.oddsChanged(check.changeLabels.slice(0, 3).join(', ')), false);
          return;
        }
      }
    } finally {
      fbState._slipVerifying = false;
      renderSbBetslipModal();
      renderSbDesktopSlip();
      renderFootballSlip();
    }
  }

  // STRICT MINIMUM ODDS GATE (>= 1.70) ON FRESH VERIFIED ODDS!
  const minOddsCheck = checkSlipMinOdds(evalRes, modeOverride);
  if (!minOddsCheck.ok) {
    showFb(`${sc.minOddsErr} (${Number(minOddsCheck.failingOdds || 0).toFixed(2)})`, false);
    return;
  }

  // Secondary safety gate on locked / finished matches
  for (const s of fbState.slip) {
    if (isLegCurrentlyLocked(s)) {
      showFb(`🔒 ${sc.lockedErr} (${s.homeName} vs ${s.awayName})`, false);
      return;
    }
  }

  let batches = [fbState.slip];
  if (modeOverride === 'single' && evalRes.groups.length > 0) {
    // Keep same-match Bet Builder legs grouped into ONE ticket per match!
    batches = evalRes.groups.map((g) => g.legs);
  } else if (modeOverride === 'system' && evalRes.groups.length >= 2) {
    const grps = evalRes.groups;
    const k = grps.length >= 3 ? grps.length - 1 : 1;
    const combos = [];
    const rec = (start, cur) => {
      if (cur.length === k) { combos.push(cur.flatMap((g) => g.legs)); return; }
      for (let i = start; i <= grps.length - (k - cur.length); i++) {
        cur.push(grps[i]);
        rec(i + 1, cur);
        cur.pop();
      }
    };
    rec(0, []);
    batches = combos;
  }

  const totalNeeded = stake * batches.length;
  // STRICT DEMO SANDBOX ISOLATION: in DEMO MODE, debit isolated virtual balance ONLY — never real IQD!
  if (isDemoSportsbookMode()) {
    if (totalNeeded > activeSportsbookBalance()) {
      showFb(`${fc.demoBadge}: Insufficient demo balance (${fmtMoneySb(activeSportsbookBalance())}).`, false);
      return;
    }
    const demoCodes = [];
    for (const legs of batches) {
      const sameMatch = new Set(legs.map((s) => String(s.matchId))).size < legs.length;
      const betType = legs.length > 1 ? (sameMatch ? 'BET_BUILDER' : 'COMBO') : 'SINGLE';
      const evalGrp = evaluateBetBuilderGroups(legs, fbState.settings, (id) => fbState.matches.find((m) => String(m.id) === String(id)) || null);
      const combOdds = Number((evalGrp.combinedOdds || 1).toFixed(2));
      const maxPay = Number(fbState.settings?.max_payout_iqd || 5000000);
      const pot = Math.min(maxPay, Math.round(stake * combOdds));
      const code = createVirtualBetId('DEMO');
      fbState.sim.balance = Math.max(0, Math.round(Number(fbState.sim.balance || 0)) - stake);
      fbState.sim.bets = Array.isArray(fbState.sim.bets) ? fbState.sim.bets : [];
      fbState.sim.bets.unshift({
        id: code,
        bet_code: code,
        wallet_mode: 'VIRTUAL',
        currency: 'vIQD',
        isDemo: true,
        bet_type: betType,
        stake,
        combined_odds: combOdds,
        potential_payout: pot,
        payout: 0,
        status: 'OPEN',
        created_at: new Date().toISOString(),
        selections: legs.map((s) => ({
          match_id: String(s.matchId),
          league_slug: s.leagueSlug,
          home_name: s.homeName,
          away_name: s.awayName,
          market_key: s.market,
          selection_key: s.pick,
          line: s.line ?? null,
          accepted_odds: s.odds,
          odds_source: 'DEMO',
          result: 'PENDING'
        }))
      });
      demoCodes.push(code);
    }
    saveFootballSimState(state.user.uid, fbState.sim);
    fbState.slip = [];
    fbState.activeBookingCode = '';
    showFb(`${fc.demoBadge} • ${fc.betPlaced(demoCodes.join(', '))}`, true);
    renderFootballWallet(); renderFootballMatches(); renderFootballSlip(); renderSbBetslipModal(); renderSbDesktopSlip(); renderFootballBetsHistory();
    refreshBetCardsLiveScores({ force: false });
    return;
  }

  const mode = 'REAL';
  if (totalNeeded > activeSportsbookBalance()) {
    showFb(fc.noBalance, false);
    return;
  }
  let placedCodes = [];
  let failedReal = null;

  for (const legs of batches) {
    const sameMatch = new Set(legs.map((s) => String(s.matchId))).size < legs.length;
    const betType = legs.length > 1 ? (sameMatch ? 'BET_BUILDER' : 'COMBO') : 'SINGLE';
    const evalBatch = evaluateBetBuilderGroups(legs, fbState.settings, (id) => fbState.matches.find((m) => String(m.id) === String(id)) || null);
    if (Number(evalBatch.combinedOdds || 0) < MIN_BET_ODDS) {
      showFb(`${sc.minOddsErr} (${Number(evalBatch.combinedOdds || 0).toFixed(2)})`, false);
      return;
    }
    // Bet Builder uses Kambi-calibrated bivariate Poisson + Dixon-Coles correlated pricing in live & demo modes.
    if (fbState.bookingCodeExpired || legs.some((s) => s.finishedLocked || s.matchState === 'post')) {
      showFb('This booking code has expired or contains finished matches — betting is locked.', false);
      return;
    }
    try {
      const res = await placeSportsbookBetRpc({
        requestId: newRequestId('sb'),
        walletMode: mode,
        betType,
        stake,
        acceptPolicy: policy,
        selections: legs.map((s) => ({
          match_id: String(s.matchId),
          league_slug: s.leagueSlug,
          country: s.country || '',
          home_name: s.homeName,
          away_name: s.awayName,
          market_key: s.market,
          selection_key: s.pick,
          line: s.line ?? null,
          odds: s.odds,
          odds_source: s.source || 'PROVIDER_ODDS',
          match_state: s.matchState || '',
          match_date: s.matchDate || '',
          fetched_at: s.fetchedAt || '',
          match_clock: s.matchClock || '',
          home_score: s.homeScore,
          away_score: s.awayScore
        })),
        matchSnapshot: { placed_via: 'web_sportsbook_v6', slip_mode: modeOverride, min_odds_rule: MIN_BET_ODDS }
      });
      fbState.serverBetsAvailable = true;
      placedCodes.push(res.bet_code || res.bet_id);
    } catch (err) {
      // NEVER fake a real IQD wallet debit if server RPC failed
      failedReal = err?.message || err;
      break;
    }
  }
  if (failedReal) {
    const fStr = String(failedReal);
    const hint = fStr.includes('REAL_MONEY_SPORTSBOOK_DISABLED')
      ? ' (Enable Real IQD Wallet Mode in Admin Pro → Sportsbook Settings → Master Switches)'
      : (fStr.includes('MIN_ODDS_NOT_MET') ? ` (${sc.minOddsErr})` : '');
    showFb(`Bet rejected: ${failedReal}${hint}`, false);
    return;
  }
  if (fbState.serverBetsAvailable) {
    fbState.serverBets = await fetchUserSportsbookBetsRpc(60).catch(() => fbState.serverBets);
  }
  fbState.slip = [];
  fbState.activeBookingCode = '';
  showFb(fc.betPlaced(placedCodes.join(', ')), true);
  renderFootballWallet();
  renderFootballMatches();
  renderFootballSlip();
  renderSbBetslipModal();
  renderSbDesktopSlip();
  renderFootballBetsHistory();
  refreshBetCardsLiveScores({ force: false });
}

document.getElementById('btn-fb-place-sim')?.addEventListener('click', () => {
  submitSportsbookBetFromUi('fb-slip-stake', 'fb-slip-policy', 'fb-slip-feedback', 'multiple');
});
document.getElementById('btn-sb-bs-place')?.addEventListener('click', () => {
  submitSportsbookBetFromUi('sb-bs-stake', 'sb-bs-policy', 'sb-bs-feedback', fbState.slipMode || 'multiple');
});

applyFootballLanguage(currentLang);
initCasinoEngine({
  getLang: () => currentLang,
  getBalance: () => Math.max(0, Math.round(Number(balanceStore.balance || 0))),
  isProAdmin: () => Boolean(state.isAdmin && state.isProAdmin),
  onBalanceUpdate: (nextBal) => {
    const clean = Math.max(0, Math.round(Number(nextBal || 0)));
    if (state.profile) state.profile.balance = clean;
    animateDisplayedBalance(clean);
    syncCasinoBalanceUi();
    if (typeof balanceStore.refresh === 'function') {
      balanceStore.refresh().catch(() => {});
    }
  },
  onSettingsChange: () => {
    syncCasinoNavLayout();
  },
  onOpenPreview: () => {
    switchNavTab('casino');
  },
  onOpenAdmin: () => {
    if (state.isAdmin) switchNavTab('admin');
  }
});
syncCasinoNavLayout();
applyGuestModeUi();
if (!state.user) ensureGuestLiveEngine();
initAdminProAnalytics({
  getLang: () => currentLang,
  getCurrentPage: () => state.activeNavTab || 'home',
  isAuthenticated: () => Boolean(state.user),
  isProAdmin: () => Boolean(state.isAdmin && state.isProAdmin),
  getProfitPeriod: () => state.adminProfitPeriod || 'month'
});
warmLiveSportsLogos('football', onBulkLogosWarmed);




